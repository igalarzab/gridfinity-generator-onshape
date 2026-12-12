import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { defaults } from './matrix.ts';

const source = readFileSync('script.js', 'utf8');

test('the dialog and FeatureScript callers share the original 0.25 mm clearance default', () => {
    assert.match(source, /PRINT_CLEARANCE_RANGE = \[0\.1, 0\.25, 0\.5\]/);
    assert.match(source, /isLength\(definition\.printClearance, \{ \(millimeter\): PRINT_CLEARANCE_RANGE/);
    assert.match(source, /'printClearance' : PRINT_CLEARANCE_RANGE\[1\] \* millimeter/);

    // Keep the regression matrix exercising callers that omit the new input.
    assert.ok(!('printClearance' in defaults));
});

test('hardware keeps its 8 mm grid inset and the minimum 0.5 mm gap', () => {
    const body = source.match(/function baseHoleOffset\(.*?returns ValueWithUnits (\{.*?\n\})/s)![1];
    const offset = new Script('(() => ' + body + ')()');
    const clearance = Number(source.match(/baseHoleClearance: ([\d.]+) \* millimeter/)![1]);
    for (const pitch of [19.69, 19.7, 35, 42, 72]) {
        for (const fit of [0.1, 0.25, 0.5]) {
            const center = offset.runInNewContext({
                definition: { unitSize: pitch / 1000, printClearance: fit / 1000 },
                millimeter: 0.001, Dims: { baseHoleClearance: clearance * 0.001 },
            });
            assert.ok(Math.abs(center * 1000 - (pitch / 2 - 8)) < 1e-10);
            assert.equal(2 * center >= 0.0032 + 0.0005, pitch >= 19.7);
        }
    }
});
