# Level designer for the Blob Shooter meadow, run inside Blender (exec(open(path).read())).
# Builds a 96x64 arena that follows the Minigore breakdown: one clear unbroken loop, an open centre island with totem cover,
# a forest rim, every solid >= 4 tiles from the map edge, solids grouped into clusters >= 5 tiles apart, bushes/trees away from
# the running loop. Validates those rules, shows the layout in a Blender scene (top-down preview render) and exports
# level_meadow.json (ASCII stage grid + art lists) for the game patch (patch_level.mjs).
import bpy, bmesh, math, json, random, os
from mathutils import Vector

OUT = r"C:\Users\rishab.choksi\Desktop\BLOB GAME\Heroes\waves"
W, H = 96, 64
CX, CY = 48.0, 32.0
E_IN = (21.0, 10.5)      # centre island (open ground, totems and landmarks live here)
E_OUT = (35.0, 23.0)     # outer edge of the running loop; between the two ellipses is the clear loop (12 tiles wide)
EDGE_GAP = 4             # solids stay this many tiles clear of the border ring
random.seed(20261210)

grid = [["."] * W for _ in range(H)]
def put(x, y, ch):
    if 0 <= x < W and 0 <= y < H: grid[y][x] = ch
for y in range(H):
    for x in range(W):
        if y < 3 or y >= H - 3 or x < 2 or x >= W - 2: grid[y][x] = "B"

def ell(x, y, r):           # normalised ellipse value for a cell centre
    return math.hypot((x + 0.5 - CX) / r[0], (y + 0.5 - CY) / r[1])
def in_loop(x, y):          # the protected running loop (and the ring just outside/inside it)
    return ell(x, y, (E_IN[0] - 1, E_IN[1] - 1)) >= 1.0 and ell(x, y, (E_OUT[0] + 1, E_OUT[1] + 1)) <= 1.0
def in_island(x, y): return ell(x, y, E_IN) < 1.0

solid_cells = []             # (x, y) of every non-floor, non-tree, non-border cell
def solid_block(x, y, w, h, ch="B"):
    for j in range(h):
        for i in range(w):
            put(x + i, y + j, ch); solid_cells.append((x + i, y + j))
def solid_one(x, y, ch):
    put(x, y, ch); solid_cells.append((x, y))

# ---- centre island: totem cover (2x2 stone blocks stop bullets and walking), crates, hero start
TOTEMS = [(35, 29), (35, 35), (61, 29), (61, 35), (47, 24), (47, 38)]       # pairs flank the start; singles above/below
for (x, y) in TOTEMS: solid_block(x, y, 2, 2, "B")
for (x, y) in [(42, 37), (54, 26), (55, 36)]: solid_one(x, y, "c")
put(48, 32, "@")
# ---- outer zone landmarks (all >= 6 tiles from the border ring, outside the loop)
PCX, PCY, PRX, PRY = 82.0, 12.5, 7.0, 4.2          # pond, NE (blocks walking)
for y in range(H):
    for x in range(W):
        if math.hypot((x + .5 - PCX) / PRX, (y + .5 - PCY) / PRY) <= 1.0: solid_one(x, y, "P")
for (x, y) in [(11, 12), (13, 13), (12, 15)]: solid_one(x, y, "O")                        # NW boulder cluster
for (x, y) in [(83, 49), (85, 50), (84, 52)]: solid_one(x, y, "O")                        # SE boulder cluster
solid_block(8, 27, 2, 2); solid_block(8, 35, 2, 2)                                        # W totem pair
solid_block(86, 28, 2, 2); solid_block(86, 36, 2, 2)                                      # E totem pair
for x in range(9, 19): solid_one(x, 47, "F")                                              # SW farmstead: fence, scarecrow, crates
solid_one(14, 44, "Q")
for (x, y) in [(11, 49), (13, 50), (16, 49)]: solid_one(x, y, "c")

# ---- trees (walk-through for the player, enemies are kept out of the canopy by the game)
trees = []
def near_solid(x, y, d):
    return any(math.hypot(x - sx, y - sy) < d for (sx, sy) in solid_cells)
