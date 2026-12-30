"""Shared OSM helpers: projection (metres, x=east y=north) and ring assembly."""
import json, math
LAT0, LON0 = 41.8835, -87.6280
KY = 111132.0
KX = 111320.0 * math.cos(math.radians(LAT0))
EXTENT = 2400.0  # ground half-size in metres

def load(path):
    with open(path) as f:
        return json.load(f)["elements"]

def proj(geom):
    return [((p["lon"] - LON0) * KX, (p["lat"] - LAT0) * KY) for p in geom if p]

def join(ways):
    """Join open ways end-to-end into closed rings."""
    ways, rings = [list(w) for w in ways if len(w) > 1], []
    key = lambda p: (round(p[0], 2), round(p[1], 2))
    while ways:
        ring = ways.pop()
        grown = True
        while key(ring[0]) != key(ring[-1]) and grown:
            grown = False
            for i, w in enumerate(ways):
                if key(w[0]) == key(ring[-1]): ring += w[1:]
                elif key(w[-1]) == key(ring[-1]): ring += w[::-1][1:]
                else: continue
                ways.pop(i); grown = True
                break
        if len(ring) > 3: rings.append(ring)
    return rings

def rings(el):
    """-> (outers, inners)"""
    if el["type"] == "way":
        return [proj(el["geometry"])], []
    o = [proj(m["geometry"]) for m in el["members"] if m.get("geometry") and m["role"] != "inner"]
    i = [proj(m["geometry"]) for m in el["members"] if m.get("geometry") and m["role"] == "inner"]
    return join(o), join(i)
