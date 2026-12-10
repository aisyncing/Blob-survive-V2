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
    const box = el("div", "position:fixed;left:10px;top:50%;transform:translateY(-50%);z-index:99999;background:rgba(12,16,28,.88);color:#e8ecf5;font:13px/1.3 system-ui,sans-serif;padding:12px;border-radius:10px;width:210px;box-shadow:0 4px 18px rgba(0,0,0,.5);user-select:none");
    box.id = "labPanel";
    box.appendChild(el("div", "font-weight:700;font-size:15px;margin-bottom:8px", "Day / Night Lab"));
    const btn = (label, fn, parent) => { const b = el("button", "display:block;width:100%;margin:3px 0;padding:6px 8px;border:0;border-radius:6px;background:#2b3552;color:#fff;font:inherit;cursor:pointer;text-align:left", label); b.onmousedown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); fn(); b.blur(); }; (parent || box).appendChild(b); return b; };
    const sec = t => box.appendChild(el("div", "margin:10px 0 2px;color:#8fa0c8;font-size:11px;text-transform:uppercase;letter-spacing:.06em", t));
    const N = () => window.__NIGHT, TO = () => window.__TORCH;
    sec("Start");
    btn("▶ Start test run (no fighting)", () => {
      const H = window.__hero; H.setMode("play"); H.choose(0); H.run.mode = "run"; H.startRun(); H.tutorial.skip();
      for (const c of H.critters.slice()) H.damageAs(c, "lab");
    });
    sec("Time of day");
    btn("🌆 Make it night (like the game)", () => { N().go(1, 3); TO().light(2.1, 0.8); });
    btn("🌅 Make it day (like the game)", () => { N().go(0, 2); TO().douse(1.2); });
    btn("🌙 Night instantly", () => { N().go(1, 0); TO().reset(); TO().light(0.01); });
    btn("☀ Day instantly", () => { N().go(0, 0); TO().reset(); });
    sec("Torch only");
    btn("🔥 Draw + light torch", () => TO().light(2.1));
    btn("💨 Douse + holster", () => TO().douse(1.2));
    sec("Speed");
    const sp = el("div", "display:flex;gap:4px"); box.appendChild(sp);
    const speeds = [1, 0.5, 0.25, 0.1], sb = [];
    for (const v of speeds) { const b = btn(v + "×", () => { L.ts = v; paint(); }, sp); b.style.textAlign = "center"; sb.push(b); }
    sec("View");
    const cb = btn("", () => { L.close = !L.close; if (!L.close) { const c = window.__hero.stage.camera; c.fov = savedFov || c.fov; c.updateProjectionMatrix(); } else savedFov = window.__hero.stage.camera.fov; paint(); });
    const pb = btn("", () => { L.peace = !L.peace; paint(); });
    btn("🧹 Remove all blobs", () => { const H = window.__hero; for (const c of H.critters.slice()) H.damageAs(c, "lab"); });
    const st = el("div", "margin-top:10px;font:11px/1.4 ui-monospace,monospace;color:#b9c4de;white-space:pre"); box.appendChild(st);
    box.appendChild(el("div", "margin-top:6px;font-size:11px;color:#8090b0", "Move and shoot as normal. Slow speed helps you watch the torch animation."));
    function paint() {
      sb.forEach((b, i) => b.style.background = speeds[i] === L.ts ? "#e08a2c" : "#2b3552");
      cb.textContent = (L.close ? "✅" : "⬜") + " Close-up camera";
      pb.textContent = (L.peace ? "✅" : "⬜") + " No enemies spawn";
    }
    paint();
    setInterval(() => {
      const n = N(), t = TO(); if (!n || !t) return;
      st.textContent = "night " + (n.t * 100 | 0) + "%  torch " + t.state.phase + "\nflame " + (t.state.k * 100 | 0) + "%  speed " + L.ts + "×";
    }, 150);
    document.body.appendChild(box);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", build); else build();
  return L;
})();
window.__LAB = __LAB;
