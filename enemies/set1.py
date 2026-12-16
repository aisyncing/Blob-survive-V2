# Option 1, THE SPOILED: sweets that went bad. Small = a cracked mint, medium = a dropped ice cream, large = a forgotten birthday cake.
PUR, PURL, PURD = '#7a4fc4', '#a883ea', '#4b2a86'
CHOC, CHOCD, CREAM, CREAMD = '#5a2f1d', '#371a10', '#fff0d2', '#e2c08e'
RED, REDD, MOLD, MOLDL = '#e02a35', '#9c1522', '#2f9c92', '#7fe0cf'
WAF, WAFD, MAW = '#e2a04d', '#a8622a', '#3a0a18'
SPR = ['#ff5a4d', '#ffd23f', '#4fd0e0', '#fff3cf']


def mold(M, spots):  # little islands of fuzz
    random.seed(len(spots))
    for p, r, d in spots:
        B = aim(p, d)
        M.put(ball(r, 12, 7, (1, 1, .42)), MOLD, mtx=B)
        for k in range(5):
            a = k * 1.26 + r * 9
            M.put(ball(r * random.uniform(.28, .5), 8, 6), MOLDL if k % 2 else MOLD, mtx=Matrix.Translation(B @ V((cos(a) * r * .78, sin(a) * r * .78, r * .12))))


def mint():
    M = Mon('mint')
    R, C = .37, V((0, 0, .53))
    a0, b0 = srgb(CREAM), srgb(RED)

    def swirl(p, n):
        r = math.hypot(p.x, p.y) / R
        return mix(b0, a0, sm(-.12, .12, sin(math.atan2(p.x, -p.y) * 5 + r * 4.2)))

    def shell(top):
        bm = ball(R, 48, 26)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1 if top else 1), clear_outer=True)
        for v in bm.verts:  # jagged broken rim
            if abs(v.co.z) < 1e-4:
                a = math.atan2(v.co.x, -v.co.y)
                v.co.z += (.03 * (1 if int((a + 9) * 6.4) % 2 else -1) + .015 * sin(a * 9)) * (1 if abs(a) < 2.2 else .2)
        bm.normal_update()
        return mods(bm, ('SOLIDIFY', dict(thickness=.055, offset=-1)))
    H = Matrix.Translation(C + V((0, .2, 0)))
    up = H @ X(rot=(-27, 0, 0)) @ X((0, -.2, .03))
    lo = H @ X(rot=(10, 0, 0)) @ X((0, -.2, -.02))
    M.put(shell(True), swirl, 'gloss', up)
    M.put(shell(False), swirl, 'gloss', lo)
    M.put(ball(R * .8, 20, 12, (1, .9, .78)), MAW, mtx=Matrix.Translation(C + V((0, .05, .02))))
    M.put(ball(.17, 14, 8, (1, 1.35, .35)), '#d8394c', 'gloss', X((0, -.14, .42), (14, 0, 0)))
    for top, n in ((1, 7), (0, 6)):  # shards of sugar glass for teeth
        for i in range(n):
            a = (i - (n - 1) / 2) * (.36 if top else .4)
            L = (.15 if i % 2 == 0 else .1) * (1.15 if abs(a) < .6 else .85)
            m = (up if top else lo) @ aim(V((sin(a), -cos(a), 0)) * R * .93, V((0, 0, -1 if top else 1)) + V((sin(a), -cos(a), 0)) * .18)
            M.put(lathe([(.048, 0), (.04, L * .4), (0, L)], 5), grad(CREAMD, '#fff9ea', 0, L), 'gloss', m)
    for s in (-1, 1):
        glow_eye(M, up @ V((s * .155, -.265, .21)), (s * .35, -1, .25), .085, s, REDD)
        # twisted wrapper ends stand up like ears
        B = Matrix.Translation(C + V((s * .3, .05, .16))) @ Matrix.Rotation(s * rad(58), 4, 'Y') @ Matrix.Rotation(rad(s * 8), 4, 'Z')

        def pleat(p, a, t, s=s):
            k = sm(.12, 1, t)
            r = 1 + .2 * k * cos(a * 9)
            return V((p.x * r, p.y * r * .55, p.z + .05 * k * cos(a * 9) + .03 * k * sin(a * 2 + s)))
        wrap = mods(lathe([(.1, -.04), (.07, .04), (.045, .09), (.07, .14), (.15, .24), (.25, .37)], 36, pleat), ('SOLIDIFY', dict(thickness=.016)))
        M.put(wrap, lambda p, n: mix(srgb('#ffc83a'), srgb('#ff8f2a'), sm(.04, .3, p.z)) if int((math.atan2(p.y, p.x) + 4) * 4.5) % 2 else srgb('#fff3cf'), 'gloss', B)
        M.put(ball(.062, 12, 8, (1, .8, .5)), '#c4372f', mtx=B @ X((0, 0, .09)))
        # licorice legs
        M.put(tube([(s * .15, .03, .26), (s * .2, -.02, .17), (s * .19, 0, .07)], [.06, .05], 6, 8), '#2a1620', 'gloss')
        M.put(ball(.11, 16, 10, (1, 1.45, .7)), grad('#150a12', '#3d2230', -.05, .06), 'gloss', X((s * .2, -.05, .075)))
    mold(M, [(C + V((.24, .22, .2)), .07, (.6, .6, .55)), (C + V((-.12, .3, .22)), .05, (-.3, .8, .6)), (C + V((-.27, -.05, -.2)), .05, (-.9, -.2, -.6))])
    return M


