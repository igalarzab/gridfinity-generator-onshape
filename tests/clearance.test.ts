import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { defaults } from './matrix.ts';

const source = readFileSync('script.js', 'utf8');

test('the dialog and FeatureScript callers share the original 0.25 mm clearance default', () => {
    assert.match(source, /PRINT_CLEARANCE_RANGE = \[0\.1, 0\.25, 0\.5\]/);
    assert.match(source, /isLength\(definition\.printClearance, \{ \(millimeter\): PRINT_CLEARANCE_RANGE/);
    assert.match(source, /'printClearance' : PRINT_CLEARANCE_RANGE\[1\] \* millimeter/);

    // Keep the regression matrix exercising callers that omit the new input.
    assert.ok(!('printClearance' in defaults));
});
