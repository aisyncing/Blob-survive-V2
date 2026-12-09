// Night lighting. Defines global __NIGHT. Library classes come in through opts so this file has no imports:
// opts = { Col: Color, V3: Vector3, PL: PointLight, extras: [lights scaled by sunK], eyeGeos: () => [BufferGeometry] }
var __NIGHT = (function () {
  const N = { lampK: 0.1, lampMul: 1, t: 0, target: 0, rate: 0, torchK: 0, manualK: false, anchor: null, ready: false };
  let scene, hemi, sun, look, O, torch, dayBg, dayFog, voidTheme = false, c0, c1, tmp, v3, eyeState = null, eyeT = -1, clock = 0;
  const lerp = (a, b, t) => a + (b - a) * t;
  N.isDesktop = () => { try { return !matchMedia("(pointer:coarse)").matches && innerWidth >= 900; } catch (e) { return false; } };
  // castShadow is decided once at init and never toggled afterwards (a change would alter the shader programs: a recompile hitch).
  // Tests may call applyShadow() to re-decide, which is an explicit test hook, not part of the game loop.
  N.applyShadow = () => {
    const d = N.isDesktop() && look.torch.shadowDesktop !== false;
    torch.castShadow = d;
    if (d) {
      torch.shadow.autoUpdate = false; // no cube shadow passes while the torch is off; update() switches it on at night
      torch.shadow.mapSize.set(256, 256); torch.shadow.bias = -0.002; torch.shadow.camera.near = 0.3; torch.shadow.camera.far = look.torch.distance; }
    return d;
  };
  N.init = function (sc, h, s, lk, opts) {
    scene = sc; hemi = h; sun = s; look = lk; N.look = lk; O = opts || {};
    c0 = new O.Col(); c1 = new O.Col(); tmp = new O.Col(); v3 = new O.V3();
    dayBg = new O.Col("#16232e"); dayFog = new O.Col("#1b2a33");
    N.lights = [h, s].concat(O.extras || []);
    for (const l of N.lights) { l.userData.dayI ??= l.intensity; l.userData.dayCol = l.color.clone(); if (l.groundColor) l.userData.dayGround = l.groundColor.clone(); }
    const T = look.torch;
    torch = new O.PL(T.color, 0, T.distance, T.decay);
    torch.visible = true; torch.name = "nightTorch"; // always in the scene (intensity 0 by day) so the light count never changes
    scene.add(torch); N.torch = torch;
    N.applyShadow();
    N.ready = true;
    prepEyes();
  };
  // Compile every material's program once with the night state applied, then restore day (called once after the scene is built).
  // mkDummies() (optional) adds temporary visible meshes that use the real critter materials/geometries (one per tier) and returns
  // remove functions, so their programs (main pass and torch-shadow "distance" pass) are built at load, not on the first night frame.
  // arm(): run warm() on the first update() (the first game frame, before its render) so the scene already holds the theme's lamps and the
  // programs match the runtime light set; warming at scene-build time produced programs with different light counts.
  // Program cache keys include the scene's light counts, which differ per stage (and between the menu and a run), so warm() is re-armed at
  // run start / game over / theme change and only does work when the visible-light signature differs from the last warm.
  let armed = null, armArgs = null, armDelay = 0, lastSig = "";
  N.arm = function (camera, mkDummies) { armArgs = [camera, mkDummies]; armed = armArgs; armDelay = 0; };
  // delay: frames to wait so the run's camera has settled (the light counts in the program key depend on it)
  N.rearm = function (delay) { if (armArgs) { armed = armArgs; armDelay = delay || 0; } };
  const lightSig = () => { const c = {}; scene.traverse(o => { if (o.isLight && o.visible) c[o.type] = (c[o.type] || 0) + 1; }); return JSON.stringify(c) + (torch.castShadow ? "s" : ""); };
  N.warm = function (camera, mkDummies) {
    if (!N.ready || !O.renderer || !O.renderer.compile) return;
    const sig = lightSig(); lastSig = sig; N.warmSig = sig; N.warmCount = (N.warmCount || 0) + 1;
    const t0 = N.t, tg = N.target, mk = N.manualK;
    let rm = [];
    try { rm = (mkDummies && mkDummies()) || []; } catch (e) { N.warmError = String(e); }
    N.warmDummies = rm.length;
    N.tune();
    N.t = 1; N.manualK = false; N.update(0, 0, 0);
    try {
      const pr = O.renderer.info.programs; N.warmProgs = [pr ? pr.length : -1];
      O.renderer.compile(scene, camera); N.warmProgs.push(pr ? pr.length : -1);
      // compile() skips the shadow pass, whose point-light "distance" programs would otherwise build on the first night frame
      if (torch.castShadow) { torch.shadow.needsUpdate = true; O.renderer.render(scene, camera); N.warmProgs.push(pr ? pr.length : -1); }
    } catch (e) {}
    for (const f of rm) { try { f(); } catch (e) {} }
    prepEyes();
    N.t = t0; N.target = tg; N.manualK = mk; N.update(0, 0, 0);
  };
  // Perf audit fix 3: dense instanced plants (grass, flowers) stop casting shadows; they were drawn again into the
  // 1024 sun shadow map and the torch cube shadow. castShadow on a mesh is not part of any program key, so no recompile.
  N.tune = function () { let n = 0; scene.traverse(o => { if (o.isInstancedMesh && o.count >= 40 && o.castShadow) { o.castShadow = false; n++; } }); N.tuned = n; };
  // theme code reports the daytime background / fog (these are what t=0 shows)
  N.setDay = function (bg, fog, isVoid) { if (!N.ready) return; N.rearm(24); dayBg.set(bg); dayFog.set(fog); voidTheme = !!isVoid; };
  N.go = function (target, seconds) { N.target = target; N.rate = seconds > 0 ? 1 / seconds : 1e9; if (!(seconds > 0)) N.t = target; };
  N.setAnchor = function (o) { N.anchor = o || null; };
  N.setTorchK = function (k) { N.manualK = k !== null && k !== undefined; if (N.manualK) N.torchK = k; };
  N.reset = function () {
    N.t = 0; N.target = 0; N.torchK = 0; N.manualK = false;
    if (N.ready) N.update(0, 0, 0);
  };
  // Scan the dark eye vertices once (at init, or the first day frame the critter geometries exist), never on a night frame.
  N.eyeScans = 0;
  function prepEyes() {
    if (eyeState || !O.eyeGeos || !look.eyes) return;
    const gs = O.eyeGeos() || [];
    if (!gs.length) return;
    const dark = new O.Col("#120e0e"), glow = new O.Col(look.eyes.color);
    eyeState = { glow, list: [] };
    for (const g of gs) {
      const a = g.attributes.color; if (!a) continue;
      const idx = [];
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - dark.r) < .004 && Math.abs(a.getY(i) - dark.g) < .004 && Math.abs(a.getZ(i) - dark.b) < .004) idx.push(i);
      eyeState.list.push({ a, idx, r: dark.r, g: dark.g, b: dark.b });
    }
    eyeT = 0; N.eyeScans++;
  }
  function eyes(t) {
    if (!eyeState) prepEyes();
    if (!eyeState || t === eyeT) return; eyeT = t;
    const k = 1 + (look.eyes.strength - 1) * t, G = eyeState.glow;
    for (const e of eyeState.list) { const r = lerp(e.r, G.r * k, t), g = lerp(e.g, G.g * k, t), b = lerp(e.b, G.b * k, t); for (const i of e.idx) e.a.setXYZ(i, r, g, b); e.a.needsUpdate = true; }
  }
  N.update = function (dt, heroX, heroZ, torso) {
    if (!N.ready) return;
    if (armed && --armDelay < 0) { const a = armed; armed = null; N.warm(a[0], a[1]); }
    clock += dt;
    if (N.t !== N.target) { const d = N.rate * dt; N.t = N.target > N.t ? Math.min(N.target, N.t + d) : Math.max(N.target, N.t - d); }
    const t = N.t;
    N.lampMul = lerp(1, N.lampK, t);
    if (O.renderer) O.renderer.toneMappingExposure = lerp(1, look.exposure ?? 1, t); // darkens lamps, emissives and toon shading together; the torch is boosted to compensate // stage lamps (nested point lights) flicker in the game code; it multiplies by this
    // day lights
    for (let i = 0; i < N.lights.length; i++) {
      const l = N.lights[i], u = l.userData, K = i === 0 ? look.hemiK : look.sunK;
      l.intensity = u.dayI * lerp(1, K, t);
      if (i === 0) { l.color.copy(u.dayCol).lerp(c0.set(look.hemiSky), t); l.groundColor.copy(u.dayGround).lerp(c1.set(look.hemiGround), t); }
      else if (i === 1) l.color.copy(u.dayCol).lerp(c0.set(look.sunColor), t);
    }
    // background and fog (themes write the day value through setDay)
    if (scene.background && scene.background.isColor) scene.background.copy(dayBg).lerp(voidTheme ? dayBg : c0.set(look.bg), t);
    if (scene.fog) scene.fog.color.copy(dayFog).lerp(voidTheme ? dayFog : c0.set(look.fog), t);
    // torch
    if (!N.manualK) N.torchK = t;
    const on = t > 0 && N.torchK > 0;
    torch.distance = look.torch.distance; torch.decay = look.torch.decay;
    if (torch.castShadow) torch.shadow.autoUpdate = on;
    if (!on) torch.intensity = 0;
    else {
      const a = N.anchor;
      if (a) a.getWorldPosition(v3);
      else if (torso) { v3.set(look.torch.local[0], look.torch.local[1], look.torch.local[2]); torso.localToWorld(v3); }
      else v3.set(heroX + look.torch.local[0], look.torch.local[1], heroZ + look.torch.local[2]);
      const fl = look.torch.flicker, c = clock;
      const f = 0.5 * Math.sin(c * 9.3) + 0.3 * Math.sin(c * 23.7 + 1.3) + 0.2 * (Math.random() * 2 - 1);
      torch.intensity = look.torch.intensity * N.torchK * (1 + fl * f) / lerp(1, look.exposure ?? 1, t);
      torch.position.set(v3.x + 0.03 * Math.sin(c * 7.1), v3.y + 0.03 * Math.sin(c * 11.3 + 2), v3.z + 0.03 * Math.sin(c * 8.9 + 4));
    }
    eyes(t);
  };
  return N;
})();
window.__NIGHT = __NIGHT;
