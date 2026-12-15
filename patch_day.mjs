// Four times of day. Usage: node patch_day.mjs <in.html> <out.html>  (after patch_progress, which inlines the config; any order with patch_lake)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , inp, outp] = process.argv; if (!inp || !outp || inp === outp) throw new Error('usage: in.html out.html (different files)');
const dir = path.dirname(fileURLToPath(import.meta.url)); let s = fs.readFileSync(inp, 'utf8');
const rep = (a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${tag}: expected 1 match, found ${n}`); s = s.replace(a, () => b); };
rep('window.__PG=__PG;', 'window.__PG=__PG;\n' + fs.readFileSync(path.join(dir, 'day.js'), 'utf8') + 'window.__DAY=__DAY;\n', 'insert');
// the glue: wave events drive the phase (the old every-5th-wave rule stays for the old director)
const a0 = s.indexOf('function __nightEvt(e){'); rep('function __nightEvt(e){if(Ci.active||ce.mode!=="run")return;', 'function __nightEvt(e){if(Ci.active||ce.mode!=="run")return;if(globalThis.__PGon&&__PG_CONFIG.day.enabled){__DAY.event(e);return}', 'events');
// night.js: daytime values come from __DAY when a phase is active
rep('    const t = N.t;\n    N.lampMul', '    const t = N.t; __DAY.update(dt); const dy = __DAY.get(), ks = dy && [dy.skyI / .8, dy.sunI / 2.8, dy.rim, dy.fill, dy.spot];\n    N.sunAt = N.sunAt || [-16, 34, 14]; for (let i = 0; i < 3; i++) N.sunAt[i] = lerp(dy ? dy.at[i] : [-16, 34, 14][i], [-16, 34, 14][i], t);\n    if (N.ground) { N.ground0 = N.ground0 || N.ground.emissive.clone(); N.ground.emissive.copy(N.ground0); if (dy) N.ground.emissive.multiply(c1.setRGB(1, 1, 1).lerp(dy.tint, 1 - t)); }\n    N.lampMul', 'night head');
rep('O.renderer.toneMappingExposure = lerp(1, look.exposure ?? 1, t);', 'O.renderer.toneMappingExposure = lerp(dy ? dy.exposure : 1, look.exposure ?? 1, t);', 'exposure');
rep('l.intensity = u.dayI * lerp(1, K, t);', 'l.intensity = u.dayI * lerp(ks && ks[i] !== undefined ? ks[i] : 1, K, t);', 'intensity');
rep('l.color.copy(u.dayCol).lerp(c0.set(look.hemiSky), t); l.groundColor.copy(u.dayGround)', 'l.color.copy(dy ? dy.sky : u.dayCol).lerp(c0.set(look.hemiSky), t); l.groundColor.copy(dy ? dy.ground : u.dayGround)', 'hemi');
rep('else if (i === 1) l.color.copy(u.dayCol)', 'else if (i === 1) l.color.copy(dy ? dy.sun : u.dayCol)', 'sun');
rep('scene.background.copy(dayBg)', 'scene.background.copy(dy && !voidTheme ? dy.bg : dayBg)', 'bg'); rep('scene.fog.color.copy(dayFog)', 'scene.fog.color.copy(dy && !voidTheme ? dy.fog : dayFog)', 'fog');
rep('    // torch\n    if (!N.manualK)', '    if (scene.fog) { scene.fog.near = lerp(dy && !voidTheme ? dy.near : 34, 34, t); scene.fog.far = lerp(dy && !voidTheme ? dy.far : 86, 86, t); }\n    // torch\n    if (!N.manualK)', 'mist');
rep('A.position.set(o-16,34,f+14)', 'A.position.set(o+(__NIGHT.sunAt?__NIGHT.sunAt[0]:-16),__NIGHT.sunAt?__NIGHT.sunAt[1]:34,f+(__NIGHT.sunAt?__NIGHT.sunAt[2]:14))', 'sun direction');
rep('__NIGHT.init(e,__hemi,A,__NLOOK,', '__DAY.init(__NIGHT,{Col:It,torch:__TORCH});__NIGHT.init(e,__hemi,A,__NLOOK,', 'init');
rep('at.rotation.x=-Math.PI/2,at.position.y=.01,at.receiveShadow=!0,Y.add(at);let wt=lt("#6a4a2c")', 'at.rotation.x=-Math.PI/2,at.position.y=.01,at.receiveShadow=!0,Y.add(at),__NIGHT.ground=at.material;let wt=lt("#6a4a2c")', 'ground glow');
// runs start in the morning; game over keeps the light it ended in; menus go back to the studio light
rep('__HIT.reset(),__NIGHT.reset(),__TORCH.reset(),__NIGHT.rearm(24),', '__HIT.reset(),__NIGHT.reset(),__TORCH.reset(),ce.mode==="run"&&globalThis.__PGon&&__PG_CONFIG.day.enabled?__DAY.start():__DAY.reset(),__NIGHT.rearm(24),', 'run');
rep('function Nw(){qA.died?.(),__HIT.reset(),__NIGHT.reset(),__TORCH.reset(),', 'function Nw(){qA.died?.(),__HIT.reset(),__DAY.state.phase||(__NIGHT.reset(),__TORCH.reset()),', 'over');
rep('function _A(i){__HIT.reset(),__NIGHT.reset(),', 'function _A(i){__HIT.reset(),__DAY.reset(),__NIGHT.reset(),', 'menu');
rep('${__WD.isNight(y)?" \\xB7 NIGHT":""}', '${globalThis.__PGon?(__PG_CONFIG.day.enabled&&__DAY.phaseOf(y)==="night"?" \\xB7 NIGHT":""):__WD.isNight(y)?" \\xB7 NIGHT":""}', 'hud');
fs.writeFileSync(outp, s); console.log('ok', s.length);
