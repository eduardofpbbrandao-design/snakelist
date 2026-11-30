/* SnakeList events preview - New Year 2026-2027 (preview key "newyear", tools/previews.js).
   Loaded with the other events modules (tools/events_loader.js loads them when the "events" OR the "newyear" preview
   is on); it only does anything while the "newyear" preview is on and the New Year event (config.js newyear2027)
   hasn't ended. It is a PREVIEW: nothing here unlocks anything, and the event's own dates (config.js) decide when
   the New Year event itself counts - this module never makes it active for the public.

   Its own look (round 2, Eduardo 2026-11-30): midnight navy, champagne gold, silver, soft white and a little purple -
   an elegant, sparkling evening, not a recolour of Christmas. Reusing the events infrastructure (theme tokens
   .sl-ev-t-newyear, the countdown's clock EV.clock, EV.panel, EV.time, EV.reducedMotion):
     * the page in the New Year theme (html.sl-ny); the Christmas cover decorations step aside (the Christmas Cabin,
       Advent rewards and collection all stay - nothing is removed). SnakeList's little snake (the logo's S) wears a
       party hat - that is the page's own branding component (window.SL_MARK in snakelist-synced.html), which
       follows html.sl-ny by itself
     * "HAPPY NEW YEAR 2026–2027!" above the SnakeList logo, between two little snakes in party hats
     * a New Year card above the tabs: a strong countdown to 1 January 2027 00:00 in the viewer's own time zone,
       fireworks inside the card only, the New Year rewards and achievements with their progress, the Midnight
       Lounge (events/lounge.js, loaded only here) and a reminder that the Christmas rewards are kept
     * the final ten seconds: a big, calm 10 ... 1 in the middle of the screen (it never takes clicks)
     * at midnight (while the page is open) a short celebration with fireworks - skippable (button, Escape), shown
       once per browser; with reduce motion it is still (no rockets, no shimmer). "Play the midnight moment" shows
       it any time.
   The time is the server-checked time (EV.time) once known, else the device clock (display only - nothing unlocks).
   A future event's theme = its own tokens (.sl-ev-t-<theme>) + a module like this one. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.pub) return;
  var D = document, esc = EV.esc, ic = EV.art.icon, H = D.documentElement;
  var E = EV.event("newyear2027"); if (!E) return;
  var KEY = "newyear", SEEN = "sl-ny-midnight-seen:2027";
  var SRC = (D.currentScript && D.currentScript.src) || "";
  function on() {
    try { if (window.SL_PREVIEWS && SL_PREVIEWS.on) return SL_PREVIEWS.on(KEY); if (window.SL_PREVIEW_ON) return !!SL_PREVIEW_ON(KEY); return localStorage.getItem("sl-art-preview-" + KEY) === "1"; } catch (e) { return false; }
  }
  function now() { return EV.time.display(); }
  // midnight, 1 January 2027, in this viewer's own time zone
  function midnight() { return new Date(2027, 0, 1, 0, 0, 0).getTime(); }
  function tz() { return EV.tzName ? EV.tzName() : ""; }
  function active(t) { return on() && t < EV.ms(E.end); }

  /* ---------------- the palette (also in events.css, .sl-ev-t-newyear) ---------------- */
  var NY = { navy: "#0A1230", navy2: "#16204D", gold: "#E6CF97", gold2: "#B8965A", silver: "#CDD5E1", white: "#FBF8F1", violet: "#8E7CD6" };
  EV.nyPalette = NY;

  /* ---------------- art: SnakeList's little snake (the logo's S) in a party hat ----------------
     The hat itself belongs to the page's branding component (window.SL_MARK): it is drawn inside the logo symbol
     #mark-snake and shown with --sl-ph-o. Here it is switched on for these snakes, in gold or silver. */
  var hatN = 0;
  function ownHat(cx, cy, s, rot, c1, c2) {   // only for a page without SL_MARK (an older copy of the app)
    var g = "sl-ny-h" + (++hatN);
    return '<g transform="translate(' + cx + " " + cy + ") rotate(" + rot + ") scale(" + s + ')"><defs><linearGradient id="' + g + '" x1="0" x2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<path d="M-17 0L0-44 17 0Z" fill="url(#' + g + ')"/><path d="M-11.5-14.5L8-30M-6-29.5L4.5-38M-15.5-4.5L14.5-21" stroke="#FFF8ED" stroke-width="3.2" stroke-linecap="round" opacity=".85"/>' +
      '<ellipse cx="0" cy="0" rx="18.5" ry="4.6" fill="#C9D3DE"/><circle cx="0" cy="-45" r="6" fill="#FFF8ED"/></g>';
  }
  function partySnake(flip, c1, c2) {
    var mk = window.SL_MARK && SL_MARK.ready && SL_MARK.ready();
    var st = mk ? ' style="--sl-ph-o:1;--xm-hat-o:0;--sl-ph-a:' + c1 + ";--sl-ph-b:" + c2 + '"' : "";
    return '<svg class="sl-ny-snake' + (flip ? " r" : "") + '" viewBox="-26 -40 162 188" aria-hidden="true"' + st + '><g' + (flip ? ' transform="translate(110 0) scale(-1 1)"' : "") + '><use href="#mark-snake"></use>' +
      (mk ? "" : ownHat(84, 26, 1, 14, c1, c2)) + "</g></svg>";
  }
  EV.art.partySnake = partySnake;
  var GOLD = [NY.gold, NY.gold2], SILV = ["#E4E9F0", "#8E9BAE"];

  /* ---------------- the banner above the logo ---------------- */
  var TOP = null;
  function sparkles(n) { var s = ""; for (var i = 0; i < n; i++) s += '<i style="--x:' + ((i * 37 + 11) % 100) + "%;--y:" + ((i * 53 + 7) % 100) + "%;--d:" + (i * .37 % 2.4).toFixed(2) + 's"></i>'; return s; }
  function topBanner() {
    var h1 = D.querySelector(".sl-header .sl-title"); if (!h1) return;
    if (!TOP) {
      TOP = D.createElement("div"); TOP.className = "sl-ny-top"; TOP.setAttribute("role", "note");
      TOP.innerHTML = partySnake(false, GOLD[0], GOLD[1]) +
        '<p><span class="sl-ny-say" aria-hidden="true">HAPPY NEW YEAR!</span><b>HAPPY NEW YEAR 2026&ndash;2027!</b><span class="sl-ny-spk" aria-hidden="true">' + sparkles(9) + "</span></p>" +
        partySnake(true, SILV[0], SILV[1]);
    }
    if (TOP.nextElementSibling !== h1) h1.parentNode.insertBefore(TOP, h1);
  }

  /* ---------------- fireworks, drawn on one small canvas (inside the card, the celebration or the Lounge) ----------------
     Gold, champagne, silver, soft white and a little violet; short glowing trails and a slow glitter. Light: one
     canvas, at most ~700 sparks, stopped while the tab is hidden or the host is off screen; with reduce motion a
     few bursts drawn once, standing still. opt.area(W, H) -> [x0, x1, yTop, yBottom] keeps rockets in a region. */
  var COLS = ["#F1DDA8", "#E6CF97", "#D4B06A", "#E4E9F0", "#FBF8F1", "#B9ACEB", "#8E7CD6"];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function fireworks(host, opt) {
    opt = opt || {};
    var c = D.createElement("canvas"); c.className = "sl-ny-fw" + (opt.cls ? " " + opt.cls : ""); c.setAttribute("aria-hidden", "true");
    if (opt.before && opt.before.parentNode === host) host.insertBefore(c, opt.before); else host.appendChild(c);
    var g = c.getContext && c.getContext("2d"); if (!g) return { stop: function () {}, burst: function () {}, pause: function () {} };
    var W = 0, Hh = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5), parts = [], rockets = [], raf = 0, last = 0, next = 0, alive = true, paused = false, seen = true, rate = opt.rate || 2600;
    function area() { return opt.area ? opt.area(W, Hh) : [W * .12, W * .88, Hh * .14, Hh * .5]; }
    function size() { var r = host.getBoundingClientRect(); W = Math.max(1, r.width); Hh = Math.max(1, r.height); c.width = Math.round(W * dpr); c.height = Math.round(Hh * dpr); }
    function burst(x, y, big) {
      var n = big ? 70 : 44, col = pick(COLS), col2 = pick(COLS), ring = Math.random() < .3;
      for (var i = 0; i < n && parts.length < 700; i++) {
        var a = i / n * Math.PI * 2 + Math.random() * .08, v = (big ? 105 : 78) * (ring ? .92 + Math.random() * .1 : .5 + Math.random() * .55);
        parts.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.2 + Math.random() * .9, c: i % 3 ? col : col2, gl: Math.random() < .35 });
      }
    }
    function launch(big) { var a = area(); rockets.push({ x: a[0] + Math.random() * (a[1] - a[0]), y: Math.min(Hh + 4, a[3] + 60), ty: a[2] + Math.random() * (a[3] - a[2]) * .6, v: Hh * 1.05 + 120, big: big }); }
    function still() {     // reduce motion: a few bursts drawn once, standing still
      size(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      var a = area();
      [[.18, .5], [.5, .2], [.82, .55]].forEach(function (p, k) { var x = a[0] + (a[1] - a[0]) * p[0], y = a[2] + (a[3] - a[2]) * p[1];
        for (var i = 0; i < 28; i++) { var an = i / 28 * Math.PI * 2; g.strokeStyle = COLS[(k * 2 + i) % COLS.length]; g.globalAlpha = .6; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(x + Math.cos(an) * 7, y + Math.sin(an) * 7); g.lineTo(x + Math.cos(an) * 24, y + Math.sin(an) * 24); g.stroke(); } });
      g.globalAlpha = 1;
    }
    function frame(t) {
      raf = 0; if (!alive) return;
      var dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
      if (t > next) { launch(!!opt.big); next = t + rate * (.6 + Math.random() * .8); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh); g.lineCap = "round";
      for (var i = rockets.length - 1; i >= 0; i--) { var r = rockets[i]; r.y -= r.v * dt; g.globalAlpha = .85; g.strokeStyle = "#FBF8F1"; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 9); g.stroke(); if (r.y <= r.ty) { burst(r.x, r.y, r.big); rockets.splice(i, 1); } }
      for (i = parts.length - 1; i >= 0; i--) { var p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.px = p.x; p.py = p.y; p.vx *= .984; p.vy = p.vy * .984 + 34 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        var al = Math.max(0, 1 - p.life / p.max); if (p.gl && p.life > p.max * .45) al *= .4 + .6 * Math.abs(Math.sin(t / 60 + i));
        g.globalAlpha = al; g.strokeStyle = p.c; g.lineWidth = 1.8; g.beginPath(); g.moveTo(p.x - p.vx * .045, p.y - p.vy * .045); g.lineTo(p.x, p.y); g.stroke(); }
      g.globalAlpha = 1;
      if (!D.hidden && host.isConnected && !paused && seen) raf = requestAnimationFrame(frame); else last = 0;
    }
    function start() { if (!alive) return; size(); if (EV.reducedMotion()) { still(); return; } if (!raf && !paused && seen) { last = 0; next = 0; raf = requestAnimationFrame(frame); } }
    var ro = window.ResizeObserver ? new ResizeObserver(function () { size(); if (EV.reducedMotion()) still(); }) : null; if (ro) ro.observe(host);
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; if (seen) start(); }) : null; if (io) io.observe(host);
    function vis() { if (!D.hidden && alive) start(); }
    D.addEventListener("visibilitychange", vis);
    start();
    return {
      stop: function () { alive = false; if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); D.removeEventListener("visibilitychange", vis); c.remove(); },
      pause: function (p) { paused = !!p; if (p) { if (raf) cancelAnimationFrame(raf); raf = 0; g.clearRect(0, 0, c.width, c.height); parts = []; rockets = []; } else start(); },
      burst: function () { if (!EV.reducedMotion()) { launch(true); launch(true); } }
    };
  }
  EV.nyFireworks = fireworks;

  /* ---------------- the New Year rewards (the event's achievements and what they give) ---------------- */
  function nyItems() {
    var all = EV.seasonal && EV.seasonal.items ? EV.seasonal.items() : [];
    return all.filter(function (x) { return x.event === E.id; });
  }
  EV.nyItems = nyItems;
  var STATUS = { earned: "Earned", progress: "In progress", locked: "Not yet", coming: "From 31 Dec", gone: "Ended" };
  function rewardsHtml() {
    var it = nyItems(); if (!it.length) return "";
    var got = it.filter(function (x) { return x.status === "earned"; }).length;
    return '<div class="sl-ny-rw"><p class="sl-ny-rwh"><span>New Year rewards</span><small>' + got + " of " + it.length + " earned &middot; free for everyone</small></p><ul>" + it.map(function (x) {
      var pct = Math.round(100 * Math.min(x.have, x.goal) / x.goal);
      return '<li class="sl-ny-rwi is-' + x.status + " r-" + esc(x.rar) + '"><span class="sl-ny-rwic">' + ic(x.ic, 18) + '</span><span class="sl-ny-rwt"><b>' + esc(x.name) + "</b>" +
        "<small>" + esc(x.reward ? x.reward.text : x.note) + '</small><span class="sl-ny-meta"><span class="sl-ny-bar" role="progressbar" aria-label="' + esc(x.name) + '" aria-valuemin="0" aria-valuemax="' + x.goal + '" aria-valuenow="' + Math.min(x.have, x.goal) + '"><i style="width:' + pct + '%"></i></span>' +
        '<em class="sl-ny-st">' + (STATUS[x.status] || "") + "</em></span></span></li>";
    }).join("") + "</ul></div>";
  }

  /* ---------------- the New Year card above the tabs ---------------- */
  var CARD = null, FW = null, lastPhase = "", lastRw = "", rwAt = 0;
  function rewardsLine() {
    var s = EV.advent && EV.advent.stats ? EV.advent.stats() : null, n = s ? s.covered : 0;
    return n ? "Your Christmas rewards stay yours: " + n + " Advent door" + (n === 1 ? "" : "s") + " and everything in your collection." : "Your Christmas rewards and collection stay yours for good.";
  }
  var MOON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/><path d="M17 3l.6 1.4L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.6z" fill="currentColor"/></svg>';
  function cardHtml(t) {
    var left = midnight() - t, after = left <= 0, z = tz();
    return '<div class="sl-ny-in">' +
      '<div class="sl-ny-head"><span class="sl-ny-art">' + EV.art.event("newyear") + "</span>" +
      '<div class="sl-ny-txt"><small>' + (after ? "Happy New Year!" : "New Year 2026&ndash;2027 &middot; Preview") + "</small>" +
      "<b>" + (after ? "Welcome to 2027!" : "Countdown to 2027") + "</b>" +
      '<em>' + esc(after ? rewardsLine() : "Midnight on 1 January 2027 · " + (z ? z.replace(/_/g, " ") + " time" : "your local time")) + "</em></div></div>" +
      (after ? "" : '<div class="sl-ny-clock">' + EV.clock.html(left, "sl-ev-mini sl-ny-big") + '<span class="sl-ev-sr" data-sr aria-live="polite" aria-atomic="true">' + esc("Time until New Year: " + EV.clock.spokenMin(left)) + "</span></div>") +
      '<div class="sl-ny-acts"><button type="button" class="sl-ny-btn" data-ny="lounge">' + MOON + "<span>Midnight Lounge</span></button>" +
      '<button type="button" class="sl-ny-btn sl-ny-ghost" data-ny="play">' + ic("spark", 15) + "<span>Play the midnight moment</span></button>" +
      (after ? "" : '<button type="button" class="sl-ny-btn sl-ny-ghost" data-ny="keep">' + ic("gift", 15) + "<span>My Christmas rewards</span></button>") + "</div></div>" +
      '<div class="sl-ny-rwbox">' + rewardsHtml() + "</div>";
  }
  function card(t) {
    var tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!CARD) {
      CARD = D.createElement("section"); CARD.className = "sl-ny-card sl-ev-t-newyear"; CARD.setAttribute("aria-label", "New Year 2026 to 2027");
      CARD.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ny]"); if (!b) return;
        var w = b.getAttribute("data-ny");
        if (w === "play") celebrate(true);
        if (w === "keep" && EV.advent && EV.advent.openInventory) EV.advent.openInventory();
        if (w === "lounge") openLounge();
      });
    }
    var pub = D.getElementById("sl-ev-pub"), ban = D.getElementById("sl-ev-banner"), anchor = (pub && pub.isConnected ? pub : ban && ban.isConnected ? ban : tabs);
    if (!CARD.isConnected || CARD.nextElementSibling !== anchor) anchor.parentNode.insertBefore(CARD, anchor);
    var left = midnight() - t, ph = left <= 0 ? "after" : "before";
    if (ph !== lastPhase) { CARD.innerHTML = cardHtml(t); lastPhase = ph; lastRw = rewardsHtml(); if (FW) FW.stop(); FW = fireworks(CARD, { rate: ph === "after" ? 1500 : 3400, before: CARD.firstChild }); }
    else {
      if (ph === "before") {
        EV.clock.set(CARD, left);
        var sr = CARD.querySelector("[data-sr]"), tx = "Time until New Year: " + EV.clock.spokenMin(left); if (sr && sr.textContent !== tx) sr.textContent = tx;
      }
      // the rewards' progress, every two seconds (not on every tick of the clock)
      if (Date.now() - rwAt > 2000) { rwAt = Date.now(); var rw = rewardsHtml(); if (rw !== lastRw) { lastRw = rw; CARD.querySelector(".sl-ny-rwbox").innerHTML = rw; } }
    }
    CARD.classList.toggle("sl-ny-soon", left > 0 && left <= 60000);
  }

  /* ---------------- the final ten seconds: 10 ... 1, big and calm, in the middle of the screen ----------------
     Never takes clicks or focus (pointer-events none, aria-hidden: the card's screen-reader line says the time). */
  var TEN = null, tenN = -1;
  function finalTen(left) {
    var n = Math.ceil(left / 1000), show = left > 0 && n <= 10 && !CEL && !D.hidden;
    if (!show) { if (TEN) { TEN.remove(); TEN = null; tenN = -1; } return; }
    if (!TEN) { TEN = D.createElement("div"); TEN.className = "sl-ny-ten sl-ev-t-newyear"; TEN.setAttribute("aria-hidden", "true"); TEN.innerHTML = '<span class="sl-ny-ten-k">Until 2027</span><b></b>'; D.body.appendChild(TEN); }
    if (n !== tenN) { tenN = n; var b = TEN.querySelector("b"); b.textContent = n; b.classList.remove("tick"); void b.offsetWidth; b.classList.add("tick"); TEN.classList.toggle("last", n <= 3); }
  }

  /* ---------------- midnight: a short celebration, skippable ---------------- */
  var CEL = null;
  function celebrate(manual) {
    if (CEL) return;
    if (!manual) EV.ls.set(SEEN, 1);
    finalTen(0);
    var ov = CEL = D.createElement("div"); ov.className = "sl-ny-cel sl-ev-t-newyear"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Happy New Year 2027");
    ov.innerHTML = '<div class="sl-ny-cel-in"><p class="sl-ny-cel-k">Midnight &middot; 1 January 2027</p>' +
      '<div class="sl-ny-yr" aria-hidden="true"><span class="o">2026</span><span class="n">2027</span></div>' +
      '<h2>Happy New Year 2027!</h2>' +
      '<div class="sl-ny-cel-snakes">' + partySnake(false, GOLD[0], GOLD[1]) + partySnake(true, SILV[0], SILV[1]) + "</div>" +
      "<p>Thank you for exploring snakes with SnakeList this year.</p>" +
      '<button type="button" class="sl-ny-btn" data-x>Skip</button></div>';
    D.body.appendChild(ov);
    var fw = fireworks(ov, { rate: 480, big: true, before: ov.firstChild, area: function (w, h) { return [w * .08, w * .92, h * .08, h * .42]; } }), t = setTimeout(close, EV.reducedMotion() ? 9000 : 7000), prev = D.activeElement;
    function close() {
      clearTimeout(t); fw.stop(); D.removeEventListener("keydown", key, true);
      ov.classList.add("out"); setTimeout(function () { ov.remove(); }, 250); CEL = null;
      try { if (prev && prev.focus) prev.focus({ preventScroll: true }); } catch (e) {}
    }
    function key(e) { if (e.key === "Escape") { e.preventDefault(); close(); } }
    ov.querySelector("[data-x]").addEventListener("click", close);
    D.addEventListener("keydown", key, true);
    try { ov.querySelector("[data-x]").focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------------- the Midnight Lounge (events/lounge.js), fetched only once the preview is showing ---------------- */
  var lg = 0, lgWant = false;
  function loadLounge() {
    if (EV.lounge || lg) return; lg = 1;
    var s = D.createElement("script"); s.async = true;
    s.src = SRC ? SRC.replace(/newyear\.js/, "lounge.js") : ((window.SL_EV && SL_EV.root) || "events/") + "lounge.js";
    s.onload = function () { if (EV.lounge) { EV.lounge.sync(); if (lgWant) EV.lounge.open(true); } };
    s.onerror = function () { lg = 0; };
    (D.head || H).appendChild(s);
  }
  function openLounge() { if (EV.lounge) EV.lounge.open(true); else { lgWant = true; loadLounge(); } }

  EV.newYear = { celebrate: celebrate, midnight: midnight, active: function () { return active(now()); }, fireworks: fireworks, partySnake: partySnake,
                 rewards: nyItems, openLounge: openLounge };

  /* ---------------- keeping in step ---------------- */
  var was = null, prevT = null;
  function tick() {
    if (D.hidden) return;
    var t = now(), a = active(t);
    if (a !== was) {
      H.classList.toggle("sl-ny", a);
      if (!a) { if (TOP) TOP.remove(); if (CARD) CARD.remove(); if (FW) { FW.stop(); FW = null; } lastPhase = ""; finalTen(0); }
      else loadLounge();
      if (EV.lounge) EV.lounge.sync();
      was = a;
    }
    if (!a) return;
    topBanner(); card(t);
    var m = midnight();
    finalTen(m - t);
    // the page was open as midnight came: the celebration, once (not for a page opened later that day)
    if (prevT != null && prevT < m && t >= m && t - m < 60000 && !EV.ls.get(SEEN, 0)) celebrate(false);
    prevT = t;
  }
  setInterval(tick, 250);
  D.addEventListener("sl-previews-changed", tick);
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", tick); else tick();
})();
