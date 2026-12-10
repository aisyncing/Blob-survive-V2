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
      click("Start test run"); step(1);
      if (H.run.mode !== "run") fail("start: not in a run");
      step(20);
      const alive = H.critters.filter(c => c.state !== "dead").length; L("live after 20s peace=" + alive + " " + JSON.stringify(H.critters.filter(c => c.state !== "dead").map(c => [c.state, c.tier, c.hp, c.kind])));
      if (alive !== 0) fail("peace: live blobs " + alive);
      click("Make it night"); step(4);
      L("night t=" + N.t.toFixed(2) + " torch=" + TO.state.phase + " k=" + TO.state.k);
      if (N.t < 0.99 || TO.state.phase !== "lit") fail("night button: t=" + N.t + " torch=" + TO.state.phase);
      click("Close-up"); step(0.1);
      if (!LAB.close) fail("close-up not on");
      render0.call(R, S.scene, S.camera); out.shots.lab_closeup_night = R.domElement.toDataURL("image/png");
      click("0.25"); if (LAB.ts !== 0.25) fail("speed button");
      click("Make it day"); step(1); // 1 s real at 0.25x = 0.25 s game time
      L("slow douse after 1s: " + TO.state.phase);
      if (TO.state.phase !== "dousing") fail("slow-mo: douse should still be running, got " + TO.state.phase);
      click("1×"); step(3);
      if (TO.state.phase !== "off" || N.t > 0.01) fail("day button: " + TO.state.phase + " t=" + N.t);
      render0.call(R, S.scene, S.camera); out.shots.lab_closeup_day = R.domElement.toDataURL("image/png");
      click("No enemies"); if (LAB.peace) fail("peace toggle");
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
