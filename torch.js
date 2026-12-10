// Hand-held fire torch. Defines global __TORCH. Library classes come in through init(opts) so this file has no imports:
// opts = { Group, Mesh, Basic: MeshBasicMaterial, toon: (color, opts) => toon material, Cyl: CylinderGeometry, Cone: ConeGeometry,
//          Sph: SphereGeometry, Torus: TorusGeometry, V3: Vector3, Q: Quaternion, Col: Color }
// By day the unlit torch hangs on the hero's belt (free-hand side, arm index 1). light(): the hand reaches to the hip (0-0.35 s),
// draws the torch and raises it (0.35-0.7 s), sparks fly (0.7-0.9 s), the flame grows (0.9-1.5 s). douse() reverses it.
// PERFORMANCE: every mesh and material is created at load and stays visible (scale ~0 / opacity 0 when not shown), so its
// shader program is built by day and by __NIGHT.warm; nothing at dusk or dawn changes a program, a light count or a shadow flag.
var __TORCH = (function () {
  const T = { state: { phase: "off", k: 0 }, ready: false, p: 0 };
  let O, prop, flame, anchor, head, headMat, loop, layers = [], sparks = [], smoke = [], hero = null;
  let tt = 0, dur = 1.5, ddur = 1, pend = -1, pendDur = 1.5, smokeT = -1, clock = 0, v1, v2, v3, q1, q2, qBelt, qUp, Y;
  const EPS = 1e-4, ln = (x, a, b) => Math.max(a, Math.min(b, x));
  const sm = (a, b, x) => { const k = ln((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  // torso-local poses (+z = front, free hand on -x). The torch's local origin is where the fist holds it.
  const P = {
    belt: [-0.72, 0.42, 0.1], beltDir: [-0.3, 1, -0.22], beltEl: [-0.84, 0.64, 0.02],
    up: [-0.66, 1.95, 0.27], upDir: [-0.2, 1, 0.02], upEl: [-0.95, 1.4, 0.15],
  };
  T.P = P;
  T.init = function (opts) {
    O = opts; v1 = new O.V3(); v2 = new O.V3(); v3 = new O.V3(); q1 = new O.Q(); q2 = new O.Q(); Y = new O.V3(0, 1, 0);
    qBelt = new O.Q().setFromUnitVectors(Y, new O.V3(...P.beltDir).normalize());
    qUp = new O.Q().setFromUnitVectors(Y, new O.V3(...P.upDir).normalize());
    T.build(); T.ready = true;
  };
  const mesh = (g, m) => { const o = new O.Mesh(g, m); o.castShadow = false; o.receiveShadow = false; return o; };
  T.build = function () {
    if (prop) return { group: prop, flame, anchor };
    prop = new O.Group(); prop.name = "torch";
    const wood = O.toon("#5a3418"), dark = O.toon("#3b2210");
    // handle: slightly tapered, with a darker pommel at the bottom
    const h = mesh(new O.Cyl(0.05, 0.038, 0.78, 8), wood); h.position.y = 0.24; prop.add(h);
    const pm = mesh(new O.Sph(0.05, 8, 6), dark); pm.position.y = -0.15; pm.scale.y = 0.7; prop.add(pm);
    // wrapped head: a fat cloth bundle with two binding bands
    headMat = O.toon("#3a2a1c", { emissive: "#000000" });
    head = mesh(new O.Cyl(0.085, 0.065, 0.2, 9), headMat); head.position.y = 0.64; prop.add(head);
    const cap = mesh(new O.Sph(0.085, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), headMat); cap.position.y = 0.74; cap.scale.y = 0.45; prop.add(cap);
    const band = O.toon("#22160c");
    for (const y of [0.58, 0.69]) { const b = mesh(new O.Torus(0.083, 0.014, 5, 12), band); b.rotation.x = Math.PI / 2; b.position.y = y; prop.add(b); }
    anchor = new O.Group(); anchor.name = "torchFlameAnchor"; anchor.position.y = 0.76; prop.add(anchor);
    // flame: additive cone layers, kept upright in the world by update(); always visible, scaled to ~0 when out
    flame = new O.Group(); anchor.add(flame);
    const add = (c, o) => new O.Basic({ color: c, transparent: true, opacity: o, blending: 2, depthWrite: false, fog: false });
    const spec = [["#ff5a12", 0.55, 0.15, 0.48], ["#ff8a1c", 0.8, 0.11, 0.38], ["#ffe08a", 0.95, 0.06, 0.24]];
    for (const [c, o, r, hgt] of spec) {
      const g = new O.Cone(r, hgt, 10, 1, true); g.translate(0, hgt / 2 - 0.03, 0);
      const m = mesh(g, add(c, o)); m.renderOrder = 3; flame.add(m); layers.push({ m, hgt });
      const b = mesh(new O.Sph(r * 0.95, 10, 6), m.material); b.scale.y = 0.6; b.renderOrder = 3; flame.add(b);
    }
    flame.scale.setScalar(EPS);
    // sparks: tiny additive beads around the head
    const sm8 = add("#ffd27a", 1), sg = new O.Sph(0.018, 5, 4);
    for (let i = 0; i < 8; i++) { const s = mesh(sg, sm8); s.scale.setScalar(EPS); s.renderOrder = 4; anchor.add(s); sparks.push({ m: s, v: new O.V3() }); }
    // smoke puff on douse: grey translucent balls, opacity 0 when idle (still drawn so the program exists)
    const smat = new O.Basic({ color: "#8a8580", transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 5; i++) { const s = mesh(new O.Sph(0.07, 8, 6), smat); s.scale.setScalar(EPS); anchor.add(s); smoke.push(s); }
    T.smokeMat = smat;
    // leather belt loop the torch hangs in (stays on the belt when the torch is drawn)
    loop = mesh(new O.Torus(0.065, 0.02, 6, 12), O.toon("#4a2a14"));
    loop.quaternion.setFromUnitVectors(new O.V3(0, 0, 1), new O.V3(...P.beltDir).normalize());
    loop.position.set(...P.belt).addScaledVector(new O.V3(...P.beltDir).normalize(), 0.12);
    T.loop = loop;
    return { group: prop, flame, anchor };
  };
  T.anchor = () => anchor;
  T.group = () => prop;
  // light(seconds, delay): starts after delay seconds (dusk darkens first)
  T.light = function (seconds, delay) {
    const s = seconds > 0 ? seconds : 1.5, st = T.state;
    if (delay > 0) { pend = delay; pendDur = s; return; }
    pend = -1; dur = s;
    if (st.phase === "lit" || st.phase === "lighting") return;
    if (st.phase === "dousing") { const p = T.p; tt = Math.min(p, 0.9) * dur / 1.5; st.phase = "lighting"; return; }
    st.phase = "lighting"; tt = 0;
  };
  T.douse = function (seconds) {
    const st = T.state; pend = -1; ddur = seconds > 0 ? seconds : 1;
    if (st.phase === "off" || st.phase === "dousing") return;
    // start the reverse from the current pose
    const p = T.p; let u;
    if (p >= 0.7) u = (1 - st.k) * 0.25; else if (p >= 0.35) u = 0.25 + (0.7 - p); else u = 0.6 + (0.35 - p);
    if (st.k > 0.05) smokeT = 0;
    st.phase = "dousing"; tt = u * ddur;
  };
  T.reset = function () {
    T.state.phase = "off"; T.state.k = 0; T.p = 0; tt = 0; pend = -1; smokeT = -1;
    if (T.ready) apply(0, 0, 0);
    const N = window.__NIGHT; if (N && N.ready) { N.setAnchor(null); N.setTorchK(null); }
  };
  // pose time p (on the 1.5 s lighting timeline), flame k, spark time sp (-1 = none)
  let sp = -1;
  function apply(p, k, dt) {
    T.p = p; T.state.k = k;
    if (headMat) headMat.emissive.setRGB(0.9 * Math.max(k, sp >= 0 ? 0.4 : 0), 0.32 * Math.max(k, sp >= 0 ? 0.4 : 0), 0.05 * k);
  }
  T.update = function (dt, h) {
    if (!T.ready) return;
    clock += dt;
    const st = T.state;
    if (pend >= 0) { pend -= dt; if (pend < 0) { pend = -1; T.light(pendDur); } }
    let p = 0, k = 0; sp = -1;
    if (st.phase === "lighting") {
      tt += dt; const x = tt * 1.5 / dur;
      p = Math.min(x, 1.5); k = sm(0.9, 1.5, x);
      if (x >= 0.7 && x < 0.9) sp = (x - 0.7) / 0.2;
      if (x >= 1.5) { st.phase = "lit"; p = 1.5; k = 1; }
    } else if (st.phase === "lit") { p = 1.5; k = 1; }
    else if (st.phase === "dousing") {
      tt += dt; const u = tt / ddur;
      if (u < 0.25) { p = 0.9; k = 1 - u / 0.25; }
      else if (u < 0.6) p = 0.7 - (u - 0.25);
      else if (u < 0.95) p = Math.max(0, 0.35 - (u - 0.6));
      if (u >= 1) { st.phase = "off"; p = 0; k = 0; }
    }
    apply(p, k, dt);
    // attach to the current hero (no program change: reparenting only)
    const torso = h && h.torso, armed = !!(h && h.__arms);
    if (torso && prop.parent !== torso) { torso.add(prop); torso.add(loop); }
    hero = h;
    prop.visible = loop.visible = armed; // heroes without arms (no hand to hold it) do not show the prop
    if (!armed || p < 0.35) { prop.position.set(...P.belt); prop.quaternion.copy(qBelt); }
    // the hand pose (and the in-hand transform) are written by arm() inside __arms
    // flame: upright in the world, flickering
    const f = k > 0 ? 1.4 * k : 0; // 1.4: reads at the game camera distance
    if (f > 0) {
      const c = clock, fl = 1 + 0.12 * Math.sin(c * 17.3) + 0.08 * Math.sin(c * 31.7 + 1.1);
      flame.scale.set(f * (1 + 0.06 * Math.sin(c * 23.1)), f * fl, f * (1 + 0.06 * Math.sin(c * 19.7 + 2)));
      for (let i = 0; i < layers.length; i++) layers[i].m.rotation.y = c * (1.5 + i);
    } else flame.scale.setScalar(EPS);
    prop.updateMatrixWorld(true);
    prop.getWorldQuaternion(q1).invert(); flame.quaternion.copy(q1);
    // sparks
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      if (sp >= 0 && sp < 1) {
        if (s.m.scale.x < 0.01) { s.m.position.set(0, 0, 0); s.v.set(Math.random() - 0.5, 0.6 + Math.random(), Math.random() - 0.5).multiplyScalar(1.4); }
        s.m.position.addScaledVector(s.v, dt); s.v.y -= 3 * dt;
        s.m.scale.setScalar(Math.max(EPS, 1.4 * (1 - sp) * (0.5 + 0.5 * Math.sin(clock * 60 + i))));
      } else s.m.scale.setScalar(EPS);
    }
    // smoke
    if (smokeT >= 0) {
      smokeT += dt; const a = smokeT / 0.9;
      if (a >= 1) { smokeT = -1; T.smokeMat.opacity = 0; for (const s of smoke) s.scale.setScalar(EPS); }
      else {
        T.smokeMat.opacity = 0.55 * (1 - a);
        smoke.forEach((s, i) => { const r = 0.6 + 1.6 * a; s.scale.setScalar(r * (0.8 + 0.1 * i)); s.position.set(0.05 * Math.sin(i * 2.1) * (1 + 3 * a), 0.05 + a * (0.35 + 0.06 * i), 0.05 * Math.cos(i * 2.1) * (1 + 3 * a)); });
      }
    }
    // the night light follows the flame while the torch is in the hand; its intensity follows the flame curve
    const N = window.__NIGHT;
    if (N && N.ready) {
      N.setAnchor(armed && p >= 0.35 ? anchor : null);
      if (st.phase !== "off" || pend >= 0 || N.target === 0) N.setTorchK(k);
      else N.setTorchK(null);
    }
  };
  // called from __arms for every arm of every hero, after the hero's own armFx; only arm 1 of the hero holding the torch
  T.arm = function (i, S, el, H, hq, h) {
    if (!T.ready || i !== 1 || h !== hero || h.torso !== prop.parent) return;
    const p = T.p; if (!(p > 0)) return;
    const a = sm(0, 0.35, p), b = sm(0.35, 0.7, p);
    // hand: grip -> belt (reach) -> raised; elbow follows
    v1.set(...P.belt); H.lerp(v1, a); v2.set(...P.up); H.lerp(v2, b);
    v1.set(...P.beltEl); el.lerp(v1, a * (1 - b)); v2.set(...P.upEl); el.lerp(v2, b);
    if (b > 0) { const bob = 0.015 * Math.sin(clock * 3.1) * b; H.y += bob; }
    // fist turns so the knuckles face out while holding the torch up
    q2.setFromAxisAngle(Y, 0.6 * b); hq.multiply(q2);
    if (p >= 0.35) { prop.position.copy(H); prop.quaternion.copy(qBelt).slerp(qUp, b); }
  };
  return T;
})();
window.__TORCH = __TORCH;
