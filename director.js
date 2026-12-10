// Threat-budget wave director. Plain script: defines one global, __WD.
var __WD = (() => {
  const COST = { small: 1, mid: 3, big: 8 };
  const WEIGHT = { small: 5, mid: 4, big: 2 };

  const isNight = (w) => w % 5 === 0;
  // Settling-in waves: only medium furries (3.5 speed, not the fast 4.7 minis), at a steady pace with a few alive at once.
  const EARLY = 3;
  const early = (w) => w <= EARLY;

  function params(w) {
    const night = isNight(w);
    const day = 12 + 6 * (w - 1);
    return {
      budget: night ? Math.round(day * 1.4) : day,
      cap: early(w) ? 6 + 3 * (w - 1) : 5 + 2 * (w - 1) + (night ? 4 : 0),
      gap: early(w) ? 3.2 - 0.2 * (w - 1) : Math.max(0.6, 2.6 * Math.pow(0.9, w - 1)) * (night ? 0.8 : 1),
      night,
      pool: early(w) ? ["mid"] : w >= 5 ? ["small", "mid", "big"] : ["small", "mid"],
      maxBig: w < 5 ? 0 : w === 5 ? 2 : Infinity,
    };
  }

  // n_eff for the speed/HP ramp: wave index past the opening plus one per dawn passed.
  const rampN = (w) => Math.max(1, w - 2) + Math.floor((w - 1) / 5);

  function pickTier(rand, pool, remaining, bigsLeft) {
    const ok = pool.filter((t) => COST[t] <= remaining && (t !== "big" || bigsLeft > 0));
    let sum = 0;
    for (const t of ok) sum += WEIGHT[t];
    let r = rand() * sum;
    for (const t of ok) if ((r -= WEIGHT[t]) < 0) return t;
    return ok[ok.length - 1];
  }

  // Night groups must be 3-6 blobs, so never strand 1-2 budget for a later group.
  const strands = (left) => left === 1 || left === 2;

  function nightGroup(rand, pool, remaining, bigsLeft) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const first = pickTier(rand, pool, remaining, bigsLeft);
      let group;
      if (first === "big") group = ["big"];
      else {
        const want = 3 + Math.floor(rand() * 4);
        const small = pool.filter((t) => t !== "big");
        group = [];
        let left = remaining;
        while (group.length < want && left >= want - group.length) {
          const t = pickTier(rand, small, left - (want - group.length - 1), 0);
          group.push(t);
          left -= COST[t];
        }
        if (group.length < 3) continue;
      }
      if (!strands(remaining - cost(group))) return group;
    }
    // Fallback: all smalls, sized so the remainder is 0 or >= 3.
    for (let c = 3; c <= 6; c++) if (c <= remaining && !strands(remaining - c)) return Array(c).fill("small");
    return Array(Math.min(remaining, 6)).fill("small");
  }

  function cost(group) {
    let s = 0;
    for (const t of group) s += COST[t];
    return s;
  }

  // Spend the whole budget as a list of groups that spawn together.
  function planWave(w, rand) {
    const p = params(w);
    const groups = [];
    let remaining = p.budget;
    let bigsLeft = p.maxBig;
    while (remaining > 0) {
      let group;
      if (p.night) group = nightGroup(rand, p.pool, remaining, bigsLeft);
      else {
        const t = pickTier(rand, p.pool, remaining, bigsLeft);
        group = t === "small" ? Array(Math.min(remaining, 2 + Math.floor(rand() * 2))).fill("small") : [t];
      }
      if (group[0] === "big") bigsLeft--;
      remaining -= cost(group);
      groups.push(group);
    }
    return groups;
  }

  function make({ rand = Math.random, maxLive = 100, firstDelay = 1.5, restDelay = 3.2, surgeEvery = 0.38, pace = null } = {}) {
    const s = { wave: 0, phase: "rest", t: firstDelay, groups: [], gap: 1, spawnT: 0, surge: false, surgeT: 0 };
    return {
      state: s,
      reset() {
        s.wave = 0; s.phase = "rest"; s.t = firstDelay; s.groups = [];
        s.spawnT = 0; s.surge = false; s.surgeT = 0;
      },
      setSurge(on) { s.surge = on; s.surgeT = 0.2; },
      step(dt, liveCount, liveThreat) {
        const out = [];
        let spawned = 0;
        let spent = 0;
        const emit = (e) => { out.push(e); spawned++; };
        if (s.surge && s.wave > 0) {
          s.surgeT -= dt;
          while (s.surgeT <= 0 && liveCount + spawned < maxLive) {
            emit({ type: "spawn", tier: !early(s.wave) && rand() < 0.6 ? "small" : "mid", surge: true });
            s.surgeT += surgeEvery;
          }
          if (s.surgeT < 0) s.surgeT = 0;
        }
        if (s.phase === "rest") {
          s.t -= dt;
          if (s.t <= 0) {
            s.wave++;
            const p = params(s.wave);
            s.groups = planWave(s.wave, rand);
            s.gap = p.gap;
            s.spawnT = 0.6;
            s.phase = "fight";
            out.push({ type: "wave", n: s.wave, total: s.groups.reduce((n, g) => n + g.length, 0), night: p.night });
          }
        } else {
          const p = params(s.wave);
          s.spawnT -= dt;
          while (s.groups.length && s.spawnT <= 0) {
            const g = s.groups[0];
            const threat = liveThreat + spent;
            if (liveCount + spawned + g.length > maxLive) break;
            if (threat > 0 && threat + cost(g) > p.cap) break;
            s.groups.shift();
            for (const tier of g) emit({ type: "spawn", tier });
            spent += cost(g);
            s.spawnT += s.gap * (0.6 + rand() * 0.8);
          }
          if (s.spawnT < 0) s.spawnT = 0;
          const c = pace ? pace(s.wave) : null;
          if (!s.groups.length && liveCount <= (c ? c.left : 0)) {
            s.phase = "rest";
            s.t = c ? c.rest : restDelay;
            out.push({ type: "clear", n: s.wave, night: p.night });
          }
        }
        return out;
      },
    };
  }

  return { COST, isNight, params, rampN, make, EARLY };
})();
