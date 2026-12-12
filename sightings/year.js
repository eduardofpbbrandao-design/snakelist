/* My Wildlife Year (v7.04) - My Sightings > Journal > "My Wildlife Year". Loaded by sightings/sj.js the first time it is
 * opened. A year's story in seven short pages: Your year in snakes, Most encountered, Adventures, Photography,
 * Achievements, Month by month, Favourite moments - and an optional picture to save or share.
 *
 * Every number comes from window.SL_SIGHT_STATS({ year }) - the same counting as "Your numbers", limited to the outings
 * of that year - so nothing is counted twice or differently. Rules:
 *   - only years that have at least one dated outing can be chosen; outings without a date are in no year (and it says so);
 *   - snakes counted (reports) are never called individuals: "at least N different snakes" only appears when you have
 *     marked some as "maybe the same snake"; otherwise the count is just the number of snakes you reported;
 *   - places: countries and regions from your own records only - never towns, map spots, coordinates, times or notes;
 *   - photos: only your own photos, from this device;
 *   - favourite moments are your own favourite sightings (the same hearts as Favourites > Sightings);
 *   - the share picture holds only what you tick; by default numbers, most-seen species and countries. Nothing is uploaded.
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_SJ_YEAR) return;
  var SJ = W.SL_SJ, K = SJ && SJ._k;
  if (!K) return;
  var esc = K.esc, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function n(x) { return Number(x || 0).toLocaleString(); }
  function pl(x, one, many) { return n(x) + " " + (x === 1 ? one : many); }

  // ---- everything about one year, from the shared numbers + the year's outings
  function yearData(y) {
    var S = W.SL_SIGHT_STATS({ year: y });
    var V = SJ.sessions().filter(function (v) { return String(v.date.iso || "").slice(0, 4) === y; })
      .sort(function (a, b) { return (a.date.iso || "").localeCompare(b.date.iso || "") || a.createdAt - b.createdAt; });
    var fams = {}, mon = [], spMon = [], i;
    for (i = 0; i < 12; i++) { mon.push(0); spMon.push({}); }
    V.forEach(function (v) {
      v.species.forEach(function (k) { var s = K.sp(k); if (s && s.fam) fams[s.fam] = 1; });
      if (v.date.prec === "day" || v.date.prec === "month") { var m = +v.date.iso.slice(5, 7) - 1; mon[m]++; v.species.forEach(function (k) { spMon[m][k] = 1; }); }
    });
    var photos = [];
    V.forEach(function (v) { v.recs.forEach(function (r) { if (r.photos) K.photosOf(r.id).forEach(function (src, j) { photos.push({ src: src, rec: r, v: v, j: j }); }); }); });
    var ach = [];
    try {
      var A = W.SL_ACH, dates = A && A.dates ? A.dates() : {}, byId = {};
      (A && A.list ? A.list() : []).forEach(function (a) { byId[a.id] = a; });
      Object.keys(dates).forEach(function (id) { if (String(dates[id] || "").slice(0, 4) === y && byId[id]) ach.push({ id: id, name: byId[id].name, cat: byId[id].cat, iso: dates[id] }); });
      ach.sort(function (a, b) { return String(a.iso).localeCompare(String(b.iso)); });
    } catch (e) {}
    var undated = SJ.sessions().filter(function (v) { return !v.date.iso; }).length;
    var favs = V.filter(function (v) { return v.recs.some(function (r) { return K.isFavS("rec:" + r.id); }); });
    var trips = (S.tripList || []).map(function (t) { var st = SJ.tripStats(t.id); return { t: t, st: st }; });
    return { y: y, S: S, V: V, fams: Object.keys(fams).sort(), mon: mon, spMon: spMon.map(function (o) { return Object.keys(o).length; }), photos: photos, ach: ach, undated: undated, favs: favs, trips: trips,
      first: V[0] || null, last: V[V.length - 1] || null };
  }

  function speciesPic(id, own) {
    if (own) return '<img src="' + own + '" alt="Your photo">';
    var st = K.tile(id); return st ? '<span class="sjy-tile" style="' + esc(st) + '" role="img" aria-label="' + esc((K.sp(id) || {}).name || "") + '"></span>' : "";
  }
  function whenLine(v) { return esc(K.dateLabel(v.date)) + (v.loc && v.loc.country ? " · " + esc(v.loc.country) : ""); }

  // ---- the seven pages
  var PAGES = [
    { k: "year", t: "Your year in snakes", draw: function (Y) {
      var S = Y.S, tiles = [[S.sessions, S.sessions === 1 ? "outing" : "outings"], [S.snakes, S.snakes === 1 ? "snake reported" : "snakes reported", S.unknownCounts ? "+" : ""], [S.species, "species"], [Y.fams.length, Y.fams.length === 1 ? "family" : "families"],
        [S.countries, S.countries === 1 ? "country" : "countries"], [S.trips, S.trips === 1 ? "trip" : "trips"], [S.photoCount, S.photoCount === 1 ? "photo" : "photos"], [Y.ach.length, Y.ach.length === 1 ? "achievement" : "achievements"]];
      return '<p class="sjy-big">' + esc(Y.y) + "</p>" +
        '<ul class="sjy-tiles">' + tiles.map(function (t) { return "<li><b>" + n(t[0]) + (t[2] || "") + "</b><span>" + t[1] + "</span></li>"; }).join("") + "</ul>" +
        '<p class="sjy-note">' + (S.newSpecies ? "<b>" + pl(S.newSpecies, "species was", "species were") + "</b> new for you this year. " : "") +
        "Snakes reported means every snake you counted on every outing" + (S.links ? ' &mdash; you marked <b>' + S.links + '</b> as "maybe the same snake", so at least <b>' + n(S.distinctMin) + "</b> were different snakes." : ", so the same snake seen twice counts twice.") +
        (S.unknownCounts ? " + " + pl(S.unknownCounts, "sighting", "sightings") + " without a count." : "") + (S.estimates ? " Some counts are estimates." : "") + "</p>" +
        (Y.first ? '<dl class="sjy-fl"><div><dt>First sighting</dt><dd>' + esc(Y.first.title) + "<small>" + whenLine(Y.first) + "</small></dd></div>" +
          (Y.last !== Y.first ? "<div><dt>Latest sighting</dt><dd>" + esc(Y.last.title) + "<small>" + whenLine(Y.last) + "</small></dd></div>" : "") + "</dl>" : "") +
        (S.sessions < 3 ? '<p class="sjy-quiet">Only ' + pl(S.sessions, "outing", "outings") + " so far in " + esc(Y.y) + ". Your year grows with every sighting you add.</p>" : "");
    } },
    { k: "most", t: "Most encountered species", draw: function (Y) {
      var M = Y.S.mostFrequent;
      if (!M) return '<p class="sjy-empty">No identified species in ' + esc(Y.y) + ' yet. Sightings marked "Needs ID" count once you identify them.</p>';
      var own = null; Y.photos.some(function (p) { if (p.rec.species === M.species) { own = p.src; return true; } return false; });
      var others = Y.S.byYear && Y.V.length ? spRank(Y).slice(1, 4) : [];
      return '<figure class="sjy-hero">' + speciesPic(M.species, own) + "<figcaption>" + (own ? "Your photo" : "SnakeList photo") + "</figcaption></figure>" +
        '<h4 class="sjy-name">' + esc(M.name) + "</h4><p class=\"sjy-sci\"><i>" + esc((K.sp(M.species) || {}).sci || "") + "</i></p>" +
        '<p class="sjy-note">On <b>' + pl(M.sessions, "outing", "outings") + "</b>, with <b>" + pl(M.snakes, "snake", "snakes") + "</b> reported.</p>" +
        (others.length ? '<p class="sjy-sub">Next: ' + others.map(function (o) { return esc(o.name) + " (" + pl(o.n, "outing", "outings") + ")"; }).join(" · ") + "</p>" : "");
    } },
    { k: "adv", t: "Adventures", draw: function (Y) {
      var S = Y.S, h = "";
      if (Y.trips.length) h += '<ul class="sjy-trips">' + Y.trips.map(function (x) {
        var t = x.t, st = x.st, mo = function (iso) { var p = String(iso || "").split("-"); return p[1] ? MON[+p[1] - 1] + " " + p[0] : p[0] || ""; };
        return "<li><b>" + esc(t.name) + "</b><span>" + esc(mo(t.from)) + (t.to && mo(t.to) !== mo(t.from) ? " &ndash; " + esc(mo(t.to)) : "") + (t.state !== "done" ? " · not finished" : "") + "</span>" +
          "<small>" + pl(st.encounters, "encounter", "encounters") + " · " + pl(st.species, "species", "species") + (st.countries.length ? " · " + esc(st.countries.join(", ")) : "") + "</small></li>";
      }).join("") + "</ul>";
      else h += '<p class="sjy-quiet">No Wildlife Trips in ' + esc(Y.y) + ". A trip groups the outings of one holiday or expedition.</p>";
      h += S.countryList.length ? '<h4 class="sjy-h">Where you went</h4><p class="sjy-places">' + S.countryList.map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</p>" : "";
      if (S.regionList.length) h += '<p class="sjy-sub">Regions: ' + esc(S.regionList.join(" · ")) + "</p>";
      return h + '<p class="sjy-small">Countries and regions only, from your own sightings &mdash; never towns, map spots or routes.</p>';
    } },
    { k: "photo", t: "Photography", draw: function (Y) {
      if (!Y.photos.length) return '<p class="sjy-empty">No photos in your ' + esc(Y.y) + ' sightings. A photo makes a sighting "photo-supported" &mdash; add one next time if you can do it safely.</p>';
      var recs = {}; Y.photos.forEach(function (p) { recs[p.rec.id] = 1; });
      return '<p class="sjy-note"><b>' + pl(Y.photos.length, "photo", "photos") + "</b> in " + pl(Object.keys(recs).length, "sighting", "sightings") + ".</p>" +
        '<ul class="sjy-photos">' + Y.photos.slice(0, 12).map(function (p) { return '<li><img src="' + p.src + '" alt="' + esc((p.rec.species ? p.rec.name : "Unknown snake") + ", " + K.dateLabel(p.v.date)) + '" loading="lazy"></li>'; }).join("") + "</ul>" +
        (Y.photos.length > 12 ? '<p class="sjy-small">The first 12 are shown.</p>' : "") + '<p class="sjy-small">Only your own photos, kept on this device.</p>';
    } },
    { k: "ach", t: "Achievements", draw: function (Y) {
      if (!Y.ach.length) return '<p class="sjy-empty">No achievements with a ' + esc(Y.y) + " date. (Badges earned before SnakeList kept dates have no year.)</p>";
      return '<p class="sjy-note"><b>' + pl(Y.ach.length, "achievement", "achievements") + "</b> earned in " + esc(Y.y) + ".</p>" +
        '<ul class="sjy-ach">' + Y.ach.slice(0, 18).map(function (a) { return "<li><b>" + esc(a.name) + "</b><small>" + esc(K.dateLabel({ iso: String(a.iso).slice(0, 10) })) + "</small></li>"; }).join("") + "</ul>" +
        (Y.ach.length > 18 ? '<p class="sjy-small">+ ' + (Y.ach.length - 18) + " more in Achievements.</p>" : "");
    } },
    { k: "months", t: "Month by month", draw: function (Y) {
      var mx = Math.max.apply(null, Y.mon.concat([1])), noMonth = Y.V.filter(function (v) { return v.date.prec === "year"; }).length;
      return '<div class="sjy-months" role="img" aria-label="Outings by month in ' + esc(Y.y) + ": " + Y.mon.map(function (c, i) { return MON[i] + " " + c; }).join(", ") + '">' +
        Y.mon.map(function (c, i) { return '<span><i style="height:' + Math.round(c / mx * 100) + '%"></i><b>' + (c || "") + "</b><small>" + MON[i].charAt(0) + "</small></span>"; }).join("") + "</div>" +
        '<p class="sjy-note">' + (function () { var b = 0; Y.mon.forEach(function (c, i) { if (c > Y.mon[b]) b = i; }); return Y.mon[b] ? "Busiest month: <b>" + MONL[b] + "</b> (" + pl(Y.mon[b], "outing", "outings") + ", " + pl(Y.spMon[b], "species", "species") + ")." : ""; })() + "</p>" +
        (noMonth ? '<p class="sjy-small">' + pl(noMonth, "outing has", "outings have") + " only a year, so " + (noMonth === 1 ? "it is" : "they are") + " not in a month.</p>" : "") +
        '<ol class="sjy-tl">' + Y.V.filter(function (v) { return v.date.prec !== "year"; }).slice(0, 40).map(function (v) { return "<li><time>" + esc(K.dateLabel(v.date)) + "</time><span>" + esc(v.title) + "</span><small>" + esc(K.countLine(v)) + "</small></li>"; }).join("") + "</ol>";
    } },
    { k: "fav", t: "Favourite moments", draw: function (Y) {
      var list = Y.V.slice().reverse().slice(0, 40);
      return '<p class="sjy-note">' + (Y.favs.length ? "Your favourite " + (Y.favs.length === 1 ? "moment" : pl(Y.favs.length, "moment", "moments")) + " of " + esc(Y.y) + ":" : "Pick your favourite moments of " + esc(Y.y) + " with the hearts. They are your favourite sightings, the same as in Favourites.") + "</p>" +
        '<ul class="sjy-fav">' + list.map(function (v) {
          var r = v.recs[0], on = v.recs.some(function (x) { return K.isFavS("rec:" + x.id); }), ph = null;
          v.recs.some(function (x) { if (x.photos) { ph = K.photosOf(x.id)[0]; return !!ph; } return false; });
          return '<li class="' + (on ? "on" : "") + '">' + (ph ? '<img src="' + ph + '" alt="">' : '<span class="sjy-ph0" aria-hidden="true"></span>') +
            "<div><b>" + esc(v.title) + "</b><small>" + whenLine(v) + " · " + esc(K.countLine(v)) + "</small></div>" +
            '<button type="button" class="sjy-heart" data-fav="rec:' + esc(r.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Remove from" : "Add to") + " favourite moments: " + esc(v.title) + '">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="' + (on ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.6 3.1 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"></path></svg></button></li>';
        }).join("") + "</ul>";
    } }
  ];
  function spRank(Y) {
    var c = {}; Y.V.forEach(function (v) { v.species.forEach(function (k) { c[k] = (c[k] || 0) + 1; }); });
    return Object.keys(c).map(function (k) { return { id: k, name: (K.sp(k) || {}).name || k, n: c[k] }; }).sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name); });
  }

  // ---- the sheet
  var api = null, Y = null, page = 0;
  function open(year) {
    var years = K.years();
    if (api) api.close(true);
    api = K.sheet("My Wildlife Year", '<div class="sjy" id="sjy"></div>', { wide: true, cls: "sjy-sheet" });
    if (!years.length) {
      api.body.querySelector("#sjy").innerHTML = '<div class="sjy-empty-all"><h3>Nothing to show yet</h3><p>My Wildlife Year shows a year of your sightings: outings, species, trips, photos and favourite moments. Add a sighting with its date and your year starts here.</p></div>';
      return api;
    }
    load(years.indexOf(year) >= 0 ? year : years[0], years);
    api.body.addEventListener("click", onClick);
    api.body.addEventListener("change", function (e) { if (e.target.id === "sjy-y") load(e.target.value, K.years()); else if (e.target.closest(".sjy-share")) drawShare(); });
    api.el.addEventListener("keydown", function (e) {
      if (e.target.closest("select, input, textarea")) return;
      if (e.key === "ArrowRight") { go(page + 1); e.preventDefault(); } else if (e.key === "ArrowLeft") { go(page - 1); e.preventDefault(); }
    });
    return api;
  }
  function load(y, years) {
    Y = yearData(y); page = 0;
    api.body.querySelector("#sjy").innerHTML =
      '<div class="sjy-bar"><label class="sjy-ysel">Year <select id="sjy-y">' + years.map(function (x) { return "<option" + (x === y ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></label>" +
        '<span class="sjy-count" aria-hidden="true"></span></div>' +
      '<section class="sjy-page" aria-live="polite" aria-atomic="true"></section>' +
      '<div class="sjy-nav"><button type="button" class="sj-btn" data-y="prev">Back</button>' +
        '<span class="sjy-dots" role="group" aria-label="Pages">' + PAGES.map(function (p, i) { return '<button type="button" data-y="page" data-i="' + i + '" aria-label="' + esc(p.t) + '"></button>'; }).join("") + "</span>" +
        '<button type="button" class="sj-btn sj-primary" data-y="next">Next</button></div>' +
      '<div class="sjy-foot"><button type="button" class="sj-link" data-y="share">Make a picture to save or share</button>' +
        (Y.undated ? '<span class="sjy-small">' + pl(Y.undated, "sighting has", "sightings have") + " no date, so " + (Y.undated === 1 ? "it isn't" : "they aren't") + " in any year.</span>" : "") + "</div>" +
      '<div class="sjy-share" hidden></div>';
    go(0);
  }
  function go(i) {
    page = Math.max(0, Math.min(PAGES.length - 1, i));
    var P = PAGES[page], el = api.body.querySelector(".sjy-page");
    el.setAttribute("data-k", P.k);
    el.innerHTML = '<h3 class="sjy-t">' + esc(P.t) + "</h3>" + P.draw(Y);
    api.body.querySelector(".sjy-count").textContent = (page + 1) + " / " + PAGES.length;
    [].forEach.call(api.body.querySelectorAll(".sjy-dots button"), function (b, j) { b.setAttribute("aria-current", j === page ? "step" : "false"); });
    api.body.querySelector('[data-y="prev"]').disabled = page === 0;
    var nx = api.body.querySelector('[data-y="next"]'); nx.disabled = page === PAGES.length - 1;
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    var a = b.getAttribute("data-y");
    if (a === "prev") go(page - 1); else if (a === "next") go(page + 1); else if (a === "page") go(+b.getAttribute("data-i"));
    else if (a === "share") { var s = api.body.querySelector(".sjy-share"); s.hidden = !s.hidden; if (!s.hidden) { shareUI(s); s.scrollIntoView({ block: "nearest" }); } }
    else if (a === "png") savePNG(); else if (a === "send") sendPNG();
    else if (b.hasAttribute("data-fav")) { K.favToggle(b.getAttribute("data-fav")); Y = yearData(Y.y); go(page); var hb = api.body.querySelector('[data-fav="' + b.getAttribute("data-fav") + '"]'); if (hb) hb.focus(); }
  }

  // ---- the share picture: only what is ticked; never coordinates, towns, times or notes
  var OPTS = [["nums", "Numbers (outings, species, snakes)", true], ["most", "Most encountered species", true], ["ctry", "Countries", true], ["reg", "Regions (more precise than countries)", false], ["photo", "One of my photos", false]];
  function shareUI(box) {
    box.innerHTML = '<h4 class="sjy-h">Picture to save or share</h4><p class="sjy-small">Choose what it shows. It never includes towns, map spots, coordinates, times or notes. Nothing is uploaded: you save it, and share it only if you want to.</p>' +
      '<div class="sjy-opts">' + OPTS.map(function (o) { var dis = (o[0] === "photo" && !Y.photos.length) || (o[0] === "reg" && !Y.S.regionList.length) || (o[0] === "most" && !Y.S.mostFrequent); return '<label' + (dis ? ' class="off"' : "") + '><input type="checkbox" value="' + o[0] + '"' + (o[2] && !dis ? " checked" : "") + (dis ? " disabled" : "") + "> " + o[1] + "</label>"; }).join("") + "</div>" +
      '<canvas class="sjy-canvas" width="1080" height="1350" aria-label="Preview of the picture"></canvas>' +
      '<p class="sjy-acts"><button type="button" class="sj-btn sj-primary" data-y="png">Save picture</button>' + (navigator.canShare ? '<button type="button" class="sj-btn" data-y="send">Share…</button>' : "") + "</p>";
    drawShare();
  }
  function picked() { var o = {}; [].forEach.call(api.body.querySelectorAll(".sjy-opts input:checked"), function (i) { o[i.value] = 1; }); return o; }
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    var words = String(text).split(" "), lines = [], line = "";
    words.forEach(function (w) { var t = line ? line + " " + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); var L = lines[maxLines - 1]; while (g.measureText(L + "…").width > maxW && L.length > 1) L = L.slice(0, -1); lines[maxLines - 1] = L + "…"; }
    lines.forEach(function (l) { g.fillText(l, x, y); y += lh; });
    return y;
  }
  function drawShare(done) {
    var cv = api && api.body.querySelector(".sjy-canvas"); if (!cv) return;
    var g = cv.getContext("2d"), o = picked(), S = Y.S, W0 = 1080, H0 = 1350, y = 150;
    var bg = g.createLinearGradient(0, 0, 0, H0); bg.addColorStop(0, "#173d27"); bg.addColorStop(1, "#0f2619");
    g.fillStyle = bg; g.fillRect(0, 0, W0, H0);
    g.fillStyle = "#58b351"; g.font = "700 44px Fraunces, Georgia, serif"; g.fillText("SnakeList", 80, 110);
    g.fillStyle = "#cfe8c6"; g.font = "600 30px Inter, sans-serif"; g.fillText("My Wildlife Year", 80, 165);
    g.fillStyle = "#ffffff"; g.font = "700 190px Fraunces, Georgia, serif"; g.fillText(Y.y, 70, 340); y = 400;
    var finish = function () {
      g.fillStyle = "#9cc79a"; g.font = "500 24px Inter, sans-serif"; g.fillText("Counted from my own sightings · snakelist.com", 80, H0 - 60);
      if (done) done(cv);
    };
    if (o.nums) {
      var T = [[S.sessions, S.sessions === 1 ? "outing" : "outings"], [S.species, "species"], [S.snakes, S.snakes === 1 ? "snake reported" : "snakes reported"]];
      T.forEach(function (t, i) { var x = 80 + i * 320; g.fillStyle = "#ffffff"; g.font = "700 92px Inter, sans-serif"; g.fillText(n(t[0]), x, y + 90); g.fillStyle = "#cfe8c6"; g.font = "500 30px Inter, sans-serif"; g.fillText(t[1], x, y + 136); });
      y += 210;
    }
    if (o.most && S.mostFrequent) {
      g.fillStyle = "#9cc79a"; g.font = "600 26px Inter, sans-serif"; g.fillText("MOST ENCOUNTERED", 80, y); y += 58;
      g.fillStyle = "#ffffff"; g.font = "600 58px Fraunces, Georgia, serif"; y = wrap(g, S.mostFrequent.name, 80, y, 920, 64, 2);
      g.fillStyle = "#cfe8c6"; g.font = "500 28px Inter, sans-serif"; g.fillText("on " + pl(S.mostFrequent.sessions, "outing", "outings"), 80, y + 4); y += 80;
    }
    if (o.ctry && S.countryList.length) {
      g.fillStyle = "#9cc79a"; g.font = "600 26px Inter, sans-serif"; g.fillText(S.countryList.length === 1 ? "COUNTRY" : "COUNTRIES", 80, y); y += 50;
      g.fillStyle = "#ffffff"; g.font = "500 36px Inter, sans-serif"; y = wrap(g, S.countryList.join(" · "), 80, y, 920, 46, 3) + 24;
    }
    if (o.reg && S.regionList.length) {
      g.fillStyle = "#9cc79a"; g.font = "600 26px Inter, sans-serif"; g.fillText("REGIONS", 80, y); y += 46;
      g.fillStyle = "#e6f2e1"; g.font = "500 30px Inter, sans-serif"; y = wrap(g, S.regionList.join(" · "), 80, y, 920, 40, 2) + 24;
    }
    if (o.photo && Y.photos.length) {
      var src = (function () { var M = S.mostFrequent; for (var i = 0; i < Y.photos.length; i++) if (M && Y.photos[i].rec.species === M.species) return Y.photos[i].src; return Y.photos[0].src; })();
      var im = new Image(); im.onload = function () {
        var top = Math.max(y, 700), h = H0 - 120 - top, w = W0 - 160; if (h < 160) { finish(); return; }
        var s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
        g.save(); roundRect(g, 80, top, w, h, 28); g.clip(); g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 80, top, w, h); g.restore();
        finish();
      }; im.onerror = finish; im.src = src;
    } else { wave(g, Math.max(y + 60, 1060), W0); finish(); }
  }
  /* Decorative S-curve (a stylised snake track) fills the empty lower part when no photo is chosen. */
  function wave(g, top, W0) {
    if (top > 1180) return;
    g.save(); g.strokeStyle = "rgba(88,179,81,.35)"; g.lineWidth = 14; g.lineCap = "round"; g.beginPath();
    for (var x = 80; x <= W0 - 80; x += 6) { var t = (x - 80) / (W0 - 160); var yy = top + 50 + Math.sin(t * Math.PI * 3) * 34 * (0.4 + t * 0.6); if (x === 80) g.moveTo(x, yy); else g.lineTo(x, yy); }
    g.stroke(); g.restore();
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function blob(cb) { drawShare(function (cv) { if (cv.toBlob) cv.toBlob(function (b) { cb(b); }, "image/png"); else cb(null); }); }
  function savePNG() {
    blob(function (b) {
      if (!b) { K.toast("Couldn't make the picture on this device."); return; }
      var a = D.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = "snakelist-wildlife-year-" + Y.y + ".png"; D.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); K.toast("Picture saved.");
    });
  }
  function sendPNG() {
    blob(function (b) {
      try {
        var f = new File([b], "snakelist-wildlife-year-" + Y.y + ".png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: "My Wildlife Year " + Y.y }).catch(function () {});
        else savePNG();
      } catch (e) { savePNG(); }
    });
  }

  W.SL_SJ_YEAR = { open: open, data: yearData, pages: PAGES.map(function (p) { return p.k; }), go: function (i) { go(i); }, page: function () { return page; } };
})();
