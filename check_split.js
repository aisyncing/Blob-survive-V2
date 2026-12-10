// Killing medium furries in waves 1-3 must not shed minis. Also reports that minis still shed from wave 4+ (not asserted).
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    try {
      let T = performance.now(); H.stage.renderer.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      let kills = 0, smalls = 0, mids = 0;
      for (let k = 0; k < 60 * 120 && kills < 8; k++) {
        frame();
        const WL = window.__waveLog, n = WL && WL.length ? WL[WL.length - 1].n : 0;
        for (const c of H.critters.slice()) { if (c.tier === "small" && c.alive) smalls++; if (c.tier === "mid" && c.alive && c.state !== "warn" && n && n <= 3) { H.damageAs(c, "t"); kills++; mids++; } }
      }
      for (let k = 0; k < 60; k++) { frame(); for (const c of H.critters) if (c.tier === "small" && c.alive) smalls++; }
      out.log.push("midKills=" + mids + " smallSeen=" + smalls + " wave=" + (window.__waveLog || []).length);
      if (!(mids >= 4)) out.fails.push("too few mids killed: " + mids);
      if (smalls) out.fails.push("minis appeared in waves 1-3: " + smalls);
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
