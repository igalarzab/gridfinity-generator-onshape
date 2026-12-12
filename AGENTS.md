# Gridfinity Generator for Onshape

## Changelog

- Update `CHANGELOG.md` in every PR, including changes to tests, tooling and documentation.
- Choose the next Semantic Versioning bump without asking. Start from the latest released Git tag and use the highest impact of all pending changes.
  - **Patch** (`v3.0.0` to `v3.0.1`) for compatible fixes, refactors, tests, tooling or documentation.
  - **Minor** (`v3.0.0` to `v3.1.0`) for backward-compatible features, new optional parameters or deprecations.
  - **Major** (`v3.0.0` to `v4.0.0`) for incompatible changes to existing bins, FeatureScript callers or downstream references. Describe how to migrate.
- Keep one pending section at the top, formatted as `## [vX.Y.Z] - Unreleased`. Reuse it across PRs and raise the planned version if needed.
- Group concise entries under `Breaking`, `Added`, `Changed`, `Fixed` or `Documentation`. Explain what changed and what users need to do.

## Implementation

- Keep changes small, direct and consistent with existing patterns.
- State assumptions when requirements are ambiguous.
- `script.js` is Onshape FeatureScript.
- Update `README.md` for user-facing options and `TESTING.md` for changes to verification or manual checks.

## Testing and Onshape

- Run `node --test tests/*.test.ts` with Node.js 24 and `git diff --check`. Add regression cases for geometry changes. Offline tests simulate Onshape.
- The test document is public. Only upload trusted, public code. Keep credentials out of Git, logs, reports and PR descriptions.
- Use zero Onshape calls by default. Never add the `onshape-preview` label.
- Give each approved preview its own editable Bin and Generator tabs. Reuse that PR's tabs on updates. Never reuse another PR's tabs or hand out the shared regression tab as a preview.
