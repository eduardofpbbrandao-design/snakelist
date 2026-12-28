/* SnakeList events preview - Cursor customization (Settings -> Appearance -> Cursor, and SL_EVENTS.cursor.open()).
   A pointer STYLE (real cursor shapes with an exact hotspot - including "My Snake", a snake of the species you
   choose), a SIZE, a COLOUR (or a colour mode), a TRAIL, a CLICK effect and a HOVER effect, plus Advanced settings,
   named saved presets ("Save" under "Reset to the normal pointer") and seasonal collections (Christmas, New Year,
   Halloween, Anniversary).
   The mouse pointer itself changes: each style is drawn as SVG and turned into crisp PNGs (1x and 2x, via
   image-set), at most 32 x 32 px, with a matching pointer for links and buttons. The default ("Normal Pointer") is
   the computer's own arrow.
   Locks: some items are earned with achievements, Advent doors or seasonal events (see CAT below). Locked ones show
   what earns them and can be PREVIEWED, never equipped, until earned; once earned they stay earned (sl-ev-cursor-unlocks,
   also kept in the account). An unlock shows a message with a Preview button - it never changes the cursor by itself.
   Who gets it: the whole set is a subscriber benefit (as before); items you EARNED work for everyone.
   Only on devices with a real mouse or trackpad (any-pointer: fine + any-hover: hover); touch input is ignored, so
   hybrid laptops keep a normal finger experience. Text fields, disabled controls and anything with its own cursor
   (map dragging, 3D rotating, resizing) keep the system cursor.
   Effects are drawn on ONE transparent canvas that ignores clicks; its drawing loop only runs while something is
   moving and stops by itself (and when the tab is hidden). With "reduce motion" on, moving trails become a still glow
   and click effects a quick fade.
   Saved in this browser and, when signed in, in the account (prefs/{uid}.cursor, as 4 short strings - the Firestore
   rule allows a map of at most 4 keys; the app's Click effect for everyone, window.SL_CLICKFX, is kept in p as "tap", and its Text size, window.SL_TS, as "ts"). If a subscription ends, the normal pointer comes back; choices are kept.
   Christmas items stay hidden while the Christmas event isn't public (config.js xmasPublic). */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV) return;
  var D = document, CFG = EV.cfg, esc = EV.esc, ic = EV.art.icon, KEY = "sl-ev-cursor", PKEY = "sl-ev-cursor-presets", UKEY = "sl-ev-cursor-unlocks";
  var MQ = window.matchMedia ? matchMedia("(any-pointer: fine) and (any-hover: hover)") : { matches: false };
  var MAXP = (CFG.cursor && CFG.cursor.maxPresets) || 12;

  /* ================= the catalogue ================= */
  // lock: { ach: id } an app achievement, { sea: id } a seasonal achievement (config.js), { door: n } an Advent door
  // season: which seasonal collection it belongs to (shown in the Seasonal tab)
  var STYLES = [
    { id: "system", name: "Normal Pointer", note: "your computer's own arrow" }, { id: "classic", name: "Classic Pointer" }, { id: "modern", name: "Modern Arrow" }, { id: "dot", name: "Minimal Dot" },
    { id: "cross", name: "Precision Crosshair" }, { id: "diamond", name: "Emerald Diamond" }, { id: "head", name: "Snake Head" },
    { id: "leaf", name: "Leaf Pointer" }, { id: "snake", name: "My Snake", note: "a snake of the species you choose" },
    { id: "fang", name: "Snake Fang", lock: { ach: "xMystery" } }, { id: "camera", name: "Camera Accent", lock: { ach: "ph25" } },
    { id: "compass", name: "Compass", lock: { ach: "rng250" } }, { id: "gserpent", name: "Golden Serpent", lock: { ach: "sp500" } },
    { id: "xstar", name: "Christmas Star", season: "xmas", lock: { sea: "f-pioneer" } }, { id: "candycane", name: "Candy Cane", season: "xmas", lock: { sea: "x-enth15" } },
    { id: "gsnake", name: "Golden Snake", season: "xmas", lock: { door: 5 } }, { id: "flake", name: "Snowflake", season: "xmas", lock: { door: 20 } },
    { id: "eshead", name: "Emerald Snake Head", season: "xmas", lock: { door: 16 } },
    { id: "festive", name: "Festive Emerald", season: "xmas", lock: { door: 13 } }, { id: "winter", name: "Winter Serpent", season: "xmas", lock: { door: 10 } },
    { id: "xserpent", name: "Legendary Christmas Serpent", season: "xmas", lock: { sea: "x-perfect" }, legendary: true },
    { id: "ny2027", name: "Golden 2027 Pointer", season: "ny", lock: { sea: "n-collector" } }, { id: "midstar", name: "Midnight Star", season: "ny", lock: { sea: "n-midnight" } },
    { id: "nyserpent", name: "New Year Serpent", season: "ny", lock: { sea: "n-explorer" } }, { id: "silverc", name: "Silver Celebration", season: "ny", lock: { sea: "n-begin" } },
    { id: "eyes", name: "Glowing Eyes", season: "halloween", lock: { sea: "h-spooky" } }
  ];
  var COLOURS = [
    { id: "emerald", name: "Classic Emerald", hex: "#16A34A" }, { id: "forest", name: "Forest Green", hex: "#166534" }, { id: "lime", name: "Lime", hex: "#84CC16" },
    { id: "ocean", name: "Ocean Blue", hex: "#0284C7" }, { id: "ice", name: "Ice Blue", hex: "#7DD3FC" }, { id: "purple", name: "Royal Purple", hex: "#9333EA" },
    { id: "red", name: "Ruby Red", hex: "#DC2626" }, { id: "orange", name: "Sunset Orange", hex: "#F97316" }, { id: "gold", name: "Christmas Gold", hex: "#EAB308" },
    { id: "white", name: "Snow White", hex: "#F8FAFC" }, { id: "black", name: "Midnight Black", hex: "#111827" }, { id: "pink", name: "Rose Pink", hex: "#EC4899" },
    { id: "silver", name: "Silver Celebration", hex: "#C0C7D1", season: "ny", lock: { sea: "n-complete" } },
    { id: "anniv", name: "Anniversary Gold", hex: "#D4A017", season: "anniv", lock: { sea: "a-birthday" } }
  ];
  var MODES = [
    { id: "solid", name: "Single colour" }, { id: "rainbow", name: "Rainbow" }, { id: "gradient", name: "Gradient" }, { id: "adaptive", name: "Adaptive contrast" },
    { id: "twotone", name: "Two-tone" }, { id: "metal", name: "Metallic gold" }, { id: "frost", name: "Frosted" }
  ];
  // trails: id, name, and how it is drawn (see Fx)
  var TRAILS = [
    { id: "none", name: "None" }, { id: "glow", name: "Soft Glow" }, { id: "trail", name: "Snake Trail" }, { id: "golden", name: "Golden Sparkles" },
    { id: "snow", name: "Snowflake" }, { id: "rainbow", name: "Rainbow" }, { id: "firefly", name: "Firefly" }, { id: "leaves", name: "Forest Leaves" },
    { id: "frost", name: "Frost" }, { id: "sparkle", name: "Star Dust" }, { id: "ripple", name: "Water Ripple" },
    { id: "emerald", name: "Emerald Glow", lock: { ach: "sp25" } }, { id: "scales", name: "Serpent Scales", lock: { ach: "fam10" } },
    { id: "aurora", name: "Aurora", lock: { ach: "cont5" } }, { id: "gserpent", name: "Golden Serpent", lock: { ach: "sp1000" } },
    { id: "lights", name: "Christmas Lights", season: "xmas", lock: { sea: "x-streak3" } }, { id: "snowfall", name: "Falling Snowflakes", season: "xmas", lock: { sea: "x-almost20" } },
    { id: "gholiday", name: "Golden Holiday Sparkles", season: "xmas", lock: { door: 24 } }, { id: "frostsnake", name: "Frosted Snake", season: "xmas", lock: { door: 3 } },
    { id: "candy", name: "Candy Cane Particles", season: "xmas", lock: { door: 2 } },
    { id: "fireworks", name: "Golden Fireworks", season: "ny", lock: { sea: "n-explorer" } }, { id: "midstars", name: "Midnight Stars", season: "ny", lock: { sea: "n-midnight" } },
    { id: "celebr", name: "Celebration Sparkles", season: "ny", lock: { sea: "n-begin" } }, { id: "goldpulse", name: "Gold Pulse", season: "ny", lock: { sea: "n-collector" } },
    { id: "ember", name: "Ember", season: "halloween", lock: { sea: "h-spooky" } }
  ];
  var CLICKS = [
    { id: "none", name: "None" }, { id: "ripple", name: "Soft Ripple" }, { id: "pulse", name: "Emerald Pulse" }, { id: "spark", name: "Golden Spark" },
    { id: "rainbow", name: "Rainbow Pulse" }, { id: "scaleburst", name: "Snake Scale Burst" }, { id: "frostring", name: "Frost Ring" }, { id: "leafburst", name: "Leaf Burst" },
    { id: "star", name: "Star Flash", lock: { ach: "qMaster" } }, { id: "ring", name: "Rotating Ring", lock: { ach: "m3d25" } },
    { id: "snowburst", name: "Snow Burst", season: "xmas", lock: { sea: "x-explorer" } }, { id: "magic", name: "Christmas Magic", season: "xmas", lock: { door: 12 } },
    { id: "starpulse", name: "Star Pulse", season: "xmas", lock: { door: 22 } }, { id: "festive", name: "Festive Sparkle", season: "xmas", lock: { door: 9 } },
    { id: "ornament", name: "Golden Ornament Glow", season: "xmas", lock: { sea: "x-deco" } },
    { id: "firework", name: "Firework Pulse", season: "ny", lock: { sea: "n-begin" } }, { id: "goldring", name: "Golden Ring", season: "ny", lock: { sea: "n-explorer" } },
    { id: "starburst", name: "Star Burst", season: "ny", lock: { sea: "n-midnight" } }, { id: "nysparkle", name: "New Year Sparkle", season: "ny", lock: { sea: "n-collector" } }
  ];
  var HOVERS = [
    { id: "match", name: "Matching Pointer", note: "your cursor, lit up in gold, on links and buttons" }, { id: "classic", name: "Classic", note: "the usual hand on links and buttons" }, { id: "glow", name: "Subtle Glow" }, { id: "ring", name: "Ring Highlight" },
    { id: "expand", name: "Gentle Expansion" }, { id: "accent", name: "Accent Change" }, { id: "dotexp", name: "Minimal Dot Expansion" }
  ];
  var SEASONS = [["xmas", "Christmas"], ["ny", "New Year"], ["halloween", "Halloween"], ["anniv", "Anniversary"]];
  var KINDS = { style: STYLES, colour: COLOURS, trail: TRAILS, click: CLICKS, hover: HOVERS, mode: MODES };
  var PKEYS = { style: "style", colour: "colour", trail: "effect", click: "click", hover: "hover", mode: "mode" };
  function find(kind, id) { return (KINDS[kind] || []).filter(function (x) { return x.id === id; })[0] || null; }
  var DEF = { style: "system", size: "normal", colour: "emerald", custom: "#16A34A", mode: "solid", effect: "none", click: "none", hover: "match", snake: "",
              len: 50, intensity: 60, fade: 50, psize: 100, speed: 100, clickOn: true, hoverOn: true, reduced: false };
  // older saves ({ colour, effect } with the first set of colours) carry over
  var OLDC = { green: "emerald", blue: "ocean" };
  function norm(p) {
    p = Object.assign({}, DEF, p || {});
    if (OLDC[p.colour]) p.colour = OLDC[p.colour];
    if (p.colour === "rainbow") { p.colour = "emerald"; p.mode = "rainbow"; }
    if (p.colour !== "custom" && !find("colour", p.colour)) p.colour = "emerald";
    ["style", "trail", "click", "hover", "mode"].forEach(function (k) { if (!find(k, p[PKEYS[k]])) p[PKEYS[k]] = DEF[PKEYS[k]]; });
    if (["small", "normal", "large"].indexOf(p.size) < 0) p.size = "normal";
    if (!/^#[0-9a-f]{6}$/i.test(p.custom)) p.custom = DEF.custom;
    ["len", "intensity", "fade"].forEach(function (k) { p[k] = Math.max(10, Math.min(100, +p[k] || DEF[k])); });
    ["psize", "speed"].forEach(function (k) { p[k] = Math.max(50, Math.min(150, +p[k] || DEF[k])); });
    p.clickOn = p.clickOn !== false; p.hoverOn = p.hoverOn !== false; p.reduced = !!p.reduced;
    return p;
  }
  var pref = norm(EV.ls.get(KEY, {}) || {});
  var presets = (EV.ls.get(PKEY, []) || []).filter(function (x) { return x && x.name; }).slice(0, MAXP);
  var unlocks = EV.ls.get(UKEY, {}) || {};

  /* ================= locks ================= */
  function xmasShown() { return EV.xmasOn ? EV.xmasOn() : !(EV.pub && !CFG.xmasPublic); }
  function visible(it) { return !(it.season === "xmas" && !xmasShown()); }
  function seaEarned() { return EV.seasonal ? EV.seasonal.earned() : {}; }
  // a door's cursor reward unlocks once the door is open - a door reserved for a later day with a skip only on its day
  // (like the rest of its reward), and never from a clock we can't trust
  function doorOpen(n) {
    try {
      var st = EV.advent && EV.advent.state(); if (!(st && st.doors && st.doors[n])) return false;
      var L = window.SL_ADVENT_LOGIC, E = EV.event && EV.event("xmas2026"), now = EV.time.now();
      if (L && E && L.wasReserved(E, st, n)) return now != null && !L.reserved(E, st, n, now);
      return true;
    } catch (e) { return false; }
  }
  function lockMet(l) {
    if (!l) return true;
    if (l.ach) return !!(window.SL_ACH && window.SL_ACH.earned(l.ach) != null);
    if (l.sea) return seaEarned()[l.sea] != null;
    if (l.door) return doorOpen(l.door);
    return false;
  }
  function ukey(kind, id) { return kind + ":" + id; }
  function unlocked(kind, it) { return !it.lock || unlocks[ukey(kind, it.id)] != null || lockMet(it.lock); }
  function lockText(l) {
    if (!l) return "";
    if (l.ach) { var a = window.SL_ACH && window.SL_ACH.list().filter(function (x) { return x.id === l.ach; })[0]; return "Earn the “" + (a ? a.name : l.ach) + "” achievement" + (a ? " (" + a.note.replace(/\.$/, "") + ")" : ""); }
    if (l.sea) { var s = CFG.achievements.filter(function (x) { return x.id === l.sea; })[0]; return "Earn the “" + (s ? s.name : l.sea) + "” seasonal achievement" + (s ? " (" + s.desc.replace(/\.$/, "") + ")" : ""); }
    if (l.door) return "Open Advent Calendar door " + l.door + " (Christmas 2026)";
    return "";
  }
  // the short form shown on a locked card: what earns it
  function lockShort(l) {
    if (l.ach) { var a = window.SL_ACH && window.SL_ACH.list().filter(function (x) { return x.id === l.ach; })[0]; return "Achievement: " + (a ? a.name : l.ach); }
    if (l.sea) { var s = CFG.achievements.filter(function (x) { return x.id === l.sea; })[0], ev = s && CFG.events.filter(function (e) { return e.id === s.event; })[0]; return (ev ? (ev.short || ev.name) + " achievement: " : "Event achievement: ") + (s ? s.name : l.sea); }
    if (l.door) return "Advent present - door " + l.door;
    return "";
  }
  // notice new unlocks: kept for good, with a message that offers a preview (never equips by itself)
  var firstCheck = true;
  function checkUnlocks() {
    var fresh = [];
    Object.keys(KINDS).forEach(function (kind) {
      KINDS[kind].forEach(function (it) {
        if (!it.lock || unlocks[ukey(kind, it.id)] != null || !visible(it)) return;
        if (lockMet(it.lock)) { unlocks[ukey(kind, it.id)] = new Date().toISOString(); fresh.push([kind, it]); }
      });
    });
    if (fresh.length) {
      EV.ls.set(UKEY, unlocks); saveAccount();
      if (!firstCheck && supported()) fresh.slice(0, 3).forEach(function (f, i) {
        setTimeout(function () {
          var t = EV.toast(ic("cursor", 15) + " New cursor unlocked: <b>" + esc(f[1].name) + '</b> <button type="button" class="sl-ev-btn sl-ev-curtoast" data-show="' + f[0] + ":" + f[1].id + '">Preview</button>', 7000);
          var b = t.querySelector("[data-show]"); if (b) b.addEventListener("click", function () { showItem(b.getAttribute("data-show")); t.remove(); });
        }, i * 1200);
      });
      repaintAll();
    }
    firstCheck = false;
  }
  function supported() { return !!MQ.matches; }
  // everything chosen is either the plain default or something this person earned
  function allEarned(p) {
    function ok(kind, id, def) { var it = find(kind, id); return id === def || !!(it && it.lock && unlocked(kind, it)); }
    return (p.style === "classic" || ok("style", p.style, "system")) && ok("trail", p.effect, "none") && ok("click", p.click, "none") && (p.hover === "classic" || p.hover === "match") &&
      (p.colour === "emerald" || ok("colour", p.colour, "emerald")) && p.mode === "solid";
  }
  // H17: while SnakeList Plus isn't on sale yet the app's SL_PLUS says "soon" - the notes here say so too
  function plusSoon() { try { return !!(window.SL_PLUS && window.SL_PLUS.info().soon); } catch (e) { return false; } }
  function entitled(p) { return EV.isSubscriber() || allEarned(p); }
  function active() { return supported() && entitled(pref) && !touchNow; }
  var touchNow = false;

  /* ================= colours ================= */
  function hexOf(p) { if (p.colour === "custom") return p.custom; var c = find("colour", p.colour); return c ? c.hex : "#16A34A"; }
  function lum(h) { var n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  function shade(h, k) { var n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    function f(x) { return Math.max(0, Math.min(255, Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k)))); }
    return "#" + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1); }
  function darkPage() { return D.documentElement.getAttribute("data-sl-theme") === "dark"; }
  // fill (a colour or a gradient id), the outline and the halo that keeps it visible on any background
  function paint(p, accent) {
    var h = hexOf(p), m = p.mode, defs = "", fill = h, f2 = shade(h, .45);
    if (accent) { h = lum(h) > .45 && Math.abs(lum(h) - lum("#EAB308")) < .1 ? "#16A34A" : "#EAB308"; fill = h; m = "solid"; }
    if (m === "rainbow") { defs = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d4d"/><stop offset=".25" stop-color="#ffd23f"/><stop offset=".5" stop-color="#3ddc84"/><stop offset=".75" stop-color="#3b82f6"/><stop offset="1" stop-color="#a855f7"/></linearGradient>'; fill = "url(#g)"; }
    else if (m === "gradient") { defs = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + shade(h, .5) + '"/><stop offset="1" stop-color="' + shade(h, -.3) + '"/></linearGradient>'; fill = "url(#g)"; }
    else if (m === "metal") { h = "#D4A017"; defs = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#e3b341"/><stop offset=".6" stop-color="#a87a10"/><stop offset="1" stop-color="#f5d76e"/></linearGradient>'; fill = "url(#g)"; f2 = "#fff3b0"; }
    else if (m === "frost") { defs = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".5" stop-color="' + shade(h, .65) + '" stop-opacity=".85"/><stop offset="1" stop-color="' + shade(h, .2) + '" stop-opacity=".9"/></linearGradient>'; fill = "url(#g)"; f2 = "#ffffff"; }
    else if (m === "adaptive") { h = darkPage() ? "#F8FAFC" : "#111827"; fill = h; f2 = darkPage() ? "#cbd5e1" : "#475569"; }
    var light = m === "frost" || m === "metal" ? true : lum(h) > .55;
    return { fill: fill, base: h, two: m === "twotone" ? (light ? "#111827" : "#ffffff") : f2, twotone: m === "twotone", defs: defs, line: light ? "#1d2b22" : "#ffffff", halo: light ? "rgba(255,255,255,.9)" : "rgba(0,0,0,.55)" };
  }

  /* ================= snakes for "My Snake" ================= */
  // colours and pattern: a few well-known snakes by hand, then the checklist's colour/pattern data, then the family
  var SNAKES = {
    "oxyuranus-microlepidotus": ["#9a7a45", "#3a2a1c", "band"], "dendroaspis-polylepis": ["#6f6a5e", "#8f8a7c", "plain"], "morelia-viridis": ["#2fa84f", "#e8f7d9", "spot"],
    "micrurus-fulvius": ["#d7261e", "#141414", "coral"], "lampropeltis-triangulum": ["#c8321f", "#141414", "coral"], "ophiophagus-hannah": ["#4b4a2a", "#d9cf8a", "band"],
    "python-regius": ["#3b2a1a", "#c9a05a", "blotch"], "pantherophis-guttatus": ["#e0743a", "#b22e1e", "blotch"], "crotalus-atrox": ["#a8906a", "#5a4632", "blotch"],
    "boa-constrictor": ["#b9a07a", "#6b3b22", "blotch"], "naja-naja": ["#5a4a2e", "#7a6a46", "plain"], "dispholidus-typus": ["#3f8f3a", "#2a5a26", "plain"],
    "bitis-gabonica": ["#8b6a4c", "#e2d2a8", "blotch"], "vipera-berus": ["#8a8a80", "#1e1e1e", "zig"], "thamnophis-sirtalis": ["#2f3a2a", "#e4d24a", "stripe"],
    "eunectes-murinus": ["#5c6b2e", "#1e1e12", "spot"], "chrysopelea-ornata": ["#4a8a2a", "#111111", "band"], "ahaetulla-nasuta": ["#45b02f", "#d8f5c0", "stripe"],
    "hydrophis-platurus": ["#151515", "#e9c932", "stripe"], "agkistrodon-contortrix": ["#c08050", "#7a4426", "band"], "lampropeltis-getula": ["#151515", "#f2efe2", "band"],
    "dendroaspis-angusticeps": ["#2fbf4a", "#a5e86a", "plain"], "pseudonaja-textilis": ["#9a6a3a", "#b88452", "plain"], "notechis-scutatus": ["#3a3a2a", "#d8c878", "band"],
    "atheris-squamigera": ["#4f9a2a", "#c8d84a", "plain"], "trimeresurus-albolabris": ["#3fb04a", "#e8f0a0", "stripe"], "bothriechis-schlegelii": ["#e8c22a", "#a8702a", "spot"],
    "corallus-caninus": ["#2f9a3a", "#f2f2e0", "band"], "heterodon-platirhinos": ["#a88a4a", "#3a2a1a", "blotch"], "natrix-natrix": ["#5a6a4a", "#f0d23a", "plain"]
  };
  var TC = { black: "#2b2b2b", blue: "#3b6fb6", brown: "#8a6a45", green: "#3f8f3a", grey: "#8a8d8a", orange: "#e07a2f", purple: "#7a4a9a", red: "#c43a2e", white: "#eeeeea", yellow: "#e2c84a" };
  var TD = null;
  function traits() { if (TD) return TD; TD = { col: {}, pat: {} }; try { var d = JSON.parse(D.getElementById("trait-data").textContent); ["col", "pat"].forEach(function (k) { Object.keys(d[k] || {}).forEach(function (c) { (d[k][c] || []).forEach(function (id) { (TD[k][id] = TD[k][id] || []).push(c); }); }); }); } catch (e) {} return TD; }
  function card(id) { return id ? D.querySelector('#grid .card[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]') : null; }
  function snakeLook(id) {
    if (SNAKES[id]) return SNAKES[id];
    var t = traits(), cs = (t.col[id] || []).filter(function (c) { return TC[c]; }), ps = t.pat[id] || [], c = card(id), fam = c ? c.getAttribute("data-family") : "";
    var main = cs.filter(function (x) { return x !== "white" && x !== "black"; })[0] || cs[0], other = cs.filter(function (x) { return x !== main; })[0];
    var pat = ps[0] === "banded" ? "band" : ps[0] === "striped" ? "stripe" : ps[0] === "blotched" ? "blotch" : ps[0] === "spotted" ? "spot" : ps[0] === "zigzag" ? "zig" : ps[0] === "checkered" ? "blotch" : "";
    if (main) return [TC[main], other ? TC[other] : shade(TC[main], -.35), pat || "plain"];
    if (fam === "Viperidae") return ["#8b6e4e", "#4a3826", "blotch"];
    if (fam === "Elapidae") return ["#3f3a30", "#6a6250", "plain"];
    if (fam === "Pythonidae" || fam === "Boidae") return ["#7a5a36", "#c9a05a", "blotch"];
    return ["#6a6a3a", "#4a4a28", "plain"];
  }
  function snakeName(id) { var c = card(id); return c ? c.getAttribute("data-name") : ""; }
  var SNAKE_SUGGEST = ["oxyuranus-microlepidotus", "dendroaspis-polylepis", "morelia-viridis", "ophiophagus-hannah", "pantherophis-guttatus", "python-regius", "micrurus-fulvius", "crotalus-atrox"];

  /* ================= drawing the pointer (SVG, 32 x 32, hotspot in the same units) ================= */
  // the snake pointers: a real snake seen from above - a head with a snout, jaw, eyes and brow scales, a neck narrower
  // than the head, a body that thickens and then tapers to a fine tail along an S-curve - and a forked tongue whose
  // tip is the hotspot (top left, where the system arrow's tip is)
  var SN = (function () {
    var K = [[11.6, 11.6], [14.2, 13.8], [17, 12.6], [19, 16.4], [17.6, 21], [19.6, 25], [24.4, 26.6], [29.6, 29.8]], c = [], i, j;
    for (i = 0; i < K.length - 1; i++) for (j = 0; j < 8; j++) {   // Catmull-Rom through the key points
      var p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)], t = j / 8, t2 = t * t, t3 = t2 * t;
      c.push([0, 1].map(function (a) { return .5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3); }));
    }
    c.push(K[K.length - 1]);
    var L = [], R = [], n = c.length;
    c.forEach(function (q, k) {
      var a = c[Math.max(0, k - 1)], b = c[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, s = k / (n - 1);
      var w = s < .16 ? 2.3 + 1.6 * s / .16 : 3.9 * Math.pow(1 - (s - .16) / .84, .9) + .3;    // half-width: neck, body, tail
      L.push([q[0] - dy / l * w, q[1] + dx / l * w]); R.push([q[0] + dy / l * w, q[1] - dx / l * w]);
    });
    function f(v) { return v.toFixed(2); }
    var body = "M" + L.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join("L") + "L" + R.reverse().map(function (q) { return f(q[0]) + " " + f(q[1]); }).join("L") + "Z";
    var spine = "M" + c.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join("L");
    return { body: body, spine: spine };
  })();
  // the head in its own frame: pointing along +x, centred on the jaw; rotate(225) turns it to the top left
  var HEAD = "M7.4 0C7.4-.9 6.6-1.7 5.2-2.4 3.4-3.3 1.4-3.9-.6-3.8-2.2-3.7-3.3-2.7-3.3 0-3.3 2.7-2.2 3.7-.6 3.8 1.4 3.9 3.4 3.3 5.2 2.4 6.6 1.7 7.4.9 7.4 0z";
  function headSvg(col, line, halo, k, eye, tg) {
    // k: scale; tg: where the tongue forks and ends; the tongue first (under the head), then the head, its brow scales and eyes
    tg = tg || [9.1, 10.3, .8];
    return '<path d="M6.8 0H' + tg[0] + 'M' + tg[0] + ' 0L' + tg[1] + ' -' + tg[2] + 'M' + tg[0] + ' 0L' + tg[1] + ' ' + tg[2] + '" stroke="#c81e3a" stroke-width="' + (.95 / k).toFixed(2) + '" stroke-linecap="round" fill="none"/>' +
      '<path d="' + HEAD + '" fill="' + col + '" stroke="' + line + '" stroke-width="' + (1.1 / k).toFixed(2) + '" stroke-linejoin="round"/>' +
      '<path d="M4.8-1.6C3.8-2.5 2.4-2.9.9-2.9M4.8 1.6C3.8 2.5 2.4 2.9.9 2.9" stroke="' + (eye.brow || "rgba(255,255,255,.55)") + '" stroke-width="' + (.7 / k).toFixed(2) + '" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="2.6" cy="-2.55" rx="1.15" ry=".9" fill="' + (eye.iris || "#f5c542") + '" stroke="#111" stroke-width="' + (.45 / k).toFixed(2) + '"/><ellipse cx="2.6" cy="2.55" rx="1.15" ry=".9" fill="' + (eye.iris || "#f5c542") + '" stroke="#111" stroke-width="' + (.45 / k).toFixed(2) + '"/>' +
      '<path d="M2.2-2.55h.8M2.2 2.55h.8" stroke="#111" stroke-width="' + (.42 / k).toFixed(2) + '" stroke-linecap="round"/>' +
      '<circle cx="6.5" cy="-.7" r=".3" fill="#111"/><circle cx="6.5" cy=".7" r=".3" fill="#111"/>';
  }
  function snakeBody(col, col2, pat, P, extra) {
    var S = SN.spine, cp = '<clipPath id="snb"><path d="' + SN.body + '"/></clipPath>';
    var o = '<path d="' + SN.body + '" fill="' + P.halo + '" stroke="' + P.halo + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<g transform="translate(9.6 9.6) rotate(225)"><path d="' + HEAD + '" fill="' + P.halo + '" stroke="' + P.halo + '" stroke-width="2.4"/></g>' +
      '<path d="' + SN.body + '" fill="' + col + '"/>';
    var pt = "";
    function line(w, dash, colr, off, extraAttr) { return '<path d="' + S + '" fill="none" stroke="' + (colr || col2) + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + (off ? ' stroke-dashoffset="' + off + '"' : "") + (extraAttr || "") + "/>"; }
    if (pat === "band") pt = line(8, "1.8 3.6", null, -2);
    else if (pat === "coral") pt = line(8, "1.4 6.2", "#f2d23a", -1) + line(8, "2.6 5", null, -3.2);
    else if (pat === "stripe") pt = line(1.3, "", null, 0, ' stroke-linecap="round"');
    else if (pat === "blotch") pt = line(3.6, "2.6 3", null, -1, ' stroke-linecap="round"');
    else if (pat === "spot") pt = line(2.2, ".1 3.2", null, 0, ' stroke-linecap="round"');
    else if (pat === "zig") pt = line(2.2, "1.4 1.4");
    else if (pat === "scale") pt = line(4.6, ".1 1.7", null, 0, ' stroke-linecap="round" opacity=".55"') + line(1.4, "", null, 0, ' opacity=".5"');
    // shading: a lit ridge down the back and a darker flank, so it is round and not a flat ribbon
    o += '<g clip-path="url(#snb)">' + pt + line(1.1, "", "rgba(255,255,255,.38)", 0, ' transform="translate(-.8 -.6)" stroke-linecap="round"') + "</g>";
    o += '<path d="' + SN.body + '" fill="none" stroke="' + P.line + '" stroke-width="1" stroke-linejoin="round"/>';
    o += '<g transform="translate(9.6 9.6) rotate(225)">' + headSvg(col, P.line, P.halo, 1, {}) + "</g>" + (extra || "");
    return { d: o, x: 3, y: 3, big: true, defs: cp };
  }
  // the Christmas pointers
  var XSTAR = (function () {   // a faceted gold star with one point to the top left (the hotspot)
    var C = 13, R = 13, r = 5.2, o = [], n = [], i, h = "";
    for (i = 0; i < 5; i++) { var a = (225 + i * 72) * Math.PI / 180, b = a + 36 * Math.PI / 180; o.push([C + Math.cos(a) * R, C + Math.sin(a) * R]); n.push([C + Math.cos(b) * r, C + Math.sin(b) * r]); }
    function f(q) { return q[0].toFixed(2) + " " + q[1].toFixed(2); }
    var out = "M" + o.map(function (q, k) { return f(q) + "L" + f(n[k]); }).join("L") + "Z";
    for (i = 0; i < 5; i++) {
      var pv = n[(i + 4) % 5];
      h += '<path d="M' + C + " " + C + "L" + f(pv) + "L" + f(o[i]) + 'Z" fill="' + (i < 2 || i === 4 ? "#fff1a8" : "#f2c230") + '"/>' +
           '<path d="M' + C + " " + C + "L" + f(o[i]) + "L" + f(n[i]) + 'Z" fill="' + (i === 0 || i === 4 ? "#e8ad1c" : "#b9800c") + '"/>';
    }
    return { out: out, facets: h };
  })();
  var FLAKE = (function () {   // six arms with two pairs of branches each and a hexagon heart; the hotspot is its centre
    var d = "", i;
    for (i = 0; i < 6; i++) {
      var a = (i * 60 - 90) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      var pt = function (l, w) { return (16 + ca * l - sa * w).toFixed(2) + " " + (16 + sa * l + ca * w).toFixed(2); };
      d += "M" + pt(2.6, 0) + "L" + pt(13, 0) + "M" + pt(6, 0) + "L" + pt(8.6, 2.6) + "M" + pt(6, 0) + "L" + pt(8.6, -2.6) + "M" + pt(9.4, 0) + "L" + pt(11.2, 1.8) + "M" + pt(9.4, 0) + "L" + pt(11.2, -1.8);
    }
    var hx = []; for (i = 0; i < 6; i++) { var b = (i * 60 - 90) * Math.PI / 180; hx.push((16 + Math.cos(b) * 3).toFixed(2) + " " + (16 + Math.sin(b) * 3).toFixed(2)); }
    return { arms: d, hex: "M" + hx.join("L") + "Z" };
  })();
  var CANE = "M4 4 19.5 19.5a5 5 0 1 0 7-7";
  function ink(P, d) { return '<path d="' + d + '" fill="none" stroke="' + P.halo + '" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="' + P.fill + '" stroke="' + P.line + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>'; }
  var ARROW = "M4 3v21.5l5.6-5.3 3.9 8.6 3.6-1.6-3.9-8.4H21z";
  function shape(id, P, p) {
    var two = P.twotone ? '<path d="M6.2 7.5v11l2.4-2.3" fill="none" stroke="' + P.two + '" stroke-width="1.6" stroke-linecap="round"/>' : "";
    switch (id) {
      case "modern": return { d: ink(P, "M5 4l21 9.2-9.4 3.4L13 26z") + (P.twotone ? '<path d="M8 7.5l9.5 4.3" stroke="' + P.two + '" stroke-width="1.6" stroke-linecap="round"/>' : ""), x: 5, y: 4 };
      case "dot": return { d: '<circle cx="16" cy="16" r="6.6" fill="' + P.halo + '"/><circle cx="16" cy="16" r="5" fill="' + P.fill + '" stroke="' + P.line + '" stroke-width="1.5"/>' + (P.twotone ? '<circle cx="16" cy="16" r="1.8" fill="' + P.two + '"/>' : ""), x: 16, y: 16 };
      case "cross": var cr = "M16 3.5v8.5M16 20v8.5M3.5 16H12M20 16h8.5";
        return { d: '<path d="' + cr + '" stroke="' + P.halo + '" stroke-width="4.4" stroke-linecap="round"/><path d="' + cr + '" stroke="' + (P.fill.indexOf("url") === 0 ? P.base : P.fill) + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.6" fill="none" stroke="' + P.line + '" stroke-width="1.4"/><circle cx="16" cy="16" r="1" fill="' + (P.twotone ? P.two : P.line) + '"/>', x: 16, y: 16 };
      case "diamond": return { d: ink(P, "M4 3l17 5.5-6 6.5-6.5 6z") + '<path d="M4 3l11 12M21 8.5 8.5 21" stroke="' + (P.twotone ? P.two : P.line) + '" stroke-width=".9" opacity=".75"/>', x: 4, y: 3 };
      case "head": return { d: ink(P, "M3.5 3.5C11 2.5 19.5 6 23 12.5c2.4 4.6-.6 9.5-5.6 9.5-5.2 0-9.4-4.6-11.6-9.6C4.4 9.4 3.6 6.8 3.5 3.5z") + '<circle cx="10.5" cy="9.6" r="1.3" fill="#111"/><circle cx="15.8" cy="8.4" r="1.3" fill="#111"/>' + (P.twotone ? '<path d="M7 7.5c4 1.5 8 5 9.5 10" fill="none" stroke="' + P.two + '" stroke-width="1.4" stroke-linecap="round"/>' : ""), x: 4, y: 4 };
      case "fang": return { d: ink(P, "M4 3c6.5 0 11 4.5 11 10.5 0 3.2-1.4 6.8-3.6 12.5L9.8 15.8C9.3 10.7 7.4 6.4 4 3z") + '<circle cx="12.4" cy="25.2" r="1.2" fill="#7dd3fc" stroke="' + P.line + '" stroke-width=".6"/>', x: 4, y: 3 };
      case "leaf": return { d: ink(P, "M4 4c11.5 0 21.5 6.5 21.5 16.5 0 4.3-3.3 7.5-8 7.5C9.5 28 4 17.5 4 4z") + '<path d="M4 4l15.5 18M11 13.5l-1 5M15 18l4-1" stroke="' + (P.twotone ? P.two : P.line) + '" stroke-width="1.1" stroke-linecap="round" fill="none"/>', x: 4, y: 4 };
      case "camera": return { d: ink(P, ARROW) + two + '<rect x="17" y="19.5" width="12" height="9" rx="2" fill="#1f2937" stroke="#fff" stroke-width="1"/><circle cx="23" cy="24" r="2.6" fill="#7dd3fc" stroke="#fff" stroke-width=".9"/><rect x="19" y="18" width="3.5" height="2" rx=".6" fill="#1f2937"/>', x: 4, y: 3 };
      case "compass": return { d: '<circle cx="18" cy="18" r="10" fill="' + P.halo + '"/><circle cx="18" cy="18" r="8.8" fill="#fffaf0" stroke="' + P.line + '" stroke-width="1.3"/><path d="M18 10.5v2M18 23.5v2M10.5 18h2M23.5 18h2" stroke="#6b7280" stroke-width="1"/>' +
        '<path d="M3.5 3.5 20.5 16.5 16.5 20.5z" fill="' + P.fill + '" stroke="' + P.line + '" stroke-width="1.2" stroke-linejoin="round"/><path d="M20.5 16.5 27 27 16.5 20.5z" fill="#9ca3af" stroke="' + P.line + '" stroke-width="1"/><circle cx="18.5" cy="18.5" r="1.4" fill="' + P.line + '"/>', x: 4, y: 4 };
      case "xstar": return { d: '<path d="' + XSTAR.out + '" fill="' + P.halo + '" stroke="' + P.halo + '" stroke-width="3" stroke-linejoin="round"/>' + XSTAR.facets +
        '<path d="' + XSTAR.out + '" fill="none" stroke="#6b4600" stroke-width="1.1" stroke-linejoin="round"/><path d="M27 3.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fffbe6" stroke="#6b4600" stroke-width=".5"/>', x: 4, y: 4 };
      case "midstar": var st = "M13 2.5l3.1 7 7.6.7-5.8 5 1.8 7.4L13 18.7l-6.7 3.9 1.8-7.4-5.8-5 7.6-.7z";
        var sp = id === "xstar" ? { fill: "#facc15", line: "#7a5a00", halo: P.halo } : { fill: "#c7d2fe", line: "#1e1b4b", halo: "rgba(10,10,40,.6)" };
        return { d: '<path d="' + st + '" fill="none" stroke="' + sp.halo + '" stroke-width="3.4" stroke-linejoin="round"/><path d="' + st + '" fill="' + sp.fill + '" stroke="' + sp.line + '" stroke-width="1.3" stroke-linejoin="round"/><circle cx="13" cy="12.6" r="1.3" fill="#fff"/>' + (id === "midstar" ? '<path d="M24 22a4 4 0 1 0 4 5 3.2 3.2 0 0 1-4-5z" fill="#fde68a" stroke="#1e1b4b" stroke-width=".8"/>' : ""), x: 13, y: 12 };
      case "candycane": return { d: '<path d="' + CANE + '" fill="none" stroke="' + P.halo + '" stroke-width="7.6" stroke-linecap="round"/><path d="' + CANE + '" fill="none" stroke="#7f1d1d" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="' + CANE + '" fill="none" stroke="#fffaf5" stroke-width="4.4" stroke-linecap="round"/><path d="' + CANE + '" fill="none" stroke="#dc2626" stroke-width="4.4" stroke-dasharray="2 2.3" stroke-dashoffset="-1"/>' +
        '<path d="M4.6 3.4 19.8 18.6" stroke="rgba(255,255,255,.75)" stroke-width=".9" stroke-linecap="round"/><circle cx="25.6" cy="23.6" r="1.5" fill="#dc2626" stroke="#7f1d1d" stroke-width=".6"/><path d="M24.4 22.4c-2.2-.4-3.4.6-3.8 2.2 1.8.3 3.2-.4 3.8-2.2z" fill="#15803d" stroke="#14532d" stroke-width=".5"/>', x: 3, y: 3 };
      case "flake": return { d: '<path d="' + FLAKE.arms + '" stroke="rgba(8,47,73,.85)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="' + FLAKE.hex + '" fill="rgba(8,47,73,.85)" stroke="rgba(8,47,73,.85)" stroke-width="2.4"/>' +
        '<path d="' + FLAKE.arms + '" stroke="#f0f9ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="' + FLAKE.hex + '" fill="#7dd3fc" stroke="#f0f9ff" stroke-width=".9"/><circle cx="16" cy="16" r=".9" fill="#fff"/>', x: 16, y: 16 };
      case "festive": return { d: ink({ fill: "#16A34A", line: "#fff", halo: P.halo }, ARROW) + '<circle cx="20" cy="25" r="3.6" fill="#dc2626" stroke="#fff" stroke-width="1"/><rect x="19" y="20.4" width="2" height="1.6" fill="#facc15"/><path d="M8 7l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" fill="#facc15"/>', x: 4, y: 3 };
      case "ny2027": return { d: ink({ fill: "url(#gg)", line: "#5a4100", halo: P.halo }, ARROW) + '<text x="17.5" y="30" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="#fde68a" stroke="#5a4100" stroke-width=".5">27</text>',
        defs: '<linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#e3b341"/><stop offset="1" stop-color="#a87a10"/></linearGradient>', x: 4, y: 3 };
      case "silverc": return { d: ink({ fill: "url(#gs)", line: "#334155", halo: P.halo }, ARROW) + '<path d="M22 6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#e2e8f0" stroke="#334155" stroke-width=".5"/>',
        defs: '<linearGradient id="gs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cbd5e1"/><stop offset="1" stop-color="#94a3b8"/></linearGradient>', x: 4, y: 3 };
      case "eyes": return { d: '<path d="M3 3h26v14H3z" fill="none"/><ellipse cx="9" cy="10" rx="6" ry="4.4" fill="#111" stroke="' + P.halo + '" stroke-width="1.5"/><ellipse cx="23" cy="10" rx="6" ry="4.4" fill="#111" stroke="' + P.halo + '" stroke-width="1.5"/><ellipse cx="9" cy="10" rx="4.4" ry="3" fill="#facc15"/><ellipse cx="23" cy="10" rx="4.4" ry="3" fill="#facc15"/><path d="M9 7.2v5.6M23 7.2v5.6" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>', x: 16, y: 10 };
      case "eshead": var EK = 1.95;   // the Emerald Snake Head: a big emerald python head with gold brow scales and crown plates
        return { defs: '<radialGradient id="esg" cx=".55" cy=".5" r=".7"><stop offset="0" stop-color="#4ade80"/><stop offset=".55" stop-color="#059669"/><stop offset="1" stop-color="#064e3b"/></radialGradient>',
          d: '<g transform="translate(16.4 16.4) rotate(225) scale(' + EK + ')"><path d="M-2.4-2.4C-4.4-2.1-6.2-1.8-7.6-1.5V1.5C-6.2 1.8-4.4 2.1-2.4 2.4z" fill="' + P.halo + '" stroke="' + P.halo + '" stroke-width="' + (2.4 / EK).toFixed(2) + '"/>' +
          '<path d="' + HEAD + '" fill="' + P.halo + '" stroke="' + P.halo + '" stroke-width="' + (2.4 / EK).toFixed(2) + '"/>' +
          '<path d="M-2.4-2.4C-4.4-2.1-6.2-1.8-7.6-1.5V1.5C-6.2 1.8-4.4 2.1-2.4 2.4z" fill="#047857" stroke="#052e1c" stroke-width="' + (1 / EK).toFixed(2) + '"/>' +
          headSvg("url(#esg)", "#052e1c", P.halo, EK, { brow: "#f5c542", iris: "#facc15" }, [8.2, 8.9, .55]) +
          '<path d="M5.6-.9 6.4 0 5.6.9M4.3-1.5V1.5M1.6-1.4 2.6 0 1.6 1.4M-.6-2-1.8 0-.6 2" stroke="#f5c542" stroke-width="' + (.42 / EK).toFixed(2) + '" fill="none" stroke-linejoin="round" opacity=".9"/></g>', x: 5, y: 5 };
      case "snake": var lk = snakeLook(p.snake || "oxyuranus-microlepidotus"); return snakeBody(lk[0], lk[1], lk[2], P, hatSvg(hatNow(), P.halo));
      case "gserpent": return withDefs(snakeBody("url(#gold)", "#fff3b0", "scale", { line: "#5a4100", halo: P.halo }), GOLD);
      case "gsnake": return withDefs(snakeBody("url(#gold)", "#a87a10", "band", { line: "#5a4100", halo: P.halo }), GOLD);
      case "winter": return snakeBody("#bae6fd", "#ffffff", "spot", { line: "#0c4a6e", halo: P.halo });
      case "nyserpent": return withDefs(snakeBody("#cbd5e1", "url(#gold)", "band", { line: "#334155", halo: P.halo }), GOLD);
      case "xserpent": return withDefs(snakeBody("url(#gold)", "#fff3b0", "scale", { line: "#5a4100", halo: P.halo },
        '<path d="M5.5 3.8 11.5 2.2 10.8 8.4z" fill="#c8323f" stroke="#7a1020" stroke-width=".6"/><path d="M5 4.8q3.6-2 7-2.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="2.2" r="1.4" fill="#fff"/>'), GOLD);
      default: return { d: ink(P, ARROW) + two, x: 4, y: 3 };
    }
  }
  var GOLD = '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#e3b341"/><stop offset=".75" stop-color="#a87a10"/><stop offset="1" stop-color="#f5d76e"/></linearGradient>';
  function withDefs(s, d) { s.defs = (s.defs || "") + d; return s; }
  // v6.65 (Eduardo): "My Snake" wears the season's hat - a Santa hat at Christmas, a party hat at New Year - the same
  // seasons as the SnakeList logo (window.SL_MARK: "xmas" | "newyear" | ""). Drawn on the back of the head, seen from
  // above, in the head's own frame (it points along +x), so the tongue - the hotspot - stays exactly where it was.
  function hatNow() { var M = window.SL_MARK; try { var s = M && M.season ? M.season() : ""; return s === "xmas" ? "santa" : s === "newyear" ? "party" : ""; } catch (e) { return ""; } }
  function hatSvg(kind, halo) {
    if (!kind) return "";
    var parts = kind === "santa"
      ? [["M-.4-3.7C-3.3-3.5-5.8-1.6-7.3 1.7-6.5 2.5-5.6 2.3-4.9 1.6-3.6 2.5-2 3.3-.4 3.7Z", "#d7262b", "#6b0f12"], ["M-1.6-3.9h2.4v7.8h-2.4z", "#fbfaf6", "#9aa3a8"], ["M-7.3 1.9m-1.4 0a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0", "#fbfaf6", "#9aa3a8"]]
      : [["M-.6-3.4L-7.6 0-.6 3.4Z", "#f2c230", "#7a5200"], ["M-2.6-2.5L-3.8 2M-4.8-1.3L-5.6 1.1", "none", "#7c3aed"], ["M-8 0m-1.2 0a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0", "#fbfaf6", "#7a5200"]];
    var under = "", over = "";
    parts.forEach(function (q) {
      if (q[1] !== "none") under += '<path d="' + q[0] + '" fill="' + halo + '" stroke="' + halo + '" stroke-width="1.8" stroke-linejoin="round"/>';
      over += '<path d="' + q[0] + '" fill="' + q[1] + '" stroke="' + q[2] + '" stroke-width="' + (q[1] === "none" ? .9 : .45) + '" stroke-linejoin="round"/>';
    });
    return '<g transform="translate(9.6 9.6) rotate(225)" class="sl-ev-hat sl-ev-hat-' + kind + '">' + under + over + "</g>";
  }
  // sizes in CSS pixels. Browsers refuse cursors bigger than 32 px near the edge of the window (and some refuse them
  // altogether), so nothing is ever larger than 32 x 32
  var PX = { small: 22, normal: 27, large: 32 };
  // the SVG for a pointer: variant "" (normal), "match" (the same pointer, lit up, for links and buttons) or one of
  // the hover looks (glow, ring, expand, accent, dotexp). Returns { svg, px, x, y } - the hotspot in CSS pixels.
  function cursorSvg(p, variant) {
    var P = paint(p, variant === "accent"), s = shape(p.style, P, p), px = PX[p.size] || 27;
    if (s.big) px = Math.round(px * 1.15);
    if (variant === "expand" || variant === "dotexp" || variant === "match") px = Math.round(px * 1.12);
    px = Math.min(px, 32);
    var k = px / 32, under = "", over = "";
    if (variant === "glow") under = '<radialGradient id="hg"><stop offset="0" stop-color="' + P.base + '" stop-opacity=".55"/><stop offset="1" stop-color="' + P.base + '" stop-opacity="0"/></radialGradient><circle cx="' + s.x + '" cy="' + s.y + '" r="9" fill="url(#hg)"/>';
    if (variant === "ring") under = '<circle cx="' + s.x + '" cy="' + s.y + '" r="6.5" fill="none" stroke="' + P.halo + '" stroke-width="3"/><circle cx="' + s.x + '" cy="' + s.y + '" r="6.5" fill="none" stroke="' + P.base + '" stroke-width="1.6"/>';
    if (variant === "dotexp") under = '<circle cx="' + s.x + '" cy="' + s.y + '" r="5.5" fill="' + P.base + '" opacity=".45"/>';
    // the matching pointer (links and buttons): the same pointer, a touch smaller, with a gold outline and a spark
    var wrapA = "", wrapB = "", hx = s.x, hy = s.y;
    if (variant === "match") {
      under = '<filter id="mg" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="d"/><feFlood flood-color="#f2b81c"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
      wrapA = '<g filter="url(#mg)" transform="translate(1.5 1.5) scale(.9)">'; wrapB = "</g>"; hx = 1.5 + s.x * .9; hy = 1.5 + s.y * .9;
      over = '<path d="M27.5 2.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#fde68a" stroke="#7a5200" stroke-width=".6"/>';
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 32 32" fill="none"><defs>' + P.defs + (s.defs || "") + "</defs>" + under + wrapA + s.d + wrapB + over + "</svg>";
    return { svg: svg, px: px, x: Math.round(hx * k), y: Math.round(hy * k) };
  }
  // every pointer is also drawn as crisp PNGs (1x and 2x, for sharp screens), once, and kept: an SVG cursor is
  // blurry or ignored in some browsers. Until they are ready (a few milliseconds) the SVG is used.
  var PNG = {}, pngWait = {};
  function rasterize(c) {
    if (PNG[c.svg] || pngWait[c.svg] || typeof Image === "undefined") return;
    pngWait[c.svg] = 1;
    var img = new Image();
    img.onload = function () {
      try {
        var out = [1, 2].map(function (sc) {
          var cv = D.createElement("canvas"); cv.width = cv.height = c.px * sc;
          var x = cv.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.px * sc, c.px * sc); return cv.toDataURL("image/png");
        });
        PNG[c.svg] = out;
      } catch (e) { PNG[c.svg] = ["", ""]; }
      delete pngWait[c.svg];
      clearTimeout(rasterize.t); rasterize.t = setTimeout(function () { applyPointer(); UIS.forEach(function (u) { u.pvcss(); }); }, 0);
    };
    img.onerror = function () { PNG[c.svg] = ["", ""]; delete pngWait[c.svg]; };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(c.svg);
  }
  // the CSS declarations for one pointer: the SVG first, then the PNG, then the PNG pair for sharp screens - a
  // browser uses the last one it understands. `fall` is what to use when an image can't be shown (auto / pointer).
  function cursorDecl(c, fall) {
    var hs = " " + c.x + " " + c.y, svgUrl = 'url("data:image/svg+xml,' + encodeURIComponent(c.svg) + '")', png = PNG[c.svg];
    var d = "cursor: " + svgUrl + hs + ", " + fall + ";";
    if (png && png[0]) {
      var u1 = 'url("' + png[0] + '")', u2 = 'url("' + png[1] + '")';
      d += " cursor: " + u1 + hs + ", " + fall + ";" +
        " cursor: -webkit-image-set(" + u1 + " 1x, " + u2 + " 2x)" + hs + ", " + fall + ";" +
        " cursor: image-set(" + u1 + " 1x, " + u2 + " 2x)" + hs + ", " + fall + ";";
    } else rasterize(c);
    return d;
  }
  function cursorCss(p, variant) { var c = cursorSvg(p, variant); return 'url("data:image/svg+xml,' + encodeURIComponent(c.svg) + '") ' + c.x + " " + c.y; }
  function iconSvg(p, size) {   // the same drawing as a little picture for the buttons
    if (p.style === "system") return '<svg viewBox="0 0 32 32" width="' + (size || 26) + '" height="' + (size || 26) + '" fill="none" aria-hidden="true"><path d="M5 3v21l5.4-5.2 3.8 8.4 3.4-1.5-3.8-8.3H21z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    var P = paint(p), s = shape(p.style, P, p);
    return '<svg viewBox="0 0 32 32" width="' + (size || 26) + '" height="' + (size || 26) + '" fill="none" aria-hidden="true"><defs>' + P.defs + (s.defs || "") + "</defs>" + s.d + "</svg>";
  }

  /* ================= applying it to the page ================= */
  // links and buttons get the matching pointer; text fields keep the I-beam; the map and 3D models keep their grab
  // hands (also while dragging); disabled controls keep "not-allowed"
  var INTER = "a[href], button, [role=button], [role=tab], [role=switch], summary, label[for], select, .card";
  var TEXTY = 'input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, [contenteditable=""], [contenteditable="true"]';
  var GRAB = ".leaflet-grab, .mapboxgl-canvas-container.mapboxgl-interactive, .sp3d-canvas";
  var GRABBING = ".leaflet-dragging .leaflet-grab, .mapboxgl-canvas-container.mapboxgl-interactive:active, .sp3d-canvas:active";
  function pageCss(p, scope) {
    var root = scope || "html.sl-ev-cur";
    var sel = function (list) { return list.split(",").map(function (x) { return root + " " + x.trim(); }).join(", "); };
    // "Normal pointer": the computer's own arrow - only the trail and effects (if any) are added
    if (p.style === "system") return "";
    var base = cursorDecl(cursorSvg(p, ""), "auto");
    var hov = !p.hoverOn || p.hover === "classic" ? "cursor: pointer;" : cursorDecl(cursorSvg(p, p.hover), "pointer");
    return (scope ? root : "html.sl-ev-cur, html.sl-ev-cur body") + " { " + base + " }\n" +
      sel(INTER) + " { " + hov + " }\n" +
      sel(TEXTY) + " { cursor: text; }\n" +
      sel(GRAB) + " { cursor: grab; }\n" + sel(GRABBING) + " { cursor: grabbing; }\n" +
      sel("button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled=true]") + " { cursor: not-allowed; }\n";
  }
  var styleEl = null;
  function applyPointer() {
    var on = active(), css = on ? pageCss(pref) : "";
    D.documentElement.classList.toggle("sl-ev-cur", on && !!css);
    if (!css) { if (styleEl) { styleEl.remove(); styleEl = null; } return; }
    if (!styleEl) { styleEl = D.createElement("style"); styleEl.id = "sl-ev-cur-style"; D.head.appendChild(styleEl); }
    if (styleEl.textContent !== css) styleEl.textContent = css;
  }

  /* ================= effects engine (one per canvas) ================= */
  // trails: glow = a soft light at the pointer; ribbon = a fading line; parts = particles; rings = ripples; lights = bulbs on a wire
  var TR = {
    glow: { glow: { r: 24 } }, emerald: { glow: { r: 34, col: "#10B981" }, parts: { k: "dot", cols: ["#34d399", "#a7f3d0"], rate: .35, life: .03, size: 1.6, vy: -.25 } },
    trail: { ribbon: { w: 7 } }, rainbow: { ribbon: { w: 7, col: "rainbow" } }, aurora: { ribbon: { w: 11, col: "aurora", a: .55 } },
    gserpent: { ribbon: { w: 6, col: "#E0B13B", scales: "#fff3b0" }, parts: { k: "star", cols: ["#fff3c4"], rate: .25, life: .03, size: 1.4 } },
    frostsnake: { ribbon: { w: 7, col: "#bae6fd", scales: "#ffffff" }, parts: { k: "flake", cols: ["#e0f2fe"], rate: .2, life: .02, size: 1.8 } },
    golden: { parts: { k: "star", cols: ["#E0B13B", "#fff3c4"], rate: 1, life: .028, size: 1.8, spread: 1.6 } },
    sparkle: { parts: { k: "star", cols: ["$"], rate: 1, life: .028, size: 1.8, spread: 1.6 } },
    snow: { parts: { k: "flake", cols: ["#ffffff", "#dbeafe"], rate: .8, life: .012, size: 2.6, vy: .55, spread: .6 } },
    snowfall: { parts: { k: "flake", cols: ["#ffffff"], rate: .6, life: .008, size: 3.2, vy: 1.1, spread: .5 } },
    firefly: { parts: { k: "glowdot", cols: ["#facc15", "#bef264"], rate: .45, life: .012, size: 2, spread: 1.2, wander: 1 } },
    leaves: { parts: { k: "leaf", cols: ["#16a34a", "#65a30d", "#a16207"], rate: .45, life: .011, size: 3, vy: .7, spread: .8, spin: 1 } },
    frost: { glow: { r: 18, col: "#7dd3fc" }, parts: { k: "flake", cols: ["#bae6fd", "#e0f2fe"], rate: .7, life: .03, size: 1.8, spread: 1 } },
    ripple: { rings: { col: "#38bdf8", every: 40 } },
    ember: { parts: { k: "spark", cols: ["#f97316", "#fbbf24", "#ef4444"], rate: .9, life: .03, size: 1.6, vy: -.9, spread: 1 } },
    scales: { parts: { k: "scale", cols: ["$"], rate: .5, life: .022, size: 3.2, spread: .5 } },
    lights: { lights: { cols: ["#ef4444", "#22c55e", "#facc15", "#3b82f6"] } },
    gholiday: { parts: { k: "star", cols: ["#facc15", "#fde68a", "#ffffff"], rate: 1.1, life: .024, size: 1.9, spread: 1.6 } },
    candy: { parts: { k: "dot", cols: ["#ef4444", "#ffffff"], rate: .9, life: .026, size: 2.2, spread: 1.2 } },
    fireworks: { parts: { k: "spark", cols: ["#facc15", "#fde68a", "#fb923c"], rate: .8, life: .03, size: 1.7, spread: 2.6 } },
    midstars: { parts: { k: "star", cols: ["#c7d2fe", "#ffffff", "#fde68a"], rate: .7, life: .02, size: 1.6, spread: .8 } },
    celebr: { parts: { k: "dot", cols: ["#f43f5e", "#facc15", "#22c55e", "#3b82f6", "#a855f7"], rate: .9, life: .022, size: 1.8, spread: 1.8, vy: .5 } },
    goldpulse: { glow: { r: 26, col: "#EAB308", pulse: 1 } }
  };
  // click effects: short (about half a second) and small (never more than about 30 px across the pointer)
  var CL = {
    ripple: { ring: { r: 22, w: 2 } }, pulse: { ring: { r: 18, w: 4, col: "#16A34A", fill: 1 } }, spark: { burst: { k: "spark", cols: ["#facc15", "#fde68a"], n: 10 } },
    rainbow: { ring: { r: 22, w: 3, col: "rainbow" } }, scaleburst: { burst: { k: "scale", cols: ["$"], n: 8 } }, frostring: { ring: { r: 20, w: 2.5, col: "#7dd3fc" }, burst: { k: "flake", cols: ["#e0f2fe"], n: 4 } },
    leafburst: { burst: { k: "leaf", cols: ["#16a34a", "#65a30d", "#84cc16"], n: 7 } }, star: { flash: { col: "#fde68a", r: 11 } }, ring: { spin: { r: 15 } },
    snowburst: { burst: { k: "flake", cols: ["#ffffff", "#bae6fd"], n: 8 } }, magic: { ring: { r: 18, w: 2, col: "#facc15" }, burst: { k: "star", cols: ["#ef4444", "#22c55e", "#facc15"], n: 9 } },
    starpulse: { flash: { col: "#facc15", r: 10 }, ring: { r: 20, w: 2, col: "#facc15" } }, festive: { burst: { k: "dot", cols: ["#ef4444", "#22c55e", "#facc15", "#ffffff"], n: 12 } },
    ornament: { glowc: { col: "#EAB308", r: 20 } }, firework: { burst: { k: "spark", cols: ["#facc15", "#fb923c", "#fde68a"], n: 14, fast: 1 } }, goldring: { ring: { r: 20, w: 3, col: "#EAB308" } },
    starburst: { burst: { k: "star", cols: ["#fde68a", "#ffffff"], n: 8 } }, nysparkle: { burst: { k: "star", cols: ["#e2e8f0", "#facc15"], n: 10 }, ring: { r: 16, w: 1.5, col: "#e2e8f0" } }
  };
  function Fx(canvas, box) {
    this.c = canvas; this.box = box; this.ctx = canvas.getContext("2d"); this.parts = []; this.trail = []; this.rings = []; this.clicks = []; this.x = null; this.y = null; this.dist = 0;
    this.raf = 0; this.effect = "none"; this.p = pref; this.size();
  }
  Fx.prototype.size = function () {
    var r = this.box(), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height; this.c.width = Math.max(1, Math.round(r.width * dpr)); this.c.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  Fx.prototype.set = function (p) { this.p = p; this.effect = p.effect; this.colour = p.colour; this.stop(); };
  Fx.prototype.stop = function () { cancelAnimationFrame(this.raf); this.raf = 0; this.parts.length = 0; this.trail.length = 0; this.rings.length = 0; this.clicks.length = 0; this.ctx.clearRect(0, 0, this.w, this.h); };
  Fx.prototype.calm = function () { return EV.reducedMotion() || this.p.reduced; };
  Fx.prototype.still = function () { return this.calm() && this.effect !== "none"; };
  Fx.prototype.col = function (c) { var h = hexOf(this.p); return c === "$" ? (this.p.mode === "rainbow" ? "hsl(" + Math.floor(Math.random() * 360) + ",90%,62%)" : this.p.mode === "metal" ? "#E3B341" : h) : c; };
  Fx.prototype.move = function (x, y) {
    if (this.effect === "none") return;
    var px = this.x, py = this.y; this.x = x; this.y = y;
    var T = TR[this.still() ? "glow" : this.effect] || {}, p = this.p, now = performance.now(), d = px == null ? 0 : Math.hypot(x - px, y - py), i;
    if (T.ribbon || T.lights) { this.trail.push({ x: x, y: y, t: now }); var mx = 8 + Math.round(p.len * .45); while (this.trail.length > mx) this.trail.shift(); }
    if (T.rings) { this.dist += d; if (this.dist > T.rings.every) { this.dist = 0; if (this.rings.length < 8) this.rings.push({ x: x, y: y, t: now }); } }
    if (T.parts) {
      var P = T.parts, n = Math.min(3, Math.max(d > 2 ? 1 : 0, Math.round((d / 18 + .4) * P.rate * p.intensity / 60))), sz = p.psize / 100, sp = p.speed / 100;
      for (i = 0; i < n && this.parts.length < 80; i++) {
        var s = (P.spread || 1) * sp;
        this.parts.push({ k: P.k, x: x + (Math.random() - .5) * 8, y: y + (Math.random() - .5) * 8, vx: (Math.random() - .5) * 1.6 * s, vy: (P.vy || 0) * sp + (Math.random() - .5) * 1.6 * s * (P.vy ? .4 : 1) - (P.vy ? 0 : .3),
          life: 1, dl: P.life * (.5 + p.fade / 100), r: P.size * sz * (.8 + Math.random() * .5), c: this.col(P.cols[Math.floor(Math.random() * P.cols.length)]), a: Math.random() * 6, wander: P.wander, spin: P.spin });
      }
    }
    this.kick();
  };
  Fx.prototype.click = function (x, y) {
    var c = CL[this.p.click]; if (!c || !this.p.clickOn) return;
    if (this.clicks.length > 6) this.clicks.shift();
    var now = performance.now(), sp = this.p.speed / 100;
    this.clicks.push({ x: x, y: y, t: now, c: c, dur: (this.calm() ? 260 : 560) / sp });
    if (c.burst && !this.calm()) for (var i = 0; i < c.burst.n && this.parts.length < 80; i++) {
      var a = i / c.burst.n * Math.PI * 2 + Math.random() * .3, v = (c.burst.fast ? 2.6 : 1.8) * sp * (.7 + Math.random() * .5);
      this.parts.push({ k: c.burst.k, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dl: .045 * sp, r: (c.burst.k === "leaf" || c.burst.k === "scale" ? 2.6 : 1.7) * this.p.psize / 100, c: this.col(c.burst.cols[i % c.burst.cols.length]), a: a, spin: 1, drag: .92 });
    }
    this.kick();
  };
  Fx.prototype.kick = function () { var self = this; if (!this.raf && !D.hidden) this.raf = requestAnimationFrame(function (t) { self.frame(t); }); };
  Fx.prototype.frame = function () {
    this.raf = 0;
    var ctx = this.ctx, e = this.still() ? "glow" : this.effect, T = TR[e] || {}, p = this.p, base = hexOf(p), alive = false, now = performance.now(), i, rb = p.mode === "rainbow";
    ctx.clearRect(0, 0, this.w, this.h);
    var life = 280 + p.len * 4 * (1.5 - p.fade / 100);
    if (T.glow && this.x != null) {
      var gc = T.glow.col || (rb ? "hsl(" + ((now / 20) % 360) + ",90%,60%)" : base), R = T.glow.r * (.7 + p.intensity / 200) * (T.glow.pulse && !this.calm() ? 1 + .15 * Math.sin(now / 160) : 1);
      var g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, R); g.addColorStop(0, hexA(gc, .5 * p.intensity / 60)); g.addColorStop(1, hexA(gc, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.x, this.y, R, 0, 7); ctx.fill();
      if ((rb || T.glow.pulse) && !this.calm()) alive = true;
    }
    if (T.ribbon || T.lights) {
      this.trail = this.trail.filter(function (q) { return now - q.t < life; });
      var n = this.trail.length, Rb = T.ribbon || {};
      for (i = 1; i < n; i++) {
        var a = this.trail[i - 1], b = this.trail[i], k = i / n;
        if (T.lights) { ctx.strokeStyle = hexA("#14532d", k * .8); ctx.lineWidth = 1.4; }
        else {
          var col = Rb.col === "rainbow" || (!Rb.col && rb) ? "hsla(" + ((i * 14 + now / 6) % 360) + ",90%,60%," + k + ")" : Rb.col === "aurora" ? "hsla(" + (140 + 120 * Math.sin(i / 6 + now / 900)) + ",80%,60%," + (k * (Rb.a || 1)) + ")" : hexA(Rb.col || base, k * .9);
          ctx.strokeStyle = col; ctx.lineWidth = 1 + k * Rb.w * p.psize / 100;
        }
        ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (Rb.scales && i % 3 === 0) { ctx.fillStyle = hexA(Rb.scales, k * .9); ctx.beginPath(); ctx.arc(b.x, b.y, 1 + k * 1.6, 0, 7); ctx.fill(); }
        if (T.lights && i % 4 === 0) { ctx.fillStyle = hexA(T.lights.cols[(i / 4) % 4], k); ctx.beginPath(); ctx.arc(b.x, b.y + 3, 2.6 * p.psize / 100, 0, 7); ctx.fill(); }
      }
      if (n > 1 && !T.lights) { var hd = this.trail[n - 1]; ctx.fillStyle = Rb.col && Rb.col.charAt(0) === "#" ? Rb.col : rb || Rb.col ? "#fff" : base; ctx.beginPath(); ctx.arc(hd.x, hd.y, 4.5 * p.psize / 100, 0, 7); ctx.fill(); }
      alive = alive || n > 0;
    }
    if (this.rings.length) {
      var self = this;
      this.rings = this.rings.filter(function (r) { return now - r.t < 900; });
      this.rings.forEach(function (r) { var k = (now - r.t) / 900; ctx.strokeStyle = hexA(T.rings ? T.rings.col : "#38bdf8", (1 - k) * .7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(r.x, r.y, 4 + k * 22, 2 + k * 9, 0, 0, 7); ctx.stroke(); });
      alive = alive || this.rings.length > 0;
    }
    if (this.clicks.length) {
      this.clicks = this.clicks.filter(function (c) { return now - c.t < c.dur; });
      for (i = 0; i < this.clicks.length; i++) {
        var C = this.clicks[i], q = (now - C.t) / C.dur, fade = 1 - q, cc = C.c, calm = this.calm();
        if (cc.ring) { var rc = cc.ring.col === "rainbow" ? "hsl(" + ((now / 3) % 360) + ",90%,60%)" : cc.ring.col || base, rr = calm ? cc.ring.r * .6 : 4 + q * cc.ring.r;
          if (cc.ring.fill) { ctx.fillStyle = hexA(rc, fade * .25); ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, 7); ctx.fill(); }
          ctx.strokeStyle = hexA(rc, fade * .9); ctx.lineWidth = cc.ring.w * fade + .5; ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, 7); ctx.stroke(); }
        if (cc.spin) { var sr = cc.spin.r * (calm ? .8 : 1 - q * .4), a0 = calm ? 0 : q * Math.PI * 3; ctx.strokeStyle = hexA(base, fade); ctx.lineWidth = 2.4; ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(C.x, C.y, sr, a0, a0 + 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(C.x, C.y, sr, a0 + Math.PI, a0 + Math.PI + 2.2); ctx.stroke(); }
        if (cc.flash) { ctx.globalAlpha = fade; ctx.fillStyle = cc.flash.col; star(ctx, C.x, C.y, cc.flash.r * (calm ? .5 : .3 + Math.sin(q * Math.PI) * .7) / 2); ctx.globalAlpha = 1; }
        if (cc.glowc) { var gr = ctx.createRadialGradient(C.x, C.y, 0, C.x, C.y, cc.glowc.r); gr.addColorStop(0, hexA(cc.glowc.col, fade * .7)); gr.addColorStop(1, hexA(cc.glowc.col, 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(C.x, C.y, cc.glowc.r, 0, 7); ctx.fill(); }
      }
      alive = alive || this.clicks.length > 0;
    }
    if (this.parts.length) {
      for (i = this.parts.length - 1; i >= 0; i--) {
        var pt = this.parts[i];
        if (pt.wander) { pt.vx += (Math.random() - .5) * .3; pt.vy += (Math.random() - .5) * .3; }
        if (pt.drag) { pt.vx *= pt.drag; pt.vy *= pt.drag; }
        pt.x += pt.vx; pt.y += pt.vy; pt.life -= pt.dl; if (pt.spin) pt.a += .12;
        if (pt.life <= 0 || pt.y > this.h + 10 || pt.y < -10) { this.parts.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life)); ctx.fillStyle = pt.c; ctx.strokeStyle = pt.c;
        drawPart(ctx, pt);
      }
      ctx.globalAlpha = 1; alive = alive || this.parts.length > 0;
    }
    if (alive) this.kick();
  };
  function drawPart(ctx, p) {
    var r = p.r;
    if (p.k === "star") star(ctx, p.x, p.y, r * (1 + (1 - p.life)));
    else if (p.k === "flake") { ctx.lineWidth = Math.max(.8, r * .4); ctx.beginPath(); for (var j = 0; j < 3; j++) { var a = p.a + j * Math.PI / 3; ctx.moveTo(p.x - Math.cos(a) * r, p.y - Math.sin(a) * r); ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } ctx.stroke(); }
    else if (p.k === "leaf") { ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.3, r * .6, p.a, 0, 7); ctx.fill(); }
    else if (p.k === "scale") { ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.x, p.y, r, Math.PI * .1 + p.a * .2, Math.PI * .9 + p.a * .2); ctx.stroke(); }
    else if (p.k === "spark") { ctx.lineWidth = Math.max(1, r * .6); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); ctx.stroke(); }
    else if (p.k === "glowdot") { var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3); g.addColorStop(0, p.c); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); }
  }
  function star(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r * .5, y - r * .5); ctx.lineTo(x + r * 2, y); ctx.lineTo(x + r * .5, y + r * .5); ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r * .5, y + r * .5); ctx.lineTo(x - r * 2, y); ctx.lineTo(x - r * .5, y - r * .5); ctx.closePath(); ctx.fill(); }
  function hexA(c, a) {
    if (/^hsl\(/.test(c)) return c.replace("hsl(", "hsla(").replace(")", "," + a + ")");
    if (/^hsla?\(/.test(c) || /^rgba?\(/.test(c)) return c;
    var m = /^#?([0-9a-f]{6})$/i.exec(c); if (!m) return c; var n = parseInt(m[1], 16);
    return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + Math.max(0, Math.min(1, a)) + ")";
  }

  /* ================= the page-wide effect ================= */
  var G = null;
  function applyFx() {
    var want = active() && (pref.effect !== "none" || (pref.click !== "none" && pref.clickOn));
    if (!want) { if (G) { G.stop(); G.c.remove(); G = null; } return; }
    if (!G) {
      var c = D.createElement("canvas"); c.className = "sl-ev-curfx"; c.setAttribute("aria-hidden", "true"); D.body.appendChild(c);
      G = new Fx(c, function () { return { width: window.innerWidth, height: window.innerHeight }; });
    }
    G.set(pref);
  }
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" || e.pointerType === "pen") { if (!touchNow && e.pointerType === "touch") { touchNow = true; apply(true); } return; }
    if (touchNow) { touchNow = false; apply(true); }
    if (G) G.move(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse" && G) G.click(e.clientX, e.clientY); }, { passive: true, capture: true });
  window.addEventListener("resize", function () { if (G) G.size(); });
  D.addEventListener("visibilitychange", function () { if (D.hidden && G) G.stop(); });
  function apply(quiet) { applyPointer(); applyFx(); if (!quiet) EV.emit("cursor", { pref: pref, active: active() }); }
  // the "adaptive contrast" colour follows the light/dark look
  if (window.MutationObserver) new MutationObserver(function () { if (pref.mode === "adaptive") { applyPointer(); repaintAll(); } }).observe(D.documentElement, { attributes: true, attributeFilter: ["data-sl-theme"] });

  /* ================= saving ================= */
  // the app's Click effect (window.SL_CLICKFX, Settings > Display) rides along in p as "tap" - no new keys in prefs/{uid}.cursor
  function tapNow() { try { return window.SL_CLICKFX ? window.SL_CLICKFX.get() : null; } catch (e) { return null; } }
  function saveAccount() {
    var u = EV.user(); if (!u || EV.testMode()) return;
    var tp = tapNow(); if (tp) pref.tap = tp;
    // R61: the app's Text size (window.SL_TS, Settings > Display) rides along the same way, as "ts" (85/90/100/115/130)
    try { if (window.SL_TS) pref.ts = String(window.SL_TS.get()); } catch (e) {}
    // D23B-LANGKEEP (lang-p23): the language picked in SnakeList (window.SL_LANG_PREF) and when, as "lang" + "langAt" - inside p
    try { if (window.SL_LANG_PREF) { var lp = window.SL_LANG_PREF.get(); if (lp.at) { pref.lang = lp.lang; pref.langAt = lp.at; } } } catch (e) {}
    // (28 Dec 2026) the season announcements already seen (christmas/xmas.js SL_ANN_PREF: "id,id"), as "ann" - inside p, so the
    // Firestore rule (at most 4 keys in cursor) is unchanged; the account's ids are kept and this device's added
    try { if (window.SL_ANN_PREF) { var an = window.SL_ANN_PREF.get(), have = String(pref.ann || "").split(",").filter(Boolean); an.split(",").filter(Boolean).forEach(function (id) { if (have.indexOf(id) < 0) have.push(id); }); if (have.length) pref.ann = have.sort().join(","); } } catch (e) {}
    // D28-QUIZLEVEL: the Snake Knowledge Level (window.SL_LEVEL_PREF, Settings > Quiz & Learning) and when, as "lv" + "lvAt" - inside p
    try { if (window.SL_LEVEL_PREF) { var lq = window.SL_LEVEL_PREF.get(); if (lq.lv && lq.at) { pref.lv = lq.lv; pref.lvAt = lq.at; } } } catch (e) {}
    var data = { cursor: { v: 2, p: JSON.stringify(pref), presets: JSON.stringify(presets), u: JSON.stringify(unlocks) }, updated: EV.serverTimestamp() };
    EV.db().then(function (db) { return db.collection("prefs").doc(u.uid).set(data); }).catch(function () {});
  }
  function save() { EV.ls.set(KEY, pref); apply(); saveAccount(); }
  EV.on("auth", function (u) {
    if (!u) return;
    var annDone = function (s) { try { var AP = window.SL_ANN_PREF; if (AP) { if (typeof s === "string" ? AP.fromAccount(s, u.uid) : (AP.checked(u.uid), AP.get())) setTimeout(saveAccount, 0); } } catch (e) {} };
    EV.db().then(function (db) { return db.collection("prefs").doc(u.uid).get(); }).then(function (d) {
      var c = d.exists && d.data().cursor; if (!c) { annDone(null); return; }
      try {
        if (c.v === 2) {
          pref = norm(JSON.parse(c.p || "{}"));
          if (typeof pref.tap === "string" && window.SL_CLICKFX) window.SL_CLICKFX.set(pref.tap, { fromAccount: true });
          if (typeof pref.ts === "string" && window.SL_TS && +pref.ts !== window.SL_TS.get()) window.SL_TS.set(+pref.ts, { fromAccount: true });
          // D23B-LANGKEEP: the most recent explicit language choice wins - the account's if it is newer, else this device's goes up
          try { var LP = window.SL_LANG_PREF; if (LP) { if (typeof pref.lang === "string" && LP.fromAccount(pref.lang, pref.langAt)) {} else if (LP.get().at > (+pref.langAt || 0)) setTimeout(saveAccount, 0); } } catch (e) {}
          annDone(typeof pref.ann === "string" ? pref.ann : null);
          // D28-QUIZLEVEL: the newest Snake Knowledge Level wins (the account's if newer, else this device's goes up)
          try { var LQ = window.SL_LEVEL_PREF; if (LQ) { if (typeof pref.lv === "string" && LQ.fromAccount(pref.lv, pref.lvAt)) {} else if (LQ.get().at > (+pref.lvAt || 0)) setTimeout(saveAccount, 0); } } catch (e) {}
          var ps = JSON.parse(c.presets || "[]"); if (Array.isArray(ps)) { var have = {}; presets.forEach(function (x) { have[x.name] = 1; }); ps.forEach(function (x) { if (x && x.name && !have[x.name]) presets.push(x); }); presets = presets.slice(0, MAXP); }
          var uu = JSON.parse(c.u || "{}"); Object.keys(uu || {}).forEach(function (k) { if (unlocks[k] == null) unlocks[k] = uu[k]; });
        } else { annDone(null); if (c.colour) pref = norm({ colour: c.colour, effect: c.effect || "none" }); }
      } catch (e) { annDone(null); return; }
      EV.ls.set(KEY, pref); EV.ls.set(PKEY, presets); EV.ls.set(UKEY, unlocks); apply(); repaintAll();
    }).catch(function () { annDone(null); });
  });
  EV.on("sub", function () { apply(); repaintAll(); });
  if (MQ.addEventListener) MQ.addEventListener("change", function () { apply(); repaintAll(); });

  /* ================= the settings UI (in Settings, and in its own panel) ================= */
  var TABS = [["styles", "Cursor Styles"], ["colours", "Colours"], ["trails", "Trails"], ["clicks", "Click Effects"], ["hover", "Hover Effects"], ["seasonal", "Seasonal"], ["advanced", "Advanced"]];
  var UIS = [];
  function UI(root, inPanel) { this.root = root; this.tab = "styles"; this.prev = null; this.saving = false; this.q = ""; this.inPanel = inPanel; this.PF = null; UIS.push(this); this.render(); this.wire(); }
  function repaintAll() { UIS = UIS.filter(function (u) { return u.root.isConnected; }); UIS.forEach(function (u) { u.render(); }); }
  // what the preview shows: what is equipped, or a locked/unequipped item being tried
  UI.prototype.view = function () { var p = Object.assign({}, pref); if (this.prev) { p[PKEYS[this.prev.kind]] = this.prev.id; if ((this.prev.kind === "colour" || this.prev.kind === "mode") && p.style === "system") p.style = "classic"; } return norm(p); };
  function sw(kind, it, on, inner, extraCls, style) {
    var lk = it.lock && !unlocked(kind, it);
    return '<button type="button" class="sl-ev-sw' + (extraCls || "") + (lk ? " is-locked" : "") + '" data-' + (kind === "trail" ? "effect" : kind) + '="' + it.id + '" aria-pressed="' + on + '"' + (style ? ' style="' + style + '"' : "") +
      (lk ? ' aria-label="' + esc(it.name) + ' (locked: ' + esc(lockText(it.lock)) + ')" title="Locked: ' + esc(lockText(it.lock)) + '"' : "") + ">" + inner +
      (lk ? '<span class="sl-ev-swlock">' + ic("lock", 11) + '</span><small class="sl-ev-swwhy">' + esc(lockShort(it.lock)) + "</small>" : "") + "</button>";
  }
  function styleSw(it, cur) { var p = Object.assign({}, pref, { style: it.id }); return sw("style", it, cur === it.id, '<span class="sl-ev-swic">' + iconSvg(norm(p), 26) + "</span><span>" + esc(it.name) + "</span>", " sl-ev-stsw"); }
  function colourSw(it, cur) {
    var h = it.hex;
    // the circle around each colour button is that colour (Eduardo)
    return sw("colour", it, cur === it.id, '<i style="background:' + h + '"></i><span>' + esc(it.name) + "</span>", " sl-ev-colsw", "--sw:" + h);
  }
  function listSw(kind, it, cur) { return sw(kind, it, cur === it.id, '<span class="sl-ev-fxdot sl-ev-fx-' + kind + "-" + it.id + '" aria-hidden="true"></span><span>' + esc(it.name) + "</span>"); }
  function std(list) { return list.filter(function (x) { return !x.season; }); }
  UI.prototype.pane = function () {
    var v = this.view(), t = this.tab, h = "";
    if (t === "styles") {
      if (presets.length) h += '<h3 class="sl-ev-h3">Your saved cursors</h3><div class="sl-ev-presets">' + presets.map(function (ps, i) {
        return '<span class="sl-ev-preset"><button type="button" class="sl-ev-sw" data-preset="' + i + '"><span class="sl-ev-swic">' + iconSvg(norm(ps.p), 24) + "</span><span>" + esc(ps.name) + '</span></button><button type="button" class="sl-ev-pdel" data-pdel="' + i + '" aria-label="Delete ' + esc(ps.name) + '">' + '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span>';
      }).join("") + "</div>";
      h += '<h3 class="sl-ev-h3">Style</h3><div class="sl-ev-stylegrid" role="group" aria-label="Cursor style">' + std(STYLES).map(function (s) { return styleSw(s, v.style); }).join("") + "</div>";
      var plus = EV.isSubscriber(), hat = hatNow(), nAll = nameIndex().n;
      h += '<div class="sl-ev-snakepick' + (plus ? " is-plus" : " is-locked") + '"><h3 class="sl-ev-h3"><span>My Snake <span class="sl-ev-plustag">' + ic(plus ? "check" : "crown", 11) + (plus ? " Plus" : " Plus perk") + "</span></span><small>" + (pref.snake ? "Chosen: " + esc(snakeName(pref.snake)) : "Choose which snake your pointer becomes") + "</small></h3>" +
        '<p class="sl-ev-muted sl-ev-snakewhy">' + (plus ? "Any of the " + (nAll ? nAll.toLocaleString() + " " : "") + "species in SnakeList can be your pointer." : "Any of the " + (nAll ? nAll.toLocaleString() + " " : "") + "species in SnakeList can be your pointer with <b>SnakeList Plus</b>" + (plusSoon() ? " (coming soon)" : "") + ". Try any of them in the preview above; with Plus it shows all over SnakeList. " +
          '<button type="button" class="sl-ev-btn" data-act="sub" style="min-height:28px;padding:3px 10px">See SnakeList Plus</button>') +
        (hat ? " " + (hat === "santa" ? "It wears a Santa hat for Christmas." : "It wears a party hat for New Year.") : "") + "</p>" +
        '<input type="search" class="sl-ev-snakeq" placeholder="Find any snake, e.g. corn snake or Naja" aria-label="Find a snake for your cursor" value="' + esc(this.q) + '"><div class="sl-ev-snakelist" role="group" aria-label="Snakes">' + this.snakes() + "</div></div>";
      h += '<h3 class="sl-ev-h3">Size</h3><div class="sl-ev-swatches" role="group" aria-label="Cursor size">' + [["small", "Small"], ["normal", "Normal"], ["large", "Large"]].map(function (s) { return '<button type="button" class="sl-ev-sw" data-size="' + s[0] + '" aria-pressed="' + (pref.size === s[0]) + '">' + s[1] + "</button>"; }).join("") + "</div>";
    } else if (t === "colours") {
      h += '<h3 class="sl-ev-h3">Colour</h3><div class="sl-ev-swatches" role="group" aria-label="Cursor colour">' + std(COLOURS).map(function (c) { return colourSw(c, v.colour); }).join("") +
        '<label class="sl-ev-sw sl-ev-colsw sl-ev-custom" style="--sw:' + pref.custom + '"><i style="background:' + pref.custom + '"></i><span>Custom</span><input type="color" data-custom value="' + pref.custom + '" aria-label="Pick your own colour"></label></div>';
      h += '<h3 class="sl-ev-h3">Colour mode</h3><div class="sl-ev-fxlist" role="group" aria-label="Colour mode">' + MODES.map(function (m) { return listSw("mode", m, v.mode); }).join("") + "</div>";
    } else if (t === "trails") {
      h += '<h3 class="sl-ev-h3">Trail</h3><div class="sl-ev-fxlist" role="group" aria-label="Cursor trail">' + std(TRAILS).map(function (f) { return listSw("trail", f, v.effect); }).join("") + "</div>";
      h += this.sliders(["len", "intensity", "fade", "psize"]);
    } else if (t === "clicks") {
      h += '<h3 class="sl-ev-h3">Click effect</h3><div class="sl-ev-fxlist" role="group" aria-label="Click effect">' + std(CLICKS).map(function (f) { return listSw("click", f, v.click); }).join("") + "</div>" + this.sliders(["speed"]);
      if (window.SL_CLICKFX && !this.inPanel) h += '<p class="sl-ev-muted">These play with a mouse pointer. For an effect everyone can pick - with a mouse or on touch - see <b>Click effect</b> just below.</p>';
    } else if (t === "hover") {
      h += '<h3 class="sl-ev-h3">On links and buttons</h3><div class="sl-ev-fxlist" role="group" aria-label="Hover effect">' + HOVERS.map(function (f) { return listSw("hover", f, v.hover); }).join("") + "</div>" +
        '<p class="sl-ev-muted">Text boxes, the map while you drag it, 3D models while you turn them and anything that can’t be used keep their usual pointers.</p>';
    } else if (t === "seasonal") {
      var any = false;
      SEASONS.forEach(function (s) {
        var all = [["style", STYLES], ["trail", TRAILS], ["click", CLICKS], ["colour", COLOURS]].map(function (k) { return [k[0], k[1].filter(function (x) { return x.season === s[0] && visible(x); })]; }).filter(function (k) { return k[1].length; });
        if (!all.length) return; any = true;
        h += '<h3 class="sl-ev-h3">' + esc(s[1]) + "</h3>" + all.map(function (k) {
          return '<div class="' + (k[0] === "style" ? "sl-ev-stylegrid" : k[0] === "colour" ? "sl-ev-swatches" : "sl-ev-fxlist") + '" role="group" aria-label="' + esc(s[1] + " " + k[0]) + '">' + k[1].map(function (it) {
            return k[0] === "style" ? styleSw(it, v.style) : k[0] === "colour" ? colourSw(it, v.colour) : listSw(k[0], it, k[0] === "trail" ? v.effect : v.click);
          }).join("") + "</div>";
        }).join("");
      });
      if (!any) h += '<p class="sl-ev-muted">Seasonal cursors arrive with SnakeList’s events.</p>';
      h += '<p class="sl-ev-muted">Seasonal cursors are earned with event achievements and Advent doors. Once earned, they are yours for good.</p>';
    } else if (t === "advanced") {
      h += '<details class="sl-ev-adv" open><summary>Size and effects</summary><div class="sl-ev-swatches" role="group" aria-label="Cursor size" style="margin:8px 0">' + [["small", "Small"], ["normal", "Normal"], ["large", "Large"]].map(function (s) { return '<button type="button" class="sl-ev-sw" data-size="' + s[0] + '" aria-pressed="' + (pref.size === s[0]) + '">' + s[1] + "</button>"; }).join("") + "</div>" +
        this.sliders(["len", "intensity", "psize", "speed", "fade"]) + "</details>" +
        '<details class="sl-ev-adv" open><summary>Switches</summary>' +
        [["clickOn", "Click effects"], ["hoverOn", "Hover effects"], ["reduced", "Reduced effects (calmer, shorter)"]].map(function (s) { return '<label class="sl-ev-tog"><input type="checkbox" data-tog="' + s[0] + '"' + (pref[s[0]] ? " checked" : "") + "><span>" + s[1] + "</span></label>"; }).join("") + "</details>" +
        '<details class="sl-ev-adv"><summary>Custom colour</summary><label class="sl-ev-tog"><input type="color" data-custom value="' + pref.custom + '"><span>Your own colour (chosen as “Custom” in Colours)</span></label></details>';
    }
    return h;
  };
  var SL = { len: ["Trail length", 10, 100], intensity: ["Intensity", 10, 100], fade: ["Fade speed", 10, 100], psize: ["Particle size", 50, 150], speed: ["Effect speed", 50, 150] };
  UI.prototype.sliders = function (keys) {
    return '<div class="sl-ev-sliders">' + keys.map(function (k) { var s = SL[k]; return '<label class="sl-ev-slider"><span>' + s[0] + '</span><input type="range" min="' + s[1] + '" max="' + s[2] + '" step="5" value="' + pref[k] + '" data-range="' + k + '"></label>'; }).join("") + "</div>";
  };
  // v6.65: ANY of the checklist's species (every card, not only the ones on screen), found the way the main search finds
  // them - common or scientific name, any word, close spellings (the app's SL_SPECIES_SUGGEST) - best match first
  var NIX = null;
  function nameIndex() {
    if (NIX) return NIX; NIX = { name: {}, id: {}, n: 0 };
    D.querySelectorAll("#grid .card[data-id]").forEach(function (c) { var id = c.getAttribute("data-id"); NIX.id[id] = 1; NIX.n++; var n = (c.getAttribute("data-name") || "").toLowerCase(); if (n && !NIX.name[n]) NIX.name[n] = id; });
    return NIX;
  }
  function findSnakes(q, max) {
    var ix = nameIndex(), out = [], seen = {};
    function add(id, n) { if (id && !seen[id] && ix.id[id]) { seen[id] = 1; out.push([id, n || snakeName(id)]); } }
    if (window.SL_SPECIES_SUGGEST) try {
      window.SL_SPECIES_SUGGEST(q, max).forEach(function (s) { var sl = String(s.sci || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"); add(ix.id[sl] ? sl : ix.name[String(s.name || "").toLowerCase()], s.name); });
    } catch (e) {}
    if (!out.length) {
      var lq = q.toLowerCase(), cs = D.querySelectorAll("#grid .card");
      for (var i = 0; i < cs.length && out.length < max; i++) { var n = cs[i].getAttribute("data-name") || "", id = cs[i].getAttribute("data-id") || ""; if (n.toLowerCase().indexOf(lq) >= 0 || id.replace(/-/g, " ").indexOf(lq) >= 0) add(id, n); }
    }
    return out;
  }
  UI.prototype.snakes = function () {
    var q = this.q.trim(), out = [], LIM = 24, more = 0;
    if (!q) out = SNAKE_SUGGEST.filter(function (id) { return card(id); }).map(function (id) { return [id, snakeName(id)]; });
    else { out = findSnakes(q, 60); if (out.length > LIM) { more = out.length - LIM; out = out.slice(0, LIM); } }
    if (!out.length) return '<p class="sl-ev-muted">No snake found.</p>';
    return (q ? '<p class="sl-ev-muted sl-ev-snakecount" style="grid-column:1/-1;margin:0">' + (more ? "Best " + LIM + " matches - type more to narrow it down" : out.length + (out.length === 1 ? " snake" : " snakes")) + "</p>" : "") + out.map(function (s) {
      var p = norm(Object.assign({}, pref, { style: "snake", snake: s[0] }));
      return '<button type="button" class="sl-ev-sw sl-ev-stsw" data-snake="' + esc(s[0]) + '" aria-pressed="' + (pref.style === "snake" && pref.snake === s[0]) + '"><span class="sl-ev-swic">' + iconSvg(p, 26) + "</span><span>" + esc(s[1]) + "</span></button>";
    }).join("");
  };
  UI.prototype.html = function () {
    var sup = supported(), sub = EV.isSubscriber(), self = this, v = this.view();
    var lkItem = this.prev ? find(this.prev.kind, this.prev.id) : null, lk = lkItem && lkItem.lock && !unlocked(this.prev.kind, lkItem);
    return (EV.testMode() ? EV.testBadge() : "") +
      (!sup ? '<div class="sl-ev-note">Cursor customization works on computers with a mouse or trackpad. This device uses touch, so the normal pointer stays.</div>' : "") +
      (sup && !sub ? '<div class="sl-ev-note">' + ic("crown", 14) + ' <b>A SnakeList Plus subscriber benefit' + (plusSoon() ? " (Plus is coming soon)" : "") + '.</b> You can try every style, colour and effect - and any snake as your pointer - in the preview below; they show across SnakeList with Plus. Cursors you <b>earn</b> with achievements work for everyone. <button type="button" class="sl-ev-btn" data-act="sub" style="min-height:28px;padding:3px 10px;margin-top:6px">See SnakeList Plus</button></div>' : "") +
      '<div class="sl-ev-ctabs" role="tablist" aria-label="Cursor settings">' + TABS.map(function (t) { return '<button type="button" role="tab" data-ctab="' + t[0] + '" aria-selected="' + (self.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<label class="sl-ev-ctabsel"><span class="sr-only">Cursor settings section</span><select data-ctabsel aria-label="Cursor settings section">' + TABS.map(function (t) { return '<option value="' + t[0] + '"' + (self.tab === t[0] ? " selected" : "") + ">" + t[1] + "</option>"; }).join("") + "</select></label>" +
      (this.prev ? '<div class="sl-ev-note sl-ev-prevnote">' + ic(lk ? "lock" : "spark", 14) + " Previewing <b>" + esc(lkItem ? lkItem.name : "") + "</b>" + (lk ? " - locked. " + esc(lockText(lkItem.lock)) + "." : ".") +
        ' <span class="sl-ev-row" style="margin:6px 0 0"><button type="button" class="sl-ev-btn pri" data-act="equip"' + (lk ? " disabled" : "") + ">Equip</button>" +
        '<button type="button" class="sl-ev-btn" data-act="unprev">Reset preview</button></span></div>' : "") +
      // the preview stays in view (at the top) while you scroll through the choices
      '<div class="sl-ev-curprev" data-prev><div class="sl-ev-pv-half sl-ev-pv-dark"><button type="button" class="sl-ev-pvbtn" tabindex="-1">Button</button><a href="#" class="sl-ev-pvlink" tabindex="-1" onclick="return false">A link</a></div>' +
        '<div class="sl-ev-pv-half sl-ev-pv-light"><input type="text" class="sl-ev-pvin" tabindex="-1" aria-label="Sample text field" placeholder="Text field"><span class="sl-ev-pvtarget" aria-hidden="true"></span></div>' +
        '<span class="sl-ev-pvnow">' + iconSvg(v, 18) + "<b>" + esc(this.nowName(v)) + "</b></span>" +
        '<span class="sl-ev-pvtip">' + (sup ? "Move your pointer here to try it - over the button and link, in the text field, and click" : "Preview needs a mouse or trackpad") + "</span><canvas></canvas></div>" +
      '<div class="sl-ev-cpane" role="tabpanel">' + this.pane() + "</div>" +
      '<div class="sl-ev-row"><button type="button" class="sl-ev-btn" data-act="reset">Reset to the normal pointer</button></div>' +
      '<div class="sl-ev-row"><button type="button" class="sl-ev-btn" data-act="save">' + ic("check", 15) + " Save</button></div>" +
      (this.saving ? '<div class="sl-ev-savebox"><label>Name this cursor <input type="text" maxlength="32" data-pname placeholder="e.g. Inland taipan + green glow" value="' + esc(this.suggestName()) + '"></label><button type="button" class="sl-ev-btn pri" data-act="psave">Save to my cursors</button><button type="button" class="sl-ev-btn" data-act="pcancel">Cancel</button></div>' : "") +
      '<p class="sl-ev-muted">' + (sub ? (sup ? "Changes are saved straight away" + (EV.user() ? " to your account." : " on this device.") : "") : "Your choice is remembered.") + " Save keeps the whole look (style, colour, trail, click and hover) as a named cursor you can pick again. If a subscription ends, the normal pointer comes back and your choices are kept.</p>" +
      (EV.reducedMotion() ? '<p class="sl-ev-muted">Your device asks for reduced motion, so moving trails are shown as a still glow and click effects as a quick fade.</p>' : "");
  };
  // what the preview is showing, in words: "Golden Snake · Falling Snowflakes · Snow Burst"
  UI.prototype.nowName = function (v) {
    var st = v.style === "snake" && v.snake ? snakeName(v.snake) || "My Snake" : (find("style", v.style) || {}).name || "Cursor";
    return [st, v.effect !== "none" ? (find("trail", v.effect) || {}).name : "", v.click !== "none" ? (find("click", v.click) || {}).name : ""].filter(Boolean).join(" · ");
  };
  UI.prototype.suggestName = function () {
    var v = pref, st = v.style === "snake" && v.snake ? snakeName(v.snake) : (find("style", v.style) || {}).name, tr = v.effect !== "none" ? " + " + (find("trail", v.effect) || {}).name : "";
    return ((st || "Cursor") + tr).slice(0, 32);
  };
  UI.prototype.render = function () {
    if (!this.root.isConnected) return;
    var y = this.root.closest(".sl-ev-body, .sl-pbody"), sy = y ? y.scrollTop : 0, f = D.activeElement, fq = f && f.classList && f.classList.contains("sl-ev-snakeq");
    if (this.PF) this.PF.stop();
    this.root.innerHTML = this.html();
    if (y) y.scrollTop = sy;
    var box = this.root.querySelector("[data-prev]"), cv = box.querySelector("canvas"), v = this.view();
    this.PF = new Fx(cv, function () { return box.getBoundingClientRect(); }); this.PF.set(v);
    this.pvcss();
    if (fq) { var q = this.root.querySelector(".sl-ev-snakeq"); if (q) { q.focus({ preventScroll: true }); q.setSelectionRange(q.value.length, q.value.length); } }
  };
  // the preview area shows the pointer, its hover look on the sample button and link, and the I-beam in the text field
  UI.prototype.pvcss = function () {
    if (!this.root.isConnected) return;
    var sc = this.root.querySelector("style.sl-ev-pvcss") || D.createElement("style"); sc.className = "sl-ev-pvcss";
    var id = this.root.id || (this.root.id = "sl-ev-cui-" + UIS.indexOf(this));
    var css = supported() ? pageCss(this.view(), "#" + id + " .sl-ev-curprev").replace(/\.card/g, ".sl-ev-pvtarget") : "";
    if (sc.textContent !== css) sc.textContent = css;
    if (!sc.parentNode) this.root.appendChild(sc);
  };
  UI.prototype.wire = function () {
    var self = this, R = this.root;
    R.addEventListener("pointermove", function (e) { if (e.pointerType === "touch" || !self.PF || !e.target.closest("[data-prev]")) return; var r = R.querySelector("[data-prev]").getBoundingClientRect(); self.PF.move(e.clientX - r.left, e.clientY - r.top); });
    R.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch" || !self.PF || !e.target.closest("[data-prev]")) return; var r = R.querySelector("[data-prev]").getBoundingClientRect(); self.PF.click(e.clientX - r.left, e.clientY - r.top); });
    R.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t || !R.contains(t)) return;
      var kinds = ["style", "colour", "effect", "click", "hover", "mode"], k, kind = null, id = null;
      for (var i = 0; i < kinds.length; i++) { k = kinds[i]; if (t.hasAttribute("data-" + k)) { kind = k === "effect" ? "trail" : k; id = t.getAttribute("data-" + k); break; } }
      if (kind) { self.pick(kind, id); return; }
      if (t.hasAttribute("data-ctab")) { self.tab = t.getAttribute("data-ctab"); self.render(); var nb = R.querySelector('[data-ctab="' + self.tab + '"]'); if (nb) nb.focus({ preventScroll: true }); return; }
      if (t.hasAttribute("data-size")) { pref.size = t.getAttribute("data-size"); save(); repaintAll(); return; }
      if (t.hasAttribute("data-snake")) { pref.snake = t.getAttribute("data-snake"); self.pick("style", "snake"); return; }
      if (t.hasAttribute("data-preset")) { var ps = presets[+t.getAttribute("data-preset")]; if (ps) { var np = norm(ps.p); if (EV.isSubscriber() || allEarned(np) || !supported()) { pref = np; self.prev = null; save(); } else { pref = np; save(); } repaintAll(); } return; }
      if (t.hasAttribute("data-pdel")) { presets.splice(+t.getAttribute("data-pdel"), 1); EV.ls.set(PKEY, presets); saveAccount(); repaintAll(); return; }
      var a = t.getAttribute("data-act");
      if (a === "reset") { pref = norm({}); self.prev = null; save(); repaintAll(); }
      else if (a === "sub") { if (EV.subscribe) EV.subscribe.open(); }
      else if (a === "save") { self.saving = true; self.render(); var n = R.querySelector("[data-pname]"); if (n) { n.focus(); n.select(); } }
      else if (a === "pcancel") { self.saving = false; self.render(); }
      else if (a === "psave") {
        var nm = (R.querySelector("[data-pname]").value || "").trim().slice(0, 32) || self.suggestName();
        presets = presets.filter(function (x) { return x.name !== nm; }); presets.unshift({ name: nm, p: Object.assign({}, pref) }); presets = presets.slice(0, MAXP);
        EV.ls.set(PKEY, presets); saveAccount(); self.saving = false; self.tab = "styles"; repaintAll();
        EV.toast(ic("check", 15) + " Saved “" + esc(nm) + "” to your cursors.");
      }
      else if (a === "equip" && self.prev) { var it = find(self.prev.kind, self.prev.id); if (it && unlocked(self.prev.kind, it)) { pref[PKEYS[self.prev.kind]] = self.prev.id; self.prev = null; save(); repaintAll(); } }
      else if (a === "unprev") { self.prev = null; self.render(); }
    });
    R.addEventListener("change", function (e) {
      var t = e.target;
      if (t.hasAttribute("data-ctabsel")) { self.tab = t.value; self.render(); var s = R.querySelector("[data-ctabsel]"); if (s) s.focus(); }
      else if (t.hasAttribute("data-tog")) { pref[t.getAttribute("data-tog")] = t.checked; save(); repaintAll(); }
      else if (t.hasAttribute("data-range")) { pref[t.getAttribute("data-range")] = +t.value; save(); repaintAll(); }
      else if (t.hasAttribute("data-custom")) { pref.custom = t.value; pref.colour = "custom"; if (pref.style === "system") pref.style = "classic"; save(); repaintAll(); }
    });
    R.addEventListener("input", function (e) {
      var t = e.target;
      if (t.classList.contains("sl-ev-snakeq")) { self.q = t.value; var l = R.querySelector(".sl-ev-snakelist"); if (l) l.innerHTML = self.snakes(); }
      else if (t.hasAttribute("data-range") && self.PF) { var p = self.view(); p[t.getAttribute("data-range")] = +t.value; self.PF.set(p); }
    });
    R.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.hasAttribute && e.target.hasAttribute("data-pname")) { e.preventDefault(); var b = R.querySelector('[data-act="psave"]'); if (b) b.click(); } });
  };
  // a click on an item: equip it when it's available, otherwise preview it (locked: only a preview, never equipped)
  UI.prototype.pick = function (kind, id) {
    var it = find(kind, id); if (!it) return;
    if (it.lock && !unlocked(kind, it)) { this.prev = { kind: kind, id: id }; this.render(); return; }
    this.prev = null; pref[PKEYS[kind]] = id;
    // a colour shows on a drawn pointer: choosing one while on the computer's own arrow switches to the Classic Pointer
    if ((kind === "colour" || kind === "mode") && pref.style === "system") pref.style = "classic";
    save(); repaintAll();
  };

  /* ================= where it lives ================= */
  var P = null;
  function open(tab) {
    P = EV.panel("sl-ev-cur", ic("cursor", 18) + " Cursor", '<div class="sl-ev-cui"></div>', { onClose: function () { P = null; repaintAll(); } });
    var u = new UI(P.querySelector(".sl-ev-cui"), true);
    if (tab) { u.tab = tab; u.render(); }
    return P;
  }
  // from an achievement's or unlock message's "Preview": open the cursor settings on that item, previewing it
  function showItem(key) {
    var m = /^(style|trail|click|colour):(.+)$/.exec(key || ""); if (!m) { open(); return; }
    var kind = m[1], it = find(kind, m[2]); open(it && it.season ? "seasonal" : { style: "styles", trail: "trails", click: "clicks", colour: "colours" }[kind]);
    var u = UIS[UIS.length - 1]; if (it) { u.prev = { kind: kind, id: it.id }; u.render(); }
  }
  // Settings -> Appearance -> Cursor: the whole panel sits inside Settings (a section with its own tabs)
  function mountSettings(container) {
    if (!container || container.querySelector(".sl-ev-cur-sec")) return;
    var sec = D.createElement("section"); sec.className = "sl-sgrp sl-ev-cur-sec"; sec.setAttribute("data-section", "cursor"); sec.setAttribute("data-group", "appearance");
    sec.innerHTML = '<h3>' + ic("cursor", 15) + ' Cursor <span class="sl-ev-prem" style="margin-left:auto">Subscribers</span></h3><div class="sl-ev-cui" id="sl-ev-cur-set"></div>';
    var look = container.querySelector('[data-section="appearance"], [data-section="look"]') || container.querySelector(".sl-sgrp");
    if (look && look.parentNode === container) container.insertBefore(sec, look.nextSibling); else container.appendChild(sec);
    new UI(sec.querySelector(".sl-ev-cui"), false);
  }
  var autoSettings = true;
  function lookForSettings() {
    if (!autoSettings) return;
    // only the Settings panel's own content - never the header's gear button (which carries data-sl-settings too), and
    // inside the Display tab (data-sl-settings-body) rather than the whole dialog body, so it isn't on every tab; no
    // button or link may contain it (a button inside a button is invalid and breaks keyboard use)
    var inner = D.querySelector("#sl-settings [data-sl-settings-body]") || D.querySelector("#sl-settings .sl-pbody");
    if (inner && inner.tagName !== "BUTTON" && !inner.closest("button, a, [role=button]")) {
      var old = D.querySelector("#sl-settings .sl-ev-cur-sec");
      if (old && !inner.contains(old)) old.remove();     // moved here from where an older build put it
      mountSettings(inner);
    }
  }
  D.addEventListener("sl-settings-open", function () { setTimeout(lookForSettings, 0); setTimeout(repaintAll, 30); });
  // (v6.98 perf: only while Settings is open - building the whole cursor panel inside the closed Settings while SnakeList was
  // still opening cost a phone seconds; opening Settings builds it at once, through sl-settings-open above)
  setInterval(function () { var s = D.getElementById("sl-settings"); if (!D.hidden && s && !s.hidden) lookForSettings(); }, 1500);
  // unlocks: when an achievement is earned, an Advent door opens, or every so often
  D.addEventListener("sl-ach-earned", function () { setTimeout(checkUnlocks, 200); });
  EV.on("seasonal-achievement", function () { setTimeout(checkUnlocks, 200); });
  EV.on("advent-claim", function () { setTimeout(checkUnlocks, 1800); });
  EV.on("advent", function () { setTimeout(checkUnlocks, 300); });
  setInterval(function () { if (!D.hidden) checkUnlocks(); }, 20000);
  setTimeout(checkUnlocks, 2500);
  if (D.body) apply(); else D.addEventListener("DOMContentLoaded", function () { apply(); });
  function nameOf(key) { var m = /^(style|trail|click|colour):(.+)$/.exec(key || ""), it = m && find(m[1], m[2]); return it ? it.name + " " + { style: "cursor", trail: "cursor trail", click: "click effect", colour: "cursor colour" }[m[1]] : ""; }
  EV.cursor = { open: open, showItem: showItem, apply: apply, pref: function () { return Object.assign({}, pref); }, presets: function () { return presets.slice(); },
                active: active, supported: supported, nameOf: nameOf, unlocked: function (key) { var m = /^(style|trail|click|colour):(.+)$/.exec(key || ""), it = m && find(m[1], m[2]); return !!(it && unlocked(m[1], it)); },
                catalogue: KINDS, check: checkUnlocks, css: function (p, v) { return cursorCss(norm(p || pref), v || ""); },
                mountSettings: function (c) { autoSettings = false; mountSettings(c); }, syncTap: saveAccount, _fx: function () { return G; }, _svg: cursorSvg };
})();
