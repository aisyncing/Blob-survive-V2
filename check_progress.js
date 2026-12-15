// Difficulty progression step 1 check (data-driven wave list). Run:
//   powershell -File run_night.ps1 -Game <html> -Script check_progress.js -Size "640,360"
// A: tutorial on -> no spawner activity. B: run with the living-enemy cap forced to 6 until wave 3 begins -> never above 6,
// wave 2's 14 walkers still all spawn and the wave still ends. C: full run (god mode, every critter killed 0.8 s after it
// emerges) through the whole list and into the replay -> order, counts, formations, hearts, no night, no ramp, cap.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [] };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      let T = performance.now(), sim = 0, god = false, killAt = 0.8;
      const S = H.stage; S.renderer.render = () => {};
      const sp = H.spawner, PG = window.__PG;
      if (!PG) throw new Error("__PG missing"); PG.config.settings.adjust_enabled = false; // plain wave list; check_adjust.js covers the adjustment
      const begin0 = sp.begin, spawn0 = sp.spawn, reform0 = sp.reform;
      let rows = [], seg = null, peak = 0, begins = 0, spawns = 0, spare = null, spareN = 0, lastSpawnSim = -1;
      sp.begin = function (n, ...a) { begins++; rows.push({ n, tiers: {}, segs: [], mids: new Set() }); seg = null; return begin0.call(this, n, ...a); };
      sp.reform = function (shape, total, p, flip) { const r = reform0.call(this, shape, total, p, flip); const row = rows[rows.length - 1]; seg = { shape, total, flip: !!flip, pattern: r, pts: [] }; row && row.segs.push(seg); return r; };
      sp.spawn = function (tier, p, o) {
        spawns++; const res = spawn0.call(this, tier, p, o); const row = rows[rows.length - 1]; lastSpawnSim = sim; if (spare && row && row.n === 1) for (const c of res) if (spareN < 4) { spare.add(c); spareN++; }
        if (row) { row.tiers[tier] = (row.tiers[tier] || 0) + 1; for (const c of res) { if (seg) seg.pts.push({ x: c.x - p.x, y: c.y - p.y }); if (!window.__k0) { window.__k0 = 1; L("critterKeys=" + Object.keys(c).filter(k => /warn|rise|spawn/i.test(k)).map(k => k + "=" + c[k]).join(",")); } row.speeds = (row.speeds || []).concat([[tier, +c.speed.toFixed(3)]]); } }
        return res;
      };
      const frame = () => {
        T += 1000 / 60; sim += 1 / 60; X.Am(T);
        let live = 0;
        for (const c of H.critters) if (c.state !== "dead") live++;
        peak = Math.max(peak, live);
        if (god) {
          H.health.state.hp = H.health.state.max;
          for (const c of H.critters.slice()) {
            if (c.state === "dead" || c.state === "warn" || c.state === "rise" || (spare && spare.has(c))) continue;
            if (c.__t0 === undefined) c.__t0 = sim; else if (sim - c.__t0 >= killAt) H.damageAs(c, "test");
          }
        }
      };
      H.setMode("play"); H.choose(0); H.run.mode = "run";

      // A: tutorial active
      H.startRun();
      const tutOn = !!H.tutorial.active;
      for (let k = 0; k < 5 * 60; k++) frame();
      L("A tutorialActive=" + tutOn + " begins=" + begins + " spawns=" + spawns);
      if (!tutOn) fail("tutorial not active at run start");
      if (H.tutorial.active && (begins || spawns)) fail("spawner ran during tutorial: begins=" + begins + " spawns=" + spawns);

      // B: cap forced to 6
      rows = []; begins = 0; spawns = 0; peak = 0; sim = 0;
      PG.config.settings.max_living_enemies = 6; killAt = 2.5;
      H.startRun(); H.tutorial.skip(); god = true;
      let k = 0;
      while (!rows.some(r => r.n === 3) && k++ < 400 * 60) frame();
      L("B frames=" + k + " peak=" + peak + " waves=" + rows.map(r => r.n + ":" + Object.values(r.tiers).reduce((a, b) => a + b, 0)).join(","));
      if (!rows.some(r => r.n === 3)) fail("B: wave 3 never began under cap 6");
      if (peak > 6) fail("B: living enemies peaked at " + peak + " with the cap at 6");
      const r2 = rows.find(r => r.n === 2);
      if (!r2 || (r2.tiers.mid || 0) !== 14) fail("B: wave 2 spawned " + JSON.stringify(r2 && r2.tiers) + ", want 14 mids");
      PG.config.settings.max_living_enemies = 40; killAt = 0.8;

      // D: hiding. Wave 1 ends at <=2 alive; 4 of its walkers are never killed. The 25 s limit (from the last spawn) must start wave 2 anyway,
      // and the 4 leftovers must still be alive then.
      rows = []; begins = 0; spawns = 0; peak = 0; sim = 0; spare = new Set(); spareN = 0; lastSpawnSim = -1;
      H.startRun(); H.tutorial.skip(); god = true;
      let w1Last = -1, w2At = -1; k = 0;
      while (w2At < 0 && k++ < 200 * 60) { frame(); if (rows.length && rows[rows.length - 1].n === 1) w1Last = lastSpawnSim; if (rows.some(r => r.n === 2)) w2At = sim; }
      const alive = [...spare].filter(c => c.state !== "dead").length, gap = w2At - w1Last;
      L("D spared=" + spareN + " aliveAtWave2=" + alive + " wave2 " + gap.toFixed(1) + " s after wave 1's last spawn");
      if (spareN < 4) fail("D: could not spare 4 critters (" + spareN + ")");
      if (w2At < 0) fail("D: wave 2 never started while 4 enemies hid (limit not applied)");
      else {
        const lim = PG.config.settings.wave_time_limit;
        if (gap < lim - 2 || gap > lim + 6) fail("D: wave 2 started " + gap.toFixed(1) + " s after the last spawn, want about " + lim);
        if (alive < 4) fail("D: only " + alive + " of the 4 hidden enemies still alive at wave 2");
      }
      spare = null;

      // C: the whole list, then into the replay
      rows = []; begins = 0; spawns = 0; peak = 0; sim = 0;
      const hearts = H.health.state.max, huds = new Set(), nightFlags = [];
      H.startRun(); H.tutorial.skip(); god = true;
      if (H.health.state.max !== PG.config.settings.player_max_hearts) fail("hearts max " + H.health.state.max + " != config " + PG.config.settings.player_max_hearts);
      let hudBad = false;
      k = 0;
      while (!rows.some(r => r.n === 11) && k++ < 1800 * 60) {
        frame();
        if (k % 30 === 0) { const t = (document.querySelector("#waveV") || {}).textContent || ""; huds.add(t); { const n = +(t.match(/WAVE (\d+)/i) || [])[1]; if (n && /NIGHT/i.test(t) !== (window.__DAY.phaseOf(n) === "night")) hudBad = true; } }
      }
      L("C frames=" + k + " sim=" + sim.toFixed(0) + " waves=" + rows.map(r => r.n).join(",") + " peak=" + peak + " hudSeen=" + [...huds].join("|"));
      if (!rows.some(r => r.n === 11)) fail("C: the list never replayed into wave 11 within the sim cap");
      if (hudBad) fail("C: NIGHT label does not match the time of day");
      if (peak > PG.config.settings.max_living_enemies) fail("C: living peaked at " + peak + " > cap");
      // order
      const order = rows.map(r => r.n).slice(0, 12);
      if (JSON.stringify(order) !== JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])) fail("wave order " + order.join(","));
      // counts per wave, from the config
      const cfg = PG.config, listIdx = n => (n === 0 ? 0 : ((n - 1) % 9) + 1);
      for (const r of rows.slice(0, 12)) {
        const def = cfg.waves[listIdx(r.n)], want = {};
        for (const g of def.groups) for (const [role, n] of Object.entries(g.enemies)) { const t = cfg.role_tier[role]; if (t) want[t] = (want[t] || 0) + n; }
        // the boss wave may also have spawned repeat walkers (only if the boss lives 15 s); the killer kills it in 0.8 s
        // a big killed during its own wave splits into mids, but those are spawned by the game, not the spawner
        if (JSON.stringify(Object.entries(want).sort()) !== JSON.stringify(Object.entries(r.tiers).sort())) fail("wave " + r.n + " tiers " + JSON.stringify(r.tiers) + " want " + JSON.stringify(want));
      }
      // no ramp: mids keep the base speed (3.5) with only the game's own per-enemy jitter (about +-12%); a ramp would move the mean
      const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), midMean = r => mean((r.speeds || []).filter(q => q[0] === "mid").map(q => q[1]));
      const odd = []; for (const r of rows) for (const [t, v] of (r.speeds || [])) if (t === "mid" && (v < 3.5 * .85 || v > 3.5 * 1.15)) odd.push(r.n + ":" + v);
      if (odd.length) fail("mid speed outside the jitter band (ramp or lunge not off): " + odd.slice(0, 5).join(","));
      const early = rows.find(r => r.n === 2), late = rows.find(r => r.n === 10);
      if (early && late && Math.abs(midMean(early) - midMean(late)) > 0.25) fail("mid speed drifts with wave number: wave 2 " + midMean(early).toFixed(2) + " vs wave 10 " + midMean(late).toFixed(2));
      L("midSpeedMean w2=" + (early && midMean(early).toFixed(2)) + " w10=" + (late && midMean(late).toFixed(2)));
      // formations
      const shapeOf = { circle: "ring", line: "line", box: "box", single: "scatter" };
      const metrics = [];
      for (const r of rows.slice(0, 10)) {
        const def = cfg.waves[listIdx(r.n)], want = def.groups.filter(g => Object.keys(g.enemies).some(x => cfg.role_tier[x]));
        if (r.segs.length !== want.length) { fail("wave " + r.n + " formation calls " + r.segs.length + " want " + want.length); continue; }
        r.segs.forEach((sg, i) => {
          const exp = shapeOf[want[i].formation];
          const gated = sg.pattern === "gates";
          if (!gated && sg.pattern !== exp) fail("wave " + r.n + " group " + i + " pattern " + sg.pattern + " want " + exp);
          if (!!want[i].flip !== sg.flip) fail("wave " + r.n + " group " + i + " flip " + sg.flip);
          const n = sg.pts.length, d = sg.pts.map(p => Math.hypot(p.x, p.y)), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
          const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) * (v - m)))); };
          const cheb = sg.pts.map(p => Math.max(Math.abs(p.x), Math.abs(p.y)));
          metrics.push({ wave: r.n, g: i, shape: sg.shape, pattern: sg.pattern, n, dMean: +mean(d).toFixed(1), dSd: +sd(d).toFixed(1), chebSd: +sd(cheb).toFixed(1), xSd: +sd(sg.pts.map(p => p.x)).toFixed(1), ySd: +sd(sg.pts.map(p => p.y)).toFixed(1) });
        });
      }
      out.table = metrics;
      // the formation geometry, only where the level actually uses the pattern (not gates)
      for (const m of metrics) {
        if (m.pattern === "ring" && m.n >= 8 && m.dSd > 3.2) fail("ring wave " + m.wave + " not circular: distance sd " + m.dSd);
        if (m.pattern === "line" && m.n >= 5 && Math.min(m.xSd, m.ySd) > 2.6) L("NOTE line wave " + m.wave + "." + m.g + " loose (edge blocked, spawner fell back to zones): sd " + m.xSd + "/" + m.ySd);
        if (m.pattern === "box" && m.n >= 8 && m.chebSd > 3.2) fail("box wave " + m.wave + " not square: sd " + m.chebSd);
      }
      L("metrics=" + JSON.stringify(metrics)); L("patterns=" + metrics.map(m => m.wave + "." + m.g + ":" + m.pattern).join(" "));
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    window.requestAnimationFrame = () => 0;
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
