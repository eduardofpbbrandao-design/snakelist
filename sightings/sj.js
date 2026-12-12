/* SnakeList Sightings (v6.79, 8 Dec 2026 - Eduardo's "COMPLETELY IMPROVE THE SIGHTINGS SYSTEM", phases 1 and 2).
 *
 * The Sightings tab (the old "My Sightings" tab) has three sections (v6.94), and My Sightings has its own chips:
 *   My Sightings   Journal    your own field journal: Add sighting, a gallery, your map, your numbers, the detail view
 *                             (edit, delete, correct the identification with its history, privacy, photos)
 *                  Map        your SnakeList sightings and iNaturalist observations, with source / status / grade filters
 *                  Favourites favourite snakes (the same list as the stars in Want to see: sl-favs) and favourite sightings
 *                  Seen list  the old My Sightings cards, untouched
 *   Community Sightings, Species Discovered - sightings/community.js (loaded when opened): members' shared sightings,
 *                  public profiles, the sharing settings. Opt-in, enforced by the server rules; "opens soon" until deployed
 *
 * Saved data (all per account: ACCT_PRE "sl-sj-"):
 *   sl-sj-records   { v: 1, recs: [record], tomb: { legacyKey: ms }, del: { id: ms } }   (synced with the account, no photos)
 *   sl-sj-photo:<id> [JPEG data URLs] - re-encoded through a canvas, so no EXIF / GPS data survives; this device only
 *   sl-sj-favs      ["rec:<id>", "inat:<obs id>"] favourite sightings; sl-sj-fav-meta {key: snapshot} for iNaturalist ones
 *   sl-sj-sub       which inner tab was open last
 * Nothing here writes to the cards: sightings logged with Mark seen (the cards' encounters) are COPIED into the journal
 * (record.legacy = "<species>|<date>|<place>") every time the journal is read, so they are never lost or doubled.
 *
 * For other parts of SnakeList (achievements, the Map):
 *   window.SL_SIGHT_STATS()   -> { total, species, countries, withPhoto, needsId, unverified, photoSupported, verified,
 *                                 habitats, publicCount, outsideRange, firstDate, lastDate }   (also sent as the
 *                                 "sl-sightings-changed" window event, detail = the same object)
 *   window.SL_SJ.mapPoints()  -> your own sightings that have coordinates [{ id, lat, lng, species, name, status, privacy, guess }] - guess:true = placed by its town name (display only, never published)
 *   window.SL_SJ.publicView(r)-> what a public copy of a record would contain (null for private ones)
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_SJ && W.SL_SJ.ready) return;
  var KEY = "sl-sj-records", FKEY = "sl-sj-favs", FMETA = "sl-sj-fav-meta", PKEY = "sl-sj-photo:", SUBKEY = "sl-sj-sub";
  // Community sharing (v6.94) is in sightings/community.js; it shows "opens soon" by itself until the rules are deployed
  var COMMUNITY_LIVE = false, CV = "702t";
  var MAX_PHOTOS = 4, PHOTO_PX = 1280, PHOTO_Q = 0.8;
  var INAT = "https://api.inaturalist.org/v1/", SNAKES = 85553;

  // ------------------------------------------------------------------ small helpers
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function jget(k, d) { try { var v = JSON.parse(lsGet(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function now() { return Date.now(); }
  function newId() { return "SLO-" + now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function round(x, d) { var k = Math.pow(10, d); return Math.round(x * k) / k; }
  function cssEsc(s) { return W.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"'); }
  var IC = {
    pin: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"></path><circle cx="12" cy="9.5" r="2.4"></circle></svg>',
    cal: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"></rect><path d="M3.5 10h17M8 3v4M16 3v4"></path></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"></path></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
    x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>',
    lock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"></rect><path d="M8 11V8a4 4 0 0 1 8 0v3"></path></svg>',
    globe: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.7 3.8 5.8 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.8-3.8-9S9.5 5.7 12 3z"></path></svg>',
    cam: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"></path><circle cx="12" cy="13" r="4"></circle></svg>',
    loc: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3.2"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path><circle cx="12" cy="12" r="7.5"></circle></svg>',
    map: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"></path><path d="M9 4v13.5M15 6.5V20"></path></svg>',
    search: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m20 20-4.2-4.2"></path></svg>',
    snake: '<svg class="snake-s" viewBox="-23.5 2 156 145.5" width="40" height="40" aria-hidden="true"><use href="#mark-snake"></use></svg>',
    ext: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path></svg>'
  };

  // ------------------------------------------------------------------ the species, from the checklist's cards
  var SP = null, SP_BY = {};
  function grid() { return D.getElementById("grid"); }
  function cardOf(id) { var g = grid(); return g && id ? g.querySelector('.card[data-id="' + cssEsc(id) + '"]') : null; }
  function species() {
    if (SP) return SP;
    SP = [];
    var g = grid(); if (!g) return SP;
    var L = W.SL_LIGHT;
    [].forEach.call(g.querySelectorAll(".card[data-id]"), function (c) {
      var id = c.getAttribute("data-id"), name = c.getAttribute("data-name") || "", sci = "";
      try {
        if (L && L.nameText) { var isSci = L.nameIsSci && L.nameIsSci(c); sci = isSci ? L.nameText(c, 0) : L.nameText(c, 1); }
        else { var nm = c.querySelector(".card-name"), sc = c.querySelector(".card-sci"); sci = nm && nm.classList.contains("is-sci") ? nm.textContent : sc ? sc.textContent : ""; }
      } catch (e) {}
      sci = String(sci || "").trim(); if (!name) name = sci;
      var s = { id: id, name: name, sci: sci === name ? sci : sci, fam: c.getAttribute("data-family") || "", countries: (c.getAttribute("data-countries") || "").split("|").filter(Boolean),
        venom: c.getAttribute("data-venomous") === "1", q: (name + " " + sci).toLowerCase() };
      SP.push(s); SP_BY[id] = s;
    });
    return SP;
  }
  function sp(id) { if (!SP) species(); return SP_BY[id] || null; }
  var FAME = null;
  function fame() { if (!FAME) { try { FAME = JSON.parse(D.getElementById("fame-data").textContent) || {}; } catch (e) { FAME = {}; } } return FAME; }
  var RAR = null;
  function rare(id) { if (!RAR) { try { RAR = W.SL_RAR || (W.SL_RAR = JSON.parse(D.getElementById("rarity-data").textContent)); } catch (e) { RAR = {}; } } return !!(id && RAR[id] != null); }
  function harmful(id) { var s = sp(id); if (!s) return false; try { if (W.SL_HARM) return W.SL_HARM(id) === "harmful"; } catch (e) {} return s.venom; }
  // sensitive: venomous / harmful snakes (people would go and find - or kill - them) and rare ones (few known records)
  function sensitive(id) { return !!id && (harmful(id) || rare(id)); }
  function tile(id) {
    var P = W.SL_PHOTOS, it = P && P.items && P.items[id]; if (!it) return "";
    var col = it[1] % P.cols, row = Math.floor(it[1] / P.cols);
    return "background-image:url('" + P.path.replace("%d", it[0]) + "');background-size:" + P.cols * 100 + "% " + P.rows * 100 + "%;background-position:" + (P.cols > 1 ? col / (P.cols - 1) * 100 : 0) + "% " + (P.rows > 1 ? row / (P.rows - 1) * 100 : 0) + "%";
  }

  // ------------------------------------------------------------------ countries and places
  var CTRY = null;
  function countries() {
    if (CTRY) return CTRY;
    CTRY = { usa: "United States", "united states of america": "United States", us: "United States", uk: "United Kingdom", england: "United Kingdom", scotland: "United Kingdom", wales: "United Kingdom", "northern ireland": "United Kingdom" };
    species().forEach(function (s) { s.countries.forEach(function (n) { CTRY[n.toLowerCase()] = n; }); });
    return CTRY;
  }
  function countryOfText(where) {
    var parts = String(where || "").replace(/^≈\s*/, "").split(",").map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean), C = countries();
    for (var i = parts.length - 1; i >= 0; i--) if (C[parts[i]]) return C[parts[i]];
    return "";
  }
  function countryAt(lat, lng) {
    try {
      var cc = W.SL_MAP_PICKLL ? W.SL_MAP_PICKLL(lng, lat) : null, geo = W.SL_MAP_GEO ? W.SL_MAP_GEO() : null;
      var n = cc && geo ? (geo.name[cc] || geo.title[cc] || "") : "";
      return n ? (countries()[n.toLowerCase()] || n) : "";
    } catch (e) { return ""; }
  }
  // places to search: cities (and the extra cities file once loaded) + countries
  function placeSearch(q) {
    q = String(q || "").trim().toLowerCase(); if (q.length < 2) return [];
    var out = [], seen = {};
    var add = function (label, lat, lng, kind) { if (seen[label] || out.length >= 8) return; seen[label] = 1; out.push({ label: label, lat: lat, lng: lng, kind: kind }); };
    var C = countries(), geoC = null;
    try { var g = W.SL_MAP_GEO && W.SL_MAP_GEO(); geoC = g && g.name; } catch (e) {}
    Object.keys(C).forEach(function (k) { if (k.indexOf(q) === 0 && k.length > 3) add(C[k], null, null, "country"); });
    [W.SL_CITIES || [], W.SL_CITIES_MORE || []].forEach(function (list) {
      for (var i = 0; i < list.length && out.length < 8; i++) { var r = list[i]; if (String(r[0]).toLowerCase().indexOf(q) === 0) add(r[0] + ", " + r[1], r[2], r[3], "city"); }
    });
    if (out.length < 8) [W.SL_CITIES || []].forEach(function (list) { for (var i = 0; i < list.length && out.length < 8; i++) { var r = list[i]; if (String(r[0]).toLowerCase().indexOf(q) > 0) add(r[0] + ", " + r[1], r[2], r[3], "city"); } });
    void geoC;
    return out;
  }
  function placeLabel(lat, lng) { try { if (W.SL_placeLabel) return W.SL_placeLabel(lat, lng); } catch (e) {} return lat.toFixed(3) + ", " + lng.toFixed(3); }

  // ------------------------------------------------------------------ the records
  var PRIV = ["private", "public-approx", "public-exact"];
  var OPT = {
    behaviour: ["Basking", "Moving", "Resting / hiding", "Hunting or eating", "Swimming", "Climbing", "Defensive", "Shedding", "Mating", "Other"],
    habitat: ["Forest", "Grassland", "Wetland or river", "Desert or dry scrub", "Rocks", "Farmland", "Garden or park", "Town or building", "Road", "Coast or sea", "Mountains", "Other"],
    weather: ["Sunny", "Partly cloudy", "Cloudy", "Rainy", "Hot", "Cool", "At night"],
    size: ["Under 30 cm", "30-60 cm", "60 cm - 1 m", "1-2 m", "Over 2 m"],
    conf: { sure: "I'm sure", probably: "Probably", unsure: "Not sure" }
  };
  function pickOpt(list, v) { return list.indexOf(v) >= 0 ? v : ""; }
  function ownerId() {
    try { var g = JSON.parse(lsGet("sl-google") || "null"); if (g && (g.uid || g.sub || g.id)) return "acct:" + String(g.uid || g.sub || g.id).slice(0, 64); } catch (e) {}
    var d = lsGet("sl-device-id"); if (!d) { d = "d" + Math.random().toString(36).slice(2, 12); lsSet("sl-device-id", d); }
    return "device:" + d;
  }
  function normDate(d) {
    d = d || {}; var p = d.prec, iso = String(d.iso || "");
    if (p === "unknown" || !iso) return { prec: "unknown", iso: "" };
    var m;
    if ((m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso))) return { prec: "day", iso: iso };
    if ((m = /^(\d{4})-(\d\d)$/.exec(iso))) return { prec: "month", iso: iso };
    if ((m = /^(\d{4})$/.exec(iso))) return { prec: "year", iso: iso };
    return { prec: "unknown", iso: "" };
  }
  function normLoc(l) {
    l = l || {};
    var o = { text: String(l.text || "").slice(0, 140), approx: !!l.approx, method: ["gps", "map", "search", "text", "none"].indexOf(l.method) >= 0 ? l.method : (l.text ? "text" : "none"), country: String(l.country || "").slice(0, 60) };
    if (typeof l.lat === "number" && typeof l.lng === "number" && isFinite(l.lat) && isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180) {
      o.lat = round(l.lat, 3); o.lng = round(l.lng, 3); // ~100 m: plenty for a journal, and never a doorstep
    }
    if (!o.country) o.country = o.lat != null ? countryAt(o.lat, o.lng) || countryOfText(o.text) : countryOfText(o.text);
    return o;
  }
  // a record as it is kept. Everything not listed here is dropped - including any "status", "verified" or "review" a
  // page, an import or a hand-edited backup might try to put in: SnakeList verification is never stored on this device.
  function norm(r) {
    r = r || {};
    var s = r.species && sp(r.species) ? sp(r.species) : null;
    var o = {
      id: /^SLO-[A-Z0-9-]{4,40}$/.test(String(r.id || "")) ? String(r.id) : newId(), v: 1, source: "snakelist", owner: String(r.owner || ownerId()).slice(0, 80),
      species: s ? s.id : "", name: s ? s.name : "", sci: s ? s.sci : "",
      date: normDate(r.date), time: /^\d\d:\d\d$/.test(r.time || "") ? r.time : "",
      loc: normLoc(r.loc), privacy: PRIV.indexOf(r.privacy) >= 0 ? r.privacy : "private",
      count: Math.max(0, Math.min(999, parseInt(r.count, 10) || 0)) || null,
      cond: r.cond === "alive" || r.cond === "dead" ? r.cond : "",
      behaviour: pickOpt(OPT.behaviour, r.behaviour), habitat: pickOpt(OPT.habitat, r.habitat), weather: pickOpt(OPT.weather, r.weather), size: pickOpt(OPT.size, r.size),
      conf: OPT.conf[r.conf] ? r.conf : "", notes: String(r.notes || "").slice(0, 2000),
      photos: Math.max(0, Math.min(MAX_PHOTOS, parseInt(r.photos, 10) || 0)),
      idHistory: (Array.isArray(r.idHistory) ? r.idHistory : []).slice(-30).map(function (h) { return { species: String(h.species || ""), name: String(h.name || "").slice(0, 120), at: +h.at || now(), why: String(h.why || "").slice(0, 200) }; }),
      audit: (Array.isArray(r.audit) ? r.audit : []).slice(-40).map(function (a) { return { at: +a.at || now(), what: String(a.what || "").slice(0, 160) }; }),
      legacy: r.legacy ? String(r.legacy).slice(0, 400) : null, edited: !!r.edited,
      createdAt: +r.createdAt || now(), updatedAt: +r.updatedAt || now()
    };
    if (!s && r.species && r.name) { o.name = String(r.name).slice(0, 120); } // a species SnakeList no longer lists: keep its name
    if (!o.idHistory.length) o.idHistory.push({ species: o.species, name: o.species ? o.name : "Unknown snake", at: o.createdAt, why: "First identification" });
    // geographic check: a country the species isn't known from is flagged for review (never changes the range maps)
    o.flags = [];
    if (s && o.loc.country && s.countries.length && s.countries.indexOf(o.loc.country) < 0) o.flags.push("outside-range");
    if (sensitive(o.species) && o.privacy === "public-exact") o.privacy = "public-approx"; // precise places are never offered for these
    if (o.privacy === "public-exact" && o.loc.lat == null) o.privacy = "public-approx";
    return o;
  }
  // SnakeList statuses. "Verified" needs a SnakeList reviewer (Phase 3, on the server) - a record on this device can never be it.
  function statusOf(r) {
    if (!r.species || r.conf === "unsure") return "needs-id";
    if (r.photos > 0) return "photo";
    return "unverified";
  }
  var STATUS = {
    "needs-id": { label: "Needs ID", about: "You weren't sure which snake it was. Once community identification opens, others will be able to suggest one." },
    photo: { label: "Photo-supported", about: "Has your photo. A photo supports a sighting but doesn't prove the identification - it isn't verified." },
    unverified: { label: "Unverified", about: "Your own record. It may well be right, but nobody at SnakeList has checked it." },
    verified: { label: "Verified", about: "Checked by a SnakeList reviewer against the evidence. Only reviewers can give this - never the person who posted it." }
  };
  var PRIV_L = { private: "Private", "public-approx": "Public · approximate", "public-exact": "Public · precise (~1 km)" };

  var ST = null; // { v, recs, tomb, del }
  function load() {
    var raw = jget(KEY, null);
    var st = raw && typeof raw === "object" && Array.isArray(raw.recs) ? raw : { v: 1, recs: [], tomb: {}, del: {} };
    st.tomb = st.tomb && typeof st.tomb === "object" ? st.tomb : {}; st.del = st.del && typeof st.del === "object" ? st.del : {};
    var ids = {};
    st.recs = st.recs.map(norm).filter(function (r) { if (ids[r.id] || st.del[r.id]) return false; ids[r.id] = 1; return true; });
    return st;
  }
  function state() { if (!ST) { ST = load(); importLegacy(); } return ST; }
  var saveT = 0;
  function persist() {
    var ok = lsSet(KEY, JSON.stringify({ v: 1, recs: ST.recs, tomb: ST.tomb, del: ST.del }));
    clearTimeout(saveT); saveT = setTimeout(announce, 30);
    return ok;
  }
  function announce() { try { W.dispatchEvent(new CustomEvent("sl-sightings-changed", { detail: stats() })); } catch (e) {} }

  // ---- the cards' own encounters (Mark seen) -> journal copies
  function legacyEncounters() {
    var g = grid(), out = []; if (!g || !W.SL_readEnc) return null;
    [].forEach.call(g.querySelectorAll(".card.done .note-btn"), function (b) {
      var c = b.closest(".card"); if (!c) return;
      var id = c.getAttribute("data-id");
      W.SL_readEnc(b).forEach(function (e) { out.push({ sp: id, iso: e.iso || "", where: e.where || "", cond: e.cond || "", key: id + "|" + (e.iso || "") + "|" + (e.where || "") }); });
    });
    return out;
  }
  function importLegacy() {
    var L = legacyEncounters(); if (!L) return 0;
    var have = {}, live = {}, n = 0, changed = false;
    ST.recs.forEach(function (r) { if (r.legacy) have[r.legacy] = r; });
    L.forEach(function (e) {
      live[e.key] = 1;
      if (have[e.key] || ST.tomb[e.key]) return;
      var w = e.where, approx = w.indexOf("≈") === 0;
      var r = norm({ species: e.sp, date: { iso: e.iso }, loc: { text: w.replace(/^≈\s*/, ""), approx: approx, method: w ? "text" : "none" }, cond: e.cond, legacy: e.key,
        audit: [{ at: now(), what: "Copied from your Seen list (Mark seen)" }] });
      if (!r.species) { r.species = e.sp; r.name = e.sp; }
      ST.recs.push(r); have[e.key] = r; n++; changed = true;
    });
    // a copy nobody edited here, whose encounter was changed or removed in the Mark seen panel, follows it
    var g = grid();
    if (g && g.querySelectorAll(".card").length > 500) {
      var before = ST.recs.length;
      ST.recs = ST.recs.filter(function (r) { return !(r.legacy && !r.edited && !live[r.legacy]); });
      if (ST.recs.length !== before) changed = true;
    }
    if (changed) persist();
    return n;
  }

  // ---- photos (this device only)
  function photosOf(id) { var a = jget(PKEY + id, []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string" && x.indexOf("data:image/") === 0; }) : []; }
  function setPhotos(id, arr) { arr = (arr || []).slice(0, MAX_PHOTOS); return arr.length ? lsSet(PKEY + id, JSON.stringify(arr)) : lsSet(PKEY + id, null); }
  function speciesPhoto(id) { try { var a = JSON.parse(lsGet("sl-sighting-photos:" + id) || "null"); if (Array.isArray(a) && a[0]) return a[0]; return lsGet("sl-sighting-photo:" + id) || ""; } catch (e) { return ""; } }
  // any image file -> a smaller JPEG drawn on a canvas: the file's EXIF (GPS position, camera, time) is never copied
  function processPhoto(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || "")) return rej(new Error("That file isn't a photo."));
      if (file.size > 30e6) return rej(new Error("That photo is too big (over 30 MB)."));
      var draw = function (img, w, h) {
        var k = Math.min(1, PHOTO_PX / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
        var c = D.createElement("canvas"); c.width = cw; c.height = ch;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch); x.drawImage(img, 0, 0, cw, ch);
        var out = c.toDataURL("image/jpeg", PHOTO_Q);
        if (img.close) try { img.close(); } catch (e) {}
        if (out.length < 200) return rej(new Error("Couldn't read that photo."));
        res(out);
      };
      var viaImg = function () {
        var u = URL.createObjectURL(file), im = new Image();
        im.onload = function () { URL.revokeObjectURL(u); draw(im, im.naturalWidth, im.naturalHeight); };
        im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("Couldn't read that photo (the format may not be supported here).")); };
        im.src = u;
      };
      if (W.createImageBitmap) createImageBitmap(file, { imageOrientation: "from-image" }).then(function (b) { draw(b, b.width, b.height); }, viaImg);
      else viaImg();
    });
  }

  // ---- the public copy of a record (what Community would publish, once it is live): never the exact spot of a sensitive
  // snake, never more precise than ~1 km, never the owner's account, and nothing for a private record
  function publicView(r) {
    if (typeof r === "string") r = get(r);
    if (!r || r.privacy === "private") return null;
    var sens = sensitive(r.species), o = { id: r.id, source: "snakelist", species: r.species, name: r.species ? r.name : "Unknown snake", sci: r.sci,
      date: r.date.prec === "day" && sens ? { prec: "month", iso: r.date.iso.slice(0, 7) } : r.date, status: statusOf(r), cond: r.cond, count: r.count, habitat: r.habitat,
      photos: r.photos, by: displayName(), place: "", flags: r.flags.slice() };
    var parts = r.loc.text.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    o.place = r.loc.country || (parts.length ? parts[parts.length - 1] : "");
    if (r.privacy === "public-exact" && !sens && parts.length > 1) o.place = parts.slice(-2).join(", ");
    if (r.loc.lat != null) {
      var d = sens ? 0 : r.privacy === "public-exact" ? 2 : 1; // ~100 km / ~1 km / ~10 km
      o.lat = round(r.loc.lat, d); o.lng = round(r.loc.lng, d); o.precisionKm = d === 0 ? 100 : d === 1 ? 10 : 1;
    }
    return o;
  }
  function displayName() { var n = lsGet("sl-sx-name"); return n && /^[A-Za-z0-9 _.-]{2,24}$/.test(n) && n.indexOf("@") < 0 ? n : "A SnakeList member"; }

  // ---- the API the page uses (and the tests)
  function all() { return state().recs.slice(); }
  function get(id) { var s = state(); for (var i = 0; i < s.recs.length; i++) if (s.recs[i].id === id) return s.recs[i]; return null; }
  // only these can be changed by the person who owns the sighting
  var OWNER_FIELDS = ["species", "date", "time", "loc", "privacy", "count", "cond", "behaviour", "habitat", "weather", "size", "conf", "notes"];
  function create(data, photos) {
    var s = state(), r = norm(Object.assign({}, data, { id: null, legacy: null, idHistory: null, audit: [{ at: now(), what: "Sighting recorded" }], createdAt: now(), updatedAt: now(), photos: 0 }));
    if (photos && photos.length) { if (setPhotos(r.id, photos)) r.photos = Math.min(MAX_PHOTOS, photos.length); else r.photoFail = true; }
    var fail = r.photoFail; delete r.photoFail;
    s.recs.push(r);
    if (!persist()) { s.recs.pop(); setPhotos(r.id, []); return { ok: false, why: "storage" }; }
    return { ok: true, rec: r, photoFail: !!fail };
  }
  function update(id, patch, why) {
    var r = get(id); if (!r) return { ok: false, why: "missing" };
    var refused = Object.keys(patch || {}).filter(function (k) { return OWNER_FIELDS.indexOf(k) < 0; });
    var next = Object.assign({}, r);
    OWNER_FIELDS.forEach(function (k) { if (patch && k in patch) next[k] = patch[k]; });
    var n = norm(next);
    var what = [];
    if (n.species !== r.species) { n.idHistory = r.idHistory.concat([{ species: n.species, name: n.species ? n.name : "Unknown snake", at: now(), why: String(why || "Identification changed").slice(0, 200) }]); what.push("Identification changed to " + (n.species ? n.name : "Unknown snake")); }
    if (n.privacy !== r.privacy) what.push("Privacy: " + PRIV_L[n.privacy]);
    if (!what.length) what.push("Edited");
    n.audit = r.audit.concat(what.map(function (w) { return { at: now(), what: w }; })).slice(-40);
    n.id = r.id; n.createdAt = r.createdAt; n.updatedAt = now(); n.edited = true; n.legacy = r.legacy; n.photos = r.photos; n.owner = r.owner;
    var s = state(), at = s.recs.indexOf(r); s.recs[at] = n;
    if (!persist()) { s.recs[at] = r; return { ok: false, why: "storage" }; }
    return { ok: true, rec: n, refused: refused };
  }
  function setRecPhotos(id, arr) {
    var r = get(id); if (!r) return false;
    if (!setPhotos(id, arr)) return false;
    r.photos = Math.min(MAX_PHOTOS, arr.length); r.updatedAt = now(); r.edited = true; r.audit.push({ at: now(), what: arr.length ? "Photos: " + arr.length : "Photos removed" }); persist(); return true;
  }
  function remove(id) {
    var s = state(), r = get(id); if (!r) return null;
    var ph = photosOf(id);
    s.recs.splice(s.recs.indexOf(r), 1); s.del[id] = now(); if (r.legacy) s.tomb[r.legacy] = now();
    setPhotos(id, []); favDrop("rec:" + id); persist();
    return function undo() { delete s.del[id]; if (r.legacy) delete s.tomb[r.legacy]; s.recs.push(r); if (ph.length) setPhotos(id, ph); persist(); };
  }
  // (the account sync joins two devices' journals with window.SL_SJ_MERGE - in snakelist-synced.html script#sl-sj-boot)

  // ---- favourites: snakes (sl-favs, shared with Want to see) and sightings (sl-sj-favs)
  function favs() { var a = jget(FKEY, []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string"; }) : []; }
  function isFavS(k) { return favs().indexOf(k) >= 0; }
  function favToggle(k, meta) {
    var a = favs(), i = a.indexOf(k), m = jget(FMETA, {}) || {};
    if (i >= 0) { a.splice(i, 1); delete m[k]; } else { a.unshift(k); if (meta) m[k] = meta; }
    lsSet(FKEY, JSON.stringify(a)); lsSet(FMETA, Object.keys(m).length ? JSON.stringify(m) : null);
    try { W.dispatchEvent(new Event("sl-sj-favs")); } catch (e) {}
    return i < 0;
  }
  function favDrop(k) { if (isFavS(k)) favToggle(k); }

  // ---- numbers (for the journal, achievements and the profile)
  function stats() {
    var R = state().recs, spc = {}, ctry = {}, hab = {}, o = { total: R.length, species: 0, countries: 0, withPhoto: 0, needsId: 0, unverified: 0, photoSupported: 0, verified: 0, habitats: 0, publicCount: 0, outsideRange: 0, firstDate: "", lastDate: "", mostObserved: null };
    R.forEach(function (r) {
      if (r.species) spc[r.species] = (spc[r.species] || 0) + 1;
      if (r.loc.country) ctry[r.loc.country] = 1;
      if (r.habitat) hab[r.habitat] = 1;
      if (r.photos) o.withPhoto++;
      var s = statusOf(r); if (s === "needs-id") o.needsId++; else if (s === "photo") o.photoSupported++; else o.unverified++;
      if (r.privacy !== "private") o.publicCount++;
      if (r.flags.length) o.outsideRange++;
      if (r.date.iso) { if (!o.firstDate || r.date.iso < o.firstDate) o.firstDate = r.date.iso; if (!o.lastDate || r.date.iso > o.lastDate) o.lastDate = r.date.iso; }
    });
    o.species = Object.keys(spc).length; o.countries = Object.keys(ctry).length; o.habitats = Object.keys(hab).length;
    var best = Object.keys(spc).sort(function (a, b) { return spc[b] - spc[a]; })[0];
    if (best && spc[best] > 0) o.mostObserved = { species: best, name: (sp(best) || {}).name || best, count: spc[best] };
    o.countryList = Object.keys(ctry).sort();
    return o;
  }
  W.SL_SIGHT_STATS = function () { return stats(); };

  // ------------------------------------------------------------------ dates
  function dateLabel(d) {
    if (!d || !d.iso) return "Date unknown";
    var p = d.iso.split("-").map(Number);
    try {
      if (p.length === 3) return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
      if (p.length === 2) return new Date(p[0], p[1] - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    } catch (e) {}
    return String(p[0]);
  }
  function todayIso(off) { var d = new Date(now() - (off || 0) * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function when(ts) { try { return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }

  // ------------------------------------------------------------------ UI: the inner tabs
  var root = null, sub = "journal", host = null;
  // the three sections (#sj-nav) and My Sightings' chips (#sj-subnav)
  var SUBS = ["journal", "map", "favs", "seen", "community", "discovered"], MINE = ["journal", "map", "favs", "seen"], SECS = ["mine", "community", "discovered"];
  function secOf(s) { return MINE.indexOf(s) >= 0 ? "mine" : s; }
  function show(which, how) {
    host = D.getElementById("sj-host"); root = D.getElementById("sj-root");
    if (!root) return;
    if (which === "mine") which = lsGet("sl-sj-mine") || "journal";
    if (SUBS.indexOf(which) >= 0) sub = which;
    if (sub !== "map") fromMap = false;
    if (!(how && how.pop)) setUrl(sub, !!(how && how.push));
    lsSet(SUBKEY, sub); if (MINE.indexOf(sub) >= 0) lsSet("sl-sj-mine", sub);
    var de = D.documentElement, sec = secOf(sub);
    SUBS.forEach(function (s) { de.classList.toggle("sj-sub-" + s, s === sub); });
    de.classList.toggle("sj-panel", sub !== "seen");
    [].forEach.call(D.querySelectorAll("#sj-nav [data-sec]"), function (b) { var on = b.getAttribute("data-sec") === sec; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    [].forEach.call(D.querySelectorAll("#sj-subnav [data-sub]"), function (b) { var on = b.getAttribute("data-sub") === sub; b.setAttribute("aria-pressed", String(on)); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    var sn = D.getElementById("sj-subnav"); if (sn) sn.hidden = sec !== "mine";
    if (sub === "seen") { root.innerHTML = ""; root.hidden = true; if (W.SL_REFRESH) W.SL_REFRESH(); return; }
    root.hidden = false;
    render();
  }
  // v6.98: ?tab=sightings&sj=<part> - Back / Forward step through the parts of Sightings you opened (only your own taps
  // add a step; arriving on the tab only names the part). The tab's own Back handling is in snakelist-synced.html.
  function urlSub() { try { return new URLSearchParams(location.search).get("sj") || ""; } catch (e) { return ""; } }
  function setUrl(s, push) {
    try {
      var u = new URL(location.href); if (u.searchParams.get("tab") !== "sightings" || u.searchParams.get("sj") === s) return;
      u.searchParams.set("sj", s);
      history[push ? "pushState" : "replaceState"]({ slTab: "sightings", slSj: s, slFromMap: !push && history.state && history.state.slFromMap ? 1 : undefined }, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  W.addEventListener("popstate", function () {
    if (!D.documentElement.classList.contains("sl-in-sightings")) return;
    var s = urlSub(); if (s && SUBS.indexOf(s) >= 0 && s !== sub) show(s, { pop: true });
  });
  // from the main map (its Sightings view): the sightings map, on the same map at the same place
  var fromMap = false;
  function goSightingsMap() {
    try {
      var u = new URL(location.href); ["map", "f", "hab", "type", "fam", "q", "tab", "sj"].forEach(function (k) { u.searchParams.delete(k); });
      u.searchParams.set("tab", "sightings"); u.searchParams.set("sj", "map");
      history.pushState({ slTab: "sightings", slSj: "map", slFromMap: 1 }, "", u.pathname + u.search + u.hash);
    } catch (e) {}
    lsSet(SUBKEY, "map"); lsSet("sl-sj-mine", "map");
    var t = D.getElementById("tab-sightings"); if (t && !D.documentElement.classList.contains("sl-in-sightings")) t.click();
    fromMap = true; show("map", { pop: true });
    // (the tab change scrolls the page itself first): then the map in view
    [0, 250, 700].forEach(function (ms) { setTimeout(function () { var f = D.querySelector("#sj-root .sj-frommap") || D.getElementById("sj-big-map"); if (f && fromMap) try { f.scrollIntoView({ block: "start" }); } catch (e) {} }, ms); });
  }
  function backToMap() {
    if (history.state && history.state.slFromMap) { try { history.back(); return; } catch (e) {} }
    var t = D.getElementById("tab-map"); if (t) t.click();
  }
  function render() {
    if (!root) return;
    smRelease("map"); // (a view about to be drawn again gives the map back first)
    if (sub === "journal") renderJournal();
    else if (sub === "map") renderMap();
    else if (sub === "favs") renderFavs();
    else if (sub === "community" || sub === "discovered") renderComm();
  }
  // Community Sightings / Species Discovered: sightings/community.js, loaded the first time
  var commP = null;
  function loadComm() {
    if (W.SL_SJC) return Promise.resolve(W.SL_SJC);
    if (commP) return commP;
    commP = new Promise(function (res, rej) {
      var sc = D.createElement("script"); sc.src = "sightings/community.js?v=" + CV; sc.async = true;
      sc.onload = function () { W.SL_SJC ? res(W.SL_SJC) : rej(new Error("community")); };
      sc.onerror = function () { commP = null; sc.remove(); rej(new Error("community")); };
      D.head.appendChild(sc);
    });
    return commP;
  }
  function renderComm() {
    var want = sub;
    if (!W.SL_SJC) root.innerHTML = '<div class="sj-wrap"><p class="sjc-loading" role="status">Loading…</p></div>';
    loadComm().then(function (C) { if (sub === want && root && !root.hidden) C.render(root, want); }, function () {
      if (sub === want) root.innerHTML = '<div class="sj-wrap"><p class="sj-none">This part of Sightings couldn\'t load - check your connection and try again.</p></div>';
    });
  }
  function rerenderIfOpen() { if (root && !root.hidden && D.documentElement.classList.contains("sl-in-sightings")) render(); }

  // ------------------------------------------------------------------ My Sightings (the journal)
  var jf = { status: "all", q: "", sort: "new", view: "" };
  // v6.98: the journal as cards (big photos) or as a list (a small photo, the snake, when, where, status, Edit / Delete);
  // a phone starts with the list
  function jview() { if (!jf.view) jf.view = lsGet("sl-sj-jview") === "cards" || lsGet("sl-sj-jview") === "list" ? lsGet("sl-sj-jview") : (W.innerWidth < 600 ? "list" : "cards"); return jf.view; }
  function chip(cls, text, icon) { return '<span class="sj-chip ' + cls + '">' + (icon || "") + esc(text) + "</span>"; }
  function statusChip(r) { var s = statusOf(r); return chip("st-" + s, STATUS[s].label); }
  function privChip(r) { return r.privacy === "private" ? chip("pv", "Private", IC.lock) : chip("pb", r.privacy === "public-exact" ? "Public · precise" : "Public · approx.", IC.globe); }
  function photoStyle(r) {
    var ph = r.photos ? photosOf(r.id)[0] : "";
    if (ph) return { cls: "own", style: "background-image:url('" + ph.replace(/'/g, "%27") + "')" };
    if (r.legacy) { var sp0 = speciesPhoto(r.species); if (sp0) return { cls: "own sp", style: "background-image:url('" + sp0.replace(/'/g, "%27") + "')" }; }
    if (r.species && tile(r.species)) return { cls: "tile", style: tile(r.species) };
    return { cls: "none", style: "" };
  }
  function cardHTML(r) {
    var p = photoStyle(r), place = r.loc.text || r.loc.country || "Place not recorded";
    return '<article class="sj-card" data-id="' + esc(r.id) + '">' +
      '<button type="button" class="sj-card-open" data-act="open" data-id="' + esc(r.id) + '" aria-label="Open your sighting of ' + esc(r.species ? r.name : "an unknown snake") + '">' +
      '<span class="sj-ph ' + p.cls + '" style="' + p.style + '">' + (p.cls === "none" ? '<span class="sj-ph-q">?</span>' : "") + (p.cls === "tile" ? '<span class="sj-ph-tag">Species photo</span>' : p.cls === "own sp" ? '<span class="sj-ph-tag">Your photo of this snake</span>' : "") + "</span>" +
      '<span class="sj-cb"><span class="sj-src">SnakeList observation</span><span class="sj-name">' + esc(r.species ? r.name : "Unknown snake") + "</span>" + (r.species && r.sci && r.sci !== r.name ? '<i class="sj-sci">' + esc(r.sci) + "</i>" : "") +
      '<span class="sj-meta">' + IC.cal + "<span>" + esc(dateLabel(r.date)) + (r.time ? " · " + esc(r.time) : "") + "</span></span>" +
      '<span class="sj-meta">' + IC.pin + "<span>" + esc((r.loc.approx ? "≈ " : "") + place) + "</span></span>" +
      (r.notes ? '<span class="sj-notes">' + esc(r.notes.slice(0, 110)) + (r.notes.length > 110 ? "…" : "") + "</span>" : "") +
      '<span class="sj-chips">' + statusChip(r) + privChip(r) + (r.flags.indexOf("outside-range") >= 0 ? chip("fl", "Outside listed range") : "") + (r.cond === "dead" ? chip("g", "Found dead") : "") + "</span></span></button>" +
      '<span class="sj-card-acts"><button type="button" class="sj-btn sj-sm" data-act="edit" data-id="' + esc(r.id) + '" aria-label="Edit your sighting of ' + esc(r.species ? r.name : "an unknown snake") + '">Edit</button>' +
      '<button type="button" class="sj-btn sj-sm sj-danger" data-act="del" data-id="' + esc(r.id) + '" aria-label="Delete your sighting of ' + esc(r.species ? r.name : "an unknown snake") + '">Delete</button></span>' +
      heartBtn("rec:" + r.id, r.species ? r.name : "this sighting") + "</article>";
  }
  function heartBtn(k, label) { var on = isFavS(k); return '<button type="button" class="sj-heart' + (on ? " on" : "") + '" data-act="fav" data-fav="' + esc(k) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Remove " : "Add ") + esc(label) + (on ? " from" : " to") + ' favourite sightings">' + IC.heart + "</button>"; }
  function filtered() {
    var q = jf.q.trim().toLowerCase();
    return all().filter(function (r) {
      var s = statusOf(r);
      if (jf.status === "needs-id" && s !== "needs-id") return false;
      if (jf.status === "photo" && s !== "photo") return false;
      if (jf.status === "unverified" && s !== "unverified") return false;
      if (jf.status === "private" && r.privacy !== "private") return false;
      if (jf.status === "public" && r.privacy === "private") return false;
      if (q && (r.name + " " + r.sci + " " + r.loc.text + " " + r.loc.country + " " + r.notes + " " + (r.species ? "" : "unknown")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      if (jf.sort === "old") return (a.date.iso || "9999").localeCompare(b.date.iso || "9999") || a.createdAt - b.createdAt;
      if (jf.sort === "name") return (a.name || "~").localeCompare(b.name || "~");
      return (b.date.iso || "").localeCompare(a.date.iso || "") || b.createdAt - a.createdAt;
    });
  }
  function renderJournal() {
    importLegacy();
    var S = stats(), R = all();
    var seenOnly = 0; try { var g = grid(); if (g) { var withRec = {}; R.forEach(function (r) { withRec[r.species] = 1; }); [].forEach.call(g.querySelectorAll(".card.done"), function (c) { if (!withRec[c.getAttribute("data-id")]) seenOnly++; }); } } catch (e) {}
    var h = '<div class="sj-wrap sj-journal">' +
      '<header class="sj-head"><div class="sj-head-t"><h2 class="sj-h">My field journal</h2><p class="sj-lead">Every snake you find, in one place. Your sightings are <b>private</b> unless you choose otherwise - no iNaturalist account, photo or expert check needed.</p></div>' +
      '<button type="button" class="sj-btn sj-primary sj-add" data-act="add">' + IC.plus + "Add sighting</button></header>";
    if (!R.length) {
      h += '<div class="sj-empty">' + IC.snake + "<h3>No sightings yet</h3><p>Seen a snake - in the wild, in your garden, on a walk? Add it here with when and roughly where. A photo is nice, but you don't need one.</p>" +
        '<button type="button" class="sj-btn sj-primary" data-act="add">' + IC.plus + "Add your first sighting</button></div>";
    } else {
      var tiles = [[S.total, S.total === 1 ? "Sighting" : "Sightings"], [S.species, S.species === 1 ? "Species" : "Species"], [S.countries, S.countries === 1 ? "Country" : "Countries"], [S.withPhoto, "With photos"], [S.needsId, "Need an ID"]];
      h += '<div class="sj-stats">' + tiles.map(function (t) { return '<div class="sj-stat"><b>' + Number(t[0]).toLocaleString() + "</b><span>" + t[1] + "</span></div>"; }).join("") + "</div>";
      var recent = R.slice().sort(function (a, b) { return b.createdAt - a.createdAt; })[0];
      h += '<p class="sj-facts">' + (S.mostObserved && S.mostObserved.count > 1 ? "<span>Most observed <b>" + esc(S.mostObserved.name) + "</b> (" + S.mostObserved.count + ")</span>" : "") +
        (recent ? "<span>Latest added <b>" + esc(recent.species ? recent.name : "Unknown snake") + "</b></span>" : "") +
        (S.countryList.length ? "<span>Countries <b>" + esc(S.countryList.slice(0, 4).join(", ")) + (S.countryList.length > 4 ? " +" + (S.countryList.length - 4) : "") + "</b></span>" : "") +
        "<span>Status <b>" + S.unverified + "</b> unverified · <b>" + S.photoSupported + "</b> photo-supported · <b>" + S.needsId + "</b> needs ID<span class=\"sj-narrow\"> · <b>" + S.withPhoto + "</b> with photos</span></span></p>"; // (v6.99: phones show 3 tiles; the other two are here)
      h += '<section class="sj-mapcard sj-mapcard-s" aria-label="Your sightings on the map"><div class="sj-mapcard-h"><h3>' + IC.map + 'Your sightings on the map</h3><button type="button" class="sj-btn" data-sub-go="map">Open the map</button></div><p class="sj-maphint" id="sj-mini-hint"></p></section>';
      var F = [["all", "All"], ["unverified", "Unverified"], ["photo", "Photo-supported"], ["needs-id", "Needs ID"], ["private", "Private"], ["public", "Public"]];
      h += '<div class="sj-tools"><div class="sj-seg" role="group" aria-label="Show">' + F.map(function (f) { return '<button type="button" data-jf="' + f[0] + '" aria-pressed="' + (jf.status === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
        '<div class="sj-tools-r"><label class="sj-search">' + IC.search + '<input type="search" id="sj-q" placeholder="Search your journal" aria-label="Search your journal" value="' + esc(jf.q) + '"></label>' +
        '<select id="sj-sort" aria-label="Sort"><option value="new"' + (jf.sort === "new" ? " selected" : "") + '>Newest first</option><option value="old"' + (jf.sort === "old" ? " selected" : "") + '>Oldest first</option><option value="name"' + (jf.sort === "name" ? " selected" : "") + ">By name</option></select>" +
        '<div class="sj-seg sj-jv" role="group" aria-label="Show as"><button type="button" data-jv="list" aria-pressed="' + (jview() === "list") + '">List</button><button type="button" data-jv="cards" aria-pressed="' + (jview() === "cards") + '">Cards</button></div></div></div>';
      h += '<div class="sj-gallery' + (jview() === "list" ? " sj-list" : "") + '" id="sj-gallery"></div>';
    }
    if (seenOnly) h += '<p class="sj-seenhint">You also marked <b>' + seenOnly + "</b> snake" + (seenOnly === 1 ? "" : "s") + ' Seen without adding when or where. <button type="button" class="sj-link" data-sub-go="seen">Open your Seen list</button></p>';
    h += helpHTML() + "</div>";
    root.innerHTML = h;
    if (R.length) { paintGallery(); miniMap(); }
  }
  function paintGallery() {
    var gEl = D.getElementById("sj-gallery"); if (!gEl) return;
    var L = filtered();
    gEl.innerHTML = L.length ? L.map(cardHTML).join("") : '<p class="sj-none">No sightings match' + (jf.q ? " “" + esc(jf.q) + "”" : " this filter") + ".</p>";
  }
  function helpHTML() {
    return '<details class="sj-help"><summary>How sightings work</summary><div class="sj-help-b">' +
      "<p><b>What is a sighting?</b> A record of a snake you found: which snake (or \"Unknown snake\"), when, and roughly where. Add as much or as little as you like.</p>" +
      "<p><b>Adding one.</b> Press <i>Add sighting</i>. Pick the snake, the date (exact, month, year or \"don't know\") and the place - your location, a tap on the map, a place you search for, or just a few words.</p>" +
      "<p><b>Privacy.</b> New sightings are <b>Private</b>: only you see them, on your devices. A Public sighting is shared only if you also switch on <i>Share my collection</i> (Community Sightings &gt; Sharing settings) - and then others see only the snake, the country (and region, unless Extra-safe is on) and the month: never the exact place, the time or your notes. Photos have their hidden GPS and camera data removed and are shared only if you choose.</p>" +
      "<p><b>Statuses.</b> <i>Unverified</i>: your own record, not checked. <i>Photo-supported</i>: it has a photo (supporting evidence, not proof). <i>Needs ID</i>: you're not sure which snake. <i>Verified</i>: only a SnakeList reviewer can give it, never the person who posted it.</p>" +
      "<p><b>SnakeList vs iNaturalist.</b> <i>SnakeList observations</i> are the ones you add here. <i>iNaturalist observations</i> come from iNaturalist, with the photographer's credit, a link to the original and iNaturalist's own grade (Research Grade, Needs ID, Casual) - that grade is iNaturalist's, not a SnakeList verification. SnakeList never sends your sightings to iNaturalist.</p>" +
      "<p><b>Range maps.</b> Sightings never change a species' range on SnakeList. One far outside its known countries gets an \"Outside listed range\" note so it can be checked.</p>" +
      "<p><b>Safety.</b> Never touch or go close to a snake to get a photo - a zoomed photo from a safe distance is plenty.</p></div></details>";
  }

  // ------------------------------------------------------------------ the map: ONE map for all of SnakeList (v6.98)
  // Eduardo: "one shared map system with two views". The Map tab's own map (#globe-stage - the canvas map with its zoom
  // buttons, its colours and the place it is showing) is LENT to the Sightings views - the sightings map, the location
  // picker of Add sighting - and goes back to the Map tab afterwards. It is the same map, so the place you were looking
  // at comes along both ways. (Before, Sightings drew its own second map from species/world.svg.)
  // Your sightings are drawn over it as buttons (.sj-pins): on the sightings map, and on the main map while its Sightings
  // view is on. The map's own code gives: SL_MAP_LL (screen -> lon/lat), SL_MAP_CAM (the camera), SL_MAP_RELAYOUT,
  // SL_MAP_SIZE_HOOK (the height a view wants) and SL_MAP_BORROW_TAP (a tap belongs to the view, not a country pick).
  var SM = { stack: [], home: null, pinsEl: null, key: "", pts: null, open: null };
  function smStage() { return SM.st || (SM.st = D.getElementById("globe-stage")); } // (kept: while lent inside a closing panel it is out of the page)
  function smOk() { return !!(smStage() && W.SL_MAP_LL && W.SL_MAP_CAM && W.SL_MAP_RELAYOUT); }
  function smTop() { for (var i = SM.stack.length - 1; i >= 0; i--) { if (SM.stack[i].box.isConnected) return SM.stack[i]; SM.stack.splice(i, 1); } return null; }
  function smPlace() {
    var st = smStage(); if (!st) return;
    if (!SM.home) SM.home = { p: st.parentNode, n: st.nextSibling };
    var top = smTop();
    if (top) {
      if (st.classList.contains("full")) { var gf = D.getElementById("globe-full"); if (gf) gf.click(); }
      try { if (W.SL_MAP3D && W.SL_MAP3D.on && W.SL_MAP3D.on() && W.SL_MAP3D.set) W.SL_MAP3D.set(false); } catch (e) {}
      if (st.parentNode !== top.box) top.box.insertBefore(st, top.box.firstChild);
      st.classList.add("sj-lent"); st.setAttribute("data-sj-view", top.view);
    } else {
      st.classList.remove("sj-lent"); st.removeAttribute("data-sj-view");
      if (st.parentNode !== SM.home.p) SM.home.p.insertBefore(st, SM.home.n && SM.home.n.parentNode === SM.home.p ? SM.home.n : null);
    }
    W.SL_MAP_SIZE_HOOK = top ? top.size : null;
    W.SL_MAP_BORROW_TAP = top ? top.tap : null;
    SM.key = ""; smPins();
    try { W.SL_MAP_RELAYOUT(); } catch (e) {}
  }
  // the map built and drawn at least once (it is built the first time it is wanted)
  function smReady(fn, tries) {
    if (W.SL_MAP_GEO_DONE) { setTimeout(fn, 60); return; }
    if ((tries || 0) > 300) return;
    setTimeout(function () { smReady(fn, (tries || 0) + 1); }, 200);
  }
  // box: where the map goes; o: { view: "map" | "pick", size(w, h) -> height, tap(mx, my) -> true, pts() -> points, open(list), keepCam }
  function smLend(box, o) {
    if (!smOk()) return null;
    var h = { box: box, view: o.view, size: o.size, tap: o.tap || function () { return true; }, pts: o.pts || function () { return []; }, open: o.open || function () {}, done: false,
      cam: o.keepCam ? W.SL_MAP_CAM.get() : null };
    box.classList.add("sj-mapbox", "sj-shared");
    SM.stack.push(h); smPlace();
    h.release = function () {
      if (h.done) return; h.done = true;
      var i = SM.stack.indexOf(h); if (i >= 0) SM.stack.splice(i, 1);
      if (h.cam) try { W.SL_MAP_CAM.set(h.cam, 0); } catch (e) {} // (the picker never moves the main map)
      smPlace();
    };
    h.redraw = function () { SM.key = ""; smPins(); };
    h.centre = function (lat, lng, z) { smReady(function () { if (!h.done) W.SL_MAP_CAM.centre(lng, lat, z || 6, 0); }); };
    h.zoomTo = function (P) {
      if (!P.length || !W.SL_FLY_BOX) return;
      var la = P.map(function (p) { return p.lat; }), ln = P.map(function (p) { return p.lng; });
      var s = Math.min.apply(null, la), n = Math.max.apply(null, la), w = Math.min.apply(null, ln), e = Math.max.apply(null, ln), pad = Math.max(3, (e - w) * 0.25, (n - s) * 0.25);
      smReady(function () { if (!h.done) { W.SL_FLY_BOX(Math.max(-180, w - pad), Math.min(180, e + pad), Math.max(-80, s - pad), Math.min(84, n + pad)); h.redraw(); } });
    };
    smReady(function () { if (!h.done) { try { W.SL_MAP_RELAYOUT(); } catch (e) {} h.redraw(); } });
    return h;
  }
  function smRelease(view) { SM.stack.slice().forEach(function (h) { if (!view || h.view === view) h.release(); }); }
  // the projection, read off the map itself: lon/lat -> screen point on the map's canvas
  function smProj() {
    if (!W.SL_MAP_LL) return null;
    var a = W.SL_MAP_LL(0, 0), b = W.SL_MAP_LL(1000, 1000); if (!a || !b || b[0] === a[0] || b[1] === a[1]) return null;
    var bw = 360 * 1000 / (b[0] - a[0]), bh = 180 * 1000 / (a[1] - b[1]);
    return { x0: -(a[0] + 180) / 360 * bw, y0: -(90 - a[1]) / 180 * bh, w: bw, h: bh };
  }
  // which points show now: the top view's, or (the map at home in the Map tab with its Sightings view on) your own sightings
  function smWhich() {
    var top = smTop(), st = smStage();
    if (top) return { pts: top.pts(), open: top.open };
    var sg = D.getElementById("sg-toggle");
    if (st && sg && sg.getAttribute("aria-pressed") === "true" && D.body.classList.contains("tab-map")) return { pts: mapPoints(), open: function (L) { if (L.length === 1) openDetail(L[0].id); else if (L.length) popList(st, L); } };
    return null;
  }
  var smRaf = 0;
  function smPins() { if (!smRaf) smRaf = requestAnimationFrame(function () { smRaf = 0; smPaint(); }); }
  function smPaint() {
    var st = smStage(); if (!st) return;
    var el = SM.pinsEl;
    if (!el) {
      el = SM.pinsEl = D.createElement("div"); el.className = "sj-pins"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Your sightings on the map");
      el.innerHTML = '<div class="sj-pins-in"></div>';
      el.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ck]"); if (!b || !SM.open) return;
        var c = SM.clusters && SM.clusters[+b.getAttribute("data-ck")]; if (c) SM.open(c.l);
      });
      ["pointerdown", "pointerup", "dblclick", "wheel"].forEach(function (t) { el.addEventListener(t, function (e) { if (e.target.closest("[data-ck]")) e.stopPropagation(); }, { passive: true }); });
    }
    if (el.parentNode !== st) st.appendChild(el);
    var w = smWhich(), cv = D.getElementById("globe"), pr = smProj(), three = W.SL_MAP3D && W.SL_MAP3D.on && W.SL_MAP3D.on();
    if (!w || !pr || !cv || three || !W.SL_MAP_GEO_DONE) { el.hidden = true; SM.key = ""; return; }
    el.hidden = false; SM.open = w.open;
    var inner = el.firstChild, P = w.pts, cell = 30;
    el.style.left = cv.offsetLeft + "px"; el.style.top = cv.offsetTop + "px"; el.style.width = cv.clientWidth + "px"; el.style.height = cv.clientHeight + "px";
    // grouped in the world's own pixels, so a drag only slides them (they are only made again after a zoom)
    var key = Math.round(pr.w) + "|" + P.length + "|" + P.map(function (p) { return p.key; }).join(",").length;
    if (key !== SM.key) {
      SM.key = key;
      var cl = {}, order = [];
      P.forEach(function (p) {
        var X = (p.lng + 180) / 360 * pr.w, Y = (90 - p.lat) / 180 * pr.h, k = Math.floor(X / cell) + ":" + Math.floor(Y / cell);
        if (!cl[k]) { cl[k] = { x: 0, y: 0, l: [] }; order.push(k); }
        cl[k].x += X; cl[k].y += Y; cl[k].l.push(p);
      });
      SM.clusters = order.map(function (k) { var c = cl[k]; c.x /= c.l.length; c.y /= c.l.length; return c; });
      inner.innerHTML = SM.clusters.map(function (c, i) {
        var n = c.l.length, sl = c.l.filter(function (p) { return p.kind === "sl"; }).length, pos = "left:" + c.x.toFixed(1) + "px;top:" + c.y.toFixed(1) + "px";
        if (n === 1) {
          var p = c.l[0];
          if (p.kind === "pick") return '<span class="sj-mk pick" style="' + pos + '" aria-hidden="true"></span>';
          return '<button type="button" class="sj-mk ' + (p.kind === "sl" ? "sl" : "in") + (p.status === "needs-id" ? " nid" : "") + '" data-ck="' + i + '" style="' + pos + '" aria-label="' + esc(p.name + (p.kind === "sl" ? ", your sighting" : ", iNaturalist observation")) + '"></button>';
        }
        return '<button type="button" class="sj-cl ' + (sl === n ? "sl" : sl ? "mix" : "in") + '" data-ck="' + i + '" style="' + pos + '" aria-label="' + n + ' sightings here - show them"><span>' + n + "</span></button>";
      }).join("");
    }
    inner.style.transform = "translate(" + pr.x0.toFixed(1) + "px," + pr.y0.toFixed(1) + "px)";
  }
  // every time the map draws (a drag, a zoom): the pins follow
  (function () { var prev = W.SL_MAP_DREW; W.SL_MAP_DREW = function () { if (prev) try { prev(); } catch (e) {} if (SM.pinsEl || smWhich()) smPins(); if (!bcT) bcT = setTimeout(function () { bcT = 0; bridgeCount(); }, 250); }; })();
  // the sightings map in a Sightings view. box: an element; pts(): [{ key, lat, lng, kind: "sl" | "inat", ... }]; onOpen(list)
  function worldMap(box, pts, onOpen) {
    var h = smLend(box, { view: "map", pts: pts, open: onOpen,
      size: function (w) { return Math.round(Math.max(280, Math.min(W.innerHeight * (w < 700 ? 0.6 : 0.66), w < 700 ? w * 1.4 : 620))); },
      tap: function () { return true; } }); // (a tap between the pins does nothing here: no country panels in Sightings)
    if (!h) { box.innerHTML = '<p class="sj-mapfail">The map isn\'t available here.</p>'; return Promise.reject(0); }
    return Promise.resolve(h);
  }
  // a place typed as words ("Accra, Ghana"): the town's spot from SnakeList's list of cities - only to draw it on YOUR map
  // (never saved as the sighting's position, never used for anything public)
  var GUESS = {};
  function guessLL(r) {
    if (r.loc.lat != null || !r.loc.text) return null;
    var k = r.loc.text + "|" + r.loc.country; if (k in GUESS) return GUESS[k];
    var first = r.loc.text.replace(/^≈\s*/, "").split(",")[0].trim().toLowerCase(), hit = null;
    [W.SL_CITIES || [], W.SL_CITIES_MORE || []].some(function (list) {
      for (var i = 0; i < list.length; i++) { var c = list[i]; if (String(c[0]).toLowerCase() === first && (!r.loc.country || c[1] === r.loc.country)) { hit = [c[2], c[3]]; return true; } }
      return false;
    });
    return (GUESS[k] = hit);
  }
  function mapPoints(opts) {
    var out = [];
    all().forEach(function (r) {
      var ll = r.loc.lat != null ? [r.loc.lat, r.loc.lng] : opts && opts.exactOnly ? null : guessLL(r); if (!ll) return;
      if (opts && opts.publicOnly && r.privacy === "private") return;
      out.push({ key: "rec:" + r.id, id: r.id, lat: ll[0], lng: ll[1], guess: r.loc.lat == null, kind: "sl", species: r.species, name: r.species ? r.name : "Unknown snake", status: statusOf(r), privacy: r.privacy, rec: r });
    });
    return out;
  }
  // v6.98: the journal no longer draws a second small map - it says how many of your sightings have a spot, and its
  // button opens the sightings map (the one shared map)
  function miniMap() {
    var hint = D.getElementById("sj-mini-hint"); if (!hint) return;
    var P = mapPoints(), noLL = all().length - P.length, nG = P.filter(function (p) { return p.guess; }).length;
    hint.textContent = (P.length ? P.length + " of your sightings can go on the map" + (nG ? " (" + nG + " placed by their town's name)" : "") : "None of your sightings has a map position yet") + (noLL ? " · " + noLL + " with a place name only - add a spot with Edit > Pick on map" : "") + ". Only you can see them.";
  }
  function popList(box, L) {
    var old = box.querySelector(".sj-pop"); if (old) old.remove();
    var el = D.createElement("div"); el.className = "sj-pop";
    el.innerHTML = '<button type="button" class="sj-pop-x" aria-label="Close">' + IC.x + "</button>" + L.slice(0, 30).map(function (p) { return popRow(p); }).join("") + (L.length > 30 ? '<p class="sj-muted">+' + (L.length - 30) + " more - zoom in</p>" : "");
    box.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target.closest(".sj-pop-x")) { el.remove(); return; }
      var b = e.target.closest("[data-open]"); if (!b) return;
      var k = b.getAttribute("data-open");
      if (k.indexOf("rec:") === 0) openDetail(k.slice(4)); else openInat(k.slice(5));
    });
    el.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    el.addEventListener("pointerup", function (e) { e.stopPropagation(); });
  }
  function popRow(p) {
    if (p.kind === "sl") { var r = p.rec, ph = photoStyle(r); return '<button type="button" class="sj-pop-row" data-open="' + esc(p.key) + '"><span class="sj-pop-ph ' + ph.cls + '" style="' + ph.style + '"></span><span><b>' + esc(p.name) + '</b><small><span class="sj-dot sl"></span>SnakeList observation · ' + esc(dateLabel(r.date)) + " · " + esc(STATUS[statusOf(r)].label) + (r.privacy === "private" ? " · private" : "") + (p.guess ? " · placed by town name" : "") + "</small></span></button>"; }
    var o = p.obs;
    return '<button type="button" class="sj-pop-row" data-open="' + esc(p.key) + '"><span class="sj-pop-ph" style="' + (o.photo && licOk(o.license) ? "background-image:url('" + esc(o.photo) + "')" : "") + '"></span><span><b>' + esc(o.name) + '</b><small><span class="sj-dot in"></span>iNaturalist observation · ' + esc(o.date || "date unknown") + " · iNaturalist: " + esc(GRADE[o.grade] || o.grade) + "</small></span></button>";
  }

  // ------------------------------------------------------------------ the Map tab: SnakeList + iNaturalist
  var GRADE = { research: "Research Grade", needs_id: "Needs ID", casual: "Casual" };
  var mf = { src: "all", st: "any", grade: "any", q: "" }, INATS = null, inatState = "", inatErr = "";
  function inatLoad(force) {
    if (INATS && !force) return Promise.resolve(INATS);
    // (cached 30 minutes - one request per visit, well inside iNaturalist's 1 request a second. "sl-sj-inat2": the licence rule's
    // version - an older cache could hold photos that are not CC0 / CC BY)
    try { var c = JSON.parse(sessionStorage.getItem("sl-sj-inat2") || "null"); if (c && c.t > now() - 30 * 60e3 && !force) { INATS = c.l; return Promise.resolve(INATS); } } catch (e) {}
    inatState = "loading"; inatErr = "";
    var url = INAT + "observations?taxon_id=" + SNAKES + "&geo=true&verifiable=true&order_by=observed_on&order=desc&per_page=120";
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error("iNaturalist answered " + r.status); return r.json(); }).then(function (d) {
      INATS = (d.results || []).map(inatObs).filter(Boolean); inatState = "ok";
      try { sessionStorage.setItem("sl-sj-inat2", JSON.stringify({ t: now(), l: INATS })); } catch (e) {}
      return INATS;
    }, function (e) { inatState = "fail"; inatErr = e && e.message || "network"; INATS = null; throw e; });
  }
  // Photo licence rule (Dec 2026, W.SL_LIC in the app): a photo only when ITS licence is CC0 or CC BY. The observation's own
  // licence is separate: a record that is not CC0 / CC BY (most are CC BY-NC, iNaturalist's default) gives only minimal
  // facts - species, date, grade, a coarse place (the last two parts of iNaturalist's place name), the observer's name and the
  // link back - never its notes or the full place text. Obscured / private positions are rounded to 0.1 degree (~11 km).
  function licOk(c) { c = String(c || "").toLowerCase(); return c === "cc0" || c === "cc-by"; }
  function licLabel(c) { c = String(c || "").toLowerCase(); return c === "cc0" ? "CC0 1.0" : c === "cc-by" ? "CC BY 4.0" : c ? c.toUpperCase().replace(/^CC-/, "CC ") : "All rights reserved"; }
  function photoCredit(o) { // Photo: <creator> · iNaturalist (linked) · CC BY 4.0 (its deed) · Cropped
    if (W.SL_LIC) return W.SL_LIC.html({ who: o.who || W.SL_LIC.who(o.attribution, o.user), src: "iNaturalist", url: o.url, lic: o.license, inat: true, mods: "Cropped" });
    return esc("Photo: " + (o.who || o.user || "the observer") + " · iNaturalist · " + licLabel(o.license));
  }
  function inatObs(o) {
    if (!o || !o.id) return null;
    var c = o.geojson && o.geojson.coordinates, t = o.taxon || {}, ph = (o.photos || []).filter(function (x) { return x && x.url && licOk(x.license_code); })[0] || null;
    var mine = t.name && species().filter(function (s) { return s.sci === t.name; })[0];
    var open = licOk(o.license_code), hidden = !!(o.obscured || (o.geoprivacy && o.geoprivacy !== "open") || (o.taxon_geoprivacy && o.taxon_geoprivacy !== "open"));
    var parts = String(o.place_guess || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    var rnd = function (x) { return Math.round(x * 10) / 10; }, lat = c ? +c[1] : null, lng = c ? +c[0] : null;
    if (hidden && lat != null) { lat = rnd(lat); lng = rnd(lng); }
    var by = o.user ? (o.user.name || o.user.login || "") : "";
    return { id: o.id, url: o.uri || "https://www.inaturalist.org/observations/" + o.id, name: t.preferred_common_name || t.name || "Snake", sci: t.name || "", species: mine ? mine.id : "",
      date: o.observed_on || (o.observed_on_details && o.observed_on_details.date) || "", grade: o.quality_grade || "", place: open ? o.place_guess || "" : parts.slice(-2).join(", "),
      lat: lat, lng: lng, obscured: hidden, minimal: !open, obsLicense: o.license_code || "",
      photo: ph ? ph.url.replace("/square.", "/medium.") : "", license: ph ? ph.license_code : "", attribution: ph && ph.attribution ? ph.attribution : "",
      who: ph && W.SL_LIC ? W.SL_LIC.who(ph.attribution, by) : by,
      user: o.user && o.user.login ? o.user.login : "" };
  }
  function mapList() {
    var out = [], q = mf.q.trim().toLowerCase();
    if (mf.src !== "inat" && mf.grade === "any") mapPoints().forEach(function (p) {
      if (mf.st !== "any" && p.status !== mf.st) return;
      if (q && (p.name + " " + (p.rec.sci || "") + " " + p.rec.loc.text + " " + p.rec.loc.country).toLowerCase().indexOf(q) < 0) return;
      out.push(p);
    });
    if (mf.src !== "sl" && mf.st === "any" && INATS) INATS.forEach(function (o) {
      if (o.lat == null) return;
      if (mf.grade !== "any" && o.grade !== mf.grade) return;
      if (q && (o.name + " " + o.sci + " " + o.place).toLowerCase().indexOf(q) < 0) return;
      out.push({ key: "inat:" + o.id, lat: o.lat, lng: o.lng, kind: "inat", name: o.name, obs: o });
    });
    return out;
  }
  var bigMap = null;
  function renderMap() {
    var seg = function (key, opts) { return '<div class="sj-seg" role="group" aria-label="' + esc(opts.label) + '">' + opts.items.map(function (x) { return '<button type="button" data-mf="' + key + '" data-v="' + x[0] + '" aria-pressed="' + (mf[key] === x[0]) + '">' + (x[2] || "") + x[1] + "</button>"; }).join("") + "</div>"; };
    var h = '<div class="sj-wrap sj-mapv"><header class="sj-head"><div class="sj-head-t"><h2 class="sj-h">Sightings map</h2><p class="sj-lead">Your SnakeList observations and recent iNaturalist observations of snakes, each clearly labelled. Sightings never change a species\' official range.</p></div>' +
      '<button type="button" class="sj-btn sj-primary sj-add" data-act="add">' + IC.plus + "Add sighting</button></header>" +
      '<div class="sj-mapfilters">' +
      '<div class="sj-fl"><span class="sj-fl-l">Source</span>' + seg("src", { label: "Source", items: [["all", "All"], ["sl", "SnakeList (yours)", '<span class="sj-dot sl"></span>'], ["inat", "iNaturalist", '<span class="sj-dot in"></span>']] }) + "</div>" +
      '<div class="sj-fl"><span class="sj-fl-l">SnakeList status</span>' + seg("st", { label: "SnakeList status", items: [["any", "Any"], ["unverified", "Unverified"], ["photo", "Photo-supported"], ["needs-id", "Needs ID"], ["verified", "Verified"]] }) + "</div>" +
      '<div class="sj-fl"><span class="sj-fl-l">iNaturalist grade</span>' + seg("grade", { label: "iNaturalist grade", items: [["any", "Any"], ["research", "Research Grade"], ["needs_id", "Needs ID"]] }) + "</div>" +
      '<label class="sj-search sj-fl-q">' + IC.search + '<input type="search" id="sj-mq" placeholder="Species or place" aria-label="Filter the map by species or place" value="' + esc(mf.q) + '"></label></div>' +
      (fromMap ? '<p class="sj-frommap">' + IC.map + '<span>The same map as the Map tab, at the place you were looking at.</span><button type="button" class="sj-btn" data-act="tomap">Back to the main map</button></p>' : "") +
      '<div class="sj-mapbox sj-big" id="sj-big-map"></div>' +
      '<div class="sj-legend"><span><span class="sj-dot sl"></span>SnakeList observation (yours)</span><span><span class="sj-dot in"></span>iNaturalist observation</span><span><span class="sj-dot cl"></span>Several - tap to list</span><span class="sj-legend-r" id="sj-inat-status" role="status"></span></div>' +
      '<p class="sj-note-s">Filters: a SnakeList status hides iNaturalist observations (they have iNaturalist grades instead), and an iNaturalist grade hides SnakeList ones. No sighting is "Verified" yet - SnakeList reviewers come in a later stage.</p>' +
      '<div class="sj-maplist" id="sj-maplist"></div>' +
      '<p class="sj-credit">iNaturalist observations: data from <a href="https://www.inaturalist.org" target="_blank" rel="noopener">iNaturalist</a>. Each photo belongs to its photographer and is shown only when its licence is CC0 or CC BY, with its credit; a record that is not CC0 / CC BY shows only basic facts and a link to it; hidden positions are shown only roughly. SnakeList is not an official iNaturalist product or partner.</p></div>';
    root.innerHTML = h;
    var box = D.getElementById("sj-big-map");
    bigMap = null;
    worldMap(box, mapList, function (L) { if (L.length === 1 && L[0].kind === "sl") openDetail(L[0].id); else if (L.length) popList(box, L); }).then(function (m) { bigMap = m; var P = mapList().filter(function (p) { return p.kind === "sl"; }); if (P.length && mf.src === "sl") m.zoomTo(P); }, function () {});
    paintMapList();
    if (mf.src !== "sl") {
      inatStatus();
      inatLoad().then(function () { inatStatus(); if (bigMap) bigMap.redraw(); paintMapList(); }, function () { inatStatus(); paintMapList(); });
    } else inatStatus();
  }
  function inatStatus() {
    var el = D.getElementById("sj-inat-status"); if (!el) return;
    if (mf.src === "sl") { el.textContent = ""; return; }
    el.innerHTML = inatState === "loading" ? "Loading iNaturalist observations…" : inatState === "fail" ? 'iNaturalist observations couldn\'t load (no connection?). Your own sightings are still shown. <button type="button" class="sj-link" data-act="inat-retry">Try again</button>' : INATS ? INATS.length + " recent iNaturalist observations" : "";
  }
  function paintMapList() {
    var el = D.getElementById("sj-maplist"); if (!el) return;
    var L = mapList(), noLL = mf.src !== "inat" && mf.grade === "any" ? all().filter(function (r) { return r.loc.lat == null; }).length : 0;
    el.innerHTML = '<h3 class="sj-h3">' + L.length + " on the map" + (noLL ? ' <small>· ' + noLL + " of your sightings have a place name but no map spot</small>" : "") + "</h3>" +
      (L.length ? '<div class="sj-rows">' + L.slice(0, 60).map(popRow).join("") + "</div>" + (L.length > 60 ? '<p class="sj-muted">Showing 60 - use the filters to narrow it down.</p>' : "") : '<p class="sj-none">Nothing matches these filters.</p>');
  }
  function openInat(id) {
    var o = (INATS || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) { var m = (jget(FMETA, {}) || {})["inat:" + id]; o = m || null; }
    if (!o) return;
    var canShow = o.photo && licOk(o.license);
    var h = '<div class="sj-det"><div class="sj-det-ph' + (canShow ? "" : " none") + '"' + (canShow ? ' style="background-image:url(\'' + esc(o.photo) + "')\"" : "") + ">" + (canShow ? "" : '<span class="sj-ph-q">' + (o.photo ? "Photo on iNaturalist" : "No photo") + "</span>") + "</div>" +
      '<p class="sj-src in">iNaturalist observation</p><h2 class="sj-det-n">' + esc(o.name) + "</h2>" + (o.sci && o.sci !== o.name ? '<p class="sj-sci">' + esc(o.sci) + "</p>" : "") +
      '<div class="sj-chips"><span class="sj-chip in">iNaturalist: ' + esc(GRADE[o.grade] || o.grade || "no grade") + '</span><span class="sj-chip g">Not a SnakeList verification</span></div>' +
      '<dl class="sj-dl"><dt>Observed</dt><dd>' + esc(o.date || "Date unknown") + "</dd><dt>Place</dt><dd>" + esc(o.place || "Not given") + (o.obscured ? ' <span class="sj-muted">(position hidden by iNaturalist)</span>' : "") + "</dd>" +
      (o.minimal ? '<dt>Record</dt><dd class="sj-muted">Only basic facts: this iNaturalist record\'s licence (' + esc(licLabel(o.obsLicense)) + ") doesn't let SnakeList show more. See everything on iNaturalist.</dd>" : "") +
      "<dt>Observer</dt><dd>" + esc(o.user || "iNaturalist user") + "</dd><dt>Observation ID</dt><dd>" + esc(o.id) + "</dd>" + (canShow ? '<dt>Photo</dt><dd class="sj-credit-d">' + photoCredit(o) + "</dd>" : "") + "</dl>" +
      '<div class="sj-det-acts"><a class="sj-btn sj-primary" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + IC.ext + "View on iNaturalist</a>" + favBtnWide("inat:" + o.id, { id: o.id, url: o.url, name: o.name, sci: o.sci, date: o.date, grade: o.grade, place: o.place, photo: canShow ? o.photo : "", license: o.license, attribution: o.attribution, who: o.who, minimal: o.minimal, obsLicense: o.obsLicense, user: o.user }) + "</div></div>";
    sheet("iNaturalist observation", h);
  }
  function favBtnWide(k, meta) { var on = isFavS(k); return '<button type="button" class="sj-btn sj-favw' + (on ? " on" : "") + '" data-act="favw" data-fav="' + esc(k) + '" data-meta="' + esc(JSON.stringify(meta || null)) + '" aria-pressed="' + on + '">' + IC.heart + (on ? "Favourite" : "Add to favourites") + "</button>"; }

  // ------------------------------------------------------------------ Favourites
  function renderFavs() {
    var sps = W.SL_FAVS ? W.SL_FAVS() : [], fs = favs(), meta = jget(FMETA, {}) || {};
    var h = '<div class="sj-wrap sj-favv"><header class="sj-head"><div class="sj-head-t"><h2 class="sj-h">Favourites</h2><p class="sj-lead">Tap the heart on a species card or on a sighting to keep it here.</p></div></header>';
    h += '<section class="sj-sec"><h3 class="sj-h3">Favourite snakes <small>' + sps.length + "</small></h3>";
    h += sps.length ? '<div class="sj-favgrid">' + sps.map(function (id) { var s = sp(id); if (!s) return ""; return '<article class="sj-fav"><button type="button" class="sj-fav-open" data-act="sp" data-id="' + esc(id) + '"><span class="sj-ph tile" style="' + tile(id) + '"></span><span class="sj-fav-t"><b>' + esc(s.name) + "</b>" + (s.sci !== s.name ? "<i>" + esc(s.sci) + "</i>" : "") + "</span></button>" +
      '<button type="button" class="sj-heart on" data-act="spfav" data-id="' + esc(id) + '" aria-pressed="true" aria-label="Remove ' + esc(s.name) + ' from favourite snakes">' + IC.heart + "</button></article>"; }).join("") + "</div>"
      : '<p class="sj-none">No favourite snakes yet. Press the heart on any snake\'s card in the Species Checklist.</p>';
    h += "</section>";
    var recs = [], obs = [];
    fs.forEach(function (k) { if (k.indexOf("rec:") === 0) { var r = get(k.slice(4)); if (r) recs.push(r); } else if (k.indexOf("inat:") === 0 && meta[k]) obs.push(meta[k]); });
    h += '<section class="sj-sec"><h3 class="sj-h3">Favourite sightings <small>' + (recs.length + obs.length) + "</small></h3>";
    if (recs.length || obs.length) {
      h += '<div class="sj-gallery">' + recs.map(cardHTML).join("") + obs.map(function (o) {
        if (o.photo && !licOk(o.license)) o = Object.assign({}, o, { photo: "" }); // (licence rule)
        return '<article class="sj-card"><button type="button" class="sj-card-open" data-act="inat" data-id="' + esc(o.id) + '"><span class="sj-ph' + (o.photo ? "" : " none") + '" style="' + (o.photo ? "background-image:url('" + esc(o.photo) + "')" : "") + '">' + (o.photo ? "" : '<span class="sj-ph-q">?</span>') + '</span><span class="sj-cb"><span class="sj-src in">iNaturalist observation</span><span class="sj-name">' + esc(o.name) + "</span>" + (o.sci && o.sci !== o.name ? '<i class="sj-sci">' + esc(o.sci) + "</i>" : "") +
          '<span class="sj-meta">' + IC.cal + "<span>" + esc(o.date || "Date unknown") + '</span></span><span class="sj-meta">' + IC.pin + "<span>" + esc(o.place || "") + '</span></span><span class="sj-chips"><span class="sj-chip in">iNaturalist: ' + esc(GRADE[o.grade] || o.grade || "") + "</span></span>" + (o.photo ? '<span class="sj-credit-s">' + esc(W.SL_LIC ? W.SL_LIC.text({ who: o.who || W.SL_LIC.who(o.attribution, o.user), src: "iNaturalist", lic: o.license, inat: true, mods: "Cropped" }) : o.attribution || "") + "</span>" : "") + "</span></button>" + heartBtn("inat:" + o.id, o.name) + "</article>";
      }).join("") + "</div>";
    } else h += '<p class="sj-none">No favourite sightings yet. Press the heart on one of your sightings, or on an iNaturalist observation in the Map.</p>';
    h += "</section></div>";
    root.innerHTML = h;
  }

  // ------------------------------------------------------------------ sheets (panels)
  var openSheets = [];
  function sheet(title, html, opts) {
    opts = opts || {};
    var wrap = D.createElement("div"); wrap.className = "sj-sheet-wrap"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-label", title);
    wrap.innerHTML = '<div class="sj-sheet' + (opts.wide ? " wide" : "") + (opts.cls ? " " + opts.cls : "") + '"><div class="sj-sheet-h"><h2>' + esc(title) + '</h2><button type="button" class="sj-x" data-close aria-label="Close">' + IC.x + '</button></div><div class="sj-sheet-b">' + html + "</div>" + (opts.foot ? '<div class="sj-sheet-f">' + opts.foot + "</div>" : "") + "</div>";
    D.body.appendChild(wrap);
    var prevFocus = D.activeElement;
    D.documentElement.classList.add("sj-locked");
    var api = { el: wrap, body: wrap.querySelector(".sj-sheet-b"), close: close, onClose: null, guard: null };
    function close(force) {
      if (!force && api.guard && !api.guard()) return;
      wrap.remove(); openSheets.splice(openSheets.indexOf(api), 1);
      if (!openSheets.length) D.documentElement.classList.remove("sj-locked");
      if (api.onClose) api.onClose();
      try { if (prevFocus && prevFocus.focus && D.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    wrap.addEventListener("click", function (e) { if (e.target === wrap || e.target.closest("[data-close]")) close(); });
    openSheets.push(api);
    requestAnimationFrame(function () { wrap.classList.add("in"); var f = wrap.querySelector("[autofocus]") || wrap.querySelector(".sj-x"); try { f.focus({ preventScroll: true }); } catch (e) {} });
    return api;
  }
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && openSheets.length) { e.stopPropagation(); openSheets[openSheets.length - 1].close(); } }, true);
  function toast(t, undo) {
    if (undo && W.SL_offerUndo) { W.SL_offerUndo(t, undo); return; }
    var el = D.getElementById("sj-toast"); if (!el) { el = D.createElement("div"); el.id = "sj-toast"; el.className = "sj-toast"; el.setAttribute("role", "status"); D.body.appendChild(el); }
    el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("on"); }, 3200);
  }

  // ------------------------------------------------------------------ the detail view
  function openDetail(id) {
    var r = get(id); if (!r) return;
    var ph = photosOf(id), p = photoStyle(r), s = statusOf(r), sens = sensitive(r.species);
    var gal = ph.length ? '<div class="sj-det-gal">' + ph.map(function (u, i) { return '<img src="' + esc(u) + '" alt="Your photo ' + (i + 1) + ' of this sighting">'; }).join("") + "</div>"
      : '<div class="sj-det-ph ' + p.cls + '" style="' + p.style + '">' + (p.cls === "none" ? '<span class="sj-ph-q">No photo</span>' : '<span class="sj-ph-tag">' + (p.cls === "tile" ? "Species photo - not yours" : "Your photo of this snake") + "</span>") + "</div>";
    var det = [["Date", dateLabel(r.date) + (r.date.prec === "month" ? " (month)" : r.date.prec === "year" ? " (year only)" : "")], ["Time", r.time], ["Place", (r.loc.approx ? "≈ " : "") + (r.loc.text || r.loc.country || "Not recorded")],
      ["Map position", r.loc.lat != null ? r.loc.lat.toFixed(3) + ", " + r.loc.lng.toFixed(3) + " (only you see this)" : ""], ["Country", r.loc.country], ["How many", r.count ? String(r.count) : ""], ["Alive or dead", r.cond === "alive" ? "Alive" : r.cond === "dead" ? "Found dead" : ""],
      ["Behaviour", r.behaviour], ["Habitat", r.habitat], ["Weather", r.weather], ["Size", r.size], ["Your confidence", OPT.conf[r.conf] || ""]].filter(function (x) { return x[1]; });
    var h = '<div class="sj-det">' + gal +
      '<p class="sj-src">SnakeList observation <span class="sj-muted">· ' + esc(r.id) + "</span></p>" +
      '<h2 class="sj-det-n">' + esc(r.species ? r.name : "Unknown snake") + "</h2>" + (r.species && r.sci && r.sci !== r.name ? '<p class="sj-sci">' + esc(r.sci) + "</p>" : "") +
      '<div class="sj-chips">' + statusChip(r) + privChip(r) + (r.flags.indexOf("outside-range") >= 0 ? chip("fl", "Outside listed range") : "") + "</div>" +
      '<p class="sj-status-about">' + esc(STATUS[s].about) + "</p>" +
      (r.flags.indexOf("outside-range") >= 0 ? '<p class="sj-warn">SnakeList doesn\'t list ' + esc(r.name) + ' from ' + esc(r.loc.country) + '. Your sighting stays in your journal, but it won\'t change the range map - if it is ever shared it will be checked first.' + lookAlikes(r) + '</p>' : "") +
      (!r.species ? '<p class="sj-info">Not sure which snake it is? When community identification opens, others will be able to suggest one. Until then, the <b>Camera</b> tab can suggest matches from a photo (a suggestion, never a guarantee). Don\'t go close to an unknown snake.</p>' : "") +
      (sens && r.species ? '<p class="sj-info">This is a venomous or rare snake, so if it is ever shared its place is blurred to about 100 km - whatever you choose.</p>' : "") +
      '<dl class="sj-dl">' + det.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" +
      (r.notes ? '<div class="sj-det-notes"><h3>Notes</h3><p>' + esc(r.notes).replace(/\n/g, "<br>") + "</p></div>" : "") +
      '<div class="sj-det-priv"><h3>Who can see it</h3><div class="sj-seg sj-privseg" role="radiogroup" aria-label="Privacy">' +
      PRIV.map(function (v) { var dis = v === "public-exact" && (sens || r.loc.lat == null); return '<button type="button" role="radio" data-priv="' + v + '" aria-checked="' + (r.privacy === v) + '"' + (dis ? " disabled" : "") + ">" + esc(PRIV_L[v]) + "</button>"; }).join("") + "</div>" +
      '<p class="sj-muted">' + (r.privacy === "private" ? "Only you, on your own devices." : "Shared only while your community sharing is on (Community Sightings > Sharing settings). Others see the country (and region) and month - never the place, time or notes.") + "</p></div>" +
      '<details class="sj-hist"><summary>Identification history (' + r.idHistory.length + ")</summary><ol>" + r.idHistory.map(function (x) { return "<li><b>" + esc(x.name || (x.species ? x.species : "Unknown snake")) + "</b> <span class=\"sj-muted\">· " + esc(when(x.at)) + " · by you" + (x.why ? " · " + esc(x.why) : "") + "</span></li>"; }).join("") + "</ol>" +
      '<h4>Changes</h4><ol class="sj-audit">' + r.audit.slice().reverse().map(function (a) { return "<li>" + esc(a.what) + ' <span class="sj-muted">· ' + esc(when(a.at)) + "</span></li>"; }).join("") + "</ol></details>" +
      '<p class="sj-muted sj-small">Added ' + esc(when(r.createdAt)) + (r.updatedAt !== r.createdAt ? " · updated " + esc(when(r.updatedAt)) : "") + (r.legacy ? " · copied from your Seen list" : "") + "</p></div>";
    var foot = '<button type="button" class="sj-btn sj-danger" data-d="del">Delete</button><span class="sj-grow"></span>' + favBtnWide("rec:" + r.id) +
      '<button type="button" class="sj-btn" data-d="id">Correct ID</button><button type="button" class="sj-btn sj-primary" data-d="edit">Edit</button>';
    var S = sheet(r.species ? r.name : "Unknown snake", h, { foot: foot });
    S.el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-d], [data-priv]"); if (!b) return;
      if (b.hasAttribute("data-priv")) {
        var v = b.getAttribute("data-priv"); if (v === r.privacy) return;
        update(r.id, { privacy: v }); S.close(true); rerenderIfOpen(); openDetail(r.id); toast("Privacy: " + PRIV_L[v]); return;
      }
      var d = b.getAttribute("data-d");
      var back = function () { if (get(r.id)) openDetail(r.id); };
      if (d === "edit") { S.close(true); openForm(get(r.id), null, { back: back }); }
      else if (d === "id") { S.close(true); openCorrect(get(r.id), back); }
      else if (d === "del") doDelete(r.id, S);
    });
  }
  // snakes of the same genus that SnakeList lists in that country (e.g. a Grass Snake in Portugal -> the Iberian Grass Snake)
  function lookAlikes(r) {
    var g = (r.species || "").split("-")[0]; if (!g || !r.loc.country) return "";
    var L = species().filter(function (s) { return s.id !== r.species && s.id.split("-")[0] === g && s.countries.indexOf(r.loc.country) >= 0; }).slice(0, 3);
    return L.length ? " Similar snakes listed there: " + L.map(function (s) { return "<b>" + esc(s.name) + "</b>" + (s.sci !== s.name ? " (<i>" + esc(s.sci) + "</i>)" : ""); }).join(", ") + " - use Correct ID if it was one of these." : " Worth double-checking the identification.";
  }
  // v6.98: one step, and undo-able - no "are you sure?" dialog (the Undo bar brings it back with its photos)
  function doDelete(id, S) {
    var r = get(id); if (!r) return;
    var undo = remove(id); if (S) S.close(true); rerenderIfOpen();
    toast("Deleted your sighting of " + (r.species ? r.name : "an unknown snake") + "." + (r.legacy ? " It stays marked Seen in your checklist." : ""), function () { if (undo) undo(); rerenderIfOpen(); });
  }
  function openCorrect(r, back) {
    var h = '<p class="sj-muted">Now: <b>' + esc(r.species ? r.name : "Unknown snake") + '</b>. Your earlier identification is kept in the history.</p><div class="sj-field"><label for="sj-c-sp">Which snake was it?</label>' + speciesPickerHTML("sj-c") + "</div>" +
      '<div class="sj-field"><label for="sj-c-why">Why the change? <span class="sj-opt">optional</span></label><input type="text" id="sj-c-why" maxlength="200" placeholder="e.g. compared the head pattern"></div>';
    var S = sheet("Correct the identification", h, { foot: '<button type="button" class="sj-btn" data-close>Cancel</button><button type="button" class="sj-btn sj-primary" id="sj-c-go">Save identification</button>' }), done = false;
    S.onClose = function () { if (!done && back) back(); };
    var P = speciesPicker(S.el, "sj-c", "", false);
    setTimeout(function () { try { S.el.querySelector("#sj-c-sp").focus({ preventScroll: true }); } catch (e) {} }, 60);
    S.el.querySelector("#sj-c-go").addEventListener("click", function () {
      var v = P.value(); if (!v.ok) { P.err("Choose a snake, or tick \"I don't know which snake\"."); return; }
      var res = update(r.id, { species: v.species, conf: v.unknown ? "unsure" : (r.conf === "unsure" ? "" : r.conf) }, S.el.querySelector("#sj-c-why").value.trim() || "Identification corrected");
      done = true; S.close(true); rerenderIfOpen(); openDetail(r.id); toast(res.rec.species ? "Now: " + res.rec.name : "Marked as Unknown snake (Needs ID)");
    });
  }

  // ------------------------------------------------------------------ the species picker
  function speciesPickerHTML(px) {
    return '<div class="sj-spk" id="' + px + '-spk"><div class="sj-spk-sel" id="' + px + '-sel" hidden></div><div class="sj-spk-in"><span class="sj-spk-ic">' + IC.search + '</span><input type="text" id="' + px + '-sp" autocomplete="off" placeholder="Type a snake\'s name, e.g. Grass Snake" role="combobox" aria-expanded="false" aria-controls="' + px + '-list" aria-autocomplete="list"></div>' +
      '<ul class="sj-spk-list" id="' + px + '-list" role="listbox" hidden></ul>' +
      '<label class="sj-check"><input type="checkbox" id="' + px + '-unk"> <span class="sj-check-t">I don\'t know which snake it is <span class="sj-muted">(it will say Needs ID)</span></span></label><p class="sj-err" id="' + px + '-err" hidden></p></div>';
  }
  function speciesPicker(scope, px, initial, unknown) {
    var inp = scope.querySelector("#" + px + "-sp"), list = scope.querySelector("#" + px + "-list"), sel = scope.querySelector("#" + px + "-sel"), unk = scope.querySelector("#" + px + "-unk"), err = scope.querySelector("#" + px + "-err");
    var cur = initial && sp(initial) ? initial : "", items = [], act = -1;
    function paintSel() {
      var s = sp(cur);
      sel.hidden = !s; inp.parentNode.hidden = !!s || unk.checked;
      if (s) sel.innerHTML = '<span class="sj-ph tile" style="' + tile(s.id) + '"></span><span class="sj-spk-t"><b>' + esc(s.name) + "</b>" + (s.sci !== s.name ? "<i>" + esc(s.sci) + "</i>" : "") + '</span><button type="button" class="sj-link" data-spk="change">Change</button>';
      if (unk.checked) { sel.hidden = true; }
    }
    function search(q) {
      q = q.trim().toLowerCase(); if (q.length < 2) return [];
      var F = fame(), hits = [];
      species().forEach(function (s) {
        var n = s.name.toLowerCase(), sc = s.sci.toLowerCase(), i = s.q.indexOf(q); if (i < 0) return;
        // the snake people mean first: its exact name, then names that start with it, then well-known snakes
        var score = (n === q || sc === q ? 4e6 : 0) + (n.indexOf(q) === 0 || sc.indexOf(q) === 0 ? 2e6 : 0) + (i === 0 || s.q.indexOf(" " + q) > 0 || s.q.indexOf("-" + q) > 0 ? 1e6 : 0) + (F[s.id] || 0) * 10 - n.length;
        hits.push([score, s]);
      });
      return hits.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 8).map(function (h) { return h[1]; });
    }
    function paintList() {
      list.hidden = !items.length; inp.setAttribute("aria-expanded", String(!!items.length));
      list.innerHTML = items.map(function (s, i) { return '<li role="option" id="' + px + "-o" + i + '" data-i="' + i + '" aria-selected="' + (i === act) + '"><span class="sj-ph tile" style="' + tile(s.id) + '"></span><span><b>' + esc(s.name) + "</b>" + (s.sci !== s.name ? "<i>" + esc(s.sci) + "</i>" : "") + "</span></li>"; }).join("");
      if (act >= 0) inp.setAttribute("aria-activedescendant", px + "-o" + act); else inp.removeAttribute("aria-activedescendant");
    }
    function choose(s) { cur = s.id; items = []; act = -1; inp.value = ""; paintList(); paintSel(); err.hidden = true; scope.dispatchEvent(new CustomEvent("sj-species", { detail: cur })); }
    inp.addEventListener("input", function () { items = search(inp.value); act = items.length ? 0 : -1; paintList(); });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" && items.length) { e.preventDefault(); act = (act + 1) % items.length; paintList(); }
      else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); act = (act - 1 + items.length) % items.length; paintList(); }
      else if (e.key === "Enter" && act >= 0 && items[act]) { e.preventDefault(); choose(items[act]); }
    });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) { var li = e.target.closest("[data-i]"); if (li) choose(items[+li.getAttribute("data-i")]); });
    sel.addEventListener("click", function (e) { if (e.target.closest('[data-spk="change"]')) { cur = ""; paintSel(); inp.focus(); scope.dispatchEvent(new CustomEvent("sj-species", { detail: "" })); } });
    unk.addEventListener("change", function () { if (unk.checked) { items = []; paintList(); } paintSel(); err.hidden = true; scope.dispatchEvent(new CustomEvent("sj-species", { detail: unk.checked ? "" : cur })); });
    unk.checked = !!unknown && !cur;
    paintSel();
    return {
      value: function () { if (unk.checked) return { ok: true, species: "", unknown: true }; return cur ? { ok: true, species: cur, unknown: false } : { ok: false }; },
      err: function (t) { err.textContent = t; err.hidden = false; try { inp.focus(); } catch (e) {} },
      set: function (id) { if (sp(id)) { cur = id; unk.checked = false; paintSel(); } }
    };
  }

  // ------------------------------------------------------------------ Add / Edit sighting
  function sel(id, label, list, v) { return '<div class="sj-field sj-half"><label for="' + id + '">' + label + ' <span class="sj-opt">optional</span></label><select id="' + id + '"><option value="">-</option>' + list.map(function (x) { return '<option' + (x === v ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></div>"; }

  // ---- the location picker (v6.98): the SAME map as the Map tab, lent to this panel. Drag / zoom it, tap the place.
  // start: { lat, lng } (the sighting's spot) or null (the map stays where the main map was - so a sighting added from
  // the main map's Sightings view starts at the place you were looking at). The main map is put back as it was.
  function openPicker(start, onUse) {
    var spot = start && start.lat != null ? { lat: start.lat, lng: start.lng } : null;
    var S = sheet("Pick the place on the map", '<div class="sj-mp"><p class="sj-mp-hint" id="sj-mp-hint">Drag and zoom the map, then <b>tap where you saw the snake</b>.</p><div class="sj-mp-box" id="sj-mp-box"></div><p class="sj-mp-now" id="sj-mp-now" role="status"></p></div>',
      { cls: "sj-pick-sheet", foot: '<button type="button" class="sj-btn" data-close>Cancel</button><span class="sj-grow"></span><button type="button" class="sj-btn sj-primary" id="sj-mp-use" disabled>Use this place</button>' });
    var box = S.el.querySelector("#sj-mp-box"), now = S.el.querySelector("#sj-mp-now"), use = S.el.querySelector("#sj-mp-use");
    function say() {
      use.disabled = !spot;
      now.innerHTML = spot ? IC.pin + " <b>" + esc(placeLabel(spot.lat, spot.lng)) + '</b> <span class="sj-muted">· tap again to move it</span>' : '<span class="sj-muted">Nothing picked yet.</span>';
    }
    var h = smLend(box, { view: "pick", keepCam: true,
      size: function () { return Math.max(220, box.clientHeight || 0); },
      pts: function () { return spot ? [{ key: "pick", kind: "pick", lat: spot.lat, lng: spot.lng }] : []; },
      tap: function (mx, my) { var ll = W.SL_MAP_LL(mx, my); if (ll && Math.abs(ll[1]) <= 90) { spot = { lat: ll[1], lng: ((ll[0] + 540) % 360) - 180 }; say(); h.redraw(); } return true; } });
    if (!h) { S.close(true); return null; }
    if (spot) h.centre(spot.lat, spot.lng, 8);
    say();
    S.onClose = function () { h.release(); };
    use.addEventListener("click", function () { if (!spot) return; var p = spot; S.close(true); onUse(p.lat, p.lng); });
    // the panel's own height changes (a phone turned, the keyboard): the map follows
    var ro = W.ResizeObserver ? new ResizeObserver(function () { try { W.SL_MAP_RELAYOUT(); } catch (e) {} h.redraw(); }) : null; if (ro) ro.observe(box);
    var oc = S.onClose; S.onClose = function () { if (ro) ro.disconnect(); oc(); };
    return S;
  }

  // ---- the draft (v6.98): what you typed in Add sighting is kept on this device until it is saved - closing the panel,
  // a failed save or a closed tab never loses it. Only Add (not Edit); photos only while they are small enough.
  var DKEY = "sl-sj-draft";
  function draftGet() { var d = jget(DKEY, null); return d && typeof d === "object" && d.v === 1 && now() - (+d.at || 0) < 30 * 864e5 ? d : null; }
  function draftSet(d) { if (!d) { lsSet(DKEY, null); return; } d.v = 1; d.at = now(); var j = JSON.stringify(d); if (j.length > 1.4e6) { d.photos = []; d.photosDropped = true; j = JSON.stringify(d); } lsSet(DKEY, j); }

  function openForm(r, preset, opts) {
    var edit = !!r; r = r || null; preset = preset || {}; opts = opts || {};
    var dr = !edit && !preset.species && !preset.noDraft ? draftGet() : null; // what you typed last time, not saved yet
    var d = r ? r.date : dr ? { prec: dr.prec || "day", iso: dr.iso || "" } : { prec: preset.prec || "day", iso: preset.iso || todayIso() }, L = r ? r.loc : dr ? dr.loc : (preset.loc || null);
    var X = r || dr || {}; // where the extra details come from
    var ph0 = r ? photosOf(r.id) : dr && Array.isArray(dr.photos) ? dr.photos.filter(function (u) { return typeof u === "string" && u.indexOf("data:image/") === 0; }).slice(0, MAX_PHOTOS) : [];
    var hasMore = edit || !!(dr && (dr.count || dr.cond || dr.behaviour || dr.habitat || dr.weather || dr.size || dr.conf || dr.notes || dr.time || ph0.length || (dr.privacy && dr.privacy !== "private")));
    var h = '<form class="sj-form" novalidate>' +
      (dr ? '<p class="sj-draftbar" id="sj-f-draftbar">' + IC.cal + '<span>We kept what you typed last time' + (dr.photosDropped ? " (without the photos - they were too big to keep)" : "") + '.</span><button type="button" class="sj-link" id="sj-f-fresh">Start over</button></p>' : "") +
      '<div class="sj-field"><label for="sj-f-sp">Which snake? <span class="sj-req">required</span></label>' + speciesPickerHTML("sj-f") + "</div>" +
      '<div class="sj-field"><span class="sj-lab" id="sj-f-dl">When? <span class="sj-req">required</span></span>' +
      '<div class="sj-daterow"><input type="date" id="sj-f-day" aria-label="Date" max="' + todayIso() + '" value="' + (d.prec === "day" ? esc(d.iso) : "") + '"><input type="month" id="sj-f-month" aria-label="Month and year" max="' + todayIso().slice(0, 7) + '" value="' + (d.prec === "month" ? esc(d.iso) : "") + '">' +
      '<input type="number" id="sj-f-year" aria-label="Year" min="1900" max="' + new Date().getFullYear() + '" placeholder="e.g. 2023" value="' + (d.prec === "year" ? esc(d.iso) : "") + '">' +
      '<span class="sj-quick"><button type="button" class="sj-link" data-q="0">Today</button><button type="button" class="sj-link" data-q="1">Yesterday</button></span></div>' +
      '<div class="sj-seg sj-prec sj-prec-s" role="radiogroup" aria-labelledby="sj-f-dl">' +
      [["day", "Exact day"], ["month", "Month"], ["year", "Year"], ["unknown", "Don't know"]].map(function (x) { return '<button type="button" role="radio" data-prec="' + x[0] + '" aria-checked="' + (d.prec === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      '<p class="sj-err" id="sj-f-derr" role="alert" hidden></p></div>' +
      '<div class="sj-field"><span class="sj-lab">Where? <span class="sj-req">required</span></span>' +
      '<div class="sj-locbtns"><button type="button" class="sj-btn sj-locmain" data-loc="map">' + IC.map + 'Pick on map</button><button type="button" class="sj-btn" data-loc="gps">' + IC.loc + "Use my location</button></div>" +
      '<div class="sj-pick" id="sj-f-pick" hidden></div>' +
      '<div class="sj-placein"><span class="sj-spk-ic">' + IC.search + '</span><input type="text" id="sj-f-where" maxlength="140" autocomplete="off" placeholder="…or search a place / type roughly where" aria-label="Place" value="' + esc(L ? L.text : "") + '"></div>' +
      '<ul class="sj-spk-list" id="sj-f-plist" role="listbox" hidden></ul>' +
      '<p class="sj-locmsg" id="sj-f-locmsg" role="status"></p>' +
      '<label class="sj-check"><input type="checkbox" id="sj-f-nowhere"' + (L && L.method === "none" && !L.text ? " checked" : "") + "> I don't remember where</label>" +
      '<p class="sj-err" id="sj-f-lerr" role="alert" hidden></p></div>' +
      '<p class="sj-privline" id="sj-f-privline"></p>' +
      (edit ? "" : '<label class="sj-check" id="sj-f-seenrow" hidden><input type="checkbox" id="sj-f-seen" checked> Also mark it <b>Seen</b> in my Species Checklist</label>') +
      '<details class="sj-more" id="sj-f-more"' + (hasMore ? " open" : "") + '><summary><span>More details <span class="sj-muted">(optional)</span></span> <span class="sj-opt">photo, notes, how many, behaviour, who can see it…</span><span class="sj-chev" aria-hidden="true"></span></summary><div class="sj-more-b">' +
      '<div class="sj-field"><span class="sj-lab">Photos <span class="sj-opt">optional</span></span><div class="sj-photos" id="sj-f-photos"></div>' +
      '<input type="file" id="sj-f-file" accept="image/*" multiple hidden><button type="button" class="sj-btn" id="sj-f-addph">' + IC.cam + "Add photos</button>" +
      '<p class="sj-muted sj-small">From your gallery, Google Photos, files or camera. We remove the hidden GPS position and camera details from photos and make them smaller. Kept on this device.</p><p class="sj-err" id="sj-f-pherr" hidden></p></div>' +
      '<div class="sj-field"><label for="sj-f-notes">Notes <span class="sj-opt">optional</span></label><textarea id="sj-f-notes" rows="3" maxlength="2000" placeholder="What was it doing? What did you notice?">' + esc(X.notes || "") + "</textarea></div>" +
      '<div class="sj-field sj-half"><label for="sj-f-time">Time <span class="sj-opt">optional</span></label><input type="time" id="sj-f-time" value="' + esc(X.time || "") + '"></div>' +
      '<div class="sj-field sj-half"><label for="sj-f-count">How many snakes <span class="sj-opt">optional</span></label><input type="number" id="sj-f-count" min="1" max="999" value="' + (X.count ? esc(X.count) : "") + '"></div>' +
      '<div class="sj-field sj-half"><span class="sj-lab" id="sj-f-cl">Alive or dead</span><div class="sj-seg" role="radiogroup" aria-labelledby="sj-f-cl"><button type="button" role="radio" data-cond="alive" aria-checked="' + (X.cond === "alive") + '">Alive</button><button type="button" role="radio" data-cond="dead" aria-checked="' + (X.cond === "dead") + '">Dead</button></div></div>' +
      sel("sj-f-beh", "Behaviour", OPT.behaviour, X.behaviour) + sel("sj-f-hab", "Habitat", OPT.habitat, X.habitat) + sel("sj-f-wea", "Weather", OPT.weather, X.weather) + sel("sj-f-size", "Approximate size", OPT.size, X.size) +
      '<div class="sj-field"><span class="sj-lab" id="sj-f-cfl">How sure are you of the identification?</span><div class="sj-seg" role="radiogroup" aria-labelledby="sj-f-cfl">' + Object.keys(OPT.conf).map(function (k) { return '<button type="button" role="radio" data-conf="' + k + '" aria-checked="' + (X.conf === k) + '">' + OPT.conf[k] + "</button>"; }).join("") + "</div></div>" +
      '<div class="sj-field"><span class="sj-lab" id="sj-f-pl">Who can see it?</span><div class="sj-privcards" role="radiogroup" aria-labelledby="sj-f-pl">' +
      '<button type="button" role="radio" data-p="private" aria-checked="true"><b>' + IC.lock + 'Private</b><span>Only you. Recommended.</span></button>' +
      '<button type="button" role="radio" data-p="public-approx" aria-checked="false"><b>' + IC.globe + 'Public · approximate</b><span>Shared only if you switch on community sharing - others see the country (and region) and month, never the spot.</span></button>' +
      '<button type="button" role="radio" data-p="public-exact" aria-checked="false"><b>' + IC.globe + 'Public · precise</b><span id="sj-f-exact-why">Keeps your map spot. Others still see only the country (and region). Never for venomous or rare snakes.</span></button></div></div>' +
      "</div></details>" +
      '<div class="sj-savefail" id="sj-f-gerr" role="alert" hidden></div><p class="sj-safety">Stay safe: never touch or go close to a snake to record it.</p></form>';
    var foot = '<button type="button" class="sj-btn" data-close>Cancel</button><span class="sj-grow"></span>' + (edit ? "" : '<button type="button" class="sj-btn" id="sj-f-another">Save &amp; add another</button>') + '<button type="button" class="sj-btn sj-primary" id="sj-f-save">' + (edit ? "Save changes" : "Save sighting") + "</button>";
    var S = sheet(edit ? "Edit sighting" : "Add a sighting", h, { foot: foot, wide: true });
    var el = S.el, $ = function (s) { return el.querySelector(s); };
    var P = speciesPicker(el, "sj-f", r ? r.species : dr ? dr.species : preset.species || "", r ? !r.species : dr ? !!dr.unknown : false);
    var F = { prec: d.prec, priv: r ? r.privacy : dr && PRIV.indexOf(dr.privacy) >= 0 ? dr.privacy : "private", cond: X.cond || "", conf: X.conf || "", photos: ph0.slice(), loc: L ? { lat: L.lat, lng: L.lng, method: L.method, approx: L.approx, text: L.text } : { method: "none" }, dirty: false, saved: false };
    function paintPrec() {
      [].forEach.call(el.querySelectorAll("[data-prec]"), function (b) { b.setAttribute("aria-checked", String(b.getAttribute("data-prec") === F.prec)); });
      $("#sj-f-day").hidden = F.prec !== "day"; $("#sj-f-month").hidden = F.prec !== "month"; $("#sj-f-year").hidden = F.prec !== "year"; $(".sj-quick").hidden = F.prec !== "day";
      $(".sj-daterow").hidden = F.prec === "unknown";
    }
    function speciesNow() { var v = P.value(); return v.ok ? v.species : ""; }
    function paintPriv() {
      var spNow = speciesNow(), sens = sensitive(spNow), noLL = F.loc.lat == null, ex = el.querySelector('[data-p="public-exact"]');
      ex.disabled = sens || noLL; $("#sj-f-exact-why").textContent = sens ? "Not available: " + ((sp(spNow) || {}).name || "this snake") + " is venomous or rare, so its place is always blurred." : noLL ? "Needs a map spot (use your location or pick on the map)." : "Keeps your map spot. Others still see only the country (and region). Never for venomous or rare snakes.";
      if (ex.disabled && F.priv === "public-exact") F.priv = "public-approx";
      [].forEach.call(el.querySelectorAll("[data-p]"), function (b) { b.setAttribute("aria-checked", String(b.getAttribute("data-p") === F.priv)); });
      $("#sj-f-privline").innerHTML = F.priv === "private" ? IC.lock + " <b>Private</b> - only you can see it. <span class=\"sj-muted\">(You can change this under More details.)</span>" : IC.globe + " <b>" + esc(PRIV_L[F.priv]) + "</b> - shared only while your community sharing is on.";
      var row = $("#sj-f-seenrow"); if (row) { var c = cardOf(spNow); row.hidden = !c || c.classList.contains("done"); }
    }
    function paintPhotos() {
      $("#sj-f-photos").innerHTML = F.photos.map(function (u, i) { return '<span class="sj-th"><img src="' + esc(u) + '" alt="Photo ' + (i + 1) + '"><button type="button" data-rmph="' + i + '" aria-label="Remove photo ' + (i + 1) + '">' + IC.x + "</button></span>"; }).join("");
      $("#sj-f-addph").hidden = F.photos.length >= MAX_PHOTOS;
    }
    function locMsg(t) { $("#sj-f-locmsg").innerHTML = t || ""; }
    function fieldErr(id, t) { var e = $("#" + id); if (!e) return; e.textContent = t || ""; e.hidden = !t; }
    function setPlace(lat, lng, method, label) {
      F.loc = { lat: lat, lng: lng, method: method, approx: false, text: label || placeLabel(lat, lng) };
      $("#sj-f-where").value = F.loc.text; $("#sj-f-nowhere").checked = false; fieldErr("sj-f-lerr", "");
      locMsg(IC.pin + " <b>" + esc(F.loc.text) + "</b> · " + (method === "gps" ? "from your location" : method === "map" ? "picked on the map" : "found by search") + ' · <span class="sj-muted">stored privately, to about 100 m</span>' + (method === "map" ? ' <button type="button" class="sj-link" data-loc="map">Move it</button>' : ""));
      paintPriv(); touch();
      // the country outlines may still be loading: name the spot again once they are there
      if (!label && /^-?[\d.]+, -?[\d.]+$/.test(F.loc.text)) setTimeout(function () { if (F.loc.lat === lat && $("#sj-f-where").value === F.loc.text) { var t = placeLabel(lat, lng); if (t !== F.loc.text) setPlace(lat, lng, method, t); } }, 1500);
    }
    // what is typed, as a draft (Add only) - kept a moment after each change
    var dT = 0;
    function collect() {
      var v = P.value();
      return { species: v.ok ? v.species : "", unknown: !!(v.ok && v.unknown), prec: F.prec, iso: F.prec === "day" ? $("#sj-f-day").value : F.prec === "month" ? $("#sj-f-month").value : F.prec === "year" ? String($("#sj-f-year").value || "") : "",
        loc: $("#sj-f-nowhere").checked ? { method: "none", text: "" } : F.loc.lat != null && $("#sj-f-where").value.trim() === F.loc.text ? F.loc : { method: $("#sj-f-where").value.trim() ? "text" : "none", text: $("#sj-f-where").value, approx: true },
        time: $("#sj-f-time").value, privacy: F.priv, count: $("#sj-f-count").value, cond: F.cond, behaviour: $("#sj-f-beh").value, habitat: $("#sj-f-hab").value, weather: $("#sj-f-wea").value, size: $("#sj-f-size").value, conf: F.conf, notes: $("#sj-f-notes").value, photos: F.photos.slice() };
    }
    function keepDraft() { if (edit || F.saved || !F.dirty) return; clearTimeout(dT); draftSet(collect()); }
    function touch() { F.dirty = true; if (edit) return; clearTimeout(dT); dT = setTimeout(keepDraft, 400); }
    if (L && L.lat != null) locMsg(IC.pin + " <b>" + esc(L.text || "Map spot") + '</b> · <span class="sj-muted">map position saved</span> <button type="button" class="sj-link" data-loc="map">Move it</button>');
    else if (opts.fromMap) locMsg('<span class="sj-muted">Pick on map opens where you were looking on the main map.</span>');
    paintPrec(); paintPriv(); paintPhotos();
    if (dr) F.dirty = true; // (a kept draft stays kept until it is saved or you start over)
    var fr = $("#sj-f-fresh"); if (fr) fr.addEventListener("click", function () { draftSet(null); F.dirty = false; F.saved = true; S.close(true); openForm(null, Object.assign({}, preset, { noDraft: true }), opts); });
    el.addEventListener("sj-species", function () { paintPriv(); touch(); });
    el.addEventListener("input", function (e) { touch(); if (e.target.id === "sj-f-day" || e.target.id === "sj-f-month" || e.target.id === "sj-f-year") fieldErr("sj-f-derr", ""); });
    el.addEventListener("change", touch);
    el.addEventListener("click", function (e) {
      var b;
      if ((b = e.target.closest("[data-prec]"))) { F.prec = b.getAttribute("data-prec"); paintPrec(); fieldErr("sj-f-derr", ""); touch(); return; }
      if ((b = e.target.closest("[data-q]"))) { $("#sj-f-day").value = todayIso(+b.getAttribute("data-q")); fieldErr("sj-f-derr", ""); touch(); return; }
      if ((b = e.target.closest("[data-p]"))) { if (!b.disabled) { F.priv = b.getAttribute("data-p"); paintPriv(); touch(); } return; }
      if ((b = e.target.closest("[data-cond]"))) { var c = b.getAttribute("data-cond"); F.cond = F.cond === c ? "" : c; [].forEach.call(el.querySelectorAll("[data-cond]"), function (x) { x.setAttribute("aria-checked", String(x.getAttribute("data-cond") === F.cond)); }); touch(); return; }
      if ((b = e.target.closest("[data-conf]"))) { var k = b.getAttribute("data-conf"); F.conf = F.conf === k ? "" : k; [].forEach.call(el.querySelectorAll("[data-conf]"), function (x) { x.setAttribute("aria-checked", String(x.getAttribute("data-conf") === F.conf)); }); touch(); return; }
      if ((b = e.target.closest("[data-rmph]"))) { F.photos.splice(+b.getAttribute("data-rmph"), 1); paintPhotos(); touch(); return; }
      if ((b = e.target.closest("[data-loc]"))) {
        var how = b.getAttribute("data-loc");
        if (W.SL_MAP_GEO_WARM) W.SL_MAP_GEO_WARM();
        if (how === "gps") {
          if (!navigator.geolocation) { locMsg("This browser can't share a location - pick on the map or type the place."); return; }
          locMsg("Finding where you are…");
          navigator.geolocation.getCurrentPosition(function (p) { setPlace(p.coords.latitude, p.coords.longitude, "gps"); },
            function (er) { locMsg(er && er.code === 1 ? "Location is blocked - allow it in your browser or phone settings, or pick on the map." : "Couldn't find your location - try the map or type the place."); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
        } else {
          // the shared map (the Map tab's own); only if it is missing here, the small built-in one as before
          var pk = openPicker(F.loc.lat != null ? { lat: F.loc.lat, lng: F.loc.lng } : null, function (lat, lng) { setPlace(lat, lng, "map"); });
          if (!pk) {
            var box = $("#sj-f-pick"); box.hidden = !box.hidden;
            if (!box.hidden && !box.firstChild && W.SL_buildPicker) W.SL_buildPicker(box, function (lat, lng) { setPlace(lat, lng, "map"); }, F.loc.lat != null ? { lat: F.loc.lat, lon: F.loc.lng } : null).catch(function () { box.hidden = true; locMsg("Couldn't load the map - type the place instead."); });
            if (!W.SL_buildPicker) { box.hidden = true; locMsg("The map isn't available here - type the place instead."); }
          }
        }
        return;
      }
      if (e.target.closest("#sj-f-addph")) { $("#sj-f-file").click(); return; }
      if (e.target.closest("[data-retry]")) { save(e.target.closest("[data-retry]").getAttribute("data-retry") === "another"); return; }
    });
    // place search (cities and countries SnakeList knows) or free text
    var pin = $("#sj-f-where"), plist = $("#sj-f-plist"), pItems = [];
    pin.addEventListener("input", function () {
      F.loc = { method: pin.value.trim() ? "text" : "none", text: pin.value, approx: true }; locMsg(""); fieldErr("sj-f-lerr", ""); paintPriv();
      pItems = placeSearch(pin.value); plist.hidden = !pItems.length;
      plist.innerHTML = pItems.map(function (p, i) { return '<li role="option" data-pi="' + i + '">' + IC.pin + "<span>" + esc(p.label) + (p.kind === "country" ? ' <small class="sj-muted">country</small>' : "") + "</span></li>"; }).join("");
      if (pin.value.trim()) $("#sj-f-nowhere").checked = false;
    });
    plist.addEventListener("mousedown", function (e) { e.preventDefault(); });
    plist.addEventListener("click", function (e) {
      var li = e.target.closest("[data-pi]"); if (!li) return; var p = pItems[+li.getAttribute("data-pi")];
      plist.hidden = true;
      if (p.lat != null) setPlace(p.lat, p.lng, "search", p.label);
      else { F.loc = { method: "text", text: p.label, approx: true }; pin.value = p.label; locMsg(IC.pin + " <b>" + esc(p.label) + "</b> · a country (no map spot)"); paintPriv(); touch(); }
    });
    pin.addEventListener("blur", function () { setTimeout(function () { plist.hidden = true; }, 150); });
    $("#sj-f-nowhere").addEventListener("change", function (e) { if (e.target.checked) { F.loc = { method: "none", text: "" }; pin.value = ""; locMsg(""); fieldErr("sj-f-lerr", ""); paintPriv(); } });
    $("#sj-f-file").addEventListener("change", function (e) {
      var files = [].slice.call(e.target.files || []).slice(0, MAX_PHOTOS - F.photos.length), errEl = $("#sj-f-pherr"); errEl.hidden = true;
      e.target.value = "";
      if (!files.length) return;
      $("#sj-f-more").open = true;
      $("#sj-f-addph").disabled = true; $("#sj-f-addph").lastChild.textContent = "Preparing photo…";
      Promise.all(files.map(function (f) { return processPhoto(f).catch(function (er) { errEl.textContent = er.message; errEl.hidden = false; return null; }); })).then(function (list) {
        list.forEach(function (u) { if (u && F.photos.length < MAX_PHOTOS) F.photos.push(u); });
        $("#sj-f-addph").disabled = false; $("#sj-f-addph").lastChild.textContent = "Add photos"; paintPhotos(); touch();
      });
    });
    // closing never asks "are you sure?": an Add sighting you didn't save is kept as a draft (Start over throws it away)
    S.onClose = function () {
      clearTimeout(dT);
      if (!edit && !F.saved && F.dirty) { draftSet(collect()); toast("Not saved yet - what you typed is kept. Press Add sighting to carry on."); }
      else if (!edit && !F.saved && !F.dirty && !dr) draftSet(null);
      if (!F.saved && opts.back) opts.back();
    };
    function read() {
      var gerr = $("#sj-f-gerr"); gerr.hidden = true;
      var bad = null;
      var v = P.value(); if (!v.ok) { P.err("Choose the snake - or tick \"I don't know which snake it is\"."); bad = bad || $("#sj-f-sp"); }
      var iso = "";
      if (F.prec === "day") iso = $("#sj-f-day").value; else if (F.prec === "month") iso = $("#sj-f-month").value; else if (F.prec === "year") iso = String($("#sj-f-year").value || "").trim();
      var dErr = "";
      if (F.prec !== "unknown" && !iso) dErr = F.prec === "day" ? "Add the date - or pick Month, Year or Don't know." : F.prec === "month" ? "Choose the month - or pick Year or Don't know." : "Type the year - or pick Don't know.";
      else if (F.prec === "year" && !(+iso >= 1900 && +iso <= new Date().getFullYear())) dErr = "That year doesn't look right.";
      else if (iso && iso > todayIso().slice(0, iso.length)) dErr = "That date is in the future.";
      fieldErr("sj-f-derr", dErr); if (dErr) bad = bad || $("#sj-f-derr");
      var nowhere = $("#sj-f-nowhere").checked, text = pin.value.trim();
      var lErr = !nowhere && !text && F.loc.lat == null ? "Add where it was - pick on the map, your location or a few words - or tick \"I don't remember where\"." : "";
      fieldErr("sj-f-lerr", lErr); if (lErr) bad = bad || $("#sj-f-lerr");
      if (bad) { try { bad.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {} return null; }
      var loc = nowhere ? { method: "none", text: "" } : F.loc.lat != null && text === F.loc.text ? F.loc : { method: "text", text: text, approx: true };
      if (nowhere && F.priv !== "private") F.priv = "private";
      return { species: v.species, conf: v.unknown ? "unsure" : F.conf, date: { prec: F.prec, iso: iso }, time: $("#sj-f-time").value, loc: loc, privacy: F.priv,
        count: $("#sj-f-count").value, cond: F.cond, behaviour: $("#sj-f-beh").value, habitat: $("#sj-f-hab").value, weather: $("#sj-f-wea").value, size: $("#sj-f-size").value, notes: $("#sj-f-notes").value.trim() };
    }
    // a save that didn't work: say why, keep everything typed (and the draft), offer to try again
    function saveFailed(why, another) {
      if (!edit) draftSet(collect());
      var g = $("#sj-f-gerr");
      g.innerHTML = "<b>Couldn't save this sighting.</b> " + esc(why) + " " + (edit ? "Your changes are still here." : "What you typed is kept on this device as a draft, so nothing is lost.") +
        ' <button type="button" class="sj-btn sj-primary" data-retry="' + (another ? "another" : "one") + '">Try again</button>';
      g.hidden = false; try { g.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
    }
    function save(another) {
      var data = read(); if (!data) return;
      var res;
      try {
        if (edit) {
          res = update(r.id, data, data.species !== r.species ? "Changed while editing" : "");
          if (!res.ok) { saveFailed(res.why === "missing" ? "This sighting isn't in your journal any more (deleted on another device?)." : "This device's storage is full or blocked - remove a photo or free some space, then try again.", false); return; }
          var same = JSON.stringify(ph0) === JSON.stringify(F.photos);
          if (!same && !setRecPhotos(r.id, F.photos)) toast("Saved - but storage is full, so the photo changes weren't kept.");
        } else {
          res = create(data, F.photos);
          if (!res.ok) { saveFailed("This device's storage is full or blocked" + (F.photos.length ? " - removing a photo may help." : "."), another); return; }
          if (res.photoFail) toast("Saved - but storage is full, so the photo wasn't kept.");
          var cb = $("#sj-f-seen"), c = cardOf(data.species);
          if (cb && cb.checked && c && !c.classList.contains("done")) { c.classList.add("done"); if (W.SL_REFRESH) setTimeout(W.SL_REFRESH, 50); }
        }
      } catch (er) { saveFailed("Something went wrong (" + String(er && er.message || er).slice(0, 80) + ").", another); return; }
      F.saved = true; F.dirty = false; clearTimeout(dT); if (!edit) draftSet(null);
      S.close(true); rerenderIfOpen();
      var off = navigator.onLine === false ? " (on this device - you're offline; it goes to your account when you're back online)" : "";
      if (another) { toast("Saved" + off + ". Add the next one."); openForm(null, { prec: data.date.prec, iso: data.date.iso, loc: data.loc.lat != null || data.loc.text ? data.loc : null, noDraft: true }, opts); }
      else if (edit && opts.back) { toast("Sighting updated."); opts.back(); }
      else { toast(edit ? "Sighting updated." : "Sighting saved to your journal" + off + "."); if (!edit && res.rec) flash(res.rec.id); }
    }
    $("#sj-f-save").addEventListener("click", function () { save(false); });
    var an = $("#sj-f-another"); if (an) an.addEventListener("click", function () { save(true); });
    el.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); });
    if (!edit && !preset.species && !(dr && (dr.species || dr.unknown))) setTimeout(function () { try { $("#sj-f-sp").focus({ preventScroll: true }); } catch (e) {} }, 60);
    return S;
  }
  function flash(id) {
    if (!D.documentElement.classList.contains("sl-in-sightings")) return;
    if (sub !== "journal") show("journal");
    var c = D.querySelector('.sj-card[data-id="' + cssEsc(id) + '"]'); if (!c) return;
    c.classList.add("sj-new"); try { c.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
    setTimeout(function () { c.classList.remove("sj-new"); }, 2200);
  }

  // ------------------------------------------------------------------ events
  function onRootClick(e) {
    if (e.target.closest(".sj-pop")) return; // (the map's own list of what was tapped handles itself)
    var b = e.target.closest("[data-act], [data-sub-go], [data-jf], [data-mf], [data-open], [data-jv]"); if (!b || !root || !root.contains(b)) return;
    if (b.hasAttribute("data-jv")) { jf.view = b.getAttribute("data-jv"); lsSet("sl-sj-jview", jf.view); [].forEach.call(root.querySelectorAll("[data-jv]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); var gl = D.getElementById("sj-gallery"); if (gl) gl.classList.toggle("sj-list", jf.view === "list"); return; }
    if (b.hasAttribute("data-open")) { var ko = b.getAttribute("data-open"); if (ko.indexOf("rec:") === 0) openDetail(ko.slice(4)); else openInat(ko.slice(5)); return; }
    if (b.hasAttribute("data-sub-go")) { show(b.getAttribute("data-sub-go"), { push: true }); try { D.getElementById("sj-nav").scrollIntoView({ block: "nearest" }); } catch (er) {} return; }
    if (b.hasAttribute("data-jf")) { jf.status = b.getAttribute("data-jf"); [].forEach.call(root.querySelectorAll("[data-jf]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); paintGallery(); return; }
    if (b.hasAttribute("data-mf")) { var k = b.getAttribute("data-mf"); mf[k] = b.getAttribute("data-v"); if (k === "st" && mf.st !== "any") { mf.grade = "any"; } if (k === "grade" && mf.grade !== "any") { mf.st = "any"; } renderMap(); return; }
    var a = b.getAttribute("data-act");
    if (a === "add") openForm(null);
    else if (a === "open") openDetail(b.getAttribute("data-id"));
    else if (a === "edit") { var re = get(b.getAttribute("data-id")); if (re) openForm(re); }
    else if (a === "del") doDelete(b.getAttribute("data-id"));
    else if (a === "tomap") backToMap();
    else if (a === "inat") openInat(b.getAttribute("data-id"));
    else if (a === "fav") { var on = favToggle(b.getAttribute("data-fav")); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); if (sub === "favs" && !on) renderFavs(); }
    else if (a === "spfav") { if (W.SL_toggleFav) W.SL_toggleFav(b.getAttribute("data-id")); renderFavs(); }
    else if (a === "sp") openSpecies(b.getAttribute("data-id"));
    else if (a === "inat-retry") { INATS = null; renderMap(); }
    else if (a === "pvfeed") { var pb = D.getElementById("sl-sightings-btn"); if (pb) pb.click(); }
  }
  function openSpecies(id) {
    var c = cardOf(id); if (!c) return;
    var bt = c.querySelector(".card-bottom .map-btn") || [].filter.call(c.querySelectorAll("button"), function (x) { return /see more info/i.test(x.textContent); })[0];
    if (bt) bt.click();
  }
  D.addEventListener("click", function (e) {
    var w = e.target.closest(".sj-favw"); if (!w) return;
    var meta = null; try { meta = JSON.parse(w.getAttribute("data-meta") || "null"); } catch (er) {}
    var on = favToggle(w.getAttribute("data-fav"), meta);
    w.classList.toggle("on", on); w.setAttribute("aria-pressed", String(on)); w.lastChild.textContent = on ? "Favourite" : "Add to favourites";
    rerenderIfOpen();
  });
  D.addEventListener("input", function (e) {
    if (e.target.id === "sj-q") { jf.q = e.target.value; paintGallery(); }
    else if (e.target.id === "sj-mq") { mf.q = e.target.value; if (bigMap) bigMap.redraw(); paintMapList(); }
  });
  D.addEventListener("change", function (e) { if (e.target.id === "sj-sort") { jf.sort = e.target.value; paintGallery(); } });
  W.addEventListener("sl-favs", function () { if (sub === "favs") rerenderIfOpen(); });
  W.addEventListener("sl-kv-synced", function () { ST = null; rerenderIfOpen(); announce(); });
  W.addEventListener("sl-sj-synced", function () { ST = null; rerenderIfOpen(); announce(); });

  // ------------------------------------------------------------------ the main map's Sightings view (v6.98)
  // With Sightings on in the Map tab, your own sightings are on that map too (the same pins as the sightings map), and a
  // small bar takes you on from the place you are looking at: Add a sighting here (the picker starts at this place) or
  // Open in My Sightings (the sightings map - the same map, at the same place). The Sightings button itself (#sg-toggle,
  // in the map's toolbar) is unchanged: it still switches the map's iNaturalist sightings on and off.
  function bridgeInit() {
    var sg = D.getElementById("sg-toggle"), st = smStage(); if (!sg || !st || D.getElementById("sj-bridge")) return;
    var el = D.createElement("div"); el.id = "sj-bridge"; el.className = "sj-bridge"; el.hidden = true; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Your sightings here");
    el.innerHTML = '<span class="sj-bridge-t" id="sj-bridge-t"></span><span class="sj-bridge-bs"><button type="button" class="sj-btn sj-sm sj-primary" data-bridge="add">' + IC.plus + '<span class="sj-lw">Add a sighting here</span><span class="sj-ls">Add here</span></button><button type="button" class="sj-btn sj-sm" data-bridge="open">' + IC.map + '<span class="sj-lw">Open in My Sightings</span><span class="sj-ls">My Sightings</span></button></span>';
    st.appendChild(el);
    ["pointerdown", "pointerup", "dblclick", "wheel", "touchstart"].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-bridge]"); if (!b) return;
      if (b.getAttribute("data-bridge") === "add") openForm(null, null, { fromMap: true }); else goSightingsMap();
    });
    new MutationObserver(bridgeSync).observe(sg, { attributes: true, attributeFilter: ["aria-pressed"] });
    W.addEventListener("sl-sightings-changed", bridgeSync);
    bridgeSync();
  }
  function bridgeSync() {
    var sg = D.getElementById("sg-toggle"), el = D.getElementById("sj-bridge"); if (!sg || !el) return;
    var on = sg.getAttribute("aria-pressed") === "true";
    el.hidden = !on;
    if (on) bridgeCount();
    SM.key = ""; smPins();
  }
  // how many of your sightings are in view (said again a moment after the map moves)
  var bcT = 0;
  function bridgeCount() {
    var t = D.getElementById("sj-bridge-t"), el = D.getElementById("sj-bridge"); if (!t || !el || el.hidden) return;
    var P = mapPoints(), v = W.SL_MAP_VIEW ? W.SL_MAP_VIEW() : null, n = v ? P.filter(function (p) { return p.lat <= v.n && p.lat >= v.s && p.lng >= v.w && p.lng <= v.e; }).length : P.length;
    var txt = !P.length ? "Your own sightings show here too" : n ? n + " of your sightings in view" : "None of your sightings in view (" + P.length + " elsewhere)";
    if (t.textContent !== txt) t.innerHTML = '<span class="sj-dot sl"></span>' + esc(txt);
  }

  function init() {
    root = D.getElementById("sj-root");
    if (root) root.addEventListener("click", onRootClick);
    var nav = D.getElementById("sj-nav");
    if (nav) {
      nav.addEventListener("click", function (e) { var b = e.target.closest("[data-sec]"); if (b) show(b.getAttribute("data-sec"), { push: true }); });
      nav.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        var i = SECS.indexOf(secOf(sub)) + (e.key === "ArrowRight" ? 1 : -1); i = (i + SECS.length) % SECS.length; show(SECS[i]);
        var b = nav.querySelector('[data-sec="' + SECS[i] + '"]'); if (b) b.focus();
      });
    }
    var subnav = D.getElementById("sj-subnav");
    if (subnav) subnav.addEventListener("click", function (e) { var b = e.target.closest("[data-sub]"); if (b) show(b.getAttribute("data-sub"), { push: true }); });
    // leaving the Sightings tab: the map goes home to the Map tab (at the place it was showing)
    new MutationObserver(function () { if (!D.documentElement.classList.contains("sl-in-sightings")) { smRelease("map"); fromMap = false; } }).observe(D.documentElement, { attributes: true, attributeFilter: ["class"] });
    // Escape on the sightings map you came to from the main map: back to the main map (a panel open closes first)
    D.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || e.defaultPrevented || openSheets.length || !fromMap || sub !== "map" || !D.documentElement.classList.contains("sl-in-sightings")) return;
      var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (root && root.querySelector(".sj-pop")) { root.querySelector(".sj-pop").remove(); return; }
      backToMap();
    });
    bridgeInit();
    var s0 = lsGet(SUBKEY); if (SUBS.indexOf(s0) >= 0) sub = s0;
    state(); announce();
  }

  W.SL_SJ = {
    ready: true, show: show, render: render, add: function (preset) { return openForm(null, preset); }, open: openDetail, edit: function (id) { return openForm(get(id)); },
    all: all, get: get, create: create, update: update, remove: remove, setPhotos: setRecPhotos, photos: photosOf,
    statusOf: function (r) { return statusOf(typeof r === "string" ? get(r) : r); }, publicView: publicView, stats: stats, mapPoints: mapPoints, inatList: function () { return INATS || []; },
    processPhoto: processPhoto, sensitive: sensitive, favs: favs, favToggle: favToggle, reload: function () { ST = null; state(); rerenderIfOpen(); },
    importLegacy: function () { state(); return importLegacy(); }, inatLoad: inatLoad, sub: function () { return sub; }, COMMUNITY_LIVE: COMMUNITY_LIVE,
    // v6.98: the one shared map (tests, and the Map tab)
    goMap: goSightingsMap, picker: openPicker, mapView: function () { var t = smTop(); return t ? t.view : ""; }, draft: draftGet,
    // v7.02 (sightmap): the ONE shared map, for any Sightings view (sessions, trips...): mapShow(box, pts, onOpen) lends the
    // Map tab's own map into box and draws pts() [{ key, lat, lng, kind: "sl" | "inat" | "pick", name, status }] as grouped
    // pins; a tap calls onOpen(list of points). Resolves to { release(), redraw(), centre(lat, lng, zoom), zoomTo(points) }.
    // mapPopList(box, list) is the small list popup the Sightings map uses for a group of points.
    mapShow: worldMap, mapPopList: popList,
    // (for sightings/community.js)
    _k: { esc: esc, IC: IC, sp: sp, species: species, tile: tile, openSpecies: openSpecies, sheet: sheet, toast: toast, statusOf: statusOf, stats: stats, all: all,
      photosOf: photosOf, displayName: displayName, root: function () { return root; }, sub: function () { return sub; }, show: show }
  };
  init();
  // the boot script may have asked for an inner tab before this file arrived
  if (W.SL_SJ_PENDING) { var p = W.SL_SJ_PENDING; W.SL_SJ_PENDING = null; show(p); }
})();
