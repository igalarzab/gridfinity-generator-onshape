import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { casesFor, matrix, compare, measurements } from './matrix.ts';
import { openFixture, request, setup } from './onshape.ts';
import { publishPreview } from './preview.ts';

type Result = { values: number[]; image?: string };

async function measure(upload: Awaited<ReturnType<typeof openFixture>>, source: string, images: boolean) {
    const generate = await upload(source);
    const results = new Map<string, Result>();
    for (const [i, test] of casesFor(source).entries()) {
        try {
            results.set(test.id, await generate(test, i + 1, images));
        } catch (error) {
            throw new Error(test.id + ' ' + test.name + ' failed', { cause: error });
        }
    }
    return results;
}

function render(image?: string) {
    return image ? '<img width="420" src="data:image/png;base64,' + image + '">' : '';
}

async function run() {
    const args = process.argv.slice(2);
    const isPublic = process.env.ONSHAPE_PUBLIC_TESTS === 'true';
    if (args.length === 1 && args[0] === '--setup') return setup(isPublic);
    if (args.some(arg => arg !== '--images')) throw new Error('Usage: node tests/run.ts [--setup | --images]');
    const documentId = process.env.ONSHAPE_TEST_DOCUMENT;
    if (!documentId) throw new Error('Missing ONSHAPE_TEST_DOCUMENT. See TESTING.md for setup.');
    const images = args.includes('--images');
    const ref = process.env.GRIDFINITY_BASE || 'origin/main';
    const base = execFileSync('git', ['show', '--no-textconv', '--end-of-options', ref + ':script.js'], { encoding: 'utf8' });
    const candidate = readFileSync('script.js', 'utf8');
    if (casesFor(candidate).length !== matrix.length) throw new Error('Candidate lacks magnet placement support.');
    const upload = await openFixture(documentId, request, isPublic);
    const pr = process.env.GRIDFINITY_PR;
    if (pr) {
        const url = await publishPreview(documentId, isPublic, pr, candidate);
        console.log('Onshape preview ' + url);
        if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'url=' + url + '\n');
        if (process.env.GITHUB_STEP_SUMMARY) {
            appendFileSync(process.env.GITHUB_STEP_SUMMARY, '[Test PR #' + pr + ' in Onshape](' + url + ')\n');
        }
    }
    const changed = base !== candidate;
    console.log(changed ? 'Measuring reference ' + ref : 'Source matches ' + ref + ', running absolute checks only');
    const baseline = changed ? await measure(upload, base, images) : undefined;
    console.log('Measuring candidate');
    const results = await measure(upload, candidate, images);

    mkdirSync('test-results', { recursive: true });
    const report = [];
    let html = '<!doctype html><meta charset="utf-8"><title>Gridfinity comparison</title>';
    html += changed ? '<h1>Reference (left) and candidate (right)</h1>' : '<h1>Candidate matches reference source</h1>';
    for (const test of matrix) {
        const before = baseline?.get(test.id);
        const after = results.get(test.id)!;
        const errors = compare(test, after.values, before?.values);
        if (errors.length) process.exitCode = 1;
        const label = test.id + ' ' + test.name;
        console.log((errors.length ? 'FAIL ' : 'PASS ') + label, ...errors);
        const metrics = ['volume (mm³)', ...measurements(test).names];
        report.push({ case: label, errors, metrics, reference: before?.values, candidate: after.values });
        if (images) {
            html += '<h2>' + label.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</h2>';
            if (changed && !before) html += '<p>New case. Candidate only.</p>';
            html += render(before?.image) + render(after.image);
        }
    }
    writeFileSync('test-results/measurements.json', JSON.stringify(report, null, 2));
    if (images) writeFileSync('test-results/comparison.html', html);
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
