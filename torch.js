// Hand-held fire torch, modeled and animated in Blender (torch_anim.blend, scene "TorchAnim"; exported to torch_blender.json,
// inlined by patch_torch.mjs as __TORCH_DATA). Defines global __TORCH.
// opts = { Group, Mesh, Basic: MeshBasicMaterial, toon: (color, opts) => toon material, Cone: ConeGeometry, Sph: SphereGeometry,
//          Geo: BufferGeometry, F32: Float32BufferAttribute, V3: Vector3, Q: Quaternion, Tex: CanvasTexture class, camera passed to update(), SRGB: sRGB colour-space id }
// Coordinates are the hero's torso space: +x his left, +y up, +z front. The torch is kept hidden inside his body (scale ~0,
// data.holsterAt) until he draws it: his LEFT hand (arm 0, the one without the gun) reaches into his body, the fingers close
// round the handle (shape-key morph "grip"), and as the hand pulls it out the torch scales up ("ts") so it reads as emerging
// from within him rather than clipping through his body. The flame ignites automatically the instant it passes hip height
// (baked into the "k" curve -- no separate lighter). douse() reverses all of this and the torch disappears back inside him.
// PERFORMANCE: all meshes/materials exist from load and stay visible (scale ~0 / opacity 0 when not shown), so their programs
// are built before dusk; nothing at dusk or dawn changes a program, a light count or a shadow flag.
var __TORCH = (function () {
  const T = { state: { phase: "off", k: 0 }, ready: false, p: 0 };
  let glove = null, gR0, gSC, gq, gH, gloveHero = null, O, D, prop, flame, anchor, headMats = [], tongues = [], licks = [], embers = [], emitAcc = 0, emberAcc = 0, leanX = 0, leanZ = 0, leanVX = 0, leanVZ = 0, prevE = null, sparks = [], smoke = [], hero = null;
  let bodyMats = [], lastF = 0, tt = 0, dur, ddur, pend = -1, pendDur, smokeT = -1, clock = 0, v1, v2, q1, q2, Y, snap = null;
  const EPS = 1e-4, ln = (x, a, b) => Math.max(a, Math.min(b, x));
  const sm = (a, b, x) => { const k = ln((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  let P0, PC;
  const newPose = () => ({ hr: new O.V3(), er: new O.V3(), tp: new O.V3(), tq: new O.Q(), a: 0, k: 0, mo: 0, mg: 0, ow: 0, ts: 0 });
  function samplePose(clip, f, out) {
    const n = clip.length - 1, x = ln(f, 0, n), i = Math.min(n - 1, Math.floor(x)), u = x - i, A = clip[i], B = clip[i + 1];
    const L = (k, o) => o.set(A[k][0] + (B[k][0] - A[k][0]) * u, A[k][1] + (B[k][1] - A[k][1]) * u, A[k][2] + (B[k][2] - A[k][2]) * u);
    L("hr", out.hr); L("er", out.er); L("tp", out.tp);
    out.tq.set(...A.tq); q2.set(...B.tq); out.tq.slerp(q2, u);
    for (const k of ["k", "mo", "mg", "ow", "ts"]) out[k] = (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * u;
  }
  function blendPose(a, b, w, out) {
    out.hr.copy(a.hr).lerp(b.hr, w); out.er.copy(a.er).lerp(b.er, w); out.tp.copy(a.tp).lerp(b.tp, w); out.tq.copy(a.tq).slerp(b.tq, w);
    for (const k of ["a", "k", "mo", "mg", "ow", "ts"]) out[k] = a[k] + (b[k] - a[k]) * w;
  }
  // The hero body is already a spring rig (squash/stretch `s`, velocity `sv`, clamped +-0.3). Kick it on the beats of the draw / douse
  // so he crouches into the reach, stretches as the torch is pulled out, and settles when it arrives.
  const BEATS_L = [[3, -1.0], [14, -0.7], [30, 1.6], [52, -0.9]], BEATS_D = [[2, -0.5], [24, -0.9], [32, 0.9]];
  function beats(list, a, b, h) { if (!h || h.sv === undefined) return; for (const [t, k] of list) if (a < t && b >= t) h.sv += k; }
  T.init = function (opts) {
    O = opts; D = window.__TORCH_DATA;
    v1 = new O.V3(); v2 = new O.V3(); q1 = new O.Q(); q2 = new O.Q(); Y = new O.V3(0, 1, 0);
    P0 = newPose(); PC = newPose(); snap = newPose();
    T.LEN = (D.light.length - 1) / D.fps; T.DLEN = (D.douse.length - 1) / D.fps;
    dur = pendDur = T.LEN; ddur = T.DLEN;
    T.hidden = D.holsterAt; // the point inside his body where the torch stays by day
    T.build(); restPose(PC); T.ready = true;
  };
  const mats = {};
  const toon = c => mats[c] || (mats[c] = O.toon(c));
  const mesh = (g, m) => { const o = new O.Mesh(g, m); o.castShadow = false; o.receiveShadow = false; return o; };
  // The model's base-colour texture is created up front (placeholder canvas, swapped for the real image when it decodes) so the
  // materials already have a `map` and never change program when the picture arrives.
  let tex = null;
  function makeTex() {
    if (tex || !D.torchTex) return tex;
    const c = document.createElement("canvas"); c.width = c.height = 2; c.getContext("2d").fillStyle = "#8a6a3a"; c.getContext("2d").fillRect(0, 0, 2, 2);
    tex = new O.Tex(c); tex.colorSpace = O.SRGB; tex.flipY = false; tex.anisotropy = 4; tex.wrapS = O.Rep; // u wraps round the torch
    const im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = D.torchTex;
    return tex;
  }
  function partsInto(group, parts) {
    for (const p of parts) {
      const g = new O.Geo(); g.setAttribute("position", new O.F32(p.pos, 3)); g.setAttribute("normal", new O.F32(p.nor, 3));
      if (p.uv) g.setAttribute("uv", new O.F32(p.uv, 2));
      const isHead = /head|cap|cloth/.test(p.name), t = p.uv ? makeTex() : null;
      // painted body: unlit (it is the light source -- a lit toon material washes out under its own point light), true painted colours
      const m = t ? new O.Basic({ map: t, color: "#ffffff", toneMapped: false }) : (isHead ? O.toon(p.color, { emissive: "#000000" }) : toon(p.color));
      if (isHead && !t) headMats.push(m);
      const o = mesh(g, m); o.name = p.name; group.add(o);
    }
  }
  T.build = function () {
    if (prop) return { group: prop, flame, anchor };
    prop = new O.Group(); prop.name = "torch"; partsInto(prop, D.torch);
    anchor = new O.Group(); anchor.name = "torchFlameAnchor"; anchor.position.set(...D.flameAt); prop.add(anchor);
    flame = new O.Group(); anchor.add(flame);
    const add = (c, o) => new O.Basic({ color: c, transparent: true, opacity: o, blending: 2, depthWrite: false, fog: false });
    // Fire = stylised low-poly flame tongues modelled in Blender (FlameLab scene, D.flame3d): faceted teardrops with four bend shape
    // keys (morph targets). Each tongue is three nested layers (red-orange / orange / pale yellow) that share one geometry, and is
    // animated by morph weights, height flicker and a velocity-driven lean spring, so the flame sways, licks and trails the motion.
    // Separate little "licks" break off the top, rise with buoyancy in world space and shrink away.
    const geos = {};
    for (const key of ["big", "med", "small"]) {
      const F = D.flame3d[key], g = new O.Geo(); g.setAttribute("position", new O.F32(F.pos, 3)); g.setIndex(F.idx);
      g.morphAttributes.position = F.morph.map(m => new O.F32(m, 3)); geos[key] = g;
    }
    const LAY = [["#ff4a14", 1, 1, true], ["#ff9a22", 0.64, 0.86, false], ["#ffe07a", 0.34, 0.69, false]];
    const lmat = LAY.map(([c, , , tr]) => new O.Basic({ color: c, transparent: tr, opacity: tr ? 0.92 : 1, depthWrite: !tr, fog: false, toneMapped: false }));
    const mkTongue = (type, mats) => {
      const grp = new O.Group(), layers = [];
      for (let i = 0; i < mats.length; i++) { const m = mesh(geos[type], mats[i]); m.frustumCulled = false; m.renderOrder = 3 + i; m.updateMorphTargets(); m.scale.set(LAY[i][1], LAY[i][2], LAY[i][1]); grp.add(m); layers.push(m); }
      grp.scale.setScalar(EPS); flame.add(grp); return { grp, layers };
    };
    const ARR = [["big", 0, 0, 1.0, 0.0, 1.0], ["med", 0.07, 0.05, 1, 1.3, 1.15], ["med", -0.07, 0.04, 1, 2.6, 0.9], ["med", 0, -0.08, 1, 4.0, 1.05],
                 ["small", 0.11, -0.04, 1, 0.6, 1.3], ["small", -0.11, -0.05, 1, 3.3, 1.1], ["small", 0.05, 0.1, 1, 5.1, 1.2], ["small", -0.06, 0.1, 1, 5.9, 0.95]];
    for (const [type, x, z, sc, ph, sp] of ARR) { const t = mkTongue(type, lmat); t.type = type; t.x = x; t.z = z; t.ph = ph; t.sp = sp; t.H = D.flame3d[type].H; tongues.push(t); }
    const licks0 = new O.Basic({ color: "#ffb030", fog: false, toneMapped: false });
    for (let i = 0; i < 6; i++) { const m = mesh(geos.small, licks0); m.frustumCulled = false; m.renderOrder = 3; m.updateMorphTargets(); m.scale.setScalar(EPS); flame.add(m); licks.push({ m, p: new O.V3(), v: new O.V3(), age: 9, life: 1 }); }
    const eg = new O.Sph(0.012, 5, 4), em = add("#ffb050", 1);
    for (let i = 0; i < 8; i++) { const m = mesh(eg, em); m.scale.setScalar(EPS); m.renderOrder = 4; flame.add(m); embers.push({ m, p: new O.V3(), v: new O.V3(), age: 9, life: 1 }); }
    const s8 = add("#ffd27a", 1), sg = new O.Sph(0.018, 5, 4);
    for (let i = 0; i < 6; i++) { const s = mesh(sg, s8); s.scale.setScalar(EPS); s.renderOrder = 4; anchor.add(s); sparks.push({ m: s, v: new O.V3() }); }
    const smat = new O.Basic({ color: "#8a8580", transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 5; i++) { const s = mesh(new O.Sph(0.07, 8, 6), smat); s.scale.setScalar(EPS); anchor.add(s); smoke.push(s); }
    T.smokeMat = smat;
    const G = D.glove;
    if (G) {
      const gg = new O.Geo(); gg.setIndex(G.idx);
      gg.setAttribute("position", new O.F32(G.pos, 3)); gg.setAttribute("normal", new O.F32(G.nor, 3)); gg.setAttribute("color", new O.F32(G.col, 3));
      gg.morphAttributes.position = [new O.F32(G.open.pos, 3), new O.F32(G.grip.pos, 3)];
      gg.morphAttributes.normal = [new O.F32(G.open.nor, 3), new O.F32(G.grip.nor, 3)];
      const gm = O.toon("#ffffff"); gm.vertexColors = true;
      glove = new O.Mesh(gg, gm); glove.name = "torchGlove"; glove.castShadow = true; glove.updateMorphTargets(); glove.morphTargetInfluences[0] = 0; glove.morphTargetInfluences[1] = 0;
      gR0 = new O.Q(...G.R0); gSC = new O.V3(G.C[0] * G.S[0], G.C[1] * G.S[1], G.C[2] * G.S[2]); gq = new O.Q(); gH = new O.V3();
      T.glove = glove;
    }
    return { group: prop, flame, anchor };
  };
  T.anchor = () => anchor;
  T.dbg = () => ({ tongues, licks, embers, flame });
  T.group = () => prop;
  function restPose(o) { samplePose(D.douse, 1e9, o); o.a = 0; o.k = 0; o.mo = 0; o.mg = 0; o.ow = 0; o.ts = 0; }
  T.light = function (seconds, delay) {
    const s = seconds > 0 ? seconds : T.LEN, st = T.state;
    if (delay > 0) { pend = delay; pendDur = s; return; }
    pend = -1; dur = s;
    if (st.phase === "lit" || st.phase === "lighting") return;
    blendPose(PC, PC, 0, snap); snap.on = st.phase === "dousing";
    st.phase = "lighting"; tt = 0; lastF = 0;
  };
  T.douse = function (seconds) {
    const st = T.state; pend = -1; ddur = seconds > 0 ? seconds : T.DLEN;
    if (st.phase === "off" || st.phase === "dousing") return;
    blendPose(PC, PC, 0, snap); snap.on = st.phase === "lighting";
    if (PC.k > 0.05) smokeT = 0;
    st.phase = "dousing"; tt = 0; lastF = 0;
  };
  T.reset = function () {
    T.state.phase = "off"; T.state.k = 0; tt = 0; pend = -1; smokeT = -1; if (snap) snap.on = false;
    if (T.ready) { restPose(PC); prop.position.copy(PC.tp); prop.quaternion.copy(PC.tq); prop.scale.setScalar(EPS); }
    const N = window.__NIGHT; if (N && N.ready) { N.setAnchor(null); N.setTorchK(null); }
  };
  T.gunD = () => v1.set(0, 0, 0); // the gun hand no longer moves for this (no lighter); kept so old call sites are harmless
  const wp = () => T._wp || (T._wp = new O.V3()), E = () => T._E || (T._E = new O.V3());
  const FS = 0.74; // overall flame size
  function simulateFire(dt, k, cam) {
    const e = E(), w = wp(); anchor.getWorldPosition(e);
    if (!prevE) prevE = e.clone();
    const c = clock, ivx = dt > 0 ? (e.x - prevE.x) / dt : 0, ivy = dt > 0 ? (e.y - prevE.y) / dt : 0, ivz = dt > 0 ? (e.z - prevE.z) / dt : 0; prevE.copy(e);
    const sp = Math.min(Math.hypot(ivx, ivy, ivz), 8);
    // lean spring: the flame streams back opposite to the torch's velocity and springs upright again, overshooting a little
    const tx = Math.max(-0.5, Math.min(0.5, -ivx * 0.16)), tz = Math.max(-0.5, Math.min(0.5, -ivz * 0.16));
    const dd = Math.min(dt, 0.033);
    leanVX += (140 * (tx - leanX) - 11 * leanVX) * dd; leanVZ += (140 * (tz - leanZ) - 11 * leanVZ) * dd; leanX += leanVX * dd; leanZ += leanVZ * dd;
    const gust = Math.sin(c * 1.3) * 0.5 + Math.sin(c * 2.9 + 1) * 0.3;
    for (const t of tongues) {
      const u = c * t.sp + t.ph, g = t.grp, wgt = t.layers[0].morphTargetInfluences;
      const bA = Math.max(0, Math.sin(u * 2.3)), bB = Math.max(0, -Math.sin(u * 2.3)), bC = 0.8 * Math.max(0, Math.sin(u * 1.7 + 1.3)), bD = 0.8 * Math.max(0, -Math.sin(u * 1.7 + 1.3));
      const hs = (1 + 0.14 * Math.sin(u * 5.1) + 0.08 * Math.sin(u * 8.3 + 1) + 0.22 * Math.min(1, sp * 0.25)) * (t.type === "big" ? 1 : 0.9 + 0.1 * Math.sin(u * 3));
      for (const m of t.layers) { const mi = m.morphTargetInfluences; mi[0] = bA; mi[1] = bB; mi[2] = bC; mi[3] = bD; }
      g.position.set(t.x * k * FS, 0.015 * k, t.z * k * FS);
      g.rotation.set(leanZ * 0.9 + gust * 0.04, 0, -leanX * 0.9 + gust * 0.05);
      const f = Math.max(k * FS, EPS); g.scale.set(f, f * hs, f);
    }
    // licks: little tongues that break off the top, rise on buoyancy, drift with the wind and shrink away
    emitAcc += dt * 5 * k;
    while (emitAcc >= 1) {
      emitAcc -= 1; let t = null; for (const q of licks) if (q.age >= q.life) { t = q; break; } if (!t) break;
      t.p.set(e.x + (Math.random() - 0.5) * 0.1, e.y + 0.24 + Math.random() * 0.18, e.z + (Math.random() - 0.5) * 0.1);
      t.v.set((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3); t.age = 0; t.life = 0.5 + Math.random() * 0.35;
    }
    for (const q of licks) {
      const m = q.m; if (q.age >= q.life) { m.scale.setScalar(EPS); continue; }
      q.age += dt; const a = q.age / q.life;
      q.v.y += (1.2 - q.v.y * 0.5) * dt; q.v.x += (gust * 0.3 + Math.sin(c * 6 + q.life * 9) * 0.3) * dt; q.v.z += Math.cos(c * 5 + q.life * 7) * 0.25 * dt;
      q.p.addScaledVector(q.v, dt); w.copy(q.p); flame.worldToLocal(w); m.position.copy(w);
      const s = Math.max(EPS, (a < 0.2 ? a / 0.2 : 1 - (a - 0.2) / 0.8) * 0.75 * k * FS); m.scale.set(s, s * 1.1, s);
      const mi = m.morphTargetInfluences; mi[0] = Math.max(0, Math.sin(c * 9 + q.life * 5)); mi[1] = Math.max(0, -Math.sin(c * 9 + q.life * 5)); mi[2] = 0; mi[3] = 0;
    }
    emberAcc += dt * 3.2 * k;
    while (emberAcc >= 1) {
      emberAcc -= 1; let t = null; for (const q of embers) if (q.age >= q.life) { t = q; break; } if (!t) break;
      t.p.set(e.x + (Math.random() - 0.5) * 0.08, e.y + 0.05, e.z + (Math.random() - 0.5) * 0.08);
      t.v.set((Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.7, (Math.random() - 0.5) * 0.5); t.age = 0; t.life = 0.9 + Math.random() * 0.9;
    }
    for (const q of embers) {
      const m = q.m; if (q.age >= q.life) { m.scale.setScalar(EPS); continue; }
      q.age += dt; const a = q.age / q.life;
      q.v.x += (Math.sin(c * 9 + q.life * 7) * 0.6) * dt; q.v.z += (Math.cos(c * 8 + q.life * 5) * 0.6) * dt; q.v.y -= 0.15 * dt;
      q.p.addScaledVector(q.v, dt); w.copy(q.p); flame.worldToLocal(w); m.position.copy(w);
      m.scale.setScalar(Math.max(EPS, (1 - a) * (0.6 + 0.4 * Math.sin(c * 40 + q.life * 30)) * 1.2));
    }
  }
  T.update = function (dt, h, cam) {
    if (!T.ready) return;
    clock += dt;
    const st = T.state, F = D.fps;
    if (pend >= 0) { pend -= dt; if (pend < 0) { pend = -1; T.light(pendDur); } }
    if (st.phase === "lighting") {
      tt += dt; const f = tt * F * T.LEN / dur; samplePose(D.light, f, P0); P0.a = sm(0, 6, f); beats(BEATS_L, lastF, f, h); lastF = f;
      if (f >= D.light.length - 1) st.phase = "lit";
    } else if (st.phase === "lit") { samplePose(D.light, 1e9, P0); P0.a = 1; }
    else if (st.phase === "dousing") {
      tt += dt; const f = tt * F * T.DLEN / ddur, n = D.douse.length - 1; samplePose(D.douse, f, P0); P0.a = 1 - sm(n - 6, n, f); beats(BEATS_D, lastF, f, h); lastF = f;
      if (f >= n) st.phase = "off";
    } else restPose(P0);
    if (snap.on) { const w = sm(0, 0.3, tt); blendPose(snap, P0, w, PC); if (w >= 1) snap.on = false; } else blendPose(P0, P0, 0, PC);
    if (st.phase === "off") PC.k = 0;
    const k = PC.k; st.k = k;
    const drawn = PC.ts > 0.02; T.p = drawn ? 1 : 0;
    for (const m of headMats) m.emissive.setRGB(0.03 * k, 0.01 * k, 0.002 * k);
    const torso = h && h.torso, armed = !!(h && h.__arms);
    if (torso && prop.parent !== torso) { torso.add(prop); }
    if (glove && armed && gloveHero !== h) {
      const gl = h.__arms.sides[0].gl; for (const c of gl.children) if (c !== glove) c.visible = false;
      gl.add(glove); gloveHero = h;
    }
    hero = h;
    prop.visible = armed;
    prop.position.copy(PC.tp); prop.quaternion.copy(PC.tq); prop.scale.setScalar(Math.max(EPS, PC.ts));
    if (glove) { glove.morphTargetInfluences[0] = PC.mo; glove.morphTargetInfluences[1] = PC.mg; }
    prop.updateMatrixWorld(true);
    prop.getWorldQuaternion(q1).invert(); flame.quaternion.copy(q1); flame.scale.setScalar(1 / Math.max(PC.ts, 0.05));
    flame.updateMatrixWorld(true);
    simulateFire(dt, k, cam);
    const sp = k > 0.02 && k < 0.35 ? 1 - k / 0.35 : -1;
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      if (sp > 0.05) {
        if (s.m.scale.x < 0.01) { s.m.position.set(0.1, -0.1, 0.05); s.v.set(Math.random() - 0.5, 0.4 + Math.random(), Math.random() - 0.5).multiplyScalar(1.2); }
        s.m.position.addScaledVector(s.v, dt); s.v.y -= 3 * dt;
        s.m.scale.setScalar(Math.max(EPS, 1.3 * sp * (0.5 + 0.5 * Math.sin(clock * 60 + i))));
      } else s.m.scale.setScalar(EPS);
    }
    if (smokeT >= 0) {
      smokeT += dt; const a = smokeT / 0.9;
      if (a >= 1) { smokeT = -1; T.smokeMat.opacity = 0; for (const s of smoke) s.scale.setScalar(EPS); }
      else {
        T.smokeMat.opacity = 0.55 * (1 - a);
        smoke.forEach((s, i) => { const r = 0.6 + 1.6 * a; s.scale.setScalar(r * (0.8 + 0.1 * i)); s.position.set(0.05 * Math.sin(i * 2.1) * (1 + 3 * a), 0.05 + a * (0.35 + 0.06 * i), 0.05 * Math.cos(i * 2.1) * (1 + 3 * a)); });
      }
    }
    const N = window.__NIGHT;
    if (N && N.ready) {
      N.setAnchor(armed && drawn ? anchor : null);
      if (st.phase !== "off" || pend >= 0 || N.target === 0) N.setTorchK(k);
      else N.setTorchK(null);
    }
  };
  T.arm = function (i, S, el, H, hq, h) {
    if (!T.ready || i !== 0 || h !== hero || h.torso !== prop.parent) return;
    if (glove) { glove.morphTargetInfluences[0] = PC.mo; glove.morphTargetInfluences[1] = PC.mg; }
    const a = PC.a; if (!(a > 0)) return;
    H.lerp(PC.hr, a); el.lerp(PC.er, a);
    if (PC.ow > 0) { gq.copy(PC.tq).multiply(gR0); gH.copy(gSC).applyQuaternion(gq); gH.subVectors(PC.tp, gH); H.lerp(gH, PC.ow); hq.slerp(gq, PC.ow); }
  };
  return T;
})();
window.__TORCH = __TORCH;
