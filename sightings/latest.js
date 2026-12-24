/* SnakeList - "Latest Snake Sightings" on the main map (23 Dec 2026, docs/quality/map-p23.md, rows D23B-LATEST / D23B-SHEET).
 *
 * Loaded only when the map's "Latest" button is pressed (snakelist-synced.html, script#sl-map-p23): nothing here costs the
 * first page load. It needs sightings/inat.js (loaded first by the same button) and reuses its request queue (at most one
 * request a second, a newer request on a channel cancels the older one, answers cached in memory + sessionStorage for 15
 * minutes), its observation wording, its licence rule (a photo only when ITS licence is CC0 or CC BY, with credit) and its
 * privacy rule (obscured / private positions are only ever "approximate": a dashed ring, never a precise pin).
 *
 * Data: real public observations from the official iNaturalist API v2 (/v2/observations, taxon_id=85553 = Serpentes).
 * Never made-up data: if iNaturalist can't be reached the panel says so (with Try again). SnakeList members' sightings are
 * not shown: there is no public SnakeList feed yet (community sharing is not deployed), and private sightings never leave
 * the device.
 *   Where:  Worldwide | Near me (the browser's location is asked for ONLY when Near me is tapped; it is rounded to 0.1 degree,
 *           about 11 km, kept in memory only, and the search is a 50 km circle round that rounded point) | a place searched
 *           by name (iNaturalist places), the alternative when location is refused or not wanted.
 *   When:   Last 24 hours / 7 days / 30 days / custom dates, by "Observed" date (d1/d2 - the date the snake was seen, a day
 *           with no time, so "24 hours" means "observed since yesterday's date") or by "Uploaded" time (created_d1/created_d2 -
 *           exact times). The status line always says which, and how many of how many are shown.
 * Panel: a side panel in the map on computers and tablets; on phones held upright one rounded bottom sheet (collapsed / half /
 * expanded, drag or swipe; window.SL_MAP_SHEET in snakelist-synced.html), with the list and one observation's details.
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_LATEST || !W.SL_SJI || !W.SL_SJI._k) return;
  var X = W.SL_SJI._k, esc = X.esc, I = X.I;
  var FIELDS = X.FIELDS + ",created_at,taxon.ancestor_ids";
  var PER = 30, NEAR_KM = 50, MAXP = 300;
  var TIMES = [["d1", "24 hours", 1], ["d7", "7 days", 7], ["d30", "30 days", 30], ["custom", "Custom", 0]];
  var S = { on: false, mode: "world", by: "observed", time: "d7", from: "", to: "", near: null, nearErr: "", locating: false, place: null,
    photos: false, list: [], total: 0, state: "", err: null, key: "", page: 1, more: false, sel: 0, view: "list", only: null };
  try { var s0 = JSON.parse(sessionStorage.getItem("sl-lt") || "null"); if (s0) ["by", "time", "from", "to", "photos"].forEach(function (k) { if (s0[k]) S[k] = s0[k]; }); if (s0 && s0.place && s0.mode === "place") { S.place = s0.place; S.mode = "place"; } } catch (e) {}
  function save() { try { sessionStorage.setItem("sl-lt", JSON.stringify({ photos: S.photos, by: S.by, time: S.time, from: S.from, to: S.to, mode: S.mode === "place" ? "place" : "", place: S.place })); } catch (e) {} } // (never the location)
  var ic = function (d, w) { return '<svg viewBox="0 0 24 24" width="' + (w || 15) + '" height="' + (w || 15) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    globe: ic('<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.7 3.8 5.8 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.8-3.8-9S9.5 5.7 12 3z"></path>'),
    near: ic('<circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path><circle cx="12" cy="12" r="7"></circle>'),
    back: ic('<path d="M15 18l-6-6 6-6"></path>', 16),
    clock: ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>', 14),
    up: ic('<path d="M12 19V5M5 12l7-7 7 7"></path>', 14),
    zoom: ic('<circle cx="11" cy="11" r="6.5"></circle><path d="m20 20-4.2-4.2M11 8v6M8 11h6"></path>', 14)
  };

  // ------------------------------------------------------------------ SnakeList species for an iNaturalist taxon
  var SCI2ID = null;
  function slId(o) {
    if (!o || !o.spl || !o.sci) return "";
    if (!SCI2ID) {
      SCI2ID = {};
      [].forEach.call(D.querySelectorAll("#grid .card[data-id]"), function (c) {
        var e = W.SL_LIGHT && W.SL_LIGHT.nameText ? W.SL_LIGHT.nameText(c, 1) : (c.querySelector(".card-sci") || {}).textContent;
        if (e) SCI2ID[String(e).trim().toLowerCase()] = c.dataset.id;
      });
    }
    var two = String(o.sci).split(/\s+/).slice(0, 2).join(" ").toLowerCase(); // (a subspecies belongs to its species)
    return SCI2ID[two] || (W.SL_SYN_ID && W.SL_SYN_ID(two)) || "";
  }
  function spUrl(id) { try { return id && W.SL_SP_PAGE_URL ? W.SL_SP_PAGE_URL(id) : ""; } catch (e) { return ""; } }

  // ------------------------------------------------------------------ the question asked to iNaturalist
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function range() {
    var t = TIMES.filter(function (x) { return x[0] === S.time; })[0] || TIMES[1];
    if (t[0] === "custom") return { a: S.from || "", b: S.to || "", custom: true };
    var now = Date.now();
    if (S.by === "created") { // exact times; rounded down to 10 minutes so the cache can be reused
      var a = new Date(Math.floor((now - t[2] * 864e5) / 6e5) * 6e5);
      return { a: a.toISOString().replace(/\.\d+Z$/, "Z"), b: "", days: t[2] };
    }
    return { a: ymd(new Date(now - t[2] * 864e5)), b: "", days: t[2] };
  }
  function query() {
    var q = "taxon_id=" + X.SNAKES + "&verifiable=true" + (S.photos ? "&photos=true&photo_license=cc0,cc-by" : "");
    if (S.mode === "near" && S.near) q += "&lat=" + S.near.lat + "&lng=" + S.near.lng + "&radius=" + NEAR_KM;
    else if (S.mode === "place" && S.place) q += "&place_id=" + S.place.id;
    var r = range();
    if (S.by === "created") q += (r.a ? "&created_d1=" + encodeURIComponent(r.custom ? r.a + "T00:00:00" : r.a) : "") + (r.b ? "&created_d2=" + encodeURIComponent(r.b + "T23:59:59") : "") + "&order_by=created_at";
    else q += (r.a ? "&d1=" + r.a : "") + (r.b ? "&d2=" + r.b : "") + "&order_by=observed_on";
    return q + "&order=desc&per_page=" + PER;
  }
  function whereWords() {
    if (S.mode === "near" && S.near) return "within about " + NEAR_KM + " km of you (approximate)";
    if (S.mode === "place" && S.place) return "in " + S.place.name;
    return "worldwide";
  }
  function whenWords() {
    var r = range(), f = function (iso) { var p = String(iso).slice(0, 10).split("-").map(Number); try { return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return iso; } };
    var verb = S.by === "created" ? "uploaded" : "observed";
    if (r.custom) return verb + (r.a && r.b ? " from " + f(r.a) + " to " + f(r.b) : r.a ? " on or after " + f(r.a) : r.b ? " on or before " + f(r.b) : " at any time");
    if (S.by === "created") return verb + " in the last " + (r.days === 1 ? "24 hours" : r.days + " days");
    return verb + " on or after " + f(r.a) + (r.days === 1 ? " (observation dates are days, so this is since yesterday)" : "");
  }

  // ------------------------------------------------------------------ loading
  function norm(raw) {
    var o = W.SL_SJI._norm(raw); if (!o) return null;
    o.created = raw.created_at || ""; o.slid = slId(o);
    return o;
  }
  function load(more) {
    if (S.mode === "near" && !S.near) return;
    var q = query();
    if (!more) { if (q === S.key && S.state === "ok") { paint(); return; } S.key = q; S.page = 1; S.list = []; S.total = 0; S.only = null; }
    else S.page++;
    S.state = more ? "more" : "loading"; S.err = null; paint();
    var key = S.key;
    X.api(X.V2 + "observations?" + q + "&page=" + S.page + "&fields=" + FIELDS, "lt-list").then(function (d) {
      if (key !== S.key) return;
      var got = (d.results || []).map(norm).filter(Boolean), have = {};
      S.list.forEach(function (o) { have[o.id] = 1; });
      S.list = S.list.concat(X.keep(got.filter(function (o) { return !have[o.id]; })));
      S.total = d.total_results || 0; S.more = got.length === PER && S.list.length < Math.min(S.total, MAXP);
      S.state = "ok"; paint(); pins();
      if (!more) fitList();
    }, function (e) { if (e && e.aborted) return; if (key !== S.key) return; if (more) S.page--; S.state = "err"; S.err = e; paint(); });
  }
  // the map goes to where the list is (Near me / a place: that area; Worldwide: the map stays where it is)
  function fitList() {
    if (!W.SL_FLY_BOX) return;
    if (S.mode === "near" && S.near) { W.SL_FLY_BOX(S.near.lng - 0.9, S.near.lng + 0.9, S.near.lat - 0.7, S.near.lat + 0.7); return; }
    if (S.mode === "place" && S.place && S.place.bb) { var b = S.place.bb, p = Math.max(0.3, (b[1] - b[0]) * 0.08); W.SL_FLY_BOX(Math.max(-180, b[0] - p), Math.min(180, b[1] + p), Math.max(-80, b[2] - p), Math.min(84, b[3] + p)); }
  }

  // ------------------------------------------------------------------ Near me: asked for only now, rounded, never stored
  function locate() {
    S.mode = "near"; S.nearErr = ""; S.view = "list";
    if (S.near) { load(false); return; }
    if (!navigator.geolocation) { S.nearErr = "none"; paint(); return; }
    S.locating = true; paint();
    navigator.geolocation.getCurrentPosition(function (pos) {
      S.locating = false;
      var r1 = function (x) { return Math.round(x * 10) / 10; };
      S.near = { lat: r1(pos.coords.latitude), lng: r1(pos.coords.longitude) };
      if (S.mode === "near") load(false); else paint();
    }, function (err) {
      S.locating = false; S.nearErr = err && err.code === 1 ? "denied" : "fail"; paint();
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60e3 });
  }

  // ------------------------------------------------------------------ the panel
  var P = null, body = null, sheet = null;
  function build() {
    var stage = D.getElementById("globe-stage"); if (!stage) return false;
    P = D.createElement("section");
    P.id = "lt-panel"; P.className = "lt sji"; P.setAttribute("role", "dialog"); P.setAttribute("aria-labelledby", "lt-h"); P.hidden = true;
    P.innerHTML = '<header class="lt-head" data-sheet-drag><h2 id="lt-h" class="lt-h">' + IC.clock.replace('width="14" height="14"', 'width="17" height="17"') + '<span>Latest snake sightings</span></h2>' +
      '<button type="button" class="lt-x" data-lt="close" aria-label="Close latest sightings">' + I.x + "</button></header>" +
      '<div class="lt-body" data-sheet-scroll></div>';
    stage.appendChild(P);
    body = P.querySelector(".lt-body");
    ["pointerdown", "pointerup", "wheel", "dblclick", "touchstart", "click"].forEach(function (t) { P.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    P.addEventListener("click", onClick); P.addEventListener("input", onInput); P.addEventListener("change", onChange);
    P.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); if (S.view === "detail") back(); else close(); } });
    return true;
  }
  function seg(name, items, cur) {
    return '<div class="lt-seg" role="group" aria-label="' + name + '">' + items.map(function (x) { return '<button type="button" data-lt="' + x[0] + '" data-v="' + x[1] + '" aria-pressed="' + (cur === x[1]) + '">' + (x[3] || "") + "<span>" + x[2] + "</span></button>"; }).join("") + "</div>";
  }
  // lang-fix-p23b: the panel is drawn in parts that are only written again when their words change: the controls (Worldwide, the
  // times, By, With a photo) are drawn once and then only their pressed / selected state is set; the list and the status line are
  // rewritten when they change; the details of one observation go in their own box (the list stays underneath, hidden). It used
  // to rewrite everything on every change (Loading -> the list), so in another language the whole panel came back in English
  // each time and waited for Google Translate's next pass. In English nothing looks different.
  var ctlKey = null;
  function parts() {
    if (body.querySelector(":scope > .lt-listv")) return;
    body.innerHTML = '<div class="lt-listv"><div class="lt-ctlw"></div><p class="lt-count sji-count" aria-live="polite"></p><div class="lt-dyn"></div>' +
      '<p class="lt-attr">Observations from <a href="https://www.inaturalist.org" target="_blank" rel="noopener">iNaturalist.org</a> (public records; SnakeList is not an iNaturalist product). Hidden or obscured locations stay approximate. SnakeList members\' sightings aren\'t shown here: they are private unless shared, and there is no public SnakeList feed yet.</p></div>' +
      '<div class="lt-detv" hidden></div>';
    ctlKey = null;
  }
  function put(el, h) { if (el._slH !== h) { el._slH = h; el.innerHTML = h; } }
  function ctlState(box) {
    var where = S.mode === "place" ? "" : S.mode;
    [].forEach.call(box.querySelectorAll('button[data-lt="where"], button[data-lt="time"]'), function (b) {
      var on = String(b.getAttribute("data-lt") === "where" ? where === b.getAttribute("data-v") : S.time === b.getAttribute("data-v"));
      if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    });
    var sel = box.querySelector('select[data-lt="by"]'); if (sel && sel.value !== S.by) sel.value = S.by;
    var ph = box.querySelector('input[data-lt="photos"]'); if (ph && ph.checked !== !!S.photos) ph.checked = !!S.photos;
    [["from", S.from], ["to", S.to]].forEach(function (x) { var i = box.querySelector('input[data-lt="' + x[0] + '"]'); if (i && i.value !== x[1] && D.activeElement !== i) i.value = x[1]; });
  }
  function paint() {
    if (!P || P.hidden) return;
    parts();
    var listv = body.querySelector(".lt-listv"), detv = body.querySelector(".lt-detv");
    if (S.view === "detail") { var o = X && W.SL_SJI.obs(S.sel); if (o) { listv.hidden = true; detv.hidden = false; detail(o); return; } S.view = "list"; }
    listv.hidden = false; detv.hidden = true; if (detv.firstChild) { detv.innerHTML = ""; detv._slH = ""; }
    var r = range(), h = "";
    h += '<div class="lt-ctl">' +
      seg("Where", [["where", "world", "Worldwide", IC.globe], ["where", "near", "Near me", IC.near]], S.mode === "place" ? "" : S.mode) +
      '<div class="lt-ac sji-ac">' + I.search + '<input type="search" id="lt-place" autocomplete="off" spellcheck="false" placeholder="Or search a place…" aria-label="Search a place for its latest sightings" value="' + esc(S.mode === "place" && S.place ? S.place.name : "") + '"' + (S.mode === "place" ? ' class="on"' : "") + ">" +
      (S.mode === "place" ? '<button type="button" class="sji-ac-x" data-lt="clear-place" aria-label="Clear the place">' + I.x + "</button>" : "") + '<ul class="sji-ac-list" role="listbox" hidden></ul></div>' +
      '<div class="lt-when"><div class="lt-time" role="group" aria-label="Time">' + seg("Time", TIMES.map(function (t) { return ["time", t[0], t[1]]; }), S.time).replace(/^<div class="lt-seg"/, '<div class="lt-seg lt-seg-t"') + "</div>" +
      '<label class="lt-by"><span>By</span><select data-lt="by" aria-label="Time means"><option value="observed"' + (S.by === "observed" ? " selected" : "") + '>Observed date</option><option value="created"' + (S.by === "created" ? " selected" : "") + ">Upload time</option></select></label>" +
      '<label class="lt-ph sji-check"><input type="checkbox" data-lt="photos"' + (S.photos ? " checked" : "") + "> With a photo SnakeList can show</label></div>" +
      (r.custom ? '<div class="lt-dates"><label>From <input type="date" data-lt="from" value="' + esc(S.from) + '" max="' + ymd(new Date()) + '"></label><label>To <input type="date" data-lt="to" value="' + esc(S.to) + '" max="' + ymd(new Date()) + '"></label></div>' : "") +
      "</div>";
    var ctlw = listv.querySelector(".lt-ctlw"), key = [S.mode === "place" && S.place ? S.place.id : "", !!r.custom].join("|");
    if (key !== ctlKey) { ctlKey = key; ctlw.innerHTML = h; } else ctlState(ctlw);
    put(listv.querySelector(".lt-count"), status());
    h = "";
    var L = S.only ? S.list.filter(function (o) { return S.only[o.id]; }) : S.list;
    if (S.only) h += '<p class="lt-only">' + L.length + ' sightings at this spot on the map <button type="button" class="lt-link" data-lt="all">Show all ' + S.list.length + "</button></p>";
    if (S.state === "loading" && !S.list.length) h += '<ol class="lt-list">' + new Array(5).join(".").split(".").map(function () { return '<li class="lt-skel" aria-hidden="true"><span></span><span><i></i><i></i><i></i></span></li>'; }).join("") + "</ol>";
    else if (L.length) h += '<ol class="lt-list">' + L.map(row).join("") + "</ol>";
    if (S.more && !S.only) h += '<button type="button" class="lt-btn lt-more" data-lt="more"' + (S.state === "more" ? " disabled" : "") + ">" + (S.state === "more" ? '<span class="sji-spin" aria-hidden="true"></span>Loading…' : "Load more") + "</button>";
    put(listv.querySelector(".lt-dyn"), h);
    if (sheet && sheet.refresh) sheet.refresh();
  }
  function status() {
    if (S.mode === "near" && !S.near) {
      if (S.locating) return '<span class="sji-spin" aria-hidden="true"></span>Finding your approximate location… (your browser asks first)';
      if (S.nearErr === "denied") return '<span class="sji-errline">Location wasn\'t allowed, so Near me can\'t work.</span> Search a place by name above instead, or choose Worldwide.';
      if (S.nearErr === "none") return '<span class="sji-errline">This browser can\'t share a location.</span> Search a place by name above instead.';
      if (S.nearErr === "fail") return '<span class="sji-errline">Your location couldn\'t be found.</span> <button type="button" class="lt-link" data-lt="where" data-v="near">Try again</button> or search a place above.';
      return "Near me uses your approximate location (rounded to about 11 km), only after you allow it. It isn't saved.";
    }
    if (S.state === "loading") return '<span class="sji-spin" aria-hidden="true"></span>Loading the latest public snake observations ' + esc(whereWords()) + "…";
    if (S.state === "err") return '<span class="sji-errline">' + esc(X.errText(S.err)) + '</span> <button type="button" class="lt-link" data-lt="retry">' + I.retry + "Try again</button>";
    if (!S.list.length) return "No public snake observations " + (S.photos ? "with an open-licence photo " : "") + esc(whereWords()) + " " + esc(whenWords()) + ". Try a longer time or a wider area.";
    var onMap = S.list.filter(function (o) { return o.lat != null; }).length;
    return "Showing the newest <b>" + S.list.length.toLocaleString() + "</b> of <b>" + S.total.toLocaleString() + "</b> public snake observations " + (S.photos ? "with an open-licence photo " : "") + esc(whereWords()) + ", " + esc(whenWords()) + "." + (onMap < S.list.length ? " " + (S.list.length - onMap) + " have no map position." : "");
  }
  function ago(iso) {
    var t = Date.parse(iso); if (!t) return "";
    var m = Math.round((Date.now() - t) / 6e4);
    if (m < 60) return m <= 1 ? "just now" : m + " min ago";
    var hh = Math.round(m / 60); if (hh < 48) return hh + " h ago";
    return Math.round(hh / 24) + " days ago";
  }
  function name(o) { return X.title(o); }
  // (lang-fix-p23b: with no common name the title is the scientific name - kept out of translation, like the line under it)
  function nameHtml(o) {
    var t = name(o), sci = o.sci ? String(o.sci) : "";
    if (o.common || !sci || t.slice(-sci.length) !== sci) return esc(t);
    return esc(t.slice(0, t.length - sci.length)) + '<span translate="no">' + esc(sci) + "</span>";
  }
  function row(o) {
    var on = S.sel === o.id;
    return '<li><button type="button" class="lt-row' + (on ? " on" : "") + '" data-lt="open" data-id="' + o.id + '" aria-current="' + on + '">' +
      '<span class="lt-th"' + (o.photo ? ' style="background-image:url(\'' + esc(X.size(o.photo, "square")) + '\')"' : "") + ">" + (o.photo ? "" : I.photo.replace(/width="28" height="28"/, 'width="20" height="20"')) + "</span>" +
      '<span class="lt-rt"><b>' + nameHtml(o) + "</b>" + (o.sci && o.common ? '<i translate="no">' + esc(o.sci) + "</i>" : "") +
      "<small>" + esc(S.by === "created" && o.created ? "uploaded " + ago(o.created) : X.dateText(o.date)) + " · " + esc(o.user || "observer") + "</small>" +
      "<small>" + esc(o.place || "Place not given") + (o.approx ? " · approximate" : "") + "</small></span>" +
      '<span class="lt-g ' + (o.grade === "research" ? "rg" : o.grade === "needs_id" ? "ni" : "ca") + '">' + esc(o.grade === "research" ? "Research" : o.grade === "needs_id" ? "Needs ID" : "Casual") + (o.spl ? "" : "<em>" + esc(o.rank || "group") + "</em>") + "</span></button></li>";
  }
  function detail(o) {
    var url = spUrl(o.slid), detv = body.querySelector(".lt-detv");
    put(detv, '<button type="button" class="lt-back" data-lt="back">' + IC.back + "All latest sightings</button>" +
      '<article class="lt-det" aria-label="Observation ' + o.id + '">' +
      (o.photo ? '<figure class="lt-fig"><img src="' + esc(X.size(o.photo, "medium")) + '" alt="' + esc(name(o)) + '" decoding="async"><span class="sji-badge in">iNaturalist</span></figure>' : '<div class="lt-fig lt-nofig">' + X.phPlaceholder(o) + '<span class="sji-badge in">iNaturalist</span></div>') +
      '<h3 class="sji-name lt-name">' + nameHtml(o) + "</h3>" + X.sciLine(o).replace(/<i /, '<i translate="no" ').replace(/<i>/g, '<i translate="no">') +
      '<div class="sji-chips">' + X.gradeChip(o) + "</div>" +
      (o.spl ? "" : '<p class="lt-note">Identified only to ' + esc(o.rank || "group") + " level - the species isn't confirmed.</p>") +
      '<ul class="sji-meta"><li>' + I.user + "<span>Observed by " + esc(o.userName || o.user || "an iNaturalist user") + (o.userName && o.user ? " (@" + esc(o.user) + ")" : "") + "</span></li>" +
      "<li>" + I.cal + "<span>Observed " + esc(X.dateText(o.date)) + (o.created ? " · uploaded " + esc(ago(o.created)) : "") + "</span></li>" +
      "<li>" + I.pin + "<span>" + X.placeLine(o) + "</span></li></ul>" + X.credit(o) +
      '<div class="lt-acts">' + (url ? '<a class="lt-btn lt-pri" href="' + esc(url) + '" data-lt="info" data-sp="' + esc(o.slid) + '">' + I.info + "See More Info</a>" : "") +
      (o.spl && W.SL_3D_FOR && W.SL_3D_OPEN ? '<button type="button" class="lt-btn lt-3d" data-lt="3d" data-id="' + o.id + '" hidden>' + I.cube + "Explore in 3D</button>" : "") +
      (o.lat != null ? '<button type="button" class="lt-btn" data-lt="zoom" data-id="' + o.id + '">' + IC.zoom + "Zoom the map here</button>" : "") +
      '<a class="lt-btn" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + I.ext + "Original observation</a></div>" +
      (url ? "" : '<p class="lt-note">' + (o.spl ? "This species isn't in SnakeList's checklist under this name, so there's no SnakeList page for it." : "") + "</p>") +
      "</article>");
    if (sheet && sheet.refresh) sheet.refresh();
    // "Explore in 3D" only where SnakeList has a model for this species (SL_3D_FOR answers the model id or null)
    var b3 = detv.querySelector(".lt-3d");
    if (b3) try { W.SL_3D_FOR(o.sci).then(function (mid) { if (mid && b3.isConnected) { b3.setAttribute("data-m", mid); b3.hidden = false; } }, function () {}); } catch (e) {}
  }
  function openObs(id, fromMap) {
    var o = W.SL_SJI.obs(id); if (!o) return;
    S.sel = id; S.view = "detail"; paint(); pins();
    body.scrollTop = 0;
    if (sheet && sheet.state && sheet.state() === "collapsed") sheet.set("half");
    if (!fromMap && o.lat != null) showOnMap(o, false);
    focusHead(P.querySelector(".lt-detv .lt-name"));
  }
  // (lang-fix-p23b: a heading is focused so a screen reader starts there; after a tap or a click it shows no focus box - the big green
  // rectangle round the title on phones - and after a key press it shows the usual ring: data-kb, sightings/latest.css)
  var kb = null; // (null: no key or pointer seen yet)
  D.addEventListener("keydown", function (e) { if (!e.ctrlKey && !e.metaKey && !e.altKey) kb = true; }, true);
  D.addEventListener("pointerdown", function () { kb = false; }, true);
  function focusHead(h) {
    if (!h) return;
    // (this file loads on the first open, after that key press or tap: then the button that opened it tells - it shows the
    // browser's keyboard focus ring only when it was reached with the keyboard)
    var a = D.activeElement, fv = false;
    if (kb === null) try { fv = !!(a && a !== D.body && a.matches(":focus-visible")); } catch (e) {}
    h.setAttribute("tabindex", "-1"); if (kb || fv) h.setAttribute("data-kb", ""); else h.removeAttribute("data-kb");
    try { h.focus({ preventScroll: true }); } catch (e) {}
  }
  function back() { S.view = "list"; paint(); var r = P.querySelector('.lt-row[data-id="' + S.sel + '"]'); if (r) { try { r.focus({ preventScroll: true }); r.scrollIntoView({ block: "nearest" }); } catch (e) {} } }
  function showOnMap(o, zoom) {
    var v = W.SL_MAP_VIEW ? W.SL_MAP_VIEW() : null, d = zoom ? 0.35 : 3;
    var inside = v && o.lat <= v.n && o.lat >= v.s && o.lng >= v.w && o.lng <= v.e && (v.e - v.w) < 90;
    if ((zoom || !inside) && W.SL_FLY_BOX) W.SL_FLY_BOX(Math.max(-180, o.lng - d * 1.4), Math.min(180, o.lng + d * 1.4), Math.max(-80, o.lat - d), Math.min(84, o.lat + d));
  }

  // ------------------------------------------------------------------ events
  var acT = 0, AC = [];
  function onInput(e) {
    var inp = e.target; if (inp.id !== "lt-place") return;
    var box = inp.parentNode, ul = box.querySelector(".sji-ac-list"), q = inp.value.trim();
    clearTimeout(acT);
    if (q.length < 2) { ul.hidden = true; ul.innerHTML = ""; return; }
    acT = setTimeout(function () {
      X.api(X.V1 + "places/autocomplete?q=" + encodeURIComponent(q) + "&per_page=8", "lt-ac").then(function (d) {
        AC = d.results || [];
        ul.innerHTML = AC.length ? AC.map(function (r, i) { return '<li role="option"><button type="button" data-lt="pick" data-i="' + i + '"><b>' + esc(r.display_name || r.name) + "</b><small>" + esc(X.placeType(r)) + "</small></button></li>"; }).join("") : '<li class="sji-ac-none">Nothing found</li>';
        ul.hidden = false;
      }, function (er) { if (er && er.aborted) return; ul.innerHTML = '<li class="sji-ac-none">' + esc(X.errText(er)) + "</li>"; ul.hidden = false; });
    }, 450);
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute("data-lt");
    if (k === "by") { S.by = t.value; save(); load(false); }
    else if (k === "from" || k === "to") { S[k] = t.value; save(); load(false); }
    else if (k === "photos") { S.photos = !!t.checked; save(); load(false); }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-lt]"); if (!b || !P.contains(b)) return;
    var k = b.getAttribute("data-lt"), v = b.getAttribute("data-v"), id = +b.getAttribute("data-id") || 0;
    if (k === "close") close();
    else if (k === "where") { if (v === "near") locate(); else { S.mode = "world"; S.view = "list"; save(); load(false); } }
    else if (k === "time") { S.time = v; save(); if (v === "custom" && !S.from && !S.to) { S.from = ymd(new Date(Date.now() - 14 * 864e5)); S.to = ymd(new Date()); } load(false); }
    else if (k === "pick") {
      var r = AC[+b.getAttribute("data-i")]; if (!r) return;
      var bb = null;
      try { var cs = r.bounding_box_geojson && r.bounding_box_geojson.coordinates[0]; if (cs) { var xs = cs.map(function (p) { return p[0]; }), ys = cs.map(function (p) { return p[1]; }); bb = [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)]; } } catch (er) {}
      S.place = { id: r.id, name: r.display_name || r.name, bb: bb }; S.mode = "place"; S.view = "list"; save(); load(false);
    }
    else if (k === "clear-place") { S.place = null; S.mode = "world"; save(); load(false); }
    else if (k === "retry") { S.key = ""; load(false); }
    else if (k === "more") load(true);
    else if (k === "all") { S.only = null; paint(); }
    else if (k === "open") openObs(id, false);
    else if (k === "back") back();
    else if (k === "zoom") { var o = W.SL_SJI.obs(id); if (o) { showOnMap(o, true); if (sheet && sheet.state && sheet.state() !== "collapsed") sheet.set("collapsed"); } }
    else if (k === "3d") { var mid = b.getAttribute("data-m"); if (mid && W.SL_3D_OPEN) W.SL_3D_OPEN(mid, b); }
    // (See More Info is a real link to the species page: it works with a middle-click, and the Back button comes back here)
  }

  // ------------------------------------------------------------------ the markers on the main map
  var pinsEl = null, pinKey = "", CL = [];
  function proj() {
    if (!W.SL_MAP_LL) return null;
    var a = W.SL_MAP_LL(0, 0), b = W.SL_MAP_LL(1000, 1000); if (!a || !b || b[0] === a[0] || b[1] === a[1]) return null;
    var bw = 360 * 1000 / (b[0] - a[0]), bh = 180 * 1000 / (a[1] - b[1]);
    return { x0: -(a[0] + 180) / 360 * bw, y0: -(90 - a[1]) / 180 * bh, w: bw, h: bh };
  }
  function pins() {
    var stage = D.getElementById("globe-stage"), cv = D.getElementById("globe");
    if (!stage || !cv) return;
    if (!pinsEl) {
      pinsEl = D.createElement("div"); pinsEl.className = "lt-pins"; pinsEl.setAttribute("role", "group"); pinsEl.setAttribute("aria-label", "Latest snake sightings on the map");
      pinsEl.innerHTML = '<div class="lt-pins-in"></div>';
      pinsEl.addEventListener("click", function (e) {
        var b = e.target.closest("[data-lk]"); if (!b) return;
        var c = CL[+b.getAttribute("data-lk")]; if (!c) return;
        if (c.l.length === 1) { openObs(c.l[0].id, true); return; }
        var la = c.l.map(function (o) { return o.lat; }), ln = c.l.map(function (o) { return o.lng; });
        var w = Math.min.apply(null, ln), ee = Math.max.apply(null, ln), s = Math.min.apply(null, la), n = Math.max.apply(null, la);
        if (ee - w < 0.08 && n - s < 0.08 || !W.SL_FLY_BOX) { S.only = {}; c.l.forEach(function (o) { S.only[o.id] = 1; }); S.view = "list"; paint(); if (sheet && sheet.state && sheet.state() === "collapsed") sheet.set("half"); }
        else { var p = Math.max(0.15, (ee - w) * 0.2, (n - s) * 0.2); W.SL_FLY_BOX(w - p, ee + p, s - p, n + p); }
      });
      ["pointerdown", "pointerup", "dblclick", "wheel"].forEach(function (t) { pinsEl.addEventListener(t, function (e) { if (e.target.closest("[data-lk]")) e.stopPropagation(); }, { passive: true }); });
    }
    if (pinsEl.parentNode !== stage) stage.appendChild(pinsEl);
    var pr = proj(), three = W.SL_MAP3D && W.SL_MAP3D.on && W.SL_MAP3D.on();
    if (!S.on || !pr || three || stage.classList.contains("sj-lent")) { if (!pinsEl.hidden) pinsEl.hidden = true; pinKey = ""; return; }
    if (pinsEl.hidden) pinsEl.hidden = false;
    var box = cv.offsetLeft + "|" + cv.offsetTop + "|" + cv.clientWidth + "|" + cv.clientHeight;
    if (box !== pinsEl._box) { pinsEl._box = box; pinsEl.style.cssText = "left:" + cv.offsetLeft + "px;top:" + cv.offsetTop + "px;width:" + cv.clientWidth + "px;height:" + cv.clientHeight + "px"; }
    var inner = pinsEl.firstChild, L = S.list.filter(function (o) { return o.lat != null; });
    var key = Math.round(pr.w) + "|" + L.length + "|" + S.sel + "|" + (L[0] ? L[0].id : 0);
    if (key !== pinKey) {
      pinKey = key;
      var cell = 34, g = {}, order = [], mpp = pr.h / 180 / 111320; // px per metre (north-south)
      L.forEach(function (o) {
        var Xp = (o.lng + 180) / 360 * pr.w, Yp = (90 - o.lat) / 180 * pr.h, k = Math.floor(Xp / cell) + ":" + Math.floor(Yp / cell);
        if (!g[k]) { g[k] = { x: 0, y: 0, l: [] }; order.push(k); }
        g[k].x += Xp; g[k].y += Yp; g[k].l.push(o);
      });
      CL = order.map(function (k) { var c = g[k]; c.x /= c.l.length; c.y /= c.l.length; return c; });
      inner.innerHTML = CL.map(function (c, i) {
        var pos = "left:" + c.x.toFixed(1) + "px;top:" + c.y.toFixed(1) + "px";
        if (c.l.length === 1) {
          var o = c.l[0], cls = (o.grade === "research" ? "rg" : o.grade === "needs_id" ? "ni" : "ca") + (o.approx ? " ap" : "") + (S.sel === o.id ? " on" : "");
          // obscured: a dashed ring the size of the public uncertainty, never a precise dot
          var r = o.approx ? Math.max(13, Math.min(90, (o.acc || 20000) * mpp)) : 0;
          return '<button type="button" class="lt-mk ' + cls + '" data-lk="' + i + '" style="' + pos + (r ? ";--r:" + r.toFixed(1) + "px" : "") + '" aria-label="' + esc(name(o) + ", " + X.dateText(o.date) + (o.approx ? ", approximate position" : "")) + '"></button>';
        }
        var sel = c.l.some(function (o) { return o.id === S.sel; });
        return '<button type="button" class="lt-cl' + (sel ? " on" : "") + '" data-lk="' + i + '" style="' + pos + '" aria-label="' + c.l.length + ' latest sightings here - show them"><span>' + c.l.length + "</span></button>";
      }).join("");
    }
    inner.style.transform = "translate(" + pr.x0.toFixed(1) + "px," + pr.y0.toFixed(1) + "px)";
  }
  (function () { var prev = W.SL_MAP_DREW; W.SL_MAP_DREW = function () { if (prev) try { prev(); } catch (e) {} if (S.on) pins(); }; })();

  // ------------------------------------------------------------------ open / close
  var btn = null, focusBack = null;
  function open(opts) {
    if (!P && !build()) return;
    btn = D.getElementById("lt-toggle");
    focusBack = D.activeElement;
    S.on = true; P.hidden = false; if (btn) btn.setAttribute("aria-expanded", "true");
    sheet = W.SL_MAP_SHEET ? W.SL_MAP_SHEET.attach(P, { close: close, peek: 118, start: "half" }) : null;
    if (opts && opts.near) S.mode = "near";
    paint();
    if (S.mode === "near" && !S.near) locate(); else load(false);
    pins();
    focusHead(P.querySelector(".lt-h"));
  }
  function close() {
    if (!P || P.hidden) return;
    S.on = false; P.hidden = true; S.sel = 0; S.view = "list"; if (btn) btn.setAttribute("aria-expanded", "false");
    if (sheet && sheet.detach) sheet.detach(); sheet = null;
    pins();
    if (focusBack && focusBack.isConnected && focusBack !== D.body) try { focusBack.focus({ preventScroll: true }); } catch (e) {}
  }
  W.SL_LATEST = {
    open: open, close: close, toggle: function () { if (S.on) close(); else open(); }, isOpen: function () { return S.on; },
    // for tests: what is shown (ids from iNaturalist), the request it was answered from, and the markers
    state: function () { return { on: S.on, mode: S.mode, by: S.by, time: S.time, state: S.state, key: S.key, total: S.total, view: S.view, sel: S.sel, near: S.near,
      ids: S.list.map(function (o) { return o.id; }), list: S.list.map(function (o) { return { id: o.id, sci: o.sci, spl: o.spl, rank: o.rank, slid: o.slid, approx: o.approx, lat: o.lat, lng: o.lng, acc: o.acc, grade: o.grade, date: o.date, created: o.created, photo: !!o.photo }; }) }; },
    query: query, openObs: openObs, pins: pins
  };
})();
