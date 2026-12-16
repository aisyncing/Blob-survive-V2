// node --test progression.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const load = () => {
  const ctx = vm.createContext({ Math, globalThis: {} });
  vm.runInContext(fs.readFileSync(path.join(dir, 'progression_config.js'), 'utf8') + '\n' + fs.readFileSync(path.join(dir, 'progression.js'), 'utf8') + '\nthis.__PG=__PG;this.__PG_CONFIG=__PG_CONFIG;', ctx);
  return ctx;
};
const seeded = (seed = 7) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const clone = (o) => JSON.parse(JSON.stringify(o));

// Tiny world: critters live until `kill(c, t)` says so. Returns every event plus per-wave summaries.
function sim({ cfg, seconds = 900, dt = 1 / 30, killAfter = 1, kill = null, rand = seeded(), hearts = () => 3, adjust = false } = {}) {
  const { __PG } = load();
  cfg = clone(cfg || __PG.config); cfg.settings.adjust_enabled = adjust; // the wave-list tests want the plain counts
  const run = __PG.make({ rand, cfg });
  let live = [], t = 0, peak = 0;
  const events = [], waves = [];
  while (t < seconds) {
    t += dt;
    for (const c of live) c.age += dt;
    live = live.filter((c) => !(kill ? kill(c, t) : c.age >= killAfter));
    const tiers = __PG.tiers(live);
    for (const e of run.step(dt, live.length, 0, tiers, hearts(t))) {
      e.t = t; events.push(e);
      if (e.type === 'spawn') live.push({ tier: e.tier, role: e.role, age: 0, born: t, __key: !!e.key });
      if (e.type === 'wave') waves.push({ n: e.n, kind: e.kind, start: t, spawns: [], formations: [], end: null });
      const w = waves[waves.length - 1];
      if (e.type === 'spawn' && w) w.spawns.push(e.role);
      if (e.type === 'formation' && w) w.formations.push(e);
      if (e.type === 'clear' && w) w.end = t;
    }
    peak = Math.max(peak, live.length);
  }
  return { events, waves, peak, run };
}

test('config holds every number from the spec settings table', () => {
  const { __PG_CONFIG: c } = load();
  const want = { player_max_hearts: 3, wave_time_limit: 25, fast_clear_time: 15, adjust_start: 1.0, adjust_step: 0.10, adjust_min: 0.80, adjust_max: 1.30, max_living_enemies: 40, min_spawn_distance: 6, spawn_warning_time: 0.8 };
  for (const [k, v] of Object.entries(want)) assert.equal(c.settings[k], v, k);
});

test('night table holds the spec formulas', () => {
  const { __PG_CONFIG: c } = load();
  assert.deepEqual(clone(c.nights), { count_per_night: 0.20, health_per_night: 0.15, speed_per_night: 0.03, speed_max: 1.20, special_drop_base: 0.05, special_drop_per_night: 0.03, special_drop_max: 0.30, currency_per_night: 0.25 });
});

