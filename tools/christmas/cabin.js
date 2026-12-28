/* SnakeList - Christmas preview: the Christmas Cabin (a tab beside the Species Checklist).
   Only ever runs inside the preview (xmas.js is only loaded with the Christmas switch on). Everything is saved in
   this browser under keys starting "sl-xmas-cabin-" (and, signed in, with the account); presents, rewards and
   decorations stay earned for good.
   v6.72 (6 Dec 2026, Eduardo: "simplify everything and redesign it properly"): the Cabin is ONE cosy room and opening
   the day's present is the main thing to do. The room is a picture rendered offline in 3D (tools/cabin3d ->
   xmas-cabin.webp, the presents in xmas-cabin-gifts.webp, the hover glows in xmas-cabin-glow.webp, a few alternative
   corners in xmas-cabin-extra.webp; their places in XM_ART.cabin). Only the flames, the window's snow, the tree's lights
   and decorations and the presents are drawn over it. Gone (on purpose): the look-around camera and zoom, full screen,
   the door-opening entrance, the side panel of controls, the log basket and log counts, the room options, the sound
   sliders (the header's music button has them), the clickable stockings and collection cabinet, the mistletoe.
   The task progress still comes from things people really do in SnakeList (quiz counters, species opened, Compare,
   3D, Want to see) and the Christmas Tasks (tools/christmas/tasks.js); their presents are opened from "More". */
