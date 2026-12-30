"""blender -b --factory-startup -P pipeline/build_city.py -- <buildings.json> <out dir>
Extrudes real Chicago footprints, bakes clay GI into vertex colours + a ground lightmap."""
import bpy, sys, os, gzip, random, struct, math, time
import numpy as np
from mathutils.geometry import tessellate_polygon
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import load, rings, EXTENT
src, out = sys.argv[sys.argv.index("--") + 1:][:2]
T0 = time.time()

def area(r): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(r, r[1:]+r[:1])) / 2
def clean(r):
    if r[0] == r[-1] or math.dist(r[0], r[-1]) < .05: r = r[:-1]
    q = []
    for p in r:
        if not q or math.dist(q[-1], p) > .4: q.append(p)
    ch = True
    while ch and len(q) > 3:
        ch = False
        for i in range(len(q)):
            a, b, c = q[i-1], q[i], q[(i+1) % len(q)]
            L = math.dist(a, c) or 1
            if abs((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/L < .35:
                q.pop(i); ch = True; break
    return q
def inside(p, r):
    c = False
    for (x1, y1), (x2, y2) in zip(r, r[1:]+r[:1]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2-x1)*(p[1]-y1)/(y2-y1)+x1: c = not c
    return c
def num(s):
    try: return float(str(s).replace("m", "").replace("'", "").split(";")[0].strip())
    except (ValueError, AttributeError): return None

V, F, E = [], [], []   # verts, tris, edge line endpoints
def refine(vs, tris, L):
    """Conforming longest-edge split so roofs can hold baked shadows."""
    for _ in range(5):
        mid, new = {}, []
        def m(a, b):
            if math.dist(vs[a], vs[b]) <= L: return None
            k = (min(a, b), max(a, b))
            if k not in mid:
                vs.append(tuple((x+y)/2 for x, y in zip(vs[a], vs[b]))); mid[k] = len(vs)-1
            return mid[k]
        for a, b, c in tris:
            x, y, z = m(a, b), m(b, c), m(c, a)
            n = (x is not None)+(y is not None)+(z is not None)
            if n == 0: new.append((a, b, c)); continue
            if n == 3: new += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]; continue
            while x is None or (n == 2 and y is None): a, b, c, x, y, z = b, c, a, y, z, x
            if n == 1: new += [(a, x, c), (x, b, c)]
            else: new += [(x, b, y), (a, x, y), (a, y, c)]
        tris = new
        if not mid: break
    return tris
LEVELS = [0, 5, 14, 30, 55, 90, 135, 190, 260, 340]
def prism(outer, holes, z0, z1, lines=True, roof=22):
    if area(outer) < 0: outer = outer[::-1]
    holes = [h if area(h) < 0 else h[::-1] for h in holes]
    zs = [z0] + [z0+l for l in LEVELS[1:] if z0+l < z1-4] + [z1]
    for r in [outer]+holes:
        for a, b in zip(r, r[1:]+r[:1]):
            n = max(1, round(math.dist(a, b)/28)); o = len(V)
            for z in zs:
                for i in range(n+1):
                    t = i/n; V.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, z))
            for j in range(len(zs)-1):
                for i in range(n):
                    q = o+j*(n+1)+i; F.append((q, q+1, q+n+2)); F.append((q, q+n+2, q+n+1))
            if lines:
                E.append((*a, z1, *b, z1)); E.append((*a, z0, *a, z1))
                if z1-z0 > 45:   # floor bands make towers read in the wireframe
                    for z in np.arange(z0+16, z1-6, 16): E.append((*a, z, *b, z))
    loops = [[Vector((*p, 0)) for p in r] for r in [outer]+holes]
    flat = [p for r in [outer]+holes for p in r]
    vs = [(p[0], p[1], z1) for p in flat]; tris = []
    for t in tessellate_polygon(loops):
        a, b, c = t; s = area([flat[a], flat[b], flat[c]])
        if abs(s) > .01: tris.append((a, b, c) if s > 0 else (a, c, b))
    tris = refine(vs, tris, roof); o = len(V)
    V.extend(vs); F.extend(tuple(o+i for i in t) for t in tris)
