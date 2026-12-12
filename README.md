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
  Use 1 for an undivided direction. **Divider Thickness** defaults to 1.6 mm
  and accepts 1.2 to 10 mm. Leave at least 2.55 mm between walls. Dividers
  stop below the stacking lip or sit flush with the rim on lipless bins.
  From 3U tall, **Add Label** gives each compartment its own shelf at the back.
  **Depth** and **Vertical Offset** apply to all shelves. The shelf projects at most
  halfway into the compartment and its sloped underside stops at the floor.
* Choose where to place magnets, customise their size and add cutouts for easy removal
* Add screws to the bottom and customise their size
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
  For multiple rows, **Label Placement** selects **Every Compartment**
  (default) or **Back Row Only**. **Depth** controls how far the shelf
  projects into the bin. **Vertical Offset** lowers it. The FeatureScript
  keys remain `labelWidth` and `labelOffset`. Set `labelPlacement` to
  `LabelPlacement.BACK_ROW_ONLY` for the rear row. For partial shelves,
  callers should supply a fitting `labelLength` if 30 mm is too long.
* Create two types of finger slides (chamfer or fillet)

## Magnet placement
Expand **Add Magnets** and choose **Magnet Placement**. The default keeps the
existing layout. Screw holes stay in every cell regardless of magnet placement.

| Placement | Pockets | Magnets for a 3x3 bin |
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
The owner can request an editable preview by adding the `onshape-preview` label to a trusted PR. See the
[regression matrix](TESTING.md) to run the full geometry comparison manually.
