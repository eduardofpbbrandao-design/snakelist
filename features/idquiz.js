/* SnakeList - Snake ID Challenge helpers (v7.04, feat1). Loaded by the Quiz's photo mode (the H20 block in
   snakelist-synced.html) the first time a Snake ID Challenge starts - never with the homepage.
   It only adds what needs SnakeList's data files: optional hints, "why" after each answer and the documented look-alikes
   used by Expert. Everything shown comes from data/species-info/<id>.json (reviewed accounts, with their sources),
   data/growth-sizes.json (lays eggs / live young), data/family-info.json, the cards and SL_HABITATS - nothing is guessed.
   window.SL_IDQ = { prefetch(ids), similarOf(id), hints(x) -> Promise<[{k, t}]>, explain(x, options, chosenId, el, link) } */
(function () {
  "use strict";
  if (window.SL_IDQ) return;
  var W = window;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }
  var C = {}, known = {};
  function getJ(url) {
    if (C[url]) return C[url];
    C[url] = fetch(url).then(function (r) { return r.ok ? r.json() : null; }, function () { delete C[url]; return null; }).catch(function () { return null; });
    return C[url];
  }
  // data/growth-sizes.json lists every species with a reviewed account (data/species-info/<id>.json) - so only those are asked for
  var COMMON = null, HAS = null;
  function common() { return COMMON || (COMMON = Promise.all([getJ("data/growth-sizes.json"), getJ("data/family-info.json")]).then(function (a) { HAS = (a[0] && a[0].species) || {}; return { grow: HAS, fam: a[1] || {} }; })); }
  function info(id) { return common().then(function () { if (!HAS[id]) { known[id] = 0; return null; } return getJ("data/species-info/" + id + ".json").then(function (d) { known[id] = d || 0; return d; }); }); }
  function hasInfo(id) { return !!(HAS && HAS[id]); }
  common();
  function prefetch(ids) { (ids || []).forEach(function (id) { if (!(id in known)) info(id); }); common(); }
  function similarOf(id) { var d = known[id]; return d && d.similar ? d.similar.map(function (s) { return s.id; }) : []; }
  function srcs(x, d) {
    var out = [], seen = {};
    (x && x.src || []).forEach(function (k) { var o = typeof k === "string" ? d && d.sources && d.sources[k] : k; if (!o) return; var t = o.publisher || o.title; if (!t || seen[t]) return; seen[t] = 1;
      out.push(o.url ? '<a href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(t) + "</a>" : esc(t)); });
    return out.length ? ' <span class="idq-src">' + out.join(" · ") + "</span>" : "";
  }
  var HAB = null;
  function habitats(id) {
    if (!HAB) { HAB = {}; var H = W.SL_HABITATS, n = 0; if (H && H.sections) H.sections.forEach(function (s) { s[1].forEach(function (h) { H.ids(n++).forEach(function (sid) { (HAB[sid] = HAB[sid] || []).push(h); }); }); }); }
    return HAB[id] || [];
  }
  // a documented description with the snake's own names taken out (a hint must not give the answer away)
  function mask(t, x) {
    var words = [].concat(String(x.name).split(/[\s-]+/), String(x.sci).split(/\s+/)).filter(function (w) { return w.length > 3 && !/^(snake|viper|python|cobra|adder|common|green|black|brown|tree|water)$/i.test(w); });
    var out = String(t);
    words.forEach(function (w) { out = out.replace(new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "gi"), "…"); });
    return out;
  }
  // up to four hints, in order: region, habitat, family, pattern (each only when documented)
  function hints(x) {
    return Promise.all([info(x.id), common()]).then(function (a) {
      var d = a[0], F = a[1].fam, out = [];
      var cont = (x.cont || []).filter(Boolean);
      if (cont.length) out.push({ k: "Region", t: "It lives in " + cont.join(" and ") + "." });
      var h = habitats(x.id);
      if (h.length) out.push({ k: "Habitat", t: "Found in: " + h.slice(0, 3).join(", ").toLowerCase() + "." });
      if (x.fam) out.push({ k: "Family", t: "It belongs to the family " + x.fam + (F[x.fam] && F[x.fam].common ? " (" + F[x.fam].common + ")" : "") + "." });
      var r = d && ((d.recognise && d.recognise.filter(function (y) { return !y.label; })[0]) || (d.sections && d.sections.identification && d.sections.identification[0]));
      if (r) out.push({ k: "Pattern", t: mask(r.text, x), html: esc(mask(r.text, x)) + srcs(r, d) });
      return out;
    });
  }
  // v7.06 pages2: "how the other choices differ" names the species pages' Danger to humans category (data/danger.json, SL_DANGER)
  function dgWord(id) { var k = W.SL_DANGER ? W.SL_DANGER(id) : ""; return k && k !== "extinct" && W.SL_DANGER_LABEL ? W.SL_DANGER_LABEL(k) : ""; }
  // after an answer: how to recognise it, where it lives, and how the other choices differ (only from the data)
  function explain(x, opts, chosenId, el, link) {
    if (!el) return;
    el.innerHTML = '<p class="idq-load">Loading how to tell it apart&hellip;</p>';
    Promise.all([info(x.id), common()].concat(opts.map(function (y) { return info(y.id); }))).then(function (a) {
      if (!el.isConnected) return;
      var d = a[0], G = a[1].grow, html = "";
      var rec = (d && d.recognise) || [], idn = (d && d.sections && d.sections.identification) || [];
      var list = (rec.length ? rec : idn).slice(0, 3);
      html += '<div class="idq-sec"><h4>How to recognise it</h4>' + (list.length ? "<ul>" + list.map(function (r) { return "<li>" + (r.label ? "<b>" + esc(r.label) + ":</b> " : "") + esc(r.text) + srcs(r, d) + "</li>"; }).join("") + "</ul>"
        : '<p class="idq-nd">SnakeList has no sourced identification notes for this snake yet - compare the photo on its species page.</p>') + "</div>";
      var dist = d && d.sections && d.sections.distribution && (d.sections.distribution.filter(function (r) { return /native/i.test(r.label || ""); })[0] || d.sections.distribution[0]);
      var cs = (x.card && x.card.dataset.countries || "").split("|").filter(Boolean);
      html += '<div class="idq-sec"><h4>Where it lives</h4><p>' + (dist ? esc(dist.text) + srcs(dist, d) : esc((x.cont || []).filter(Boolean).join(", ")) + (cs.length ? " - recorded in " + cs.length + " countr" + (cs.length === 1 ? "y" : "ies") + (cs.length <= 5 ? ": " + esc(cs.join(", ")) : "") : "")) + "</p></div>";
      // the other choices
      var gx = G[x.id] && G[x.id].mode, rows = opts.filter(function (y) { return y.id !== x.id; }).map(function (y) {
        var dy = a[2 + opts.indexOf(y)], why = [], gy = G[y.id] && G[y.id].mode;
        var simX = ((d && d.similar) || []).filter(function (s) { return s.id === y.id; })[0], simY = ((dy && dy.similar) || []).filter(function (s) { return s.id === x.id; })[0];
        if (simX || simY) why.push("a documented look-alike - " + esc((simX || simY).text) + srcs(simX || simY, simX ? d : dy));
        if (y.fam && x.fam && y.fam !== x.fam) why.push("a different family (" + esc(y.fam) + ")");
        else if (y.type && x.type && y.type !== x.type) why.push("a different kind of snake (" + esc(y.type.toLowerCase()) + ")");
        var shared = (y.cont || []).filter(function (k) { return k && (x.cont || []).indexOf(k) >= 0; });
        if ((y.cont || []).filter(Boolean).length && !shared.length) why.push("lives in " + esc(y.cont.filter(Boolean).join(" and ")) + ", not where this one does");
        var dgx = dgWord(x.id), dgy = dgWord(y.id);
        if (dgx && dgy && dgx !== dgy) why.push("danger to humans: " + esc(dgy.toLowerCase()));
        if (gx && gy && gx !== gy) why.push(gy === "l" ? "gives birth to live young" : "lays eggs");
        var ry = dy && ((dy.recognise && dy.recognise.filter(function (r) { return !r.label; })[0]) || (dy.sections && dy.sections.identification && dy.sections.identification[0]));
        return "<li" + (y.id === chosenId ? ' class="idq-picked"' : "") + "><b>" + esc(y.name) + "</b>" + (y.id === chosenId ? ' <span class="idq-you">your answer</span>' : "") + ": " +
          (why.length ? why.join("; ") + "." : "same family and part of the world in SnakeList's data.") +
          (ry ? '<span class="idq-look">' + esc(ry.text) + srcs(ry, dy) + "</span>" : "") + "</li>";
      });
      if (rows.length) html += '<div class="idq-sec"><h4>How the other choices differ</h4><ul class="idq-others">' + rows.join("") + "</ul></div>";
      var other = chosenId && chosenId !== x.id ? chosenId : (opts.filter(function (y) { return y.id !== x.id; })[0] || {}).id;
      if (W.SL_VS_OPEN && other) html += '<div class="idq-acts"><button type="button" class="pq-btn ghost" data-act="vs" data-a="' + esc(x.id) + '" data-b="' + esc(other) + '">Compare ' + esc(x.name) + " with " + esc((opts.filter(function (y) { return y.id === other; })[0] || {}).name || "another snake") + "</button>" +
        "</div>";
      el.innerHTML = html;
    });
  }
  W.SL_IDQ = { prefetch: prefetch, similarOf: similarOf, hasInfo: hasInfo, ready: common, hints: hints, explain: explain };
})();
