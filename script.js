/**
 *
 * Gridfinity Generator for Onshape
 * ================================
 *
 * Author: Jose Galarza (@igalarzab)
 * <https://x.com/igalarzab>
 *
 * Report bugs and request features on GitHub.
 * <https://github.com/igalarzab/gridfinity-generator-onshape>
 *
 * Gridfinity is an original idea developed by Zack Freedman
 * <https://www.youtube.com/@ZackFreedman>
 *
 * Thanks to @Stu142 for the Gridfinity specifications.
 * <https://github.com/Stu142/Gridfinity-Documentation>
 *
 * This work is licensed under Creative Commons Attribution-ShareAlike 4.0
 * <https://creativecommons.org/licenses/by-sa/4.0/>
 *
 */

FeatureScript 3132;

import(path: 'onshape/std/common.fs', version: '3132.0');
import(path: 'onshape/std/geometry.fs', version: '3132.0');

icon::import(path: 'ee93c9c076a700a661adcd6f', version: 'cc6e67e2b4cf4e6ce87b92f5');


/**
 *
 * Dimensions.
 *
 * Changing these dimensions can make your bin incompatible with Gridfinity.
 *
 */

const Dims = {
    unitHeight: 7 * millimeter,

    baseFillet: 0.8 * millimeter,
    baseHoleClearance: 4.8 * millimeter,
    baseHoleMinimumGap: 0.5 * millimeter,
    baseHoleMinimumWall: 0.5 * millimeter,
    baseHoleRemoverRadius: 1.3 * millimeter,
    baseDraftAngle: 45 * degree,
    baseLayer1Height: 0.8 * millimeter,
    baseLayer2Height: 1.8 * millimeter,
    baseLayer3Height: 2.15 * millimeter,
    baseLayer4Height: 2.25 * millimeter,

    bodyFillet: 3.75 * millimeter,
    bodyInternalFillet: 2.55 * millimeter,

    topHeight: 4.4 * millimeter,
    topStackableLipWidth: 2.6 * millimeter,
    topStackableLipHeight: 5.8 * millimeter,
    topStackableLipRoundedFillet: 0.5 * millimeter,
    topLipNotchDepth: 1.5 * millimeter,
    topLipNotchHeight: 1.9 * millimeter,
};


/**
 *
 * Global Variables.
 *
 */

export enum MagnetPlacement {
    annotation { 'Name' : 'All Cells' }
    ALL_CELLS,
    annotation { 'Name' : 'Perimeter Cells' }
    PERIMETER_CELLS,
    annotation { 'Name' : 'Outer Corners' }
    OUTER_CORNERS
}


export enum TopLipShape {
    SHARP, ROUNDED
}


export enum FillType {
    COMPLETE, UNTIL_LIP
}


export enum LabelPlacement {
    annotation { 'Name' : 'Label Each Compartment' }
    EVERY_COMPARTMENT,
    annotation { 'Name' : 'Label Back Row Only' }
    BACK_ROW_ONLY
}


export enum LabelAlignment {
    annotation { 'Name' : 'Full Width' }
    FULL_WIDTH,
    annotation { 'Name' : 'Left' }
    LEFT,
    annotation { 'Name' : 'Center' }
    CENTER,
    annotation { 'Name' : 'Right' }
    RIGHT
}


export enum DividerHeightMode {
    annotation { 'Name' : 'Full Height' }
    FULL_HEIGHT,
    annotation { 'Name' : 'Custom' }
    CUSTOM
}


export enum FingerSlidePlacement {
    annotation { 'Name' : 'Slide in Front Row Only' }
    FRONT_ONLY,
    annotation { 'Name' : 'Slide in Every Row' }
    EVERY_ROW
}


export enum FingerSlideType {
    CHAMFER, ROUNDED
}


enum Orientation {
    TOP, BOTTOM, LEFT, RIGHT, FRONT, BACK
}


const Planes = {
    top: qCreatedBy(makeId('Top'), EntityType.FACE),
    right: qCreatedBy(makeId('Right'), EntityType.FACE),
    front: qCreatedBy(makeId('Front'), EntityType.FACE),
};


// Ranges -> (min, default, max)
const UNIT_HEIGHT_RANGE = [2, 6, 50];
const MAGNETS_DIAMETER_RANGE = [1, 6.5, 8.5];
const MAGNETS_DEPTH_RANGE = [0.5, 2.4, 10];
const MAGNET_LEAD_IN_SIZE_RANGE = [0.1, 0.2, 2];
const SCREWS_DIAMETER_RANGE = [1, 3, 8.5];
const SCREWS_DEPTH_RANGE = [0.5, 6, 10];
const LABEL_WIDTH_RANGE = [1, 13, 100];
const LABEL_OFFSET_RANGE = [0, 0.5, 100];
const LABEL_LENGTH_RANGE = [1, 30, 100000];
const BODY_WALL_THICKNESS_RANGE = [1.2, 1.6, 10];
const UNIT_SIZE_RANGE = [12, 42, 72];
const PRINT_CLEARANCE_RANGE = [0.1, 0.25, 0.5];
const FINGER_SLIDE_HEIGHT_RANGE = [2, 10, 15];
const COMPARTMENT_COUNT_RANGE = [1, 2, 50];
const DIVIDER_HEIGHT_RANGE = [1, 10, 343];


// Sweep contour for each lip type (in mm)
const LIP_SWEEP = {
    TopLipShape.SHARP: {
        x: [-2.6, 4.4, 2.5, 0.7, 0.0, -2.6],
        y: [ 0.0, 0.0, 1.9, 1.9, 2.6,  0.0],
    },
    TopLipShape.ROUNDED: {
        x: [-2.6, 4.4,  4.4, 3.05, 1.25, 0.55,  0.0, -2.6],
        y: [ 0.0, 0.0, 0.55,  1.9,  1.9,  2.6,  2.6,  0.0],
    }
};


/**
 *
 * Feature Definition
 *
 */

