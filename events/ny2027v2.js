/* ==== ny2027-v2 ==== SnakeList New Year 2027 - the REDESIGNED celebration, opening, party hats and New Year box.
   PREVIEW ONLY, awaiting Eduardo's approval (28 Dec 2026, docs/requests/2026-12-28/02-newyear-preview-rework.md).
   Loaded only by the small loader in snakelist-synced.html (block "ny2027-v2 loader") when the address has
   ?ny2027preview=1 (kept for this tab in sessionStorage "sl-ny2-pv"; ?ny2027preview=0 ends it). Ordinary visitors never
   fetch this file: they keep exactly today's celebration (events/season.js).

   SAFE BY DESIGN: nothing here writes localStorage, records a visit, marks a celebration as seen, notes an achievement or
   touches rewards. The only storage it uses is sessionStorage "sl-ny2-pv" (the preview switch), the page's own
   per-tab "sl-hero-now" (this tab's opening photo) and, for the 1 January visit, the existing season preview's own
   namespace "sl-season-pv:*" (so the old celebration does not also play in the preview tab).

   What it shows (docs/quality/ny2027-v2.md):
     * the NEW YEAR OPENING - the same structure as SnakeList's opening (a wall of real snake photographs, then one
       photograph as the focus with the logo), in a midnight-blue night: every snake in a party hat that sits ON its head
       (head positions from tools/christmas/photo-hats.json, the data the Santa hats use - no data, no hat), fireworks,
       gold light, hanging stars and a little confetti FRAMING the photograph, the real SnakeList wordmark, the countdown.
     * the CELEBRATION in seven scenes: 1 midnight sky (stars, hills, a lake), 2 first fireworks, 3 the year 2026 (beside
       the photograph, never alone on an empty screen), 4 the last digit: the 6 sinks away while a spark draws the new 7
       stroke by stroke, 5 a coordinated display building to a finale, 6 HAPPY NEW YEAR 2027! with the real wordmark,
       7 a soft dissolve back into the homepage. Final ten seconds and the midnight start are the same piece.
     * Skip (button / Escape), sound off unless switched on, reduce motion = a calm still, no flashing (the light from a
       burst is at most a soft 12 % glow).
   Performance: one canvas (device pixel ratio capped 1.5 phone / 2 desktop), the sky drawn once per size into a bitmap,
   sparks capped (300 phone / 640 desktop, halved on weak devices), the loop stops when a scene ends and the canvas is
   emptied (0 x 0) and removed. */
