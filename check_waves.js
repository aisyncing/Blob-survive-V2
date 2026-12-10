// Wave pacing check. Run: powershell -File ..\run_waves.ps1 -Game <html> -Which 0 -Script waves\check_waves.js
// Scenario A: tutorial on, 5 s -> no spawner activity. Scenario B: tutorial skipped, god mode, every critter killed 0.8 s
// after it emerges, until wave 13 begins (= wave 12 cleared). Own spawner hooks work on any build; __waveLog / __WD need the patch.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [] };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      let T = performance.now(), sim = 0, god = false;
      const S = H.stage; S.renderer.render = () => {};
      const COST = { small: 1, mid: 3, big: 8 };
      let own = [], begins = 0, spawns = 0, killAt = 0.8, heals = [];
      const sp = H.spawner, begin0 = sp.begin, spawn0 = sp.spawn;
      sp.begin = function (n, ...a) { begins++; own.push({ n, tiers: {}, firstTiers: [] }); return begin0.call(this, n, ...a); };
      sp.spawn = function (tier, ...a) { spawns++; const r = own[own.length - 1]; if (r) { r.tiers[tier] = (r.tiers[tier] || 0) + 1; if (r.firstTiers.length < 6) r.firstTiers.push(tier); } return spawn0.call(this, tier, ...a); };
      const heal0 = H.health.heal;
      H.health.heal = function (...a) { heals.push({ wave: sp.wave.n, viaI1: /\bi1\b/.test(new Error().stack || "") }); return heal0.apply(this, a); };
      const frame = () => {
        T += 1000 / 60; sim += 1 / 60; X.Am(T);
        if (god) {
          H.health.state.hp = H.health.state.max - 1;
          for (const c of H.critters.slice()) {
            if (c.state === "dead" || c.state === "warn" || c.state === "rise") continue;
            if (c.__t0 === undefined) c.__t0 = sim;
            else if (sim - c.__t0 >= killAt) H.damageAs(c, "test");
          }
        }
      };
      H.setMode("play"); H.choose(0); H.run.mode = "run";

      // A: tutorial active
      H.startRun();
      const tutOn = !!H.tutorial.active;
      for (let k = 0; k < 5 * 60; k++) frame();
      L("A tutorialActive=" + tutOn + " stillActive=" + H.tutorial.active + " begins=" + begins + " spawns=" + spawns);
      if (!tutOn) fail("tutorial not active at run start");
      if (H.tutorial.active && (begins || spawns)) fail("spawner ran during tutorial: begins=" + begins + " spawns=" + spawns);

      // B: full 12 waves
      own = []; begins = 0; spawns = 0; heals = [];
      H.startRun(); H.tutorial.skip(); god = true; H.health.state.hp = H.health.state.max - 1;
      let hud5 = null, cap = 1500 * 60, k = 0;
      while (!own.some(r => r.n === 13) && k++ < cap) { frame(); if (hud5 === null && sp.wave.n === 5) hud5 = document.querySelector("#waveV").textContent; }
      L("B frames=" + k + " sim=" + sim.toFixed(0) + " ownWaves=" + own.map(r => r.n).join(","));
      if (!own.some(r => r.n === 13)) fail("wave 12 never cleared within sim cap");

      const WL = window.__waveLog, WD = window.__WD;
      // bigs
      for (const r of own) if (r.n < 5 && r.tiers.big) fail("big spawned in wave " + r.n + " x" + r.tiers.big);
      for (const r of own) if (r.n <= 3 && r.tiers.small) fail("mini furry spawned in settling-in wave " + r.n + " x" + r.tiers.small);
      // night / budget / peak need the patch
      if (!WL) fail("window.__waveLog missing");
      if (!WD) fail("window.__WD missing");
      if (WL) {
        const row = n => WL.find(r => r.n === n);
        for (let n = 1; n <= 12; n++) {
          const r = row(n);
          if (!r) { fail("no log row for wave " + n); continue; }
          if (WD) { const b = WD.params(n).budget; if (r.spawnedThreat !== b) fail("wave " + n + " spawnedThreat " + r.spawnedThreat + " != budget " + b); if (r.night !== WD.isNight(n)) fail("wave " + n + " night flag " + r.night); }
          const o = own.find(q => q.n === n); const oth = o ? (o.tiers.small || 0) + 3 * (o.tiers.mid || 0) + 8 * (o.tiers.big || 0) : -1;
          if (oth !== r.spawnedThreat) fail("wave " + n + " own threat " + oth + " != log " + r.spawnedThreat);
        }
        if (row(5) && row(5).night !== true) fail("wave 5 night!==true");
        if (row(1) && row(1).peakThreat > 5 + 3) fail("wave 1 peakThreat " + row(1).peakThreat + " > 8");
        out.table = WL.filter(r => r.n <= 12).map(r => ({ n: r.n, night: r.night, spawnedThreat: r.spawnedThreat, peakThreat: r.peakThreat, firstTiers: r.firstTiers.join("/"), seconds: +r.seconds.toFixed(1) }));
      } else {
        out.table = own.filter(r => r.n <= 12).map(r => ({ n: r.n, tiers: r.tiers }));
      }
      // heals via the dawn rule
      const hb = {}; for (const h of heals) if (h.viaI1) hb[h.wave] = (hb[h.wave] || 0) + 1;
      L("heals(all)=" + heals.length + " viaI1=" + JSON.stringify(hb));
      for (let n = 1; n <= 12; n++) { const want = n === 5 || n === 10 ? 1 : 0; if ((hb[n] || 0) !== want) fail("heals at wave " + n + " = " + (hb[n] || 0) + ", want " + want); }
      L("hud5=" + hud5);
      if (hud5 !== "WAVE 5 \u00B7 NIGHT") fail("HUD wave 5 text = " + JSON.stringify(hud5));
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
