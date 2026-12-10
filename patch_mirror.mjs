// Gun in the RIGHT hand, torch in the LEFT. The hero rig (skeleton, gun, hands) is mirrored left-right (rig.scale.x = -1);
// the body and face are a separate group and are NOT mirrored. __arms' side-dependent constants are flipped with M = -1.
// Usage: node patch_mirror.mjs <in.html> <out.html>   (chain: ... g14b -> patch_torch -> patch_mirror)
import fs from 'fs';
const [, , inp, outp] = process.argv;
if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
rep(' let A=hero.__arms;\n if(!A){A=hero.__arms={sides:', ' let A=hero.__arms;if(!A&&hero.rig&&!hero.__mir){hero.__mir=1;hero.rig.scale.x*=-1}let M=hero.__mir?-1:1;\n if(!A){A=hero.__arms={sides:', 'mirror rig');
rep('inner.position.add(D.clone().applyQuaternion(qt).applyQuaternion(qp))', '{let v=D.clone().applyQuaternion(qt).applyQuaternion(qp);M<0&&(v.x=-v.x);inner.position.add(v)}', 'gun offset');
rep('let belt=__aC.B,', 'let belt=__aC.B.clone().setX(__aC.B.x*M),', 'reload belt');
rep('d.sh?S.set(i===0?d.sh:-d.sh,.91,0):S.x+=i===0?.07:-.07;', 'd.sh?S.set((i===0?d.sh:-d.sh)*M,.91,0):S.x+=(i===0?.07:-.07)*M;', 'shoulders');
rep('el=new I(...E3[i]);i===0&&r>=0&&el.lerp(new I(...E3[2]),', 'el=new I(...E3[i]);el.x*=M;i===0&&r>=0&&el.lerp(new I(E3[2][0]*M,E3[2][1],E3[2][2]),', 'elbows');
rep('side.gl.scale.set(i===0?-1.4:1.4,1.4,1.4)', 'side.gl.scale.set((i===0?-1.4:1.4)*M,1.4,1.4)', 'gloves');
fs.writeFileSync(outp, s); console.log('ok', s.length);
