// Text size (copied from the app by build_species.py)
(function () {
      if (window.SL_TS) return;
      var D = document, de = D.documentElement, KEY = "sl-text-size", on = false, seen = typeof WeakSet == "function" ? new WeakSet() : null, tf = 1;
      var STEPS = [[85, "Extra Small"], [90, "Small"], [100, "Medium"], [115, "Large"], [130, "Extra Large"]];
      function get() { var v = 100; try { v = +(localStorage.getItem(KEY) || 100); } catch (e) {} return STEPS.some(function (s) { return s[0] === v; }) ? v : 100; }
      // v6.98 (perf): measured once - the browser's default text size doesn't change while a page is open, and every measuring
      // made the browser work out the styles of the whole (half-arrived) page again (SL_APPLY_LOOK runs several times as it opens)
      var bb0 = 0;
      function browserBase() { return bb0 || (bb0 = browserBase0()); }
      function browserBase0() {   // the browser's own default text size (its Settings > Appearance > Font size), 16px unless changed
        try { var p = D.createElement("i"); p.style.cssText = "position:absolute;visibility:hidden;font-family:serif;font-size:medium"; (D.body || de).appendChild(p);
          var b = parseFloat(getComputedStyle(p).fontSize); p.parentNode.removeChild(p); return b >= 6 && b <= 72 ? b : 16; } catch (e) { return 16; }
      }
      function fsVal(v) {
        if (!v || v.indexOf("--sl-tf") >= 0) return "";
        var m = /^\s*([\d.]+)px\s*$/.exec(v), n;
        if (m) { n = +m[1]; if (!(n > 0) || n >= 36) return "";
          return n >= 22 ? "calc(" + n + "px * (1 + (var(--sl-tf, 1) - 1) * .5))" : "max(" + Math.min(n, 10) + "px, " + n + "px * var(--sl-tf, 1))"; }
        if (/rem/.test(v) && !/v(w|h|min|max)|%|var\(/.test(v)) return "calc(" + v + " * var(--sl-tfs, 1))";   // rem already follows the browser
        return "";
      }
      function fix(rules) {
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i], s = r.style;
          if (s) {
            var f = s.getPropertyValue("font-size"), nv = f && fsVal(f);
            if (nv) s.setProperty("font-size", nv, s.getPropertyPriority("font-size"));
            // a "font" shorthand with a variable in it (font: 600 18px/1.25 var(--sl-font-display)) keeps its size inside the shorthand
            var sh = !f && s.getPropertyValue("font");
            if (sh && sh.indexOf("var(") >= 0 && sh.indexOf("--sl-tf") < 0) {
              var nsh = sh.replace(/(^|\s)([\d.]+px)(?:\/([\d.]+)px)?(?=[\s\/]|$)/, function (all, sp, sz, lhp) {
                var z = fsVal(sz); return sp + (z || sz) + (lhp ? "/calc(" + lhp + "px * var(--sl-tf, 1))" : ""); });
              if (nsh !== sh) s.setProperty("font", nsh, s.getPropertyPriority("font"));
            }
            var lh = s.getPropertyValue("line-height"), m = lh && /^\s*([\d.]+)px\s*$/.exec(lh);
            if (m && +m[1] > 0 && +m[1] < 60) s.setProperty("line-height", "calc(" + m[1] + "px * var(--sl-tf, 1))", s.getPropertyPriority("line-height"));
            // the design system's text sizes are variables (--ds-fs-ui: 14.5px, --sl-fs-body: 15px ...), used as font: 600 var(--ds-fs-ui) ...
            for (var k = 0; k < s.length; k++) { var pn = s[k];
              if (pn.charAt(0) === "-" && /^--(.*-)?fs(-|$)/.test(pn)) { var cv = fsVal(s.getPropertyValue(pn)); if (cv) s.setProperty(pn, cv, s.getPropertyPriority(pn)); } }
          }
          try { if (r.cssRules && r.cssRules.length) fix(r.cssRules); } catch (e) {}
        }
      }
      function scan() {
        var ss = D.styleSheets;
        for (var i = 0; i < ss.length; i++) {
          var sh = ss[i], rs = null;
          if (seen && seen.has(sh)) continue;
          try { rs = sh.cssRules; } catch (e) { if (seen) seen.add(sh); continue; }   // another site's sheet (fonts): nothing to do
          if (!rs) continue;
          if (seen) seen.add(sh);
          fix(rs);
        }
      }
      function start() {   // from now on every style sheet added later (lazy panels, events, Christmas) is rewritten as it arrives
        if (on) return; on = true; scan();
        if (window.MutationObserver) new MutationObserver(function (ms) {
          for (var i = 0; i < ms.length; i++) { var t = ms[i].target, a = ms[i].addedNodes;
            if (t.nodeName === "STYLE") return scan();
            for (var j = 0; j < a.length; j++) if (a[j].nodeName === "STYLE" || a[j].nodeName === "LINK") return scan(); }
        }).observe(de, { childList: true, subtree: true });
        D.addEventListener("load", function (e) { if (e.target && e.target.nodeName === "LINK") scan(); }, true);
        D.addEventListener("DOMContentLoaded", scan);
        window.addEventListener("load", scan);
      }
      function apply() {
        var v = get(), step = v / 100, base = browserBase();
        tf = Math.max(.7, Math.min(3, step * base / 16));
        de.style.setProperty("--sl-tf", String(+tf.toFixed(4))); de.style.setProperty("--sl-tfs", String(step));
        if (v === 100) de.removeAttribute("data-sl-ts"); else de.setAttribute("data-sl-ts", String(v));
        de.classList.toggle("sl-ts-up", v > 100);   // Large and Extra Large: rows that would scroll sideways wrap instead
        if (Math.abs(tf - 1) > .001) start();
      }
      function name(v) { v = v == null ? get() : +v; for (var i = 0; i < STEPS.length; i++) if (STEPS[i][0] === v) return STEPS[i][1]; return "Medium"; }
      function set(v, o) {
        v = +v; if (!STEPS.some(function (s) { return s[0] === v; })) v = 100;
        try { if (v === 100) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(v)); } catch (e) {}
        apply();
        try { D.dispatchEvent(new CustomEvent("sl-text-size", { detail: { size: v, fromAccount: !!(o && o.fromAccount) } })); } catch (e) {}
        if (!(o && o.fromAccount)) { try { var C = window.SL_EVENTS && window.SL_EVENTS.cursor; if (C && C.syncTap) C.syncTap(); } catch (e) {} }
        return v;
      }
      window.SL_TS = { get: get, set: set, steps: STEPS, apply: apply, name: name, factor: function () { return tf; } };
      window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); });   // changed in another tab
      apply();
    })();
