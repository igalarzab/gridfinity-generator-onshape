# Changelog

All notable changes to this project are documented in this file.

## [v3.1.0] - Unreleased

### Added

- Added `Magnet Placement` under `Add Magnets`. Choose `Perimeter Cells` or `Outer Corners` to use fewer magnets. The default `All Cells` preserves the old layout. Screw placement stays the same.
- Added required offline tests and automatic, optional Onshape previews for trusted PRs. Run the full geometry checks and visual comparison manually before releases or significant changes.

### Changed

- Centralized bin dimensions and shared the hole creation logic between magnets and screws.

### Fixed

- The live tests measure bins during regeneration so they no longer need a separate FeatureScript evaluation for every case.
- The live runner now waits up to an hour per rate-limited Onshape request and resumes the same test case without restarting the matrix.
- Preview updates check the current PR commit and the link between its Bin and Generator tabs before writing.
- Geometry tests check recorded volumes for the new magnet layouts when the reference lacks those options.

### Documentation

- Added a manual regression matrix and repository guidance for testing, PR previews and semantic versioning.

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