(function () {
  "use strict";
  if (window.SL_NY2) return;
  var D = document, W = window, H = D.documentElement;
  var MID = Date.UTC(2027, 0, 1, 0, 0, 0);   // midnight, 1 January 2027, Lisbon (GMT in winter)
  var SRC = (D.currentScript && D.currentScript.src) || "";

  /* where each party hat sits: [x, y, w, tilt, flip, yaw, k, nw, nh] - x, y = the middle of the brim's underside on the
     head (parts of the photo's width and height, on the crown just behind the eyes), w = the brim's width (part of the
     photo's width), tilt = the head's tilt in degrees, flip = the snake looks left, yaw = how far the head turns towards
     us, k = size factor (snakes facing us keep a smaller hat on the crown), nw/nh = the photo's pixel size (wall tiles).
     Copied from tools/christmas/photo-hats.json (the Santa hats' placements, each checked by eye). */
  var HATS = {"ui/1310f8ba59b7c4":[0.57,0.38,0.1148,-24,0,10,0,600,666],"ui/d72b01d04aafa7":[0.86,0.1279,0.108,-3,0,10,0,600,666],"ui/1c35c8d9842dba":[0.5,0.465,0.31,0,0,-55,0.8,600,666],"ui/4a931cdd90e77d":[0.545,0.3425,0.1215,-2,0,15,0,600,666],"agkistrodon-contortrix":[0.645,0.4073,0.081,-12,0,25,0,0,0],"ahaetulla-prasina":[0.655,0.5752,0.0675,-10,0,5,0,0,0],"corallus-caninus":[0.425,0.4107,0.0743,-22,0,10,0,0,0],"corallus-hortulana":[0.245,0.196,0.1215,-27,0,30,0,0,0],"dendroaspis-angusticeps":[0.41,0.3528,0.0878,0,1,10,0,0,0],"echis-omanensis":[0.395,0.4557,0.0743,-12,1,15,0,0,0],"farancia-erytrogramma":[0.755,0.4087,0.0473,12,0,15,0,0,0],"morelia-viridis":[0.465,0.3817,0.0473,0,0,10,0,0,0],"naja-kaouthia":[0.425,0.3723,0.0945,-12,1,15,0,0,0],"oxybelis-aeneus":[0.41,0.3422,0.054,12,1,5,0,0,0],"rough-green-hq":[0.6,0.2414,0.1215,11,1,8,0,0,0],"trimeresurus-insularis":[0.505,0.232,0.17,0,0,-55,0.85,0,0],"zamenis-scalaris":[0.39,0.3852,0.0675,0,1,10,0,0,0],"craspedocephalus-gramineus":[0.447,0.25,0.108,-19,0,25,0,0,0],"elaphe-quatuorlineata":[0.69,0.2068,0.0878,-4,0,8,0,0,0],"gonyosoma-oxycephalum":[0.63,0.3204,0.135,10,0,8,0,0,0],"natrix-natrix":[0.38,0.4107,0.0743,0,1,10,0,0,0],"pseudechis-porphyriacus":[0.475,0.427,0.081,3,0,10,0,0,0],"vipera-berus":[0.4,0.3257,0.0743,10,1,10,0,0,0]};
  // the hero photographs outside the opening rotation (credits from species-photos/hero/CREDITS.txt)
  var EXTRA = { "ahaetulla-prasina": ["Asian Vine Snake", "Ahaetulla prasina", "Photo: Eric Lopes · iNaturalist · CC BY-SA 4.0"],
    "natrix-natrix": ["Grass Snake", "Natrix natrix", "Photo: Andreas Eichler · iNaturalist · CC BY-SA 4.0"],
    "rough-green-hq": ["Smooth Green Snake", "Opheodrys vernalis", "Photo supplied by SnakeList's owner"] };
  var WALL_UI = ["ui/1310f8ba59b7c4", "ui/d72b01d04aafa7", "ui/1c35c8d9842dba", "ui/4a931cdd90e77d"];   // the opening's own CC0 wall photos with a head in view

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var calmForced = null;
  function calm() { if (calmForced != null) return calmForced; try { return (W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || H.classList.contains("sl-calm"); } catch (e) { return false; } }
  function layout() { var w = W.innerWidth, h = W.innerHeight; if (w >= 900 && w / h > 1.15) return "desk"; if (w > h * 1.25) return "land"; return w / h > 0.82 && w >= 700 ? "desk" : "phone"; }
  function phone() { return Math.min(W.innerWidth, W.innerHeight) < 600; }
  function lite() { var n = navigator; try { if (W.SL_FX_LITE) return !!W.SL_FX_LITE.on; } catch (e) {} return !!((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (n.connection && n.connection.saveData)); }
  function now() { try { if (W.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.display) return SL_EVENTS.time.display(); } catch (e) {} return Date.now(); }
  var SPEED = 1;   // (tests only: SL_NY2.speed(n) plays the score n times faster)
  var STATS = { shows: 0, skipped: 0, peak: 0, frames: 0, work: [], running: false, last: "", hats: 0 };

  /* ---------------- photographs ---------------- */
  function photoInfo(stem) {
    var L = (W.SL_HERO_PHOTOS || []).concat(W.SL_HERO_RETIRED || []);
    for (var i = 0; i < L.length; i++) if (L[i][0] === stem) return { stem: stem, name: L[i][1], sci: L[i][2], credit: L[i][5], widths: L[i][4] || [900, 1400, 1920], fo: (L[i][6] || {}).fo };
    var x = EXTRA[stem]; if (x) return { stem: stem, name: x[0], sci: x[1], credit: x[2], widths: [900, 1400, 1920] };
    return null;
  }
  function photoUrl(stem, cssW) {
    var I = photoInfo(stem) || { widths: [900, 1400, 1920] }, want = cssW * Math.min(W.devicePixelRatio || 1, 2), ws = I.widths.slice().sort(function (a, b) { return a - b; }), w = ws[ws.length - 1];
    for (var i = 0; i < ws.length; i++) if (ws[i] >= want) { w = ws[i]; break; }
    // the cover photo already on the page (same snake): use its very file - no second download
    try { var hp = D.querySelector("#sl-hero .hero-media img:not(.hero-fill)"); if (hp && hp.currentSrc && hp.currentSrc.indexOf("/hero/" + stem + "-") > 0) return hp.currentSrc; } catch (e) {}
    return "species-photos/hero/" + stem + "-" + w + ".webp";
  }
  function heroStem() { var h = W.SL_HERO; return h && h[0] && HATS[h[0]] ? h[0] : null; }
  var photoList = Object.keys(HATS).filter(function (k) { return k.indexOf("ui/") !== 0 && photoInfo(k); });
  var forcedStem = null;
  function featured() { return forcedStem || heroStem() || photoList[0]; }

  /* ---------------- the party hat ----------------
     Drawn as a soft, shaded object (no cel shading, no outlines like a cartoon): a midnight-blue cone with gold foil
     stripes, a slim emerald band, a silver foil fringe at the brim and a small gold pompom. Its anchor (0, 0) is the
     middle of the brim's underside - the point that touches the head. viewBox -64 -126 128 142. */
  var hatN = 0;
  function hatSvg(flip) {
    var n = ++hatN, id = function (s) { return "ny2h" + n + s; }, seed = 7, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    var i, a, fr = "", pom = "", bands = "";
    // the silver foil fringe along the front of the brim (strands of slightly different length and angle - not a comb)
    for (i = 0; i <= 46; i++) { a = Math.PI * (0.02 + 0.96 * i / 46); var cx = -Math.cos(a) * 39.5, cy = Math.sin(a) * 7.2 - 4, len = 4.2 + rnd() * 3.4, sp = -Math.cos(a) * (0.9 + rnd() * 0.8);
      fr += '<path d="M' + cx.toFixed(1) + " " + cy.toFixed(1) + "l" + sp.toFixed(1) + " " + len.toFixed(1) + '" stroke="' + (i % 5 === 0 ? "#FFFFFF" : i % 5 === 3 ? "#F3E0AE" : "url(#" + id("s") + ")") + '" stroke-opacity="' + (0.75 + rnd() * 0.25).toFixed(2) + '"/>'; }
    // the pompom: fine gold and champagne strands round a small gold ball
    for (i = 0; i < 20; i++) { a = i / 20 * 6.283 + rnd() * 0.2; var pl = 4.5 + rnd() * 4.5; pom += '<path d="M0 -112l' + (Math.cos(a) * pl).toFixed(1) + " " + (Math.sin(a) * pl * 0.9).toFixed(1) + '" stroke="' + (i % 3 ? "#F1D493" : "#FFF4D4") + '"/>'; }
    // gold foil bands that wind round the cone: their edges curve like circles on a cone seen a little from above
    [-78, -50, -22, 6].forEach(function (y) {
      var y2 = y - 34, ym = (y + y2) / 2, r = Math.max(4, 38 * (ym + 108) / 104), k = 6.5 * r / 38;
      bands += '<path d="M-60 ' + y + "Q0 " + (ym + k).toFixed(1) + " 60 " + y2 + "L60 " + (y2 - 9) + "Q0 " + (ym - 9 + k).toFixed(1) + " -60 " + (y - 9) + 'Z" fill="url(#' + id("g") + ')"/>' +
        '<path d="M-60 ' + (y + 12) + "Q0 " + (ym + 12 + k).toFixed(1) + " 60 " + (y2 + 12) + '" fill="none" stroke="#E3E8F0" stroke-width=".9" stroke-opacity=".5"/>';
    });
    var dots = [[-15, -34], [8, -52], [-4, -72], [13, -27], [-1, -90], [-20, -15], [18, -12]].map(function (p) { return '<path d="M' + p[0] + " " + (p[1] - 2.4) + 'l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z" fill="#F8EAC4"/>'; }).join("");
    var cone = "M-38 -4L-2.2 -108Q0 -111.5 2.2 -108L38 -4Q0 10 -38 -4Z";
    return '<svg viewBox="-64 -126 128 142" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="' + id("c") + '" x1="0" x2="1"><stop offset="0" stop-color="#1D3874"/><stop offset=".26" stop-color="#3B62A8"/><stop offset=".5" stop-color="#24457F"/><stop offset=".8" stop-color="#142A57"/><stop offset="1" stop-color="#0B1838"/></linearGradient>' +
      '<linearGradient id="' + id("g") + '" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#C9A04E"/><stop offset=".3" stop-color="#FFF0C4"/><stop offset=".55" stop-color="#E4C070"/><stop offset="1" stop-color="#A27630"/></linearGradient>' +
      '<linearGradient id="' + id("s") + '" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#D3DAE4"/><stop offset="1" stop-color="#94A1B4"/></linearGradient>' +
      '<linearGradient id="' + id("sh") + '" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".22" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>' +
      '<linearGradient id="' + id("v") + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>' +
      '<radialGradient id="' + id("p") + '" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#FFF6D8"/><stop offset=".6" stop-color="#E5C16E"/><stop offset="1" stop-color="#9C722C"/></radialGradient>' +
      '<radialGradient id="' + id("d") + '"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".6" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="' + id("k") + '"><path d="' + cone + '"/></clipPath></defs>' +
      '<g' + (flip ? ' transform="scale(-1 1)"' : "") + '>' +
      '<ellipse cx="0" cy="3" rx="47" ry="8.5" fill="url(#' + id("d") + ')"/>' +
      '<path d="' + cone + '" fill="url(#' + id("c") + ')"/>' +
      '<g clip-path="url(#' + id("k") + ')">' + bands + dots +
      '<path d="M-60 -19Q0 -7 60 -19L60 -9Q0 3 -60 -9Z" fill="#23805A"/><path d="M-60 -19.4Q0 -7.4 60 -19.4M-60 -8.6Q0 3.4 60 -8.6" fill="none" stroke="#F0D594" stroke-width="1.2"/>' +
      '<rect x="-60" y="-120" width="120" height="132" fill="url(#' + id("sh") + ')"/><rect x="-60" y="-120" width="120" height="132" fill="url(#' + id("v") + ')"/></g>' +
      '<g stroke-width="1.45" stroke-linecap="round" fill="none">' + fr + "</g>" +
      '<g stroke-width="1.3" stroke-linecap="round">' + pom + "</g>" +
      '<circle cy="-112" r="4.6" fill="url(#' + id("p") + ')"/><circle cx="-1.4" cy="-113.6" r="1.3" fill="#FFFDF2" opacity=".85"/>' +
      "</g></svg>";
  }
  var VB = { w: 128, h: 142, ax: 64, ay: 126 + 7 };   // anchor (brim underside, incl. the fringe) inside the viewBox
  /* puts (or moves) the hat of photo `key` into layer L. cw, ch = the photo's drawn size; ox, oy = where the photo's
     top-left corner is inside L. Returns the placement (for the tests) or null when the photo has no head position. */
  function placeHat(L, key, cw, ch, ox, oy, sc) {
    var P = HATS[key]; if (!P || !L) return null;
    var el = L.querySelector(".ny2-hat");
    if (!el) { el = D.createElement("div"); el.className = "ny2-hat"; el.setAttribute("aria-hidden", "true"); el.innerHTML = hatSvg(!!P[4]); L.appendChild(el); STATS.hats++; }
    var brim = P[2] * cw * 0.78 * (P[6] ? P[6] / 1.1 : 1) * (sc || 1);   // a party hat is a touch narrower than the Santa hat's fur brim
    var wpx = brim * VB.w / 80, hpx = wpx * VB.h / VB.w;       // (the cone's base is 80 of the 128 units wide)
    // set a little further back on the crown than the Santa hat's brim (away from the eyes; not for a snake facing us)
    var back = Math.abs(P[5]) > 40 ? 0 : brim * 0.16, ar = P[3] * Math.PI / 180, dir = P[4] ? -1 : 1;   // (along the head's own axis)
    var x = ox + P[0] * cw - dir * back * Math.cos(ar), y = oy + P[1] * ch - dir * back * Math.sin(ar) - brim * 0.02;
    var lean = Math.abs(P[5]) > 40 ? 0 : (P[4] ? 9 : -9);      // leans back, away from the face (none for a snake facing us)
    var rot = P[3] + lean;
    el.style.width = wpx.toFixed(1) + "px"; el.style.height = hpx.toFixed(1) + "px";
    el.style.left = (x - wpx * VB.ax / VB.w).toFixed(1) + "px"; el.style.top = (y - hpx * VB.ay / VB.h).toFixed(1) + "px";
    el.style.transformOrigin = (VB.ax / VB.w * 100).toFixed(2) + "% " + (VB.ay / VB.h * 100).toFixed(2) + "%";
    el.style.transform = "rotate(" + rot.toFixed(1) + "deg)";
    var info = { key: key, x: x, y: y, brim: brim, w: wpx, h: hpx, rot: rot, tilt: P[3], cw: cw, ch: ch, ox: ox, oy: oy, scale: sc || 1, ax: VB.ax / VB.w, ay: VB.ay / VB.h };
    el.__ny2 = info; return info;
  }
  /* draws photo `stem` into box `box` (an element with a size), image absolutely placed so the head sits where the
     hat stays fully in view; returns { img, layer } */
  function fillPhoto(box, stem, opts) {
    opts = opts || {};
    var bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return null;
    var isUi = stem.indexOf("ui/") === 0, P = HATS[stem], nw = isUi ? P[7] : 1400, nh = isUi ? P[8] : 907;
    var k = Math.max(bw / nw, bh / nh) * (opts.zoom || 1), cw = nw * k, ch = nh * k;
    var hx = P ? P[0] : 0.5, hy = P ? P[1] : 0.45;
    var tx = opts.tx != null ? opts.tx : 0.5, ty = opts.ty != null ? opts.ty : 0.6;   // where the head goes in the box
    var ox = Math.min(0, Math.max(bw - cw, bw * tx - hx * cw)), oy = Math.min(0, Math.max(bh - ch, bh * ty - hy * ch));
    if (isUi) { ox = (bw - cw) / 2; oy = (bh - ch) / 2; }     // (the wall tiles are shown like the opening's: centred)
    var L = box.querySelector(".ny2-hatl"); if (!L) { L = D.createElement("div"); L.className = "ny2-hatl"; box.appendChild(L); }
    L.style.width = bw + "px"; L.style.height = bh + "px";
    var hat = P ? placeHat(L, stem, cw, ch, ox, oy) : null;
    // a hat that would be cut off by the frame's top: the photo first moves down as far as it can (still covering the frame),
    // then the hat is made a little smaller (down to 72 %) - or left out (never half a hat)
    var reach = function (i) { var a = i.rot * Math.PI / 180, c = Math.cos(a), s2 = Math.sin(a), m = 0;   // (its highest point, turned as drawn)
      [[-i.ax * i.w, -i.ay * i.h], [(1 - i.ax) * i.w, -i.ay * i.h], [-i.ax * i.w, (1 - i.ay) * i.h], [(1 - i.ax) * i.w, (1 - i.ay) * i.h]].forEach(function (q) { m = Math.min(m, q[0] * s2 + q[1] * c); }); return -m; };
    if (hat && hat.y - reach(hat) < 3 && oy < 0) { oy = Math.min(0, oy + (reach(hat) + 3 - hat.y)); hat = placeHat(L, stem, cw, ch, ox, oy); }
    if (hat && hat.y - reach(hat) < 3) { var f = (hat.y - 3) / reach(hat);
      if (f >= 0.72) hat = placeHat(L, stem, cw, ch, ox, oy, f); else { var e = L.querySelector(".ny2-hat"); if (e) e.remove(); hat = null; } }
    var img = box.querySelector("img.ny2-img");
    if (!img) { img = D.createElement("img"); img.className = "ny2-img"; img.alt = opts.alt || ""; img.decoding = "async"; img.draggable = false;
      img.src = isUi ? "data/" + stem + ".jpg" : photoUrl(stem, cw); box.insertBefore(img, box.firstChild); }
    img.style.width = cw.toFixed(1) + "px"; img.style.height = ch.toFixed(1) + "px"; img.style.left = ox.toFixed(1) + "px"; img.style.top = oy.toFixed(1) + "px";
    if (hat) hat.box = { w: bw, h: bh };
    return { img: img, layer: L, hat: hat };
  }

  /* ---------------- the real SnakeList wordmark ----------------
     The header's own drawing: the S symbol (#mark-snake, with the party hat SL_MARK puts on it), the letters, and a copy
     of the header's tick. The copy is renamed (ny2-tick, its own clip-path names) so christmas/xmas.js - which dresses
     every svg.sl-tick as a stocking - never turns the New Year checkmark into a Christmas stocking (the old preview's bug). */
  var wmN = 0;
  // the real S with its New Year hat. The festival-logo switches are set here too, so a Christmas look on the page (inherited
  // custom properties) can never put the Santa hat on it, even before events/festival-logos.js has arrived
  function markS() {
    var S = W.SL_MARK && SL_MARK.svg ? SL_MARK.svg({ hat: "newyear" }) : '<svg class="snake-s sl-mark" viewBox="-23.5 2 156 145.5" style="overflow:visible;" aria-hidden="true"><use href="#mark-snake"></use></svg>';
    return S.replace('style="overflow:visible;', 'style="overflow:visible;--sl-ph-o:1;--xm-hat-o:0;--slf-on:1;--slf-xmas:0;--slf-newyear:1;');
  }
  function wordmark() {
    var tick = "", hd = D.querySelector(".sl-header svg.sl-tick");
    if (hd) {
      var c = hd.cloneNode(true);
      [].forEach.call(c.querySelectorAll(".xm-stk"), function (s) { s.remove(); });
      c.removeAttribute("style"); c.removeAttribute("id"); c.setAttribute("class", "ny2-tick");
      var html = c.outerHTML, n = ++wmN;
      [].forEach.call(c.querySelectorAll("[id]"), function (e) { var o = e.id, nn = o + "-ny2w" + n;
        html = html.split('id="' + o + '"').join('id="' + nn + '"').split("#" + o + ")").join("#" + nn + ")").split('"#' + o + '"').join('"#' + nn + '"'); });
      tick = html;
    }
    var S = markS();
    return '<p class="ny2-wm" aria-label="SnakeList"><span class="sl-titletext">' + S + "nake<em>List</em></span>" + tick + "</p>";
  }

  /* ---------------- sound: off unless switched on (in memory only), soft ---------------- */
  var SOUND = false, AC = null;
  function ac() { if (!SOUND) return null; try { AC = AC || new (W.AudioContext || W.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; } }
  function chime(fs, v) { var a = ac(); if (!a) return; (fs || [784, 988, 1175]).forEach(function (f, i) { var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.1; o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v || 0.045, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 2.3); }); }
  function pop(v) { var a = ac(); if (!a) return; try { var len = a.sampleRate * 0.45 | 0, b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = "lowpass"; f.frequency.value = 380; g.gain.value = v || 0.05; s.buffer = b; s.connect(f); f.connect(g); g.connect(a.destination); s.start(); } catch (e) {} }

  /* ================= the night: sky, hills, lake, fireworks (one canvas) ================= */
  var COLS = { gold: ["#FFF1CF", "#F2CF83"], amber: ["#FFE2A8", "#E7A955"], silver: ["#FFFFFF", "#C9D4E4"], emerald: ["#E1F6EA", "#5FC497"], ice: ["#EEF4FF", "#9DBBEA"], rose: ["#FFE7D6", "#E9A888"] };
  var SCHEMES = [["gold", "gold"], ["silver", "gold"], ["gold", "amber"], ["silver", "silver"], ["emerald", "gold"], ["ice", "silver"], ["gold", "silver"], ["rose", "gold"]];
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  var RGB = {}; Object.keys(COLS).forEach(function (k) { RGB[k] = [rgb(COLS[k][0]), rgb(COLS[k][1])]; });
  var EMBER = [231, 150, 78];
  function Night(cv) {
    var ctx = cv.getContext("2d"), ph = phone(), dpr = Math.min(W.devicePixelRatio || 1, ph ? 1.5 : 2);
    var MAXP = ph ? 300 : 640; if (lite()) MAXP = Math.round(MAXP / 2);
    var N = { rockets: [], sparks: [], lights: [], max: MAXP, w: 0, h: 0, hz: 0, avoid: [], ring: null, pen: null, embers: [], trace: [], t: 0 };
    var sky = null, stars = [];
    function off(w, h) { var c = D.createElement("canvas"); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); var x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; }
    function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    N.size = function () {
      var w = N.w = W.innerWidth, h = N.h = W.innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var hz = N.hz = Math.round(h * (layout() === "phone" ? 0.86 : 0.83)), o = off(w, h), x = o[1], r = rnd(2027), i, k;
      // the sky: deep midnight blue at the top, a lighter blue toward the hills, a faint warm haze over the town
      var g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, "#081738"); g.addColorStop(0.45, "#10265A"); g.addColorStop(0.82, "#1C3A72"); g.addColorStop(1, "#2B4C84");
      x.fillStyle = g; x.fillRect(0, 0, w, hz);
      var hg = x.createRadialGradient(w * 0.62, hz, 0, w * 0.62, hz, Math.max(w, h) * 0.55); hg.addColorStop(0, "rgba(236,196,128,.16)"); hg.addColorStop(1, "rgba(236,196,128,0)"); x.fillStyle = hg; x.fillRect(0, 0, w, hz);
      // a faint band of the Milky Way across the sky (soft clouds of light and fine dust of stars)
      x.save(); x.translate(w * 0.5, hz * 0.42); x.rotate(-0.42);
      for (i = 0; i < 9; i++) { var bx = (r() - 0.5) * w * 1.3, by = (r() - 0.5) * hz * 0.12, br = Math.max(w, h) * (0.08 + r() * 0.1); var bg = x.createRadialGradient(bx, by, 0, bx, by, br); bg.addColorStop(0, "rgba(176,196,236,.07)"); bg.addColorStop(1, "rgba(176,196,236,0)"); x.fillStyle = bg; x.fillRect(bx - br, by - br, br * 2, br * 2); }
      for (i = 0; i < (ph ? 260 : 520); i++) { x.globalAlpha = 0.08 + r() * 0.3; x.fillStyle = "#DDE6F7"; x.fillRect((r() - 0.5) * w * 1.4, (r() - 0.5) * (r() * hz * 0.2), 0.8, 0.8); }
      x.restore(); x.globalAlpha = 1;
      // the stars: many faint ones, a few warm ones, and some bright ones with a fine four-point glint
      var n = Math.round(w * hz / (ph ? 2600 : 2200));
      for (i = 0; i < n; i++) { var sy = r() * hz * 0.92, sa = 0.25 + r() * 0.6 * (1 - sy / hz * 0.5); x.globalAlpha = sa; x.fillStyle = r() < 0.18 ? "#F7E6C2" : "#E9EFFA"; x.beginPath(); x.arc(r() * w, sy, 0.35 + r() * 0.75, 0, 6.283); x.fill(); }
      x.globalAlpha = 1;
      for (i = 0; i < (ph ? 6 : 11); i++) { var gx = r() * w, gy = r() * hz * 0.6, gl = 4 + r() * 6; x.strokeStyle = "rgba(244,240,228,.55)"; x.lineWidth = 0.6; x.beginPath(); x.moveTo(gx - gl, gy); x.lineTo(gx + gl, gy); x.moveTo(gx, gy - gl); x.lineTo(gx, gy + gl); x.stroke(); x.fillStyle = "#FFFBEF"; x.beginPath(); x.arc(gx, gy, 1.2, 0, 6.283); x.fill(); }
      stars = []; for (i = 0; i < (ph ? 22 : 40); i++) stars.push({ x: r() * w, y: r() * hz * 0.85, s: 0.7 + r() * 0.9, p: r() * 6.283, f: 0.5 + r() * 1.1 });
      // far hills (blue, lit by the sky), the town's warm windows at their foot, the near ridge with conifers
      x.fillStyle = "#183466"; x.beginPath(); x.moveTo(0, hz);
      for (k = 0; k <= 40; k++) x.lineTo(w * k / 40, hz - h * (0.07 + 0.035 * Math.sin(k * 0.55 + 1.3) + 0.02 * Math.sin(k * 1.7)));
      x.lineTo(w, hz); x.fill();
      for (i = 0; i < (ph ? 34 : 70); i++) { var tx = r() * w, ty = hz - 3 - r() * h * 0.03; x.globalAlpha = 0.5 + r() * 0.45; x.fillStyle = r() < 0.75 ? "#F4CF86" : "#FFF0CF"; x.fillRect(tx, ty, 1.4, 1.4); }
      x.globalAlpha = 1;
      var ng = x.createLinearGradient(0, hz - h * 0.06, 0, hz); ng.addColorStop(0, "#0F2449"); ng.addColorStop(1, "#0C1D3D"); x.fillStyle = ng; x.beginPath(); x.moveTo(0, hz);
      for (k = 0; k <= 50; k++) x.lineTo(w * k / 50, hz - h * (0.022 + 0.012 * Math.sin(k * 0.8 + 0.4)));
      x.lineTo(w, hz); x.fill();
      var tr = rnd(77); for (k = 0; k < (ph ? 34 : 70); k++) { var px = tr() * w, base = hz - h * (0.022 + 0.012 * Math.sin(px / w * 50 * 0.8 + 0.4)) + 2, th = h * (0.012 + tr() * 0.024); x.beginPath(); x.moveTo(px - th * 0.26, base); x.lineTo(px, base - th); x.lineTo(px + th * 0.26, base); x.fill(); }
      // the lake: the hills and the sky mirrored, darker, with fine ripples
      x.save(); x.translate(0, 2 * hz); x.scale(1, -1); x.globalAlpha = 0.42; x.drawImage(o[0], 0, (hz - (h - hz)) * dpr, w * dpr, (h - hz) * dpr, 0, hz - (h - hz), w, h - hz); x.restore();
      var lg = x.createLinearGradient(0, hz, 0, h); lg.addColorStop(0, "rgba(10,24,56,.55)"); lg.addColorStop(1, "rgba(6,15,38,.85)"); x.globalAlpha = 1; x.fillStyle = lg; x.fillRect(0, hz, w, h - hz);
      for (i = 0; i < (ph ? 40 : 80); i++) { var ry = hz + 2 + Math.pow(r(), 1.6) * (h - hz), rw = 10 + r() * 60; x.globalAlpha = 0.05 + r() * 0.08; x.fillStyle = "#C9D6F0"; x.fillRect(r() * w, ry, rw, 0.7); }
      x.globalAlpha = 1; x.fillStyle = "rgba(244,207,134,.18)"; x.fillRect(0, hz, w, 1);
      if (sky) { sky.width = sky.height = 0; }
      sky = o[0];
    };
    N.size();
    // where a firework may burst: around the photograph (its edges and corners), never over the words, above the hills
    N.spot = function () {
      var w = N.w, h = N.h, f = N.frame, t = N.text, i, x, y, r = Math.random;
      for (i = 0; i < 20; i++) {
        if (f && r() < 0.8) {
          var sp = [Math.max(0, f.top - 10), Math.max(0, f.left - 8), Math.max(0, w - f.right - 8)], tot = sp[0] + sp[1] + sp[2] + 90, u = r() * tot, edge = r() < 0.3 ? r() * 26 : 0;
          if (u < sp[0] + 30) { x = f.left - 24 + r() * (f.width + 48); y = f.top - r() * Math.max(16, Math.min(sp[0], 190)) + edge; }               // above the photograph
          else if (u < sp[0] + sp[1] + 60) { x = f.left - r() * Math.max(10, Math.min(sp[1], 190)) + edge; y = f.top + r() * f.height * 0.8; }      // left of it
          else { x = f.right + r() * Math.max(10, Math.min(sp[2], 190)) - edge; y = f.top + r() * f.height * 0.8; }                                  // right of it
        } else { x = w * (0.05 + r() * 0.9); y = h * (0.05 + r() * 0.45); }
        if (x < 8 || x > w - 8 || y < 10 || y > N.hz - 40) continue;
        if (hit(x, y)) continue;
        return [x, y];
      }
      return [w * (0.1 + r() * 0.8), Math.max(20, (f ? f.top : h * 0.2) * (0.3 + r() * 0.5))];
    };
    function hit(x, y) { var A = N.avoid || [], m = 16; for (var k = 0; k < A.length; k++) { var a = A[k]; if (x > a.left - m && x < a.right + m && y > a.top - m && y < a.bottom + m) return true; } return false; }
    N.hit = hit;
    N.launch = function (o) {
      o = o || {}; var p = o.at || N.spot(), sch = o.sch || SCHEMES[(Math.random() * SCHEMES.length) | 0];
      var depth = o.depth || (0.62 + Math.random() * 0.38), x0 = p[0] + (Math.random() - 0.5) * 80;
      N.rockets.push({ x: x0, y: N.hz - 6, x0: x0, y0: N.hz - 6, tx: p[0], ty: p[1], t: 0, dur: 0.95 + Math.random() * 0.45, sch: sch, depth: depth, kind: o.kind || pick(["peony", "chrys", "willow", "ring", "peony", "palm", "crossette", "chrys"]), trail: [] });
    };
    function pick(a) { return a[(Math.random() * a.length) | 0]; }
    function spark(x, y, vx, vy, c, o) {
      if (N.sparks.length >= MAXP) return false;
      N.sparks.push({ x: x, y: y, vx: vx, vy: vy, c: c, life: 1, decay: o.decay || 0.7, g: o.g == null ? 1 : o.g, drag: o.drag || 0.94, tail: o.tail || 0.075, w: o.w || 1, tw: o.tw || 0, ph: Math.random() * 6.28, split: o.split || 0, em: o.em !== false });
      return true;
    }
    N.burst = function (x, y, kind, sch, depth) {
      var room = MAXP - N.sparks.length; if (room < 14) return;
      var R = Math.min(N.w, N.h) * (ph ? 0.2 : 0.17) * depth * (0.85 + Math.random() * 0.3), A = RGB[sch[0]], B = RGB[sch[1]], n, i, a, v;
      var big = ph ? 1 : 1.6, n0 = N.sparks.length;
      N.lights.push({ x: x, y: y, a: 0.12 * depth, c: B[1] }); pop(0.04 * depth);
      if (kind === "ring") { n = Math.min(room, Math.round(34 * big)); var tl = 0.35 + Math.random() * 0.5, rot = Math.random() * 3.14;
        for (i = 0; i < n; i++) { a = (i + Math.random() * 0.35) / n * 6.283; var rr2 = R * 2.1 * (0.94 + Math.random() * 0.1), cx = Math.cos(a) * rr2, cy = Math.sin(a) * rr2 * tl; spark(x, y, cx * Math.cos(rot) - cy * Math.sin(rot), cx * Math.sin(rot) + cy * Math.cos(rot), i % 2 ? A[0] : B[1], { decay: 0.62, w: depth }); }
        for (i = 0; i < Math.min(MAXP - N.sparks.length, 10); i++) { a = Math.random() * 6.283; spark(x, y, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, A[0], { decay: 0.9, w: depth }); } }
      else if (kind === "willow") { n = Math.min(room, Math.round(46 * big)); for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = R * (1.1 + Math.random() * 0.9); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, RGB.gold[1], { decay: 0.34, g: 0.75, drag: 0.9, tail: 0.11, w: depth * 0.9, tw: 0.25 }); } }
      else if (kind === "palm") { n = Math.min(room, 9); for (i = 0; i < n; i++) { a = -Math.PI / 2 + (i - 4) * 0.4 + (Math.random() - 0.5) * 0.12; spark(x, y, Math.cos(a) * R * 2.2, Math.sin(a) * R * 2.2, A[1], { decay: 0.45, g: 1.1, tail: 0.09, w: 2.2 * depth }); }
        for (i = 0; i < Math.min(MAXP - N.sparks.length, 16); i++) { a = Math.random() * 6.283; spark(x, y, Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, B[0], { decay: 1, w: depth }); } }
      else if (kind === "crossette") { n = Math.min(room, 12); for (i = 0; i < n; i++) { a = i / n * 6.283; spark(x, y, Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5, A[0], { decay: 0.75, split: 1, w: 1.3 * depth }); } }
      else if (kind === "chrys") { n = Math.min(room, Math.round(58 * big)); for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = R * (1.5 + Math.random() * 0.7); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, Math.random() < 0.6 ? A[1] : B[0], { decay: 0.55, tail: 0.085, w: depth }); } }
      else { n = Math.min(room, Math.round(52 * big)); for (i = 0; i < n; i++) { a = Math.random() * 6.283; var u = Math.pow(Math.random(), 0.45); v = R * 2 * u; spark(x, y, Math.cos(a) * v, Math.sin(a) * v, i % 3 ? A[1] : B[0], { decay: 0.6 + Math.random() * 0.25, w: depth }); } }
      for (i = n0; i < N.sparks.length; i++) { N.sparks[i].vx *= 2.3; N.sparks[i].vy *= 2.3; }   // (the shapes above are drawn at unit speed; this is their real size)
    };
    // the pen that draws the new digit (scene 4), and the embers of the old one
    N.embersFrom = function (pts) { for (var i = 0; i < pts.length; i++) { if (N.sparks.length >= MAXP) break; var p = pts[i]; spark(p[0], p[1], (Math.random() - 0.5) * 30, -10 - Math.random() * 25, RGB.gold[1], { decay: 0.5 + Math.random() * 0.4, g: 0.6, drag: 0.96, tail: 0.04, w: 0.9 }); } };
    N.step = function (dt, t) {
      N.t = t; var w = N.w, h = N.h, i, s;
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.drawImage(sky, 0, 0, sky.width, sky.height, 0, 0, w, h);
      for (i = 0; i < stars.length; i++) { s = stars[i]; ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.f + s.p)); ctx.fillStyle = "#FFF8E8"; ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "lighter";
      // the light of the bursts on the sky and in the lake (soft, never a flash)
      var glow = 0;
      for (i = N.lights.length - 1; i >= 0; i--) { var L = N.lights[i]; L.a -= dt * 0.1; if (L.a <= 0) { N.lights.splice(i, 1); continue; } glow += L.a;
        var R0 = Math.min(w, h) * 0.55, lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, R0); lg.addColorStop(0, "rgba(" + L.c[0] + "," + L.c[1] + "," + L.c[2] + "," + L.a.toFixed(3) + ")"); lg.addColorStop(1, "rgba(" + L.c[0] + "," + L.c[1] + "," + L.c[2] + ",0)");
        ctx.fillStyle = lg; ctx.fillRect(L.x - R0, L.y - R0, R0 * 2, R0 * 2);
        // its reflection: a soft vertical shimmer in the lake (an ellipse of light, no hard edges)
        var lh = Math.max(20, h - N.hz), rw = Math.min(w, h) * 0.022;
        ctx.save(); ctx.translate(L.x, N.hz + lh * 0.35); ctx.scale(1, lh * 0.5 / rw);
        var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rw); rg.addColorStop(0, "rgba(" + L.c[0] + "," + L.c[1] + "," + L.c[2] + "," + (L.a * 0.9).toFixed(3) + ")"); rg.addColorStop(1, "rgba(" + L.c[0] + "," + L.c[1] + "," + L.c[2] + ",0)");
        ctx.fillStyle = rg; ctx.fillRect(-rw, -rw, rw * 2, rw * 2); ctx.restore(); }
      N.glow = Math.min(1, glow * 4);
      ctx.lineCap = "round";
      // rockets: an eased climb with a short fading trail
      for (i = N.rockets.length - 1; i >= 0; i--) {
        var r = N.rockets[i]; r.t += dt / r.dur; var e = 1 - Math.pow(1 - Math.min(1, r.t), 2.2);
        r.trail.push([r.x, r.y, t]); while (r.trail.length > 2 && t - r.trail[0][2] > 0.14) r.trail.shift();
        r.x = r.x0 + (r.tx - r.x0) * e; r.y = r.y0 + (r.ty - r.y0) * e;
        for (var q = 1; q < r.trail.length; q++) { ctx.strokeStyle = "rgba(255,226,170," + (q / r.trail.length * 0.42 * r.depth).toFixed(3) + ")"; ctx.lineWidth = 1.3 * r.depth; ctx.beginPath(); ctx.moveTo(r.trail[q - 1][0], r.trail[q - 1][1]); ctx.lineTo(r.trail[q][0], r.trail[q][1]); ctx.stroke(); }
        if (r.t >= 1) { N.burst(r.x, r.y, r.kind, r.sch, r.depth); N.rockets.splice(i, 1); }
      }
      // sparks: drag, gravity, a trail along their path, a colour that cools toward ember as they fade
      var drag, gr = h * 0.11;
      for (i = N.sparks.length - 1; i >= 0; i--) {
        s = N.sparks[i]; drag = Math.pow(s.drag, dt * 60);
        s.vx *= drag; s.vy = s.vy * drag + gr * s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.decay * dt;
        if (s.split && s.life < 0.55) { s.split = 0; for (var k = 0; k < 4; k++) { var a2 = k / 4 * 6.283 + 0.5; spark(s.x, s.y, s.vx * 0.3 + Math.cos(a2) * 55, s.vy * 0.3 + Math.sin(a2) * 55, RGB.silver[0], { decay: 1.2, w: 0.9 }); } }
        if (s.life <= 0 || s.y > h + 10) { N.sparks.splice(i, 1); continue; }
        var al = Math.pow(Math.max(0, s.life), 1.25); if (s.tw) al *= 1 - s.tw + s.tw * (0.5 + 0.5 * Math.sin(t * 18 + s.ph));
        var c = s.c, m = s.em && s.life < 0.45 ? 1 - s.life / 0.45 : 0, cr = c[0] + (EMBER[0] - c[0]) * m, cg = c[1] + (EMBER[1] - c[1]) * m, cb = c[2] + (EMBER[2] - c[2]) * m;
        ctx.strokeStyle = "rgba(" + (cr | 0) + "," + (cg | 0) + "," + (cb | 0) + "," + al.toFixed(3) + ")";
        var tx0 = s.x - s.vx * s.tail, ty0 = s.y - s.vy * s.tail;
        if (s.life > 0.5) { ctx.globalAlpha = 0.2; ctx.lineWidth = (ph ? 4 : 5.2) * s.w; ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(s.x, s.y); ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.lineWidth = (ph ? 1.6 : 2) * s.w;
        ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(s.x, s.y); ctx.stroke();
      }
      // the pen that writes the new 7: a bright point, its glowing stroke, sparks flying from it
      if (N.pen) {
        var P = N.pen; ctx.strokeStyle = "rgba(246,214,140,.55)"; ctx.lineWidth = P.lw; ctx.beginPath();
        for (i = 0; i < N.trace.length; i++) { if (i) ctx.lineTo(N.trace[i][0], N.trace[i][1]); else ctx.moveTo(N.trace[i][0], N.trace[i][1]); } ctx.stroke();
        var pg = ctx.createRadialGradient(P.x, P.y, 0, P.x, P.y, P.lw * 2.4); pg.addColorStop(0, "rgba(255,248,226,.95)"); pg.addColorStop(0.35, "rgba(246,214,140,.5)"); pg.addColorStop(1, "rgba(246,214,140,0)");
        ctx.fillStyle = pg; ctx.fillRect(P.x - P.lw * 2.4, P.y - P.lw * 2.4, P.lw * 4.8, P.lw * 4.8);
        for (i = 0; i < 2; i++) { var a3 = Math.random() * 6.283, v3 = 40 + Math.random() * 90; spark(P.x, P.y, Math.cos(a3) * v3, Math.sin(a3) * v3 - 20, Math.random() < 0.7 ? RGB.gold[0] : RGB.silver[0], { decay: 1.3 + Math.random(), g: 0.8, tail: 0.04, w: 0.9 }); }
      } else if (N.trace.length && N.traceFade != null) {
        N.traceFade -= dt * 0.8; if (N.traceFade <= 0) { N.trace = []; N.traceFade = null; }
        else { ctx.strokeStyle = "rgba(246,214,140," + (0.5 * N.traceFade).toFixed(3) + ")"; ctx.lineWidth = N.traceLw; ctx.beginPath(); for (i = 0; i < N.trace.length; i++) { if (i) ctx.lineTo(N.trace[i][0], N.trace[i][1]); else ctx.moveTo(N.trace[i][0], N.trace[i][1]); } ctx.stroke(); }
      }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      var cnt = N.sparks.length + N.rockets.length; if (cnt > STATS.peak) STATS.peak = cnt;
    };
    N.count = function () { return N.sparks.length + N.rockets.length; };
    N.release = function () { if (sky) { sky.width = sky.height = 0; sky = null; } cv.width = cv.height = 0; N.sparks = []; N.rockets = []; N.lights = []; };
    // a calm still for reduced motion: the night with a few bursts held in the sky (drawn once)
    N.still = function () {
      N.step(0, 0); var w = N.w, h = N.h; ctx.globalCompositeOperation = "lighter";
      [[0.16, 0.2, "gold", 0.9], [0.86, 0.16, "silver", 0.8], [0.7, 0.34, "emerald", 0.6], [0.3, 0.42, "ice", 0.55]].forEach(function (b, j) {
        var bx = w * b[0], by = h * b[1], R = Math.min(w, h) * 0.11 * b[3], c = RGB[b[2]][1], n = 26;
        for (var i = 0; i < n; i++) { var a = i / n * 6.283 + j, r1 = R * 0.25, r2 = R * (0.85 + 0.15 * Math.sin(i * 3)); ctx.strokeStyle = "rgba(" + c + ",.7)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1); ctx.lineTo(bx + Math.cos(a) * r2, by + Math.sin(a) * r2); ctx.stroke(); }
        var g = ctx.createRadialGradient(bx, by, 0, bx, by, R * 2.2); g.addColorStop(0, "rgba(" + c + ",.12)"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.fillRect(bx - R * 2.2, by - R * 2.2, R * 4.4, R * 4.4);
      });
      ctx.globalCompositeOperation = "source-over";
    };
    return N;
  }

  /* ================= a show: the opening, the celebration, the final ten seconds, the midnight ================= */
  var CUR = null;
  function star(c) { return '<svg viewBox="-10 -10 20 20"><path d="M0-9.5L1.6-1.6 9.5 0 1.6 1.6 0 9.5-1.6 1.6-9.5 0-1.6-1.6Z" fill="' + c + '"/><circle r="1.6" fill="#fff"/></svg>'; }
  function ornament(gold) {
    var a = gold ? ["#FFF3CF", "#E2BE6E", "#9C722C"] : ["#FFFFFF", "#CED6E2", "#7F8DA3"], n = "ny2o" + (++hatN);
    return '<svg viewBox="-11 -11 22 22"><defs><linearGradient id="' + n + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a[0] + '"/><stop offset=".55" stop-color="' + a[1] + '"/><stop offset="1" stop-color="' + a[2] + '"/></linearGradient></defs>' +
      '<path d="M0-10L2.9-3.9 9.5-3.1 4.6 1.5 5.9 8.1 0 4.8-5.9 8.1-4.6 1.5-9.5-3.1-2.9-3.9Z" fill="url(#' + n + ')"/><path d="M0-10L0 4.8M-9.5-3.1L4.6 1.5M9.5-3.1L-4.6 1.5" stroke="#fff" stroke-opacity=".25" stroke-width=".6"/></svg>';
  }
  var FADING = [];   // shows still dissolving: a new one clears them first, so there is only ever one night on the page
  function play(mode, done) {
    if (CUR) CUR.finish(true);
    FADING.slice().forEach(function (f) { f(); });
    var still = calm(), lay = layout(), year = 2027, opening = mode === "opening", ten = mode === "ten";
    var stem = featured(), info = photoInfo(stem) || {}, beforeMid = now() < MID;
    var ov = D.createElement("div");
    ov.className = "ny2-ov ny2-L-" + lay + (still ? " ny2-still" : "") + (opening ? " ny2-opening" : " ny2-cel") + (ten ? " ny2-ten-on" : "");
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", opening ? (beforeMid ? "SnakeList - countdown to 2027" : "SnakeList - Happy New Year 2027") : "Happy New Year 2027 - SnakeList celebration");
    ov.setAttribute("data-mode", mode); ov.setAttribute("data-scene", "1");
    var wall = "";
    if (opening) {
      var tiles = WALL_UI.concat(photoList.filter(function (s) { return s !== stem && (W.SL_HERO_PHOTOS || []).some(function (p) { return p[0] === s; }); }).slice(0, 4));
      // (order: wall photo, cover photo, ... so neighbours differ)
      var mixed = []; for (var ti = 0; ti < 4; ti++) { mixed.push(tiles[ti]); if (tiles[4 + ti]) mixed.push(tiles[4 + ti]); }
      wall = '<div class="ny2-wall" aria-hidden="true">' + mixed.map(function (k, j) { return '<div class="ny2-tile" data-k="' + esc(k) + '" style="--d:' + (j * 0.07).toFixed(2) + 's"></div>'; }).join("") + "</div>";
    }
    var digits = "2026".slice(0, 3).split("").map(function (d) { return "<span>" + d + "</span>"; }).join("");
    ov.innerHTML = '<canvas class="ny2-cv" aria-hidden="true"></canvas>' + wall +
      '<figure class="ny2-frame"><div class="ny2-halo" aria-hidden="true"></div><div class="ny2-ph"></div>' +
      (info.name ? '<figcaption class="ny2-cred">' + esc(info.name) + " &middot; <i>" + esc(info.sci) + "</i> &middot; " + esc(info.credit) + "</figcaption>" : "") +
      [["-9px", "-9px", "0s"], ["calc(100% - 9px)", "-9px", "1.2s"], ["-9px", "calc(100% - 9px)", "2.3s"], ["calc(100% - 9px)", "calc(100% - 9px)", ".6s"]].map(function (p) { return '<span class="ny2-glint" aria-hidden="true" style="left:' + p[0] + ";top:" + p[1] + ";animation-delay:" + p[2] + '">' + star("#F6E3B0") + "</span>"; }).join("") +
      "</figure>" +
      '<div class="ny2-txt"><p class="ny2-kick">SnakeList &middot; <b>' + (opening ? (beforeMid ? "New Year 2027" : "Happy New Year") : "New Year&rsquo;s Eve") + "</b></p>" +
      '<p class="ny2-greet"><span class="ny2-gold ny2-shim">' + (opening && beforeMid ? "Countdown to" : "Happy New Year") + "</span></p>" +
      '<div class="ny2-year" aria-hidden="true">' + (opening ? "<span>2</span><span>0</span><span>2</span><span>7</span>" : digits + '<span class="ny2-last"><i class="ny2-o">6</i><i class="ny2-n">7</i></span><span class="ny2-ex">!</span>') + "</div>" +
      '<div class="ny2-ten" aria-hidden="true"><b>10</b></div>' +
      (opening && beforeMid ? '<div class="ny2-count" aria-hidden="true"><div><b>0</b><small>days</small></div><div><b>00</b><small>hours</small></div><div><b>00</b><small>min</small></div><div><b>00</b><small>sec</small></div></div>' : "") +
      '<p class="ny2-sub"></p><div class="ny2-logo">' + wordmark() + "</div></div>" +
      (lay === "phone" ? [["4.5vw", 118, 1], ["95.5vw", 156, 0]] : lay === "land" ? [["1.5vw", 120, 1], ["50.5vw", 60, 0]] : [["3vw", 168, 1], ["21vw", 52, 0], ["39vw", 78, 1]]).map(function (o, j) {
        return '<span class="ny2-orn" aria-hidden="true" style="left:calc(' + o[0] + ' - 11px);--len:' + o[1] + "px;animation-delay:-" + (j * 1.7).toFixed(1) + 's">' + ornament(o[2]) + "</span>"; }).join("") +
      '<div class="ny2-conf" aria-hidden="true"></div>' +
      '<div class="ny2-ctl"><span class="ny2-pvtag">Preview &middot; nothing is saved</span><button type="button" class="ny2-snd" aria-pressed="false">Sound off</button><button type="button" class="ny2-skip">Skip</button></div>' +
      '<p class="ny2-sr" aria-live="polite"></p>';
    D.body.appendChild(ov); H.classList.add("ny2-playing");
    if (opening && beforeMid) ov.classList.add("ny2-count-on");
    var cv = ov.querySelector(".ny2-cv"), N = Night(cv), frameEl = ov.querySelector(".ny2-frame"), phBox = ov.querySelector(".ny2-ph"), txt = ov.querySelector(".ny2-txt");
    var sub = ov.querySelector(".ny2-sub"), sr = ov.querySelector(".ny2-sr"), skip = ov.querySelector(".ny2-skip"), snd = ov.querySelector(".ny2-snd");
    var placed = null;
    // the words fireworks must never burst over: each line's own box (not the whole column)
    function avoid() { if (!N) return; N.avoid = [].map.call(ov.querySelectorAll(".ny2-kick, .ny2-greet span, .ny2-year, .ny2-ten, .ny2-count, .ny2-sub, .ny2-logo .ny2-wm, .ny2-ctl"), function (e) {
      var r = e.getBoundingClientRect(); if (!r.width || !r.height) return null; var cx = (r.left + r.right) / 2, hw = Math.min(r.width, (e.scrollWidth || r.width)) / 2;
      if (e.classList.contains("ny2-year") || e.classList.contains("ny2-ten")) { var kids = e.querySelectorAll("span, b"), l = 1e9, rr = -1e9; [].forEach.call(kids, function (k) { var q = k.getBoundingClientRect(); if (q.width) { l = Math.min(l, q.left); rr = Math.max(rr, q.right); } }); if (rr > l) return { left: l, right: rr, top: r.top, bottom: r.bottom + 30 }; }
      return { left: cx - hw, right: cx + hw, top: r.top, bottom: r.bottom }; }).filter(Boolean);
      if (layout() !== "phone") { var t = txt.getBoundingClientRect(); N.avoid.push({ left: t.left + t.width * 0.18, right: t.right - t.width * 0.18, top: t.top + t.height * 0.25, bottom: t.bottom - t.height * 0.2 }); } }
    function measure() {
      N.frame = frameEl.getBoundingClientRect(); N.text = txt.getBoundingClientRect(); avoid();
      placed = fillPhoto(phBox, stem, { alt: info.name ? info.name + " (" + info.sci + ")" : "", tx: lay === "desk" ? 0.5 : 0.5, ty: lay === "phone" ? 0.62 : 0.6 });
      [].forEach.call(ov.querySelectorAll(".ny2-tile"), function (t) { fillPhoto(t, t.getAttribute("data-k"), {}); });
    }
    measure();
    function sndLabel() { snd.textContent = SOUND ? "Sound on" : "Sound off"; snd.setAttribute("aria-pressed", String(SOUND)); }
    snd.addEventListener("click", function () { SOUND = !SOUND; sndLabel(); if (SOUND) chime([660], 0.03); });
    var prevFocus = D.activeElement; setTimeout(function () { try { skip.focus({ preventScroll: true }); } catch (e) {} }, 80);

    /* ---- the score: [time in seconds, what] ---- */
    var T = [], set = function (t, f) { T.push([t, f, false]); }, cls = function (c) { return function () { ov.classList.add(c); }; };
    var scene = function (n) { return function () { ov.setAttribute("data-scene", String(n)); }; };
    var sFresh = false;
    new MutationObserver(function () { setTimeout(avoid, 700);
      // the S is drawn again as the logo appears (by then the page's festival logos are surely loaded)
      if (!sFresh && ov.classList.contains("ny2-logo-in")) { sFresh = true; var o = ov.querySelector(".ny2-wm .snake-s"); if (o) o.outerHTML = markS(); }
    }).observe(ov, { attributes: true, attributeFilter: ["class", "data-scene"] });
    var rate = 0, nextFire = 0, END = 0, salvos = [];
    function salvo(n, kinds) { return function () { var f = N.frame; for (var i = 0; i < n; i++) (function (i) { setTimeout(function () { if (ended) return; var side = i % 2 ? 1 : -1, x = f ? (side > 0 ? f.right + 40 + Math.random() * 90 : f.left - 40 - Math.random() * 90) : N.w * (0.2 + 0.6 * Math.random());
      if (x < 30 || x > N.w - 30) x = N.w * (0.15 + 0.7 * Math.random()); var y = f ? f.top + (Math.random() * 0.45 - 0.15) * f.height : N.h * 0.25; if (y < 30) y = 30 + Math.random() * 60;
      var p = N.hit(x, y) ? N.spot() : [x, y];
      N.launch({ at: p, kind: kinds[i % kinds.length], sch: SCHEMES[i % SCHEMES.length], depth: 0.8 + Math.random() * 0.2 }); }, i * 140); })(i); }; }
    function confetti(n) { if (still) return; var c = ov.querySelector(".ny2-conf"), cols = ["#F2D28A", "#E8C77E", "#DCE3EE", "#FFFFFF", "#5FC497", "#C9A24E"], h = "";
      for (var i = 0; i < n; i++) h += '<i style="--x:' + (Math.random() * 100).toFixed(1) + "%;--c:" + cols[i % cols.length] + ";--t:" + (5 + Math.random() * 3).toFixed(2) + "s;--d:" + (Math.random() * 2.4).toFixed(2) + "s;--dx:" + ((Math.random() - 0.5) * 120).toFixed(0) + "px;--r:" + ((Math.random() - 0.5) * 720).toFixed(0) + 'deg"></i>';
      c.innerHTML = h; }
    var tickTimer = 0;
    function countTick() { var b = ov.querySelectorAll(".ny2-count b"); if (!b.length) return; var l = Math.max(0, MID - now()), s = Math.floor(l / 1000);
      var v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; for (var i = 0; i < 4; i++) { var t = i ? ("0" + v[i]).slice(-2) : String(v[i]); if (b[i].textContent !== t) b[i].textContent = t; } }
    if (opening) {
      if (beforeMid) { countTick(); tickTimer = setInterval(countTick, 250); }
      set(0, cls("ny2-in")); set(0.3, function () { rate = 0.35; });
      set(1.9, function () { ov.classList.add("ny2-focus"); ov.setAttribute("data-scene", "focus"); });
      set(2.1, function () { rate = 1.5; nextFire = 0; N.launch(); N.launch(); });
      set(2.5, function () { ov.classList.add("ny2-year-in"); sub.textContent = beforeMid ? "" : "Thank you for exploring snakes with us."; });
      set(2.7, cls("ny2-greet-in")); set(2.9, function () { confetti(phone() ? 12 : 20); });
      set(3.3, cls("ny2-logo-in"));
      set(4.6, salvo(4, ["peony", "chrys", "ring", "willow"]));
      set(7.2, function () { rate = 0; }); END = 8.4;
    } else {
      var base = ten ? 11 : 0, start = mode === "midnight" ? 2.8 : 0;
      if (ten) {
        set(0, cls("ny2-in")); set(0, cls("ny2-focus"));
        for (var s = 10; s >= 1; s--) (function (s) { set(10 - s + 0.4, function () { var b = ov.querySelector(".ny2-ten b"); b.textContent = String(s); b.classList.remove("ny2-tick"); void b.offsetWidth; b.classList.add("ny2-tick"); sub.textContent = s === 1 ? "second to 2027" : "seconds to 2027"; ov.setAttribute("data-scene", "ten"); if (s <= 3) chime([1320], 0.015); }); })(s);
        set(10.4, function () { ov.classList.remove("ny2-ten-on"); sub.textContent = ""; });
        base = 10.4 - 2.6;   // the year arrives straight away and the transformation follows
      }
      set(base + 0, cls("ny2-in")); if (!ten) set(base + 0, scene(1));
      set(base + 1.3, function () { if (!ten) ov.setAttribute("data-scene", "2"); rate = 0.9; nextFire = 0; N.launch(); });
      set(base + 2.8, function () { ov.classList.add("ny2-year-in"); ov.setAttribute("data-scene", "3"); sub.textContent = "Goodbye, 2026"; rate = 0.7; });
      set(base + 5.6, function () { ov.setAttribute("data-scene", "4"); sub.textContent = ""; transform(2.6); });
      set(base + 8.4, function () { ov.classList.add("ny2-done"); chime(); sr.textContent = "2027"; ringBurst(); });
      set(base + 8.8, function () { rate = 2.0; ov.setAttribute("data-scene", "5"); sub.textContent = "Welcome, 2027"; });
      set(base + 10.6, salvo(6, ["peony", "ring", "chrys", "willow", "palm", "crossette"]));
      set(base + 11.6, function () { rate = 3.0; });
      set(base + 12.3, salvo(8, ["willow", "chrys", "ring", "peony"]));
      set(base + 12.6, function () { ov.classList.add("ny2-greet-in"); ov.setAttribute("data-scene", "6"); sub.textContent = ""; var kb = ov.querySelector(".ny2-kick b"); if (kb) kb.textContent = "1 January 2027"; sr.textContent = "Happy New Year 2027!"; });
      set(base + 13.5, cls("ny2-ex-in"));
      set(base + 14.2, function () { ov.classList.add("ny2-logo-in"); confetti(phone() ? 14 : 24); sub.textContent = "Thank you for exploring snakes with us in 2026."; });
      set(base + 15.4, function () { rate = 1.2; }); set(base + 17.6, function () { rate = 0; });
      set(base + 19.0, function () { ov.setAttribute("data-scene", "7"); });
      END = base + 19.6;
      if (start) T.forEach(function (e) { if (e[0] < start) { e[2] = true; e[1](); } });
    }
    if (still) {
      // reduce motion: no fireworks loop - the night drawn once, words cross-fade (about 8 s)
      T = []; ov.classList.add("ny2-in", "ny2-focus");
      if (opening) { set(0.2, cls("ny2-year-in")); set(0.6, cls("ny2-greet-in")); set(1.0, cls("ny2-logo-in")); END = 5; }
      else { set(0.2, cls("ny2-year-in")); set(2.2, function () { ov.classList.add("ny2-morph", "ny2-done"); sr.textContent = "2027"; }); set(3.4, function () { ov.classList.add("ny2-greet-in", "ny2-ex-in"); sr.textContent = "Happy New Year 2027!"; }); set(4.4, cls("ny2-logo-in")); END = 9; }
    }
    /* scene 4: the 6 sinks away while a spark draws the new 7 (its top bar, then its stem), revealing the real digit */
    var morph = null;
    function transform(dur) {
      ov.classList.add("ny2-morph");
      var n = ov.querySelector(".ny2-n"), o = ov.querySelector(".ny2-o"); if (!n) return;
      var r = n.getBoundingClientRect(), cs = getComputedStyle(n), font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      // find the 7's ink: draw it once off screen at the same size
      var c = D.createElement("canvas"), cw = Math.ceil(r.width), chh = Math.ceil(r.height); c.width = cw; c.height = chh;
      var x = c.getContext("2d"); x.font = font; x.textBaseline = "alphabetic"; x.fillStyle = "#fff";
      var m = x.measureText("7"), asc = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || chh * 0.8, desc = m.fontBoundingBoxDescent || 0, base0 = (chh - (asc + desc)) / 2 + asc;
      x.fillText("7", 0, base0);
      var d = x.getImageData(0, 0, cw, chh).data, top = -1, bot = -1, l = cw, rr = 0, X, Y;
      for (Y = 0; Y < chh; Y++) for (X = 0; X < cw; X++) if (d[(Y * cw + X) * 4 + 3] > 120) { if (top < 0) top = Y; bot = Y; if (X < l) l = X; if (X > rr) rr = X; }
      var bx0 = l, bx1 = rr, barY = top, bh = 0;
      if (top >= 0) { for (Y = top; Y < bot; Y++) { var cnt = 0; for (X = l; X <= rr; X++) if (d[(Y * cw + X) * 4 + 3] > 120) cnt++; if (cnt < (rr - l) * 0.5) break; } bh = Math.max(2, Y - top); barY = top + bh / 2; }
      var botX = l; if (top >= 0) { var sx = 0, sn = 0; for (Y = bot - 2; Y <= bot; Y++) for (X = l; X <= rr; X++) if (d[(Y * cw + X) * 4 + 3] > 120) { sx += X; sn++; } botX = sn ? sx / sn : l + (rr - l) * 0.4; }
      // the old 6's embers (a few points of its ink, drifting down as it fades)
      if (N && !still) { var oc = o.getBoundingClientRect(), pts = []; x.clearRect(0, 0, cw, chh); x.fillText("6", 0, base0); var d6 = x.getImageData(0, 0, cw, chh).data;
        for (Y = 0; Y < chh; Y += 5) for (X = 0; X < cw; X += 5) if (d6[(Y * cw + X) * 4 + 3] > 120 && Math.random() < 0.35) pts.push([oc.left + X, oc.top + Y]); N.embersFrom(pts.slice(0, 60)); }
      c.width = c.height = 0;
      if (top < 0 || !N) { ov.classList.add("ny2-done"); return; }
      var A = [r.left + bx0, r.top + barY], B = [r.left + bx1, r.top + barY], C = [r.left + botX, r.top + bot];
      var l1 = Math.hypot(B[0] - A[0], B[1] - A[1]), l2 = Math.hypot(C[0] - B[0], C[1] - B[1]);
      morph = { t: 0, dur: dur, A: A, B: B, C: C, f1: l1 / (l1 + l2), el: n, r: r, top: top, bh: bh, bx0: bx0, bx1: bx1, bot: bot };
      N.trace = []; N.pen = { x: A[0], y: A[1], lw: Math.max(3, bh * 0.55) }; N.traceLw = N.pen.lw;
    }
    function morphStep(dt) {
      if (!morph) return; var M = morph; M.t += dt / M.dur; var k = Math.min(1, M.t), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, px, py, clip;
      if (e < M.f1) { var u = e / M.f1; px = M.A[0] + (M.B[0] - M.A[0]) * u; py = M.A[1];
        clip = "polygon(0 0, " + (px - M.r.left + 2).toFixed(1) + "px 0, " + (px - M.r.left + 2).toFixed(1) + "px " + (M.top + M.bh + 3).toFixed(1) + "px, 0 " + (M.top + M.bh + 3).toFixed(1) + "px)"; }
      else { var v = (e - M.f1) / (1 - M.f1); px = M.B[0] + (M.C[0] - M.B[0]) * v; py = M.B[1] + (M.C[1] - M.B[1]) * v;
        var yy = (py - M.r.top + M.bh * 0.9).toFixed(1); clip = "polygon(0 0, 100% 0, 100% " + yy + "px, 0 " + yy + "px)"; }
      M.el.style.clipPath = clip; M.el.style.webkitClipPath = clip;
      N.pen.x = px; N.pen.y = py; N.trace.push([px, py]);
      if (k >= 1) { morph = null; N.pen = null; N.traceFade = 1; M.el.style.clipPath = ""; ov.classList.add("ny2-done"); }
    }
    function ringBurst() { if (!N || still) return; var r = ov.querySelector(".ny2-year").getBoundingClientRect(); N.burst(r.left + r.width * 0.86, r.top + r.height * 0.45, "ring", ["gold", "silver"], 0.75); }

    /* ---- the clock: the sum of the frames' (clamped) durations - a hidden tab or a stalled frame never jumps ahead ---- */
    var EL = 0, lastNow = performance.now(), raf = 0, ended = false, glowAt = 0, lastScene = "";
    if (mode === "midnight") EL = 2.8;
    function frame() {
      if (ended) return;
      var tn = performance.now(), dms = Math.max(0, Math.min(100, tn - lastNow)); lastNow = tn;
      if (D.hidden) { raf = requestAnimationFrame(frame); return; }
      EL += dms / 1000 * SPEED;
      for (var i = 0; i < T.length; i++) if (!T[i][2] && EL >= T[i][0]) { T[i][2] = true; try { T[i][1](); } catch (e) { if (W.console) console.error(e); } }
      if (!still) {
        var w0 = performance.now();
        if (rate > 0 && EL >= nextFire && N.rockets.length < (phone() ? 5 : 8)) { N.launch(); nextFire = EL + (1 / rate) * (0.6 + Math.random() * 0.8); }
        morphStep(Math.min(0.05, dms / 1000));
        N.step(Math.min(0.05, dms / 1000), EL);
        if (tn - glowAt > 90) { glowAt = tn; ov.style.setProperty("--g", (N.glow || 0).toFixed(2)); }
        STATS.frames++; STATS.work.push(performance.now() - w0); if (STATS.work.length > 900) STATS.work.shift();
      }
      if (EL >= END) { finish(false); return; }
      raf = requestAnimationFrame(frame);
    }
    function onResize() { lay = layout(); ov.className = ov.className.replace(/ny2-L-\w+/, "ny2-L-" + lay); N.size(); measure(); if (still) N.still(); }
    var rT = 0, onRz = function () { clearTimeout(rT); rT = setTimeout(onResize, 120); };
    W.addEventListener("resize", onRz);
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); finish(true); } }
    D.addEventListener("keydown", onKey, true);
    skip.addEventListener("click", function () { finish(true); });
    function finish(skipped) {
      if (ended) return; ended = true; cancelAnimationFrame(raf); clearInterval(tickTimer); clearTimeout(rT);
      W.removeEventListener("resize", onRz); D.removeEventListener("keydown", onKey, true);
      STATS.shows++; if (skipped) STATS.skipped++; STATS.running = false;
      // scene 7: the night dissolves into the homepage (the page under it was never reloaded or scrolled)
      ov.classList.add("ny2-out"); if (skipped) ov.classList.add("ny2-quick");
      var gone = function () { var i = FADING.indexOf(gone); if (i >= 0) FADING.splice(i, 1); if (N) N.release(); N = null; if (ov.parentNode) ov.remove(); };
      FADING.push(gone); setTimeout(gone, skipped || still ? 340 : 950);
      H.classList.remove("ny2-playing");
      if (CUR === api) CUR = null;
      try { if (prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true }); } catch (e) {}
      if (done) try { done(skipped ? "skipped" : "done"); } catch (e) {}
    }
    var api = CUR = { finish: finish, mode: mode, el: ov, night: function () { return N; }, placed: function () { return placed; }, scene: function () { return ov.getAttribute("data-scene"); }, time: function () { return EL; } };
    STATS.running = true; STATS.last = mode;
    if (still) { N.still(); }
    raf = requestAnimationFrame(frame);
    return api;
  }

  /* ================= the homepage in the preview: the cover photo's party hat, the New Year logo ================= */
  var heroRO = null;
  function dressHero() {
    var hero = D.getElementById("sl-hero"); if (!hero) return;
    var im = hero.querySelector(".hero-media img:not(.hero-fill)"); if (!im) return;
    var m = /\/hero\/([a-z-]+?)-\d+\.webp/.exec(im.currentSrc || im.src || ""), key = m && m[1], P = key && HATS[key];
    var L = hero.querySelector(".ny2-hatl");
    if (!P || !im.naturalWidth) { if (L) L.hidden = true; return; }
    if (!L) { L = D.createElement("div"); L.className = "ny2-hatl"; L.setAttribute("aria-hidden", "true"); im.parentNode.insertBefore(L, im.nextSibling); }
    if (L.__key !== key) { L.innerHTML = ""; L.__key = key; }
    L.hidden = false;
    var bw = im.offsetWidth, bh = im.offsetHeight, nw = im.naturalWidth, nh = im.naturalHeight, cs = getComputedStyle(im);
    var k = cs.objectFit === "cover" ? Math.max(bw / nw, bh / nh) : Math.min(bw / nw, bh / nh), cw = nw * k, ch = nh * k;
    var pos = cs.objectPosition.split(" "), px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1] || "50%") / 100; if (isNaN(px)) px = 0.5; if (isNaN(py)) py = 0.5;
    L.style.position = "absolute"; L.style.left = im.offsetLeft + "px"; L.style.top = im.offsetTop + "px"; L.style.width = bw + "px"; L.style.height = bh + "px"; L.style.overflow = "hidden";
    placeHat(L, key, cw, ch, (bw - cw) * px, (bh - ch) * py);
  }
  function dressHome() {
    try { if (W.SL_MARK && SL_MARK.set) SL_MARK.set("newyear"); } catch (e) {}   // the header's New Year logo (party hat on the S, the real tick)
    var im = D.querySelector("#sl-hero .hero-media img:not(.hero-fill)");
    if (im) { if (im.complete) dressHero(); im.addEventListener("load", dressHero); if (W.ResizeObserver && !heroRO) { heroRO = new ResizeObserver(function () { dressHero(); }); heroRO.observe(im); } }
  }

  /* ================= the hat gallery (preview tool) ================= */
  function gallery() {
    var old = D.querySelector(".ny2-gal"); if (old) { old.remove(); return; }
    var keys = Object.keys(HATS), g = D.createElement("div"); g.className = "ny2-gal"; g.setAttribute("role", "dialog"); g.setAttribute("aria-label", "Party hats on every photograph");
    g.innerHTML = '<button type="button" class="ny2-gal-x">Close</button><h2>Party hats on every photograph that has a head position</h2><p>' + keys.length +
      " photographs (wall tiles and cover photos). The photos themselves are never changed - the hat is a separate layer. Photos without a measured head get no hat.</p>" +
      '<div class="ny2-gal-g">' + keys.map(function (k) { var I = photoInfo(k) || {}, P = HATS[k]; return '<figure><div class="ny2-gph" data-k="' + esc(k) + '" style="--ar:' + (P[7] ? (P[7] / P[8]).toFixed(3) : "1.5436") + '"></div><figcaption>' + esc(I.name || k) + (I.sci ? " &middot; <i>" + esc(I.sci) + "</i>" : "") + (P[4] ? " &middot; facing left" : " &middot; facing right") + (Math.abs(P[5]) > 40 ? " (towards us)" : "") + "</figcaption></figure>"; }).join("") + "</div>";
    D.body.appendChild(g);
    g.querySelector(".ny2-gal-x").addEventListener("click", function () { g.remove(); });
    [].forEach.call(g.querySelectorAll(".ny2-gph"), function (b) { var k = b.getAttribute("data-k"); var r = fillPhoto(b, k, { zoom: 1.12, tx: 0.5, ty: 0.56 });   // (a touch of zoom gives room to keep every hat whole;
      if (r && !r.hat) fillPhoto(b, k, { zoom: 1.45, tx: 0.5, ty: 0.62 }); });                     //  a head right at the top needs more)
    return g;
  }

  /* ================= the preview panel ================= */
  var PANEL = null;
  function panel() {
    if (PANEL) return PANEL;
    PANEL = D.createElement("div"); PANEL.className = "ny2-panel"; PANEL.setAttribute("role", "region"); PANEL.setAttribute("aria-label", "New Year 2027 redesign preview");
    PANEL.innerHTML = '<button type="button" class="ny2-panel-tog" aria-expanded="false">New Year preview</button><div class="ny2-panel-body">' +
      '<p class="ny2-panel-h">New Year 2027 redesign &middot; preview<small>Only in this tab. Nothing is saved, recorded or awarded. Everyone else still sees today&rsquo;s version.</small></p>' +
      '<div class="ny2-panel-g">' +
      '<button type="button" data-a="opening">New Year opening</button><button type="button" data-a="visit">Full celebration</button>' +
      '<button type="button" data-a="ten">Final ten seconds</button><button type="button" data-a="midnight">Midnight 2026&rarr;2027</button>' +
      '<button type="button" data-a="jan1">1 January visitor</button><button type="button" data-a="replay">Replay</button>' +
      '<button type="button" data-a="photo">Next snake photo</button><button type="button" data-a="hats">All party hats</button>' +
      '<button type="button" data-a="calm" aria-pressed="false">Reduced motion</button><button type="button" data-a="exit">Exit preview</button>' +
      '</div><p class="ny2-panel-info"></p></div>';
    D.body.appendChild(PANEL);
    var info = PANEL.querySelector(".ny2-panel-info");
    function upd() { var l = layout(); info.textContent = "Layout now: " + (l === "desk" ? "desktop" : l === "land" ? "phone landscape" : "phone portrait") + " (" + W.innerWidth + " x " + W.innerHeight + "). Photo: " + ((photoInfo(featured()) || {}).name || featured()) + ". Rotate or resize to check the other layouts."; }
    upd(); W.addEventListener("resize", upd);
    PANEL.querySelector(".ny2-panel-tog").addEventListener("click", function () { var o = PANEL.classList.toggle("open"); this.setAttribute("aria-expanded", String(o)); upd(); });
    var lastMode = "visit";
    PANEL.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-a]"); if (!b) return; var a = b.getAttribute("data-a");
      if (a === "calm") { calmForced = !calm(); b.setAttribute("aria-pressed", String(calmForced)); return; }
      if (a === "photo") { var i = photoList.indexOf(featured()); forcedStem = photoList[(i + 1) % photoList.length]; upd(); return; }
      if (a === "hats") { gallery(); return; }
      if (a === "exit") { try { sessionStorage.removeItem("sl-ny2-pv"); } catch (er) {} var u = new URL(location.href); u.searchParams.delete("ny2027preview"); u.searchParams.delete("ny2scene"); u.searchParams.delete("ny2photo"); location.replace(u.pathname + u.search + u.hash); return; }
      if (a === "replay") a = lastMode;
      if (a === "jan1") { jan1(); lastMode = "jan1"; return; }
      lastMode = a; PANEL.classList.remove("open"); play(a);
    });
    return PANEL;
  }
  // the 1 January visitor: the page shows 1 January (the existing season preview's pretend DISPLAY clock - nothing unlocks;
  // its own sessionStorage namespace marks the old celebration as seen for this tab, so only the new one plays), then the celebration
  function jan1() {
    try { sessionStorage.setItem("sl-season-pv:seen:newyear2027", "done"); } catch (e) {}
    try { var EV = W.SL_EVENTS; if (EV && EV.seasonPreviewAt && EV.wallMs) EV.seasonPreviewAt(EV.wallMs("2027-01-01T14:00:00Z")); } catch (e) {}
    if (PANEL) PANEL.classList.remove("open");
    play("visit", function () { dressHome(); });
  }

  /* ================= start: the New Year opening in place of the page's own opening ================= */
  function whenIntroDone(cb) { if (W.__introDone) return cb(); D.addEventListener("sl-intro-done", function f() { D.removeEventListener("sl-intro-done", f); cb(); }); setTimeout(function () { if (W.__introDone) cb(); }, 15000); }
  function boot() {
    var q = null; try { q = new URLSearchParams(location.search); } catch (e) {}
    var sc = (q && q.get("ny2scene")) || "opening", ph0 = q && q.get("ny2photo");
    if (ph0 && HATS[ph0]) forcedStem = ph0;
    var go = function () {
      panel(); dressHome();
      H.classList.remove("ny2-cover");
      if (sc === "none") return;
      var m = /^(opening|visit|ten|midnight|jan1)$/.test(sc) ? sc : "opening";
      if (m === "jan1") return jan1();
      play(m, function () {
        // the page's own opening (hidden under ours) is hurried to its end, so the homepage is what we dissolve into
        if (!W.__introDone && W.__dismissIntro) try { W.__dismissIntro(); } catch (e) {}
        dressHome();
      });
    };
    // the photo wall and the cover photo need the page's photo list; start as soon as the body is there
    var started = false, t0 = Date.now(), poll = function () { if (started) return; if ((D.body && D.getElementById("sl-hero") && D.querySelector(".sl-header svg.sl-tick")) || Date.now() - t0 > 20000) { started = true; go(); } else setTimeout(poll, 50); };
    poll(); D.addEventListener("DOMContentLoaded", poll);
  }

  W.SL_NY2 = {
    play: play, stats: function () { var a = STATS.work.slice().sort(function (x, y) { return x - y; }); return { shows: STATS.shows, skipped: STATS.skipped, peak: STATS.peak, frames: STATS.frames, running: STATS.running, last: STATS.last, hats: STATS.hats,
      workMedian: a.length ? +a[a.length >> 1].toFixed(2) : 0, workP95: a.length ? +a[Math.floor(a.length * 0.95)].toFixed(2) : 0, canvases: D.querySelectorAll(".ny2-ov canvas").length }; },
    current: function () { return CUR; }, hats: HATS, placeHat: placeHat, fillPhoto: fillPhoto, wordmark: wordmark, gallery: gallery, dressHero: dressHero,
    calm: function (v) { calmForced = v == null ? null : !!v; }, photo: function (s) { if (s == null) return featured(); forcedStem = HATS[s] ? s : null; return featured(); }, photos: photoList, jan1: jan1,
    whenIntroDone: whenIntroDone, speed: function (n) { SPEED = n > 0 ? n : 1; }, version: "ny2027-v2"
  };
  boot();
})();
/* ==== /ny2027-v2 ==== */
