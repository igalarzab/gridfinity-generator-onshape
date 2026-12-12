import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const source = readFileSync('script.js', 'utf8');
const dims = Object.fromEntries(
    Array.from(source.matchAll(/^ +(\w+): ([\d.]+) \* millimeter,/gm), m => [m[1], Number(m[2])])
);

function maximum(range: string) {
    const match = source.match(new RegExp('const ' + range + ' = \\[.*, ([\\d.]+)\\];'));
    assert.ok(match, range);
    return Number(match[1]);
}

test('lightweight base is opt-in for the dialog and callers and cuts only the pattern seed', () => {
    assert.match(source, /'Name' : 'Lightweight Base', 'Default' : false[^}]*}\s*definition\.lightweightBase is boolean/);
    assert.match(source, /'lightweightBase' : false/);
    const seed = source.slice(source.indexOf('function baseCreate('), source.indexOf('linearPattern(context'));
    assert.match(seed, /if \(definition\.lightweightBase && definition\.unitSize >= Dims\.baseRecessMinimumPitch\) \{\s*baseCreateRecess\(/);
    assert.match(source, /'topRadius': Dims\.baseRecessRadius - Dims\.baseRecessDepth/);
});

test('the recess stays below the shared floor and clears the largest hardware at minimum pitch', () => {
    const { baseRecessRadius: radius, baseRecessDepth: depth, baseRecessMinimumPitch: pitch } = dims;
    assert.deepEqual([radius, depth, pitch], [8, 4, 40]);
    const offset = dims.baseLayer1Height + dims.baseLayer3Height;
    assert.ok(depth < offset + dims.baseLayer2Height);
    const halfBottom = pitch / 2 - offset - dims.unitSeparator;
    assert.ok(halfBottom - radius >= 8);
    // All layouts select from the same four locations. Larger pitches move them farther out.
    const distance = Math.SQRT2 * (halfBottom - dims.baseHoleClearance);
    const pocket = maximum('MAGNETS_DIAMETER_RANGE') / 2 + dims.baseHoleRemoverRadius + maximum('MAGNET_LEAD_IN_SIZE_RANGE');
    const screw = maximum('SCREWS_DIAMETER_RANGE') / 2;
    assert.ok(distance - Math.max(pocket, screw) - radius >= 1.4);
});
