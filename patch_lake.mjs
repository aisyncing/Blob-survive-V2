// The real lake: replaces the flat pond discs with lake.js + the Blender models. Usage: node patch_lake.mjs <in.html> <out.html>  (after patch_progress)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url)), rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
rep('function Mu(i,t=Du){', 'var __LAKE_DATA=' + rd('lake_blender.json') + ';\n' + rd('lake.js') + '\nwindow.__LAKE=__LAKE;\nfunction Mu(i,t=Du){', 'insert lake');
// visuals: hole in the ground, muddy paint around the wider shore, the lake instead of the two discs and the fixed pads
rep('lt("#ffffff",{map:st,emissive:new It("#5a5a5a"),emissiveMap:st})', '__LAKE.hole(lt("#ffffff",{map:st,emissive:new It("#5a5a5a"),emissiveMap:st}))', 'ground hole');
rep('"pond":{"x":82,"y":12.5,"rx":7,"ry":4.2}', '"pond":{"x":82,"y":12.5,"rx":7.9,"ry":4.8}', 'pond size');
const a0 = s.indexOf('{let rt=H.pond,kt=N(rt.x)'), a1 = s.indexOf('for(let rt of k("fence"))', a0); if (a0 < 0 || a1 < 0 || a1 - a0 > 1500) throw new Error('pond block not found');
s = s.slice(0, a0) + '__LAKE.init({Geo:Ge,F32:Ee,Mesh:tt,Inst:On,Sph:Se,M4:_t,Q:tn,V3:I,toon:lt,Double:ke},Y);' + s.slice(a1);
rep('new tt(new dn(400,400),lt("#27472a"))', 'new tt(new dn(400,400),__LAKE.hole(lt("#27472a")))', 'under-ground hole');
rep('D.visible=T!=="void";', 'D.visible=T!=="void";__LAKE.show(T==="meadow");', 'hole per stage');
// rules: the lake no longer blocks anyone (furries swim too), nothing spawns in it
rep('for(let a of i.walls)A.push({x:a.x,y:a.y,hw:a.hw,hh:a.hh,group:a.group});', 'for(let a of i.walls)i.meadowTrees&&a.kind==="water"||A.push({x:a.x,y:a.y,hw:a.hw,hh:a.hh,group:a.group});', 'water walkable');
rep('noSpawn:i.noSpawn||[]', 'noSpawn:(i.noSpawn||[]).concat(i.meadowTrees?__LAKE.noSpawn:[])', 'no spawns in water');
// movement
rep('xu(t,__g6lock()?__g6still:ve.move,Ut,i),', '__LAKE.swim(ot,Ut,()=>xu(t,__g6lock()?__g6still:ve.move,Ut,i)),', 'swim');
rep('ot.impact-=i,ot.vx=', 'ot.impact-=i,__LAKE.step(i,ot,ri,Je.stageName==="meadow"),ot.vx=', 'lake step');
rep('for(let C of ri){let m=C.step(i,w);', 'for(let C of ri){let __x=C.x,__y=C.y,m=C.step(i,w);__LAKE.slow(C,__x,__y);', 'furries slower');
// heights
rep('this.root.position.set(e.x,0,e.y)', 'this.root.position.set(e.x,this.__y||0,e.y)', 'hero y');
rep('this.root.position.set(t,0,e)', 'this.root.position.set(t,this.__y||0,e)', 'hero aim y');
rep('this.group.position.set(A.x,0,A.y),A.state', 'this.group.position.set(A.x,A.__z||0,A.y),A.state', 'furry y');
rep('let A=Math.max(n,1e-4);', 'let A=Math.max(n,1e-4);Ke.forEach((d,k)=>{d.__y=Ne==="play"&&k===pn&&ot.__z||0});Ne==="play"&&Je.stageName==="meadow"&&__LAKE.frame();', 'frame');
rep('function _l(){', 'function _l(){__LAKE.reset(ot),', 'run reset');
// shots that run out over the water and explosions disturb it
rep('o.traveled>=o.opts.range-1e-9){a?.(o);continue}', 'o.traveled>=o.opts.range-1e-9){__LAKE.poke(o.x,o.y);a?.(o);continue}', 'pellets');
rep('function e1(i){', 'function e1(i){__LAKE.splash(i.x,i.y,1.6,1.1,!0);', 'explosions');
rep('window.__hero={pickups:wo', '__LAKE.setSfx(p=>{Qn(.28+.3*p,.25+.45*p,2600,260,.6);Qn(.5*p+.1,.12+.2*p,5200,900,.5,.05);Pe(170,55,.16+.1*p,.15+.3*p)});window.__hero={pickups:wo', 'splash sound');
fs.writeFileSync(outp, s); console.log('ok', s.length);
