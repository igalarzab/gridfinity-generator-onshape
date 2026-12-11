# Gridfinity Onshape Generator

## Description
Custom FeatureScript for generating Gridfinity bins in Onshape. You can customise
the bins or fill them to the top so you can cut shapes into them.

## Features
* All measurements strictly follow the Gridfinity standard
* Create bins of any size
* Add magnets to the bottom, customise their size and add cutouts for easy removal
* Add screws to the bottom and customise their size
* Fill the bin up to the lip or all the way to the top so you can cut shapes into it
* Create rounded or sharp stackable lips
* Add labels to your bins and adjust their width and offset
* Create two types of finger slides (chamfer or fillet)

## Installation
You can install the feature from the Onshape script page (follow the PDF instructions there):
https://cad.onshape.com/documents/3cbb7496bf21033c93732426/w/d2bf330d898a189967c4abb8/e/e6091b94a1bc548266623bd3

## Testing
Run `node --test tests/*.test.ts` with Node.js 24 for offline checks. See the
[regression matrix](TESTING.md) for live Onshape tests and visual comparisons.
