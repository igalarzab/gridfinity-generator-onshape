import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { previewParameters } from './preview.ts';

const source = readFileSync('script.js', 'utf8');
const body = (name: string) => source.match(new RegExp('function ' + name + '\\(.*? (\\{.*?\\n\\})', 's'))![1];

test('screws default to all cells and preview a different layout from magnets', () => {
    assert.match(source, /'Screw Placement', 'Default' : MagnetPlacement.ALL_CELLS/);
    assert.match(source, /'baseScrewPlacement' : MagnetPlacement.ALL_CELLS/);
    const params = new Map(previewParameters('test').map(p => [p.parameterId, p]));
    assert.equal(params.get('baseScrewPlacement')?.enumName, 'MagnetPlacement');
    assert.equal(params.get('baseScrewPlacement')?.value, 'PERIMETER_CELLS');
    assert.equal(params.get('baseMagnetPlacement')?.value, 'OUTER_CORNERS');
    assert.equal(params.get('baseScrewDepth')?.expression, '6 mm');
});

test('screw cuts use the selected layout without removers and stop below layer four', () => {
    const cut = new Script('function baseCreateHoles(context, definition, id, base, name, config) ' +
        body('baseCreateHoles').replaceAll(' ~ ', ' + ') + '\n(() => ' + body('baseCreateScrews') + ')()');
    for (const placement of ['ALL_CELLS', 'PERIMETER_CELLS', 'OUTER_CORNERS']) {
        for (const depth of [0.5, 4, 4.75, 6, 10]) {
            const noop = () => {};
            let actual;
            cut.runInNewContext({
                definition: { baseScrewPlacement: placement, baseScrewDiameter: 3, baseScrewDepth: depth,
                    baseMagnetPlacement: 'ALL_CELLS', baseMagnetEasyRemover: true },
                id: 'base', base: {}, context: {}, baseCalculateOffset: () => 2.95,
                Dims: { baseLayer2Height: 1.8 }, min: Math.min,
                baseHolesSketch: (_c: unknown, _d: unknown, _id: string, _b: unknown, r: number,
                    cfg: { placement: string; easyRemover: boolean }) => {
                    assert.equal(cfg.placement, placement);
                    assert.equal(cfg.easyRemover, false);
                    assert.equal(r, 1.5);
                    return {};
                },
                wallExtrude: (_c: unknown, _id: string, _r: unknown, cfg: { depth: number }) => {
                    actual = cfg.depth;
                    return {};
                },
                subtractParts: noop, removeBodies: noop,
            });
            assert.equal(actual, Math.min(depth, 4.75));
        }
    }
});

test('the warning identifies only the patterns that cannot fit', () => {
    const check = new Script('(() => ' + body('checkHardware').replaceAll(' ~ ', ' + ') + ')()');
    for (const magnets of [true, false]) for (const screws of [true, false]) {
        let message = '';
        const result = check.runInNewContext({
            definition: { magnets: true, screws: true, baseMagnetDiameter: 6, baseScrewDiameter: 3 },
            context: {}, id: 'bin',
            baseHasEnoughSizeForHoles: (_d: unknown, radius: number) => radius === 3 ? magnets : screws,
            reportFeatureWarning: (_c: unknown, _id: string, text: string) => { message = text; },
        });
        assert.equal(result.magnets, magnets);
        assert.equal(result.screws, screws);
        assert.equal(message.includes('magnet pockets'), !magnets);
        assert.equal(message.includes('screw holes'), !screws);
    }
});