test('wave list matches the spec table (kind, formation, counts, end rule)', () => {
  const c = clone(load().__PG_CONFIG); // clone: arrays made inside the vm context are not strict-equal to local ones
  const tot = (w) => { const t = {}; for (const g of w.groups) for (const [r, n] of Object.entries(g.enemies)) t[r] = (t[r] || 0) + n; return t; };
  const W = c.waves;
  assert.equal(W.length, 10);
  assert.deepEqual(W.map((w) => w.kind), ['intro', 'combat', 'combat', 'combat', 'rest', 'combat', 'combat', 'miniboss', 'rest', 'boss']);
  assert.deepEqual(tot(W[1]), { walker: 8 }); assert.deepEqual(W[1].ends, { type: 'alive_at_most', n: 2 });
  assert.deepEqual(tot(W[2]), { walker: 14 }); assert.equal(W[2].ends.n, 4); assert.equal(W[2].groups[0].formation, 'circle');
  assert.deepEqual(tot(W[3]), { walker: 10, runner: 3 }); assert.equal(W[3].ends.n, 4); assert.equal(W[3].groups.length, 2); assert.equal(W[3].groups[1].flip, true);
  assert.deepEqual(tot(W[4]), { weapon_drop_walker: 1, treasure: 1 }); assert.deepEqual(W[4].ends, { type: 'timer', seconds: 10 });
  assert.deepEqual(tot(W[5]), { walker: 16, splitter: 2 }); assert.equal(W[5].ends.n, 5); assert.equal(W[5].groups[0].formation, 'box');
  assert.deepEqual(tot(W[6]), { walker: 12, runner: 4, shooter: 2 }); assert.equal(W[6].ends.n, 5); assert.deepEqual(W[6].groups.map((g) => g.formation), ['circle', 'line']);
  assert.deepEqual(tot(W[7]), { giant: 1, walker: 8 }); assert.deepEqual(W[7].ends, { type: 'key_dead', role: 'giant' });
  assert.deepEqual(tot(W[8]), { health_drop_walker: 1 }); assert.deepEqual(W[8].ends, { type: 'timer', seconds: 8 });
  assert.deepEqual(tot(W[9]), { boss: 1 }); assert.deepEqual(W[9].repeat, { every: 15, formation: 'circle', enemies: { walker: 6 } }); assert.deepEqual(W[9].ends, { type: 'key_dead', role: 'boss' });
  assert.deepEqual(W.map((w) => w.time_limit), [false, true, true, true, false, true, true, false, false, false]); // mini-boss and boss have none
  assert.equal(W[0].ends.seconds, 6);
});

test('waves 1-3 run in order from the data, with the right spawn counts and formations', () => {
  const { waves } = sim({ seconds: 200 });
  assert.deepEqual(waves.slice(0, 4).map((w) => w.n), [0, 1, 2, 3]);
  assert.equal(waves[0].spawns.length, 0);
  assert.equal(waves[1].spawns.length, 8); assert.deepEqual(waves[1].formations.map((f) => [f.shape, f.total]), [['line', 8]]);
  assert.equal(waves[2].spawns.length, 14); assert.deepEqual(waves[2].formations.map((f) => [f.shape, f.total]), [['ring', 14]]);
  const w3 = waves[3];
  assert.equal(w3.spawns.length, 13);
  assert.equal(w3.spawns.filter((r) => r === 'runner').length, 3);
  assert.deepEqual(w3.formations.map((f) => [f.shape, f.total, f.flip]), [['line', 7, false], ['line', 6, true]]);
});

test('intro ends after 6 s and each wave ends by its own rule', () => {
  const { waves } = sim({ seconds: 400 });
  assert.ok(Math.abs(waves[0].end - waves[0].start - 6) < 0.1);
  // rest waves: the timer, measured from the wave start
  const rest4 = waves.find((w) => w.n === 4), rest8 = waves.find((w) => w.n === 8);
  assert.ok(Math.abs(rest4.end - rest4.start - 10) < 0.1);
  assert.ok(Math.abs(rest8.end - rest8.start - 8) < 0.1);
  assert.deepEqual(rest4.spawns, ['weapon_drop_walker']); // treasure is not built, so it spawns nothing
});

test('alive_at_most waves wait until few enough enemies are left', () => {
  // nobody dies before t=15: wave 1 (8 walkers, ends at <=2 alive, spawned by ~t=2.5) must wait, then end by the alive rule, not the limit
  const r = sim({ seconds: 120, kill: (c, t) => t > 15 && c.age > 0.5 });
  const e = clearOf(r.events, 1);
  assert.ok(e.t > 15, 'wave 1 ended before anyone died');
  assert.equal(e.timedOut, false);
  // nobody ever dies -> only the time limit ends it
  const never = sim({ seconds: 120, kill: () => false });
  assert.equal(clearOf(never.events, 1).timedOut, true);
});

test('wave 1 ends the moment alive drops to 2 (8 spawned)', () => {
  let killed = 0;
  const { waves } = sim({ seconds: 60, kill: (c) => c.age > 3 && killed < 6 && ++killed });
  const w1 = waves.find((w) => w.n === 1);
  assert.equal(killed, 6);
  assert.ok(w1.end, 'wave 1 should have ended with 2 alive');
});

