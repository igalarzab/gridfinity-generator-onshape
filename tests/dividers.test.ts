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

test('placement selectors belong to their own feature groups and require dividers', () => {
    const labels = source.slice(source.indexOf("if (definition.label)"), source.indexOf("'Add Finger Slide'"));
    const slides = source.slice(source.indexOf("if (definition.fingerSlide)"), source.indexOf("'Advanced Config'"));
    assert.match(labels, /if \(definition\.dividers\) \{\s*annotation \{[^}]+\}\s*definition\.labelPlacement is LabelPlacement;/);
    assert.match(slides, /if \(definition\.dividers\) \{\s*annotation \{[^}]+\}\s*definition\.fingerSlidePlacement is FingerSlidePlacement;/);
    assert.equal(source.match(/definition\.(?:label|fingerSlide)Placement is /g)?.length, 2);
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

test('divider height follows the rim by default and rejects custom heights above it', () => {
    const body = source.match(/function dividerLayout\(.*?\) (\{.*?\n\})/s)![1];
    // The test cavity has fixed dimensions in place of FeatureScript vector subtraction.
    const compute = new Script('(() => ' + body.replace('hollow.secondCorner - hollow.firstCorner', '[122, 122]') + ')()');
    function layout(mode: string, height: number, lip = true) {
        return compute.runInNewContext({
            definition: { dividers: true, compartmentColumns: 3, compartmentRows: 2, dividerThickness: 2,
                dividerHeightMode: mode, dividerHeight: height },
            Dims: { bodyInternalFillet: 2.55 }, DividerHeightMode: { CUSTOM: 'CUSTOM' },
            bodyHollowFootprint: () => ({}), heightBelowLip: () => lip ? 33.6 : 35,
            min: Math.min, TOLERANCE: { zeroLength: 1e-8 }, meter: 1000,
            tolerantGreaterThan: (a: number, b: number) => a - b > 1e-9,
            regenError: (message: string) => new Error(message),
        });
    }
    assert.equal(layout('FULL_HEIGHT', 10).height, 33.6);
    assert.equal(layout('CUSTOM', 15).height, 15);
    assert.throws(() => layout('CUSTOM', 34), /lip/);
    assert.equal(layout('CUSTOM', 34, false).height, 34);
    const { pitch } = layout('CUSTOM', 15);
    assert.equal((pitch[0] - 2).toFixed(2), '39.33');
    assert.equal(pitch[1] - 2, 60);
});

// Capture the inputs to Onshape's geometry operations in millimeters.
const labelBody = source.match(/function compartmentLabels\(.*?\) (\{.*?\n\})/s)![1];
const startBody = source.match(/function partialLabelStart\(.*?\) returns ValueWithUnits (\{.*?\n\})/s)![1];
const labels = new Script('function partialLabelStart(definition, left, right) ' + startBody + '\n(() => ' + labelBody + ')()');

function shelves(columns: number, rows: number, thickness = 2, width = 13, offset = 0.5,
    labelAlignment = 'FULL_WIDTH', labelLength = 30, labelPlacement = 'EVERY_COMPARTMENT', height = 33.6) {
    const pitch = [(122 + thickness) / columns, (122 + thickness) / rows];
    const layout = { height, pitch, counts: [columns, rows], hollow: { firstCorner: [-61, -61], secondCorner: [61, 61] } };
    const calls: Record<string, unknown> = {};
    const capture = (name: string) => (_: unknown, _id: string, value: unknown) => { calls[name] = value; };
    const noop = () => {};
    labels.runInNewContext({
        definition: { labelOffset: offset, labelWidth: width, dividerThickness: thickness, labelAlignment, labelLength, labelPlacement },
        LabelPlacement: { BACK_ROW_ONLY: 'BACK_ROW_ONLY' },
        layout, context: {}, id: 'labels', Dims: { unitHeight: 7, bodyInternalFillet: 2.55 }, millimeter: 1, meter: 1000,
        LabelAlignment: { FULL_WIDTH: 'FULL_WIDTH', LEFT: 'LEFT', RIGHT: 'RIGHT', CENTER: 'CENTER' },
        LABEL_LENGTH_RANGE: [1, 30, 100000], tolerantGreaterThan: (a: number, b: number) => a - b > 1e-9,
        TOLERANCE: { zeroLength: 1e-8 }, min: Math.min,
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

test('partial labels align within each compartment of the preview', () => {
    const length = 118 / 3;
    for (const [mode, start] of [['LEFT', 2.55], ['CENTER', (length - 30) / 2], ['RIGHT', length - 2.55 - 30]] as const) {
        const { sketch, extrude, pattern } = shelves(3, 2, 2, 13, 0.5, mode);
        assert.ok(Math.abs(sketch.sketchPlane[0] - (-61 + start)) < 1e-9);
        assert.equal(extrude.endDepth, 30);
        assert.equal(pattern.instanceCount * pattern.instanceCountTwo, 6);
    }
    assert.throws(() => shelves(3, 2, 2, 13, 0.5, 'RIGHT', 35), /fillets/);
});

test('back row only repeats across columns and skips a one-shelf pattern', () => {
    const back = (columns: number) => shelves(columns, 3, 2, 13, 0.5, 'RIGHT', 15, 'BACK_ROW_ONLY');
    assert.equal(back(3).pattern.instanceCountTwo, 1);
    assert.equal(back(3).pattern.instanceCount, 3);
    assert.equal(back(1).pattern, undefined);
    assert.equal(back(1).sketch.sketchPlane[1], 61);
    assert.equal(back(1).extrude.endDepth, 15);
});

test('partial shelves track custom wall heights for both label placements', () => {
    for (const placement of ['EVERY_COMPARTMENT', 'BACK_ROW_ONLY']) {
        const shelf = shelves(3, 2, 2, 13, 0.5, 'LEFT', 15, placement, 10);
        assert.deepEqual(shelf.profile, [9.5, -9.5]);
        assert.equal(shelf.extrude.endDepth, 15);
        assert.equal(shelf.pattern.instanceCountTwo, placement === 'BACK_ROW_ONLY' ? 1 : 2);
        assert.throws(() => shelves(3, 2, 2, 13, 10, 'LEFT', 15, placement, 10), /offset/);
    }
});
