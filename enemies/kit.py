# Modelling kit for the enemy concepts. Blender axes: x right, -y is the way they face, z up. Units = game units (hit radius small .38, mid .7, large 1.2).
import bpy, bmesh, math, random
from mathutils import Vector as V, Matrix, Quaternion, noise, Euler
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, radians as rad


def srgb(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return V([c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v])


def clamp(x, a=0., b=1.): return max(a, min(b, x))


def sm(a, b, x):
    k = clamp((x - a) / (b - a))
    return k * k * (3 - 2 * k)


def mix(a, b, t): return a.lerp(b, clamp(t))


def grad(c0, c1, z0, z1):
    a, b = srgb(c0), srgb(c1)
    return lambda p, n: mix(a, b, sm(z0, z1, p.z) if z1 > z0 else 1 - sm(z1, z0, p.z))


def flat(c):
    a = srgb(c)
    return lambda p, n: a


def scv(sc): return (sc, sc, sc) if isinstance(sc, (int, float)) else tuple(sc)


def X(loc=(0, 0, 0), rot=(0, 0, 0), sc=1):
    return Matrix.Translation(loc) @ Euler([rad(r) for r in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scv(sc), 1))


def aim(loc, d, sc=1):  # local z points along d
    return Matrix.Translation(loc) @ V(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((*scv(sc), 1))


class Mon:
    def __init__(s, name): s.name, s.v, s.f, s.c, s.m, s.p, s.n, s.tag, s.tags = name, [], [], [], [], [], 0, None, {}

    def put(s, bm, col, mat='matte', mtx=None):
        if isinstance(col, str): col = flat(col)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.normal_update()
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        n0 = len(s.v)
        s.c += [col(v.co.copy(), v.normal.copy()) for v in bm.verts]
        s.p += [s.n] * len(bm.verts)
        s.tags[s.n] = s.tag
        s.n += 1
        flip = mtx is not None and mtx.to_3x3().determinant() < 0
        s.v += [(mtx @ v.co) if mtx else v.co.copy() for v in bm.verts]
        for f in bm.faces:
            i = [v.index + n0 for v in f.verts]
            s.f.append(tuple(reversed(i)) if flip else tuple(i))
            s.m.append(mat)
        bm.free()

    def build(s, coll, at=(0, 0, 0)):
        me = bpy.data.meshes.new(s.name)
        me.from_pydata(s.v, [], s.f)
        names = ['matte', 'gloss', 'glow', 'glass', 'flame']
        for n in names: me.materials.append(MATS[n])
        me.polygons.foreach_set('material_index', [names.index(m) for m in s.m])
        me.polygons.foreach_set('use_smooth', [True] * len(s.f))
        me.update()
        me.set_sharp_from_angle(angle=rad(38))
        # soft contact shading baked into the colours: cheap depth that also survives in the game
        tree = BVHTree.FromPolygons(s.v, s.f)
        dirs = []
        for i in range(22):
            z = (i + .5) / 22
            a = i * 2.39996
            r = math.sqrt(1 - z * z)
            dirs.append(V((r * cos(a), r * sin(a), z)))
        glow = set(i for f, m in zip(s.f, s.m) if m in ('glow', 'flame') for i in f)
        size = max(v.length for v in s.v)
        at_ = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, vert in enumerate(me.vertices):
            p, n, k = s.v[i], vert.normal, 1.
            if i not in glow:
                q = n.to_track_quat('Z', 'Y')
                hit = 0
                for d in dirs:
                    h = tree.ray_cast(p + n * .006 * size, q @ d, size * .22)
                    if h[0] is not None: hit += 1 - h[3] / (size * .22)
                k = (1 - .62 * min(1, hit / len(dirs) * 1.5)) * (.86 + .14 * sm(0, size * .25, p.z))
            c = s.c[i] * k
            at_.data[i].color = (c.x, c.y, c.z, 1)
        o = bpy.data.objects.new(s.name, me)
        coll.objects.link(o)
        o.location = at
        return o


# ---------- shapes (all return a bmesh) ----------
def ball(r=1, u=24, v=14, sc=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*sc, 1)), verts=bm.verts)
    return bm


