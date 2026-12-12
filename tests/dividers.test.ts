import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { previewParameters } from './preview.ts';

const source = readFileSync('script.js', 'utf8');

test('dividers default to off in the dialog and for existing FeatureScript callers', () => {
    assert.match(source, /'Add Dividers',\s*'Default'\s*:\s*false\s*}\s*definition\.dividers is boolean/);
    assert.match(source, /'dividers'\s*:\s*false/);
});

test('the editable preview sends unitless compartment counts and a length for thickness', () => {
    const params = new Map(previewParameters('test').map(p => [p.parameterId, p]));
    assert.equal(params.get('filled')?.value, false);
    assert.equal(params.get('dividers')?.value, true);
    assert.equal(params.get('label')?.value, true);
    for (const [parameterId, expression, isInteger] of [
        ['compartmentRows', '2', true],
        ['compartmentColumns', '3', true],
        ['dividerThickness', '2 mm', false],
    ] as const) {
        assert.ok(source.includes(`definition.${parameterId}`));
        assert.equal(params.get(parameterId)?.expression, expression);
        assert.equal(params.get(parameterId)?.isInteger, isInteger);
    }
});

// Capture the inputs to Onshape's geometry operations in millimeters.
const labelBody = source.match(/function compartmentLabels\(.*?\) (\{.*?\n\})/s)![1];
const labels = new Script('(() => ' + labelBody + ')()');

function shelves(columns: number, rows: number, thickness = 2, width = 13, offset = 0.5) {
    const pitch = [(122 + thickness) / columns, (122 + thickness) / rows];
    const layout = { pitch, counts: [columns, rows], hollow: { firstCorner: [-61, -61], secondCorner: [61, 61] } };
    const calls: Record<string, unknown> = {};
    const capture = (name: string) => (_: unknown, _id: string, value: unknown) => { calls[name] = value; };
    const noop = () => {};
    labels.runInNewContext({
        definition: { labelOffset: offset, labelWidth: width, dividerThickness: thickness },
        layout, context: {}, id: 'labels', Dims: { unitHeight: 7 }, millimeter: 1, meter: 1000,
        heightBelowLip: () => 33.6, TOLERANCE: { zeroLength: 1e-8 }, min: Math.min,
        regenError: (message: string) => new Error(message),
        vector: Array.of, plane: (origin: number[]) => origin, newSketchOnPlane: capture('sketch'),
        skSafeOverhangTriangle: (_: unknown, _x: number, z: number, y: number) => { calls.profile = [z, y]; },
        skSolve: noop, qSketchRegion: noop, removeBodies: noop, qCreatedBy: noop,
        BoundingType: {}, PatternType: {}, EntityType: {}, Planes: { right: '+X', front: '-Y' },
        opExtrude: capture('extrude'), linearPattern: capture('pattern'),
    });
    return calls as {
        sketch: { sketchPlane: number[] };
        profile: number[];
        extrude: { direction: number[]; endDepth: number };
        pattern: { directionOne: string; directionTwo: string; hasSecondDir: boolean;
            distance: number; distanceTwo: number; instanceCount: number; instanceCountTwo: number };
    };
}

test('each shelf spans one opening and repeats from the back left toward the front right', () => {
    for (const [columns, rows] of [[3, 2], [1, 3], [4, 1]]) {
        const { sketch, profile, extrude, pattern } = shelves(columns, rows);
        assert.deepEqual(sketch.sketchPlane, [-61, 61, 7]);
        assert.deepEqual(profile, [33.1, -13]);
        assert.deepEqual(extrude.direction, [1, 0, 0]);
        assert.equal(pattern.directionOne, '+X');
        assert.equal(pattern.directionTwo, '-Y');
        assert.equal(pattern.hasSecondDir, true);
        assert.equal(pattern.instanceCount, columns);
        assert.equal(pattern.instanceCountTwo, rows);
        assert.equal(extrude.endDepth, pattern.distance - 2);
        assert.ok(Math.abs(columns * pattern.distance - 2 - 122) < 1e-9);
        assert.ok(Math.abs(rows * pattern.distanceTwo - 2 - 122) < 1e-9);
    }
});

test('shelves leave half the compartment depth open and stay above the floor', () => {
    assert.ok(Math.abs(shelves(2, 10).profile[1] + 5.2) < 1e-9);
    assert.deepEqual(shelves(2, 10, 2, 4).profile, [33.1, -4]);
    const height = 33.6 - 30;
    assert.deepEqual(shelves(2, 3, 2, 13, 30).profile, [height, -height]);
    assert.throws(() => shelves(2, 3, 2, 13, 34), /offset/);
});
