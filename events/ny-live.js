/* SnakeList New Year moment (v7.09) - PUBLIC, for every visitor, only on the New Year logo's days.
   events/festival-logos.js fetches this file only while today's logo (events/festival-dates.js, Lisbon calendar:
   31 December - 5 January) is "newyear"; on every other day nothing here is loaded. Its look: events/ny-live.css
   (fetched here, next to this file).

   What it does - and nothing else:
     * the last ten seconds of the year: the countdown box (events/countdown.js) counts down all day and shows its own
       big 10 ... 1 (v6.51) - this file adds nothing then; only on a page without that countdown it shows calm numbers
       10 ... 1 of its own (they never catch a tap; the page keeps working under them).
     * midnight: a short, gentle fireworks show (canvas, about 8 s, capped particles, stops by itself) and a small
       "Happy New Year 2027!" card that closes itself. Once on the first visit after midnight (up to 5 January): a
       shorter show and the same card. Remembered on this device only (localStorage sl-ny-fx-seen:<year>).
     * reduced motion (the device setting, or SnakeList's Calm switch html.sl-calm): no fireworks and no movement -
       just the card.
     * no sound at all; nothing is sent anywhere; the card's "your list so far" line reads only the number this page
       already shows (#sl-seen-n, the visitor's own count) and is left out when it is 0.
   Midnight is the visitor's own (Settings > Time zone, else the device's - events/core.js EV.wallMs), the same moment
   the countdown box reaches zero (Eduardo, 30 Nov 2026: local midnight).
   Testing: ?logo-date=2026-12-31T23:59:45 (a Lisbon wall-clock time; the clock runs on from it, this tab only) - see
   events/festival-logos.js. ?ny-fx=again plays the first-visit show again. */
