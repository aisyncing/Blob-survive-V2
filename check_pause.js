// In-game check: ESC freezes everything, resume counts 3 2 1 (about 3 s) before play, settings, main menu, quit, keys never reach the game.
// Set window.__SHOT = "menu" | "settings" | "count" | "play" to stop in that state for a browser screenshot.
(function w(){ if(!window.__hero||!window.__x||!window.__PAUSE) return setTimeout(w,250);
setTimeout(()=>{ const H=__hero,X=__x,Z=__PAUSE,out={errs:window.__errs||[],fails:[],shots:{}},log=[],fail=s=>out.fails.push(s),ok=(c,s)=>{if(!c)fail(s)};
let R0,real0; try{ let T=performance.now(),closed=0; window.close=()=>{closed++}; const R=H.stage.renderer,real=R.render.bind(R); R0=R;real0=real; R.render=()=>{}; document.querySelector("#focus").classList.add("off");
 const step=n=>{for(let k=0;k<n;k++){T+=1000/60;X.Am(T);}},key=c=>document.querySelector("#c").dispatchEvent(new KeyboardEvent("keydown",{code:c,key:c==="Escape"?"Escape":c,bubbles:true,cancelable:true}));
 const pb=document.querySelector("#pauseBtn"),vis=()=>getComputedStyle(pb).display!=="none",click=a=>document.querySelector(`#pause.${Z.state} .p-${Z.state} [data-a=${a}]`).click();
 const snap=()=>JSON.stringify([H.run.time,H.director.state.t,H.director.state.cur&&H.director.state.cur.t,H.player.x,H.player.y,H.health.state,H.critters.map(c=>[c.x,c.y,c.state]),H.pickups.list.map(p=>p.age),__DAY.state.t]);
 key("Escape"); ok(Z.state==="","paused on the main menu"); ok(!vis(),"pause button on the main menu");
 H.setMode("play");H.choose(0);H.run.mode="run";H.startRun();H.tutorial.skip(); ok(vis(),"no pause button in a run");
 step(60*5);H.pickups.put(H.player.x+8,H.player.y); const a0=snap(); key("Escape"); ok(Z.state==="menu","esc did not pause"); ok(!vis(),"button still there while paused");
 log.push("order: "+[...document.querySelectorAll("#pause .p-menu button")].map(b=>b.textContent).join(" > "));
 step(600); ok(snap()===a0,"game moved while paused"); key("KeyC");key("Digit2");key("Minus"); ok(H.state().mode==="play"&&H.state().selected===0,"keys reached the game");
 click("settings"); ok(Z.state==="settings","settings"); if(window.__SHOT==="settings")throw "shot"; key("Escape"); ok(Z.state==="menu","esc from settings"); if(window.__SHOT==="menu")throw "shot";
 click("resume"); const seen=[],n=document.querySelector("#pause .num"); let f=0; if(window.__SHOT==="count"){step(70);throw "shot"} while(Z.state==="count"&&f<600){if(seen[seen.length-1]!==n.textContent)seen.push(n.textContent);step(1);f++;}
 log.push("countdown "+seen.join(" ")+" took "+(f/60).toFixed(2)+" s"); ok(seen.join("")==="321"&&Math.abs(f/60-3)<.1,"countdown"); ok(snap()===a0,"game moved during the countdown"); step(30); ok(snap()!==a0,"game did not start again"); if(window.__SHOT==="play")throw "shot";
 key("Escape");key("Escape"); ok(Z.state==="count","esc did not resume"); step(60); key("Escape"); ok(Z.state==="menu","esc during the countdown"); key("ArrowDown");key("ArrowUp");key("Enter"); ok(Z.state==="count","enter on resume"); step(181); ok(Z.state==="","second resume");
 pb.click(); ok(Z.state==="menu","button did not pause"); H.score.state.points=1e7; click("main"); step(2); ok(H.state().mode==="compare"&&Z.state==="","main menu"); ok(H.run.best===1e7,"best score lost"); localStorage.removeItem("blobshooter.best");
 H.setMode("play"); step(60); ok(H.run.state==="playing"&&H.run.time>.5,"new run after main menu"); key("Escape"); click("quit"); ok(closed===1&&Z.state==="bye","quit"); step(5); click("stay"); step(2); ok(H.state().mode==="compare"&&Z.state==="","stay");
 H.setMode("play"); step(5); H.endRun(); step(3); key("Escape"); ok(Z.state==="","paused on game over"); ok(!vis(),"button on game over"); localStorage.removeItem("blobshooter.deaths");
}catch(e){ if(e==="shot"){ R0.render=real0; dispatchEvent(new Event("resize")); X.Am(performance.now()+1e6); window.requestAnimationFrame=()=>0; return; } out.ex=String(e.stack)} out.ex=(out.ex||"")+" | "+log.join("\n"); window.requestAnimationFrame=()=>0; const p=document.createElement("pre");p.id="probe";p.textContent=JSON.stringify(out);document.body.appendChild(p);},500);})();
