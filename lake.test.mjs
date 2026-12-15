// Lake physics tests (no browser). Run: node --test lake.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const load = () => { const c = vm.createContext({ Math, console }); vm.runInContext('var __LAKE_DATA=' + rd('lake_blender.json') + ';\n' + rd('lake.js') + '\nthis.L=__LAKE;', c); return c.L; };
const dt = 1 / 120, hero = (x, y) => ({ x, y, r: .5, v: { x: 0, y: 0 }, vx: 0, vy: 0 });
const go = (L, h, t, f) => { for (let i = 0; i < t / dt; i++) { f && f(i * dt); h.x += h.v.x * dt; h.y += h.v.y * dt; h.vx = h.v.x; h.vy = h.v.y; L.step(dt, h, [], true); } };
test('a splash travels outwards, stays bounded, keeps the volume and dies down', () => {
  const L = load(), far = hero(0, 0); L.splash(34, -19.5, 1); const near = []; let hit = 0;
  for (let i = 0; i < 360; i++) { L.step(dt, far, [], true); if (!hit && Math.abs(L.at(37.5, -19.5)) > .03) hit = i * dt; }
  assert.ok(hit > .5 && hit < 1.6, 'wave needs time to travel 3.5 units: ' + hit);
  const e1 = L.energy(); go(L, far, 25); assert.ok(L.energy() < e1 * .25); assert.ok(L.max() < .12); assert.ok(Math.abs(L.mean()) < 1e-4);
});
test('running off the bank is a leap, then a splash, then the hero floats waist deep', () => {
  const L = load(), h = hero(34, -12.5); h.v.y = -7; let top = 0, low = 0;
  go(L, h, 1.1, () => { top = Math.max(top, h.__z || 0); low = Math.min(low, h.__z || 0); if (h.y < -18.5) h.v.y = 0; });
  assert.equal(L.state.leaps, 1); assert.ok(L.state.splashes >= 1); assert.ok(top > .4, 'leap height ' + top); h.v.y = 0; go(L, h, 6);
  assert.ok(low < L.WATER_Y - .6, 'plunges below the float line: ' + low);
  assert.ok(Math.abs(h.__z - (L.WATER_Y - .5)) < .12, 'floats at ' + h.__z);
});
test('walking out puts the hero back on the ground', () => {
  const L = load(), h = hero(34, -12.5); h.v.y = -7; go(L, h, 1); h.v.y = 5; go(L, h, 2.5); assert.ok(h.y > -12); assert.equal(h.__z, 0); assert.equal(h.__wet, false);
});
test('slowly wading in does not leap', () => { const L = load(), h = hero(34, -13.5); h.v.y = -1.5; go(L, h, 2.5); assert.equal(L.state.leaps, 0); assert.ok(h.__wet); });
test('pads and petals ride the waves, get pushed by a swimmer and stay in the lake', () => {
  const L = load(), p = L.floats[0], h = hero(p.x - 3, p.y); const x0 = p.x; let mv = 0; h.v.x = 4; go(L, h, 1.2, () => { mv = Math.max(mv, Math.abs(p.z - L.WATER_Y)); }); h.v.x = 0;
  assert.ok(mv > .01, 'bobs ' + mv); assert.ok(p.x - x0 > .1, 'pushed ' + (p.x - x0)); for (let i = 0; i < 12; i++) L.splash(30 + i * .7, -19.5, 1.2, .8); go(L, h, 8);
  for (const f of L.floats) { assert.ok(Number.isFinite(f.x + f.y + f.z)); assert.ok(L.sOf(f.x, f.y) < .99); }
});
test('forty swimming furries stay stable', () => {
  const L = load(), cs = Array.from({ length: 40 }, (_, i) => ({ x: 29 + i % 10, y: -22 + (i / 10 | 0) * 1.4, r: .6, state: 'chase' })), h = hero(0, 0);
  for (let i = 0; i < 1200; i++) { cs.forEach((c, k) => { c.x += Math.sin(i * .02 + k) * 3 * dt; c.y += Math.cos(i * .017 + k) * 3 * dt; }); L.step(dt, h, cs, true); }
  assert.ok(L.max() < .7 && Number.isFinite(L.energy())); const t = performance.now(); for (let i = 0; i < 240; i++) L.step(dt, h, cs, true); console.log('ms per 120 Hz step with 40 swimmers:', ((performance.now() - t) / 240).toFixed(3));
});