def tree_ok(x, y, gap=2.6):
    if in_loop(int(x), int(y)): return False
    if not (3.0 <= x <= W - 3.0 and 3.5 <= y <= H - 3.5): return False
    if near_solid(x, y, 3.0): return False
    if any(math.hypot(x - tx, y - ty) < gap for (tx, ty) in trees): return False
    return True
# forest rim: jittered belt along every border, a few tiles in
for gx in range(4, W - 3, 3):
    for ring in (4.0, 7.2):
        for (x, y) in ((gx + random.uniform(-.8, .8), ring + random.uniform(-.7, .7)), (gx + random.uniform(-.8, .8), H - ring + random.uniform(-.7, .7))):
            if random.random() < 0.82 and tree_ok(round(x - .5) + .5, round(y - .5) + .5): trees.append((round(x - .5) + .5, round(y - .5) + .5))
for gy in range(8, H - 6, 3):
    for ring in (4.0, 7.2):
        for (x, y) in ((ring + random.uniform(-.7, .7), gy + random.uniform(-.8, .8)), (W - ring + random.uniform(-.7, .7), gy + random.uniform(-.8, .8))):
            if random.random() < 0.82 and tree_ok(round(x - .5) + .5, round(y - .5) + .5): trees.append((round(x - .5) + .5, round(y - .5) + .5))
# groves (outside the loop only)
GROVES = [(22, 20, 6.0, 9), (73, 33, 6.0, 8), (24, 44, 5.0, 7), (68, 55 - 8, 5.0, 7), (50, 8, 6.5, 8), (46, 56, 6.5, 8), (88, 22, 4.0, 5), (6, 40, 4.0, 5)]
for (gx, gy, rad, n) in GROVES:
    tries = 0; placed = 0
    while placed < n and tries < 400:
        tries += 1
        a = random.uniform(0, 6.283); r = rad * math.sqrt(random.random())
        x, y = round(gx + math.cos(a) * r - .5) + .5, round(gy + math.sin(a) * r * .8 - .5) + .5
        if tree_ok(x, y, 2.4): trees.append((x, y)); placed += 1
# a few lone shade trees on the centre island
for (x, y) in [(39.5, 24.5), (56.5, 24.5), (39.5, 40.5), (56.5, 40.5)]:
    if not near_solid(x, y, 3.0) and not any(math.hypot(x - tx, y - ty) < 2.4 for (tx, ty) in trees): trees.append((x, y))
for (x, y) in trees: put(int(x), int(y), "T")

# ---- art (grid coordinates)
def scatter(n, zone_ok, rng_x=(3, W - 3), rng_y=(3.5, H - 3.5), spacing=0):
    pts = []; tries = 0
    while len(pts) < n and tries < 4000:
        tries += 1
        x, y = random.uniform(*rng_x), random.uniform(*rng_y)
        if zone_ok(x, y) and not near_solid(x, y, 1.6) and not any(math.hypot(x - px, y - py) < spacing for (px, py) in pts): pts.append((round(x, 1), round(y, 1)))
    return pts
outer = lambda x, y: ell(int(x), int(y), E_OUT) > 1.04
bushes = [[x, y, random.choice([4, 5, 5, 6]), round(random.uniform(1.6, 2.6), 1)] for (x, y) in scatter(46, lambda x, y: outer(x, y) or (in_island(int(x), int(y)) and abs(x - CX) > 14), spacing=6.0)]
tufts = [[x, y, random.choice([8, 9, 10]), round(random.uniform(1.4, 1.8), 1)] for (x, y) in scatter(34, lambda x, y: True, spacing=7.5)]
sun = [[x, y, random.choice([6, 7, 8]), round(random.uniform(2.2, 3.4), 1)] for (x, y) in scatter(22, lambda x, y: not outer(x, y) or ell(int(x), int(y), E_OUT) < 1.1, spacing=9.0)]
stones = [[x, y] for (x, y) in scatter(70, lambda x, y: True, spacing=3.2)]                     # small walk-over stones (decoration only)
pond = {"x": PCX, "y": PCY, "rx": PRX, "ry": PRY}
pads = [[PCX - 1.6, PCY - 0.9], [PCX + 1.2, PCY + 1.4], [PCX - 3.4, PCY + 1.0], [PCX + 3.6, PCY - 1.2]]
slabs = {"x": 38.0, "y": 27.0, "w": 20.0, "h": 10.0}                                              # paved plaza under the totems

