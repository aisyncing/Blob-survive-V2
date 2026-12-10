// Redesigned meadow arena (96x64) from level_meadow.json (made in Blender by make_level.py).
// Usage: node patch_level.mjs <in.html> <out.html>   (chain: ... -> patch_torch -> g28 -> patch_level -> g29)
// What it changes:
//  * the meadow stage grid + art lists + per-stage bounds (96x64), ground texture scale
//  * trees are 1.5-2x bigger (deterministic per-tile size), the PLAYER and BULLETS pass through trees, ENEMIES are kept out of
//    each canopy (unless the player is standing under that tree, so nobody can camp or hide), no enemy spawns under a canopy or in bushes
//  * tree canopy fades (dithered see-through hole) around the hero so he stays visible under trees
//  * water blocks walking but not bullets
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const dir = path.dirname(fileURLToPath(import.meta.url));
const L = JSON.parse(fs.readFileSync(path.join(dir, 'level_meadow.json'), 'utf8'));
if (L.meta.issues.length) throw new Error('level has rule issues: ' + L.meta.issues.join('; '));

// ---- 1. stage data: grid, art, bounds
const a0 = s.indexOf('bD=['), a1 = s.indexOf(',FD={minX:-45');
if (a0 < 0 || a1 < 0 || a1 < a0) throw new Error('level data anchors not found');
const art = L.art;
const newData = `bD=${JSON.stringify(L.grid)},LVB={minX:${-L.W / 2},maxX:${L.W / 2},minY:${-L.H / 2},maxY:${L.H / 2}},vu=Sh(bD,LVB),__ns=(vu.layout.meadowTrees=!0,vu.layout.noSpawn=${JSON.stringify(art.bushes)}.map(([x,y,n,r])=>({x:LVB.minX+x,y:LVB.minY+y,r:r+.9}))),SD=${JSON.stringify(art)}`;
s = s.slice(0, a0) + newData + s.slice(a1);
rep('theme:"meadow",art:SD}', 'theme:"meadow",art:SD,bounds:LVB}', 'meadow bounds');

// ---- 2. meadow visuals: new size, texture scale, bigger/jittered trees, canopy fade material
rep('{let T=t.meadow,H=T.art,Y=c,k=rt=>', '{let u=LVB.maxX-LVB.minX,B=LVB.maxY-LVB.minY,g=LVB;let T=t.meadow,H=T.art,Y=c,k=rt=>', 'meadow scope');
rep('X=32,st=si(1536,1024', 'X=16,st=si(1536,1024', 'ground px per tile');
rep('mn(ie,ya,T.layout.trees.map(([rt,kt])=>[rt,kt,V(1,1.35),V(0,6.28),Math.random()<.15?Qe:ie]))',
    'mn(ie,ya,T.layout.trees.map(([rt,kt])=>[rt+__TJ(rt,kt,0),kt+__TJ(rt,kt,1),__TS(rt,kt),V(0,6.28),Math.random()<.15?Qe:ie]))', 'tree instances');
rep('ya=pl(3.2,.11,.07)', 'ya=pl(3.2,.11,.07,!0)', 'tree material');
rep('function pl(i,t,e){let n=lt("#ffffff",{vertexColors:!0,emissive:new It("#142008")});return n.onBeforeCompile=A=>{A.uniforms.uWind=Tu,A.vertexShader=',
    'function pl(i,t,e,xr){let n=lt("#ffffff",{vertexColors:!0,emissive:new It("#142008")});return n.onBeforeCompile=A=>{A.uniforms.uWind=Tu,xr&&(A.uniforms.uHole=__HOLE,A.fragmentShader="uniform vec4 uHole;\\n"+A.fragmentShader.replace("void main() {","void main() {\\n    { float dd = distance(gl_FragCoord.xy, uHole.xy); if (dd < uHole.z && -vViewPosition.z < uHole.w - 0.8) { float kk = 1.0 - smoothstep(uHole.z * 0.4, uHole.z, dd); float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (th < kk * 0.94) discard; } }")),A.vertexShader=', 'pl xray');
