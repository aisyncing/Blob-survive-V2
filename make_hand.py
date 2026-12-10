# Gumdrop's fingered glove (replaces the mitten on his LEFT hand, the torch hand). Run inside Blender.
# Same local frame and style as g6_glove in make_gumdrop_v6.py: +y wrist -> fingertips, +z back of the hand (seams),
# thumb on -x, palm faces -z. Builds one mesh, scene "HandLab", object "HL_glove", with shape keys:
#   Basis = gun grip (his normal pose), "open" = reaching, "grip" = fingers wrapped round the torch handle.
# The grip pose puts every finger joint on a circle round the handle axis (local x through HANDLE_C), so the fingers wrap it.
import bpy, math
from mathutils import Vector, Quaternion
TAU = math.tau
def hexc(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
CREAM, CREAM_D, LEATHER = hexc('#fbe9cc'), hexc('#e2c9a4'), hexc('#4f2d1b')
HANDLE_R = 0.034                 # torch handle radius in glove units (0.048 torso units / 1.4 glove scale)
HANDLE_C = Vector((0, 0.158, -0.066))  # handle axis (parallel to x) in the grip pose

class B:
    def __init__(s): s.v = []; s.c = []; s.f = []
    def add(s, p, col): s.v.append(Vector(p)); s.c.append(col); return len(s.v) - 1

def capsule(b, A, Bp, ra, rb, ref, col, seg=10, cap=3):
    d = (Bp - A); L = d.length; d = d.normalized()
    u = ref - d * ref.dot(d)
    if u.length < 1e-6: u = d.orthogonal()
    u.normalize(); w = d.cross(u); prof = []
    for i in range(cap, 0, -1):
        a = (i / cap) * math.pi / 2; prof.append((-math.sin(a) * ra, math.cos(a) * ra))
    prof.append((0, ra)); prof.append((L, rb))
    for i in range(1, cap + 1):
        a = (i / cap) * math.pi / 2; prof.append((L + math.sin(a) * rb, math.cos(a) * rb))
    tipA = b.add(A - d * ra, col); tipB = b.add(A + d * (L + rb), col); rings = []
    for (t, r) in prof:
        rings.append([b.add(A + d * t + (u * math.cos(TAU * k / seg) + w * math.sin(TAU * k / seg)) * r, col) for k in range(seg)])
    for k in range(seg):
        k2 = (k + 1) % seg; b.f.append((tipA, rings[0][k2], rings[0][k]))
        for j in range(len(rings) - 1):
            a0, a1, b0, b1 = rings[j][k], rings[j][k2], rings[j + 1][k], rings[j + 1][k2]
            b.f.append((a0, a1, b1)); b.f.append((a0, b1, b0))
        b.f.append((tipB, rings[-1][k], rings[-1][k2]))

def ellipsoid(b, c, rx, ry, rz, col, us=14, vs=10):
    top = b.add(c + Vector((0, ry, 0)), col); bot = b.add(c - Vector((0, ry, 0)), col); idx = []
    for i in range(1, vs):
        ph = math.pi * i / vs
        idx.append([b.add(c + Vector((rx * math.sin(ph) * math.cos(TAU * k / us), ry * math.cos(ph), rz * math.sin(ph) * math.sin(TAU * k / us))), col) for k in range(us)])
    for k in range(us):
        k2 = (k + 1) % us; b.f.append((top, idx[0][k2], idx[0][k]))
        for j in range(len(idx) - 1): b.f.append((idx[j][k], idx[j][k2], idx[j + 1][k2])); b.f.append((idx[j][k], idx[j + 1][k2], idx[j + 1][k]))
        b.f.append((bot, idx[-1][k], idx[-1][k2]))

def ring_tube(b, pts, r, col, seg=8):
    n = len(pts); rings = []
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized(); u = Vector((0, 1, 0)); u = (u - t * u.dot(t)).normalized(); w = t.cross(u)
        rings.append([b.add(p + (u * math.cos(TAU * k / seg) + w * math.sin(TAU * k / seg)) * r, col) for k in range(seg)])
    for i in range(n):
        for k in range(seg):
            a0, a1, b0, b1 = rings[i][k], rings[i][(k + 1) % seg], rings[(i + 1) % n][k], rings[(i + 1) % n][(k + 1) % seg]
            b.f.append((a0, a1, b1)); b.f.append((a0, b1, b0))

# shorter, thicker fingers -- a stubby cartoon hand, not a skinny realistic one
FING = [  # name, knuckle x, phalanx lengths, radius -- spaced further apart so each finger reads as its own digit
    ("index", -0.062, (0.030, 0.020, 0.016), 0.026), ("middle", -0.021, (0.033, 0.022, 0.017), 0.027),
    ("ring", 0.021, (0.031, 0.021, 0.016), 0.026), ("pinky", 0.061, (0.024, 0.016, 0.013), 0.022)]
THUMB_BASE = Vector((-0.062, 0.05, -0.016)); THUMB_L = (0.03, 0.022)

def wrap_points(p0, lens, sign):
    """joints on a circle round the handle axis (parallel to x), starting at p0, rotating by sign (-1 = curl toward palm).
    Capped so the fingertip stays on the near/front side of the handle -- visible, curled over it, not hidden underneath."""
    c = Vector((p0.x, HANDLE_C.y, HANDLE_C.z)); R = (p0 - c).length; pts = [p0]; p = p0; total = 0.0
    MAXA = math.radians(150)
    for L in lens:
        a = min(2 * math.asin(min(0.99, L / (2 * R))), MAXA - total); a = max(a, 0.0)
        p = c + Quaternion((1, 0, 0), sign * a) @ (p - c); pts.append(p); total += a
    return pts

def hand(P):
    b = B()
    ellipsoid(b, Vector((0, 0.07, -0.006)), 0.082, 0.078, 0.052, CREAM)                           # palm and back (bigger, to suit stubbier fingers)
    ring_tube(b, [Vector((math.sin(TAU * i / 18) * 0.072, 0.0, math.cos(TAU * i / 18) * 0.052)) for i in range(18)], 0.024, LEATHER, 8)  # cuff
    for x in (-0.035, 0.0, 0.035):                                                                # seams on the back
        capsule(b, Vector((x, 0.04, 0.041)), Vector((x, 0.115, 0.036)), 0.0045, 0.0045, Vector((1, 0, 0)), CREAM_D, 5, 1)
    for (nm, kx, lens, r) in FING:
        k0 = Vector((kx, 0.128, -0.004))
        if P == "grip":
            pts = wrap_points(k0, lens, -1)
        else:
            curl, spread = POSES[P][nm]; q = Quaternion((0, 0, 1), -spread * (kx / 0.05)); side = q @ Vector((1, 0, 0))
            pts = [k0]; p = k0; ang = 0
            for j, L in enumerate(lens):
                ang += curl[j]; p = p + Quaternion(side, -ang) @ (q @ Vector((0, 1, 0))) * L; pts.append(p)
        for j in range(3):
            capsule(b, pts[j], pts[j + 1], r * (1 - 0.1 * j), r * (1 - 0.1 * (j + 1)), Vector((1, 0, 0)), CREAM, 10, 3)
        for j in (1, 2):  # a thin darker ring at each knuckle -- visible joints, so the fingers read as articulated, not a single moulded mitten
            c0 = pts[j]; axis = (pts[j + 1] - pts[j - 1]).normalized()
            u0 = axis.orthogonal().normalized(); w0 = axis.cross(u0)
            rr = r * (1 - 0.1 * j) * 1.02
            ring = [b.add(c0 + (u0 * math.cos(TAU * k / 10) + w0 * math.sin(TAU * k / 10)) * rr, CREAM_D) for k in range(10)]
            ring2 = [b.add(c0 + axis * 0.0025 + (u0 * math.cos(TAU * k / 10) + w0 * math.sin(TAU * k / 10)) * rr, CREAM_D) for k in range(10)]
            for k in range(10):
                k2 = (k + 1) % 10
                b.f.append((ring[k], ring[k2], ring2[k2])); b.f.append((ring[k], ring2[k2], ring2[k]))
    if P == "grip":   # thumb: reaches to the front of the handle, then closes over it the other way round
        c = Vector((-0.058, HANDLE_C.y, HANDLE_C.z)); R = HANDLE_R + 0.02
        t1 = c + Vector((0, -0.55, -0.83)).normalized() * R
        t2 = c + Quaternion((1, 0, 0), 2 * math.asin(min(0.99, THUMB_L[1] / (2 * R)))) @ (t1 - c)
        tp = [THUMB_BASE, t1, t2]
    else:
        d0, cc = POSES[P]["thumb"]; d0 = Vector(d0).normalized(); ax = d0.cross(Vector((0, 0, -1))).normalized()
        tp = [THUMB_BASE]; p = THUMB_BASE; ang = 0
        for j, L in enumerate(THUMB_L):
            ang += cc[j]; p = p + (Quaternion(ax, ang) @ d0) * L; tp.append(p)
    for j in range(2):
        capsule(b, tp[j], tp[j + 1], 0.028 - 0.003 * j, 0.025 - 0.003 * j, Vector((1, 0, 0)), CREAM, 10, 3)
    return b

POSES = {
    "gun":  {"index": ((0.9, 1.0, 0.7), 0.0), "middle": ((0.95, 1.05, 0.7), 0.0), "ring": ((1.0, 1.05, 0.7), 0.0), "pinky": ((1.05, 1.05, 0.7), 0.0), "thumb": ((-0.35, 0.55, -0.75), (0.5, 0.4))},
    "open": {"index": ((0.12, 0.1, 0.05), 0.12), "middle": ((0.1, 0.08, 0.05), 0.04), "ring": ((0.12, 0.1, 0.05), 0.04), "pinky": ((0.18, 0.12, 0.06), 0.14), "thumb": ((-0.85, 0.5, -0.25), (0.05, 0.05))},
}

def build():
    geos = {k: hand(k) for k in ("gun", "open", "grip")}
    base = geos["gun"]
    assert all(len(g.v) == len(base.v) for g in geos.values())
    sc = bpy.data.scenes.get("HandLab") or bpy.data.scenes.new("HandLab")
    old = bpy.data.objects.get("HL_glove")
    keep = (old.location.copy(), old.rotation_euler.copy(), old.scale.copy(), old.parent) if old else None
    kids = [o for o in old.children] if old else []
    if old: bpy.data.objects.remove(old, do_unlink=True)
    me = bpy.data.meshes.new("HL_glove"); me.from_pydata([tuple(v) for v in base.v], [], base.f); me.update()
    col = me.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT')
    for i, cv in enumerate(base.c): col.data[i].color = (*[x ** 2.2 for x in cv], 1)
    ob = bpy.data.objects.new("HL_glove", me); sc.collection.objects.link(ob)
    ob.shape_key_add(name="Basis")
    for k in ("open", "grip"):
        sk = ob.shape_key_add(name=k)
        for i, v in enumerate(geos[k].v): sk.data[i].co = v
    for p in me.polygons: p.use_smooth = True
    m = bpy.data.materials.get("HL_mat"); me.materials.append(m)
    if keep: ob.location, ob.rotation_euler, ob.scale, ob.parent = keep
    for k in kids: k.parent = ob
    return ob, base, geos
