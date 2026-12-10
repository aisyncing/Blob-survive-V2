(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    try {
      let T = performance.now(); const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip(); step(1); H.run.state = "idle";
      const W = H.arena.world, P = H.player;
      const tr = W.trees.filter(t => Math.abs(t.x) < 30 && Math.abs(t.y) < 20).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).find(t => t.rb > 1.0 && Math.hypot(t.x, t.y) > 14);
      const grab = n => { out.shots[n] = R.domElement.toDataURL("image/png"); };
      const shot = n => { H.stage.render && 0; render0.call(R, S.scene, S.camera); grab(n); };
      P.x = tr.x + 6; P.y = tr.y + 5; P.vx = P.vy = 0; step(1.5); shot("x_beside");
      P.x = tr.x; P.y = tr.y + 0.6; P.vx = P.vy = 0; step(1.5); shot("x_under");
      P.x = tr.x + 1.1; P.y = tr.y + 1.2; step(1.0); shot("x_edge");
      out.log.push("tree=" + tr.x.toFixed(1) + "," + tr.y.toFixed(1) + " rb=" + tr.rb.toFixed(2));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
