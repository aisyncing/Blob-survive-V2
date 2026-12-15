// The meadow lake: a wave-equation water surface, buoyant bodies (hero + furries) and floating lily pads / petals.
// Plain script, defines one global: __LAKE. Meshes come from lake_blender.json (lake.blend). Library classes come in through init().
// Coordinates are game space: x right, y on the 2D map = world z. Heights (world y): ground 0, resting water WATER_Y.
var __LAKE = (() => {
  const D = __LAKE_DATA, CX = 34, CY = -19.5, RX = D.rx, RY = D.ry, DEP = D.dep, WATER_Y = -0.14, G = 16;
  const shp = (a) => 1 + .05 * Math.sin(2 * a + 1) + .04 * Math.sin(3 * a + 2.2) + .025 * Math.sin(5 * a); // same outline as the Blender basin
  // 0 = centre, 1 = shore line
  const sOf = (x, y) => { const u = (x - CX) / RX, v = (y - CY) / RY, r = Math.hypot(u, v); return r > 1.3 ? r : r / shp(Math.atan2(v, u)); };
  const bed = (s) => { const t = Math.min(1, Math.max(0, (1 - s) / .5)); return -DEP * t * t * (3 - 2 * t); };

  // ---- water grid: h_tt = div(c^2 grad h), c^2 = g * depth (shallow water), closed (reflecting) at the shore
  const DX = .15, NX = 125, NY = 81, N = NX * NY, X0 = CX - (NX - 1) / 2 * DX, Y0 = CY - (NY - 1) / 2 * DX, DT = 1 / 60;
  const h = new Float32Array(N), v = new Float32Array(N), foam = new Float32Array(N), bodyA = new Float32Array(N), bodyB = new Float32Array(N);
  const fx = new Float32Array(N), fy = new Float32Array(N), depth = new Float32Array(N), wet = new Uint8Array(N);
  let cells = 0, acc = 0, time = 0, calm = 0, bodyPrev = bodyA, bodyNow = bodyB;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i; depth[k] = Math.max(0, WATER_Y - bed(sOf(X0 + i * DX, Y0 + j * DX)));
    if (depth[k] > 0 && i && j && i < NX - 1 && j < NY - 1) { wet[k] = 1; cells++; }
  }
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const k = j * NX + i, c = (q) => wet[k] && wet[q] ? 9.8 * Math.max(.05, (depth[k] + depth[q]) / 2) / (DX * DX) : 0;
    fx[k] = c(k + 1); fy[k] = c(k + NX);
  }
  function stamp(arr, x, y, r, amt, cap) {
    const R = r * 2.2, i0 = Math.max(1, Math.ceil((x - R - X0) / DX)), i1 = Math.min(NX - 2, Math.floor((x + R - X0) / DX));
    const j0 = Math.max(1, Math.ceil((y - R - Y0) / DX)), j1 = Math.min(NY - 2, Math.floor((y + R - Y0) / DX));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i; if (!wet[k]) continue;
      const a = X0 + i * DX - x, b = Y0 + j * DX - y; arr[k] += amt * Math.exp(-(a * a + b * b) / (r * r));
      if (cap && arr[k] > cap) arr[k] = cap;
    }
  }
  function grid() {
    let sum = 0;
    for (let k = 0; k < N; k++) if (wet[k]) { const d = (bodyNow[k] - bodyPrev[k]) * .42; h[k] += d; foam[k] = Math.min(1, foam[k] + Math.max(0, Math.abs(d) * 4 - .04)); }
    for (let j = 1; j < NY - 1; j++) for (let i = 1, k = j * NX + 1; i < NX - 1; i++, k++) if (wet[k])
      v[k] += DT * (fx[k] * (h[k + 1] - h[k]) + fx[k - 1] * (h[k - 1] - h[k]) + fy[k] * (h[k + NX] - h[k]) + fy[k - NX] * (h[k - NX] - h[k]));
    let mx = 0;
    for (let k = 0; k < N; k++) if (wet[k]) {
      v[k] *= .992; h[k] += v[k] * DT; h[k] = Math.max(-.6, Math.min(.7, h[k])); sum += h[k];
      foam[k] = Math.max(0, foam[k] * .972 - .0015); const a = Math.abs(h[k]); if (a > mx) mx = a;
    }
    const m = sum / cells; for (let k = 0; k < N; k++) if (wet[k]) h[k] -= m; // the lake keeps its volume
    const t = bodyPrev; bodyPrev = bodyNow; bodyNow = t; bodyNow.fill(0);
    calm = mx;
  }
  // bilinear wave height above the resting level at a map point
  function at(x, y) {
    const a = Math.min(NX - 1.001, Math.max(0, (x - X0) / DX)), b = Math.min(NY - 1.001, Math.max(0, (y - Y0) / DX)), i = a | 0, j = b | 0, p = a - i, q = b - j, k = j * NX + i;
    return (h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + NX] * (1 - p) + h[k + NX + 1] * p) * q;
  }
  const inside = (x, y) => sOf(x, y) < 1;

  // ---- droplets
  const MAXD = 220, drops = []; let sfx = null, tick = false;
  function spray(x, y, n, up, out, r) {
    for (let i = 0; i < n && drops.length < MAXD; i++) {
      const a = Math.random() * 6.283, o = out * (.35 + Math.random() * .65);
      drops.push({ x: x + Math.cos(a) * r, y: WATER_Y + .05, z: y + Math.sin(a) * r, vx: Math.cos(a) * o, vy: up * (.45 + Math.random() * .55), vz: Math.sin(a) * o, s: .06 + Math.random() * .1 });
    }
  }
  // power 0..1+: push the surface down, throw a crown of droplets
  function splash(x, y, power, r = .6, quiet) {
    if (sOf(x, y) > 1.02) return false;
    stamp(v, x, y, r, -8 * power); stamp(v, x, y, r * 2, 2 * power); // the water pushed down comes up as a ring around it (no net volume)
    stamp(foam, x, y, r * 1.25, .85 * Math.min(1, power + .2), 1);
    spray(x, y, Math.round(8 + 34 * power), 2.5 + 4.5 * power, 1 + 2.6 * power, r * .8);
    for (const f of floats) { const a = f.x - x, b = f.y - y, d = Math.hypot(a, b) || 1, w = Math.exp(-d * d / (r * r * 9)) * power; f.vx += a / d * w * 3; f.vy += b / d * w * 3; f.spin += (Math.random() - .5) * w * 5; }
    if (sfx && !quiet) sfx(Math.min(1, power));
    S.splashes++; return true;
  }
  const poke = (x, y) => { if (sOf(x, y) < .98) { stamp(v, x, y, .22, -2); stamp(foam, x, y, .25, .5, 1); spray(x, y, 4, 2.4, .6, .05); } };

  // ---- vertical motion of a walking body. o = {x, y, r}; state in o.__z (height), o.__vz, o.__wet, o.__air
  // sink = how much of the body is under water at rest. Returns true while it is swimming.
  function body(o, dt, vx, vy, sink, hop) {
    const s = sOf(o.x, o.y);
    if (s > 1.12 && !o.__air && !o.__z) { o.__s = s; return false; }
    if (o.__z === undefined) { o.__z = 0; o.__vz = 0; o.__s = s; }
    const fl = s < 1 ? bed(s) : 0, w = s < 1 ? WATER_Y + at(o.x, o.y) : -9, sp = Math.hypot(vx, vy), was = o.__s; o.__s = s;
    if (!o.__air && !o.__wet && was >= 1 && s < 1 && sp > 2.5) { o.__air = true; o.__vz = hop; } // running off the bank = a leap
    const sub = w - o.__z; let acc = -G;
    if (sub > 0) { // Archimedes: lift grows with the submerged part; sink is the balance point. Water drag slows the plunge.
      acc += G * Math.min(2.6, sub / sink) - o.__vz * 4.2;
      if (!o.__wet) {
        o.__wet = true;
        const p = Math.min(1.3, (Math.max(0, -o.__vz) / 6 + sp * .03) * ((o.r || .5) / .5));
        if (p > .12) splash(o.x, o.y, p, .35 + (o.r || .5) * .55, p < .25);
        if (o.__air) S.leaps++;
      }
      o.__air = false;
    }
    o.__vz += acc * dt; o.__z += o.__vz * dt;
    if (o.__z <= fl && !(o.__air && o.__vz > 0)) { o.__z = fl; if (o.__vz < 0) o.__vz = 0; if (s >= 1) o.__air = false; }
    if (s >= 1 && sub <= 0) { o.__wet = false; if (o.__z < 0) o.__z = 0; }
    if (sub > .04) {
      if (tick) stamp(bodyNow, o.x, o.y, .25 + (o.r || .5) * .7, Math.min(.42, sub * .55)); // the hull pushes water aside: bow wave in front, trough behind
      return true;
    }
    return false;
  }

  // ---- floating things
  const floats = []; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const place = (r) => { for (let i = 0; i < 400; i++) { const a = rnd() * 6.283, s = Math.sqrt(rnd()) * .86, x = CX + Math.cos(a) * RX * s * shp(a), y = CY + Math.sin(a) * RY * s * shp(a); if (floats.every((f) => !f.pad || !r || Math.hypot(f.x - x, f.y - y) > f.r + r + .15)) return [x, y]; } return [CX, CY]; };
  for (let i = 0; i < 11; i++) { const r = i < 5 ? .62 + rnd() * .2 : .34 + rnd() * .18, [x, y] = place(r); floats.push({ pad: true, lily: i % 2 === 0, r, x, y, hx: x, hy: y, vx: 0, vy: 0, z: WATER_Y, vz: 0, yaw: rnd() * 6.28, spin: 0, tx: 0, ty: 0, m: r * r * 6 }); }
  for (let i = 0; i < 64; i++) { const [x, y] = place(0); floats.push({ pad: false, r: .13 + rnd() * .08, x, y, vx: 0, vy: 0, z: WATER_Y, vz: 0, yaw: rnd() * 6.28, spin: 0, tx: 0, ty: 0, m: .1 }); }
  function drift(dt, movers) {
    for (let i = 0; i < floats.length; i++) {
      const f = floats[i], e = Math.max(.15, f.r * .8), hl = at(f.x - e, f.y), hr = at(f.x + e, f.y), hu = at(f.x, f.y - e), hd = at(f.x, f.y + e);
      const gx = (hr - hl) / (2 * e), gy = (hd - hu) / (2 * e), k = f.pad ? .7 : 1;
      // slides down the wave slope, carried by a slow circular current, resisted by the water
      const u = (f.x - CX) / RX, w = (f.y - CY) / RY, cur = f.pad ? .03 : .22, cx = -w * cur + Math.sin(time * .31 + i) * .03, cy = u * cur * .6 + Math.cos(time * .27 + i * 2) * .03, drag = f.pad ? 1.1 : 2;
      f.vx += (-9.8 * gx * k + (cx - f.vx) * drag) * dt; f.vy += (-9.8 * gy * k + (cy - f.vy) * drag) * dt;
      if (f.pad) { f.vx += (f.hx - f.x) * .12 * dt; f.vy += (f.hy - f.y) * .12 * dt; } // the stem
      for (const b of movers) { // pushed aside by swimmers
        const a = f.x - b.x, c = f.y - b.y, R = f.r * .85 + b.r, d = Math.hypot(a, c);
        if (d < R && d > 1e-4) { const push = Math.min(.08, R - d); f.x += a / d * push; f.y += c / d * push; const vn = ((b.vx || 0) - f.vx) * a / d + ((b.vy || 0) - f.vy) * c / d; if (vn > 0) { f.vx += a / d * vn; f.vy += c / d * vn; } f.spin += ((b.vx || 0) * c - (b.vy || 0) * a) / (d * 14); }
      }
      if (f.pad) for (let j = i + 1; j < floats.length && floats[j].pad; j++) {
        const g = floats[j], a = g.x - f.x, c = g.y - f.y, R = (f.r + g.r) * .96, d = Math.hypot(a, c); if (d >= R || d < 1e-4) continue;
        const nx = a / d, ny = c / d, t = f.m + g.m, o = R - d; f.x -= nx * o * g.m / t; f.y -= ny * o * g.m / t; g.x += nx * o * f.m / t; g.y += ny * o * f.m / t;
        const vn = (g.vx - f.vx) * nx + (g.vy - f.vy) * ny; if (vn < 0) { const J = -1.3 * vn / (1 / f.m + 1 / g.m); f.vx -= J * nx / f.m; f.vy -= J * ny / f.m; g.vx += J * nx / g.m; g.vy += J * ny / g.m; }
      }
      const sp = Math.hypot(f.vx, f.vy); if (sp > 4) { f.vx *= 4 / sp; f.vy *= 4 / sp; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      const lim = .95 - f.r * .8 / RY, s = sOf(f.x, f.y); // keep off the bank
      if (s > lim) { const q = lim / s, ox = f.x, oy = f.y; f.x = CX + (f.x - CX) * q; f.y = CY + (f.y - CY) * q; const a = f.x - ox, c = f.y - oy, d = Math.hypot(a, c) || 1, vn = (f.vx * a + f.vy * c) / d; if (vn < 0) { f.vx -= 1.2 * vn * a / d; f.vy -= 1.2 * vn * c / d; } }
      const mean = (hl + hr + hu + hd) / 4 + (f.pad ? .6 * Math.max(0, Math.max(hl, hr, hu, hd, at(f.x, f.y)) - (hl + hr + hu + hd) / 4) : 0), stiff = f.pad ? 90 : 160; // buoyancy spring: rides the mean height under it
      f.vz += ((WATER_Y + mean - f.z) * stiff - f.vz * (f.pad ? 9 : 14)) * dt; f.z += f.vz * dt;
      const q = Math.min(1, dt * 12), lim2 = (g) => Math.max(-.45, Math.min(.45, g)); f.tx += (lim2(gx) - f.tx) * q; f.ty += (lim2(gy) - f.ty) * q;
      f.spin *= Math.exp(-1.2 * dt); f.spin = Math.max(-3, Math.min(3, f.spin)); f.yaw += (f.spin + (f.pad ? .02 : .12) * Math.sin(time * .4 + i)) * dt;
    }
  }

  const S = { splashes: 0, leaps: 0, active: false };
  // called from the 120 Hz game step, after the hero and the furries moved
  function step(dt, hero, critters, on) {
    S.active = on; if (!on) return;
    time += dt; acc += dt; tick = acc >= DT - 1e-6; // bodies move at 120 Hz, the water at 60 Hz
    const movers = [];
    if (body(hero, dt, hero.v ? hero.v.x : 0, hero.v ? hero.v.y : 0, .5, 4.6)) movers.push({ x: hero.x, y: hero.y, r: .5, vx: hero.vx, vy: hero.vy });
    for (const c of critters) {
      if (c.state === "warn" || c.state === "rise") continue;
      const px = c.__px === undefined ? c.x : c.__px, py = c.__py === undefined ? c.y : c.__py, vx = (c.x - px) / dt, vy = (c.y - py) / dt; c.__px = c.x; c.__py = c.y;
      if (body(c, dt, vx, vy, Math.min(.75, .25 + c.r * .45), 3.4)) movers.push({ x: c.x, y: c.y, r: c.r, vx, vy });
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.vy -= 12 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const s = d.vy < 0 && d.y < .02 ? sOf(d.x, d.z) : 2;
      if (d.vy < 0 && d.y < (s < 1 ? WATER_Y : 0)) { if (s < .97) stamp(v, d.x, d.z, .16, -d.s * 9); drops[i] = drops[drops.length - 1]; drops.pop(); }
    }
    if (!tick) return;
    acc -= DT;
    // a light breeze keeps the surface alive
    if (Math.random() < .12) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * .85; stamp(v, CX + Math.cos(a) * RX * q, CY + Math.sin(a) * RY * q, .5, (Math.random() - .5) * .28); }
    grid(); drift(DT, movers);
  }
  // furries are slower in water: keep only part of the step they just made
  const slow = (c, x, y) => { if (c.__wet) { c.x = x + (c.x - x) * .6; c.y = y + (c.y - y) * .6; } };
  // hero movement in water: lower top speed, soft start, long glide. Restores the tuning after fn().
  const swim = (o, P, fn) => {
    const k = o.__wet ? Math.min(1, Math.max(0, WATER_Y - (o.__z || 0)) / .45) : 0; if (!k) return fn();
    const a = P.maxSpeed, b = P.accel, c = P.brake, d = P.turnAccel;
    P.maxSpeed = a * (1 - .38 * k); P.accel = b * (1 - .7 * k); P.brake = c * (1 - .88 * k); P.turnAccel = d * (1 - .7 * k);
    fn(); P.maxSpeed = a; P.accel = b; P.brake = c; P.turnAccel = d;
  };

  // ---- rendering
  let L = null;
  const SHAPE = "float lkS(vec2 p){ vec2 q=(p-vec2(" + CX.toFixed(2) + "," + CY.toFixed(2) + "))/vec2(" + RX.toFixed(3) + "," + RY.toFixed(3) + "); float a=atan(q.y,q.x); return length(q)/(1.+.05*sin(2.*a+1.)+.04*sin(3.*a+2.2)+.025*sin(5.*a)); }\n";
  // cut the lake's outline out of the flat ground planes (the second one is shared by all stages, so the hole is only open in the meadow)
  const uOn = { value: 0 }, show = (on) => { uOn.value = on ? 1 : 0; };
  function hole(mat) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uOn = uOn;
      s.vertexShader = "varying vec2 vLk;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLk=vec2(position.x,-position.y);");
      s.fragmentShader = "uniform float uOn;\nvarying vec2 vLk;\n" + SHAPE + s.fragmentShader.replace("void main() {", "void main() {\nif(uOn>.5&&lkS(vLk)<1.01)discard;");
    };
    mat.customProgramCacheKey = () => "lake-hole"; return mat;
  }
  function init(T, parent) {
    const geo = (d) => { const g = new T.Geo(); g.setAttribute("position", new T.F32(d.p, 3)); g.setAttribute("color", new T.F32(d.c, 3)); g.computeVertexNormals(); return g; };
    const vc = () => T.toon("#ffffff", { vertexColors: true, side: T.Double });
    // dry grid points next to the water follow it, so the water line stays a clean cut when the level moves
    const rim = [], known = Uint8Array.from(wet);
    for (let ring = 0; ring < 3; ring++) { const add = []; for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (known[k]) continue; const nb = [k - 1, k + 1, k - NX, k + NX, k - NX - 1, k - NX + 1, k + NX - 1, k + NX + 1].filter((q) => known[q]); if (nb.length) add.push([k, nb]); } for (const a of add) { known[a[0]] = 1; rim.push(a); } }
    const solid = vc(), inst = vc();
    for (const k of ["basin", "bank"]) { const m = new T.Mesh(geo(D[k]), solid); m.position.set(CX, 0, CY); m.receiveShadow = true; m.castShadow = false; parent.add(m); }
    const g = new T.Geo(), P = new Float32Array(N * 3), A = new Float32Array(N * 4), I = [], Nn = new Float32Array(N * 3);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; P[k * 3] = X0 + i * DX; P[k * 3 + 1] = WATER_Y; P[k * 3 + 2] = Y0 + j * DX; Nn[k * 3 + 1] = 1; A[k * 4 + 3] = depth[k] / DEP; }
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; if (known[k] && known[k + 1] && known[k + NX] && known[k + NX + 1]) I.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
    const pa = new T.F32(P, 3), aa = new T.F32(A, 4); g.setAttribute("position", pa); g.setAttribute("normal", new T.F32(Nn, 3)); g.setAttribute("aW", aa); g.setIndex(I);
    const mat = T.toon("#ffffff", { transparent: true, depthWrite: false }), uT = { value: 0 };
    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader = "attribute vec4 aW;\nvarying vec4 vW;\nvarying vec2 vLk;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=aW;vLk=position.xz;");
      s.fragmentShader = "uniform float uT;\nvarying vec4 vW;\nvarying vec2 vLk;\n" + SHAPE + `
vec2 lkR(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float lkC(vec2 p,float t){ vec2 n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)),o=lkR(n+g); o=.5+.42*sin(t+6.283*o); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }
` + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
{ float s=lkS(vLk); if(s>1.012)discard; float d=clamp(vW.w,0.,1.); vec2 sl=vW.xy; float t=uT;
  vec2 q=vLk+sl*.9;                                    // waves bend the pattern like refraction
  vec3 c=mix(vec3(.30,.78,.74),vec3(.035,.30,.42),smoothstep(0.,.85,d));
  float e=lkC(q*1.05+vec2(t*.10,t*.06),t*.9), e2=lkC(q*1.7-vec2(t*.07,-t*.05),t*1.2+4.);
  c+=vec3(.16,.26,.24)*(1.-smoothstep(.02,.10,e))*.55+vec3(.10,.16,.16)*(1.-smoothstep(.02,.09,e2))*.4;
  float li=dot(sl,vec2(.75,-.65)); c*=1.+clamp(li*4.,-.5,1.);                    // wave faces toward / away from the sun
  c+=vec3(1.,.97,.85)*smoothstep(.17,.30,li+.05*(1.-smoothstep(0.,.1,e2)));          // glints on steep faces
  float n=lkC(vLk*3.2+sl*2.,t*1.5), w=.012*sin(atan(vLk.y+19.5,vLk.x-34.)*9.+t*1.3);
  float shore=smoothstep(.945+w,.955+w,s); float band=1.-smoothstep(.0,.012,abs(s-(.905+.018*sin(t*.8)+w))-.004);
  float fo=max(max(shore,band*.55),(1.-smoothstep(vW.z*.5-.06,vW.z*.5+.02,n))*smoothstep(.04,.14,vW.z));
  c=mix(c,vec3(.93,1.,.99),fo*.9);
  diffuseColor.rgb=c; diffuseColor.a=max(mix(.5,.86,smoothstep(0.,.6,d)),fo*.92); }`);
    };
    mat.customProgramCacheKey = () => "lake-water";
    const water = new T.Mesh(g, mat); water.receiveShadow = true; water.renderOrder = 1; water.frustumCulled = false; parent.add(water);
    const mk = (geom, n, m) => { const o = new T.Inst(geom, m, n); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; parent.add(o); return o; };
    const dg = new T.Sph(1, 5, 4), dc = new Float32Array(dg.attributes.position.count * 3).fill(.95); dg.setAttribute("color", new T.F32(dc, 3));
    const pads = floats.filter((f) => f.pad), lil = pads.filter((f) => f.lily), pet = floats.filter((f) => !f.pad);
    L = { P, A, rim, pa, aa, uT, water, pads, lil, pet, m: new T.M4(), q: new T.Q(), q2: new T.Q(), p: new T.V3(), s: new T.V3(), up: new T.V3(0, 1, 0), n: new T.V3(),
      ip: mk(geo(D.pad), pads.length, inst), il: mk(geo(D.lily), lil.length, inst), ie: mk(geo(D.petal), pet.length, inst), id: mk(dg, MAXD, inst) };
    frame();
  }
  function put(mesh, i, f, lift, sc) {
    L.n.set(-f.tx, 1, -f.ty).normalize(); L.q.setFromUnitVectors(L.up, L.n); L.q2.setFromAxisAngle(L.up, f.yaw); L.q.multiply(L.q2);
    L.p.set(f.x, f.z + lift, f.y); L.s.setScalar(sc); L.m.compose(L.p, L.q, L.s); mesh.setMatrixAt(i, L.m);
  }
  // once per drawn frame
  function frame() {
    if (!L) return; L.uT.value = time;
    const P = L.P, A = L.A;
    for (let j = 1; j < NY - 1; j++) for (let i = 1, k = j * NX + 1; i < NX - 1; i++, k++) {
      if (!wet[k]) continue;
      P[k * 3 + 1] = WATER_Y + Math.min(h[k], .13 + depth[k] * 1.2); // at the bank the water can rise to the brim, not over it
      A[k * 4] = ((wet[k + 1] ? h[k + 1] : h[k]) - (wet[k - 1] ? h[k - 1] : h[k])) / (2 * DX); A[k * 4 + 1] = ((wet[k + NX] ? h[k + NX] : h[k]) - (wet[k - NX] ? h[k - NX] : h[k])) / (2 * DX); A[k * 4 + 2] = foam[k];
    }
    for (const [k, nb] of L.rim) { let a = 0; for (const q of nb) a += P[q * 3 + 1]; P[k * 3 + 1] = a / nb.length; }
    L.pa.array.set(P); L.aa.array.set(A); L.pa.needsUpdate = L.aa.needsUpdate = true;
    L.pads.forEach((f, i) => put(L.ip, i, f, .025, f.r)); L.lil.forEach((f, i) => put(L.il, i, f, .045, f.r * 1.05)); L.pet.forEach((f, i) => put(L.ie, i, f, .03, f.r * 2));
    for (let i = 0; i < MAXD; i++) { const d = drops[i]; L.q.identity(); if (d) { L.p.set(d.x, d.y, d.z); L.s.setScalar(d.s); } else { L.p.set(CX, -5, CY); L.s.setScalar(0); } L.m.compose(L.p, L.q, L.s); L.id.setMatrixAt(i, L.m); }
    for (const o of [L.ip, L.il, L.ie, L.id]) o.instanceMatrix.needsUpdate = true;
  }
  // enemies, crates and pickups never spawn in the water
  const noSpawn = [-5, -2.5, 0, 2.5, 5].map((d) => ({ x: CX + d, y: CY, r: Math.abs(d) > 4 ? 3.9 : 5.3 }));
  return { init, hole, show, step, frame, splash, poke, slow, swim, inside, at, noSpawn, floats, drops, state: S, setSfx: (f) => { sfx = f; }, centre: { x: CX, y: CY }, sOf, bed, WATER_Y, energy: () => { let e = 0; for (let k = 0; k < N; k++) e += h[k] * h[k] + v[k] * v[k] * .01; return e; }, max: () => calm, mean: () => { let a = 0; for (let k = 0; k < N; k++) a += h[k]; return a / cells; }, reset: (o) => { o.__z = 0; o.__vz = 0; o.__wet = o.__air = false; o.__s = 9; } };
})();
