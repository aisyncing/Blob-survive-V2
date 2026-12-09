(function w(){ if(!window.__hero||!window.__x) return setTimeout(w,250);
setTimeout(()=>{ const H=window.__hero,X=window.__x,out={errs:window.__errs||[],fails:[],shots:{},log:[]};
try{ const S=H.stage; S.renderer.render=()=>{}; let T=performance.now();
H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip();
for(let i=0;i<30;i++){T+=16.7;X.Am(T)}
__NIGHT.go(1,0); for(let i=0;i<30;i++){T+=16.7;X.Am(T)}
const lights=[];S.scene.traverse(o=>{ if(o.isLight) lights.push([o.type,o.name||"",+o.intensity.toFixed(2),o.visible,o.parent===S.scene?"top":"nested", o.color.getHexString()]) });
out.log.push(JSON.stringify(lights));
const em={};S.scene.traverse(o=>{ if(o.isMesh&&o.material&&o.material.emissiveIntensity>0&&o.material.emissive&&o.material.emissive.getHex()>0){const k=o.material.type+":"+o.material.emissive.getHexString()+":"+o.material.emissiveIntensity;em[k]=(em[k]||0)+1}});
out.log.push(JSON.stringify(em));
out.log.push("exposure="+S.renderer.toneMappingExposure+" tm="+S.renderer.toneMapping);
}catch(e){out.ex=String(e.stack||e)}
out.ex=(out.ex||"")+" | "+out.log.join(" ; ");
const pre=document.createElement("pre");pre.id="probe";pre.textContent=JSON.stringify(out);document.body.appendChild(pre);},1500)})();
