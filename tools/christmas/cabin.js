/* SnakeList - Christmas preview: the Christmas Cabin (a tab beside the Species Checklist) and its tasks.
   Only ever runs inside the preview (xmas.js is only loaded with the Christmas switch on). Everything is saved in
   this browser under keys starting "sl-xmas-cabin-"; presents, rewards and decorations stay earned for good.
   The task progress comes from things people really do in SnakeList: the app's own quiz counters (sl-quiz-rounds,
   sl-quiz-correct - the same numbers the Achievements use), the species pages and species boxes opened, the
   Compare panel, the 3D viewer and the Want to see / seen lists. Nothing here changes how SnakeList itself works.
   The room itself is a picture painted at build time (xmas-cabin.webp, plus the nearest furniture in
   xmas-cabin-fg.webp and the outside of the cabin for the entrance in xmas-cabin-out[-day].webp - all from
   tools/christmas_cabin_art.py); the living parts - fire, lights, snow outside, the tree's decorations, stockings,
   presents, logs, the collection cabinet - are drawn over it at the places in XM_ART.cabin. */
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
    if (C.svg) { renderTree(); paint(); }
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
    if (ch) { save(); if (C.svg) { renderTree(); paint(); } }
  }
  window.addEventListener("sl-xmas-cabin-synced", absorb);
  window.addEventListener("storage", function (e) { if (e.key === KEY && e.newValue) absorb(); });
  function num(k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }
  var esc = XM.esc || function (s) { return String(s); };

  /* ---------------- rewards: every one can be put on the tree ---------------- */
  var ITEMS = {
    "top-none":      { cat: "topper",   name: "No topper", free: true },
    "top-star":      { cat: "topper",   name: "Golden star" },
    "top-snake":     { cat: "topper",   name: "Gold snake topper", special: "all" },
    "top-aurora":    { cat: "topper",   name: "Aurora star", advent: 22 },
    "lights-warm":   { cat: "lights",   name: "Warm white lights", free: true },
    "lights-multi":  { cat: "lights",   name: "Coloured lights" },
    "lights-gold":   { cat: "lights",   name: "Twinkling gold lights" },
    "lights-ice":    { cat: "lights",   name: "Icicle-blue lights", advent: 20 },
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
      { k: "logs", name: "Put 2 logs on the fire", goal: 2, how: "fire", f: function (d) { return since(d, "logs", cnt("logs")); } },
      { k: "look", name: "Look around your Cabin", goal: 1, how: "look", note: "drag the room to see more of it", f: function (d) { return since(d, "look", cnt("look")); } },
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
    XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span>Congrats! You finished the <b>" + esc(t.name) + "</b> task!</span>", "See present", function () {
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

  /* ---------------- the scene ----------------
     4 Dec 2026: the room is built in layers so the cabin stays smooth (also in full screen) - the painted room is a
     plain picture (<img>), the moving things (fire, fairy lights, snow at the window, mistletoe) are one light SVG layer
     on their own, the fire's warm light is a CSS gradient that only changes its opacity, and everything you can touch
     (decorations, presents, stockings, the tree, the fire, the log basket) is the top SVG layer, which hardly ever
     repaints. No SVG blur filters on anything that moves. All of it sits in one "camera" (.xc-cam) that you can move to
     look around the room. */
  var C = { root: null, svg: null, l1: null, cam: null };
  /* H13 (5 Dec 2026): the room is a wide panorama - x from -300 to 1300 (the old 1000 x 600 view is its middle, so every
     place things are drawn keeps its coordinates), y from 0 to 600. ROOM = [x, y, width, height]. */
  var ROOM = ART.room || [0, 0, 1000, 600], RW = ROOM[2], CABR = ART.cab || null;
  function px(x) { return ((x - ROOM[0]) / RW * 100).toFixed(4); }
  // the tip of a pine branch drawn over an ornament's hook, so every ornament hangs from a branch (not in the air)
  var TWIGS = {};
  function twig(y) {
    if (TWIGS[y]) return TWIGS[y];
    var n = { "#163d26": "", "#22573a": "", "#2f7048": "" }, cs = Object.keys(n), r = 3;
    for (var x = -11; x <= 11; x += 1.6) {
      var yy = y + 1 - x * .09 + (x * x) * .006;
      for (var k = -1; k <= 1; k += 2) { r = (r * 9301 + 49297) % 233280; var q = r / 233280;
        n[cs[Math.floor(q * 3)]] += "M" + x.toFixed(1) + " " + yy.toFixed(1) + "l" + (2.6 + q * 1.6).toFixed(1) + " " + (k * (2.4 + q * 2)).toFixed(1); }
    }
    return (TWIGS[y] = '<g class="xc-twig" aria-hidden="true"><path d="M-12 ' + (y + 2) + "Q0 " + (y - 1) + " 12 " + (y - 1) + '" stroke="#3a2a18" stroke-width="1.4" fill="none"/>' +
      cs.map(function (c) { return '<path d="' + n[c] + '" stroke="' + c + '" stroke-width="1.5" stroke-linecap="round" fill="none"/>'; }).join("") + "</g>");
  }
  // a part of the room you can touch: an invisible hit area, the soft light on it on hover / focus / press,
  // and a small label saying what it does
  function hot(k, label, d, lx, ly) {
    var vis = label.replace(/^The fire: /, ""), w; vis = vis.charAt(0).toUpperCase() + vis.slice(1); w = vis.length * 7.4 + 22;
    return '<g class="xc-hot xc-hot-' + k + '" data-hot="' + k + '" role="button" tabindex="0" aria-label="' + esc(label) + '">' +
      '<path class="xc-hotarea" d="' + d + '"/><path class="xc-hotsheen" d="' + d + '"/><path class="xc-hotline" d="' + d + '"/>' +
      '<g class="xc-hotlab" transform="translate(' + lx + " " + ly + ')"><rect x="' + (-w / 2) + '" y="-13" width="' + w + '" height="26" rx="13"/><text y="5" text-anchor="middle">' + esc(vis) + "</text></g></g>";
  }
  /* the mistletoe (Eduardo, 4 Dec 2026: "better, more Christmassy"): a full sprig hanging from the ceiling beam on a red
     velvet ribbon with a bow - forked stems, pairs of rounded olive-green leaves with a light midrib, and clusters of
     glossy, pearly white berries. Beside the tree's top, never over the topper. It sways very slowly. */
  var MX = 566;
  function mistletoe() {
    var leaf = function (x, y, a, L, W, c) {
      return '<g transform="translate(' + x + " " + y + ") rotate(" + a + ')"><path d="M0 0C' + (L * .22) + " " + (-W) + " " + (L * .82) + " " + (-W * 1.1) + " " + L + " 0C" + (L * .82) + " " + (W * 1.1) + " " + (L * .22) + " " + W + ' 0 0Z" fill="url(#xc-mleaf' + c + ')" stroke="#3b5218" stroke-width=".5"/>' +
        '<path d="M1.5 0Q' + (L * .5) + " " + (-W * .12) + " " + (L * .86) + ' 0" stroke="#d7e59a" stroke-width=".6" fill="none" opacity=".75"/><path d="M' + (L * .25) + " " + (-W * .55) + "Q" + (L * .5) + " " + (-W * .9) + " " + (L * .72) + " " + (-W * .62) + '" stroke="#fff" stroke-width=".7" fill="none" opacity=".25"/></g>';
    };
    var berry = function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#xc-mberry)"/><circle cx="' + (x - r * .35).toFixed(1) + '" cy="' + (y - r * .38).toFixed(1) + '" r="' + (r * .3).toFixed(1) + '" fill="#fff"/><circle cx="' + (x + r * .1).toFixed(1) + '" cy="' + (y + r * .55).toFixed(1) + '" r="' + (r * .16).toFixed(1) + '" fill="#6a5a3a" opacity=".55"/>'; };
    var y0 = 86, s = "";
    // stems
    s += '<path d="M0 ' + y0 + "V" + (y0 + 8) + "M0 " + (y0 + 6) + "Q-6 " + (y0 + 10) + " -14 " + (y0 + 16) + "M0 " + (y0 + 6) + "Q6 " + (y0 + 10) + " 14 " + (y0 + 16) + "M0 " + (y0 + 8) + "Q1 " + (y0 + 14) + " 0 " + (y0 + 21) + '" stroke="#6f8a33" stroke-width="2" fill="none" stroke-linecap="round"/>';
    // leaves (the back pair first)
    [[-14, y0 + 16, 205, 19, 4.6, 2], [14, y0 + 16, -25, 19, 4.6, 2], [0, y0 + 21, 112, 18, 4.4, 1], [0, y0 + 21, 68, 18, 4.4, 1], [-14, y0 + 16, 148, 21, 5, 1], [14, y0 + 16, 32, 21, 5, 1],
     [-3, y0 + 7, 176, 15, 3.8, 2], [3, y0 + 7, 4, 15, 3.8, 2]].forEach(function (q) { s += leaf(q[0], q[1], q[2], q[3], q[4], q[5]); });
    // berries in little clusters where the stems fork
    [[-14, y0 + 17, 3], [-11, y0 + 19.5, 2.6], [-16.6, y0 + 19.8, 2.4], [14, y0 + 17, 3], [11.2, y0 + 19.6, 2.6], [16.6, y0 + 19.8, 2.4], [0, y0 + 22, 3.1], [-2.8, y0 + 24.6, 2.5], [2.9, y0 + 24.4, 2.6], [0, y0 + 9, 2.4], [-2.4, y0 + 11, 2.1], [2.4, y0 + 11, 2.1]]
      .forEach(function (b) { s += berry(b[0], b[1], b[2]); });
    // the ribbon from the beam and its bow
    var rib = '<path d="M-1.9 0V' + (y0 - 6) + 'h2.6V0z" fill="#8f1a2a"/><path d="M-1.2 0V' + (y0 - 6) + '" stroke="#c9485a" stroke-width=".5" opacity=".7"/><path d="M0 ' + (y0 - 5) + "c-11-9-18 3-4.6 5.4zM0 " + (y0 - 5) + 'c11-9 18 3 4.6 5.4z" fill="url(#xcg-velvet)" stroke="#5c0a16" stroke-width=".6"/>' +
      '<path d="M-1.4 ' + (y0 - 3) + "l-5 10 2.2-.4 1 2L0 " + (y0 - 1.6) + "zM1.4 " + (y0 - 3) + "l5 10-2.2-.4-1 2L0 " + (y0 - 1.6) + 'z" fill="url(#xcg-velvet)"/><circle cy="' + (y0 - 4.4) + '" r="2.6" fill="#7c1424"/><circle cx="-.7" cy="' + (y0 - 5.1) + '" r=".9" fill="#f3909a" opacity=".6"/>';
    return '<g class="xc-mistle" aria-hidden="true"><g transform="translate(' + MX + ' 38) scale(1.32) translate(0 -38)">' + rib + s + "</g></g>";
  }
  var MDEFS = '<linearGradient id="xc-mleaf1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5f7d2a"/><stop offset=".55" stop-color="#8fae4a"/><stop offset="1" stop-color="#a9c25e"/></linearGradient>' +
    '<linearGradient id="xc-mleaf2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a6521"/><stop offset=".6" stop-color="#6f8f35"/><stop offset="1" stop-color="#86a446"/></linearGradient>' +
    '<radialGradient id="xc-mberry" cx=".4" cy=".36" r=".64"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#f6f3e6"/><stop offset=".85" stop-color="#d9d2b6"/><stop offset="1" stop-color="#b9b090"/></radialGradient>';
  /* the view through the window by day (the painted room shows it by night): set by this device's own clock - day from
     7:00 to 16:59, night otherwise (Eduardo, 4 Dec 2026) */
  function windowDay() {
    var pine = function (x, base, h, col) {
      var w = h * .42, t = '<rect x="' + (x - h * .035).toFixed(1) + '" y="' + (base - h * .12).toFixed(1) + '" width="' + (h * .07).toFixed(1) + '" height="' + (h * .14).toFixed(1) + '" fill="#3b2a1d"/>';
      for (var k = 0; k < 4; k++) { var yy = base - h * .1 - k * h * .21, ww = w * (1 - k * .2);
        t += '<path d="M' + (x - ww).toFixed(1) + " " + yy.toFixed(1) + "L" + x.toFixed(1) + " " + (yy - h * .34).toFixed(1) + "L" + (x + ww).toFixed(1) + " " + yy.toFixed(1) + 'Z" fill="' + col + '"/>' +
          '<path d="M' + (x - ww * .7).toFixed(1) + " " + (yy - h * .06).toFixed(1) + "Q" + (x - ww * .2).toFixed(1) + " " + (yy - h * .18).toFixed(1) + " " + x.toFixed(1) + " " + (yy - h * .3).toFixed(1) + '" stroke="#fff" stroke-width="' + Math.max(.9, h * .035).toFixed(1) + '" fill="none"/>'; }
      return t + '<ellipse cx="' + x + '" cy="' + base + '" rx="' + (h * .26).toFixed(1) + '" ry="' + (h * .05).toFixed(1) + '" fill="#eaf2fc"/>';
    };
    var hill = function (y0, amp, ph) { var d = "M100 330V"; for (var x = 100; x <= 340; x += 6) d += (x > 100 ? "L" + x + " " : "") + (y0 + amp * Math.sin(x / 38 + ph)).toFixed(1); return d + "V330Z"; };
    var s = '<g class="xc-daywin" clip-path="url(#xc-wclip)"><rect x="112" y="96" width="210" height="210" fill="url(#xc-dsky)"/>' +
      '<circle cx="276" cy="134" r="46" fill="url(#xc-dsun)"/><circle cx="276" cy="134" r="11" fill="#fffbea"/>' +
      '<g fill="#fff" opacity=".85"><ellipse cx="160" cy="128" rx="26" ry="7"/><ellipse cx="176" cy="122" rx="14" ry="7"/><ellipse cx="240" cy="160" rx="20" ry="5"/></g>' +
      '<path d="M100 236L140 206L176 222L214 192L250 214L284 198L330 226V320H100Z" fill="url(#xc-dfar)"/>' +
      '<path d="M140 206L150 214L158 210L166 216L176 222M214 192L222 200L230 197L240 207L250 214" stroke="#fff" stroke-width="3" fill="none"/>' +
      '<path d="' + hill(252, 6, 1) + '" fill="#f2f7fd"/>';
    [[126, 30], [158, 34], [196, 27], [232, 36], [268, 30], [300, 33]].forEach(function (q) { s += pine(q[0], 252 + 6 * Math.sin(q[0] / 38 + 1) + 2, q[1], "#2f6b4f"); });
    s += '<path d="' + hill(284, 4, 2.2) + '" fill="#ffffff"/>';
    [[138, 55], [212, 50], [292, 58]].forEach(function (q) { s += pine(q[0], 284 + 4 * Math.sin(q[0] / 38 + 2.2) + 2, q[1], "#24583f"); });
    s += '<path d="M112 300Q160 288 220 296T322 292V306H112Z" fill="#fff"/><path d="M130 96L190 96L130 200Z" fill="#fff" opacity=".12"/><path d="M228 96L262 96L228 160Z" fill="#fff" opacity=".1"/>' +
      // the window bars and the frame's shadow, drawn again over the daylight
      '<path d="M112 201H322M217 96V306" stroke="#4a2c15" stroke-width="9"/><path d="M104 88L116 100L116 302L104 314Z" fill="#2a1709" opacity=".85"/></g>';
    return s;
  }
  // H13: the front door's little arched window by day (the painted room shows it by night)
  function doorDay(w) {
    var x0 = w[0], y0 = w[1], x1 = w[2], y1 = w[3], rx = (x1 - x0) / 2;
    return '<g class="xc-daywin"><clipPath id="xc-dwclip"><path d="M' + x0 + " " + y1 + "V" + (y0 + 22) + "A" + rx + " 22 0 0 1 " + x1 + " " + (y0 + 22) + "V" + y1 + 'Z"/></clipPath>' +
      '<g clip-path="url(#xc-dwclip)"><rect x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '" fill="url(#xc-dsky)"/><path d="M' + x0 + " " + (y1 - 18) + "Q" + (x0 + rx) + " " + (y1 - 28) + " " + x1 + " " + (y1 - 16) + "V" + y1 + "H" + x0 + 'Z" fill="#fff"/>' +
      '<path d="M' + (x0 + 10) + " " + (y1 - 18) + 'l8 -24 8 24z" fill="#2f6b4f"/><path d="M' + (x1 - 22) + " " + (y1 - 20) + 'l6 -18 6 18z" fill="#24583f"/></g>' +
      '<path d="M' + (x0 + rx) + " " + y0 + "V" + y1 + "M" + x0 + " " + (y0 + 40) + "H" + x1 + '" stroke="#3b2210" stroke-width="3"/></g>';
  }
  function isDay(d) { var h = (d || new Date()).getHours(); return h >= 7 && h < 17; }
  function scene() {
    var A = ART, W = A.win || [112, 96, 322, 306], f = A.fire || [780, 446], fx = f[0], fy = f[1], i, snow = "", bk = A.basket || [902, 470];
    for (i = 0; i < 46; i++) snow += '<circle class="xc-sn" style="--d:' + (5 + (i * 7) % 6) + "s;--o:-" + ((i * 1.37) % 7).toFixed(2) + "s;--dx:" + (((i * 13) % 9) - 4) + 'px" cx="' + (W[0] + (i * 37.3) % (W[2] - W[0])).toFixed(1) + '" cy="' + (W[1] - 10) + '" r="' + (0.9 + (i % 3) * .55) + '"/>';
    // the moving layer: the view outside and its snow, the fire, the tree's garland and fairy lights, the mistletoe
    // the moving things, each in its own small picture so a flicker repaints only its own corner of the room
    var sv = function (cls, x, y, w, h, body) { return '<svg class="xc-l xc-l-' + cls + '" viewBox="' + [x, y, w, h].join(" ") + '" style="left:' + px(x) + "%;top:" + y / 6 + "%;width:" + (w / RW * 100).toFixed(4) + "%;height:" + h / 6 + '%" aria-hidden="true" focusable="false">' + body + "</svg>"; };
    var l1 = '<svg class="xc-l xc-l-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
      '<clipPath id="xc-wclip"><rect x="' + W[0] + '" y="' + W[1] + '" width="' + (W[2] - W[0]) + '" height="' + (W[3] - W[1]) + '"/></clipPath>' +
      '<linearGradient id="xc-dsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fa8dc"/><stop offset=".6" stop-color="#a9d0f0"/><stop offset="1" stop-color="#e2f0fa"/></linearGradient>' +
      '<radialGradient id="xc-dsun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe6"/><stop offset=".3" stop-color="#fff3c4" stop-opacity=".7"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="xc-dfar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d7e5f4"/><stop offset="1" stop-color="#a7bfdc"/></linearGradient>' +
      '<linearGradient id="xc-flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff6a10"/><stop offset=".45" stop-color="#ffa42a"/><stop offset="1" stop-color="#fff1a8" stop-opacity=".1"/></linearGradient>' +
      '<linearGradient id="xc-flame2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="xc-emb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".95"/><stop offset=".6" stop-color="#ff7a1a" stop-opacity=".45"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xc-fglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>' +
      MDEFS + '</defs></svg>' +
      sv("win", W[0], W[1], W[2] - W[0], W[3] - W[1], windowDay() + '<g class="xc-wsnow" clip-path="url(#xc-wclip)">' + snow + '</g>') +
      sv("fire", fx - 100, fy - 170, 200, 200,
      '<g class="xc-embers"><ellipse cx="' + fx + '" cy="' + (fy - 6) + '" rx="62" ry="11" fill="url(#xc-emb)"/><path d="M' + (fx - 40) + " " + (fy - 9) + "h80M" + (fx - 30) + " " + (fy - 22) + 'l60-8" stroke="#ffb347" stroke-width="2" stroke-dasharray="6 9 3 7" opacity=".85"/></g>' +
      '<g class="xc-fire" transform="translate(' + (fx - 780) + ' ' + (fy - 446) + ')"><ellipse cx="780" cy="410" rx="74" ry="58" fill="url(#xc-fglow)"/>' +
      '<path class="xc-f1" d="M738 446Q730 408 754 384Q752 408 766 416Q764 378 788 356Q786 396 804 408Q810 390 808 378Q830 410 816 446z" fill="url(#xc-flame)"/>' +
      '<path class="xc-f4" d="M756 446Q748 424 760 410Q764 426 772 430Q770 410 782 398Q790 422 798 430Q804 420 806 412Q816 432 806 446z" fill="url(#xc-flame)" opacity=".9"/>' +
      '<path class="xc-f2" d="M752 446Q748 420 764 404Q766 424 778 428Q778 402 794 392Q796 420 804 430Q810 440 800 446z" fill="url(#xc-flame2)"/>' +
      '<path class="xc-f3" d="M764 446Q762 432 772 424Q776 436 784 436Q788 426 796 422Q800 438 792 446z" fill="#fff3c4" opacity=".9"/></g>' +
      '<g class="xc-sparks"></g>') +
      sv("tree", 236, 50, 432, 460, '<g class="xc-ribbon"></g><g class="xc-tlights"></g>') + sv("mist", MX - 70, 0, 140, 160, mistletoe()) +
      // H13: the little window in the front door shows the day too
      (ART.doorwin ? sv("dwin", ART.doorwin[0], ART.doorwin[1], ART.doorwin[2] - ART.doorwin[0], ART.doorwin[3] - ART.doorwin[1], doorDay(ART.doorwin)) : "");
    // the touchable layer: decorations, presents, stockings, logs, and the tree / fire / basket
    var l2 = '<svg class="xc-svg" viewBox="' + [ROOM[0], ROOM[1], ROOM[2], ROOM[3]].join(" ") + '" preserveAspectRatio="none" role="img" aria-label="A log cabin: a Christmas tree, a stone fireplace with stockings, a reading corner with an armchair and a cabinet of your decorations, the front door, and snow outside the window">' +
      '<defs><radialGradient id="xc-pshade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#140a04" stop-opacity=".62"/><stop offset=".6" stop-color="#140a04" stop-opacity=".3"/><stop offset="1" stop-color="#140a04" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="xc-sheen" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE2A0" stop-opacity=".9"/><stop offset="1" stop-color="#FFE2A0" stop-opacity=".25"/></radialGradient></defs>' +
      '<g class="xc-basket-logs" transform="translate(' + bk.join(" ") + ')"></g>' +
      '<g class="xc-tree"><g class="xc-items"></g><g class="xc-topper"></g></g>' +
      '<g class="xc-dpresents" aria-hidden="true"></g>' +
      // things you can touch: the tree (decorations), the fire (a log) and the log basket
      hot("tree", "Decorate the tree", "M" + 452 + " 54L" + 640 + " 470H" + 262 + "Z", 452, 34) +
      hot("fire", "The fire: add a log", "M" + (fx - 86) + " " + (fy + 6) + "V" + (fy - 74) + "Q" + fx + " " + (fy - 130) + " " + (fx + 86) + " " + (fy - 74) + "V" + (fy + 6) + "Z", fx, fy + 36) +
      hot("basket", "The log basket", "M" + (bk[0] - 12) + " " + (bk[1] + 14) + "h112v76h-112Z", bk[0] + 44, bk[1] + 4) +
      // H13: the collectibles cabinet in the reading corner shows what you have earned (pressing it opens My decorations)
      (CABR ? '<g class="xc-collect" aria-hidden="true"></g>' + hot("cabinet", "Your collection: see all your decorations", "M" + CABR[0] + " " + (CABR[1] - 40) + "H" + CABR[2] + "V" + CABR[3] + "H" + CABR[0] + "Z", (CABR[0] + CABR[2]) / 2, CABR[1] - 54) : "") +
      '<g class="xc-stockings"></g><g class="xc-presents"></g>' +
      '</svg>';
    // H13: the room (a wide picture), the moving things, the warm light, the nearest furniture (its own picture, which
    // slides a little faster as you look around), then everything you can touch. .xc-view is what the entrance moves.
    return '<div class="xc-view"><div class="xc-cam"><img class="xc-pic" src="' + XM.asset("xmas-cabin.webp") + '" alt="" width="1600" height="600" decoding="async" draggable="false">' + l1 +
      '<div class="xc-fx xc-fx-fire" aria-hidden="true"></div><div class="xc-fx xc-fx-tree" aria-hidden="true"></div>' +
      '<div class="xc-fg" aria-hidden="true"><img src="' + XM.asset("xmas-cabin-fg.webp") + '" alt="" width="1600" height="600" decoding="async" draggable="false"></div>' + l2 + "</div></div>" +
      '<div class="xc-vig" aria-hidden="true"></div>';
  }

  /* ---------------- decorations on the tree ----------------
     Every decoration is placed by spacing them out (Eduardo, 4 Dec 2026: "decorations must never overlap"): the spots
     are points on the painted tree's branches (christmas_art.cabin_data: lights, baubles, orns); each decoration takes
     the free spot farthest from the ones already hung, whose box is fully inside the tree's outline and clear of every
     other decoration's box (3 units apart at least). The baubles are a little bigger low on the tree, smaller up top. */
  var TREE_X = 452, TREE_TOP = 66, TREE_BASE = 498;
  function halfW(y) { return 10 + (y - TREE_TOP) / (TREE_BASE - TREE_TOP) * 196; }
  var SPOTS = null;
  function spots() {
    if (SPOTS) return SPOTS;
    var all = [].concat(ART.orns || [], ART.baubles || [], ART.lights || []), out = [];
    all.forEach(function (p) { if (!out.some(function (q) { return Math.abs(q[0] - p[0]) < 5 && Math.abs(q[1] - p[1]) < 5; })) out.push([p[0], p[1]]); });
    return (SPOTS = out);
  }
  function ballR(y) { return +(7.6 + Math.max(0, Math.min(1, (y - 110) / 330)) * 3.2).toFixed(1); }
  function itemBox(it, x, y) {
    var w = it.w, h = it.h;
    if (it.kind === "ball") { var r = ballR(y); w = 2 * r; h = 7 + 2 * r; }
    w = Math.max(w, 20);               // the twig over the hook is about 20 wide
    return { x0: x - w / 2, x1: x + w / 2, y0: y - 4, y1: y + h };
  }
  function layout(items) {
    var sp = spots(), used = {}, placed = [];
    items.forEach(function (it) {
      var best = -1, bestS = -1, bestB = null;
      sp.forEach(function (p, i) {
        if (used[i] || p[1] < 104) return;
        var b = itemBox(it, p[0], p[1]);
        if (b.y1 > TREE_BASE - 34) return;
        var hw = halfW((b.y0 + b.y1) / 2) * .93;
        if (b.x0 < TREE_X - hw || b.x1 > TREE_X + hw) return;
        for (var j = 0; j < placed.length; j++) { var o = placed[j].b; if (b.x0 < o.x1 + 3 && b.x1 > o.x0 - 3 && b.y0 < o.y1 + 3 && b.y1 > o.y0 - 3) return; }
        var sc = 1e9; placed.forEach(function (o) { var dx = o.x - p[0], dy = o.y - p[1]; sc = Math.min(sc, dx * dx + dy * dy); });
        if (!placed.length) sc = -p[1] - Math.abs(p[0] - TREE_X);   // the first one: high up, near the middle
        if (sc > bestS || best < 0) { best = i; bestS = sc; bestB = b; }
      });
      if (best >= 0) { used[best] = 1; placed.push({ it: it, x: sp[best][0], y: sp[best][1], b: bestB }); }
    });
    return placed;
  }
  function treeItems() {
    var d = S.deco, out = [], orns = (S.orns || []).filter(function (k) { return ORN[k] && have(k); });
    var nO = orns.length ? Math.min(14, Math.max(orns.length * 2, 6)) : 0, nB = d.baubles && d.baubles !== "baubles-none" ? 12 : 0, nR = d.ribbon === "ribbon-red" ? 6 : 0;
    var bc = nB ? baubleCols(d.baubles) : null, o = 0, b = 0, r = 0;
    // interleaved, so every kind gets its share of good spots all round the tree
    while (o < nO || b < nB || r < nR) {
      if (o < nO) { var k = orns[o % orns.length], bx = OBOX[k] || [28, 30]; out.push({ kind: "orn", k: k, w: bx[0], h: bx[1] }); o++; }
      if (b < nB) { out.push({ kind: "ball", c: bc[b % 2], frost: d.baubles === "baubles-frost" }); b++; }
      if (b < nB) { out.push({ kind: "ball", c: bc[b % 2], frost: d.baubles === "baubles-frost" }); b++; }
      if (r < nR) { out.push({ kind: "bow", w: 26, h: 16 }); r++; }
    }
    return out;
  }
  function renderTree() {
    if (!C.svg) return;
    ensureDefs();
    var d = S.deco, A = ART, l1q = function (s) { return C.l1.querySelector(s); };
    var lc = LIGHTC[d.lights] || LIGHTC["lights-warm"];
    l1q(".xc-ribbon").innerHTML = d.ribbon === "ribbon-gold" ? (A.garland || []).map(function (g) { return '<path d="' + g + '" fill="none" stroke="#8c6a22" stroke-width="7.5" stroke-linecap="round"/><path d="' + g + '" fill="none" stroke="url(#xcm-gold)" stroke-width="5.5" stroke-linecap="round"/><path d="' + g + '" fill="none" stroke="#fff3c4" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1 6" opacity=".9"/>'; }).join("") : "";
    var placed = layout(treeItems());
    placed.sort(function (a, b) { return a.y - b.y; });
    l1q(".xc-tlights").innerHTML = (A.lights || []).map(function (p, i) { if (placed.some(function (q) { return Math.abs(q.x - p[0]) < 15 && p[1] > q.y - 16 && p[1] < q.y + 22; })) return ""; var c = lc[i % lc.length]; return '<g class="xc-tl xc-tl' + (i % 3) + (d.lights === "lights-gold" || d.lights === "lights-ice" ? " xc-tw" : "") + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="8.5" fill="' + c + '" class="xc-lglow"/><ellipse cx="' + p[0] + '" cy="' + (p[1] + .5) + '" rx="3" ry="4" fill="' + c + '" class="xc-lb"/></g>'; }).join("");
    C.lastLayout = placed;
    C.svg.querySelector(".xc-items").innerHTML = placed.map(function (p) {
      var it = p.it, g = it.kind === "ball" ? ball(it.c, ballR(p.y), it.frost, 1) : it.kind === "bow" ? '<g transform="translate(0 6)">' + bow("#A92E3E", "#7c1d2b") + "</g>" : ORN[it.k]();
      return '<g class="xc-it xc-it-' + it.kind + '" data-k="' + (it.k || it.kind) + '" transform="translate(' + p.x + " " + p.y + ')">' + twig(-1) + g + "</g>";
    }).join("");
    var tp = A.top || [452, 62];
    C.svg.querySelector(".xc-topper").innerHTML = d.topper && d.topper !== "top-none" && have(d.topper) ? '<g transform="translate(' + tp[0] + " " + (tp[1] + 6) + ')">' + topperG(d.topper) + "</g>" : "";
    renderStockings(); renderPresents(); renderLogs(); renderCollection(); renderHunt(); lightsOpt();
  }
  /* H13: the treasure hunt (tools/christmas/tasks.js) in the wider room. tasks.js gives each hidden thing a spot in the
     old 1000 x 600 picture (still the middle of the panorama, so its spots stay right); a few of them move out into the
     room's new corners - the top of the cabinet, the armchair, the coat hooks, the bench and the boots by the door - so
     looking around is part of the hunt. The buttons keep tasks.js's own class (.xt-hid), so a tap counts as before. */
  var HUNT = [], HUNT_MOVE = { "40,250": [-130, 62], "82,392": [-60, 505], "950,528": [1140, 590], "935,400": [1240, 392], "868,290": [1252, 262] };
  window.SL_XMAS_CABIN_HUNT = function (items) { HUNT = items || []; renderHunt(); };
  function renderHunt() {
    if (!C.cam) return;
    var lay = C.cam.querySelector(".xc-hunt");
    if (!lay) { lay = D.createElement("div"); lay.className = "xt-hunt xc-hunt"; C.cam.appendChild(lay); }
    lay.innerHTML = HUNT.map(function (o) {
      var at = HUNT_MOVE[o.x + "," + o.y] || [o.x, o.y];
      return '<button type="button" class="xt-hid" data-hid="' + esc(o.id) + '" style="left:' + px(at[0]) + "%;top:" + (at[1] / 6).toFixed(3) + '%" aria-label="Something hidden: ' + esc(o.name) + '">' + o.svg + "</button>";
    }).join("");
  }
  /* H13: the collectibles cabinet - the decorations you have earned (not the ones everyone starts with) stand on its lit
     glass shelves, newest first, three to a shelf; an empty place keeps a little wooden stand for the next one. */
  function renderCollection() {
    var g = C.svg && C.svg.querySelector(".xc-collect"); if (!g || !CABR) return;
    var sh = ART.shelves || [170, 236, 302], x0 = CABR[0] + 12, x1 = CABR[2] - 12, n = 3, cw = (x1 - x0) / n, sz = Math.min(34, cw - 4);
    var got = Object.keys(ITEMS).filter(function (k) { var it = ITEMS[k]; return !it.free && it.cat !== "colour" && have(k); })
      .sort(function (a, b) { return (+S.unlocked[b] || 0) - (+S.unlocked[a] || 0); });
    var out = "";
    sh.forEach(function (y, row) {
      for (var i = 0; i < n; i++) {
        var k = got[row * n + i], cx = x0 + cw * (i + .5);
        if (k) out += '<svg x="' + (cx - sz / 2).toFixed(1) + '" y="' + (y - sz - 1).toFixed(1) + '" width="' + sz + '" height="' + sz + '" viewBox="0 0 40 40" overflow="visible">' + thumb(k).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "") + "</svg>";
        else out += '<path d="M' + (cx - 7).toFixed(1) + " " + y + "l2-5h10l2 5z" + '" fill="#5a3418" opacity=".55"/>';
      }
    });
    // the glass: a soft reflection over the shelves
    out += '<path d="M' + (x0 - 2) + " " + (sh[0] - 62) + "l26 0-26 70zM" + (x0 + 34) + " " + (sh[0] - 62) + "l12 0-40 120v-30z" + '" fill="#fff" opacity=".06"/>';
    g.innerHTML = out;
    var hc = C.svg.querySelector(".xc-hot-cabinet"); if (hc) hc.setAttribute("aria-label", "Your collection: " + got.length + " earned decoration" + (got.length === 1 ? "" : "s") + " - see them all");
  }
  /* the stockings on the mantel: each one you can press. A stocking holds the present of a finished task (the same
     present that waits under the tree - opening it here or there is the same, once); a little wrapped gift peeks out of
     its cuff. An empty one says how to fill it. No present ever comes from a stocking by itself. */
  function renderStockings() {
    if (!C.svg) return;
    var my = (ART.mantel || 300) + 24, w = waiting(), kind = S.deco.stocking;
    C.svg.querySelector(".xc-stockings").innerHTML = (ART.stockings || [684, 742, 818, 876]).map(function (x, i) {
      var t = w[i], peek = t ? '<g class="xc-peek" transform="translate(6 -8) rotate(-9)">' + present(0, 0, 16, 13, S.deco.wrap, pcol(t)) + "</g>" : "";
      return '<g class="xc-stock' + (t ? " xc-full" : "") + '" data-stock="' + i + '" role="button" tabindex="0" aria-label="' + (t ? "Stocking: the present for " + esc(t.name) + " - open it" : "Stocking: empty - finish a Christmas task to fill it") + '">' +
        '<g transform="translate(' + x + " " + my + ') scale(.8)">' + peek + stockingG(kind) + '<rect class="xc-stockhit" x="-18" y="-22" width="56" height="94" fill="#fff" fill-opacity="0"/></g></g>';
    }).join("");
  }
  function stockAct(i) {
    var t = waiting()[i];
    if (t) { openPresent(t.id); return; }
    var nxt = allTasks().filter(function (x) { return !S.done[x.id]; })[0];
    XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span>This stocking is empty for now. " + (nxt ? "Finish a Christmas task - like <b>" + esc(nxt.name) + "</b> - and its present waits here." : "Every task's present has been opened - well done!") + "</span>",
      nxt ? "Christmas tasks" : "", nxt ? function () { showDlg("tasks", { task: nxt.id, html: "Finish a task and its present appears in a stocking and under the tree." }); } : null, 6000);
  }
  /* the presents: one for every task whose present isn't opened yet, each in its own colour, each standing on the floor
     (x, the floor line it stands on, width, height - its bottom edge IS that floor line, so nothing floats). A present
     stays locked (dimmer, a small padlock) until its task is finished; then it can be opened, once.
     4 Dec 2026 (Eduardo: "presents everywhere in the cabin"): under the tree first, then round the room - by the window,
     in front of the hearth, by the log basket - and every spot no task present needs holds a wrapped present just for
     looks. None of the spots touches the tree, the fire, the stockings, the log basket or the buttons. */
  // H13: the room is wider now - the presents also stand by the window seat, the hearth and the front door
  var PRESENT_PTS = [[372, 541, 54, 40], [522, 547, 58, 44], [318, 553, 42, 30], [596, 551, 44, 32], [432, 557, 44, 32], [652, 561, 40, 28], [270, 565, 40, 28], [480, 567, 38, 26],
    [150, 594, 48, 36], [700, 522, 38, 28], [1100, 522, 44, 32], [850, 530, 36, 26], [214, 588, 40, 30], [748, 598, 44, 30], [1040, 566, 40, 28], [806, 597, 40, 28],
    [160, 546, 34, 24], [226, 538, 32, 24], [1276, 502, 30, 22], [-246, 540, 34, 24], [960, 592, 38, 26]];
  var PCOL = [["#A92E3E", "#E4C57A"], ["#216B45", "#E4C57A"], ["#D8B76A", "#A92E3E"], ["#2E5E8C", "#F3E2B6"], ["#F3E2B6", "#A92E3E"], ["#7A2E5C", "#E4C57A"], ["#C2512E", "#FFF8ED"], ["#1F4D3A", "#C9D7E4"]];
  function pcol(t) { var a = allTasks(), i = a.indexOf(t); return PCOL[(i < 0 ? 0 : i) % PCOL.length]; }
  function lockG(x, y) { return '<g class="xc-lock" transform="translate(' + x + " " + y + ')"><circle r="7.2" fill="rgba(18,12,6,.7)" stroke="rgba(255,248,237,.55)" stroke-width="1"/><rect x="-3.4" y="-.8" width="6.8" height="5.4" rx="1" fill="#FFF8ED"/><path d="M-2-.8v-1.7a2 2 0 0 1 4 0v1.7" stroke="#FFF8ED" stroke-width="1.3" fill="none"/></g>'; }
  function shadowG(p) { return '<ellipse class="xc-pshadow" cx="' + p[0] + '" cy="' + (p[1] - 1) + '" rx="' + (p[2] * .66).toFixed(1) + '" ry="' + (4 + p[3] * .08).toFixed(1) + '" fill="url(#xc-pshade)"/>'; }
  function renderPresents() {
    if (!C.svg) return;
    var wrap = S.deco.wrap || "wrap-classic", list = [], tasks = allTasks(), n = 0;
    // main tasks keep their own spot under the tree; the daily ones fill the next free spots
    tasks.forEach(function (t, i) { if (!S.opened[t.id]) { var at = i < TASKS.length ? i : TASKS.length + n++; if (at < PRESENT_PTS.length) list.push({ t: t, at: at, p: PRESENT_PTS[at], c: PCOL[i % PCOL.length] }); } });
    var taken = {}; list.forEach(function (o) { taken[o.at] = 1; });
    var deco = [];
    PRESENT_PTS.forEach(function (p, i) { if (!taken[i]) deco.push({ p: [p[0], p[1], Math.round(p[2] * .86), Math.round(p[3] * .86)], c: PCOL[(i * 3 + 1) % PCOL.length] }); });
    deco.sort(function (a, b) { return a.p[1] - b.p[1]; });
    C.svg.querySelector(".xc-dpresents").innerHTML = deco.map(function (o) { var p = o.p; return '<g class="xc-dp">' + shadowG(p) + present(p[0], p[1] - p[3] / 2, p[2], p[3], wrap, o.c) + "</g>"; }).join("");
    list.sort(function (a, b) { return a.p[1] - b.p[1]; });   // the ones further back first, so the front ones stand in front of them
    C.svg.querySelector(".xc-presents").innerHTML = list.map(function (o) {
      var t = o.t, p = o.p, ready = !!S.done[t.id], cy = p[1] - p[3] / 2;
      return '<g class="xc-present' + (ready ? " xc-ready" : " xc-locked") + (t.daily ? " xc-daily" : "") + '" tabindex="0" role="button" data-task="' + t.id + '" aria-label="' + (ready ? "Open the present for: " : "Locked present - finish the task first: ") + esc(t.name) + '">' +
        shadowG(p) + '<g class="xc-pbody">' + present(p[0], cy, p[2], p[3], wrap, o.c) + "</g>" + (ready ? "" : lockG(p[0] + p[2] / 2 - 4, cy + p[3] / 2 - 9)) + "</g>";
    }).join("");
  }
  function presentAct(g) { var id = g.getAttribute("data-task"); if (S.done[id] && !S.opened[id]) openPresent(id); else lockedPresent(id); }
  // a locked present: to the Christmas tasks, its task marked
  function lockedPresent(id) {
    var t = task(id); if (!t) return;
    showDlg("tasks", { task: t.id, html: "This present is still locked - finish <b>" + esc(t.name) + "</b> to open it." });
  }
  function renderLogs() {
    if (!C.svg) return;
    var n = S.logs || 0, out = "";
    for (var i = 0; i < n; i++) { var row = Math.floor(i / 3), col = i % 3; out += '<g transform="translate(' + (8 + col * 27 + (row % 2) * 12) + " " + (24 - row * 14) + ')"><rect width="30" height="14" rx="7" fill="#6e4628" stroke="#4b2e18"/><ellipse cx="28" cy="7" rx="5" ry="6" fill="#c9a06b" stroke="#4b2e18"/><path d="M27 4.5a3 3 0 1 1 0 5" stroke="#8a6238" fill="none"/></g>'; }
    C.svg.querySelector(".xc-basket-logs").innerHTML = out;
    if (!C.root) return;
    // the count in words, how logs are earned, and a friendly line (not a dead button) when the basket is empty
    var b = C.root.querySelector(".xc-log"), lg = C.root.querySelector(".xc-logs"), h = C.root.querySelector(".xc-loghint");
    if (b) { b.setAttribute("aria-disabled", String(!n)); b.classList.toggle("xc-empty", !n); b.setAttribute("aria-label", n ? "Add a log to the fire (" + n + " left)" : "Add a log - the basket is empty"); }
    if (lg) { lg.querySelector("b").textContent = n; lg.querySelector(".xc-logw").textContent = (n === 1 ? "log" : "logs") + " in the basket" + (n >= LOG_MAX ? " (full)" : ""); }
    if (h) h.innerHTML = n ? "Earn more by answering quiz questions, exploring snakes and finishing Christmas tasks. The basket holds " + LOG_MAX + "."
      : "<b>The basket is empty</b> - the fire keeps burning. Answer a quiz question, explore a snake or finish a Christmas task to collect more logs.";
    var hf = C.svg.querySelector(".xc-hot-fire"); if (hf) hf.setAttribute("aria-label", n ? "The fire: add a log (" + n + " left)" : "The fire: the log basket is empty");
  }
  function lightsOpt() {
    if (!C.root) return;
    C.root.classList.toggle("xc-lights-off", !S.opt.lights);
    C.root.classList.toggle("xc-snow-off", !S.opt.snow);
    [].forEach.call(C.root.querySelectorAll("[data-opt]"), function (b) { b.setAttribute("aria-pressed", String(!!S.opt[b.getAttribute("data-opt")])); });
  }

  /* ---------------- the cabin panel ---------------- */
  function progressText() {
    var o = opened(), all = TASKS.length;
    if (o >= all) return "Tree presents: all " + all + " opened - the Christmas collection is complete!";
    if (o < GLOW_AT) return "Tree presents: " + o + " of " + all + " opened · open " + GLOW_AT + " for a glowing snake ornament";
    return "Tree presents: " + o + " of " + all + " opened · open all " + all + " for the gold snake tree topper";
  }
  var FS_ON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var FS_OFF = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  var X_IC = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var SPARK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" fill="#E4C57A"/><path d="M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="#F3E2B6"/></svg>';
  var LOOK_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3M12 3v18M12 3L9 6M12 3l3 3M12 21l-3-3M12 21l3-3"/></svg>';
  function panel(cls, title, sub) {
    return '<div class="xm-panel-wrap xc-dlg ' + cls + '" role="dialog" aria-modal="true" aria-label="' + title + '" hidden><div class="xm-panel-bg xc-close"></div><div class="xm-panel">' +
      '<div class="xm-ph"><h3>' + title + '</h3><button type="button" class="xm-px xc-close" aria-label="Close">' + X_IC + "</button></div>" + (sub ? '<p class="xc-sub">' + sub + "</p>" : "") + '<div class="xc-body"></div></div></div>';
  }
  var COARSE = window.matchMedia ? matchMedia("(pointer: coarse)") : { matches: false };
  function build() {
    if (C.root) return C.root;
    ensureDefs();
    var r = D.createElement("section"); r.id = "xm-cabin"; r.className = "xc"; r.hidden = true; r.setAttribute("aria-label", "Christmas Cabin");
    // the room: one dark evergreen card holding the scene and, beside it on wide screens (under it on narrow ones),
    // a compact control area in labelled groups - the Cabin's own things, the fire, the room, the sound
    r.innerHTML = '<div class="xc-head"><h2>' + treeIcon() + ' Christmas Cabin</h2></div>' +
      '<div class="xc-room">' +
      '<div class="xc-stage" tabindex="0" role="group" aria-roledescription="room" aria-label="Your Christmas Cabin. Use the arrow keys or drag to look around the room.">' + scene() +
      // H13: look left / right - quiet arrows at the sides of the room (gone at the room's ends)
      '<button type="button" class="xc-look xc-look-l" aria-label="Look left"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="xc-look xc-look-r" aria-label="Look right"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '<div class="xc-tools"><button type="button" class="xc-fs" aria-label="Full screen" aria-pressed="false">' + FS_ON + '</button>' +
      '<button type="button" class="xc-zbtn xc-zin" aria-label="Zoom in">+</button><button type="button" class="xc-zbtn xc-zout" aria-label="Zoom out">−</button>' +
      '<button type="button" class="xc-zbtn xc-reset" aria-label="Reset the view" hidden><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button></div>' +
      '<div class="xc-lookhint" hidden><span class="xc-lh-ic">' + LOOK_IC + '</span><span class="xc-lh-t"></span><button type="button" class="xc-lh-x" aria-label="Got it">' + X_IC + '</button></div>' +
      '<div class="xc-celebrate" hidden></div></div>' +
      '<div class="xc-ctrl">' +
      '<div class="xc-grp xc-grp-main"><p class="xc-gh">In your Cabin</p>' +
      '<div class="xc-new" hidden></div>' +
      '<div class="xc-bar">' +
      '<button type="button" class="xc-btn xc-tasks">' + giftIcon() + '<span>Christmas tasks<small class="xc-bsub">' + TASKS.length + ' presents to earn</small></span><i class="xc-badge" hidden></i></button>' +
      '<button type="button" class="xc-btn xc-decos"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7" fill="#A92E3E"/><rect x="9.5" y="4.5" width="5" height="3" rx="1" fill="#D8B76A"/><circle cx="9.5" cy="11.5" r="2" fill="#fff" opacity=".6"/></svg><span>My decorations<small class="xc-bsub">Decorate the tree</small></span></button>' +
      '</div><p class="xc-prog" aria-live="polite"></p></div>' +
      '<div class="xc-grp xc-grp-fire"><p class="xc-gh">Fireplace</p>' +
      '<div class="xc-fireline"><span class="xc-logs" aria-live="polite"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="9" width="17" height="7" rx="3.5" fill="#7a4d2b" stroke="#4b2e18"/><ellipse cx="18.5" cy="12.5" rx="3" ry="3.5" fill="#d4ab74" stroke="#4b2e18"/></svg><b>0</b> <span class="xc-logw">logs in the basket</span></span>' +
      '<button type="button" class="xc-btn xc-btn-sm xc-log"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-8z" fill="#ff9a3c"/></svg><span>Add a log</span></button></div>' +
      '<p class="xc-note xc-loghint"></p></div>' +
      '<div class="xc-grp xc-grp-room"><p class="xc-gh">The room</p><div class="xc-chips">' +
      '<button type="button" class="xc-btn xc-btn-sm xc-chip" data-opt="lights" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6q9 9 18 0" stroke="currentColor" stroke-width="1.5" fill="none"/><ellipse cx="7" cy="11" rx="2.2" ry="3" fill="#ffd34d"/><ellipse cx="12" cy="12.4" rx="2.2" ry="3" fill="#ff5d5d"/><ellipse cx="17" cy="11" rx="2.2" ry="3" fill="#5dd0ff"/></svg><span>Festive lights</span></button>' +
      '<button type="button" class="xc-btn xc-btn-sm xc-chip" data-opt="snow" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#9cc4e6" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></g></svg><span>Snow outside</span></button>' +
      '</div></div>' +
      '<div class="xc-grp xc-grp-sound"><p class="xc-gh">Sound <small>remembered on this device</small></p><div class="xc-audio"></div></div>' +
      '</div></div>' +
      panel("xc-dlg-tasks", "Christmas tasks", "Each task puts a wrapped present in your Cabin - every present can be opened once. Every Advent door you open brings 3 new tasks.") +
      panel("xc-dlg-decos", "My decorations", "Choose what goes on your tree. Locked ones come in presents - tap one to see how to get it.") +
      panel("xc-dlg-plus", "Your Plus snake", "A SnakeList Plus decoration: choose any snake species and it hangs on your tree in its own colours.") +
      '<div class="xm-panel-wrap xc-open" role="dialog" aria-modal="true" aria-label="Opening a present" hidden><div class="xm-panel-bg"></div><div class="xm-panel xc-ob"></div></div>';
    C.root = r; C.svg = r.querySelector(".xc-svg"); C.l1 = r.querySelector(".xc-cam"); C.cam = r.querySelector(".xc-cam"); C.stage = r.querySelector(".xc-stage"); C.view = r.querySelector(".xc-view");
    if (XM.audio) XM.audio.panel(r.querySelector(".xc-audio"), { dark: true });
    r.querySelector(".xc-tasks").onclick = function () { showDlg("tasks"); };
    r.querySelector(".xc-decos").onclick = function () { showDlg("decos"); };
    r.querySelector(".xc-log").onclick = addLog;
    r.querySelector(".xc-fs").onclick = function () { setFull(!r.classList.contains("xc-full")); };
    r.querySelector(".xc-zin").onclick = function () { zoomBy(1.25); };
    r.querySelector(".xc-zout").onclick = function () { zoomBy(1 / 1.25); };
    r.querySelector(".xc-reset").onclick = function () { resetCam(true); };
    r.querySelector(".xc-lh-x").onclick = function () { lookHint(false, true); };
    r.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest(".xc-close")) { hideDlgs(); return; }
      var op = t.closest("[data-opt]"); if (op) { var k = op.getAttribute("data-opt"); S.opt[k] = !S.opt[k]; save(); lightsOpt(); return; }
      var p = t.closest(".xc-present"); if (p) { presentAct(p); return; }
      var sk = t.closest(".xc-stock"); if (sk) { stockAct(+sk.getAttribute("data-stock")); return; }
      var ht = t.closest(".xc-hot"); if (ht) { hotAct(ht.getAttribute("data-hot")); return; }
      var op2 = t.closest("[data-open-present]"); if (op2) { hideDlgs(); openPresent(op2.getAttribute("data-open-present"), true); return; }
      var sp = t.closest("[data-see-present]"); if (sp) { hideDlgs(); seePresent(sp.getAttribute("data-see-present")); return; }
      var hw = t.closest("[data-how]"); if (hw) { how(hw.getAttribute("data-how"), hw.getAttribute("data-task")); return; }
      var rc = t.closest("[data-rec]"); if (rc) { recommend(); return; }
      var sw = t.closest("[data-col]"); if (sw) { pickCol(sw.getAttribute("data-for"), sw.getAttribute("data-col")); return; }
      var pp = t.closest("[data-plus-pick]"); if (pp) { plusPicker(); return; }
      var ps = t.closest("[data-sp]"); if (ps) { plusChoose(ps); return; }
      var nw = t.closest("[data-new]"); if (nw) { var a = nw.getAttribute("data-new"); if (a === "tasks") showDlg("tasks"); else if (a === "advent" && window.SL_EVENTS && SL_EVENTS.advent) SL_EVENTS.advent.open(); return; }
      var dc = t.closest("[data-deco]"); if (dc) { pickDeco(dc.getAttribute("data-deco")); return; }
    });
    r.addEventListener("keydown", function (e) {
      var p = e.target.closest && e.target.closest(".xc-present");
      var ht2 = e.target.closest && e.target.closest(".xc-hot"), sk2 = e.target.closest && e.target.closest(".xc-stock");
      if (ht2 && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); hotAct(ht2.getAttribute("data-hot")); }
      if (sk2 && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); stockAct(+sk2.getAttribute("data-stock")); }
      if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); presentAct(p); }
      if (e.key === "Escape") { if (!r.querySelector(".xc-open").hidden) { closeOpen(); e.stopPropagation(); } else if (r.querySelector(".xc-dlg:not([hidden])")) { hideDlgs(); e.stopPropagation(); } else if (r.classList.contains("xc-full")) setFull(false); }
    });
    r.querySelector(".xc-dlg-plus .xc-body").addEventListener("input", function (e) { if (e.target.classList.contains("xc-spq")) { clearTimeout(plusPicker.t); plusPicker.t = setTimeout(function () { plusList(e.target.value); }, 120); } });
    camera(); setDay();
    return r;   // (the room is drawn by openCabin, once)
  }

  /* ================ H13 (5 Dec 2026): looking round the room ================
     Eduardo: "the current Cabin is not what I wanted" - you can now really look round a wide room, not just zoom into
     one picture. The room is a panorama (reading corner and cabinet on the left, the tree and fireplace in the middle,
     the front door on the right); the view shows as much of it as the screen's shape allows, as tall as the stage.
     - drag / swipe sideways (or the arrows at the sides, the arrow keys, Shift + wheel, a trackpad's sideways swipe)
       looks left and right; + and - (pinch, Ctrl + wheel) come closer; the round arrow (or a double tap, 0, Home)
       goes back to the first view. An up-and-down swipe on a phone still scrolls the page.
     - the view never goes past the room's edges; it glides to a stop when you let go (a short, soft glide).
     - the nearest furniture (armchair, lamp, boots) slides a little faster than the room (parallax), so the room
       has depth.
     - a decoration, present or stocking reached with the Tab key comes into view by itself.
     The camera is one transform on .xc-cam (the pictures are never re-drawn at a new size while you move). */
  var CAM = { z: 1, x: 0, y: 300 };        // x, y: the room point at the middle of the view; z: how close
  var TGT = { z: 1, x: 0, y: 300 };        // where the view is going
  var ZMAX = 2.4, VEL = 0, camRAF = 0, camLast = 0, camEase = 0, SZ = { w: 0, h: 0, s: 1 };
  // the first view: on a wide screen the old view (the tree and the fire), on a narrow one between the tree and the fire
  function homeX() { var w = SZ.w / SZ.s; return w >= 900 ? 500 : w >= 640 ? 560 : 600; }
  function measure() {
    if (!C.stage) return false;
    var w = C.stage.clientWidth, h = C.stage.clientHeight;
    if (!w || !h) return false;
    var s = Math.max(h / ROOM[3], w / RW);
    if (w !== SZ.w || h !== SZ.h || s !== SZ.s) {
      var first = !SZ.w; SZ = { w: w, h: h, s: s };
      C.cam.style.width = (RW * s).toFixed(1) + "px"; C.cam.style.height = (ROOM[3] * s).toFixed(1) + "px";
      if (first) { CAM.x = TGT.x = homeX(); CAM.y = TGT.y = ROOM[3] / 2; }
    }
    return true;
  }
  function clampV(v) {
    var s = SZ.s * v.z, hw = SZ.w / 2 / s, hh = SZ.h / 2 / s;
    v.z = Math.max(1, Math.min(ZMAX, v.z));
    v.x = Math.max(ROOM[0] + hw, Math.min(ROOM[0] + RW - hw, v.x));
    v.y = Math.max(hh, Math.min(ROOM[3] - hh, v.y));
    return v;
  }
  function drawCam() {
    var s = SZ.s * CAM.z, tx = SZ.w / 2 - (CAM.x - ROOM[0]) * s, ty = SZ.h / 2 - CAM.y * s;
    C.cam.style.transform = "translate3d(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px,0) scale(" + CAM.z.toFixed(4) + ")";
    // parallax: the nearest furniture moves 14% more than the room
    var d = (CAM.x - homeX()) * s;
    if (C.fg) C.fg.style.transform = "translate3d(" + (-d * .14 / CAM.z).toFixed(2) + "px,0,0)";
    var b = clampV({ x: -1e9, y: 0, z: CAM.z }).x, e = clampV({ x: 1e9, y: 0, z: CAM.z }).x;
    var atL = CAM.x <= b + 2, atR = CAM.x >= e - 2, home = Math.abs(CAM.x - homeX()) < 4 && CAM.z < 1.01;
    if (atL !== C.atL) { C.atL = atL; C.lookL.classList.toggle("xc-off", atL); C.lookL.tabIndex = atL ? -1 : 0; }
    if (atR !== C.atR) { C.atR = atR; C.lookR.classList.toggle("xc-off", atR); C.lookR.tabIndex = atR ? -1 : 0; }
    if (home !== C.home) { C.home = home; C.resetB.hidden = home; }
    var z = CAM.z > 1.01; if (z !== C.zoomed) { C.zoomed = z; C.root.classList.toggle("xc-zoomed", z); C.zout.disabled = !z; }
    C.zin.disabled = CAM.z >= ZMAX - .01;
  }
  // the view glides to its target: an exponential ease (no bounce), about a quarter of a second
  function camStep(t) {
    camRAF = 0;
    var dt = Math.min(64, camLast ? t - camLast : 16); camLast = t;
    if (VEL && !C.dragging) { TGT.x += VEL * dt; VEL *= Math.pow(.9, dt / 16); if (Math.abs(VEL) < .005) VEL = 0; clampV(TGT); }
    var k = 1 - Math.exp(-dt / (camEase || 85));
    CAM.x += (TGT.x - CAM.x) * k; CAM.y += (TGT.y - CAM.y) * k; CAM.z += (TGT.z - CAM.z) * k;
    var done = !VEL && Math.abs(TGT.x - CAM.x) < .05 && Math.abs(TGT.y - CAM.y) < .05 && Math.abs(TGT.z - CAM.z) < .0005;
    if (done) { CAM.x = TGT.x; CAM.y = TGT.y; CAM.z = TGT.z; camLast = 0; C.root.classList.remove("xc-moving"); }
    drawCam();
    if (!done) camRAF = requestAnimationFrame(camStep);
  }
  function camGo(instant, ease) {
    if (!measure()) return;
    clampV(TGT); camEase = ease || 85;
    if (instant || RM.matches) { if (camRAF) cancelAnimationFrame(camRAF); camRAF = 0; camLast = 0; VEL = 0; CAM.x = TGT.x; CAM.y = TGT.y; CAM.z = TGT.z; drawCam(); return; }
    C.root.classList.add("xc-moving");
    if (!camRAF) camRAF = requestAnimationFrame(camStep);
  }
  function applyCam(smooth) { camGo(!smooth); }
  function panBy(dx) { TGT.x += dx; camGo(false, 130); looked(); }
  function zoomBy(f, cx, cy) {
    if (!measure()) return;
    var z0 = TGT.z, z1 = Math.max(1, Math.min(ZMAX, z0 * f));
    // keep the room point under the fingers / pointer where it is
    if (cx != null) { var s0 = SZ.s * z0, s1 = SZ.s * z1, rx = TGT.x + (cx - SZ.w / 2) / s0, ry = TGT.y + (cy - SZ.h / 2) / s0; TGT.x = rx - (cx - SZ.w / 2) / s1; TGT.y = ry - (cy - SZ.h / 2) / s1; }
    TGT.z = z1; if (z1 <= 1.001) TGT.y = ROOM[3] / 2;
    camGo(cx != null && !!C.pinching, 120); if (z1 > 1.001) looked();
  }
  function resetCam(smooth) { VEL = 0; TGT.x = homeX(); TGT.y = ROOM[3] / 2; TGT.z = 1; camGo(!smooth, 160); }
  var LOOKED = false;
  function looked() { lookHint(false, true); if (!LOOKED) { LOOKED = true; bump("look"); } }
  // bring a room point (a present, a stocking...) into view, if it isn't
  function showPoint(x, y, pad) {
    if (!measure()) return;
    var s = SZ.s * TGT.z, hw = SZ.w / 2 / s, m = (pad || 60);
    if (x - m < TGT.x - hw) TGT.x = x - m + hw; else if (x + m > TGT.x + hw) TGT.x = x + m - hw; else return;
    camGo(false, 150);
  }
  function camera() {
    var st = C.stage, ptrs = {}, start = null, pinch = null, lastTap = 0, hist = [];
    C.fg = st.querySelector(".xc-fg"); C.zin = C.root.querySelector(".xc-zin"); C.zout = C.root.querySelector(".xc-zout"); C.resetB = C.root.querySelector(".xc-reset");
    C.lookL = st.querySelector(".xc-look-l"); C.lookR = st.querySelector(".xc-look-r");
    C.lookL.onclick = function () { panBy(-SZ.w / SZ.s / CAM.z * .45); };
    C.lookR.onclick = function () { panBy(SZ.w / SZ.s / CAM.z * .45); };
    st.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".xc-tools, .xc-lookhint, .xc-celebrate, .xc-look, .xc-entry-skip") || (e.pointerType === "mouse" && e.button !== 0)) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]], r = st.getBoundingClientRect(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: TGT.z, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top }; start = null; C.pinching = true; return; }
      measure(); VEL = 0;
      start = { x: e.clientX, y: e.clientY, cx: TGT.x, cy: TGT.y, id: e.pointerId, moved: false };
      hist = [[e.timeStamp, e.clientX]];
    });
    st.addEventListener("pointermove", function (e) {
      if (!ptrs[e.pointerId]) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch) { var ids = Object.keys(ptrs); if (ids.length < 2) return; var a = ptrs[ids[0]], b = ptrs[ids[1]]; TGT.z = pinch.z; zoomBy(Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d), pinch.cx, pinch.cy); return; }
      if (!start || start.id !== e.pointerId) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.moved) {
        if (Math.abs(dx) + Math.abs(dy) < 7) return;
        // at the first view on a touch screen, an up-and-down swipe is the page scrolling (touch-action: pan-y)
        start.moved = true; C.dragged = true; C.dragging = true;
        try { st.setPointerCapture(e.pointerId); } catch (x) {}
        C.root.classList.add("xc-grab"); looked();
      }
      var s = SZ.s * TGT.z;
      TGT.x = start.cx - dx / s; TGT.y = TGT.z > 1.01 ? start.cy - dy / s : TGT.y;
      clampV(TGT); CAM.x = TGT.x; CAM.y = TGT.y; drawCam();     // the room follows the finger exactly
      hist.push([e.timeStamp, e.clientX]); if (hist.length > 6) hist.shift();
    });
    var up = function (e) {
      delete ptrs[e.pointerId];
      if (Object.keys(ptrs).length < 2) { pinch = null; C.pinching = false; }
      if (start && start.id === e.pointerId) {
        if (!start.moved && e.type === "pointerup") { var t = Date.now(); if (t - lastTap < 320 && !e.target.closest(".xc-present, .xc-stock, .xc-hot")) resetCam(true); lastTap = t; }
        // let go while moving: the view glides on a little and comes softly to rest
        if (start.moved && hist.length > 1 && e.type === "pointerup") {
          var h0 = hist[0], h1 = hist[hist.length - 1], dt = h1[0] - h0[0];
          if (dt > 0 && dt < 160) { VEL = -(h1[1] - h0[1]) / dt / (SZ.s * TGT.z) * .9; VEL = Math.max(-3, Math.min(3, VEL)); camGo(false, 85); }
        }
        start = null; C.dragging = false; C.root.classList.remove("xc-grab");
        setTimeout(function () { C.dragged = false; }, 0);
      }
    };
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up); st.addEventListener("lostpointercapture", function (e) { if (start && start.id === e.pointerId) up(e); });
    // a drag is not a press: the present / stocking / tree under the pointer isn't opened when the view was moved
    st.addEventListener("click", function (e) { if (C.dragged) { e.stopPropagation(); e.preventDefault(); C.dragged = false; } }, true);
    st.addEventListener("wheel", function (e) {
      var r = st.getBoundingClientRect();
      if (e.ctrlKey) { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * .01), e.clientX - r.left, e.clientY - r.top); return; }
      // sideways (a trackpad's sideways swipe, or Shift + wheel) looks round; up and down still scrolls the page
      var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!dx) return;
      e.preventDefault(); measure(); TGT.x += dx / (SZ.s * TGT.z); camGo(false, 70); looked();
    }, { passive: false });
    // the keyboard: on the room itself, the arrows look round, + / - come closer, 0 or Home goes back
    st.addEventListener("keydown", function (e) {
      if (e.target !== st) return;
      var w = SZ.w / SZ.s / TGT.z;
      if (e.key === "ArrowLeft") panBy(-w * .25); else if (e.key === "ArrowRight") panBy(w * .25);
      else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && TGT.z > 1.01) { TGT.y += (e.key === "ArrowUp" ? -1 : 1) * w * .15; camGo(false, 130); }
      else if (e.key === "+" || e.key === "=") zoomBy(1.25); else if (e.key === "-") zoomBy(1 / 1.25);
      else if (e.key === "0" || e.key === "Home") resetCam(true);
      else return;
      e.preventDefault();
    });
    // a thing reached with Tab comes into view by itself
    st.addEventListener("focusin", function (e) {
      // (the browser would scroll the stage itself to show a focused thing - the camera does that instead)
      if (st.scrollLeft || st.scrollTop) { st.scrollLeft = 0; st.scrollTop = 0; }
      var hb = e.target.closest && e.target.closest(".xc-hunt .xt-hid");
      if (hb) { showPoint(ROOM[0] + parseFloat(hb.style.left) / 100 * RW, parseFloat(hb.style.top) / 100 * ROOM[3], 70); return; }
      var t = e.target.closest && e.target.closest(".xc-present, .xc-stock, .xc-hot"); if (!t || !t.getBBox) return;
      try { var b = t.getBBox(), mx = b.x + b.width / 2; if (t.classList.contains("xc-hot-tree")) mx = 452; showPoint(mx, b.y + b.height / 2, Math.min(140, b.width / 2 + 30)); } catch (x) {}
    });
    st.addEventListener("scroll", function () { if (st.scrollLeft || st.scrollTop) { st.scrollLeft = 0; st.scrollTop = 0; } });
    var fit = function () { if (!C.root || C.root.hidden || !measure()) return; if (C.home !== false) { TGT.x = CAM.x = homeX(); } clampV(TGT); clampV(CAM); drawCam(); };
    var ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(st); else window.addEventListener("resize", fit);
    C.atL = C.atR = C.home = C.zoomed = null;
    if (measure()) { clampV(TGT); clampV(CAM); drawCam(); }
  }
  // the short hint when you come into the Cabin: "Drag to look around your 3D cabin" (until it's closed or you do it)
  var HINT_KEY = "sl-xmas-cabin-lookhint", hintT = 0;
  function lookHint(show, forever) {
    var h = C.root && C.root.querySelector(".xc-lookhint"); if (!h) return;
    if (forever) { try { localStorage.setItem(HINT_KEY, "1"); } catch (e) {} }
    clearTimeout(hintT);
    if (show) {
      var seen = false; try { seen = !!localStorage.getItem(HINT_KEY); } catch (e) {}
      if (seen) return;
      h.querySelector(".xc-lh-t").innerHTML = "<b>" + (COARSE.matches ? "Swipe" : "Drag") + " to look around</b> your cabin" + (C.stage && C.stage.clientWidth < 560 ? "" : " and find every present");
      h.hidden = false; h.classList.remove("xc-out");
      hintT = setTimeout(function () { lookHint(false); }, 9000);
    } else if (!h.hidden) { h.classList.add("xc-out"); hintT = setTimeout(function () { h.hidden = true; h.classList.remove("xc-out"); }, 350); }
  }
  // day or night outside, by this device's clock
  var dayT = 0;
  function setDay() { if (!C.root) return; var d = isDay(); C.root.classList.toggle("xc-daytime", d); C.root.classList.toggle("xc-night", !d); }

  /* ================ H13 (5 Dec 2026): the entrance - in through the cabin's front door ================
     Opening the Cabin, you arrive outside in the snow (night or day by this device's clock): the cabin with its warm
     windows, lanterns and snowy roof. The door swings open, the light spills out onto the snow and the view goes in
     through the doorway; the room settles into place. The first time takes about 2.5 seconds; after that it is a
     quick step in (about 1 second). "Skip" (or Escape, or a tap) goes straight in. With reduced motion (or SnakeList's
     calm mode) there is no entrance at all. It never blocks anything: the room is ready underneath, the keyboard and
     screen readers go straight to it, and if the picture of the outside is not ready in time the entrance is left out.
     Only transform and opacity are animated (no repaints), with the Web Animations API. */
  var ENTER_KEY = "sl-xmas-cabin-entered", ENT = null;
  var DOOR_SVG = '<svg viewBox="0 0 116 212" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>' +
    '<linearGradient id="xc-dg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3216"/><stop offset=".5" stop-color="#8a5428"/><stop offset="1" stop-color="#5a3216"/></linearGradient></defs>' +
    '<rect width="116" height="212" fill="url(#xc-dg)"/><path d="M23 0V212M46 0V212M70 0V212M93 0V212" stroke="#2f190a" stroke-width="2.4" opacity=".7"/>' +
    '<path d="M6 36H110M6 180H110M10 176L106 40" stroke="#6a3c1a" stroke-width="12"/><path d="M6 31H110M6 175H110" stroke="#a46a38" stroke-width="2" opacity=".5"/>' +
    '<path d="M0 46h44M0 166h44" stroke="#1b1816" stroke-width="7" stroke-linecap="round"/><circle cx="14" cy="46" r="2" fill="#6a625a"/><circle cx="32" cy="166" r="2" fill="#6a625a"/>' +
    '<circle cx="98" cy="118" r="5" fill="#2a2522"/><path d="M98 118v16" stroke="#2a2522" stroke-width="4" stroke-linecap="round"/>' +
    // the wreath on the door: pine, berries, a velvet bow
    '<g transform="translate(58 92)"><circle r="23" fill="none" stroke="#123d28" stroke-width="14"/><circle r="23" fill="none" stroke="#1f6b45" stroke-width="9" stroke-dasharray="3 4"/><circle r="26" fill="none" stroke="#2f8a58" stroke-width="3" stroke-dasharray="2 5"/>' +
    '<circle cx="-14" cy="-17" r="2.6" fill="#c4202f"/><circle cx="18" cy="-13" r="2.6" fill="#c4202f"/><circle cx="21" cy="9" r="2.6" fill="#c4202f"/><circle cx="-22" cy="6" r="2.6" fill="#c4202f"/>' +
    '<path d="M0 22c-10-9-19-2-11 4zM0 22c10-9 19-2 11 4z" fill="#b3283a"/><path d="M-2 25l-6 15 4-1 2 3 3-16zM2 25l6 15-4-1-2 3-3-16z" fill="#b3283a"/><circle cy="23" r="3.4" fill="#7c1424"/></g>' +
    '<rect width="116" height="212" fill="none" stroke="#2a1608" stroke-width="3"/></svg>';
  function entering() { return !!ENT; }
  function entrance() {
    var st = C.stage; if (!st || ENT) return;
    var calm = RM.matches || D.documentElement.classList.contains("sl-calm");
    var seen = false; try { seen = !!localStorage.getItem(ENTER_KEY); } catch (e) {}
    if (calm) { try { localStorage.setItem(ENTER_KEY, "1"); } catch (e) {} return; }
    if (!st.clientWidth || !st.clientHeight || !(C.view && C.view.animate)) return;
    var quick = seen, day = isDay(), E = ART.ext || [1600, 1000], dr = ART.edoor || [742, 600, 858, 812];
    var ov = D.createElement("div"); ov.className = "xc-entry" + (quick ? " xc-entry-quick" : "");
    var dcx = (dr[0] + dr[2]) / 2, dcy = (dr[1] + dr[3]) / 2;
    var flakes = ""; for (var i = 0; i < 36; i++) flakes += '<i style="left:' + ((i * 37.7) % 100).toFixed(1) + "%;--d:" + (4 + (i * 7) % 5) + "s;--o:-" + ((i * 1.3) % 6).toFixed(1) + "s;--s:" + (.5 + (i % 4) * .25) + '"></i>';
    ov.innerHTML = '<div class="xc-ext"><img class="xc-ext-pic" alt="" decoding="async" draggable="false" src="' + XM.asset(day ? "xmas-cabin-out-day.webp" : "xmas-cabin-out.webp") + '">' +
      '<div class="xc-ext-spill"></div><div class="xc-ext-door">' + DOOR_SVG + '</div>' +
      '<div class="xc-ext-lamp" style="left:' + ((dr[0] - 46) / E[0] * 100).toFixed(2) + "%;top:" + ((dr[1] + 46) / E[1] * 100).toFixed(2) + '%"></div><div class="xc-ext-lamp" style="left:' + ((dr[2] + 46) / E[0] * 100).toFixed(2) + "%;top:" + ((dr[1] + 46) / E[1] * 100).toFixed(2) + '%"></div>' +
      '<div class="xc-ext-smoke"><i></i><i></i><i></i></div></div><div class="xc-ext-snow" aria-hidden="true">' + flakes + "</div>" +
      '<button type="button" class="xc-entry-skip">Skip <span aria-hidden="true">&rsaquo;</span></button>';
    var ext = ov.firstChild, door = ext.querySelector(".xc-ext-door"), spill = ext.querySelector(".xc-ext-spill"), pic = ext.querySelector("img");
    // the outside picture covers the stage, the doorway in the middle
    var W = st.clientWidth, H = st.clientHeight, s = Math.max(W / E[0], H / E[1]);
    var left = W / 2 - dcx * s, top = Math.max(H - E[1] * s, Math.min(0, H * .56 - dcy * s));
    left = Math.max(W - E[0] * s, Math.min(0, left));
    ext.style.cssText = "width:" + (E[0] * s).toFixed(1) + "px;height:" + (E[1] * s).toFixed(1) + "px;left:" + left.toFixed(1) + "px;top:" + top.toFixed(1) + "px;transform-origin:" + (dcx * s).toFixed(1) + "px " + (dcy * s).toFixed(1) + "px";
    door.style.cssText = "left:" + (dr[0] / E[0] * 100) + "%;top:" + (dr[1] / E[1] * 100) + "%;width:" + ((dr[2] - dr[0]) / E[0] * 100) + "%;height:" + ((dr[3] - dr[1]) / E[1] * 100) + "%";
    spill.style.cssText = "left:" + ((dr[0] - 90) / E[0] * 100) + "%;top:" + (dr[3] / E[1] * 100) + "%;width:" + ((dr[2] - dr[0] + 180) / E[0] * 100) + "%;height:" + (140 / E[1] * 100) + "%";
    ext.querySelector(".xc-ext-smoke").style.cssText = "left:" + (1058 / E[0] * 100) + "%;top:" + (76 / E[1] * 100) + "%";
    var anims = [], timer = 0, gone = false;
    var finish = function (fast) {
      if (gone) return; gone = true; clearTimeout(timer);
      try { localStorage.setItem(ENTER_KEY, "1"); } catch (e) {}
      var t = fast ? 220 : 520;
      var vs = getComputedStyle(C.view), from = { transform: vs.transform, opacity: vs.opacity };
      // skipped: everything outside stops where it is and fades; the room glides from wherever it was into place
      if (fast) anims.forEach(function (a) { try { if (a.effect && a.effect.target === C.view) a.cancel(); else a.pause(); } catch (e) {} });
      var f = ov.animate([{ opacity: getComputedStyle(ov).opacity }, { opacity: 0 }], { duration: t, easing: "ease-out", fill: "forwards" });
      if (fast && (from.transform !== "none" || from.opacity !== "1")) C.view.animate([from, { transform: "none", opacity: 1 }], { duration: t, easing: "ease-out" });
      f.onfinish = function () { ov.remove(); anims.forEach(function (a) { try { if (!(a.effect && a.effect.target === C.view)) a.cancel(); } catch (e) {} }); if (ENT === api) ENT = null; C.root.classList.remove("xc-entering"); };
      if (ENT === api) ENT = null;
    };
    var api = { skip: function () { finish(true); } };
    ov.querySelector(".xc-entry-skip").onclick = function (e) { e.stopPropagation(); finish(true); };
    // a press anywhere during the entrance goes straight in (and is not a press on the room under it)
    var press = function (e) { if (!ENT || ENT !== api) { st.removeEventListener("pointerdown", press, true); return; } if (e.target.closest(".xc-tools")) return; e.preventDefault(); e.stopPropagation(); finish(true); st.removeEventListener("pointerdown", press, true); };
    st.addEventListener("pointerdown", press, true);
    ENT = api; C.root.classList.add("xc-entering");
    st.appendChild(ov);
    var run = function () {
      if (gone) return;
      var EO = "cubic-bezier(.16,1,.3,1)", IO = "cubic-bezier(.65,0,.35,1)", IN = "cubic-bezier(.55,0,.75,.2)";
      var t0 = quick ? 0 : 450, open = quick ? 0 : 1100, fly = quick ? 720 : 1050, flyAt = quick ? 80 : t0 + open - 250;
      // the room waits just behind the doorway: a little closer and dim, then settles into place
      anims.push(C.view.animate([{ transform: "scale(1.14)", opacity: .25 }, { transform: "scale(1.14)", opacity: .25, offset: .001 }, { transform: "none", opacity: 1 }],
        { duration: quick ? 800 : 1100, delay: flyAt + fly * .55, easing: EO, fill: "backwards" }));
      // outside: a slow step towards the door...
      if (!quick) anims.push(ext.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }], { duration: t0 + open, easing: "ease-out", fill: "forwards" }));
      // ...the door swings open into the cabin, its warm light spilling out over the snow...
      anims.push(door.animate(quick ? [{ transform: "perspective(900px) rotateY(-72deg)" }, { transform: "perspective(900px) rotateY(-100deg)" }] : [{ transform: "perspective(900px) rotateY(0deg)" }, { transform: "perspective(900px) rotateY(-100deg)" }],
        { duration: quick ? 500 : open, delay: quick ? 0 : t0, easing: IO, fill: "both" }));
      anims.push(spill.animate([{ opacity: quick ? .7 : 0 }, { opacity: 1 }], { duration: quick ? 300 : open * .8, delay: quick ? 0 : t0 + 150, easing: "ease-out", fill: "both" }));
      // ...and in through the doorway
      anims.push(ext.animate([{ transform: "scale(" + (quick ? 1 : 1.06) + ")" }, { transform: "scale(5.2)" }], { duration: fly, delay: flyAt, easing: IN, fill: "forwards" }));
      anims.push(ov.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: fly + 80, delay: flyAt, easing: "linear", fill: "forwards" }));
      timer = setTimeout(function () { finish(false); }, flyAt + fly + 120);
    };
    // the picture of the outside must be ready (fetched when the Cabin tab is pointed at); if not, no entrance
    var ok = false, wait = setTimeout(function () { if (!ok) { gone = true; ov.remove(); ENT = null; C.root.classList.remove("xc-entering"); } }, quick ? 350 : 1200);
    var go = function () { if (ok || gone) return; ok = true; clearTimeout(wait); run(); };
    if (pic.complete && pic.naturalWidth) go();
    else { (pic.decode ? pic.decode() : Promise.reject()).then(go, function () { pic.onload = go; }); }
  }
  function skipEntrance() { if (ENT) ENT.skip(); }
  // fetch the Cabin's pictures as soon as someone points at the Cabin tab (so the entrance is ready when they click)
  var PRE = false;
  function preload() {
    if (PRE) return; PRE = true;
    [isDay() ? "xmas-cabin-out-day.webp" : "xmas-cabin-out.webp", "xmas-cabin.webp", "xmas-cabin-fg.webp"].forEach(function (f) { var i = new Image(); i.decoding = "async"; i.src = XM.asset(f); });
  }
  D.addEventListener("keydown", function (e) { if (ENT && e.key === "Escape") { e.stopPropagation(); skipEntrance(); } }, true);

  /* full screen: the room fills the screen (the browser's own full screen where it has one, so even the address bar
     goes), the exit button in the same corner as the one that opened it. The scene keeps its shape, as large as fits. */
  function fsEl() { return D.fullscreenElement || D.webkitFullscreenElement || null; }
  function setFull(on) {
    var r = C.root; if (!r) return;
    on = !!on; skipEntrance();
    if (r.classList.contains("xc-full") !== on) {
      r.classList.toggle("xc-full", on); D.body.classList.toggle("xm-cabin-full", on);
      var b = r.querySelector(".xc-fs"); b.innerHTML = on ? FS_OFF : FS_ON; b.setAttribute("aria-label", on ? "Leave full screen" : "Full screen"); b.setAttribute("aria-pressed", String(on));
      resetCam(false);
    }
    var el = D.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen, ex = D.exitFullscreen || D.webkitExitFullscreen;
    try {
      if (on && !fsEl() && req) { var pr = req.call(el); if (pr && pr.catch) pr.catch(function () {}); }
      else if (!on && fsEl() && ex) { var p2 = ex.call(D); if (p2 && p2.catch) p2.catch(function () {}); }
    } catch (e) {}
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (n) { D.addEventListener(n, function () { if (!fsEl() && C.root && C.root.classList.contains("xc-full")) setFull(false); if (C.root && CAM.z > 1.001) applyCam(false); }); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && C.root && C.root.classList.contains("xc-full") && !C.root.querySelector(".xm-panel-wrap:not([hidden])") && !D.querySelector(".xm-pt")) setFull(false); });

  function paint() {
    if (!C.root) return;
    C.root.querySelector(".xc-prog").textContent = progressText();
    var w = waiting().length, bd = C.root.querySelector(".xc-badge"); bd.hidden = !w; bd.textContent = w;
    var all = allTasks().length; C.root.querySelector(".xc-tasks .xc-bsub").textContent = all + " presents to earn";
    renderPresents(); renderStockings(); renderLogs(); paintNew(); paintTasks(); paintDecos();
    var tab = D.getElementById("tab-cabin"); if (tab) tab.classList.toggle("xm-has-gift", !!w);
  }
  /* what's new today, said plainly in the Cabin: new tasks from today's Advent door - finish them for more presents */
  function paintNew() {
    var box = C.root && C.root.querySelector(".xc-new"); if (!box) return;
    var EV = window.SL_EVENTS, A = EV && EV.advent, h = "";
    var dts = games().concat(dailyTasks()), left = dts.filter(function (t) { return !S.done[t.id]; }), ready = dts.filter(function (t) { return S.done[t.id] && !S.opened[t.id]; });
    var sm = null; try { sm = A && A.summary ? A.summary() : null; } catch (e) {}
    var todayOpen = sm && sm.trusted && sm.today >= 1 && sm.today <= sm.total && !(A.state().doors || {})[sm.today];
    if (left.length) h = '<span class="xc-new-ic" aria-hidden="true">' + giftIcon() + '</span><span class="xc-new-t"><b>' + left.length + " new task" + (left.length > 1 ? "s" : "") + " for you!</b> Finish " + (left.length > 1 ? "them" : "it") + " and more presents appear in your Cabin.</span>" +
      '<button type="button" class="xc-new-go" data-new="tasks">See tasks</button>';
    else if (ready.length) h = '<span class="xc-new-ic" aria-hidden="true">' + giftIcon() + '</span><span class="xc-new-t"><b>' + ready.length + " present" + (ready.length > 1 ? "s" : "") + " to open!</b> Your tasks are done - unwrap " + (ready.length > 1 ? "them" : "it") + ".</span>" +
      '<button type="button" class="xc-new-go" data-new="tasks">Open</button>';
    else if (todayOpen) h = '<span class="xc-new-ic" aria-hidden="true">' + giftIcon() + '</span><span class="xc-new-t"><b>2 new games are waiting!</b> Open today\'s Advent door - each one gives you a present.</span>' +
      '<button type="button" class="xc-new-go" data-new="advent">Open door ' + sm.today + "</button>";
    else if (dts.length) h = '<span class="xc-new-ic" aria-hidden="true">' + giftIcon() + '</span><span class="xc-new-t"><b>All of today\'s tasks are done.</b> Open tomorrow\'s Advent door for 2 new games.</span>';
    box.hidden = !h; if (box.innerHTML !== h) box.innerHTML = h;
  }
  function taskRow(t, hi) {
    var done = !!S.done[t.id], op = !!S.opened[t.id], n = done ? t.goal : Math.min(t.now(), t.goal);
    var act = op ? '<span class="xc-st xc-st-op">Opened</span>' : done ? '<button type="button" class="xc-st xc-st-go" data-open-present="' + t.id + '">' + giftIcon() + "Open present</button>" :
      '<button type="button" class="xc-st xc-st-how" data-how="' + t.how + '" data-task="' + t.id + '">Show me</button>';
    var gifts = t.daily || t.play ? '<i class="xc-rwi">' + giftIcon() + (S.opened[t.id] ? "Opened" : "A new decoration or colour + 2 logs") + "</i>" : t.gifts.map(function (g) { return '<i class="xc-rwi">' + thumb(g) + esc(ITEMS[g].name) + "</i>"; }).join("");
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
    var more = sm && sm.trusted && sm.today >= 1 && sm.today <= sm.total && !(EV.advent.state().doors || {})[sm.today] ? '<p class="xc-hint xc-more">' + giftIcon() + '<span>Open today\'s Advent door (door ' + sm.today + ') for <b>3 new tasks</b> - each one is a present.</span><button type="button" class="xc-st xc-st-how" data-new="advent">Open door ' + sm.today + "</button></p>" : "";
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
        var sub = un ? (on ? (c[0] === "ornament" ? "On the tree" : "Chosen") : it.plus ? "SnakeList Plus" : c[2]) : LOCK_IC + " " + (it.plus ? "SnakeList Plus" : c[2] + " &middot; how to get it");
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
    } else S.deco[it.cat] = k;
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
    S.deco.topper = first(["top-snake", "top-aurora", "top-star"]) || "top-none";
    S.deco.lights = first(["lights-gold", "lights-warm"]);
    S.deco.baubles = first(["baubles-cran", "baubles-pine", "baubles-frost"]) || "baubles-none";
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
    if (it.plus) { var EV = window.SL_EVENTS; if (EV && EV.subscribe && EV.subscribe.open) { hideDlgs(); EV.subscribe.open(); } else XM.toast("<span><b>Your Plus snake</b> comes with SnakeList Plus: choose any snake species to hang on your tree.</span>", "", null, 6000); return; }
    if (it.advent) { XM.toast('<span aria-hidden="true">' + giftIcon() + "</span><span><b>" + esc(it.name) + "</b> is behind Advent door " + it.advent + " - open it (or recover it with a skip) and it comes to your Cabin.</span>", "Advent Calendar", function () { if (window.SL_EVENTS && SL_EVENTS.advent) SL_EVENTS.advent.open(); }, 7000); return; }
    if (DAILY_GIFTS.indexOf(k) >= 0 && !t) { showDlg("tasks", { html: "<b>" + esc(it.name) + "</b> comes in a present from the Advent doors' daily tasks - every door you open brings 3 of them." }); return; }
    if (it.special === 5) hi = { task: "glow", html: "<b>" + esc(it.name) + "</b> is the reward for opening " + GLOW_AT + " presents - " + opened() + " opened so far." };
    else if (it.special === "all") hi = { task: "all", html: "<b>" + esc(it.name) + "</b> is the reward for opening every present." };
    else if (t && S.done[t.id] && !S.opened[t.id]) hi = { task: t.id, html: "<b>" + esc(it.name) + "</b> is in a present waiting under your tree and in a stocking - tap <b>Open present</b>." };
    else if (t) hi = { task: t.id, html: "<b>" + esc(it.name) + "</b> comes in the present for <b>" + esc(t.name) + "</b> - tap <b>Show me</b> to see how." };
    showDlg("tasks", hi);
  }
  function showDlg(n, hi) {
    // (H15) the tasks have one home: the Christmas Tasks panel (tools/christmas/tasks.js), the same from everywhere
    skipEntrance();
    if (n === "tasks" && window.SL_XMAS_TASKS) { hideDlgs(); window.SL_XMAS_TASKS.open(hi); return; }
    hideDlgs(); var d = C.root.querySelector(".xc-dlg-" + n); d.hidden = false; paused(); paint(); if (hi) paintTasks(hi);
    var row = hi && d.querySelector(".xc-hi"); if (row) setTimeout(function () { row.scrollIntoView({ block: "center", behavior: RM.matches ? "auto" : "smooth" }); }, 60);
    var x = d.querySelector(".xm-px"); try { x.focus({ preventScroll: true }); } catch (e) {}
  }
  function hideDlgs() { if (!C.root) return; [].forEach.call(C.root.querySelectorAll(".xc-dlg"), function (d) { d.hidden = true; }); paused(); }
  // while a panel is open over the room, the room stands still (nothing under the panel repaints: smooth scrolling)
  function paused() { if (C.root) C.root.classList.toggle("xc-paused", !!C.root.querySelector(".xm-panel-wrap:not([hidden])")); }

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

  /* ---------------- "See present": the panel closes and the cabin shows the present waiting under the tree ---------------- */
  function seePresent(id) {
    skipEntrance(); hideDlgs();
    var go = function () {
      var p = C.svg && C.svg.querySelector('.xc-present[data-task="' + id + '"]');
      if (p && XM.point) XM.point(p, "Tap your present to open it!", { title: (task(id) || {}).name });
    };
    if (!C.root || C.root.hidden) { openCabin(true); setTimeout(go, 500); } else go();
  }
  /* ---------------- "Show me": SnakeList goes there and points at what to do ---------------- */
  function visibleCard() { var cs = D.querySelectorAll("#grid .card[data-id]"); for (var i = 0; i < cs.length; i++) { var r = cs[i].getBoundingClientRect(); if (cs[i].offsetParent && r.height) return cs[i]; } return null; }
  function toTab(id) { setFull(false); closeCabin(); var t = D.getElementById(id); if (t && !t.classList.contains("active")) t.click(); }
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
    if (k === "fire") { hideDlgs(); point(function () { return C.root.querySelector(".xc-log"); }, "Tap Add a log (or the fire itself) to put a log on the fire."); return; }
    if (k === "look") { hideDlgs(); point(function () { return C.stage; }, (COARSE.matches ? "Swipe" : "Drag") + " across the room to look around your Cabin."); return; }
    if (k === "rec") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-recbtn"); }, "Tap Recommended - it decorates the tree for you."); return; }
    if (k === "decos") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-cat-ornament .xc-opt"); }, "Tap ornaments to hang them on your tree."); return; }
    if (k === "colour") { showDlg("decos"); point(function () { return C.root.querySelector(".xc-dlg-decos .xc-colrow .xc-sw:not(.on):not(.locked)"); }, "Tap a colour to give that decoration a new colour."); return; }
    if (k === "present") { var w = waiting()[0]; if (w) { hideDlgs(); seePresent(w.id); } else showDlg("tasks", { html: "Finish any task and open its present - this one is done too." }); return; }
    hideDlgs();
    if (k === "quiz") { toTab("tab-quiz"); point(function () { var b = D.querySelectorAll("#quiz-levels .quiz-level-btn"); for (var i = 0; i < b.length; i++) if (b[i].offsetParent) return b[i]; return null; }, "Pick a level here and answer the questions" + (t.goal > 1 ? " - get " + t.goal + " right in all." : " - finish the round.")); return; }
    if (k === "species") { toTab("tab-guide"); point(function () { var c = visibleCard(); return c && c.querySelector(".map-btn"); }, "Tap See more info on any snake to explore it. Each different snake counts" + (t.goal && !t.daily ? " (" + Math.min(t.goal, S.species.length) + " of " + t.goal + " so far)." : ".")); return; }
    if (k === "want") { toTab("tab-guide"); point(function () { var c = visibleCard(); return c && c.querySelector(".wish-btn"); }, "Tap Want to see on a snake you would love to find."); return; }
    if (k === "3d") { toTab("tab-guide"); point(function () { var c = visibleCard(); if (!c) return null; var bs = c.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) if (bs[i].textContent.trim() === "3D") return bs[i]; return c.querySelector(".map-btn"); }, "Tap 3D to see this snake as a 3D model."); return; }
    if (k === "compare") {
      setFull(false); var c = visibleCard() || D.querySelector("#grid .card[data-id]"), id = c && c.getAttribute("data-id");
      if (window.SL_compare && id) { window.SL_compare(id); point(".cmp-sheet.open .cmp-pick, .cmp-sheet.open .cmp-card", "Choose a second snake here to compare the two side by side."); }
      return;
    }
  }

  /* ---------------- opening a present ----------------
     Never by itself (Eduardo, 1 Dec 2026): the present comes up wrapped, with an "Open present" button. Only that press
     (or "Open present" in the task list, which is the same press) opens it: the present gives a little shake, the
     ribbon and lid come off and the rewards rise out of it. Closing before that leaves it wrapped, under the tree. */
  var openT = [];
  var LOG_TH = '<svg class="xc-th" viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(4 14)"><rect width="26" height="12" rx="6" fill="#6e4628" stroke="#4b2e18"/><ellipse cx="25" cy="6" rx="5" ry="6" fill="#c9a06b" stroke="#4b2e18"/></g><g transform="translate(9 4)"><rect width="22" height="10" rx="5" fill="#7d5130" stroke="#4b2e18"/><ellipse cx="21" cy="5" rx="4" ry="5" fill="#d4ab74" stroke="#4b2e18"/></g></svg>';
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
    wrapEl.hidden = false; paused(); ov.classList.remove("xc-o1", "xc-o2", "xc-o3", "xc-shake"); void ov.offsetWidth;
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
      if (t.daily || t.play) { var nx = DAILY_GIFTS.filter(function (k) { return !S.unlocked[k]; })[0]; got = nx ? [nx] : []; logs = 2; addLogs(2); }
      else got = t.gifts.slice();
      got.forEach(function (g) { S.unlocked[g] = S.unlocked[g] || 1; });
      var o = opened();
      if (o >= GLOW_AT && !S.unlocked["orn-glow"]) { S.unlocked["orn-glow"] = 1; got.push("orn-glow"); }
      if (o >= TASKS.length && !S.unlocked["top-snake"]) { S.unlocked["top-snake"] = 1; got.push("top-snake"); S.celebrate = 1; }
      save(); paint(); renderTree(); setTimeout(function () { evaluate(); }, 0);
      ov.querySelector(".xc-ritems").innerHTML = got.map(function (g, k) { return '<div class="xc-ritem" style="--k:' + k + '">' + thumb(g) + "<b>" + esc(ITEMS[g].name) + "</b><small>" + CATS.filter(function (c) { return c[0] === ITEMS[g].cat; })[0][2] + "</small></div>"; }).join("") +
        (logs ? '<div class="xc-ritem" style="--k:' + got.length + '">' + LOG_TH + "<b>" + logs + " logs</b><small>For the fire</small></div>" : "");
      if (!got.length) { ov.querySelector(".xc-use").hidden = true; ov.querySelector(".xc-rsub").textContent = "You have every decoration already - these logs keep the fire going."; }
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
    var w = C.root.querySelector(".xc-open"); w.hidden = true; w.querySelector(".xc-ob").innerHTML = ""; paused();
    if (S.celebrate) { S.celebrate = 0; save(); celebrate(); }
  }
  function celebrate() {
    var c = C.root.querySelector(".xc-celebrate"); c.hidden = false;
    var sp = ""; for (var i = 0; i < (RM.matches ? 0 : 16); i++) sp += '<i style="--x:' + (Math.random() * 100).toFixed(1) + "%;--d:" + (1.6 + Math.random() * 1.6).toFixed(2) + "s;--w:" + (Math.random() * .8).toFixed(2) + 's"></i>';
    c.innerHTML = sp + '<div class="xc-cmsg" role="status"><b>The Christmas collection is complete!</b><span>The gold snake topper is yours - it is on your tree now.</span><button type="button" class="xc-btn">Lovely</button></div>';
    S.deco.topper = "top-snake"; save(); renderTree();
    c.querySelector("button").onclick = function () { c.hidden = true; c.innerHTML = ""; };
  }

  /* ---------------- the room's touchable parts ---------------- */
  function hotAct(k) {
    if (k === "tree") showDlg("decos");
    else if (k === "fire") addLog();
    else if (k === "basket") addLog();       // a log from the basket onto the fire (or, empty, how to get more)
    else if (k === "cabinet") showDlg("decos");
  }

  /* ---------------- the fire ---------------- */
  function addLog() {
    // an empty basket: no dead button - the line saying how to get more logs lights up instead
    if (!(S.logs > 0)) { var h = C.root.querySelector(".xc-loghint"); if (h) { h.classList.remove("xc-flash"); void h.offsetWidth; h.classList.add("xc-flash"); } return; }
    S.logs--; save(); renderLogs(); bump("logs");
    var st = C.root.querySelector(".xc-stage"); st.classList.remove("xc-roar"); void st.offsetWidth; st.classList.add("xc-roar");
    setTimeout(function () { st.classList.remove("xc-roar"); }, 2600);
    if (!RM.matches) {
      var f = ART.fire || [780, 446], g = C.l1.querySelector(".xc-sparks"), s = "";
      for (var i = 0; i < 12; i++) s += '<circle class="xc-spk" cx="' + (f[0] - 20 + Math.random() * 40) + '" cy="' + (f[1] - 26) + '" r="' + (1.5 + Math.random() * 1.8).toFixed(1) + '" style="--dx:' + (Math.random() * 40 - 20).toFixed(0) + "px;--dl:" + (Math.random() * .6).toFixed(2) + 's"/>';
      g.innerHTML = s; setTimeout(function () { g.innerHTML = ""; }, 2800);
    }
    if (XM.audio) XM.audio.burst();
  }

  /* ---------------- the tab ---------------- */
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
  // the Advent button and the Advent rewards on the mantel go in the Cabin's own bar and camera (so they move with the view)
  function mountAdvent() {
    var EV = window.SL_EVENTS; if (!C.root || !EV || !EV.cabin || !EV.cabin.mount || C.mounted) return;
    C.mounted = true; EV.cabin.mount({ bar: C.root.querySelector(".xc-bar"), stage: C.cam });
  }
  var mountT = 0;
  function openCabin(push) {
    // SnakeList under the opening photo is drawn only a few seconds after the photo comes to rest (content-visibility:
    // hidden until then); a Cabin opened before that (?tab=cabin, the tutorial) could not be seen, focused or pressed
    var draw = function () { if (window.__introUnhide && D.querySelector(".sl-root.intro-on") && C.root && !C.root.hidden) try { window.__introUnhide(); } catch (e) {} };
    var fresh = !C.root || C.root.hidden || !C.root.isConnected;
    var r = build();
    if (window.__introDone) setTimeout(draw, 0); else D.addEventListener("sl-intro-done", draw, { once: true });
    if (!r.isConnected) { var tabs = D.querySelector(".tabs"); tabs.parentNode.insertBefore(r, tabs.nextSibling); }
    r.hidden = false; D.body.classList.add("xm-cabin-on");
    var b = D.getElementById("tab-cabin"); if (b) { b.classList.add("xm-active"); b.setAttribute("aria-current", "page"); }
    if (push && new URLSearchParams(location.search).get("tab") !== "cabin") { var u = new URL(location.href); u.searchParams.set("tab", "cabin"); try { history.pushState({ slTab: "cabin" }, "", u.pathname + u.search + u.hash); } catch (e) {} }
    if (XM.audio) XM.audio.setAway(false);
    mountAdvent(); clearInterval(mountT); mountT = setInterval(function () { mountAdvent(); if (C.mounted || !C.root || C.root.hidden) clearInterval(mountT); }, 1000);
    if (hookAdvent()) syncAdvent(true);
    plusCheck(true); setDay(); clearInterval(dayT); dayT = setInterval(setDay, 60000);
    evaluate(true); renderTree(); paint();
    if (fresh) entrance();   // H13: in through the front door
    setTimeout(function () { if (C.root && !C.root.hidden) lookHint(true); }, entering() ? 2900 : 700);
    var tabs2 = D.querySelector(".tabs"); if (tabs2 && push) tabs2.scrollIntoView({ block: "start", behavior: RM.matches ? "auto" : "smooth" });
  }
  // leaving the cabin: the fire keeps crackling, quieter, until it is turned off
  function closeCabin() {
    if (!C.root || C.root.hidden) return;
    setFull(false); clearInterval(dayT);
    C.root.hidden = true; D.body.classList.remove("xm-cabin-on"); hideDlgs();
    var b = D.getElementById("tab-cabin"); if (b) { b.classList.remove("xm-active"); b.removeAttribute("aria-current"); }
    if (XM.audio) XM.audio.setAway(true);
  }
  XM.cabin = { open: openCabin, close: closeCabin, state: function () { return S; }, evaluate: evaluate, tasks: TASKS, items: ITEMS, allTasks: allTasks, layout: function () { return C.lastLayout || []; },
    showTasks: function () { build(); showDlg("tasks"); }, showDecos: function () { build(); showDlg("decos"); }, full: setFull, seePresent: seePresent, how: how,
    recommend: recommend, plusPicker: plusPicker,
    // (H15, for tools/christmas/tasks.js) the Cabin's counters (they only go up; joined with the account), a task's row,
    // and opening a finished task's present (in the Cabin, under the tree - the one-press opening, given once)
    cnt: cnt, mark: function (k, v) { absorb(); v = +v || 1; if (cnt(k) >= v) return false; S.cnt[k] = v; save(); setTimeout(function () { evaluate(true); }, 0); return cnt(k) >= v; },
    taskRow: taskRow, giftIcon: giftIcon,
    openPresent: function (id) { var t = task(id); if (!t) return; openCabin(true); setTimeout(function () { if (S.done[id] && !S.opened[id]) openPresent(id); else seePresent(id); }, 420); },
    setDay: function (d) { if (C.root) { C.root.classList.toggle("xc-daytime", !!d); C.root.classList.toggle("xc-night", !d); } }, cam: function () { return CAM; }, resetView: function () { resetCam(false); } };

  function start() {
    hooks();
    if (XM.kind !== "xm-app") return;
    var tries = 0;
    (function t() { if (!tabBtn() && tries++ < 40) setTimeout(t, 250); else if (new URLSearchParams(location.search).get("tab") === "cabin") {
      (function w(n) { if (!window.__introDone && D.getElementById("intro") && n < 40) { setTimeout(function () { w(n + 1); }, 300); return; } openCabin(false); })(0); } })();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
