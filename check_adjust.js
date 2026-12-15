// In-game check of the hidden adjustment: strong play -> more walkers; one heart -> fewer + a heart carrier whose heart can be picked up; two deaths -> 0.90.
(function w(){ if(!window.__hero||!window.__x||!window.__PG) return setTimeout(w,250);
setTimeout(()=>{ const H=__hero,X=__x,out={errs:window.__errs||[],fails:[],shots:{}},log=[],fail=s=>out.fails.push(s);
try{ let T=performance.now(); const S=H.stage; S.renderer.render=()=>{}; localStorage.removeItem("blobshooter.deaths"); const D=H.director;
 const sp=H.spawner,s0=sp.spawn; let n={}; sp.spawn=function(t,p,o){const r=s0.call(this,t,p,o),k=D.state.wave;(n[k]||={mid:0,small:0,big:0})[t]++;return r;};
 const begin=()=>{H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip();n={};};
 const run=(hp,upto,f)=>{for(let k=0;k<60*200&&D.state.wave<upto;k++){T+=1000/60;X.Am(T);if(H.run.state!=="playing")break;if(hp)H.health.state.hp=hp;H.player.x=0;H.player.y=0;f&&f();for(const c of H.critters.slice()){if(["dead","warn","rise"].includes(c.state))continue;c.__a=(c.__a||0)+1;if(c.__a>40)H.damageAs(c,"test");}}};
 begin(); run(3,6); log.push("strong: adjust="+D.state.adjust+" "+JSON.stringify(n)); if(D.state.adjust!==1.3)fail("strong adjust "+D.state.adjust); if(n[2].mid!==15||n[3].mid!==12||n[3].small!==3||n[5].mid!==21||n[5].big!==2)fail("strong counts");
 begin(); if(D.state.adjust!==1)fail("new run starts at "+D.state.adjust);
 let hearts=0,seen=new Set(),carriers=new Set(); run(1,3,()=>{for(const c of H.critters)if(c.__heart)carriers.add(c);for(const p of H.pickups.list)if(!seen.has(p.id)){seen.add(p.id);hearts++;}});
 log.push("struggling: adjust="+D.state.adjust+" carriers="+carriers.size+" hearts dropped="+hearts+" "+JSON.stringify(n)); if(D.state.adjust!==.8)fail("struggling adjust "+D.state.adjust); if(carriers.size!==1||hearts!==1)fail("carrier/heart count");
 const p=H.pickups.list[0]; if(p){H.health.state.hp=1;H.player.x=p.x;H.player.y=p.y;H.player.v.x=H.player.v.y=0;for(const c of H.critters){c.x=40;c.y=28;}T+=1000/60;X.Am(T);log.push("picked up: hp="+H.health.state.hp);if(H.health.state.hp!==2)fail("heart not picked up");}
 const die=()=>{begin();run(3,2);H.endRun();}; die(); begin(); const a1=D.state.adjust; die(); begin(); const a2=D.state.adjust; log.push("after 1 death "+a1+", after 2 on the same wave "+a2); if(a1!==1||a2!==.9)fail("death rule");
 if(/adjust|difficult/i.test(document.querySelector("#hudTop").textContent))fail("visible to the player"); localStorage.removeItem("blobshooter.deaths");
}catch(e){out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join("\n"); window.requestAnimationFrame=()=>0; const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
