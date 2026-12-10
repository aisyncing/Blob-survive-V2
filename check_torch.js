// Torch check (body-origin version, no lighter). Numeric run:
//   powershell -ExecutionPolicy Bypass -File run_night.ps1 -Game <html> -Script check_torch.js -Size "640,360"
// Shots (F) are a separate run: add -Extra 'window.__SHOTS=1;' -OutDir shots_torch
// A: reaching in, hand opens, torch still hidden (ts~0). B: grabbed (mg=1, ow=1). C: drawn past hip height, auto-ignited (k>0).
// D: lit, raised, fire + reload still work. E: douse -> torch disappears back inside him, hand back on the gun. F: reset mid-draw.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [], shots: {} };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      const N = window.__NIGHT, TO = window.__TORCH;
      if (!TO) { fail("__TORCH undefined"); throw new Error("no __TORCH"); }
      let T = performance.now();
      const S = H.stage, R = S.renderer, render0 = R.render;
      R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      const step = sec => { for (let k = 0, n = Math.round(sec * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "test");
      step(0.5); H.run.state = "idle";
      H.player.x = 0; H.player.y = 0; H.player.vx = H.player.vy = 0;
      step(0.5);
      const hero = H.heroes[H.state().selected], torso = hero.torso, A = hero.__arms;
      if (!A) throw new Error("hero has no __arms");
      const gl = () => A.sides[0].gl.position.clone(); // torch hand = his left (arm 0)
      const V = () => new torso.position.constructor();
      const wpos = o => { o.updateWorldMatrix(true, false); return o.getWorldPosition(V()); };
      const tl = o => torso.worldToLocal(wpos(o));
      const f3 = v => [v.x, v.y, v.z].map(x => x.toFixed(2)).join(",");
      const grip = gl(); L("grip=" + f3(grip));
      const prop = TO.group(), anchor = TO.anchor();
      { const gun = tl(hero.set[0].mg.group.children[0]); L("gun=" + f3(gun)); if (!(gun.x < 0)) fail("gun not on his right (-x): " + f3(gun)); }
      // day: the torch is hidden inside his body (scale ~0), not visible as a shape, flame off
      if (TO.state.phase !== "off") fail("day: phase " + TO.state.phase);
      if (!(prop.scale.x < 0.02)) fail("day: torch not hidden, scale=" + prop.scale.x.toFixed(3));
      if (N.torchK !== 0 || N.torch.intensity !== 0) fail("day: light on");
      if (torso.scale.x < 0) fail("body/face got mirrored");

      const shot = (name, cam) => {
        if (!window.__SHOTS) return;
        const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        if (cam) { const e = torso.localToWorld(V().set(...cam.eye)), t = torso.localToWorld(V().set(...cam.at)); c.position.copy(e); c.lookAt(t); c.fov = cam.fov || 40; c.updateProjectionMatrix(); }
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png");
        c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix();
      };
      const close = { eye: [-0.6, 2.3, 4.6], at: [-0.5, 1.8, 0], fov: 45 };

      // A: his left hand reaches into his body; the torch is still hidden
      N.go(1, 0); TO.light();
      step(0.3);
      L("A phase=" + TO.state.phase + " ts=" + prop.scale.x.toFixed(3) + " mo=" + TO.glove.morphTargetInfluences[0].toFixed(2) + " glove=" + f3(gl()) + " moved=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "lighting") fail("A: phase " + TO.state.phase);
      if (!(gl().distanceTo(grip) > 0.2)) fail("A: glove moved only " + gl().distanceTo(grip).toFixed(3));
      if (!(prop.scale.x < 0.4)) fail("A: torch shown too early, scale=" + prop.scale.x.toFixed(3));
      shot("torch_reach", close);
      // B: the fingers have closed round the handle and the hand is locked to it
      step(0.25);
      L("B mg=" + TO.glove.morphTargetInfluences[1].toFixed(2) + " drawn=" + TO.p + " d(hand,torchpos)=" + gl().distanceTo(tl(prop)).toFixed(3));
      if (TO.glove.morphTargetInfluences[1] < 0.9) fail("B: fingers not closed, mg=" + TO.glove.morphTargetInfluences[1]);
      if (gl().distanceTo(tl(prop)) > 0.35) fail("B: hand not locked to the torch, d=" + gl().distanceTo(tl(prop)).toFixed(3));
      shot("torch_grab", close);
      // C: drawn out and past hip height -- it should have auto-ignited by itself, no separate lighter step
      step(0.5);
      const fy = wpos(anchor).y, hipTp = tl(prop);
      L("C phase=" + TO.state.phase + " k=" + TO.state.k.toFixed(2) + " scale=" + prop.scale.x.toFixed(2) + " torchpos=" + f3(hipTp));
      if (!(TO.state.k > 0.01)) fail("C: did not auto-ignite on the way up, k=" + TO.state.k);
      if (!(prop.scale.x > 0.9)) fail("C: torch not fully emerged, scale=" + prop.scale.x.toFixed(2));
      shot("torch_ignite", close);
      // D: fully lit and raised
      step(1.2);
      L("D phase=" + TO.state.phase + " k=" + TO.state.k + " torchK=" + N.torchK + " flameY=" + fy.toFixed(2) + " light=" + f3(N.torch.position) + " I=" + N.torch.intensity.toFixed(1));
      if (TO.state.phase !== "lit") fail("D: phase " + TO.state.phase);
      if (TO.state.k !== 1) fail("D: k " + TO.state.k);
      if (N.torchK !== 1) fail("D: torchK " + N.torchK);
      if (!(wpos(anchor).y >= 1.0)) fail("D: flame y " + wpos(anchor).y.toFixed(2));
      if (wpos(anchor).distanceTo(N.torch.position) > 0.15) fail("D: light not at the flame");
      if (!(N.torch.intensity > 0)) fail("D: light off");
      shot("torch_lit", close);
      // E: fire and reload while lit
      const inner = hero.set[0].mg.group.children[0];
      const e0 = out.errs.length; let z0 = inner.position.z, kicked = false, magSeen = false, reloading = false;
      for (let n = 0; n < 4; n++) { try { H.shoot(); } catch (e) { fail("E: shoot threw " + e); } hero.fire(); frame(); if (Math.abs(inner.position.z - z0) > 0.01) kicked = true; step(0.2); }
      H.gun.state.ammo = 0; H.gun.state.cooldown = 0;
      for (let n = 0; n < 240; n++) { frame(); if (H.gun.reloading) reloading = true; if (A.mag.visible) magSeen = true; }
      L("E kicked=" + kicked + " reloading=" + reloading + " magSeen=" + magSeen + " phase=" + TO.state.phase);
      if (out.errs.length !== e0) fail("E: errors " + out.errs.slice(e0));
      if (!kicked) fail("E: gun did not recoil");
      if (!reloading || !magSeen) fail("E: reload path did not run (reloading=" + reloading + " mag=" + magSeen + ")");
      if (TO.state.phase !== "lit") fail("E: torch not lit after fire/reload");
      shot("torch_night_game", null);
      // F: douse -> flame out, torch disappears back inside him, hand back on the gun
      N.go(0, 2); TO.douse();
      step(0.15); const smokeOp = TO.smokeMat.opacity;
      step(1.0);
      L("F phase=" + TO.state.phase + " k=" + TO.state.k + " smoke=" + smokeOp.toFixed(2) + " scale=" + prop.scale.x.toFixed(3) + " glove=" + f3(gl()) + " d=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "off") fail("F: phase " + TO.state.phase);
      if (!(smokeOp > 0.1)) fail("F: no smoke puff");
      if (!(prop.scale.x < 0.02)) fail("F: torch not hidden again, scale=" + prop.scale.x.toFixed(3));
      if (gl().distanceTo(grip) > 0.05) fail("F: glove " + gl().distanceTo(grip).toFixed(3) + " from grip");
      if (N.torchK !== 0) fail("F: torchK " + N.torchK);
      shot("torch_day_hidden", close);
      // G: reset during lighting
      N.go(1, 0); TO.light(); step(0.3); TO.reset(); step(1 / 60);
      L("G phase=" + TO.state.phase + " k=" + TO.state.k + " d=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "off" || TO.state.k !== 0) fail("G: not off");
      if (gl().distanceTo(grip) > 0.05) fail("G: glove not back on the grip");
      // game reset paths
      N.go(0, 0); step(0.2);
      TO.light(); step(0.5); H.startRun(); if (TO.state.phase !== "off") fail("restart: torch not reset");
      H.tutorial.skip(); TO.light(); step(0.5); H.endRun(); if (TO.state.phase !== "off") fail("game over: torch not reset");
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
