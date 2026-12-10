(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    try {
      const N = window.__NIGHT, TO = window.__TORCH; let T = performance.now();
      const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "t"); step(0.5); H.run.state = "idle"; step(1.5);
      const hero = H.heroes[H.state().selected], torso = hero.torso, V = () => new torso.position.constructor();
      const shot = (name, e, a) => { const c = S.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
        c.position.copy(torso.localToWorld(V().set(...e))); c.lookAt(torso.localToWorld(V().set(...a))); c.fov = 34; c.updateProjectionMatrix();
        render0.call(R, S.scene, c); out.shots[name] = R.domElement.toDataURL("image/png"); c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix(); };
      TO.light(); step(1.2); shot("g_day_hold", [1.9, 1.6, 2.6], [0.6, 0.95, 0.6]); step(1.2); shot("g_day_hold2", [1.0, 1.3, 2.2], [0.6, 1.0, 0.8]);
      N.go(1, 0); step(0.4); shot("g_night_hold", [1.8, 1.8, 3.2], [0.4, 1.0, 0.4]); shot("g_night_close", [1.0, 1.3, 2.2], [0.6, 1.0, 0.8]);
      out.log.push("tex=" + !!TO.group().children[0].material.map + " img=" + (TO.group().children[0].material.map && TO.group().children[0].material.map.image && TO.group().children[0].material.map.image.width));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
