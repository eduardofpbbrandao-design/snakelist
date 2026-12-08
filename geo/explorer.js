/* SnakeList Places (v6.94) - every country's own divisions, from states and provinces down to counties, municipalities and
   parishes, on the map and as a checklist filter.

   Data: geo/admin/ (tools/build_admin.py) - index.json, <ISO3>/root.json, <ISO3>/<fnv(id)>.json (the children of one place),
   s/<xx>.json (search). Nothing loads until Places is opened; each place's children load when it is opened.
   What a place's species list means (never "every species of the state in every county"):
     4 recorded in this state/province (SnakeList checklist)       3 on the species' expert range map here, and recorded in its state
     2 on the expert range map here (not recorded in the state)    1 possible: recorded in the state, no detailed range map exists
   Observation records are asked live from GBIF for the place's own outline (records, not animals).
   Towns and localities: OpenStreetMap (Nominatim), one search per press of the button (never as you type), with its limits said. */
(function () {
  "use strict";
  if (window.SL_GEOX) return;
  var D = document, W = window;
  var BASE = (W.SL_GEOX_BASE != null ? W.SL_GEOX_BASE : "") + "geo/admin/";
  var GBIF = "https://api.gbif.org/v1/";
  var NOMI = "https://nominatim.openstreetmap.org/search";

  // ---- helpers --------------------------------------------------------------------------------------------
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fold = function (t) { return String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  var nf = function (n) { return Number(n || 0).toLocaleString("en-GB"); };
  function fnv(s) {
    var h = 0x811c9dc5, b = new TextEncoder().encode(s);
    for (var i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  var JS = {};
  function getJSON(path) {
    if (JS[path]) return JS[path];
    JS[path] = fetch(BASE + path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    JS[path].catch(function () { delete JS[path]; });
    return JS[path];
  }
  var dark = function () { return D.documentElement.getAttribute("data-sl-theme") === "dark"; };
  var plural = function (n, one, many) { return nf(n) + " " + (n === 1 ? one : many); };
  var lower1 = function (t) { return /^[A-Z][a-z]/.test(t) && !/^(ISO|GBIF)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; };

  // ---- the data ---------------------------------------------------------------------------------------------
  var IDX = null, ROOTS = {}, KIDS = {}, UNIT = {};
  function index() { return IDX ? Promise.resolve(IDX) : getJSON("index.json").then(function (d) { IDX = d; return d; }); }
  function root(iso3) {
    if (ROOTS[iso3]) return Promise.resolve(ROOTS[iso3]);
    return getJSON(iso3 + "/root.json").then(function (r) {
      r.i = iso3; r.l = 0; r.n = r.name; r.h = r.kids.length; ROOTS[iso3] = r; UNIT[iso3] = r;
      r.kids.forEach(function (k) { k.p = iso3; UNIT[k.i] = k; });
      KIDS[iso3] = r.kids; return r;
    });
  }
  function kidsOf(u) {
    if (KIDS[u.i]) return Promise.resolve(KIDS[u.i]);
    if (!u.h) return Promise.resolve([]);
    return getJSON(u.i.split("/")[0] + "/" + fnv(u.i) + ".json").then(function (d) {
      d.kids.forEach(function (k) { k.p = u.i; UNIT[k.i] = k; }); KIDS[u.i] = d.kids; return d.kids;
    });
  }
  // a place by its id ("PRT/lisboa/cascais"): its country's root, then each parent's children down to it
  function unitById(id) {
    if (UNIT[id]) return Promise.resolve(UNIT[id]);
    var parts = id.split("/");
    return index().then(function () { return root(parts[0]); }).then(function step(u) {
      if (u.i === id) return u;
      var next = parts.slice(0, u.i.split("/").length + 1).join("/");
      if (UNIT[next]) return step(UNIT[next]);
      return kidsOf(u).then(function () { if (!UNIT[next]) throw new Error("not found"); return step(UNIT[next]); });
    });
  }
  function chainOf(u) { var c = []; while (u) { c.unshift(u); u = u.p ? UNIT[u.p] : null; } return c; }
  function levelOf(u) {
    var r = ROOTS[u.i.split("/")[0]]; if (!r || !u.l) return null;
    return r.levels[u.l - 1] || null;
  }
  function typeOf(u) { if (!u.l) return "Country"; var lv = levelOf(u); return u.t || (lv ? lv.t : "Division"); }
  function countryOf(u) { return ROOTS[u.i.split("/")[0]]; }
  function displayName(u) {
    // a district called like its city ("Porto"): titled with its type where the list could mix them up
    return u.n;
  }
  function placeLine(u) {
    var ch = chainOf(u).slice(0, -1).reverse().map(function (x) { return x.l ? x.n : x.n; });
    return ch.join(", ");
  }

  // species: index -> card
  var CARD = {};
  function cardOf(sid) {
    if (CARD[sid] !== undefined) return CARD[sid];
    return (CARD[sid] = D.querySelector('.card[data-id="' + (W.CSS && CSS.escape ? CSS.escape(sid) : sid) + '"]'));
  }
  function spInfo(si) {
    var sid = IDX.species[si], c = cardOf(sid);
    var nm = c ? (c.querySelector(".card-name") || {}).textContent : sid;
    var sci = c ? (c.querySelector(".card-sci") || {}).textContent : "";
    var isSci = c && c.querySelector(".card-name.is-sci");
    var fam = "";
    if (c) [].some.call(c.querySelectorAll(".tag"), function (t) { var x = t.textContent.trim(); if (/idae$/.test(x)) { fam = x; return true; } return false; });
    return { id: sid, name: (nm || sid).trim(), sci: isSci ? "" : (sci || "").trim(), fam: fam, ven: c && c.getAttribute("data-venomous") === "1" };
  }
  function spOf(u) { var o = {}, x = u.x || []; for (var i = 0; i + 1 < x.length; i += 2) o[x[i]] = x[i + 1]; return o; }
  function counts(u) {
    var c = { 4: 0, 3: 0, 2: 0, 1: 0 }, x = u.x || [];
    for (var i = 1; i < x.length; i += 2) c[x[i]]++;
    return c;
  }
  function supported(u) { var c = counts(u); return c[4] + c[3] + c[2]; }

  // ---- geometry -------------------------------------------------------------------------------------------------
  // a place's outline as Path2D in lon/lat units (y up = lat), holes kept (evenodd)
  function pathOf(u) {
    if (u._p !== undefined) return u._p;
    if (!u.g || !u.g.length || !W.Path2D) return (u._p = null);
    var p = new Path2D(), k = u.k || 100;
    u.g.forEach(function (r) {
      var o = r[0] === "h" ? 1 : 0, x = 0, y = 0;
      for (var i = o; i + 1 < r.length; i += 2) {
        x += r[i]; y += r[i + 1];
        if (i === o) p.moveTo(x / k, y / k); else p.lineTo(x / k, y / k);
      }
      p.closePath();
    });
    return (u._p = p);
  }
  var hitCtx = null;
  function inside(u, lon, lat) {
    var b = u.b; if (!b || lon < b[0] || lon > b[1] || lat < b[2] || lat > b[3]) return false;
    var p = pathOf(u); if (!p) return false;
    if (!hitCtx) hitCtx = D.createElement("canvas").getContext("2d");
    return hitCtx.isPointInPath(p, lon, lat, "evenodd");
  }
  // outlines as [[lon,lat]...] rings (outer rings only), for GBIF's polygon search
  function ringsOf(u) {
    var out = [], k = u.k || 100;
    (u.g || []).forEach(function (r) {
      if (r[0] === "h") return;
      var x = 0, y = 0, pts = [];
      for (var i = 0; i + 1 < r.length; i += 2) { x += r[i]; y += r[i + 1]; pts.push([x / k, y / k]); }
      if (pts.length >= 3) out.push(pts);
    });
    return out;
  }
  function dp(pts, tol) { // Douglas-Peucker
    if (pts.length < 4) return pts.slice();
    var keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; var st = [[0, pts.length - 1]];
    while (st.length) {
      var s = st.pop(), a = pts[s[0]], b = pts[s[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, best = -1, bi = -1;
      for (var i = s[0] + 1; i < s[1]; i++) {
        var p = pts[i], d;
        if (!L) d = (p[0] - a[0]) * (p[0] - a[0]) + (p[1] - a[1]) * (p[1] - a[1]);
        else { var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); d = Math.pow(p[0] - a[0] - t * dx, 2) + Math.pow(p[1] - a[1] - t * dy, 2); }
        if (d > best) { best = d; bi = i; }
      }
      if (best > tol * tol) { keep[bi] = 1; st.push([s[0], bi], [bi, s[1]]); }
    }
    return pts.filter(function (_, i) { return keep[i]; });
  }
  function area2(r) { var a = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; }
  // the outline as WKT for GBIF (anticlockwise outer rings, at most ~240 points in all; the biggest pieces only)
  function wktOf(rings) {
    rings = rings.slice().sort(function (a, b) { return Math.abs(area2(b)) - Math.abs(area2(a)); }).slice(0, 12);
    var tot = 0; rings.forEach(function (r) { tot += Math.abs(area2(r)); });
    rings = rings.filter(function (r, i) { return i === 0 || Math.abs(area2(r)) > tot * 0.01; });
    var span = 0; rings.forEach(function (r) { r.forEach(function (p) { span = Math.max(span, Math.abs(p[0] - r[0][0]), Math.abs(p[1] - r[0][1])); }); });
    var tol = span / 400, out;
    for (var n = 0; n < 12; n++) {
      out = rings.map(function (r) { var q = dp(r.concat([r[0]]), tol); if (q.length < 4) q = r.slice(0, 3).concat([r[0]]); if (area2(q) < 0) q.reverse(); return q; });
      var cnt = out.reduce(function (s, r) { return s + r.length; }, 0); if (cnt <= 240) break; tol *= 1.6;
    }
    var fmt = function (r) { return "(" + r.map(function (p) { return (+p[0].toFixed(4)) + " " + (+p[1].toFixed(4)); }).join(",") + ")"; };
    return out.length === 1 ? "POLYGON(" + fmt(out[0]) + ")" : "MULTIPOLYGON(" + out.map(function (r) { return "(" + fmt(r) + ")"; }).join(",") + ")";
  }
  function circleRing(lon, lat, km) {
    var r = [], dlat = km / 111.32, dlon = km / (111.32 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
    for (var i = 0; i < 24; i++) { var a = i / 24 * 2 * Math.PI; r.push([lon + dlon * Math.cos(a), lat + dlat * Math.sin(a)]); }
    return r;
  }

  // ---- state ----------------------------------------------------------------------------------------------------
  var S = {
    on: false, mode: "map", cur: null, kids: [], hover: null, tab: "div", q: "", results: null, loc: null,
    gbif: {}, msg: ""
  };
  var panel = null, body = null, crumbs = null, input = null, tip = null, backdrop = null;

  // ---- map drawing (window.SL_GEOX_DRAW, called by the map after its borders) -------------------------------------------
  function colors() {
    var d = dark();
    return {
      line: d ? "rgba(190,236,170,0.95)" : "#1f5a3a", fill: d ? "rgba(155,224,124,0.10)" : "rgba(44,122,87,0.10)",
      kid: d ? "rgba(200,232,190,0.55)" : "rgba(31,90,58,0.42)", hov: d ? "rgba(155,224,124,0.22)" : "rgba(44,122,87,0.20)",
      lab: d ? "#eaf4e4" : "#173d29", halo: d ? "rgba(10,24,16,0.85)" : "rgba(255,255,255,0.9)", dim: d ? "rgba(4,10,8,0.28)" : "rgba(250,250,244,0.38)"
    };
  }
  W.SL_GEOX_ON = function () { return S.on && S.mode === "map" && !!S.cur; };
  W.SL_GEOX_DRAW = function (ctx, b, w, h) {
    if (!S.on || S.mode !== "map") return;
    var u = S.cur, loc = S.loc;
    if (!u && !loc) return;
    var M = new DOMMatrix([b[2] / 360, 0, 0, -b[3] / 180, b[0] + b[2] / 2, b[1] + b[3] / 2]);
    var C = colors(), px = b[2] / 360; // pixels per degree
    ctx.save();
    var draw = function (unit, fill, stroke, lw, dash) {
      var p0 = pathOf(unit); if (!p0) return;
      var p = new Path2D(); p.addPath(p0, M);
      if (fill) { ctx.fillStyle = fill; ctx.fill(p, "evenodd"); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.setLineDash(dash || []); ctx.stroke(p); ctx.setLineDash([]); }
    };
    if (u && u.l) {
      // everything outside the picked place is softened a little, so it stands out without hiding the map
      var outer = new Path2D(); outer.rect(-10, -10, w + 20, h + 20);
      var p0 = pathOf(u); if (p0) { outer.addPath(p0, M); ctx.fillStyle = C.dim; ctx.fill(outer, "evenodd"); }
    }
    if (u && !loc) {
      var kids = S.kids || [];
      kids.forEach(function (k) { if (k === S.hover) draw(k, C.hov, null, 0); });
      kids.forEach(function (k) { draw(k, null, C.kid, k === S.hover ? 1.6 : 0.8); });
      if (u.l) draw(u, C.fill, C.line, 2.2);
      else draw(u, null, C.line, 1.6);
      // the names of the places inside: only where there is room, and only so many
      if (kids.length && kids.length <= 400) {
        ctx.font = "600 11px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var placed = [], shown = 0;
        var order = kids.slice().sort(function (a, c) { return (c.a || 0) - (a.a || 0); });
        for (var i = 0; i < order.length && shown < 36; i++) {
          var k = order[i], bb = k.b; if (!bb) continue;
          var x0 = b[0] + (bb[0] + 180) * px, x1 = b[0] + (bb[1] + 180) * px, y0 = b[1] + (90 - bb[3]) / 180 * b[3], y1 = b[1] + (90 - bb[2]) / 180 * b[3];
          var tw = ctx.measureText(k.n).width + 8;
          if (x1 - x0 < tw * 0.9 || y1 - y0 < 16) continue;
          var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
          if (cx < 0 || cx > w || cy < 0 || cy > h) continue;
          var lonc = (bb[0] + bb[1]) / 2, latc = (bb[2] + bb[3]) / 2;
          if (!inside(k, lonc, latc)) continue; // (a C-shaped place: its middle is not in it)
          var box = [cx - tw / 2, cy - 8, cx + tw / 2, cy + 8];
          if (placed.some(function (q) { return !(box[2] < q[0] || box[0] > q[2] || box[3] < q[1] || box[1] > q[3]); })) continue;
          placed.push(box); shown++;
          ctx.lineWidth = 3; ctx.strokeStyle = C.halo; ctx.strokeText(k.n, cx, cy);
          ctx.fillStyle = C.lab; ctx.fillText(k.n, cx, cy);
        }
      }
    }
    if (loc) {
      if (loc.unit && pathOf(loc.unit)) draw(loc.unit, null, C.kid, 1);
      if (loc.g) draw(loc, C.fill, C.line, 2.2);
      else {
        var X = b[0] + (loc.lon + 180) * px, Y = b[1] + (90 - loc.lat) / 180 * b[3];
        var rr = Math.max(6, loc.km * px / 111.32);
        ctx.beginPath(); ctx.arc(X, Y, rr, 0, 7); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(X, Y, 5, 0, 7); ctx.fillStyle = C.line; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.halo; ctx.stroke();
      }
    }
    ctx.restore();
  };
  // a tap on the map: one of the places inside opens; outside the picked place, its parent's place there (or nothing)
  W.SL_GEOX_TAP = function (lon, lat) {
    if (!S.on || S.mode !== "map" || !S.cur || S.loc) return false;
    var k = (S.kids || []).filter(function (x) { return inside(x, lon, lat); })[0];
    if (k) { go(k); return true; }
    if (S.cur.l && !inside(S.cur, lon, lat)) {
      // a sibling (the next county over)
      var sib = (KIDS[S.cur.p] || []).filter(function (x) { return inside(x, lon, lat); })[0];
      if (sib) { go(sib); return true; }
    }
    return S.cur.l > 0; // (inside the picked place but on no smaller one: the tap is used up, the map does not pick a country)
  };
  function redraw() { if (W.SL_MAP_REDRAW) W.SL_MAP_REDRAW(); }
  // a country's box: its main land and the pieces near it in size (the United States' box was the whole world with the Aleutians)
  function mainBox(u) {
    var rs = ringsOf(u).map(function (r) { var w = 180, e = -180, s = 90, n = -90; r.forEach(function (p) { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); }); return { a: Math.abs(area2(r)), b: [w, e, s, n] }; });
    if (!rs.length) return u.b;
    rs.sort(function (a, c) { return c.a - a.a; });
    var b = rs[0].b.slice();
    rs.slice(1).forEach(function (r) { if (r.a > rs[0].a * 0.08 && r.b[1] - r.b[0] < 120) b = [Math.min(b[0], r.b[0]), Math.max(b[1], r.b[1]), Math.min(b[2], r.b[2]), Math.max(b[3], r.b[3])]; });
    return b[1] - b[0] > 300 ? u.b : b;
  }
  function fly(bx, pad) {
    if (!bx || !W.SL_MAP_FLYBOX) return;
    var p = pad == null ? 0 : pad, w = bx[0], e = bx[1], s = bx[2], n = bx[3];
    if (e - w > 300) { w = -170; e = 170; }
    W.SL_MAP_FLYBOX(w - p, e + p, s - p, n + p);
  }

  // hover: which place inside is under the pointer, with a small label
  function hoverAt(ev) {
    if (!S.on || S.mode !== "map" || !S.cur || S.loc || !W.SL_MAP_LL) return;
    var cv = ev.currentTarget, r = cv.getBoundingClientRect();
    var ll = W.SL_MAP_LL(ev.clientX - r.left, ev.clientY - r.top);
    var k = (S.kids || []).filter(function (x) { return inside(x, ll[0], ll[1]); })[0] || null;
    if (k !== S.hover) { S.hover = k; redraw(); }
    if (!tip) { tip = D.createElement("div"); tip.className = "gx-tip"; tip.setAttribute("aria-hidden", "true"); D.body.appendChild(tip); }
    if (k) {
      var n = supported(k);
      tip.innerHTML = "<b>" + esc(k.n) + "</b><span>" + esc(typeOf(k)) + (IDX ? " \u00b7 " + (n ? plural(n, "species", "species") + " on record or range maps" : "no snake on record or range maps") : "") + "</span>";
      tip.style.left = Math.min(W.innerWidth - 240, ev.clientX + 14) + "px"; tip.style.top = (ev.clientY + 16) + "px"; tip.hidden = false;
    } else tip.hidden = true;
  }
  function hookCanvas() {
    var st = D.getElementById("globe-stage"); if (!st) return;
    var cv = st.querySelector("canvas"); if (!cv || cv.__gx) return; cv.__gx = 1;
    cv.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") hoverAt(e); });
    cv.addEventListener("pointerleave", function () { if (S.hover) { S.hover = null; redraw(); } if (tip) tip.hidden = true; });
  }

  // ---- the panel ----------------------------------------------------------------------------------------------------
  var ICON = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    filt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>'
  };
  function build() {
    if (panel) return;
    panel = D.createElement("section"); panel.id = "gx-panel"; panel.className = "gx"; panel.setAttribute("aria-label", "Places");
    panel.innerHTML =
      '<div class="gx-grab" aria-hidden="true"></div>' +
      '<header class="gx-head">' +
        '<div class="gx-srch">' + ICON.search + '<input type="search" id="gx-q" autocomplete="off" spellcheck="false" placeholder="Search any place: Florida, Cascais, Kyoto..." aria-label="Search countries, states, provinces, counties, districts, municipalities and parishes"></div>' +
        '<button type="button" class="gx-x" data-a="close" aria-label="Close Places">' + ICON.x + '</button>' +
      '</header>' +
      '<nav class="gx-crumbs" aria-label="Where you are"></nav>' +
      '<div class="gx-body" tabindex="-1"></div>';
    body = panel.querySelector(".gx-body"); crumbs = panel.querySelector(".gx-crumbs"); input = panel.querySelector("#gx-q");
    panel.addEventListener("click", onClick);
    input.addEventListener("input", function () { S.q = input.value; search(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { var f = body.querySelector("[data-go], [data-a=osm]"); if (f) { e.preventDefault(); f.click(); } }
      if (e.key === "Escape") { if (input.value) { input.value = ""; S.q = ""; search(); } else close(); }
    });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape" && e.target !== input) close(); });
    // a phone: the sheet's handle folds it down to its header, and back up
    panel.querySelector(".gx-grab").addEventListener("click", function () { panel.classList.toggle("gx-min"); });
  }
  function mount() {
    build();
    if (S.mode === "map") {
      var st = D.getElementById("globe-stage");
      if (backdrop) backdrop.hidden = true;
      panel.classList.remove("gx-modal");
      if (panel.parentNode !== st) st.appendChild(panel);
    } else {
      if (!backdrop) {
        backdrop = D.createElement("div"); backdrop.className = "gx-backdrop";
        backdrop.addEventListener("click", function (e) { if (e.target === backdrop) close(); });
        D.body.appendChild(backdrop);
      }
      backdrop.hidden = false; panel.classList.add("gx-modal");
      if (panel.parentNode !== backdrop) backdrop.appendChild(panel);
    }
    panel.hidden = false;
  }
  function setBtn() {
    var b = D.getElementById("gx-toggle"); if (b) b.setAttribute("aria-pressed", String(S.on && S.mode === "map"));
  }

  function open(id) {
    S.mode = "map"; S.on = true; mount(); setBtn(); hookCanvas();
    var tm = D.getElementById("tab-map"); if (tm && !tm.classList.contains("active")) tm.click();
    // the map in view (opened from somewhere else on the page): the browser is on it
    setTimeout(function () { var st = D.getElementById("globe-stage"); if (!st) return; var r = st.getBoundingClientRect();
      if (r.top < -r.height * 0.3 || r.bottom > W.innerHeight + r.height * 0.3) st.scrollIntoView({ block: W.innerWidth < 641 ? "start" : "center", behavior: "auto" }); }, 80);
    var waitMap = function (fn) { var t0 = Date.now(); (function w() { if (W.SL_MAP_GEO_DONE && W.SL_MAP_FLYBOX) { hookCanvas(); fn(); } else if (Date.now() - t0 < 60000) setTimeout(w, 200); })(); };
    index().then(function () {
      if (id) unitById(id).then(function (u) { waitMap(function () { go(u); }); }, function () { home(); });
      else if (S.cur) waitMap(function () { go(S.cur, true); });
      else home();
    }, function () { body.innerHTML = '<p class="gx-empty">Places could not load. Check your connection and try again.</p>'; });
  }
  function toggle() { if (S.on && S.mode === "map") close(); else open(); }
  function picker() {
    S.mode = "pick"; S.on = true; mount(); setBtn();
    index().then(function () { if (S.cur) go(S.cur, true); else home(); });
    setTimeout(function () { input.focus(); }, 30);
  }
  function close() {
    S.on = false; S.hover = null; if (tip) tip.hidden = true;
    if (panel) panel.hidden = true; if (backdrop) backdrop.hidden = true;
    setBtn(); redraw();
  }

  // ---- views ------------------------------------------------------------------------------------------------------
  function crumbsHtml() {
    var c = S.cur ? chainOf(S.cur) : [];
    var parts = ['<button type="button" data-a="home" class="gx-cr' + (c.length ? "" : " on") + '">' + ICON.globe + "<span>World</span></button>"];
    c.forEach(function (u, i) {
      parts.push('<span class="gx-sep" aria-hidden="true">\u203a</span><button type="button" class="gx-cr' + (i === c.length - 1 && !S.loc ? " on" : "") + '" data-id="' + esc(u.i) + '"' + (i === c.length - 1 && !S.loc ? ' aria-current="page"' : "") + ">" + esc(u.n) + "</button>");
    });
    if (S.loc) parts.push('<span class="gx-sep" aria-hidden="true">\u203a</span><span class="gx-cr on" aria-current="page">' + esc(S.loc.n) + "</span>");
    crumbs.innerHTML = parts.join("");
    var last = crumbs.lastElementChild; if (last && last.scrollIntoView) crumbs.scrollLeft = crumbs.scrollWidth;
  }
  function home() {
    S.cur = null; S.kids = []; S.loc = null; S.hover = null; redraw();
    crumbsHtml();
    var cs = Object.keys(IDX.countries).map(function (k) { var c = IDX.countries[k]; return { k: k, n: c.name, lv: c.levels }; })
      .sort(function (a, b) { return a.n.localeCompare(b.n); });
    var nUnits = 0; cs.forEach(function (c) { c.lv.forEach(function (l) { nUnits += l.n; }); });
    body.innerHTML =
      '<div class="gx-intro"><h2>Explore by place</h2><p>Every country\'s own divisions &mdash; states, provinces, districts, counties, municipalities, parishes and more. ' +
      'Search above, or start with a country.</p><p class="gx-mute">' + nf(cs.length) + " countries and territories \u00b7 " + nf(nUnits) + " divisions</p></div>" +
      '<h3 class="gx-h">Countries and territories</h3><ul class="gx-list" role="list">' + cs.map(function (c) {
        var l = c.lv[0];
        return '<li><button type="button" class="gx-row" data-go="' + esc(c.k) + '"><span class="gx-rn"><b>' + esc(c.n) + "</b>" +
          (l ? '<small>' + esc(c.lv.map(function (x) { return x.tp; }).join(" \u203a ")) + "</small>" : '<small>No divisions in the data</small>') + "</span>" + ICON.chev + "</button></li>";
      }).join("") + "</ul>" + footHtml(null);
    body.scrollTop = 0;
  }
  // open a place: zoom the map to it, list what is inside
  function go(u, keepTab) {
    S.cur = u; S.loc = null; S.hover = null; S.kids = KIDS[u.i] || [];
    if (!keepTab) S.tab = u.h ? "div" : "sp";
    if (S.q) { S.q = ""; input.value = ""; }
    crumbsHtml(); render();
    if (S.mode === "map") { fly(u.l ? u.b : mainBox(u), u.l ? 0 : 0.5); redraw(); }
    kidsOf(u).then(function (k) { if (S.cur !== u) return; S.kids = k; render(); redraw(); },
      function () { if (S.cur === u) { S.kids = []; render(true); } });
  }
  function statusLabel(s) { return { 4: "Recorded here", 3: "Expected here", 2: "Range map only", 1: "Possible" }[s]; }
  function render(failed) {
    var u = S.cur; if (!u) return;
    var cty = countryOf(u), lv = levelOf(u), c = counts(u), sup = c[4] + c[3] + c[2];
    var nextLv = cty && cty.levels[u.l] ? cty.levels[u.l] : null;
    var kids = KIDS[u.i];
    var sub = u.l ? esc(typeOf(u)) + (u.p ? " in " + esc(placeLine(u)) : "") : esc(cty && cty.levels.length ? cty.levels.map(function (x) { return x.tp; }).join(" \u203a ") : "Country");
    var h = '<div class="gx-place"><p class="gx-type">' + sub + "</p><h2>" + esc(displayName(u)) + "</h2>" +
      (u.o ? '<p class="gx-off">Official name: ' + esc(u.o) + "</p>" : "") +
      '<p class="gx-facts">' + (u.c ? '<span class="gx-code">' + esc(u.c) + "</span>" : "") + (u.a ? "<span>" + nf(Math.round(u.a)) + " km\u00b2</span>" : "") + "</p>" +
      '<div class="gx-acts">' +
        (S.mode === "map" ? '<button type="button" class="gx-btn" data-a="zoom">' + ICON.zoom + "<span>Zoom to</span></button>" : "") +
        (u.l ? '<button type="button" class="gx-btn gx-primary" data-a="filter">' + ICON.filt + "<span>" + (S.mode === "pick" ? "Use this area" : "Show these snakes in the checklist") + "</span></button>" : "") +
        (u.p ? '<button type="button" class="gx-btn gx-ghost" data-a="up">' + ICON.back + "<span>Up to " + esc(UNIT[u.p].n) + "</span></button>" : "") +
      "</div></div>";
    // the snakes, in a line
    h += '<div class="gx-sum" role="group" aria-label="Snakes here">' +
      '<div><b>' + nf(c[4] + c[3]) + "</b><span>" + (u.l === 1 ? "recorded here" : u.l ? "expected here" : "recorded") + "</span></div>" +
      (u.l ? '<div><b>' + nf(c[2]) + "</b><span>range map only</span></div>" : "") +
      (u.l > 1 ? '<div><b>' + nf(c[1]) + "</b><span>possible</span></div>" : "") +
      "</div>";
    // this copy (inside Claude) holds only the first level outside Portugal: the finer ones are on the website
    if (IDX.lite && !u.h && nextLv) h += '<p class="gx-note">' + esc(u.n) + "'s " + esc(lower1(nextLv.tp)) + ' are on <a href="https://snakelist.com/#place=' + encodeURIComponent(u.i) + '" target="_blank" rel="noopener">snakelist.com</a> - this copy only has room for the first level.</p>';
    // tabs
    var tabs = [];
    if (u.h) tabs.push(["div", nextLv ? nextLv.tp : "Divisions", u.h]);
    tabs.push(["sp", "Snakes", sup + (u.l > 1 ? c[1] : 0)]);
    if (u.l) tabs.push(["rec", "Records", null]);
    tabs.push(["about", "About the data", null]);
    if (!tabs.some(function (t) { return t[0] === S.tab; })) S.tab = tabs[0][0];
    h += '<div class="gx-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + esc(t[1]) + (t[2] != null ? ' <small>' + nf(t[2]) + "</small>" : "") + "</button>";
    }).join("") + "</div>";
    h += '<div class="gx-pane" role="tabpanel">';
    if (S.tab === "div") h += divHtml(u, kids, nextLv, failed);
    else if (S.tab === "sp") h += spHtml(u);
    else if (S.tab === "rec") h += recHtml(u);
    else h += aboutHtml(u);
    h += "</div>" + footHtml(u);
    var keep = body.scrollTop;
    body.innerHTML = h;
    body.scrollTop = S._sameView === u.i + S.tab ? keep : 0; S._sameView = u.i + S.tab;
    if (S.tab === "rec") loadRecords(u);
  }
  function divHtml(u, kids, nextLv, failed) {
    if (failed) return '<p class="gx-empty">These places could not load. <button type="button" class="gx-link" data-a="retry">Try again</button></p>';
    if (!kids) return '<ul class="gx-list gx-loading" aria-busy="true">' + new Array(7).join('<li><span class="gx-skel"></span></li>') + "</ul>";
    if (!kids.length) return '<p class="gx-empty">No smaller divisions in the data.</p>';
    var many = kids.length > 12;
    var nest = nextLv && nextLv.nest != null && nextLv.nest < 0.95 ? '<p class="gx-note">These ' + esc(lower1(nextLv.tp)) + " come from a different survey than " + esc(u.n) + "'s outline, so a few may overlap its border.</p>" : "";
    return (many ? '<div class="gx-filter">' + ICON.search + '<input type="search" data-a="kf" placeholder="Filter ' + plural(kids.length, esc(lower1(nextLv ? nextLv.t : "place")), esc(lower1(nextLv ? nextLv.tp : "places"))) + '" aria-label="Filter this list"></div>' : "") +
      '<ul class="gx-list" role="list">' + kids.map(function (k) {
        var n = supported(k), pos = counts(k)[1];
        return '<li data-f="' + esc(fold(k.n)) + '"><button type="button" class="gx-row" data-go="' + esc(k.i) + '"><span class="gx-rn"><b>' + esc(k.n) + "</b>" +
          (k.t ? "<small>" + esc(k.t) + "</small>" : "") + "</span>" +
          '<span class="gx-n' + (n ? "" : " zero") + '">' + nf(n) + (pos && !n ? "+" : "") + "</span>" + (k.h ? ICON.chev : '<i class="gx-nochev"></i>') + "</button></li>";
      }).join("") + "</ul>" + '<p class="gx-mute gx-key">The number: snakes recorded in, or on expert range maps over, each place.</p>' + nest;
  }
  function spHtml(u) {
    var m = spOf(u), groups = { 4: [], 3: [], 2: [], 1: [] };
    Object.keys(m).forEach(function (si) { groups[m[si]].push(spInfo(+si)); });
    var EXPL = {
      4: "Listed for this " + esc(lower1(typeOf(u))) + " in SnakeList's checklist.",
      3: "Its expert range map covers part of this place, and it is recorded in " + (u.l > 1 ? esc(chainOf(u)[1].n) : "the country") + ".",
      2: "Its expert range map covers part of this place, but SnakeList's checklist doesn't list it in " + (u.l > 1 ? esc(chainOf(u)[1].n) : "this region") + " - check the records.",
      1: "Recorded in " + (u.l > 1 ? esc(chainOf(u)[1].n) : "the region") + ", but there is no detailed range map for it, so it may or may not live here."
    };
    var any = false, h = "";
    [4, 3, 2, 1].forEach(function (s) {
      var L = groups[s]; if (!L.length) return; any = true;
      L.sort(function (a, b) { return a.name.localeCompare(b.name); });
      h += '<section class="gx-sg"><h3 class="gx-h"><span class="gx-dot s' + s + '"></span>' + statusLabel(s) + " <small>" + nf(L.length) + "</small></h3><p class=\"gx-mute\">" + EXPL[s] + "</p>" +
        '<ul class="gx-sp" role="list">' + L.map(spRow).join("") + "</ul></section>";
    });
    if (!any) h = '<p class="gx-empty">' + (u.l ? "No snake is recorded here or mapped over this place in SnakeList's data." : "No snakes in SnakeList's data for this country.") +
      (u.l ? " That doesn't prove none live here - see the Records tab." : "") + "</p>";
    return '<p class="gx-note">' + (u.l > 1 ? "Narrowed with each species' expert range map, not just copied from the whole " + esc(lower1(typeOf(chainOf(u)[1]))) + "." : u.l === 1 ? "From SnakeList's checklist, plus expert range maps." : "From SnakeList's checklist.") + "</p>" + h;
  }
  function spRow(sp) {
    var ph = W.SL_CARD_PHOTO_OF ? W.SL_CARD_PHOTO_OF(sp.id) : null;
    var img = ph ? '<span class="gx-ph" style="background-image:url(\'' + esc(ph.src) + '\');background-position:50% ' + (ph.y * 100).toFixed(1) + '%"></span>' : '<span class="gx-ph gx-noph"></span>';
    return '<li><button type="button" class="gx-sprow" data-sp="' + esc(sp.id) + '">' + img + '<span class="gx-rn"><b>' + esc(sp.name) + "</b>" +
      (sp.sci ? "<i>" + esc(sp.sci) + "</i>" : "") + (sp.fam ? "<small>" + esc(sp.fam) + (sp.ven ? " \u00b7 venomous" : "") + "</small>" : "") + "</span>" + ICON.chev + "</button></li>";
  }
  function aboutHtml(u) {
    var cty = countryOf(u), lv = levelOf(u), src = lv || (cty && cty.levels[0]);
    var h = '<dl class="gx-dl">';
    if (u.l) {
      h += "<dt>Boundary</dt><dd>" + esc(lv.src || "geoBoundaries") + (lv.year ? " (" + esc(lv.year) + ")" : "") + "</dd>";
      h += "<dt>Licence</dt><dd>" + esc(lv.lic || "") + "</dd>";
      if (lv.upd) h += "<dt>Source updated</dt><dd>" + esc(String(lv.upd).replace(/ \d\d:\d\d:\d\d/, "")) + "</dd>";
      if (u.c) h += "<dt>ISO 3166-2</dt><dd>" + esc(u.c) + "</dd>";
      if (u.s) h += "<dt>ID in source</dt><dd><code>" + esc(u.s) + "</code></dd>";
    } else if (cty) {
      h += "<dt>Divisions</dt><dd>" + (cty.levels.length ? cty.levels.map(function (x) { return esc(x.tp) + " (" + nf(x.n) + ")"; }).join(" \u203a ") : "None in the data") + "</dd>";
      cty.levels.forEach(function (x) { h += "<dt>" + esc(x.tp) + "</dt><dd>" + esc(x.src || "") + (x.year ? ", " + esc(x.year) : "") + " \u00b7 " + esc(x.lic || "") + "</dd>"; });
    }
    h += "</dl>";
    h += '<h3 class="gx-h">How the snakes are worked out</h3><ul class="gx-how">' +
      "<li><b>Recorded here</b>: the state or province is listed for the species in SnakeList's checklist.</li>" +
      "<li><b>Expected here</b>: the species' expert range map (GARD 1.7, Roll et al. 2017) covers at least 3% of the place, or 20 km\u00b2 of it, and it is recorded in the state, province or country around it.</li>" +
      "<li><b>Range map only</b>: the range map covers it, but the checklist does not list it in the state - range maps are drawn broadly, so treat these with care.</li>" +
      "<li><b>Possible</b>: recorded in the state or province, but no detailed range map exists, so it can't be narrowed further.</li>" +
      "<li><b>Records</b>: real observation and museum records from GBIF inside this place's outline. Not finding a species doesn't mean it is absent.</li></ul>";
    if (u.a && u.a < 150 && u.l > 1) h += '<p class="gx-note">This place is small (' + nf(Math.round(u.a)) + " km\u00b2). Range maps are drawn at a broad scale, so for a place this size the lists mean \"in the area\" rather than \"seen in this exact place\".</p>";
    return h;
  }
  function footHtml(u) {
    var lv = u && u.l ? levelOf(u) : null;
    return '<footer class="gx-foot">Boundaries: ' + (lv ? esc(String(lv.src || "").split(" - ")[0] || "geoBoundaries") + (lv.lic ? ", " + esc(lv.lic.replace(/ \(.*$/, "")) : "") : 'geoBoundaries (gbOpen) and official sources') +
      ' \u00b7 Ranges: GARD 1.7 (CC0) \u00b7 Records: GBIF.org</footer>';
  }

  // ---- records (GBIF, live) -----------------------------------------------------------------------------------------
  var GBIF_MAP = null;
  function gbifMap() { return GBIF_MAP ? Promise.resolve(GBIF_MAP) : getJSON("gbif.json").then(function (d) { GBIF_MAP = d; return d; }); }
  function recHtml(u) {
    var r = S.gbif[u.i] || S.gbif[(S.loc && S.loc.key) || ""];
    if (!r || r.busy) return '<div class="gx-rec" aria-busy="true"><p class="gx-mute">Asking GBIF for snake records inside this outline...</p><div class="gx-skel big"></div><div class="gx-skel"></div><div class="gx-skel"></div></div>';
    if (r.err && IDX && IDX.lite) return '<p class="gx-empty">Records are asked live from GBIF, which this copy of SnakeList cannot reach. Open this place on snakelist.com to see them.</p>';
    if (r.err) return '<p class="gx-empty">GBIF could not be reached just now. <button type="button" class="gx-link" data-a="retry-rec">Try again</button></p>';
    var h = '<div class="gx-rec">';
    h += '<div class="gx-stats">' +
      "<div><b>" + nf(r.total) + "</b><span>records</span></div>" +
      "<div><b>" + nf(r.species.length) + "</b><span>species with records</span></div>" +
      "<div><b>" + nf(r.fams) + "</b><span>families</span></div></div>";
    h += '<p class="gx-mute">Records are observations and museum specimens shared with GBIF.org: one animal can be recorded many times, and a record is not proof a species lives here.' +
      (r.approx ? " " + esc(r.approx) : "") + "</p>";
    if (r.species.length) {
      var max = r.species[0].n;
      h += '<h3 class="gx-h">Most recorded</h3><ul class="gx-bars" role="list">' + r.species.slice(0, 10).map(function (x) {
        var sp = x.si != null ? spInfo(x.si) : null;
        return "<li>" + (sp ? '<button type="button" class="gx-link" data-sp="' + esc(sp.id) + '">' + esc(sp.name) + "</button>" : "<span>" + esc(x.name || "Unknown species") + "</span>") +
          '<span class="gx-bar"><i style="width:' + Math.max(3, x.n / max * 100).toFixed(1) + '%"></i></span><small>' + nf(x.n) + "</small></li>";
      }).join("") + "</ul>";
      if (r.notInList) h += '<p class="gx-mute">' + plural(r.notInList, "species with records isn't", "species with records aren't") + " in SnakeList's checklist under the same name.</p>";
      var sup = counts(S.loc && S.loc.unit ? S.loc.unit : u), recSet = {};
      r.species.forEach(function (x) { if (x.si != null) recSet[x.si] = 1; });
      var m = spOf(S.loc && S.loc.unit ? S.loc.unit : u), newOnes = r.species.filter(function (x) { return x.si != null && !m[x.si]; });
      if (newOnes.length) h += '<p class="gx-note">' + plural(newOnes.length, "species has", "species have") + " records here but no range map or checklist entry for this place: " +
        newOnes.slice(0, 6).map(function (x) { return esc(spInfo(x.si).name); }).join(", ") + (newOnes.length > 6 ? "..." : "") + ". They may be escaped pets, mistakes, or real finds.</p>";
    }
    if (r.years && r.years.length) {
      var ymax = Math.max.apply(null, r.years.map(function (y) { return y.n; })) || 1;
      h += '<h3 class="gx-h">Records by year</h3><div class="gx-years" role="img" aria-label="Records per year, ' + esc(r.years[0].y) + " to " + esc(r.years[r.years.length - 1].y) + '">' +
        r.years.map(function (y) { return '<span style="height:' + Math.max(4, y.n / ymax * 100).toFixed(0) + '%"><i>' + esc(String(y.y).slice(2)) + "</i></span>"; }).join("") + "</div>";
    }
    if (r.basis) h += '<p class="gx-mute">' + r.basis + "</p>";
    h += '<p class="gx-mute">Source: <a href="' + esc(r.link) + '" target="_blank" rel="noopener">GBIF.org occurrence search</a>, asked ' + esc(r.when) + ".</p></div>";
    return h;
  }
  function loadRecords(u) {
    var key = S.loc ? S.loc.key : u.i;
    if (S.gbif[key]) return; // asked already (or failed: only "Try again" asks again - a re-render must not loop)
    var rings = S.loc ? (S.loc.g ? ringsOf(S.loc) : [circleRing(S.loc.lon, S.loc.lat, S.loc.km)]) : ringsOf(u);
    if (!rings.length) { S.gbif[key] = { err: 1 }; return; }
    S.gbif[key] = { busy: 1 };
    gbifMap().then(function (G) {
      var wkt = wktOf(rings);
      var q = "geometry=" + encodeURIComponent(wkt) + G.fam.map(function (f) { return "&taxonKey=" + f; }).join("") + "&hasGeospatialIssue=false&occurrenceStatus=PRESENT";
      var y = new Date().getFullYear();
      return Promise.all([
        fetch(GBIF + "occurrence/search?" + q + "&limit=0&facet=speciesKey&facet=familyKey&facet=basisOfRecord&facetLimit=400").then(function (r) { if (!r.ok) throw 0; return r.json(); }),
        fetch(GBIF + "occurrence/search?" + q + "&limit=0&facet=year&year=" + (y - 11) + "," + y + "&facetLimit=12").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      ]).then(function (res) {
        var a = res[0], fc = {};
        (a.facets || []).forEach(function (f) { fc[f.field] = f.counts || []; });
        var spp = (fc.SPECIES_KEY || []).map(function (c) { var si = G.sp[c.name]; return { key: c.name, n: c.count, si: si == null ? null : si }; });
        var notIn = spp.filter(function (x) { return x.si == null; });
        var basis = (fc.BASIS_OF_RECORD || []).map(function (b) { return nf(b.count) + " " + ({ HUMAN_OBSERVATION: "observations by people", PRESERVED_SPECIMEN: "museum specimens", MACHINE_OBSERVATION: "camera or sensor records", MATERIAL_SAMPLE: "samples", OCCURRENCE: "other records", LIVING_SPECIMEN: "living specimens", MATERIAL_CITATION: "records from publications", OBSERVATION: "observations", FOSSIL_SPECIMEN: "fossils" }[b.name] || b.name.toLowerCase()); });
        var yrs = res[1] && res[1].facets && res[1].facets[0] ? res[1].facets[0].counts.map(function (c) { return { y: +c.name, n: c.count }; }).sort(function (p, q) { return p.y - q.y; }) : [];
        S.gbif[key] = {
          total: a.count || 0, species: spp.filter(function (x) { return x.si != null; }), notInList: notIn.length, fams: (fc.FAMILY_KEY || []).length,
          years: yrs, basis: basis.length ? "Of these: " + basis.join(", ") + "." : "",
          link: "https://www.gbif.org/occurrence/search?" + q.replace(/&hasGeospatialIssue=false/, "&has_geospatial_issue=false"),
          when: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
          approx: S.loc && !S.loc.g ? "This place has no boundary in OpenStreetMap, so these are the records within " + S.loc.km + " km of its point." : (rings.length && ringsOf(S.loc || u).length > 12 ? "Small islands left out of the search." : "")
        };
      });
    }).catch(function () { S.gbif[key] = { err: 1 }; }).then(function () {
      if (S.on && S.tab === "rec" && ((S.loc && S.loc.key === key) || (!S.loc && S.cur && S.cur.i === key))) S.loc ? renderLoc() : render();
    });
  }

  // ---- search ----------------------------------------------------------------------------------------------------
  var searchT = 0;
  function search() {
    clearTimeout(searchT);
    var q = fold(S.q);
    if (!q) { if (S.loc) renderLoc(); else if (S.cur) render(); else home(); return; }
    searchT = setTimeout(function () { runSearch(q); }, 120);
  }
  function runSearch(q) {
    var qq = q.replace(/ /g, ""), key = qq.slice(0, 2); if (key.length < 2) key = (key + "_").slice(0, 2);
    // a common start ("sa", "san"...) is kept in files by three letters: one more letter is needed to look there
    var more = (IDX.split || []).indexOf(key) >= 0;
    if (more) key = qq.length >= 3 ? qq.slice(0, 3) : null;
    var cs = Object.keys(IDX.countries).filter(function (k) { var f = fold(IDX.countries[k].name); return f.indexOf(q) === 0 || f.indexOf(" " + q) >= 0; })
      .map(function (k) { return [IDX.countries[k].name, k, k, 0, ""]; });
    var done = function (rows) {
      if (fold(S.q) !== q) return;
      var hits = rows.filter(function (r) { var f = fold(r[0]); return f.indexOf(q) === 0 || f.indexOf(" " + q) > 0; });
      hits.sort(function (a, b) { var fa = fold(a[0]), fb = fold(b[0]); return (fb === q) - (fa === q) || (fb.indexOf(q) === 0) - (fa.indexOf(q) === 0) || a[3] - b[3] || fa.length - fb.length; });
      var all = cs.concat(hits).slice(0, 40);
      var h = '<h3 class="gx-h">Places <small>' + (all.length >= 40 ? "40+" : nf(all.length)) + "</small></h3>";
      if (all.length) h += '<ul class="gx-list" role="list">' + all.map(function (r) {
        var c = IDX.countries[r[1]], lv = c && r[3] ? c.levels[r[3] - 1] : null;
        return '<li><button type="button" class="gx-row" data-go="' + esc(r[2]) + '"><span class="gx-rn"><b>' + esc(r[0]) + "</b><small>" +
          esc(r[3] ? (lv ? lv.t : "Division") + " \u00b7 " + (r[4] ? r[4] + ", " : "") + (c ? c.name : r[1]) : "Country or territory") + "</small></span>" + ICON.chev + "</button></li>";
      }).join("") + "</ul>";
      else if (!key) h += '<p class="gx-empty">Type one more letter to search every division.</p>';
      else h += '<p class="gx-empty">No division by that name. Try a town below.</p>';
      h += '<div class="gx-osm"><p>Looking for a town, city or village?</p><button type="button" class="gx-btn" data-a="osm">' + ICON.pin + "<span>Find \u201c" + esc(S.q.trim()) + "\u201d on OpenStreetMap</span></button>" +
        '<p class="gx-mute">Towns are looked up only when you press this.</p></div>';
      body.innerHTML = h; body.scrollTop = 0;
    };
    if (!key) { done([]); return; }
    getJSON("s/" + encodeURIComponent(key) + ".json").then(done, function () { done([]); });
  }

  // ---- towns and localities (OpenStreetMap Nominatim, on request) ------------------------------------------------------------
  function osm() {
    var q = S.q.trim(); if (!q) return;
    body.innerHTML = '<p class="gx-mute" aria-busy="true">Looking up \u201c' + esc(q) + "\u201d on OpenStreetMap...</p>";
    var url = NOMI + "?format=jsonv2&limit=6&polygon_geojson=1&polygon_threshold=0.0005&addressdetails=1&accept-language=en&q=" + encodeURIComponent(q);
    fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (rows) {
      if (fold(S.q) !== fold(q)) return;
      rows = rows.filter(function (r) { return r.lat && r.lon; });
      if (!rows.length) { body.innerHTML = '<p class="gx-empty">OpenStreetMap has no place called \u201c' + esc(q) + "\u201d.</p>"; return; }
      S.osmRows = rows;
      body.innerHTML = '<h3 class="gx-h">Towns and localities <small>' + rows.length + "</small></h3>" +
        '<p class="gx-mute">From OpenStreetMap. A name can belong to several places - check the country and region.</p><ul class="gx-list" role="list">' +
        rows.map(function (r, i) {
          var gt = r.geojson && /Polygon/.test(r.geojson.type);
          return '<li><button type="button" class="gx-row" data-osm="' + i + '"><span class="gx-rn"><b>' + esc(r.name || r.display_name.split(",")[0]) + "</b><small>" +
            esc(r.display_name.split(",").slice(1, 4).join(",").trim()) + " \u00b7 " + (gt ? "has a boundary" : "a point only") + "</small></span>" + ICON.chev + "</button></li>";
        }).join("") + '</ul><p class="gx-mute">\u00a9 OpenStreetMap contributors (ODbL).</p>';
    }).catch(function () { body.innerHTML = '<p class="gx-empty">OpenStreetMap could not be reached just now.</p>'; });
  }
  function openLoc(r) {
    var gt = r.geojson && /Polygon/.test(r.geojson.type);
    var loc = { n: r.name || r.display_name.split(",")[0], full: r.display_name, lon: +r.lon, lat: +r.lat, key: "osm:" + r.osm_type + r.osm_id, km: 5, cls: r.addresstype || r.type || "place" };
    if (gt) {
      var polys = r.geojson.type === "Polygon" ? [r.geojson.coordinates] : r.geojson.coordinates, k = 10000;
      loc.g = []; var w = 180, e = -180, s = 90, n = -90;
      polys.forEach(function (poly) { poly.forEach(function (ring, j) {
        var flat = j ? ["h"] : [], px = 0, py = 0;
        ring.forEach(function (p, i) { var x = Math.round(p[0] * k), y = Math.round(p[1] * k); flat.push(i ? x - px : x, i ? y - py : y); px = x; py = y; w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        loc.g.push(flat);
      }); });
      loc.k = k; loc.b = [w, e, s, n]; // (a hole ring starts with "h", then its own first point)
    } else {
      var bb = (r.boundingbox || []).map(Number); // [s, n, w, e]
      loc.b = bb.length === 4 && bb[3] - bb[2] < 2 ? [bb[2], bb[3], bb[0], bb[1]] : [loc.lon - 0.08, loc.lon + 0.08, loc.lat - 0.06, loc.lat + 0.06];
    }
    S.loc = loc; S.cur = null; S.kids = []; S.tab = "sp"; S.q = ""; input.value = "";
    // the smallest division it lies in: its country, then down
    var cc = r.address && r.address.country_code ? r.address.country_code.toLowerCase() : "";
    var iso3 = Object.keys(IDX.countries).filter(function (k) { return IDX.countries[k].cc === cc; })[0];
    renderLoc();
    if (S.mode === "map") { fly(loc.b, 0.01); redraw(); }
    if (!iso3) return;
    root(iso3).then(function down(u) {
      return kidsOf(u).then(function (ks) {
        var k = ks.filter(function (x) { return inside(x, loc.lon, loc.lat); })[0];
        return k ? down(k) : u;
      }, function () { return u; });
    }).then(function (u) { if (S.loc !== loc) return; loc.unit = u; S.cur = u; S.kids = []; crumbsHtml(); renderLoc(); redraw(); });
  }
  function renderLoc() {
    var loc = S.loc, u = loc.unit;
    crumbsHtml();
    var h = '<div class="gx-place"><p class="gx-type">' + esc(lower1(loc.cls).replace(/^./, function (c) { return c.toUpperCase(); })) + " \u00b7 OpenStreetMap</p><h2>" + esc(loc.n) + "</h2>" +
      '<p class="gx-off">' + esc(loc.full) + "</p>" +
      '<div class="gx-acts">' + (S.mode === "map" ? '<button type="button" class="gx-btn" data-a="zoom">' + ICON.zoom + "<span>Zoom to</span></button>" : "") +
      (u && u.l ? '<button type="button" class="gx-btn gx-primary" data-a="filter">' + ICON.filt + "<span>" + (S.mode === "pick" ? "Use " + esc(u.n) : "Show " + esc(u.n) + "'s snakes in the checklist") + "</span></button>" : "") + "</div></div>";
    h += '<p class="gx-note">' + (loc.g ? "OpenStreetMap has a boundary for " + esc(loc.n) + ", used for its records. " : "OpenStreetMap has only a point for " + esc(loc.n) + " (no boundary), so its records are those within " + loc.km + " km - less exact than a real outline. ") +
      "Range maps are too broad for a single town" + (u && u.l ? ", so the snakes listed are " + esc(u.n) + "'s (the " + esc(lower1(typeOf(u))) + " it is in)." : ".") + "</p>";
    var tabs = [["sp", "Snakes"], ["rec", "Records"]];
    h += '<div class="gx-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>";
    h += '<div class="gx-pane" role="tabpanel">' + (S.tab === "rec" ? recHtml(u || { i: loc.key }) : u ? spHtml(u) : '<p class="gx-mute" aria-busy="true">Finding the division it lies in...</p>') + "</div>";
    h += '<footer class="gx-foot">Town: \u00a9 OpenStreetMap contributors (ODbL) \u00b7 Ranges: GARD 1.7 \u00b7 Records: GBIF.org</footer>';
    body.innerHTML = h;
    if (S.tab === "rec") loadRecords(u || { i: loc.key });
  }

  // ---- the checklist filter --------------------------------------------------------------------------------------------
  function setFilter(u) {
    var m = spOf(u), ids = new Set();
    Object.keys(m).forEach(function (si) { if (m[si] >= 2) ids.add(IDX.species[+si]); });
    W.SL_GEOX_FILT = { key: u.i, label: u.n, type: typeOf(u), ids: ids, unit: u.i };
    paintChip();
    if (W.SL_REFRESH) W.SL_REFRESH();
    try { localStorage.setItem("sl-gx-filter", u.i); } catch (e) {}
  }
  function clearFilter() {
    if (!W.SL_GEOX_FILT) return;
    W.SL_GEOX_FILT = null; paintChip(); if (W.SL_REFRESH) W.SL_REFRESH();
    try { localStorage.removeItem("sl-gx-filter"); } catch (e) {}
  }
  function paintChip() {
    var row = D.getElementById("gx-chips"); if (!row) return;
    var f = W.SL_GEOX_FILT;
    var tw = f ? f.type.toLowerCase().split(/[ ,(]/)[0] : "";
    row.innerHTML = f ? '<span class="chip on gx-chip">' + esc(f.label) + (f.label.toLowerCase().indexOf(tw) >= 0 ? "" : ' <small>' + esc(f.type) + '</small>') + ' <button type="button" class="gx-chipx" aria-label="Remove ' + esc(f.label) + '">' + ICON.x + "</button></span>" : "";
    var b = D.getElementById("gx-pickbtn"); if (b) b.textContent = f ? "Choose another area..." : "Choose a smaller area...";
    var note = D.getElementById("gx-note");
    if (note) note.textContent = f ? "Snakes recorded in " + f.label + " or on expert range maps over it (" + f.ids.size + "). Possible ones without a detailed map are left out." :
      "Any of a country's own divisions, down to parishes and municipalities - using expert range maps, not just the whole state.";
  }
  D.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(".gx-chipx")) { e.preventDefault(); clearFilter(); }
    if (e.target.closest && e.target.closest("#fbar-reset")) clearFilter();
  });
  function goChecklist() {
    var t = D.getElementById("tab-guide"); if (t && !t.classList.contains("active")) t.click();
    setTimeout(function () {
      var g = D.getElementById("grid") || D.getElementById("tab-guide"); if (g && g.scrollIntoView) g.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 150);
  }
  // a filter kept from last time (the place's species are read again from the data)
  (function restore() {
    var id = null; try { id = localStorage.getItem("sl-gx-filter"); } catch (e) {}
    if (!id) return;
    unitById(id).then(function (u) { if (!W.SL_GEOX_FILT) setFilter(u); }, function () { try { localStorage.removeItem("sl-gx-filter"); } catch (e) {} });
  })();

  // ---- clicks ---------------------------------------------------------------------------------------------------------
  function onClick(e) {
    var t = e.target.closest("button, a"); if (!t || !panel.contains(t)) return;
    if (t.hasAttribute("data-go")) { var id = t.getAttribute("data-go"); unitById(id).then(function (u) { go(u); }); return; }
    if (t.hasAttribute("data-id")) { var u0 = UNIT[t.getAttribute("data-id")]; if (u0) go(u0); return; }
    if (t.hasAttribute("data-tab")) { S.tab = t.getAttribute("data-tab"); S.loc ? renderLoc() : render(); var tb = body.querySelector('[data-tab="' + S.tab + '"]'); if (tb) tb.focus(); return; }
    if (t.hasAttribute("data-sp")) { openSpecies(t.getAttribute("data-sp")); return; }
    if (t.hasAttribute("data-osm")) { openLoc(S.osmRows[+t.getAttribute("data-osm")]); return; }
    var a = t.getAttribute("data-a");
    if (a === "close") close();
    else if (a === "home") home();
    else if (a === "zoom") { var bx = S.loc ? S.loc.b : S.cur && (S.cur.l ? S.cur.b : mainBox(S.cur)); fly(bx, S.loc ? 0.01 : 0); }
    else if (a === "up" && S.cur && S.cur.p) go(UNIT[S.cur.p]);
    else if (a === "retry") { delete JS[S.cur.i.split("/")[0] + "/" + fnv(S.cur.i) + ".json"]; go(S.cur, true); }
    else if (a === "retry-rec") { delete S.gbif[S.loc ? S.loc.key : S.cur.i]; S.loc ? renderLoc() : render(); }
    else if (a === "osm") osm();
    else if (a === "filter") {
      var u = S.loc ? S.loc.unit : S.cur; if (!u) return;
      setFilter(u);
      if (S.mode === "pick") close(); else { close(); goChecklist(); }
    }
  }
  D.addEventListener("input", function (e) {
    if (!e.target.matches || !e.target.matches('#gx-panel input[data-a="kf"]')) return;
    var q = fold(e.target.value);
    [].forEach.call(body.querySelectorAll(".gx-list > li[data-f]"), function (li) { li.hidden = !!q && li.getAttribute("data-f").indexOf(q) < 0; });
  });
  function openSpecies(sid) {
    var c = cardOf(sid); if (!c) return;
    var bt = c.querySelector(".card-bottom .map-btn") || [].filter.call(c.querySelectorAll("button"), function (x) { return /see more info/i.test(x.textContent); })[0];
    if (bt) bt.click();
  }

  W.SL_GEOX = {
    open: open, toggle: toggle, picker: picker, close: close,
    // (for the tests)
    state: function () { return { on: S.on, mode: S.mode, cur: S.cur ? S.cur.i : null, kids: (S.kids || []).length, tab: S.tab, loc: S.loc ? S.loc.n : null }; },
    unit: unitById, setFilter: function (id) { return unitById(id).then(setFilter); }, clearFilter: clearFilter, wkt: function (id) { return unitById(id).then(function (u) { return wktOf(ringsOf(u)); }); }
  };
})();
