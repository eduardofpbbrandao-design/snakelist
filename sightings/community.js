/* SnakeList Community sharing (v6.94, 8 Dec 2026) - the "Community Sightings" and "Species Discovered" sections of the
 * Sightings tab, public profiles, and the sharing settings. Loaded by sightings/sj.js when one of them is opened.
 *
 * Privacy first (Eduardo's rules for kids' safety):
 *   * everything is PRIVATE until the account switches "Share my collection" on (default off); each sighting has its own
 *     Private / Public choice (default Private); any species can be hidden from the public collection;
 *   * a public sighting contains: species, country, (region - never with Extra-safe, which is on by default), month,
 *     status (never "verified" - only a reviewer can give that), and a re-encoded photo only if the account chose to share
 *     photos. Never coordinates, notes, times, the town, the account's name, e-mail or a photo of the person;
 *   * marking a snake Seen never makes it public: the public collection is the species of your PUBLIC sightings plus any
 *     you tick yourself, minus hidden ones;
 *   * the server enforces all of it (firebase/firestore.rules "Community sharing"), not just this page.
 *
 * The backend is Firestore (window.SL_FB). Until the rules are deployed every read is refused (permission-denied): then
 * the page says "Community sharing opens soon" - it never shows made-up members or sightings. Tests replace the backend
 * with window.__SJ_COMMUNITY_MOCK (set by the test before the page loads; nothing in SnakeList ever sets it).
 *
 * Saved on this device (per account): sl-sj-share { share, young, photos, hidden: [ids], pick: [ids], avatar, color }
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_SJC) return;
  var K = W.SL_SJ && W.SL_SJ._k; if (!K) return;
  var esc = K.esc, IC = K.IC, NOW = "__NOW__";
  var SKEY = "sl-sj-share", ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/, NICK_RE = /^[A-Za-z0-9 _.-]{2,24}$/;
  var COLORS = ["#2b6a2a", "#4f8a3c", "#8a6a1f", "#a4532c", "#3d6f9e", "#6a5a8c"];
  var STATUS_L = { verified: "Verified", photo: "Photo-supported", unverified: "Unverified", "needs-id": "Needs ID" };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  IC.user = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"></circle><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"></path></svg>';
  IC.back = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg>';
  IC.gear = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"></path></svg>';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

  // ------------------------------------------------------------------ the account's sharing choices (private)
  function settings() {
    var s = {}; try { s = JSON.parse(lsGet(SKEY) || "{}") || {}; } catch (e) { s = {}; }
    var ids = function (a) { return Array.isArray(a) ? uniq(a.filter(function (x) { return typeof x === "string" && ID_RE.test(x); })).slice(0, 1000) : []; };
    return { share: s.share === true, young: s.young !== false, photos: s.photos === true, hidden: ids(s.hidden), pick: ids(s.pick),
      avatar: s.avatar === "initial" ? "initial" : "snake", color: Math.max(0, Math.min(5, parseInt(s.color, 10) || 0)) };
  }
  function saveSettings(s) { lsSet(SKEY, JSON.stringify(s)); }
  function nickname() { return K.displayName(); }

  // ------------------------------------------------------------------ what would be public (pure, also used by the tests)
  function monthOf(d) {
    if (!d || !d.iso) return "";
    if (d.prec === "day" || d.prec === "month") return d.iso.slice(0, 7);
    if (d.prec === "year") return d.iso.slice(0, 4);
    return "";
  }
  // a region only from "Town, Region, Country" (the middle part) - never the town, and never with Extra-safe
  function regionOf(r, young) {
    if (young || !r.loc || !r.loc.country) return "";
    var parts = String(r.loc.text || "").replace(/^≈\s*/, "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length < 3 || parts[parts.length - 1].toLowerCase() !== r.loc.country.toLowerCase()) return "";
    var reg = parts[parts.length - 2];
    return /\d/.test(reg) ? "" : reg.slice(0, 60);
  }
  // the sightings that may be shared: Public ones of a known species that isn't hidden
  function eligible(s) {
    var hid = {}; s.hidden.forEach(function (x) { hid[x] = 1; });
    return K.all().filter(function (r) { return r.privacy !== "private" && r.species && ID_RE.test(r.species) && !hid[r.species]; });
  }
  function collectionIds(s) {
    var hid = {}; s.hidden.forEach(function (x) { hid[x] = 1; });
    return uniq(eligible(s).map(function (r) { return r.species; }).concat(s.pick)).filter(function (x) { return !hid[x] && ID_RE.test(x); }).sort();
  }
  // ONE public sighting document: only these fields - the rules refuse anything else
  function sightingDoc(uid, r, s, photo) {
    var spc = K.sp(r.species) || {}, st = K.statusOf(r);
    return { uid: uid, public: true, species: r.species, name: String(r.name || spc.name || "").slice(0, 120), sci: String(r.sci || spc.sci || "").slice(0, 120),
      family: String(spc.fam || "").slice(0, 60), country: String(r.loc && r.loc.country || "").slice(0, 60), region: regionOf(r, s.young),
      month: monthOf(r.date), status: st === "verified" ? "unverified" : st, photo: s.photos && photo ? photo : "", at: NOW };
  }
  function profileDoc(uid, s, n) { return { uid: uid, public: true, name: nickname(), avatar: s.avatar, color: s.color, species: n, updatedAt: NOW }; }
  function collectionDoc(uid, ids) { return { uid: uid, public: true, ids: ids.join(","), count: ids.length, updatedAt: NOW }; }
  function settingsDoc(s) { return { share: s.share, young: s.young, hidden: s.hidden.slice(), updatedAt: NOW }; }

  // a journal photo made small enough for a public sighting (JPEG, <= 800 px, < 300 KB)
  function smallPhoto(src) {
    return new Promise(function (res) {
      if (!src) return res("");
      var im = new Image();
      im.onload = function () {
        var m = 800, q = 0.78;
        for (var i = 0; i < 7; i++) {
          var k = Math.min(1, m / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
          var c = D.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
          var out = c.toDataURL("image/jpeg", q);
          if (out.length <= 290000) return res(out);
          if (q > 0.55) q -= 0.1; else m = Math.round(m * 0.8);
        }
        res("");
      };
      im.onerror = function () { res(""); };
      im.src = src;
    });
  }

  // ------------------------------------------------------------------ the backend
  // Firestore through window.SL_FB, or the test double. Every call rejects with { soon: true } when sharing isn't open
  // (no account service in this copy, the rules not deployed yet -> permission-denied, offline).
  function soonErr(e) { var x = new Error((e && (e.code || e.message)) || "unavailable"); x.soon = true; x.code = e && e.code; return x; }
  function fsAdapter(db) {
    var fv = function () { return W.firebase.firestore.FieldValue.serverTimestamp(); };
    var fix = function (o) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k] === NOW ? fv() : o[k]; }); return c; };
    var rows = function (q) { return q.get().then(function (s) { return s.docs.map(function (d) { var x = d.data(); x._id = d.id; return x; }); }); };
    var me = function () { var u = W.SL_FB.user && W.SL_FB.user(); return u && u.uid ? u.uid : null; };
    return {
      me: me,
      profiles: function () { return rows(db.collection("publicProfiles").where("public", "==", true).limit(500)); },
      collections: function () { return rows(db.collection("publicCollections").where("public", "==", true).limit(500)); },
      sightings: function () { return rows(db.collection("publicSightings").where("public", "==", true).limit(600)); },
      mySightings: function (uid) { return rows(db.collection("publicSightings").where("uid", "==", uid).where("public", "==", true).limit(1000)); },
      counts: function () { return rows(db.collection("speciesCounts").where("users", ">", 0).limit(5000)); },
      mySettings: function (uid) { return db.doc("communitySettings/" + uid).get().then(function (d) { return d.exists ? d.data() : null; }); },
      // ops: [{ set|merge|del: "path", data }] - committed in order, in batches (the first batch holds settings + collection + profile)
      commit: function (groups) {
        return groups.reduce(function (p, ops) {
          return p.then(function () {
            var b = db.batch();
            ops.forEach(function (o) { if (o.del) b.delete(db.doc(o.del)); else b.set(db.doc(o.set || o.merge), fix(o.data), o.merge ? { merge: true } : undefined); });
            return b.commit();
          });
        }, Promise.resolve());
      }
    };
  }
  var BE = null;
  function backend() {
    if (W.__SJ_COMMUNITY_MOCK) return Promise.resolve(W.__SJ_COMMUNITY_MOCK);
    if (BE) return BE;
    if (!W.SL_FB || !W.SL_FB.load) return Promise.reject(soonErr({ code: "unavailable" }));
    BE = W.SL_FB.load().then(fsAdapter, function (e) { BE = null; throw soonErr(e); });
    return BE;
  }
  function call(fn) { return backend().then(fn).catch(function (e) { throw e && (e.soon || e.signin) ? e : soonErr(e); }); }

  // the public data, read once per visit (refresh with "Reload")
  var DATA = null, LOADING = null;
  function loadAll(force) {
    if (DATA && !force) return Promise.resolve(DATA);
    if (LOADING && !force) return LOADING;
    LOADING = call(function (b) {
      return Promise.all([b.profiles(), b.collections(), b.sightings(), b.counts().catch(function () { return []; })]).then(function (r) {
        var prof = {}; r[0].forEach(function (p) { if (p && p.uid && p.public === true && NICK_RE.test(p.name || "")) prof[p.uid] = p; });
        var cols = {}; r[1].forEach(function (c) { if (c && prof[c.uid] && c.public === true) cols[c.uid] = String(c.ids || "").split(",").filter(function (x) { return ID_RE.test(x); }); });
        // only sightings of members whose profile is public right now
        var sights = r[2].filter(function (x) { return x && prof[x.uid] && x.public === true && ID_RE.test(x.species || ""); });
        // members per species: from the server's counts (Cloud Function), else counted here from the collections -
        // one collection per member, so several sightings by one person are always ONE member
        var per = {}, fromServer = r[3].length > 0;
        if (fromServer) r[3].forEach(function (c) { var id = c._id || c.id; if (ID_RE.test(id || "") && +c.users > 0) per[id] = +c.users; });
        else Object.keys(cols).forEach(function (uid) { uniq(cols[uid]).forEach(function (id) { per[id] = (per[id] || 0) + 1; }); });
        DATA = { prof: prof, cols: cols, sights: sights, per: per, fromServer: fromServer, at: Date.now() };
        LOADING = null; return DATA;
      });
    }).catch(function (e) { LOADING = null; throw e; });
    return LOADING;
  }

  // ------------------------------------------------------------------ publishing (the account's own documents)
  var busy = false;
  function publish(s) {
    return call(function (b) {
      var uid = b.me(); if (!uid) { var e = new Error("signin"); e.signin = true; throw e; }
      return b.mySightings(uid).catch(function () { return []; }).then(function (old) {
        var groups = [], ops = [];
        if (!s.share) {
          // off: the settings, profile and collection together (the rules insist), then every shared sighting
          groups.push([{ set: "communitySettings/" + uid, data: settingsDoc(s) }, { del: "publicProfiles/" + uid }, { del: "publicCollections/" + uid }]);
          old.forEach(function (o) { ops.push({ del: "publicSightings/" + (o._id || o.id) }); });
        } else {
          var ids = collectionIds(s);
          groups.push([{ set: "communitySettings/" + uid, data: settingsDoc(s) }, { set: "publicCollections/" + uid, data: collectionDoc(uid, ids) }, { set: "publicProfiles/" + uid, data: profileDoc(uid, s, ids.length) }]);
          var want = {}, have = {};
          old.forEach(function (o) { have[o._id || o.id] = o; });
          var recs = eligible(s);
          return Promise.all(recs.map(function (r) { return s.photos && r.photos ? smallPhoto(K.photosOf(r.id)[0]) : Promise.resolve(""); })).then(function (photos) {
            recs.forEach(function (r, i) {
              var id = uid + "_" + r.id, d = sightingDoc(uid, r, s, photos[i]), h = have[id];
              // a reviewer's "verified" stays while the snake is the same
              if (h && h.status === "verified" && h.species === d.species) d.status = "verified";
              want[id] = 1;
              if (h && ["species", "name", "sci", "family", "country", "region", "month", "status", "photo"].every(function (k) { return h[k] === d[k]; })) return;
              ops.push({ merge: "publicSightings/" + id, data: d });
            });
            Object.keys(have).forEach(function (id) { if (!want[id]) ops.push({ del: "publicSightings/" + id }); });
            for (var i = 0; i < ops.length; i += 400) groups.push(ops.slice(i, i + 400));
            return b.commit(groups).then(function () { return { uid: uid, shared: recs.length, species: ids.length }; });
          });
        }
        for (var i = 0; i < ops.length; i += 400) groups.push(ops.slice(i, i + 400));
        return b.commit(groups).then(function () { return { uid: uid, shared: 0, species: 0 }; });
      });
    });
  }
  // after the journal changes, the shared copies follow (only while sharing is on and the backend is there)
  var syncT = 0;
  function autoSync() {
    var s = settings(); if (!s.share) return;
    clearTimeout(syncT); syncT = setTimeout(function () { if (busy) return; busy = true; publish(s).then(function () { DATA = null; }, function () {}).then(function () { busy = false; }); }, 1500);
  }
  W.addEventListener("sl-sightings-changed", autoSync);

  // ------------------------------------------------------------------ small UI parts
  function avatar(p, big) {
    var c = COLORS[Math.max(0, Math.min(5, +p.color || 0))], n = String(p.name || "?").trim();
    var inner = p.avatar === "initial" ? '<span class="sjc-av-l">' + esc(n.charAt(0).toUpperCase() || "?") + "</span>" : '<svg class="snake-s" viewBox="-23.5 2 156 145.5" aria-hidden="true"><use href="#mark-snake"></use></svg>';
    return '<span class="sjc-av' + (big ? " big" : "") + '" style="--av:' + c + '" aria-hidden="true">' + inner + "</span>";
  }
  function monthLabel(m) {
    if (!m) return "Date not shared";
    var p = m.split("-"); return p.length === 2 ? MONTHS[+p[1] - 1] + " " + p[0] : p[0];
  }
  function placeLabel(x) { return x.country ? (x.region ? x.region + ", " : "") + x.country : "Place not shared"; }
  function stChip(st) { return '<span class="sj-chip st-' + esc(st) + '">' + esc(STATUS_L[st] || "Unverified") + "</span>"; }
  function spPhoto(id) { var t = K.tile(id); return t ? '<span class="sj-ph tile" style="' + t + '"></span>' : '<span class="sj-ph none"><span class="sj-ph-q">?</span></span>'; }
  function soonHTML(what) {
    var S = K.stats(), s = settings();
    return '<div class="sj-soon sjc-soon">' + IC.snake + "<h3>Community sharing opens soon</h3>" +
      "<p>" + esc(what) + " will appear here once SnakeList's sharing server is switched on. Until then <b>nothing is uploaded</b> - your sightings stay in your journal, and there are no other members' sightings to show yet.</p>" +
      (S.publicCount ? '<p class="sj-soon-n"><b>' + S.publicCount + "</b> of your sightings " + (S.publicCount === 1 ? "is" : "are") + " marked Public. They'll only be shared if you also switch on <i>Share my collection</i>" + (s.share ? " (you have - it will start when sharing opens)" : "") + ".</p>" : "") +
      '<button type="button" class="sj-btn" data-c="settings">' + IC.gear + "Sharing settings</button></div>" + myPreviewHTML() + howHTML();
  }
  // v7.02: while sharing isn't open, you can still see exactly what others WOULD see of you - built on this device from your
  // own Public sightings with the same rules as the upload (sightingDoc: species, country, region only without Extra-safe,
  // month, status). Nothing is uploaded and nobody else's data is shown or made up.
  function myPreviewHTML() {
    var s = settings(), L = eligible(s), ids = collectionIds(s), n = nickname();
    var h = '<section class="sj-sec sjc-mine" aria-labelledby="sjc-mine-h"><h3 class="sj-h3" id="sjc-mine-h">Your public preview</h3>' +
      '<p class="sj-muted">What other members would see of you once sharing opens' + (s.share ? "" : " and you switch on <i>Share my collection</i>") + '. Only you can see this preview - nothing has been uploaded.</p>' +
      '<div class="sjc-me sjc-me-pv">' + avatar({ name: n, avatar: s.avatar, color: s.color }) + '<div class="sjc-me-t"><b>' + esc(n) + '</b><span class="sjc-me-s">' + ids.length + " species in your public collection · " + L.length + " public sighting" + (L.length === 1 ? "" : "s") + "</span></div></div>";
    if (!L.length) return h + '<p class="sj-none">None of your sightings is Public, so none would be shared. To share one, open it in My Sightings and choose Public under <i>Who can see it</i>.</p></section>';
    var A = { prof: {} };
    return h + '<div class="sj-gallery">' + L.slice(0, 24).map(function (r) {
      var ph = s.photos && r.photos ? (K.photosOf(r.id) || [])[0] || "" : "";
      return sightCard(sightingDoc("me", r, s, ph), A, true).replace(">Shared SnakeList sighting<", ">Preview · not shared yet<");
    }).join("") + "</div>" + (L.length > 24 ? '<p class="sj-muted">and ' + (L.length - 24) + " more.</p>" : "") + "</section>";
  }
  function previewHTML() {
    return W.SL_SIGHTINGS2 ? '<section class="sj-sec"><h3 class="sj-h3">Sightings preview</h3><p class="sj-muted">You have the Sightings preview switched on (Settings &gt; Previews). Its test feed is here instead of on the home screen.</p><button type="button" class="sj-btn" data-act="pvfeed">Open the preview feed</button></section>' : "";
  }
  function howHTML() {
    return '<section class="sj-sec"><h3 class="sj-h3">How sharing works</h3><ul class="sj-howlist">' +
      "<li><b>Off unless you choose.</b> Nothing is public until you switch on <i>Share my collection</i>. Each sighting is Private until you make it Public, and you can hide any species.</li>" +
      "<li><b>No exact places.</b> Others only see the country (and the region, if you turn Extra-safe off) and the month - never coordinates, your notes, the time or the town.</li>" +
      "<li><b>Extra-safe is on by default</b> (recommended for under 13s): only the country is shown.</li>" +
      "<li><b>No names, no messages.</b> Just a nickname you choose and an initial or snake avatar - no real names, e-mails or photos of you, no chat.</li>" +
      "<li><b>Seen is not verified.</b> Only a SnakeList reviewer can verify a sighting. Shared sightings never change a species' official range map.</li></ul></section>";
  }

  // ------------------------------------------------------------------ the views
  var view = { tab: "sightings", q: "", fam: "", country: "", year: "", st: "", who: "", uid: "", dq: "", dfam: "", dsort: "members" };
  var host = null;
  function render(root, which) {
    host = root;
    if (which === "discovered") return renderDiscovered();
    if (view.uid) return renderProfile(view.uid);
    return renderCommunity();
  }
  function loading(t) { host.innerHTML = '<div class="sj-wrap"><p class="sjc-loading" role="status">' + esc(t) + "</p></div>"; }
  function headHTML(title, lead) {
    return '<header class="sj-head"><div class="sj-head-t"><h2 class="sj-h">' + esc(title) + '</h2><p class="sj-lead">' + lead + "</p></div></header>";
  }
  function meCard() {
    var s = settings(), n = nickname();
    var signed = false; try { var b = W.__SJ_COMMUNITY_MOCK || null; signed = b ? !!b.me() : !!(W.SL_FB && W.SL_FB.user && W.SL_FB.user()); } catch (e) {}
    return '<section class="sjc-me" aria-label="Your sharing">' + avatar({ name: n, avatar: s.avatar, color: s.color }) +
      '<div class="sjc-me-t"><b>' + esc(n) + '</b><span class="sjc-me-s">' + (s.share ? '<span class="sjc-dot on"></span>Sharing on · ' + collectionIds(s).length + " species, " + eligible(s).length + " public sighting" + (eligible(s).length === 1 ? "" : "s") : '<span class="sjc-dot"></span>Sharing off · everything you add is private') +
      "</span>" + (!signed ? '<span class="sjc-me-s sj-muted">Sign in to share.</span>' : "") + "</div>" +
      '<button type="button" class="sj-btn" data-c="settings">' + IC.gear + "Sharing settings</button></section>";
  }
  function renderCommunity() {
    loading("Loading community sightings…");
    loadAll().then(function (A) {
      var h = '<div class="sj-wrap sjc">' + headHTML("Community sightings", "Snakes other SnakeList members chose to share - with the country and month only, never an exact place.") + meCard();
      h += '<div class="sjc-bar"><div class="sj-seg" role="group" aria-label="Show"><button type="button" data-ct="sightings" aria-pressed="' + (view.tab === "sightings") + '">Sightings</button><button type="button" data-ct="members" aria-pressed="' + (view.tab === "members") + '">Members</button></div>' +
        '<button type="button" class="sj-link" data-c="reload">Reload</button></div>';
      if (view.tab === "members") {
        h += '<div class="sjc-filters"><label class="sj-search">' + IC.search + '<input type="search" id="sjc-who" placeholder="Search members by nickname" aria-label="Search members by nickname" value="' + esc(view.who) + '"></label></div><div id="sjc-list"></div>';
      } else {
        var fams = uniq(A.sights.map(function (x) { return x.family; }).filter(Boolean)).sort(), ctry = uniq(A.sights.map(function (x) { return x.country; }).filter(Boolean)).sort(),
          years = uniq(A.sights.map(function (x) { return (x.month || "").slice(0, 4); }).filter(Boolean)).sort().reverse();
        var opt = function (v, cur, l) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(l || v) + "</option>"; };
        h += '<div class="sjc-filters"><label class="sj-search">' + IC.search + '<input type="search" id="sjc-q" placeholder="Snake or member" aria-label="Search by snake or member nickname" value="' + esc(view.q) + '"></label>' +
          '<select id="sjc-fam" aria-label="Family">' + opt("", view.fam, "All families") + fams.map(function (f) { return opt(f, view.fam); }).join("") + "</select>" +
          '<select id="sjc-country" aria-label="Country">' + opt("", view.country, "All countries") + ctry.map(function (f) { return opt(f, view.country); }).join("") + "</select>" +
          '<select id="sjc-year" aria-label="Year">' + opt("", view.year, "Any time") + years.map(function (f) { return opt(f, view.year); }).join("") + "</select>" +
          '<select id="sjc-st" aria-label="Verification">' + opt("", view.st, "Any status") + ["verified", "photo", "unverified", "needs-id"].map(function (f) { return opt(f, view.st, STATUS_L[f]); }).join("") + "</select></div>" +
          '<div id="sjc-list"></div>';
      }
      h += previewHTML() + "</div>";
      host.innerHTML = h; paintList();
    }, function (e) { host.innerHTML = '<div class="sj-wrap sjc">' + headHTML("Community sightings", "Snakes other SnakeList members chose to share.") + soonHTML("Members' shared sightings") + previewHTML() + "</div>"; void e; });
  }
  function filteredSightings(A) {
    var q = view.q.trim().toLowerCase();
    return A.sights.filter(function (x) {
      if (view.fam && x.family !== view.fam) return false;
      if (view.country && x.country !== view.country) return false;
      if (view.year && (x.month || "").slice(0, 4) !== view.year) return false;
      if (view.st && (x.status || "unverified") !== view.st) return false;
      if (view.species && x.species !== view.species) return false;
      if (q && (x.name + " " + x.sci + " " + x.species + " " + ((A.prof[x.uid] || {}).name || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return String(b.month || "").localeCompare(String(a.month || "")) || String(a.name).localeCompare(String(b.name)); });
  }
  function sightCard(x, A, noBy) {
    var p = A.prof[x.uid] || {};
    var ph = x.photo ? '<span class="sj-ph own" style="background-image:url(\'' + esc(x.photo).replace(/'/g, "%27") + '\')"><span class="sj-ph-tag">Member\'s photo</span></span>' : spPhoto(x.species).replace("</span>", '<span class="sj-ph-tag">Species photo</span></span>');
    return '<article class="sj-card sjc-card"><button type="button" class="sj-card-open" data-c="sp" data-id="' + esc(x.species) + '" aria-label="Open the ' + esc(x.name || x.species) + ' species page">' + ph +
      '<span class="sj-cb"><span class="sj-src">Shared SnakeList sighting</span><span class="sj-name">' + esc(x.name || x.species) + "</span>" + (x.sci && x.sci !== x.name ? '<i class="sj-sci">' + esc(x.sci) + "</i>" : "") +
      '<span class="sj-meta">' + IC.cal + "<span>" + esc(monthLabel(x.month)) + '</span></span><span class="sj-meta">' + IC.pin + "<span>" + esc(placeLabel(x)) + "</span></span>" +
      '<span class="sj-chips">' + stChip(x.status || "unverified") + "</span></span></button>" +
      (noBy ? "" : '<button type="button" class="sjc-by" data-c="profile" data-uid="' + esc(x.uid) + '">' + avatar(p) + "<span>" + esc(p.name || "A SnakeList member") + "</span></button>") + "</article>";
  }
  function paintList() {
    var el = D.getElementById("sjc-list"); if (!el || !DATA) return;
    var A = DATA;
    if (view.tab === "members") {
      var q = view.who.trim().toLowerCase();
      var ppl = Object.keys(A.prof).map(function (u) { return A.prof[u]; }).filter(function (p) { return !q || String(p.name).toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (b.species || 0) - (a.species || 0) || String(a.name).localeCompare(String(b.name)); });
      var nS = function (u) { return A.sights.filter(function (x) { return x.uid === u; }).length; };
      el.innerHTML = ppl.length ? '<div class="sjc-people">' + ppl.map(function (p) {
        var n = (A.cols[p.uid] || []).length, s = nS(p.uid);
        return '<button type="button" class="sjc-person" data-c="profile" data-uid="' + esc(p.uid) + '">' + avatar(p) + '<span class="sjc-person-t"><b>' + esc(p.name) + "</b><span>" + n + " species · " + s + " public sighting" + (s === 1 ? "" : "s") + "</span></span></button>";
      }).join("") + "</div>" : '<p class="sj-none">' + (q ? "No member's nickname matches “" + esc(view.who) + "”." : "Nobody shares a collection yet. Be the first - switch on sharing in Sharing settings.") + "</p>";
      return;
    }
    var L = filteredSightings(A);
    var lead = view.species ? '<p class="sjc-active">Showing public sightings of <b>' + esc((K.sp(view.species) || {}).name || view.species) + '</b> <button type="button" class="sj-link" data-c="clear-sp">Show all</button></p>' : "";
    el.innerHTML = lead + (L.length ? '<p class="sjc-n">' + L.length + " shared sighting" + (L.length === 1 ? "" : "s") + '</p><div class="sj-gallery">' + L.slice(0, 120).map(function (x) { return sightCard(x, A); }).join("") + "</div>"
      : '<p class="sj-none">' + (A.sights.length ? "No shared sightings match these filters." : "No shared sightings yet. Members' public sightings will appear here.") + "</p>");
  }

  function milestones(nSp, nS, nC, nPh) {
    var M = [[nS >= 1, "First shared sighting"], [nSp >= 5, "5 species shared"], [nSp >= 10, "10 species shared"], [nSp >= 25, "25 species shared"], [nSp >= 100, "100 species shared"], [nC >= 3, "3 countries"], [nPh >= 1, "Wildlife photographer"]];
    return M.filter(function (m) { return m[0]; }).map(function (m) { return m[1]; });
  }
  function renderProfile(uid) {
    loading("Loading profile…");
    loadAll().then(function (A) {
      var p = A.prof[uid];
      var h = '<div class="sj-wrap sjc sjc-prof"><button type="button" class="sj-link sjc-back" data-c="back">' + IC.back + "Community sightings</button>";
      if (!p) { host.innerHTML = h + '<p class="sj-none">This profile isn\'t shared (or no longer is).</p></div>'; return; }
      var ids = (A.cols[uid] || []).slice().sort(function (a, b) { return String((K.sp(a) || {}).name || a).localeCompare(String((K.sp(b) || {}).name || b)); });
      var S = A.sights.filter(function (x) { return x.uid === uid; }), ph = S.filter(function (x) { return x.photo; });
      var C = uniq(S.map(function (x) { return x.country; }).filter(Boolean));
      var ms = milestones(ids.length, S.length, C.length, ph.length);
      h += '<section class="sjc-card-acct">' + avatar(p, true) + '<div class="sjc-acct-t"><h2 class="sj-h">' + esc(p.name) + '</h2><p class="sj-lead">SnakeList member · shares a public collection</p></div>' +
        '<div class="sjc-acct-n"><div class="sj-stat"><b>' + ids.length + '</b><span>Species shared</span></div><div class="sj-stat"><b>' + S.length + '</b><span>Public sightings</span></div><div class="sj-stat"><b>' + C.length + "</b><span>" + (C.length === 1 ? "Country" : "Countries") + "</span></div></div></section>";
      if (ms.length) h += '<section class="sj-sec"><h3 class="sj-h3">Milestones</h3><ul class="sjc-ms">' + ms.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + '</ul><p class="sj-muted sj-small">Worked out from this member\'s public collection and sightings.</p></section>';
      h += '<section class="sj-sec"><h3 class="sj-h3">Species collection <small>' + ids.length + "</small></h3>" + (ids.length ? '<div class="sjc-grid">' + ids.slice(0, 300).map(function (id) {
        var s = K.sp(id) || { name: id, sci: "" };
        return '<button type="button" class="sjc-sp" data-c="sp" data-id="' + esc(id) + '">' + spPhoto(id) + '<span class="sjc-sp-t"><b>' + esc(s.name) + "</b>" + (s.sci && s.sci !== s.name ? "<i>" + esc(s.sci) + "</i>" : "") + "</span></button>";
      }).join("") + "</div>" + (ids.length > 300 ? '<p class="sj-muted">+' + (ids.length - 300) + " more</p>" : "") : '<p class="sj-none">No species shared yet.</p>') + "</section>";
      if (ph.length) h += '<section class="sj-sec"><h3 class="sj-h3">Wildlife photos <small>' + ph.length + '</small></h3><div class="sjc-photos">' + ph.slice(0, 40).map(function (x) {
        return '<figure class="sjc-photo"><img src="' + esc(x.photo) + '" alt="' + esc(x.name) + ' - photo shared by ' + esc(p.name) + '" loading="lazy"><figcaption>' + esc(x.name) + " · " + esc(monthLabel(x.month)) + "</figcaption></figure>";
      }).join("") + "</div></section>";
      h += '<section class="sj-sec"><h3 class="sj-h3">Public sightings <small>' + S.length + "</small></h3>" + (S.length ? '<div class="sj-gallery">' + S.slice(0, 120).map(function (x) { return sightCard(x, A, true); }).join("") + "</div>" : '<p class="sj-none">No public sightings.</p>') + "</section></div>";
      host.innerHTML = h;
    }, function () { host.innerHTML = '<div class="sj-wrap sjc">' + soonHTML("Members' profiles") + "</div>"; });
  }
  function renderDiscovered() {
    loading("Loading species discovered…");
    loadAll().then(function (A) {
      var fams = uniq(Object.keys(A.per).map(function (id) { return (K.sp(id) || {}).fam; }).filter(Boolean)).sort();
      var h = '<div class="sj-wrap sjc sjc-disc">' + headHTML("Species discovered", "Every snake SnakeList members have shared, and how many different members found it. Shared sightings aren't verified unless they say so, and never change the official range maps.") +
        '<div class="sjc-filters"><label class="sj-search">' + IC.search + '<input type="search" id="sjc-dq" placeholder="Search species" aria-label="Search species" value="' + esc(view.dq) + '"></label>' +
        '<select id="sjc-dfam" aria-label="Family"><option value="">All families</option>' + fams.map(function (f) { return '<option value="' + esc(f) + '"' + (f === view.dfam ? " selected" : "") + ">" + esc(f) + "</option>"; }).join("") + "</select>" +
        '<select id="sjc-dsort" aria-label="Sort"><option value="members"' + (view.dsort === "members" ? " selected" : "") + '>Most members</option><option value="name"' + (view.dsort === "name" ? " selected" : "") + ">A-Z</option></select></div>" +
        '<div id="sjc-dlist"></div></div>';
      host.innerHTML = h; paintDisc();
    }, function () { host.innerHTML = '<div class="sj-wrap sjc">' + headHTML("Species discovered", "Every snake SnakeList members have shared.") + soonHTML("Species members have found") + "</div>"; });
  }
  function paintDisc() {
    var el = D.getElementById("sjc-dlist"); if (!el || !DATA) return;
    var A = DATA, q = view.dq.trim().toLowerCase(), nS = {};
    A.sights.forEach(function (x) { nS[x.species] = (nS[x.species] || 0) + 1; });
    var L = Object.keys(A.per).filter(function (id) {
      var s = K.sp(id) || { name: id, sci: "", fam: "" };
      if (view.dfam && s.fam !== view.dfam) return false;
      return !q || (s.name + " " + s.sci + " " + id).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return view.dsort === "name" ? String((K.sp(a) || {}).name || a).localeCompare(String((K.sp(b) || {}).name || b)) : A.per[b] - A.per[a] || String(a).localeCompare(b); });
    el.innerHTML = L.length ? '<p class="sjc-n">' + L.length + " species shared by members</p>" + '<div class="sjc-disc-grid">' + L.slice(0, 240).map(function (id) {
      var s = K.sp(id) || { name: id, sci: "" }, n = A.per[id], k = nS[id] || 0;
      return '<article class="sjc-dcard" data-species="' + esc(id) + '"><button type="button" class="sjc-dcard-open" data-c="sp" data-id="' + esc(id) + '" aria-label="Open the ' + esc(s.name) + ' species page">' + spPhoto(id) +
        '<span class="sjc-sp-t"><b>' + esc(s.name) + "</b>" + (s.sci && s.sci !== s.name ? "<i>" + esc(s.sci) + "</i>" : "") + "</span></button>" +
        '<div class="sjc-dcard-f"><span class="sjc-users" data-users="' + n + '">' + IC.user + "<b>" + n + "</b> member" + (n === 1 ? "" : "s") + "</span>" +
        (k ? '<button type="button" class="sj-link" data-c="obs" data-id="' + esc(id) + '">' + k + " public sighting" + (k === 1 ? "" : "s") + "</button>" : '<span class="sj-muted sj-small">In collections only</span>') + "</div></article>";
    }).join("") + "</div>" : '<p class="sj-none">' + (Object.keys(A.per).length ? "No shared species match." : "No species shared yet. When members share their collections, the snakes they've found appear here.") + "</p>";
  }

  // ------------------------------------------------------------------ the sharing settings
  function openSettings() {
    var s = settings(), mine = {};
    // the species you could share: the ones in your journal and the ones you marked Seen - NONE is public unless ticked
    K.all().forEach(function (r) { if (r.species && ID_RE.test(r.species)) mine[r.species] = 1; });
    try { [].forEach.call(D.querySelectorAll("#grid .card.done[data-id]"), function (c) { mine[c.getAttribute("data-id")] = 1; }); } catch (e) {}
    var pubSp = {}; K.all().forEach(function (r) { if (r.privacy !== "private" && r.species) pubSp[r.species] = 1; });
    var cand = Object.keys(mine).filter(function (id) { return K.sp(id); }).sort(function (a, b) { return K.sp(a).name.localeCompare(K.sp(b).name); });
    var hid = {}, pick = {}; s.hidden.forEach(function (x) { hid[x] = 1; }); s.pick.forEach(function (x) { pick[x] = 1; });
    var isOn = function (id) { return !hid[id] && (pick[id] || pubSp[id]); };
    var sw = function (id, on, t, sub) { return '<div class="sjc-sw-row"><div><b id="' + id + '-l">' + t + '</b><span>' + sub + '</span></div><button type="button" role="switch" class="sjc-sw" id="' + id + '" aria-checked="' + on + '" aria-labelledby="' + id + '-l"><span></span></button></div>'; };
    var h = '<div class="sjc-set">' +
      sw("sjc-share", s.share, "Share my collection", "Off by default. When on, your nickname, the species you choose and your Public sightings can be seen by everyone.") +
      sw("sjc-young", s.young, "Extra-safe sharing", "Recommended for under 13s, and on by default: others see only the country - never a region. Dates are always a month at most.") +
      sw("sjc-photos", s.photos, "Share my wildlife photos", "Off by default. Adds your first photo of each Public sighting (made smaller, with its hidden GPS data removed). Only photos of snakes - never of people.") +
      '<div class="sj-field"><label for="sjc-nick">Nickname</label><input type="text" id="sjc-nick" maxlength="24" autocomplete="off" value="' + esc(lsGet("sl-sx-name") || "") + '" placeholder="A SnakeList member"><p class="sj-muted sj-small">Letters, numbers, spaces, _ . - (2-24). Never your real name or e-mail.</p><p class="sj-err" id="sjc-nick-err" hidden></p></div>' +
      '<div class="sj-field"><span class="sj-lab" id="sjc-av-l">Avatar</span><div class="sjc-avs" role="radiogroup" aria-labelledby="sjc-av-l">' +
      ["snake", "initial"].map(function (a) { return '<button type="button" role="radio" data-av="' + a + '" aria-checked="' + (s.avatar === a) + '">' + avatar({ name: nickname(), avatar: a, color: s.color }) + "<span>" + (a === "snake" ? "Snake" : "Initial") + "</span></button>"; }).join("") + "</div>" +
      '<div class="sjc-cols" role="radiogroup" aria-label="Avatar colour">' + COLORS.map(function (c, i) { return '<button type="button" role="radio" data-col="' + i + '" aria-checked="' + (s.color === i) + '" aria-label="Colour ' + (i + 1) + '" style="--av:' + c + '"></button>'; }).join("") + "</div></div>" +
      '<div class="sj-field"><span class="sj-lab">Public collection <span class="sj-opt">' + cand.length + " species you have</span></span>" +
      '<p class="sj-muted sj-small">Marking a snake Seen never makes it public. Species with a Public sighting are ticked for you; untick any to hide it (its sightings stay private too).</p>' +
      (cand.length ? '<label class="sj-search sjc-colq">' + IC.search + '<input type="search" id="sjc-colq" placeholder="Find a species" aria-label="Find a species in your collection"></label><ul class="sjc-col" id="sjc-col">' + cand.map(function (id) {
        var x = K.sp(id); return '<li data-q="' + esc((x.name + " " + x.sci).toLowerCase()) + '"><label><input type="checkbox" data-sp="' + esc(id) + '"' + (isOn(id) ? " checked" : "") + "><span><b>" + esc(x.name) + "</b>" + (x.sci !== x.name ? " <i>" + esc(x.sci) + "</i>" : "") + "</span>" + (pubSp[id] ? '<small class="sj-muted">Public sighting</small>' : "") + "</label></li>";
      }).join("") + "</ul>" : '<p class="sj-none">No species yet - add sightings or mark snakes Seen first.</p>') + "</div>" +
      '<p class="sjc-msg" id="sjc-msg" role="status"></p></div>';
    var S = K.sheet("Sharing settings", h, { wide: true, foot: '<span class="sj-grow"></span><button type="button" class="sj-btn" data-close>Cancel</button><button type="button" class="sj-btn sjc-strong" id="sjc-save">Save</button>' });
    var el = S.el, $ = function (q) { return el.querySelector(q); };
    el.addEventListener("click", function (e) {
      var b = e.target.closest(".sjc-sw, [data-av], [data-col]"); if (!b) return;
      if (b.classList.contains("sjc-sw")) b.setAttribute("aria-checked", String(b.getAttribute("aria-checked") !== "true"));
      else if (b.hasAttribute("data-av")) [].forEach.call(el.querySelectorAll("[data-av]"), function (x) { x.setAttribute("aria-checked", String(x === b)); });
      else { [].forEach.call(el.querySelectorAll("[data-col]"), function (x) { x.setAttribute("aria-checked", String(x === b)); }); [].forEach.call(el.querySelectorAll(".sjc-avs .sjc-av"), function (a) { a.style.setProperty("--av", COLORS[+b.getAttribute("data-col")]); }); }
    });
    var cq = $("#sjc-colq"); if (cq) cq.addEventListener("input", function () { var q = cq.value.trim().toLowerCase(); [].forEach.call(el.querySelectorAll("#sjc-col li"), function (li) { li.hidden = !!q && li.getAttribute("data-q").indexOf(q) < 0; }); });
    $("#sjc-save").addEventListener("click", function () {
      var nick = $("#sjc-nick").value.trim(), err = $("#sjc-nick-err");
      if (nick && (!NICK_RE.test(nick) || nick.indexOf("@") >= 0)) { err.textContent = "Use 2-24 letters, numbers, spaces, _ . or - (no e-mail addresses)."; err.hidden = false; return; }
      err.hidden = true;
      if (nick) lsSet("sl-sx-name", nick); else try { localStorage.removeItem("sl-sx-name"); } catch (x) {}
      var n = { share: $("#sjc-share").getAttribute("aria-checked") === "true", young: $("#sjc-young").getAttribute("aria-checked") === "true", photos: $("#sjc-photos").getAttribute("aria-checked") === "true",
        avatar: (el.querySelector('[data-av][aria-checked="true"]') || {}).getAttribute ? el.querySelector('[data-av][aria-checked="true"]').getAttribute("data-av") : "snake",
        color: +((el.querySelector('[data-col][aria-checked="true"]') || { getAttribute: function () { return 0; } }).getAttribute("data-col")) || 0, hidden: s.hidden.slice(), pick: s.pick.slice() };
      [].forEach.call(el.querySelectorAll("[data-sp]"), function (c) {
        var id = c.getAttribute("data-sp"), on = c.checked;
        n.hidden = n.hidden.filter(function (x) { return x !== id; }); n.pick = n.pick.filter(function (x) { return x !== id; });
        if (on && !pubSp[id]) n.pick.push(id);
        if (!on && pubSp[id]) n.hidden.push(id);
      });
      saveSettings(n); n = settings();
      var msg = $("#sjc-msg"), btn = $("#sjc-save"); btn.disabled = true; msg.textContent = n.share ? "Sharing…" : "Saving…";
      busy = true;
      publish(n).then(function (r) {
        busy = false; DATA = null; S.close(true);
        K.toast(n.share ? "Sharing on: " + r.species + " species and " + r.shared + " sighting" + (r.shared === 1 ? "" : "s") + " are public." : "Sharing off: nothing of yours is public.");
        rerender();
      }, function (e) {
        busy = false; btn.disabled = false;
        msg.textContent = e && e.signin ? "Saved on this device. Sign in to your SnakeList account to share." : "Saved on this device. Community sharing opens soon - nothing has been uploaded.";
      });
    });
  }

  // ------------------------------------------------------------------ events
  // (p25b: the members' part lives inside Explore > Feed (sub "feed", drawn by sightings/inat.js into its own box), so a
  // redraw there goes through Sightings; Species Discovered still fills the root)
  function rerender() { var r = K.root(); if (!r || r.hidden) return; if (K.sub() === "discovered") render(r, "discovered"); else if (K.sub() === "feed" && W.SL_SJ && W.SL_SJ.render) W.SL_SJ.render(); }
  D.addEventListener("click", function (e) {
    var b = e.target.closest("[data-c], [data-ct]"); if (!b || !(b.closest("#sj-root") || b.closest(".sj-sheet"))) return;
    if (b.hasAttribute("data-ct")) { view.tab = b.getAttribute("data-ct"); renderCommunity(); return; }
    var c = b.getAttribute("data-c");
    if (c === "settings") openSettings();
    else if (c === "reload") { DATA = null; rerender(); }
    else if (c === "profile") { view.uid = b.getAttribute("data-uid"); if (K.sub() !== "feed") K.show("members"); else rerender(); scrollTop(); }
    else if (c === "back") { view.uid = ""; rerender(); scrollTop(); }
    else if (c === "sp") K.openSpecies(b.getAttribute("data-id"));
    else if (c === "obs") { view.species = b.getAttribute("data-id"); view.tab = "sightings"; view.uid = ""; K.show("members"); scrollTop(); }
    else if (c === "clear-sp") { view.species = ""; paintList(); }
  });
  // the Explore tab itself (p25b; before: the Community Sightings tab) always goes back to the list (out of a profile)
  D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#sj-tab-explore, [data-ix=\"xview\"]")) view.uid = ""; }, true);
  function scrollTop() { try { D.getElementById("sj-nav").scrollIntoView({ block: "nearest" }); } catch (e) {} }
  D.addEventListener("input", function (e) {
    var id = e.target.id;
    if (id === "sjc-q") { view.q = e.target.value; paintList(); } else if (id === "sjc-who") { view.who = e.target.value; paintList(); } else if (id === "sjc-dq") { view.dq = e.target.value; paintDisc(); }
  });
  D.addEventListener("change", function (e) {
    var id = e.target.id, v = e.target.value;
    if (id === "sjc-fam") view.fam = v; else if (id === "sjc-country") view.country = v; else if (id === "sjc-year") view.year = v; else if (id === "sjc-st") view.st = v;
    else if (id === "sjc-dfam") { view.dfam = v; paintDisc(); return; } else if (id === "sjc-dsort") { view.dsort = v; paintDisc(); return; } else return;
    paintList();
  });

  W.SL_SJC = { render: render, settings: settings, publish: publish, sightingDoc: sightingDoc, collectionIds: collectionIds, eligible: eligible, reload: function () { DATA = null; rerender(); }, openSettings: openSettings };
})();
