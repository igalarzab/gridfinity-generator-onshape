# Changelog

All notable changes to this project are documented in this file.

## [v3.1.0] - Unreleased

### Added

- Enable `Anti-Slide Notches` under `Add Stackable Lip` to help smaller bins stay aligned on sharp or rounded rims. The stops follow grid seams without increasing bin height. Existing bins and callers default to off. The editable preview enables them. [#2](https://github.com/igalarzab/gridfinity-generator-onshape/issues/2)
- Choose a custom divider height from the floor and read the opening width and depth. With dividers enabled, `Add Finger Slide` offers `Slide in Front Row Only` (default) or `Slide in Every Row`. Dividers still default to full height.
- Enable `Add Dividers` on hollow bins to set compartment rows, columns and divider thickness independently of the base grid. Existing bins and FeatureScript callers keep an open cavity by default. With `Add Label` enabled on bins 3U or taller, each compartment gets its own shelf by default. Shelves extend at most halfway into each compartment.
- Set `Screw Placement` independently to All Cells (default), Perimeter Cells or Outer Corners. Depth help explains the 4.75 mm base limit. Warnings identify skipped hole patterns.
- Choose `Magnet Placement` under `Add Magnets`. A 3x3 bin uses 36 pockets with `All Cells`, 32 with `Perimeter Cells` or 4 with `Outer Corners`. Easy Remover and Magnet Lead-In follow the selected pockets. Screw placement is independent. Existing bins and FeatureScript callers that omit `baseMagnetPlacement` default to `All Cells`. [#11](https://github.com/igalarzab/gridfinity-generator-onshape/pull/11)
- With dividers enabled, `Add Label` offers `Label Each Compartment` (default) or `Label Back Row Only`. The dialog suggests a fitting partial length up to 30 mm. Depth and Vertical Offset retain the original width and offset keys.
- `Alignment` is the first control under `Add Label`. Bins and the editable preview default to `Full Width`. Choose `Left`, `Center` or `Right` to shorten the shelf. With dividers, alignment and length apply to each compartment.
- Added offline tests that simulate Onshape requests without using API quota. Run `node --test tests/*.test.ts` with Node.js 24. [#10](https://github.com/igalarzab/gridfinity-generator-onshape/pull/10)
- Adjust `Print Clearance per Side` in `Advanced Config` from 0.1 to 0.5 mm without moving the grid or hole centers. Existing bins and callers that omit `printClearance` keep the 0.25 mm default. The editable preview uses 0.4 mm.
- Added an Onshape suite that checks dimensions and hole positions and compares bin volumes against a reference Git revision. It saves JSON measurements and can generate a side-by-side HTML report with validated PNGs. [#10](https://github.com/igalarzab/gridfinity-generator-onshape/pull/10)
- Live tests use a dedicated `Gridfinity Generator Tests` document and reject the production document. Public testing requires explicit opt-in because anyone can view the code, geometry and history. Git ignores local `.env` and `test-results/` files. [#10](https://github.com/igalarzab/gridfinity-generator-onshape/pull/10)
- PRs use zero Onshape calls by default. The owner can add the `onshape-preview` label to request one editable preview. Reapplying it refreshes that PR's Bin and Generator tabs and resets the bin settings. The example uses perimeter screws and corner magnets. [#16](https://github.com/igalarzab/gridfinity-generator-onshape/pull/16)

### Changed

- Successful Onshape previews now post a link in the PR conversation. Refreshes reuse the comment without additional Onshape calls.
- Magnet pockets and screw holes now share the same fit checks, sketch creation, cutting and cleanup logic. [#8](https://github.com/igalarzab/gridfinity-generator-onshape/pull/8)
- Fixed the nominal 8 mm hardware inset independently of the print clearance default. Existing magnet and screw positions stay unchanged.
- Centralized the base and cavity dimensions, front wall allowance for finger slides, and body height used by the shell and label. [#9](https://github.com/igalarzab/gridfinity-generator-onshape/pull/9)
- Added offline checks for the v3.0.0 dialog and expanded the manual suite from 16 to 24 cases covering magnet placement, 6 mm screw settings, partial labels, dividers, print clearance and anti-slide notches. Run the full comparison manually, locally or from GitHub Actions, before releases or significant changes. [#11](https://github.com/igalarzab/gridfinity-generator-onshape/pull/11)
- Reduced Onshape API usage by measuring bins during regeneration and building identical reference and candidate scripts only once.

### Fixed

- The live runner rejects stale measurements and retries rate-limited requests up to twice, waiting up to one hour per request without restarting the suite.
- Preview updates verify the PR is open at the current commit and check the link between its Bin and Generator tabs before overwriting either tab.
- Geometry tests check recorded volumes for the new magnet layouts when the reference lacks those options.

### Documentation

- Reorganized the [README](README.md) around a first bin, with sizing and fit examples, an option guide and separate FeatureScript inputs.
- Added a [manual regression matrix](TESTING.md#manual-checks) for bin geometry, base holes and downstream sketch references after upgrades. [#7](https://github.com/igalarzab/gridfinity-generator-onshape/pull/7)
- Documented [magnet placement](README.md#magnet-and-screw-placement), [live test setup and PR previews](TESTING.md), and [repository rules](AGENTS.md) for testing, changelog updates and semantic versioning.

## [v3.0.0] - 2026-12-01

### Breaking

- The wall thickness parameter is now `bodyWallThickness`. Check the Wall Thickness value after upgrading an existing feature and re-enter it if needed. FeatureScript callers should use the new parameter key.
- The Boolean operation ID changed from `Substract` to `Subtract`. After upgrading, check downstream references to faces or edges created by the magnet holes, screw holes, and bin hollowing operations.

### Changed

- Updated FeatureScript and the Onshape standard library imports from 2656 to 3132.

### Documentation

- Added a project changelog and corrected wording in the README and feature labels.

[Full changelog](https://github.com/igalarzab/gridfinity-generator-onshape/compare/v2.0.0...v3.0.0)

## [v2.0.0] - 2026-06-17

### Breaking

- Changed magnet and screw size inputs from radius to diameter. Existing feature definitions that used the old radius parameters need to be updated.

### Added

- Added an optional `Magnet Lead-In` setting for magnet holes.
- Added a `Lead-In Size` setting for the magnet lead-in, capped internally for small holes.

## [v1.1.0] - 2026-05-30

### Added

- Added an advanced `Unit Size` parameter.

### Changed

- Improved magnet and screw hole creation so holes are skipped when the selected size does not fit the generated base.
- Reused the configurable unit size throughout base, body, and pattern geometry.
- Centralized magnet easy-remover sizing.

## [v1.0.10] - 2026-03-21

### Fixed

- Fixed stackable-lip and label-height behavior for filled and non-stackable bins.

## [v1.0.9] - 2025-06-03

### Fixed

- Allowed 2-unit-tall bins to be generated without labels.

## [v1.0.8] - 2025-05-23

### Changed

- Increased the magnet easy-remover size.

## [v1.0.7] - 2025-05-23

### Added

- Added screw holes.
- Added optional easy removers for magnet holes.

### Changed

- Simplified internal geometry queries and renamed internal variables.

## [v1.0.6] - 2025-05-19

### Fixed

- Fixed wall thickness handling when the finger slide is enabled.

## [v1.0.5] - 2025-05-19

### Added

- Made the finger slide height configurable.

## [v1.0.4] - 2025-05-19

### Added

- Added the initial Gridfinity bin FeatureScript.
- Added magnet holes, stackable lips, shell/hollow geometry, labels, and finger slides.
- Added the feature icon, README, and license.
- Added configurable body wall thickness.

### Changed

- Moved labels and finger slides to opposite sides.
- Swapped row and column handling.

### Fixed

- Fixed early face-query issues in base geometry.
