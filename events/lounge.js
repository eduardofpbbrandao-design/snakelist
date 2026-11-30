/* SnakeList events preview - the Midnight Lounge (New Year 2026-2027; preview key "newyear").
   The New Year's answer to the Christmas Cabin: a tab beside the Species Checklist that opens a small observatory
   lounge at night - midnight-blue light, gold trim, a 2027 garland, a wall clock counting down to midnight, and
   fireworks over the city outside the big arched window. Fetched by events/newyear.js only while the New Year
   preview is showing; nothing loads for anyone else, and nothing here unlocks anything (a preview).

   It follows the Cabin's patterns (christmas/cabin.js): a tab button (.tab-btn#tab-lounge) after the Cabin's / the
   Species Checklist's, a section placed right after .tabs while the rest of the page steps aside
   (body.sl-lounge-on, events.css), ?tab=lounge in the address (Back closes it), a full-screen switch, Escape, and
   touchable things in the room - each one also a button under the scene, so nothing needs a mouse:
     * the telescope        -> Event info (dates, midnight in your time zone, what the event holds)
     * the display cabinet  -> Collectibles (the New Year badges - inspect each one - and the Christmas collection)
     * the reward table     -> Rewards (the New Year achievements with their progress)
     * the clock            -> the countdown to midnight, in words
   Light by design: the room is one inline SVG drawn once (no images), the fireworks are one canvas
   (EV.nyFireworks) that runs only while the Lounge is on screen and stops with reduce motion; the clock's hands
   move once a second. Its only memory is "fireworks on/off" (localStorage sl-ny-lounge). */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.pub || EV.lounge || !EV.newYear) return;
  var D = document, esc = EV.esc, ic = EV.art.icon, H = D.documentElement, NYF = EV.event("newyear2027");
  var KEY = "sl-ny-lounge", ST = EV.ls.get(KEY, null) || { fw: true };
  function save() { EV.ls.set(KEY, ST); }
  var RM = function () { return EV.reducedMotion(); };
  var L = { root: null, fw: null, t: 0 };

  /* ---------------- the room, drawn once ---------------- */
  function rnd(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/><path d="M17 3l.6 1.4L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.6z" fill="currentColor"/></svg>';
  function sky() {
    var r = rnd(7), st = "";
    for (var i = 0; i < 70; i++) { var x = 380 + r() * 240, y = 62 + r() * 250, a = (.35 + r() * .6).toFixed(2), s = (r() < .15 ? 1.6 : .9).toFixed(1); st += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + s + '" fill="#fff" opacity="' + a + '"/>'; }
    return '<svg class="nl-sky" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs>' +
      '<linearGradient id="nl-skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040818"/><stop offset=".55" stop-color="#121A4A"/><stop offset="1" stop-color="#3A2F73"/></linearGradient></defs>' +
      '<rect x="370" y="50" width="260" height="340" fill="url(#nl-skyg)"/>' + st +
      '<g transform="translate(578 112)"><circle r="17" fill="#F4EEDC"/><circle cx="7" cy="-5" r="15" fill="#0B1236"/></g></svg>';
  }
  function skyline() {
    var r = rnd(3), x = 376, s = "", w = "";
    while (x < 624) { var bw = 14 + r() * 26, bh = 24 + r() * 58, y = 380 - bh; s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '"/>';
      for (var k = 0; k < 4; k++) if (r() < .55) w += '<rect x="' + (x + 3 + r() * (bw - 7)).toFixed(1) + '" y="' + (y + 5 + r() * (bh - 12)).toFixed(1) + '" width="2.4" height="3.2"/>';
      x += bw + 1; }
    return '<g fill="#0A0F2A">' + s + '</g><g fill="#F1DDA8" opacity=".75">' + w + "</g>";
  }
  function pennants() {
    var cols = ["#E6CF97", "#1B2559", "#CDD5E1", "#4B3C8F"], s = "", n = 15;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1), x = 40 + t * 920, y = 26 + Math.sin(t * Math.PI) * 26 + (t > .38 && t < .62 ? -18 : 0), c = cols[i % 4];
      if (t > .38 && t < .62) continue;   // the 2027 plaque is in the middle
      s += '<path d="M' + (x - 13).toFixed(1) + " " + y.toFixed(1) + "L" + (x + 13).toFixed(1) + " " + y.toFixed(1) + "L" + x.toFixed(1) + " " + (y + 30).toFixed(1) + 'Z" fill="' + c + '" stroke="#B8965A" stroke-width="1"/>' +
        (c === "#1B2559" || c === "#4B3C8F" ? '<path d="M' + x.toFixed(1) + " " + (y + 7).toFixed(1) + 'l2 4.5 4.8.4-3.7 3.1 1.2 4.7-4.3-2.6-4.3 2.6 1.2-4.7-3.7-3.1 4.8-.4z" fill="#E6CF97"/>' : "");
    }
    return '<path d="M20 26Q500 92 980 26" fill="none" stroke="#B8965A" stroke-width="1.6" opacity=".8"/>' + s;
  }
  function badgeArt(x, y, r, c1, c2, glyph) {
    return '<g transform="translate(' + x + " " + y + ')"><circle r="' + r + '" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="2"/><circle r="' + (r * .62).toFixed(1) + '" fill="none" stroke="' + c2 + '" stroke-width="1.2" opacity=".7"/>' + (glyph || "") + "</g>";
  }
  function hot(id, label, x, y, inner) {
    // a touchable thing: focusable, with its name shown on hover / focus and a small gold marker
    return '<g class="nl-hot" data-hot="' + id + '" role="button" tabindex="0" aria-label="' + esc(label) + '">' + inner +
      '<g class="nl-pin" transform="translate(' + x + " " + y + ')"><circle r="9" fill="#0A1230" stroke="#E6CF97" stroke-width="2"/><path d="M0-4.6l1.3 3.3 3.3 1.3-3.3 1.3L0 4.6l-1.3-3.3-3.3-1.3 3.3-1.3z" fill="#F1DDA8"/></g>' +
      '<g class="nl-lbl" transform="translate(' + x + " " + (y - 20) + ')"><rect x="' + (-label.length * 3.6 - 10) + '" y="-15" width="' + (label.length * 7.2 + 20) + '" height="24" rx="12" fill="#0A1230" stroke="#E6CF97"/><text y="1.5" text-anchor="middle" font-size="12.5" font-weight="600" fill="#FBF8F1" font-family="Inter,sans-serif">' + esc(label) + "</text></g></g>";
  }
  function room() {
    var ticks = ""; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; ticks += '<line x1="' + (Math.sin(a) * 40).toFixed(1) + '" y1="' + (-Math.cos(a) * 40).toFixed(1) + '" x2="' + (Math.sin(a) * (i % 3 ? 45 : 48)).toFixed(1) + '" y2="' + (-Math.cos(a) * (i % 3 ? 45 : 48)).toFixed(1) + '" stroke="#1B2559" stroke-width="' + (i % 3 ? 1.6 : 3) + '" stroke-linecap="round"/>'; }
    var shelves = badgeArt(98, 214, 14, "#E6CF97", "#B8965A", '<text y="4.5" text-anchor="middle" font-size="11" font-weight="800" fill="#0A1230" font-family="Inter,sans-serif">27</text>') +
      badgeArt(140, 214, 14, "#CDD5E1", "#8E9BAE", '<path d="M4-6A7 7 0 1 0 6 4 5.5 5.5 0 1 1 4-6z" fill="#1B2559"/>') +
      badgeArt(182, 214, 14, "#B9ACEB", "#6E5BB8", '<path d="M0-7l2 5 5 .4-3.8 3.3 1.2 5L0 3.9-4.4 6.7l1.2-5L-7-1.6l5-.4z" fill="#FBF8F1"/>') +
      // the little snake figurine (SnakeList's own S) in its party hat, on a gold plinth
      '<rect x="112" y="300" width="56" height="10" rx="2" fill="#B8965A"/><svg x="114" y="246" width="52" height="56" viewBox="-26 -40 162 188" style="--sl-ph-o:1;--xm-hat-o:0;overflow:visible"><use href="#mark-snake"/></svg>' +
      // a crown and a small trophy on the bottom shelf
      '<path d="M96 382l6-16 9 9 9-13 9 13 9-9 6 16z" fill="#E6CF97" stroke="#B8965A" stroke-width="1.5"/><path d="M150 360h26v6a13 13 0 0 1-26 0z" fill="#CDD5E1" stroke="#8E9BAE"/><rect x="159" y="378" width="8" height="6" fill="#8E9BAE"/><rect x="153" y="384" width="20" height="4" rx="1.5" fill="#CDD5E1"/>';
    return '<svg class="nl-svg" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The Midnight Lounge: a small observatory room at night with a big arched window over a city, fireworks in the sky, a telescope, a display cabinet, a wall clock and a table with rewards"><defs>' +
      '<radialGradient id="nl-wall" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#2A2A6A"/><stop offset=".45" stop-color="#16204D"/><stop offset="1" stop-color="#090F2B"/></radialGradient>' +
      '<linearGradient id="nl-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A1840"/><stop offset="1" stop-color="#07091C"/></linearGradient>' +
      '<linearGradient id="nl-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DDA8"/><stop offset=".5" stop-color="#D4B06A"/><stop offset="1" stop-color="#9C7B42"/></linearGradient>' +
      '<radialGradient id="nl-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F1DDA8" stop-opacity=".55"/><stop offset="1" stop-color="#F1DDA8" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="nl-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#CDD5E1" stop-opacity=".16"/><stop offset=".5" stop-color="#CDD5E1" stop-opacity=".05"/><stop offset="1" stop-color="#B9ACEB" stop-opacity=".14"/></linearGradient></defs>' +
      // the city under the sky, then the wall with the window's arch cut out of it
      skyline() +
      '<path d="M0 0H1000V440H0Z M380 380V180A120 120 0 0 1 620 180V380Z" fill="url(#nl-wall)" fill-rule="evenodd"/>' +
      '<g stroke="#E6CF97" stroke-opacity=".14" stroke-width="1.2" fill="none"><path d="M24 300H356M644 300H976"/><path d="M24 300V430M120 300V430M216 300V430M312 300V430M688 300V430M784 300V430M880 300V430M976 300V430"/></g>' +
      // floor, rug and the window's light on it
      '<rect x="0" y="440" width="1000" height="120" fill="url(#nl-floor)"/><path d="M0 440H1000" stroke="url(#nl-gold)" stroke-width="3"/>' +
      '<path d="M410 446L590 446 660 560 340 560Z" fill="#8E7CD6" opacity=".08"/>' +
      '<ellipse cx="500" cy="500" rx="250" ry="34" fill="#2A2160" stroke="#B8965A" stroke-width="1.5" opacity=".9"/><ellipse cx="500" cy="500" rx="214" ry="24" fill="none" stroke="#E6CF97" stroke-opacity=".35" stroke-dasharray="3 5"/>' +
      // the window: gold arch, mullions, a sill and a velvet bench
      '<g fill="none" stroke="url(#nl-gold)"><path d="M380 382V180A120 120 0 0 1 620 180V382" stroke-width="10"/><path d="M500 64V380M380 262H620" stroke-width="4"/><path d="M398 380V182A102 102 0 0 1 602 182V380" stroke-width="1.5" stroke-opacity=".55"/></g>' +
      '<rect x="366" y="380" width="268" height="12" rx="3" fill="url(#nl-gold)"/>' +
      '<rect x="420" y="410" width="160" height="30" rx="10" fill="#4B3C8F"/><rect x="420" y="410" width="160" height="10" rx="5" fill="#6E5BB8"/><path d="M432 440v14M568 440v14" stroke="#B8965A" stroke-width="4" stroke-linecap="round"/>' +
      // sconces beside the window
      '<circle cx="330" cy="215" r="46" fill="url(#nl-glow)"/><circle cx="670" cy="215" r="46" fill="url(#nl-glow)"/><path d="M322 228h16l-3 10h-10z M662 228h16l-3 10h-10z" fill="url(#nl-gold)"/><path d="M324 228q6-16 12 0z M664 228q6-16 12 0z" fill="#FBF8F1"/>' +
      // the garland and the 2027 plaque
      pennants() +
      '<g transform="translate(500 30)"><rect x="-58" y="-20" width="116" height="40" rx="8" fill="#0A1230" stroke="url(#nl-gold)" stroke-width="3"/><text y="10" text-anchor="middle" font-family="SL Outfit,Inter,sans-serif" font-size="27" font-weight="800" letter-spacing="4" fill="#F1DDA8">2027</text></g>' +
      // the display cabinet (collectibles)
      hot("vitrine", "Collectibles", 140, 96,
        '<rect x="70" y="120" width="140" height="300" rx="8" fill="#140F33" stroke="url(#nl-gold)" stroke-width="4"/><rect x="80" y="130" width="120" height="280" rx="4" fill="#0B1236"/>' +
        '<g stroke="#B8965A" stroke-width="3"><path d="M80 232H200M80 312H200"/></g>' + shelves +
        '<rect x="80" y="130" width="120" height="280" rx="4" fill="url(#nl-glass)"/><path d="M96 140l-10 60M112 140l-22 120" stroke="#fff" stroke-opacity=".14" stroke-width="3"/>' +
        '<rect x="66" y="418" width="148" height="14" rx="3" fill="url(#nl-gold)"/>') +
      // the telescope (event info)
      hot("telescope", "Event info", 296, 236,
        '<g stroke="#B8965A" stroke-width="5" stroke-linecap="round"><path d="M300 344L266 438M300 344L334 438M300 344V438"/></g><circle cx="300" cy="344" r="7" fill="url(#nl-gold)"/>' +
        '<g transform="translate(300 336) rotate(-32)"><rect x="-34" y="-11" width="104" height="22" rx="6" fill="url(#nl-gold)"/><rect x="62" y="-14" width="22" height="28" rx="4" fill="#D4B06A" stroke="#9C7B42"/><rect x="-48" y="-6" width="18" height="12" rx="3" fill="#9C7B42"/><path d="M-20 -11v22M30 -11v22" stroke="#9C7B42" stroke-width="2"/></g>') +
      // the clock (countdown)
      hot("clock", "Countdown", 800, 96,
        '<circle cx="800" cy="176" r="58" fill="url(#nl-gold)"/><circle cx="800" cy="176" r="50" fill="#FBF8F1"/><g transform="translate(800 176)">' + ticks +
        '<g class="nl-hh"><path d="M0 4V-26" stroke="#0A1230" stroke-width="5" stroke-linecap="round"/></g><g class="nl-mh"><path d="M0 6V-38" stroke="#0A1230" stroke-width="3.2" stroke-linecap="round"/></g>' +
        '<g class="nl-sh"><path d="M0 9V-42" stroke="#8E7CD6" stroke-width="1.6" stroke-linecap="round"/></g><circle r="4" fill="#B8965A"/></g>' +
        '<rect x="716" y="246" width="168" height="34" rx="9" fill="#0A1230" stroke="url(#nl-gold)" stroke-width="2"/><text class="nl-cd" x="800" y="268.5" text-anchor="middle" font-family="SL Outfit,Inter,sans-serif" font-size="15" font-weight="700" fill="#F1DDA8"> </text>') +
      // the reward table
      hot("table", "Rewards", 840, 318,
        '<ellipse cx="840" cy="452" rx="56" ry="8" fill="#000" opacity=".3"/><path d="M832 402h16l8 46h-32z" fill="url(#nl-gold)"/><ellipse cx="840" cy="398" rx="78" ry="14" fill="#1B2559" stroke="url(#nl-gold)" stroke-width="3"/>' +
        // a wrapped present, a gold cup and a party hat
        '<rect x="786" y="352" width="44" height="40" rx="3" fill="#4B3C8F"/><rect x="804" y="352" width="8" height="40" fill="#E6CF97"/><rect x="786" y="366" width="44" height="7" fill="#E6CF97"/><path d="M808 352q-14-14-18-2q8 4 18 2q14-14 18-2q-8 4-18 2" fill="none" stroke="#F1DDA8" stroke-width="3"/>' +
        '<path d="M846 340h30v10a15 15 0 0 1-30 0z" fill="url(#nl-gold)"/><path d="M846 344q-9 0-8 8t10 6M876 344q9 0 8 8t-10 6" fill="none" stroke="#D4B06A" stroke-width="3"/><rect x="857" y="364" width="8" height="12" fill="#B8965A"/><rect x="849" y="376" width="24" height="7" rx="2" fill="url(#nl-gold)"/>' +
        '<g transform="translate(895 388) rotate(10)"><path d="M-10 0L0-26 10 0z" fill="#CDD5E1"/><path d="M-6-8L5-17M-9-2L8-12" stroke="#FBF8F1" stroke-width="2"/><circle cy="-27" r="3.5" fill="#FBF8F1"/></g>') +
      "</svg>";
  }

  /* ---------------- the panel ---------------- */
  var FS_ON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var FS_OFF = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function build() {
    if (L.root) return L.root;
    var r = D.createElement("section"); r.id = "sl-lounge"; r.className = "nl sl-ev-t-newyear"; r.hidden = true; r.setAttribute("aria-label", "Midnight Lounge");
    r.innerHTML = '<div class="nl-head"><h2>' + MOON + ' Midnight Lounge</h2><p>New Year 2026&ndash;2027 &middot; <b>Preview</b> &middot; tap the things in the room</p></div>' +
      '<div class="nl-room"><div class="nl-stage">' + sky() + '<div class="nl-fwbox"></div>' + room() +
      '<button type="button" class="nl-fs" aria-label="Full screen" aria-pressed="false">' + FS_ON + "</button></div>" +
      '<div class="nl-ctrl" role="group" aria-label="In the Lounge">' +
      '<button type="button" class="nl-btn" data-act="telescope">' + ic("globe", 17) + "<span>Event info<small>dates and midnight</small></span></button>" +
      '<button type="button" class="nl-btn" data-act="vitrine">' + ic("gem", 17) + "<span>Collectibles<small>inspect your badges</small></span></button>" +
      '<button type="button" class="nl-btn" data-act="table">' + ic("gift", 17) + "<span>Rewards<small>New Year achievements</small></span></button>" +
      '<button type="button" class="nl-btn nl-chip" data-act="fw" aria-pressed="true">' + ic("spark", 17) + "<span>Fireworks<small>outside the window</small></span></button>" +
      '<button type="button" class="nl-btn nl-chip" data-act="play">' + ic("star", 17) + "<span>Midnight moment<small>play it now</small></span></button>" +
      "</div></div>";
    L.root = r;
    r.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act], [data-hot]"); if (b) { act(b.getAttribute("data-act") || b.getAttribute("data-hot")); return; }
      if (e.target.closest(".nl-fs")) setFull(!r.classList.contains("nl-full"));
    });
    r.addEventListener("keydown", function (e) {
      var h = e.target.closest && e.target.closest(".nl-hot");
      if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); act(h.getAttribute("data-hot")); }
      if (e.key === "Escape" && r.classList.contains("nl-full")) { e.stopPropagation(); setFull(false); }
    });
    paintFw();
    return r;
  }
  function setFull(on) {
    var r = L.root; if (!r) return;
    r.classList.toggle("nl-full", on); D.body.classList.toggle("sl-lounge-full", on);
    var b = r.querySelector(".nl-fs"); b.innerHTML = on ? FS_OFF : FS_ON; b.setAttribute("aria-label", on ? "Leave full screen" : "Full screen"); b.setAttribute("aria-pressed", String(on));
  }
  function act(k) {
    if (k === "telescope") info();
    else if (k === "vitrine") collectibles();
    else if (k === "table") rewards();
    else if (k === "clock") countdownSay();
    else if (k === "fw") { ST.fw = !ST.fw; save(); paintFw(); }
    else if (k === "play") EV.newYear.celebrate(true);
  }

  /* ---------------- fireworks outside the window, the clock on the wall ---------------- */
  function paintFw() {
    var r = L.root; if (!r) return;
    var b = r.querySelector('[data-act="fw"]'); b.setAttribute("aria-pressed", String(!!ST.fw));
    var want = !!ST.fw && !r.hidden;
    if (want && !L.fw) L.fw = EV.nyFireworks(r.querySelector(".nl-fwbox"), { rate: 1700, area: function (w, h) {
      // the window's sky in the room's own 1000 x 560 drawing, wherever "meet" puts it in the stage
      var s = Math.min(w / 1000, h / 560), ox = (w - 1000 * s) / 2, oy = (h - 560 * s) / 2;
      return [ox + 405 * s, ox + 595 * s, oy + 80 * s, oy + 290 * s];
    } });
    if (!want && L.fw) { L.fw.stop(); L.fw = null; }
  }
  function left() { return EV.newYear.midnight() - EV.time.display(); }
  function short(ms) {
    if (ms <= 0) return "Happy 2027!";
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, two = function (n) { return (n < 10 ? "0" : "") + n; };
    return (d ? d + "d " : "") + two(h) + ":" + two(m) + ":" + two(x) + " to 2027";
  }
  function clock() {
    var r = L.root; if (!r || r.hidden) return;
    var t = new Date(EV.time.display()), s = t.getSeconds(), m = t.getMinutes() + s / 60, h = t.getHours() % 12 + m / 60;
    var set = function (sel, deg) { var g = r.querySelector(sel); if (g) g.setAttribute("transform", "rotate(" + deg.toFixed(1) + ")"); };
    set(".nl-hh", h * 30); set(".nl-mh", m * 6); set(".nl-sh", s * 6);
    var cd = r.querySelector(".nl-cd"), tx = short(left()); if (cd.textContent !== tx) cd.textContent = tx;
  }

  /* ---------------- the touchable things ---------------- */
  function dlg(id, title, html) { return EV.panel(id, title, html, { cls: "sl-ev-t-newyear nl-dlg" }); }
  function when(x) { return EV.localTime ? EV.localTime(EV.ms(x), { dateStyle: "long" }) : new Date(EV.ms(x)).toDateString(); }
  function info() {
    var z = EV.tzName ? EV.tzName() : "", lf = left();
    var mid = new Date(EV.newYear.midnight());
    dlg("nl-info", "New Year 2026&ndash;2027",
      '<p class="nl-pv">Preview &mdash; the New Year event itself opens on ' + esc(when(NYF.start)) + "; nothing in this preview unlocks anything.</p>" +
      '<dl class="nl-dl"><dt>Midnight</dt><dd>' + esc(mid.toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })) + (z ? " &middot; " + esc(z.replace(/_/g, " ")) + " time" : "") + "</dd>" +
      "<dt>Time left</dt><dd>" + esc(lf > 0 ? EV.clock.spokenMin(lf) : "It is 2027 - Happy New Year!") + "</dd>" +
      "<dt>Event dates</dt><dd>" + esc(when(NYF.start)) + " &ndash; " + esc(when(EV.ms(NYF.end) - 1)) + "</dd></dl>" +
      '<p class="nl-k">What the New Year holds</p><ul class="nl-ul">' + (NYF.free || []).concat(["The Midnight Lounge", "A midnight moment with fireworks"]).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      '<p class="nl-note">Your Christmas rewards, Advent doors and collection stay yours for good.</p>');
  }
  function countdownSay() {
    var lf = left();
    dlg("nl-cd", "Countdown to 2027", '<p class="nl-big">' + esc(short(lf)) + "</p><p>" + esc(lf > 0 ? "Midnight comes in " + EV.clock.spokenMin(lf) + " (" + (EV.tzNote ? EV.tzNote() : "your local time") + ")." : "Happy New Year!") + "</p>");
  }
  var RAR = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };
  var STAT = { earned: "Earned", progress: "In progress", locked: "Not earned yet", coming: "From " + when(NYF.start), gone: "No longer available" };
  function medal(x, big) {
    var s = big ? 120 : 56, cols = x.rar === "rare" || x.rar === "epic" ? ["#FBF0D2", "#E6CF97", "#B8965A"] : x.rar === "uncommon" ? ["#EEEAFB", "#B9ACEB", "#6E5BB8"] : ["#FBF8F1", "#CDD5E1", "#8E9BAE"];
    return '<span class="nl-medal' + (x.status === "earned" ? "" : " nl-dim") + '" style="width:' + s + "px;height:" + s + 'px;background:radial-gradient(circle at 35% 30%,' + cols[0] + "," + cols[1] + " 58%," + cols[2] + ')">' + ic(x.ic, big ? 46 : 22) + "</span>";
  }
  function collectibles(inspect) {
    var it = EV.newYear.rewards(), a = EV.advent && EV.advent.stats ? EV.advent.stats() : null, n = a ? a.covered : 0;
    var d = dlg("nl-col", "Collectibles", "");
    function grid() {
      return '<p class="nl-k">New Year badges</p><div class="nl-grid">' + it.map(function (x) {
        return '<button type="button" class="nl-col" data-inspect="' + esc(x.id) + '">' + medal(x) + "<b>" + esc(x.reward ? x.reward.text.split(" + ")[0] : x.name) + "</b><small>" + esc(STAT[x.status] || "") + "</small></button>";
      }).join("") + "</div>" +
        '<p class="nl-k">From Christmas</p><div class="nl-xm"><p>' + (n ? "You covered <b>" + n + "</b> Advent door" + (n === 1 ? "" : "s") + ". Every reward behind them stays yours." : "Your Christmas collection stays yours for good.") + "</p>" +
        (EV.advent && EV.advent.openInventory ? '<button type="button" class="sl-ny-btn sl-ny-ghost" data-xmcol>' + ic("gift", 15) + "<span>Open my Christmas collection</span></button>" : "") + "</div>";
    }
    function one(id) {
      var x = it.filter(function (y) { return y.id === id; })[0]; if (!x) return grid();
      return '<div class="nl-one">' + medal(x, true) + "<h3>" + esc(x.reward ? x.reward.text.split(" + ")[0] : x.name) + '</h3><p class="nl-rar">' + esc(RAR[x.rar] || "") + " &middot; " + esc(STAT[x.status] || "") + "</p>" +
        "<p>From the achievement <b>" + esc(x.name) + "</b>: " + esc(x.note) + "</p>" +
        (x.status !== "earned" ? '<span class="sl-ny-bar nl-bar" role="progressbar" aria-label="' + esc(x.name) + '" aria-valuemin="0" aria-valuemax="' + x.goal + '" aria-valuenow="' + Math.min(x.have, x.goal) + '"><i style="width:' + Math.round(100 * Math.min(x.have, x.goal) / x.goal) + '%"></i></span><p class="nl-sm">' + Math.min(x.have, x.goal) + " of " + x.goal + "</p>" : "") +
        (x.reward && x.reward.cursor && EV.cursor && EV.cursor.nameOf ? '<p class="nl-sm">Also unlocks the cursor &ldquo;' + esc(EV.cursor.nameOf(x.reward.cursor)) + "&rdquo;.</p>" : "") +
        '<button type="button" class="sl-ny-btn sl-ny-ghost" data-back>' + ic("arrow", 15).replace("<svg ", '<svg style="transform:scaleX(-1)" ') + "<span>All collectibles</span></button></div>";
    }
    var body = d.querySelector(".sl-ev-body");
    function show(id) { body.innerHTML = id ? one(id) : grid(); var f = id && body.querySelector("[data-back]"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
    body.addEventListener("click", function (e) {
      var b = e.target.closest("[data-inspect]"); if (b) { show(b.getAttribute("data-inspect")); return; }
      if (e.target.closest("[data-back]")) { show(null); return; }
      if (e.target.closest("[data-xmcol]")) { d.close(); EV.advent.openInventory(); }
    });
    show(inspect || null);
  }
  function rewards() {
    var it = EV.newYear.rewards(), got = it.filter(function (x) { return x.status === "earned"; }).length;
    dlg("nl-rw", "New Year rewards",
      '<p class="nl-sub">' + got + " of " + it.length + " earned &middot; free for everyone &middot; " + esc(it[0] ? it[0].dates : "") + "</p>" +
      '<ul class="nl-rwl">' + it.map(function (x) {
        var n = Math.min(x.have, x.goal);
        return '<li class="sl-ny-rwi is-' + x.status + " r-" + esc(x.rar) + '"><span class="sl-ny-rwic">' + ic(x.ic, 18) + '</span><span class="sl-ny-rwt"><b>' + esc(x.name) + "</b><small>" + esc(x.note) + "</small>" +
          '<small class="nl-gets">Reward: ' + esc(x.reward ? x.reward.text : "a badge") + '</small><span class="sl-ny-bar" role="progressbar" aria-label="' + esc(x.name) + '" aria-valuemin="0" aria-valuemax="' + x.goal + '" aria-valuenow="' + n + '"><i style="width:' + Math.round(100 * n / x.goal) + '%"></i></span></span>' +
          '<em class="sl-ny-st">' + esc(x.status === "earned" ? "Earned" : n + "/" + x.goal) + "</em></li>";
      }).join("") + "</ul>");
  }

  /* ---------------- the tab ---------------- */
  function tabBtn() {
    var g = D.getElementById("tab-guide"); if (!g) return false;
    var b = D.getElementById("tab-lounge");
    if (!b) {
      b = D.createElement("button"); b.className = "tab-btn nl-tab"; b.id = "tab-lounge"; b.type = "button";
      b.innerHTML = MOON + " Midnight Lounge";
      b.addEventListener("click", function () { open(false); });
      g.parentNode.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest(".tab-btn"); if (t && t.id !== "tab-lounge") close(); });
      window.addEventListener("popstate", function () { var q = new URLSearchParams(location.search).get("tab"); if (q === "lounge" && EV.newYear.active()) open(false); else close(); });
    }
    var after = D.getElementById("tab-cabin") || g;
    if (b.previousElementSibling !== after) after.parentNode.insertBefore(b, after.nextSibling);
    return true;
  }
  function open(push) {
    if (!EV.newYear.active()) return;
    var draw = function () { if (window.__introUnhide && D.querySelector(".sl-root.intro-on") && L.root && !L.root.hidden) try { window.__introUnhide(); } catch (e) {} };
    if (window.__introDone) setTimeout(draw, 0); else D.addEventListener("sl-intro-done", draw, { once: true });
    if (window.XM && XM.cabin && XM.cabin.close) XM.cabin.close();
    var r = build(), tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!r.isConnected || r.previousElementSibling !== tabs) tabs.parentNode.insertBefore(r, tabs.nextSibling);
    r.hidden = false; D.body.classList.add("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.add("nl-active"); b.setAttribute("aria-current", "page"); }
    if (push && new URLSearchParams(location.search).get("tab") !== "lounge") { var u = new URL(location.href); u.searchParams.set("tab", "lounge"); try { history.pushState({ slTab: "lounge" }, "", u.pathname + u.search + u.hash); } catch (e) {} }
    paintFw(); clock();
    if (!L.t) L.t = setInterval(clock, 1000);
    if (push && tabs) tabs.scrollIntoView({ block: "start", behavior: RM() ? "auto" : "smooth" });
  }
  function close() {
    if (!L.root || L.root.hidden) return;
    setFull(false); L.root.hidden = true; D.body.classList.remove("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.remove("nl-active"); b.removeAttribute("aria-current"); }
    if (L.fw) { L.fw.stop(); L.fw = null; }
    clearInterval(L.t); L.t = 0;
    if (new URLSearchParams(location.search).get("tab") === "lounge") { var u = new URL(location.href); u.searchParams.delete("tab"); try { history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {} }
  }
  // the preview switched on / off, or the event over: the tab comes and goes with it
  function sync() {
    var a = EV.newYear.active();
    if (a) { var n = 0; (function t() { if (!tabBtn() && n++ < 40) setTimeout(t, 250); else if (new URLSearchParams(location.search).get("tab") === "lounge" && (!L.root || L.root.hidden)) open(false); })(); }
    else { close(); var b = D.getElementById("tab-lounge"); if (b) b.remove(); if (L.root) L.root.remove(); }
  }
  EV.lounge = { open: open, close: close, sync: sync, info: info, collectibles: collectibles, rewards: rewards, full: setFull, state: function () { return ST; } };
})();
