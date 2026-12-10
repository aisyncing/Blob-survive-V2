(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    try {
      const HIT = window.__HIT; let T = performance.now(); const S = H.stage, R = S.renderer; R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (let k = 0; k < 200; k++) frame(); H.run.state = "playing";
      const P = H.player, hp0 = H.health.state.hp; let hit = false, cx = 0;
      for (let k = 0; k < 600 && !hit; k++) { const c = (H.critters || []).find(c => c.hp > 0); if (c) { c.x = P.x + .35; c.y = P.y; cx = c.x; } frame(); hit = H.health.state.hp < hp0; }
      out.log.push("player.x=" + P.x.toFixed(2) + " foe.x=" + cx.toFixed(2) + " HIT.dx=" + HIT.dx.toFixed(2) + " dz=" + HIT.dz.toFixed(2));
      for (let k = 0; k < 4; k++) frame();
      const pv = HIT.matHero.pivot, root = HIT.matHero.root; pv.updateMatrixWorld(true);
      const V = root.position.constructor, top = pv.localToWorld(new V(0, 1.2, 0)), base = root.getWorldPosition(new V());
      out.log.push("pivot rot x=" + pv.rotation.x.toFixed(3) + " z=" + pv.rotation.z.toFixed(3) + " order=" + pv.rotation.order + " top-base dx=" + (top.x - base.x).toFixed(3) + " dz=" + (top.z - base.z).toFixed(3));
      let p = pv, chain = []; while (p) { chain.push((p.name || p.type) + " s=" + p.scale.x.toFixed(2) + "," + p.scale.y.toFixed(2) + "," + p.scale.z.toFixed(2) + " r=" + p.rotation.x.toFixed(2) + "," + p.rotation.y.toFixed(2) + "," + p.rotation.z.toFixed(2)); p = p.parent; }
      out.log.push(chain.join(" < "));
      out.log.push("cam scale " + S.camera.scale.x + " proj00 " + S.camera.projectionMatrix.elements[0].toFixed(3));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
