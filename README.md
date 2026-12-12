# Gridfinity Onshape Generator

## Description
Custom FeatureScript for generating Gridfinity bins in Onshape. You can customise
the bins or fill them to the top so you can cut shapes into them.

## Features
* Start with standard Gridfinity dimensions
* Adjust **Advanced Config > Print Clearance per Side** from 0.1 to 0.5 mm
  for a tighter or looser fit. At the default 0.25 mm, two bins on adjacent
  cells have a 0.5 mm gap. At 0.4 mm, the gap is 0.8 mm and a three-column
  bin on a 42 mm grid is 125.2 mm wide. Each base shrinks with the bin.
  Grid spacing and hole centers stay fixed. If a hole would leave less
  than 0.5 mm of wall at the bottom, that hole pattern is skipped.
  FeatureScript callers can set `"printClearance" : 0.4 * millimeter` or
  omit it to keep the original dimensions.
* Create bins of any size
* Divide hollow bins into evenly spaced compartments with **Add Dividers** (off by default).
  Set **Compartment Rows** (front to back) and **Compartment Columns** (left to right)
  independently of the base grid. Each count defaults to 2 and accepts 1 to 50.
  **Opening (W x D)** shows the distance between straight walls in mm,
  before shelves and slides. **Divider Height** defaults to **Full Height**.
  Choose **Custom** for a height from the floor of at least 1 mm up to
  the underside of the lip or rim. Compartment shelves follow the divider height.
  Use 1 for an undivided direction. **Divider Thickness** defaults to 1.6 mm
  and accepts 1.2 to 10 mm. Leave at least 2.55 mm between walls. Full-height dividers
  stop below the stacking lip or sit flush with the rim on lipless bins.
  From 3U tall, **Add Label** gives each compartment its own shelf at the back.
  **Depth** and **Vertical Offset** apply to all shelves. The shelf projects at most
  halfway into the compartment and its sloped underside stops at the floor.
* Choose where to place magnets, customise their size and add cutouts for easy removal
* Choose screw positions independently of magnets and customise their size
* Fill the bin up to the lip or all the way to the top so you can cut shapes into it
* Create rounded or sharp stackable lips
* Add a label shelf to a hollow bin at least 3 units tall. The first control under
  **Add Label** is **Alignment**, which defaults to **Full Width**. Choose **Left**,
  **Center** or **Right** as viewed from the front to show **Length**.
  On first switching from Full Width, the dialog suggests up to 30 mm
  based on the opening. Length runs along the back wall
  and must fit between the corner fillets (1 to 33.2 mm on a standard 1x1).
  With dividers, alignment and length apply to each compartment, leaving
  2.55 mm at both ends for the corner fillets on partial shelves.
  Enable **Add Dividers** to show **Label Placement** under **Add Label**.
  Choose **Label Each Compartment** (default) or **Label Back Row Only**.
  **Depth** controls how far the shelf
  projects into the bin. **Vertical Offset** lowers it. The FeatureScript
  keys remain `labelWidth` and `labelOffset`. Set `labelPlacement` to
  `LabelPlacement.BACK_ROW_ONLY` for the rear row. For partial shelves,
  callers should supply a fitting `labelLength` if 30 mm is too long.
* Create a chamfered or rounded finger slide. With **Add Dividers** enabled,
  **Add Finger Slide > Finger Slide Placement** offers **Slide in Front Row Only**
  (default) or **Slide in Every Row**. Both give the same result with one row.
  An internal slide must fit the divider height and be shorter than the opening depth.

For a 15 mm divider with a slide at the front of each row, use the following
FeatureScript inputs on a hollow bin with multiple compartment rows.

```javascript
"dividers" : true,
"dividerHeightMode" : DividerHeightMode.CUSTOM,
"dividerHeight" : 15 * millimeter,
"fingerSlide" : true,
"fingerSlidePlacement" : FingerSlidePlacement.EVERY_ROW
```

## Magnet and screw placement
Expand **Add Magnets** and choose **Magnet Placement**. The default keeps the
existing layout. **Add Screws > Screw Placement** offers the same options
independently. Both default to **All Cells**. FeatureScript callers can set
`"baseScrewPlacement" : MagnetPlacement.OUTER_CORNERS` for four screw holes.
The lower three layers limit each cut to 4.75 mm from the underside, even
with the original 6 mm screw depth setting. A warning identifies any pattern
skipped for insufficient wall thickness or spacing. Other patterns still run.

| Placement | Holes | Magnets or screws for a 3x3 bin |
| --- | --- | --- |
| All Cells (default) | Four per cell | 36 |
| Perimeter Cells | Four per cell along the outside of the grid | 32 |
| Outer Corners | One at each outside corner of the bin | 4 |

Every cell is on the perimeter when a bin has only one or two rows or columns.
All three options give four pockets on a 1x1 bin.

## Installation
You can install the feature from the Onshape script page (follow the PDF instructions there):
https://cad.onshape.com/documents/3cbb7496bf21033c93732426/w/d2bf330d898a189967c4abb8/e/e6091b94a1bc548266623bd3

## Testing
Run `node --test tests/*.test.ts` with Node.js 24 for the required offline checks.
The owner can add the `onshape-preview` label to a trusted PR. The workflow
posts the editable Onshape link in the PR conversation. See the
[regression matrix](TESTING.md) to run the full geometry comparison manually.
