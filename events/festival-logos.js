/* SnakeList festival logos (R58, 8 Dec 2026, Eduardo: "EVERY SNAKELIST FESTIVAL MUST HAVE ITS OWN SPECIAL LOGO").
   ONE reusable branding component on top of SL_MARK (snakelist-synced.html, #sl-mark-css): the logo stays SnakeList's
   own - the snake S, "nake List" and the tick, same size and proportions - and only an accessory is added to the
   snake. Every logo that draws <use href="#mark-snake"> follows by itself (header, cover, opening, sign-in page,
   event banners through SL_MARK.svg()).

   Dates: events/festival-dates.js (window.SL_FESTIVALS) - the only place they live. Today's logo is chosen from the
   calendar date in Europe/Lisbon; exactly one wins (priority), outside every window the normal logo shows.

   Artwork: ART below, one entry per festival. Each piece is drawn in the snake's HEAD coordinates ("head": on top
   of the head, "back": behind it - the head's own drawing is centred near (-4, 0), its eye at (9.8, -6.4), the
   snout points right) or in the S's own coordinates ("mark": viewBox -23.5 2 156 145.5, e.g. the Easter eggs by
   the tail). Colours/gradients go in "defs" (ids start with slf-). Christmas and New Year keep the treatment they
   already had (christmas/xmas.js puts the Santa hat in; SL_MARK carries the party hat) - only extra accents here.

   API (window.SL_LOGO):
     SL_LOGO.variantFor(date)   - the logo id for that moment ("" = normal logo)
     SL_LOGO.current()          - the logo showing now
     SL_LOGO.set(id)            - preview a logo (id), the normal one ("" / "normal"), or back to the date (null / "auto")
     SL_LOGO.svg(id, opts)      - the little snake in that festival's dress (same as SL_MARK.svg({ hat: id }))
     SL_LOGO.wordmark(id)       - the whole wordmark (snake S + nake List + tick) as HTML
     SL_LOGO.showAll()          - the preview panel: every logo side by side, light and dark, desktop and phone size
     SL_LOGO.list               - [{ id, name }] in the date table's order
   URL: ?logo=<id> | ?logo=all | ?logo=normal | ?logo=auto, ?logo-date=YYYY-MM-DD (kept for this tab only).
   Not changed on purpose: favicons, app (PWA) icons and social preview images. */
