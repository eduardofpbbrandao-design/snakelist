/* SnakeList - Snake ID Game (presentation round P17, area "quiz").
   Loaded by the "Snake ID Game" card at the top of the Quiz tab (block sl-idg-boot in snakelist-synced.html) - never with
   the homepage. A setup screen with the checklist's own filters, then 10 mixed questions with a big credited photo, an
   explanation after every answer and a results screen.
   Everything comes from data SnakeList already has - nothing is guessed:
     photos + credits   SL_PHOTOS / SL_LIC (licence-allowed photos only, never an illustration; the sheets' cropped copy)
     filters            SL_CK.pass (exactly the checklist's rules: Venomous, Non-venomous, Danger to humans, family, country,
                        habitat, colour, pattern), SL_HABITATS (habitat lists), SL_TRAIT_LIST (colour / pattern labels)
     danger             SL_DANGER / SL_DANGER_LABEL / SL_DANGER_HTML (data/danger.json - the species pages' category)
     venom              the card's venomous flag + SL_VENOM_WORD
     reproduction       SL_SCI.repro (#sci-data: lays eggs / live young / unknown - unknown is never asked)
     family             the card + data/family-info.json (common names)
     countries          the card's recorded countries
   Achievements: a finished round counts in sl-quiz-rounds (like every quiz); a species named right from its photo counts for
   Sharp Eyes (sl-quiz-photo-ok) with the Snake ID Challenge's no-farming rule (only the first time a snake is named).
   window.SL_IDG = { open(), active() } */
