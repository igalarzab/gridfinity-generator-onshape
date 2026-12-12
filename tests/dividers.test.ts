import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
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
