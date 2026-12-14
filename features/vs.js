/* SnakeList - Snake vs Snake (v7.04, feat1).
   Loaded the first time it is needed (window.SL_VS_LOAD in snakelist-synced.html), never on the homepage's first load.
   Compares 2 or 3 snakes side by side using ONLY what SnakeList's own data files say, each fact with its source:
     the checklist cards (names, family, kind, venom, countries, continents), data/species-info/<id>.json (reviewed accounts),
     data/species-pro/<id>.json (the new field-guide accounts), data/adult-length.json (typical adult length, used for the
     size drawing), data/growth-sizes.json (lays eggs / live young), data/family-info.json, data/genus-info.json, the app's
     introduced-populations table (SL_INVASIVE), its habitat lists (SL_HABITATS), its IUCN categories (SL_CONS - as listed
     on iNaturalist) and its range maps (data/ranges/<id>.json - GARD 1.7 expert ranges or the places SnakeList records).
   Anything not documented says "Not documented" - nothing is guessed.
   window.SL_VS = { open(ids[], opener), close(), ids() } */
(function () {
  "use strict";
  if (window.SL_VS) return;
  var D = document, W = window, de = D.documentElement;
  var grid = D.getElementById("grid"); if (!grid) return;
  var cards = [].slice.call(grid.querySelectorAll(".card")), byId = {};
  cards.forEach(function (c) { byId[c.dataset.id] = c; });
  var MAX = 3, ND = '<span class="vs-nd">Not documented</span>';
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }
  function fold(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function calm() { return de.classList.contains("sl-calm") || (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  var IN_CLAUDE = !!(W.claude && W.claude.use);

  // ---------- data ----------
  var cache = {};
  function getJ(url) { // a missing file is null (remembered); a failed request is null too, but tried again next time
    if (cache[url]) return cache[url];
    var p = fetch(url).then(function (r) { return r.ok ? r.json() : null; }, function () { delete cache[url]; return null; })
      .catch(function () { return null; });
    cache[url] = p; return p;
  }
  var COMMON = Promise.all([getJ("data/adult-length.json"), getJ("data/growth-sizes.json"), getJ("data/family-info.json"),
    getJ("data/genus-info.json"), getJ("data/species-pro/enabled.json")]).then(function (a) {
    return { len: (a[0] && a[0].species) || {}, grow: (a[1] && a[1].species) || {}, fam: a[2] || {}, gen: a[3] || {}, pro: (a[4] && a[4].enabled) || [] };
  });
  function nameOf(c, k) { return ((W.SL_LIGHT ? W.SL_LIGHT.nameText(c, k) : ((c.querySelector(k ? ".card-sci" : ".card-name") || {}).textContent)) || "").trim(); }
  function isSciName(c) { if (W.SL_LIGHT && W.SL_LIGHT.nameIsSci) return W.SL_LIGHT.nameIsSci(c); var n = c.querySelector(".card-name"); return !!(n && n.classList.contains("is-sci")); }
  function basic(id) { // what the card says (sync)
    var c = byId[id]; if (!c) return null;
    var d = c.dataset, nm = nameOf(c, 0) || d.name || id, isSci = isSciName(c), sci = isSci ? nm : (nameOf(c, 1) || nm);
    var X = (W.SL_FACTS && W.SL_FACTS.EXTINCT) || {};
    return { id: id, card: c, name: isSci ? sci : (d.name || nm), sci: sci, isSci: isSci, genus: sci.split(" ")[0], family: d.family || "", type: d.type || "",
      venom: d.venomous === "1", countries: (d.countries || "").split("|").filter(Boolean), continents: (d.continents || "").split("|").filter(Boolean),
      extinct: X[id] || "" };
  }
  function photo(id) {
    var P = W.SL_PHOTOS, it = P && P.items && P.items[id], xp = !it && W.SL_EXTRA_PHOTOS && W.SL_EXTRA_PHOTOS[id], L = W.SL_LIC;
    if (xp && xp.url) return { css: 'background-image:url("' + String(xp.url).replace(/"/g, "%22") + '");background-size:cover;background-position:center',
      credit: L ? L.html({ who: xp.who || L.who(xp.credit), src: "iNaturalist", url: xp.link, lic: xp.lic, inat: true }) : esc(xp.credit || "") };
    if (!it) return null;
    var C = P.cols, R = P.rows, col = it[1] % C, row = Math.floor(it[1] / C);
    return { css: "background-image:url(" + P.path.replace("%d", it[0]) + ");background-size:" + C * 100 + "% " + R * 100 + "%;background-position:" +
      (C > 1 ? col / (C - 1) * 100 : 0) + "% " + (R > 1 ? row / (R - 1) * 100 : 0) + "%",
      credit: L && !/illustration/i.test(it[2] || "") ? L.item(it) : esc(it[2] || ""), illus: /illustration/i.test(it[2] || "") };
  }
  var HABOF = null;
  function habitatsOf(id) {
    if (!HABOF) {
      HABOF = {}; var H = W.SL_HABITATS, n = 0;
      if (H && H.sections) H.sections.forEach(function (sec) { sec[1].forEach(function (h) { H.ids(n++).forEach(function (sid) { (HABOF[sid] = HABOF[sid] || []).push(h); }); }); });
    }
    return HABOF[id] || [];
  }
  var full = {};
  function load(id) { // everything about one snake (a promise)
    if (full[id]) return full[id];
    var b = basic(id); if (!b) return Promise.resolve(null);
    full[id] = COMMON.then(function (C) {
      // (data/growth-sizes.json lists every species that has a reviewed account - the others have no file to ask for)
      return Promise.all([C.grow[id] ? getJ("data/species-info/" + id + ".json") : null, C.pro.indexOf(id) >= 0 ? getJ("data/species-pro/" + id + ".json") : null]).then(function (a) {
        b.info = a[0]; b.pro = a[1]; b.len = C.len[id] || null; b.grow = C.grow[id] || null;
        b.famInfo = C.fam[b.family] || null; b.genInfo = C.gen[b.genus] || null;
        b.srcs = Object.assign({}, (b.info && b.info.sources) || {}, (b.pro && b.pro.sources) || {});
        return b;
      });
    });
    return full[id];
  }

  // ---------- facts: {text, src} -> html with its sources ----------
  function srcList(x, srcs) {
    var out = [], seen = {};
    (x && x.src || []).forEach(function (s) {
      var o = typeof s === "string" ? srcs && srcs[s] : s; if (!o) return;
      var t = o.publisher || o.title || "source", u = o.url || "";
      if (seen[t]) return; seen[t] = 1; out.push(u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + "</a>" : esc(t));
    });
    return out.length ? '<span class="vs-src">' + out.join(" · ") + "</span>" : "";
  }
  function fact(x, srcs) { return x && x.text ? "<p>" + esc(x.text) + srcList(x, srcs) + "</p>" : ""; }
  function sec(b, name, filt) { var s = b.info && b.info.sections && b.info.sections[name]; return (s || []).filter(filt || function () { return true; }); }
  function quick(b, k) { return b.pro && b.pro.quick && b.pro.quick[k]; }
  function sentenceWith(items, re) { // the first sentence of a documented text that matches (keeps the source)
    for (var i = 0; i < items.length; i++) {
      var parts = String(items[i].text).replace(/([.!?])\s+(?=[A-Z("\u201c])/g, "$1\u0001").split("\u0001"); // (not at "1.6 kg")
      for (var j = 0; j < parts.length; j++) if (re.test(parts[j])) return { text: parts[j].trim(), src: items[i].src };
    }
    return null;
  }

  // ---------- the rows ----------
  // each: { k, label, cells: [{ html, v }] } - v (a short normalised value) marks "same" / "differs" where it is meaningful
  var IUCN = { LC: "Least Concern", NT: "Near Threatened", VU: "Vulnerable", EN: "Endangered", CR: "Critically Endangered", EW: "Extinct in the Wild", EX: "Extinct", DD: "Data Deficient" };
  function rows(S) {
    var R = [];
    function row(k, label, fn, cmp) { R.push({ k: k, label: label, cmp: !!cmp, cells: S.map(fn) }); }
    row("look", "Appearance", function (b) {
      var it = sec(b, "identification").concat(sec(b, "variation")).slice(0, 3);
      if (!it.length && b.info && b.info.recognise) it = b.info.recognise.slice(0, 2);
      var h = it.map(function (x) { return "<p>" + (x.label ? "<b>" + esc(x.label) + ":</b> " : "") + esc(x.text) + srcList(x, b.srcs) + "</p>"; }).join("");
      return { html: h || ND };
    });
    row("len", "Typical adult length", function (b) {
      if (b.len) return { html: "<p>" + esc(b.len.text) + srcList(b.len, b.srcs) + "</p>", n: (b.len.min_cm + b.len.max_cm) / 2 };
      var q = quick(b, "typical_length"); if (q) return { html: fact(q, b.srcs) };
      var s = sec(b, "size", function (x) { return /adult/i.test(x.label || ""); })[0];
      return { html: s ? fact(s, b.srcs) : ND };
    });
    row("max", "Largest documented", function (b) {
      var q = quick(b, "max_length"); if (q) return { html: fact(q, b.srcs) };
      var s = sec(b, "size", function (x) { return /larg|record/i.test(x.label || ""); })[0];
      if (s) return { html: fact(s, b.srcs) };
      var f = b.info && b.info.facts && b.info.facts.length;
      if (f && /larg|record|max/i.test(f.text)) return { html: fact(f, b.srcs) };
      return { html: ND };
    });
    row("wt", "Weight", function (b) {
      var q = quick(b, "mass"); if (q) return { html: fact(q, b.srcs) };
      var s = sentenceWith(sec(b, "size").concat(sec(b, "identification")), /\b(kg|weigh\w*|grams?)\b/i);
      return { html: s ? fact(s, b.srcs) : ND };
    });
    row("sex", "Males and females", function (b) {
      var r = b.pro && b.pro.records && b.pro.records.sexual; if (r && r.text) return { html: fact(r, b.srcs) };
      var s = sec(b, "size", function (x) { return /male/i.test(x.label || ""); })[0] || sec(b, "variation", function (x) { return /sex/i.test(x.label || ""); })[0];
      if (s) return { html: fact(s, b.srcs) };
      s = sentenceWith(sec(b, "size").concat(sec(b, "identification"), sec(b, "variation")), /\bfemales?\b[^.]*\bmales?\b|\bmales?\b[^.]*\bfemales?\b|\bsexes\b|dimorphi/i);
      return { html: s ? fact(s, b.srcs) : ND };
    });
    row("fam", "Family", function (b) {
      var fi = b.famInfo; return { html: b.family ? "<p><b>" + esc(b.family) + "</b>" + (fi && fi.common ? " (" + esc(fi.common) + ")" : "") + "</p>" : ND, v: b.family };
    }, true);
    row("gen", "Genus", function (b) {
      var g = b.genInfo;
      return { html: "<p><i>" + esc(b.genus) + "</i>" + (g && g.meaning ? ' - <span class="vs-mute">' + esc(g.meaning.replace(/\*/g, "")) + "</span>" + srcList({ src: [g.source] }) : "") + "</p>", v: b.genus };
    }, true);
    row("kind", "Kind of snake", function (b) { return { html: b.type ? "<p>" + esc(b.type) + "</p>" : ND, v: b.type }; }, true);
    row("venom", "Venom", function (b) {
      // v7.06 pages2: the species pages' venom words (data/danger.json via SL_VENOM_WORD), not a separate rule
      var t = W.SL_VENOM_WORD ? W.SL_VENOM_WORD(b.id, !!b.venom) : b.venom ? "Venomous" : "Non-venomous", q = quick(b, "venom");
      var hi = b.venom && W.SL_DANGER && W.SL_DANGER(b.id) === "medical";
      return { html: '<p class="' + (hi ? "vs-ven" : "") + '"><b>' + esc(t) + "</b></p>" + (q ? fact(q, b.srcs) : ""), v: t };
    }, true);
    // v7.06 pages2: Danger to humans - the same category as each species page (data/danger.json), with a link to its reasons
    row("danger", "Danger to humans", function (b) {
      if (!W.SL_DANGER_HTML) return { html: ND };
      var k = W.SL_DANGER(b.id);
      return { html: "<p>" + W.SL_DANGER_HTML(b.id, pageUrl(b.id), IN_CLAUDE) + "</p>", v: k };
    }, true);
    row("hab", "Habitat", function (b) {
      var q = quick(b, "habitat"), s = sec(b, "habitat")[0], h = habitatsOf(b.id);
      var out = q ? fact(q, b.srcs) : s ? fact(s, b.srcs) : "";
      if (h.length) out += '<p class="vs-mute">In SnakeList\'s habitat lists: ' + esc(h.slice(0, 6).join(", ")) + (h.length > 6 ? " and " + (h.length - 6) + " more" : "") + "</p>";
      return { html: out || ND };
    });
    row("dist", "Where it lives", function (b) {
      var q = quick(b, "distribution"), s = sec(b, "distribution", function (x) { return /native/i.test(x.label || ""); })[0];
      var out = q ? fact(q, b.srcs) : s ? fact(s, b.srcs) : "";
      var n = b.countries.length;
      out += "<p>" + (b.continents.length ? esc(b.continents.join(" · ")) + " - " : "") + (n ? "recorded in " + n + " countr" + (n === 1 ? "y" : "ies") + (n <= 4 ? ": " + esc(b.countries.join(", ")) : "") : "no countries recorded") + "</p>";
      var inv = (W.SL_INVASIVE || {})[b.id] || [];
      if (inv.length) out += '<p class="vs-mute">Brought by people to: ' + esc(inv.map(function (e) { return e.name + (e.states ? " (" + e.states.join(", ") + ")" : e.areas ? " (" + e.areas.join(", ") + ")" : ""); }).join("; ")) + "</p>";
      return { html: out, v: b.continents.slice().sort().join("|") };
    });
    row("diet", "Diet", function (b) {
      var q = quick(b, "diet") || (b.info && b.info.facts && b.info.facts.diet) || sec(b, "diet")[0];
      return { html: q ? fact(q, b.srcs) : ND };
    });
    row("act", "Active when", function (b) {
      var q = quick(b, "activity") || (b.info && b.info.facts && b.info.facts.activity) || sentenceWith(sec(b, "behaviour"), /\b(nocturnal|diurnal|crepuscular|at night|by day|during the day)\b/i);
      return { html: q ? fact(q, b.srcs) : ND };
    });
    row("repro", "Reproduction", function (b) {
      var q = quick(b, "reproduction") || (b.info && b.info.facts && b.info.facts.reproduction) || sec(b, "reproduction")[0];
      var mode = b.grow && b.grow.mode, tag = mode === "l" ? "Gives birth to live young" : mode === "e" ? "Lays eggs" : "";
      return { html: (tag ? '<p><b>' + tag + "</b></p>" : "") + (q ? fact(q, b.srcs) : tag ? "" : ND), v: tag };
    }, true);
    row("cons", "Conservation (IUCN)", function (b) {
      var p = b.pro && b.pro.iucn, f = b.info && b.info.facts && b.info.facts.iucn, code = (p && p.code) || (f && f.code) || "", how = "";
      if (code) how = srcList(p || f, b.srcs);
      else if (W.SL_CONS && W.SL_CONS.state() === "ready") { var c = W.SL_CONS.of(b.id); if (c && c !== "NONE") { code = c; how = '<span class="vs-src">IUCN category as listed on iNaturalist</span>'; } }
      if (b.extinct) return { html: "<p><b>" + esc(b.extinct) + "</b></p>", v: "extinct" };
      if (!code) return { html: W.SL_CONS && W.SL_CONS.state() === "loading" ? '<span class="vs-nd">Loading&hellip;</span>' : ND, v: "" };
      return { html: '<p><b class="vs-iucn vs-iucn-' + esc(code) + '">' + esc(code) + "</b> " + esc(IUCN[code] || "") + how + "</p>", v: code };
    }, true);
    row("def", "Defence", function (b) {
      var it = sec(b, "behaviour").concat(sec(b, "overview")), out = [];
      sec(b, "behaviour", function (x) { return /bite|spit|defen/i.test(x.label || ""); }).forEach(function (x) { out.push(x); });
      if (!out.length) { var s = sentenceWith(it, /\b(defen[cs]\w*|hiss\w*|threat\w*|rattl\w*|spits?|spitting|musk|plays? dead|flattens?|strikes?|gapes?)\b/i); if (s) out.push(s); }
      return { html: out.length ? out.slice(0, 2).map(function (x) { return fact(x, b.srcs); }).join("") : ND };
    });
    // same / differs (only where both - or all - are documented)
    R.forEach(function (r) {
      if (!r.cmp) return;
      var v = r.cells.map(function (c) { return c.v || ""; });
      if (v.some(function (x) { return !x; })) { r.state = ""; return; }
      r.state = v.every(function (x) { return x === v[0]; }) ? "same" : "diff";
    });
    return R;
  }

  // ---------- look-alikes: only what the accounts themselves say ----------
  function lookalikes(S) {
    var out = [];
    S.forEach(function (a) {
      var list = [].concat((a.info && a.info.similar) || [], (a.pro && a.pro.similar) || []);
      list.forEach(function (s) {
        if (!S.some(function (b) { return b.id === s.id && b.id !== a.id; })) return;
        var b = S.filter(function (x) { return x.id === s.id; })[0];
        out.push('<li><b>' + esc(a.name) + "</b> and <b>" + esc(b.name) + "</b>: " + esc(s.text) + srcList(s, a.srcs) + "</li>");
      });
    });
    return out;
  }

  // ---------- the size drawing: true relative scale ----------
  var COL = ["a", "b", "c"];
  function sizeSvg(S, w) {
    // upright, side by side with a standing person 1.70 m tall (a reference height, not a measurement of anyone),
    // all on one vertical scale; each snake at the middle of its usual adult length, its usual range as a thin bar beside it
    var PERSON = 170, maxCm = Math.max(PERSON, Math.max.apply(null, S.map(function (b) { return b.len ? b.len.max_cm : 0; })));
    var padL = 40, top = 16, H = Math.max(200, Math.min(300, Math.round(w * 0.42))), g = top + H, h = g + 6, px = H / maxCm;
    var n = S.length + 1, cw = (w - padL - 8) / n, parts = [], labels = [];
    var step = maxCm > 900 ? 200 : maxCm > 300 ? 100 : 50;
    for (var cm = 0; cm <= maxCm + 0.1; cm += step) {
      var y = g - cm * px;
      parts.push('<line class="vs-tick" x1="' + padL + '" x2="' + (w - 4) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>' +
        '<text class="vs-tl" x="' + (padL - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + (cm === 0 ? "0" : cm % 100 === 0 ? cm / 100 + " m" : (cm / 100).toFixed(1)) + "</text>");
    }
    // the person (first column): head, body, arms, legs - in centimetres, scaled
    var pcx = padL + cw * 0.5, s = PERSON * px / 170;
    parts.push('<g class="vs-person" transform="translate(' + pcx.toFixed(1) + "," + g + ") scale(" + s.toFixed(4) + ')">' +
      '<circle cx="0" cy="-158" r="11"/><rect x="-19" y="-145" width="38" height="62" rx="12"/><rect x="-27" y="-142" width="9" height="58" rx="4.5"/><rect x="18" y="-142" width="9" height="58" rx="4.5"/>' +
      '<rect x="-16" y="-90" width="14" height="90" rx="6"/><rect x="2" y="-90" width="14" height="90" rx="6"/></g>');
    labels.push('<span><b>Person</b>1.70 m tall, for scale</span>');
    S.forEach(function (b, i) {
      var cx = padL + cw * (i + 1.5), cls = "vs-c" + COL[i];
      if (!b.len) {
        parts.push('<g class="' + cls + '"><circle class="vs-unk" cx="' + cx.toFixed(1) + '" cy="' + (g - 16) + '" r="14"/><text class="vs-q-mark" x="' + cx.toFixed(1) + '" y="' + (g - 10) + '" text-anchor="middle">?</text></g>');
        labels.push('<span class="' + cls + '"><b>' + esc(b.name) + "</b>Typical adult length not documented - not drawn</span>");
        return;
      }
      var mid = (b.len.min_cm + b.len.max_cm) / 2, L = mid * px, t = Math.max(6, Math.min(13, cw * 0.12)), hl = Math.min(t * 1.9, L * 0.3), yt = g, yn = g - L + hl;
      var d = "M" + cx.toFixed(1) + " " + yt + "C" + (cx - t * 0.3).toFixed(1) + " " + (yt - (L - hl) * 0.35).toFixed(1) + " " + (cx - t / 2).toFixed(1) + " " + (yt - (L - hl) * 0.7).toFixed(1) + " " + (cx - t / 2).toFixed(1) + " " + yn.toFixed(1) +
        "L" + (cx + t / 2).toFixed(1) + " " + yn.toFixed(1) + "C" + (cx + t / 2).toFixed(1) + " " + (yt - (L - hl) * 0.7).toFixed(1) + " " + (cx + t * 0.3).toFixed(1) + " " + (yt - (L - hl) * 0.35).toFixed(1) + " " + cx.toFixed(1) + " " + yt + "Z";
      parts.push('<g class="' + cls + '">' +
        (b.len.max_cm > b.len.min_cm ? '<rect class="vs-rng" x="' + (cx + t + 5).toFixed(1) + '" y="' + (g - b.len.max_cm * px).toFixed(1) + '" width="3" height="' + ((b.len.max_cm - b.len.min_cm) * px).toFixed(1) + '" rx="1.5"/>' : "") +
        '<path class="vs-snk" d="' + d + '"/><ellipse class="vs-snk" cx="' + cx.toFixed(1) + '" cy="' + (yn - hl / 2).toFixed(1) + '" rx="' + (t * 0.62).toFixed(1) + '" ry="' + (hl / 2).toFixed(1) + '"/>' +
        '<circle class="vs-eye" cx="' + (cx - t * 0.2).toFixed(1) + '" cy="' + (yn - hl * 0.68).toFixed(1) + '" r="' + Math.max(1.2, t * 0.14).toFixed(1) + '"/></g>');
      labels.push('<span class="' + cls + '"><b>' + esc(b.name) + "</b>about " + fmtLen(mid) + (b.len.max_cm > b.len.min_cm ? " (usually " + fmtLen(b.len.min_cm) + "&ndash;" + fmtLen(b.len.max_cm) + ")" : "") + "</span>");
    });
    parts.push('<line class="vs-ground" x1="' + padL + '" x2="' + (w - 4) + '" y1="' + g + '" y2="' + g + '"/>');
    return '<svg class="vs-size-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc(S.map(function (b) { return b.name + ": " + (b.len ? "about " + fmtLen((b.len.min_cm + b.len.max_cm) / 2) : "length not documented"); }).join("; ") + "; a person 1.70 m tall for scale") + '">' + parts.join("") + "</svg>" +
            '<div class="vs-size-lb n' + n + '" style="padding-left:'  + padL + "px;grid-template-columns:repeat(" + n + ',minmax(0,1fr))">' + labels.join("") + "</div>";
  }
  function fmtLen(cm) { return cm >= 100 ? (Math.round(cm / 10) / 10).toString() + " m" : Math.round(cm) + " cm"; }

  // ---------- the map: each snake's range (the same range files the Map draws) ----------
  var WORLD = null;
  function world() {
    if (WORLD) return WORLD;
    WORLD = fetch("species/world.svg").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
      return t.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/\sid="[^"]*"/g, "");
    }).catch(function () { WORLD = null; return ""; });
    return WORLD;
  }
  function rangeOf(id) {
    return getJ("data/ranges/" + id + ".json").then(function (Dt) {
      if (!Dt || !Dt.p || !Dt.p.length) return null;
      var k = Dt.k || 100, d = "", box = [999, -999, 999, -999];
      [].concat.apply([], Dt.p).forEach(function (f) {
        var x = 0, y = 0, n = f.length / 2;
        for (var i = 0; i < n; i++) {
          x += f[2 * i]; y += f[2 * i + 1];
          var lon = x / k, lat = y / k, X = (lon + 180) * 4, Y = (90 - lat) * 4;
          d += (i ? "L" : "M") + X.toFixed(1) + " " + Y.toFixed(1);
          if (lon < box[0]) box[0] = lon; if (lon > box[1]) box[1] = lon; if (lat < box[2]) box[2] = lat; if (lat > box[3]) box[3] = lat;
        }
        d += "Z";
      });
      return { d: d, box: box, src: Dt.s };
    });
  }
  function drawMap(S, host) {
    host.innerHTML = '<p class="vs-loading">Loading the ranges&hellip;</p>';
    Promise.all([world()].concat(S.map(function (b) { return rangeOf(b.id); }))).then(function (a) {
      if (!host.isConnected) return;
      var land = a[0], R = a.slice(1), box = [999, -999, 999, -999];
      R.forEach(function (r) { if (!r) return; box[0] = Math.min(box[0], r.box[0]); box[1] = Math.max(box[1], r.box[1]); box[2] = Math.min(box[2], r.box[2]); box[3] = Math.max(box[3], r.box[3]); });
      if (box[0] > box[1]) { host.innerHTML = '<p class="vs-nd">SnakeList has no range map for ' + (S.length === 2 ? "either" : "any") + " of these snakes.</p>"; return; }
      // fit: at least 40 x 22 degrees, about 2:1, with a margin
      var cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2, wd = Math.max(40, (box[1] - box[0]) * 1.25), ht = Math.max(22, (box[3] - box[2]) * 1.25);
      if (wd / ht < 1.7) wd = ht * 1.7; else ht = Math.max(ht, wd / 2.4);
      var X0 = Math.max(0, (cx - wd / 2 + 180) * 4), Y0 = Math.max(0, (90 - (cy + ht / 2)) * 4), VW = Math.min(1440 - X0, wd * 4), VH = Math.min(720 - Y0, ht * 4);
      var pat = S.map(function (b, i) { return i === 0 ? "" : '<pattern id="vs-hatch-' + i + '" patternUnits="userSpaceOnUse" width="' + (VW / 90).toFixed(2) + '" height="' + (VW / 90).toFixed(2) + '" patternTransform="rotate(' + (i === 1 ? 45 : -45) + ')"><rect class="vs-c' + COL[i] + ' vs-hbg" width="100%" height="100%"/><line class="vs-c' + COL[i] + ' vs-hl" x1="0" y1="0" x2="0" y2="' + (VW / 90).toFixed(2) + '" stroke-width="' + (VW / 260).toFixed(2) + '"/></pattern>'; }).join("");
      var shapes = R.map(function (r, i) { return r ? '<path class="vs-range vs-c' + COL[i] + '" fill-rule="evenodd" d="' + r.d + '"' + (i ? ' style="fill:url(#vs-hatch-' + i + ')"' : "") + "/>" : ""; }).join("");
      host.innerHTML = '<svg class="vs-map-svg" viewBox="' + [X0, Y0, VW, VH].map(function (v) { return v.toFixed(1); }).join(" ") + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of where ' + esc(S.map(function (b) { return b.name; }).join(", ")) + ' live">' +
        "<defs>" + pat + '</defs><rect class="vs-sea" x="0" y="0" width="1440" height="720"/><g class="vs-land">' + land + "</g>" + shapes + "</svg>" +
        '<ul class="vs-legend">' + S.map(function (b, i) {
          var r = R[i];
          return '<li><i class="vs-sw vs-c' + COL[i] + (i ? " vs-sw-h" + i : "") + '"></i><span><b>' + esc(b.name) + "</b> " +
            (r ? (r.src === "g" ? "- expert range map (GARD 1.7)" : "- drawn from the places SnakeList records it in") : "- no range map in SnakeList") + "</span></li>";
        }).join("") + "</ul>" +
        '<p class="vs-mute vs-small">Ranges show where each snake lives - not individual sightings. Places people brought a snake to are included. Range maps: GARD 1.7 (Roll et al. 2017; Caetano et al. 2022, CC0).</p>';
    });
  }

  // ---------- the sheet ----------
  var sheet = null, cur = [], opener = null, picking = -1, renderN = 0, mapIO = null;
  function build() {
    sheet = D.createElement("div");
    // (cmp-sheet: the app's own "a panel is open" handling - no page scrolling behind, bars wait - and the Side by Side achievement)
    sheet.className = "cmp-sheet vs-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-labelledby", "vs-title"); if (!de.lang) sheet.setAttribute("lang", "en"); // (word breaks in the narrow size labels)
    sheet.innerHTML = '<div class="vs-card"><div class="vs-top"><h2 id="vs-title">Snake vs Snake</h2><button type="button" class="vs-share" data-act="share">Copy link</button><button type="button" class="vs-x" data-act="close" aria-label="Close">&times;</button></div><div class="vs-scroll" tabindex="-1"><div class="vs-heads"></div><div class="vs-body"></div></div></div>';
    D.body.appendChild(sheet);
    sheet.addEventListener("click", onClick);
    sheet.addEventListener("input", function (e) { if (e.target.classList.contains("vs-q")) results(e.target); });
    sheet.addEventListener("keydown", function (e) {
      if (e.target.classList.contains("vs-q")) {
        if (e.key === "Escape") { e.stopPropagation(); picking = -1; heads(); return; }
        if (e.key === "Enter") { var f = sheet.querySelector(".vs-res button"); if (f) { e.preventDefault(); f.click(); } }
        if (e.key === "ArrowDown") { var g = sheet.querySelector(".vs-res button"); if (g) { e.preventDefault(); g.focus(); } }
      }
    });
    D.addEventListener("keydown", function (e) { if (e.key === "Escape" && sheet.classList.contains("open") && picking < 0) close(); });
    var rt = 0;
    W.addEventListener("resize", function () { if (!sheet.classList.contains("open")) return; clearTimeout(rt); rt = setTimeout(drawSize, 150); });
  }
  function photoBox(b, cls) { var p = photo(b.id); return '<span class="' + cls + (p ? "" : " none") + '"' + (p ? ' style="' + esc(p.css) + '"' : "") + ">" + (p ? "" : "No photo yet") + "</span>"; }
  function heads() {
    var H = sheet.querySelector(".vs-heads"), n = cur.length;
    H.className = "vs-heads n" + (n + (n < MAX ? 1 : 0)) + (n < MAX && picking !== n ? " has-add" : "");
    H.innerHTML = cur.map(function (id, i) {
      var b = basic(id);
      if (picking === i) return '<div class="vs-h vs-c' + COL[i] + ' picking">' + pickerHtml(i) + "</div>";
      var p = photo(id);
      return '<div class="vs-h vs-c' + COL[i] + '" data-i="' + i + '">' + photoBox(b, "vs-ph") +
        '<div class="vs-hn"><b>' + esc(b.name) + "</b>" + (b.isSci ? "" : "<i>" + esc(b.sci) + "</i>") + "</div>" +
        (p && p.credit ? '<p class="vs-cr">' + p.credit + "</p>" : "") +
        '<div class="vs-ha">' +
          (i > 0 ? '<button type="button" data-act="left" data-i="' + i + '" aria-label="Move ' + esc(b.name) + ' left">&larr;</button>' : "") +
          (i < n - 1 ? '<button type="button" data-act="right" data-i="' + i + '" aria-label="Move ' + esc(b.name) + ' right">&rarr;</button>' : "") +
          '<button type="button" data-act="pick" data-i="' + i + '" aria-label="Change ' + esc(b.name) + '"><span class="vs-full">Change</span><svg class="vs-short" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg></button>' +
          (n > 2 ? '<button type="button" data-act="remove" data-i="' + i + '" aria-label="Remove ' + esc(b.name) + '"><span class="vs-full">Remove</span><span class="vs-short" aria-hidden="true">&times;</span></button>' : "") +
        "</div></div>";
    }).join("") + (n < MAX ? (picking === n ? '<div class="vs-h picking">' + pickerHtml(n) + "</div>" : '<button type="button" class="vs-add" data-act="pick" data-i="' + n + '" aria-label="Add a ' + (n === 1 ? "second" : "third") + ' snake"><span aria-hidden="true">+</span>Add a ' + (n === 1 ? "second" : "third") + " snake</button>") : "");
    var q = H.querySelector(".vs-q"); if (q) { q.focus({ preventScroll: true }); results(q); }
  }
  function pickerHtml(i) {
    return '<label class="vs-pl" for="vs-q' + i + '">' + (i < cur.length ? "Change this snake" : "Add a snake") + '</label><input type="search" class="vs-q" id="vs-q' + i + '" data-i="' + i + '" placeholder="Name or scientific name" autocomplete="off" spellcheck="false">' +
      '<div class="vs-res" role="list"></div><button type="button" class="vs-cancel" data-act="cancel">Cancel</button>';
  }
  var INDEX = null;
  function index() {
    if (INDEX) return INDEX;
    INDEX = cards.map(function (c) { var b = basic(c.dataset.id); return { id: b.id, n: b.name, s: b.sci, f: fold(b.name), g: fold(b.sci), pop: c.dataset.popular === "1" }; });
    return INDEX;
  }
  function results(inp) {
    var q = fold(inp.value).trim(), box = inp.parentNode.querySelector(".vs-res"), i = +inp.getAttribute("data-i"), out = [];
    var taken = {}; cur.forEach(function (id, k) { if (k !== i) taken[id] = 1; });
    if (!q) { // suggestions: its documented look-alikes / closest relatives first
      var base = cur[i === 0 ? 1 : 0] || cur[0], sim = (W.SL_similar ? W.SL_similar(base) : []).filter(function (id) { return !taken[id] && id !== cur[i]; }).slice(0, 6);
      out = sim.map(function (id) { var b = basic(id); return { id: id, n: b.name, s: b.sci }; });
      box.innerHTML = out.length ? '<p class="vs-hint">Close relatives of ' + esc(basic(base).name) + "</p>" + out.map(resHtml).join("") : "";
      return;
    }
    index().forEach(function (x) {
      if (taken[x.id]) return;
      var r = x.f.indexOf(q) === 0 || x.g.indexOf(q) === 0 ? 0 : x.f.indexOf(" " + q) >= 0 || x.g.indexOf(" " + q) >= 0 ? 1 : x.f.indexOf(q) >= 0 || x.g.indexOf(q) >= 0 ? 2 : -1;
      if (r >= 0) out.push([r, x.pop ? 0 : 1, x]);
    });
    out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || (a[2].n < b[2].n ? -1 : 1); });
    box.innerHTML = out.length ? out.slice(0, 8).map(function (x) { return resHtml(x[2]); }).join("") : '<p class="vs-hint">No snake matches &ldquo;' + esc(inp.value) + "&rdquo;.</p>";
  }
  function resHtml(x) {
    return '<button type="button" data-act="choose" data-id="' + esc(x.id) + '">' + photoBox(basic(x.id), "vs-rph") + "<span><b>" + esc(x.n) + "</b>" + (x.n !== x.s ? "<i>" + esc(x.s) + "</i>" : "") + "</span></button>";
  }
  function onClick(e) {
    if (e.target === sheet) { close(); return; }
    var a = e.target.closest("[data-act]"); if (!a) return;
    var act = a.getAttribute("data-act"), i = +a.getAttribute("data-i");
    if (act === "close") close();
    else if (act === "share") share(a);
    else if (act === "pick") { picking = i; heads(); }
    else if (act === "cancel") { picking = -1; heads(); }
    else if (act === "choose") { var id = a.getAttribute("data-id"), at = picking; picking = -1; if (at >= cur.length) cur.push(id); else cur[at] = id; update(); }
    else if (act === "remove" && cur.length > 2) { cur.splice(i, 1); update(); }
    else if (act === "left" && i > 0) { var t = cur[i - 1]; cur[i - 1] = cur[i]; cur[i] = t; update(); focusAct("left", i - 1, "right"); }
    else if (act === "right" && i < cur.length - 1) { var u = cur[i + 1]; cur[i + 1] = cur[i]; cur[i] = u; update(); focusAct("right", i + 1, "left"); }
  }
  function focusAct(act, i, alt) { var b = sheet.querySelector('.vs-heads [data-act="' + act + '"][data-i="' + i + '"]') || sheet.querySelector('.vs-heads [data-act="' + alt + '"][data-i="' + i + '"]'); if (b) b.focus({ preventScroll: true }); }
  function share(btn) {
    var url = vsUrl(true);
    var done = function (ok) { btn.textContent = ok ? "Link copied" : "Copy failed"; setTimeout(function () { btn.textContent = "Copy link"; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }
  function vsUrl(abs) {
    var base = IN_CLAUDE ? "https://snakelist.com/" : location.origin + location.pathname;
    var q = new URLSearchParams(IN_CLAUDE ? "" : location.search); q.set("vs", cur.join(","));
    return (abs || IN_CLAUDE ? base : location.pathname) + "?" + q.toString().replace(/%2C/g, ",") + (IN_CLAUDE ? "" : location.hash);
  }
  function syncUrl(on) {
    if (IN_CLAUDE || !history.replaceState) return;
    try {
      var q = new URLSearchParams(location.search);
      if (on) q.set("vs", cur.join(",")); else q.delete("vs");
      var s = q.toString().replace(/%2C/g, ",");
      history.replaceState(history.state, "", location.pathname + (s ? "?" + s : "") + location.hash);
    } catch (e) {}
  }
  function update() { heads(); body(); syncUrl(true); }
  var lastS = null;
  function body() {
    var B = sheet.querySelector(".vs-body"), n = ++renderN;
    if (cur.length < 2) { B.innerHTML = '<p class="vs-intro">Pick a second snake to compare it with.</p>'; return; }
    B.innerHTML = '<p class="vs-loading">Loading what SnakeList knows about them&hellip;</p>';
    Promise.all(cur.map(load)).then(function (S) {
      if (n !== renderN || !sheet.classList.contains("open")) return;
      S = S.filter(Boolean); lastS = S;
      var R = rows(S), L = lookalikes(S), cls = "n" + S.length;
      var cellsOf = function (r) { return '<div class="vs-cells ' + cls + '">' + r.cells.map(function (c, i) { return '<div class="vs-cell vs-c' + COL[i] + '"><span class="vs-cn">' + esc(S[i].name) + "</span>" + c.html + "</div>"; }).join("") + "</div>"; };
      var nd = function (r) { return r.cells.every(function (c) { return c.html === ND; }); };
      var shown = R.filter(function (r) { return !nd(r); }), hidden = R.filter(nd);
      var diffN = R.filter(function (r) { return r.state === "diff"; }).length;
      B.innerHTML =
        '<section class="vs-sec"><h3>Size, to scale</h3><p class="vs-mute vs-small">Each snake stands at the middle of its usual adult length (the thin bar beside it is the usual range), on one scale with a person 1.70 m tall. Only lengths from SnakeList\'s sourced accounts are drawn; body thickness is not to scale.</p><div class="vs-size"></div></section>' +
        (L.length ? '<section class="vs-sec vs-look"><h3>Look-alikes: how to tell them apart</h3><ul>' + L.join("") + "</ul>" + recog(S) + "</section>" : "") +
        '<section class="vs-sec"><h3>Side by side</h3>' + (diffN ? '<p class="vs-mute vs-small"><span class="vs-tag diff">Differs</span> marks rows where they are documented as different.</p>' : "") +
        shown.map(function (r) {
          return '<div class="vs-row' + (r.state ? " " + r.state : "") + '" data-k="' + r.k + '"><h4>' + esc(r.label) + (r.state === "diff" ? ' <span class="vs-tag diff">Differs</span>' : r.state === "same" ? ' <span class="vs-tag same">Same</span>' : "") + "</h4>" + cellsOf(r) + "</div>";
        }).join("") +
        (hidden.length ? '<p class="vs-mute vs-small vs-none">Not documented for ' + (S.length === 2 ? "either" : "any") + " of them: " + esc(hidden.map(function (r) { return r.label.toLowerCase(); }).join(", ")) + ".</p>" : "") +
        "</section>" +
        '<section class="vs-sec"><h3>Where they live</h3><div class="vs-map"></div></section>' +
        '<section class="vs-sec vs-pages">' + S.map(function (b, i) { return '<a class="vs-page vs-c' + COL[i] + '" href="' + esc(pageUrl(b.id)) + '"' + (IN_CLAUDE ? ' target="_blank" rel="noopener"' : "") + ">" + esc(b.name) + ": full species page</a>"; }).join("") + "</section>" +
        '<p class="vs-foot">Only facts from SnakeList\'s sourced accounts and checklist - "Not documented" means SnakeList has no sourced fact yet, not that the snake lacks it. Never use a photo or colour pattern alone to decide a wild snake is harmless: watch snakes from a safe distance.</p>';
      drawSize();
      var host = B.querySelector(".vs-map");
      if (mapIO) mapIO.disconnect();
      if ("IntersectionObserver" in W) { mapIO = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { mapIO.disconnect(); drawMap(S, host); } }, { root: sheet.querySelector(".vs-scroll"), rootMargin: "300px" }); mapIO.observe(host); }
      else drawMap(S, host);
      // IUCN categories (the same list as the Map's filter) - asked for once, then the row fills in
      if (W.SL_CONS && W.SL_CONS_LOAD && W.SL_CONS.state() !== "ready" && W.SL_CONS.state() !== "off") {
        try { W.SL_CONS_LOAD(); } catch (e) {}
        var tries = 0, iv = setInterval(function () {
          var st = W.SL_CONS.state();
          if (n !== renderN || ++tries > 120 || st === "failed" || st === "off") { clearInterval(iv); if (n === renderN && (st === "failed" || st === "off" || tries > 120)) refillCons(S); return; }
          if (st === "ready") { clearInterval(iv); refillCons(S); }
        }, 500);
      }
    });
  }
  function refillCons(S) {
    var r = rows(S).filter(function (x) { return x.k === "cons"; })[0], el = sheet.querySelector('.vs-row[data-k="cons"]');
    if (!r || !el) return;
    el.className = "vs-row" + (r.state ? " " + r.state : "");
    el.querySelector("h4").innerHTML = esc(r.label) + (r.state === "diff" ? ' <span class="vs-tag diff">Differs</span>' : r.state === "same" ? ' <span class="vs-tag same">Same</span>' : "");
    el.querySelectorAll(".vs-cell").forEach(function (c, i) { c.innerHTML = '<span class="vs-cn">' + esc(S[i].name) + "</span>" + r.cells[i].html; });
  }
  function recog(S) {
    var any = S.some(function (b) { return b.info && b.info.recognise && b.info.recognise.length; });
    if (!any) return "";
    return '<h4 class="vs-sub">How each one is recognised</h4><div class="vs-cells n' + S.length + '">' + S.map(function (b, i) {
      var r = (b.info && b.info.recognise) || [];
      return '<div class="vs-cell vs-c' + COL[i] + '"><span class="vs-cn">' + esc(b.name) + "</span>" + (r.length ? "<ul>" + r.map(function (x) { return "<li>" + (x.label ? "<b>" + esc(x.label) + ":</b> " : "") + esc(x.text) + srcList(x, b.srcs) + "</li>"; }).join("") + "</ul>" : ND) + "</div>";
    }).join("") + "</div>";
  }
  function drawSize() {
    var host = sheet && sheet.querySelector(".vs-size"); if (!host || !lastS) return;
    host.innerHTML = sizeSvg(lastS, Math.max(260, Math.floor(host.clientWidth || 600)));
  }
  function pageUrl(id) { return (W.SL_SP_PAGE_URL && W.SL_SP_PAGE_URL(id)) || (IN_CLAUDE ? "https://snakelist.com/species/" + id : "species/" + id + ".html"); }
  // a second snake for one: a documented look-alike first, else its closest relative (same genus, then family, sharing countries)
  function partner(id) {
    return load(id).then(function (b) {
      var sim = [].concat((b && b.info && b.info.similar) || [], (b && b.pro && b.pro.similar) || []).map(function (s) { return s.id; }).filter(function (x) { return byId[x] && x !== id; });
      if (sim.length) return sim[0];
      var r = (W.SL_similar ? W.SL_similar(id) : []).filter(function (x) { return byId[x]; });
      return r[0] || null;
    });
  }
  function open(ids, from) {
    ids = (ids || []).filter(function (id, i, a) { return byId[id] && a.indexOf(id) === i; }).slice(0, MAX);
    if (!ids.length) return false;
    if (!sheet) build();
    opener = from || (D.activeElement !== D.body ? D.activeElement : null);
    cur = ids; picking = cur.length < 2 ? 1 : -1;
    sheet.classList.add("open"); sheet.querySelector(".vs-scroll").scrollTop = 0;
    if (!calm()) { sheet.classList.remove("vs-in"); void sheet.offsetWidth; sheet.classList.add("vs-in"); }
    heads(); body(); syncUrl(true);
    if (cur.length < 2) partner(cur[0]).then(function (p) { if (p && cur.length === 1 && picking === 1) { cur.push(p); picking = -1; update(); } });
    else sheet.querySelector(".vs-scroll").focus({ preventScroll: true }); // (the panel itself - no focus ring drawn on the Close button)
    return true;
  }
  function close() {
    if (!sheet || !sheet.classList.contains("open")) return;
    sheet.classList.remove("open", "vs-in"); renderN++; picking = -1; syncUrl(false);
    // the app's Back-button layers (a history entry per open panel) step back after a panel closes - to an entry that may still
    // carry ?vs= - so the address is cleaned again once that has happened
    var k = 0, iv = setInterval(function () { if (sheet.classList.contains("open")) { clearInterval(iv); return; } if (/[?&]vs=/.test(location.search)) syncUrl(false); if (++k > 8) clearInterval(iv); }, 300);
    if (opener && opener.focus && D.contains(opener)) try { opener.focus({ preventScroll: true }); } catch (e) {}
  }
  W.SL_VS = { open: open, close: close, ids: function () { return cur.slice(); }, isOpen: function () { return !!(sheet && sheet.classList.contains("open")); },
    _rows: function () { return lastS ? rows(lastS) : null; } }; // (_rows: for the tests)
})();
