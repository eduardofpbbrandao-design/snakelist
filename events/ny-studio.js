/* SnakeList - the New Year preview ("New Year 2027 preview", newyear2-p18, 18 Dec 2026).
   Eduardo (18 Dec): "MAKE NEW YEAR LOOK BEAUTIFUL, FESTIVE, ELEGANT AND SPECIAL. Do not simply recolor Christmas."
   One full-screen midnight scene with its own identity - a deep navy sky over SnakeList's forest, stars, hanging lights,
   a gold ribbon, a snake-ringed clock, the SnakeList logo with the gold party hat and 2027, refined fireworks
   (gold / silver / emerald, thin trails, no glow overload) and slim metallic confetti - driven by a SIMULATED clock:
     Countdown (31 Dec 23:58) . Last 10 seconds . Midnight . Fireworks . Greeting . Back to normal (2 Jan)
   Midnight is 00:00 on 1 January 2027 in Lisbon (Europe/Lisbon = GMT in winter = 2027-01-01T00:00:00Z).
   SAFE BY DESIGN: the simulated time lives only in this file. Nothing here reads or writes localStorage /
   sessionStorage, records a visit, notes an achievement or touches Advent claims, rewards or sightings.
   Loaded on demand by events/newyear.js (the "newyear" preview): the card's "New Year preview" button, Settings >
   Previews, or ?ny-preview=countdown|ten|midnight|fireworks|greeting|normal.
   Performance: one canvas; the sky, stars and hills are drawn once per resize into cached bitmaps; particles are capped
   (320 desktop / 160 phone), the device pixel ratio is capped (2 / 1.5), the loop stops while the tab is hidden and
   when the preview closes. Reduced motion (device setting or SnakeList's Calm): no animation loop - still frames. */
