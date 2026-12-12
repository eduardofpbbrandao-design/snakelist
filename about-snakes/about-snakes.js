/* All About Snakes (about-snakes/index.html): the contents panel, topic search, learning path and the interactive
   modules (timeline, anatomy, movement, fangs, habitats, families, size comparison, myths, quiz). Each module starts
   only when it comes near the screen. Animations respect reduced motion and SnakeList's Calm setting. */
(function () {
  "use strict";
  var D = document, de = D.documentElement;
  var RM = function () { return !!((window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || de.classList.contains("sl-calm")); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function css(n) { return getComputedStyle(de).getPropertyValue(n).trim(); }
  function slug(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var secs = $$(".as-sec[id]");

  /* ---------- contents panel ---------- */
  var tocList = $(".as-toc-list"), side = $(".as-side"), tog = $(".as-side-toggle"), cur = $(".as-side-cur");
  secs.forEach(function (s) {
    var h = $("h2", s); if (!h) return;
    var li = D.createElement("li"), a = D.createElement("a");
    a.href = "#" + s.id; a.textContent = h.textContent; li.appendChild(a); tocList.appendChild(li);
  });
  function closeToc() { if (side) side.classList.remove("open"); if (tog) tog.setAttribute("aria-expanded", "false"); }
  if (tog) tog.addEventListener("click", function () { var o = !side.classList.contains("open"); side.classList.toggle("open", o); tog.setAttribute("aria-expanded", o ? "true" : "false"); if (o) { var i = $("[data-topic-search]"); if (i && innerWidth > 640) i.focus(); } });
  D.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest(".as-toc a, .as-search-res a"); if (a) closeToc(); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") closeToc(); });
  var activeId = null;
  function setActive(id) {
    if (id === activeId) return; activeId = id;
    $$("a", tocList).forEach(function (a) { a.setAttribute("aria-current", a.getAttribute("href") === "#" + id ? "true" : "false"); });
    var s = D.getElementById(id), h = s && $("h2", s); if (cur) cur.textContent = h ? h.textContent : "";
    path.update(id);
  }
  function onScroll() {
    var y = 120, best = null;
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top - y <= 0) best = secs[i]; else break; }
    setActive(best ? best.id : "");
    var tb = $(".as-top-btn"); if (tb) tb.hidden = scrollY < 900;
  }

  /* ---------- topic search ---------- */
  var idx = [];
  secs.forEach(function (s) {
    var h2 = $("h2", s); if (!h2) return;
    var keys = (s.getAttribute("data-keys") || "").toLowerCase();
    idx.push({ label: h2.textContent, sec: "", id: s.id, hay: (h2.textContent + " " + keys).toLowerCase(), lvl: 0 });
    $$("h3", s).forEach(function (h) {
      if (h.closest(".as-fam-d, .as-tl-card, [data-info], [data-fang-info], .as-hab-p, .as-rec")) return;
      if (!h.id) h.id = s.id + "-" + slug(h.textContent);
      var box = h.parentElement, body = box ? box.textContent : "";
      idx.push({ label: h.textContent, sec: h2.textContent, id: h.id, hay: (h.textContent + " " + body.slice(0, 600)).toLowerCase(), lvl: 1 });
    });
  });
  // family cards, timeline events and records are findable by name too
  $$(".as-fam-c").forEach(function (f) { var n = $(".as-fam-n", f), c = $(".as-fam-cn", f); idx.push({ label: n.textContent + " (" + c.textContent + ")", sec: "Snake families", id: f.id, hay: (n.textContent + " " + c.textContent + " " + f.textContent.slice(0, 400)).toLowerCase(), lvl: 1, fam: f }); });
  $$(".as-tl-card").forEach(function (c) { var h = $("h3", c); idx.push({ label: h.textContent, sec: "Evolution", id: c.id, hay: c.textContent.toLowerCase(), lvl: 1, ev: c.id }); });
  $$(".as-rec").forEach(function (r, i) { if (!r.id) r.id = "rec-" + i; idx.push({ label: $(".as-rec-k", r).textContent + ": " + $("h3", r).textContent, sec: "Record breakers", id: r.id, hay: r.textContent.toLowerCase(), lvl: 1 }); });
  var si = $("[data-topic-search]"), sres = $(".as-search-res");
  if (si) si.addEventListener("input", function () {
    var q = si.value.trim().toLowerCase(), toks = q.split(/\s+/).filter(Boolean);
    if (!toks.length) { sres.hidden = true; sres.innerHTML = ""; tocList.hidden = false; return; }
    var hits = idx.map(function (e) {
      if (!toks.every(function (t) { return e.hay.indexOf(t) >= 0; })) return null;
      var sc = (e.label.toLowerCase().indexOf(q) >= 0 ? 0 : 2) + e.lvl; return { e: e, sc: sc };
    }).filter(Boolean).sort(function (a, b) { return a.sc - b.sc; }).slice(0, 8);
    sres.innerHTML = hits.length ? hits.map(function (h) { return '<li><a href="#' + h.e.id + '" data-ev="' + (h.e.ev || "") + '">' + esc(h.e.label) + (h.e.sec ? ' <small>&middot; ' + esc(h.e.sec) + "</small>" : "") + "</a></li>"; }).join("") : "<li><span>No topic found. Try another word.</span></li>";
    sres.hidden = false; tocList.hidden = true;
  });
  if (sres) sres.addEventListener("click", function (e) {
    var a = e.target.closest("a"); if (!a) return;
    var id = a.getAttribute("href").slice(1), el = D.getElementById(id);
    if (el && el.classList.contains("as-fam-c")) { e.preventDefault(); fam.open(el, true); }
    else if (el && el.classList.contains("as-tl-card")) { e.preventDefault(); tl.select(id); D.querySelector(".as-tl").scrollIntoView({ block: "start" }); }
  });

  /* ---------- learning path ---------- */
  var steps = secs.filter(function (s) { return s.hasAttribute("data-step"); }).sort(function (a, b) { return a.getAttribute("data-step") - b.getAttribute("data-step"); });
  var bar = $(".as-pathbar");
  var path = {
    on: store("sl-as-path") === "1",
    update: function (id) {
      if (!bar) return;
      bar.hidden = !this.on; if (!this.on) return;
      var order = secs.map(function (s) { return s.id; }), at = order.indexOf(id), step = null;
      steps.forEach(function (s) { if (order.indexOf(s.id) <= at) step = s; });
      var n = step ? +step.getAttribute("data-step") : 0, next = steps[n] || null;
      $(".as-pathbar-t", bar).textContent = step ? "Step " + n + " of " + steps.length + ": " + $("h2", step).textContent : "Learning path: 10 steps";
      var nx = $(".as-pathbar-next", bar);
      if (next) { nx.hidden = false; nx.href = "#" + next.id; nx.textContent = n ? "Next" : "Start"; } else { nx.hidden = false; nx.href = "#quiz"; nx.textContent = "Finish"; }
      if (!next && n === steps.length) nx.hidden = true;
    }
  };
  $$("[data-path-start]").forEach(function (b) { b.addEventListener("click", function () { path.on = true; store("sl-as-path", "1"); location.hash = "#" + steps[0].id; setTimeout(onScroll, 60); }); });
  if (bar) $(".as-pathbar-x", bar).addEventListener("click", function () { path.on = false; store("sl-as-path", null); bar.hidden = true; });

  /* ---------- reveal on scroll (subtle) ---------- */
  if ("IntersectionObserver" in window && !RM()) {
    var vio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); vio.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px" });
    secs.forEach(function (s) { if (s.getBoundingClientRect().top > innerHeight) { s.classList.add("rv"); vio.observe(s); } });
    // a fast fling can jump over a chapter between two observer checks: show every chapter that is already above the bottom edge
    var rvTick = 0;
    addEventListener("scroll", function () {
      if (rvTick) return;
      rvTick = requestAnimationFrame(function () { rvTick = 0; secs.forEach(function (s) { if (s.classList.contains("rv") && !s.classList.contains("in") && s.getBoundingClientRect().top < innerHeight) { s.classList.add("in"); vio.unobserve(s); } }); });
    }, { passive: true });
  }
  // back to top: to the very top of the page (the hero sits below the site bar), then focus the page title
  var topBtn = $(".as-top-btn");
  if (topBtn) topBtn.addEventListener("click", function (e) {
    e.preventDefault(); scrollTo({ top: 0, behavior: RM() ? "auto" : "smooth" });
    var t = D.getElementById("as-title"); if (t) { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); }
  });

  /* ---------- lazy start of modules ---------- */
  function whenNear(el, fn) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
  }
  function tabs(root, attr, onSel) {
    var bs = $$("[" + attr + "]", root).filter(function (b) { return b.tagName === "BUTTON"; });
    bs.forEach(function (b) {
      b.addEventListener("click", function () { bs.forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); }); onSel(b.getAttribute(attr)); });
      b.addEventListener("keydown", function (e) { var i = bs.indexOf(b), j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -9; if (j === -9) return; j = (j + bs.length) % bs.length; bs[j].focus(); bs[j].click(); e.preventDefault(); });
    });
  }

  /* ---------- evolution timeline ---------- */
  var tl = { select: function () {} };
  (function () {
    var root = $("[data-module=timeline]"); if (!root) return;
    var track = $(".as-tl-track", root), btns = $$(".as-tl-events button", root);
    function pos(ma) { return Math.max(0, Math.min(100, (170 - ma) / 170 * 100)); }
    btns.forEach(function (b) {
      var d = D.createElement("button"); d.type = "button"; d.className = "as-tl-dot"; d.style.left = pos(+b.getAttribute("data-ma")) + "%";
      d.setAttribute("aria-label", b.textContent + ", about " + b.getAttribute("data-ma") + " million years ago"); d.setAttribute("data-id", b.getAttribute("data-id"));
      d.addEventListener("click", function () { tl.select(d.getAttribute("data-id")); }); track.appendChild(d); b._dot = d;
      b.addEventListener("click", function () { tl.select(b.getAttribute("data-id")); });
    });
    tl.select = function (id) {
      btns.forEach(function (b) { var on = b.getAttribute("data-id") === id; b.setAttribute("aria-selected", on ? "true" : "false"); b._dot.setAttribute("aria-current", on ? "true" : "false"); });
      $$(".as-tl-card", root).forEach(function (c) { c.classList.toggle("on", c.id === id); });
    };
    tl.select("ev-najash");
  })();

  /* ---------- anatomy ---------- */
  var PARTS = {
    ext: [
      [35, 128, "Snout", "The front of the head. Burrowing snakes often have a hard, pointed or shovel-shaped snout for pushing through soil; some, like the leaf-nosed snakes, have extraordinary snout extensions."],
      [44, 116, "Nostril", "Snakes breathe and smell through their nostrils as well as with the tongue. Water snakes and sea snakes often have nostrils on top of the snout that can close."],
      [92, 104, "Eye and spectacle", "No eyelids: a clear scale called the spectacle (brille) covers each eye and is shed with the skin. Pupil shape gives clues to when a snake is active."],
      [84, 148, "Mouth", "The lip scales (labials) line the mouth. A small gap at the front, the rostral notch, lets the tongue flick in and out while the mouth stays shut."],
      [6, 154, "Forked tongue", "Used only to collect scent particles for the vomeronasal organ - it cannot sting and does not taste food in the usual way."],
      [128, 96, "Head scales", "Many snakes have large head shields with names used in identification; most vipers and many boas have many small scales instead."],
      [450, 106, "Dorsal scales", "Overlapping scales on the back and sides, in diagonal rows. Their number around the middle of the body is a key identification feature."],
      [500, 160, "Ventral (belly) scales", "In most snakes, one row of wide plates from chin to vent. Their edges grip the ground; their number is used to tell species apart."],
      [826, 160, "Vent and cloaca", "The single opening for waste and reproduction, covered by the anal plate. It marks where the body ends and the tail begins."],
      [868, 148, "Subcaudal scales", "The scales under the tail, in one or two rows. Males usually have longer tails and more subcaudals than females."],
      [960, 122, "Tail", "Varies hugely: a prehensile tail for gripping branches in tree snakes, a paddle in sea snakes, a rattle in rattlesnakes, a spine-tipped tail in blind snakes."]
    ],
    int: [
      [68, 104, "Brain", "Small and protected inside a strong, closed braincase - an adaptation for pushing the head through soil and for swallowing large prey."],
      [180, 128, "Windpipe (trachea)", "Supported by rings of cartilage. Its opening, the glottis, can be pushed forward in the mouth so the snake keeps breathing while swallowing. In some snakes, part of it carries extra breathing tissue."],
      [420, 152, "Oesophagus", "A long, thin-walled, very stretchy tube that carries whole prey to the stomach."],
      [315, 104, "Heart", "Three chambers: two atria and a partly divided ventricle. It can move slightly to let large prey pass. Tree snakes tend to have their heart nearer the head than water snakes do, which helps pump blood up to the brain when climbing."],
      [470, 112, "Right lung", "In most snakes the right lung is long and does almost all of the breathing; its rear part is a thin air sac. The left lung is tiny or missing, except in boas and pythons."],
      [455, 136, "Liver", "Long and slender, stretched along the body."],
      [605, 136, "Stomach", "Very elastic, with strong acid that dissolves bone. After a large meal it can be many times its resting size."],
      [705, 148, "Intestines", "The small intestine (with the gallbladder, pancreas and spleen close by) absorbs nutrients. In pythons it grows after a meal and shrinks again afterwards."],
      [727, 110, "Gonads", "Testes or ovaries, one in front of the other rather than side by side."],
      [783, 106, "Kidneys", "Long and lobed, also staggered. Snakes save water by getting rid of waste as a nearly solid paste (uric acid)."],
      [824, 158, "Cloaca", "Where the digestive, urinary and reproductive systems open into one chamber."],
      [866, 132, "Hemipenes", "In males, a pair of reproductive organs kept inside-out in the base of the tail. Their shape and spines differ between species and help scientists tell them apart."]
    ],
    skel: [
      [92, 94, "Skull", "Light but strong. The braincase is closed and solid, while the jaw bones around it are loosely connected."],
      [140, 120, "Quadrate bone", "A movable bone joining the lower jaw to the skull. It swings outwards and downwards, letting the mouth open very wide - snakes do not dislocate their jaws."],
      [70, 152, "Lower jaw", "Its left and right halves are joined at the chin only by a stretchy ligament, so each side can move on its own."],
      [500, 110, "Vertebrae", "Often 200 to more than 400, depending on the species. Extra joints between neighbouring vertebrae make the spine flexible yet hard to twist too far."],
      [420, 138, "Ribs", "A pair on every body vertebra. They move during breathing and crawling and help grip prey when constricting."],
      [300, 158, "No breastbone", "The ribs end freely, so the body can widen to swallow large prey."],
      [822, 140, "Pelvic remnant and spurs", "Boas, pythons and some blind snakes keep tiny hip bones; in boas and pythons they show outside as small claw-like spurs beside the vent."],
      [930, 120, "Tail vertebrae", "Behind the vent, the vertebrae have no ribs."]
    ]
  };
  (function () {
    var root = $("[data-module=anatomy]"); if (!root) return;
    var g = $(".as-ribs", root), d = "";
    for (var x = 162; x <= 812; x += 9) d += "M" + x + " 119 C" + (x - 3) + " 132 " + (x - 6) + " 146 " + (x - 7) + " 157 ";
    var p = D.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); g.appendChild(p);
    var hots = $(".as-hots", root), list = $(".as-anat-parts", root), info = $(".as-anat-info", root), layer = "ext";
    function show(i) {
      var part = PARTS[layer][i];
      $$(".as-hot, .as-anat-parts button", root).forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-i") === i ? "true" : "false"); });
      info.innerHTML = "<h3>" + (i + 1) + ". " + esc(part[2]) + "</h3><p>" + esc(part[3]) + "</p>";
    }
    function draw() {
      root.setAttribute("data-layer", layer); hots.innerHTML = ""; list.innerHTML = "";
      PARTS[layer].forEach(function (pt, i) {
        var b = D.createElement("button"); b.type = "button"; b.className = "as-hot"; b.textContent = i + 1; b.setAttribute("data-i", i);
        b.style.left = ((pt[0] + 12) / 1012 * 100) + "%"; b.style.top = Math.max(4, Math.min(96, (pt[1] - 84) / 92 * 100)) + "%"; b.setAttribute("aria-label", pt[2]);
        b.addEventListener("click", function () { show(i); }); hots.appendChild(b);
        var li = D.createElement("li"), lb = D.createElement("button"); lb.type = "button"; lb.setAttribute("data-i", i); lb.innerHTML = "<b>" + (i + 1) + "</b>" + esc(pt[2]);
        lb.addEventListener("click", function () { show(i); }); li.appendChild(lb); list.appendChild(li);
      });
      show(0);
    }
    tabs(root, "data-layer", function (l) { layer = l; draw(); });
    draw();
  })();

  /* ---------- movement (canvas, drawn from simple models) ---------- */
  (function () {
    var root = $("[data-module=movement]"); if (!root) return;
    var cv = $("canvas", root), ctx = cv.getContext("2d"), btn = $(".as-play", root), mode = "lateral";
    var W = 900, H = 300, playing = false, t = 0, last = 0, visible = false, raf = 0, tracks = [], lastSw = 0;
    function fit() { var r = Math.min(2, window.devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
    fit();
    var C = {};
    function colors() { C = { bg: css("--bg2"), body: css("--snk1"), dark: css("--snk2"), belly: css("--belly"), ink: css("--ink"), muted: css("--muted"), line: css("--line2"), gold: css("--gold"), acc: css("--accent") }; }
    colors();
    if (window.matchMedia) { var mq = matchMedia("(prefers-color-scheme: dark)"); if (mq.addEventListener) mq.addEventListener("change", function () { colors(); frame(0); }); }
    function body(pts, contact) {
      var n = pts.length;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (var pass = 0; pass < 2; pass++) {
        for (var i = n - 1; i > 0; i--) {
          var f = i / n, w = 20 * (f < 0.75 ? 1 : 1 - (f - 0.75) / 0.25 * 0.85);
          ctx.strokeStyle = pass ? C.body : C.dark; ctx.lineWidth = pass ? w : w + 3;
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i - 1][0], pts[i - 1][1]); ctx.stroke();
        }
      }
      if (contact) { ctx.fillStyle = C.gold; contact.forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], 5, 0, 7); ctx.fill(); }); }
      var h = pts[0], h2 = pts[3] || pts[1], a = Math.atan2(h[1] - h2[1], h[0] - h2[0]);
      ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(a);
      ctx.fillStyle = C.body; ctx.strokeStyle = C.dark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(4, 0, 17, 12.5, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0d1a12"; ctx.beginPath(); ctx.arc(10, -6, 2.6, 0, 7); ctx.arc(10, 6, 2.6, 0, 7); ctx.fill();
      ctx.restore();
    }
    function label(txt, x, y) { ctx.fillStyle = C.muted; ctx.font = "600 13px Inter, sans-serif"; ctx.fillText(txt, x, y); }
    // path helper: arc-length table of a polyline
    function table(fn, x0, x1) { var pts = [], s = 0, prev = null; for (var x = x0; x <= x1; x += 2) { var p = fn(x); if (prev) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]); pts.push([p[0], p[1], s]); prev = p; } return pts; }
    function at(tb, s) { var lo = 0, hi = tb.length - 1; if (s <= 0) return tb[0]; if (s >= tb[hi][2]) return tb[hi]; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (tb[m][2] < s) lo = m; else hi = m; } return tb[hi]; }
    var A = 52, LAM = 280, wave = function (x) { return [x, 150 + A * Math.sin(2 * Math.PI * x / LAM)]; };
    var TB = table(wave, -700, 1600), BODY = 560;
    function lateral(time) {
      var period = W + 700, hx = -80 + ((time * 70) % period); // head x position
      var idx = Math.round((hx + 700) / 2), sh = TB[Math.max(0, Math.min(TB.length - 1, idx))][2];
      var pts = []; for (var i = 0; i <= 70; i++) { var p = at(TB, sh - i * BODY / 70); pts.push([p[0], p[1]]); }
      // pegs on the outside of each bend (what the body pushes against)
      ctx.fillStyle = C.line;
      for (var k = -3; k < 8; k++) { var cx = LAM / 4 + k * LAM / 2, up = (k % 2 === 0); var px = cx, py = 150 + (up ? 1 : -1) * (A + 19); if (px > -20 && px < W + 20) { ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill(); } }
      body(pts);
      label("Pushes against stones and bumps at the side of each curve", 16, 24);
    }
    function sinLen(Aa, S, n) { var k = 2 * Math.PI * n / S, L = 0, N = 60, dx = S / N; for (var i = 0; i < N; i++) { var c = Math.cos(k * (i + 0.5) * dx); L += Math.sqrt(1 + Aa * Aa * k * k * c * c) * dx; } return L; }
    function spanFor(Aa, L, n) { var lo = 10, hi = L; for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (sinLen(Aa, m, n) > L) hi = m; else lo = m; } return (lo + hi) / 2; }
    function concertina(time) {
      var L = 380, n = 2.5, T = 2.6, cyc = Math.floor(time / T), ph = (time % T) / T;
      var Amax = 30, Amin = 6, Smin = spanFor(Amax, L, n), Smax = spanFor(Amin, L, n), step = Smax - Smin;
      var x0 = -260 + ((cyc * step) % (W + 520)), tail, span, Aa, anchorFront;
      if (ph < 0.5) { var f = ph / 0.5; Aa = Amax + (Amin - Amax) * f; span = spanFor(Aa, L, n); tail = x0; anchorFront = false; }
      else { var g2 = (ph - 0.5) / 0.5; Aa = Amin + (Amax - Amin) * g2; span = spanFor(Aa, L, n); tail = x0 + step + (Smin - span) + (Smax - Smin) - step; tail = x0 + Smax - span; anchorFront = true; }
      ctx.fillStyle = C.line; ctx.fillRect(0, 106, W, 8); ctx.fillRect(0, 186, W, 8);
      var pts = [], contact = [];
      for (var i = 0; i <= 70; i++) { var u = 1 - i / 70, x = tail + u * span, y = 150 + Aa * Math.sin(2 * Math.PI * n * u); pts.push([x, y]); }
      for (var m = 0; m < 2 * n; m++) { var uu = (m + 0.5) / (2 * n), front = uu > 0.5; if (front === anchorFront && Aa > 20) contact.push([tail + uu * span, 150 + Aa * Math.sin(2 * Math.PI * n * uu)]); }
      body(pts, contact);
      label(anchorFront ? "Front gripping the walls: the back is pulled up" : "Back gripping the walls: the front stretches forward", 16, 24);
    }
    function rectilinear(time) {
      var L = 520, x0 = ((time * 22) % (W + L + 120)) - L - 40, y = 160;
      var pts = []; for (var i = 0; i <= 60; i++) pts.push([x0 + L - i * L / 60, y + 4 * Math.sin(i / 60 * Math.PI)]);
      body(pts);
      // belly-skin marks bunching where the skin is set down and gripping
      ctx.strokeStyle = C.dark; ctx.lineWidth = 1.4;
      for (var j = 0; j < 64; j++) { var u = j / 64, xx = x0 + L * (1 - u) + 7 * Math.sin(2 * Math.PI * (u * 3 + time * 0.8)); if (u > 0.9) continue; ctx.beginPath(); ctx.moveTo(xx, y - 7); ctx.lineTo(xx, y + 7); ctx.stroke(); }
      label("Waves of belly skin lift, move forward and grip; the body slides over them", 16, 24);
    }
    function sidewinding(time) {
      // body frame: x along the body (tail 0 -> head L) in direction u; sideways waves y in direction v (the way it travels).
      // y = A sin(kx + wt) + V t with V = A w: the body point at phase pi stands still while it touches the sand,
      // and the touching point moves back along the body - so each contact lays down a separate straight track.
      var L = 250, Aa = 28, k = 2 * Math.PI / 130, w = 2.2, V = Aa * w, ux = 0.42, uy = -0.91, vx = 1, vy = 0.12;
      var period = (W + 420) / V, tt = time % period;
      if (tt < lastSw) tracks = []; lastSw = tt;
      var Ox = -330, Oy = 248, pts = [], contact = [];
      function P(x, y) { return [Ox + x * ux + y * vx, Oy + x * uy + y * vy]; }
      for (var i = 0; i <= 70; i++) { var x = L * (1 - i / 70); pts.push(P(x, Aa * Math.sin(k * x + w * tt) + V * tt)); }
      for (var m = -3; m < 8; m++) { var xc = (Math.PI + 2 * Math.PI * m - w * tt) / k; if (xc < 0 || xc > L) continue; var c = P(xc, V * tt); contact.push(c); tracks.push(c); }
      if (tracks.length > 1500) tracks.splice(0, tracks.length - 1500);
      ctx.fillStyle = C.line; tracks.forEach(function (p) { ctx.fillRect(p[0] - 2.5, p[1] - 2.5, 5, 5); });
      body(pts, contact);
      label("Only a few points touch the sand (gold); each leaves its own straight track", 16, 24);
    }
    var START = { lateral: 10, concertina: 8.4, rectilinear: 32, sidewinding: 6 };
    var MODES = { lateral: lateral, concertina: concertina, rectilinear: rectilinear, sidewinding: sidewinding };
    function frame(now) {
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      try { MODES[mode](t); } catch (e) {}
    }
    function loop(now) {
      raf = 0; if (!playing || !visible) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt; frame();
      raf = requestAnimationFrame(loop);
    }
    function setPlay(p) { playing = p; btn.setAttribute("aria-pressed", p ? "true" : "false"); $(".as-play-t", btn).textContent = p ? "Pause" : "Play"; last = 0; if (p && visible && !raf) raf = requestAnimationFrame(loop); }
    btn.addEventListener("click", function () { setPlay(!playing); });
    tabs(root, "data-mode", function (m) { mode = m; t = START[m]; tracks = []; lastSw = 0; if (m === "sidewinding") for (var q = 0; q < t; q += 0.04) sidewinding(q); $$("[data-info]", root).forEach(function (d) { d.hidden = d.getAttribute("data-info") !== m; }); frame(); });
    t = 10; frame();
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && playing && !raf) { last = 0; raf = requestAnimationFrame(loop); } }, { threshold: 0.2 }).observe(cv);
    else visible = true;
    D.addEventListener("visibilitychange", function () { if (D.hidden) setPlay(false); });
    whenNear(root, function () { if (!RM()) setPlay(true); });
  })();

  /* ---------- fangs ---------- */
  (function () {
    var root = $("[data-module=fangs]"); if (!root) return;
    var svg = $(".as-fang-svg", root), cur = "aglyph", erect = false;
    function teeth(x0, x1, step, len) { var s = ""; for (var x = x0; x <= x1; x += step) s += '<path d="M' + x + ' 128 l4 ' + len + ' l3 -' + len + 'z" fill="var(--bone)"/>'; return s; }
    function draw() {
      var s = '<path d="M30 128 C40 70 140 52 250 60 C320 66 370 90 380 128 Z" fill="var(--snk1)" stroke="var(--snk2)" stroke-width="2"/>' +
        '<path d="M40 140 C120 150 300 150 372 138 L372 150 C300 176 120 176 44 152 Z" fill="var(--snk2)" opacity=".75"/>' +
        '<circle cx="150" cy="88" r="13" fill="var(--eye)"/><path d="M150 78v20" stroke="#0d1a12" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M30 128 L380 128" stroke="var(--snk2)" stroke-width="2"/>';
      var lab = "";
      if (cur === "aglyph") { s += teeth(56, 330, 16, 10); lab = '<text x="60" y="200" class="as-svgl">many small, solid, backward-curved teeth</text>'; }
      if (cur === "opistho") {
        s += teeth(56, 250, 16, 9) + '<path d="M270 128 l5 22 l5 -22z M290 128 l5 20 l5 -20z" fill="var(--bone)" stroke="var(--gold)" stroke-width="1.5"/>';
        s += '<ellipse cx="225" cy="98" rx="34" ry="12" fill="var(--gold)" opacity=".55"/>';
        lab = '<text x="190" y="80" class="as-svgl">venom gland</text><text x="214" y="200" class="as-svgl">grooved rear fangs</text><path d="M268 186 L282 154" stroke="var(--muted)"/>';
      }
      if (cur === "protero") {
        s += '<ellipse cx="205" cy="98" rx="40" ry="13" fill="var(--gold)" opacity=".55"/><path d="M168 104 C130 112 90 118 72 128" fill="none" stroke="var(--gold)" stroke-width="2.5"/>';
        s += '<path d="M66 128 l7 26 l7 -26z" fill="var(--bone)" stroke="var(--gold)" stroke-width="1.5"/><path d="M73 131 v16" stroke="var(--gold)" stroke-width="1.5"/>' + teeth(110, 300, 18, 6);
        lab = '<text x="164" y="80" class="as-svgl">venom gland</text><text x="40" y="200" class="as-svgl">short, fixed, hollow front fang</text><path d="M80 186 L74 158" stroke="var(--muted)"/>';
      }
      if (cur === "soleno") {
        s += '<ellipse cx="210" cy="100" rx="48" ry="17" fill="var(--gold)" opacity=".55"/><path d="M165 108 C130 114 100 120 84 126" fill="none" stroke="var(--gold)" stroke-width="2.5"/>';
        s += '<g class="as-fang-rot" style="transform-origin:80px 126px;transform:rotate(' + (erect ? 0 : -72) + 'deg);transition:transform ' + (RM() ? 0 : .6) + 's ease"><rect x="70" y="118" width="20" height="12" rx="3" fill="var(--bone)"/><path d="M74 128 C76 150 82 166 86 176 C88 160 90 146 90 128 Z" fill="var(--bone)" stroke="var(--gold)" stroke-width="1.5"/><path d="M82 132 C83 148 85 160 86 170" stroke="var(--gold)" stroke-width="1.4" fill="none"/></g>' + teeth(140, 300, 20, 5);
        lab = '<text x="170" y="80" class="as-svgl">large venom gland</text><text x="30" y="214" class="as-svgl">' + (erect ? "fang swung forward to strike" : "long hollow fang folded back at rest") + '</text>';
      }
      svg.innerHTML = '<title id="as-fang-t">Schematic side view of a snake head: ' + cur + "</title>" + s + lab;
    }
    tabs(root, "data-fang", function (f) { cur = f; erect = false; var t = $("[data-fang-toggle]", root); if (t) { t.setAttribute("aria-pressed", "false"); t.textContent = "Show the fang swinging forward"; } $$("[data-fang-info]", root).forEach(function (d) { d.hidden = d.getAttribute("data-fang-info") !== f; }); draw(); });
    var tg = $("[data-fang-toggle]", root);
    if (tg) tg.addEventListener("click", function () { erect = !erect; tg.setAttribute("aria-pressed", erect ? "true" : "false"); tg.textContent = erect ? "Fold the fang back" : "Show the fang swinging forward"; var g = $(".as-fang-rot", svg); if (g) { g.style.transform = "rotate(" + (erect ? 0 : -72) + "deg)"; var tx = svg.querySelectorAll("text"); tx[tx.length - 1].textContent = erect ? "fang swung forward to strike" : "long hollow fang folded back at rest"; } else draw(); });
    draw();
  })();

  /* ---------- habitats ---------- */
  (function () {
    var root = $("[data-module=habitats]"); if (!root) return;
    tabs(root, "data-hab", function (h) { $$("[data-hab-p]", root).forEach(function (p) { p.hidden = p.getAttribute("data-hab-p") !== h; }); });
  })();

  /* ---------- v7.04: explorers in their own files, fetched only when their chapter comes near the screen ---------- */
  // .hx-mount (Where snakes live): habitat-explorer.css + .js; .ax-mount (Snake anatomy): anatomy.css + .js.
  // A link straight to one of them (#habitat-desert, #anatomy-...) loads it at once.
  function lazyMod(sel, pre, hashRe) {
    var m = $(sel); if (!m) return;
    var go = function () {
      if (m.getAttribute("data-loading")) return; m.setAttribute("data-loading", "1");
      var l = D.createElement("link"); l.rel = "stylesheet"; l.href = m.getAttribute("data-" + pre + "-css"); D.head.appendChild(l);
      var s = D.createElement("script"); s.src = m.getAttribute("data-" + pre + "-js"); s.async = true; D.body.appendChild(s);
    };
    if (hashRe.test(location.hash)) go(); else whenNear(m.parentNode, go);
    window.addEventListener("hashchange", function () { if (hashRe.test(location.hash)) go(); });
  }
  // An explorer that loads while the page glides to a chapter further down makes the page taller on the way, so the
  // glide could stop short. Check again once it has settled, unless the reader has started scrolling themselves.
  (function () {
    var t1 = 0, t2 = 0, own = false;
    ["wheel", "touchstart", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { own = true; }, { passive: true }); });
    D.addEventListener("click", function (e) {
      if (e.defaultPrevented) return; // e.g. back to top, family cards: they move the page themselves
      var a = e.target.closest && e.target.closest('a[href^="#"]'), id = a && a.getAttribute("href").slice(1);
      var el = id && D.getElementById(id); if (!el) return;
      own = false; clearTimeout(t1); clearTimeout(t2);
      var fix = function () { if (!own && Math.abs(el.getBoundingClientRect().top - 16) > 40) el.scrollIntoView({ block: "start", behavior: "auto" }); };
      t1 = setTimeout(fix, 900); t2 = setTimeout(fix, 1800);
    });
  })();
  lazyMod(".hx-mount", "hx", /^#habitat-/);
  lazyMod(".ax-mount", "ax", /^#anatomy-/);

  /* ---------- families ---------- */
  var fam = { open: function () {} };
  (function () {
    var root = $("[data-module=families]"); if (!root) return;
    var grid = $(".as-fx-grid", root), panel = $(".as-fx-panel", root), cards = $$(".as-fam-c", root), openCard = null;
    grid.appendChild(panel); panel.style.gridColumn = "1 / -1";
    function close() { panel.hidden = true; if (openCard) $(".as-fam-btn", openCard).setAttribute("aria-expanded", "false"); openCard = null; }
    fam.open = function (c, scroll) {
      if (c.hidden) { $$(".as-fx-filter button", root).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-ff") === "all" ? "true" : "false"); }); cards.forEach(function (x) { x.hidden = false; }); }
      if (openCard === c && !scroll) { close(); return; }
      if (openCard) $(".as-fam-btn", openCard).setAttribute("aria-expanded", "false");
      openCard = c; $(".as-fam-btn", c).setAttribute("aria-expanded", "true");
      panel.innerHTML = $(".as-fam-d", c).innerHTML; panel.hidden = false;
      // put the panel right under the row of the card that was opened
      var vis = cards.filter(function (x) { return !x.hidden; }), top = c.offsetTop, lastInRow = c;
      vis.forEach(function (x) { if (x.offsetTop === top) lastInRow = x; });
      lastInRow.after(panel);
      var r = panel.getBoundingClientRect();
      if (scroll) c.scrollIntoView({ block: "start" });
      else if (r.bottom > innerHeight || r.top < 0) panel.scrollIntoView({ block: "nearest", behavior: RM() ? "auto" : "smooth" });
    };
    cards.forEach(function (c) { $(".as-fam-btn", c).addEventListener("click", function () { fam.open(c); }); });
    $$(".as-fx-filter button", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.getAttribute("data-ff");
        $$(".as-fx-filter button", root).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        close(); cards.forEach(function (c) { c.hidden = f !== "all" && (" " + c.getAttribute("data-ff") + " ").indexOf(" " + f + " ") < 0; });
      });
    });
    if (/^#fam-/.test(location.hash)) { var c0 = D.getElementById(location.hash.slice(1)); if (c0) setTimeout(function () { fam.open(c0, true); }, 50); }
  })();

  /* ---------- size comparison ---------- */
  (function () {
    var root = $("[data-module=size]"); if (!root) return;
    var DATA = [
      ["Barbados threadsnake", "largest known specimen", 0.104, 0, "doc"],
      ["Inland taipan", "largest recorded", 2.5, 0, "doc"],
      ["Green anaconda", "the 97.5 kg female", 5.21, 0, "doc"],
      ["King cobra", "longest reliably reported", 5.6, 0, "rep"],
      ["Reticulated python", "Ibu Baron, 2026", 7.22, 0, "rep"],
      ["Titanoboa", "fossil, estimated", 12.8, 0, "est"],
      ["Vasuki", "fossil, estimated 11-15 m", 11, 15, "est"]
    ], MAX = 15, on = DATA.map(function () { return true; });
    var pick = $(".as-size-pick", root), chart = $(".as-size-chart", root);
    DATA.forEach(function (d, i) {
      var b = D.createElement("button"); b.type = "button"; b.textContent = d[0]; b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", function () { on[i] = !on[i]; b.setAttribute("aria-pressed", on[i] ? "true" : "false"); draw(); }); pick.appendChild(b);
    });
    function pct(m) { return (m / MAX * 100).toFixed(2) + "%"; }
    function draw() {
      var h = "";
      DATA.forEach(function (d, i) {
        if (!on[i]) return;
        var w = pct(d[2]), range = d[3] ? '<span class="as-sz-range" style="left:100%;width:' + ((d[3] - d[2]) / d[2] * 100).toFixed(1) + '%"></span>' : "";
        var val = d[3] ? d[2] + "&ndash;" + d[3] + " m" : (d[2] < 1 ? Math.round(d[2] * 1000) / 10 + " cm" : d[2] + " m");
        h += '<div class="as-sz-row"><div class="as-sz-l"><b>' + val + "</b> " + esc(d[0]) + "<small>" + esc(d[1]) + '</small></div><div class="as-sz-t"><span class="as-sz-b' + (d[4] === "est" ? " est" : "") + '" style="width:' + w + '">' + range + "</span></div></div>";
      });
      var ax = ""; for (var m = 0; m <= MAX; m += 2.5) ax += '<span' + (m % 5 ? ' class="half"' : "") + ' style="left:' + pct(m) + '">' + m + " m</span>";
      chart.innerHTML = h + '<div class="as-sz-axis">' + ax + "</div>";
      var axis = $(".as-sz-axis", chart), person = D.createElement("div"); person.className = "as-sz-person";
      person.innerHTML = "<span>person 1.7 m</span>"; chart.appendChild(person);
      var place = function () { var a = axis.getBoundingClientRect(), c = chart.getBoundingClientRect(); person.style.left = (a.left - c.left + a.width * 1.7 / MAX) + "px"; person.style.top = "14px"; };
      place(); chart._place = place;
    }
    draw(); addEventListener("resize", function () { if (chart._place) chart._place(); });
    var allLabels = DATA.map(function (d) { return d[0] + " " + (d[3] ? d[2] + " to " + d[3] : d[2]) + " metres"; }).join(", ");
    chart.setAttribute("aria-label", "Snake lengths to scale: " + allLabels + "; a person is 1.7 metres");
  })();

  /* ---------- myths: guess first ---------- */
  (function () {
    $$(".as-myth").forEach(function (d) {
      var sum = $("summary", d), g = D.createElement("span"); g.className = "as-myth-guess";
      g.innerHTML = '<button type="button" data-g="myth">Myth</button><button type="button" data-g="fact">Fact</button><span class="as-myth-res" aria-live="polite"></span>';
      sum.appendChild(g);
      $$("button", g).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          var ok = b.getAttribute("data-g") === d.getAttribute("data-answer"), r = $(".as-myth-res", g);
          r.textContent = ok ? "Correct!" : "Not quite"; r.className = "as-myth-res " + (ok ? "ok" : "no"); d.open = true;
        });
      });
    });
  })();

  /* ---------- quiz ---------- */
  (function () {
    var root = $("[data-module=quiz]"); if (!root) return;
    var Q = [
      ["Which of these is NOT true of snakes?", ["They have no eyelids", "They have no external ears", "They have a backbone", "They dislocate their jaws to eat"], 3, "Snakes never dislocate their jaws - a stretchy ligament and a hinged quadrate bone let the mouth open wide.", "eating"],
      ["What does a snake mainly use its forked tongue for?", ["Smelling, with the vomeronasal organ", "Stinging", "Hearing vibrations", "Chewing food"], 0, "The tongue carries scent particles to the vomeronasal (Jacobson's) organ in the roof of the mouth.", "senses"],
      ["Which snakes have a heat-sensing pit between the eye and the nostril?", ["Pit vipers, like rattlesnakes", "Cobras", "Blind snakes", "Garter snakes"], 0, "Pit vipers have one loreal pit on each side; many pythons and some boas have smaller pits along the lips.", "senses"],
      ["Vipers have long fangs that...", ["fold back against the roof of the mouth", "sit at the back of the jaw", "are fixed and very short", "they don't have fangs"], 0, "Viper fangs are solenoglyphous: hinged, hollow fangs that swing forward to strike.", "venom"],
      ["How do constrictors mainly kill their prey?", ["By stopping the blood from circulating", "By breaking every bone", "With strong venom", "By drowning it"], 0, "Experiments showed constriction quickly stops blood circulation, not just breathing.", "constriction"],
      ["Which is the longest snake species?", ["Reticulated python", "Green anaconda", "King cobra", "Black mamba"], 0, "The reticulated python is the longest; the green anaconda is the heaviest.", "records"],
      ["Which continent has no snakes at all?", ["Antarctica", "Australia", "Europe", "South America"], 0, "Snakes live on every continent except Antarctica.", "world"],
      ["What is it called when a snake sheds its skin?", ["Ecdysis", "Brumation", "Parthenogenesis", "Thermoregulation"], 0, "Ecdysis is shedding; brumation is the winter rest; parthenogenesis is reproducing without a male.", "skin"],
      ["Which snake lives beyond the Arctic Circle?", ["European adder", "Inland taipan", "Sidewinder", "Green anaconda"], 0, "The European adder (Vipera berus) is the northernmost snake, and it gives birth to live young.", "reproduction"],
      ["What is the right first step after a possibly venomous snakebite?", ["Keep still and get medical help fast", "Suck out the venom", "Put ice on it", "Catch the snake"], 0, "Keep the person still, remove tight items and get to a hospital. Cutting, sucking, ice and catching the snake can all do harm.", "venom"]
    ];
    // the answers are shown in a new random order each time, so the right one is not always in the same place
    function order(n) { var a = [], k, j, t; for (k = 0; k < n; k++) a.push(k); for (k = n - 1; k > 0; k--) { j = Math.floor(Math.random() * (k + 1)); t = a[k]; a[k] = a[j]; a[j] = t; } return a; }
    var i = 0, score = 0;
    function render() {
      if (i >= Q.length) {
        root.innerHTML = '<p class="as-q-prog">Your result</p><p class="as-q-score">' + score + " / " + Q.length + "</p><p>" + (score >= 9 ? "Outstanding - you really know your snakes!" : score >= 6 ? "Great work! Look back at the chapters you missed." : "A good start. Have another look through the chapters and try again.") + '</p><div class="as-q-nav"><button class="as-btn as-btn-solid" type="button" data-q="again">Try again</button><a class="as-btn as-btn-small" href="../?tab=quiz">Play the SnakeList quiz</a></div>';
        $("[data-q=again]", root).addEventListener("click", function () { i = 0; score = 0; render(); });
        return;
      }
      var q = Q[i];
      root.innerHTML = '<p class="as-q-prog">Question ' + (i + 1) + " of " + Q.length + '</p><div class="as-q-bar"><span style="width:' + (i / Q.length * 100) + '%"></span></div><p class="as-q-q">' + esc(q[0]) + '</p><div class="as-q-opts">' + order(q[1].length).map(function (k) { return '<button type="button" data-k="' + k + '">' + esc(q[1][k]) + "</button>"; }).join("") + '</div><p class="as-q-ex" aria-live="polite"></p><div class="as-q-nav"></div>';
      $$(".as-q-opts button", root).forEach(function (b) {
        b.addEventListener("click", function () {
          var k = +b.getAttribute("data-k"), ok = k === q[2];
          if (ok) score++;
          $$(".as-q-opts button", root).forEach(function (x) { x.disabled = true; if (+x.getAttribute("data-k") === q[2]) x.classList.add("ok"); });
          if (!ok) b.classList.add("no");
          $(".as-q-ex", root).innerHTML = "<b>" + (ok ? "Correct." : "Not quite.") + "</b> " + esc(q[3]) + ' <a href="#' + q[4] + '">Read more</a>';
          var nx = D.createElement("button"); nx.type = "button"; nx.className = "as-btn as-btn-solid"; nx.textContent = i + 1 < Q.length ? "Next question" : "See your score";
          nx.addEventListener("click", function () { i++; render(); var p = $(".as-q-q, .as-q-score", root); if (p) { p.setAttribute("tabindex", "-1"); p.focus({ preventScroll: true }); } });
          $(".as-q-nav", root).appendChild(nx); nx.focus({ preventScroll: true });
        });
      });
    }
    render();
  })();

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();

