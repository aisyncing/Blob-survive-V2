// Screenshots of the new hurt reaction: close side view + the real game camera, at frames after a furry hits from his left.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    try {
      const HIT = window.__HIT; let T = performance.now();
      const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (let k = 0; k < 200; k++) frame(); H.run.state = "playing";
      const P = H.player, V3 = S.camera.position.constructor;
      const side = (name) => { const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        c.position.set(P.x, 1.5, P.y + 5.2); c.lookAt(new V3(P.x, .75, P.y)); c.fov = 28; c.updateProjectionMatrix();
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png"); c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix(); };
      const front = (name) => { const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        c.position.set(P.x, 1.5, P.y - 5.2); c.lookAt(new V3(P.x, .75, P.y)); c.fov = 28; c.updateProjectionMatrix();
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png"); c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix(); };
      const game = (name) => { HIT.camOn(S.camera); render0.call(R, S.scene, S.camera); HIT.camOff(S.camera); out.shots[name] = R.domElement.toDataURL("image/png"); };
      const away = () => { for (const c of (H.critters || [])) { c.x = P.x + 30; c.y = P.y + 30; } };
      away(); for (let k = 0; k < 4; k++) frame(); side("h_00_before"); front("f_00");
      const hp0 = H.health.state.hp; let hit = false;
      for (let k = 0; k < 600 && !hit; k++) { const c = (H.critters || []).find(c => c.hp > 0); if (c) { c.x = P.x + .35; c.y = P.y; } frame(); hit = H.health.state.hp < hp0; }
      if (!hit) throw new Error("no hit");
      away(); side("h_01_impact"); front("f_01"); game("g_01_impact");
      const at = [2, 4, 7, 10, 14, 20, 40]; let f = 0;
      for (const n of at) { while (f < n) { away(); frame(); f++; } side("h_" + String(n + 1).padStart(2, "0")); if (n === 4 || n === 40) front("f_" + String(n + 1).padStart(2, "0")), game("g_" + String(n + 1).padStart(2, "0")); }
      out.log.push("state " + JSON.stringify(HIT.state()));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
