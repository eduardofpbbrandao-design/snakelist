/* SnakeList Achievements - the rebuilt panel (R45), the Trophies place (R47) and the secret Easter eggs (R43). 8 Dec 2026.
   Loaded lazily by snakelist-synced.html (achUiLoad: achievements/art.js, then this file and ach.css). The data stays where
   it always was - the app works out progress and keeps earned dates ("sl-ach-dates", never removed), the events system keeps
   the seasonal ones ("sl-ev-ach", eventProgress/{uid}/achievements). This file only DRAWS them:
     - six simple groups (Snake Discovery, Wildlife Explorer, Snake Expert, Collections & Milestones, Seasonal Events,
       Special & Legendary) + All, one row of status filters, a rarity choice and a search;
     - five rarities shown by colour AND shape (mythic is shown as Legendary);
     - a compact overview: earned / total, %, latest unlock, a showcase of up to 4 favourite trophies (reorder, remove);
     - the Trophies place: one trophy per event you took part in; open one to see every award you got there;
     - the unlock toast and reveal (short, calm, queued by the app; reduced motion / Calm respected);
     - the Easter egg triggers (harmless; nothing in normal use changes).
   window.SL_ACH_UI = { ready, render, go, back, toast, celebrate, eggToast } */
(function () {
  "use strict";
  if (window.SL_ACH_UI) return;
  var D = document, ART = window.SL_ACH_ART;
  if (!ART || !window.SL_ACH) return;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var nf = function (n) { return (+n || 0).toLocaleString(); };
  var calm = function () { return D.documentElement.classList.contains("sl-calm") || !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
  var lsGet = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  function defsOnce() { if (!D.getElementById("ac-defs")) { var w = D.createElement("div"); w.id = "ac-defs"; w.innerHTML = ART.defs(); D.body.appendChild(w); } }
  defsOnce();

  /* ---------------- the groups ---------------- */
  var GROUPS = [
    ["all", "All achievements", "trophy", "Everything in your collection."],
    ["disc", "Snake Discovery", "coil", "Mark snakes as Seen and explore different snake families."],
    ["explore", "Wildlife Explorer", "globe", "Your own sightings, places, countries and the map."],
    ["expert", "Snake Expert", "quiz", "Quizzes, identification and the 3D models."],
    ["coll", "Collections & Milestones", "journal", "Your Want to see list, the snakes you follow and complete records."],
    ["season", "Seasonal Events", "ornament", "Christmas, New Year and every SnakeList event - kept for good once earned."],
    ["special", "Special & Legendary", "crown", "Secrets, the Easter egg hunt and the hardest trophies of all."]
  ];
  var GNAME = {}; GROUPS.forEach(function (g) { GNAME[g[0]] = g[1]; });
  // the earlier panel's categories (SL_openAch("seasonal") etc. still work)
  var OLDCAT = { overview: "all", all: "all", disc: "disc", tax: "disc", sight: "explore", geo: "explore", maps: "explore", photo: "explore", quiz: "expert", "3d": "expert",
    coll: "coll", cabin: "season", newyear: "season", seasonal: "season", anniv: "season", legacy: "season", secret: "special" };
  var RAR = ["common", "uncommon", "rare", "epic", "legendary"];
  var RNAME = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };
  // a small shape per rarity, so rarity never depends on colour alone
  var RGLYPH = { common: '<circle cx="6" cy="6" r="4"/>', uncommon: '<path d="M6 1.5 10.5 6 6 10.5 1.5 6Z"/>', rare: '<path d="M6 1 10.3 3.5v5L6 11 1.7 8.5v-5Z"/>',
    epic: '<path d="M6 .8l1.5 3 3.3.4-2.4 2.3.6 3.3L6 8.3 3 9.8l.6-3.3L1.2 4.2l3.3-.4Z"/>', legendary: '<path d="M6 .5l1.4 3.6L11 4.6 8.2 7l.9 4L6 8.9 2.9 11l.9-4L1 4.6l3.6-.5Z"/><circle cx="6" cy="6" r="1.2" fill="#fff"/>' };
  var rtag = function (r) { return '<span class="ac-rtag r-' + r + '"><svg viewBox="0 0 12 12" aria-hidden="true">' + RGLYPH[r] + "</svg>" + RNAME[r] + "</span>"; };
  var EVNAME = { xmas2026: "Christmas 2026", newyear2027: "New Year 2026–2027", anniversary2027: "SnakeList Anniversary 2027", halloween2027: "Halloween 2027", snakeday2027: "World Snake Day 2027" };
  function evCfg() { var EV = window.SL_EVENTS; return (EV && EV.cfg) || window.SL_EVENTS_CONFIG || null; }
  function evList() {
    var c = evCfg();
    if (c && c.events) return c.events.filter(function (e) { return !e.meta; });
    return Object.keys(EVNAME).map(function (k) { return { id: k, name: EVNAME[k], theme: k === "xmas2026" ? "xmas" : k === "newyear2027" ? "newyear" : "" }; });
  }
  function evOf(id) { var l = evList(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function evName(id) { return EVNAME[id] || (evOf(id) || {}).name || id; }

  // where each achievement sits: [group, sub-group key, sub-group title]
  function place(it) {
    var c = it.cat, id = it.id;
    if (it.event) { var cab = c === "cabin" || /^c-/.test(id); return ["season", it.event + (cab ? ":cabin" : ""), cab ? "Christmas Cabin" : evName(it.event)]; }
    if (c === "disc") return /^sp\d/.test(id) ? ["disc", "species", "Species seen"] : ["disc", "first", "First finds"];
    if (c === "tax") return /^(fam|gen)/.test(id) ? ["disc", "families", "Families & genera"] : ["disc", "spec", "Family specialists"];
    if (c === "sight") return ["explore", "field", "Field sightings"];
    if (c === "geo") return /^(cty|cont)/.test(id) ? ["explore", "world", "Countries & continents"] : ["explore", "mapx", "Exploring the map"];
    if (c === "maps") return ["explore", "maps", "Map tools & ranges"];
    if (c === "photo") return /^ph/.test(id) ? ["explore", "photos", "Your snake photos"] : ["expert", "camid", "Photo identification"];
    if (c === "quiz") return ["expert", "quiz", "Quizzes"];
    if (c === "3d") return ["expert", "3d", "3D models & anatomy"];
    if (c === "coll") return /^(w\d|wish)/.test(id) ? ["coll", "wish", "Want to see"] : /^f\d/.test(id) ? ["coll", "follow", "Following"] : ["coll", "records", "Complete records"];
    if (c === "secret") return id === "xEggs" ? ["special", "eggs", "Easter egg hunt"] : ["special", "secrets", "Secrets"];
    return ["special", "other", "More"];
  }
  function items() {
    var l = [];
    try { l = window.SL_ACH.items() || []; } catch (e) { l = []; }
    return l.map(function (x) {
      var p = place(x), o = Object.assign({}, x);
      o.grp = p[0]; o.subk = p[1]; o.subt = p[2];
      o.r = x.rar === "mythic" ? "legendary" : RAR.indexOf(x.rar) >= 0 ? x.rar : "common";
      o.theme = x.xmas || (x.event && (evOf(x.event) || {}).theme === "xmas") ? "xmas" : x.event === "newyear2027" ? "ny" : "";
      o.done = x.got != null;
      o.gone = !o.done && x.status === "gone";
      o.myst = !!x.secret && !o.done;
      return o;
    });
  }
  var pct = function (it) { return it.done ? 1 : it.goal ? Math.min(1, (it.have || 0) / it.goal) : 0; };
  function when(iso, long) { var t = iso ? new Date(iso) : null; return t && !isNaN(t) ? t.toLocaleDateString(undefined, { day: "numeric", month: long ? "long" : "short", year: "numeric" }) : ""; }
  function badge(it, size) { return ART.badge({ rar: it.r, ic: it.ic, theme: it.theme, mystery: it.myst, size: size || 64 }); }
  var ICO = {
    back: '<path d="M15 18 9 12l6-6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', gift: '<rect x="3.5" y="9" width="17" height="11.5" rx="1.6"/><path d="M2.5 9h19M12 9v11.5M12 9c-2-4-6.5-4.5-6.5-1.8S10 9 12 9Zm0 0c2-4 6.5-4.5 6.5-1.8S14 9 12 9Z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>', star: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/>',
    left: '<path d="M14.5 6 8.5 12l6 6"/>', right: '<path d="m9.5 6 6 6-6 6"/>', x: '<path d="M7 7l10 10M17 7 7 17"/>', cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>', cup: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5c0 3 1.5 4.5 3.4 4.8M16 6h3c0 3-1.5 4.5-3.4 4.8M12 13v4M8.5 20h7l-.8-3h-5.4Z"/>',
    egg: '<path d="M12 3c3.6 0 6.5 5 6.5 9.6A6.5 6.5 0 0 1 12 19a6.5 6.5 0 0 1-6.5-6.4C5.5 8 8.4 3 12 3Z"/>'
  };
  var ic = function (n, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 16) + '" height="' + (s || 16) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[n] + "</svg>"; };
  var bar = function (have, goal, label) { var p = goal ? Math.round(Math.min(have, goal) / goal * 100) : 0; return '<span class="ac-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + goal + '" aria-valuenow="' + Math.min(have, goal) + '"' + (label ? ' aria-label="' + esc(label) + '"' : "") + '><i style="width:' + (have > 0 && p < 3 ? 3 : p) + '%"></i></span>'; };

  /* ---------------- state ---------------- */
  var V = { tab: "all", f: "all", rar: "", q: "", det: null, ev: null, edit: false, scroll: {} };
  try { var t0 = sessionStorage.getItem("sl-ach2-tab"); if (t0 && (GNAME[t0] || t0 === "trophies")) V.tab = t0; } catch (e) {}
  function showcase() { var a = lsGet("sl-ach-show", []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string"; }).slice(0, 4) : []; }
  function setShowcase(a) { lsSet("sl-ach-show", a.slice(0, 4)); }

  /* ---------------- cards ---------------- */
  function statusLine(it) {
    if (it.done) return '<span class="ac-st is-done">' + ic("check", 13) + (when(it.got) ? "Earned " + when(it.got) : "Earned") + "</span>";
    if (it.gone) return '<span class="ac-st is-gone">No longer obtainable</span>';
    if (it.status === "coming") return '<span class="ac-st">Opens with its event</span>';
    if (it.myst) return '<span class="ac-st">' + ic("lock", 13) + "Secret</span>";
    return '<span class="ac-prog">' + bar(it.have || 0, it.goal, it.name) + "<em>" + nf(it.have || 0) + " / " + nf(it.goal) + "</em></span>";
  }
  function card(it) {
    var cls = "ac-card r-" + it.r + (it.done ? " is-done" : it.gone ? " is-gone" : (it.have || 0) > 0 ? " is-prog" : " is-locked") + (it.theme ? " t-" + it.theme : "") + (it.legendary ? " is-legend" : "");
    return '<li class="' + cls + '" data-ach="' + esc(it.id) + '"><button type="button" class="ac-cbtn" data-ao="' + esc(it.id) + '">' +
      '<span class="ac-art">' + badge(it, 64) + (it.done ? "" : '<span class="ac-lock">' + ic("lock", 11) + "</span>") + "</span>" +
      '<span class="ac-cbody"><span class="ac-cname">' + esc(it.myst ? "Secret achievement" : it.name) + "</span>" + rtag(it.r) +
      (it.limitedLabel ? '<span class="ac-ltd">Limited</span>' : "") +
      '<span class="ac-cdesc">' + esc(it.myst ? "Hint: " + (it.hint || "keep exploring.") : it.note) + "</span>" + statusLine(it) +
      (it.reward && !it.myst ? '<span class="ac-crw' + (it.done ? " is-got" : "") + '">' + ic("gift", 12) + esc(it.reward.text) + "</span>" : "") + "</span></button></li>";
  }
  // the Legendary Christmas Serpent (and any other event's legendary prize): its own presentation, not an ordinary card
  function legendCard(it) {
    return '<li class="ac-legend' + (it.done ? " is-done" : "") + '" data-ach="' + esc(it.id) + '"><button type="button" class="ac-cbtn" data-ao="' + esc(it.id) + '">' +
      '<span class="ac-legend-art">' + (it.ic === "serpent" && it.theme === "xmas" ? ART.serpent(132) : badge(it, 132)) + "</span>" +
      '<span class="ac-cbody"><span class="ac-kick">' + (it.limitedLabel ? "Limited &middot; once in a lifetime" : "Legendary prize") + '</span><span class="ac-cname">' + esc(it.name) + "</span>" + rtag("legendary") +
      '<span class="ac-cdesc">' + esc(it.note) + "</span>" + statusLine(it) + (it.reward ? '<span class="ac-crw' + (it.done ? " is-got" : "") + '">' + ic("gift", 12) + esc(it.reward.text) + "</span>" : "") + "</span></button></li>";
  }

  /* ---------------- the overview at the top ---------------- */
  function hero(all) {
    var won = all.filter(function (x) { return x.done; }), tot = all.length, p = tot ? Math.round(won.length / tot * 100) : 0;
    var latest = won.filter(function (x) { return x.got; }).sort(function (a, b) { return String(b.got).localeCompare(String(a.got)); })[0] || null;
    var leg = won.filter(function (x) { return x.r === "legendary"; }).length;
    var golden = all.some(function (x) { return x.id === "xEggs" && x.done; });
    var sc = showcase().map(function (id) { return all.filter(function (x) { return x.id === id && x.done; })[0]; }).filter(Boolean);
    var slots = "";
    for (var i = 0; i < 4; i++) {
      var it = sc[i];
      slots += it ? '<li class="ac-slot is-full"><button type="button" class="ac-slot-b" data-ao="' + esc(it.id) + '">' + badge(it, 52) + "<span>" + esc(it.name) + "</span></button>" +
        (V.edit ? '<span class="ac-slot-tools"><button type="button" data-smove="' + i + ':-1" aria-label="Move ' + esc(it.name) + ' left"' + (i ? "" : " disabled") + ">" + ic("left", 14) + '</button><button type="button" data-sdel="' + esc(it.id) + '" aria-label="Remove ' + esc(it.name) + ' from the showcase">' + ic("x", 14) + '</button><button type="button" data-smove="' + i + ':1" aria-label="Move ' + esc(it.name) + ' right"' + (i < sc.length - 1 ? "" : " disabled") + ">" + ic("right", 14) + "</button></span>" : "") + "</li>"
        : '<li class="ac-slot"><span class="ac-slot-empty" aria-hidden="true"></span><span class="sr-only">Empty showcase place</span></li>';
    }
    var evs = trophyEvents(all).length;
    return '<section class="ac-hero' + (golden ? " is-golden" : "") + '">' +
      '<div class="ac-hero-top"><button type="button" class="ac-hero-trophy" data-eggtrophy aria-label="Your trophy">' + ART.trophy(golden ? "gold" : "", 64) + (golden ? '<span class="ac-golden-egg">' + ART.egg(true, 26) + "</span>" : "") + "</button>" +
      '<div class="ac-hero-main"><p class="ac-kick">Your wildlife trophy collection</p><p class="ac-big"><b>' + nf(won.length) + "</b> of " + nf(tot) + " earned</p>" +
      bar(won.length, tot, "Collection progress") + '<p class="ac-hero-sub">' + p + "% complete" + (leg ? " &middot; " + leg + " legendary" : "") + "</p></div>" +
      (latest ? '<button type="button" class="ac-latest" data-ao="' + esc(latest.id) + '">' + badge(latest, 44) + '<span><small>Latest unlock</small><b>' + esc(latest.name) + "</b><em>" + esc(when(latest.got)) + "</em></span></button>" : "") + "</div>" +
      '<div class="ac-show-row' + (sc.length ? "" : " is-empty") + '"><div class="ac-show-head"><h3>Showcase</h3>' + (sc.length ? '<button type="button" class="ac-link" data-sedit aria-pressed="' + V.edit + '">' + (V.edit ? "Done" : "Edit") + "</button>" : "") + "</div>" +
      '<ol class="ac-show' + (sc.length ? "" : " is-empty") + '">' + slots + "</ol>" + (sc.length ? "" : '<p class="ac-muted ac-show-tip">Open a trophy you have earned and choose <b>Add to showcase</b> to show up to four favourites here.</p>') + "</div>" +
      '<button type="button" class="ac-trophies-btn" data-atab="trophies">' + ic("cup", 18) + "<span><b>Event trophies</b><small>" + (evs ? evs + (evs === 1 ? " event you took part in" : " events you took part in") : "Every event you take part in") + "</small></span>" + ic("right", 18) + "</button></section>";
  }

  /* ---------------- the collection ---------------- */
  function nav(all) {
    return '<nav class="ac-groups" aria-label="Achievement groups">' + GROUPS.map(function (g) {
      var l = inGroup(all, g[0]), w = l.filter(function (x) { return x.done; }).length;
      return '<button type="button" data-atab="' + g[0] + '" aria-pressed="' + (V.tab === g[0]) + '">' + ART.badge({ rar: "common", ic: g[2], size: 22 }) + "<span>" + g[1] + "</span><em>" + w + "/" + l.length + "</em></button>";
    }).join("") + "</nav>";
  }
  function inGroup(all, g) {
    if (g === "all") return all;
    if (g === "special") return all.filter(function (x) { return x.grp === "special" || (x.r === "legendary" && !x.event); });
    return all.filter(function (x) { return x.grp === g; });
  }
  function filters() {
    var F = [["all", "All"], ["progress", "In progress"], ["done", "Completed"], ["locked", "Locked"]];
    return '<div class="ac-tools"><div class="ac-seg" role="group" aria-label="Show">' + F.map(function (f) { return '<button type="button" data-af="' + f[0] + '" aria-pressed="' + (V.f === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      '<label class="ac-sel"><span class="sr-only">Rarity</span><select id="ac-rar" aria-label="Rarity"><option value="">Any rarity</option>' + RAR.map(function (r) { return '<option value="' + r + '"' + (V.rar === r ? " selected" : "") + ">" + RNAME[r] + "</option>"; }).join("") + "</select></label>" +
      '<label class="ac-search">' + ic("search", 15) + '<input type="search" id="ac-q" placeholder="Search achievements" aria-label="Search achievements" value="' + esc(V.q) + '"></label></div>';
  }
  function filtered(l) {
    var q = V.q.trim().toLowerCase();
    if (q) l = l.filter(function (x) { return ((x.myst ? "secret " + (x.hint || "") : x.name + " " + x.note) + " " + x.subt + " " + RNAME[x.r]).toLowerCase().indexOf(q) >= 0; });
    if (V.rar) l = l.filter(function (x) { return x.r === V.rar; });
    if (V.f === "done") l = l.filter(function (x) { return x.done; });
    else if (V.f === "progress") l = l.filter(function (x) { return !x.done && !x.gone && x.status !== "coming" && (x.have || 0) > 0; });
    else if (V.f === "locked") l = l.filter(function (x) { return !x.done && (x.gone || x.status === "coming" || !(x.have > 0)); });
    return l;
  }
  function sections(l, g) {
    var secs = [], by = {};
    l.forEach(function (x) {
      var k = g === "special" && x.grp !== "special" ? "legends" : x.subk, t = g === "special" && x.grp !== "special" ? "Legendary feats" : x.subt;
      if (!by[k]) { by[k] = { k: k, t: t, l: [], ev: x.event || null, ended: false }; secs.push(by[k]); }
      by[k].l.push(x); if (x.cat === "legacy") by[k].ended = true;
    });
    if (g === "season") {
      // events on now or coming first, ended ones last (their archive); each in date order
      secs.sort(function (a, b) { return (a.ended - b.ended) || String((evOf(a.ev) || {}).start || "").localeCompare(String((evOf(b.ev) || {}).start || "")) || (a.k > b.k ? 1 : -1); });
    }
    return secs;
  }
  function garland() {
    var lights = "", i, cols = ["#e8c25a", "#d8434b", "#f6efd6", "#6cc985"];
    for (i = 0; i < 13; i++) lights += '<circle class="ac-light" style="--i:' + i + '" cx="' + (14 + i * 28) + '" cy="' + (17 + (i % 2 ? 5 : 0)) + '" r="3.1" fill="' + cols[i % 4] + '"/>';
    var needles = "";
    for (i = 0; i < 36; i++) needles += '<path d="M' + (4 + i * 10) + " " + (10 + Math.sin(i) * 3).toFixed(1) + "l6 " + (i % 2 ? 7 : -5) + '" stroke="' + (i % 3 ? "#2f7a46" : "#1d5a32") + '" stroke-width="3" stroke-linecap="round"/>';
    return '<svg class="ac-garland" viewBox="0 0 370 30" preserveAspectRatio="none" aria-hidden="true">' + '<path d="M0 10Q92 28 185 10T370 10" fill="none" stroke="#1d5a32" stroke-width="5"/>' + needles +
      '<path d="M0 14Q92 32 185 14T370 14" fill="none" stroke="#c8363f" stroke-width="1.6" opacity=".8"/>' + lights + "</svg>";
  }
  function snowflake(x, y, s) { return '<svg class="ac-flake" style="left:' + x + ";top:" + y + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2M4 11l2.4 1L4 13M20 11l-2.4 1 2.4 1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'; }
  function secHead(s) {
    var ev = s.ev ? evOf(s.ev) : null, w = s.l.filter(function (x) { return x.done; }).length;
    var theme = ev && ev.theme === "xmas" ? "xmas" : ev && ev.theme === "newyear" ? "ny" : "";
    var dates = s.l[0] && s.l[0].dates ? s.l[0].dates : "";
    var deco = theme === "xmas" ? garland() + snowflake("6%", "14px", 12) + snowflake("90%", "10px", 10) + snowflake("70%", "40px", 9)
      : theme === "ny" ? '<span class="ac-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' : "";
    return '<header class="ac-sech' + (theme ? " t-" + theme : "") + (s.ended ? " is-archive" : "") + '">' + deco + "<h4>" + esc(s.t) + (s.ended ? ' <span class="ac-arch">Archive</span>' : "") + "</h4>" +
      "<span>" + w + " / " + s.l.length + "</span>" + (dates ? '<p class="ac-muted">' + esc(dates) + (s.ended ? ". Earned ones are yours for good; nothing more can be earned." : "") + "</p>" : "") +
      (s.k === "newyear2027" && !s.ended ? '<p class="ac-muted">Free for everyone. They count only during the New Year event (31 December 2026 \u2013 7 January 2027, Lisbon time); trying things in a preview never earns them.</p>' : "") + "</header>";
  }
  function eggSection() {
    var E = window.SL_EGGS; if (!E) return "";
    var got = E.got(), list = E.list(), n = list.filter(function (e) { return got[e.id]; }).length;
    return '<section class="ac-sec ac-eggs"><header class="ac-sech t-egg"><h4>Secret Easter eggs</h4><span>' + n + " / " + list.length + '</span><p class="ac-muted">Little surprises hidden around SnakeList. Find all ' + list.length + " for the Golden Egg Hunter trophy.</p></header>" +
      '<ul class="ac-egglist">' + list.map(function (e) {
        var f = !!got[e.id];
        return '<li class="ac-eggt' + (f ? " is-found" : "") + '" data-egg="' + esc(e.id) + '">' + ART.egg(f, 40) + "<span><b>" + (f ? esc(e.name) : "???") + "</b><small>" + (f ? esc(e.how) + (when(got[e.id]) ? " &middot; found " + esc(when(got[e.id])) : "") : "Hint: " + esc(e.hint)) + "</small></span></li>";
      }).join("") + "</ul></section>";
  }
  function collection(all) {
    var g = V.tab, l = filtered(inGroup(all, g)), h = hero(all) + nav(all) + filters();
    var G = GROUPS.filter(function (x) { return x[0] === g; })[0];
    h += '<div class="ac-ghead"><h3>' + esc(G[1]) + '</h3><p class="ac-muted">' + esc(G[3]) + "</p></div>";
    if (g === "special" && !V.q && V.f === "all" && !V.rar) h += eggSection();
    if (!l.length) h += '<p class="ac-muted ac-none">No achievements match. Try another filter or search.</p>';
    else if (g === "all" && V.f === "all" && !V.q && !V.rar) {
      // All: each group in turn, a few at a time is not needed - the grid is light; groups keep it easy to scan
      GROUPS.slice(1).forEach(function (gg) {
        var ll = all.filter(function (x) { return x.grp === gg[0]; }); if (!ll.length) return;
        h += '<section class="ac-sec"><header class="ac-sech"><h4>' + esc(gg[1]) + "</h4><span>" + ll.filter(function (x) { return x.done; }).length + " / " + ll.length + '</span></header><ul class="ac-grid">' + ll.map(cardOf).join("") + "</ul></section>";
      });
    } else sections(l, g).forEach(function (s) {
      var legends = s.l.filter(function (x) { return x.legendary; }), rest = s.l.filter(function (x) { return !x.legendary; });
      h += '<section class="ac-sec' + (s.ended ? " is-archive" : "") + '" data-sec="' + esc(s.k) + '">' + secHead(s) + (legends.length ? '<ul class="ac-legends">' + legends.map(legendCard).join("") + "</ul>" : "") + '<ul class="ac-grid">' + rest.map(card).join("") + "</ul></section>";
    });
    if (g === "season") h += '<p class="ac-muted ac-note">Seasonal achievements are the same for everyone. Doors recovered with subscriber skips don’t count, and a limited achievement can only be earned while its event is on - visiting an event again later never earns it.</p>';
    // R43: a tiny egg, tucked away at the very bottom
    var found = window.SL_EGGS && window.SL_EGGS.has("tiny-egg");
    h += '<div class="ac-foot"><span>SnakeList Achievements</span><button type="button" class="ac-tinyegg' + (found ? " is-found" : "") + '" data-tinyegg aria-label="' + (found ? "The tiny egg you found" : "A tiny egg") + '">' + ART.egg(!!found, 16) + "</button></div>";
    return h;
  }
  function cardOf(x) { return x.legendary ? card(x) : card(x); }

  /* ---------------- details ---------------- */
  function detail(it) {
    var sc = showcase(), feat = sc.indexOf(it.id) >= 0, EV = window.SL_EVENTS;
    var cur = EV && EV.cursor && EV.cursor.showItem && it.reward && it.reward.cursor;
    var big = it.ic === "serpent" && it.theme === "xmas" ? ART.serpent(150) : badge(it, 150);
    var rows = "";
    rows += "<dt>" + (it.myst ? "Hint" : "How to earn it") + "</dt><dd>" + esc(it.myst ? it.hint || "Keep exploring SnakeList." : it.note) + "</dd>";
    if (it.event) rows += "<dt>Event</dt><dd>" + esc(evName(it.event)) + (it.dates ? '<br><span class="ac-muted">' + esc(it.dates) + "</span>" : "") + "</dd>";
    rows += "<dt>Status</dt><dd>" + (it.done ? (when(it.got, true) ? "Earned on " + when(it.got, true) : "Earned (the date wasn’t saved back then)") : it.gone ? "No longer obtainable - it could only be earned during its event." : it.status === "coming" ? "Opens when its event starts." : (it.have || 0) > 0 ? "In progress" : "Not started yet") + "</dd>";
    if (!it.done && !it.gone && !it.myst && it.goal) rows += "<dt>Progress</dt><dd>" + bar(it.have || 0, it.goal, it.name) + '<span class="ac-muted">' + nf(it.have || 0) + " / " + nf(it.goal) + "</span></dd>";
    var rw = it.reward && !it.myst ? '<div class="ac-reward' + (it.done ? " is-got" : "") + '"><span class="ac-reward-ic">' + ic("gift", 22) + "</span><span><small>" + (it.done ? "Reward unlocked" : "Reward") + "</small><b>" + esc(it.reward.text) + "</b>" +
      (cur ? '<button type="button" class="ac-btn" data-aequip="' + esc(it.reward.cursor) + '">' + (it.done ? "Preview and use" : "Preview") + "</button>" : "") + "</span></div>" : "";
    return '<div class="ac-det r-' + it.r + (it.theme ? " t-" + it.theme : "") + (it.r === "legendary" ? " is-legend" : "") + '">' +
      '<button type="button" class="ac-back" data-aback>' + ic("back", 16) + " Back</button>" +
      '<div class="ac-det-top"><span class="ac-det-art' + (it.done ? "" : " is-off") + '">' + big + "</span><div><p class=\"ac-kick\">" + esc(GNAME[it.grp] || "") + " &middot; " + esc(it.subt) + "</p><h3>" + esc(it.myst ? "Secret achievement" : it.name) + "</h3>" + rtag(it.r) + (it.limitedLabel ? '<span class="ac-ltd">Limited</span>' : "") + "</div></div>" +
      "<dl>" + rows + "</dl>" + rw +
      (it.done ? '<button type="button" class="ac-btn ac-feat' + (feat ? " is-on" : "") + '" data-afeat="' + esc(it.id) + '" aria-pressed="' + feat + '">' + ic("star", 15) + (feat ? " In your showcase" : " Add to showcase") + "</button>" : "") + "</div>";
  }

  /* ---------------- Trophies (R47): every event you took part in ---------------- */
  function adventInfo(evId) {
    var EV = window.SL_EVENTS, out = { doors: 0, rewards: [] };
    try {
      if (EV && EV.advent && EV.advent.event && EV.advent.event.id === evId) {
        var st = EV.advent.stats(); out.doors = st.covered != null ? st.covered : st.doors || 0;
        out.rewards = (EV.advent.inventory() || []).filter(function (x) { return x.owned && !x.premium; });
        out.total = EV.advent.event.advent ? EV.advent.event.advent.days : 24;
        return out;
      }
    } catch (e) {}
    // without the events system: what this browser saved
    var s = lsGet("sl-ev-advent:" + evId + ":local", null);
    if (s && s.doors) { out.doors = Object.keys(s.doors).length; out.total = 24; out.first = Object.keys(s.doors).map(function (d) { return +s.doors[d].at || 0; }).filter(Boolean).sort()[0] || 0; }
    return out;
  }
  function trophyEvents(all) {
    var vis = lsGet("sl-ev-visits", {}) || {}, raw = lsGet("sl-ev-ach", {}) || {}, cfg = evCfg(), out = [];
    evList().forEach(function (ev) {
      var ach = all.filter(function (x) { return x.event === ev.id && x.done; });
      // seasonal awards saved in this browser even if the events system isn't running right now
      if (cfg && cfg.achievements) cfg.achievements.forEach(function (a) { if (a.event === ev.id && raw[a.id] && !ach.some(function (x) { return x.id === a.id; })) ach.push({ id: a.id, name: a.name, note: a.desc, r: a.rar === "mythic" ? "legendary" : a.rar || "common", ic: a.icon, theme: ev.theme === "xmas" ? "xmas" : ev.id === "newyear2027" ? "ny" : "", got: raw[a.id], done: true, event: ev.id, grp: "season", subt: ev.short || ev.name }); });
      var adv = adventInfo(ev.id), v = vis[ev.id];
      if (!ach.length && !v && !adv.doors) return;
      var dates = ach.map(function (x) { return Date.parse(x.got); }).concat([Date.parse(v), adv.first || NaN]).filter(function (t) { return isFinite(t) && t > 0; }).sort();
      out.push({ ev: ev, ach: ach, adv: adv, since: dates[0] || null, n: ach.length + (adv.rewards ? adv.rewards.length : 0) });
    });
    return out;
  }
  function evTheme(ev) { return ev.theme === "xmas" ? "xmas" : ev.theme === "newyear" ? "ny" : ev.theme || ""; }
  function evStatus(ev) {
    var EV = window.SL_EVENTS, now = EV && EV.time && EV.time.now ? EV.time.now() : Date.now();
    try { if (EV && EV.evMs) { if (now >= EV.evMs(ev, "end")) return "Ended"; if (now >= EV.evMs(ev, "start")) return "On now"; return "Coming"; } } catch (e) {}
    var e = Date.parse(ev.end), s = Date.parse(ev.start); return now >= e ? "Ended" : now >= s ? "On now" : "Coming";
  }
  function trophies(all) {
    var T = trophyEvents(all);
    var h = '<div class="ac-tro"><button type="button" class="ac-back" data-aback>' + ic("back", 16) + ' Achievements</button><div class="ac-ghead"><h3>Event trophies</h3><p class="ac-muted">One trophy for every SnakeList event you have taken part in. Open one to see all the awards you got there.</p></div>';
    if (!T.length) return h + '<div class="ac-empty">' + ART.trophy("", 88) + "<p><b>No event trophies yet.</b></p><p class=\"ac-muted\">Take part in a SnakeList event - open a door of the Christmas Advent Calendar, for example - and its trophy appears here for good.</p></div></div>";
    return h + '<ul class="ac-trolist">' + T.map(function (t) {
      var st = evStatus(t.ev);
      return '<li class="ac-trocard t-' + evTheme(t.ev) + '"><button type="button" data-trophy="' + esc(t.ev.id) + '">' + ART.trophy(evTheme(t.ev), 84) +
        "<span><b>" + esc(t.ev.name) + "</b><small>" + (t.since ? "Taking part since " + esc(when(t.since)) : "You took part") + '</small><em><span class="ac-pill' + (st === "On now" ? " is-on" : "") + '">' + st + "</span>" + t.ach.length + (t.ach.length === 1 ? " achievement" : " achievements") + (t.adv.doors ? " &middot; " + t.adv.doors + " Advent doors" : "") + "</em></span>" + ic("right", 18) + "</button></li>";
    }).join("") + "</ul></div>";
  }
  function trophyDetail(all, id) {
    var t = trophyEvents(all).filter(function (x) { return x.ev.id === id; })[0];
    var h = '<div class="ac-tro"><button type="button" class="ac-back" data-aback>' + ic("back", 16) + " Event trophies</button>";
    if (!t) return h + '<p class="ac-muted ac-none">Nothing from this event yet.</p></div>';
    var ev = t.ev, th = evTheme(ev), EV = window.SL_EVENTS;
    h += '<div class="ac-trohero t-' + th + '">' + (th === "xmas" ? garland() : "") + ART.trophy(th, 110) + "<div><p class=\"ac-kick\">" + esc(evStatus(ev)) + "</p><h3>" + esc(ev.name) + "</h3><p>" + (t.since ? "Taking part since " + esc(when(t.since, true)) + "." : "") + "</p></div></div>";
    var ach = t.ach.slice().sort(function (a, b) { return String(a.got).localeCompare(String(b.got)); });
    h += '<section class="ac-sec"><header class="ac-sech"><h4>Achievements earned</h4><span>' + ach.length + "</span></header>" +
      (ach.length ? '<ul class="ac-awards">' + ach.map(function (x) { return '<li><button type="button" data-ao="' + esc(x.id) + '">' + badge(x, 48) + "<span><b>" + esc(x.name) + "</b><small>" + (when(x.got) ? "Earned " + esc(when(x.got)) : "Earned") + "</small></span>" + rtag(x.r) + "</button></li>"; }).join("") + "</ul>"
        : '<p class="ac-muted">No achievements from this event yet.</p>') + "</section>";
    if (t.adv.doors) {
      var art = function (x) { try { return EV && EV.art ? (x.grand ? EV.art.serpent("") : EV.art.item(x.def)) : ""; } catch (e) { return ""; } };
      h += '<section class="ac-sec"><header class="ac-sech"><h4>Advent Calendar</h4><span>' + t.adv.doors + " / " + (t.adv.total || 24) + " doors</span></header>" + bar(t.adv.doors, t.adv.total || 24, "Advent doors opened") +
        (t.adv.rewards && t.adv.rewards.length ? '<ul class="ac-rewards">' + t.adv.rewards.map(function (x) { return '<li class="' + (x.grand ? "is-grand" : "") + '"><span class="ac-rw-art">' + art(x) + "</span><b>" + esc(x.name) + "</b><small>" + esc(x.grand ? "Grand prize" : x.bonus ? "Subscriber bonus" : "Door " + x.day) + "</small></li>"; }).join("") + "</ul>"
          : '<p class="ac-muted">Your Cabin rewards from this calendar show here while the Christmas event is loaded.</p>') + "</section>";
    }
    var left = all.filter(function (x) { return x.event === ev.id && !x.done && !x.gone && x.status !== "coming"; }).length;
    if (left && evStatus(ev) === "On now") h += '<p class="ac-muted">' + left + " more " + (left === 1 ? "achievement" : "achievements") + ' can still be earned while the event is on. <button type="button" class="ac-link" data-atab="season">See them</button></p>';
    return h + "</div>";
  }

  /* ---------------- drawing ---------------- */
  var lastHtml = "";
  function box() { return D.getElementById("sl-achbody"); }
  function render(force) {
    var b = box(); if (!b) return;
    var dlg = D.getElementById("sl-achdlg"); if (dlg && !dlg.classList.contains("ac-dlg")) { dlg.classList.add("ac-dlg"); bind(dlg); }
    defsOnce();
    var all = items(), h;
    if (V.det) { var it = all.filter(function (x) { return x.id === V.det; })[0]; if (!it) { var tx = trophyEvents(all); tx.forEach(function (t) { t.ach.forEach(function (a) { if (a.id === V.det) it = a; }); }); if (it) { it.r = it.r || "common"; it.subt = it.subt || ""; } } h = it ? detail(it) : (V.det = null, null); }
    if (!h) h = V.tab === "trophies" ? (V.ev ? trophyDetail(all, V.ev) : trophies(all)) : collection(all);
    if (h === lastHtml && !force && b.firstChild) return;
    var y = b.parentNode.scrollTop, qf = D.activeElement && D.activeElement.id === "ac-q";
    b.innerHTML = h; lastHtml = h;
    b.parentNode.scrollTop = y;
    if (qf) { var q = D.getElementById("ac-q"); if (q) { q.focus({ preventScroll: true }); q.setSelectionRange(q.value.length, q.value.length); } }
  }
  function scroller() { var b = box(); return b ? b.parentNode : null; }
  function setTab(t) { V.tab = t; V.det = null; V.ev = null; try { sessionStorage.setItem("sl-ach2-tab", t); } catch (e) {} }
  function go(want) {
    V.det = null; V.ev = null; V.edit = false;
    if (typeof want === "string") {
      if (want === "trophies") setTab("trophies");
      else if (/^trophy:/.test(want)) { setTab("trophies"); V.ev = want.slice(7); }
      else if (GNAME[want]) setTab(want);
      else if (OLDCAT[want]) setTab(OLDCAT[want]);
      else V.det = want;
    }
    render(true);
    var s = scroller(); if (s) s.scrollTop = 0;
  }
  function back() {
    var s = scroller();
    if (V.det) { V.det = null; render(true); if (s) s.scrollTop = V.scroll.back || 0; return true; }
    if (V.tab === "trophies" && V.ev) { V.ev = null; render(true); return true; }
    if (V.tab === "trophies") { setTab("all"); render(true); if (s) s.scrollTop = 0; return true; }
    return false;
  }
  function focusFirst(sel) { var b = box(); var e = b && b.querySelector(sel); if (e) try { e.focus({ preventScroll: true }); } catch (x) {} }
  function bind(dlg) {
    if (dlg._acBound) return; dlg._acBound = 1;
    dlg.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("[data-atab],[data-ao],[data-aback],[data-afeat],[data-aequip],[data-af],[data-trophy],[data-sedit],[data-smove],[data-sdel],[data-tinyegg],[data-eggtrophy]");
      if (!t || !dlg.contains(t)) return;
      var s = scroller(), d = t.dataset;
      if (d.atab) {
        setTab(d.atab); render(true);
        // a group: the list comes into view (the overview scrolls up out of the way); Trophies: from the top
        var nv = box() && box().querySelector(".ac-groups");
        if (s) s.scrollTop = d.atab === "trophies" || !nv ? 0 : Math.max(0, nv.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 8);
        focusFirst('[data-atab="' + d.atab + '"]'); return;
      }
      if (d.ao) { V.scroll.back = s ? s.scrollTop : 0; V.det = d.ao; render(true); if (s) s.scrollTop = 0; focusFirst("[data-aback]"); return; }
      if (t.hasAttribute("data-aback")) { var was = V.det; back(); if (was) focusFirst('[data-ao="' + was + '"]'); return; }
      if (d.trophy) { V.ev = d.trophy; render(true); if (s) s.scrollTop = 0; focusFirst("[data-aback]"); return; }
      if (d.af) { V.f = d.af; render(true); focusFirst('[data-af="' + d.af + '"]'); return; }
      if (d.afeat) { var sc = showcase(), id = d.afeat; sc = sc.indexOf(id) >= 0 ? sc.filter(function (x) { return x !== id; }) : sc.concat(id).slice(-4); setShowcase(sc); render(true); focusFirst("[data-afeat]"); return; }
      if (t.hasAttribute("data-sedit")) { V.edit = !V.edit; render(true); focusFirst("[data-sedit]"); return; }
      if (d.smove) { var p = d.smove.split(":"), i = +p[0], j = i + +p[1], a = showcase().filter(function (id2) { return window.SL_ACH.earned(id2) != null || isEventEarned(id2); }); if (j >= 0 && j < a.length) { var tmp = a[i]; a[i] = a[j]; a[j] = tmp; setShowcase(a); } render(true); return; }
      if (d.sdel) { setShowcase(showcase().filter(function (x) { return x !== d.sdel; })); render(true); return; }
      if (d.aequip) { var EV = window.SL_EVENTS; if (EV && EV.cursor && EV.cursor.showItem) { window.SL_ACH.close && window.SL_ACH.close(); EV.cursor.showItem(d.aequip); } return; }
      if (t.hasAttribute("data-tinyegg")) { eggFx(t, "pop"); window.SL_EGGS && window.SL_EGGS.found("tiny-egg"); return; }
      if (t.hasAttribute("data-eggtrophy")) { trophyTap(t); return; }
    });
    dlg.addEventListener("input", function (e) { if (e.target.id === "ac-q") { V.q = e.target.value; render(); } });
    dlg.addEventListener("change", function (e) { if (e.target.id === "ac-rar") { V.rar = e.target.value; render(); var r = D.getElementById("ac-rar"); if (r) r.focus({ preventScroll: true }); } });
  }
  function isEventEarned(id) { var r = lsGet("sl-ev-ach", {}) || {}; return r[id] != null; }

  /* ---------------- unlock toast and reveal ---------------- */
  function region() { return D.getElementById("ach-toast-region") || D.body; }
  function asItem(b) { var p = place(b); return Object.assign({}, b, { r: b.rar === "mythic" ? "legendary" : RAR.indexOf(b.rar) >= 0 ? b.rar : "common", theme: b.xmas ? "xmas" : b.event === "newyear2027" ? "ny" : "", subt: p[2], grp: p[0] }); }
  function toast(b) {
    var it = asItem(b), el = D.createElement("div");
    el.className = "ac-toast r-" + it.r + (calm() ? " is-calm" : ""); el.setAttribute("role", "status");
    el.innerHTML = '<span class="ac-toast-art">' + badge(it, 40) + '</span><span><small>Achievement unlocked</small><b>' + esc(it.name) + "</b></span>" + rtag(it.r);
    region().appendChild(el);
    setTimeout(function () { el.classList.add("out"); }, 3800); setTimeout(function () { el.remove(); }, 4300);
  }
  function celebrate(b, done) {
    var it = asItem(b), big = it.r === "legendary", el = D.createElement("div"), fin = false;
    el.className = "ac-reveal r-" + it.r + (big ? " is-big" : "") + (it.theme ? " t-" + it.theme : "") + (calm() ? " is-calm" : "");
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Achievement unlocked: " + it.name);
    var parts = "";
    if (big && !calm()) for (var i = 0; i < 14; i++) parts += '<i style="--a:' + (i * 360 / 14) + "deg;--d:" + (i % 3) * 60 + 'ms"></i>';
    el.innerHTML = '<div class="ac-reveal-card"><span class="ac-reveal-glow" aria-hidden="true"></span><span class="ac-reveal-parts" aria-hidden="true">' + parts + "</span>" +
      '<span class="ac-reveal-art">' + (it.ic === "serpent" && it.theme === "xmas" ? ART.serpent(150) : badge(it, big ? 150 : 112)) + "</span>" +
      '<p class="ac-kick">Achievement unlocked</p><h3>' + esc(it.name) + "</h3>" + rtag(it.r) + "<p>" + esc(it.note) + "</p>" +
      (it.reward ? '<p class="ac-reveal-rw">' + ic("gift", 15) + " " + esc(it.reward.text) + "</p>" : "") +
      '<div class="ac-reveal-btns"><button type="button" class="ac-btn" data-c="view">View</button><button type="button" class="ac-btn ac-btn-p" data-c="ok">Nice!</button></div></div>';
    D.body.appendChild(el);
    var close = function () { if (fin) return; fin = true; el.classList.add("out"); setTimeout(function () { el.remove(); if (done) done(); }, calm() ? 0 : 240); };
    el.addEventListener("click", function (e) { var c = e.target.closest("[data-c]"); if (e.target === el || (c && c.dataset.c === "ok")) close(); else if (c && c.dataset.c === "view") { close(); window.SL_openAch && window.SL_openAch(it.id); } });
    el.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(); } });
    // v7.04: never pull the keyboard away from a box the person is typing in (it closed the Sightings place list mid-typing)
    setTimeout(function () { var a = D.activeElement, typing = a && a !== D.body && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
      var f = !typing && el.querySelector('[data-c="ok"]'); if (f) try { f.focus({ preventScroll: true }); } catch (x) {} }, 60);
    setTimeout(close, big ? 9000 : 6500);
  }
  function eggToast(id, n, total) {
    var e = (window.SL_EGGS.list().filter(function (x) { return x.id === id; })[0]) || { name: "" }, el = D.createElement("div");
    el.className = "ac-toast is-egg" + (calm() ? " is-calm" : ""); el.setAttribute("role", "status");
    el.innerHTML = '<span class="ac-toast-art">' + ART.egg(true, 34) + '</span><span><small>Secret egg found! ' + n + " of " + total + "</small><b>" + esc(e.name) + "</b></span>";
    region().appendChild(el);
    setTimeout(function () { el.classList.add("out"); }, 3800); setTimeout(function () { el.remove(); }, 4300);
    if (D.getElementById("sl-achdlg") && !D.getElementById("sl-achdlg").hidden) setTimeout(function () { render(true); }, 50);
  }

  /* ---------------- R43: the secret Easter eggs (harmless; nothing in normal use changes) ---------------- */
  var EGG = window.SL_EGGS;
  function eggFx(el, kind) { if (!el || calm()) return; el.classList.remove("ac-fx-" + kind); void el.offsetWidth; el.classList.add("ac-fx-" + kind); setTimeout(function () { el.classList.remove("ac-fx-" + kind); }, 1400); }
  // a little snake that slithers across the bottom of the screen (or a snake ring for the ouroboros) - never in the way
  function critter(kind) {
    if (calm()) return;
    var el = D.createElement("div"); el.className = "ac-critter is-" + kind; el.setAttribute("aria-hidden", "true");
    el.innerHTML = kind === "ring"
      ? '<svg viewBox="0 0 120 120" width="120" height="120">' + ART.snake("M60 18a42 42 0 1 1-30 12", "#5fbf78", 9) + ART.head(28, 31, -48, "#5fbf78", 1.6) + "</svg>"
      : '<svg viewBox="0 0 160 40" width="160" height="40">' + ART.snake("M6 24c12-14 22 10 34 0s22 10 34 0 22 10 34 0 14 4 22-2", "#5fbf78", 6) + ART.head(134, 21, -20, "#5fbf78", 1.3) + "</svg>";
    D.body.appendChild(el); setTimeout(function () { el.remove(); }, 3200);
  }
  var titleT = [];
  D.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var em = t.closest(".sl-title em, .sl-titletext em");
    if (em) { var n = performance.now(); titleT = titleT.filter(function (x) { return n - x < 3000; }); titleT.push(n); if (titleT.length >= 5) { titleT = []; eggFx(em, "wiggle"); EGG.found("title-list"); } }
  }, true);
  var trophyT = [];
  function trophyTap(t) { var n = performance.now(); trophyT = trophyT.filter(function (x) { return n - x < 4000; }); trophyT.push(n); eggFx(t, "tap"); if (trophyT.length >= 7) { trophyT = []; eggFx(t, "shine"); EGG.found("trophy-shine"); } }
  D.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "search") return;
    var v = String(e.target.value || "").trim().toLowerCase();
    if (v === "hiss" && !EGG.has("search-hiss")) { critter("slither"); EGG.found("search-hiss"); }
    else if (v === "hiss") critter("slither");
    if (v === "ouroboros") { critter("ring"); EGG.found("search-ouroboros"); }
  }, true);
  var SEQ = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"], seqI = 0;
  D.addEventListener("keydown", function (e) {
    var a = D.activeElement, typing = a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey) { seqI = 0; return; }
    if (e.key === SEQ[seqI]) { seqI++; if (seqI === SEQ.length) { seqI = 0; critter("slither"); EGG.found("arrow-dance"); } }
    else seqI = e.key === SEQ[0] ? 1 : 0;
  }, true);
  // press and hold the Snakes seen number for two seconds (the click after a successful hold is swallowed)
  var holdT = 0, holdX = 0, holdY = 0, swallow = false;
  D.addEventListener("pointerdown", function (e) {
    var n = e.target && e.target.closest && e.target.closest("#sl-seen-n"); if (!n) return;
    holdX = e.clientX; holdY = e.clientY; clearTimeout(holdT);
    holdT = setTimeout(function () { swallow = true; eggFx(n, "pulse"); EGG.found("seen-hold"); setTimeout(function () { swallow = false; }, 1500); }, 2000);
  }, true);
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (k) { D.addEventListener(k, function () { clearTimeout(holdT); }, true); });
  D.addEventListener("pointermove", function (e) { if (holdT && (Math.abs(e.clientX - holdX) > 12 || Math.abs(e.clientY - holdY) > 12)) clearTimeout(holdT); }, true);
  D.addEventListener("click", function (e) { if (swallow && e.target && e.target.closest && e.target.closest("#sl-seen-n")) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
  D.addEventListener("contextmenu", function (e) { if (e.target && e.target.closest && e.target.closest("#sl-seen-n")) e.preventDefault(); }, true);

  window.SL_ACH_UI = { ready: true, render: render, go: go, back: back, toast: toast, celebrate: celebrate, eggToast: eggToast, state: V, items: items, trophyEvents: function () { return trophyEvents(items()); } };
  // the panel may already be open (opened while these files were loading)
  var dlg0 = D.getElementById("sl-achdlg"); if (dlg0 && !dlg0.hidden) render(true);
})();