(function () {
  "use strict";
  if (window.SL_LOGO && window.SL_LOGO.v) return;
  var D = document, H = D.documentElement, NS = "http://www.w3.org/2000/svg";
  var CFG = window.SL_FESTIVALS || { tz: "Europe/Lisbon", list: [] };
  var LIST = CFG.list || [];
  var SKEY = "sl-logo-preview", DKEY = "sl-logo-date";
  function sGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }

  /* ================= dates (Europe/Lisbon) ================= */
  var fmt = null;
  function lisbon(t) {
    var d = new Date(t);
    try {
      if (!fmt) fmt = new Intl.DateTimeFormat("en-GB", { timeZone: CFG.tz || "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
      var o = {}; fmt.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
      return { y: +o.year, m: +o.month, d: +o.day };
    } catch (e) { return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
  }
  var DT = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/;
  // "2026-12-31T23:59:50" read as a wall-clock time in Lisbon -> the instant (Lisbon is UTC+0 in winter, UTC+1 in summer)
  function lisbonWall(s) {
    var w = Date.parse(s + (s.length === 16 ? ":00" : "") + "Z"), off = function (t) {
      try {
        var o = {}; new Intl.DateTimeFormat("en-US", { timeZone: CFG.tz || "Europe/Lisbon", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
          .formatToParts(new Date(t)).forEach(function (p) { o[p.type] = +p.value; });
        return Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second) - Math.floor(t / 1000) * 1000;
      } catch (e) { return 0; }
    };
    var t = w - off(w); return w - off(t);
  }
  function dayNo(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function md(s) { var a = String(s).split("-"); return [+a[0], +a[1]]; }
  function easter(y) { // Western (Gregorian) Easter Sunday - the anonymous Gregorian algorithm
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31),
      da = ((h + l - 7 * m + 114) % 31) + 1;
    return dayNo(y, mo, da);
  }
  function active(f, L) {
    var n = dayNo(L.y, L.m, L.d), r, k;
    if (f.from && f.to) {
      var a = md(f.from), b = md(f.to), x = L.m * 100 + L.d, lo = a[0] * 100 + a[1], hi = b[0] * 100 + b[1];
      return lo <= hi ? x >= lo && x <= hi : x >= lo || x <= hi;
    }
    var days = f.days || [0, 0];
    if (f.rel === "easter") { r = n - easter(L.y); return r >= days[0] && r <= days[1]; }
    if (f.dates) {
      for (k = L.y - 1; k <= L.y + 1; k++) {
        if (!f.dates[k]) continue; var q = md(f.dates[k]); r = n - dayNo(k, q[0], q[1]);
        if (r >= days[0] && r <= days[1]) return true;
      }
    }
    return false;
  }
  function variantFor(t) {
    if (t == null) t = now();
    var L = lisbon(t instanceof Date ? t.getTime() : typeof t === "string" ? Date.parse(t) : t), best = null;
    LIST.forEach(function (f) { if (ART[f.id] && active(f, L) && (!best || (f.priority || 0) > (best.priority || 0))) best = f; });
    return best ? best.id : "";
  }
  function now() {
    var fd = sGet(DKEY); if (fd && /^\d{4}-\d\d-\d\d$/.test(fd)) return Date.parse(fd + "T12:00:00Z");
    // v7.09 (New Year): ?logo-date=YYYY-MM-DDTHH:MM[:SS] = that WALL-CLOCK time in Lisbon, and the clock runs on from it
    // (so the midnight switch and the New Year moment can be watched); kept for this tab only, like the date form
    if (fd && DT.test(fd)) { var at = +sGet(DKEY + "-at") || Date.now(); return lisbonWall(fd) + (Date.now() - at); }
    try { var T = window.SL_EVENTS && SL_EVENTS.time, n = T && T.now && T.now(); if (n) return n; } catch (e) {}
    return Date.now();
  }
  function entry(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  function yearsOld(t) { var e = entry("anniv"), L = lisbon(t == null ? now() : t); return Math.max(1, L.y - ((e && e.since) || 2026)); }

  /* ================= the artwork ================= */
  // gold, used by several pieces
  var GOLD = '<linearGradient id="slf-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2bd"/><stop offset=".35" stop-color="#f2c94c"/><stop offset=".75" stop-color="#c38a22"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>' +
    '<linearGradient id="slf-goldx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a66f17"/><stop offset=".3" stop-color="#f6d66b"/><stop offset=".55" stop-color="#fff3c4"/><stop offset=".8" stop-color="#e0a93a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>' +
    '<radialGradient id="slf-pearl" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1ead9"/><stop offset="1" stop-color="#b9ab8c"/></radialGradient>' +
    '<radialGradient id="slf-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd966" stop-opacity=".35"/><stop offset="1" stop-color="#ffd966" stop-opacity="0"/></radialGradient>';
  function star4(x, y, r, fill, stroke) { // a four-pointed twinkle
    var s = r * .28;
    return '<path d="M' + x + ' ' + (y - r) + 'Q' + (x + s) + ' ' + (y - s) + ' ' + (x + r) + ' ' + y + 'Q' + (x + s) + ' ' + (y + s) + ' ' + x + ' ' + (y + r) +
      'Q' + (x - s) + ' ' + (y + s) + ' ' + (x - r) + ' ' + y + 'Q' + (x - s) + ' ' + (y - s) + ' ' + x + ' ' + (y - r) + 'Z" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width=".45" stroke-linejoin="round"' : "") + '/>';
  }
  function petals(n, r, w, fill, stroke, rot) { // n rounded petals around (0,0)
    var o = "";
    for (var i = 0; i < n; i++) o += '<ellipse cx="0" cy="' + (-r) + '" rx="' + w + '" ry="' + r + '" transform="rotate(' + ((rot || 0) + i * 360 / n) + ')" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width=".35"' : "") + '/>';
    return o;
  }
  function flower(x, y, s, kind) {
    var K = {
      pink: ["url(#slf-e-pink)", "#c45d8c", "#ffd35a"], yellow: ["url(#slf-e-yel)", "#c9951b", "#e98a2c"], lilac: ["url(#slf-e-lil)", "#7c5fb8", "#ffe07a"],
      white: ["#fffaf0", "#b9ad97", "#f2b72f"], peach: ["url(#slf-e-pch)", "#d0754a", "#ffe58a"]
    }[kind];
    var n = kind === "white" ? 8 : 5;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + petals(n, kind === "white" ? 2.6 : 2.4, kind === "white" ? 1 : 1.55, K[0], K[1], kind === "white" ? 0 : 18) +
      '<circle r="1.25" fill="' + K[2] + '" stroke="#a36a12" stroke-width=".3"/><circle cx="-.35" cy="-.4" r=".4" fill="#fff" opacity=".7"/></g>';
  }

  var ART = {
    /* ---- Christmas: the Santa hat, snow and stocking of christmas/xmas.js (the existing Christmas logo) ---- */
    xmas: { christmas: true },

    /* ---- New Year: the champagne-gold party hat SL_MARK already draws (snakelist-synced.html, sized to the head in
       v6.99); nothing floats around it ---- */
    newyear: {
      party: true,
      defs: '<linearGradient id="slf-silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfd6e0"/><stop offset="1" stop-color="#8e9bae"/></linearGradient>',
      // v6.99: the floating streamers and twinkles that used to sit around the hat were removed (Eduardo: no floating
      // decorations) - the party hat on the head is the whole New Year look
      mark: ''
    },

    /* ---- Three Kings Day: a golden crown with pearls, a ruby, sapphire and emerald, and red velvet inside, set on
       the crown of the head (v6.99: the floating star above it was removed) ---- */
    kings: {
      defs: '<linearGradient id="slf-velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b52a3e"/><stop offset="1" stop-color="#5c0d1c"/></linearGradient>' +
        '<radialGradient id="slf-ruby" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8a95"/><stop offset=".45" stop-color="#d01f36"/><stop offset="1" stop-color="#6d0716"/></radialGradient>' +
        '<radialGradient id="slf-sapph" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9cc8ff"/><stop offset=".5" stop-color="#2a63c9"/><stop offset="1" stop-color="#112d6b"/></radialGradient>' +
        '<radialGradient id="slf-emer" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#a9f2c0"/><stop offset=".5" stop-color="#1c9c55"/><stop offset="1" stop-color="#0b4a28"/></radialGradient>',
      head: '<g transform="translate(-5 -13.6) rotate(-10) scale(1.3)">' +
        // the soft shadow it casts on the head
        '<ellipse cx="0" cy="2.6" rx="15.5" ry="3" fill="#06140c" opacity=".28"/>' +
        // red velvet inside the crown (its back, seen over the front band)
        '<path d="M-13.6-5.6C-11-15-4.5-19.5 0-19.5S11-15 13.6-5.6Z" fill="url(#slf-velvet)"/>' +
        '<path d="M-6-15.5C-3-17.6 2-17.8 5-15.8" fill="none" stroke="#ff9aa6" stroke-width=".8" stroke-linecap="round" opacity=".55"/>' +
        // its five points, pearls on top (the middle one tallest), shaded on their right
        '<path d="M-15-5.2L-14.2-15.2L-9.4-7.8L-6.6-18.4L-2.6-8.6L0-22L2.6-8.6L6.6-18.4L9.4-7.8L14.2-15.2L15-5.2Z" fill="url(#slf-goldx)" stroke="#6e4510" stroke-width=".7" stroke-linejoin="round"/>' +
        '<path d="M-13.6-7L-13.3-12.6M-6.2-10L-6.2-15.6M.2-10.6V-19" stroke="#fff6cf" stroke-width=".7" stroke-linecap="round" opacity=".85"/>' +
        '<circle cx="-14.2" cy="-16.4" r="1.6" fill="url(#slf-pearl)" stroke="#8a7a58" stroke-width=".35"/><circle cx="14.2" cy="-16.4" r="1.6" fill="url(#slf-pearl)" stroke="#8a7a58" stroke-width=".35"/>' +
        '<circle cx="-6.6" cy="-19.8" r="1.7" fill="url(#slf-pearl)" stroke="#8a7a58" stroke-width=".35"/><circle cx="6.6" cy="-19.8" r="1.7" fill="url(#slf-pearl)" stroke="#8a7a58" stroke-width=".35"/>' +
        '<circle cx="0" cy="-23.6" r="2" fill="url(#slf-pearl)" stroke="#8a7a58" stroke-width=".35"/>' +
        // the band: curved the way a ring looks from a little above
        '<path d="M-15.4-6.4Q0-2.6 15.4-6.4L15.6 .6Q0 5 -15.6 .6Z" fill="url(#slf-gold)" stroke="#6e4510" stroke-width=".7" stroke-linejoin="round"/>' +
        '<path d="M-14.6-4.6Q0-.9 14.6-4.6" fill="none" stroke="#fff3c4" stroke-width=".6" opacity=".9"/>' +
        '<path d="M-14.8 -.6Q0 3.4 14.8 -.6" fill="none" stroke="#7a4f10" stroke-width=".5" opacity=".7"/>' +
        // jewels on the band
        '<ellipse cx="0" cy="-1.1" rx="2.9" ry="2.2" fill="url(#slf-ruby)" stroke="#5a3a0b" stroke-width=".45"/><ellipse cx="-.9" cy="-1.9" rx=".8" ry=".5" fill="#fff" opacity=".8"/>' +
        '<circle cx="-8.6" cy="-2.6" r="1.55" fill="url(#slf-sapph)" stroke="#5a3a0b" stroke-width=".4"/><circle cx="8.6" cy="-2.6" r="1.55" fill="url(#slf-emer)" stroke="#5a3a0b" stroke-width=".4"/>' +
        '<circle cx="-12.8" cy="-3.2" r=".75" fill="url(#slf-pearl)"/><circle cx="12.8" cy="-3.2" r=".75" fill="url(#slf-pearl)"/><circle cx="-4.4" cy="-1.6" r=".6" fill="url(#slf-pearl)"/><circle cx="4.4" cy="-1.6" r=".6" fill="url(#slf-pearl)"/>' +
        '</g>',
      // v6.99: no floating star / twinkles any more - the crown on the head is the Kings' sign
      mark: ''
    },

    /* ---- Lunar New Year: red and gold - a gold hairpin with red plum blossoms on the head and a red silk lantern
       with gold caps and a tassel hanging from it, inside the curve of the S ---- */
    lunar: {
      defs: '<radialGradient id="slf-lan" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#ff6b5a"/><stop offset=".55" stop-color="#d81f26"/><stop offset="1" stop-color="#8a0c14"/></radialGradient>' +
        '<radialGradient id="slf-plum" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ffd0c8"/><stop offset=".5" stop-color="#e8414b"/><stop offset="1" stop-color="#b3141f"/></radialGradient>',
      head: '<g transform="translate(-6 -15.6) rotate(-14) scale(1.3)">' +
        // the gold hairpin, lying along the top of the head
        '<path d="M-14 1.6L13 -.6" stroke="url(#slf-goldx)" stroke-width="2.1" stroke-linecap="round"/><path d="M-14 1.6L13 -.6" stroke="#7a4f10" stroke-width=".35" stroke-linecap="round" opacity=".6" transform="translate(0 .9)"/>' +
        '<circle cx="13.4" cy="-.6" r="1.9" fill="url(#slf-gold)" stroke="#7a4f10" stroke-width=".4"/>' +
        // a gold cloud scroll at its end
        '<path d="M-15.5 2.2C-19 2.6-20.5-.6-18.6-2.4C-16.8-4-14-2.6-15-.6" fill="none" stroke="url(#slf-goldx)" stroke-width="1.5" stroke-linecap="round"/>' +
        // plum blossoms
        '<g transform="translate(-5 -3.2)">' + petals(5, 3.1, 2.3, "url(#slf-plum)", "#8a0c14", 0) + '<circle r="1.5" fill="#ffd34d" stroke="#a3640c" stroke-width=".35"/><path d="M0 0L-1.4-2.4M0 0L1.6-2.2M0 0L2.4.6" stroke="#a3640c" stroke-width=".3"/></g>' +
        '<g transform="translate(4.2 -2.4) scale(.78)">' + petals(5, 3.1, 2.3, "url(#slf-plum)", "#8a0c14", 30) + '<circle r="1.5" fill="#ffd34d" stroke="#a3640c" stroke-width=".35"/></g>' +
        '<circle cx="-11" cy="-.6" r="1.5" fill="#d81f26" stroke="#8a0c14" stroke-width=".35"/><circle cx="10.2" cy="-4.6" r="1.1" fill="#e8414b" stroke="#8a0c14" stroke-width=".3"/>' +
        '<path d="M-1.8-6.8L-.6-9.4M9-1.2L11.2-3" stroke="#7a3d0c" stroke-width=".5" stroke-linecap="round"/>' +
        '</g>',
      // the lantern (S coordinates), hanging on a gold cord from the tip of the tail
      mark: '<path d="M-12.6 105.4C-13.6 108-13.2 110.6-11.8 112.6" fill="none" stroke="#c99a2e" stroke-width=".9" stroke-linecap="round"/><g transform="translate(-11.4 121.6) scale(.95)">' +
        '<rect x="-4.6" y="-8.4" width="9.2" height="2.6" rx=".8" fill="url(#slf-gold)" stroke="#7a4f10" stroke-width=".45"/>' +
        '<ellipse cx="0" cy="1" rx="9.6" ry="8" fill="url(#slf-lan)" stroke="#6d0a10" stroke-width=".55"/>' +
        '<path d="M-3.4-6.6C-6.2-3-6.2 5 -3.4 8.6M3.4-6.6C6.2-3 6.2 5 3.4 8.6M0-7V9" fill="none" stroke="#f6c453" stroke-width=".55" opacity=".85"/>' +
        '<ellipse cx="-4.2" cy="-1.6" rx="2" ry="3.4" fill="#fff" opacity=".22" transform="rotate(18 -4.2 -1.6)"/>' +
        '<rect x="-4.6" y="7.6" width="9.2" height="2.6" rx=".8" fill="url(#slf-gold)" stroke="#7a4f10" stroke-width=".45"/>' +
        '<path d="M0 10.2V12.4" stroke="#c99a2e" stroke-width="1"/><path d="M-1.9 12.2H1.9L2.5 20.4H-2.5Z" fill="#d81f26" stroke="#8a0c14" stroke-width=".35"/>' +
        '<path d="M-1.2 13.2V20M0 13.2V20.3M1.2 13.2V20" stroke="#ff7b6e" stroke-width=".3" opacity=".8"/><rect x="-2.1" y="12.1" width="4.2" height="1.4" rx=".5" fill="url(#slf-gold)"/>' +
        '</g>'
    },

    /* ---- Carnival: a Venetian half-mask over the eye (the eye still shows through it), in violet and teal with gold
       filigree, two plumes and a ribbon tail ---- */
    carnival: {
      defs: '<linearGradient id="slf-mask" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#3b1a78"/><stop offset=".45" stop-color="#7a2fb0"/><stop offset="1" stop-color="#d0388f"/></linearGradient>' +
        '<linearGradient id="slf-plume1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0d6c78"/><stop offset=".6" stop-color="#1fb5b0"/><stop offset="1" stop-color="#8ff0d8"/></linearGradient>' +
        '<linearGradient id="slf-plume2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#9b1c5a"/><stop offset=".6" stop-color="#e2457f"/><stop offset="1" stop-color="#ffb0c8"/></linearGradient>',
      head: '<g>' +
        // two silk ribbons from the clasp, trailing back over the head
        '<path d="M-2-12.4C-7-12.6-10-10-13.6-10.6C-16.6-11.2-18-13.4-21-12.4" fill="none" stroke="#e2457f" stroke-width="1.7" stroke-linecap="round"/>' +
        '<path d="M-2.4-11.8C-6.6-9.6-9.6-6.2-13.4-6C-16.4-5.8-17.8-7.6-20.6-6.6" fill="none" stroke="#1fb5b0" stroke-width="1.4" stroke-linecap="round"/>' +
        // the plumes, rising from the back of the mask
        '<path d="M-1.6-13C-5-21-12-27-20-29.6C-15-24-10.4-18.6-4.8-11.8Z" fill="url(#slf-plume1)" stroke="#0b4f58" stroke-width=".45" stroke-linejoin="round"/>' +
        '<path d="M-1.6-13C-6-19.6-12.6-24.6-18.4-27.6" fill="none" stroke="#e9fff8" stroke-width=".45" opacity=".8"/>' +
        '<path d="M.8-14C.4-22-3.6-29.4-9.6-34C-6.6-27-5.2-20.4-2.8-13Z" fill="url(#slf-plume2)" stroke="#7a1445" stroke-width=".45" stroke-linejoin="round"/>' +
        '<path d="M.6-14.2C0-21.6-3.4-28.4-8.4-32.6" fill="none" stroke="#ffe3ec" stroke-width=".45" opacity=".8"/>' +
        // the mask itself (an even-odd hole for the eye)
        '<path fill-rule="evenodd" d="M-3.4-12.4C2-15.6 12-15.8 19.4-12.4C22.4-10.8 23.4-7.6 22.2-4.6C21.2-2.4 18.6-1.6 16.6-.8C14.2 .2 11.6 1.6 8.6 1.8C4 2 .8-1.6-1.6-4C-3.6-6-5.6-6.8-6.4-8.6C-6.8-10.2-5.4-11.4-3.4-12.4Z' +
        'M3.4-6.4C3.8-9.6 6.6-12 10-11.8C13.6-11.6 16.2-9 16.2-6.2C16.2-3.2 13.4-1 10-1.1C6.4-1.2 3.2-3.4 3.4-6.4Z" fill="url(#slf-mask)" stroke="#e8c25a" stroke-width=".9" stroke-linejoin="round"/>' +
        '<path d="M3.4-6.4C3.8-9.6 6.6-12 10-11.8C13.6-11.6 16.2-9 16.2-6.2C16.2-3.2 13.4-1 10-1.1C6.4-1.2 3.2-3.4 3.4-6.4Z" fill="none" stroke="#fff0b8" stroke-width=".45"/>' +
        '<path d="M-2-10.6C3-13.6 11-14 17.6-11.6" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".35" stroke-linecap="round"/>' +
        '<circle cx="19.4" cy="-6.6" r=".8" fill="#f6d46a"/><circle cx="-2.6" cy="-8.4" r=".8" fill="#f6d46a"/><circle cx="1" cy="-4.4" r=".6" fill="#f6d46a"/>' +
        '<path d="M-1.4-9.6C-.4-8.4.6-8.6 1-10" fill="none" stroke="#f6d46a" stroke-width=".5" stroke-linecap="round"/>' +
        // the gold clasp where the plumes meet the mask
        '<ellipse cx="-1.6" cy="-12.6" rx="2.4" ry="1.8" fill="url(#slf-gold)" stroke="#7a4f10" stroke-width=".4"/><circle cx="-1.6" cy="-12.6" r=".8" fill="#1fb5b0"/>' +
        '</g>',
      // v6.99: the confetti flecks floating round the logo were removed - the mask and plumes are the costume
      mark: ''
    },

    /* ---- St Patrick's Day: a short emerald top hat with a black band, a gold buckle and a shamrock tucked in ---- */
    stpatrick: {
      defs: '<linearGradient id="slf-emh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c4a22"/><stop offset=".3" stop-color="#1f8a42"/><stop offset=".5" stop-color="#3db15f"/><stop offset=".8" stop-color="#16703a"/><stop offset="1" stop-color="#0a3d1c"/></linearGradient>' +
        '<linearGradient id="slf-embrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a9a4e"/><stop offset="1" stop-color="#0b4520"/></linearGradient>' +
        '<radialGradient id="slf-sham" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#b6f59a"/><stop offset=".6" stop-color="#4fc04a"/><stop offset="1" stop-color="#227a2a"/></radialGradient>',
      head: '<g transform="translate(-6 -15) rotate(-13) scale(1.25)">' +
        '<ellipse cx="0" cy="2.4" rx="16" ry="3" fill="#06140c" opacity=".3"/>' +
        // brim: the back half, then the crown, then the front half over it
        '<path d="M-17.4 .4C-17.4-2.4-8-4.2 0-4.2S17.4-2.4 17.4 .4Z" fill="#0b4520"/>' +
        '<path d="M-10.2-1.6L-11.6-19.6Q0-21.8 11.6-19.6L10.2-1.6Q0 .6-10.2-1.6Z" fill="url(#slf-emh)" stroke="#06301a" stroke-width=".6" stroke-linejoin="round"/>' +
        '<ellipse cx="0" cy="-19.8" rx="11.6" ry="2.3" fill="#2a9a4e" stroke="#06301a" stroke-width=".6"/><ellipse cx="-1.6" cy="-20.2" rx="7" ry=".8" fill="#7fe09a" opacity=".45"/>' +
        '<path d="M-7.6-4.6L-8.6-17.6" stroke="#8ff0a8" stroke-width=".8" stroke-linecap="round" opacity=".5"/>' +
        // black band, gold buckle
        '<path d="M-10.5-5.8Q0-3.6 10.5-5.8L10.2-1.8Q0 .4-10.2-1.8Z" fill="#161a17"/>' +
        '<path d="M-10.4-5.2Q0-3 10.4-5.2" fill="none" stroke="#e7b93e" stroke-width=".5" opacity=".8"/>' +
        '<rect x="-3.4" y="-6.2" width="6.8" height="5.4" rx=".8" fill="none" stroke="url(#slf-goldx)" stroke-width="1.5"/><rect x="-3.4" y="-6.2" width="6.8" height="5.4" rx=".8" fill="none" stroke="#7a4f10" stroke-width=".3"/>' +
        '<path d="M0-5.6V-1.4" stroke="#f2c94c" stroke-width=".7"/>' +
        // front of the brim, with gold piping
        '<path d="M-17.4 .4C-17.4 3.2-8 4.8 0 4.8S17.4 3.2 17.4 .4C15.6 1.6 8 2.4 0 2.4S-15.6 1.6-17.4 .4Z" fill="url(#slf-embrim)" stroke="#06301a" stroke-width=".5"/>' +
        '<path d="M-17 .9C-15 3 -8 4.2 0 4.2S15 3 17 .9" fill="none" stroke="#e7b93e" stroke-width=".55"/>' +
        // the shamrock tucked into the band
        '<g transform="translate(7.6 -6.6) rotate(18)"><path d="M0 0C.4 3 1.4 5 3 6.4" fill="none" stroke="#1f6e25" stroke-width=".8" stroke-linecap="round"/>' +
        '<g fill="url(#slf-sham)" stroke="#1d6a26" stroke-width=".35"><path d="M0 0C-1.4-1.4-3.6-1.4-3.8-3.4C-4-5.2-1.6-5.6-1.2-4C-1.6-5.8.6-6.6 1-4.8C1.2-3 .4-1.4 0 0Z"/>' +
        '<path d="M0 0C1.8-.6 3-2.6 4.8-1.8C6.4-1 5.4 1.2 3.8 .8C5.4 1.8 4.4 4 2.8 3.4C1.2 2.8 .6 1.2 0 0Z"/><path d="M0 0C-1.6.8-2.4 2.8-4.2 2.4C-5.8 2-5.2-.4-3.6-.2C-5.2-1.4-3.6-3.2-2.2-2.4C-1 -1.8-.4-.8 0 0Z"/></g></g>' +
        '</g>',
      mark: ''   // (v6.99: no floating star / dot)
    },

    /* ---- Easter: a spring flower crown (pink, yellow, lilac, white and peach flowers on a ring of leaves) and two
       hand-painted eggs resting by the tail ---- */
    easter: {
      defs: '<radialGradient id="slf-e-pink" cx=".5" cy=".8" r=".9"><stop offset="0" stop-color="#ffe3ef"/><stop offset="1" stop-color="#f07fb0"/></radialGradient>' +
        '<radialGradient id="slf-e-yel" cx=".5" cy=".8" r=".9"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffcf3d"/></radialGradient>' +
        '<radialGradient id="slf-e-lil" cx=".5" cy=".8" r=".9"><stop offset="0" stop-color="#f3ecff"/><stop offset="1" stop-color="#a988e6"/></radialGradient>' +
        '<radialGradient id="slf-e-pch" cx=".5" cy=".8" r=".9"><stop offset="0" stop-color="#fff0e4"/><stop offset="1" stop-color="#ff9e6e"/></radialGradient>' +
        '<radialGradient id="slf-egg1" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#e9f6ff"/><stop offset=".55" stop-color="#8fc9ef"/><stop offset="1" stop-color="#4c8fc2"/></radialGradient>' +
        '<radialGradient id="slf-egg2" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fffbe6"/><stop offset=".55" stop-color="#ffe08a"/><stop offset="1" stop-color="#e0a83a"/></radialGradient>' +
        '<clipPath id="slf-egg1c"><ellipse cx="0" cy="0" rx="9" ry="11.8"/></clipPath><clipPath id="slf-egg2c"><ellipse cx="0" cy="0" rx="6.6" ry="8.8"/></clipPath>',
      head: '<g transform="translate(-5.5 -14.2) rotate(-10) scale(1.25)">' +
        // the ring of leaves (its back half is higher - the crown is seen from a little above)
        '<ellipse cx="0" cy="-1" rx="15.6" ry="4.6" fill="none" stroke="#4f8f36" stroke-width="2.2"/>' +
        '<ellipse cx="0" cy="-1" rx="15.6" ry="4.6" fill="none" stroke="#86c45a" stroke-width=".8" stroke-dasharray="2.2 1.8"/>' +
        '<g fill="#6aac45" stroke="#3a7426" stroke-width=".3"><path d="M-14-4.4C-15.6-7-13.8-8.4-11.6-7.4C-12-5.8-12.8-4.6-14-4.4Z"/><path d="M12.4-4.8C13-7.6 15.6-7.6 16.4-5.2C15-4.4 13.8-4.2 12.4-4.8Z"/>' +
        '<path d="M-16.6 1.2C-19.4 1.4-19.6 4-17.6 4.8C-16.8 3.6-16.4 2.4-16.6 1.2Z"/><path d="M16.8 1C19.6 1.4 19.6 4 17.6 4.6C16.8 3.4 16.6 2.2 16.8 1Z"/><path d="M-3 3.8C-4.4 6-2.8 7.4-1 6.4C-1.4 5.2-2 4.2-3 3.8Z"/></g>' +
        // flowers: small ones at the back, bigger ones in front
        flower(-6, -5.4, .62, "white") + flower(3.4, -5.6, .6, "yellow") + flower(10.6, -4.6, .62, "lilac") +
        flower(-14.2, -1.2, .8, "peach") + flower(14.8, -.6, .8, "pink") +
        flower(-8.6, 2.6, .95, "pink") + flower(0, 3.6, 1.05, "yellow") + flower(8.8, 2.8, .95, "white") +
        '</g>',
      mark: '<ellipse cx="-1" cy="139.4" rx="16" ry="2.3" fill="#0c2a16" opacity=".22"/>' +
        '<g transform="translate(-9.6 127.6) rotate(-12) scale(.9)"><ellipse rx="9" ry="11.8" fill="url(#slf-egg1)" stroke="#3c78a8" stroke-width=".5"/>' +
        '<g clip-path="url(#slf-egg1c)"><path d="M-10-1.6L-7.2-4.2L-4.4-1.6L-1.6-4.2L1.2-1.6L4-4.2L6.8-1.6L9.6-4.2L12-1.6" fill="none" stroke="#fffaf0" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M-10 4.2H10" stroke="#f07fb0" stroke-width="1.6"/><circle cx="-4.6" cy="-7.4" r="1" fill="#f07fb0"/><circle cx="0" cy="-8.6" r="1" fill="#ffcf3d"/><circle cx="4.6" cy="-7.4" r="1" fill="#f07fb0"/>' +
        '<circle cx="-4" cy="8.2" r=".9" fill="#fffaf0"/><circle cx="0" cy="8.8" r=".9" fill="#fffaf0"/><circle cx="4" cy="8.2" r=".9" fill="#fffaf0"/></g>' +
        '<ellipse cx="-3.4" cy="-5" rx="2" ry="3.6" fill="#fff" opacity=".45" transform="rotate(14 -3.4 -5)"/></g>' +
        '<g transform="translate(5.8 132.4) rotate(14) scale(.9)"><ellipse rx="6.6" ry="8.8" fill="url(#slf-egg2)" stroke="#b9832a" stroke-width=".5"/>' +
        '<g clip-path="url(#slf-egg2c)"><path d="M-8-2.6Q0 .2 8-2.6M-8 2.4Q0 5.2 8 2.4" fill="none" stroke="#a988e6" stroke-width="1.3"/><circle cx="-2.6" cy="-.2" r=".8" fill="#4fae5a"/><circle cx="2.6" cy="-.2" r=".8" fill="#4fae5a"/></g>' +
        '<ellipse cx="-2.4" cy="-3.8" rx="1.4" ry="2.6" fill="#fff" opacity=".5" transform="rotate(14 -2.4 -3.8)"/></g>' +
        flower(15.4, 138.6, .7, "lilac")
    },

    /* ---- SnakeList Anniversary: an elegant birthday hat in SnakeList's own green and cream with gold trim and a gold
       pompom, and an anniversary rosette by the tail with the number of years ---- */
    anniv: {
      defs: '<clipPath id="slf-bhc"><path d="M-13 0L-1.4-30.6Q0-32 1.4-30.6L13 0Z"/></clipPath>' +
        '<linearGradient id="slf-bhs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#06200f" stop-opacity=".38"/></linearGradient>' +
        '<radialGradient id="slf-ros" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#7fd06a"/><stop offset=".6" stop-color="#3f9a4a"/><stop offset="1" stop-color="#1f5d2b"/></radialGradient>',
      head: '<g transform="translate(-5.2 -15) rotate(-15) scale(.9)">' +
        '<ellipse cx="0" cy="1.8" rx="13.6" ry="2.6" fill="#06140c" opacity=".28"/>' +
        '<path d="M-13 0L-1.4-30.6Q0-32 1.4-30.6L13 0Z" fill="#fff6df"/>' +
        '<g clip-path="url(#slf-bhc)"><path d="M-16-6L4-26M-16 4L12-24M-8 6L18-18M2 6L20-10" stroke="#3f9a4a" stroke-width="3.4"/>' +
        '<path d="M-16-1L6-23M-12 7L15-20M-3 8L19-14" stroke="#e3b448" stroke-width=".7"/>' +
        '<rect x="-14" y="-33" width="28" height="34" fill="url(#slf-bhs)"/></g>' +
        '<path d="M-13 0L-1.4-30.6Q0-32 1.4-30.6L13 0" fill="none" stroke="#2d6b34" stroke-width=".6" stroke-linejoin="round"/>' +
        // gold trim at the base
        '<path d="M-14.4-.6Q0 4 14.4-.6L14 2.4Q0 7-14 2.4Z" fill="url(#slf-gold)" stroke="#7a4f10" stroke-width=".5"/>' +
        '<circle cx="-7" cy="2.2" r=".7" fill="#fff6df"/><circle cx="0" cy="3.3" r=".7" fill="#fff6df"/><circle cx="7" cy="2.2" r=".7" fill="#fff6df"/>' +
        // the pompom on top
        '<g transform="translate(0 -32.4)"><circle r="3.6" fill="url(#slf-gold)" stroke="#8a5a12" stroke-width=".45"/>' +
        '<path d="M-3.2-1.6L-4.6-2.6M-1-3.4L-1.4-5M1.8-3L2.6-4.6M3.4-.8L5-1.2M3-2.6L4.2-3.6M-3.6 1L-5 1.4" stroke="#e3b448" stroke-width=".7" stroke-linecap="round"/><circle cx="-1.2" cy="-1.2" r="1.2" fill="#fff8d8" opacity=".8"/></g>' +
        '</g>',
      // the rosette: a scalloped gold medal with SnakeList green in the middle, the years in cream, two ribbon tails
      mark: function () {
        var sc = "", i, a, n = 18;
        for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; sc += '<circle cx="' + (Math.cos(a) * 10.2).toFixed(2) + '" cy="' + (Math.sin(a) * 10.2).toFixed(2) + '" r="2.4"/>'; }
        return '<g transform="translate(-6.6 126.4) scale(.88)">' +
          '<path d="M-5 6L-9.4 19.6L-5.4 17.6L-3.4 21.6L-.4 8Z" fill="#2f7d3a" stroke="#1a4a22" stroke-width=".45"/><path d="M5 6L9.4 19.6L5.4 17.6L3.4 21.6L.4 8Z" fill="#3f9a4a" stroke="#1a4a22" stroke-width=".45"/>' +
          '<g fill="url(#slf-gold)" stroke="#8a5a12" stroke-width=".4">' + sc + '<circle r="10.4"/></g>' +
          '<circle r="7.8" fill="url(#slf-ros)" stroke="#f6d66b" stroke-width=".9"/>' +
          '<text class="slf-years" y="3.9" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-weight="700" font-size="11" fill="#fff6df">1</text>' +
          '<path d="M-5.2-4.6A7 7 0 0 1 3.6-6" fill="none" stroke="#fff" stroke-width=".7" opacity=".35" stroke-linecap="round"/>' +
          '</g>';
      }
    }
  };

  /* ================= putting the artwork into the snake ================= */
  var IDS = LIST.map(function (f) { return f.id; }).filter(function (id) { return ART[id]; });
  Object.keys(ART).forEach(function (id) { if (IDS.indexOf(id) < 0) IDS.push(id); });
  var css = D.createElement("style"); css.id = "sl-festival-css";
  css.textContent =
    // the variables that show one festival's pieces: html[data-sl-mark=<id>] (and SL_MARK.svg's own style) set one to 1
    IDS.map(function (id) { return 'html[data-sl-mark="' + id + '"]{--slf-' + id + ':1;--xm-hat-o:' + (id === "xmas" ? 1 : 0) + ';--sl-ph-o:' + (id === "newyear" ? 1 : 0) + '}'; }).join("") +
    // small icons (tabs, chips, buttons) keep the plain snake
    'html[data-sl-mark] :is(.tab-btn,.tab-n,.chip,button,.sl-mtoast,.sl-mark-plain) svg.snake-s{--slf-on:0}' +
    // outside Christmas the Christmas stocking gives the tick back
    'html[data-sl-mark]:not([data-sl-mark="xmas"]) .xm-stk{display:none!important}html[data-sl-mark]:not([data-sl-mark="xmas"]) svg.xm-has-stk>:not(.xm-stk){display:inline!important}' +
    // the preview panel
    '#slf-all{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#0b1f14cc;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);font-family:Inter,system-ui,sans-serif;padding:16px;box-sizing:border-box}' +
    '#slf-all .slf-in{max-width:1240px;margin:0 auto;background:#f6faf1;border-radius:16px;padding:16px;box-shadow:0 20px 60px rgba(0,0,0,.4)}' +
    '#slf-all .slf-top{display:flex;align-items:center;gap:12px;justify-content:space-between;margin:0 0 12px}#slf-all h2{font:600 18px/1.25 Inter,sans-serif;margin:0;color:#24321f}' +
    '#slf-all .slf-top p{margin:2px 0 0;font-size:12.5px;color:#55614f}' +
    '#slf-all .slf-x{flex:none;border:1px solid #c8d6bc;background:#fff;border-radius:8px;padding:8px 14px;font:500 13px Inter,sans-serif;cursor:pointer;color:#24321f}' +
    '#slf-all .slf-halves{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media (max-width:860px){#slf-all .slf-halves{grid-template-columns:1fr}}' +
    '#slf-all .slf-half{border-radius:12px;padding:12px}#slf-all .slf-half>h3{margin:0 0 8px;font:600 11px/1 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--moss)}' +
    '#slf-all .slf-light{background:linear-gradient(180deg,#eef1e2,#dcead0);--mark-grad:radial-gradient(circle at 30% 40%,#84cc69 0%,#5bab46 0%,#45923a 32%,#276522 100%);--mark-shadow:drop-shadow(0 1px 1px rgba(0,0,0,.22)) drop-shadow(0 3px 8px rgba(0,0,0,.16));--sl-snake:#5fbf56;--sl-pat:rgba(26,65,43,.51);--sl-eye:#123320;--sl-pat-solid:#173d27;--sl-check:#5fb246;--sl-tpat:#1e3a24;--moss:#4c7a4f;color:#24321f}' +
    '#slf-all .slf-dark{background:linear-gradient(180deg,#2b7752,#1c5839);color:#eef6ee;--moss:#bfe3b0}' +
    '#slf-all .slf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}' +
    '#slf-all .slf-card{border-radius:10px;padding:34px 12px 10px;background:rgba(255,255,255,.35);display:flex;flex-direction:column;gap:6px;min-width:0}#slf-all .slf-dark .slf-card{background:rgba(0,0,0,.12)}' +
    '#slf-all .slf-card .sl-title{font-size:46px;display:flex;align-items:baseline;white-space:nowrap;margin:0;line-height:1}#slf-all .slf-card .sl-title.slf-sm{font-size:26px;margin-top:14px}' +
    '#slf-all .slf-card b{font:600 13px/1.3 Inter,sans-serif}#slf-all .slf-card small{font-size:11.5px;opacity:.8}' +
    '#slf-all .slf-big{display:flex;justify-content:center;padding:6px 0 4px}#slf-all .slf-big svg{height:118px;width:126px}#slf-all .slf-card svg.snake-s{overflow:visible}#slf-all .slf-card:not([data-logo="xmas"]) .xm-stk{display:none!important}#slf-all .slf-card:not([data-logo="xmas"]) svg.xm-has-stk>:not(.xm-stk){display:inline!important}';
  /* v7.09 New Year logo polish: the party hat a richer champagne gold (it read pale and washed out on the light header;
     same hat, same place - the eye and tongue stay clear), and a small gold year ("2027") over the end of the wordmark,
     inside the title's own box (absolutely placed, so nothing moves). The year comes from --sl-ny-year (set below). */
  css.textContent +=
    ':root{--sl-ph-a:#F3D27C;--sl-ph-b:#C28F2C}' +
    'html[data-sl-mark="newyear"] :is(.sl-header .sl-titletext,.hero-title .sl-titletext,.hero-title .intro-title,.hero-mark){position:relative}' +
    'html[data-sl-mark="newyear"] :is(.sl-header .sl-titletext,.hero-title .sl-titletext,.hero-title .intro-title,.hero-mark)::after{content:var(--sl-ny-year,"");position:absolute;right:.04em;top:.02em;' +
    'font:700 .18em/1 "SL Outfit",Inter,system-ui,sans-serif;letter-spacing:.16em;color:#9A6F1C;-webkit-text-fill-color:currentColor;background:none;text-shadow:none;pointer-events:none;white-space:nowrap}' +
    'html[data-sl-theme="dark"][data-sl-mark="newyear"] .sl-header .sl-titletext::after{color:#E8CF8E}' +
    'html[data-sl-mark="newyear"] :is(.hero-title .sl-titletext,.hero-title .intro-title,.hero-mark)::after{top:.2em;color:#F2DDA0;text-shadow:0 1px 3px rgba(0,0,0,.55)}';
  (D.head || H).appendChild(css);

  var dressed = {}, defsDone = {}, defsSvg = null;
  function defs(id) {
    if (!D.body) return;
    if (!defsSvg) {
      defsSvg = D.createElementNS(NS, "svg"); defsSvg.setAttribute("class", "slf-defs"); defsSvg.setAttribute("aria-hidden", "true");
      defsSvg.setAttribute("style", "position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none");
      defsSvg.innerHTML = "<defs>" + GOLD + "</defs>"; D.body.appendChild(defsSvg);
    }
    if (defsDone[id] || !ART[id] || !ART[id].defs) return;
    defsDone[id] = 1; defsSvg.firstChild.insertAdjacentHTML("beforeend", ART[id].defs);
  }
  function opa(id) { return "opacity:calc(var(--slf-" + id + ",0) * var(--slf-on,1))"; }
  function grp(id, html) { var g = D.createElementNS(NS, "g"); g.setAttribute("class", "slf slf-" + id); g.setAttribute("style", opa(id)); g.innerHTML = html; return g; }
  // puts one festival's pieces into #mark-snake (once); true when it is there
  function dress(id) {
    if (!id || !ART[id]) return false;
    var g = D.getElementById("mark-snake"); if (!g || !D.body) return false;
    if (dressed[id] && g.querySelector(".slf-" + id + ",.slf-done-" + id)) return true;
    var A = ART[id], eye = null, cs = g.getElementsByTagName("circle");
    for (var i = 0; i < cs.length; i++) if (/sl-eye/.test(cs[i].getAttribute("fill") || "")) { eye = cs[i]; break; }
    if (!eye) return false;
    defs(id); dressed[id] = 1;
    if (A.party && window.SL_MARK && SL_MARK.ready) SL_MARK.ready();
    if (A.christmas) xmasArt();
    var head = eye.parentNode, mk = typeof A.mark === "function" ? A.mark() : A.mark;
    if (A.back) head.insertBefore(grp(id, A.back), head.firstChild);
    if (A.head) head.appendChild(grp(id, A.head));
    if (mk) g.appendChild(grp(id, mk));
    if (!A.back && !A.head && !mk) { var m = D.createElementNS(NS, "g"); m.setAttribute("class", "slf-done-" + id); g.appendChild(m); }
    if (id === "anniv") years();
    return true;
  }
  function years() { [].forEach.call(D.querySelectorAll("#mark-snake .slf-years"), function (t) { t.textContent = String(yearsOld()); }); }

  /* Christmas outside the Christmas preview (e.g. ?logo=xmas in July): christmas/xmas.js is what dresses the snake
     during Christmas; when it is not on the page, its own artwork (the first line of xmas.js, XM_ART) is borrowed
     for the hat, so the Christmas logo is always the real one. */
  var xmasAsked = false;
  function xmasArt() {
    var g = D.getElementById("mark-snake"); if (!g || g.querySelector(".xm-hat") || xmasAsked) return;
    if (H.classList.contains("xm") || window.XM) return;   // xmas.js is (being) loaded: it puts the hat in itself
    xmasAsked = true;
    var put = function (ART) {
      if (!ART || !ART.hat || g.querySelector(".xm-hat")) return;
      if (ART.hatDefs && !D.getElementById("xmh-r")) { var ds = D.createElementNS(NS, "svg"); ds.setAttribute("class", "xm-defs"); ds.setAttribute("aria-hidden", "true"); ds.setAttribute("style", "position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none"); ds.innerHTML = "<defs>" + ART.hatDefs + "</defs>"; D.body.appendChild(ds); }
      var e = null, cs = g.getElementsByTagName("circle");
      for (var i = 0; i < cs.length; i++) if (/sl-eye/.test(cs[i].getAttribute("fill") || "")) { e = cs[i]; break; }
      if (!e) return;
      var head = e.parentNode, op = "opacity:var(--xm-hat-o,1)";
      if (ART.snakeShade) { var s = D.createElementNS(NS, "g"); s.setAttribute("class", "xm-snk"); s.setAttribute("style", op); s.innerHTML = ART.snakeShade; head.insertBefore(s, e); }
      if (ART.snakeFace) { var f = D.createElementNS(NS, "g"); f.setAttribute("class", "xm-snk"); f.setAttribute("style", op); f.innerHTML = ART.snakeFace; head.appendChild(f); }
      var t = D.createElementNS(NS, "g"); t.setAttribute("style", op); t.innerHTML = ART.hat; head.appendChild(t);
    };
    if (window.XM_ART) return put(window.XM_ART);
    try {
      fetch(new URL("christmas/xmas.js", location.href).href).then(function (r) { return r.ok ? r.text() : ""; }).then(function (js) {
        var line = js.split("\n", 1)[0];
        if (line.indexOf("window.XM_ART=") === 0) put(JSON.parse(line.slice(14).replace(/;\s*$/, "")));
      }).catch(function () {});
    } catch (e) {}
  }

  /* ================= which logo shows ================= */
  // a logo previewed in this tab (?logo= / SL_LOGO.set): its id, "" for the normal logo, null for none
  function preview() { var f = sGet(SKEY); return f == null ? null : f === "normal" ? "" : ART[f] ? f : null; }
  // today's festival in Lisbon ("" = none). SL_MARK.season() decides between these and the page's own looks.
  function today() { return variantFor(now()); }
  function refresh() {
    var M = window.SL_MARK;
    if (M && M.refresh) M.refresh(); else { var s = preview(); if (s == null) s = today(); if (s) H.setAttribute("data-sl-mark", s); }
    var c = current(); if (c) dress(c);
  }
  function current() { return H.getAttribute("data-sl-mark") || ""; }
  function set(id) {
    if (id == null || id === "auto") sSet(SKEY, null);
    else sSet(SKEY, id === "" || id === "normal" || id === "none" ? "normal" : String(id));
    refresh(); return current();
  }
  // the CSS variables that show festival id on one drawing (SL_MARK.svg uses this)
  function vars(id, o) {
    o = o || {};
    if (id && ART[id]) dress(id);
    var st = "--sl-ph-o:" + (id === "newyear" ? 1 : 0) + ";--xm-hat-o:" + (id === "xmas" ? 1 : 0) + ";--slf-on:1;";
    if (id === "newyear") st += "--sl-ph-w:" + (o.words ? 1 : 0) + ";";
    IDS.forEach(function (k) { st += "--slf-" + k + ":" + (k === id ? 1 : 0) + ";"; });
    return st;
  }
  function svg(id, o) {
    o = o || {};
    return '<svg class="snake-s sl-mark ' + (o.cls || "") + '" viewBox="-23.5 2 156 145.5" style="overflow:visible;' + vars(id, o) + '" aria-hidden="true"><use href="#mark-snake"></use></svg>';
  }
  function tick(id) {
    var t = D.querySelector(".sl-header svg.sl-tick"); if (!t) return "";
    var c = t.cloneNode(true);
    if (id !== "xmas") { var s = c.querySelector(".xm-stk"); if (s) s.remove(); c.classList.remove("xm-has-stk"); }
    c.removeAttribute("id"); return c.outerHTML;
  }
  function wordmark(id, cls) {
    return '<p class="sl-title ' + (cls || "") + '" aria-label="SnakeList"><span class="sl-titletext">' + svg(id) + 'nake<em>List</em></span>' + tick(id) + "</p>";
  }
  function name(id) { var e = entry(id); return e ? e.name : id; }
  // the days this logo really shows next (as the date table decides, overlaps included): "6 Feb - 8 Feb 2027"
  function when(id, t) {
    if (!entry(id)) return "";
    var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], L = lisbon(t == null ? now() : t), n0 = dayNo(L.y, L.m, L.d), run = null, k, n;
    function f(n) { var d = new Date(n * 864e5); return d.getUTCDate() + " " + M[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
    for (k = -45; k < 420; k++) {
      n = n0 + k;
      var on = variantFor(n * 864e5 + 12 * 36e5) === id;   // noon UTC of that day = the same date in Lisbon
      if (on && !run) run = [n, n]; else if (on) run[1] = n;
      else if (run) { if (run[1] >= n0) break; run = null; }
    }
    if (!run) return "no date in the next year";
    var e = entry(id), y = new Date(run[0] * 864e5).getUTCFullYear();
    return (run[0] === run[1] ? f(run[0]) : f(run[0]).replace(/ \d{4}$/, "") + " - " + f(run[1])) + (e.animal && e.animal[y] ? " (Year of the " + e.animal[y] + ")" : "");
  }

  /* ================= the preview panel (?logo=all) ================= */
  function showAll() {
    var old = D.getElementById("slf-all"); if (old) old.remove();
    IDS.forEach(dress);
    var ids = [""].concat(LIST.map(function (f) { return f.id; }).filter(function (id) { return ART[id]; }));
    function cards() {
      return ids.map(function (id) {
        return '<div class="slf-card" data-logo="' + (id || "normal") + '"><div class="slf-big">' + svg(id) + "</div>" + wordmark(id) + wordmark(id, "slf-sm") +
          "<b>" + (id ? name(id) : "Normal logo") + "</b><small>" + (id ? when(id) : "every other day of the year") + "</small></div>";
      }).join("");
    }
    var el = D.createElement("div"); el.id = "slf-all"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "SnakeList festival logos");
    el.innerHTML = '<div class="slf-in"><div class="slf-top"><div><h2>SnakeList festival logos</h2><p>Today (Lisbon): ' + (variantFor(now()) ? name(variantFor(now())) : "normal logo") +
      ". Each one shows by itself on its days; big = desktop header size, small = phone size.</p></div>" +
      '<button type="button" class="slf-x">Close</button></div><div class="slf-halves"><div class="slf-half slf-light"><h3>Light</h3><div class="slf-grid">' + cards() +
      '</div></div><div class="slf-half slf-dark" data-sl-theme="dark"><h3>Dark</h3><div class="slf-grid">' + cards() + "</div></div></div></div>";
    el.querySelector(".slf-x").addEventListener("click", function () { el.remove(); });
    D.addEventListener("keydown", function k(e) { if (e.key === "Escape") { el.remove(); D.removeEventListener("keydown", k); } });
    D.body.appendChild(el);
    return el;
  }

  window.SL_LOGO = {
    v: 1, list: LIST.filter(function (f) { return ART[f.id]; }).map(function (f) { return { id: f.id, name: f.name }; }),
    variantFor: variantFor, lisbonDate: function (t) { var L = lisbon(t == null ? now() : t); return L.y + "-" + ("0" + L.m).slice(-2) + "-" + ("0" + L.d).slice(-2); },
    preview: preview, today: today, current: current, set: set, auto: function () { return set(null); }, refresh: refresh,
    dress: dress, vars: vars, svg: svg, wordmark: wordmark, showAll: showAll, when: when, art: ART,
    now: now   // v7.09: the clock the logos follow (the ?logo-date= test date/time, else the trusted time, else this device's)
  };

  // ?logo=... / ?logo-date=... (remembered for this tab only, then taken out of the address)
  try {
    var u = new URL(location.href), q = u.searchParams.get("logo"), qd = u.searchParams.get("logo-date"), all = false;
    if (qd != null) { sSet(DKEY, /^\d{4}-\d\d-\d\d$/.test(qd) || DT.test(qd) ? qd : null); sSet(DKEY + "-at", DT.test(qd) ? String(Date.now()) : null); }
    if (q != null) { if (q === "all") all = true; else if (q === "auto" || q === "") sSet(SKEY, null); else sSet(SKEY, q === "none" ? "normal" : q); }
    if (q != null || qd != null) { u.searchParams.delete("logo"); u.searchParams.delete("logo-date"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); }
    if (all) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", showAll); else setTimeout(showAll, 0); }
  } catch (e) {}

  /* v7.09: the New Year moment (events/ny-live.js + ny-live.css: the last ten seconds of the year, gentle fireworks at
     midnight and once on a first visit afterwards). Fetched only on the New Year logo's own days (the date table above,
     Lisbon calendar) - never for a ?logo= preview, never on any other day. */
  var nyAsked = false, ME = (D.currentScript && D.currentScript.src) || "";
  function nyLive() {
    if (nyAsked || variantFor(now()) !== "newyear") return;
    nyAsked = true;
    try {
      var base = ME ? ME.replace(/festival-logos\.js.*$/, "") : new URL("events/", location.href).href, q = ME.indexOf("?") > 0 ? ME.slice(ME.indexOf("?")) : "";
      var s = D.createElement("script"); s.src = base + "ny-live.js" + q; s.async = true; (D.head || H).appendChild(s);
    } catch (e) {}
  }
  // the year the New Year look celebrates, for the little "2027" by the wordmark (CSS: --sl-ny-year)
  function nyYear() { var L = lisbon(now()); try { H.style.setProperty("--sl-ny-year", '"' + (L.m === 12 ? L.y + 1 : L.y) + '"'); } catch (e) {} }
  function minute() { refresh(); nyYear(); nyLive(); }   // (not "tick": that name is the wordmark's tick, above)

  minute();
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", refresh);
  // midnight in Lisbon (and a tab that slept) - checked once a minute while the page is open
  setInterval(minute, 60000);
  D.addEventListener("visibilitychange", function () { if (!D.hidden) minute(); });
})();
