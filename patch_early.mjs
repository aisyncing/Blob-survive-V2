// Gentler opening: waves 1-3 send only medium furries at a steady pace (director.js), and the tutorial's first furry is a medium
// one at normal speed instead of the fast mini. Usage: node patch_early.mjs <in.html> <out.html>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const dir = path.dirname(fileURLToPath(import.meta.url));
const d = fs.readFileSync(path.join(dir, 'director.js'), 'utf8').trim();
const a = s.indexOf('var __WD = (() => {'), b = s.indexOf('\n})();', a);
if (a < 0 || b < 0) throw new Error('inlined director not found');
s = s.slice(0, a) + d + s.slice(b + '\n})();'.length);
const j = s.indexOf('function JP(){'), je = s.indexOf('function YP(', j);
if (j < 0 || je < 0) throw new Error('tutorial spawner not found');
let f = s.slice(j, je);
const n0 = f.split('"small"').length - 1;
if (n0 !== 4) throw new Error('expected 4 small refs in the tutorial spawner, found ' + n0);
f = f.replaceAll('"small"', '"mid"').replace('speedK:1.35', 'speedK:1').replace('speedK:.9', 'speedK:.85');
s = s.slice(0, j) + f + s.slice(je);
// medium furries also shed 2 minis when shot; hold that back during the settling-in waves
const sp = 'this.tier!=="mid"||this.spawned>=2||';
if (s.split(sp).length !== 2) throw new Error('mid split anchor not found');
s = s.replace(sp, 'this.tier!=="mid"||(globalThis.__waveLog?.at(-1)?.n??99)<=3||this.spawned>=2||');
// the anti-camping 'hot' fast minis (spawn when the player stands still) are also held back for waves 1-3
const hp = 'm.hot)for(let D of zA.hot(';
if (s.split(hp).length !== 2) throw new Error('hot spawn anchor not found');
s = s.replace(hp, 'm.hot&&(globalThis.__waveLog?.at(-1)?.n??0)>3)for(let D of zA.hot(');
fs.writeFileSync(outp, s); console.log('ok', s.length);