(function () {
  "use strict";
  if (window.SL_IDG) return;
  var W = window, D = document;
  var panel = D.getElementById("quiz-panel"), lv = D.getElementById("quiz-levels");
  if (!panel || !lv) return;
  function $(id) { return D.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var REDUCED = W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ROUND = 10, MIN = 6;
  var TYPES = {
    name: { tag: "Identify the species" },
    family: { tag: "Which family?" },
    habitat: { tag: "Habitat" },
    genus: { tag: "Look-alikes: same genus" },
    repro: { tag: "Eggs or live young?" },
    country: { tag: "Where does it live?" }
  };
  var DIFF = { easy: "Easy", medium: "Medium", hard: "Hard" };
  var DIFF_NOTE = { easy: "well-known snakes", medium: "more species, trickier choices", hard: "any snake, look-alike answers" };
  var REGION_SEC = /Madagascar|Borneo|America|Africa|Asia|Australia|Guinea|Europe|Middle East|Caribbean/;

  // ---------- data (built once, the first time the game opens) ----------
  var GHAB = {}; // genus -> { habitat kind: how many of its species SnakeList lists there }
  var P = null, BY = {}, FAMS = [], COUNTRIES = [], HABSEC = [], FAMINFO = {}, COLOURS = [], PATTERNS = [];
  function tile(id) { // the species' photo in SnakeList's photo sheets
    var S = W.SL_PHOTOS, it = S && S.items[id];
    if (!it || /illustration/i.test(it[2] || "")) return null;
    var col = it[1] % S.cols, row = Math.floor(it[1] / S.cols);
    return "background-image:url('" + S.path.replace("%d", it[0]) + "');background-size:" + S.cols * 100 + "% " + S.rows * 100 + "%;background-position:" +
      (S.cols > 1 ? col / (S.cols - 1) * 100 : 0) + "% " + (S.rows > 1 ? row / (S.rows - 1) * 100 : 0) + "%";
  }
  function credit(id) {
    var S = W.SL_PHOTOS, it = S && S.items[id];
    if (!it) return "";
    return W.SL_LIC && W.SL_LIC.item ? W.SL_LIC.item(it) : it[2] ? "Photo &copy; " + esc(it[2]) : "";
  }
  function build() {
    if (P) return P;
    P = [];
    var F = W.SL_FACTS || {}, EXT = F.EXTINCT || {}, spots = F.spotsOf || function () { return 0; };
    var famN = {}, cN = {};
    D.querySelectorAll("#grid .card").forEach(function (c) {
      var id = c.dataset.id; if (!id || EXT[id] || !tile(id)) return;
      var nm = c.querySelector(".card-name"); if (!nm) return;
      var isSci = nm.classList.contains("is-sci"), sciEl = c.querySelector(".card-sci");
      var sci = isSci ? nm.textContent.trim() : ((sciEl && sciEl.textContent) || "").trim();
      var x = { id: id, name: nm.textContent.trim(), sci: sci, isSci: isSci, fam: c.dataset.family || "", type: c.dataset.type || "",
        genus: sci.split(/\s+/)[0] || "", cont: (c.dataset.continents || "").split("|").filter(Boolean), countries: (c.dataset.countries || "").split("|").filter(Boolean),
        pop: c.dataset.popular === "1", spots: spots(c), ven: c.dataset.venomous === "1",
        dg: W.SL_DANGER ? W.SL_DANGER(id) : "unknown", repro: W.SL_SCI ? W.SL_SCI.repro(id) : "unknown", hab: [] };
      if (!x.name || !x.sci) return;
      P.push(x); BY[id] = x;
      if (x.fam) famN[x.fam] = (famN[x.fam] || 0) + 1;
      x.countries.forEach(function (k) { cN[k] = (cN[k] || 0) + 1; });
    });
    FAMS = Object.keys(famN).sort().map(function (f) { return { k: f, n: famN[f] }; });
    COUNTRIES = Object.keys(cN).sort(function (a, b) { return dn(a).localeCompare(dn(b)); }).map(function (k) { return { k: k, n: cN[k] }; });
    // the habitat kinds (Rainforests, Deserts & dunes...): every snake in any habitat of that section (SL_HABITATS, the checklist's own lists)
    var H = W.SL_HABITATS, n = 0;
    HABSEC = [];
    if (H && H.sections) H.sections.forEach(function (s) {
      var subs = s[1].map(function () { return n++; });
      if (REGION_SEC.test(s[0])) return;
      var set = {}, cnt = 0;
      subs.forEach(function (k) { H.ids(k).forEach(function (sid) { if (!set[sid]) { set[sid] = 1; if (BY[sid]) cnt++; } }); });
      var si = HABSEC.length;
      HABSEC.push({ name: s[0], subs: subs, set: set, n: cnt });
      Object.keys(set).forEach(function (sid) { if (BY[sid]) BY[sid].hab.push(si); var g = sid.split("-")[0]; (GHAB[g] = GHAB[g] || {})[si] = (GHAB[g][si] || 0) + 1; });
    });
    var TL = W.SL_TRAIT_LIST ? W.SL_TRAIT_LIST() : [];
    var lab = function (k) { var t = TL.filter(function (x) { return x.key === k; })[0]; return t ? t.label : ""; };
    COLOURS = ["black", "brown", "grey", "green", "yellow", "red", "orange", "blue", "white", "purple"].filter(lab).map(function (k) { return { k: k, label: lab(k) }; });
    PATTERNS = ["striped", "banded", "spotted", "blotched", "checkered", "zigzag", "plain"].filter(lab).map(function (k) { return { k: k, label: lab(k) }; });
    fetch("data/family-info.json").then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { FAMINFO = d || {}; }, function () {});
    return P;
  }
  function dn(k) { return W.SL_DISPLAY_NAME ? W.SL_DISPLAY_NAME(k) : k; }
  function famLabel(f) { var c = FAMINFO[f] && FAMINFO[f].common; return c ? f + " (" + c + ")" : f; }
  function famous(x, lvl) { return lvl === "easy" ? x.pop || x.spots >= 250 : lvl === "medium" ? x.pop || x.spots >= 40 : true; }
  function pageLink(x) {
    var inClaude = !!(W.claude && W.claude.use);
    return (inClaude ? "https://snakelist.com/species/" : "species/") + encodeURIComponent(x.id) + (inClaude ? "" : ".html");
  }

  // ---------- settings ----------
  var opt = { venom: "any", dg: [], fam: "", country: "", hab: "", col: "", pat: "", diff: "easy" };
  try { var o0 = JSON.parse(LS.get("sl-idg-opts") || "null"); if (o0) Object.keys(opt).forEach(function (k) { if (o0[k] != null && typeof o0[k] === typeof opt[k]) opt[k] = o0[k]; }); } catch (e) {}
  function save() { LS.set("sl-idg-opts", JSON.stringify(opt)); }
  function ckState() {
    var s = {};
    if (opt.venom === "ven") s.venom = true; else if (opt.venom === "non") s.safe = true;
    if (opt.dg.length) s.dg = opt.dg.slice();
    if (opt.fam) s.families = [opt.fam];
    if (opt.country) s.countries = [opt.country];
    var tr = [opt.col, opt.pat].filter(Boolean); if (tr.length) s.traits = tr;
    var hs = opt.hab !== "" && HABSEC[+opt.hab]; if (hs) s.habitats = hs.subs.slice();
    return s;
  }
  function filtered() { // every photo species the filters allow (the checklist's own rules, via SL_CK.pass)
    var s = ckState(), any = Object.keys(s).length;
    return build().filter(function (x) { return !any || !W.SL_CK || W.SL_CK.pass(x.id, s); });
  }
  function candidates() {
    var all = filtered(), d = opt.diff, out = all.filter(function (x) { return famous(x, d); });
    if (d === "hard") { var rare = all.filter(function (x) { return !famous(x, "medium"); }); if (rare.length >= ROUND * 2) out = rare.concat(shuffle(all.filter(function (x) { return famous(x, "medium"); })).slice(0, 10)); }
    return { all: all, pool: out };
  }

  // ---------- questions ----------
  function decoyNames(x, n) {
    var used = {}; used[x.name] = 1; var out = [], all = P, d = opt.diff;
    var share = function (y) { return y.cont.some(function (k) { return x.cont.indexOf(k) >= 0; }); };
    var tiers = d === "easy" ? [function (y) { return famous(y, "easy") && y.type !== x.type; }, function (y) { return famous(y, "easy"); }, function (y) { return famous(y, "medium"); }, function () { return true; }]
      : d === "medium" ? [function (y) { return famous(y, "medium") && share(y) && y.fam === x.fam; }, function (y) { return famous(y, "medium") && share(y); }, function (y) { return famous(y, "medium"); }, function () { return true; }]
      : [function (y) { return y.genus === x.genus; }, function (y) { return y.fam === x.fam && share(y); }, function (y) { return y.fam === x.fam; }, function () { return true; }];
    tiers.forEach(function (f) { if (out.length >= n) return; shuffle(all.filter(function (y) { return y.id !== x.id && !used[y.name] && f(y); })).slice(0, n - out.length).forEach(function (y) { used[y.name] = 1; out.push(y); }); });
    return out;
  }
  function siblings(x) { return P.filter(function (y) { return y.id !== x.id && y.genus === x.genus && y.name !== x.name; }); }
  // a country it is NOT recorded in: only countries never recorded for a snake that shares a continent with it, so a wrong
  // answer is never a country where it might live
  var NEAR = {};
  function farCountries(x) {
    var key = x.cont.slice().sort().join("|");
    if (!NEAR[key]) { var near = {}; P.forEach(function (y) { if (y.cont.some(function (k) { return x.cont.indexOf(k) >= 0; })) y.countries.forEach(function (c) { near[c] = 1; }); }); NEAR[key] = near; }
    var near0 = NEAR[key];
    return COUNTRIES.filter(function (c) { return !near0[c.k] && c.n >= 8 && x.countries.indexOf(c.k) < 0; }).map(function (c) { return c.k; });
  }
  // habitat kinds that are safe wrong answers: SnakeList lists no species of its genus there (the habitat lists are worked out
  // from where species are recorded, so a kind where only the snake itself is missing could still be right in real life)
  function habWrong(x) { var g = GHAB[x.id.split("-")[0]] || {}; return HABSEC.map(function (h, i) { return i; }).filter(function (i) { return x.hab.indexOf(i) < 0 && !g[i]; }); }
  // the right answer: the kind most of its genus is listed in (its typical habitat), among the ones it is listed in itself
  function habRight(x) { var g = GHAB[x.id.split("-")[0]] || {}; var best = x.hab.slice().sort(function (a, b) { return (g[b] || 0) - (g[a] || 0); }); return best[0]; }
  function can(t, x) {
    if (t === "name") return true;
    if (t === "family") return !!x.fam && FAMS.length >= 4;
    if (t === "habitat") return x.hab.length > 0 && habWrong(x).length >= 3;
    if (t === "genus") return siblings(x).length > 0;
    if (t === "repro") return x.repro === "eggs" || x.repro === "live";
    if (t === "country") return x.countries.length > 0 && farCountries(x).length >= 3;
    return false;
  }
  // each choice: { k: key, html: label, ok: bool }
  function makeQ(t, x) {
    var who = "the <b>" + esc(x.name) + "</b>" + (x.isSci ? "" : " <i>(" + esc(x.sci) + ")</i>");
    var q = { t: t, x: x, choices: [] };
    if (t === "name") {
      q.text = "Which snake is this?";
      q.choices = shuffle([x].concat(decoyNames(x, 3))).map(function (y) { return { k: y.id, html: esc(y.name) + (opt.diff !== "easy" && !y.isSci ? "<small>" + esc(y.sci) + "</small>" : ""), ok: y.id === x.id }; });
    } else if (t === "genus") {
      var sib = siblings(x), near = sib.filter(function (y) { return y.cont.some(function (k) { return x.cont.indexOf(k) >= 0; }); });
      var y = pick(near.length ? near : sib);
      q.text = "Two look-alikes from the genus <i>" + esc(x.genus) + "</i>. Which one is in the photo?";
      q.other = y;
      q.choices = shuffle([x, y]).map(function (z) { return { k: z.id, html: esc(z.name) + (z.isSci ? "" : "<small>" + esc(z.sci) + "</small>"), ok: z.id === x.id }; });
    } else if (t === "family") {
      q.text = "Which family does " + who + " belong to?";
      var big = ["Colubridae", "Viperidae", "Elapidae", "Pythonidae", "Boidae", "Natricidae", "Dipsadidae", "Lamprophiidae", "Typhlopidae", "Homalopsidae"];
      var pool = FAMS.map(function (f) { return f.k; }).filter(function (f) { return f !== x.fam; });
      var pref = opt.diff === "hard" ? pool : pool.filter(function (f) { return big.indexOf(f) >= 0; });
      var wrong = shuffle(pref.length >= 3 ? pref : pool).slice(0, 3);
      q.choices = shuffle([x.fam].concat(wrong)).map(function (f) { return { k: f, html: esc(f) + (FAMINFO[f] && FAMINFO[f].common ? "<small>" + esc(FAMINFO[f].common) + "</small>" : ""), ok: f === x.fam }; });
    } else if (t === "habitat") {
      q.text = "In which kind of habitat does SnakeList list " + who + "?";
      var right = habRight(x), notIn = shuffle(habWrong(x)).slice(0, 3);
      q.right = right;
      q.choices = shuffle([right].concat(notIn)).map(function (i) { return { k: String(i), html: esc(HABSEC[i].name), ok: i === right }; });
    } else if (t === "repro") {
      q.text = "Does " + who + " lay eggs or give birth to live young?";
      q.yn = true;
      q.choices = [{ k: "eggs", html: "Lays eggs", ok: x.repro === "eggs" }, { k: "live", html: "Gives birth to live young", ok: x.repro === "live" }];
    } else if (t === "country") {
      q.text = "In which of these countries is " + who + " recorded?";
      var rc = pick(x.countries), far = shuffle(farCountries(x)).slice(0, 3);
      q.choices = shuffle([rc].concat(far)).map(function (c) { return { k: c, html: esc(dn(c)), ok: c === rc }; });
    }
    return q;
  }
  function makeRound(pool) {
    // a mixed round: species ID most often, then the other five kinds; each snake asked once
    var deck = opt.diff === "easy" ? ["name", "name", "name", "family", "habitat", "repro", "country", "name", "repro", "habitat"]
      : opt.diff === "medium" ? ["name", "name", "family", "habitat", "genus", "repro", "country", "name", "country", "family"]
      : ["name", "genus", "family", "habitat", "genus", "repro", "country", "name", "country", "family"];
    deck = shuffle(deck);
    if (deck[0] !== "name") { var k = deck.indexOf("name"); deck[k] = deck[0]; deck[0] = "name"; } // (starts with the photo ID)
    var left = shuffle(pool.slice()), qs = [], n = Math.min(ROUND, pool.length);
    for (var i = 0; i < n; i++) {
      var t = deck[i % deck.length], at = -1;
      for (var j = 0; j < left.length; j++) if (can(t, left[j])) { at = j; break; }
      if (at < 0) { t = "name"; at = 0; }
      if (!left.length) break;
      var x = left.splice(at, 1)[0];
      qs.push(makeQ(t, x));
    }
    return qs;
  }
  // a question is fair only with exactly one right answer and no repeated labels
  function fair(q) {
    var oks = q.choices.filter(function (c) { return c.ok; }).length, labels = {}, dup = false;
    q.choices.forEach(function (c) { if (labels[c.html]) dup = true; labels[c.html] = 1; });
    return oks === 1 && !dup && q.choices.length >= 2;
  }

  // ---------- screens ----------
  var box = D.createElement("div"); box.className = "idg"; box.id = "idg"; box.hidden = true;
  box.setAttribute("aria-live", "off");
  panel.appendChild(box);
  var st = null;
  function setOn(on) {
    box.hidden = !on; panel.classList.toggle("idg-on", on);
    if (on) { lv.hidden = true; var qp = $("quiz-play"); if (qp) qp.hidden = true; var pq = $("pq"); if (pq) pq.hidden = true; }
    else { st = null; if (W.SL_QUIZ_LEVELS) W.SL_QUIZ_LEVELS(); else lv.hidden = false; }
  }
  function top() {
    // bring the game's top to the top of the screen (under a sticky header, if there is one)
    var r = box.getBoundingClientRect(), y = r.top + W.pageYOffset - 12;
    if (Math.abs(r.top - 12) > 4) W.scrollTo({ top: Math.max(0, y), behavior: REDUCED ? "auto" : "smooth" });
  }
  function seg(key, vals) {
    return '<div class="idg-seg" role="group" data-k="' + key + '">' + vals.map(function (v) {
      var on = Array.isArray(opt[key]) ? opt[key].indexOf(v[0]) >= 0 : opt[key] === v[0];
      return '<button type="button" data-v="' + esc(v[0]) + '" aria-pressed="' + on + '"' + (v[2] ? ' class="' + v[2] + '"' : "") + ">" + esc(v[1]) + "</button>";
    }).join("") + "</div>";
  }
  function sel(key, first, list) {
    return '<select class="idg-sel" data-k="' + key + '"><option value="">' + esc(first) + "</option>" + list.map(function (v) {
      return '<option value="' + esc(v[0]) + '"' + (String(opt[key]) === String(v[0]) ? " selected" : "") + ">" + esc(v[1]) + "</option>"; }).join("") + "</select>";
  }
  function setup() {
    build(); st = null; setOn(true);
    var dgl = function (k) { return W.SL_DANGER_LABEL ? W.SL_DANGER_LABEL(k) : k; };
    var heroId = ["corallus-caninus", "dendroaspis-viridis", "trimeresurus-insularis", "python-regius"].filter(function (id) { return BY[id]; })[0] || (P[0] && P[0].id);
    box.innerHTML = '<div class="idg-set">' +
      '<div class="idg-set-hero" style="' + (heroId ? tile(heroId) : "") + '"><div class="idg-set-shade"></div>' +
        '<div class="idg-set-title"><span class="idg-eyebrow">SnakeList quiz</span><h3>Snake ID Game</h3><p>Real photos. Six kinds of question. Learn something after every answer.</p></div>' +
        '<button type="button" class="idg-ghost idg-on-photo" data-act="menu">Quiz menu</button>' + (heroId ? '<span class="idg-set-cr">' + credit(heroId) + "</span>" : "") + "</div>" +
      '<div class="idg-set-body">' +
        '<div class="idg-row"><span class="idg-lab">Difficulty</span>' + seg("diff", [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]]) + '<span class="idg-hint" id="idg-dn">' + esc(DIFF_NOTE[opt.diff]) + "</span></div>" +
        '<div class="idg-row"><span class="idg-lab">Venom</span>' + seg("venom", [["any", "Any"], ["ven", "Venomous"], ["non", "Non-venomous"]]) + "</div>" +
        '<div class="idg-row"><span class="idg-lab">Danger to humans</span>' + seg("dg", [["low", dgl("low"), "dg-low"], ["injury", dgl("injury"), "dg-injury"], ["medical", dgl("medical"), "dg-medical"], ["unknown", dgl("unknown"), "dg-unknown"]]) + "</div>" +
        '<div class="idg-grid">' +
          '<label class="idg-f"><span class="idg-lab">Family</span>' + sel("fam", "Any family", FAMS.map(function (f) { return [f.k, f.k + " · " + f.n]; })) + "</label>" +
          '<label class="idg-f"><span class="idg-lab">Country</span>' + sel("country", "Any country", COUNTRIES.map(function (c) { return [c.k, dn(c.k) + " · " + c.n]; })) + "</label>" +
          '<label class="idg-f"><span class="idg-lab">Habitat</span>' + sel("hab", "Any habitat", HABSEC.map(function (h, i) { return [i, h.name + " · " + h.n]; })) + "</label>" +
          '<label class="idg-f"><span class="idg-lab">Colour</span>' + sel("col", "Any colour", COLOURS.map(function (c) { return [c.k, c.label]; })) + "</label>" +
          '<label class="idg-f"><span class="idg-lab">Pattern</span>' + sel("pat", "Any pattern", PATTERNS.map(function (c) { return [c.k, c.label]; })) + "</label>" +
        "</div>" +
        '<div class="idg-go"><p class="idg-count" id="idg-n" aria-live="polite"></p><button type="button" class="idg-link" data-act="reset">Clear filters</button><button type="button" class="idg-primary" data-act="start">Start the game</button></div>' +
        '<p class="idg-safe">Never touch or approach a wild snake - you can\'t reliably tell a dangerous snake from a harmless one from a photo.</p>' +
      "</div></div>";
    count();
  }
  function count() {
    var c = candidates(), el = $("idg-n"), go = box.querySelector('[data-act="start"]'), n = c.pool.length;
    var rs = box.querySelector('[data-act="reset"]');
    if (rs) rs.hidden = !(opt.venom !== "any" || opt.dg.length || opt.fam || opt.country || opt.hab !== "" || opt.col || opt.pat);
    if (!el) return;
    if (n >= ROUND) el.innerHTML = "<b>" + n.toLocaleString() + "</b> snakes with photos match. Ready for " + ROUND + " questions.";
    else if (n >= MIN) el.innerHTML = "<b>" + n + "</b> snakes with photos match - a short round of " + n + " questions.";
    else {
      el.innerHTML = '<span class="idg-warn">' + (n ? "Only <b>" + n + "</b> snake" + (n === 1 ? "" : "s") + " with photos match" : "No snakes with photos match") + " these filters." +
        (c.all.length >= MIN && opt.diff !== "hard" ? " Try a harder level (more species) or widen a filter." : " Widen them - for example, clear Colour, Pattern or Country.") + "</span>";
    }
    el.classList.toggle("is-low", n < MIN);
    if (go) go.disabled = n < MIN;
  }
  function start() {
    var c = candidates(); if (c.pool.length < MIN) { count(); return; }
    var qs = makeRound(c.pool).filter(fair);
    if (qs.length < MIN) { count(); return; }
    st = { qs: qs, i: 0, right: 0, res: [], miss: [], answered: false, byType: {} };
    LS.set("sl-idg-played", String((+LS.get("sl-idg-played") || 0) + 1));
    ask(true); top();
  }
  function ask(first) {
    var q = st.qs[st.i], x = q.x, n = st.qs.length; st.answered = false;
    var pct = Math.round(st.i / n * 100);
    box.innerHTML = '<div class="idg-play' + (first ? "" : " idg-next") + '">' +
      '<div class="idg-bar"><span class="idg-tag">' + DIFF[opt.diff] + '</span><span class="idg-prog" aria-label="Question ' + (st.i + 1) + " of " + n + '"><b>' + (st.i + 1) + "</b> / " + n + "</span>" +
        '<span class="idg-track" aria-hidden="true"><i style="width:' + pct + '%"></i></span><span class="idg-score">' + st.right + " right</span>" +
        '<button type="button" class="idg-ghost" data-act="setup">Filters</button><button type="button" class="idg-ghost" data-act="menu">Quiz menu</button></div>' +
      '<div class="idg-main">' +
        '<figure class="idg-fig"><div class="idg-photo" style="' + tile(x.id) + '" role="img" aria-label="Photo of the snake in this question"></div>' +
          '<figcaption class="idg-credit">' + credit(x.id) + "</figcaption></figure>" +
        '<div class="idg-side">' +
          '<span class="idg-kind">' + esc(TYPES[q.t].tag) + "</span>" +
          '<h3 class="idg-q" id="idg-q">' + q.text + "</h3>" +
          '<div class="idg-choices' + (q.choices.length === 2 ? " two" : "") + '" role="group" aria-labelledby="idg-q">' + q.choices.map(function (c, k) {
            return '<button type="button" class="idg-choice" data-i="' + k + '"><kbd aria-hidden="true">' + (k + 1) + "</kbd><span>" + c.html + "</span></button>"; }).join("") + "</div>" +
        "</div>" +
        '<div class="idg-fb" id="idg-fb" aria-live="polite"></div>' +
        "</div></div>";
    requestAnimationFrame(function () { var tr = box.querySelector(".idg-track i"); if (tr) tr.style.width = Math.round((st.i + 0.5) / n * 100) + "%"; });
    if (!first) { var c0 = box.querySelector(".idg-choice"); if (c0 && !W.matchMedia("(hover: none)").matches) c0.focus({ preventScroll: true }); }
  }
  function facts(x) {
    var rows = [];
    if (x.fam) rows.push(["Family", esc(famLabel(x.fam))]);
    if (x.cont.length) rows.push(["Lives in", esc(x.cont.join(", ")) + (x.countries.length ? ' <span class="idg-muted">· recorded in ' + x.countries.length + " " + (x.countries.length === 1 ? "country" : "countries") + "</span>" : "")]);
    rows.push(["Danger to humans", W.SL_DANGER_HTML ? W.SL_DANGER_HTML(x.id, "") : esc(x.dg)]);
    rows.push(["Venom", esc(W.SL_VENOM_WORD ? W.SL_VENOM_WORD(x.id, x.ven) : x.ven ? "Venomous" : "Non-venomous")]);
    if (x.repro === "eggs" || x.repro === "live" || x.repro === "both") rows.push(["Reproduction", x.repro === "eggs" ? "Lays eggs" : x.repro === "live" ? "Gives birth to live young" : "Lays eggs or gives birth (both recorded)"]);
    if (x.hab.length) { var g = GHAB[x.id.split("-")[0]] || {}; rows.push(["Habitat", esc(x.hab.slice().sort(function (a, b) { return (g[b] || 0) - (g[a] || 0); }).slice(0, 3).map(function (i) { return HABSEC[i].name; }).join(" · "))]); }
    return '<dl class="idg-facts">' + rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>"; }).join("") + "</dl>";
  }
  function why(q, ok) {
    var x = q.x, nm = "<b>" + esc(x.name) + "</b>" + (x.isSci ? "" : " <i>" + esc(x.sci) + "</i>"), right = q.choices.filter(function (c) { return c.ok; })[0];
    if (q.t === "name") return "This is the " + nm + ".";
    if (q.t === "genus") return "This is the " + nm + ". The other choice, the " + esc(q.other.name) + ", is in the same genus" + (q.other.cont.join() !== x.cont.join() ? " (" + esc(q.other.cont.join(", ")) + ")" : "") + " - compare them on their species pages.";
    if (q.t === "family") return "The " + nm + " is in the family <b>" + esc(famLabel(x.fam)) + "</b>.";
    if (q.t === "habitat") return "SnakeList's habitat lists put the " + nm + " in <b>" + esc(right.html.replace(/&amp;/g, "&")) + "</b>" + (x.hab.length > 1 ? " - and also " + esc(x.hab.filter(function (i) { return i !== q.right; }).slice(0, 2).map(function (i) { return HABSEC[i].name; }).join(", ")) : "") + ".";
    if (q.t === "repro") return "The " + nm + (x.repro === "eggs" ? " <b>lays eggs</b>." : " <b>gives birth to live young</b>.");
    if (q.t === "country") return "The " + nm + " is recorded in <b>" + right.html + "</b>" + (x.countries.length > 1 ? " and " + (x.countries.length - 1) + " other " + (x.countries.length === 2 ? "country" : "countries") : "") + ".";
    return nm;
  }
  function answer(btn) {
    if (!st || st.answered) return; st.answered = true;
    var q = st.qs[st.i], k = +btn.getAttribute("data-i"), ok = !!q.choices[k].ok, x = q.x;
    box.querySelectorAll(".idg-choice").forEach(function (b, i) {
      b.disabled = true;
      if (q.choices[i].ok) b.classList.add("right"); else if (b === btn) b.classList.add("wrong"); else b.classList.add("dim");
    });
    btn.classList.add("picked");
    st.res[st.i] = ok; if (ok) st.right++; else st.miss.push(q);
    var bt = st.byType[q.t] || (st.byType[q.t] = [0, 0]); bt[1]++; if (ok) bt[0]++;
    // Sharp Eyes (same rule as the Snake ID Challenge): a snake named right from its photo, the first time only
    if (ok && q.t === "name") { var kn = []; try { kn = JSON.parse(LS.get("sl-quiz-id-known") || "[]"); } catch (e) {} if (kn.indexOf(x.id) < 0) { kn.push(x.id); LS.set("sl-quiz-id-known", JSON.stringify(kn.slice(-3000))); LS.set("sl-quiz-photo-ok", String((+LS.get("sl-quiz-photo-ok") || 0) + 1)); } }
    var last = st.i + 1 >= st.qs.length;
    $("idg-fb").innerHTML = '<div class="idg-fbox ' + (ok ? "ok" : "no") + '"><p class="idg-lead"><span class="idg-verdict">' + (ok ? "Correct" : "Not quite") + "</span> " + why(q, ok) + "</p>" +
      facts(x) +
      '<div class="idg-fb-acts"><a class="idg-link" href="' + pageLink(x) + '" target="_blank" rel="noopener">Open the species page</a>' +
      '<button type="button" class="idg-primary" data-act="next">' + (last ? "See my score" : "Next question") + "</button></div></div>";
    var sc = box.querySelector(".idg-score"); if (sc) sc.textContent = st.right + " right";
    var tr = box.querySelector(".idg-track i"); if (tr) tr.style.width = Math.round((st.i + 1) / st.qs.length * 100) + "%";
    var nb = box.querySelector('[data-act="next"]'); if (nb) nb.focus({ preventScroll: true });
    keepInView();
  }
  function keepInView() { // the answer and Next stay on screen (above a phone's bottom bar)
    var f = function () { var fb = box.querySelector(".idg-fbox"), bar = $("sl-bnav"); if (!fb || !fb.isConnected) return;
      var bR = bar && bar.getBoundingClientRect(), lim = bR && bR.height && bR.top < innerHeight ? bR.top : innerHeight;
      var nb = fb.querySelector('[data-act="next"]'), rb = (nb || fb).getBoundingClientRect().bottom;
      if (rb > lim - 8) W.scrollBy({ top: rb - lim + 16, behavior: REDUCED ? "auto" : "smooth" }); };
    requestAnimationFrame(f); setTimeout(f, 320);
  }
  function results() {
    var n = st.qs.length, r = st.right, pct = Math.round(r / n * 100);
    LS.set("sl-quiz-rounds", String((+LS.get("sl-quiz-rounds") || 0) + 1)); // a finished round counts for the Achievements like every quiz
    var bk = "sl-idg-best-" + opt.diff, old = +LS.get(bk) || 0; if (pct > old) LS.set(bk, String(pct));
    if (W.SL_checkAch) try { W.SL_checkAch(); } catch (e) {}
    var verdict = r === n ? "Perfect round!" : pct >= 80 ? "Excellent eye!" : pct >= 60 ? "Good work." : pct >= 40 ? "Getting there." : "Keep exploring.";
    var kinds = Object.keys(st.byType).map(function (t) { var b = st.byType[t]; return '<li><span>' + esc(TYPES[t].tag) + "</span><b>" + b[0] + " / " + b[1] + "</b></li>"; }).join("");
    var miss = st.miss.map(function (q) { var x = q.x; return '<li><i style="' + tile(x.id) + '"></i><span><a href="' + pageLink(x) + '" target="_blank" rel="noopener">' + esc(x.name) + "</a>" + (x.isSci ? "" : "<small>" + esc(x.sci) + "</small>") + "<em>" + esc(TYPES[q.t].tag) + "</em></span></li>"; }).join("");
    box.innerHTML = '<div class="idg-res">' +
      '<div class="idg-res-head"><div class="idg-ring" style="--p:' + pct + '"><div><b>' + r + "</b><small>of " + n + "</small></div></div>" +
        '<div><span class="idg-eyebrow">Snake ID Game · ' + DIFF[opt.diff] + "</span><h3>" + verdict + "</h3><p>" + pct + "% correct" + (pct > old && old ? " - a new best (was " + old + "%)." : old && pct <= old ? " · your best on " + DIFF[opt.diff] + ": " + old + "%." : ".") + "</p></div></div>" +
      '<ul class="idg-kinds">' + kinds + "</ul>" +
      (miss ? '<div class="idg-miss"><h4>Snakes to look at again</h4><ul>' + miss + "</ul></div>" : '<p class="idg-allright">You got every snake right.</p>') +
      '<div class="idg-res-acts"><button type="button" class="idg-primary" data-act="start">Play again</button><button type="button" class="idg-secondary" data-act="setup">Change filters</button><button type="button" class="idg-secondary" data-act="menu">Quiz menu</button></div></div>';
    st.done = true; top();
  }

  // ---------- input ----------
  box.addEventListener("click", function (e) {
    var sg = e.target.closest(".idg-seg button");
    if (sg) {
      var k = sg.parentNode.getAttribute("data-k"), v = sg.getAttribute("data-v");
      if (Array.isArray(opt[k])) { var i = opt[k].indexOf(v); if (i >= 0) opt[k].splice(i, 1); else opt[k].push(v); }
      else opt[k] = v;
      sg.parentNode.querySelectorAll("button").forEach(function (b) { var bv = b.getAttribute("data-v"); b.setAttribute("aria-pressed", String(Array.isArray(opt[k]) ? opt[k].indexOf(bv) >= 0 : opt[k] === bv)); });
      if (k === "diff") { var dnote = $("idg-dn"); if (dnote) dnote.textContent = DIFF_NOTE[opt.diff]; }
      save(); count(); return;
    }
    var c = e.target.closest(".idg-choice"); if (c) { answer(c); return; }
    var a = e.target.closest("[data-act]"); if (!a) return;
    var act = a.getAttribute("data-act");
    if (act === "menu") { setOn(false); var b0 = D.getElementById("idg-card"); if (b0) b0.focus({ preventScroll: true }); }
    else if (act === "setup") { setup(); top(); }
    else if (act === "reset") { opt.venom = "any"; opt.dg = []; opt.fam = ""; opt.country = ""; opt.hab = ""; opt.col = ""; opt.pat = ""; save(); setup(); }
    else if (act === "start") start();
    else if (act === "next" && st) { if (st.i + 1 < st.qs.length) { st.i++; ask(false); top(); } else results(); }
  });
  box.addEventListener("change", function (e) {
    var s = e.target.closest(".idg-sel"); if (!s) return;
    opt[s.getAttribute("data-k")] = s.value; save(); count();
  });
  D.addEventListener("keydown", function (e) {
    if (box.hidden || panel.hidden || !st || st.done || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (!st.answered && /^[1-4]$/.test(e.key)) { var b = box.querySelectorAll(".idg-choice")[+e.key - 1]; if (b) { e.preventDefault(); answer(b); } }
  });

  W.SL_IDG = {
    open: function () { setup(); top(); },
    active: function () { return !box.hidden; },
    // (for tests) the current question's choices: which one is right
    _cur: function () { var q = st && !st.done && st.qs[st.i]; return q ? { t: q.t, id: q.x.id, right: q.choices.map(function (c) { return !!c.ok; }) } : null; },
    _pool: function () { build(); return candidates().pool.map(function (x) { return x.id; }); }
  };
})();