(function () {
  "use strict";
  if (window.SL_NY_STUDIO) return;
  var D = document, W = window, H = D.documentElement;
  var MID = Date.UTC(2027, 0, 1, 0, 0, 0);          // midnight in Lisbon, 1 January 2027 (GMT)
  var LIS = "Europe/Lisbon";
  // the scenes: where the simulated clock jumps to (ms from midnight); "normal" is 2 January 2027, 10:00 Lisbon
  var SCENES = [
    { id: "countdown", label: "Countdown", sub: "31 Dec 23:58", at: -120000 },
    { id: "ten", label: "Last 10 seconds", sub: "23:59:50", at: -10400 },
    { id: "midnight", label: "Midnight", sub: "00:00", at: -1200 },
    { id: "fireworks", label: "Fireworks", sub: "00:00:08", at: 8000 },
    { id: "greeting", label: "Greeting", sub: "00:00:24", at: 24000 },
    { id: "normal", label: "Back to normal", sub: "2 Jan", at: Date.UTC(2027, 0, 2, 10, 0, 0) - MID }
  ];
  // phases of the simulated clock (d = simulated time - midnight)
  function phaseOf(d) {
    if (d >= 24 * 3600000) return "normal";   // from 2 January (the scene jumps to 2 Jan 10:00 Lisbon)
    if (d < -10000) return "countdown";
    if (d < 0) return "ten";
    if (d < 6500) return "midnight";
    if (d < 22000) return "fireworks";
    if (d < 70000) return "greeting";
    return "after";
  }
  function rm() { try { return (W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || H.classList.contains("sl-calm"); } catch (e) { return false; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var FMT = {};
  function fmt(t, o, tz) {
    var k = JSON.stringify(o) + "|" + (tz || "");
    try { if (!FMT[k]) FMT[k] = new Intl.DateTimeFormat("en-GB", tz ? Object.assign({ timeZone: tz }, o) : o); return FMT[k].format(new Date(t)); }
    catch (e) { return new Date(t).toUTCString(); }
  }
  function viewerTz() {
    try { var E = W.SL_EVENTS; if (E && E.tzName) return E.tzName() || ""; } catch (e) {}
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------------- the simulated clock ---------------- */
  var simBase = MID - 120000, realBase = 0;
  function perf() { return W.performance && performance.now ? performance.now() : Date.now(); }
  function sim() { return simBase + (perf() - realBase); }
  function jump(ms) { simBase = ms; realBase = perf(); }

  /* ---------------- the markup ---------------- */
  var ROOT = null, CV = null, CX = null, raf = 0, curPhase = "", curScene = "", prevFocus = null, prevScroll = 0, liveEl = null;
  // the hanging lights: three soft catenaries across the top with small warm bulbs
  function garland() {
    var s = "", bulbs = "", w = 1200, rows = [[0, 600, 8, 58, 13], [560, 1200, 8, 52, 12], [-40, 1240, 0, 92, 23]];
    rows.forEach(function (r, ri) {
      var x0 = r[0], x1 = r[1], y = r[2], sag = r[3], n = r[4];
      s += '<path d="M' + x0 + " " + y + " Q" + ((x0 + x1) / 2) + " " + (y + sag * 2) + " " + x1 + " " + y + '"/>';
      for (var i = 1; i < n; i++) {
        var t = i / n, bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1, by = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + sag * 2) + t * t * y;
        var c = (i + ri) % 5 === 2 ? "e" : (i + ri) % 4 === 1 ? "s" : "g";
        bulbs += '<g class="b ' + c + '" style="--d:' + ((i * 0.37 + ri * 0.9) % 3).toFixed(2) + 's" transform="translate(' + bx.toFixed(1) + " " + (by + 2).toFixed(1) + ')"><path d="M0 0v3"/><circle cy="7" r="3.4"/></g>';
      }
    });
    return '<svg class="nys-lights" viewBox="0 0 ' + w + ' 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g class="w">' + s + "</g>" + bulbs + "</svg>";
  }
  // a slim gold ribbon swag with two bows, under the lights
  function ribbon() {
    var bow = function (x, f) {
      return '<g transform="translate(' + x + ' 14) scale(' + f + ' 1)"><path class="rb2" d="M0 0C-16-14-34-10-30 2-26 12-10 8 0 0Z"/><path class="rb" d="M0 0C16-14 34-10 30 2 26 12 10 8 0 0Z"/>' +
        '<path class="rb2" d="M-2 2-12 40-4 35 0 44 3 34 10 38 2 2Z"/><circle class="rk" r="4.2"/></g>';
    };
    return '<svg class="nys-ribbon" viewBox="0 0 1200 70" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="nys-rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4DE9F"/><stop offset=".55" stop-color="#C9A35A"/><stop offset="1" stop-color="#8E6B2E"/></linearGradient></defs>' +
      '<path class="sw" d="M40 14Q320 66 600 18Q880 66 1160 14" /><path class="sw2" d="M40 14Q320 60 600 18Q880 60 1160 14"/>' + bow(40, 1) + bow(600, 1) + bow(1160, -1) + "</svg>";
  }
  // the decorative clock: a gold bezel with a slim snake coiled around it, roman numerals, slim hands
  function clockSvg() {
    var ticks = "", nums = "", R = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    for (var i = 0; i < 60; i++) { var a = i * 6 * Math.PI / 180, big = i % 5 === 0, r1 = big ? 78 : 81, r2 = 85;
      ticks += '<path d="M' + (100 + r1 * Math.sin(a)).toFixed(2) + " " + (100 - r1 * Math.cos(a)).toFixed(2) + "L" + (100 + r2 * Math.sin(a)).toFixed(2) + " " + (100 - r2 * Math.cos(a)).toFixed(2) + '"' + (big ? ' class="bg"' : "") + "/>"; }
    for (var h = 0; h < 12; h++) { var b = h * 30 * Math.PI / 180; nums += '<text x="' + (100 + 66 * Math.sin(b)).toFixed(1) + '" y="' + (100 - 66 * Math.cos(b) + 4.2).toFixed(1) + '">' + R[h] + "</text>"; }
    // the snake: a body following the bezel from about I round to XI, scales as dashes, the head resting by XII
    var body = "M115.8 .2A101 101 0 1 1 77.3 1.6";
    return '<svg class="nys-clock" viewBox="-10 -10 220 220" aria-hidden="true"><defs>' +
      '<radialGradient id="nys-face" cx=".45" cy=".38" r=".75"><stop offset="0" stop-color="#1B2C5C"/><stop offset=".7" stop-color="#0E1A3D"/><stop offset="1" stop-color="#08112A"/></radialGradient>' +
      '<linearGradient id="nys-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E3A8"/><stop offset=".45" stop-color="#D2AE62"/><stop offset=".7" stop-color="#9C7836"/><stop offset="1" stop-color="#E8CC86"/></linearGradient>' +
      '<linearGradient id="nys-snk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F9E6E"/><stop offset=".5" stop-color="#1F7A55"/><stop offset="1" stop-color="#3DAE7B"/></linearGradient></defs>' +
      '<circle cx="100" cy="100" r="97" fill="url(#nys-gold)"/><circle cx="100" cy="100" r="91" fill="#0A1430"/><circle cx="100" cy="100" r="89" fill="url(#nys-face)"/>' +
      '<circle cx="100" cy="100" r="86.5" fill="none" stroke="#E2C98F" stroke-opacity=".35" stroke-width=".6"/>' +
      '<g class="tk">' + ticks + '</g><g class="nm">' + nums + "</g>" +
      '<text class="brand" x="100" y="132">SNAKELIST</text>' +
      '<g class="snk"><path class="sb" d="' + body + '"/><path class="ss" d="' + body + '"/><path class="sl" d="' + body + '"/>' +
      '<g transform="translate(95.6 -1.2) rotate(-3) scale(.82)"><path class="sh" d="M-18 2.4C-14-3.6-6-5.6 1-4.4 6.6-3.4 9.4-.4 9.4 1.6 9.4 3.8 6.4 6.4 1 7-6 7.8-14 7-18 2.4Z"/><circle class="se" cx="2.2" cy=".6" r="1.6"/><circle cx="2.6" cy=".2" r=".5" fill="#fff"/><path class="st" d="M9.2 2.4 13.6 2.2M13.6 2.2 16 .6M13.6 2.2 16 3.8"/></g></g>' +
      '<g class="hands"><path class="hh" d="M100 100V52"/><path class="hm" d="M100 100V30"/><path class="hs" d="M100 114V24"/><circle cx="100" cy="100" r="4.6" fill="url(#nys-gold)"/><circle cx="100" cy="100" r="1.6" fill="#0A1430"/></g>' +
      '<g class="ten"><text class="tn" x="100" y="121">10</text></g></svg>';
  }
  function logoHtml() {
    // the SnakeList logo, unchanged: the header's own wordmark (cloned) with the gold party hat, plus a 2027 accent
    var t = D.querySelector(".sl-header .sl-title .sl-titletext") || D.querySelector(".sl-titletext");
    var inner = "";
    if (t) {
      var c = t.cloneNode(true);
      [].forEach.call(c.querySelectorAll(".xm-snowcap,.xm-sim,[class*='xm-sim']"), function (x) { if (x !== c) x.remove(); });
      c.className = "sl-titletext"; c.removeAttribute("id");
      var s = c.querySelector("svg.snake-s"); if (s) s.setAttribute("style", "overflow:visible;--sl-ph-o:1;--xm-hat-o:0;--sl-ph-w:0;--sl-ph-a:#F3D27C;--sl-ph-b:#C28F2C");
      inner = c.outerHTML;
    } else inner = '<span class="sl-titletext">' + (W.SL_MARK && SL_MARK.svg ? SL_MARK.svg({ hat: "newyear" }) : "S") + "nake<em>List</em></span>";
    return '<div class="nys-logo" aria-hidden="true">' + inner + '<span class="nys-yr">2027</span></div>';
  }
  function build() {
    var r = D.createElement("div"); r.id = "sl-nys"; r.className = "sl-nys"; r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-labelledby", "nys-title");
    r.innerHTML = '<canvas class="nys-cv" aria-hidden="true"></canvas><div class="nys-glow" aria-hidden="true"></div>' + ribbon() + garland() +
      '<div class="nys-top"><p class="nys-chip"><span>Preview</span> Simulated time &middot; nothing is recorded or awarded</p>' +
      '<button type="button" class="nys-x" data-nys-close aria-label="Close the New Year preview"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<main class="nys-stage">' + logoHtml() +
      '<h2 id="nys-title" class="nys-sr">New Year 2027 preview</h2>' +
      '<div class="nys-centre"><div class="nys-clockwrap">' + clockSvg() + '</div>' +
      '<div class="nys-info">' +
        '<p class="nys-k" data-k>Countdown to 2027</p>' +
        '<div class="nys-cd" data-cd><span class="u"><b data-h>00</b><i>hours</i></span><span class="c">:</span><span class="u"><b data-m>00</b><i>minutes</i></span><span class="c">:</span><span class="u"><b data-s>00</b><i>seconds</i></span></div>' +
        '<div class="nys-yr2" aria-hidden="true"><span class="o">2026</span><span class="n">2027</span></div>' +
        '<p class="nys-hny" data-hny>Happy New Year!</p>' +
        '<p class="nys-where" data-where></p>' +
      "</div></div>" +
      '<div class="nys-card" data-card><p class="nys-card-k">From all of us at SnakeList</p><p class="nys-card-h">Happy New Year 2027!</p>' +
        "<p>Thank you for exploring snakes with SnakeList in 2026. May 2027 bring you many new sightings &mdash; and many new species on your list.</p>" +
        '<button type="button" class="nys-btn nys-primary" data-nys-close>Back to SnakeList</button></div>' +
      '<div class="nys-normal" data-normal><p class="nys-k">2 January 2027</p><p class="nys-card-h">Back to everyday SnakeList</p>' +
        "<p>The fireworks are over and the decorations come down. The New Year logo &mdash; the party hat and the 2027 &mdash; stays until the end of today; from 3 January SnakeList looks just as it does the rest of the year.</p>" +
        '<button type="button" class="nys-btn nys-primary" data-nys-close>Close the preview</button></div>' +
      "</main>" +
      '<nav class="nys-bar" aria-label="Simulated time"><p class="nys-now" data-now aria-hidden="true"></p><div class="nys-scenes" role="group" aria-label="Jump to a moment">' +
      SCENES.map(function (s) { return '<button type="button" class="nys-sc" data-sc="' + s.id + '" aria-pressed="false"><b>' + esc(s.label) + "</b><small>" + esc(s.sub) + "</small></button>"; }).join("") +
      '</div></nav><p class="nys-sr" aria-live="polite" data-live></p>';
    return r;
  }

  /* ---------------- the sky, stars and hills (cached bitmaps) ---------------- */
  var w = 0, h = 0, dpr = 1, phone = false, SKY = null, HILLS = null, TW = [], stars = [], DAY = false;
  function seeded(n) { var s = n; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function resize() {
    if (!CV) return;
    var r = ROOT.getBoundingClientRect(); w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    phone = w < 600 || h < 500;
    dpr = Math.min(W.devicePixelRatio || 1, phone ? 1.5 : 2);
    CV.width = Math.round(w * dpr); CV.height = Math.round(h * dpr); CV.style.width = w + "px"; CV.style.height = h + "px";
    CX = CV.getContext("2d");
    SKY = paintSky(); HILLS = paintHills();
    draw(true);
  }
  function off() { var c = D.createElement("canvas"); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); var x = c.getContext("2d"); x.scale(dpr, dpr); return [c, x]; }
  function paintSky() {
    var o = off(), c = o[1], rnd = seeded(7);
    var g = c.createLinearGradient(0, 0, 0, h);
    if (DAY) {   // 2 January: a clear winter morning over the same forest
      g.addColorStop(0, "#8FB0CF"); g.addColorStop(.55, "#C9D6DF"); g.addColorStop(.85, "#EADBC0"); g.addColorStop(1, "#F1E2C6");
      c.fillStyle = g; c.fillRect(0, 0, w, h); stars = []; TW = [];
      var sg = c.createRadialGradient(w * .2, h * .8, 0, w * .2, h * .8, h * .6); sg.addColorStop(0, "rgba(255,236,200,.55)"); sg.addColorStop(1, "rgba(255,236,200,0)"); c.fillStyle = sg; c.fillRect(0, 0, w, h);
      return o[0];
    }
    g.addColorStop(0, "#040817"); g.addColorStop(.45, "#0A1431"); g.addColorStop(.78, "#13234B"); g.addColorStop(1, "#1C2F58");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // a soft band of the Milky Way, very faint
    c.save(); c.translate(w * .5, h * .35); c.rotate(-.42);
    var mg = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * .55); mg.addColorStop(0, "rgba(150,170,220,.10)"); mg.addColorStop(1, "rgba(150,170,220,0)");
    c.scale(1, .16); c.fillStyle = mg; c.beginPath(); c.arc(0, 0, Math.max(w, h) * .55, 0, Math.PI * 2); c.fill(); c.restore();
    // the moon: a small crescent with a quiet halo, upper right
    var mx = w * (phone ? .82 : .86), my = h * (phone ? .2 : .2), mr = phone ? 13 : 18;
    var hg = c.createRadialGradient(mx, my, mr, mx, my, mr * 7); hg.addColorStop(0, "rgba(226,214,180,.16)"); hg.addColorStop(1, "rgba(226,214,180,0)");
    c.fillStyle = hg; c.beginPath(); c.arc(mx, my, mr * 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#F2E9CF"; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#0B1533"; c.beginPath(); c.arc(mx + mr * .45, my - mr * .25, mr * .9, 0, Math.PI * 2); c.fill();
    // stars: many faint, a few bright; some of them twinkle (drawn each frame)
    var n = Math.round((w * h) / (phone ? 3400 : 2600)); n = Math.min(n, phone ? 170 : 420);
    stars = []; TW = [];
    for (var i = 0; i < n; i++) {
      var x = rnd() * w, y = rnd() * h * .78, m = rnd(), r = m > .97 ? 1.5 : m > .85 ? 1.05 : .65, a = .25 + rnd() * .6 * (1 - y / (h * .9));
      if (m > .93 && TW.length < (phone ? 14 : 28)) { TW.push({ x: x, y: y, r: r + .25, a: a + .2, p: rnd() * 6.28, s: .6 + rnd() * 1.4 }); continue; }
      c.fillStyle = (m > .9 ? "rgba(255,244,214," : "rgba(214,222,240,") + a.toFixed(2) + ")"; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    return o[0];
  }
  function paintHills() {
    // SnakeList's forest at the horizon: two layers of wooded hills, a lake with the sky in it
    var o = off(), c = o[1], rnd = seeded(31), base = h * (phone ? .86 : .84);
    function layer(y0, amp, col, trees, seed) {
      // a wooded ridge: a smooth hill line, then a crowd of conifers and rounded broadleaf crowns standing on it
      var r = seeded(seed), ys = [], x;
      for (x = 0; x <= w + 8; x += 4) ys.push(y0 - amp * (.5 + .5 * Math.sin(x / (w * .23) + seed)) - amp * .35 * Math.sin(x / (w * .07) + seed * 2));
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (x = 0; x < ys.length; x++) c.lineTo(x * 4, ys[x]); c.lineTo(w, h); c.closePath(); c.fill();
      if (!trees) return;
      for (x = -6; x < w + 8; x += 3 + r() * 5) {
        var gy = ys[Math.max(0, Math.min(ys.length - 1, Math.round(x / 4)))] + 2, th = trees * (.55 + r() * .9);
        if (r() < .62) { var tw = th * (.32 + r() * .12); c.beginPath(); c.moveTo(x - tw, gy); c.lineTo(x - tw * .55, gy - th * .45); c.lineTo(x - tw * .8, gy - th * .45); c.lineTo(x, gy - th); c.lineTo(x + tw * .8, gy - th * .45); c.lineTo(x + tw * .55, gy - th * .45); c.lineTo(x + tw, gy); c.fill(); }
        else { var cr = th * (.3 + r() * .12); c.beginPath(); c.arc(x, gy - cr * 1.1, cr, 0, 6.283); c.arc(x + cr * .7, gy - cr * .7, cr * .8, 0, 6.283); c.arc(x - cr * .7, gy - cr * .6, cr * .75, 0, 6.283); c.fill(); c.fillRect(x - cr, gy - cr * .7, cr * 2, cr * .7); }
      }
    }
    var K = DAY ? ["#7E9A8C", "#3F6A52", "#9DB8C8", "#C9D9DF", "#2C5440", "#23463A"] : ["#0D1D33", "#0A1826", "#14274A", "#060D1C", "#07121F", "#050C17"];
    layer(base - h * .03, h * .05, K[0], 0, 3);
    layer(base, h * .035, K[1], phone ? 16 : 22, 5);
    // the lake
    var lg = c.createLinearGradient(0, base + 6, 0, h); lg.addColorStop(0, K[2]); lg.addColorStop(1, K[3]);
    c.fillStyle = lg; c.fillRect(0, base + 6, w, h - base);
    layer(base + 10, h * .012, K[4], phone ? 7 : 9, 9);
    c.fillStyle = K[5]; c.fillRect(0, base + 16 + h * .012, w, h);
    // the moon's path on the water
    rnd();
    return o[0];
  }

  /* ---------------- fireworks + confetti ---------------- */
  var P = [], R = [], C = [], lastLaunch = 0, lastT = 0, fwStats = { bursts: 0, peak: 0 };
  var COL = { gold: ["#F6DC9C", "#E9C46E", "#FFF2CC"], silver: ["#E8EDF5", "#C9D1DC", "#FFFFFF"], emerald: ["#5CCB95", "#3FAE7C", "#BDEFD5"], champagne: ["#FBF0D2", "#EAD7A6", "#FFFFFF"] };
  var KINDS = ["peony", "willow", "ring", "peony", "willow"];
  function cap() { return phone ? 160 : 320; }
  function launch(kind, colour, xf) {
    // mostly to the sides, so the bursts frame the words instead of sitting on them
    var side = Math.random(), x = w * (xf != null ? xf : side < .4 ? .08 + Math.random() * .27 : side < .8 ? .65 + Math.random() * .27 : .35 + Math.random() * .3), ty = h * ((phone ? .16 : .12) + Math.random() * .22);
    R.push({ x: x, y: h * .86, vx: (Math.random() - .5) * 18, vy: -(h * .86 - ty) / .95, ty: ty, tr: [], kind: kind || KINDS[(Math.random() * KINDS.length) | 0], col: colour || ["gold", "silver", "emerald", "champagne", "gold"][(Math.random() * 5) | 0] });
  }
  function burst(r) {
    fwStats.bursts++;
    var room = cap() - P.length; if (room < 12) return;
    var cols = COL[r.col], n, sp = Math.min(w, h) * (phone ? .30 : .26), i, a;
    if (r.kind === "ring") { n = Math.min(room, phone ? 28 : 40); for (i = 0; i < n; i++) { a = i / n * 6.283; P.push(part(r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp * .62, cols, 1.6, 1.15, 0)); } }
    else if (r.kind === "willow") { n = Math.min(room, phone ? 34 : 56); for (i = 0; i < n; i++) { a = Math.random() * 6.283; var v = sp * (.35 + Math.random() * .55); P.push(part(r.x, r.y, Math.cos(a) * v, Math.sin(a) * v - sp * .1, COL.gold, 2.9, 1.2, 1)); } }
    else { n = Math.min(room, phone ? 40 : 64); for (i = 0; i < n; i++) { a = i / n * 6.283 + Math.random() * .1; var v2 = sp * (.75 + Math.random() * .25); P.push(part(r.x, r.y, Math.cos(a) * v2, Math.sin(a) * v2, cols, 1.8, 1.3, 0)); } }
    FL.push({ x: r.x, y: r.y, a: 1, c: cols[0] });
  }
  var FL = [];
  function part(x, y, vx, vy, cols, life, size, kind) { return { x: x, y: y, px: x, py: y, vx: vx, vy: vy, c: cols[(Math.random() * cols.length) | 0], l: life * (.8 + Math.random() * .3), L: life, s: size, k: kind, h: [] }; }
  function confetti(n) {
    var cols = ["#E9C46E", "#F6DC9C", "#D6DDE8", "#FFFFFF", "#3FAE7C", "#B8965A"];
    for (var i = 0; i < n; i++) C.push({ x: Math.random() * w, y: -20 - Math.random() * h * .6, vy: 28 + Math.random() * 34, vx: (Math.random() - .5) * 14, r: Math.random() * 6.28, vr: (Math.random() - .5) * 5, f: Math.random() * 6.28, c: cols[(Math.random() * cols.length) | 0], s: Math.random() < .7 ? 0 : 1, len: 6 + Math.random() * 6 });
  }
  function step(dt, ph) {
    var g = h * .22;
    for (var i = R.length - 1; i >= 0; i--) {
      var r = R[i]; r.tr.push(r.x, r.y); while (r.tr.length > 4 && Math.abs(r.tr[1] - r.y) > 64) r.tr.splice(0, 2);   // a short tail, whatever the frame rate
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += g * .55 * dt;
      if (r.y <= r.ty || r.vy >= -20) { burst(r); R.splice(i, 1); }
    }
    for (var j = P.length - 1; j >= 0; j--) {
      var p = P[j]; p.h.push(p.x, p.y); if (p.h.length > (p.k === 1 ? 20 : 12)) p.h.splice(0, 2);
      var drag = p.k === 1 ? .6 : 1.5;
      p.vx -= p.vx * drag * dt; p.vy -= p.vy * drag * dt; p.vy += g * (p.k === 1 ? .55 : .35) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
      if (p.k === 2 && p.l < p.L * .55 && P.length < cap() - 4) { p.k = 0; for (var q = 0; q < 4; q++) { var a = q * 1.571 + .78; P.push(part(p.x, p.y, Math.cos(a) * w * .05, Math.sin(a) * w * .05, [p.c], .6, .8, 0)); } }
      if (p.l <= 0) P.splice(j, 1);
    }
    for (var f = FL.length - 1; f >= 0; f--) { FL[f].a -= dt * 1.6; if (FL[f].a <= 0) FL.splice(f, 1); }
    for (var k = C.length - 1; k >= 0; k--) {
      var c = C[k]; c.f += dt * 3; c.r += c.vr * dt; c.x += (c.vx + Math.sin(c.f) * 14) * dt; c.y += c.vy * dt;
      if (c.y > h + 20) { if (ph === "midnight" || ph === "fireworks") { c.y = -20; c.x = Math.random() * w; } else C.splice(k, 1); }
    }
    fwStats.peak = Math.max(fwStats.peak, P.length);
  }
  function drawParticles(c) {
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    for (var f = 0; f < FL.length; f++) { var fl = FL[f], rg = c.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, 70); rg.addColorStop(0, "rgba(255,240,205," + (.3 * fl.a).toFixed(3) + ")"); rg.addColorStop(1, "rgba(255,240,205,0)"); c.fillStyle = rg; c.fillRect(fl.x - 70, fl.y - 70, 140, 140); }
    for (var i = 0; i < R.length; i++) {
      var r = R[i], t = r.tr; if (t.length < 4) continue;
      var lg = c.createLinearGradient(t[0], t[1], r.x, r.y); lg.addColorStop(0, "rgba(255,236,196,0)"); lg.addColorStop(1, "rgba(255,236,196,.5)");
      c.strokeStyle = lg; c.lineWidth = 1.2; c.beginPath(); c.moveTo(t[0], t[1]); for (var k = 2; k < t.length; k += 2) c.lineTo(t[k], t[k + 1]); c.lineTo(r.x, r.y); c.stroke();
      c.fillStyle = "#FFF4DA"; c.beginPath(); c.arc(r.x, r.y, 1.5, 0, 6.283); c.fill();
    }
    for (var j = 0; j < P.length; j++) {
      var p = P[j], a = Math.max(0, Math.min(1, p.l / p.L)), hh = p.h;
      c.globalAlpha = a * (p.k === 1 ? .8 : 1); c.strokeStyle = p.c; c.lineWidth = p.s;
      if (hh.length >= 4) { c.beginPath(); c.moveTo(hh[0], hh[1]); for (var m = 2; m < hh.length; m += 2) c.lineTo(hh[m], hh[m + 1]); c.lineTo(p.x, p.y); c.stroke(); }
      c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.s * .95, 0, 6.283); c.fill();
      if (a > .55 && (j & 3) === 0) { c.fillStyle = "#FFFFFF"; c.globalAlpha = (a - .55) * 1.6; c.fillRect(p.x - .7, p.y - .7, 1.4, 1.4); }
    }
    c.restore();
  }
  function drawConfetti(c) {
    for (var i = 0; i < C.length; i++) {
      var q = C[i]; c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.fillStyle = q.c; c.globalAlpha = .9;
      if (q.s) { c.scale(1, Math.abs(Math.cos(q.f)) * .8 + .2); c.beginPath(); c.arc(0, 0, 2.6, 0, 6.283); c.fill(); }
      else { c.scale(Math.abs(Math.cos(q.f)) * .9 + .1, 1); c.fillRect(-1.3, -q.len / 2, 2.6, q.len); }
      c.restore();
    }
  }
  function drawTwinkles(c, t) {
    for (var i = 0; i < TW.length; i++) {
      var s = TW[i], a = s.a * (.55 + .45 * Math.sin(t * .001 * s.s + s.p));
      c.fillStyle = "rgba(255,246,222," + a.toFixed(3) + ")"; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.283); c.fill();
      if (s.r > 1.2) { c.globalAlpha = a * .5; c.fillRect(s.x - 3.5, s.y - .3, 7, .6); c.fillRect(s.x - .3, s.y - 3.5, .6, 7); c.globalAlpha = 1; }
    }
  }
  function draw(still) {
    if (!CX || !SKY) return;
    var c = CX; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(SKY, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTwinkles(c, still ? 1500 : perf());
    drawParticles(c);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(HILLS, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawConfetti(c);
  }
  // reduced motion: a still picture of the show (a few bursts frozen at their best moment)
  function stillShow(ph) {
    P = []; R = []; C = []; FL = [];
    if (ph === "midnight" || ph === "fireworks" || ph === "greeting") {
      var spots = phone ? [[.3, .22, "gold"], [.72, .3, "silver"]] : [[.24, .22, "gold"], [.5, .14, "emerald"], [.77, .26, "silver"]];
      spots.forEach(function (s, i) { var r = { x: w * s[0], y: h * s[1], kind: i === 1 ? "ring" : "peony", col: s[2] }; burst(r); });
      for (var k = 0; k < 18; k++) step(.05, ph);
      FL = []; confetti(phone ? 16 : 30); C.forEach(function (q) { q.y = Math.random() * h * .8; });
    }
    draw(true);
  }

  /* ---------------- the loop: the simulated clock drives everything ---------------- */
  function cdParts(left) { var s = Math.ceil(left / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60); return [pad(hh), pad(mm), pad(s % 60)]; }
  var lastSec = -1, handAt = -1;
  function frame() {
    raf = 0; if (!ROOT) return;
    var t = sim(), d = t - MID, ph = phaseOf(d), n = perf(), dt = lastT ? Math.min(.05, (n - lastT) / 1000) : .016; lastT = n;
    setPhase(ph, d);
    ui(t, d, ph);
    if (!rm()) {
      // launches: a salvo at midnight, a steady show, then a gentle tail during the greeting
      var gap = ph === "midnight" ? 520 : ph === "fireworks" ? 640 : ph === "greeting" ? (d < 40000 ? 1500 : 3200) : 0;
      if (gap && n - lastLaunch > gap && P.length < cap() - 40) { lastLaunch = n; launch(); if (ph !== "greeting" && Math.random() < .35) launch(); }
      step(dt, ph); draw(false);
    }
    if (!D.hidden && !rm()) raf = requestAnimationFrame(frame);
    else if (rm()) raf = setTimeout(frame, 250);
  }
  function kick() { if (raf) { cancelAnimationFrame(raf); clearTimeout(raf); raf = 0; } lastT = 0; frame(); }
  function setPhase(ph, d) {
    if (ph === curPhase) return;
    var was = curPhase; curPhase = ph;
    ROOT.setAttribute("data-phase", ph);
    // the scene buttons follow the clock
    var sc = ph === "after" ? "greeting" : ph;
    curScene = sc;
    [].forEach.call(ROOT.querySelectorAll("[data-sc]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-sc") === sc)); });
    if (ph === "midnight" && was !== "midnight" && !rm()) {
      // the first salvo, and the confetti begins
      [.3, .5, .7].forEach(function (x, i) { setTimeout(function () { if (ROOT) launch(i === 1 ? "ring" : "peony", i === 1 ? "silver" : "gold", x); }, 160 + i * 240); });
      confetti(phone ? 36 : 70);
    }
    if ((ph === "fireworks" || ph === "greeting") && !C.length && !rm()) confetti(phone ? 26 : 50);
    if (ph === "countdown" || ph === "ten" || ph === "normal") { P = []; R = []; C = []; FL = []; }
    var day = ph === "normal"; if (day !== DAY) { DAY = day; SKY = paintSky(); HILLS = paintHills(); }
    if (rm()) stillShow(ph);
    var say = { countdown: "Simulated time: 23:58 on 31 December in Lisbon. The countdown to 2027.", ten: "The last ten seconds before midnight.", midnight: "Midnight in Lisbon. Happy New Year 2027!",
      fireworks: "Fireworks over the forest.", greeting: "Happy New Year 2027! Thank you for exploring snakes with SnakeList.", after: "The celebration settles.", normal: "2 January 2027: SnakeList is back to its everyday look." }[ph];
    if (liveEl && say) liveEl.textContent = say;
  }
  function ui(t, d, ph) {
    var sec = Math.floor(t / 1000);
    // the clock's hands (Lisbon time; the second hand moves once a second, like a real clock)
    if (sec !== handAt) {
      handAt = sec;
      var lis = fmt(t, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }, LIS).split(":").map(Number);
      var hh = ROOT.querySelector(".nys-clock .hh"), hm = ROOT.querySelector(".nys-clock .hm"), hs = ROOT.querySelector(".nys-clock .hs");
      if (hh) { hh.setAttribute("transform", "rotate(" + ((lis[0] % 12) * 30 + lis[1] * .5) + " 100 100)"); hm.setAttribute("transform", "rotate(" + (lis[1] * 6 + lis[2] * .1) + " 100 100)"); hs.setAttribute("transform", "rotate(" + lis[2] * 6 + " 100 100)"); }
      var now = ROOT.querySelector("[data-now]");
      if (now) now.innerHTML = "<span>Simulated time</span> " + esc(fmt(t, { weekday: "short", day: "numeric", month: "short", year: "numeric" }, LIS)) + " &middot; <b>" + esc(fmt(t, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }, LIS)) + "</b> Lisbon";
    }
    if (sec === lastSec) return; lastSec = sec;
    var left = Math.max(0, MID - t), p = cdParts(left);
    ROOT.querySelector("[data-h]").textContent = p[0]; ROOT.querySelector("[data-m]").textContent = p[1]; ROOT.querySelector("[data-s]").textContent = p[2];
    var k = ROOT.querySelector("[data-k]");
    k.textContent = ph === "countdown" ? "Countdown to 2027" : ph === "ten" ? "Ten seconds to 2027" : ph === "normal" ? "2 January 2027" : "1 January 2027 · Midnight in Lisbon";
    var tn = ROOT.querySelector(".nys-clock .tn"); if (tn) { var n10 = Math.ceil(left / 1000); tn.textContent = n10 > 0 ? n10 : ""; }
    var where = ROOT.querySelector("[data-where]"), z = viewerTz(), loc = "";
    if (z && z !== LIS) { var a = fmt(MID, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", day: "numeric", month: "short" }, z), b = fmt(MID, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", day: "numeric", month: "short" }, LIS); if (a !== b) loc = " That is " + a + " on your clock (" + z.split("/").pop().replace(/_/g, " ") + ")."; }
    where.textContent = ph === "normal" ? "" : "Midnight in Lisbon: 00:00 GMT on Friday 1 January 2027." + loc;
  }

  /* ---------------- open / close ---------------- */
  function key(e) {
    if (!ROOT) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === "Tab") {
      var f = [].slice.call(ROOT.querySelectorAll("button")).filter(function (b) { return b.offsetParent !== null && getComputedStyle(b).visibility !== "hidden"; });
      if (!f.length) return; var i = f.indexOf(D.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1) + (i < 0 ? 1 : 0)) % f.length].focus();
    }
  }
  function vis() { if (!D.hidden && ROOT) kick(); }
  function goto(id) {
    var s = SCENES.filter(function (x) { return x.id === id; })[0] || SCENES[0];
    P = []; R = []; C = []; FL = [];
    jump(MID + s.at); curPhase = ""; lastSec = -1; handAt = -1;
    if (s.id === "fireworks" || s.id === "greeting") { ROOT.classList.add("nys-jump"); setTimeout(function () { if (ROOT) ROOT.classList.remove("nys-jump"); }, 60); }
    kick();
  }
  function open(scene) {
    if (ROOT) { goto(scene || "countdown"); return ROOT; }
    prevFocus = D.activeElement; prevScroll = W.scrollY;
    ROOT = build(); D.body.appendChild(ROOT); H.classList.add("sl-nys-open");
    if (rm()) ROOT.classList.add("nys-still");
    CV = ROOT.querySelector(".nys-cv"); liveEl = ROOT.querySelector("[data-live]");
    ROOT.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sc]"); if (b) { goto(b.getAttribute("data-sc")); return; }
      if (e.target.closest("[data-nys-close]")) close();
    });
    D.addEventListener("keydown", key, true); D.addEventListener("visibilitychange", vis); W.addEventListener("resize", resize);
    resize(); goto(scene || "countdown");
    requestAnimationFrame(function () { if (ROOT) ROOT.classList.add("in"); });
    ROOT.setAttribute("tabindex", "-1"); try { ROOT.focus({ preventScroll: true }); } catch (e) {}
    return ROOT;
  }
  function close() {
    if (!ROOT) return;
    var r = ROOT; ROOT = null;
    if (raf) { cancelAnimationFrame(raf); clearTimeout(raf); raf = 0; }
    P = []; R = []; C = []; FL = []; curPhase = ""; DAY = false; CX = null; CV = null; SKY = null; HILLS = null;
    D.removeEventListener("keydown", key, true); D.removeEventListener("visibilitychange", vis); W.removeEventListener("resize", resize);
    H.classList.remove("sl-nys-open");
    if (rm()) r.remove(); else { r.classList.remove("in"); r.classList.add("out"); setTimeout(function () { r.remove(); }, 380); }
    try { if (prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true }); } catch (e) {}
    if (Math.abs(W.scrollY - prevScroll) > 2) try { W.scrollTo(0, prevScroll); } catch (e) {}
  }
  W.SL_NY_STUDIO = {
    open: open, close: close, scenes: SCENES.map(function (s) { return s.id; }),
    isOpen: function () { return !!ROOT; }, phase: function () { return curPhase; }, scene: function () { return curScene; },
    simNow: function () { return ROOT ? sim() : null; }, midnight: MID,
    stats: function () { return { particles: P.length, rockets: R.length, confetti: C.length, peak: fwStats.peak, bursts: fwStats.bursts, cap: cap(), dpr: dpr, phone: phone, looping: !!raf }; }
  };
})();
