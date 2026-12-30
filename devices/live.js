// ==== DEVICES-P30 (30 Dec 2026) - "Watch a device", "Share what I'm seeing", chat, voice call, save contacts ====
// Eduardo (30 Dec): "there should be a button to link to a device near you to see whats happening on a device logged in with the
// same account ... share your account but you have to confirm you want to share the link ... its like a panel inside snakelist
// which you could full-screen and you could leave and it stays on your screen and you could move it around ... if you close it
// while having it as a small panel on the screen it stays on the tab of the thing to see". Then: "you could be calling them and
// talking with them and texting on a chat panel" and "you should be able to save someone youre talking with them to keep them".
//
// PREVIEW: loaded only by the head loader (sl-devices-p30-early) with ?devicespreview=1, a ?watch= link, or inside the mirror.
// Needs the Firestore rules of 30 Dec (firebase/firestore.rules "DEVICES-P30"; firebase/DEPLOY.md 3e). Until they are deployed
// every write is refused and the panel says so plainly.
//
// What is shared: the VIEW only - tab, open species, search text, scroll position, theme, screen size. Never the e-mail, the name
// of the account, places, notes, private sightings or the personal list (the watcher's mirror shows the watcher's OWN list).
// Child safety: contact only with people already connected by a confirmed share (link / code / same account) or a saved contact
// both sides agreed to; no directory, no search for people; the sharer can Stop (ends watching, chat and call) or Block & end.
(function () {
  "use strict";
  var W = window, D = document;
  if (W.SL_LIVE) return;
  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  var SS = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var reduce = W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, cls, fn, label) { var b = el("button", cls || "", text); b.type = "button"; if (label) b.setAttribute("aria-label", label); if (fn) b.addEventListener("click", fn); return b; }
  function ready(fn) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn); else fn(); }
  function rid(n) { var a = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "", r = new Uint32Array(n); crypto.getRandomValues(r); for (var i = 0; i < n; i++) s += a[r[i] % a.length]; return s; }
  function code6() { var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "", r = new Uint32Array(6); crypto.getRandomValues(r); for (var i = 0; i < 6; i++) s += a[r[i] % a.length]; return s; }

  // ======================================================================================== the mirror (inside the watch panel)
  if (W.SL_MIRROR) {
    var last = null, pending = null, applying = false;
    var css = el("style"); css.id = "sl-devices-p30-mirror-css";
    // nothing of the mirror's own reacts or pops up: it only shows what the sharer sees
    css.textContent = "html.sl-mirror .sl-pres-pill,html.sl-mirror .sl-present-pill,html.sl-mirror .slc-bar,html.sl-mirror #sl-toast{display:none!important}" +
      "html.sl-mirror,html.sl-mirror *{scroll-behavior:auto!important}";
    (D.head || D.documentElement).appendChild(css);
    var heroGone = function () { var h = D.getElementById("sl-hero"); return !h || h.hidden || W.__heroEntered; };
    var passHero = function (n) { if (heroGone()) { post({ t: "sl-live-mirror-ready" }); if (pending) apply(pending); return; } var c = D.getElementById("hero-cue"); if (c) c.click(); if (n < 80) setTimeout(function () { passHero(n + 1); }, 250); };
    function post(m) { try { parent.postMessage(m, location.origin); } catch (e) {} }
    function card(id) { var g = D.getElementById("grid"); return g && id ? g.querySelector('.card[data-id="' + (W.CSS && CSS.escape ? CSS.escape(id) : id) + '"]') : null; }
    function scrollTo(st) {
      var c = card(st.top);
      if (c && c.offsetParent !== null) { W.scrollTo(0, c.getBoundingClientRect().top + W.scrollY - 80); return; }
      var max = Math.max(0, D.documentElement.scrollHeight - innerHeight); if (typeof st.sf === "number") W.scrollTo(0, Math.round(st.sf * max));
    }
    function apply(st) {
      if (!heroGone()) { pending = st; return; }
      pending = null; var prev = last || {}; last = st; W.SL_MIRROR_LAST = st;
      var wait = 0;
      try { if (st.theme && W.SL_THEME && W.SL_THEME() !== st.theme && W.SL_SET_THEME) W.SL_SET_THEME(st.theme); } catch (e) {}
      var tb = st.tab && D.getElementById("tab-" + st.tab);
      if (tb && !tb.classList.contains("active")) { tb.click(); wait = 500; }
      var sb = D.getElementById("search");
      try { if (W.SL_MS) { var ch = String(st.chips || ""), cur = W.SL_MS.on() ? W.SL_MS.items().map(function (m) { return m.q; }).join(", ") : ""; if (ch !== cur) { W.SL_MS.clear(); if (ch) W.SL_MS.add(W.SL_MS.split(ch)); else W.SL_MS.setOn(false); wait = Math.max(wait, 450); } } } catch (e) {}
      if (sb && (st.q || "") !== sb.value && (st.tab || "guide") === "guide") { sb.value = st.q || ""; sb.dispatchEvent(new Event("input", { bubbles: true })); wait = Math.max(wait, 450); }
      var box = D.querySelector(".photo-lightbox.open");
      if (st.sp && (!box || prev.sp !== st.sp) && W.SL_openPhoto) {
        var c = card(st.sp), nm = c && c.querySelector(".card-name"), sc = c && c.querySelector(".card-sci");
        try { W.SL_openPhoto(st.sp, nm ? nm.textContent.trim() : "", sc ? sc.textContent.trim() : ""); } catch (e) {}
      } else if (!st.sp && box) { var x = box.querySelector(".pl-close"); if (x) x.click(); }
      setTimeout(function () { if (last === st) scrollTo(st); }, wait);
      if (wait) setTimeout(function () { if (last === st) scrollTo(st); }, wait + 700);
    }
    W.addEventListener("message", function (e) {
      if (e.origin !== location.origin || e.source !== parent || !e.data || e.data.t !== "sl-live-state") return;
      apply(e.data.st || {});
    });
    ready(function () { setTimeout(function () { passHero(0); }, 400); });
    W.SL_LIVE = { mirror: true };
    return;
  }

  // ======================================================================================== the page (sharer and watcher)
  var CSS_TXT = [
    "#sl-live-sheet .bm-card{max-width:460px}",
    "#sl-live-sheet .lv-txt{margin:6px 0 12px;font-size:14px;line-height:1.55;color:var(--text)}",
    "#sl-live-sheet .lv-small{font-size:12.5px;color:var(--text-muted);line-height:1.5;margin:6px 0}",
    "#sl-live-sheet label.lv-lab{display:block;font:600 13px 'Inter',sans-serif;margin:8px 0 4px}",
    ".lv-in{width:100%;box-sizing:border-box;font:14px 'Inter',sans-serif;padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface);color:var(--text)}",
    ".lv-in:focus-visible{outline:3px solid var(--focus-ring,#58b351);outline-offset:1px}",
    "#sl-live-sheet .lv-code{font:700 30px 'JetBrains Mono',monospace;letter-spacing:6px;color:var(--gold);text-align:center;margin:6px 0}",
    "#sl-live-sheet .lv-qr{display:flex;justify-content:center;margin:6px 0}#sl-live-sheet .lv-qr svg{width:168px;height:168px;background:#fff;border-radius:10px;padding:6px}",
    "#sl-live-sheet .lv-list{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}",
    "#sl-live-sheet .lv-list li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 11px;border:1px solid var(--border);border-radius:12px}",
    "#sl-live-sheet .lv-list li b{margin-right:auto;font:600 14px 'Inter',sans-serif}",
    ".lv-b{font:600 13px 'Inter',sans-serif;padding:7px 12px;border-radius:999px;cursor:pointer;border:1px solid var(--border);background:var(--surface);color:var(--text);display:inline-flex;align-items:center;gap:6px;min-height:34px}",
    ".lv-b:hover{background:var(--surface-hover)}.lv-b.lv-go{background:var(--gold-fill);border-color:var(--gold-fill);color:var(--on-fill)}",
    ".lv-b.lv-stop{background:#b6412c;border-color:#b6412c;color:#fff}.lv-b[aria-pressed=true]{border-color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold)}",
    ".lv-b:focus-visible,.lv-x:focus-visible{outline:3px solid var(--focus-ring,#58b351);outline-offset:2px}",
    ".lv-b[disabled]{opacity:.55;cursor:default}",
    // the floating panel (watching, or my own share's panel)
    ".lv-panel{position:fixed;z-index:95;display:flex;flex-direction:column;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.28);overflow:hidden;font-family:'Inter',sans-serif;touch-action:none}",
    ".lv-panel[hidden]{display:none}",
    ".lv-panel.lv-full{inset:0!important;width:auto!important;height:auto!important;border-radius:0;z-index:97}",
    ".lv-head{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-bottom:1px solid var(--border);cursor:grab;user-select:none;-webkit-user-select:none;flex:none}",
    ".lv-head:active{cursor:grabbing}.lv-panel.lv-full .lv-head{cursor:default;padding-top:calc(6px + env(safe-area-inset-top))}",
    ".lv-title{margin-right:auto;font:600 13.5px 'Inter',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;display:flex;align-items:center;gap:6px}",
    ".lv-dot{width:8px;height:8px;border-radius:50%;background:#3f9b44;flex:none}",
    ".lv-head .lv-b{padding:5px 10px;min-height:30px;font-size:12.5px;white-space:nowrap}",
    // a small panel on a phone keeps only its title, Full screen and Close (Chat / Call / Save are in the full view)
    "@media (max-width:600px){.lv-panel.lv-small .lv-callb,.lv-panel.lv-small .lv-saveb{display:none}.lv-panel.lv-small .lv-chatb:not(.lv-unread){display:none}.lv-panel.lv-small .lv-head{padding-left:10px}}",
    ".lv-x{width:32px;height:32px;border-radius:999px;border:1px solid var(--border);background:transparent;color:var(--text);font-size:18px;line-height:1;cursor:pointer;flex:none}",
    ".lv-x:hover{background:var(--surface-hover)}",
    ".lv-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}",
    ".lv-panel.lv-chat-on .lv-body{grid-template-rows:minmax(0,1fr) minmax(0,42%)}",
    "@media (min-width:760px){.lv-panel.lv-full.lv-chat-on .lv-body{grid-template-columns:minmax(0,1fr) 330px;grid-template-rows:minmax(0,1fr)}}",
    ".lv-panel:not(.lv-chat-on) .lv-chat,.lv-panel.lv-small .lv-chat{display:none}.lv-form[hidden],.lv-gate[hidden]{display:none}#sl-live-sheet{z-index:99}.lv-panel.lv-small.lv-chat-on .lv-body{grid-template-rows:minmax(0,1fr)}",
    ".lv-view{position:relative;overflow:hidden;background:var(--map-sea,#dfe9e1)}",
    ".lv-view iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;pointer-events:none;background:var(--bg,#fff)}",
    ".lv-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:14px;font-size:13.5px;color:var(--text-muted)}",
    ".lv-info{padding:12px 14px;overflow:auto;font-size:13.5px;line-height:1.5}",
    ".lv-info h3{margin:4px 0 6px;font:600 14px 'Inter',sans-serif}.lv-info ul{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px}",
    ".lv-info li{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.lv-info li b{margin-right:auto}",
    ".lv-chat{display:flex;flex-direction:column;min-height:0;border-top:1px solid var(--border)}",
    "@media (min-width:760px){.lv-panel.lv-full .lv-chat{border-top:0;border-left:1px solid var(--border)}}",
    ".lv-log{flex:1;min-height:0;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px}",
    ".lv-m{max-width:85%;padding:7px 10px;border-radius:12px;background:var(--surface-hover);font-size:13.5px;line-height:1.4;overflow-wrap:anywhere;white-space:pre-wrap}",
    ".lv-m small{display:block;font-size:11px;color:var(--text-muted);margin-bottom:2px}",
    ".lv-m.lv-me{align-self:flex-end;background:var(--gold-fill);color:var(--on-fill)}.lv-m.lv-me small{color:inherit;opacity:.8}",
    ".lv-note{font-size:12.5px;color:var(--text-muted);text-align:center;padding:4px}",
    ".lv-form{display:flex;gap:6px;padding:8px;border-top:1px solid var(--border);flex:none}.lv-form .lv-in{flex:1;min-width:0}",
    ".lv-call{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;border-bottom:1px solid var(--border);font-size:13px;flex:none}",
    ".lv-call[hidden]{display:none}.lv-call span{margin-right:auto}",
    ".lv-badge{min-width:18px;height:18px;border-radius:9px;background:#c2462f;color:#fff;font:700 11px/18px 'Inter',sans-serif;text-align:center;padding:0 5px}",
    ".lv-badge[hidden]{display:none}",
    // the small things that stay on screen: "Sharing - Stop" and "Watching - Open"
    ".lv-pill{position:fixed;z-index:94;left:12px;display:flex;align-items:center;gap:6px;padding:5px 6px 5px 12px;border-radius:999px;background:var(--surface);color:var(--text);border:1px solid var(--border);box-shadow:0 6px 18px rgba(0,0,0,.18);font:600 13px 'Inter',sans-serif;max-width:calc(100vw - 24px)}",
    ".lv-pill[hidden]{display:none}.lv-pill .lv-b{padding:4px 10px;min-height:30px;font-size:12.5px}",
    ".lv-pill .lv-lbl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px;min-width:0}",
    "#sl-live-sec .lv-row{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}",
    "@media (prefers-reduced-motion:no-preference){.lv-panel{transition:box-shadow .15s}}",
    "[data-sl-theme=dark] .lv-panel{box-shadow:0 14px 40px rgba(0,0,0,.5)}"
  ].join("\n");
  function addCss() { if (D.getElementById("sl-devices-p30-css")) return; var s = el("style"); s.id = "sl-devices-p30-css"; s.textContent = CSS_TXT; (D.head || D.documentElement).appendChild(s); }

  // ---------------------------------------------------------------- Firebase (the page's own SL_FB)
  var dbP = null;
  function db() { if (!dbP) dbP = new Promise(function (res, rej) { var n = 0; (function w() { if (W.SL_FB && W.SL_FB.load) W.SL_FB.load().then(res, rej); else if (n++ < 100) setTimeout(w, 200); else rej(new Error("unavailable")); })(); }).catch(function (e) { dbP = null; throw e; }); return dbP; }
  function me() { try { return W.SL_FB && W.SL_FB.user ? W.SL_FB.user() : null; } catch (e) { return null; } }
  function FV() { return W.firebase.firestore.FieldValue; }
  function TS(ms) { return W.firebase.firestore.Timestamp.fromMillis(ms); }
  function ms(t) { return t && t.toMillis ? t.toMillis() : 0; }
  var DEV = LS("sl-live-dev"); if (!DEV) { DEV = rid(16); LS("sl-live-dev", DEV); }
  function devName() {
    var u = navigator.userAgent || "", kind = /iPad|Tablet/.test(u) || (/Android/.test(u) && !/Mobile/.test(u)) ? "Tablet" : /Mobi|iPhone|Android/.test(u) ? "Phone" : "Computer";
    var br = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Firefox\//.test(u) ? "Firefox" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "Browser";
    return kind + " - " + br;
  }
  function myName() { return (LS("sl-live-name") || "").slice(0, 30); }
  function refused(e) { return e && (e.code === "permission-denied" || /permission|insufficient/i.test(String(e.message || ""))); }
  var NEEDS = "Watching and chat need a SnakeList update on our server first (new safety rules). It will work as soon as that is done.";
  function errText(e) { return refused(e) ? NEEDS : "That didn't work just now - please check the connection and try again."; }

  // ---------------------------------------------------------------- one sheet for questions (same look as Bookmarks)
  var sheet, sheetCard, sheetOpener = null;
  function buildSheet() {
    sheet = el("div", "bm-sheet"); sheet.id = "sl-live-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    sheetCard = el("div", "bm-card"); sheet.appendChild(sheetCard); D.body.appendChild(sheet);
    sheet.addEventListener("click", function (e) { if (e.target === sheet && !sheet.dataset.must) closeSheet(); });
    D.addEventListener("keydown", function (e) { if (e.key === "Escape" && sheet.classList.contains("open") && !sheet.dataset.must) closeSheet(); });
  }
  function openSheet(title, build, opt) {
    opt = opt || {};
    if (!sheet) buildSheet();
    sheetOpener = D.activeElement;
    sheetCard.textContent = "";
    var head = el("div", "bm-head"), h = el("h2", "", title); h.id = "sl-live-sheet-h"; head.appendChild(h);
    if (!opt.must) head.appendChild(btn("\u00d7", "bm-x", closeSheet, "Close"));
    sheetCard.appendChild(head); sheet.setAttribute("aria-labelledby", "sl-live-sheet-h");
    if (opt.must) sheet.dataset.must = "1"; else delete sheet.dataset.must;
    sheet.dataset.kind = opt.kind || "";
    build(sheetCard);
    sheet.classList.add("open");
    setTimeout(function () { var f = sheetCard.querySelector("input,.lv-go,button:not(.bm-x)") || sheetCard.querySelector("button"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function closeSheet() { if (!sheet) return; sheet.classList.remove("open"); delete sheet.dataset.must; sheet.dataset.kind = ""; if (sheetOpener && sheetOpener.focus) try { sheetOpener.focus({ preventScroll: true }); } catch (e) {} }
  function p(text, cls) { return el("p", cls || "lv-txt", text); }
  function acts() { var a = el("div", "bm-acts"); a.style.marginTop = "10px"; return a; }
  function nameField(parent) {
    var lab = el("label", "lv-lab", "Your name for watching and chat (only a first name or nickname)"), inp = el("input", "lv-in");
    inp.id = "sl-live-name"; lab.htmlFor = "sl-live-name"; inp.maxLength = 30; inp.autocomplete = "nickname"; inp.value = myName(); inp.placeholder = "e.g. Sam";
    parent.appendChild(lab); parent.appendChild(inp); return inp;
  }
  function info(title, text) { openSheet(title, function (c) { c.appendChild(p(text)); var a = acts(); a.appendChild(btn("OK", "lv-b lv-go", closeSheet)); c.appendChild(a); }, { kind: "info" }); }
  var toastT = null;
  function toast(t) {
    var x = D.getElementById("sl-live-toast");
    if (!x) { x = el("div", "lv-pill"); x.id = "sl-live-toast"; x.setAttribute("role", "status"); x.setAttribute("aria-live", "polite"); D.body.appendChild(x); }
    x.textContent = t; x.style.padding = "8px 14px"; x.hidden = false; place();
    clearTimeout(toastT); toastT = setTimeout(function () { x.hidden = true; place(); }, 4200);
  }
  function needSignIn(what) { info("Sign in first", what + " needs you to be signed in to SnakeList, so that only you can stop it. Sign in from the account button at the top, then try again."); }

  // ---------------------------------------------------------------- the view state the sharer publishes (nothing private)
  var lastPhoto = "";
  function hookPhoto() { var f = W.SL_openPhoto; if (f && !f.__lv) { var g = function (id) { lastPhoto = String(id || ""); return f.apply(this, arguments); }; g.__lv = 1; W.SL_openPhoto = g; } }
  function viewState() {
    hookPhoto();
    var st = {}, t = D.querySelector(".tabs .tab-btn.active");
    st.tab = t && t.id ? t.id.replace(/^tab-/, "").slice(0, 24) : "guide";
    var box = D.querySelector(".photo-lightbox.open"); st.sp = box && lastPhoto ? lastPhoto.slice(0, 80) : "";
    var sb = D.getElementById("search"); st.q = sb ? String(sb.value || "").slice(0, 200) : "";
    try { if (W.SL_MS && W.SL_MS.on()) st.chips = W.SL_MS.items().map(function (m) { return m.q; }).join(", ").slice(0, 400); } catch (e) {}
    var max = Math.max(1, D.documentElement.scrollHeight - innerHeight); st.sf = Math.round(Math.min(1, Math.max(0, W.scrollY / max)) * 10000) / 10000;
    st.top = "";
    var g = D.getElementById("grid");
    if (g && st.tab === "guide" && g.offsetParent !== null) {
      var y = 90, x = Math.min(innerWidth - 10, Math.max(10, g.getBoundingClientRect().left + 40)), e = D.elementFromPoint(x, y), c = e && e.closest && e.closest(".card");
      if (!c) { var cs = g.querySelectorAll(".card"); for (var i = 0; i < cs.length && i < 4000; i++) { var r = cs[i].getBoundingClientRect(); if (r.height && r.bottom > 80) { c = cs[i]; break; } } }
      if (c && c.dataset.id) st.top = String(c.dataset.id).slice(0, 80);
    }
    st.theme = W.SL_THEME ? W.SL_THEME() : "light";
    st.w = Math.round(innerWidth); st.h = Math.round(innerHeight);
    return st;
  }
  // a guard used by the tests too: only these keys can ever leave the page
  var STATE_KEYS = ["tab", "sp", "q", "chips", "sf", "top", "theme", "w", "h", "seq"];

  // ---------------------------------------------------------------- sharing (my own share)
  var share = null; // { id, code, kind, name, unsub: [], watchers: {}, last: "", lastAt: 0, seq: 0 }
  function askShare(kind, then) {
    var u = me(); if (!u) { needSignIn("Sharing what you see"); return; }
    openSheet("Share what I'm seeing?", function (c) {
      c.appendChild(p("Anyone with this link or code can watch what you see in SnakeList - your tab, species pages, search and scrolling - but can't change anything or see your email or password. Your own list, notes and sightings stay private. Share?"));
      var inp = nameField(c), msg = p("", "lv-small"); msg.setAttribute("role", "status"); c.appendChild(msg);
      var a = acts();
      a.appendChild(btn("Share", "lv-b lv-go", function () {
        var n = inp.value.trim(); if (!n) { msg.textContent = "Please type a first name or nickname first."; inp.focus(); return; }
        LS("sl-live-name", n.slice(0, 30)); this.disabled = true; msg.textContent = "Starting...";
        startShare(kind).then(function (s) { if (then) then(s); else showShareInfo(); }, function (e) { msg.textContent = errText(e); });
      }));
      a.appendChild(btn("Cancel", "lv-b", closeSheet)); c.appendChild(a);
    }, { kind: "confirm-share" });
  }
  function startShare(kind, device) {
    var u = me(); if (!u) return Promise.reject(new Error("signed out"));
    return db().then(function (d) {
      var id = rid(24), now = Date.now(), exp = TS(now + 2 * 3600 * 1000), st = viewState(), code = kind === "link" ? code6() : "";
      st.seq = 1;
      var doc = { uid: u.uid, name: myName() || "SnakeList friend", kind: kind, createdAt: FV().serverTimestamp(), expiresAt: exp, state: st, stateAt: FV().serverTimestamp() };
      if (device) doc.device = String(device).slice(0, 40);
      return d.collection("liveShares").doc(id).set(doc).then(function () {
        if (!code) return code;
        var tryCode = function (c, n) {
          return d.collection("liveCodes").doc(c).set({ uid: u.uid, shareId: id, expiresAt: exp }).then(function () { return c; }, function (e) { if (n < 3) return tryCode(code6(), n + 1); throw e; });
        };
        return tryCode(code, 0);
      }).then(function (c) {
        share = { id: id, code: c || "", kind: kind, name: doc.name, uid: u.uid, unsub: [], watchers: {}, last: JSON.stringify(st), lastAt: Date.now(), seq: 1, exp: now + 2 * 3600 * 1000 };
        SS("sl-live-share", JSON.stringify({ id: id, code: share.code, kind: kind, exp: share.exp }));
        shareListen(d); paintPill(); paintSettings();
        return share;
      });
    });
  }
  function shareListen(d) {
    var ref = d.collection("liveShares").doc(share.id), s = share;
    s.unsub.push(ref.collection("watchers").onSnapshot(function (q) {
      var w = {}; q.forEach(function (x) { w[x.id] = (x.data().name || "Someone").slice(0, 30); }); s.watchers = w; paintPill(); paintSharerPanel();
    }, function () {}));
    s.unsub.push(ref.onSnapshot(function (x) { if (!x.exists && share === s && !x.metadata.hasPendingWrites) endShareLocal("Sharing ended."); }, function () {}));
    chatBind(ref, "share");
    callBind(ref);
  }
  function publish() {
    if (!share || share.busy) return;
    if (Date.now() > share.exp) { stopShare("Sharing ended after 2 hours."); return; }
    var st = viewState(), j = JSON.stringify(st);
    if (j === share.last || Date.now() - share.lastAt < 700) return;
    share.busy = true; share.seq++; st.seq = share.seq;
    db().then(function (d) { return d.collection("liveShares").doc(share.id).update({ state: st, stateAt: FV().serverTimestamp() }); })
      .then(function () { if (share) { share.last = j; share.lastAt = Date.now(); share.busy = false; } W.SL_LIVE_WRITES = (W.SL_LIVE_WRITES || 0) + 1; },
        function () { if (share) { share.busy = false; share.lastAt = Date.now(); } });
  }
  setInterval(function () { if (share && !D.hidden) publish(); }, 350);
  function stopShare(why) {
    var s = share; if (!s) return Promise.resolve();
    return db().then(function (d) {
      var ref = d.collection("liveShares").doc(s.id), jobs = [];
      // the chat, the call and the list of watchers go with it: nothing is kept after a share ends
      ["chat", "watchers"].forEach(function (k) { jobs.push(ref.collection(k).get().then(function (q) { return Promise.all(q.docs.map(function (x) { return x.ref.delete().catch(function () {}); })); }, function () {})); });
      jobs.push(ref.collection("call").get().then(function (q) { return Promise.all(q.docs.map(function (x) { return x.ref.collection("ice").get().then(function (iq) { return Promise.all(iq.docs.map(function (y) { return y.ref.delete().catch(function () {}); })); }, function () {}).then(function () { return x.ref.delete().catch(function () {}); }); })); }, function () {}));
      if (s.code) jobs.push(d.collection("liveCodes").doc(s.code).delete().catch(function () {}));
      return Promise.all(jobs).then(function () { return ref.delete(); });
    }).catch(function () {}).then(function () { endShareLocal(why || "Sharing stopped."); });
  }
  function endShareLocal(why) {
    var s = share; if (!s) return; share = null; SS("sl-live-share", null);
    s.unsub.forEach(function (f) { try { f(); } catch (e) {} });
    hangUp(true); chatUnbind("share"); callUnbind(s.id);
    if (panels.share) { panels.share.destroy(); panels.share = null; }
    paintPill(); paintSettings(); if (why) toast(why);
  }
  function showShareInfo() {
    if (!share) return;
    var url = location.origin + location.pathname.replace(/[^/]*$/, "") + "?watch=" + share.id;
    openSheet("You are sharing", function (c) {
      c.appendChild(p("People can watch with this code or link for 2 hours, until you press Stop. They can't change anything."));
      if (share.code) { var cd = el("div", "lv-code", share.code); cd.setAttribute("aria-label", "Code " + share.code.split("").join(" ")); c.appendChild(cd); }
      var qr = el("div", "lv-qr"); qr.setAttribute("role", "img"); qr.setAttribute("aria-label", "QR code of the watch link"); c.appendChild(qr);
      loadQR().then(function (Q) { try { var q = Q(0, "M"); q.addData(url); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) {} }, function () {});
      var lk = el("input", "lv-in"); lk.readOnly = true; lk.value = url; lk.setAttribute("aria-label", "Watch link"); c.appendChild(lk);
      var a = acts();
      a.appendChild(btn("Copy link", "lv-b lv-go", function () { var b = this; try { navigator.clipboard.writeText(url).then(function () { b.textContent = "Copied"; }, function () { lk.select(); }); } catch (e) { lk.select(); } }));
      a.appendChild(btn("Open chat", "lv-b", function () { closeSheet(); openSharerPanel(); }));
      a.appendChild(btn("Stop sharing", "lv-b lv-stop", function () { closeSheet(); stopShare(); }));
      c.appendChild(a);
    }, { kind: "share-info" });
  }
  var qrP = null;
  function loadQR() { if (W.qrcode) return Promise.resolve(W.qrcode); if (!qrP) qrP = new Promise(function (res, rej) { var s = el("script"); s.src = "vendor/qrcode/qrcode.js"; s.onload = function () { res(W.qrcode); }; s.onerror = rej; D.head.appendChild(s); }); return qrP; }

  // ---------------------------------------------------------------- the floating panel
  var panels = { watch: null, share: null };
  function panelPosKey(kind) { return "sl-live-pos-" + kind; }
  function Panel(kind, title) {
    var P = { kind: kind, mode: "small", chat: false };
    var root = el("section", "lv-panel lv-small"); root.id = "sl-live-" + kind; root.setAttribute("role", "region"); root.setAttribute("aria-label", title);
    var head = el("div", "lv-head"), tt = el("div", "lv-title"), dot = el("span", "lv-dot"); dot.setAttribute("aria-hidden", "true");
    var tx = el("span", "", title); tt.appendChild(dot); tt.appendChild(tx); head.appendChild(tt);
    var bChat = btn("Chat", "lv-b lv-chatb", function () { P.setChat(!P.chat); }, "Chat"); var badge = el("span", "lv-badge", "0"); badge.hidden = true; bChat.appendChild(badge);
    bChat.setAttribute("aria-pressed", "false");
    var bCall = btn("Call", "lv-b lv-callb", function () { startCall(); }, "Voice call");
    var bSize = btn("Full screen", "lv-b lv-size", function () { P.setMode(P.mode === "full" ? "small" : "full"); });
    var bX = btn("\u00d7", "lv-x", function () { P.close(); }, kind === "watch" ? "Close the panel (keeps watching in the small Watching bar)" : "Close the panel (sharing goes on)");
    head.appendChild(bChat); head.appendChild(bCall); head.appendChild(bSize); head.appendChild(bX);
    var callBar = el("div", "lv-call"); callBar.hidden = true; callBar.setAttribute("role", "status"); callBar.setAttribute("aria-live", "polite");
    var body = el("div", "lv-body"), main = el("div", kind === "watch" ? "lv-view" : "lv-info"), chat = el("div", "lv-chat");
    body.appendChild(main); body.appendChild(chat);
    root.appendChild(head); root.appendChild(callBar); root.appendChild(body); D.body.appendChild(root);
    P.root = root; P.main = main; P.chatBox = chat; P.callBar = callBar; P.badge = badge; P.bCall = bCall; P.setTitle = function (t) { tx.textContent = t; root.setAttribute("aria-label", t); };
    P.head = head;
    var pos = null; try { pos = JSON.parse(SS(panelPosKey(kind)) || "null"); } catch (e) {}
    function size() { var ph = innerWidth < 600; return ph ? { w: Math.min(230, innerWidth - 24), h: 200 } : { w: 380, h: 290 }; }
    P.place = function () {
      if (P.mode !== "small" || root.hidden) return;
      var s = size(), bot = safeBottom();
      root.style.width = s.w + "px"; root.style.height = s.h + "px";
      var x = pos ? pos.x : innerWidth - s.w - 12, y = pos ? pos.y : innerHeight - bot - s.h;
      x = Math.max(8, Math.min(innerWidth - s.w - 8, x)); y = Math.max(8, Math.min(innerHeight - bot - s.h, y));
      root.style.left = x + "px"; root.style.top = y + "px"; root.style.right = "auto"; root.style.bottom = "auto";
      P.fit();
    };
    P.fit = function () { if (P.onFit) P.onFit(); };
    P.setMode = function (m) {
      P.mode = m; root.classList.toggle("lv-full", m === "full"); root.classList.toggle("lv-small", m === "small");
      bSize.textContent = m === "full" ? "Make small" : "Full screen";
      if (m === "full") { root.style.left = root.style.top = ""; } else P.place();
      SS("sl-live-mode-" + kind, m); setTimeout(P.fit, 30); place();
    };
    P.setChat = function (on) {
      if (on && P.mode === "small") P.setMode("full");
      P.chat = on; root.classList.toggle("lv-chat-on", on); bChat.setAttribute("aria-pressed", String(on));
      if (on) { badge.hidden = true; badge.textContent = "0"; bChat.classList.remove("lv-unread"); var i = chat.querySelector(".lv-form input"); if (i) setTimeout(function () { try { i.focus({ preventScroll: true }); } catch (e) {} }, 40); }
      setTimeout(P.fit, 30);
    };
    P.unread = function () { if (P.chat && P.mode === "full" && !root.hidden) return; badge.hidden = false; bChat.classList.add("lv-unread"); badge.textContent = String(Math.min(99, (+badge.textContent || 0) + 1)); };
    P.show = function () { root.hidden = false; P.setMode(P.mode); place(); };
    P.close = function () { root.hidden = true; if (P.onClose) P.onClose(); place(); };
    P.destroy = function () { root.remove(); place(); };
    // drag to move (small panel): pointer events, kept inside the screen, remembered for this tab
    var drag = null;
    head.addEventListener("pointerdown", function (e) {
      if (P.mode !== "small" || e.target.closest("button")) return;
      var r = root.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId }; try { head.setPointerCapture(e.pointerId); } catch (x) {}
      e.preventDefault();
    });
    head.addEventListener("pointermove", function (e) { if (!drag || e.pointerId !== drag.id) return; pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy }; P.place(); });
    var end = function (e) { if (!drag || (e && e.pointerId !== drag.id)) return; drag = null; var r = root.getBoundingClientRect(); pos = { x: Math.round(r.left), y: Math.round(r.top) }; SS(panelPosKey(kind), JSON.stringify(pos)); };
    head.addEventListener("pointerup", end); head.addEventListener("pointercancel", end);
    // keyboard: arrow keys move the small panel when its title bar has focus
    head.tabIndex = 0; head.setAttribute("aria-label", "Move the panel with the arrow keys");
    head.addEventListener("keydown", function (e) {
      if (P.mode !== "small" || e.target !== head) return; var k = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!k) return;
      e.preventDefault(); var r = root.getBoundingClientRect(); pos = { x: r.left + k[0], y: r.top + k[1] }; P.place(); SS(panelPosKey(kind), JSON.stringify(pos));
    });
    P.mode = SS("sl-live-mode-" + kind) === "full" ? "full" : "small";
    return P;
  }
  // what must never be covered at the bottom: the bottom tab bar (and the safe area)
  function safeBottom() {
    var b = D.getElementById("sl-bnav"), gap = 12;
    // (the bar slides in and out: it counts as soon as SnakeList decides to show it - html without sl-bnav-tabsvis - not only once it has arrived)
    if (b && !b.hidden && !D.documentElement.classList.contains("sl-bnav-tabsvis")) { var cs = getComputedStyle(b); if (cs.display !== "none" && b.offsetHeight) gap = Math.max(gap, b.offsetHeight + (parseFloat(cs.bottom) || 0) + 10); }
    return gap;
  }
  // the pill / Watching bar / toast stack above the bottom bar, left side; the small panels avoid them
  function place() {
    var bot = safeBottom(), y = bot;
    ["sl-live-pill", "sl-live-chip", "sl-live-toast"].forEach(function (id) { var x = D.getElementById(id); if (!x || x.hidden) return; x.style.bottom = y + "px"; y += x.offsetHeight + 8; });
    ["watch", "share"].forEach(function (k) { if (panels[k] && panels[k].mode === "small") panels[k].place(); });
  }
  var rq = 0;
  function placeSoon() { if (rq) return; rq = requestAnimationFrame(function () { rq = 0; place(); }); }
  W.addEventListener("scroll", placeSoon, { passive: true }); W.addEventListener("resize", placeSoon);
  setInterval(place, 1500);
  try { new MutationObserver(placeSoon).observe(D.documentElement, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}

  // ---------------------------------------------------------------- "Sharing - Stop" pill
  function paintPill() {
    var x = D.getElementById("sl-live-pill");
    if (!share) { if (x) x.hidden = true; place(); return; }
    if (!x) {
      x = el("div", "lv-pill"); x.id = "sl-live-pill"; x.setAttribute("role", "status");
      var l = el("span", "lv-lbl"); var dt = el("span", "lv-dot"); dt.setAttribute("aria-hidden", "true"); l.appendChild(dt); l.appendChild(el("span", "lv-ptx", "Sharing")); x.appendChild(l);
      x.appendChild(btn("Open", "lv-b lv-pop", function () { openSharerPanel(); }, "Open my sharing panel: chat, call, who is watching"));
      x.appendChild(btn("Stop", "lv-b lv-stop", function () { stopShare(); }, "Stop sharing"));
      D.body.appendChild(x);
    }
    var n = Object.keys(share.watchers || {}).length;
    x.querySelector(".lv-ptx").textContent = "Sharing" + (n ? " - " + n + " watching" : "");
    x.hidden = false; place();
  }

  // ---------------------------------------------------------------- my own share's panel ("what they are watching from you")
  var TABN = { guide: "Checklist", sightings: "Sightings", wish: "Want to see", follow: "Following", map: "Map", quiz: "Quiz", cam: "Cameras" };
  function openSharerPanel() {
    if (!share) return;
    if (!panels.share) { panels.share = Panel("share", "Sharing my screen"); panels.share.setMode("small"); chatMount("share", panels.share); }
    panels.share.show(); paintSharerPanel();
  }
  function paintSharerPanel() {
    var P = panels.share; if (!P || !share) return;
    var m = P.main; m.textContent = "";
    var st = viewState(), seeTxt = (TABN[st.tab] || st.tab) + (st.q ? " - searching \"" + st.q + "\"" : "");
    if (st.sp) { var c = D.querySelector('#grid .card[data-id="' + (W.CSS && CSS.escape ? CSS.escape(st.sp) : st.sp) + '"] .card-name'); seeTxt += " - " + (c ? c.textContent.trim() : "a species"); }
    m.appendChild(el("h3", "", "What they see from you"));
    m.appendChild(el("p", "lv-see", seeTxt));
    if (share.code) m.appendChild(el("p", "", "Code: " + share.code));
    m.appendChild(el("h3", "", "Watching now"));
    var ul = el("ul"), ids = Object.keys(share.watchers || {});
    if (!ids.length) ul.appendChild(el("li", "lv-note", "Nobody yet."));
    ids.forEach(function (uid) {
      var li = el("li"); li.appendChild(el("b", "", share.watchers[uid]));
      if (uid !== share.uid) {
        li.appendChild(btn("Save", "lv-b", function () { askSave(uid, share.watchers[uid], share.id); }, "Save " + share.watchers[uid] + " as a contact"));
        li.appendChild(btn("Block & end", "lv-b lv-stop", function () { blockAndEnd(uid, share.watchers[uid]); }, "Block " + share.watchers[uid] + " and end sharing"));
      }
      ul.appendChild(li);
    });
    m.appendChild(ul);
    var a = el("div", "lv-row"); a.appendChild(btn("Show code / link", "lv-b", showShareInfo)); a.appendChild(btn("Stop sharing", "lv-b lv-stop", function () { stopShare(); })); m.appendChild(a);
  }
  setInterval(function () { if (panels.share && !panels.share.root.hidden) { var s = panels.share.main.querySelector(".lv-see"), st = viewState(); if (s) { var t = (TABN[st.tab] || st.tab) + (st.q ? " - searching \"" + st.q + "\"" : ""); if (st.sp) t += " - a species page"; if (s.textContent.indexOf(t) !== 0) paintSharerPanel(); } } }, 1500);
  function blockAndEnd(uid, name) {
    var u = me(); if (!u) return;
    openSheet("Block " + name + "?", function (c) {
      c.appendChild(p(name + " will stop watching, sharing ends for everyone, and " + name + " can never ask to save you or start a chat with you again."));
      var a = acts();
      a.appendChild(btn("Block & end", "lv-b lv-stop", function () {
        closeSheet();
        db().then(function (d) { return d.collection("blocks").doc(u.uid).collection("people").doc(uid).set({ at: FV().serverTimestamp() }).then(function () { return removeContact(uid, true); }); }).catch(function () {})
          .then(function () { stopShare(name + " is blocked and sharing has ended."); });
      }));
      a.appendChild(btn("Cancel", "lv-b", closeSheet)); c.appendChild(a);
    }, { kind: "block" });
  }

  // ---------------------------------------------------------------- watching
  var watch = null; // { id, name, unsub: [], frame, ready, st, ownerUid }
  function openWatch(id, opt) {
    opt = opt || {};
    if (!/^[A-Za-z0-9]{20,40}$/.test(id || "")) { info("Can't watch", "That watch link isn't right."); return; }
    if (watch && watch.id === id) { panels.watch.show(); return; }
    if (watch) endWatch();
    var P = panels.watch = Panel("watch", "Watching");
    watch = { id: id, name: "", unsub: [], st: null, ready: false };
    SS("sl-live-watch", id);
    var msg = el("div", "lv-msg", "Connecting..."); P.main.appendChild(msg);
    var fr = el("iframe"); fr.setAttribute("aria-label", "Live view"); fr.tabIndex = -1; fr.setAttribute("scrolling", "no");
    fr.src = location.pathname + "?sl-mirror=1"; P.main.appendChild(fr); watch.frame = fr;
    P.onFit = function () {
      var st = watch && watch.st, vw = Math.max(320, Math.min(2560, (st && st.w) || 390)), vh = Math.max(320, Math.min(2000, (st && st.h) || 844));
      var r = P.main.getBoundingClientRect(); if (!r.width) return;
      var s = Math.min(r.width / vw, r.height / vh);
      fr.style.width = vw + "px"; fr.style.height = vh + "px"; fr.style.transform = "scale(" + s + ")";
      fr.style.left = Math.max(0, (r.width - vw * s) / 2) + "px"; fr.style.top = Math.max(0, (r.height - vh * s) / 2) + "px";
    };
    P.onClose = function () { paintChip(); };
    chatMount("watch", P);
    if (opt.mode) P.mode = opt.mode;
    P.show();
    if (opt.hidden) { P.root.hidden = true; paintChip(); }
    db().then(function (d) {
      var ref = d.collection("liveShares").doc(id), w = watch;
      w.unsub.push(ref.onSnapshot(function (x) {
        if (watch !== w) return;
        var v = x.exists ? x.data() : null;
        if (!v || ms(v.expiresAt) < Date.now()) { endWatch("The share has ended."); return; }
        w.name = String(v.name || "someone").slice(0, 30); w.ownerUid = v.uid;
        P.setTitle("Watching " + w.name + (v.kind === "device" && v.device ? " (" + v.device + ")" : ""));
        msg.textContent = w.ready ? "" : "Opening " + w.name + "'s view...";
        if (v.state) { var prevW = w.st && w.st.w, prevH = w.st && w.st.h; w.st = v.state; if (prevW !== v.state.w || prevH !== v.state.h) P.fit(); send(); }
        paintChip(); paintWatchExtras(); joinIfSignedIn(ref);
      }, function (e) { if (watch === w && w.st) { endWatch("The share has ended."); return; } if (watch === w) { msg.textContent = refused(e) ? "This share has ended, or watching needs a SnakeList update on our server first." : "Couldn't connect just now."; } }));
      chatBind(ref, "watch");
      callBind(ref);
    }, function () { msg.textContent = "Couldn't connect just now."; });
    W.addEventListener("message", onMirror);
    paintSettings();
  }
  function onMirror(e) {
    if (!watch || e.origin !== location.origin || !watch.frame || e.source !== watch.frame.contentWindow || !e.data) return;
    if (e.data.t === "sl-live-mirror-ready") { watch.ready = true; var m = panels.watch && panels.watch.main.querySelector(".lv-msg"); if (m) m.textContent = ""; if (m) m.hidden = true; send(); }
  }
  function send() { if (!watch || !watch.frame || !watch.st) return; try { watch.frame.contentWindow.postMessage({ t: "sl-live-state", st: watch.st }, location.origin); } catch (e) {} }
  function joinIfSignedIn(ref) {
    var u = me(), w = watch; if (!u || !w || w.joined || w.joining) return;
    if (w.ownerUid === u.uid) { w.joined = true; paintWatchExtras(); chatRefresh("watch"); callRefresh(); return; } // the same account: already allowed
    if (!myName()) { paintWatchExtras(); return; }
    w.joining = true;
    ref.collection("watchers").doc(u.uid).set({ name: myName(), at: FV().serverTimestamp() }).then(function () { w.joined = true; w.joining = false; paintWatchExtras(); chatRefresh("watch"); callRefresh(); },
      function (e) { w.joining = false; w.joinErr = errText(e); paintWatchExtras(); });
  }
  function paintWatchExtras() {
    var P = panels.watch; if (!P || !watch) return;
    var u = me(), save = P.head.querySelector(".lv-saveb");
    if (u && watch.ownerUid && watch.ownerUid !== u.uid && watch.joined) {
      if (!save) { save = btn("Save", "lv-b lv-saveb", function () { askSave(watch.ownerUid, watch.name, watch.id); }); P.head.insertBefore(save, P.head.querySelector(".lv-size")); }
      save.textContent = "Save " + watch.name; save.setAttribute("aria-label", "Save " + watch.name + " as a contact");
    } else if (save) save.remove();
    chatGate("watch");
  }
  function endWatch(why) {
    var w = watch; if (!w) return; watch = null; SS("sl-live-watch", null);
    w.unsub.forEach(function (f) { try { f(); } catch (e) {} });
    hangUp(true); chatUnbind("watch"); callUnbind(w.id);
    var u = me();
    if (u && w.joined && w.ownerUid !== u.uid) db().then(function (d) { return d.collection("liveShares").doc(w.id).collection("watchers").doc(u.uid).delete(); }).catch(function () {});
    W.removeEventListener("message", onMirror);
    if (panels.watch) { panels.watch.destroy(); panels.watch = null; }
    paintChip(); paintSettings(); if (why) toast(why);
  }
  // "if you close it while small it stays": the Watching bar (open again / end)
  function paintChip() {
    var x = D.getElementById("sl-live-chip"), show = watch && panels.watch && panels.watch.root.hidden;
    if (!show) { if (x) x.hidden = true; place(); return; }
    if (!x) {
      x = el("div", "lv-pill"); x.id = "sl-live-chip"; x.setAttribute("role", "status");
      var l = el("span", "lv-lbl"); var dt = el("span", "lv-dot"); dt.setAttribute("aria-hidden", "true"); l.appendChild(dt); l.appendChild(el("span", "lv-ctx", "Watching")); x.appendChild(l);
      x.appendChild(btn("Open", "lv-b lv-open", function () { if (panels.watch) { panels.watch.show(); paintChip(); } }, "Open the watching panel"));
      x.appendChild(btn("Full screen", "lv-b lv-fs", function () { if (panels.watch) { panels.watch.mode = "full"; panels.watch.show(); paintChip(); } }));
      x.appendChild(btn("End", "lv-b", function () { endWatch("You stopped watching."); }, "Stop watching"));
      D.body.appendChild(x);
    }
    x.querySelector(".lv-ctx").textContent = "Watching " + (watch.name || "");
    x.hidden = false; place();
  }

  // ---------------------------------------------------------------- chat (inside both panels; text only, shown with textContent)
  var chats = {}; // kind -> { ref, unsub, seen: {} , P }
  function chatMount(kind, P) {
    var c = chats[kind] || (chats[kind] = { seen: {} }); c.P = P;
    if (c.unsub) { try { c.unsub(); } catch (e) {} c.unsub = null; } c.seen = {}; // (messages that came before the panel existed are shown again)
    var box = P.chatBox; box.textContent = "";
    var log = el("div", "lv-log"); log.setAttribute("role", "log"); log.setAttribute("aria-live", "polite"); log.setAttribute("aria-label", "Chat messages");
    log.appendChild(el("div", "lv-note", "Messages disappear when sharing ends. Never share your address, school or passwords."));
    var gate = el("div", "lv-gate"); gate.style.padding = "8px";
    var f = el("form", "lv-form"), inp = el("input", "lv-in"); inp.maxLength = 500; inp.placeholder = "Write a message"; inp.setAttribute("aria-label", "Message"); inp.autocomplete = "off";
    f.appendChild(inp); f.appendChild(btn("Send", "lv-b lv-go")); f.querySelector("button").type = "submit";
    f.addEventListener("submit", function (e) { e.preventDefault(); chatSend(kind, inp); });
    box.appendChild(log); box.appendChild(gate); box.appendChild(f);
    c.log = log; c.form = f; c.gate = gate;
    chatGate(kind); chatRefresh(kind);
  }
  function chatGate(kind) {
    var c = chats[kind]; if (!c || !c.gate) return;
    var u = me(), g = c.gate;
    var can = kind === "share" ? !!share : !!(watch && watch.joined);
    var key = can ? "in" : !u ? "out" : watch && watch.joinErr ? "err" : !myName() ? "name" : "joining";
    c.form.hidden = !can; g.hidden = can;
    if (g.dataset.k === key) return; // (unchanged: never wipe what is being typed)
    g.dataset.k = key; g.textContent = "";
    if (can) return;
    if (!u) { g.appendChild(el("p", "lv-small", "Sign in to SnakeList to chat or call.")); return; }
    if (watch && watch.joinErr) { g.appendChild(el("p", "lv-small", watch.joinErr)); return; }
    if (!myName()) {
      var inp = el("input", "lv-in"); inp.maxLength = 30; inp.placeholder = "Your first name or nickname"; inp.setAttribute("aria-label", "Your name in the chat");
      g.appendChild(inp); var b = btn("Join chat", "lv-b lv-go", function () { var n = inp.value.trim(); if (!n) { inp.focus(); return; } LS("sl-live-name", n.slice(0, 30)); db().then(function (d) { joinIfSignedIn(d.collection("liveShares").doc(watch.id)); }); });
      b.style.marginTop = "6px"; g.appendChild(b); return;
    }
    g.appendChild(el("p", "lv-small", "Joining the chat..."));
  }
  function chatBind(ref, kind) {
    var c = chats[kind] || (chats[kind] = { seen: {} }); c.ref = ref; chatRefresh(kind);
  }
  function chatRefresh(kind) {
    var c = chats[kind]; if (!c || !c.ref || c.unsub) return;
    var can = kind === "share" ? !!share : !!(watch && watch.joined); if (!can) return;
    c.unsub = c.ref.collection("chat").onSnapshot(function (q) {
      var rows = q.docs.map(function (x) { var v = x.data({ serverTimestamps: "estimate" }); return { id: x.id, v: v, t: ms(v.at) || Date.now() }; }).sort(function (a, b) { return a.t - b.t; });
      rows.forEach(function (r) {
        if (c.seen[r.id]) return; c.seen[r.id] = 1;
        var u = me(), mine = r.v.dev === DEV || (!r.v.dev && u && r.v.from === u.uid);
        var m = el("div", "lv-m" + (mine ? " lv-me" : "")), who = el("small", "", mine ? "You" : String(r.v.name || "Someone").slice(0, 30));
        m.appendChild(who); m.appendChild(D.createTextNode(String(r.v.text || "").slice(0, 500)));
        if (c.log) { c.log.appendChild(m); c.log.scrollTop = c.log.scrollHeight; }
        if (!mine && c.P) c.P.unread();
        if (!mine && kind === "share" && !panels.share) { openSharerPanel(); return; } // a message for me: my panel opens (small)
      });
    }, function () { c.unsub = null; });
    chatGate(kind);
  }
  function chatUnbind(kind) { var c = chats[kind]; if (!c) return; if (c.unsub) try { c.unsub(); } catch (e) {} delete chats[kind]; }
  var lastSend = 0;
  function chatSend(kind, inp) {
    var c = chats[kind], u = me(), t = String(inp.value || "").trim().slice(0, 500);
    if (!c || !c.ref || !u || !t) return;
    if (Date.now() - lastSend < 700) return; lastSend = Date.now();
    inp.value = "";
    c.ref.collection("chat").add({ from: u.uid, dev: DEV, name: myName() || "Me", text: t, at: FV().serverTimestamp() }).catch(function (e) { inp.value = t; toast(errText(e)); });
  }

  // ---------------------------------------------------------------- voice call (WebRTC audio; signalling through Firestore)
  // Only a free public STUN server - no paid relay (TURN). Strict networks (some school / mobile networks) can't connect without
  // one: after 15 s the call says so and the chat goes on. The microphone starts only after Call / Answer is tapped.
  var ICE = [{ urls: "stun:stun.l.google.com:19302" }];
  var call = null; // { id, ref, pc, stream, role, unsub: [], timer, t0, muted, audio }
  var callRef = null, callUnsub = null;
  function curPanel() { if (share && !panels.share && callRef && callRef.id === share.id) openSharerPanel(); return share && panels.share ? panels.share : panels.watch; }
  function callBind(shareRef) { callUnbind(); callRef = shareRef; callRefresh(); }
  function callUnbind(id) { if (id && callRef && callRef.id !== id) return; if (callUnsub) try { callUnsub(); } catch (e) {} callUnsub = null; callRef = null; callBar(false); }
  function callRefresh() {
    if (!callRef || callUnsub) return;
    var can = share ? callRef.id === share.id : !!(watch && watch.joined && callRef.id === watch.id); if (!can) return;
    var myRef = callRef;
    callUnsub = myRef.collection("call").onSnapshot(function (q) {
      q.docChanges().forEach(function (ch) {
        var v = ch.doc.data(), id = ch.doc.id;
        if (ch.type === "removed") { if (call && call.id === id) hangUp(true, "The call ended."); return; }
        if (call && call.id === id) { onCallDoc(v); return; }
        if (!call && v.state === "ringing" && v.dev !== DEV && Date.now() - (ms(v.at) || Date.now()) < 60000) ring(ch.doc.ref, id, v);
      });
    }, function () { callUnsub = null; });
  }
  function callBar(html) {
    var P = curPanel(); if (!P) return null; var b = P.callBar; b.textContent = ""; b.hidden = !html; if (!html) return null;
    if (P.root.hidden) P.show();
    return b;
  }
  function needMic() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && W.RTCPeerConnection); }
  function startCall() {
    var u = me(), sref = callRef;
    if (call) return;
    if (!u || !sref || !(share || (watch && watch.joined))) { toast("Sign in and join the chat to call."); return; }
    if (!needMic()) { toast("This browser can't make calls."); return; }
    var b = callBar(true); b.appendChild(el("span", "", "Starting the call - allow the microphone...")); b.appendChild(btn("Cancel", "lv-b", function () { hangUp(); }));
    var id = rid(20), ref = sref.collection("call").doc(id);
    call = { id: id, ref: ref, role: "caller", unsub: [], pend: [] };
    var c = call;
    navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (stream) {
      if (call !== c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.stream = stream; var pc = c.pc = newPc(c);
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      return pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () {
        return ref.set({ from: u.uid, dev: DEV, name: myName() || "Me", offer: JSON.stringify(pc.localDescription), state: "ringing", at: FV().serverTimestamp() });
      }).then(function () {
        c.unsub.push(ref.onSnapshot(function (x) { if (x.exists) onCallDoc(x.data()); else if (call === c) hangUp(true, "The call ended."); }, function () {}));
        iceListen(c);
        var bb = callBar(true); bb.appendChild(el("span", "", "Calling... waiting for them to answer")); bb.appendChild(btn("Hang up", "lv-b lv-stop", function () { hangUp(); }));
        c.ringT = setTimeout(function () { if (call === c && !c.answered) hangUp(false, "No answer."); }, 45000);
      });
    }).catch(function (e) { if (call === c) hangUp(true, e && e.name === "NotAllowedError" ? "The microphone wasn't allowed, so the call didn't start." : errText(e)); });
  }
  function newPc(c) {
    var pc = new RTCPeerConnection({ iceServers: ICE });
    var u = me();
    pc.onicecandidate = function (e) { if (e.candidate && call === c) c.ref.collection("ice").add({ from: u.uid, dev: DEV, c: JSON.stringify(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate).slice(0, 2000) }).catch(function () {}); };
    pc.ontrack = function (e) {
      if (!c.audio) { c.audio = el("audio"); c.audio.autoplay = true; c.audio.volume = 0.7; c.audio.setAttribute("aria-hidden", "true"); D.body.appendChild(c.audio); }
      c.audio.srcObject = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
    };
    pc.onconnectionstatechange = function () {
      if (call !== c) return;
      if (pc.connectionState === "connected" && !c.t0) { c.t0 = Date.now(); clearTimeout(c.netT); paintLive(c); }
      if (pc.connectionState === "failed") hangUp(false, "Couldn't connect the call on this network - chat still works.");
    };
    return pc;
  }
  function iceListen(c) {
    c.unsub.push(c.ref.collection("ice").onSnapshot(function (q) {
      q.docChanges().forEach(function (ch) {
        if (ch.type !== "added") return; var v = ch.doc.data(); if (v.dev === DEV) return;
        var cand; try { cand = JSON.parse(v.c); } catch (e) { return; }
        if (c.pc && c.pc.remoteDescription) c.pc.addIceCandidate(cand).catch(function () {}); else c.pend.push(cand);
      });
    }, function () {}));
  }
  function flushIce(c) { var a = c.pend; c.pend = []; a.forEach(function (x) { c.pc.addIceCandidate(x).catch(function () {}); }); }
  function onCallDoc(v) {
    var c = call; if (!c) return;
    if (v.state === "declined") { hangUp(true, "They said no to the call."); return; }
    if (v.state === "ended") { hangUp(true, "The call ended."); return; }
    if (c.role === "caller" && v.state === "answered" && v.answer && !c.answered) {
      c.answered = true; clearTimeout(c.ringT);
      try { c.pc.setRemoteDescription(JSON.parse(v.answer)).then(function () { flushIce(c); }, function () {}); } catch (e) {}
      connecting(c);
    }
  }
  function connecting(c) {
    var b = callBar(true); if (b) { b.appendChild(el("span", "", "Connecting the call...")); b.appendChild(btn("Hang up", "lv-b lv-stop", function () { hangUp(); })); }
    c.netT = setTimeout(function () { if (call === c && !c.t0) hangUp(false, "Couldn't connect the call on this network - chat still works."); }, 15000);
  }
  function paintLive(c) {
    var b = callBar(true); if (!b) return;
    var s = el("span", "lv-ct", "In a call - 0:00"); b.appendChild(s);
    var mu = btn("Mute", "lv-b lv-mute", function () { c.muted = !c.muted; (c.stream ? c.stream.getAudioTracks() : []).forEach(function (t) { t.enabled = !c.muted; }); mu.textContent = c.muted ? "Unmute" : "Mute"; mu.setAttribute("aria-pressed", String(!!c.muted)); });
    mu.setAttribute("aria-pressed", "false"); b.appendChild(mu);
    b.appendChild(btn("Hang up", "lv-b lv-stop", function () { hangUp(); }));
    c.timer = setInterval(function () { var t = Math.floor((Date.now() - c.t0) / 1000); s.textContent = "In a call - " + Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }, 1000);
  }
  function ring(ref, id, v) {
    var b = callBar(true); if (!b) return;
    var nm = String(v.name || "Someone").slice(0, 30);
    b.appendChild(el("span", "", "Incoming call from " + nm));
    b.appendChild(btn("Answer", "lv-b lv-go lv-answer", function () { answer(ref, id, v); }));
    b.appendChild(btn("Decline", "lv-b lv-decline", function () { ref.update({ state: "declined", by: DEV }).catch(function () {}); callBar(false); }));
    var watchIt = ref.onSnapshot(function (x) { var d = x.exists ? x.data() : null; if (!d || d.state !== "ringing") { watchIt(); if (!call || call.id !== id) callBar(false); } }, function () {});
  }
  function answer(ref, id, v) {
    if (call) return; if (!needMic()) { toast("This browser can't make calls."); return; }
    var c = call = { id: id, ref: ref, role: "callee", unsub: [], pend: [] };
    var b = callBar(true); b.appendChild(el("span", "", "Answering - allow the microphone..."));
    navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (stream) {
      if (call !== c) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      c.stream = stream; var pc = c.pc = newPc(c);
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      iceListen(c);
      return pc.setRemoteDescription(JSON.parse(v.offer)).then(function () { flushIce(c); return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () {
        return ref.update({ answer: JSON.stringify(pc.localDescription), state: "answered", by: DEV });
      }).then(function () {
        c.answered = true;
        c.unsub.push(ref.onSnapshot(function (x) { if (x.exists) onCallDoc(x.data()); else if (call === c) hangUp(true, "The call ended."); }, function () {}));
        connecting(c);
      });
    }).catch(function (e) { if (call === c) hangUp(false, e && e.name === "NotAllowedError" ? "The microphone wasn't allowed." : errText(e)); });
  }
  // hang up: every microphone track is stopped (the browser's mic light goes off) and the connection closed
  function hangUp(quiet, why) {
    var c = call; if (!c) { if (why) toast(why); return; }
    call = null;
    clearTimeout(c.ringT); clearTimeout(c.netT); clearInterval(c.timer);
    c.unsub.forEach(function (f) { try { f(); } catch (e) {} });
    if (c.stream) c.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    if (c.pc) try { c.pc.close(); } catch (e) {}
    if (c.audio) { try { c.audio.srcObject = null; } catch (e) {} c.audio.remove(); }
    W.SL_LIVE_LAST_TRACKS = c.stream ? c.stream.getTracks() : [];
    if (!quiet && c.ref) c.ref.update({ state: "ended", by: DEV }).catch(function () {});
    callBar(false); if (why) toast(why);
  }

  // ---------------------------------------------------------------- save contact (mutual), contacts, block, invites
  function askSave(otherUid, otherName, shareId) {
    var u = me(); if (!u) { needSignIn("Saving a contact"); return; }
    openSheet("Save " + otherName + "?", function (c) {
      c.appendChild(p(otherName + " will be asked if they want to be saved too. Only if they say yes, you both appear in each other's Contacts, so you can start sharing or chatting again later."));
      var msg = p("", "lv-small"); msg.setAttribute("role", "status"); c.appendChild(msg);
      var a = acts();
      a.appendChild(btn("Ask " + otherName, "lv-b lv-go", function () {
        var b = this; b.disabled = true;
        db().then(function (d) { return d.collection("contactRequests").add({ from: u.uid, fromName: myName() || "SnakeList friend", to: otherUid, shareId: shareId, state: "ask", at: FV().serverTimestamp() }); })
          .then(function (r) { var pend = pendNames(); pend[r.id] = otherName; LS("sl-live-pend", JSON.stringify(pend)); msg.textContent = "Asked. You'll see when " + otherName + " answers."; setTimeout(closeSheet, 1400); },
            function (e) { b.disabled = false; msg.textContent = errText(e); });
      }));
      a.appendChild(btn("Cancel", "lv-b", closeSheet)); c.appendChild(a);
    }, { kind: "save" });
  }
  function pendNames() { try { return JSON.parse(LS("sl-live-pend") || "{}") || {}; } catch (e) { return {}; } }
  var inboxUid = null, inboxOff = [];
  function inbox() {
    var u = me(), want = u ? u.uid : null;
    if (want === inboxUid) return;
    inboxOff.forEach(function (f) { try { f(); } catch (e) {} }); inboxOff = []; inboxUid = want; if (!want) return;
    db().then(function (d) {
      if (inboxUid !== want) return;
      // someone asks to save me
      inboxOff.push(d.collection("contactRequests").where("to", "==", want).onSnapshot(function (q) {
        q.docChanges().forEach(function (ch) {
          var v = ch.doc.data(); if (ch.type === "removed" || v.state !== "ask") return;
          var nm = String(v.fromName || "Someone").slice(0, 30), ref = ch.doc.ref;
          queueAsk(function () {
            openSheet(nm + " wants to save you", function (c) {
              c.appendChild(p(nm + " wants to save you as a contact, so you can share and chat again later. Allow?"));
              var a = acts();
              a.appendChild(btn("Allow", "lv-b lv-go", function () {
                var bt = d.batch();
                bt.update(ref, { state: "yes" });
                bt.set(d.collection("contacts").doc(want).collection("people").doc(v.from), { name: nm, req: ref.id, at: FV().serverTimestamp() });
                bt.commit().then(function () { closeSheet(); toast(nm + " is saved in your Contacts."); }, function (e) { closeSheet(); toast(errText(e)); });
              }));
              a.appendChild(btn("No", "lv-b", function () { ref.update({ state: "no" }).catch(function () {}); closeSheet(); }));
              c.appendChild(a);
            }, { kind: "contact-ask", must: true });
          });
        });
      }, function () {}));
      // the answers to what I asked
      inboxOff.push(d.collection("contactRequests").where("from", "==", want).onSnapshot(function (q) {
        q.docChanges().forEach(function (ch) {
          var v = ch.doc.data(), ref = ch.doc.ref; if (ch.type === "removed") return;
          var pend = pendNames(), nm = pend[ref.id] || "They";
          if (v.state === "yes") {
            d.collection("contacts").doc(want).collection("people").doc(v.to).set({ name: String(nm).slice(0, 30), req: ref.id, at: FV().serverTimestamp() })
              .then(function () { return ref.delete(); }).then(function () { delete pend[ref.id]; LS("sl-live-pend", JSON.stringify(pend)); toast(nm + " said yes - saved in your Contacts."); paintContacts(); }, function () {});
          } else if (v.state === "no") { ref.delete().catch(function () {}); delete pend[ref.id]; LS("sl-live-pend", JSON.stringify(pend)); toast(nm + " didn't want to be saved."); }
        });
      }, function () {}));
      // a saved contact asks me to watch their share
      inboxOff.push(d.collection("liveInvites").where("to", "==", want).onSnapshot(function (q) {
        q.docChanges().forEach(function (ch) {
          var v = ch.doc.data(), ref = ch.doc.ref; if (ch.type === "removed" || v.state !== "ask") return;
          var nm = String(v.fromName || "A contact").slice(0, 30);
          queueAsk(function () {
            openSheet(nm + " wants to share", function (c) {
              c.appendChild(p(nm + " (one of your Contacts) wants to share their SnakeList screen and chat with you. Accept?"));
              var a = acts();
              a.appendChild(btn("Accept", "lv-b lv-go", function () { ref.update({ state: "yes" }).catch(function () {}); closeSheet(); openWatch(v.shareId); }));
              a.appendChild(btn("Decline", "lv-b", function () { ref.update({ state: "no" }).catch(function () {}); closeSheet(); }));
              c.appendChild(a);
            }, { kind: "invite-ask", must: true });
          });
        });
      }, function () {}));
      inboxOff.push(d.collection("liveInvites").where("from", "==", want).onSnapshot(function (q) {
        q.docChanges().forEach(function (ch) {
          var v = ch.doc.data(), ref = ch.doc.ref; if (ch.type === "removed") return;
          if (v.state === "yes") { ref.delete().catch(function () {}); toast("Your contact accepted - they are watching now."); openSharerPanel(); }
          else if (v.state === "no") { ref.delete().catch(function () {}); toast("Your contact said no this time."); }
        });
      }, function () {}));
      devices(d, want);
    }, function () {});
  }
  var askQ = [];
  function queueAsk(fn) { askQ.push(fn); (function next() { if (sheet && sheet.classList.contains("open") && sheet.dataset.must) { setTimeout(next, 800); return; } var f = askQ.shift(); if (f) f(); })(); }
  function contactsRef(d, uid) { return d.collection("contacts").doc(uid).collection("people"); }
  function openContacts() {
    var u = me(); if (!u) { needSignIn("Contacts"); return; }
    openSheet("Contacts", function (c) {
      c.appendChild(p("People you and they both agreed to save. You can start sharing with them again - they will be asked first.", "lv-small"));
      var ul = el("ul", "lv-list"); ul.id = "sl-live-contacts"; ul.appendChild(el("li", "lv-note", "Loading...")); c.appendChild(ul);
      paintContacts();
    }, { kind: "contacts" });
  }
  function paintContacts() {
    var ul = D.getElementById("sl-live-contacts"), u = me(); if (!ul || !u) return;
    db().then(function (d) { return contactsRef(d, u.uid).get(); }).then(function (q) {
      ul.textContent = "";
      if (q.empty) { ul.appendChild(el("li", "lv-note", "No contacts yet. While you share or watch, press Save to ask someone.")); return; }
      q.forEach(function (x) {
        var nm = String(x.data().name || "Contact").slice(0, 30), li = el("li"); li.appendChild(el("b", "", nm));
        li.appendChild(btn("Share & chat", "lv-b lv-go", function () { inviteContact(x.id, nm); }, "Start sharing and chat with " + nm));
        li.appendChild(btn("Remove", "lv-b", function () { removeContact(x.id).then(paintContacts); }, "Remove " + nm));
        li.appendChild(btn("Block", "lv-b lv-stop", function () { blockContact(x.id, nm); }, "Block " + nm));
        ul.appendChild(li);
      });
    }, function (e) { ul.textContent = ""; ul.appendChild(el("li", "lv-note", errText(e))); });
  }
  function removeContact(other, quiet) {
    var u = me(); if (!u) return Promise.resolve();
    return db().then(function (d) { return Promise.all([contactsRef(d, u.uid).doc(other).delete(), contactsRef(d, other).doc(u.uid).delete().catch(function () {})]); })
      .then(function () { if (!quiet) toast("Removed from Contacts (on both sides)."); }, function (e) { if (!quiet) toast(errText(e)); });
  }
  function blockContact(other, nm) {
    var u = me(); if (!u) return;
    db().then(function (d) { return d.collection("blocks").doc(u.uid).collection("people").doc(other).set({ at: FV().serverTimestamp() }); })
      .then(function () { return removeContact(other, true); }).then(function () { toast(nm + " is blocked. They can't ask you again."); paintContacts(); }, function (e) { toast(errText(e)); });
  }
  function inviteContact(other, nm) {
    var go = function () {
      db().then(function (d) { return d.collection("liveInvites").add({ from: me().uid, fromName: myName() || "SnakeList friend", to: other, shareId: share.id, state: "ask", at: FV().serverTimestamp() }); })
        .then(function () { closeSheet(); toast("Asked " + nm + ". Waiting for them to accept."); openSharerPanel(); }, function (e) { toast(errText(e)); });
    };
    if (share) go(); else askShare("contact", function () { go(); });
  }

  // ---------------------------------------------------------------- my devices (same account): presence + "wants to watch" requests
  var devOff = [], beatT = null;
  function devRef(d, uid) { return d.collection("devices").doc(uid).collection("open"); }
  function devices(d, uid) {
    var beat = function () { if (D.hidden || inboxUid !== uid) return; devRef(d, uid).doc(DEV).set({ name: devName(), at: FV().serverTimestamp() }).catch(function () {}); };
    beat(); clearInterval(beatT); beatT = setInterval(beat, 60000);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) beat(); });
    W.addEventListener("pagehide", function () { if (inboxUid === uid) devRef(d, uid).doc(DEV).delete().catch(function () {}); });
    inboxOff.push(devRef(d, uid).doc(DEV).collection("requests").onSnapshot(function (q) {
      q.docChanges().forEach(function (ch) {
        var v = ch.doc.data(), ref = ch.doc.ref; if (ch.type === "removed" || v.state !== "ask") return;
        var from = String(v.fromName || "Another device").slice(0, 40);
        queueAsk(function () {
          openSheet("Allow watching?", function (c) {
            c.appendChild(p("Your " + from + " wants to watch this screen. It will see your tab, species pages, search and scrolling until you press Stop. Allow?"));
            var a = acts();
            a.appendChild(btn("Allow", "lv-b lv-go", function () {
              closeSheet();
              if (!myName()) LS("sl-live-name", "My " + devName().split(" - ")[0]);
              (share ? Promise.resolve(share) : startShare("device", devName())).then(function (s) { return ref.update({ state: "yes", shareId: s.id }); }).catch(function (e) { toast(errText(e)); });
            }));
            a.appendChild(btn("No", "lv-b", function () { ref.update({ state: "no" }).catch(function () {}); closeSheet(); }));
            c.appendChild(a);
          }, { kind: "device-ask", must: true });
        });
      });
    }, function () {}));
  }
  function openDevices() {
    var u = me();
    openSheet("Watch another device", function (c) {
      if (u) {
        c.appendChild(p("Your devices open now (signed in to the same account). The other device will be asked to allow it.", "lv-small"));
        var ul = el("ul", "lv-list"); ul.id = "sl-live-devs"; ul.appendChild(el("li", "lv-note", "Looking...")); c.appendChild(ul);
        db().then(function (d) { return devRef(d, u.uid).get(); }).then(function (q) {
          ul.textContent = ""; var n = 0;
          q.forEach(function (x) {
            var v = x.data(); if (x.id === DEV || Date.now() - ms(v.at) > 3 * 60000) return; n++;
            var li = el("li"); li.appendChild(el("b", "", String(v.name || "Device").slice(0, 40)));
            li.appendChild(btn("Watch", "lv-b lv-go", function () { askDevice(x.id, String(v.name || "device")); }, "Watch " + (v.name || "this device")));
            ul.appendChild(li);
          });
          if (!n) ul.appendChild(el("li", "lv-note", "No other device is open right now. Open SnakeList on it (signed in, with the preview on) and try again."));
        }, function (e) { ul.textContent = ""; ul.appendChild(el("li", "lv-note", errText(e))); });
      } else c.appendChild(p("To pick one of your own devices, sign in on both. Or type the code shown on the other screen:", "lv-small"));
      codeEntry(c);
    }, { kind: "devices" });
  }
  function codeEntry(c) {
    var lab = el("label", "lv-lab", "Code from the other screen"), inp = el("input", "lv-in"); inp.id = "sl-live-code"; lab.htmlFor = "sl-live-code";
    inp.maxLength = 6; inp.autocapitalize = "characters"; inp.autocomplete = "off"; inp.placeholder = "ABC234"; inp.style.textTransform = "uppercase"; inp.style.letterSpacing = "3px";
    var msg = p("", "lv-small"); msg.setAttribute("role", "status");
    c.appendChild(lab); c.appendChild(inp); c.appendChild(msg);
    var a = acts();
    var go = function () {
      var cd = String(inp.value || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (cd.length !== 6) { msg.textContent = "The code has 6 letters and numbers."; return; }
      msg.textContent = "Looking...";
      db().then(function (d) { return d.collection("liveCodes").doc(cd).get(); }).then(function (x) {
        var v = x.exists ? x.data() : null; if (!v || ms(v.expiresAt) < Date.now()) { msg.textContent = "That code isn't open (it may have ended)."; return; }
        closeSheet(); openWatch(v.shareId);
      }, function (e) { msg.textContent = refused(e) ? "That code isn't open, or watching needs a SnakeList update on our server first." : errText(e); });
    };
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    a.appendChild(btn("Watch", "lv-b lv-go", go)); a.appendChild(btn("Cancel", "lv-b", closeSheet)); c.appendChild(a);
  }
  function askDevice(devId, name) {
    var u = me(); if (!u) return;
    var ul = D.getElementById("sl-live-devs"); if (ul) { ul.textContent = ""; ul.appendChild(el("li", "lv-note", "Asking your " + name + "... say Allow on it.")); }
    db().then(function (d) {
      var ref = devRef(d, u.uid).doc(devId).collection("requests").doc(rid(16));
      return ref.set({ from: DEV, fromName: devName(), state: "ask", at: FV().serverTimestamp() }).then(function () {
        var off = ref.onSnapshot(function (x) {
          var v = x.exists ? x.data() : null; if (!v) return;
          if (v.state === "yes" && v.shareId) { off(); ref.delete().catch(function () {}); closeSheet(); openWatch(v.shareId); }
          else if (v.state === "no") { off(); ref.delete().catch(function () {}); if (ul) { ul.textContent = ""; ul.appendChild(el("li", "lv-note", "Your " + name + " said no.")); } }
        }, function () {});
      });
    }).catch(function (e) { if (ul) { ul.textContent = ""; ul.appendChild(el("li", "lv-note", errText(e))); } });
  }

  // ---------------------------------------------------------------- Settings > Account > Watch & chat
  function paintSettings() {
    var pnl = D.getElementById("ssp-account"); if (!pnl) return;
    var sec = D.getElementById("sl-live-sec");
    if (!sec) {
      sec = el("section", "sl-sgrp"); sec.id = "sl-live-sec"; sec.setAttribute("data-section", "watch-chat");
      sec.appendChild(el("h3", "", "Watch & chat (preview)"));
      sec.appendChild(el("p", "sl-shint", "See what another of your devices is showing, or let someone watch what you see in SnakeList - only after you say yes. You can chat, call and save people you know."));
      var row = el("div", "lv-row lv-main");
      row.appendChild(btn("Share what I'm seeing", "sl-sbtn lv-share", function () { closeSettings(); if (share) showShareInfo(); else askShare("link"); }));
      row.appendChild(btn("Watch another device", "sl-sbtn lv-devs", function () { closeSettings(); openDevices(); }));
      row.appendChild(btn("Contacts", "sl-sbtn lv-contacts", function () { closeSettings(); openContacts(); }));
      sec.appendChild(row);
      var st = el("p", "sl-shint lv-st"); st.setAttribute("role", "status"); sec.appendChild(st);
      var row2 = el("div", "lv-row lv-now"); sec.appendChild(row2);
      pnl.appendChild(sec);
    }
    var s = sec.querySelector(".lv-st"), r2 = sec.querySelector(".lv-now"); r2.textContent = "";
    s.textContent = share ? "You are sharing now." : watch ? "You are watching " + (watch.name || "someone") + "." : me() ? "" : "Sign in to share, chat or save contacts. Watching with a code works without signing in.";
    if (share) { r2.appendChild(btn("Open my sharing panel", "sl-sbtn", function () { closeSettings(); openSharerPanel(); })); r2.appendChild(btn("Stop sharing", "sl-sbtn", function () { stopShare(); })); }
    if (watch) { r2.appendChild(btn("Open watching", "sl-sbtn", function () { closeSettings(); if (panels.watch) { panels.watch.mode = "full"; panels.watch.show(); paintChip(); } })); r2.appendChild(btn("Stop watching", "sl-sbtn", function () { endWatch("You stopped watching."); })); }
  }
  // the account box (sign-in page, under the signed-in account): one more line, "Watch & chat", opening the Settings section
  function acctEntry() {
    var box = D.querySelector(".g-accts"); if (!box || !me()) return;
    if (box.querySelector("#sl-live-acct")) return;
    var b = btn("Watch & chat (preview)", "g-add", function () { if (W.SL_OPEN_SETTINGS) { W.SL_OPEN_SETTINGS("account"); setTimeout(function () { var x = D.getElementById("sl-live-sec"); if (x) try { x.scrollIntoView({ block: "start" }); } catch (e) {} }, 80); } });
    b.id = "sl-live-acct"; box.appendChild(b);
  }
  function closeSettings() { var x = D.querySelector("#sl-settings .sl-aclose"), d = D.getElementById("sl-settings"); if (x && d && !d.hidden) x.click(); }

  // ---------------------------------------------------------------- start
  W.SL_LIVE = {
    keys: STATE_KEYS, viewState: viewState, askShare: askShare, startShare: startShare, stopShare: stopShare, showShareInfo: showShareInfo,
    openWatch: openWatch, endWatch: endWatch, openDevices: openDevices, openContacts: openContacts, openSharerPanel: openSharerPanel,
    startCall: startCall, hangUp: hangUp, askSave: askSave,
    get share() { return share ? { id: share.id, code: share.code, watchers: Object.assign({}, share.watchers) } : null; },
    get watch() { return watch ? { id: watch.id, name: watch.name, joined: !!watch.joined, st: watch.st } : null; },
    get call() { return call ? { id: call.id, role: call.role, live: !!call.t0, tracks: call.stream ? call.stream.getTracks().map(function (t) { return t.readyState; }) : [] } : null; },
    panel: function (k) { return panels[k] ? { mode: panels[k].mode, hidden: panels[k].root.hidden, chat: panels[k].chat } : null; }
  };
  ready(function () {
    addCss();
    D.addEventListener("sl-settings-open", paintSettings); paintSettings();
    var ab = D.querySelector(".g-accts"); if (ab) try { new MutationObserver(acctEntry).observe(ab, { childList: true }); } catch (e) {}
    D.addEventListener("sl-account-changed", function () { setTimeout(acctEntry, 50); }); acctEntry();
    setInterval(function () { inbox(); paintSettings(); chatGate("watch"); if (watch && !watch.joined && me()) db().then(function (d) { if (watch) joinIfSignedIn(d.collection("liveShares").doc(watch.id)); }); }, 2000);
    var m = /[?&]watch=([A-Za-z0-9]{20,40})/.exec(location.search), keep = SS("sl-live-watch");
    if (m) { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {} openWatch(m[1]); }
    else if (keep) openWatch(keep, { hidden: true });
    // a reload while sharing (same tab): the share goes on
    var sv = null; try { sv = JSON.parse(SS("sl-live-share") || "null"); } catch (e) {}
    if (sv && sv.exp > Date.now()) {
      var n = 0; (function w() { var u = me(); if (u) { share = { id: sv.id, code: sv.code, kind: sv.kind, uid: u.uid, unsub: [], watchers: {}, last: "", lastAt: 0, seq: 100, exp: sv.exp }; db().then(function (d) { shareListen(d); paintPill(); }); } else if (n++ < 30) setTimeout(w, 500); else SS("sl-live-share", null); })();
    }
  });
})();
