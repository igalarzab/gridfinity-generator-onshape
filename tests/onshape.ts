import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { testStudio, type Case } from './matrix.ts';

const documentName = 'Gridfinity Generator Tests';
const studioName = 'Gridfinity test generator';
const production = '3cbb7496bf21033c93732426';
const api = 'https://cad.onshape.com/api/v17';
const contentType = 'application/json';

export function signedHeaders(url: URL, method: string, access: string, secret: string) {
    const date = new Date().toUTCString();
    const nonce = randomBytes(16).toString('hex');
    const message = [method, nonce, date, contentType, url.pathname, url.search.slice(1), ''].join('\n').toLowerCase();
    const signature = createHmac('sha256', secret).update(message).digest('base64');
    return {
        'Date': date, 'On-Nonce': nonce, 'Content-Type': contentType, 'Accept': contentType,
        'Authorization': 'On ' + access + ':HmacSHA256:' + signature,
    };
}

export async function retryRateLimit(send: () => Promise<Response>, wait: (ms: number) => Promise<void> = sleep) {
    let remainingSeconds = 60 * 60;
    for (let attempt = 0; ; attempt++) {
        const response = await send();
        if (response.status !== 429) return response;

        const header = response.headers.get('Retry-After');
        const retryAfter = header && /^\d+$/.test(header) ? Number(header) : undefined;
        const seconds = Math.max(1, retryAfter ?? 30 * (attempt + 1));
        if (attempt >= 2 || seconds > remainingSeconds) {
            const delay = retryAfter === undefined ? 'missing or invalid' : retryAfter + ' seconds';
            console.warn('Onshape retry limit reached. Retry-After was ' + delay + '.');
            return response;
        }
        await response.body?.cancel();
        remainingSeconds -= seconds;
        console.warn('Onshape rate limit reached. Retrying in ' + seconds + ' seconds.');
        await wait(seconds * 1000);
    }
}

export async function request(path: string, body?: object) {
    const { ONSHAPE_ACCESS_KEY: access, ONSHAPE_SECRET_KEY: secret } = process.env;
    if (!access || !secret) throw new Error('Set ONSHAPE_ACCESS_KEY and ONSHAPE_SECRET_KEY. See TESTING.md.');
    const url = new URL(api + path);
    const method = body ? 'POST' : 'GET';
    const response = await retryRateLimit(() => fetch(url, {
        method, headers: signedHeaders(url, method, access, secret),
        body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(60000),
    }));
    if (!response.ok) {
        const { message } = await response.json().catch(() => ({}));
        throw new Error(method + ' ' + path + ' returned ' + response.status + ' ' + (message || response.statusText));
    }
    return response.json();
}

export function id(value: string) {
    if (!/^[0-9a-f]{24}$/.test(value)) throw new Error('Invalid Onshape ID. See TESTING.md.');
    return value;
}

export type Api = typeof request;
type Element = { id: string; name: string; elementType: string; microversionId: string };

export async function setup(isPublic: boolean, call: Api = request) {
    if (process.env.CI || process.env.ONSHAPE_TEST_DOCUMENT) throw new Error('Setup is only for a new local test document.');
    const doc = await call('/documents', { name: documentName, isPublic });
    console.log('ONSHAPE_TEST_DOCUMENT=' + id(doc.id));
    if (doc.public !== isPublic || doc.id === production) throw new Error('Unexpected test document or visibility.');
    await call('/featurestudios/d/' + id(doc.id) + '/w/' + id(doc.defaultWorkspace.id), { name: studioName });
}

export async function testDocument(documentId: string, call: Api, isPublic: boolean) {
    if (id(documentId) === production) throw new Error('Refusing to use the production document.');
    const doc = await call('/documents/' + documentId);
    if (doc.id !== documentId || doc.name !== documentName || doc.public !== isPublic) {
        throw new Error('Expected the dedicated ' + (isPublic ? 'public' : 'private') + ' document named ' + documentName);
    }
    const workspace = id(doc.defaultWorkspace.id);
    const root = '/d/' + documentId + '/w/' + workspace;
    const elements = (): Promise<Element[]> => call('/documents' + root + '/elements');
    async function writeStudio(studio: string, contents: string) {
        await call('/featurestudios' + root + '/e/' + id(studio), { contents });
        const updated = (await elements()).find(t => t.id === studio);
        if (!updated) throw new Error('Test Feature Studio disappeared');
        return 'e' + studio + '::m' + id(updated.microversionId);
    }
    return { root, workspace, elements, writeStudio };
}

