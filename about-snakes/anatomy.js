/* Anatomy Explorer (v7.04) - All About Snakes, chapter "Snake anatomy".
   Loaded by about-snakes.js only when the chapter comes near the screen. Its text (anatomy.json) is built and checked by
   tools/build_about_snakes.py from tools/about-snakes/anatomy.src.json; the drawing is made here, from the part ids.
   If anything fails, the chapter's simple diagram (.as-anat, already on the page) stays as it is.

   The drawing: a generalised colubroid snake seen from the left, head on the left. The body is laid out along a centre
   line measured by length (0 = snout tip, 820 = vent, 1000 = tail tip), so organ positions are proportions of the real
   body; P(s, v) gives the point at length s and height v (-1 = back, +1 = belly). The head (s < 110) is always straight,
   so head details are drawn in plain x/y units around (s, 0). Wide screens fold the snake into two rows, narrow screens
   into three. Nothing is saved. */
(function () {
  "use strict";
  var D = document, W = window, mount = D.querySelector(".ax-mount");
  if (!mount || mount.getAttribute("data-ax-on")) return;
  mount.setAttribute("data-ax-on", "1");
  var reduce = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || D).querySelectorAll(s)); }

  var DATA = null, PART = {}, LAY = {}, layer = "ext", cur = null, fang = "protero", layout = "", view = null, base = null;
  var root, stage, svg, marks, tag, info, list, fangBox;

  fetch(mount.getAttribute("data-ax-data")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    DATA = d; d.parts.forEach(function (p) { PART[p.id] = p; }); d.layers.forEach(function (l) { LAY[l.key] = l; });
    build();
  }).catch(function () { mount.hidden = true; }); // the simple diagram stays

  /* ---------------- geometry ---------------- */
  var L = 1000, VENT = 820, CX = [], CY = [], TH = [], HT = [], HB = [];
  // half-widths (back side, belly side) by length; the head is drawn 2-3 times larger than life and the body about twice as thick
  var HTK = [[0, 0], [2, 6.5], [6, 10.5], [14, 14.5], [28, 17.5], [50, 19.5], [72, 21], [86, 21], [98, 18], [112, 16], [150, 18], [300, 28], [690, 28], [VENT, 21], [L, 0]];
  var HBK = [[0, 0], [2, 7], [6, 11], [14, 15], [28, 17], [50, 19], [72, 22], [88, 22.5], [100, 18.5], [112, 16], [150, 18], [300, 28], [690, 28], [VENT, 21], [L, 0]];
  function knots(K) {
    var a = [], i, j = 0;
    for (i = 0; i <= L; i++) { while (K[j + 1][0] < i) j++; var k0 = K[j], k1 = K[j + 1], t = (i - k0[0]) / (k1[0] - k0[0]); a.push(k0[1] + (k1[1] - k0[1]) * t); }
    var b = a.slice(); // soften the corners
    for (i = 4; i <= L - 4; i++) { var s = 0; for (j = -4; j <= 4; j++) s += a[i + j]; b[i] = s / 9; }
    for (i = 0; i < 6; i++) b[i] = a[i]; // keep the blunt snout
    return b;
  }
  HT = knots(HTK); HB = knots(HBK);
  // centre line: straight runs joined by half-turns of constant curvature; a gentle wave on some runs
  var LAYOUTS = {
    wide: [["S", 470, 0.1, 150], ["T", 220, 1], ["S", 310, 0.12, 0]],
    narrow: [["S", 300, 0, 0], ["T", 173, 1], ["S", 180, 0.08, 0], ["T", 173, -1], ["S", 174, 0.06, 0]]
  };
  function centre(name) {
    var segs = LAYOUTS[name], th0 = 0, s0 = 0, x = 0, y = 0, k, s;
    var thAt = [];
    segs.forEach(function (g) {
      for (s = 0; s < g[1]; s++) {
        var th;
        if (g[0] === "T") th = th0 + g[2] * Math.PI * s / g[1];
        else { var u = s - g[3], n = g[1] - g[3], w = u > 0 && g[2] ? g[2] * Math.sin(2 * Math.PI * u / n) * Math.min(1, u / 40, (n - u) / 40) : 0; th = th0 + w; }
        thAt.push(th);
      }
      if (g[0] === "T") th0 += g[2] * Math.PI;
      s0 += g[1];
    });
    thAt.push(th0);
    for (k = 0; k <= L; k++) { TH[k] = thAt[k]; CX[k] = x; CY[k] = y; x += Math.cos(thAt[k]); y += Math.sin(thAt[k]); }
  }
  function P(s, v) {
    s = Math.max(0, Math.min(L, s)); var i = Math.floor(s), f = s - i, j = Math.min(L, i + 1);
    var h = v < 0 ? HT : HB, hw = h[i] + (h[j] - h[i]) * f, th = TH[i] + (TH[j] - TH[i]) * f;
    return [CX[i] + (CX[j] - CX[i]) * f - Math.sin(th) * v * hw, CY[i] + (CY[j] - CY[i]) * f + Math.cos(th) * v * hw];
  }
  function pt(p) { return (+p[0].toFixed(1)) + " " + (+p[1].toFixed(1)); }
  function fnv(x, t) { return typeof x === "function" ? x(t) : x; }
  // a shape lying along the body between s0 and s1, centred at height vc, half-height a (in body units), rounded ends
  function band(s0, s1, vc, a, end) {
    var n = Math.max(8, Math.round((s1 - s0) / 3)), top = [], bot = [], i;
    for (i = 0; i <= n; i++) {
      var t = i / n, s = s0 + (s1 - s0) * t, e = typeof end === "function" ? end(t) : end === 0 ? 1 : Math.pow(Math.sin(Math.PI * t), end || 0.45), c = fnv(vc, t), w = fnv(a, t) * e;
      top.push(P(s, c - w)); bot.push(P(s, c + w));
    }
    return "M" + top.map(pt).join("L") + "L" + bot.reverse().map(pt).join("L") + "Z";
  }
  function along(s0, s1, v, step) { var a = []; for (var s = s0; s <= s1 + 0.01; s += step || 2) a.push(P(s, fnv(v, (s - s0) / (s1 - s0)))); return "M" + a.map(pt).join("L"); }
  function ticks(s0, s1, step, v0, v1, ds) { var d = ""; for (var s = s0; s <= s1; s += step) d += "M" + pt(P(s, v0)) + "L" + pt(P(s + (ds || 0), v1)); return d; }
  function outline() { return band(0, L, 0, 1, 0); }
  function teeth(x0, x1, y, dir, len, step) { var d = ""; for (var x = x0; x <= x1; x += step) d += "M" + x + " " + y + "L" + (x + step * 0.35) + " " + (y + dir * len) + "L" + (x + step * 0.7) + " " + y + "Z"; return d; }

  /* ---------------- drawing ---------------- */
  function S(tag, a, inner) { var s = "<" + tag; for (var k in a) if (a[k] != null) s += " " + k + '="' + a[k] + '"'; return s + (inner == null ? "/>" : ">" + inner + "</" + tag + ">"); }
  function sh(id, d, cls, extra) { var a = { d: d, "data-p": id, class: "ax-s " + (cls || "") }; for (var k in extra || {}) a[k] = extra[k]; return S("path", a); }
  function ell(id, cx, cy, rx, ry, cls, extra) { var a = { cx: cx, cy: cy, rx: rx, ry: ry, "data-p": id, class: "ax-s " + (cls || "") }; for (var k in extra || {}) a[k] = extra[k]; return S("ellipse", a); }
  function hit(id, d) { return S("path", { d: d, "data-p": id, class: "ax-hit" }); }

  function drawExt() {
    var g = "";
    g += hit("dorsals", band(100, 818, -0.15, 0.85, 0)) + hit("ventrals", band(100, 818, 0.86, 0.14, 0)) + hit("tail", band(826, L, -0.2, 0.8, 0)) + hit("subcaudals", band(822, 995, 0.82, 0.18, 0));
    g += sh("dorsals", band(40, 996, -0.62, 0.38, function (t) { return Math.min(1, t * 9, (1 - t) * 30); }), "ax-back");
    var bl = ""; for (var s = 120; s < 980; s += 30) bl += band(s, s + 13, -0.5, 0.26, 0.8);
    g += sh("dorsals", bl, "ax-blot");
    g += S("path", { d: outline(), fill: "url(#ax-scales)", class: "ax-tex" });
    g += sh("ventrals", band(100, 819, 0.86, 0.14, 0), "ax-belly") + sh("ventrals", ticks(102, 816, 5.5, 0.72, 1), "ax-ln ax-belly-l");
    var sc = ""; for (s = 824; s < 990; s += 5) sc += "M" + pt(P(s, 0.74)) + "L" + pt(P(s + 2.5, 1)) + "L" + pt(P(s + 5, 0.74));
    g += sh("subcaudals", sc, "ax-ln ax-belly-l");
    g += sh("vent", "M" + pt(P(814, 1)) + "L" + pt(P(822, 0.66)), "ax-ln ax-vent");
    g += sh("tail", along(830, 996, -0.05, 4), "ax-ln ax-faint");
    // head
    g += sh("headscales", "M10 -14 Q12 -10 10 -6 M18 -16.5 Q20 -13 18 -10 M25 -17.5 Q31 -20 38 -18 M44 -19 Q46 -15 44 -12 M58 -20 Q60 -16 57 -12 M72 -21 Q74 -16 70 -12", "ax-ln ax-scale-l");
    g += hit("headscales", "M8 -13 Q40 -26 86 -22 L84 -12 Q40 -15 10 -7Z");
    var lab = ""; [7, 13, 19, 25, 32, 39, 46, 53, 60].forEach(function (x) { lab += "M" + x + " " + (6.4 + x * 0.045) + "L" + (x + 1) + " " + (1 + x * 0.04); });
    [10, 18, 27, 36, 45, 54].forEach(function (x) { lab += "M" + x + " " + (7.4 + x * 0.045) + "L" + (x + 1) + " " + (13 + x * 0.03); });
    g += sh("labials", lab, "ax-ln ax-scale-l") + hit("labials", "M3 4 Q34 8 68 6 L68 13 Q34 15 3 10Z");
    g += sh("labials", "M2 6.5 Q34 10.5 68 8.5", "ax-ln ax-mouth");
    g += sh("snout", "M0.5 -1 Q1 -7 6 -10 L8 -4 Q7 1 2 5 Q0.5 2 0.5 -1Z", "ax-rostral");
    g += ell("nostril", 9, -5.5, 2.3, 1.5, "ax-dark");
    g += ell("eye", 32, -8, 6.6, 6.6, "ax-eye") + S("circle", { cx: 32, cy: -8, r: 3.1, class: "ax-pupil" }) + S("ellipse", { cx: 30, cy: -10, rx: 1.6, ry: 1.1, class: "ax-glint" });
    g += sh("tongue", "M1 8 L-30 8 M-30 8 L-44 2 M-30 8 L-44 14", "ax-ln ax-tongue") + hit("tongue", "M1 5 L-46 -1 L-46 17 L1 11Z");
    return g;
  }
  function drawSkel() {
    var g = "", v = "", sp = "", r = "", c = "", s;
    for (s = 92; s <= 996; s += 5.5) {
      var a = P(s - 2.2, -0.5), b = P(s + 2.2, -0.5), cc = P(s + 2.2, -0.2), d = P(s - 2.2, -0.2);
      v += "M" + [a, b, cc, d].map(pt).join("L") + "Z"; sp += "M" + pt(P(s, -0.5)) + "L" + pt(P(s + 1.5, -0.74));
      if (s > 100 && s < 816) r += "M" + pt(P(s, -0.3)) + "Q" + pt(P(s + 3.5, 0.35)) + " " + pt(P(s + 7.5, 0.9));
      if (s > 824) c += "M" + pt(P(s, -0.2)) + "L" + pt(P(s + 3, 0.3));
    }
    g += sh("ribs", r, "ax-ln ax-rib") + sh("vertebrae", v, "ax-bone") + sh("vertebrae", sp, "ax-ln ax-bone-l") + sh("tailbones", c, "ax-ln ax-bone-l");
    g += hit("vertebrae", band(92, 818, -0.47, 0.3, 0)) + hit("tailbones", band(824, 998, -0.1, 0.6, 0));
    g += sh("pelvis", "M" + pt(P(805, -0.15)) + "L" + pt(P(815, 0.65)) + "M" + pt(P(815, 0.65)) + "L" + pt(P(819, 1.1)), "ax-ln ax-ghost");
    g += hit("pelvis", band(800, 822, 0.45, 0.6, 0));
    // skull (simplified; bones grouped as in the text)
    g += sh("braincase", "M15 -14 C28 -20 60 -21 76 -16 C82 -13 83 -5 78 0 L27 1.5 C22 -2 17 -8 15 -14Z", "ax-bone");
    g += sh("braincase", "M1 -1 C1 -6 7 -10 14 -10 L17 -3 L11 3 L3 3Z", "ax-bone");
    g += S("circle", { cx: 32, cy: -8, r: 7.2, class: "ax-hole" });
    g += sh("upperjaw", "M8 4.5 L50 5.5 L50 8 L8 7.5Z", "ax-bone") + sh("upperjaw", teeth(10, 48, 7.6, 1, 2.6, 3.4), "ax-tooth");
    g += sh("upperjaw", "M18 1.5 L86 7", "ax-ln ax-bone-l ax-palate");
    g += sh("quadrate", "M70 -15 L87 -10 M87 -10 L93 9", "ax-ln ax-bone-thick");
    g += sh("lowerjaw", "M3 10 C20 11.5 58 12.5 93 9.5 L93.5 12.5 C80 13 66 16 58 17.5 C40 18 20 17 6 15Z", "ax-bone") + sh("lowerjaw", teeth(8, 52, 10.4, -1, 2.4, 3.6), "ax-tooth");
    return g;
  }
  function drawOrg() {
    var g = "";
    g += sh("oesophagus", band(70, 452, 0.02, 0.12, 0.2), "ax-o-oes");
    g += sh("rlung", band(430, 612, -0.46, 0.34, 0.5), "ax-o-sac") + sh("rlung", band(262, 434, -0.46, 0.4, 0.3), "ax-o-lung");
    g += sh("rlung", ticks(270, 425, 7, -0.78, -0.14, 2), "ax-ln ax-o-lung-l");
    g += sh("llung", band(256, 288, 0.08, 0.2, 0.6), "ax-o-lung ax-dash");
    g += sh("liver", band(300, 472, 0.38, 0.4, 0.5), "ax-o-liver");
    g += sh("trachea", band(28, 236, 0.42, 0.11, 0.15), "ax-o-trach") + sh("trachea", ticks(32, 232, 3.5, 0.32, 0.52), "ax-ln ax-o-trach-l");
    g += sh("heart", band(212, 262, 0.42, 0.5, 0.6), "ax-o-heart") + sh("heart", along(220, 254, 0.42, 4), "ax-ln ax-o-heart-l");
    g += sh("stomach", band(450, 564, 0.12, 0.34, 0.5), "ax-o-stom");
    g += sh("triad", band(566, 581, 0.52, 0.22, 0.7), "ax-o-gall") + sh("triad", band(580, 595, 0.26, 0.2, 0.7), "ax-o-panc") + sh("triad", band(593, 605, 0.6, 0.18, 0.7), "ax-o-spleen");
    g += sh("intestine", along(604, 762, function (t) { return 0.3 + 0.2 * Math.sin(t * Math.PI * 9); }, 1), "ax-ln ax-o-int") + hit("intestine", band(602, 764, 0.3, 0.34, 0));
    g += sh("gonads", band(606, 648, -0.42, 0.18, 0.6), "ax-o-gon") + sh("gonads", band(649, 690, -0.12, 0.17, 0.6), "ax-o-gon");
    g += sh("kidneys", band(690, 760, -0.5, 0.2, 0.5), "ax-o-kid") + sh("kidneys", band(728, 800, -0.18, 0.19, 0.5), "ax-o-kid");
    g += sh("kidneys", ticks(697, 754, 7, -0.66, -0.34) + ticks(735, 794, 7, -0.33, -0.03), "ax-ln ax-o-kid-l");
    g += sh("intestine", band(758, 816, 0.36, 0.13, 0.15), "ax-o-colon");
    g += sh("cloaca", band(810, 828, 0.62, 0.32, 0.7), "ax-o-clo");
    g += sh("hemipenes", band(834, 882, 0.32, 0.16, 0.5) + band(838, 884, 0.0, 0.14, 0.5), "ax-o-hemi");
    g += ell("brain", 53, -9, 15, 6, "ax-o-brain") + sh("brain", "M42 -9 Q53 -13 66 -9", "ax-ln ax-o-brain-l");
    return g;
  }
  function drawMus() {
    var g = "", s, ch1 = "", ch2 = "", ch3 = "";
    g += sh("hypaxial", band(96, 818, 0.24, 0.34, 0.1), "ax-m-hyp") + sh("hypaxial", ticks(100, 812, 6, -0.06, 0.55, 5), "ax-ln ax-m-fib");
    g += sh("costocutaneous", ticks(104, 812, 6, 0.6, 0.97, 6), "ax-ln ax-m-cc") + hit("costocutaneous", band(100, 816, 0.79, 0.2, 0));
    g += sh("epaxial", band(70, 996, -0.86, 0.14, 0.12), "ax-m-ep1") + sh("epaxial", band(74, 990, -0.58, 0.14, 0.12), "ax-m-ep2") + sh("epaxial", band(80, 980, -0.3, 0.14, 0.12), "ax-m-ep3");
    for (s = 84; s < 976; s += 9) { ch1 += "M" + pt(P(s, -0.99)) + "L" + pt(P(s + 4, -0.73)); ch2 += "M" + pt(P(s, -0.71)) + "L" + pt(P(s + 4, -0.45)); ch3 += "M" + pt(P(s, -0.43)) + "L" + pt(P(s + 4, -0.17)); }
    g += sh("epaxial", ch1 + ch2 + ch3, "ax-ln ax-m-fib");
    g += sh("jawmuscles", "M44 -2 C50 -12 70 -14 82 -8 C88 -2 88 6 82 9 C70 10 52 8 44 -2Z", "ax-m-jaw") + sh("jawmuscles", "M50 -4 L84 4 M54 -8 L86 -1 M48 1 L80 8", "ax-ln ax-m-fib");
    g += S("path", { d: along(90, 990, -0.86, 3), class: "ax-wave", "data-p": "waves" });
    return g;
  }
  function drawVen() {
    var g = headCtx(), f = fang, venomous = f !== "aglyph", front = f === "protero" || f === "soleno";
    g += S("path", { d: "M8 4.5 L" + (f === "soleno" ? 18 : 50) + " 5.5 L" + (f === "soleno" ? 18 : 50) + " 8 L8 7.5Z", class: "ax-bone ax-faint" });
    if (f === "aglyph" || f === "opistho") g += S("path", { d: teeth(12, f === "opistho" ? 42 : 48, 7.6, 1, 2.4, 3.4), class: "ax-tooth" });
    if (front) g += sh("compressor", "M40 -5 C48 -12 66 -11 72 -4 C78 2 82 6 86 9 L82 11 C76 7 70 4 64 4 C56 4 46 2 40 -5Z", "ax-m-jaw ax-v-musc");
    if (venomous) g += sh("gland", f === "opistho" ? "M44 2 C46 -2 60 -2 64 2 C62 6 48 6 44 2Z" : "M40 2 C42 -5 64 -6 68 1 C66 7 46 9 40 2Z", "ax-v-gland");
    if (front) g += sh("duct", f === "soleno" ? "M40 3 Q28 5 15 6.5" : "M40 3 Q26 6 15 6.8", "ax-ln ax-v-duct");
    if (f === "protero") { g += sh("fang", "M13.5 7 L15.4 13.6 L17.6 7Z", "ax-fang"); g += sh("replace", "M19 7 L20.4 11 L22 7Z M23 7 L24 9.8 L25.2 7Z", "ax-fang ax-repl"); }
    if (f === "soleno") { g += sh("fang", "M11 5.5 C10.5 11 12.5 16 17.5 19.5 C15 15 14.4 10 15.6 5.8Z", "ax-fang"); g += sh("replace", "M17 6 C17 9 18 12 20.5 14 C19.5 11 19.5 8 20 6Z M21.5 6 C21.5 8 22.2 10 23.8 11.3 C23.2 9 23.2 7.4 23.6 6Z", "ax-fang ax-repl"); }
    if (f === "opistho") { g += sh("fang", "M47.5 7.6 L50 14.6 L52.6 7.6Z", "ax-fang") + S("path", { d: "M50 8.4 L50 13.2", class: "ax-ln ax-groove" }); g += sh("replace", "M53.6 7.6 L55 11.4 L56.4 7.6Z", "ax-fang ax-repl"); }
    return g;
  }
  // faint eye, nostril, mouth and skull outline so the venom and sense organs can be placed on the head
  function headCtx() {
    return S("circle", { cx: 32, cy: -8, r: 6.6, class: "ax-ctx" }) + S("ellipse", { cx: 9, cy: -5.5, rx: 2.3, ry: 1.5, class: "ax-ctx" }) +
      S("path", { d: "M2 6.5 Q34 10.5 68 8.5", class: "ax-ctx ax-ctx-l" }) + S("path", { d: "M15 -14 C28 -20 60 -21 76 -16 C82 -13 83 -5 78 0", class: "ax-ctx ax-ctx-l" });
  }
  function drawSen() {
    var g = S("path", { d: "M2 6.5 Q34 10.5 68 8.5", class: "ax-ctx ax-ctx-l" }) + S("path", { d: "M15 -14 C28 -20 60 -21 76 -16 C82 -13 83 -5 78 0", class: "ax-ctx ax-ctx-l" });
    g += sh("spectacle", "M24.6 -8 A7.4 7.4 0 0 1 39.4 -8 A7.4 7.4 0 0 1 24.6 -8Z", "ax-ln ax-spec") + ell("spectacle", 32, -8, 6.6, 6.6, "ax-eye") + S("circle", { cx: 32, cy: -8, r: 3.1, class: "ax-pupil" });
    g += sh("tongue2", "M1 8 L-30 8 M-30 8 L-44 2 M-30 8 L-44 14", "ax-ln ax-tongue") + hit("tongue2", "M1 5 L-46 -1 L-46 17 L1 11Z");
    g += sh("tongue2", "M2 9 L22 11", "ax-ln ax-tongue ax-faint");
    g += ell("nose", 12.5, -6.5, 5.5, 2.8, "ax-s-nose") + ell("nostril", 9, -5.5, 2.3, 1.5, "ax-dark");
    g += ell("vno", 10.5, 3, 4.2, 1.7, "ax-s-vno") + sh("vno", "M7 4.4 L5 6.4 M14 4.4 L12 6.6", "ax-ln ax-s-vno-l");
    g += ell("loreal", 21, -2, 2.8, 2.1, "ax-s-pit ax-dash");
    g += sh("labialpits", "M30 12.6 a1.4 1 0 1 0 2.8 0 a1.4 1 0 1 0 -2.8 0 M37 13 a1.4 1 0 1 0 2.8 0 a1.4 1 0 1 0 -2.8 0 M44 13.2 a1.4 1 0 1 0 2.8 0 a1.4 1 0 1 0 -2.8 0 M51 13.2 a1.4 1 0 1 0 2.8 0 a1.4 1 0 1 0 -2.8 0", "ax-s-pit ax-dash");
    g += hit("labialpits", "M28 10 L55 10 L55 16 L28 16Z");
    g += ell("ear", 76, -6, 3, 3.8, "ax-s-ear") + sh("ear", "M78 -3.5 L90 4", "ax-ln ax-s-ear-l") + S("path", { d: "M87 -10 L93 9", class: "ax-ln ax-bone-thick ax-faint" });
    return g;
  }
  // where each part's number sits: [x, y] for the head, or [s, v] on the body
  var AT = {
    snout: [2.5, -3, 1], nostril: [10, -6.5, 1], eye: [32, -8, 1], headscales: [52, -17, 1], labials: [44, 8, 1], tongue: [-36, 8, 1],
    dorsals: [400, -0.55], ventrals: [520, 0.9], vent: [820, 0.88], subcaudals: [884, 0.85], tail: [950, -0.15],
    braincase: [54, -13, 1], upperjaw: [26, 6.4, 1], quadrate: [90, 0, 1], lowerjaw: [46, 14.8, 1], vertebrae: [430, -0.36], ribs: [360, 0.42], tailbones: [905, -0.1], pelvis: [811, 0.32],
    brain: [53, -9, 1], trachea: [140, 0.42], oesophagus: [170, 0.02], heart: [237, 0.42], rlung: [350, -0.46], llung: [272, 0.08], liver: [392, 0.38], stomach: [506, 0.12],
    triad: [586, 0.42], intestine: [690, 0.3], gonads: [640, -0.3], kidneys: [748, -0.36], cloaca: [819, 0.62], hemipenes: [860, 0.16],
    epaxial: [300, -0.58], hypaxial: [440, 0.22], costocutaneous: [560, 0.8], jawmuscles: [66, -1, 1], waves: [700, -0.86],
    gland: [56, 1, 1], duct: [30, 5, 1], fang: [15, 10.5, 1], replace: [22, 10, 1], compressor: [62, -6, 1],
    spectacle: [32, -8, 1], tongue2: [-36, 8, 1], vno: [10, 3, 1], nose: [13, -7.5, 1], loreal: [21.5, -1.5, 1], labialpits: [41, 13, 1], ear: [76, -6, 1]
  };
  function fangAt() { return { protero: [15, 10.5], soleno: [14.5, 14], opistho: [50, 11.5], aglyph: [15, 10.5] }[fang]; }
  function anchor(id) {
    var a = AT[id]; if (!a) return null;
    if (id === "fang") { var f = fangAt(); return f; }
    if (id === "replace") return fang === "soleno" ? [20.5, 10.5] : fang === "opistho" ? [55.5, 10.5] : [22, 10];
    return a[2] ? [a[0], a[1]] : P(a[0], a[1]);
  }
  function isHead(id) { var a = AT[id]; return !!(a && a[2]); }
  function present(id) { // a part can be missing for the chosen fang type
    if (PART[id] && PART[id].layer === "ven") {
      if (fang === "aglyph") return false;
      if (fang === "opistho") return id === "gland" || id === "fang" || id === "replace";
    }
    return true;
  }

  function drawSvg() {
    centre(layout);
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (var s = 0; s <= L; s += 2) [P(s, -1), P(s, 1)].forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    minX = Math.min(minX, -46);
    var pad = 10;
    base = { x: minX - pad, y: minY - pad - 6, w: maxX - minX + 2 * pad, h: maxY - minY + 2 * pad + 6 };
    var defs = '<defs><pattern id="ax-scales" width="7" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 Q1.75 1.5 3.5 5 Q5.25 1.5 7 5 M-3.5 2.5 Q-1.75 -1 0 2.5 Q1.75 -1 3.5 2.5 Q5.25 -1 7 2.5" fill="none" stroke="var(--scale)" stroke-width=".45"/></pattern></defs>';
    svg.innerHTML = defs +
      '<g class="ax-skin">' + S("path", { d: outline(), class: "ax-body" }) + "</g>" +
      '<g class="ax-L" data-l="ext">' + drawExt() + "</g>" +
      '<g class="ax-L" data-l="skel">' + drawSkel() + "</g>" +
      '<g class="ax-L" data-l="org">' + drawOrg() + "</g>" +
      '<g class="ax-L" data-l="mus">' + drawMus() + "</g>" +
      '<g class="ax-L" data-l="ven">' + drawVen() + "</g>" +
      '<g class="ax-L" data-l="sen">' + drawSen() + "</g>";
    stage.style.aspectRatio = (base.w / base.h).toFixed(3);
    stage.setAttribute("data-layout", layout);
  }
  function redrawVen() { var g = $('[data-l="ven"]', svg); if (g) g.innerHTML = drawVen(); mark(); }

  /* ---------------- view: zoom and pan ---------------- */
  function px() { return stage.clientWidth / view.w; } // screen pixels per drawing unit
  function clampV(v) {
    var k = Math.max(1, Math.min(8, base.w / v.w)); var w = base.w / k, h = base.h / k;
    var cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    cx = Math.max(base.x + w / 2, Math.min(base.x + base.w - w / 2, cx)); cy = Math.max(base.y + h / 2, Math.min(base.y + base.h - h / 2, cy));
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
  }
  var anim = 0, goal = null; // goal: where the view is going (the view itself may still be moving)
  function setView(v, smooth) {
    v = clampV(v); cancelAnimationFrame(anim); goal = v;
    if (!smooth || reduce || !view) { view = v; apply(); return; }
    var a = view, t0 = performance.now(), T = 320;
    (function step(now) {
      var t = Math.min(1, (now - t0) / T), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      view = { x: a.x + (v.x - a.x) * e, y: a.y + (v.y - a.y) * e, w: a.w + (v.w - a.w) * e, h: a.h + (v.h - a.h) * e }; apply();
      if (t < 1) anim = requestAnimationFrame(step);
    })(t0);
  }
  function apply() {
    svg.setAttribute("viewBox", [view.x, view.y, view.w, view.h].map(function (n) { return +n.toFixed(2); }).join(" "));
    var z = base.w / view.w; stage.setAttribute("data-zoomed", z > 1.02 ? "1" : "0");
    stage.style.touchAction = z > 1.02 ? "none" : "pan-y";
    var zl = $(".ax-zl", root); if (zl) zl.textContent = Math.round(z * 100) + "%";
    mark();
  }
  function zoomBy(f, cx, cy) {
    if (cx == null) { cx = view.x + view.w / 2; cy = view.y + view.h / 2; }
    var w = view.w / f, h = view.h / f;
    setView({ x: cx - (cx - view.x) / f, y: cy - (cy - view.y) / f, w: w, h: h }, true);
  }
  function fit(x0, y0, x1, y1, smooth) { // show this box, keeping the stage's shape
    var r = base.w / base.h, w = x1 - x0, h = y1 - y0;
    if (w / h < r) w = h * r; else h = w / r;
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    setView({ x: cx - w / 2, y: cy - h / 2, w: w, h: h }, smooth);
  }
  function headView(smooth) { fit(layer === "ven" ? -6 : -48, -26, layout === "narrow" ? 98 : 104, 24, smooth); }
  function reset(smooth) { setView({ x: base.x, y: base.y, w: base.w, h: base.h }, smooth); }
  function onHead() { var v = goal || view; return v.w < base.w / 1.6 && v.x < 60; }

  /* ---------------- numbered markers (HTML, so they stay the same size when zooming) ---------------- */
  function parts() { return DATA.parts.filter(function (p) { return p.layer === layer; }); }
  function mark() {
    if (!view || !marks) return;
    var k = px(), out = [], cluster = k < 2.1;
    parts().forEach(function (p, i) {
      if (!present(p.id)) return;
      if (cluster && isHead(p.id)) return;
      var a = anchor(p.id); if (!a) return;
      var x = (a[0] - view.x) * k, y = (a[1] - view.y) * k;
      if (x < -10 || y < -10 || x > stage.clientWidth + 10 || y > stage.clientHeight + 10) return;
      out.push({ id: p.id, n: i + 1, x: x, y: y });
    });
    var hasHead = cluster && parts().some(function (p) { return isHead(p.id) && present(p.id); });
    if (hasHead) out.push({ id: "_head", n: "+", x: (40 - view.x) * k, y: (-30 - view.y) * k });
    // nudge markers that would overlap
    var R = stage.clientWidth < 480 ? 21 : 24;
    for (var pass = 0; pass < 4; pass++) for (var i = 0; i < out.length; i++) for (var j = i + 1; j < out.length; j++) {
      var dx = out[j].x - out[i].x, dy = out[j].y - out[i].y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < R) { var m = (R - d) / 2 + 0.5, ux = d ? dx / d : 0.6, uy = d ? dy / d : 0.8; out[i].x -= ux * m; out[i].y -= uy * m; out[j].x += ux * m; out[j].y += uy * m; }
    }
    marks.innerHTML = out.map(function (o) {
      var on = o.id === cur ? " ax-mk-on" : "", head = o.id === "_head";
      return '<button type="button" tabindex="-1" aria-hidden="true" class="ax-mk' + on + (head ? " ax-mk-head" : "") + '" data-mk="' + o.id + '" style="left:' + o.x.toFixed(1) + "px;top:" + o.y.toFixed(1) + 'px">' + (head ? "Head +" : o.n) + "</button>";
    }).join("");
    // the name of the chosen part, next to its number
    var on = null; out.forEach(function (o) { if (o.id === cur) on = o; });
    if (on && PART[cur]) {
      tag.hidden = false; tag.textContent = PART[cur].name;
      var left = on.x + 16, w = tag.offsetWidth;
      if (left + w > stage.clientWidth - 6) left = on.x - 16 - w;
      tag.style.left = Math.max(4, left) + "px"; tag.style.top = Math.max(4, Math.min(stage.clientHeight - 30, on.y - 13)) + "px";
    } else tag.hidden = true;
  }

  /* ---------------- choosing ---------------- */
  function srcList(p) {
    var keys = [], re = /#src-([a-z0-9]+)"/g, m;
    while ((m = re.exec(p.refs || ""))) if (keys.indexOf(m[1]) < 0) keys.push(m[1]);
    return keys.map(function (k) {
      var s = DATA.sources[k]; if (!s) return "";
      var head = s.t.split("(")[0], au = head.split(",")[0].trim();
      if (/ et al\./.test(head)) au += " et al.";
      else if (/&/.test(head)) au += " & " + head.split("&")[1].trim().split(",")[0];
      var yr = (/\((\d{4})\)/.exec(s.t) || [])[1] || "";
      return '<li><a href="#src-' + k + '">[' + s.n + "] " + esc(au + (yr ? " " + yr : "")) + "</a></li>";
    }).join("");
  }
  var SCOPE = { rep: ["Typical of most snakes", "rep"], var: ["Varies between species", "var"], some: ["Only in some snakes", "some"] };
  function select(id, opts) {
    var p = PART[id]; if (!p) return;
    opts = opts || {};
    if (p.layer !== layer) setLayer(p.layer, { keep: true });
    cur = id;
    $$(".ax-s, .ax-hit, .ax-wave", svg).forEach(function (e) { e.classList.toggle("ax-on", e.getAttribute("data-p") === id); });
    svg.classList.add("ax-has-sel"); svg.classList.toggle("ax-waving", id === "waves" && !reduce);
    $$("button[data-ax-part]", list).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-ax-part") === id ? "true" : "false"); });
    var ps = parts(), i = ps.indexOf(p), sc = SCOPE[p.scope] || SCOPE.rep;
    var missing = !present(id) ? '<p class="ax-miss">Not drawn for this fang type: choose ' + (fang === "aglyph" ? "another type" : "front fangs") + " below the picture to see it.</p>" : "";
    info.innerHTML =
      '<p class="ax-k">' + esc(LAY[layer].name) + " · " + (i + 1) + " of " + ps.length + "</p>" +
      "<h3>" + esc(p.name) + "</h3>" +
      '<p class="ax-scope ax-sc-' + sc[1] + '">' + sc[0] + (p.scopeNote ? '<span> · ' + esc(p.scopeNote) + "</span>" : "") + "</p>" + missing +
      '<dl class="ax-dl"><div><dt>Where</dt><dd>' + p.where + "</dd></div><div><dt>What it does</dt><dd>" + p.does + "</dd></div><div><dt>Did you know?</dt><dd>" + p.fact + "</dd></div></dl>" +
      (p.adapt && p.adapt.length ? '<p class="ax-rel"><span class="ax-rk">Related</span> ' + p.adapt.map(function (a) { return '<a href="' + esc(a[1]) + '">' + esc(a[0]) + "</a>"; }).join("") + "</p>" : "") +
      '<div class="ax-src"><span class="ax-rk">Sources</span><ul>' + srcList(p) + "</ul></div>" +
      '<p class="ax-nav"><button type="button" class="ax-btn ax-btn-q" data-ax-step="-1"' + (i <= 0 ? " disabled" : "") + '>&#8249; Previous</button><button type="button" class="ax-btn ax-btn-q" data-ax-step="1"' + (i >= ps.length - 1 ? " disabled" : "") + ">Next &#8250;</button></p>";
    // bring it into view
    if (opts.noMove) { /* first part of a layer: keep the view */ }
    else if (isHead(id)) { if (!onHead()) headView(true); }
    else {
      var a = anchor(id), k = base.w / view.w;
      if (!opts.fromStage && onHead() && !(layer === "ven" || layer === "sen")) reset(true); // from a head close-up back to the whole snake
      else if (k > 1.02 && (a[0] < view.x + view.w * 0.1 || a[0] > view.x + view.w * 0.9 || a[1] < view.y + view.h * 0.1 || a[1] > view.y + view.h * 0.9)) setView({ x: a[0] - view.w / 2, y: a[1] - view.h / 2, w: view.w, h: view.h }, true);
    }
    mark();
    if (opts.hash && history.replaceState) { try { history.replaceState(null, "", "#anatomy-" + id); } catch (e) { /* ignore */ } }
  }
  function setLayer(k, opts) {
    if (!LAY[k]) return;
    layer = k; root.setAttribute("data-layer", k);
    $$("[data-ax-layer]", root).forEach(function (b) { var on = b.getAttribute("data-ax-layer") === k; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
    $(".ax-lintro", root).textContent = LAY[k].intro;
    fangBox.hidden = k !== "ven";
    var ps = parts();
    list.innerHTML = ps.map(function (p, i) {
      return '<li><button type="button" data-ax-part="' + p.id + '" aria-pressed="false"><b>' + (i + 1) + "</b><span>" + esc(p.name) + "</span></button></li>";
    }).join("");
    list.setAttribute("aria-label", "Parts: " + LAY[k].name);
    if (LAY[k].head) { if (!onHead()) headView(true); } else if (onHead()) reset(true);
    if (!(opts && opts.keep)) select(ps[0].id, { noMove: true });
    else mark();
  }
  function setFang(k) {
    fang = k;
    $$("[data-ax-fang]", fangBox).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-ax-fang") === k ? "true" : "false"); });
    var f = null; DATA.fangs.forEach(function (x) { if (x.key === k) f = x; });
    $(".ax-fang-t", fangBox).innerHTML = "<h4>" + esc(f.plain) + " <span>(" + esc(f.name) + ")</span></h4><p>" + f.text + "</p><p><b>Examples:</b> " + f.examples + "</p><p class=\"ax-fams\">" + f.fams + srcInline(f.refs) + "</p>";
    redrawVen();
    if (cur && PART[cur].layer === "ven") select(cur);
  }
  function srcInline(r) { return r ? " " + r : ""; }

  /* ---------------- build ---------------- */
  function build() {
    var old = D.querySelector("[data-module=anatomy]");
    var layers = DATA.layers.map(function (l, i) {
      return '<button type="button" role="tab" id="ax-t-' + l.key + '" aria-controls="ax-body" aria-selected="' + (i ? "false" : "true") + '" data-ax-layer="' + l.key + '"' + (i ? ' tabindex="-1"' : "") + ">" + esc(l.name) + "</button>";
    }).join("");
    mount.innerHTML =
      '<div class="ax" data-layer="ext">' +
        '<div class="ax-head"><p class="ax-kick">' + esc(DATA.title) + '</p><div class="as-seg ax-layers" role="tablist" aria-label="Layer">' + layers + "</div>" +
        '<p class="ax-lintro"></p></div>' +
        '<div id="ax-body" role="tabpanel" aria-labelledby="ax-t-ext">' +
          '<div class="ax-stage" tabindex="0" role="group" aria-roledescription="diagram" aria-label="Snake diagram. Plus and minus zoom, arrow keys move, 0 resets. Choose parts from the list below.">' +
            '<svg class="ax-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="ax-svg-t" preserveAspectRatio="xMidYMid meet"><title id="ax-svg-t">Side view of a generalised snake, head on the left</title></svg>' +
            '<div class="ax-marks"></div><div class="ax-tag" hidden aria-hidden="true"></div>' +
          "</div>" +
          '<div class="ax-bar"><p class="ax-hint">Tap a number or a name. Pinch, use + and &#8722; or Ctrl + scroll to zoom; drag to move around.</p>' +
            '<div class="ax-tools" role="group" aria-label="Zoom">' +
              '<button type="button" class="ax-tb" data-ax-z="out" aria-label="Zoom out">&#8722;</button><span class="ax-zl" aria-hidden="true">100%</span>' +
              '<button type="button" class="ax-tb" data-ax-z="in" aria-label="Zoom in">+</button>' +
              '<button type="button" class="ax-tb ax-tb-w" data-ax-z="head">Head</button>' +
              '<button type="button" class="ax-tb ax-tb-w" data-ax-z="reset">Reset</button>' +
            "</div>" +
          "</div>" +
          '<div class="ax-fangs" hidden><p class="ax-rk">Fang type</p><div class="as-chips ax-fang-b">' +
            DATA.fangs.map(function (f) { return '<button type="button" data-ax-fang="' + f.key + '" aria-pressed="false">' + esc(f.plain) + "</button>"; }).join("") +
          '</div><div class="ax-fang-t" aria-live="polite"></div></div>' +
          '<div class="ax-cols"><ol class="ax-list"></ol><div class="ax-info" aria-live="polite"></div></div>' +
          '<p class="as-caption ax-note">' + esc(DATA.note) + ' <span class="ax-fold">On narrow screens the snake is drawn folded into three rows to fit.</span></p>' +
        "</div>" +
      "</div>";
    root = $(".ax", mount); stage = $(".ax-stage", mount); svg = $(".ax-svg", mount); marks = $(".ax-marks", mount); tag = $(".ax-tag", mount);
    info = $(".ax-info", mount); list = $(".ax-list", mount); fangBox = $(".ax-fangs", mount);
    if (old) old.hidden = true;
    mount.hidden = false;
    layout = mount.clientWidth < 600 ? "narrow" : "wide";
    drawSvg(); reset(false);
    events();
    setFang("protero");
    var m = /^#anatomy-([a-z0-9]+)$/.exec(location.hash || "");
    if (m && PART[m[1]]) { setLayer(PART[m[1]].layer, { keep: true }); select(m[1]); setTimeout(function () { mount.scrollIntoView({ block: "start" }); }, 60); }
    else setLayer("ext");
  }

  function events() {
    // layer tabs: click and arrow keys
    var tabs = $$("[data-ax-layer]", root);
    tabs.forEach(function (b, i) {
      b.addEventListener("click", function () { setLayer(b.getAttribute("data-ax-layer")); });
      b.addEventListener("keydown", function (e) {
        var j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (j == null) return;
        e.preventDefault(); j = (j + tabs.length) % tabs.length; tabs[j].focus(); setLayer(tabs[j].getAttribute("data-ax-layer"));
      });
    });
    root.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target : e.target.parentNode, b;
      if ((b = t.closest("[data-ax-part]"))) select(b.getAttribute("data-ax-part"), { hash: true });
      else if ((b = t.closest("[data-ax-step]"))) {
        var dir = b.getAttribute("data-ax-step"), ps = parts(), i = ps.indexOf(PART[cur]) + +dir;
        if (ps[i]) { // the panel is redrawn, so keep the keyboard focus on the same button (or the name in the list)
          select(ps[i].id, { hash: true });
          var nb = $('[data-ax-step="' + dir + '"]', info), lb = $('[data-ax-part="' + ps[i].id + '"]', list);
          if (nb && !nb.disabled) nb.focus(); else if (lb) lb.focus();
        }
      }
      else if ((b = t.closest("[data-ax-fang]"))) setFang(b.getAttribute("data-ax-fang"));
      else if ((b = t.closest("[data-ax-z]"))) {
        var z = b.getAttribute("data-ax-z");
        if (z === "in") zoomBy(1.6); else if (z === "out") zoomBy(1 / 1.6); else if (z === "head") headView(true); else reset(true);
      }
    });
    // parts list: arrow keys move between names
    list.addEventListener("keydown", function (e) {
      var bs = $$("button", list), i = bs.indexOf(D.activeElement); if (i < 0) return;
      var j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: bs.length - 1 }[e.key]; if (j == null) return;
      e.preventDefault(); j = Math.max(0, Math.min(bs.length - 1, j)); bs[j].focus(); bs[j].click();
    });
    // stage: keyboard
    stage.addEventListener("keydown", function (e) {
      var st = view.w * 0.12, k = e.key;
      if (k === "+" || k === "=") zoomBy(1.6); else if (k === "-" || k === "_") zoomBy(1 / 1.6); else if (k === "0") reset(true);
      else if (k === "ArrowLeft") setView({ x: view.x - st, y: view.y, w: view.w, h: view.h }, true);
      else if (k === "ArrowRight") setView({ x: view.x + st, y: view.y, w: view.w, h: view.h }, true);
      else if (k === "ArrowUp") setView({ x: view.x, y: view.y - st / 2, w: view.w, h: view.h }, true);
      else if (k === "ArrowDown") setView({ x: view.x, y: view.y + st / 2, w: view.w, h: view.h }, true);
      else return;
      e.preventDefault();
    });
    // stage: pointer (tap to choose, drag to move, pinch to zoom), Ctrl + wheel / trackpad pinch to zoom
    var pts = {}, start = null, moved = false, pinch = null;
    function units(e) { var r = stage.getBoundingClientRect(), k = px(); return [view.x + (e.clientX - r.left) / k, view.y + (e.clientY - r.top) / k]; }
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".ax-tools")) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 1) { start = { x: e.clientX, y: e.clientY, v: view }; moved = false; }
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), v: view, c: units({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }) }; moved = true;
      }
    });
    stage.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (pinch && ids.length >= 2) {
        var a = pts[ids[0]], b = pts[ids[1]], f = Math.hypot(a.x - b.x, a.y - b.y) / (pinch.d || 1), v = pinch.v, c = pinch.c;
        setView({ x: c[0] - (c[0] - v.x) / f, y: c[1] - (c[1] - v.y) / f, w: v.w / f, h: v.h / f });
        return;
      }
      if (!start) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) > 6) { moved = true; try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } }
      if (moved && base.w / view.w > 1.02) { var k = stage.clientWidth / start.v.w; setView({ x: start.v.x - dx / k, y: start.v.y - dy / k, w: start.v.w, h: start.v.h }); }
    });
    function up(e) {
      var was = pts[e.pointerId]; delete pts[e.pointerId];
      if (Object.keys(pts).length < 2) pinch = null;
      if (!was || moved || e.type === "pointercancel") { if (!Object.keys(pts).length) start = null; return; }
      start = null;
      var mk = e.target.closest("[data-mk]");
      if (mk) { var id = mk.getAttribute("data-mk"); if (id === "_head") headView(true); else select(id, { hash: true, fromStage: true }); return; }
      var hitEl = D.elementFromPoint(e.clientX, e.clientY), p = hitEl && hitEl.closest && hitEl.closest("[data-p]");
      if (p && PART[p.getAttribute("data-p")] && PART[p.getAttribute("data-p")].layer === layer) select(p.getAttribute("data-p"), { hash: true, fromStage: true });
    }
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
    stage.addEventListener("wheel", function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); var c = units(e); zoomBy(Math.exp(-e.deltaY * 0.01), c[0], c[1]);
    }, { passive: false });
    // links to #anatomy-<part> while the page is open
    W.addEventListener("hashchange", function () {
      var m = /^#anatomy-([a-z0-9]+)$/.exec(location.hash || ""); if (m && PART[m[1]]) { select(m[1]); mount.scrollIntoView({ block: "start" }); }
    });
    // redraw when the stage changes between wide (two rows) and narrow (three rows)
    var rt = 0;
    W.addEventListener("resize", function () {
      clearTimeout(rt); rt = setTimeout(function () {
        var want = mount.clientWidth < 600 ? "narrow" : "wide";
        if (want !== layout) { var h = onHead(); layout = want; drawSvg(); reset(false); if (h) headView(false); if (cur) select(cur); } else mark();
      }, 150);
    });
  }

  // for tests
  W.SL_AX = {
    select: function (id) { select(id); }, layer: function (k) { if (k) setLayer(k); return layer; }, cur: function () { return cur; },
    fang: function (k) { if (k) setFang(k); return fang; }, layout: function () { return layout; },
    zoom: function () { return base && view ? base.w / view.w : 1; }, zoomBy: function (f) { zoomBy(f); }, reset: function () { reset(false); }, head: function () { headView(false); },
    parts: function (k) { return DATA.parts.filter(function (p) { return p.layer === (k || layer); }).map(function (p) { return p.id; }); },
    shapes: function (id) { return $$('[data-p="' + id + '"]', svg).length; }
  };
})();
