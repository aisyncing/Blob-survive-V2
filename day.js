// Time of day: morning -> afternoon -> evening -> night, driven by the wave number only. Defines one global, __DAY.
// night.js keeps the approved night look and blends it over whatever daytime look this file provides (N.t: 0 = day, 1 = night).
// sun/sky colours and relative strengths were measured in Blender 5.3 (physical sky, multiple scattering) at sun heights 14, 60 and 5
// degrees; the numbers below are those, compressed to the range the toon shading can show. sunAt = direction to the light (east is +x,
// south, towards the camera, is +z). Low suns are kept above ~30 degrees so shadows stay readable.
var __DAY = (() => {
  const C = __PG_CONFIG.day, LOOKS = {
    morning:   { sun: "#ffd2a8", sunI: 1.7, sunAt: [26, 19, 10],   sky: "#a4c8ff", ground: "#56708a", skyI: 1.05, rim: 1.1, fill: .9, spot: .6, exposure: .9, tint: "#86b2f2", bg: "#8fb2c4", fog: "#cfe0ea", near: 18, far: 84 },
    afternoon: { sun: "#ffefd7", sunI: 3.1, sunAt: [-9, 38, 11],   sky: "#9ac6ff", ground: "#4d6b3c", skyI: 1.0, rim: .6,  fill: .6, spot: .8,  exposure: 1.06, tint: "#ffffff", bg: "#1d3a44", fog: "#4f7a80", near: 34, far: 86 },
    evening:   { sun: "#ff9650", sunI: 2.7, sunAt: [-26, 18, 9],   sky: "#b794e0", ground: "#6b3d48", skyI: .75, rim: 1.1, fill: 1.4, spot: .6, exposure: .84, tint: "#ff9a8c", bg: "#4a2740", fog: "#b0605c", near: 30, far: 96 },
  };
  const order = C.order, S = { phase: "", from: null, to: null, cur: null, p: 1, secs: 1, night: 0 };
  const index = (n) => Math.floor((Math.max(1, n) - 1) / C.waves_per_phase), phaseOf = (n) => order[index(n) % order.length];
  let N, T, look, nums, cols;
  const parse = (l) => ({ num: nums.map((k) => l[k]).concat(l.sunAt), col: cols.map((k) => new T.Col(l[k])) });
  function init(night, t) { N = night; T = t; nums = ["sunI", "skyI", "rim", "fill", "spot", "exposure", "near", "far"]; cols = ["sun", "sky", "ground", "tint", "bg", "fog"]; look = {}; for (const k in LOOKS) look[k] = parse(LOOKS[k]); S.cur = null; }
  const clone = (l) => ({ num: l.num.slice(), col: l.col.map((c) => c.clone()) });
  // secs 0 = at once
  function go(phase, secs) {
    if (phase === S.phase) return; S.phase = phase;
    if (phase === "night") { N.go(1, secs); if (secs > 0) T.torch.light(0, secs * .45); else T.torch.light(0, 0); return; }
    if (N.target === 1) { N.go(0, secs); T.torch.douse(secs * .35); }
    if (N.t > .999 || !S.cur || !(secs > 0)) { S.cur = clone(look[phase]); S.p = 1; return; } // hidden behind full night, or instant
    S.from = clone(S.cur); S.to = look[phase]; S.p = 0; S.secs = secs;
  }
  function update(dt) {
    if (S.p >= 1 || !S.cur) return; S.p = Math.min(1, S.p + dt / S.secs);
    const k = S.p * S.p * (3 - 2 * S.p); // ease in and out
    for (let i = 0; i < S.cur.num.length; i++) S.cur.num[i] = S.from.num[i] + (S.to.num[i] - S.from.num[i]) * k;
    for (let i = 0; i < S.cur.col.length; i++) S.cur.col[i].copy(S.from.col[i]).lerp(S.to.col[i], k);
  }
  // wave list events. The change starts when the last wave of a phase is cleared, so it plays across the pause and the next wave's start.
  function event(e) {
    if (!S.cur && S.phase !== "night") go(phaseOf(1), 0);
    if (e.type === "clear" && phaseOf(e.n + 1) !== S.phase) go(phaseOf(e.n + 1), C.blend_seconds[phaseOf(e.n + 1)]);
    else if (e.type === "wave" && phaseOf(e.n) !== S.phase) go(phaseOf(e.n), C.blend_seconds[phaseOf(e.n)]);
  }
  const get = () => S.cur && { sunI: S.cur.num[0], skyI: S.cur.num[1], rim: S.cur.num[2], fill: S.cur.num[3], spot: S.cur.num[4], exposure: S.cur.num[5], near: S.cur.num[6], far: S.cur.num[7], at: S.cur.num.slice(8), sun: S.cur.col[0], sky: S.cur.col[1], ground: S.cur.col[2], tint: S.cur.col[3], bg: S.cur.col[4], fog: S.cur.col[5] };
  // test panel only: hold any moment of the day. x = 0 morning, 1 afternoon, 2 evening, 3 night, 4 = morning again
  function scrub(x) {
    const i = Math.min(3, Math.floor(x)), f = x - i, a = order[i], b = order[(i + 1) % 4], k = f * f * (3 - 2 * f), L = clone(look[a === "night" ? b : a]);
    if (a !== "night" && b !== "night") { L.num = L.num.map((v, j) => v + (look[b].num[j] - v) * k); L.col.forEach((c, j) => c.lerp(look[b].col[j], k)); }
    S.cur = L; S.p = 1; S.phase = f < .5 ? a : b; N.t = N.target = b === "night" ? f : a === "night" ? 1 - f : 0;
  }
  const reset = () => { S.phase = ""; S.cur = null; S.p = 1; }; // menus: the plain studio light
  const start = () => { reset(); go(phaseOf(1), 0); };
  return { init, scrub, go, update, event, get, reset, start, phaseOf, state: S, LOOKS };
})();
