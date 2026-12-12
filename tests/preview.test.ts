import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { openFixture, type Api } from './onshape.ts';
import { publishPreview } from './preview.ts';

const documentId = 'a'.repeat(24);
const workspace = 'b'.repeat(24);
const source = readFileSync('script.js', 'utf8');
const doc = { id: documentId, defaultWorkspace: { id: workspace }, name: 'Gridfinity Generator Tests', public: true };
const root = '/d/' + documentId + '/w/' + workspace;

test('each PR gets a stable editable bin linked to its own Feature Studio', async () => {
    const tabs = [
        { name: 'Part Studio 1', id: 'c'.repeat(24), elementType: 'PARTSTUDIO' },
        { name: 'Gridfinity test generator', id: 'd'.repeat(24), elementType: 'FEATURESTUDIO' },
    ];
    type Feature = { featureType: string; namespace: string; featureId: string; parameters: { parameterId: string; value?: string | boolean }[] };
    const features = new Map<string, Feature>();
    const writes: string[] = [];
    let calls = 0;
    const call: Api = async (path, body) => {
        calls++;
        if (body) writes.push(path);
        if (path === '/documents/' + documentId) return doc;
        if (path === '/documents' + root + '/elements') return tabs;
        if (path === '/partstudios' + root || path === '/featurestudios' + root) {
            const elementType = path.startsWith('/part') ? 'PARTSTUDIO' : 'FEATURESTUDIO';
            const tab = { name: (body as { name: string }).name, id: String(tabs.length).repeat(24), elementType, microversionId: 'e'.repeat(24) };
            tabs.push(tab);
            return tab;
        }
        if (path.startsWith('/featurestudios')) {
            assert.doesNotMatch((body as { contents: string }).contents, /gridfinityRegression|icon::/);
            return {};
        }
        if (!body) return { features: features.has(path) ? [features.get(path)] : [] };
        const { feature } = body as { feature: Feature };
        assert.equal(feature.featureType, 'gridfinityBin');
        assert.equal(feature.parameters.find(p => p.parameterId === 'baseMagnetPlacement')?.value, 'OUTER_CORNERS');
        assert.deepEqual(feature.parameters.find(p => p.parameterId === 'printClearance'), {
            btType: 'BTMParameterQuantity-147', parameterId: 'printClearance', expression: '0.4 mm', isInteger: false,
        });
        assert.equal(feature.parameters.find(p => p.parameterId === 'label')?.value, true);
        assert.deepEqual(feature.parameters.find(p => p.parameterId === 'labelAlignment'), {
            btType: 'BTMParameterEnum-145', parameterId: 'labelAlignment', enumName: 'LabelAlignment',
            namespace: feature.namespace, value: 'RIGHT',
        });
        assert.deepEqual(feature.parameters.find(p => p.parameterId === 'labelLength'), {
            btType: 'BTMParameterQuantity-147', parameterId: 'labelLength', expression: '40 mm', isInteger: false,
        });
        features.set(path.split('/featureid/')[0], { ...feature, featureId: 'bin' });
        return { featureState: { featureStatus: 'OK' } };
    };
    const preview = (pr: string) => publishPreview(documentId, true, pr, source, call);
    const first = await preview('11');
    assert.equal(calls, 8);
    const second = await preview('12');
    assert.notEqual(first, second);
    assert.equal(first, 'https://cad.onshape.com/documents/' + documentId + '/w/' + workspace + '/e/' + tabs[2].id);
    assert.equal(new Set([...features.values()].map(f => f.namespace)).size, 2);
    writes.length = 0;
    calls = 0;
    assert.equal(await preview('11'), first);
    assert.equal(calls, 6);
    await openFixture(documentId, call, true);
    assert.deepEqual(writes, [
        '/featurestudios' + root + '/e/' + tabs[3].id,
        '/partstudios' + root + '/e/' + tabs[2].id + '/features/featureid/bin',
    ]);
    writes.length = 0;
    for (const f of features.values()) f.featureType = 'sketch';
    await assert.rejects(preview('11'), /unrelated/);
    tabs.push(tabs[2]);
    await assert.rejects(preview('11'), /unique/);
    assert.deepEqual(writes, []);
});

test('preview validates both tabs and their link before any writes', async () => {
    const part = { id: 'c'.repeat(24), name: 'PR 11 - Bin', elementType: 'PARTSTUDIO' };
    const studio = { id: 'd'.repeat(24), name: 'PR 11 - Generator', elementType: 'FEATURESTUDIO' };
    const bin = { featureType: 'gridfinityBin', featureId: 'bin', namespace: 'e' + studio.id + '::m' + 'e'.repeat(24) };
    const cases = [
        { tabs: [studio], features: [] },
        { tabs: [part], features: [bin] },
        { tabs: [studio, studio], features: [] },
        { tabs: [{ ...studio, elementType: 'DRAWING' }], features: [] },
        { tabs: [part, studio], features: [] },
        { tabs: [part, studio], features: [{ ...bin, namespace: 'e' + 'f'.repeat(24) + '::m' + 'e'.repeat(24) }] },
        { tabs: [part, studio], features: [{ ...bin, featureId: '' }] },
    ];
    for (const { tabs, features } of cases) {
        const writes: string[] = [];
        const call: Api = async (path, body) => {
            if (body) writes.push(path);
            if (path === '/documents/' + documentId) return doc;
            if (path.endsWith('/elements')) return tabs;
            if (path.endsWith('/features')) return { features };
            return {};
        };
        await assert.rejects(publishPreview(documentId, true, '11', source, call), /unique|pair|unrelated/);
        assert.deepEqual(writes, []);
    }
});

test('preview rejects invalid PR numbers, production and a visibility mismatch before writes', async () => {
    const noCall = async () => assert.fail();
    await assert.rejects(publishPreview(documentId, true, '../11', source, noCall), /Invalid pull/);
    await assert.rejects(publishPreview('3cbb7496bf21033c93732426', true, '11', source, noCall), /production/);
    await assert.rejects(publishPreview(documentId, false, '11', source, async () => doc), /dedicated private/);
});
