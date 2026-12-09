/* SnakeList events - the 2027 small festivals and the events calendar (window.SL_EVENTS.fest).
   Eduardo, 8 Dec 2026: one consistent event framework, every event with its own personality - and "make the small festivals
   like st patrick, three kings, lunar new year, carnival and easter SMALLER than christmas". So each festival here is ONE
   compact panel, never a 3D world:
     * its own artwork and colours (Three Kings: night blue, stars and gold; Lunar New Year: red, gold, lanterns and the Goat;
       Carnival: bright ribbons, confetti and masks; St Patrick's Day: emerald and gold; Easter: a spring meadow and eggs),
     * a short learning section (with sources), one or two small activities, a collectible and three achievements.
   The framework (the same for every festival):
     DATES     events/festival-dates.js (window.SL_FESTIVALS, Lisbon calendar days) is the only source: start/end of every
               config.js event with `festival:` are worked out from it here (config.js spells the same instants out).
     STATUS    LIVE (its dates, by the trusted server time) / COMING SOON / PREVIEW (the "festivals" preview, before or after
               its dates) / ENDED. One festival is featured at a time (SL_FESTIVALS priority: Lunar New Year before Carnival
               while they share 6-8 February); the others say "also on now".
     BANNER    a slim card above the tabs, only from 3 days before (COMING SOON, with an exact countdown) and on the days (LIVE).
               Never during the opening, never a pop-up, no sound; it can be hidden (remembered per festival and status), and
               the coming-soon one stays away while another event's countdown (Christmas / New Year) is on the page.
     PANELS    the app's own panel (EV.panel). LIVE: the activities count. Before the dates the public sees a teaser only; the
               preview can play everything, clearly labelled PREVIEW, and nothing is saved or awarded. After the end: an
               archive - what you collected stays yours, the activities can be practised, nothing can be earned any more.
     REWARDS   recorded ONLY when EV.time.now() (the server's time, never the device clock) is inside the festival's dates:
               localStorage "sl-fest" (TEST mode: "sl-fest:test"); the achievements (config.js, stat "fest:...") are worked
               out by events/achievements.js through EV.festStat and kept in the account (eventProgress, create-only; the
               Firestore rules repeat the dates). The collectible is the reward of the festival's "collect" achievement.
     CALENDAR  EV.fest.calendar() (also #events in the address): every event - live, next (with its countdown), later, past.
     EFFECTS   gentle motion inside the artwork only; off with "reduce motion", SnakeList's Calm setting or the panel's
               Decorations switch (localStorage sl-fest-fx = "0").
   Preview switches (the "festivals" preview only): ?fest=<theme> shows that festival's banner as on its day (PREVIEW),
   ?fest-date=YYYY-MM-DD shows the banner and calendar as on that Lisbon day (display only - nothing unlocks), ?fest=off. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.fest) return;
  var D = document, H = D.documentElement, CFG = EV.cfg, esc = EV.esc, PUB = !!EV.pub;
  if (PUB && CFG.festivalsPublic === false) return;
  var SRC = (D.currentScript && D.currentScript.src) || "";
  var ROOT = SRC ? SRC.replace(/festivals\.js.*$/, "") : ((window.SL_EV && window.SL_EV.root) || "events/");
  var QV = SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "";
  var LIS = "Europe/Lisbon", DAY = 864e5, SOON = 3 * DAY;
  var F = EV.fest = { ready: false };
  var LIST = CFG.events.filter(function (e) { return !!e.festival; });
  function byId(id) { return CFG.events.filter(function (e) { return e.id === id; })[0] || null; }
  function byTheme(t) { return LIST.filter(function (e) { return e.theme === t || e.festival === t || e.id === t; })[0] || null; }

  /* ---------------- switches ---------------- */
  function pvOn() {
    if (PUB) return false;
    try {
      if (window.SL_PREVIEWS && window.SL_PREVIEWS.on) return !!window.SL_PREVIEWS.on("festivals");
      if (window.SL_PREVIEW_ON) return !!window.SL_PREVIEW_ON("festivals");
      return localStorage.getItem("sl-art-preview-festivals") === "1";
    } catch (e) { return false; }
  }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  (function () {
    var q = location.search, m = /[?&]fest=([^&#]*)/.exec(q), d = /[?&]fest-date=([^&#]*)/.exec(q);
    if (m) ss("sl-fest-force", /^(off|none|auto)$/.test(m[1]) ? null : decodeURIComponent(m[1]));
    if (d) ss("sl-fest-date", /^\d{4}-\d\d-\d\d$/.test(d[1]) ? d[1] : null);
  })();
  function fxOn() { var v = null; try { v = localStorage.getItem("sl-fest-fx"); } catch (e) {} return v !== "0" && !EV.reducedMotion(); }
  function fxPaint() { H.classList.toggle("slf-nofx", !fxOn()); }

  /* ---------------- dates: from SL_FESTIVALS (Lisbon calendar days) ---------------- */
  function easter(y) {   // Western (Gregorian) Easter Sunday, as a UTC midnight - the anonymous Gregorian algorithm
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      n = h + l - 7 * m + 114;
    return Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  function entry(fid) { var L = (window.SL_FESTIVALS && window.SL_FESTIVALS.list) || []; for (var i = 0; i < L.length; i++) if (L[i].id === fid) return L[i]; return null; }
  function md(s, y) { var p = String(s).split("-"); return Date.UTC(y, +p[0] - 1, +p[1]); }
  // the festival's first and last Lisbon calendar day (as UTC midnights), or null when the table has no date for that year
  function days(f, y) {
    if (!f) return null;
    if (f.rel === "easter") { var e = easter(y); return [e + f.days[0] * DAY, e + f.days[1] * DAY]; }
    if (f.dates) { if (!f.dates[y]) return null; var b = md(f.dates[y], y), dd = f.days || [0, 0]; return [b + dd[0] * DAY, b + dd[1] * DAY]; }
    if (f.from) { var s0 = md(f.from, y), e0 = md(f.to, y); if (e0 < s0) e0 = md(f.to, y + 1); return [s0, e0]; }
    return null;
  }
  // midnight at the start of a Lisbon calendar day, as an instant
  function lisMid(day) { return EV.wallMs(day, LIS); }
  F.windowOf = function (ev) { var d = days(entry(ev.festival), ev.year); return d ? { days: d, start: lisMid(d[0]), end: lisMid(d[1] + DAY) } : null; };
  F.easter = easter;
  function applyDates() {
    LIST.forEach(function (ev) {
      var w = F.windowOf(ev);
      if (w) { ev.start = new Date(w.start).toISOString(); ev.end = new Date(w.end).toISOString(); ev.days = w.days; ev.dated = true; }
      else ev.dated = false;   // no date in the table for that year: "date to be confirmed", never a guess
    });
  }
  function prio(ev) { var f = entry(ev.festival); return (f && f.priority) || 0; }
  function sMs(ev) { return EV.ms(ev.start); }
  function eMs(ev) { return EV.ms(ev.end); }

  /* ---------------- time ---------------- */
  // the time the banner and the calendar show: the server's time (the device's until it answers) - or, in the preview only,
  // ?fest-date= (a Lisbon day, from noon). Nothing is ever earned from it: see live().
  var PD = null;
  function dnow() {
    var pd = pvOn() && ss("sl-fest-date");
    if (pd) { if (!PD || PD.d !== pd) PD = { d: pd, at: lisMid(md(pd.slice(5), +pd.slice(0, 4))) + 12 * 36e5, p0: performance.now() }; return PD.at + (performance.now() - PD.p0); }
    return EV.time.display();
  }
  function status(ev, t) { if (!ev.dated) return "tbc"; if (t >= eMs(ev)) return "ended"; if (t >= sMs(ev)) return "live"; return "soon"; }
  // really live: the TRUSTED time is inside its dates (the only thing that lets anything be recorded)
  function live(ev) { var n = EV.time.now(); return !!ev && !ev.noRecord && ev.dated && n != null && n >= sMs(ev) && n < eMs(ev); }
  F.live = live; F.status = function (id, t) { var ev = byId(id) || byTheme(id); return ev ? status(ev, t == null ? dnow() : t) : "unknown"; };

  /* ---------------- formatting ---------------- */
  var FMT = {};
  function fmt(t, o, tz) {
    var k = JSON.stringify(o) + "|" + (tz || "");
    try { if (!FMT[k]) FMT[k] = new Intl.DateTimeFormat("en-GB", tz ? Object.assign({ timeZone: tz }, o) : o); return FMT[k].format(new Date(t)); }
    catch (e) { return new Date(t).toUTCString(); }
  }
  function dayRange(ev) {   // "Wednesday 6 January 2027" / "Saturday 6 – Tuesday 9 February 2027"
    if (!ev.dated) return "Date to be confirmed";
    var a = ev.days[0], b = ev.days[1], full = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
    if (a === b) return fmt(a, full, "UTC");
    var sameM = fmt(a, { month: "long" }, "UTC") === fmt(b, { month: "long" }, "UTC");
    return fmt(a, sameM ? { weekday: "long", day: "numeric" } : { weekday: "long", day: "numeric", month: "long" }, "UTC") + " – " + fmt(b, full, "UTC");
  }
  function shortRange(ev) {
    if (!ev.dated) return "Date to be confirmed";
    var a = ev.days[0], b = ev.days[1];
    return a === b ? fmt(a, { day: "numeric", month: "short" }, "UTC") : fmt(a, { day: "numeric" }, "UTC") + "–" + fmt(b, { day: "numeric", month: "short" }, "UTC");
  }
  // the viewer's own clock at the start, when it isn't the same as Lisbon's ("" in Lisbon, London...)
  function localNote(ev) {
    var z = (EV.tzName && EV.tzName()) || ""; if (!z || !ev.dated) return "";
    var o = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
    var a = fmt(sMs(ev), o, z), b = fmt(sMs(ev), o, LIS);
    return a === b ? "" : "In your time zone (" + z.replace(/_/g, " ") + ") it starts " + a + ".";
  }
  function two(n) { return n < 10 ? "0" + n : "" + n; }
  function left(ms) {
    ms = Math.max(0, ms); var d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
    return d ? d + (d === 1 ? " day " : " days ") + two(h) + " h " + two(m) + " min" : two(h) + ":" + two(m) + ":" + two(s);
  }
  function sayLeft(ms) {   // for screen readers: whole minutes only
    var d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4);
    return (d ? d + " days " : "") + (h ? h + " hours " : "") + m + " minutes";
  }

  /* ---------------- progress (real) and practice (preview, never saved) ---------------- */
  function KEY() { return EV.testMode && EV.testMode() ? "sl-fest:test" : "sl-fest"; }
  function store() { return EV.ls.get(KEY(), {}) || {}; }
  var PR = {};   // practice / preview progress, per event: this page only
  function count(v) { return v && typeof v === "object" ? Object.keys(v).length : v ? 1 : 0; }
  function complete(ev, d) { var c = ev.collect || {}; return Object.keys(c).every(function (k) { return count(d[k]) >= c[k]; }); }
  function prog(ev) { return live(ev) ? store()[ev.id] || {} : (PR[ev.id] = PR[ev.id] || {}); }
  // one step of an activity: recorded for real ONLY while the festival is live by the trusted time; otherwise practice
  function mark(ev, key, sub) {
    var real = live(ev), all = real ? store() : null, d = real ? (all[ev.id] = all[ev.id] || {}) : (PR[ev.id] = PR[ev.id] || {});
    var ts = real ? new Date(EV.time.now()).toISOString() : "practice", ch = false, coll = false;
    if (sub != null) { d[key] = d[key] || {}; if (!d[key][sub]) { d[key][sub] = ts; ch = true; } }
    else if (!d[key]) { d[key] = ts; ch = true; }
    if (!d.coll && complete(ev, d)) { d.coll = ts; ch = coll = true; }
    if (real && ch) {
      EV.ls.set(KEY(), all);
      if (EV.seasonal && EV.seasonal.evaluate) setTimeout(EV.seasonal.evaluate, 150);
      EV.emit("festival", ev.id);
      if (coll && ev.collectible) EV.toast(EV.art.icon("gift", 15) + " Collectible: <b>" + esc(ev.collectible.name) + "</b> is yours");
    }
    return { real: real, coll: coll };
  }
  F.mark = function (id, key, sub) { var ev = byId(id) || byTheme(id); return ev ? mark(ev, key, sub) : null; };
  F.progress = function (id) { var ev = byId(id) || byTheme(id); return ev ? JSON.parse(JSON.stringify(store()[ev.id] || {})) : {}; };
  F.practice = function (id) { var ev = byId(id) || byTheme(id); return ev ? JSON.parse(JSON.stringify(PR[ev.id] || {})) : {}; };
  // events/achievements.js asks this for every achievement with stat "fest:<activity>" (real progress only)
  EV.festStat = function (a) {
    var ev = byId(a.event); if (!ev || !ev.festival) return 0;
    return count((store()[ev.id] || {})[String(a.stat).slice(5)]);
  };
  function earnedAch() { return EV.ls.get(EV.testMode && EV.testMode() ? "sl-ev-ach:test" : "sl-ev-ach", {}) || {}; }
  // the collectible is yours if it was recorded here or its "collect" achievement is in the account (kept for good)
  function owned(ev) {
    var d = store()[ev.id] || {}; if (d.coll) return d.coll;
    var a = CFG.achievements.filter(function (x) { return x.event === ev.id && x.stat === "fest:coll"; })[0], e = earnedAch();
    return a && e[a.id] != null ? e[a.id] || "kept" : null;
  }
  F.owned = function (id) { var ev = byId(id) || byTheme(id); return ev ? owned(ev) : null; };

  /* ================================================================ artwork (original SnakeList artwork, SVG) ===== */
  var UID = 0;
  function uid(p) { return "slf" + p + (++UID); }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function star(cx, cy, R, r, n, rot) {
    var p = [], k; rot = rot || -Math.PI / 2;
    for (k = 0; k < n * 2; k++) { var a = rot + k * Math.PI / n, q = k % 2 ? r : R; p.push((cx + Math.cos(a) * q).toFixed(1) + " " + (cy + Math.sin(a) * q).toFixed(1)); }
    return "M" + p.join("L") + "Z";
  }
  function egg(cx, cy, w, h) {   // an egg, wider at the bottom
    var x0 = cx - w / 2, x1 = cx + w / 2, top = cy - h * 0.55, bot = cy + h * 0.45;
    return "M" + cx + " " + top + "C" + (cx + w * 0.42) + " " + top + " " + x1 + " " + (cy - h * 0.02) + " " + x1 + " " + (cy + h * 0.12) +
      "C" + x1 + " " + (bot - h * 0.04) + " " + (cx + w * 0.26) + " " + bot + " " + cx + " " + bot +
      "C" + (cx - w * 0.26) + " " + bot + " " + x0 + " " + (bot - h * 0.04) + " " + x0 + " " + (cy + h * 0.12) +
      "C" + x0 + " " + (cy - h * 0.02) + " " + (cx - w * 0.42) + " " + top + " " + cx + " " + top + "Z";
  }
  function shamrock(x, y, s, rot, fill, vein) {
    var heart = "M0 0C-2.2 -6 -12 -7.5 -12 -15.5C-12 -21.5 -5 -23.5 0 -17.5C5 -23.5 12 -21.5 12 -15.5C12 -7.5 2.2 -6 0 0Z";
    return '<g transform="translate(' + x + " " + y + ") rotate(" + (rot || 0) + ") scale(" + s + ')">' +
      '<path d="M0 0C1 9 4 16 9 22" stroke="' + fill + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      [0, 120, 240].map(function (a) { return '<path transform="rotate(' + a + ')" d="' + heart + '" fill="' + fill + '"/>' + (vein ? '<path transform="rotate(' + a + ')" d="M0 -3V-15" stroke="' + vein + '" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>' : ""); }).join("") + "</g>";
  }
  function gift(x, y, w, h, body, ribbon, open, id) {   // an elegant gift box; open = the lid lifted with a star rising
    var lidH = Math.max(9, h * 0.2), lift = open ? -h * 0.42 : 0, cx = x + w / 2;
    return '<g class="slf-giftbox">' +
      (open ? '<path class="slf-tw" d="' + star(cx, y - h * 0.08, w * 0.2, w * 0.06, 4) + '" fill="url(#' + id + 'g)"/>' : "") +
      '<rect x="' + x + '" y="' + (y + lidH * 0.6) + '" width="' + w + '" height="' + (h - lidH * 0.6) + '" rx="3" fill="' + body + '"/>' +
      '<rect x="' + x + '" y="' + (y + lidH * 0.6) + '" width="' + w + '" height="' + (h - lidH * 0.6) + '" rx="3" fill="url(#' + id + 's)"/>' +
      '<rect x="' + (cx - w * 0.07) + '" y="' + (y + lidH * 0.6) + '" width="' + (w * 0.14) + '" height="' + (h - lidH * 0.6) + '" fill="' + ribbon + '"/>' +
      '<g transform="translate(0 ' + lift + ')"><rect x="' + (x - w * 0.05) + '" y="' + y + '" width="' + (w * 1.1) + '" height="' + lidH + '" rx="3" fill="' + body + '"/>' +
      '<rect x="' + (x - w * 0.05) + '" y="' + y + '" width="' + (w * 1.1) + '" height="' + lidH + '" rx="3" fill="url(#' + id + 's)" opacity=".7"/>' +
      '<rect x="' + (cx - w * 0.07) + '" y="' + y + '" width="' + (w * 0.14) + '" height="' + lidH + '" fill="' + ribbon + '"/>' +
      '<ellipse cx="' + (cx - w * 0.13) + '" cy="' + (y - 4) + '" rx="' + (w * 0.15) + '" ry="' + (w * 0.08) + '" transform="rotate(-24 ' + (cx - w * 0.13) + " " + (y - 4) + ')" fill="none" stroke="' + ribbon + '" stroke-width="3.2"/>' +
      '<ellipse cx="' + (cx + w * 0.13) + '" cy="' + (y - 4) + '" rx="' + (w * 0.15) + '" ry="' + (w * 0.08) + '" transform="rotate(24 ' + (cx + w * 0.13) + " " + (y - 4) + ')" fill="none" stroke="' + ribbon + '" stroke-width="3.2"/>' +
      '<circle cx="' + cx + '" cy="' + (y - 1.5) + '" r="3.6" fill="' + ribbon + '"/></g></g>';
  }
  function lantern(x, y, s, lit, id) {   // a round red lantern hanging from y (top of its string) - lit or not
    var by = y + 26 * s, body = lit ? "url(#" + id + "r)" : "#6E1A20", rib = lit ? "#F6D27A" : "#9C6A3A";
    return '<g class="slf-lan' + (lit ? " is-lit" : "") + '" style="transform-origin:' + x + "px " + y + 'px">' +
      '<path d="M' + x + " " + (y - 40) + "V" + (by - 22 * s) + '" stroke="#E8C26A" stroke-width="1.4" opacity=".8"/>' +
      (lit ? '<circle cx="' + x + '" cy="' + (by + 6 * s) + '" r="' + (44 * s) + '" fill="url(#' + id + 'l)"/>' : "") +
      '<rect x="' + (x - 9 * s) + '" y="' + (by - 24 * s) + '" width="' + (18 * s) + '" height="' + (6 * s) + '" rx="' + (2 * s) + '" fill="#D9A93F"/>' +
      '<ellipse cx="' + x + '" cy="' + (by + 6 * s) + '" rx="' + (24 * s) + '" ry="' + (25 * s) + '" fill="' + body + '"/>' +
      '<ellipse cx="' + x + '" cy="' + (by + 6 * s) + '" rx="' + (13 * s) + '" ry="' + (25 * s) + '" fill="none" stroke="' + rib + '" stroke-width="' + (1.3 * s) + '" opacity=".75"/>' +
      '<path d="M' + x + " " + (by - 19 * s) + "V" + (by + 31 * s) + '" stroke="' + rib + '" stroke-width="' + (1.3 * s) + '" opacity=".75"/>' +
      '<rect x="' + (x - 9 * s) + '" y="' + (by + 29 * s) + '" width="' + (18 * s) + '" height="' + (5 * s) + '" rx="' + (2 * s) + '" fill="#D9A93F"/>' +
      '<path d="M' + (x - 4 * s) + " " + (by + 34 * s) + "v" + (14 * s) + "M" + x + " " + (by + 34 * s) + "v" + (17 * s) + "M" + (x + 4 * s) + " " + (by + 34 * s) + "v" + (14 * s) + '" stroke="#E8B64A" stroke-width="' + (1.6 * s) + '" stroke-linecap="round"/></g>';
  }
  function cloud(x, y, s, col) {   // a little auspicious-cloud scroll
    return '<path transform="translate(' + x + " " + y + ") scale(" + s + ')" d="M0 0c0-8 10-11 15-5c2-9 16-9 18 0c6-5 15 0 12 7c-3 5-9 4-11 0M15 -5c-4 4-2 10 3 10M33 0c-3 4 0 9 4 9" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function blossom(x, y, r) {
    var p = ""; for (var k = 0; k < 5; k++) { var a = k * 72 * Math.PI / 180 - Math.PI / 2; p += '<circle cx="' + (x + Math.cos(a) * r * 0.62).toFixed(1) + '" cy="' + (y + Math.sin(a) * r * 0.62).toFixed(1) + '" r="' + (r * 0.5).toFixed(1) + '" fill="#F6B9C6"/>'; }
    return p + '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.28) + '" fill="#F9E08B"/>';
  }
  function goat(cx, cy, s, col, dark) {   // a stylised goat head for the Year of the Goat (original drawing)
    return '<g transform="translate(' + cx + " " + cy + ") scale(" + s + ')">' +
      '<path d="M-7 -14C-14 -30 -30 -34 -38 -24C-31 -27 -23 -24 -16 -13Z" fill="' + col + '"/><path d="M7 -14C14 -30 30 -34 38 -24C31 -27 23 -24 16 -13Z" fill="' + col + '"/>' +
      '<ellipse cx="-19" cy="-6" rx="10" ry="4.5" transform="rotate(20 -19 -6)" fill="' + col + '"/><ellipse cx="19" cy="-6" rx="10" ry="4.5" transform="rotate(-20 19 -6)" fill="' + col + '"/>' +
      '<path d="M0 -17C-11 -17 -14 -8 -12 4L-6 22C-4 27 4 27 6 22L12 4C14 -8 11 -17 0 -17Z" fill="' + col + '"/>' +
      '<path d="M-3 25L0 36L3 25Z" fill="' + col + '"/>' +
      '<ellipse cx="-6" cy="-2" rx="2.4" ry="1.6" fill="' + dark + '"/><ellipse cx="6" cy="-2" rx="2.4" ry="1.6" fill="' + dark + '"/>' +
      '<path d="M-3 17Q0 19 3 17" stroke="' + dark + '" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>';
  }
  function mask(cx, cy, s, a, b, trim, id, eyes) {   // a masquerade mask
    return '<g transform="translate(' + cx + " " + cy + ") scale(" + s + ')">' +
      '<path d="M-100 -8C-90 -38 -40 -40 0 -20C40 -40 90 -38 100 -8C105 22 75 40 45 32C25 27 15 14 0 14C-15 14 -25 27 -45 32C-75 40 -105 22 -100 -8Z" fill="url(#' + id + 'm)"/>' +
      '<path d="M-100 -8C-90 -38 -40 -40 0 -20C40 -40 90 -38 100 -8C105 22 75 40 45 32C25 27 15 14 0 14C-15 14 -25 27 -45 32C-75 40 -105 22 -100 -8Z" fill="url(#' + id + 'p)" opacity=".5"/>' +
      '<path d="M-100 -8C-90 -38 -40 -40 0 -20C40 -40 90 -38 100 -8C105 22 75 40 45 32C25 27 15 14 0 14C-15 14 -25 27 -45 32C-75 40 -105 22 -100 -8Z" fill="none" stroke="' + trim + '" stroke-width="3.5"/>' +
      '<ellipse cx="-45" cy="-2" rx="25" ry="13" transform="rotate(8 -45 -2)" fill="' + eyes + '" stroke="' + trim + '" stroke-width="2"/><ellipse cx="45" cy="-2" rx="25" ry="13" transform="rotate(-8 45 -2)" fill="' + eyes + '" stroke="' + trim + '" stroke-width="2"/>' +
      '<path d="M-6 -26L0 -44L6 -26Z" fill="' + trim + '"/></g>';
  }
  function defsBase(id) {
    return '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBEBB5"/><stop offset=".5" stop-color="#DDB560"/><stop offset="1" stop-color="#A57E2E"/></linearGradient>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>' +
      '<radialGradient id="' + id + 'r" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#FF6A4D"/><stop offset=".6" stop-color="#D8262C"/><stop offset="1" stop-color="#9C1219"/></radialGradient>' +
      '<radialGradient id="' + id + 'l"><stop offset="0" stop-color="#FFC56B" stop-opacity=".55"/><stop offset="1" stop-color="#FFC56B" stop-opacity="0"/></radialGradient>';
  }
  var ART = {};
  ART.kings = function () {
    var id = uid("k"), R = rnd(7), st = "";
    for (var i = 0; i < 46; i++) { var x = R() * 640, y = R() * 150, r = 0.6 + R() * 1.5; st += '<circle class="' + (i % 5 ? "" : "slf-tw") + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(2) + '" fill="#FFF4D2" opacity="' + (0.35 + R() * 0.6).toFixed(2) + '" style="animation-delay:' + (R() * 4).toFixed(2) + 's"/>'; }
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1338"/><stop offset=".62" stop-color="#2A2160"/><stop offset="1" stop-color="#3E2C66"/></linearGradient>' +
      '<radialGradient id="' + id + 'h"><stop offset="0" stop-color="#FFF6D6" stop-opacity=".95"/><stop offset=".3" stop-color="#F3D48A" stop-opacity=".45"/><stop offset="1" stop-color="#F3D48A" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3D48A" stop-opacity=".45"/><stop offset="1" stop-color="#F3D48A" stop-opacity="0"/></linearGradient></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/>' + st +
      '<path d="M462 70L382 220H552Z" fill="url(#' + id + 'v)" opacity=".55"/>' +
      '<circle cx="468" cy="64" r="78" fill="url(#' + id + 'h)"/>' +
      '<path class="slf-glow" d="' + star(468, 64, 38, 8, 4) + '" fill="url(#' + id + 'g)"/><path d="' + star(468, 64, 20, 5, 4, -Math.PI / 4) + '" fill="#FFF3C8" opacity=".9"/><circle cx="468" cy="64" r="5" fill="#fff"/>' +
      '<path d="M0 182C110 158 220 200 340 180S560 150 640 176V220H0Z" fill="#1A1840"/><path d="M0 204C140 186 250 214 380 200S560 190 640 206V220H0Z" fill="#100F2C"/>' +
      gift(56, 140, 70, 62, "#7A1F3D", "#E3BF68", false, id) + gift(146, 116, 62, 86, "#1F5E4A", "#E3BF68", false, id) + gift(226, 152, 54, 50, "#2C3F8C", "#E3BF68", false, id) +
      // the Star-Gold Ball Python, curled into its ball like a Bolo-Rei
      '<g transform="translate(560 186)"><ellipse rx="42" ry="13" fill="none" stroke="url(#' + id + 'g)" stroke-width="10"/><ellipse rx="42" ry="13" fill="none" stroke="#6B4B1A" stroke-width="3" stroke-dasharray="7 12" opacity=".7"/>' +
      '<ellipse cy="-12" rx="32" ry="10" fill="none" stroke="url(#' + id + 'g)" stroke-width="9"/><ellipse cy="-12" rx="32" ry="10" fill="none" stroke="#6B4B1A" stroke-width="3" stroke-dasharray="6 11" stroke-dashoffset="4" opacity=".7"/>' +
      '<ellipse cy="-23" rx="21" ry="7.5" fill="none" stroke="url(#' + id + 'g)" stroke-width="8"/>' +
      '<path d="M14 -27C22 -36 34 -36 38 -30C40 -26 34 -22 26 -23" fill="url(#' + id + 'g)"/><circle cx="31" cy="-30" r="1.8" fill="#2A1B08"/>' +
      '<path d="' + star(0, -46, 9, 3, 4) + '" fill="#FFF0BC"/></g></svg>';
  };
  ART.lunar = function () {
    var id = uid("l");
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<radialGradient id="' + id + 'b" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#C41F2B"/><stop offset=".7" stop-color="#8A1119"/><stop offset="1" stop-color="#5E0A11"/></radialGradient></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/>' +
      cloud(30, 190, 1.4, "rgba(242,193,78,.35)") + cloud(470, 196, 1.2, "rgba(242,193,78,.3)") + cloud(250, 30, 1, "rgba(242,193,78,.22)") + cloud(560, 150, 0.9, "rgba(242,193,78,.25)") +
      // a plum-blossom branch (the winter flower of the new year)
      '<path d="M-6 30C40 36 70 58 92 52S140 30 168 40M70 52C80 70 78 86 92 96M128 40C134 26 150 18 160 20" stroke="#3A1A12" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      blossom(96, 50, 9) + blossom(150, 34, 8) + blossom(90, 94, 7) + blossom(160, 20, 6) + blossom(40, 34, 7) +
      '<g class="slf-sway" style="transform-origin:84px 18px">' + lantern(84, 58, 1.05, true, id) + "</g>" + '<g class="slf-sway slf-d2" style="transform-origin:548px 30px">' + lantern(548, 70, 1.15, true, id) + "</g>" + '<g class="slf-sway slf-d3" style="transform-origin:608px 0px">' + lantern(608, 40, 0.75, true, id) + "</g>" +
      '<circle cx="320" cy="106" r="66" fill="#7A0D16" stroke="url(#' + id + 'g)" stroke-width="3.5"/><circle cx="320" cy="106" r="57" fill="none" stroke="#E7BE62" stroke-width="1.2" stroke-dasharray="2 5" opacity=".8"/>' +
      goat(320, 102, 1.15, "url(#" + id + "g)", "#6A0B12") + "</svg>";
  };
  ART.carnival = function () {
    var id = uid("c"), R = rnd(31), cf = "", cols = ["#F2B53A", "#E0457B", "#2BB3A3", "#8A6BE0", "#F07D3A", "#FFFFFF"];
    for (var i = 0; i < 54; i++) { var x = R() * 640, y = R() * 220, c = cols[i % cols.length]; cf += '<rect class="' + (i % 4 ? "" : "slf-fall") + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (3 + R() * 4).toFixed(1) + '" height="' + (2 + R() * 3).toFixed(1) + '" rx="1" fill="' + c + '" opacity="' + (0.55 + R() * 0.4).toFixed(2) + '" transform="rotate(' + Math.round(R() * 180) + " " + x.toFixed(0) + " " + y.toFixed(0) + ')" style="animation-delay:' + (R() * 5).toFixed(2) + 's"/>'; }
    var pen = function (y0, sag, n, off) {
      var s = '<path d="M-10 ' + y0 + "Q320 " + (y0 + sag) + " 650 " + y0 + '" stroke="#F4E6C8" stroke-width="1.5" fill="none" opacity=".7"/>';
      for (var k = 0; k < n; k++) { var t = (k + 0.5) / n, x = -10 + 660 * t, y = y0 + 2 * sag * t * (1 - t); s += '<path d="M' + (x - 12).toFixed(1) + " " + y.toFixed(1) + "L" + (x + 12).toFixed(1) + " " + y.toFixed(1) + "L" + x.toFixed(1) + " " + (y + 24).toFixed(1) + 'Z" fill="' + cols[(k + off) % 5] + '"/>'; }
      return s;
    };
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B1656"/><stop offset=".55" stop-color="#1D2F63"/><stop offset="1" stop-color="#0F4C5C"/></linearGradient>' +
      '<linearGradient id="' + id + 'm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E0457B"/><stop offset=".5" stop-color="#F07D3A"/><stop offset="1" stop-color="#8A6BE0"/></linearGradient>' +
      '<pattern id="' + id + 'p" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 10Q7 0 14 10" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/></pattern></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/>' + pen(14, 30, 14, 0) +
      '<path d="M-10 190C80 150 140 220 230 180S380 140 470 184S600 200 650 160" stroke="#2BB3A3" stroke-width="5" fill="none" opacity=".75" stroke-linecap="round"/>' +
      '<path d="M-10 206C90 176 170 226 260 196S420 168 520 204S620 196 650 182" stroke="#F2B53A" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>' + cf +
      // feathers, then the mask with its coral-banded snake curling along the lower edge
      '<path d="M226 92C200 60 204 26 222 8C228 40 236 66 238 92Z" fill="#2BB3A3"/><path d="M236 92C222 56 232 26 252 12C250 44 250 70 248 94Z" fill="#F2B53A"/><path d="M246 94C244 62 262 38 284 30C272 56 264 78 258 98Z" fill="#E0457B"/>' +
      mask(330, 118, 1.05, 0, 0, "#F2C94C", id, "#1A1238") +
      '<path d="M226 150C262 172 300 150 330 162S396 176 432 150" stroke="#D8413A" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<path d="M226 150C262 172 300 150 330 162S396 176 432 150" stroke="#1B1B1B" stroke-width="10" fill="none" stroke-dasharray="7 21" stroke-dashoffset="-6"/>' +
      '<path d="M226 150C262 172 300 150 330 162S396 176 432 150" stroke="#F4D35E" stroke-width="10" fill="none" stroke-dasharray="3 25" stroke-dashoffset="-2"/>' +
      '<ellipse cx="438" cy="146" rx="10" ry="7" transform="rotate(-30 438 146)" fill="#1B1B1B"/><circle cx="441" cy="143" r="1.6" fill="#F4D35E"/><path d="M446 140l7 -4m-7 4l8 0" stroke="#D8413A" stroke-width="1.4" stroke-linecap="round"/></svg>';
  };
  ART.stpatrick = function () {
    var id = uid("p"), R = rnd(17), sh = "", cols = ["#3FA66B", "#2E8B57", "#5BBF7F", "#2A7A4E"];
    for (var i = 0; i < 9; i++) sh += shamrock(Math.round(20 + R() * 600), Math.round(20 + R() * 120), (0.45 + R() * 0.5).toFixed(2), Math.round(R() * 90 - 45), cols[i % 4], "#CFF2DA");
    var knot = ""; for (var k = 0; k < 24; k++) knot += '<circle cx="' + (k * 28 + 6) + '" cy="212" r="16" fill="none" stroke="#D9B45A" stroke-width="1.4" opacity=".4"/>';
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B3A2A"/><stop offset=".7" stop-color="#145F44"/><stop offset="1" stop-color="#1B6E50"/></linearGradient></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/>' + sh +
      '<ellipse cx="160" cy="150" rx="220" ry="16" fill="#E9F6EE" opacity=".06"/><ellipse cx="500" cy="138" rx="200" ry="12" fill="#E9F6EE" opacity=".07"/>' +
      '<path d="M0 168C90 140 170 150 250 164S420 138 520 152S610 160 640 150V220H0Z" fill="#0F4D37"/><path d="M0 190C120 172 230 196 350 182S560 176 640 188V220H0Z" fill="#0A3828"/>' +
      // the sea on the right, and a green-and-gold snake leaving: the legend, told with a wink
      '<path d="M520 178C560 172 600 182 640 176V220H520Z" fill="#164E6A" opacity=".85"/><path d="M528 190q10 -5 20 0t20 0t20 0t20 0t20 0" stroke="#9FD3E6" stroke-width="1.5" fill="none" opacity=".7"/>' +
      '<path d="M360 176C396 150 430 196 466 168S510 150 528 166" stroke="#2FA56A" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<path d="M360 176C396 150 430 196 466 168S510 150 528 166" stroke="url(#' + id + 'g)" stroke-width="11" fill="none" stroke-dasharray="4 14"/>' +
      '<ellipse cx="534" cy="162" rx="10" ry="7" transform="rotate(-20 534 162)" fill="#2FA56A"/><circle cx="537" cy="159" r="1.7" fill="#0A2A1C"/>' +
      '<circle cx="320" cy="92" r="52" fill="none" stroke="url(#' + id + 'g)" stroke-width="3"/>' + shamrock(320, 98, 2.1, 0, "#4CB878", "#DDF5E5") + knot + "</svg>";
  };
  // v6.99: redrawn - a clearer spring sky and meadow, the painted eggs moved out from under the title, and the hatchling
  // is now a real snake hatching: a corn snake (a common egg-laying snake) slipping out of the slit it cut in its
  // leathery, oval egg, next to the rest of its clutch
  ART.easter = function () {
    var id = uid("e"), R = rnd(53), gr = "", fl = "";
    for (var i = 0; i < 90; i++) { var x = i * 7.3 + R() * 4, h = 12 + R() * 22; gr += '<path d="M' + x.toFixed(1) + " 220L" + (x + 2 + R() * 4).toFixed(1) + " " + (220 - h).toFixed(1) + "L" + (x + 6).toFixed(1) + ' 220Z" fill="' + (i % 3 ? "#4E9A45" : "#7DC062") + '"/>'; }
    [[46, 190, "#FFFFFF"], [128, 198, "#F7C8D6"], [262, 194, "#FFF2B8"], [508, 196, "#FFFFFF"], [606, 186, "#D8C7F2"]].forEach(function (f) {
      var p = ""; for (var j = 0; j < 8; j++) { var a = j * Math.PI / 4; p += '<ellipse cx="' + (f[0] + Math.cos(a) * 6).toFixed(1) + '" cy="' + (f[1] + Math.sin(a) * 6).toFixed(1) + '" rx="4.4" ry="2.3" transform="rotate(' + (j * 45) + " " + (f[0] + Math.cos(a) * 6).toFixed(1) + " " + (f[1] + Math.sin(a) * 6).toFixed(1) + ')" fill="' + f[2] + '"/>'; }
      fl += '<path d="M' + f[0] + " " + (f[1] + 5) + "V220" + '" stroke="#3F8A3C" stroke-width="2"/>' + p + '<circle cx="' + f[0] + '" cy="' + f[1] + '" r="3.4" fill="#F2C14E"/>';
    });
    function decEgg(cx, cy, w, h, base, deco, kind, rot) {
      var cid = uid("ec"), d = "";
      if (kind === "zig") for (var q = -3; q < 4; q++) d += '<path d="M' + (cx - w) + " " + (cy + q * 8) + "l7 -4.5l7 4.5l7 -4.5l7 4.5l7 -4.5l7 4.5l7 -4.5l7 4.5" + '" stroke="' + deco + '" stroke-width="2.2" fill="none"/>';
      if (kind === "dot") for (var a2 = 0; a2 < 14; a2++) d += '<circle cx="' + (cx - w / 2 + (a2 % 4) * w / 3.2 + 4).toFixed(1) + '" cy="' + (cy - h / 2 + Math.floor(a2 / 4) * h / 3.6 + 6).toFixed(1) + '" r="2.2" fill="' + deco + '"/>';
      if (kind === "band") d += '<rect x="' + (cx - w) + '" y="' + (cy - 5) + '" width="' + (2 * w) + '" height="5" fill="' + deco + '"/><rect x="' + (cx - w) + '" y="' + (cy + 5) + '" width="' + (2 * w) + '" height="2.6" fill="' + deco + '"/><rect x="' + (cx - w) + '" y="' + (cy - 13) + '" width="' + (2 * w) + '" height="2.6" fill="' + deco + '"/>';
      return '<g transform="rotate(' + (rot || 0) + " " + cx + " " + (cy + h * .4) + ')"><clipPath id="' + cid + '"><path d="' + egg(cx, cy, w, h) + '"/></clipPath><path d="' + egg(cx, cy, w, h) + '" fill="' + base + '"/><g clip-path="url(#' + cid + ')">' + d + '</g><path d="' + egg(cx, cy, w, h) + '" fill="url(#' + id + 'v)"/></g>';
    }
    // an oval, leathery snake egg lying on its side
    function snakeEgg(cx, cy, rx, ry, rot) { return '<g transform="rotate(' + rot + " " + cx + " " + cy + ')"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#F6F1E4" stroke="#CFC4A6" stroke-width="1"/><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + id + 'v)"/><path d="M' + (cx - rx * .55) + " " + (cy - ry * .45) + "Q" + cx + " " + (cy - ry * .8) + " " + (cx + rx * .5) + " " + (cy - ry * .5) + '" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7" stroke-linecap="round"/></g>'; }
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8CC8EA"/><stop offset=".55" stop-color="#CFE9F3"/><stop offset="1" stop-color="#FFF3D6"/></linearGradient>' +
      '<radialGradient id="' + id + 'u"><stop offset="0" stop-color="#FFF8DC"/><stop offset=".35" stop-color="#FFEDB0" stop-opacity=".7"/><stop offset="1" stop-color="#FFEDB0" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id + 'v" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#5a4a2a" stop-opacity=".22"/></radialGradient>' +
      '<linearGradient id="' + id + 'c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F29A55"/><stop offset="1" stop-color="#D9652E"/></linearGradient></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/><circle cx="560" cy="40" r="96" fill="url(#' + id + 'u)"/>' +
      // soft clouds
      '<g fill="#fff" opacity=".75"><ellipse cx="420" cy="46" rx="34" ry="9"/><ellipse cx="440" cy="40" rx="20" ry="10"/><ellipse cx="150" cy="30" rx="28" ry="7"/><ellipse cx="166" cy="25" rx="15" ry="8"/></g>' +
      '<path d="M0 150C110 122 230 142 330 132S530 114 640 138V220H0Z" fill="#A9D88E"/><path d="M0 178C120 162 260 182 380 170S560 160 640 174V220H0Z" fill="#82C268"/>' + fl +
      // the painted eggs, on the right, nestled in the grass
      '<ellipse cx="540" cy="203" rx="70" ry="7" fill="#3E7A35" opacity=".25"/>' +
      decEgg(490, 186, 30, 38, "#BFE3F5", "#FFFFFF", "zig", -8) + decEgg(556, 190, 26, 33, "#FBE7A6", "#E59A5C", "dot", 6) + decEgg(600, 184, 32, 41, "#DCCBF4", "#8A6BC8", "band", 4) +
      // the snake clutch: two whole eggs and the one the hatchling is leaving
      '<ellipse cx="392" cy="197" rx="54" ry="6" fill="#3E7A35" opacity=".28"/>' +
      snakeEgg(360, 186, 21, 12.5, -6) + snakeEgg(420, 189, 20, 12, 8) +
      '<g transform="rotate(-4 388 178)">' + snakeEgg(388, 178, 22, 13, 0) +
      '<path d="M396 168.5Q404 166 409 170" stroke="#8A7A5A" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>' +
      // the hatchling corn snake: dark edge, orange body with red saddles, then the head
      '<path d="M402 171C399 161 404 152 413 148C421 144.5 425 139 424 132" fill="none" stroke="#5A2814" stroke-width="11" stroke-linecap="round"/>' +
      '<path d="M402 171C399 161 404 152 413 148C421 144.5 425 139 424 132" fill="none" stroke="url(#' + id + 'c)" stroke-width="9.2" stroke-linecap="round"/>' +
      '<path d="M402 171C399 161 404 152 413 148C421 144.5 425 139 424 132" fill="none" stroke="#B3322A" stroke-width="6.4" stroke-dasharray="5 6.5" stroke-dashoffset="3"/>' +
      '<path d="M400.6 165C399.6 158 402.6 153 408 150" fill="none" stroke="#FFD9A8" stroke-width="1.4" opacity=".6" stroke-linecap="round"/>' +
      '<g transform="translate(423.6 129) rotate(-72) scale(1.45)"><path d="M-4 -4.6C2 -5.6 8.6 -4.4 12 -1.6C13.4 -.4 13.4 1.2 12 2.2C8.4 4.8 2 5.8 -4 4.6Z" fill="#E8853F" stroke="#5A2814" stroke-width="1"/>' +
      '<path d="M0 -2.6C3 -3.2 6 -2.8 8.4 -1.6" stroke="#B3322A" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="6.4" cy="-1.9" r="1.55" fill="#2A140A"/><circle cx="6.8" cy="-2.3" r=".5" fill="#fff"/>' +
      '<path d="M13 .4l5 -1.2m-5 1.2l4.6 2" stroke="#D8413A" stroke-width="1" stroke-linecap="round"/></g>' + gr + "</svg>";
  };
  // the small round emblems (banner, calendar, collectibles)
  var EMB = {
    kings: function (id) { return '<circle cx="32" cy="32" r="31" fill="#1E1F4F"/><ellipse cx="32" cy="42" rx="17" ry="6" fill="none" stroke="url(#' + id + 'g)" stroke-width="5"/><ellipse cx="32" cy="35" rx="12" ry="4.5" fill="none" stroke="url(#' + id + 'g)" stroke-width="4.5"/><path d="M38 30c4-4 9-3 10 0c0 2-3 3-6 2" fill="url(#' + id + 'g)"/><path d="' + star(32, 18, 9, 2.6, 4) + '" fill="#FFF0BC"/>'; },
    lunar: function (id) { return '<circle cx="32" cy="32" r="31" fill="#7A0D16"/>' + lantern(32, 14, 0.78, true, id) + '<path d="M26 12c0-5 12-5 12 0" stroke="#7FC36A" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="38.5" cy="11.5" r="1.8" fill="#7FC36A"/>'; },
    carnival: function (id) { return '<circle cx="32" cy="32" r="31" fill="#2B1656"/>' + mask(32, 34, 0.24, 0, 0, "#F2C94C", id, "#1A1238") + '<rect x="10" y="12" width="4" height="3" fill="#2BB3A3" transform="rotate(20 12 13)"/><rect x="48" y="14" width="4" height="3" fill="#F2B53A" transform="rotate(-25 50 15)"/><rect x="46" y="48" width="4" height="3" fill="#E0457B"/>'; },
    stpatrick: function (id) { return '<circle cx="32" cy="32" r="31" fill="#0F4D37"/><circle cx="32" cy="32" r="25" fill="none" stroke="url(#' + id + 'g)" stroke-width="2.5"/>' + shamrock(32, 34, 1, 0, "#4CB878", "#DDF5E5"); },
    easter: function (id) { return '<circle cx="32" cy="32" r="31" fill="#DDEFD3"/><path d="' + egg(32, 38, 26, 32) + '" fill="#FBF4E2"/><path d="M19 34l4 -4l4 4l4 -4l4 4l4 -4l4 4l3 -3" stroke="#C9B48A" stroke-width="1.6" fill="none"/><path d="M30 30C27 20 34 14 40 13" stroke="#6DAA5C" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="42" cy="12.5" r="4.6" fill="#6DAA5C"/><circle cx="43.5" cy="11.5" r="1.2" fill="#1E2A16"/>'; },
    xmas: function (id) { return '<circle cx="32" cy="32" r="31" fill="#174A31"/><path d="M32 12L46 44H18Z" fill="#2E8B57"/><path d="M32 20L42 44H22Z" fill="#3FA66B" opacity=".6"/><rect x="29" y="44" width="6" height="7" fill="#7A5A3A"/><path d="' + star(32, 12, 6, 2, 5) + '" fill="url(#' + id + 'g)"/>'; },
    newyear: function (id) { var p = ""; for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6; p += '<path d="M' + (32 + Math.cos(a) * 7).toFixed(1) + " " + (30 + Math.sin(a) * 7).toFixed(1) + "L" + (32 + Math.cos(a) * 20).toFixed(1) + " " + (30 + Math.sin(a) * 20).toFixed(1) + '" stroke="' + (k % 2 ? "#E2C98F" : "#C9D1DC") + '" stroke-width="2.2" stroke-linecap="round"/>'; } return '<circle cx="32" cy="32" r="31" fill="#0B1533"/>' + p + '<circle cx="32" cy="30" r="3" fill="#FBF8F1"/>'; },
    anniversary: function (id) { return '<circle cx="32" cy="32" r="31" fill="#145F44"/><circle cx="32" cy="32" r="24" fill="none" stroke="url(#' + id + 'g)" stroke-width="2.5" stroke-dasharray="3 3"/><text x="32" y="42" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="url(#' + id + 'g)">1</text>'; },
    other: function (id) { return '<circle cx="32" cy="32" r="31" fill="#56635B"/><path d="M20 40c0-8 24-6 24-14s-10-8-14-4" stroke="#E9EFEA" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="29" cy="22" r="1.8" fill="#E9EFEA"/>'; }
  };
  function emblem(theme, size) {
    var id = uid("m"), f = EMB[theme] || EMB.other;
    return '<svg class="slf-emb" viewBox="0 0 64 64" width="' + (size || 44) + '" height="' + (size || 44) + '" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E0457B"/><stop offset=".5" stop-color="#F07D3A"/><stop offset="1" stop-color="#8A6BE0"/></linearGradient><pattern id="' + id + 'p" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 10Q7 0 14 10" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/></pattern></defs>' + f(id) + "</svg>";
  }
  F.emblem = emblem; F.art = function (theme) { return ART[theme] ? ART[theme]() : ""; };

  /* ================================================================ the festivals' content ===== */
  // (facts are kept short and plain; each festival names its sources)
  var C = {};
  C.kings = {
    title: "Three Kings Day", tag: "Stars, gold and three gifts",
    learn: '<p><b>Three Kings Day</b> (Epiphany; in Portugal <i>Dia de Reis</i>) is on <b>6 January</b>. Christians remember the Magi - the "wise men" or "kings" - who, the story says, followed a star to visit the baby Jesus and brought gifts of gold, frankincense and myrrh.</p>' +
      '<p>In Portugal families share <b>Bolo-Rei</b>, a ring-shaped cake topped with crystallised fruit; in Spain and parts of Latin America children often get their presents on this day.</p>',
    src: "Sources: Encyclopaedia Britannica, \"Epiphany\"; The Reptile Database, Python regius.",
    acts: [
      { key: "gifts", type: "reveal", look: "gift", title: "Open the three gifts", hint: "Each gift holds something to learn.", items: [
        { id: "g1", name: "The star", col: "#7A1F3D", text: "The Magi are said to have followed a bright star. On 6 January many towns hold a parade of the Three Kings." },
        { id: "g2", name: "The cake", col: "#1F5E4A", text: "Bolo-Rei is round like a crown. In Portugal it is eaten from Christmas until Dia de Reis." },
        { id: "g3", name: "The snake", col: "#2C3F8C", text: "A ring-shaped cake - and a ring-shaped snake: the ball python (Python regius) of West and Central Africa curls into a tight ball, head tucked inside, when it feels threatened. That is how it got its name." }
      ] },
      { key: "quiz", type: "quiz", title: "The Three Kings quiz", qs: [
        { q: "On which date is Three Kings Day?", o: ["25 December", "6 January", "1 February"], a: 1, why: "Epiphany is 12 days after Christmas: 6 January." },
        { q: "What did the Magi follow, in the story?", o: ["A star", "A river", "The Moon"], a: 0, why: "A star - which is why stars decorate the day." },
        { q: "What is Portugal's cake for Dia de Reis?", o: ["Pastel de nata", "Pão de ló", "Bolo-Rei"], a: 2, why: "Bolo-Rei, the \"king cake\"." },
        { q: "Why is the ball python called that?", o: ["It is round-headed", "It curls into a ball", "It plays with balls"], a: 1, why: "It rolls into a ball to protect its head." }
      ] }
    ]
  };
  C.lunar = {
    title: "Lunar New Year", tag: "The Year of the Goat",
    learn: '<p><b>Lunar New Year</b> starts a new year of the lunisolar calendar, celebrated across East and Southeast Asia and by communities all over the world (Chinese New Year or Spring Festival, Vietnamese Tết, Korean Seollal). In 2027 it begins on <b>Saturday 6 February</b>.</p>' +
      '<p><b>2027 is the Year of the Goat</b> (also translated Sheep or Ram) - <b>not</b> the Year of the Snake. The last Year of the Snake began on 29 January 2025; the next one comes in 2037.</p>',
    src: "Sources: Encyclopaedia Britannica, \"Chinese New Year\" and \"Chinese zodiac\"; Hong Kong Observatory, Gregorian-Lunar calendar 2027; The Reptile Database, Euprepiophis mandarinus.",
    acts: [
      { key: "lanterns", type: "reveal", look: "lantern", title: "Light the six lanterns", hint: "Tap a lantern to light it.", items: [
        { id: "n1", name: "The Goat", text: "2027 is the Year of the Goat. The Chinese word 羊 (yáng) covers goats, sheep and rams, which is why you will see all three names." },
        { id: "n2", name: "Twelve animals", text: "The zodiac's 12 animals always come in the same order: Rat, Ox, Tiger, Rabbit, Dragon, Snake, Horse, Goat, Monkey, Rooster, Dog and Pig." },
        { id: "n3", name: "The Snake", text: "The Snake is the sixth animal. Its years come every 12 years: 2013, 2025 and next 2037." },
        { id: "n4", name: "Red and gold", text: "Red stands for good luck and happiness and gold for wealth - that is why lanterns, decorations and envelopes are red and gold." },
        { id: "n5", name: "The Lantern Festival", text: "The celebrations end on the 15th day of the first month with the Lantern Festival - on 20 February in 2027." },
        { id: "n6", name: "A festive snake", text: "The Mandarin rat snake (Euprepiophis mandarinus) of China and nearby countries is grey with yellow spots ringed in black - dressed for the festival all year round." }
      ] },
      { key: "quiz", type: "quiz", title: "Zodiac quiz", qs: [
        { q: "Which animal's year begins on 6 February 2027?", o: ["Snake", "Goat", "Dragon"], a: 1, why: "The Goat (Sheep or Ram). The Snake's last year was 2025." },
        { q: "When did the most recent Year of the Snake begin?", o: ["2025", "2023", "2027"], a: 0, why: "29 January 2025. The next one is in 2037." },
        { q: "How many animals are in the zodiac cycle?", o: ["10", "12", "24"], a: 1, why: "Twelve - one for each year of the 12-year cycle." },
        { q: "What closes the New Year celebrations?", o: ["The Lantern Festival", "The Dragon Boat Festival", "The Moon Festival"], a: 0, why: "The Lantern Festival, on the 15th day." }
      ] }
    ]
  };
  C.carnival = {
    title: "SnakeList Carnival", tag: "Masks, confetti and costumes",
    learn: '<p><b>Carnival</b> is a festival of costumes, music and parades held in the days before Lent, the 40 days before Easter. In 2027 <b>Carnival Tuesday</b> (Shrove Tuesday, <i>Terça-feira de Carnaval</i>) is <b>9 February</b> - 47 days before Easter Sunday. SnakeList celebrates from Saturday 6 to Tuesday 9 February.</p>' +
      '<p>Snakes wear "costumes" too: some harmless snakes copy the warning colours of venomous ones (that is called <b>mimicry</b>), and others hide in plain sight with camouflage.</p>',
    src: "Sources: Encyclopaedia Britannica, \"Carnival\" and \"Shrove Tuesday\"; The Reptile Database (Lampropeltis elapsoides, Heterodon platirhinos, Malayopython reticulatus, Morelia viridis).",
    acts: [
      { key: "masks", type: "reveal", look: "mask", title: "Collect the four snake masks", hint: "Tap a mask to unwrap it.", items: [
        { id: "m1", name: "Viper mask", a: "#8A6A3A", b: "#E7D2A2", text: "Inspired by the zigzag down the back of many vipers - like the European adder's." },
        { id: "m2", name: "Python mask", a: "#6E5A2E", b: "#E9C46A", text: "Inspired by the reticulated python, named for the net-like (\"reticulated\") pattern on its back." },
        { id: "m3", name: "Coral mask", a: "#D8413A", b: "#F4D35E", text: "Red, yellow and black rings: the warning colours of coral snakes - copied by some harmless snakes." },
        { id: "m4", name: "Tree python mask", a: "#2FA56A", b: "#D9F2C0", text: "Inspired by the green tree python: bright green, with a line of white or yellow scales along its back." }
      ] },
      { key: "hidden", type: "find", scene: "confetti", title: "Find the hidden snake", hint: "A snake is hiding in the confetti. Look for a long, curving body.", targets: 1 },
      { key: "quiz", type: "quiz", title: "Costume quiz", qs: [
        { q: "When is Carnival Tuesday in 2027?", o: ["6 February", "9 February", "17 March"], a: 1, why: "9 February 2027, 47 days before Easter Sunday (28 March)." },
        { q: "The harmless scarlet kingsnake looks like a venomous coral snake. What is that called?", o: ["Mimicry", "Hibernation", "Shedding"], a: 0, why: "Mimicry: looking like something dangerous keeps predators away." },
        { q: "What does the eastern hognose snake do when it is really frightened?", o: ["Changes colour", "Plays dead", "Climbs a tree"], a: 1, why: "It rolls over, opens its mouth and plays dead." }
      ] }
    ]
  };
  C.stpatrick = {
    title: "St Patrick's Day", tag: "Emerald, gold - and the snake legend",
    learn: '<div class="slf-two"><div class="slf-myth"><h5>The legend</h5><p>St Patrick, Ireland\'s patron saint (5th century), is said to have driven all the snakes out of Ireland into the sea. It is a <b>legend</b> - a story with a meaning, not something that happened.</p></div>' +
      '<div class="slf-sci"><h5>The science</h5><p>Ireland has <b>no native wild land snakes</b>, and no snake fossils have been found there. During the last Ice Age it was far too cold for snakes; when the ice melted, rising seas cut Ireland off from Britain before snakes could spread back. Its only native land reptile is the <b>common (viviparous) lizard</b>.</p></div></div>' +
      '<p class="slf-note">Europe still has plenty of snakes: the <b>adder</b> (Vipera berus) even lives north of the Arctic Circle in Scandinavia, and the <b>grass snake</b> lives across most of Europe - including Great Britain, but not Ireland. (The slow worm sometimes found in Ireland\'s Burren is a legless lizard, not a snake, and was probably brought in by people.)</p>',
    src: "Sources: National Museum of Ireland - Natural History; Natural History Museum (London); National Biodiversity Data Centre (Ireland); The Reptile Database, Vipera berus.",
    acts: [
      { key: "quiz", type: "quiz", title: "Legend or science?", hint: "Decide for each sentence.", qs: [
        { q: "St Patrick chased every snake out of Ireland.", o: ["Legend", "Science"], a: 0, why: "A legend: there were no snakes to chase." },
        { q: "Ireland has no native wild land snakes.", o: ["Legend", "Science"], a: 1, why: "True - and no snake fossils have been found there." },
        { q: "Ireland's only native land reptile is the common lizard.", o: ["Legend", "Science"], a: 1, why: "True: the viviparous (common) lizard." },
        { q: "Rising seas after the Ice Age cut Ireland off before snakes could come back.", o: ["Legend", "Science"], a: 1, why: "That is the scientists' explanation." },
        { q: "The slow worm in the Burren is a snake.", o: ["Legend", "Science"], a: 0, why: "Not true: the slow worm is a legless lizard (it has eyelids, which snakes don't)." }
      ] },
      { key: "regions", type: "reveal", look: "region", title: "Explore snake-free places", hint: "Tap a place to find out why it has no native land snakes.", items: [
        { id: "r1", name: "Ireland", text: "Cut off by the sea after the last Ice Age before snakes could return." },
        { id: "r2", name: "Iceland", text: "Too cold and too far out in the North Atlantic: Iceland has no reptiles at all." },
        { id: "r3", name: "New Zealand", text: "No land snakes. Sea snakes sometimes wash up on its northern coasts, and its laws keep snakes out." },
        { id: "r4", name: "Antarctica", text: "Frozen all year: no snakes - or any reptiles - live there." },
        { id: "r5", name: "Greenland", text: "Mostly covered by ice, with short cold summers: no snakes." }
      ] }
    ]
  };
  C.easter = {
    title: "Easter", tag: "Spring, eggs and hatchlings",
    learn: '<p><b>Easter</b> is the most important Christian festival. In 2027: <b>Good Friday 26 March</b>, <b>Easter Sunday 28 March</b> and <b>Easter Monday 29 March</b>. Eggs, a symbol of new life, are part of its traditions - and spring is when many snakes become active again.</p>' +
      '<p>Most snakes - roughly seven in ten species - <b>lay eggs</b>, with soft, leathery shells. A hatchling cuts its way out with a tiny <b>egg tooth</b> on its snout, which falls off soon after. Others <b>give birth to live young</b>: common in cold places, where a mother can keep her eggs warm inside her body.</p>',
    src: "Sources: Encyclopaedia Britannica, \"Easter\" and \"snake: reproduction\"; The Reptile Database (Pantherophis guttatus, Python regius, Ophiophagus hannah, Natrix natrix, Boa constrictor, Vipera berus).",
    acts: [
      { key: "eggs", type: "find", scene: "meadow", title: "Find the five hidden eggs", hint: "Five painted eggs are hiding in the meadow.", targets: 5 },
      { key: "quiz", type: "quiz", title: "Eggs or live young?", hint: "Does each snake lay eggs or give birth?", qs: [
        { q: "Corn snake", o: ["Lays eggs", "Live young"], a: 0, why: "Lays eggs, usually 10-30 in a clutch." },
        { q: "Boa constrictor", o: ["Lays eggs", "Live young"], a: 1, why: "Gives birth to live young." },
        { q: "King cobra", o: ["Lays eggs", "Live young"], a: 0, why: "Lays eggs - and the female builds a nest of leaves, which almost no other snake does." },
        { q: "Adder (Vipera berus)", o: ["Lays eggs", "Live young"], a: 1, why: "Live young: it lives in cool places, even north of the Arctic Circle." },
        { q: "Grass snake", o: ["Lays eggs", "Live young"], a: 0, why: "Lays eggs, often in warm compost heaps." },
        { q: "Ball python", o: ["Lays eggs", "Live young"], a: 0, why: "Lays eggs, and the mother coils around them." }
      ] }
    ]
  };

  /* ---------------- SnakeList Anniversary 2027: a preview page (v6.99) ----------------
     Not a festival in the framework (config.js anniversary2027 stays a plan, with its own countdown, promotion and
     achievements wiring for later): one panel opened from the events calendar, in SnakeList's own emerald and gold.
     It shows the real first year (only dates from SnakeList's own history page, about-snakelist.html), a short history
     quiz to play, and what is planned for the week. It NEVER records or awards anything (noRecord: live() is always
     false for it), whatever the date - rewards get wired when the full week is built (events/ANNIVERSARY-2027-PLAN.md). */
  C.anniversary = {
    title: "SnakeList's 1st birthday", tag: "One year of SnakeList",
    // the real milestones (about-snakelist.html, "Development timeline" - every date there comes from the project's history)
    story: [
      ["21 Aug 2026", "v0.43", "The first saved SnakeList", "A checklist of the world's snakes to search, filter and tick off with Mark Seen."],
      ["23 Aug 2026", "v0.95", "A map, achievements and sign-in", "Two days later: a Map tab with a globe, an Achievements tab and a Sign in button."],
      ["1 Sep 2026", "v1.48", "The quiz arrives", "A Quiz tab next to the checklist."],
      ["7 Oct 2026", "v2.45", "Photos on the cards", "Species photos from iNaturalist's open data, hand-picked and re-cropped."],
      ["9 Oct 2026", "", "snakelist.com", "SnakeList became a website with its own address."],
      ["26 Oct 2026", "v3.29", "The Camera and a page for every species", "Photo suggestions from the snakes recorded near you, and a page with facts and a range map for every snake."],
      ["11 Nov 2026", "v4.63", "A 3D model for every snake", "Every species on the list got a 3D model coloured from its own photo."],
      ["1 Dec 2026", "", "Christmas 2026, the first event", "A 24-door Advent Calendar in the Christmas Cabin, free for everyone."]
    ],
    acts: [
      { key: "quiz", type: "quiz", title: "How well do you know SnakeList?", hint: "Four questions about SnakeList's first year.", qs: [
        { q: "When was the first SnakeList saved?", o: ["21 August 2026", "1 December 2026", "1 January 2027"], a: 0, why: "Version 0.43, saved on 21 August 2026, is the oldest one kept in SnakeList's history." },
        { q: "What arrived on 1 September 2026?", o: ["The Camera", "The quiz", "The 3D snakes"], a: 1, why: "A Quiz tab appeared next to the checklist." },
        { q: "What did every snake get on 11 November 2026?", o: ["A Santa hat", "A sound", "A 3D model"], a: 2, why: "A 3D model, coloured from the snake's own photo." },
        { q: "What was SnakeList's first ever event?", o: ["Halloween 2026", "Christmas 2026", "Easter 2027"], a: 1, why: "Christmas 2026 opened by itself at midnight on 1 December." }
      ] }
    ]
  };
  var AEV = (function () {
    var e = byId("anniversary2027"); if (!e) return null;
    var a = {}; for (var k in e) a[k] = e[k];
    var d = days({ from: "08-21", to: "08-27" }, 2027), en = entry("anniv"); if (en && en.from) d = days(en, 2027) || d;
    a.theme = "anniversary"; a.noRecord = true; a.dated = !!d; a.days = d;
    if (d) { a.start = new Date(lisMid(d[0])).toISOString(); a.end = new Date(lisMid(d[1] + DAY)).toISOString(); }
    a.collectible = { id: "fc-anniv-serpent", name: "First Anniversary Serpent", kind: "Collectible", desc: "An emerald-and-gold snake curled round the number 1. Planned for SnakeList's first birthday week only." };
    a.collect = { quiz: 1 };
    return a;
  })();
  ART.anniversary = function () {
    var id = uid("a"), cx = 500, cy = 108, R = 70, P = function (deg) { var r = deg * Math.PI / 180; return (cx + Math.cos(r) * R).toFixed(1) + " " + (cy + Math.sin(r) * R).toFixed(1); };
    var body = "M" + P(-62) + "A" + R + " " + R + " 0 1 1 " + P(-110), tail = "M" + P(-80) + "A" + R + " " + R + " 0 0 1 " + P(-61);
    var sc = "";   // the scale pattern of the background: rows of overlapping arcs, very faint
    for (var y = 0; y < 230; y += 14) for (var x = 300 + (y / 14 % 2) * 11; x < 660; x += 22) sc += "M" + (x - 11) + " " + y + "a11 11 0 0 0 22 0";
    return '<svg viewBox="0 0 640 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + defsBase(id) +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B3325"/><stop offset=".6" stop-color="#145F44"/><stop offset="1" stop-color="#1D7A55"/></linearGradient>' +
      '<radialGradient id="' + id + 'h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F6DC8B" stop-opacity=".35"/><stop offset="1" stop-color="#F6DC8B" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="640" height="220" fill="url(#' + id + 'b)"/><path d="' + sc + '" fill="none" stroke="#E4C57A" stroke-width="1" opacity=".1"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="118" fill="url(#' + id + 'h)"/>' +
      // the golden snake curled into a ring, its head coming round to its tail
      '<path d="' + body + '" fill="none" stroke="#6E4A10" stroke-width="15" stroke-linecap="round"/>' +
      '<path d="' + body + '" fill="none" stroke="url(#' + id + 'g)" stroke-width="12.5" stroke-linecap="round"/>' +
      '<path d="' + body + '" fill="none" stroke="#A97C2A" stroke-width="7" stroke-dasharray="2.5 6" opacity=".55"/>' +
      '<path d="' + tail + '" fill="none" stroke="#6E4A10" stroke-width="7.5" stroke-linecap="round"/><path d="' + tail + '" fill="none" stroke="url(#' + id + 'g)" stroke-width="5.4" stroke-linecap="round"/>' +
      '<g transform="translate(' + P(-110) + ') rotate(-20)"><path d="M-3 -8.6C6 -9.6 15 -6.8 19.6 -1.8C21 -.4 21 1.4 19.6 2.8C15 7.6 6 9.8 -3 8.6Z" fill="url(#' + id + 'g)" stroke="#6E4A10" stroke-width="1.4"/>' +
      '<path d="M2 -5.4C7 -6 12 -4.6 15 -2.4" stroke="#FFF3C4" stroke-width="1.2" fill="none" opacity=".7" stroke-linecap="round"/><circle cx="11.6" cy="-2.6" r="2.1" fill="#0E3B2A"/><circle cx="12.2" cy="-3.2" r=".7" fill="#fff"/></g>' +
      // the number of years
      '<text x="' + cx + '" y="' + (cy + 30) + '" text-anchor="middle" font-family="EB Garamond, Georgia, serif" font-weight="700" font-size="88" fill="#FFF6DF" stroke="#C99A2E" stroke-width="1.2">1</text>' +
      '<text x="' + cx + '" y="' + (cy + 50) + '" text-anchor="middle" font-family="SL Outfit, Inter, sans-serif" font-weight="800" font-size="12" letter-spacing="4" fill="#E4C57A">YEAR</text>' +
      '<path class="slf-tw" d="' + star(592, 44, 7, 2.6, 4) + '" fill="#F6DC8B"/><path class="slf-tw" style="animation-delay:-1.2s" d="' + star(404, 176, 5, 2, 4) + '" fill="#F6DC8B"/>' +
      "</svg>";
  };
  function annivHtml(ev) {
    var c = C.anniversary, m = pvOn() ? "preview" : "plan";
    return '<div class="slf-hero">' + ART.anniversary() + '<div class="slf-hero-t">' + pill(m) + "<h3>" + esc(c.title) + " <span>2027</span></h3><p>" + esc(dayRange(ev)) + " · Lisbon time</p></div></div>" +
      '<div class="slf-banner-note is-pv" role="note"><b>' + (m === "preview" ? "PREVIEW" : "PLANNED") + "</b> - SnakeList's first anniversary week. This is an early look: the founding date (21 August 2026, from SnakeList's own history) is still to be confirmed, and <b>nothing here is saved or awarded</b>.</div>" +
      '<section class="slf-learn slf-story"><h4>One year of SnakeList</h4><ol class="slf-tl">' + c.story.map(function (s) {
        return '<li><span class="slf-tl-d">' + esc(s[0]) + (s[1] ? "<small>" + esc(s[1]) + "</small>" : "") + '</span><span class="slf-tl-t"><b>' + esc(s[2]) + "</b>" + esc(s[3]) + "</span></li>";
      }).join("") + '</ol><p class="slf-src">From SnakeList\'s own update history. <a href="about-snakelist.html#timeline">The whole timeline</a></p></section>' +
      c.acts.map(function (a) { return actHtml(ev, a, "preview"); }).join("") +
      '<section class="slf-rew"><h4>Planned for the week</h4>' + collectHtml(ev) + achList(ev) +
      '<p class="slf-rule">' + EV.art.icon("clock", 13) + " Nothing can be earned yet. When the week is built, rewards will count only " + esc(dayRange(ev)) + " (Lisbon time), checked with SnakeList's server clock.</p></section>" +
      '<div class="slf-foot"><button type="button" class="slf-btn2" data-cal="1">' + EV.art.icon("flag", 14) + " Events calendar</button></div>";
  }

  /* ================================================================ the activities ===== */
  function revealItem(look, it, done, ev) {
    var id = uid("r"), art = "";
    if (look === "gift") art = '<svg viewBox="0 0 90 96" aria-hidden="true"><defs>' + defsBase(id) + "</defs>" + gift(14, 46, 62, 46, it.col, "#E3BF68", done, id) + "</svg>";
    else if (look === "lantern") art = '<svg viewBox="0 0 80 110" aria-hidden="true"><defs>' + defsBase(id) + "</defs>" + lantern(40, 40, 1, done, id) + "</svg>";
    else if (look === "mask") art = done ? '<svg viewBox="0 0 120 70" aria-hidden="true"><defs><linearGradient id="' + id + 'm" x1="0" x2="1"><stop offset="0" stop-color="' + it.a + '"/><stop offset="1" stop-color="' + it.b + '"/></linearGradient><pattern id="' + id + 'p" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 8Q6 0 12 8" fill="none" stroke="#fff" stroke-width="1.1" opacity=".6"/></pattern></defs>' + mask(60, 38, 0.5, 0, 0, "#F2C94C", id, "#1A1238") + "</svg>"
      // still wrapped (v6.99: was a grey box with a "?"): the mask's own shape in tissue paper, tied with a ribbon in its colour
      : '<svg viewBox="0 0 120 70" aria-hidden="true"><defs><linearGradient id="' + id + 'm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFDFB"/><stop offset="1" stop-color="#EBDDE6"/></linearGradient><pattern id="' + id + 'p" width="18" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0 5Q4.5 1 9 5T18 5" fill="none" stroke="#B9A2B3" stroke-width="1.2" opacity=".55"/></pattern></defs>' +
        mask(60, 38, 0.5, 0, 0, "#D8C3D1", id, "#F1E6EE") +
        '<path d="M55.5 21.5H64.5V48.5H55.5Z" fill="' + it.a + '"/><path d="M57 21.5V48.5" stroke="#fff" stroke-width="1" opacity=".45"/>' +
        '<path d="M60 20C52 9 43 12 46 18C48 22 55 21 60 20ZM60 20C68 9 77 12 74 18C72 22 65 21 60 20Z" fill="' + it.a + '" stroke="' + it.b + '" stroke-width="1"/><circle cx="60" cy="20" r="3.4" fill="' + it.b + '"/>' +
        '<path d="M58 22L53 31M62 22L67 31" stroke="' + it.a + '" stroke-width="3" stroke-linecap="round"/></svg>';
    else if (look === "region") art = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>' + (done ? '<path d="M8 12.5l3 3 5-6" stroke-width="2.4"/>' : "") + "</svg>";
    return '<button type="button" class="slf-ri slf-ri-' + look + (done ? " is-done" : "") + '" data-ri="' + it.id + '" aria-pressed="' + (done ? "true" : "false") + '">' +
      '<span class="slf-ri-art">' + art + '</span><b>' + esc(it.name) + "</b>" + (done ? "" : '<small>' + (look === "lantern" ? "Light it" : look === "gift" ? "Open" : look === "region" ? "Explore" : "Unwrap") + "</small>") + "</button>";
  }
  function actHtml(ev, a, mode) {
    var p = prog(ev), on = mode !== "teaser";
    var h = '<section class="slf-act" data-act="' + a.key + '"><h4>' + esc(a.title) + countTag(ev, a, p) + "</h4>" + (a.hint ? '<p class="slf-hint">' + esc(a.hint) + "</p>" : "");
    if (!on) return h + '<p class="slf-locked">' + EV.art.icon("lock", 14) + " Opens " + esc(dayRange(ev)) + ".</p></section>";
    if (a.type === "reveal") {
      var got = p[a.key] || {};
      h += '<div class="slf-ris slf-ris-' + a.look + '">' + a.items.map(function (it) { return revealItem(a.look, it, !!got[it.id], ev); }).join("") + "</div>";
      var shown = a.items.filter(function (it) { return got[it.id]; });
      h += '<div class="slf-facts" aria-live="polite">' + shown.map(function (it) { return '<p class="slf-fact"><b>' + esc(it.name) + ".</b> " + esc(it.text) + "</p>"; }).join("") + "</div>";
    } else if (a.type === "quiz") {
      var Q = QS[ev.id + a.key] = QS[ev.id + a.key] || {};
      h += '<ol class="slf-quiz">' + a.qs.map(function (q, i) {
        var ans = Q[i];
        return '<li class="slf-q' + (ans != null ? (ans === q.a ? " is-right" : " is-wrong") : "") + '"><p>' + esc(q.q) + '</p><div class="slf-opts">' + q.o.map(function (o, j) {
          return '<button type="button" class="slf-opt' + (ans != null && j === q.a ? " is-a" : "") + (ans === j && j !== q.a ? " is-x" : "") + '" data-q="' + i + '" data-o="' + j + '"' + (ans != null ? " disabled" : "") + ">" + esc(o) + "</button>";
        }).join("") + "</div>" + (ans != null ? '<p class="slf-why">' + (ans === q.a ? "Right! " : "Not quite. ") + esc(q.why) + "</p>" : "") + "</li>";
      }).join("") + "</ol>";
      var n = Object.keys(Q).length;
      if (n === a.qs.length) { var sc = a.qs.filter(function (q, i) { return Q[i] === q.a; }).length; h += '<p class="slf-score" role="status">' + EV.art.icon("check", 14) + " Finished: " + sc + " of " + a.qs.length + " right.</p>"; }
      else if (p.quiz) h += '<p class="slf-score">' + EV.art.icon("check", 14) + " You finished this quiz" + (p.quiz !== "practice" ? " on " + esc(fmt(Date.parse(p.quiz), { day: "numeric", month: "long" }, LIS)) : "") + ". You can play it again.</p>";
    } else if (a.type === "find") {
      h += sceneHtml(a, p[a.key] || {}) + '<p class="slf-findmsg" role="status" aria-live="polite"></p>';
    }
    return h + "</section>";
  }
  var QS = {};   // quiz answers given in this panel (any mode); only finishing a quiz is recorded (live only)
  function countTag(ev, a, p) {
    var goal = a.type === "reveal" ? a.items.length : a.type === "find" ? a.targets : 0;
    if (!goal) return "";
    var n = count(p[a.key]); return ' <span class="slf-cnt' + (n >= goal ? " is-full" : "") + '">' + n + " / " + goal + "</span>";
  }
  // the find scenes: the targets are real buttons (keyboard too) - drawn among the decorations, which let taps through
  function sceneHtml(a, got) {
    var id = uid("f"), R = rnd(a.scene === "meadow" ? 91 : 77), s = "", deco = "", t;
    if (a.scene === "confetti") {
      var cols = ["#F2B53A", "#E0457B", "#2BB3A3", "#8A6BE0", "#F07D3A"];
      for (var i = 0; i < 150; i++) { var x = R() * 640, y = R() * 240; deco += '<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="' + (4 + R() * 8).toFixed(0) + '" height="' + (3 + R() * 4).toFixed(0) + '" rx="1" fill="' + cols[i % 5] + '" transform="rotate(' + Math.round(R() * 180) + " " + x.toFixed(0) + " " + y.toFixed(0) + ')"/>'; }
      for (var k = 0; k < 7; k++) { var y0 = 20 + k * 32; deco += '<path d="M-10 ' + y0 + "C120 " + (y0 - 26) + " 200 " + (y0 + 30) + " 330 " + y0 + "S540 " + (y0 - 24) + " 650 " + (y0 + 10) + '" stroke="' + cols[k % 5] + '" stroke-width="4" fill="none" opacity=".55"/>'; }
      t = '<g class="slf-tg' + (got.t1 ? " is-found" : "") + '" data-tg="t1" role="button" tabindex="0" aria-label="Snake hiding in the confetti' + (got.t1 ? " (found)" : "") + '"><path d="M392 168c18 -14 34 8 50 -4s26 -14 36 -2" stroke="#E0457B" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M392 168c18 -14 34 8 50 -4s26 -14 36 -2" stroke="#F2B53A" stroke-width="7" fill="none" stroke-dasharray="3 7"/><ellipse cx="482" cy="160" rx="6" ry="4.4" fill="#E0457B"/><circle cx="484" cy="158.6" r="1.1" fill="#1A1238"/><circle cx="436" cy="163" r="26" fill="transparent"/></g>';
      return '<div class="slf-scene slf-sc-confetti"><svg viewBox="0 0 640 240" role="group" aria-label="Carnival confetti"><rect width="640" height="240" fill="#22184A"/>' + t + '<g class="slf-deco">' + deco + "</g></svg></div>";
    }
    // the meadow: five eggs half-hidden in the grass and flowers
    var E5 = [[70, 196, "#BFE3F5"], [222, 170, "#FBE7A6"], [352, 206, "#F7C8D6"], [470, 182, "#DCCBF4"], [586, 204, "#C9EBC4"]];
    t = E5.map(function (e, k) {
      var n = "t" + (k + 1), found = !!got[n];
      return '<g class="slf-tg' + (found ? " is-found" : "") + '" data-tg="' + n + '" role="button" tabindex="0" aria-label="Painted egg ' + (k + 1) + (found ? " (found)" : "") + '"><circle cx="' + e[0] + '" cy="' + (e[1] - 4) + '" r="24" fill="transparent"/><path d="' + egg(e[0], e[1], 22, 28) + '" fill="' + e[2] + '"/><path d="M' + (e[0] - 11) + " " + (e[1] - 2) + "l5 -4l5 4l5 -4l5 4l3 -3" + '" stroke="#fff" stroke-width="1.8" fill="none"/></g>';
    }).join("");
    for (var g = 0; g < 160; g++) { var gx = g * 4.1 + R() * 3, gh = 22 + R() * 46; deco += '<path d="M' + gx.toFixed(1) + " 240L" + (gx + 1 + R() * 4).toFixed(1) + " " + (240 - gh).toFixed(1) + "L" + (gx + 5).toFixed(1) + ' 240Z" fill="' + (g % 3 ? "#5FA552" : "#86C46E") + '"/>'; }
    for (var f = 0; f < 14; f++) { var fx = 20 + R() * 600, fy = 118 + R() * 84; deco += '<path d="M' + fx.toFixed(0) + " " + fy.toFixed(0) + "V240" + '" stroke="#4E9346" stroke-width="2"/><circle cx="' + fx.toFixed(0) + '" cy="' + fy.toFixed(0) + '" r="7" fill="' + ["#FFFFFF", "#F7C8D6", "#FFF2B8", "#D8C7F2"][f % 4] + '"/><circle cx="' + fx.toFixed(0) + '" cy="' + fy.toFixed(0) + '" r="2.6" fill="#F2C14E"/>'; }
    return '<div class="slf-scene slf-sc-meadow"><svg viewBox="0 0 640 240" role="group" aria-label="Spring meadow"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D6ECF4"/><stop offset="1" stop-color="#EAF3DA"/></linearGradient></defs><rect width="640" height="240" fill="url(#' + id + ')"/><path d="M0 96C120 70 260 92 380 80S560 62 640 84V240H0Z" fill="#CFE8BF"/><path d="M0 132C140 108 300 132 420 120S580 110 640 122V240H0Z" fill="#B3DBA3"/>' + t + '<g class="slf-deco">' + deco + "</g></svg></div>";
  }

  /* ================================================================ the festival panel ===== */
  var PANEL = null, PEV = null;
  function mode(ev) {
    if (live(ev)) return "live";
    var t = EV.time.now(), st = status(ev, t == null ? dnow() : t);
    if (pvOn()) return "preview";
    if (st === "ended") return "archive";
    if (t == null && status(ev, dnow()) === "live") return "checking";
    return "teaser";
  }
  function pill(kind) {
    var L = { live: "LIVE", soon: "COMING SOON", preview: "PREVIEW", ended: "ENDED", tbc: "DATE TO CONFIRM", plan: "PLANNED" };
    return '<span class="slf-pill slf-p-' + kind + '">' + L[kind] + "</span>";
  }
  function achList(ev) {
    var e = earnedAch(), m = mode(ev), list = CFG.achievements.filter(function (a) { return a.event === ev.id; }), p = live(ev) ? store()[ev.id] || {} : {};
    return '<ul class="slf-achs">' + list.map(function (a) {
      var got = e[a.id] != null, have = Math.min(a.stat ? count(p[String(a.stat).slice(5)]) : 0, a.goal);
      var st = got ? '<span class="slf-st is-got">' + EV.art.icon("check", 12) + " Earned</span>" : m === "archive" ? '<span class="slf-st is-gone">No longer obtainable</span>' : m === "live" ? '<span class="slf-st">' + have + " / " + a.goal + "</span>" : '<span class="slf-st">' + esc(shortRange(ev)) + "</span>";
      return '<li class="slf-ach' + (got ? " is-got" : "") + '"><span class="slf-ach-i">' + EV.art.icon(a.icon || "star", 18) + '</span><span class="slf-ach-t"><b>' + esc(a.name) + '</b> <i class="slf-rar slf-rar-' + esc(a.rar || "common") + '">' + esc(a.rar || "common") + "</i><small>" + esc(a.desc) + "</small></span>" + st + "</li>";
    }).join("") + "</ul>";
  }
  function collectHtml(ev) {
    var c = ev.collectible; if (!c) return "";
    var m = mode(ev), own = owned(ev), pr = PR[ev.id] || {}, st;
    if (own) st = '<span class="slf-st is-got">' + EV.art.icon("check", 12) + " Yours" + (own !== "kept" && own !== "practice" && isFinite(Date.parse(own)) ? " since " + esc(fmt(Date.parse(own), { day: "numeric", month: "long", year: "numeric" }, LIS)) : "") + "</span>";
    else if (m === "archive") st = '<span class="slf-st is-gone">No longer obtainable</span>';
    else if (pr.coll && m !== "live") st = '<span class="slf-st is-pv">Preview: you would collect it now - nothing is saved</span>';
    else st = '<span class="slf-st">' + (m === "live" ? "Finish the activities above to collect it" : "Can be collected " + esc(shortRange(ev))) + "</span>";
    return '<div class="slf-coll' + (own ? " is-got" : "") + '"><span class="slf-coll-art">' + emblem(ev.theme, 72) + '</span><div><small>' + esc(c.kind || "Collectible") + " · limited edition</small><b>" + esc(c.name) + "</b><p>" + esc(c.desc) + "</p>" + st + "</div></div>";
  }
  function noteHtml(ev, m) {
    var t = dnow();
    if (m === "preview") return '<div class="slf-banner-note is-pv" role="note"><b>PREVIEW</b> - ' + (status(ev, EV.time.now() == null ? t : EV.time.now()) === "ended" ? "this festival has ended" : "this festival opens " + esc(dayRange(ev)) + " (Lisbon time)") + ". Everything works here so you can try it, but <b>nothing is saved and nothing is awarded</b>.</div>";
    if (m === "teaser") { var l = sMs(ev) - (EV.time.now() == null ? t : EV.time.now()); return '<div class="slf-banner-note" role="note"><b>Coming soon</b> - opens in <span class="slf-left" data-to="' + sMs(ev) + '">' + esc(left(l)) + "</span>. The activities and rewards open on the day.</div>"; }
    if (m === "archive") return '<div class="slf-banner-note is-end" role="note"><b>This festival has ended.</b> What you collected stays yours. You can still play the activities for practice, but nothing can be earned any more.</div>';
    if (m === "checking") return '<div class="slf-banner-note" role="note">Checking the time with SnakeList\'s server… Rewards count once it answers.</div>';
    var l2 = eMs(ev) - EV.time.now();
    return '<div class="slf-banner-note is-live" role="note"><b>Live now</b> - ends in <span class="slf-left" data-to="' + eMs(ev) + '">' + esc(left(l2)) + "</span> (" + esc(fmt(eMs(ev) - 1, { weekday: "long", day: "numeric", month: "long" }, LIS)) + ", 23:59 Lisbon time).</div>";
  }
  function panelHtml(ev) {
    if (ev === AEV) return annivHtml(ev);
    var c = C[ev.theme], m = mode(ev), t = EV.time.now() == null ? dnow() : EV.time.now(), st = m === "preview" ? "preview" : status(ev, t);
    var also = LIST.filter(function (x) { return x !== ev && status(x, t) === "live" && status(ev, t) === "live"; });
    var ln = localNote(ev);
    return '<div class="slf-hero">' + ART[ev.theme]() + '<div class="slf-hero-t">' + pill(st === "soon" ? "soon" : st) + "<h3>" + esc(c.title) + (ev.theme === "lunar" ? " <span>2027 · Year of the " + esc(ev.animal || "Goat") + "</span>" : " <span>2027</span>") + "</h3><p>" + esc(dayRange(ev)) + " · Lisbon time</p></div></div>" +
      noteHtml(ev, m) + (ln ? '<p class="slf-local">' + esc(ln) + "</p>" : "") +
      (also.length ? '<p class="slf-also">Also on now: ' + also.map(function (x) { return '<button type="button" class="slf-link" data-open="' + x.theme + '">' + esc(C[x.theme].title) + "</button>"; }).join(", ") + "</p>" : "") +
      '<section class="slf-learn"><h4>About the day</h4>' + c.learn + '<p class="slf-src">' + esc(c.src) + "</p></section>" +
      c.acts.map(function (a) { return actHtml(ev, a, m); }).join("") +
      '<section class="slf-rew"><h4>Collectible</h4>' + collectHtml(ev) + "<h4>Achievements</h4>" + achList(ev) +
      '<p class="slf-rule">' + EV.art.icon("clock", 13) + " Rewards can only be earned " + esc(dayRange(ev)) + " (00:00-23:59 Lisbon time), checked with SnakeList's server clock. Anything earned is kept for good; nothing can be claimed afterwards.</p></section>" +
      '<div class="slf-foot"><button type="button" class="slf-btn2" data-cal="1">' + EV.art.icon("flag", 14) + " Events calendar</button>" + fxBtn() + "</div>";
  }
  function fxBtn() { var on = fxOn(); return '<button type="button" class="slf-btn2" data-fx="1" aria-pressed="' + (on ? "true" : "false") + '"' + (EV.reducedMotion() ? " disabled" : "") + ">" + EV.art.icon("spark", 14) + " Moving decorations: " + (EV.reducedMotion() ? "off (reduce motion)" : on ? "on" : "off") + "</button>"; }
  function openFest(id) {
    var ev = byTheme(id) || byId(id) || (AEV && (id === "anniversary" || id === AEV.id) ? AEV : null); if (!ev || !C[ev.theme]) return null;
    ensureCss();
    PEV = ev;
    var dlg = EV.panel("sl-fest", "", panelHtml(ev), { cls: "slf-dlg slf-t-" + ev.theme, onClose: function () { PANEL = null; PEV = null; } });
    var h2 = dlg.querySelector(".sl-ahead h2"); if (h2) h2.innerHTML = emblem(ev.theme, 26) + "<span>" + esc(ev.name) + "</span>";
    PANEL = dlg; wire(dlg);
    return dlg;
  }
  function redraw() {
    if (!PANEL || !PANEL.isConnected || !PEV) return;
    var body = PANEL.querySelector(".sl-ev-body"), y = body ? body.scrollTop : 0, box = PANEL.querySelector(".sl-achbox"), y2 = box ? box.scrollTop : 0;
    body.innerHTML = panelHtml(PEV); body.scrollTop = y; if (box) box.scrollTop = y2;
  }
  function act(ev, key) { return C[ev.theme].acts.filter(function (a) { return a.key === key; })[0]; }
  function wire(dlg) {
    dlg.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button, [data-tg]") : null, ev = PEV; if (!ev) return;
      var sec = e.target.closest && e.target.closest(".slf-act"), a = sec && act(ev, sec.getAttribute("data-act")), m = mode(ev);
      if (b && b.hasAttribute("data-cal")) { calendar(); return; }
      if (b && b.hasAttribute("data-open")) { openFest(b.getAttribute("data-open")); return; }
      if (b && b.hasAttribute("data-fx")) { try { localStorage.setItem("sl-fest-fx", fxOn() ? "0" : "1"); } catch (x) {} fxPaint(); redraw(); return; }
      if (!a || m === "teaser") return;
      if (b && b.hasAttribute("data-ri")) { mark(ev, a.key, b.getAttribute("data-ri")); redraw(); focusBack('[data-ri="' + b.getAttribute("data-ri") + '"]'); return; }
      if (b && b.hasAttribute("data-q")) {
        var Q = QS[ev.id + a.key] = QS[ev.id + a.key] || {}, qi = +b.getAttribute("data-q");
        if (Q[qi] != null) return; Q[qi] = +b.getAttribute("data-o");
        if (Object.keys(Q).length === a.qs.length) mark(ev, a.key);
        redraw(); focusBack('.slf-act[data-act="' + a.key + '"] .slf-q:nth-child(' + (qi + 1) + ") .slf-why"); return;
      }
      if (b && b.hasAttribute("data-tg")) { var n = b.getAttribute("data-tg"); mark(ev, a.key, n); redraw(); var msg = PANEL && PANEL.querySelector('.slf-act[data-act="' + a.key + '"] .slf-findmsg'); var c2 = count(prog(ev)[a.key]); if (msg) msg.textContent = c2 >= a.targets ? (a.targets > 1 ? "All " + a.targets + " found!" : "Found it!") : "Found " + c2 + " of " + a.targets + "."; focusBack('[data-tg="' + n + '"]'); return; }
      if (e.target.closest && e.target.closest(".slf-scene")) { var mg = sec.querySelector(".slf-findmsg"); if (mg) mg.textContent = a.scene === "meadow" ? "No egg there - look low in the grass." : "Not there - look for a long, curving body."; }
    });
    dlg.addEventListener("keydown", function (e) { var t = e.target; if ((e.key === "Enter" || e.key === " ") && t && t.hasAttribute && t.hasAttribute("data-tg")) { e.preventDefault(); t.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
  }
  function focusBack(sel) { if (!PANEL) return; var el = PANEL.querySelector(sel); if (el && el.focus) try { el.setAttribute("tabindex", el.getAttribute("tabindex") || "-1"); el.focus({ preventScroll: true }); } catch (e) {} }

  /* ================================================================ the events calendar ===== */
  function calStatus(ev, t) {
    if (ev.festival) { var s = status(ev, t); if (s === "soon" && pvOn()) return "preview"; return s; }
    if (ev.id === "anniversary2027") return "plan";
    var a = EV.ms(ev.start), b = EV.evMs ? EV.evMs(ev, "end") : EV.ms(ev.end);
    if (ev.local && EV.evMs) a = EV.evMs(ev, "start");
    return t >= b ? "ended" : t >= a ? "live" : "soon";
  }
  function calRange(ev) {
    if (ev.festival) return dayRange(ev);
    var o = { day: "numeric", month: "long", year: "numeric" }, a = EV.ms(ev.start), b = EV.ms(ev.end) - 1;
    return fmt(a, { day: "numeric", month: "long" }, "UTC") + " – " + fmt(b, o, "UTC");
  }
  function calendar() {
    ensureCss();
    var t = dnow(), evs = CFG.events.filter(function (e) { return !e.meta; }).slice().sort(function (a, b) { return EV.ms(a.start) - EV.ms(b.start); });
    var rows = { live: [], next: [], later: [], past: [] }, nextDone = false;
    evs.forEach(function (ev) {
      var s = calStatus(ev, t);
      if (s === "live") rows.live.push([ev, s]);
      else if (s === "ended") rows.past.push([ev, s]);
      else if (!nextDone && s !== "plan" && !/halloween|snakeday/.test(ev.id)) { rows.next.push([ev, s]); nextDone = true; }
      else rows.later.push([ev, /halloween|snakeday/.test(ev.id) ? "plan" : s]);
    });
    function row(x, showLeft) {
      var ev = x[0], s = x[1], th = ev.festival ? ev.theme : ev.theme === "xmas" || ev.theme === "newyear" || ev.theme === "anniversary" ? ev.theme : "other";
      var desc = ev.festival ? C[ev.theme].tag : ev.id === "anniversary2027" ? "SnakeList's first birthday week - planned. Founding date to be confirmed (our history page says 21 August 2026)." : s === "plan" ? "Planned for later in 2027 - not being built yet." : "";
      var btn = "";
      if (ev.festival) btn = '<button type="button" class="slf-btn2" data-open="' + ev.theme + '">' + (s === "live" ? "Explore" : s === "preview" ? "Preview" : s === "ended" ? "Look back" : "Details") + "</button>";
      else if (ev.id === "xmas2026" && s === "live" && EV.xmasOpener && EV.xmasOpener()) btn = '<button type="button" class="slf-btn2" data-xmas="1">Explore</button>';
      else if (ev.id === "anniversary2027" && AEV) btn = '<button type="button" class="slf-btn2" data-open="anniversary">Take a look</button>';
      else if (ev.id === "newyear2027" && EV.newYear && EV.newYear.openInfo) btn = '<button type="button" class="slf-btn2" data-ny="1">' + (s === "live" ? "Explore" : "Details") + "</button>";
      var lf = showLeft && (s === "soon" || s === "preview") ? '<span class="slf-cd">Starts in <b class="slf-left" data-to="' + EV.ms(ev.start) + '">' + esc(left(EV.ms(ev.start) - t)) + "</b></span>" : "";
      return '<li class="slf-row slf-t-' + th + '">' + emblem(th, 40) + '<div class="slf-row-t"><b>' + esc(ev.name) + "</b> " + pill(s) + "<small>" + esc(calRange(ev)) + (ev.festival ? " · Lisbon time" : "") + "</small>" + (desc ? "<em>" + esc(desc) + "</em>" : "") + lf + "</div>" + btn + "</li>";
    }
    function grp(title, list, showLeft, empty) { return '<section class="slf-cal-g"><h4>' + title + "</h4>" + (list.length ? '<ul class="slf-rows">' + list.map(function (x) { return row(x, showLeft); }).join("") + "</ul>" : '<p class="slf-hint">' + empty + "</p>") + "</section>"; }
    var html = '<p class="slf-cal-intro">SnakeList\'s celebrations through the year. One event is featured at a time and nothing pops up by itself - open an event when you want to.' + (pvOn() ? " <b>Preview mode:</b> festivals can be tried before their dates (labelled PREVIEW; nothing is saved or awarded)." : "") + "</p>" +
      grp("Now", rows.live, false, "No event is on right now.") + grp("Next", rows.next, true, "Nothing planned yet.") + grp("Later", rows.later, false, "") + grp("Past events", rows.past.reverse(), false, "None yet.") +
      '<p class="slf-rule">' + EV.art.icon("clock", 13) + " Festival dates are whole days in Lisbon (Portugal), SnakeList's home. Statuses: LIVE, COMING SOON, PREVIEW, ENDED.</p>";
    var dlg = EV.panel("sl-fest-cal", "", html, { cls: "slf-dlg slf-cal slf-t-cal" });
    var h2 = dlg.querySelector(".sl-ahead h2"); if (h2) h2.innerHTML = EV.art.icon("flag", 20) + "<span>Events calendar</span>";
    dlg.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-open")) { var th = b.getAttribute("data-open"); dlg.close(); openFest(th); }
      else if (b.hasAttribute("data-xmas")) { dlg.close(); var o = EV.xmasOpener(); if (o) o(); }
      else if (b.hasAttribute("data-ny")) { dlg.close(); EV.newYear.openInfo(); }
    });
    CAL = dlg;
    return dlg;
  }
  var CAL = null;

  /* ================================================================ the banner ===== */
  function hidden(k) { var o = EV.ls.get("sl-fest-hide", {}) || {}; return !!o[k]; }
  function hide(k) { var o = EV.ls.get("sl-fest-hide", {}) || {}; o[k] = new Date().toISOString(); EV.ls.set("sl-fest-hide", o); }
  function otherCountdown() {   // Christmas / New Year countdown already on the page
    return [].some.call(D.querySelectorAll("#sl-ev-banner, #sl-ev-pub, .sl-ny-card"), function (x) { return x.isConnected && x.offsetParent !== null; });
  }
  function pick(t) {
    var force = pvOn() && ss("sl-fest-force"), fe = force && byTheme(force);
    if (fe) return { ev: fe, st: "preview" };
    var lv = LIST.filter(function (ev) { return status(ev, t) === "live"; }).sort(function (a, b) { return prio(b) - prio(a); });
    if (lv.length) return { ev: lv[0], st: live(lv[0]) ? "live" : pvOn() ? "preview" : "live", also: lv.slice(1) };
    var sn = LIST.filter(function (ev) { return status(ev, t) === "soon" && sMs(ev) - t <= SOON; }).sort(function (a, b) { return sMs(a) - sMs(b); });
    if (sn.length && !otherCountdown()) return { ev: sn[0], st: "soon" };
    if (pvOn()) { var nx = LIST.filter(function (ev) { return status(ev, t) === "soon"; }).sort(function (a, b) { return sMs(a) - sMs(b); })[0]; return { cal: true, ev: nx || null, st: "preview" }; }
    return null;
  }
  var B = null, bKey = "";
  function bannerHtml(p, t) {
    if (p.cal) return '<span class="slf-b-art">' + EV.art.icon("flag", 26) + '</span><div class="slf-b-txt">' + pill("preview") + "<b>SnakeList festivals 2027</b><em>" + (p.ev ? "Next: " + esc(C[p.ev.theme].title) + ", " + esc(shortRange(p.ev)) + " · try every festival before its day" : "Try every festival before its day") + "</em></div>" +
      '<div class="slf-b-act"><button type="button" class="slf-b-go" data-cal="1">Events calendar</button></div><button type="button" class="slf-b-x" aria-label="Hide this banner">' + xIcon() + "</button>";
    var ev = p.ev, c = C[ev.theme], sub;
    if (p.st === "soon") sub = 'Starts in <span class="slf-left" data-to="' + sMs(ev) + '">' + esc(left(sMs(ev) - t)) + "</span> · " + esc(shortRange(ev));
    else if (p.st === "preview") sub = "Preview of " + esc(dayRange(ev)) + " · nothing is awarded";
    else sub = (ev.days[0] === ev.days[1] ? "Today" : "Until " + esc(fmt(ev.days[1], { weekday: "long", day: "numeric", month: "long" }, "UTC"))) + " · " + esc(c.tag);
    return '<span class="slf-b-art">' + emblem(ev.theme, 46) + '</span><div class="slf-b-txt">' + pill(p.st) + "<b>" + esc(c.title) + (ev.theme === "lunar" ? " · Year of the Goat" : "") + "</b><em>" + sub + "</em>" +
      (p.also && p.also.length ? '<span class="slf-b-also">Also on: ' + p.also.map(function (x) { return '<button type="button" class="slf-link" data-open="' + x.theme + '">' + esc(C[x.theme].title) + "</button>"; }).join(", ") + "</span>" : "") + "</div>" +
      '<div class="slf-b-act"><button type="button" class="slf-b-go" data-open="' + ev.theme + '">' + (p.st === "soon" ? "Take a look" : "Explore") + '</button><button type="button" class="slf-link" data-cal="1">All events</button></div>' +
      '<button type="button" class="slf-b-x" aria-label="Hide this banner">' + xIcon() + "</button>";
  }
  function xIcon() { return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'; }
  function banner() {
    if (!window.__introDone && !window.SL_FEST_NO_WAIT) return;
    var tabs = D.querySelector(".tabs"); if (!tabs || !cssOk) return;
    var t = dnow(), p = pick(t), k = p ? (p.cal ? "cal" : p.ev.id + ":" + p.st) : "";
    if (!p || hidden(k)) { if (B) { B.remove(); B = null; bKey = ""; H.removeAttribute("data-sl-fest"); } return; }
    if (!B) {
      B = D.createElement("div"); B.id = "sl-fest-banner"; B.setAttribute("role", "region");
      B.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("button"); if (!b) return;
        if (b.classList.contains("slf-b-x")) { hide(B.getAttribute("data-k")); banner(); return; }
        if (b.hasAttribute("data-cal")) calendar(); else if (b.hasAttribute("data-open")) openFest(b.getAttribute("data-open"));
      });
    }
    if (!B.isConnected || B.parentNode !== tabs.parentNode) tabs.parentNode.insertBefore(B, tabs);
    var key = k + "|" + (p.also || []).length + "|" + (p.ev ? status(p.ev, t) : "");
    if (key !== bKey) {
      bKey = key; B.setAttribute("data-k", k);
      B.className = "slf-banner slf-t-" + (p.cal ? "cal" : p.ev.theme);
      B.setAttribute("aria-label", p.cal ? "SnakeList festivals preview" : p.ev.name);
      B.innerHTML = bannerHtml(p, t);
      if (p.ev && !p.cal) H.setAttribute("data-sl-fest", p.ev.theme); else H.removeAttribute("data-sl-fest");
    }
  }
  // the live numbers (banner, panel, calendar): text only, once a second
  function tickLeft() {
    var t = dnow(), n = EV.time.now();
    [].forEach.call(D.querySelectorAll(".slf-left[data-to]"), function (el) {
      var inPanel = !!(el.closest && el.closest(".slf-dlg:not(.slf-cal)")), base = inPanel && n != null ? n : t, v = left(+el.getAttribute("data-to") - base);
      if (el.textContent !== v) el.textContent = v;
      // (the banner's name says the time left in whole minutes, so a screen reader isn't told every second)
      var host = el.closest(".slf-banner"); if (host) { var al = (host.getAttribute("aria-label") || "").split(":")[0] + ": starts in " + sayLeft(+el.getAttribute("data-to") - t); if (host.getAttribute("aria-label") !== al) host.setAttribute("aria-label", al); }
    });
  }

  /* ================================================================ start ===== */
  var cssOk = false;
  function ensureCss() {
    if (D.getElementById("sl-fest-css")) return;
    var l = D.createElement("link"); l.rel = "stylesheet"; l.id = "sl-fest-css"; l.href = ROOT + "festivals.css" + QV;
    l.onload = l.onerror = function () { cssOk = true; banner(); };
    (D.head || H).appendChild(l);
    setTimeout(function () { cssOk = true; }, 5000);
  }
  function needDates(cb) {
    if (window.SL_FESTIVALS) return cb();
    var s = D.createElement("script"); s.src = ROOT + "festival-dates.js" + QV; s.onload = s.onerror = function () { cb(); }; (D.head || H).appendChild(s);
  }
  function hash() {
    var h = location.hash;
    if (h === "#events" || h === "#events-calendar") calendar();
    else { var m = /^#fest-([a-z]+)$/.exec(h); if (m && byTheme(m[1])) openFest(m[1]); }
  }
  needDates(function () {
    applyDates();
    ensureCss(); fxPaint();
    F.ready = true;
    F.list = function () { return LIST.map(function (e) { return { id: e.id, theme: e.theme, name: e.name, start: e.start, end: e.end, days: e.days, dated: e.dated, status: status(e, dnow()), live: live(e) }; }); };
    F.open = openFest; F.calendar = calendar; F.banner = banner; F.preview = pvOn; F.content = C; F.pick = function (t) { var p = pick(t == null ? dnow() : t); return p ? { id: p.ev ? p.ev.id : null, st: p.st, cal: !!p.cal, also: (p.also || []).map(function (x) { return x.id; }) } : null; };
    F.redraw = redraw;
    setInterval(function () { if (!D.hidden) { banner(); tickLeft(); } }, 1000);
    D.addEventListener("sl-intro-done", function () { setTimeout(banner, 300); });
    D.addEventListener("sl-theme-changed", redraw);
    D.addEventListener("sl-previews-changed", function () { bKey = ""; banner(); });
    EV.on("time", function () { bKey = ""; banner(); if (PANEL) redraw(); });
    EV.on("seasonal-achievement", function () { if (PANEL) redraw(); });
    window.addEventListener("hashchange", hash);
    setTimeout(hash, 600);
    banner();
    EV.emit("fest-ready", true);
  });
})();
