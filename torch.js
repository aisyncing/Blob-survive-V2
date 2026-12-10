// Hand-held fire torch, modeled and animated in Blender (torch_anim.blend, scene "TorchAnim"; exported to torch_blender.json,
// inlined by patch_torch.mjs as __TORCH_DATA). Defines global __TORCH.
// opts = { Group, Mesh, Basic: MeshBasicMaterial, toon: (color, opts) => toon material, Cone: ConeGeometry, Sph: SphereGeometry,
//          Geo: BufferGeometry, F32: Float32BufferAttribute, V3: Vector3, Q: Quaternion }
// Coordinates are the hero's torso space: +x his left, +y up, +z front. The torch is kept hidden inside his body (scale ~0,
// data.holsterAt) until he draws it: his LEFT hand (arm 0, the one without the gun) reaches into his body, the fingers close
// round the handle (shape-key morph "grip"), and as the hand pulls it out the torch scales up ("ts") so it reads as emerging
// from within him rather than clipping through his body. The flame ignites automatically the instant it passes hip height
// (baked into the "k" curve -- no separate lighter). douse() reverses all of this and the torch disappears back inside him.
// PERFORMANCE: all meshes/materials exist from load and stay visible (scale ~0 / opacity 0 when not shown), so their programs
// are built before dusk; nothing at dusk or dawn changes a program, a light count or a shadow flag.
var __TORCH = (function () {
  const T = { state: { phase: "off", k: 0 }, ready: false, p: 0 };
  let glove = null, gR0, gSC, gq, gH, gloveHero = null, O, D, prop, flame, anchor, headMats = [], layers = [], sparks = [], smoke = [], hero = null;
  let tt = 0, dur, ddur, pend = -1, pendDur, smokeT = -1, clock = 0, v1, v2, q1, q2, Y, snap = null;
  const EPS = 1e-4, ln = (x, a, b) => Math.max(a, Math.min(b, x));
  const sm = (a, b, x) => { const k = ln((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  let P0, PC;
  const newPose = () => ({ hr: new O.V3(), tp: new O.V3(), tq: new O.Q(), a: 0, k: 0, mo: 0, mg: 0, ow: 0, ts: 0 });
  function samplePose(clip, f, out) {
    const n = clip.length - 1, x = ln(f, 0, n), i = Math.min(n - 1, Math.floor(x)), u = x - i, A = clip[i], B = clip[i + 1];
    const L = (k, o) => o.set(A[k][0] + (B[k][0] - A[k][0]) * u, A[k][1] + (B[k][1] - A[k][1]) * u, A[k][2] + (B[k][2] - A[k][2]) * u);
    L("hr", out.hr); L("tp", out.tp);
    out.tq.set(...A.tq); q2.set(...B.tq); out.tq.slerp(q2, u);
    for (const k of ["k", "mo", "mg", "ow", "ts"]) out[k] = (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * u;
  }
  function blendPose(a, b, w, out) {
    out.hr.copy(a.hr).lerp(b.hr, w); out.tp.copy(a.tp).lerp(b.tp, w); out.tq.copy(a.tq).slerp(b.tq, w);
    for (const k of ["a", "k", "mo", "mg", "ow", "ts"]) out[k] = a[k] + (b[k] - a[k]) * w;
  }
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
  function partsInto(group, parts) {
    for (const p of parts) {
      const g = new O.Geo(); g.setAttribute("position", new O.F32(p.pos, 3)); g.setAttribute("normal", new O.F32(p.nor, 3));
      const isHead = /head|cap|cloth/.test(p.name), m = isHead ? O.toon(p.color, { emissive: "#000000" }) : toon(p.color);
      if (isHead) headMats.push(m);
      const o = mesh(g, m); o.name = p.name; group.add(o);
    }
  }
  T.build = function () {
    if (prop) return { group: prop, flame, anchor };
    prop = new O.Group(); prop.name = "torch"; partsInto(prop, D.torch);
    anchor = new O.Group(); anchor.name = "torchFlameAnchor"; anchor.position.set(...D.flameAt); prop.add(anchor);
    flame = new O.Group(); anchor.add(flame);
    const add = (c, o) => new O.Basic({ color: c, transparent: true, opacity: o, blending: 2, depthWrite: false, fog: false });
    const spec = [["#ff5a12", 0.55, 0.15, 0.48], ["#ff8a1c", 0.8, 0.11, 0.38], ["#ffe08a", 0.95, 0.06, 0.24]];
    for (const [c, o, r, hgt] of spec) {
      const g = new O.Cone(r, hgt, 10, 1, true); g.translate(0, hgt / 2 - 0.03, 0);
      const m = mesh(g, add(c, o)); m.renderOrder = 3; flame.add(m); layers.push({ m, hgt });
      const b = mesh(new O.Sph(r * 0.95, 10, 6), m.material); b.scale.y = 0.6; b.renderOrder = 3; flame.add(b);
    }
    flame.scale.setScalar(EPS);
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
  T.group = () => prop;
  function restPose(o) { samplePose(D.douse, 1e9, o); o.a = 0; o.k = 0; o.mo = 0; o.mg = 0; o.ow = 0; o.ts = 0; }
  T.light = function (seconds, delay) {
    const s = seconds > 0 ? seconds : T.LEN, st = T.state;
    if (delay > 0) { pend = delay; pendDur = s; return; }
    pend = -1; dur = s;
    if (st.phase === "lit" || st.phase === "lighting") return;
    blendPose(PC, PC, 0, snap); snap.on = st.phase === "dousing";
    st.phase = "lighting"; tt = 0;
  };
  T.douse = function (seconds) {
    const st = T.state; pend = -1; ddur = seconds > 0 ? seconds : T.DLEN;
    if (st.phase === "off" || st.phase === "dousing") return;
    blendPose(PC, PC, 0, snap); snap.on = st.phase === "lighting";
    if (PC.k > 0.05) smokeT = 0;
    st.phase = "dousing"; tt = 0;
  };
  T.reset = function () {
    T.state.phase = "off"; T.state.k = 0; tt = 0; pend = -1; smokeT = -1; if (snap) snap.on = false;
    if (T.ready) { restPose(PC); prop.position.copy(PC.tp); prop.quaternion.copy(PC.tq); prop.scale.setScalar(EPS); }
    const N = window.__NIGHT; if (N && N.ready) { N.setAnchor(null); N.setTorchK(null); }
  };
  T.gunD = () => v1.set(0, 0, 0); // the gun hand no longer moves for this (no lighter); kept so old call sites are harmless
  T.update = function (dt, h) {
    if (!T.ready) return;
    clock += dt;
    const st = T.state, F = D.fps;
    if (pend >= 0) { pend -= dt; if (pend < 0) { pend = -1; T.light(pendDur); } }
    if (st.phase === "lighting") {
      tt += dt; const f = tt * F * T.LEN / dur; samplePose(D.light, f, P0); P0.a = sm(0, 6, f);
      if (f >= D.light.length - 1) st.phase = "lit";
    } else if (st.phase === "lit") { samplePose(D.light, 1e9, P0); P0.a = 1; }
    else if (st.phase === "dousing") {
      tt += dt; const f = tt * F * T.DLEN / ddur, n = D.douse.length - 1; samplePose(D.douse, f, P0); P0.a = 1 - sm(n - 6, n, f);
      if (f >= n) st.phase = "off";
    } else restPose(P0);
    if (snap.on) { const w = sm(0, 0.3, tt); blendPose(snap, P0, w, PC); if (w >= 1) snap.on = false; } else blendPose(P0, P0, 0, PC);
    if (st.phase === "off") PC.k = 0;
    const k = PC.k; st.k = k;
    const drawn = PC.ts > 0.02; T.p = drawn ? 1 : 0;
    for (const m of headMats) m.emissive.setRGB(0.9 * k, 0.32 * k, 0.05 * k);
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
    const f = k > 0 ? 1.4 * k : 0;
    if (f > 0) {
      const c = clock, fl = 1 + 0.12 * Math.sin(c * 17.3) + 0.08 * Math.sin(c * 31.7 + 1.1);
      flame.scale.set(f * (1 + 0.06 * Math.sin(c * 23.1)), f * fl, f * (1 + 0.06 * Math.sin(c * 19.7 + 2)));
      for (let i = 0; i < layers.length; i++) layers[i].m.rotation.y = c * (1.5 + i);
    } else flame.scale.setScalar(EPS);
    prop.updateMatrixWorld(true);
    prop.getWorldQuaternion(q1).invert(); flame.quaternion.copy(q1);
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
    H.lerp(PC.hr, a);
    if (PC.ow > 0) { gq.copy(PC.tq).multiply(gR0); gH.copy(gSC).applyQuaternion(gq); gH.subVectors(PC.tp, gH); H.lerp(gH, PC.ow); hq.slerp(gq, PC.ow); }
  };
  return T;
})();
window.__TORCH = __TORCH;
