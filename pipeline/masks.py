"""Rasterise water/roads/rail to mask.png and export street polylines for the traffic pulses."""
import json, sys
from PIL import Image, ImageDraw
from geo import load, rings, proj, EXTENT
src, out = sys.argv[1], sys.argv[2]
N = 4096
S = N / (2 * EXTENT)
px = lambda p: ((p[0] + EXTENT) * S, (EXTENT - p[1]) * S)
els = load(src)
img = Image.new("L", (N, N), 128)
d = ImageDraw.Draw(img)
for e in els:
    if e["tags"].get("natural") == "water":
        o, i = rings(e)
        for r in o: d.polygon([px(p) for p in r], fill=0)
        for r in i: d.polygon([px(p) for p in r], fill=128)
W = {"motorway": 16, "trunk": 16, "primary": 14, "secondary": 12, "tertiary": 10}
lines = []
for e in els:
    t = e["tags"]
    if e["type"] != "way": continue
    kind = t.get("highway") or ("rail" if t.get("railway") == "subway" or t.get("railway") == "light_rail" else None)
    if not kind: continue
    if kind == "rail" and t.get("tunnel"): continue
    p = proj(e["geometry"])
    d.line([px(q) for q in p], fill=255 if kind == "rail" else 190, width=max(2, int(W.get(kind, 7) * S)), joint="curve")
    if kind in W or kind == "rail":
        p = [q for q in p if abs(q[0]) < 1900 and abs(q[1]) < 2100]
        if len(p) > 1: lines.append({"k": "r" if kind == "rail" else "s", "p": [round(c) for q in p for c in q]})
img.save(out + "/mask.webp", quality=82)
json.dump(lines, open(out + "/streets.json", "w"), separators=(",", ":"))
print("streets", len(lines))
