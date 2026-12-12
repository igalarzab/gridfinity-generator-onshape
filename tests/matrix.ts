import { readFileSync } from 'node:fs';
import cases from './cases.json' with { type: 'json' };

export const defaults = {
    rows: 1, columns: 1, height: 6, unitSize: 42, bodyWallThickness: 1.6,
    filled: false, fillType: 'UNTIL_LIP', stackableLip: true, lipShape: 'SHARP',
    label: false, labelWidth: 13, labelOffset: 0.5,
    fingerSlide: false, fingerSlideType: 'ROUNDED', fingerSlideHeight: 10,
    magnets: false, baseMagnetDiameter: 6.5, baseMagnetDepth: 2.4,
    baseMagnetEasyRemover: false, baseMagnetLeadIn: false, baseMagnetLeadInSize: 0.2,
    screws: false, baseScrewDiameter: 3, baseScrewDepth: 4,
};

export type Case = {
    id: string;
    name: string;
    params: Partial<typeof defaults> & {
        baseMagnetPlacement?: string; printClearance?: number; lipTopNotches?: boolean;
        dividers?: boolean; compartmentRows?: number; compartmentColumns?: number;
        dividerThickness?: number; labelAlignment?: string; labelLength?: number;
    };
    size: number[];
    recordedVolume?: number;
    centerZ?: number;
    labelZ?: number;
    holes?: string;
    chamfer?: number;
};

export const matrix: Case[] = cases;
const geometry = readFileSync(new URL('./geometry.fs', import.meta.url), 'utf8');
export const enums = {
    fillType: 'FillType', lipShape: 'TopLipShape', fingerSlideType: 'FingerSlideType',
    baseScrewPlacement: 'MagnetPlacement',
    baseMagnetPlacement: 'MagnetPlacement', labelAlignment: 'LabelAlignment',
};

export function casesFor(source: string) {
    return matrix.filter(t =>
        (!t.params.baseMagnetPlacement || source.includes('export enum MagnetPlacement')) &&
        (!t.params.lipTopNotches || source.includes('definition.lipTopNotches is boolean')) &&
        (!t.params.dividers || (source.includes('export enum LabelAlignment') &&
            source.includes('definition.dividers is boolean') && source.includes('isLength(definition.printClearance'))));
}

function definition(test: Case) {
    const fields = Object.entries({ ...defaults, ...test.params }).map(([key, value]) => {
        let literal = String(value);
        if (typeof value === 'string') literal = enums[key as keyof typeof enums] + '.' + value;
        if (typeof value === 'number' && !['rows', 'columns', 'height', 'compartmentRows', 'compartmentColumns'].includes(key)) literal += ' * millimeter';
        return '"' + key + '" : ' + literal;
    });
    return '{' + fields.join(', ') + '}';
}

export function generatorSource(source: string) {
    // The icon is a blob local to the production document.
    const generator = source.replace(/^icon::import\(.*\);$/m, '').replace(", 'Icon': icon::BLOB_DATA", '');
    if (generator.includes('icon::') || !generator.includes('export const gridfinityBin = defineFeature')) {
        throw new Error('Review the Feature Studio imports and gridfinityBin entry point before uploading');
    }

    return generator;
}

export function testStudio(source: string, run: number) {
    const cases = casesFor(source);
    const probes = cases.map(test => measurements(test).rays);
    return generatorSource(source) + `
${geometry}
annotation { "Feature Type Name" : "Gridfinity regression" }
export const gridfinityRegression = defineFeature(function(context is Context, id is Id, definition is map)
    precondition {
        annotation { "Name" : "Case" }
        isInteger(definition.caseNumber, POSITIVE_COUNT_BOUNDS);
    }
    {
        const cases = [${cases.map(definition).join(',\n')}];
        gridfinityBin(context, id + "bin", cases[definition.caseNumber - 1]);
        const probes = ${JSON.stringify(probes)};
        const results = measureBin(context, ${run}, definition.caseNumber, probes[definition.caseNumber - 1]);
        setVariable(context, "gridfinityMeasurements", "[" ~ join(results, ",") ~ "]");
    }
);
`;
}

type Probe = { name: string; ray: number[]; expected?: number };

function hardware(test: Case, probes: Probe[]) {
    const p = { ...defaults, ...test.params };
    const magnets = test.holes === 'magnets' || test.holes === 'both';
    const screws = test.holes === 'screws' || test.holes === 'both';
    const radius = p.baseMagnetDiameter / 2;
    const inset = p.unitSize / 2 - 8;
    const placement = p.baseMagnetPlacement;
    for (let row = 0; row < p.rows; row++) {
        for (let col = 0; col < p.columns; col++) {
            const cx = (col - (p.columns - 1) / 2) * p.unitSize;
            const cy = (row - (p.rows - 1) / 2) * p.unitSize;
            function bottom(x: number, y: number, z: number, label = 'bottom') {
                probes.push({ name: label + ' at ' + x + ', ' + y, ray: [x, y, -1, 0, 0, 1], expected: z + 1 });
            }
            bottom(cx, cy, 0);
            if (test.holes === 'none') {
                for (const x of [-2, 2]) for (const y of [-2, 2]) bottom(cx + x, cy + y, 0);
                continue;
            }
            const perimeter = row === 0 || row === p.rows - 1 || col === 0 || col === p.columns - 1;
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
                const x = cx + sx * inset;
                const y = cy + sy * inset;
                const corner = col === (sx < 0 ? 0 : p.columns - 1) && row === (sy < 0 ? 0 : p.rows - 1);
                const selected = (placement !== 'OUTER_CORNERS' || corner) && (placement !== 'PERIMETER_CELLS' || perimeter);
                const pocket = magnets && selected ? p.baseMagnetDepth : 0;
                const chamfer = pocket ? test.chamfer ?? 0 : 0;
                const bore = screws ? Math.min(p.baseScrewDepth, 4.75) : pocket;
                bottom(x, y, bore, 'bottom center');
                bottom(x + sx * 1.45, y, bore);
                bottom(x + sx * 1.55, y, pocket, 'bottom pocket');
                bottom(x + sx * (radius - 0.05), y, pocket);
                bottom(x + sx * (radius + chamfer + 0.05), y, 0);
                if (test.chamfer) bottom(x + sx * (radius + test.chamfer / 2), y, chamfer / 2);
                if (p.baseMagnetEasyRemover && magnets) {
                    const d = (radius + 0.6) / Math.SQRT2;
                    bottom(x - sx * d, y - sy * d, pocket);
                }
            }
        }
    }
}