# ---- rules check
rows = ["".join(r) for r in grid]
issues = []
def edge_ok(x, y): return EDGE_GAP + 2 <= x <= W - 3 - EDGE_GAP and EDGE_GAP + 3 <= y <= H - 4 - EDGE_GAP
bad_edge = [(x, y) for (x, y) in solid_cells if not edge_ok(x, y)]
if bad_edge: issues.append(f"{len(bad_edge)} solid cells within {EDGE_GAP} tiles of the border, e.g. {bad_edge[:3]}")
bad_loop = [(x, y) for (x, y) in solid_cells if in_loop(x, y)] + [(int(x), int(y)) for (x, y) in trees if in_loop(int(x), int(y))]
if bad_loop: issues.append(f"{len(bad_loop)} solids/trees on the running loop, e.g. {bad_loop[:3]}")
# solid clusters (link distance 3) must be >= 5 apart
cells = list(set(solid_cells)); parent = list(range(len(cells)))
def find(i):
    while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
    return i
for i in range(len(cells)):
    for j in range(i + 1, len(cells)):
        if math.hypot(cells[i][0] - cells[j][0], cells[i][1] - cells[j][1]) <= 3.0: parent[find(i)] = find(j)
cl = {}
for i, c in enumerate(cells): cl.setdefault(find(i), []).append(c)
clusters = list(cl.values()); close = []
for a in range(len(clusters)):
    for b in range(a + 1, len(clusters)):
        d = min(math.hypot(p[0] - q[0], p[1] - q[1]) for p in clusters[a] for q in clusters[b])
        if d < 5.0: close.append((round(d, 1), clusters[a][0], clusters[b][0]))
if close: issues.append(f"{len(close)} solid clusters closer than 5 tiles: {close[:4]}")
# flood fill: all non-solid cells inside the border ring form one region (no pockets)
solid_set = set(solid_cells)
free = [(x, y) for y in range(3, H - 3) for x in range(2, W - 2) if (x, y) not in solid_set]
seen = {free[0]}; stack = [free[0]]
while stack:
    x, y = stack.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (x + dx, y + dy)
        if n not in seen and 2 <= n[0] < W - 2 and 3 <= n[1] < H - 3 and n not in solid_set: seen.add(n); stack.append(n)
if len(seen) != len(free): issues.append(f"walkable area split: {len(seen)} of {len(free)} cells reachable")
open_pct = round(100 * (len(free) - 0) / ((W - 4) * (H - 6)), 1)
# loop connectivity: sample the mid-line of the loop
loop_ok = all(((int(CX + 28 * math.cos(t / 100 * 6.2832)), int(CY + 16.5 * math.sin(t / 100 * 6.2832))) not in solid_set) for t in range(100))
if not loop_ok: issues.append("loop centre-line blocked")

data = {"W": W, "H": H, "grid": rows, "art": {"sun": sun, "bushes": bushes, "tufts": tufts, "pond": pond, "pads": pads, "slabs": slabs, "stones": stones},
        "trees": [[x, y] for (x, y) in trees], "meta": {"loop": {"cx": CX, "cy": CY, "inner": E_IN, "outer": E_OUT}, "issues": issues, "clusters": len(clusters)}}
json.dump(data, open(os.path.join(OUT, "level_meadow.json"), "w"), separators=(",", ":"))

