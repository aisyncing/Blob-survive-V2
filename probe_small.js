(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    try {
      let T = performance.now(); H.stage.renderer.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      const seen = new Set();
      for (let k = 0; k < 60 * 20; k++) { frame(); for (const c of H.critters) if (c.tier === "small" && !seen.has(c)) { seen.add(c); if (seen.size <= 4) out.log.push("t=" + (k / 60).toFixed(1) + " small kind=" + c.kind + " state=" + c.state + " alive=" + c.alive + " hot=" + c.hot + " hp=" + c.hp + " speedK=" + c.speedK + " wave=" + ((window.__waveLog || []).length) + " stage=" + (H.tutorial.state && H.tutorial.state.stage)); } }
      out.log.push("distinctSmalls=" + seen.size + " critters=" + H.critters.length);
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