// v7.04 ui (a copy of the app's "sl-ui704 shared" script): on touch screens, no hover look stuck on the button you tapped
(function () {
  var mq = window.matchMedia && matchMedia("(hover: none)"); if (!mq || !mq.matches) return;
  var LOOK = /^(border|outline|box-shadow|background|color$|text-decoration|text-shadow|filter$|-webkit-text-stroke)/;
  var done = typeof WeakSet === "function" ? new WeakSet() : null, n = -1;
  function rules(list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.cssRules && !r.selectorText) { if (!(r.media && /\(hover:\s*hover\)/.test(r.media.mediaText))) rules(r.cssRules); continue; }
      if (!r.selectorText || r.selectorText.indexOf(":hover") < 0 || r.selectorText.indexOf(":focus-visible") >= 0 || !r.style) continue; // (a keyboard's ring is kept)
      for (var k = r.style.length - 1; k >= 0; k--) { var pr = r.style[k]; if (LOOK.test(pr)) r.style.removeProperty(pr); }
    }
  }
  function scan() {
    var S = document.styleSheets; if (S.length === n) return; n = S.length;
    for (var i = 0; i < S.length; i++) { var sh = S[i]; if (done && done.has(sh)) continue; var L = null; try { L = sh.cssRules; } catch (e) { if (done) done.add(sh); continue; } if (!L) continue; rules(L); if (done) done.add(sh); }
  }
  scan(); if (document.readyState !== "complete") window.addEventListener("load", function () { n = -1; scan(); });
  document.addEventListener("touchstart", scan, { passive: true, capture: true });
  window.SL_NOHOVER_SCAN = function () { n = -1; scan(); };
})();