export async function openFixture(documentId: string, call: Api = request, isPublic = false) {
    const { root, elements, writeStudio } = await testDocument(documentId, call, isPublic);
    const tabs = (await elements()).filter(t => !/^PR [1-9]\d* - (Bin|Generator)$/.test(t.name));
    const parts = tabs.filter(t => t.elementType === 'PARTSTUDIO');
    const studios = tabs.filter(t => t.elementType === 'FEATURESTUDIO');
    if (parts.length !== 1 || studios.length !== 1 || studios[0].name !== studioName) {
        throw new Error('Expected one Part Studio and one Feature Studio named ' + studioName);
    }
    const element = root + '/e/' + id(parts[0].id);
    const part = '/partstudios' + element;
    const studio = id(studios[0].id);
    const { features } = await call(part + '/features');
    if (features.length > 1 || (features.length && features[0].featureType !== 'gridfinityRegression')) {
        throw new Error('Refusing to modify a Part Studio containing other features.');
    }
    let featureId: string | undefined = features[0]?.featureId;
    return async function upload(source: string) {
        const run = randomInt(1, 2147483647);
        const namespace = await writeStudio(studio, testStudio(source, run));

        return async function generate(test: Case, caseNumber: number, images: boolean) {
            const feature = {
                btType: 'BTMFeature-134', featureType: 'gridfinityRegression', namespace, featureId,
                name: 'Regression ' + test.id,
                parameters: [{
                    btType: 'BTMParameterQuantity-147', parameterId: 'caseNumber',
                    expression: String(caseNumber), isInteger: true,
                }],
            };
            const path = part + '/features' + (featureId ? '/featureid/' + encodeURIComponent(featureId) : '');
            const result = await call(path, { btType: 'BTFeatureDefinitionCall-1406', feature });
            featureId = result.feature?.featureId ?? featureId;
            const status = result.featureState?.featureStatus;
            if (!featureId || status !== 'OK' || result.featureState.inactive) {
                throw new Error('Regeneration failed (' + (status ?? 'missing status') + '). Check the test Feature Studio notices.');
            }
            const tables = await call('/variables' + element + '/variables?includeValuesAndReferencedVariables=true');
            const values = decode(tables, run, caseNumber);
            const view = test.holes ? 'bottom' : 'top';
            const image = images ? await shadedView(call, part, view) : undefined;
            return { values, image };
        };
    };
}

type VariableTable = { variables: { name: string; value: string }[] };

export function decode(tables: VariableTable[], run: number, number: number): number[] {
    const variables = tables.flatMap(table => table.variables);
    const matches = variables.filter(v => v.name === 'gridfinityMeasurements');
    if (matches.length !== 1 || !matches[0].value) throw new Error('Expected one gridfinityMeasurements variable.');
    const data = JSON.parse(matches[0].value);
    const results = typeof data === 'string' ? JSON.parse(data) : data;
    if (!Array.isArray(results) || !results.every(Number.isFinite)) throw new Error('Invalid geometry measurements.');
    const [stamp, selected, count, ...values] = results;
    if (stamp !== run || selected !== number) throw new Error('Stale test source or incorrect case selected');
    if (count !== 1) throw new Error('Expected one solid, got ' + count);
    return values;
}

async function shadedView(call: Api, part: string, view: string): Promise<string> {
    const { images } = await call(part + '/shadedviews?viewMatrix=' + view + '&pixelSize=0&edges=show&outputWidth=512&outputHeight=512');
    const image = images?.[0];
    if (typeof image !== 'string' || !image.startsWith('iVBORw0KGgo')) throw new Error('Expected a PNG shaded view');
    const png = Buffer.from(image, 'base64');
    if (png.toString('ascii', png.length - 8, png.length - 4) !== 'IEND') throw new Error('Truncated shaded view');
    return png.toString('base64');
}