rep('n.customProgramCacheKey=()=>`wind${i}-${t}-${e}`', 'n.customProgramCacheKey=()=>`wind${i}-${t}-${e}${xr?"x":""}`', 'pl cache key');
// shared helpers (module level, before the stage builder)
rep('function Mu(i,t=Du){',
    `var __HOLE={value:new Float32Array([-9999,-9999,0,0])},__XV=new I;
function __TS(x,y){let h=Math.sin(x*12.9898+y*78.233)*43758.5453;return 1.5+.5*(h-Math.floor(h))}
function __TJ(x,y,k){let h=Math.sin(x*39.3468+y*11.135+k*5.7)*24634.6345;return(h-Math.floor(h)-.5)*.5}
function __TREE(p,w){globalThis.__hp=p;let a=w.trees;if(!a)return;for(let i=0;i<a.length;i++){let c=a[i];c.r=Math.hypot(p.x-c.x,p.y-c.y)<c.rb+.15?.001:c.rb}}
function __XRAY(r,c){let p=globalThis.__hp;if(!p||!r.domElement)return;let w=r.domElement.width,h=r.domElement.height;c.updateMatrixWorld();__XV.set(p.x,1.1,p.y);let d=-__XV.clone().applyMatrix4(c.matrixWorldInverse).z;__XV.project(c);__HOLE.value[0]=(__XV.x*.5+.5)*w;__HOLE.value[1]=(__XV.y*.5+.5)*h;__HOLE.value[2]=h*.2;__HOLE.value[3]=d}
function Mu(i,t=Du){`, 'helpers');
rep('lightFollow:s,render:()=>t.render(e,n)', 'lightFollow:s,render:()=>{__XRAY(t,n);t.render(e,n)}', 'render hook');

// ---- 3. collision: trees leave the player/bullet world and become enemy-only canopy discs
rep('function Eu(i=ui,t=fs,e=[]){let n=[],A=[];', 'function Eu(i=ui,t=fs,e=[]){let n=[],A=[],tr=[];', 'Eu decl');
rep('for(let[a,s]of i.trees)n.push({x:a,y:s,r:TD});', 'for(let[a,s]of i.trees)i.meadowTrees?tr.push({x:a,y:s,r:__TS(a,s)*.6,rb:__TS(a,s)*.6}):n.push({x:a,y:s,r:TD});', 'tree colliders');
rep('{bounds:t,circles:n,boxes:A,pockets:e}}', '{bounds:t,circles:n,boxes:A,pockets:e,trees:tr,noSpawn:i.noSpawn||[],ev:{bounds:t,circles:n.concat(tr),boxes:A}}}', 'Eu return');
rep('hl(this,C,this.r,n)>.01', 'hl(this,C,this.r,n.ev||n)>.01', 'enemy collision uses canopy discs');
rep('let o=Ke[pn].radius,f=hl(ot,t,o,Je.world);', '__TREE(ot,Je.world);let o=Ke[pn].radius,f=hl(ot,t,o,Je.world);', 'player under tree');
// no spawns inside a canopy or a bush (both spawn validators)
rep('p=(G,U,F)=>{for(let J of i.circles)', 'p=(G,U,F)=>{for(let J of i.trees||[])if(Math.hypot(G-J.x,U-J.y)<J.rb+F)return!1;for(let J of i.noSpawn||[])if(Math.hypot(G-J.x,U-J.y)<J.r+F)return!1;for(let J of i.circles)', 'director spawn check');
rep('for(let p of f.circles)if(Math.hypot(r-p.x,c-p.y)<p.r+l)return!1;', 'for(let p of f.circles)if(Math.hypot(r-p.x,c-p.y)<p.r+l)return!1;for(let p of f.trees||[])if(Math.hypot(r-p.x,c-p.y)<p.rb+l)return!1;for(let p of f.noSpawn||[])if(Math.hypot(r-p.x,c-p.y)<p.r+l)return!1;', 'pickup spawn check');
// water blocks walking, not bullets
rep('for(let h of A.boxes){let g=Bl(i,t,e,n,h);g&&g.t<f', 'for(let h of A.boxes){if(h.kind==="water")continue;let g=Bl(i,t,e,n,h);g&&g.t<f', 'bullets cross water');

fs.writeFileSync(outp, s);
console.log('ok', s.length);
