import { appendFileSync, readFileSync } from 'node:fs';
import { defaults, enums, generatorSource } from './matrix.ts';
import { id, request, testDocument, type Api } from './onshape.ts';

export function previewParameters(namespace: string) {
    const bin = {
        ...defaults, rows: 3, columns: 3, magnets: true,
        screws: true, baseScrewPlacement: 'PERIMETER_CELLS', baseScrewDepth: 6,
        baseMagnetPlacement: 'OUTER_CORNERS', baseMagnetEasyRemover: true,
        label: true, labelAlignment: 'FULL_WIDTH',
        dividers: true, compartmentRows: 2, compartmentColumns: 3, dividerThickness: 2,
        printClearance: 0.4, lipTopNotches: true,
    };
    return Object.entries(bin).map(([parameterId, value]) => {
        if (typeof value === 'boolean') return { btType: 'BTMParameterBoolean-144', parameterId, value };
        if (typeof value === 'string') {
            const enumName = enums[parameterId as keyof typeof enums];
            return { btType: 'BTMParameterEnum-145', parameterId, enumName, namespace, value };
        }
        const isInteger = ['rows', 'columns', 'height', 'compartmentRows', 'compartmentColumns'].includes(parameterId);
        const expression = String(value) + (isInteger ? '' : ' mm');
        return { btType: 'BTMParameterQuantity-147', parameterId, expression, isInteger };
    });
}

export async function publishPreview(documentId: string, isPublic: boolean, pr: string, source: string, call: Api = request) {
    if (!/^[1-9]\d*$/.test(pr)) throw new Error('Invalid pull request number.');
    const contents = generatorSource(source);
    const { root, workspace, elements, writeStudio } = await testDocument(documentId, call, isPublic);
    const tabs = await elements();

    const prefix = 'PR ' + pr + ' - ';
    function findTab(name: string, type: string) {
        const matches = tabs.filter(t => t.name === name);
        if (matches.length > 1 || (matches.length && matches[0].elementType !== type)) {
            throw new Error('Expected a unique ' + type + ' named ' + name);
        }
        return matches.length ? id(matches[0].id) : undefined;
    }

    const binName = prefix + 'Bin';
    const generatorName = prefix + 'Generator';
    const existingPart = findTab(binName, 'PARTSTUDIO');
    const existingStudio = findTab(generatorName, 'FEATURESTUDIO');
    if (Boolean(existingPart) !== Boolean(existingStudio)) {
        throw new Error('Incomplete preview pair. Restore "' + binName + '" and "' + generatorName + '" before retrying.');
    }

    const part = existingPart ?? id((await call('/partstudios' + root, { name: binName })).id);
    const studio = existingStudio ?? id((await call('/featurestudios' + root, { name: generatorName })).id);
    const path = '/partstudios' + root + '/e/' + part + '/features';
    const { features } = await call(path);
    const previous = features[0];
    const linked = previous?.featureType === 'gridfinityBin' && previous.featureId &&
        previous.namespace?.startsWith('e' + studio + '::m');
    if (features.length !== (existingPart ? 1 : 0) || (existingPart && !linked)) {
        throw new Error('Refusing to overwrite unrelated features. Check the preview bin and its generator link.');
    }
    const namespace = await writeStudio(studio, contents);
    const feature = {
        btType: 'BTMFeature-134', featureType: 'gridfinityBin', featureId: previous?.featureId,
        name: 'Gridfinity Bin', namespace, parameters: previewParameters(namespace),
    };
    const endpoint = previous ? path + '/featureid/' + encodeURIComponent(previous.featureId) : path;
    const result = await call(endpoint, { btType: 'BTFeatureDefinitionCall-1406', feature });
    if (result.featureState?.featureStatus !== 'OK' || result.featureState.inactive) {
        throw new Error('PR preview failed to regenerate. Check the preview Feature Studio notices.');
    }
    return 'https://cad.onshape.com/documents/' + documentId + '/w/' + workspace + '/e/' + part;
}

if (import.meta.main) {
    const { GRIDFINITY_PR: pr, ONSHAPE_TEST_DOCUMENT: documentId, ONSHAPE_PUBLIC_TESTS } = process.env;
    if (!documentId || !pr) throw new Error('Set ONSHAPE_TEST_DOCUMENT and GRIDFINITY_PR for an editable preview.');
    const url = await publishPreview(documentId, ONSHAPE_PUBLIC_TESTS === 'true', pr, readFileSync('script.js', 'utf8'));
    console.log('Onshape preview ' + url);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'url=' + url + '\n');
    if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, '[Test PR #' + pr + ' in Onshape](' + url + ')\n');
    }
}
