/* SnakeList events preview - shared core: window.SL_EVENTS (trusted time, events and phases, subscription
   status, account storage, panels). Loaded by tools/events_loader.js when the "events" preview is on - and, for the
   PUBLIC countdown (config.js publicCountdown), for every visitor after the opening. In that public mode
   (SL_EVENTS.pub) only the events in config.js publicEvents exist here, nobody is a subscriber and the
   subscription is never even looked up.

   Trusted time: the device clock is never trusted for anything that unlocks. The time comes from the web
   server's Date header (a HEAD request to this page) and then runs on performance.now(), so changing the
   device clock afterwards changes nothing. With no answer from the server, nothing unlocks.
   Subscription status: read ONLY from Firestore customers/{uid}/subscriptions (written by our stripeWebhook
   Cloud Function, firebase/functions; the rules let nobody else write there). The preview's TEST switch is local, clearly labelled,
   never touches the account and is ignored outside the preview. */
(function () {
  "use strict";
  if (window.SL_EVENTS) return;
  var CFG = window.SL_EVENTS_CONFIG, L = window.SL_ADVENT_LOGIC, D = document;
  var EV = window.SL_EVENTS = { cfg: CFG, logic: L, version: CFG.version };
  // public mode: the countdown for everyone, without the preview switch (tools/events_loader.js sets SL_EV.pub)
  var PUB = EV.pub = !!(window.SL_EV && window.SL_EV.pub && !window.SL_EV.on);
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  // the device's "reduce motion" or SnakeList's own calm setting (Settings, html.sl-calm)
  EV.reducedMotion = function () { return !!RM.matches || D.documentElement.classList.contains("sl-calm"); };

  /* ---------------- tiny helpers ---------------- */
  var esc = EV.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  EV.ls = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var subs = {};
  EV.on = function (n, f) { (subs[n] = subs[n] || []).push(f); return function () { subs[n] = subs[n].filter(function (x) { return x !== f; }); }; };
  EV.emit = function (n, a) { (subs[n] || []).slice().forEach(function (f) { try { f(a); } catch (e) { console.error(e); } }); };
  EV.ms = function (x) { return typeof x === "number" ? x : Date.parse(x); };
  // a moment that is the same WALL-CLOCK time everywhere ({ at, local: true }, e.g. New Year's midnight): the date and
  // time written in `at` (read as UTC) become that date and time in the viewer's own time zone. Otherwise the instant.
  // Since 30 Nov 2026 (Eduardo): "local" means the time zone chosen in Settings > Time zone, else this device's own
  // (EV.tzName below) - Christmas starts at midnight 1 December wherever the visitor is.
  var FMT = {};
  function zoneParts(z, t) {
    var f = FMT[z]; if (!f) f = FMT[z] = new Intl.DateTimeFormat("en-US", { timeZone: z, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    var o = {}; f.formatToParts(new Date(t)).forEach(function (p) { o[p.type] = +p.value; }); return o;
  }
  // the zone's offset from UTC at instant t, in ms (Europe/Lisbon in December: 0; Pacific/Auckland: +13 h)
  EV.tzOffset = function (z, t) {
    try { if (!z) throw 0; var o = zoneParts(z, t); return Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second) - Math.floor(t / 1000) * 1000; }
    catch (e) { return -new Date(t).getTimezoneOffset() * 60000; }
  };
  // a wall-clock time (written as UTC in config.js: "2026-12-01T00:00:00Z" = 1 December 00:00) -> the instant it is that
  // time in zone z (default: the zone in use). Never earlier than UTC+14 (the earliest zone on Earth) allows.
  var WC = {};
  EV.wallMs = function (x, z) {
    var w = EV.ms(x); z = z || EV.tzName();
    var k = z + "|" + w; if (WC[k] != null) return WC[k];
    var o1 = EV.tzOffset(z, w), t = w - o1, o2 = EV.tzOffset(z, t);
    if (o2 !== o1) t = w - o2;
    t = Math.max(t, w - 14 * 36e5);
    return (WC[k] = t);
  };
  EV.localWall = function (x) { return EV.wallMs(x); };
  EV.atMs = function (a) { return a && a.local ? EV.wallMs(a.at) : EV.ms(a && a.at); };
  // an event's start / end / earlyAccess / countdownFrom as an instant: for an event with local: true (Christmas) the
  // wall-clock time in the viewer's zone, else the one instant written in config.js
  EV.evMs = function (ev, k) { var v = ev && ev[k]; if (v == null) return null; return ev.local ? EV.wallMs(v) : EV.ms(v); };
  EV.event = function (id) { return CFG.events.filter(function (e) { return e.id === id; })[0] || null; };
  // the events this page may show: all of them in the preview, only config.js publicEvents in public mode
  function shown(e) { return !PUB || (CFG.publicEvents || []).indexOf(e.id) >= 0; }
  // is the Christmas event switched on for this viewer? Always in the preview; in public mode per config.js xmasPublic:
  // true, false, or "auto" = from the xmas2026 start by the TRUSTED time (no server time yet = not yet). After the
  // event's end it stays true, so what people earned (rewards, achievements, cursors) is still shown.
  EV.xmasOn = function (now) {
    if (!PUB) return true;
    var c = CFG.xmasPublic; if (c === true) return true; if (c !== "auto") return false;
    if (now === undefined) now = EV.time.now();
    var x = EV.event("xmas2026"); return !!x && now != null && now >= EV.evMs(x, "start");
  };
  // what opens the Christmas event from the countdown's button, or null when nothing can (then no button is shown):
  // in the preview the Advent Calendar; in public mode only once the event is switched on (EV.xmasOn) AND it is there
  EV.xmasOpener = function () {
    if (PUB && !EV.xmasOn()) return null;
    if (EV.advent && EV.advent.open) return EV.advent.open;
    return PUB && typeof window.SL_XMAS_OPEN === "function" ? window.SL_XMAS_OPEN : null;
  };

  /* ---------------- the countdown finale preview (for Eduardo to watch the last minute; nobody else) ----------------
     Only with ?countdown-finale-preview=1 or #cd-finale-preview in the address: the countdown's DISPLAY clock starts
     70 seconds before the first shown event's start (the public one in public mode). Nothing unlocks from it -
     EV.time.now() stays the server's time. Without the switch FP is null and nothing changes. */
  var FP = null;
  try {
    // (tools/events_loader.js notes the switch as the page starts, in case the address changes later)
    // From Settings > Previews it plays once per visit (sessionStorage sl-cd-fin-played, set at zero), so it doesn't cover
    // SnakeList on every reload while the other previews are being tried; the address switch and Settings' "Reload to
    // watch the finale" play it again.
    var asked = /[?&]countdown-finale-preview=1(&|$)/.test(location.search) || /cd-finale-preview/.test(location.hash), played = false;
    try { played = sessionStorage.getItem("sl-cd-fin-played") === "1"; } catch (e) {}
    if (asked || (window.__slCdFinPv && !played)) {
      var fe = CFG.events.filter(function (e) { return !e.meta && !e.festival && shown(e); })[0];
      if (fe) FP = { at: Date.parse(fe.start) - 70000, p0: performance.now(), tgt: Date.parse(fe.start) };
    }
  } catch (e) { FP = null; }
  EV.finalePreview = !!FP;
  // the preview's pretend clock waits at `ms` before the start while something else has the screen (see countdown.js)
  EV.finaleHold = function (ms) { if (FP) FP.at = FP.tgt - ms - (performance.now() - FP.p0); };

  /* ---------------- the season preview (season-p24: ?season-preview=<stage>, events/season.js) ----------------
     Pretends a time for the countdown's DISPLAY only - EV.time.now() and everything that unlocks stay the server's. */
  var SP = null;
  EV.seasonPreview = false;
  EV.seasonPreviewAt = function (t) { SP = { at: t, p0: performance.now() }; EV.seasonPreview = true; if (EV.emit) EV.emit("time"); };

  /* ---------------- trusted time ---------------- */
  var T = { base: null, perf: 0, at: 0, source: null, pending: null, failed: false };
  function probeUrl() { var u = CFG.timeProbe || location.href.split("#")[0]; return u + (u.indexOf("?") < 0 ? "?" : "&") + "sl-time=" + Math.random().toString(36).slice(2); }
  EV.time = {
    // trusted ms since 1970, or null when there is no trusted time yet
    now: function () { return T.base == null ? null : T.base + (performance.now() - T.perf); },
    trusted: function () { return T.base != null; },
    failed: function () { return T.failed && T.base == null; },
    source: function () { return T.source; },
    // for countdown digits only (never for unlocking): the trusted time, else the device clock.
    // The finale preview (see FP above) pretends here - and only here - that the event starts about 70 seconds
    // after the page loaded; now() and everything that unlocks are untouched.
    display: function () {
      if (FP) return FP.at + (performance.now() - FP.p0);
      if (SP) return SP.at + (performance.now() - SP.p0);
      var n = EV.time.now(); return n == null ? Date.now() : n;
    },
    sync: function () {
      if (T.pending) return T.pending;
      var t0 = performance.now();
      // home-p23 (D23B-PANELS, 23 Dec 2026 - Eduardo: the Christmas panels "can take approximately five minutes to appear"):
      // the Advent row, "Live now" and the rest of the event wait for this check. It used to be asked ONCE: a probe that
      // failed was only asked again by the 10-minute resync, and one that hung on a poor connection kept T.pending set, so
      // even that resync never ran. Now each probe gives up after 6 s and a failed one is retried soon (2, 4, 8, 15, 30 s...).
      var ac = window.AbortController ? new AbortController() : null, tmo = setTimeout(function () { if (ac) ac.abort(); }, 6000);
      T.pending = fetch(probeUrl(), { method: "HEAD", cache: "no-store", credentials: "same-origin", signal: ac ? ac.signal : undefined }).then(function (r) {
        var t1 = performance.now(), h = r.headers.get("Date"), d = h ? Date.parse(h) : NaN;
        if (!isFinite(d)) throw new Error("no Date header");
        // the header is whole seconds, stamped about halfway through the round trip
        T.base = d + 500 + (t1 - t0) / 2; T.perf = t1; T.source = "server"; T.failed = false; T.at = t1;
        // how far this device's clock is from the server's, for the next page load's early guesses only
        // (tools/xmas_loader.js and tools/events_loader.js decide what to fetch before there is a server time;
        // nothing unlocks from it - everything is checked again against the server's time here)
        EV.ls.set("sl-ev-skew", Math.round(T.base - Date.now()));
        EV.emit("time", EV.time.now());
        return EV.time.now();
      }).catch(function (e) { T.failed = true; EV.emit("time", null); return null; }).then(function (v) {
        clearTimeout(tmo); T.pending = null;
        if (v == null && T.base == null) { var w = [2000, 4000, 8000, 15000][T.retries || 0] || 30000; T.retries = (T.retries || 0) + 1; clearTimeout(T.rt); T.rt = setTimeout(function () { if (!D.hidden) EV.time.sync(); }, w); }
        else T.retries = 0;
        return v;
      });
      return T.pending;
    }
  };
  EV.time.sync();
  setInterval(function () { if (!D.hidden) EV.time.sync(); }, CFG.timeResync || 600000);
  D.addEventListener("visibilitychange", function () { if (!D.hidden) EV.time.sync(); });   // a sleeping device may pause performance.now()

  /* ---------------- events and phases ---------------- */
  // upcoming -> early (subscribers, from earlyAccess) -> live -> ended
  EV.phase = function (ev, now, subscriber) {
    if (typeof ev === "string") ev = EV.event(ev);
    if (!ev || now == null) return "unknown";
    var s = EV.evMs(ev, "start"), e = EV.evMs(ev, "end"), ea = ev.earlyAccess ? EV.evMs(ev, "earlyAccess") : null;
    if (now >= e) return "ended";
    if (now >= s) return "live";
    if (subscriber && ea != null && now >= ea) return "early";
    return "upcoming";
  };
  EV.isOpen = function (id) { var p = EV.phase(id, EV.time.now(), EV.isSubscriber()); return p === "live" || p === "early"; };
  // the event the homepage countdown is about: the soonest one (not a meta badge) that hasn't ended and whose countdown has begun
  // (the 2027 small festivals - config.js events with festival: - have their own slim banner in events/festivals.js, not this countdown)
  EV.featured = function (now) {
    if (now == null) now = EV.time.display();
    var list = CFG.events.filter(function (e) { return !e.meta && !e.festival && shown(e) && now < EV.evMs(e, "end") && now >= EV.evMs(e, e.countdownFrom ? "countdownFrom" : "start"); });
    list.sort(function (a, b) { return EV.evMs(a, "start") - EV.evMs(b, "start"); });
    return list[0] || null;
  };
  EV.upcoming = function (now) {
    if (now == null) now = EV.time.display();
    return CFG.events.filter(function (e) { return !e.meta && !e.festival && shown(e) && now < EV.evMs(e, "end"); }).sort(function (a, b) { return EV.evMs(a, "start") - EV.evMs(b, "start"); });
  };
  // the time zone every event and door time is shown in: the one chosen in Settings (window.SL_TZ in the app,
  // localStorage sl-tz), else "Automatic" = this device's own. Said in words next to a time ("your local time, Europe/Lisbon")
  // (1 Dec 2026: both answers are kept for a few seconds - asking the browser builds a whole date formatter each time, and the
  // countdown and the Christmas checks ask many times a second; during the opening that added up to seconds on a slow phone)
  var TZOK = {}, TZD = { z: "", at: -1e9 };
  function tzOk(z) { if (!z || typeof z !== "string") return false; if (TZOK[z] != null) return TZOK[z]; try { new Intl.DateTimeFormat("en", { timeZone: z }); TZOK[z] = true; } catch (e) { TZOK[z] = false; } return TZOK[z]; }
  EV.tzDevice = function () {
    var n = performance.now(); if (n - TZD.at < 5000) return TZD.z;
    try { TZD.z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { TZD.z = ""; } TZD.at = n; return TZD.z;
  };
  EV.tzChosen = function () {
    if (window.SL_TZ && window.SL_TZ.chosen) return window.SL_TZ.chosen();
    var z = ""; try { z = localStorage.getItem("sl-tz") || ""; } catch (e) {}
    return tzOk(z) ? z : "";
  };
  EV.tzName = function () { return EV.tzChosen() || EV.tzDevice(); };
  EV.tzNote = function () { var z = EV.tzName(); return (EV.tzChosen() ? "your chosen time zone" : "your local time") + (z ? ", " + z.replace(/_/g, " ") : ""); };
  EV.localTime = function (t, opts) {
    var o = {}, src = opts || { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }, z = EV.tzName();
    for (var k in src) o[k] = src[k];
    if (z && !o.timeZone) o.timeZone = z;
    try { return new Date(EV.ms(t)).toLocaleString(undefined, o); }
    catch (e) { try { delete o.timeZone; return new Date(EV.ms(t)).toLocaleString(undefined, o); } catch (e2) { return new Date(EV.ms(t)).toString(); } }
  };
  // Settings changed the time zone: everything that shows a time redraws (countdown.js listens for "tz")
  D.addEventListener("sl-tz-changed", function () { WC = {}; EV.emit("tz", EV.tzName()); });

  /* ---------------- account (Firebase, through the app's own SL_FB) ---------------- */
  var A = { uid: null, db: null, unsubSub: null, app: "" };
  EV.user = function () { var u = window.SL_FB && window.SL_FB.user && window.SL_FB.user(); return u || null; };
  // v6.51: the person the header shows as signed in (Google or email), even while their Firebase account isn't connected -
  // event UI uses this so it never says "Sign in" to someone who is. { name, kind, link: ""|"linking"|"linked"|"failed" }
  EV.appUser = function () {
    var F = window.SL_FB, a = F && F.appUser && F.appUser(); if (!a) return null;
    return { name: a.name, kind: a.kind, link: (F.linkState && F.linkState()) || "" };
  };
  // the line shown instead of a Sign in button when the header is signed in but progress can't reach the account (yet)
  EV.deviceOnlyNote = function (what) {
    var a = EV.appUser(); if (!a) return "";
    return a.link === "linking"
      ? "Signed in as " + a.name + " - connecting your " + what + " to your account…"
      : "Signed in as " + a.name + " - your " + what + " progress is saved on this device; syncing to your account is being switched on.";
  };
  EV.db = function () { return window.SL_FB && window.SL_FB.load ? window.SL_FB.load() : Promise.reject(new Error("no accounts here")); };
  EV.serverTimestamp = function () { return window.firebase && firebase.firestore && firebase.firestore.FieldValue.serverTimestamp(); };
  function authTick() {
    var u = EV.user(), id = u ? u.uid : null, ap = EV.appUser(), ak = ap ? ap.name + "|" + ap.link : "";
    if (id === A.uid) { if (ak !== A.app) { A.app = ak; EV.emit("app-user", ap); } return; }
    A.uid = id; A.app = ak; S.real = false; S.realEnd = null;
    if (A.unsubSub) { try { A.unsubSub(); } catch (e) {} A.unsubSub = null; }
    // public mode: the events only count a subscription once the Christmas event is live for everyone (EV.live) - and
    // then only the server-written customers/{uid}/subscriptions (read by the app's SL_PLUS), never the preview's TEST switch
    if (id && (!PUB || EV.live)) watchSubscription(id);
    EV.emit("auth", u); EV.emit("sub", EV.isSubscriber());
  }
  setInterval(authTick, 1500); setTimeout(authTick, 0);
  D.addEventListener("sl-account-changed", function () { authTick(); });

  /* ---------------- subscription status ---------------- */
  var S = { real: false, realEnd: null };
  function watchSubscription(uid) {
    if (window.SL_PLUS) return;   // v6.65: the app's SL_PLUS already watches the account in use (all year) - it is used below
    EV.db().then(function (db) {
      if (A.uid !== uid) return;
      var sc = CFG.subscription;
      A.unsubSub = db.collection(sc.customersCollection).doc(uid).collection("subscriptions").where("status", "in", sc.activeStatuses)
        .onSnapshot(function (q) {
          var now = EV.time.now(), act = false, end = null;
          q.forEach(function (d) {
            var x = d.data() || {}, pe = x.current_period_end && x.current_period_end.toMillis ? x.current_period_end.toMillis() : null;
            if (pe == null || now == null || pe > now) { act = true; end = pe; }
          });
          S.real = act; S.realEnd = end; EV.emit("sub", EV.isSubscriber());
        }, function () { S.real = false; EV.emit("sub", EV.isSubscriber()); });
    }).catch(function () {});
  }
  // the preview-only TEST switch: local to this browser, labelled everywhere, never written to the account
  EV.testMode = function () { return !!(window.SL_EV && window.SL_EV.on) && EV.ls.get("sl-ev-test-sub", 0) === 1; };
  EV.setTestMode = function (on) { if (on) EV.ls.set("sl-ev-test-sub", 1); else EV.ls.del("sl-ev-test-sub"); EV.emit("sub", EV.isSubscriber()); EV.emit("mode"); };
  // v6.65: SnakeList Plus (window.SL_PLUS in the app) is the one place that reads the subscription - of the Firebase
  // account in use only, cleared the moment the account changes - and the events follow it
  function plusNow() {
    var P = window.SL_PLUS; if (!P) return { real: S.real, end: S.realEnd };
    var i = P.info(), mine = i.real && !!A.uid && i.uid === A.uid;
    return { real: mine, end: mine ? i.periodEnd : null };
  }
  D.addEventListener("sl-plus-changed", function () { EV.emit("sub", EV.isSubscriber()); });
  EV.isSubscriber = function () { return (!PUB || EV.live) && (plusNow().real || EV.testMode()); };
  EV.subscription = function () { var p = plusNow(); return { active: EV.isSubscriber(), real: p.real, test: EV.testMode(), periodEnd: p.end }; };

  /* ---------------- panels (the same size and look as the Achievements panel) ---------------- */
  var open = [];
  EV.panel = function (id, title, html, opts) {
    opts = opts || {};
    var old = D.getElementById(id); if (old) old.remove();
    var dlg = D.createElement("div"); dlg.className = "sl-achdlg sl-ev-dlg " + (opts.cls || ""); dlg.id = id;
    dlg.innerHTML = '<div class="sl-achdlg-bg"></div><div class="sl-achbox sl-ev-box" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t">' +
      '<div class="sl-ahead"><h2 id="' + id + '-t">' + title + '</h2><button type="button" class="sl-aclose" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg></button></div>' +
      '<div class="sl-ev-body">' + html + "</div></div>";
    D.body.appendChild(dlg);
    var last = D.activeElement;
    function close() { if (!dlg.isConnected) return; dlg.remove(); open = open.filter(function (x) { return x !== dlg; }); if (!open.length) D.documentElement.classList.remove("sl-achdlg-on"); if (opts.onClose) opts.onClose(); if (last && last.focus) try { last.focus({ preventScroll: true }); } catch (e) {} }
    dlg.querySelector(".sl-achdlg-bg").addEventListener("click", close);
    dlg.querySelector(".sl-aclose").addEventListener("click", close);
    dlg.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } });
    D.documentElement.classList.add("sl-achdlg-on"); open.push(dlg);
    try { dlg.querySelector(".sl-aclose").focus({ preventScroll: true }); } catch (e) {}
    dlg.close = close;
    return dlg;
  };
  EV.toast = function (html, ms) {
    var t = D.createElement("div"); t.className = "sl-ev-toast"; t.setAttribute("role", "status"); t.innerHTML = html;
    var show = function () {
      // several at once stack upwards instead of covering each other
      var up = 0; D.querySelectorAll(".sl-ev-toast:not(.out)").forEach(function (o) { up += o.offsetHeight + 8; });
      // v7.06 ux-fixes (#13): above the phone's bottom bar, never on top of it
      var bn = D.querySelector(".sl-bnav"), base = 22, br = bn && getComputedStyle(bn).display !== "none" ? bn.getBoundingClientRect() : null;
      if (br && br.height > 0 && br.top < window.innerHeight) base = Math.round(window.innerHeight - br.top) + 12;
      t.style.bottom = (base + up) + "px";
      D.body.appendChild(t); setTimeout(function () { t.classList.add("out"); setTimeout(function () { t.remove(); }, 400); }, ms || 4200);
    };
    // H9 (OPEN, 5 Dec 2026): a toast that answers what you just did shows at once; one that comes by itself (an achievement earned
    // in the background, a reward) is kept quietly and shown once the opening is over and you are not busy (the app's SL_whenQuiet)
    if (window.SL_whenQuiet) window.SL_whenQuiet(show, true); else show();
    return t;
  };
  // the subscriber early-access welcome (config.js event.earlyNote) - with an apology that it came so late. Never in
  // public mode, and only while the event is in its subscribers-only "early" phase for this viewer.
  EV.earlyNoteHtml = function (ev) {
    if (typeof ev === "string") ev = EV.event(ev);
    if (PUB || !ev || !ev.earlyNote || EV.phase(ev, EV.time.now(), EV.isSubscriber()) !== "early") return "";
    return '<div class="sl-ev-earlynote" role="note"><b>' + esc(ev.earlyNote.title) + "</b><p>" + esc(ev.earlyNote.text) + "</p></div>";
  };
  EV.testBadge = function () { return EV.testMode() ? '<span class="sl-ev-test">TEST MODE &mdash; not a real subscription</span>' : ""; };

  /* ---------------- art shared by the panels ---------------- */
  // the official SnakeList S (the page's own #mark-snake), placed in a box
  EV.mark = function (x, y, w, extra) { return '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + (w * 0.93) + '" viewBox="-23.5 2 156 145.5"' + (extra || "") + '><use href="#mark-snake"></use></svg>'; };
  EV.hooks = {};   // other helpers (the Cabin) can register mount points here; see advent.js

  /* ---------------- going live by itself (config.js xmasPublic "auto") ----------------
     Public mode starts with the countdown only. The moment the TRUSTED time reaches the Christmas event's start (at
     page load, or with the page open at midnight) the rest of the event loads for everyone - the Advent Calendar,
     the seasonal achievements, the subscriber page and the cursor - and EV.live turns true ("live" is emitted).
     Before that nothing more is fetched. The Christmas decorations (tools/xmas_loader.js) are checked against the
     same time: switched on from start to end, and - if this device's clock had them on too early - vetoed with one
     reload, so nothing shows before the start. */
  EV.live = false;
  var MODS = ["advent-logic", "advent", "achievements", "subscribe", "cursor"];
  function goLive() {
    if (EV.live || !PUB) return;
    var w = window.SL_EV; if (!w || !w.js) return;
    EV.live = w.live = true;
    D.documentElement.classList.add("sl-ev-pub-live");   // (not "sl-ev-live": that is the LIVE pill in events.css)
    MODS.forEach(function (n) { if (n !== "advent-logic" || !window.SL_ADVENT_LOGIC) w.js(n); });
    A.uid = undefined; authTick();                // a signed-in account's subscription is looked up now (verified only)
    EV.emit("live", true);
  }
  // the decorations' window (tools/xmas_loader.js): wall-clock times, midnight in the visitor's own time zone
  function xmWin() { var W = window.SL_XMAS_WINDOW; return W ? [W[0] ? EV.wallMs(W[0]) : 0, EV.wallMs(W[1])] : null; }
  function decorations(now) {
    var W = xmWin(); if (!W || now == null || CFG.xmasPublic === false) return;
    if (now >= W[0] && now < W[1]) { if (!window.XM && !window.SL_XMAS_OFF && window.SL_XMAS_LIVE) window.SL_XMAS_LIVE(now); return; }
    // on too early (this device's clock is ahead, and nobody asked for the preview): off again, with one reload
    if (now < W[0] && window.XM && window.XM.auto) {
      try {
        if (sessionStorage.getItem("sl-xmas-vetoed") === "1") return;
        sessionStorage.setItem("sl-xmas-veto", String(W[0])); sessionStorage.setItem("sl-xmas-vetoed", "1");
      } catch (e) { return; }
      location.reload();
    }
  }
  /* the countdown reaching zero with the page open (Eduardo, 30 Nov 2026): SnakeList reopens itself straight into the
     Christmas opening - one reload, from the top of the page, so the Christmas cover, logo and welcome are there from the
     first frame (tools/xmas_loader.js writes them in before the page draws). Once per start (sessionStorage), never in a loop. */
  var wasOff = null;
  function reopen() {
    var x = EV.event("xmas2026"), k = "sl-xmas-reopened", v = String(x ? EV.evMs(x, "start") : 0);
    try { if (sessionStorage.getItem(k) === v) return false; sessionStorage.setItem(k, v); sessionStorage.removeItem("sl-xmas-veto"); sessionStorage.removeItem("sl-xmas-vetoed"); } catch (e) { return false; }
    try { history.scrollRestoration = "manual"; } catch (e) {}
    try { window.scrollTo(0, 0); } catch (e) {}
    EV.emit("reopen", true);
    location.reload();
    return true;
  }
  EV.reopen = reopen;
  function liveTick() {
    var now = EV.time.now(); if (now == null) return;
    var on = EV.xmasOn(now);
    if (PUB && on && wasOff === true && CFG.xmasPublic === "auto" && !EV.finalePreview && reopen()) return;
    if (PUB) wasOff = !on;
    decorations(now);
    if (PUB && !EV.live && on) goLive();
  }
  EV.on("time", liveTick);
  setInterval(function () { if (!D.hidden) liveTick(); }, 1000);
})();
