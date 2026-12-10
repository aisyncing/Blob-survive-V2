// Hand-held torch (torch.js) wired into the game: prop on the belt by day, drawn and lit at dusk, doused and holstered at dawn.
// Usage: node patch_torch.mjs <in.html> <out.html>   (chain: g13a -> patch_night -> patch_perf -> patch_perf2 -> g14b -> patch_torch -> g15)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
const dir = path.dirname(fileURLToPath(import.meta.url));
const torch = fs.readFileSync(path.join(dir, 'torch.js'), 'utf8');
const tdata = fs.readFileSync(path.join(dir, 'torch_blender.json'), 'utf8'); // exported from Blender (torch_anim.blend)

// bundle names: yt Group, tt Mesh, Gt MeshBasicMaterial, lt toon material, De Cylinder, xn Cone, Se Sphere, ga Torus, I Vector3, tn Quaternion, It Color
rep('var BP=new Se(.22,12,8)', 'var __TORCH_DATA=' + tdata + ';window.__TORCH_DATA=__TORCH_DATA;\n' + torch + '\nvar BP=new Se(.22,12,8)', 'insert torch');
// build the prop at load, next to the night init (all meshes/materials exist before the first render and the warm-up)
rep('__NIGHT.init(e,__hemi,A,__NLOOK,',
    '__TORCH.init({Group:yt,Mesh:tt,Basic:Gt,toon:lt,Cone:xn,Sph:Se,Geo:Ge,F32:Ee,V3:I,Q:tn});__NIGHT.init(e,__hemi,A,__NLOOK,', 'init');
// the free-hand pose: runs after each hero's own armFx (same as wrapping every hero's d.armFx)
rep('d.armFx&&d.armFx(i,S,el,H,hq,hero);', 'd.armFx&&d.armFx(i,S,el,H,hq,hero);__TORCH.arm(i,S,el,H,hq,hero);', 'armFx');
// per-frame update, before the night light reads the anchor
rep('Nn.decay(e);__NIGHT.update(', 'Nn.decay(e);__TORCH.update(e,Ke[pn]);__NIGHT.update(', 'update');
// events: light 0.8 s into dusk, douse at dawn
rep('__NIGHT.go(1,3)', '(__NIGHT.go(1,3),__TORCH.light(2.1,.8))', 'dusk');
rep('__NIGHT.go(1,1)', '(__NIGHT.go(1,1),__TORCH.light(2.1,.3))', 'night wave');
rep('__NIGHT.go(0,2)', '(__NIGHT.go(0,2),__TORCH.douse(1.2))', 'dawn');
// reset wherever the night resets
rep('function Nw(){__NIGHT.reset(),', 'function Nw(){__NIGHT.reset(),__TORCH.reset(),', 'reset over');
rep('function _l(){__NIGHT.reset(),', 'function _l(){__NIGHT.reset(),__TORCH.reset(),', 'reset run');
rep('function _A(i){__NIGHT.reset(),', 'function _A(i){__NIGHT.reset(),__TORCH.reset(),', 'reset menu');
// the gun hand carries the gun up while it holds the lighter to the torch
rep('let D=d.gunD?d.gunD():new I;if(d.gunD){', 'let D=d.gunD?d.gunD().clone():new I;D.add(__TORCH.gunD());if(D.lengthSq()>1e-12){', 'gunD');
fs.writeFileSync(outp, s); console.log('ok', s.length);
