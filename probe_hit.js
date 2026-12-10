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
      const vis = () => { const m = new Map(); S.scene.traverseVisible(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) m.set(o.uuid, o); }); return m; };
      const path = o => { let p = [], q = o; for (let k = 0; q && k < 5; k++, q = q.parent) p.push(q.name || q.type); return p.join("<"); };
      const desc = o => { const mats = [].concat(o.material); return path(o) + "[" + mats.map(m => m.type + (m.map ? "+map" : "") + (m.transparent ? "+tr" : "") + (m.vertexColors ? "+vc" : "") + (m.onBeforeCompile && m.onBeforeCompile.toString().length > 20 ? "+obc" : "")).join(",") + (o.castShadow ? " cs" : "") + (o.isInstancedMesh ? " inst" : "") + "]"; };
      r0(S.scene, S.camera); r0(S.scene, S.camera);
      // control: one frame without a hit
      let v0 = vis(), p0 = progs(); for(let k=0;k<6;k++){step(1); r0(S.scene, S.camera);}
      out.log.push("control 6 frames: programs +" + (progs() - p0) + " newVisible=" + [...vis().keys()].filter(k => !v0.has(k)).length);
      v0 = vis(); p0 = progs();
      window.__np({ x: H.player.x + 1, y: H.player.y }); step(1); r0(S.scene, S.camera);
      const v1 = vis(); const nv = [...v1.values()].filter(o => !v0.has(o.uuid));
      out.log.push("after hit: programs +" + (progs() - p0) + " newVisible=" + nv.length);
      const grp = {}; nv.forEach(o => { const d = desc(o); grp[d] = (grp[d] || 0) + 1; });
      out.log.push("NEW: " + Object.entries(grp).map(([k, v]) => v + "x " + k).join(" | "));
      out.log.push("newProg: " + R.info.programs.slice(p0).map(p => p.name + "#" + p.cacheKey.length).join(","));
      const vA = vis(); const pA = progs();
      for (let k = 0; k < 5; k++) { step(1); r0(S.scene, S.camera); out.log.push("f" + k + " +" + (progs() - pA)); }
      const nv2 = [...vis().values()].filter(o => !vA.has(o.uuid)); const g2 = {}; nv2.forEach(o => { const d = desc(o); g2[d] = (g2[d] || 0) + 1; });
      out.log.push("NEW2: " + Object.entries(g2).map(([k, v]) => v + "x " + k).join(" | "));
      out.log.push("hp=" + JSON.stringify(H.health.state) + " invul=" + H.health.invulnerable);
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 2500);
})();