test('the living-enemy cap is never exceeded and the wave still finishes (extra spawns queue)', () => {
  const { cfg } = (() => { const { __PG_CONFIG: c } = load(); const k = clone(c); k.settings.max_living_enemies = 5; return { cfg: k }; })();
  const { peak, waves } = sim({ cfg, seconds: 300, killAfter: 2 });
  assert.ok(peak <= 5, 'peak ' + peak);
  assert.equal(waves.find((w) => w.n === 2).spawns.length, 14);
  assert.ok(waves.find((w) => w.n === 2).end, 'wave 2 never finished under the cap');
  // default cap is 40 and wave 5 (18 enemies) is under it
  const d = sim({ seconds: 600 });
  assert.ok(d.peak <= 40);
});

test('mini-boss wave: runs until the giant is dead, not just until few are left', () => {
  // keep the giant (tier big) alive for 30 s after it spawns; everything else dies after 1 s
  const { waves } = sim({ seconds: 400, kill: (c) => (c.role === 'giant' ? c.age > 30 : c.age > 1) });
  const w7 = waves.find((w) => w.n === 7);
  assert.ok(w7.end, 'wave 7 never ended');
  const giantEvent = w7.spawns.indexOf('giant');
  assert.ok(giantEvent >= 0);
  assert.ok(w7.end - w7.start >= 30, 'ended before the giant died: ' + (w7.end - w7.start));
  assert.equal(w7.spawns.filter((r) => r === 'walker').length, 8);
  assert.deepEqual(w7.formations.map((f) => f.shape), ['scatter', 'ring']);
});

test('boss wave: 6 walkers every 15 s while the boss lives, ends when the boss dies', () => {
  const { waves } = sim({ seconds: 600, kill: (c) => (c.role === 'boss' ? c.age > 50 : c.age > 1) });
  const w9 = waves.find((w) => w.n === 9);
  assert.ok(w9.end, 'boss wave never ended');
  assert.equal(w9.spawns.filter((r) => r === 'boss').length, 1);
  const walkers = w9.spawns.filter((r) => r === 'walker').length;
  assert.equal(walkers % 6, 0);
  assert.equal(walkers, 6 * 3, 'boss alive 50 s -> walkers at 15, 30, 45 s'); // spawns 6 at t=15,30,45
  assert.ok(w9.end - w9.start >= 50);
});

test('after the boss the list replays from wave 1 with a continuing wave counter', () => {
  const { events, waves } = sim({ seconds: 600 });
  const lc = events.find((e) => e.type === 'level_clear');
  assert.ok(lc, 'no level_clear');
  assert.equal(lc.level, 1);
  const after = events.filter((e) => e.type === 'wave' && e.t > lc.t).slice(0, 2);
  assert.deepEqual(after.map((e) => [e.n, e.idx, e.level, e.kind]), [[10, 1, 2, 'combat'], [11, 2, 2, 'combat']]);
  assert.equal(waves.find((w) => w.n === 10).spawns.length, 8);
});

test('every wave ends, forty waves in a row, with instant kills', () => {
  const r = sim({ seconds: 4000, killAfter: 0.4 });
  const clears = r.events.filter((e) => e.type === 'clear').length;
  assert.ok(clears >= 40, 'only ' + clears + ' waves cleared');
  for (const w of r.waves.slice(0, -1)) assert.ok(w.end, 'wave ' + w.n + ' never ended');
});

test('surge (beast mode) respects the cap and does nothing before the first wave', () => {
  const { __PG } = load();
  const run = __PG.make({ rand: seeded() });
  run.setSurge(true);
  assert.equal(run.step(0.5, 0, 0, {}).filter((e) => e.type === 'spawn').length, 0);
});

test('apply() writes spawn warning and distance into the game tuning and turns the old ramps off', () => {
  const { __PG } = load();
  const Ue = { spawn: { warn: 1.1, minDistance: 9.5 } };
  const WD = { isNight: (w) => w % 5 === 0, rampN: (w) => w };
  __PG.apply(Ue, WD);
  assert.equal(Ue.spawn.warn, 0.8); assert.equal(Ue.spawn.minDistance, 6);
  assert.equal(WD.isNight(5), false); assert.equal(WD.rampN(9), 1);
});

