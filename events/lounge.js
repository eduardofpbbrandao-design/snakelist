/* SnakeList events preview - the Midnight Observatory (New Year 2026-2027; preview key "newyear").
   A tab beside the Species Checklist (id tab-lounge, ?tab=lounge - the names of the earlier "Midnight Lounge" are kept
   so links keep working). Fetched by events/newyear.js only while the New Year preview is showing; nothing loads for
   anyone else. Its look: events/ny-observatory.css; the 3D world: events/ny-world.js (+ three.js from species/3d/),
   both fetched only when the Observatory (or the midnight moment) first opens.

   NY-rows (8 Dec 2026, Eduardo: "completely redesign the New Year preview ... not another event dashboard"):
     * a destination, not a panel: a moonlit terrace above a valley, in a stylized 3D look - the great clock, fireworks
       over the lake, the brass telescope, the Snake Pavilion, the domed observatory, party lights and ornaments.
     * a short cinematic entrance the first time per visit (Skip intro; none with reduce motion / Calm), then four
       viewpoints with smooth camera moves (the clock, the valley, the telescope, the pavilion); drag / swipe / arrow
       keys only look around a little. Every action is also a plain button (keyboard and screen readers).
     * the countdown sits over the scene (and on the clock itself): days, hours, minutes, seconds to midnight in Lisbon,
       worked out from one timestamp every tick, never below zero; at zero "HAPPY NEW YEAR 2027!".
     * a handful of activities: the snake ID challenge (photo boards), six golden snakes hidden on the terrace, the
       telescope quiz (newyear.js openQuiz), the featured species (openSpecies), and the medal collection. Nothing is
       counted or awarded in the preview before the event (EV.seasonal.noteNY checks the trusted time); preview finds
       live only for the visit (sessionStorage).
     * nothing pops up by itself: no sound unless switched on, no panel opens on its own, the entrance only plays when
       someone opens the Observatory.
   Its own memory: localStorage sl-ny-lounge { fw }; sessionStorage sl-ny-intro (entrance seen), sl-ny-charms-pv. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV || EV.pub || EV.lounge || !EV.newYear) return;
  var D = document, esc = EV.esc, NYX = EV.newYear, ic = NYX.icon;
  var KEY = "sl-ny-lounge", ST = EV.ls.get(KEY, null) || {}; if (ST.fw == null) ST.fw = true;
  function save() { EV.ls.set(KEY, ST); }
  var RM = function () { return EV.reducedMotion() || D.documentElement.classList.contains("sl-calm"); };
  var SRC = (D.currentScript && D.currentScript.src) || (((window.SL_EV && SL_EV.root) || "events/") + "lounge.js");
  var Q = SRC.indexOf("?") > 0 ? SRC.slice(SRC.indexOf("?")) : "";
  var L = { root: null, mode: null, obs: null, t: 0, view: "clock", borrowed: null };
  var MID = NYX.midnight();

  /* ---------------- its stylesheet ---------------- */
  (function () {
    if (D.getElementById("sl-nw-css")) return;
    var l = D.createElement("link"); l.rel = "stylesheet"; l.id = "sl-nw-css"; l.href = new URL("ny-observatory.css" + Q, SRC).href; (D.head || D.documentElement).appendChild(l);
  })();

  /* ---------------- what counts: the preview never records or awards anything ---------------- */
  function live() { return NYX.live(); }

  /* ---------------- the places (viewpoints) and what each one offers ---------------- */
  var PLACES = [
    { id: "clock", name: "The clock", icon: "clock" },
    { id: "valley", name: "The valley", icon: "spark" },
    { id: "telescope", name: "Telescope", icon: "telescope" },
    { id: "pavilion", name: "Pavilion", icon: "eye" }
  ];
  var PINS = { clock: "Countdown clock", telescope: "Telescope", species: "Featured snake", idboards: "Who’s that snake?", observatory: "The observatory" };

  /* ---------------- the snake ID challenge: five real photos from SnakeList, three names to choose from ----------------
     Facts checked against standard references (Reptile Database, IUCN species accounts). */
  var IDS = [
    { id: "ophiophagus-hannah", name: "King Cobra", fam: "Elapidae", fact: "The longest venomous snake in the world - adults can pass 4 metres. Its scientific name means “snake-eater”: it mostly hunts other snakes." },
    { id: "morelia-viridis", name: "Green Tree Python", fam: "Pythonidae", fact: "Babies hatch bright yellow or red and only turn green as they grow up." },
    { id: "bitis-gabonica", name: "Gaboon Viper", fam: "Viperidae", fact: "It has the longest fangs of any snake (up to about 5 cm), and its pattern hides it perfectly among fallen leaves." },
    { id: "pantherophis-guttatus", name: "Corn Snake", fam: "Colubridae", fact: "A harmless constrictor from the south-eastern United States that hunts rodents and other small animals." },
    { id: "corallus-caninus", name: "Emerald Tree Boa", fam: "Boidae", fact: "It looks very like the Green Tree Python but lives in South America - the two evolved the same look separately." },
    { id: "micrurus-fulvius", name: "Eastern Coral Snake", fam: "Elapidae", fact: "Its bright red, yellow and black rings warn predators that it is venomous." },
    { id: "python-regius", name: "Ball Python", fam: "Pythonidae", fact: "When it is frightened it curls into a tight ball with its head tucked safely inside." },
    { id: "dendroaspis-polylepis", name: "Black Mamba", fam: "Elapidae", fact: "It is named after the inky-black inside of its mouth - its body is grey to olive-brown." }
  ];
  function photo(id) {
    var P = window.SL_PHOTOS, it = P && P.items && P.items[id]; if (!it || typeof it[0] !== "number" || it[0] < 1) return null;
    return { src: String(P.path || "species-photos/p%d.jpg").replace("%d", it[0]), col: it[1] % P.cols, row: Math.floor(it[1] / P.cols), cols: P.cols, rows: P.rows, w: P.w, h: P.h, credit: it[2] || "" };
  }
  function photoCss(p) {
    return "background-image:url('" + esc(p.src) + "');background-size:" + (p.cols * 100) + "% " + (p.rows * 100) + "%;background-position:" + (p.cols > 1 ? p.col / (p.cols - 1) * 100 : 0) + "% " + (p.rows > 1 ? p.row / (p.rows - 1) * 100 : 0) + "%";
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function idPool() { return IDS.filter(function (x) { return !!photo(x.id); }); }
  function openID() {
    var pool = idPool(); if (pool.length < 3) return;
    var order = shuffle(pool).slice(0, Math.min(5, pool.length)), k = 0, right = 0;
    var d = EV.panel("ny-id", "Who’s that snake?", "", { cls: "sl-ev-t-newyear ny-dlg ny-dlg-wide" }), body = d.querySelector(".sl-ev-body");
    function q() {
      var x = order[k], p = photo(x.id), opts = shuffle([x].concat(shuffle(pool.filter(function (y) { return y.id !== x.id; })).slice(0, 2)));
      body.innerHTML = '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(live() ? "This challenge counts towards Snake Spotter." : NYX.counts()) + "</p>" +
        '<div class="nw-id"><figure class="nw-id-ph"><span role="img" aria-label="A photo of the mystery snake" style="' + photoCss(p) + '"></span>' + (p.credit ? "<figcaption>Photo: " + esc(p.credit) + "</figcaption>" : "") + "</figure>" +
        '<div class="nw-id-q"><p class="ny-k">Snake ' + (k + 1) + " of " + order.length + "</p><h3>Which snake is this?</h3>" +
        '<div class="ny-opts" role="group" aria-label="Answers">' + opts.map(function (o) { return '<button type="button" class="ny-opt" data-a="' + esc(o.id) + '">' + esc(o.name) + "</button>"; }).join("") + "</div>" +
        '<div class="ny-fact" aria-live="polite"></div></div></div>';
      try { body.querySelector(".ny-opt").focus({ preventScroll: true }); } catch (e) {}
    }
    function end() {
      var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("id") : false;
      body.innerHTML = '<div class="ny-done">' + EV.nyBadge("spotter", { size: 76, earned: counted }) + "<h3>" + right + " of " + order.length + " named</h3><p>" +
        esc(right === order.length ? "A perfect score - a true snake spotter." : "Every snake here is in the Species Checklist - try again any time.") + "</p>" +
        '<p class="ny-pv' + (counted ? " is-live" : "") + '">' + esc(counted ? "Challenge complete: this counts towards the Snake Spotter achievement." : "Preview: this challenge was not recorded. From 31 December 2026 finishing it earns Snake Spotter.") + "</p>" +
        '<div class="ny-row"><button type="button" class="ny-btn" data-again>' + ic("eye", 16) + "<span>Play again</span></button><button type=\"button\" class=\"ny-btn ny-primary\" data-close>Done</button></div></div>";
      body.querySelector("[data-again]").addEventListener("click", function () { order = shuffle(pool).slice(0, Math.min(5, pool.length)); k = 0; right = 0; q(); });
      body.querySelector("[data-close]").addEventListener("click", function () { d.close(); });
      paintBelow();
    }
    body.addEventListener("click", function (e) {
      var b = e.target.closest(".ny-opt"); if (!b || b.disabled) return;
      var x = order[k], okA = b.getAttribute("data-a") === x.id; if (okA) right++;
      [].forEach.call(body.querySelectorAll(".ny-opt"), function (o) { o.disabled = true; if (o.getAttribute("data-a") === x.id) o.classList.add("is-right"); else if (o === b) o.classList.add("is-wrong"); });
      var f = body.querySelector(".ny-fact");
      f.innerHTML = "<p><b>" + (okA ? "Yes - the " : "It’s the ") + esc(x.name) + "</b> <span>(" + esc(x.fam) + ").</span> " + esc(x.fact) + '</p><button type="button" class="ny-btn ny-primary" data-next>' + (k + 1 < order.length ? "Next snake" : "See your result") + ic("arrow", 16) + "</button>";
      var n = f.querySelector("[data-next]"); n.addEventListener("click", function () { k++; if (k < order.length) q(); else end(); });
      try { n.focus({ preventScroll: true }); } catch (e2) {}
    });
    q();
    return d;
  }

  /* ---------------- the golden snake hunt ----------------
     Six little golden snakes hidden on the terrace. In the preview a find lasts only for this visit; found during the
     event it is kept for good (EV.seasonal.noteNY("charm:<id>")). */
  var HUNT = ["c1", "c2", "c3", "c4", "c5", "c6"];
  var HINTS = { c1: "On the balustrade, near the telescope", c2: "At the foot of a lamp post by the pavilion", c3: "Inside the pavilion, beside the bell jar", c4: "On the step of the great clock", c5: "High on the observatory’s gold cornice", c6: "Between the balusters, looking over the valley" };
  function pvFound() { try { return JSON.parse(sessionStorage.getItem("sl-ny-charms-pv") || "{}") || {}; } catch (e) { return {}; } }
  function found() { var o = {}, pv = pvFound(), lv = EV.seasonal && EV.seasonal.nyCharms ? EV.seasonal.nyCharms() : {}; HUNT.forEach(function (k) { if (pv[k] || lv[k]) o[k] = 1; }); return o; }
  function nFound() { return Object.keys(found()).length; }
  function collect(id) {
    if (HUNT.indexOf(id) < 0 || found()[id]) return false;
    var counted = EV.seasonal && EV.seasonal.noteNY ? EV.seasonal.noteNY("charm:" + id) : false;
    if (!counted) { var pv = pvFound(); pv[id] = 1; try { sessionStorage.setItem("sl-ny-charms-pv", JSON.stringify(pv)); } catch (e) {} }
    if (L.obs) L.obs.collect(id);
    var n = nFound();
    toast(n >= HUNT.length ? "All six golden snakes found!" + (counted ? "" : " (Preview: not recorded.)") : "Golden snake " + n + " of 6 found" + (counted ? "" : " - preview, not recorded"));
    paintHud(); paintBelow();
    return true;
  }
  function huntPanel() {
    var f = found(), n = Object.keys(f).length;
    var d = EV.panel("ny-hunt", "The golden snake hunt",
      '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(live() ? "Each golden snake you find now is kept for good and counts towards Golden Snake Hunter." : NYX.counts() + " Finds in the preview last only for this visit.") + "</p>" +
      '<div class="nw-hunt-top">' + EV.nyBadge("hunter", { size: 64, earned: n >= 6 && live() }) + "<p><b>" + n + " of 6 found.</b> Six little golden snakes are hidden around the terrace. Look around from each viewpoint and tap one when you spot it.</p></div>" +
      '<ol class="nw-hunt">' + HUNT.map(function (k, i) { return '<li class="' + (f[k] ? "is-f" : "") + '"><span class="nw-hn">' + (f[k] ? ic("check", 14) : i + 1) + "</span><span>" + esc(f[k] ? HINTS[k] : "Hint: " + HINTS[k].toLowerCase()) + "</span></li>"; }).join("") + "</ol>",
      { cls: "sl-ev-t-newyear ny-dlg" });
    return d;
  }

  /* ---------------- the collection: the ten New Year medals ---------------- */
  var ST_TXT = { earned: "Earned", progress: "In progress", locked: "Not yet", coming: "From 31 Dec", gone: "Ended" };
  function medals() {
    var it = NYX.rewards(), by = {}; it.forEach(function (x) { by[x.id] = x; });
    return EV.cfg.achievements.filter(function (a) { return a.event === "newyear2027"; }).map(function (a) { return { a: a, x: by[a.id] || { status: "locked", have: 0, goal: a.goal } }; });
  }
  function collectionPanel() {
    var m = medals(), got = m.filter(function (x) { return x.x.status === "earned"; }).length;
    var d = EV.panel("ny-coll", "Your New Year collection",
      '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(NYX.counts()) + "</p>" +
      '<p class="ny-sub">' + got + " of " + m.length + " medals &middot; free for everyone &middot; kept for good once earned &middot; also in Achievements &rsaquo; New Year 2026&ndash;2027</p>" +
      '<ul class="nw-coll">' + m.map(function (r) {
        var a = r.a, x = r.x, n = Math.min(x.have || 0, a.goal);
        return '<li class="' + (x.status === "earned" ? "is-e" : "") + '">' + EV.nyBadge(a.badge, { size: 72, earned: x.status === "earned", label: a.reward }) +
          "<div><h3>" + esc(a.name) + '</h3><p class="nw-c-r">' + esc(a.reward) + "</p><p>" + esc(a.desc) + '</p><p class="nw-c-s"><span class="ny-bar" role="progressbar" aria-label="' + esc(a.name) + '" aria-valuemin="0" aria-valuemax="' + a.goal + '" aria-valuenow="' + n + '"><i style="width:' + Math.round(100 * n / a.goal) + '%"></i></span><b>' + esc(ST_TXT[x.status] || "") + "</b>" + (a.goal > 1 ? " &middot; " + n + " / " + a.goal : "") + "</p></div></li>";
      }).join("") + "</ul>",
      { cls: "sl-ev-t-newyear ny-dlg ny-dlg-wide" });
    return d;
  }

  /* ---------------- small notes over the scene (never a popup; they fade by themselves) ---------------- */
  var toastT = 0;
  function toast(msg) {
    if (!L.root) return; var t = L.root.querySelector(".nw-toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }

  /* ---------------- WebGL and the 3D world (fetched only when needed) ---------------- */
  var glOk = null;
  function canGL() {
    if (glOk != null) return glOk;
    try { var c = D.createElement("canvas"), g = window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")); glOk = !!g; var x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
    catch (e) { glOk = false; }
    if (/[?&]ny2d=1/.test(location.search)) glOk = false;
    return glOk;
  }
  var modP = null, tries = 0;
  function mod() {
    if (!modP) {
      var imp, r = tries++ ? (Q ? "&" : "?") + "r=" + tries : "";
      try { imp = new Function("u", "return import(u)"); } catch (e) { return Promise.reject(e); }
      modP = Promise.all([imp(new URL("../species/3d/three.module.min.js" + (r ? "?r=" + tries : ""), SRC).href), imp(new URL("ny-world.js" + Q + r, SRC).href)])
        .catch(function (e) { modP = null; throw e; });
    }
    return modP;
  }
  var obsP = null, parking = null;
  function lisParts(t) {
    try { if (!lisParts.f) lisParts.f = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); var o = {}; lisParts.f.formatToParts(new Date(t)).forEach(function (x) { o[x.type] = +x.value; }); o.ms = t % 1000; return o; }
    catch (e) { var dd = new Date(t); return { hour: dd.getUTCHours(), minute: dd.getUTCMinutes(), second: dd.getUTCSeconds(), ms: 0 }; }
  }
  function prep(host) {
    if (L.obs) return Promise.resolve(L.obs);
    if (!canGL()) return Promise.reject(new Error("no webgl"));
    if (!obsP) {
      if (!host) { parking = parking || D.createElement("div"); parking.style.cssText = "position:fixed;left:-10px;top:-10px;width:8px;height:8px;overflow:hidden;opacity:0;pointer-events:none"; if (!parking.isConnected) D.body.appendChild(parking); host = parking; }
      obsP = mod().then(function (r) {
        var o = r[1].create(r[0], { host: host, reducedMotion: RM, onBurst: function () { if (EV.nySound) EV.nySound.pop(); }, onFrame: frame, onLost: lost });
        L.obs = o; o.setFound(found()); timeTick(true); boards(o);
        return o;
      }).catch(function (e) { obsP = null; throw e; });
    }
    return obsP;
  }
  function lost() { if (L.obs) { try { L.obs.destroy(); } catch (e) {} L.obs = null; obsP = null; } glOk = false; if (L.root && !L.root.hidden) { L.mode = null; scene(); } }
  // the ID boards in the world show three of the challenge's photos (cut out of SnakeList's photo sheets)
  function boards(o) {
    var pool = idPool().slice(0, 3);
    pool.forEach(function (x, i) {
      var p = photo(x.id), img = new Image();
      img.onload = function () { try { var c = D.createElement("canvas"); c.width = 400; c.height = 300; var g = c.getContext("2d"); g.drawImage(img, p.col * img.width / p.cols, p.row * img.height / p.rows, img.width / p.cols, img.height / p.rows, 0, 0, 400, 300);
        g.fillStyle = "rgba(11,21,51,.78)"; g.fillRect(0, 238, 400, 62); g.fillStyle = "#E9C77E"; g.font = "700 34px Georgia, serif"; g.textAlign = "center"; g.fillText("?", 200, 282); o.setBoard(i, c); } catch (e) {} };
      img.src = p.src;
    });
  }

  /* ---------------- the shell ---------------- */
  function build() {
    if (L.root) return L.root;
    var r = D.createElement("section"); r.id = "sl-lounge"; r.className = "nw sl-ev-t-newyear"; r.hidden = true; r.setAttribute("aria-labelledby", "nw-title");
    r.innerHTML =
      '<div class="nw-stage" tabindex="0" aria-describedby="nw-help">' +
        '<div class="nw-scene"></div>' +
        '<div class="nw-veil" aria-hidden="true"><span class="nw-spin"></span><span>Opening the Observatory…</span></div>' +
        '<div class="nw-pins" aria-hidden="true"></div>' +
        '<div class="nw-hud">' +
          '<div class="nw-top"><div class="nw-tt"><p class="nw-k"><span class="nw-tagw"></span> New Year 2026&ndash;2027</p><h2 id="nw-title">The Midnight Observatory</h2></div>' +
            '<div class="nw-tools"><button type="button" class="nw-ib" data-x="snd" aria-pressed="false"></button><button type="button" class="nw-ib" data-x="full" aria-pressed="false"></button></div></div>' +
          '<div class="nw-cd" role="timer" aria-label="Time until midnight in Lisbon"></div>' +
          '<button type="button" class="nw-hunt-chip" data-x="hunt"></button>' +
          '<div class="nw-card" aria-live="polite"></div>' +
          '<nav class="nw-dock" aria-label="Viewpoints">' + PLACES.map(function (p) { return '<button type="button" class="nw-pl" data-go="' + p.id + '">' + ic(p.icon, 17) + "<span>" + esc(p.name) + "</span></button>"; }).join("") +
            '<button type="button" class="nw-pl nw-pl-c" data-x="coll">' + ic("award", 17) + "<span>Collection</span></button></nav>" +
        "</div>" +
        '<button type="button" class="nw-skip" data-x="skip">Skip intro</button>' +
        '<p class="nw-toast" role="status"></p>' +
      "</div>" +
      '<p id="nw-help" class="nw-help">Drag or swipe sideways to look around, or use the arrow keys. Tap the glowing things, or choose a viewpoint below.</p>' +
      '<div class="nw-below"></div>';
    L.root = r;
    var stage = r.querySelector(".nw-stage");
    r.addEventListener("click", function (e) {
      var b = e.target.closest("[data-go],[data-x],[data-a],[data-pin]"); if (!b || !r.contains(b)) return;
      if (b.hasAttribute("data-go")) return go(b.getAttribute("data-go"));
      if (b.hasAttribute("data-pin")) return use(b.getAttribute("data-pin"));
      var x = b.getAttribute("data-x") || b.getAttribute("data-a");
      act(x, b);
    });
    // look around: a horizontal drag turns (a vertical swipe still scrolls the page on phones); a short tap uses what it touches
    var pd = null;
    stage.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; pd = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId, moved: false }; });
    stage.addEventListener("pointermove", function (e) {
      if (L.obs && !pd && e.pointerType === "mouse") { var h = L.obs.pick(e.clientX, e.clientY); stage.classList.toggle("is-pt", !!h); }
      if (!pd || e.pointerId !== pd.id || !L.obs) return;
      var dx = e.clientX - pd.x, dy = e.clientY - pd.y; pd.x = e.clientX; pd.y = e.clientY;
      if (Math.abs(e.clientX - pd.sx) + Math.abs(e.clientY - pd.sy) > 6) pd.moved = true;
      if (pd.moved) L.obs.look(-dx * .0042, (e.pointerType === "mouse" || L.full ? -dy * .003 : 0));
    });
    function up(e) {
      if (!pd || e.pointerId !== pd.id) return; var p = pd; pd = null;
      if (!p.moved && L.obs && !L.obs.inIntro()) { var h = L.obs.pick(e.clientX, e.clientY); if (h) use(h.hot); }
    }
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", function () { pd = null; });
    stage.addEventListener("keydown", function (e) {
      if (!L.obs || e.target !== stage) return;
      var k = e.key, m = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] }[k];
      if (m) { e.preventDefault(); L.obs.look(m[0], m[1]); }
      if (k === "Escape" && L.full) { e.preventDefault(); setFull(false); }
    });
    D.addEventListener("keydown", function (e) { if (e.key === "Escape" && L.full && !D.querySelector("dialog[open]")) setFull(false); });
    return r;
  }
  function act(x, b) {
    if (x === "skip") { if (L.obs) L.obs.skipIntro(); return; }
    if (x === "snd") { var v = !EV.nySound.on(); EV.nySound.set(v); paintTools(); toast(v ? "Sound on: soft bells at midnight and distant fireworks" : "Sound off"); return; }
    if (x === "full") return setFull(!L.full);
    if (x === "hunt") return huntPanel();
    if (x === "coll") return collectionPanel();
    if (x === "id") return openID();
    if (x === "quiz") return NYX.openQuiz();
    if (x === "species") return NYX.openSpecies();
    if (x === "info") return NYX.openInfo();
    if (x === "review") return NYX.openReview();
    if (x === "midnight") return NYX.celebrate(true);
    if (x === "entrance") { if (L.obs) { L.root.classList.add("nw-intro"); L.obs.intro(introDone); } return; }
    if (x === "fw") { ST.fw = !ST.fw; save(); if (L.obs) L.obs.setShow(ST.fw); paintCard(); return; }
    if (x === "launch") { if (L.obs) { L.obs.launch(); setTimeout(function () { if (L.obs) L.obs.launch("serpent"); }, 450); } return; }
  }
  // something in the world was tapped (or its pin)
  function use(hot) {
    if (!hot) return;
    if (/^charm:/.test(hot)) { collect(hot.slice(6)); return; }
    var place = { clock: "clock", telescope: "telescope", species: "pavilion", idboards: "pavilion", observatory: "valley" }[hot];
    if (place && place !== L.view) { go(place); return; }
    if (hot === "telescope") NYX.openQuiz(); else if (hot === "species") NYX.openSpecies(); else if (hot === "idboards") openID(); else if (hot === "clock") NYX.openInfo();
  }
  function go(id) {
    L.view = id; if (L.obs) L.obs.goTo(id);
    [].forEach.call(L.root.querySelectorAll(".nw-pl[data-go]"), function (b) { var on = b.getAttribute("data-go") === id; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    // the valley: fireworks are the point of it, so they show there even if they were switched off elsewhere
    if (L.obs) L.obs.setShow(ST.fw || id === "valley");
    paintCard();
  }

  /* ---------------- the card of the viewpoint (one short line and its one or two actions) ---------------- */
  function done(stat) { var s = EV.seasonal && EV.seasonal.stats ? EV.seasonal.stats() : {}; return !!s[stat]; }
  function chk(on) { return on ? '<span class="nw-ok">' + ic("check", 13) + " done</span>" : ""; }
  function paintCard() {
    if (!L.root) return; var c = L.root.querySelector(".nw-card"), v = L.view, h = "", t = NYX.phase();
    var b = function (x, label, icn, primary) { return '<button type="button" class="ny-btn' + (primary ? " ny-primary" : "") + '" data-x="' + x + '">' + ic(icn, 16) + "<span>" + label + "</span></button>"; };
    if (v === "clock") h = "<h3>The midnight clock</h3><p>Counting down to midnight in Lisbon, when 2026 turns into 2027. The marquee above it changes year at the stroke of twelve.</p><div class=\"nw-acts\">" +
      b("midnight", t === "before" || t === "final" ? "Preview the midnight moment" : "Replay the midnight moment", "spark", true) + b("info", "Time zone", "globe") + "</div>";
    else if (v === "valley") h = "<h3>Fireworks over the lake</h3><p>Golden peonies, silver rings, willows and the SnakeList serpent firework, launched from beyond the lake.</p><div class=\"nw-acts\">" +
      b("launch", "Launch a firework", "spark", true) + b("fw", ST.fw ? "Calm sky" : "Fireworks on", ST.fw ? "moon" : "spark") + "</div>";
    else if (v === "telescope") h = "<h3>Star Serpents " + chk(done("nyQuiz")) + "</h3><p>Five snakes live in the night sky. Look through the brass telescope and name each constellation.</p><div class=\"nw-acts\">" + b("quiz", "Look through the telescope", "telescope", true) + "</div>";
    else if (v === "pavilion") h = "<h3>The Snake Pavilion</h3><p>Under the glass bell: this New Year’s featured snake. On the boards: five mystery snakes to name.</p><div class=\"nw-acts\">" +
      b("species", "Meet the featured snake", "eye", true) + b("id", "Who’s that snake?", "quiz") + "</div>";
    if (c._h !== h) { c._h = h; c.innerHTML = h; }
  }
  function paintTools() {
    if (!L.root) return; var s = L.root.querySelector('[data-x="snd"]'), f = L.root.querySelector('[data-x="full"]'), on = EV.nySound.on();
    s.setAttribute("aria-pressed", String(on)); s.innerHTML = ic(on ? "sound" : "mute", 17) + "<span>" + (on ? "Sound on" : "Sound off") + "</span>";
    f.setAttribute("aria-pressed", String(!!L.full)); f.innerHTML = (L.full ? ic("back", 17) + "<span>Exit full screen</span>" : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Full screen</span>');
  }
  function paintHud() {
    if (!L.root) return;
    var tg = L.root.querySelector(".nw-tagw"); if (tg) { var th = EV.nyTag ? EV.nyTag() : ""; if (tg._h !== th) { tg._h = th; tg.innerHTML = th; } }
    var n = nFound(), hc = L.root.querySelector(".nw-hunt-chip"), hh = '<span class="nw-gs" aria-hidden="true"></span><span>Golden snakes <b>' + n + " / 6</b></span>";
    if (hc._h !== hh) { hc._h = hh; hc.innerHTML = hh; hc.setAttribute("aria-label", "Golden snake hunt: " + n + " of 6 found"); }
  }
  // the countdown over the scene: days, hours, minutes, seconds (fixed-width digits), worked out from the timestamp
  function paintCd(left) {
    var c = L.root && L.root.querySelector(".nw-cd"); if (!c) return;
    var h;
    if (left > 0) {
      var s = Math.ceil(left / 1000), d = Math.floor(s / 86400), hr = Math.floor(s / 3600) % 24, mi = Math.floor(s / 60) % 60, se = s % 60;
      var cell = function (v, l) { return '<span class="nw-cc"><b>' + v + "</b><small>" + l + "</small></span>"; };
      h = '<p class="nw-cd-k">Countdown to 2027</p><div class="nw-cd-n">' + cell(d, d === 1 ? "day" : "days") + cell(String(hr).padStart(2, "0"), "hours") + cell(String(mi).padStart(2, "0"), "min") + cell(String(se).padStart(2, "0"), "sec") + "</div>" +
        '<p class="nw-cd-s">until midnight in Lisbon &middot; 1 January 2027</p>';
      c.setAttribute("aria-label", "Time until midnight in Lisbon: " + EV.clock.spokenMin(left));
    } else {
      h = '<p class="nw-cd-k">1 January 2027 &middot; Lisbon</p><p class="nw-hny">HAPPY NEW YEAR 2027!</p>';
      c.setAttribute("aria-label", "Happy New Year 2027!");
    }
    if (c._h !== h) { c._h = h; c.innerHTML = h; }
  }
  // the pins: small labels that float over the things you can use in this view (tappable; the dock is the keyboard way)
  var PIN_FOR = { clock: ["clock", "telescope", "species"], valley: ["observatory"], telescope: ["telescope"], pavilion: ["species", "idboards"] };
  function paintPins() {
    if (!L.obs || !L.root) return; var box = L.root.querySelector(".nw-pins"), show = PIN_FOR[L.view] || [], mk = L.obs.markers(), moving = L.obs.view().moving;
    mk.forEach(function (m) {
      var el = box.querySelector('[data-pin="' + m.id + '"]');
      if (!el) { el = D.createElement("button"); el.type = "button"; el.tabIndex = -1; el.className = "nw-pin"; el.setAttribute("data-pin", m.id); el.innerHTML = "<i></i><span>" + esc(PINS[m.id] || m.id) + "</span>"; box.appendChild(el); }
      var vis = !moving && m.vis && show.indexOf(m.id) >= 0 && !L.root.classList.contains("nw-intro");
      el.classList.toggle("on", vis); if (vis) el.style.transform = "translate(" + Math.round(m.x) + "px," + Math.round(m.y) + "px)";
    });
  }
  var fAt = 0;
  function frame() { var n = Date.now(); if (n - fAt < 90) return; fAt = n; paintPins(); }

  /* ---------------- under the stage: the preview line, the four activities and the medal row ---------------- */
  function paintBelow() {
    if (!L.root) return; var el = L.root.querySelector(".nw-below"), m = medals(), got = m.filter(function (x) { return x.x.status === "earned"; }).length;
    var acts = [
      ["id", "Who’s that snake?", "Name five snakes from their photos", done("nyId"), "eye"],
      ["hunt", "Golden snake hunt", nFound() + " of 6 found on the terrace", nFound() >= 6, "gem"],
      ["quiz", "Star Serpents", "The telescope quiz", done("nyQuiz"), "telescope"],
      ["species", "Featured snake", "The Gold-ringed Cat Snake", done("nySpecies"), "star"]
    ];
    var h = '<p class="ny-pv' + (live() ? " is-live" : "") + '">' + esc(NYX.counts()) + "</p>" +
      '<div class="nw-row"><section class="nw-todo" aria-labelledby="nw-todo-h"><h3 id="nw-todo-h">Tonight at the Observatory</h3><ul>' +
      acts.map(function (a) { return '<li><button type="button" class="nw-ta' + (a[3] ? " is-d" : "") + '" data-a="' + a[0] + '">' + ic(a[3] ? "check" : a[4], 17) + "<span><b>" + esc(a[1]) + "</b><small>" + esc(a[2]) + "</small></span></button></li>"; }).join("") + "</ul></section>" +
      '<section class="nw-shelf" aria-labelledby="nw-shelf-h"><h3 id="nw-shelf-h">Your New Year medals <small>' + got + " of " + m.length + '</small></h3><button type="button" class="nw-medals" data-x="coll" aria-label="Open your New Year collection: ' + got + " of " + m.length + ' medals earned">' +
      m.map(function (r) { return EV.nyBadge(r.a.badge, { size: 46, earned: r.x.status === "earned", label: r.a.reward }); }).join("") + "</button></section></div>";
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  /* ---------------- the scene: 3D where it can, a still picture of it where it can't ---------------- */
  function introDone() { if (L.root) { L.root.classList.remove("nw-intro"); paintCard(); } }
  function scene() {
    var r = L.root, st = r.querySelector(".nw-stage"), host = r.querySelector(".nw-scene");
    if (L.mode) return;
    if (!canGL()) { L.mode = "2d"; r.classList.add("nw-2d"); host.innerHTML = '<img class="nw-poster" alt="" src="' + new URL("ny/observatory-poster.jpg", SRC).href + '">'; r.querySelector(".nw-veil").hidden = true; return; }
    L.mode = "loading"; r.classList.add("nw-load");
    prep(host).then(function (o) {
      L.mode = "3d"; r.classList.remove("nw-load"); r.classList.add("nw-3d");
      if (!L.borrowed) { o.attach(host); o.pause(false); }
      var first = false; try { first = !sessionStorage.getItem("sl-ny-intro"); sessionStorage.setItem("sl-ny-intro", "1"); } catch (e) {}
      if (first && !RM() && !L.borrowed) { r.classList.add("nw-intro"); o.intro(introDone); } else o.goTo(L.view, true);
      o.setShow(ST.fw || L.view === "valley");
      timeTick(true);
    }, function () { L.mode = null; glOk = false; scene(); });
  }

  /* ---------------- time ---------------- */
  function timeTick(force) {
    var t = EV.time.display(), left = Math.max(0, MID - t);
    if (L.root && !L.root.hidden) { paintCd(left); paintHud(); if (force) paintBelow(); }
    // the midnight moment (live, preview or replay) shows the world AT midnight: the clock at twelve, the marquee 2027
    if (L.borrowed) { if (!L.bt) L.bt = Date.now(); t = MID + (Date.now() - L.bt); left = 0; if (!L.bti) L.bti = setInterval(function () { if (L.borrowed) timeTick(); else { clearInterval(L.bti); L.bti = 0; } }, 250); }
    if (L.obs) L.obs.setTime(left, lisParts(t));
  }

  /* ---------------- full screen: the page's own (the stage fills the window) ---------------- */
  function setFull(on) {
    if (!L.root) return; L.full = !!on; L.root.classList.toggle("nw-full", L.full); D.documentElement.classList.toggle("nw-noscroll", L.full);
    paintTools(); if (L.obs) L.obs.resize();
    if (L.full) try { L.root.querySelector(".nw-stage").focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------------- the tab ---------------- */
  var MOON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  function tabBtn() {
    var g = D.getElementById("tab-guide"); if (!g) return false;
    var b = D.getElementById("tab-lounge");
    if (!b) {
      b = D.createElement("button"); b.className = "tab-btn nl-tab"; b.id = "tab-lounge"; b.type = "button";
      b.innerHTML = MOON + " Midnight Observatory";
      b.addEventListener("click", function () { open(false); });
      g.parentNode.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest(".tab-btn"); if (t && t.id !== "tab-lounge") close(); });
      window.addEventListener("popstate", function () { var q = new URLSearchParams(location.search).get("tab"); if (q === "lounge" && NYX.active()) open(false); else close(); });
    }
    var after = D.getElementById("tab-cabin") || g;
    if (b.previousElementSibling !== after) after.parentNode.insertBefore(b, after.nextSibling);
    return true;
  }
  var io = null;
  function open(push) {
    if (!NYX.active()) return;
    var draw = function () { if (window.__introUnhide && (window.SL_INTRO_ON ? window.SL_INTRO_ON() : D.querySelector(".sl-root.intro-on")) && L.root && !L.root.hidden) try { window.__introUnhide(); } catch (e) {} };
    if (window.__introDone) setTimeout(draw, 0); else D.addEventListener("sl-intro-done", draw, { once: true });
    if (window.XM && XM.cabin && XM.cabin.close) XM.cabin.close();
    var r = build(), tabs = D.querySelector(".tabs"); if (!tabs) return;
    if (!r.isConnected || r.previousElementSibling !== tabs) tabs.parentNode.insertBefore(r, tabs.nextSibling);
    r.hidden = false; D.body.classList.add("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.add("nl-active"); b.setAttribute("aria-current", "page"); }
    if (push && new URLSearchParams(location.search).get("tab") !== "lounge") { var u = new URL(location.href); u.searchParams.set("tab", "lounge"); try { history.pushState({ slTab: "lounge" }, "", u.pathname + u.search + u.hash); } catch (e) {} }
    paintTools(); paintCard(); go(L.view); scene();
    if (L.obs) { L.obs.setFound(found()); if (!L.borrowed) { L.obs.attach(r.querySelector(".nw-scene")); L.obs.pause(false); } }
    timeTick(true);
    if (!L.t) L.t = setInterval(timeTick, 250);
    // rendering stops while the stage is scrolled out of sight
    if (!io && window.IntersectionObserver) { io = new IntersectionObserver(function (es) { var v = es[es.length - 1].isIntersecting; if (L.obs && !L.borrowed && L.root && !L.root.hidden) L.obs.pause(!v); }); io.observe(r.querySelector(".nw-stage")); }
    // visiting the Observatory during the event counts for Midnight Celebration (never in the preview before it)
    if (EV.seasonal && EV.seasonal.noteNY) EV.seasonal.noteNY("lounge");
    if (push && tabs) tabs.scrollIntoView({ block: "start", behavior: RM() ? "auto" : "smooth" });
  }
  function close() {
    if (!L.root || L.root.hidden) return;
    setFull(false); L.root.hidden = true; D.body.classList.remove("sl-lounge-on");
    var b = D.getElementById("tab-lounge"); if (b) { b.classList.remove("nl-active"); b.removeAttribute("aria-current"); }
    if (L.obs && !L.borrowed) { L.obs.skipIntro(); L.obs.pause(true); }
    clearInterval(L.t); L.t = 0;
    if (new URLSearchParams(location.search).get("tab") === "lounge") { var u = new URL(location.href); u.searchParams.delete("tab"); try { history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {} }
  }
  // the preview switched on / off, or the event over: the tab comes and goes with it
  function sync() {
    var a = NYX.active();
    if (a) { var n = 0; (function t() { if (!tabBtn() && n++ < 40) setTimeout(t, 250); else if (new URLSearchParams(location.search).get("tab") === "lounge" && (!L.root || L.root.hidden)) open(false); })(); }
    else { close(); var b = D.getElementById("tab-lounge"); if (b) b.remove(); if (L.root) { L.root.remove(); L.root = null; L.mode = null; } if (L.obs) { L.obs.destroy(); L.obs = null; obsP = null; } }
  }

  /* ---------------- the midnight moment in the real world (newyear.js celebrate()) ----------------
     stage(el) moves the 3D world into the celebration's window (made first if needed) and plays the finale over the
     valley; unstage() gives it back to the Observatory tab. Resolves to false where there is no 3D. */
  function stage(el) {
    if (!canGL()) return Promise.resolve(false);
    return prep(null).then(function (o) {
      if (!el.isConnected) return false;
      L.borrowed = el; L.bt = 0; o.skipIntro(); o.attach(el); o.pause(false); timeTick(true); o.finale(true);
      return true;
    }).catch(function () { return false; });
  }
  function unstage() {
    if (!L.borrowed || !L.obs) { L.borrowed = null; return; }
    L.borrowed = null; L.obs.finale(false);
    if (L.root && !L.root.hidden && L.mode === "3d") { L.obs.attach(L.root.querySelector(".nw-scene")); L.obs.goTo(L.view, true); L.obs.setShow(ST.fw || L.view === "valley"); }
    else { L.obs.pause(true); if (parking) L.obs.attach(parking); }
    timeTick(true);
  }
  EV.lounge = { open: open, close: close, sync: sync, info: NYX.openInfo, rewards: NYX.openRewards, collection: collectionPanel, hunt: huntPanel, idChallenge: openID, collect: collect, found: found,
    go: go, full: setFull, state: function () { return ST; }, can3d: canGL,
    prep: function () { return prep(null).then(function () { return true; }, function () { return false; }); }, stage: stage, unstage: unstage,
    mode: function () { return L.mode; }, obs: function () { return L.obs; }, ready: function () { return !!L.root && (L.mode === "3d" || L.mode === "2d"); },
    view: function () { if (L.mode === "3d" && L.obs) { var v = L.obs.view(); v.mode = "3d"; v.fw = !!ST.fw; v.place = L.view; return v; } return { mode: L.mode, place: L.view, fw: !!ST.fw }; } };
})();
