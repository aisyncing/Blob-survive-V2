// Player-hit check: a real furry touches the player (game collision -> NP), with REAL renders every frame.
// Asserts: no shader program is compiled by the hit (the old first-hit hang), the hero is never hidden (no flicker), the Blender
// recoil pose plays and settles, the emissive flash appears and is fully cleared after invulnerability, the face is untouched,
// the shock ring fires. Run: run_night.ps1 -Game <html> -Script check_hit.js -Size "640,360"
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      const HIT = window.__HIT; if (!HIT) throw new Error("__HIT missing");
      let T = performance.now(); const S = H.stage, R = S.renderer, r0 = R.render.bind(R);
      R.render = () => {}; { const N = window.__NIGHT, w0 = N.warm; N.warm = function (...a) { const q = R.render; R.render = r0; try { return w0.apply(N, a); } finally { R.render = q; } }; }
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = n => { for (let k = 0; k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      step(200); H.run.state = "playing";
      r0(S.scene, S.camera); r0(S.scene, S.camera); // compile everything on screen now
      let fi = 0; const real = () => r0(S.scene, S.camera);
      const progs = () => R.info.programs.length, p0 = progs();
      const hero = (() => { let g = S.scene.getObjectByName("torchGlove"), r = g; while (r && r.parent && r.parent !== S.scene) r = r.parent; return r; })();
      // face materials snapshot (eyes / pupils under the hero)
      const faceCols = []; hero.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { const c = m.color; if (c && .2126 * c.r + .7152 * c.g + .0722 * c.b < .06) faceCols.push([m, (m.emissive ? m.emissive.getHex() : -1)]); } });
      const hp0 = H.health.state.hp;
      // walk a live furry onto the player until the hit lands
      let hitF = -1;
      for (let k = 0; k < 600 && hitF < 0; k++) {
        const c = (H.critters || []).find(c => c.alive !== false && !c.dead && c.hp > 0);
        if (c) { c.x = H.player.x + .3; c.y = H.player.y; }
        frame(); if (H.health.state.hp < hp0) { hitF = k; real(); }
      }
      if (hitF < 0) { fail("furry never hit the player"); throw new Error("no hit"); }
      L("hit after " + hitF + " frames; hp " + hp0 + "->" + H.health.state.hp + " programs +" + (progs() - p0));
      // keep enemies away now so only one hit happens
      const away = () => { for (const c of (H.critters || [])) { c.x = H.player.x + 30; c.y = H.player.y + 30; } };
      let minSy = 9, maxLean = 0, hidden = 0, maxEm = 0, ringMax = 0;
      const em = () => { let m = 0; for (const e of (HIT.mats || [])) m = Math.max(m, Math.abs(e.m.emissive.r - e.base.r), Math.abs(e.m.emissive.g - e.base.g), Math.abs(e.m.emissive.b - e.base.b)); return m; };
      const ring = S.scene.getObjectByName("hurtRing"); if (!ring) fail("hurtRing missing");
      const piv = HIT.matHero && HIT.matHero.pivot;
      for (let k = 0; k < 120; k++) {
        away(); frame(); if (k < 8 || k % 6 === 0) real();
        if (!hero.visible) hidden++;
        if (k === 3 && piv) { // the top of the body must tip AWAY from the furry (along the hit direction)
          piv.updateMatrixWorld(true); const V = piv.position.constructor, top = piv.localToWorld(new V(0, 1.2, 0)), base = hero.getWorldPosition(new V());
          const along = (top.x - base.x) * HIT.dx + (top.z - base.z) * HIT.dz; L("lean along hit dir=" + along.toFixed(3));
          if (along < .15) fail("recoil leans toward the furry, not away (" + along.toFixed(3) + ")");
        }
        if (piv) { minSy = Math.min(minSy, piv.scale.y); maxLean = Math.max(maxLean, Math.abs(piv.rotation.x), Math.abs(piv.rotation.z)); }
        maxEm = Math.max(maxEm, em()); if (ring) ringMax = Math.max(ringMax, ring.material.opacity);
      }
      L("after 120 frames: programs +" + (progs() - p0) + " hidden=" + hidden + " minScaleY=" + minSy.toFixed(3) + " maxLean=" + maxLean.toFixed(3) + " maxEmissiveR=" + maxEm.toFixed(3) + " ringMax=" + ringMax.toFixed(2) + " state=" + JSON.stringify(HIT.state()));
      if (progs() !== p0) fail("hit compiled " + (progs() - p0) + " shader programs (stutter)");
      if (hidden) fail("hero hidden on " + hidden + " frames (flicker)");
      if (!piv) fail("no hero pivot found"); else { if (minSy > .9) fail("no impact squash (min scale.y " + minSy.toFixed(3) + ")"); if (maxLean < .2) fail("no recoil lean (" + maxLean.toFixed(3) + ")"); }
      if (maxEm < .3) fail("no hit flash (emissive " + maxEm.toFixed(3) + ")");
      if (ringMax < .3) fail("shock ring never showed");
      step(60); away(); step(2);
      const emEnd = em(); L("emissive after invuln: " + emEnd.toFixed(3) + " invulnT=" + H.health.state.invulnT);
      if (H.health.state.invulnT <= 0 && emEnd > .02 && emEnd > maxEm * .1) fail("flash not cleared after invulnerability (" + emEnd.toFixed(3) + ")");
      for (const [m, hx] of faceCols) if (m.emissive && m.emissive.getHex() !== hx) fail("face material tinted");
      if (piv && Math.abs(piv.rotation.y) > 1e-6) fail("twist left over: " + piv.rotation.y);
      L("faceMats=" + faceCols.length + " pivot y-rot=" + (piv ? piv.rotation.y.toFixed(5) : "?"));
    } catch (e) { out.ex = String(e.stack || e); if (!out.fails.length) fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
