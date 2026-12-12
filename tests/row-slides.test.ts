import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';

const source = readFileSync('script.js', 'utf8');
const body = source.match(/function dividerSlides\(.*?\) (\{.*?\n\})/s)![1];
const slides = new Script('(() => ' + body.replaceAll(' ~ ', ' + ') + ')()');

type Segment = { start: number[]; end: number[]; mid?: number[] };

function profile(shape: string, rows: number, height = 15, pitch = 40) {
    const lines = new Map<string, Segment>();
    const draw = (_: unknown, name: string, segment: Segment) => lines.set(name, segment);
    const noop = () => {};
    slides.runInNewContext({
        definition: { fingerSlideHeight: 10, fingerSlideType: shape, dividerThickness: 2 },
        layout: { height, pitch: [40, pitch], counts: [3, rows],
            hollow: { firstCorner: [-61, -60], secondCorner: [61, 61] } },
        context: {}, id: 'slides', Dims: { unitHeight: 7 }, millimeter: 1,
        FingerSlideType: { ROUNDED: 'ROUNDED' }, sqrt: Math.sqrt, vector: Array.of,
        plane: (origin: number[]) => assert.deepEqual(origin, [-61, -60, 7]),
        newSketchOnPlane: noop, skSolve: noop, skLineSegment: draw, skArc: draw,
        BoundingType: {}, qSketchRegion: noop, removeBodies: noop,
        opExtrude: (_: unknown, _id: string, options: { endDepth: number; direction: number[] }) => {
            assert.equal(options.endDepth, 122);
            assert.deepEqual(options.direction, [1, 0, 0]);
        },
        tolerantGreaterThan: (a: number, b: number) => a - b > 1e-9,
        regenError: (message: string) => new Error(message),
    });
    return lines;
}

test('existing bins default to full height with a front slide only', () => {
    for (const [field, value] of [['dividerHeightMode', 'DividerHeightMode.FULL_HEIGHT'],
        ['fingerSlidePlacement', 'FingerSlidePlacement.FRONT_ONLY']]) {
        assert.ok(source.includes("'Default' : " + value));
        assert.ok(source.includes("'" + field + "' : " + value));
    }
    assert.ok(source.includes('layout.counts[1] > 1 && definition.fingerSlidePlacement == FingerSlidePlacement.EVERY_ROW'));
});

test('each internal row adds one closed slide facing into the next opening', () => {
    for (const shape of ['CHAMFER', 'ROUNDED']) {
        for (const rows of [2, 3, 10]) {
            const lines = profile(shape, rows);
            assert.equal(lines.size, 3 * (rows - 1));
            for (let i = 1; i < rows; i++) {
                const y = 40 * i;
                const slide = lines.get('slide' + i)!;
                assert.deepEqual(slide.start, [y, 10]);
                assert.deepEqual(slide.end, [y + 10, 0]);
                assert.deepEqual(lines.get('wall' + i)!.end, slide.start);
                assert.deepEqual(lines.get('floor' + i)!.start, slide.end);
                assert.deepEqual(lines.get('floor' + i)!.end, lines.get('wall' + i)!.start);
                if (shape === 'CHAMFER') assert.equal(slide.mid, undefined);
                else {
                    const [x, z] = slide.mid!;
                    assert.ok(Math.abs(Math.hypot(x - y - 10, z - 10) - 10) < 1e-9);
                    assert.ok(x > y && x < y + 5 && z > 0 && z < 5);
                }
            }
        }
    }
});

test('internal slides must fit the divider height and leave an open floor', () => {
    assert.throws(() => profile('CHAMFER', 2, 9.99), /height/);
    assert.throws(() => profile('ROUNDED', 2, 10, 12), /depth/);
    assert.equal(profile('CHAMFER', 2, 10, 12.1).size, 3);
});
