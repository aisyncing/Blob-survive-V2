// FPS / frame-time overlay. Defines global __PERF.
// __PERF.init(renderer, scene) once after the scene is built; __PERF.frame(now) once per game frame (now = rAF timestamp, ms).
// __PERF.ctx = () => ({wave, night, live}) is set by the game glue and stamped onto each hitch. F toggles the overlay.
var __PERF = (function () {
  const P = { hitches: [], ctx: null, el: null, visible: true, frames: 0 };
  const HITCH_MS = 50, KEEP = 50, UI_MS = 250, WORST_MS = 5000, RING = 2048, SPARK = 60;
  const ringT = new Float64Array(RING), ringD = new Float64Array(RING);
  const spark = new Float32Array(SPARK);
  let ri = 0, rn = 0, last = 0, lastUi = 0, accN = 0, accMs = 0, sparkN = 0, sparkI = 0;
  let renderer = null, scene = null, tx = null, cv = null, cx = null, lastDt = 0;
  const tagOk = e => { const t = e && e.target, n = t && t.tagName; return !(n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || (t && t.isContentEditable)); };
  P.toggle = function () { P.visible = !P.visible; if (P.el) P.el.style.display = P.visible ? "block" : "none"; return P.visible; };
  P.init = function (r, sc) {
    renderer = r; scene = sc || null;
    if (r && r.info) r.info.autoReset = true; // calls / triangles are per render call
    if (P.el) return;
    const d = document.createElement("div");
    d.id = "perfHud";
    d.style.cssText = "position:fixed;top:72px;right:8px;z-index:99999;pointer-events:none;margin:0;padding:4px 6px;box-sizing:border-box;background:rgba(0,0,0,.55);color:#cfe;font:11px/1.25 ui-monospace,Menlo,Consolas,monospace;text-align:left;border:0;border-radius:3px;white-space:pre;min-width:150px;display:" + (P.visible ? "block" : "none");
    tx = document.createElement("div"); tx.id = "perfHudText"; tx.style.cssText = "margin:0;padding:0;pointer-events:none";
    cv = document.createElement("canvas"); cv.id = "perfHudGraph"; cv.width = 150; cv.height = 28; cv.style.cssText = "display:block;margin:3px 0 0;padding:0;width:150px;height:28px;pointer-events:none";
    cx = cv.getContext("2d");
    d.appendChild(tx); d.appendChild(cv);
    (document.body || document.documentElement).appendChild(d);
    P.el = d;
    addEventListener("keydown", e => { if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && tagOk(e)) P.toggle(); });
  };
  function lightCount() {
    if (!scene) return 0;
    let n = 0; scene.traverse(o => { if (o.isLight && o.visible) n++; }); return n;
  }
  function ui(now) {
    lastUi = now;
    const fps = accMs > 0 ? accN * 1000 / accMs : 0;
    let worst = 0; const lim = now - WORST_MS;
    for (let k = 0; k < rn; k++) { const j = (ri - 1 - k + RING) % RING; if (ringT[j] < lim) break; if (ringD[j] > worst) worst = ringD[j]; }
    accN = 0; accMs = 0;
    if (!P.visible || !tx) return;
    const inf = renderer && renderer.info, rr = inf && inf.render;
    tx.textContent = fps.toFixed(0) + " fps   " + lastDt.toFixed(1) + " ms (worst " + worst.toFixed(0) + ")\n" +
      "calls " + (rr ? rr.calls : 0) + "  tris " + (rr ? rr.triangles : 0) + "\nlights " + lightCount() + "  progs " + (inf && inf.programs ? inf.programs.length : 0) + "  hitches " + P.hitches.length;
    const w = cv.width, h = cv.height, n = Math.min(sparkN, SPARK);
    cx.clearRect(0, 0, w, h);
    const bw = w / SPARK;
    for (let k = 0; k < n; k++) {
      const v = spark[(sparkI - n + k + SPARK) % SPARK], bh = Math.min(h, v / 50 * h);
      cx.fillStyle = v > HITCH_MS ? "#f55" : v > 20 ? "#fd5" : "#6e9";
      cx.fillRect((SPARK - n + k) * bw, h - bh, Math.max(1, bw - 1), bh);
    }
  }
  P.frame = function (now) {
    const dt = last ? now - last : 0; last = now;
    if (dt <= 0) return;
    P.frames++;
    lastDt = dt; accN++; accMs += dt;
    ringT[ri] = now; ringD[ri] = dt; ri = (ri + 1) % RING; if (rn < RING) rn++;
    spark[sparkI] = dt; sparkI = (sparkI + 1) % SPARK; sparkN++;
    if (dt > HITCH_MS && dt < 5000 && !(typeof document !== "undefined" && document.hidden)) {
      const c = P.ctx ? P.ctx() : {};
      P.hitches.push({ t: now, ms: dt, wave: c.wave, night: c.night, live: c.live });
      if (P.hitches.length > KEEP) P.hitches.shift();
    }
    if (now - lastUi >= UI_MS) ui(now);
  };
  return P;
})();
window.__PERF = __PERF;
