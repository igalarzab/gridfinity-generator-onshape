# Gridfinity Onshape Generator

## Description
Custom FeatureScript for generating Gridfinity bins in Onshape. You can customise
the bins or fill them to the top so you can cut shapes into them.

## Features
* All measurements strictly follow the Gridfinity standard
* Create bins of any size
* Choose where to place magnets, customise their size and add cutouts for easy removal
* Add screws to the bottom and customise their size
* Enable **Lightweight Base** to cut a tapered recess under each cell (16 mm opening, 4 mm deep). It defaults to off (`lightweightBase: false`) and skips unit sizes below 40 mm to leave room for hardware.
* Fill the bin up to the lip or all the way to the top so you can cut shapes into it
* Create rounded or sharp stackable lips
* Add labels to your bins and adjust their width and offset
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
Trusted PRs get an editable Onshape preview automatically. See the
[regression matrix](TESTING.md) to run the full geometry comparison manually.
