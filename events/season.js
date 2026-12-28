/* SnakeList - the winter season's cinematic moments (season-p24, Eduardo 24 Dec 2026).
   Fetched by events/countdown.js (EV.seasonFx) only when one can be due: a few minutes before a celebrated midnight
   (Christmas Day, New Year, Three Kings Day), on 1 January (the once-per-visitor celebration), when someone presses
   "Replay the celebration", or in the season preview (?season-preview=<stage>). Its look: events/season.css.

   The moments (the stage itself - which box, which words - is events/countdown.js EV.seasonStage):
     * the FINAL TEN SECONDS before each midnight: large elegant numerals 10 ... 0, a slowly deepening sky behind the
       page (it darkens a little, never flashes), a gentle push-in per second. It never takes a click (the page keeps
       working under it). Christmas: warm gold on pine-green night with snow; New Year: gold and silver on navy;
       Three Kings: ivory and gold on deep blue.
     * NEW YEAR (midnight, or the first visit on 1 January - every visitor once, after the opening, whenever they
       come): midnight sky -> a few elegant fireworks -> a large dimensional "2026" -> its last digit dissolves into gold
       particles that re-form as "7" (readable before and after; never a plain text swap) -> the fireworks build ->
       "HAPPY NEW YEAR 2027!" -> the real SnakeList wordmark in its New Year hat -> the sky dissolves back to the page.
       Skip (button / Escape) at any moment; finished or skipped is remembered on this device (localStorage
       sl-season:seen:newyear<year>), so a refresh never plays it again; "Replay the celebration" plays it by choice.
     * CHRISTMAS DAY (at midnight with the page open): snow, warm light, MERRY CHRISTMAS! and the Christmas wordmark -
       no fireworks (it must not look like New Year).
     * THREE KINGS DAY (at midnight with the page open): the guiding star brightens, slow gold motes drift, the Three
       Kings wordmark (the snake with its small crown) and "Happy Three Kings Day!".
     * the NEW YEAR OPENING (the first time someone opens the New Year window, 26-31 Dec): dark sky -> a few fireworks
       -> the New Year logo -> the window with the countdown. Once; Skip; replayable from the preview.
   Never on top of the opening, the map, a quiz, the 3D viewer, the Cabin, a playing video, a dialog or someone typing:
   then a small invitation in the corner says what is happening and starts it when tapped (never two at once).
   Reduce motion (device setting or SnakeList's Calm): no fireworks, particles or camera - still frames that cross-fade.
   Sound: off unless switched on in the moment (a soft synthesized chime and muffled bursts; remembered), never loud.
   Performance: one canvas; the sky, stars and hills drawn once per resize into cached bitmaps; particles capped
   (desktop 900 / phone 420), device pixel ratio capped (2 / 1.5), the loop pauses while the tab is hidden and stops
   when a moment ends. Every word is HTML (the translate feature reads it); the canvas only draws light.
   PREVIEW (?season-preview=<stage>, events/countdown.js): the countdown's DISPLAY clock pretends (EV.time.display only -
   nothing unlocks), storage goes to sessionStorage "sl-season-pv:*" and nothing is ever recorded or awarded. */
