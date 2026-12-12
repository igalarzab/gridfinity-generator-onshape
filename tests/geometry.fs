function measureBin(context is Context, run is number, caseNumber is number, probes is array) returns array {
    const solids = qAllSolidBodies();
    const count = size(evaluateQuery(context, solids));
    var results = [run, caseNumber, count];
    if (count != 1) {
        return results;
    }

    const bounds = evBox3d(context, { "topology" : solids, "tight" : true });
    results = append(results, evVolume(context, { "entities" : solids }) / (millimeter ^ 3));
    for (var corner in [bounds.minCorner, bounds.maxCorner]) {
        for (var coordinate in corner) {
            results = append(results, coordinate / millimeter);
        }
    }

    const faces = qOwnedByBody(solids, EntityType.FACE);
    for (var probe in probes) {
        const hits = evRaycast(context, {
            "entities" : faces,
            "ray" : line(vector(probe[0], probe[1], probe[2]) * millimeter,
                         vector(probe[3], probe[4], probe[5]))
        });
        results = append(results, size(hits) == 0 ? -1 : hits[0].distance / millimeter);
    }
    return results;
}
