# Gridfinity bin regression matrix

## Automated checks

Use Node.js 24 from the repository root. No package install is required.

```sh
node --test tests/*.test.ts
```

This checks the test inputs, generated source, request signing, document guards
and failure handling with simulated API responses. It uses no Onshape API calls.
The editable preview regenerates one example. The manual suite measures geometry
across the regression matrix.

### One-time setup

Private documents are the default. On the [Free plan](https://cad.onshape.com/help/Content/Plans/managing_your_onshape_account_and_subscription.htm),
only use this runner if the source, candidate changes, measurements and
document history can be public. Anyone can view and copy the test document.
To opt in, set `ONSHAPE_PUBLIC_TESTS=true` before setup and for every run,
including as a repository Actions variable for CI. A visibility mismatch stops
the runner before upload.

1. Use a test account with only the documents needed for testing. Create an [Onshape API key](https://onshape-public.github.io/docs/auth/apikeys/)
   on `cad.onshape.com` with document read and write access. Keys act with the
   account's permissions. The runner's document checks do not restrict the key.
2. Expose `ONSHAPE_ACCESS_KEY` and `ONSHAPE_SECRET_KEY` through your shell or
   secret manager. Keep both out of Git.
3. Run `node tests/run.ts --setup` once. This creates a document named
   `Gridfinity Generator Tests` with a dedicated Feature Studio. Save the
   printed ID as `ONSHAPE_TEST_DOCUMENT` in your environment. If Feature Studio
   creation fails after the ID is printed, add one empty Feature Studio named
   `Gridfinity test generator` to that document instead of repeating setup.

### Manual geometry tests

```sh
node tests/run.ts
GRIDFINITY_BASE=origin/main node tests/run.ts --images
```

The runner overwrites the dedicated Feature Studio and one test feature in its
Part Studio. Keep those tabs exclusively for the runner. Do not run locally
while CI is using the same document. Changes appear in workspace history.
The runner creates no named Onshape versions or branches and rejects the
production document ID.

Each run loads `script.js` from the reference Git revision (default
`origin/main`) and then from the working directory. The test copy omits the
document-local icon and adds a wrapper that calls the real `gridfinityBin`
with the inputs in [cases.json](tests/cases.json). The wrapper measures the bin
during regeneration and stores the results in the Part Studio variable
`gridfinityMeasurements`. The runner reads that variable and verifies the run ID
and case number before comparing results. The Part Studio retains the last
candidate case for inspection.

- Geometry checks require one solid, centered bounds, Z origin, a positive
  volume and agreement with the reference volume within 0.01 mm³.
  When no reference is available for R-T, the runner checks `recordedVolume`
  from [the 20-case Onshape run](https://github.com/igalarzab/gridfinity-generator-onshape/actions/runs/48900930578)
  within 0.05 mm³. The two measurement methods differed by up to 0.027 mm³
  for those cases. Review geometry changes before updating recorded values.
- [FeatureScript measurements](tests/geometry.fs) use rays at known points to
  check the floor, label surface, wall positions, slide, filled top and
  expected bores. Length tolerance is 0.01 mm. These are sample points.
- Case P adds a 1x1x2 bin with a 10 mm rounded slide. Its front corners
  showed extra outlines in preview. The runner compares 12 corner samples
  with the reference, so an unchanged artifact can still pass.
- On HTTP 429 the runner waits for Onshape's `Retry-After` delay and retries
  the rejected request up to twice, with a total wait of at most one hour
  per request. The entire CI job has a 75-minute timeout. Other API errors
  and failed regenerations stop the run. Measurement failures
  are reported by case and set a nonzero exit code. See
  `test-results/measurements.json` for the two sets of measurements.
- `--images` also saves paired top or bottom views in
  `test-results/comparison.html` for visual review. There is no pixel threshold.
  A full run uses 87 API requests, or 127 with images. References from before
  Magnet Placement run cases A-Q. Cases R-T still check the candidate against
  the expected pocket and screw positions. If both scripts match,
  only the candidate is built, using 45 requests or 65 with images. This skips
  comparisons between revisions but keeps the recorded volume checks for R-T.
  Check the [annual API limits](https://onshape-public.github.io/docs/auth/limits/)
  before enabling CI.

Review intentional geometry changes against a known-good reference.
Use the manual checks below for detailed profiles, full sections and
downstream sketch references.

### GitHub Actions

The [workflow](.github/workflows/tests.yml) runs `offline` on every PR. It is
the only required check on `main`. The optional `preview` job runs automatically
after `offline` passes for same-repository PRs authored and triggered by the
repository owner. Reruns also require the owner. Before publishing, the job
checks that the PR is open and still points to the triggering commit.
A preview failure does not block merging.

Before a release or a significant change, the owner can run the full suite
from **Actions > Gridfinity tests > Run workflow**. Choose `main` and enter
a reference revision, such as the last release tag. The default `HEAD^1`
compares main with its first parent. Download the `gridfinity-regression`
artifact for the report. To test an unmerged branch, use the local commands
above with `GRIDFINITY_BASE=origin/main`. Manual runs use the shared regression
tabs and leave all PR previews alone.

To enable live checks, create an `onshape-tests` GitHub environment, store
the two API keys as environment secrets using the names above, and set
`ONSHAPE_TEST_DOCUMENT` as a repository Actions variable. Use environment
review protection if other people can edit workflows or push to your branches.
Only approve code you trust with the account's credentials. Leave the
repository document variable unset for offline-only CI.

### Editable PR previews

Each trusted PR gets a **Test PR in Onshape** link in its Actions summary
and a deployment URL. Include that direct link in the PR description and
when handing the PR back for testing. Open the link and double-click
**Gridfinity Bin** to try the controls on a 3x3 bin.

The runner reserves two tabs in the test document per PR, named
`PR 11 - Bin` and `PR 11 - Generator` for PR #11, for example. It refreshes
only that PR's preview on each run and resets the bin settings. Keep the
tab names intact. Copy the bin elsewhere to keep edits. If a tab is missing,
duplicated or linked to the wrong generator, the runner stops before writing.
Restore the original names and the single linked bin before retrying.
Preview creation uses
8 API requests and each refresh uses 6, excluding retries. Updates to the
same PR run serially. To refresh a trusted PR locally, run
`GRIDFINITY_PR=11 node tests/preview.ts` with the correct PR number and
the matching branch checked out.

## Manual checks

Run these cases in an empty Onshape Part Studio with the candidate FeatureScript.
Start each case from the settings below. Onshape remembers some values between bins.

- Enter sizes as rows x columns x height in grid units. All other measurements are in millimeters.
- Set Unit Size to 42 and Wall Thickness to 1.6. Use a hollow bin with a sharp stackable lip.
- Turn off magnets, screws, labels and finger slides unless the case enables them.

For each case, regenerate and check for one solid part centered on X and Y with its
bottom at Z = 0. Measure the outside dimensions in X x Y x Z order. Use a section
view for the floor, wall thickness and hole profiles. Measure walls on straight
sections away from fillets, slides and labels.

## Body and top

| Case | Size | Changes from setup | Outside dimensions | Check |
| --- | --- | --- | --- | --- |
| A | 1x1x2 | Label on | 41.5 x 41.5 x 18.4 | No label at 2U. The hollow starts at Z = 7. |
| B | 1x3x3 | Lip off, label width 8 and offset 1 | 125.5 x 41.5 x 21 | Three bases along X. The back label surface is at Z = 20. |
| C | 2x1x6 | Rounded lip, rounded slide height 10, label width 13 and offset 0.5 | 41.5 x 83.5 x 46.4 | Two bases along Y. Front wall is 2.6. The label is opposite the slide at Z = 40.1. |
| D | 2x3x4 | Unit Size 35, wall 3, chamfer slide height 5 | 104.5 x 69.5 x 32.4 | Six bases at 35 pitch. Front and back walls both measure 3. |
| E | 2x3x4 | Unit Size 35, lip off, slide off | 104.5 x 69.5 x 28 | The cavity measures 101.3 x 66.3 between straight walls. |
| F | 1x1x6 | Fill until lip | 41.5 x 41.5 x 46.4 | Solid body up to Z = 42 with a raised lip. |
| G | 1x1x6 | Fill until lip, lip off | 41.5 x 41.5 x 42 | Flat solid top at Z = 42. |
| H | 1x1x6 | Fill completely | 41.5 x 41.5 x 46.4 | Flat solid top at Z = 46.4 with no recess. |

## Base holes

Use a 1x1x6 bin unless specified. For magnets use All Cells, diameter 6.5 and depth 2.4
with Easy Remover and Magnet Lead-In off. For screws use diameter 3 and depth 4.
Enable only the hardware listed in each row.

| Case | Hardware | Changes from setup | Check from below and in section |
| --- | --- | --- | --- |
| I | Magnets | Easy Remover on | Four pockets, each with a cutout facing the center. |
| J | Screws | Size 2x3x6 | Four holes per base, 24 total, with no cutouts or lead-ins. |
| K | Both | Lead-in 0.2 | Four concentric pairs. Each screw bore continues past the magnet pocket. Only the pocket entry is chamfered. |
| L | Magnets | Diameter 4, lead-in 2 | The entry chamfer is capped at 1, half the pocket radius. |
| M | Both | Unit Size 23.5, Easy Remover on | Magnet pockets are skipped. Four screw holes remain. |
| N | Both | Unit Size 23.5, Easy Remover off | Four concentric pairs fit without the cutouts. |
| O | Both | Unit Size 12 | Both hole patterns are skipped. The bottom is solid. |
| Q | Magnets | Size 3x3x6, default placement | All nine cells have four pockets each, 36 total. |
| R | Both | Size 3x3x6, Perimeter Cells, lead-in 0.2 | 32 chamfered pockets and 36 screw bores. Only screws in the center cell. |
| S | Magnets | Size 3x3x6, Outer Corners, Easy Remover on | Four pockets total with inward-facing cutouts. All other positions are solid. |
| T | Both | Size 1x3x6, Unit Size 35, Outer Corners, lead-in 0.2 | Four chamfered pockets at the two ends and 12 screw bores. |

## Upgrade check

Create case K using the previous version. Add a sketch on the cavity floor and
project a circular pocket edge into it. Update the bin feature to the candidate
version and regenerate. Check that the sketch plane and projected edge still
resolve and the part volume is unchanged. Record the two versions, failing case
IDs and observed differences when reporting a regression.

## Lightweight Base

Compare each case with Lightweight Base off (the default) and on. Check for one
solid, unchanged outside dimensions and seating perimeter, and the same hardware
profiles in both sections. The offline checks cover the dimensions and clearance
limits. Verify the actual cuts in the dedicated test document.

| Setup | Check with Lightweight Base on |
| --- | --- |
| 1x1x2, no hardware | One centered 16 mm opening tapers at 45 degrees to an 8 mm flat at Z = 4. The cavity starts at Z = 7. Volume drops by about 469.14 mm³. |
| Case K, Unit Size 40, Easy Remover on | One recess separate from all four remover cutouts, lead-ins and screw bores. Repeat at 39.99 and check that the recess disappears and volume matches the off setting at that pitch. |
| Case J, Unit Size 40, screw diameter 8.5 | Six recesses clear of all 24 bores. |
| Cases R and S | Nine recesses including the middle cell. Retain the 32 pockets and 36 bores in R and four pockets with cutouts in S. |
| Case T, then repeat at Unit Size 72 | No recesses at 35. Three at 72, with the same four chamfered pockets and 12 bores. |
| Cases M and O | No recess or volume change. Keep the four screw holes in M and solid bottom in O. |