(function () {
  "use strict";
  if (window.SL_SEASON) return;
  var D = document, W = window, H = D.documentElement, EV = W.SL_EVENTS;
  if (!EV) return;
  var SEC = 1000, MIN = 60 * SEC;
  var PV = null;   // the preview, when on: { stage }

  function calm() { try { return EV.reducedMotion ? EV.reducedMotion() : matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function phone() { return Math.min(W.innerWidth, W.innerHeight) < 600; }
  function esc(s) { return EV.esc ? EV.esc(s) : String(s); }
  var store = {
    get: function (k) { try { return PV ? sessionStorage.getItem("sl-season-pv:" + k) : localStorage.getItem("sl-season:" + k); } catch (e) { return null; } },
    set: function (k, v) { try { if (PV) sessionStorage.setItem("sl-season-pv:" + k, v); else localStorage.setItem("sl-season:" + k, v); } catch (e) {} }
  };
  function now() { return EV.time.display(); }
  function stage() { return EV.seasonStage(now()); }

  /* ---------------- is the visitor in the middle of something? ---------------- */
  var keyAt = -1e9;
  ["keydown", "input"].forEach(function (n) { D.addEventListener(n, function () { keyAt = performance.now(); }, true); });
  function typing() {
    if (performance.now() - keyAt > 5000) return false;
    var a = D.activeElement; if (!a || a === D.body) return false;
    return a.isContentEditable || /^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === "INPUT" && !/^(button|submit|checkbox|radio|range)$/i.test(a.type || "text"));
  }
  function visible(el) { if (!el || !el.isConnected) return false; var r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== "hidden"; }
  function busy() {
    if (!W.__introDone) return "opening";
    var b = D.body; if (!b) return "loading";
    if (b.classList.contains("xm-cabin-on")) return "cabin";
    if (D.querySelector(".sl3d-open")) return "3d";
    var m = D.getElementById("tab-map"); if ((m && m.classList.contains("active")) || b.classList.contains("map-full")) return "map";
    var q = D.getElementById("tab-quiz"); if (q && q.classList.contains("active")) return "quiz";
    if (D.querySelector("#sl-level.open")) return "quiz";
    var tl = D.getElementById("tour-layer"); if (tl && !tl.hidden) return "tour";
    if (D.fullscreenElement) return "fullscreen";
    var v = D.querySelectorAll("video"), i;
    for (i = 0; i < v.length; i++) if (!v[i].paused && !v[i].ended && !v[i].muted && visible(v[i])) return "video";
    var dl = D.querySelectorAll('[aria-modal="true"], dialog[open]');
    for (i = 0; i < dl.length; i++) if (!dl[i].closest(".sn-ov") && visible(dl[i])) return "dialog";
    if (typing()) return "typing";
    return "";
  }

  /* ---------------- sound: off unless switched on (then soft) ---------------- */
  var AC = null;
  function audio() { if (store.get("sound") !== "on") return null; try { AC = AC || new (W.AudioContext || W.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; } }
  function chime(freqs, vol) {
    var a = audio(); if (!a) return;
    (freqs || [784, 988, 1175]).forEach(function (f, i) {
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.09;
      o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((vol || 0.05), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 2.5);
    });
  }
  function thump(vol) {
    var a = audio(); if (!a) return;
    try {
      var len = a.sampleRate * 0.5, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0), i;
      for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      f.type = "lowpass"; f.frequency.value = 420; g.gain.value = vol || 0.06; s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
    } catch (e) {}
  }
  function tick() { var a = audio(); if (!a) return; var o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = "triangle"; o.frequency.value = 1320; g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.15); }

  /* ---------------- the canvas engine: sky, stars, hills, fireworks, snow, motes, morphing particles ---------------- */
  var PAL = {
    newyear: { sky: ["#050B1E", "#0C1A3C", "#1A2E5C"], far: "#14234A", near: "#08111F", glow: "#3E6B8F",
      cols: [["#FFF4CF", "#E8C77E"], ["#FFFFFF", "#C9D3E0"], ["#DDF7E6", "#4DBB86"], ["#FFE9B8", "#D9A441"], ["#E6F0FF", "#7FA8E0"]] },
    xmas: { sky: ["#04110B", "#0B2418", "#173A28"], far: "#0E2A1C", near: "#06140D", glow: "#E9C77B", cols: [] },
    kings: { sky: ["#050A24", "#0E1A4A", "#1D2C6A"], far: "#16235A", near: "#080F2A", glow: "#E9C77B", cols: [["#FFF6DA", "#E9CB7E"]] }
  };
  // seasonal-mobile-p25 (25 Dec 2026): LIGHTER EFFECTS on a weak device (christmas/xmas.js SL_FX_LITE: 2 GB of memory or less,
  // 2 cores or less, Data Saver, or a phone that could not keep 16 frames a second) - half the particles. A moment that drops
  // under 16 frames a second while it plays goes lighter there and then (E.lighten). localStorage "sl-fx" "full" / "lite".
  function fxPref() { try { return localStorage.getItem("sl-fx") || ""; } catch (e) { return ""; } }
  function fxLite() {
    var F = W.SL_FX_LITE, f = fxPref(), n = navigator; if (F) return !!F.on; if (f) return f === "lite";
    return !!((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (n.connection && n.connection.saveData));
  }
  function Engine(cv, kind) {
    var ctx = cv.getContext("2d"), P = PAL[kind], ph = phone(), dpr = Math.min(W.devicePixelRatio || 1, ph ? 1.5 : 2);
    var MAXP = ph ? 420 : 900, w = 0, h = 0, bg = null, hills = null, stars = [], LITE = fxLite();
    if (LITE) MAXP = Math.round(MAXP / 2);
    var E = { rockets: [], sparks: [], lights: [], flakes: [], motes: [], morph: null, camY: 0, camT: 0, star: 0, frames: 0, kind: kind, max: MAXP, lite: LITE };
    E.lighten = function () {
      if (E.lite || fxPref() === "full") return; E.lite = true; MAXP = E.max = Math.round(MAXP / 2);
      if (E.flakes.length > 1) E.flakes.length = Math.ceil(E.flakes.length / 2); if (E.motes.length > 1) E.motes.length = Math.ceil(E.motes.length / 2);
      if (E.sparks.length > MAXP) E.sparks.length = MAXP;
      if (W.SL_FX_LITE) W.SL_FX_LITE.set("slow frames in a celebration");
    };
    function off(cw, ch) { var c = D.createElement("canvas"); c.width = Math.max(1, Math.round(cw * dpr)); c.height = Math.max(1, Math.round(ch * dpr)); var x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; }
    function rnd(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
    E.size = function () {
      w = W.innerWidth; h = W.innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the sky (taller than the screen: the camera tilts up through it) with its fixed stars
      var sh = h * 1.25, o = off(w, sh), g = o[1].createLinearGradient(0, 0, 0, sh), r = rnd(kind === "kings" ? 17 : kind === "xmas" ? 29 : 7), i;
      g.addColorStop(0, P.sky[0]); g.addColorStop(0.6, P.sky[1]); g.addColorStop(1, P.sky[2]); o[1].fillStyle = g; o[1].fillRect(0, 0, w, sh);
      var hg = o[1].createRadialGradient(w * 0.5, sh, 0, w * 0.5, sh, Math.max(w, sh) * 0.7); hg.addColorStop(0, P.glow + "33"); hg.addColorStop(1, P.glow + "00"); o[1].fillStyle = hg; o[1].fillRect(0, 0, w, sh);
      var n = Math.round(w * sh / (ph ? 5200 : 4200));
      for (i = 0; i < n; i++) { o[1].globalAlpha = 0.25 + r() * 0.55; o[1].fillStyle = r() < 0.25 ? "#F6E7C0" : "#E8EEF8"; o[1].beginPath(); o[1].arc(r() * w, r() * sh * 0.85, 0.4 + r() * 0.9, 0, 6.283); o[1].fill(); }
      o[1].globalAlpha = 1; bg = o[0];
      stars = []; for (i = 0; i < (ph ? 24 : 40); i++) stars.push({ x: r() * w, y: r() * sh * 0.75, s: 0.8 + r() * 1.1, p: r() * 6.283, f: 0.6 + r() * 1.2 });
      // the hills: a far blue range, the near hill with a line of conifers and (New Year) a small domed observatory with a lit slit
      var hh = Math.max(120, h * 0.3), q = off(w, hh), x = q[1], k;
      x.fillStyle = P.far; x.beginPath(); x.moveTo(0, hh);
      for (k = 0; k <= 24; k++) x.lineTo(w * k / 24, hh * (0.28 + 0.16 * Math.sin(k * 1.3) + 0.08 * Math.sin(k * 3.1)));
      x.lineTo(w, hh); x.fill();
      x.fillStyle = P.near; x.beginPath(); x.moveTo(0, hh);
      for (k = 0; k <= 30; k++) x.lineTo(w * k / 30, hh * (0.62 + 0.1 * Math.sin(k * 0.7 + 1) + 0.04 * Math.sin(k * 2.3)));
      x.lineTo(w, hh); x.fill();
      var tr = rnd(41); for (k = 0; k < (ph ? 26 : 48); k++) { var tx = tr() * w, base = hh * (0.62 + 0.1 * Math.sin(tx / w * 30 * 0.7 + 1)) + 4, th = 10 + tr() * 22; x.beginPath(); x.moveTo(tx - th * 0.28, base); x.lineTo(tx, base - th); x.lineTo(tx + th * 0.28, base); x.fill(); }
      if (kind === "newyear") {
        var ox = w * 0.74, oy = hh * 0.58; x.beginPath(); x.arc(ox, oy, 16, Math.PI, 0); x.rect(ox - 18, oy, 36, 16); x.fill();
        x.fillStyle = "rgba(240,204,122,.85)"; x.fillRect(ox - 1.5, oy - 15, 3, 13); x.fillRect(ox - 10, oy + 4, 5, 5); x.fillRect(ox + 5, oy + 4, 5, 5);
      }
      hills = q[0]; E.hh = hh; E.sh = sh;
    };
    E.size();
    /* fireworks: varied shapes - peony (a sphere), ring, willow (slow gold that falls and lingers), crossette (sparks
       that split), palm (few thick fronds) - each spark keeps its previous position, so it draws a short trail */
    var SHAPES = ["peony", "ring", "willow", "crossette", "palm", "peony", "willow"];
    E.launch = function (opt) {
      opt = opt || {};
      var c = P.cols[(Math.random() * P.cols.length) | 0] || ["#FFF4CF", "#E8C77E"];
      E.rockets.push({ x: opt.x != null ? opt.x : w * (0.15 + Math.random() * 0.7), y: h + 10, ty: opt.ty != null ? opt.ty : h * (0.12 + Math.random() * 0.28),
        vy: -h * (1.05 + Math.random() * 0.3), c: c, shape: opt.shape || SHAPES[(Math.random() * SHAPES.length) | 0], px: 0, py: 0, wob: Math.random() * 6.28 });
    };
    function spark(x, y, vx, vy, c, life, decay, o) { if (E.sparks.length >= MAXP) return; E.sparks.push({ x: x, y: y, px: x, py: y, vx: vx, vy: vy, c: c, life: life, decay: decay, g: (o && o.g) || 1, drag: (o && o.drag) || 0.965, split: o && o.split, w: (o && o.w) || 1 }); }
    function burst(r) {
      var room = MAXP - E.sparks.length; if (room < 16) return;
      var R = Math.min(w, h) * (ph ? 0.5 : 0.42), n, i, a, v;
      E.lights.push({ x: r.x, y: r.y, a: 0.16, c: r.c[1] });
      thump(0.05);
      if (r.shape === "ring") { n = Math.min(room, ph ? 36 : 56); var tilt = Math.random() * 0.6 + 0.4; for (i = 0; i < n; i++) { a = i / n * 6.283; spark(r.x, r.y, Math.cos(a) * R, Math.sin(a) * R * tilt, i % 2 ? r.c[0] : r.c[1], 1, 0.75, {}); } }
      else if (r.shape === "willow") { n = Math.min(room, ph ? 40 : 70); for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = R * (0.3 + Math.random() * 0.5); spark(r.x, r.y, Math.cos(a) * v, Math.sin(a) * v, "#F2D08A", 1.4, 0.38, { g: 0.55, drag: 0.94 }); } }
      else if (r.shape === "palm") { n = Math.min(room, 9); for (i = 0; i < n; i++) { a = -Math.PI / 2 + (i - 4) * 0.42 + (Math.random() - 0.5) * 0.1; spark(r.x, r.y, Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, r.c[0], 1.3, 0.5, { g: 0.9, w: 2.2 }); } }
      else if (r.shape === "crossette") { n = Math.min(room, 14); for (i = 0; i < n; i++) { a = i / n * 6.283; spark(r.x, r.y, Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, r.c[0], 1, 0.9, { split: true }); } }
      else { n = Math.min(room, ph ? 48 : 80); for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = R * (0.35 + Math.random() * 0.65); spark(r.x, r.y, Math.cos(a) * v, Math.sin(a) * v, Math.random() < 0.5 ? r.c[0] : r.c[1], 1, 0.6 + Math.random() * 0.3, {}); } }
    }
    E.count = function () { return E.sparks.length + E.rockets.length + E.flakes.length + E.motes.length + (E.morph ? E.morph.n : 0); };
    // snow (Christmas) and drifting gold motes (Three Kings)
    E.snow = function (n) { if (E.lite) n = Math.ceil(n / 2); for (var i = 0; i < n; i++) E.flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.2, v: 18 + Math.random() * 36, s: Math.random() * 6.28 }); };
    E.goldMotes = function (n) { if (E.lite) n = Math.ceil(n / 2); for (var i = 0; i < n; i++) E.motes.push({ x: Math.random() * w, y: h * (0.2 + Math.random() * 0.8), r: 0.6 + Math.random() * 1.6, v: 8 + Math.random() * 16, s: Math.random() * 6.28, a: 0 }); };
    /* the morph: a glyph's pixels -> particles -> another glyph's pixels (rect = where the digit is on screen) */
    function glyph(ch, rect, font) {
      var o = off(rect.width, rect.height), x = o[1]; x.fillStyle = "#fff"; x.font = font; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(ch, rect.width / 2, rect.height / 2 + rect.height * 0.04);
      var img = o[0].getContext("2d").getImageData(0, 0, o[0].width, o[0].height).data, pts = [], step = Math.max(2, Math.round((ph ? 5 : 4) * dpr)), X, Y;
      for (Y = 0; Y < o[0].height; Y += step) for (X = 0; X < o[0].width; X += step) if (img[(Y * o[0].width + X) * 4 + 3] > 128) pts.push([rect.left + X / dpr, rect.top + Y / dpr]);
      for (var i = pts.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
      return pts;
    }
    E.morphStart = function (from, to, rect, font, dur) {
      var A = glyph(from, rect, font), B = glyph(to, rect, font); if (!A.length || !B.length) return;
      var n = Math.min(ph ? 260 : 520, Math.max(A.length, B.length)), ps = [];
      for (var i = 0; i < n; i++) { var a = A[i % A.length], b = B[i % B.length]; ps.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], d: Math.random() * 0.25, sw: (Math.random() - 0.5) * rect.width * 0.9 }); }
      E.morph = { ps: ps, n: n, t0: E.camT, dur: dur || 2.2 };
    };
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    E.step = function (dt, t) {
      E.camT = t; E.frames++;
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      // the camera: it starts low on the hills and tilts up into the sky (stars move least, the near hill most)
      var cam = E.camY, sh = E.sh;
      ctx.drawImage(bg, 0, 0, bg.width, bg.height, 0, -(sh - h) * (1 - cam * 0.15) + 0, w, sh);
      var i, s;
      for (i = 0; i < stars.length; i++) { s = stars[i]; ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.f + s.p)); ctx.fillStyle = "#FFF8E6"; ctx.beginPath(); ctx.arc(s.x, s.y - (sh - h) * (1 - cam * 0.15), s.s, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      // the guiding star (Three Kings): brightens with E.star 0..1
      if (E.star > 0) {
        var sx = w * 0.5, sy = h * 0.24, R = Math.min(w, h) * (0.05 + 0.05 * E.star);
        var gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 4); gg.addColorStop(0, "rgba(255,240,200," + (0.35 * E.star) + ")"); gg.addColorStop(1, "rgba(255,240,200,0)"); ctx.fillStyle = gg; ctx.fillRect(sx - R * 4, sy - R * 4, R * 8, R * 8);
        ctx.fillStyle = "rgba(255,248,226," + (0.4 + 0.6 * E.star) + ")"; ctx.beginPath();
        for (i = 0; i < 16; i++) { var aa = i / 16 * 6.283 - Math.PI / 2, rr = i % 2 ? R * 0.18 : (i % 4 ? R * 0.6 : R); ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr); }
        ctx.fill();
      }
      // light from the bursts: a soft, low glow in the sky (never a flash: at most 16 % and gone in about a second)
      ctx.globalCompositeOperation = "lighter";
      for (i = E.lights.length - 1; i >= 0; i--) { var L = E.lights[i]; L.a -= dt * 0.16; if (L.a <= 0) { E.lights.splice(i, 1); continue; }
        var lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, Math.min(w, h) * 0.6); lg.addColorStop(0, hexA(L.c, L.a)); lg.addColorStop(1, hexA(L.c, 0)); ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h); }
      // rockets with their rising trail
      ctx.lineCap = "round";
      for (i = E.rockets.length - 1; i >= 0; i--) {
        var r = E.rockets[i]; r.px = r.x; r.py = r.y; r.y += r.vy * dt; r.vy *= 0.982; r.x += Math.sin(t * 7 + r.wob) * 0.3;
        ctx.strokeStyle = "rgba(255,236,190,.75)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(r.px, r.py + 14); ctx.lineTo(r.x, r.y); ctx.stroke();
        if (r.y <= r.ty) { burst(r); E.rockets.splice(i, 1); }
      }
      // sparks: gravity, drag, a fading trail; crossette sparks split once
      for (i = E.sparks.length - 1; i >= 0; i--) {
        s = E.sparks[i]; s.px = s.x; s.py = s.y; s.vx *= s.drag; s.vy = s.vy * s.drag + h * 0.12 * s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.decay * dt;
        if (s.split && s.life < 0.62) { s.split = false; for (var q = 0; q < 4; q++) { var a2 = q / 4 * 6.283 + 0.4; spark(s.x, s.y, s.vx * 0.3 + Math.cos(a2) * 60, s.vy * 0.3 + Math.sin(a2) * 60, "#FFFFFF", 0.6, 1.1, {}); } }
        if (s.life <= 0) { E.sparks.splice(i, 1); continue; }
        var al = Math.min(1, s.life), tx = s.x - s.vx * 0.06, ty = s.y - s.vy * 0.06;
        ctx.strokeStyle = s.c; ctx.globalAlpha = al * 0.22; ctx.lineWidth = (ph ? 4.5 : 5.5) * s.w; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.globalAlpha = al; ctx.lineWidth = (ph ? 1.6 : 2) * s.w; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
      }
      // the morphing digit
      if (E.morph) {
        var M = E.morph, mt = (t - M.t0) / M.dur;
        if (mt >= 1) E.morph = null;
        else {
          ctx.fillStyle = "#F6DFA0";
          for (i = 0; i < M.ps.length; i++) {
            var p = M.ps[i], k = ease(Math.max(0, Math.min(1, (mt - 0.15 - p.d) / 0.6))), sw = Math.sin(k * Math.PI) * p.sw;
            var px = p.ax + (p.bx - p.ax) * k + sw * 0.35, py = p.ay + (p.by - p.ay) * k - Math.sin(k * Math.PI) * 18;
            ctx.globalAlpha = Math.min(1, mt * 6) * (mt > 0.8 ? (1 - mt) / 0.2 : 1) * 0.9;
            ctx.fillRect(px - 1.1, py - 1.1, 2.2, 2.2);
          }
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      // Christmas: a string of warm lights along the top - each bulb breathes slowly (never a flash)
      if (kind === "xmas") {
        var nb = ph ? 9 : 16;
        ctx.strokeStyle = "rgba(20,40,28,.9)"; ctx.lineWidth = 1.5; ctx.beginPath();
        for (i = 0; i <= 40; i++) { var gx = w * i / 40, gy = h * 0.06 + Math.sin(i / 40 * Math.PI * (nb / 4)) * 0 + Math.abs(Math.sin(i / 40 * Math.PI * nb / 2)) * h * 0.035; if (i) ctx.lineTo(gx, gy); else ctx.moveTo(gx, gy); }
        ctx.stroke();
        ctx.globalCompositeOperation = "lighter";
        for (i = 0; i < nb; i++) {
          var bx = w * (i + 0.5) / nb, by = h * 0.06 + Math.abs(Math.sin((i + 0.5) / nb * Math.PI * nb / 2)) * h * 0.035 + 6, bc = ["#FFD98A", "#F7B26A", "#FFF1C9", "#E98A6A"][i % 4], ba = 0.55 + 0.35 * Math.sin(t * 0.9 + i * 1.7);
          var bg2 = ctx.createRadialGradient(bx, by, 0, bx, by, 26); bg2.addColorStop(0, hexA(bc, 0.5 * ba)); bg2.addColorStop(1, hexA(bc, 0)); ctx.fillStyle = bg2; ctx.fillRect(bx - 26, by - 26, 52, 52);
          ctx.fillStyle = hexA(bc, 0.6 + 0.4 * ba); ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, 6.283); ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
      }
      // snow (Christmas)
      if (E.flakes.length) { ctx.fillStyle = "#FFFFFF";
        for (i = 0; i < E.flakes.length; i++) { var f = E.flakes[i]; f.y += f.v * dt; f.x += Math.sin(t * 0.8 + f.s) * 12 * dt; if (f.y > h + 4) { f.y = -6; f.x = Math.random() * w; } ctx.globalAlpha = 0.35 + f.r / 5; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); } }
      // gold motes (Three Kings)
      if (E.motes.length) { ctx.fillStyle = "#F3DA9A";
        for (i = 0; i < E.motes.length; i++) { var mo = E.motes[i]; mo.y -= mo.v * dt; mo.x += Math.sin(t * 0.6 + mo.s) * 8 * dt; mo.a = Math.min(1, mo.a + dt * 0.5); if (mo.y < -6) { mo.y = h + 6; mo.x = Math.random() * w; } ctx.globalAlpha = mo.a * (0.3 + 0.4 * Math.sin(t + mo.s) * Math.sin(t + mo.s)); ctx.beginPath(); ctx.arc(mo.x, mo.y, mo.r, 0, 6.283); ctx.fill(); } }
      ctx.globalAlpha = 1;
      // the hills last, in front of everything (rockets rise from behind them); the camera tilts up off them
      ctx.drawImage(hills, 0, 0, hills.width, hills.height, 0, h - E.hh + (1 - cam) * 0 + cam * E.hh * 0.35, w, E.hh);
    };
    function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a.toFixed(3) + ")"; }
    return E;
  }

  /* ---------------- the celebration overlay ---------------- */
  var CUR = null;   // the moment playing now
  var COPY = {
    newyear: function (y) { return { label: "Happy New Year " + y + " - SnakeList celebration", kick: "SnakeList", greet: ["Happy", "New", "Year"], from: String(y - 1), to: String(y), logo: "newyear", sr: "Happy New Year " + y + "!" }; },
    xmas: function () { return { label: "Merry Christmas from SnakeList", kick: "SnakeList", greet: ["Merry", "Christmas!"], logo: "xmas", sr: "Merry Christmas!" }; },
    kings: function () { return { label: "Happy Three Kings Day from SnakeList", kick: "Dia de Reis", greet: ["Happy", "Three", "Kings", "Day!"], logo: "kings", sr: "Happy Three Kings Day!" }; }
  };
  function wordmark(id) {
    try { if (W.SL_LOGO && W.SL_LOGO.wordmark) return W.SL_LOGO.wordmark(id, "sn-wm"); } catch (e) {}
    try { if (W.SL_MARK && W.SL_MARK.svg) return '<p class="sl-title sn-wm"><span class="sl-titletext">' + W.SL_MARK.svg({ hat: id }) + "nake<em>List</em></span></p>"; } catch (e) {}
    return '<p class="sl-title sn-wm"><span class="sl-titletext">SnakeList</span></p>';
  }
  /* play(kind, mode): mode "midnight" (the page was open at zero: starts at the transformation), "visit" (1 January,
     the full piece), "replay" (by choice, the full piece), "opening" (the short New Year opening), "preview" */
  function play(kind, mode, done) {
    if (CUR) CUR.finish(true);
    var x = stage(), year = x && x.year ? x.year : new Date(now()).getFullYear() + 1;
    if (kind === "newyear" && x && x.stage !== "ny-countdown" && x.year) year = x.year;
    if (kind === "newyear" && x && (x.stage === "ny-day" || x.stage === "kings-countdown" || x.stage === "kings-day")) year = x.year;
    var C = COPY[kind](year), still = calm(), opening = mode === "opening";
    var ov = D.createElement("div"); ov.className = "sn-ov sn-k-" + kind + (still ? " sn-still" : "") + (opening ? " sn-opening" : "") + (PV ? " sn-pv" : "");
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", C.label);
    var digits = "";
    if (kind === "newyear" && !opening) digits = '<div class="sn-year" aria-hidden="true">' + C.from.slice(0, -1).split("").map(function (d) { return '<span class="sn-d">' + d + "</span>"; }).join("") +
      '<span class="sn-d sn-last"><i class="sn-o">' + C.from.slice(-1) + '</i><i class="sn-n">' + C.to.slice(-1) + '</i></span><span class="sn-ex">!</span></div>';
    ov.innerHTML = '<canvas class="sn-cv" aria-hidden="true"></canvas><div class="sn-vig" aria-hidden="true"></div>' +
      '<div class="sn-c"><p class="sn-kick">' + esc(C.kick) + "</p>" +
      (opening ? '<p class="sn-greet sn-open-t"><span class="sn-w">Countdown</span> <span class="sn-w">to</span> <span class="sn-w">' + esc(String(year)) + "</span></p>"
        : '<p class="sn-greet">' + C.greet.map(function (g) { return '<span class="sn-w">' + esc(g) + "</span>"; }).join(" ") + "</p>") +
      digits + '<div class="sn-logo">' + wordmark(C.logo) + "</div></div>" +
      '<div class="sn-ctl">' + (PV ? '<span class="sn-pvtag">Preview &middot; nothing is saved</span>' : "") +
      '<button type="button" class="sn-snd" aria-pressed="' + (store.get("sound") === "on") + '"></button><button type="button" class="sn-skip">Skip</button></div>' +
      '<p class="sn-sr" aria-live="polite"></p>';
    // the wordmark wears only its own season's dress (no Christmas stocking on the New Year / Three Kings logo)
    if (C.logo !== "xmas") { [].forEach.call(ov.querySelectorAll(".sn-logo .xm-stk"), function (n) { n.remove(); }); [].forEach.call(ov.querySelectorAll(".sn-logo .xm-has-stk"), function (n) { n.classList.remove("xm-has-stk"); }); }
    [].forEach.call(ov.querySelectorAll(".sn-logo [id]"), function (n) { n.removeAttribute("id"); });
    D.body.appendChild(ov);
    H.classList.add("sn-playing");
    var cv = ov.querySelector(".sn-cv"), E = still ? null : Engine(cv, kind), sr = ov.querySelector(".sn-sr"), snd = ov.querySelector(".sn-snd"), skip = ov.querySelector(".sn-skip");
    function sndLabel() { var on = store.get("sound") === "on"; snd.textContent = on ? "Sound on" : "Sound off"; snd.setAttribute("aria-pressed", String(on)); }
    sndLabel();
    snd.addEventListener("click", function () { store.set("sound", store.get("sound") === "on" ? "off" : "on"); sndLabel(); if (store.get("sound") === "on") chime([660], 0.03); });
    var prevFocus = D.activeElement; setTimeout(function () { try { skip.focus({ preventScroll: true }); } catch (e) {} }, 60);
    // the score: [time (s), what]
    var T = [], set = function (t, f) { T.push([t, f, false]); };
    var cls = function (c) { return function () { ov.classList.add(c); }; };
    var start0 = 0, raf = 0, ended = false, END;
    var fireRate = 0, nextFire = 0;
    if (opening) {
      // dark sky -> a few fireworks -> the New Year logo -> the window opens with the countdown (about 6 s)
      set(0, cls("sn-in")); set(0.6, function () { fireRate = 0.9; });
      set(1.4, cls("sn-logo-in")); set(2.4, cls("sn-greet-in")); set(4.6, function () { fireRate = 0; }); END = 6.2;
    } else if (kind === "newyear") {
      var start = mode === "midnight" ? 5.4 : 0;
      set(0, cls("sn-in"));
      set(0.4, function () { if (E) E.camY = 0; });
      set(1.0, function () { fireRate = 0.55; });
      set(2.6, cls("sn-year-in"));
      set(6.8, function () { morph(); });
      set(9.2, function () { ov.classList.add("sn-year-done"); chime(); sr.textContent = String(year); });
      set(9.6, function () { fireRate = 2.0; });
      set(12.0, function () { fireRate = 3.0; ov.classList.add("sn-greet-in"); sr.textContent = C.sr; });
      set(13.4, cls("sn-ex-in"));
      set(15.4, function () { fireRate = 1.2; ov.classList.add("sn-logo-in"); });
      set(18.6, function () { fireRate = 0; });
      END = 21.0;
      if (start) { start0 = start; T.forEach(function (e) { if (e[0] < start) { e[2] = true; if (e[0] !== 6.8 && e[0] !== 1.0) e[1](); } }); fireRate = 1.2; ov.classList.add("sn-from-mid"); }
    } else if (kind === "xmas") {
      set(0, cls("sn-in")); set(0.2, function () { if (E) E.snow(phone() ? 70 : 140); });
      set(1.2, function () { ov.classList.add("sn-greet-in"); chime([523, 659, 784, 1047], 0.04); sr.textContent = C.sr; });
      set(3.6, cls("sn-logo-in")); END = 10.5;
    } else {
      set(0, cls("sn-in")); set(0.3, function () { if (E) { E.goldMotes(phone() ? 40 : 80); } });
      set(1.4, function () { ov.classList.add("sn-greet-in"); chime([587, 880, 1175], 0.04); sr.textContent = C.sr; });
      set(3.8, cls("sn-logo-in")); END = 11.0;
    }
    function morph() {
      var last = ov.querySelector(".sn-last");
      ov.classList.add("sn-morph");
      if (!E || !last) { ov.classList.add("sn-swap"); return; }
      var r = last.getBoundingClientRect(), cs = getComputedStyle(last);
      var font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      E.morphStart(C.from.slice(-1), C.to.slice(-1), { left: r.left, top: r.top, width: r.width, height: r.height }, font, 2.4);
      setTimeout(function () { ov.classList.add("sn-swap"); }, 1500);
    }
    if (still) {
      // reduce motion: still frames that cross-fade - "2026", then "2027", the greeting and the logo, about 8 s
      T = []; ov.classList.add("sn-in");
      if (kind === "newyear" && !opening) { set(0.2, cls("sn-year-in")); set(2.2, function () { ov.classList.add("sn-morph", "sn-swap", "sn-year-done"); sr.textContent = String(year); }); set(3.6, function () { ov.classList.add("sn-greet-in", "sn-ex-in"); sr.textContent = C.sr; }); set(4.6, cls("sn-logo-in")); END = 9; }
      else { set(0.3, function () { ov.classList.add("sn-greet-in"); sr.textContent = C.sr; }); set(1.4, cls("sn-logo-in")); END = opening ? 4 : 7; }
      drawStill(cv, kind);
    }
    // the score's clock: the sum of the frames' (clamped) durations - so a hidden tab, a stalled frame or a changed
    // device clock never makes the piece jump ahead; it simply continues where it was
    var EL = start0, lastNow = Date.now(), slowS = [];
    function frame() {
      if (ended) return;
      var tn = Date.now(), dms = Math.max(0, Math.min(100, tn - lastNow)); lastNow = tn;
      if (D.hidden) { frame.prev = 0; raf = requestAnimationFrame(frame); return; }
      if (!frame.prev) frame.prev = tn;
      EL += dms / 1000; var el = EL, ts = tn;
      for (var i = 0; i < T.length; i++) if (!T[i][2] && el >= T[i][0]) { T[i][2] = true; try { T[i][1](); } catch (e) {} }
      if (E) {
        if (fireRate > 0 && el >= nextFire && E.rockets.length < 5) { E.launch(); nextFire = el + (1 / fireRate) * (0.6 + Math.random() * 0.8); }
        E.camY = Math.min(1, el / 9);   // the slow tilt up, over the first nine seconds
        var w0 = performance.now(); E.step(Math.min(0.05, dms / 1000), el); FPS.push(performance.now(), performance.now() - w0);
        if (!E.lite && el > 1.5) { slowS.push(tn - (frame.prev || tn)); if (slowS.length >= 45) { var q = slowS.sort(function (a, b) { return a - b; })[22]; slowS = []; if (q > 62) E.lighten(); } }
        frame.prev = tn;
      }
      if (el >= END) { finish(false); return; }
      raf = requestAnimationFrame(frame);
    }
    function onVis() { lastNow = Date.now(); }
    D.addEventListener("visibilitychange", onVis);
    function onResize() { if (E) E.size(); else drawStill(cv, kind); }
    W.addEventListener("resize", onResize);
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); finish(true); } }
    D.addEventListener("keydown", onKey, true);
    skip.addEventListener("click", function () { finish(true); });
    function finish(skipped) {
      if (ended) return; ended = true; cancelAnimationFrame(raf);
      D.removeEventListener("visibilitychange", onVis); W.removeEventListener("resize", onResize); D.removeEventListener("keydown", onKey, true);
      ov.classList.add("sn-out"); H.classList.remove("sn-playing");
      setTimeout(function () { ov.remove(); }, still || skipped ? 350 : 1200);
      if (CUR === api) CUR = null;
      STATS.played++; if (skipped) STATS.skipped++;
      try { if (prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true }); } catch (e) {}
      if (done) try { done(skipped ? "skipped" : "done"); } catch (e) {}
    }
    var api = CUR = { finish: finish, kind: kind, mode: mode, el: ov, engine: E, count: function () { return E ? E.count() : 0; }, max: E ? E.max : 0 };
    if (E) E.camY = 0;
    raf = requestAnimationFrame(frame);
    if (still) { /* no animation loop needed beyond the score */ }
    STATS.last = kind + ":" + mode;
    return api;
  }
  // reduce motion: one still frame - the night sky, stars, the hills and a few still bursts
  function drawStill(cv, kind) {
    var P = PAL[kind], w = W.innerWidth, h = W.innerHeight, dpr = Math.min(W.devicePixelRatio || 1, 1.5), x = cv.getContext("2d");
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px"; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, P.sky[0]); g.addColorStop(0.6, P.sky[1]); g.addColorStop(1, P.sky[2]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    var s = 3, r = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (var i = 0; i < 160; i++) { x.globalAlpha = 0.3 + r() * 0.6; x.fillStyle = "#F4F1E6"; x.beginPath(); x.arc(r() * w, r() * h * 0.8, 0.5 + r(), 0, 6.283); x.fill(); }
    if (kind === "newyear") [[0.2, 0.22, "#E8C77E"], [0.8, 0.18, "#C9D3E0"], [0.64, 0.32, "#4DBB86"]].forEach(function (b) {
      x.strokeStyle = b[2]; x.globalAlpha = 0.7; x.lineWidth = 1.4; for (var k = 0; k < 18; k++) { var a = k / 18 * 6.283, R = Math.min(w, h) * 0.09; x.beginPath(); x.moveTo(w * b[0] + Math.cos(a) * R * 0.3, h * b[1] + Math.sin(a) * R * 0.3); x.lineTo(w * b[0] + Math.cos(a) * R, h * b[1] + Math.sin(a) * R); x.stroke(); }
    });
    x.globalAlpha = 1; x.fillStyle = P.near; x.beginPath(); x.moveTo(0, h); for (var k2 = 0; k2 <= 20; k2++) x.lineTo(w * k2 / 20, h * (0.86 + 0.03 * Math.sin(k2))); x.lineTo(w, h); x.fill();
  }

  /* ---------------- the final ten seconds ---------------- */
  var TEN = null, tenN = -1;
  function tenKind(st) {
    if (!st || !(st.left > 0)) return "";
    if (st.kind === "season" && st.stage === "ny-countdown") return EV.newYear || otherShow() ? "" : "newyear";   // (the older New Year preview theme has its own 10 s)
    if (st.kind === "season" && st.stage === "kings-countdown") return "kings";
    var x = EV.seasonStage(st.now);
    if (x && x.stage === "xmas-countdown" && x.xmas && Math.abs(st.target - x.xmas) < 1000) return "xmas";
    return "";
  }
  function finalTen(st) {
    var k = tenKind(st), n = st ? Math.floor(st.left / SEC) : 99;   // (floor, like the box's own seconds - the two never disagree)
    if (!k || n > 10 || n < 1 || D.hidden || CUR) { if (TEN) { TEN.remove(); TEN = null; tenN = -1; H.classList.remove("sn-ten-on"); } return; }
    var b = busy();
    if (!TEN) {
      TEN = D.createElement("div"); TEN.setAttribute("role", "status"); TEN.setAttribute("aria-live", "polite"); TEN.setAttribute("aria-atomic", "true");
      TEN.innerHTML = '<div class="sn-ten-sky" aria-hidden="true"></div><div class="sn-ten-c"><span class="sn-ten-k"></span><b class="sn-ten-n"></b></div>';
      D.body.appendChild(TEN);
    }
    TEN.className = "sn-ten sn-k-" + k + (b ? " sn-ten-small" : "") + (calm() ? " sn-still" : "") + (n <= 3 ? " sn-ten-last" : "");
    H.classList.toggle("sn-ten-on", !b);
    var lab = k === "newyear" ? "Seconds to " + (st.season ? st.season.year : "") : k === "kings" ? "Seconds to Three Kings Day" : "Seconds to Christmas Day";
    var kk = TEN.querySelector(".sn-ten-k"); if (kk.textContent !== lab) kk.textContent = lab;
    TEN.style.setProperty("--sn-p", String((10 - n) / 10));
    if (n !== tenN) {
      tenN = n; var nb = TEN.querySelector(".sn-ten-n"); nb.textContent = n; nb.classList.remove("sn-tick"); void nb.offsetWidth; nb.classList.add("sn-tick");
      if (!b) tick();
    }
  }

  /* ---------------- the small invitation (when something else has the screen) ---------------- */
  var INV = null;
  function invite(kind, mode) {
    if (INV) INV.remove();
    var y = (stage() || {}).year || "";
    var t = kind === "newyear" ? "Happy New Year " + y + "!" : kind === "kings" ? "Happy Three Kings Day!" : "Merry Christmas!";
    INV = D.createElement("div"); INV.className = "sn-inv sn-k-" + kind; INV.setAttribute("role", "status");
    INV.innerHTML = '<span class="sn-inv-t">' + esc(t) + '</span><button type="button" class="sn-inv-go">Watch the celebration</button><button type="button" class="sn-inv-x" aria-label="Not now">' +
      '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>';
    D.body.appendChild(INV);
    INV.querySelector(".sn-inv-go").addEventListener("click", function () { var i = INV; INV = null; i.remove(); start(kind, mode); });
    INV.querySelector(".sn-inv-x").addEventListener("click", function () { var i = INV; INV = null; i.remove(); if (kind === "newyear" || mode === "visit") mark(kind, "skipped"); });
  }
  function seenKey(kind) { var x = stage() || {}; return "seen:" + kind + (x.year || ""); }
  function mark(kind, v) { store.set(seenKey(kind), v || "done"); }
  /* another New Year piece already playing (the older events/newyear.js preview theme, ny-live.js): never stack a second one -
     the visitor has had their celebration, so it counts as seen (Replay still plays this one by choice) */
  function otherShow() { return D.querySelector(".sl-ny-cel, .sl-ny-ten, .sl-nyl-layer"); }
  function start(kind, mode, done) {
    if (mode !== "replay" && mode !== "preview" && (otherShow() || (kind === "newyear" && EV.newYear))) { if (kind === "newyear" && mode !== "opening") mark(kind, "done"); return null; }
    var b = busy();
    if (b && mode !== "replay" && mode !== "preview") { invite(kind, mode); return null; }
    // (the Christmas Day and Three Kings Day visits are once too; 28 Dec 2026: so is Three Kings Day at midnight - it counts as that visitor's)
    var once = (kind === "newyear" && mode !== "opening") || mode === "visit" || (kind === "kings" && mode === "midnight");
    if (once) mark(kind, "started");
    return play(kind, mode, function (how) { if (once) mark(kind, how); if (done) done(how); });
  }

  /* ---------------- the watcher: zero crossings, the 1 January visit ---------------- */
  var lastSt = null, autoOn = false, visitWait = 0;
  function watch() {
    if (!autoOn) return;
    var st = null; try { st = EV.countdownState(); } catch (e) {}
    try { finalTen(st); } catch (e) {}
    // zero: the previous state was within the last ten seconds of a celebrated midnight, and it has just passed
    if (lastSt && st) {
      var k = tenKind(lastSt);
      if (k && lastSt.left <= 11 * SEC && st.now >= lastSt.target && st.now - lastSt.target < 8000) {
        if (k === "newyear") start("newyear", "midnight");
        else start(k, "midnight");
      }
    }
    lastSt = st && st.left > 0 ? st : null;
    // 1 January: every visitor once, after the opening, when nothing else has the screen (no invitation for this one:
    // it simply waits for a free moment - the opening, a quiz, the map - and never interrupts)
    var x = stage();
    // 25 December (owner, 25 Dec 2026): every visitor gets the Merry Christmas celebration (snow, warm lights) once, the same way
    if (x && x.stage === "xmas-day" && x.d26 - now() > 90 * 1000 && !CUR && !INV && !store.get(seenKey("xmas")) && !D.hidden) {   // (not in the last 90 s of the 25th: the New Year countdown takes over at midnight)
      if (busy()) visitWait = 0;
      else if (++visitWait >= 6) { visitWait = 0; start("xmas", "visit"); }
    }
    // 6 January (28 Dec 2026, owner: "on 6 Jan show the Three Kings Day celebration"): every visitor gets the Three Kings Day moment
    // (the star, gold motes, "Happy Three Kings Day!") once, the same way - its own saved state sl-season:seen:kings<year>
    if (x && x.stage === "kings-day" && x.end - now() > 90 * 1000 && !CUR && !INV && !store.get(seenKey("kings")) && !D.hidden) {
      if (busy()) visitWait = 0;
      else if (++visitWait >= 6) { visitWait = 0; start("kings", "visit"); }
    }
    if (x && x.stage === "ny-day" && !CUR && !INV && !store.get(seenKey("newyear")) && !D.hidden) {
      if (busy()) visitWait = 0;
      else if (++visitWait >= 6) { visitWait = 0; start("newyear", "visit"); }   // (free for about 1.5 s first)
    }
  }
  setInterval(watch, 250);

  /* ---------------- the preview interface ---------------- */
  var STAGES = [
    ["xmas-countdown", "Christmas countdown", "2026-12-20T18:00:00Z"],
    ["xmas-ten", "Final Christmas 10 s", "2026-12-24T23:59:47Z"],
    ["xmas-day", "Merry Christmas", "2026-12-25T10:00:00Z"],
    ["xmas-to-ny", "Christmas -> New Year", "2026-12-25T23:59:56Z"],
    ["ny-countdown", "New Year countdown", "2026-12-28T18:00:00Z"],
    ["ny-opening", "New Year opening", "2026-12-28T18:00:00Z"],
    ["ny-ten", "Final New Year 10 s", "2026-12-31T23:59:47Z"],
    ["ny-midnight", "2026 -> 2027", "2026-12-31T23:59:58Z"],
    ["ny-day", "Happy New Year (1 Jan visit)", "2027-01-01T14:00:00Z"],
    ["kings-countdown", "Three Kings countdown", "2027-01-03T12:00:00Z"],
    ["kings-day", "Three Kings Day (midnight)", "2027-01-05T23:59:52Z"],
    ["xmas-ending", "Christmas ending (7 Jan)", "2027-01-07T10:00:00Z"]
  ];
  function previewGo(id) {
    var s = STAGES.filter(function (x) { return x[0] === id; })[0]; if (!s) return;
    if (CUR) CUR.finish(true); if (INV) { INV.remove(); INV = null; }
    PV = PV || {}; PV.stage = id;
    try { sessionStorage.setItem("sl-season-pv-stage", id); Object.keys(sessionStorage).forEach(function (k) { if (/^sl-season-pv:seen/.test(k)) sessionStorage.removeItem(k); }); } catch (e) {}
    EV.seasonPreviewAt(EV.wallMs(s[2]));
    lastSt = null; autoOn = true;
    pvBar(id);
    if (id === "ny-opening") setTimeout(function () { play("newyear", "opening", function () { EV.openCountdown(); }); }, 400);
  }
  var BAR = null;
  function pvBar(id) {
    if (!BAR) {
      BAR = D.createElement("div"); BAR.className = "sn-pvbar"; BAR.setAttribute("role", "region"); BAR.setAttribute("aria-label", "Season preview");
      D.body.appendChild(BAR);
      BAR.addEventListener("change", function (e) { if (e.target.matches("select")) previewGo(e.target.value); });
      BAR.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        var a = b.getAttribute("data-a");
        if (a === "replay") play("newyear", "replay");
        else if (a === "restart") previewGo(PV.stage);
        else if (a === "min") BAR.classList.toggle("sn-pv-min");
        else if (a === "exit") { try { sessionStorage.removeItem("sl-season-pv-stage"); } catch (er) {} var u = new URL(location.href); u.searchParams.delete("season-preview"); location.replace(u.pathname + u.search + u.hash); }
      });
    }
    BAR.innerHTML = '<b>Season preview</b><span class="sn-pv-note">Pretend time &middot; nothing is saved or awarded</span>' +
      '<label><span class="sn-pv-l">Stage</span><select>' + STAGES.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === id ? " selected" : "") + ">" + esc(s[1]) + "</option>"; }).join("") + "</select></label>" +
      '<div class="sn-pv-b"><button type="button" data-a="restart">Restart stage</button><button type="button" data-a="replay">Play New Year celebration</button><button type="button" data-a="min">Hide</button><button type="button" data-a="exit">Exit preview</button></div>';
  }

  /* ---------------- FPS (for the performance check) ---------------- */
  var FPS = { t: [], w: [], push: function (ts, work) { this.t.push(ts); this.w.push(work || 0); if (this.t.length > 600) { this.t.shift(); this.w.shift(); } },
    work: function () { var a = this.w.slice().sort(function (x, y) { return x - y; }); return a.length ? { median: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1), n: a.length } : null; }, get: function (ms) { var e = this.t[this.t.length - 1], n = 0; for (var i = this.t.length - 1; i >= 0 && e - this.t[i] <= (ms || 2000); i--) n++; return n / ((ms || 2000) / 1000); }, reset: function () { this.t = []; this.w = []; } };
  var STATS = { played: 0, skipped: 0, last: "" };

  /* ---------------- API ---------------- */
  W.SL_SEASON = {
    run: function (what, opts) {
      what = String(what || "");
      if (what === "auto") { autoOn = true; return; }
      if (what === "replay") { autoOn = true; return play("newyear", "replay"); }
      if (what === "opening") { autoOn = true; store.set(seenKey("nyopen"), "1"); return play("newyear", "opening", function () { EV.openCountdown(); }); }
      if (what.indexOf("preview:") === 0) return previewGo(what.slice(8));
    },
    // events/countdown.js's own big 10 ... 1 stands aside while this file shows the season's final ten seconds
    ownsTen: function (st) { return autoOn && !!tenKind(st) && st.left < 11 * SEC; },
    play: play, start: start, busy: busy, stats: STATS, fps: FPS, preview: function () { return PV; },
    current: function () { return CUR; }, seen: function (k) { return store.get(seenKey(k || "newyear")); },
    stages: STAGES.map(function (s) { return s[0]; })
  };
})();
