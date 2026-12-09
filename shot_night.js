// Night shot (scenario F): one canvas-only night frame in game framing, written to shot_night_game.png by run_night.ps1.
// Run: powershell -ExecutionPolicy Bypass -File run_night.ps1 -Game <html> -Script shot_night.js -Size 640,360
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [], shots: {} };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    const near = (a, b, e) => Math.abs(a - b) <= e;
    try {
      const N = window.__NIGHT;
      if (!N) { fail("__NIGHT undefined"); throw new Error("no __NIGHT"); }
      let T = performance.now(), god = false, killAt = 0.8, sim = 0;
      const S = H.stage, render0 = S.renderer.render;
      S.renderer.render = () => {};
      const frame = () => {
        T += 1000 / 60; sim += 1 / 60; X.Am(T);
        if (god) {
          H.health.state.hp = H.health.state.max - 1;
          for (const c of H.critters.slice()) {
            if (c.state === "dead" || c.state === "warn" || c.state === "rise") continue;
            if (c.__t0 === undefined) c.__t0 = sim; else if (sim - c.__t0 >= killAt) H.damageAs(c, "test");
          }
        }
      };
      const step = sec => { for (let k = 0, n = Math.round(sec * 60); k < n; k++) frame(); };
      const hemi = () => N.lights[0], sunL = () => N.lights[1];
      const torso = () => H.heroes[0].torso;
      const torchWorld = () => { const t = torso(); t.updateWorldMatrix(true, false); const e = t.matrixWorld.elements, l = [-0.75, 2.7, 0.25]; return [e[0] * l[0] + e[4] * l[1] + e[8] * l[2] + e[12], e[1] * l[0] + e[5] * l[1] + e[9] * l[2] + e[13], e[2] * l[0] + e[6] * l[1] + e[10] * l[2] + e[14]]; };
      const dayAll = () => N.lights.every(l => near(l.intensity, l.userData.dayI, 1e-6));
      const snapDay = () => N.lights.map(l => l.userData.dayI);

      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip(); god = true;
      // hero at centre, small blob 4 away, mid 7.5, big 10
      H.startRun(); H.tutorial.skip(); god = false;
      for (const c of H.critters.slice()) H.damageAs(c, "test");
      step(1); H.run.state = "idle";
      H.player.x = 0; H.player.y = 0; H.player.vx = H.player.vy = 0;
      const spot = (tier, d, a) => { const c = new X.va({ tier, x: d * Math.cos(a * Math.PI / 180), y: -d * Math.sin(a * Math.PI / 180), warn: 0.01, rise: 0.01, speedK: 0.001 }); H.addCritter(c); return c; };
      for (const [t2, d, a] of [["small", 4, 200], ["mid", 7.5, 320], ["big", 10, 60]]) spot(t2, d, a);
      if (window.__TUNE && window.__TUNE.lampK !== undefined) N.lampK = window.__TUNE.lampK;
      if (window.__TUNE) Object.assign(N.look.torch, window.__TUNE.torch || {}), Object.assign(N.look, window.__TUNE.look || {});
      if (window.__FORCE_DESKTOP) { Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true }); N.applyShadow(); }
      N.go(1, 0); step(2.5);
      S.renderer.render = render0; // real renderer, single frame only
      S.render();
      out.shots.shot_night_game = S.renderer.domElement.toDataURL("image/png");
      L("F canvas=" + S.renderer.domElement.width + "x" + S.renderer.domElement.height + " torch=" + N.torch.position.toArray().map(v => v.toFixed(2)) + " I=" + N.torch.intensity.toFixed(1) + " shadow=" + N.torch.castShadow);
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