CONE_T = X((.03, .08, 1.36), (14, 9, 0))


def waffle_cone(M):
    T, cone_r = CONE_T, lambda t: .47 * (1 - t * .95)
    M.put(lathe([(cone_r(i / 12) * .985, i / 12 * .98) for i in range(13)] + [(0, 1.0)], 40, lambda p, a, t: p + V((0, 0, .05 * (1 if int(a * 3.1) % 2 else -1) if t < .05 else 0))), grad('#c67f36', '#dd9745', 0, .9), 'matte', T)
    for k in range(9):
        for w in (-1, 1):
            q = [(cone_r(t) * 1.005 * sin(k / 9 * 2 * pi + w * t * 2.6), -cone_r(t) * 1.005 * cos(k / 9 * 2 * pi + w * t * 2.6), t * .98) for t in [j / 9 for j in range(10)]]
            M.put(tube(q, [.026, .022, .01], 18, 6), '#f0b765', 'matte', T)


def scoop():
    M = Mon('scoop')
    random.seed(4)

    def drip(p, a, t):
        w = .5 + .5 * sin(a * 5 + 1) * sin(a * 3 + .4)
        k = 1 + .22 * w * (1 - t) ** 2
        return V((p.x * k, p.y * k, p.z))
    M.put(mods(lathe([(0, 0), (.62, 0), (.72, .03), (.7, .085), (.55, .15), (.44, .3), (.4, .5), (.42, .68)], 44, drip), ('SUBSURF', dict(levels=1, render_levels=1))), grad(PURD, PUR, 0, .9), 'gloss')
    Z = 1.06
    cut = plate([(-.36, .06), (-.3, .2), (-.12, .15), (0, .19), (.13, .15), (.3, .21), (.36, .06), (.31, -.1), (.16, -.17), (0, -.19), (-.16, -.17), (-.31, -.1)], 1., 0)
    bmesh.ops.translate(cut, vec=(0, -.72, -.1), verts=cut.verts)

    def lump(p):
        n = p.normalized()
        return p * (1 + .05 * noise.noise(n * 2.6) + .025 * noise.noise(n * 6))
    sc = cut_out(warp(ball(.56, 44, 28), lump), cut)
    M.put(sc, lambda p, n: srgb(MAW) if p.length < .5 else mix(srgb(PUR), srgb(PURL), sm(-.3, .5, p.z)), 'gloss', X((0, 0, Z)))
    M.put(ball(.2, 16, 8, (1.1, 1, .4)), '#d23a5a', 'gloss', X((0, -.36, Z - .22), (10, 0, 0)))
    for i in range(15):  # the ragged skirt a scoop leaves
        a = i / 15 * 2 * pi
        if abs(sin(a)) < .5 and cos(a) > 0: continue
        r = .1 + .035 * sin(i * 2.3)
        M.put(ball(r, 12, 8, (1.15, 1, .85)), grad(PURD, PUR, -.1, .1), 'gloss', X((sin(a) * .5, -cos(a) * .5, Z - .33 + .02 * cos(i * 5))))
    for x, L in ((-.28, .13), (-.17, .2), (-.04, .12), (.08, .17), (.2, .22), (.3, .12)):  # melted drips are his upper teeth
        y = -.55 + x * x * 1.1
        M.put(tube([(x, y + .03, Z + .09), (x, y, Z - L * .3), (x, y, Z + .04 - L)], [.055, .035, .042], 7, 8), grad(PUR, PURL, Z - .2, Z), 'gloss')
    for x, L in ((-.22, .13), (-.08, .16), (.07, .12), (.21, .15)):  # wafer splinters below
        M.put(plate([(-.05, 0), (.05, 0), (.012, L), (-.01, L)], .035, .006), grad(WAFD, WAF, 0, .1), mtx=X((x, -.5 + x * x * 1.1, Z - .285), (-8, 0, x * 60)))
    for s in (-1, 1): glow_eye(M, (s * .2, -.5, Z + .2), (s * .3, -1, .25), .098, s, PURD, 28)

    # cone: a pointed waffle hat, tipped over, with a broken rim and crossing ridges
    M.tag = 'cone'
    waffle_cone(M)
    M.tag = None
    T = CONE_T
    for i in range(11):
        a = i / 11 * 2 * pi
        M.put(ball(.085 + .02 * sin(i * 4), 10, 7, (1.1, 1.1, .8)), PURL, 'gloss', T @ X((sin(a) * .46, -cos(a) * .46, -.01)))
    for s in (-1, 1):  # runny arms that end in broken wafer claws
        e, w = V((s * .78, -.2, .78)), V((s * .74, -.62, .88))
        M.put(tube([(s * .38, .02, .9), (s * .66, .0, .74), e, w], [.15, .12, .13, .16], 14, 12), grad(PURD, PURL, .55, 1.), 'gloss')
        for k in range(3):
            q = e.lerp(w, k * .33 - .3)
            M.put(tube([q + V((0, 0, -.08)), q + V((0, 0, -.2 - .07 * (k % 2)))], [.045, .035], 4, 7), PUR, 'gloss')
        M.put(ball(.17, 16, 10, (1, 1, .9)), grad(PUR, PURL, -.1, .12), 'gloss', X(w))
        for k in (-1, 0, 1):  # broken cone tips
            q = w + V((k * .115, -.1, .03 - .03 * abs(k)))
            M.put(tube([q, q + V((k * .05, -.17, .02)), q + V((k * .06, -.3, -.12))], [.07, .052, .006], 8, 8), grad(WAF, '#f6cf8c', w.z - .1, w.z + .06), 'matte')
    for i in range(40):
        a, b = random.uniform(0, 6.28), random.uniform(-.15, .8)
        d = V((cos(a) * cos(b), sin(a) * cos(b), sin(b)))
        if d.y < -.45 or b > .5: continue
        M.put(tube([(0, 0, -.035), (0, 0, .035)], [.014, .014], 2, 6), SPR[i % 4], 'gloss', aim(V((0, 0, Z)) + d * .565, d) @ Matrix.Rotation(i * 1.3, 4, 'Z') @ Matrix.Rotation(pi / 2, 4, 'X'))
    for a, z, L in ((-.6, .42, .2), (.25, .5, .26), (.9, .36, .16), (-1.3, .46, .22)):  # runs of melt down his front
        q = lambda h: V((sin(a), -cos(a), 0)) * (.44 + .24 * sm(.35, .05, h)) + V((0, 0, h))
        M.put(tube([q(z + .12), q(z - L * .4), q(z - L)], [.05, .04, .055], 7, 8), PURL, 'gloss')
    mold(M, [(V((.36, .28, Z + .2)), .1, (.7, .6, .4)), (V((-.5, .2, Z - .05)), .08, (-.9, .4, 0)), (V((.5, -.3, .1)), .08, (.5, -.3, 1))])
    return M


