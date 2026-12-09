// Transition-stutter + FPS overlay check. Run:
//   powershell -ExecutionPolicy Bypass -File run_night.ps1 -Game <html> -Script check_perf.js -Size "640,360" -Extra '<DESKTOP>'
// where <DESKTOP> = Object.defineProperty(window,"innerWidth",{value:1280,configurable:true});window.matchMedia=q=>({matches:false,media:q,addEventListener(){},removeEventListener(){}});
// Real renders happen only at three moments (just before dusk, 3.5 s after, after dawn) to count shader programs; everything else is stubbed.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [], shots: {} };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      const N = window.__NIGHT, P = window.__PERF;
      const S = H.stage, R = S.renderer, render0 = R.render;
      if (!P) fail("__PERF undefined");
      if (!N) { fail("__NIGHT undefined"); throw new Error("no __NIGHT"); }
      const castAtStart = N.torch.castShadow;
      L("innerWidth=" + innerWidth + " castShadow@start=" + castAtStart);
      // torch always in the scene, intensity 0 by day
      if (!N.torch.visible) fail("torch not visible at t=0");
      if (N.torch.intensity !== 0) fail("torch intensity " + N.torch.intensity + " at t=0, want 0");
      if (!S.scene.children.includes(N.torch) && !(() => { let f = false; S.scene.traverse(o => { if (o === N.torch) f = true; }); return f; })()) fail("torch not in scene");
      // eye scan done at init, not on a night frame
      L("eyeScans@load=" + N.eyeScans + " warmDummies=" + N.warmDummies + " warmError=" + N.warmError + " warmProgs=" + JSON.stringify(N.warmProgs) + " warmCount=" + N.warmCount);

      R.render = () => {};
      let T = performance.now(), god = false, sim = 0, killAt = 0.8, frameIdx = 0;
      const frame = () => {
        T += 1000 / 60; sim += 1 / 60; frameIdx++; X.Am(T);
        if (god) {
          H.health.state.hp = H.health.state.max - 1;
          for (const c of H.critters.slice()) {
            if (c.state === "dead" || c.state === "warn" || c.state === "rise") continue;
            if (c.__t0 === undefined) c.__t0 = sim; else if (sim - c.__t0 >= killAt) H.damageAs(c, "test");
          }
        }
      };
      const step = sec => { for (let k = 0, n = Math.round(sec * 60); k < n; k++) frame(); };
      const lights = () => { let n = 0; S.scene.traverse(o => { if (o.isLight && o.visible) n++; }); return n; };
      const realRender = () => { const a = performance.now(); render0.call(R, S.scene, S.camera); return performance.now() - a; };
      const snap = tag => { const ms = realRender(), s = { tag, progs: R.info.programs.length, lights: lights(), renderMs: +ms.toFixed(1), cast: N.torch.castShadow }; Object.defineProperty(s, "keys", { value: R.info.programs.map(p => String(p.cacheKey)) }); out.table.push(s); return s; };

      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip(); god = true;
      step(1);
      // the critter geometries are scanned once, on a day frame at the latest; never again afterwards
      let scans0 = -1;

      // wrap go(): a real render at the exact moment just before the dusk starts
      let pre = null, duskFrame = -1, dusk = [], goOrig = N.go;
      N.go = function (t, s) { if (t === 1 && !pre) { realRender(); pre = snap("pre-dusk"); scans0 = N.eyeScans; if (!(scans0 >= 1)) fail("eye scan not done before dusk (eyeScans=" + scans0 + ")"); duskFrame = frameIdx; } return goOrig.call(N, t, s); };
      let k = 0; while (!pre && k++ < 1500 * 60) { const a = performance.now(); frame(); if (duskFrame === frameIdx) dusk.push(performance.now() - a); }
      if (!pre) fail("dusk never started");
      for (let i = 0; i < 5; i++) { const a = performance.now(); frame(); dusk.push(performance.now() - a); }
      const duskMs = dusk[0], duskMax = Math.max(...dusk);
      L("dusk frame JS ms=" + duskMs.toFixed(2) + " max(first 6)=" + duskMax.toFixed(2) + " eyeScans=" + N.eyeScans);
      L("NOTE: timing values are informational only (not asserted): the runner uses virtual time, so performance.now() does not advance and the dusk frame has render stubbed; the program-count assertions below are what guard the stutter");
      if (N.eyeScans !== scans0) fail("eye scan ran again during dusk");
      step(3.5 - 5 / 60);
      const tierOf = c => c.tier || (c.c && c.c.tier) || c.kind || "?";
      const tiers = () => { const m = {}; for (const c of H.critters) { if (c.state === "dead") continue; const t = tierOf(c); m[t] = (m[t] || 0) + 1; } return m; };
      if (H.critters[0]) L("critter keys sample: " + Object.keys(H.critters[0]).slice(0, 14).join(","));
      // keep the night going (up to 30 s) until a big has spawned, so the snapshot includes the tier that first appears on night 1
      for (let i = 0; i < 10 && N.target === 1 && !tiers().big; i++) step(1);
      if (!tiers().big) { try { H.spawner.spawn("big"); L("forced big via spawner.spawn"); } catch (e) { L("spawner.spawn(big) failed: " + e); } step(2); }
      const night = snap("night+bigs"); night.tiers = tiers(); L("night tiers=" + JSON.stringify(night.tiers) + " t=" + N.t);
      if (N.t !== 1) fail("t=" + N.t + " after dusk");
      if (!(N.torch.intensity > 0)) fail("torch intensity 0 at night");
      // hitch log: one 120 ms frame while the run is live
      if (P) { const n0 = P.hitches.length; T += 1000 / 60; P.frame(T); T += 120; P.frame(T); T += 1000 / 60;
        const h = P.hitches; if (h.length !== n0 + 1) fail("120 ms frame added " + (h.length - n0) + " hitches, want 1");
        else { const e = h[h.length - 1]; L("hitch " + JSON.stringify(e)); if (typeof e.wave !== "number" || Math.abs(e.ms - 120) > 1) fail("hitch record wrong " + JSON.stringify(e)); } }
      // overall: until dawn
      k = 0; while (N.target !== 0 && k++ < 1500 * 60) frame();
      if (N.target !== 0) fail("dawn never started");
      step(2.5);
      if (N.t !== 0) fail("t=" + N.t + " after dawn");
      const dawn = snap("dawn");
      if (N.torch.intensity !== 0) fail("torch intensity " + N.torch.intensity + " after dawn, want 0");
      if (!N.torch.visible) fail("torch not visible after dawn");
      // Programs: NO new program may appear between just-before-dusk and Night 1 (bigs included), nor at dawn. Each new program is
      // logged with its full cacheKey and the tiers alive then (the tier that first appeared is the likely cause).
      const newOf = (a, b) => b.keys.filter(k => !a.keys.includes(k));
      const nDusk = newOf(pre, night), nDawn = newOf(night, dawn);
      L("programs pre/night/dawn=" + [pre.progs, night.progs, dawn.progs] + " newAtDusk=" + nDusk.length + " newAtDawn=" + nDawn.length);
      if (nDusk.length) L("NEW@dusk tiers=" + JSON.stringify(night.tiers) + " :: " + nDusk.join(" || "));
      if (nDawn.length) L("NEW@dawn tiers=" + JSON.stringify(tiers()) + " :: " + nDawn.join(" || "));
      // side-by-side: for each new program, the closest same-kind program that already existed, and the differing comma-separated key fields
      { const c = {}; S.scene.traverse(o => { if (o.isLight && o.visible) c[o.type] = (c[o.type] || 0) + 1; }); L("lights now=" + JSON.stringify(c) + " warmSig=" + N.warmSig + " warmedLights=" + JSON.stringify(N.warmSig)); }
      for (const nk of nDusk) { const nf = nk.split(","); let best = null;
        for (const pk of pre.keys) { const pf = pk.split(","); if (pf[0] !== nf[0] || pf.length !== nf.length) continue; const d = []; for (let i = 0; i < nf.length; i++) if (nf[i] !== pf[i]) d.push(i + ":" + pf[i] + "->" + nf[i]); if (!best || d.length < best.d.length) best = { pk, d }; }
        L("DIFF new " + nk.split(",")[0] + " vs closest existing: " + (best ? best.d.join(" ") + " (existing " + best.pk.slice(0, 12) + ")" : "no same-kind program existed")); }
      if (nDusk.length) fail(nDusk.length + " new programs at dusk/Night 1 (tiers " + JSON.stringify(night.tiers) + "): " + nDusk.join(" || "));
      if (nDawn.length) fail(nDawn.length + " new programs at dawn (tiers " + JSON.stringify(tiers()) + "): " + nDawn.join(" || "));
      if (night.lights !== pre.lights || dawn.lights !== pre.lights) fail("visible light count changed " + [pre.lights, night.lights, dawn.lights]);
      if (night.cast !== castAtStart || dawn.cast !== castAtStart || pre.cast !== castAtStart) fail("castShadow changed");
      out.table.push({ duskFrameJsMs: +duskMs.toFixed(2), duskMaxJsMs: +duskMax.toFixed(2) });

      // overlay
      const el = document.getElementById("perfHud");
      if (!el) fail("#perfHud missing");
      else {
        const vis = () => getComputedStyle(el).display !== "none";
        if (!vis()) fail("#perfHud hidden by default");
        if (getComputedStyle(el).pointerEvents !== "none") fail("#perfHud blocks pointer events");
        const key = (t, k) => t.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
        key(document.body, "f"); if (vis()) fail("F did not hide");
        key(document.body, "f"); if (!vis()) fail("F did not show again");
        const inp = document.createElement("input"); document.body.appendChild(inp); inp.focus();
        key(inp, "f"); if (!vis()) fail("F toggled while typing in an input"); inp.remove();
        L("hud text=" + JSON.stringify(document.getElementById("perfHudText").textContent));
      }
      // per-frame cost of __PERF.frame
      if (P) { let t = T; const a = performance.now(); for (let i = 0; i < 600; i++) { t += 16.7; P.frame(t); } const avg = (performance.now() - a) / 600;
        L("PERF.frame avg ms=" + avg.toFixed(4)); out.table.push({ perfFrameAvgMs: +avg.toFixed(4) }); L("NOTE: PERF.frame avg is informational (virtual time: performance.now does not advance)"); }
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
