// Bug fixes from the v38 review. Usage: node patch_fixes.mjs <in.html> <out.html>  (after patch_pause; PG_RELEASE=1 = no fps box)
import fs from 'fs';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
// furries collide with world.ev (trees included) but their route planner only knew world: they walked into trees and stayed there
rep('Yu(Je.world)', 'Yu(Je.world.ev||Je.world)', 'route around trees');
// breaking a crate re-measured every map cell against every tree and rock (a visible hitch). Those never move: measure them once, then only crates and walls.
// rb = a tree's real radius (r shrinks to nothing while the hero hides under it)
rep('c=new Float32Array(s),l={},p=()=>{for(let Q=0;Q<s;Q++){let E=o(Q),x=f(Q),b=Math.min(E-n.minX,n.maxX-E,x-n.minY,n.maxY-x);for(let S of i.circles)b=Math.min(b,Math.hypot(E-S.x,x-S.y)-S.r);for(let S of i.boxes){let G=Math.max(S.x-S.hw,Math.min(S.x+S.hw,E)),U=Math.max(S.y-S.hh,Math.min(S.y+S.hh,x));b=Math.min(b,Math.hypot(E-G,x-U)),G===E&&U===x&&(b=0)}c[Q]=Math.max(0,b)}',
  'c=new Float32Array(s),fixed=null,l={},p=()=>{if(!fixed){fixed=new Float32Array(s);for(let Q=0;Q<s;Q++){let E=o(Q),x=f(Q),b=Math.min(E-n.minX,n.maxX-E,x-n.minY,n.maxY-x);for(let S of i.circles){let G=E-S.x,U=x-S.y,F=b+(S.rb??S.r);F>0&&G*G+U*U<F*F&&(b=Math.sqrt(G*G+U*U)-(S.rb??S.r))}fixed[Q]=b}}for(let Q=0;Q<s;Q++){let b=fixed[Q];if(b<=0){c[Q]=0;continue}let E=o(Q),x=f(Q);for(let S of i.boxes){let G=Math.abs(E-S.x)-S.hw,U=Math.abs(x-S.y)-S.hh;if(G>=b||U>=b)continue;if(G<=0&&U<=0){b=0;break}G<0&&(G=0);U<0&&(U=0);let F=G*G+U*U;F<b*b&&(b=Math.sqrt(F))}c[Q]=b}', 'map measure');
rep('b.circles=i.circles.map(S=>({x:S.x,y:S.y,r:S.r+x}))', 'b.circles=i.circles.map(S=>({x:S.x,y:S.y,r:(S.rb??S.r)+x}))', 'tree radius');
// 1 2 3 pick a hero and C starts the game in the hero menu only; during a run leaving goes through the pause menu
rep('i.code==="Digit1"?ho(0):i.code==="Digit2"?ho(1):i.code==="Digit3"?ho(2):i.code==="KeyC"?_A(Ne==="compare"?"play":"compare"):', '/^Digit[123]$/.test(i.code)?Ne==="compare"&&ho(+i.code[5]-1):i.code==="KeyC"?Ne==="compare"&&_A("play"):', 'menu keys');
rep('i.includes("confirm")&&a.push({type:"play"})):i.includes("back")&&a.push({type:"compare"}),a}', 'i.includes("confirm")&&a.push({type:"play"})):0,a}', 'circle in a run');
// the mini-boss / boss wave ends with that enemy, whatever else of its size is still alive (see __PG.tiers)
rep('t.__heart=i.drop==="health",KA(t)', 't.__heart=i.drop==="health",t.__key=!!i.key,KA(t)', 'key enemy');
// a big furry splits a moment after it dies: not into the next run
rep('n.split)setTimeout(()=>{if(ce.state==="playing"&&Ne==="play")for(let s of i.splits())KA(s)},', 'n.split)setTimeout((run=>()=>{if(ce.runId===run&&ce.state==="playing"&&Ne==="play")for(let s of i.splits())KA(s)})(ce.runId),', 'split run id');
rep('function _l(){', 'function _l(){ce.runId=(ce.runId||0)+1;', 'run id');
// clover glow and airdrop crates were removed from the scene but their shapes stayed in graphics memory
rep('(e.remove(B.g),B.glow.material.dispose(),A.delete(u))', '(e.remove(B.g),B.glow.geometry.dispose(),B.glow.material.dispose(),A.delete(u))', 'clover gone');
rep('clear(){for(let[,f]of A)e.remove(f.g);A.clear()}', 'clear(){for(let[,f]of A)e.remove(f.g),f.glow.geometry.dispose(),f.glow.material.dispose();A.clear()}', 'clovers cleared');
rep('function iw(i,t=null){', 'function __crateFree(r){for(let o of[r.crate,r.chute,r.marker,r.disc,r.beam])o.traverse(q=>q.geometry&&q.geometry.dispose());for(let o of[r.marker,r.disc,r.beam])o.material.dispose()}function iw(i,t=null){', 'crate free');
rep('o.has(f)||(e.remove(r.g),n.delete(f))},clear(){for(let[,a]of n)e.remove(a.g);n.clear()}', 'o.has(f)||(e.remove(r.g),__crateFree(r),n.delete(f))},clear(){for(let[,a]of n)e.remove(a.g),__crateFree(a);n.clear()}', 'crates gone');
// the torch animation baked into v24 is replaced by the current Blender export (torch_blender.json: straight wrist, upright torch)
{ const a = s.indexOf('var __TORCH_DATA='), end = ';window.__TORCH_DATA=__TORCH_DATA;', b = s.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error('torch data: not found');
  s = s.slice(0, a) + 'var __TORCH_DATA=' + fs.readFileSync(new URL('./torch_blender.json', import.meta.url), 'utf8').trim() + s.slice(b); }
if (process.env.PG_RELEASE === '1') rep('__PERF.init(t,e);', '', 'fps box');
fs.writeFileSync(outp, s); console.log('ok', s.length);
