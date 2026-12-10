import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "director.js"), "utf8");
const ctx = {};
vm.runInNewContext(src, ctx);
const WD = ctx.__WD;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Run waves 1..maxWave with instant kills; returns per-wave record.
function simulate(maxWave, seed = 1) {
  const d = WD.make({ rand: mulberry32(seed) });
  const waves = [];
  let cur = null;
  let t = 0;
  while (waves.length < maxWave || (cur && !cur.cleared)) {
    assert.ok(t < 600 * (maxWave + 1), "simulation ran away");
    const evs = d.step(0.05, 0, 0);
    t += 0.05;
    const stepSpawns = [];
    for (const e of evs) {
      if (e.type === "wave") {
        cur = { n: e.n, total: e.total, night: e.night, spawns: [], groups: [], cleared: false, start: t };
        waves.push(cur);
      } else if (e.type === "spawn") {
        cur.spawns.push(e.tier);
        stepSpawns.push(e.tier);
      } else if (e.type === "clear") {
        cur.cleared = true;
        cur.end = t;
      }
    }
    if (stepSpawns.length) cur.groups.push(stepSpawns);
  }
  return waves.slice(0, maxWave);
}

const cost = (tiers) => tiers.reduce((s, x) => s + WD.COST[x], 0);

test("params matches the table", () => {
  const p1 = WD.params(1);
  assert.equal(p1.budget, 12);
  assert.equal(p1.cap, 6);
  assert.ok(Math.abs(p1.gap - 3.2) < 1e-9);
  assert.equal(p1.night, false);
  assert.equal(WD.params(4).cap, 11);
  const p5 = WD.params(5);
  assert.equal(p5.budget, 50);
  assert.equal(p5.cap, 17);
  assert.equal(p5.night, true);
  assert.ok(Math.abs(p5.gap - 1.365) < 0.01);
  assert.equal(p5.maxBig, 2);
  assert.equal(WD.params(10).budget, 92);
  assert.equal(WD.params(10).cap, 27);
  assert.ok(WD.params(30).gap >= 0.6 * 0.8);
  assert.equal(WD.params(4).maxBig, 0);
  assert.equal(WD.params(6).maxBig, Infinity);
});

test("settling-in waves 1-3 send only medium furries, never the fast minis", () => {
  for (let w = 1; w <= WD.EARLY; w++) {
    assert.deepEqual([...WD.params(w).pool], ["mid"]);
    for (let seed = 1; seed <= 20; seed++) {
      const d = WD.make({ rand: mulberry32(seed) });
      const tiers = [];
      for (let t = 0; t < 4000 && !(tiers.length && d.state.wave > w); t++) for (const e of d.step(0.05, 0, 0)) if (e.type === "spawn" && d.state.wave === w) tiers.push(e.tier);
      assert.ok(tiers.length >= 4, `wave ${w} spawned ${tiers.length}`);
      assert.ok(tiers.every((x) => x === "mid"), `wave ${w} seed ${seed}: ${tiers.join()}`);
    }
  }
  assert.ok(WD.params(4).pool.includes("small"));
});

test("COST values", () => {
  assert.deepEqual({ ...WD.COST }, { small: 1, mid: 3, big: 8 });
});

test("pool", () => {
  assert.deepEqual([...WD.params(4).pool], ["small", "mid"]);
  assert.ok(WD.params(5).pool.includes("big"));
});

test("isNight", () => {
  assert.ok(WD.isNight(5));
  assert.ok(WD.isNight(10));
  assert.ok(!WD.isNight(6));
});

test("rampN", () => {
  assert.equal(WD.rampN(1), 1);
  assert.equal(WD.rampN(3), 1);
  assert.equal(WD.rampN(4), 2);
  assert.equal(WD.rampN(6), 5);
});

test("spends the whole budget and never overshoots", () => {
  for (const seed of [1, 2, 3]) {
    for (const w of simulate(40, seed)) {
      const b = WD.params(w.n).budget;
      const c = cost(w.spawns);
      assert.ok(c <= b, `wave ${w.n} spent ${c} > ${b}`);
      assert.ok(c > b - 1, `wave ${w.n} spent ${c} < ${b}`);
    }
  }
});

test("respects cap", () => {
  const d = WD.make({ rand: mulberry32(7) });
  const cap = WD.params(4).cap;
  let wave = 0;
  // advance to wave 4 with instant kills
  while (wave < 4) {
    for (const e of d.step(0.05, 0, 0)) if (e.type === "wave") wave = e.n;
  }
  assert.equal(wave, 4);
  let spent = 0;
  for (let i = 0; i < 400; i++) {
    for (const e of d.step(0.05, 5, cap - 2)) if (e.type === "spawn") spent += WD.COST[e.tier];
  }
  assert.ok(spent <= 2, `spent ${spent} while only 2 threat of headroom`);
  // once threat drops, spawning resumes
  let resumed = 0;
  for (let i = 0; i < 400; i++) {
    for (const e of d.step(0.05, 0, 0)) if (e.type === "spawn") resumed += WD.COST[e.tier];
  }
  assert.ok(resumed > 0);
});

test("no bigs before wave 5, at most 2 in wave 5", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const w of simulate(12, seed)) {
      const bigs = w.spawns.filter((x) => x === "big").length;
      if (w.n < 5) assert.equal(bigs, 0, `wave ${w.n}`);
      if (w.n === 5) assert.ok(bigs <= 2, `wave 5 had ${bigs}`);
    }
  }
});

test("night spawns come in groups of 3-6 within one step; day groups are small", () => {
  for (const seed of [1, 2, 3]) {
    for (const w of simulate(40, seed)) {
      for (const g of w.groups) {
        if (g.includes("big")) assert.equal(g.length, 1, "big spawns alone");
        else if (w.night) assert.ok(g.length >= 3 && g.length <= 6, `night wave ${w.n} group of ${g.length}`);
        else if (g.length > 1) assert.ok(g.every((x) => x === "small") && g.length <= 3, `day wave ${w.n}`);
      }
    }
  }
});

test("every wave ends", () => {
  for (const w of simulate(40)) {
    assert.ok(w.cleared, `wave ${w.n} did not clear`);
    assert.ok(w.end - w.start < 600, `wave ${w.n} took ${w.end - w.start}s`);
  }
});

test("wave event carries total and night", () => {
  for (const w of simulate(12)) {
    assert.equal(w.total, w.spawns.length);
    assert.equal(w.night, WD.isNight(w.n));
  }
});

test("surge spawns and clear/rest honour pace", () => {
  const d = WD.make({ rand: mulberry32(3), pace: () => ({ left: 2, rest: 1 }) });
  let evs = [];
  for (let i = 0; i < 40; i++) evs = evs.concat(d.step(0.05, 0, 0));
  assert.ok(evs.some((e) => e.type === "wave"));
  d.setSurge(true);
  const s = d.step(0.3, 0, 0);
  assert.ok(s.some((e) => e.type === "spawn" && e.surge === true && (e.tier === "small" || e.tier === "mid")));
  d.setSurge(false);
  let cleared = null;
  for (let i = 0; i < 4000 && !cleared; i++) {
    // overlap: clears while 2 blobs still live
    cleared = d.step(0.05, 2, 0).find((e) => e.type === "clear");
  }
  assert.ok(cleared);
  assert.equal(d.state.phase, "rest");
});
