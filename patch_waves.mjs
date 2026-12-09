// Wires the threat-budget director (director.js) and night/pacing rules into the game.
// Usage: node patch_waves.mjs <in.html> <out.html>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const director = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'director.js'), 'utf8');

// test hooks: one row per wave in window.__waveLog (fight time only: rest after a clear is not counted)
const hooks = `window.__WD=__WD;
function __wlRow(){let w=window.__waveLog;return w&&w[w.length-1]}
function __wlFrame(dt,lt){let r=__wlRow();r&&!r.done&&(r.seconds+=dt,r.peakThreat=Math.max(r.peakThreat,lt))}
function __wlEvent(e){let w=window.__waveLog||(window.__waveLog=[]),r=w[w.length-1];if(e.type==="wave")w.push({n:e.n,night:e.night,spawnedThreat:0,peakThreat:0,firstTiers:[],seconds:0,done:!1});else if(r&&e.type==="spawn"&&!e.surge)r.spawnedThreat+=__WD.COST[e.tier],r.firstTiers.length<6&&r.firstTiers.push(e.tier);else r&&e.type==="clear"&&(r.done=!0)}
`;
rep('var BP=new Se(.22,12,8)', director + hooks + 'var BP=new Se(.22,12,8)', 'insert director');

rep('qA=Zu({pace:Hu})', 'qA=__WD.make({pace:Hu})', 'make director');
rep('let C=ri.reduce((m,D)=>m+(D.state==="dead"?0:1),0);zA.tick(i);for(let m of qA.step(i,C))i1(m)',
    'let C=ri.reduce((m,D)=>m+(D.state==="dead"?0:1),0),__L=ri.reduce((m,D)=>m+(D.state==="dead"?0:__WD.COST[D.tier]),0);zA.tick(i);__wlFrame(i,__L);for(let m of qA.step(i,C,__L))__wlEvent(m),i1(m)',
    'step');
rep('v=Zh(r.n)', 'v=Zh(__WD.rampN(r.n))', 'rampN');
rep('lunge:{from:3,', 'lunge:{from:4,', 'lunge from');
rep('overlap:{from:4,', 'overlap:{from:6,', 'overlap from');
rep('zA.begin(i.n,i.total,ot),BA.banner("Wave "+i.n,Jl)',
    'zA.begin(i.n,i.total,ot),i.night&&(zA.wave.pattern="cluster"),BA.banner(i.night?"Night "+i.n/5:"Wave "+i.n,Jl)', 'wave branch');
rep('i.n%jA.healEvery===0&&Qi.state.hp<Qi.state.max', 'i.night&&Qi.state.hp<Qi.state.max', 'dawn heal');
rep('y?`WAVE ${y}`:"GET READY"', 'y?`WAVE ${y}${__WD.isNight(y)?" \\xB7 NIGHT":""}`:"GET READY"', 'hud');
fs.writeFileSync(outp, s); console.log('ok', s.length);
