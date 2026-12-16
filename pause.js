// Pause menu. Plain script: defines one global, __PAUSE. ESC, the corner button or the controller's Options button opens it.
// States: "" (playing) -> menu <-> settings; menu -> count (3 2 1) -> "" ; menu -> main menu; menu -> bye (browser refused to close the tab).
var __PAUSE = (() => {
  const P = { state: "", off: 0 };
  let H = null, last = 0, left = 0, shown = 0, dirty = false, sel = 0, root, btn, num;
  const el = (id) => document.getElementById(id);
  const CSS = `
#pauseBtn{display:none;position:fixed;z-index:5;top:calc(var(--pu)*2);right:max(calc(var(--pu)*1.6),env(safe-area-inset-right,0px));width:calc(var(--pu)*6);height:calc(var(--pu)*6);padding:0;align-items:center;justify-content:center;gap:calc(var(--pu)*.9);
  background:#f4ead2;border:calc(var(--pu)*.26) solid var(--navy);border-radius:calc(var(--pu)*.45);box-shadow:0 calc(var(--pu)*.32) 0 var(--navy);cursor:pointer}
#pauseBtn::before,#pauseBtn::after{content:"";position:static;inset:auto;transform:none;width:calc(var(--pu)*1.1);height:calc(var(--pu)*2.9);background:var(--navy);border:0;border-radius:calc(var(--pu)*.25);box-shadow:none;clip-path:none}
#pauseBtn:hover{background:#fff}
:root{--pu:max(7px,min(1.35vh,.78vw))}
body.in-run #pauseBtn{display:flex} body.in-run.paused #pauseBtn,body.in-run.run-over #pauseBtn{display:none}
/* leftovers of a run never show in the hero menu: the health bar over the hero, the red low-health glow */
body:not(.in-run) #hpBlip{display:none!important} body:not(.in-run) #vig{box-shadow:none!important;animation:none!important}
body.in-run #hudR{margin-right:calc(var(--pu)*7.4)}
#pause{position:fixed;inset:0;z-index:100000;display:none;place-items:center;background:rgba(14,20,48,.55);overflow:auto;padding:16px}
#pause.on{display:grid} #pause.count{background:rgba(14,20,48,.18);pointer-events:none;place-items:start center;padding-top:13vh} #pause.bye{background:var(--navy)}
#pause .fscard{display:none;width:min(360px,92vw);box-sizing:border-box;padding:24px 34px 22px}
#pause.menu .p-menu,#pause.settings .p-settings,#pause.bye .p-bye{display:block}
#pause .opts{display:flex;flex-direction:column;gap:18px;margin-top:20px}
#pause .opts button{width:100%;margin:0}
#pause .opts button.sel::before{box-shadow:0 0 0 3px var(--navy),0 6px 0 3px var(--navy),0 0 0 8px var(--yellow)}
#pause button:focus-visible{outline:none}
#pause p{margin:0;font:700 16px/1.4 var(--deco);color:var(--navy)}
#pause .p-hint{margin-top:18px;font-size:13px}
#pause .num{display:none;font-family:var(--display);font-size:min(24vh,40vw);line-height:1;color:var(--yellow);-webkit-text-stroke:14px var(--navy);paint-order:stroke fill;text-shadow:0 10px 0 var(--navy);font-variant-numeric:tabular-nums}
#pause.count .num{display:block}
@media (prefers-reduced-motion:no-preference){#pause .num.pop{animation:pausePop .28s cubic-bezier(.2,1.4,.5,1)}}
@keyframes pausePop{from{transform:scale(1.5);opacity:.2}}
@media (max-height:460px){#pause .fscard{padding:12px 24px}#pause .opts{gap:12px;margin-top:8px}#pause .opts button{padding-top:6px;padding-bottom:6px}#pause .p-hint{display:none}}`;

  function init(hooks) {
    H = hooks;
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    btn = document.createElement("button"); btn.id = "pauseBtn"; btn.title = "Pause (Esc)"; btn.setAttribute("aria-label", "Pause"); btn.onclick = () => open();
    root = document.createElement("div"); root.id = "pause";
    root.innerHTML = `<div class="fscard p-menu" role="dialog" aria-modal="true" aria-label="Paused"><div class="fs-title">Paused</div><div class="opts">
<button class="big primary" data-a="resume">Resume</button><button class="big" data-a="settings">Settings</button><button class="big" data-a="main">Main menu</button><button class="big danger" data-a="quit">Quit game</button></div><p class="p-hint">Esc also resumes</p></div>
<div class="fscard p-settings" role="dialog" aria-modal="true" aria-label="Settings"><div class="fs-title">Settings</div><p>Nothing to change here yet.</p><div class="opts"><button class="big primary" data-a="back">Back</button></div></div>
<div class="fscard p-bye" role="dialog" aria-modal="true" aria-label="Game closed"><div class="fs-title">Bye for now</div><p>You can close this tab.</p><div class="opts"><button class="big primary" data-a="stay">Main menu</button></div></div>
<div class="num" aria-live="assertive"></div>`;
    document.body.append(btn, root); num = root.querySelector(".num");
    root.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) act(b.dataset.a); });
    root.addEventListener("pointerover", (e) => { const i = buttons().indexOf(e.target.closest("[data-a]")); if (i >= 0) pick(i); });
    addEventListener("keydown", key, true);
    const d = () => { dirty = true; }; addEventListener("resize", d); document.addEventListener("visibilitychange", d);
  }
  const buttons = () => [...root.querySelectorAll(`.p-${P.state} [data-a]`)];
  function pick(i) { const b = buttons(); if (!b.length) return; sel = (i + b.length) % b.length; b.forEach((x, k) => x.classList.toggle("sel", k === sel)); b[sel].focus({ preventScroll: true }); }
  function set(s) {
    P.state = s; root.className = s ? "on " + s : ""; document.body.classList.toggle("paused", !!s);
    if (s === "menu" || s === "settings" || s === "bye") pick(0); else H.focus();
  }
  function open() { if (P.state && P.state !== "count") return; if (!P.state && !H.canPause()) return; H.quiet(); set("menu"); }
  function act(a) {
    if (a === "resume") { left = 3; shown = 0; set("count"); tick(0); }
    else if (a === "settings") set("settings");
    else if (a === "back") { set("menu"); pick(1); }
    else if (a === "main") { H.mainMenu(); set(""); }
    else if (a === "quit") { H.mainMenu(); set("bye"); window.close(); } // a browser may refuse to close the tab: the goodbye card is already up
    else if (a === "stay") set("");
  }
  function tick(dt) {
    left -= dt; const n = Math.ceil(left - 1e-6);
    if (n <= 0) { H.beep(true); set(""); return; }
    if (n !== shown) { shown = n; num.textContent = n; num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop"); H.beep(false); }
  }
  const MOVE = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  function key(e) {
    if (e.code === "Escape") { if (e.repeat) return; if (!P.state && !H.canPause()) return; e.preventDefault(); e.stopImmediatePropagation(); esc(); return; }
    if (!P.state) return;
    if (P.state === "count" && MOVE.has(e.code)) return; // a direction held during the countdown counts when play starts
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return; // browser shortcuts and F3 still work
    e.preventDefault(); e.stopImmediatePropagation();
    if (P.state === "count") return;
    if (e.code === "ArrowUp" || e.code === "KeyW" || (e.code === "Tab" && e.shiftKey)) pick(sel - 1);
    else if (e.code === "ArrowDown" || e.code === "KeyS" || e.code === "Tab") pick(sel + 1);
    else if ((e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space") && !e.repeat) act(buttons()[sel].dataset.a);
  }
  function esc() { if (!P.state || P.state === "count") open(); else if (P.state === "menu") act("resume"); else if (P.state === "settings") act("back"); }

  // controller: Options opens and resumes, d-pad or stick picks, cross confirms, circle goes back. Acts when a button is let go, so the press never reaches the game.
  let was = {}, stick = 0;
  function pad() {
    let gp = null; try { gp = [...navigator.getGamepads()].find((g) => g && g.connected && g.mapping === "standard") || null; } catch (e) {}
    if (!gp) { was = {}; return; }
    const now = {}, up = (b) => was[b] && !now[b]; for (const b of [0, 1, 9, 12, 13]) now[b] = !!(gp.buttons[b] && gp.buttons[b].pressed);
    const y = gp.axes[1] || 0, s = y > 0.6 ? 1 : y < -0.6 ? -1 : Math.abs(y) < 0.35 ? 0 : stick, moved = s !== stick && s; stick = s;
    const down = (b) => now[b] && !was[b], st = P.state;
    if (up(9)) esc();
    else if (st && st !== "count") {
      if (down(12) || moved === -1) pick(sel - 1); else if (down(13) || moved === 1) pick(sel + 1);
      else if (up(0)) act(buttons()[sel].dataset.a);
      else if (up(1) && st !== "bye") esc();
    }
    was = now;
  }
  // called first in every frame; true = the game stands still. off = total time spent paused (ms), taken off the scene clock so nothing jumps.
  function hold(now) {
    const dt = last ? Math.max(0, now - last) : 0; last = now; if (!H) return false;
    document.body.classList.toggle("run-over", H.over());
    pad(); if (!P.state) return false;
    P.off += dt; if (dirty) { dirty = false; H.render(); }
    if (P.state === "count") tick(Math.min(0.1, dt / 1000));
    return true;
  }
  return Object.assign(P, { init, hold, open });
})();
