/* Habitat Explorer (v7.04) - All About Snakes, chapter "Where snakes live".
   Loaded by about-snakes.js only when the chapter comes near the screen; its data (habitat-explorer.json) is built and
   checked by tools/build_about_snakes.py from tools/about-snakes/habitat-explorer.src.json. If anything fails, the
   chapter's simple habitat tabs (.as-hab, already on the page) stay as they are.
   Two views: Habitats (14 habitats, each with a credited photo, climate, ecology, adaptations, families, example snakes and
   a link to the map's Habitats layer) and Adaptations (six ways snakes are built for their habitats). Nothing is saved. */
(function () {
  "use strict";
  var D = document, W = window, mount = D.querySelector(".hx-mount");
  if (!mount || mount.getAttribute("data-hx-on")) return;
  mount.setAttribute("data-hx-on", "1");
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $$(s, r) { return [].slice.call((r || D).querySelectorAll(s)); }
  var DATA = null, HAB = {}, cur = "", mode = "hab", curA = "";

  fetch(mount.getAttribute("data-hx-data")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    DATA = d; d.habitats.forEach(function (h) { HAB[h.key] = h; });
    build();
  }).catch(function () { mount.hidden = true; }); // the simple tabs stay

  function credit(c) {
    if (!c) return "";
    var lic = c.licUrl ? '<a href="' + esc(c.licUrl) + '" rel="license noopener">' + esc(c.lic) + "</a>" : esc(c.lic);
    return 'Photo: ' + esc(c.by) + ' · <a href="' + esc(c.url || c.page) + '" rel="noopener">' + esc(c.src || "Wikimedia Commons") + "</a> · " + lic;
  }
  function habName(k) { return HAB[k] ? HAB[k].name : k; }

  function build() {
    var old = D.querySelector("[data-module=habitats]");
    var groups = [], byG = {};
    DATA.habitats.forEach(function (h) { if (!byG[h.group]) { byG[h.group] = []; groups.push(h.group); } byG[h.group].push(h); });
    mount.innerHTML =
      '<div class="hx">' +
        '<div class="as-seg hx-modes" role="tablist" aria-label="Explore">' +
          '<button type="button" role="tab" id="hx-t-hab" aria-controls="hx-hab" aria-selected="true" data-hx-mode="hab">Habitats</button>' +
          '<button type="button" role="tab" id="hx-t-ad" aria-controls="hx-ad" aria-selected="false" data-hx-mode="ad" tabindex="-1">Adaptations</button>' +
        '</div>' +
        '<div id="hx-hab" role="tabpanel" aria-labelledby="hx-t-hab">' +
          '<div class="hx-chips" role="tablist" aria-label="Habitat">' +
            groups.map(function (g) {
              return '<div class="hx-grp" role="presentation"><span class="hx-grp-l" aria-hidden="true">' + esc(g) + '</span>' +
                byG[g].map(function (h) { return '<button type="button" role="tab" aria-selected="false" tabindex="-1" data-hx="' + esc(h.key) + '" aria-controls="hx-panel">' + esc(h.name) + "</button>"; }).join("") + "</div>";
            }).join("") +
          "</div>" +
          '<article class="hx-panel" id="hx-panel" role="tabpanel" tabindex="-1"></article>' +
        "</div>" +
        '<div id="hx-ad" role="tabpanel" aria-labelledby="hx-t-ad" hidden>' +
          '<p class="hx-ad-lead">Six ways a snake\'s body and behaviour fit where it lives. Choose one.</p>' +
          '<div class="as-seg hx-ad-tabs" role="tablist" aria-label="Adaptation">' +
            DATA.adaptations.map(function (a) { return '<button type="button" role="tab" aria-selected="false" tabindex="-1" data-hx-ad="' + esc(a.key) + '" aria-controls="hx-ad-panel">' + esc(a.name) + "</button>"; }).join("") +
          "</div>" +
          '<div class="hx-ad-panel" id="hx-ad-panel" role="tabpanel" tabindex="-1"></div>' +
        "</div>" +
      "</div>";
    if (old) old.hidden = true;
    mount.hidden = false;
    tabKeys($$("[data-hx-mode]", mount), function (b) { setMode(b.getAttribute("data-hx-mode")); });
    tabKeys($$("[data-hx]", mount), function (b) { show(b.getAttribute("data-hx")); });
    tabKeys($$("[data-hx-ad]", mount), function (b) { showA(b.getAttribute("data-hx-ad")); });
    mount.addEventListener("click", function (e) {
      var j = e.target.closest && e.target.closest("[data-hx-go]");
      if (j) { e.preventDefault(); setMode("hab"); show(j.getAttribute("data-hx-go"), true); }
    });
    var m = /^#habitat-([a-z]+)$/.exec(location.hash || "");
    show(m && HAB[m[1]] ? m[1] : DATA.habitats[0].key);
    showA(DATA.adaptations[0].key);
    fromHash(); // #habitat-<key> or #habitat-adapt-<key> (links from the Anatomy Explorer)
    W.addEventListener("hashchange", fromHash);
  }
  function fromHash() {
    var h = location.hash || "", m = /^#habitat-adapt-([a-z]+)$/.exec(h), k = /^#habitat-([a-z]+)$/.exec(h);
    if (m && hasA(m[1])) { setMode("ad"); showA(m[1]); }
    else if (k && HAB[k[1]]) { setMode("hab"); show(k[1]); }
    else return false;
    setTimeout(function () { mount.scrollIntoView({ block: "start" }); }, 60);
    return true;
  }
  function hasA(k) { return DATA.adaptations.some(function (x) { return x.key === k; }); }
  // tabs: click, and arrow keys / Home / End move between them (roving tabindex)
  function tabKeys(bs, on) {
    bs.forEach(function (b, i) {
      b.addEventListener("click", function () { on(b); });
      b.addEventListener("keydown", function (e) {
        var j = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: bs.length - 1 }[e.key];
        if (j == null) return;
        e.preventDefault(); j = (j + bs.length) % bs.length; bs[j].focus(); on(bs[j]);
      });
    });
  }
  function sel(bs, attr, v) { bs.forEach(function (b) { var on = b.getAttribute(attr) === v; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; }); }
  function setMode(m) {
    mode = m; sel($$("[data-hx-mode]", mount), "data-hx-mode", m);
    D.getElementById("hx-hab").hidden = m !== "hab"; D.getElementById("hx-ad").hidden = m !== "ad";
  }

  function card(id, note, here) {
    var s = DATA.species[id]; if (!s) return "";
    var also = (s.habs || []).filter(function (k) { return k !== here && HAB[k]; });
    return '<li class="hx-card">' +
      '<figure class="hx-card-ph">' + (s.img ? '<img src="' + esc(s.img) + '" alt="' + esc(s.name + " (" + s.sci + ")") + '" width="540" height="360" loading="lazy" decoding="async">' : "") +
        '<figcaption class="hx-cr">' + credit(s.credit) + "</figcaption></figure>" +
      '<div class="hx-card-b">' +
        '<h5><a href="' + esc(s.page) + '">' + esc(s.name) + "</a></h5>" +
        '<p class="hx-sci"><i>' + esc(s.sci) + "</i> · " + esc(s.fam) + "</p>" +
        '<p class="hx-range"><span class="hx-k">Range</span> ' + esc(s.range) + "</p>" +
        '<p class="hx-note">' + note + "</p>" +
        (also.length ? '<p class="hx-also"><span class="hx-k">Also</span> ' + also.map(function (k) { return '<a href="#habitat-' + k + '" data-hx-go="' + k + '">' + esc(habName(k)) + "</a>"; }).join(", ") + "</p>" : "") +
        '<p class="hx-acts"><a class="hx-btn" href="' + esc(s.page) + '">See more info</a>' +
          (s.threeD ? '<a class="hx-btn hx-btn-q" href="' + esc(s.page) + '#real">Explore in 3D</a>' : "") + "</p>" +
      "</div></li>";
  }

  function show(k, scroll) {
    var h = HAB[k]; if (!h) return; cur = k;
    sel($$("[data-hx]", mount), "data-hx", k);
    var p = h.photo, lic = p.licUrl ? '<a href="' + esc(p.licUrl) + '" rel="license noopener">' + esc(p.lic) + "</a>" : esc(p.lic);
    var maps = h.map && h.map.length
      ? '<p class="hx-map-acts">' + h.map.map(function (m, i) { return '<a class="hx-btn' + (i ? " hx-btn-q" : "") + '" href="../?hab=' + encodeURIComponent(m[0]) + '">' + (i ? esc(m[1]) + " on the map" : "Show " + esc(m[1].toLowerCase()) + " on the map") + "</a>"; }).join("") + "</p>" +
        '<p class="hx-map-note">The map\'s <b>Habitats</b> layer colours the countries where the snakes SnakeList links to this habitat live. Those links are estimated from each snake\'s recorded countries and the kind of snake it is &mdash; the colours are <b>not</b> the outline of the habitat, and not a confirmed record of every species in it. The snakes above were chosen because their habitat is well documented; each species page has its own range map.</p>'
      : '<p class="hx-map-note">Living in trees is a way of life, not a place you can draw on a map, so the map has no Habitats layer for it. Tree snakes live in many of the habitats above &mdash; each species page has its own range map.</p>';
    var panel = D.getElementById("hx-panel");
    panel.setAttribute("aria-label", h.name);
    panel.innerHTML =
      '<div class="hx-top">' +
        '<figure class="hx-hero"><img src="' + esc(p.src) + '" srcset="' + esc(p.small) + " 512w, " + esc(p.src) + ' 1024w" sizes="(max-width: 700px) 100vw, 560px" alt="' + esc(p.where) + '" width="1024" height="576" decoding="async">' +
          '<figcaption class="hx-cr">' + esc(p.where) + ' · Photo: ' + esc(p.by) + ' · <a href="' + esc(p.page) + '" rel="noopener">Wikimedia Commons</a> · ' + lic + "</figcaption></figure>" +
        '<div class="hx-intro"><p class="hx-kick">' + esc(h.group) + "</p><h3>" + esc(h.name) + '</h3><p class="hx-lead">' + h.lead + "</p></div>" +
      "</div>" +
      '<div class="hx-facts">' +
        '<section><h4>Climate</h4><p>' + h.climate + "</p></section>" +
        '<section><h4>Ecology</h4><p>' + h.ecology + "</p></section>" +
        '<section><h4>Common adaptations</h4><ul>' + h.adapt.map(function (a) { return "<li>" + a + "</li>"; }).join("") + "</ul></section>" +
        '<section><h4>Families often found here</h4><p class="hx-fams">' + h.families.map(function (f) { return '<a class="as-fam" href="' + esc(f.href) + '">' + esc(f.name) + "</a>"; }).join(" ") + "</p></section>" +
      "</div>" +
      '<h4 class="hx-gh">Snakes that live here <span>examples, with the adaptation that helps them</span></h4>' +
      '<ul class="hx-gallery">' + h.species.map(function (x) { return card(x[0], x[1], k); }).join("") + "</ul>" +
      '<div class="hx-map"><h4>On the SnakeList map</h4>' + maps + "</div>";
    if (scroll) { panel.scrollIntoView({ block: "start", behavior: "auto" }); try { panel.focus({ preventScroll: true }); } catch (e) {} }
  }

  function showA(k) {
    var a = null; DATA.adaptations.forEach(function (x) { if (x.key === k) a = x; }); if (!a) return; curA = k;
    sel($$("[data-hx-ad]", mount), "data-hx-ad", k);
    var s = DATA.species[a.photo];
    D.getElementById("hx-ad-panel").innerHTML =
      '<div class="hx-ad-body">' +
        (s && s.img ? '<figure class="hx-ad-ph"><img src="' + esc(s.img) + '" alt="' + esc(s.name + " (" + s.sci + ")") + '" width="540" height="360" loading="lazy" decoding="async"><figcaption><a href="' + esc(s.page) + '"><b>' + esc(s.name) + "</b> <i>" + esc(s.sci) + '</i></a><span class="hx-cr">' + credit(s.credit) + "</span></figcaption></figure>" : "") +
        '<div><h3>' + esc(a.name) + "</h3><p>" + a.text + "</p><p>" + a.where + "</p>" +
          '<p class="hx-also"><span class="hx-k">Habitats</span> ' + a.habitats.map(function (h) { return '<a href="#habitat-' + h + '" data-hx-go="' + h + '">' + esc(habName(h)) + "</a>"; }).join(", ") + "</p>" +
          (a.see && a.seeLabel ? '<p><a class="as-go" href="' + esc(a.see) + '">' + esc(a.seeLabel) + "</a></p>" : "") +
        "</div>" +
      "</div>";
  }
  // for tests
  window.SL_HX = { show: show, showA: showA, mode: function () { return mode; }, cur: function () { return cur; } };
})();
