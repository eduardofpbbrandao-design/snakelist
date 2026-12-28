/* SnakeList - Christmas preview: the decorations (styles are in xmas.css, the Christmas Cabin in cabin.js).
   Loaded only while the preview switch is on (?christmas - see tools/xmas_loader.js). XM_ART (the hat, the stocking,
   the snow on the logo's S, the photo hats, the cover's lights, the cabin's layout) is put in front of this file by
   tools/build-christmas.py.
   SnakeList keeps its own look - its colours, buttons, hovers and layout are not changed. The preview only ADDS
   decoration: the Christmas logo (a Santa hat on the snake S, snow on the letters, a stocking with presents in place
   of the tick), a Santa hat on the cover photo's snake, pine corners and snow on the cover, a tiny Santa-hat snake
   icon by each snake's name, Christmas music, the welcome panel and the Christmas Cabin. Nothing here takes clicks
   away from SnakeList, stops when hidden, and holds still for "reduce motion". */
(function () {
  "use strict";
  var XM = window.XM || (window.XM = { forced: !!window.SL_XMAS_FORCE });
  var ART = window.XM_ART || {};
  /* (v6.99) the old F38 inline hat families (ART.hatSvgs / hatMinis) and ART.hatFor are gone - nothing used them since every
     hat became a file (christmas/hats/*.svg, ART.hatImgs). hatIx still picks each snake's own little hat. */
  function hatIx(id, n) { var h = 2166136261; id = String(id || ""); for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return n ? (h >>> 0) % n : 0; }
  var D = document, me = D.currentScript && D.currentScript.src;
  if (!XM.root) XM.root = me ? new URL("./", me).href : new URL("christmas/", location.href).href;
  if (!XM.kind) XM.kind = D.querySelector(".sp-main, .sl-top") ? "xm-sp" : "xm-app";
  D.documentElement.classList.add("xm", XM.kind);
  var ROOT = XM.root;
  if (!D.querySelector('link[href*="xmas.css"], style[data-xmas]')) { var css = D.createElement("link"); css.rel = "stylesheet"; css.href = ROOT + "xmas.css"; (D.head || D.documentElement).appendChild(css); }
  function asset(n) { return (ART.files && ART.files[n]) || ROOT + n; }
  XM.asset = asset;
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener: function () {} };
  var store = { get: function (k) { try { return sessionStorage.getItem("sl-xmas-" + k); } catch (e) { return null; } },
                set: function (k, v) { try { sessionStorage.setItem("sl-xmas-" + k, v); } catch (e) {} } };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var NS = "http://www.w3.org/2000/svg";
  XM.esc = esc;

  /* ================= the Christmas logo ================= */
  /* the Santa hat and the snow go into the logo's own drawing (#mark-snake), so every logo that shows it gets them */
  XM.hat = function () {
    var g = D.getElementById("mark-snake"); if (!g || !ART.hat) return !!g;
    if (g.querySelector(".xm-hat")) return true;
    var e = null, cs = g.getElementsByTagName("circle");
    for (var i = 0; i < cs.length; i++) if (/sl-eye/.test(cs[i].getAttribute("fill") || "")) { e = cs[i]; break; }
    if (!e) return false;
    // the hat's gradients and filters: in a little drawing of their own, straight in <body>. Inside #mark-snake (or
    // anywhere in the app's root, which is not drawn during the opening) the <use> copies could not reach them until
    // the page restyled itself, a few seconds in - the hat showed as a bare outline over the opening.
    if (ART.hatDefs && !D.getElementById("xmh-r") && D.body) {
      var ds = D.createElementNS(NS, "svg"); ds.setAttribute("class", "xm-defs"); ds.setAttribute("aria-hidden", "true");
      ds.setAttribute("style", "position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none");
      ds.innerHTML = "<defs>" + ART.hatDefs + "</defs>"; D.body.appendChild(ds);
    }
    // the snake's Christmas dressing (2026-12): a rounded body with a faint scale texture (over its markings, inside
    // the body's own clip), the head's light and shade (under the eye) and its face (over the eye) - all hidden with
    // the hat wherever the hat is (--xm-hat-o: the small S in buttons, the New Year snake)
    var head = e.parentNode, op = "opacity:var(--xm-hat-o,1)";
    function add(html, before, parent, clip) {
      if (!html) return; var n = D.createElementNS(NS, "g"); n.setAttribute("class", "xm-snk"); n.setAttribute("style", op);
      if (clip) n.setAttribute("clip-path", clip); n.innerHTML = html; (parent || before.parentNode).insertBefore(n, before || null);
    }
    var prev = head.previousElementSibling, cp = prev && prev.getAttribute("clip-path");
    add(ART.snakeBody, cp ? prev : head, null, cp || null);
    add(ART.snakeShade, e);
    var cl = e.nextElementSibling; add(ART.snakeFace, cl && cl.tagName.toLowerCase() === "circle" ? cl.nextSibling : e.nextSibling, head);
    var t = D.createElementNS(NS, "g"); t.setAttribute("style", op); t.innerHTML = ART.hat; head.appendChild(t);
    // the snow settled on the S (F29): its body in a faint cool shade, the sunlit top, the soft shadow where it lies
    if (ART.ssnow) {
      var sn = D.createElementNS(NS, "g"); sn.setAttribute("class", "xm-ssnow"); sn.setAttribute("style", "opacity:calc(var(--xm-hat-o,1) * var(--xm-ssnow-o,1))"); // (F68: a logo whose snow is falling for real hides this still copy)
      var sv = typeof ART.ssnow === "string" ? [ART.ssnow] : ART.ssnow;
      ["#e3eaf0", "#fdfdfb", "#c4d2dd"].forEach(function (f, i) { if (!sv[i]) return; var s = D.createElementNS(NS, "path"); s.setAttribute("d", sv[i]); s.setAttribute("fill", f); if (i === 2) s.setAttribute("opacity", ".55"); sn.appendChild(s); });
      g.appendChild(sn);
    }
    return true;
  };
  /* the tick, dressed as a Christmas stocking: still the tick's own shape, in red knit with a fur cuff and a candy cane
     (the tick's own drawing is only hidden by xmas.css while the stocking is there, never removed) */
  var stkN = 0;
  function stockings() {
    if (!ART.stocking) return;
    [].forEach.call(D.querySelectorAll("svg.sl-tick, .intro-box svg:not(.tick-detail)"), function (sv) {
      var old = sv.querySelector(".xm-stk");
      if (old) {
        // a copy of a logo that already had its stocking (the cover's wordmark is copied from the opening's) carries
        // the same gradient names; those would point at the original, which is hidden once the opening has gone
        // (the stocking then showed as a flat dark shape with no cuff) - such a copy gets its own names
        var gid = (old.querySelector("[id]") || {}).id;
        if (!gid || D.querySelectorAll('[id="' + gid + '"]').length < 2 || D.getElementById(gid) && sv.contains(D.getElementById(gid))) return;
        old.remove();
      }
      sv.classList.add("xm-has-stk"); sv.style.overflow = "visible";
      // its own gradient names in each copy (a copy inside a hidden logo could not lend them to the others)
      var n = ++stkN; sv.insertAdjacentHTML("beforeend", ART.stocking.replace(/xms-/g, "xms" + n + "-"));
    });
  }

  /* snow on top of the letters (F29, 2 Dec 2026, Eduardo: "better physics for the snow on the words"): snow settles
     the way real snow does. Each letter's real outline (the logo font's own glyph outlines, window.SL_MARK_GLYPHS from
     tools/share_logo_glyphs.py; any other font is measured by drawing it once on a canvas) is cut into thin columns,
     and in each column the topmost edge - the only part of the letter the falling snow can reach - is found with its
     slope. Snow lies only there: as deep as the surface is level, thinning to nothing as it steepens past about 45
     degrees, never inside a letter's hollows or on its faces. Then it behaves like a soft pile: its top is smoothed
     (it fills small dips and thins over bumps), it cannot stand steeper than its angle of repose, a narrow top only
     holds a low cap, and where a flat top ends at a sharp edge the snow rounds over it into a small overhang that
     hangs past the edge (now and then with a drip). The depth varies a little along the top - always the same for a
     given letter, never random per visit. Three layers: the snow body (a faint cool shade), its sunlit top (white),
     and a soft shadow where it meets the letter. Worked out once per letter and size (cached); nothing runs per frame.
     The same rule lays the snow on the logo's snake S (christmas_art.settle_snow, at build time). */
  var gCache = {}, cv = null, vCache = {};
  // a glyph outline (SVG path data: M L H V Q C Z, font units, y up) -> closed polylines in em units, y down
  function outline(d, upm) {
    var t = d.match(/[MLHVQCZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [], i = 0, cmd = "", x = 0, y = 0, out = [], cur = null;
    function num() { return +t[i++]; }
    function to(px, py) { if (!cur) { cur = [[x / upm, -y / upm]]; out.push(cur); } cur.push([px / upm, -py / upm]); x = px; y = py; }
    while (i < t.length) {
      if (/^[A-Z]$/.test(t[i])) { cmd = t[i++]; if (cmd === "Z") { if (cur && cur.length) cur.push(cur[0].slice()); cur = null; } continue; }
      if (cmd === "M") { x = num(); y = num(); cur = null; cmd = "L"; }
      else if (cmd === "L") to(num(), num());
      else if (cmd === "H") to(num(), y);
      else if (cmd === "V") to(x, num());
      else if (cmd === "Q" || cmd === "C") {
        var p = [x, y], q = [num(), num()], r = cmd === "C" ? [num(), num()] : null, e = [num(), num()], k;
        for (k = 1; k <= 8; k++) {
          var s = k / 8, m = 1 - s, px, py;
          if (r) { px = m * m * m * p[0] + 3 * m * m * s * q[0] + 3 * m * s * s * r[0] + s * s * s * e[0]; py = m * m * m * p[1] + 3 * m * m * s * q[1] + 3 * m * s * s * r[1] + s * s * s * e[1]; }
          else { px = m * m * p[0] + 2 * m * s * q[0] + s * s * e[0]; py = m * m * p[1] + 2 * m * s * q[1] + s * s * e[1]; }
          to(px, py);
        }
      } else i++;
    }
    return out;
  }
  // closed polylines -> the topmost edge per column (null where the column misses the shape) and its slope there
  function topEdge(polys, dx) {
    var x0 = 1e9, x1 = -1e9, segs = [];
    polys.forEach(function (p) { for (var k = 1; k < p.length; k++) { var a = p[k - 1], b = p[k]; if (a[0] === b[0]) continue; segs.push([a[0], a[1], b[0], b[1]]); x0 = Math.min(x0, a[0], b[0]); x1 = Math.max(x1, a[0], b[0]); } });
    var n = Math.max(0, Math.ceil((x1 - x0) / dx)), ys = [], sl = [];
    for (var c = 0; c < n; c++) {
      var x = x0 + (c + .5) * dx, best = null, bs = 0;
      for (var j = 0; j < segs.length; j++) {
        var s = segs[j], lo = Math.min(s[0], s[2]), hi = Math.max(s[0], s[2]); if (x < lo || x >= hi) continue;
        var m = (s[3] - s[1]) / (s[2] - s[0]), y = s[1] + (x - s[0]) * m;
        if (best == null || y < best) { best = y; bs = m; }
      }
      ys.push(best); sl.push(bs);
    }
    return { x0: x0 + .5 * dx, ys: ys, sl: sl };
  }
  /* the snow itself. x0, dx: the columns; ys: the top edge per column (y down, null where empty); sl: its slope; T: the
     deepest snow; seed: the letter (its own steady unevenness). Returns { b: bodies, h: sunlit tops, s: shadows } -
     polygons [[x, y]...] in the same units. A port of this is christmas_art.settle_snow (the logo's S). */
  function settle(x0, dx, ys, sl, T, seed) {
    var n = ys.length, cap = [], out = { b: [], h: [], s: [], k: [] }, i;
    // how much snow the surface can hold: all of it where level (up to ~10 degrees), none from 45 degrees, a smooth fall between
    for (i = 0; i < n; i++) {
      if (ys[i] == null) { cap.push(0); continue; }
      var a = 0, q = 0;   // the slope, smoothed a little (the outline is made of short straight pieces)
      for (var k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) if (ys[k] != null && Math.abs(ys[k] - ys[i]) < T * .5) { a += sl[k]; q++; }
      var deg = Math.atan(Math.abs(a / q)) * 57.2958, x = x0 + i * dx;
      var g = deg <= 10 ? 1 : deg >= 45 ? 0 : .5 + .5 * Math.cos(Math.PI * (deg - 10) / 35);
      cap.push(T * g * (1 + .09 * Math.sin(x / (T * 1.7) + seed * 1.37) + .05 * Math.sin(x / (T * .61) + seed * 2.71)));
    }
    // each unbroken stretch of surface (it breaks where the edge ends or drops away - a wall, a gap between strokes)
    var s0 = 0;
    while (s0 < n) {
      if (ys[s0] == null) { s0++; continue; }
      var s1 = s0; while (s1 + 1 < n && ys[s1 + 1] != null && Math.abs(ys[s1 + 1] - ys[s1]) < T * .5) s1++;
      stretch(s0, s1); s0 = s1 + 1;
    }
    return out;

    function stretch(a, b) {
      var c = [], w = Math.max(1, Math.round(T * .45 / dx)), K = Math.tan(35 / 57.2958) * dx, eps = T * .04, i, j;
      for (i = a; i <= b; i++) { var s = 0, q = 0; for (j = Math.max(a, i - w); j <= Math.min(b, i + w); j++) { s += cap[j]; q++; } c[i] = s / q; }
      // the angle of repose: snow cannot pile up steeper than ~35 degrees from where it thins out to nothing
      var L = Infinity; for (i = a; i <= b; i++) { L = c[i] <= eps ? 0 : L + K; c[i] = Math.min(c[i], L); }
      L = Infinity; for (i = b; i >= a; i--) { L = c[i] <= eps ? 0 : L + K; c[i] = Math.min(c[i], L); }
      i = a;
      while (i <= b) {
        if (c[i] <= eps) { i++; continue; }
        var r0 = i; while (i + 1 <= b && c[i + 1] > eps) i++; var r1 = i; i++;
        run(r0, r1, a, b, c);
      }
    }
    function run(r0, r1, a, b, c) {
      var W = (r1 - r0 + 1) * dx, mx = 0, i, j;
      // a narrow top only holds a low cap
      var f = Math.min(1, Math.pow(W / (T * 2.6), .6));
      for (i = r0; i <= r1; i++) { c[i] *= f; mx = Math.max(mx, c[i]); }
      if (W < T * .7 || mx < T * .2) return;
      // the snow's top: smoothed, so it fills small dips and thins over bumps, but never below a skin on the letter
      var yt = [], w = Math.max(1, Math.round(T * .35 / dx));
      for (i = r0; i <= r1; i++) { var s = 0, q = 0; for (j = Math.max(r0, i - w); j <= Math.min(r1, i + w); j++) { s += ys[j] - c[j]; q++; } yt[i] = Math.min(s / q, ys[i] - c[i] * .35); }
      var X = function (k) { return x0 + k * dx; };
      // (3 Dec 2026, Eduardo: "improve the snow on the logo") real fallen snow is soft and pillowy, not a flat slab:
      // a gently domed top (a little higher in the middle of a run than at its ends) with soft rolling lumps
      for (i = r0; i <= r1; i++) {
        var tt = (i - r0 + .5) / (r1 - r0 + 1), xx = X(i), dep = ys[i] - yt[i];
        var lump = .17 * Math.sin(xx / (T * 1.05) + seed * 3.1) + .08 * Math.sin(xx / (T * .47) + seed * 5.3);
        yt[i] = ys[i] - dep * (.84 + .2 * Math.sin(Math.PI * tt)) * (1 + lump);
      }
      // (only a level top ends in a sharp edge - a rounded top, like the dot of the i, just thins away over its curve)
      var eL = r0 === a && c[r0] > T * .15 && cap[r0] > T * .4, eR = r1 === b && c[r1] > T * .15 && cap[r1] > T * .4;
      // a sharp edge: the snow rounds over it and hangs a little past it (and now and then drips)
      function corner(k, dir) {
        var xe = X(k) + dir * dx * .5, ye = ys[k], ce = c[k], nb = k + dir, rr = Math.min(ce * .8, W * .34);
        var ov = ce * .16 + T * .03, dr = ce * .16;
        if (nb >= 0 && nb < n && ys[nb] != null) dr = Math.min(dr, Math.max(0, ys[nb] - ye) * .5);
        // where the rounding starts (the top line is left there)
        var kk = k; while (kk !== (dir > 0 ? r0 : r1) && Math.abs(X(kk) - xe) < rr) kk -= dir;
        var top = yt[kk], xs = X(kk), yc = top + (ye + dr - top) * .55, up = [], lo = [], N = 7, m;
        for (m = 0; m <= N; m++) { var ph = Math.PI / 2 * m / N; up.push([xs + dir * (Math.abs(xe + dir * ov - xs)) * Math.sin(ph), yc - (yc - top) * Math.cos(ph)]); }
        var h = Math.abs(Math.sin(seed * 12.9898 + xe * 78.233) * 43758.5453) % 1, drip = ce > T * .45 && h < .25;
        for (m = 1; m <= N; m++) {
          var p2 = Math.PI / 2 * m / N, lx = xe + dir * ov * Math.cos(p2), ly = yc + (ye + dr - yc) * Math.sin(p2);
          if (drip) ly += ce * .42 * Math.exp(-Math.pow((lx - (xe + dir * ov * .45)) / (ov * .3), 2));
          lo.push([lx, ly]);
        }
        lo.push([xe, ye]);
        return { k: kk, up: up, lo: lo, xe: xe, ye: ye };
      }
      var cl = eL ? corner(r0, -1) : null, cr = eR ? corner(r1, 1) : null;
      var k0 = cl ? cl.k : r0, k1 = cr ? cr.k : r1, U = [], B = [], body, hi, sh;
      for (i = k0; i <= k1; i++) U.push([X(i), yt[i], ys[i] - yt[i]]);
      for (i = r0; i <= r1; i++) B.push([X(i), ys[i] + Math.min(T * .05, c[i] * .5)]);
      // the ends: rounded over an edge, or thinning out onto the surface
      var Lup = cl ? cl.up.slice().reverse() : [[X(r0) - dx * .5, ys[r0]]], Llo = cl ? cl.lo.slice().reverse() : [];
      var Rup = cr ? cr.up : [[X(r1) + dx * .5, ys[r1]]], Rlo = cr ? cr.lo : [];
      body = Llo.concat(Lup, U.map(function (p) { return [p[0], p[1]]; }), Rup, Rlo, B.slice().reverse());
      // the sunlit top: the upper ~45% of the snow
      var top = Lup.concat(U.map(function (p) { return [p[0], p[1]]; }), Rup);
      var low = top.map(function (p) { var k = Math.round((p[0] - x0) / dx), sy = k < r0 ? ys[r0] : k > r1 ? ys[r1] : ys[k]; return [p[0], p[1] + Math.max(0, sy - p[1]) * .45]; });
      hi = top.concat(low.reverse());
      // a soft cool shadow where the snow presses on the letter
      sh = B.map(function (p, ii) { return [p[0], p[1]]; }).concat(B.map(function (p, ii) { var k = r0 + ii; return [p[0], ys[k] - c[k] * .22]; }).reverse());
      out.b.push(body); out.h.push(hi); out.s.push(sh);
      // a few glints where the light catches the crystals on the sunlit top (the same ones every time)
      var gs = T * .15;
      for (i = k0 + 2; i <= k1 - 2; i += Math.max(1, Math.round(T * .9 / dx))) {
        var hh = Math.abs(Math.sin(seed * 7.13 + X(i) * 91.7) * 43758.5453) % 1; if (hh > .5) continue;
        var gx = X(i), gy = yt[i] + (ys[i] - yt[i]) * (.12 + .18 * hh), r2 = gs * (.7 + .6 * hh);
        out.k.push([[gx, gy - r2], [gx + r2 * .28, gy - r2 * .28], [gx + r2, gy], [gx + r2 * .28, gy + r2 * .28], [gx, gy + r2], [gx - r2 * .28, gy + r2 * .28], [gx - r2, gy], [gx - r2 * .28, gy - r2 * .28]]);
      }
    }
  }
  // one letter's snow, in em units from its origin on the baseline (cached per letter, font and depth)
  function glyph(ch, font, T, wt, vec) {
    var k = font + "|" + ch + "|" + T + (vec ? "|v" : ""); if (gCache[k]) return gCache[k];
    var R = 120, W = R * 2, H = R * 2;
    if (!cv) { cv = D.createElement("canvas"); cv.width = W; cv.height = H; }
    var g = cv.getContext("2d", { willReadFrequently: true });
    g.font = font.replace("@", R + "px");
    var m = g.measureText(ch), asc = (m.fontBoundingBoxAscent || R * .9) / R, e;
    if (vec) {
      e = topEdge(vec.c, T / 12);
    } else {
      g.clearRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.fillStyle = "#000";
      var ox = R * .3, oy = R * 1.4; g.fillText(ch, ox, oy);
      var d = g.getImageData(0, 0, W, H).data, ys = [], sl = [], step = 2;
      for (var x = 0; x < W; x += step) { var t = null; for (var y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 140) { t = (y - oy) / R; break; } ys.push(t); }
      for (var c = 0; c < ys.length; c++) { var a0 = Math.max(0, c - 2), b0 = Math.min(ys.length - 1, c + 2); while (ys[a0] == null && a0 < c) a0++; while (ys[b0] == null && b0 > c) b0--; sl.push(ys[c] == null || b0 === a0 ? 0 : (ys[b0] - ys[a0]) / ((b0 - a0) * step / R)); }
      e = { x0: -ox / R, dx: step / R, ys: ys, sl: sl };
    }
    return (gCache[k] = { asc: asc, p: settle(e.x0, e.dx || T / 12, e.ys, e.sl, T, ch.charCodeAt(0)) });
  }
  // the logo font's own outline of a letter, if the page really draws the letter in that font at about that width
  function vecGlyph(ch, cs, fs, wpx) {
    var G = window.SL_MARK_GLYPHS; if (!G || !G.w || !/SL Mark|EB Garamond/i.test(cs.fontFamily)) return null;
    var wt = parseFloat(cs.fontWeight) || 400, best = null;
    Object.keys(G.w).forEach(function (w) { if (G.w[w][ch] && (best == null || Math.abs(w - wt) < Math.abs(best - wt))) best = w; });
    if (best == null || Math.abs(best - wt) > 60) return null;
    var gl = G.w[best][ch], ls = parseFloat(cs.letterSpacing) || 0, want = gl[0] / (G.upm || 1000) * fs + ls;
    if (Math.abs(wpx - want) > Math.max(1.5, want * .08)) return null;   // another font is standing in: measure that one
    var k = best + ch; return vCache[k] || (vCache[k] = { c: outline(gl[1], G.upm || 1000) });
  }
  /* tops: the top edge's y per column (null where empty) -> polygons [[x, y]...] (a port of christmas_art.snow_cap) */
  function snowCap(tops, x0, step, T, seed) {
    var n = tops.length, th = new Array(n).fill(0), sm = new Array(n).fill(0), out = [], c, k;
    var ph0 = (seed * 1.7) % 6.28, ph1 = (seed * 2.9) % 6.28, rnd = (seed * 9301 + 49297) % 233280 / 233280;
    for (c = 0; c < n; c++) {
      if (tops[c] == null) continue;
      var a = Math.max(0, c - 3), b = Math.min(n - 1, c + 3);
      while (tops[a] == null) a++; while (tops[b] == null) b--;
      // snow only holds where the edge is nearly level: none past a slope of about 30 degrees
      var slope = (tops[b] - tops[a]) / Math.max(1e-6, (b - a) * step), f = Math.pow(Math.max(0, 1 - Math.abs(slope) / 1.6), .9), x = x0 + c * step;
      // lumpy, like real snow: soft clumps on top of the slow swell
      th[c] = T * f * (.9 + .08 * Math.sin(x / (T * 2.3) + ph0) + .04 * Math.sin(x / (T * .9) + ph1)); // (ui-pass: an even, soft cap - no lumps that read as blobs)
    }
    for (c = 0; c < n; c++) { if (tops[c] == null) continue; var s = 0, q = 0; for (k = Math.max(0, c - 2); k < Math.min(n, c + 3); k++) if (tops[k] != null) { s += th[k]; q++; } sm[c] = s / q; }
    c = 0; out.hi = []; out.gl = [];
    while (c < n) {
      if (tops[c] == null || sm[c] < T * .3) { c++; continue; }
      var e = c;
      while (e + 1 < n && tops[e + 1] != null && sm[e + 1] >= T * .3 && Math.abs(tops[e + 1] - tops[e]) < T * .6) e++;
      var L = e - c + 1, len = L * step;
      if (len >= T * 1.4) {
        // a long flat top holds more snow in its middle; a short one only a thin cap
        var full = Math.min(1, len / (T * 7)), up = [], dn = [];
        var drip = len > T * 7 && ((rnd * 7 + c) % 1) < .3 ? (((rnd * 13 + e) % 1) < .5 ? .18 + .1 * rnd : .72 + .1 * rnd) : -1;
        // (2026-12: soft rounded pillows - a flat-topped profile with rounded ends, and the top line smoothed so a
        //  serif or a small bump under the snow no longer pushes up a sharp peak)
        var rw = Math.max(1, Math.round(T * 1.4 / step)), sy = [];
        for (var j0 = 0; j0 < L; j0++) { var a0 = 0, q0 = 0; for (var k0 = Math.max(0, j0 - rw); k0 <= Math.min(L - 1, j0 + rw); k0++) { a0 += tops[c + k0]; q0++; } sy.push(a0 / q0); }
        for (var j = 0; j < L; j++) {
          var kk = c + j, u = (j + .5) / L, tp = Math.pow(Math.sin(Math.PI * u), .5), xx = x0 + kk * step;
          var dr = drip < 0 ? 0 : T * .4 * Math.exp(-Math.pow((u - drip) * len / (T * .5), 2));
          up.push([xx, Math.min(sy[j] - sm[kk] * tp * (.72 + .28 * full), tops[kk] - T * .3 * tp)]); dn.push([xx, tops[kk] + T * .16 * tp + dr]);
        }
        // the sunlit upper part (brighter than the shaded body below it) and one or two glints on the top
        var mid = up.map(function (p, ii) { return [p[0], p[1] + (dn[ii][1] - p[1]) * .42]; });
        out.hi.push(up.concat(mid.reverse()));
        var gs = T * .16;
        // (2026-12: no glints - the little diamonds read as sharp points on the snow)
        if (false) [.3, .68].forEach(function (g, gi) { if (len < T * (3 + gi * 3)) return; var q = up[Math.min(L - 1, Math.floor(L * g))]; out.gl.push([[q[0], q[1] + gs * .6], [q[0] + gs, q[1] + gs * 1.6], [q[0], q[1] + gs * 2.6], [q[0] - gs, q[1] + gs * 1.6]]); });
        out.push(up.concat(dn.reverse()));
      }
      c = e + 1;
    }
    return out;
  }
  function polyD(poly, fx, fy) { return "M" + poly.map(function (p) { return fx(p[0]).toFixed(1) + " " + fy(p[1]).toFixed(1); }).join("L") + "Z"; }
  /* where snow lies: [selector, depth of the snow as a part of the font size, the least depth in px] - the logos get a
     proper layer, the small words of the cover a light dusting */
  var SNOW_SPOTS = [
    [".sl-header .sl-titletext, .intro-title, .hero-title .intro-title, .hero-mark, .signin-title .sl-titletext, .sl-brand, .site-logo", .13, 3] // (ui-pass, Eduardo: "more snow on the letters")
    // (the cover's small words no longer get a dusting: on small letters it read like accent marks)
  ];
  var PILLS = "#sl-hero .hero-sp";           // a button: the snow lies along its rounded top
  var SNOW_HOSTS = SNOW_SPOTS.map(function (s) { return s[0]; }).join(", ") + ", " + PILLS;
  function capHost(host) {
    var o = host.querySelector(":scope > .xm-snowcap");
    if (!o) { o = D.createElementNS(NS, "svg"); o.setAttribute("class", "xm-snowcap"); o.setAttribute("aria-hidden", "true"); o.innerHTML = '<path class="s"/><path class="h"/><path class="g"/><path class="k"/>'; host.appendChild(o); }
    return o;
  }
  // the snow's three layers: the body in its faint cool shade, its sunlit top, the soft shadow where it meets the letter
  // (the snake's name button keeps its own older cap, snowCap: body, top and - unused there - glints)
  function setCap(host, d) {
    var ps = capHost(host).querySelectorAll("path");
    for (var i = 0; i < 4; i++) if (ps[i]) ps[i].setAttribute("d", d[i] || "");
  }
  function snowText(host, Tem, Tpx) {
    if (!host || !host.isConnected) return;
    var hr = host.getBoundingClientRect(); if (!hr.width || !host.offsetWidth) return;
    var sc = hr.width / host.offsetWidth || 1, parts = [], his = [], gls = [], kls = [];
    var w = D.createTreeWalker(host, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest("svg, .sr-only, .xm-snowcap, .hw-dot") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    var rg = D.createRange(), n;
    while ((n = w.nextNode())) {
      var el = n.parentNode, cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      if (!fs || cs.visibility === "hidden") continue;
      var font = cs.fontStyle + " " + cs.fontWeight + " @ " + cs.fontFamily, T = Math.max(Tem, Tpx / fs);
      T = Math.round(T * 200) / 200;
      for (var i = 0; i < n.length; i++) {
        var ch = n.data[i]; if (!/[A-Za-z0-9]/.test(ch)) continue;
        if (cs.textTransform === "uppercase") ch = ch.toUpperCase();
        rg.setStart(n, i); rg.setEnd(n, i + 1);
        var r = rg.getBoundingClientRect(); if (!r.width) continue;
        var G = glyph(ch, font, T, 0, vecGlyph(ch, cs, fs, r.width / sc)), ox = (r.left - hr.left) / sc, base = (r.top - hr.top) / sc + G.asc * fs;
        var fx = function (x) { return ox + x * fs; }, fy = function (y) { return base + y * fs; };
        G.p.b.forEach(function (poly) { parts.push(polyD(poly, fx, fy)); });
        G.p.h.forEach(function (poly) { his.push(polyD(poly, fx, fy)); });
        G.p.s.forEach(function (poly) { gls.push(polyD(poly, fx, fy)); });
        (G.p.k || []).forEach(function (poly) { kls.push(polyD(poly, fx, fy)); });
      }
    }
    setCap(host, [parts.join(""), his.join(""), gls.join(""), kls.join("")]);
  }
  function snowPill(host) {
    if (!host || !host.isConnected || !host.offsetWidth) return;
    var W = host.offsetWidth, H = host.offsetHeight, r = Math.min(H / 2, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0), tops = [], st = 1;
    for (var x = 0; x <= W; x += st) { var dx = x < r ? r - x : x > W - r ? x - (W - r) : 0; tops.push(r - Math.sqrt(Math.max(0, r * r - dx * dx))); }
    var cap = snowCap(tops, 0, st, 3.2, 7), fx = function (x) { return x; }, fy = function (y) { return y + 2.6; };
    function dd(l) { return (l || []).map(function (p) { return polyD(p, fx, fy); }).join(""); }
    setCap(host, [dd(cap), dd(cap.hi), dd(cap.gl)]);
  }
  var snowT = 0, moveAt = 0;
  // (1 Dec 2026, Eduardo: "scrolling while the opening is running causes lag"): laying the snow measures every letter, which makes
  // the browser lay out the whole page first. Done in the middle of the glide down into SnakeList (thousands of cards just drawn)
  // or of a scroll, that froze it for a third of a second on a computer and over a second on a phone. It waits for those to end.
  ["wheel", "touchmove", "scroll"].forEach(function (n) { window.addEventListener(n, function () { moveAt = performance.now(); }, { passive: true, capture: true }); });
  function busy() {
    var h = D.getElementById("sl-hero");
    if (h && !h.hidden && h.classList.contains("hero-leaving") && !window.__heroEntered) return true; // gliding into SnakeList
    return performance.now() - moveAt < 250;
  }
  function snowAll() {
    clearTimeout(snowT);
    snowT = setTimeout(function () {
      if (busy()) { snowAll(); return; }
      SNOW_SPOTS.forEach(function (s) { [].forEach.call(D.querySelectorAll(s[0]), function (h) { snowText(h, s[1], s[2]); }); });
      [].forEach.call(D.querySelectorAll(PILLS), snowPill);
      simAll(); // F68: the snowfall that builds the caps (from the caps just laid)
    }, 60);
  }
  XM.snowLetters = snowAll;
  /* ================= F68: real snow physics on the logos =================
     (3 Dec 2026, Eduardo: "improve the snow physics. 20th time I tell you.") The snow on the logo is no longer a cap that
     is simply there: snowflakes fall around the logo and the cap is BUILT by them. One small canvas over each logo (the
     header's and the cover's wordmark, with the snake S) holds:
       - the snowfall near the logo: flakes at different depths (far ones small, slow and faint and they pass behind; near
         ones bigger and faster), drifting on the same gusting breeze as the cover's snow, each with its own flutter;
       - the pile: every top that can hold snow (the very shape the static cap was worked out for - xmas.js settle() and
         christmas_art.settle_snow - so the finished pile IS that cap) is a row of columns with a depth. A near flake that
         reaches the snow's surface lands and adds a little to the depth there (spread over its neighbours), and fine powder
         too small to see settles all the time - so the logo starts with a light dusting and is fully capped after ~15 s;
       - the angle of repose: where the pile would stand steeper than snow can, it slumps down onto the lower side; a top
         that is full sheds what lands on it - the extra slides along the snow to the edge and drops off as a little crumb
         (on a slope the cap thins out, so flakes landing there slide straight off);
       - soft settling: what is drawn eases towards the pile's real depth, so nothing ever pops;
       - the pointer (or a finger): it pushes the falling flakes aside, and brushing over a letter knocks a puff of snow off
         it (the crumbs fall away), and then the snow there slowly builds up again.
     Cheap: per logo one canvas for the pile (redrawn only while it changes) and one for the flakes; requestAnimationFrame
     only while a logo is on screen and the tab is visible; nothing on the page is measured per frame. With reduce motion
     (or SnakeList's calm mode) none of this runs - the finished cap is shown, still. */
  var SIM_HOSTS = ".sl-header .sl-titletext, .intro-title, .hero-mark";
  var SIMS = [], simRaf = 0, simLast = 0, PTR = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  var SIM_FILL_S = 15;   // the seconds a bare logo takes to be fully capped
  function simColor(el, fb) { try { var c = getComputedStyle(el).fill; return c && c !== "none" ? c : fb; } catch (e) { return fb; } }
  function simBuild(host) {
    var old = null; for (var i = 0; i < SIMS.length; i++) if (SIMS[i].host === host) { old = SIMS[i]; break; }
    if (still() || !host.isConnected || !host.offsetWidth) { if (old) simKill(old); return; }
    var capSvg = host.querySelector(":scope > .xm-snowcap"); if (!capSvg) return;
    var hr = host.getBoundingClientRect(), sc = hr.width / host.offsetWidth || 1;
    var ow = host.offsetWidth, oh = host.offsetHeight, PAD = 26, TOP = Math.round(Math.max(44, Math.min(120, oh * .95))), BOT = 18;
    var W = ow + PAD * 2, H = oh + TOP + BOT, dpr = Math.min(window.devicePixelRatio || 1, 2);
    // what can hold snow: the cap's own shapes (the letters' snow, and the snow on the snake S), drawn once
    var layers = [], lp = capSvg.querySelectorAll("path");
    [["s", "#ebf1f6", 1], ["h", "#fdfdfb", 1], ["g", "#c4d2dd", .4], ["k", "#ffffff", 1]].forEach(function (L, ix) {
      var p = lp[ix]; if (!p || !p.getAttribute("d")) return;
      var op = 1; try { op = +getComputedStyle(p).opacity; } catch (e) {}
      layers.push({ d: p.getAttribute("d"), m: null, fill: simColor(p, L[1]), op: isFinite(op) ? op : L[2], body: ix === 0 });
    });
    var sSvg = host.querySelector("svg.snake-s"), ss = D.querySelector("#mark-snake .xm-ssnow");
    if (sSvg && ss && sSvg.getScreenCTM) {
      var M = sSvg.getScreenCTM(), g = D.getElementById("mark-snake");
      if (M && g) {
        var gt = g.transform && g.transform.baseVal && g.transform.baseVal.consolidate(); if (gt) M = M.multiply(gt.matrix);
        // screen -> the host's own (unscaled) coordinates
        var Lm = new DOMMatrix().scale(1 / sc, 1 / sc).translate(-hr.left, -hr.top).multiply(M);
        [].forEach.call(ss.querySelectorAll("path"), function (p, ix) {
          layers.push({ d: p.getAttribute("d"), m: Lm, fill: p.getAttribute("fill") || "#fff", op: +(p.getAttribute("opacity") || 1), body: ix === 0 });
        });
      }
    }
    if (!layers.some(function (l) { return l.body; })) { if (old) simKill(old); return; }
    function put(g2, l, k) { // a layer onto a canvas whose own units are the host's, k pixels per unit
      var m = l.m || new DOMMatrix();
      m = new DOMMatrix().scale(k, k).translate(PAD, TOP).multiply(m);
      g2.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    }
    // 1. the cells: each column's unbroken stretch(es) of cap - its top, its bottom (where it lies) and so its depth
    var VS = 4, rc = D.createElement("canvas"); rc.width = W; rc.height = H * VS;
    var rg = rc.getContext("2d", { willReadFrequently: true });
    layers.forEach(function (l) {
      if (!l.body) return; var m = (l.m || new DOMMatrix());
      m = new DOMMatrix().scale(1, VS).translate(PAD, TOP).multiply(m);
      rg.setTransform(m.a, m.b, m.c, m.d, m.e, m.f); rg.fillStyle = "#000"; rg.fill(new Path2D(l.d));
    });
    var px = rg.getImageData(0, 0, W, H * VS).data, cells = [], byCol = [];
    rc.width = rc.height = 0;   // (P0 memory: its pixels are read; let the canvas go now)
    for (var x = 0; x < W; x++) {
      var list = [], inRun = false, top = 0;
      for (var y = 0; y <= H * VS; y++) {
        var on = y < H * VS && px[(y * W + x) * 4 + 3] > 96;
        if (on && !inRun) { inRun = true; top = y; }
        else if (!on && inRun) { inRun = false; var t = top / VS, b = y / VS; if (b - t >= .5) { var c = { x: x, top: t, bot: b, cap: b - t, h: 0, hd: 0, L: -1, R: -1 }; c.i = cells.length; cells.push(c); list.push(c.i); } }
      }
      byCol.push(list);
    }
    if (!cells.length) { if (old) simKill(old); return; }
    // the neighbours: the stretch next door that lies at about the same height (none: an edge - snow falls off there)
    function link(a, colB, side) {
      var best = -1, bd = 1e9;
      (byCol[colB] || []).forEach(function (j) { var c = cells[j], d = Math.abs(c.bot - a.bot) + Math.abs(c.top - a.top) * .3; if (c.bot >= a.top - 1 && c.top <= a.bot + 1 && d < bd) { bd = d; best = j; } });
      a[side] = best;
    }
    cells.forEach(function (c) { link(c, c.x - 1, "L"); link(c, c.x + 1, "R"); });
    // 2. the finished cap's look (its body, sunlit top, shadow, glints), from which the pile is drawn column by column
    var art = D.createElement("canvas"); art.width = Math.ceil(W * dpr); art.height = Math.ceil(H * dpr);
    var ag = art.getContext("2d");
    layers.forEach(function (l) {
      put(ag, l, dpr); ag.globalAlpha = l.op; ag.fillStyle = l.fill;
      if (l.body) { ag.shadowColor = "rgba(16,44,30,.38)"; ag.shadowOffsetY = .8 * dpr * sc; ag.shadowBlur = 1.2 * dpr; }
      ag.fill(new Path2D(l.d)); ag.shadowColor = "transparent"; ag.shadowBlur = 0; ag.shadowOffsetY = 0;
    });
    ag.globalAlpha = 1;
    var S = old || { host: host, flakes: [], crumbs: [], sliders: [], on: true, t: 0, fill0: 0, spawnAcc: 0 };
    // (a new logo starts with a light dusting - unless another logo already has snow: the cover's logo is a copy of the
    // opening's, made as the opening hands over to it, and it must not lose the snow that has built up meanwhile - 4 Dec 2026,
    // the hand-over looked like the page reloading when the snow on the letters vanished and started again)
    var keep = old ? simFill(old) : SIMS.reduce(function (a, o) { return o.cells ? Math.max(a, simFill(o)) : a; }, Math.max(.05, simGone));
    if (S.art && S.art !== art) S.art.width = S.art.height = 0;
    S.W = W; S.H = H; S.PAD = PAD; S.TOP = TOP; S.dpr = dpr; S.sc = sc; S.cells = cells; S.byCol = byCol; S.art = art; S.dirty = true; S.sf = null;
    S.V = cells.reduce(function (a, c) { return a + c.cap; }, 0);
    cells.forEach(function (c) { c.h = c.hd = c.cap * keep; });
    if (!old) {
      // (a copy of another logo can carry that logo's snowfall canvases, copied blank: only its own are kept)
      [].forEach.call(host.querySelectorAll(":scope > .xm-sim"), function (w) { w.remove(); });
      host.classList.add("xm-simon");
      var wrap = D.createElement("div"); wrap.className = "xm-sim"; wrap.setAttribute("aria-hidden", "true");
      S.pc = D.createElement("canvas"); S.pc.className = "xm-sim-pile"; S.fc = D.createElement("canvas"); S.fc.className = "xm-sim-fl";
      wrap.appendChild(S.pc); wrap.appendChild(S.fc); host.appendChild(wrap); S.wrap = wrap;
      if ("IntersectionObserver" in window) (S.io = new IntersectionObserver(function (es) { S.on = es[es.length - 1].isIntersecting; simKick(); }, { rootMargin: "40px" })).observe(host);
      SIMS.push(S);
    }
    S.wrap.style.cssText = "left:" + (-PAD) + "px;top:" + (-TOP) + "px;width:" + W + "px;height:" + H + "px";
    [S.pc, S.fc].forEach(function (c) { c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr); });
    S.pg = S.pc.getContext("2d"); S.fg = S.fc.getContext("2d");
    S.flakes = S.flakes.filter(function (f) { return f.x < W && f.y < H; });
    simKick();
  }
  function simKill(S) {
    var i = SIMS.indexOf(S); if (i >= 0) SIMS.splice(i, 1);
    if (S.wrap) S.wrap.remove(); S.host.classList.remove("xm-simon");
    // (P0 memory, 27 Dec 2026: its canvases are emptied and its watcher stopped, so nothing of it stays behind)
    if (S.io) { S.io.disconnect(); S.io = null; }
    [S.pc, S.fc, S.art].forEach(function (c) { if (c) c.width = c.height = 0; }); S.pc = S.fc = S.art = S.pg = S.fg = null;
  }
  // (P0 memory, 27 Dec 2026: a logo that has left the page - the header is drawn again when the map or another view opens and
  // closes - used to keep its snowfall for ever: four canvases of 1-2 MB each and its watcher, every time. Now it is let go; how
  // much snow it had is remembered, so the logo drawn in its place does not start bare)
  var simGone = 0;
  function simPrune() {
    SIMS.slice().forEach(function (S) { if (!S.host.isConnected) { if (S.cells) simGone = Math.max(simGone, simFill(S)); simKill(S); } });
  }
  function simFill(S) { var a = 0; S.cells.forEach(function (c) { a += Math.min(c.h, c.cap); }); return S.V ? a / S.V : 0; }
  // snow arriving at cell c: it lies there (spread a little to the sides); what it cannot hold goes on down the pile
  function simAdd(S, c, v, spread) {
    var C = S.cells, w = spread ? [1, .55, .2] : [1], tot = 0, k, j, parts = [];
    parts.push([c, w[0]]); tot += w[0];
    for (k = 1; k < w.length; k++) {
      j = c; for (var s = 0; s < k && j && j.L >= 0; s++) j = C[j.L]; if (j && j !== c && s === k) { parts.push([j, w[k]]); tot += w[k]; }
      j = c; for (s = 0; s < k && j && j.R >= 0; s++) j = C[j.R]; if (j && j !== c && s === k) { parts.push([j, w[k]]); tot += w[k]; }
    }
    parts.forEach(function (p) { p[0].h += v * p[1] / tot; });
  }
  // the pile, one step: too steep - it slumps to the lower side; too full - the extra slides off towards an edge
  function simRelax(S) {
    var C = S.cells, K = 1.35;
    for (var it = 0; it < 2; it++) for (var i = 0; i < C.length; i++) {
      var a = C[i];
      if (a.h > a.cap + .02) {
        var ex = a.h - a.cap; a.h = a.cap;
        var nl = a.L >= 0 ? C[a.L] : null, nr = a.R >= 0 ? C[a.R] : null;
        var sl = nl ? nl.bot - nl.h : -1e9, sr = nr ? nr.bot - nr.h : -1e9;   // the lower surface (bigger y) is downhill
        var to = (nl && nl.h < nl.cap - .02 && (!nr || nr.h >= nr.cap - .02 || sl >= sr)) ? nl : (nr && nr.h < nr.cap - .02) ? nr : null;
        if (to) { to.h += ex; continue; }
        // all full round here: it slides along the snow to the nearer edge and falls off there
        S.sliders.push({ c: a, dir: (!nl ? -1 : !nr ? 1 : (simEdgeDist(S, a, -1) < simEdgeDist(S, a, 1) ? -1 : 1)), x: a.x, v: 14 + Math.random() * 18, m: ex });
        continue;
      }
      if (a.R >= 0 && a.h > .05) {
        var b = C[a.R], d = (b.bot - b.h) - (a.bot - a.h);
        if (d > K && b.h < b.cap) { var m = Math.min(a.h, (d - K) / 2, b.cap - b.h); a.h -= m; b.h += m; S.dirty = true; }
      }
      if (a.L >= 0 && a.h > .05) {
        var b2 = C[a.L], d2 = (b2.bot - b2.h) - (a.bot - a.h);
        if (d2 > K && b2.h < b2.cap) { var m2 = Math.min(a.h, (d2 - K) / 2, b2.cap - b2.h); a.h -= m2; b2.h += m2; S.dirty = true; }
      }
    }
  }
  function simEdgeDist(S, c, dir) { var n = 0; while (c && n < 400) { var j = dir < 0 ? c.L : c.R; if (j < 0) return n; c = S.cells[j]; n++; } return n; }
  function simStep(S, dt, t, rdt) {
    var W = S.W, H = S.H, C = S.cells, wind = breeze(t), i, f;
    // fine powder, too small to see, settles everywhere all the time (most of the cap's growth; it also mends a brushed spot)
    var fine = (rdt || dt) / SIM_FILL_S * .85;   // (real time, so a slow device still caps in ~15 s)
    for (i = 0; i < C.length; i++) { var c = C[i]; if (c.h < c.cap) c.h = Math.min(c.cap, c.h + c.cap * fine); }
    // new flakes at the top of the snowfall
    // once the cap is whole and nobody has touched it for a while, the snowfall thins to a light flurry (less work for the page)
    if (!S.fullChk || t - S.fullChk > .5) { S.fullChk = t; S.full = simFill(S) > .99; }
    var calm = S.full && performance.now() - (S.actAt || 0) > 8000;
    S.spawnAcc += dt * Math.max(10, W * .09) * (calm ? .3 : 1);
    while (S.spawnAcc >= 1) {
      S.spawnAcc -= 1;
      var z = Math.pow(Math.random(), .9), near = z > .42;
      S.flakes.push({ x: Math.random() * (W + 60) - 30, y: -6 - Math.random() * 10, z: z, near: near,
        si: Math.min(FSTEP.length - 1, Math.floor((near ? 2.5 : 0) + z * 5 + Math.random() * 1.4)),
        v: 10 + z * 34 + Math.random() * 8, a: .35 + z * .55, ph: Math.random() * 6.28, sw: .7 + Math.random() * 1.3, amp: 1 + z * 4,
        wd: .35 + z * .8, vx: 0, vy: 0, py: -20 });
    }
    // the flakes: falling, drifting, fluttering, pushed aside by the pointer; a near one that reaches the snow lands on it
    var P = PTR, pon = performance.now() - P.t < 1200, ploc = pon ? simLocal(S, P.x, P.y) : null;
    var keepF = [];
    for (i = 0; i < S.flakes.length; i++) {
      f = S.flakes[i];
      var ux = wind * f.wd, uy = f.v;
      if (ploc) {
        var dx = f.x - ploc.x, dy = f.y - ploc.y, d = Math.sqrt(dx * dx + dy * dy), R = 48;
        if (d < R && d > .01) { var k = (1 - d / R) * (1 - d / R); f.vx += dx / d * k * 1400 * dt; f.vy += dy / d * k * 700 * dt; }
      }
      var damp = Math.exp(-2.6 * dt); f.vx *= damp; f.vy *= damp;
      f.py = f.y; f.x += (ux + f.vx) * dt; f.y += (uy + f.vy) * dt;
      var fx = f.x + Math.sin(t * f.sw + f.ph) * f.amp;
      if (f.near && f.y > 0) {
        var col = S.byCol[Math.round(fx)], landed = false;
        if (col) for (var j = 0; j < col.length; j++) {
          var cc = C[col[j]], surf = cc.bot - cc.h;
          if (f.py <= surf + .5 && f.y >= surf - .5) { landed = true; simAdd(S, cc, (.25 + f.z * .6) * (1 + cc.cap * .12), true); break; }
        }
        if (landed) continue;
      }
      if (f.y > H + 8 || f.x < -40 || f.x > W + 40) continue;
      keepF.push(f);
    }
    S.flakes = keepF;
    simRelax(S);
    // what slides off: along the snow to the edge, then a crumb that drops
    var keepS = [];
    for (i = 0; i < S.sliders.length; i++) {
      var s = S.sliders[i]; s.x += s.dir * s.v * dt;
      while (s.c && Math.abs(s.x - s.c.x) >= 1) {
        var nj = s.dir < 0 ? s.c.L : s.c.R;
        if (nj < 0 || !C[nj]) { S.crumbs.push({ x: s.c.x + s.dir * .8, y: s.c.bot - s.c.h - .6, vx: s.dir * s.v * 1.2, vy: 4, r: Math.min(1.6, .55 + s.m * .5), a: .95 }); s.c = null; break; }
        var nc = C[nj]; if (nc.h < nc.cap - .05) { nc.h += s.m; S.dirty = true; s.c = null; break; }
        s.c = nc;
      }
      if (s.c) { s.y = s.c.bot - s.c.h - .6; keepS.push(s); } // (layout-p28: a resize rebuilds the snow columns; a slider whose next column is gone drops off as a crumb instead of throwing)
    }
    S.sliders = keepS.slice(-60);
    // crumbs: falling with gravity, fading as they go
    var keepC = [];
    for (i = 0; i < S.crumbs.length; i++) {
      var q = S.crumbs[i]; q.vy += 520 * dt; q.vx *= Math.exp(-1.2 * dt); q.x += q.vx * dt; q.y += q.vy * dt; q.a -= dt * .5;
      if (q.y < H + 6 && q.a > 0) keepC.push(q);
    }
    S.crumbs = keepC.slice(-160);
    // soft settling: the drawn depth eases towards the real one
    var e = 1 - Math.exp(-dt * 5), mv = false;
    for (i = 0; i < C.length; i++) { var c2 = C[i], tg = Math.min(c2.h, c2.cap); if (Math.abs(tg - c2.hd) > .01) { c2.hd += (tg - c2.hd) * e; mv = true; } }
    if (mv) S.dirty = true;
  }
  // a page point -> this logo's canvas units
  function simLocal(S, cx, cy) {
    if (!S.rect || performance.now() - S.rectAt > 120) { S.rect = S.host.getBoundingClientRect(); S.rectAt = performance.now(); }
    return { x: (cx - S.rect.left) / S.sc + S.PAD, y: (cy - S.rect.top) / S.sc + S.TOP };
  }
  // the pointer brushing over a letter knocks a puff of its snow off
  function simBrush(S, x0, y0, x1, y1, sp) {
    var C = S.cells, n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 2)), hit = 0;
    for (var s = 0; s <= n; s++) {
      var x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n;
      for (var cx = Math.round(x - 7); cx <= Math.round(x + 7); cx++) {
        var col = S.byCol[cx]; if (!col) continue;
        for (var j = 0; j < col.length; j++) {
          var c = C[col[j]]; if (c.h < .3 || c.brushT > performance.now() - 250) continue;
          var surf = c.bot - c.h; if (y < surf - 12 || y > c.bot + 8) continue;
          var w = Math.exp(-Math.pow((cx - x) / 4.2, 2)), m = c.h * Math.min(.9, .45 + sp / 1200) * w; if (m < .15) continue;
          c.h -= m; c.brushT = performance.now(); hit += m; S.dirty = true; S.actAt = c.brushT; S.full = false;
          var nc = Math.min(4, Math.ceil(m / .9));
          for (var k = 0; k < nc; k++) S.crumbs.push({ x: cx + Math.random() - .5, y: surf + Math.random() * m, vx: PTR.vx / S.sc * .22 + (Math.random() - .5) * 40, vy: -30 - Math.random() * 50, r: .6 + Math.random() * 1.1, a: 1 });
        }
      }
    }
    return hit;
  }
  function simDraw(S) {
    var dpr = S.dpr, C = S.cells;
    var nowD = performance.now();
    if (S.dirty && !(nowD - (S.pileAt || 0) < 50)) {
      S.dirty = false; S.pileAt = nowD;
      var g = S.pg; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S.pc.width, S.pc.height);
      // the pile (4 Dec 2026, Eduardo: "the snow looks like lines"): it used to be drawn as 1-pixel columns of the finished
      // cap, each one shifted to its own depth - which showed as thin vertical stripes and comb-like edges. Now the snow
      // lying there is ONE smooth shape - a soft surface line over all the columns (each column's depth smoothed with its
      // neighbours', joined by curves), rounded off at the ends - filled in one go (so no seams between columns) and
      // the finished cap's look (its body, sunlit top, shadow) shown through it. Full snow = exactly the finished cap.
      var sf = S.sf || (S.sf = new Float32Array(C.length)), i, c;
      for (i = 0; i < C.length; i++) {
        c = C[i]; var fr = c.cap ? c.hd / c.cap : 0, wsum = 1, nb, side, step;
        for (side = 0; side < 2; side++) { nb = c; for (step = 1; step <= 3; step++) { var nj2 = side ? nb.R : nb.L; if (nj2 < 0) break; nb = C[nj2]; var wt = step === 1 ? .6 : step === 2 ? .3 : .12; fr += (nb.cap ? nb.hd / nb.cap : 0) * wt; wsum += wt; } }
        fr = Math.min(1, fr / wsum);
        // the surface's height above where the snow lies (a full cap reaches its soft rim, 1.5 above its top)
        sf[i] = fr < .02 ? 0 : fr * c.cap + 1.5 * Math.min(1, fr * 2.5);
      }
      // (P0 memory, 27 Dec 2026: drawn straight on the canvas's own path instead of two new Path2D objects up to 20 times a second
      // per pile - garbage holding native memory the JS engine doesn't count)
      var any = false;
      var pileOK = function (i) { var c = C[i]; return !(sf[i] <= 0 && (c.L < 0 || sf[c.L] <= 0) && (c.R < 0 || sf[c.R] <= 0)); };
      var pileQuad = function (i, topLine) {
        // a cell is a quad from its left edge to its right one; each edge's surface is the mean of the two cells meeting there
        // (one path, filled once: neighbouring quads share their edges exactly, so nothing shows between them)
        var c = C[i];
        var hl = c.L >= 0 ? (sf[i] + sf[c.L]) / 2 : 0, hr = c.R >= 0 ? (sf[i] + sf[c.R]) / 2 : 0, hm = sf[i];
        var bl = c.L >= 0 ? (c.bot + C[c.L].bot) / 2 : c.bot, br = c.R >= 0 ? (c.bot + C[c.R].bot) / 2 : c.bot;
        var ext = 1 + Math.min(2.2, hm * 1.2);   // (the cap's soft shadow under it, only where there is snow)
        var x0 = c.x, x1 = c.x + 1;
        if (c.L < 0) { x0 -= Math.min(1.6, hm * .6); }   // a rounded end: it tapers past the last column
        if (c.R < 0) { x1 += Math.min(1.6, hm * .6); }
        if (!topLine) { g.moveTo(x0, bl - hl); g.quadraticCurveTo(c.x + .5, 2 * (c.bot - hm) - (bl - hl + br - hr) / 2, x1, br - hr);
          g.lineTo(x1, br + ext); g.lineTo(x0, bl + ext); g.closePath(); }
        else if (hm > .3) { g.moveTo(x0, bl - hl + .7); g.quadraticCurveTo(c.x + .5, 2 * (c.bot - hm) - (bl - hl + br - hr) / 2 + .7, x1, br - hr + .7); }
      };
      for (i = 0; i < C.length && !any; i++) if (pileOK(i)) any = true;
      if (any) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#000"; g.beginPath();
        for (i = 0; i < C.length; i++) if (pileOK(i)) pileQuad(i, false);
        g.fill();
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-in"; g.drawImage(S.art, 0, 0);
        // the snow's surface catches the light (a soft bright top, as on the finished cap), only on the snow itself
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = "source-atop";
        g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,253,.92)";
        g.beginPath(); for (i = 0; i < C.length; i++) if (pileOK(i)) pileQuad(i, true);
        g.stroke(); g.beginPath();
        g.globalCompositeOperation = "source-over";
      }
    }
    var f = S.fg, sp = flakeSprites(), t = performance.now() / 1000;
    f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, S.fc.width, S.fc.height); f.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var k = 0; k < S.flakes.length; k++) {
      var q = S.flakes[k], im = sp.sharp[q.si], x = q.x + Math.sin(t * q.sw + q.ph) * q.amp;
      // flakes come out of the air softly at the top of the snowfall and go softly at its foot
      var fade = Math.min(1, (q.y + 8) / 34) * Math.min(1, (S.H - q.y) / 22);
      if (fade <= 0) continue; f.globalAlpha = q.a * fade; f.drawImage(im.c, x - im.s, q.y - im.s);
    }
    f.globalAlpha = 1; f.fillStyle = "#fff";
    S.sliders.forEach(function (s) { f.globalAlpha = .9; f.beginPath(); f.arc(s.x, s.y, .9, 0, 6.283); f.fill(); });
    S.crumbs.forEach(function (q) { f.globalAlpha = Math.max(0, Math.min(1, q.a)); f.beginPath(); f.arc(q.x, q.y, q.r, 0, 6.283); f.fill(); });
    f.globalAlpha = 1;
  }
  var simOdd = false;
  function simFrame(now) {
    simRaf = 0;
    if (FXL.on && simLast && (simOdd = !simOdd)) { simRaf = requestAnimationFrame(simFrame); return; }   // (lighter effects: every other frame)
    var rdt = simLast ? Math.min(.25, (now - simLast) / 1000) : 0, dt = Math.min(.05, rdt); simLast = now;
    if (D.hidden || still() || D.documentElement.classList.contains("sl3d-lock")) { simLast = 0; return; }
    if (busy()) { simLast = 0; simRaf = requestAnimationFrame(simFrame); return; }
    var any = false;
    simTwin();
    for (var i = 0; i < SIMS.length; i++) {
      var S = SIMS[i];
      if (!S.on || !S.host.isConnected) continue;   // (hidden or off screen: its IntersectionObserver says so - nothing is measured per frame)
      any = true; if (dt) simStep(S, dt, now / 1000, rdt); simDraw(S);
    }
    if (any) simRaf = requestAnimationFrame(simFrame); else { simLast = 0; simPrune(); }
  }
  // D19-OPENING: the photo screen's logo is the opening's logo's twin (same letters, same size): while the opening is on screen the
  // snow lying on the photo's logo is kept exactly the same as on the opening's, so when the opening's logo fades away over it at
  // the end nothing changes - the snow on the letters used to jump to another shape there (and look as if it started again)
  function simTwin() {
    var a = null, b = null;
    for (var i = 0; i < SIMS.length; i++) { var h = SIMS[i].host; if (!h.closest) continue; if (h.closest("#intro")) a = SIMS[i]; else if (h.closest("#sl-hero")) b = SIMS[i]; }
    if (!a || !b || !a.on || !a.cells || !b.cells || a.cells.length !== b.cells.length || D.getElementById("intro").classList.contains("intro-gone")) return;
    for (var k = 0; k < a.cells.length; k++) { b.cells[k].h = a.cells[k].h; b.cells[k].hd = a.cells[k].hd; }
    b.dirty = true;
  }
  function simKick() {
    if (still()) { SIMS.slice().forEach(simKill); return; }
    if (!simRaf && !D.hidden && SIMS.length) { simLast = 0; simRaf = requestAnimationFrame(simFrame); }
  }
  function simAll() { simPrune(); [].forEach.call(D.querySelectorAll(SIM_HOSTS), function (h) { if (h.querySelector(":scope > .xm-snowcap")) simBuild(h); }); }
  D.addEventListener("visibilitychange", simKick);
  if (RM.addEventListener) RM.addEventListener("change", function () { if (still()) simKick(); else simAll(); });
  window.addEventListener("pointermove", function (e) {
    if (!SIMS.length) return;
    var now = performance.now(), dtp = Math.max(8, now - (PTR.t || now - 16)) / 1000;
    var ox = PTR.x, oy = PTR.y, fresh = now - PTR.t > 300;
    PTR.vx = fresh ? 0 : (e.clientX - ox) / dtp; PTR.vy = fresh ? 0 : (e.clientY - oy) / dtp; PTR.x = e.clientX; PTR.y = e.clientY; PTR.t = now;
    if (fresh) return;
    var sp = Math.sqrt(PTR.vx * PTR.vx + PTR.vy * PTR.vy); if (sp < 60) return;
    for (var i = 0; i < SIMS.length; i++) {
      var S = SIMS[i]; if (!S.on) continue;
      var a = simLocal(S, ox, oy), b = simLocal(S, e.clientX, e.clientY);
      if (Math.max(a.y, b.y) < 0 || Math.min(a.y, b.y) > S.H || Math.max(a.x, b.x) < 0 || Math.min(a.x, b.x) > S.W) continue;
      simBrush(S, a.x, a.y, b.x, b.y, sp);
    }
  }, { passive: true });
  XM.snowSim = { list: function () { return SIMS.map(function (S) { return { host: S.host.className, fill: simFill(S), flakes: S.flakes.length, crumbs: S.crumbs.length, cells: S.cells.length, on: S.on }; }); },
    stop: function () { SIMS.slice().forEach(simKill); }, fillTo: function (i, f) { var S = SIMS[i]; if (S) { S.cells.forEach(function (c) { c.h = c.hd = c.cap * f; }); S.dirty = true; S.pileAt = 0; } }, brush: function (i, x0, y0, x1, y1) { var S = SIMS[i]; return S ? simBrush(S, x0, y0, x1, y1, 900) : 0; }, rebuild: simAll,
    cells: function (i) { var S = SIMS[i]; return S ? S.cells.map(function (c) { return [c.x - S.PAD, +(c.top - S.TOP).toFixed(1), +(c.bot - S.TOP).toFixed(1), +c.h.toFixed(2)]; }) : []; } };
  function logo() {
    XM.hat(); stockings(); snowAll();
    // the cover's wordmark is (re)written as a copy of another logo: dress its tick the moment it arrives
    var hh = D.getElementById("sl-hero");
    if (hh && "MutationObserver" in window) new MutationObserver(function () { stockings(); }).observe(hh, { childList: true, subtree: true });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(snowAll);
    // (only a real change of a logo's size lays the snow again - the observer's sizes cost nothing to read)
    if ("ResizeObserver" in window) { var ro = new ResizeObserver(function (es) { var ch = false; es.forEach(function (e) { var r = e.contentRect, k = Math.round(r.width) + "x" + Math.round(r.height); if (e.target.__xmSz !== k) { e.target.__xmSz = k; ch = true; } }); if (ch) snowAll(); }); [].forEach.call(D.querySelectorAll(SNOW_HOSTS), function (h) { ro.observe(h); }); }
    window.addEventListener("resize", snowAll);
    D.addEventListener("sl-intro-done", function () { stockings(); snowAll(); setTimeout(snowAll, 1400); setTimeout(snowAll, 3200); });
    [800, 2500, 5000].forEach(function (t) { setTimeout(function () { stockings(); snowAll(); }, t); });
  }

  /* ================= the Christmas icon: browser tab, home screen and the page headers' square icon ================= */
  function icons() {
    var head = D.head; if (!head) return;
    if (!D.querySelector("link[data-xm-icon]")) {
      [].slice.call(D.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')).forEach(function (l) { l.remove(); });
      // (v6.98) the SVG first (it has its own small drawing for tabs), then PNGs by size for browsers without SVG icons
      [["icon", "xmas-icon.svg", "image/svg+xml"], ["icon", "xmas-icon-16.png", "image/png", "16x16"], ["icon", "xmas-icon-32.png", "image/png", "32x32"],
       ["icon", "xmas-icon-48.png", "image/png", "48x48"], ["apple-touch-icon", "xmas-icon-180.png"]].forEach(function (a) {
        var l = D.createElement("link"); l.rel = a[0]; l.href = asset(a[1]); if (a[2]) l.type = a[2]; if (a[3]) l.setAttribute("sizes", a[3]); l.setAttribute("data-xm-icon", ""); head.appendChild(l);
      });
    }
    [].slice.call(D.querySelectorAll(".sl-brand img, .site-logo img, .ins-card > img")).forEach(function (im) {
      // the square app icon becomes the Christmas icon; the pages' wordmark logo becomes the Christmas wordmark
      if (im.dataset.xm) return; var src = im.getAttribute("src") || "", lg = /logo-(light|dark)\.svg/.exec(src);
      if (lg) { im.dataset.xm = "1"; im.src = asset("xmas-logo-" + lg[1] + ".svg"); return; }   // the pages' wordmark logo, dressed the same way
      if (/logo/i.test(src)) return;
      im.dataset.xm = "1"; im.src = asset("xmas-icon.svg");
    });
    wordmarks();
  }
  /* (8 Dec 2026, Eduardo: "make the snakelist logo of the snow and christmas theme be the logo for everywhere of snakelist
     so pages, everything") every page's header logo - the little square icon + the word "SnakeList" (About, Install,
     Privacy, Terms, the species / country / family pages, All about snakes) - becomes the app's snowy Christmas wordmark
     (christmas/xmas-logo-light.svg / -dark.svg: the snake S in its Santa hat, the snow on the letters, the stocking).
     The light or the dark one is picked from the colour really behind the logo (a page in night mode, or not), and again
     when the device changes between day and night. The link, its address and its words for screen readers stay. */
  function bgDark(el) {
    // the app says which it is (Settings > Appearance): that decides; elsewhere the colour behind the logo does
    var th = D.documentElement.getAttribute("data-sl-theme") || D.documentElement.getAttribute("data-theme"); if (th === "dark" || th === "light") return th === "dark";   // (D24: the website pages' data-theme too)
    if (XM.kind === "xm-app") return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);   // (its page colour is a picture over a dark base)
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(getComputedStyle(e).backgroundColor || "");
      if (m && (m[4] == null || +m[4] > .5)) return (.2126 * m[1] + .7152 * m[2] + .0722 * m[3]) / 255 < .45;
    }
    return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function wmPick(a) { var im = a.querySelector("img.xm-wm"); if (!im) return; var want = asset(bgDark(a) ? "xmas-logo-dark.svg" : "xmas-logo-light.svg"); if (im.getAttribute("src") !== want) im.src = want; }
  var wmWatch = false;
  // (a footer comes at the very end of the page: looked at again once the page has been read in)
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { try { wordmarks(); } catch (e) {} });
  window.addEventListener("load", function () { try { wordmarks(); } catch (e) {} });
  function wordmarks() {
    // (the app's own big title is dressed with snow, a hat and a stocking already: there only its footer's "SnakeList")
    var app = XM.kind === "xm-app";
    // (and the footers' "SnakeList · made by ..." - Eduardo: "this logo of snakelist isn't the current one")
    [].slice.call(D.querySelectorAll(app ? "#sl-foot > a:first-child" : ".site-logo, .sl-brand, .as-brand, .sl-flogo, .as-flogo, .site-foot a.brand")).forEach(function (a) {
      // (D24-LOGO, 24 Dec 2026) a header that already shows the real wordmark (img.sl-wm: the light and the dark drawing, the page's
      // theme showing one of them) gets the Christmas drawing of the same kind - its own CSS keeps the right one for the theme
      var own = a.querySelectorAll("img.sl-wm");
      if (own.length) { [].forEach.call(own, function (im) { var lg = /logo-(light|dark)\.svg/.exec(im.getAttribute("src") || ""); if (lg && !im.dataset.xm) { im.dataset.xm = "1"; im.src = asset("xmas-logo-" + lg[1] + ".svg"); } }); return; }
      if (app || /flogo|brand/.test(a.className) && !/sl-brand|as-brand/.test(a.className)) a.classList.add("xm-wm-sm");
      if (a.querySelector("img.xm-wm")) return wmPick(a);
      [].slice.call(a.childNodes).forEach(function (n) {
        if (n.nodeType === 1) n.classList.add("xm-wm-was");
        else if (n.nodeType === 3 && n.nodeValue.trim()) { var w = D.createElement("span"); w.className = "xm-wm-was"; a.insertBefore(w, n); w.appendChild(n); }
      });
      var im = D.createElement("img"); im.className = "xm-wm"; im.dataset.xm = "1"; im.alt = "SnakeList"; im.width = 553; im.height = 136; im.decoding = "async";
      a.insertBefore(im, a.firstChild); a.classList.add("xm-wm-on"); wmPick(a);
    });
    if (!wmWatch && window.matchMedia) {
      wmWatch = true; var mq = matchMedia("(prefers-color-scheme: dark)"), re = function () { setTimeout(function () { [].forEach.call(D.querySelectorAll(".xm-wm-on"), wmPick); }, 60); };
      if (mq.addEventListener) mq.addEventListener("change", re); else if (mq.addListener) mq.addListener(re);
    }
  }

  /* ================= a Santa hat on the cover photo's snake =================
     Where the hat goes is data, per photo (XM_ART.photoHats, from tools/christmas/photo-hats.json): the brim's middle
     (x, y as parts of the photo's width and height), its width (part of the photo's width), its turn in degrees and
     whether it is flipped (snake looking left). A photo with no entry gets no hat (never a hat floating in the air).
     The photo is found by its file name (rough-green-hq-2560.webp -> "rough-green-hq") or a data-photo-id on it. */
  function photoId(im) {
    var id = im.getAttribute("data-photo-id") || (im.closest("[data-photo-id]") || {}).getAttribute && im.closest("[data-photo-id]") && im.closest("[data-photo-id]").getAttribute("data-photo-id");
    if (id) return id;
    var u = im.currentSrc || im.src || ""; u = u.split(/[?#]/)[0].split("/").pop();
    return u.replace(/\.(webp|jpe?g|png|avif)$/i, "").replace(/-\d+w?$/, "");
  }
  // the photo's own load, caught however early it comes (load does not bubble: listened for on the way down)
  D.addEventListener("load", function (e) { var t = e.target; if (t && t.tagName === "IMG" && t.closest && t.closest("#sl-hero .hero-media")) phLater(); }, true);
  // (4 Dec 2026) placed when the browser has laid the page out anyway: the photo's ResizeObserver is asked to report again, and
  // the hat is placed in its report - measuring at once (on the photo's load, while the opening plays and the page is still
  // being read in) made the browser lay out the whole page there and then
  var phRO = null;
  function phLater() { var im = phIm; if (phRO && im) { phRO.unobserve(im); phRO.observe(im); } else placePhotoHat(); }
  /* (6 Dec 2026, Eduardo: "COMPLETELY REDESIGN THE SANTA HATS ... NO MORE RED PLASTIC BLOBS") each photo's hat is now a real
     3D hat - velvet crown, fur brim and pompom - rendered for that one photo (turned to its head, lit and tinted like it:
     tools/render_hats.mjs) into christmas/hats/<key>.webp. XM_ART.hatImgs says, per photo, the image's width as a multiple
     of the brim's width (iw), its height / width (ar) and where the middle of the brim's underside is in it (ax, ay); the
     photo's entry says where that point touches the head (x, y) and how wide the brim is (w). */
  function hatImg(L, key) {
    var M = (ART.hatImgs || {})[key]; if (!M) return null;
    if (L.__hid !== key) { L.__hid = key; L.innerHTML = '<img alt="" decoding="async" draggable="false" src="' + (M.d || XM.asset("hats/" + M.f)) + '">'; }
    return M;
  }
  function putHat(im2, M, P, cw, ch, ox, oy) {
    // (6 Dec 2026, Eduardo: "the hat is too small") every photo's hat 1.4 times as big as it was placed - except where the
    // photo says otherwise (k: a snake looking straight at you keeps a smaller hat on its crown, above its eyes)
    // (9 Dec 2026, v6.99: the redrawn hat is a taller, slimmer fabric cone, so 1.1x now gives the same brim on the head
    // without the hat swallowing it - Eduardo: "red plastic lumps")
    var w = P.w * (P.k || 1.1) * cw * M.iw, h = w * M.ar;
    im2.style.width = w + "px"; im2.style.height = h + "px";
    im2.style.left = (ox + P.x * cw - M.ax * w) + "px"; im2.style.top = (oy + P.y * ch - M.ay * h) + "px";
  }
  function placePhotoHat() {
    var hero = D.getElementById("sl-hero"); if (!hero || !ART.hatImgs) return;
    var im = hero.querySelector(".hero-media img:not(.hero-fill)"); if (!im) return;
    var L = hero.querySelector(".xm-phat");
    var pid = photoId(im), P = (ART.photoHats || {})[pid];
    if (!P || !(ART.hatImgs || {})[pid] || !im.naturalWidth) { if (L) L.hidden = true; return; }
    if (!L) { L = D.createElement("div"); L.className = "xm-phat"; L.setAttribute("aria-hidden", "true"); im.parentNode.insertBefore(L, im.nextSibling); }
    var M = hatImg(L, pid);
    L.hidden = false;
    var bw = im.offsetWidth, bh = im.offsetHeight, nw = im.naturalWidth, nh = im.naturalHeight, cs = getComputedStyle(im);
    var k = cs.objectFit === "cover" ? Math.max(bw / nw, bh / nh) : Math.min(bw / nw, bh / nh), cw = nw * k, ch = nh * k;
    var pos = cs.objectPosition.split(" "), px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1] || "50%") / 100;
    if (isNaN(px)) px = .5; if (isNaN(py)) py = .5;
    var ox = (bw - cw) * px, oy = (bh - ch) * py;
    L.style.left = im.offsetLeft + "px"; L.style.top = im.offsetTop + "px"; L.style.width = bw + "px"; L.style.height = bh + "px";
    putHat(L.firstChild, M, P, cw, ch, ox, oy);
  }
  // wired the moment the photo is in the page (from dressCover, while the page is still loading), so the hat is
  // placed as soon as the photo has its size - before the opening dissolves into it, never popping in afterwards
  var phIm = null;
  /* the opening's photo wall: the same hat on each tile's snake. The tiles are background images (data/ui/<id>.jpg,
     background-size: cover, centred); their hats are photoHats entries keyed "ui/<id>" with the photo's own size
     (nw, nh), so each hat is placed the moment its tile exists - inside the tile, so it fades in WITH the photo
     from the first frame (it was missing before: the wall had no hats at all) */
  function wallHats() {
    var wall = D.querySelector("#intro .photo-wall"); if (!wall || !ART.hatImgs) return;
    [].forEach.call(wall.querySelectorAll(".ph"), function (ph) {
      var m = /data\/ui\/([^.")]+)\./.exec(ph.style.backgroundImage || ""), wid = m && "ui/" + m[1], P = wid && (ART.photoHats || {})[wid];
      if (!P || !(ART.hatImgs || {})[wid]) return;
      var L = ph.querySelector(".xm-what");
      if (!L) { L = D.createElement("div"); L.className = "xm-what"; L.setAttribute("aria-hidden", "true"); ph.appendChild(L); }
      var M = hatImg(L, wid);
      var bw = ph.offsetWidth, bh = ph.offsetHeight; if (!bw || !bh) return;
      var k = Math.max(bw / P.nw, bh / P.nh), cw = P.nw * k, ch = P.nh * k;
      putHat(L.firstChild, M, P, cw, ch, (bw - cw) / 2, (bh - ch) / 2);
    });
  }
  var wallRO = null;
  function wallHatsOn() {
    var wall = D.querySelector("#intro .photo-wall"); if (!wall) return;
    // (4 Dec 2026: placed from the wall's ResizeObserver - it reports as soon as the wall has its size, when the page's layout is
    // already done - instead of measuring the tiles at once, which laid out the page while it was still being read in)
    if (!("ResizeObserver" in window)) { wallHats(); return; }
    if (!wallRO) { wallRO = new ResizeObserver(wallHats); wallRO.observe(wall); }
  }
  function photoHat() {
    wallHatsOn();
    var hero = D.getElementById("sl-hero"); if (!hero) return;
    var im = hero.querySelector(".hero-media img:not(.hero-fill)"); if (!im || phIm === im) return;
    phIm = im;
    im.addEventListener("load", phLater);
    new MutationObserver(phLater).observe(im, { attributes: true, attributeFilter: ["src", "srcset", "style", "class", "data-photo-id"] });
    // (its first placing comes from the ResizeObserver's first report - no measuring at once, while the page loads)
    if ("ResizeObserver" in window) { phRO = new ResizeObserver(placePhotoHat); phRO.observe(im); } else { placePhotoHat(); setTimeout(placePhotoHat, 1200); }
    // (11 Dec 2026, Eduardo: "the hat is flying") on a phone the screen gets taller or shorter after the page has opened (the
    // address bar slides away, or a link opened from WhatsApp) - the cover then moves the photo up or down without changing its
    // size, so the photo's own ResizeObserver never reported and the hat stayed where it was, off the snake's head. The cover's
    // box is watched too, and the window's size, so the hat is placed again whenever the photo can have moved.
    if (phRO && im.parentNode) phRO.observe(im.parentNode);
    var phRaf = 0;
    window.addEventListener("resize", function () { if (phRaf) return; phRaf = requestAnimationFrame(function () { phRaf = 0; placePhotoHat(); }); }, { passive: true });
  }

  /* ================= snow: real falling snow, drawn on one canvas per cover =================
     (round 5, Eduardo: "the snow isn't realistic") - like snow seen through a camera: mostly tiny, crisp specks of many
     different sizes far away, some bigger flakes nearer, and only now and then a large soft out-of-focus one right in
     front - each drifting on a shared, gusting breeze with its own small flutter, the near ones falling faster. Sprites
     are made once per size step: a solid core with a short soft edge (not a big glow) for sharp flakes, a soft disc
     for the out-of-focus near ones. */
  var flakesImg = null, FSTEP = [0.8, 1.0, 1.25, 1.5, 1.8, 2.1, 2.5, 2.9];
  function flakeSprite(r, soft) {
    var e = soft ? r * 1.15 : r + 0.8, s = Math.ceil(e) + 1, c = D.createElement("canvas"); c.width = c.height = s * 2;
    var g = c.getContext("2d"), gr = g.createRadialGradient(s, s, 0, s, s, e);
    if (soft) { gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(0.55, "rgba(250,252,255,.4)"); gr.addColorStop(0.85, "rgba(240,246,255,.16)"); gr.addColorStop(1, "rgba(240,246,255,0)"); }
    else { var k = r / e; gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(k * 0.7, "rgba(255,255,255,.96)"); gr.addColorStop(k, "rgba(244,249,255,.6)"); gr.addColorStop(1, "rgba(236,244,255,0)"); }
    g.fillStyle = gr; g.beginPath(); g.arc(s, s, e, 0, Math.PI * 2); g.fill();
    return { c: c, s: s };
  }
  /* (v6.78) the same flakes with a faint dark-green rim, made once - for the snow over the pale page (it used to be a CSS
     drop-shadow filter on the whole canvas, redone every frame: too heavy now that the snow fills the screen) */
  var rimImg = null;
  function rimSprites() {
    if (rimImg) return rimImg;
    var b = flakeSprites();
    function rim(o) {
      var p = 2, c = D.createElement("canvas"); c.width = c.height = o.c.width + p * 2; var g = c.getContext("2d");
      g.shadowColor = "rgba(34,82,56,.6)"; g.shadowBlur = 1.5; g.drawImage(o.c, p, p); g.shadowBlur = 0; g.drawImage(o.c, p, p);
      return { c: c, s: o.s + p };
    }
    rimImg = { sharp: b.sharp.map(rim), soft: b.soft.map(rim) };
    return rimImg;
  }
  function flakeSprites() {
    if (flakesImg) return flakesImg;
    flakesImg = { sharp: FSTEP.map(function (r) { return flakeSprite(r, false); }), soft: [4.5, 6, 7.5].map(function (r) { return flakeSprite(r, true); }) };
    return flakesImg;
  }
  var snows = [], raf = 0, last = 0;
  // seasonal-mobile-p25 / perf-p25 (25 Dec 2026, owner brief section 9: "light on weak devices"): LIGHTER EFFECTS on a weak
  // device - one with 2 GB of memory or less, 2 processor cores or less, or Data Saver on, or (watched while the whole-screen
  // snow falls) a phone that cannot keep up: under 16 frames a second for two stretches of ~60 frames in a row, not scrolling.
  // Then (html.sl-fx-lite) the snow has half the flakes and the screen's snow is drawn every third frame, the snow lying on the
  // logo moves every other frame, the lights stay lit but stop twinkling and events/season.js's moments use fewer particles.
  // Everything is still there; nothing is switched off. localStorage "sl-fx" = "full" (never lighter) / "lite" (always).
  var FXL = window.SL_FX_LITE = window.SL_FX_LITE || (function () {
    var o = { on: false, why: "", subs: [] }, f = "";
    try { f = localStorage.getItem("sl-fx") || ""; } catch (e) {}
    o.set = function (why) {
      if (o.on || f === "full") return; o.on = true; o.why = why; D.documentElement.classList.add("sl-fx-lite");
      o.subs.forEach(function (g) { try { g(why); } catch (e) {} });
    };
    o.onChange = function (g) { o.subs.push(g); if (o.on) try { g(o.why); } catch (e) {} };
    var n = navigator, m = n.deviceMemory, c = n.hardwareConcurrency, sd = n.connection && n.connection.saveData;
    if (f === "lite") o.set("setting");
    else if ((m && m <= 2) || (c && c <= 2) || sd) o.set(m && m <= 2 ? "memory " + m + " GB" : c && c <= 2 ? c + " cores" : "data saver");
    return o;
  })();
  FXL.onChange(function () { snows.forEach(function (S) { if (S.fl.length > 1) S.fl.length = Math.ceil(S.fl.length / 2); }); });
  var fxS = [], fxBad = 0;
  function fxWatch(ms, now) {
    if (FXL.on || now - lastScrollAt < 600 || ms > 400) return;   // (a scroll or a one-off stall is not the device's pace)
    fxS.push(ms); if (fxS.length < 60) return;
    var q = fxS.sort(function (a, b) { return a - b; })[30]; fxS = [];
    if (q > 62) { if (++fxBad >= 2) FXL.set("slow frames, " + Math.round(1000 / q) + " a second"); } else fxBad = 0;
  }
  // falling snow stays still (drawn once) with reduce motion - the device's setting or SnakeList's own calm mode
  function still() { return RM.matches || D.documentElement.classList.contains("sl-calm"); }
  function watchHost(S) {
    // its size and whether it is on screen, from its cover (again when the canvas moves to another cover - see moveSnow)
    if (S.ro) S.ro.disconnect(); if (S.io) S.io.disconnect();
    if ("ResizeObserver" in window) { S.ro = new ResizeObserver(function (es) { var r = es[es.length - 1].contentRect; S.rw = r.width; S.rh = r.height; if (S.w) size(S); }); S.ro.observe(S.host); }
    // v6.50 (memory): a snow canvas off screen (or under a hidden cover) for a couple of seconds lets its picture go;
    // it is made again, the same size, as soon as it is back on screen
    if ("IntersectionObserver" in window) { S.io = new IntersectionObserver(function (es) {
      S.on = es[es.length - 1].isIntersecting; clearTimeout(S.rt);
      if (S.on) { if (!S.w) size(S); } else S.rt = setTimeout(function () { if (!S.on) release(S); }, 2000);
      kick();
    }); S.io.observe(S.host); }
  }
  function makeSnow(host, opt) {
    var c = D.createElement("canvas"); c.className = "xm-snow"; c.setAttribute("aria-hidden", "true");
    host.appendChild(c);
    var S = { host: host, cv: c, g: c.getContext("2d"), w: 0, h: 0, dpr: 1, fl: [], on: true, dens: (opt && opt.dens) || 1, rim: !!(opt && opt.rim), lowres: !!(opt && opt.lowres), fixed: !!(opt && opt.fixed), off: !!(opt && opt.off) };
    watchHost(S);
    size(S); snows.push(S);
    kick();
    return S;
  }
  XM.makeSnow = makeSnow;
  // D19-OPENING: the same snow canvas goes on to another cover (the opening's snow becomes the photo screen's when the opening
  // ends): the same element, with its picture and its flakes - the snow never stops or starts again
  function moveSnow(S, host) {
    if (!S || !host || S.host === host) return;
    S.host = host; host.insertBefore(S.cv, host.firstChild);
    watchHost(S);
  }
  XM.moveSnow = moveSnow;
  function release(S) { if (!S.w) return; S.cv.width = S.cv.height = 1; S.w = S.h = 0; S.fl = []; }
  function size(S) {
    // (4 Dec 2026: the size comes from the host's ResizeObserver - measuring it here, while the opening plays and the page is
    // still being read in, made the browser lay out the whole page there and then; before the first report, the screen's size)
    var r = S.rw != null ? { width: S.rw, height: S.rh } : "ResizeObserver" in window ? { width: window.innerWidth, height: window.innerHeight } : S.host.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    // v6.50 (memory, iPad): a screen-sized snow canvas is drawn at 1 pixel per CSS pixel - the flakes are soft dots, and at the
    // screen's own 2x each cover's snow took ~4x the memory (two covers: ~75 MB on a Retina iPad). Small ones keep up to 1.5x.
    var dpr = w * h > 300000 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    // (v6.78) the whole-screen snow on a touch screen: half the pixels each way (a quarter of the work) - the flakes are soft dots
    if (S.fixed && S.lowres) dpr = .5;
    if (w === S.w && h === S.h && dpr === S.dpr) return;
    S.w = w; S.h = h; S.dpr = dpr; S.cv.width = Math.round(w * dpr); S.cv.height = Math.round(h * dpr);
    var n = Math.round(Math.min(240, Math.max(50, w * h / 4200)) * S.dens * (FXL.on ? .5 : 1));
    S.fl = [];
    for (var i = 0; i < n; i++) {
      // depth 0 (far) .. 1 (near): most flakes far away, few near, a rare soft one right in front of the lens
      var z = Math.pow(Math.random(), 1.4), soft = Math.random() < 0.05, si = Math.min(FSTEP.length - 1, Math.floor(z * FSTEP.length + Math.random() * 1.2));
      S.fl.push({ x: Math.random() * w, y: Math.random() * h, z: z, soft: soft, si: soft ? Math.floor(Math.random() * 3) : si,
        v: soft ? 70 + Math.random() * 30 : 12 + z * 42 + Math.random() * 8, // near flakes fall faster
        a: soft ? 0.32 + Math.random() * 0.18 : 0.38 + z * 0.5 + Math.random() * 0.12,
        ph: Math.random() * 6.28, sw: 0.6 + Math.random() * 1.4, amp: 1.5 + z * 7 + Math.random() * 3, wd: 0.5 + z * 0.9 });
    }
    draw(S, 0);
  }
  XM.sizeSnow = size;
  function breeze(t) { return 9 * Math.sin(t * 0.13) + 6 * Math.sin(t * 0.31 + 1.7) + 4 * Math.sin(t * 0.71 + 0.4); } // a slow, gusting wind (px/s)
  function draw(S, dt) {
    var g = S.g, sp = S.rim && D.documentElement.getAttribute("data-sl-theme") !== "dark" ? rimSprites() : flakeSprites(), w = S.w, h = S.h, t = performance.now() / 1000, wind = breeze(t);
    g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, w, h);
    for (var i = 0; i < S.fl.length; i++) {
      var f = S.fl[i];
      if (dt) {
        f.y += f.v * dt; f.x += wind * f.wd * dt;
        if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; }
        if (f.x > w + 12) f.x -= w + 24; else if (f.x < -12) f.x += w + 24;
      }
      var x = f.x + Math.sin(t * f.sw + f.ph) * f.amp, im = f.soft ? sp.soft[f.si] : sp.sharp[f.si];
      g.globalAlpha = f.a; g.drawImage(im.c, x - im.s, f.y - im.s);
    }
    g.globalAlpha = 1;
    // (v6.79, Eduardo: "don't let the snow ever go on top of buttons covering them") the whole-screen snow is behind the page,
    // but it showed through see-through buttons (tabs, chips, filter buttons): no snow is left where a button, link or box
    // you can press is - their places are kept in page coordinates, so they follow the page while it scrolls
    if (S.holes) { var hs = S.holes, sy = window.scrollY - S.holesY;
      for (var j = 0; j < hs.length; j += 4) { var hy = hs[j + 1] - sy; if (hy > h || hy + hs[j + 3] < 0) continue; g.clearRect(hs[j], hy, hs[j + 2], hs[j + 3]); } }
  }
  var HOLES = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [tabindex="0"]';
  // P17-SNOW (Eduardo: the snow "avoids some empty areas near the top"): only button-sized boxes get a gap. Big ones (the logo
  // heading, the event banner, the search box, whole cards - ~50% of the screen at 1366 x 768) and links inside a line of text
  // left wide snowless patches around the top of the page; they are drawn over the snow anyway (it is behind the page).
  function holeOK(el, r) {
    if (r.width > 420 || r.height > 72 || r.width * r.height > 24000 || /^H[1-6]$/.test(el.tagName)) return false;
    return !(el.tagName === "A" && getComputedStyle(el).display === "inline");
  }
  // (P17-SNOW: nothing inside a species card - the card itself covers the snow, and measuring every button of every card shown
  // (thousands after "Show all") several times a second while scrolling made the page stutter)
  var HOLES_OUT = HOLES.split(", ").map(function (q) { return q + ":not(#grid *)"; }).join(", ");
  function measureHoles(S) {
    var out = [], els = D.querySelectorAll(HOLES_OUT), vh = S.h, vw = S.w;
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom < -40 || r.top > vh + 40 || r.right < 0 || r.left > vw) continue;
      if (!holeOK(els[i], r)) continue;
      out.push(r.left - 3, r.top - 3, r.width + 6, r.height + 6);
    }
    S.holes = out; S.holesY = window.scrollY; S.holesAt = performance.now();
  }
  // (v6.78) the whole-screen snow holds still while the page scrolls (v6.79: only its button gaps move with the page)
  var lastScrollAt = -1e9;
  function frame(now) {
    raf = 0;
    var raw = last ? now - last : 0, dt = last ? Math.min(0.05, raw / 1000) : 0; last = now;
    if (raw && !FXL.on) fxWatch(raw, now);
    var any = false;
    // (v7.05) the page's snow also rests while the Cabin's 3D room is loading and walking in (it was work on every frame
    // for snow hidden behind the room, taken from the entrance)
    if (D.documentElement.classList.contains("sl3d-lock") || window.__xcBusy) { last = 0; setTimeout(kick, 800); return; }
    for (var i = 0; i < snows.length; i++) { var S = snows[i]; if (!S.on || S.off) continue;
      // (v6.50: its cover is gone. 4 Dec 2026: no layout is read here any more - offsetParent made the browser lay out the page,
      // still arriving, on every frame of the opening; a cover that is hidden is reported off screen by its IntersectionObserver)
      if (!S.host.isConnected) { release(S); continue; }
      if (!S.w) size(S); any = true;
      // (v6.78) the snow over the whole screen is drawn every other frame (30 a second is plenty for falling snow, and halves
      // what it costs a tablet); its flakes still move by all the time that has passed
      // P17-SNOW (home helper, 16 Dec 2026, Eduardo: the snow "looks strange when scrolling"): while the page scrolls the flakes
      // (carried with the page - sideScroll) are drawn on every frame, and they keep falling: drawn every other frame and frozen
      // in the air, they lagged behind the page in steps and stopped snowing for as long as you scrolled
      var scrolling = now - lastScrollAt < 180;
      if (S.fixed) { S.acc = (S.acc || 0) + dt; S.k = ((S.k | 0) + 1) % (FXL.on ? 3 : 2); if (S.k && !scrolling) continue;   // (lighter effects: every third frame)
        // (v6.79) the gaps for the buttons move with the page; the buttons'
        // places are measured again a few times a second (and right after a scroll), never on every frame
        // (v7.04 map: not while the map is being dragged - measuring every button on the page there made the drag hitch once a second)
        if ((!S.holesAt || now - S.holesAt > (scrolling ? 300 : 1000) || (!scrolling && S.holesAt < lastScrollAt)) && !(Date.now() - (window.SL_MAP_MOVING || 0) < 400)) measureHoles(S);
        draw(S, S.acc); S.acc = 0; } else draw(S, dt); }
    if (any && !D.hidden && !still()) raf = requestAnimationFrame(frame); else last = 0;
  }
  function kick() { if (!raf && !still() && !D.hidden) { last = 0; raf = requestAnimationFrame(frame); } else if (still()) snows.forEach(function (S) { if (S.fixed && S.w) measureHoles(S); draw(S, 0); }); }
  XM.kickSnow = kick;
  D.addEventListener("visibilitychange", kick);
  if (RM.addEventListener) RM.addEventListener("change", kick);
  var rt = 0; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { snows.forEach(function (S) { if (S.w) size(S); }); kick(); }, 150); });

  /* ================= the cover's pine corners (baubles hung on the branches), fairy lights and snow ================= */
  function corner(side) {
    var c = D.createElement("div"); c.className = "xm-corner " + side;
    var im = D.createElement("img"); im.src = asset("xmas-corner-" + side + ".svg"); im.alt = ""; im.decoding = "async"; im.draggable = false;
    c.appendChild(im);
    // D24-LIGHTS: the bulbs themselves are in the picture (clipped to the wire, some tucked behind the needles -
    // tools/christmas_art.py); the page lays only a small soft halo over each glass, each on its own slow breathing
    // (never in step, never flashing), dimmer where needles cover the bulb
    (ART.bulbs && ART.bulbs[side] || []).forEach(function (p, i) { c.appendChild(halo(p[2] || 0, p[3], i + (side === "r" ? 50 : 0), p[0] * 100 + "%", p[1] * 100 + "%")); });
    return c;
  }
  /* one bulb's halo: colour k (0 warm white, 1 soft gold, 2 muted red, 3 evergreen), dim when the bulb is behind needles.
     Its breathing (xmas.css xm-tw) gets its own length and start from a fixed scramble of n, so no two bulbs keep in step and
     every visit looks the same. Still (no animation) with reduced motion or the site's calm mode. */
  function halo(k, behind, n, x, y) {
    var b = D.createElement("i"), h = Math.imul(n + 1, 2654435761) >>> 0;
    b.className = "xm-bulb xm-k" + k + (behind ? " xm-behind" : "");
    b.style.left = x; b.style.top = y;
    b.style.setProperty("--tw", (6.5 + (h % 600) / 100).toFixed(2) + "s");
    b.style.setProperty("--tw0", "-" + ((h >>> 10) % 1200 / 100).toFixed(2) + "s");
    return b;
  }

  /* ================= D24-LIGHTS: a string of lights along the top of the page =================
     (25 Dec 2026, brief 06: "lights placed by a professional holiday decorator") One string draped across the top of the
     app's page, in the empty band above its header (.sl-body's top padding): hooked at even intervals, sagging between
     the hooks, a small bulb clipped on every ~24 px of wire - the same bulbs and colour run as the cover's pine corners.
     It never covers a control or text (it stays in that band, at least 4 px above the header), never takes a click
     (pointer-events: none), is drawn once (and again only when the page's width changes), and its halos only breathe
     while the tab is visible and the string is on screen (offPause / xm-tabhidden). Gone with the decorations: it is only
     ever made by this file, which loads only while they are on (?christmas=off, the event's end). */
  var RUN = [0, 0, 1, 0, 2, 0, 0, 3, 0, 1, 0, 2];
  var GC = [["#fffaf0", "#ffe7b0", "#c9a25a"], ["#fff3d6", "#f0c76c", "#a7762a"], ["#ffd9d2", "#c4535c", "#7a2230"], ["#e6f5dc", "#79ad78", "#2f5e3a"]];
  var garlandEl = null, garlandW = 0;
  function garland() {
    if (XM.kind !== "xm-app") return;
    var body = D.querySelector(".sl-body"), head = body && body.querySelector(":scope > .sl-header"); if (!head) return;
    var band = parseFloat(getComputedStyle(body).paddingTop) || 0;
    if (band < 24) { if (garlandEl) { garlandEl.remove(); garlandEl = null; garlandW = 0; } return; }   // no room above the header: no string
    if (!garlandEl || !garlandEl.isConnected) {
      garlandEl = D.createElement("div"); garlandEl.className = "xm-garland"; garlandEl.setAttribute("aria-hidden", "true"); garlandW = 0;
      body.insertBefore(garlandEl, body.firstChild);
    }
    var W = Math.round(head.getBoundingClientRect().width); if (!W || W === garlandW) return;
    garlandW = W;
    var H = Math.min(24, band - 4), top = 2, sag = Math.min(9, H - 13);
    // hooks: about every 150 px (120 on a phone), the string a little inside each end
    var swags = Math.max(2, Math.round(W / (W < 600 ? 120 : 150))), x0 = 6, x1 = W - 6, sp = (x1 - x0) / swags;
    var wire = "", bulbs = "", halos = D.createDocumentFragment(), seg, n = 0, run = 0, next = 14, rnd = 7;
    function rr() { rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0; return (rnd >>> 8) / 16777216; }
    for (seg = 0; seg < swags; seg++) {
      var ax = x0 + seg * sp, bx = ax + sp, mx = (ax + bx) / 2, my = top + sag * 2;   // (a quadratic's lowest point is half its control's depth)
      wire += (seg ? "" : "M" + ax.toFixed(1) + " " + top) + "Q" + mx.toFixed(1) + " " + my.toFixed(1) + " " + bx.toFixed(1) + " " + top;
      bulbs += '<circle cx="' + bx.toFixed(1) + '" cy="' + top + '" r="1.3" fill="#b8963f"/>';   // the little gold hook
      if (!seg) bulbs += '<circle cx="' + ax.toFixed(1) + '" cy="' + top + '" r="1.3" fill="#b8963f"/>';
      var px = ax, py = top;
      for (var i = 1; i <= 30; i++) {
        var t = i / 30, u = 1 - t, qx = u * u * ax + 2 * u * t * mx + t * t * bx, qy = u * u * top + 2 * u * t * my + t * t * top;
        var L = Math.hypot(qx - px, qy - py);
        while (L > 0 && run + L >= next) {
          var f = (next - run) / L, x = px + (qx - px) * f, y = py + (qy - py) * f;
          var ang = Math.max(-25, Math.min(25, Math.atan2(qy - py, qx - px) * 57.3 * 0.35)) + (rr() - .5) * 16;   // hangs down, tilted a little by the wire
          var k = RUN[n % RUN.length];
          bulbs += '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + ang.toFixed(1) + ')"><path d="M0 0V1.8" stroke="#1b2a20" stroke-width=".8"/>' +
            '<rect x="-1.45" y="1.5" width="2.9" height="2.9" rx=".7" fill="#20352a"/><path d="M-1.9 4.2C-2.6 6.4-1.5 9.4 0 10.1C1.5 9.4 2.6 6.4 1.9 4.2Z" fill="url(#xm-gb' + k + ')"/>' +
            '<ellipse cx="-.7" cy="6.1" rx=".42" ry="1.35" fill="#fff" opacity=".55"/></g>';
          var ra = (ang + 90) / 57.3;
          halos.appendChild(halo(k, 0, n + 100, (x + Math.cos(ra) * 7).toFixed(1) + "px", (y + Math.sin(ra) * 7).toFixed(1) + "px"));
          n++; next += 24 + (rr() - .5) * 4;
        }
        run += L; px = qx; py = qy;
      }
    }
    var defs = GC.map(function (c, i) { return '<radialGradient id="xm-gb' + i + '" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".5" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient>'; }).join("");
    garlandEl.style.setProperty("--band", band + "px");
    garlandEl.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" focusable="false"><defs>' + defs + '</defs><path d="' + wire + '" stroke="#16241b" stroke-width="1.1" fill="none" opacity=".8"/>' + bulbs + "</svg>";
    garlandEl.appendChild(halos);
  }
  XM.garland = garland;
  D.addEventListener("sl-intro-done", function () { requestAnimationFrame(garland); });
  var gT = 0; window.addEventListener("resize", function () { clearTimeout(gT); gT = setTimeout(garland, 200); });
  // a hidden tab breathes nothing (the browser mostly stops it anyway; this makes it certain)
  D.addEventListener("visibilitychange", function () { D.documentElement.classList.toggle("xm-tabhidden", D.hidden); });
  // D19-OPENING (19 Dec 2026): ONE snow for the opening and the photo screen. The opening's cover makes it; the photo screen (under
  // the opening while it plays) makes none of its own and takes that same canvas when the opening ends - two snows used to fall
  // at once there, and at the end the opening's went away and the photo screen's (other flakes) showed: the snow "restarted".
  var introSnow = null;
  function introPlays() { var i = D.getElementById("intro"); return !!(i && !i.hidden && !i.classList.contains("intro-gone") && !window.__introDone); }
  // (if the photo screen was dressed before the opening - a busy device can do them in either order - it waited without snow:
  // it takes the opening's canvas, or, if the opening never got one, makes its own only now. Never two at once.)
  D.addEventListener("sl-intro-done", function () {
    var h = D.querySelector("#sl-hero > .xm-deco"); if (!h) return;
    if (introSnow) { moveSnow(introSnow, h); introSnow = null; }
    else if (h.__xmWantSnow && !h.querySelector("canvas.xm-snow")) makeSnow(h);
    h.__xmWantSnow = false;
  });
  function decorate(host, withSnow) {
    if (!host || host.querySelector(":scope > .xm-deco")) return;
    if (host.id === "intro" && !introPlays()) return; // (D19: no opening this time - nothing to dress)
    var d = D.createElement("div"); d.className = "xm-deco"; d.setAttribute("aria-hidden", "true");
    // (1 Dec 2026: on a slow phone the cover can be seen while its own opening tag is all that has been read - nothing to place it by
    // yet: it is dressed on the next look, instead of an error)
    var at = host.querySelector(":scope > .intro-content, :scope > .hero-copy"); if (!at && !host.firstChild) return;
    host.insertBefore(d, at || host.firstChild.nextSibling || null);
    if (withSnow) {
      if (host.id === "sl-hero" && introSnow) { if (!introPlays()) { moveSnow(introSnow, d); introSnow = null; } } // (else: at the opening's end)
      else if (host.id === "sl-hero" && introPlays()) d.__xmWantSnow = true; // the opening isn't dressed yet: its snow comes over at the end
      else { var S = makeSnow(d); if (host.id === "intro") introSnow = S; }
    }
    var cl = corner("l"), cr = corner("r"); d.appendChild(cl); d.appendChild(cr);
    // D19: the decorations come in once, all together - when both pine corners can be drawn (they used to appear piece by piece:
    // the lights first, then one corner, then the other), with one soft fade (xmas.css: .xm-deco / .xm-in). Never later than 2.5 s.
    var shown = false, show = function () { if (shown) return; shown = true; requestAnimationFrame(function () { d.classList.add("xm-in"); }); };
    Promise.all([cl, cr].map(function (c) { var im = c.querySelector("img"); return im && im.decode ? im.decode().catch(function () {}) : null; })).then(show, show);
    setTimeout(show, 2500);
  }

  /* ================= snow beside the page on wide screens =================
     (4 Dec 2026, Eduardo: snow should also fall on the empty spaces left and right of SnakeList's page.) Two fixed
     canvases, one in each empty side, behind everything (z-index -1: under the page's content, over its plain
     background). They use the cover's snow (same flakes, same breeze, same loop): it stops with the tab hidden, is drawn
     still with reduce motion, and costs nothing per frame in layout - the sides are measured only on a resize. Not shown
     when the sides are too narrow (phones, tablets, laptops with a full-width page), nor while the cover fills the
     screen (it has its own snow), nor in the 3D viewer. */
  var sideH = null, sideHero = false, sideG = null, sideKnown = false;
  // the empty sides' widths: read once the page is idle (after the opening) and on a resize - never while it loads or scrolls
  function sideMeasure() {
    if (XM.kind !== "xm-app" || !D.body) return;
    var col = D.querySelector(".sl-header") || D.getElementById("grid"); if (!col) return;
    // (v6.78, Eduardo: "Snakelist should snow everywhere so on the left and right, top all except the actual panels and
    // buttons of snakelist inside") one snow layer over the whole screen, behind everything: it shows wherever the page's own
    // background shows - beside the page, above it, between its panels - and never over a panel or a button. On every screen.
    sideG = { on: true };
    sideApply();
  }
  function sideApply() {
    if (!sideG) return;
    if (!sideH) {
      if (!sideG.on) return;
      sideH = ["all"].map(function (k) {
        var h = D.createElement("div"); h.className = "xm-side xm-side-" + k; h.setAttribute("aria-hidden", "true"); h.hidden = true; D.body.appendChild(h);
        // (fewer flakes on a touch screen - phones and tablets)
        var coarse = matchMedia("(pointer: coarse)").matches;
        h.__S = makeSnow(h, { dens: coarse ? .45 : .65, fixed: true, off: true, rim: true, lowres: coarse }); return h;
      });
      var hero = D.getElementById("sl-hero");
      if (hero && "IntersectionObserver" in window) new IntersectionObserver(function (es) { var e = es[es.length - 1]; sideHero = e.isIntersecting && e.intersectionRatio > .9; sideKnown = true; sideApply(); }, { threshold: [0, .9, 1] }).observe(hero);
      else sideKnown = true;
    }
    // (D19: stays hidden until the photo screen's first report - it used to switch on for a moment while the photo still filled
    // the screen, a second snow under the first one)
    sideH.forEach(function (h) { var o = !sideG.on || sideHero || !sideKnown; if (h.hidden !== o) h.hidden = o; h.__S.off = o; });
    kick();
  }
  // (v6.68, Eduardo: "the snowflakes falling should start falling the second you enter snakelist when everything loads, same
  // thing if you refresh") measured on the very next frame once the opening is done (was: +600 ms, then an idle wait of up to 1.5 s);
  // the flakes start spread over the whole height, so the sides are full of falling snow from the first frame
  function sideSoon() { var f = function () { requestAnimationFrame(sideMeasure); }; if (window.__introDone) f(); else D.addEventListener("sl-intro-done", f, { once: true }); }
  /* (v6.68, Eduardo: "when you scroll down the snow ... should be different since you're not looking at the same one") the side
     snow belongs to the page: scrolling carries the flakes up or down with it (near flakes a little more than far ones, a soft
     depth), so after a scroll you are looking at other flakes, as if the snow filled the whole page. Only scrollY is read. */
  var sideSY = window.scrollY || 0;
  var sideRaf = 0;   // (v6.77, iPad lag: once per frame, however many scroll events the frame had)
  window.addEventListener("scroll", function () { lastScrollAt = performance.now(); if (!sideRaf) sideRaf = requestAnimationFrame(sideScroll); }, { passive: true });
  function sideScroll() {
    sideRaf = 0;
    var sy = window.scrollY || 0, d = sy - sideSY; sideSY = sy; if (!d || !sideH) return;
    sideH.forEach(function (h) {
      var S = h.__S; if (!S || !S.w || S.off) return; var H = S.h + 24;
      for (var i = 0; i < S.fl.length; i++) { var f = S.fl[i]; f.y -= d * (0.8 + 0.2 * f.z); f.y = ((f.y + 12) % H + H) % H - 12; }
      if (still()) { if (!S.holesAt || performance.now() - S.holesAt > 300) measureHoles(S); draw(S, 0); }
    });
  }
  var sideT = 0; window.addEventListener("resize", function () { clearTimeout(sideT); sideT = setTimeout(sideMeasure, 250); });

  /* (v6.99, measured: with the cover scrolled away its 22 twinkling fairy lights and the glinting snow on the logos kept the
     page busy painting) decorations that are off screen hold their animations still - they go on the moment they are
     seen again. Nothing else changes. */
  function offPause() {
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("xm-off", !e.isIntersecting); }); });
    var seen = typeof WeakSet === "function" ? new WeakSet() : null;
    function scan() { if (!seen) return; [].forEach.call(D.querySelectorAll(".xm-deco, .xm-snowcap, .xm-garland"), function (el) { if (!seen.has(el)) { seen.add(el); io.observe(el); } }); }
    scan(); [1500, 4000, 9000].forEach(function (t) { setTimeout(scan, t); });
    D.addEventListener("sl-intro-done", function () { setTimeout(scan, 300); });
  }
  /* ================= the "Christmas preview" pill ================= */
  function exitUrl() { var u = new URL(location.href); u.searchParams.set("christmas", "off"); return u.pathname + u.search + u.hash; }
  function pill() {
    // (the real event, switched on for everyone - XM.live, tools/xmas_loader.js - is not a preview: no label)
    if (XM.live || D.querySelector(".xm-pill") || store.get("pill") === "off" || window.self !== window.top) return;
    var p = D.createElement("div"); p.className = "xm-pill"; p.setAttribute("role", "note"); p.setAttribute("aria-label", "Christmas preview of SnakeList");
    p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" stroke="#D8B76A" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<span>Christmas preview</span>' + (XM.forced ? "" : '<a href="' + exitUrl() + '">Exit preview</a>') +
      '<button type="button" aria-label="Hide the Christmas preview label">&times;</button>';
    p.tabIndex = 0;
    p.querySelector("button").onclick = function () { p.remove(); store.set("pill", "off"); };
    D.body.appendChild(p);
    setTimeout(function () { p.classList.add("xm-pill-min"); }, 6000);
  }

  /* ================= small pine / snowflake accents on a few headings of the SnakeList pages ================= */
  function accents() {
    var hs = [];
    if (XM.kind === "xm-sp") hs = [].slice.call(D.querySelectorAll(".sp-sec > h2")).slice(0, 3);
    else if (XM.kind === "xm-site") hs = [].slice.call(D.querySelectorAll("main h2")).slice(0, 3);
    hs.forEach(function (h, i) { h.classList.add(i % 2 ? "xm-flake" : "xm-acc"); });
  }

  /* ================= a tiny Santa-hat snake by each snake's name =================
     A small portrait of that species: its own colours, pattern and head shape (from the 3D models: christmas/
     xmas-sp.json, 11 characters per species, fetched once), wearing a Santa hat.
     Each look is drawn once as an SVG symbol and reused (<use>), so even long lists stay light. */
  var SP = null, spP = null, symDone = {}, sprite = null;
  function spData() {
    if (SP) return Promise.resolve(SP);
    if (!spP) spP = fetch(asset("xmas-sp.json")).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) { SP = d || {}; return SP; });
    return spP;
  }
  /* the little snake: a round, shaded body rising in an S from a loop on the ground, thick through the middle and
     thin to the tail, with its species' pattern and belly colour, a head of the right shape (a viper's wide
     triangle, a python's long broad head, a colubrid's slender one...), an eye, and the Santa hat worn on its head.
     The body's outline is worked out once (a tube round its middle line); each species' look is one <symbol>. */
  var MID = [[2.6, 20.6], [6.2, 22.4], [13.8, 22.6], [16.2, 19.6], [18.2, 17.0], [15.2, 15.3], [11.6, 14.6], [8.6, 14.0], [7.6, 11.4], [9.4, 9.6], [10.8, 8.2], [12.8, 7.9], [14.2, 8.4]];
  var TUBE = null;
  function tube() {
    if (TUBE) return TUBE;
    var pts = [], i, t;
    for (i = 0; i + 3 < MID.length; i += 3) for (t = i ? .05 : 0; t <= 1.0001; t += .05) {
      var u = 1 - t, p0 = MID[i], p1 = MID[i + 1], p2 = MID[i + 2], p3 = MID[i + 3];
      pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
    var n = pts.length, L = [], R = [], B = [], H = [];
    for (i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      var nx = -dy / l, ny = dx / l, f = i / (n - 1);
      // thickness: a thin tail, full through the coil and the body, a little narrower at the neck
      var w = 2.15 * Math.min(1, .18 + f * 3.2) * (f > .86 ? 1 - (f - .86) * 1.4 : 1);
      L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
      // the belly side and the lit side (light from above: whichever side faces down is the belly)
      var s = ny > 0 ? 1 : -1;
      B.push([pts[i][0] + nx * w * .62 * s, pts[i][1] + ny * w * .62 * s]); H.push([pts[i][0] - nx * w * .45 * s, pts[i][1] - ny * w * .45 * s]);
    }
    function d(a) { return "M" + a.map(function (p) { return p[0].toFixed(2) + " " + p[1].toFixed(2); }).join("L"); }
    var mid = d(pts);
    TUBE = { body: d(L) + "L" + R.slice().reverse().map(function (p) { return p[0].toFixed(2) + " " + p[1].toFixed(2); }).join("L") + "Z", mid: mid, belly: d(B), lit: d(H) };
    return TUBE;
  }
  // the pattern along the body (C = pattern colour, B = belly colour), clipped to the body
  var PAT = {
    p: "", b: '<path d="#M" stroke="#C" stroke-width="5" stroke-dasharray="1.1 1.9" fill="none"/>',
    c: '<path d="#M" stroke="#C" stroke-width="5" stroke-dasharray="1.2 4.2" fill="none"/><path d="#M" stroke="#B" stroke-width="5" stroke-dasharray=".7 4.7" stroke-dashoffset="-1.6" fill="none"/>',
    s: '<path d="#M" stroke="#C" stroke-width=".9" fill="none"/><path d="#L" stroke="#C" stroke-width=".55" fill="none" opacity=".8"/>',
    k: '<path d="#M" stroke="#C" stroke-width="3.4" stroke-dasharray=".01 1.25" stroke-linecap="round" fill="none" opacity=".9"/>',
    o: '<path d="#M" stroke="#C" stroke-width="2.6" stroke-dasharray="1.5 1.5" stroke-linecap="round" fill="none"/>',
    z: '<path d="#M" stroke="#C" stroke-width="2.4" stroke-dasharray="1 .9" stroke-linejoin="round" fill="none"/>',
    l: '<path d="#M" stroke="#C" stroke-width="5" stroke-dasharray="0 31 1.4 60" fill="none"/>'
  };
  // head shapes, facing right from the neck at (0, 0): [outline, eye x, eye y, eye r, slit pupil]
  var HEADS = {
    c: ["M-.6-1.7C1.2-2.5 3.6-2.4 5.1-1.4 5.9-.8 6.1.2 5.5.8 4.3 1.9 1.4 2.2-.6 1.7Z", 3.2, -.75, .78, 0],
    e: ["M-.6-1.8C1.3-2.6 3.5-2.5 4.8-1.5 5.7-.8 5.8.4 5.1 1 3.9 2 1.3 2.2-.6 1.8Z", 3, -.8, .72, 0],
    v: ["M-.5-1.3C.2-3.3 2.6-3.6 4.6-2.3 5.8-1.5 6.4-.5 6.2.3 5.9 1.2 4.4 2.3 2.6 3 1.2 3.5-.2 3-.5 1.6Z", 3.3, -1.15, .8, 1],
    b: ["M-.6-1.8C1.4-2.7 4.4-2.6 6-1.6 6.8-1 6.9.3 6.2.9 4.8 2.1 1.4 2.4-.6 1.8Z", 3.9, -.9, .74, 1],
    n: ["M-.4-1.5C1-1.9 2.8-1.8 3.8-1.1 4.5-.5 4.5.6 3.8 1.1 2.7 1.8 .9 1.9-.4 1.5Z", 2.6, -.5, .34, 0],
    s: ["M-.6-1.7C1.2-2.4 3.4-2.3 4.8-1.4 5.6-.8 5.8.3 5.2.9 4 1.9 1.4 2.1-.6 1.7Z", 3, -.75, .74, 0]
  };
  /* (v6.77, "SnakeList on iPad is too laggy") every small hidden icon drawing goes into ONE holder, made once - each one added
     straight onto the page made SnakeList's open-panel watcher search the whole page again, many times while scrolling */
  var spHost = null;
  function spriteHost() { if (!spHost || !spHost.isConnected) { spHost = D.createElement("div"); spHost.className = "xm-sprites"; spHost.setAttribute("aria-hidden", "true"); D.body.appendChild(spHost); } return spHost; }
  function spSym(code) {
    var id = "xsi-" + code.replace(/[^a-z0-9]/gi, "");
    if (symDone[id]) return id;
    // v6.52 (memory): each look in its own small hidden <svg> - adding a look to one shared sprite made every icon already
    // on the page (and the hat inside each) be built again, hundreds of times while scrolling a long list
    sprite = D.createElementNS(NS, "svg"); sprite.setAttribute("aria-hidden", "true"); sprite.setAttribute("class", "xm-sprite"); spriteHost().appendChild(sprite);
    var T = tube(), d = "#" + code.slice(0, 3), c = "#" + code.slice(3, 6), b = "#" + code.slice(6, 9), t = code.charAt(9) || "p", h = HEADS[code.charAt(10)] || HEADS.c;
    var pat = (PAT[t] || "").replace(/#M/g, T.mid).replace(/#L/g, T.lit).replace(/#C/g, c).replace(/#B/g, b);
    var defs = "";
    if (!symDone.base) {
      // shared once: the body's clip, its round shading and the small Santa hat (a light version, no filters)
      defs = '<defs><clipPath id="xsi-clip"><path d="' + T.body + '"/></clipPath>' +
        '<linearGradient id="xsi-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>' +
        '<radialGradient id="xsi-hd" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient></defs>';
      symDone.base = 1;
    }
    sprite.insertAdjacentHTML("beforeend", defs + '<symbol id="' + id + '" viewBox="0 0 24 24">' +
      '<ellipse cx="10.6" cy="22.9" rx="8.6" ry="1.1" fill="#000" opacity=".22"/>' +
      '<path d="' + T.body + '" fill="' + d + '" stroke="rgba(0,0,0,.45)" stroke-width=".45" stroke-linejoin="round"/>' +
      '<g clip-path="url(#xsi-clip)">' + pat +
        // round, like a real body: darker towards both edges, a soft sheen along the back
        '<path d="' + T.body + '" stroke="#000" stroke-width="1.7" fill="none" opacity=".26"/>' +
        '<path d="' + T.mid + '" stroke="#fff" stroke-width="1.1" fill="none" opacity=".16" stroke-linecap="round"/></g>' +
      // the head, turned a little up, with its eye; the hat sits on it (its brim over the crown, the tip behind)
      '<g transform="translate(13.7 8.3) rotate(-14) scale(1.22)"><path d="' + h[0] + '" fill="' + d + '" stroke="rgba(0,0,0,.5)" stroke-width=".4"/>' +
        (t === "s" || t === "l" ? '<path d="' + h[0] + '" fill="' + c + '" opacity=".35"/>' : "") +
        '<path d="' + h[0] + '" fill="url(#xsi-hd)"/>' +
        '<path d="M.4 1.3C2 1.9 4 1.7 5.2.9" stroke="' + b + '" stroke-width=".55" fill="none" opacity=".75"/>' +
        '<circle cx="' + h[1] + '" cy="' + h[2] + '" r="' + h[3] + '" fill="' + (h[4] ? "#c9a24a" : "#111") + '"/>' +
        (h[4] ? '<ellipse cx="' + h[1] + '" cy="' + h[2] + '" rx="' + (h[3] * .28).toFixed(2) + '" ry="' + (h[3] * .85).toFixed(2) + '" fill="#111"/>' : "") +
        '<circle cx="' + (h[1] + h[3] * .35).toFixed(2) + '" cy="' + (h[2] - h[3] * .4).toFixed(2) + '" r="' + (h[3] * .3).toFixed(2) + '" fill="#fff" opacity=".85"/></g>' +
      "</symbol>");
    symDone[id] = 1; return id;
  }
  // F38: the Santa hat is no longer inside the look's symbol: each species wears one of a few hats (one small hidden
  // <svg> per hat, made once), placed on the head exactly where the single hat was
  var hatDone = {};
  function hatSym(n) {
    var id = "xsi-hat" + n;
    if (!hatDone[id]) {
      var sv = D.createElementNS(NS, "svg"); sv.setAttribute("aria-hidden", "true"); sv.setAttribute("class", "xm-sprite"); spriteHost().appendChild(sv);
      // (6 Dec 2026) the same real velvet-and-fur hat as on the photos, small (christmas/hats/mini-<n>.webp): placed by its
      // brim's underside, 100 units wide, where the drawn hat's brim was
      var M = (ART.hatImgs || {})["mini/" + n];
      var g = M ? '<image href="' + (M.d || XM.asset("hats/" + M.f)) + '" width="' + (100 * M.iw).toFixed(1) + '" height="' + (100 * M.iw * M.ar).toFixed(1) + '" x="' + (-M.ax * 100 * M.iw).toFixed(1) + '" y="' + (8 - M.ay * 100 * M.iw * M.ar).toFixed(1) + '"/>' : "";
      sv.innerHTML = '<defs><g id="' + id + '">' + g + "</g></defs>";
      hatDone[id] = 1;
    }
    return id;
  }
  /* (6 Dec 2026, Eduardo: "make santa hats bigger or smaller or different position depending on the snake") each head shape
     gets its own fit - where the brim sits on the crown (x, y), how big the hat is (k) and its tilt (r): a viper's big wide head a
     bigger hat set higher, a python's long head a wider one further forward, a blind snake's tiny head a small one - and then
     every species its own small difference (a little bigger or smaller, tilted and moved a little), always the same for it */
  var HAT_FIT = { c: [1.3, -2.05, .058, -6], e: [1.2, -2.2, .056, -8], v: [1.8, -3.25, .068, -12], b: [1.9, -2.3, .063, -3], n: [1.1, -1.55, .045, -2], s: [1.2, -2.0, .055, -5] };
  function hatAt(code, id) {
    var F = HAT_FIT[String(code).charAt(10)] || HAT_FIT.c, h = hatIx(id + "~fit", 1e6), j = function (n) { return ((h = Math.imul(h ^ (h >>> 13), 1103515245) + 12345 >>> 0) % 1000) / 1000 * 2 - 1; };
    var k = F[2] * 1.3 * (1 + .12 * j()), r = F[3] + 6 * j(), x = F[0] + .3 * j(), y = F[1] + .12 * j();
    return "translate(13.7 8.3) rotate(-14) scale(1.22) translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") rotate(" + r.toFixed(1) + ") scale(" + k.toFixed(4) + ")";
  }
  function miniCount() { var n = 0; while ((ART.hatImgs || {})["mini/" + n]) n++; return n; }
  var DEF_CODE = "6b5142edboc";   // SnakeList's own green S when a species has no colours yet
  function slug(s) { return String(s || "").trim().toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-+|-+$/g, ""); }
  function addIcon(el, id) {
    if (!el || el.querySelector(":scope > .xm-spi")) return;
    var code = (SP && SP[id]) || DEF_CODE;
    var s = D.createElementNS(NS, "svg"); s.setAttribute("class", "xm-spi"); s.setAttribute("aria-hidden", "true"); s.setAttribute("viewBox", "0 0 24 24");
    var hn = miniCount();
    s.innerHTML = '<use href="#' + spSym(code) + '"/>' + (hn ? '<use href="#' + hatSym(hatIx(id, hn)) + '" transform="' + hatAt(code, id) + '"/>' : "");
    el.insertBefore(s, el.firstChild);
  }
  XM.spIcon = function (el, id) { spData().then(function () { addIcon(el, id); }); };
  function spIcons() {
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); var c = e.target; if (lightCard(c)) return; iconed.add(c); addIcon(c.querySelector(".card-name"), c.getAttribute("data-id")); });
    }, { rootMargin: "400px 0px" }) : null;
    // v6.52: a card kept "light" off screen (SnakeList's memory saving) gets its icon the moment it is made whole
    function lightCard(c) { return !!(window.SL_LIGHT && window.SL_LIGHT.isLight && window.SL_LIGHT.isLight(c)); }
    (window.SL_CARD_HOOKS = window.SL_CARD_HOOKS || []).push(function (c) { if (SP) addIcon(c.querySelector(".card-name"), c.getAttribute("data-id")); });
    var seenCards = new WeakSet(), iconed = new WeakSet(), cardsScanned = false;
    var cpRows = D.getElementsByClassName("cp-row"), s3Names = D.getElementsByClassName("sl3d-name"), spMains = D.getElementsByClassName("sp-main");
    // (1 Dec 2026, "scrolling ... causes lag"): the cards skip being drawn while far off screen (content-visibility: auto), and the
    // browser says when one starts being drawn - only those are watched. Watching all 4,000+ cards made the browser check every one
    // of them in every frame of a scroll (the glide into SnakeList stuttered). Browsers without that signal watch them all, as before.
    var cvEv = io && "ContentVisibilityAutoStateChangeEvent" in window;
    if (cvEv) D.addEventListener("contentvisibilityautostatechange", function (e) {
      // (nothing inside the card is looked at here: a card far off screen is kept "light" - asking it for a part rebuilds it)
      var c = e.target; if (iconed.has(c) || !c.matches || !c.matches("#grid .card[data-id]")) return;
      if (e.skipped) io.unobserve(c); else io.observe(c);
    }, true);
    function scan(root) {
      root = root || D;
      // (v6.77, iPad lag) where the browser says when each card comes on screen, the whole list is looked through only once -
      // after that the cards are watched from that signal (and new cards get their icon from SL_CARD_HOOKS)
      if (io && !(cvEv && cardsScanned)) [].forEach.call(root.querySelectorAll ? root.querySelectorAll("#grid .card[data-id]") : [], function (c) {
        if (seenCards.has(c)) return; seenCards.add(c);
        // (a card already on screen when this first looks has sent its signal before anyone listened: it is watched now)
        if (!cvEv) { io.observe(c); return; }
        var r = c.getBoundingClientRect(); if (r.bottom > -800 && r.top < innerHeight + 800 && r.height) io.observe(c);
        cardsScanned = true;
      });
      // (v6.77, iPad lag) live lists kept by the browser - nothing is searched when there are none
      if (cpRows.length) [].forEach.call(D.querySelectorAll(".cp-row[data-sp] > b:first-of-type"), function (b) { addIcon(b, b.parentNode.getAttribute("data-sp")); });
      if (s3Names.length) [].forEach.call(s3Names, function (a) { var i = a.querySelector("i"); addIcon(a, slug(i ? i.textContent : a.textContent)); });
      if (spMains.length) { var sp = D.querySelector(".sp-main[data-id]"); if (sp) addIcon(sp.querySelector("h1"), sp.getAttribute("data-id")); }
    }
    spData().then(function () {
      scan(D);
      var t = 0, WANT = ".card[data-id], .cp-row, .sl3d-name, .sp-main";
      // (v6.77, iPad lag) only when something that wears an icon was added - not on every change while the list scrolls
      new MutationObserver(function (recs) {
        if (t) return;
        for (var i = 0; i < recs.length; i++) { var a = recs[i].addedNodes; for (var j = 0; j < a.length; j++) { var n = a[j]; if (n.nodeType === 1 && (n.matches(WANT) || n.querySelector(WANT))) { t = setTimeout(function () { t = 0; scan(D); }, 120); return; } } }
      }).observe(D.body, { childList: true, subtree: true });
    });
  }

  /* ================= "Show me": a tutorial-style pointer (a ring round the thing and a note beside it) ================= */
  var pt = null;
  XM.point = function (target, text, opt) {
    opt = opt || {};
    XM.unpoint();
    var el = typeof target === "string" ? D.querySelector(target) : target;
    if (!el) return false;
    try { el.scrollIntoView({ block: "center", behavior: RM.matches ? "auto" : "smooth" }); } catch (e) {}
    var ring = D.createElement("div"); ring.className = "xm-pt-ring"; ring.setAttribute("aria-hidden", "true");
    var bub = D.createElement("div"); bub.className = "xm-pt"; bub.setAttribute("role", "status");
    bub.innerHTML = '<i class="xm-pt-arrow" aria-hidden="true"></i>' + (opt.title ? "<b>" + esc(opt.title) + "</b>" : "") + "<p>" + esc(text) + '</p><button type="button" class="xm-pt-ok">Got it</button>';
    D.body.appendChild(ring); D.body.appendChild(bub);
    var cur = { el: el, ring: ring, bub: bub, raf: 0 };
    // v6.51 (Eduardo): a hint never sits on top of a 3D view or an open panel - it only shows while what it points
    // at can actually be seen (on screen and not under anything); otherwise it waits, hidden, until it can
    function seen(r) {
      var DE = D.documentElement;
      if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
      if ((DE.classList.contains("sl3d-lock") || D.querySelector(".sl3d-bd")) && !el.closest(".sl3d-bd, .sl3d")) return false;
      if (!D.elementsFromPoint) return true;
      var pts = [[.5, .5], [.25, .3], [.75, .3], [.25, .7], [.75, .7]];
      for (var i = 0; i < pts.length; i++) {
        var x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width * pts[i][0])), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height * pts[i][1]));
        var hs = D.elementsFromPoint(x, y), top = null;
        for (var j = 0; j < hs.length; j++) if (hs[j] !== ring && hs[j] !== bub && !bub.contains(hs[j])) { top = hs[j]; break; }
        // (the thing itself, a part of it, or - for a drawing that takes no taps - what it sits in, so nothing covers it)
        if (top && (top === el || el.contains(top) || top.contains(el))) return true;
      }
      return false;
    }
    function place() {
      if (pt !== cur) return;
      if (!el.isConnected) { XM.unpoint(); return; }
      var r = el.getBoundingClientRect(), pad = 6, vis = seen(r);
      ring.style.visibility = bub.style.visibility = vis ? "" : "hidden";
      if (!vis) { cur.raf = requestAnimationFrame(place); return; }
      ring.style.left = (r.left - pad) + "px"; ring.style.top = (r.top - pad) + "px"; ring.style.width = (r.width + pad * 2) + "px"; ring.style.height = (r.height + pad * 2) + "px";
      var bw = bub.offsetWidth, bh = bub.offsetHeight, vw = innerWidth, vh = innerHeight;
      var below = r.bottom + 14 + bh < vh - 8 || r.top - 14 - bh < 8;
      var x = Math.max(10, Math.min(vw - bw - 10, r.left + r.width / 2 - bw / 2)), y = below ? r.bottom + 14 : r.top - 14 - bh;
      bub.style.left = x + "px"; bub.style.top = Math.max(8, Math.min(vh - bh - 8, y)) + "px";
      bub.classList.toggle("up", !below);
      bub.querySelector(".xm-pt-arrow").style.left = Math.max(14, Math.min(bw - 14, r.left + r.width / 2 - x)) + "px";
      cur.raf = requestAnimationFrame(place);
    }
    pt = cur; place();
    bub.querySelector(".xm-pt-ok").onclick = XM.unpoint;
    cur.key = function (e) { if (e.key === "Escape") XM.unpoint(); };
    cur.down = function (e) { if (bub.contains(e.target)) return; if (el.contains(e.target)) setTimeout(XM.unpoint, 250); };
    D.addEventListener("keydown", cur.key, true); D.addEventListener("pointerdown", cur.down, true);
    if (opt.ms) cur.t = setTimeout(XM.unpoint, opt.ms);
    try { bub.querySelector(".xm-pt-ok").focus({ preventScroll: true }); } catch (e) {}
    return true;
  };
  XM.unpoint = function () {
    if (!pt) return; var c = pt; pt = null; cancelAnimationFrame(c.raf); clearTimeout(c.t);
    D.removeEventListener("keydown", c.key, true); D.removeEventListener("pointerdown", c.down, true);
    c.ring.remove(); c.bub.remove();
  };
  /* a short message at the bottom of the screen (with an optional button) */
  XM.toast = function (html, btn, fn, ms) {
    var old = D.getElementById("xm-toast"); if (old) old.remove();
    var t = D.createElement("div"); t.id = "xm-toast"; t.setAttribute("role", "status");
    t.innerHTML = '<span class="xm-t-msg">' + html + "</span>" + (btn ? '<button type="button" class="xm-t-go">' + esc(btn) + "</button>" : "") + '<button type="button" class="xm-t-x" aria-label="Close">&times;</button>';
    if (btn) t.querySelector(".xm-t-go").onclick = function () { t.remove(); fn && fn(); };
    t.querySelector(".xm-t-x").onclick = function () { t.remove(); };
    D.body.appendChild(t);
    setTimeout(function () { if (t.isConnected) { t.classList.add("xm-t-out"); setTimeout(function () { t.remove(); }, 400); } }, ms || 7000);
    return t;
  };

  /* ================= Christmas audio: the fireplace and the Christmas music, mixed together =================
     The music is real recorded performances of Christmas songs (Kevin MacLeod, incompetech.com, CC BY 4.0, and -
     since 2026-11-30 - three public-domain recordings by United States Air Force bands; see CREDITS.txt for every
     source and licence. Famous modern recordings such as "All I Want for Christmas Is You" are copyrighted and can't
     be used): a playlist that plays in order and repeats, streamed from christmas/music/ and loaded only when
     the music button is first pressed (nothing is preloaded). It goes through Web Audio, so its volume works on
     iPad / iPhone too (Safari ignores an audio element's own volume). The fire is made on the spot with Web Audio.
     The fire sits in the background and the music on top; each has its own volume. Volumes are kept in
     this browser (sl-xmas-audio); nothing ever starts playing by itself. window.SL_XMAS_AUDIO is for SnakeList's
     Settings: SL_XMAS_AUDIO.panel(el) puts the two volume controls into any element. */
  var AU = (function () {
    var st = { fire: false, music: false, fv: .7, mv: .6, away: false };
    try { var sv = JSON.parse(lsGet("sl-xmas-audio") || "{}"); if (sv.fv != null) st.fv = +sv.fv; if (sv.mv != null) st.mv = +sv.mv; } catch (e) {}
    var ctx = null, master = null, fireG = null, musicG = null, crT = 0, ls = [];
    function save() { lsSet("sl-xmas-audio", JSON.stringify({ fv: st.fv, mv: st.mv })); }
    function ac() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = .9;
      var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
      master.connect(comp); comp.connect(ctx.destination);
      fireG = ctx.createGain(); fireG.gain.value = 0; fireG.connect(master);
      musicG = ctx.createGain(); musicG.gain.value = 0; musicG.connect(master);
      // the fire: a low rumble of brown noise...
      var len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.2; }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520;
      src.connect(lp); lp.connect(fireG); src.start();
      return ctx;
    }
    function pop(vol) {
      var n = Math.floor(ctx.sampleRate * .03), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
      var s = ctx.createBufferSource(); s.buffer = b; var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1200 + Math.random() * 2000;
      var g = ctx.createGain(); g.gain.value = vol; s.connect(hp); hp.connect(g); g.connect(fireG); s.start();
    }
    function crackle() { if (!st.fire) return; pop(.3 + Math.random() * .45); crT = setTimeout(crackle, 180 + Math.random() * 900); }
    function fireLevel() { return st.fire ? st.fv * .32 * (st.away ? .45 : 1) : 0; }
    function musicLevel() { return st.music ? st.mv * .85 : 0; }
    function apply() { if (!ctx) return; fireG.gain.setTargetAtTime(fireLevel(), ctx.currentTime, .25); musicG.gain.setTargetAtTime(musicLevel(), ctx.currentTime, .15); }
    function emit() { ls.forEach(function (f) { try { f(st); } catch (e) {} }); }

    /* ---- the songs: recordings, one after another, then round again ---- */
    var SONGS = ["jingle-bells", "we-wish-you", "hark-the-herald", "deck-the-halls", "o-holy-night", "o-christmas-tree", "the-first-noel", "silent-night"];
    var el = null, song = 0, ext = null;
    function songUrl(i) {
      if (!ext) {
        var t = D.createElement("audio"), ua = navigator.userAgent, apple = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Firefox/.test(ua));
        ext = !apple && t.canPlayType && t.canPlayType('audio/webm; codecs="opus"') === "probably" ? "webm" : "m4a";
      }
      return asset("music/" + SONGS[i % SONGS.length] + "." + ext);
    }
    function player() {
      if (el) return el;
      el = new Audio(); el.preload = "none"; el.setAttribute("playsinline", "");
      function next() { song = (song + 1) % SONGS.length; el.src = songUrl(song); if (st.music) el.play().catch(function () {}); }
      el.addEventListener("ended", next);
      // a song that cannot be fetched: on to the next one (and stop after a whole round of failures)
      var fails = 0;
      el.addEventListener("error", function () { if (++fails >= SONGS.length) { fails = 0; api.setMusic(false); return; } next(); });
      el.addEventListener("playing", function () { fails = 0; });
      try { ctx.createMediaElementSource(el).connect(musicG); } catch (e) { el.volume = st.mv; }
      el.src = songUrl(song);
      return el;
    }
    function startMusic() { var pr = player().play(); if (pr && pr.catch) pr.catch(function (e) { if (e && e.name === "NotAllowedError") api.setMusic(false); }); }
    function stopMusic() { if (el) el.pause(); }
    XM.songs = function () { return { list: SONGS.slice(), now: song, src: el && el.currentSrc, paused: !el || el.paused }; };

    var api = {
      state: function () { return { fire: st.fire, music: st.music, fireVolume: st.fv, musicVolume: st.mv }; },
      setFire: function (on) {
        on = !!on; if (on === st.fire) return; if (on && !ac()) return;
        st.fire = on; clearTimeout(crT); if (on) crackle(); apply(); emit();
      },
      setMusic: function (on) {
        on = !!on; if (on === st.music) return; if (on && !ac()) return;
        st.music = on; if (on) startMusic(); else stopMusic(); apply(); emit();
      },
      toggleFire: function () { api.setFire(!st.fire); }, toggleMusic: function () { api.setMusic(!st.music); },
      setVolume: function (which, v) { v = Math.max(0, Math.min(1, +v)); if (which === "fire") st.fv = v; else st.mv = v; save(); apply(); emit(); },
      setAway: function (a) { st.away = !!a; apply(); },
      burst: function () { if (!st.fire || !ctx) return; for (var i = 0; i < 6; i++) setTimeout(function () { pop(.8); }, i * 90 + Math.random() * 60); },
      on: function (f) { ls.push(f); },
      /* the two volume controls (and on/off buttons) in any element - SnakeList's Settings can call this */
      panel: function (host, opt) {
        opt = opt || {};
        var w = D.createElement("div"); w.className = "xm-audio" + (opt.dark ? " xm-audio-dark" : "") + (opt.compact ? " xm-audio-compact" : "");
        w.innerHTML = [["music", "Christmas music", '<path d="M9 18V5l10-2v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="16.5" cy="16" r="2.6" fill="currentColor"/>'],
                       ["fire", "Fireplace", '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-8z" fill="currentColor"/>']].map(function (r) {
          return '<div class="xm-au-row" data-k="' + r[0] + '"><button type="button" class="xm-au-on" aria-pressed="false" aria-label="' + r[1] + ': on or off"><svg viewBox="0 0 24 24" aria-hidden="true">' + r[2] + '</svg></button>' +
            '<label><span>' + r[1] + '</span><input type="range" class="xm-vol" min="0" max="100" step="1" aria-label="' + r[1] + ' volume"></label></div>';
        }).join("");
        function sync() {
          [].forEach.call(w.querySelectorAll(".xm-au-row"), function (row) {
            var k = row.getAttribute("data-k"), on = k === "fire" ? st.fire : st.music, v = Math.round((k === "fire" ? st.fv : st.mv) * 100), inp = row.querySelector("input");
            row.querySelector(".xm-au-on").setAttribute("aria-pressed", String(on)); row.classList.toggle("on", on);
            if (D.activeElement !== inp) inp.value = v; inp.style.setProperty("--v", inp.value + "%");
          });
        }
        w.addEventListener("input", function (e) { var inp = e.target.closest(".xm-vol"); if (!inp) return; var k = inp.closest(".xm-au-row").getAttribute("data-k"); inp.style.setProperty("--v", inp.value + "%"); api.setVolume(k, inp.value / 100);
          if (!(k === "fire" ? st.fire : st.music) && +inp.value > 0) (k === "fire" ? api.setFire : api.setMusic)(true); });
        w.addEventListener("click", function (e) { var b = e.target.closest(".xm-au-on"); if (!b) return; var k = b.closest(".xm-au-row").getAttribute("data-k"); if (k === "fire") api.toggleFire(); else api.toggleMusic(); });
        api.on(sync); sync(); host.appendChild(w); return w;
      }
    };
    return api;
  })();
  window.SL_XMAS_AUDIO = XM.audio = AU;

  /* the Christmas music button, next to SnakeList's Settings (or, until there is a Settings button, at the end of the
     header's row of round buttons); a tap turns the music on or off and shows the two volume controls for a moment */
  var MUSIC_IC = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 18V5l10-2v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.7" fill="currentColor"/><circle cx="16.5" cy="16" r="2.7" fill="currentColor"/>' +
    '<path class="xm-mb-off" d="M3 3l18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var GEAR = "#sl-settings-btn, #settings-btn, [data-sl-settings], .sl-settings-btn, .settings-btn";
  function musicBtn() {
    var row = D.querySelector(".hdr-actions"); if (!row) return false;
    var b = D.getElementById("xm-music-btn");
    if (!b) {
      b = D.createElement("button"); b.type = "button"; b.id = "xm-music-btn"; b.className = "theme-btn xm-music-btn"; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", "Christmas music");
      b.innerHTML = MUSIC_IC;
      b.addEventListener("click", function () { AU.toggleMusic(); popAudio(b); });
      AU.on(function (s) { b.setAttribute("aria-pressed", String(s.music)); b.classList.toggle("on", s.music); });
    }
    var gear = row.querySelector(GEAR) || D.querySelector(GEAR), anchor = gear || D.getElementById("theme-btn");
    if (anchor && anchor.parentNode && b.nextSibling !== anchor) anchor.parentNode.insertBefore(b, anchor);
    else if (!b.parentNode) row.appendChild(b);
    return true;
  }
  var pop = null, popT = 0;
  function popAudio(anchor) {
    if (!pop) {
      pop = D.createElement("div"); pop.className = "xm-aupop"; pop.setAttribute("role", "group"); pop.setAttribute("aria-label", "Christmas audio volume");
      AU.panel(pop); D.body.appendChild(pop);
      pop.addEventListener("pointerenter", function () { clearTimeout(popT); });
      pop.addEventListener("pointerleave", function () { popT = setTimeout(hidePop, 1600); });
      pop.addEventListener("focusin", function () { clearTimeout(popT); });
      D.addEventListener("pointerdown", function (e) { if (pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest("#xm-music-btn")) hidePop(); }, true);
    }
    var r = anchor.getBoundingClientRect();
    pop.hidden = false;
    pop.style.top = (r.bottom + 8 + scrollY) + "px";
    pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.right - pop.offsetWidth)) + "px";
    clearTimeout(popT); popT = setTimeout(hidePop, 4500);
  }
  function hidePop() { if (pop) pop.hidden = true; }
  /* SnakeList's Settings panel (when there is one): the Christmas audio controls go in, under its audio part */
  function settingsHook() {
    function add(panel) {
      if (!panel || panel.querySelector(".xm-set-audio")) return;
      var sec = D.createElement("section"); sec.className = "xm-set-audio";
      sec.innerHTML = "<h3>Christmas audio</h3>";
      AU.panel(sec);
      // the season announcement ("Christmas Isn't Over Yet!"), still there after it was dismissed (it never pops up again by itself)
      if (window.SL_ANN && window.SL_ANN.openable()) {
        var nb = D.createElement("button"); nb.type = "button"; nb.className = "xm-set-news"; nb.textContent = window.SL_ANN.label();
        nb.addEventListener("click", function () { var x = D.querySelector("#sl-settings .sl-aclose"); if (x) x.click(); setTimeout(window.SL_ANN.open, 150); });
        sec.appendChild(nb);
      }
      var audio = panel.querySelector('[data-section="audio"], [data-sl-settings-section="audio"], .sl-set-audio, #sl-settings-audio');
      (audio || panel).appendChild(sec);
    }
    D.addEventListener("sl-settings-open", function (e) { add((e && e.detail && e.detail.panel) || D.getElementById("sl-settings")); });
    new MutationObserver(function () { var p = D.getElementById("sl-settings"); if (p) add(p); if (!D.getElementById("xm-music-btn") || (D.querySelector(GEAR) && D.getElementById("xm-music-btn").nextSibling !== D.querySelector(GEAR))) musicBtn(); })
      .observe(D.body, { childList: true, subtree: true });
    var p0 = D.getElementById("sl-settings"); if (p0) add(p0);
  }

  /* ================= "Christmas Isn't Over Yet!" - the season announcement, once per visitor =================
     (Eduardo, 28 Dec 2026, docs/requests/2026-12-28/01-christmas-newyear-announcement.md) It replaces the Christmas Day
     "Merry Christmas from SnakeList!" welcome: Christmas carries on, combined with New Year 2027, until Three Kings Day.
       * ONCE PER VISITOR: a stable id (ANN_ID). Shown = remembered at once (localStorage "sl-ann:<id>" = "seen|<ms>", then
         "dismissed|<ms>" or "explored|<ms>"), so a refresh, another tab, a language change, coming back to the homepage, a
         closed and reopened browser or the next day never brings it back by itself. Signed in, the ids also go to the account
         (prefs/{uid}.cursor.p "ann", events/cursor.js - the same place as the language), and an id the account has counts
         as seen on any device of that account. Cleared storage on a signed-out device is a new visitor: nothing can tell.
       * WHEN: from 26 December to 31 December (the New Year countdown, stage "ny-countdown" of events/countdown.js - midnight
         in the visitor's own time zone, = Europe/Lisbon for a visitor in Portugal). On 1 January the New Year celebration has
         the stage to itself (events/season.js, its own saved state sl-season:seen:newyear2027); from 2 January the words
         ("the upcoming New Year celebration") would no longer be true, so it never comes up by itself - it can still be
         opened from the Events window and the season row under the countdown until the end of 6 January.
       * PROMPTLY, NEVER OVER SOMETHING: this file is loaded in the page's head (tools/xmas_loader.js), the panel is HTML + one
         small inline SVG (no image request, no canvas). It shows as soon as the opening has finished and you are in the list
         (SL_canPrompt: no other pop-up, not typing, not on the map / quiz / camera / sightings tab, no 3D viewer, no panel or
         species page, no tutorial, no click or scroll in the last moment) and never while a New Year moment plays. If you
         have already started using SnakeList (a click on the list, a tab, a card), it waits for the next visit (G33, 4 Dec).
       * Words: English + hand-written translations (ANN_TR) for the languages below; any other language is left to the page's
         Google translation. Reduced motion: no twinkle, no bloom - a still picture. */
  var ANN_ID = "xmas-extended-2027", AKEY = "sl-ann:" + ANN_ID, annOpen = false;
  var ANN_EN = { t: "Christmas Isn't Over Yet!", p1: "SnakeList has decided to keep the Christmas celebration going! From now until Three Kings Day on January 6, we're combining the magic of Christmas with the excitement of New Year 2027.",
    p2: "Enjoy Christmas decorations, festive activities, and the upcoming New Year celebration, featuring a special fireworks animation and the transformation from 2026 to 2027!", b: "Explore the Celebrations", x: "Close" };
  var ANN_TR = {
    "pt-PT": { t: "O Natal ainda não acabou!", p1: "O SnakeList decidiu prolongar a celebração do Natal! Daqui até ao Dia de Reis, a 6 de janeiro, juntamos a magia do Natal à emoção do Ano Novo 2027.",
      p2: "Aproveite as decorações de Natal, as atividades festivas e a próxima celebração de Ano Novo, com uma animação especial de fogo de artifício e a transformação de 2026 em 2027!", b: "Explorar as celebrações", x: "Fechar" },
    pt: { t: "O Natal ainda não acabou!", p1: "O SnakeList decidiu manter a comemoração de Natal! De agora até o Dia de Reis, em 6 de janeiro, vamos unir a magia do Natal à empolgação do Ano Novo de 2027.",
      p2: "Aproveite as decorações de Natal, as atividades festivas e a próxima comemoração de Ano Novo, com uma animação especial de fogos de artifício e a transformação de 2026 em 2027!", b: "Explorar as comemorações", x: "Fechar" },
    es: { t: "¡La Navidad aún no ha terminado!", p1: "¡SnakeList ha decidido alargar la celebración de la Navidad! Desde hoy hasta el Día de Reyes, el 6 de enero, unimos la magia de la Navidad con la emoción del Año Nuevo 2027.",
      p2: "Disfruta de los adornos navideños, las actividades festivas y la próxima celebración de Año Nuevo, con una animación especial de fuegos artificiales y la transformación de 2026 en 2027.", b: "Explorar las celebraciones", x: "Cerrar" },
    ca: { t: "El Nadal encara no s'ha acabat!", p1: "SnakeList ha decidit allargar la celebració del Nadal! Des d'ara fins al dia de Reis, el 6 de gener, unim la màgia del Nadal amb la il·lusió de l'Any Nou 2027.",
      p2: "Gaudeix dels guarniments de Nadal, de les activitats festives i de la propera celebració de Cap d'Any, amb una animació especial de focs artificials i la transformació del 2026 en el 2027!", b: "Descobreix les celebracions", x: "Tanca" },
    gl: { t: "O Nadal aínda non rematou!", p1: "SnakeList decidiu prolongar a celebración do Nadal! Desde agora ata o Día de Reis, o 6 de xaneiro, xuntamos a maxia do Nadal coa ilusión do Aninovo 2027.",
      p2: "Goza das decoracións de Nadal, das actividades festivas e da próxima celebración de Aninovo, cunha animación especial de fogos de artificio e a transformación de 2026 en 2027!", b: "Descubrir as celebracións", x: "Pechar" },
    fr: { t: "Noël n'est pas encore fini\u00a0!", p1: "SnakeList a décidé de prolonger la fête de Noël\u00a0! D'ici l'Épiphanie, le 6 janvier, nous réunissons la magie de Noël et l'effervescence du Nouvel An 2027.",
      p2: "Profitez des décorations de Noël, des activités festives et de la prochaine célébration du Nouvel An, avec une animation spéciale de feux d'artifice et la transformation de 2026 en 2027\u00a0!", b: "Découvrir les festivités", x: "Fermer" },
    de: { t: "Weihnachten ist noch nicht vorbei!", p1: "SnakeList feiert Weihnachten einfach weiter! Von jetzt an bis zum Dreikönigstag am 6.\u00a0Januar verbinden wir den Zauber von Weihnachten mit der Vorfreude auf das neue Jahr 2027.",
      p2: "Genieße die Weihnachtsdekoration, festliche Aktivitäten und die bevorstehende Neujahrsfeier mit einer besonderen Feuerwerksanimation und der Verwandlung von 2026 in 2027!", b: "Feierlichkeiten entdecken", x: "Schließen" },
    it: { t: "Il Natale non è ancora finito!", p1: "SnakeList ha deciso di prolungare la festa di Natale! Da oggi fino all'Epifania, il 6 gennaio, uniamo la magia del Natale all'emozione del Capodanno 2027.",
      p2: "Goditi le decorazioni natalizie, le attività di festa e l'imminente celebrazione di Capodanno, con una speciale animazione di fuochi d'artificio e la trasformazione dal 2026 al 2027!", b: "Scopri i festeggiamenti", x: "Chiudi" },
    nl: { t: "Kerst is nog niet voorbij!", p1: "SnakeList viert Kerstmis gewoon nog even door! Van nu tot Driekoningen op 6 januari combineren we de magie van Kerstmis met de feestvreugde van Nieuwjaar 2027.",
      p2: "Geniet van de kerstversiering, feestelijke activiteiten en het komende nieuwjaarsfeest, met een speciale vuurwerkanimatie en de overgang van 2026 naar 2027!", b: "Ontdek de feestelijkheden", x: "Sluiten" },
    da: { t: "Julen er ikke slut endnu!", p1: "SnakeList har besluttet at holde julefejringen i gang! Fra nu og frem til helligtrekonger den 6. januar kombinerer vi julens magi med glæden ved nytåret 2027.",
      p2: "Nyd julepynten, de festlige aktiviteter og den kommende nytårsfejring med en særlig fyrværkerianimation og forvandlingen fra 2026 til 2027!", b: "Udforsk festlighederne", x: "Luk" },
    no: { t: "Julen er ikke over ennå!", p1: "SnakeList har bestemt seg for å fortsette julefeiringen! Fra nå og frem til trettendedag jul den 6. januar kombinerer vi julens magi med spenningen rundt nyttåret 2027.",
      p2: "Kos deg med julepynten, de festlige aktivitetene og den kommende nyttårsfeiringen, med en egen fyrverkerianimasjon og forvandlingen fra 2026 til 2027!", b: "Utforsk feiringen", x: "Lukk" },
    sv: { t: "Julen är inte över än!", p1: "SnakeList har bestämt sig för att fortsätta fira jul! Från nu fram till trettondedag jul den 6 januari förenar vi julens magi med förväntan inför nyåret 2027.",
      p2: "Njut av juldekorationer, festliga aktiviteter och det kommande nyårsfirandet, med en särskild fyrverkerianimation och förvandlingen från 2026 till 2027!", b: "Utforska firandet", x: "Stäng" },
    fi: { t: "Joulu ei ole vielä ohi!", p1: "SnakeList päätti jatkaa joulun juhlintaa! Nyt aina loppiaiseen 6. tammikuuta asti yhdistämme joulun taian ja uuden vuoden 2027 jännityksen.",
      p2: "Nauti jouluisista koristeista, juhlavista aktiviteeteista ja tulevasta uudenvuoden juhlasta, jossa on erityinen ilotulitusanimaatio ja vuoden 2026 muuttuminen vuodeksi 2027!", b: "Tutustu juhlintaan", x: "Sulje" },
    pl: { t: "Święta jeszcze się nie skończyły!", p1: "SnakeList postanowił przedłużyć świętowanie Bożego Narodzenia! Od teraz aż do Święta Trzech Króli, 6 stycznia, łączymy magię świąt z radością Nowego Roku 2027.",
      p2: "Ciesz się świątecznymi dekoracjami, zabawami i nadchodzącym świętowaniem Nowego Roku – ze specjalną animacją fajerwerków i przemianą 2026 w 2027!", b: "Odkryj świętowanie", x: "Zamknij" },
    cs: { t: "Vánoce ještě nekončí!", p1: "SnakeList se rozhodl vánoční oslavy prodloužit! Od teď až do Tří králů 6. ledna spojujeme kouzlo Vánoc s nadšením z nového roku 2027.",
      p2: "Užijte si vánoční výzdobu, sváteční aktivity a blížící se novoroční oslavu se speciální animací ohňostroje a proměnou roku 2026 v rok 2027!", b: "Prozkoumat oslavy", x: "Zavřít" },
    hu: { t: "Még nincs vége a karácsonynak!", p1: "A SnakeList úgy döntött, hogy folytatja a karácsonyi ünneplést! Mostantól egészen vízkeresztig, január 6-ig összekötjük a karácsony varázsát a 2027-es új év izgalmával.",
      p2: "Élvezd a karácsonyi díszeket, az ünnepi programokat és a közelgő újévi ünnepséget, különleges tűzijáték-animációval és 2026 átváltozásával 2027-té!", b: "Fedezd fel az ünnepeket", x: "Bezárás" },
    ro: { t: "Crăciunul nu s-a terminat încă!", p1: "SnakeList a decis să prelungească sărbătoarea Crăciunului! De acum până la Bobotează, pe 6 ianuarie, îmbinăm magia Crăciunului cu entuziasmul Anului Nou 2027.",
      p2: "Bucură-te de decorațiunile de Crăciun, de activitățile festive și de apropiata sărbătoare de Anul Nou, cu o animație specială de artificii și transformarea lui 2026 în 2027!", b: "Descoperă sărbătorile", x: "Închide" },
    el: { t: "Τα Χριστούγεννα δεν τελείωσαν ακόμα!", p1: "Το SnakeList αποφάσισε να συνεχίσει τη γιορτή των Χριστουγέννων! Από τώρα μέχρι τα Θεοφάνια, στις 6 Ιανουαρίου, ενώνουμε τη μαγεία των Χριστουγέννων με τον ενθουσιασμό της Πρωτοχρονιάς του 2027.",
      p2: "Απολαύστε τον χριστουγεννιάτικο στολισμό, τις γιορτινές δραστηριότητες και την επερχόμενη γιορτή της Πρωτοχρονιάς, με ένα ειδικό κινούμενο σχέδιο πυροτεχνημάτων και τη μετάβαση από το 2026 στο 2027!", b: "Εξερευνήστε τις γιορτές", x: "Κλείσιμο" },
    tr: { t: "Noel henüz bitmedi!", p1: "SnakeList, Noel kutlamasını uzatmaya karar verdi! Şu andan 6 Ocak'taki Üç Kral Günü'ne kadar Noel'in büyüsünü 2027 Yeni Yıl heyecanıyla birleştiriyoruz.",
      p2: "Noel süslemelerinin, şenlikli etkinliklerin ve yaklaşan Yeni Yıl kutlamasının tadını çıkarın: özel bir havai fişek animasyonu ve 2026'dan 2027'ye dönüşüm sizi bekliyor!", b: "Kutlamaları keşfedin", x: "Kapat" },
    ru: { t: "Рождество ещё не закончилось!", p1: "SnakeList решил продлить рождественский праздник! С этого дня и до Дня трёх королей 6 января мы объединяем волшебство Рождества и радостное ожидание Нового 2027 года.",
      p2: "Наслаждайтесь рождественскими украшениями, праздничными занятиями и предстоящим празднованием Нового года — со специальной анимацией фейерверка и превращением 2026 в 2027!", b: "Открыть праздничные события", x: "Закрыть" },
    uk: { t: "Різдво ще не закінчилося!", p1: "SnakeList вирішив продовжити різдвяне свято! Відтепер і до Дня трьох королів 6 січня ми поєднуємо чарівність Різдва з радісним очікуванням Нового 2027 року.",
      p2: "Насолоджуйтеся різдвяними прикрасами, святковими заходами та майбутнім святкуванням Нового року — зі спеціальною анімацією феєрверку та перетворенням 2026 на 2027!", b: "Переглянути святкування", x: "Закрити" },
    ar: { t: "عيد الميلاد لم ينتهِ بعد!", p1: "قرّر SnakeList تمديد احتفالات عيد الميلاد! من الآن وحتى عيد الملوك الثلاثة في 6 يناير، نجمع بين سحر عيد الميلاد وحماس العام الجديد 2027.",
      p2: "استمتع بزينة عيد الميلاد والأنشطة الاحتفالية واحتفال رأس السنة القادم، مع رسوم متحركة خاصة للألعاب النارية والتحوّل من 2026 إلى 2027!", b: "استكشف الاحتفالات", x: "إغلاق" },
    iw: { t: "חג המולד עוד לא נגמר!", p1: "SnakeList החליטה להמשיך את חגיגות חג המולד! מעכשיו ועד חג שלושת המלכים ב־6 בינואר, אנחנו משלבים את קסם חג המולד עם ההתרגשות של השנה החדשה 2027.",
      p2: "תיהנו מקישוטי חג המולד, מפעילויות חגיגיות ומחגיגת השנה החדשה הקרבה, עם אנימציית זיקוקים מיוחדת והמעבר מ־2026 ל־2027!", b: "גלו את החגיגות", x: "סגירה" },
    hi: { t: "क्रिसमस अभी ख़त्म नहीं हुआ है!", p1: "SnakeList ने क्रिसमस का जश्न जारी रखने का फ़ैसला किया है! अभी से 6 जनवरी को थ्री किंग्स डे तक, हम क्रिसमस के जादू को नए साल 2027 के उत्साह के साथ जोड़ रहे हैं।",
      p2: "क्रिसमस की सजावट, त्योहार की गतिविधियों और आने वाले नए साल के जश्न का आनंद लें, जिसमें आतिशबाज़ी का ख़ास एनिमेशन और 2026 से 2027 में बदलाव शामिल है!", b: "जश्न देखें", x: "बंद करें" },
    id: { t: "Natal belum berakhir!", p1: "SnakeList memutuskan untuk melanjutkan perayaan Natal! Mulai sekarang hingga Hari Tiga Raja pada 6 Januari, kami memadukan keajaiban Natal dengan semarak Tahun Baru 2027.",
      p2: "Nikmati dekorasi Natal, aktivitas meriah, dan perayaan Tahun Baru yang akan datang, lengkap dengan animasi kembang api istimewa dan perubahan dari 2026 ke 2027!", b: "Jelajahi perayaannya", x: "Tutup" },
    vi: { t: "Giáng sinh vẫn chưa kết thúc!", p1: "SnakeList quyết định kéo dài lễ Giáng sinh! Từ bây giờ đến Lễ Ba Vua ngày 6 tháng 1, chúng tôi kết hợp điều kỳ diệu của Giáng sinh với niềm háo hức chào đón Năm mới 2027.",
      p2: "Hãy tận hưởng đồ trang trí Giáng sinh, các hoạt động lễ hội và lễ đón Năm mới sắp tới, với hoạt ảnh pháo hoa đặc biệt và khoảnh khắc 2026 chuyển sang 2027!", b: "Khám phá các lễ hội", x: "Đóng" },
    ja: { t: "クリスマスはまだ終わりません！", p1: "SnakeListはクリスマスのお祝いを延長することにしました！今日から1月6日の公現祭（三王の日）まで、クリスマスの魔法と2027年の新年のわくわく感をひとつにしてお届けします。",
      p2: "クリスマスの飾り付けや季節のアクティビティ、そして特別な花火アニメーションと2026年から2027年への変化が楽しめる新年のお祝いをお楽しみください！", b: "お祝いを見てみる", x: "閉じる" },
    ko: { t: "크리스마스는 아직 끝나지 않았어요!", p1: "SnakeList가 크리스마스 축하를 이어 가기로 했어요! 지금부터 1월 6일 주현절(삼왕의 날)까지 크리스마스의 마법과 2027년 새해의 설렘을 함께 즐겨 보세요.",
      p2: "크리스마스 장식과 축제 활동, 그리고 특별한 불꽃놀이 애니메이션과 2026년에서 2027년으로 바뀌는 순간을 담은 다가오는 새해 축하 행사를 즐겨 보세요!", b: "축하 행사 둘러보기", x: "닫기" },
    "zh-CN": { t: "圣诞节还没结束！", p1: "SnakeList 决定延长圣诞庆祝活动！从现在到 1 月 6 日的三王节，我们将圣诞节的魔力与 2027 新年的喜悦融为一体。",
      p2: "欢迎欣赏圣诞装饰、参与节日活动，并期待即将到来的新年庆典——特别的烟花动画，以及从 2026 到 2027 的跨年变换！", b: "探索庆祝活动", x: "关闭" },
    "zh-TW": { t: "聖誕節還沒結束！", p1: "SnakeList 決定延長聖誕慶祝活動！從現在到 1 月 6 日的三王節，我們將聖誕節的魔力與 2027 新年的喜悅融為一體。",
      p2: "歡迎欣賞聖誕裝飾、參與節慶活動，並期待即將到來的新年慶典——特別的煙火動畫，以及從 2026 到 2027 的跨年變換！", b: "探索慶祝活動", x: "關閉" }
  };
  function annLang() { try { return (window.SL_LANG && SL_LANG.code && SL_LANG.code()) || "en"; } catch (e) { return "en"; } }
  // the words for the language on screen: { w: words, own: true when they are hand-written (then Google's translation leaves them alone) }
  function annWords(l) { l = l || annLang(); if (/^en\b/i.test(l)) return { w: ANN_EN, own: true, l: "en" }; var w = ANN_TR[l] || ANN_TR[String(l).split("-")[0]]; return w ? { w: w, own: true, l: l } : { w: ANN_EN, own: false, l: "en" }; }
  /* ---- what is remembered ---- */
  function annGet() { var v = lsGet(AKEY); if (v) return v; try { return sessionStorage.getItem(AKEY); } catch (e) { return null; } }
  function annSet(how) {
    var v = how + "|" + Date.now(); lsSet(AKEY, v);
    if (lsGet(AKEY) !== v) { try { sessionStorage.setItem(AKEY, v); } catch (e) {} }   // (no localStorage - an embedded preview: at least this visit)
    try { var C = window.SL_EVENTS && window.SL_EVENTS.cursor; if (C && C.syncTap) C.syncTap(); } catch (e) {}   // signed in: to the account too
  }
  // the account side (events/cursor.js reads and writes these with the account's preferences; nothing here talks to Firebase)
  var annAcct = { checked: null };
  window.SL_ANN_PREF = {
    // the announcement ids seen on this device, as "id,id" (for the account)
    get: function () { var ids = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf("sl-ann:") === 0) ids.push(k.slice(7)); } } catch (e) {} if (annGet() && ids.indexOf(ANN_ID) < 0) ids.push(ANN_ID); return ids.sort().join(","); },
    // the account's ids: each one counts as seen here; true when this device knows one the account does not (then cursor.js saves)
    fromAccount: function (s, uid) {
      var acc = String(s || "").split(",").filter(Boolean), mine = this.get().split(",").filter(Boolean);
      acc.forEach(function (id) { if (/^[a-z0-9-]{1,40}$/.test(id) && !lsGet("sl-ann:" + id)) lsSet("sl-ann:" + id, "account|" + Date.now()); });
      annAcct.checked = uid || "?";
      return mine.some(function (id) { return acc.indexOf(id) < 0; });
    },
    checked: function (uid) { annAcct.checked = uid || "?"; }
  };
  function annSeen() { return !!annGet(); }
  function annEligible() {
    var EV = window.SL_EVENTS; if (!EV || !EV.seasonStage || !EV.time) return null;   // (not known yet)
    var x = EV.seasonStage(EV.time.display());
    return !!x && x.stage === "ny-countdown" && x.year === 2027;
  }
  // may it still be opened by hand (Events)? while Christmas is on: 26 December to the end of 6 January
  function annOpenable() { var EV = window.SL_EVENTS, x = EV && EV.seasonStage && EV.time ? EV.seasonStage(EV.time.display()) : null; return !!x && /^(ny|kings)-/.test(x.stage) && x.year === 2027; }
  function visible(el) { if (!el || el.hidden || el.closest("[hidden]")) return false; var cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < .05) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function othersOpen() {
    if (visible(D.querySelector(".tour-callout")) || visible(D.querySelector("#sl-level.open")) || visible(D.querySelector("#wn-sheet.open"))) return true;
    var ds = D.querySelectorAll('[role="dialog"][aria-modal="true"]');
    for (var i = 0; i < ds.length; i++) if (ds[i].id !== "sl-ann" && visible(ds[i])) return true;
    var c = D.documentElement.classList;
    if (c.contains("sl3d-lock") || c.contains("sl-achdlg-on") || c.contains("sl-level-lock") || c.contains("sl-modal-on") || (window.SL_LAYERS && window.SL_LAYERS().length > 0)) return true;
    // a New Year moment (events/season.js) playing or offered, the Cabin, the map / quiz, a species page
    if (D.querySelector(".sn-ov, .sn-inv, .sn-ten:not(.sn-ten-small), .sl-ny-cel, .sl-nyl-layer, .sl3d-open, .sl3d-ov:not([hidden])")) return true;
    if (D.body && (D.body.classList.contains("xm-cabin-on") || D.body.classList.contains("map-full"))) return true;
    var at = D.querySelector(".tab-btn.active"); if (at && !/^tab-(guide|wish|follow)$/.test(at.id)) return true;
    return !!D.querySelector("#sp-page:not([hidden]), .sp-page.open, .sp-sheet.open, #sp-info.open, .species-page.open");
  }
  // G33 (4 Dec 2026, one entry flow): part of ENTERING SnakeList, never something that turns up later over what you are doing.
  // Put off to the next visit (not remembered as seen) when the decorations only arrived mid-visit, or when by the time it could
  // show you have already started doing something in SnakeList (the first-visit level choice, tutorial, cookie question and
  // What's new are part of entering, so taps there do not count).
  var ONBOARD = "#tour-layer, .tour-callout, #sl-level, #wn-sheet, #sl-welcome, .ck-bar, #intro, #sl-hero, .sl-nudge, .keep-nudge, #sl-ann";
  var lateLoad = !!(window.__introDone && window.__heroEntered), acted = false;
  function inList() { var h = D.getElementById("sl-hero"); return !!window.__introDone && (!h || h.hidden || !!window.__heroEntered); }
  D.addEventListener("pointerdown", function (e) { if (e.isTrusted && !annOpen && inList() && e.target && e.target.closest && e.target.closest("button, a[href], [role=button], [role=tab], summary, input, select, .card") && !e.target.closest(ONBOARD)) acted = true; }, true);
  D.addEventListener("keydown", function (e) { var a = D.activeElement; if (e.isTrusted && !annOpen && inList() && (e.key === "Enter" || e.key === " ") && a && a !== D.body && !a.closest(ONBOARD)) acted = true; }, true);
  function introOver() {
    var de = D.documentElement, intro = D.getElementById("intro");
    if (!window.__introDone || de.classList.contains("sl-intro-lock")) return false;
    if (intro && !intro.hidden && !intro.classList.contains("intro-gone")) return false;
    if ((window.SL_INTRO_ON ? window.SL_INTRO_ON() : D.querySelector(".sl-root.intro-on"))) return false;
    var h = D.getElementById("sl-hero");
    return !h || h.hidden || !!window.__heroEntered;
  }
  var annT = 0;
  function welcome() {
    if (XM.kind !== "xm-app" || annSeen() || lateLoad) return;
    var html = D.documentElement, tries = 0, t0 = Date.now(), wnHooked = false;
    // the automatic "What's new" sheet stays away on the announcement's visit (one pop-up, not two in a row)
    function quietNews() {
      var wn = D.getElementById("wn-sheet"); if (!wn || wnHooked) return; wnHooked = true;
      var auto = function () { return wn.classList.contains("open") && !wn.classList.contains("wn-v") && (D.getElementById("wn-x") || {}).hidden && /What's new/.test((D.getElementById("wn-h") || {}).textContent || ""); };
      var userAsked = false;
      D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".sl-ver, #updates-btn, #wn-all")) userAsked = true; }, true);
      new MutationObserver(function () { if (!userAsked && annEligible() && !annSeen() && auto()) wn.classList.remove("open"); }).observe(wn, { attributes: true, attributeFilter: ["class"] });
      if (auto()) wn.classList.remove("open");
    }
    var orig = window.SL_canPrompt;
    if (orig && !orig.__ann) { window.SL_canPrompt = function () { return !annOpen && orig.apply(this, arguments); }; window.SL_canPrompt.__ann = 1; }
    (function wait() {
      annT = 0;
      if (annSeen()) return;
      var el = annEligible();
      if (el === false) return;                                  // (not the announcement's days: nothing to wait for)
      if (el === true) { if (!html.classList.contains("xm-welcome-visit")) html.classList.add("xm-welcome-visit"); quietNews(); }   // (only when missing: classList.add of a class already there still counts as a change, and woke the page's class watchers 4 times a second)
      if (introOver() && /(^|\s)(sl-achdlg-on|sl3d-lock)(\s|$)/.test(html.className)) acted = true;
      if (window.SL_CAME_BACK) acted = true;   // (back from a species / family / place page: the visitor is in the middle of their visit)
      if (acted) { html.classList.remove("xm-welcome-visit"); return; }   // (you are already using SnakeList: next visit)
      // signed in: the account's answer first (a few seconds at most), so another device's "seen" counts
      var EV = window.SL_EVENTS, u = EV && EV.user && EV.user(), acctWait = u && annAcct.checked !== u.uid && Date.now() - t0 < 6000;
      var turn = !window.SL_canPrompt || window.SL_canPrompt(null, true);
      if (el === true && !acctWait && introOver() && turn && !othersOpen()) { if (++tries >= 2) return annShow(true); } else tries = 0;
      annT = setTimeout(wait, 250);
    })();
  }
  /* ---- the picture: SnakeList green into a soft midnight blue, warm lights along the top, evergreen boughs, a few snowflakes,
     three small fireworks (gold and silver) and fine stars - one inline SVG, drawn once ---- */
  function annBough(x, y, rot, s, flip) {
    var n = "", k, len, a;
    for (k = 0; k <= 16; k++) {
      var t = k / 16, px = 8 + 150 * t, py = 6 * Math.sin(t * 3.1);
      len = 22 - 12 * t;
      for (var j = 0; j < 2; j++) { a = (j ? 1 : -1) * (0.95 + (k % 3) * 0.12) - 0.25; n += "M" + px.toFixed(1) + " " + py.toFixed(1) + "l" + (Math.cos(a) * len * 0.5 + 4).toFixed(1) + " " + (Math.sin(a) * len).toFixed(1); }
    }
    return '<g transform="translate(' + x + " " + y + ") rotate(" + rot + ") scale(" + (flip ? -s : s) + " " + s + ')">' +
      '<path d="M0 0Q80 10 160 2" stroke="#5a3d27" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="' + n + '" stroke="#1d5a3a" stroke-width="3.4" stroke-linecap="round" fill="none"/>' +
      '<path d="' + n + '" stroke="#2f7d50" stroke-width="2" stroke-linecap="round" fill="none" transform="translate(1.5 -1)"/>' +
      '<path d="' + n + '" stroke="#5aa874" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".75" transform="translate(2.5 -2)"/></g>';
  }
  function annFlake(x, y, r, o) {
    var arm = "M0 0V-" + r + "M0 -" + (r * .62).toFixed(1) + "l-" + (r * .26).toFixed(1) + " -" + (r * .24).toFixed(1) + "M0 -" + (r * .62).toFixed(1) + "l" + (r * .26).toFixed(1) + " -" + (r * .24).toFixed(1), g = "";
    for (var i = 0; i < 6; i++) g += '<path d="' + arm + '" transform="rotate(' + i * 60 + ')"/>';
    return '<g class="sa-fl" transform="translate(' + x + " " + y + ')" stroke="#fff" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="' + o + '">' + g + "</g>";
  }
  function annBurst(cls, x, y, r, c1, c2) {
    var s = "", i, a, n = 14;
    for (i = 0; i < n; i++) { a = i / n * 6.2832; var r0 = r * .28, r1 = r * (i % 2 ? .82 : 1);
      s += '<path d="M' + (Math.cos(a) * r0).toFixed(1) + " " + (Math.sin(a) * r0).toFixed(1) + "L" + (Math.cos(a) * r1).toFixed(1) + " " + (Math.sin(a) * r1).toFixed(1) + '"/>' +
        '<circle cx="' + (Math.cos(a) * (r1 + 3)).toFixed(1) + '" cy="' + (Math.sin(a) * (r1 + 3)).toFixed(1) + '" r="1.3" fill="' + c2 + '" stroke="none"/>'; }
    return '<g transform="translate(' + x + " " + y + ')"><g class="sa-bu ' + cls + '" stroke="' + c1 + '" stroke-width="1.4" stroke-linecap="round" fill="none">' + s + '<circle r="2.2" fill="' + c2 + '" stroke="none"/></g></g>';
  }
  var annArt = null;
  function annSvg() {
    if (annArt) return annArt;
    var lights = "", wire = "M-10 6", i, gap = 64, BC = ["#FFE3A6", "#F4C86A", "#FFF1D2", "#E9B95C"];
    for (i = 0; i < 11; i++) wire += "Q" + (i * gap + gap / 2 - 10) + " 30 " + (i * gap + gap - 10) + " 6";
    for (i = 0; i < 20; i++) { var bx = i * gap / 2 + gap / 4 - 10, t = ((bx + 10) % gap) / gap, by = 6 + 24 * 2 * t * (1 - t) * 1.98;
      lights += '<g transform="translate(' + bx.toFixed(1) + " " + by.toFixed(1) + ')"><circle class="sa-gl' + (i % 3 === 1 ? " sa-tw" : i % 3 === 2 ? " sa-tw sa-tw2" : "") + '" cy="7" r="10" fill="url(#sa-glow)"/>' +
        '<rect x="-1.8" y="-1" width="3.6" height="3.4" rx="1" fill="#3a3a2c"/><path d="M0 2.2c2.8 0 3.8 3.2 3.8 5.6S2 12.6 0 12.6-3.8 10.2-3.8 7.8-2.8 2.2 0 2.2z" fill="' + BC[i % 4] + '"/></g>'; }
    var stars = "", r = 11;
    function rnd() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    for (i = 0; i < 26; i++) { var sx = 300 + rnd() * 300, sy = 34 + rnd() * 96; stars += '<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="' + (0.5 + rnd() * 0.9).toFixed(2) + '" fill="' + (rnd() < .3 ? "#F3E2B4" : "#E6EDF7") + '" opacity="' + (0.45 + rnd() * 0.5).toFixed(2) + '"/>'; }
    annArt = '<svg class="sl-ann-svg" viewBox="0 0 600 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="sa-sky" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="#3b8a5a"/><stop offset=".38" stop-color="#2d6f57"/><stop offset=".7" stop-color="#284e74"/><stop offset="1" stop-color="#22406b"/></linearGradient>' +
      '<radialGradient id="sa-warm" cx=".16" cy=".2" r=".55"><stop offset="0" stop-color="#FFD98A" stop-opacity=".35"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="sa-glow"><stop offset="0" stop-color="#FFD98A" stop-opacity=".7"/><stop offset=".5" stop-color="#FFD98A" stop-opacity=".18"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="sa-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F7FA" stop-opacity=".95"/><stop offset="1" stop-color="#DCE6EE" stop-opacity=".95"/></linearGradient></defs>' +
      '<rect width="600" height="150" fill="url(#sa-sky)"/><rect width="600" height="150" fill="url(#sa-warm)"/>' + stars +
      annBurst("sa-b1", 452, 64, 30, "#E9C77B", "#FFF1CF") + annBurst("sa-b2", 534, 44, 21, "#D9E2EE", "#FFFFFF") + annBurst("sa-b3", 382, 46, 16, "#E9C77B", "#F6E3B0") +
      '<path d="M0 150V128Q120 112 250 124T470 118T600 112V150Z" fill="url(#sa-hill)"/>' +
      '<path d="M0 128Q120 112 250 124T470 118T600 112" stroke="#C9D4DF" stroke-width="1" fill="none" opacity=".8"/>' +
      annFlake(214, 70, 7, .85) + annFlake(286, 98, 5, .7) + annFlake(150, 104, 4.5, .6) + annFlake(330, 64, 4, .55) + annFlake(590, 92, 5.5, .6) + annFlake(250, 44, 3.6, .5) +
      annBough(-18, 140, -14, 1.12, false) + annBough(-10, 150, -30, .8, false) + annBough(618, 142, 13, .92, true) +
      '<path d="M69 119v6" stroke="#C9A656" stroke-width="1.2"/><circle cx="69" cy="131" r="6.5" fill="#B63848"/><circle cx="67" cy="129" r="1.8" fill="#fff" opacity=".55"/>' +
      '<path d="M112 108v6" stroke="#C9A656" stroke-width="1.2"/><circle cx="112" cy="119" r="5.4" fill="#D8B24A"/><circle cx="110.4" cy="117.4" r="1.4" fill="#fff" opacity=".6"/>' +
      '<circle cx="548" cy="124" r="5.6" fill="#C9D3DF"/><circle cx="546.4" cy="122.4" r="1.5" fill="#fff" opacity=".7"/>' +
      '<path d="' + wire + '" stroke="#24302a" stroke-width="1.3" fill="none" opacity=".8"/>' + lights + "</svg>";
    return annArt;
  }
  function annDates(l) {
    try { var f = new Intl.DateTimeFormat(l === "iw" ? "he" : l, { day: "numeric", month: "short", timeZone: "UTC" }); return f.format(new Date(Date.UTC(2026, 11, 26))) + " \u2013 " + f.format(new Date(Date.UTC(2027, 0, 6))); }
    catch (e) { return "26 Dec \u2013 6 Jan"; }
  }
  var annEl = null;
  function annPaint(w) {
    var W0 = annWords(), T = W0.w, rtl = /^(ar|iw|he|fa|ur)$/.test(W0.l);
    w.querySelector(".sl-ann-card").setAttribute("translate", W0.own ? "no" : "yes");
    w.querySelector(".sl-ann-card").classList.toggle("notranslate", W0.own);
    w.querySelector(".sl-ann-body").setAttribute("dir", rtl ? "rtl" : "ltr");
    w.querySelector(".sl-ann-body").setAttribute("lang", W0.l === "iw" ? "he" : W0.l);
    w.querySelector(".sl-ann-when").textContent = annDates(W0.l);
    w.querySelector(".sl-ann-tt").textContent = T.t;
    w.querySelector(".sl-ann-p1").textContent = T.p1;
    w.querySelector(".sl-ann-p2").textContent = T.p2;
    w.querySelector(".sl-ann-go").textContent = T.b;
    w.querySelector(".sl-ann-x").setAttribute("aria-label", T.x || "Close");
  }
  function annShow(auto) {
    if (annEl) return annEl;
    var w = D.createElement("div"); w.id = "sl-ann"; w.className = "sl-ann-wrap"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-labelledby", "sl-ann-h"); w.setAttribute("aria-describedby", "sl-ann-d");
    w.setAttribute("data-ann", ANN_ID); w.setAttribute("data-auto", auto ? "1" : "0");
    w.innerHTML = '<div class="sl-ann-bg"></div><div class="sl-ann-card">' +
      '<div class="sl-ann-art">' + annSvg() + "</div>" +
      '<button type="button" class="sl-ann-x"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>' +
      '<div class="sl-ann-body"><p class="sl-ann-when"></p>' +
      '<h2 id="sl-ann-h"><span class="sl-ann-em" aria-hidden="true">\uD83C\uDF84</span> <span class="sl-ann-tt"></span> <span class="sl-ann-em" aria-hidden="true">\u2728</span></h2>' +
      '<div id="sl-ann-d"><p class="sl-ann-p1"></p><p class="sl-ann-p2"></p></div>' +
      '<button type="button" class="sl-ann-go"></button></div></div>';
    annPaint(w);
    var prev = D.activeElement;
    function close(how) {
      if (!annEl) return; annEl = null; annOpen = false;
      annSet(how); D.documentElement.classList.remove("xm-welcome-open", "sl-ann-on");
      D.removeEventListener("keydown", key, true); D.removeEventListener("sl-lang-changed", relang);
      w.classList.add("sl-ann-out"); setTimeout(function () { w.remove(); D.documentElement.classList.remove("xm-wl-up"); }, 220);
      try { if (prev && prev.focus && D.contains(prev) && how !== "explored") prev.focus({ preventScroll: true }); } catch (e) {}
    }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); close("dismissed"); return; }
      if (e.key === "Tab") { var f = [w.querySelector(".sl-ann-x"), w.querySelector(".sl-ann-go")], i = f.indexOf(D.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    }
    function relang() { if (annEl) annPaint(w); }
    w.querySelector(".sl-ann-go").onclick = function () {
      close("explored");
      setTimeout(function () { var EV = window.SL_EVENTS; if (EV && EV.openCountdown) EV.openCountdown(); else { var b = D.getElementById("sl-ev-banner"); if (b) b.click(); } }, 240);
    };
    w.querySelector(".sl-ann-x").onclick = function () { close("dismissed"); };
    w.querySelector(".sl-ann-bg").onclick = function () { close("dismissed"); };
    D.addEventListener("keydown", key, true); D.addEventListener("sl-lang-changed", relang);
    D.body.appendChild(w); annEl = w; annOpen = true; annSet("seen");   // (seen once shown - never again by itself, even after a reload)
    D.documentElement.classList.add("xm-welcome-open", "xm-wl-up", "sl-ann-on");
    if (auto && window.SL_promptShown) window.SL_promptShown();
    try { w.querySelector(".sl-ann-go").focus({ preventScroll: true }); } catch (e) {}
    return w;
  }
  // for the Events window and the season row (events/countdown.js) and the tests
  window.SL_ANN = { id: ANN_ID, key: AKEY, open: function () { return annShow(false); }, seen: function () { return annGet(); }, eligible: function () { return annEligible(); },
    openable: function () { return annOpenable(); }, label: function () { return annWords().w.t.replace(/[!！\u00a0]+$/, ""); }, own: function () { return annWords().own; }, isOpen: function () { return annOpen; } };
  XM.welcome = window.SL_ANN.open;

  /* the cover and the logo are dressed the moment they arrive, while the (large) page is still loading */
  function dressCover() {
    var hat = XM.hat();
    if (XM.kind === "xm-app") { decorate(D.getElementById("intro"), true); decorate(D.getElementById("sl-hero"), true); kick(); stockings(); photoHat(); }
    icons();
    return hat && (XM.kind !== "xm-app" || D.querySelector("#sl-hero > .xm-deco"));
  }
  if (D.readyState === "loading" && "MutationObserver" in window) {
    var mo = new MutationObserver(function () { if (dressCover()) mo.disconnect(); });
    mo.observe(D.documentElement, { childList: true, subtree: true });
    D.addEventListener("DOMContentLoaded", function () { mo.disconnect(); });
  }
  if (!XM.live && D.title && D.title.indexOf("Christmas preview") < 0) D.title += " · Christmas preview";

  function start() {
    dressCover(); logo(); photoHat();
    accents(); pill(); spIcons(); welcome(); sideSoon(); garland(); offPause(); // (v6.51: no festiveHover() - Eduardo asked for no rising colour on hover)
    if (XM.kind === "xm-app") { var n = 0; (function m() { if (!musicBtn() && n++ < 40) setTimeout(m, 250); })(); settingsHook(); }
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
