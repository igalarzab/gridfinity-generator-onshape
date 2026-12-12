import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { testStudio } from './matrix.ts';

const source = readFileSync('script.js', 'utf8');
const alignment = { FULL_WIDTH: 'FULL_WIDTH', LEFT: 'LEFT', CENTER: 'CENTER', RIGHT: 'RIGHT' } as const;

// Run the arithmetic in the actual FeatureScript helper with edge coordinates in mm.
const body = source.match(/function labelOrigin\(.*?\) returns Vector (\{.*?\n\})/s)![1];
const lengthRange = JSON.parse(source.match(/const LABEL_LENGTH_RANGE = (.*);/)![1]) as number[];
const startBody = source.match(/function partialLabelStart\(.*?\) returns ValueWithUnits (\{.*?\n\})/s)![1];
const origin = new Script('function partialLabelStart(definition, left, right) ' + startBody + '\n(() => ' + body + ')()');

function labelOrigin(labelAlignment: keyof typeof alignment, labelLength: number, ends: number[]) {
    return origin.runInNewContext({
        definition: { labelAlignment, labelLength }, LabelAlignment: alignment,
        Dims: { bodyInternalFillet: 2.55 }, LABEL_LENGTH_RANGE: lengthRange, millimeter: 1,
        min: Math.min, max: Math.max, tolerantGreaterThan: (a: number, b: number) => a - b > 1e-9,
        regenError: (message: string, fields: string[]) => new Error(fields.join() + ': ' + message),
        context: {}, backEdge: {},
        evEdgeTangentLine: (_: unknown, { parameter }: { parameter: number }) =>
            ({ origin: [ends[parameter], 63.55, 7] }),
    }) as number[];
}

test('label alignment comes first and only partial shelves show length', () => {
    const group = source.slice(source.indexOf('if (definition.label)'), source.indexOf("'Add Finger Slide'"));
    const fields = Array.from(group.matchAll(/'Name' : '([^']+)'/g), match => match[1]);
    assert.deepEqual(fields, ['Alignment', 'Length', 'Label Placement', 'Depth', 'Vertical Offset']);
    assert.match(group, /if \(definition\.labelAlignment != LabelAlignment\.FULL_WIDTH\) \{\s*annotation \{ 'Name' : 'Length'/);
});

test('existing dialog and FeatureScript callers keep the full shelf and skip 2U labels', () => {
    assert.match(source, /'Default' : LabelPlacement\.EVERY_COMPARTMENT/);
    assert.match(source, /'labelPlacement' : LabelPlacement\.EVERY_COMPARTMENT/);
    assert.match(source, /'Default' : LabelAlignment\.FULL_WIDTH/);
    assert.match(source, /'labelAlignment' : LabelAlignment\.FULL_WIDTH/);
    assert.match(source, /'labelLength' : LABEL_LENGTH_RANGE\[1\] \* millimeter/);
    assert.equal(lengthRange[1], 30);
    const definitions = testStudio(source, 1).split('const cases = [')[1].split('];')[0].split(',\n');
    assert.ok(definitions.slice(0, 20).every(row => !/"label(Length|Alignment|Placement)" :/.test(row)));
    assert.ok(source.includes('if (!definition.filled && definition.label && definition.height > 2)'));
    assert.ok(source.includes('extrusion.endBound = BoundingType.UP_TO_FACE'));
    assert.ok(source.includes('extrusion.endBoundEntity = findFace(context, base.layer4Id, Orientation.RIGHT)'));
    assert.deepEqual(labelOrigin('FULL_WIDTH', 999, [2.6, 96]), [2.6 - 2.55, 63.55, 7]);
});

test('partial shelves start between the back fillets regardless of edge parameter direction', () => {
    // 2x3 at 35 pitch, 3 mm walls. Before centering, X runs from -2.95 to 101.55.
    const centerX = 49.3;
    for (const ends of [[2.6, 96], [96, 2.6]]) {
        for (const [mode, start] of [['LEFT', -46.7], ['CENTER', -15], ['RIGHT', 16.7]] as const) {
            const [x, y, z] = labelOrigin(mode, 30, ends);
            assert.ok(Math.abs(x - centerX - start) < 1e-9, mode);
            assert.deepEqual([y, z], [63.55, 7]);
        }
    }
    const labels = source.slice(source.indexOf('function labelCreate('), source.indexOf('function fingerSlideCreate('));
    assert.ok(labels.includes('const backEdge = findExtremeEdge(context, frontAndBackEdges, Orientation.BACK)'));
    assert.ok(labels.includes('labelOrigin(context, definition, backEdge)'));
    assert.ok(labels.includes("'direction' : evPlane(context, {'face' : Planes.right}).normal"));
    assert.ok(labels.includes('extrusion.endBound = BoundingType.BLIND'));
    assert.ok(labels.includes('extrusion.endDepth = definition.labelLength'));
});

test('a standard 1x1 has 33.2 mm of straight wall after both fillets', () => {
    const ends = [1.2, 34.4];
    for (const mode of ['LEFT', 'CENTER', 'RIGHT'] as const) {
        assert.ok(Math.abs(labelOrigin(mode, 33.2, ends)[0] - ends[0]) < 1e-9);
        for (const length of [-1, 0, 0.99, 33.21, 38.3]) {
            assert.throws(() => labelOrigin(mode, length, ends), /labelLength: .*fillets/);
        }
    }
    assert.equal(labelOrigin('RIGHT', 1, ends)[0], 33.4);
});

test('switching to a partial label suggests a fit without resizing explicit lengths', () => {
    const edit = source.match(/export function gridfinityEditLogic\(.*?\) returns map (\{.*?\n\})/s)![1];
    const logic = new Script('(() => ' + edit + ')()');
    function suggest(count: number, length = 30, edited = false, previous = 'FULL_WIDTH') {
        return logic.runInNewContext({
            definition: { label: true, labelAlignment: 'LEFT', labelLength: length, columns: 1,
                unitSize: 42, printClearance: 0.25, bodyWallThickness: 1.6,
                dividers: count > 1, compartmentColumns: count, dividerThickness: 1.6 },
            oldDefinition: { labelAlignment: previous }, specifiedParameters: { labelLength: edited },
            LabelAlignment: alignment, LABEL_LENGTH_RANGE: lengthRange, millimeter: 1,
            Dims: { bodyInternalFillet: 2.55 }, min: Math.min,
        }).labelLength;
    }
    assert.equal(suggest(1), 30);
    assert.ok(Math.abs(suggest(2) - 13.25) < 1e-9);
    assert.equal(suggest(2, 12), 12);
    assert.equal(suggest(2, 30, true), 30);
    assert.equal(suggest(2, 30, false, 'RIGHT'), 30);
    assert.equal(suggest(8), 30); // No valid partial length. Regeneration flags the field.
});
