// F3 debug overlay for the difficulty progression (spec section 9). Plain script: defines one global, __PGDBG.
// Debug builds only: patch_progress.mjs leaves this file out when PG_RELEASE=1 is set.
// Shows: wave number, night, living enemies, wave timer, last result and adjust. Also prints one line per finished wave
// with the same values plus hearts_lost and clear_time. The FPS/hitch overlay (F) is separate and unchanged.
var __PGDBG = (() => {
  const D = { visible: false, el: null, src: null, lines: [], lastEvent: null, hitchBase: 0, waveHitches: 0 };
  const tagOk = (e) => !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "") && !(e.target && e.target.isContentEditable);
  const f1 = (v) => (typeof v === "number" ? v.toFixed(1) : "-");

  // The wave timer, in the words of the spec: counting down to the time limit once the last enemy has spawned.
  function timerText(st, S) {
    const c = st.cur;
    if (st.phase === "wait") return "starting in " + f1(st.t) + " s";
    if (st.phase === "between") return "next wave in " + f1(st.t) + " s";
    if (!c) return "-";
    const e = c.def.ends;
    if (e.type === "timer") return (c.def.kind === "intro" ? "intro " : "rest ") + f1(Math.max(0, e.seconds - c.t)) + " s left";
    if (!c.def.time_limit) return "no time limit (" + (e.type === "key_dead" ? e.role + " must die" : "-") + ")";
    if (c.spawnedAt === undefined) return "spawning (limit starts after the last spawn)";
    return "limit in " + f1(Math.max(0, S.wave_time_limit - (c.t - c.spawnedAt))) + " s";
  }

  function text() {
    const g = D.src && D.src();
    if (!g) return "";
    const st = g.st, S = g.cfg.settings, c = st.cur, def = c && c.def;
    const L = [];
    L.push("WAVE " + st.wave + (def ? "  " + def.kind + (c.def.label ? " (" + def.label + ")" : "") : "") + "   list " + (st.idx + 1) + "/" + g.cfg.waves.length + "   level " + st.level);
    L.push("time of day: " + (typeof __DAY !== "undefined" ? (__DAY.state.phase || "-") + (__DAY.state.p < 1 ? " (changing " + Math.round(__DAY.state.p * 100) + "%)" : "") : "-"));
    L.push("night " + st.night + "   adjust " + st.adjust.toFixed(2) + (S.adjust_enabled ? "" : " (off, fixed)"));
    L.push("alive " + g.live + " / " + S.max_living_enemies + "   hearts " + g.hp + " / " + g.max + (c ? "   lost " + c.lost : ""));
    L.push("timer: " + timerText(st, S));
    const l = st.last;
    L.push("last: " + (l ? l.result + "  (wave " + l.n + ": lost " + l.heartsLost + ", end " + l.heartsAtEnd + ", clear " + l.clearTime.toFixed(1) + " s" + (l.timedOut ? ", timed out" : "") + ")" : "-"));
    const P = typeof __PERF !== "undefined" ? __PERF : null;
    if (P) L.push("hitches (>50 ms): " + P.hitches.length + "  this wave: " + Math.max(0, P.hitches.length - D.hitchBase));
    return L.join("\n");
  }

  D.toggle = () => { D.visible = !D.visible; if (D.el) D.el.style.display = D.visible ? "block" : "none"; if (D.visible) D.refresh(); return D.visible; };
  D.refresh = () => { if (D.el && D.visible) { try { D.el.textContent = text(); } catch (err) { D.el.textContent = "debug overlay error: " + err; } } };

  // src() -> { st: runner.state, cfg: config, live, hp, max }
  D.init = (src) => {
    D.src = src;
    if (D.el || typeof document === "undefined") return;
    const d = document.createElement("pre");
    d.id = "pgDebug";
    d.style.cssText = "position:fixed;top:72px;left:8px;z-index:99998;pointer-events:none;margin:0;padding:5px 7px;box-sizing:border-box;background:rgba(0,0,0,.6);color:#fe9;font:11px/1.3 ui-monospace,Menlo,Consolas,monospace;text-align:left;border:0;border-radius:3px;white-space:pre;display:none";
    (document.body || document.documentElement).appendChild(d);
    D.el = d;
    addEventListener("keydown", (e) => { if (e.key === "F3" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && tagOk(e)) { e.preventDefault(); D.toggle(); } });
    setInterval(D.refresh, 250); // 4 Hz, only does work while visible
  };

  // wave/clear events from the runner. A clear prints the per-wave line.
  D.event = (e) => {
    D.lastEvent = e;
    const P = typeof __PERF !== "undefined" ? __PERF : null;
    if (e.type === "wave" && P) D.hitchBase = P.hitches.length;
    if (e.type !== "clear") return;
    const g = D.src && D.src();
    const line = "[progression] wave=" + e.n + " night=" + (g ? g.st.night : 1) + " alive=" + (g ? g.live : "?") +
      " timer=" + (g ? timerText(g.st, g.cfg.settings).replace(/\s+/g, "_") : "?") + " last_result=" + (e.result || "-") +
      " adjust=" + (e.adjust !== undefined ? e.adjust.toFixed(2) : "?") + " hearts_lost=" + e.heartsLost +
      " clear_time=" + (typeof e.clearTime === "number" ? e.clearTime.toFixed(1) : "?") + " timed_out=" + !!e.timedOut;
    D.lines.push(line); if (D.lines.length > 200) D.lines.shift();
    console.log(line);
  };

  D.text = text;
  return D;
})();
if (typeof window !== "undefined") window.__PGDBG = __PGDBG;