(function(){if(!document.documentElement.classList.contains('sl-pv-design'))return;[].forEach.call(document.querySelectorAll('#cy-v option[value=hl]'),function(o){o.textContent=o.textContent.replace(/^Harmless/,'Low risk')});var q=document.getElementById('cy-jq');if(q){q.type='search';q.placeholder='Go to another country\u2026'}})();
// v5.78: the button under the mouse gets the class sl-hov (no look of its own any more - each button keeps its own hover). v5.93: the thin
// light mint line that travels once round the border over 1.5 s, then fades (on hover, a tap and keyboard focus) is only on .sl-trace-on.
// One SVG over the whole page, moved with the button - nothing is added inside the buttons, so their own layout, ::before/::after
// and positions stay exactly as they were. Reduced motion: the line just fades in and out where it is, without travelling.
(function () {
  if (window.__slFx || !document.addEventListener) return; window.__slFx = true;
  var SEL = 'button, [role="button"], input[type="button"], input[type="submit"], a[class*="btn"], a.btn, a.chip, .chip, .sp-tags a, .sp-pills a, .sx-chips a';
  var RM = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var svg = null, rect = null, cur = null, anim = null, fade = null, raf = 0, hov = null;
  function looksLikeButton(el) {
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return false;
    var r = el.getBoundingClientRect(); if (r.width < 14 || r.height < 14 || r.width > 640 || r.height > 140) return false;
    var cs = getComputedStyle(el);
    if (/url\(/.test(cs.backgroundImage)) return false; // a photo you can tap, not a button
    var bg = cs.backgroundColor, m = /rgba?\(([^)]+)\)/.exec(bg), a = m ? (m[1].split(",")[3] === undefined ? 1 : parseFloat(m[1].split(",")[3])) : 0;
    var bw = parseFloat(cs.borderTopWidth) || 0;
    return a > 0.04 || (bw > 0 && cs.borderTopStyle !== "none" && !/rgba\([^)]*,\s*0\)/.test(cs.borderTopColor)) || /gradient/.test(cs.backgroundImage);
  }
  function target(e) { var t = e.target; if (!t || !t.closest) return null; var b = t.closest(SEL); return b && looksLikeButton(b) ? b : null; }
  // v5.93: the travelling line is kept only for the choices marked sl-trace-on; buttons marked sl-own-hov keep their own hover colours
  var TRACE = ".sl-trace-on";
  function traceTarget(e) { var t = e.target; if (!t || !t.closest) return null; var b = t.closest(TRACE); return b && !b.disabled ? b : null; }
  function ensure() {
    if (svg && svg.isConnected) return;
    var NS = "http://www.w3.org/2000/svg"; svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "sl-trace"); svg.setAttribute("aria-hidden", "true");
    rect = document.createElementNS(NS, "rect"); rect.setAttribute("pathLength", "100"); svg.appendChild(rect); document.body.appendChild(svg);
  }
  function place() {
    if (!cur || !cur.isConnected) return false;
    var r = cur.getBoundingClientRect(); if (!r.width) return false;
    var cs = getComputedStyle(cur), rad = parseFloat(cs.borderTopLeftRadius) || 0;
    if (/%/.test(cs.borderTopLeftRadius)) rad = Math.min(r.width, r.height) * parseFloat(cs.borderTopLeftRadius) / 100;
    var w = r.width, h = r.height; rad = Math.min(rad, w / 2, h / 2);
    svg.style.transform = "translate(" + r.left + "px," + r.top + "px)"; svg.setAttribute("width", w); svg.setAttribute("height", h);
    rect.setAttribute("x", 0.8); rect.setAttribute("y", 0.8); rect.setAttribute("width", Math.max(0, w - 1.6)); rect.setAttribute("height", Math.max(0, h - 1.6));
    rect.setAttribute("rx", Math.max(0, rad - 0.8)); rect.setAttribute("ry", Math.max(0, rad - 0.8));
    return true;
  }
  function follow() { raf = 0; if (!cur) return; if (!place()) { stop(); return; } raf = requestAnimationFrame(follow); }
  function stop() { if (anim) anim.cancel(); if (fade) fade.cancel(); anim = fade = null; if (raf) cancelAnimationFrame(raf); raf = 0; cur = null; if (svg) svg.style.opacity = "0"; }
  function trace(el) {
    if (!el.animate) return;
    stop(); ensure(); cur = el; if (!place()) return;
    var still = RM.matches;
    // a bright segment a third of the way round, travelling once round the border
    rect.setAttribute("stroke-dasharray", still ? "100 0" : "34 66");
    if (!still) anim = rect.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }], { duration: 1500, easing: "cubic-bezier(.45,.05,.4,1)", fill: "forwards" });
    fade = svg.animate(still ? [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0.9, offset: 0.6 }, { opacity: 0 }]
      : [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: still ? 1200 : 1950, easing: "ease-in-out", fill: "forwards" });
    fade.onfinish = function () { if (cur === el) stop(); };
    raf = requestAnimationFrame(follow);
  }
  function setHov(el) {
    if (hov === el) return;
    if (hov) hov.classList.remove("sl-hov", "sl-hov-nb");
    hov = el;
    if (el) { var cs = getComputedStyle(el); el.classList.add("sl-hov"); if (!(parseFloat(cs.borderTopWidth) > 0) || cs.borderTopStyle === "none") el.classList.add("sl-hov-nb"); }
  }
  var canHover = window.matchMedia ? window.matchMedia("(hover: hover)") : { matches: true };
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    var b = target(e); if (b && b.closest(".sl-own-hov")) b = null;
    var tb = traceTarget(e);
    if (tb !== trHov) { trHov = tb; if (tb) trace(tb); }
    if (b && b === hov) return;
    setHov(b);
  }, true);
  var trHov = null;
  document.addEventListener("pointerout", function (e) {
    var to = e.relatedTarget;
    if (trHov && (!to || !trHov.contains(to))) trHov = null;
    if (!hov) return;
    if (!to || !hov.contains(to)) setHov(null);
  }, true);
  // a tap (phones, tablets): the line runs round the tapped button
  document.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") return; var b = traceTarget(e); if (b) trace(b); }, true);
  // the keyboard: the button you Tab to
  document.addEventListener("focusin", function (e) { var t = e.target; try { if (!t.matches || !t.matches(":focus-visible")) return; } catch (x) { return; } var b = t.closest && t.closest(TRACE); if (b) trace(b); }, true);
  // a button that goes away or is replaced (menus closing) never leaves the line or the colours behind
  window.addEventListener("blur", function () { setHov(null); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { setHov(null); stop(); } });
})();
// v5.93: a snake whose common name in SnakeList is Chinese (tools/chinese_names.py lists them) gets a small
// "Translate to <your language>" button at the top right of its name - on its card, in the map's lists, in the 3D
// window and on its own page. It shows the English name (Wikidata / English Wikipedia / the genus's English name,
// worked out once, offline); with SnakeList in another language, Google Translate (the Language button) turns that into
// your language. Then the button says "Translate back". The names are found with a CSS animation (no page-wide watching).
(function () {
  if (window.__slZh || !document.addEventListener) return; window.__slZh = true;
  var ZH = {"opisthotropis-hungtai": {"zh": "\u5f20\u6c0f\u540e\u68f1\u86c7", "en": "Hung-ta Chang's Mountain Keelback"}}; // zh-names (tools/chinese_names.py)
  var ids = Object.keys(ZH); if (!ids.length) return;
  function lang() { var l = ""; try { l = localStorage.getItem("sl-lang") || ""; } catch (e) {} if (!l || l === "auto") l = (navigator.language || "en"); return String(l).toLowerCase().split(/[-_]/)[0] || "en"; }
  function langName(c) { try { var n = new Intl.DisplayNames(["en"], { type: "language" }).of(c); if (n && n.toLowerCase() !== c) return n; } catch (e) {} return "English"; }
  var sel = [];
  ids.forEach(function (id) { sel.push('.card[data-id="' + id + '"] .card-name', '[data-sp="' + id + '"] > b', '.sl3d-ov[data-sp-id="' + id + '"] .sl3d-name', '.sp-main[data-id="' + id + '"] h1'); });
  var st = document.createElement("style");
  st.textContent = "@keyframes slZhIn{from{outline-color:transparent}to{outline-color:transparent}}" + sel.join(",") + "{animation:slZhIn 1ms}" +
    ".sl-tr{display:inline-flex;align-items:center;vertical-align:super;margin-left:6px;padding:2px 7px;border-radius:999px;border:1px solid rgba(88,179,81,.55);" +
    "background:rgba(88,179,81,.12);color:inherit;font:600 10px/1.3 Inter,system-ui,sans-serif;letter-spacing:.01em;white-space:nowrap;cursor:pointer;-webkit-text-fill-color:currentColor;font-style:normal}" +
    ".sl-tr:hover{background:rgba(88,179,81,.28)}h1 .sl-tr{font-size:12px;padding:3px 9px;vertical-align:top;margin:6px 0 0 10px}" +
    ".card-name .sl-tr{position:relative;top:-1px}";
  (document.head || document.documentElement).appendChild(st);
  function idOf(el) { var h = el.closest("[data-id],[data-sp],[data-sp-id]"); return h ? (h.getAttribute("data-sp-id") || h.getAttribute("data-id") || h.getAttribute("data-sp")) : ""; }
  function textNode(el, s) { var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) if (n.nodeValue.indexOf(s) >= 0 && !(n.parentNode.closest && n.parentNode.closest(".sl-tr"))) return n; return null; }
  function label(b) { b.textContent = b.getAttribute("data-on") === "1" ? "Translate back" : "Translate to " + langName(lang()); }
  function decorate(el) {
    if (!el || el.querySelector(".sl-tr") || (el.nextElementSibling && el.nextElementSibling.classList.contains("sl-tr"))) return;
    var id = idOf(el), d = ZH[id]; if (!d || lang() === "zh" || el.textContent.indexOf(d.zh) < 0) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "sl-tr sl-own-hov"; b.setAttribute("data-zh", id); label(b);
    // in the 3D window the name is a link: the button goes just after it
    if (el.tagName === "A") el.parentNode.insertBefore(b, el.nextSibling); else el.appendChild(b);
  }
  document.addEventListener("animationstart", function (e) { if (e.animationName === "slZhIn") decorate(e.target); }, true);
  function flip(b) {
    var d = ZH[b.getAttribute("data-zh")]; if (!d) return;
    var host = b.previousElementSibling && b.previousElementSibling.classList.contains("sl3d-name") ? b.previousElementSibling : b.parentNode;
    var on = b.getAttribute("data-on") !== "1", from = on ? d.zh : d.en, to = on ? d.en : d.zh, n = textNode(host, from);
    if (n) n.nodeValue = n.nodeValue.replace(from, to);
    b.setAttribute("data-on", on ? "1" : "0"); label(b);
    b.setAttribute("aria-label", on ? "Show the Chinese name again" : "Translate the Chinese name");
  }
  // capture, so the card / the map row / the 3D link under it never opens as well
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest(".sl-tr"); if (!b) return; e.preventDefault(); e.stopPropagation(); flip(b); }, true);
  ["pointerdown", "mousedown", "touchstart"].forEach(function (t) { document.addEventListener(t, function (e) { if (e.target.closest && e.target.closest(".sl-tr")) e.stopPropagation(); }, { capture: true, passive: true }); });
})();

