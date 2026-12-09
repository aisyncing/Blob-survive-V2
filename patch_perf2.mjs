// Performance audit batch (fixes 2, 3, 4, 5, 6). Usage: node patch_perf2.mjs in.html out.html
// Fix 3 (plants stop casting shadows) and fix 5 (torch shadow 256) live in night.js (N.tune, applyShadow);
// this script does the build-level ones. Every replacement must match exactly once.
import fs from 'fs';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, label) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(label + ': expected 1 match, got ' + n); s = s.replace(a, () => b); };

// Fix 2: cap the pixel ratio at 1.5 (2 meant 4x the pixels on high-DPI screens)
rep('t.setPixelRatio(Math.min(devicePixelRatio,2))', 't.setPixelRatio(Math.min(devicePixelRatio,1.5))', 'pixelRatio');

// Fix 3: sun shadow map 2048 -> 1024
rep('A.shadow.mapSize.set(2048,2048)', 'A.shadow.mapSize.set(1024,1024)', 'sunShadow');

// Fix 4a: blobs switch to their existing low-detail body sooner (was small 10, mid 13, big 16 units from the camera target)
rep('eP={small:10,mid:13,big:16}', 'eP={small:7,mid:9,big:11}', 'lod');
// Fix 4b: blob bodies cast real shadows only at night (the torch's long shadows, approved look); by day their ground disc is enough.
// castShadow is not part of any program key, so toggling it does not recompile.
rep('let s=n>eP[A.tier]-(this.lodFar?nP:0);', 'let s=n>eP[A.tier]-(this.lodFar?nP:0);this.body.castShadow=typeof __NIGHT<"u"&&__NIGHT.t>.01;', 'blobShadow');

// Fix 6: stop allocating constant vectors every frame in the arm/gun code
const a0 = s.indexOf('function __arms(hero,d,reload,kick){'); if (a0 < 0) throw new Error('arms not found');
const a1 = s.indexOf('\n}', a0); let A = s.slice(a0, a1);
const arep = (x, y, n, label) => { const c = A.split(x).length - 1; if (c !== n) throw new Error(label + ': expected ' + n + ', got ' + c); A = A.split(x).join(y); };
arep('function __arms(hero,d,reload,kick){', 'function __arms(hero,d,reload,kick){__aC||(__aC={Z:new I(0,0,1),X:new I(1,0,0),Y:new I(0,1,0),P:new I(0,.66,.49),B:new I(.2,.45,.7)});', 1, 'armsHead');
arep('setFromAxisAngle(new I(0,0,1),', 'setFromAxisAngle(__aC.Z,', 1, 'axisZ');
arep('setFromAxisAngle(new I(1,0,0),', 'setFromAxisAngle(__aC.X,', 2, 'axisX');
arep('let piv=new I(0,.66,.49);', 'let piv=__aC.P;', 1, 'piv');
arep('let belt=new I(.2,.45,.7)', 'let belt=__aC.B', 1, 'belt');
arep('Y=new I(0,1,0)', 'Y=__aC.Y', 1, 'Y');
s = s.slice(0, a0) + 'var __aC;' + A + s.slice(a1);

fs.writeFileSync(outp, s); console.log('ok', s.length);
