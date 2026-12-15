// In-game check: damage per furry size, crate spots free, crates always drop the medal, pickup heals, restock. Screenshots day + night.
(function w(){ if(!window.__hero||!window.__x||!window.__PG) return setTimeout(w,250);
setTimeout(()=>{ const H=__hero,X=__x,out={errs:window.__errs||[],fails:[],shots:{}},log=[],fail=s=>out.fails.push(s);
try{ let T=performance.now(); const S=H.stage,R=S.renderer,real=R.render.bind(R); R.render=()=>{};
 H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip();
 const hp=H.health.state,P=H.player,step=n=>{for(let k=0;k<n;k++){T+=1000/60;X.Am(T);}};
 const shot=n=>{R.render=real;step(1);out.shots[n]=R.domElement.toDataURL("image/png");R.render=()=>{};};
 step(60*12);
 const dmg={}; for(const t of ["small","mid","big"]){ const c=H.critters.find(c=>c.state==="chase"); if(!c){fail("no critter");break;}
  for(const o of H.critters)if(o!==c){o.x=40;o.y=28;} hp.hp=3;hp.invulnT=0;const t0=c.tier;c.tier=t;c.x=P.x+1;c.y=P.y;let n=0;while(hp.hp===3&&n++<240){step(1);} dmg[t]=3-hp.hp;c.tier=t0;c.x=40;c.y=28; }
 log.push("damage "+JSON.stringify(dmg)); if(dmg.small!==.25||dmg.mid!==.375||dmg.big!==1)fail("damage");
 // keep the furries away and the hero alive from here on
 const quiet=()=>{for(const c of H.critters.slice())if(c.state!=="dead"){c.x=-44;c.y=28;c.alive=false;c.state="dead";c.goneAt=0;} hp.hp=3;hp.invulnT=9;};
 const A=H.arena,wd=A.world,spots=__HEAL.spots; log.push("crates in meadow "+wd.boxes.filter(b=>b.crate).length);
 for(const [x,y] of spots){ for(const c of wd.circles.concat(wd.trees||[])){const d=Math.hypot(c.x-x,c.y-y)-(c.r||0);if(d<.9)fail("crate "+x+","+y+" touches a round obstacle, gap "+d.toFixed(2));}
  for(const b of wd.boxes)if(!(b.x===x&&b.y===y)){const dx=Math.abs(b.x-x)-b.hw-.6,dy=Math.abs(b.y-y)-b.hh-.6;if(dx<.4&&dy<.4)fail("crate "+x+","+y+" touches a box");} }
 const tp=(x,y)=>{P.x=x;P.y=y;P.v.x=P.v.y=P.kb.x=P.kb.y=0;};
 const still=()=>{quiet();H.snap.move&&(H.snap.move.x=H.snap.move.y=H.snap.move.mag=0);};
 still();tp(-9.5,-5.5);step(90);still();shot("crates");
 let dropped=0; for(const [x,y] of spots){ const box=wd.boxes.find(b=>b.crate&&b.x===x&&b.y===y); if(!box){fail("no crate at "+x+","+y);continue;}
  H.pickups.reset(); let k=0; while(wd.boxes.includes(box)&&k++<60){still();tp(x,y+3.2);P.aimX=0;P.aimY=-1;H.gun.reset();H.shoot(0);step(5);} 
  if(H.pickups.list.some(p=>Math.hypot(p.x-x,p.y-y)<.1))dropped++; else fail("no pickup from "+x+","+y+" shots "+k); }
 log.push("crates broken with bullets, pickups dropped "+dropped+"/"+spots.length);
 const p=H.pickups.list[0]; still();tp(p.x,p.y);step(2);if(!H.pickups.list.length)fail("taken at full health");
 hp.hp=1.25;step(2);log.push("heal 1.25 -> "+hp.hp);if(hp.hp!==2.25||H.pickups.list.length)fail("heal");
 H.pickups.reset();tp(0,0);H.pickups.put(2.5,0);H.pickups.put(-2.5,1);H.pickups.put(0,3);still();step(40);still();shot("medal_a");step(25);still();shot("medal_b");
 H.tuning.set&&H.tuning.set("cam.dist",13);step(60);still();shot("medal_close");tp(-31.5,20);step(90);still();shot("old_crates");
 const left=wd.boxes.filter(b=>b.crate).length; H.director.state.idx=9; for(let k=0;k<4000&&H.director.state.level<2;k++){quiet();step(1);if(H.director.state.cur&&H.director.state.cur.def.kind==="boss"){H.director.state.cur.keySpawned=true;}}
 log.push("crates before restock "+left+", after the list restarts "+wd.boxes.filter(b=>b.crate).length+" level "+H.director.state.level); if(wd.boxes.filter(b=>b.crate).length!==18)fail("restock");
 H.pickups.reset();tp(20.5,9);__DAY.scrub?.(3);step(120);still();H.pickups.put(22.5,8);step(5);shot("night");
 const cr=A.group; 
}catch(e){out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join("\n"); window.requestAnimationFrame=()=>0; const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