annotation { 'Feature Type Name' : 'Gridfinity Bin', 'Editing Logic Function' : 'gridfinityEditLogic', 'Feature Type Description' : 'Create a Gridfinity bin', 'Icon': icon::BLOB_DATA }
export const gridfinityBin = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { 'Group Name' : 'Dimensions', 'Collapsed By Default' : false }
        {
            annotation { 'Name' : 'Rows', 'UIHint' : [UIHint.REMEMBER_PREVIOUS_VALUE] }
            isInteger(definition.rows, POSITIVE_COUNT_BOUNDS);

            annotation { 'Name' : 'Columns', 'UIHint' : [UIHint.REMEMBER_PREVIOUS_VALUE] }
            isInteger(definition.columns, POSITIVE_COUNT_BOUNDS);

            annotation { 'Name' : 'Height', 'UIHint' : [UIHint.REMEMBER_PREVIOUS_VALUE] }
            isInteger(definition.height, { (unitless) : UNIT_HEIGHT_RANGE } as IntegerBoundSpec);
        }

        annotation { 'Name' : 'Add Magnets', 'Default': true }
        definition.magnets is boolean;

        if (definition.magnets) {
            annotation { 'Group Name' : '', 'Collapsed By Default' : true, 'Driving Parameter' : 'magnets' }
            {
                annotation { 'Name' : 'Magnet Placement', 'Default' : MagnetPlacement.ALL_CELLS }
                definition.baseMagnetPlacement is MagnetPlacement;

                annotation { 'Name' : 'Easy Remover',  'Default': true }
                definition.baseMagnetEasyRemover is boolean;

                annotation { 'Name' : 'Magnet Lead-In',  'Default': false }
                definition.baseMagnetLeadIn is boolean;

                annotation { 'Name' : 'Diameter' }
                isLength(definition.baseMagnetDiameter, { (millimeter): MAGNETS_DIAMETER_RANGE } as LengthBoundSpec);

                annotation { 'Name' : 'Depth', 'Description' : 'The base limits the cut to 4.75 mm from the underside.' }
                isLength(definition.baseMagnetDepth, { (millimeter): MAGNETS_DEPTH_RANGE } as LengthBoundSpec);

                if (definition.baseMagnetLeadIn) {
                    annotation { 'Name' : 'Lead-In Size' }
                    isLength(definition.baseMagnetLeadInSize, { (millimeter): MAGNET_LEAD_IN_SIZE_RANGE } as LengthBoundSpec);
                }

            }
        }

        annotation { 'Name' : 'Add Screws', 'Default': false }
        definition.screws is boolean;

        if (definition.screws) {
            annotation { 'Group Name' : '', 'Collapsed By Default' : true, 'Driving Parameter' : 'screws' }
            {
                annotation { 'Name' : 'Screw Placement', 'Default' : MagnetPlacement.ALL_CELLS }
                definition.baseScrewPlacement is MagnetPlacement;

                annotation { 'Name' : 'Diameter' }
                isLength(definition.baseScrewDiameter, { (millimeter): SCREWS_DIAMETER_RANGE } as LengthBoundSpec);

                annotation { 'Name' : 'Depth', 'Description' : 'The base limits the cut to 4.75 mm from the underside.' }
                isLength(definition.baseScrewDepth, { (millimeter): SCREWS_DEPTH_RANGE } as LengthBoundSpec);
            }
        }

        annotation { 'Name' : 'Fill the bin' }
        definition.filled is boolean;

        if (definition.filled) {
            annotation { 'Group Name' : '', 'Collapsed By Default' : false, 'Driving Parameter' : 'filled' }
            {
                annotation { 'Name' : 'Type', 'Default': FillType.UNTIL_LIP }
                definition.fillType is FillType;
            }
        }

        if (!definition.filled || (definition.filled && definition.fillType == FillType.UNTIL_LIP)) {
            annotation { 'Name' : 'Add Stackable Lip', 'Default': true }
            definition.stackableLip is boolean;

            if (definition.stackableLip) {
                annotation { 'Group Name' : '', 'Collapsed By Default' : true, 'Driving Parameter' : 'stackableLip' }
                {
                    annotation { 'Name' : 'Shape', 'Default': TopLipShape.SHARP }
                    definition.lipShape is TopLipShape;

                    annotation { 'Name' : 'Anti-Slide Notches', 'Default' : false,
                        'Description' : 'Add stops between grid cells to keep smaller bins from sliding along the lip.' }
                    definition.lipTopNotches is boolean;
                }
            }
        }

        if (!definition.filled) {
            annotation { 'Name' : 'Add Dividers', 'Default': false }
            definition.dividers is boolean;

            if (definition.dividers) {
                annotation { 'Group Name' : '', 'Collapsed By Default' : false, 'Driving Parameter' : 'dividers' }
                {
                    annotation { 'Name' : 'Compartment Rows' }
                    isInteger(definition.compartmentRows, { (unitless) : COMPARTMENT_COUNT_RANGE } as IntegerBoundSpec);

                    annotation { 'Name' : 'Compartment Columns' }
                    isInteger(definition.compartmentColumns, { (unitless) : COMPARTMENT_COUNT_RANGE } as IntegerBoundSpec);

                    annotation { 'Name' : 'Divider Thickness' }
                    isLength(definition.dividerThickness, { (millimeter): BODY_WALL_THICKNESS_RANGE } as LengthBoundSpec);

                    annotation { 'Name' : 'Divider Height', 'Default' : DividerHeightMode.FULL_HEIGHT }
                    definition.dividerHeightMode is DividerHeightMode;

                    if (definition.dividerHeightMode == DividerHeightMode.CUSTOM) {
                        annotation { 'Name' : 'Height from Floor' }
                        isLength(definition.dividerHeight, { (millimeter): DIVIDER_HEIGHT_RANGE } as LengthBoundSpec);
                    }

                    annotation { 'Name' : 'Opening (W x D)', 'UIHint' : UIHint.READ_ONLY }
                    definition.compartmentOpening is string;
                }
            }

            annotation { 'Name' : 'Add Label', 'Default': true }
            definition.label is boolean;

            if (definition.label) {
                annotation { 'Group Name' : '', 'Collapsed By Default' : true, 'Driving Parameter' : 'label' }
                {
                    annotation { 'Name' : 'Alignment', 'Default' : LabelAlignment.FULL_WIDTH }
                    definition.labelAlignment is LabelAlignment;

                    if (definition.labelAlignment != LabelAlignment.FULL_WIDTH) {
                        annotation { 'Name' : 'Length' }
                        isLength(definition.labelLength, { (millimeter): LABEL_LENGTH_RANGE } as LengthBoundSpec);
                    }

                    if (definition.dividers) {
                        annotation { 'Name' : 'Label Placement', 'Default' : LabelPlacement.EVERY_COMPARTMENT }
                        definition.labelPlacement is LabelPlacement;
                    }

                    annotation { 'Name' : 'Depth' }
                    isLength(definition.labelWidth, { (millimeter): LABEL_WIDTH_RANGE } as LengthBoundSpec);

                    annotation { 'Name' : 'Vertical Offset' }
                    isLength(definition.labelOffset, { (millimeter): LABEL_OFFSET_RANGE } as LengthBoundSpec);
                }
            }

            annotation { 'Name' : 'Add Finger Slide', 'Default': true }
            definition.fingerSlide is boolean;

            if (definition.fingerSlide) {
                annotation { 'Group Name' : '', 'Collapsed By Default' : true, 'Driving Parameter' : 'fingerSlide' }
                {
                    annotation { 'Name' : 'Shape', 'Default': FingerSlideType.ROUNDED }
                    definition.fingerSlideType is FingerSlideType;

                    if (definition.dividers) {
                        annotation { 'Name' : 'Finger Slide Placement', 'Default' : FingerSlidePlacement.FRONT_ONLY }
                        definition.fingerSlidePlacement is FingerSlidePlacement;
                    }

                    annotation { 'Name' : 'Height' }
                    isLength(definition.fingerSlideHeight, { (millimeter): FINGER_SLIDE_HEIGHT_RANGE } as LengthBoundSpec);
                }
            }
        }

        annotation { 'Group Name' : 'Advanced Config', 'Collapsed By Default' : true }
        {
            annotation { 'Name' : 'Wall Thickness', 'UIHint' : [UIHint.REMEMBER_PREVIOUS_VALUE] }
            isLength(definition.bodyWallThickness, { (millimeter): BODY_WALL_THICKNESS_RANGE } as LengthBoundSpec);
            
            annotation { 'Name' : 'Unit Size', 'UIHint' : [UIHint.REMEMBER_PREVIOUS_VALUE] }
            isLength(definition.unitSize, { (millimeter): UNIT_SIZE_RANGE } as LengthBoundSpec);

            annotation { 'Name' : 'Print Clearance per Side' }
            isLength(definition.printClearance, { (millimeter): PRINT_CLEARANCE_RANGE } as LengthBoundSpec);
        }
    }
    {
        const layout = dividerLayout(definition);
        if (!definition.filled && definition.dividers) {
            const hollow = layout == undefined ? bodyHollowFootprint(definition) : layout.hollow;
            const span = hollow.secondCorner - hollow.firstCorner;
            const width = layout == undefined ? span[0] : layout.pitch[0] - definition.dividerThickness;
            const depth = layout == undefined ? span[1] : layout.pitch[1] - definition.dividerThickness;
            setFeatureComputedParameter(context, id, {
                'name': 'compartmentOpening',
                'value': roundToPrecision(width / millimeter, 2) ~ ' x ' ~ roundToPrecision(depth / millimeter, 2) ~ ' mm'
            });
        }

        // Create the base parts
        const base = baseCreate(context, checkHardware(context, id, definition), id + 'Base');
        const body = bodyCreate(context, definition, id + 'Body', base);
        const top = topCreate(context, definition, id + 'Top', body);

        // Merge the base parts into a single part
        mergeParts(context, id + 'BaseBin', [base, body, top]);

        // Create the finger slide if needed
        if (!definition.filled && definition.fingerSlide) {
            const fingerSlide = fingerSlideCreate(context, definition, id + 'FingerSlide', base);
        }

        if (layout != undefined) {
            dividersCreate(context, definition, id + 'Dividers', base, layout);
        } else if (!definition.filled && definition.label && definition.height > 2) {
            const label = labelCreate(context, definition, id + 'Label', base);
            mergeParts(context, id + 'BaseBinWithLabel', [base, label]);
        }

        // Center the bin at the origin
        centerPart(context, id + 'Center', base.id);

        // Rename the bin
        renamePart(context, base.id, 'Gridfinity Bin ' ~ definition.rows ~ 'x' ~ definition.columns);
    },
    {
        'lipTopNotches' : false,
        'baseScrewPlacement' : MagnetPlacement.ALL_CELLS,
        'baseMagnetPlacement' : MagnetPlacement.ALL_CELLS,
        'dividers' : false,
        'dividerHeightMode' : DividerHeightMode.FULL_HEIGHT,
        'dividerHeight' : DIVIDER_HEIGHT_RANGE[1] * millimeter,
        'fingerSlidePlacement' : FingerSlidePlacement.FRONT_ONLY,
        'compartmentOpening' : '',
        'compartmentRows' : COMPARTMENT_COUNT_RANGE[1],
        'compartmentColumns' : COMPARTMENT_COUNT_RANGE[1],
        'dividerThickness' : BODY_WALL_THICKNESS_RANGE[1] * millimeter,
        'printClearance' : PRINT_CLEARANCE_RANGE[1] * millimeter,
        'labelPlacement' : LabelPlacement.EVERY_COMPARTMENT,
        'labelAlignment' : LabelAlignment.FULL_WIDTH,
        'labelLength' : LABEL_LENGTH_RANGE[1] * millimeter
    }
);