export function measurements(test: Case) {
    const [width, depth, height] = test.size;
    const p = { ...defaults, ...test.params };
    const probes: Probe[] = [];
    function top(name: string, x: number, y: number, z?: number) {
        probes.push({ name, ray: [x, y, height + 1, 0, 0, -1], expected: z === undefined ? undefined : height + 1 - z });
    }

    top('center', 0, 0, test.centerZ ?? 7);
    if (p.label) top('label', 0, depth / 2 - 5, test.labelZ ?? 7);
    if (test.id === 'V') {
        // The middle row divider crosses the origin, so probe each opening from above.
        for (const x of [-124 / 3, 0, 124 / 3]) {
            for (const y of [-6, 56]) {
                top('left shelf ' + x + ', ' + y, x - 10, y, 40.1);
                top('open floor ' + x + ', ' + y, x + 10, y, 7);
            }
        }
        for (const x of [-62 / 3, 62 / 3]) top('column divider ' + x, x, 20, 40.6);
    } else if (!p.filled) {
        const wall = p.bodyWallThickness;
        // Stay above the slide and below the label.
        const z = p.fingerSlide && p.height > 2 ? 7 + p.fingerSlideHeight + 1 : 9;
        for (const sign of [-1, 1]) {
            probes.push({ name: 'side ' + sign, ray: [0, 0, z, sign, 0, 0], expected: width / 2 - wall });
            if (test.id !== 'P') {
                const thickness = sign < 0 && p.fingerSlide ? Math.max(2.6, wall) : wall;
                probes.push({ name: 'end ' + sign, ray: [0, 0, z, 0, sign, 0], expected: depth / 2 - thickness });
            }
        }
        if (p.fingerSlide) {
            const radius = p.fingerSlideHeight;
            const rise = p.fingerSlideType === 'CHAMFER' ? radius / 2 : radius * (1 - Math.sqrt(0.75));
            top('slide midpoint', 0, -depth / 2 + Math.max(2.6, wall) + radius / 2, 7 + rise);
        }
    }
    if (test.id === 'P') {
        // Compare both front corners with the base commit, including the known 2U outlines.
        for (const x of [-17, -16, 16, 17]) for (const y of [-17, -16, -15]) top('corner ' + x + ', ' + y, x, y);
    }
    if (p.lipTopNotches) {
        // At 1.2 mm in from the rim each curved stop is 2 mm wide.
        const slope = height - (p.lipShape === 'ROUNDED' ? 0.65 : 1.2);
        for (const side of [-1, 1]) {
            for (const offset of [-1.1, -0.9, 0, 0.9, 1.1]) {
                const z = Math.abs(offset) < 1 ? height : slope;
                for (let col = 1; col < p.columns; col++) {
                    top(`column ${col} wall ${side} offset ${offset}`,
                        (col - p.columns / 2) * p.unitSize + offset, side * (depth / 2 - 1.2), z);
                }
                for (let row = 1; row < p.rows; row++) {
                    top(`row ${row} wall ${side} offset ${offset}`,
                        side * (width / 2 - 1.2), (row - p.rows / 2) * p.unitSize + offset, z);
                }
            }
        }
    }
    if (test.holes) hardware(test, probes);
    return {
        rays: probes.map(p => p.ray),
        names: ['min X', 'min Y', 'min Z', 'max X', 'max Y', 'max Z', ...probes.map(p => p.name)],
        expected: [-width / 2, -depth / 2, 0, width / 2, depth / 2, height, ...probes.map(p => p.expected)],
    };
}

export function compare(test: Case, actual: number[], baseline?: number[]) {
    const { names, expected } = measurements(test);
    const errors: string[] = [];
    const valid = (values: number[]) =>
        values.length === expected.length + 1 && values.every(Number.isFinite) && values[0] > 0;
    if (baseline && (!valid(baseline) || baseline.slice(7).some(v => v < 0))) {
        return ['Invalid reference measurements'];
    }
    if (!valid(actual)) {
        return ['Invalid geometry measurements or nonpositive volume'];
    }
    const volume = baseline?.[0] ?? test.recordedVolume;
    // Recorded volumes can vary slightly across Onshape evaluation methods.
    const tolerance = baseline ? 0.01 : 0.05;
    if (volume !== undefined && Math.abs(actual[0] - volume) > tolerance) {
        errors.push('Volume changed from ' + volume + ' to ' + actual[0] + ' mm³');
    }
    for (const [i, value] of actual.slice(1).entries()) {
        const target = expected[i] ?? baseline?.[i + 1];
        if ((i >= 6 && value < 0) || (target !== undefined && Math.abs(value - target) > 0.01)) {
            errors.push(names[i] + ' expected ' + (target ?? 'a hit') + ', got ' + value + ' mm');
        }
    }
    return errors;
}
