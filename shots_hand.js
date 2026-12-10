// Close-ups of the left hand grabbing and holding the torch (shots only). run_night.ps1 -Script shots_hand.js -OutDir shots_torch
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    try {
      const N = window.__NIGHT, TO = window.__TORCH; let T = performance.now();
      const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "t"); step(0.5); H.run.state = "idle"; step(0.5);
      const hero = H.heroes[H.state().selected], torso = hero.torso, V = () => new torso.position.constructor();
      const g = TO.glove; if (!g) throw new Error("no glove");
      const shot = (name, off) => {
        const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        g.updateWorldMatrix(true, false); const at = g.getWorldPosition(V()).add(V().set(0, 0.05, 0));
        const e = torso.localToWorld(V().set(...off)).sub(torso.getWorldPosition(V())).add(at);
        c.position.copy(e); c.lookAt(at); c.fov = 30; c.updateProjectionMatrix();
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png");
        c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix();
      };
      shot("hand_gun", [0.4, 0.6, 1.6]);
      TO.light(2.1); // by day so the hand is easy to see
      step(0.2); shot("hand_reach", [1.6, 0.4, 1.0]);
      step(0.13); shot("hand_open", [1.6, 0.4, 1.0]);
      step(0.12); shot("hand_grab", [1.6, 0.4, 1.0]);
      step(0.5); shot("hand_hold", [1.7, 0.5, 0.6]);
      step(1.4); shot("hand_lit", [1.2, 0.2, 1.4]);
      N.go(1, 0); step(0.3); shot("hand_lit_night", [1.2, 0.2, 1.4]);
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
