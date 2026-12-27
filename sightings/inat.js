/* SnakeList Sightings - real public snake observations from iNaturalist (22 Dec 2026, docs/quality/sightings-p22.md).
 *
 * p25b (25 Dec 2026, Eduardo: "Keep just two main tabs: Explore ... and My Sightings. Within Explore, provide an easy
 * Feed/Map switch ... Do not create a complicated maze of tabs."): the three views below are now Sightings > Explore, one
 * header with a Feed / Map switch. Feed ("feed") = the old Community Sightings list and the old Wild Feed together: one
 * vertical feed of observation cards (photos cropped to the same 4:3 frame), a Show row (Newest - the old Community list,
 * Discover / Featured / For you - the old Wild Feed modes) and the source switch (iNaturalist / SnakeList members). Map
 * ("explore") = the old Explore Map, with a list of the observations in view beside it (below it on phones) and a bottom
 * sheet inside the map that never goes under the bottom bar. Old links (?sj=community / feed / explore) still open them.
 *
 * Loaded by sightings/sj.js only when Explore is opened (nothing here runs on the first page load). Before p25b, three views:
 *   community  the newest public iNaturalist snake observations as cards (photo, names, observer, date, place, ID status,
 *              source badge, See More Info / View on Map / View Original), filters (place, species or group, family,
 *              quality) and Load more. A switch shows the SnakeList members' part (sightings/community.js), which says
 *              "opens soon" honestly until its backend is deployed.
 *   explore    the same observations on SnakeList's own map (the Map tab's map, lent through SL_SJ.mapShow): the area in
 *              view is asked for (bounding box) when the map stops moving, grouped into clusters, with compact popups.
 *   feed       Wild Feed: one licensed photo at a time, scrolled vertically. Photos only - no videos (Eduardo's rule:
 *              no new video without his approval; VIDEO_ON stays false).
 *
 * Data: the official iNaturalist API (https://api.inaturalist.org). Observations: /v2/observations with `fields` (the same
 * search parameters as v1, but only the fields used here: ~1 KB per observation instead of ~60 KB). Search boxes:
 * /v1/places/autocomplete and /v1/taxa/autocomplete?taxon_id=85553 (Serpentes, so only snakes).
 * Politeness: at most one request a second (a queue), map moves debounced (700 ms), a newer request on the same channel
 * cancels the older one, answers cached in memory and in sessionStorage for 15 minutes.
 * Licences (SnakeList rule, docs/quality/licence.md): a photo is shown only when ITS licence is CC0 or CC BY, with its credit
 * and a link to the observation; other photos are never shown ("Photo not shown here - see it on iNaturalist").
 * Privacy: only the coordinates the public API gives. Obscured / private positions are drawn as "approximate" rings,
 * never as a precise pin, and never "un-obscured". Nothing here reads or sends the user's own sightings.
 * Separation: nothing here adds anything to Seen, the journal or the community; "Mark seen" only opens the species
 * card's own Seen button when the user taps it.
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_SJI) return;
  // (p23 map: read sj.js's helpers when they are used, not once at load - the main map's Latest Sightings can load this file
  // before sj.js, and the Sightings views must still get the helpers once sj.js is there)
  var K = {};
  ["IC", "cv", "esc", "openSpecies", "sp", "species", "toast"].forEach(function (n) { Object.defineProperty(K, n, { get: function () { var k = W.SL_SJ && W.SL_SJ._k; return k ? k[n] : undefined; } }); });
  var esc = K.esc || function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var IC = K.IC || {};
  var V2 = "https://api.inaturalist.org/v2/", V1 = "https://api.inaturalist.org/v1/", SNAKES = 85553;
  var VIDEO_ON = false; // Wild Feed videos: OFF until Eduardo approves a video (see the quality doc for candidates)
  var FIELDS = "id,uri,quality_grade,observed_on,place_guess,obscured,geoprivacy,taxon_geoprivacy,geojson,public_positional_accuracy,license_code," +
    "taxon.id,taxon.name,taxon.rank,taxon.preferred_common_name,user.login,user.name,photos.id,photos.url,photos.license_code,photos.attribution";
  // p24: the lists also ask for the upload time, so a card can say "observed" (the day the snake was seen) apart from "uploaded"
  var FIELDS_L = FIELDS + ",created_at";
  var PER_LIST = 24, PER_MAP = 100, PER_FEED = 12, TTL = 15 * 60e3, GAP = 1000;
  // the biggest snake families on iNaturalist (taxon ids from /v1/taxa?parent_id=85553&rank=family, 22 Dec 2026)
  var FAMS = [[26504, "Colubridae", "Colubrids"], [30667, "Viperidae", "Vipers"], [30403, "Elapidae", "Elapids"], [32080, "Boidae", "Boas"],
    [67532, "Pythonidae", "Pythons"], [121043, "Psammophiidae", "Sand snakes"], [85853, "Lamprophiidae", "Lamprophiids"], [85970, "Pareidae", "Slug snakes"],
    [85829, "Homalopsidae", "Mud snakes"], [1148890, "Pseudoxyrhophiidae", "Madagascar snakes"], [32347, "Uropeltidae", "Shield-tailed snakes"], [32291, "Tropidophiidae", "Dwarf boas"]];
  var GRADE = { research: "Research Grade", needs_id: "Needs ID", casual: "Casual" };
  var SPECIES_RANKS = { species: 1, subspecies: 1, variety: 1, form: 1, hybrid: 1 };

  var ic = function (d, w) { return '<svg viewBox="0 0 24 24" width="' + (w || 15) + '" height="' + (w || 15) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var I = {
    user: ic('<circle cx="12" cy="8" r="3.6"></circle><path d="M4.5 20c.9-4 3.8-6 7.5-6s6.6 2 7.5 6"></path>', 14),
    cal: ic('<rect x="3.5" y="5" width="17" height="15" rx="2"></rect><path d="M3.5 10h17M8 3v4M16 3v4"></path>', 14),
    pin: ic('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"></path><circle cx="12" cy="9.5" r="2.4"></circle>', 14),
    map: ic('<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"></path><path d="M9 4v13.5M15 6.5V20"></path>'),
    info: ic('<circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5h.01"></path>'),
    ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path>', 14),
    search: ic('<circle cx="11" cy="11" r="6.5"></circle><path d="m20 20-4.2-4.2"></path>'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"></path>', 14),
    heart: ic('<path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"></path>', 16),
    eye: ic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"></path><circle cx="12" cy="12" r="3"></circle>', 16),
    cube: ic('<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"></path><path d="M4 7.5 12 12l8-4.5M12 12v9"></path>', 16),
    retry: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7"></path><path d="M20 4v7h-7"></path>', 14),
    photo: ic('<rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="9" cy="10" r="1.8"></circle><path d="m21 16-5-5-8 8"></path>', 28),
    photoS: ic('<rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="9" cy="10" r="1.8"></circle><path d="m21 16-5-5-8 8"></path>', 20),
    feed: ic('<rect x="4" y="3.5" width="16" height="7" rx="1.6"></rect><rect x="4" y="13.5" width="16" height="7" rx="1.6"></rect>'),
    leaf: ic('<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"></path><path d="M5 19 13 11"></path>', 14)
  };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { try { sweep(); sessionStorage.setItem(k, v); } catch (e2) {} } }
  function sweep() { try { for (var i = sessionStorage.length - 1; i >= 0; i--) { var k = sessionStorage.key(i); if (k && k.indexOf("sl-sji:") === 0) sessionStorage.removeItem(k); } } catch (e) {} }
  function num(n) { try { return Number(n).toLocaleString(); } catch (e) { return String(n); } }
  function offlineBuild() { return !!(W.claude && W.claude.use) || /^file:/.test(location.protocol); }

  // ------------------------------------------------------------------ the request queue (<= 1 request a second)
  var MEM = {}, lastAt = 0, chain = Promise.resolve(), CH = {};
  function api(url, channel) {
    var hit = MEM[url];
    if (hit && hit.t > Date.now() - TTL) return Promise.resolve(hit.d);
    try { var s = JSON.parse(ssGet("sl-sji:" + url) || "null"); if (s && s.t > Date.now() - TTL) { MEM[url] = s; return Promise.resolve(s.d); } } catch (e) {}
    var my = { dead: false, ctl: W.AbortController ? new AbortController() : null };
    if (channel) { var old = CH[channel]; if (old) { old.dead = true; if (old.ctl) try { old.ctl.abort(); } catch (e) {} } CH[channel] = my; }
    var p = chain.then(function () {
      if (my.dead) { var ab = new Error("aborted"); ab.aborted = true; throw ab; }
      var wait = Math.max(0, lastAt + GAP - Date.now());
      return new Promise(function (r) { setTimeout(r, wait); });
    }).then(function () {
      if (my.dead) { var ab = new Error("aborted"); ab.aborted = true; throw ab; }
      lastAt = Date.now();
      var timedOut = false, tm = setTimeout(function () { timedOut = true; if (my.ctl) my.ctl.abort(); }, 20000);
      return fetch(url, my.ctl ? { signal: my.ctl.signal, headers: { Accept: "application/json" } } : { headers: { Accept: "application/json" } }).then(function (r) {
        clearTimeout(tm);
        if (!r.ok) { var e = new Error(r.status === 429 ? "busy" : "HTTP " + r.status); e.status = r.status; throw e; }
        return r.json();
      }, function (e) { clearTimeout(tm); var er = new Error(timedOut ? "timeout" : my.dead ? "aborted" : "network"); er.aborted = my.dead && !timedOut; er.timeout = timedOut; throw er; });
    }).then(function (d) {
      var rec = { t: Date.now(), d: d }; MEM[url] = rec;
      ssSet("sl-sji:" + url, JSON.stringify(rec));
      return d;
    });
    chain = p.then(function () {}, function () {});
    return p;
  }
  function errText(e) {
    if (offlineBuild()) return "This copy of SnakeList can't reach iNaturalist (outside websites are blocked here). Open snakelist.com to see live observations.";
    if (e && e.status === 429 || e && e.message === "busy") return "iNaturalist is busy right now (too many requests). Wait a moment, then try again.";
    if (e && e.timeout) return "iNaturalist took too long to answer. Check your connection and try again.";
    if (e && e.status >= 500) return "iNaturalist is temporarily unavailable (it answered with error " + e.status + "). No observations are shown rather than old or made-up ones. Try again in a moment.";
    if (e && e.status) return "iNaturalist answered with an error (" + e.status + "). Try again in a moment.";
    if (W.navigator && navigator.onLine === false) return "You're offline, so iNaturalist observations can't load. Your own sightings still work.";
    return "iNaturalist is temporarily unavailable: observations couldn't load (no connection, or iNaturalist can't be reached). Try again.";
  }

  // ------------------------------------------------------------------ SnakeList species for a scientific name
  var BYSCI = null;
  function slSpecies(sci) {
    if (!sci) return null;
    if (!BYSCI && K.species) { BYSCI = {}; try { K.species().forEach(function (s) { if (s.sci) BYSCI[s.sci.toLowerCase()] = s; }); } catch (e) {} }
    var two = String(sci).split(/\s+/).slice(0, 2).join(" ").toLowerCase();
    var s = BYSCI ? BYSCI[two] : null;
    if (!s && W.SL_ALIAS) try { var a = W.SL_ALIAS[two] || W.SL_ALIAS[two.replace(/ /g, "-")]; if (a && K.sp) s = K.sp(a); } catch (e) {}
    return s || null;
  }

  // ------------------------------------------------------------------ one observation, as SnakeList shows it
  function licOk(c) { c = String(c || "").toLowerCase(); return c === "cc0" || c === "cc-by"; }
  function licLabel(c) { c = String(c || "").toLowerCase(); return c === "cc0" ? "CC0" : c === "cc-by" ? "CC BY 4.0" : c ? c.toUpperCase().replace(/^CC-/, "CC ") : "all rights reserved"; }
  function deed(c) { c = String(c || "").toLowerCase(); return c === "cc0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : c === "cc-by" ? "https://creativecommons.org/licenses/by/4.0/" : ""; }
  function norm(o) {
    if (!o || !o.id) return null;
    var t = o.taxon || {}, rank = t.rank || "", spl = !!SPECIES_RANKS[rank];
    var ph = (o.photos || []).filter(function (p) { return p && p.url && licOk(p.license_code); })[0] || null;
    var c = o.geojson && o.geojson.coordinates;
    var approx = !!(o.obscured || (o.geoprivacy && o.geoprivacy !== "open") || (o.taxon_geoprivacy && o.taxon_geoprivacy !== "open"));
    var parts = String(o.place_guess || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    var by = o.user ? (o.user.login || "") : "", byName = o.user ? (o.user.name || "") : "";
    var sl = spl ? slSpecies(t.name) : null;
    return {
      id: o.id, url: "https://www.inaturalist.org/observations/" + o.id,
      sci: t.name || "", common: t.preferred_common_name || "", rank: rank, spl: spl, taxonId: t.id || 0,
      grade: o.quality_grade || "", date: o.observed_on || "", uploaded: localIso(o.created_at),
      // the observation's own licence decides how much of the place text is shown (as in the Sightings map since v6.98)
      // (p25b: an obscured / private position gets only the last two parts too - region and country, never the spot)
      place: licOk(o.license_code) && !approx ? parts.join(", ") : parts.slice(-2).join(", "),
      lat: c ? +c[1] : null, lng: c ? +c[0] : null, approx: approx, acc: o.public_positional_accuracy || 0,
      user: by, userName: byName,
      photo: ph ? ph.url : "", photoLic: ph ? ph.license_code : "", photoBy: ph ? creditName(ph.attribution, byName || by) : "",
      hadPhoto: (o.photos || []).length > 0,
      sl: sl ? sl.id : ""
    };
  }
  function localIso(t) { if (!t) return ""; try { var d = new Date(t); if (isNaN(d)) return ""; return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); } catch (e) { return ""; } }
  function isoDaysAgo(n) { return localIso(Date.now() - n * 864e5); }
  // p24: "Observed <day>" - and the upload day too when it is another day (the brief: observation date is not upload date)
  function dateLine(o) {
    return "Observed " + esc(dateText(o.date)) + (o.uploaded && o.date && o.uploaded !== o.date ? ' <small class="sji-up">· uploaded ' + esc(dateText(o.uploaded)) + "</small>" : "");
  }
  function creditName(att, fb) {
    var m = /^\(c\)\s*(.+?),\s*(some|no) rights reserved/i.exec(att || "");
    if (m) return m[1];
    if (/no rights reserved/i.test(att || "")) return fb || "the observer";
    return fb || "the observer";
  }
  function size(url, s) { return String(url || "").replace(/\/(square|small|medium|large|original)\.(jpe?g|png|gif)/i, "/" + s + ".$2"); }
  function title(o) {
    if (o.spl) return o.common || o.sci || "Snake";
    // only a genus / family / ... : never shown as a confirmed species
    var rk = o.rank ? o.rank.charAt(0).toUpperCase() + o.rank.slice(1) : "Group";
    return o.common ? o.common : rk + " " + o.sci;
  }
  function sciLine(o) {
    if (!o.sci) return "";
    if (o.spl) return '<i class="sji-sci">' + esc(o.sci) + "</i>";
    return '<span class="sji-sci sji-rank">' + esc((o.rank ? o.rank.charAt(0).toUpperCase() + o.rank.slice(1) + " " : "") ) + "<i>" + esc(o.sci) + "</i></span>";
  }
  function dateText(iso) {
    if (!iso) return "Date not given";
    var p = String(iso).split("-").map(Number);
    try { return new Date(p[0], (p[1] || 1) - 1, p[2] || 1).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return iso; }
  }
  function gradeChip(o) {
    var g = o.grade, cls = g === "research" ? "rg" : g === "needs_id" ? "ni" : "ca";
    return '<span class="sji-grade ' + cls + '">' + esc(GRADE[g] || "No grade") + "</span>" + (o.spl ? "" : '<span class="sji-grade gx">' + esc((o.rank || "group").replace(/^./, function (c) { return c.toUpperCase(); })) + "-level ID</span>");
  }
  function credit(o) {
    if (!o.photo) return "";
    var d = deed(o.photoLic);
    return '<p class="sji-credit">Photo: ' + esc(o.photoBy) + " · " + (d ? '<a href="' + d + '" target="_blank" rel="noopener">' + esc(licLabel(o.photoLic)) + "</a>" : esc(licLabel(o.photoLic))) +
      ' · <a href="' + esc(o.url) + '" target="_blank" rel="noopener">iNaturalist</a></p>';
  }
  function placeLine(o) {
    return esc(o.place || "Place not given") + (o.approx ? ' <span class="sji-approx">approximate (obscured by iNaturalist)</span>' : "");
  }
  function phPlaceholder(o) {
    return '<span class="sji-noph">' + I.photo + "<span>" + (o.hadPhoto ? "Photo not shown here - its licence doesn't allow it. See it on iNaturalist." : "No photo with this observation") + "</span></span>";
  }
  var OBS = {}; // every observation seen in this visit, by id (the popups and "View on Map" use them)
  function keep(list) { list.forEach(function (o) { OBS[o.id] = o; }); return list; }

  // ------------------------------------------------------------------ the filters (shared by the three views)
  // (p27: Explore opens on Research Grade - observations the iNaturalist community has agreed on; Any ID / Needs ID stay one tap away)
  var F = { place: null, taxon: null, grade: "research", fam: 0, all: false, d1: "", d2: "" };
  try { var f0 = JSON.parse(ssGet("sl-sji-f") || "null"); if (f0 && typeof f0 === "object") F = Object.assign(F, f0); } catch (e) {}
  function saveF() { ssSet("sl-sji-f", JSON.stringify(F)); }
  function taxonParam() { return F.taxon ? F.taxon.id : F.fam || SNAKES; }
  function baseQuery() {
    var q = "taxon_id=" + taxonParam() + "&verifiable=true&captive=false"; // (p27: never captive / cultivated)
    if (F.grade === "research" || F.grade === "needs_id") q += "&quality_grade=" + F.grade;
    if (F.place) q += "&place_id=" + F.place.id;
    // p24: observed between two days (iNaturalist's d1 / d2 = the observation date, not the upload date)
    if (/^\d{4}-\d\d-\d\d$/.test(F.d1 || "")) q += "&d1=" + F.d1;
    if (/^\d{4}-\d\d-\d\d$/.test(F.d2 || "")) q += "&d2=" + F.d2;
    return q;
  }
  function filterBar(view) {
    var famOpt = '<option value="">All snake families</option>' + FAMS.map(function (f) { return '<option value="' + f[0] + '"' + (+F.fam === f[0] ? " selected" : "") + ">" + esc(f[2] + " (" + f[1] + ")") + "</option>"; }).join("");
    var g = function (v, l) { return '<button type="button" data-ix="grade" data-v="' + v + '" aria-pressed="' + (F.grade === v) + '">' + l + "</button>"; };
    // phones: the filters fold under one "Filters" row (open by itself on wider screens), so the observations come first
    var n = (F.place ? 1 : 0) + (F.d1 || F.d2 ? 1 : 0) + (F.taxon || F.fam ? 1 : 0) + (listMode() && F.grade !== "research" ? 1 : 0) + (listMode() && F.all ? 1 : 0);
    var open = !foldF() || fdOpen;
    return '<details class="sji-fd"' + (open ? " open" : "") + '><summary class="sji-fsum">' + I.search + "<span>Filters" + (n ? ' <b class="sji-fn">' + n + "</b>" : "") + "</span>" +
      (n ? '<small>' + esc(filterWords().trim()) + "</small>" : "<small>Place, snake, family, date, ID</small>") + "</summary>" +
      '<div class="sji-filters" role="search" aria-label="Filter the observations">' +
      acBox("place", "Country, state or region", F.place ? F.place.name : "") +
      acBox("taxon", "Species, genus or family", F.taxon ? (F.taxon.common ? F.taxon.common + " (" + F.taxon.name + ")" : F.taxon.name) : "") +
      '<label class="sji-sel"><span class="sr-only">Family</span><select data-ix="fam" aria-label="Family"' + (F.taxon ? " disabled" : "") + ">" + famOpt + "</select></label>" +
      '<div class="sji-dates" role="group" aria-label="Observation date"><label><span>Observed from</span><input type="date" data-ix="d1" value="' + esc(F.d1 || "") + '" max="' + isoDaysAgo(0) + '"></label>' +
      '<label><span>to</span><input type="date" data-ix="d2" value="' + esc(F.d2 || "") + '" max="' + isoDaysAgo(0) + '"></label>' +
      (F.d1 || F.d2 ? '<button type="button" class="sji-ac-x" data-ix="clear-dates" aria-label="Clear the dates">' + I.x + "</button>" : "") + "</div>" +
      (view === "feed" && !listMode() ? "" : '<div class="sji-seg" role="group" aria-label="Identification">' + g("any", "Any ID") + g("research", "Research Grade") + g("needs_id", "Needs ID") + "</div>") +
      (listMode() ? '<label class="sji-check"><input type="checkbox" data-ix="all"' + (F.all ? " checked" : "") + '><span>Include observations whose photo can\'t be shown</span></label>' : "") +
      "</div></details>";
  }
  function acBox(kind, ph, val) {
    return '<div class="sji-ac" data-ac="' + kind + '">' + I.search + '<input type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" value="' + esc(val) + '" data-acin="' + kind + '"' + (val ? ' class="on"' : "") + ">" +
      (val ? '<button type="button" class="sji-ac-x" data-ix="clear-' + kind + '" aria-label="Clear ' + (kind === "place" ? "the place" : "the snake") + '">' + I.x + "</button>" : "") +
      '<ul class="sji-ac-list" role="listbox" hidden></ul></div>';
  }
  var acT = 0, fdOpen = false;
  D.addEventListener("toggle", function (e) { if (e.target && e.target.classList && e.target.classList.contains("sji-fd") && foldF()) fdOpen = e.target.open; }, true);
  function foldF() { return W.innerWidth <= 700 || W.innerHeight <= 500; } // (p27: + phones held sideways - same as inat.css)
  function acInput(inp) {
    var kind = inp.getAttribute("data-acin"), box = inp.parentNode, ul = box.querySelector(".sji-ac-list"), q = inp.value.trim();
    clearTimeout(acT);
    if (q.length < 2) { ul.hidden = true; ul.innerHTML = ""; return; }
    acT = setTimeout(function () {
      var url = kind === "place" ? V1 + "places/autocomplete?q=" + encodeURIComponent(q) + "&per_page=8"
        : V1 + "taxa/autocomplete?q=" + encodeURIComponent(q) + "&taxon_id=" + SNAKES + "&per_page=8";
      api(url, "ac-" + kind).then(function (d) {
        var R = (d.results || []).filter(function (r) { return kind === "place" || (r.ancestor_ids || []).indexOf(SNAKES) >= 0 || r.id === SNAKES; });
        AC[kind] = R;
        ul.innerHTML = R.length ? R.map(function (r, i) {
          var main = kind === "place" ? r.display_name || r.name : (r.preferred_common_name ? r.preferred_common_name : r.name);
          var subl = kind === "place" ? placeType(r) : (r.rank ? r.rank.charAt(0).toUpperCase() + r.rank.slice(1) + " " : "") + r.name;
          return '<li role="option"><button type="button" data-ix="pick-' + kind + '" data-i="' + i + '"><b>' + esc(main) + "</b><small>" + (kind === "place" ? esc(subl) : "<i>" + esc(subl) + "</i>") + "</small></button></li>";
        }).join("") : '<li class="sji-ac-none">Nothing found</li>';
        ul.hidden = false;
      }, function (e) { if (e && e.aborted) return; ul.innerHTML = '<li class="sji-ac-none">' + esc(errText(e)) + "</li>"; ul.hidden = false; });
    }, 450);
  }
  var AC = { place: [], taxon: [] };
  function placeType(r) {
    var a = r.admin_level, t = a === 0 ? "Country" : a === 10 ? "State / province" : a === 20 ? "County / district" : a === -10 ? "Continent" : "Place";
    return t + (r.observations_count ? "" : "");
  }
  function pick(kind, i) {
    var r = AC[kind] && AC[kind][i]; if (!r) return;
    if (kind === "place") {
      var bb = null;
      try { var cs = r.bounding_box_geojson && r.bounding_box_geojson.coordinates[0]; if (cs) { var xs = cs.map(function (p) { return p[0]; }), ys = cs.map(function (p) { return p[1]; }); bb = [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)]; } } catch (e) {}
      F.place = { id: r.id, name: r.display_name || r.name, bb: bb };
    } else { F.taxon = { id: r.id, name: r.name, rank: r.rank, common: r.preferred_common_name || "" }; F.fam = 0; }
    saveF(); filtersChanged(kind === "place");
  }

  // ------------------------------------------------------------------ the shell: views share one root
  var root = null, view = "", host = null, src = "inat";
  // p25b: "feed" (Explore > Feed) and "explore" (Explore > Map); "community" is the old name of the feed
  function render(rootEl, which, opt) {
    root = rootEl; bindRoot();
    stopFeedObs(); stopAuto();
    if (opt && (opt.src === "sl" || opt.src === "inat")) src = opt.src;
    if (which === "community") which = "feed";
    view = which;
    if (which === "explore") renderExplore();
    else renderCommunity();
  }
  function head(h, lead) { return '<header class="sj-head sji-head"><div class="sj-head-t"><h2 class="sj-h">' + h + '</h2><p class="sj-lead">' + lead + "</p></div></header>"; }
  // p25b: Explore's one header - the title and the Feed / Map switch (a segmented control of rounded rectangles)
  function xHead(which) {
    var b = function (v, icon, l) { return '<button type="button" data-ix="xview" data-v="' + v + '" aria-pressed="' + (which === v) + '">' + icon + "<span>" + l + "</span></button>"; };
    return '<header class="sj-head sji-head sjx-head"><div class="sj-head-t"><h2 class="sj-h">Explore</h2><p class="sj-lead">' +
      (which === "explore" ? "Real snake observations where they were made. Move or zoom the map and the area in view loads." : "Real snake sightings: public observations from iNaturalist, and soon the sightings SnakeList members choose to share.") + "</p></div>" +
      '<div class="sjx-switch" role="group" aria-label="Show Explore as">' + b("feed", I.feed, "Feed") + b("explore", I.map, "Map") + "</div></header>";
  }
  void head;
  function attribution() {
    return '<p class="sji-attr">' + I.leaf + '<span>Observations from <a href="https://www.inaturalist.org" target="_blank" rel="noopener">iNaturalist.org</a>, shared publicly by their observers. ' +
      "Photos are shown only when their licence is CC0 or CC BY, with the photographer's credit. An iNaturalist record is not a SnakeList verification, and it never changes your Seen list. " +
      "Hidden positions stay hidden: obscured observations are shown only roughly. SnakeList is not an official iNaturalist product.</span></p>";
  }
  function stateBox(kind, text, retry) {
    return '<div class="sji-state ' + kind + '" role="' + (kind === "err" ? "alert" : "status") + '"><p>' + esc(text) + "</p>" + (retry ? '<button type="button" class="sj-btn sj-sm" data-ix="retry-' + retry + '">' + I.retry + "Try again</button>" : "") + "</div>";
  }
  function skeleton(n) { var h = ""; for (var i = 0; i < n; i++) h += '<div class="sji-card sji-skel" aria-hidden="true"><span class="sji-ph"></span><span class="sji-b"><span></span><span></span><span></span></span></div>'; return '<div class="sji-grid">' + h + "</div>"; }

  // ------------------------------------------------------------------ Explore > Feed (p25b: Community Sightings + Wild Feed)
  var CL = { key: "", list: [], total: 0, state: "", err: null, more: false };
  // the Show row: Newest is the old Community Sightings list (public observations, newest upload first, any ID);
  // Discover / Featured / For you are the old Wild Feed (research grade, openly licensed photos only)
  var MODES = [["newest", "Newest"], ["discover", "Discover"], ["featured", "Featured"], ["picked", "For you"]];
  function listMode() { return view === "feed" && FD.mode === "newest"; }
  function srcRow() {
    return '<div class="sji-src" role="group" aria-label="Source"><button type="button" data-ix="src" data-v="inat" aria-pressed="' + (src === "inat") + '"><i class="sji-sd in"></i><span>iNaturalist</span></button>' +
      '<button type="button" data-ix="src" data-v="sl" aria-pressed="' + (src === "sl") + '"><i class="sji-sd sl"></i><span class="sjx-lw">SnakeList members</span><span class="sjx-ls" aria-hidden="true">Members</span></button></div>';
  }
  function renderCommunity() {
    view = "feed"; AUTO = 0;
    var h = '<div class="sj-wrap sji sjx">' + xHead("feed") + '<div class="sjx-bar">' + srcRow();
    if (src === "sl") {
      // members' sightings: only what members chose to share (sightings/community.js, which says honestly that sharing opens
      // once SnakeList's sharing server rules are switched on - nothing made up, nothing private shown)
      root.innerHTML = h + '</div>' +
        '<p class="sji-disc"><button type="button" class="sj-btn sj-sm" data-ix="disc">Species discovered by members</button></p><div class="sji-members" id="sji-members"></div></div>';
      var box = D.getElementById("sji-members");
      loadMembers().then(function (C) { if (view === "feed" && src === "sl" && box.isConnected) C.render(box, "community"); }, function () { box.innerHTML = stateBox("err", "This part of Sightings couldn't load - check your connection and try again.", ""); });
      return;
    }
    h += '<div class="sji-modes sjx-modes" role="group" aria-label="Show">' + MODES.map(function (m) { return '<button type="button" data-ix="mode" data-v="' + m[0] + '" aria-pressed="' + (FD.mode === m[0]) + '">' + m[1] + "</button>"; }).join("") + "</div></div>" +
      (FD.mode === "picked" ? pickedIntro() : "") + filterBar("feed") +
      '<p class="sji-count" id="sji-count" aria-live="polite"></p><div id="sji-list" class="sjx-list"></div><div class="sji-more" id="sji-more"></div>' + attribution() + "</div>";
    root.innerHTML = h;
    if (FD.mode === "newest") { loadList(false); return; }
    if (FD.mode === "picked" && !FD.pick) { D.getElementById("sji-list").innerHTML = stateBox("empty", "Turn on \"Use what's on this device\" above to see snakes picked from your own sightings and the snakes you follow.", ""); paintCount(); return; }
    feedLoad(false);
  }
  var memP = null;
  function loadMembers() {
    if (W.SL_SJC) return Promise.resolve(W.SL_SJC);
    if (memP) return memP;
    memP = new Promise(function (res, rej) {
      var sc = D.createElement("script"); sc.src = "sightings/community.js?v=" + (K.cv || "702t"); sc.async = true;
      sc.onload = function () { W.SL_SJC ? res(W.SL_SJC) : rej(new Error("community")); };
      sc.onerror = function () { memP = null; sc.remove(); rej(new Error("community")); };
      D.head.appendChild(sc);
    });
    return memP;
  }
  function listQuery() {
    var q = baseQuery() + "&order_by=created_at&order=desc&per_page=" + PER_LIST;
    if (!F.all) q += "&photos=true&photo_license=cc0,cc-by";
    return q;
  }
  function loadList(more) {
    var key = listQuery(), listEl = D.getElementById("sji-list");
    if (!listEl) return;
    if (CL.key !== key) { CL = { key: key, list: [], total: 0, state: "", err: null, more: false }; more = false; }
    if (!more && CL.list.length) { paintList(); return; }
    if (CL.state === "loading" && more) return;
    var last = CL.list.length ? CL.list[CL.list.length - 1].id : 0;
    CL.state = "loading"; CL.err = null;
    if (!CL.list.length) listEl.innerHTML = skeleton(W.innerWidth < 700 ? 2 : 6);
    paintMore(); paintCount();
    api(V2 + "observations?" + key + (last ? "&id_below=" + last : "") + "&fields=" + FIELDS_L, "list").then(function (d) {
      if (CL.key !== key) return;
      var L = keep((d.results || []).map(norm).filter(Boolean));
      if (!last) CL.total = d.total_results || 0; else CL.total = Math.max(CL.total, CL.list.length + (d.total_results || 0));
      CL.list = CL.list.concat(L); CL.more = L.length >= PER_LIST && CL.list.length < CL.total; CL.state = "ok";
      paintList();
    }, function (e) {
      if (e && e.aborted) return;
      CL.state = "err"; CL.err = e; paintList();
    });
  }
  function paintCount() {
    var el = D.getElementById("sji-count"); if (!el) return;
    if (view === "feed" && FD.mode !== "newest") {
      var what = FD.mode === "discover" ? "A random mix of" : FD.mode === "featured" ? "The most-faved" : "Picked from the snakes you follow and your own sightings:";
      el.innerHTML = FD.state === "loading" && !FD.list.length ? "Loading real observations from iNaturalist…" : FD.list.length ? what + " research-grade observations" + esc(filterWords()) + " with an openly licensed photo - <b>" + num(FD.list.length) + "</b> shown." : "";
      return;
    }
    if (CL.state === "loading" && !CL.list.length) { el.textContent = "Loading real observations from iNaturalist…"; return; }
    if (!CL.list.length) { el.textContent = ""; return; }
    el.innerHTML = "Showing the latest <b>" + num(CL.list.length) + "</b> of <b>" + num(CL.total) + "</b> public " + (F.all ? "" : "photo ") + "observations" + esc(filterWords()) + ".";
  }
  function filterWords() {
    var w = [];
    if (F.taxon) w.push("of " + (F.taxon.common || F.taxon.name)); else if (F.fam) { var f = FAMS.filter(function (x) { return x[0] === +F.fam; })[0]; if (f) w.push("of " + f[2].toLowerCase()); } else w.push("of snakes");
    if (F.place) w.push("in " + F.place.name);
    if (F.d1 && F.d2) w.push("observed " + dateText(F.d1) + " - " + dateText(F.d2)); else if (F.d1) w.push("observed since " + dateText(F.d1)); else if (F.d2) w.push("observed until " + dateText(F.d2));
    if (F.grade !== "any" && (view !== "feed" || listMode())) w.push("(" + GRADE[F.grade] + ")");
    return " " + w.join(" ");
  }
  // the cards into #sji-list: only the new ones are added (Load more keeps the cards, their photos and the scroll position)
  function addCards(list) {
    var el = D.getElementById("sji-list"); if (!el) return;
    var g = el.querySelector(".sji-grid");
    if (!g || el.querySelector(".sji-skel")) { el.innerHTML = '<div class="sji-grid"></div>'; g = el.firstChild; }
    var have = g.querySelectorAll(".sji-card[data-oid]").length;
    if (have > list.length) { g.innerHTML = ""; have = 0; }
    g.insertAdjacentHTML("beforeend", list.slice(have).map(cardHTML).join(""));
    mark3D(); autoMore();
  }
  function paintList() {
    var el = D.getElementById("sji-list"); if (!el) return;
    paintCount(); paintMore();
    if (CL.state === "err" && !CL.list.length) { el.innerHTML = stateBox("err", errText(CL.err), "list"); return; }
    if (CL.state === "ok" && !CL.list.length) { el.innerHTML = stateBox("empty", "No public observations match these filters. Try a bigger area, another snake, or Any ID.", ""); return; }
    if (CL.list.length) addCards(CL.list);
  }
  function paintMore() {
    var el = D.getElementById("sji-more"); if (!el) return;
    if (view === "feed" && FD.mode !== "newest") {
      el.innerHTML = FD.state === "loading" && FD.list.length ? '<p class="sji-loading-more" role="status">Loading more…</p>' : FD.state === "err" && FD.list.length ? stateBox("err", errText(FD.err), "feed") :
        FD.more && FD.list.length ? '<button type="button" class="sj-btn sji-morebtn" data-ix="more">Load more observations</button>' : FD.list.length ? '<p class="sji-end">That\'s all for now.</p>' : "";
      return;
    }
    if (CL.state === "loading" && CL.list.length) el.innerHTML = '<p class="sji-loading-more" role="status">Loading more…</p>';
    else if (CL.state === "err" && CL.list.length) el.innerHTML = stateBox("err", errText(CL.err), "more");
    else el.innerHTML = CL.more ? '<button type="button" class="sj-btn sji-morebtn" data-ix="more">Load more observations</button>' : CL.list.length ? '<p class="sji-end">That\'s the end of this list.</p>' : "";
  }
  // the next page comes by itself when you scroll near the end (a few times; then the button stays - polite to iNaturalist)
  var autoObs = null, AUTO = 0, AUTO_MAX = 4;
  function stopAuto() { if (autoObs) { try { autoObs.disconnect(); } catch (e) {} autoObs = null; } }
  function autoMore() {
    stopAuto();
    var el = D.getElementById("sji-more"); if (!el || !W.IntersectionObserver || AUTO >= AUTO_MAX) return;
    autoObs = new IntersectionObserver(function (E) {
      E.forEach(function (en) {
        if (!en.isIntersecting || !el.querySelector('[data-ix="more"]') || AUTO >= AUTO_MAX || !el.isConnected) return;
        AUTO++; stopAuto(); moreNow();
      });
    }, { rootMargin: "0px 0px 300px 0px" });
    autoObs.observe(el);
  }
  function moreNow() { if (FD.mode === "newest") loadList(true); else feedLoad(true); }
  function favOn(o) { return W.SL_SJ && W.SL_SJ._k && W.SL_SJ._k.isFavS ? W.SL_SJ._k.isFavS("inat:" + o.id) : false; }
  // p25b: ONE observation card for the whole feed: the photo in the same 4:3 frame (cropped to fill it), the source, a Save
  // heart on the photo, the snake's names, place (region and country only when obscured), date, observer (iNaturalist
  // login), ID status, the photo's credit and licence, and the actions in one even grid
  function cardHTML(o) {
    var big = o.photo ? size(o.photo, "medium") : "", fav = favOn(o), seen = o.sl ? seenState(o.sl) : null;
    return '<article class="sji-card sjx-card" data-oid="' + o.id + '">' +
      '<div class="sji-ph">' + (big ? '<img src="' + esc(big) + '" alt="' + esc(title(o) + (o.place ? ", " + o.place : "")) + '" loading="lazy" decoding="async">' : phPlaceholder(o)) +
      '<span class="sji-badge in">iNaturalist</span>' +
      '<button type="button" class="sjx-heart sji-save' + (fav ? " on" : "") + '" data-ix="save" data-id="' + o.id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? "Saved: " : "Save ") + esc(title(o)) + (fav ? " (tap to remove)" : " to your favourite sightings") + '">' + I.heart + '<span class="sr-only">' + (fav ? "Saved" : "Save") + "</span></button></div>" +
      '<div class="sji-b"><h3 class="sji-name">' + esc(title(o)) + "</h3>" + sciLine(o) +
      (o.spl ? "" : '<p class="sji-note">Identified only to ' + esc(o.rank || "a group") + " level - the species isn't confirmed.</p>") +
      '<ul class="sji-meta"><li class="sji-mp">' + I.pin + "<span>" + placeLine(o) + '</span></li><li class="sji-md">' + I.cal + "<span>" + dateLine(o) + '</span></li><li class="sji-mu">' + I.user + "<span>" + esc(o.user || "iNaturalist observer") + "</span></li></ul>" +
      '<div class="sji-chips">' + gradeChip(o) + "</div>" + credit(o) +
      '<div class="sji-acts">' + (o.sl ? '<button type="button" class="sj-btn sj-sm" data-ix="info" data-id="' + o.id + '">' + I.info + "See More Info</button>" : "") +
      (o.lat != null ? '<button type="button" class="sj-btn sj-sm" data-ix="onmap" data-id="' + o.id + '">' + I.map + "View on Map</button>" : "") +
      (o.sl ? '<button type="button" class="sj-btn sj-sm" data-ix="seen" data-id="' + o.id + '"' + (seen ? ' aria-pressed="true"' : "") + ">" + I.eye + "<span>" + (seen ? "Seen" : "Mark Seen") + "</span></button>" : "") +
      '<button type="button" class="sj-btn sj-sm sji-3d" data-ix="3d" data-id="' + o.id + '" hidden>' + I.cube + "Explore in 3D</button>" +
      '<a class="sj-btn sj-sm sji-orig" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + I.ext + "View Original</a></div></div></article>";
  }

  // ------------------------------------------------------------------ Explore Map (SnakeList's own map, lent by sj.js)
  var EM = { map: null, list: [], total: 0, state: "", err: null, key: "", focus: 0, hl: 0, pending: null, t: 0 };
  function renderExplore() {
    var h = '<div class="sj-wrap sji sji-explore sjx">' + xHead("explore") +
      filterBar("explore") +
      '<p class="sji-count" id="sji-mstatus" aria-live="polite"></p>' +
      // p25b: the map, and the observations in view as a list beside it (below it on phones and small tablets)
      '<div class="sjx-maplay"><div class="sjx-mapcol"><div class="sj-mapbox sj-big sji-mapbox" id="sji-map"></div>' +
      '<div class="sji-legend" aria-label="Legend"><span><i class="sji-k rg"></i>Research Grade</span><span><i class="sji-k ni"></i>Needs ID</span><span><i class="sji-k ap"></i>Approximate position (obscured)</span><span><i class="sji-k cl">8</i>Several here - tap to list</span></div></div>' +
      '<section class="sjx-side" id="sjx-side" aria-label="Observations in this area"></section></div>' +
      attribution() + "</div>";
    root.innerHTML = h;
    var box = D.getElementById("sji-map");
    EM.map = null;
    if (!W.SL_SJ || !W.SL_SJ.mapShow) { box.innerHTML = stateBox("err", "The map isn't available here.", ""); return; }
    W.SL_SJ.mapShow(box, mapPts, function (L) { openPop(L); }).then(function (m) {
      EM.map = m;
      var f = EM.pending; EM.pending = null;
      if (f) { flyBox([f.lng - 2.5, f.lng + 2.5, f.lat - 1.8, f.lat + 1.8]); setTimeout(function () { highlight(f.id, true); }, 400); }
      else if (F.place && F.place.bb) flyBox(F.place.bb);
      setTimeout(function () { mapLoad(); }, 350);
    }, function () { box.innerHTML = stateBox("err", "The map isn't available here.", ""); });
  }
  function flyBox(bb) { if (W.SL_FLY_BOX && bb) try { var p = Math.max(0.5, (bb[1] - bb[0]) * 0.08); W.SL_FLY_BOX(Math.max(-180, bb[0] - p), Math.min(180, bb[1] + p), Math.max(-80, bb[2] - p), Math.min(84, bb[3] + p)); } catch (e) {} }
  function mapPts() {
    var out = [], seen = {};
    var add = function (o) {
      if (!o || o.lat == null || seen[o.id]) return; seen[o.id] = 1;
      out.push({ key: "inat:" + o.id, lat: o.lat, lng: o.lng, kind: "inat", name: title(o), obs: o,
        cls: "sji-m " + (o.grade === "research" ? "rg" : o.grade === "needs_id" ? "ni" : "ca") + (o.approx ? " ap" : "") + (EM.hl === o.id ? " hl" : "") });
    };
    EM.list.forEach(add);
    if (EM.focus) add(OBS[EM.focus]);
    return out;
  }
  function viewBox() {
    var v = W.SL_MAP_VIEW ? W.SL_MAP_VIEW() : null; if (!v) return null;
    var w = Math.max(-180, v.w), e = Math.min(180, v.e), s = Math.max(-85, v.s), n = Math.min(85, v.n);
    if (!(e > w && n > s)) return null;
    var r = function (x) { return Math.round(x * 1000) / 1000; };
    return { w: r(w), e: r(e), s: r(s), n: r(n) };
  }
  function mapLoad() {
    if (view !== "explore" || !D.getElementById("sji-map")) return;
    var b = viewBox(); if (!b) { setTimeout(mapLoad, 500); return; }
    var q = baseQuery() + "&order_by=observed_on&order=desc&per_page=" + PER_MAP;
    if (!(b.e - b.w >= 359 && b.n - b.s >= 160)) q += "&swlat=" + b.s + "&swlng=" + b.w + "&nelat=" + b.n + "&nelng=" + b.e;
    if (q === EM.key && EM.state === "ok") return;
    EM.key = q; EM.state = "loading"; EM.err = null; mStatus(); paintSide();
    api(V2 + "observations?" + q + "&fields=" + FIELDS, "map").then(function (d) {
      if (EM.key !== q) return;
      EM.list = keep((d.results || []).map(norm).filter(Boolean)); EM.total = d.total_results || 0; EM.state = "ok";
      mStatus(); paintSide(); if (EM.map) EM.map.redraw();
    }, function (e) { if (e && e.aborted) return; if (EM.key !== q) return; EM.state = "err"; EM.err = e; mStatus(); paintSide(); });
  }
  function mStatus() {
    var el = D.getElementById("sji-mstatus"); if (!el) return;
    if (EM.state === "loading") el.innerHTML = '<span class="sji-spin" aria-hidden="true"></span>Loading observations in this area…';
    else if (EM.state === "err") el.innerHTML = '<span class="sji-errline">' + esc(errText(EM.err)) + '</span> <button type="button" class="sj-btn sj-sm" data-ix="retry-map">' + I.retry + "Try again</button>";
    else if (!EM.list.length) el.innerHTML = "No public observations in this area" + esc(filterWords().replace(/^ of snakes/, "")) + ". Zoom out, move the map or change a filter.";
    else {
      var onMap = EM.list.filter(function (o) { return o.lat != null; }).length;
      el.innerHTML = "Showing the latest <b>" + num(onMap) + "</b> of <b>" + num(EM.total) + "</b> public observations" + esc(filterWords()) + " in this area" + (EM.total > onMap ? " - zoom in to see more of them" : "") + ".";
    }
  }
  // p25b: the observations in view as a list (beside the map on wide screens; below it on phones: the first few + Show all)
  var sideAll = false;
  function paintSide() {
    var el = D.getElementById("sjx-side"); if (!el) return;
    var L = EM.list, cap = W.innerWidth < 1024 && !sideAll ? 6 : 60;
    if (EM.state === "loading" && !L.length) { el.innerHTML = '<h3 class="sjx-side-h">In this area</h3><p class="sjx-side-msg">Loading…</p>'; return; }
    if (!L.length) { el.innerHTML = '<h3 class="sjx-side-h">In this area</h3><p class="sjx-side-msg">' + (EM.state === "err" ? "Couldn't load the observations here." : "No public observations in this area yet.") + "</p>"; return; }
    el.innerHTML = '<h3 class="sjx-side-h">In this area <small>' + num(Math.min(L.length, 60)) + " of " + num(Math.max(EM.total, L.length)) + "</small></h3>" +
      '<div class="sjx-rows">' + L.slice(0, cap).map(function (o) {
        return '<button type="button" class="sj-pop-row sjx-row' + (EM.hl === o.id ? " on" : "") + '" data-ix="side1" data-id="' + o.id + '"><span class="sj-pop-ph' + (o.photo ? "" : " sjx-noph") + '"' + (o.photo ? ' style="background-image:url(\'' + esc(size(o.photo, "square")) + '\')"' : "") + ">" + (o.photo ? "" : I.photoS) + "</span><span><b>" + esc(title(o)) + "</b><small>" + esc(dateText(o.date)) + " · " + esc(o.place || "Place not given") + (o.approx ? " · approximate" : "") + "</small></span></button>";
      }).join("") + "</div>" +
      (Math.min(L.length, 60) > cap ? '<button type="button" class="sj-btn sj-sm sjx-sideall" data-ix="sideall">Show all ' + num(Math.min(L.length, 60)) + "</button>" : "");
  }
  // a popup (bottom sheet) on a phone: the whole map above the bottom bar, so the sheet is never under it
  function sheetInView() {
    var box = D.getElementById("sji-map"); if (!box || W.innerWidth >= 700) return;
    var r = box.getBoundingClientRect(), bt = W.innerHeight, bn = D.getElementById("sl-bnav");
    if (bn && getComputedStyle(bn).display !== "none") { var br = bn.getBoundingClientRect(); if (br.height && br.top < bt) bt = br.top; }
    var dy = r.bottom - (bt - 8); // (the sheet sits at the bottom of the map: that edge goes just above the bar)
    if (dy > 0 || r.top < 0) try { W.scrollBy({ top: dy, behavior: "instant" }); } catch (e) { W.scrollBy(0, dy); }
  }
  // the map moved (sj.js calls every listener of SL_MAP_DREW): load the new area once it has stopped for 700 ms
  (function () { var prev = W.SL_MAP_DREW; W.SL_MAP_DREW = function () { if (prev) try { prev(); } catch (e) {} if (view === "explore" && EM.map && root && root.isConnected) { clearTimeout(EM.t); EM.t = setTimeout(mapLoad, 700); } }; })();
  // p27: the sheet remembers what opened it; opened from the keyboard (a list row or a marker in focus), the focus moves into it
  var popFrom = null;
  function closePop() {
    var box = D.getElementById("sji-map"), p = box && box.querySelector(".sji-pop"); if (p) p.remove(); EM.hl = 0; if (EM.map) EM.map.redraw();
    var f = popFrom; popFrom = null;
    if (f && f.isConnected) try { f.focus({ preventScroll: true }); } catch (e) {}
    else { var r = f && f.getAttribute && f.getAttribute("data-id") && D.querySelector('.sjx-row[data-id="' + f.getAttribute("data-id") + '"]'); if (r) try { r.focus({ preventScroll: true }); } catch (e) {} }
  }
  function popFocus(el) {
    var a = D.activeElement; if (!a || a === D.body || el.contains(a)) return;
    if (!popFrom || !popFrom.isConnected) popFrom = a;
    if (byKeys) { var x = el.querySelector(".sj-pop-x"); if (x) setTimeout(function () { try { x.focus({ preventScroll: true }); } catch (e) {} }, 0); }
  }
  // (only after a key press: a tap or a click leaves the focus where it is, so nothing on a phone moves)
  var byKeys = false;
  D.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "Tab") byKeys = true; }, true);
  D.addEventListener("pointerdown", function () { byKeys = false; }, true);
  function popEl() { var box = D.getElementById("sji-map"); if (!box) return null; var old = box.querySelector(".sji-pop"); if (old) old.remove(); var el = D.createElement("div"); el.className = "sj-pop sji-pop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Observation"); box.appendChild(el); setTimeout(sheetInView, 0);
    ["pointerdown", "pointerup", "wheel", "dblclick", "touchstart"].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    return el; }
  function openPop(L) {
    var obs = L.map(function (p) { return p.obs; }).filter(Boolean);
    if (!obs.length) return;
    if (obs.length === 1) { popOne(obs[0]); return; }
    var el = popEl(); if (!el) return;
    el.innerHTML = '<div class="sj-pop-h"><b>' + obs.length + ' observations here</b><button type="button" class="sj-pop-x" data-ix="popx" aria-label="Close">' + (IC.x || I.x) + "</button></div>" +
      obs.slice(0, 40).map(function (o) {
        return '<button type="button" class="sj-pop-row" data-ix="pop1" data-id="' + o.id + '"><span class="sj-pop-ph"' + (o.photo ? ' style="background-image:url(\'' + esc(size(o.photo, "square")) + '\')"' : "") + "></span><span><b>" + esc(title(o)) + "</b><small>" + esc(dateText(o.date)) + " · " + esc(o.user) + " · " + esc(GRADE[o.grade] || "") + (o.approx ? " · approximate" : "") + "</small></span></button>";
      }).join("") + (obs.length > 40 ? '<p class="sj-muted">+' + (obs.length - 40) + " more - zoom in to see them.</p>" : "");
    popFocus(el);
  }
  function popOne(o) {
    var el = popEl(); if (!el) return;
    EM.hl = o.id; if (EM.map) EM.map.redraw();
    el.innerHTML = '<div class="sj-pop-h"><b><span class="sji-badge in">iNaturalist</span></b><button type="button" class="sj-pop-x" data-ix="popx" aria-label="Close">' + (IC.x || I.x) + "</button></div>" +
      '<div class="sji-pop1">' + (o.photo ? '<img src="' + esc(size(o.photo, "medium")) + '" alt="' + esc(title(o)) + '" class="sji-pop-img">' : phPlaceholder(o)) +
      '<h3 class="sji-name">' + esc(title(o)) + "</h3>" + sciLine(o) +
      '<ul class="sji-meta"><li>' + I.user + "<span>" + esc(o.user || "iNaturalist observer") + "</span></li><li>" + I.cal + "<span>" + dateLine(o) + "</span></li><li>" + I.pin + "<span>" + placeLine(o) + "</span></li></ul>" +
      '<div class="sji-chips">' + gradeChip(o) + "</div>" + credit(o) +
      '<div class="sji-acts">' + (o.sl ? '<button type="button" class="sj-btn sj-sm" data-ix="info" data-id="' + o.id + '">' + I.info + "See More Info</button>" : "") +
      '<a class="sj-btn sj-sm sji-orig" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + I.ext + "Original observation</a></div></div>";
    popFocus(el);
  }
  function highlight(id, pop) { var o = OBS[id]; if (!o) return; EM.hl = id; EM.focus = id; if (EM.map) EM.map.redraw(); if (pop) popOne(o); }
  // "View on Map" from a card or a feed post
  function viewOnMap(id) {
    var o = OBS[id]; if (!o || o.lat == null) return;
    EM.focus = id; EM.hl = id; EM.pending = o; EM.key = "";
    if (W.SL_SJ && W.SL_SJ.show) W.SL_SJ.show("explore", { push: true });
    try { var n = D.getElementById("sj-nav"); if (n) n.scrollIntoView({ block: "start" }); } catch (e) {}
    setTimeout(sheetInView, 700);
  }

  // ------------------------------------------------------------------ Discover / Featured / For you (the old Wild Feed)
  // (p25b: these are now modes of Explore > Feed, drawn as the same cards; VIDEO_ON stays false - photos only)
  var FD = { mode: "newest", key: "", list: [], state: "", err: null, page: 1, more: true, pick: false };
  FD.pick = lsGet("sl-sji-pick") === "1";
  function renderFeed() { renderCommunity(); }
  function pickedIntro() {
    return '<div class="sji-pickbox"><label class="sji-check"><input type="checkbox" data-ix="pick"' + (FD.pick ? " checked" : "") + '><span><b>Use what\'s on this device</b> - pick photos of snakes you follow and snakes from your own sightings. Nothing is sent anywhere except the snake names to iNaturalist\'s search; no tracking.</span></label></div>';
  }
  // Picked for You: only data already on this device (Following list, own sightings), only after the switch above
  function pickedTaxa() {
    var names = [];
    try { [].forEach.call(D.querySelectorAll("#grid .card.follow[data-id]"), function (c) { var s = K.sp && K.sp(c.getAttribute("data-id")); if (s && s.sci) names.push(s.sci); }); } catch (e) {}
    try { (W.SL_SJ && W.SL_SJ.all ? W.SL_SJ.all() : []).forEach(function (r) { if (r.species) { var s = K.sp && K.sp(r.species); if (s && s.sci) names.push(s.sci); } }); } catch (e) {}
    var u = {}; return names.filter(function (n) { if (u[n]) return false; u[n] = 1; return true; });
  }
  function feedQuery() {
    var q = "taxon_id=" + taxonParam() + "&quality_grade=research&captive=false&photos=true&photo_license=cc0,cc-by&per_page=" + PER_FEED;
    if (F.place) q += "&place_id=" + F.place.id;
    if (/^\d{4}-\d\d-\d\d$/.test(F.d1 || "")) q += "&d1=" + F.d1;
    if (/^\d{4}-\d\d-\d\d$/.test(F.d2 || "")) q += "&d2=" + F.d2;
    if (FD.mode === "recent") q += "&order_by=created_at&order=desc";
    else if (FD.mode === "featured") q += "&order_by=votes&order=desc";
    else q += "&order_by=random";
    if (FD.mode === "picked") { var T = pickedTaxa(); if (!T.length) return ""; q = q.replace(/^taxon_id=\d+/, "taxon_id=" + SNAKES) + "&taxon_name=" + encodeURIComponent(T[Math.floor(Math.random() * T.length)]); }
    return q;
  }
  function feedLoad(more) {
    var el = D.getElementById("sji-list"); if (!el) return;
    var key = feedQuery();
    if (!key) { el.innerHTML = stateBox("empty", "Nothing to pick from yet: follow some snakes (the bell on a species card) or add your own sightings, and they'll show up here.", ""); return; }
    var base = key.replace(/&taxon_name=[^&]*/, "");
    if (FD.key !== base || !more) { if (FD.key !== base || !FD.list.length) { FD.key = base; FD.list = []; FD.page = 1; FD.more = true; } else if (!more) { paintFeed(); return; } }
    if (FD.state === "loading") return;
    FD.state = "loading"; FD.err = null;
    if (!FD.list.length) el.innerHTML = skeleton(W.innerWidth < 700 ? 2 : 6);
    paintMore(); paintCount();
    var page = FD.mode === "featured" ? "&page=" + FD.page : "";
    var url = V2 + "observations?" + key + page + "&fields=" + FIELDS_L + (FD.mode === "discover" || FD.mode === "picked" ? "&_r=" + FD.page : "");
    api(url, "feed").then(function (d) {
      FD.state = "ok";
      var have = {}; FD.list.forEach(function (o) { have[o.id] = 1; });
      var L = keep((d.results || []).map(norm).filter(function (o) { return o && o.photo && !have[o.id]; }));
      FD.list = FD.list.concat(L); FD.page++; FD.more = (d.results || []).length >= PER_FEED || FD.mode === "discover" || FD.mode === "picked";
      paintFeed();
    }, function (e) { if (e && e.aborted) return; FD.state = "err"; FD.err = e; paintFeed(); });
  }
  function paintFeed() {
    var el = D.getElementById("sji-list"); if (!el) return;
    paintCount(); paintMore();
    if (FD.state === "err" && !FD.list.length) { el.innerHTML = stateBox("err", errText(FD.err), "feed"); return; }
    if (FD.state === "ok" && !FD.list.length) { el.innerHTML = stateBox("empty", "No openly licensed research-grade photos match these filters. Try another place or snake.", ""); return; }
    if (FD.list.length) addCards(FD.list);
  }
  var feedObs = null;
  function stopFeedObs() { if (feedObs) { try { feedObs.disconnect(); } catch (e) {} feedObs = null; } }
  function seenState(slId) {
    var c = slId && D.querySelector('#grid .card[data-id="' + (W.CSS && CSS.escape ? CSS.escape(slId) : slId) + '"]');
    if (!c) return null;
    return c.classList.contains("done");
  }
  // "Explore in 3D" only where SnakeList has a model for the species (SL_3D_FOR answers the model id or null)
  var M3 = {};
  function mark3D() {
    if (!W.SL_3D_FOR) return;
    [].forEach.call(D.querySelectorAll(".sji-3d[hidden]"), function (b) {
      var o = OBS[+b.getAttribute("data-id")]; if (!o || !o.spl || !o.sci) return;
      var k = o.sci; if (k in M3) { if (M3[k]) b.hidden = false; return; }
      W.SL_3D_FOR(o.sci).then(function (id) { M3[k] = id || null; if (id) [].forEach.call(D.querySelectorAll(".sji-3d[hidden]"), function (x) { var ox = OBS[+x.getAttribute("data-id")]; if (ox && ox.sci === k) x.hidden = false; }); }, function () { M3[k] = null; });
    });
  }

  // ------------------------------------------------------------------ p24: "Latest snake sightings" on My Sightings
  // (docs/quality/sightings-p24.md) Sightings opens on My Sightings, which showed only the visitor's own journal - an empty
  // page on a first visit, with every real observation one tab away. This strip puts the newest real public observations
  // (iNaturalist, photo licence CC0 / CC BY, observed in the last 14 days, worldwide) on that first screen, with Near me
  // (the browser's position only after a tap, rounded to 0.1 degree, kept in memory only, a 50 km circle) and links to the
  // three iNaturalist views. Same request queue, cache, wording, licence and privacy rules as the views above.
  var ST = { mode: "world", near: null, nearErr: "", locating: false, list: [], total: 0, state: "", err: null, key: "", el: null };
  var PER_STRIP = 8, STRIP_DAYS = 14;
  function stripQuery() {
    var q = "taxon_id=" + SNAKES + "&verifiable=true&captive=false&photos=true&photo_license=cc0,cc-by&order_by=observed_on&order=desc&d2=" + isoDaysAgo(0) + "&per_page=" + PER_STRIP;
    if (ST.mode === "near" && ST.near) q += "&lat=" + ST.near[0] + "&lng=" + ST.near[1] + "&radius=50";
    else q += "&d1=" + isoDaysAgo(STRIP_DAYS);
    return q;
  }
  function strip(el) {
    if (!el) return;
    ST.el = el;
    if (!el.__sjl) { el.__sjl = 1; el.addEventListener("click", stripClick); }
    if (ST.mode === "near" && !ST.near) { stripPaint(); return; }
    var key = stripQuery();
    if (ST.key === key && (ST.state === "ok" || ST.state === "loading")) { stripPaint(); return; }
    ST.key = key; ST.state = "loading"; ST.err = null; ST.list = []; stripPaint();
    api(V2 + "observations?" + key + "&fields=" + FIELDS_L, "strip").then(function (d) {
      if (ST.key !== key) return;
      ST.list = keep((d.results || []).map(norm).filter(Boolean)); ST.total = d.total_results || 0; ST.state = "ok"; stripPaint();
    }, function (e) {
      if (e && e.aborted) return;
      if (ST.key !== key) return;
      ST.state = "err"; ST.err = e; stripPaint();
    });
  }
  function stripCard(o) {
    var img = o.photo ? size(o.photo, "medium") : "";
    return '<article class="sjl-card" role="listitem" data-oid="' + o.id + '">' +
      '<a class="sjl-ph" href="' + esc(o.url) + '" target="_blank" rel="noopener" aria-label="' + esc(title(o)) + ' - open the original observation on iNaturalist">' +
      (img ? '<img src="' + esc(img) + '" alt="' + esc(title(o) + (o.place ? ", " + o.place : "")) + '" loading="lazy" decoding="async">' : phPlaceholder(o)) +
      '<span class="sji-badge in">iNaturalist</span></a>' +
      '<div class="sjl-b"><h4 class="sji-name">' + esc(title(o)) + "</h4>" + sciLine(o) +
      '<ul class="sji-meta"><li>' + I.cal + "<span>" + dateLine(o) + "</span></li><li>" + I.pin + "<span>" + placeLine(o) + "</span></li><li>" + I.user + "<span>" + esc(o.user || "iNaturalist observer") + "</span></li></ul>" +
      '<div class="sji-chips">' + gradeChip(o) + "</div>" + credit(o) +
      '<a class="sjl-orig" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + I.ext + "View original observation</a></div></article>";
  }
  function stripPaint() {
    var el = ST.el; if (!el || !el.isConnected) return;
    var seg = function (v, l) { return '<button type="button" data-sjl="' + v + '" aria-pressed="' + (ST.mode === v) + '">' + l + "</button>"; };
    var body = "", line = "";
    if (ST.mode === "near" && !ST.near) {
      body = ST.locating ? '<p class="sjl-msg" role="status">Finding roughly where you are…</p>'
        : stateBox(ST.nearErr ? "err" : "empty", ST.nearErr || "Near me uses your browser's location, only when you ask, rounded to about 11 km and not saved.", "");
      if (!ST.locating) body += '<p class="sjl-msg"><button type="button" class="sj-btn sj-sm" data-sjl="locate">' + I.pin + "Use my location</button> " +
        '<button type="button" class="sj-btn sj-sm" data-sjl="world">Show worldwide instead</button></p>';
    } else if (ST.state === "loading") {
      var sk = ""; for (var i = 0; i < 4; i++) sk += '<div class="sjl-card sji-skel" aria-hidden="true"><span class="sjl-ph"></span><span class="sjl-b"><span></span><span></span></span></div>';
      body = '<div class="sjl-row">' + sk + "</div>"; line = "Loading real observations from iNaturalist…";
    } else if (ST.state === "err") {
      body = '<div class="sjl-errbox">' + stateBox("err", errText(ST.err), "") + '<button type="button" class="sj-btn sj-sm" data-sjl="retry">' + I.retry + "Try again</button></div>";
    } else if (ST.state === "ok" && !ST.list.length) {
      body = stateBox("empty", ST.mode === "near" ? "No public snake observations with an openly licensed photo within 50 km of you yet. Try Worldwide, or Explore > Map for a wider area." : "No public snake observations with an openly licensed photo in the last " + STRIP_DAYS + " days - try Explore > Feed for older ones.", "");
    } else if (ST.state === "ok") {
      body = '<div class="sjl-row" role="list">' + ST.list.map(stripCard).join("") + "</div>";
      line = "The newest <b>" + num(ST.list.length) + "</b> of <b>" + num(ST.total) + "</b> public snake observations with an open-licence photo " +
        (ST.mode === "near" ? "within 50 km of you (your position rounded to about 11 km, not saved)" : "observed in the last " + STRIP_DAYS + " days, worldwide") + ", by observation date.";
    }
    el.innerHTML = '<div class="sjl-head"><div><h3 class="sjl-h">' + I.leaf + "Latest snake sightings</h3><p class=\"sjl-sub\">Real public observations from iNaturalist - not SnakeList members, and never your private sightings.</p></div>" +
      '<div class="sji-seg sjl-seg" role="group" aria-label="Where">' + seg("world", "Worldwide") + seg("near", "Near me") + "</div></div>" +
      (line ? '<p class="sji-count sjl-count" aria-live="polite">' + line + "</p>" : "") + body +
      // (p25b: the two Explore views; before: Community Sightings, Wild Feed, Explore Map)
      '<div class="sjl-go"><button type="button" class="sj-btn sj-sm" data-sjl-go="feed">' + I.feed + "Explore the feed</button>" +
      '<button type="button" class="sj-btn sj-sm" data-sjl-go="explore">' + I.map + "Explore the map</button></div>";
  }
  function stripLocate() {
    if (!W.navigator || !navigator.geolocation) { ST.nearErr = "This browser can't share a location. Use Worldwide, or search a place in Explore > Feed."; stripPaint(); return; }
    ST.locating = true; ST.nearErr = ""; stripPaint();
    navigator.geolocation.getCurrentPosition(function (p) {
      ST.locating = false;
      ST.near = [Math.round(p.coords.latitude * 10) / 10, Math.round(p.coords.longitude * 10) / 10]; // (about 11 km: never the exact spot)
      strip(ST.el);
    }, function (er) {
      ST.locating = false;
      ST.nearErr = er && er.code === 1 ? "Location wasn't shared, so Near me can't work. Use Worldwide, or pick a place in Explore > Feed." : "Your location couldn't be found just now. Try again, or use Worldwide.";
      stripPaint();
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  }
  function stripClick(e) {
    var b = e.target.closest && e.target.closest("[data-sjl],[data-sjl-go]"); if (!b) return;
    var go = b.getAttribute("data-sjl-go");
    if (go) { if (W.SL_SJ && W.SL_SJ.show) { W.SL_SJ.show(go, { push: true }); try { var n = D.getElementById("sj-nav"); if (n) n.scrollIntoView({ block: "start" }); } catch (x) {} } return; }
    var k = b.getAttribute("data-sjl");
    if (k === "world") { ST.mode = "world"; ST.nearErr = ""; strip(ST.el); }
    else if (k === "near") { ST.mode = "near"; if (ST.near) strip(ST.el); else stripLocate(); }
    else if (k === "locate") stripLocate();
    else if (k === "retry") { ST.key = ""; strip(ST.el); }
  }

  // ------------------------------------------------------------------ events (on the Sightings root, only our [data-ix])
  var bound = null;
  function bindRoot() {
    if (bound === root) return; bound = root;
    root.addEventListener("click", onClick);
    root.addEventListener("input", function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute("data-acin")) acInput(t); });
    root.addEventListener("change", onChange);
    root.addEventListener("keydown", function (e) {
      // p27: Escape closes the map's observation sheet and puts the focus back where it was opened from (keyboard users)
      if (e.key === "Escape") { var pop = root.querySelector(".sji-pop"); if (pop && !(e.target && e.target.hasAttribute && e.target.hasAttribute("data-acin"))) { e.preventDefault(); e.stopPropagation(); closePop(); return; } }
      var t = e.target; if (!t || !t.hasAttribute || !t.hasAttribute("data-acin")) return;
      var ul = t.parentNode.querySelector(".sji-ac-list");
      if (e.key === "Escape") { ul.hidden = true; return; }
      if (e.key === "ArrowDown") { var f = ul.querySelector("button"); if (f) { e.preventDefault(); f.focus(); } }
      if (e.key === "Enter") { var b = ul.querySelector("button"); if (b && !ul.hidden) { e.preventDefault(); b.click(); } }
    });
    D.addEventListener("click", function (e) { if (!e.target.closest || e.target.closest(".sji-ac")) return; [].forEach.call(D.querySelectorAll(".sji-ac-list"), function (u) { u.hidden = true; }); });
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-ix"); if (!k) return;
    if (k === "fam") { F.fam = +t.value || 0; saveF(); filtersChanged(false); }
    else if (k === "all") { F.all = !!t.checked; saveF(); filtersChanged(false); }
    else if (k === "d1" || k === "d2") {
      var v = /^\d{4}-\d\d-\d\d$/.test(t.value) ? t.value : "";
      F[k] = v; if (F.d1 && F.d2 && F.d1 > F.d2) { var x = F.d1; F.d1 = F.d2; F.d2 = x; } // (the dates in the right order)
      saveF(); filtersChanged(false);
    }
    else if (k === "pick") { FD.pick = !!t.checked; lsSet("sl-sji-pick", FD.pick ? "1" : null); FD.key = ""; FD.list = []; FD.state = ""; renderCommunity(); }
  }
  function filtersChanged(placeMoved) {
    if (view === "explore") { EM.key = ""; EM.focus = 0; EM.hl = 0; renderExploreKeepMap(placeMoved); }
    else if (view === "feed") { CL.key = ""; FD.key = ""; FD.list = []; FD.state = ""; renderCommunity(); }
  }
  function renderExploreKeepMap(placeMoved) {
    // the filter row is drawn again; the map stays where it is (or flies to the chosen place)
    var wrap = root.querySelector(".sji-fd"); if (wrap) wrap.outerHTML = filterBar("explore");
    var pop = root.querySelector(".sji-pop"); if (pop) pop.remove();
    if (placeMoved && F.place && F.place.bb) flyBox(F.place.bb);
    EM.list = []; if (EM.map) EM.map.redraw();
    setTimeout(mapLoad, placeMoved ? 900 : 0);
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-ix]"); if (!b || !root.contains(b)) return;
    var k = b.getAttribute("data-ix"), id = +b.getAttribute("data-id") || 0, o = OBS[id];
    if (k === "src") { src = b.getAttribute("data-v"); renderCommunity(); }
    else if (k === "grade") { F.grade = b.getAttribute("data-v"); saveF(); filtersChanged(false); }
    else if (k === "pick-place" || k === "pick-taxon") pick(k.slice(5), +b.getAttribute("data-i"));
    else if (k === "clear-place") { F.place = null; saveF(); filtersChanged(false); }
    else if (k === "clear-taxon") { F.taxon = null; saveF(); filtersChanged(false); }
    else if (k === "clear-dates") { F.d1 = ""; F.d2 = ""; saveF(); filtersChanged(false); }
    else if (k === "more") moreNow();
    else if (k === "xview") { var xv = b.getAttribute("data-v"); if (xv !== view && W.SL_SJ && W.SL_SJ.show) W.SL_SJ.show(xv, { push: true }); }
    else if (k === "side1" && o) { highlight(id, true); paintSide(); }
    else if (k === "sideall") { sideAll = true; paintSide(); }
    else if (k === "disc") { if (W.SL_SJ && W.SL_SJ.show) W.SL_SJ.show("discovered", { push: true }); }
    else if (k === "retry-list") { CL.key = ""; renderCommunity(); }
    else if (k === "retry-more") loadList(true);
    else if (k === "retry-map") { EM.key = ""; mapLoad(); }
    else if (k === "retry-feed") { FD.state = ""; if (!FD.list.length) FD.key = ""; feedLoad(!!FD.list.length); }
    else if (k === "mode") { FD.mode = b.getAttribute("data-v"); FD.key = ""; FD.list = []; FD.state = ""; renderCommunity(); }
    else if (k === "info" && o && o.sl) { if (K.openSpecies) K.openSpecies(o.sl); }
    else if (k === "onmap") viewOnMap(id);
    else if (k === "popx") closePop();
    else if (k === "pop1" && o) popOne(o);
    else if (k === "save" && o) {
      var on = W.SL_SJ && W.SL_SJ.favToggle ? W.SL_SJ.favToggle("inat:" + o.id, { id: o.id, url: o.url, name: title(o), sci: o.sci, date: o.date, grade: o.grade, place: o.place, photo: o.photo ? size(o.photo, "medium") : "", license: o.photoLic, who: o.photoBy, user: o.user, species: o.sl }) : false;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.lastChild.textContent = on ? "Saved" : "Save";
      b.setAttribute("aria-label", (on ? "Saved: " : "Save ") + title(o) + (on ? " (tap to remove)" : " to your favourite sightings"));
      if (K.toast) K.toast(on ? "Saved to your favourite sightings (My Sightings > Favourites)." : "Removed from your favourite sightings.");
    }
    else if (k === "seen" && o && o.sl) {
      // only the user's own tap marks a species seen - through the species card's own Seen button (its usual flow)
      if (seenState(o.sl)) { if (K.toast) K.toast("This snake is already in your Seen list."); return; }
      var c = D.querySelector('#grid .card[data-id="' + (W.CSS && CSS.escape ? CSS.escape(o.sl) : o.sl) + '"]'), sb = c && c.querySelector(".seen-btn");
      if (sb) { sb.click(); setTimeout(function () { var s = seenState(o.sl); b.setAttribute("aria-pressed", String(!!s)); b.lastChild.textContent = s ? "Seen" : "Mark Seen"; }, 400); }
      else if (K.openSpecies) K.openSpecies(o.sl);
    }
    else if (k === "3d" && o) { var mid = M3[o.sci]; if (mid && W.SL_3D_OPEN) W.SL_3D_OPEN(mid, b); }
  }

  // p24: other iNaturalist users on the page (the species cards' background photo finder) wait while these views are asking
  // iNaturalist, so together they stay well under iNaturalist's request limit
  W.SL_INAT_BUSY = function () { return Date.now() - lastAt < 60000; };
  W.SL_SJI = { render: render, strip: strip, stripState: function () { return { mode: ST.mode, state: ST.state, n: ST.list.length, total: ST.total, key: ST.key }; }, viewOnMap: viewOnMap, obs: function (id) { return OBS[id] || null; }, filters: function () { return JSON.parse(JSON.stringify(F)); },
    feedState: function () { return { view: view, src: src, mode: FD.mode, n: FD.mode === "newest" ? CL.list.length : FD.list.length, state: FD.mode === "newest" ? CL.state : FD.state }; },
    mapState: function () { return { state: EM.state, n: EM.list.length, total: EM.total, hl: EM.hl, key: EM.key }; },
    mapObs: function () { return EM.list.filter(function (o) { return o.lat != null; }).map(function (o) { return { id: o.id, lat: o.lat, lng: o.lng, approx: o.approx }; }); }, VIDEO_ON: VIDEO_ON,
    _norm: norm,
    // p23 map (Latest Snake Sightings on the main map, sightings/latest.js): the same request queue (<= 1 a second, cache),
    // the same observation wording, licence rule and privacy rule - one implementation
    _k: { api: api, V1: V1, V2: V2, SNAKES: SNAKES, FIELDS: FIELDS, title: title, sciLine: sciLine, dateText: dateText, gradeChip: gradeChip,
      credit: credit, placeLine: placeLine, size: size, licLabel: licLabel, deed: deed, errText: errText, esc: esc, I: I, GRADE: GRADE, keep: keep, phPlaceholder: phPlaceholder, placeType: placeType, M3: function () { return M3; } } };
})();
