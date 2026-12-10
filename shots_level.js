(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    try {
      let T = performance.now(); const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "t"); step(0.5); H.run.state = "idle"; step(1);
      const w0 = S.world || null; out.log.push("stage=" + (H.stage && H.stage.stageName));
      const c = S.camera, fog = S.scene.fog, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
      S.scene.fog = null; c.fov = 50; c.aspect = 1.6; c.position.set(0, 74, 0.01); c.lookAt(0, 0, 0); c.updateProjectionMatrix();
      render0.call(R, S.scene, c); out.shots.overview = R.domElement.toDataURL("image/png");
      S.scene.fog = fog; c.position.copy(p0); c.quaternion.copy(q0); c.fov = f0; c.updateProjectionMatrix();
      step(0.3); render0.call(R, S.scene, c); out.shots.start = R.domElement.toDataURL("image/png");
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
