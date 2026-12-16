// The Spoiled: mint, scoop and cake replace the old enemies. Usage: node enemies/patch_enemies.mjs <in.html> <out.html>  (after patch_menu)
// ENEMY_VIEW=1 also adds the viewer page that opens first (look at them, shoot them, add groups); the game itself is built without it.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
let s = fs.readFileSync(inp, 'utf8');
const view = process.env.ENEMY_VIEW === '1', data = JSON.parse(rd('set1.json')); if (!view) for (const t of ['small', 'mid', 'big']) delete data[t].full; // full detail is only for the close-up page
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
// shapes: the old builder is replaced, the seven bones and all animations stay
const a = s.indexOf('function H0(i,t="high"){'), z = s.indexOf('function Z0(i){', a); if (a < 0 || z < 0 || z - a > 9000) throw new Error('builder not found');
s = s.slice(0, a) + `var __ENEMY_VIEW=${view},__ENEMY_DATA=[${JSON.stringify(data)}];\n` + rd('enemies.js') + rd('spoiled.js') + '\nfunction H0(i,t="high"){return __ENEMY.geo(i,t==="low"?"low":"hi",{Geo:Ge,Attr:Ze,V3:I})}\n' + s.slice(z);
rep('this.mat=lt("#ffffff",{vertexColors:!0,emissive:"#ffffff",emissiveIntensity:0}),this.rig=new yt', 'this.mat=__ENEMY.mat(lt("#ffffff",{vertexColors:!0,emissive:"#ffffff",emissiveIntensity:0})),this.rig=new yt', 'material');
rep('this.matB=this.mat.clone(),', 'this.matB=__ENEMY.mat(this.mat.clone()),', 'half material');
rep('__MENU.update(A,e):', '__MENU.update(A,e):__ENEMY.on?__ENEMY.update(A):', 'update');
rep('Ne==="compare"&&__MENU.cam(),Mn.render()', 'Ne==="compare"&&__MENU.cam(),__ENEMY.cam(),__ENEMY.tags(),Mn.render()', 'camera');
// physics hooks: bones, pose, hits, deaths, clean-up
const z0 = s.indexOf('function Z0(i){'), z1 = s.indexOf('function AP(){', z0), zt = s.slice(z0, z1), cutAt = zt.lastIndexOf(',t}'); if (z0 < 0 || z1 < 0 || cutAt < 0) throw new Error('bones not found');
s = s.slice(0, z0) + zt.slice(0, cutAt) + ',__ENEMY.extra(i,t)}' + zt.slice(cutAt + 3) + s.slice(z1);
rep('this.prevState==="windup"&&A.state==="recover"&&(this.sqv', '__SPOILED.pose(this,t,g,h,A,m,u);this.prevState==="windup"&&A.state==="recover"&&(this.sqv', 'pose');
rep('hit(t,e,n){let A=Math.min(1,n/12)*.9+.1;this.tilt.vx+=e*6*A', 'hit(t,e,n){__SPOILED.hit(this,t,e,n);let A=Math.min(1,n/12)*.9+.1;this.tilt.vx+=e*6*A', 'hit');
rep('kill(t=0,e=0,n=lo){', 'kill(t=0,e=0,n=lo){__SPOILED.kill(this,t,e,n);', 'kill');
rep('#t(t,e){let n=this.style;this.dying+=t', '#t(t,e){if(__SPOILED.dying(this,t,e))return;let n=this.style;this.dying+=t', 'dying');
rep('dispose(){this.scene.remove(this.group),this.halfB', 'dispose(){__SPOILED.gone(this),this.scene.remove(this.group),this.halfB', 'dispose');
rep('return{...lo,...(F0[t]||F0.bullet)(A)}', 'return __SPOILED.style(i,t,{...lo,...(F0[t]||F0.bullet)(A)})', 'death style');
rep('new cn(.5,28),new Gt({color:"#cdbb98",side:ke})', 'new cn(.5,28),new Gt({color:"#2b1a20",side:ke})', 'cut sponge');
rep('new cn(.34,24),new Gt({color:"#efe4cc",side:ke})', 'new cn(.34,24),new Gt({color:"#a3121f",side:ke})', 'cut jam');
rep('V(.06,.11),"#e8c85a",{g:9', 'V(.06,.11),e.kind==="critter"?Ul[e.tier].tuft:"#e8c85a",{g:9', 'hit bits');
rep('se.update(n),Ra.update(', '__SPOILED.tick(A),se.update(n),Ra.update(', 'tick');
rep('function Jw(){Ui=null;', 'function Jw(){__SPOILED.clear();Ui=null;', 'clear');
rep('window.__hero={pickups:wo', `window.__ENEMY=__ENEMY;window.__SPOILED=__SPOILED;const __spoiledH={T:{Geo:Ge,F32:Ee,Sphere:Se,Inst:On,Mesh:tt,Col:It,V3:I,Quat:tn,M4:_t,Tex:In,Sprite:Ys,SpriteMat:Na,Point:jn,toon:lt,Clip:ii},view:(g,c)=>new Gl(g,c),critter:o=>new va(o),data:__ENEMY_DATA[0],partGeo:S=>__ENEMY.partGeo(S),mat:m=>__ENEMY.mat(m),scene:Mn.scene,game:Je.group,fx:se,walk:Fl,night:()=>__NIGHT.t,exposure:()=>Ne==="compare"?.95:__ENEMY.on&&__ENEMY.night?.52:Math.max(.15,Mn.renderer.toneMappingExposure),boxes:p=>p===Je.group?Je.world.boxes:[],lake:(p,x,z)=>p===Je.group&&Je.stageName==="meadow"&&__LAKE.inside(x,z),dist:(x,z)=>{let p=Ne==="compare"||__ENEMY.on?Mn.camera.position:{x:ot.x,z:ot.y};return Math.hypot(x-p.x,z-p.z)},wet:k=>{Qn(k?.22:.07,k?.4:.12,k?1500:2300,k?180:500,1.6,0);k&&Qn(.1,.2,700,120,2,.07)}};__ENEMY.init({night:()=>__NIGHT.t,fx:se,style:t=>Sl(t,"bullet",{enabled:jl}),sound:()=>Oe.mg(),T:{Group:yt,V3:I},Tg:{Geo:Ge,Attr:Ze,V3:I},scene:Mn.scene,camera:Mn.camera,renderer:Mn.renderer,player:ot,colors:Ul,unlock:()=>rs(),
critter:o=>new va(o),view:(g,c)=>new Gl(g,c),add:c=>KA(c),
start:()=>{ce.mode="run";_A("play");Ci.cancel();Jw();ce.state="idle";BA.hideOver()},freeze:(x,y,q)=>{ce.state="idle";ot.x=x;ot.y=y;ot.v.x=ot.v.y=0;ot.speed=0;ot.hasAim=!0;ot.aimX=Math.sin(q);ot.aimY=Math.cos(q);Ke[pn].legYaw=.36;Ke[pn].update(1/60,{x,y,vx:0,vy:0,speed:0,aimYaw:q,reload:-1},Ut);Mn.lightFollow(x+4,y)},
hero:()=>Ke[pn],blast:(x,y,q)=>{Je.blastCrates(x,y,q)},day:x=>{__DAY.scrub(x)},torch:on=>{__TORCH.reset();on&&__TORCH.light(.01)},fight:()=>{__DAY.reset();__NIGHT.reset();__TORCH.reset();ce.mode="run";_A("play");Ci.skip();NA.focus()}});__SPOILED.init(__spoiledH);
window.__hero={pickups:wo`, 'init');
fs.writeFileSync(outp, s); console.log('ok', s.length);
