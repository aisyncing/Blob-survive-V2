// In-game lake check: run_night.ps1 -Game <html> -Script check_lake.js -Size "1280,720". Runs the hero off the south bank, lets him float, walks him out; furries swim.
(function w(){ if(!window.__hero||!window.__x||!window.__LAKE) return setTimeout(w,250);
setTimeout(()=>{ const H=__hero,X=__x,L=__LAKE,out={errs:window.__errs||[],fails:[],shots:{}}; const log=[],fail=s=>out.fails.push(s);
try{ let T=performance.now(); const S=H.stage,R=S.renderer,r0=R.render.bind(R); R.render=()=>{};
 const keep=new Set(); const ev=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,bubbles:true}));
 const step=(n,f)=>{for(let k=0;k<n;k++){T+=1000/60;X.Am(T);f&&f(k);}}, shot=n=>{r0(S.scene,S.camera);out.shots[n]=R.domElement.toDataURL("image/png");}, hero=()=>H.heroes[H.state().selected].root.position;
 H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip(); H.tuning.set("cam.dist",window.__DIST||20); step(60);
 const P=H.player; P.x=33;P.y=-12.2;P.v.x=P.v.y=0; step(120); for(const c of H.critters){c.x=-30;c.y=20;} const pr=R.info.programs; r0(S.scene,S.camera); shot("lake_0_calm"); const p0=pr.length;
 H.health.state.hp=H.health.state.max; const god=()=>{H.health.state.hp=H.health.state.max;};
 ev("keydown","KeyW"); let top=0,air=-1,wet=-1; step(90,k=>{god();top=Math.max(top,P.__z||0); if(P.__air&&air<0){air=k} if(air>=0&&k===air+12)shot("lake_1_leap"); if(P.__wet&&wet<0)wet=k; if(wet>=0&&k===wet+9)shot("lake_2_splash"); if(wet>=0&&k===wet+24){shot("lake_3_rings");ev("keyup","KeyW");}});
 ev("keyup","KeyW"); log.push("leap at frame "+air+" top="+top.toFixed(2)+" wet at "+wet+" pos="+P.x.toFixed(1)+","+P.y.toFixed(1)+" programs +"+(pr.length-p0));
 if(air<0||wet<0)fail("no leap/splash"); step(120,god); log.push("float y="+hero().y.toFixed(2)+" splashes="+L.state.splashes); if(Math.abs(hero().y+.64)>.2)fail("not floating: "+hero().y); shot("lake_4_float");
 // furries follow him in
 for(const t of["mid","mid","mid","small","small","big","mid","mid"])for(const c of H.spawner.spawn(t,{x:33,y:-8},{})||[])H.addCritter(c); step(150,god); shot("lake_8_wake");const cs=H.critters.filter(c=>c.state!=="dead"); cs.slice(0,8).forEach((c,i)=>{c.x=28+i*1.7;c.y=-11.8;}); let wetN=0; step(150,()=>{god();wetN=Math.max(wetN,H.critters.filter(c=>c.__wet).length);}); shot("lake_5_furries"); log.push("live="+cs.length+" swimming furries="+wetN); if(cs.length&&!wetN)fail("no furry entered the water");
 for(const c of H.critters){c.x=-30;c.y=20;} L.splash(34,-19.5,1.5,1); step(10,god); shot("lake_6_boom");
 P.x=33;P.y=-20;P.v.x=P.v.y=0;step(20,god); const v0=P.v.x; ev("keydown","KeyS"); let mx=0; step(25,()=>{god();mx=Math.max(mx,Math.hypot(P.v.x,P.v.y));}); step(170,god); ev("keyup","KeyS"); log.push("swim speed="+mx.toFixed(2)+" of "+H.P.maxSpeed+"; out at y="+P.y.toFixed(1)+" height="+hero().y); if(hero().y!==0)fail("did not walk out"); if(mx>H.P.maxSpeed*.75)fail("not slowed in water");
 // spawns stay out of the water
 let bad=0,n=0; for(let k=0;k<200;k++)for(const c of H.spawner.spawn("mid",{x:34,y:-10},{})||[]){n++;if(L.inside(c.x,c.y))bad++;} log.push("spawns in water "+bad+"/"+n); if(bad)fail("spawned in water");
 P.x=33;P.y=-19;H.tuning.set("cam.dist",34.5);step(60,god);shot("lake_7_default_cam"); let t=performance.now(); for(let k=0;k<240;k++){L.step(1/120,P,[],true);if(k%2)L.frame();} log.push("cost ms/frame="+((performance.now()-t)/120).toFixed(3));
}catch(e){out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join(" ; "); const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
