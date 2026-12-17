// Start screen: live night chase, title, menu, options panel. Usage: node patch_menu.mjs <in.html> <out.html>  (after patch_fixes)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url));
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
// the meadow's sunflower shape is made inside the level builder: keep a handle to it
rep('let __data=[];let __s=new On(__g,__m,rt.length)', 'globalThis.__SUNFLOWER=[__g,__m];let __data=[];let __s=new On(__g,__m,rt.length)', 'sunflower');
// serious faces (only while hero.__serious is set)
const firm = 'hero.__firm&&(hero.__firm.visible=!!hero.__serious&&!shout.visible)';
rep('angry=Math.max(fireK,reload>=0?.45:0);\n brows.forEach((b,i)=>{let s=i?1:-1;b.visible=!beast,b.rotation.z=s*(.34*', 'angry=Math.max(fireK,reload>=0?.45:0,hero.__serious?.95:0);\n brows.forEach((b,i)=>{let s=i?1:-1;b.visible=!beast,b.rotation.z=s*(.34*', 'gumdrop brows');
rep('grin.visible=!shout.visible;', `grin.visible=!shout.visible&&!hero.__serious;${firm};`, 'gumdrop mouth');
rep('angry=Math.max(fireK,reload>=0?.45:0);\n brows.forEach((b,i)=>{let s=i?1:-1;b.visible=!beast,b.rotation.z=s*(.36*', 'angry=Math.max(fireK,reload>=0?.45:0,hero.__serious?.95:0);\n brows.forEach((b,i)=>{let s=i?1:-1;b.visible=!beast,b.rotation.z=s*(.36*', 'sprout brows');
rep('smile.visible=!shout.visible,', `smile.visible=!shout.visible&&!hero.__serious,${firm},`, 'sprout mouth');
// the menu scene replaces the turntable
rep('var $r=fi.slice();', fs.readFileSync(path.join(dir, 'menu.js'), 'utf8') + `
window.__MENU=__MENU;__MENU.init({T:{Group:yt,Mesh:tt,Inst:On,Geo:Ge,F32:Ee,Box:je,Plane:dn,Circle:cn,Sphere:Se,Basic:Gt,toon:lt,Col:It,V3:I,M4:_t,Quat:tn,Tex:In,SRGB:qe,Rep:AA,piece:XD,kind:Ea,wind:pl,get sun(){return globalThis.__SUNFLOWER}},
scene:Mn.scene,camera:Mn.camera,renderer:Mn.renderer,lightFollow:(x,z)=>Mn.lightFollow(x,z),torch:()=>__NIGHT.torch,heroes:Ke,hero:()=>Ke[pn],selected:()=>pn,choose:i=>ho(i),get P(){return Ut},fx:se,
critter:o=>new va(o),view:(g,c)=>new Gl(g,c),style:t=>({...Sl(t,"bullet",{enabled:jl}),split:!1}),pics:Ke.map(h=>q0[h.key]),
night:()=>{__NIGHT.go(1,0);__TORCH.light(.01)},best:()=>ce.best,device:()=>ve.source==="controller"?"Controller":"",unlock:()=>rs(),busy:()=>Bs(),
sound:k=>{Qn(.06,.07,3200,500,.7);Pe(170,75,.05,.05);k&&Qn(.16,.06,900,160,.7,.03)},
start:m=>{rs();ce.mode=m;_A("play");NA.focus()},openPad:()=>Ct("#focus").classList.remove("off"),openTuning:()=>Ct("#panel").classList.remove("collapsed")});
var $r=fi.slice();`, 'menu');
rep('Zg.setVisible(i==="compare")', 'Zg.setVisible(!1),__MENU.show(i==="compare")', 'show');
rep('Ne==="compare"?Zg.update(A,oi,pn,Ut,YA):', 'Ne==="compare"?__MENU.update(A,e):', 'update');
rep('__HIT.camOn(Mn.camera),Mn.render()', '__HIT.camOn(Mn.camera),Ne==="compare"&&__MENU.cam(),Mn.render()', 'camera');
rep('let t=e0(i,{overlayUp:Bs()', 'if(Ne==="compare"&&!Bs()){__MENU.pad(i,ve.pad);return}let t=e0(i,{overlayUp:Bs()', 'controller');
// the game opens on the start screen; the controller window is behind Options now
rep('<div id="focus"><div class="setup panel">\n  <header class="band"><h1>Blob Shooter</h1>', '<div id="focus" class="off"><div class="setup panel">\n  <header class="band"><h1>Controller</h1>', 'controller window');
rep('<button id="bStart" class="primary big">Start game</button>', '<button id="bStart" class="primary big">Done</button>', 'done');
// cover the page until the start screen has drawn (the old v24 screen used to show while loading)
rep('<title>Blob Shooter</title>', '<title>Blob Shooter</title><style>html:not(.ready) body::after{content:"";position:fixed;inset:0;z-index:2147483647;background:#0b1015}</style>', 'boot cover');
fs.writeFileSync(outp, s); console.log('ok', s.length);
