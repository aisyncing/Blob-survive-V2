// Pause button, pause menu and the 3-2-1 countdown. Usage: node patch_pause.mjs <in.html> <out.html>  (after patch_health)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url));
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
rep('var yw=performance.now(),Lg=0,oi=0;function Am(i){__PERF.frame(i);',
  fs.readFileSync(path.join(dir, 'pause.js'), 'utf8') + `
window.__PAUSE=__PAUSE;__PAUSE.init({canPause:()=>Ne==="play"&&ce.state!=="over"&&!Bs(),over:()=>ce.state==="over",quiet:()=>{rs(),kn.release()},focus:()=>NA.focus(),render:()=>Mn.render(),
beep:go=>go?Pe(880,880,.3,.22,"triangle"):Pe(440,440,.14,.2,"triangle"),
mainMenu:()=>{let p=Ii.state.points;if(ce.mode==="run"&&p>ce.best){ce.best=p;try{localStorage.setItem(Zw,String(p))}catch{}}_A("compare")}});
var yw=performance.now(),Lg=0,oi=0;function Am(i){__PERF.frame(i);if(__PAUSE.hold(i)){yw=i;requestAnimationFrame(Am);return}`, 'loop');
rep('Je.tick(i/1e3),__fxTick(e)', 'Je.tick((i-__PAUSE.off)/1e3),__fxTick(e)', 'scene clock');
// the hero menu always shows a fresh hero, not the battered look of the last run
rep('let t=Ne;Ne=i,$w(),', 'i==="compare"&&Qi.reset();let t=Ne;Ne=i,$w(),', 'fresh hero');
fs.writeFileSync(outp, s); console.log('ok', s.length);