test('an edited config value changes the run without touching code (hearts, cap, counts)', () => {
  const { __PG_CONFIG: c } = load();
  const k = clone(c); k.waves[1].groups[0].enemies.walker = 3; k.waves[1].ends.n = 0;
  const { waves } = sim({ cfg: k, seconds: 60 });
  assert.equal(waves.find((w) => w.n === 1).spawns.length, 3);
});

// ---- step 2: pacing and time limits ----
const lastSpawnT = (events, n) => { let wave = -1, t = null; for (const e of events) { if (e.type === 'wave') wave = e.n; if (e.type === 'spawn' && wave === n) t = e.t; } return t; };
const clearOf = (events, n) => events.find((e) => e.type === 'clear' && e.n === n);

test('time limit: hiding with a few enemies alive ends the wave 25 s after the last spawn, and the next wave starts anyway', () => {
  const base = sim({ seconds: 100, killAfter: 1 });
  const w2start = base.events.find((x) => x.type === 'wave' && x.n === 2).t;
  // wave 2 ends at <=4 alive; spare 5 walkers born in wave 2, kill everything else after 1 s
  let spared = 0;
  const r = sim({ seconds: 300, kill: (c) => {
    if (c.born >= w2start - 0.01 && c.born < w2start + 3 && c.keep === undefined) c.keep = spared < 5 ? (spared++, true) : false;
    return c.age > 1 && !c.keep;
  } });
  assert.equal(spared, 5);
  const e = clearOf(r.events, 2);
  assert.ok(e, 'wave 2 never ended');
  assert.equal(e.timedOut, true);
  const last = lastSpawnT(r.events, 2);
  assert.ok(Math.abs(e.t - (last + 25)) < 0.2, 'ended ' + (e.t - last).toFixed(2) + ' s after the last spawn');
  const w3 = r.events.find((x) => x.type === 'wave' && x.n === 3);
  assert.ok(w3 && w3.t - e.t < 1, 'next wave did not start right after');
});

test('time limit: leftover enemies stay alive when time runs out', () => {
  // nobody ever dies in wave 1: all 8 walkers remain when the limit ends the wave
  const { events } = sim({ seconds: 60, kill: () => false });
  const e = clearOf(events, 1);
  assert.equal(e.timedOut, true);
  const spawned = events.filter((x) => x.type === 'spawn' && x.t < e.t && x.t > events.find((y) => y.type === 'wave' && y.n === 1).t).length;
  assert.equal(spawned, 8);
  // the runner never asks for a kill: it only emits wave/formation/spawn/clear events
  assert.ok(events.every((x) => ['wave', 'formation', 'spawn', 'clear', 'level_clear'].includes(x.type)));
});

test('the limit counts from the last spawn, not the wave start (queued spawns under a small cap)', () => {
  const k = clone(load().__PG_CONFIG); k.settings.max_living_enemies = 4;
  // enemies live 12 s under a cap of 4: spawns queue for about 36 s, longer than the limit, which must wait for the last spawn
  const { events } = sim({ cfg: k, seconds: 400, kill: (c) => c.age > 12 });
  const e = clearOf(events, 2);
  assert.ok(e, 'wave 2 never ended');
  const start = events.find((x) => x.type === 'wave' && x.n === 2).t, last = lastSpawnT(events, 2);
  assert.ok(last - start > 25, 'test setup: spawns should take longer than the limit (' + (last - start).toFixed(1) + ' s)');
  assert.ok(!e.timedOut, 'must not time out while spawns are still queued');
});

test('fast kills start the next wave sooner than slow kills', () => {
  const fast = sim({ seconds: 300, killAfter: 0.5 }), slow = sim({ seconds: 300, killAfter: 6 });
  const t = (r, n) => r.events.find((x) => x.type === 'wave' && x.n === n).t;
  assert.ok(t(fast, 3) < t(slow, 3) - 5, 'fast ' + t(fast, 3).toFixed(1) + ' vs slow ' + t(slow, 3).toFixed(1));
  for (const n of [1, 2, 3]) assert.equal(clearOf(fast.events, n).timedOut, false);
});