def shrink(r, k, cx, cy, dx=0, dy=0): return [(cx+dx+(x-cx)*k, cy+dy+(y-cy)*k) for x, y in r]

B = []
for e in load(src):
    t = e["tags"]; o, i = rings(e)
    for r in o:
        r = clean(r)
        if len(r) < 3 or abs(area(r)) < 25: continue
        hs = [h for h in (clean(h) for h in i) if len(h) > 2 and abs(area(h)) > 12 and inside(h[0], r)]
        B.append(dict(id=e["id"], t=t, r=r, h=hs, part="building:part" in t and "building" not in t,
                      c=(sum(p[0] for p in r)/len(r), sum(p[1] for p in r)/len(r)), a=abs(area(r))))
parts = [b for b in B if b["part"]]
n = 0
for b in B:
    if not b["part"] and any(math.dist(p["c"], b["c"]) < 160 and p["a"] < b["a"]*1.02 and inside(p["c"], b["r"]) for p in parts): continue
    t, rnd = b["t"], random.Random(b["id"])
    H, lv = num(t.get("height")), num(t.get("building:levels"))
    z0 = num(t.get("min_height")) or (num(t.get("building:min_level")) or 0)*3.8
    if not H: H = lv*3.8+2 if lv else min(9+rnd.random()*12+math.sqrt(b["a"])*.35, 60)
    if H-z0 < 2: continue
    if t.get("layer", "0").startswith("-") or t.get("location") == "underground": continue
    prism(b["r"], b["h"], z0, H); n += 1
    if b["part"] or b["h"] or not inside(b["c"], b["r"]): continue
    cx, cy = b["c"]; s = math.sqrt(b["a"])
    if H > 60 and s > 22 and rnd.random() < .8:       # mechanical penthouse / crown
        k = rnd.uniform(.45, .72); prism(shrink(b["r"], k, cx, cy), [], H, H+rnd.uniform(5, 12), roof=99)
    if s > 16:                                        # rooftop plant, as in the original clay render
        for _ in range(min(5, int(s/14)+1)):
            w, d = rnd.uniform(3, 8), rnd.uniform(3, 8); x, y = cx+rnd.uniform(-.34, .34)*s, cy+rnd.uniform(-.34, .34)*s
            box = [(x-w/2, y-d/2), (x+w/2, y-d/2), (x+w/2, y+d/2), (x-w/2, y+d/2)]
            if all(inside(p, b["r"]) for p in box): prism(box, [], H, H+rnd.uniform(1.8, 4.5), lines=False, roof=99)
# Willis Tower masts
wil = next(b for b in B if b["t"].get("name") == "Willis Tower")
WX, WY = wil["c"]
for dx in (-12, 12):
    for z0, z1, w in ((440, 462, 3.4), (462, 500, 2), (500, 527, .9)):
        prism([(WX+dx+w*math.cos(a*math.pi/4), WY+w*math.sin(a*math.pi/4)) for a in range(8)], [], z0, z1, roof=99)
print(f"buildings {n} verts {len(V)} tris {len(F)} lines {len(E)} willis {WX:.0f},{WY:.0f} t={time.time()-T0:.1f}")

bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
sc = bpy.context.scene; sc.render.engine = "CYCLES"
pr = bpy.context.preferences.addons["cycles"].preferences
for dev in ("OPTIX", "CUDA"):
    try:
        pr.compute_device_type = dev; pr.get_devices()
        for d in pr.devices: d.use = d.type == dev
        if any(d.use for d in pr.devices): sc.cycles.device = "GPU"; print("GPU", dev); break
    except TypeError: pass
