// F3 debug overlay check (difficulty progression step 3). Run:
//   powershell -File run_night.ps1 -Game <html> -Script check_debug.js -Size "640,360"
// Debug build: overlay hidden by default; F3 toggles it (and cancels the browser's own F3); it shows wave, night, alive, timer, last
// result and adjust; one "[progression]" console line per finished wave with hearts_lost and clear_time. Release build (-Extra "window.__REL=1"):
// no overlay element at all and F3 does nothing.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      const S = H.stage; S.renderer.render = () => {};
      const PG = window.__PG, D = window.__PGDBG, el = () => document.querySelector("#pgDebug");
      const f3 = () => { const e = new KeyboardEvent("keydown", { key: "F3", cancelable: true, bubbles: true }); window.dispatchEvent(e); return e.defaultPrevented; };
      if (window.__REL) { // release build
        if (el()) fail("release build has an overlay element");
        if (D) fail("release build exposes __PGDBG");
        f3(); if (el()) fail("F3 created an overlay in the release build");
        L("release: overlay=" + !!el() + " dbg=" + !!D);
        const pre = document.createElement("pre"); pre.id = "probe"; out.ex = out.log.join(" ; "); pre.textContent = JSON.stringify(out); document.body.appendChild(pre); return;
      }
      if (!D) throw new Error("__PGDBG missing");
      const logs = []; const log0 = console.log; console.log = (...a) => { const s = a.join(" "); if (s.startsWith("[progression]")) logs.push(s); else log0.apply(console, a); };
      let T = performance.now(), sim = 0, god = false;
      const frame = () => {
        T += 1000 / 60; sim += 1 / 60; X.Am(T);
        if (god) { H.health.state.hp = H.health.state.max; for (const c of H.critters.slice()) { if (c.state === "dead" || c.state === "warn" || c.state === "rise") continue; if (c.__t0 === undefined) c.__t0 = sim; else if (sim - c.__t0 >= .8) H.damageAs(c, "test"); } }
      };
      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip(); god = true;
      // A: hidden by default, F3 toggles, and F3's default action is cancelled
      if (!el()) fail("no #pgDebug element");
      else {
        if (el().style.display !== "none") fail("overlay visible by default");
        const prevented = f3(); if (!prevented) fail("F3 default action not cancelled");
        if (el().style.display === "none") fail("F3 did not show the overlay");
        f3(); if (el().style.display !== "none") fail("second F3 did not hide the overlay");
        f3(); // leave it on for the text checks
      }
      // B: text content at the intro, at wave 1 while enemies are spawning, and after a combat wave
      const seen = { intro: "", spawning: "", limit: "", rest: "", last: "", text: "" };
      let hitDone = false, k = 0;
      while (logs.length < 5 && k++ < 120 * 60) {
        frame(); if (k % 20 === 0) D.refresh();
        const t = el().textContent;
        if (/intro/.test(t)) seen.intro = t;
        if (/spawning/.test(t)) seen.spawning = t;
        if (/limit in/.test(t)) seen.limit = t;
        if (/rest .* left/.test(t)) seen.rest = t;
        if (/last: (STRONG|STEADY|STRUGGLING)/.test(t)) seen.last = t;
        if (!hitDone && PG && H.spawner.wave.n === 1 && H.critters.some(c => c.state === "chase")) { hitDone = true; H.health.hit(1); }
      }
      L("waves logged=" + logs.length + " frames=" + k);
      for (const key of ["WAVE", "night 1", "adjust " + window.__hero.director.state.adjust.toFixed(2), "alive", "hearts", "timer:", "last:", "hitches"]) if (!el().textContent.includes(key)) fail("overlay text is missing '" + key + "': " + JSON.stringify(el().textContent));
      if (!seen.intro) fail("never saw the intro timer text");
      // 'spawning' only shows while the 40-enemy cap is holding spawns back; a normal wave spawns everything in one frame
      if (!seen.limit) fail("never saw a 'limit in' countdown after the last spawn");
      if (!seen.rest) fail("never saw the rest timer text");
      if (!seen.last) fail("never saw a last result");
      if (/\(off, fixed\)/.test(el().textContent)) fail("the adjustment is on, the overlay says off");
      // C: one console line per finished wave, with the spec's fields
      if (logs.length < 5) fail("only " + logs.length + " wave lines logged");
      const re = /^\[progression\] wave=(\d+) night=1 alive=(\d+) timer=\S+ last_result=(\S+) adjust=(?:0\.[89]0|1\.[0-3]0) hearts_lost=(\d+) clear_time=([\d.]+) timed_out=(true|false)$/;
      logs.forEach((s, i) => { const m = re.exec(s); if (!m) fail("bad log line: " + s); else if (+m[1] !== i) fail("log line " + i + " is for wave " + m[1]); });
      const w1 = logs.find(s => s.includes("wave=1 ")); L("w1 line: " + w1);
      if (w1 && !/hearts_lost=1 /.test(w1)) fail("wave 1 line should show hearts_lost=1 (a hit was forced): " + w1);
      if (!logs.every(s => /hearts_lost=\d+ clear_time=[\d.]+/.test(s))) fail("some lines lack hearts_lost/clear_time");
      // D: the overlay refresh is cheap (4 Hz in the game; here 600 calls)
      let a = performance.now(); for (let i = 0; i < 600; i++) D.text(); const per = (performance.now() - a) / 600;
      L("text() ms/call=" + per.toFixed(4) + " (informational: this runner uses virtual time)");
      console.log = log0;
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