test('mini-boss and boss waves have no time limit', () => {
  const r = sim({ seconds: 500, kill: (c) => (c.role === 'giant' || c.role === 'boss' ? c.age > 200 : c.age > 1) });
  const w7 = clearOf(r.events, 7), w9 = clearOf(r.events, 9);
  assert.ok(w7 && w9);
  const st = (n) => r.events.find((x) => x.type === 'wave' && x.n === n).t;
  assert.ok(w7.t - st(7) >= 200, 'mini-boss wave ended early');
  assert.ok(w9.t - st(9) >= 200, 'boss wave ended early');
  assert.equal(w7.timedOut, false); assert.equal(w9.timedOut, false);
});

test('rest and intro waves keep their own timers (no time-limit path)', () => {
  const r = sim({ seconds: 120, killAfter: 1 });
  for (const n of [0, 4]) assert.equal(clearOf(r.events, n).timedOut, false);
});

test('clear events report clearTime (since the last spawn) for the later hidden adjustment', () => {
  const r = sim({ seconds: 80, killAfter: 1 });
  const e = clearOf(r.events, 1);
  assert.ok(e.clearTime > 0 && e.clearTime < 10, 'clearTime ' + e.clearTime);
  const slow = sim({ seconds: 80, kill: () => false });
  assert.ok(Math.abs(clearOf(slow.events, 1).clearTime - 25) < 0.2);
});

test('wave_time_limit is read from the config', () => {
  const k = clone(load().__PG_CONFIG); k.settings.wave_time_limit = 10;
  const { events } = sim({ cfg: k, seconds: 60, kill: () => false });
  const e = clearOf(events, 1);
  assert.ok(Math.abs(e.t - (lastSpawnT(events, 1) + 10)) < 0.2);
});

// ---- step 3: results, hearts tracking, adjust fixed at 1.0 ----
test('classify follows the spec: STRUGGLING first, then STRONG, else STEADY', () => {
  const { __PG } = load();
  const c = (heartsLost, heartsAtEnd, timedOut, clearTime) => __PG.classify({ heartsLost, heartsAtEnd, timedOut, clearTime });
  assert.equal(c(2, 3, false, 5), 'STRUGGLING');          // lost 2 hearts
  assert.equal(c(0, 1, false, 5), 'STRUGGLING');          // on the last heart, even with a fast clean clear
  assert.equal(c(1, 1, false, 5), 'STRUGGLING');
  assert.equal(c(0, 3, false, 15), 'STRONG');             // boundary: clear_time <= fast_clear_time
  assert.equal(c(0, 3, false, 15.01), 'STEADY');
  assert.equal(c(0, 3, true, 10), 'STEADY');              // timed out is never strong
  assert.equal(c(1, 2, false, 5), 'STEADY');
  // the spec's section 6 example
  assert.equal(c(0, 3, false, 12), 'STRONG');             // cleared in 12 s, no damage
  assert.equal(c(1, 2, false, 20), 'STEADY');             // 20 s, lost 1 heart, 2 left
  assert.equal(c(1, 1, true, 25), 'STRUGGLING');          // timed out, 1 heart left
});

test('clear events report hearts lost, hearts at the end and the result (combat waves only)', () => {
  // wave 1 runs from t=8.07 to 9.13 with instant-ish kills: lose 1 heart at t=8.5 and never heal
  const r = sim({ seconds: 80, killAfter: 1, hearts: (t) => (t < 8.5 ? 3 : 2) });
  const e1 = clearOf(r.events, 1);
  assert.equal(e1.heartsLost, 1); assert.equal(e1.heartsAtEnd, 2); assert.equal(e1.result, 'STEADY');
  const e2 = clearOf(r.events, 2);
  assert.equal(e2.heartsLost, 0); assert.equal(e2.result, 'STRONG');
  assert.equal(clearOf(r.events, 0).result, null);       // intro
  assert.equal(clearOf(r.events, 4).result, null);       // rest
});

