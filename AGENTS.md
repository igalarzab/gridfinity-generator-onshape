# Gridfinity Generator for Onshape

## Changelog and versioning

- Update `CHANGELOG.md` in every PR, including changes to tests, tooling and documentation. Before handoff, check the diff against the PR base and verify that the entry covers the final changes.
- Choose the next Semantic Versioning bump without asking. Start from the latest released Git tag and use the highest impact of all pending changes.
  - **Patch** (`v3.0.0` to `v3.0.1`) for compatible fixes, refactors, tests, tooling or documentation.
  - **Minor** (`v3.0.0` to `v3.1.0`) for backward-compatible features, new optional parameters or deprecations.
  - **Major** (`v3.0.0` to `v4.0.0`) for incompatible changes to existing bins, FeatureScript callers or downstream references. Describe how to migrate.
- Keep one pending section at the top, formatted as `## [vX.Y.Z] - Unreleased`. Reuse it across PRs and raise the planned version if needed. Preserve other entries when resolving conflicts. Do not bump once per commit or PR.
- Group concise entries under `Breaking`, `Added`, `Changed`, `Fixed` or `Documentation`. Explain what changed and what users need to do.
- Replace `Unreleased` with the release date in `YYYY-MM-DD` format only when releasing. Leave released entries intact. Create Git tags or publish releases only when explicitly requested.

## Implementation

- Use only the ASCII hyphen-minus (`-`) for dashes in prose.
- Keep changes small, direct and consistent with existing patterns. Use descriptive names, focused functions, explicit types where supported and actionable errors. Remove dead code and comment only non-obvious intent.
- State assumptions when requirements are ambiguous.
- `script.js` is Onshape FeatureScript. Preserve existing parameter keys, defaults, operation IDs and geometry unless a change is intentional. Check both the feature dialog and FeatureScript callers when adding parameters.
- Update `README.md` for user-facing options and `TESTING.md` for changes to verification or manual checks.

## Testing and Onshape

- Run `node --test tests/*.test.ts` with Node.js 24 and `git diff --check`. Add regression cases for geometry changes. Offline tests simulate Onshape. Keep the full geometry suite manual for releases and significant changes as described in `TESTING.md`.
- Use only the dedicated `Gridfinity Generator Tests` document. Never modify production or Demo Bin for testing. Never create Onshape versions.
- The test document is public. Only upload trusted, public code. Keep credentials out of Git, logs, reports and PR descriptions.
- Use zero Onshape calls by default. Never add the `onshape-preview` label, run a live test or refresh a preview without explicit approval for that run. Report skipped checks and omit the preview URL when no current preview was requested.
- Give each approved preview its own editable Bin and Generator tabs. Reuse that PR's tabs on updates. Never reuse another PR's tabs or hand out the shared regression tab as a preview.
- For approved previews, include the direct Onshape Part Studio URL from the Actions summary in both the PR description and the final handoff. If the preview fails, report the failure and fix it before claiming it works.

## Pull requests

- Open PRs ready for review unless the user explicitly requests a draft. Never credit AI tools in commits or PRs.
- Describe interface changes, verification results and any remaining manual checks. Check the required `offline` job and the optional `preview` job on the latest commit. Report full geometry results separately and distinguish skipped jobs from successful tests.
