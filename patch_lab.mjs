// Day/Night Lab build: the game plus a test panel (lab.js). Usage: node patch_lab.mjs <in.html> <out.html>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const dir = path.dirname(fileURLToPath(import.meta.url));
const lab = fs.readFileSync(path.join(dir, 'lab.js'), 'utf8');
// slow motion: scale the whole frame's time step
rep('let e=Math.min(.1,t/1e3);', 'let e=Math.min(.1,t/1e3)*(window.__LAB?__LAB.ts:1);', 'timescale');
// no enemies: the wave director does not run
rep('if(ce.state==="playing"&&!Ci.active){', 'if(ce.state==="playing"&&!Ci.active&&!(window.__LAB&&__LAB.peace)){', 'peace');
// close-up camera, applied after the game camera update and before the render
if (s.includes('__HIT.camOn(Mn.camera),Mn.render(),__HIT.camOff(Mn.camera),(i/100|0)')) // build with the hit camera punch (patch_hit)
  rep('__HIT.camOn(Mn.camera),Mn.render(),', '(window.__LAB&&__LAB.cam(),__HIT.camOn(Mn.camera),Mn.render()),', 'camera');
else rep('Mn.render(),(i/100|0)', '(window.__LAB&&__LAB.cam(),Mn.render()),(i/100|0)', 'camera');
rep('<title>', '<title>LAB · ', 'title');
const k = s.lastIndexOf('</body>'); if (k < 0) throw new Error('no </body>');
s = s.slice(0, k) + '<script>\n' + lab + '\n</script>\n' + s.slice(k);
fs.writeFileSync(outp, s); console.log('ok', s.length);
