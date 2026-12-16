// The Spoiled: everything that moves by physics. Defines one global, __SPOILED.
// - pose(): the scoop glides like melting ice cream (no steps), its cone, head and skirt hang on springs; the cake's candles are sprung rods and the
//   flames lag behind them in the wind
// - trail: a short melted ribbon that stays on the ground behind each scoop
// - goo(parent): flying blobs (gravity, drag, stretch along their path) that splat on the ground or on walls, spread, slide down and melt
// - loose pieces (cone, candles): small rigid bodies with bounce, friction and spin
// - candle light: glow sprites on every flame and two shared point lights, so the light count (and so the shaders) never changes
var __SPOILED = (() => {
  const P = {}, G = 15, MAXG = 260, MAXS = 130, MAXB = 28, N = 15, GAP = .115; // N * GAP = trail length, about 1.7
  const PUR = ["#7a4fc4", "#a883ea", "#5f39a8", "#8f66d8"], RED = ["#c01828", "#8f0d1b", "#dc1f30"];
  let H, T, goos = new Map(), cakes = new Set(), lights = [], mats = {}, parts = {}, halo, clock = 0, tmp, tmp2, q1, q2, m1, col;
  const rnd = (a, b) => a + Math.random() * (b - a), cl = (x, a, b) => Math.max(a, Math.min(b, x)), any = (a) => a[Math.random() * a.length | 0];
  const spring = (o, k, v, stiff, damp, dt, to = 0) => { const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { o[v] += (stiff * (to - o[k]) - damp * o[v]) * h; o[k] += o[v] * h; } };
  P.night = () => H ? H.night() : 0;
  P.exposure = () => H.exposure();

  // ---------- goo ----------
  function shapes() {
    const ball = new T.Sphere(1, 9, 7); ball.setAttribute("aGl", new T.F32(new Array(ball.attributes.position.count).fill(2), 1));
    const splat = (seed) => { // an irregular flat dome with fingers, radius about 1, height 1
      const n = 22, pos = [0, 1, 0], idx = [], R = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283; R.push(.82 + .1 * Math.sin(a * 2 + seed) + .1 * Math.sin(a * 3 + seed * 2.3) + .07 * Math.sin(a * 5 + seed * 4.1)); }
      for (const [k, y] of [[.55, .92], [.88, .55], [1, 0]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = k < 1 ? R[i] * k * (k < .6 ? .95 : 1) : R[i]; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + j, 1 + i); for (let q = 0; q < 2; q++) { const a = 1 + q * n + i, b = 1 + q * n + j; idx.push(a, b, b + n, a, b + n, a + n); } }
      const g = new T.Geo(); g.setAttribute("position", new T.F32(pos, 3)); g.setIndex(idx); const nor = []; for (let i = 0; i < pos.length; i += 3) { const r = Math.hypot(pos[i], pos[i + 2]); tmp.set(pos[i] * r * .55, .8, pos[i + 2] * r * .55).normalize(); nor.push(tmp.x, tmp.y, tmp.z); }
      g.setAttribute("normal", new T.F32(nor, 3)); g.setAttribute("aGl", new T.F32(new Array(pos.length / 3).fill(2), 1)); return g;
    };
    return { ball, splats: [splat(0), splat(1.7), splat(3.9)] };
  }
  function goo(parent) {
    let g = goos.get(parent); if (g) return g; mats.goo ||= H.mat(T.toon("#ffffff")); mats.geo ||= shapes();
    const inst = (geo, n) => { const m = new T.Inst(geo, mats.goo, n); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, col.set("#fff")); m.count = 0; parent.add(m); return m; };
    g = { parent, drops: [], splats: [], bodies: [], ball: inst(mats.geo.ball, MAXG), flat: mats.geo.splats.map((s) => inst(s, MAXS)), k: 0 }; g.ball.castShadow = true; goos.set(parent, g); return g;
  }
  P.drop = (g, x, y, z, vx, vy, vz, r, c) => { if (g.drops.length < MAXG) g.drops.push({ x, y, z, vx, vy, vz, r, c }); };
  // n = wall normal [x, z] or null for the ground; dir / st = stretch along the way the blob was flying
  P.splat = (g, x, y, z, r, c, life, dir = rnd(0, 6.28), st = 1, n = null, speed = 14) => { if (g.splats.length >= MAXS * 3 - 6) g.splats.splice(0, 8); g.splats.push({ x, y, z, r, c, life, dir, st, n, t: 0, speed, v: g.k++ % 3, lift: .012 + (g.k % 17) * .0011, h: rnd(.8, 1.2), sx: 0 }); };
  function stepGoo(g, dt) {
    const boxes = H.boxes(g.parent);
    for (let i = g.drops.length - 1; i >= 0; i--) {
      const d = g.drops[i], drag = Math.exp(-dt * .045 / d.r); d.vy -= G * dt; d.vx *= drag; d.vz *= drag; const ox = d.x, oz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; let hit = false;
      for (const b of boxes) {
        const dx = d.x - b.x, dz = d.z - b.y; if (Math.abs(dx) > b.hw || Math.abs(dz) > b.hh) continue; const top = b.crate ? 1 : b.hw > 5 || b.hh > 5 ? 1.8 : 1.3; if (d.y > top) continue;
        if (d.y - d.vy * dt >= top - .05) { P.splat(g, d.x, top, d.z, d.r * 2.1, d.c, rnd(2, 3.2)); hit = true; break; } // landed on top
        const fx = (b.hw - Math.abs(ox - b.x)), fz = (b.hh - Math.abs(oz - b.y)), n = fx < fz ? [Math.sign(ox - b.x) || 1, 0] : [0, Math.sign(oz - b.y) || 1]; // stuck to a side: it will slide down
        P.splat(g, n[0] ? b.x + n[0] * b.hw : d.x, d.y, n[1] ? b.y + n[1] * b.hh : d.z, d.r * 2, d.c, rnd(2, 3.2), 0, 1, n); hit = true; break;
      }
      if (!hit && d.y <= d.r * .4) {
        const vh = Math.hypot(d.vx, d.vz), v = Math.hypot(vh, d.vy); P.splat(g, d.x, 0, d.z, d.r * (1.55 + .11 * Math.min(8, v)), d.c, rnd(1.6, 2.6) + d.r * 8, Math.atan2(d.vx, d.vz), 1 + Math.min(.95, vh * .11)); hit = true;
        if (d.r > .075 && v > 4.5) for (let k = 0; k < 2; k++) { const a = rnd(0, 6.28); P.drop(g, d.x, .06, d.z, d.vx * .3 + Math.cos(a) * 1.3, rnd(1.4, 2.8), d.vz * .3 + Math.sin(a) * 1.3, d.r * rnd(.3, .45), d.c); } // the crown of a splash
      }
      if (hit) g.drops.splice(i, 1);
    }
    g.ball.count = g.drops.length; g.drops.forEach((d, i) => { const v = Math.hypot(d.vx, d.vy, d.vz), s = 1 + Math.min(1.5, v * .1), w = 1 / Math.sqrt(s); q1.setFromUnitVectors(tmp.set(0, 0, 1), tmp2.set(d.vx / v, d.vy / v, d.vz / v)); m1.compose(tmp.set(d.x, d.y, d.z), q1, tmp2.set(d.r * w, d.r * w, d.r * s)); g.ball.setMatrixAt(i, m1); g.ball.setColorAt(i, col.set(d.c)); });
    if (g.drops.length) g.ball.instanceMatrix.needsUpdate = g.ball.instanceColor.needsUpdate = true;
    const c = [0, 0, 0];
    for (let i = g.splats.length - 1; i >= 0; i--) {
      const s = g.splats[i]; s.t += dt; if (s.t >= s.life) { g.splats.splice(i, 1); continue; }
      const grow = 1 - Math.exp(-s.t * s.speed), wob = 1 + .16 * Math.exp(-s.t * 9) * Math.sin(s.t * 34), melt = cl((s.life - s.t) / (s.life * .45), 0, 1), k = s.r * grow * wob * Math.pow(melt, .6), hgt = Math.min(.12, s.r * .42) * s.h * (.45 + 1.5 * Math.exp(-s.t * 7)) * melt;
      if (s.n) { // on a wall: creeps down, longer as it goes
        s.y -= dt * (.22 + s.r * .5) * Math.min(1, s.t * 1.5); if (s.y < .05) { s.life = Math.min(s.life, s.t + .4); s.y = .05; }
        q1.setFromUnitVectors(tmp.set(0, 1, 0), tmp2.set(s.n[0], 0, s.n[1])); const up = 1 + Math.min(.9, s.t * .5); m1.compose(tmp.set(s.x, s.y, s.z), q1, s.n[0] ? tmp2.set(k * up, hgt, k) : tmp2.set(k, hgt, k * up));
      } else { q1.setFromAxisAngle(tmp.set(0, 1, 0), s.dir); m1.compose(tmp.set(s.x, s.y + s.lift, s.z), q1, tmp2.set(k / Math.sqrt(s.st), hgt, k * s.st)); }
      const f = g.flat[s.v]; if (c[s.v] < MAXS) { f.setMatrixAt(c[s.v], m1); f.setColorAt(c[s.v]++, col.set(s.c)); }
    }
    g.flat.forEach((f, i) => { f.count = c[i]; if (c[i]) f.instanceMatrix.needsUpdate = f.instanceColor.needsUpdate = true; });
    for (let i = g.bodies.length - 1; i >= 0; i--) { const b = g.bodies[i]; stepBody(b, dt, g); if (b.t > b.life) { g.parent.remove(b.mesh); g.bodies.splice(i, 1); } }
  }

  // ---------- loose pieces ----------
  function part(name) { return parts[name] ||= (() => { const D = H.data.parts[name], a = D.pts.map((p) => new T.V3(...p)); let R = 0; for (const p of a) R = Math.max(R, p.length()); mats.part ||= H.mat(T.toon("#ffffff", { vertexColors: true })); return { geo: H.partGeo(D.hi), pts: a, R, com: new T.V3(...D.com) }; })(); }
  P.loose = (g, name, pos, quat, scale, v, w, life = 3.6) => {
    const p = part(name); if (g.bodies.length >= MAXB) { const o = g.bodies.shift(); g.parent.remove(o.mesh); }
    const mesh = new T.Mesh(p.geo, mats.part); mesh.castShadow = true; mesh.position.copy(pos); mesh.quaternion.copy(quat); mesh.scale.setScalar(scale); g.parent.add(mesh);
    g.bodies.push({ mesh, p, s: scale, v: new T.V3(...v), w: new T.V3(...w), t: 0, life, smoke: name === "candle" ? .6 : 0, iI: 1 / (.32 * (p.R * scale) ** 2) });
  };
  const rv = () => parts.v ||= [new T.V3(), new T.V3(), new T.V3(), new T.V3()];
  function stepBody(b, dt, g) {
    b.t += dt; const m = b.mesh, n = Math.max(1, Math.ceil(dt / .006)), h = dt / n, [r, u, t, x] = rv();
    for (let k = 0; k < n; k++) {
      b.v.y -= G * h; b.w.multiplyScalar(Math.exp(-h * .5)); m.position.addScaledVector(b.v, h); const a = b.w.length(); if (a > 1e-4) { q1.setFromAxisAngle(x.copy(b.w).multiplyScalar(1 / a), a * h); m.quaternion.premultiply(q1); }
      let low = 0;
      for (const pt of b.p.pts) { // each corner that touches the ground gets a push and some friction
        r.copy(pt).multiplyScalar(b.s).applyQuaternion(m.quaternion); const y = m.position.y + r.y; if (y >= 0) continue; low = Math.min(low, y);
        u.copy(b.w).cross(r).add(b.v); if (u.y >= 0) continue; const e = u.y < -1.2 ? .38 : 0, jn = -(1 + e) * u.y / (1 + b.iI * (r.x * r.x + r.z * r.z)); b.v.y += jn; b.w.add(t.copy(r).cross(x.set(0, jn * b.iI, 0)));
        const ts = Math.hypot(u.x, u.z); if (ts > 1e-4) { const rr = r.lengthSq(), jt = Math.min(.5 * jn, ts / (1 + b.iI * rr) * .9) / ts; x.set(-u.x * jt, 0, -u.z * jt); b.v.add(x); b.w.add(t.copy(r).cross(x.multiplyScalar(b.iI))); }
      }
      if (low < 0) { m.position.y -= low * .6; b.w.multiplyScalar(1 - h * 3); }
    }
    if (b.smoke > 0 && (b.smoke -= dt, Math.random() < dt * 26)) { const q = tmp.set(0, b.p.R * 1.05, 0).multiplyScalar(b.s).applyQuaternion(m.quaternion).add(m.position); g.parent.localToWorld(q); H.fx.emit(q.x, q.y, q.z, rnd(-.2, .2), rnd(.6, 1.1), rnd(-.2, .2), rnd(.5, .9), .06, "#9a9098", { grow: 2.4, g: -.4, op: .4 }); }
    const end = cl((b.life - b.t) / .5, 0, 1); m.scale.setScalar(Math.max(.001, b.s * end));
  }

  // ---------- the scoop's melted trail ----------
  function makeTrail(v) {
    const rows = N + 2, g = new T.Geo(), idx = []; for (const [n, k] of [["position", 3], ["normal", 3], ["color", 3]]) g.setAttribute(n, new T.F32(new Array(rows * 5 * k).fill(0), k)); g.setAttribute("aGl", new T.F32(new Array(rows * 5).fill(2), 1));
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; idx.push(a, a + 1, a + 6, a, a + 6, a + 5); } g.setIndex(idx);
    mats.trail ||= (() => { const m = H.mat(T.toon("#ffffff", { vertexColors: true })); m.side = 2; return m; })(); const m = new T.Mesh(g, mats.trail); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; v.scene.add(m);
    return { m, p: [], d: 0, drip: rnd(.3, .6), lift: rnd(.014, .026) };
  }
  const C0 = [], SIDE = [-1, -.62, 0, .62, 1], HUMP = [0, .75, 1, .75, 0];
  function trail(v, c, dt) {
    const t = v.trail ||= makeTrail(v), r = c.r, alive = c.state !== "dead", x = c.x, z = c.y, wet = (c.__z || 0) < -.03 || H.lake(v.scene, x, z); if (!C0.length) for (const k of ["#5a35a0", "#7b50c8", "#9a74e0"]) { const q = new T.Col(k); C0.push([q.r, q.g, q.b]); }
    for (const q of t.p) q.t += dt * (alive ? 1 : 1.7); const top = t.p[0], d = top ? Math.hypot(x - top.x, z - top.z) : 9;
    if (d > 2.2) t.p.length = 0; // jumped somewhere else
    if (alive && !wet && d > GAP) { t.p.unshift({ x, z, t: 0, l: rnd(.66, 1.12), w: rnd(.66, 1.12) }); if (t.p.length > N) t.p.pop(); if (d < 1 && (t.drip -= d) < 0) { t.drip = rnd(.35, .8); const g = goo(v.scene), s = rnd(0, 1) < .5 ? -1 : 1, a = c.heading; P.splat(g, x + Math.cos(a) * s * r * rnd(.6, .95), 0, z - Math.sin(a) * s * r * rnd(.6, .95), rnd(.05, .11), any(PUR), rnd(.8, 1.3), 0, 1, null, 8); } }
    while (t.p.length && t.p[t.p.length - 1].t > 1.5) t.p.pop(); t.m.visible = t.p.length > 1 && v.group.visible !== null; if (!t.m.visible) return;
    const P_ = t.m.geometry.attributes, pos = P_.position.array, nor = P_.normal.array, co = P_.color.array, L = t.p, rows = N + 2;
    for (let j = 0; j < rows; j++) {
      const i = Math.min(L.length - 1, j - 1), q = j === 0 && alive && !wet ? { x, z, t: 0, l: 1, w: 1 } : L[Math.max(0, i)], a = L[Math.max(0, Math.min(L.length - 1, i - 1))], b = L[Math.min(L.length - 1, Math.max(0, i) + 1)]; let dx = (i <= 0 ? x : a.x) - b.x, dz = (i <= 0 ? z : a.z) - b.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const s = Math.min(1, Math.max(0, j) / (L.length)), end = j > L.length ? 0 : 1, fade = cl((1.5 - q.t) / .9, 0, 1), w = r * .92 * Math.pow(Math.max(0, 1 - s * s * s), .6) * (1 - .22 * s) * fade * end, h = (.036 * (1 - s * .6) * fade + .004) * end;
      for (let k = 0; k < 5; k++) { const o = (j * 5 + k) * 3, sd = SIDE[k] * w * (k < 2 ? q.l : q.w); pos[o] = q.x + dz * sd; pos[o + 1] = t.lift + HUMP[k] * h; pos[o + 2] = q.z - dx * sd; const e = SIDE[k] * .75; nor[o] = dz * e; nor[o + 1] = .8; nor[o + 2] = -dx * e; const cc = k === 2 ? C0[2] : k === 0 || k === 4 ? C0[0] : C0[1]; co[o] = cc[0]; co[o + 1] = cc[1]; co[o + 2] = cc[2]; }
    }
    for (const n of ["position", "normal", "color"]) P_[n].needsUpdate = true;
  }

  // ---------- poses: g step phase, h 0 standing .. 1 moving, m attack pose in charge, u the old walk pose ----------
  P.pose = (v, dt, g, h, c, m, u) => {
    const n = v.bones.length; if (n === 9) slide(v, dt, h, c, m, u); else if (n === 19) burn(v, dt, h, c, m); // 9 bones = scoop, 19 = cake
  };
  // how fast it really moves, in its own frame: f forwards, s sideways (model x)
  function motion(v, c, dt) {
    const o = v.mo ||= { x: c.x, z: c.y, f: 0, s: 0, af: 0, as: 0 }; if (dt > 0) { let vx = (c.x - o.x) / dt, vz = (c.y - o.z) / dt; if (Math.hypot(vx, vz) > 25) vx = vz = 0; const a = Math.sin(c.heading), b = Math.cos(c.heading), f = vx * a + vz * b, s = vx * b - vz * a, k = Math.min(1, dt * 14); const pf = o.f, ps = o.s; o.f += (f - o.f) * k; o.s += (s - o.s) * k; o.af = cl((o.f - pf) / dt, -30, 30); o.as = cl((o.s - ps) / dt, -30, 30); } o.x = c.x; o.z = c.y; return o;
  }
  function slide(v, dt, h, c, m, u) {
    const f = v.bones, r = v.rest, o = motion(v, c, dt), J = v.J ||= { x: 0, vx: 0, z: 0, vz: 0, hx: 0, hvx: 0, hz: 0, hvz: 0, cx: 0, cvx: 0, cz: 0, cvz: 0, s: 1, vs: 0 }, t = v.age * 5.2 + v.phase, k = 1 - m; u.hop = 0;
    // jelly: the base leads, the body follows on a spring, the head whips after the body and the cone after the head
    spring(J, "z", "vz", 95, 7, dt, .1 * h - o.af * .016); spring(J, "x", "vx", 95, 7, dt, -o.s * .03 - o.as * .014);
    spring(J, "hz", "hvz", 130, 6.5, dt, J.z * 1.1 - J.vz * .03); spring(J, "hx", "hvx", 130, 6.5, dt, J.x * 1.1 - J.vx * .03);
    spring(J, "cz", "cvz", 210, 7, dt, -J.hvz * .035); spring(J, "cx", "cvx", 210, 7, dt, -J.hvx * .035);
    for (const [q, lim] of [["x", .4], ["z", .4], ["hx", .45], ["hz", .45], ["cx", .6], ["cz", .6]]) J[q] = cl(J[q], -lim, lim);
    const pulse = Math.sin(t) * h, B = f[1], D = f[2], S = f[7], K = f[8]; // a slow pulse runs through him: he oozes forward
    B.rotation.x += J.z; B.rotation.z += J.x + Math.sin(t * .5) * .035; B.scale.set(1 - .035 * pulse, 1 + .05 * pulse, 1 - .035 * pulse); B.position.z = r[1].z + .05 * pulse;
    D.rotation.x += J.hz; D.rotation.z += J.hx; K.rotation.set(J.cz, 0, J.cx);
    S.scale.set(1 + .07 * Math.sin(t + 2.2) * (.35 + .65 * h), 1, 1 + .16 * h + .08 * Math.sin(t + 2.2) * h); S.position.z = r[7].z - .15 * h; S.rotation.y = Math.sin(t * .5 + 1) * .12;
    for (const [i, sd] of [[3, -1], [4, 1]]) { f[i].rotation.x += k * (-.2 * h + .2 * Math.sin(t * .5 + (sd > 0 ? 0 : 2.4)) - J.z * .8); f[i].rotation.z += k * (sd * (.06 + .1 * Math.sin(t * .5 + sd)) + J.x * .6); }
    spring(J, "s", "vs", 150, 9, dt, .84 + .16 * cl(c.hp / c.maxHp, 0, 1)); D.scale.setScalar(Math.max(.3, J.s)); // every hit takes some ice cream away
    if (!v.noTrail) trail(v, c, dt);
  }
  P.trailOnly = (v, c, dt) => { if (v.trail) trail(v, c, dt); };

  // ---------- the cake's candles ----------
  const HC = [.46, .56, .4, .6, .3, .28];
  function makeHalo() { if (!halo) { const c = document.createElement("canvas"); c.width = c.height = 64; const p = c.getContext("2d"), g = p.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, a] of [[0, 1], [.12, .72], [.3, .3], [.6, .08], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`); p.fillStyle = g; p.fillRect(0, 0, 64, 64); const tex = new T.Tex(c), mk = (k) => new T.SpriteMat({ map: tex, color: k, transparent: true, blending: 2, depthWrite: false, fog: false, toneMapped: false }); halo = { s: mk("#ffb04a"), b: mk("#ff7a2a") }; } }
  function makeGlow(v) {
    makeHalo(); const L = []; for (let i = 0; i < 6; i++) { const s = new T.Sprite(halo.s); s.position.y = .1; v.bones[13 + i].add(s); L.push(s); } const b = new T.Sprite(halo.b); b.position.set(0, 1.2, 0); v.bones[2].add(b); L.big = b; return L;
  }
  function burn(v, dt, h, c, m) {
    const f = v.bones, o = motion(v, c, dt), K = v.K ||= HC.map((hh) => ({ x: 0, vx: 0, z: 0, vz: 0, fx: 0, fvx: 0, fz: 0, fvz: 0, l: 1, vl: 0, k: 150 * Math.pow(.46 / hh, 1.3), p: rnd(0, 9) })); v.glow ||= makeGlow(v); v.cakeT = clock; cakes.add(v);
    const step = v.kStep !== undefined && v.stepN !== v.kStep && h > .5; v.kStep = v.stepN; const W = f[1].rotation, hx = W.x + f[2].rotation.x, hz = W.z + f[2].rotation.z, pr = v.pr || { hx, hz }, ax = cl((hx - pr.hx) / Math.max(dt, .004), -6, 6), az = cl((hz - pr.hz) / Math.max(dt, .004), -6, 6); v.pr = { hx, hz };
    const flare = c.state === "windup" ? 1.55 : c.state === "recover" ? .8 : 1, n = P.night();
    K.forEach((q, i) => {
      if (step) { q.vx += rnd(-1.1, 1.1) * h; q.vz += rnd(-.4, 1.3) * h; } // every heavy step rattles them
      spring(q, "z", "vz", q.k, 3.6, dt, cl(-o.af * .02 - ax * .035, -.5, .5)); spring(q, "x", "vx", q.k, 3.6, dt, cl(o.as * .02 - az * .035, -.5, .5)); q.x = cl(q.x, -.75, .75); q.z = cl(q.z, -.75, .75);
      f[7 + i].rotation.set(q.z, 0, q.x);
      // flame: stands up whatever the candle does, bends away from the wind (his speed plus the candle's swing), shrinks in a gust, flares when he strikes
      const wz = o.f + q.vz * HC[i], wx = -o.s + q.vx * HC[i], t = v.age * 11 + q.p, gust = Math.hypot(wz, wx);
      spring(q, "fz", "fvz", 190, 9, dt, cl(-wz * .2, -1.05, 1.05) + .09 * Math.sin(t) + .05 * Math.sin(t * 2.7)); spring(q, "fx", "fvx", 190, 9, dt, cl(-wx * .2, -1.05, 1.05) + .09 * Math.sin(t * .83 + 2)); spring(q, "l", "vl", 120, 10, dt, flare * (1 + .1 * Math.sin(t * 1.6) - Math.min(.3, gust * .05)));
      const F = f[13 + i], L = cl(q.l, .12, 2.2) * (1 + .35 * n), wd = Math.sqrt(L) * (1 + .06 * Math.sin(t * 2.2)); F.rotation.set(q.fz - q.z - hx, 0, q.fx - q.x - hz); F.scale.set(wd, L, wd);
      v.glow[i].visible = true; v.glow[i].scale.setScalar((.55 + .75 * n) / wd * Math.min(1.4, .5 + q.l * .5) * (1 + .06 * Math.sin(t * 1.9)));
    });
    v.glow.big.visible = n > .02; v.glow.big.scale.setScalar(4.6 * flare * (1 + .04 * Math.sin(v.age * 9)));
  }
  // dx, dz: which way the bullet flew
  function local(c, dx, dz) { const a = Math.sin(c.heading), b = Math.cos(c.heading); return [dx * a + dz * b, dx * b - dz * a]; }

  // ---------- being shot ----------
  P.hit = (v, dx, dz, dmg) => {
    const c = v.c, l = Math.hypot(dx, dz) || 1; if (v.bones.length < 9) return; dx /= l; dz /= l; const [f, s] = local(c, dx, dz), k = Math.min(1.4, .5 + dmg / 14);
    if (v.bones.length === 9) {
      const J = v.J; if (J) { J.vz += f * 1.5 * k; J.vx -= s * 1.5 * k; J.hvz += f * 2.2 * k; J.hvx -= s * 2.2 * k; J.cvz += f * 2.4; J.cvx -= s * 2.4; J.vs -= .9 * k; }
      const g = goo(v.scene), y = c.r * rnd(1.15, 1.75) + (c.__z || 0), px = c.x - dx * c.r * .7, pz = c.y - dz * c.r * .7; H.wet(false);
      jet(g, c.x + dx * c.r * .6, y, c.y + dz * c.r * .6, dx, dz, 3, 4.5, 7.5, .34, PUR); // out of the back, in strings
      for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28), q = rnd(.8, 2.2); P.drop(g, px, y, pz, -dx * rnd(1.2, 3) + Math.cos(a) * q, rnd(1.4, 4), -dz * rnd(1.2, 3) + Math.sin(a) * q, rnd(.035, .075), any(PUR)); } // and splashes back
    } else if (v.bones.length === 19) {
      for (const q of v.K || []) { q.vz += f * rnd(2.5, 6) * k; q.vx -= s * rnd(2.5, 6) * k; q.fvz += f * 12; q.fvx -= s * 12; q.vl -= rnd(4, 9); }
      const g = goo(v.scene), y = c.r * rnd(1, 1.9); for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28); P.drop(g, c.x - dx * c.r, y, c.y - dz * c.r, -dx * rnd(1, 2.6) + Math.cos(a), rnd(1.5, 3.6), -dz * rnd(1, 2.6) + Math.sin(a), rnd(.05, .09), any(RED)); }
    }
  };
  // a jet of soft ice cream: strings of blobs that leave together and thin out
  function jet(g, x, y, z, dx, dz, strings, v0, v1, spread, colors) {
    for (let i = 0; i < strings; i++) { const a = Math.atan2(dx, dz) + rnd(-spread, spread), up = rnd(.8, 3.4), v = rnd(v0, v1), c = any(colors), r = rnd(.07, .13), n = 3 + (Math.random() * 2 | 0); for (let k = 0; k < n; k++) { const e = 1 - k * .13; P.drop(g, x, y, z, Math.sin(a) * v * e + rnd(-.15, .15), up * (1 - k * .06) + rnd(-.15, .15), Math.cos(a) * v * e + rnd(-.15, .15), r * (1 - k * .16), c); } }
  }
  const world = (v, bone, off, pos, quat) => { bone.updateWorldMatrix(true, false); pos.copy(off).applyMatrix4(bone.matrixWorld); v.scene.worldToLocal(pos); bone.getWorldQuaternion(quat); v.scene.getWorldQuaternion(q2); quat.premultiply(q2.invert()); };
  P.kill = (v, dx, dz, st) => {
    const c = v.c, l = Math.hypot(dx, dz), g = goo(v.scene), r = c.r; if (l > 1e-6) { dx /= l; dz /= l; } else { dx = dz = 0; } v.dieDir = [dx, dz];
    const p = new T.V3(), q = new T.Quat(), off = new T.V3(), hard = st.fling > 2.4 || st.hop > 1;
    if (v.bones.length === 9) {
      const K = v.bones[8], C = part("cone"); world(v, K, off.copy(C.com).sub(v.B.pivots.cone), p, q); P.loose(g, "cone", p, q, r, [dx * rnd(1.4, 2.6) + rnd(-.6, .6), rnd(5, 6.6) + (hard ? 2 : 0), dz * rnd(1.4, 2.6) + rnd(-.6, .6)], [rnd(-9, 9), rnd(-4, 4), rnd(-9, 9)]); K.scale.setScalar(.001); H.wet(true); if (st.melt) { P.splat(g, c.x, 0, c.y, r * 1.5, PUR[0], 4.2, rnd(0, 6), 1.1, null, 2.4); return; }
      const y = r * 1.4 + (c.__z || 0); if (l > 1e-6) jet(g, c.x, y, c.y, dx, dz, hard ? 9 : 6, 4.5, hard ? 11 : 8.5, .55, PUR);
      for (let i = 0; i < 20; i++) { const a = rnd(0, 6.28), s = rnd(1.4, hard ? 6.5 : 4.6); P.drop(g, c.x + Math.cos(a) * r * .4, r * rnd(.6, 2), c.y + Math.sin(a) * r * .4, Math.cos(a) * s + dx * 1.2, rnd(2, 6.4), Math.sin(a) * s + dz * 1.2, rnd(.05, .15), any(PUR)); }
      P.splat(g, c.x + dx * .2, 0, c.y + dz * .2, r * 1.45, PUR[0], 4, Math.atan2(dx, dz), 1.15, null, 5); v.scene.localToWorld(p.set(c.x, r * 1.6, c.y)); for (let i = 0; i < 10; i++) H.fx.chunk(p.x, p.y, p.z, rnd(-3, 3) + dx * 2, rnd(3, 6), rnd(-3, 3) + dz * 2, rnd(.03, .045), any(["#ff5a4d", "#ffd23f", "#4fd0e0", "#fff3cf"]), 1); // sprinkles
    } else if (v.bones.length === 19) {
      const C = part("candle"); for (let i = 0; i < 6; i++) { world(v, v.bones[7 + i], off.copy(C.com), p, q); P.loose(g, "candle", p, q, r * (.75 + HC[i] * .5), [dx * rnd(1, 3.4) + rnd(-2.4, 2.4), rnd(4.5, 8), dz * rnd(1, 3.4) + rnd(-2.4, 2.4)], [rnd(-12, 12), rnd(-5, 5), rnd(-12, 12)], 3.2); v.bones[7 + i].scale.setScalar(.001); }
      for (const s of v.glow || []) s.visible = false; if (v.glow) v.glow.big.visible = false; cakes.delete(v);
      for (let i = 0; i < 22; i++) { const a = rnd(0, 6.28), s = rnd(1.5, 5.5); P.drop(g, c.x, r * rnd(1, 2), c.y, Math.cos(a) * s + dx * 2, rnd(3, 7.5), Math.sin(a) * s + dz * 2, rnd(.07, .17), any(RED)); } P.splat(g, c.x, 0, c.y, r * 1.2, RED[1], 4.5, 0, 1, null, 4);
    }
  };
  // the scoop collapses into his own puddle instead of falling over; returns true when it took care of the body
  P.dying = (v, dt, e) => {
    const c = v.c, st = v.style; if (v.bones.length !== 9 || !st.goo) return false; v.dying += dt; const A = Math.min(1, v.dying / st.T), k = 1 - Math.pow(1 - Math.min(1, A * (st.melt ? 1.15 : 1.9)), 2), d = v.dieDir || [0, 0], wob = Math.sin(v.dying * 30) * .09 * Math.exp(-v.dying * 5);
    const y = Math.max(.02, 1 - k * .97 + wob), w = 1 + .75 * k - wob; v.rig.scale.set(e * w, e * y, e * w); v.rig.position.set(d[0] * .35 * k, -.05 * e * Math.max(0, A - .55), d[1] * .35 * k); v.rig.rotation.x *= 1 - k; v.rig.rotation.z *= 1 - k; v.flash = Math.max(0, .8 - v.dying * 8); v.shadow.scale.setScalar(e * 1.15 * (1 - k)); if (A >= .8) { const f = (1 - A) / .2; v.rig.scale.multiplyScalar(Math.max(.001, f)); } if (A >= 1) v.group.visible = false; return true;
  };
  P.style = (tier, how, st) => {
    if (tier === "mid" && !st.acid && st.name !== "eaten") return { ...st, goo: true, melt: how === "flame", split: false, dissolve: false, char: 0, T: how === "flame" ? 1.5 : 1, goneAt: 1, chunks: 0, splat: 0, kind: "fur", ring: st.ring * .6, flash: st.flash * .7 };
    if (tier === "big") return { ...st, splatColor: st.acid ? st.splatColor : "#4a0a12" }; return st;
  };
  P.gone = (v) => { cakes.delete(v); if (v.trail) { v.trail.m.parent && v.trail.m.parent.remove(v.trail.m); v.trail.m.geometry.dispose(); v.trail = null; } };
  P.clear = (parent) => { for (const [p, g] of goos) if (!parent || p === parent) { g.drops.length = g.splats.length = 0; for (const b of g.bodies) p.remove(b.mesh); g.bodies.length = 0; if (parent) { for (const m of [g.ball, ...g.flat]) { p.remove(m); m.dispose && m.dispose(); } goos.delete(p); } } };

  // ---------- every frame, once ----------
  P.tick = (dt) => {
    if (!H) return; clock += dt; for (const g of goos.values()) if (g.drops.length || g.splats.length || g.bodies.length || g.ball.count || g.flat.some((f) => f.count)) stepGoo(g, dt);
    const n = P.night(); if (halo) { halo.s.opacity = .3 + .45 * n; halo.b.opacity = .17 * n; }
    const list = []; for (const v of cakes) { if (clock - v.cakeT > .5) { cakes.delete(v); continue; } if (!v.rig.visible || !v.group.visible) continue; v.bones[2].getWorldPosition(tmp); list.push([H.dist(tmp.x, tmp.z), v]); } list.sort((a, b) => a[0] - b[0]);
    lights.forEach((l, i) => { const v = list[i] && list[i][1]; if (!v || n < .02) { l.intensity = 0; return; } const r = v.c.r, a = v.c.heading; l.position.set(Math.sin(a) * r * .95, r * 2.5, Math.cos(a) * r * .95).add(v.group.position); v.scene.localToWorld(l.position); l.intensity = 5 * n * (.9 + .07 * Math.sin(v.age * 13) + .05 * Math.sin(v.age * 31)) * (v.c.state === "windup" ? 1.5 : 1) / P.exposure(); });
  };
  P.init = (h) => {
    H = h; T = h.T; tmp = new T.V3(); tmp2 = new T.V3(); q1 = new T.Quat(); q2 = new T.Quat(); m1 = new T.M4(); col = new T.Col(); Object.assign(h.walk.mid, { reach: 0, lift: 0, arm: 0, roll: 0, twist: 0, lean: .06, nod: 0, hop: 0, thud: 0 }); // no steps: he glides
    // one invisible copy of everything new, so its shaders are built while the game loads and not at the first kill
    for (const par of [h.game, h.scene]) { goo(par); for (const n of ["cone", "candle"]) { const m = new T.Mesh(part(n).geo, mats.part); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.scale.setScalar(1e-4); m.position.y = -5; par.add(m); } const t = makeTrail({ scene: par }).m; t.visible = true; makeHalo(); const sp = new T.Sprite(halo.s); sp.frustumCulled = false; sp.scale.setScalar(1e-4); sp.position.y = -5; par.add(sp);
      const w = h.view(par, h.critter({ tier: "big", x: 0, y: 0, warn: 0, rise: 0 })); w.mat.clippingPlanes = [new T.Clip(new T.V3(0, 1, 0), 1e6)]; w.mat.side = 2; w.mat.clipShadows = true; w.body.geometry = w.lowGeo; w.body.frustumCulled = false; w.rig.visible = true; w.group.scale.setScalar(1e-4); w.group.position.y = -5; } // the cake cut in two
    for (let i = 0; i < 2; i++) { const l = new T.Point("#ffa04a", 0, 8.5, 1.7); l.name = "candleLight"; h.scene.add(l); lights.push(l); }
  };
  P.stats = () => ({ drops: [...goos.values()].reduce((a, g) => a + g.drops.length, 0), splats: [...goos.values()].reduce((a, g) => a + g.splats.length, 0), bodies: [...goos.values()].reduce((a, g) => a + g.bodies.length, 0), cakes: cakes.size, light: lights.map((l) => +l.intensity.toFixed(1)) });
  P.goo = goo;
  return P;
})();
