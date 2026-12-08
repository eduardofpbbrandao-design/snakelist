/* About SnakeList (about-snakelist.html): the page's small bits of life.
   - real numbers: about/stats.json (tools/build_about_stats.py, counted from the app on every build) fills every
     [data-stat] / [data-count]; the HTML already carries the same numbers, so nothing is wrong without JavaScript
   - honest event labels: events/config.js (the app's own event dates and switches) is read when the page gets near
     the parts that show them; Christmas 2026 = Live while it runs, New Year 2026-27 = Preview (no public switch yet),
     SnakeList Plus = Coming soon unless its checkout is live
   - section navigation, timeline filter, before/after comparisons, gentle reveal and count-up
   Motion is skipped with reduced motion or SnakeList's Calm setting (localStorage sl-calm). */
(function () {
  "use strict";
  var D = document, de = D.documentElement;
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  if (ls("sl-calm") === "1") de.classList.add("sl-calm");
  var calm = function () { return de.classList.contains("sl-calm") || !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); };
  de.classList.add("ab-js");
  var $$ = function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); };
  var IO = "IntersectionObserver" in window;

  // ---- reveal on scroll ----
  $$(".ab-tl-item").forEach(function (el) { el.classList.add("ab-reveal"); });
  var reveals = $$(".ab-reveal");
  if (!IO || calm()) reveals.forEach(function (el) { el.classList.add("ab-in"); });
  else {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("ab-in"); ro.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    reveals.forEach(function (el) { ro.observe(el); });
  }

  // ---- section navigation: the link of the section on screen is marked ----
  var links = $$(".ab-nav-list a"), byId = {};
  links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
  function mark(id) {
    links.forEach(function (a) { var on = a === byId[id]; a.classList.toggle("ab-on", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    var a = byId[id], list = a && a.parentNode.parentNode;
    if (a && list && list.scrollWidth > list.clientWidth) {
      var l = a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
      try { list.scrollTo({ left: l, behavior: calm() ? "auto" : "smooth" }); } catch (e) { list.scrollLeft = l; }
    }
  }
  if (IO) {
    var vis = {};
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { vis[e.target.id] = e.isIntersecting ? e.intersectionRatio : 0; });
      var best = null, bv = 0;
      Object.keys(byId).forEach(function (id) { if ((vis[id] || 0) > bv) { bv = vis[id]; best = id; } });
      if (best) mark(best);
    }, { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.01, 0.2, 0.5, 1] });
    Object.keys(byId).forEach(function (id) { var s = D.getElementById(id); if (s) so.observe(s); });
  }

  // ---- timeline: month filter + "Show every milestone" ----
  var tl = D.getElementById("ab-tl"), allBtn = D.getElementById("ab-tl-all"), month = "all", every = false;
  function applyTl() {
    if (!tl) return;
    $$(".ab-tl-item", tl).forEach(function (li) {
      var show = month === "all" ? (every || li.classList.contains("ab-major")) : li.getAttribute("data-month") === month;
      li.hidden = !show; if (show) li.classList.add("ab-in");
    });
    if (allBtn) { allBtn.hidden = month !== "all"; allBtn.setAttribute("aria-expanded", every ? "true" : "false"); allBtn.textContent = every ? "Show only the biggest milestones" : "Show every milestone"; }
  }
  $$(".ab-tl-tools .ab-chip").forEach(function (b) {
    b.addEventListener("click", function () {
      month = b.getAttribute("data-month");
      $$(".ab-tl-tools .ab-chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      applyTl();
    });
  });
  if (allBtn) allBtn.addEventListener("click", function () { every = !every; applyTl(); });
  applyTl();

  // ---- before / after comparisons ----
  $$(".ab-ba").forEach(function (f) {
    var frame = f.querySelector(".ab-ba-frame"), r = f.querySelector(".ab-ba-range");
    if (!frame || !r) return;
    var set = function () { frame.style.setProperty("--pos", r.value + "%"); };
    r.addEventListener("input", set); set();
  });

  // ---- numbers ----
  var fmt = function (n) { return typeof n === "number" ? n.toLocaleString("en-US") : String(n); };
  function countUp(el, to) {
    if (calm() || !IO || typeof to !== "number" || to < 20) { el.textContent = fmt(to); return; }
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
      var t0 = performance.now(), dur = 1100;
      (function step(t) {
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(Math.round(to * e));
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.4 });
    o.observe(el);
  }
  // days since the first saved version, from today's date where the visitor is
  $$("[data-days-since]").forEach(function (el) {
    var p = el.getAttribute("data-days-since").split("-"), a = Date.UTC(+p[0], +p[1] - 1, +p[2]), n = new Date();
    var days = Math.floor((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - a) / 864e5);
    if (days >= 0) { el.textContent = fmt(days); el.setAttribute("data-value", days); countUp(el, days); }
  });
  function fill(s) {
    $$("[data-stat]").forEach(function (el) { var k = el.getAttribute("data-stat"); if (s[k] != null && typeof s[k] !== "object") el.textContent = fmt(s[k]); });
    $$("[data-count]").forEach(function (el) { var k = el.getAttribute("data-count"); if (typeof s[k] === "number") { el.setAttribute("data-value", s[k]); countUp(el, s[k]); } });
    window.SL_ABOUT_STATS = s;
    de.setAttribute("data-ab-stats", "1");
  }
  if (window.fetch) fetch("about/stats.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (s) { if (s) fill(s); else de.setAttribute("data-ab-stats", "0"); }, function () { de.setAttribute("data-ab-stats", "0"); });

  // ---- honest event labels from the app's own event settings ----
  function wall(iso) { var m = /^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(iso || ""); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN; }
  function label(els, text, cls) {
    els.forEach(function (el) { el.textContent = text; el.classList.remove("ab-status-preview", "ab-status-soon", "ab-status-ended"); if (cls) el.classList.add(cls); });
  }
  function events(C) {
    var now = Date.now(), ev = {};
    (C.events || []).forEach(function (e) { ev[e.id] = e; });
    var x = ev.xmas2026;
    if (x) {
      var s = x.local ? wall(x.start) : Date.parse(x.start), e = x.local ? wall(x.end) : Date.parse(x.end);
      var on = C.xmasPublic === true || (C.xmasPublic === "auto" && now >= s);
      var els = $$('[data-event-status="xmas2026"]');
      if (now >= e) { label(els, "Ended", "ab-status-ended"); $$('[data-event-until="xmas2026"]').forEach(function (u) { u.hidden = true; }); }
      else if (on && now >= s) label(els, "Live", "");
      else label(els, "Coming soon", "ab-status-soon");
    }
    var ny = ev.newyear2027;
    if (ny) {
      // the New Year event has no public switch yet: it is a preview for testers, whatever the date
      label($$('[data-event-status="newyear2027"]'), "Preview", "ab-status-preview");
      if (now >= Date.parse(ny.start)) $$('[data-event-opens="newyear2027"]').forEach(function (u) { u.hidden = true; });
    }
    var st = (C.subscription && C.subscription.stripe) || {};
    if (!(st.mode === "live" && st.priceId)) label($$("[data-plus-status]"), "Coming soon", "ab-status-soon");
    de.setAttribute("data-ab-events", "1");
  }
  var evLoaded = false;
  function loadEvents() {
    if (evLoaded) return; evLoaded = true;
    if (window.SL_EVENTS_CONFIG) { events(window.SL_EVENTS_CONFIG); return; }
    var sc = D.createElement("script"); sc.src = "events/config.js"; sc.async = true;
    sc.onload = function () { if (window.SL_EVENTS_CONFIG) events(window.SL_EVENTS_CONFIG); };
    sc.onerror = function () { de.setAttribute("data-ab-events", "0"); };
    D.head.appendChild(sc);
  }
  var evEls = $$("[data-event-status], [data-plus-status]");
  if (IO && evEls.length) {
    var eo = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { eo.disconnect(); loadEvents(); } }, { rootMargin: "600px 0px" });
    evEls.forEach(function (el) { eo.observe(el); });
  } else loadEvents();
})();