/**
 *
 * Calculated bin dimensions
 *
 */

function baseCalculateOffset() returns ValueWithUnits {
    return Dims.baseLayer1Height + Dims.baseLayer3Height;
}


function baseCalculateBottomSize(definition is map) returns ValueWithUnits {
    return definition.unitSize - ((baseCalculateOffset() + definition.printClearance) * 2);
}


function baseHoleOffset(definition is map) returns ValueWithUnits {
    // Keep the original 8 mm grid inset and rounding at the minimum hole spacing.
    const nominalInset = 3.2 * millimeter;
    return definition.unitSize / 2 - nominalInset - Dims.baseHoleClearance;
}


function binFootprint(definition is map) returns map {
    const start = -baseCalculateOffset();
    const endX = start + (definition.unitSize * definition.columns) - (definition.printClearance * 2);
    const endY = start + (definition.unitSize * definition.rows) - (definition.printClearance * 2);

    return {
        'firstCorner': vector(start, start),
        'secondCorner': vector(endX, endY)
    };
}


function bodyHollowFootprint(definition is map) returns map {
    const outer = binFootprint(definition);
    const wall = definition.bodyWallThickness;
    const frontWall = definition.fingerSlide ? max(wall, Dims.topStackableLipWidth) : wall;

    return {
        'firstCorner': outer.firstCorner + vector(wall, frontWall),
        'secondCorner': outer.secondCorner - vector(wall, wall)
    };
}


function bodyHeight(definition is map) returns ValueWithUnits {
    return Dims.unitHeight * (definition.height - 1);
}


function heightBelowLip(definition is map) returns ValueWithUnits {
    const height = bodyHeight(definition);
    return definition.stackableLip ? height + Dims.topHeight - Dims.topStackableLipHeight : height;
}


/**
 *
 * Functions to create the base of the bin
 *
 */

function checkHardware(context is Context, id is Id, definition is map) returns map {
    const skipMagnets = definition.magnets &&
        !baseHasEnoughSizeForHoles(definition, definition.baseMagnetDiameter / 2, definition.baseMagnetEasyRemover);
    const skipScrews = definition.screws &&
        !baseHasEnoughSizeForHoles(definition, definition.baseScrewDiameter / 2, false);
    if (skipMagnets || skipScrews) {
        const skipped = skipMagnets && skipScrews ? 'magnet pockets and screw holes' : (skipMagnets ? 'magnet pockets' : 'screw holes');
        reportFeatureWarning(context, id, 'Skipped ' ~ skipped ~ '. Reduce diameter or print clearance, or increase unit size.');
        definition.magnets = definition.magnets && !skipMagnets;
        definition.screws = definition.screws && !skipScrews;
    }
    return definition;
}