(function () {
  "use strict";
  var XM = window.XM || {}, D = document, ART = (window.XM_ART || {}).cabin || {};
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var KEY = "sl-xmas-cabin-state", LOG_MAX = 8;   // LOG_MAX: how many logs the basket holds
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function base(S) {
    S.species = S.species || []; S.done = S.done || {}; S.opened = S.opened || {}; S.unlocked = S.unlocked || {}; S.deco = S.deco || {}; S.opt = S.opt || {};
    if (S.logs == null) S.logs = 3;
    if (S.opt.lights == null) S.opt.lights = true;
    if (S.opt.snow == null) S.opt.snow = true;
    return S;
  }
  var S = base(load());
  // H15 (5 Dec 2026): switching to another SnakeList account on this device (no reload) used to keep the previous
  // account's Cabin in memory and write it into the new account's copy - its finished tasks and opened presents (and so
  // its rewards) were copied over. Now the account in use is noted, and a different one reloads the Cabin first.
  function acctNow() { try { return localStorage.getItem("sl-acct-cur") || ""; } catch (e) { return ""; } }
  var ACCT = acctNow();
  function acctCheck() {
    var a = acctNow(); if (a === ACCT) return false;
    // the first account noted on this device (the app names it a moment after the page starts) is not a switch
    if (!ACCT) { ACCT = a; return false; }
    ACCT = a; S = setup(base(load())); DCACHE = {}; ADV = null;
    if (C.root) { renderTree(); paint(); }
    return true;
  }
  function save() { if (acctCheck()) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  D.addEventListener("sl-account-changed", function () { acctCheck(); });
  // signed in: this state follows the account with the rest of the list (the app's sync merges it - finished tasks,
  // opened presents and rewards are joined, never lost or doubled). When a sync (or another tab) brings a newer copy,
  // it is joined into what this page holds, so a finished task still says "Finished - open your present" everywhere.
  function absorb() {
    var R = load(), ch = false;
    ["done", "opened", "unlocked"].forEach(function (k) { var r = R[k] || {}; Object.keys(r).forEach(function (id) { if (r[id] && !S[k][id]) { S[k][id] = r[id]; ch = true; } }); });
    (R.species || []).forEach(function (v) { if (S.species.indexOf(v) < 0) { S.species.push(v); ch = true; } });
    ["cmp", "v3d"].forEach(function (k) { if (R[k] && !S[k]) { S[k] = R[k]; ch = true; } });
    if ((R.want || 0) > (S.want || 0)) { S.want = R.want; ch = true; }
    // the Advent doors' task lists (the counts they started from: the earlier copy is kept) and the counters
    var rd = R.daily || {}; S.daily = S.daily || {}; Object.keys(rd).forEach(function (d) { if (rd[d] && !S.daily[d]) { S.daily[d] = rd[d]; ch = true; DCACHE = {}; } });
    var rc = R.cnt || {}; S.cnt = S.cnt || {}; Object.keys(rc).forEach(function (k) { if ((+rc[k] || 0) > (S.cnt[k] || 0)) { S.cnt[k] = +rc[k]; ch = true; } });
    if (R.plusGot && !S.plusGot) { S.plusGot = R.plusGot; ch = true; }
    if (ch) { save(); if (C.root) { renderTree(); paint(); } }
  }
  window.addEventListener("sl-xmas-cabin-synced", absorb);
  window.addEventListener("storage", function (e) { if (e.key === KEY && e.newValue) absorb(); });
  function num(k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }
  var esc = XM.esc || function (s) { return String(s); };

  /* ---------------- rewards: every one can be put on the tree ---------------- */
  var ITEMS = {
    "top-none":      { cat: "topper",   name: "No topper", free: true },
    // v6.72: every tree has a topper from the start (a slim gold glass finial); the stars and the gold snake are earned
    "top-finial":    { cat: "topper",   name: "Gold glass finial", free: true },
    // (cabin2, 14 Dec) the tree's own gold star is the free starting topper (the earned Golden star is bigger, faceted and shines)
    "top-starlet":   { cat: "topper",   name: "Gold tree star", free: true },
    "top-star":      { cat: "topper",   name: "Golden star" },
    "top-snake":     { cat: "topper",   name: "Gold snake topper", special: "all" },
    "top-aurora":    { cat: "topper",   name: "Aurora star", advent: 22 },
    "lights-warm":   { cat: "lights",   name: "Warm white lights", free: true },
    "lights-multi":  { cat: "lights",   name: "Coloured lights" },
    "lights-gold":   { cat: "lights",   name: "Twinkling gold lights" },
    "lights-ice":    { cat: "lights",   name: "Icicle-blue lights", advent: 20 },
    // (v7.05) every tree starts with glass baubles (it was bare until a bauble reward was won); "No baubles" stays a choice
    "baubles-classic": { cat: "baubles", name: "Classic glass baubles", col: "red", col2: "blue", free: true },
    "baubles-none":  { cat: "baubles",  name: "No baubles", free: true },
    "baubles-cran":  { cat: "baubles",  name: "Cranberry & gold baubles", col: "red", col2: "gold" },
    "baubles-frost": { cat: "baubles",  name: "Frosted ivory baubles", col: "white", col2: "ice" },
    "baubles-pine":  { cat: "baubles",  name: "Evergreen glass baubles", col: "green", col2: "teal" },
    "ribbon-none":   { cat: "ribbon",   name: "No ribbon", free: true },
    "ribbon-red":    { cat: "ribbon",   name: "Cranberry bows" },
    "ribbon-gold":   { cat: "ribbon",   name: "Gold garland" },
    "orn-bell":      { cat: "ornament", name: "Gold bell", free: true, col: "gold" },
    "orn-candy":     { cat: "ornament", name: "Candy cane snake" },
    "orn-flake":     { cat: "ornament", name: "Silver snowflake" },
    "orn-snake":     { cat: "ornament", name: "Coiled green snake", col: "green" },
    "orn-cone":      { cat: "ornament", name: "Frosted pine cone" },
    "orn-icicle":    { cat: "ornament", name: "Glass icicle" },
    "orn-globe":     { cat: "ornament", name: "Snow globe" },
    "orn-ginger":    { cat: "ornament", name: "Gingerbread snake" },
    "orn-hat":       { cat: "ornament", name: "Little Santa hat" },
    "orn-glow":      { cat: "ornament", name: "Glowing snake", special: 5 },
    "orn-star":      { cat: "ornament", name: "Glass star", col: "gold" },
    "orn-pearl":     { cat: "ornament", name: "Pearl drop", col: "white" },
    "orn-mini":      { cat: "ornament", name: "Mini present", col: "red" },
    "orn-silver":    { cat: "ornament", name: "Silver serpent", advent: 17 },
    "orn-plus":      { cat: "ornament", name: "Your Plus snake", plus: true },
    // H13 (5 Dec 2026): original SnakeList decorations - a golden snake egg for everyone, the others in the daily presents
    "orn-egg":       { cat: "ornament", name: "Golden snake egg", free: true },
    "orn-camera":    { cat: "ornament", name: "Wildlife camera" },
    "orn-emerald":   { cat: "ornament", name: "Emerald serpent" },
    "orn-scales":    { cat: "ornament", name: "Snake-scale bauble", col: "green" },
    "stock-plain":   { cat: "stocking", name: "Classic red stockings", free: true },
    "stock-knit":    { cat: "stocking", name: "Cranberry knit stockings" },
    "stock-flake":   { cat: "stocking", name: "Snowflake stockings" },
    "wrap-classic":  { cat: "wrap",     name: "Classic red wrapping", free: true },
    "wrap-gold":     { cat: "wrap",     name: "Gold stripe wrapping" },
    "wrap-tartan":   { cat: "wrap",     name: "Tartan wrapping" }
  };
  // the colours a decoration can be given (Eduardo, 4 Dec 2026: "change the colours of decorations"): red, gold and green
  // from the start, the others come in presents (the daily Advent tasks) and from Advent door 7
  var PAL = { red: ["#C42638", "Cranberry red"], gold: ["#D6A63A", "Gold"], green: ["#1F7A45", "Pine green"], silver: ["#B9C3CC", "Silver"],
    blue: ["#2D62C4", "Winter blue"], purple: ["#7442B0", "Plum purple"], pink: ["#E0709B", "Sugar pink"], copper: ["#BC6A3A", "Copper"],
    teal: ["#17958F", "Teal"], ice: ["#8FD0F2", "Ice blue"], white: ["#F3EEE4", "Snow white"], midnight: ["#24306E", "Midnight blue"], aurora: ["#3CC7A8", "Northern lights"] };
  Object.keys(PAL).forEach(function (c) { ITEMS["col-" + c] = { cat: "colour", name: PAL[c][1], c: c, free: /^(red|gold|green)$/.test(c) || undefined, advent: c === "aurora" ? 7 : undefined }; });
  // [category, its name in the list, what one of them is called]
  var CATS = [["ornament", "Ornaments", "Ornament"], ["topper", "Tree topper", "Tree topper"], ["lights", "Fairy lights", "Lights"], ["baubles", "Baubles", "Baubles"],
              ["ribbon", "Ribbons", "Ribbon"], ["colour", "Colours", "Colour"], ["stocking", "Stockings", "Stockings"], ["wrap", "Gift wrapping", "Gift wrap"]];
  var MAX_ORN = 6;
  function setup(S) {
    Object.keys(ITEMS).forEach(function (k) { if (ITEMS[k].free) S.unlocked[k] = 1; });
    // earlier versions: one "snake ornament" choice -> the ornaments now hang together (up to six kinds)
    if (!Array.isArray(S.orns)) { S.orns = ["orn-bell"]; var o0 = S.deco.ornament; if (o0 === "orn-snake" || o0 === "orn-glow") S.orns.push(o0); }
    delete S.deco.ornament;
    S.col = S.col || {}; S.cnt = S.cnt || {}; S.daily = S.daily || {};
    // (cabin2) the starting topper is the gold tree star; someone who picked a topper themselves (topSet) keeps theirs
    if (!S.topSet && (!S.deco.topper || S.deco.topper === "top-none" || S.deco.topper === "top-finial")) S.deco.topper = "top-starlet";
    // (v7.05) "No baubles" was everyone's starting choice: unless someone picked it themselves, the tree gets the classic baubles
    if (!S.bSet && (!S.deco.baubles || S.deco.baubles === "baubles-none")) S.deco.baubles = "baubles-classic";
    CATS.forEach(function (c) { if (c[0] !== "ornament" && c[0] !== "colour" && !S.deco[c[0]]) S.deco[c[0]] = Object.keys(ITEMS).filter(function (k) { return ITEMS[k].cat === c[0] && ITEMS[k].free; })[0]; });
    return S;
  }
  setup(S);

  /* ---------------- tasks ---------------- */
  var WS = 0;
  function wantOrSeen() {
    var t = Date.now(); if (t - WS < 500) return S.want || 0; WS = t;   // (it reads the whole snake list: once per moment is enough)
    var n = 0; try { n = D.querySelectorAll("#grid .card.wish, #grid .card.done").length; } catch (e) {}
    if (n > (S.want || 0)) { S.want = n; save(); }
    return S.want || 0;
  }
  var TASKS = [
    { id: "quiz-round",  name: "Finish a quiz round",                goal: 1,  now: function () { return num("sl-quiz-rounds"); }, gifts: ["baubles-cran", "orn-candy"], how: "quiz" },
    { id: "quiz-5",      name: "Answer 5 quiz questions correctly",  goal: 5,  now: function () { return num("sl-quiz-correct"); }, gifts: ["ribbon-red", "orn-flake"], how: "quiz", note: "across any number of rounds" },
    { id: "species-3",   name: "Explore 3 different species",        goal: 3,  now: function () { return S.species.length; }, gifts: ["orn-snake", "orn-cone"], how: "species", note: "species pages or See more info" },
    { id: "compare",     name: "Compare two snakes",                 goal: 1,  now: function () { return S.cmp ? 1 : 0; }, gifts: ["top-star", "orn-icicle"], how: "compare" },
    { id: "view-3d",     name: "View a snake in 3D",                 goal: 1,  now: function () { return S.v3d ? 1 : 0; }, gifts: ["lights-multi", "orn-globe"], how: "3d" },
    { id: "quiz-15",     name: "Answer 15 quiz questions correctly", goal: 15, now: function () { return num("sl-quiz-correct"); }, gifts: ["stock-knit", "stock-flake", "orn-ginger"], how: "quiz" },
    { id: "species-10",  name: "Explore 10 different species",       goal: 10, now: function () { return S.species.length; }, gifts: ["wrap-gold", "wrap-tartan", "baubles-frost", "orn-hat"], how: "species" },
    { id: "want",        name: "Add a snake to Want to see",         goal: 1,  now: wantOrSeen, gifts: ["lights-gold", "ribbon-gold", "baubles-pine"], how: "want", note: "or mark one you have really seen" }
  ];
  var GLOW_AT = 5;
  /* ---------------- more tasks every day: each Advent door opens new ones ----------------
     Eduardo, 4 Dec 2026: "every time you open an Advent calendar day it gives you more tasks". Each covered door (opened
     on its day, or recovered; a reserved door on its own day) brings three tasks: one out in SnakeList, one in the Cabin
     and a BONUS one about the decorations' colours. Each puts its own present in the room. Progress counts from the
     moment the door's tasks arrive (S.daily[door].b, the counts then), so old quiz answers don't finish them at once.
     A daily present holds the next decoration or colour you don't have yet (DAILY_GIFTS), or, once you have them all,
     logs for the fire. Finished / opened are kept like every task's: joined with the account, never given twice. */
  var DAILY_GIFTS = ["col-blue", "orn-star", "orn-camera", "col-silver", "orn-emerald", "col-purple", "orn-pearl", "orn-scales", "col-pink", "col-copper", "orn-mini", "col-teal", "col-ice", "col-white", "col-midnight"];
  function cnt(k) { return (S.cnt && S.cnt[k]) || 0; }
  function snap() { return { qr: num("sl-quiz-rounds"), qc: num("sl-quiz-correct"), sp: S.species.length, col: cnt("col"), bcol: cnt("bcol"), logs: cnt("logs"), rec: cnt("rec"), look: cnt("look"), op: openedAll(), want: S.want || 0 }; }
  function since(d, k, v) { var b = (S.daily[d] && S.daily[d].b) || {}; return Math.max(0, v - (b[k] || 0)); }
  var DPOOL = {
    out: [
      { k: "quiz", name: "Finish a quiz round", goal: 1, how: "quiz", f: function (d) { return since(d, "qr", num("sl-quiz-rounds")); } },
      { k: "explore", name: "Explore 2 snakes you haven't explored yet", goal: 2, how: "species", f: function (d) { return since(d, "sp", S.species.length); } },
      { k: "quiz3", name: "Answer 3 quiz questions correctly", goal: 3, how: "quiz", f: function (d) { return since(d, "qc", num("sl-quiz-correct")); } },
      { k: "want", name: "Add another snake to Want to see", goal: 1, how: "want", note: "or mark one you have really seen", f: function (d) { return since(d, "want", wantOrSeen()); } }
    ],
    cabin: [
      { k: "logs", name: "Warm up the fire twice", goal: 2, how: "fire", note: "tap the fireplace", f: function (d) { return since(d, "logs", cnt("logs")); } },
      { k: "look", name: "Visit your Cabin", goal: 1, how: "look", note: "just come in", f: function (d) { return since(d, "look", cnt("look")); } },
      { k: "rec", name: "Try the Recommended look on your tree", goal: 1, how: "rec", f: function (d) { return since(d, "rec", cnt("rec")); } },
      { k: "hang", name: "Hang 4 kinds of ornaments on your tree", goal: 4, how: "decos", f: function () { return (S.orns || []).filter(have).length; } },
      { k: "open", name: "Open a present", goal: 1, how: "present", f: function (d) { return since(d, "op", openedAll()); } }
    ],
    colour: [
      { k: "col", name: "Change the colour of a decoration", goal: 1, how: "colour", f: function (d) { return since(d, "col", cnt("col")); } },
      { k: "bcol", name: "Give your baubles a new colour", goal: 1, how: "colour", f: function (d) { return since(d, "bcol", cnt("bcol")); } },
      { k: "col3", name: "Give 3 decorations new colours", goal: 3, how: "colour", f: function (d) { return since(d, "col", cnt("col")); } }
    ]
  };
  var DCACHE = {};
  // H15 (5 Dec 2026): doors covered from now on (S.daily[d].v === 2) bring two Christmas games instead (tools/christmas/
  // tasks.js - new photos and questions each day, no counting logs or colour changes). Doors whose tasks had already
  // arrived keep exactly the tasks they had, so nothing earned or half-done is lost.
  function dayTasks(d) {
    if (DCACHE[d]) return DCACHE[d];
    if (S.daily[d] && S.daily[d].v === 2) {
      var G = window.SL_XMAS_TASKS; if (!G) return [];
      return (DCACHE[d] = G.door(d).map(function (t) { t.daily = true; return t; }));
    }
    var pick = [["out", DPOOL.out[(d - 1) % DPOOL.out.length]], ["cabin", DPOOL.cabin[(d * 2 - 1) % DPOOL.cabin.length]], ["colour", DPOOL.colour[(d - 1) % DPOOL.colour.length]]];
    return (DCACHE[d] = pick.map(function (q, i) {
      var p = q[1];
      return { id: "d" + d + "-" + p.k, day: d, daily: true, bonus: q[0] === "colour", name: p.name, goal: p.goal, how: p.how, note: p.note, gifts: [], now: function () { return p.f(d); } };
    }));
  }
  // the Advent doors that bring tasks: covered and unwrapped (a reserved door only on its own day)
  function adventDoors() {
    var EV = window.SL_EVENTS, A = EV && EV.advent; if (!A || !EV.logic || !A.event) return [];
    var s = A.state && A.state(), now = EV.time && EV.time.now(); if (!s || !s.doors || now == null) return [];
    return Object.keys(s.doors).map(Number).filter(function (d) { try { return !EV.logic.reserved(A.event, s, d, now); } catch (e) { return false; } }).sort(function (a, b) { return a - b; });
  }
  function dailyTasks() {
    var out = [];
    Object.keys(S.daily).map(Number).sort(function (a, b) { return a - b; }).forEach(function (d) { out = out.concat(dayTasks(d)); });
    return out;
  }
  // (H15) the Christmas games everybody has from the start (tools/christmas/tasks.js), before the Advent doors' ones
  function games() { var G = window.SL_XMAS_TASKS; return G ? G.starters() : []; }
  function allTasks() { return TASKS.concat(games(), dailyTasks()); }
  // new doors -> their tasks arrive (the counts are noted now); the Advent rewards that are Cabin decorations come too
  var ADV = null;
  function syncAdvent(quiet) {
    var EV = window.SL_EVENTS, doors = adventDoors(), fresh = [], ch = false;
    doors.forEach(function (d) { if (!S.daily[d]) { S.daily[d] = { at: Date.now(), b: snap(), v: 2 }; fresh.push(d); ch = true; } });
    var cfg = EV && EV.cfg && EV.cfg.advent;
    if (cfg) cfg.forEach(function (r) { if (r.cabin && ITEMS[r.cabin] && doors.indexOf(r.day) >= 0 && !S.unlocked[r.cabin]) { S.unlocked[r.cabin] = Date.now(); ch = true; } });
    if (ch) { DCACHE = {}; save(); if (C.root) { paint(); renderTree(); } }
    // (H15: no "N new Christmas tasks" pop-up any more - it came up behind the Advent door's own reward. The door's
    // reveal says it, and the Tasks buttons show the count.)
    ADV = doors.length;
  }
  function hookAdvent() {
    var EV = window.SL_EVENTS;
    if (!EV || !EV.on || hookAdvent.done) return !!hookAdvent.done;
    hookAdvent.done = true;
    EV.on("advent", function () { syncAdvent(false); });
    EV.on("sub", function () { plusCheck(); });
    EV.on("live", function () { syncAdvent(true); plusCheck(); });
    // the Advent calendar's door reveal says what the door brought to the Cabin
    EV.hooks = EV.hooks || {};
    EV.hooks.revealExtra = function (d) {
      var r = (EV.cfg && EV.cfg.advent || []).filter(function (x) { return x.day === d; })[0];
      return '<div class="sl-ev-rv-cabin">' + giftIcon() + "<span><b>+2 Christmas games</b> in your Christmas Tasks - each one is a present for your tree" + (r && r.cabin && ITEMS[r.cabin] ? ", and <b>" + esc(ITEMS[r.cabin].name) + "</b> is now in My decorations" : "") + ".</span></div>";
    };
    return true;
  }
  /* ---------------- SnakeList Plus: your own snake on the tree ----------------
     The moment SnakeList Plus is active (EV.isSubscriber() - the events' own subscription check, events/core.js) a Plus
     decoration is there: a little SnakeList snake in the colours of ANY species you pick (search all of them). */
  function plusOn() { var EV = window.SL_EVENTS; try { return !!(EV && EV.isSubscriber && EV.isSubscriber()); } catch (e) { return false; } }
  function have(k) { var it = ITEMS[k]; if (!it) return false; return it.plus ? plusOn() : !!S.unlocked[k]; }
  function plusCheck(quiet) {
    var on = plusOn(), was = plusCheck.on; plusCheck.on = on;
    if (!on) { if (C.root && was && !quiet) { renderTree(); paintDecos(); } return; }
    if (!S.plusGot) {
      S.plusGot = Date.now(); if ((S.orns || []).indexOf("orn-plus") < 0) { S.orns.push("orn-plus"); if (S.orns.length > MAX_ORN) S.orns.shift(); } save();
      XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span>Thank you for getting <b>SnakeList Plus</b>! Your Plus decoration is ready: choose <b>any snake species</b> to hang on your Christmas tree.</span>", "Choose a snake", function () { openCabin(true); setTimeout(plusPicker, 350); }, 12000);
    }
    if (C.root && !quiet) { renderTree(); paintDecos(); }
  }
  function task(id) { return allTasks().filter(function (t) { return t.id === id; })[0]; }
  // the Christmas collection (glowing snake at 5, gold snake topper for all) counts the 8 main tasks' presents
  function opened() { return TASKS.filter(function (t) { return S.opened[t.id]; }).length; }
  function openedAll() { var n = 0; Object.keys(S.opened || {}).forEach(function (k) { if (S.opened[k]) n++; }); return n; }
  function waiting() { return allTasks().filter(function (t) { return S.done[t.id] && !S.opened[t.id]; }); }
  function source(k) { return TASKS.filter(function (t) { return t.gifts.indexOf(k) >= 0; })[0]; }

  function evaluate(quiet) {
    var changed = false, fresh = [];
    if (hookAdvent()) syncAdvent(quiet);
    var q = num("sl-quiz-rounds") + num("sl-quiz-correct");
    if (S.qseen == null) S.qseen = q;
    if (q > S.qseen) { addLogs(Math.min(3, q - S.qseen)); S.qseen = q; changed = true; }
    allTasks().forEach(function (t) { if (!S.done[t.id] && t.now() >= t.goal) { S.done[t.id] = Date.now(); fresh.push(t); changed = true; } });
    if (fresh.length) { addLogs(fresh.length); save(); if (!quiet) congrats(fresh[fresh.length - 1]); paint(); }
    else if (changed) { save(); paint(); }
  }
  function bump(k, n) { S.cnt[k] = cnt(k) + (n || 1); save(); setTimeout(function () { evaluate(); }, 0); }
  function addLogs(n) { S.logs = Math.min(LOG_MAX, (S.logs || 0) + n); }
  XM.cabinTrack = function (kind, v) {
    if (kind === "species" && v && S.species.indexOf(v) < 0) { S.species.push(v); addLogs(1); }
    else if (kind === "compare" && !S.cmp) { S.cmp = 1; addLogs(1); }
    else if (kind === "3d" && !S.v3d) { S.v3d = 1; addLogs(1); }
    else return;
    save(); evaluate();
  };

  /* ---------------- listening to what people do ---------------- */
  function hooks() {
    var sp = D.querySelector(".sp-main[data-id]");
    if (sp) XM.cabinTrack("species", sp.getAttribute("data-id"));
    D.addEventListener("click", function (e) {
      var t = e.target; if (!t.closest) return;
      var c = t.closest("#grid .card[data-id], .cp-row[data-id], [data-sp-id]");
      if (c && (t.closest(".map-btn, .td-card-btn, .card-name, .card-sci") || /See more info/i.test(t.textContent || ""))) XM.cabinTrack("species", c.getAttribute("data-id") || c.getAttribute("data-sp-id"));
      if (t.closest(".sp-realbtn, .sp-anatbtn, .sp3d-open")) XM.cabinTrack("3d");
    }, true);
    var wrapInfo = function () { var f = window.SL_MAP_SPECIES_INFO; if (f && !f.__xm) { var g = function (id) { var r = f.apply(this, arguments); if (r !== false) XM.cabinTrack("species", id); return r; }; g.__xm = 1; window.SL_MAP_SPECIES_INFO = g; } };
    wrapInfo(); setTimeout(wrapInfo, 3000);
    new MutationObserver(function () { if (D.documentElement.classList.contains("sl3d-lock")) XM.cabinTrack("3d"); })
      .observe(D.documentElement, { attributes: true, attributeFilter: ["class"] });
    var cmpWatch = function () {
      var sh = D.querySelector(".cmp-sheet"); if (!sh) return false;
      new MutationObserver(function () { if (sh.classList.contains("open") && sh.querySelectorAll(".cmp-col").length >= 2) XM.cabinTrack("compare"); })
        .observe(sh, { attributes: true, childList: true, subtree: true });
      return true;
    };
    if (!cmpWatch()) setTimeout(cmpWatch, 3000);
    evaluate(true);
    setInterval(function () { if (!D.hidden) evaluate(); }, 2500);
  }

  /* ---------------- "Congrats! You finished the ... task!" ---------------- */
  function congrats(t) {
    // H15 (5 Dec 2026): never a pop-up out of nowhere. A task that finishes while you are somewhere else in SnakeList
    // (a quiz, a species page) waits quietly: the Tasks buttons count it and the Cabin tab shows a present. The message
    // shows only while the Cabin itself is on screen (and not over the Tasks panel, which says it by itself).
    var G = window.SL_XMAS_TASKS;
    if (!C.root || C.root.hidden || D.hidden || (G && G.isOpen && G.isOpen())) return;
    if (XM.unpoint) XM.unpoint();
    var inApp = XM.kind === "xm-app";
    XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span>Congrats! You finished the <b>" + esc(t.name) + "</b> task! Its present is ready to open.</span>", "Open it", function () {
      if (!inApp) { location.href = XM.root + "../?tab=cabin"; return; }
      openCabin(true); setTimeout(function () { seePresent(t.id); }, 450);
    }, 9000);
  }
  function giftIcon() { return '<svg viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="9" width="18" height="12" rx="2" fill="#A92E3E"/><rect x="2" y="7" width="20" height="4" rx="1.5" fill="#C24555"/><rect x="10.6" y="7" width="2.8" height="14" fill="#E4C57A"/><path d="M12 7c-2-4-6-3-5 0zM12 7c2-4 6-3 5 0z" fill="none" stroke="#E4C57A" stroke-width="1.8"/></svg>'; }
  function treeIcon() { return '<svg class="xm-tree-ic" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 2.5l3.6 5.2h-2.1l3.9 5.3h-2.3l4.4 5.8H4.5l4.4-5.8H6.6l3.9-5.3H8.4z" fill="currentColor"/><rect x="10.7" y="18.8" width="2.6" height="3" rx=".6" fill="currentColor"/><circle cx="12" cy="2.4" r="1.3" fill="#D8B76A"/></svg>'; }

  /* ---------------- drawings of every decoration (on the tree and as the pictures in My decorations) ----------------
     4 Dec 2026 (Eduardo: decorations "insanely better"): glass and metal are shaded with smooth gradients - a bright
     window highlight, a soft rim light and the fire's warm reflection, no lines or bands through them; the pine cone has
     real overlapping scales; and every snake decoration (the coiled snake, the candy-cane, gingerbread, glowing and silver
     snakes, the gold snake topper and the Plus species snake) IS the little snake beside the SnakeList name - the page's
     own #mark-snake drawing, given its colours with --sl-snake / --sl-pat-solid. The gradients live in one hidden <svg>
     (ensureDefs), shared by the scene and the pictures in the panels. */
  function hexRgb(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function mix(a, b, t) { var x = hexRgb(a), y = hexRgb(b); return "#" + x.map(function (v, i) { var n = Math.round(v + (y[i] - v) * t); return (n < 16 ? "0" : "") + n.toString(16); }).join(""); }
  function lit(c, t) { return mix(c, "#ffffff", t); }
  function dim(c, t) { return mix(c, "#0b0603", t); }
  var DEFS_DONE = false;
  function ensureDefs() {
    if (DEFS_DONE && D.getElementById("xc-defs")) return;
    var g = "";
    Object.keys(PAL).forEach(function (k) {
      var c = PAL[k][0];
      // glass: lit from the upper left, darkening smoothly to the far side (five stops, so no banding)
      g += '<radialGradient id="xcg-' + k + '" cx=".42" cy=".38" r=".7" fx=".3" fy=".26"><stop offset="0" stop-color="' + lit(c, .62) + '"/><stop offset=".2" stop-color="' + lit(c, .3) + '"/>' +
        '<stop offset=".52" stop-color="' + c + '"/><stop offset=".84" stop-color="' + dim(c, .42) + '"/><stop offset="1" stop-color="' + dim(c, .62) + '"/></radialGradient>';
      // polished metal (bells, the gold snake): a bright band left of centre
      g += '<linearGradient id="xcm-' + k + '" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="' + dim(c, .4) + '"/><stop offset=".28" stop-color="' + lit(c, .35) + '"/>' +
        '<stop offset=".42" stop-color="' + lit(c, .7) + '"/><stop offset=".6" stop-color="' + c + '"/><stop offset="1" stop-color="' + dim(c, .5) + '"/></linearGradient>';
    });
    g += '<radialGradient id="xcg-spec" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xcg-rim" cx=".5" cy=".5" r=".5"><stop offset=".74" stop-color="#fff" stop-opacity="0"/><stop offset=".93" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xcg-frost" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".7" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity=".45"/></radialGradient>' +
      '<radialGradient id="xcg-warm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd59a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd59a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xcg-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff1b8" stop-opacity=".55"/><stop offset=".45" stop-color="#ffe08a" stop-opacity=".18"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xcg-ghalo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d6ffc0" stop-opacity=".6"/><stop offset=".5" stop-color="#9dff9a" stop-opacity=".2"/><stop offset="1" stop-color="#9dff9a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="xcg-cap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e5418"/><stop offset=".35" stop-color="#f6e2a0"/><stop offset=".55" stop-color="#c99f45"/><stop offset="1" stop-color="#5e4512"/></linearGradient>' +
      '<linearGradient id="xcg-sshine" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>' +
      '<linearGradient id="xcg-scale" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a210e"/><stop offset=".45" stop-color="#7b4b24"/><stop offset=".8" stop-color="#b17a43"/><stop offset=".93" stop-color="#d6ad7a"/><stop offset="1" stop-color="#f6efe4"/></linearGradient>' +
      '<linearGradient id="xcg-ice" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfeaff" stop-opacity=".55"/><stop offset=".3" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".55" stop-color="#bfe2fb" stop-opacity=".7"/><stop offset="1" stop-color="#7fb4dc" stop-opacity=".8"/></linearGradient>' +
      '<radialGradient id="xcg-glass" cx=".4" cy=".35" r=".65"><stop offset="0" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".7" stop-color="#cfe6ff" stop-opacity=".16"/><stop offset="1" stop-color="#9cc6ee" stop-opacity=".55"/></radialGradient>' +
      '<radialGradient id="xcg-pearl" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#f6efe6"/><stop offset=".7" stop-color="#ddd2ea"/><stop offset="1" stop-color="#a99fb6"/></radialGradient>' +
      '<linearGradient id="xcg-velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8414f"/><stop offset=".6" stop-color="#a41c2c"/><stop offset="1" stop-color="#6a0f1b"/></linearGradient>' +
      '<linearGradient id="xc-shade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>' +
      '<linearGradient id="xcg-aurora" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ff5dc"/><stop offset=".45" stop-color="#3cc7a8"/><stop offset=".75" stop-color="#8b6ff0"/><stop offset="1" stop-color="#4a2fa0"/></linearGradient>';
    var s = D.getElementById("xc-defs");
    if (!s) { s = D.createElementNS("http://www.w3.org/2000/svg", "svg"); s.id = "xc-defs"; s.setAttribute("aria-hidden", "true"); s.setAttribute("width", "0"); s.setAttribute("height", "0"); s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; (D.body || D.documentElement).appendChild(s); }
    s.innerHTML = "<defs>" + g + "</defs>"; DEFS_DONE = true;
  }
  // the colour a decoration has now (chosen in My decorations, or its own)
  function colOf(k, second) { var it = ITEMS[k] || {}; var c = S.col[k + (second ? ":2" : "")] || (second ? it.col2 : it.col); return PAL[c] ? c : (second ? it.col2 : it.col) || "gold"; }
  // the fine gold wire and the metal cap every hanging decoration has; (0, 0) is where it hangs on the branch
  function cap(y, w) { w = w || 5.6; return '<path d="M0 0V' + (y - 1.4).toFixed(1) + '" stroke="#e2c77e" stroke-width=".7"/><circle cy="' + (y - 1.6).toFixed(1) + '" r="1.5" fill="none" stroke="#caa54f" stroke-width=".8"/>' +
    '<rect x="' + (-w / 2) + '" y="' + y + '" width="' + w + '" height="4" rx="1.1" fill="url(#xcg-cap)"/><path d="M' + (-w / 2 + .6) + " " + (y + 1.4) + "h" + (w - 1.2) + '" stroke="#fff6d6" stroke-width=".5" opacity=".7"/>'; }
  // a glass ball of radius r: smooth colour, a window highlight, a pin-point sparkle, a rim of light, the firelight below
  function ball(c, r, frost, y0) {
    y0 = y0 == null ? 3 : y0; var cy = y0 + 4 + r - 1, f = (r * .1).toFixed(2);
    return cap(y0) + '<circle cy="' + cy.toFixed(1) + '" r="' + r + '" fill="url(#xcg-' + c + ')"/>' + (frost ? '<circle cy="' + cy.toFixed(1) + '" r="' + r + '" fill="url(#xcg-frost)"/>' : "") +
      '<circle cy="' + cy.toFixed(1) + '" r="' + r + '" fill="url(#xcg-rim)"/>' +
      '<ellipse cx="' + (r * .38).toFixed(1) + '" cy="' + (cy + r * .5).toFixed(1) + '" rx="' + (r * .34).toFixed(1) + '" ry="' + (r * .16).toFixed(1) + '" transform="rotate(-32 ' + (r * .38).toFixed(1) + " " + (cy + r * .5).toFixed(1) + ')" fill="url(#xcg-warm)"/>' +
      '<ellipse cx="' + (-r * .34).toFixed(1) + '" cy="' + (cy - r * .38).toFixed(1) + '" rx="' + (r * .38).toFixed(1) + '" ry="' + (r * .24).toFixed(1) + '" transform="rotate(-38 ' + (-r * .34).toFixed(1) + " " + (cy - r * .38).toFixed(1) + ')" fill="url(#xcg-spec)"/>' +
      '<circle cx="' + (-r * .44).toFixed(1) + '" cy="' + (cy - r * .48).toFixed(1) + '" r="' + f + '" fill="#fff"/>';
  }
  /* the little SnakeList snake (the logo's S): body and blotch colours given, a glossy sheen over it. Hangs from its back's
     top curve; about 30 x 29 at scale .2 */
  var MARK_W = 156;
  function snakeG(body, pat, sc, o) {
    o = o || {}; sc = sc || .2;
    var st = "--sl-snake:" + body + ";--sl-pat-solid:" + pat + ";--sl-eye:" + (o.eye || "#10241a");
    return (o.halo ? '<circle cx="2" cy="16" r="' + (24 * sc / .2).toFixed(1) + '" fill="url(#' + o.halo + ')"/>' : "") +
      '<g transform="translate(' + (-41 * sc).toFixed(2) + " " + (1 - 4 * sc).toFixed(2) + ") scale(" + sc + ')"><use href="#mark-snake" style="' + st + '"/>' +
      '<use href="#mark-snake" style="--sl-snake:url(#xcg-sshine);--sl-pat-solid:transparent;--sl-eye:transparent" opacity="' + (o.shine || .9) + '"/></g>';
  }
  // the species' own colours (christmas/xmas-sp.json: 3 hex digits each for back, pattern and belly) for the Plus snake
  function c12(h) { return "#" + h.split("").map(function (x) { return x + x; }).join(""); }
  var SPC = null, spcP = null;
  function spColours(id) { var v = SPC && SPC[id]; return v && v.length >= 6 ? { d: c12(v.slice(0, 3)), c: c12(v.slice(3, 6)) } : null; }
  function loadSpc() { if (!spcP) spcP = fetch(XM.asset("xmas-sp.json")).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) { SPC = d || {}; return SPC; }); return spcP; }
  function plusSnake() {
    var p = S.plusSp, c = p && spColours(p.id);
    return '<g class="xc-plusorn">' + snakeG(c ? c.d : "#5fbf56", c ? c.c : "#173d27", .255, { halo: "xcg-halo" }) + "</g>";
  }
  // ornaments: (0, 0) is where each hangs; the box is [width, height] for spacing them on the tree (never overlapping)
  var ORN = {
    "orn-bell": function () { var c = colOf("orn-bell"); return cap(1, 5) + '<path d="M0 5.5c-5.4 0-7.2 4.2-7.6 9.4-.4 4.2-2.6 5.8-3.3 7.6h21.8c-.7-1.8-2.9-3.4-3.3-7.6-.4-5.2-2.2-9.4-7.6-9.4z" fill="url(#xcm-' + c + ')"/>' +
      '<path d="M-10.9 22.5h21.8" stroke="' + dim(PAL[c][0], .45) + '" stroke-width="1.4" stroke-linecap="round"/><circle cy="24.6" r="2.3" fill="url(#xcm-' + c + ')"/>' +
      '<path d="M-4.2 9.5c-1.2 2.4-1.6 6-2 9.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/><path d="M-5.6 6.2c3-1.6 8.2-1.6 11.2 0" stroke="url(#xcg-velvet)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M0 5.2c-3-3.4-7-1.4-4.6.8zM0 5.2c3-3.4 7-1.4 4.6.8z" fill="url(#xcg-velvet)"/>'; },
    "orn-candy": function () { return snakeG("#F7F2EA", "#C8203A", .235); },
    "orn-snake": function () { var c = colOf("orn-snake"); return snakeG(c === "green" ? "#5fbf56" : lit(PAL[c][0], .12), dim(PAL[c][0], .55), .235); },
    "orn-ginger": function () { return snakeG("#B8743A", "#FFF6E8", .235, { eye: "#3a1d08", shine: .6 }); },
    "orn-glow": function () { return '<g class="xc-glow">' + snakeG("#C9F8B2", "#3fcf6a", .235, { halo: "xcg-ghalo" }) + "</g>"; },
    "orn-silver": function () { return snakeG("url(#xcm-silver)", "#5d6874", .235, { eye: "#1b2430" }); },
    "orn-plus": plusSnake,
    "orn-flake": function () {
      var p = ""; for (var a = 0; a < 360; a += 60) p += '<g transform="translate(0 15) rotate(' + a + ')"><path d="M0 0V-12.5M0-5l-3.4-3.4M0-5l3.4-3.4M0-9l-2.4-2.4M0-9l2.4-2.4" stroke="#f2f8ff" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M0-1V-12" stroke="#9fc3e6" stroke-width=".6" opacity=".8"/></g>';
      return cap(-1, 4) + '<circle cy="15" r="13" fill="url(#xcg-halo)" opacity=".35"/>' + p + '<circle cy="15" r="2.6" fill="url(#xcg-ice)"/><circle cx="-.8" cy="14.2" r=".8" fill="#fff"/>'; },
    "orn-cone": function () {
      // a real hanging pine cone: rows of woody scales, each overlapping the one below, frost on the tips
      var s = '<ellipse cy="18" rx="7.6" ry="12.4" fill="#2a1709"/>', rows = 8, H = 25, top = 6.5;
      for (var r = rows - 1; r >= 0; r--) {
        var t = (r + .5) / rows, y = top + t * H, w = 8.6 * Math.sin(Math.PI * Math.pow(t, .72)) + 1.4, n = r % 2 ? 4 : 5, sh = H / rows * 1.75;
        var xs = []; for (var i = 0; i < n; i++) xs.push(-w + (i + .5) * (2 * w / n));
        xs.sort(function (a, b) { return Math.abs(b) - Math.abs(a); });
        xs.forEach(function (x) {
          var sw = 2 * w / n * 1.18, u = Math.min(1, Math.abs(x) / (w + .01)), yy = y - sh * .5 + u * u * 1.2;
          s += '<path d="M' + (x - sw / 2).toFixed(1) + " " + yy.toFixed(1) + "C" + (x - sw / 2).toFixed(1) + " " + (yy + sh * .7).toFixed(1) + " " + (x - sw * .15).toFixed(1) + " " + (yy + sh).toFixed(1) + " " + x.toFixed(1) + " " + (yy + sh).toFixed(1) +
            "C" + (x + sw * .15).toFixed(1) + " " + (yy + sh).toFixed(1) + " " + (x + sw / 2).toFixed(1) + " " + (yy + sh * .7).toFixed(1) + " " + (x + sw / 2).toFixed(1) + " " + yy.toFixed(1) + 'Z" fill="url(#xcg-scale)" stroke="#2a1709" stroke-width=".35"/>' +
            (u > .2 ? '<path d="M' + (x - sw / 2).toFixed(1) + " " + yy.toFixed(1) + "C" + (x - sw / 2).toFixed(1) + " " + (yy + sh * .7).toFixed(1) + " " + (x - sw * .15).toFixed(1) + " " + (yy + sh).toFixed(1) + " " + x.toFixed(1) + " " + (yy + sh).toFixed(1) +
              "C" + (x + sw * .15).toFixed(1) + " " + (yy + sh).toFixed(1) + " " + (x + sw / 2).toFixed(1) + " " + (yy + sh * .7).toFixed(1) + " " + (x + sw / 2).toFixed(1) + " " + yy.toFixed(1) + 'Z" fill="#0d0603" opacity="' + (u * u * .55).toFixed(2) + '"/>' : "") +
            '<path d="M' + (x - sw * .3).toFixed(1) + " " + (yy + sh * .86).toFixed(1) + "Q" + x.toFixed(1) + " " + (yy + sh * 1.04).toFixed(1) + " " + (x + sw * .3).toFixed(1) + " " + (yy + sh * .86).toFixed(1) + '" stroke="#fffaf2" stroke-width=".9" fill="none" stroke-linecap="round" opacity="' + (.85 - u * .4).toFixed(2) + '"/>';
        });
      }
      return '<path d="M0 0V5" stroke="#5b3a1c" stroke-width="1.6" stroke-linecap="round"/><path d="M0 3.6c-3.2-3-6.6-.8-4.2 1.2zM0 3.6c3.2-3 6.6-.8 4.2 1.2z" fill="url(#xcg-velvet)"/>' + s; },
    "orn-icicle": function () { return cap(1, 4.6) + '<path d="M-4.2 5h8.4l-1.6 9.4-1.2 8L0 33l-1.4-10.6-1.2-8z" fill="url(#xcg-ice)" stroke="#9cc4e6" stroke-width=".5"/><path d="M-1.8 7.4l.8 13.6" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/><path d="M1.6 8l-.6 9" stroke="#e6f4ff" stroke-width=".6" opacity=".7"/>'; },
    "orn-globe": function () { return cap(1, 6) + '<circle cy="15.5" r="10.5" fill="#1d3550" opacity=".5"/><path d="M-8.6 19q8.6-4 17.2 0v.4a10.5 10.5 0 0 1-17.2 0z" fill="#f4f8ff"/><path d="M0 8.4l3.6 8h-7.2z" fill="#2f6e3b"/><path d="M0 11.4l2.6 5h-5.2z" fill="#3c8a4b"/>' +
      '<circle cx="-4.4" cy="11.6" r=".8" fill="#fff"/><circle cx="4.4" cy="9.6" r=".7" fill="#fff"/><circle cx="2.4" cy="13.8" r=".6" fill="#fff"/><circle cx="-2.6" cy="16" r=".5" fill="#fff"/><circle cy="15.5" r="10.5" fill="url(#xcg-glass)"/>' +
      '<ellipse cx="-4" cy="10.6" rx="3.4" ry="2" transform="rotate(-38 -4 10.6)" fill="url(#xcg-spec)"/><path d="M-7.4 26h14.8l-1.8 3.6H-5.6z" fill="url(#xcm-red)"/>'; },
    "orn-hat": function () { return '<path d="M0 0V5" stroke="#e2c77e" stroke-width=".7"/><path d="M-8.5 22C-7.5 13.6-4.2 7.6 1 5.8c4.2-1.4 7.4 2 7.4 7.2v9z" fill="url(#xcg-velvet)"/><path d="M1 5.8c-4.4-.4-7.4 1.4-9.4 4.6" stroke="#8c1826" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-8.6" cy="10.8" r="2.8" fill="#fffaf2"/><circle cx="-9.4" cy="10" r="1" fill="#fff"/><rect x="-10.6" y="20.6" width="21" height="5.4" rx="2.7" fill="#fffaf2"/><path d="M-9 22.4h17.6" stroke="#e3dccd" stroke-width="1" stroke-linecap="round"/>'; },
    "orn-star": function () { var c = colOf("orn-star"); return cap(-1, 4) + '<g transform="translate(0 15)">' + facetStar(11, 4.6, c) + "</g>"; },
    "orn-pearl": function () { var c = colOf("orn-pearl"), f = c === "white" ? "xcg-pearl" : "xcg-" + c; return cap(1, 4.6) + '<path d="M0 5.6C4.4 11 8 16.4 8 21.2a8 8 0 0 1-16 0C-8 16.4-4.4 11 0 5.6z" fill="url(#' + f + ')"/>' +
      '<path d="M0 5.6C4.4 11 8 16.4 8 21.2a8 8 0 0 1-16 0C-8 16.4-4.4 11 0 5.6z" fill="url(#xcg-rim)"/><ellipse cx="-3" cy="16" rx="2.2" ry="3.6" transform="rotate(20 -3 16)" fill="url(#xcg-spec)"/><circle cx="-3.4" cy="14.6" r=".8" fill="#fff"/>'; },
    /* H13: the new SnakeList decorations */
    // a golden snake egg (long and soft-shelled, like a real one), cracked at the top with a tiny gold snake peeking out
    "orn-egg": function () { return cap(1, 4.6) + '<ellipse cy="18.5" rx="8.2" ry="12.6" fill="url(#xcm-gold)"/><ellipse cy="18.5" rx="8.2" ry="12.6" fill="url(#xcg-rim)"/>' +
      '<path d="M-6.4 11.6l2.6 1.8 1.8-2.6 2.4 2.2 2-2.4 2.2 1.6" stroke="#7a5414" stroke-width=".9" fill="none" stroke-linejoin="round"/>' +
      '<path d="M-1 11.2c-.6-3.4 1.6-5.6 4.2-5.2 2.4.4 3 2.6 1.6 3.6" stroke="#f3d27a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="3.6" cy="6.6" r=".75" fill="#3a2404"/>' +
      '<ellipse cx="-3" cy="15" rx="2" ry="4.2" transform="rotate(18 -3 15)" fill="url(#xcg-spec)"/><circle cx="-3.4" cy="13.2" r=".8" fill="#fff"/>'; },
    // a little wildlife (trail) camera in bark camouflage: its glass lens catching the light, the red "recording" light
    "orn-camera": function () { return cap(-1, 5) + '<rect x="-9.5" y="3" width="19" height="23" rx="3.6" fill="#4b5a35"/><path d="M-9 8c4-1 6 2 10 0s6-2 8.5 0M-9 17c3 1 5-2 9 0s6 1 9.5-1" stroke="#2f3a22" stroke-width="2.2" fill="none" opacity=".8"/>' +
      '<path d="M-6 23c3-1 5 1 8 0" stroke="#6b5a34" stroke-width="2" fill="none"/><rect x="-9.5" y="3" width="19" height="23" rx="3.6" fill="url(#xcg-sshine)"/>' +
      '<circle cy="14" r="5.6" fill="#1a1c1e"/><circle cy="14" r="4" fill="url(#xcg-blue)"/><circle cy="14" r="4" fill="url(#xcg-glass)"/><circle cx="-1.4" cy="12.6" r="1.1" fill="#fff"/>' +
      '<circle cx="5.6" cy="6.6" r="1.2" fill="#ff4d4d"/><circle cx="5.6" cy="6.6" r="2.4" fill="#ff4d4d" opacity=".25"/><rect x="-5.4" y="5.4" width="6" height="2.4" rx=".8" fill="#2a3020"/>'; },
    // the SnakeList snake as an emerald: deep green glass with a jewel's sparkle
    "orn-emerald": function () { return snakeG("#2bc47e", "#0a5a34", .235, { eye: "#04170c", shine: 1 }) + '<path d="M9 4l1.1 2.6 2.6 1.1-2.6 1.1L9 11.4 7.9 8.8 5.3 7.7l2.6-1.1z" fill="#fff" opacity=".9"/>'; },
    // a glass bauble in the pattern of a snake's skin: rows of overlapping scales over the colour
    "orn-scales": function () {
      var c = colOf("orn-scales"), r = 10.4, cy = 7 + r, sc = "", id = "xc-scl" + (++PID);
      for (var row = -3; row <= 3; row++) for (var k = -3; k <= 3; k++) { var x = k * 5.2 + (row % 2 ? 2.6 : 0), y = cy + row * 3.6; sc += "M" + (x - 2.6).toFixed(1) + " " + y.toFixed(1) + "q2.6 3.6 5.2 0"; }
      return ball(c, r, false, 3) + '<clipPath id="' + id + '"><circle cy="' + cy + '" r="' + (r - .4) + '"/></clipPath><path clip-path="url(#' + id + ')" d="' + sc + '" fill="none" stroke="' + dim(PAL[c][0], .5) + '" stroke-width=".9" opacity=".55"/>' +
        '<ellipse cx="' + (-r * .34).toFixed(1) + '" cy="' + (cy - r * .38).toFixed(1) + '" rx="' + (r * .38).toFixed(1) + '" ry="' + (r * .24).toFixed(1) + '" transform="rotate(-38 ' + (-r * .34).toFixed(1) + " " + (cy - r * .38).toFixed(1) + ')" fill="url(#xcg-spec)"/>'; },
    "orn-mini": function () { var c = PAL[colOf("orn-mini")][0]; return '<path d="M0 0V6" stroke="#e2c77e" stroke-width=".7"/><rect x="-8" y="10" width="16" height="15" rx="1.6" fill="' + c + '"/><rect x="-9" y="7" width="18" height="5" rx="1.4" fill="' + lit(c, .12) + '"/>' +
      '<rect x="-8" y="10" width="16" height="15" rx="1.6" fill="url(#xcg-sshine)"/><rect x="-1.4" y="7" width="2.8" height="18" fill="url(#xcm-gold)"/><path d="M0 7c-3-4.6-7.4-2.4-4.6.4zM0 7c3-4.6 7.4-2.4 4.6.4z" fill="none" stroke="url(#xcm-gold)" stroke-width="1.6"/>'; }
  };
  // the room each ornament takes on the tree (w x h from where it hangs) - for spacing, so nothing overlaps
  var OBOX = { "orn-bell": [22, 27], "orn-candy": [35, 35], "orn-snake": [35, 35], "orn-ginger": [35, 35], "orn-glow": [42, 43], "orn-silver": [35, 35], "orn-plus": [42, 43], "orn-flake": [27, 29],
    "orn-cone": [19, 32], "orn-icicle": [10, 33], "orn-globe": [22, 30], "orn-hat": [22, 27], "orn-star": [24, 27], "orn-pearl": [17, 30], "orn-mini": [19, 26],
    "orn-egg": [17, 32], "orn-camera": [19, 27], "orn-emerald": [35, 35], "orn-scales": [21, 29] };
  // a faceted star: every point lit on one side and in shade on the other
  function facetStar(R, r, c) {
    var pts = [], s = "", light = c === "aurora" ? "url(#xcg-aurora)" : lit(PAL[c][0], .45), dark = c === "aurora" ? "#4a2fa0" : dim(PAL[c][0], .3), mid = c === "aurora" ? "#3cc7a8" : PAL[c][0];
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    for (var k = 0; k < 10; k += 2) {
      var p = pts[k], qa = pts[(k + 9) % 10], qb = pts[k + 1];
      s += '<path d="M0 0L' + qa[0].toFixed(2) + " " + qa[1].toFixed(2) + "L" + p[0].toFixed(2) + " " + p[1].toFixed(2) + 'Z" fill="' + (k < 5 ? light : mid) + '"/>';
      s += '<path d="M0 0L' + p[0].toFixed(2) + " " + p[1].toFixed(2) + "L" + qb[0].toFixed(2) + " " + qb[1].toFixed(2) + 'Z" fill="' + (k < 3 ? mid : dark) + '"/>';
    }
    return s + '<path d="M' + pts.map(function (q) { return q[0].toFixed(2) + " " + q[1].toFixed(2); }).join("L") + 'Z" fill="none" stroke="' + (c === "aurora" ? "#d9fff4" : lit(PAL[c][0], .6)) + '" stroke-width=".5" stroke-linejoin="round" opacity=".8"/>' +
      '<circle cx="' + (-R * .18).toFixed(1) + '" cy="' + (-R * .28).toFixed(1) + '" r="' + (R * .12).toFixed(1) + '" fill="#fff" opacity=".9"/>';
  }
  // a velvet bow (Cranberry bows): shaded loops, tails and a knot
  function bow(c, dk) { return '<path d="M0 0c-12-9-16 5-3.6 5.2zM0 0c12-9 16 5 3.6 5.2z" fill="url(#xcg-velvet)" stroke="' + dk + '" stroke-width=".6"/><path d="M-1.6 .2c-5-3.4-8.4-.6-6.4 1.6M1.6 .2c5-3.4 8.4-.6 6.4 1.6" stroke="#f3909a" stroke-width=".9" fill="none" opacity=".6"/>' +
    '<path d="M-2 3l-5 10.4 2.4-.6 1.2 2.2L0 4.4zM2 3l5 10.4-2.4-.6-1.2 2.2L0 4.4z" fill="url(#xcg-velvet)"/><circle cx="0" cy="1.6" r="2.7" fill="' + dk + '"/><circle cx="-.6" cy="1" r=".9" fill="#f3909a" opacity=".6"/>'; }
  // a classic Christmas stocking (like the logo's): a velvet boot - straight leg, rounded heel bulging out at the back,
  // a round toe - under a thick, fluffy white fur cuff, hung from a little loop. Every kind is red (Eduardo, 1 Dec 2026:
  // "the stockings are red") - the knit ones a deeper cranberry with gold bands, the snowflake ones a bright red.
  function stockingG(kind) {
    var c = kind === "stock-knit" ? "#A3202F" : kind === "stock-flake" ? "#C2303F" : "#B8293B", dk = "#5C0A16";
    var deco = kind === "stock-knit" ? '<path d="M-10 26h24M-10 34h24" stroke="#E4C57A" stroke-width="2" stroke-dasharray="3 3"/>' :
      kind === "stock-flake" ? '<g stroke="#FFF8ED" stroke-width="1.6" stroke-linecap="round"><path d="M2 24v14M-5 31h14M-3 26l10 10M7 26l-10 10"/></g>' : "";
    var body = "M-10 8H14V40C14 45 17 47 23 48C31 49 36 55 34 61C32 67 27 69 21 69H-1C-11 69-17 63-16 55C-15 49-10 46-10 40Z";
    var fur = ""; [[-13, 0], [-8, -1.6], [-2, -2], [4, -2], [10, -1.6], [15, 0], [-13, 11], [-7, 12.4], [-1, 12.8], [5, 12.8], [11, 12.4], [16, 11], [-15, 5.5], [18, 5.5]].forEach(function (q) { fur += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.4"/>'; });
    return '<path d="M14 2C16-6 24-5 22 2" fill="none" stroke="' + dk + '" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="' + body + '" fill="' + c + '" stroke="' + dk + '" stroke-width="1.6" stroke-linejoin="round"/>' + deco +
      '<path d="M-5 16V40M-11 58C-9 64-4 66 2 66" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".22"/>' +
      '<path d="M9 18V40C9 46 13 50 22 51" stroke="' + dk + '" stroke-width="2.4" fill="none" opacity=".35"/>' +
      '<g fill="#FFF8ED"><rect x="-15" y="-1" width="33" height="14" rx="6"/>' + fur + '</g>' +
      '<path d="M-13 9.5Q2 12.5 17 9.5" stroke="#d9cdb8" stroke-width="1.4" fill="none" stroke-linecap="round"/>';
  }
  var WRAP = { "wrap-classic": ["#A92E3E", "#E4C57A"], "wrap-gold": ["#F3E2B6", "#A92E3E"], "wrap-tartan": ["#216B45", "#E4C57A"] };
  var PID = 0;
  function present(x, y, w, h, wrap, col) {
    var c = col || WRAP[wrap] || WRAP["wrap-classic"], pat = "";
    if (wrap === "wrap-gold") for (var i = -h; i < w; i += 9) pat += '<path d="M' + (x - w / 2 + i) + " " + (y + h / 2) + "l" + h + " " + (-h) + '" stroke="#D8B76A" stroke-width="3.4"/>';
    else if (wrap === "wrap-tartan") pat = '<path d="M' + (x - w / 2) + " " + (y - h / 6) + "h" + w + "M" + (x - w / 2) + " " + (y + h / 4) + "h" + w + "M" + (x - w / 4) + " " + (y - h / 2) + "v" + h + "M" + (x + w / 4) + " " + (y - h / 2) + "v" + h + '" stroke="#123D2A" stroke-width="3" opacity=".7"/><path d="M' + (x - w / 2) + " " + y + "h" + w + '" stroke="#A92E3E" stroke-width="1.2"/>';
    else for (var j = 0; j < 5; j++) pat += '<circle cx="' + (x - w / 2 + 6 + (j * 13) % (w - 8)) + '" cy="' + (y - h / 2 + 7 + (j * 9) % (h - 8)) + '" r="1.6" fill="#E4C57A" opacity=".8"/>';
    var id = "xcp" + (++PID);
    return '<clipPath id="' + id + '"><rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="3"/></clipPath>' +
      '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="3" fill="' + c[0] + '"/><g clip-path="url(#' + id + ')">' + pat + "</g>" +
      '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="3" fill="url(#xc-shade)"/>' +
      '<rect x="' + (x - w / 2 - 3) + '" y="' + (y - h / 2 - 8) + '" width="' + (w + 6) + '" height="10" rx="2" fill="' + c[0] + '" stroke="rgba(0,0,0,.25)"/>' +
      '<rect x="' + (x - 3) + '" y="' + (y - h / 2 - 8) + '" width="6" height="' + (h + 8) + '" fill="' + c[1] + '"/>' +
      '<path d="M' + x + " " + (y - h / 2 - 8) + "c-10-12-20-2-6 2zM" + x + " " + (y - h / 2 - 8) + 'c10-12 20-2 6 2z" fill="none" stroke="' + c[1] + '" stroke-width="3"/>';
  }
  var LIGHTC = { "lights-warm": ["#ffe9a8", "#fff1c4", "#ffd98a"], "lights-multi": ["#ff5d5d", "#ffd34d", "#5dd0ff", "#7dff8a", "#ff8cf0"], "lights-gold": ["#ffd46b", "#f5c04a", "#ffe7a1"], "lights-ice": ["#bfe8ff", "#e6f7ff", "#8fd0f2"] };
  function baubleCols(k) { return [colOf(k), colOf(k, true)]; }
  function topperG(k) {
    if (k === "top-finial") return '<g class="xc-finial"><circle cy="-14" r="26" fill="url(#xcg-halo)" opacity=".7"/><path d="M0 -46C3 -34 6 -26 6 -18C6 -12 3 -9 0 -8C-3 -9 -6 -12 -6 -18C-6 -26 -3 -34 0 -46Z" fill="url(#xcm-gold)" stroke="#8a6414" stroke-width=".7"/>' +
      '<ellipse cy="-4" rx="8.5" ry="8" fill="url(#xcg-gold)"/><ellipse cx="-2.6" cy="-7" rx="2.4" ry="1.8" fill="#fff" opacity=".8"/><rect x="-3.4" y="2" width="6.8" height="8" rx="1.4" fill="url(#xcm-gold)"/><path d="M-2 -40L-1 -22" stroke="#fff8d8" stroke-width="1" opacity=".7"/></g>';
    if (k === "top-starlet") return '<g class="xc-star"><circle cy="-2" r="30" fill="url(#xcg-halo)" opacity=".85"/>' + facetStar(22, 9.5, "gold") + "</g>";
    if (k === "top-star") return '<g class="xc-star"><circle cy="-2" r="38" fill="url(#xcg-halo)"/>' + facetStar(27, 11, "gold") + "</g>";
    if (k === "top-aurora") return '<g class="xc-star"><circle cy="-2" r="40" fill="url(#xcg-ghalo)"/>' + facetStar(27, 11, "aurora") + "</g>";
    // the gold snake: the SnakeList S in polished gold, sitting on the tree's tip
    if (k === "top-snake") return '<g class="xc-gsnake"><circle cy="-10" r="44" fill="url(#xcg-halo)"/><g transform="translate(-2 -44)">' + snakeG("url(#xcm-gold)", "#8a6414", .44, { eye: "#2a1a04" }) + "</g></g>";
    return "";
  }
  /* a picture of one decoration, for My decorations and the presents (40 x 40) */
  function thumb(k) {
    ensureDefs();
    var it = ITEMS[k], g = "";
    if (!it) return "";
    if (/-none$/.test(k)) g = '<circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3" opacity=".55"/><path d="M12 28L28 12" stroke="currentColor" stroke-width="2" opacity=".55"/>';
    else if (it.cat === "ornament") { var b = OBOX[k] || [30, 30], sc = Math.min(1.15, 32 / Math.max(b[0], b[1])); g = '<g transform="translate(20 ' + (20 - b[1] * sc / 2).toFixed(1) + ") scale(" + sc.toFixed(2) + ')">' + ORN[k]() + "</g>"; }
    else if (it.cat === "baubles") { var bc = baubleCols(k); g = '<g transform="translate(13 7)">' + ball(bc[0], 8.6, k === "baubles-frost") + '</g><g transform="translate(28 13)">' + ball(bc[1], 7.4, k === "baubles-frost") + "</g>"; }
    else if (it.cat === "colour") g = '<g transform="translate(20 4)">' + ball(it.c, 12.5) + "</g>";
    else if (it.cat === "lights") { var lc = LIGHTC[k]; g = '<path d="M3 12q9 12 17 4t17 4" stroke="#2a3a2a" stroke-width="1.3" fill="none"/>' + [[8, 17], [15, 19.5], [23, 15.5], [31, 17.8]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + (p[1] + 4) + '" r="6" fill="' + lc[i % lc.length] + '" opacity=".35"/><ellipse cx="' + p[0] + '" cy="' + (p[1] + 4) + '" rx="2.6" ry="3.6" fill="' + lc[i % lc.length] + '"/>'; }).join(""); }
    else if (it.cat === "ribbon") g = k === "ribbon-red" ? '<g transform="translate(20 15) scale(1.2)">' + bow("#A92E3E", "#7c1d2b") + "</g>" : '<path d="M3 14q9 14 17 6t17 2M3 26q9 10 17 4t17 2" stroke="url(#xcm-gold)" stroke-width="4" fill="none" stroke-linecap="round"/>';
    else if (it.cat === "topper") g = '<g transform="translate(20 ' + (k === "top-snake" ? 27 : 21) + ") scale(" + (k === "top-snake" ? .5 : .55) + ')">' + topperG(k) + "</g>";
    else if (it.cat === "stocking") g = '<g transform="translate(14 4) scale(.48)">' + stockingG(k) + "</g>";
    else if (it.cat === "wrap") g = present(20, 24, 26, 20, k);
    return '<svg class="xc-th" viewBox="0 0 40 40" aria-hidden="true">' + g + "</svg>";
  }
  XM.cabinThumb = thumb;

  /* ================= the room (v6.72, 6 Dec 2026: "simplify everything and redesign it properly") =================
     ONE fixed, cosy view of the cabin - no camera, no zoom, no full screen, no entrance film, no panels beside it.
     The room is one picture rendered offline in 3D (tools/cabin3d: log walls, a window with snow outside, the tree, a
     river-stone fireplace with its mantel, stockings and the Advent calendar board, an armchair, a rug); on top of it,
     only the living parts: the flames, the snow at the window, the tree's lights and your decorations, and the 24
     Advent presents under the tree - each its own little picture, wrapped or opened, with its own soft shadow.
     What you can touch, and nothing else: today's present (THE main thing), the other presents, the tree (decorate it),
     the fireplace (warm it up) and the Advent calendar board. Hover / focus shows a soft glow the shape of the thing
     itself (never a shape drawn over it) and a small label; on a touch screen a tap just does it.
     Positions are in the picture's own units, 1600 x 1000 (XM_ART.cabin, from tools/christmas/cabin-layout.json). */
  var C = { root: null };
  var LAY = ART, UW = 1600, UH = 1000;
  function pc(x, w) { return (x / (w || UW) * 100).toFixed(4) + "%"; }
  function box(r) { return "left:" + pc(r[0]) + ";top:" + pc(r[1], UH) + ";width:" + pc(r[2]) + ";height:" + pc(r[3], UH); }
  // a part of one of the packed pictures, as a CSS background
  function atlasBg(file, A, a) {
    var aw = a[2], ah = a[3];
    return "background-image:url(" + XM.asset(file) + ");background-size:" + (A[0] / aw * 100).toFixed(3) + "% " + (A[1] / ah * 100).toFixed(3) + "%;background-position:" +
      (A[0] === aw ? 0 : a[0] / (A[0] - aw) * 100).toFixed(3) + "% " + (A[1] === ah ? 0 : a[1] / (A[1] - ah) * 100).toFixed(3) + "%";
  }
  // the tip of a pine branch drawn over an ornament's hook, so every ornament hangs from a branch (never in the air)
  var TWIGS = {};
  function twig(y) {
    if (TWIGS[y]) return TWIGS[y];
    var n = { "#173f26": "", "#24563a": "", "#336f49": "" }, cs = Object.keys(n), r = 3;
    for (var x = -11; x <= 11; x += 1.6) {
      var yy = y + 1 - x * .09 + (x * x) * .006;
      for (var k = -1; k <= 1; k += 2) { r = (r * 9301 + 49297) % 233280; var q = r / 233280;
        n[cs[Math.floor(q * 3)]] += "M" + x.toFixed(1) + " " + yy.toFixed(1) + "l" + (2.6 + q * 1.6).toFixed(1) + " " + (k * (2.4 + q * 2)).toFixed(1); }
    }
    return (TWIGS[y] = '<g class="xc-twig" aria-hidden="true"><path d="M-12 ' + (y + 2) + "Q0 " + (y - 1) + " 12 " + (y - 1) + '" stroke="#3a2a18" stroke-width="1.4" fill="none"/>' +
      cs.map(function (c) { return '<path d="' + n[c] + '" stroke="' + c + '" stroke-width="1.5" stroke-linecap="round" fill="none"/>'; }).join("") + "</g>");
  }
  function isDay(d) { var h = (d || new Date()).getHours(); return h >= 7 && h < 17; }
  var HOT = {
    tree:   { label: "Decorate the tree" },
    fire:   { label: "Warm up the fire" },
    advent: { label: "Open the Advent calendar" },
    stockings: { label: "Look at the stockings" }
  };
  function poly(pts) { return (pts || []).map(function (p) { return p[0] + "," + p[1]; }).join(" "); }
  // the fire: chunky cartoon flames (v6.76) - each tongue three bold bands of colour (red-orange, orange, yellow) with a
  // thin dark-red ink line round it, like the rest of the room; each sways slowly from its own base
  function flamePath(bx, y1, hw, h, ln) {
    var tx = bx + ln, ty = y1 - h, f = function (v) { return v.toFixed(1); };
    return "M" + f(bx - hw) + " " + f(y1) +
      "C" + f(bx - hw * 1.3) + " " + f(y1 - h * .36) + " " + f(bx - hw * .55 + ln * .3) + " " + f(y1 - h * .56) + " " + f(bx - hw * .4 + ln * .45) + " " + f(y1 - h * .64) +
      "C" + f(bx - hw * .15 + ln * .65) + " " + f(y1 - h * .78) + " " + f(tx - hw * .2) + " " + f(ty + h * .16) + " " + f(tx) + " " + f(ty) +
      "C" + f(tx + hw * .3) + " " + f(ty + h * .3) + " " + f(bx + hw * .8 + ln * .3) + " " + f(y1 - h * .52) + " " + f(bx + hw * .5 + ln * .2) + " " + f(y1 - h * .4) +
      "C" + f(bx + hw * 1.35) + " " + f(y1 - h * .3) + " " + f(bx + hw * 1.25) + " " + f(y1 - h * .06) + " " + f(bx + hw) + " " + f(y1) +
      "Q" + f(bx) + " " + f(y1 + hw * .4) + " " + f(bx - hw) + " " + f(y1) + "Z";
  }
  function flames() {
    var f = LAY.fire || [1015, 630, 1185, 773], x0 = f[0], x1 = f[2], fw = x1 - x0, cx = (x0 + x1) / 2, y1 = f[3] - 22;
    // [x offset (share of the opening's width), half width, height, lean]; drawn back to front
    var T = [[-.3, 15, 44, -5], [.29, 15, 48, 6], [-.15, 20, 70, -4], [.15, 19, 66, 5], [.01, 24, 84, 2]];
    var tongues = T.map(function (t, i) {
      var bx = cx + t[0] * fw, hw = t[1], h = t[2], ln = t[3];
      return '<g class="xc-fl xc-f' + (i % 5 + 1) + '">' +
        '<path d="' + flamePath(bx, y1, hw, h, ln) + '" fill="#ff5a24" stroke="#9e1f12" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="' + flamePath(bx, y1, hw * .7, h * .74, ln * .7) + '" fill="#ff9d1e"/>' +
        '<path d="' + flamePath(bx, y1, hw * .42, h * .46, ln * .4) + '" fill="#ffd84a"/>' +
        '<ellipse cx="' + bx.toFixed(1) + '" cy="' + (y1 - h * .1).toFixed(1) + '" rx="' + (hw * .26).toFixed(1) + '" ry="' + (h * .12).toFixed(1) + '" fill="#fff6c8"/></g>';
    }).join("");
    return '<g class="xc-fire" aria-hidden="true"><ellipse class="xc-fglow" cx="' + cx + '" cy="' + (y1 - 30) + '" rx="' + (fw * .66).toFixed(1) + '" ry="70" fill="url(#xc-fglowg)"/>' +
      tongues + '<ellipse cx="' + cx + '" cy="' + (y1 + 4) + '" rx="' + (fw * .38).toFixed(1) + '" ry="7" fill="url(#xc-embg)"/><g class="xc-sparks"></g></g>';
  }
  var VIEWS3 = [["main", "Room"], ["tree", "Tree"], ["fire", "Fireplace"], ["presents", "Presents"]];
  function scene() {
    var W = LAY.win || [189, 283, 427, 548], snow = "", i;
    for (i = 0; i < 34; i++) snow += '<i style="left:' + ((i * 37.3) % 100).toFixed(1) + "%;--d:" + (6 + (i * 7) % 6) + "s;--o:-" + ((i * 1.37) % 9).toFixed(2) + "s;--dx:" + (((i * 13) % 9) - 4) * 2 + "px;--s:" + (2 + (i % 3)) + 'px"></i>';
    var ex = LAY.extras || {}, EA = LAY.extra_atlas || [1, 1];
    var extra = function (k, cls) { var e = ex[k]; return e ? '<div class="xc-x ' + cls + '" style="' + box(e.r) + ";" + atlasBg("xmas-cabin-extra.webp", EA, e.a) + '" aria-hidden="true"></div>' : ""; };
    var GA = LAY.glow_atlas || [1, 1], gl = LAY.glows || {};
    var glows = Object.keys(gl).map(function (k) { return '<div class="xc-glow xc-glow-' + k + '" style="' + box(gl[k].r) + ";" + atlasBg("xmas-cabin-glow.webp", GA, gl[k].a) + '" aria-hidden="true"></div>'; }).join("");
    var m = LAY.mantel || [922, 514, 1294, 514];
    var svgDefs = '<defs>' +
      '<radialGradient id="xc-fglowg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb040" stop-opacity=".42"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xc-embg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf6a"/><stop offset=".6" stop-color="#ff6a14" stop-opacity=".7"/><stop offset="1" stop-color="#ff6a14" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xc-bulb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".25" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>';
    return '<div class="xc-scene">' +
      '<div class="xc-gl" aria-hidden="true"></div><p class="xc-load" aria-hidden="true"><i></i><span>Lighting the fire…</span></p>' +
      '<img class="xc-pic" data-src="' + XM.asset("xmas-cabin.webp") + '" alt="" width="1600" height="1000" decoding="async" draggable="false">' +
      extra("day", "xc-x-day") + '<div class="xc-wsnow" style="' + box([W[0], W[1], W[2] - W[0], W[3] - W[1]]) + '" aria-hidden="true">' + snow + "</div>" +
      extra("stock-knit", "xc-x-stock xc-x-stock-knit") + extra("stock-flake", "xc-x-stock xc-x-stock-flake") +
      glows +
      '<svg class="xc-svg" viewBox="0 0 1600 1000" aria-hidden="true" focusable="false">' + svgDefs + flames() +
      '<g class="xc-garl"></g><g class="xc-tlights"></g><g class="xc-items"></g><g class="xc-topper"></g></svg>' +
      '<div class="xc-mantel" style="' + box([m[0] + 40, m[1] - 64, m[2] - m[0] - 80, 64]) + '"></div>' +
      '<div class="xc-prs" role="group" aria-label="Your Advent presents under the tree"></div>' +
      '<svg class="xc-hots" viewBox="0 0 1600 1000" role="presentation">' + Object.keys(HOT).map(function (k) {
        return '<polygon class="xc-hot" data-hot="' + k + '" points="' + poly((LAY.hits || {})[k]) + '" role="button" tabindex="0" aria-label="' + HOT[k].label + '"/>';
      }).join("") + "</svg>" +
      '<p class="xc-prompt" aria-hidden="true"></p>' +
      '<div class="xc-hunt xt-hunt"></div>' +
      // (8 Dec 2026, the 3D Cabin) a few good places to look from, the present-opening card, the first hint, Skip
      // (P18 cabinux) the dock: the contextual action of the place you are at (gold), over the viewpoints (frosted cream
      // pills with icons); the camera's own controls at the top right; the present card with Shake and Unwrap; the
      // "Today" gift tag that hangs from today's present
      '<div class="xc-dock">' +
        '<button type="button" class="xc-vw xc-ctx" hidden></button>' +
        '<div class="xc-views" role="group" aria-label="Look at">' + VIEWS3.map(function (v) { return '<button type="button" class="xc-vw" data-view="' + v[0] + '" aria-pressed="' + (v[0] === "main") + '">' + (VW_IC[v[0]] || "") + "<span>" + v[1] + "</span></button>"; }).join("") + "</div>" +
      "</div>" +
      '<div class="xc-camc" role="group" aria-label="Camera">' +
        '<button type="button" class="xc-cb xc-zin" aria-label="Zoom in">' + ZIN_IC + "</button>" +
        '<button type="button" class="xc-cb xc-zout" aria-label="Zoom out">' + ZOUT_IC + "</button>" +
        '<button type="button" class="xc-cb xc-reset" aria-label="Back to the view" hidden>' + RESET_IC + "<span>Reset view</span></button>" +
      "</div>" +
      '<div class="xc-tugbar" role="status" aria-live="polite" hidden><span class="xc-tugt"><b></b><span class="xc-pips" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
        '<span class="xc-tugbtns"><button type="button" class="xc-tb xc-tshake">' + SHAKE_IC + "<span>Shake</span></button>" +
        '<button type="button" class="xc-tb xc-tunwrap">' + GIFT_IC + "<span>Unwrap</span></button></span>" +
        '<button type="button" class="xc-tugx" aria-label="Stop opening, back to the room">' + X_IC + "</button></div>" +
      '<button type="button" class="xc-gtag" hidden><span class="xc-gtag-c"><b></b><small></small></span></button>' +
      // (P18 cabinux) a snake's info card (tap one of the three snakes in the room)
      '<div class="xc-snk" role="dialog" aria-labelledby="xc-snk-n" hidden><button type="button" class="xc-snk-x" aria-label="Close the snake\'s card">' + X_IC + '</button>' +
        '<span class="xc-snk-k">Living in the cabin</span><b class="xc-snk-n" id="xc-snk-n"></b><i class="xc-snk-s"></i><p class="xc-snk-f"></p>' +
        '<span class="xc-snk-a"><a class="xc-snk-pg" href="#">Species page</a><button type="button" class="xc-snk-3d" hidden>' + CUBE_IC + '<span>View in 3D</span></button></span></div>' +
      '<p class="xc-hint3d" aria-hidden="true" hidden><span class="xc-hint-m">Drag to look around · Scroll to zoom · Click a present, the tree or the fire</span><span class="xc-hint-t">Drag to look around · Pinch to zoom · Tap a present</span></p>' +
      '<button type="button" class="xc-skip" hidden>Skip</button>' +
      // (v6.98) the simple 2D Cabin on a device too slow for 3D: it says so, and 3D can still be tried
      '<p class="xc-lite" hidden><span>Simple Cabin - this device is slow for the 3D room</span><button type="button" class="xc-lite-go">Try 3D</button></p>' +
      "</div>";
  }

  /* ---------------- decorations on the tree ----------------
     Spread out so they never overlap (Eduardo, 4 Dec 2026): each one takes the free spot on the tree's branches
     (from the 3D tree itself: points at the outer ends of its branches, facing you) farthest from the ones already
     hung, whose box stays inside the tree's outline. The decorations' drawings are made for a tree about 430 units tall;
     this one is drawn bigger, so each is scaled by SC. */
  var T = LAY.tree || { x: 613, top: 153, base: 723, halfBase: 276, tip: [611, 148] }, SC = (T.base - T.top) / 432 * 1.04;
  function halfW(y) { return Math.max(4, (y - T.top) / (T.base - T.top) * T.halfBase); }
  function ballR(y) { return +((7.6 + Math.max(0, Math.min(1, (y - T.top - 50) / (T.base - T.top))) * 3.2) * SC).toFixed(1); }
  function itemBox(it, x, y) {
    var w = it.w * SC, h = it.h * SC;
    if (it.kind === "ball") { var r = ballR(y); w = 2 * r; h = 7 * SC + 2 * r; }
    w = Math.max(w, 20 * SC);
    return { x0: x - w / 2, x1: x + w / 2, y0: y - 4 * SC, y1: y + h };
  }
  function layout(items) {
    var sp = LAY.spots || [], used = {}, placed = [];
    items.forEach(function (it) {
      var best = -1, bestS = -1, bestB = null;
      sp.forEach(function (p, i) {
        if (used[i] || p[1] < T.top + 60) return;
        var b = itemBox(it, p[0], p[1]);
        if (b.y1 > T.base - 30) return;
        var hw = halfW((b.y0 + b.y1) / 2) * .9;
        if (b.x0 < T.x - hw || b.x1 > T.x + hw) return;
        for (var j = 0; j < placed.length; j++) { var o = placed[j].b; if (b.x0 < o.x1 + 4 && b.x1 > o.x0 - 4 && b.y0 < o.y1 + 4 && b.y1 > o.y0 - 4) return; }
        var sc = 1e9; placed.forEach(function (o) { var dx = o.x - p[0], dy = o.y - p[1]; sc = Math.min(sc, dx * dx + dy * dy); });
        if (!placed.length) sc = -p[1] - Math.abs(p[0] - T.x);
        if (sc > bestS || best < 0) { best = i; bestS = sc; bestB = b; }
      });
      if (best >= 0) { used[best] = 1; placed.push({ it: it, x: sp[best][0], y: sp[best][1], b: bestB }); }
    });
    return placed;
  }
  function treeItems() {
    var d = S.deco, out = [], orns = (S.orns || []).filter(function (k) { return ORN[k] && have(k); });
    var nO = orns.length ? Math.min(14, Math.max(orns.length * 2, 6)) : 0, nB = d.baubles && d.baubles !== "baubles-none" ? 14 : 0, nR = d.ribbon === "ribbon-red" ? 7 : 0;
    var bc = nB ? baubleCols(d.baubles) : null, o = 0, b = 0, r = 0;
    while (o < nO || b < nB || r < nR) {
      if (o < nO) { var k = orns[o % orns.length], bx = OBOX[k] || [28, 30]; out.push({ kind: "orn", k: k, w: bx[0], h: bx[1] }); o++; }
      if (b < nB) { out.push({ kind: "ball", c: bc[b % 2], frost: d.baubles === "baubles-frost" }); b++; }
      if (b < nB) { out.push({ kind: "ball", c: bc[b % 2], frost: d.baubles === "baubles-frost" }); b++; }
      if (r < nR) { out.push({ kind: "bow", w: 26, h: 16 }); r++; }
    }
    return out;
  }
  // one fairy light, cartoon style (v6.76): a little dark cap and a round glowing bulb with an ink line and a shine
  function bulb(x, y, r, c) {
    return '<rect x="' + (x - r * .32).toFixed(1) + '" y="' + (y - r * .62).toFixed(1) + '" width="' + (r * .64).toFixed(1) + '" height="' + (r * .5).toFixed(1) + '" rx="' + (r * .14).toFixed(1) + '" fill="#2f4a2a"/>' +
      '<ellipse cx="' + x + '" cy="' + (y + r * .22).toFixed(1) + '" rx="' + (r * .58).toFixed(1) + '" ry="' + (r * .78).toFixed(1) + '" fill="' + c + '" stroke="rgba(50,22,8,.6)" stroke-width="1.1"/>' +
      '<ellipse cx="' + (x - r * .2).toFixed(1) + '" cy="' + (y + r * .02).toFixed(1) + '" rx="' + (r * .16).toFixed(1) + '" ry="' + (r * .28).toFixed(1) + '" fill="#fff" opacity=".9"/>';
  }
  function renderTree() {
    if (!C.root) return;
    ensureDefs();
    var d = S.deco, q = function (s) { return C.root.querySelector(s); };
    var lc = LIGHTC[d.lights] || LIGHTC["lights-warm"];
    q(".xc-garl").innerHTML = d.ribbon === "ribbon-gold" ? (LAY.garland || []).map(function (g) { return '<path d="' + g + '" fill="none" stroke="#7d5c1c" stroke-width="' + (6 * SC).toFixed(1) + '" stroke-linecap="round"/><path d="' + g + '" fill="none" stroke="url(#xcm-gold)" stroke-width="' + (4.4 * SC).toFixed(1) + '" stroke-linecap="round"/><path d="' + g + '" fill="none" stroke="#fff3c4" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1 7" opacity=".8"/>'; }).join("") : "";
    var placed = layout(treeItems()); placed.sort(function (a, b) { return a.y - b.y; });
    C.lastLayout = placed;
    // the fairy lights: on the branch ends that hold no decoration (about one in two), a soft glow each
    var tw = d.lights === "lights-gold" || d.lights === "lights-ice", n = 0;
    q(".xc-tlights").innerHTML = (LAY.spots || []).map(function (p, i) {
      if (i % 2 || p[1] < T.top + 22 || p[1] > T.base - 8) return "";
      if (placed.some(function (o) { return Math.abs(o.x - p[0]) < 14 * SC && p[1] > o.y - 12 && p[1] < o.y + 26 * SC; })) return "";
      var c = lc[n++ % lc.length], r = (6 + (p[1] - T.top) / (T.base - T.top) * 3).toFixed(1);
      return '<g class="xc-tl' + (tw && n % 3 === 0 ? " xc-tw" : "") + '" style="--dl:-' + ((i * .37) % 4).toFixed(2) + 's"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (r * 2.6).toFixed(1) + '" fill="url(#xc-bulb)" opacity=".38" style="color:' + c + '"/>' + bulb(p[0], p[1], +r, c) + "</g>";
    }).join("");
    q(".xc-items").innerHTML = placed.map(function (p) {
      var it = p.it, g = it.kind === "ball" ? ball(it.c, ballR(p.y) / SC, it.frost, 1) : it.kind === "bow" ? '<g transform="translate(0 6)">' + bow("#A92E3E", "#7c1d2b") + "</g>" : ORN[it.k]();
      return '<g class="xc-it xc-it-' + it.kind + '" data-k="' + (it.k || it.kind) + '" transform="translate(' + p.x + " " + p.y + ") scale(" + SC.toFixed(3) + ')">' + twig(-1) + g + "</g>";
    }).join("");
    var tp = T.tip || [T.x, T.top];
    var tk = d.topper && have(d.topper) ? d.topper : "top-starlet";   // (a topper that is not yours (yet) - the gold tree star stands in)
    q(".xc-topper").innerHTML = tk !== "top-none" ? '<g transform="translate(' + tp[0] + " " + (tp[1] + 4) + ") scale(" + (SC * 1.05).toFixed(3) + ')">' + topperG(tk) + "</g>" : "";
    // the stockings on the mantel: the kind you chose (the room picture has the classic red ones)
    [].forEach.call(C.root.querySelectorAll(".xc-x-stock"), function (el) { el.hidden = !el.classList.contains("xc-x-" + (d.stocking || "stock-plain")); });
    if (G3) G3.setDeco(deco3d());
  }

  /* ---------------- the 24 Advent presents under the tree ----------------
     Opening the day's present is THE thing to do here (Eduardo, 6 Dec 2026). Each present is one Advent door (the very
     same claim as the calendar's door - events/advent.js, server time, one per day). Today's present is the big one out
     in front, with a soft warm light under it and a small "Today" tag; the others sit around the tree in day order:
       wrapped, bright   - today's (or a reserved day whose reward has come): open it
       opened (lid off)  - already opened: tap to see its reward again
       wrapped, dimmer   - a day still to come (or a missed day: tap to see how to recover it in the calendar)
     No label on the others (their day is said on hover / focus and to screen readers). */
  function adv() { var EV = window.SL_EVENTS, A = EV && EV.advent; return A && A.state && EV.logic && A.event ? { EV: EV, A: A, L: EV.logic, E: A.event } : null; }
  function giftStates() {
    var a = adv(), out = [], n = 24;
    if (!a) return null;
    var now = a.EV.time && a.EV.time.now(), s = a.A.state() || { doors: {} }, t = now == null ? 0 : a.L.today(a.E, now);
    n = a.E.advent.days || 24;
    var hero = Math.max(1, Math.min(n, t || 1));
    for (var d = 1; d <= n; d++) {
      var st = now == null ? "locked" : a.L.status(a.E, s, d, now), res = st === "claimed" && a.L.reserved(a.E, s, d, now);
      var ready = st === "claimed" && !res && a.L.wasReserved(a.E, s, d) && (a.A.unwrapped ? a.A.unwrapped().indexOf(d) < 0 : false);
      out.push({ d: d, st: ready ? "open" : res ? "reserved" : st, hero: d === hero });
    }
    return { list: out, today: t, trusted: now != null, now: now, n: n };
  }
  var DAYN = ["", "1st", "2nd", "3rd"];
  function nth(d) { return d + (d % 10 < 4 && Math.floor(d / 10) !== 1 && DAYN[d % 10] ? DAYN[d % 10].slice(1) : "th"); }
  function giftLabel(g, info) {
    var day = "the " + nth(g.d) + " of December";
    if (g.st === "open") return "Today's present, " + day + ": open it";
    if (g.st === "claimed") return "Present for " + day + ": opened. See its reward again";
    if (g.st === "reserved") return "Present for " + day + ": reserved with a skip, it unwraps on its day";
    if (g.st === "missed") return "Present for " + day + ": missed. You can recover it with a skip in the Advent calendar";
    if (g.st === "closed") return "Present for " + day + ": the calendar has closed";
    return "Present for " + day + ": opens on its day";
  }
  function renderGifts() {
    if (!C.root) return;
    var host = C.root.querySelector(".xc-prs"), info = giftStates(), G = (LAY.gifts || []).slice(), GA = LAY.gifts_atlas || [1, 1];
    if (!info) { host.innerHTML = ""; return; }
    // the spots: the hero spot holds today's present, the others hold the other days in order
    var heroSpot = G.filter(function (s) { return s.hero; })[0], rest = G.filter(function (s) { return !s.hero; }).sort(function (a, b) { return a.i - b.i; });
    var others = info.list.filter(function (g) { return !g.hero; }), hero = info.list.filter(function (g) { return g.hero; })[0];
    var pairs = [[heroSpot, hero]].concat(rest.map(function (s, k) { return [s, others[k]]; })).filter(function (p) { return p[0] && p[1]; });
    pairs.sort(function (a, b) { return b[0].depth - a[0].depth; });   // the farthest first, so nearer presents sit in front
    if (G3) {
      var l3 = info.list.map(function (g) { return { d: g.d, st: g.d === UNWRAP ? "open" : g.st, hero: g.hero }; });
      var eg = eggState(); if (eg) l3.push({ d: EGG_D, st: eg === "opened" ? "claimed" : "open", egg: true });
      G3.setGifts(l3);
      var a3 = adv(); if (a3) { var sd = a3.A.state() || { doors: {} }; G3.setAdvent(Object.keys(sd.doors || {}).map(Number), info.today); }
    }
    var key = JSON.stringify(info.list.map(function (g) { return g.st[0] + (g.hero ? "*" : ""); })) + UNWRAP + "|" + eggState() + !!G3;
    if (host._k === key) return; host._k = key;
    host.innerHTML = pairs.map(function (p, z) {
      var s = p[0], g = p[1], un = g.d === UNWRAP, st = un ? "open" : g.st, opened = st === "claimed", sp = s[opened ? "o" : "w"];
      if (!sp) return "";
      var cls = "xc-pr is-" + st + (g.hero ? " is-hero" : "");
      var tag = g.hero ? '<span class="xc-tag">' + (st === "open" ? "<b>Today</b><span>Tap to open</span>" : st === "claimed" ? "<b>Opened</b><span>See your reward</span>" : info.trusted && info.today < 1 ? "<b>1 December</b><span>Opens soon</span>" : "<b>Day " + g.d + "</b>") + "</span>" : "";
      return '<button type="button" class="' + cls + '" data-day="' + g.d + '" style="' + box(sp.r) + ";z-index:" + (z + 1) + '" aria-label="' + esc(giftLabel(g, info)) + '">' +
        (g.hero && st === "open" ? '<i class="xc-halo" aria-hidden="true"></i>' : "") +
        '<i class="xc-gpic" style="' + atlasBg("xmas-cabin-gifts.webp", GA, sp.a) + '"></i>' + tag +
        (g.hero ? "" : '<span class="xc-gday" aria-hidden="true">' + g.d + "</span>") + "</button>";
    }).join("") + (G3 && eggState() ? '<button type="button" class="xc-pr is-egg' + (eggState() === "opened" ? " is-claimed" : " is-open") + '" data-egg="countdown" aria-label="' +
      (eggState() === "opened" ? "The countdown's surprise present: opened" : "A surprise present from the countdown: open it") + '"></button>' : "");
    if (G3) place3d();
  }
  // BUSY: a present is being opened; UNWRAP: its day, kept looking wrapped while it unwraps (the calendar may already
  // have redrawn everything: the claim is saved before the unwrapping starts)
  var BUSY = 0, UNWRAP = 0;
  function giftAct(el) {
    var d = +el.getAttribute("data-day"), a = adv(); if (!a || !d) return;
    var info = giftStates(), g = info && info.list[d - 1]; if (!g) return;
    if (g.st === "open" && G3) { tugGift(d); return; }
    if (G3 && (g.st === "claimed" || g.st === "reserved")) { if (TUG) cancelTug(false); G3.view("gift:" + d); if (a.A.door) setTimeout(function () { a.A.door(d); }, calm() ? 0 : 650); return; }
    if (TUG) cancelTug(false);
    if (g.st === "open") {
      if (BUSY) return; BUSY = 1;
      // the present unwraps right there under the tree, then the reward is shown (the calendar's own reveal)
      var unwrap = function () {
        return new Promise(function (res) {
          if (RM.matches || D.documentElement.classList.contains("sl-calm")) return res();
          UNWRAP = d; renderGifts();
          var q = function () { return C.root.querySelector('.xc-pr[data-day="' + d + '"]'); };
          requestAnimationFrame(function () { requestAnimationFrame(function () { var e = q(); if (e) e.classList.add("is-unwrapping"); }); });
          setTimeout(function () { var e = q(); if (e) e.classList.add("is-unwrapping"); res(); }, 900);
        });
      };
      var done = function () { BUSY = 0; UNWRAP = 0; renderGifts(); paint(); };
      if (a.A.door) a.A.door(d, unwrap).then(done, done); else { a.A.open(); done(); }
      return;
    }
    if (g.st === "claimed" || g.st === "reserved") { if (a.A.door) a.A.door(d); return; }
    if (g.st === "missed") { if (a.A.door) a.A.door(d); else a.A.open(); return; }
    if (g.st === "closed") { XM.toast("<span>The Advent calendar has closed - your presents stay yours.</span>", "", null, 4500); return; }
    if (!info.trusted) { XM.toast("<span>Checking the time with SnakeList - presents open with the server's time. Try again in a moment.</span>", "", null, 4500); return; }
    var when = ""; try { when = new Date(a.L.unlockAt(a.E, d)).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }); } catch (e) {}
    XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span>This present is for <b>" + (when || "day " + d) + "</b> - no peeking! Come back then to open it.</span>", "", null, 4500);
  }

  /* ---------------- the treasure hunt (Christmas Tasks): hidden things, only while such a task is going ----------------
     tools/christmas/tasks.js gives each hidden thing a spot in the old room's 1000 x 600 picture; here each of those
     spots has its own hiding place in this room. They show only while a treasure-hunt task is unfinished. */
  var HUNT = [], HUNT_OLD = [[300, 318], [692, 290], [950, 528], [318, 548], [40, 250], [646, 572], [612, 468], [82, 392], [935, 400], [560, 108], [232, 520], [868, 290]];
  var HUNT_AT = [[246, 552], [1404, 306], [1428, 708], [300, 640], [96, 700], [420, 905], [968, 792], [128, 470], [1066, 446], [820, 120], [404, 552], [884, 768]];
  window.SL_XMAS_CABIN_HUNT = function (items) { HUNT = items || []; renderHunt(); };
  function renderHunt() {
    if (!C.root) return;
    var lay = C.root.querySelector(".xc-hunt"), seen = {};
    lay.innerHTML = HUNT.map(function (o) {
      var best = 0, bd = 1e9; HUNT_OLD.forEach(function (p, i) { var dx = p[0] - o.x, dy = p[1] - o.y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
      var at = HUNT_AT[best].slice(); while (seen[at.join()]) { at[0] += 30; at[1] -= 8; } seen[at.join()] = 1;
      return '<button type="button" class="xt-hid" data-hid="' + esc(o.id) + '" style="left:' + pc(at[0]) + ";top:" + pc(at[1], UH) + '" aria-label="Something hidden: ' + esc(o.name) + '">' + o.svg + "</button>";
    }).join("");
  }

  /* ---------------- the Cabin: a slim bar (back to SnakeList, one progress line, "More") and the room ---------------- */
  /* (P18 cabinux) the Cabin's own small icons (drawn here, 24 x 24, currentColor) */
  var SVGI = function (d, w) { return '<svg viewBox="0 0 24 24" width="' + (w || 18) + '" height="' + (w || 18) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var VW_IC = {
    main: SVGI('<path d="M3.5 11.2L12 4l8.5 7.2"/><path d="M5.8 9.6V20h12.4V9.6"/><path d="M10 20v-5.2h4V20"/>'),
    tree: SVGI('<path d="M12 3l4.2 5.6h-2.3l4.3 5.6h-2.6L20 19.6H4l4.4-5.4H5.8l4.3-5.6H7.8z"/><path d="M12 19.6V22"/>'),
    fire: SVGI('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.4-5.4 3.6-8.4.4 2 1.4 3 2.4 3.5C12 7 13 4.6 15 3c.2 3.4 3.5 5.6 3.5 10.6 0 4.2-2.7 7.4-6.5 7.4z"/><path d="M12 21c-1.6 0-2.8-1.2-2.8-2.9 0-1.8 1.4-2.6 2-4 .9 1.3 3.6 2.2 3.6 4.2 0 1.6-1.2 2.7-2.8 2.7z"/>'),
    presents: SVGI('<rect x="3.5" y="9" width="17" height="11.5" rx="1.6"/><path d="M2.8 9h18.4V6.8a.8.8 0 0 0-.8-.8H3.6a.8.8 0 0 0-.8.8z"/><path d="M12 6v14.5"/><path d="M12 6c-1.4-2.6-5-3.4-5-1.2C7 6 9.6 6 12 6zM12 6c1.4-2.6 5-3.4 5-1.2C17 6 14.4 6 12 6z"/>')
  };
  var ZIN_IC = SVGI('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4L20 20M10.5 7.8v5.4M7.8 10.5h5.4"/>');
  var ZOUT_IC = SVGI('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4L20 20M7.8 10.5h5.4"/>');
  var RESET_IC = SVGI('<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.2 4.2v3.6h3.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>');
  var SHAKE_IC = SVGI('<rect x="7" y="9.5" width="10" height="9" rx="1.2" transform="rotate(-8 12 14)"/><path d="M12.6 9.2l-.6-3M3.5 9.5c-.8 1.4-.8 3.4 0 5M20.5 9.5c.8 1.4.8 3.4 0 5"/>');
  var GIFT_IC = SVGI('<rect x="4" y="10" width="16" height="10.5" rx="1.4"/><path d="M3 10h18V7.2H3z"/><path d="M12 7.2v13.3"/><path d="M12 7.2C9.8 3.6 6.4 3.4 6.8 5.6c.3 1.4 2.8 1.6 5.2 1.6zM12 7.2c2.2-3.6 5.6-3.8 5.2-1.6-.3 1.4-2.8 1.6-5.2 1.6z"/>');
  var CUBE_IC = SVGI('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>');   // (P18 cabinux)
  var X_IC = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var BACK_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var FULL_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var MORE_IC = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>';
  var SPARK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" fill="#E4C57A"/><path d="M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="#F3E2B6"/></svg>';
  function panel(cls, title, sub) {
    return '<div class="xm-panel-wrap xc-dlg ' + cls + '" role="dialog" aria-modal="true" aria-label="' + title + '" hidden><div class="xm-panel-bg xc-close"></div><div class="xm-panel">' +
      '<div class="xm-ph"><h3>' + title + '</h3><button type="button" class="xm-px xc-close" aria-label="Close">' + X_IC + "</button></div>" + (sub ? '<p class="xc-sub">' + sub + "</p>" : "") + '<div class="xc-body"></div></div></div>';
  }
  function build() {
    if (C.root) return C.root;
    ensureDefs();
    var r = D.createElement("section"); r.id = "xm-cabin"; r.className = "xc"; r.hidden = true; r.setAttribute("aria-label", "Christmas Cabin");
    r.innerHTML = '<div class="xc-top"><button type="button" class="xc-back">' + BACK_IC + "<span>Exit Cabin</span></button>" +
      '<h2 class="xc-title">' + treeIcon() + " Christmas Cabin</h2>" +
      '<p class="xc-prog" aria-live="polite"></p>' +
      '<button type="button" class="xc-full" aria-pressed="false">' + FULL_IC + '<span>Full screen</span></button>' +
      '<button type="button" class="xc-more" aria-haspopup="dialog">' + MORE_IC + '<span>More</span><i class="xc-badge" hidden></i></button></div>' +
      '<div class="xc-stage" role="group" aria-label="Your Christmas Cabin: today\'s present is under the tree">' + scene() + "</div>" +
      panel("xc-dlg-more", "My Christmas", "") +
      panel("xc-dlg-decos", "Decorate the tree", "Choose what goes on your tree. Locked ones come in presents - tap one to see how to get it.") +
      panel("xc-dlg-tasks", "Christmas tasks", "") +
      panel("xc-dlg-plus", "Your Plus snake", "A SnakeList Plus decoration: choose any snake species and it hangs on your tree in its own colours.") +
      '<div class="xm-panel-wrap xc-open" role="dialog" aria-modal="true" aria-label="Opening a present" hidden><div class="xm-panel-bg"></div><div class="xm-panel xc-ob"></div></div>';
    C.root = r;
    // P18 perf: html.xc-panel-on while one of the Cabin's dialogs is open (xmas.css hides the Christmas pill with it). It replaces
    // body:has(.xm-panel-wrap:not([hidden])), which made the browser restyle the whole page whenever anything was shown or hidden.
    if (window.MutationObserver) new MutationObserver(function () {
      var on = !!r.querySelector(".xm-panel-wrap:not([hidden])"), de = D.documentElement;
      if (de.classList.contains("xc-panel-on") !== on) de.classList.toggle("xc-panel-on", on);
    }).observe(r, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    r.querySelector(".xc-back").onclick = function () { closeCabin(); var g = D.getElementById("tab-guide"); if (g && !g.classList.contains("active")) g.click(); var t = D.querySelector(".tabs"); if (t) try { t.scrollIntoView({ block: "start" }); } catch (e) {} };
    r.querySelector(".xc-more").onclick = function () { showDlg("more"); };
    r.querySelector(".xc-full").onclick = toggleFull;
    r.querySelector(".xc-skip").onclick = function () { skipIntro(); };
    r.querySelector(".xc-tugx").onclick = function () { cancelTug(true); };
    // (P18 cabinux) the camera's buttons, Shake / Unwrap, the gift tag
    r.querySelector(".xc-zin").onclick = function () { if (G3) G3.zoomBy(1 / 1.25); camUi(); };
    r.querySelector(".xc-zout").onclick = function () { if (G3) G3.zoomBy(1.25); camUi(); };
    r.querySelector(".xc-reset").onclick = function () { if (G3) G3.resetLook(); setTimeout(camUi, 50); };
    r.querySelector(".xc-tshake").onclick = function () { shakeGift(); };
    r.querySelector(".xc-tunwrap").onclick = function () { unwrapNow(); };
    r.querySelector(".xc-snk-x").onclick = function () { snakeCard(null, true); };
    r.querySelector(".xc-snk-3d").onclick = function () { snake3d(this); };
    r.querySelector(".xc-gtag").onclick = function () { var d = +this.getAttribute("data-day"), el = d && r.querySelector('.xc-pr[data-day="' + d + '"]'); if (el) giftAct(el, "tag"); };
    r.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest(".xc-close")) { hideDlgs(); return; }
      var vw = t.closest(".xc-vw"); if (vw) { if (vw.classList.contains("xc-ctx")) ctxGo(); else goView(vw.getAttribute("data-view")); return; }
      var gf = t.closest(".xc-pr"); if (gf) { if (gf.hasAttribute("data-egg")) eggAct(); else giftAct(gf); return; }
      var ht = t.closest(".xc-hot"); if (ht) { hotAct(ht.getAttribute("data-hot")); return; }
      var mo = t.closest("[data-more]"); if (mo) { moreAct(mo.getAttribute("data-more")); return; }
      var op2 = t.closest("[data-open-present]"); if (op2) { hideDlgs(); openPresent(op2.getAttribute("data-open-present"), true); return; }
      var hw = t.closest("[data-how]"); if (hw) { how(hw.getAttribute("data-how"), hw.getAttribute("data-task")); return; }
      var rc = t.closest("[data-rec]"); if (rc) { recommend(); return; }
      var sw = t.closest("[data-col]"); if (sw) { pickCol(sw.getAttribute("data-for"), sw.getAttribute("data-col")); return; }
      var pp = t.closest("[data-plus-pick]"); if (pp) { plusPicker(); return; }
      var ps = t.closest("[data-sp]"); if (ps) { plusChoose(ps); return; }
      var dc = t.closest("[data-deco]"); if (dc) { pickDeco(dc.getAttribute("data-deco")); return; }
    });
    if (!window.__xcSnkEsc) {   // (lead p18: Escape closes the snake's card even when the focus is outside the room, e.g. on the page after the 3D viewer closed)
      window.__xcSnkEsc = true;
      document.addEventListener("keydown", function (e) {
        var rr = C.root; if (e.key !== "Escape" || !SNK_ID || !rr || rr.contains(e.target) || document.querySelector(".sl3d-bd, dialog[open]")) return;
        snakeCard(null, true); e.stopPropagation();
      });
    }
    r.addEventListener("keydown", function (e) {
      var ht = e.target.closest && e.target.closest(".xc-hot");
      if (ht && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); hotAct(ht.getAttribute("data-hot")); }
      if (e.key === "Escape" && SNK_ID) { snakeCard(null, true); e.stopPropagation(); return; }   // (P18 cabinux)
      if (e.key === "Escape") { if (!r.querySelector(".xc-open").hidden) { closeOpen(); e.stopPropagation(); } else if (r.querySelector(".xc-dlg:not([hidden])")) { hideDlgs(); e.stopPropagation(); } else if (TUG) { cancelTug(true); e.stopPropagation(); } else if (r.classList.contains("xc-fs")) { toggleFull(); e.stopPropagation(); } }
      // looking round with the arrow keys (the room can be explored without a mouse too)
      if (G3 && e.target.closest && e.target.closest(".xc-stage") && !e.target.closest("input")) {
        var lk = { ArrowLeft: [.14, 0], ArrowRight: [-.14, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
        if (lk && !e.target.closest(".xc-views")) { G3.lookBy(lk[0], lk[1]); e.preventDefault(); camUi(); }
        // (P18 cabinux) + / - zoom, 0 (or Home) back to the view
        if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest("button, input, select, textarea, [role=dialog]")) {
          if (e.key === "+" || e.key === "=") { G3.zoomBy(1 / 1.2); e.preventDefault(); camUi(); }
          else if (e.key === "-" || e.key === "_") { G3.zoomBy(1.2); e.preventDefault(); camUi(); }
          else if (e.key === "0" || e.key === "Home") { G3.resetLook(); e.preventDefault(); setTimeout(camUi, 50); }
        }
      }
    });
    // the soft glow + small label: on hover (a mouse) and on keyboard focus; a touch just acts
    var hov = function (k, on) {
      Object.keys(HOT).forEach(function (h) { r.classList.toggle("xc-h-" + h, on && h === k); });
      var p = r.querySelector(".xc-prompt"), g = (LAY.glows || {})[k];
      if (G3) { hov3(on ? k : null); return; }
      if (!on || !g) { p.classList.remove("on"); return; }
      var gr = g.r, x = gr[0] + gr[2] / 2, y = k === "fire" ? gr[1] + gr[3] - 6 : gr[1] + 14;
      p.textContent = HOT[k].label; p.style.left = pc(x); p.style.top = pc(y, UH); p.classList.toggle("xc-pr-below", k === "fire"); p.classList.add("on");
    };
    [].forEach.call(r.querySelectorAll(".xc-hot"), function (h) {
      var k = h.getAttribute("data-hot");
      h.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") hov(k, true); });
      h.addEventListener("pointerleave", function () { hov(k, false); });
      h.addEventListener("focus", function () { hov(k, true); });
      h.addEventListener("blur", function () { hov(k, false); });
    });
    r.querySelector(".xc-dlg-plus .xc-body").addEventListener("input", function (e) { if (e.target.classList.contains("xc-spq")) { clearTimeout(plusPicker.t); plusPicker.t = setTimeout(function () { plusList(e.target.value); }, 120); } });
    setDay();
    return r;
  }
  function setDay(force) { if (!C.root) return; var d = force == null ? isDay() : !!force; C.root.classList.toggle("xc-daytime", d); var x = C.root.querySelector(".xc-x-day"); if (x) x.hidden = !d; if (G3) G3.setDay(d); }
  var dayT = 0;

  /* ---------------- the one progress line, and the "More" view (everything optional lives there) ---------------- */
  function progressText() {
    var info = giftStates(); if (!info) return "";
    var got = info.list.filter(function (g) { return g.st === "claimed" || g.st === "reserved"; }).length, t = info.today, todayG = t >= 1 && t <= info.n ? info.list[t - 1] : null;
    var lead = !info.trusted ? "" : t < 1 ? "Presents open from 1 December" : t > info.n ? "Advent is over" : todayG && todayG.st === "open" ? "Today's present is waiting" : "Next present tomorrow";
    return (lead ? lead + " · " : "") + got + " of " + info.n + " opened";
  }
  function paint() {
    if (!C.root) return;
    var p = C.root.querySelector(".xc-prog"), tx = progressText(); if (p.textContent !== tx) p.textContent = tx;
    var w = waiting().length, bd = C.root.querySelector(".xc-badge"); bd.hidden = !w; bd.textContent = w; C.root.querySelector(".xc-more").setAttribute("aria-label", "More" + (w ? " - " + w + " task present" + (w > 1 ? "s" : "") + " to open" : ""));
    renderGifts(); paintMore(); paintTasks(); paintDecos();
    var tab = D.getElementById("tab-cabin"); if (tab) tab.classList.toggle("xm-has-gift", !!w);
  }
  function paintMore() {
    var box = C.root && C.root.querySelector(".xc-dlg-more .xc-body"); if (!box || box.closest(".xc-dlg").hidden) return;
    var a = adv(), sm = null; try { sm = a && a.A.summary ? a.A.summary() : null; } catch (e) {}
    var G = window.SL_XMAS_TASKS, ts = null; try { ts = G && G.summary ? G.summary() : null; } catch (e) {}
    var w = waiting().length, play = ts ? ts.play : allTasks().filter(function (t) { return !S.done[t.id]; }).length;
    var row = function (k, ic, t, s, b) { return '<button type="button" class="xc-mrow" data-more="' + k + '">' + ic + "<span><b>" + t + "</b><small>" + s + "</small></span>" + (b ? '<i class="xc-mbadge">' + b + "</i>" : "") + "</button>"; };
    box.innerHTML = '<p class="xc-how">Every day of Advent, one present under the tree is yours. Tap it to open it and get that day\'s reward. Rewards stay yours for good.</p>' +
      row("advent", '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 9h16M10 9v12M16 9v12" stroke="currentColor" stroke-width="1.6"/></svg>', "Advent calendar",
        sm && sm.trusted ? "Streak " + sm.streak + " · " + sm.skips.free + " free skip" + (sm.skips.free === 1 ? "" : "s") + (sm.recoverable.length ? " · " + sm.recoverable.length + " missed day" + (sm.recoverable.length > 1 ? "s" : "") + " to recover" : "") : "All 24 days, streaks and skips") +
      row("rewards", giftIcon(), "My rewards", "Everything you have earned; choose what stands on the mantel") +
      row("tasks", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>', "Christmas tasks",
        (w ? w + " present" + (w > 1 ? "s" : "") + " to open · " : "") + (play ? play + " to play" : "Little games that earn tree decorations"), w || "") +
      row("decos", '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7" fill="#A92E3E"/><rect x="9.5" y="4.5" width="5" height="3" rx="1" fill="#D8B76A"/><circle cx="9.5" cy="11.5" r="2" fill="#fff" opacity=".6"/></svg>', "Decorate the tree", "Ornaments, lights, topper, stockings") +
      '<div class="xc-soon"><b>SnakeList Plus extras</b> <span class="xc-soonb">Coming soon</span><small>Extra skips and premium decorations. Not available to buy yet.</small></div>';
  }
  function moreAct(k) {
    var a = adv();
    if (k === "advent") { hideDlgs(); if (a) a.A.open(); return; }
    if (k === "rewards") { hideDlgs(); if (a && a.A.openInventory) a.A.openInventory(); return; }
    if (k === "tasks") { showDlg("tasks"); return; }
    if (k === "decos") { showDlg("decos"); return; }
  }
  function hotAct(k) {
    if (G3) {
      if (k === "tree" || k === "stockings") { if (G3.viewName() === k) showDlg("decos"); else goView(k); return; }
      if (k === "fire") { goView("fire"); warmFire(); return; }
      if (k === "advent") { goView("advent"); setTimeout(function () { var a2 = adv(); if (a2) a2.A.open(); }, calm() ? 0 : 700); return; }
    }
    if (k === "stockings") { showDlg("decos"); return; }
    if (k === "tree") showDlg("decos");
    else if (k === "fire") warmFire();
    else if (k === "advent") { var a = adv(); if (a) a.A.open(); }
  }
  /* the fireplace's one small thing: the fire flares up softly and crackles (it counts as "a log on the fire" for the
     Christmas tasks that ask for it). The crackle turned on here goes off again when you leave the Cabin. */
  var FIRE_T = 0, FIRE_MINE = false;
  function warmFire() {
    if (G3) G3.flare();
    var sv = C.root.querySelector(".xc-svg"); sv.classList.remove("xc-flare"); void sv.getBoundingClientRect(); sv.classList.add("xc-flare");
    clearTimeout(FIRE_T); FIRE_T = setTimeout(function () { sv.classList.remove("xc-flare"); }, 2200);
    bump("logs");
    if (!RM.matches) {
      var f = LAY.fire || [1015, 630, 1185, 773], g = C.root.querySelector(".xc-sparks"), s = "", cx = (f[0] + f[2]) / 2;
      for (var i = 0; i < 9; i++) s += '<circle class="xc-spk" cx="' + (cx - 30 + Math.random() * 60).toFixed(1) + '" cy="' + (f[3] - 60) + '" r="' + (1.6 + Math.random() * 1.6).toFixed(1) + '" style="--dx:' + (Math.random() * 30 - 15).toFixed(0) + "px;--dl:" + (Math.random() * .5).toFixed(2) + 's"/>';
      g.innerHTML = s; setTimeout(function () { g.innerHTML = ""; }, 2400);
    }
    var AU = XM.audio; if (AU) { var st = AU.state && AU.state(); if (st && !st.fire) { AU.setFire(true); FIRE_MINE = true; } setTimeout(function () { AU.burst(); }, 60); }
  }

  /* ---------------- panels ---------------- */
  function showDlg(n, hi) {
    // (H15) the tasks have one home: the Christmas Tasks panel (tools/christmas/tasks.js), the same from everywhere
    if (n === "tasks" && window.SL_XMAS_TASKS) { hideDlgs(); window.SL_XMAS_TASKS.open(hi); return; }
    build(); hideDlgs(); var d = C.root.querySelector(".xc-dlg-" + n); d.hidden = false; paint(); if (hi) paintTasks(hi);
    var row = hi && d.querySelector(".xc-hi"); if (row) setTimeout(function () { row.scrollIntoView({ block: "center", behavior: RM.matches ? "auto" : "smooth" }); }, 60);
    var x = d.querySelector(".xm-px"); try { x.focus({ preventScroll: true }); } catch (e) {}
  }
  function hideDlgs() { if (!C.root) return; [].forEach.call(C.root.querySelectorAll(".xc-dlg"), function (d) { d.hidden = true; }); }

  function taskRow(t, hi) {
    var done = !!S.done[t.id], op = !!S.opened[t.id], n = done ? t.goal : Math.min(t.now(), t.goal);
    var act = op ? '<span class="xc-st xc-st-op">Opened</span>' : done ? '<button type="button" class="xc-st xc-st-go" data-open-present="' + t.id + '">' + giftIcon() + "Open present</button>" :
      '<button type="button" class="xc-st xc-st-how" data-how="' + t.how + '" data-task="' + t.id + '">Show me</button>';
    var gifts = t.daily || t.play ? '<i class="xc-rwi">' + giftIcon() + (S.opened[t.id] ? "Opened" : "A new decoration or colour") + "</i>" : t.gifts.map(function (g) { return '<i class="xc-rwi">' + thumb(g) + esc(ITEMS[g].name) + "</i>"; }).join("");
    return '<li class="' + (op ? "op" : done ? "ready" : "") + (t.bonus ? " xc-bonus" : "") + (hi && hi.task === t.id ? " xc-hi" : "") + '" data-tid="' + t.id + '"><div class="xc-tt"><b>' + (t.bonus ? '<span class="xc-bonustag">Bonus</span>' : "") + esc(t.name) + "</b>" +
      (done && !op ? '<small class="xc-fin">Finished - open your present</small>' : t.note && !op ? "<small>" + esc(t.note) + "</small>" : "") +
      '<span class="xc-rw">' + gifts + "</span>" +
      (op ? "" : '<span class="xc-pbar" role="progressbar" aria-valuemin="0" aria-valuemax="' + t.goal + '" aria-valuenow="' + n + '" aria-label="' + esc(t.name) + '"><i style="width:' + (n / t.goal * 100) + '%"></i></span><span class="xc-pn">' + n + " / " + t.goal + "</span>") + "</div>" + act + "</li>";
  }
  function paintTasks(hi) {
    var ol = C.root && C.root.querySelector(".xc-dlg-tasks .xc-body"); if (!ol || ol.closest(".xc-dlg").hidden) return;   // drawn when shown
    var o = opened(), row = function (t) { return taskRow(t, hi); };
    // a finished task says so ("Finished - open your present", kept on this device and, signed in, with the account)
    // until its present is opened; then it leaves the list and moves to "Done" below (Eduardo, 1 Dec 2026)
    var live = TASKS.filter(function (t) { return !S.opened[t.id]; }), gone = allTasks().filter(function (t) { return S.opened[t.id]; });
    live.sort(function (a, b) { return (S.done[b.id] ? 1 : 0) - (S.done[a.id] ? 1 : 0) || TASKS.indexOf(a) - TASKS.indexOf(b); });
    // the Advent doors' tasks, the newest door first
    var days = Object.keys(S.daily).map(Number).sort(function (a, b) { return b - a; }), dh = "";
    days.forEach(function (d) {
      var ts = dayTasks(d).filter(function (t) { return !S.opened[t.id]; }); if (!ts.length) return;
      dh += '<h4 class="xc-th4">' + giftIcon() + "Advent door " + d + " <small>" + ts.length + " present" + (ts.length > 1 ? "s" : "") + " to earn</small></h4><ol class=\"xc-tlist\">" + ts.map(row).join("") + "</ol>";
    });
    var EV = window.SL_EVENTS, sm = null; try { sm = EV && EV.advent && EV.advent.summary ? EV.advent.summary() : null; } catch (e) {}
    var more = sm && sm.trusted && sm.today >= 1 && sm.today <= sm.total && !(EV.advent.state().doors || {})[sm.today] ? '<p class="xc-hint xc-moreline">' + giftIcon() + '<span>Open today\'s Advent door (door ' + sm.today + ') for <b>3 new tasks</b> - each one is a present.</span><button type="button" class="xc-st xc-st-how" data-new="advent">Open door ' + sm.today + "</button></p>" : "";
    ol.innerHTML = (hi && hi.html ? '<p class="xc-hint">' + hi.html + "</p>" : "") + more + dh +
      (dh ? '<h4 class="xc-th4">' + treeIcon() + "Christmas tasks</h4>" : "") +
      (live.length ? "" : '<p class="xc-alldone">Every Christmas task is finished and every present opened - well done!</p>') +
      '<ol class="xc-tlist">' + live.map(row).join("") +
      '<li class="xc-ms' + (S.unlocked["orn-glow"] ? " op" : "") + (hi && hi.task === "glow" ? " xc-hi" : "") + '"><div class="xc-tt"><b>Open ' + GLOW_AT + ' presents</b><span class="xc-rw"><i class="xc-rwi">' + thumb("orn-glow") + 'Glowing snake</i></span></div><span class="xc-st ' + (S.unlocked["orn-glow"] ? "xc-st-op" : "") + '">' + (S.unlocked["orn-glow"] ? "Unlocked" : Math.min(o, GLOW_AT) + " / " + GLOW_AT) + "</span></li>" +
      '<li class="xc-ms' + (S.unlocked["top-snake"] ? " op" : "") + (hi && hi.task === "all" ? " xc-hi" : "") + '"><div class="xc-tt"><b>Complete the Christmas collection</b><span class="xc-rw"><i class="xc-rwi">' + thumb("top-snake") + 'Gold snake topper</i></span></div><span class="xc-st ' + (S.unlocked["top-snake"] ? "xc-st-op" : "") + '">' + (S.unlocked["top-snake"] ? "Unlocked" : o + " / " + TASKS.length) + "</span></li></ol>" +
      (gone.length ? '<details class="xc-donelist"><summary>Done <span>' + gone.length + " of " + allTasks().length + ' - presents opened</span></summary><ol class="xc-tlist">' + gone.map(row).join("") + "</ol></details>" : "");
  }
  /* My decorations. At the top, "Recommended" (Eduardo, 4 Dec 2026): it picks the nicest look from what you have.
     Colourable decorations have a row of colour swatches; the colours you don't have yet are shown locked. */
  var LOCK_IC = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  function swatches(forKey, label) {
    var cur = forKey.slice(-2) === ":2" ? colOf(forKey.slice(0, -2), true) : colOf(forKey);
    return '<div class="xc-colrow"><span class="xc-coll">' + esc(label) + '</span><span class="xc-sws">' + Object.keys(PAL).map(function (c) {
      var own = have("col-" + c), on = c === cur;
      return '<button type="button" class="xc-sw' + (on ? " on" : "") + (own ? "" : " locked") + '" data-col="' + c + '" data-for="' + forKey + '" aria-pressed="' + on + '" aria-label="' + esc(PAL[c][1]) + (own ? "" : " - locked") + '" style="--c:' + PAL[c][0] + '">' + (own ? "" : LOCK_IC) + "</button>";
    }).join("") + "</span></div>";
  }
  function paintDecos() {
    var box = C.root && C.root.querySelector(".xc-dlg-decos .xc-body"); if (!box || box.closest(".xc-dlg").hidden) return;   // drawn when shown
    var y = box.parentNode.scrollTop;
    box.innerHTML = '<div class="xc-rec"><button type="button" class="xc-btn xc-recbtn" data-rec>' + SPARK_IC + '<span>Recommended<small class="xc-bsub">The nicest look from what you have</small></span></button>' +
      '<p>Picks a balanced, colourful tree for you - you can still change anything.</p></div>' +
      CATS.map(function (c) {
      var ks = Object.keys(ITEMS).filter(function (k) { return ITEMS[k].cat === c[0] && (!ITEMS[k].plus || plusOn() || true); }), real = ks.filter(function (k) { return !/-none$/.test(k) && !ITEMS[k].plus; });
      var hv = real.filter(function (k) { return have(k); }).length;
      var extra = "";
      if (c[0] === "baubles" && S.deco.baubles && S.deco.baubles !== "baubles-none") extra = '<div class="xc-cols">' + swatches(S.deco.baubles, "First colour") + swatches(S.deco.baubles + ":2", "Second colour") + "</div>";
      if (c[0] === "ornament") {
        var cs = (S.orns || []).filter(function (k) { return ITEMS[k] && ITEMS[k].col && have(k); });
        if (cs.length) extra = '<div class="xc-cols">' + cs.map(function (k) { return swatches(k, ITEMS[k].name); }).join("") + "</div>";
        if (plusOn()) extra += '<div class="xc-plusrow">' + thumb("orn-plus") + "<span><b>Your Plus snake</b><small>" + (S.plusSp ? esc(S.plusSp.name) : "Choose any snake species") + '</small></span><button type="button" class="xc-st xc-st-how" data-plus-pick>' + (S.plusSp ? "Change snake" : "Choose a snake") + "</button></div>";
      }
      if (c[0] === "colour") return '<fieldset class="xc-cat xc-cat-colour"><legend>' + c[1] + " <small>" + hv + " of " + real.length + " collected &middot; use them in the colour rows above</small></legend><div class=\"xc-colgrid\">" +
        ks.map(function (k) { var own = have(k); return '<button type="button" class="xc-colchip' + (own ? "" : " locked") + '" data-deco="' + k + '" aria-pressed="false" style="--c:' + PAL[ITEMS[k].c][0] + '"><i></i><span>' + esc(ITEMS[k].name) + (own ? "" : " " + LOCK_IC) + "</span></button>"; }).join("") + "</div></fieldset>";
      return '<fieldset class="xc-cat xc-cat-' + c[0] + '"><legend>' + c[1] + ' <small>' + hv + " of " + real.length + " collected" + (c[0] === "ornament" ? " &middot; hang up to " + MAX_ORN + " kinds" : "") + "</small></legend><div class=\"xc-opts\">" + ks.map(function (k) {
        var it = ITEMS[k], un = have(k), on = c[0] === "ornament" ? (S.orns || []).indexOf(k) >= 0 && un : S.deco[c[0]] === k;
        var sub = un ? (on ? (c[0] === "ornament" ? "On the tree" : "Chosen") : it.plus ? "SnakeList Plus" : c[2]) : LOCK_IC + " " + (it.plus ? "SnakeList Plus &middot; coming soon" : c[2] + " &middot; how to get it");
        return '<button type="button" class="xc-opt' + (on ? " on" : "") + (un ? "" : " locked") + (it.plus ? " xc-opt-plus" : "") + '" data-deco="' + k + '" aria-pressed="' + on + '">' + thumb(k) +
          '<span><b>' + esc(it.plus && S.plusSp ? "Plus: " + S.plusSp.name : it.name) + "</b><small>" + sub + "</small></span></button>";
      }).join("") + "</div>" + extra + "</fieldset>";
    }).join("");
    box.parentNode.scrollTop = y;
  }
  function pickDeco(k) {
    var it = ITEMS[k]; if (!it) return;
    if (!have(k)) { howToGet(k); return; }
    if (it.cat === "colour") { XM.toast("<span><b>" + esc(it.name) + "</b> is yours - pick it in a colour row above to colour your baubles or ornaments.</span>", "", null, 4500); return; }
    if (it.cat === "ornament") {
      var a = S.orns || (S.orns = []), i = a.indexOf(k);
      if (i >= 0) a.splice(i, 1); else { a.push(k); if (a.length > MAX_ORN) a.shift(); if (k === "orn-plus" && !S.plusSp) setTimeout(plusPicker, 50); }
    } else { S.deco[it.cat] = k; if (it.cat === "topper") S.topSet = 1; if (it.cat === "baubles") S.bSet = 1; }
    save(); renderTree(); paintDecos(); evaluate(true);
  }
  function pickCol(forKey, c) {
    if (!forKey || !PAL[c]) return;
    if (!have("col-" + c)) { howToGet("col-" + c); return; }
    var base = forKey.replace(/:2$/, ""), cur = forKey !== base ? colOf(base, true) : colOf(base);
    if (cur === c) return;
    S.col[forKey] = c; save(); renderTree(); paintDecos();
    bump("col"); if (/^baubles-/.test(base)) bump("bcol");
  }
  /* "Recommended": the best topper and lights you have, classic red-and-gold glass baubles with a gold garland (bows
     crowd a tree that has baubles), and five ornament kinds chosen for variety - at least one snake, then a mix of
     metal, glass, natural and white things in different colours. The spacing (layout) keeps it balanced. Undo is offered. */
  var ORN_ORDER = ["orn-plus", "orn-emerald", "orn-snake", "orn-egg", "orn-bell", "orn-cone", "orn-flake", "orn-camera", "orn-star", "orn-candy", "orn-pearl", "orn-glow", "orn-scales", "orn-icicle", "orn-globe", "orn-hat", "orn-ginger", "orn-mini", "orn-silver"];
  var ORN_HUE = { "orn-plus": "snake", "orn-snake": "snake", "orn-glow": "snake", "orn-silver": "snake", "orn-candy": "snake", "orn-ginger": "snake", "orn-bell": "gold", "orn-star": "gold", "orn-cone": "wood", "orn-flake": "white", "orn-pearl": "white", "orn-icicle": "ice", "orn-globe": "ice", "orn-hat": "red", "orn-mini": "red", "orn-egg": "gold", "orn-camera": "wood", "orn-emerald": "snake", "orn-scales": "glass" };
  function recommend() {
    var prev = JSON.stringify({ deco: S.deco, orns: S.orns, col: S.col });
    var first = function (l) { return l.filter(have)[0]; };
    S.deco.topper = first(["top-snake", "top-aurora", "top-star"]) || "top-starlet"; S.topSet = 1;
    S.deco.lights = first(["lights-gold", "lights-warm"]);
    S.deco.baubles = first(["baubles-cran", "baubles-pine", "baubles-frost"]) || "baubles-classic";
    S.deco.ribbon = S.deco.baubles !== "baubles-none" ? first(["ribbon-gold", "ribbon-none"]) : first(["ribbon-red", "ribbon-gold", "ribbon-none"]);
    if (S.deco.baubles === "baubles-cran") { delete S.col["baubles-cran"]; delete S.col["baubles-cran:2"]; }
    var pick = [], hues = {}, snakes = 0;
    ORN_ORDER.forEach(function (k) {
      if (pick.length >= 5 || !have(k)) return;
      var h = ORN_HUE[k];
      if (h === "snake") { if (snakes >= 2) return; snakes++; pick.push(k); hues[h] = 1; return; }
      if (hues[h]) return; hues[h] = 1; pick.push(k);
    });
    ORN_ORDER.forEach(function (k) { if (pick.length < 5 && have(k) && pick.indexOf(k) < 0 && ORN_HUE[k] !== "snake") pick.push(k); });
    if (!pick.length) pick = ["orn-bell"];
    // ornaments in the baubles' colours would disappear among them: a bell goes gold on a red tree
    if (pick.indexOf("orn-bell") >= 0 && S.deco.baubles === "baubles-cran") delete S.col["orn-bell"];
    S.orns = pick; save(); renderTree(); paintDecos(); bump("rec");
    XM.toast("<span>" + SPARK_IC.replace("<svg ", '<svg width="22" height="22" ') + " The <b>Recommended</b> look is on your tree. Change anything you like.</span>", "Undo", function () {
      var p = JSON.parse(prev); S.deco = p.deco; S.orns = p.orns; S.col = p.col; save(); renderTree(); paintDecos();
    }, 7000);
  }
  /* a decoration not earned yet: to the Christmas tasks, the task (or present) that gives it marked */
  function howToGet(k) {
    var it = ITEMS[k], t = source(k), hi;
    if (it.plus) { XM.toast("<span><b>Your Plus snake</b> is a SnakeList Plus decoration - <b>coming soon</b> (Plus is not available to buy yet).</span>", "", null, 6000); return; }
    if (it.advent) { XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span><b>" + esc(it.name) + "</b> is behind Advent door " + it.advent + " - open it (or recover it with a skip) and it comes to your Cabin.</span>", "Advent Calendar", function () { if (window.SL_EVENTS && SL_EVENTS.advent) SL_EVENTS.advent.open(); }, 7000); return; }
    if (DAILY_GIFTS.indexOf(k) >= 0 && !t) { showDlg("tasks", { html: "<b>" + esc(it.name) + "</b> comes in a present from the Advent doors' daily tasks - every door you open brings 3 of them." }); return; }
    if (it.special === 5) hi = { task: "glow", html: "<b>" + esc(it.name) + "</b> is the reward for opening " + GLOW_AT + " presents - " + opened() + " opened so far." };
    else if (it.special === "all") hi = { task: "all", html: "<b>" + esc(it.name) + "</b> is the reward for opening every present." };
    else if (t && S.done[t.id] && !S.opened[t.id]) hi = { task: t.id, html: "<b>" + esc(it.name) + "</b> is in a finished task present - tap <b>Open present</b>." };
    else if (t) hi = { task: t.id, html: "<b>" + esc(it.name) + "</b> comes in the present for <b>" + esc(t.name) + "</b> - tap <b>Show me</b> to see how." };
    showDlg("tasks", hi);
  }
  /* ---------------- the Plus snake: pick any species ---------------- */
  function spId(sci) { return String(sci || "").trim().toLowerCase().replace(/[^a-z\s-]/g, "").replace(/\s+/g, "-"); }
  function spThumb(id) { var c = spColours(id); return '<svg class="xc-th" viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(20 6)">' + snakeG(c ? c.d : "#5fbf56", c ? c.c : "#173d27", .2) + "</g></svg>"; }
  function plusPicker() {
    if (!C.root) return;
    if (!plusOn()) { howToGet("orn-plus"); return; }
    var body = C.root.querySelector(".xc-dlg-plus .xc-body");
    body.innerHTML = '<label class="xc-spsearch"><span>Search all snakes</span><input type="search" class="xc-spq" placeholder="e.g. corn snake, king cobra, Python regius" autocomplete="off" spellcheck="false"></label><div class="xc-splist" role="list"></div>';
    showDlg("plus");
    loadSpc().then(function () { plusList(""); });
    setTimeout(function () { try { body.querySelector(".xc-spq").focus({ preventScroll: true }); } catch (e) {} }, 80);
  }
  function plusList(q) {
    var box = C.root.querySelector(".xc-dlg-plus .xc-splist"); if (!box) return;
    var list = [];
    q = (q || "").trim();
    if (q && window.SL_SPECIES_SUGGEST) list = window.SL_SPECIES_SUGGEST(q, 30) || [];
    else [].slice.call(D.querySelectorAll("#grid .card[data-popular]")).slice(0, 24).forEach(function (c) { var n = c.querySelector(".card-name"), s = c.querySelector(".card-sci"); if (n && s) list.push({ name: n.textContent.trim(), sci: s.textContent.trim() }); });
    box.innerHTML = (q ? "" : '<p class="xc-sphint">Popular snakes - or search for any of them above.</p>') + (list.length ? list.map(function (s) {
      var id = spId(s.sci), on = S.plusSp && S.plusSp.id === id;
      return '<button type="button" class="xc-sp' + (on ? " on" : "") + '" role="listitem" data-sp="' + esc(id) + '" data-name="' + esc(s.name) + '" data-sci="' + esc(s.sci) + '" aria-pressed="' + !!on + '">' + spThumb(id) + "<span><b>" + esc(s.name) + "</b><i>" + esc(s.sci) + "</i></span></button>";
    }).join("") : '<p class="xc-sphint">No snake found for "' + esc(q) + '" - try another name.</p>');
  }
  function plusChoose(b) {
    if (!plusOn()) return;
    S.plusSp = { id: b.getAttribute("data-sp"), name: b.getAttribute("data-name"), sci: b.getAttribute("data-sci") };
    if ((S.orns || []).indexOf("orn-plus") < 0) { S.orns.push("orn-plus"); if (S.orns.length > MAX_ORN) S.orns.shift(); }
    save(); hideDlgs(); renderTree(); paintDecos();
    XM.toast("<span>Your <b>" + esc(S.plusSp.name) + "</b> is hanging on your Christmas tree!</span>", "Change", plusPicker, 6000);
  }

  /* ---------------- a finished task's present: it is opened from the task list ("More" > Christmas tasks) ---------------- */
  function seePresent(id) {
    var go = function () { showDlg("tasks", { task: id }); };
    if (!C.root || C.root.hidden) { openCabin(true); setTimeout(go, 300); } else go();
  }
  /* ---------------- "Show me": SnakeList goes there and points at what to do ---------------- */
  function visibleCard() { var cs = D.querySelectorAll("#grid .card[data-id]"); for (var i = 0; i < cs.length; i++) { var r = cs[i].getBoundingClientRect(); if (cs[i].offsetParent && r.height) return cs[i]; } return null; }
  function toTab(id) { closeCabin(); var t = D.getElementById(id); if (t && !t.classList.contains("active")) t.click(); }
  function how(k, tid) {
    var t = task(tid) || {}, title = t.name;
    var point = function (sel, text, wait) {
      var n = 0; (function tryIt() {
        var el = typeof sel === "function" ? sel() : D.querySelector(sel);
        if (el && el.getBoundingClientRect().height) { XM.point(el, text, { title: title }); return; }
        if (n++ < 20) setTimeout(tryIt, 200);
      })();
    };
    // the ones done right here in the Cabin
    if (k === "fire") { hideDlgs(); if (!C.root || C.root.hidden) openCabin(true); point(function () { return C.root.querySelector(".xc-hot-fire, .xc-hot[data-hot=fire]"); }, "Tap the fireplace to warm up the fire."); return; }
    if (k === "look") { hideDlgs(); openCabin(true); return; }
    if (k === "rec") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-recbtn"); }, "Tap Recommended - it decorates the tree for you."); return; }
    if (k === "decos") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-cat-ornament .xc-opt"); }, "Tap ornaments to hang them on your tree."); return; }
    if (k === "colour") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-dlg-decos .xc-colrow .xc-sw:not(.on):not(.locked)"); }, "Tap a colour to give that decoration a new colour."); return; }
    if (k === "present") { var w = waiting()[0]; if (w) seePresent(w.id); else showDlg("tasks", { html: "Finish any task and open its present - this one is done too." }); return; }
    hideDlgs();
    if (k === "quiz") { toTab("tab-quiz"); point(function () { var b = D.querySelectorAll("#quiz-levels .quiz-level-btn"); for (var i = 0; i < b.length; i++) if (b[i].offsetParent) return b[i]; return null; }, "Pick a level here and answer the questions" + (t.goal > 1 ? " - get " + t.goal + " right in all." : " - finish the round.")); return; }
    if (k === "species") { toTab("tab-guide"); point(function () { var c = visibleCard(); return c && c.querySelector(".map-btn"); }, "Tap See more info on any snake to explore it. Each different snake counts" + (t.goal && !t.daily ? " (" + Math.min(t.goal, S.species.length) + " of " + t.goal + " so far)." : ".")); return; }
    if (k === "want") { toTab("tab-guide"); point(function () { var c = visibleCard(); return c && c.querySelector(".wish-btn"); }, "Tap Want to see on a snake you would love to find."); return; }
    if (k === "3d") { toTab("tab-guide"); point(function () { var c = visibleCard(); if (!c) return null; var bs = c.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) if (bs[i].textContent.trim() === "3D") return bs[i]; return c.querySelector(".map-btn"); }, "Tap 3D to see this snake as a 3D model."); return; }
    if (k === "compare") {
      closeCabin(); var c = visibleCard() || D.querySelector("#grid .card[data-id]"), id = c && c.getAttribute("data-id");
      if (window.SL_compare && id) { window.SL_compare(id); point(".cmp-sheet.open .cmp-pick, .cmp-sheet.open .cmp-card", "Choose a second snake here to compare the two side by side."); }
      return;
    }
  }

  /* ---------------- opening a present ----------------
     Never by itself (Eduardo, 1 Dec 2026): the present comes up wrapped, with an "Open present" button. Only that press
     (or "Open present" in the task list, which is the same press) opens it: the present gives a little shake, the
     ribbon and lid come off and the rewards rise out of it. Closing before that leaves it wrapped, under the tree. */
  var openT = [];
  // each task's present has its own wrapping colours in the opening box
  var PCOL = [["#A92E3E", "#E4C57A"], ["#216B45", "#E4C57A"], ["#D8B76A", "#A92E3E"], ["#2E5E8C", "#F3E2B6"], ["#F3E2B6", "#A92E3E"], ["#7A2E5C", "#E4C57A"], ["#C2512E", "#FFF8ED"], ["#1F4D3A", "#E4C57A"]];
  function pcol(t) { var a = allTasks(), i = a.indexOf(t); return PCOL[(i < 0 ? 0 : i) % PCOL.length]; }
  function openPresent(id, now) {
    var t = task(id); if (!t || !S.done[id] || S.opened[id]) return;
    if (XM.unpoint) XM.unpoint();
    var wrapEl = C.root.querySelector(".xc-open"), ov = wrapEl.querySelector(".xc-ob"), wrap = S.deco.wrap || "wrap-classic", col = pcol(t);
    openT.forEach(clearTimeout); openT = [];
    ov.innerHTML = '<div class="xm-ph"><h3>' + esc(t.name) + '</h3><button type="button" class="xm-px xc-ox" aria-label="Close">' + X_IC + "</button></div>" +
      '<div class="xc-ostage"><div class="xc-gift xc-gift-' + wrap + '" style="--g1:' + col[0] + ";--g2:" + col[1] + '"><i class="xc-lid"></i><i class="xc-box"></i><i class="xc-rib"></i><i class="xc-bow"></i><i class="xc-paper l"></i><i class="xc-paper r"></i></div>' +
      '<div class="xc-reveal" hidden><p class="xc-rk">You unwrapped</p><div class="xc-ritems"></div>' +
      '<p class="xc-rsub">Added to My decorations.</p><div class="xc-racts"><button type="button" class="xc-btn xc-use">Put it on the tree</button><button type="button" class="xc-btn xc-done">Close</button></div></div>' +
      '<p class="xc-owait">Finished! Your present is ready.</p><button type="button" class="xc-go">' + giftIcon() + "Open present</button></div>";
    wrapEl.hidden = false; ov.classList.remove("xc-o1", "xc-o2", "xc-o3", "xc-shake"); void ov.offsetWidth;
    ov.classList.add("xc-o1");
    var got = null, logs = 0;
    var reveal = function () {
      openT.forEach(clearTimeout); openT = [];
      ov.classList.add("xc-o3"); ov.querySelector(".xc-reveal").hidden = false;
      try { ov.querySelector(".xc-use").focus({ preventScroll: true }); } catch (e) {}
    };
    // the one press that opens it: the rewards are given here, once
    var go = function () {
      // (H15) another tab or device may have opened it a moment ago: join their copy first, so it is never opened twice
      // (a daily present would otherwise hand out a second, different decoration and two more logs)
      if (!got) absorb();
      if (got || S.opened[id]) { if (!got) { closeOpen(); XM.toast("<span>This present was already opened.</span>"); } return; }
      S.opened[id] = Date.now();
      if (t.daily || t.play) { var nx = DAILY_GIFTS.filter(function (k) { return !S.unlocked[k]; })[0]; got = nx ? [nx] : []; addLogs(2); }
      else got = t.gifts.slice();
      got.forEach(function (g) { S.unlocked[g] = S.unlocked[g] || 1; });
      var o = opened();
      if (o >= GLOW_AT && !S.unlocked["orn-glow"]) { S.unlocked["orn-glow"] = 1; got.push("orn-glow"); }
      if (o >= TASKS.length && !S.unlocked["top-snake"]) { S.unlocked["top-snake"] = 1; got.push("top-snake"); S.celebrate = 1; }
      save(); paint(); renderTree(); setTimeout(function () { evaluate(); }, 0);
      ov.querySelector(".xc-ritems").innerHTML = got.map(function (g, k) { return '<div class="xc-ritem" style="--k:' + k + '">' + thumb(g) + "<b>" + esc(ITEMS[g].name) + "</b><small>" + CATS.filter(function (c) { return c[0] === ITEMS[g].cat; })[0][2] + "</small></div>"; }).join("") +
        "";
      if (!got.length) { ov.querySelector(".xc-use").hidden = true; ov.querySelector(".xc-rsub").textContent = "You have every decoration already - well done!"; }
      else if (got.every(function (g) { return ITEMS[g].cat === "colour"; })) { ov.querySelector(".xc-use").textContent = "Colour my baubles"; if (!S.deco.baubles || S.deco.baubles === "baubles-none") ov.querySelector(".xc-use").hidden = true; }
      var b = ov.querySelector(".xc-go"); b.hidden = true; ov.querySelector(".xc-owait").hidden = true;
      if (RM.matches || D.documentElement.classList.contains("sl-calm")) { ov.classList.add("xc-o2"); reveal(); return; }
      var slow = window.XM_CABIN_SLOW || 1;
      ov.classList.add("xc-shake");
      openT.push(setTimeout(function () { ov.classList.remove("xc-shake"); ov.classList.add("xc-o2"); }, 720 * slow));
      openT.push(setTimeout(reveal, 1500 * slow));
    };
    ov.querySelector(".xc-go").onclick = go;
    ov.querySelector(".xc-ox").onclick = closeOpen; wrapEl.querySelector(".xm-panel-bg").onclick = closeOpen;
    ov.querySelector(".xc-done").onclick = closeOpen;
    ov.querySelector(".xc-use").onclick = function () {
      (got || []).forEach(function (g) {
        var c = ITEMS[g].cat;
        if (c === "ornament") { if (S.orns.indexOf(g) < 0) { S.orns.push(g); if (S.orns.length > MAX_ORN) S.orns.shift(); } }
        else if (c === "colour") { if (S.deco.baubles && S.deco.baubles !== "baubles-none" && colOf(S.deco.baubles) !== ITEMS[g].c) { S.col[S.deco.baubles] = ITEMS[g].c; bump("col"); bump("bcol"); } }
        else S.deco[c] = g;
      });
      save(); renderTree(); closeOpen();
    };
    if (now) go(); else try { ov.querySelector(".xc-go").focus({ preventScroll: true }); } catch (e) {}
  }
  function closeOpen() {
    openT.forEach(clearTimeout); openT = [];
    var w = C.root.querySelector(".xc-open"); w.hidden = true; w.querySelector(".xc-ob").innerHTML = "";
    if (S.celebrate) { S.celebrate = 0; save(); celebrate(); }
  }
  function celebrate() {
    S.deco.topper = "top-snake"; S.topSet = 1; save(); renderTree();
    XM.toast('<span aria-hidden="true">' + SPARK_IC.replace("<svg ", '<svg width="22" height="22" ') + "</span><span><b>The Christmas collection is complete!</b> The gold snake topper is yours - it is on your tree now.</span>", "", null, 8000);
  }

  /* ---------------- the Cabin in real-time 3D (8 Dec 2026) ----------------
     Eduardo: "I WANT HIGH-QUALITY, STYLIZED 3D GAME GRAPHICS ... SMOOTH CAMERA MOVEMENT ... SIMPLE INTERACTIONS".
     The room is now a real 3D scene (tools/christmas/cabin3d.js on three.js, loaded only when the Cabin opens): you
     arrive outside the snowy cabin, go in through its door, and can look round (drag / swipe, or the arrow keys) and
     move between a few good places to look from (Room, Tree, Fireplace, Presents). The presents, tree, fireplace,
     stockings and Advent board are pressed in the 3D room itself; the page's own buttons stay over them (moved with the
     camera) for the keyboard and screen readers. Opening today's present: the camera comes close, then three taps (or
     tugs) - each one shakes it (with a soft rattle) and tears the paper a bit more - then its lid comes off and the
     Advent calendar shows the reward (the very same claim, events/advent.js). Without WebGL the 2D room is used. */
  var G3 = null, G3P = null, G3FAIL = false, INTRO_SEEN = false, TUG = null, pauseT = 0, EGG_D = 99, EGG_KEY = "sl-egg-countdown-present";
  function glOk() { try { var c = D.createElement("canvas"); return !window.XM_CABIN_2D && !!window.WebGLRenderingContext && !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } }
  function modUrl(n) { return new URL(n, new URL(XM.asset("cabin3d.js"), location.href)).href; }
  // a decoration's own drawing (the same as in "Decorate the tree") as a picture for the 3D tree
  function ornImage(k) {
    ensureDefs();
    var svg = thumb(k); if (!svg) return null;
    var defs = (D.getElementById("xc-defs") || {}).innerHTML || "";
    svg = svg.replace('<svg class="xc-th" viewBox="0 0 40 40" aria-hidden="true">', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="160" height="160">' + defs);
    return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  }
  function deco3d() {
    var d = S.deco, lc = LIGHTC[d.lights] || LIGHTC["lights-warm"];
    var orns = (S.orns || []).filter(function (k) { return ORN[k] && have(k); }), list = [];
    var nO = orns.length ? Math.min(14, Math.max(orns.length * 2, 6)) : 0;
    for (var i = 0; i < nO; i++) list.push(orns[i % orns.length]);
    var bc = d.baubles === "baubles-none" ? [] : d.baubles ? baubleCols(d.baubles).map(function (c) { return PAL[c] ? PAL[c][0] : c; }) : null;   // (v7.05) none chosen yet: null = the room's own baubles; "No baubles": []
    return { lights: lc, twinkle: d.lights === "lights-gold" || d.lights === "lights-ice", baubles: bc, frost: d.baubles === "baubles-frost",
      ribbon: d.ribbon === "ribbon-gold" ? "gold" : d.ribbon === "ribbon-red" ? "red" : null, orns: list,
      topper: d.topper && have(d.topper) ? d.topper : "top-starlet", stocking: d.stocking || "stock-plain" };
  }
  function host3() { return C.root.querySelector(".xc-prs"); }
  function calm() { return RM.matches || D.documentElement.classList.contains("sl-calm"); }
  function fallback2d() {
    G3FAIL = true; if (!C.root) return;
    C.root.classList.remove("xc-3d", "xc-3d-wait");
    var img = C.root.querySelector(".xc-pic"); if (img && !img.getAttribute("src")) img.src = img.getAttribute("data-src");
    host3()._k = ""; renderGifts();
    if (SURPRISE_NOW) { SURPRISE_NOW = false; eggFallback(); }
  }
  // (v6.98) a device that was too slow for the 3D room (or has only a software renderer) goes straight to the simple
  // 2D Cabin next time, where every present opens the same way; "Try 3D" (or a different device) asks again
  var LITE_KEY = "sl-cabin-lite";
  function liteSaved() { try { return localStorage.getItem(LITE_KEY) === "1" && !window.XM_CABIN_3D && window.XM_CABIN_QUALITY == null; } catch (e) { return false; } }
  function liteMode(save) {
    if (save) try { localStorage.setItem(LITE_KEY, "1"); } catch (e) {}
    if (G3) { try { G3.dispose(); } catch (e) {} G3 = null; }
    G3P = null; fallback2d();
    var n = C.root && C.root.querySelector(".xc-lite"); if (n) n.hidden = false;
  }
  function try3d() {
    try { localStorage.removeItem(LITE_KEY); } catch (e) {}
    window.XM_CABIN_3D = 1; G3FAIL = false; C.lite = false; INTRO_SEEN = true;
    var n = C.root.querySelector(".xc-lite"); if (n) n.hidden = true;
    start3d();
  }
  function start3d() {
    var r = C.root;
    r.querySelector(".xc-lite-go").onclick = try3d;
    if (G3FAIL) { fallback2d(); if (liteSaved() || C.lite) { var ln = r.querySelector(".xc-lite"); if (ln) ln.hidden = false; } return; }
    if (G3) { G3.start(); G3.resize(); pauseLoop(); place3d(); if (!INTRO_SEEN) intro(); else endIntroSurprise(); return; }
    if (!glOk()) { fallback2d(); return; }
    if (liteSaved()) { C.lite = true; liteMode(false); return; }
    r.classList.add("xc-3d", "xc-3d-wait"); window.__xcBusy = 1;   // (v7.05) the page's snow rests until the room is in
    if (!G3P) {
      var imp; try { imp = new Function("u", "return import(u)"); } catch (e) { fallback2d(); return; }
      G3P = Promise.all([imp(modUrl("../species/3d/three.module.min.js")), imp(modUrl("cabin3d.js"))]).then(function (m) {
        G3 = m[1].create(m[0], r.querySelector(".xc-gl"), {
          day: isDay(), reduced: calm, ornImage: ornImage, logo: new URL("favicon.svg", location.href).href,
          quality: window.XM_CABIN_QUALITY, fixedQuality: window.XM_CABIN_QUALITY != null, step: window.XM_CABIN_STEP,
          onPick: pick3, onHover: function (k, id) { hov3(k, id); }, onCamera: function () { follow3d(); place3dSoon(); }, onView: paintViews,
          onExplore: function (on) { if (C.root) C.root.classList.toggle("xc-exploring", on); camUi(); }, fullscreen: function () { return !!(C.root && C.root.classList.contains("xc-fs")); },
          isTugging: function (d) { return !!TUG && TUG.d === d; }, force3d: !!window.XM_CABIN_3D
        });
        // (v6.98) the presents and the tree's decorations go in first, then everything is made ready for the
        // entrance (shaders, textures, a timed frame) while "Lighting the fire..." shows - nothing is compiled on the way in
        renderTree(); host3()._k = ""; renderGifts();
        // (cabin2) the first visit shows the snowy cabin outside as soon as that much is ready, with a small progress
        // hint, while the room inside is made ready behind it - no long wait on a dark spinner
        var lb = r.querySelector(".xc-load span"), pv = !INTRO_SEEN && !calm();
        return G3.prepare({ preview: pv,
          onPreview: function () { if (C.root.hidden) return; r.classList.remove("xc-3d-wait"); r.classList.add("xc-3d-warm"); if (lb) lb.textContent = "Warming up the cabin…"; G3.start(); pauseLoop(); },
          onProgress: function (k) { if (lb && r.classList.contains("xc-3d-warm")) lb.textContent = "Warming up the cabin… " + Math.min(99, Math.round(k * 100)) + "%"; }
        }).then(function (info) { r.classList.remove("xc-3d-warm"); if (lb) lb.textContent = "Lighting the fire…"; window.__cabinPrep = info; if (info && info.lite) { C.lite = true; throw new Error("lite"); } return G3; });
      });
      G3P.catch(function () {});
      (function (P) { P.then(function () { P.ok = true; }, function () { P.ok = true; }); })(G3P);
    }
    G3P.then(function () {
      r.classList.remove("xc-3d-wait");
      renderTree(); host3()._k = ""; renderGifts(); G3.start(); pauseLoop();
      if (C.root.hidden) { G3.stop(); window.__xcBusy = 0; return; }
      if (!INTRO_SEEN) intro(); else { window.__xcBusy = 0; G3.enter(false); place3d(); endIntroSurprise(); }
    }, function () { r.classList.remove("xc-3d-warm"); window.__xcBusy = 0; if (C.lite) liteMode(true); else fallback2d(); });
  }
  // the entrance (the first time the Cabin opens on this page): outside, up the path, through the door, the room
  function intro() {
    INTRO_SEEN = true;
    var r = C.root, sk = r.querySelector(".xc-skip");
    C.intro = !calm(); r.classList.toggle("xc-intro", C.intro); sk.hidden = !C.intro;
    G3.enter(C.intro).then(endIntro);
    if (!C.intro) endIntro(true);
  }
  function endIntro(force) {
    window.__xcBusy = 0;
    if (!C.intro && force !== true) return; C.intro = false;
    var r = C.root; r.classList.remove("xc-intro"); r.querySelector(".xc-skip").hidden = true; place3d();
    var h = r.querySelector(".xc-hint3d"), seen = 0; try { seen = sessionStorage.getItem("sl-cabin-hint3d"); sessionStorage.setItem("sl-cabin-hint3d", "1"); } catch (e) {}
    if (!seen) { h.hidden = false; h.classList.remove("off"); setTimeout(function () { h.classList.add("off"); setTimeout(function () { h.hidden = true; }, 700); }, 5200); }
    endIntroSurprise();
  }
  function skipIntro() { if (!C.intro || !G3) return; G3.skip(); endIntro(); }
  // the camera's places; a view button shows which one you are at
  function goView(n) { if (!G3) return Promise.resolve(); if (SNK_ID) snakeCard(null); if (TUG && n !== "gift:" + TUG.d) cancelTug(false); if (C.intro) skipIntro(); return G3.view(n); }
  function paintViews(n) {
    if (!C.root) return;
    [].forEach.call(C.root.querySelectorAll(".xc-vw[data-view]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-view") === n)); });
    // (P18 cabinux) the place's own action: decorate at the tree, warm up the fire at the fireplace, open today's present
    // at the presents (only when it is waiting)
    var info = n === "presents" ? giftStates() : null, hero = info && info.list.filter(function (g) { return g.hero; })[0];
    var lab = n === "tree" ? "Decorate the tree" : n === "stockings" ? "Change the stockings" : n === "fire" ? "Warm up the fire" : hero && hero.st === "open" ? "Open today's present" : "";
    var cx = C.root.querySelector(".xc-ctx"), ic = n === "fire" ? VW_IC.fire : n === "presents" ? GIFT_IC : n === "tree" || n === "stockings" ? SPARK_IC.replace("<svg ", '<svg width="18" height="18" ') : "";
    cx.hidden = !lab; cx.innerHTML = lab ? ic + "<span>" + lab + "</span>" : ""; cx.setAttribute("data-act", n);
    setTimeout(camUi, 30);
  }
  function ctxGo() {
    var n = C.root.querySelector(".xc-ctx").getAttribute("data-act");
    if (n === "fire") { warmFire(); return; }
    if (n === "presents") { var info = giftStates(), hero = info && info.list.filter(function (g) { return g.hero; })[0], el = hero && C.root.querySelector('.xc-pr[data-day="' + hero.d + '"]'); if (el) giftAct(el, "button"); return; }
    showDlg("decos");
  }
  /* (P18 cabinux) the camera's buttons: Reset view shows only when you have looked away (turned, tilted or zoomed);
     the zoom buttons dim at their ends */
  function camUi() {
    if (!G3 || !C.root) return;
    var L = G3.look(), zr = G3.zoomRange(), r = C.root;
    r.querySelector(".xc-reset").hidden = !L.away;
    r.classList.toggle("xc-far", !!L.far);   // looking well away from the place: its own action steps aside
    r.querySelector(".xc-zin").disabled = L.tz <= zr[0] + 1e-3; r.querySelector(".xc-zout").disabled = L.tz >= zr[1] - 1e-3;
  }
  // every frame the camera moves: the gift tag and the hover label follow the thing exactly (a transform only, no layout)
  var occT = 0, TAGSEEN = true, camUiT = 0;
  function follow3d() {
    if (!G3 || !C.root || C.root.hidden) return;
    var r = C.root, tg = r.querySelector(".xc-gtag");
    if (tg && !tg.hidden) {
      var d = +tg.getAttribute("data-day"), pt = TAGSEEN && G3.labelPoint("gift", d), sp = pt && G3.screenOf(pt, -4);
      if (sp) { tg.style.transform = "translate3d(" + sp.x.toFixed(1) + "px," + sp.y.toFixed(1) + "px,0)"; tg.classList.remove("is-off"); } else tg.classList.add("is-off");
    }
    if (C.hov) hov3(C.hov[0], C.hov[1], true, true);
    if (SNK_ID) snakeFollow();
    if (!camUiT) camUiT = setTimeout(function () { camUiT = 0; camUi(); }, 200);
  }
  // keep the page's own buttons over the 3D things (keyboard focus rings, labels, the "Today" tag, the mantel shelf)
  var HUNT3 = [[-3.6, .05, -1.2], [4.5, 1.25, .6], [3.95, .5, -3.3], [-4.2, .05, .9], [-4.6, .05, -3.5], [-.6, .05, 1.6], [2.3, .7, .55], [-4.7, .1, -2.4], [1.0, .05, -3.6], [.05, 2.95, -3.85], [-1.9, .05, -3.6], [3.5, 1.0, -.3]];
  // (while the camera moves, the page's own buttons follow a few times a second, not every frame: they are
  // invisible in 3D, there for the keyboard and screen readers, and moving them makes the browser lay the page out)
  var placeT = 0;
  function place3dSoon() { if (!placeT) placeT = setTimeout(function () { placeT = 0; place3d(); }, 160); }
  function place3d() {
    if (!G3 || !C.root || C.root.hidden) return;
    var r = C.root, set = function (el, b) { if (!b) { el.style.visibility = "hidden"; return; } el.style.visibility = ""; el.style.left = b.x + "px"; el.style.top = b.y + "px"; el.style.width = Math.max(8, b.w) + "px"; el.style.height = Math.max(8, b.h) + "px"; };
    [].forEach.call(r.querySelectorAll(".xc-pr"), function (el) { set(el, G3.project("gift", el.hasAttribute("data-egg") ? EGG_D : +el.getAttribute("data-day"))); });
    var sv = r.querySelector(".xc-hots"), W = G3.size()[0] || 1, H = G3.size()[1] || 1;
    sv.setAttribute("viewBox", "0 0 " + W + " " + H);
    [].forEach.call(sv.querySelectorAll(".xc-hot"), function (h) { var b = G3.project(h.getAttribute("data-hot")); h.setAttribute("points", b ? [b.x, b.y, b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.x, b.y + b.h].map(function (v) { return v.toFixed(1); }).join(" ") : ""); });
    // (P18 cabinux) a label shows only where its thing can really be seen: not behind the camera, not through a wall,
    // the tree or the furniture (a ray from the camera to it, against the room's solid things)
    var m = G3.project("mantel"), me = r.querySelector(".xc-mantel"); if (m && G3.seen("mantel")) set(me, { x: m.x, y: m.y - m.h * .2, w: m.w, h: m.h }); else set(me, null);
    [].forEach.call(r.querySelectorAll(".xc-hunt .xt-hid"), function (el, i) { var q = HUNT3[i % HUNT3.length], pt = G3.projectPoint(q[0], q[1], q[2]); if (!pt || pt.x < -20 || pt.y < -20 || pt.x > W + 20 || pt.y > H + 20 || G3.hidden(q[0], q[1] + .08, q[2])) { el.style.visibility = "hidden"; return; } el.style.visibility = ""; el.style.left = pt.x + "px"; el.style.top = pt.y + "px"; });
    paintTag();
    if (C.hov) hov3(C.hov[0], C.hov[1], true);
  }
  // the small label by the thing under the mouse (or keyboard focus); the 3D room draws its soft outline
  function giftWord(d) {
    if (d === EGG_D) return eggOpened() ? "Your countdown surprise" : "A surprise present!";
    var info = giftStates(), g = info && info.list[d - 1]; if (!g) return "";
    return g.st === "open" ? "Open today's present" : g.st === "claimed" ? "Day " + d + " · see your reward" : g.st === "missed" ? "Day " + d + " · missed" : g.st === "reserved" ? "Day " + d + " · reserved" : "Day " + d + " · opens on its day";
  }
  function hov3(k, id, keep, fast) {
    var r = C.root; if (!r) return;
    if (!keep) C.hov = k ? [k, id] : null;
    if (!fast) Object.keys(HOT).forEach(function (h) { r.classList.toggle("xc-h-" + h, !!k && h === k); });
    var p = r.querySelector(".xc-prompt");
    // (P18 cabinux) not over today's present (its tag says it), not for a thing that can't be seen, not while dragging
    var tg = r.querySelector(".xc-gtag");
    if (!k || k === "none" || C.intro || (TUG && k === "gift") || r.classList.contains("xc-exploring") || (k === "gift" && tg && !tg.hidden && +tg.getAttribute("data-day") === +id)) { p.classList.remove("on"); return; }
    var lp = G3 && G3.labelPoint(k, id), sp = lp && G3.screenOf(lp, 0); if (!sp || (!fast && !G3.seen(k, id))) { p.classList.remove("on"); return; }
    if (k === "snake" && SNK_ID === id) { p.classList.remove("on"); return; }   // (its card is open)
    if (!fast) p.textContent = k === "gift" ? giftWord(+id) : k === "snake" ? ((G3.snakeInfo(id) || {}).name || "") : HOT[k] ? HOT[k].label : "";
    p.classList.remove("xc-pr-below"); p.style.left = "0"; p.style.top = "0"; p.style.transform = "translate3d(" + sp.x.toFixed(1) + "px," + Math.max(34, sp.y - 6).toFixed(1) + "px,0) translate(-50%,-100%)"; p.classList.add("on");
  }
  /* (P18 cabinux) a snake's info card: its name, its scientific name, a fact, its species page (the app's own link)
     and View in 3D when the 3D viewer has that species. Beside the snake's head on a big screen (it follows the
     camera), a sheet at the bottom on a phone. */
  var SNK_ID = null, SNK_3D = null;
  function snakeSci(id) { var w = String(id).split("-"); return w.length < 2 ? "" : w[0].charAt(0).toUpperCase() + w[0].slice(1) + " " + w.slice(1).join(" "); }
  function snakeUrl(id) {
    var u = window.SL_SP_PAGE_URL && window.SL_SP_PAGE_URL(id); if (u) return u;
    if (window.claude && window.claude.use) return "https://snakelist.com/species/" + id;
    return "species/" + id + (location.protocol === "https:" && location.hostname.indexOf("snakelist.com") >= 0 ? "" : ".html");
  }
  function snakeCard(id, focusBack) {
    var r = C.root; if (!r || !G3) return;
    var c = r.querySelector(".xc-snk"), info = id && G3.snakeInfo(id);
    if (!info) { if (!SNK_ID) return; SNK_ID = null; c.hidden = true; c.classList.remove("on"); if (focusBack) { var st = r.querySelector(".xc-stage"); if (st && st.focus) st.focus({ preventScroll: true }); } return; }
    SNK_ID = id; C.hov = null; r.querySelector(".xc-prompt").classList.remove("on");
    c.querySelector(".xc-snk-n").textContent = info.name; c.querySelector(".xc-snk-s").textContent = snakeSci(id); c.querySelector(".xc-snk-f").textContent = info.fact || "";
    var a = c.querySelector(".xc-snk-pg"), inC = !!(window.claude && window.claude.use);
    a.href = snakeUrl(id); a.setAttribute("aria-label", "Open the " + info.name + "'s SnakeList page");
    if (inC) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
    var b3 = c.querySelector(".xc-snk-3d"); b3.hidden = true; SNK_3D = null;
    if (window.SL_3D_FOR && window.SL_3D && window.SL_3D.panel) window.SL_3D_FOR(snakeSci(id)).then(function (m) { if (SNK_ID === id && m) { SNK_3D = m; b3.hidden = false; b3.setAttribute("aria-label", "View the " + info.name + " in 3D"); } }).catch(function () {});
    c.hidden = false; c.style.transform = ""; c._wh = null;
    snakeFollow(); void c.offsetWidth; c.classList.add("on");   // (a reflow, then the fade in: no frame to wait for)
  }
  function snake3d(btn) {
    if (!SNK_ID || !SNK_3D || !window.SL_3D || !window.SL_3D.panel) return;
    var nm = (G3.snakeInfo(SNK_ID) || {}).name || "";
    if (fsOn()) { try { (D.exitFullscreen || D.webkitExitFullscreen).call(D); } catch (e) {} }   // (the 3D viewer opens over the page, not in the room's full screen)
    window.SL_3D.panel(SNK_3D, btn, nm);
  }
  function snakeFollow() {
    var r = C.root, c = r && r.querySelector(".xc-snk"); if (!c || c.hidden || !G3) return;
    var st = r.querySelector(".xc-stage"), W = st.clientWidth, H = st.clientHeight, op = c.offsetParent; if (!op) return;
    // (the card's box is the scene, which can be wider than the stage it is cropped to: everything is measured from the stage)
    if (op.scrollLeft || op.scrollTop) { op.scrollLeft = 0; op.scrollTop = 0; }   // (lead p18: older browsers without overflow: clip)
    var sr = st.getBoundingClientRect(), pr = op.getBoundingClientRect(), cr = G3.canvas.getBoundingClientRect();
    if (W <= 760 || H <= 460) {   // (a phone: a sheet at the bottom of the room)
      c.classList.add("is-sheet"); c.style.transform = "";
      c.style.left = (sr.left - pr.left + 10).toFixed(1) + "px"; c.style.right = (pr.right - sr.right + 10).toFixed(1) + "px"; c.style.bottom = (pr.bottom - sr.bottom + 10).toFixed(1) + "px";
      return;
    }
    c.classList.remove("is-sheet"); c.style.left = c.style.right = c.style.bottom = "";
    if (!c._wh) c._wh = [c.offsetWidth, c.offsetHeight];
    var pt = G3.labelPoint("snake", SNK_ID), sp = pt && G3.screenOf(pt, 0);
    if (!sp) { c.classList.add("is-lost"); return; }   // (turned away: it stays where it was, without its pointer)
    c.classList.remove("is-lost");
    var ox = cr.left - sr.left, oy = cr.top - sr.top, ax = sp.x + ox, ay = sp.y + oy;   // (the head, in the stage)
    var w = c._wh[0], h = c._wh[1], x = Math.max(10, Math.min(W - w - 10, ax - w / 2)), y = ay - h - 22, below = y < 56;
    if (below) y = Math.min(H - h - 70, ay + 26);
    c.classList.toggle("is-below", below);
    c.style.setProperty("--px", Math.max(18, Math.min(w - 18, ax - x)).toFixed(0) + "px");
    x += sr.left - pr.left; y += sr.top - pr.top;
    c.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
  }
  /* (P18 cabinux) the gift tag on today's present: what it says, and whether it can be seen (checked a few times a
     second; follow3d moves it every frame) */
  function paintTag() {
    var r = C.root; if (!r || !G3) return;
    var tg = r.querySelector(".xc-gtag"), info = giftStates(), hero = info && info.list.filter(function (g) { return g.hero; })[0];
    var st = hero && (hero.d === UNWRAP ? "open" : hero.st);
    var txt = !hero ? null : st === "open" ? ["Today", "Tap to open"] : st === "claimed" ? ["Opened", "See your reward"] : info.trusted && info.today < 1 ? ["1 December", "Opens soon"] : null;
    var busy = !!(TUG && TUG.d === (hero && hero.d)) || (UNWRAP && hero && UNWRAP === hero.d);
    if (!txt || busy || C.intro) { tg.hidden = true; return; }
    tg.hidden = false; tg.setAttribute("data-day", hero.d); tg.classList.toggle("is-open", st === "open");
    if (tg.querySelector("b").textContent !== txt[0]) { tg.querySelector("b").textContent = txt[0]; tg.querySelector("small").textContent = txt[1]; }
    tg.setAttribute("aria-label", giftLabel(hero, info));
    TAGSEEN = G3.seen("gift", hero.d);
    follow3d();
  }
  // something pressed in the 3D room
  function pick3(kind, id, how) {
    if (!C.root || C.root.hidden) return;
    if (C.intro) { skipIntro(); return; }
    // (P18 cabinux) a snake: its info card; anything else (or the empty room) closes it
    if (kind === "snake") { if (TUG) cancelTug(false); snakeCard(SNK_ID === id ? null : id); return; }
    if (SNK_ID) snakeCard(null);
    if (kind === "gift") {
      if (+id === EGG_D) { eggAct(); return; }
      var el = C.root.querySelector('.xc-pr[data-day="' + id + '"]'); if (el) giftAct(el, how); return;
    }
    if (TUG) cancelTug(false);
    if (HOT[kind]) hotAct(kind);
  }
  // the render loop rests while a panel covers the room (or the tab is hidden)
  function pauseLoop() {
    clearInterval(pauseT);
    pauseT = setInterval(function () {
      if (!G3 || !C.root) return;
      var cover = D.hidden || C.root.hidden || !!C.root.querySelector(".xm-panel-wrap:not([hidden])") || (!!D.querySelector(".sl-ev-reveal, #sl-ev-adv") && !BUSY) || !!D.querySelector(".sl3d-bd");   // (P18 cabinux: and while a snake's 3D viewer is open over it)
      G3.pause(cover);
    }, 400);
  }

  /* ---- opening a present: three taps or tugs ---- */
  function tugGift(d, egg) {
    if (BUSY) return;
    var r = C.root;
    if (!TUG || TUG.d !== d) { if (TUG) cancelTug(false); TUG = { d: d, n: 0, egg: !!egg }; G3.view("gift:" + d); }
    TUG.n++; G3.tug(d, TUG.n); sfx(TUG.n >= 3 ? "rip" : "shake");
    var el = egg ? r.querySelector(".xc-pr[data-egg]") : r.querySelector('.xc-pr[data-day="' + d + '"]'); if (el) el.classList.add("is-tugging");
    paintTug();
    if (TUG.n < 3) return;
    var t = TUG; TUG = null; paintTug();
    if (t.egg) { eggOpen(); return; }
    var a = adv(); if (!a) return;
    BUSY = 1;
    var pre = function () {
      UNWRAP = d; var e = r.querySelector('.xc-pr[data-day="' + d + '"]'); if (e) e.classList.add("is-unwrapping");
      // (P18 cabinux) never wait on the animation for ever (a paused or covered room still goes on to the reward)
      return Promise.race([G3.unwrap(d), new Promise(function (res) { setTimeout(res, window.XM_CABIN_STEP ? 30000 : 3200); })]);   // (a fixed test step: frame by frame, slower in real time)
    };
    var done = function () { BUSY = 0; UNWRAP = 0; r.classList.remove("xc-opening"); host3()._k = ""; renderGifts(); paint(); G3.resetGift(d); setTimeout(easeBack, 700); };
    // (v6.99) once the reward has been looked at and closed, the camera eases back to the room's view
    var easeBack = function () {
      if (!G3 || !C.root || C.root.hidden) return;
      if (document.querySelector(".sl-ev-reveal") || BUSY) { setTimeout(easeBack, 400); return; }
      if (!TUG && G3.viewName() === "gift:" + d) G3.view("main");
    };
    // (P18 cabinux) kept looking wrapped from the start: the calendar redraws everything as soon as the claim is saved -
    // before pre() runs - and that redraw used to swap the present for its opened box at once, so the unwrapping (bow,
    // lid, light) was never seen
    UNWRAP = d; r.classList.add("xc-opening");   // (the dock stays out of the picture while it unwraps)
    if (a.A.door) a.A.door(d, pre).then(done, done); else { a.A.open(); done(); }
  }
  /* (P18 cabinux) Shake: a gentle shake and a soft jingle (only with SnakeList's sounds on) - it does not count towards
     opening. Unwrap: the remaining tugs at once - the very same claim as the third tap (tugGift), so a present can
     never be claimed twice */
  function shakeGift() { if (!TUG || BUSY || !G3) return; G3.tug(TUG.d, TUG.n, true); sfx("jingle"); }
  function unwrapNow() { if (!TUG || BUSY || !G3) return; TUG.n = Math.max(TUG.n, 2); tugGift(TUG.d, TUG.egg); }
  function paintTug() {
    var r = C.root; if (!r) return;
    var bar = r.querySelector(".xc-tugbar"), v = r.querySelector(".xc-views");
    bar.hidden = !TUG; v.hidden = !!TUG; r.querySelector(".xc-dock").hidden = !!TUG;   // (P18 cabinux)
    paintTag();
    if (!TUG) return;
    var left = 3 - TUG.n;
    bar.querySelector("b").textContent = left >= 3 ? "Tap the present 3 times to open it" : left === 2 ? "Shake! 2 more taps to open it" : "One more tap!";
    [].forEach.call(bar.querySelectorAll(".xc-pips i"), function (p, i) { p.classList.toggle("on", i < TUG.n); });
  }
  function cancelTug(back) {
    if (!TUG) return; var d = TUG.d; TUG = null; paintTug();
    if (C.root) [].forEach.call(C.root.querySelectorAll(".xc-pr.is-tugging"), function (e) { e.classList.remove("is-tugging"); });
    if (G3) { G3.resetGift(d); if (back) G3.view("main"); }
  }
  // the present's sounds, made on the spot (Web Audio): a soft rattle of the box with paper rustling, and on the
  // last tug the paper tearing. Only after a tap, never on their own, and never when SnakeList's sounds are off.
  var ACX = null;
  function sfx(kind) {
    if (window.SL_SOUNDS_ON && !window.SL_SOUNDS_ON()) return;
    try { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ACX = ACX || new AC(); if (ACX.state === "suspended") ACX.resume(); } catch (e) { return; }
    var c = ACX, t = c.currentTime + .01, out = c.createGain(); out.gain.value = .55; out.connect(c.destination);
    var noise = function (dur) { var n = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; var s = c.createBufferSource(); s.buffer = b; return s; };
    var env = function (g, at, peak, len) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + len); };
    try {
      if (kind === "jingle") {
        // (P18 cabinux) a soft sleigh-bell jingle: a few small bells (two sine partials each), quiet, quickly fading
        for (var j = 0; j < 6; j++) {
          var at2 = t + j * .055 + Math.random() * .03, f0 = [1568, 1760, 2093, 1976, 2349, 1865][j];
          [1, 2.76].forEach(function (m2, mi) { var o2 = c.createOscillator(), g4 = c.createGain(); o2.type = "sine"; o2.frequency.setValueAtTime(f0 * m2, at2); env(g4, at2, mi ? .025 : .07, mi ? .18 : .45); o2.connect(g4); g4.connect(out); o2.start(at2); o2.stop(at2 + .5); });
        }
        var s3 = noise(.25), bp3 = c.createBiquadFilter(), g5 = c.createGain(); bp3.type = "bandpass"; bp3.frequency.value = 5200; bp3.Q.value = .9; env(g5, t, .05, .22); s3.connect(bp3); bp3.connect(g5); g5.connect(out); s3.start(t); s3.stop(t + .26);
      } else if (kind === "shake") {
        for (var i = 0; i < 5; i++) {
          var at = t + i * .085 + Math.random() * .02;
          var o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(150 + Math.random() * 70, at); o.frequency.exponentialRampToValueAtTime(70, at + .08);
          env(g, at, .32, .1); o.connect(g); g.connect(out); o.start(at); o.stop(at + .12);
          var s = noise(.07), bp = c.createBiquadFilter(), g2 = c.createGain(); bp.type = "bandpass"; bp.frequency.value = 2200 + Math.random() * 1800; bp.Q.value = .8;
          env(g2, at, .2, .07); s.connect(bp); bp.connect(g2); g2.connect(out); s.start(at); s.stop(at + .08);
        }
      } else {
        var s2 = noise(.5), f = c.createBiquadFilter(), g3 = c.createGain(); f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3800, t + .4);
        g3.gain.setValueAtTime(0, t); g3.gain.linearRampToValueAtTime(.32, t + .03); g3.gain.setValueAtTime(.3, t + .3); g3.gain.exponentialRampToValueAtTime(.001, t + .5);
        s2.connect(f); f.connect(g3); g3.connect(out); s2.start(t); s2.stop(t + .52);
      }
      XM.lastSfx = kind;
    } catch (e) {}
  }

  /* ---- the countdown's surprise present (an easter egg: pressing the present piles in the Events window brings you
     here - events/countdown.js sets sessionStorage "sl-cabin-surprise" and sends "sl:cabin-surprise"). One gold
     present on the rug, opened like the others (three taps); inside, a little gold snake figurine that stays beside
     its box (localStorage "sl-egg-countdown-present" = the day it was opened). Only a decoration: it never touches the
     Advent calendar, its rewards, streaks or skips. ---- */
  var SURPRISE = false, SURPRISE_NOW = false;
  function eggOpened() { try { return !!localStorage.getItem(EGG_KEY); } catch (e) { return false; } }
  function eggState() { return eggOpened() ? "opened" : SURPRISE ? "waiting" : ""; }
  function surpriseCheck() {
    var f = null; try { f = sessionStorage.getItem("sl-cabin-surprise"); if (f) sessionStorage.removeItem("sl-cabin-surprise"); } catch (e) {}
    if (f !== "countdown") return;
    if (eggOpened()) { SURPRISE_NOW = true; } else { SURPRISE = true; SURPRISE_NOW = true; }
    if (C.root && !C.root.hidden) { host3()._k = ""; renderGifts(); if (G3 && !C.intro) endIntroSurprise(); else if (G3FAIL) fallback2d(); }
  }
  function endIntroSurprise() { if (SURPRISE_NOW && G3 && eggState()) { SURPRISE_NOW = false; setTimeout(function () { goView("gift:" + EGG_D); }, 250); } }
  window.addEventListener("sl:cabin-surprise", function () { try { sessionStorage.setItem("sl-cabin-surprise", "countdown"); } catch (e) {} if (C.root && !C.root.hidden) surpriseCheck(); });
  function eggAct() {
    if (!G3) return;
    if (eggOpened()) { G3.view("gift:" + EGG_D); XM.toast("<span><b>Your countdown surprise</b> - the little gold snake stays here in your Cabin.</span>", "", null, 4500); return; }
    tugGift(EGG_D, true);
  }
  function eggOpen() {
    try { localStorage.setItem(EGG_KEY, new Date().toISOString().slice(0, 10)); } catch (e) {}
    try { if (window.SL_EGGS && typeof window.SL_EGGS.found === "function") window.SL_EGGS.found("countdown-present"); } catch (e) {}
    SURPRISE = false;
    var fin = function () { if (C.root) { host3()._k = ""; renderGifts(); } XM.toast('<span aria-hidden="true">' + SPARK_IC.replace("<svg ", '<svg width="22" height="22" ') + "</span><span><b>You found a secret present!</b> A little gold snake from the countdown - it stays beside its box in your Cabin.</span>", "", null, 7000); };
    if (G3) G3.unwrap(EGG_D).then(fin); else fin();
  }
  function eggFallback() {
    if (eggOpened()) return;
    XM.toast("<span><b>A surprise present from the countdown!</b></span>", "Open it", function () { eggOpen(); }, 9000);
  }
  // full screen: the whole page goes full screen and the Cabin fills it (so the calendar and its reward, which open
  // over the page, still show); where a browser can't (iPhone), the Cabin just fills the window
  function fsOn() { return !!(D.fullscreenElement || D.webkitFullscreenElement); }
  function toggleFull() {
    var r = C.root; if (!r) return;
    var on = !r.classList.contains("xc-fs");
    r.classList.toggle("xc-fs", on); D.documentElement.classList.toggle("xc-fs-on", on);
    var de = D.documentElement;
    try {
      if (on && !fsOn()) { var rq = de.requestFullscreen || de.webkitRequestFullscreen; if (rq) { var pr = rq.call(de); if (pr && pr.catch) pr.catch(function () {}); } }
      else if (!on && fsOn()) { var ex = D.exitFullscreen || D.webkitExitFullscreen; if (ex) { var p2 = ex.call(D); if (p2 && p2.catch) p2.catch(function () {}); } }
    } catch (e) {}
    var b = r.querySelector(".xc-full"); b.setAttribute("aria-pressed", String(on)); b.querySelector("span").textContent = on ? "Exit full screen" : "Full screen";
    if (G3) setTimeout(function () { G3.resize(); place3d(); }, 60);
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (ev) { D.addEventListener(ev, function () { if (!fsOn() && C.root && C.root.classList.contains("xc-fs")) toggleFull(); }); });

  /* ---------------- the tab ---------------- */
  var PRE = false;
  function preload() {
    if (PRE) return; PRE = true;
    if (glOk()) { [modUrl("../species/3d/three.module.min.js"), modUrl("cabin3d.js")].forEach(function (u) { var l = D.createElement("link"); l.rel = "modulepreload"; l.href = u; D.head.appendChild(l); }); return; }
    ["xmas-cabin.webp", "xmas-cabin-gifts.webp"].forEach(function (f) { var i = new Image(); i.decoding = "async"; i.src = XM.asset(f); });
  }
  function tabBtn() {
    var g = D.getElementById("tab-guide"); if (!g || D.getElementById("tab-cabin")) return !!g;
    var b = D.createElement("button"); b.className = "tab-btn xm-tab-cabin"; b.id = "tab-cabin"; b.type = "button";
    b.innerHTML = treeIcon() + " Christmas Cabin";
    g.parentNode.insertBefore(b, g.nextSibling);
    b.addEventListener("click", function () { openCabin(false); });
    b.addEventListener("pointerenter", preload); b.addEventListener("focus", preload); b.addEventListener("touchstart", preload, { passive: true });
    g.parentNode.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest(".tab-btn"); if (t && t.id !== "tab-cabin") closeCabin(); });
    window.addEventListener("popstate", function () { var q = new URLSearchParams(location.search).get("tab"); if (q === "cabin") openCabin(false); else closeCabin(); });
    return true;
  }
  // the Advent rewards you chose to show stand on the mantel (events/advent.js draws them; it adds no button here)
  function mountAdvent() {
    var EV = window.SL_EVENTS; if (!C.root || !EV || !EV.cabin || !EV.cabin.mount || C.mounted) return;
    C.mounted = true; EV.cabin.mount({ bar: null, stage: C.root.querySelector(".xc-mantel") });
  }
  var mountT = 0, giftT = 0, LOOKED = false;
  function openCabin(push) {
    clearTimeout(freeT); freeT = 0;
    // SnakeList under the opening photo is drawn only a few seconds after the photo comes to rest (content-visibility:
    // hidden until then); a Cabin opened before that (?tab=cabin, the tutorial) could not be seen, focused or pressed
    var draw = function () { if (window.__introUnhide && (window.SL_INTRO_ON ? window.SL_INTRO_ON() : D.querySelector(".sl-root.intro-on")) && C.root && !C.root.hidden) try { window.__introUnhide(); } catch (e) {} };
    var fresh = !C.root || C.root.hidden || !C.root.isConnected;
    var r = build();
    if (window.__introDone) setTimeout(draw, 0); else D.addEventListener("sl-intro-done", draw, { once: true });
    if (!r.isConnected) { var tabs = D.querySelector(".tabs"); tabs.parentNode.insertBefore(r, tabs.nextSibling); }
    r.hidden = false; D.body.classList.add("xm-cabin-on");
    var b = D.getElementById("tab-cabin"); if (b) { b.classList.add("xm-active"); b.setAttribute("aria-current", "page"); }
    if (push && new URLSearchParams(location.search).get("tab") !== "cabin") { var u = new URL(location.href); u.searchParams.set("tab", "cabin"); try { history.pushState({ slTab: "cabin" }, "", u.pathname + u.search + u.hash); } catch (e) {} }
    mountAdvent(); clearInterval(mountT); mountT = setInterval(function () { mountAdvent(); if (C.mounted || !C.root || C.root.hidden) clearInterval(mountT); }, 1000);
    if (hookAdvent()) syncAdvent(true);
    plusCheck(true); setDay(); clearInterval(dayT); dayT = setInterval(setDay, 60000);
    // the presents follow the calendar (a door opened in the calendar panel, a new day, the server's time arriving)
    clearInterval(giftT); giftT = setInterval(function () { if (C.root && !C.root.hidden && !D.hidden) { renderGifts(); var p = C.root.querySelector(".xc-prog"), tx = progressText(); if (p.textContent !== tx) p.textContent = tx; } }, 1500);
    evaluate(true); renderTree(); renderHunt(); paint();
    surpriseCheck(); start3d();
    // (old Advent doors' "Look around your Cabin" task: being here is enough now - there is no camera to drag)
    if (!LOOKED) { LOOKED = true; bump("look"); }
    if (fresh) {
      // on a narrow screen the room is wider than the screen: start with the presents and the tree in the middle
      var st = r.querySelector(".xc-stage");
      requestAnimationFrame(function () { if (!G3 && st.scrollWidth > st.clientWidth + 4) st.scrollLeft = Math.max(0, st.scrollWidth * (690 / UW) - st.clientWidth / 2); });
      r.classList.remove("xc-in"); void r.offsetWidth; r.classList.add("xc-in");
    }
    var tabs2 = D.querySelector(".tabs"); if (tabs2 && push) tabs2.scrollIntoView({ block: "start", behavior: RM.matches ? "auto" : "smooth" });
  }
  var freeT = 0;
  function free3d() {
    freeT = 0; if (C.root && !C.root.hidden) return;   // (opened again meanwhile)
    if (G3P && !G3P.ok) { freeT = setTimeout(free3d, 5000); return; }   // (still being made: let it finish first)
    if (G3) { try { G3.dispose(); } catch (e) {} G3 = null; }
    G3P = null; if (C.root) { C.root.classList.remove("xc-3d", "xc-3d-wait", "xc-3d-warm"); var gl = C.root.querySelector(".xc-gl"); if (gl) gl.innerHTML = ""; }
  }
  function closeCabin() {
    if (!C.root || C.root.hidden) return;
    clearInterval(dayT); clearInterval(giftT);
    C.root.hidden = true; D.body.classList.remove("xm-cabin-on"); hideDlgs();
    cancelTug(false); if (G3) G3.stop(); clearInterval(pauseT); window.__xcBusy = 0;
    // (P0 memory, 27 Dec 2026: the 3D room used to stay in memory - its WebGL context, textures and scene, 100+ MB - for as
    // long as the page was open. Now it is let go once the Cabin has been closed for a little while; popping out and back in
    // quickly still finds it ready, and coming back later builds it again without the entrance)
    clearTimeout(freeT); if (G3 || G3P) freeT = setTimeout(free3d, window.XM_CABIN_FREE_MS != null ? window.XM_CABIN_FREE_MS : 20000);
    if (C.root.classList.contains("xc-fs")) toggleFull();
    var b = D.getElementById("tab-cabin"); if (b) { b.classList.remove("xm-active"); b.removeAttribute("aria-current"); }
    if (XM.audio && FIRE_MINE) { FIRE_MINE = false; XM.audio.setFire(false); }
  }
  XM.cabin = { open: openCabin, close: closeCabin, state: function () { return S; }, evaluate: evaluate, tasks: TASKS, items: ITEMS, allTasks: allTasks, layout: function () { return C.lastLayout || []; },
    showTasks: function () { build(); showDlg("tasks"); }, showDecos: function () { build(); showDlg("decos"); }, seePresent: seePresent, how: how,
    recommend: recommend, plusPicker: plusPicker, gifts: giftStates,
    // (H15, for tools/christmas/tasks.js) the Cabin's counters (they only go up; joined with the account), a task's row,
    // and opening a finished task's present (the one-press opening, given once)
    cnt: cnt, mark: function (k, v) { absorb(); v = +v || 1; if (cnt(k) >= v) return false; S.cnt[k] = v; save(); setTimeout(function () { evaluate(true); }, 0); return cnt(k) >= v; },
    taskRow: taskRow, giftIcon: giftIcon,
    openPresent: function (id) { var t = task(id); if (!t) return; openCabin(true); setTimeout(function () { if (S.done[id] && !S.opened[id]) openPresent(id); else seePresent(id); }, 420); },
    setDay: function (d) { setDay(d); }, full: toggleFull, cam: function () { return G3 ? G3.camera() : null; }, resetView: function () { goView("main"); },
    // (the 3D room, for tests and the page) a point on the screen where a thing really is on top; the 3D API once loaded
    point: function (kind, id) { return G3 ? G3.pointOf(kind, id) : null; }, three: function () { return G3; }, ready: function () { return G3P || Promise.reject(new Error("not started")); } };

  function start() {
    hooks();
    if (XM.kind !== "xm-app") return;
    var tries = 0;
    (function t() { if (!tabBtn() && tries++ < 40) setTimeout(t, 250); else if (new URLSearchParams(location.search).get("tab") === "cabin") {
      (function w(n) { if (!window.__introDone && D.getElementById("intro") && n < 40) { setTimeout(function () { w(n + 1); }, 300); return; } openCabin(false); })(0); } })();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
