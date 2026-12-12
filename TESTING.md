# Gridfinity bin regression matrix

## Automated checks

Use Node.js 24 from the repository root. No package install is required.

```sh
node --test tests/*.test.ts
```

This checks the v3.0.0 dialog keys, types, defaults and bounds, test inputs,
generated source, request signing, document guards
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
  Two complete 24-case revisions use 103 API requests, or 151 with images,
  before retries. A v3.0.0 reference runs A-Q and U, costing 91 requests
  across both revisions or 133 with images. Identical scripts run once
  (53 requests, 77 with images). Cases missing from the reference still
  get absolute measurements, including recorded volumes for R-T.
  Check the [annual API limits](https://onshape-public.github.io/docs/auth/limits/)
  before enabling CI.

Review intentional geometry changes against a known-good reference.
Use the manual checks below for detailed profiles, full sections and
downstream sketch references.

### GitHub Actions

The [workflow](.github/workflows/tests.yml) runs `offline` on every PR. It is
the only required check on `main`. Opening, updating or reopening a PR
uses zero Onshape calls. To request a single preview after offline checks,
the repository owner adds the `onshape-preview` label to their trusted
same-repository PR. Create the label once if needed. Remove it and add it
again to request a refresh. Keeping the label, applying another label or
rerunning a PR workflow does not republish. Before publishing, the job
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

After a successful preview, look for **Test PR in Onshape** in the PR
conversation, Actions summary or deployment. Refreshes update the same bot
comment. A marked owner comment with the same link is left in place.
The comment job only contacts GitHub. Include the direct link in the PR description and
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

## Internal dividers

Enable **Add Dividers** for these checks only. Counts are compartment rows x columns.
Measure openings between straight walls, away from the label and slide.

| Bin | Compartments | Changes from setup | Check |
| --- | --- | --- | --- |
| 3x3x6 | 2x3 | Thickness 2, label on, clearance 0.4 per side, Outer Corners magnets with Easy Remover | Preview has six 39.33 x 60 compartments. Check for six separate shelves at Z = 40.1, each 39.33 wide along X. They span Y = -14 to -1 and 48 to 61. Turn labels off and verify all shelves disappear, both crossings stay intact and four magnet pockets remain. |
| 1x1x2 | 1x2 | Thickness 1.6, lip off, label on | One wall along Y, flush at Z = 14. Both openings are 18.35 wide. No label at 2U. |
| 2x1x6 | 2x1 | Thickness 1.6, rounded lip, rounded slide height 10, label depth 13 and offset 0.5 | One wall along X centered at Y = 0.5. Both openings are 38.85 deep. Check the front slide and one shelf per row. The front shelf attaches to the divider. |
| 1x1x6 | 1x1 | Thickness 10 | Same volume as dividers off. Change to 2x2, then test both fill modes. Divider controls disappear and neither fill leaves a cavity. |
| 1x1x6 | 1x5 | Thickness 10 | Reject the layout. Reduce thickness to 1.6 and check for four walls. |
| 1x1x6 | 1x2 | Unit Size 15, wall 1.2, divider thickness 7 | Both openings are 2.55 wide. Increasing divider thickness to 7.1 should fail the clearance check. |
| 1x1x6 | 3x1 | Thickness 1.6, label depth 13 | Each of the three 11.7 mm deep rows gets a shelf projecting 5.85 mm. Set Depth to 4 and check all three project 4 mm. |
| 1x2x3 | 1x3 | Thickness 2, label depth 13 and offset 0.5 | Three shelves stop at the column walls. Each projects 12.1 mm, with the underside meeting the floor. Set Vertical Offset to 13 and check for an offset error. |

## Divider height and row slides

- Start from the six-compartment example above. Check the opening reads
  39.33 x 60 mm. Set Custom to 15 mm. All walls should end at Z = 22 and
  shelves at Z = 21.5 with a 0.5 mm offset. A 34 mm divider must fail with
  the stacking lip and fit without it. Restore Full Height.
- Enable the 10 mm finger slide. Compare Slide in Front Row Only and Slide in Every Row using
  both slide shapes. In a section through each opening, verify a 10 mm
  radius or equal 10 mm chamfer at every front edge. Check three rows too.
  Custom 9 mm must flag the 10 mm internal slide. Check one row remains
  unchanged for both placement options. Turning slides off removes all slides.

## Body and top

| Case | Size | Changes from setup | Outside dimensions | Check |
| --- | --- | --- | --- | --- |
| A | 1x1x2 | Label on | 41.5 x 41.5 x 18.4 | No label at 2U. The hollow starts at Z = 7. |
| B | 1x3x3 | Lip off, label depth 8 and offset 1 | 125.5 x 41.5 x 21 | Three bases along X. The back label surface is at Z = 20. |
| C | 2x1x6 | Rounded lip, rounded slide height 10, label depth 13 and offset 0.5 | 41.5 x 83.5 x 46.4 | Two bases along Y. Front wall is 2.6. The label is opposite the slide at Z = 40.1. |
| D | 2x3x4 | Unit Size 35, wall 3, chamfer slide height 5 | 104.5 x 69.5 x 32.4 | Six bases at 35 pitch. Front and back walls both measure 3. |
| E | 2x3x4 | Unit Size 35, lip off, slide off | 104.5 x 69.5 x 28 | The cavity measures 101.3 x 66.3 between straight walls. |
| F | 1x1x6 | Fill until lip | 41.5 x 41.5 x 46.4 | Solid body up to Z = 42 with a raised lip. |
| G | 1x1x6 | Fill until lip, lip off | 41.5 x 41.5 x 42 | Flat solid top at Z = 42. |
| H | 1x1x6 | Fill completely | 41.5 x 41.5 x 46.4 | Flat solid top at Z = 46.4 with no recess. |

## Anti-slide notches

The option defaults off under **Add Stackable Lip**. The editable 3x3 preview
enables it to show eight stops. Changing compartment counts should leave
them in place. Check for one solid, an unchanged outer profile and a
continuous rounded outside edge on the rounded lip.

| Case | Setup | Check |
| --- | --- | --- |
| W | 1x3x6, sharp lip, standard pitch and clearance | Front and back each have stops at X = +/-21. No end stops. |
| X | 2x3x6, rounded lip, 35 mm pitch, 0.5 mm clearance | Front and back have stops at X = +/-17.5. Left and right each have one at Y = 0. |

Both cases probe the flat tops and adjacent slopes 1.2 mm inside the rim.
Check that disabling the option restores the plain lip. Try 1x1, lipless
and completely filled bins with the option retained. None should gain stops.
For a physical fit check, seat matching 1x1 bins side by side and try sliding
one along the rim. Check that the feet seat fully and lift out without binding.

## Label shelves

Enable and expand **Add Label** and **Add Finger Slide**. With **Add Dividers**
off, neither section should show placement. Turn dividers on and check that
**Label Each Compartment** appears under **Add Label** and **Slide in Front Row Only**
under **Add Finger Slide**. Disable each feature separately and verify the
other feature keeps its selector. Turn dividers off to hide both selectors.

Under **Add Label**, **Alignment** comes first and defaults to **Full Width**. Choosing
**Left**, **Center** or **Right** should reveal **Length** just below **Alignment**.
Look down with the front at the bottom, so left is negative X. Measure the shelf
along the straight back wall, clear of the corner fillets.

On a 1x1x6 with 2x2 compartments and standard settings, switch from Full
Width to Left. Expect 13.25 mm. Set 12 mm, change alignment and check it
stays at 12 mm. Label Back Row Only should leave two shelves. Set compartment
columns to one and verify that one back shelf remains.

| Case | Size | Changes from setup | Check |
| --- | --- | --- | --- |
| L1 | 2x3x4 | Unit Size 35, wall 3, Depth 8, Vertical Offset 1, Length 30 | Switch Alignment from Left to Center to Right. X spans -46.7 to -16.7, -15 to 15 and 16.7 to 46.7 respectively. Each shelf projects 8 from the back wall at Y = 31.75 and has its top at Z = 25.6. |
| L2 | 1x1x6 | Right, Length 33.2 | Both ends meet the fillet tangencies at X = +/-16.6. Length 33.21 must flag Length. Switch to Full Width and check the shelf reaches both side walls. |
| L3 | 2x1x6 | Rounded slide height 10, rounded lip, Left, Length 12 | Shelf sits opposite the slide at Z = 40.1, from X = -16.6 to -4.6. The right side stays open. |
| L4 | 1x1x2 | Center, Length 40 | Regenerates without a shelf or length error. Raising height to 3 must flag Length. Disabling Add Label clears the error. |
| L5 | 3x3x6 | Preview with 0.4 clearance, 2x3 compartments, 2 mm dividers, Length 30 | Each shelf spans 39.33 mm at Full Width. Switch to Left, Center and Right. Each 30 mm shelf starts 2.55, 4.67 or 6.78 mm from its own left wall. Length 35 must flag Length. |

## Screw placement

On the 3x3 preview, check for 32 perimeter screw bores and four corner magnet
pockets. Section the bin and check that 6 mm screw cuts stop at 4.75 mm.
Switch screws to Outer Corners and magnets to All Cells. Expect four concentric
bores and 36 pockets. Disable magnets and verify four bores remain. Try a
1x3 bin with Perimeter Cells (12 bores) and Outer Corners (four).
Verify warnings for M (magnets), O (both), and 8.5 mm screws at 0.4 mm
clearance with 6.5 mm magnets (screws only). Check the other pattern still cuts.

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

## Print clearance

Use **Advanced Config > Print Clearance per Side**. Keep it at 0.25 unless
a case specifies another value. Use the [base hole settings](#base-holes)
for hardware. Check that the dialog rejects 0.09 and 0.51.

| Setup | Clearance per side | Check |
| --- | --- | --- |
| 1x1x6 | 0.1 | Outside 41.8 x 41.8 x 46.4. The bottom face is 35.9 wide. |
| 2x3x6, Unit Size 35, Outer Corners and screws | 0.5 | Outside 104 x 69 x 46.4. Six bases, each 28.1 wide at Z = 0, on 35 pitch. Four pockets at X = +/-44.5, Y = +/-27, concentric with four of the 24 screw bores. |
| 3x3x6, magnets and screws | 0.4 | Outside 125.2 x 125.2 x 46.4. Switch from All Cells to Perimeter Cells to Outer Corners. Expect 36, 32 and 4 pockets respectively. All 36 screw centers stay 13 from their cell center along each axis. |
| Case K, magnet diameter 8.5, lead-in off | 0.3 then 0.31 | Four pockets with 0.5 of wall at 0.3. At 0.31 only the four screw bores remain. |
| 1x1x6, Unit Size 19.7, screws of diameter 3.2 | 0.25 then 0.5 | Four bores with a 0.5 gap at both settings. Reduce Unit Size to 19.69 and check that all four disappear. |
| Cases M and N | 0.1 then 0.5 | At both settings only N has magnet pockets. Screw centers stay at X and Y = +/-3.75. |

## Additional geometry probes

- U uses the dialog screw depth of 6 mm and checks the bore stops at 4.75 mm.
- V uses a 3x3 bin, 0.4 mm clearance, two rows by three columns of compartments,
  2 mm dividers and 15 mm left-aligned shelves. Check both wall directions,
  all six shelves, and the open floor beside each shelf.

## Upgrade check

Create case K using the previous version. Add a sketch on the cavity floor and
project a circular pocket edge into it. Update the bin feature to the candidate
version and regenerate. Check that the sketch plane and projected edge still
resolve and the part volume is unchanged. Record the two versions, failing case
IDs and observed differences when reporting a regression.
