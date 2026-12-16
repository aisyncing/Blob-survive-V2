// Drops furries all over the meadow and waits until each reaches the hero (it must never hang on a tree or crate). Takes about a minute.
(function w(){ if(!window.__hero||!window.__x||!window.__PG) return setTimeout(w,250);
setTimeout(async()=>{ const H=__hero,X=__x,out={errs:window.__errs||[],fails:[],shots:{}},log=[];window.requestAnimationFrame=()=>0;
try{ let T=performance.now();H.stage.renderer.render=()=>{};document.querySelector("#focus").classList.add("off");
 H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip();H.director.step=()=>[];
 const w=H.arena.world,clr=(x,y)=>{let b=Math.min(48-Math.abs(x),32-Math.abs(y));for(const c of w.circles.concat(w.trees||[]))b=Math.min(b,Math.hypot(c.x-x,c.y-y)-c.r);for(const q of w.boxes)b=Math.min(b,Math.max(Math.abs(q.x-x)-q.hw,Math.abs(q.y-y)-q.hh));return b;};
 const near=(x,y)=>{let o=[];for(const [n,l] of [["circle",w.circles],["tree",w.trees||[]]])for(const c of l)if(Math.hypot(c.x-x,c.y-y)-c.r<1.6)o.push(n+"@"+c.x.toFixed(1)+","+c.y.toFixed(1)+" r"+c.r.toFixed(2));for(const q of w.boxes)if(Math.max(Math.abs(q.x-x)-q.hw,Math.abs(q.y-y)-q.hh)<1.6)o.push("box@"+q.x+","+q.y+(q.crate?" crate":""));return o.join("+")};
 const VA=__x.va;let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647;
 for(const tier of ["small","mid","big"]){let n=0,bad=[],slow=0;for(let h=0;h<14;h++){let hx,hy;do{hx=R()*84-42;hy=R()*52-26}while(clr(hx,hy)<.6);
  for(const c of H.critters.slice()){H.damageAs(c,"t");c.goneAt=0} for(let i=H.critters.length-1;i>=0;i--)if(H.critters[i].state!=="dead")H.damageAs(H.critters[i],"t");
  H.player.x=hx;H.player.y=hy;for(let k=0;k<60;k++){T+=1000/60;X.Am(T)}
  const cs=[];for(let i=0;i<12;i++){let x,y,q=0;do{x=R()*88-44;y=R()*56-28}while(!H.spawner.valid(tier,x,y,H.player)&&q++<300);if(q>=300)continue;const c=H.addCritter(new VA({tier,x,y,warn:0,rise:0}));c.__from=x.toFixed(1)+","+y.toFixed(1);cs.push(c);n++}
  for(let k=0;k<60*45;k++){T+=1000/60;H.health.state.hp=3;H.health.state.invulnT=9;H.player.x=hx;H.player.y=hy;H.player.v.x=H.player.v.y=0;X.Am(T);let left=0;for(const c of cs){if(c.state==="dead")continue;if(Math.hypot(c.x-hx,c.y-hy)<c.r+1.8)H.damageAs(c,"t");else left++}if(!left)break;}
  for(const c of cs)if(c.state!=="dead")bad.push(`hero ${hx.toFixed(1)},${hy.toFixed(1)} clr ${clr(hx,hy).toFixed(2)} from ${c.__from} at ${c.x.toFixed(1)},${c.y.toFixed(1)} near ${near(c.x,c.y)}`)}
  if(bad.length)out.fails.push(tier+" stuck: "+bad.length); log.push(tier+" "+bad.length+" of "+n+" never arrived in 45 s:\n   "+bad.slice(0,16).join("\n   "));}
}catch(e){out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join("\n"); const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
