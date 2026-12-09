// Night lighting (night.js + night_look.json) wired into the game.
// Usage: node patch_night.mjs <in.html> <out.html>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const dir = path.dirname(fileURLToPath(import.meta.url));
const night = fs.readFileSync(path.join(dir, 'night.js'), 'utf8');
const look = JSON.stringify(JSON.parse(fs.readFileSync(path.join(dir, 'night_look.json'), 'utf8')));

// events: dusk on the clear before a night wave, dawn on a night clear; never during tutorial or practice
const glue = `var __NLOOK=${look};
function __nightEvt(e){if(Ci.active||ce.mode!=="run")return;if(e.type==="clear"){if(e.night)__NIGHT.go(0,2);else if(__WD.isNight(e.n+1))__NIGHT.go(1,3)}else if(e.type==="wave"&&e.night&&__NIGHT.target!==1)__NIGHT.go(1,1)}
`;
rep('var BP=new Se(.22,12,8)', night + glue + 'var BP=new Se(.22,12,8)', 'insert night');

rep('e.add(new lr("#a9c4ff","#3f5e37",.8));', 'let __hemi=new lr("#a9c4ff","#3f5e37",.8);e.add(__hemi);', 'hemi');
rep('return{renderer:t,scene:e,camera:n,sun:A',
    '__NIGHT.init(e,__hemi,A,__NLOOK,{renderer:t,Col:It,V3:I,PL:jn,extras:[__rim,__fill,__spot],eyeGeos:()=>kA.ready?Object.values(kA.bodies).flatMap(b=>[b.geo,b.lowGeo]):[]});__NIGHT.arm(n,()=>{let a=[];for(let T of["small","mid","big"]){let c=new Gl(e,{tier:T});c.rig.visible=!0;c.shadow.visible=!0;a.push(()=>{e.remove(c.group);c.skeleton.dispose&&c.skeleton.dispose()})}return a});return{renderer:t,scene:e,camera:n,sun:A', 'init');
rep('Y.userData.i0??=Y.intensity,Y.intensity=Y.userData.i0*(T==="ruins"?.55:1))',
    'Y.userData.i0??=Y.intensity,Y.userData.dayI=Y.userData.i0*(T==="ruins"?.55:1),Y.intensity=Y.userData.dayI)', 'theme intensity');
rep('e.fog.color.set(T==="void"?"#000000":"#1b2a33")',
    'e.fog.color.set(T==="void"?"#000000":"#1b2a33"),__NIGHT.setDay(T==="void"?"#000000":"#16232e",T==="void"?"#000000":"#1b2a33",T==="void")', 'theme bg');
rep('__q.intensity=__q.userData.base*__f','__q.intensity=__q.userData.base*__f*__NIGHT.lampMul','lamps');
rep('Nn.decay(e);let A=Math.max(n,1e-4);', 'Nn.decay(e);__NIGHT.update(e,ot.x,ot.y,Ke[pn].torso);let A=Math.max(n,1e-4);', 'update');
rep('i.night&&(zA.wave.pattern="cluster")', 'i.night&&(zA.wave.pattern="cluster"),__nightEvt(i)', 'wave evt');
rep('else if(i.type==="clear"){let t=jA.waveBonus*i.n;', 'else if(i.type==="clear"){__nightEvt(i);let t=jA.waveBonus*i.n;', 'clear evt');
rep('function Nw(){ce.state="over",', 'function Nw(){__NIGHT.reset(),ce.state="over",', 'reset over');
rep('function _l(){Jl="",', 'function _l(){__NIGHT.reset(),__NIGHT.rearm(24),Jl="",', 'reset run');
rep('function _A(i){Vn.reset(),', 'function _A(i){__NIGHT.reset(),Vn.reset(),', 'reset menu');
fs.writeFileSync(outp, s); console.log('ok', s.length);
