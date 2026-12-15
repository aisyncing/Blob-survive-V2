// Difficulty progression (steps 1-3: config + wave list, time limits, F3 debug overlay). Usage: node patch_progress.mjs <in.html> <out.html>  (PG_RELEASE=1 = release build without the overlay)
// Input is the v24 build (hit reaction); the output is a new file, never an in-place edit. Every replacement is exact
// and must match exactly once, or the script throws.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url));
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const cfg = fs.readFileSync(path.join(dir, 'progression_config.js'), 'utf8');
const mod = fs.readFileSync(path.join(dir, 'progression.js'), 'utf8');
// PG_RELEASE=1 builds the release game: no F3 overlay, no per-wave console lines (spec section 9)
const RELEASE = process.env.PG_RELEASE === '1';
const dbg = RELEASE ? '' : fs.readFileSync(path.join(dir, 'progression_debug.js'), 'utf8') + '\n';

// 1) config + runner, inlined next to the old director (kept as the fallback when use_level_waves is false)
rep('var BP=new Se(.22,12,8)', cfg + '\n' + mod + '\nwindow.__PG=__PG;\n' + dbg + 'var BP=new Se(.22,12,8)', 'insert config+runner');

// 2) the runner replaces the director; engine numbers and old ramps are applied once, at construction
rep('qA=__WD.make({pace:Hu})',
    'qA=(__PG.apply(Ue,__WD),' + (RELEASE ? '' : '__PGDBG.init(()=>({st:qA.state,cfg:__PG.config,live:ri.reduce((m,D)=>m+(D.state==="dead"?0:1),0),hp:Qi.state.hp,max:Qi.state.max})),') + '__PG.config.use_level_waves?__PG.make({store:{get:()=>JSON.parse(localStorage.getItem("blobshooter.deaths")||"[]"),set:v=>localStorage.setItem("blobshooter.deaths",JSON.stringify(v))}}):__WD.make({pace:Hu}))', 'director');
// 3) hearts from the config
rep('var Qi=zu(),Ii=Ou(),', 'var Qi=zu({max:__PG.config.settings.player_max_hearts}),Ii=Ou(),', 'hearts');
// 4) the runner needs living critters by tier (for "giant dies" / "boss dies")
rep('for(let m of qA.step(i,C,__L))', 'for(let m of qA.step(i,C,__L,__PG.tiers(ri),Qi.state.hp,wo.list.length>0))', 'step');
// hidden adjustment: hearts dropped by marked furries, deaths remembered
rep('reset(){e.length=0}}}var SP=', 'put(A,a){let s={id:n++,kind:"heart",x:A,y:a,age:0};return e.push(s),s},reset(){e.length=0}}}var SP=', 'heart put');
rep('i===Ui&&(Ui=null,Ci.onEnemyDead());let A=Ul[i.tier]', 'i===Ui&&(Ui=null,Ci.onEnemyDead());i.__heart&&ce.mode==="run"&&ce.state==="playing"&&(i.__heart=!1,wo.put(i.x,i.y));let A=Ul[i.tier]', 'heart drop');
rep('function Nw(){__HIT.reset(),', 'function Nw(){qA.died?.(),__HIT.reset(),', 'death');
// shadow shaders of the furries are built during the load step on every screen size (it was skipped below 900 px and on touch: first-hit stutter)
rep('if (torch.castShadow) { torch.shadow.needsUpdate = true; O.renderer.render', '{ if (torch.castShadow) torch.shadow.needsUpdate = true; O.renderer.render', 'warm shadows');
rep('c.rig.visible=!0;c.shadow.visible=!0;a.push', 'c.rig.visible=!0;c.shadow.visible=!0;c.body.frustumCulled=!1;a.push', 'warm in view');
RELEASE || rep('__wlEvent(m),i1(m)', '__wlEvent(m),__PGDBG.event(m),i1(m)', 'debug events');

// 5) event handling: formation layout, wave label, no clear bonus for intro/rest, no camp spawns in the new system
rep('else if(i.type==="spawn")for(let t of zA.spawn(i.tier,ot,{camp:JA.active?Ue.camp.spawn:null}))KA(t);',
    'else if(i.type==="formation")zA.reform(i.shape,i.total,ot,i.flip);else if(i.type==="spawn")for(let t of zA.spawn(i.tier,ot,{camp:JA.active&&!globalThis.__PGon?Ue.camp.spawn:null}))t.__heart=i.drop==="health",KA(t);', 'i1 events');
