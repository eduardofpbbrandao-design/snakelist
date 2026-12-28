/* SnakeList events preview - the event countdown: a compact banner on the homepage (just above the tabs) and the
   full panel it opens. The countdown says plainly what it counts to: the public opening, or (for a subscriber) their
   early access. The numbers are Outfit (self-hosted, events/fonts/), each digit in its own fixed cell, and only a
   digit that changes moves (a short slide, about 200 ms; an instant swap for "reduce motion") - nothing flashes,
   bounces or pulses. Once the event is open for the viewer, the timer gives way to an "Explore the Christmas event"
   button and the clock then counts on to Christmas, then to New Year (events/config.js: countdown.after).
   Times come from EV.time (the server's clock, see core.js) - the device clock is never trusted.
   PUBLIC mode (EV.pub, every visitor; config.js publicCountdown): the same banner and panel, but nothing about
   subscriptions, early access, Advent, achievements or cursor, no minimise button (it is always there), and
   the "Explore" button only when the Christmas event is really switched on for everyone (EV.xmasOpener()); until
   then it says the event is coming today / soon. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV) return;
  var D = document, esc = EV.esc, ic = EV.art.icon;
  var SEC = 1000, MIN = 60 * SEC, HR = 60 * MIN, DAY = 24 * HR, PUB = !!EV.pub;

  function parts(ms) { ms = Math.max(0, ms); return { d: Math.floor(ms / DAY), h: Math.floor(ms % DAY / HR), m: Math.floor(ms % HR / MIN), s: Math.floor(ms % MIN / SEC) }; }
  function two(n) { return n < 10 ? "0" + n : "" + n; }
  function cdc(ev) { return ev.countdown || {}; }

  /* what the countdown is about right now, for this viewer:
     kind "early-access" (a subscriber's early access is coming), "public" (the opening for everyone), or once open
     "open" (the clock counts on to the next of countdown.after, else to the end) */
  EV.countdownState = function (now) {
    if (now == null) now = EV.time.display();
    var ss = seasonState(now); if (ss) return ss;
    var ev = EV.featured(now);
    if (!ev) return ((window.SL_EVENTS_CONFIG || {}).countdownAlways === false) ? null : nextXmasState(now);
    var sub = EV.isSubscriber(), ph = EV.phase(ev, now, sub), st = { ev: ev, phase: ph, now: now, open: ph === "live" || ph === "early" };
    var ea = ev.earlyAccess ? EV.evMs(ev, "earlyAccess") : null;
    if (ph === "upcoming") {
      var early = ea != null && sub && now < ea;
      st.kind = early ? "early-access" : "public";
      st.target = early ? ea : EV.evMs(ev, "start");
      st.label = early ? "Your subscriber early access opens in" : PUB ? "Opens in" : "Public opening in";
      st.done = early ? "You're in early!" : ev.short + " has begun!";
      if (PUB && !EV.xmasOpener()) st.done = cdc(ev).publicZero || st.done;
    } else if (ph === "early") {
      st.kind = "open"; st.target = EV.evMs(ev, "start"); st.label = "Opens for everyone in"; st.done = ev.short + " is open for everyone!";
    } else {
      st.kind = "open";
      var aft = cdc(ev).after || [], next = aft.filter(function (a) { return EV.atMs(a) > now; })[0];
      if (next) { st.target = EV.atMs(next); st.label = next.label; st.done = next.done || next.label.replace(/^Time until /, "") + "!"; }
      else { st.target = EV.evMs(ev, "end"); st.label = "Ends in"; st.done = ev.short + " has ended"; }
      var a = ev.advent && EV.logic && (!PUB || EV.xmasOpener()) ? ev.advent : null, nd = a ? EV.logic.today(ev, now) + 1 : 0;
      if (a && nd >= 2 && nd <= a.days + 1) st.door = nd - 1;     // doors open so far
      // the day itself (the 24 hours from an "after" moment with a dayOf - Christmas Day): its own greeting, while the
      // clock counts on to the next moment (New Year)
      var day = aft.filter(function (x) { return x.dayOf && now >= EV.atMs(x) && now < EV.atMs(x) + DAY; })[0];
      if (day) { st.greeting = day.dayOf; st.label = day.dayOf; st.noClock = true; st.done = ""; }   // 25 Dec 2026 (owner): Christmas Day is a greeting, no clock - the New Year countdown starts on 26 Dec
    }
    st.left = st.target - now;
    // once open: what the button opens (null = nothing can yet, so no button - see EV.xmasOpener in core.js)
    st.go = st.open ? EV.xmasOpener() : null;
    return st;
  };

  /* ---------------- the winter season (season-p24, Eduardo 24 Dec 2026) ----------------
     Christmas -> New Year -> Three Kings Day as three connected celebrations, worked out for ANY year:
       until 25 Dec   the Christmas countdown (the code above, unchanged)        stage "xmas-countdown"
       25 Dec         "Merry Christmas from SnakeList!" while counting to New Year  "xmas-day"
       26-31 Dec      COUNTDOWN TO <year>: the New Year box with its own identity    "ny-countdown"
       1 Jan          HAPPY NEW YEAR <year>! (no clock) + Replay the celebration     "ny-day"
       2-5 Jan        Countdown to Three Kings Day                                  "kings-countdown"
       6 Jan          Happy Three Kings Day! - the last day of Christmas             "kings-day"
       7 Jan on       normal SnakeList (the box counts to next Christmas, v7.03)     "after"
     Every boundary is MIDNIGHT IN THE VIEWER'S OWN TIME ZONE (EV.wallMs: Settings > Time zone, else the device's) - the
     rule the Christmas countdown has used since 30 Nov 2026 ("local midnight"), so the box, its zero and the stage always
     change together. For a visitor in Portugal that is exactly Europe/Lisbon (Lisbon = UTC+0 in winter). docs/quality/
     season-p24.md explains the choice. Times come from EV.time.display() (the trusted server time; the season preview
     can pretend, display only - nothing unlocks from it). Christmas 2026's own rewards keep their own dates. */
  function wall(y, md) { return EV.wallMs(y + "-" + md + "T00:00:00Z"); }
  EV.seasonStage = function (now) {
    if (now == null) now = EV.time.display();
    var y = new Date(now + 14 * HR).getUTCFullYear(), x, Y;
    function at(Y) { return { from: Y, year: Y + 1, xmas: wall(Y, "12-25"), ny: wall(Y + 1, "01-01"), d26: wall(Y, "12-26"), j2: wall(Y + 1, "01-02"), kings: wall(Y + 1, "01-06"), end: wall(Y + 1, "01-07") }; }
    for (Y = y; Y >= y - 1; Y--) {
      x = at(Y);
      if (now >= x.d26 && now < x.end) { x.stage = now < x.ny ? "ny-countdown" : now < x.j2 ? "ny-day" : now < x.kings ? "kings-countdown" : "kings-day"; return x; }
    }
    x = at(y);
    if (now >= x.xmas && now < x.d26) x.stage = "xmas-day";
    else if (now < x.xmas && now >= wall(y, "11-01")) x.stage = "xmas-countdown";
    else x.stage = "after";
    return x;
  };
  // Christmas itself is still open (Cabin, decorations, Advent history) - the compact link under the New Year / Kings box
  function xmasLink() { return !window.SL_XMAS_OFF && !!(window.XM && window.XM.cabin) || !!(EV.advent && EV.advent.open); }
  function seasonEv(x) {
    var ny = x.stage === "ny-countdown" || x.stage === "ny-day";
    return ny ? { id: "season-ny" + x.year, name: "New Year " + x.year, short: "New Year", theme: "newyear", pseudo: true, local: true, countdown: {} }
      : { id: "season-kings" + x.year, name: "Three Kings Day " + x.year, short: "Three Kings Day", theme: "kings", pseudo: true, local: true, countdown: {} };
  }
  function seasonState(now) {
    var x = EV.seasonStage(now); if (!x || !/^(ny|kings)-/.test(x.stage)) return null;
    var st = { ev: seasonEv(x), phase: "live", kind: "season", season: x, stage: x.stage, now: now, open: true };
    if (x.stage === "ny-countdown") { st.target = x.ny; st.label = "Countdown to " + x.year; st.done = "Happy New Year " + x.year + "!"; }
    else if (x.stage === "ny-day") { st.target = x.j2; st.label = "Happy New Year " + x.year + "!"; st.greeting = st.label; st.noClock = true; st.done = ""; }
    else if (x.stage === "kings-countdown") { st.target = x.kings; st.label = "Countdown to Three Kings Day"; st.done = "Happy Three Kings Day!"; }
    else { st.target = x.end; st.label = "Happy Three Kings Day!"; st.greeting = st.label; st.noClock = true; st.done = ""; }
    st.left = st.target - now;
    st.go = EV.xmasOpener();
    return st;
  }

  /* v7.03: always a countdown (config.js countdownAlways) - between events it counts to the next Christmas Day (midnight in the
     visitor's own time zone, like Christmas 2026). It is only a clock: no event, door or reward is opened or promised by it. */
  function nextXmasState(now) {
    var y = new Date(now).getFullYear(), at = function (yr) { return EV.wallMs(yr + "-12-25T00:00:00Z"); };
    if (now >= at(y)) y++;
    var ev = { id: "xmas-next-" + y, name: "Christmas " + y, short: "Christmas", theme: "xmas", local: true, pseudo: true,
      start: y + "-12-25T00:00:00Z", end: y + "-12-26T00:00:00Z", earlyAccess: null,
      publicDescription: "A countdown to Christmas Day " + y + ".", description: "A countdown to Christmas Day " + y + ".", free: [], subscriber: [],
      countdown: { publicTag: "Countdown", comes: "Christmas Day, 25 December" } };
    var st = { ev: ev, phase: "upcoming", now: now, open: false, kind: "public", target: at(y), label: "Time until Christmas", done: "Merry Christmas!", go: null };
    st.left = st.target - now;
    return st;
  }

  /* the early-access line, worded from the configured dates so it can never promise more than they give */
  function earlyLine(ev) {
    if (!ev.earlyAccess || PUB) return "";
    var days = Math.round((EV.evMs(ev, "start") - EV.evMs(ev, "earlyAccess")) / DAY);
    var from = EV.localTime(EV.evMs(ev, "earlyAccess"), { day: "numeric", month: "long" });
    return days >= 10 ? "Subscribers get early access 10 or more days before · from " + from
      : "Early access for subscribers · " + days + " day" + (days === 1 ? "" : "s") + " before, from " + from;
  }
  // the time zone the times are shown in (Settings > Time zone, else this device's; see EV.tzName in core.js)
  function tzName() { return EV.tzName(); }

  /* ---------------- the clock: four groups, each digit in its own cell ---------------- */
  var UNITS = [["d", "Days"], ["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]];
  // seasonal-mobile-p25 (25 Dec 2026): the unit words are "notranslate" - Google Translate's page widget turned a lone "HOURS"
  // into German "ÖFFNUNGSZEITEN" (opening hours) - and are written in the visitor's SnakeList language by the browser itself
  // (Intl: "Stunden", "Minuten", "horas" ...; English when the browser does not know the language). A word too wide for its
  // cell (German, Greek ...) is drawn a little smaller, never cut off.
  var UNIT_EN = { d: "Days", h: "Hours", m: "Minutes", s: "Seconds" }, UNIT_I = { d: "day", h: "hour", m: "minute", s: "second" }, unitCache = {};
  function langCode() { try { return (window.SL_LANG && SL_LANG.code && SL_LANG.code()) || "en"; } catch (e) { return "en"; } }
  function unitWord(k) {
    var l = langCode(); if (!l || /^en\b/i.test(l)) return UNIT_EN[k];
    var key = l + "|" + k; if (unitCache[key] != null) return unitCache[key];
    var w = UNIT_EN[k];
    try {
      if (Intl.NumberFormat.supportedLocalesOf([l]).length) {
        var u = new Intl.NumberFormat(l, { style: "unit", unit: UNIT_I[k], unitDisplay: "long" }).formatToParts(10).filter(function (p) { return p.type === "unit"; }).map(function (p) { return p.value; }).join("").trim();
        if (u) w = u;
      }
    } catch (e) {}
    return (unitCache[key] = w);
  }
  function fitUnits(root) {
    [].forEach.call((root || D).querySelectorAll(".sl-ev-g > small.sl-ev-u"), function (s) {
      var c = s.parentNode, room = c.clientWidth - 4; if (!room || room < 10) return;
      var key = s.textContent + "|" + room; if (s._fit === key) return; s._fit = key;   // (once per word and cell width: no change to the page otherwise)
      if (s.style.fontSize || s.style.letterSpacing) { s.style.fontSize = ""; s.style.letterSpacing = ""; }
      if (s.scrollWidth > room) { s.style.letterSpacing = "0"; var f = parseFloat(getComputedStyle(s).fontSize) || 11, n = 0;
        while (s.scrollWidth > room && f > 7 && n++ < 8) { f -= 0.5; s.style.fontSize = f + "px"; } }
    });
  }
  // (only for a language whose words can be too wide - the English ones fit even at 320 px - and only once the opening is over:
  // reading a cell's width lays the page out, which during the opening is exactly what must not happen)
  var fitted = false;
  function fitSoon(root) {
    if (!fitted && /^en\b/i.test(langCode())) return;
    var go = function () { requestAnimationFrame(function () { fitted = true; fitUnits(root); }); };
    if (window.__introDone) go(); else D.addEventListener("sl-intro-done", go, { once: true });
  }
  function relabel() {
    [].forEach.call(D.querySelectorAll(".sl-ev-g[data-u] > small.sl-ev-u"), function (s) { var w = unitWord(s.parentNode.getAttribute("data-u")); if (s.textContent !== w) s.textContent = w; });
    fitSoon();
  }
  D.addEventListener("sl-lang-changed", function () { setTimeout(relabel, 0); });
  var fitT = 0; window.addEventListener("resize", function () { clearTimeout(fitT); fitT = setTimeout(function () { fitSoon(); }, 200); });
  EV.fitUnits = fitUnits;
  function vals(ms) { var p = parts(ms); return { d: String(p.d), h: two(p.h), m: two(p.m), s: two(p.s) }; }
  function clockHtml(ms, cls) {
    var v = vals(ms);
    // the animated digits are hidden from screen readers (they would be read out every second); what they say is in a
    // visually hidden line next to them that changes only once a minute (srLine / setSr below)
    return '<div class="sl-ev-clock ' + (cls || "") + '" aria-hidden="true">' + UNITS.map(function (u) {
      return '<div class="sl-ev-g" data-u="' + u[0] + '"><div class="sl-ev-num">' + v[u[0]].split("").map(function (c) {
        return '<span class="sl-ev-dg notranslate" data-v="' + c + '"><i>' + c + "</i></span>"; }).join("") + "</div><small class=\"sl-ev-u notranslate\" translate=\"no\">" + esc(unitWord(u[0])) + "</small></div>";
    }).join("") + "</div>";
  }
  // only the digits that change move: the old one slides up and out, the new one slides in from below
  // (lang-fix-p23b: each digit cell is "notranslate" - digits need no translation, and Google Translate's website widget
  // ignores DOM changes on elements whose class says so. Without it, every tick of this clock made Google start its whole-page
  // pass again, so text drawn later - search results, the map's Latest panel... - stayed in English for a minute or more.)
  function setDigits(root, left) {
    var v = vals(left), rm = EV.reducedMotion();
    root.querySelectorAll(".sl-ev-g[data-u]").forEach(function (g) {
      var s = v[g.getAttribute("data-u")], cells = g.querySelectorAll(".sl-ev-dg");
      if (cells.length !== s.length) {   // a digit more or fewer (100 days -> 99): redraw this group
        g.querySelector(".sl-ev-num").innerHTML = s.split("").map(function (c) { return '<span class="sl-ev-dg notranslate" data-v="' + c + '"><i>' + c + "</i></span>"; }).join("");
        return;
      }
      for (var k = 0; k < s.length; k++) {
        var cell = cells[k], c = s.charAt(k);
        if (cell.getAttribute("data-v") === c) continue;
        cell.setAttribute("data-v", c);
        if (rm) { cell.innerHTML = "<i>" + c + "</i>"; continue; }
        [].forEach.call(cell.querySelectorAll("i.out"), function (o) { o.remove(); });
        var old = cell.querySelector("i"); if (old) { old.className = "out notranslate"; setTimeout(function (o) { o.remove(); }.bind(null, old), 240); }
        var n = D.createElement("i"); n.className = "in notranslate"; n.textContent = c; cell.appendChild(n);
      }
    });
  }
  // what a screen reader hears: to the minute only (rounded up, so it never says "0 minutes" while time is left)
  function spokenMin(ms) {
    var m = Math.max(0, Math.ceil(ms / MIN)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
    if (!m) return "less than a minute";
    return [d ? d + (d === 1 ? " day" : " days") : "", h ? h + (h === 1 ? " hour" : " hours") : "", mm ? mm + (mm === 1 ? " minute" : " minutes") : ""].filter(Boolean).join(" ");
  }
  function srHtml(st) { return '<span class="sl-ev-sr" data-sr aria-live="polite" aria-atomic="true">' + esc(st.label + ": " + spokenMin(st.left)) + "</span>"; }
  function setSr(root, st) { var el = root && root.querySelector("[data-sr]"), t = st.label + ": " + spokenMin(st.left); if (el && el.textContent !== t) el.textContent = t; }
  // the moment the clock counts to, in this viewer's own time, with the time zone named
  // (automatic: "local time" - the visitor's own; a zone chosen in Settings: its city's name)
  function whenShort(t) { var z = EV.tzChosen(); return EV.localTime(t, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " · " + (z ? z.split("/").pop().replace(/_/g, " ") + " time" : "local time"); }
  // dense screens (the map): the banner shrinks to one slim line
  // (also while the New Year card shows: one countdown card is enough, the Christmas banner stays as a slim line)
  function dense() { var m = D.getElementById("tab-map"); return !!(m && m.classList.contains("active")) || D.body.classList.contains("map-full") || D.documentElement.classList.contains("sl-ny"); }
  function heat(left) { return left <= 10 * SEC && left > 0 ? " sl-ev-hot sl-ev-final" : left <= MIN && left > 0 ? " sl-ev-hot" : ""; }

  /* ---------------- the Christmas frame: pine branches with warm fairy lights round the outside, sparse snow ---------------- */
  var frameSvg = null;
  function branch(flip) {
    var r = 7, rnd = function () { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    var stem = "M-4 18C40 22 90 14 150 2", needles = { "#123d2a": "", "#1d5c3c": "", "#2a7a4e": "" }, keys = Object.keys(needles);
    for (var t = 0; t <= 1.0001; t += .018) {
      var x = -4 + 154 * t, y = 18 - 16 * t * t + 6 * Math.sin(t * 3), len = 15 - 9 * t;
      for (var k = 0; k < 2; k++) {
        var a = (k ? 1 : -1) * (.75 + rnd() * .5) + (-.35), col = keys[Math.floor(rnd() * 3)];
        needles[col] += "M" + x.toFixed(1) + " " + y.toFixed(1) + "l" + (Math.cos(a) * len * .55 + 3).toFixed(1) + " " + (Math.sin(a) * len).toFixed(1);
      }
    }
    var g = '<path d="' + stem + '" stroke="#4a3220" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      keys.map(function (c) { return '<path d="' + needles[c] + '" stroke="' + c + '" stroke-width="2.1" stroke-linecap="round" fill="none"/>'; }).join("");
    // a string of warm fairy lights draped along it
    var lights = '<path d="M4 26Q40 44 78 30T150 14" stroke="#2b2a1e" stroke-width="1" fill="none" opacity=".7"/>';
    [[14, 31], [40, 38], [64, 35], [92, 27], [118, 22], [142, 16]].forEach(function (p) {
      lights += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="url(#sl-ev-glow)"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.1" fill="#fff3cf"/>';
    });
    return '<g' + (flip ? ' transform="translate(1000 0) scale(-1 1)"' : "") + ">" + g + "</g>";   // v6.79: its fairy lights gave way to the bulb string
  }
  /* small wrapped presents resting on a bottom edge (Eduardo, 1 Dec 2026: "presents along the bottom of the countdown";
     F30, 2 Dec 2026: "make the presents on the countdown look better"). Each present is a little box seen a touch from
     above and the right: its front, its lighter lid and its shaded side, a ribbon that runs round it both ways (down
     the front and the side, crossing on the lid) and a bow with two loops, a knot and two tails. They sit in small
     natural piles - a smaller present resting on a bigger one's lid - in the Christmas colours (cranberry, evergreen,
     champagne gold, snow white). Each list item: [x, width, height, depth, colour, on] in a viewBox `w` wide and 40
     high whose bottom is the edge they stand on; `on` is the index of the present it rests on (or none). Drawn once;
     pure decoration: aria-hidden, no clicks, never over the numbers or the button. */
  var GIFTC = { r: ["#A92E3E", "#E9CF8A"], g: ["#216B45", "#E9CF8A"], o: ["#D8B76A", "#A92E3E"], w: ["#F4EFE4", "#A92E3E"], R: ["#A92E3E", "#F4EFE4"], G: ["#216B45", "#F4EFE4"] };
  function mix(hex, to, k) {   // a colour moved part of the way (k) towards black (to 0) or white (to 255)
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (to - v) * k); });
    return "#" + ((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1);
  }
  function gifts(cls, w, list) {
    var f = function (v) { return Math.round(v * 100) / 100; }, P = function (pts) { return pts.map(function (p) { return f(p[0]) + " " + f(p[1]); }).join(" "); };
    var at = [], svg = "";
    list.forEach(function (g, i) {
      var x = g[0], bw = g[1], bh = g[2], d = g[3], c = GIFTC[g[4]] || GIFTC.r, on = g[5], base = 40;
      // a present resting on another sits on the middle of that one's lid
      if (on != null && at[on]) { var L = at[on]; base = L.top + L.dy * .5; x += L.dx * .5; }
      var dx = d * .56, dy = -d * .52, y0 = base - bh;
      at[i] = { top: y0, dx: dx, dy: dy };
      var box = c[0], rib = c[1], lid = mix(box, 255, .2), side = mix(box, 0, .28), edge = mix(box, 0, .45);
      var rw = Math.max(1.6, Math.min(bw, bh) * .16), cx = x + bw / 2, sx = dx / 2, sy = dy / 2, sw = Math.min(rw * .3, dx * .17);
      var s = "<g>";
      // its soft shadow on the edge (or on the lid below it)
      s += '<ellipse cx="' + f(x + bw / 2 + dx * .4) + '" cy="' + f(base + dy * .25 + .2) + '" rx="' + f(bw * .62 + dx * .3) + '" ry="' + f(Math.max(1, d * .22)) + '" fill="#000" opacity=".2"/>';
      // front, side, lid
      s += '<path d="M' + P([[x, y0], [x + bw, y0], [x + bw, base], [x, base]]) + 'Z" fill="' + box + '"/>';
      s += '<path d="M' + P([[x + bw, y0], [x + bw + dx, y0 + dy], [x + bw + dx, base + dy], [x + bw, base]]) + 'Z" fill="' + side + '"/>';
      s += '<path d="M' + P([[x, y0], [x + dx, y0 + dy], [x + bw + dx, y0 + dy], [x + bw, y0]]) + 'Z" fill="' + lid + '"/>';
      // a soft light down the front's left and shade towards its foot
      s += '<path d="M' + P([[x, y0], [x + bw * .3, y0], [x + bw * .3, base], [x, base]]) + 'Z" fill="#fff" opacity=".1"/>';
      s += '<path d="M' + P([[x, base - bh * .28], [x + bw, base - bh * .28], [x + bw, base], [x, base]]) + 'Z" fill="#000" opacity=".08"/>';
      // the ribbon: down the front, down the side, and crossing on the lid
      s += '<path d="M' + P([[cx - rw / 2, y0], [cx + rw / 2, y0], [cx + rw / 2, base], [cx - rw / 2, base]]) + 'Z" fill="' + rib + '"/>';
      s += '<path d="M' + P([[x + bw + sx - sw, y0 + sy - sw * dy / dx], [x + bw + sx + sw, y0 + sy + sw * dy / dx], [x + bw + sx + sw, base + sy + sw * dy / dx], [x + bw + sx - sw, base + sy - sw * dy / dx]]) + 'Z" fill="' + mix(rib, 0, .25) + '"/>';
      s += '<path d="M' + P([[cx - rw / 2, y0], [cx + rw / 2, y0], [cx + rw / 2 + dx, y0 + dy], [cx - rw / 2 + dx, y0 + dy]]) + 'Z" fill="' + mix(rib, 255, .2) + '"/>';
      s += '<path d="M' + P([[x + sx - sw, y0 + sy - sw * dy / dx], [x + bw + sx - sw, y0 + sy - sw * dy / dx], [x + bw + sx + sw, y0 + sy + sw * dy / dx], [x + sx + sw, y0 + sy + sw * dy / dx]]) + 'Z" fill="' + mix(rib, 255, .2) + '"/>';
      // crisp edges: the lid's front edge catches the light, the corners a fine dark line
      s += '<path d="M' + P([[x, y0], [x + bw, y0]]) + '" stroke="#fff" stroke-opacity=".45" stroke-width=".5" fill="none"/>';
      s += '<path d="M' + P([[x, y0], [x + dx, y0 + dy], [x + bw + dx, y0 + dy], [x + bw + dx, base + dy], [x + bw, base], [x, base]]) + 'Z" stroke="' + edge + '" stroke-opacity=".55" stroke-width=".5" fill="none" stroke-linejoin="round"/>';
      // the bow on the lid's middle (left out where another present rests on this one)
      if (!g[6]) {
        var bx = cx + sx, by = y0 + sy, k = Math.max(3.4, Math.min(bw, 26) * .25), rd = mix(rib, 0, .3);
        s += '<path d="M' + f(bx) + " " + f(by) + "q" + f(-k * .35) + " " + f(k * .25) + " " + f(-k * .75) + " " + f(k * .55) + "M" + f(bx) + " " + f(by) + "q" + f(k * .35) + " " + f(k * .2) + " " + f(k * .8) + " " + f(k * .5) + '" stroke="' + rd + '" stroke-width="' + f(Math.max(.7, rw * .38)) + '" stroke-linecap="butt" fill="none"/>';
        s += '<path d="M' + f(bx) + " " + f(by) + "C" + f(bx - k * .5) + " " + f(by - k * 1.05) + " " + f(bx - k * 1.45) + " " + f(by - k * .55) + " " + f(bx - k * .95) + " " + f(by - k * .05) + "C" + f(bx - k * .7) + " " + f(by + k * .2) + " " + f(bx - k * .3) + " " + f(by + k * .1) + " " + f(bx) + " " + f(by) + "Z" +
          "M" + f(bx) + " " + f(by) + "C" + f(bx + k * .5) + " " + f(by - k * 1.05) + " " + f(bx + k * 1.45) + " " + f(by - k * .55) + " " + f(bx + k * .95) + " " + f(by - k * .05) + "C" + f(bx + k * .7) + " " + f(by + k * .2) + " " + f(bx + k * .3) + " " + f(by + k * .1) + " " + f(bx) + " " + f(by) + 'Z" fill="' + rib + '" stroke="' + rd + '" stroke-width=".45" stroke-linejoin="round"/>';
        s += '<path d="M' + f(bx - k * .35) + " " + f(by - k * .45) + "q" + f(-k * .25) + " " + f(-k * .2) + " " + f(-k * .55) + " " + f(-k * .05) + "M" + f(bx + k * .35) + " " + f(by - k * .45) + "q" + f(k * .25) + " " + f(-k * .2) + " " + f(k * .55) + " " + f(-k * .05) + '" stroke="#fff" stroke-opacity=".45" stroke-width=".45" stroke-linecap="round" fill="none"/>';
        s += '<ellipse cx="' + f(bx) + '" cy="' + f(by - k * .05) + '" rx="' + f(k * .3) + '" ry="' + f(k * .26) + '" fill="' + mix(rib, 0, .12) + '" stroke="' + rd + '" stroke-width=".4"/>';
      }
      svg += s + "</g>";
    });
    return '<svg class="' + cls + '" viewBox="0 0 ' + w + ' 40" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' + svg + "</svg>";
  }
  /* v6.79 (Eduardo: "there should be festival lights of christmas lights on top of the countdown. and when you click the
     countdown the lights at the top should be replaced with those lights"): a string of big old-fashioned coloured
     Christmas bulbs on a dark wire, sagging between hooks along the top edge. One drawing, used on the countdown box and
     across the top of the Events window; a few bulbs softly twinkle (CSS opacity only; still with reduced motion / Calm). */
  // (v6.99 Christmas design system: the same old-fashioned coloured bulbs, in the Christmas palette - cranberry, warm
  // gold, evergreen, deep blue and a warm white in place of the orange - instead of saturated rainbow colours)
  var BULBC = ["#CF3F4E", "#E6BD57", "#4FA56F", "#4677B8", "#F3E3BC"];
  function bulbs(cls, w, gap) {
    var f = function (v) { return Math.round(v * 10) / 10; }, sag = 9, d = "M0 3", b = "", n = 0, id = cls.replace(/[^a-z]/g, "");
    for (var x = 0; x < w; x += gap) d += "Q" + f(x + gap / 2) + " " + (3 + sag * 2) + " " + f(x + gap) + " 3";
    for (var x2 = gap / 4; x2 < w; x2 += gap / 2) {
      var t = ((x2 % gap) / gap), y = 3 + sag * 2 * 2 * t * (1 - t) * 1, c = BULBC[n % BULBC.length], tw = n % 3 === 1 ? " tw" : n % 3 === 2 ? " tw tw2" : "";
      var a = (t - .5) * 26;   // each bulb hangs square to the wire
      b += '<g transform="translate(' + f(x2) + " " + f(y) + ") rotate(" + f(a) + ')">' +
        '<circle class="gl' + tw + '" cx="0" cy="8" r="9" fill="url(#' + id + "g" + (n % BULBC.length) + ')"/>' +
        '<rect x="-2" y="-1" width="4" height="4" rx="1" fill="#3b3a2c"/>' +
        '<path d="M0 2.6c3.1 0 4.2 3.6 4.2 6.2S2.2 14 0 14-4.2 11.4-4.2 8.8 -3.1 2.6 0 2.6z" fill="' + c + '"/>' +
        '<path d="M-1.6 5.2c-.9 1-1.2 2.6-1 4" stroke="#fff" stroke-opacity=".55" stroke-width="1" fill="none" stroke-linecap="round"/></g>';
      n++;
    }
    var defs = "<defs>" + BULBC.map(function (c, i) { return '<radialGradient id="' + id + "g" + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".75"/><stop offset=".45" stop-color="' + c + '" stop-opacity=".25"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>'; }).join("") + "</defs>";
    return '<svg class="' + cls + '" viewBox="0 -2 ' + w + ' 34" preserveAspectRatio="xMinYMin slice" aria-hidden="true" focusable="false">' + defs +
      '<path d="' + d + '" stroke="#1d2a1f" stroke-width="1.3" fill="none" opacity=".85"/>' + b + "</svg>";
  }
  var heroGifts = null, boxGifts = null, bannerBulbs = null, topBulbs = null;
  // [x, width, height, depth, colour, rests on, no bow (something rests on it)]
  function heroGiftsSvg() {
    // v6.79 (Eduardo: "the presents should be bigger with more presents too and if you click them it sends you to the cabin
    // where you could open a present"): bigger piles with more presents (a narrower drawing shown taller), and each pile is
    // a button that takes you to the Christmas Cabin, where a surprise present waits (cabin.js: "countdown" surprise)
    var L = [[4, 34, 26, 9, "r", null, 1], [8, 20, 14, 7, "o", 0], [44, 22, 18, 7, "G", null, 1], [47, 13, 9, 5, "w", 2], [72, 26, 22, 8, "w"], [104, 17, 12, 6, "R"], [124, 12, 8, 5, "g"]],
        R = [[268, 12, 8, 5, "o"], [284, 18, 13, 6, "g"], [306, 28, 24, 9, "R", null, 1], [310, 16, 11, 6, "o", 2], [342, 20, 15, 7, "w"], [366, 32, 21, 8, "G", null, 1], [372, 18, 12, 6, "r", 5]];
    var Ln = [[2, 26, 20, 7, "r", null, 1], [5, 15, 11, 5, "o", 0], [32, 18, 14, 6, "G"], [54, 12, 8, 4, "w"]],
        Rn = [[188, 12, 8, 4, "o"], [203, 18, 13, 6, "g"], [224, 26, 20, 7, "R", null, 1], [228, 14, 10, 5, "w", 2]];
    var btn = function (side, html) { return '<button type="button" class="sl-ev-giftpile sl-ev-gp-' + side + '" data-go="cabin-surprise" aria-label="Presents - open a surprise present in the Christmas Cabin">' + html + "</button>"; };
    return heroGifts || (heroGifts =
      '<div class="sl-ev-giftrow">' + btn("l", gifts("sl-ev-gifts", 140, L)) + btn("r", gifts("sl-ev-gifts", 140, R.map(function (g) { var c = g.slice(); c[0] -= 266; return c; }))) + "</div>" +
      '<div class="sl-ev-giftrow sl-ev-giftrow-n">' + btn("l", gifts("sl-ev-gifts", 80, Ln)) + btn("r", gifts("sl-ev-gifts", 80, Rn.map(function (g) { var c = g.slice(); c[0] -= 187; return c; }))) + "</div>");
  }
  /* v6.85 (Eduardo: "delete the festival lights on the countdown. make the presents bigger in the countdown and add more.
     make there be a christmas tree next to the presents with a mistletoe in the countdown"): one drawing for the box's
     bottom-right corner - a snowy Christmas tree with a gold star and baubles, a sprig of mistletoe (two pairs of leaves,
     white berries, a red bow) hanging on a ribbon beside it, and a bigger pile of eight presents in front. */
  var boxScene = null;
  function sceneSvg() {
    if (boxScene) return boxScene;
    var pile = gifts("sl-ev-b-scene-g", 120, [[2, 30, 24, 9, "r", null, 1], [6, 18, 13, 6, "o", 0], [36, 20, 16, 7, "w"], [58, 26, 30, 8, "G", null, 1], [61, 15, 11, 5, "R", 3], [88, 18, 12, 6, "o"], [96, 13, 9, 5, "g", 5], [108, 10, 8, 4, "w"]]);
    pile = pile.replace('<svg class="sl-ev-b-scene-g"', '<svg class="sl-ev-b-scene-g" x="30" y="70" width="86" height="37"');
    // v6.91 (Eduardo: "delete the hanging thing ... make the christmas tree better and make presents smaller"): no mistletoe;
    // a fuller tree - four tiers with soft wavy edges and light/shade, a gold garland, baubles and a glowing star - and a
    // smaller pile of presents at its foot
    var f = function (v) { return Math.round(v * 10) / 10; };
    var t = '<defs><linearGradient id="slevtr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a9a5e"/><stop offset=".5" stop-color="#22713f"/><stop offset="1" stop-color="#14502c"/></linearGradient>' +
      '<radialGradient id="slevst"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd76a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient></defs>';
    var cx = 132;
    t += '<ellipse cx="' + cx + '" cy="104" rx="30" ry="2.6" fill="#000" opacity=".16"/>';
    t += '<rect x="' + (cx - 4.5) + '" y="90" width="9" height="14" rx="1.5" fill="#6b4226"/><rect x="' + (cx - 4.5) + '" y="90" width="3" height="14" fill="#8a5a36"/>';
    // tiers: [top, bottom, half width at the bottom]
    var tiers = [[12, 40, 17], [26, 60, 25], [42, 80, 33], [58, 96, 41]];
    tiers.slice().reverse().forEach(function (r) {
      var top = r[0], base = r[1], hw = r[2], n = Math.max(4, Math.round(hw / 6)), d = "M" + cx + " " + top + "L" + f(cx + hw) + " " + base;
      // a wavy lower edge: little scallops from right to left
      for (var k = n; k > 0; k--) { var x0 = cx - hw + 2 * hw * k / n, x1 = cx - hw + 2 * hw * (k - 1) / n; d += "Q" + f((x0 + x1) / 2) + " " + f(base + 3.4) + " " + f(x1) + " " + base; }
      d += "Z";
      t += '<path d="' + d + '" fill="url(#slevtr)"/>';
      // light on the left side, shade at the foot of the tier
      t += '<path d="M' + cx + " " + top + "L" + f(cx - hw) + " " + base + "L" + f(cx - hw * .35) + " " + base + 'Z" fill="#fff" opacity=".08"/>';
      t += '<path d="M' + f(cx - hw * .82) + " " + f(base - 2) + "L" + f(cx + hw * .82) + " " + f(base - 2) + '" stroke="#0d3a20" stroke-width="2.2" opacity=".25"/>';
      // snow resting on the tier's edge
      t += '<path d="M' + f(cx - hw * .9) + " " + f(base - .4) + "Q" + f(cx - hw * .55) + " " + f(base + 1.6) + " " + f(cx - hw * .2) + " " + f(base - .2) + '" stroke="#f4f8f2" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".85"/>';
    });
    // a gold garland swinging across the tree
    [[20, 31, 13, 36], [36, 52, 20, 56], [52, 72, 27, 76]].forEach(function (g) {
      var y0 = g[0], y1 = g[1], hw = g[2], y2 = g[3];
      t += '<path d="M' + f(cx - hw) + " " + y1 + "Q" + cx + " " + f(y2 + 2) + " " + f(cx + hw * .9) + " " + f(y0 + (y1 - y0) * .6) + '" stroke="#e8c46a" stroke-width="1.3" fill="none" opacity=".9" stroke-dasharray="2.2 1.4"/>';
    });
    [[126, 30, "#C8364A"], [139, 38, "#E2B857"], [120, 50, "#4677B8"], [143, 55, "#C8364A"], [131, 66, "#E2B857"], [112, 72, "#C8364A"], [153, 74, "#4677B8"], [123, 88, "#E2B857"], [142, 90, "#C8364A"], [104, 92, "#4677B8"], [163, 92, "#E2B857"]].forEach(function (o) {
      t += '<circle cx="' + o[0] + '" cy="' + o[1] + '" r="2.8" fill="' + o[2] + '"/><circle cx="' + (o[0] - .8) + '" cy="' + (o[1] - .9) + '" r=".8" fill="#fff" opacity=".75"/>';
    });
    // the star, with a soft glow
    t += '<circle cx="' + cx + '" cy="10" r="11" fill="url(#slevst)"/>';
    t += '<path d="M132 1.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#E6BD57" stroke="#B8913F" stroke-width=".8" stroke-linejoin="round"/>';
    var m = "";
    return (boxScene = '<svg class="sl-ev-b-scene" viewBox="0 0 180 106" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">' + t + m + pile + "</svg>");
  }
  function boxGiftsSvg() { return boxGifts || (boxGifts = gifts("sl-ev-b-gifts", 110, [[4, 26, 18, 7, "r", null, 1], [7, 15, 11, 5, "o", 0], [36, 16, 13, 5, "w"], [56, 20, 26, 7, "G"], [82, 16, 10, 5, "o"]])); }
  function frame() {
    if (!frameSvg) frameSvg = [false, true].map(function (f) {
      return '<svg class="sl-ev-pine' + (f ? " r" : "") + '" viewBox="0 0 160 52" aria-hidden="true">' + (f ? "" : '<defs><radialGradient id="sl-ev-glow">' +
        '<stop offset="0" stop-color="#ffe6a6" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>') +
        branch(false) + "</svg>"; }).join("");
    var flakes = "", r = 3;
    for (var i = 0; i < 14; i++) { r = (r * 9301 + 49297) % 233280; var q = r / 233280;
      flakes += '<i style="left:' + (4 + q * 92).toFixed(1) + "%;animation-duration:" + (11 + (i % 5) * 2.3).toFixed(1) + "s;animation-delay:-" + (q * 14).toFixed(1) + "s;--z:" + (.5 + (i % 3) * .25) + '"></i>'; }
    return '<div class="sl-ev-fx" aria-hidden="true">' + frameSvg + (topBulbs || (topBulbs = bulbs("sl-ev-bulbs-top", 1000, 110))) + '<div class="sl-ev-flakes">' + flakes + "</div></div>";
  }

  /* ---------------- the homepage banner ---------------- */
  var B = null, lastKey = "";
  // public mode, open but the Christmas event isn't switched on for everyone yet: "coming today" (its first day) / "soon"
  function comingText(st) { var c = cdc(st.ev); return st.now < EV.evMs(st.ev, "start") + DAY ? (c.publicToday || "Coming today") : (c.publicSoon || "Coming soon"); }
  function tagText(st) {
    if (st.open && st.greeting) return st.greeting;
    if (PUB) return !st.open ? (cdc(st.ev).publicTag || "Coming soon") : st.go ? "Live now" + (st.door ? " · door " + st.door + " open" : "") : st.now < EV.evMs(st.ev, "start") + DAY ? "Coming today" : "Coming soon";
    if (st.phase === "early") return "Subscriber early access · open now";
    if (st.phase === "live") return "Live now" + (st.door ? " · door " + st.door + " open" : "");
    return st.kind === "early-access" ? "Subscriber early access" : "Public opening";
  }
  function bannerHtml(st) {
    if (st.kind === "season") return seasonBannerHtml(st);
    var ev = st.ev, c = cdc(ev);
    var sub = st.open ? (PUB && !st.go ? comingText(st) : (c.openButton || "Explore the event")) : (c.comes || EV.localTime(EV.evMs(ev, "start"), { day: "numeric", month: "long" }));
    return '<span class="sl-ev-b-art">' + EV.art.event(ev.theme) + "</span>" +
      '<span class="sl-ev-b-txt"><small>' + esc(tagText(st)) + "</small><b>" + esc(ev.name) + "</b><em>" + esc(sub) + "</em></span>" +
      (st.noClock   // Christmas Day (owner, 25 Dec 2026): a greeting, no clock - the New Year countdown starts on 26 Dec
        ? '<span class="sl-ev-b-right sl-ev-b-xday"><span class="sl-ev-b-xd-big">Merry Christmas!</span><span class="sl-ev-b-when">New Year countdown starts tomorrow</span></span>'
        : '<span class="sl-ev-b-right"><span class="sl-ev-b-lab">' + esc(st.label) + "</span>" + clockHtml(st.left, "sl-ev-mini") +
      '<span class="sl-ev-b-when">' + esc(whenShort(st.target)) + "</span>" +
      '<span class="sl-ev-b-dense" aria-hidden="true">' + esc(compact(st.left)) + "</span></span>") +
      '<span class="sl-ev-b-go">' + ic("arrow") + "</span>" + (ev.theme === "xmas" ? sceneSvg() : "");   // (v6.85: no lights on the box; the tree, mistletoe and presents instead of the small pile)  // (v6.55) no red dot in the corner - Eduardo asked to delete it
  }
  /* ---------------- the season's own boxes (season-p24): New Year 26 Dec - 1 Jan, Three Kings 2 - 6 Jan ----------------
     Not a recoloured Christmas box: a night sky of its own (deep navy, champagne gold, silver, SnakeList's emerald),
     the REAL SnakeList snake (SL_MARK, #mark-snake) in its New Year party hat / Three Kings crown, calm stars (they
     twinkle slowly; nothing flashes; still with reduce motion). All words are HTML, so the translate feature reads them. */
  function seasonMark(theme) {
    var M = window.SL_MARK;
    try { if (M && M.svg) return M.svg({ hat: theme, cls: "sl-ev-smark" }); } catch (e) {}
    return EV.art.event(theme === "kings" ? "xmas" : theme);
  }
  var SKY = {};
  function seasonSky(theme) {
    if (SKY[theme]) return SKY[theme];
    var r = theme === "kings" ? 11 : 5, rnd = function () { r = (r * 9301 + 49297) % 233280; return r / 233280; }, st = "", i;
    for (i = 0; i < 46; i++) {
      var x = (rnd() * 1000).toFixed(0), y = (4 + rnd() * 92).toFixed(0), big = rnd() < .16, tw = rnd() < .35;
      st += '<circle cx="' + x + '" cy="' + y + '" r="' + (big ? 1.5 : .8 + rnd() * .5).toFixed(2) + '"' + (tw ? ' class="tw" style="animation-delay:-' + (rnd() * 6).toFixed(1) + "s;animation-duration:" + (4 + rnd() * 4).toFixed(1) + 's"' : "") + ' fill="' + (rnd() < .3 ? "#F3E2B3" : "#E8EEF6") + '" opacity="' + (.45 + rnd() * .5).toFixed(2) + '"/>';
    }
    var burst = function (cx, cy, R, c1, c2, n) {
      var h = "", k; for (k = 0; k < n; k++) { var a = k / n * Math.PI * 2, r1 = R * .28, r2 = R * (k % 2 ? .78 : 1);
        h += '<line x1="' + (cx + Math.cos(a) * r1).toFixed(1) + '" y1="' + (cy + Math.sin(a) * r1).toFixed(1) + '" x2="' + (cx + Math.cos(a) * r2).toFixed(1) + '" y2="' + (cy + Math.sin(a) * r2).toFixed(1) + '" stroke="' + (k % 3 ? c1 : c2) + '"/>';
        h += '<circle cx="' + (cx + Math.cos(a) * r2 * 1.1).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r2 * 1.1).toFixed(1) + '" r=".9" fill="' + c1 + '"/>'; }
      return '<g class="bu" stroke-width="1.1" stroke-linecap="round" opacity=".8">' + h + "</g>";
    };
    var h = '<svg class="sl-ev-sky-s" viewBox="0 0 1000 120" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>' +
      '<radialGradient id="slsk-' + theme + '-g" cx=".82" cy="1" r=".75"><stop offset="0" stop-color="' + (theme === "kings" ? "#E9C77B" : "#3E6B8F") + '" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="slsk-' + theme + '-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (theme === "kings" ? "#1A2550" : "#10203A") + '"/><stop offset="1" stop-color="' + (theme === "kings" ? "#0B1230" : "#08131F") + '"/></linearGradient></defs>' +
      '<rect width="1000" height="120" fill="url(#slsk-' + theme + '-g)"/><g class="st">' + st + "</g>";
    if (theme === "kings") {
      // the guiding star: eight fine points, a soft halo and a long faint tail of light; low dunes in the distance
      h += '<g class="ks" transform="translate(842 30)"><circle r="22" fill="#F6E3A8" opacity=".12"/><circle r="10" fill="#F6E3A8" opacity=".18"/>' +
        '<path d="M0-17L2.6-2.6 17 0 2.6 2.6 0 17-2.6 2.6-17 0-2.6-2.6Z" fill="#FBEFC9"/><path d="M0-9L1.3-1.3 9 0 1.3 1.3 0 9-1.3 1.3-9 0-1.3-1.3Z" fill="#fff" transform="rotate(45)" opacity=".8"/>' +
        '<path d="M2 6L-60 92" stroke="#F3DFA6" stroke-width="1.2" opacity=".28" stroke-linecap="round"/></g>' +
        '<path d="M520 120C590 98 650 94 720 104S860 92 1000 98V120Z" fill="url(#slsk-kings-h)" opacity=".95"/>' +
        '<path d="M640 120C720 106 800 108 880 114S960 110 1000 112V120Z" fill="#070D24"/>';
    } else {
      // a crescent moon, two fine gold / silver bursts and the dark line of SnakeList's forest hills
      h += '<g transform="translate(905 26)"><circle r="11" fill="#F4ECD6" opacity=".92"/><circle cx="5" cy="-3" r="10" fill="#0E1B36"/></g>' +
        burst(800, 36, 22, "#E6CB86", "#F6EFD9", 16) + burst(718, 20, 12, "#C9D3E0", "#E6CB86", 12) + burst(868, 84, 9, "#7FC49A", "#E6CB86", 10) +
        '<path d="M470 120C540 100 590 104 650 96S760 82 830 94 930 88 1000 92V120Z" fill="url(#slsk-newyear-h)"/>' +
        '<path d="M600 120l12-20 10 20zM640 120l14-26 13 26zM690 120l10-17 9 17zM905 120l13-24 12 24zM950 120l9-15 9 15z" fill="#0A1A20" opacity=".9"/>';
    }
    // phones: the box is tall and narrow - its own arrangement, everything in the empty corner right of the clock and
    // along the bottom, never behind the words
    r = theme === "kings" ? 13 : 7; var n = "";
    for (i = 0; i < 26; i++) { var nx = (rnd() * 400).toFixed(0), ny = (rnd() * 300).toFixed(0); n += '<circle cx="' + nx + '" cy="' + ny + '" r="' + (.7 + rnd() * .6).toFixed(2) + '"' + (rnd() < .3 ? ' class="tw" style="animation-delay:-' + (rnd() * 6).toFixed(1) + 's"' : "") + ' fill="#E8EEF6" opacity="' + (.3 + rnd() * .4).toFixed(2) + '"/>'; }
    var nh = '<svg class="sl-ev-sky-n" viewBox="0 0 400 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><rect width="400" height="300" fill="url(#slsk-' + theme + '-g)"/><g class="st">' + n + "</g>";
    // (seasonal-mobile-p25: the star's tail is short on phones - the long one crossed the SECONDS cell of the clock at 320-390 px)
    if (theme === "kings") nh += '<g transform="translate(352 196)"><circle r="20" fill="#F6E3A8" opacity=".12"/><path d="M0-15L2.3-2.3 15 0 2.3 2.3 0 15-2.3 2.3-15 0-2.3-2.3Z" fill="#FBEFC9"/><path d="M1 6L-11 26" stroke="#F3DFA6" stroke-width="1.1" opacity=".28"/></g>' +
      '<path d="M150 300C220 280 290 276 400 284V300Z" fill="url(#slsk-kings-h)"/>';
    else nh += burst(344, 232, 18, "#E6CB86", "#F6EFD9", 14) + burst(378, 292, 9, "#7FC49A", "#E6CB86", 10) +
      '<path d="M120 300C190 282 250 286 310 278S370 274 400 276V300Z" fill="url(#slsk-newyear-h)"/>';
    nh += "</svg>";
    // the Events window: a tall sky - the moon and bursts in the top corners, hills along the bottom, the middle kept clear
    r = theme === "kings" ? 17 : 9; var w = "";
    for (i = 0; i < 60; i++) { var wx = rnd() * 600, wy = rnd() * 430; if (wx > 170 && wx < 430 && wy > 60) continue;
      w += '<circle cx="' + wx.toFixed(0) + '" cy="' + wy.toFixed(0) + '" r="' + (.8 + rnd() * .8).toFixed(2) + '"' + (rnd() < .3 ? ' class="tw" style="animation-delay:-' + (rnd() * 6).toFixed(1) + 's"' : "") + ' fill="' + (rnd() < .3 ? "#F3E2B3" : "#E8EEF6") + '" opacity="' + (.35 + rnd() * .5).toFixed(2) + '"/>'; }
    var hh = '<svg class="sl-ev-sky-h" viewBox="0 0 600 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="600" height="500" fill="url(#slsk-' + theme + '-g)"/><g class="st">' + w + "</g>";
    if (theme === "kings") hh += '<g transform="translate(520 70)"><circle r="34" fill="#F6E3A8" opacity=".1"/><circle r="16" fill="#F6E3A8" opacity=".16"/><path d="M0-26L4-4 26 0 4 4 0 26-4 4-26 0-4-4Z" fill="#FBEFC9"/><path d="M0-13L2-2 13 0 2 2 0 13-2 2-13 0-2-2Z" fill="#fff" transform="rotate(45)" opacity=".8"/><path d="M3 9L-90 150" stroke="#F3DFA6" stroke-width="1.4" opacity=".22"/></g>' +
      '<path d="M0 500V470C120 448 230 452 330 462S520 444 600 452V500Z" fill="url(#slsk-kings-h)"/>';
    else hh += '<g transform="translate(540 64)"><circle r="15" fill="#F4ECD6" opacity=".9"/><circle cx="6.5" cy="-4" r="13.5" fill="#132550"/></g>' +
      burst(78, 84, 30, "#E6CB86", "#F6EFD9", 18) + burst(150, 40, 14, "#C9D3E0", "#E6CB86", 12) + burst(500, 160, 18, "#7FC49A", "#E6CB86", 12) +
      '<path d="M0 500V468C90 450 160 456 240 462S420 440 600 454V500Z" fill="url(#slsk-newyear-h)"/>';
    hh += "</svg>";
    return (SKY[theme] = '<span class="sl-ev-sky" aria-hidden="true">' + h + "</svg>" + nh + hh + "</span>");
  }
  function seasonBannerHtml(st) {
    var x = st.season, th = st.ev.theme, tag, title, sub, right;
    var when = '<span class="sl-ev-b-when">' + esc(whenShort(st.target)) + "</span>";
    if (st.stage === "ny-countdown") { tag = "New Year " + x.year; title = "Countdown to " + x.year; sub = "Celebrate the New Year with SnakeList"; }
    else if (st.stage === "ny-day") { tag = "1 January " + x.year; title = "Happy New Year " + x.year + "!"; sub = "Thank you for exploring snakes with us"; }
    else if (st.stage === "kings-countdown") { tag = "Dia de Reis · 6 January"; title = "Countdown to Three Kings Day"; sub = "The last celebration of the Christmas season"; }
    else { tag = "6 January " + x.year; title = "Happy Three Kings Day!"; sub = "The last day of Christmas at SnakeList"; }
    if (st.noClock) {
      var nxt = st.stage === "ny-day" ? "Three Kings Day: 6 January" : "Christmas at SnakeList ends tonight";
      right = '<span class="sl-ev-b-right sl-ev-b-greet"><span class="sl-ev-b-lab">' + esc(st.stage === "ny-day" ? "Welcome to " + x.year : "Feliz Dia de Reis") + "</span>" +
        '<span class="sl-ev-b-big">' + (st.stage === "ny-day" ? esc(String(x.year)) : ic("crown", 30)) + "</span>" +
        '<span class="sl-ev-b-when">' + esc(nxt) + "</span></span>";
    } else {
      right = '<span class="sl-ev-b-right"><span class="sl-ev-b-lab">' + esc(st.stage === "ny-countdown" ? "Time until midnight" : "Time until 6 January") + "</span>" + clockHtml(st.left, "sl-ev-mini") + when +
        '<span class="sl-ev-b-dense" aria-hidden="true">' + esc(compact(st.left)) + "</span></span>";
    }
    return seasonSky(th) + '<span class="sl-ev-b-art">' + seasonMark(th) + "</span>" +
      '<span class="sl-ev-b-txt"><small>' + esc(tag) + "</small><b>" + esc(title) + "</b><em>" + esc(sub) + "</em></span>" + right +
      '<span class="sl-ev-b-go">' + ic("arrow") + "</span>";
  }
  // v6.50 (Eduardo: "the filter buttons are in the sky"): the box goes into the page only once events.css has arrived. The
  // scripts can run before it, and the box was then put in unstyled for a moment and grew to its real size afterwards - the
  // tabs, search, filters and cards under it jumping down. (If the styles never come, it goes in after 8 s anyway.)
  var cssOk = false, cssT0 = Date.now();
  function cssReady() {
    if (cssOk) return true;
    var ls = D.querySelectorAll('link[rel="stylesheet"][href*="events.css"]'), i;
    if (!ls.length || Date.now() - cssT0 > 8000) return (cssOk = true);
    for (i = 0; i < ls.length; i++) if (ls[i].sheet) return (cssOk = true);
    return false;
  }
  function setCls(el, c) { if (el.getAttribute("class") !== c) el.className = c; }
  function banner() {
    var tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!B && !cssReady()) return;
    var st = EV.countdownState();
    if (!st) { if (B) { B.remove(); B = null; } if (W) { W.remove(); W = null; } return; }
    if (!B) {
      B = D.createElement("button"); B.type = "button"; B.id = "sl-ev-banner";
      B.addEventListener("click", function () {
        // season-p24: the first time someone opens the New Year window (26-31 Dec), a short opening plays first (once)
        var s0 = EV.countdownState();
        if (s0 && s0.stage === "ny-countdown" && !seasonSeen("nyopen" + s0.season.year)) EV.seasonFx("opening"); else EV.openCountdown();
      });
    }
    if (PUB) { if (pubWrap(tabs, st)) return; }
    else if (!B.isConnected) tabs.parentNode.insertBefore(B, tabs);
    var dn = dense();
    // (lang-fix-p23b: class names are only written when they change - this runs 4 times a second, and every DOM change makes a
    // translated page's Google Translate start its whole-page pass again)
    setCls(B, "sl-ev-banner sl-ev-t-" + st.ev.theme + (st.open ? " sl-ev-is-open" : "") + heat(st.left) + (dn ? " sl-ev-dense" : ""));
    if (W) setCls(W, "sl-ev-pubwrap sl-ev-t-" + st.ev.theme + (dn ? " sl-ev-dense" : ""));
    var key = st.ev.id + "|" + st.phase + "|" + st.kind + "|" + st.label + "|" + st.door + "|" + !!st.go + "|" + (st.greeting || "") + "|" + (st.open && PUB && !st.go && st.kind !== "season" ? comingText(st) : "") + "|" + (st.stage || "");
    if (key !== lastKey) { var keep = B.querySelector(".sl-ev-burst"); B.innerHTML = bannerHtml(st); if (keep) B.appendChild(keep); lastKey = key; fitSoon(B); }
    else {
      setDigits(B, st.left);
      var dc = B.querySelector(".sl-ev-b-dense"), ct = compact(st.left); if (dc && dc.textContent !== ct) dc.textContent = ct;
    }
    // the button's name changes once a minute at most (never every second)
    var al = st.noClock ? st.label + " " + st.ev.name + ". Open the event panel." : st.ev.name + ": " + st.label + " " + spokenMin(st.left) + " (" + whenShort(st.target) + "). Open the event countdown.";
    // (season-p24: the page knows the stage - CSS and the other seasonal modules read it; one attribute, changed only when it changes)
    var stg = st.stage || (EV.seasonStage(st.now) || {}).stage || "", H0 = D.documentElement; if (H0.getAttribute("data-sl-season") !== stg) { if (stg) H0.setAttribute("data-sl-season", stg); else H0.removeAttribute("data-sl-season"); }
    if (B.getAttribute("aria-label") !== al) B.setAttribute("aria-label", al);
    crossing(B, st, B);
  }
  /* public mode: the banner sits in a wrapper (#sl-ev-pub). It has no minimise button and can't be closed (Eduardo, 30 Nov 2026). */
  var W = null, PILL = null;
  function compact(ms) { var p = parts(ms); return (p.d ? p.d + "d " : "") + two(p.h) + "h " + two(p.m) + "m"; }
  var pillTxt = "";
  // H12 (5 Dec 2026): the Christmas event's three places, one tap from the home page, each with what is waiting there
  // ("Door 5 is ready", "2 presents ready", the Cabin). A small row under the Christmas box (never inside its button),
  // only while the Christmas event is open for the viewer. Nothing pops up: it just says it.
  var XN = null, xnKey = "";
  /* season-p24: under the New Year / Three Kings box ONE compact row instead of the Christmas row - while Christmas is
     still open (to 6 January) the Cabin and the Advent Calendar stay one tap away, with a short note; on 1 January
     "Replay the celebration", on 6 January the Three Kings Day gifts and quiz (events/festivals.js). Nothing pops up. */
  function seasonNav(st) {
    var A = EV.advent, cab = !window.SL_XMAS_OFF && !!(window.XM && XM.cabin), adv = !!(A && A.open), F = EV.fest;
    var replay = st.stage === "ny-day", kings = st.stage === "kings-day" && F && F.open;
    var items = [];
    if (replay) items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny is-feat" data-xnav="replay">' + ic("spark", 15) + "<span>Replay the celebration</span></button>");
    if (kings) items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny is-feat" data-xnav="kings">' + ic("gift", 15) + "<span>Three gifts<i class=\"xn-l\"> and the quiz</i></span></button>");
    // (the Advent progress and the Christmas tasks stay: the tasks / games have no December-only rule - the starter games are
    // there from the start and each covered door's tasks stay with it - so they are open as long as the Cabin is, to 6 January)
    var sm = adv && A.summary ? A.summary() : null, T = cab && window.SL_XMAS_TASKS && window.SL_XMAS_TASKS.summary ? window.SL_XMAS_TASKS.summary() : null;
    if (adv) items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny" data-xnav="advent">' + ic("door", 15) + '<span class="xn-l">Advent Calendar' + (sm ? " · " + sm.covered + " of " + sm.total : "") + '</span><span class="xn-s">Advent' + (sm ? " " + sm.covered + "/" + sm.total : "") + "</span></button>");
    if (T) { var tk = T.ready ? T.ready + (T.ready === 1 ? " present" : " presents") + " ready" : T.play ? T.play + (T.play === 1 ? " game" : " games") + " to play" : "All done";
      items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny" data-xnav="tasks">' + ic("gift", 15) + "<span><i class=\"xn-l\">Christmas t</i><i class=\"xn-s\">T</i>asks <b>" + esc(tk).replace(" to play", "<i class=\"xn-l\"> to play</i>") + "</b></span></button>"); }
    if (cab) items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny" data-xnav="cabin">' + ic("cabintree", 15) + "<span><i class=\"xn-l\">Christmas </i>Cabin</span></button>");
    // (28 Dec 2026) the season announcement "Christmas Isn't Over Yet!" (christmas/xmas.js SL_ANN): shown by itself once per
    // visitor; here it can be read again at any time until the end of 6 January
    if (annOk()) items.push('<button type="button" class="sl-ev-xn sl-ev-xn-ny sl-ev-xn-ann" data-xnav="ann">' + ic("spark", 15) + annLabel("xn-l") + '<span class="xn-s">News</span></button>');
    var note = (cab || adv) ? '<span class="sl-ev-xn-note">' + esc(st.stage === "kings-day" ? "Christmas is open until tonight" : "Christmas stays open until 6 January") + "</span>" : "";
    return items.length ? items.join("") + note : "";
  }
  function annOk() { try { return !!(window.SL_ANN && window.SL_ANN.openable()); } catch (e) { return false; } }
  // its title in the visitor's language (hand-written translations are kept away from the page's Google translation)
  function annLabel(cls) { var A = window.SL_ANN, own = A.own(); return '<span class="' + cls + (own ? " notranslate" : "") + '"' + (own ? ' translate="no"' : "") + ">" + esc(A.label()) + "</span>"; }
  function xnav(st) {
    if (st.kind === "season") {
      var sh = seasonNav(st), sk = "s|" + sh;
      if (!sh) { if (XN) { XN.remove(); XN = null; xnKey = ""; } return; }
      if (!XN) xnEl();
      if (XN.parentNode !== W) W.appendChild(XN);
      XN.className = "sl-ev-xnav sl-ev-xnav-season";
      XN.setAttribute("aria-label", st.ev.name);
      if (sk !== xnKey) { xnKey = sk; XN.innerHTML = sh; }
      return;
    }
    if (st.ev.pseudo && archived(st)) {
      var ak = "a|" + archived(st);
      if (!XN) xnEl();
      if (XN.parentNode !== W) W.appendChild(XN);
      if (XN.className !== "sl-ev-xnav sl-ev-xnav-season") { XN.className = "sl-ev-xnav sl-ev-xnav-season"; XN.setAttribute("aria-label", "Christmas archive"); }
      if (ak !== xnKey) { xnKey = ak; XN.innerHTML = '<button type="button" class="sl-ev-xn sl-ev-xn-ny" data-xnav="advent">' + ic("door", 15) + "<span>" + esc(archived(st)) + "</span></button>" +
        '<span class="sl-ev-xn-note">Completed · your rewards and achievements are kept</span>'; }
      return;
    }
    var A = EV.advent, s = A && A.summary && A.summary(), on = st.ev.theme === "xmas" && !window.SL_XMAS_OFF && st.open && st.go && s && s.trusted && s.today >= 1;  // (v6.68: not with Christmas switched off)
    if (!on) { if (XN) { XN.remove(); XN = null; xnKey = ""; } return; }
    if (!XN) xnEl();
    if (XN.className !== "sl-ev-xnav") { XN.className = "sl-ev-xnav"; XN.setAttribute("aria-label", "Christmas event"); xnKey = ""; }
    if (XN.parentNode !== W) W.appendChild(XN);
    var st0 = A.state(), td = s.today <= s.total ? s.today : 0, ready = td && !(st0 && st0.doors && st0.doors[td]);
    var T = window.SL_XMAS_TASKS && window.SL_XMAS_TASKS.summary ? window.SL_XMAS_TASKS.summary() : null;
    var adv = ready ? "Door " + td + " is ready to open" : "Advent Calendar · " + s.covered + " of " + s.total;
    var advS = ready ? "Door " + td + " ready" : "Advent " + s.covered + "/" + s.total;   // the phone's shorter words
    var tk = !T ? "" : T.ready ? T.ready + (T.ready === 1 ? " present" : " presents") + " ready" : T.play ? T.play + (T.play === 1 ? " game" : " games") + " to play" : "All done";
    var key = adv + "|" + tk + "|" + !!(window.XM && XM.cabin);
    if (key === xnKey) return; xnKey = key;
    XN.innerHTML = '<button type="button" class="sl-ev-xn' + (ready ? " is-hot" : "") + '" data-xnav="advent">' + ic("door", 15) + '<span class="xn-l">' + esc(adv) + '</span><span class="xn-s">' + esc(advS) + "</span></button>" +
      (T ? '<button type="button" class="sl-ev-xn' + (T.ready ? " is-hot" : "") + '" data-xnav="tasks">' + ic("gift", 15) + "<span><i class=\"xn-l\">Christmas t</i><i class=\"xn-s\">T</i>asks <b>" + esc(tk).replace(" to play", "<i class=\"xn-l\"> to play</i>") + "</b></span></button>" : "") +
      (window.XM && XM.cabin ? '<button type="button" class="sl-ev-xn" data-xnav="cabin">' + ic("cabintree", 15) + "<span><i class=\"xn-l\">Christmas </i>Cabin</span></button>" : "");
  }
  /* season-p24: after Three Kings Day the Christmas event is an ARCHIVE - for someone who took part (Advent progress in this
     browser / account), a small way back to their Christmas history until the next Christmas countdown. Nothing can be
     claimed there (the Advent Calendar's own rules), nothing is deleted. Returns the chip's words, or "". */
  function archived(st) {
    var x = EV.seasonStage(st.now), A = EV.advent, sm = A && A.summary ? A.summary() : null, xe = EV.event("xmas2026");
    if (!x || x.stage !== "after" || !A || !A.open || !sm || !sm.covered || !xe) return "";
    var y = new Date(EV.evMs(xe, "start")).getFullYear();
    return "Christmas " + y + " archive · " + sm.covered + " of " + sm.total + " doors";
  }
  function xnEl() {
    XN = D.createElement("nav"); XN.className = "sl-ev-xnav"; XN.setAttribute("aria-label", "Christmas event");
    XN.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-xnav]"); if (!b) return;
      var k = b.getAttribute("data-xnav"), A = EV.advent;
      if (k === "advent" && A && A.open) A.open();
      else if (k === "tasks" && window.SL_XMAS_TASKS) window.SL_XMAS_TASKS.open();
      else if (k === "cabin" && window.XM && XM.cabin) XM.cabin.open(true);
      else if (k === "replay") EV.seasonFx("replay");
      else if (k === "ann" && window.SL_ANN) window.SL_ANN.open();
      else if (k === "kings" && EV.fest && EV.fest.open) EV.fest.open("kings");
    });
    return XN;
  }
  // home-p23 (D23B-PANELS): the box stays where it is when only other homepage panels (the quiz, a festival) stand between it
  // and the tabs - Settings > Homepage panels can put them in another order (it used to be pulled back next to the tabs 4x a second)
  function aboveTabs(el, tabs) {
    if (el.parentNode !== tabs.parentNode) return false;
    for (var n = el.nextElementSibling; n && n !== tabs; n = n.nextElementSibling) if (!n.matches("#sl-quizp, #sl-fest-banner, .sl-ny-card")) return false;
    return n === tabs;
  }
  // returns true when minimised (the banner itself needn't be drawn)
  function pubWrap(tabs, st) {
    if (!W) {
      W = D.createElement("div"); W.id = "sl-ev-pub"; W.className = "sl-ev-pubwrap";
      // (no minimise button any more: the countdown is always there and can't be closed - Eduardo, 30 Nov 2026.
      // An old "minimised" choice in this browser, localStorage sl-ev-cd-min, is simply ignored.)
      PILL = D.createElement("button"); PILL.type = "button"; PILL.className = "sl-ev-pill"; PILL.id = "sl-ev-pill"; PILL.hidden = true;
      W.appendChild(B);
    }
    if (!W.isConnected || !aboveTabs(W, tabs)) tabs.parentNode.insertBefore(W, tabs);
    var min = false;
    setCls(W, "sl-ev-pubwrap sl-ev-t-" + st.ev.theme + (W.classList.contains("sl-ev-dense") ? " sl-ev-dense" : ""));
    if (B.hidden) B.hidden = false;
    xnav(st);
    if (!min) return false;
    var t = st.ev.short + " · " + (st.open && !st.go ? (st.now < EV.evMs(st.ev, "start") + DAY ? "coming today" : "coming soon") : compact(st.left));
    if (t !== pillTxt) {
      pillTxt = t;
      PILL.innerHTML = '<span class="sl-ev-pill-art">' + EV.art.event(st.ev.theme) + "</span><span>" + esc(t) + "</span>" + ic("arrow", 14);
      PILL.setAttribute("aria-label", st.ev.name + ": " + (st.open && !st.go ? comingText(st) : st.label + " " + spokenMin(st.left)) + ". Show the countdown again.");
    }
    return true;
  }
  // the moment it reaches zero (the state moves on to its next target): a burst, once
  function crossing(el, st, host) {
    var pt = el._evTarget, pd = el._evDone, pk = el._evKind;
    el._evTarget = st.target; el._evDone = st.done; el._evKind = st.kind;
    if (pk === "season" || st.kind === "season" || !pd) return;   // (season-p24: events/season.js has its own moments)
    // (in the big panel, the finale's own words when it has just reached the event's start - see the finale below)
    if (pt != null && pt !== st.target && st.now >= pt && st.now - pt < 5000) burst(host, (host !== B && F.zeroText) || pd);
  }
  function burst(host, text) {
    if (!host || !host.isConnected) return;
    host.style.position = host.style.position || "relative";
    var b = D.createElement("div"); b.className = "sl-ev-burst"; b.setAttribute("role", "status");
    var h = '<span class="ring"></span><span class="ring" style="animation-delay:.2s"></span><span class="sl-ev-boom">' + esc(text) + "</span>";
    if (!EV.reducedMotion()) for (var i = 0; i < 36; i++) {
      var a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 160;
      h += '<i style="--c:' + ["#E4C57A", "#B63848", "#FFF8ED", "#5fbf56", "#E4C57A"][i % 5] + ";--x:" + Math.round(Math.cos(a) * r) + "px;--y:" + Math.round(Math.sin(a) * r) + "px;--r:" + Math.round(Math.random() * 720) + "deg;animation-delay:" + (Math.random() * .2).toFixed(2) + 's"></i>';
    }
    b.innerHTML = h; host.appendChild(b); host.classList.add("sl-ev-done");
    EV.emit("countdown-zero", text);
    setTimeout(function () { b.remove(); host.classList.remove("sl-ev-done"); }, 3600);
  }

  /* ---------------- the full panel ---------------- */
  var P = null, pKey = "";
  function seasonHeroHtml(st) {
    var x = st.season, th = st.ev.theme, tz = tzName(), h, desc, title, tag;
    if (st.stage === "ny-countdown") { tag = "New Year " + x.year; title = "Countdown to " + x.year; desc = "Christmas is still here until Three Kings Day (6 January): your Cabin, decorations, Advent history and rewards stay yours. At midnight SnakeList celebrates " + x.year + " with you - you don't have to stay up: everyone who visits on 1 January gets the celebration once."; }
    else if (st.stage === "ny-day") { tag = "1 January " + x.year; title = "Happy New Year " + x.year + "!"; desc = "Thank you for exploring snakes with SnakeList. May " + x.year + " bring you many new sightings. Next: Three Kings Day on 6 January, the last celebration of the Christmas season."; }
    else if (st.stage === "kings-countdown") { tag = "Dia de Reis"; title = "Countdown to Three Kings Day"; desc = "Three Kings Day (Dia de Reis), 6 January, closes the Christmas season. Christmas stays open until the end of that day; after it, everything you earned stays in your collection."; }
    else { tag = "6 January " + x.year; title = "Happy Three Kings Day!"; desc = "Today is the last day of Christmas at SnakeList. Open the three gifts and try the Three Kings quiz. Tomorrow Christmas " + x.from + " becomes an archive - your rewards, achievements and Advent history are kept."; }
    var body = st.noClock ? '<p class="sl-ev-season-big">' + (st.stage === "ny-day" ? esc(String(x.year)) : ic("crown", 44)) + "</p>"
      : '<p class="sl-ev-for">' + esc(st.stage === "ny-countdown" ? "Time until midnight" : "Time until 6 January") + "</p>" + clockHtml(st.left, "sl-ev-after") + srHtml(st) +
        '<p class="sl-ev-when">' + esc(st.stage === "ny-countdown" ? "Midnight" : "Three Kings Day starts") + " <b>" + esc(EV.localTime(st.target, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })) + "</b>" +
        (tz ? '<span class="sl-ev-tz">Your time zone: ' + esc(tz.replace(/_/g, " ")) + "</span>" : "") + '<span class="sl-ev-utc">At midnight in your own time zone (Settings &gt; Time zone)</span></p>';
    var acts = "";
    if (st.stage === "ny-day") acts += '<button type="button" class="sl-ev-cta sl-ev-cta-season" data-go="replay">' + ic("spark", 18) + "Replay the celebration</button>";
    if (st.stage === "kings-day" && EV.fest && EV.fest.open) acts += '<button type="button" class="sl-ev-cta sl-ev-cta-season" data-go="kings">' + ic("gift", 18) + "Three gifts and the quiz</button>";
    var cab = !window.SL_XMAS_OFF && !!(window.XM && XM.cabin), adv = !!(EV.advent && EV.advent.open);
    if (cab || adv) acts += '<div class="sl-ev-season-xm"><span>' + esc(st.stage === "kings-day" ? "Christmas is open until tonight" : "Christmas stays open until 6 January") + "</span>" +
      (cab ? '<button type="button" class="sl-ev-btn" data-go="cabin">' + ic("cabintree") + "Christmas Cabin</button>" : "") +
      (adv ? '<button type="button" class="sl-ev-btn" data-go="advent">' + ic("door") + "Advent Calendar</button>" : "") + "</div>";
    if (annOk()) acts += '<div class="sl-ev-season-xm sl-ev-season-ann"><button type="button" class="sl-ev-btn" data-go="ann">' + ic("spark") + annLabel("sl-ev-ann-t") + "</button></div>";
    h = '<div class="sl-ev-hero sl-ev-hx sl-ev-season sl-ev-t-' + th + '">' + seasonSky(th) + '<div class="sl-ev-hx-in">' +
      (EV.seasonPreview ? '<p class="sl-ev-test">SEASON PREVIEW &middot; pretend time &middot; nothing is saved</p>' : "") +
      '<span class="sl-ev-hero-art">' + seasonMark(th) + '</span><p class="sl-ev-tag is-live">' + esc(tag) + "</p><h3>" + esc(title) + "</h3>" + body +
      (acts ? '<div class="sl-ev-season-acts">' + acts + "</div>" : "") + '<p class="sl-ev-desc">' + esc(desc) + "</p></div></div>";
    return h;
  }
  function heroHtml(st) {
    if (st.kind === "season") return seasonHeroHtml(st);
    var ev = st.ev, c = cdc(ev), sub = EV.isSubscriber(), el = earlyLine(ev), tz = tzName();
    var opens = EV.evMs(ev, st.kind === "early-access" ? "earlyAccess" : "start");
    var whenLab = st.kind === "early-access" ? "Your early access opens" : PUB ? (st.open ? "Started" : "Starts") : "Opens for everyone"; // v6.98 pages: a live event said "Starts" with a past date
    var tag = '<p class="sl-ev-tag' + (st.open ? " is-live" : "") + '">' + esc(tagText(st)) + "</p>";
    var body = st.open && PUB && !st.go
      ? '<p class="sl-ev-comes sl-ev-soon">' + esc(comingText(st)) + "</p>" +
        '<p class="sl-ev-for">' + esc(st.label) + "</p>" + clockHtml(st.left, "sl-ev-after") + srHtml(st)
      : st.open
      ? '<button type="button" class="sl-ev-cta" data-go="advent">' + esc(c.openButton || "Explore the event") + ic("arrow", 18) + "</button>" +
        (st.noClock ? '<p class="sl-ev-for">Merry Christmas! The New Year countdown starts tomorrow.</p>'
          : '<p class="sl-ev-for">' + esc(st.label) + "</p>" + clockHtml(st.left, "sl-ev-after") + srHtml(st))
      : (c.comes ? '<p class="sl-ev-comes">' + esc(c.comes) + "</p>" : "") +
        '<p class="sl-ev-for">' + esc(st.label) + "</p>" + clockHtml(st.left) + srHtml(st);
    return '<div class="sl-ev-hero sl-ev-hx sl-ev-t-' + ev.theme + '">' + (ev.theme === "xmas" ? frame() : "") +
      '<div class="sl-ev-hx-in">' +
      (EV.finalePreview ? '<p class="sl-ev-test sl-ev-fpv">FINALE PREVIEW &middot; pretend time &middot; reload to watch again</p>' : "") +
      '<span class="sl-ev-hero-art">' + EV.art.event(ev.theme) + "</span>" + tag +
      "<h3>" + esc(ev.name) + "</h3>" + (!PUB && st.phase === "early" && sub ? EV.earlyNoteHtml(ev) : "") + body +
      '<p class="sl-ev-when">' + esc(whenLab) + " <b>" + esc(EV.localTime(opens, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })) + "</b>" +
      (tz ? '<span class="sl-ev-tz">Your time zone: ' + esc(EV.finalePreview ? tz.replace(/_/g, " ") + (EV.tzChosen() ? " (chosen in Settings)" : " (automatic)") : tz) + "</span>" : "") +
      '<span class="sl-ev-utc">' + (ev.local ? "It starts at midnight in your own time zone (Settings &gt; Time zone)" : "Same moment everywhere: " + esc(new Date(opens).toUTCString().replace(" GMT", " UTC"))) + "</span></p>" +
      (el && !(sub && st.open) ? '<p class="sl-ev-early">' + ic("crown", 14) + esc(el) + "</p>" : "") +
      '<p class="sl-ev-desc">' + esc(PUB && ev.publicDescription && !st.go ? ev.publicDescription : ev.description) + "</p></div>" + (ev.theme === "xmas" ? heroGiftsSvg() : "") + "</div>";
  }
  /* what the event holds, in the order people use it: the Advent Calendar, the Cabin, the grand prize, the
     achievements (the preview only; read-only - the numbers come from the Advent Calendar's own state) */
  function insideHtml(st) {
    var ev = st && st.ev, cfg = EV.cfg || {}, gp = cfg.grandPrize, adv = ev && ev.advent && EV.advent && EV.advent.event === ev ? EV.advent : null;
    var cabin = !!(window.XM && window.XM.cabin && window.XM.cabin.open);
    if (!adv) return '<div class="sl-ev-row">' + '<button type="button" class="sl-ev-btn pri" data-go="advent">' + ic("door") + "Advent Calendar</button>" +
      '<button type="button" class="sl-ev-btn" data-go="ach">' + ic("star") + "Seasonal achievements</button></div>";
    var s = adv.stats ? adv.stats() : { covered: 0, complete: false }, n = s.covered || 0, N = ev.advent.days;
    var aSub = st.open && st.door ? "Door " + st.door + " is open today" : "Door 1 opens " + EV.localTime(EV.wallMs(ev.advent.firstDoor), { day: "numeric", month: "long" });
    var h = '<section class="sl-ev-inside" aria-label="Inside the event"><h3 class="sl-ev-h3 sl-ev-inside-h">Inside the event</h3><div class="sl-ev-tiles">' +
      '<button type="button" class="sl-ev-tile is-advent" data-go="advent"><span class="sl-ev-tile-ic">' + ic("door", 22) + "</span>" +
      "<span class=\"sl-ev-tile-t\"><b>Advent Calendar</b><small>" + N + " doors, one a day · " + n + " of " + N + " covered</small><em>" + esc(aSub) + "</em></span>" + ic("arrow", 16) + "</button>" +
      (cabin ? '<button type="button" class="sl-ev-tile is-cabin" data-go="cabin"><span class="sl-ev-tile-ic">' + ic("cabintree", 22) + "</span>" +
        "<span class=\"sl-ev-tile-t\"><b>Christmas Cabin</b><small>Decorate the tree, keep the fire going, open task presents</small><em>Your cosy room</em></span>" + ic("arrow", 16) + "</button>" : "") +
      "</div>";
    if (gp) h += '<button type="button" class="sl-ev-rbox sl-ev-legendary sl-ev-gpmini ' + (s.complete ? "is-done" : n ? "is-progress" : "is-locked") + '" data-go="advent">' +
      '<span class="sl-ev-rbox-art">' + EV.art.serpent(s.complete ? "" : "dim") + "</span>" +
      '<span class="sl-ev-rbox-txt"><span class="sl-ev-gp-k">Grand prize · all ' + N + " doors</span>" +
      '<span class="sl-ev-rbox-t"><b>' + esc(gp.name) + '</b><span class="sl-ev-limited">Limited</span></span>' +
      '<span class="sl-ev-rbar" aria-hidden="true"><i style="width:' + Math.round(n / N * 100) + '%"></i></span>' +
      '<small class="sl-ev-rbox-p">' + (s.complete ? "Unlocked - it's in your collection" : n + " / " + N + " doors · once in a lifetime") + "</small></span></button>";
    h += '<button type="button" class="sl-ev-tile sl-ev-tile-slim is-ach" data-go="ach"><span class="sl-ev-tile-ic">' + ic("star", 20) + "</span>" +
      "<span class=\"sl-ev-tile-t\"><b>Seasonal achievements</b><small>Christmas badges to collect while the event lasts</small></span>" + ic("arrow", 16) + "</button></section>";
    return h;
  }
  function panelHtml(st) {
    var h = st ? heroHtml(st) : '<p class="sl-ev-muted">No event is coming up right now.</p>';
    if (!PUB) h += insideHtml(st) + '<div class="sl-ev-row sl-ev-more">' +
      '<button type="button" class="sl-ev-btn" data-go="subscribe">' + ic("crown") + "Subscriber benefits</button>" +
      '<button type="button" class="sl-ev-btn" data-go="cursor">' + ic("cursor") + "Cursor customization</button></div>";
    if (st && st.ev.pseudo && archived(st)) h += '<section class="sl-ev-archive"><h3 class="sl-ev-h3">' + esc(archived(st).split(" · ")[0]) + "</h3><p class=\"sl-ev-muted\">The Christmas event is complete. Everything you earned - rewards, achievements, opened doors and your Cabin's progress - stays yours. Nothing new can be claimed.</p>" +
      '<button type="button" class="sl-ev-btn" data-go="advent">' + ic("door") + "Your Advent history</button></section>";
    var up = st && st.kind === "season" ? [] : EV.upcoming().filter(function (e) { return !st || e.id !== st.ev.id; });   // (season-p24: the New Year / Kings window has its own story; no stale "coming up" Christmas)
    if (up.length) h += '<h3 class="sl-ev-h3">Coming up</h3><ul class="sl-ev-list">' + up.map(function (e) {
      return '<li class="sl-ev-t-' + e.theme + '"><span>' + EV.art.event(e.theme) + "</span><span><b>" + esc(e.name) + "</b><small>" +
        esc(EV.localTime(EV.evMs(e, "start"), { day: "numeric", month: "long", year: "numeric" })) + (!PUB && e.earlyAccess ? " · early access for subscribers" : "") + (!PUB && e.promo && e.promo.label ? " · " + esc(e.promo.label) : "") + "</small></span></li>";
    }).join("") + "</ul>";
    h += '<p class="sl-ev-muted" style="margin-top:10px" data-timecheck>' + timeLine() + "</p>";
    return h;
  }
  function timeLine() {
    if (EV.time.trusted()) return ic("check", 13) + " Time checked with the SnakeList server - changing your device clock changes nothing.";
    if (EV.time.failed()) return "Couldn't check the time with the server, so nothing can be unlocked until you're back online. (The countdown uses this device's clock.)";
    return "Checking the time with the server…";
  }
  function pkey(st) { return st ? st.ev.id + st.phase + st.kind + st.label + !!st.go + (st.greeting || "") + (st.open && PUB && !st.go ? comingText(st) : "") : ""; }
  EV.openCountdown = function () {
    var st = EV.countdownState();
    P = EV.panel("sl-ev-cd", "Events", panelHtml(st), { cls: st ? "sl-ev-t-" + st.ev.theme : "", onClose: function () { P = null; } });
    pKey = pkey(st); var P0 = P; setTimeout(function () { fitSoon(P0); }, 450);   // (after the panel's slide-in)
    P.addEventListener("click", function (e) {
      var g = e.target.closest("[data-go]"); if (!g) return;
      var w = g.getAttribute("data-go");
      if (w === "advent") { var go = EV.xmasOpener() || (EV.advent && EV.advent.open); if (go) go(); }
      if (w === "replay") { P.close(); EV.seasonFx("replay"); }
      if (w === "ann" && window.SL_ANN) { P.close(); setTimeout(function () { window.SL_ANN.open(); }, 220); }
      if (w === "kings" && EV.fest && EV.fest.open) { P.close(); EV.fest.open("kings"); }
      if (w === "cabin" && window.XM && XM.cabin) { P.close(); XM.cabin.open(true); }
      // v6.79: the presents in the Events window lead to a surprise present in the Cabin (an Easter egg; the Cabin shows it)
      if (w === "cabin-surprise" && window.XM && XM.cabin) { try { sessionStorage.setItem("sl-cabin-surprise", "countdown"); } catch (er) {} P.close(); XM.cabin.open(true);
        try { window.dispatchEvent(new CustomEvent("sl:cabin-surprise", { detail: { from: "countdown" } })); } catch (er) {} }
      if (w === "subscribe" && EV.subscribe) EV.subscribe.open();
      if (w === "cursor" && EV.cursor) EV.cursor.open();
      if (w === "ach") { P.close(); if (window.SL_openAch) window.SL_openAch(); setTimeout(function () { var s = D.getElementById("sl-ev-ach"); if (s) s.scrollIntoView({ block: "start" }); }, 80); }
    });
    return P;
  };
  function panelTick() {
    if (!P || !P.isConnected) return;
    var st = EV.countdownState(); if (!st) return;
    var key = pkey(st), hero = P.querySelector(".sl-ev-hero");
    var box = P.querySelector(".sl-ev-box"); box.className = "sl-achbox sl-ev-box" + heat(st.left) + (EV.finalePreview && lastMinute(st) ? " sl-ev-lastmin" : "");
    if (key !== pKey && hero) {
      var fresh = D.createElement("div"); fresh.innerHTML = heroHtml(st); fresh = fresh.firstChild;
      fresh._evTarget = hero._evTarget; fresh._evDone = hero._evDone;
      hero.replaceWith(fresh); hero = fresh; pKey = key; fitSoon(fresh);
      [].slice.call(P.classList).forEach(function (c) { if (/^sl-ev-t-/.test(c)) P.classList.remove(c); });
      P.classList.add("sl-ev-t-" + st.ev.theme);
    } else if (hero) { setDigits(hero, st.left); setSr(hero, st); }
    if (hero) crossing(hero, st, hero);
    var tl = P.querySelector("[data-timecheck]"); if (tl) { var t = timeLine(); if (tl._t !== t) { tl.innerHTML = t; tl._t = t; } }
  }

  /* ---------------- the finale: the last minute before the event starts ----------------
     LAST 60 SECONDS: the big panel opens by itself (once; not while someone is typing in a field - then as soon as
     they leave it or stop typing for 5 seconds), showing just the seconds, big. LAST 10 SECONDS: the whole display glows Christmas red and
     green, swapping once a second with a soft 0.45 s fade (1 colour change per second - well under the 3 flashes
     per second photosensitivity limit), a see-through tint that is strongest at the edges (never more than 0.42
     opacity) and never over the panel itself. With "reduce motion" (device or Settings) it is a calm, steady
     red-and-green glow instead. AT ZERO: "SnakeList Christmas is here!" for a few seconds, then it fades away and
     the countdown carries on as it always does at the start (in public mode, while the Christmas event isn't
     switched on, it says the event is coming today). Only for the event's own start (kind "public"), never for
     the later "Time until Christmas / New Year" targets. Nothing here unlocks anything. */
  var F = { target: null, opened: false, waiting: false, armed: null, zeroAt: 0, zeroText: "" }, FX = null;
  var ZERO_TEXT = "SnakeList Christmas is here!";
  function lastMinute(st) { return !!st && st.kind === "public" && !st.open && st.left > 0 && st.left <= MIN; }
  // "typing" = a text field has the focus AND a key was pressed in the last 5 seconds (a field that merely has the
  // focus - an idle search box - doesn't hold the panel back)
  var keyAt = -1e9;
  ["keydown", "input", "compositionupdate"].forEach(function (n) { D.addEventListener(n, function () { keyAt = performance.now(); }, true); });
  function typing() {
    if (performance.now() - keyAt > 5000) return false;
    var a = D.activeElement; if (!a || a === D.body) return false;
    if (a.isContentEditable) return true;
    if (a.tagName === "TEXTAREA" || a.tagName === "SELECT") return true;
    return a.tagName === "INPUT" && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(a.type || "text");
  }
  function autoOpen() { if (!P || !P.isConnected) EV.openCountdown(); }
  function deferOpen() {
    if (F.waiting) return; F.waiting = true;
    D.addEventListener("focusout", function h() {
      setTimeout(function () {
        if (!F.waiting) { D.removeEventListener("focusout", h, true); return; }   // already shown
        if (typing()) return;   // moved on to another field: keep waiting
        D.removeEventListener("focusout", h, true); F.waiting = false;
        var st = EV.countdownState();
        if (lastMinute(st) || F.zeroAt) autoOpen();
      }, 0);
    }, true);
  }
  function fxEl() {
    if (!FX) {
      FX = D.createElement("div"); FX.className = "sl-ev-fin"; FX.id = "sl-ev-fin"; FX.setAttribute("aria-hidden", "true");
      FX.innerHTML = '<i class="r"></i><i class="g"></i><i class="z"></i><div class="sl-ev-fin-n"></div><div class="sl-ev-fin-msg">' + esc(ZERO_TEXT) + "</div>";
    }
    // inside the open panel (over its dimmed background, under the panel itself), else over the page
    var host = P && P.isConnected ? P : D.body;
    if (FX.parentNode !== host) {
      if (host === P) P.insertBefore(FX, P.querySelector(".sl-achbox")); else D.body.appendChild(FX);
    }
    FX.classList.toggle("solo", host !== P);
    FX.classList.toggle("calm", EV.reducedMotion());
    return FX;
  }
  function fxOff() {
    if (P) { P.classList.remove("sl-ev-finp"); P.removeAttribute("data-fin"); }
    if (!FX || !FX.parentNode) return;
    var x = FX; FX = null; x.classList.add("out");
    setTimeout(function () { x.remove(); }, 1000);
  }
  // the preview only: while the opening, "How well do you know snakes?" or a tutorial has the screen, its
  // pretend clock waits at 1:01 - the last minute then starts once they are done (it never covers them)
  function firstVisitBusy() {
    var tl = D.getElementById("tour-layer");
    return !window.__introDone || !!D.querySelector("#sl-level.open") || (tl && !tl.hidden)
      || !!(window.SL_TOUR && window.SL_TOUR.pending && window.SL_TOUR.pending());
  }
  function finaleTick(st) {
    if (EV.finalePreview && EV.finaleHold && !F.opened && st && st.kind === "public" && !st.open && st.left <= MIN + SEC && firstVisitBusy()) { EV.finaleHold(MIN + SEC); return; }
    if (st && st.kind === "public" && !st.open && F.target !== st.target) { F.target = st.target; F.opened = false; }
    if (lastMinute(st) && !F.opened) { F.opened = true; if (typing()) deferOpen(); else autoOpen(); }
    // (in case the field went away without a focusout - removed, or the window lost focus first)
    else if (F.waiting && !typing() && (lastMinute(st) || F.zeroAt)) { F.waiting = false; autoOpen(); }
    var now = st ? st.now : EV.time.display();
    // zero: the event's start has just been reached after the final seconds were shown
    if (F.armed != null && now >= F.armed) {
      var late = now - F.armed; F.armed = null;
      if (late < 8000) { F.zeroAt = now; F.zeroText = ZERO_TEXT; try { sessionStorage.setItem("sl-cd-fin-played", "1"); } catch (e) {} }
    }
    if (F.zeroAt) {
      if (now - F.zeroAt < 4500) {
        var z = fxEl(); z.setAttribute("data-c", "zero");
        if (P && P.isConnected) { P.classList.add("sl-ev-finp"); P.setAttribute("data-fin", "zero"); }
        return;
      }
      F.zeroAt = 0; F.zeroText = ""; fxOff(); return;
    }
    if (lastMinute(st) && st.left <= 10 * SEC) {
      F.armed = st.target;
      // the colour follows the number on screen (whole seconds, as the clock shows them): one change per second
      var secs = Math.floor(st.left / SEC), c = secs % 2 ? "red" : "green", x = fxEl();
      x.setAttribute("data-c", c);
      var n = x.querySelector(".sl-ev-fin-n"); if (n.textContent !== String(secs)) n.textContent = secs;
      if (P && P.isConnected) { P.classList.add("sl-ev-finp"); P.setAttribute("data-fin", c); }
      return;
    }
    if (FX) fxOff();
  }

  /* ---------------- the last ten seconds of ANY countdown: SnakeList flashes (v6.51, Eduardo) ----------------
     Whatever the banner counts to (the opening, Christmas Day, New Year...), in its final ten seconds: a big 10 ... 1 in
     the middle of the screen (the New Year preview's design, in the event's colours; it never takes clicks and is read
     out politely), the countdown box glows in time with it and the screen's edges flash softly once a second.
     Reduce motion (or SnakeList's calm setting): no flashing or glowing at all - just the numbers.
     Stands aside for the New Year preview's own 10 ... 1 and for the finale preview's big panel. */
  var TEN = null, tenN = -1, EDGE = null;
  function finalTen(st) {
    var H = D.documentElement, left = st ? st.left : 0, n = Math.floor(left / SEC),
      // (perf-p25: the New Year preview's own 10 ... 1 - events/newyear.js, loaded only with the events preview on - is looked
      // for only then: searching the whole page for it 4 times a second cost a slow phone ~15 ms a second for nothing)
      ny = !!(window.SL_EV && window.SL_EV.on) && !!D.querySelector(".sl-ny-ten");
    var other = ny || !!(FX && FX.isConnected && !FX.classList.contains("out"));
    var show = !!st && left > 0 && n <= 10 && !D.hidden, on = show || ny;
    H.classList.toggle("sl-ev-final10", on);
    H.classList.toggle("sl-ev-final10-calm", EV.reducedMotion());
    if (on && !EDGE) { EDGE = D.createElement("div"); EDGE.className = "sl-ev-edge"; EDGE.setAttribute("aria-hidden", "true"); D.body.appendChild(EDGE); }
    else if (!on && EDGE) { EDGE.remove(); EDGE = null; }
    // (whole seconds, as the box shows them: 10 ... 1 with its digits; in the last part-second only the flash goes on)
    if (!show || other || n < 1) { if (TEN) { TEN.remove(); TEN = null; tenN = -1; } return; }
    if (!TEN) {
      TEN = D.createElement("div"); TEN.setAttribute("role", "status"); TEN.setAttribute("aria-live", "polite"); TEN.setAttribute("aria-atomic", "true");
      TEN.innerHTML = '<span class="sl-ev-ten-k"></span><b></b>'; D.body.appendChild(TEN);
    }
    TEN.className = "sl-ev-ten sl-ev-t-" + st.ev.theme + (n <= 3 ? " last" : "");
    var k = TEN.firstChild, lab = String(st.label || "").replace(/\s+in$/i, "");
    if (k.textContent !== lab) k.textContent = lab;
    if (n !== tenN) { tenN = n; var b = TEN.lastChild; b.textContent = n; b.classList.remove("tick"); void b.offsetWidth; b.classList.add("tick"); }
  }
  EV.finalTenEl = function () { return TEN; };

  /* ---------------- the season's cinematic moments (events/season.js + season.css, fetched only when needed) ----------------
     EV.seasonFx(what, opts) - "replay" (the New Year celebration again, by choice), "auto" (the stage's automatic moments:
     the last ten seconds, midnight, the once-per-visitor 1 January celebration), "preview:<stage>". */
  var SQ = [], SLOAD = false;
  EV.seasonFx = function (what, opts) {
    if (window.SL_SEASON) return window.SL_SEASON.run(what, opts);
    SQ.push([what, opts]);
    if (SLOAD) return; SLOAD = true;
    var R = (window.SL_EV && window.SL_EV.root) || "events/", me = D.querySelector('script[src*="countdown.js"]'), q = me && me.src.indexOf("?") > 0 ? me.src.slice(me.src.indexOf("?")) : "";
    var l = D.createElement("link"); l.rel = "stylesheet"; l.href = R + "season.css" + q; (D.head || D.documentElement).appendChild(l);
    var sc = D.createElement("script"); sc.src = R + "season.js" + q; sc.async = true;
    sc.onload = function () { if (window.SL_SEASON) SQ.splice(0).forEach(function (a) { window.SL_SEASON.run(a[0], a[1]); }); };
    (D.head || D.documentElement).appendChild(sc);
  };
  // the automatic moments are asked for only when one can be due (a few minutes before a celebrated midnight, or the
  // celebration day itself) - on every other day season.js is never fetched
  function seasonSeen(k) { try { return EV.seasonPreview ? sessionStorage.getItem("sl-season-pv:seen:" + k) : localStorage.getItem("sl-season:seen:" + k); } catch (e) { return null; } }
  var sAsk = 0;
  function seasonAuto(st) {
    if (window.SL_SEASON || SLOAD || !st) return;
    var now = st.now, x = EV.seasonStage(now); if (!x) return;
    if (performance.now() - sAsk < 5000) return; sAsk = performance.now();
    var soon = function (t) { return t - now > 0 && t - now < 3 * MIN; };
    var due = soon(x.ny) || soon(x.kings) || soon(x.xmas) || (x.stage === "ny-day" && !seasonSeen("newyear" + x.year)) ||
      (x.stage === "xmas-day" && !seasonSeen("xmas" + (x.year || ""))) ||   // (25 Dec: the once-per-visitor Christmas celebration)
      (x.stage === "kings-day" && x.end - now > 90 * SEC && !seasonSeen("kings" + x.year));   // (6 Jan: the once-per-visitor Three Kings Day moment)
    if (due) EV.seasonFx("auto");
  }
  // the season preview: ?season-preview=<stage> (events/season.js lists the stages; nothing is saved or awarded)
  try { var spv = /[?&]season-preview=([a-z-]+)/.exec(location.search); if (spv) setTimeout(function () { EV.seasonFx("preview:" + spv[1]); }, 0); } catch (e) {}

  /* ---------------- ticking ---------------- */
  function tick() {
    if (D.hidden) return;
    var st = null;
    // (the finale is a preview for now: only with Settings > Previews > "Countdown finale + time zone", which also pretends
    // the start is about 70 seconds away - see EV.finalePreview in core.js)
    if (EV.finalePreview) try { st = EV.countdownState(); finaleTick(st); } catch (e) { console.error(e); }
    try { banner(); panelTick(); } catch (e) { console.error(e); }
    try { st = st || EV.countdownState(); if (!(window.SL_SEASON && window.SL_SEASON.ownsTen(st))) finalTen(st); else finalTen(null); seasonAuto(st); } catch (e) { console.error(e); }
  }
  setInterval(tick, 250);
  EV.on("tz", function () { lastKey = ""; pKey = "~"; tick(); });
  // the clock for other event modules (the New Year preview counts down with the very same digits)
  EV.clock = { html: clockHtml, set: setDigits, spokenMin: spokenMin, compact: compact, when: whenShort };
  EV.on("sub", function () { lastKey = ""; pKey = "~"; tick(); });
  // the "Inside the event" cards follow the Advent Calendar (doors covered, grand-prize progress)
  EV.on("advent", function () { var o = P && P.isConnected && P.querySelector(".sl-ev-inside"), st = o && EV.countdownState(); if (o && st) { var f = D.createElement("div"); f.innerHTML = insideHtml(st); if (f.firstChild) o.replaceWith(f.firstChild); } });
  EV.on("time", function () { lastKey = ""; tick(); });
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", tick); else tick();
})();
