// Run: node --test day.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
class Col { constructor(h) { this.r = h ? parseInt(h.slice(1, 3), 16) / 255 : 0; } clone() { return new Col().copy(this); } copy(c) { this.r = c.r; return this; } lerp(c, k) { this.r += (c.r - this.r) * k; return this; } }
const load = () => { const c = vm.createContext({}); vm.runInContext(rd('progression_config.js') + rd('day.js') + '\nthis.D=__DAY;', c); const log = [], N = { t: 0, target: 0, go(t, s) { N.target = t; if (!s) N.t = t; log.push(['go', t, s]); } }; c.D.init(N, { Col, torch: { light: () => log.push(['light']), douse: () => log.push(['douse']) } }); return { D: c.D, N, log }; };
test('three waves per phase, then it loops', () => { const { D } = load(), w = Array.from({ length: 15 }, (_, i) => D.phaseOf(i + 1)[0]).join(''); assert.equal(w, 'mmmaaaeeennnmmm'); assert.equal(D.phaseOf(0), 'morning'); });
test('a change starts when the last wave of a phase is cleared, eases, and lands exactly on the new look', () => {
  const { D } = load(); D.start(); D.event({ type: 'clear', n: 2 }); assert.equal(D.state.phase, 'morning'); D.event({ type: 'clear', n: 3 }); assert.equal(D.state.phase, 'afternoon');
  const a = D.get().sunI; D.update(1 / 60); assert.ok(Math.abs(D.get().sunI - a) < .001); for (let i = 0; i < 60 * 13; i++) D.update(1 / 60); assert.equal(D.state.p, 1); assert.ok(Math.abs(D.get().sunI - D.LOOKS.afternoon.sunI) < 1e-9);
});
test('a second change in the middle of a blend starts from the current light', () => { const { D } = load(); D.start(); D.go('afternoon', 10); for (let i = 0; i < 300; i++) D.update(1 / 60); const a = D.get().sunI; D.go('evening', 10); D.update(1e-6); assert.ok(Math.abs(D.get().sunI - a) < 1e-4); });
test('night uses the torch and dawn puts it away', () => { const { D, N, log } = load(); D.start(); D.go('night', 10); assert.equal(N.target, 1); N.t = 1; D.go('morning', 10); assert.equal(N.target, 0); assert.deepEqual(log.map((l) => l[0]), ['go', 'light', 'go', 'douse']); assert.equal(D.get().sunI, D.LOOKS.morning.sunI); });
test('a new run always starts in the morning', () => { const { D } = load(); D.start(); D.go('evening', 0); D.start(); assert.equal(D.state.phase, 'morning'); assert.equal(D.get().sunI, D.LOOKS.morning.sunI); });
