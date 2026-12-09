// FPS overlay + hitch log (perf.js) wired into the game.
// Usage: node patch_perf.mjs <in.html> <out.html>   (in = a patch_night output)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const dir = path.dirname(fileURLToPath(import.meta.url));
const perf = fs.readFileSync(path.join(dir, 'perf.js'), 'utf8');
rep('var BP=new Se(.22,12,8)', perf + 'var BP=new Se(.22,12,8)', 'insert perf');
rep('__NIGHT.warm(n);return{renderer:t,scene:e,camera:n,sun:A', '__NIGHT.warm(n);__PERF.init(t,e);return{renderer:t,scene:e,camera:n,sun:A', 'init');
rep('function Am(i){let t=Math.max(0,i-yw)', 'function Am(i){__PERF.frame(i);let t=Math.max(0,i-yw)', 'frame');
rep('requestAnimationFrame(Am);window.__hero={', '__PERF.ctx=()=>({wave:zA.wave.n,night:__NIGHT.target===1,live:ri.length});requestAnimationFrame(Am);window.__hero={', 'ctx');
fs.writeFileSync(outp, s); console.log('ok', s.length);