// v5.93: the Report button (the same as the app's): a short form that opens a pre-filled email to the creator
(function(){if(!document.querySelector||document.querySelector('.sl-report,#report-btn'))return;
var nav=document.querySelector('header.sl-top nav, header.site-top nav');if(!nav)return;
var INBOX='eduardo.fpb.brandao@gmail.com',kind='Bug';
var b=document.createElement('button');b.type='button';b.className='sl-report';b.setAttribute('aria-label','Report a bug or suggest an idea');b.title='Report a bug or suggest an idea';
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M12 14h.01"/></svg>';
nav.parentNode.insertBefore(b,nav.nextSibling); // layout-p28: next to the nav in the header row (was inside the nav, then placed over it)
var s=document.createElement('div');s.className='sl-rep-sheet';s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label','Report a bug or suggest an idea');
s.innerHTML='<div class="sl-rep-card"><h2>Help make SnakeList better</h2><p>Found a bug, have an idea, or anything else? It goes straight to the SnakeList creator.</p>'+
'<div class="sl-rep-kinds"><button type="button" class="on" data-kind="Bug">&#128027; Something’s broken</button><button type="button" data-kind="Idea">&#128161; An idea to make it better</button><button type="button" data-kind="Other">&#128172; Other</button></div>'+
'<textarea rows="5" placeholder="What happened, or what would you change?" aria-label="Your message"></textarea><p class="sl-rep-note" aria-live="polite"></p>'+
'<div class="sl-rep-acts"><button type="button" class="no">Cancel</button><button type="button" class="go">Send</button></div></div>';
document.body.appendChild(s);var t=s.querySelector('textarea'),n=s.querySelector('.sl-rep-note');
var h2=s.querySelector('h2'),p1=s.querySelector('.sl-rep-card>p'),H0=h2.textContent,P0=p1.textContent,K=s.querySelector('.sl-rep-kinds');
function open(){s.classList.add('open');n.textContent='';setTimeout(function(){t.focus()},30)}function close(){s.classList.remove('open');h2.textContent=H0;p1.textContent=P0;K.hidden=false;if(kind==='Photo')kind='Bug';try{b.focus()}catch(e){}}
// v6.79 (Eduardo, 8 Dec): a species with no photo has "Have a photo? Send it to SnakeList" - the same form, filled in for that snake
window.SL_PAGE_REPORT=function(k,txt,title,sub){kind=k||'Other';K.hidden=kind==='Photo';[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y.getAttribute('data-kind')===kind)});
if(title)h2.textContent=title;if(sub)p1.textContent=sub;open();t.value=txt||''};
document.addEventListener('click',function(e){var x=e.target.closest&&e.target.closest('.fg-sendph');if(!x)return;var nm=x.getAttribute('data-name')||'this snake';
window.SL_PAGE_REPORT('Photo','I have a photo of '+nm+' that SnakeList could use.\n\nWhere and when I took it: \nI took this photo myself, or I have the right to share it (yes / no): \nName to credit with the photo: \n\n(Attach the photo to the email that opens.)',
'Send a photo to SnakeList','SnakeList has no photo of '+nm+' yet. Write a few words, press Send, then attach your photo to the email - it goes to the SnakeList creator, who checks every photo before using it.')});
b.addEventListener('click',open);s.querySelector('.no').addEventListener('click',close);s.addEventListener('click',function(e){if(e.target===s)close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&s.classList.contains('open'))close()});
[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(x){x.addEventListener('click',function(){kind=x.getAttribute('data-kind');[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y===x)})})});
s.querySelector('.go').addEventListener('click',function(){var m=t.value.trim();if(!m){n.textContent='Write a few words first.';t.focus();return}
var subj='SnakeList '+(kind==='Bug'?'bug report':kind==='Idea'?'idea':kind==='Photo'?'photo':'message')+': '+m.split('\n')[0].slice(0,60);
var body=m+'\n\n---\nType: '+kind+'\nPage: '+location.href+'\nScreen: '+innerWidth+'x'+innerHeight+'\nBrowser: '+navigator.userAgent;
var mail='mailto:'+INBOX+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body);try{window.open(mail,'_blank')}catch(e){}
n.innerHTML='Your email app should open with it ready to send. If it didn’t, <a href="'+mail+'" target="_blank" rel="noopener">tap here to send it</a>.'})})();
(function(){var on=!!window.SL_XMAS_FORCE,K="sl-xmas-preview",L=location,XL=[1796083200000,1799280000000],S=null,LS=null,off=false;try{S=window.sessionStorage;LS=window.localStorage;var m=/[?&](?:christmas(?:=([^&#]*))?|theme=christmas)(?=[&#]|$)/.exec(L.search);
if(m){if(m[1]==="off"||m[1]==="0")S.setItem(K,"0");else S.setItem(K,"1");var u=new URL(L.href);u.searchParams.delete("christmas");if(u.searchParams.get("theme")==="christmas")u.searchParams.delete("theme");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}
off=S.getItem(K)==="0";on=on||S.getItem(K)==="1"}catch(e){}
function zo(z,t){try{var o={};new Intl.DateTimeFormat("en-US",{timeZone:z,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}).formatToParts(new Date(t)).forEach(function(p){o[p.type]=+p.value});return Date.UTC(o.year,o.month-1,o.day,o.hour%24,o.minute,o.second)-Math.floor(t/1e3)*1e3}catch(e){return-new Date(t).getTimezoneOffset()*6e4}}
function wall(w){if(!w)return w;var z="";try{z=LS&&LS.getItem("sl-tz")||"";if(z)new Intl.DateTimeFormat("en",{timeZone:z})}catch(e){z=""}try{z=z||Intl.DateTimeFormat().resolvedOptions().timeZone||""}catch(e){}
if(!z)return w+new Date(w).getTimezoneOffset()*6e4;var a=zo(z,w),t=w-a,b=zo(z,t);if(b!==a)t=w-b;return Math.max(t,w-504e5)}
function inWin(t){return!!XL&&t>=wall(XL[0])&&t<wall(XL[1])}
function guess(){try{var k=+(LS&&LS.getItem("sl-ev-skew"))||0,t=Date.now()+k,v=+(S&&S.getItem("sl-xmas-veto"))||0;return inWin(t)&&!(v&&t<v)}catch(e){return false}}
var d=document,h=d.documentElement,root=new URL("../",document.currentScript&&document.currentScript.src||L.href).href,kind=(L.href.indexOf(root+"species/")===0?"xm-sp":"xm-site");
function load(live,early){if(window.XM)return;window.XM={root:root+"christmas/",kind:kind,forced:!!window.SL_XMAS_FORCE,live:!!live,auto:!!live&&!on};h.classList.add("xm",kind);
var p=d.head||h,c=root+"christmas/xmas.css",j=root+"christmas/xmas.js",cs=d.currentScript;
if(early&&d.readyState==="loading"&&cs&&!cs.src){d.write('<link rel="stylesheet" href="'+c+'"><script src="'+j+'"><\/script>');return}
var l=d.createElement("link");l.rel="stylesheet";l.href=c;p.appendChild(l);var s=d.createElement("script");s.src=j;p.appendChild(s)}
// for events/core.js: t = the server's time; true when the decorations are (now) on for this page
window.SL_XMAS_LIVE=function(t){if(window.XM)return true;if(off||!inWin(t))return false;try{load(true,false)}catch(e){}return!!window.XM};
window.SL_XMAS_WINDOW=XL;window.SL_XMAS_OFF=off;
try{var g=!off&&guess();if(on||g)load(g,true)}catch(e){}})();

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

// D25-QA-04 (qa-p25): the phone's top strip (<meta name="theme-color">: the status / address bar on Android, the title bar of the
// installed app) was always dark forest green (#1F5A3A / #173D2C), even on a light page - Eduardo: Install page "light must be
// fully light, dark fully dark, including the top strip on mobile". It now takes the colour at the top of the page (the header's
// own background, else the page's) for the theme in use (the app's saved choice on <html data-theme>, else the device), and
// follows a theme change. build_species.py copies this part into sp.js, country.js, sl-fx.js and sl-lang.js for the other pages.
(function () {
  if (window.SL_STRIP) return; window.SL_STRIP = 1;
  var D = document, de = D.documentElement, mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null, t = 0;
  function dark() { var v = de.getAttribute("data-theme") || de.getAttribute("data-sl-theme"); return v === "dark" || v === "light" ? v === "dark" : !!(mq && mq.matches); }
  function solid(e) { if (!e || !e.offsetWidth) return ""; var m = (getComputedStyle(e).backgroundColor || "").match(/[\d.]+/g); if (!m || m.length < 3 || (m.length > 3 && +m[3] < 0.5)) return "";
    return "#" + m.slice(0, 3).map(function (x) { return ("0" + Math.round(+x).toString(16)).slice(-2); }).join(""); }
  function paint() {
    t = 0; if (!D.head || !D.body) return;
    var m = D.querySelector('meta[name="theme-color"]');
    if (!m) { m = D.createElement("meta"); m.name = "theme-color"; D.head.appendChild(m); }
    if (D.body.classList.contains("sl-creator-look")) return; // (the creator's own gold strip, SL_setCreator)
    var c = solid(D.querySelector("body > header, .site-wrap > header, header.sp-top, header.sl-top")) || solid(D.body) || solid(de) || (dark() ? "#102a20" : "#f5f5ee");
    m.dataset.orig = c; if (m.content !== c) m.content = c;
  }
  function soon(ms) { clearTimeout(t); t = setTimeout(paint, ms || 60); }
  if (window.MutationObserver) new MutationObserver(function () { soon(60); soon(450); }).observe(de, { attributes: true, attributeFilter: ["data-theme", "data-sl-theme", "class"] });
  if (mq) { if (mq.addEventListener) mq.addEventListener("change", function () { soon(450); }); else if (mq.addListener) mq.addListener(function () { soon(450); }); }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { paint(); soon(900); }); else { paint(); soon(900); }
  window.addEventListener("load", function () { soon(300); });
})();
(function(){function go(){var n=document.querySelector('header.site-top nav, header.as-top nav'),a=n&&n.querySelector('a[aria-current]');if(a&&n.scrollWidth>n.clientWidth+1){var x=a.offsetLeft-n.offsetLeft+a.offsetWidth-n.clientWidth+26;if(x>0)n.scrollLeft=x;}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();

(function(){function paint(){var st=null;try{st=JSON.parse(localStorage.getItem('sl-web-state')||'null')}catch(e){}st=st||{};
var D={},W={};(st.done||[]).forEach(function(i){D[i]=1});(st.wish||[]).forEach(function(i){W[i]=1});
[].forEach.call(document.querySelectorAll('.sl-cb-seen[data-sp]'),function(b){var on=!!D[b.getAttribute('data-sp')];b.classList.toggle('is-on',on);b.setAttribute('aria-label',on?'Seen - open it in SnakeList':'Mark Seen in SnakeList')});
[].forEach.call(document.querySelectorAll('.sl-cb-want[data-sp]'),function(b){var on=!!W[b.getAttribute('data-sp')];b.classList.toggle('is-on',on)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
window.addEventListener('storage',function(e){if(e.key==='sl-web-state')paint()});window.addEventListener('pageshow',paint)})();
// v7.04 ui (copied from the app by build_species.py)
(function () {
  var mq = window.matchMedia && matchMedia("(hover: none)"); if (!mq || !mq.matches) return;
  var LOOK = /^(border|outline|box-shadow|background|color$|text-decoration|text-shadow|filter$|-webkit-text-stroke)/;
  var done = typeof WeakSet === "function" ? new WeakSet() : null, n = -1;
  function rules(list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.cssRules && !r.selectorText) { if (!(r.media && /\(hover:\s*hover\)/.test(r.media.mediaText))) rules(r.cssRules); continue; }
      if (!r.selectorText || r.selectorText.indexOf(":hover") < 0 || r.selectorText.indexOf(":focus-visible") >= 0 || !r.style) continue; // (a keyboard's ring is kept)
      // P18 (buttons): a rule that lists hover AND non-hover selectors ("x[aria-pressed=true], x[aria-pressed=true]:hover") lost its
      // look for the non-hover ones too - on phones and iPads the map's selected "Plain" segment (and other selected/on states
      // written that way) had no fill, dark words on dark green. Such a rule is split: the non-hover selectors keep the whole
      // rule; the hover ones get a copy without the look (what a hover does besides its look - showing a menu - is kept)
      // (":focus" / ":active" parts are treated like hover ones - stripped as before - so a tap never leaves a ring)
      var parts = split(r.selectorText), hov = parts.filter(function (x) { return /:hover|:focus|:active/.test(x); });
      if (hov.length && hov.length < parts.length) {
        var keep = [], host = r.parentRule || r.parentStyleSheet;
        for (var k2 = 0; k2 < r.style.length; k2++) { var p2 = r.style[k2]; if (!LOOK.test(p2)) keep.push(p2 + ": " + r.style.getPropertyValue(p2) + (r.style.getPropertyPriority(p2) ? " !important" : "")); }
        r.selectorText = parts.filter(function (x) { return !/:hover|:focus|:active/.test(x); }).join(", ");
        if (keep.length && host && host.insertRule) { try { host.insertRule(hov.join(", ") + " { " + keep.join("; ") + " }", i + 1); i++; } catch (e) {} }
        continue;
      }
      for (var k = r.style.length - 1; k >= 0; k--) { var pr = r.style[k]; if (LOOK.test(pr)) r.style.removeProperty(pr); }
    }
  }
  // a selector list split at its top-level commas (not the ones inside :is(), :not()...)
  function split(t) { var out = [], d = 0, a = 0; for (var i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (c === "," && !d) { out.push(t.slice(a, i).trim()); a = i + 1; } } out.push(t.slice(a).trim()); return out; }
  function scan() {
    var S = document.styleSheets; if (S.length === n) return; n = S.length;
    for (var i = 0; i < S.length; i++) { var sh = S[i]; if (done && done.has(sh)) continue; var L = null; try { L = sh.cssRules; } catch (e) { if (done) done.add(sh); continue; } if (!L) continue; rules(L); if (done) done.add(sh); }
  }
  scan(); if (document.readyState !== "complete") window.addEventListener("load", function () { n = -1; scan(); });
  document.addEventListener("touchstart", scan, { passive: true, capture: true });
  window.SL_NOHOVER_SCAN = function () { n = -1; scan(); };
})();