rep('BA.banner(i.night?"Night "+i.n/5:"Wave "+i.n,Jl)', 'BA.banner(i.label||(i.night?"Night "+i.n/5:"Wave "+i.n),Jl)', 'banner');
rep('let t=jA.waveBonus*i.n;Ii.state.points+=t;let e="+"+t+" bonus";',
    'let t=i.bonus===!1?0:jA.waveBonus*i.n;Ii.state.points+=t;let e=t?"+"+t+" bonus":"";', 'bonus');

// 6) spawner: a box formation, and reform() so a wave can lay out several groups (line from each side, circle then line)
rep('let b={zones:d,scatter:u,ring:w,line:C,cluster:m,gates:x};',
    'function BX(G,U){let t=(r.idx+.5)/Math.max(1,r.total),hw=(a.ring.min+a.ring.max)/2*.85;for(let y=0;y<a.tries;y++){let q=((t+r.a0/o+(y?f(-.04,.04)*Math.min(3,y):0))%1+1)%1,k=Math.floor(q*4),z=q*4-k,sc=y>8?f(.8,1.2):1,px=(k===0?-hw+2*hw*z:k===1?hw:k===2?hw-2*hw*z:-hw)*sc,py=(k===0?-hw:k===1?-hw+2*hw*z:k===2?hw:hw-2*hw*z)*sc,X=U.x+px,Y=U.y+py;if(h(G,X,Y,U)&&g(G,X,Y))return{x:X,y:Y}}return null}let b={zones:d,scatter:u,ring:w,line:C,cluster:m,gates:x,box:BX};',
    'spawner box');
rep(',hot(G,U,F=1.65){',
    ',reform(G,U,F,J){let y=b[G]?G:"zones";c().length||(r.pattern=y),r.total=Math.max(1,U),r.idx=0,r.centre=null,r.placed.length=0,r.a0=e()*o,J&&(r.edge=(r.edge+2)%4),r.lineT=r.edge<2?f(s.minX+8,s.maxX-8):f(s.minY+5,s.maxY-5);return r.pattern},hot(G,U,F=1.65){', 'spawner reform');

// 7) the wave list is the only source of difficulty: no per-wave lunge chance, no minis shed by walkers, no anti-camp minis
rep('j=G!=="big"&&e()<Ju(r.n)', 'j=G!=="big"&&!globalThis.__PGon&&e()<Ju(r.n)', 'lunge');
rep('this.tier!=="mid"||(globalThis.__waveLog', 'this.tier!=="mid"||globalThis.__PGon||(globalThis.__waveLog', 'walker shed');
rep('m.hot&&(globalThis.__waveLog?.at(-1)?.n??0)>3)for(let D of zA.hot(', 'm.hot&&!globalThis.__PGon&&(globalThis.__waveLog?.at(-1)?.n??0)>3)for(let D of zA.hot(', 'hot minis');

// 8) health bar: no heart+number badge (#hpNum). The game's own hp text code ignores a missing element.
{ const re = /<b id="hpNum"><svg[^>]*><path[^>]*\/><\/svg><span>\d+<\/span><\/b>/g, n = (s.match(re) || []).length; if (n !== 1) throw new Error('hpNum badge: expected 1 match, found ' + n); s = s.replace(re, ''); }

// 9) default play camera: 34.5 units away (picked by the user from a screenshot; about 19x the 1.81-unit hero), 48 deg down, 40 deg FOV.
// The hero-select screen keeps its own framing and 34 deg FOV. Scroll / +- zoom and the Camera sliders still work from here.
const CAM = { dist: 34.5, tilt: 48, fov: 40, menuFov: 34 };
rep('min:9,max:56,step:.5,def:24}', 'min:9,max:56,step:.5,def:' + CAM.dist + '}', 'cam dist');
rep('min:35,max:80,step:1,def:58}', 'min:35,max:80,step:1,def:' + CAM.tilt + '}', 'cam tilt');
rep('update(a,s,o){let f=i.camera;if(s==="compare"){', 'update(a,s,o){let f=i.camera,fv=s==="compare"?' + CAM.menuFov + ':' + CAM.fov + ';f.fov!==fv&&(f.fov=fv,f.updateProjectionMatrix());if(s==="compare"){', 'cam fov');
// zoom/tilt saved by older builds would hide the new default: drop them once, later changes are kept
rep('for(let i of pA)Ti[i.key]=i.def;try{', 'for(let i of pA)Ti[i.key]=i.def;try{if(localStorage.getItem("blobshooter.cam")!=="4"){let i=JSON.parse(localStorage.getItem(jh)||"{}");delete i["cam.dist"];delete i["cam.tilt"];localStorage.setItem(jh,JSON.stringify(i));localStorage.setItem("blobshooter.cam","4")}}catch{}try{', 'cam saved');

fs.writeFileSync(outp, s); console.log('ok', s.length);