function baseCreate(context is Context, definition is map, id is Id) {
    const baseSketch = baseSketch(context, definition, id + 'Sketch');

    // Create the 3 layers of the base
    const layer1Extrude = wallExtrude(context, id + 'Layer1', baseSketch.region, {
        depth: Dims.baseLayer1Height,
        filletRadius: Dims.baseFillet,
        draftAngle: Dims.baseDraftAngle,
    });

    const layer2Extrude = wallExtrude(context, id + 'Layer2', findFace(context, layer1Extrude.id, Orientation.TOP), {
        depth: Dims.baseLayer2Height,
    });

    const layer3Extrude = wallExtrude(context, id + 'Layer3', findFace(context, layer2Extrude.id, Orientation.TOP), {
        depth: Dims.baseLayer3Height,
        draftAngle: Dims.baseDraftAngle,
    });

    // Merge the three layers into a single part
    const basePart = mergeParts(context, id + 'BasePart', [
        layer1Extrude,
        layer2Extrude,
        layer3Extrude,
    ]);

    // Only holes shared by every cell belong in the pattern seed.
    if (definition.magnets && definition.baseMagnetPlacement == MagnetPlacement.ALL_CELLS) {
        baseCreateMagnets(context, definition, id, basePart);
    }

    if (definition.screws && definition.baseScrewPlacement == MagnetPlacement.ALL_CELLS) {
        baseCreateScrews(context, definition, id, basePart);
    }

    // Replicate the base for rows * columns
    var linearPatternId = undefined;
    if (definition.rows > 1 || definition.columns > 1) {
        linearPatternId = id + 'ReplicateBases';

        linearPattern(context, linearPatternId, {
            'patternType': PatternType.PART,
            'entities': qCreatedBy(basePart.id, EntityType.BODY),
            'hasSecondDir': true,
            'oppositeDirectionTwo': true,
            'directionOne': Planes.right,
            'directionTwo': Planes.front,
            'distance': definition.unitSize,
            'distanceTwo': definition.unitSize,
            'instanceCount': definition.columns,
            'instanceCountTwo': definition.rows,
        });
    }

    // Create layer 4 after the linear pattern because all bases share it
    const layer4Sketch = baseLayer4Sketch(
        context,
        definition,
        id + 'Layer4Sketch',
        layer3Extrude
    );

    const layer4Extrude = wallExtrude(context, id + 'Layer4Extrude', layer4Sketch.region, {
        depth: Dims.baseLayer4Height,
        filletRadius: Dims.bodyFillet,
    });

    // Merge all the bases into a single part
    mergeParts(context, id + 'AllBases', [
        basePart,
        { 'id': linearPatternId },
        layer4Extrude,
    ]);

    if (definition.magnets && definition.baseMagnetPlacement != MagnetPlacement.ALL_CELLS) {
        baseCreateMagnets(context, definition, id, basePart);
    }

    if (definition.screws && definition.baseScrewPlacement != MagnetPlacement.ALL_CELLS) {
        baseCreateScrews(context, definition, id, basePart);
    }

    // Remove sketches that are no longer needed
    removeBodies(context, id + 'DeleteBaseSketches', [baseSketch.id, layer4Sketch.id]);

    return { 'id': basePart.id, 'layer4Id': layer4Extrude.id };
}


