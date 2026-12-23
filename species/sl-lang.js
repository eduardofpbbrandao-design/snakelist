/* D23B-LANG / D23B-LANGKEEP (lang-p23, 23 Dec 2026). The language picked in SnakeList, on every other page too.
   Eduardo: "A visitor should be able to switch from English to Portuguese, open a species, refresh the page, and continue browsing
   without anything breaking." The app (snakelist-synced.html, the language menu) keeps the choice in ONE place: localStorage
   "sl-lang" (no key = English). This script - copied into species/sl-fx.js, sp.js and country.js by build_species.py and written
   on its own as species/sl-lang.js for the pages that load none of them (404, All about snakes, Christmas, Donate) - reads it on
   every page and has Google Translate show the page in that language, exactly as the app does. It never changes the language
   itself (only the menu in the app does), and with English (no key) it does nothing but tidy a stale googtrans cookie.
   Scientific names (and the SnakeList name) are marked translate="no" on every page, in every language, so neither Google
   Translate nor a browser's own translator can rewrite them - names on screen never feed a link (D23B-404). */
(function () {
  if (window.__slLangPages) return; window.__slLangPages = 1;
  if (window.SL_LANG && window.SL_LANG.menu) return; // the app has its own (the language menu)
  var D = document, L = null;
  try { L = localStorage.getItem("sl-lang"); } catch (e) {}
  if (L === "auto" || L === "en") L = null;
  if (L && !/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(L)) L = null;
  // scientific names: <i> holding a genus / binomial / trinomial, the pages' own scientific-name classes
  var SCI = /^\s*[A-Z][a-z]+(\s+(\(?[a-z][a-z-]+\)?|[a-z]+\.))?(\s+[a-z][a-z-]+){0,2}\s*$/;
  var SEL = ".sci, .sp-sci, .fg-rn, .sg-sci, .sg2-sci, .card-sci, .cy-sci, .sl-sci, [lang=la], .sl-wordmark, .sl-brand";
  function mark(el) { if (el.getAttribute("translate") !== "no") { el.setAttribute("translate", "no"); el.classList.add("notranslate"); } }
  function keepIn(root) {
    if (!root || root.nodeType !== 1) return;
    if ((root.tagName === "I" || root.tagName === "EM") && SCI.test(root.textContent)) mark(root);
    else if (root.matches && root.matches(SEL)) mark(root);
    var a = root.querySelectorAll("i, em"), i;
    for (i = 0; i < a.length; i++) if (SCI.test(a[i].textContent)) mark(a[i]);
    a = root.querySelectorAll(SEL); for (i = 0; i < a.length; i++) mark(a[i]);
  }
  function setCookie(v) {
    var host = location.hostname, parts = host.split("."), dom = parts.length > 1 && !/^[\d.]+$/.test(host) ? "." + parts.slice(-2).join(".") : "";
    var exp = v ? "" : "; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    D.cookie = "googtrans=" + (v || "") + "; path=/" + exp;
    if (dom) D.cookie = "googtrans=" + (v || "") + "; path=/; domain=" + dom + exp;
  }
  function apply(tries) {
    var sel = D.querySelector("#gt-host select.goog-te-combo, select.goog-te-combo");
    if (!sel || sel.options.length < 2) { if ((tries || 0) < 60) setTimeout(function () { apply((tries || 0) + 1); }, 250); return; }
    if (sel.value !== L) { sel.value = L; sel.dispatchEvent(new Event("change")); }
    if ((tries || 0) < 100) setTimeout(function () { if (!/\btranslated-/.test(D.documentElement.className)) apply(100 + (tries || 0)); }, 2500);
  }
  function start() {
    keepIn(D.body);
    if (window.MutationObserver) {
      var q = [], t = 0;
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1 && n.tagName !== "FONT") q.push(n); }
        if (q.length && !t) t = setTimeout(function () { var x = q; q = []; t = 0; x.forEach(keepIn); }, 0);
      }).observe(D.body, { childList: true, subtree: true });
    }
    if (!L) { if (/(^|;\s*)googtrans=/.test(D.cookie)) setCookie(null); return; }
    if (window.claude && window.claude.use) return; // (the claude.ai copy can't load Google Translate)
    D.documentElement.setAttribute("data-sl-lang", L);
    var st = D.createElement("style");
    st.textContent = "body>.skiptranslate,iframe.skiptranslate,.goog-te-banner-frame,#goog-gt-tt,.goog-te-balloon-frame,.VIpgJd-ZVi9od-ORHb-OEVmcd,.VIpgJd-ZVi9od-aZ2wEe-wOHMyf{display:none!important}" +
      "body{top:0!important}font[style]{background:none!important;box-shadow:none!important}#gt-host{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden}";
    D.head.appendChild(st);
    setCookie("/en/" + L);
    var host = D.getElementById("gt-host") || D.body.appendChild(Object.assign(D.createElement("div"), { id: "gt-host" }));
    window.slGTInit = function () { try { new google.translate.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "gt-host"); } catch (e) {} apply(0); };
    var sc = D.createElement("script"); sc.src = "https://translate.google.com/translate_a/element.js?cb=slGTInit"; sc.async = true; D.head.appendChild(sc);
  }
  if (D.body) start(); else D.addEventListener("DOMContentLoaded", start);
})();

