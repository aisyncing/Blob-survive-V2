// The Spoiled (approved enemy set): shapes from Blender, the shared material, and a viewer page to look at them and shoot them. Defines one global, __ENEMY.
var __ENEMY = (() => {
  const E = { set: 0, on: false, night: false, focus: "all", act: "stand", far: false };
  const NAMES = [{ t: "The Spoiled", s: "Sweets that went bad. The evil mirror of your candy heroes.", n: ["Mint Biter", "Dropped Scoop", "Birthday Brute"], c: [["#e02a35", "#fff0d2"], ["#7a4fc4", "#a883ea"], ["#24161b", "#c4152a"]] }];
  const TIERS = ["small", "mid", "big"], SPOT = [-2.75, -.55, 2.9], AT = [0, 14], cache = {}, $ = (q) => ui.querySelector(q);
  let H, T, ui, views = [], clock = 0, yaw = -.08, pitch = .17, zoom = 1, spin = true, look = null, drag = null, act = 0;
  const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const lin = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c < .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });
  E.geo = (tier, lod, T) => cache[E.set + tier + lod] ||= (() => {
    const D = __ENEMY_DATA[E.set][tier], g = shape(D[lod], T, true), p = {}; for (const k in D.piv) p[k] = new T.V3(...D.piv[k]); p.extra = D.extra; return { geo: g, pivots: p };
  })();
  E.partGeo = (S) => shape(S, H.Tg, false);
  function shape(S, T, skin) {
    const g = new T.Geo(), w = Float32Array.from(raw(S.sw, Uint8Array), (v) => v / 255);
    for (let i = 0; i < w.length; i += 4) { const t = w[i] + w[i + 1] + w[i + 2] + w[i + 3] || 1; for (let k = 0; k < 4; k++) w[i + k] /= t; }
    const set = (n, a, k) => g.setAttribute(n, new T.Attr(a, k));
    set("position", Float32Array.from(raw(S.pos, Int16Array), (v) => v / 6000), 3); set("normal", Float32Array.from(raw(S.nor, Int8Array), (v) => v / 127), 3); set("color", Float32Array.from(raw(S.col, Uint8Array), (v) => lin[v]), 3);
    if (skin) { set("skinIndex", Uint16Array.from(raw(S.si, Uint8Array)), 4); set("skinWeight", w, 4); } set("aGl", Float32Array.from(raw(S.gl, Uint8Array)), 1); g.setIndex(new T.Attr(raw(S.idx, S.big ? Uint32Array : Uint16Array), 1)); return g;
  }
  // bones beyond the usual seven hang on their parents
  E.extra = (p, t) => { const id = { root: 0, body: 1, head: 2 }; (p.extra || []).forEach(([name, par], i) => { const b = new t[0].constructor(); id[name] = 7 + i; b.position.copy(p[name]).sub(par in p ? p[par] : p.root); t[id[par]].add(b); t.push(b); }); return t; };
  // eyes and flames shine (also at night, when the game darkens everything), candy and shells get a soft highlight
  const uGlow = { get value() { return .85 / Math.max(.15, H ? H.renderer.toneMappingExposure : 1); } }, uSpec = { get value() { const e = H ? H.renderer.toneMappingExposure : 1; return (e < .9 ? .1 : .34) * (1 - .75 * (H ? H.night() : 0)); } };
  // at night: flames burn white-hot, and a little of their own colour plus a warm edge keeps the sweets visible outside the torch light
  const ex = () => Math.max(.15, H ? H.renderer.toneMappingExposure : 1), nt = () => H ? H.night() : 0, uFire = { get value() { return (1.05 + .9 * nt()) / ex(); } }, uFill = { get value() { return .1 * nt() / ex(); } };
  E.mat = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGlow = uGlow; s.uniforms.uSpec = uSpec; s.uniforms.uFire = uFire; s.uniforms.uFill = uFill;
      s.vertexShader = "attribute float aGl;\nvarying float vGl;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvGl = aGl;");
      s.fragmentShader = "uniform float uGlow;\nuniform float uSpec;\nuniform float uFire;\nuniform float uFill;\nvarying float vGl;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat eye_ = 1.0 - smoothstep(0.0, 0.2, abs(vGl - 1.0)); float gls_ = smoothstep(1.6, 2.0, vGl) * (1.0 - step(2.5, vGl));\ntotalEmissiveRadiance += vColor.rgb * (eye_ * uGlow + step(2.5, vGl) * uFire);\ntotalEmissiveRadiance += (vColor.rgb + (vColor.rgb * 0.7 + vec3(0.5, 0.16, 0.1)) * pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.0)) * uFill;\nfloat sp_ = pow(max(dot(normal, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 34.0) + 0.25 * pow(1.0 - abs(normal.z), 4.0);\ntotalEmissiveRadiance += vec3(1.0, 0.97, 0.92) * sp_ * gls_ * uSpec;");
    };
    m.customProgramCacheKey = () => "enemy"; return m;
  };
  const colors = () => TIERS.forEach((t, k) => { H.colors[t].body = NAMES[E.set].c[k][0]; H.colors[t].tuft = NAMES[E.set].c[k][1]; });
  E.pick = (i) => { E.set = i; colors(); if (E.on) show(); paint(); };

  // ---------- the viewer ----------
  function clear() { for (const v of views) drop(v); views = []; }
  function drop(v) { __SPOILED.clear(v.g); v.w.dispose(); H.scene.remove(v.g); }
  function make(k) {
    const g = new T.Group(); g.position.set(AT[0] + SPOT[k], 0, AT[1]); H.scene.add(g); g.updateMatrixWorld(true); const c = H.critter({ tier: TIERS[k], x: 0, y: 0, warn: 0, rise: 0 }); c.heading = 0;
    const w = H.view(g, c), full = E.geo(TIERS[k], "full", H.Tg).geo; w.hiGeo = w.lowGeo = w.body.geometry = full; return { g, c, w, k, a: 0, R: 0, hits: 0, dead: 0 };
  }
  function show() { clear(); TIERS.forEach((t, k) => views.push(make(k))); }
  const HITS = [2, 4, 8]; let shots = [], nextT = 0;
  E.shoot = () => { const list = E.focus === "all" || E.far ? views : views.filter((v) => TIERS[v.k] === E.focus), v = list.filter((q) => !q.dead)[0] && list.filter((q) => !q.dead)[nextT++ % list.filter((q) => !q.dead).length]; if (v) for (let i = 0; i < 2; i++) shots.push({ v, t: .12 + i * .11 }); };
  function fire(v) {
    if (v.dead) return; const h = H.hero(), p = h.root.position, tx = v.g.position.x + v.c.x, tz = v.g.position.z + v.c.y, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), ax = dx / d, az = dz / d, m = h.muzzleWorld(new T.V3(), 0); h.fire(0); H.fx.flash(m.x, m.y, m.z, ax, az, 1.5); H.sound(); H.fx.sheet("impact", tx - ax * v.c.r * .8, v.c.r * 1.4, tz - az * v.c.r * .8, .9, .22);
    v.w.hit(ax, az, 9); v.hits++; v.c.hp = v.c.maxHp * Math.max(0, 1 - v.hits / HITS[v.k]); if (v.hits < HITS[v.k]) return; v.c.state = "dead"; v.c.alive = false; v.dead = .001; v.w.kill(ax, az, H.style(TIERS[v.k]));
    const n = H.colors[TIERS[v.k]]; if (v.k === 0) for (let i = 0; i < 12; i++) H.fx.chunk(tx, .5, tz, ax * 3 + Math.random() * 6 - 3, 2 + Math.random() * 4, az * 3 + Math.random() * 6 - 3, .07, i % 2 ? n.body : n.tuft, .8);
  }
  E.open = () => {
    E.on = true; H.start(); document.body.classList.add("enemy-view"); spin = true; look = null; H.blast(AT[0] - 2.7, AT[1] + 6.7, 4); show(); light(); paint();
  };
  function light() { if (E.night) { H.day(3); H.torch(true); } else { H.torch(false); H.day(.55); } }
  E.update = (dt) => {
    if (!E.on) return; clock += dt; const solo = E.focus !== "all" && !E.far, fk = solo ? TIERS.indexOf(E.focus) : -1; if (spin && !drag) yaw = -.08 + Math.sin(clock * .4) * (E.focus === "all" ? .3 : .85);
    for (const q of shots) if ((q.t -= dt) <= 0) { fire(q.v); q.done = 1; } shots = shots.filter((q) => !q.done);
    { const aimAt = shots[0]?.v || (clock - (E.lastAim?.t ?? -9) < .5 && E.lastAim.v); if (shots[0]) E.lastAim = { t: clock, v: shots[0].v }; const x = fk < 0 ? AT[0] - 4.6 : AT[0] + SPOT[fk] - [1.9, 3.1, 4.2][fk], z = AT[1] - (fk < 0 ? .2 : 1.1); H.freeze(x, z, aimAt && views.includes(aimAt) ? Math.atan2(aimAt.g.position.x + aimAt.c.x - x, aimAt.g.position.z + aimAt.c.y - z) : .36); }
    act += dt; const cyc = act % 2.4;
    views.forEach((v, i) => {
      v.g.visible = !solo || E.focus === TIERS[v.k]; const c = v.c;
      if (v.dead) { v.dead += dt; if (v.dead > 4) { drop(v); views[i] = make(v.k); return; } }
      else {
        const R = E.act === "walk" ? (solo ? [.8, 1.15, 1.2][v.k] : [.45, .7, .6][v.k]) : 0; v.R += (R - v.R) * Math.min(1, dt * 2.5); if (R) v.a += c.speed * (solo ? .75 : .5) * dt / Math.max(.5, v.R); // moving: round and round on the spot
        c.x = Math.sin(v.a) * v.R; c.y = Math.cos(v.a) * v.R; const want = R ? v.a + Math.PI / 2 : 0, d = Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading)); c.heading += d * Math.min(1, dt * 7);
        c.state = "chase"; if (E.act === "attack") { c.state = cyc < .9 ? "chase" : cyc < 1.5 ? "windup" : cyc < 1.95 ? "recover" : "chase"; c.actDur = c.state === "windup" ? .6 : .45; c.t = c.state === "windup" ? 1.5 - cyc : 1.95 - cyc; }
      }
      v.w.update(dt, clock, 0);
    });
  };
  E.cam = () => {
    if (!E.on) return; const c = H.camera, k = TIERS.indexOf(E.focus), one = k >= 0, X0 = AT[0], wide = innerWidth / innerHeight;
    const tx = one ? X0 + SPOT[k] : X0 - .1, ty = one ? [.28, .62, 1.12][k] : 1.0, d = (one ? [2.9, 5.2, 8.4][k] : 12.4 * Math.max(1, 1.5 / wide)) * zoom;
    const goal = { x: tx, y: ty, d, a: yaw, p: pitch }; look ||= { ...goal }; for (const q in goal) look[q] += (goal[q] - look[q]) * .14;
    if (E.far) { c.position.set(X0, 25.6, AT[1] + 23); c.lookAt(X0, 0, AT[1]); c.fov = 34; } else { c.position.set(look.x + Math.sin(look.a) * Math.cos(look.p) * look.d, look.y + Math.sin(look.p) * look.d, AT[1] + Math.cos(look.a) * Math.cos(look.p) * look.d); c.lookAt(look.x, look.y - (one ? 0 : .25), AT[1]); c.fov = 34; }
    c.near = E.far ? .5 : Math.max(.2, look.d - (one ? [2, 3.4, 5][k] : 7)); c.aspect = wide; // the near plane cuts away grass between the camera and the enemies
    if (E.night) H.renderer.toneMappingExposure = .52; c.updateProjectionMatrix(); c.updateMatrixWorld(); const f = H.scene.fog; f.near = Math.max(f.near, 34);
  };
  E.fight = () => { E.on = false; shots.length = 0; clear(); H.hero().setVisible(true); H.camera.near = .5; H.camera.updateProjectionMatrix(); document.body.classList.remove("enemy-view"); H.fight(); paint(); };
  E.group = () => { const p = H.player; [["big", 1], ["mid", 3], ["small", 5]].forEach(([t, n], r) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = 8 + r + Math.random() * 2; H.add(H.critter({ tier: t, x: Math.max(-40, Math.min(40, p.x + Math.cos(a) * d)), y: Math.max(-25, Math.min(25, p.y + Math.sin(a) * d)), warn: .6, rise: .4 })); } }); };

  const CSS = `
#enemyUI{position:fixed;inset:0;z-index:30;display:none;pointer-events:none;color:#fff;font-family:var(--deco)} body.enemy-view #enemyUI{display:block}
body.enemy-view>*:not(#app):not(#enemyUI):not(script):not(style),body.enemy-view #app>*:not(#c){visibility:hidden!important;pointer-events:none!important}
#enemyUI .pad{position:absolute;inset:0;pointer-events:auto;cursor:grab;touch-action:none} #enemyUI .pad.drag{cursor:grabbing}
#enemyUI .top{position:absolute;left:0;right:0;top:22px;text-align:center}
#enemyUI h1{margin:0;font:400 clamp(34px,5vw,62px)/1 var(--display);letter-spacing:.04em;color:var(--yellow);-webkit-text-stroke:9px var(--navy);paint-order:stroke fill;text-shadow:0 5px 0 var(--navy)}
#enemyUI .sub{margin:10px 0 0;font-weight:700;font-size:18px;-webkit-text-stroke:5px var(--navy);paint-order:stroke fill}
#enemyUI .bar{position:absolute;left:0;right:0;bottom:22px;display:flex;flex-direction:column;align-items:center;gap:16px}
#enemyUI::after{content:"";position:absolute;left:0;right:0;bottom:0;height:170px;background:linear-gradient(0deg,#1a1636 22%,rgba(26,22,54,.75) 55%,transparent);z-index:-1}
#enemyUI .row{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 18px;pointer-events:auto}
#enemyUI button{--b:var(--navy2);font-size:14px;padding:11px 20px} #enemyUI button.sel{--b:var(--cyan)} #enemyUI .sets button{font-size:17px;padding:14px 26px} #enemyUI .sets button.sel{--b:var(--yellow);color:var(--navy);text-shadow:none}
#enemyUI .fight{--b:var(--fgpink)!important;font-size:17px!important;padding:14px 34px!important}
#enemyUI .tag{position:absolute;transform:translate(-50%,0);text-align:center;font:400 25px/1.05 var(--display);letter-spacing:.03em;-webkit-text-stroke:6px var(--navy);paint-order:stroke fill;white-space:nowrap} #enemyUI .tag small{display:block;font:700 14px var(--deco);color:#cfe9ff;-webkit-text-stroke:4px var(--navy)}
#enemyRun{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:7;display:none;gap:16px} body.in-run:not(.enemy-view):not(.paused) #enemyRun{display:flex} #enemyRun button{font-size:13px;padding:9px 16px;--b:var(--navy2)}
#enemyMenu{position:absolute;right:28px;bottom:34px;display:flex;gap:16px;align-items:center} #menu #enemyMenu button{font:700 15px var(--deco);letter-spacing:.06em;text-transform:uppercase;padding:12px 18px;--b:var(--cyan)}`;
  function build() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); ui = document.createElement("div"); ui.id = "enemyUI";
    const b = (a, v, t) => `<button data-a="${a}" data-v="${v}">${t}</button>`;
    ui.innerHTML = `<div class="pad"></div><div class="tags"></div><div class="top"><h1></h1><p class="sub"></p></div><div class="bar"><div class="row">${b("focus", "all", "All three")}${b("focus", "small", "Small")}${b("focus", "mid", "Medium")}${b("focus", "big", "Large")}<span style="width:8px"></span>${b("act", "stand", "Stand")}${b("act", "walk", "Move")}${b("act", "attack", "Attack")}<span style="width:8px"></span>${b("night", "", "Night")}${b("far", "", "Game camera")}</div><div class="row sets"><button class="fight" data-a="shoot" style="--b:var(--cyan)!important">Shoot</button><button class="fight" data-a="fight">Fight them</button></div></div>`;
    document.body.appendChild(ui); const run = document.createElement("div"); run.id = "enemyRun"; run.innerHTML = `<button data-a="group">Add a mixed group</button><button data-a="dark">Night on / off</button><button data-a="open">Back to the viewer</button>`; document.body.appendChild(run);
    const click = (e) => { const t = e.target.closest("button"); if (!t) return; H.unlock(); t.blur(); const a = t.dataset.a, v = t.dataset.v; if (a === "set") E.pick(+v); else if (a === "fight") E.fight(); else if (a === "open") E.open(); else if (a === "group") E.group(); else if (a === "shoot") E.shoot(); else if (a === "dark") { const n = H.night() < .5; H.day(n ? 3 : .55); H.torch(n); } else if (a === "night") { E.night = !E.night; light(); } else if (a === "far") E.far = !E.far; else { E[a] = v; if (a === "act") act = .7; if (a === "focus") { zoom = 1; E.far = false; } } paint(); };
    ui.addEventListener("click", click); run.addEventListener("click", click); for (const x of ["pointerdown", "mousedown"]) run.addEventListener(x, (e) => e.stopPropagation());
    const pad = $(".pad"); pad.onpointerdown = (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; spin = false; pad.setPointerCapture(e.pointerId); pad.classList.add("drag"); }; pad.onpointermove = (e) => { if (!drag) return; yaw = drag[2] - (e.clientX - drag[0]) * .008; pitch = Math.max(-.05, Math.min(1.35, drag[3] + (e.clientY - drag[1]) * .006)); }; pad.onpointerup = pad.onpointercancel = () => { drag = null; pad.classList.remove("drag"); };
    ui.addEventListener("wheel", (e) => { zoom = Math.max(.5, Math.min(2, zoom * (e.deltaY > 0 ? 1.1 : .91))); }, { passive: true });
    addEventListener("keydown", (e) => { if (!E.on) return; e.stopImmediatePropagation(); const k = e.code; if (k === "Space") { e.preventDefault(); H.unlock(); E.shoot(); } else if (k === "Enter") E.fight(); else if (k === "KeyN") { E.night = !E.night; light(); } paint(); }, true);
    const m = document.getElementById("menu"); if (m) { const d = document.createElement("div"); d.id = "enemyMenu"; d.innerHTML = `<button data-a="open">View the enemies</button>`; m.appendChild(d); d.addEventListener("click", (e) => { e.stopPropagation(); E.open(); }); }
  }
  function paint() {
    const N = NAMES[E.set]; $("h1").textContent = N.t; $(".sub").textContent = N.s;
    for (const b of ui.querySelectorAll("button[data-a]")) { const { a, v } = b.dataset; b.classList.toggle("sel", a === "set" ? +v === E.set : a === "night" ? E.night : a === "far" ? E.far : E[a] === v); }
  }
  E.tags = () => { // names under the enemies
    if (!E.on) return; const el = $(".tags"); if (E.far) { el.innerHTML = ""; return; } const v = new T.V3(); el.innerHTML = views.map((q) => { if (E.focus !== "all" && E.focus !== TIERS[q.k]) return ""; v.set(q.g.position.x, 0, AT[1] + [.75, 1.1, 1.8][q.k]).project(H.camera); return `<div class="tag" style="left:${(E.focus === "all" ? (v.x * .5 + .5) * innerWidth : innerWidth / 2).toFixed(1)}px;top:${Math.min(innerHeight - 190, (-v.y * .5 + .5) * innerHeight + 14).toFixed(1)}px">${NAMES[E.set].n[q.k]}<small>${["Small", "Medium", "Large"][q.k]}</small></div>`; }).join("");
  };
  E.init = (h) => { H = h; T = h.T; if (!__ENEMY_VIEW) { colors(); return; } build(); E.pick(0); setTimeout(() => { if (!window.__x) E.open(); }, 300); };
  return E;
})();