test('hearts lost counts every drop but a heal does not cancel them', () => {
  // 3 -> 2 -> 3 (heal) -> 2, all inside wave 1 (8.07-9.13) = 2 lost
  const r = sim({ seconds: 60, killAfter: 1, hearts: (t) => (t < 8.3 ? 3 : t < 8.6 ? 2 : t < 8.9 ? 3 : 2) });
  const e = clearOf(r.events, 1);
  assert.equal(e.heartsLost, 2); assert.equal(e.result, 'STRUGGLING');
});

test('mini-boss and boss waves never produce a result', () => {
  const r = sim({ seconds: 400, killAfter: 1, hearts: () => 1 });
  for (const n of [7, 9]) assert.equal(clearOf(r.events, n).result, null);
  assert.equal(clearOf(r.events, 1).result, 'STRUGGLING'); // last heart
});

test('with the switch off adjust stays at adjust_start, whatever the results are', () => {
  const strong = sim({ seconds: 300, killAfter: 0.5 });
  const weak = sim({ seconds: 300, killAfter: 1, hearts: (t) => 1 });
  for (const r of [strong, weak]) {
    assert.equal(r.run.state.adjust, 1.0);
    for (const e of r.events.filter((x) => x.type === 'clear')) assert.equal(e.adjust, 1.0);
  }
  assert.ok(strong.events.some((e) => e.result === 'STRONG'));
  assert.ok(weak.events.some((e) => e.result === 'STRUGGLING'));
});

test('state exposes what the debug overlay needs', () => {
  const { __PG } = load();
  const run = __PG.make({ rand: seeded() });
  const s = run.state;
  for (const k of ['wave', 'idx', 'level', 'night', 'adjust', 'last', 'phase', 'cur']) assert.ok(k in s, k);
  assert.equal(s.night, 1);
});

test('reset() clears everything a finished run leaves behind', () => {
  const { __PG } = load();
  const run = __PG.make({ rand: seeded() });
  const s = run.state;
  s.last = { result: 'STRONG' }; s.night = 3; s.adjust = 1.2; s.level = 2; s.wave = 7; s.idx = 4; s.hp = 1;
  run.reset();
  assert.equal(s.last, null);
  assert.equal(s.night, 1);
  assert.equal(s.adjust, 1.0);
  assert.equal(s.level, 1);
  assert.equal(s.wave, 0);
  assert.equal(s.idx, -1);
  assert.equal(s.hp, undefined);
  assert.equal(s.phase, 'wait');
});

