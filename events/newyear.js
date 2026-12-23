/* SnakeList events preview - New Year 2026-2027 (preview key "newyear", tools/previews.js).
   Loaded with the other events modules (tools/events_loader.js loads them when the "events" OR the "newyear" preview
   is on); it only does anything while the "newyear" preview is on and the New Year event (config.js newyear2027)
   hasn't ended. Its look lives in events/newyear.css (fetched here, next to this file) and the Midnight Observatory in
   events/lounge.js (fetched only once the preview shows; its 3D world is events/ny-world.js - NY-rows, Dec 2026).

   Round 3 (G32, Eduardo, Dec 2026) - a premium evening look, not a recolour:
     * identity: midnight navy, deep forest green, champagne gold, restrained silver, elegant white, a little emerald and
       SnakeList's own green as a deliberate accent. While it shows (html.sl-ny) the top of the page - header, the New
       Year card and the tabs - sits on one midnight band, so nothing is an isolated dark box on a pale page.
     * one heading above the logo: "HAPPY NEW YEAR 2026–2027" (after midnight "HAPPY NEW YEAR 2027"); the card leads
       with "Countdown to 2027" before midnight, "It's 2027 in Lisbon" at midnight and "Welcome to 2027" afterwards.
     * the little snake of the logo wears a New Year party hat that says HAPPY NEW YEAR! (window.SL_MARK in
       snakelist-synced.html: plain / Santa hat / party hat - one branding component). No Christmas stocking or snow on
       the logo during New Year (newyear.css); both stay for Christmas.
     * ONE time zone policy for everything (countdown, the Lounge's clock, event info, the midnight celebration):
       midnight in Lisbon (Europe/Lisbon, 00:00 GMT on 1 January 2027 - SnakeList's home), said in plain words with
       the viewer's own local time next to it. The countdown is worked out from that one timestamp on every tick (never
       a counter that is decremented), so a tab that slept or was hidden shows the right time at once; it never goes
       below zero; digits sit in fixed-width cells; screen readers hear it once a minute, not every second.
     * midnight: a short final 10 ... 1, the year turning 2026 -> 2027, restrained fireworks that rise from behind the
       skyline and fade inside an arched observatory window, optional soft synthesized sound (off until switched on),
       Skip / Escape, reduce motion (still), then back to exactly where you were (no reload, no scroll, no onboarding).
       The live one plays once per browser; played by hand it is labelled Preview / Replay and never records or awards
       anything.
     * a compact card above the tabs (countdown, the Lounge, rewards, the midnight moment) with Christmas as a slim
       secondary row (Advent calendar and Christmas rewards stay one tap away); the full rewards are in a panel with
       every requirement written out (nothing cut off with "...").
     * activities (the Lounge): the telescope quiz (snakes in the stars), your year in review from your own saved data
       only, the featured species, a window decoration and an inspectable collection.
   The time is the server-checked time (EV.time) once known, else the device clock (display only - nothing is earned
   from it: EV.seasonal.noteNY checks the trusted time and the event's dates). */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.pub) return;
  var D = document, esc = EV.esc, H = D.documentElement;
  var E = EV.event("newyear2027"); if (!E) return;
  var KEY = "newyear", SEEN = "sl-ny-midnight-seen:2027", SND = "sl-ny-sound";
  var SRC = (D.currentScript && D.currentScript.src) || "";
  var ROOT = SRC ? SRC.replace(/newyear\.js.*$/, "") : ((window.SL_EV && SL_EV.root) || "events/");
  var LIS = "Europe/Lisbon";
  function on() {
    try { if (window.SL_PREVIEWS && SL_PREVIEWS.on) return SL_PREVIEWS.on(KEY); if (window.SL_PREVIEW_ON) return !!SL_PREVIEW_ON(KEY); return localStorage.getItem("sl-art-preview-" + KEY) === "1"; } catch (e) { return false; }
  }
  function now() { return EV.time.display(); }
  // midnight, 1 January 2027, in Lisbon = 2027-01-01T00:00:00Z (Portugal is on GMT, UTC+0, in winter)
  var MID = EV.ms(E.midnight || "2027-01-01T00:00:00Z");
  function midnight() { return MID; }
  function active(t) { return on() && t < EV.ms(E.end); }
  var FINAL = 10000, MIDWIN = 10 * 60000;
  // before -> final (the last 10 seconds) -> midnight (the first 10 minutes of 2027) -> after
  function phase(t) { var l = MID - t; return l > FINAL ? "before" : l > 0 ? "final" : -l < MIDWIN ? "midnight" : "after"; }

  /* ---------------- the palette (also in newyear.css) ---------------- */
  var NY = { navy: "#0B1533", navy2: "#14224A", forest: "#123A2E", emerald: "#2F9E6E", gold: "#E2C98F", gold2: "#B8965A", silver: "#C9D1DC", white: "#FBF8F1", green: "#5FBF56" };
  EV.nyPalette = NY;

  /* ---------------- its own stylesheet ---------------- */
  var cssReady = false;
  (function () {
    if (D.getElementById("sl-ny-css")) { cssReady = true; return; }
    var l = D.createElement("link"); l.rel = "stylesheet"; l.id = "sl-ny-css"; l.href = ROOT + "newyear.css" + (SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "");
    l.onload = l.onerror = function () { cssReady = true; tick(); };
    (D.head || H).appendChild(l);
    setTimeout(function () { if (!cssReady) { cssReady = true; tick(); } }, 4000);
  })();

  /* ---------------- time zone policy: one rule for everything ---------------- */
  var FMT = {};
  function fmt(t, o, tz) {
    var k = JSON.stringify(o) + "|" + (tz || "");
    try { if (!FMT[k]) FMT[k] = new Intl.DateTimeFormat("en-GB", tz ? Object.assign({ timeZone: tz }, o) : o); return FMT[k].format(new Date(t)); }
    catch (e) { return new Date(t).toUTCString(); }
  }
  function viewerTz() { return (EV.tzName && EV.tzName()) || ""; }
  function lisbonTime(t) { return fmt(t, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }, LIS); }
  // the viewer's own clock at Lisbon's midnight ("" when it is the same moment on the clock, e.g. in Lisbon or London)
  function localAtMidnight() {
    var z = viewerTz(); if (!z) return "";
    var a = fmt(MID, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, z), b = fmt(MID, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, LIS);
    return a === b ? "" : fmt(MID, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, z);
  }
  function zoneName() { var z = viewerTz(); return z ? z.split("/").pop().replace(/_/g, " ") : "your area"; }
  var policy = {
    short: function () { var l = localAtMidnight(); return "Midnight in Lisbon (00:00 GMT)" + (l ? " · " + l + " for you" : " · the same moment on your clock"); },
    long: function () {
      var l = localAtMidnight();
      return "SnakeList counts down to midnight in Lisbon, Portugal (00:00 GMT on 1 January 2027), SnakeList’s home time zone, so everyone celebrates the same moment. " +
        (l ? "Where you are (" + zoneName() + " time) that is " + l + "." : "That is midnight on your clock too.") + " The countdown, the Lounge’s clock and the midnight celebration all follow this one rule.";
    },
    clock: lisbonTime, local: localAtMidnight
  };
  EV.nyPolicy = policy;

  /* ---------------- small line icons (24 x 24) ---------------- */
  var IC = {
    telescope: '<path d="M4 15.5 15.8 9.2l1.9 3.5L5.9 19z"/><path d="m15.8 9.2 2.6-1.4 1.9 3.5-2.6 1.4"/><path d="m11 16 2.4 5M11 16l-2.6 5M10.6 15.4l.8 1.4"/>',
    cabinet: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M5 9.5h14M5 15h14"/><circle cx="12" cy="6.4" r="1.4"/><path d="M9.5 13.2h5"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.6 13.3-1.6 7.2 5-2.6 5 2.6-1.6-7.2"/>',
    book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5C14.5 4 17.5 4 20 5.5v14c-2.5-1.5-5.5-1.5-8 0"/>',
    window: '<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M12 4v17M6 13h12"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 16.8h.01"/>',
    gem: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M12 20 8 9l4-5 4 5z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zm0 0c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S12 8 12 8zm0 0c2-4 6-4 6-1.5S12 8 12 8z"/>',
    tree: '<path d="M12 3 6.5 10h3L5.5 16h13l-4-6h3z"/><path d="M12 16v5"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
  };
  function ic(n, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 16) + '" height="' + (s || 16) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || IC.star) + "</svg>"; }
  EV.nyIcon = ic;

  /* ---------------- NY-rows: the New Year medals (original art, one per achievement: config.js badge) ----------------
     EV.nyBadge(badge, { earned, size, cls }) -> an SVG medal. A rosette ring in the achievement's metal (common:
     silver, uncommon: champagne gold, rare: gold with emerald, epic: gold with a star), a midnight-navy centre with
     the emblem in gold, and ribbon tails. Not earned: the same medal, quietly greyed (never hidden). Pure SVG, no files. */
  var BADGE_N = 0;
  var EMB = {
    // a burst of rays behind the year
    pioneer: '<g stroke="url(#G)" stroke-width="1.6" stroke-linecap="round">' + (function () { var s = ""; for (var i = 0; i < 16; i++) { var a = i / 16 * Math.PI * 2, r0 = i % 2 ? 15 : 12, r1 = i % 2 ? 23 : 27; s += '<path d="M' + (50 + Math.sin(a) * r0).toFixed(1) + " " + (50 - Math.cos(a) * r0).toFixed(1) + "L" + (50 + Math.sin(a) * r1).toFixed(1) + " " + (50 - Math.cos(a) * r1).toFixed(1) + '"/>'; } return s; })() + '</g>' +
      '<circle cx="50" cy="50" r="11.5" fill="#0E1B45" stroke="url(#G)" stroke-width="1.4"/><text x="50" y="54" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="10.5" fill="url(#G)">2027</text>',
    // the domed observatory under three stars
    observatory: '<path d="M33 66V52h34v14z" fill="url(#G)"/><path d="M31 52a19 19 0 0 1 38 0z" fill="url(#G)"/><path d="M48 33.4h4V52h-4z" fill="#0E1B45"/><path d="M51 43l12-12" stroke="url(#G)" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M45 66v-7a5 5 0 0 1 10 0v7z" fill="#0E1B45"/><path d="M28 66h44" stroke="url(#G)" stroke-width="2"/>' +
      '<g fill="#FBF3DC"><path d="M30 31l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><path d="M71 39l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><path d="M64 24l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z"/></g>',
    // a magnifying glass over a snake's eye (a round pupil-less glint and a slit pupil)
    spotter: '<circle cx="46" cy="46" r="15" fill="#13245A" stroke="url(#G)" stroke-width="3.4"/><path d="M57 57l11 11" stroke="url(#G)" stroke-width="5.4" stroke-linecap="round"/>' +
      '<ellipse cx="46" cy="46" rx="10" ry="7" fill="#E9C77E"/><ellipse cx="46" cy="46" rx="1.8" ry="6.4" fill="#0B1533"/><circle cx="42.6" cy="43.6" r="1.4" fill="#fff"/><path d="M36 41a14 14 0 0 1 8-6" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
    // a snake drawn in stars (a constellation)
    stars: '<path d="M27 60L35 50L44 55L52 44L61 48L69 37L74 30" stroke="#E9C77E" stroke-opacity=".7" stroke-width="1.1" fill="none"/>' +
      '<g fill="#FBF3DC">' + [[27, 60, 2], [35, 50, 2.4], [44, 55, 2], [52, 44, 2.6], [61, 48, 2], [69, 37, 2.4], [74, 30, 3.2]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join("") + '</g>' +
      '<g fill="url(#G)" opacity=".85"><circle cx="31" cy="34" r="1"/><circle cx="62" cy="64" r="1.1"/><circle cx="46" cy="30" r=".9"/><circle cx="70" cy="58" r=".8"/></g>',
    // the Gold-ringed Cat Snake: glossy black, narrow gold rings
    goldring: '<path d="M30 64C30 52 46 54 48 46S40 34 52 31 70 36 68 44" fill="none" stroke="#0A0A10" stroke-width="7.4" stroke-linecap="round"/>' +
      '<path d="M30 64C30 52 46 54 48 46S40 34 52 31 70 36 68 44" fill="none" stroke="url(#G)" stroke-width="7.4" stroke-dasharray="1.6 5.4"/>' +
      '<ellipse cx="68.5" cy="46" rx="4.6" ry="3.6" fill="#0A0A10"/><circle cx="70" cy="45" r="1.1" fill="#E9C77E"/>',
    // a little golden snake, coiled
    hunter: '<path d="M50 50m-3 0a3 3 0 1 1 6 0a8 8 0 1 1-16 0a13 13 0 1 1 26 0a18 18 0 0 1-12 17" fill="none" stroke="url(#G)" stroke-width="5" stroke-linecap="round"/>' +
      '<ellipse cx="61" cy="67.4" rx="5" ry="3.6" fill="url(#G)" transform="rotate(-20 61 67.4)"/><circle cx="62.6" cy="66.4" r="1" fill="#0B1533"/><path d="M66 69.6l3 1.2" stroke="#2F9E6E" stroke-width="1.1" stroke-linecap="round"/>',
    // the moon beside a clock at midnight
    midnight: '<path d="M44 26a19 19 0 1 0 22 26 15 15 0 0 1-22-26z" fill="url(#G)"/><circle cx="58" cy="48" r="11" fill="#13245A" stroke="#E4E9F2" stroke-width="2"/><path d="M58 48V39.6M58 48v-6" stroke="#E4E9F2" stroke-width="2" stroke-linecap="round"/><circle cx="58" cy="48" r="1.4" fill="#E4E9F2"/>',
    // a new leaf from a little egg
    fresh: '<ellipse cx="50" cy="60" rx="10" ry="8" fill="url(#G)"/><path d="M50 52V38" stroke="#3BC48A" stroke-width="2.4" stroke-linecap="round"/><path d="M50 42c-2-8-10-11-16-9 1 7 8 11 16 9z" fill="#3BC48A"/><path d="M50 39c3-7 10-9 15-6-2 6-8 9-15 6z" fill="#2F9E6E"/>' +
      '<g fill="#FBF3DC"><circle cx="34" cy="56" r="1"/><circle cx="66" cy="54" r="1.2"/></g>',
    // three gold stars and the year
    collector: '<g fill="url(#G)">' + [[34, 44, 7], [50, 36, 9], [66, 44, 7]].map(function (p) { var s = "", i; for (i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2, r = i % 2 ? p[2] * .42 : p[2]; s += (i ? "L" : "M") + (p[0] + Math.sin(a) * r).toFixed(1) + " " + (p[1] - Math.cos(a) * r).toFixed(1); } return '<path d="' + s + 'Z"/>'; }).join("") + '</g>' +
      '<text x="50" y="66" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="12" fill="url(#G)">2027</text>',
    // a crown with a serpent round its band
    crown: '<path d="M30 60l-3-24 12 10 11-15 11 15 12-10-3 24z" fill="url(#G)"/><path d="M30 60h40v6H30z" fill="url(#G)"/>' +
      '<path d="M28 63c6-5 10 5 16 0s10 5 16 0 10 5 14 0" fill="none" stroke="#2F9E6E" stroke-width="2.6" stroke-linecap="round"/><circle cx="74" cy="63" r="2" fill="#2F9E6E"/>' +
      '<g fill="#FBF3DC"><circle cx="27" cy="36" r="2"/><circle cx="50" cy="21" r="2.2"/><circle cx="73" cy="36" r="2"/></g><circle cx="50" cy="51" r="3" fill="#3BC48A"/>'
  };
  var METAL = {
    common: ["#FFFFFF", "#DCE2EA", "#8E9BAE"], uncommon: ["#FFF3D2", "#E2C98F", "#9C7B42"],
    rare: ["#FFF0C2", "#E6C886", "#8C6C38"], epic: ["#FFF6DA", "#F0CF7E", "#946A28"], legendary: ["#FFF6DA", "#F0CF7E", "#946A28"]
  };
  function nyBadge(badge, o) {
    o = o || {}; var id = "nyb" + (++BADGE_N), rar = o.rar || "uncommon", m = METAL[rar] || METAL.uncommon, s = o.size || 64;
    var a = (EV.cfg.achievements || []).filter(function (x) { return x.badge === badge; })[0]; if (a && !o.rar) { rar = a.rar; m = METAL[rar] || m; }
    var rib = rar === "common" ? ["#1B2A5E", "#2A3F7E"] : rar === "rare" || rar === "epic" ? ["#16694A", "#1F8A5E"] : ["#14224A", "#203472"];
    var ros = ""; for (var i = 0; i < 48; i++) { var an = i / 48 * Math.PI * 2, r = i % 2 ? 43 : 46; ros += (i ? "L" : "M") + (50 + Math.sin(an) * r).toFixed(1) + " " + (50 - Math.cos(an) * r).toFixed(1); }
    var emb = (EMB[badge] || EMB.pioneer).replace(/url\(#G\)/g, "url(#" + id + "g)");
    var gems = rar === "rare" || rar === "epic" ? '<g fill="#2F9E6E" stroke="' + m[2] + '" stroke-width=".6">' + [0, 90, 180, 270].map(function (d) { var an = d * Math.PI / 180; return '<circle cx="' + (50 + Math.sin(an) * 39.5).toFixed(1) + '" cy="' + (50 - Math.cos(an) * 39.5).toFixed(1) + '" r="2.4"/>'; }).join("") + "</g>" : "";
    var star = rar === "epic" || rar === "legendary" ? '<path d="M50 -1l2.6 6.4 6.6.6-5 4.4 1.6 6.6L50 13.6 44.2 17l1.6-6.6-5-4.4 6.6-.6z" fill="url(#' + id + 'g)" stroke="' + m[2] + '" stroke-width=".6"/>' : "";
    return '<svg class="ny-badge' + (o.earned ? " is-earned" : " is-not") + (o.cls ? " " + o.cls : "") + '" viewBox="0 -4 100 122" width="' + s + '" height="' + Math.round(s * 1.22) + '" role="img" aria-label="' + esc(o.label || (a ? a.reward || a.name : badge)) + '">' +
      '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="' + m[0] + '"/><stop offset=".5" stop-color="' + m[1] + '"/><stop offset="1" stop-color="' + m[2] + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'n" cx=".42" cy=".36" r=".7"><stop offset="0" stop-color="#22357A"/><stop offset="1" stop-color="#0B1533"/></radialGradient></defs>' +
      '<g class="ny-badge-art">' +
      '<path d="M34 80L26 114 36 107 42 116 48 84z" fill="' + rib[0] + '"/><path d="M66 80L74 114 64 107 58 116 52 84z" fill="' + rib[1] + '"/>' +
      '<path d="M34 80L26 114 36 107 42 116 48 84z" fill="none" stroke="' + m[1] + '" stroke-width=".9" opacity=".8"/><path d="M66 80L74 114 64 107 58 116 52 84z" fill="none" stroke="' + m[1] + '" stroke-width=".9" opacity=".8"/>' +
      '<path d="' + ros + 'Z" fill="url(#' + id + 'g)"/><circle cx="50" cy="50" r="40.5" fill="none" stroke="' + m[2] + '" stroke-width="1"/>' +
      '<circle cx="50" cy="50" r="36" fill="url(#' + id + 'n)"/><circle cx="50" cy="50" r="33" fill="none" stroke="url(#' + id + 'g)" stroke-width=".8" opacity=".7"/>' +
      gems + emb + star +
      '<path d="M22 34a32 32 0 0 1 20-17" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></svg>';
  }
  EV.nyBadge = nyBadge;
  EV.nyBadges = Object.keys(EMB);

  /* ---------------- SnakeList's little snake in its New Year hat (window.SL_MARK) ---------------- */
  // (H16: words = true draws the hat's HAPPY NEW YEAR! lettering - only where the snake is big enough to read it;
  //  the header and other small logos wear the simplified hat: stripes and a star)
  function hatSnake(cls, words) {
    if (window.SL_MARK && SL_MARK.svg) return SL_MARK.svg({ hat: "newyear", words: !!words, cls: "sl-ny-snake " + (cls || "") });
    return '<svg class="sl-ny-snake ' + (cls || "") + '" viewBox="-23.5 2 156 145.5" aria-hidden="true"><use href="#mark-snake"></use></svg>';
  }
  EV.art.partySnake = function () { return hatSnake(); };
  // the banner snake (the New Year card): the same snake wearing a BIG party hat whose HAPPY NEW YEAR! can be read -
  // a champagne cone with navy lettering in three tiers, emerald and silver bands, a silver brim and a gold star
  function bannerSnake(cls) {
    var hat = '<g transform="translate(79 23) rotate(-9)">' +
      '<path d="M-31 0L0-76 0 0Z" fill="#F3E2B3"/><path d="M0-76L31 0 0 0Z" fill="#D9BC7E"/>' +
      '<path d="M-31 0L0-76 31 0" fill="none" stroke="#8C6C38" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M-12.2-48.6H12.2L10.9-45.4H-10.9ZM-5.2-62.4H5.2L4-59.4H-4Z" fill="#1F7A55"/>' +
      '<g font-family="SL Outfit,Inter,Arial,sans-serif" font-weight="800" text-anchor="middle" fill="#14224A">' +
      '<text y="-35.4" font-size="10.4" textLength="25" lengthAdjust="spacingAndGlyphs">HAPPY</text>' +
      '<text y="-20.6" font-size="12.4" textLength="27" lengthAdjust="spacingAndGlyphs">NEW</text>' +
      '<text y="-4.6" font-size="14.6" textLength="42" lengthAdjust="spacingAndGlyphs">YEAR!</text></g>' +
      '<path d="M-33 .8Q0 10 33 .8Q0-4.6-33 .8Z" fill="#DCE2EA" stroke="#8E9BAE" stroke-width=".8"/><path d="M-27 .4Q0 6 27 .4" fill="none" stroke="#FFFFFF" stroke-width="1.3" opacity=".85"/>' +
      '<g transform="translate(0 -78)"><path d="M0-9L2.1-2.1 9 0 2.1 2.1 0 9-2.1 2.1-9 0-2.1-2.1Z" fill="#F3E2B3" stroke="#8C6C38" stroke-width=".7"/><circle r="2.8" fill="#FFFFFF"/></g></g>';
    return '<svg class="sl-ny-snake sl-ny-banner ' + (cls || "") + '" viewBox="-24 -64 160 212" style="overflow:visible;--sl-ph-o:0;--xm-hat-o:0" aria-hidden="true"><use href="#mark-snake"></use>' + hat + "</svg>";
  }

  /* ---------------- fireworks, drawn on one small canvas ----------------
     Restrained: champagne, gold, silver, white and a little emerald; one rocket at a time, slow glitter, short trails.
     opt.area(W, H) -> [x0, x1, yTop, yBottom] keeps the bursts in a region (the window's sky), opt.from(W, H) -> the
     y the rockets rise from (behind the skyline) and opt.reach caps a burst's size so it fades before the frame.
     Light: at most ~500 sparks, paused while the tab is hidden or the host is off screen; reduce motion -> a few
     bursts drawn once, standing still. opt.onBurst() is called for each burst (the optional sound). */
  var COLS = ["#F3E2B3", "#E2C98F", "#C9A866", "#E6EBF2", "#FBF8F1", "#8FD3B0"];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function fireworks(host, opt) {
    opt = opt || {};
    var c = D.createElement("canvas"); c.className = "sl-ny-fw" + (opt.cls ? " " + opt.cls : ""); c.setAttribute("aria-hidden", "true");
    if (opt.before && opt.before.parentNode === host) host.insertBefore(c, opt.before); else host.appendChild(c);
    var g = c.getContext && c.getContext("2d"); if (!g) return { stop: function () {}, burst: function () {}, pause: function () {} };
    var W = 0, Hh = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5), parts = [], rockets = [], raf = 0, last = 0, next = 0, alive = true, paused = false, seen = true, rate = opt.rate || 2600;
    function area() { return opt.area ? opt.area(W, Hh) : [W * .15, W * .85, Hh * .14, Hh * .48]; }
    function size() { var r = host.getBoundingClientRect(); W = Math.max(1, r.width); Hh = Math.max(1, r.height); c.width = Math.round(W * dpr); c.height = Math.round(Hh * dpr); }
    function burst(x, y, big) {
      var a0 = area(), reach = opt.reach ? opt.reach(W, Hh) : Math.min(a0[1] - a0[0], Hh) * .22;
      var n = big ? 54 : 38, col = pick(COLS), col2 = pick(COLS), ring = Math.random() < .3;
      for (var i = 0; i < n && parts.length < 500; i++) {
        var a = i / n * Math.PI * 2 + Math.random() * .08, v = reach * 1.35 * (ring ? .95 + Math.random() * .08 : .45 + Math.random() * .55);
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.3 + Math.random() * .8, c: i % 3 ? col : col2, gl: Math.random() < .3 });
      }
      if (opt.onBurst) try { opt.onBurst(); } catch (e) {}
    }
    function launch(big) {
      var a = area(), y0 = opt.from ? opt.from(W, Hh) : Math.min(Hh + 4, a[3] + 60);
      rockets.push({ x: a[0] + Math.random() * (a[1] - a[0]), y: y0, ty: a[2] + Math.random() * (a[3] - a[2]), v: Math.max(120, (y0 - a[2]) * 1.25), big: big });
    }
    function still() {
      size(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      var a = area(), r = opt.reach ? opt.reach(W, Hh) : 22;
      [[.22, .55], [.55, .25], [.8, .6]].forEach(function (p, k) { var x = a[0] + (a[1] - a[0]) * p[0], y = a[2] + (a[3] - a[2]) * p[1];
        for (var i = 0; i < 24; i++) { var an = i / 24 * Math.PI * 2; g.strokeStyle = COLS[(k * 2 + i) % COLS.length]; g.globalAlpha = .55; g.lineWidth = 1.3;
          g.beginPath(); g.moveTo(x + Math.cos(an) * r * .25, y + Math.sin(an) * r * .25); g.lineTo(x + Math.cos(an) * r * .8, y + Math.sin(an) * r * .8); g.stroke(); } });
      g.globalAlpha = 1;
    }
    function frame(t) {
      raf = 0; if (!alive) return;
      var dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
      if (t > next) { launch(!!opt.big); next = t + rate * (.65 + Math.random() * .7); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh); g.lineCap = "round";
      for (var i = rockets.length - 1; i >= 0; i--) { var r = rockets[i]; r.y -= r.v * dt; g.globalAlpha = .7; g.strokeStyle = "#F3E2B3"; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 10); g.stroke(); if (r.y <= r.ty) { burst(r.x, r.y, r.big); rockets.splice(i, 1); } }
      for (i = parts.length - 1; i >= 0; i--) { var p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.vx *= .975; p.vy = p.vy * .975 + 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        var al = Math.max(0, 1 - p.life / p.max); al = Math.pow(al, 1.4); if (p.gl && p.life > p.max * .5) al *= .45 + .55 * Math.abs(Math.sin(t / 70 + i));
        g.globalAlpha = al; g.strokeStyle = p.c; g.lineWidth = opt.lw || 1.8; g.beginPath(); g.moveTo(p.x - p.vx * .05, p.y - p.vy * .05); g.lineTo(p.x, p.y); g.stroke(); }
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
      burst: function () { if (!EV.reducedMotion()) { launch(true); } },
      redraw: function () { if (EV.reducedMotion()) still(); }
    };
  }
  EV.nyFireworks = fireworks;

  /* ---------------- optional sound: soft, synthesized (no files), off until switched on ---------------- */
  var AC = null;
  function soundOn() { return EV.ls.get(SND, 0) === 1; }
  function audio() {
    try { if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); } if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; }
  }
  var sound = {
    on: soundOn,
    set: function (v) { EV.ls.set(SND, v ? 1 : 0); if (v) audio(); },
    // a soft bell chord for the new year
    chime: function () {
      if (!soundOn()) return; var a = audio(); if (!a) return; var t = a.currentTime + .02;
      [392, 523.25, 659.25, 783.99].forEach(function (f, i) {
        var o = a.createOscillator(), g = a.createGain(), t0 = t + i * .09; o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.045, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + 2.8);
        o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + 2.9);
      });
    },
    // a distant, muffled pop
    pop: function () {
      if (!soundOn()) return; var a = audio(); if (!a || a.state !== "running") return;
      var n = Math.floor(a.sampleRate * .5), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = "lowpass"; f.frequency.value = 520 + Math.random() * 300; g.gain.value = .07;
      s.connect(f); f.connect(g); g.connect(a.destination); s.start(a.currentTime + .25 + Math.random() * .2);
    }
  };
  EV.nySound = sound;

  /* ---------------- the rewards: the New Year achievements and what they give ---------------- */
  function nyItems() {
    var all = EV.seasonal && EV.seasonal.items ? EV.seasonal.items() : [];
    return all.filter(function (x) { return x.event === E.id; });
  }
  EV.nyItems = nyItems;
  function live() { return !!(EV.seasonal && EV.seasonal.nyLive && EV.seasonal.nyLive()); }
  // one sentence that says whether things done now count (the preview never awards anything before the event)
  function countsLine() {
    var t = EV.time.now();
    if (live()) return "The New Year event is open: what you do now counts towards your New Year achievements.";
    if (t != null && t >= EV.ms(E.end)) return "The New Year event has ended: nothing more can be earned.";
    return "Preview: you can try everything, but nothing counts or is awarded until the event opens on 31 December 2026" + (t == null ? " (and SnakeList has checked the time)" : "") + ".";
  }
  EV.nyCounts = countsLine;
  // the little status tag on the card, the Lounge and the panels: "Preview" until things really count, then "Live"
  function tagHtml() { return live() ? '<span class="ny-tag is-live">Live</span>' : '<span class="ny-tag">Preview</span>'; }
  EV.nyTag = tagHtml;
  var STATUS = { earned: "Earned", progress: "In progress", locked: "Not yet", coming: "From 31 Dec", gone: "Ended" };
  function rwCard(x) {
    var n = Math.min(x.have, x.goal), pct = Math.round(100 * n / x.goal);
    return '<li class="ny-rc is-' + x.status + " r-" + esc(x.rar) + '"><div class="ny-rc-top"><span class="ny-medal">' + ic(x.ic, 20) + "</span><div><h3>" + esc(x.name) + '</h3><span class="ny-rc-st">' + esc(STATUS[x.status] || "") + "</span></div></div>" +
      '<dl><dt>What to do</dt><dd>' + esc(x.note) + "</dd><dt>When</dt><dd>" + esc(x.dates.replace(/^(Can|Could) be earned /, "")) + "</dd>" +
      "<dt>Progress</dt><dd><span class=\"ny-bar\" role=\"progressbar\" aria-label=\"" + esc(x.name) + '" aria-valuemin="0" aria-valuemax="' + x.goal + '" aria-valuenow="' + n + '"><i style="width:' + pct + '%"></i></span><span class="ny-n">' + (x.status === "earned" ? "Done" : n + " of " + x.goal) + "</span></dd>" +
      "<dt>Award</dt><dd>" + esc(x.reward ? x.reward.text : "A badge") + "</dd></dl></li>";
  }
  function openRewards() {
    var it = nyItems(), got = it.filter(function (x) { return x.status === "earned"; }).length;
    var d = EV.panel("ny-rw", "New Year 2026&ndash;2027 rewards",
      '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(countsLine()) + "</p>" +
      '<p class="ny-sub">' + got + " of " + it.length + " earned &middot; free for everyone &middot; also in Achievements &rsaquo; New Year 2026&ndash;2027</p>" +
      '<ul class="ny-rgrid">' + it.map(rwCard).join("") + "</ul>", { cls: "sl-ev-t-newyear ny-dlg ny-dlg-wide" });
    return d;
  }

  /* ---------------- the heading above the logo ---------------- */
  var TOP = null;
  function topBanner(ph) {
    var h1 = D.querySelector(".sl-header .sl-title"); if (!h1) return;
    var yr = ph === "midnight" || ph === "after" ? "2027" : "2026&ndash;2027";
    if (!TOP) { TOP = D.createElement("div"); TOP.className = "sl-ny-top"; }
    var html = '<span class="sl-ny-rule" aria-hidden="true"></span><p class="sl-ny-h"><span class="w">Happy New Year</span> <span class="y">' + yr + '</span></p><span class="sl-ny-rule r" aria-hidden="true"></span>';
    if (TOP._h !== html) { TOP._h = html; TOP.innerHTML = html; }
    if (TOP.nextElementSibling !== h1) h1.parentNode.insertBefore(TOP, h1);
  }

  /* ---------------- the New Year card above the tabs (compact) ---------------- */
  var CARD = null, lastKey = "", rwAt = 0, lastRw = "";
  function xmasRow(t) {
    var xm = EV.event("xmas2026"); if (!xm || (EV.xmasOn && !EV.xmasOn())) return "";
    var s = EV.advent && EV.advent.stats ? EV.advent.stats() : null, n = s ? s.covered : 0;
    var open = t < EV.evMs(xm, "end");
    var kept = n ? "Your Christmas rewards stay yours: " + n + " Advent door" + (n === 1 ? "" : "s") + " and everything in your collection." : "Your Christmas rewards and collection stay yours for good.";
    return '<div class="ny-xm"><span class="ny-xm-ic">' + ic("tree", 16) + '</span><p><b>Christmas 2026</b> <span>' + esc(open ? "The Advent calendar and the Christmas Cabin are still open. " + kept : kept) + "</span></p>" +
      '<div class="ny-xm-acts">' + (open && EV.openCountdown ? '<button type="button" class="ny-link" data-ny="advent">Advent calendar</button>' : "") +
      (EV.advent && EV.advent.openInventory ? '<button type="button" class="ny-link" data-ny="keep">My Christmas rewards</button>' : "") + "</div></div>";
  }
  function rwSummary() {
    var it = nyItems(), got = it.filter(function (x) { return x.status === "earned"; }).length;
    return it.length ? got + " of " + it.length + " earned" : "";
  }
  var HEAD = { before: "Countdown to 2027", final: "Countdown to 2027", midnight: "It’s 2027 in Lisbon", after: "Welcome to 2027" };
  function cardHtml(t, ph) {
    var left = Math.max(0, MID - t), counting = ph === "before" || ph === "final";
    return '<div class="ny-c">' +
      '<div class="ny-c-mark" aria-hidden="true">' + bannerSnake("ny-c-snake") + "</div>" +
      '<div class="ny-c-txt"><p class="ny-c-k">' + tagHtml() + "<span>New Year 2026&ndash;2027</span></p>" +
      '<h2 class="ny-c-h">' + esc(HEAD[ph]) + "</h2>" +
      '<p class="ny-c-tz">' + esc(counting ? policy.short() : ph === "midnight" ? "Midnight has struck in Lisbon (00:00 GMT, 1 January 2027)." : "Thank you for exploring snakes with SnakeList in 2026.") +
      ' <button type="button" class="ny-why" data-ny="tz">' + (counting ? "Why Lisbon?" : "Time zone") + "</button></p></div>" +
      (counting ? '<div class="ny-c-clock">' + EV.clock.html(left, "sl-ev-mini ny-clock") + '<span class="sl-ev-sr" data-sr aria-live="polite" aria-atomic="true">' + esc("Time until midnight in Lisbon: " + EV.clock.spokenMin(left)) + "</span></div>"
        : '<div class="ny-c-yr" aria-hidden="true">2027</div>') +
      '<div class="ny-c-acts"><button type="button" class="ny-btn ny-primary" data-ny="lounge">' + ic("moon", 16) + "<span>Midnight Observatory</span></button>" +
      '<button type="button" class="ny-btn" data-ny="rewards">' + ic("award", 16) + '<span>Rewards <small data-rws>' + esc(rwSummary()) + "</small></span></button>" +
      (counting ? "" : '<button type="button" class="ny-btn" data-ny="review">' + ic("book", 16) + "<span>Your 2026</span></button>") +
      '<button type="button" class="ny-btn ny-quiet" data-ny="play">' + ic("spark", 16) + "<span>" + (counting ? "New Year preview" : "Replay the midnight moment") + "</span></button></div></div>" +
      xmasRow(t);
  }
  function card(t, ph) {
    var tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!CARD) {
      CARD = D.createElement("section"); CARD.className = "sl-ny-card sl-ev-t-newyear"; CARD.setAttribute("aria-label", "New Year 2026 to 2027");
      CARD.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ny]"); if (!b) return;
        var w = b.getAttribute("data-ny");
        if (w === "play") studio("countdown");   // newyear2-p18: the New Year preview (was the old celebration window)
        else if (w === "keep" && EV.advent && EV.advent.openInventory) EV.advent.openInventory();
        else if (w === "advent" && EV.openCountdown) EV.openCountdown();
        else if (w === "lounge") openLounge();
        else if (w === "rewards") openRewards();
        else if (w === "review") openReview();
        else if (w === "tz") openInfo();
      });
    }
    // (home-p23: other homepage panels - the quiz, a festival - may stand between it and the tabs, in the order chosen in Settings)
    var nx = CARD.nextElementSibling; while (nx && nx !== tabs && nx.matches("#sl-quizp, #sl-fest-banner")) nx = nx.nextElementSibling;
    if (!CARD.isConnected || CARD.parentNode !== tabs.parentNode || nx !== tabs) tabs.parentNode.insertBefore(CARD, tabs);
    var left = Math.max(0, MID - t), counting = ph === "before" || ph === "final";
    var key = ph + "|" + (counting ? "" : "x") + "|" + live() + "|" + viewerTz() + "|" + xmasRow(t).length;
    if (key !== lastKey) { lastKey = key; CARD.innerHTML = cardHtml(t, ph); CARD.setAttribute("data-phase", ph); }
    else if (counting) {
      EV.clock.set(CARD, left);
      // the screen-reader line changes once a minute, never every second
      var sr = CARD.querySelector("[data-sr]"), tx = "Time until midnight in Lisbon: " + EV.clock.spokenMin(left); if (sr && sr.textContent !== tx) sr.textContent = tx;
    }
    if (Date.now() - rwAt > 2000) { rwAt = Date.now(); var rw = rwSummary(), el = CARD.querySelector("[data-rws]"); if (el && rw !== lastRw) { lastRw = rw; el.textContent = rw; } }
    CARD.classList.toggle("ny-soon", left > 0 && left <= 60000);
  }

  /* ---------------- the midnight band: header, card and tabs on one surface ---------------- */
  var bandAt = 0;
  function band() {
    var body = D.querySelector(".sl-body"), tabs = D.querySelector(".tabs"); if (!body || !tabs) return;
    var n = Date.now(); if (n - bandAt < 300) return; bandAt = n;
    // (with the Lounge open, the band runs on behind it: the room is part of the evening, not a dark box on a pale page)
    var lo = D.getElementById("sl-lounge"), end = lo && !lo.hidden && !lo.classList.contains("nw-full") ? lo.getBoundingClientRect().bottom + 24 : tabs.getBoundingClientRect().bottom;
    var h = Math.max(0, Math.round(end - body.getBoundingClientRect().top));
    var v = h + "px"; if (body.style.getPropertyValue("--ny-band-h") !== v) body.style.setProperty("--ny-band-h", v);
  }

  /* ---------------- the final ten seconds: 10 ... 1, calm, in the middle of the screen ----------------
     Never takes clicks or focus (pointer-events none, aria-hidden: the card's screen-reader line says the time). */
  var TEN = null, tenN = -1;
  function finalTen(left) {
    var n = Math.ceil(left / 1000), show = left > 0 && n <= 10 && !CEL && !D.hidden;
    if (!show) { if (TEN) { TEN.remove(); TEN = null; tenN = -1; } return; }
    if (!TEN) { TEN = D.createElement("div"); TEN.className = "sl-ny-ten sl-ev-t-newyear"; TEN.setAttribute("aria-hidden", "true"); TEN.innerHTML = '<span class="sl-ny-ten-k">Midnight in Lisbon</span><b></b><span class="sl-ny-ten-y">2027</span>'; D.body.appendChild(TEN); }
    if (n !== tenN) { tenN = n; var b = TEN.querySelector("b"); b.textContent = n; b.classList.remove("tick"); void b.offsetWidth; b.classList.add("tick"); TEN.classList.toggle("last", n <= 3); }
  }

  /* ---------------- midnight: a short celebration in an observatory window ---------------- */
  var CEL = null, celebrated = false;
  function seen() { return !!EV.ls.get(SEEN, 0); }
  function skyline(w) {
    // a quiet city across the river at night: low buildings with a few lit windows, a bridge, reflections in the water
    var s = 11, x = -10, r = "", lw = "", rf = "";
    function rn() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    while (x < w + 10) { var bw = 9 + rn() * 16, bh = 10 + rn() * 30, y = 196 - bh; r += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (bh + 2).toFixed(1) + '"/>';
      for (var k = 0; k < 3; k++) if (rn() < .55) { var lx = x + 2 + rn() * (bw - 4); lw += '<rect x="' + lx.toFixed(1) + '" y="' + (y + 3 + rn() * (bh - 7)).toFixed(1) + '" width="1.4" height="1.8"/>'; if (rn() < .5) rf += '<rect x="' + lx.toFixed(1) + '" y="' + (201 + rn() * 14).toFixed(1) + '" width="1.2" height="' + (3 + rn() * 8).toFixed(1) + '"/>'; }
      x += bw + 1; }
    var hang = ""; for (var i = 0; i <= 16; i++) { var bx = 120 + i * 10, t = i / 16; hang += "M" + bx + " " + (150 + 4 * 30 * t * (1 - t)).toFixed(1) + "V182"; }
    return '<defs><linearGradient id="nyc-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16285A"/><stop offset="1" stop-color="#050B1E"/></linearGradient></defs>' +
      '<rect y="196" width="' + w + '" height="44" fill="url(#nyc-river)"/><g fill="#081127">' + r + '</g><g fill="#E9D3A0" opacity=".75">' + lw + '</g><g fill="#E9D3A0" opacity=".25">' + rf + "</g>" +
      '<g stroke="#060C20" fill="none"><path d="M60 182H340" stroke-width="3"/><path d="M120 150Q200 218 280 150M120 150Q95 172 70 182M280 150Q305 172 330 182" stroke-width="1.2"/><path d="' + hang + '" stroke-width=".5"/></g>' +
      '<g fill="#060C20"><rect x="117" y="146" width="6" height="40"/><rect x="277" y="146" width="6" height="40"/></g><g fill="#F0C46E" opacity=".8"><circle cx="120" cy="144" r="1"/><circle cx="280" cy="144" r="1"/></g>';
  }
  function celebrate(manual) {
    if (CEL) return;
    var t = now(), ph = phase(t), isLive = !manual;
    if (isLive) {
      // the live one: once per browser, and only noted / awarded with the trusted time inside the event
      if (celebrated || seen()) return;
      celebrated = true; EV.ls.set(SEEN, 1);
      if (EV.seasonal && EV.seasonal.noteNY) EV.seasonal.noteNY("lounge");
    }
    finalTen(0);
    var kind = isLive ? "" : (t < MID ? "Preview" : "Replay");
    var loc = policy.local();
    var ov = CEL = D.createElement("div"); ov.className = "sl-ny-cel sl-ev-t-newyear" + (kind ? " is-manual" : ""); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "sl-ny-cel-h");
    ov.innerHTML = '<div class="sl-ny-cel-in">' +
      (kind ? '<p class="ny-cel-tag">' + kind + " &middot; nothing is recorded or awarded</p>" : "") +
      '<div class="ny-win"><svg class="ny-win-sky" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="nyc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050B1E"/><stop offset=".7" stop-color="#0E1A3C"/><stop offset="1" stop-color="#1B2C55"/></linearGradient></defs><rect width="400" height="240" fill="url(#nyc-sky)"/></svg>' +
      '<div class="ny-win-fw"></div>' +
      '<svg class="ny-win-city" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + skyline(400) + "</svg>" +
      '<svg class="ny-win-frame" viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true"><path d="M50 2V120M2 70H98" stroke="#C9A866" stroke-width="1.1" vector-effect="non-scaling-stroke" fill="none"/></svg>' +
      '<span class="ny-win-glass" aria-hidden="true"></span><div class="ny-win-3d" aria-hidden="true"></div></div>' +
      '<p class="sl-ny-cel-k">Midnight in Lisbon &middot; 1 January 2027' + (loc ? ' &middot; <span>' + esc(loc) + " for you</span>" : "") + "</p>" +
      '<div class="sl-ny-yr" aria-hidden="true"><span class="o">2026</span><span class="n">2027</span></div>' +
      '<h2 id="sl-ny-cel-h">HAPPY NEW YEAR 2027!</h2>' +
      "<p>Thank you for exploring snakes with SnakeList this year.</p>" +
      '<div class="ny-cel-acts"><button type="button" class="ny-btn ny-quiet" data-snd aria-pressed="' + soundOn() + '">' + ic(soundOn() ? "sound" : "mute", 16) + "<span>" + (soundOn() ? "Sound on" : "Sound off") + "</span></button>" +
      '<button type="button" class="ny-btn ny-primary" data-x>' + (EV.lounge && D.getElementById("sl-lounge") && !D.getElementById("sl-lounge").hidden ? "Back to the Observatory" : "Skip") + "</button></div></div>";
    D.body.appendChild(ov);
    var win = ov.querySelector(".ny-win-fw");
    var fw = fireworks(win, { rate: 900, big: true, onBurst: sound.pop,
      area: function (w, h) { return [w * .24, w * .76, h * .2, h * .44]; }, from: function (w, h) { return h * .82; }, reach: function (w, h) { return Math.min(w * .19, h * .17); } });
    setTimeout(sound.chime, EV.reducedMotion() ? 0 : 600);
    // H16: on a device with WebGL the window becomes the Midnight Observatory itself (the 3D room, already fetched a
    // minute or two before midnight): the neon year turns from 2026 to 2027, confetti, fireworks over the river and
    // "2027" written in the sky. The flat window plays until the room is ready (and stays where there is no 3D).
    var w3 = ov.querySelector(".ny-win-3d"), staged = false;
    if (EV.lounge && EV.lounge.stage && EV.lounge.can3d && EV.lounge.can3d()) {
      ov.classList.add("is-3d");
      EV.lounge.stage(w3).then(function (ok) {
        if (!ok || !ov.isConnected || ov.classList.contains("out")) { if (ok) EV.lounge.unstage(); ov.classList.remove("is-3d"); return; }
        staged = true; fw.stop(); ov.classList.add("is-3d-on");
      });
    }
    var tmr = setTimeout(close, EV.reducedMotion() ? 12000 : 16000), prev = D.activeElement, sy = window.scrollY;
    function close() {
      if (!ov.isConnected || ov.classList.contains("out")) return;
      clearTimeout(tmr); fw.stop(); D.removeEventListener("keydown", key, true);
      if (staged && EV.lounge) { staged = false; EV.lounge.unstage(); }
      CEL = null;
      if (EV.reducedMotion()) ov.remove(); else { ov.classList.add("out"); setTimeout(function () { ov.remove(); }, 260); }   // (no fade with reduce motion)
      try { if (prev && prev.focus && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) {}
      if (Math.abs(window.scrollY - sy) > 2) try { window.scrollTo(0, sy); } catch (e) {}
      lastKey = ""; tick();
    }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      if (e.key === "Tab") {   // keep the focus inside the dialog
        var f = [].slice.call(ov.querySelectorAll("button")); if (!f.length) return;
        var i = f.indexOf(D.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    }
    ov.querySelector("[data-x]").addEventListener("click", close);
    ov.querySelector("[data-snd]").addEventListener("click", function (e) {
      var b = e.currentTarget, v = !soundOn(); sound.set(v); if (v) sound.chime();
      b.setAttribute("aria-pressed", String(v)); b.innerHTML = ic(v ? "sound" : "mute", 16) + "<span>" + (v ? "Sound on" : "Sound off") + "</span>";
    });
    D.addEventListener("keydown", key, true);
    try { ov.querySelector("[data-x]").focus({ preventScroll: true }); } catch (e) {}
    EV.emit && EV.emit("ny-celebrate", { manual: !!manual });
    return ov;
  }

  /* ---------------- panels: event info (time zone), year in review, the telescope quiz, the featured species ---------------- */
  function dlg(id, title, html, wide) { return EV.panel(id, title, html, { cls: "sl-ev-t-newyear ny-dlg" + (wide ? " ny-dlg-wide" : "") }); }
  function dateLong(x) { return fmt(EV.ms(x), { day: "numeric", month: "long", year: "numeric" }, LIS); }
  function openInfo() {
    var t = now(), lf = MID - t;
    return dlg("ny-info", "New Year 2026&ndash;2027",
      '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(countsLine()) + "</p>" +
      '<dl class="ny-dl"><dt>Midnight</dt><dd>00:00 on Friday 1 January 2027 in Lisbon (GMT)' + (policy.local() ? "<br><span>" + esc(policy.local()) + " in " + esc(zoneName()) + " time</span>" : "") + "</dd>" +
      "<dt>Now in Lisbon</dt><dd>" + esc(fmt(t, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, LIS)) + "</dd>" +
      "<dt>Time left</dt><dd>" + esc(lf > 0 ? EV.clock.spokenMin(lf) : "None: it is 2027. Happy New Year!") + "</dd>" +
      "<dt>Event dates</dt><dd>" + esc(dateLong(E.start)) + " &ndash; " + esc(dateLong(EV.ms(E.end) - 1)) + " (Lisbon time)</dd></dl>" +
      '<p class="ny-k">Why Lisbon?</p><p>' + esc(policy.long()) + "</p>" +
      '<p class="ny-k">What the New Year holds</p><ul class="ny-ul">' + (E.free || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      '<p class="ny-note">Free for everyone. Your Christmas rewards, Advent doors and collection stay yours for good.</p>');
  }

  // your year in review - only what this browser really has saved (nothing is made up)
  function reviewData() {
    var g = D.getElementById("grid"), cards = g ? g.querySelectorAll(".card") : [], r = { seen: 0, fam: {}, recs: 0, recs26: 0, days: {}, months: {}, photos: 0, places: {}, ach26: 0, top: null };
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i]; if (!c.classList.contains("done")) continue;
      r.seen++; var f = c.getAttribute("data-family") || ""; if (f) r.fam[f] = (r.fam[f] || 0) + 1;
      var nb = c.querySelector(".note-btn"), enc = []; try { enc = nb && window.SL_readEnc ? window.SL_readEnc(nb) || [] : []; } catch (e) { enc = []; }
      r.recs += enc.length;
      enc.forEach(function (x) { if (x && /^2026/.test(x.iso || "")) { r.recs26++; r.days[x.iso] = 1; var m = +String(x.iso).slice(5, 7); if (m) r.months[m] = (r.months[m] || 0) + 1; if (x.where) r.places[String(x.where).split(",").pop().trim()] = 1; } });
      var pb = c.querySelector(".photo-btn"); if (pb && pb.classList.contains("has-photo")) r.photos++;
    }
    var dates = EV.ls.get("sl-ach-dates", {}) || {}; Object.keys(dates).forEach(function (k) { if (/^2026/.test(dates[k] || "")) r.ach26++; });
    var se = EV.seasonal && EV.seasonal.earned ? EV.seasonal.earned() : {}; Object.keys(se).forEach(function (k) { if (/^2026/.test(se[k] || "")) r.ach26++; });
    var fk = Object.keys(r.fam).sort(function (a, b) { return r.fam[b] - r.fam[a]; }); r.families = fk.length; r.top = fk[0] || null;
    var mk = Object.keys(r.months).sort(function (a, b) { return r.months[b] - r.months[a]; }); r.month = mk[0] ? +mk[0] : 0;
    var a = EV.advent && EV.advent.stats ? EV.advent.stats() : null; r.doors = a ? a.covered : 0;
    r.nDays = Object.keys(r.days).length; r.nPlaces = Object.keys(r.places).filter(Boolean).length;
    return r;
  }
  EV.nyReview = reviewData;
  var MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function openReview() {
    var r = reviewData(), nf = function (n) { return Number(n).toLocaleString("en-GB"); };
    var empty = !r.seen && !r.recs && !r.ach26 && !r.doors && !r.photos;
    var tiles = [
      [r.seen, "species on your checklist", "all the snakes you have marked as seen (all time)"],
      [r.families, r.families === 1 ? "snake family" : "snake families", r.top && r.fam[r.top] > 1 ? "most: " + r.top + " (" + r.fam[r.top] + ")" : ""],
      [r.recs26, r.recs26 === 1 ? "sighting logged in 2026" : "sightings logged in 2026", r.nDays ? "on " + r.nDays + " different day" + (r.nDays === 1 ? "" : "s") : "sightings with a 2026 date"],
      [r.photos, r.photos === 1 ? "photo added" : "photos added", "your own snake photos"],
      [r.ach26, r.ach26 === 1 ? "achievement earned in 2026" : "achievements earned in 2026", ""],
      [r.doors, r.doors === 1 ? "Advent door covered" : "Advent doors covered", "Christmas 2026"]
    ].filter(function (x) { return x[0] > 0; });
    var html = '<p class="ny-sub">From what SnakeList has saved for you on this device' + (EV.user && EV.user() ? " and your account" : "") + ". Nothing here is estimated or made up.</p>";
    if (empty) html += '<div class="ny-empty">' + hatSnake("ny-empty-s") + "<p><b>Your SnakeList year starts here.</b> You haven’t marked any snakes as seen or logged a sighting on this device yet, so there is nothing to look back on &mdash; but 2027 is a fresh page. Mark the snakes you have seen in the Species Checklist and next year’s review will be all yours.</p>" +
      '<button type="button" class="ny-btn ny-primary" data-go="list">' + ic("arrow", 16) + "<span>Open the Species Checklist</span></button></div>";
    else {
      html += '<ul class="ny-tiles">' + tiles.map(function (x) { return "<li><b>" + nf(x[0]) + "</b><span>" + esc(x[1]) + "</span>" + (x[2] ? "<small>" + esc(x[2]) + "</small>" : "") + "</li>"; }).join("") + "</ul>";
      var notes = [];
      if (r.month) notes.push("Your busiest month for sightings was " + MONTHS[r.month] + ".");
      if (r.nPlaces > 1) notes.push("Your 2026 sightings were in " + r.nPlaces + " different places.");
      if (!r.recs26 && r.seen) notes.push("You have no sightings with a 2026 date yet: adding a date to a sighting (the note button on a species) puts it in next year’s review.");
      if (notes.length) html += '<p class="ny-note">' + esc(notes.join(" ")) + "</p>";
    }
    var d = dlg("ny-review", "Your 2026 on SnakeList", html, true);
    var go = d.querySelector("[data-go]"); if (go) go.addEventListener("click", function () { d.close(); if (EV.lounge) EV.lounge.close(); var t = D.getElementById("tab-guide"); if (t) t.click(); var gr = D.getElementById("grid"); if (gr) gr.scrollIntoView({ block: "start", behavior: EV.reducedMotion() ? "auto" : "smooth" }); });
    return d;
  }

  // the telescope quiz: five snakes of the night sky (simplified star patterns; facts checked)
  var SKY = [
    { id: "hydra", name: "Hydra", nick: "the Water Snake", stars: [[8, 40], [13, 33], [19, 36], [15, 44], [25, 50], [34, 53], [42, 50], [50, 57], [58, 61], [66, 58], [74, 64], [82, 62], [91, 68]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12]],
      fact: "Hydra is the largest of the 88 constellations: the Water Snake stretches more than 100 degrees across the sky, so it takes hours to rise completely." },
    { id: "serpens", name: "Serpens", nick: "the Serpent", stars: [[10, 66], [16, 55], [22, 46], [19, 36], [26, 29], [32, 34], [27, 41], [64, 44], [71, 52], [79, 57], [87, 52], [93, 42]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3], [7, 8], [8, 9], [9, 10], [10, 11]], faint: [[40, 30], [52, 20], [56, 48], [44, 70]],
      fact: "Serpens is the only constellation split into two separate parts: its head (Serpens Caput) and its tail (Serpens Cauda), with Ophiuchus holding it in the middle." },
    { id: "ophiuchus", name: "Ophiuchus", nick: "the Serpent Bearer", stars: [[50, 12], [38, 28], [33, 54], [40, 80], [60, 82], [67, 56], [62, 28]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]], faint: [[12, 46], [22, 42], [78, 50], [90, 44]],
      fact: "Ophiuchus, the Serpent Bearer, is a giant figure holding the snake Serpens in both hands. From Lisbon it is best seen on summer evenings." },
    { id: "draco", name: "Draco", nick: "the Dragon", stars: [[72, 18], [80, 14], [86, 21], [78, 27], [67, 37], [55, 39], [47, 49], [51, 61], [41, 71], [29, 69], [19, 75], [11, 69]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11]],
      fact: "Draco, the Dragon, winds between the Big Dipper and the Little Dipper. Its star Thuban was the North Star nearly 5,000 years ago, when the first Egyptian pyramids were built." },
    { id: "hydrus", name: "Hydrus", nick: "the Lesser Water Snake", stars: [[24, 22], [44, 34], [58, 42], [66, 60], [70, 78]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]], faint: [[18, 70], [30, 80]],
      fact: "Hydrus, the Lesser Water Snake, lies deep in the southern sky near the two Magellanic Clouds. It never rises above the horizon in Lisbon: you would need to travel far south to see it." }
  ];
  function eyepiece(q) {
    var st = q.stars.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.5"/>'; }).join("");
    var ln = q.lines.map(function (l) { var a = q.stars[l[0]], b = q.stars[l[1]]; return '<path d="M' + a[0] + " " + a[1] + "L" + b[0] + " " + b[1] + '"/>'; }).join("");
    var fn = (q.faint || []).map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r=".9"/>'; }).join("");
    var bg = ""; for (var i = 0; i < 40; i++) bg += '<circle cx="' + ((i * 37 + 13) % 100) + '" cy="' + ((i * 61 + 7) % 100) + '" r="' + (i % 5 ? .35 : .55) + '"/>';
    return '<svg class="ny-eye" viewBox="0 0 100 100" role="img" aria-label="Stars seen through the telescope: a simplified star pattern"><defs><radialGradient id="ny-eyeg" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#16285A"/><stop offset="1" stop-color="#050B1E"/></radialGradient><clipPath id="ny-eyec"><circle cx="50" cy="50" r="48"/></clipPath></defs>' +
      '<g clip-path="url(#ny-eyec)"><rect width="100" height="100" fill="url(#ny-eyeg)"/><g fill="#C9D1DC" opacity=".55">' + bg + '</g><g stroke="#E2C98F" stroke-width=".55" stroke-opacity=".6" fill="none">' + ln + '</g><g fill="#FBF8F1">' + st + '</g><g fill="#C9D1DC" opacity=".6">' + fn + "</g></g>" +
      '<circle cx="50" cy="50" r="48" fill="none" stroke="#B8965A" stroke-width="2.2"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="#E2C98F" stroke-opacity=".35" stroke-width=".6"/></svg>';
  }
  function shuffle(a, seed) { var s = seed; a = a.slice(); for (var i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; var j = Math.floor(s / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function openQuiz() {
    var order = shuffle(SKY, (Date.now() / 1000 | 0) % 997 + 1), k = 0, right = 0;
    var d = dlg("ny-quiz", "Telescope: snakes in the stars", "", true), body = d.querySelector(".sl-ev-body");
    function q() {
      var x = order[k], opts = shuffle(SKY.map(function (s) { return s.name; }), k * 31 + 7).filter(function (n) { return n !== x.name; }).slice(0, 3).concat([x.name]);
      opts = shuffle(opts, k * 13 + 5);
      body.innerHTML = '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(live() ? "This quiz counts towards Star Serpents." : countsLine()) + "</p>" +
        '<div class="ny-quiz"><div class="ny-quiz-eye">' + eyepiece(x) + '</div><div class="ny-quiz-q"><p class="ny-k">Star ' + (k + 1) + " of " + order.length + "</p><h3>Which snake of the night sky is this?</h3>" +
        '<div class="ny-opts" role="group" aria-label="Answers">' + opts.map(function (n) { return '<button type="button" class="ny-opt" data-a="' + esc(n) + '">' + esc(n) + "</button>"; }).join("") + "</div>" +
        '<div class="ny-fact" aria-live="polite"></div></div></div>';
      try { body.querySelector(".ny-opt").focus({ preventScroll: true }); } catch (e) {}
    }
    function end() {
      var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("quiz") : false;
      body.innerHTML = '<div class="ny-done">' + ic("telescope", 34) + "<h3>" + right + " of " + order.length + " named</h3><p>" +
        esc(right === order.length ? "A perfect night of stargazing." : "Every star pattern is in the sky tonight - try again any time.") + "</p>" +
        '<p class="ny-pv' + (counted ? " is-live" : "") + '">' + esc(counted ? "Quiz complete: this counts towards the Star Serpents achievement." : "Preview: this quiz was not recorded. From 31 December 2026 finishing it earns Star Serpents.") + "</p>" +
        '<div class="ny-row"><button type="button" class="ny-btn" data-again>' + ic("telescope", 16) + "<span>Look again</span></button><button type=\"button\" class=\"ny-btn ny-primary\" data-close>Done</button></div></div>";
      body.querySelector("[data-again]").addEventListener("click", function () { k = 0; right = 0; order = shuffle(SKY, (Date.now() / 1000 | 0) % 991 + 3); q(); });
      body.querySelector("[data-close]").addEventListener("click", function () { d.close(); });
      try { body.querySelector("[data-close]").focus({ preventScroll: true }); } catch (e) {}
    }
    body.addEventListener("click", function (e) {
      var b = e.target.closest(".ny-opt"); if (!b || b.disabled) return;
      var x = order[k], okA = b.getAttribute("data-a") === x.name; if (okA) right++;
      [].forEach.call(body.querySelectorAll(".ny-opt"), function (o) { o.disabled = true; if (o.getAttribute("data-a") === x.name) o.classList.add("is-right"); else if (o === b) o.classList.add("is-wrong"); });
      var f = body.querySelector(".ny-fact");
      f.innerHTML = "<p><b>" + (okA ? "Yes - " : "It is ") + esc(x.name) + ", " + esc(x.nick) + ".</b> " + esc(x.fact) + '</p><button type="button" class="ny-btn ny-primary" data-next>' + (k + 1 < order.length ? "Next star" : "See your result") + ic("arrow", 16) + "</button>";
      var n = f.querySelector("[data-next]"); n.addEventListener("click", function () { k++; if (k < order.length) q(); else end(); });
      try { n.focus({ preventScroll: true }); } catch (e2) {}
    });
    q();
    return d;
  }

  // the featured New Year species: the Gold-ringed Cat Snake (Boiga dendrophila) - glossy black with gold rings
  var SP = { id: "boiga-dendrophila", sci: "Boiga dendrophila" };
  function spPhoto() {
    var P = window.SL_PHOTOS, it = P && P.items && P.items[SP.id]; if (!it || typeof it[0] !== "number" || it[0] < 1) return "";
    var col = it[1] % P.cols, row = Math.floor(it[1] / P.cols), src = String(P.path || "species-photos/p%d.jpg").replace("%d", it[0]);
    return '<figure class="ny-sp-ph"><span style="background-image:url(\'' + esc(src) + "');background-size:" + (P.cols * 100) + "% " + (P.rows * 100) + "%;background-position:" + (P.cols > 1 ? col / (P.cols - 1) * 100 : 0) + "% " + (P.rows > 1 ? row / (P.rows - 1) * 100 : 0) + '%" role="img" aria-label="Photo of a Gold-ringed Cat Snake"></span>' +
      (it[2] ? "<figcaption>Photo: " + esc(it[2]) + "</figcaption>" : "") + "</figure>";
  }
  function openSpecies() {
    var c = D.querySelector('#grid .card[data-id="' + SP.id + '"]'), nm = c ? String(c.getAttribute("data-name") || "").replace(/\s*\(.*\)\s*$/, "") : "Gold-ringed Cat Snake";
    var ctry = c ? String(c.getAttribute("data-countries") || "").split("|").filter(Boolean) : [], fam = c ? c.getAttribute("data-family") : "Colubridae", seen = !!(c && c.classList.contains("done"));
    var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("species") : false;
    var d = dlg("ny-sp", "Featured New Year species", '<p class="ny-pv' + (counted ? " is-live" : "") + '">' + esc(counted ? "Discovered: this counts towards Gold-ringed Discovery." : live() ? "" : "Preview: discovering it now is not recorded. From 31 December 2026 opening this card earns Gold-ringed Discovery.") + "</p>" +
      '<div class="ny-sp">' + spPhoto() + '<div><h3>' + esc(nm) + '</h3><p class="ny-sci"><i>' + esc(SP.sci) + "</i> &middot; " + esc(fam) + (seen ? ' &middot; <b class="ny-seen">' + ic("check", 13) + " on your checklist</b>" : "") + "</p>" +
      "<p>Glossy black with narrow golden-yellow rings, it looks dressed for a night out &mdash; the colours of a New Year’s midnight. It hunts at night in the trees of lowland rainforests and mangrove swamps, and is rear-fanged and mildly venomous.</p>" +
      (ctry.length ? '<p class="ny-k">Where it lives (from SnakeList’s map data)</p><p>' + esc(ctry.join(", ")) + "</p>" : "") +
      '<div class="ny-row"><button type="button" class="ny-btn ny-primary" data-find>' + ic("eye", 16) + "<span>See it in the Species Checklist</span></button></div></div></div>", true);
    d.querySelector("[data-find]").addEventListener("click", function () { d.close(); if (EV.lounge) EV.lounge.close(); if (window.SL_showInChecklist) window.SL_showInChecklist(nm); });
    return d;
  }

  /* ---------------- the Midnight Observatory (events/lounge.js), fetched only once the preview is showing ---------------- */
  var lg = 0, lgWant = false;
  function loadLounge() {
    if (EV.lounge || lg) return; lg = 1;
    var s = D.createElement("script"); s.async = true;
    s.src = SRC ? SRC.replace(/newyear\.js/, "lounge.js") : ROOT + "lounge.js";
    s.onload = function () { if (EV.lounge) { EV.lounge.sync(); if (lgWant) EV.lounge.open(true); } };
    s.onerror = function () { lg = 0; };
    (D.head || H).appendChild(s);
  }
  function openLounge() { if (EV.lounge) EV.lounge.open(true); else { lgWant = true; loadLounge(); } }

  /* ---------------- newyear2-p18: the New Year preview (events/ny-studio.js + .css) ----------------
     A full-screen midnight scene on a SIMULATED clock (Countdown, Last 10 seconds, Midnight, Fireworks, Greeting, Back
     to normal) - fetched only when asked for: the card's "New Year preview" button, Settings > Previews, or
     ?ny-preview=<scene>. It never reads or writes storage, records, rewards or claims anything. */
  var stState = 0, stWant = null;
  function studio(scene) {
    if (window.SL_NY_STUDIO) return window.SL_NY_STUDIO.open(scene);
    stWant = scene || "countdown"; if (stState) return null; stState = 1;
    var q = SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "", left = 2;
    function done() { if (--left > 0) return; stState = 2; if (window.SL_NY_STUDIO) window.SL_NY_STUDIO.open(stWant); }
    var l = D.createElement("link"); l.rel = "stylesheet"; l.href = ROOT + "ny-studio.css" + q; l.onload = l.onerror = done; (D.head || H).appendChild(l);
    var s = D.createElement("script"); s.async = true; s.src = ROOT + "ny-studio.js" + q; s.onload = done; s.onerror = function () { stState = 0; }; (D.head || H).appendChild(s);
    return null;
  }
  window.SL_NY_STUDIO_OPEN = function (scene) { return studio(scene); };
  (function () {
    var m = /[?&]ny-preview=([a-z]+)/.exec(location.search); if (!m) return;
    var go = function () { if (on()) studio(m[1]); };
    if (D.readyState === "complete") setTimeout(go, 600); else window.addEventListener("load", function () { setTimeout(go, 600); });
  })();

  EV.newYear = { celebrate: celebrate, midnight: midnight, phase: function () { return phase(now()); }, active: function () { return active(now()); }, fireworks: fireworks, partySnake: hatSnake, hatSnake: hatSnake,
                 rewards: nyItems, openLounge: openLounge, openStudio: studio, openRewards: openRewards, openReview: openReview, openQuiz: openQuiz, openSpecies: openSpecies, openInfo: openInfo,
                 live: live, counts: countsLine, policy: policy, icon: ic, sky: SKY, celebrated: function () { return celebrated || seen(); } };

  /* ---------------- keeping in step ---------------- */
  var was = null, prevT = null, prepped = false;
  function tick() {
    if (D.hidden || !cssReady) return;
    var t = now(), a = active(t);
    if (a !== was) {
      H.classList.toggle("sl-ny", a);
      if (!a) { if (TOP) TOP.remove(); if (CARD) CARD.remove(); lastKey = ""; finalTen(0); var b = D.querySelector(".sl-body"); if (b) b.style.removeProperty("--ny-band-h"); }
      else loadLounge();
      if (EV.lounge) EV.lounge.sync();
      was = a;
    }
    if (!a) { prevT = t; return; }
    var ph = phase(t);
    topBanner(ph); card(t, ph); band();
    finalTen(MID - t);
    // H16: two minutes before midnight the 3D room is fetched and made (hidden), so the midnight moment starts at once
    if (!prepped && MID - t > 0 && MID - t < 120000 && EV.lounge && EV.lounge.prep && EV.lounge.can3d && EV.lounge.can3d()) { prepped = true; EV.lounge.prep(); }
    // the page was open as midnight came: the live celebration, once (not for a page opened later). A tab that was
    // asleep across midnight wakes up within the first minute too; later than that it simply shows "after".
    if (prevT != null && prevT < MID && t >= MID && t - MID < 60000) celebrate(false);
    prevT = t;
  }
  setInterval(tick, 250);
  // back from the background, from sleep or from another tab: recalculated at once from the timestamp
  D.addEventListener("visibilitychange", function () { if (!D.hidden) tick(); });
  window.addEventListener("pageshow", tick); window.addEventListener("focus", tick);
  if (EV.on) { EV.on("time", function () { tick(); }); EV.on("tz", function () { lastKey = ""; tick(); }); }
  D.addEventListener("sl-previews-changed", tick);
  window.addEventListener("resize", function () { bandAt = 0; });
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", tick); else tick();
})();
