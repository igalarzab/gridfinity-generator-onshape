import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const source = readFileSync('script.js', 'utf8');

// Freeze the public v3.0.0 inputs, independent of the test runner's example values.
test('released parameter keys, types, defaults and numeric bounds remain compatible', () => {
    const dialog = source.split('export const gridfinityBin = defineFeature')[1].split('\n    }\n    {')[0];
    const ranges = new Map(Array.from(source.matchAll(/const (\w+_RANGE) = (\[.*?\]);/g),
        m => [m[1], JSON.parse(m[2])]));
    const inputs = new Map<string, unknown>();
    for (const match of dialog.matchAll(/is(Integer|Length)\(definition\.(\w+),\s*(.*?)\);/g)) {
        const bound = match[3].match(/\((\w+)\)\s*:\s*(\w+_RANGE)/);
        inputs.set(match[2], bound ? [match[1], bound[1], ...ranges.get(bound[2])] : match[3]);
    }
    for (const match of dialog.matchAll(/annotation\s*\{([^}]*)\}\s*definition\.(\w+) is (\w+);/g)) {
        inputs.set(match[2], [match[3], match[1].match(/'Default'\s*:\s*([\w.]+)/)?.[1] ?? 'false']);
    }
    const length = (min: number, value: number, max: number) => ['Length', 'millimeter', min, value, max];
    const released = {
        rows: 'POSITIVE_COUNT_BOUNDS', columns: 'POSITIVE_COUNT_BOUNDS', height: ['Integer', 'unitless', 2, 6, 50],
        magnets: ['boolean', 'true'], baseMagnetEasyRemover: ['boolean', 'true'], baseMagnetLeadIn: ['boolean', 'false'],
        baseMagnetDiameter: length(1, 6.5, 8.5), baseMagnetDepth: length(0.5, 2.4, 10), baseMagnetLeadInSize: length(0.1, 0.2, 2),
        screws: ['boolean', 'false'], baseScrewDiameter: length(1, 3, 8.5), baseScrewDepth: length(0.5, 6, 10),
        filled: ['boolean', 'false'], fillType: ['FillType', 'FillType.UNTIL_LIP'],
        stackableLip: ['boolean', 'true'], lipShape: ['TopLipShape', 'TopLipShape.SHARP'],
        label: ['boolean', 'true'], labelWidth: length(1, 13, 100), labelOffset: length(0, 0.5, 100),
        fingerSlide: ['boolean', 'true'], fingerSlideType: ['FingerSlideType', 'FingerSlideType.ROUNDED'],
        fingerSlideHeight: length(2, 10, 15), bodyWallThickness: length(1.2, 1.6, 10), unitSize: length(12, 42, 72),
    };
    for (const [key, spec] of Object.entries(released)) assert.deepEqual(inputs.get(key), spec, key);
    for (const [name, values] of Object.entries({
        FillType: ['COMPLETE', 'UNTIL_LIP'], TopLipShape: ['SHARP', 'ROUNDED'], FingerSlideType: ['CHAMFER', 'ROUNDED'],
    })) {
        const members = source.split('export enum ' + name + ' {')[1].split('}')[0].split(',').map(s => s.trim());
        for (const value of values) assert.ok(members.includes(value), name + '.' + value);
    }
});

test('PR events can only publish a preview on an explicit owner label action', () => {
    const workflow = readFileSync('.github/workflows/tests.yml', 'utf8');
    const condition = workflow.split('    if: >-')[1].split('    runs-on:')[0];
    assert.match(condition, /github\.actor == github\.repository_owner &&/);
    assert.match(condition, /github\.event_name == 'pull_request' && github\.event\.action == 'labeled' &&\s*github\.event\.label\.name == 'onshape-preview' && github\.run_attempt == 1 &&/);
});

test('dialog visibility only uses previously declared booleans and enums', () => {
    const dialog = source.split('export const gridfinityBin = defineFeature')[1].split('\n    }\n    {')[0];
    const fields = new Set<string>();
    for (const line of dialog.split('\n')) {
        const declaration = line.match(/definition\.(\w+) is (\w+);/);
        if (declaration && (declaration[2] === 'boolean' || source.includes('export enum ' + declaration[2] + ' {'))) {
            fields.add(declaration[1]);
        }
        if (!line.trim().startsWith('if (')) continue;
        for (const [, field] of line.matchAll(/definition\.(\w+)/g)) assert.ok(fields.has(field), line);
        assert.doesNotMatch(line, /[<>]/);
    }
});
