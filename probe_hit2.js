(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], log: [] };
    try {
      let T = performance.now(); const S = H.stage, R = S.renderer, r0 = R.render.bind(R);
      R.render = () => {};
      const frame = () => { T += 1000 / 60; X.Am(T); }, step = n => { for (let k = 0; k < n; k++) frame(); };
      H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      step(150); H.run.state = "playing";
      const progs = () => R.info.programs.length;
      r0(S.scene, S.camera); r0(S.scene, S.camera);
      const root = H.heroes ? (Array.isArray(H.heroes) ? H.heroes[0].root : null) : null;
      const lights = []; S.scene.traverse(o => { if (o.isLight) { let p = [], q = o; while (q) { p.push(q.name || q.type); q = q.parent; } lights.push(o.type + (o.castShadow ? "(cs)" : "") + " vis=" + o.visible + " I=" + (+o.intensity).toFixed(2) + " path=" + p.slice(0, 6).join("<")); } });
      out.log.push("lights: " + lights.join(" || "));
      // find hero root: ancestor of the torch glove
      let glove = S.scene.getObjectByName("torchGlove"), hr = glove; while (hr && hr.parent && hr.parent !== S.scene) hr = hr.parent;
      out.log.push("heroRoot=" + (hr && (hr.name || hr.type)) + " sameAsHeroesRoot=" + (root === hr));
      const p0 = progs(); hr.visible = false; r0(S.scene, S.camera); out.log.push("hidden: +" + (progs() - p0));
      hr.visible = true; r0(S.scene, S.camera); out.log.push("shown again: +" + (progs() - p0));
      // which light lives inside the hero root?
      const inside = []; hr.traverse(o => { if (o.isLight) inside.push(o.type + (o.castShadow ? "(cs)" : "")); }); out.log.push("lights inside hero root: " + inside.join(","));
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