function baseSketch(context is Context, definition is map, id is Id) {
    const sketchId = id + 'Sketch';

    const sketch = newSketch(context, sketchId, {
        'sketchPlane' : Planes.top,
    });

    const bottomSize = baseCalculateBottomSize(definition);

    skRectangle(sketch, 'bottomSketchRectangle', {
        'firstCorner': vector(0, 0) * millimeter,
        'secondCorner': vector(bottomSize, bottomSize)
    });

    skSolve(sketch);

    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


function baseCreateScrews(context is Context, definition is map, id is Id, base is map) {
    baseCreateHoles(context, definition, id, base, 'Screws', {
        placement: definition.baseScrewPlacement,
        diameter: definition.baseScrewDiameter,
        depth: definition.baseScrewDepth,
        easyRemover: false,
    });
}


function baseCreateMagnets(context is Context, definition is map, id is Id, base is map) {
    baseCreateHoles(context, definition, id, base, 'Magnets', {
        placement: definition.baseMagnetPlacement,
        diameter: definition.baseMagnetDiameter,
        depth: definition.baseMagnetDepth,
        easyRemover: definition.baseMagnetEasyRemover,
        leadInSize: definition.baseMagnetLeadIn ? definition.baseMagnetLeadInSize : undefined,
    });
}


function baseCreateHoles(context is Context, definition is map, id is Id, base is map, name is string, config is map) {
    const radius = config.diameter / 2;
    // Selected cuts stop where the patterned seed ends, below the shared fourth layer.
    const baseDepth = baseCalculateOffset() + Dims.baseLayer2Height;

    const sketch = baseHolesSketch(context, definition, id + name, base, radius, config);
    const holes = wallExtrude(context, id + (name ~ 'Extrude'), sketch.region, {
        depth: min(config.depth, baseDepth),
    });

    const holeId = id + (name ~ 'Hole');
    subtractParts(context, holeId, base.id, [holes.id]);

    if (config.leadInSize != undefined) {
        baseCreateMagnetLeadIn(context, id, holeId, radius, config.leadInSize);
    }

    removeBodies(context, id + ('Delete' ~ name ~ 'Sketch'), [sketch.id]);
}


function baseHolesSketch(context is Context, definition is map, id is Id, base is map, radius is ValueWithUnits, config is map) {
    const sketchId = id + 'Sketch';
    const offset = baseHoleOffset(definition);
    var sketch;
    if (config.placement == MagnetPlacement.ALL_CELLS) {
        const tangentPlane = evFaceTangentPlane(context, {
            'face': findFace(context, base.id, Orientation.BOTTOM),
            'parameter': vector(0.5, 0.5),
        });
        sketch = newSketchOnPlane(context, sketchId, { 'sketchPlane' : tangentPlane });
        sketchHoleGroup(sketch, '', vector(0, 0) * millimeter, vector(offset, offset), radius, config.easyRemover);
    } else {
        sketch = newSketch(context, sketchId, { 'sketchPlane' : Planes.top });
        sketchSelectedHoles(sketch, definition, radius, offset, config);
    }

    skSolve(sketch);
    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


function sketchSelectedHoles(sketch is Sketch, definition is map, radius is ValueWithUnits, offset is ValueWithUnits, config is map) {
    const firstCenter = vector(1, 1) * (baseCalculateBottomSize(definition) / 2);
    const lastColumn = definition.columns - 1;
    const lastRow = definition.rows - 1;
    const easyRemover = config.easyRemover;
    const corner = vector(offset, offset);

    if (config.placement == MagnetPlacement.OUTER_CORNERS) {
        const halfSpan = vector(lastColumn, lastRow) * (definition.unitSize / 2);
        sketchHoleGroup(sketch, '', firstCenter + halfSpan, corner + halfSpan, radius, easyRemover);
        return;
    }

    for (var row = 0; row <= lastRow; row += 1) {
        for (var col = 0; col <= lastColumn; col += 1) {
            if (row == 0 || row == lastRow || col == 0 || col == lastColumn) {
                const center = firstCenter + vector(col, row) * definition.unitSize;
                sketchHoleGroup(sketch, 'cell' ~ row ~ '_' ~ col, center, corner, radius, easyRemover);
            }
        }
    }
}


function sketchHoleGroup(sketch is Sketch, prefix is string, center is Vector, offset is Vector, radius is ValueWithUnits, easyRemover is boolean) {
    for (var sx in [-1, 1]) {
        for (var sy in [-1, 1]) {
            const name = prefix ~ (sy > 0 ? 'top' : 'bottom') ~ (sx > 0 ? 'Right' : 'Left');
            const point = center + vector(sx * offset[0], sy * offset[1]);
            skCircle(sketch, name, { 'center': point, 'radius': radius });
            if (easyRemover) {
                skCircle(sketch, name ~ 'Remover', {
                    'center': point - vector(sx, sy) * (radius / sqrt(2)),
                    'radius': Dims.baseHoleRemoverRadius
                });
            }
        }
    }
}


function baseCreateMagnetLeadIn(context is Context, id is Id, magnetHoleId is Id, magnetRadius is ValueWithUnits, leadInSize is ValueWithUnits) {
    const magnetHoleEdges = qCreatedBy(magnetHoleId + 'Subtract', EntityType.EDGE);
    const magnetEntryEdges = qCoincidesWithPlane(magnetHoleEdges, evPlane(context, { 'face': Planes.top }));
    if (isQueryEmpty(context, magnetEntryEdges)) {
        return;
    }

    opChamfer(context, id + 'MagnetsLeadIn', {
        'entities' : magnetEntryEdges,
        'chamferType' : ChamferType.EQUAL_OFFSETS,
        'width' : min(leadInSize, magnetRadius / 2),
    });
}


function baseLayer4Sketch(context is Context, definition is map, id is Id, layer3Extrude is map) {
    const sketchId = id + 'Sketch';

    const sketch = newSketch(context, sketchId, {
        'sketchPlane' : findFace(context, layer3Extrude.id, Orientation.TOP)
    });

    skRectangle(sketch, 'rectangle', binFootprint(definition));
    skSolve(sketch);

    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


function baseHasEnoughSizeForHoles(definition is map, radius is ValueWithUnits, easyRemover is boolean) {
    const offset = baseHoleOffset(definition);
    const bottomInset = baseCalculateBottomSize(definition) / 2 - offset;
    const minimumInset = radius + Dims.baseHoleMinimumWall;
    const enoughWall = bottomInset >= minimumInset || tolerantEquals(bottomInset, minimumInset);

    return enoughWall && offset * 2 >= baseHoleMinimumCenterDistance(radius, easyRemover);
}


function baseHoleMinimumCenterDistance(radius is ValueWithUnits, easyRemover is boolean) {
    var minimumDistance = (radius * 2) + Dims.baseHoleMinimumGap;

    if (easyRemover) {
        const removerOffset = radius * (sqrt(2) / 2);
        minimumDistance = max(
            minimumDistance,
            ((removerOffset + Dims.baseHoleRemoverRadius) * 2) + Dims.baseHoleMinimumGap
        );
    }

    return minimumDistance;
}


/**
 *
 * Functions to create the body of the bin
 *
 */

function bodyCreate(context is Context, definition is map, id is Id, base is map) {
    const topFace = findFace(context, base.layer4Id, Orientation.TOP);

    const height = bodyHeight(definition);
    const bodyExtrude = wallExtrude(context, id + 'Body', topFace, {
        depth: height,
    });

    if (!definition.filled) {
        const sketch = bodyHollowSketch(context, definition, id + 'Body', base);

        const hollowExtrude = wallExtrude(context, id + 'Hollow', sketch.region, {
            depth: height,
            filletRadius: Dims.bodyInternalFillet,
        });

        subtractParts(context, id, bodyExtrude.id, [hollowExtrude.id]);
        removeBodies(context, id + 'DeleteBodyHollowSketch', [sketch.id]);
    }

    return { 'id': bodyExtrude.id };
}


function bodyHollowSketch(context is Context, definition is map, id is Id, base is map) {
    const sketchId = id + 'Sketch';

    const sketch = newSketch(context, sketchId, {
        'sketchPlane' : findFace(context, base.layer4Id, Orientation.TOP)
    });

    skRectangle(sketch, 'rectangle', bodyHollowFootprint(definition));
    skSolve(sketch);

    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


/**
 *
 * Functions to create the top of the bin
 *
 */

function topCreate(context is Context, definition is map, id is Id, body is map) {
    const topFace = findFace(context, body.id, Orientation.TOP);
    const topId = id + 'Top';

    // If the bin should be filled completely, we extrude the top (stackable lip is implicit)
    if (definition.filled && definition.fillType == FillType.COMPLETE) {
        wallExtrude(context, topId, topFace, {
            'depth': Dims.topHeight,
        });

        return { 'id': topId };
    }

    // If there is no stackable lip, total height is 7 * nU (no extra topHeight needed)
    if (!definition.stackableLip) {
        return { 'id': undefined };
    }

    // Otherwise we prepare the sweep to create the lip
    const lipSketch = topLipSketch(context, definition, id + 'Lip', body);
    const topLoop = qIntersection(qCreatedBy(body.id, EntityType.EDGE), qLoopEdges(topFace));

    opSweep(context, topId, {
        'profiles': lipSketch.region,
        'path': topLoop,
    });

    // The rounded shape needs a fillet
    if (definition.lipShape == TopLipShape.ROUNDED) {
        const lipLoop = qLoopEdges(findFace(context, topId, Orientation.TOP));
        const leftFaceLoop = qLoopEdges(findFace(context, topId, Orientation.LEFT));
        const lipLeftEdge = qIntersection(lipLoop, leftFaceLoop);

        opFillet(context, id + 'TopFillet', {
           'entities': lipLeftEdge,
            'radius' : Dims.topStackableLipRoundedFillet,
            'tangentPropagation': true,
        });
    }

    removeBodies(context, id + 'DeleteLipSketch', [lipSketch.id]);

    if (definition.lipTopNotches && (definition.columns > 1 || definition.rows > 1)) {
        addLipNotches(context, id + 'Notches', definition, topId);
    }

    return { 'id': topId };
}


function addLipNotches(context is Context, id is Id, definition is map, topId is Id) {
    const footprint = binFootprint(definition);
    const top = Dims.unitHeight + bodyHeight(definition) + Dims.topHeight;
    const sketchId = id + 'Sketch';
    const sketch = newSketchOnPlane(context, sketchId, {
        'sketchPlane': plane(vector(0, 0, 1) * top, vector(0, 0, 1), vector(1, 0, 0))
    });

    // Keep the outside fillet intact. Only fill the slope inside the rim.
    const root = definition.lipShape == TopLipShape.ROUNDED ? Dims.topStackableLipRoundedFillet : 0 * millimeter;
    const low = footprint.firstCorner;
    const high = footprint.secondCorner;
    for (var col = 1; col < definition.columns; col += 1) {
        const x = low[0] + col * definition.unitSize - definition.printClearance;
        skLipNotch(sketch, 'front' ~ col, vector(x, low[1]), vector(0, 1), root);
        skLipNotch(sketch, 'back' ~ col, vector(x, high[1]), vector(0, -1), root);
    }
    for (var row = 1; row < definition.rows; row += 1) {
        const y = low[1] + row * definition.unitSize - definition.printClearance;
        skLipNotch(sketch, 'left' ~ row, vector(low[0], y), vector(1, 0), root);
        skLipNotch(sketch, 'right' ~ row, vector(high[0], y), vector(-1, 0), root);
    }
    skSolve(sketch);

    const stops = id + 'Extrude';
    opExtrude(context, stops, {
        'entities': qSketchRegion(sketchId, false),
        'direction': vector(0, 0, -1),
        'endBound': BoundingType.BLIND,
        'endDepth': Dims.topLipNotchHeight
    });
    mergeParts(context, id, [{ 'id': topId }, { 'id': stops }]);
    removeBodies(context, id + 'DeleteSketch', [sketchId]);
}


// Follow the two neighboring foot corners at nominal pitch, leaving their print clearance free.
function notchHalfWidth(depth is ValueWithUnits) returns ValueWithUnits {
    const radius = Dims.bodyFillet;
    const offset = 1 - depth / radius;
    return radius * (1 - sqrt(1 - offset * offset));
}


function skLipNotch(sketch is Sketch, name is string, center is Vector, inward is Vector, root is ValueWithUnits) {
    const tip = Dims.topLipNotchDepth;
    const mid = (root + tip) / 2;
    const along = vector(inward[1], -inward[0]);
    const base = center + inward * root;
    const end = center + inward * tip;
    const wide = along * notchHalfWidth(root);
    const narrow = along * notchHalfWidth(tip);
    skLineSegment(sketch, name ~ 'Base', { 'start': base - wide, 'end': base + wide });
    skLineSegment(sketch, name ~ 'Tip', { 'start': end - narrow, 'end': end + narrow });
    for (var side in [-1, 1]) {
        skArc(sketch, name ~ (side > 0 ? 'Plus' : 'Minus'), {
            'start': base + wide * side,
            'mid': center + inward * mid + along * (side * notchHalfWidth(mid)),
            'end': end + narrow * side
        });
    }
}


function topLipSketch(context is Context, definition is map, id is Id, top is map) {
    const sketchId = id + 'Sketch';

    const tangentPlane = evFaceTangentPlane(context, {
        'face': findFace(context, top.id, Orientation.TOP),
        'parameter': vector(0.5, 0)
    });

    // We need a plane perpendicular to the lip to create the sketch for the sweep
    const perpendicularPlane = plane(
        tangentPlane.origin,
        -tangentPlane.x,
        tangentPlane.normal
    );

    const sketch = newSketchOnPlane(context, sketchId, {
        'sketchPlane' : perpendicularPlane
    });

    const x = LIP_SWEEP[definition.lipShape]['x'];
    const y = LIP_SWEEP[definition.lipShape]['y'];

    for (var i = 0; i != size(x)-1; i += 1) {
        skLineSegment(sketch, 'Line' ~ i, {
            'start' : vector(x[i], y[i]) * millimeter,
            'end' : vector(x[i+1], y[i+1]) * millimeter
        });
    }

    skSolve(sketch);

    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


/**
 *
 * Functions to create the label
 *
 */

// Suggest a length only when first switching from a full shelf to a partial one.
export function gridfinityEditLogic(context is Context, id is Id, oldDefinition is map, definition is map,
    isCreating is boolean, specifiedParameters is map) returns map {
    const initial = LABEL_LENGTH_RANGE[1] * millimeter;
    if (definition.filled || !definition.label || definition.labelAlignment == LabelAlignment.FULL_WIDTH ||
        oldDefinition.labelAlignment != LabelAlignment.FULL_WIDTH || specifiedParameters.labelLength == true ||
        (definition.labelLength != undefined && definition.labelLength != initial)) {
        return definition;
    }

    const count = definition.dividers ? definition.compartmentColumns : 1;
    const dividers = count > 1 ? (count - 1) * definition.dividerThickness : 0 * millimeter;
    const inside = definition.columns * definition.unitSize - 2 * (definition.printClearance + definition.bodyWallThickness);
    const available = (inside - dividers) / count - 2 * Dims.bodyInternalFillet;
    if (available >= LABEL_LENGTH_RANGE[0] * millimeter) {
        definition.labelLength = min(initial, available);
    }
    return definition;
}


function labelCreate(context is Context, definition is map, id is Id, base is map) {
    const extrudeId = id + 'LabelExtrude';

    const labelSketch = labelSketch(context, definition, id + 'LabelSketch', base);
    var extrusion = {
        'entities' : labelSketch.region,
        'direction' : evPlane(context, {'face' : Planes.right}).normal
    };
    if (definition.labelAlignment == LabelAlignment.FULL_WIDTH) {
        extrusion.endBound = BoundingType.UP_TO_FACE;
        extrusion.endBoundEntity = findFace(context, base.layer4Id, Orientation.RIGHT);
    } else {
        extrusion.endBound = BoundingType.BLIND;
        extrusion.endDepth = definition.labelLength;
    }
    opExtrude(context, extrudeId, extrusion);

    removeBodies(context, id + 'DeleteLabelSketch', [labelSketch.id]);

    return { 'id': extrudeId };
}


function labelOrigin(context is Context, definition is map, backEdge is Query) returns Vector {
    var origin = evEdgeTangentLine(context, { 'edge': backEdge, 'parameter': 0 }).origin;
    if (definition.labelAlignment == LabelAlignment.FULL_WIDTH) {
        origin[0] -= Dims.bodyInternalFillet;
        return origin;
    }

    // The straight edge stops at both corner fillets. Its parameter direction can vary.
    const endX = evEdgeTangentLine(context, { 'edge': backEdge, 'parameter': 1 }).origin[0];
    origin[0] = partialLabelStart(definition, min(origin[0], endX), max(origin[0], endX));
    return origin;
}


function partialLabelStart(definition is map, left is ValueWithUnits, right is ValueWithUnits) returns ValueWithUnits {
    const length = definition.labelLength;
    if (length < LABEL_LENGTH_RANGE[0] * millimeter || tolerantGreaterThan(length, right - left)) {
        throw regenError('Choose Full Width or enter a length of at least 1 mm that fits between the back corner fillets.', ['labelLength']);
    }

    if (definition.labelAlignment == LabelAlignment.LEFT) {
        return left;
    }
    if (definition.labelAlignment == LabelAlignment.RIGHT) {
        return right - length;
    }
    return (left + right - length) / 2;
}


function labelSketch(context is Context, definition is map, id is Id, base is map) {
    const sketchId = id + 'Sketch';
    const internalLoop = qLoopEdges(findFace(context, base.layer4Id, Orientation.TOP));

    const frontAndBackEdges = qParallelEdges(
        internalLoop,
        evPlane(context, {'face' : Planes.front}).x
    );

    const backEdge = findExtremeEdge(context, frontAndBackEdges, Orientation.BACK);

    const sketch = newSketchOnPlane(context, sketchId, {
        'sketchPlane' : plane(
            labelOrigin(context, definition, backEdge),
            evPlane(context, {'face' : Planes.right}).normal
        )
    });

    skSafeOverhangTriangle(
        sketch,
        0 * millimeter,
        heightBelowLip(definition) - definition.labelOffset,
        -definition.labelWidth
    );

    skSolve(sketch);

    return { 'id': sketchId, 'region': qSketchRegion(sketchId, false) };
}


/**
 *
 * Functions to create the finger slide
 *
 */

function fingerSlideCreate(context is Context, definition is map, id is Id, base is map) {
    const internalLoop = qLoopEdges(findFace(context, base.layer4Id, Orientation.TOP));

    const frontAndBackEdges = qParallelEdges(
        internalLoop,
        evPlane(context, {'face' : Planes.front}).x
    );

    const frontEdge = findExtremeEdge(context, frontAndBackEdges, Orientation.FRONT);

    if (definition.fingerSlideType == FingerSlideType.ROUNDED) {
        opFillet(context, id + 'TopFillet', {
           'entities': frontEdge,
            'radius' : definition.fingerSlideHeight,
            'tangentPropagation': false,
        });
    } else if (definition.fingerSlideType == FingerSlideType.CHAMFER) {
        opChamfer(context, id + 'To', {
            'entities' : frontEdge,
            'chamferType' : ChamferType.EQUAL_OFFSETS,
            'width' : definition.fingerSlideHeight,
        });
    } else {
        throw 'FingerSlideType not implemented: ' ~ definition.fingerSlideType;
    }
}


/**
 *
 * Internal dividers
 *
 */

function dividerLayout(definition is map) {
    if (definition.filled || !definition.dividers ||
        (definition.compartmentRows == 1 && definition.compartmentColumns == 1)) {
        return undefined;
    }

    const hollow = bodyHollowFootprint(definition);
    const span = hollow.secondCorner - hollow.firstCorner;
    const tolerance = TOLERANCE.zeroLength * meter;
    if (min(span[0], span[1]) <= 2 * Dims.bodyInternalFillet + tolerance) {
        throw regenError('Increase bin size or reduce wall thickness to fit the rounded corners.',
            ['unitSize', 'bodyWallThickness']);
    }

    const thickness = definition.dividerThickness;
    const counts = [definition.compartmentColumns, definition.compartmentRows];
    const pitch = [(span[0] + thickness) / counts[0], (span[1] + thickness) / counts[1]];

    // Keep the first and last dividers on straight sections of the walls.
    if (min(pitch[0], pitch[1]) - thickness < Dims.bodyInternalFillet - tolerance) {
        throw regenError('Reduce compartment counts or divider thickness to leave at least 2.55 mm between walls.',
            ['compartmentRows', 'compartmentColumns', 'dividerThickness']);
    }
    const fullHeight = heightBelowLip(definition);
    const height = definition.dividerHeightMode == DividerHeightMode.CUSTOM ? definition.dividerHeight : fullHeight;
    if (tolerantGreaterThan(height, fullHeight)) {
        throw regenError('Reduce divider height to fit below the lip or rim.', ['dividerHeight']);
    }
    return { 'hollow': hollow, 'counts': counts, 'pitch': pitch, 'height': height };
}


function compartmentLabels(context is Context, definition is map, id is Id, layout is map) {
    const height = layout.height - definition.labelOffset;
    if (height <= TOLERANCE.zeroLength * meter) {
        throw regenError('Reduce label offset to keep the shelf above the floor.', ['labelOffset']);
    }

    var start = layout.hollow.firstCorner[0];
    var length = layout.pitch[0] - definition.dividerThickness;
    if (definition.labelAlignment != LabelAlignment.FULL_WIDTH) {
        // Use the same inset in every cell so the outer copies clear the corner fillets.
        const inset = Dims.bodyInternalFillet;
        start = partialLabelStart(definition, start + inset, start + length - inset);
        length = definition.labelLength;
    }
    const origin = vector(start, layout.hollow.secondCorner[1], Dims.unitHeight);
    const depth = layout.pitch[1] - definition.dividerThickness;
    const width = min(definition.labelWidth, min(depth / 2, height));
    const sketchId = id + 'Sketch';
    const sketch = newSketchOnPlane(context, sketchId, {
        'sketchPlane': plane(origin, vector(1, 0, 0), vector(0, 1, 0))
    });
    skSafeOverhangTriangle(sketch, 0 * millimeter, height, -width);
    skSolve(sketch);

    const shelfId = id + 'Shelf';
    opExtrude(context, shelfId, {
        'entities': qSketchRegion(sketchId, false),
        'direction': vector(1, 0, 0),
        'endBound': BoundingType.BLIND,
        'endDepth': length
    });
    removeBodies(context, id + 'DeleteSketch', [sketchId]);

    const rows = definition.labelPlacement == LabelPlacement.BACK_ROW_ONLY ? 1 : layout.counts[1];
    if (rows == 1 && layout.counts[0] == 1) {
        return [{ 'id': shelfId }];
    }
    const patternId = id + 'Pattern';
    linearPattern(context, patternId, {
        'patternType': PatternType.PART,
        'entities': qCreatedBy(shelfId, EntityType.BODY),
        'directionOne': Planes.right,
        'distance': layout.pitch[0],
        'instanceCount': layout.counts[0],
        'hasSecondDir': true,
        'directionTwo': Planes.front,
        'distanceTwo': layout.pitch[1],
        'instanceCountTwo': rows
    });
    return [{ 'id': shelfId }, { 'id': patternId }];
}


function dividerSlides(context is Context, definition is map, id is Id, layout is map) {
    const radius = definition.fingerSlideHeight;
    if (tolerantGreaterThan(radius, layout.height) || radius >= layout.pitch[1] - definition.dividerThickness) {
        throw regenError('Reduce finger slide height to fit the divider height and row depth.', ['fingerSlideHeight']);
    }

    // One YZ profile per internal row. The original front slide is already on the bin.
    const corner = layout.hollow.firstCorner;
    const origin = vector(corner[0], corner[1], Dims.unitHeight);
    const sketchId = id + 'Sketch';
    const sketch = newSketchOnPlane(context, sketchId, {
        'sketchPlane': plane(origin, vector(1, 0, 0), vector(0, 1, 0))
    });
    for (var row = 1; row < layout.counts[1]; row += 1) {
        const y = row * layout.pitch[1];
        const foot = vector(y, 0 * millimeter);
        const top = vector(y, radius);
        const end = vector(y + radius, 0 * millimeter);
        skLineSegment(sketch, 'wall' ~ row, { 'start': foot, 'end': top });
        skLineSegment(sketch, 'floor' ~ row, { 'start': end, 'end': foot });
        if (definition.fingerSlideType == FingerSlideType.ROUNDED) {
            const mid = radius * (1 - 1 / sqrt(2));
            skArc(sketch, 'slide' ~ row, { 'start': top, 'mid': vector(y + mid, mid), 'end': end });
        } else {
            skLineSegment(sketch, 'slide' ~ row, { 'start': top, 'end': end });
        }
    }
    skSolve(sketch);
    const slideId = id + 'Extrude';
    opExtrude(context, slideId, {
        'entities': qSketchRegion(sketchId, false),
        'direction': vector(1, 0, 0),
        'endBound': BoundingType.BLIND,
        'endDepth': layout.hollow.secondCorner[0] - corner[0]
    });
    removeBodies(context, id + 'DeleteSketch', [sketchId]);
    return { 'id': slideId };
}


function dividersCreate(context is Context, definition is map, id is Id, base is map, layout is map) {
    const floorPlane = plane(vector(0, 0, 1) * Dims.unitHeight, vector(0, 0, 1), vector(1, 0, 0));
    var parts = [base];
    if (definition.label && definition.height > 2) {
        parts = concatenateArrays([parts, compartmentLabels(context, definition, id + 'Labels', layout)]);
    }

    // Separate sketches keep crossing walls from enclosing extra sketch regions.
    for (var axis in [0, 1]) {
        const count = layout.counts[axis];
        if (count == 1) {
            continue;
        }
        const axisId = id + ('Axis' ~ axis);
        const sketchId = axisId + 'Sketch';
        const sketch = newSketchOnPlane(context, sketchId, { 'sketchPlane' : floorPlane });
        for (var i = 1; i < count; i += 1) {
            var start = layout.hollow.firstCorner;
            var end = layout.hollow.secondCorner;
            end[axis] = start[axis] + i * layout.pitch[axis];
            start[axis] = end[axis] - definition.dividerThickness;
            skRectangle(sketch, 'wall' ~ i, { 'firstCorner': start, 'secondCorner': end });
        }
        skSolve(sketch);
        const walls = wallExtrude(context, axisId, qSketchRegion(sketchId, false), {
            depth: layout.height,
        });
        parts = append(parts, walls);
        removeBodies(context, axisId + 'DeleteSketch', [sketchId]);
    }

    if (definition.fingerSlide && layout.counts[1] > 1 && definition.fingerSlidePlacement == FingerSlidePlacement.EVERY_ROW) {
        parts = append(parts, dividerSlides(context, definition, id + 'Slides', layout));
    }
    mergeParts(context, id, parts);
}


/**
 *
 * Helper functions
 *
 */

function skSafeOverhangTriangle(sketch is Sketch, point0 is ValueWithUnits, point1 is ValueWithUnits, point2 is ValueWithUnits) {
    skLineSegment(sketch, 'Line' ~ 1, {
        'start' : vector(point0, point1),
        'end' : vector(point2, point1)
    });

    skLineSegment(sketch, 'Line' ~ 2, {
        'start' : vector(point2, point1),
        'end' : vector(point0, point0 + point1 + point2)
    });

    skLineSegment(sketch, 'Line' ~ 3, {
        'start' : vector(point0, point0 + point1 + point2),
        'end' : vector(point0, point1)
    });
}


function wallExtrude(context is Context, id is Id, face is Query, config is map) {
    const extrudeId = id + 'Extrude';

    opExtrude(context, extrudeId, {
        'entities' : face,
        'direction' : evPlane(context, {'face' : Planes.top}).normal,
        'endBound' : BoundingType.BLIND,
        'endDepth' : config.depth
    });

    if (config.filletRadius != undefined) {
        const edges = qParallelEdges(
            qCreatedBy(id, EntityType.EDGE),
            evPlane(context, {'face' : Planes.top}).normal
        );

        opFillet(context, id + 'Fillet', {
            'entities' : edges,
            'radius' : config.filletRadius
        });
    }

    if (config.draftAngle != undefined) {
        const rightFaces = qParallelPlanes(
            qCreatedBy(extrudeId, EntityType.FACE),
            evPlane(context, {'face' : Planes.right})
        );

        const frontFaces = qParallelPlanes(
            qCreatedBy(extrudeId, EntityType.FACE),
            evPlane(context, {'face' : Planes.front})
        );

        opDraft(context, id + 'Draft', {
            'draftType' : DraftType.REFERENCE_SURFACE,
            'draftFaces' : qUnion(rightFaces, frontFaces),
            'referenceSurface': face,
            'pullVec' : vector(0, 0, -1),
            'angle' : config.draftAngle
        });
    }

    return { 'id': extrudeId };
}


function mergeParts(context is Context, id is Id, parts is array) {
    var finalParts = [];
    var firstPartId = undefined;

    for (var part in parts) {
        if (part != undefined && part.id != undefined) {
            finalParts = append(finalParts, qCreatedBy(part.id, EntityType.BODY));

            if (firstPartId == undefined) {
                firstPartId = part.id;
            }
        }
    }

    opBoolean(context, id + 'Union', {
        operationType: BooleanOperationType.UNION,
        tools: qUnion(finalParts)
    });

    // In a union, no new part is created, so we return the first part that's defined
    return { 'id': firstPartId };
}


function subtractParts(context is Context, id is Id, targetId is Id, partIds is array) {
    var parts = [];
    var firstPartId = undefined;

    for (var partId in partIds) {
        if (partId != undefined) {
            parts = append(parts, qCreatedBy(partId, EntityType.BODY));

            if (firstPartId == undefined) {
                firstPartId = partId;
            }
        }
    }

    opBoolean(context, id + 'Subtract', {
        operationType: BooleanOperationType.SUBTRACTION,
        targets: qCreatedBy(targetId, EntityType.BODY),
        tools: qUnion(parts)
    });

    // In a removal, no new part is created, so we return the first part that's defined
    return { 'id': firstPartId };
}


function findFace(context is Context, id is Id, face is Orientation) {
    const allFaces = evaluateQuery(context, qCreatedBy(id, EntityType.FACE));
    var vectorValue = undefined;

    if (face == Orientation.TOP) {
        vectorValue = vector(0, 0, 1);
    } else if (face == Orientation.BOTTOM) {
        vectorValue = vector(0, 0, -1);
    } else if (face == Orientation.LEFT) {
        vectorValue = vector(-1, 0, 0);
    } else if (face == Orientation.RIGHT) {
        vectorValue = vector(1, 0, 0);
    } else {
        throw 'Orientation not implemented: ' ~ face;
    }

    for (var f in allFaces) {
        const plane = evFaceTangentPlane(context, { 'face': f, parameter: vector(0.5, 0.5) });

        if (plane.normal == vectorValue) {
            return f;
        }
    }

    debug(context, 'No ' ~ face ~ ' face found for ' ~ id, DebugColor.RED);
    debug(context, allFaces);

    return undefined;
}


function findExtremeEdge(context is Context, edgeQuery is Query, direction is Orientation) returns Query {
    const edges = evaluateQuery(context, edgeQuery);

    const directionMap = {
        Orientation.LEFT:   { 'dimension': 0, 'minimize': false },
        Orientation.RIGHT:  { 'dimension': 0, 'minimize': true },
        Orientation.BACK:   { 'dimension': 1, 'minimize': false },
        Orientation.FRONT:  { 'dimension': 1, 'minimize': true },
        Orientation.BOTTOM: { 'dimension': 2, 'minimize': false },
        Orientation.TOP:    { 'dimension': 2, 'minimize': true }
    };

    const dim = directionMap[direction].dimension;
    const minimize = directionMap[direction].minimize;

    if (dim == undefined || minimize == undefined) {
        throw 'Direction not implemented ' ~ direction;
    }

    var bestPoint = (minimize ? inf : -inf) * millimeter;
    var bestEdge = undefined;

    for (var edge in edges) {
        const midPoint = evEdgeTangentLine(context, {
            'edge': edge,
            'parameter': 0.5
        }).origin[dim];

        if ((minimize && midPoint < bestPoint) || (!minimize && midPoint > bestPoint)) {
            bestPoint = midPoint;
            bestEdge = edge;
        }
    }

    return bestEdge == undefined ? qNothing() : qUnion([bestEdge]);
}


function removeBodies(context is Context, id is Id, idsToRemove is array) {
    var finalIds = [];

    for (var idToRemove in idsToRemove) {
        if (idToRemove != undefined) {
            finalIds = append(finalIds, qCreatedBy(idToRemove, EntityType.BODY));
        }
    }

    opDeleteBodies(context, id + 'DeleteBodies', {
        entities: qUnion(finalIds)
    });
}


function centerPart(context is Context, id is Id, partId is Id) {
    const part = qCreatedBy(partId, EntityType.BODY);

    const boxPart = evBox3d(context, {
        'topology': qCreatedBy(partId, EntityType.BODY)
    });

    var center = 0.5 * (boxPart.minCorner + boxPart.maxCorner);
    center[2] = 0 * millimeter;

    opTransform(context, id + 'MoveToOrigin', {
        'bodies': part,
        'transform': transform(-center)
    });
}


function renamePart(context is Context, id is Id, name is string) {
    setProperty(context, {
        'entities' : qCreatedBy(id, EntityType.BODY),
        'propertyType' : PropertyType.NAME,
        'value' : name
    });
}
