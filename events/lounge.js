/* SnakeList events preview - the Midnight Observatory (New Year 2026-2027; preview key "newyear").
   The New Year's answer to the Christmas Cabin: a tab beside the Species Checklist (id tab-lounge, ?tab=lounge - the
   names of the earlier "Midnight Lounge" are kept so links and tests still work). Fetched by events/newyear.js only
   while the New Year preview is showing; nothing loads for anyone else.

   H16 (Dec 2026, Eduardo "not happy with the New Year preview") - a real room you can look around, not a flat panel:
     * on a device with WebGL the stage holds events/observatory.js, a 3D rotunda above Lisbon at midnight (three.js
       from species/3d/, both fetched the first time the Observatory or the midnight moment opens - never before);
       the 2D layered room below is kept for devices without WebGL (or if the 3D cannot start).
     * look around: drag (mouse / one finger; a vertical swipe still scrolls the page), the arrow keys and + / - on
       the focused view, pinch, the wheel in full screen; "Reset view" appears once you have moved. Bounded and eased.
     * things you can use glow softly under the pointer; small markers (not tab stops) show where they are and the
       line under the scene names them. Every action is also in ONE list of buttons under the scene.
     * activities: the telescope quiz, seven lucky charms hidden in the room, the firework maker (design one, launch
       it from the window), the collection (one medal per achievement, lit in the vitrine), the featured species, your
       year in review, decorating the window, the rewards - counted only during the event (EV.seasonal.noteNY).
     * the midnight moment plays inside this same room (stage() / unstage(), used by newyear.js celebrate()).
   Its own memory: localStorage sl-ny-lounge { fw, deco, fwd, hinted }; charms found in the preview only for the visit
   (sessionStorage sl-ny-charms-pv). */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.pub || EV.lounge || !EV.newYear) return;
  var D = document, esc = EV.esc, NYX = EV.newYear, ic = NYX.icon;
  var KEY = "sl-ny-lounge", ST = EV.ls.get(KEY, null) || {}; if (ST.fw == null) ST.fw = true;
  function save() { EV.ls.set(KEY, ST); }
  var RM = function () { return EV.reducedMotion(); };
  var L = { root: null, fw: null, t: 0, pan: 0, vb: null, mode: null, obs: null };
  var VW = 1200, VH = 700;

  function rnd(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }

  /* ================= the layers ================= */
  // 1. the sky: deep navy to a faint glow at the horizon, stars, a quiet moon
  function skyLayer() {
    var r = rnd(7), st = "";
    for (var i = 0; i < 150; i++) { var x = -300 + r() * 1800, y = 10 + r() * 420, a = (.25 + r() * .65).toFixed(2), s = r() < .12 ? 1.5 : r() < .5 ? .9 : .6; st += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + s + '" opacity="' + a + '"/>'; }
    return '<defs><linearGradient id="nl-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040A1C"/><stop offset=".55" stop-color="#0B1736"/><stop offset=".8" stop-color="#172A55"/><stop offset="1" stop-color="#22366A"/></linearGradient>' +
      '<linearGradient id="nl-glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4F86" stop-opacity="0"/><stop offset=".75" stop-color="#4A5C8E" stop-opacity=".45"/><stop offset="1" stop-color="#6A6A84" stop-opacity=".5"/></linearGradient>' +
      '<radialGradient id="nl-moon" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#F3EEDC" stop-opacity=".22"/><stop offset="1" stop-color="#F3EEDC" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="-400" y="0" width="2000" height="700" fill="url(#nl-sky)"/><rect x="-400" y="330" width="2000" height="140" fill="url(#nl-glow)"/><g fill="#F4F1E6">' + st + "</g>" +
      '<g transform="translate(676 142)"><circle r="44" fill="url(#nl-moon)"/><circle r="15" fill="#F1ECDB"/><circle cx="-4" cy="-3" r="3" fill="#DCD5C0" opacity=".5"/><circle cx="5" cy="5" r="2" fill="#DCD5C0" opacity=".45"/></g>';
  }
  // 2. the city across the river: a hazy far shore, the bridge, the near city with lit windows, reflections
  function cityLayer() {
    var r = rnd(3), far = "", near = "", lit = "", refl = "", x;
    for (x = -300; x < 1500;) { var w = 40 + r() * 90, h = 14 + r() * 26; far += "L" + f1(x) + " " + f1(424 - h) + "L" + f1(x + w) + " " + f1(424 - h * (.6 + r() * .4)); x += w; }
    for (x = -300; x < 1500;) {
      var bw = 16 + r() * 30, bh = 18 + r() * 56, y = 452 - bh; near += '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(bw) + '" height="' + f1(bh + 2) + '"/>';
      for (var k = 0; k < 4; k++) if (r() < .5) { var lx = x + 3 + r() * (bw - 7), ly = y + 4 + r() * (bh - 10); lit += '<rect x="' + f1(lx) + '" y="' + f1(ly) + '" width="2.2" height="3"/>'; if (r() < .35) refl += '<rect x="' + f1(lx) + '" y="' + f1(462 + r() * 30) + '" width="2" height="' + f1(6 + r() * 14) + '"/>'; }
      x += bw + 1 + r() * 3;
    }
    // the bridge: two towers in silhouette, the main cables, hangers and the deck lights (a nod to Lisbon's river)
    var cab = "", dl = "", i, T1 = 520, T2 = 690, TOPY = 360, DECK = 428;
    for (i = 0; i <= 20; i++) { var bx = T1 + i * (T2 - T1) / 20, tt = i / 20, cy = TOPY + 4 * (DECK - 14 - TOPY) * tt * (1 - tt); cab += "M" + f1(bx) + " " + f1(cy) + "V" + DECK; }
    for (i = 0; i < 26; i++) dl += '<circle cx="' + f1(380 + i * 18) + '" cy="' + (DECK - 1.5) + '" r="1.1"/>';
    return '<defs><linearGradient id="nl-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14254D"/><stop offset="1" stop-color="#070E24"/></linearGradient></defs>' +
      '<path d="M-400 700V424' + far + 'L1600 424V700Z" fill="#122149" opacity=".9"/>' +
      '<rect x="-400" y="440" width="2000" height="260" fill="url(#nl-river)"/>' +
      '<g fill="#08112A">' + near + "</g>" +
      '<g stroke="#070D22" fill="none"><path d="M360 ' + DECK + 'H860" stroke-width="5"/><path d="M' + T1 + ' ' + TOPY + 'Q605 ' + (DECK + 30) + ' ' + T2 + ' ' + TOPY + 'M' + T1 + ' ' + TOPY + 'Q450 ' + (DECK - 30) + ' 380 ' + DECK + 'M' + T2 + ' ' + TOPY + 'Q760 ' + (DECK - 30) + ' 840 ' + DECK + '" stroke-width="1.8"/><path d="' + cab + '" stroke-width=".7" opacity=".9"/></g>' +
      '<g fill="#070D22"><path d="M' + (T1 - 6) + ' ' + (DECK + 12) + 'V' + TOPY + 'h4v-4h4v4h4V' + (DECK + 12) + 'z"/><path d="M' + (T2 - 6) + ' ' + (DECK + 12) + 'V' + TOPY + 'h4v-4h4v4h4V' + (DECK + 12) + 'z"/></g>' +
      '<g fill="#F0C46E" opacity=".85">' + dl + '<circle cx="' + T1 + '" cy="' + (TOPY - 6) + '" r="1.6" fill="#E05A4A"/><circle cx="' + T2 + '" cy="' + (TOPY - 6) + '" r="1.6" fill="#E05A4A"/></g>' +
      '<g fill="#E9D3A0" opacity=".72">' + lit + '</g><g fill="#E9D3A0" opacity=".22">' + refl + "</g>" +
      '<rect x="-400" y="452" width="2000" height="1.4" fill="#E2C98F" opacity=".12"/>';
  }
  // 3. the room
  var ARCH = "M450 472V196A150 150 0 0 1 750 196V472Z";
  function medalArt(x, y, cols, glyph, dim) {
    return '<g transform="translate(' + x + " " + y + ')"' + (dim ? ' opacity=".45"' : "") + '><path d="M-6-22L0-10 6-22" fill="none" stroke="' + cols[2] + '" stroke-width="3"/><circle r="12" fill="' + cols[1] + '" stroke="' + cols[2] + '" stroke-width="1.6"/><circle r="8" fill="none" stroke="' + cols[0] + '" stroke-opacity=".7"/>' + (glyph || "") +
      '<path d="M-7-6a10 10 0 0 1 7-4" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>';
  }
  function hot(id, label, box, inner) {
    // a touchable thing: a quiet outline on hover (no label on top of the scene - its name shows under the stage)
    return '<g class="nl-hot" data-hot="' + id + '" data-label="' + esc(label) + '">' + inner +
      '<rect class="nl-hl" x="' + box[0] + '" y="' + box[1] + '" width="' + box[2] + '" height="' + box[3] + '" rx="10"/>' +
      '<rect class="nl-hit" x="' + box[0] + '" y="' + box[1] + '" width="' + box[2] + '" height="' + box[3] + '" fill="transparent"/></g>';
  }
  function cabinet() {
    var it = NYX.rewards(), earned = function (id) { return it.some(function (x) { return x.id === id && x.status === "earned"; }); };
    var G = ["#F3E2B3", "#E2C98F", "#9C7B42"], S = ["#F4F6FA", "#C9D1DC", "#7F8B9E"], EM = ["#BFE8D2", "#3BA977", "#1E6B4B"];
    var medals = medalArt(196, 300, G, '<text y="4" text-anchor="middle" font-size="9" font-weight="800" fill="#2A2010" font-family="SL Outfit,Inter,sans-serif">27</text>', !earned("n-collector")) +
      medalArt(236, 300, S, '<path d="M3-5A6 6 0 1 0 5 3 4.6 4.6 0 1 1 3-5z" fill="#1B2A55"/>', !earned("n-midnight")) +
      medalArt(276, 300, EM, '<path d="M0-6l1.7 4 4.3.3-3.3 2.8 1 4.2L0 3.2-3.7 5.5l1-4.2L-6-1.7l4.3-.3z" fill="#F3E2B3"/>', !earned("n-explorer"));
    // the featured species: a little gold-ringed snake (black with gold rings) on a cream specimen card in a frame
    var body = "M212 408C206 396 220 388 234 392S262 396 260 384C259 377 250 376 246 381", rings = "";
    [[214, 402], [219, 393], [228, 390], [238, 393], [248, 396], [257, 392], [259, 384]].forEach(function (p, k) { rings += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.5" fill="none" stroke="#E2C98F" stroke-width="1.3"/>'; });
    var specimen = '<rect x="198" y="364" width="76" height="56" rx="3" fill="#2C2017" stroke="#B8965A" stroke-width="2"/><rect x="204" y="370" width="64" height="44" fill="#EFE6CF"/>' +
      '<path d="' + body + '" fill="none" stroke="#121212" stroke-width="5" stroke-linecap="round"/><path d="' + body + '" fill="none" stroke="#E2C98F" stroke-width="5" stroke-dasharray="1.2 5.2" stroke-linecap="butt"/>' +
      '<circle cx="246" cy="381" r="3.2" fill="#121212"/><circle cx="245.4" cy="380.2" r=".8" fill="#E2C98F"/><path d="M208 410h22" stroke="#8C6C38" stroke-width=".8"/>';
    return hot("cabinet", "Collectibles cabinet: your New Year collection", [146, 150, 186, 432],
      '<ellipse cx="239" cy="582" rx="104" ry="12" class="nl-cs"/>' +
      '<rect x="156" y="182" width="166" height="392" rx="4" fill="url(#nl-wood)"/><rect x="150" y="166" width="178" height="22" rx="3" fill="url(#nl-wood2)"/><path d="M150 166h178" stroke="#E2C98F" stroke-width="2"/><path d="M154 188h170" stroke="#000" stroke-opacity=".35" stroke-width="2"/>' +
      '<rect x="168" y="200" width="142" height="340" rx="2" fill="#0B1430"/><radialGradient id="nl-cablamp" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#F3E2B3" stop-opacity=".22"/><stop offset="1" stop-color="#F3E2B3" stop-opacity="0"/></radialGradient><rect x="168" y="200" width="142" height="340" fill="url(#nl-cablamp)"/>' +
      '<g fill="#7E6234"><rect x="168" y="320" width="142" height="5"/><rect x="168" y="430" width="142" height="5"/></g><g fill="#E2C98F" opacity=".5"><rect x="168" y="320" width="142" height="1.2"/><rect x="168" y="430" width="142" height="1.2"/></g>' +
      medals + specimen +
      // the Christmas keepsake on the bottom shelf: a forest-green box with a gold ribbon (your Christmas collection)
      '<rect x="208" y="482" width="46" height="36" rx="2" fill="#1C4D3A"/><rect x="228" y="482" width="6" height="36" fill="#D8BE80"/><rect x="208" y="496" width="46" height="5" fill="#D8BE80"/><path d="M231 482c-8-10-17-6-12-1zM231 482c8-10 17-6 12-1z" fill="none" stroke="#E2C98F" stroke-width="2"/>' +
      '<g transform="translate(276 518)"><path d="M-9 0h18l-2-16h-14z" fill="#C9D1DC"/><ellipse cy="-16" rx="7" ry="2" fill="#E6EBF2"/></g>' +
      // the glass: two doors, a frame, reflections
      '<rect x="168" y="200" width="142" height="340" fill="url(#nl-glass)"/><path d="M239 200V540" stroke="#9C7B42" stroke-width="3"/><path d="M180 214l-12 70M196 214l-28 150M262 214l-22 120" stroke="#fff" stroke-opacity=".07" stroke-width="6"/>' +
      '<rect x="166" y="198" width="146" height="344" rx="2" fill="none" stroke="#C9A866" stroke-width="3"/><circle cx="233" cy="372" r="2.4" fill="#E2C98F"/><circle cx="245" cy="372" r="2.4" fill="#E2C98F"/>' +
      '<rect x="152" y="548" width="174" height="26" rx="2" fill="url(#nl-wood2)"/><path d="M152 548h174" stroke="#E2C98F" stroke-opacity=".6"/>') +
      hot("species", "Featured species: the Gold-ringed Cat Snake", [194, 358, 84, 66], "");
  }
  function telescope() {
    return hot("telescope", "Telescope: snakes in the stars quiz", [318, 352, 232, 300],
      '<ellipse cx="420" cy="644" rx="92" ry="11" class="nl-cs"/><ellipse cx="368" cy="640" rx="12" ry="3" class="nl-cs2"/><ellipse cx="470" cy="642" rx="12" ry="3" class="nl-cs2"/><ellipse cx="424" cy="652" rx="12" ry="3" class="nl-cs2"/>' +
      // the tripod: three walnut legs, a brass spreader
      '<g stroke-linecap="round"><path d="M418 486L368 638" stroke="#3B2A1E" stroke-width="9"/><path d="M418 486L470 640" stroke="#4A3526" stroke-width="9"/><path d="M420 486L424 650" stroke="#5A4230" stroke-width="10"/>' +
      '<path d="M418 486L368 638M420 486L424 650" stroke="#E2C98F" stroke-opacity=".18" stroke-width="2"/><path d="M390 572L452 574M424 574V566" stroke="#B8965A" stroke-width="3"/></g>' +
      // the mount head
      '<rect x="404" y="468" width="32" height="22" rx="4" fill="url(#nl-brassv)"/><circle cx="420" cy="470" r="9" fill="#9C7B42"/><circle cx="420" cy="470" r="4.4" fill="#E2C98F"/>' +
      // the tube (brass, a lens hood, focuser and eyepiece, a little finder), pointing at the window's sky
      '<g transform="translate(420 462) rotate(-30)"><rect x="-96" y="-14" width="200" height="28" rx="6" fill="url(#nl-brass)"/><rect x="94" y="-18" width="44" height="36" rx="5" fill="url(#nl-brass)"/><rect x="134" y="-18" width="5" height="36" fill="#7E6234"/>' +
      '<ellipse cx="139" cy="0" rx="4" ry="16" fill="#0B1430"/><ellipse cx="139" cy="-4" rx="2" ry="6" fill="#5C7DB8" opacity=".5"/>' +
      '<g fill="#7E6234"><rect x="-58" y="-15" width="5" height="30"/><rect x="40" y="-15" width="5" height="30"/></g><rect x="-96" y="-13" width="200" height="5" fill="#FFF6DC" opacity=".38"/>' +
      '<rect x="-128" y="-9" width="34" height="18" rx="3" fill="#7E6234"/><rect x="-150" y="-6" width="24" height="12" rx="2" fill="#2A2A2A"/><circle cx="-112" cy="14" r="5" fill="#B8965A"/>' +
      '<rect x="-30" y="-28" width="58" height="9" rx="3" fill="url(#nl-brass)"/><path d="M-22-19v6M20-19v6" stroke="#7E6234" stroke-width="3"/></g>');
  }
  function clockArt() {
    var ticks = "", n;
    for (var i = 0; i < 60; i++) { var a = i * Math.PI / 30, big = i % 5 === 0, r1 = big ? 26 : 29; ticks += '<line x1="' + f1(Math.sin(a) * r1) + '" y1="' + f1(-Math.cos(a) * r1) + '" x2="' + f1(Math.sin(a) * 31) + '" y2="' + f1(-Math.cos(a) * 31) + '" stroke-width="' + (big ? 1.8 : .6) + '"/>'; }
    var nums = ""; for (n = 1; n <= 12; n++) { var b = n * Math.PI / 6; nums += '<text x="' + f1(Math.sin(b) * 20) + '" y="' + f1(-Math.cos(b) * 20 + 2.6) + '">' + n + "</text>"; }
    return hot("clock", "Longcase clock: midnight in Lisbon", [826, 168, 118, 414],
      '<ellipse cx="885" cy="582" rx="66" ry="9" class="nl-cs"/>' +
      '<path d="M840 236Q885 172 930 236V250H840Z" fill="url(#nl-wood2)"/><path d="M840 236Q885 172 930 236" fill="none" stroke="#E2C98F" stroke-width="2"/><circle cx="885" cy="196" r="4" fill="#E2C98F"/>' +
      '<rect x="836" y="236" width="98" height="88" rx="3" fill="url(#nl-wood)"/><rect x="846" y="324" width="78" height="208" fill="url(#nl-wood)"/><rect x="832" y="532" width="106" height="44" rx="3" fill="url(#nl-wood2)"/>' +
      '<path d="M836 236h98M832 532h106" stroke="#E2C98F" stroke-opacity=".7" stroke-width="1.5"/>' +
      // the trunk's window with the pendulum
      '<rect x="864" y="352" width="42" height="150" rx="21" fill="#0A1229"/><g class="nl-pend"><path d="M885 340V470" stroke="#B8965A" stroke-width="2"/><circle cx="885" cy="474" r="13" fill="url(#nl-brassv)"/><circle cx="881" cy="470" r="4" fill="#FFF6DC" opacity=".5"/></g>' +
      '<rect x="864" y="352" width="42" height="150" rx="21" fill="url(#nl-glass)"/><rect x="864" y="352" width="42" height="150" rx="21" fill="none" stroke="#C9A866" stroke-width="2"/>' +
      // the face: Lisbon time
      '<g transform="translate(885 280)"><circle r="36" fill="url(#nl-brass)"/><circle r="33" fill="#F7F1E1"/><circle r="33" fill="none" stroke="#B8965A" stroke-width="1"/>' +
      '<g stroke="#1B2347">' + ticks + '</g><g font-family="Fraunces,Georgia,serif" font-size="7" font-weight="600" text-anchor="middle" fill="#1B2347">' + nums + "</g>" +
      '<text y="13" text-anchor="middle" font-family="Inter,sans-serif" font-size="4.4" letter-spacing=".9" font-weight="700" fill="#8A6A35">LISBOA</text>' +
      '<g class="nl-hh"><path d="M0 4V-17" stroke="#141B38" stroke-width="3.4" stroke-linecap="round"/></g><g class="nl-mh"><path d="M0 5V-26" stroke="#141B38" stroke-width="2.2" stroke-linecap="round"/></g>' +
      '<g class="nl-sh"><path d="M0 7V-28" stroke="#A2783A" stroke-width=".9" stroke-linecap="round"/></g><circle r="2.6" fill="#B8965A"/><path d="M-22-22a31 31 0 0 1 26-9" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/></g>');
  }
  function display() {
    return hot("display", "Reward display: the New Year achievements", [972, 360, 168, 290],
      '<ellipse cx="1056" cy="646" rx="74" ry="10" class="nl-cs"/>' +
      // a walnut pedestal with gold bands
      '<path d="M1022 520h68l-8 116h-52z" fill="url(#nl-wood)"/><rect x="1012" y="630" width="88" height="14" rx="3" fill="url(#nl-wood2)"/><rect x="1006" y="510" width="100" height="14" rx="3" fill="url(#nl-wood2)"/>' +
      '<path d="M1026 560h60M1028 600h56" stroke="#E2C98F" stroke-opacity=".55" stroke-width="2"/>' +
      // under the glass dome: a gold "2027" medal on a stand, with a silver star
      '<ellipse cx="1056" cy="510" rx="44" ry="7" fill="#0A1229"/><path d="M1050 508v-30h12v30z" fill="#7E6234"/>' +
      '<g transform="translate(1056 458)"><path d="M-8-30L0-16 8-30" fill="none" stroke="#1E6B4B" stroke-width="5"/><circle r="22" fill="url(#nl-brass)"/><circle r="16" fill="none" stroke="#FFF6DC" stroke-opacity=".6"/>' +
      '<text y="5" text-anchor="middle" font-family="SL Outfit,Inter,sans-serif" font-weight="800" font-size="13" fill="#3A2B10">2027</text></g>' +
      '<path d="M1012 510V448a44 64 0 0 1 88 0V510" fill="url(#nl-glass)" stroke="#C9D1DC" stroke-opacity=".55" stroke-width="1.5"/><path d="M1024 470a32 52 0 0 1 16-46" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/><circle cx="1056" cy="384" r="3" fill="#C9D1DC"/>');
  }
  function bench() {
    return hot("album", "Year book: your 2026 in review", [500, 486, 200, 96],
      '<ellipse cx="600" cy="578" rx="128" ry="9" class="nl-cs"/>' +
      '<rect x="482" y="520" width="236" height="34" rx="9" fill="#1C4D3A"/><rect x="482" y="518" width="236" height="12" rx="6" fill="#2A6A50"/><path d="M494 528h212" stroke="#E2C98F" stroke-opacity=".3" stroke-dasharray="2 6"/>' +
      '<path d="M496 554v22M704 554v22" stroke="#7E6234" stroke-width="6" stroke-linecap="round"/>' +
      // the open year book
      '<g transform="translate(600 512)"><path d="M-44 4Q-22-6 0 2Q22-6 44 4V8Q22-2 0 6Q-22-2-44 8Z" fill="#F4EEDD"/><path d="M-44 8Q-22-2 0 6Q22-2 44 8L44 11Q22 1 0 9Q-22 1-44 11Z" fill="#1B2A55"/>' +
      '<path d="M-36 1Q-20-4-6 0M-36 4Q-20-1-6 3M6 0Q20-4 36 1M6 3Q20-1 36 4" stroke="#B8965A" stroke-width=".8" fill="none"/><path d="M0 2V8" stroke="#C9A866" stroke-width=".8"/></g>');
  }
  function windowLayer() {
    // the arched window: frame, tracery, sill, glass and its reflections (the city and the fireworks are behind it)
    return '<g class="nl-glass-g"><path d="' + ARCH + '" fill="url(#nl-winglass)"/>' +
      '<path d="M470 472L560 92M520 472L640 64" stroke="#fff" stroke-opacity=".045" stroke-width="26"/><path d="M682 472L742 250" stroke="#fff" stroke-opacity=".04" stroke-width="12"/></g>' +
      '<g fill="none"><path d="M450 474V196A150 150 0 0 1 750 196V474" stroke="#6E5530" stroke-width="20"/><path d="M450 474V196A150 150 0 0 1 750 196V474" stroke="url(#nl-goldf)" stroke-width="13"/>' +
      '<path d="M457 474V197A143 143 0 0 1 743 197V474" stroke="#FFF2CC" stroke-opacity=".35" stroke-width="1.4"/>' +
      '<path d="M600 46V472M450 318H750" stroke="url(#nl-goldf)" stroke-width="6"/><path d="M480 196A120 120 0 0 1 720 196" stroke="url(#nl-goldf)" stroke-width="4"/><path d="M480 196H720" stroke="url(#nl-goldf)" stroke-width="3"/></g>' +
      '<rect x="430" y="470" width="340" height="16" rx="3" fill="url(#nl-wood2)"/><path d="M430 470h340" stroke="#E2C98F" stroke-opacity=".7" stroke-width="1.5"/><rect x="438" y="486" width="324" height="8" fill="#000" opacity=".28"/>';
  }
  function decoArt(id) {
    if (id === "garland") {
      var s = "", i; for (i = 0; i <= 10; i++) { var t = i / 10, x = 470 + t * 260, y = 118 + Math.sin(t * Math.PI) * 32 - (1 - Math.abs(t - .5) * 2) * 4; s += '<path transform="translate(' + f1(x) + " " + f1(y) + ')" d="M0-6l1.7 4 4.3.3-3.3 2.8 1 4.2L0 3.2-3.7 5.5l1-4.2L-6-1.7l4.3-.3z" fill="' + (i % 2 ? "#E6EBF2" : "#E2C98F") + '"/>'; }
      return '<path d="M462 112Q600 172 738 112" fill="none" stroke="#C9A866" stroke-width="1.2"/>' + s;
    }
    if (id === "moon") return '<path d="M600 46V104" stroke="#C9A866" stroke-width="1.2"/><g transform="translate(600 128)"><path d="M10-22A24 24 0 1 0 14 18 19 19 0 1 1 10-22z" fill="#E6EBF2" stroke="#9AA6B8"/><circle cx="-6" cy="-2" r="2" fill="#C9D1DC"/></g>';
    if (id === "lantern") return '<path d="M560 46V150M640 46V150" stroke="#C9A866" stroke-width="1"/>' +
      [560, 640].map(function (x) { return '<g transform="translate(' + x + ' 170)"><rect x="-11" y="-20" width="22" height="34" rx="5" fill="#1E6B4B" stroke="#E2C98F" stroke-width="1.6"/><rect x="-6" y="-14" width="12" height="22" rx="3" fill="#F3E2B3" opacity=".85"/><text y="4" text-anchor="middle" font-size="7" font-weight="800" fill="#1E6B4B" font-family="SL Outfit,Inter,sans-serif">27</text><path d="M-8-20h16l-3-5h-10z" fill="#C9A866"/></g>'; }).join("");
    return "";
  }
  var DECOS = [
    { id: "garland", name: "Champagne star garland", note: "Gold and silver stars across the arch" },
    { id: "moon", name: "Silver crescent moon", note: "A crescent that hangs from the tracery" },
    { id: "lantern", name: "Emerald 2027 lanterns", note: "Two little lanterns with 2027 on them" }
  ];
  function roomLayer() {
    // the wall (with the window cut out), panelling, ceiling ribs, floor in perspective, rug, sconces, furniture
    var boards = "", i;
    for (i = -10; i <= 10; i++) { var x0 = 600 + i * 66, x1 = 600 + i * 66 * 2.1; boards += "M" + f1(x0) + " 574L" + f1(x1) + " 700"; }
    var panels = ""; [[24, 140], [340, 410], [790, 860], [1060, 1176]].forEach(function (p) { panels += '<rect x="' + p[0] + '" y="500" width="' + (p[1] - p[0]) + '" height="54" rx="3"/>'; });
    var vlines = ""; for (i = 0; i < 1200; i += 40) vlines += "M" + i + " 40V470";
    return '<defs>' +
      '<linearGradient id="nl-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1330"/><stop offset=".6" stop-color="#0F1C42"/><stop offset="1" stop-color="#0C1634"/></linearGradient>' +
      '<radialGradient id="nl-wallglow" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#3A5A9A" stop-opacity=".22"/><stop offset="1" stop-color="#3A5A9A" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="nl-wains" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#143A2F"/><stop offset="1" stop-color="#0D2A22"/></linearGradient>' +
      '<linearGradient id="nl-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A1E2E"/><stop offset="1" stop-color="#0B0E18"/></linearGradient>' +
      '<radialGradient id="nl-rug" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1E5A45"/><stop offset=".8" stop-color="#15443A"/><stop offset="1" stop-color="#103329"/></radialGradient>' +
      '<linearGradient id="nl-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1A1410"/><stop offset=".45" stop-color="#2C2017"/><stop offset="1" stop-color="#16110C"/></linearGradient>' +
      '<linearGradient id="nl-wood2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A2B1E"/><stop offset="1" stop-color="#1A130D"/></linearGradient>' +
      '<linearGradient id="nl-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E5B4"/><stop offset=".35" stop-color="#D4B06A"/><stop offset=".7" stop-color="#9C7B42"/><stop offset="1" stop-color="#6E5530"/></linearGradient>' +
      '<linearGradient id="nl-brassv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E5B4"/><stop offset=".5" stop-color="#C9A866"/><stop offset="1" stop-color="#7E6234"/></linearGradient>' +
      '<linearGradient id="nl-goldf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3E2B3"/><stop offset=".4" stop-color="#D4B06A"/><stop offset="1" stop-color="#8C6C38"/></linearGradient>' +
      '<linearGradient id="nl-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9D1DC" stop-opacity=".16"/><stop offset=".5" stop-color="#C9D1DC" stop-opacity=".03"/><stop offset="1" stop-color="#8FD3B0" stop-opacity=".08"/></linearGradient>' +
      '<linearGradient id="nl-winglass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FB4E0" stop-opacity=".06"/><stop offset="1" stop-color="#0B1430" stop-opacity=".1"/></linearGradient>' +
      '<radialGradient id="nl-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F3D9A0" stop-opacity=".32"/><stop offset="1" stop-color="#F3D9A0" stop-opacity="0"/></radialGradient>' +
      '<filter id="nl-soft" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '<pattern id="nl-damask" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M20 6l3 6-3 6-3-6zM0 26l3 6-3 6-3-6zM40 26l3 6-3 6-3-6z" fill="#E2C98F" opacity=".045"/></pattern></defs>' +
      // wall, with the window opening
      '<path d="M-200-50H1400V600H-200Z' + ARCH + '" fill="url(#nl-wall)" fill-rule="evenodd"/><path d="M-200-50H1400V600H-200Z' + ARCH + '" fill="url(#nl-damask)" fill-rule="evenodd"/>' +
      '<path d="M-200-50H1400V600H-200Z' + ARCH + '" fill="url(#nl-wallglow)" fill-rule="evenodd"/>' +
      // the observatory's domed ceiling: ribs meeting above the window
      '<path d="M-200 34Q600-70 1400 34V-50H-200Z" fill="#070D22"/><g fill="none" stroke="#C9A866" stroke-opacity=".28" stroke-width="2"><path d="M-200 34Q600-70 1400 34"/><path d="M600-30L120 40M600-30L1080 40M600-30L380 46M600-30L820 46"/></g>' +
      // pilasters each side of the window
      '<g fill="#0C1738"><rect x="372" y="60" width="34" height="440"/><rect x="794" y="60" width="34" height="440"/></g><g fill="none" stroke="#C9A866" stroke-opacity=".35"><rect x="376" y="64" width="26" height="432"/><rect x="798" y="64" width="26" height="432"/></g>' +
      // the wainscot in deep forest green with a gold rail
      '<rect x="-200" y="472" width="1600" height="104" fill="url(#nl-wains)"/><path d="M-200 472H1400" stroke="#D4B06A" stroke-width="3"/><path d="M-200 478H1400" stroke="#000" stroke-opacity=".3" stroke-width="2"/>' +
      '<g fill="none" stroke="#C9A866" stroke-opacity=".3">' + panels + '</g><path d="M-200 574H1400" stroke="#0A0F1C" stroke-width="4"/>' +
      // the floor in perspective, the moonlight through the window and the rug
      '<rect x="-200" y="576" width="1600" height="130" fill="url(#nl-floor)"/><path d="' + boards + '" stroke="#000" stroke-opacity=".3" stroke-width="1.2" fill="none"/>' +
      '<g stroke="#E2C98F" stroke-opacity=".06"><path d="M-200 604H1400M-200 640H1400M-200 682H1400"/></g>' +
      '<path d="M470 580L730 580 860 700 340 700Z" fill="#B8C8EA" opacity=".05"/>' +
      '<ellipse cx="600" cy="648" rx="360" ry="44" fill="url(#nl-rug)"/><ellipse cx="600" cy="648" rx="360" ry="44" fill="none" stroke="#C9A866" stroke-width="3"/><ellipse cx="600" cy="648" rx="330" ry="36" fill="none" stroke="#C9A866" stroke-opacity=".45" stroke-dasharray="4 7"/>' +
      // sconces
      '<circle cx="389" cy="236" r="60" fill="url(#nl-lamp)"/><circle cx="811" cy="236" r="60" fill="url(#nl-lamp)"/>' +
      '<g fill="url(#nl-brassv)"><path d="M383 250h12l-2 14h-8z"/><path d="M805 250h12l-2 14h-8z"/></g><g fill="#FBF3DD"><path d="M381 250q8-22 16 0z"/><path d="M803 250q8-22 16 0z"/></g>' +
      windowLayer() + '<g class="nl-deco">' + decoArt(ST.deco) + "</g>" +
      hot("window", "Window: hang a New Year decoration", [450, 46, 300, 426], "") +
      bench() + cabinet() + telescope() + clockArt() + display() + workshop2d() + charms2d();
  }
  // (2D) the firework workshop: a little stand of rockets on the floor
  function workshop2d() {
    var r = "", cols = ["#14224A", "#E2C98F", "#2F9E6E", "#DCE2EA", "#6CC95A"];
    cols.forEach(function (c, i) { var x = 748 + i * 11; r += '<rect x="' + x + '" y="560" width="7" height="44" rx="2" fill="' + c + '"/><path d="M' + (x - 1) + " 560L" + (x + 3.5) + " 550L" + (x + 8) + ' 560Z" fill="#C9A866"/>'; });
    return hot("fwmaker", "Firework workshop: design and launch one", [734, 540, 80, 104],
      '<ellipse cx="774" cy="626" rx="40" ry="6" class="nl-cs"/><rect x="738" y="600" width="72" height="22" rx="3" fill="url(#nl-wood2)"/><path d="M738 600h72" stroke="#E2C98F" stroke-opacity=".6"/>' + r);
  }
  // (2D) the seven lucky charms, small gold coils (the ones already found are not drawn)
  var CH2 = { c1: [196, 160], c2: [452, 646], c3: [742, 466], c4: [811, 238], c5: [968, 52], c6: [928, 574], c7: [560, 584] };
  function charms2d() {
    var f = found(), s = "";
    Object.keys(CH2).forEach(function (k) { if (f[k]) return; var p = CH2[k];
      s += '<g class="nl-charm" data-charm="' + k + '" transform="translate(' + p[0] + " " + p[1] + ')"><circle r="16" fill="transparent"/><circle r="9" fill="#F3E2B3" opacity=".18"/><path d="M-5 3a5.5 5.5 0 1 1 9-2.5c-1 2.4-4 2.6-5 .8-.8-1.6.6-3 2-2.4" fill="none" stroke="#E2C98F" stroke-width="2" stroke-linecap="round"/><circle cx="2.2" cy="-1.6" r="1.4" fill="#F3E2B3"/></g>'; });
    return s;
  }
  // 4. the foreground: velvet curtains in deep forest green with gold tie-backs, and a soft vignette
  function frontLayer() {
    function drape(m) {
      var p = m ? "translate(1200 0) scale(-1 1)" : "";
      return '<g transform="' + p + '"><path d="M-220-20H96Q70 160 104 300Q120 360 84 400Q52 520 70 720H-220Z" fill="url(#nl-drape)"/>' +
        '<path d="M-10-20Q20 200 10 400M30-20Q60 200 44 400M64-20Q80 200 72 380" stroke="#000" stroke-opacity=".28" stroke-width="7" fill="none"/>' +
        '<path d="M48-20Q72 180 86 300" stroke="#5FBF8A" stroke-opacity=".12" stroke-width="4" fill="none"/>' +
        '<path d="M40 372Q88 380 104 352" stroke="#D4B06A" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="104" cy="352" r="7" fill="url(#nl-brassv)"/><path d="M104 358l-4 22M104 358l4 22" stroke="#C9A866" stroke-width="2"/></g>';
    }
    return '<defs><linearGradient id="nl-drape" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#06150F"/><stop offset=".6" stop-color="#0F2E23"/><stop offset="1" stop-color="#174434"/></linearGradient>' +
      '<radialGradient id="nl-vig" cx=".5" cy=".46" r=".72"><stop offset=".62" stop-color="#02050D" stop-opacity="0"/><stop offset="1" stop-color="#02050D" stop-opacity=".62"/></radialGradient></defs>' +
      drape(false) + drape(true) + '<rect x="-400" y="-100" width="2000" height="900" fill="url(#nl-vig)"/>';
  }

  /* ================= the panel: one shell for the 3D room (or the 2D room without WebGL) ================= */
  var FS_ON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var FS_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  var ACTS = [
    ["telescope", "telescope", "Telescope", "Snakes in the stars quiz"],
    ["charms", "gem", "Lucky charms", "Find the 7 hidden charms"],
    ["fwmaker", "spark", "Firework maker", "Design one and launch it"],
    ["cabinet", "cabinet", "Collection", "Inspect your New Year medals"],
    ["species", "eye", "Featured species", "The Gold-ringed Cat Snake"],
    ["album", "book", "Your 2026", "Your year in review"],
    ["window", "window", "Decorate the window", "Choose one decoration"],
    ["display", "award", "Rewards", "New Year achievements"],
    ["clock", "clock", "Clock and time zone", "Midnight in Lisbon"],
    ["play", "star", "Midnight moment", ""]
  ];
  var LABEL = { telescope: "Brass telescope: snakes in the stars quiz", cabinet: "Vitrine: your New Year medals", species: "Bell jar: the Gold-ringed Cat Snake", album: "Lectern: your 2026 in review",
    window: "Grand window: hang a decoration", display: "Reward display: the New Year achievements", clock: "The countdown clock: midnight in Lisbon", fwmaker: "Firework workshop: design and launch one" };
  var SHORT = { telescope: "Telescope", cabinet: "Collection", species: "Featured species", album: "Year book", window: "Grand window", display: "Rewards", clock: "Countdown clock", fwmaker: "Firework workshop" };
  var TOUCH = "ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0;
  function layer(cls, inner, k) { return '<svg class="nl-l ' + cls + '" data-k="' + k + '" viewBox="0 0 ' + VW + " " + VH + '" preserveAspectRatio="none" aria-hidden="true">' + inner + "</svg>"; }

  /* ---------- WebGL? (asked once; the test context is let go at once) ---------- */
  var glOk = null;
  function canGL() {
    if (glOk != null) return glOk;
    try { var c = D.createElement("canvas"), g = window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")); glOk = !!g; var x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
    catch (e) { glOk = false; }
    if (/[?&]ny2d=1/.test(location.search)) glOk = false;
    return glOk;
  }
  /* ---------- the 3D module and three.js: fetched only when the Observatory (or the midnight moment) first opens ---------- */
  var SRC = (D.currentScript && D.currentScript.src) || (((window.SL_EV && SL_EV.root) || "events/") + "lounge.js");
  var modP = null, tries = 0;
  function mod() {
    if (!modP) {
      var imp, q = SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "", r = tries++ ? (q ? "&" : "?") + "r=" + tries : "";
      try { imp = new Function("u", "return import(u)"); } catch (e) { return Promise.reject(e); }
      modP = Promise.all([imp(new URL("../species/3d/three.module.min.js" + (r ? "?r=" + tries : ""), SRC).href), imp(new URL("observatory.js" + q + r, SRC).href)])
        .catch(function (e) { modP = null; throw e; });
    }
    return modP;
  }
  // one room, made once and moved between the Observatory tab and the midnight moment
  var obsP = null, parking = null;
  function lisParts(t) {
    try { if (!lisParts.f) lisParts.f = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); var p = lisParts.f.formatToParts(new Date(t)), o = {}; p.forEach(function (x) { o[x.type] = +x.value; }); return o; }
    catch (e) { var dd = new Date(t); return { hour: dd.getUTCHours(), minute: dd.getUTCMinutes(), second: dd.getUTCSeconds() }; }
  }
  function prep(host) {
    if (L.obs) return Promise.resolve(L.obs);
    if (!canGL()) return Promise.reject(new Error("no webgl"));
    if (!obsP) {
      if (!host) { parking = parking || D.createElement("div"); parking.style.cssText = "position:fixed;left:-10px;top:-10px;width:8px;height:8px;overflow:hidden;opacity:0;pointer-events:none"; if (!parking.isConnected) D.body.appendChild(parking); host = parking; }
      obsP = mod().then(function (r) {
        var o = r[1].create(r[0], { host: host, reducedMotion: RM, deco: ST.deco || "", onBurst: function () { if (EV.nySound) EV.nySound.pop(); },
          onFrame: frame, onLost: function () { lost(); } });
        L.obs = o; o.setRewards(NYX.rewards()); o.setCharms(found()); o.setFireworks(!!ST.fw); timeTick(true);
        return o;
      }).catch(function (e) { obsP = null; throw e; });
    }
    return obsP;
  }
  function lost() {
    // the graphics card took the room away (rare): back to the 2D room
    if (L.obs) { try { L.obs.destroy(); } catch (e) {} L.obs = null; obsP = null; }
    glOk = false; if (L.root && !L.root.hidden) { L.mode = null; scene(); }
  }

  /* ---------- the shell ---------- */
  function build() {
    if (L.root) return L.root;
    var r = D.createElement("section"); r.id = "sl-lounge"; r.className = "nl sl-ev-t-newyear"; r.hidden = true; r.setAttribute("aria-labelledby", "nl-title");
    r.innerHTML = '<div class="nl-head"><div class="nl-ht"><p class="nl-k"><span class="nl-tagw">' + (EV.nyTag ? EV.nyTag() : "") + '</span> New Year 2026&ndash;2027</p><h2 id="nl-title">The Midnight Observatory</h2></div>' +
      '<p class="nl-cdl" aria-live="off"><span class="nl-cd"></span><small class="nl-lis"></small></p>' +
      '<div class="nl-tg"><button type="button" class="ny-chip" data-act="fw" aria-pressed="true">' + ic("spark", 14) + '<span>Fireworks</span></button>' +
      '<button type="button" class="ny-chip" data-act="snd" aria-pressed="false">' + ic("mute", 14) + "<span>Sound off</span></button></div></div>" +
      '<div class="nl-room"><div class="nl-stage" tabindex="0" role="group" aria-roledescription="room view" aria-label="The Midnight Observatory: a round room at night with five tall windows over Lisbon and the river, a countdown clock in the middle, a brass telescope, a vitrine of medals, the featured snake under a bell jar, a year book on a lectern, a reward display and a firework workshop. Use the arrow keys to look around and plus and minus to step closer; every action is in the list below.">' +
      '<div class="nl-scene"></div><div class="nl-marks" aria-hidden="true"></div>' +
      '<div class="nl-veil" aria-hidden="true"><span class="nl-spin"></span><span>Lighting the Observatory&hellip;</span></div>' +
      '<button type="button" class="nl-pill" data-act="charms"><span class="nl-pill-ic">' + ic("gem", 14) + '</span><span data-charmn>Lucky charms</span></button>' +
      '<button type="button" class="nl-fs" aria-pressed="false">' + FS_ON + '<span>Full screen</span></button>' +
      '<button type="button" class="nl-reset" hidden>' + ic("back", 14) + "<span>Reset view</span></button>" +
      '<p class="nl-hint" aria-hidden="true">' + (TOUCH ? "Drag to look around &middot; tap what glows" : "Drag or use the arrow keys to look around &middot; click what glows") + "</p></div>" +
      '<p class="nl-status" aria-hidden="true"></p>' +
      '<ul class="nl-acts" aria-label="Things to do in the Observatory">' + ACTS.map(function (a) {
        return '<li><button type="button" class="nl-btn" data-act="' + a[0] + '">' + ic(a[1], 18) + "<span><b>" + a[2] + "</b><small" + (a[0] === "play" ? " data-playsub" : a[0] === "charms" ? " data-charmsub" : "") + ">" + a[3] + "</small></span></button></li>";
      }).join("") + "</ul></div>";
    L.root = r;
    var stage = r.querySelector(".nl-stage"), status = r.querySelector(".nl-status");
    L.base = TOUCH ? "Drag to look around. Tap things in the room." : "Drag, or use the arrow keys, to look around. Click things in the room.";
    status.textContent = L.base;
    r.addEventListener("click", function (e) {
      if (L.dragged) { L.dragged = false; return; }
      var ch = e.target.closest("[data-charm]"); if (ch) { collect(ch.getAttribute("data-charm")); return; }
      var b = e.target.closest("[data-act], [data-hot]"); if (b) { act(b.getAttribute("data-act") || b.getAttribute("data-hot")); return; }
      if (e.target.closest(".nl-fs")) { setFull(!r.classList.contains("nl-full")); return; }
      if (e.target.closest(".nl-reset")) { setPan(0, true); return; }
      // a click in the 3D room: what is under the pointer?
      if (L.mode === "3d" && L.obs && e.target.closest(".nl-scene")) { var p = L.obs.pick(e.clientX, e.clientY); if (p && p.charm) collect(p.charm); else if (p && p.hot) act(p.hot); }
    });
    r.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && r.classList.contains("nl-full")) { e.stopPropagation(); setFull(false); return; }
      if (!(e.target.classList && e.target.classList.contains("nl-stage"))) return;
      var k = e.key, dy = 0, dp = 0, z = 1;
      if (k === "ArrowLeft") dy = -1; else if (k === "ArrowRight") dy = 1; else if (k === "ArrowUp") dp = 1; else if (k === "ArrowDown") dp = -1;
      else if (k === "+" || k === "=") z = .85; else if (k === "-" || k === "_") z = 1 / .85;
      else if (k === "Home" || k === "0") { e.preventDefault(); setPan(0, true); return; } else return;
      e.preventDefault(); look(dy, dp, z); hinted();
    });
    // hover / focus: a soft glow on the thing and its name under the scene
    function hl(id) {
      [].forEach.call(r.querySelectorAll(".nl-hot"), function (h) { h.classList.toggle("is-hl", h.getAttribute("data-hot") === id); });
      if (L.obs && L.mode === "3d") L.obs.highlight(id || null);
      status.textContent = id && LABEL[id] ? LABEL[id] : L.base;
    }
    L.hl = hl;
    r.addEventListener("pointerover", function (e) { var h = e.target.closest && e.target.closest(".nl-hot, .nl-btn[data-act]"); if (h) hl(h.getAttribute("data-hot") || h.getAttribute("data-act")); });
    r.addEventListener("pointerout", function (e) { var h = e.target.closest && e.target.closest(".nl-hot, .nl-btn[data-act]"); if (h && !(e.relatedTarget && h.contains(e.relatedTarget))) hl(null); });
    r.addEventListener("pointerleave", function () { hl(null); });
    r.addEventListener("focusin", function (e) { var b = e.target.closest && e.target.closest(".nl-btn[data-act]"); hl(b ? b.getAttribute("data-act") : null); });
    r.addEventListener("focusout", function () { hl(null); });
    // look around: drag (one finger or the mouse), pinch to step closer; the page still scrolls with a vertical swipe
    var ptrs = {}, sx = 0, sy = 0, sp = 0, pinch0 = 0, id = null;
    stage.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest("button")) return;
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      if (Object.keys(ptrs).length === 2) { var a = Object.keys(ptrs).map(function (k) { return ptrs[k]; }); pinch0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); return; }
      id = e.pointerId; sx = e.clientX; sy = e.clientY; sp = L.pan; L.dragged = false; L.lx = e.clientX; L.ly = e.clientY;
    });
    stage.addEventListener("pointermove", function (e) {
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = [e.clientX, e.clientY];
      var n = Object.keys(ptrs).length;
      if (n === 2 && pinch0 && L.obs) { var a = Object.keys(ptrs).map(function (k) { return ptrs[k]; }), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (d > 0) { L.obs.zoom(pinch0 / d); pinch0 = d; } L.dragged = true; return; }
      if (id !== e.pointerId) {
        // hover in the 3D room
        if (!n && L.mode === "3d" && L.obs && e.pointerType === "mouse") { var p = L.obs.pick(e.clientX, e.clientY), hid = p ? (p.hot || null) : null; stage.classList.toggle("is-pt", !!p); if (hid !== L.hov) { L.hov = hid; hl(hid); } }
        return;
      }
      var dx = e.clientX - sx, dy2 = e.clientY - sy;
      if (!L.dragged && Math.hypot(dx, dy2) > 6) { L.dragged = true; try { stage.setPointerCapture(id); } catch (er) {} hinted(); }
      if (!L.dragged) return;
      if (L.mode === "3d" && L.obs) { var w = Math.max(1, stage.clientWidth); L.obs.rotate(-(e.clientX - L.lx) / w * 2.4, (e.clientY - L.ly) / w * 1.8); L.lx = e.clientX; L.ly = e.clientY; resetBtn(); }
      else if (L.vb) setPan(sp - dx * (L.vb.w / Math.max(1, stage.clientWidth)) / L.vb.slack, false);
    });
    function up(e) { delete ptrs[e.pointerId]; if (Object.keys(ptrs).length < 2) pinch0 = 0; if (id === e.pointerId) { id = null; try { stage.releasePointerCapture(e.pointerId); } catch (er) {} } }
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
    stage.addEventListener("pointerleave", function () { if (L.hov) { L.hov = null; hl(null); } stage.classList.remove("is-pt"); });
    // the wheel steps closer only in full screen (elsewhere it scrolls the page, as people expect)
    stage.addEventListener("wheel", function (e) { if (!r.classList.contains("nl-full") || !L.obs || L.mode !== "3d") return; e.preventDefault(); L.obs.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); resetBtn(); }, { passive: false });
    if (window.ResizeObserver) new ResizeObserver(function () { fit(); }).observe(stage);
    D.addEventListener("fullscreenchange", function () { if (!D.fullscreenElement && r.classList.contains("nl-full") && L.nativeFs) setFull(false); });
    paintChips();
    return r;
  }
  function look(dy, dp, z) {
    if (L.mode === "3d" && L.obs) { if (dy || dp) L.obs.rotate(dy * .14, dp * .09); if (z !== 1) L.obs.zoom(z); resetBtn(); }
    else if (dy) setPan(L.pan + dy * .25, true);
  }
  function hinted() { if (ST.hinted) return; ST.hinted = 1; save(); var h = L.root && L.root.querySelector(".nl-hint"); if (h) h.classList.add("out"); }
  function resetBtn() { var rs = L.root && L.root.querySelector(".nl-reset"); if (!rs) return; var v = L.mode === "3d" && L.obs ? L.obs.view().moved : Math.abs(L.pan) >= .02; if (rs.hidden === v) rs.hidden = !v; }

  /* ---------- what fills the stage: the 3D room, or (no WebGL, or it failed) the 2D one ---------- */
  function scene() {
    var r = L.root, sc = r.querySelector(".nl-scene"), veil = r.querySelector(".nl-veil");
    if (L.mode === "3d" || L.mode === "2d" || L.mode === "loading") return;
    if (canGL()) {
      L.mode = "loading"; r.classList.add("nl-loading"); veil.hidden = false;
      prep(sc).then(function (o) {
        L.mode = "3d"; r.classList.remove("nl-loading"); r.classList.add("nl-3d"); veil.hidden = true;
        if (!L.borrowed) o.attach(sc);
        marks(); o.setFireworks(!!ST.fw && !r.hidden); timeTick(true);
      }).catch(function () { L.mode = null; r.classList.remove("nl-loading"); glOk = false; scene(); });
      return;
    }
    L.mode = "2d"; veil.hidden = true; r.classList.add("nl-2d");
    sc.innerHTML = layer("nl-sky", skyLayer(), .2) + '<div class="nl-fwbox" data-k=".2"></div>' + layer("nl-city", cityLayer(), .45) + layer("nl-roomsvg", roomLayer(), 1) + layer("nl-front", frontLayer(), 1.35);
    fit(); paintFw();
  }
  // the markers over the things you can use (3D): no tab stops - the list under the scene is the keyboard way in
  function marks() {
    var box = L.root.querySelector(".nl-marks"); if (box.firstChild) return;
    box.innerHTML = Object.keys(LABEL).map(function (k) { return '<span class="nl-hot nl-mk" data-hot="' + k + '" data-label="' + esc(LABEL[k]) + '"><i></i><b>' + esc(SHORT[k]) + "</b></span>"; }).join("");
    L.mk = {}; [].forEach.call(box.children, function (m) { L.mk[m.getAttribute("data-hot")] = m; });
  }
  function frame() {
    // after each frame of the 3D room: move the markers, show / hide Reset view
    if (!L.obs || L.borrowed || !L.mk) return;
    var ms = L.obs.markers();
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], el = L.mk[m.id]; if (!el) continue;
      var vis = m.on && m.d < 15, op = vis ? Math.max(.35, Math.min(1, 1.6 - m.d / 12)) : 0;
      var tx = "translate(" + Math.round(m.x) + "px," + Math.round(m.y) + "px)";
      if (el._t !== tx) { el._t = tx; el.style.transform = tx; }
      if (el._o !== op) { el._o = op; el.style.opacity = op; el.style.visibility = op ? "" : "hidden"; }
    }
    resetBtn();
  }

  /* ---------- fitting the 2D drawing, and the look-around (2D: the layers move by their depth; 3D: the camera turns) ---------- */
  function fit() {
    var r = L.root; if (!r || r.hidden) return;
    if (L.mode === "3d") { if (L.obs && !L.borrowed) L.obs.resize(); return; }
    if (L.mode !== "2d") return;
    var st = r.querySelector(".nl-stage"), w = st.clientWidth, h = st.clientHeight; if (!w || !h) return;
    var vw, vh; if (w / h > VW / VH) { vw = VW * .95; vh = vw * h / w; } else { vh = VH * .97; vw = vh * w / h; }
    if (vw > VW) { vw = VW; vh = vw * h / w; }
    var slack = Math.max(40, (VW - vw) / 2);
    L.vb = { w: vw, h: vh, slack: slack, y: Math.max(0, Math.min(VH - vh, (VH - vh) * .62)) };
    place();
  }
  function place() {
    var r = L.root; if (!r || !L.vb) return;
    var v = L.vb;
    [].forEach.call(r.querySelectorAll(".nl-l"), function (s) {
      var k = +s.getAttribute("data-k"), x = (VW - v.w) / 2 + L.pan * v.slack * k;
      s.setAttribute("viewBox", f1(x) + " " + f1(v.y) + " " + f1(v.w) + " " + f1(v.h));
    });
    resetBtn();
    if (L.fw && L.fw.redraw) L.fw.redraw();
  }
  function setPan(p) {
    if (L.mode === "3d" && L.obs) { if (p === 0) L.obs.reset(); else { var v = L.obs.view(); L.obs.rotate(p * 2.2 - v.yaw, 0); } L.pan = p; resetBtn(); if (p === 0) { var rs = L.root.querySelector(".nl-reset"); if (rs) rs.hidden = true; } return; }
    L.pan = Math.max(-1, Math.min(1, p)); place();
  }
  // where the window's sky is on the screen (2D fireworks: they rise from behind the city, burst inside the arch)
  function winBox(w, h) {
    var v = L.vb || { w: VW, h: VH, y: 0, slack: 0 }, s = w / v.w, x0 = (VW - v.w) / 2 + L.pan * v.slack * 1;
    function X(x) { return (x - x0) * s; } function Y(y) { return (y - v.y) * s; }
    return { x0: X(478), x1: X(722), top: Y(92), bottom: Y(300), from: Y(470), reach: 44 * s };
  }

  function setFull(on) {
    var r = L.root; if (!r) return;
    var b = r.querySelector(".nl-fs");
    if (on && !r.classList.contains("nl-full")) {
      r.classList.add("nl-full"); D.body.classList.add("sl-lounge-full");
      L.nativeFs = false;
      try { if (r.requestFullscreen && !D.fullscreenElement) { var pr = r.requestFullscreen({ navigationUI: "hide" }); L.nativeFs = true; if (pr && pr.catch) pr.catch(function () { L.nativeFs = false; }); } } catch (e) { L.nativeFs = false; }
    } else if (!on && r.classList.contains("nl-full")) {
      r.classList.remove("nl-full"); D.body.classList.remove("sl-lounge-full");
      try { if (D.fullscreenElement === r && D.exitFullscreen) D.exitFullscreen(); } catch (e) {}
      L.nativeFs = false;
    }
    on = r.classList.contains("nl-full");
    if (on && !L.esc) { L.esc = function (e) { if (e.key === "Escape" && !D.querySelector(".sl-ev-dlg, .sl-ny-cel")) { e.preventDefault(); setFull(false); } }; D.addEventListener("keydown", L.esc); }
    if (!on && L.esc) { D.removeEventListener("keydown", L.esc); L.esc = null; }
    b.innerHTML = (on ? FS_OFF : FS_ON) + "<span>" + (on ? "Exit full screen" : "Full screen") + "</span>"; b.setAttribute("aria-pressed", String(on));
    setTimeout(fit, 60);
  }
  function act(k) {
    if (k === "telescope") { turn("telescope"); NYX.openQuiz(); }
    else if (k === "cabinet") { turn("cabinet"); collectibles(); }
    else if (k === "species") { turn("species"); NYX.openSpecies(); }
    else if (k === "album") { turn("album"); NYX.openReview(); }
    else if (k === "window") { turn("window"); decorate(); }
    else if (k === "display") { turn("display"); NYX.openRewards(); }
    else if (k === "clock") { turn("clock"); NYX.openInfo(); }
    else if (k === "fwmaker") { turn("fwmaker"); fwMaker(); }
    else if (k === "charms") charmsPanel();
    else if (k === "fw") { ST.fw = !ST.fw; save(); paintChips(); paintFw(); }
    else if (k === "snd") { if (EV.nySound) { EV.nySound.set(!EV.nySound.on()); if (EV.nySound.on()) EV.nySound.chime(); } paintChips(); }
    else if (k === "play") NYX.celebrate(true);
  }
  // the room turns towards the thing whose panel opens (so closing the panel shows it)
  function turn(id) { if (L.mode === "3d" && L.obs) { L.obs.lookAt(id); resetBtn(); } }

  /* ---------- fireworks and sound toggles ---------- */
  function paintChips() {
    var r = L.root; if (!r) return;
    var b = r.querySelector('[data-act="fw"]'); b.setAttribute("aria-pressed", String(!!ST.fw)); b.querySelector("span").textContent = ST.fw ? "Fireworks on" : "Fireworks off";
    var s = r.querySelector('[data-act="snd"]'), on = !!(EV.nySound && EV.nySound.on()); s.setAttribute("aria-pressed", String(on)); s.innerHTML = ic(on ? "sound" : "mute", 14) + "<span>" + (on ? "Sound on" : "Sound off") + "</span>";
  }
  function paintFw() {
    var r = L.root; if (!r) return;
    var want = !!ST.fw && !r.hidden;
    if (L.mode === "3d" && L.obs) { if (!L.borrowed) L.obs.setFireworks(want); return; }
    if (L.mode !== "2d") return;
    if (want && !L.fw) L.fw = EV.nyFireworks(r.querySelector(".nl-fwbox"), { rate: 2600,
      area: function (w, h) { var q = winBox(w, h); return [q.x0, q.x1, q.top, q.bottom]; },
      from: function (w, h) { return winBox(w, h).from; }, reach: function (w, h) { return winBox(w, h).reach; } });
    if (!want && L.fw) { L.fw.stop(); L.fw = null; }
  }

  /* ---------- the clock and the countdown, once a second (four times a second in the last 15) ---------- */
  function left() { return NYX.midnight() - EV.time.display(); }
  function short(ms) {
    if (ms <= 0) return "It’s 2027 in Lisbon";
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, two = function (n) { return (n < 10 ? "0" : "") + n; };
    return (d ? d + "d " : "") + two(h) + ":" + two(m) + ":" + two(x) + " to midnight";
  }
  function dialTxt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, two = function (n) { return (n < 10 ? "0" : "") + n; };
    return d ? { txt: d + "d " + two(h) + "h", sub: "TO MIDNIGHT" } : { txt: two(h) + ":" + two(m) + ":" + two(x), sub: "TO MIDNIGHT" };
  }
  function timeTick(force) {
    var tm = EV.time.display(), lf = NYX.midnight() - tm;
    if (L.obs && (force || !L.root || !L.root.hidden || L.borrowed)) L.obs.setTime(lf, lisParts(tm), dialTxt(lf));
    var r = L.root; if (!r || r.hidden) return;
    var p = lisParts(tm), s = p.second, m = p.minute + s / 60, h = p.hour % 12 + m / 60;
    var set = function (sel, deg) { var g = r.querySelector(sel); if (g) g.setAttribute("transform", "rotate(" + deg.toFixed(1) + ")"); };
    if (L.mode === "2d") { set(".nl-hh", h * 30); set(".nl-mh", m * 6); set(".nl-sh", s * 6); }
    var cd = r.querySelector(".nl-cd"), tx = short(lf); if (cd.textContent !== tx) cd.textContent = tx;
    var tw = r.querySelector(".nl-tagw"), th = EV.nyTag ? EV.nyTag() : ""; if (tw && tw.innerHTML !== th) tw.innerHTML = th;
    var li = r.querySelector(".nl-lis"), lt = "Lisbon " + NYX.policy.clock(tm); if (li.textContent !== lt) li.textContent = lt;
    var ps = r.querySelector("[data-playsub]"), pt = lf > 0 ? "Preview: nothing is awarded" : "Replay: nothing is awarded"; if (ps && ps.textContent !== pt) ps.textContent = pt;
    paintCharmN();
    var want = lf > 0 && lf < 15500 ? 250 : 1000; if (L.tms !== want) { clearInterval(L.t); L.tms = want; L.t = setInterval(timeTick, want); }
  }

  /* ---------- the lucky charms: 7 hidden in the room; during the event each one found counts (Lucky Charm Hunter) ----------
     In the preview they can be found too, but only for this visit (sessionStorage) - so they are all back, and count, in the
     event. Found during the event they are kept for good (EV.seasonal.noteNY("charm:<id>")). */
  var CHARM_IDS = ["c1", "c2", "c3", "c4", "c5", "c6", "c7"];
  var CHARM_HINT = { c1: "on top of the vitrine", c2: "at the foot of the telescope", c3: "on a window sill to the right", c4: "on a lamp near the door", c5: "up on the cornice, left of the grand window", c6: "on the floor on the far side of the clock", c7: "under the firework workshop's table" };
  function pvFound() { try { return JSON.parse(sessionStorage.getItem("sl-ny-charms-pv") || "{}") || {}; } catch (e) { return {}; } }
  function found() { var o = {}, pv = pvFound(), live = EV.seasonal && EV.seasonal.nyCharms ? EV.seasonal.nyCharms() : {}; CHARM_IDS.forEach(function (k) { if (pv[k] || live[k]) o[k] = 1; }); return o; }
  function nFound() { return Object.keys(found()).length; }
  function paintCharmN() {
    var r = L.root; if (!r) return; var n = nFound(), t = n >= 7 ? "All 7 lucky charms found" : "Lucky charms " + n + " of 7";
    var el = r.querySelector("[data-charmn]"); if (el && el.textContent !== t) el.textContent = t;
    var sb = r.querySelector("[data-charmsub]"), st = n ? n + " of 7 found" : "Find the 7 hidden charms"; if (sb && sb.textContent !== st) sb.textContent = st;
  }
  function collect(id) {
    if (CHARM_IDS.indexOf(id) < 0 || found()[id]) return;
    var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("charm:" + id) : false;
    if (!counted) { var pv = pvFound(); pv[id] = 1; try { sessionStorage.setItem("sl-ny-charms-pv", JSON.stringify(pv)); } catch (e) {} }
    if (L.obs && L.mode === "3d") L.obs.charmGone(id);
    var g = L.root && L.root.querySelector('.nl-charm[data-charm="' + id + '"]'); if (g) g.classList.add("is-found");
    var n = nFound();
    if (EV.toast) EV.toast(ic("gem", 15) + " Lucky charm " + n + " of 7 found" + (n >= 7 ? " &mdash; you found them all!" : "") + (counted ? "" : ' <small>(preview: not recorded)</small>'), 3200);
    paintCharmN();
  }
  function charmsPanel() {
    var f = found(), n = Object.keys(f).length;
    var d = dlg("nl-charms", "Lucky charms", '<p class="ny-pv' + (NYX.live() ? " is-live" : "") + '">' + esc(NYX.live() ? "Each charm you find now counts towards Lucky Charm Hunter (find all 7)." : "Preview: you can hunt for them now, but finds are not recorded until the event opens on 31 December 2026 (they will all be back then).") + "</p>" +
      "<p>Seven little gold snake charms are hidden around the Midnight Observatory. Look around the room &mdash; up, down and behind things &mdash; and " + (TOUCH ? "tap" : "click") + " one when you spot it.</p>" +
      '<ul class="nl-cgrid">' + CHARM_IDS.map(function (k, i) { return '<li class="' + (f[k] ? "is-found" : "") + '"><span>' + (f[k] ? ic("check", 16) : (i + 1)) + "</span><small>" + (f[k] ? esc(CHARM_HINT[k]) : "Not found yet") + "</small></li>"; }).join("") + "</ul>" +
      '<p class="ny-note">' + n + " of 7 found.</p>" +
      (n < 7 ? '<div class="ny-row"><button type="button" class="ny-btn ny-primary" data-hint>' + ic("eye", 16) + "<span>Give me a hint</span></button></div>" : ""));
    var h = d.querySelector("[data-hint]");
    if (h) h.addEventListener("click", function () {
      var k = CHARM_IDS.filter(function (x) { return !found()[x]; })[0]; if (!k) return;
      d.close(); if (L.obs && L.mode === "3d") L.obs.lookAt(k);
      var st = L.root && L.root.querySelector(".nl-status"); if (st) st.textContent = "Hint: look " + CHARM_HINT[k] + ".";
      if (EV.toast) EV.toast(ic("eye", 15) + " Hint: look " + esc(CHARM_HINT[k]) + ".", 4200);
    });
    return d;
  }

  /* ---------- the firework maker: choose a shape and colours, launch it from the window ---------- */
  var FWS = [["peony", "Peony", "A full round sphere"], ["ring", "Ring", "A circle of stars"], ["willow", "Willow", "Long golden trails"], ["glitter", "Glitter", "Crackling silver"], ["serpent", "Serpent", "A snake of sparks"]];
  var FWC = [["champagne", "Champagne", "#F3E2B3"], ["silver", "Silver", "#DCE2EA"], ["emerald", "Emerald", "#5CD08E"], ["green", "SnakeList green", "#6CC95A"], ["night", "Midnight mix", "linear-gradient(90deg,#F3E2B3,#DCE2EA,#5CD08E)"]];
  function fwArt(shape, colour) {
    var c = (FWC.filter(function (x) { return x[0] === colour; })[0] || FWC[0])[2], cs = /gradient/.test(c) ? ["#F3E2B3", "#DCE2EA", "#5CD08E"] : [c, c, "#FBF8F1"], s = "", i;
    if (shape === "ring") for (i = 0; i < 28; i++) { var a = i / 28 * Math.PI * 2; s += '<circle cx="' + f1(60 + Math.cos(a) * 34) + '" cy="' + f1(52 + Math.sin(a) * 22) + '" r="2" fill="' + cs[i % 3] + '"/>'; }
    else if (shape === "serpent") { var p = ""; for (i = 0; i <= 40; i++) { var t = i / 40, aa = (t * 1.6 - .3) * Math.PI * 2; p += (i ? "L" : "M") + f1(60 + Math.sin(aa) * 18) + " " + f1(14 + t * 76); } s = '<path d="' + p + '" fill="none" stroke="' + cs[0] + '" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="' + f1(60 + Math.sin(-.3 * Math.PI * 2) * 18) + '" cy="14" r="4" fill="' + cs[2] + '"/>'; }
    else for (i = 0; i < 24; i++) { var b = i / 24 * Math.PI * 2, r1 = shape === "glitter" ? 6 + (i * 7 % 30) : 10, r2 = shape === "willow" ? 30 : 38; var x2 = 60 + Math.cos(b) * r2, y2 = 50 + Math.sin(b) * r2 + (shape === "willow" ? 18 : 0);
      s += shape === "glitter" ? '<circle cx="' + f1(60 + Math.cos(b) * r1) + '" cy="' + f1(50 + Math.sin(b) * r1) + '" r="1.6" fill="' + cs[i % 3] + '"/>' : '<path d="M' + f1(60 + Math.cos(b) * r1) + " " + f1(50 + Math.sin(b) * r1) + (shape === "willow" ? "Q" + f1(60 + Math.cos(b) * 30) + " " + f1(50 + Math.sin(b) * 26) + " " : "L") + f1(x2) + " " + f1(y2) + '" stroke="' + cs[i % 3] + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>'; }
    return '<svg viewBox="0 0 120 100" class="nl-fwprev" aria-hidden="true"><rect width="120" height="100" rx="10" fill="#050B1E"/>' + s + "</svg>";
  }
  function fwMaker() {
    var pick = ST.fwd || { shape: "serpent", colour: "emerald" };
    var d = dlg("nl-fwm", "Firework maker", "");
    var body = d.querySelector(".sl-ev-body");
    function paint(msg) {
      body.innerHTML = '<p class="ny-pv' + (NYX.live() ? " is-live" : "") + '">' + esc(NYX.live() ? "Launching your own firework now counts towards Firework Maker." : "Preview: launch as many as you like - nothing is recorded until the event opens on 31 December 2026.") + "</p>" +
        '<div class="nl-fwm"><div class="nl-fwm-prev">' + fwArt(pick.shape, pick.colour) + "</div><div>" +
        '<p class="ny-k">Shape</p><div class="nl-seg" role="radiogroup" aria-label="Shape">' + FWS.map(function (x) { return '<button type="button" role="radio" class="nl-opt" aria-checked="' + (pick.shape === x[0]) + '" data-shape="' + x[0] + '"><b>' + x[1] + "</b><small>" + x[2] + "</small></button>"; }).join("") + "</div>" +
        '<p class="ny-k">Colours</p><div class="nl-seg nl-seg-c" role="radiogroup" aria-label="Colours">' + FWC.map(function (x) { return '<button type="button" role="radio" class="nl-opt" aria-checked="' + (pick.colour === x[0]) + '" data-colour="' + x[0] + '"><i style="background:' + x[2] + '"></i><b>' + x[1] + "</b></button>"; }).join("") + "</div>" +
        '<div class="ny-row"><button type="button" class="ny-btn ny-primary" data-launch>' + ic("spark", 16) + "<span>Launch it from the window</span></button></div>" +
        '<p class="ny-note" data-msg aria-live="polite">' + esc(msg || "") + "</p></div></div>";
    }
    paint();
    body.addEventListener("click", function (e) {
      var b = e.target.closest("[data-shape], [data-colour]");
      if (b) { if (b.dataset.shape) pick.shape = b.dataset.shape; if (b.dataset.colour) pick.colour = b.dataset.colour; ST.fwd = pick; save(); paint(); var f = body.querySelector(b.dataset.shape ? '[data-shape="' + pick.shape + '"]' : '[data-colour="' + pick.colour + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (er) {} return; }
      if (e.target.closest("[data-launch]")) {
        var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("fw") : false;
        var nm = (FWC.filter(function (x) { return x[0] === pick.colour; })[0] || [])[1] + " " + ((FWS.filter(function (x) { return x[0] === pick.shape; })[0] || [])[1] || "").toLowerCase();
        d.close();
        if (L.mode === "3d" && L.obs) { L.obs.setFireworks(!!ST.fw); L.obs.launch({ shape: pick.shape, pal: pick.colour }); }
        else if (L.fw && L.fw.burst) L.fw.burst();
        if (EV.toast) EV.toast(ic("spark", 15) + " Your firework: <b>" + esc(nm) + "</b>" + (counted ? " &mdash; counted for Firework Maker" : ' <small>(preview: not recorded)</small>'), 3600);
      }
    });
    return d;
  }

  /* ---------------- the collection (inspect each item) and decorating the window ---------------- */
  function dlg(id, title, html) { return EV.panel(id, title, html, { cls: "sl-ev-t-newyear ny-dlg ny-dlg-wide" }); }
  var RAR = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };
  var STAT = { earned: "Earned", progress: "In progress", locked: "Not earned yet", coming: "From 31 December", gone: "No longer available" };
  function medal(x, big) {
    var cols = x.rar === "rare" || x.rar === "epic" ? ["#FBF0D2", "#E2C98F", "#9C7B42"] : x.rar === "uncommon" ? ["#D9F2E4", "#3BA977", "#1E6B4B"] : ["#FBF8F1", "#C9D1DC", "#7F8B9E"];
    return '<span class="nl-medal' + (x.status === "earned" ? "" : " nl-dim") + (big ? " big" : "") + '" style="background:radial-gradient(circle at 35% 30%,' + cols[0] + "," + cols[1] + " 58%," + cols[2] + ')">' + ic(x.ic, big ? 44 : 22) + "</span>";
  }
  function collectibles(inspect) {
    var it = NYX.rewards(), a = EV.advent && EV.advent.stats ? EV.advent.stats() : null, n = a ? a.covered : 0;
    var deco = DECOS.filter(function (x) { return x.id === ST.deco; })[0], decoGot = EV.seasonal && EV.seasonal.nyNoted && EV.seasonal.nyNoted("deco");
    var d = dlg("nl-col", "Your New Year collection", "");
    function grid() {
      var got = it.filter(function (x) { return x.status === "earned"; }).length;
      return '<p class="ny-pv' + (NYX.live() ? " is-live" : "") + '">' + esc(NYX.counts()) + "</p>" +
        '<p class="ny-k">New Year medals &middot; ' + got + " of " + it.length + ' earned &middot; each one lights up in the Observatory&rsquo;s vitrine</p><div class="nl-grid">' + it.map(function (x) {
        return '<button type="button" class="nl-col" data-inspect="' + esc(x.id) + '">' + medal(x) + "<b>" + esc(x.reward ? x.reward.text.split(" + ")[0] : x.name) + "</b><small>" + esc(STAT[x.status] || "") + "</small></button>";
      }).join("") + "</div>" +
        '<p class="ny-k">Lucky charms</p><div class="nl-xm"><p>' + nFound() + ' of 7 found in the Observatory.</p><button type="button" class="ny-btn" data-charms>' + ic("gem", 15) + "<span>Lucky charms</span></button></div>" +
        '<p class="ny-k">In the window</p><div class="nl-xm"><p>' + (deco ? esc(deco.name) + (decoGot ? " &mdash; collected." : " &mdash; hung in the preview (not collected yet).") : "No decoration yet: choose one with Decorate the window.") + "</p>" +
        '<button type="button" class="ny-btn" data-deco>' + ic("window", 15) + "<span>Decorate the window</span></button></div>" +
        '<p class="ny-k">From Christmas</p><div class="nl-xm"><p>' + (n ? "You covered <b>" + n + "</b> Advent door" + (n === 1 ? "" : "s") + ". Every reward behind them stays yours." : "Your Christmas collection stays yours for good.") + "</p>" +
        (EV.advent && EV.advent.openInventory ? '<button type="button" class="ny-btn" data-xmcol>' + ic("gift", 15) + "<span>Open my Christmas collection</span></button>" : "") + "</div>";
    }
    function one(id) {
      var x = it.filter(function (y) { return y.id === id; })[0]; if (!x) return grid();
      var nn = Math.min(x.have, x.goal);
      return '<div class="nl-one">' + medal(x, true) + "<h3>" + esc(x.reward ? x.reward.text.split(" + ")[0] : x.name) + '</h3><p class="nl-rar">' + esc(RAR[x.rar] || "") + " &middot; " + esc(STAT[x.status] || "") + "</p>" +
        '<dl class="ny-dl"><dt>Achievement</dt><dd>' + esc(x.name) + "</dd><dt>What to do</dt><dd>" + esc(x.note) + "</dd><dt>When</dt><dd>" + esc(x.dates.replace(/^(Can|Could) be earned /, "")) + "</dd>" +
        "<dt>Progress</dt><dd>" + (x.status === "earned" ? "Done" : nn + " of " + x.goal) + "</dd><dt>Award</dt><dd>" + esc(x.reward ? x.reward.text : "A badge") + "</dd></dl>" +
        '<button type="button" class="ny-btn" data-back>' + ic("back", 15) + "<span>All items</span></button></div>";
    }
    var body = d.querySelector(".sl-ev-body");
    function show(id) { body.innerHTML = id ? one(id) : grid(); var f = body.querySelector(id ? "[data-back]" : "[data-inspect]"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
    body.addEventListener("click", function (e) {
      var b = e.target.closest("[data-inspect]"); if (b) { show(b.getAttribute("data-inspect")); return; }
      if (e.target.closest("[data-back]")) { show(null); return; }
      if (e.target.closest("[data-deco]")) { d.close(); decorate(); return; }
      if (e.target.closest("[data-charms]")) { d.close(); charmsPanel(); return; }
      if (e.target.closest("[data-xmcol]")) { d.close(); EV.advent.openInventory(); }
    });
    show(inspect || null);
    return d;
  }
  function decoPreview(id) {
    return '<svg viewBox="440 40 320 200" class="nl-dprev" aria-hidden="true"><path d="M450 240V196A150 150 0 0 1 750 196V240Z" fill="#0B1736"/><path d="M450 240V196A150 150 0 0 1 750 196V240" fill="none" stroke="#C9A866" stroke-width="8"/>' + decoArt(id) + "</svg>";
  }
  function decorate() {
    var d = dlg("nl-deco", "Decorate the window", '<p class="ny-pv' + (NYX.live() ? " is-live" : "") + '">' + esc(NYX.live() ? "Hanging one collects it: this counts towards Window Decorator." : "Preview: you can try them, but nothing is collected until the event opens on 31 December 2026.") + "</p>" +
      '<div class="nl-dgrid" role="radiogroup" aria-label="Decorations">' + DECOS.map(function (x) {
        return '<button type="button" class="nl-dopt" role="radio" aria-checked="' + (ST.deco === x.id) + '" data-d="' + x.id + '">' + decoPreview(x.id) + "<b>" + esc(x.name) + "</b><small>" + esc(x.note) + "</small></button>";
      }).join("") + '</div><p class="ny-note" data-msg aria-live="polite"></p>');
    d.querySelector(".nl-dgrid").addEventListener("click", function (e) {
      var b = e.target.closest("[data-d]"); if (!b) return;
      ST.deco = b.getAttribute("data-d"); save();
      [].forEach.call(d.querySelectorAll("[data-d]"), function (o) { o.setAttribute("aria-checked", String(o === b)); });
      var g = L.root && L.root.querySelector(".nl-deco"); if (g) g.innerHTML = decoArt(ST.deco);
      if (L.obs) L.obs.setDeco(ST.deco);
      var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("deco") : false;
      d.querySelector("[data-msg]").textContent = (DECOS.filter(function (x) { return x.id === ST.deco; })[0] || {}).name + " is in the window. " + (counted ? "Collected for Window Decorator." : "Preview: not collected yet.");
    });
    return d;
  }

  /* ---------------- the tab ---------------- */
  var MOON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/></svg>';
  function tabBtn() {
    var g = D.getElementById("tab-guide"); if (!g) return false;
    var b = D.getElementById("tab-lounge");
    if (!b) {
      b = D.createElement("button"); b.className = "tab-btn nl-tab"; b.id = "tab-lounge"; b.type = "button";
      b.innerHTML = MOON + " Midnight Observatory";
      b.addEventListener("click", function () { open(false); });
      g.parentNode.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest(".tab-btn"); if (t && t.id !== "tab-lounge") close(); });
      window.addEventListener("popstate", function () { var q = new URLSearchParams(location.search).get("tab"); if (q === "lounge" && NYX.active()) open(false); else close(); });
    }
    var after = D.getElementById("tab-cabin") || g;
    if (b.previousElementSibling !== after) after.parentNode.insertBefore(b, after.nextSibling);
    return true;
  }
  function open(push) {
    if (!NYX.active()) return;
    var draw = function () { if (window.__introUnhide && D.querySelector(".sl-root.intro-on") && L.root && !L.root.hidden) try { window.__introUnhide(); } catch (e) {} };
    if (window.__introDone) setTimeout(draw, 0); else D.addEventListener("sl-intro-done", draw, { once: true });
    if (window.XM && XM.cabin && XM.cabin.close) XM.cabin.close();
    var r = build(), tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!r.isConnected || r.previousElementSibling !== tabs) tabs.parentNode.insertBefore(r, tabs.nextSibling);
    r.hidden = false; D.body.classList.add("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.add("nl-active"); b.setAttribute("aria-current", "page"); }
    if (push && new URLSearchParams(location.search).get("tab") !== "lounge") { var u = new URL(location.href); u.searchParams.set("tab", "lounge"); try { history.pushState({ slTab: "lounge" }, "", u.pathname + u.search + u.hash); } catch (e) {} }
    if (ST.hinted) { var h = r.querySelector(".nl-hint"); if (h) h.classList.add("out"); }
    scene();
    // refresh what the vitrine shows (earned medals light up)
    var sig = JSON.stringify(NYX.rewards().map(function (x) { return x.status; }));
    if (L.mode === "2d") { var rs = r.querySelector(".nl-roomsvg"); if (rs && rs._sig !== sig) { rs._sig = sig; rs.innerHTML = roomLayer(); } }
    if (L.obs) { L.obs.setRewards(NYX.rewards()); L.obs.setCharms(found()); if (!L.borrowed) { L.obs.attach(r.querySelector(".nl-scene")); L.obs.pause(false); } }
    fit(); paintFw(); paintChips(); timeTick(true);
    if (!L.t) { L.tms = 1000; L.t = setInterval(timeTick, 1000); }
    // visiting the Observatory during the event counts for Midnight Celebration (never in the preview before it)
    if (EV.seasonal && EV.seasonal.noteNY) EV.seasonal.noteNY("lounge");
    if (push && tabs) tabs.scrollIntoView({ block: "start", behavior: RM() ? "auto" : "smooth" });
  }
  function close() {
    if (!L.root || L.root.hidden) return;
    setFull(false); L.root.hidden = true; D.body.classList.remove("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.remove("nl-active"); b.removeAttribute("aria-current"); }
    if (L.fw) { L.fw.stop(); L.fw = null; }
    if (L.obs && !L.borrowed) { L.obs.setFireworks(false); L.obs.pause(true); }
    clearInterval(L.t); L.t = 0; L.tms = 0;
    if (new URLSearchParams(location.search).get("tab") === "lounge") { var u = new URL(location.href); u.searchParams.delete("tab"); try { history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {} }
  }
  // the preview switched on / off, or the event over: the tab comes and goes with it
  function sync() {
    var a = NYX.active();
    if (a) { var n = 0; (function t() { if (!tabBtn() && n++ < 40) setTimeout(t, 250); else if (new URLSearchParams(location.search).get("tab") === "lounge" && (!L.root || L.root.hidden)) open(false); })(); }
    else { close(); var b = D.getElementById("tab-lounge"); if (b) b.remove(); if (L.root) { L.root.remove(); L.root = null; L.mode = null; } if (L.obs) { L.obs.destroy(); L.obs = null; obsP = null; } }
  }

  /* ---------------- the midnight moment in the real room (newyear.js celebrate()) ----------------
     stage(el) moves the 3D room into the celebration's window (it is made first if needed), turns to the window and plays
     the finale; unstage() gives it back to the Observatory tab. Resolves to false where there is no 3D. */
  function stage(el) {
    if (!canGL()) return Promise.resolve(false);
    return prep(null).then(function (o) {
      if (!el.isConnected) return false;
      L.borrowed = el; o.attach(el); o.pause(false); o.setFireworks(true); timeTick(true); o.finale(true);
      return true;
    }).catch(function () { return false; });
  }
  function unstage() {
    if (!L.borrowed || !L.obs) { L.borrowed = null; return; }
    L.borrowed = null; L.obs.finale(false); L.obs.reset(true);
    if (L.root && !L.root.hidden && L.mode === "3d") { L.obs.attach(L.root.querySelector(".nl-scene")); L.obs.setFireworks(!!ST.fw); }
    else { L.obs.setFireworks(false); L.obs.pause(true); if (parking) L.obs.attach(parking); }
    timeTick(true);
  }
  EV.lounge = { open: open, close: close, sync: sync, info: NYX.openInfo, collectibles: collectibles, rewards: NYX.openRewards, decorate: decorate, full: setFull, pan: setPan, state: function () { return ST; },
    charms: charmsPanel, collect: collect, found: found, fwMaker: fwMaker, can3d: canGL, prep: function () { return prep(null).then(function () { return true; }, function () { return false; }); }, stage: stage, unstage: unstage,
    mode: function () { return L.mode; }, obs: function () { return L.obs; }, ready: function () { return !!L.root && (L.mode === "3d" || L.mode === "2d"); },
    view: function () { if (L.mode === "3d" && L.obs) { var v = L.obs.view(); v.mode = "3d"; v.fw = !!ST.fw; return v; } return L.vb && { w: L.vb.w, h: L.vb.h, pan: L.pan, mode: "2d", fw: !!ST.fw }; } };
})();
