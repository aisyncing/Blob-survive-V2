// Level check for the 96x64 meadow (patch_level.mjs).
//   powershell -ExecutionPolicy Bypass -File run_night.ps1 -Game <html> -Script check_level.js -Size "640,360"
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    const fail = s => out.fails.push(s), L = s => out.log.push(s);
    try {
      let T = performance.now(); H.stage.renderer.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      step(1);
      const ar = H.arena, W = ar.world, P = H.player, b = W.bounds;
      L("stage=" + ar.stageName + " bounds=" + [b.minX, b.maxX, b.minY, b.maxY] + " trees=" + (W.trees || []).length + " circles=" + W.circles.length + " boxes=" + W.boxes.length + " noSpawn=" + (W.noSpawn || []).length);
      if (ar.stageName !== "meadow") fail("stage " + ar.stageName);
      if (!(b.maxX - b.minX === 96 && b.maxY - b.minY === 64)) fail("bounds not 96x64");
      if (!(W.trees && W.trees.length >= 100)) fail("too few tree canopies: " + (W.trees || []).length);
      if (W.circles.some(c => c.rb !== undefined)) fail("trees leaked into the player's solid circles");
      if (W.circles.length > 20) fail("too many solid circles for the player: " + W.circles.length);
      // solids stay >= 4 tiles from the border (boxes other than the border ring itself, circles)
      const BORDER = 3.5; let nearEdge = 0;
      for (const bx of W.boxes) { if (bx.hw > 40 || bx.hh > 25) continue; /* the border ring itself */ if (bx.x - bx.hw < b.minX + 5.9 || bx.x + bx.hw > b.maxX - 5.9 || bx.y - bx.hh < b.minY + 6.9 || bx.y + bx.hh > b.maxY - 6.9) { nearEdge++; L("edge box " + bx.kind + " " + [bx.x, bx.y, bx.hw, bx.hh]); } }
      for (const c of W.circles) if (c.x < b.minX + 6 || c.x > b.maxX - 6 || c.y < b.minY + 7 || c.y > b.maxY - 7) nearEdge++;
      if (nearEdge) fail(nearEdge + " solid objects within 4 tiles of the border");
      // player walks straight through a tree (offset by knockback, which is not blocked by trees)
      const tr = W.trees.find(t => Math.abs(t.x) < 30 && Math.abs(t.y) < 20 && Math.hypot(t.x, t.y) > 14) || W.trees[0];
      for (const t of W.trees) t.r = t.rb;
      P.x = tr.x - 3.5; P.y = tr.y; P.vx = P.vy = 0; P.kb.x = 55; P.kb.y = 0;
      let minD = 99, xs = [];
      for (let k = 0; k < 90; k++) { frame(); minD = Math.min(minD, Math.hypot(P.x - tr.x, P.y - tr.y)); }
      L("walk-through: tree=(" + tr.x.toFixed(1) + "," + tr.y.toFixed(1) + ") rb=" + tr.rb.toFixed(2) + " player ended x=" + P.x.toFixed(2) + " closest=" + minD.toFixed(2));
      if (!(P.x > tr.x + 0.8)) fail("player did not pass through the tree (x=" + P.x.toFixed(2) + ")");
      // enemies: run a real run for 45 s of game time with the player standing still in the open, check nobody sits in a canopy
      P.x = 0; P.y = 6; P.kb.x = P.kb.y = 0; P.vx = P.vy = 0;
      H.run.state = "playing";
      let seen = 0, inCanopy = 0, maxAlive = 0, spawnedInTree = 0;
      for (let k = 0; k < 45 * 60; k++) {
        frame();
        if (k % 6) continue;
        let alive = 0;
        for (const c of H.critters) { if (!c.alive) continue; alive++; seen++;
          for (const t of W.trees) { const underPlayer = Math.hypot(P.x - t.x, P.y - t.y) < t.rb + 0.15; if (!underPlayer && Math.hypot(c.x - t.x, c.y - t.y) < t.rb * 0.7) { inCanopy++; break; } } }
        maxAlive = Math.max(maxAlive, alive);
      }
      L("enemy sim: observations=" + seen + " maxAlive=" + maxAlive + " inCanopy=" + inCanopy + " hp=" + (H.health && H.health.hp));
      if (!(seen > 0)) fail("no enemies spawned in 45 s");
      if (inCanopy > Math.max(2, seen * 0.01)) fail("enemies found inside tree canopies: " + inCanopy + "/" + seen);
    } catch (e) { out.ex = String(e.stack || e); fail("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
