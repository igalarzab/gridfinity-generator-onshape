# Gridfinity Generator for Onshape

Design a Gridfinity bin in an Onshape Part Studio with the **Gridfinity Bin**
custom feature. Make an open bin for loose parts, divide it into compartments,
or start with a solid blank and cut pockets to fit your tools.

[Open the generator in Onshape][onshape] · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/igalarzab/gridfinity-generator-onshape/issues)

## Make your first bin

1. Open the [Onshape document][onshape] and follow the PDF instructions there
   to add **Gridfinity Bin** to your toolbar.
2. In your own Part Studio, select **Gridfinity Bin**.
3. Under **Dimensions**, set **Rows** to **2**, **Columns** to **1** and
   **Height** to **6**. Leave **Fill the bin** off and **Add Stackable Lip** on.
4. Turn off **Add Magnets** if you want a plain base. Confirm the feature
   with the green check mark.

With the standard settings, the bin is **41.5 mm wide, 83.5 mm deep and
46.4 mm tall**. It occupies two grid cells front to back. Edit the feature
to resize it or change the options.

> This guide covers the code on `main`. Dividers, partial labels, hardware
> placement, adjustable print clearance and anti-slide notches are
> [planned for v3.1.0](CHANGELOG.md#v310---unreleased).
> You won't see those controls in v3.0.0.

## Size and fit

| Setting | What it controls | Standard size |
| --- | --- | --- |
| Columns | Width, left to right | 42 mm per column |
| Rows | Depth, front to back | 42 mm per row |
| Height | Bin height in Gridfinity units (U) | 7 mm per unit, plus 4.4 mm for the stacking lip |

If printed bins fit too tightly, increase **Advanced Config > Print Clearance
per Side**. For a closer fit, decrease it. This adjusts the bin and each base
while keeping the grid spacing and hole centers fixed.

| Clearance per side | Gap between adjacent bins | Width of a 3-column bin |
| --- | --- | --- |
| 0.1 mm | 0.2 mm | 125.8 mm |
| 0.25 mm (default) | 0.5 mm | 125.5 mm |
| 0.4 mm | 0.8 mm | 125.2 mm |
| 0.5 mm | 1 mm | 125 mm |

**Wall Thickness** changes the space inside the bin. Keep **Unit Size** at
42 mm unless your baseplate uses a different grid.

## Compartments, labels and finger slides

Leave **Fill the bin** off for these options.

**Add Dividers** splits the interior independently of the base grid. For
example, to split the first bin into two long channels, set **Compartment
Rows** to **1** and **Compartment Columns** to **2**. The two base cells
still run front to back.

- **Opening (W x D)** shows the space between straight walls before shelves
  and slides. Each direction accepts 1 to 50 compartments, provided each
  opening is at least 2.55 mm wide and deep.
- **Divider Thickness** defaults to 1.6 mm and ranges from 1.2 to 10 mm.
- **Divider Height** defaults to **Full Height**, just below the lip or flush
  with a lipless rim. Choose **Custom** to set **Height from Floor** between
  1 mm and full height. Shelves on dividers follow their height.

### Label shelves

**Add Label** creates a shelf at the back of a bin at least 3U tall. With
dividers, choose **Label Each Compartment** (default) or **Label Back Row Only**.

- For a shorter shelf, change **Alignment** from **Full Width** to **Left**,
  **Center** or **Right**, as viewed from the front. The dialog suggests a
  **Length** up to 30 mm that fits between the corner fillets.
- **Depth** sets how far the shelf projects into the bin. In a compartment,
  the shelf extends at most halfway across its depth. **Vertical Offset**
  lowers the shelf.

### Finger slides

**Add Finger Slide** makes a rounded or chamfered slope to scoop out small
parts. With dividers, choose **Slide in Front Row Only** (default) or
**Slide in Every Row**. An internal slide must fit the divider height and
be shorter than the opening depth.

## Solid inserts and stacking

Enable **Fill the bin** to make a blank for your own cutouts. Fill up to the
lip to keep the bin stackable, or fill completely for a flat top. For hollow
bins and bins filled to the lip, **Add Stackable Lip** offers a sharp or
rounded edge.

To keep smaller bins aligned on either lip shape, turn on **Anti-Slide
Notches** under **Add Stackable Lip**. The option is off by default.
Curved stops sit on opposite edges of the rim where grid cells meet.
A 1x3 bin gets four stops, a 2x3 gets six and a 1x1 stays unchanged.
The stops follow the base grid independently of the compartments and
add no height.

## Magnet and screw placement

**Add Magnets** is on by default. **Add Screws** is off. Set the placement,
diameter and depth independently for each. For example, you can put magnets
at the four corners and screws around the perimeter.

| Placement | Hole pattern | Holes on a 3x3 bin |
| --- | --- | ---: |
| All Cells (default) | Four per cell | 36 |
| Perimeter Cells | Four per outer cell | 32 |
| Outer Corners | One at each corner of the bin | 4 |

On a bin only one or two cells wide or deep, every cell is on the perimeter.
On a 1x1 bin, all three choices give four holes.

**Easy Remover** adds cutouts for removing magnets. **Magnet Lead-In** adds
a chamfer at the pocket entrance.

The base limits cuts to **4.75 mm** from the underside, even with the default
6 mm screw depth. If a pattern leaves too little wall or spacing, the feature
warns you and skips that pattern. The other pattern can still be cut.

## FeatureScript

<details>
<summary>Example inputs and parameter names for callers</summary>

For 15 mm dividers and a finger slide in each row, include these entries in
the definition map for a hollow bin with enough room for the slides.

```javascript
"dividers" : true,
"compartmentRows" : 2,
"compartmentColumns" : 1,
"dividerHeightMode" : DividerHeightMode.CUSTOM,
"dividerHeight" : 15 * millimeter,
"fingerSlide" : true,
"fingerSlidePlacement" : FingerSlidePlacement.EVERY_ROW
```

| Dialog setting | FeatureScript input |
| --- | --- |
| Print Clearance per Side | `"printClearance" : 0.4 * millimeter` (omit for 0.25 mm) |
| Anti-Slide Notches | `"stackableLip" : true, "lipTopNotches" : true` (omit `lipTopNotches` to leave off) |
| Magnet Placement | `"baseMagnetPlacement" : MagnetPlacement.OUTER_CORNERS` |
| Screw Placement | `"baseScrewPlacement" : MagnetPlacement.PERIMETER_CELLS` |
| Label Placement | `"labelPlacement" : LabelPlacement.BACK_ROW_ONLY` |
| Label Depth and Vertical Offset | `labelWidth` and `labelOffset` |

For partial shelves, supply `labelLength` if the 30 mm default is too long.
Allow 2.55 mm at each end for the corner fillets.

</details>

## Development

The generator lives in [script.js](script.js). Run the offline tests with
Node.js 24. No package installation or Onshape credentials are needed.

```sh
node --test tests/*.test.ts
```

See [Testing](TESTING.md) for opt-in previews and manual geometry checks.

## Credits and license

[Jose Galarza](https://github.com/igalarzab) wrote the generator for
[Zack Freedman's](https://www.youtube.com/@ZackFreedman) Gridfinity system
using [Stu142's Gridfinity specifications](https://github.com/Stu142/Gridfinity-Documentation).
Licensed under [CC BY-SA 4.0](LICENSE).

[onshape]: https://cad.onshape.com/documents/3cbb7496bf21033c93732426/w/d2bf330d898a189967c4abb8/e/e6091b94a1bc548266623bd3
