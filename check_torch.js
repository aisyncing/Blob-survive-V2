// Torch check (Task 4b, holster version). Numeric run:
//   powershell -ExecutionPolicy Bypass -File run_night.ps1 -Game <html> -Script check_torch.js -Size "640,360"
// Shots (F) are a separate run: add -Extra 'window.__SHOTS=1;' -OutDir shots_torch
// A lighting at 0.75 s, B lit at 1.6 s, C fire + reload while lit, D douse -> holstered, E reset during lighting, F shots.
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
      // gun in the RIGHT hand (-x), free/torch hand on the LEFT (+x); body and face not mirrored
      { const gun = tl(hero.set[0].mg.group.children[0]);
        L("gun=" + f3(gun) + " torchHandGrip=" + f3(grip));
        if (!(gun.x < 0)) fail("gun not on his right (-x): " + f3(gun)); }
      const prop = TO.group(), anchor = TO.anchor();
      const belt = TO.P.belt, onBelt = () => { const p = prop.position; return prop.parent === torso && Math.hypot(p.x - belt[0], p.y - belt[1], p.z - belt[2]) < 0.02; };
      // day: the unlit torch hangs on the belt, visible, flame out
      if (TO.state.phase !== "off") fail("day: phase " + TO.state.phase);
      if (!prop.visible || !onBelt()) fail("day: prop not on the belt (visible=" + prop.visible + " pos=" + f3(prop.position) + ")");
      { const hip = tl(prop); L("day prop torso-local=" + f3(hip)); if (!(hip.x > 0.45 && hip.y > 0.25 && hip.y < 0.7)) fail("day: prop not at the LEFT hip " + f3(hip)); }
      if (N.torchK !== 0 || N.torch.intensity !== 0) fail("day: light on");

      N.go(1, 0);
      const shot = (name, cam) => {
        if (!window.__SHOTS) return;
        const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        if (cam) { const e = torso.localToWorld(V().set(...cam.eye)), t = torso.localToWorld(V().set(...cam.at)); c.position.copy(e); c.lookAt(t); c.fov = cam.fov || 40; c.updateProjectionMatrix(); }
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png");
        c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix();
      };
      const close = { eye: [-0.6, 2.3, 4.6], at: [-0.5, 1.8, 0], fov: 45 };

      // A
      TO.light(2.1); step(0.75);
      L("A phase=" + TO.state.phase + " k=" + TO.state.k.toFixed(3) + " glove=" + f3(gl()) + " moved=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "lighting") fail("A: phase " + TO.state.phase);
      if (!(TO.state.k >= 0 && TO.state.k < 1)) fail("A: k " + TO.state.k);
      if (!(gl().distanceTo(grip) > 0.3)) fail("A: glove moved only " + gl().distanceTo(grip).toFixed(3));
      if (N.anchor !== anchor) fail("A: night anchor is not the flame anchor");
      step(0.45); // ~1.2 s: the lighter is up at the torch head, flame on
      L("lighter W=" + JSON.stringify(TO.W) + " lighterScale=" + TO.lighter.scale.x.toFixed(2));
      if (!(TO.W.g > 0.9 && TO.W.lf > 0.9)) fail("lighter: not up and lit at 1.2 s");
      { const lp = TO.lighter.position, hd = new torso.position.constructor(0, 0.64, 0).applyQuaternion(prop.quaternion).add(prop.position);
        L("lighter-head=" + lp.distanceTo(hd).toFixed(2)); if (lp.distanceTo(hd) > 0.35) fail("lighter: not at the torch head (" + lp.distanceTo(hd).toFixed(2) + ")"); }
      shot("torch_lighter", close);
      step(0.4); // ~1.6 s: flame about half
      L("F k=" + TO.state.k.toFixed(2)); shot("torch_k05", close);
      // B
      step(0.6);
      const fy = wpos(anchor).y;
      L("B phase=" + TO.state.phase + " k=" + TO.state.k + " torchK=" + N.torchK + " flameY=" + fy.toFixed(2) + " light=" + f3(N.torch.position) + " I=" + N.torch.intensity.toFixed(1));
      if (TO.state.phase !== "lit") fail("B: phase " + TO.state.phase);
      if (TO.state.k !== 1) fail("B: k " + TO.state.k);
      if (N.torchK !== 1) fail("B: torchK " + N.torchK);
      if (!(fy >= 2.3)) fail("B: flame y " + fy.toFixed(2));
      if (wpos(anchor).distanceTo(N.torch.position) > 0.15) fail("B: light not at the flame");
      if (!(N.torch.intensity > 0)) fail("B: light off");
      shot("torch_lit", close);
      // C: fire and reload while lit
      const inner = hero.set[0].mg.group.children[0];
      const e0 = out.errs.length; let z0 = inner.position.z, kicked = false, magSeen = false, reloading = false;
      for (let n = 0; n < 4; n++) { try { H.shoot(); } catch (e) { fail("C: shoot threw " + e); } hero.fire(); frame(); if (Math.abs(inner.position.z - z0) > 0.01) kicked = true; step(0.2); }
      H.gun.state.ammo = 0; H.gun.state.cooldown = 0;
      for (let n = 0; n < 240; n++) { frame(); if (H.gun.reloading) reloading = true; if (A.mag.visible) magSeen = true; }
      L("C kicked=" + kicked + " reloading=" + reloading + " magSeen=" + magSeen + " phase=" + TO.state.phase);
      if (out.errs.length !== e0) fail("C: errors " + out.errs.slice(e0));
      if (!kicked) fail("C: gun did not recoil");
      if (!reloading || !magSeen) fail("C: reload path did not run (reloading=" + reloading + " mag=" + magSeen + ")");
      if (TO.state.phase !== "lit") fail("C: torch not lit after fire/reload");
      shot("torch_night_game", null);
      // D: douse -> flame out, torch back on the belt, hand on the gun
      N.go(0, 2); TO.douse(1.2); step(0.15); // dawn, as the game does it
      const smokeOp = TO.smokeMat.opacity;
      step(1.1);
      L("D phase=" + TO.state.phase + " k=" + TO.state.k + " smoke=" + smokeOp.toFixed(2) + " prop=" + f3(prop.position) + " glove=" + f3(gl()) + " d=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "off") fail("D: phase " + TO.state.phase);
      if (!(smokeOp > 0.1)) fail("D: no smoke puff");
      if (!prop.visible || !onBelt()) fail("D: prop not on the belt");
      if (gl().distanceTo(grip) > 0.05) fail("D: glove " + gl().distanceTo(grip).toFixed(3) + " from grip");
      if (N.torchK !== 0) fail("D: torchK " + N.torchK);
      // E: reset during lighting
      N.go(1, 0); TO.light(2.1); step(0.6); TO.reset(); step(1 / 60);
      L("E phase=" + TO.state.phase + " k=" + TO.state.k + " d=" + gl().distanceTo(grip).toFixed(3));
      if (TO.state.phase !== "off" || TO.state.k !== 0) fail("E: not off");
      if (!prop.visible || !onBelt()) fail("E: prop not on the belt");
      if (gl().distanceTo(grip) > 0.05) fail("E: glove not back on the grip");
      // F: day close-up of the holstered torch
      N.go(0, 0); step(0.2);
      shot("torch_day_belt", { eye: [2.8, 1.1, 1.8], at: [0.5, 0.75, 0], fov: 40 });
      // game reset paths
      TO.light(1.5); step(1); H.startRun(); if (TO.state.phase !== "off") fail("restart: torch not reset");
      H.tutorial.skip(); TO.light(1.5); step(1); H.endRun(); if (TO.state.phase !== "off") fail("game over: torch not reset");
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
