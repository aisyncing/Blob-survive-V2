// Player hurt reaction (replaces the old whole-body visibility flicker).
// - Blender-authored recoil clip (hurt_anim.blend -> hurt_blender.json): lean away from the hit, impact squash, stretch-hop,
//   landing squash, elastic settle and a small twist. Layered on top of the hero's own pivot pose every frame.
// - Body flash through the toon materials' emissive colour only (no material/program change): white for a few frames, then a
//   red tint that fades. Invulnerability is shown as a soft warm pulse instead of hiding the hero.
// - Ground shock-ring at his feet and a camera punch in the hit direction. Everything is built and kept in the scene at load, so
//   the first hit compiles no shader.
// NEVER hide the hero root to show damage: it holds a point light, and changing the scene's light count recompiles every lit
// material (that was the first-hit hang).
var __HIT = (() => {
  const D = (typeof __HURT_DATA !== "undefined" ? __HURT_DATA : { fps: 60, frames: 1, ch: { lean: [0], sq: [0], hop: [0], push: [0], twist: [0] } });
  const FPS = D.fps, LAST = D.frames - 1, C = D.ch;
  const GAIN = { lean: .9, sq: 1, hop: 1, push: 1, twist: .8 };
  const H = { t: -1, fl: -1, dx: 0, dz: 1, side: 1, cam: { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0 }, ring: null, ringT: -1, mats: null, matHero: null, Col: null, add: { hero: null, x: 0, z: 0, y: 0, wx: NaN, wz: NaN, wy: NaN } };
  const samp = (a, f) => { const i = Math.floor(f), k = f - i; return i >= LAST ? a[LAST] : a[i] + (a[i + 1] - a[i]) * k; };
  let WHITE, RED, PULSE, TMP, Q = null, DV = null;
  H.init = (o) => {
    const { scene, Mesh, Basic, Ring, Col, V3, Quat } = o; H.Col = Col;
    if (V3 && Quat) { Q = new Quat(); DV = new V3(); }
    WHITE = new Col("#ffffff"); RED = new Col("#ff2346"); PULSE = new Col("#ff5a6e"); TMP = new Col();
    const m = new Basic({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
    const r = new Mesh(new Ring(.78, 1, 40), m);
    r.rotation.x = -Math.PI / 2; r.position.y = .06; r.renderOrder = 3; r.frustumCulled = false; r.name = "hurtRing";
    scene.add(r); H.ring = r; // stays visible (opacity 0) so its program exists from the first frame
  };
  // dx,dz: unit direction from the attacker to the player (world x, z)
  H.hit = (dx, dz, x, z) => {
    H.t = 1.5 / FPS; H.fl = 0; H.dx = dx; H.dz = dz; H.side = Math.random() < .5 ? -1 : 1;
    H.cam.vx += dx * 7; H.cam.vz += dz * 7;
    if (H.ring) { H.ringT = 0; H.ring.position.x = x; H.ring.position.z = z; }
  };
  const collect = (hero) => {
    const set = new Set(), face = new Set();
    // the face stays exactly as designed: eyes, pupils and any dark face detail are never tinted
    for (const list of [hero.d && hero.d.blink, hero.d && hero.d.look]) for (const o of (Array.isArray(list) ? list : [])) o && o.traverse && o.traverse(q => { if (q.isMesh) for (const mm of [].concat(q.material)) face.add(mm); });
    hero.pivot.traverse(o => {
      if (!o.isMesh) return;
      for (const mm of [].concat(o.material)) {
        if (!mm || !mm.emissive || mm.userData.noHurt || face.has(mm)) continue;
        const c = mm.color; if (c && .2126 * c.r + .7152 * c.g + .0722 * c.b < .06) continue;
        set.add(mm);
      }
    });
    H.mats = [...set].map(mm => ({ m: mm, base: mm.emissive.clone(), w: mm.emissive.clone() })); H.matHero = hero;
  };
  const tint = (amt, col) => {
    for (const e of H.mats) {
      if (!e.m.emissive.equals(e.w)) e.base.copy(e.m.emissive); // someone else (e.g. the beast glow) set it: that is the new base
      if (amt <= 0) e.m.emissive.copy(e.base); else e.m.emissive.copy(e.base).lerp(col, Math.min(1, amt));
      e.w.copy(e.m.emissive);
    }
  };
  H.reset = () => { H.t = -1; H.fl = -1; H.ringT = -1; if (H.ring) H.ring.material.opacity = 0; if (H.mats) tint(0, WHITE); H.cam.x = H.cam.z = H.cam.vx = H.cam.vz = 0; };
  // after the hero's own update. dtSim freezes during hitstop; dtReal keeps the flash and camera moving.
  H.post = (dtSim, dtReal, hero, invulnT) => {
    if (!hero || !hero.pivot) return;
    if (H.matHero !== hero) { if (H.mats) tint(0, WHITE); collect(hero); }
    const pv = hero.pivot, A = H.add;
    // undo last frame's additions to the channels the hero update does not rewrite every frame (gumdrop's anim does, others don't)
    if (A.hero === hero) {
      if (pv.position.x === A.wx) pv.position.x -= A.x;
      if (pv.position.z === A.wz) pv.position.z -= A.z;
      if (pv.rotation.y === A.wy) pv.rotation.y -= A.y;
    }
    A.hero = hero; A.x = A.z = A.y = 0;
    if (H.t >= 0) {
      H.t += dtSim; const f = H.t * FPS;
      if (f >= LAST) H.t = -1;
      else {
        const L = samp(C.lean, f) * GAIN.lean, S = samp(C.sq, f) * GAIN.sq, Y = samp(C.hop, f) * GAIN.hop, P = samp(C.push, f) * GAIN.push, T = samp(C.twist, f) * GAIN.twist;
        // the pivot lives under the aim-turned group: bring the world push direction into its parent's frame
        let lx = H.dx, lz = H.dz;
        if (pv.parent && Q) { pv.parent.getWorldQuaternion(Q).invert(); DV.set(H.dx, 0, H.dz).applyQuaternion(Q); const m = Math.hypot(DV.x, DV.z) || 1; lx = DV.x / m; lz = DV.z / m; }
        // lean: top of the body tips along the push direction (rotation.x tips toward +z, -rotation.z tips toward +x)
        pv.rotation.x += L * lz; pv.rotation.z += -L * lx;
        pv.scale.x *= 1 + S * .55; pv.scale.z *= 1 + S * .55; pv.scale.y *= 1 - S;
        pv.position.y += Y;
        A.x = lx * P; A.z = lz * P; A.y = T * H.side;
        pv.position.x += A.x; pv.position.z += A.z; pv.rotation.y += A.y;
      }
    }
    A.wx = pv.position.x; A.wz = pv.position.z; A.wy = pv.rotation.y;
    // flash: ~3 frames white, then red fading out; afterwards a soft pulse while invulnerable
    let amt = 0, col = WHITE;
    if (H.fl >= 0) {
      H.fl += dtReal;
      if (H.fl < .055) { amt = .85; col = WHITE; }
      else { const k = Math.exp(-(H.fl - .055) / .13); amt = .75 * k; col = RED; if (k < .02) H.fl = -1; }
    }
    if (invulnT > 0 && H.fl < 0) {
      const fade = Math.min(1, invulnT / .25), p = .5 + .5 * Math.sin(performance.now() / 1000 * Math.PI * 2 * 4.5);
      amt = .32 * p * fade; col = PULSE;
    }
    tint(amt, col);
    // ground shock-ring
    if (H.ring) {
      if (H.ringT >= 0) {
        H.ringT += dtReal; const k = H.ringT / .32;
        if (k >= 1) { H.ringT = -1; H.ring.material.opacity = 0; }
        else { const e = 1 - Math.pow(1 - k, 3); H.ring.scale.setScalar(.45 + 1.25 * e); H.ring.material.opacity = .75 * (1 - k); }
      }
    }
    // camera punch spring (critically-damped-ish)
    const c = H.cam, dt = Math.min(dtReal, 1 / 30);
    c.vx += (-240 * c.x - 22 * c.vx) * dt; c.vz += (-240 * c.z - 22 * c.vz) * dt; c.x += c.vx * dt; c.z += c.vz * dt;
  };
  H.camOn = (cam) => { H.cam.ax = H.cam.x * .55; H.cam.az = H.cam.z * .55; cam.position.x += H.cam.ax; cam.position.z += H.cam.az; };
  H.camOff = (cam) => { cam.position.x -= H.cam.ax; cam.position.z -= H.cam.az; H.cam.ax = H.cam.az = 0; };
  H.state = () => ({ t: H.t, fl: H.fl, ringT: H.ringT, mats: H.mats ? H.mats.length : 0, cam: [H.cam.x, H.cam.z] });
  return H;
})();
window.__HIT = __HIT;
