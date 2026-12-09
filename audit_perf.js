// Performance audit probe (no real renders: scene census only, so it cannot hang on SwiftShader).
// Per arena, day vs night: meshes, visible meshes, triangles, lights by type, shadow casters,
// distinct materials, and how the census grows with 0/25/50/100 live blobs.
(function w() {
  if (!window.__hero || !window.__x) return setTimeout(w, 250);
  setTimeout(() => {
    const H = window.__hero, X = window.__x, out = { errs: window.__errs || [], fails: [], table: [], log: [], shots: {} };
    try {
      const S = H.stage, N = window.__NIGHT;
      S.renderer.render = () => {};
      let T = performance.now();
      const frame = () => { T += 1000 / 60; X.Am(T); };
      const step = s => { for (let k = 0, n = Math.round(s * 60); k < n; k++) frame(); };
      const census = () => {
        const c = { meshes: 0, visMeshes: 0, tris: 0, lights: {}, shadowLights: 0, casters: 0, mats: new Set(), instanced: 0 };
        S.scene.traverseVisible(o => {
          if (o.isLight) { c.lights[o.type] = (c.lights[o.type] || 0) + 1; if (o.castShadow) c.shadowLights++; }
          if (o.isMesh || o.isPoints || o.isLine) {
            c.visMeshes++;
            if (o.isInstancedMesh) c.instanced++;
            if (o.castShadow) c.casters++;
            const g = o.geometry; if (g) { const n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0); c.tris += (n / 3) * (o.isInstancedMesh ? o.count : 1); }
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m && c.mats.add(m.type));
          }
        });
        S.scene.traverse(o => { if (o.isMesh) c.meshes++; });
        return { meshes: c.meshes, vis: c.visMeshes, tris: Math.round(c.tris), lights: c.lights, shadowLights: c.shadowLights, casters: c.casters, instanced: c.instanced, matTypes: [...c.mats].join("/") };
      };
      H.setMode("play"); H.choose(0); H.run.mode = "run";
      H.startRun(); H.tutorial.skip(); step(1);
      const r = S.renderer;
      out.log.push("pixelRatio=" + r.getPixelRatio() + " shadowType=" + r.shadowMap.type + " toneMapping=" + r.toneMapping);
      for (const st of ["meadow", "ruins", "courtyard", "range", "void"]) {
        try {
          H.arena.setStage(st); step(0.2);
          N && N.go(0, 0); step(0.1); const day = census();
          N && N.go(1, 0); step(0.1); const night = census();
          N && N.go(0, 0); step(0.1);
          out.table.push({ stage: st, day, night });
        } catch (e) { out.log.push("stage " + st + " err " + e.message); }
      }
      H.arena.setStage("meadow"); step(0.2);
      // blob scaling
      for (const c of H.critters.slice()) H.damageAs(c, "test");
      step(1);
      const base = census();
      const scale = [{ n: 0, ...base }];
      let made = 0;
      for (const target of [25, 50, 100]) {
        while (made < target) { const a = made * 2.4, d = 6 + (made % 5) * 2; H.addCritter(new X.va({ tier: ["small", "mid", "big"][made % 3], x: d * Math.cos(a), y: d * Math.sin(a), warn: .01, rise: .01, speedK: .001 })); made++; }
        step(0.5);
        const c = census(); scale.push({ n: target, live: H.critters.filter(k => k.state !== "dead").length, ...c });
      }
      out.scale = scale;
      out.perf = window.__PERF ? { hitches: window.__PERF.hitches.length } : null;
    } catch (e) { out.ex = String(e.stack || e); out.fails.push("exception"); }
    out.ex = (out.ex || "") + " | " + out.log.join(" ; ");
    const pre = document.createElement("pre"); pre.id = "probe"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
})();
