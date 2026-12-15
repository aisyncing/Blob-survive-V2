// Day/Night Lab: a test panel for watching the day/night cycle and the torch animation without fighting.
// Global __LAB: ts (time scale), peace (no spawns), cam() (close-up camera, called just before each render).
var __LAB = (function () {
  const L = { ts: 1, peace: true, close: false };
  let savedFov = 0;
  L.cam = function () {
    const H = window.__hero; if (!H) return;
    if (L.peace && H.run.mode === "run") {
      const list = H.critters;
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        if (c.state === "warn") { const v = H.views.get(c); v && v.dispose && v.dispose(); H.views.delete(c); list.splice(i, 1); } // not yet spawned: just remove it
        else if (c.state !== "dead") H.damageAs(c, "lab");
      }
    }
    if (!L.close) return;
    const hero = H.heroes[H.state().selected], c = H.stage.camera; if (!hero || !hero.torso) return;
    const t = hero.torso, V = c.position.constructor;
    t.updateWorldMatrix(true, false);
    c.position.copy(t.localToWorld(new V(1.4, 2.0, 4.2)));
    c.lookAt(t.localToWorld(new V(0.1, 1.0, 0)));
    c.fov = 42; c.updateProjectionMatrix();
  };
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; return e; }
  function build() {
    const box = el("div", "position:fixed;left:10px;top:50%;transform:translateY(-50%);max-height:96vh;overflow:auto;box-sizing:border-box;z-index:99999;background:rgba(12,16,28,.88);color:#e8ecf5;font:13px/1.3 system-ui,sans-serif;padding:12px;border-radius:10px;width:210px;box-shadow:0 4px 18px rgba(0,0,0,.5);user-select:none");
    box.id = "labPanel";
    box.appendChild(el("div", "font-weight:700;font-size:15px;margin-bottom:8px", "Time of Day Lab"));
    const btn = (label, fn, parent) => { const b = el("button", "display:block;width:100%;margin:3px 0;padding:6px 8px;border:0;border-radius:6px;background:#2b3552;color:#fff;font:inherit;cursor:pointer;text-align:left", label); b.onmousedown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); fn(); b.blur(); }; (parent || box).appendChild(b); return b; };
    const sec = t => box.appendChild(el("div", "margin:10px 0 2px;color:#8fa0c8;font-size:11px;text-transform:uppercase;letter-spacing:.06em", t));
    const N = () => window.__NIGHT, TO = () => window.__TORCH, DY = () => window.__DAY;
    const mark = (b, on) => b.style.setProperty("filter", on ? "hue-rotate(195deg) saturate(1.6) brightness(1.1)" : "none", "important"); // the game paints its own button faces, so tint the whole button
    const names = [["morning", "🌅 Morning"], ["afternoon", "☀ Afternoon"], ["evening", "🌇 Evening"], ["night", "🌙 Night"]];
    let secs = 0, auto = null, hold = 0; // secs 0 = the game's own timing
    const start = () => {
      const H = window.__hero; H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      const f = document.getElementById("focus"); if (f) f.classList.add("off"); // the controller window
      for (const c of H.critters.slice()) H.damageAs(c, "lab");
    };
    const ready = () => { const H = window.__hero; if (H.run.mode !== "run" || H.run.state !== "playing" || H.state().mode !== "play") start(); };
    const torchOn = () => { const p = TO().state.phase; return p !== "off" && p !== "dousing"; };
    const go = (p, t) => {
      ready(); const n = N(), y = DY(); n.target = n.t > .001 ? 1 : 0; // a scrubbed, half-way night counts as night
      if (p !== y.state.phase || y.state.p < 1 || (n.t > .001 && n.t < .999)) { y.state.phase = ""; y.go(p, t); }
      if (!(t > 0)) { TO().reset(); if (p === "night") TO().light(.01); }
    };
    const blend = (p) => secs || window.__PG.config.day.blend_seconds[p];
    L.go = go;
    sec("Change smoothly");
    const sm = names.map(([p, t]) => btn(t, () => { auto = null; go(p, blend(p)); paint(); }));
    sec("How long the change takes");
    const bl = el("div", "display:flex;gap:4px"); box.appendChild(bl); const bs = [[0, "Auto"], [3, "3 s"], [6, "6 s"], [20, "20 s"]], bb = bs.map(([v, t]) => { const b = btn(t, () => { secs = v; paint(); }, bl); b.style.textAlign = "center"; b.style.padding = "6px 2px"; return b; });
    const ab = btn("", () => { auto = auto === null ? 0 : null; if (auto !== null) { hold = 0; go("morning", 0); } paint(); });
    sec("Jump instantly");
    const jr = el("div", "display:flex;gap:4px"); box.appendChild(jr);
    for (const [p, t] of names) { const b = btn(t.split(" ")[0], () => { auto = null; go(p, 0); paint(); }, jr); b.style.textAlign = "center"; b.title = p; b.dataset.jump = p; }
    sec("Drag through the day");
    const sl = el("input", "width:100%;margin:4px 0 0"); sl.type = "range"; sl.min = 0; sl.max = 4; sl.step = .01; sl.value = 0; sl.id = "labScrub"; box.appendChild(sl);
    const tk = el("div", "display:flex;justify-content:space-between;font-size:12px"); for (const t of ["🌅", "☀", "🌇", "🌙", "🌅"]) tk.appendChild(el("span", "", t)); box.appendChild(tk);
    sl.onmousedown = (e) => e.stopPropagation();
    sl.oninput = () => { auto = null; ready(); DY().scrub(+sl.value); const dark = N().t > .4; if (dark !== torchOn()) { TO().reset(); if (dark) TO().light(.01); } paint(); };
    sl.onchange = () => sl.blur();
    sec("Speed");
    const sp = el("div", "display:flex;gap:4px"); box.appendChild(sp);
    const speeds = [1, 0.5, 0.25, 0.1], sb = [];
    for (const v of speeds) { const b = btn(v + "×", () => { L.ts = v; paint(); }, sp); b.style.textAlign = "center"; sb.push(b); }
    sec("View");
    const cb = btn("", () => { L.close = !L.close; if (!L.close) { const c = window.__hero.stage.camera; c.fov = savedFov || c.fov; c.updateProjectionMatrix(); } else savedFov = window.__hero.stage.camera.fov; paint(); });
    const pb = btn("", () => { L.peace = !L.peace; paint(); });
    btn("🧹 Remove all blobs", () => { const H = window.__hero; for (const c of H.critters.slice()) H.damageAs(c, "lab"); });
    const st = el("div", "margin-top:10px;font:11px/1.4 ui-monospace,monospace;color:#b9c4de;white-space:pre"); box.appendChild(st);
    box.appendChild(el("div", "margin-top:6px;font-size:11px;color:#8090b0", "Move and shoot as normal. Press L to hide or show this panel."));
    function paint() {
      sb.forEach((b, i) => mark(b, speeds[i] === L.ts));
      bb.forEach((b, i) => mark(b, bs[i][0] === secs));
      ab.textContent = auto === null ? "▶ Play the whole day" : "⏸ Stop the day";
      cb.textContent = (L.close ? "✅" : "⬜") + " Close-up camera";
      pb.textContent = (L.peace ? "✅" : "⬜") + " No enemies spawn";
    }
    paint();
    setInterval(() => {
      const n = N(), t = TO(), y = DY(); if (!n || !t || !y) return;
      const moving = y.state.p < 1 || Math.abs(n.t - n.target) > 1e-6, ph = y.state.phase;
      sm.forEach((b, i) => mark(b, names[i][0] === ph));
      const pct = y.state.p < 1 ? y.state.p : ph === "night" ? n.t : 1 - n.t;
      st.textContent = (ph || "-") + (moving ? "  changing " + Math.round(pct * 100) + "%" : "") + "\ntorch " + t.state.phase + "  speed " + L.ts + "×";
      if (auto !== null && !moving) { hold += .15 * L.ts; if (hold > 4) { hold = 0; auto = (auto + 1) % 4; go(names[auto][0], blend(names[auto][0])); } }
      if (document.activeElement !== sl && !moving && ph && auto !== null) sl.value = names.findIndex((q) => q[0] === ph);
    }, 150);
    addEventListener("keydown", (e) => { if (e.code === "KeyL" && !e.repeat) box.style.display = box.style.display === "none" ? "" : "none"; });
    document.body.appendChild(box);
    const boot = () => window.__hero && DY() ? start() : setTimeout(boot, 200); setTimeout(boot, 600); // straight into an empty meadow
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", build); else build();
  return L;
})();
window.__LAB = __LAB;