mat = bpy.data.materials.new("clay"); mat.use_nodes = True
mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.8, .8, .8, 1)
me = bpy.data.meshes.new("city"); me.from_pydata(V, [], F); me.materials.append(mat)
at = me.color_attributes.new("bake", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = at
city = bpy.data.objects.new("city", me); sc.collection.objects.link(city)
bpy.ops.mesh.primitive_plane_add(size=2*EXTENT, location=(0, 0, -.05)); ground = bpy.context.object
gm = mat.copy(); ground.data.materials.append(gm)
img = bpy.data.images.new("light", 4096, 4096, float_buffer=True)
tn = gm.node_tree.nodes.new("ShaderNodeTexImage"); tn.image = img; gm.node_tree.nodes.active = tn
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.1; sun.angle = math.radians(3)
so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
so.rotation_euler = Vector((-.62, -.42, 1)).to_track_quat("Z", "Y").to_euler()
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .5
sc.cycles.samples = 96; sc.cycles.max_bounces = 3; sc.cycles.use_denoising = False
bk = sc.render.bake; bk.use_pass_direct = True; bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 0
def bake(o, target):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="DIFFUSE", target=target, pass_filter={"DIRECT", "INDIRECT"})
bake(city, "VERTEX_COLORS"); print(f"city baked t={time.time()-T0:.1f}")
sc.cycles.samples = 48; bake(ground, "IMAGE_TEXTURES"); print(f"ground baked t={time.time()-T0:.1f}")
c = np.empty(len(V)*4, np.float32); me.color_attributes["bake"].data.foreach_get("color", c)
lum = c.reshape(-1, 4)[:, 0].copy()
# Vertices buried inside a neighbouring volume bake to exactly 0 and smear black up the wall: refill from neighbours.
fa = np.asarray(F); ea = np.concatenate([fa[:, [0, 1]], fa[:, [1, 2]], fa[:, [2, 0]]]); ea = np.concatenate([ea, ea[:, ::-1]])
bad = lum < .03
for _ in range(12):
    ok = ~bad[ea[:, 1]] & bad[ea[:, 0]]
    su = np.bincount(ea[ok, 0], lum[ea[ok, 1]], len(lum)); cn = np.bincount(ea[ok, 0], minlength=len(lum))
    hit = cn > 0; lum[hit] = su[hit]/cn[hit]*.86; bad &= ~hit
lum[bad] = .4  # fully enclosed walls: only slivers ever show, keep them neutral
print("still buried", bad.sum()); print("lum pct", np.percentile(lum, [1, 10, 50, 90, 99]))
g = np.empty(4096*4096*4, np.float32); img.pixels.foreach_get(g); g = g.reshape(4096, 4096, 4)[::-1, :, 0]
print("ground pct", np.percentile(g, [1, 10, 50, 90, 99]))
SC = 1.35  # linear value that maps to 255 (sqrt-encoded)
enc = lambda a: (np.sqrt(np.clip(a/SC, 0, 1))*255).astype(np.uint8)
np.save(out+"/ground.npy", enc(g))
v = np.asarray(V); q = np.round(np.column_stack([v[:, 0], v[:, 2], -v[:, 1]])*10).clip(-32767, 32767).astype("<i2")  # y-up, decimetres
vb = np.zeros((len(V), 4), "<i2"); vb[:, :3] = q; vb[:, 3] = enc(lum)
f = np.asarray(F, "<u4")
ev = np.asarray(E); ev = np.stack([ev[:, :3], ev[:, 3:]], 1).reshape(-1, 3)
lb = np.zeros((len(ev), 4), "<i2"); lb[:, :3] = np.round(np.column_stack([ev[:, 0], ev[:, 2], -ev[:, 1]])*10).clip(-32767, 32767)
with gzip.open(out+"/city.dat", "wb", 9) as fh:
    fh.write(struct.pack("<3I", len(vb), f.size, len(lb))); fh.write(vb.tobytes()); fh.write(f.tobytes()); fh.write(lb.tobytes())
print("bytes", os.path.getsize(out+"/city.dat"), f"t={time.time()-T0:.1f}")
