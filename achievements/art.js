/* SnakeList Achievements - the badge artwork (R45, 8 Dec 2026). Original SVG drawings, made for SnakeList: a medal frame
   for each rarity (Common sage, Uncommon emerald, Rare teal, Epic purple, Legendary gold - each a different SHAPE too, so
   rarity never depends on colour alone), a forest-green centre with a faint scale texture, and an emblem per kind of
   achievement (coiled snake, viper, cobra, scales, globe, field journal, snake eye...). Christmas badges get holly,
   berries, a snow cap and a cranberry ribbon; New Year badges a midnight-navy centre with stars. No photos, no emoji.
   window.SL_ACH_ART = { badge(o), trophy(theme), egg(found), serpent(), defs() } */
(function () {
  "use strict";
  var C = { cream: "#f6eed4", gold: "#e6c262", gold2: "#b98b2c", em: "#5fbf78", em2: "#2f8a4f", dark: "#10301f", red: "#c8363f", red2: "#8f1f2a",
    sky: "#7cc6e0", sea: "#2f7fa3", wood: "#8a5a35", snow: "#ffffff", navy: "#16244a", silver: "#d9e1ea" };
  var S = function (d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || "none") + '"' + (extra || "") + "/>"; };
  var ST = function (d, col, w, extra) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + "/>"; };
  var CI = function (x, y, r, fill, extra) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (extra || "") + "/>"; };
  var EL = function (x, y, rx, ry, fill, extra) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || "") + "/>"; };
  // a snake's head seen from above, pointing along angle a (degrees), with eyes and a forked tongue
  function head(x, y, a, col, s) {
    s = s || 1;
    return '<g transform="translate(' + x + " " + y + ") rotate(" + a + ") scale(" + s + ')">' +
      ST("M7.6 0h4.2m0 0 2.2-1.8m-2.2 1.8 2.2 1.8", C.red, 1.1) +
      S("M-4.5-3.6C-1.8-4.6 4.5-4.4 7-1.6c.9 1 .9 2.2 0 3.2C4.5 4.4-1.8 4.6-4.5 3.6-5.6 2.4-5.6-2.4-4.5-3.6Z", col) +
      CI(2.6, -2.2, 1.05, C.dark) + CI(2.6, 2.2, 1.05, C.dark) + CI(2.95, -2.5, 0.35, "#fff") + CI(2.95, 1.9, 0.35, "#fff") + "</g>";
  }
  // a snake body along a path: the body, a lighter belly line and a row of scale marks
  function body(d, col, w, belly) {
    return ST(d, C.dark, w + 1.6, ' opacity=".35"') + ST(d, col, w) + ST(d, belly || "rgba(255,255,255,.35)", Math.max(0.8, w * 0.22)) +
      ST(d, C.dark, w * 0.5, ' stroke-dasharray=".2 2.4" opacity=".3"');
  }
  var COIL = "M33.5 34.6c-2.6.4-4.6-1.8-3.9-4.2.9-3 5-3.8 7.3-1.6 3.1 3 2.1 8.3-1.7 10.2-4.7 2.4-10.5-.1-12.2-5.1-2-5.9 1.9-12.3 8-13.7 7.4-1.7 14.8 3.3 15.7 10.9.9 7.7-4.8 14.6-12.6 15.3";
  // ---- the emblems (drawn on a 64 x 64 grid) ----
  var E = {
    coil: function () { return '<g transform="translate(32 33) scale(1.32) translate(-34 -35.5)">' + body(COIL, C.em, 4.4) + head(30.5, 49.6, 172, C.em, 1.3) + "</g>"; },
    serpent: function () {
      return '<g transform="translate(32 33) scale(1.32) translate(-34 -35.5)">' + ST(COIL, C.dark, 7.4, ' opacity=".45"') + ST(COIL, "url(#ac-gold)", 5.8) + ST(COIL, "#fff6cf", 1.1, ' opacity=".7"') +
        ST(COIL, C.em2, 3.2, ' stroke-dasharray="1.2 2.4" opacity=".85"') + head(30.5, 49.6, 172, "url(#ac-gold)", 1.35) + "</g>" + spark(50, 14, 3.2) + spark(13, 20, 2.2);
    },
    viper: function () {
      return S("M32 11c9.5 0 17.5 6 18.4 14.4.6 6-3 10.2-7.2 14.2l-6.4 8c-2.5 3.1-7.1 3.1-9.6 0l-6.4-8c-4.2-4-7.8-8.2-7.2-14.2C14.5 17 22.5 11 32 11Z", C.em) +
        ST("M22.5 19.5 32 25l9.5-5.5M25.5 30.5 32 34.5l6.5-4M28.5 39.5 32 42l3.5-2.5", C.dark, 1.3, ' opacity=".35"') +
        EL(21.8, 26.6, 3.4, 3.8, C.gold) + EL(42.2, 26.6, 3.4, 3.8, C.gold) + '<rect x="21.3" y="23.4" width="1.1" height="6.4" rx=".5" fill="' + C.dark + '"/><rect x="41.7" y="23.4" width="1.1" height="6.4" rx=".5" fill="' + C.dark + '"/>' +
        CI(27.4, 39.2, 1.1, C.dark) + CI(36.6, 39.2, 1.1, C.dark) + ST("M32 48.5v5.5m0 0-2.4 3m2.4-3 2.4 3", C.red, 1.3);
    },
    hood: function () {
      return ST("M32 47c0 5.5-9 6-9 11", C.em2, 5) +
        S("M32 9.5c5.6 0 8.6 4.6 8.6 8.4 0 2.6 6.9 5.6 6.9 14.2C47.5 41.4 40.6 48 32 48s-15.5-6.6-15.5-15.9c0-8.6 6.9-11.6 6.9-14.2 0-3.8 3-8.4 8.6-8.4Z", C.em) +
        S("M32 22c4 0 7.5 3.6 7.5 10S36 45 32 45s-7.5-6.6-7.5-13S28 22 32 22Z", "#a5dfa8", ' opacity=".55"') +
        ST("M26.3 31.2c.4-3.4 3.8-4.6 5.7-1.6 1.9-3 5.3-1.8 5.7 1.6", C.gold, 1.9) + CI(26.7, 33, 1.4, C.dark) + CI(37.3, 33, 1.4, C.dark) +
        ST("M28.5 37.5h7M29 41h6", C.dark, 1, ' opacity=".3"') + EL(32, 15.5, 5.2, 4.6, C.em2) + CI(29.6, 14.6, 1, C.dark) + CI(34.4, 14.6, 1, C.dark) + ST("M32 20v3.4m0 0-1.6 2m1.6-2 1.6 2", C.red, 1);
    },
    scales: function () {
      var o = "", r, c, x, y;
      for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) {
        x = 12 + c * 10 + (r % 2 ? 5 : 0); y = 13 + r * 9; if (x > 50) continue;
        o += S("M" + x + " " + y + "c0 5.5 2.4 9 5 9s5-3.5 5-9c-1.6 1.2-3.2 1.8-5 1.8S" + (x + 1.6) + " " + (y + 1.2) + " " + x + " " + y + "Z", r === 1 && c === 1 ? C.gold : r % 2 ? C.em2 : C.em, ' stroke="' + C.dark + '" stroke-width=".9" stroke-opacity=".5"');
      }
      return o;
    },
    worm: function () { return body("M12 40c5-8 9 4 14-4s9 4 14-4 7 2 10-2", "#c99a7a", 3.6) + head(51, 30.5, -45, "#c99a7a", 0.75); },
    wave: function () {
      return ST("M8 44c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0", C.sky, 2.6) + ST("M8 52c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0", C.sea, 2.6) +
        body("M14 34c6-8 10 4 16-3s10 4 16-3", C.em, 4.2) + head(48, 27, -40, C.em, 0.9);
    },
    branch: function () {
      return ST("M6 22c14 2 30 0 52 6", C.wood, 3.6) + S("M18 20c-2-6 2-10 7-10-1 5-3 8-7 10Z", C.em2) + S("M44 25c1-6 6-8 10-7-2 4-5 7-10 7Z", C.em2) +
        body("M14 22c2 10 8 16 14 12s4-12 10-10 6 10 4 16", C.em, 4) + head(42, 42.5, 95, C.em, 0.9);
    },
    tree: function () {
      return ST("M32 54V34M32 34 18 22M32 34l14-12M18 22l-6-8M18 22l2-10M46 22l6-8M46 22l-2-10M32 34V16", C.cream, 2.6) +
        CI(12, 13, 3.6, C.em) + CI(20, 11, 3.6, C.em) + CI(32, 14, 4.2, C.gold) + CI(44, 11, 3.6, C.em) + CI(52, 13, 3.6, C.em) + S("M22 56h20l-3-5H25Z", C.wood);
    },
    globe: function () {
      return CI(32, 32, 18, C.sea) + S("M22 22c4-2 8 0 9 4s-3 6-6 7-4 5-7 4c-3-4-2-11 4-15ZM36 16c5 1 11 6 12 12-3 2-6-1-8 2s1 7-2 10c-3-1-5-5-4-9s-4-5-3-9 3-6 5-6Z", C.em) +
        ST("M14 32h36M32 14c-6 6-6 30 0 36M32 14c6 6 6 30 0 36", C.cream, 1, ' opacity=".55"') +
        body("M11 40c6 10 30 14 42-2", C.gold, 3.4) + head(53.5, 37, -60, C.gold, 0.8);
    },
    map: function () {
      return S("M10 16l14-5 16 5 14-5v37l-14 5-16-5-14 5Z", C.cream) + ST("M24 11v37M40 16v37", "#c9b98d", 1.2) +
        ST("M16 42c6-2 6-10 12-12s10 6 16 2", C.red, 1.8, ' stroke-dasharray="2.4 2.6"') + S("M46 22c-3.6 0-6 2.6-6 5.8 0 4.4 6 10.2 6 10.2s6-5.8 6-10.2C52 24.6 49.6 22 46 22Z", C.em2) + CI(46, 27.8, 2.2, C.cream);
    },
    pin: function () {
      return S("M32 8c-9 0-15.5 6.6-15.5 15.2C16.5 34.6 32 50 32 50s15.5-15.4 15.5-26.8C47.5 14.6 41 8 32 8Z", C.gold) + CI(32, 23, 6.5, C.dark) +
        body("M20 56c6-4 18-4 24 0", C.em, 3.4) + head(46.5, 57.2, 30, C.em, 0.7);
    },
    flag: function () {
      return ST("M18 10v46", C.cream, 3) + S("M19 12c10-4 16 4 28 0v20c-12 4-18-4-28 0Z", C.em) + ST("M38 15.5c-4 0-6 2-6 4.5s3.5 3 3.5 5.5-2.2 4-5.5 4", C.gold, 2.4) + S("M14 56h10", C.cream, ' stroke="' + C.cream + '" stroke-width="3"');
    },
    compass: function () {
      return CI(32, 32, 20, C.cream) + CI(32, 32, 16.5, C.dark) + ST("M32 17v3M32 44v3M17 32h3M44 32h3", C.cream, 1.6) +
        S("M32 19l4.5 13H27.5Z", C.red) + S("M32 45l-4.5-13h9Z", C.cream) + CI(32, 32, 2.2, C.gold);
    },
    binoc: function () {
      return S("M13 30l5-14h8l2 14ZM51 30l-5-14h-8l-2 14Z", C.em2) + '<rect x="27" y="22" width="10" height="9" rx="2" fill="' + C.em2 + '"/>' +
        CI(20.5, 40, 10.5, C.dark) + CI(43.5, 40, 10.5, C.dark) + CI(20.5, 40, 7.5, C.sea) + CI(43.5, 40, 7.5, C.sea) + CI(18, 37.5, 2.4, "#bfe6f2") + CI(41, 37.5, 2.4, "#bfe6f2");
    },
    journal: function () {
      return '<rect x="14" y="9" width="34" height="46" rx="3.5" fill="' + C.cream + '"/><rect x="14" y="9" width="7" height="46" rx="3" fill="' + C.em2 + '"/>' +
        ST("M26 20h16M26 27h16M26 34h12", "#bfae80", 1.6) + ST("M27 44c3-3 5 2 8-1s5 1 7-1", C.em, 2.2) + S("M42 9h5v12l-2.5-2-2.5 2Z", C.red) +
        S("M54 26 40 52l-3 2 .5-3.6 14-26Z", C.gold);
    },
    calendar: function () {
      return '<rect x="11" y="13" width="42" height="40" rx="5" fill="' + C.cream + '"/><path d="M11 18a5 5 0 0 1 5-5h32a5 5 0 0 1 5 5v6H11Z" fill="' + C.em2 + '"/>' +
        ST("M21 9v8M43 9v8", C.dark, 3) + [0, 1, 2, 3].map(function (i) { return CI(19 + i * 8.6, 32, 1.6, "#bfae80") + CI(19 + i * 8.6, 41, 1.6, "#bfae80"); }).join("") +
        CI(36.2, 41, 6, C.gold) + ST("m33.3 41 2 2 3.8-4", C.dark, 1.8);
    },
    camera: function () {
      return S("M10 22a4 4 0 0 1 4-4h8l3.5-5h13l3.5 5h8a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4Z", C.cream) + CI(32, 34, 11.5, C.dark) + CI(32, 34, 8.5, C.em2) +
        CI(32, 34, 4.4, C.dark) + CI(29.5, 31.5, 1.8, "#d8f0d8") + '<rect x="45" y="21" width="5" height="3" rx="1" fill="' + C.gold + '"/>';
    },
    eye: function () {
      return S("M6 32c7-11 16-16 26-16s19 5 26 16c-7 11-16 16-26 16S13 43 6 32Z", C.cream) + CI(32, 32, 13, C.gold) + CI(32, 32, 13, "url(#ac-iris)") +
        EL(32, 32, 2.6, 11, C.dark) + CI(36.5, 26.5, 2.4, "#fff", ' opacity=".85"');
    },
    quiz: function () {
      return S("M8 20c8-3 16-3 24 2v32c-8-5-16-5-24-2Z", C.cream) + S("M56 20c-8-3-16-3-24 2v32c8-5 16-5 24-2Z", "#eadfb8") + ST("M32 22v32", "#bfae80", 1.2) +
        ST("M13 30h13M13 36h13M13 42h10", "#bfae80", 1.4) + S("M22 9l14-5 14 5-14 5Z", C.dark) + ST("M36 9v6M47 10v7", C.dark, 1.6) + CI(47, 17.6, 1.6, C.gold) +
        ST("M40.5 31.5c0-3 2.4-4.6 4.8-4.6s4.6 1.6 4.6 4.2c0 3.4-4.4 3.4-4.4 6.6", C.em2, 2.6) + CI(45.5, 43, 1.7, C.em2);
    },
    star: function () { return S(starPath(32, 33, 22, 9.5, 5), C.gold) + S(starPath(32, 33, 11, 5, 5), C.em) + spark(51, 13, 2.6); },
    crown: function () {
      return S("M12 46 9 20l12 10 11-17 11 17 12-10-3 26Z", C.gold) + '<rect x="12" y="46" width="40" height="7" rx="2.4" fill="' + C.gold2 + '"/>' +
        CI(32, 36, 3.6, C.em) + CI(21, 39, 2.4, C.red) + CI(43, 39, 2.4, C.red) + CI(9, 20, 2.4, C.gold) + CI(55, 20, 2.4, C.gold) + CI(32, 13, 2.8, C.gold) +
        ST("M15 49.5c4-2 7 2 11 0s7 2 11 0 7 2 11 0", C.em, 1.6);
    },
    cube: function () {
      return S("M32 9 52 20v24L32 55 12 44V20Z", C.em2) + S("M32 9 52 20 32 31 12 20Z", C.em) + S("M32 31v24l20-11V20Z", C.dark, ' opacity=".35"') +
        ST("M32 31v24M12 20l20 11 20-11", C.cream, 1.2, ' opacity=".6"') + body("M17 25c6 3 10 0 15 3", C.gold, 2.2);
    },
    ring: function () { return ST("M16 34a16 10 0 1 0 32 0a16 10 0 1 0-32 0", C.cream, 2, ' stroke-dasharray="3 3"') + body("M20 22c8-8 24-8 28 4", C.em, 4) + head(48.5, 28, 80, C.em, 0.85) + S("M42 44l6 2-2 6", C.cream, ' stroke="' + C.cream + '" stroke-width="2"'); },
    leaf: function () { return S("M14 50C12 30 26 14 52 12c2 24-14 40-38 38Z", C.em) + ST("M14 50c10-12 22-24 34-34", C.em2, 2) + ST("M26 38l-1-8M34 30l-2-8M30 34l8 1M38 26l7 1", C.em2, 1.4); },
    layers: function () { return S("M32 42 10 32l22-10 22 10Z", C.em2) + S("M32 34 10 24l22-10 22 10Z", C.em) + S("M32 50 10 40l4-2 18 8 18-8 4 2Z", C.gold); },
    flame: function () { return S("M32 56c-11 0-17-8-17-17 0-10 8-14 9-24 5 4 7 8 7 13 3-2 4-5 4-9 7 5 14 12 14 21 0 9-6 16-17 16Z", C.red) + S("M32 56c-5.5 0-9-4-9-9 0-6 5-8 6-13 6 4 12 7 12 14 0 5-3.5 8-9 8Z", C.gold); },
    bolt: function () { return S("M36 6 14 36h14l-4 22 24-32H34Z", C.gold) + ST("M36 6 14 36h14l-4 22", C.gold2, 1.2); },
    target: function () { return CI(32, 32, 20, C.cream) + CI(32, 32, 14, C.red) + CI(32, 32, 8, C.cream) + CI(32, 32, 3.4, C.red) + ST("M32 32 50 14", C.dark, 2) + S("M50 14l1-6 5 5-6 1Z", C.gold); },
    sat: function () { return '<rect x="26" y="26" width="12" height="12" rx="2" fill="' + C.cream + '" transform="rotate(45 32 32)"/>' + S("M10 22l10-10 8 8-10 10Z", C.sky) + S("M54 42 44 52l-8-8 10-10Z", C.sky) + ST("M24 16l8 8M40 40l8 8", C.cream, 1.6) + ST("M44 18c2 2 2 5 0 7M48 14c4 4 4 11 0 15", C.gold, 1.8); },
    compare: function () { return '<rect x="9" y="14" width="20" height="36" rx="4" fill="' + C.cream + '"/><rect x="35" y="14" width="20" height="36" rx="4" fill="' + C.cream + '"/>' + body("M13 40c3-8 8-2 11-12", C.em, 2.6) + body("M39 40c3-8 8-2 11-12", C.gold, 2.6) + ST("M30 32h4", C.cream, 2); },
    heart: function () { return S("M32 52S10 39 10 24c0-7 5-12 11.5-12 4.6 0 8.2 2.8 10.5 6.6C34.3 14.8 37.9 12 42.5 12 49 12 54 17 54 24c0 15-22 28-22 28Z", C.red) + ST("M17 30c5-6 9 4 14-2s9 4 14-2", C.cream, 2.2, ' opacity=".8"'); },
    bell: function () {
      return S("M32 10c-9 0-14 7-14 16v10l-5 8h38l-5-8V26c0-9-5-16-14-16Z", C.gold) + ST("M18 44h28", C.gold2, 2) + CI(32, 49.5, 4, C.gold2) +
        S("M26 9c-4-4-10-2-10 2 4 1 7 0 10-2ZM38 9c4-4 10-2 10 2-4 1-7 0-10-2Z", C.em2) + CI(32, 9, 2.6, C.red);
    },
    gift: function () {
      return '<rect x="11" y="26" width="42" height="28" rx="3" fill="' + C.red + '"/><rect x="9" y="19" width="46" height="9" rx="2.5" fill="' + C.red2 + '"/>' +
        '<rect x="28.5" y="19" width="7" height="35" fill="' + C.gold + '"/>' + S("M32 19c-4-9-14-11-14-5 0 4 8 5 14 5Zm0 0c4-9 14-11 14-5 0 4-8 5-14 5Z", C.gold) +
        ST("M16 40c3-3 5 3 8 0", C.em, 2.2) + ST("M40 40c3-3 5 3 8 0", C.em, 2.2);
    },
    ornament: function () {
      return ST("M32 4v6", C.gold, 1.6) + '<rect x="27" y="9" width="10" height="6" rx="1.6" fill="' + C.gold + '"/>' + CI(32, 35, 20, C.red) + CI(32, 35, 20, "url(#ac-shine)") +
        body("M13 33c6 6 10-6 16 0s10-6 16 0 6 2 6 2", C.em, 3.4) + ST("M15 43c5 4 29 4 34 0", C.gold, 1.4, ' stroke-dasharray="1 3"') + CI(25, 26, 3, "#fff", ' opacity=".55"');
    },
    house: function () {
      return S("M10 30 32 12l22 18v24H10Z", C.wood) + S("M6 31 32 9l26 22-3 3L32 15 9 34Z", "#5c3a22") + S("M9 30c4-4 8-8 12-10 0 3-2 5-1 7 2-2 4-6 7-8 1 3 0 5 2 6 2-3 4-6 6-7 1 3-1 5 1 6", C.snow, ' opacity=".95"') +
        '<rect x="27" y="38" width="10" height="16" rx="1.4" fill="#4a2c18"/><rect x="15" y="33" width="9" height="8" rx="1" fill="' + C.gold + '"/><rect x="40" y="33" width="9" height="8" rx="1" fill="' + C.gold + '"/>' + CI(35, 46, 0.9, C.gold);
    },
    gem: function () { return S("M20 12h24l10 12-22 28L10 24Z", C.em) + S("M10 24h44L32 52Z", C.em2) + ST("M20 12l6 12 6-12 6 12 6-12M26 24l6 28 6-28", "#d6f5dc", 1, ' opacity=".7"') + spark(50, 10, 3); },
    egg: function () { return eggShape(32, 33, 17, C.cream, C.gold, C.em); },
    moon: function () { return S("M40 10c-12 2-20 12-20 24 0 12 9 21 21 21 4 0 8-1 11-3-14 1-24-8-24-21 0-9 5-17 12-21Z", C.gold) + spark(46, 22, 3) + spark(52, 36, 2) + CI(18, 16, 1.2, C.cream); },
    door: function () {
      return S("M16 56V22c0-9 7-14 16-14s16 5 16 14v34Z", C.wood) + S("M20 56V23c0-7 5-11 12-11s12 4 12 11v33Z", C.red2) + CI(38.5, 36, 1.8, C.gold) +
        CI(32, 22, 6.5, "none", ' stroke="' + C.em + '" stroke-width="3"') + CI(32, 15.8, 1.3, C.red) + ST("M10 56h44", C.cream, 2.6);
    },
    question: function () { return ST("M23 22c0-6 4.4-10 9.6-10C38 12 42 15.6 42 21c0 7.6-9.6 7.8-9.6 15", C.cream, 6) + CI(32.4, 47, 3.8, C.cream); },
    key: function () { return CI(22, 32, 10, "none", ' stroke="' + C.gold + '" stroke-width="5"') + ST("M32 32h22M46 32v8M52 32v6", C.gold, 5); },
    sprout: function () { return ST("M32 54V30", C.em2, 3) + S("M32 34c-2-10-10-14-18-12 2 9 10 13 18 12Z", C.em) + S("M32 30c2-10 10-15 19-13-2 10-10 14-19 13Z", C.em) + S("M18 54h28l-3-6H21Z", C.wood); },
    spark: function () { return spark(32, 32, 16) + spark(50, 16, 5) + spark(15, 48, 4); },
    cake: function () { return '<rect x="12" y="32" width="40" height="20" rx="3" fill="' + C.cream + '"/>' + S("M12 38c4 4 8-2 13 2s8-2 13 2 10-2 14 0v-6H12Z", C.red) + ST("M24 32v-9M32 32v-11M40 32v-9", C.gold, 2.6) + EL(24, 19.5, 1.6, 2.6, C.gold) + EL(32, 17.5, 1.6, 2.6, C.gold) + EL(40, 19.5, 1.6, 2.6, C.gold) + ST("M8 52h48", C.cream, 3); },
    trophy: function () { return cup(C.gold, C.gold2, C.em); },
    hourglass: function () { return S("M18 8h28v4c0 9-9 13-9 20s9 11 9 20v4H18v-4c0-9 9-13 9-20s-9-11-9-20Z", C.cream) + S("M23 52c0-5 9-8 9-14 0 6 9 9 9 14Z", C.gold) + S("M24 16h16c-2 5-8 8-8 10 0-2-6-5-8-10Z", C.gold) + ST("M16 8h32M16 56h32", C.wood, 3); },
    lock: function () { return '<rect x="16" y="28" width="32" height="24" rx="4" fill="' + C.cream + '"/>' + ST("M22 28v-6a10 10 0 0 1 20 0v6", C.cream, 5) + CI(32, 39, 3.4, C.dark); }
  };
  E.house2 = E.house;
  function spark(x, y, r) { return S("M" + x + " " + (y - r) + "C" + (x + r * 0.18) + " " + (y - r * 0.18) + " " + (x + r * 0.18) + " " + (y - r * 0.18) + " " + (x + r) + " " + y + "C" + (x + r * 0.18) + " " + (y + r * 0.18) + " " + (x + r * 0.18) + " " + (y + r * 0.18) + " " + x + " " + (y + r) + "C" + (x - r * 0.18) + " " + (y + r * 0.18) + " " + (x - r * 0.18) + " " + (y + r * 0.18) + " " + (x - r) + " " + y + "C" + (x - r * 0.18) + " " + (y - r * 0.18) + " " + (x - r * 0.18) + " " + (y - r * 0.18) + " " + x + " " + (y - r) + "Z", "#fff6d6"); }
  function starPath(cx, cy, R, r, n) { var d = "", i, a; for (i = 0; i < n * 2; i++) { a = Math.PI / n * i - Math.PI / 2; d += (i ? "L" : "M") + (cx + Math.cos(a) * (i % 2 ? r : R)).toFixed(2) + " " + (cy + Math.sin(a) * (i % 2 ? r : R)).toFixed(2); } return d + "Z"; }
  function eggShape(cx, cy, r, base, band, dots) {
    var top = cy - r * 1.25, bot = cy + r;
    var d = "M" + cx + " " + top + "C" + (cx + r * 0.75) + " " + top + " " + (cx + r) + " " + (cy - r * 0.15) + " " + (cx + r) + " " + (cy + r * 0.2) + "C" + (cx + r) + " " + (bot - r * 0.25) + " " + (cx + r * 0.55) + " " + bot + " " + cx + " " + bot +
      "C" + (cx - r * 0.55) + " " + bot + " " + (cx - r) + " " + (bot - r * 0.25) + " " + (cx - r) + " " + (cy + r * 0.2) + "C" + (cx - r) + " " + (cy - r * 0.15) + " " + (cx - r * 0.75) + " " + top + " " + cx + " " + top + "Z";
    var zig = "M" + (cx - r * 0.98) + " " + cy; for (var i = 1; i <= 8; i++) zig += "L" + (cx - r * 0.98 + i * r * 0.245).toFixed(2) + " " + (cy + (i % 2 ? -r * 0.22 : 0)).toFixed(2);
    return S(d, base) + ST(zig, band, r * 0.16) + CI(cx - r * 0.35, cy + r * 0.5, r * 0.1, dots) + CI(cx + r * 0.3, cy + r * 0.55, r * 0.1, dots) + CI(cx, cy - r * 0.62, r * 0.1, dots) + CI(cx - r * 0.42, cy - r * 0.5, r * 0.18, "#fff", ' opacity=".5"');
  }
  function cup(c1, c2, acc) {
    return S("M20 10h24v12c0 9-5 15-12 15s-12-6-12-15Z", c1) + ST("M20 14h-6c0 7 3 11 8 12M44 14h6c0 7-3 11-8 12", c1, 3) +
      S("M29 36h6v8h-6Z", c2) + S("M22 44h20l2 6H20Z", c1) + '<rect x="17" y="50" width="30" height="6" rx="1.6" fill="' + c2 + '"/>' +
      ST("M24.5 18c2.5-3 4 3 7 0s4.5 3 7 0", acc, 2.2) + S("M23 12h4v10c0 3 1 6 3 8-4-1-7-4-7-9Z", "#fff", ' opacity=".28"');
  }
  // ---- the frames: one shape per rarity ----
  function rosette(n, R, r) { var d = "", i, a, a2; for (i = 0; i < n; i++) { a = Math.PI * 2 / n * i - Math.PI / 2; a2 = a + Math.PI / n; d += (i ? "L" : "M") + (50 + Math.cos(a) * R).toFixed(2) + " " + (50 + Math.sin(a) * R).toFixed(2) + "Q" + (50 + Math.cos(a2) * r * 1.02).toFixed(2) + " " + (50 + Math.sin(a2) * r * 1.02).toFixed(2) + " " + (50 + Math.cos(a + Math.PI * 2 / n) * R).toFixed(2) + " " + (50 + Math.sin(a + Math.PI * 2 / n) * R).toFixed(2); } return d + "Z"; }
  function hexPath(R) { var d = "", i, a; for (i = 0; i < 6; i++) { a = Math.PI / 3 * i - Math.PI / 2; d += (i ? "L" : "M") + (50 + Math.cos(a) * R).toFixed(2) + " " + (50 + Math.sin(a) * R).toFixed(2); } return d + "Z"; }
  function laurel(col) {
    var o = "", i, a, x, y;
    for (i = 0; i < 7; i++) {
      a = (200 + i * 18) * Math.PI / 180; x = 50 + Math.cos(a) * 44; y = 50 + Math.sin(a) * 44;
      o += EL(x, y, 4.4, 1.9, col, ' transform="rotate(' + (i * 18 + 200 + 70) + " " + x.toFixed(1) + " " + y.toFixed(1) + ')"');
      a = (340 - i * 18) * Math.PI / 180; x = 50 + Math.cos(a) * 44; y = 50 + Math.sin(a) * 44;
      o += EL(x, y, 4.4, 1.9, col, ' transform="rotate(' + (340 - i * 18 - 70) + " " + x.toFixed(1) + " " + y.toFixed(1) + ')"');
    }
    return o;
  }
  var DISK_R = { common: 37, uncommon: 36, rare: 35, epic: 34, legendary: 32 };
  function frame(rar, theme) {
    var disk = theme === "ny" ? "url(#ac-disk-ny)" : theme === "xmas" ? "url(#ac-disk-x)" : "url(#ac-disk)", R = DISK_R[rar] || 37, o = "";
    if (rar === "common") o = CI(50, 50, 45, "url(#ac-r-common)") + CI(50, 50, 41.5, "none", ' stroke="#fff" stroke-opacity=".35" stroke-width="1"');
    else if (rar === "uncommon") {
      o = CI(50, 50, 46, "url(#ac-r-uncommon)") + CI(50, 50, 40.5, "none", ' stroke="#eaf7d8" stroke-opacity=".55" stroke-width="1.2"');
      for (var i = 0; i < 12; i++) { var a = Math.PI / 6 * i; o += CI(50 + Math.cos(a) * 43.3, 50 + Math.sin(a) * 43.3, 1.25, "#eaf7d8", ' opacity=".8"'); }
    } else if (rar === "rare") o = S(hexPath(48), "url(#ac-r-rare)", ' stroke="#0d4250" stroke-width="1" stroke-linejoin="round"') + S(hexPath(42.5), "none", ' stroke="#d4f3f7" stroke-opacity=".6" stroke-width="1.2" stroke-linejoin="round"');
    else if (rar === "epic") o = S(rosette(10, 48, 40), "url(#ac-r-epic)", ' stroke="#3a2061" stroke-width="1"') + CI(50, 50, 39.5, "none", ' stroke="#efe1ff" stroke-opacity=".6" stroke-width="1.2"');
    else o = S(starPath(50, 50, 49, 41, 16), "url(#ac-r-legendary)", ' stroke="#7c5a12" stroke-width=".8" stroke-linejoin="round"') + CI(50, 50, 38, "url(#ac-r-legendary)") + CI(50, 50, 35.5, "none", ' stroke="#fff3c4" stroke-width="1.2"');
    var hex = rar === "rare";
    o += (hex ? S(hexPath(R + 4), disk) : CI(50, 50, R, disk)) + (hex ? S(hexPath(R + 4), "url(#ac-scl)", ' opacity=".9"') : CI(50, 50, R, "url(#ac-scl)", ' opacity=".9"'));
    if (theme === "ny") o += CI(28, 30, 0.9, "#fff") + CI(70, 26, 1.1, "#fff") + CI(74, 62, 0.8, "#fff") + CI(26, 66, 0.8, "#dfe8ff") + spark(72, 40, 2.2);
    return o;
  }
  function xmasDeco() {
    return S("M14 30c6-14 20-24 36-24s30 10 36 24c-4-3-8-4-10-2-2-4-6-5-9-3-3-4-8-5-12-2-4-3-9-3-12 1-3-2-7-1-9 2-3-2-7-2-10 1-3-1-6-1-10 3Z", "#fff", ' opacity=".95"') +
      S("M50 4c-4-4-12-4-15 1 3 3 9 4 15-1Z", "#1f6b3a") + S("M50 4c4-4 12-4 15 1-3 3-9 4-15-1Z", "#1f6b3a") + ST("M38 3.6c3 .6 8 .6 12 .4M62 3.6c-3 .6-8 .6-12 .4", "#13492a", 0.8) +
      CI(46.5, 6.5, 2.6, "#c8363f") + CI(53.5, 6.5, 2.6, "#c8363f") + CI(50, 2.8, 2.4, "#e04650") + CI(45.7, 5.7, 0.8, "#fff", ' opacity=".7"') +
      S("M22 84h56l-5 5 5 5H58l-8 4-8-4H22l5-5Z", "url(#ac-ribbon)") + S("M42 84h16v10H42Z", "#a52532") +
      CI(20, 44, 1.2, "#fff") + CI(82, 50, 1.4, "#fff") + CI(76, 76, 1, "#fff");
  }
  function defs() {
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="ac-r-common" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7d4bf"/><stop offset=".5" stop-color="#8ea486"/><stop offset="1" stop-color="#5f7658"/></linearGradient>' +
      '<linearGradient id="ac-r-uncommon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd98f"/><stop offset=".5" stop-color="#2f9a55"/><stop offset="1" stop-color="#17623a"/></linearGradient>' +
      '<linearGradient id="ac-r-rare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe0ea"/><stop offset=".5" stop-color="#23819a"/><stop offset="1" stop-color="#11505f"/></linearGradient>' +
      '<linearGradient id="ac-r-epic" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cbb0ef"/><stop offset=".5" stop-color="#7a52a8"/><stop offset="1" stop-color="#46296f"/></linearGradient>' +
      '<linearGradient id="ac-r-legendary" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".35" stop-color="#e9c45c"/><stop offset=".7" stop-color="#c09032"/><stop offset="1" stop-color="#8a6417"/></linearGradient>' +
      '<radialGradient id="ac-disk" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#2a6a45"/><stop offset=".7" stop-color="#173f2a"/><stop offset="1" stop-color="#0f2c1d"/></radialGradient>' +
      '<radialGradient id="ac-disk-x" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#21603b"/><stop offset=".7" stop-color="#123a24"/><stop offset="1" stop-color="#0b2618"/></radialGradient>' +
      '<radialGradient id="ac-disk-ny" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#2d3f78"/><stop offset=".7" stop-color="#16244a"/><stop offset="1" stop-color="#0c1530"/></radialGradient>' +
      '<linearGradient id="ac-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".45" stop-color="#e2b84f"/><stop offset="1" stop-color="#a87a22"/></linearGradient>' +
      '<linearGradient id="ac-ribbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2505a"/><stop offset="1" stop-color="#9c1f2c"/></linearGradient>' +
      '<radialGradient id="ac-iris" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#e9c75e" stop-opacity="0"/><stop offset="1" stop-color="#8a5a12" stop-opacity=".75"/></radialGradient>' +
      '<radialGradient id="ac-shine" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>' +
      '<pattern id="ac-scl" width="8" height="6" patternUnits="userSpaceOnUse"><path d="M0 6a4 4 0 0 1 8 0M-4 3a4 4 0 0 1 8 0M4 3a4 4 0 0 1 8 0" fill="none" stroke="#bfe8c8" stroke-opacity=".07" stroke-width=".8"/></pattern>' +
      "</defs></svg>";
  }
  // a badge: o = { rar, ic, theme ("xmas" | "ny" | ""), mystery (a "?"), size, label }
  function badge(o) {
    var rar = o.rar === "mythic" ? "legendary" : o.rar || "common", ic = o.mystery ? "question" : o.ic;
    var em = E[ic] ? E[ic]() : fallback(ic), sc = (DISK_R[rar] || 37) * 2 / 64 * 0.86;
    return '<svg class="ac-badge" viewBox="0 0 100 100" width="' + (o.size || 64) + '" height="' + (o.size || 64) + '" aria-hidden="true" focusable="false">' +
      frame(rar, o.theme) + '<g transform="translate(50 50) scale(' + sc.toFixed(3) + ') translate(-32 -32)">' + em + "</g>" + (o.theme === "xmas" ? xmasDeco() : "") + "</svg>";
  }
  // anything without its own drawing: the app's line icon, in cream, centred
  function fallback(ic) {
    var f = window.SL_ACH_ICON ? window.SL_ACH_ICON(ic, 40) : "";
    return f ? '<g transform="translate(12 12)" color="' + C.cream + '">' + f.replace("<svg ", '<svg x="0" y="0" ') + "</g>" : E.star();
  }
  // the trophy for an event (the Trophies place): its theme's colours
  function trophy(theme, size) {
    var t = { xmas: ["#e6c262", "#b98b2c", "#c8363f", "url(#ac-disk-x)"], ny: ["#dfe6ef", "#9aa7b8", "#e6c262", "url(#ac-disk-ny)"], halloween: ["#f0a040", "#a8621c", "#5b2a7a", "url(#ac-disk)"] }[theme] || ["#e6c262", "#b98b2c", "#5fbf78", "url(#ac-disk)"];
    return '<svg class="ac-trophy-art" viewBox="0 0 64 64" width="' + (size || 72) + '" height="' + (size || 72) + '" aria-hidden="true" focusable="false">' + CI(32, 32, 31, t[3]) + CI(32, 32, 31, "url(#ac-scl)") +
      '<g transform="translate(32 33) scale(.8) translate(-32 -32)">' + cup(t[0], t[1], t[2]) + "</g>" + (theme === "xmas" ? S("M26 10c-3-3-8-3-10 1 2 2 6 2 10-1ZM26 10c3-3 8-3 10 1-2 2-6 2-10-1Z", "#2f8a4f") + CI(24, 11.5, 1.8, "#c8363f") + CI(28, 11.5, 1.8, "#c8363f") : "") +
      (theme === "ny" ? spark(50, 14, 3) + spark(14, 20, 2) + spark(52, 46, 1.8) : "") + "</svg>";
  }
  function egg(found, size) {
    return '<svg class="ac-egg-art" viewBox="0 0 64 64" width="' + (size || 40) + '" height="' + (size || 40) + '" aria-hidden="true" focusable="false">' +
      (found ? eggShape(32, 35, 18, "url(#ac-gold)", C.em2, C.red) : eggShape(32, 35, 18, "#9aa89a", "#c6cfc4", "#c6cfc4")) + "</svg>";
  }
  function serpentBig(size) {
    return '<svg class="ac-serpent" viewBox="0 0 100 100" width="' + (size || 160) + '" height="' + (size || 160) + '" aria-hidden="true" focusable="false">' + frame("legendary", "xmas") +
      '<g transform="translate(50 50) scale(1.02) translate(-32 -32)">' + E.serpent() + "</g>" + xmasDeco() + "</svg>";
  }
  window.SL_ACH_ART = { badge: badge, trophy: trophy, egg: egg, serpent: serpentBig, defs: defs, emblems: Object.keys(E), snake: function (d, col, w) { return body(d, col || C.em, w || 4); }, head: head };
})();
