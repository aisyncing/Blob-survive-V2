// Health crates and the health pickup (a round green medal with a white cross that floats and spins). Plain script: defines one global, __HEAL.
var __HEAL = (() => {
  const GREEN = "#14945f", WHITE = "#ffffff";
  // meadow positions [x, y] of the crates that always hold a health pickup (world units, hero starts near 0,0)
  const spots = [[-9.5, -9.5], [15.5, -12.5], [20.5, 5.5], [12.5, 14.5], [-15.5, 11.5], [-22.5, -3.5], [-27.5, -11.5], [0.5, -20.5], [31.5, 10.5], [-2.5, 20.5], [-24.5, 22.5], [36.5, -2.5]];
  const crates = () => spots.map(([x, y]) => ({ x, y, s: 1.2, heal: true }));
  let K = null, medalGeo, medalMat, badgeGeo, badgeMat;
  const init = (k) => { K = k; };

  // join simple shapes into one mesh, one colour per part
  function join(parts) {
    const pos = [], nor = [], col = [];
    for (const [geo, color] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, c = new K.Color(color), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    }
    const g = new K.Geo();
    g.setAttribute("position", new K.F32(pos, 3)); g.setAttribute("normal", new K.F32(nor, 3)); g.setAttribute("color", new K.F32(col, 3));
    return g;
  }
  function medal() {
    if (!medalGeo) {
      const disc = (r, h) => new K.Cyl(r, r, h, 40).rotateX(Math.PI / 2);
      medalGeo = join([[disc(0.8, 0.2), WHITE], [disc(0.7, 0.27), GREEN], [new K.Box(0.3, 0.92, 0.37), WHITE], [new K.Box(0.92, 0.3, 0.369), WHITE]]);
      medalMat = K.toon("#ffffff", { vertexColors: true });
      // a little glow in its own colours, so it stays readable at night
      medalMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.28;"); };
    }
    const m = new K.Mesh(medalGeo, medalMat); m.castShadow = true; return m;
  }
  // the same cross on the four sides and the lid of a health crate
  function badge(mesh, s) {
    if (!badgeGeo) {
      const face = (w, h, d) => [new K.Box(w, h, 0.03).translate(0, 0, d), 0], parts = [];
      for (let f = 0; f < 5; f++) for (const [w, h, d, c] of [[0.62, 0.62, 0.505, GREEN], [0.15, 0.46, 0.515, WHITE], [0.46, 0.15, 0.5151, WHITE]]) {
        const g = face(w, h, d)[0]; if (f < 4) g.rotateY(f * Math.PI / 2); else g.rotateX(-Math.PI / 2); parts.push([g, c]);
      }
      badgeGeo = join(parts); badgeMat = K.toon("#ffffff", { vertexColors: true });
    }
    const b = new K.Mesh(badgeGeo, badgeMat); b.scale.setScalar(s); b.receiveShadow = true; mesh.add(b);
  }
  return { init, crates, medal, badge, spots };
})();