(function () {
  "use strict";
  if (window.SL_NYL) return;
  var D = document, H = D.documentElement, W = window;
  var LG = W.SL_LOGO; if (!LG || !LG.variantFor) return;
  var SRC = (D.currentScript && D.currentScript.src) || "";
  var ROOT = SRC ? SRC.replace(/ny-live\.js.*$/, "") : "events/";

  function now() { try { return LG.now ? LG.now() : Date.now(); } catch (e) { return Date.now(); } }
  function inWindow(t) { return LG.variantFor(t) === "newyear"; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function calm() { return !!((W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || H.classList.contains("sl-calm")); }

  // the year being welcomed: in December the next one, in January this one (Lisbon calendar, like the logo)
  var T0 = now(), LD = (LG.lisbonDate ? LG.lisbonDate(T0) : new Date(T0).toISOString().slice(0, 10)).split("-");
  var YEAR = +LD[1] === 12 ? +LD[0] + 1 : +LD[0];
  var SEEN = "sl-ny-fx-seen:" + YEAR;
  // midnight on 1 January in the visitor's own zone (events/core.js when the countdown is on the page, else this device)
  function midnight() {
    var E = W.SL_EVENTS;
    try { if (E && E.wallMs) return E.wallMs(YEAR + "-01-01T00:00:00Z"); } catch (e) {}
    return new Date(YEAR, 0, 1).getTime();
  }
  try { if (/[?&]ny-fx=again\b/.test(location.search)) { localStorage.removeItem(SEEN); var u = new URL(location.href); u.searchParams.delete("ny-fx"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } } catch (e) {}

  /* ---------------- its stylesheet ---------------- */
  (function () {
    if (D.getElementById("sl-nyl-css")) return;
    var l = D.createElement("link"); l.id = "sl-nyl-css"; l.rel = "stylesheet"; l.href = ROOT + "ny-live.css" + (SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "");
    (D.head || H).appendChild(l);
  })();
  H.classList.add("sl-nyl");

  /* ---------------- the overlay (never catches a tap) ---------------- */
  var box = null, sr = null;
  function layer() {
    if (box && box.isConnected) return box;
    box = D.createElement("div"); box.className = "sl-nyl-layer"; box.setAttribute("aria-hidden", "true");
    D.body.appendChild(box);
    if (!sr) { sr = D.createElement("p"); sr.className = "sl-nyl-sr"; sr.setAttribute("aria-live", "polite"); D.body.appendChild(sr); }
    return box;
  }
  function say(t) { layer(); if (sr) sr.textContent = t; }

  /* ---------------- the last ten seconds ---------------- */
  var numEl = null, lastN = -1;
  function showNumber(n) {
    if (n === lastN) return; lastN = n;
    var L = layer();
    if (!numEl) { numEl = D.createElement("div"); numEl.className = "sl-nyl-num"; L.appendChild(numEl); H.classList.add("sl-nyl-final"); say("Ten seconds to " + YEAR + "."); }
    numEl.innerHTML = '<span class="sl-nyl-n' + (calm() ? "" : " sl-nyl-pop") + '">' + n + '</span><small>seconds to ' + YEAR + "</small>";
  }
  function hideNumber() { if (numEl) { numEl.remove(); numEl = null; } H.classList.remove("sl-nyl-final"); }

  /* ---------------- the greeting card ---------------- */
  var card = null, cardTimer = 0;
  function seenCount() { var e = D.getElementById("sl-seen-n"), n = e ? parseInt(String(e.textContent).replace(/[^\d]/g, ""), 10) : 0; return isFinite(n) ? n : 0; }
  function greet(ms) {
    if (card) return;
    var n = seenCount();
    card = D.createElement("div"); card.className = "sl-nyl-card"; card.setAttribute("role", "status");
    card.innerHTML = '<div class="sl-nyl-ct"><p class="sl-nyl-k">SnakeList</p><p class="sl-nyl-h">Happy New Year <b>' + YEAR + "</b>!</p>" +
      '<p class="sl-nyl-p">Thank you for exploring snakes with us. May ' + YEAR + " bring you many new sightings.</p>" +
      (n > 0 ? '<p class="sl-nyl-me">Your list so far: <b>' + n.toLocaleString("en-GB") + "</b> snake" + (n === 1 ? "" : "s") + " seen</p>" : "") +
      '</div><button type="button" class="sl-nyl-x" aria-label="Close the New Year message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    D.body.appendChild(card);
    card.querySelector(".sl-nyl-x").addEventListener("click", closeCard);
    requestAnimationFrame(function () { if (card) card.classList.add("sl-nyl-in"); });
    cardTimer = setTimeout(closeCard, ms || 12000);
  }
  function closeCard() {
    clearTimeout(cardTimer); if (!card) return;
    var c = card; card = null; c.classList.remove("sl-nyl-in"); c.classList.add("sl-nyl-out");
    setTimeout(function () { c.remove(); }, calm() ? 0 : 450);
  }

  /* ---------------- the fireworks: one canvas, capped, stops by itself ---------------- */
  var FX = null;
  // bright champagne, silver and emerald on a dark backdrop (dark theme, the cover photo); deeper gold, emerald, navy and
  // ruby on the light page, where pale sparks would vanish - so the page never has to be darkened for them to show
  var COLS_DARK = [["#FFF2BD", "#F2C94C"], ["#FFFFFF", "#C9D1DC"], ["#D9F7C9", "#5FBF56"], ["#FFE6A8", "#E0A93A"], ["#E4FFF1", "#2F9E6E"]];
  var COLS_LIGHT = [["#E3A72E", "#A86F0E"], ["#2F9E6E", "#17683F"], ["#3F5CB0", "#1F3270"], ["#D0566F", "#93263D"], ["#E3A72E", "#17683F"]];
  function darkBack() {
    if (H.getAttribute("data-sl-theme") === "dark") return true;
    try { var e = D.elementFromPoint(W.innerWidth / 2, W.innerHeight * 0.3); return !!(e && e.closest && e.closest(".sl-hero, .intro, .sl-cabin, .xa-hero")); } catch (x) { return false; }
  }
  function fireworks(dur) {
    if (calm() || FX) return;
    var L = layer(), cv = D.createElement("canvas"); cv.className = "sl-nyl-cv"; L.appendChild(cv);
    var ctx = cv.getContext("2d"); if (!ctx) { cv.remove(); return; }
    var phone = Math.min(W.innerWidth, W.innerHeight) < 600;
    var MAXP = phone ? 160 : 320, dpr = Math.min(W.devicePixelRatio || 1, phone ? 1.5 : 2);
    var w = 0, h = 0, DARK = darkBack(), COLS = DARK ? COLS_DARK : COLS_LIGHT, MODE = DARK ? "lighter" : "source-over";
    H.classList.toggle("sl-nyl-dark", DARK);
    function size() { w = W.innerWidth; h = W.innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); W.addEventListener("resize", size);
    var rockets = [], sparks = [], t0 = performance.now(), last = t0, nextLaunch = t0 + 150, raf = 0, stopped = false;
    H.classList.add("sl-nyl-show");
    function launch() {
      var c = COLS[(Math.random() * COLS.length) | 0];
      rockets.push({ x: w * (0.18 + Math.random() * 0.64), y: h + 8, vy: -(h * (0.95 + Math.random() * 0.35)), ty: h * (0.14 + Math.random() * 0.26), c: c, px: 0, py: 0 });
    }
    function burst(r) {
      var room = MAXP - sparks.length; if (room < 12) return;
      var n = Math.min(room, phone ? 40 : 64), sp = Math.min(w, h) * (phone ? 0.62 : 0.52), ring = Math.random() < 0.35;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + Math.random() * 0.12, v = sp * (ring ? 0.92 + Math.random() * 0.1 : 0.35 + Math.random() * 0.7);
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: 0.55 + Math.random() * 0.35, c: Math.random() < 0.5 ? r.c[0] : r.c[1], px: r.x, py: r.y });
      }
    }
    function frame(ts) {
      if (stopped) return;
      var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      var el = ts - t0;
      if (el < dur && ts >= nextLaunch && rockets.length < 3) { launch(); nextLaunch = ts + (phone ? 620 : 480) + Math.random() * 380; }
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = MODE; ctx.lineCap = "round";
      for (var i = rockets.length - 1; i >= 0; i--) {
        var r = rockets[i]; r.px = r.x; r.py = r.y; r.y += r.vy * dt; r.vy *= 0.985;
        ctx.strokeStyle = DARK ? "rgba(255,240,200,.85)" : "rgba(168,111,14,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r.px, r.py + 10); ctx.lineTo(r.x, r.y); ctx.stroke();
        if (r.y <= r.ty) { burst(r); rockets.splice(i, 1); }
      }
      for (var j = sparks.length - 1; j >= 0; j--) {
        var s = sparks[j]; s.px = s.x; s.py = s.y;
        s.vx *= 0.965; s.vy = s.vy * 0.965 + h * 0.10 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.decay * dt;
        if (s.life <= 0) { sparks.splice(j, 1); continue; }
        // a soft halo, then the bright spark (two strokes - no canvas blur filters, which are slow on phones)
        // (the tail is the last ~70 ms of its flight, so fast sparks streak and slow ones fade as points)
        var al = Math.max(0, Math.min(1, s.life * 1.25)), tx = s.x - s.vx * 0.07, ty = s.y - s.vy * 0.07;
        ctx.strokeStyle = s.c; ctx.globalAlpha = al * (DARK ? 0.22 : 0.16); ctx.lineWidth = phone ? 6 : 7;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.globalAlpha = al; ctx.lineWidth = phone ? 2.2 : 2.6;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (el >= dur && !rockets.length && !sparks.length) return stop();
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      if (stopped) return; stopped = true; cancelAnimationFrame(raf); W.removeEventListener("resize", size);
      H.classList.remove("sl-nyl-show"); cv.remove(); FX = null; W.SL_NYL.stats.stops++;
    }
    FX = { stop: stop, count: function () { return sparks.length + rockets.length; }, max: MAXP };
    W.SL_NYL.stats.shows++;
    launch(); launch();   // two straight away, so the sky answers the moment itself
    raf = requestAnimationFrame(frame);
    // a hard stop, whatever happens (a tab in the background pauses requestAnimationFrame)
    setTimeout(stop, dur + 6000);
  }
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && (FX || card)) { if (FX) FX.stop(); closeCard(); } });
  D.addEventListener("visibilitychange", function () { if (D.hidden && FX) FX.stop(); });

  /* ---------------- the countdown box's own burst at zero ---------------- */
  // events/countdown.js shows "Happy New Year!" over the box at zero (3.6 s) while its digits already count on to the next
  // Christmas - the words sat on top of the numbers. For the New Year burst only, the digits, their label and date fade
  // out while it plays and come back after it (CSS: html.sl-nyl-burst in ny-live.css). The Christmas burst is untouched.
  var hooked = false, burstT = 0;
  function hook() {
    var E = W.SL_EVENTS; if (hooked || !E || !E.on) return;
    hooked = true;
    E.on("countdown-zero", function (t) {
      if (!/new year/i.test(String(t || ""))) return;
      H.classList.add("sl-nyl-burst"); clearTimeout(burstT);
      burstT = setTimeout(function () { H.classList.remove("sl-nyl-burst"); }, 3000);
    });
  }

  /* ---------------- when ---------------- */
  var played = false, timer = 0;
  function play(kind) {
    if (played) return; played = true; ls(SEEN, "1"); hideNumber();
    say("Happy New Year " + YEAR + "!");
    fireworks(kind === "midnight" ? 8000 : 4200);
    greet(kind === "midnight" ? 14000 : 10000);
  }
  function ready() { return !!(W.__introDone || !D.querySelector(".intro-box")) && !!D.body; }
  function check() {
    clearTimeout(timer); hook();
    var t = now(), mid = midnight(), left = mid - t;
    H.classList.toggle("sl-nyl-eve", left > 0 && inWindow(t));   // newyear2-p18: New Year's Eve (the box's New Year digits, ny-live.css)
    if (!inWindow(t) && left > 0) return;                         // (the window ended / not begun - nothing more)
    if (left > 0) {
      // the countdown box (events/countdown.js) already shows its own big 10 ... 1 for every visitor (v6.51, Eduardo) -
      // these numbers are only a stand-in for a page without it
      if (left <= 10000 && ready() && !(W.SL_EVENTS && W.SL_EVENTS.finalTenEl)) showNumber(Math.ceil(left / 1000));
      // sleep until the last ten seconds (re-checked at least once a minute: a tab that slept, a changed clock)
      timer = setTimeout(check, left > 11000 ? Math.min(60000, left - 10500) : Math.max(30, (left % 1000) + 5));
      return;
    }
    hideNumber();
    if (played || D.hidden || !ready()) { if (!played) timer = setTimeout(check, 1000); return; }
    if (!inWindow(t)) return;
    if (ls(SEEN) === "1") return;                                 // already celebrated on this device
    // season-p24: the countdown's season moments (events/season.js via events/countdown.js EV.seasonFx) celebrate
    // midnight and the 1 January visit for every visitor - this smaller show stands aside so nothing plays twice
    if (W.SL_EVENTS && W.SL_EVENTS.seasonFx) return;
    play(-left < 10 * 60000 ? "midnight" : "visit");
  }
  D.addEventListener("visibilitychange", function () { if (!D.hidden) check(); });

  W.SL_NYL = {
    year: YEAR, midnight: midnight, check: check,
    play: function (k) { played = false; play(k || "visit"); },  // for testing / a replay by hand
    stop: function () { if (FX) FX.stop(); closeCard(); hideNumber(); },
    running: function () { return !!FX; }, particles: function () { return FX ? FX.count() : 0; }, maxParticles: function () { return FX ? FX.max : 0; },
    stats: { shows: 0, stops: 0 }
  };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", check); else check();
})();