def rbox(h, bevel=.1, seg=3, taper=1.):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1
        v.co = V((v.co.x * h[0] * k, v.co.y * h[1] * k, v.co.z * h[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.5, affect='EDGES')
    return bm


def round_profile(p, b, seg=3):
    out = [p[0]]
    for i in range(1, len(p) - 1):
        a, c, d = V(p[i - 1]), V(p[i]), V(p[i + 1])
        l = min(b, (c - a).length * .49, (d - c).length * .49)
        s, e = c + (a - c).normalized() * l, c + (d - c).normalized() * l
        out += [tuple(s.lerp(c, t).lerp(c.lerp(e, t), t)) for t in [k / seg for k in range(seg + 1)]]
    return out + [p[-1]]


def cyl(r0, r1, h, n=20, bevel=0, seg=2):  # base at z 0
    prof = [(0, 0), (r0, 0), (r1, h), (0, h)]
    return lathe(round_profile(prof, bevel, seg) if bevel else prof, n)


def lathe(prof, n=32, fn=None):  # prof: (radius, z) from bottom to top; fn(p, angle, t) may move points; angle 0 = front
    bm = bmesh.new()
    rows = []
    m = len(prof)
    for j, (r, z) in enumerate(prof):
        t = j / (m - 1)
        if r < 1e-5:
            p = V((0, 0, z))
            rows.append([bm.verts.new(fn(p, 0, t) if fn else p)])
            continue
        row = []
        for i in range(n):
            a = 2 * pi * i / n
            p = V((r * sin(a), -r * cos(a), z))
            row.append(bm.verts.new(fn(p, a, t) if fn else p))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            k = (i + 1) % n
            if len(a) == 1 and len(b) > 1: bm.faces.new((a[0], b[k], b[i]))
            elif len(b) == 1 and len(a) > 1: bm.faces.new((a[i], a[k], b[0]))
            elif len(a) > 1: bm.faces.new((a[i], a[k], b[k], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def spline(pts, n):
    P = [V(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    m = len(P) - 3
    for k in range(n + 1):
        t = k / n * m
        i = min(m - 1, int(t))
        u = t - i
        a, b, c, d = P[i:i + 4]
        out.append(((b * 2) + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * u * u + (b * 3 - a - c * 3 + d) * u ** 3) * .5)
    return out


def tube(pts, radii, n=12, sides=10, flatten=1., ridges=0, rd=.0, closed=True, up=None):
    """round, tapering limb along a curve; radii are spread evenly along it"""
    P = spline(pts, n)
    bm = bmesh.new()
    rows = []

    def R(t):
        x = t * (len(radii) - 1)
        i = min(len(radii) - 2, int(x)) if len(radii) > 1 else 0
        k = x - i
        k = k * k * (3 - 2 * k)
        return radii[i] + (radii[min(i + 1, len(radii) - 1)] - radii[i]) * k
    d = (P[1] - P[0]).normalized()
    u = V(up) if up else (V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0)))
    u = (u - d * u.dot(d)).normalized()
    for k, p in enumerate(P):
        d2 = (P[min(k + 1, n)] - P[max(k - 1, 0)]).normalized()
        u = d.rotation_difference(d2) @ u
        u = (u - d2 * u.dot(d2)).normalized()
        d = d2
        w = d.cross(u)
        r = max(R(k / n), 1e-4)
        rows.append([bm.verts.new(p + (u * cos(a) * flatten + w * sin(a)) * r * (1 + (rd * cos(a * ridges) if ridges else 0))) for a in [2 * pi * i / sides for i in range(sides)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            k = (i + 1) % sides
            bm.faces.new((a[i], a[k], b[k], b[i]))
    if closed:
        for row, q, s in ((rows[0], P[0], -1), (rows[-1], P[-1], 1)):
            dd = ((P[1] - P[0]) if s < 0 else (P[-1] - P[-2])).normalized()
            c = bm.verts.new(q + dd * s * max(R(0 if s < 0 else 1), 1e-4) * .55)
            for i in range(sides):
                k = (i + 1) % sides
                bm.faces.new((row[k], row[i], c) if s < 0 else (row[i], row[k], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def plate(pts, depth, bevel=.02, seg=2):  # 2D outline (x, z) standing upright, centred in depth
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -depth / 2, z)) for x, z in pts])
    bm.normal_update()
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6], offset=bevel, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return bm


def sheet(fn, nu, nv, thick=.0):  # fn(u, v) -> point, u and v in 0..1
    bm = bmesh.new()
    g = [[bm.verts.new(fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.normal_update()
    if thick: return mods(bm, ('SOLIDIFY', dict(thickness=thick, offset=0)))
    return bm


def leaf(L, W, curl=.3, fold=.25, nu=6, nv=9, thick=.02, wav=0, sharp=.8):  # base at the origin, grows along +z, its face looks along -y
    def f(u, v):
        s = u * 2 - 1
        w = W * (max(0, sin(pi * v ** .72)) ** sharp)
        return V((s * w, -abs(s) * w * fold + curl * L * v * v + wav * sin(v * 16) * abs(s), v * L))
    return sheet(f, nu, nv, thick)


def warp(bm, fn):
    for v in bm.verts: v.co = fn(v.co.copy())
    bm.normal_update()
    return bm


def mods(bm, *ms):
    me = bpy.data.meshes.new('t')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('t', me)
    SC[0].collection.objects.link(o)
    tmp = []
    for kind, kw in ms:
        m = o.modifiers.new('m', kind)
        for k, v in kw.items():
            if k == 'cut':
                c = bpy.data.meshes.new('c')
                v.to_mesh(c)
                v.free()
                co = bpy.data.objects.new('c', c)
                SC[0].collection.objects.link(co)
                tmp.append(co)
                m.object = co
            else: setattr(m, k, v)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    r = bmesh.new()
    r.from_mesh(o.evaluated_get(dg).data)
    for q in tmp + [o]:
        d = q.data
        bpy.data.objects.remove(q)
        bpy.data.meshes.remove(d)
    return r


def cut_out(bm, *cutters):
    return mods(bm, *[('BOOLEAN', dict(operation='DIFFERENCE', solver='EXACT', cut=c)) for c in cutters])


def fuse(balls, voxel, tris, smooth=6):  # melt balls (centre, radius, scale) into one skin
    bm = bmesh.new()
    for c, r, *sc in balls: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*(sc[0] if sc else (1, 1, 1)), 1)))
    bm = mods(bm, ('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(factor=.5, iterations=smooth)))
    n = sum(len(f.verts) - 2 for f in bm.faces)
    return mods(bm, ('DECIMATE', dict(ratio=min(1, tris / n))))


def chain(a, b, n, r0, r1):  # balls between two points, for fuse
    a, b = V(a), V(b)
    return [(a.lerp(b, i / (n - 1)), r0 + (r1 - r0) * i / (n - 1)) for i in range(n)]


def glow_eye(M, p, d, r, s, lid, tilt=26, c0='#ff9a1c', c1='#ffd92e', pupil=(.62, .5, 1.1), dark='#1a0a12'):
    """glowing eye under a heavy slanted lid; s = -1 left, 1 right"""
    B = Matrix.Translation(p) @ V(d).normalized().to_track_quat('-Y', 'Z').to_matrix().to_4x4()
    M.put(ball(r * 1.22, 16, 10, (1, .5, 1)), dark, mtx=B)
    M.put(ball(r, 16, 10, (1, .55, 1)), lambda a, n: mix(srgb(c0), srgb(c1), sm(-r, r * .5, a.z)), 'glow', B @ X((0, -r * .22, 0)))
    M.put(ball(r * .42, 10, 8, pupil), '#1a0508', mtx=B @ X((-s * r * .12, -r * .72, -r * .05)))
    if lid: M.put(rbox((r * 1.45, r * .55, r * .5), r * .3, 3), lid, mtx=B @ X((s * r * .1, -r * .35, r * .8), (0, -s * tilt, 0)))


# ---------- scene, lights, camera ----------
MATS = {}
SC = [None]


def materials():
    for n, rough, coat, em in (('matte', .72, 0, 0), ('gloss', .22, .6, 0), ('glow', .5, 0, 1), ('glass', .12, 1, 0), ('flame', .5, 0, 1)):
        m = bpy.data.materials.get('en_' + n) or bpy.data.materials.new('en_' + n)
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        o = t.nodes.new('ShaderNodeOutputMaterial')
        b = t.nodes.new('ShaderNodeBsdfPrincipled')
        c = t.nodes.new('ShaderNodeVertexColor')
        c.layer_name = 'Col'
        b.inputs['Roughness'].default_value = rough
        b.inputs['Coat Weight'].default_value = coat
        t.links.new(c.outputs[0], b.inputs['Base Color'])
        t.links.new(b.outputs[0], o.inputs[0])
        if em:
            t.links.new(c.outputs[0], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = .9
        MATS[n] = m


def scene(name):
    sc = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for m in [m for m in bpy.data.meshes if m.users == 0]: bpy.data.meshes.remove(m)
    if bpy.context.window: bpy.context.window.scene = sc
    SC[0] = sc
    materials()
    return sc


def look(o, t): o.rotation_euler = (V(t) - o.location).to_track_quat('-Z', 'Y').to_euler()


def stage(sc, night=False):
    for o in [o for o in sc.objects if o.get('stage')]: bpy.data.objects.remove(o)

    def keep(o):
        o['stage'] = 1
        sc.collection.objects.link(o)
        return o
    g = bpy.data.meshes.new('ground')
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=60)
    bm.to_mesh(g)
    bm.free()
    gm = bpy.data.materials.get('en_ground') or bpy.data.materials.new('en_ground')
    gm.use_nodes = True
    nt = gm.node_tree
    nt.nodes.clear()
    o_, b, n, r, tc = [nt.nodes.new(x) for x in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfPrincipled', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB', 'ShaderNodeTexCoord')]
    n.inputs['Scale'].default_value = .55
    n.inputs['Detail'].default_value = 3
    e = r.color_ramp.elements
    e[0].position, e[1].position = .4, .62
    e[0].color, e[1].color = (*srgb('#6f962c'), 1), (*srgb('#9dbf3e'), 1)
    b.inputs['Roughness'].default_value = .95
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    nt.links.new(n.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs['Base Color'])
    nt.links.new(b.outputs[0], o_.inputs[0])
    g.materials.append(gm)
    keep(bpy.data.objects.new('ground', g))
    day = (('SUN', (-6, -7, 10), 2.9, (1, .93, .8)), ('AREA', (7, 5, 6), 420, (.65, .8, 1)), ('AREA', (3, -9, 3), 130, (1, .85, .8)))
    dark = (('SUN', (6, 6, 9), .35, (.5, .62, 1)), ('AREA', (-7, 4, 6), 160, (.35, .5, 1)), ('POINT', (-1.5, -4.2, 1.7), 260, (1, .55, .22)))
    for i, (k, p, en, c) in enumerate(dark if night else day):
        l = bpy.data.lights.new('L%d' % i, k)
        l.energy = en
        l.color = c
        if k == 'AREA': l.size = 5
        if k == 'SUN': l.angle = .12
        if k == 'POINT': l.shadow_soft_size = .25
        q = keep(bpy.data.objects.new('L%d' % i, l))
        q.location = p
        look(q, (0, 0, .8))
    w = bpy.data.worlds.get('en_world') or bpy.data.worlds.new('en_world')
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.012, .02, .06, 1) if night else (.35, .5, .62, 1)
    bg.inputs[1].default_value = .8 if night else .75
    sc.world = w
    sc.camera = keep(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.use_raytracing = True
    sc.eevee.taa_render_samples = 48
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = .5 if night else -.1


def shot(sc, path, loc, tgt, lens=50, res=(1600, 900)):
    c = sc.camera
    c.location = loc
    c.data.lens = lens
    look(c, tgt)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)


# ---------- bones and export ----------
BONES = ['root', 'body', 'head', 'armL', 'armR', 'footL', 'footR']
def side(b, x): return b + ('R' if x > 0 else 'L')


def legs(p, s, z0, z1, rest):  # rubbery leg: the foot end moves fully, the hip end stays on the body
    k = sm(z0, z1, p.z)
    return [(side('foot', s), 1 - k), (rest, k)]


def rig(M, rule, extra=()):  # weights per vertex
    del BONES[7:]
    BONES.extend(e[0] for e in extra)
    n = M.n
    lo, hi = [V((9, 9, 9)) for _ in range(n)], [V((-9, -9, -9)) for _ in range(n)]
    for p, k in zip(M.v, M.p):
        for a in range(3): lo[k][a], hi[k][a] = min(lo[k][a], p[a]), max(hi[k][a], p[a])
    R = [M.tags[k] or rule((lo[k] + hi[k]) / 2, lo[k], hi[k]) for k in range(n)]
    out = []
    for p, k in zip(M.v, M.p):
        w = R[k](p) if callable(R[k]) else R[k]
        out.append([(BONES.index(w), 1.)] if isinstance(w, str) else [(BONES.index(b), x) for b, x in w if x > .001])
    return out


def pack(o, W, div, tris=None):
    """mesh -> compact arrays in game axes; tris = simplify to about that many triangles first"""
    import struct, base64
    if not o.vertex_groups:
        for b in BONES: o.vertex_groups.new(name=b)
        for i, w in enumerate(W):
            for b, x in w: o.vertex_groups[b].add([i], x, 'REPLACE')
    me0, m = o.data, None
    if tris and len(me0.polygons) > tris:
        m = o.modifiers.new('d', 'DECIMATE')
        m.ratio = tris / len(me0.polygons)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = o.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    cn, col, key, idx, pos, nor, cc, si, sw, gl = me.corner_normals, me.color_attributes['Col'].data, {}, [], bytearray(), bytearray(), bytearray(), bytearray(), bytearray(), bytearray()
    enc = lambda c: int(round(255 * clamp(1.055 * c ** (1 / 2.4) - .055 if c > .0031308 else c * 12.92)))
    for t in me.loop_triangles:
        mat = me.polygons[t.polygon_index].material_index
        for l in t.loops:
            vi, n = me.loops[l].vertex_index, cn[l].vector
            q = (vi, round(n.x * 14), round(n.y * 14), round(n.z * 14), mat == 2)
            if q not in key:
                key[q] = len(key)
                p = me.vertices[vi].co
                pos += struct.pack('<3h', *[max(-32767, min(32767, int(round(x / div * 6000)))) for x in (p.x, p.z, -p.y)])
                nor += struct.pack('<3b', *[int(round(x * 127)) for x in (n.x, n.z, -n.y)])
                cc += bytes(enc(max(0, x)) for x in col[vi].color[:3])
                g = sorted([(e.group, e.weight) for e in me.vertices[vi].groups], key=lambda e: -e[1])[:4] or [(1, 1.)]
                s = sum(w for _, w in g) or 1
                g = [(b, w / s) for b, w in g] + [(0, 0)] * (4 - len(g))
                si += bytes(b for b, _ in g)
                sw += bytes(int(round(w * 255)) for _, w in g)
                gl.append([0, 2, 1, 0, 3][mat])
            idx.append(key[q])
    ev.to_mesh_clear()
    if m: o.modifiers.remove(m)
    e = lambda b: base64.b64encode(bytes(b)).decode()
    big = len(key) > 65535
    return dict(pos=e(pos), nor=e(nor), col=e(cc), si=e(si), sw=e(sw), gl=e(gl), idx=e(b''.join(struct.pack('<I' if big else '<H', i) for i in idx)), big=big, tris=len(idx) // 3, verts=len(key))
