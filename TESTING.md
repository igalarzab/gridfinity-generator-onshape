# Gridfinity bin regression matrix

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

Use a 1x1x6 bin unless specified. For magnets use diameter 6.5 and depth 2.4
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

## Upgrade check

Create case K using the previous version. Add a sketch on the cavity floor and
project a circular pocket edge into it. Update the bin feature to the candidate
version and regenerate. Check that the sketch plane and projected edge still
resolve and the part volume is unchanged. Record the two versions, failing case
IDs and observed differences when reporting a regression.
