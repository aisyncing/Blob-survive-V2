(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    try {
      const N = window.__NIGHT, TO = window.__TORCH; let T = performance.now(); H.stage.renderer.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "t"); step(1);
      TO.light(); step(3.5);
      const d = TO.dbg(), f = v => [v.x, v.y, v.z].map(x => x.toFixed(3)).join(",");
      out.log.push("k=" + TO.state.k + " phase=" + TO.state.phase);
      d.tongues.slice(0, 5).forEach((q, i) => out.log.push("t" + i + " age=" + q.age.toFixed(2) + "/" + q.life.toFixed(2) + " scale=" + f(q.m.scale) + " pos=" + f(q.m.position) + " col=" + q.m.material.color.getHexString() + " vis=" + q.m.visible));
      const P = TO.group(), A = TO.anchor(), v0 = P.position.clone(), aw = A.getWorldPosition(P.position.clone()), tw = d.tongues[2].m.getWorldPosition(P.position.clone()), pw = P.getWorldPosition(P.position.clone()), cam = window.__hero.stage.camera;
      out.log.push("propWorld=" + f(pw) + " anchorWorld=" + f(aw) + " tongue2World=" + f(tw) + " flameWorldPos=" + f(d.flame.getWorldPosition(P.position.clone())) + " torsoScale=" + f(P.parent.scale) + " torsoWorld=" + f(P.parent.getWorldPosition(P.position.clone())) + " cam=" + f(cam.position));
      out.log.push("core scale=" + f(d.core.scale) + " flameScale=" + f(d.flame.scale) + " mapimg=" + (d.tongues[0].m.material.map.image.width));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
