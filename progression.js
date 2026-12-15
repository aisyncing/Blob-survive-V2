// Data-driven wave runner (difficulty spec, step 1). Plain script: defines one global, __PG. Needs progression_config.js
// (__PG_CONFIG) loaded first. Same event interface as the old director (__WD.make): wave / spawn / clear, plus
//   {type:"formation", shape, total, flip}  = lay out the next group of spawns (circle/line/box/single)
//   {type:"level_clear", level}             = the last wave of the list ended; the list then replays
var __PG = (() => {
  const config = __PG_CONFIG;

  // Count living critters by tier. Same "alive" test as the game's own live count (everything not dead, warning included).
  const tiers = (list) => {
    const t = { small: 0, mid: 0, big: 0 };
    for (const c of list) if (c.state !== "dead" && t[c.tier] !== undefined) t[c.tier]++;
    return t;
  };

  // Push the spec's engine-facing numbers into the game's own tuning table (Ue) and switch the old per-wave
  // difficulty ramps off, so the wave list is the only source of difficulty.
  function apply(Ue, WD) {
    const s = config.settings;
    if (Ue && Ue.spawn) { Ue.spawn.warn = s.spawn_warning_time; Ue.spawn.minDistance = s.min_spawn_distance; }
    globalThis.__PGon = !!config.use_level_waves;
    if (config.use_level_waves && WD) { WD.isNight = () => false; WD.rampN = () => 1; }
  }

  // spec section 6: STRUGGLING first, then STRONG, else STEADY. Step 3 only shows the result; step 4 acts on it.
  function classify({ heartsLost, heartsAtEnd, timedOut, clearTime }, S = config.settings) {
    if (heartsLost >= 2 || heartsAtEnd <= 1) return "STRUGGLING";
    if (heartsLost === 0 && !timedOut && clearTime <= S.fast_clear_time) return "STRONG";
    return "STEADY";
  }

  function make({ rand = Math.random, cfg = config } = {}) {
    const S = cfg.settings;
    const st = { wave: 0, idx: -1, level: 1, night: 1, adjust: S.adjust_start, last: null, phase: "wait", t: S.first_wave_delay, surge: false, surgeT: 0, cur: null };
    const tierOf = (role) => cfg.role_tier[role];
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const expand = (enemies) => {
      const list = [];
      for (const [role, n] of Object.entries(enemies)) if (tierOf(role)) for (let i = 0; i < n; i++) list.push(role);
      return shuffle(list);
    };
    const mkGroup = (g, released) => ({ g, released, list: released ? expand(g.enemies) : null, pos: 0, header: false });

    function startWave(out) {
      st.idx = st.idx < 0 ? 0 : st.idx;
      const def = cfg.waves[st.idx];
      st.wave = st.idx === 0 ? 0 : st.wave + 1;
      const groups = def.groups.map((g) => mkGroup(g, !(g.delay > 0)));
      let total = 0;
      for (const g of def.groups) for (const [role, n] of Object.entries(g.enemies)) if (tierOf(role)) total += n;
      st.cur = { def, n: st.wave, t: 0, groups, keySpawned: false, repeatT: def.repeat ? def.repeat.every : 0, hp0: st.hp, prevHp: st.hp, lost: 0 };
      st.phase = "fight";
      out.push({ type: "wave", n: st.wave, total, night: false, kind: def.kind, label: def.label, idx: st.idx, level: st.level });
    }

    function endWave(out, timedOut) {
      const c = st.cur;
      const clearTime = c.spawnedAt === undefined ? c.t : c.t - c.spawnedAt;
      const heartsAtEnd = st.hp === undefined ? 0 : st.hp;
      let result = null;
      if (c.def.kind === "combat") { // rest, mini-boss and boss waves never count
        result = classify({ heartsLost: c.lost, heartsAtEnd, timedOut: !!timedOut, clearTime }, S);
        st.last = { n: c.n, result, heartsLost: c.lost, heartsAtEnd, clearTime, timedOut: !!timedOut };
      }
      out.push({ heartsLost: c.lost, heartsAtEnd, result, adjust: st.adjust, type: "clear", n: c.n, night: false, kind: c.def.kind, bonus: c.def.kind === "combat" || c.def.kind === "miniboss" || c.def.kind === "boss", timedOut: !!timedOut, clearTime: c.spawnedAt === undefined ? c.t : c.t - c.spawnedAt });
      st.cur = null;
      st.idx++;
      if (st.idx >= cfg.waves.length) { out.push({ type: "level_clear", level: st.level }); st.level++; st.idx = 1; }
      st.phase = "between";
      st.t = S.wave_start_delay;
    }

    return {
      state: st,
      config: cfg,
      reset() { st.wave = 0; st.idx = -1; st.level = 1; st.night = 1; st.adjust = S.adjust_start; st.last = null; st.hp = undefined; st.phase = "wait"; st.t = S.first_wave_delay; st.surge = false; st.surgeT = 0; st.cur = null; },
      setSurge(on) { st.surge = on; st.surgeT = 0.2; },
      // dt seconds; liveCount = living critters; liveThreat unused here (kept for the old signature); live = tiers(...) counts
      step(dt, liveCount, liveThreat, live, hearts) {
        const out = [];
        if (hearts !== undefined) {
          if (st.cur) { if (hearts < st.cur.prevHp) st.cur.lost += st.cur.prevHp - hearts; st.cur.prevHp = hearts; }
          st.hp = hearts;
        }
        let emitted = 0;
        const room = () => S.max_living_enemies - liveCount - emitted;
        if (st.surge && st.wave > 0) {
          st.surgeT -= dt;
          while (st.surgeT <= 0 && room() > 0) {
            out.push({ type: "spawn", tier: st.wave > 3 && rand() < 0.6 ? "small" : "mid", surge: true }); emitted++;
            st.surgeT += 0.38;
          }
          if (st.surgeT < 0) st.surgeT = 0;
        }
        if (st.phase !== "fight") {
          st.t -= dt;
          if (st.t <= 0) startWave(out);
          return out;
        }
        const c = st.cur, def = c.def;
        c.t += dt;
        let spawnedNow = 0;
        for (const gr of c.groups) if (!gr.released && c.t >= (gr.g.delay || 0)) { gr.released = true; gr.list = expand(gr.g.enemies); }
        if (def.repeat && c.keySpawned) {
          c.repeatT -= dt;
          if (c.repeatT <= 0) { c.repeatT += def.repeat.every; c.groups.push(mkGroup(def.repeat, true)); }
        }
        for (const gr of c.groups) {
          if (!gr.released) continue;
          while (gr.pos < gr.list.length && room() > 0) {
            if (!gr.header) { out.push({ type: "formation", shape: cfg.formation_pattern[gr.g.formation] || "zones", total: gr.list.length, flip: !!gr.g.flip }); gr.header = true; }
            const role = gr.list[gr.pos++];
            out.push({ type: "spawn", tier: tierOf(role), role }); emitted++; spawnedNow++;
            if (def.ends.role === role) c.keySpawned = true;
          }
          if (gr.pos < gr.list.length) break; // later groups wait for room
        }
        const allSpawned = c.groups.every((g) => g.released && g.pos >= g.list.length);
        if (allSpawned && c.spawnedAt === undefined) c.spawnedAt = c.t; // the moment the last enemy spawns
        const e = def.ends;
        let done = false;
        if (e.type === "timer") done = c.t >= e.seconds;
        else if (spawnedNow === 0 && allSpawned && e.type === "alive_at_most") done = liveCount <= e.n;
        else if (spawnedNow === 0 && c.keySpawned && e.type === "key_dead") done = !!live && live[tierOf(e.role)] === 0;
        let timedOut = false;
        if (!done && def.time_limit && c.spawnedAt !== undefined && c.t - c.spawnedAt >= S.wave_time_limit) { done = true; timedOut = true; }
        if (done) endWave(out, timedOut);
        return out;
      },
    };
  }

  return { config, make, apply, tiers, classify };
})();
