// Start screen: a live night chase behind the title. Plain script: defines one global, __MENU.
// The hero stays at (0, Z0) and runs along YAW (towards the bottom left of the screen). "track" is turned that way: in it +z is ahead of him,
// -z behind him, +x the camera side. Inside it "world" (ground, grass, trees, furries) slides back by the distance run. The ground is part of
// that group, so it cannot drift against the scenery; the furries really cover the distance, so their legs fit it. The 12 s script repeats
// but nothing jumps back: scenery is laid in strips and a strip that has sunk into the dark is moved to the front.
var __MENU = (() => {
  const M = { on: false, loop: 0, shots: 0, kills: 0 };
  const Z0 = 400, SPEED = 6.4, LOOP = 12, STRIP = 30, STRIPS = 5, YAW = -.74, FX = Math.sin(YAW), FZ = Math.cos(YAW), SX = -FX * SPEED, SZ = -FZ * SPEED;
  const wx = (x, z) => x * FZ + z * FX, wz = (x, z) => -x * FX + z * FZ; // track -> screen world (relative to the hero)
  // the pack, in track space: all of them behind him, the nearest snapping at his heels
  const SLOTS = [
    ["mid", .9, -3.5, 0], ["small", 1.5, -4.7, 1.7], ["mid", .4, -5.7, 3.1], ["big", -2.6, -5.1, .6], ["big", -1.2, -9.2, 2.2],
    ["small", -1.2, -3.1, 4.4], ["big", -5.4, -8.6, 5.2], ["mid", -3.9, -7.2, 1.1], ["small", -3.3, -3.9, 2.8], ["mid", .6, -8.6, 3.7], ["mid", -6.6, -6.2, .2], ["small", -.2, -7.2, 5.6], ["mid", -3.4, -11.5, 4.9]];
  // [seconds, what, slot]: look = turn to that furry, fire / kill = a shot at it, leap = it jumps at him, surge = it catches up beside him,
  // swipe = it claws at him and misses, front = face the way he runs again
  const SCRIPT = [[.7, "swipe", 5], [1.6, "surge", 0], [2.75, "look", 0], [3.2, "fire", 0], [3.34, "fire", 0], [3.48, "kill", 0], [4.1, "front"], [5, "swipe", 8],
    [6.4, "leap", 1], [6.4, "look", 1], [6.82, "fire", 1], [6.94, "kill", 1], [6.9, "surge", 2], [7.8, "look", 2], [8.2, "fire", 2], [8.34, "fire", 2], [8.48, "kill", 2], [9.15, "front"], [10.2, "swipe", 5]].sort((a, b) => a[0] - b[0]);
  let H, T, root, track, world, strips = [], foes = [], tracers = [], dist = 0, t = 0, next = 0, aim = 0, look = -1, v, v2, fog0 = null, fx, ui, sel = 0, view = "main", padY = 0, padHeld = new Set();
  const rnd = (a, b) => a + Math.random() * (b - a), $ = (q) => ui.querySelector(q), all = (q) => [...ui.querySelectorAll(q)];

  // ---------- scenery ----------
  function inst(parent, geo, mat, list, shadow) {
    if (!list.length) return; const m = new T.Inst(geo, mat, list.length), M4 = new T.M4(), q = new T.Quat(), up = new T.V3(0, 1, 0);
    list.forEach(([x, z, s, r], i) => { M4.compose(v.set(x, hill(x, z) - .03, z), q.setFromAxisAngle(up, r), v2.set(s, s, s)); m.setMatrixAt(i, M4); });
    m.castShadow = !!shadow; m.receiveShadow = true; parent.add(m);
  }
  function plant(parent, names, mat, spots, shadow) { const by = {}; for (const p of spots) (by[names[Math.random() * names.length | 0]] ||= []).push(p); for (const n in by) inst(parent, T.piece(n), mat, by[n], shadow); }
  // gentle rises beside the path (repeats every strip, flat where they run)
  const hill = (x, z) => { const a = z / STRIP * Math.PI * 2, k = Math.min(1, Math.max(0, (x < 0 ? -x - 5 : x - 11) / 7)); return k * k * (3 - 2 * k) * (.75 + .5 * Math.sin(a + x * .35) + .4 * Math.sin(a * 2 - x * .5)); };
  const many = (n, x0, x1, s0, s1) => Array.from({ length: n }, (_, i) => [rnd(x0, x1), (i + Math.random()) / n * STRIP, rnd(s0, s1), rnd(0, 6.28)]);
  // one tuft = a few bent blades, dark at the root and light at the tip
  function tuft() {
    const pos = [], col = [], nor = [], a = new T.Col("#33570f"), b = new T.Col("#9fc83a");
    for (let i = 0; i < 6; i++) { const t = i / 6 * 6.28 + rnd(-.4, .4), r = rnd(.02, .13), h = rnd(.24, .46), w = .034, bx = Math.cos(t) * r, bz = Math.sin(t) * r, px = -Math.sin(t) * w, pz = Math.cos(t) * w, lx = Math.cos(t) * rnd(.05, .17), lz = Math.sin(t) * rnd(.05, .17);
      const P = [[bx - px, 0, bz - pz, 0], [bx + px, 0, bz + pz, 0], [bx + lx * .4 + px * .7, h * .6, bz + lz * .4 + pz * .7, .55], [bx + lx * .4 - px * .7, h * .6, bz + lz * .4 - pz * .7, .55], [bx + lx, h, bz + lz, 1]];
      for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { const q = P[k]; pos.push(q[0], q[1], q[2]); nor.push(lx, 1, lz); col.push(a.r + (b.r - a.r) * q[3], a.g + (b.g - a.g) * q[3], a.b + (b.b - a.b) * q[3]); } }
    const g = new T.Geo(); g.setAttribute("position", new T.F32(pos, 3)); g.setAttribute("normal", new T.F32(nor, 3)); g.setAttribute("color", new T.F32(col, 3)); return g;
  }
  function build() {
    v = new T.V3(); v2 = new T.V3(); root = new T.Group(); root.position.set(0, 0, Z0); H.scene.add(root); track = new T.Group(); track.rotation.y = YAW; root.add(track); world = new T.Group(); track.add(world);
    const kinds = (k, w) => T.kind(k).filter((n) => !w || n.includes(w)), oak = kinds("tree", "oak"), pink = kinds("tree", "sakura"), spruce = kinds("spruce");
    const tree = T.wind(3.2, .11, .07), stiff = T.wind(3.2, .07, .04), shrub = T.wind(1, .04, .035), grass = T.wind(.5, .11, .06), rock = T.toon("#ffffff", { vertexColors: true });
    // ground: painted grass (each strip carries its own piece)
    const c = document.createElement("canvas"); c.width = c.height = 512; const p = c.getContext("2d"); p.fillStyle = "#86ad2f"; p.fillRect(0, 0, 512, 512);
    const wrap = (x, y, r, f) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) if (x + dx > -r && x + dx < 512 + r && y + dy > -r && y + dy < 512 + r) f(x + dx, y + dy); };
    for (let i = 0; i < 26; i++) { const r = rnd(40, 110), d = i % 2; wrap(rnd(0, 512), rnd(0, 512), r, (x, y) => { const g = p.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, d ? "rgba(70,110,24,.5)" : "rgba(176,205,74,.45)"); g.addColorStop(1, "rgba(0,0,0,0)"); p.fillStyle = g; p.fillRect(x - r, y - r, r * 2, r * 2); }); }
    p.lineWidth = 4; p.lineCap = "round"; for (let i = 0; i < 260; i++) { p.strokeStyle = i % 3 ? "rgba(64,104,26,.75)" : "rgba(200,222,104,.7)"; const a = rnd(-5, 5), l = rnd(9, 20); wrap(rnd(0, 512), rnd(0, 512), 22, (x, y) => { p.beginPath(); p.moveTo(x, y); p.lineTo(x + a, y - l); p.stroke(); }); }
    const tex = new T.Tex(c); tex.colorSpace = T.SRGB; tex.wrapS = tex.wrapT = T.Rep; tex.repeat.set(1, 1); tex.anisotropy = 8;

    const soil = T.toon("#ffffff", { map: tex }), blades = T.wind(.45, .13, .03), tufts = [tuft(), tuft(), tuft()], tint = new T.Col(); blades.side = 2;
    const land = new T.Plane(120, STRIP, 60, 15); land.rotateX(-Math.PI / 2); land.translate(0, 0, STRIP / 2); { const p = land.attributes.position, uv = land.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, hill(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 10, -p.getZ(i) / 10); } land.computeVertexNormals(); }
    for (let i = 0; i < STRIPS; i++) {
      const g = new T.Group(); g.position.z = (i - STRIPS + 2) * STRIP; world.add(g); strips.push(g);
      const floor = new T.Mesh(land, soil); floor.receiveShadow = true; g.add(floor);
      tufts.forEach((geo) => { const n = 1500, m = new T.Inst(geo, blades, n), M4 = new T.M4(), q = new T.Quat(), up = new T.V3(0, 1, 0); for (let k = 0; k < n; k++) { const far = k % 4 === 0, x = far ? rnd(-24, -8) : rnd(-9, 6.5), z = rnd(0, STRIP), s = rnd(.75, 1.45) * (far ? 1.5 : 1) * (x > -1.2 && x < 2.6 ? .58 : 1); M4.compose(v.set(x, hill(x, z) - .02, z), q.setFromAxisAngle(up, rnd(0, 6.28)), v2.set(s, s * rnd(.8, 1.25), s)); m.setMatrixAt(k, M4); const l = rnd(.7, 1.15); m.setColorAt(k, tint.setRGB(l * rnd(.85, 1.15), l, l * .85)); } m.receiveShadow = true; g.add(m); });
      // tall things stay off the camera side (x > 0) except far out, where they only show in the distance
      plant(g, oak, tree, [...many(9, -27, -10.5, 1.7, 2.7), ...many(4, 14, 26, 1.6, 2.4)], false); plant(g, pink, tree, many(4, -19, -9.5, 1.5, 2.2), false);
      plant(g, kinds("shrub"), shrub, [...many(13, -10, -6.9, 1.2, 2.3), ...many(8, -17, -10, 1.6, 2.6), ...many(5, 10.5, 16, 1.3, 2.1), ...many(4, 3.7, 4.3, .55, .85)], false); plant(g, kinds("grass"), grass, [...many(16, -9, -4.8, 1.6, 2.9), ...many(7, -4.5, 2.6, .9, 1.5)], false);
      plant(g, kinds("rock"), rock, [...many(5, -11, -6.6, .9, 1.8), ...many(3, -5.5, 2.4, .25, .45)], false);
      const sun = []; for (const [x, z] of many(5, -8.6, -6.6, 1, 1)) for (let k = 0; k < 4; k++) sun.push([x + rnd(-.9, .9), z + rnd(-.9, .9), rnd(.9, 1.25), rnd(-.45, .45) - YAW]);
      if (T.sun) inst(g, T.sun[0], T.sun[1], sun, false);
    }
    // a wall of dark trees far behind, so strips sink away behind something
    const far = []; for (let i = 0; i < 46; i++) far.push([-69 + i * 3 + rnd(-1, 1), -60 + rnd(-4, 3), rnd(2.4, 4), rnd(0, 6)]); plant(root, spruce, stiff, far, false);
    const far2 = []; for (let i = 0; i < 26; i++) far2.push([-65 + i * 5 + rnd(-2, 2), -55 + rnd(-3, 2), rnd(2, 3), rnd(0, 6)]); plant(root, oak, stiff, far2, false);
    sky(); for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.Box(.05, .05, 1), new T.Basic({ color: "#ffe9a0", transparent: true, blending: 2, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; root.add(m); tracers.push({ m, a: new T.V3(), b: new T.V3(), k: 1 }); }
    for (const s of SLOTS) foes.push({ s, c: null, w: null, off: 0, leap: -1, gone: 0 });
    fx = { ...H.fx, dust: (x, z) => { for (let i = 0; i < 2; i++) H.fx.emit(x + rnd(-.1, .1), .1, z, SX * .6 + rnd(-.5, .5), rnd(.4, 1), SZ * .6 + rnd(-.5, .5), rnd(.35, .6), rnd(.08, .16), "#8f9a58", { grow: 1.6, op: .35 }); for (let i = 0; i < 4; i++) H.fx.chunk(x + rnd(-.15, .15), .1, z + rnd(-.15, .15), SX * .5 + rnd(-1, 1), rnd(1.6, 3.2), SZ * .5 + rnd(-1, 1), rnd(.02, .045), i % 2 ? "#7fae2c" : "#4c7a1a", .5); } };
  }
  function sky() {
    const n = 24, R = 170, ys = [-.15, 0, .12, .3, 1], cs = ["#1b2c52", "#22386c", "#172658", "#0d1538", "#070b22"], pos = [], col = [], idx = [], q = new T.Col(), flat = { fog: false, depthWrite: false, toneMapped: false };
    ys.forEach((y, j) => { q.set(cs[j]); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = y >= 1 ? 0 : Math.sqrt(1 - y * y); pos.push(Math.cos(a) * r * R, y * R * .9, Math.sin(a) * r * R); col.push(q.r, q.g, q.b); } });
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = new T.Geo(); g.setAttribute("position", new T.F32(pos, 3)); g.setAttribute("color", new T.F32(col, 3)); g.setIndex(idx);
    const dome = new T.Mesh(g, new T.Basic({ vertexColors: true, side: 2, ...flat })); dome.renderOrder = -50; dome.frustumCulled = false; root.add(dome);
    const disc = (r, o, x, y, z) => { const m = new T.Mesh(new T.Circle(r, 48), new T.Basic({ color: "#f3ecd0", transparent: o < 1, opacity: o, ...flat })); m.position.set(x, y, z); m.lookAt(.5, 1.7, Z0 + 7); m.renderOrder = -48; root.add(m); return m; };
    disc(11, 1, 8, 34, -118); disc(16.5, .13, 8, 34, -117.5); disc(22, .06, 8, 34, -117);
    const M4 = new T.M4(), qq = new T.Quat(), st = new T.Inst(new T.Circle(.22, 5), new T.Basic({ color: "#c9d6ff", ...flat }), 90);
    for (let i = 0; i < 90; i++) { const x = rnd(-105, 115), y = rnd(24, 92), near = Math.hypot(x - 8, y - 34) < 26; M4.compose(v.set(x, y, -125), qq, v2.setScalar(near ? 0 : rnd(.5, 1.5))); st.setMatrixAt(i, M4); } st.frustumCulled = false; st.renderOrder = -49; root.add(st);
  }

  // ---------- furries ----------
  function spawn(f, off) {
    if (f.w) f.w.dispose(); const c = H.critter({ tier: f.s[0], x: f.s[1], y: 0, warn: 0, rise: 0 });
    c.speed = SPEED * 1.15; c.heading = 0; f.swipe = 0; f.c = c; f.w = H.view(world, c); f.off = off; f.leap = f.surge = -1; f.gone = 0;
  }
  function moveFoes(dt) {
    for (const f of foes) {
      const [tier, x, z, ph] = f.s, c = f.c;
      if (c.state === "dead") { f.gone += dt; if (f.gone > 1.7) spawn(f, 24 + rnd(0, 4)); }
      else {
        f.off = Math.max(0, f.off - dt * Math.min(4.2, f.off * 1.1)); // late arrivals catch up out of the dark
        // each one keeps gaining and falling back a little, and weaves
        let lx = x + Math.sin(M.clock * 1.1 + ph) * .3, lz = z + Math.sin(M.clock * .83 + ph * 2) * .55, y = 0;
        if (f.leap >= 0) { f.leap += dt; const k = Math.min(1, f.leap / .75); lx += (2.55 - lx) * k; lz += (-1.35 - lz) * k; y = Math.sin(k * Math.PI * .8) * 1.15; }
        if (f.surge >= 0) { f.surge += dt; const k = Math.min(1, f.surge / 1.5), e = k * k * (3 - 2 * k); lx += (2.75 - lx) * e; lz += (-1.75 - lz) * e; }
        if (f.swipe > 0) { const was = f.swipe; f.swipe -= dt; const w = f.swipe > .4; c.state = f.swipe <= 0 ? "chase" : w ? "windup" : "recover"; c.actDur = w ? .4 : .4; c.t = w ? f.swipe - .4 : Math.max(0, f.swipe); lz += (z < -2.5 ? 1 : .6) * Math.sin(Math.min(1, (.8 - f.swipe) / .8) * Math.PI) * .9; }
        c.heading = Math.atan2(-lx, -(lz - f.off)) * .85; // always turned at him
        c.x = lx; c.y = dist + lz - f.off; c.__z = y; f.lx = lx; f.lz = lz - f.off;
      }
      f.w.update(dt, M.clock, Math.max(0, -z - 4)); f.w.mat.emissiveIntensity *= .16; // this scene is drawn brighter than a night in the game: soften the white hit flash
    }
  }

  // ---------- shooting ----------
  function shoot(f, kill) {
    const h = H.hero(), m = h.muzzleWorld(new T.V3(), 0), lx = f.lx, lz = f.lz, d = Math.hypot(lx, lz) || 1, dx = wx(lx, lz), dz = wz(lx, lz), ax = dx / d, az = dz / d, y = f.c.r * 1.1 + (f.c.__z || 0); M.shots++;
    h.fire(0); fx.flash(m.x, m.y, m.z, ax, az, 1.5); fx.sparks(m.x, m.z, ax, az, "#ffd88a", 3); fx.chunk(m.x - ax * .5, m.y, m.z - az * .5, -az * rnd(1, 2) + SX * .5, rnd(2, 3.4), ax * rnd(1, 2) + SZ * .5, .05, "#e0b24a", .5);
    const tr = tracers.find((q) => q.k >= 1) || tracers[0]; tr.k = 0; tr.a.set(m.x, m.y, m.z - Z0); tr.b.set(dx, y, dz);
    f.w.hit(lx / d, lz / d, 12); fx.sheet("impact", dx, y, Z0 + dz, kill ? 1.6 : .9, kill ? .35 : .22); H.sound(kill);
    if (!kill) return; M.kills++; f.c.alive = false; f.c.state = "dead"; f.w.kill(lx / d, lz / d, H.style(f.s[0]));
    for (let i = 0; i < 12; i++) fx.chunk(dx, y, Z0 + dz, ax * 2 + rnd(-3, 3) + SX * .5, rnd(2, 5.5), az * 2 + rnd(-3, 3) + SZ * .5, rnd(.06, .13), i % 2 ? "#8a4524" : "#5c2a14", .8);
  }
  function play(dt) {
    t += dt; if (t >= LOOP) { t -= LOOP; next = 0; M.loop++; }
    while (next < SCRIPT.length && SCRIPT[next][0] <= t) {
      const [, what, i] = SCRIPT[next++], f = foes[i];
      if (what === "front") look = -1; else if (f.c.state === "dead") continue; else if (what === "look") look = i; else if (what === "leap" || what === "surge") f[what] = 0; else if (what === "swipe") f.swipe = .8; else shoot(f, what === "kill");
    }
  }

  // ---------- every frame ----------
  function update(dt, rdt) {
    if (!M.on) return; M.clock = (M.clock || 0) + dt; dist += SPEED * dt; world.position.z = -dist;
    for (const g of strips) if (g.position.z + STRIP - dist < -82) g.position.z += STRIP * STRIPS;
    moveFoes(dt); play(dt);
    const f = look >= 0 && foes[look], want = f ? Math.atan2(wx(f.lx, f.lz), wz(f.lx, f.lz)) : YAW + .12 + Math.sin(M.clock * .8) * .07; aim += (want - aim) * (1 - Math.exp(-(f ? 15 : 9) * dt));
    const h = H.hero(); H.heroes.forEach((q) => { if (q !== h) q.setVisible(false); }); h.setVisible(true); face(h);
    h.fx = fx; h.legYaw = YAW; h.aimYaw = aim; h.update(dt, { x: 0, y: Z0, vx: -SX, vy: -SZ, speed: SPEED, aimYaw: aim, reload: -1 }, H.P); h.fx = H.fx;
    for (const q of tracers) { q.k += dt / .07; q.m.visible = q.k < 1; if (q.k < 1) { q.m.position.lerpVectors(q.a, q.b, .25 + .6 * q.k); q.m.lookAt(v.copy(q.b).add(root.position)); q.m.scale.z = q.a.distanceTo(q.b) * .45; } }
    pace += rdt; if (pace > .4) { pace = 0; $(".m-with").textContent = H.device() === "Controller" ? "Playing with a controller" : "Playing with keyboard and mouse"; }
  }
  let pace = 0, flash = null;
  // a set jaw and low brows while he runs (the game faces smile); in a run the normal face comes back
  // already at full speed when the scene (or a new hero) appears: no lurch from a standing start
  function running(h) { h.prevSpeed = SPEED; h.accSm = h.s = h.sv = 0; h.lag = { x: -SX, z: -SZ, vx: 0, vz: 0 }; }
  function face(h) {
    h.__serious = M.on; if (h.__firm) { if (h.key === "marshmallow") h.__firm.visible = true; return; } const k = h.key, m = h.__firm = new T.Group(), dark = new T.Basic({ color: k === "sprout" ? "#16351f" : "#3d0b1c" }), part = (x, y, z, sx, sy, r) => { const o = new T.Mesh(new T.Sphere(1, 12, 8), dark); o.position.set(x, y, z); o.scale.set(sx, sy, .014); o.rotation.z = r; m.add(o); };
    const [y, z] = k === "gumdrop" ? [.83, .602] : k === "sprout" ? [1.045, .474] : [.76, .59]; part(-.035, y, z, .055, .015, .22); part(.035, y, z, .055, .015, -.22);
    if (k === "marshmallow") for (const s of [-1, 1]) part(s * .27, 1.13, .585, .11, .026, s * .34);
    h.d.body.add(m);
  }
  // just before drawing: camera, lights and fog of this scene
  function cam() {
    if (!M.on) return; const c = H.camera, a = innerWidth / innerHeight, w = Math.max(0, Math.min(1, (a - .9) / .75)), sway = Math.sin(M.clock * .5) * .12, bob = Math.sin(M.clock * 8.1) * .012;
    const x = .5 * w; c.position.set(x + sway, 1.6 + bob, Z0 + 6.9 + (1 - w) * 2.6); c.lookAt(x - .75 * w + sway * .4, 1.95 + (1 - w) * .1, Z0 - 4); c.fov = 46; c.aspect = a; c.updateProjectionMatrix(); c.updateMatrixWorld();
    H.lightFollow(2, Z0 - 3); const f = H.scene.fog; f.near = 18; f.far = 92; f.color.set("#16244a"); H.renderer.toneMappingExposure = 1.5; H.torch().intensity *= .25;
    flash ||= H.scene.children.find((o) => o.isPointLight && o.color.getHexString() === "ffb050"); if (flash) flash.intensity = Math.min(flash.intensity, 22); // muzzle light
  }

  // ---------- title and menu ----------
  const CSS = `
#menu{--u:min(1.11vh,.625vw);position:fixed;inset:0;z-index:6;display:none;color:#fff;font-family:var(--deco);user-select:none}
body.mode-compare #menu{display:block}
body.mode-compare #top,body.mode-compare #panelBtn,body.mode-compare #bPlayNow,body.mode-compare #turntableNames,body.mode-compare #runLine,body.mode-compare #hint{display:none!important}
#panel{z-index:8}
#menu::before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(7,11,34,.8),rgba(7,11,34,.3) 34%,transparent 50%)}
#menu .logo{position:absolute;left:calc(var(--u)*4.5);top:calc(var(--u)*6);width:calc(var(--u)*54);overflow:visible;pointer-events:none}
#menu button{font-family:var(--display);font-weight:400;text-transform:none;letter-spacing:.04em;cursor:pointer}
#menu button:hover{transform:none}
#menu .list{position:absolute;left:0;top:calc(var(--u)*39);display:flex;flex-direction:column;align-items:flex-start}
#menu .mi{padding:calc(var(--u)*.35) calc(var(--u)*12) calc(var(--u)*.35) calc(var(--u)*8);font-size:calc(var(--u)*4.5);line-height:1.2;color:#fff;-webkit-text-stroke:calc(var(--u)*.85) var(--navy);paint-order:stroke fill;text-shadow:0 calc(var(--u)*.4) 0 var(--navy);white-space:nowrap;text-align:left}
#menu .mi::before{display:none}
#menu .mi.sel{font-size:calc(var(--u)*6);color:var(--yellow);background:linear-gradient(90deg,var(--fgpink) 55%,transparent)}
#menu .best{position:absolute;left:calc(var(--u)*8);bottom:calc(var(--u)*4.4);font-weight:700;font-size:calc(var(--u)*1.9);-webkit-text-stroke:calc(var(--u)*.5) var(--navy);paint-order:stroke fill} #menu .best b{font:400 calc(var(--u)*3.3) var(--display);color:var(--yellow);margin-left:calc(var(--u)*.8)}
#menu .gear{position:absolute;top:calc(var(--u)*2.6);right:calc(var(--u)*2.8);width:max(44px,calc(var(--u)*6));height:max(44px,calc(var(--u)*6));padding:0;display:grid;place-items:center;background:#f4ead2;border:3px solid var(--navy);border-radius:10px;box-shadow:0 4px 0 var(--navy)}
#menu .gear::before{display:none} #menu .gear svg{width:52%;height:52%} #menu .gear:hover{background:#fff} #menu.open .gear{background:var(--yellow)}
#menu .opt{display:none;position:absolute;top:calc(max(44px,var(--u)*6) + var(--u)*4.6);right:calc(var(--u)*2.8);width:min(340px,86vw);box-sizing:border-box;padding:20px 26px 18px} #menu.open .opt{display:block}
#menu .opt .fs-title{margin-bottom:24px} #menu .opt button{display:block;width:100%;margin:0 0 17px;padding:13px;font:700 16px var(--deco);letter-spacing:.07em;text-transform:uppercase;--b:var(--navy2)} #menu .opt button.sel{--b:var(--fgpink)}
#menu .m-with{margin:2px 0 0;font:700 15px var(--deco);color:var(--navy)}
#menu .heroes{position:absolute;left:calc(var(--u)*8);top:calc(var(--u)*42);display:none} #menu.heroes-on .heroes{display:block} #menu.heroes-on .list{display:none}
#menu .cards{display:flex;gap:calc(var(--u)*2)}
#menu .hc{width:calc(var(--u)*13.5);padding:0;font-size:calc(var(--u)*2.3);color:#fff;-webkit-text-stroke:calc(var(--u)*.55) var(--navy);paint-order:stroke fill} #menu .hc::before{display:none}
#menu .hc i{display:block;height:calc(var(--u)*13);margin-bottom:calc(var(--u)*1.3);box-sizing:border-box;border:4px solid #fff;border-radius:14px;box-shadow:0 0 0 3px var(--navy),0 6px 0 3px var(--navy);background:var(--navy2);overflow:hidden} #menu .hc img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
#menu .hc.sel{color:var(--yellow)} #menu .hc.sel i{background:var(--fgpink);border-color:var(--yellow)}
#menu .back{margin:calc(var(--u)*2.6) 0 0 calc(var(--u)*-8)}
#menu button:focus-visible{outline:none} #menu .gear:focus-visible{outline:3px solid var(--yellow);outline-offset:4px}
@media (max-aspect-ratio:1/1){#menu{--u:min(1.3vw,.72vh)} #menu::before{background:linear-gradient(0deg,rgba(7,11,34,.85),transparent 45%)} #menu .logo{left:50%;margin-left:calc(var(--u)*-27);top:calc(var(--u)*12)} #menu .list{top:auto;bottom:calc(var(--u)*12)} #menu .heroes{top:auto;bottom:calc(var(--u)*11)}}`;
  const LOGO = `<svg class="logo" viewBox="0 0 760 340" role="img" aria-label="Blob Shooter"><defs><linearGradient id="mlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient></defs><g transform="rotate(-4 380 180)" text-anchor="middle" stroke-linejoin="round" style="font-family:var(--display)"><g font-size="205"><text x="396" y="186" fill="#1a1636" stroke="#1a1636" stroke-width="46">BLOB</text><text x="380" y="172" fill="#1a1636" stroke="#1a1636" stroke-width="34">BLOB</text><text x="380" y="172" fill="#fff" stroke="#fff" stroke-width="14">BLOB</text><text x="380" y="172" fill="#f0308e">BLOB</text></g><g font-size="150"><text x="392" y="318" fill="#1a1636" stroke="#1a1636" stroke-width="42">SHOOTER</text><text x="380" y="306" fill="#1a1636" stroke="#1a1636" stroke-width="30">SHOOTER</text><text x="380" y="306" fill="url(#mlg)">SHOOTER</text></g></g></svg>`;
  const GEAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1a1636" fill-rule="evenodd" d="M10 1.6h4l.6 2.9 1.9.8 2.5-1.6 2.8 2.8-1.6 2.5.8 1.9 2.9.6v4l-2.9.6-.8 1.9 1.6 2.5-2.8 2.8-2.5-1.6-1.9.8-.6 2.9h-4l-.6-2.9-1.9-.8L5 22.8 2.2 20l1.6-2.5-.8-1.9-2.9-.6v-4l2.9-.6.8-1.9L2.2 6 5 3.2l2.5 1.6 1.9-.8zM12 8.6a3.9 3.9 0 100 7.8 3.9 3.9 0 000-7.8z"/></svg>`;
  function buildUI() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); ui = document.createElement("div"); ui.id = "menu";
    ui.innerHTML = LOGO + `<div class="list"><button class="mi" data-a="play">Play</button><button class="mi" data-a="heroes">Choose hero</button><button class="mi" data-a="practice">Practice range</button></div>
<div class="heroes"><div class="cards">${H.pics.map((p, i) => `<button class="hc" data-hero="${i}"><i><img src="${p.pic}" alt=""></i>${p.name}</button>`).join("")}</div><button class="mi back sel" data-a="back">Done</button></div>
<div class="best"></div><button class="gear" data-a="options" aria-label="Options" title="Options">${GEAR}</button>
<div class="opt fscard" role="dialog" aria-label="Options"><div class="fs-title">Options</div><button data-a="practice">Practice range</button><button data-a="pad">Controller</button><button data-a="tuning">Tuning</button><p class="m-with"></p></div>`;
    document.body.appendChild(ui);
    ui.addEventListener("pointerdown", (e) => { H.unlock(); if (view === "options" && !e.target.closest(".opt,.gear")) go("main"); });
    ui.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) b.dataset.hero ? hero(+b.dataset.hero) : act(b.dataset.a); });
    ui.addEventListener("pointerover", (e) => { const i = items().indexOf(e.target.closest("button")); if (i >= 0 && view !== "heroes") pick(i); });
    addEventListener("keydown", key, true);
  }
  const items = () => view === "options" ? all(".opt button") : view === "heroes" ? all(".hc") : all(".list .mi");
  function pick(i) { const b = items(); sel = (i + b.length) % b.length; b.forEach((x, k) => x.classList.toggle("sel", k === sel)); }
  function go(v) { view = v; ui.classList.toggle("open", v === "options"); ui.classList.toggle("heroes-on", v === "heroes"); pick(v === "heroes" ? H.selected() : 0); }
  function hero(i) { const n = H.heroes.length; i = (i + n) % n; if (i !== H.selected()) { H.choose(i); running(H.hero()); for (let k = 0; k < 12; k++) H.fx.emit(rnd(-.6, .6), rnd(.3, 1.6), Z0 + rnd(-.3, .6), rnd(-1.5, 1.5), rnd(.5, 2), rnd(-2, 0), rnd(.4, .7), rnd(.12, .24), "#fff2d0", { grow: 1.5, op: .6 }); } if (view === "heroes") pick(i); }
  function act(a) {
    if (a === "play" || a === "practice") H.start(a === "practice" ? "practice" : "run");
    else if (a === "heroes") go("heroes"); else if (a === "back") { go("main"); pick(1); }
    else if (a === "options") go(view === "options" ? "main" : "options");
    else if (a === "pad") { go("main"); H.openPad(); } else if (a === "tuning") { go("main"); H.openTuning(); }
  }
  function step(d, side) { if (view === "heroes") { hero(H.selected() + (side || d)); } else if (side) view === "main" && hero(H.selected() + side); else pick(sel + d); }
  const ok = () => view === "heroes" ? act("back") : items()[sel].click();
  const back = () => { if (view === "heroes") act("back"); else if (view === "options") go("main"); };
  function key(e) {
    if (!M.on || H.busy() || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("input,select,textarea,#panel")) return; const k = e.code;
    const f = { ArrowUp: () => step(-1), KeyW: () => step(-1), ArrowDown: () => step(1), KeyS: () => step(1), ArrowLeft: () => step(0, -1), KeyA: () => step(0, -1), ArrowRight: () => step(0, 1), KeyD: () => step(0, 1), Enter: ok, Space: ok, NumpadEnter: ok, Escape: back, Digit1: () => hero(0), Digit2: () => hero(1), Digit3: () => hero(2) }[k];
    if (k === "KeyC") return e.stopImmediatePropagation(); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); H.unlock(); if (!e.repeat || /Arrow|Key/.test(k)) f();
  }
  // controller: ev = the game's own list (prev / next / confirm / back), p = the live pad for up, down and Options
  function pad(ev, p) {
    const now = new Set(); (p && p.buttons || []).forEach((b, i) => { if (b && b.pressed) now.add(i); }); const hit = (i) => now.has(i) && !padHeld.has(i), y = p && p.left ? p.left.y : 0, dir = y > .6 ? 1 : y < -.6 ? -1 : 0;
    const d = hit(12) ? -1 : hit(13) ? 1 : dir && dir !== padY ? dir : 0; padY = Math.abs(y) < .35 ? 0 : dir || padY; const opt = hit(9); padHeld = now; if (H.busy()) return;
    if (d) step(d); else if (ev.includes("prev")) step(0, -1); else if (ev.includes("next")) step(0, 1); else if (opt) act("options"); else if (ev.includes("confirm")) ok(); else if (ev.includes("back")) back();
  }

  function show(on) {
    if (on && !root) { build(); buildUI(); }
    setTimeout(() => document.documentElement.classList.add("ready"), 60);
    if (!root || on === M.on) { if (on) night(); return; }
    M.on = on; root.visible = on; const c = H.camera, f = H.scene.fog;
    if (on) { fog0 = { near: f.near, far: f.far, fov: c.fov }; night(); t = 0; next = 0; look = -1; aim = YAW; H.heroes.forEach(running); for (const q of foes) spawn(q, 0); go("main"); const b = H.best(); $(".best").innerHTML = b > 0 ? `Best score<b>${b.toLocaleString("en-US")}</b>` : ""; }
    else { f.near = fog0.near; f.far = fog0.far; c.fov = fog0.fov; c.updateProjectionMatrix(); for (const h of H.heroes) { h.__serious = false; if (h.__firm) h.__firm.visible = false; } for (const q of foes) { q.w.dispose(); q.w = null; } for (const q of tracers) { q.k = 1; q.m.visible = false; } }
  }
  function night() { H.night(); }
  return Object.assign(M, { init(h) { H = h; T = h.T; }, show, update, cam, pad, dbg: () => ({ t, aim, dist, foes, strips, root }) });
})();
