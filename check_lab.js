// Lab build check: the panel exists, its buttons drive night + torch, peace mode stops spawns, close-up camera works.
(function w() {
  if (!window.__hero || !window.__x || !document.getElementById("labPanel")) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [], shots: {} };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      const N = window.__NIGHT, TO = window.__TORCH, LAB = window.__LAB;
      let T = performance.now();
      const S = H.stage, R = S.renderer, render0 = R.render; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      const step = sec => { for (let k = 0, n = Math.round(sec * 60); k < n; k++) frame(); };
      const click = label => { const b = [...document.querySelectorAll("#labPanel button")].find(b => b.textContent.includes(label)); if (!b) { fail("no button " + label); return; } b.click(); };
      const Y = window.__DAY, shot = n => { render0.call(R, S.scene, S.camera); out.shots[n] = R.domElement.toDataURL("image/png"); };
      const jump = p => document.querySelector('#labPanel [data-jump="' + p + '"]').click();
      click("Morning"); step(1);
      if (H.run.mode !== "run" || H.state().mode !== "play") fail("not in a run");
      if (!document.getElementById("focus").classList.contains("off")) fail("start window still open");
      step(20); const alive = H.critters.filter(c => c.state !== "dead").length; if (alive) fail("peace: live blobs " + alive);
      for (const p of ["Afternoon", "Evening", "Night", "Morning"]) { click(p); step(5); const mid = Y.state.p < 1 || (N.t > 0 && N.t < 1); step(9); const k = p.toLowerCase(); if (!mid) fail(p + ": not changing after 5 s"); if (Y.state.phase !== k || Y.state.p < 1 || N.t !== (k === "night" ? 1 : 0)) fail(p + ": " + Y.state.phase + " p=" + Y.state.p + " t=" + N.t); if ((TO.state.phase === "lit") !== (k === "night")) fail(p + ": torch " + TO.state.phase); }
      for (const p of ["night", "afternoon", "evening", "morning"]) { jump(p); step(.6); if (Y.state.phase !== p || N.t !== (p === "night" ? 1 : 0)) fail("jump " + p + " t=" + N.t); }
      const sl = document.getElementById("labScrub"), sc = v => { sl.value = v; sl.oninput(); step(.6); };
      for (let v = 0; v <= 4; v += .25) { sc(v); const want = v <= 2 ? 0 : v <= 3 ? v - 2 : 4 - v; if (Math.abs(N.t - want) > 1e-6) fail("scrub " + v + " t=" + N.t); }
      sc(2.5); click("Morning"); step(12); if (N.t !== 0 || Y.state.phase !== "morning") fail("leaving a scrubbed dusk: t=" + N.t + " " + Y.state.phase);
      sc(3.5); click("Night"); step(12); if (N.t !== 1) fail("scrubbed dawn back to night: t=" + N.t);
      click("0.25"); if (LAB.ts !== .25) fail("speed button"); click("1×"); click("Close-up"); step(.1); if (!LAB.close) fail("close-up"); click("Close-up");
      click("No enemies"); if (LAB.peace) fail("peace toggle");
      L("live=" + alive);
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    window.requestAnimationFrame = () => 0; // done: stop the game so the test browser can exit
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
