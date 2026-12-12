import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { casesFor, compare, defaults, matrix, measurements } from './matrix.ts';
import { previewParameters } from './preview.ts';

const source = readFileSync('script.js', 'utf8');
const dims = Object.fromEntries(Array.from(source.matchAll(/(\w+): ([\d.]+) \* millimeter,/g),
    m => [m[1], Number(m[2])]));

test('notches are opt-in under the lip and do not change existing definitions', () => {
    const group = source.slice(source.indexOf('if (definition.stackableLip)'), source.indexOf("'Add Dividers'"));
    assert.match(group, /'Anti-Slide Notches', 'Default' : false,[^}]+}\s*definition\.lipTopNotches is boolean/);
    assert.match(source, /'lipTopNotches' : false/);
    assert.ok(!('lipTopNotches' in defaults));
    assert.equal(previewParameters('test').find(p => p.parameterId === 'lipTopNotches')?.value, true);
    const previous = source.replace('definition.lipTopNotches is boolean', '');
    assert.equal(casesFor(previous).length, 22);
});

test('only enabled multi-cell lips build stops, including fill up to the lip', () => {
    const body = source.match(/function topCreate\(.*?\) (\{.*?\n\})/s)![1];
    const create = new Script('(() => ' + body + ')()');
    function count(overrides: object) {
        let calls = 0;
        const noop = () => {};
        create.runInNewContext({
            definition: { stackableLip: true, rows: 1, columns: 2, lipShape: 'SHARP', lipTopNotches: true, ...overrides },
            context: {}, id: 'top', body: {}, Dims: dims, Orientation: {}, EntityType: {},
            FillType: { COMPLETE: 'COMPLETE' }, TopLipShape: { ROUNDED: 'ROUNDED' },
            findFace: noop, wallExtrude: noop, topLipSketch: () => ({}), qLoopEdges: noop,
            qIntersection: noop, qCreatedBy: noop, opSweep: noop, opFillet: noop, removeBodies: noop,
            addLipNotches: () => calls++,
        });
        return calls;
    }
    assert.equal(count({ lipTopNotches: false }), 0);
    assert.equal(count({ columns: 1 }), 0);
    assert.equal(count({ stackableLip: false }), 0);
    assert.equal(count({ filled: true, fillType: 'COMPLETE' }), 0);
    assert.equal(count({ filled: true, fillType: 'UNTIL_LIP' }), 1);
    assert.equal(count({ columns: 1, rows: 2, lipShape: 'ROUNDED' }), 1);
});

// Run the generator's seam loops in mm and capture the sketch inputs before centering.
const layout = source.match(/function addLipNotches\(.*?\) \{(.*?)\n    skSolve/s)![1];
const place = new Script(layout.replaceAll(' ~ ', ' + ').replace('vector(0, 0, 1) * top', 'vector(0, 0, top)'));

test('stops face inward in pairs at grid seams, including single strips and nonstandard pitches', () => {
    for (const [columns, rows] of [[1, 1], [1, 4], [3, 1], [2, 3], [3, 3]]) {
        for (const unitSize of [12, 35, 42, 72]) for (const printClearance of [0.1, 0.25, 0.5]) {
            const width = columns * unitSize - 2 * printClearance;
            const depth = rows * unitSize - 2 * printClearance;
            const start = -dims.baseLayer1Height - dims.baseLayer3Height;
            const stops = new Set<string>();
            place.runInNewContext({
                definition: { columns, rows, unitSize, printClearance, lipShape: 'ROUNDED' },
                binFootprint: () => ({ firstCorner: [start, start], secondCorner: [start + width, start + depth] }),
                Dims: dims, TopLipShape: { ROUNDED: 'ROUNDED' }, bodyHeight: () => 35, millimeter: 1,
                context: {}, id: 'lip', vector: Array.of, newSketchOnPlane: () => {},
                plane: (origin: number[]) => assert.equal(origin[2], 46.4),
                skLipNotch: (_s: unknown, _name: string, [x, y]: number[], normal: number[], root: number) => {
                    const [dx, dy] = normal;
                    const seam = dx ? y - start - depth / 2 : x - start - width / 2;
                    const count = dx ? rows : columns;
                    const index = seam / unitSize + count / 2;
                    assert.ok(Math.abs(index - Math.round(index)) < 1e-10);
                    assert.ok(Math.round(index) > 0 && Math.round(index) < count);
                    const wall = dx ? x - start : y - start;
                    const expectedWall = dx ? (1 - dx) * width / 2 : (1 - dy) * depth / 2;
                    assert.ok(Math.abs(wall - expectedWall) < 1e-10);
                    assert.equal(root, 0.5);
                    stops.add([dx, dy, Math.round(index)].join());
                },
            });
            assert.equal(stops.size, 2 * (columns + rows - 2));
        }
    }
});

test('the notch tapers to a 1.5 mm tip and clears matching rounded feet', () => {
    const body = source.match(/function notchHalfWidth\(.*?returns ValueWithUnits (\{.*?\n\})/s)![1];
    const halfWidth = new Script('(depth => ' + body + ')').runInNewContext({ Dims: dims, sqrt: Math.sqrt });
    const radius = dims.bodyFillet;
    assert.equal(halfWidth(0), radius);
    assert.ok(Math.abs(halfWidth(dims.topLipNotchDepth) * 2 - 1.5) < 1e-9);
    for (let i = 0; i <= 100; i++) {
        const depth = dims.topLipNotchDepth * i / 100;
        const x = halfWidth(depth);
        for (const clearance of [0.1, 0.25, 0.5]) {
            assert.ok(Math.hypot(radius + clearance - x, radius - depth) > radius);
        }
    }
});

test('the geometry probes reject missing stops and extra material alongside them', () => {
    for (const [id, count] of [['W', 4], ['X', 6]] as const) {
        const bin = matrix.find(t => t.id === id)!;
        const { names, expected } = measurements(bin);
        const samples = [1000, ...expected.map(v => v ?? 1)];
        const centers = names.filter(name => name.endsWith(' offset 0'));
        assert.equal(centers.length, count);
        for (const name of centers) {
            const center = names.indexOf(name) + 1;
            const edge = names.indexOf(name.replace('offset 0', 'offset 0.9')) + 1;
            const slope = names.indexOf(name.replace('offset 0', 'offset 1.1')) + 1;
            assert.equal(samples[center], 1);
            assert.equal(samples[edge], 1);
            assert.ok(compare(bin, samples.with(center, 2)).length);
            assert.ok(compare(bin, samples.with(slope, 1)).length);
        }
    }
});