# ---- Blender scene: top-down layout preview (all measurements in tiles)
sc = bpy.data.scenes.get("LevelLab") or bpy.data.scenes.new("LevelLab")
bpy.context.window.scene = sc
for o in list(sc.objects): bpy.data.objects.remove(o, do_unlink=True)
def mat(name, rgba):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.diffuse_color = rgba; return m
def cell_to_xy(x, y): return (x + .5 - W / 2, -(y + .5 - H / 2))
def batch(name, build, m):
    bm = bmesh.new(); build(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(m); return ob
def box(bm, x, y, w, h, z0, z1):
    bmesh.ops.create_cube(bm, size=1.0, matrix=__import__("mathutils").Matrix.Translation((x, y, (z0 + z1) / 2)) @ __import__("mathutils").Matrix.Diagonal((w, h, z1 - z0, 1)))
def disc(bm, x, y, r, z, seg=20, zz=0.02):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=zz, matrix=__import__("mathutils").Matrix.Translation((x, y, z)))
ground = batch("ground", lambda bm: box(bm, 0, 0, W, H, -0.2, 0), mat("m_ground", (0.43, 0.62, 0.23, 1)))
ring = batch("border", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 1, 0, 1.0) for y in range(H) for x in range(W) if grid[y][x] == "B" and (y < 3 or y >= H - 3 or x < 2 or x >= W - 2)], mat("m_ring", (0.30, 0.22, 0.13, 1)))
batch("loop", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 1, 0.01, 0.03) for y in range(H) for x in range(W) if in_loop(x, y)], mat("m_loop", (0.95, 0.85, 0.35, 1)))
batch("island", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 1, 0.01, 0.03) for y in range(H) for x in range(W) if in_island(x, y) and ell(x, y, (E_IN[0] - 1, E_IN[1] - 1)) < 1.0], mat("m_island", (0.70, 0.82, 0.40, 1)))
batch("pond", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 1, 0.02, 0.2) for y in range(H) for x in range(W) if grid[y][x] == "P"], mat("m_pond", (0.30, 0.60, 0.72, 1)))
batch("totems", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 1, 0, 1.4) for y in range(3, H - 3) for x in range(2, W - 2) if grid[y][x] == "B"], mat("m_totem", (0.55, 0.40, 0.24, 1)))
batch("boulders", lambda bm: [disc(bm, *cell_to_xy(x, y), 1.3, 0.4, 14, 0.8) for y in range(H) for x in range(W) if grid[y][x] == "O"], mat("m_boulder", (0.55, 0.56, 0.58, 1)))
batch("crates", lambda bm: [box(bm, *cell_to_xy(x, y), 1.2, 1.2, 0, 1.0) for y in range(H) for x in range(W) if grid[y][x] == "c"], mat("m_crate", (0.78, 0.60, 0.30, 1)))
batch("fence_scarecrow", lambda bm: [box(bm, *cell_to_xy(x, y), 1, 0.4 if grid[y][x] == "F" else 1, 0, 1.2) for y in range(H) for x in range(W) if grid[y][x] in "FQ"], mat("m_fence", (0.80, 0.65, 0.40, 1)))
batch("tree_canopy", lambda bm: [disc(bm, x - W / 2, -(y - H / 2), 2.4, 0.06, 18, 0.05) for (x, y) in trees], mat("m_canopy", (0.16, 0.38, 0.17, 1)))
batch("tree_trunk", lambda bm: [disc(bm, x - W / 2, -(y - H / 2), 0.35, 0.08, 8, 0.2) for (x, y) in trees], mat("m_trunk", (0.30, 0.18, 0.08, 1)))
batch("bushes", lambda bm: [disc(bm, b[0] - W / 2, -(b[1] - H / 2), b[3] * 0.7, 0.05, 12, 0.05) for b in bushes], mat("m_bush", (0.24, 0.50, 0.20, 1)))
batch("stones", lambda bm: [disc(bm, s[0] - W / 2, -(s[1] - H / 2), 0.28, 0.07, 6, 0.1) for s in stones], mat("m_stone", (0.62, 0.64, 0.66, 1)))
hero = batch("start", lambda bm: disc(bm, CX - W / 2, -(CY - H / 2), 0.6, 0.1, 12, 0.3), mat("m_start", (0.95, 0.20, 0.35, 1)))
cam = bpy.data.objects.new("lvcam", bpy.data.cameras.new("lvcam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 100; cam.location = (0, 0, 60); cam.rotation_euler = (0, 0, 0)
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'MATERIAL'
w = bpy.data.worlds.new("lw"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.07, 0.09, 1); sc.world = w
sc.render.resolution_x = 1920; sc.render.resolution_y = 1280
sc.render.filepath = os.path.join(OUT, "blender_torch", "level_layout.png")
bpy.ops.render.render(write_still=True, scene=sc.name)
cnt = {}
for r in rows:
    for ch in r: cnt[ch] = cnt.get(ch, 0) + 1
result = {"issues": issues, "trees": len(trees), "bushes": len(bushes), "stones": len(stones), "clusters": len(clusters), "counts": cnt, "open_pct": open_pct, "loop_ok": loop_ok}
