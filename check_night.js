// Night lighting check. Run: powershell -ExecutionPolicy Bypass -File ..\run_night.ps1 -Game <html>
// A dusk before wave 5 + torch at the anchor + shadow flag, B dawn on wave-5 clear, C restart, D game over, E themes. (F, the night shot, is shot_night.js.)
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
      // the light follows the held torch (__NIGHT.anchor) when there is one, else the fallback point
      const torchWorld = () => { if (N.anchor) { N.anchor.updateWorldMatrix(true, false); const e = N.anchor.matrixWorld.elements; return [e[12], e[13], e[14]]; } const t = torso(); t.updateWorldMatrix(true, false); const e = t.matrixWorld.elements, l = [-0.75, 2.7, 0.25]; return [e[0] * l[0] + e[4] * l[1] + e[8] * l[2] + e[12], e[1] * l[0] + e[5] * l[1] + e[9] * l[2] + e[13], e[2] * l[0] + e[6] * l[1] + e[10] * l[2] + e[14]]; };
      const dayAll = () => N.lights.every(l => near(l.intensity, l.userData.dayI, 1e-6));
      const snapDay = () => N.lights.map(l => l.userData.dayI);

      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip(); god = true;
      L("startup t=" + N.t);
      if (N.t !== 0) fail("t != 0 at run start");

      // A: run until dusk starts (clear of wave 4), then 3.5 s
      let k = 0; while (N.target !== 1 && k++ < 1500 * 60) frame();
      L("A dusk at sim=" + sim.toFixed(0) + " wave=" + H.spawner.wave.n);
      if (N.target !== 1) fail("A: dusk never started");
      if (H.spawner.wave.n !== 4) fail("A: dusk began at wave " + H.spawner.wave.n + ", want 4 (clear of 4)");
      step(3.5);
      if (N.t !== 1) fail("A: t=" + N.t + " after 3.5s, want 1");
      const d0 = N.lights[0].userData.dayI;
      if (!near(hemi().intensity, d0 * 0.175, 1e-4)) fail("A: hemi " + hemi().intensity + " != " + d0 * 0.175);
      if (!near(sunL().intensity, sunL().userData.dayI * 0.114, 1e-4)) fail("A: sun intensity " + sunL().intensity);
      if (!(N.torch.intensity > 0)) fail("A: torch not lit");
      let tw = torchWorld(), p = N.torch.position, dist = Math.hypot(p.x - tw[0], p.y - tw[1], p.z - tw[2]);
      L("A torch=" + [p.x, p.y, p.z].map(v => v.toFixed(2)) + " anchor=" + tw.map(v => v.toFixed(2)) + " dist=" + dist.toFixed(3) + " intensity=" + N.torch.intensity.toFixed(1) + " castShadow=" + N.torch.castShadow + " innerWidth=" + innerWidth);
      if (dist > 0.2) fail("A: torch " + dist.toFixed(3) + " from anchor");
      { const c = S.scene.background; if (c.r + c.g + c.b > 0.05) fail("A: background not dark at night"); }
      // shadow flag, desktop vs coarse
      const mm0 = window.matchMedia, iw0 = Object.getOwnPropertyDescriptor(window, "innerWidth");
      Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
      window.matchMedia = q => ({ matches: false, media: q });
      if (N.applyShadow() !== true || N.torch.castShadow !== true) fail("A: desktop castShadow not true");
      if (N.torch.shadow.mapSize.x !== 256 || N.torch.shadow.bias !== -0.002) fail("A: shadow map/bias wrong");
      window.matchMedia = q => ({ matches: /coarse/.test(q), media: q });
      if (N.applyShadow() !== false || N.torch.castShadow !== false) fail("A: coarse castShadow not false");
      window.matchMedia = mm0; if (iw0) Object.defineProperty(window, "innerWidth", iw0); else delete window.innerWidth;
      N.applyShadow();

      // B: until the night wave is cleared
      k = 0; while (N.target !== 0 && k++ < 1500 * 60) frame();
      L("B dawn at sim=" + sim.toFixed(0) + " wave=" + H.spawner.wave.n);
      if (N.target !== 0) fail("B: dawn never started");
      if (H.spawner.wave.n !== 5) fail("B: dawn at wave " + H.spawner.wave.n + ", want 5");
      step(2.5);
      if (N.t !== 0) fail("B: t=" + N.t + " after dawn, want 0");
      if (!dayAll()) fail("B: lights not at day values");
      if (N.torch.intensity !== 0) fail("B: torch still lit");
      const bgd = S.scene.background; if (!near(bgd.r, new bgd.constructor("#16232e").r, 1e-4)) fail("B: background not day colour");

      // C: restart during night
      N.go(1, 0); step(0.1);
      if (N.t !== 1) fail("C setup");
      H.startRun(); if (N.t !== 0) fail("C: t=" + N.t + " right after restart");
      H.tutorial.skip();

      // D: game over during night
      N.go(1, 0); step(0.1);
      H.endRun(); if (N.t !== 0) fail("D: t=" + N.t + " right after game over");
      H.startRun(); H.tutorial.skip();

      // E: themes during night (stage switched directly; the frame loop is not stepped on a stage the game has not built)
      N.go(1, 0); step(0.5);
      const i0 = hemi().userData.i0, upd = () => N.update(1 / 60, H.player.x, H.player.y, torso());
      H.arena.setStage("ruins"); upd();
      L("E ruins hemi=" + hemi().intensity + " want " + i0 * 0.55 * 0.175);
      if (!near(hemi().intensity, i0 * 0.55 * 0.175, 1e-4)) fail("E: ruins hemi " + hemi().intensity);
      H.arena.setStage("void"); upd();
      if (hemi().visible || sunL().visible) fail("E: void lights visible");
      if (!(N.torch.intensity > 0)) fail("E: void torch not lit");
      H.player.x = 5; H.player.y = -3; H.heroes[0].root.position.set(5, 0, -3); H.heroes[0].root.updateMatrixWorld(true); upd();
      tw = torchWorld(); p = N.torch.position; dist = Math.hypot(p.x - tw[0], p.y - tw[1], p.z - tw[2]);
      L("E void torch=" + [p.x, p.y, p.z].map(v => v.toFixed(2)) + " dist=" + dist.toFixed(3));
      if (dist > 0.2 || Math.abs(p.x - 5) > 2) fail("E: void torch not following hero, dist " + dist.toFixed(3));
      const vb = S.scene.background; if (vb.r + vb.g + vb.b > 0.001) fail("E: void background not black at night");
      H.arena.setStage("meadow"); upd();
      N.go(0, 0); N.reset();

    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