(function () { if (document.getElementById('sl-lang-p23-css')) return; var s = document.createElement('style'); s.id = 'sl-lang-p23-css'; s.textContent = "#grid .card-bottom .map-btn, #grid .card-bottom .seen-btn { overflow: hidden; }\n#grid .card-bottom .seen-btn { grid-template-columns: minmax(0, 1fr); }\n#grid .card-bottom .seen-btn > .lbl-mark, #grid .card-bottom .seen-btn > .lbl-seen { min-width: 0; max-width: 100%; justify-self: stretch; overflow: hidden; justify-content: safe center; }\n.sl-ll-t { display: block; min-width: 0; max-width: 100%; overflow: hidden; white-space: nowrap; }\n.sl-ll-fade { justify-content: flex-start !important; text-align: start;\n  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); mask-image: linear-gradient(to right, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); }\n\nhtml.translated-rtl .sl-ll-t, html.translated-rtl .sl-ll-fade, html.translated-rtl #grid .card-bottom .seen-btn > span { direction: rtl; }\nhtml.translated-rtl .sl-ll-fade, [dir=\"rtl\"] .sl-ll-fade {\n  -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); mask-image: linear-gradient(to left, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); }"; (document.head || document.documentElement).appendChild(s); })();
(function () {
  if (window.__slFit) return; window.__slFit = 1;
  var D = document, W = window;
  // compact one-line controls: the card's See more info / Mark seen (app); the species pages' card buttons
  var SEL = "#grid .card-bottom .map-btn, #grid .card-bottom .seen-btn > .lbl-mark, #grid .card-bottom .seen-btn > .lbl-seen, .sl-cb";
  function plain(el) { var cs = getComputedStyle(el); return cs.backgroundImage === "none" && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) && !parseFloat(cs.borderLeftWidth) && !parseFloat(cs.borderRightWidth); }
  function fit(el) {
    if (!el.isConnected || !el.offsetWidth) return;
    var tgt = el.classList.contains("sl-ll-t") ? el : el.querySelector(":scope > .sl-ll-t") || el;
    var over = tgt.scrollWidth - tgt.clientWidth > 1;
    if (over && tgt === el && !plain(el)) {
      // a button with its own border/background: the words go in a span, so only they fade (never the button's edge)
      var sp = D.createElement("span"); sp.className = "sl-ll-t";
      [].slice.call(el.childNodes).forEach(function (n) { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(svg|img|i)$/i.test(n.tagName) && !(n.classList && n.classList.contains("ic")))) sp.appendChild(n); });
      el.appendChild(sp); tgt = sp; over = tgt.scrollWidth - tgt.clientWidth > 1;
    }
    if (tgt.classList.contains("sl-ll-fade") !== over) tgt.classList.toggle("sl-ll-fade", over);
  }
  var t = 0;
  function all() { t = 0; var a = D.querySelectorAll(SEL); for (var i = 0; i < a.length; i++) fit(a[i]); }
  function soon(ms) { if (!t) t = setTimeout(all, ms || 250); }
  W.SL_FIT_LABELS = all;
  W.addEventListener("resize", function () { soon(200); });
  D.addEventListener("sl-lang-changed", function () { soon(1500); });
  if (W.MutationObserver) {
    // while a translation is on, its words arrive bit by bit: checked again once they settle (only then - nothing to do in English)
    var on = function () { return /\btranslated-/.test(D.documentElement.className); };
    new MutationObserver(function () { if (on()) soon(600); }).observe(D.documentElement, { attributes: true, attributeFilter: ["class"] });
    var go = function () { new MutationObserver(function (ms) {
      if (!on()) return;
      for (var i = 0; i < ms.length; i++) { var n = ms[i].target; if (n.nodeType !== 1) n = n.parentNode; if (n && n.closest && n.closest(".card-bottom, .sl-cb")) { soon(500); return; } }
    }).observe(D.body, { childList: true, subtree: true, characterData: true }); };
    if (D.body) go(); else D.addEventListener("DOMContentLoaded", go);
  }
  if (D.readyState === "complete") soon(800); else W.addEventListener("load", function () { soon(800); });
})();
