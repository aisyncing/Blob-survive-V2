// Softer furry hits, health crates, and the round cross pickup instead of the heart. Usage: node patch_health.mjs <in.html> <out.html>  (after patch_day)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url));
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
// 1) a hit costs part of a heart, by furry size (settings.hit_damage)
rep('!Qi.hit(1)', '!Qi.hit(__PG.config.settings.hit_damage[i.tier]??1)', 'hit damage');
rep('Qi.state.hp===1)', 'Qi.state.hp<=1)', 'low health edge');
// 2) health crates in the meadow
rep('var cl=Sh(xD)', fs.readFileSync(path.join(dir, 'health.js'), 'utf8') + '\nwindow.__HEAL=__HEAL;\nvar cl=Sh(xD)', 'insert');
rep('(vu.layout.meadowTrees=!0,', '(vu.layout.crates.push(...__HEAL.crates()),vu.layout.meadowTrees=!0,', 'crate spots');
rep('T.layout.crates.forEach(rt=>b(rt.x,rt.y,rt.s))', 'T.layout.crates.forEach(rt=>b(rt.x,rt.y,rt.s,rt.heal))', 'crate flag');
rep('function b(T,H,Y=1.2){', 'function b(T,H,Y=1.2,heal=!1){', 'crate builder');
rep('h.add(k),l.push({x:T,y:H,s:Y,mesh:k,', 'heal&&(__HEAL.init({Geo:Ge,F32:Ee,Mesh:tt,Cyl:De,Box:je,Color:It,toon:lt}),__HEAL.badge(k,Y)),h.add(k),l.push({x:T,y:H,s:Y,mesh:k,heal,', 'crate mesh');
rep('{x:Y.x,y:Y.y,s:Y.s,destroyed:!0}', '{x:Y.x,y:Y.y,s:Y.s,heal:Y.heal,destroyed:!0}', 'crate result');
rep('&&wo.drop(i.x,i.y)}', '&&(i.heal?wo.put(i.x,i.y):wo.drop(i.x,i.y))}', 'crate drop');
// crates come back every time the wave list starts over
rep('function i1(i){if(i.type==="wave")', 'function i1(i){if(i.type==="level_clear")Je.resetCrates(),_r[Je.stageName]?.rebuild();else if(i.type==="wave")', 'restock');
// 3) the pickup: medal instead of the heart, green glow, stays 40 s instead of 25
rep('l=new tt(SP,FP);l.scale.setScalar(.9),l.castShadow=!0;', 'l=__HEAL.medal();', 'medal');
rep('color:"#ff8a96"', 'color:"#5fe0a4"', 'ground ring');
rep('se.ring(m.x,m.y,1.8,"#ff6b7a",.4)', 'se.ring(m.x,m.y,1.8,"#5fe0a4",.4)', 'take ring');
rep('radius:1.1,life:25}', 'radius:1.3,life:40}', 'life');
rep('update(A,a,s=25){let o=new Set', 'update(A,a,s=40){let o=new Set', 'blink');
rep('r.m.position.y=.95+', 'r.m.position.y=1.15+', 'height');
fs.writeFileSync(outp, s); console.log('ok', s.length);
