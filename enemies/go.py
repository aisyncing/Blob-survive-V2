# exec this inside Blender, then go(1), go(2) or go(3): builds one set and renders previews
import bpy
D = r"C:\Users\rishab.choksi\Desktop\BLOB GAME\Heroes\waves\.claude\worktrees\hit-reaction\enemies"
T = r"C:\Users\rishab.choksi\AppData\Local\Temp\menu"
G = {}


def go(n, views='abc'):
    g = {'__name__': 'en'}
    for f in ('kit.py', 'set%d.py' % n): exec(compile(open(D + '\\' + f, encoding='utf-8').read(), f, 'exec'), g)
    G.clear()
    G.update(g)
    sc = g['scene']('Set%d' % n)
    st = {}
    out = {}
    for k, (fn, x) in enumerate(zip(g['SET'], (-2.9, -1.0, 2.0))):
        m = fn()
        o = m.build(sc.collection, (x, 0, 0))
        st[m.name] = [len(m.f), [round(d, 2) for d in o.dimensions]]
        rule, size, piv = g['RIG'][k]
        extra = g.get('EXTRA', [(), (), ()])[k]
        W = g['rig'](m, rule, extra)
        div = (.38, .7, 1.2)[k] / size
        tier = ('small', 'mid', 'big')[k]
        out[tier] = dict(name=m.name, full=g['pack'](o, W, div), hi=g['pack'](o, W, div, (3600, 7000, 11000)[k]), low=g['pack'](o, W, div, (1100, 2000, 3200)[k]), piv={b: [p[0] / div, p[2] / div, -p[1] / div] for b, p in dict(piv, root=(0, 0, 0)).items()})
        out[tier]['extra'] = extra
        st[m.name] += [out[tier][q]['tris'] for q in ('hi', 'low')]
    for name, (fn, k, tris) in g.get('PARTS', {}).items():
        m, com, pts = fn()
        m.v = [v - com for v in m.v]
        o = m.build(sc.collection)
        div = (.38, .7, 1.2)[k] / g['RIG'][k][1]
        gm = lambda p: [p[0] / div, p[2] / div, -p[1] / div]
        out.setdefault('parts', {})[name] = dict(hi=g['pack'](o, g['rig'](m, lambda c, lo, hi: 'root'), div, tris), com=gm(com), pts=[gm(p - com) for p in pts])
        bpy.data.objects.remove(o)
    import json
    json.dump(out, open(D + '\\set%d.json' % n, 'w'), separators=(',', ':'))
    shots(n, views)
    return st


def shots(n, views='abc'):
    g, sc = G, bpy.data.scenes['Set%d' % n]
    g['stage'](sc, 'n' in views)
    s = 'n' if 'n' in views else ''
    if 'a' in views: g['shot'](sc, T + r'\e%da%s.png' % (n, s), (-1.3, -10.6, 3.2), (.25, 0, 1.45), 50)
    if 'b' in views:
        for k, (tx, h, dist) in enumerate(((-2.9, .5, 2.6), (-1.0, .95, 4.4), (2.0, 1.45, 7.2))):
            g['shot'](sc, T + r'\e%db%d.png' % (n, k), (tx - dist * .36, -dist * .93, h + dist * .22), (tx, 0, h), 50, (900, 900))
    if 'c' in views: g['shot'](sc, T + r'\e%dc.png' % n, (0, -10.5, 11.5), (0, 0, .5), 50)
