// Time-of-day check: plays the wave list with every furry killed quickly and samples the light on every wave. Shots of each phase.
(function w(){ if(!window.__hero||!window.__x||!window.__DAY) return setTimeout(w,250);
setTimeout(()=>{ const H=__hero,X=__x,Y=__DAY,out={errs:window.__errs||[],fails:[],shots:{}}; const log=[],fail=s=>out.fails.push(s);
try{ let T=performance.now(); const S=H.stage,R=S.renderer,r0=R.render.bind(R); R.render=()=>{}; const want=["morning","afternoon","evening","night"];
 const sig=()=>{const u=S.sun,h=S.scene.children.find(o=>o.isHemisphereLight),f=S.scene.fog.color;return [u.color.r,u.color.g,u.color.b,u.intensity/3,h.intensity,R.toneMappingExposure,(u.position.x-u.target.position.x)/40,(u.position.y)/40,f.r,f.g,f.b,S.scene.fog.near/60];};
 H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip(); let prev=null,jump=0,seen=[],last=-1,shot={},n0=-1,at="";
 const start=Y.state.phase; if(start!=="morning")fail("run starts in "+start);
 for(let k=0;k<60*420;k++){ T+=1000/60; X.Am(T); H.health.state.hp=H.health.state.max; H.player.x=window.__PX||0; H.player.y=window.__PY||0;
  for(const c of H.critters.slice()){ if(c.state==="dead"||c.state==="warn"||c.state==="rise")continue; if(c.__t0===undefined)c.__t0=k; else if(k-c.__t0>150)H.damageAs(c,"test"); }
  const q=sig(); if(prev&&k>30){const d=Math.max(...q.map((v,i)=>Math.abs(v-prev[i]))); if(d>jump){jump=d;at="wave "+H.director.state.wave+" f"+k;}} prev=q;
  const wv=H.director.state.wave; if(wv!==last){last=wv;if(wv>0)seen.push(wv+":"+Y.state.phase);if(wv>0&&Y.state.phase!==want[Math.floor((wv-1)/3)%4])fail("wave "+wv+" is "+Y.state.phase);}
  const ph=Y.state.phase,settled=Y.state.p>=1&&__NIGHT.t===__NIGHT.target; if(ph&&settled&&!shot[ph]&&k>120){shot[ph]=1;r0(S.scene,S.camera);if(n0<0){r0(S.scene,S.camera);n0=R.info.programs.length;}out.shots["day_"+ph]=R.domElement.toDataURL("image/png");log.push(ph+" settled in wave "+wv+" at "+(k/60|0)+"s");}
  if(!shot.mix&&ph==="evening"&&Y.state.p>.45&&Y.state.p<.6){shot.mix=1;r0(S.scene,S.camera);out.shots.day_mix=R.domElement.toDataURL("image/png");}
  if(wv>=14&&shot.night)break; }
 log.push(seen.join(" ")); log.push("largest change in one frame="+jump.toFixed(4)+" at "+at); if(jump>.03)fail("light jumps: "+jump); for(const p of want)if(!shot[p])fail("never settled: "+p); log.push("programs +"+(R.info.programs.length-n0));
 H.setMode("compare"); T+=17;X.Am(T); if(Y.state.phase)fail("menu keeps a phase");
}catch(e){out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join(" ; "); const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