// ---- step 4: hidden adjustment
const play = (over, hearts, killAfter, seconds = 120) => { const { __PG_CONFIG } = load(); const cfg = clone(__PG_CONFIG); Object.assign(cfg.settings, over); return sim({ cfg, hearts, killAfter, seconds, adjust: over.adjust_enabled ?? true }); };
const walkers = (w) => w.spawns.filter((r) => r === 'walker').length;
test('spec example: 16 base walkers become 18, 16 and 14', () => { const { __PG } = load(); for (const [a, n] of [[1.1, 18], [1, 16], [.9, 14]]) assert.equal(__PG.walkersPerGroup([16], a)[0], n); assert.deepEqual(clone(__PG.walkersPerGroup([5, 5], 1.1)), [6, 5]); assert.equal(__PG.walkersPerGroup([1], .2)[0], 1); assert.deepEqual(clone(__PG.walkersPerGroup([0], 1.3)), [0]); });
test('STRONG three times gives 1.30 and it stays there; only walkers grow', () => {
  const r = play({}, () => 3, .5), adj = r.events.filter((e) => e.type === 'clear' && e.kind === 'combat').map((e) => e.adjust).slice(0, 5); assert.deepEqual(adj, [1.1, 1.2, 1.3, 1.3, 1.3]);
  const by = (n) => r.waves.find((w) => w.n === n); assert.equal(walkers(by(1)), 8); assert.equal(walkers(by(2)), Math.round(14 * 1.1)); assert.equal(walkers(by(3)), 12); assert.equal(walkers(by(5)), 21); assert.equal(walkers(by(6)), Math.round(12 * 1.3)); assert.equal(walkers(by(7)), Math.round(8 * 1.3));
  assert.equal(by(3).spawns.filter((x) => x === 'runner').length, 3); assert.equal(by(5).spawns.filter((x) => x === 'splitter').length, 2); assert.equal(by(6).spawns.filter((x) => x === 'shooter').length, 2); assert.equal(by(7).spawns.filter((x) => x === 'giant').length, 1);
});
test('STRUGGLING twice gives 0.80 and it stays there', () => { const r = play({}, () => 1, .5), adj = r.events.filter((e) => e.type === 'clear' && e.kind === 'combat').map((e) => e.adjust).slice(0, 4); assert.deepEqual(adj, [.9, .8, .8, .8]); });
test('struggling puts exactly one heart carrier in the next wave, with an extra walker if it has none', () => {
  const r = play({}, () => 1, .5), drops = {}; let n = 0; for (const e of r.events) { if (e.type === 'wave') n = e.n; if (e.type === 'spawn' && e.drop) (drops[n] ||= []).push(e.role); }
  assert.equal(drops[1], undefined); assert.deepEqual(drops[2], ['walker']); assert.deepEqual(drops[3], ['walker']); assert.deepEqual(drops[4], ['walker']); assert.equal(walkers(r.waves.find((w) => w.n === 4)), 1); assert.equal(drops[5], undefined); assert.deepEqual(drops[8], ['health_drop_walker']);
});
test('no carrier while a heart is already on the map', () => { const { __PG } = load(); const run = __PG.make({ rand: seeded() }); let live = [], ds = 0; for (let t = 0; t < 40; t += 1 / 30) { live = live.filter((c) => (c.a += 1 / 30) < .5); for (const e of run.step(1 / 30, live.length, 0, __PG.tiers(live), 1, true)) if (e.type === 'spawn') { live.push({ tier: e.tier, a: 0 }); if (e.drop && e.role === 'walker') ds++; } } assert.ok(run.state.adjust < 1); assert.equal(ds, 0); });
test('switch off: nothing changes', () => { const r = play({ adjust_enabled: false }, () => 1, .5); assert.ok(r.events.filter((e) => e.type === 'clear').every((e) => e.adjust === 1)); assert.ok(r.events.every((e) => !e.drop || e.role === 'health_drop_walker')); assert.equal(walkers(r.waves.find((w) => w.n === 5)), 16); });
test('two deaths in a row on the same wave start the next run at 0.90, otherwise 1.00', () => {
  const { __PG } = load(); let kept = []; const store = { get: () => kept, set: (v) => { kept = clone(v); } }, run = __PG.make({ store }), s = run.state, die = (i) => { s.idx = i; run.died(); run.reset(); return s.adjust; };
  assert.equal(die(3), 1); assert.equal(die(3), .9); assert.equal(die(5), 1); assert.equal(die(5), .9); assert.equal(__PG.make({ store }).state.adjust, .9);
});

// ---- v39 fixes ----
test('a leftover big furry does not keep the mini-boss wave open', () => {
  const { __PG } = load(); const r = __PG.make({ rand: seeded() }); r.state.idx = 7; r.state.wave = 6;
  const list = [{ tier: 'big', state: 'chase' }]; let ended = 0;
  for (let t = 0; t < 60 && !ended; t += 1 / 30) {
    for (const e of r.step(1 / 30, list.filter((c) => c.state !== 'dead').length, 0, __PG.tiers(list), 3)) { if (e.type === 'spawn') list.push({ tier: e.tier, state: 'chase', __key: !!e.key }); if (e.type === 'clear') ended = t; }
    if (t > 5) for (const c of list) if (c.__key) c.state = 'dead';
  }
  assert.ok(ended > 5 && ended < 6, 'ended at ' + ended); assert.equal(list[0].state, 'chase');
});
test('the banner number follows the wave counter when the list replays', () => {
  const { __PG } = load(); const r = __PG.make({ rand: seeded() }); r.state.idx = 1; r.state.wave = 9; let ev;
  for (let t = 0; t < 5 && !ev; t += 1 / 30) ev = r.step(1 / 30, 0, 0, __PG.tiers([]), 3).find((e) => e.type === 'wave');
  assert.equal(ev.n, 10); assert.equal(ev.label, 'Wave 10');
});
