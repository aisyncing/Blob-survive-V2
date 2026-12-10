// Player hurt reaction + first-hit hang fix. Usage: node patch_hit.mjs <in.html> <out.html>
// The hang: the invulnerability flicker hid the hero's root group, which holds a point light (Gumdrop's glow). Hiding it changes
// the scene's light count, so three.js recompiled every lit material (11 programs) on the first hit, and again on later toggles.
// The flicker is removed; damage now reads through hit.js (Blender recoil clip, emissive flash, pulse, ring, camera punch, hitstop).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const dir = path.dirname(fileURLToPath(import.meta.url));
const hit = fs.readFileSync(path.join(dir, 'hit.js'), 'utf8');
const hdata = fs.readFileSync(path.join(dir, 'hurt_blender.json'), 'utf8').trim(); // exported from Blender (hurt_anim.blend, scene HurtLab)
const rep = (a, b, what) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(what + ': anchor found ' + n + ' times'); s = s.replace(a, () => b); };
rep('var BP=new Se(.22,12,8)', 'var __HURT_DATA=' + hdata + ';\n' + hit + '\nvar BP=new Se(.22,12,8)', 'insert hit.js');
rep('__TORCH.init({', '__HIT.init({scene:e,Mesh:tt,Basic:Gt,Ring:Bn,Col:It,V3:I,Quat:tn});__TORCH.init({', 'init');
// 1) no more whole-body flicker (root visibility never changes during play)
rep('Ke[pn].root.visible=!a||!(Qi.invulnerable&&ce.state==="playing"&&Math.floor(oi*14)%2===0)', 'Ke[pn].root.visible=!0', 'flicker');
// 2) the hit itself: ~5-frame hitstop, lighter random shake (the directional punch carries the impact), recoil clip + flash + ring
rep('Nn.shake(.55),dA=Math.max(dA,.05),', 'Nn.shake(.38),dA=Math.max(dA,.085),__HIT.hit(t/n,e/n,ot.x,ot.y),se.sparks(ot.x,ot.y,t/n,e/n,"#ffffff",6),', 'hit');
// 3) layer the clip after the hero's own pose
rep('},Ut),jg.update({player:ot', '},Ut),__HIT.post(A,e,Ke[pn],Qi.state.invulnT),jg.update({player:ot', 'post');
// 4) camera punch only around the render (never fed back into the camera rig)
rep('aimMag:ve.aim.mag}),Mn.render()', 'aimMag:ve.aim.mag}),__HIT.camOn(Mn.camera),Mn.render(),__HIT.camOff(Mn.camera)', 'cam');
// 5) clear on run start / game over / menu
rep('function Nw(){__NIGHT.reset(),', 'function Nw(){__HIT.reset(),__NIGHT.reset(),', 'reset over');
rep('function _l(){__NIGHT.reset(),', 'function _l(){__HIT.reset(),__NIGHT.reset(),', 'reset run');
rep('function _A(i){__NIGHT.reset(),', 'function _A(i){__HIT.reset(),__NIGHT.reset(),', 'reset menu');
fs.writeFileSync(outp, s); console.log('ok', s.length);
