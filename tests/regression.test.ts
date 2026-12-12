import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { casesFor, compare, defaults, matrix, measurements, testStudio } from './matrix.ts';
import { decode, openFixture, retryRateLimit, signedHeaders } from './onshape.ts';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const source = readFileSync('script.js', 'utf8');
const documentId = 'a'.repeat(24);
const workspace = 'b'.repeat(24);
const studio = 'c'.repeat(24);
const part = 'd'.repeat(24);
const microversion = 'e'.repeat(24);
const doc = { id: documentId, defaultWorkspace: { id: workspace }, name: 'Gridfinity Generator Tests', public: false };
const tabs = [
    { id: studio, elementType: 'FEATURESTUDIO', name: 'Gridfinity test generator', microversionId: microversion },
    { id: part, elementType: 'PARTSTUDIO' },
];

function evaluation(values: number[]) {
    return [{ variables: [{ name: 'gridfinityMeasurements', value: JSON.stringify(values) }] }];
}

test('all case definitions use actual generator inputs and the test source is self-contained', () => {
    assert.equal(matrix.map(t => t.id).join(''), 'ABCDEFGHIJKLMNOPQRSTUVWX');
    for (const key of Object.keys(defaults)) assert.ok(source.includes('definition.' + key), key);
    for (const t of matrix) {
        for (const key of Object.keys(t.params)) assert.ok(source.includes('definition.' + key), key);
        const { rays, expected } = measurements(t);
        assert.equal(rays.length + 6, expected.length);
        assert.equal(expected.length, new Set(measurements(t).names).size);
        const valid = [14500, ...expected.map(v => v ?? 1)];
        assert.deepEqual(compare(t, valid, valid), []);
    }
    const fs = testStudio(source, 123);
    assert.doesNotMatch(fs, /icon::/);
    assert.match(fs, /"fingerSlideType" : FingerSlideType.CHAMFER/);
    assert.match(fs, /"unitSize" : 23.5 \* millimeter/);
    assert.match(fs, /gridfinityBin\(context, id \+ "bin"/);
    assert.match(fs, /measureBin\(context, 123, definition.caseNumber/);
    assert.match(fs, /setVariable\(context, "gridfinityMeasurements"/);
    assert.ok(fs.includes(JSON.stringify(matrix.map(t => measurements(t).rays))));
});

test('old references keep all-cell coverage without the new placement enum', () => {
    const old = source.replace('export enum MagnetPlacement', 'export enum OldPlacement')
        .replace('export enum LabelAlignment', 'export enum OldAlignment')
        .replace('definition.lipTopNotches is boolean', 'definition.oldNotches is boolean');
    assert.equal(casesFor(old).map(t => t.id).join(''), 'ABCDEFGHIJKLMNOPQU');
    assert.doesNotMatch(testStudio(old, 1), /"baseMagnetPlacement" : MagnetPlacement/);
    assert.doesNotMatch(testStudio(old, 1), /"compartmentRows" :/);
    assert.match(testStudio(source, 1), /"compartmentRows" : 2, "compartmentColumns" : 3,/);
    assert.match(testStudio(source, 1), /"baseMagnetPlacement" : MagnetPlacement.OUTER_CORNERS/);
});

test('probe selected pockets, empty positions and independent screw bores', () => {
    for (const [id, pockets, screws] of [['Q', 36, 0], ['R', 32, 36], ['S', 4, 0], ['T', 4, 12]] as const) {
        const t = matrix.find(t => t.id === id)!;
        const { expected, names } = measurements(t);
        const count = (label: string, depth: number) =>
            expected.filter((distance, i) => names[i].startsWith(label) && distance === depth + 1).length;
        assert.equal(count('bottom pocket', defaults.baseMagnetDepth), pockets, id);
        assert.equal(count('bottom center', defaults.baseScrewDepth), screws, id);
    }
});

test('reject incorrect sizes, missing screw holes, bad corner samples and volume changes', () => {
    const j = matrix.find(t => t.id === 'J')!;
    const expected = measurements(j).expected as number[];
    const valid = [12000, ...expected];
    assert.equal(expected.filter((v, i) => i >= 11 && v === 5).length, 48);
    assert.match(compare(j, valid.with(1, -60))[0], /min X/);
    assert.match(compare(j, valid.with(13, 1))[0], /bottom/);
    assert.match(compare(j, valid.with(0, 12001), valid)[0], /Volume/);
    assert.ok(compare(j, valid.slice(1)).length);
    assert.ok(compare(j, valid.with(0, NaN)).length);
    const p = matrix.find(t => t.id === 'P')!;
    const corners = [5000, ...measurements(p).expected.map(v => v ?? 4)];
    assert.match(compare(p, corners.with(-1, 5), corners)[0], /corner/);
});

test('new layouts detect volume changes even when the reference predates placement', () => {
    for (const t of matrix.filter(t => t.params.baseMagnetPlacement)) {
        const samples = measurements(t).expected as number[];
        assert.ok(t.recordedVolume);
        const recorded = [t.recordedVolume, ...samples];
        const altered = recorded.with(0, t.recordedVolume + 0.1);
        assert.deepEqual(compare(t, recorded), []);
        assert.match(compare(t, altered)[0], /Volume/);
        assert.deepEqual(compare(t, altered, altered), []);
        assert.match(compare(t, recorded.with(0, t.recordedVolume + 0.02), recorded)[0], /Volume/);
    }
});

test('evaluation refuses stale or failed regeneration', () => {
    assert.throws(() => decode(evaluation([88, 1, 1]), 87, 1), /Stale/);
    assert.throws(() => decode(evaluation([87, 2, 1]), 87, 1), /Stale/);
    assert.throws(() => decode(evaluation([87, 1, 2]), 87, 1), /one solid/);
    assert.throws(() => decode([], 87, 1), /Expected one/);
    assert.throws(() => decode(evaluation([87, 1, 1, NaN]), 87, 1), /Invalid geometry/);
    const tables = evaluation([87, 1, 1, 42]);
    assert.throws(() => decode([...tables, ...tables], 87, 1), /Expected one/);
    tables[0].variables[0].value = JSON.stringify(tables[0].variables[0].value);
    assert.deepEqual(decode(tables, 87, 1), [42]);
});

test('sign the exact method, date, nonce, content type, path and query', () => {
    const headers = signedHeaders(new URL('https://cad.onshape.com/api/v17/test?viewMatrix=top'), 'GET', 'key', 'secret');
    const text = ['get', headers['On-Nonce'], headers.Date.toLowerCase(), 'application/json', '/api/v17/test', 'viewmatrix=top', ''].join('\n');
    const signature = createHmac('sha256', 'secret').update(text).digest('base64');
    assert.equal(headers.Authorization, 'On key:HmacSHA256:' + signature);
});

test('retry only rate-limited requests within the retry count and time budget', async () => {
    const delays: number[] = [];
    const wait = async (ms: number) => { delays.push(ms); };
    const limited = (seconds: number) => new Response(null, { status: 429, headers: { 'Retry-After': String(seconds) } });
    const responses = [limited(1800), new Response('OK')];
    assert.equal((await retryRateLimit(async () => responses.shift()!, wait)).status, 200);
    assert.deepEqual(delays, [1800000]);

    delays.length = 0;
    assert.equal((await retryRateLimit(async () => new Response(null, { status: 429 }), wait)).status, 429);
    assert.deepEqual(delays, [30000, 60000]);
    delays.length = 0;
    assert.equal((await retryRateLimit(async () => limited(2000), wait)).status, 429);
    assert.equal((await retryRateLimit(async () => new Response(null, { status: 402 }), wait)).status, 402);
    assert.deepEqual(delays, [2000000]);
});

test('reject production, unexpected visibility, unrelated documents and other features', async () => {
    await assert.rejects(openFixture('3cbb7496bf21033c93732426', async () => assert.fail()), /production/);
    await assert.rejects(openFixture(documentId, async () => doc, true), /dedicated public/);
    for (const target of [{ ...doc, public: true }, { ...doc, name: 'Other' }, doc]) {
        const writes: string[] = [];
        await assert.rejects(openFixture(documentId, async (path, body) => {
            if (body) writes.push(path);
            if (path.endsWith('/elements')) return tabs;
            if (path.endsWith('/features')) return { features: [{ featureType: 'sketch' }] };
            return target;
        }), /dedicated private|other features/);
        assert.deepEqual(writes, []);
    }
});

test('simulate uploading both revisions and reusing a single feature for every case', async () => {
    let run = 0;
    let selected = 0;
    let uploads = 0;
    let updates = 0;
    const upload = await openFixture(documentId, async (path, body) => {
        if (path === '/documents/' + documentId) return doc;
        if (path.endsWith('/elements')) return tabs;
        if (!body && path.endsWith('/features')) return { features: [] };
        if (path.endsWith('/e/' + studio)) {
            run = Number((body as { contents: string }).contents.match(/measureBin\(context, (\d+),/)![1]);
            uploads++;
            return {};
        }
        if (path === '/variables/d/' + documentId + '/w/' + workspace + '/e/' + part + '/variables?includeValuesAndReferencedVariables=true') {
            assert.equal(body, undefined);
            const values = measurements(matrix[selected - 1]).expected.map(v => v ?? 1);
            return evaluation([run, selected, 1, matrix[selected - 1].recordedVolume ?? 20000, ...values]);
        }
        if (path.includes('/shadedviews?')) return { images: [png] };
        assert.ok(path.endsWith(updates ? '/features/featureid/test' : '/features'));
        const { feature } = body as { feature: { namespace: string; parameters: { expression: string }[] } };
        assert.equal(feature.namespace, 'e' + studio + '::m' + microversion);
        selected = Number(feature.parameters[0].expression);
        updates++;
        return { feature: { featureId: 'test' }, featureState: { featureStatus: 'OK' } };
    });
    for (const revision of [source, source + '\n']) {
        const generate = await upload(revision);
        for (const [i, t] of matrix.entries()) {
            const result = await generate(t, i + 1, true);
            assert.deepEqual(compare(t, result.values), []);
            assert.equal(result.image, png);
        }
    }
    assert.equal(uploads, 2);
    assert.equal(updates, 2 * matrix.length);
});
