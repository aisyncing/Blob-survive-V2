// Close-ups of the torch grab, drawn in daylight for clarity (shots only).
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
      const g = TO.group();
      const shot = (name, off, at) => {
        const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        const target = at || g.position.clone().add(V().set(0, 0.3, 0));
        const atW = torso.localToWorld(target.clone());
        const e = torso.localToWorld(V().set(...off));
        c.position.copy(e); c.lookAt(atW); c.fov = 32; c.updateProjectionMatrix();
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png");
        c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix();
      };
      shot("d_gun", [0.4, 0.9, 1.8], V().set(0, 0.8, 0));
      TO.light(); // by day so it's easy to see
      step(0.15); shot("d_reach", [1.4, 0.7, 1.3], V().set(0.3, 0.75, 0.2));
      step(0.15); shot("d_grab", [1.4, 0.7, 1.3], V().set(0.3, 0.75, 0.2));
      step(0.3); shot("d_emerge", [1.4, 0.9, 1.5], V().set(0.4, 0.9, 0.2));
      step(0.5); shot("d_ignite", [1.3, 1.3, 1.6], V().set(0.4, 1.2, 0.2));
      step(1.0); shot("d_lit", [1.3, 1.6, 1.6], V().set(0.5, 1.6, 0.2));
      N.go(1, 0); step(0.3); shot("d_lit_night", [1.3, 1.6, 1.6], V().set(0.5, 1.6, 0.2));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