CANDLES = ((-.42, -.12, .46, -13), (-.16, .3, .56, -4), (.1, -.22, .4, 5), (.36, .22, .6, 12), (.5, -.2, .3, 20), (-.5, .3, .28, -22))


def candle(M, B, h, i):
    c = ['#c4152a', '#24161b', '#c4152a'][i % 3]
    M.put(lathe([(0, 0)] + [(.068, h * k / 10) for k in range(10)] + [(.055, h), (0, h)], 18), lambda p, n: srgb(c) if int((p.z * 9 + math.atan2(p.y, p.x) / pi) + 9) % 2 else srgb('#f2e4c8'), 'gloss', B)
    M.put(tube([(0, 0, h), (.01, 0, h + .06)], [.012, .01], 3, 5), '#2a1a14', mtx=B)


def cake():
    M = Mon('cake')
    random.seed(9)
    PUR, PURL, PURD = '#8f0d1b', '#dc1f30', '#1d070b'
    CHOC, CHOCD, CREAM, CREAMD = '#33232a', '#160d12', '#dcc8a4', '#9a7f58'
    WAF, WAFD, MAW = '#54353a', '#26151a', '#300409'
    SP, SPD = srgb(CHOC), srgb(CHOCD)

    def crumb(p, n): return mix(SPD, SP * 1.25, .35 + .5 * (noise.noise(p * 9) * .5 + .5))

    def layers(z0, z1): return lambda p, n: srgb(CREAM) if any(abs(p.z - (z0 + (z1 - z0) * t)) < .045 for t in (.36, .68)) else crumb(p, n)

    def tier(r, z0, z1, n=56):
        m = 14
        prof = [(0, z0), (r * .9, z0), (r * .98, z0 + .02), (r * 1.02, z0 + .07)] + [(r * (1.02 - .05 * k / m) + (.012 if k % 3 == 1 else 0), z0 + .07 + (z1 - z0 - .14) * k / m) for k in range(1, m)] + [(r * .97, z1 - .05), (r * .9, z1), (0, z1)]
        return lathe(prof, n, lambda p, a, t: p + V((p.x, p.y, 0)) * .012 * noise.noise(p * 4))
    # lower tier with a torn-out mouth
    mouth = [(-.78, .02), (-.7, .3), (-.46, .2), (-.3, .36), (-.08, .24), (.12, .37), (.32, .22), (.5, .34), (.72, .24), (.78, .02), (.6, -.24), (.4, -.16), (.2, -.3), (-.04, -.2), (-.26, -.32), (-.48, -.18), (-.66, -.26)]
    c1 = plate(mouth, 1.3, 0)
    bmesh.ops.translate(c1, vec=(0, -1.2, 1.0), verts=c1.verts)
    lay = layers(.42, 1.55)

    def inside(p, n):
        r = math.hypot(p.x, p.y)
        return mix(lay(p, n), srgb(MAW), 0 if r > .99 or p.z < .45 or p.z > 1.5 else sm(.98, .7, r) if False else 1 - sm(.7, .98, r))
    M.put(cut_out(tier(1.1, .42, 1.55), c1), inside)
    M.put(ball(.36, 18, 10, (1.15, 1.2, .33)), '#c9304a', 'gloss', X((.04, -.72, .8), (12, 0, 0)))
    M.put(tier(.82, 1.5, 2.36), layers(1.5, 2.36))

    # frosting: a thick cap on each tier whose edge runs down in drips
    def frost(r, z, n, seed, L, skip):
        def edge(a):
            k, j = .5 + .5 * sin(a * n + seed), .5 + .5 * sin(a * (n // 2 + 1) + seed * 2.1)
            return L * (.28 + .72 * k ** 2.2 * (.35 + .65 * j)) * (1 - skip(abs((a + pi) % (2 * pi) - pi)))
        prof = [(0, .09), (r * .6, .1), (r * .93, .085), (r * 1.04, .03), (r * 1.075, -.06)] + [(r * 1.08, -.06 - k / 7) for k in range(1, 7)] + [(r * 1.05, -1), (r * .98, -1), (r * .96, -.9)]

        def f(p, a, t):
            y = z + (p.z if p.z > -.06 else -.06 + (p.z + .06) / .94 * edge(a))
            b = 1 + (.02 * sin(a * n + seed) if p.z < 0 else 0)
            return V((p.x * b, p.y * b, y))
        return mods(lathe(prof, n * 14, f), ('SMOOTH', dict(factor=.4, iterations=2)))

    def fc(z): return grad(PUR, PURL, z - .35, z + .08)
    M.put(frost(1.1, 1.55, 8, 1.2, .4, lambda a: .62 * (1 - sm(.5, .95, a))), fc(1.55), 'gloss')
    M.put(frost(.82, 2.36, 7, .4, .42, lambda a: .5 * (1 - sm(.4, .8, a))), fc(2.36), 'gloss')

    def rosette(p, r, c0, c1, cherry=False):
        prof = [(0, 0), (r, 0), (r * 1.02, r * .25), (r * .78, r * .62), (r * .5, r * .95), (r * .2, r * 1.25), (0, r * 1.4)]
        M.put(lathe(prof, 32, lambda q, a, t: V((q.x * (1 + .13 * cos(a * 8 + t * 5)), q.y * (1 + .13 * cos(a * 8 + t * 5)), q.z))), grad(c0, c1, 0, r), 'gloss', X(p))
        if cherry:
            M.put(ball(r * .6, 18, 12), grad('#8d0f22', '#ee2b3c', -r * .4, r * .4), 'gloss', X((p[0], p[1], p[2] + r * 1.45)))
            M.put(tube([(p[0], p[1], p[2] + r * 1.9), (p[0] + .03, p[1], p[2] + r * 2.5), (p[0] + .12, p[1] + .04, p[2] + r * 3)], [.014, .01], 5, 5), '#3b5a1c')
    for i in range(11):
        a = (i + .5) / 11 * 2 * pi
        rosette((sin(a) * .97, -cos(a) * .97, 1.63), .135, '#c9ad7c', '#f3e6cb', i % 3 == 0 and cos(a) < .6)

    # teeth: candy corn, biggest at the corners
    def corn(p, L, r, d):
        M.put(lathe([(0, 0), (r, 0), (r * 1.04, L * .12), (r * .86, L * .32), (r * .7, L * .55), (r * .5, L * .7), (r * .25, L * .93), (0, L)], 10, lambda q, a, t: V((q.x, q.y * .72, q.z))),
              lambda q, n: srgb('#ffc21f') if q.z < L * .3 else srgb('#ff8420') if q.z < L * .66 else srgb('#fff6e0'), 'gloss', aim(p, d))
    for x, z, L in ((-.6, 1.27, .34), (-.4, 1.2, .2), (-.2, 1.31, .26), (.02, 1.24, .19), (.22, 1.3, .25), (.42, 1.22, .2), (.61, 1.27, .36)): corn((x, -1.02 + x * x * .42, z), L, .085 if L < .3 else .11, (x * -.1, -.14, -1))
    for x, z, L in ((-.5, .81, .22), (-.27, .7, .28), (-.03, .8, .18), (.2, .71, .27), (.46, .81, .24)): corn((x, -1.03 + x * x * .42, z), L, .085, (x * -.1, -.14, 1))
    for s in (-1, 1):
        glow_eye(M, (s * .34, -.79, 1.98), (s * .42, -1, .08), .15, s, PURD, 27)
    # crooked candles, still burning: they light him up at night
    for i, (x, y, h, t) in enumerate(CANDLES):
        B = X((x, y, 2.4), (t * .4, t, 0))
        M.tag = 'c%d' % i
        candle(M, B, h, i)
        M.tag = 'f%d' % i
        M.put(lathe([(0, 0), (.07, .04), (.09, .11), (.07, .2), (.028, .31), (0, .38)], 14), lambda p, n: mix(srgb('#fff3b0'), srgb('#ff7a12'), sm(.05, .32, p.z)), 'flame', X(B @ V((.01, 0, h + .02))))
    M.tag = None
    # arms: frosting shoulders, swiss-roll forearms whose spiral ends are the fists
    for s in (-1, 1):
        M.put(tube([(s * .85, .05, 1.5), (s * 1.28, .06, 1.62), (s * 1.52, -.06, 1.32)], [.25, .3, .22], 12, 14), grad(PURD, PURL, 1.2, 1.8), 'gloss')
        e, w = V((s * 1.56, .1, 1.28)), V((s * 1.5, -.62, .72))
        d = (w - e).normalized()
        B, L, R = aim(e, d), (w - e).length + .12, .4

        def spiral(p, n, L=L):
            r, a = math.hypot(p.x, p.y) / R, math.atan2(p.y, p.x) / (2 * pi)
            return srgb(CREAM) if (p.z > L - .02 or p.z < .02) and ((r * 2.6 - a) % 1) < .34 else crumb(p, n)
        rows = [(0, 0)] + [(R * k / 12, 0) for k in range(1, 12)] + [(R, .04)] + [(R * (1.02 if k % 2 else 1), L * k / 8) for k in range(1, 8)] + [(R, L - .04)] + [(R * k / 16, L) for k in range(15, 0, -1)] + [(0, L)]
        M.put(lathe(rows, 64), spiral, 'matte', B)
        M.put(lathe([(R * .98, L * .3), (R * 1.1, L * .34), (R * 1.12, L * .48), (R * .98, L * .54)], 40, lambda p, a, t: p + V((0, 0, .05 * sin(a * 6) + .03 * sin(a * 4 + 1)))), PURL, 'gloss', B)
        for k in range(3): M.put(ball(.1, 14, 9), grad('#8d0f22', '#ee2b3c', -.07, .07), 'gloss', Matrix.Translation(B @ V(((k - 1) * .2, -.2 + .05 * abs(k - 1), L + .02))))  # cherry knuckles
        for k, (z, r) in enumerate(((.0, .46), (.17, .41), (.33, .37))):  # legs: stacked biscuits
            M.put(lathe(round_profile([(0, z), (r, z), (r, z + .15), (0, z + .15)], .05, 3), 36, lambda p, a, t: V((p.x * (1 + .03 * cos(a * 12)), p.y * (1 + .03 * cos(a * 12)), p.z))), grad(WAFD, WAF, z, z + .12) if k != 1 else CREAM, 'matte', X((s * .5 + .02 * k, -.02 - .02 * k, 0)))
    for i in range(16):
        a, z = random.uniform(.6, 5.7), random.uniform(.55, .9)
        M.put(tube([(0, 0, -.06), (0, 0, .06)], [.024, .024], 2, 6), SPR[i % 4], 'gloss', aim((sin(a) * 1.13, -cos(a) * 1.13, z), (sin(a), -cos(a), 0)) @ Matrix.Rotation(i * 1.7, 4, 'Z') @ Matrix.Rotation(pi / 2, 4, 'X'))
    mold(M, [(V((-.98, -.5, 1.32)), .17, (-.9, -.45, .1)), (V((.98, .55, .9)), .2, (.9, .5, 0)), (V((-.3, .85, 1.95)), .18, (-.3, .9, 0)), (V((.2, 1.1, .8)), .2, (.2, 1, 0)), (V((.74, -.35, 1.75)), .12, (.9, -.4, .1))])
    return M


SET = [mint, scoop, cake]


def b_mint(c, lo, hi): return side('foot', c.x) if hi.z < .36 and c.z < .24 else 'head'


def b_scoop(c, lo, hi):
    if abs(c.x) > .52 and c.z > .6 and c.y < .1: return side('arm', c.x)
    if c.z > .8: return 'head'
    return lambda p: [('skirt', 1 - sm(.04, .6, p.z)), ('body', sm(.04, .6, p.z))]


def b_cake(c, lo, hi):
    if abs(c.x) > 1.08 and c.z > .45 and lo.x * hi.x > 0 and hi.x - lo.x < 1.4 and not (.5 < c.z < .95 and hi.z - lo.z < .2 and hi.x - lo.x < .2): return side('arm', c.x)
    if hi.z < .56 and c.z < .5: return side('foot', c.x)
    return 'head' if c.z > 1.72 else 'body'


RIG = [(b_mint, .9, dict(body=(0, 0, .3), head=(0, 0, .28), armL=(-.3, 0, .5), armR=(.3, 0, .5), footL=(-.2, 0, .12), footR=(.2, 0, .12))),
       (b_scoop, .95, dict(skirt=(0, 0, .02), cone=tuple(CONE_T @ V((0, 0, .02))), body=(0, 0, .3), head=(0, 0, .78), armL=(-.38, .02, .88), armR=(.38, .02, .88), footL=(-.2, 0, .1), footR=(.2, 0, .1))),
       (b_cake, .9, dict(**{'c%d' % i: (c[0], c[1], 2.4) for i, c in enumerate(CANDLES)}, **{'f%d' % i: tuple(X((c[0], c[1], 2.4), (c[3] * .4, c[3], 0)) @ V((.01, 0, c[2] + .02))) for i, c in enumerate(CANDLES)}, body=(0, 0, .6), head=(0, 0, 1.55), armL=(-.95, .05, 1.55), armR=(.95, .05, 1.55), footL=(-.5, 0, .3), footR=(.5, 0, .3)))]

# extra bones per enemy: (name, parent). Order = bone number, starting at 7
EXTRA = [[], [('skirt', 'root'), ('cone', 'head')], [('c%d' % i, 'head') for i in range(6)] + [('f%d' % i, 'c%d' % i) for i in range(6)]]


def part_cone():  # loose pieces that fly off: built around their centre of mass
    M = Mon('cone')
    waffle_cone(M)
    return M, CONE_T @ V((0, 0, .3)), [CONE_T @ V((0, 0, 1.))] + [CONE_T @ V((sin(a) * .49, -cos(a) * .49, 0)) for a in [k / 8 * 2 * pi for k in range(8)]]


def part_candle():
    M = Mon('candle')
    candle(M, X((0, 0, 0)), .46, 0)
    return M, V((0, 0, .23)), [V((x * .07, y * .07, z)) for z in (0, .5) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))]


PARTS = dict(cone=(part_cone, 1, 900), candle=(part_candle, 2, 160))
