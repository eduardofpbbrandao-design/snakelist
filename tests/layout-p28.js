// layout-p28 (28 Dec 2026, docs/requests/2026-12-28/03-overlaps-everywhere-quiz-level-setting.md part 2, docs/quality/layout-p28.md,
// rows D28-LAYOUT-xx). Eduardo: "HIGHEST PRIORITY: buttons overlap when resizing, rotating or on other screens. Fix THROUGHOUT ...
// Automated Playwright layout regression tests (overlapping interactive elements, beyond viewport, horizontal overflow, unreachable
// controls, panels covering nav, wrapping, hidden essential actions, rotation/resizing); bounding boxes + screenshots; intentional
// layering is not a failure, real obstruction is. Run before future deployments." + "DO NOT CLAIM COMPLETION WHILE OVERLAPPING BUTTONS
// STILL EXIST."
//
// The scanner (in the page) - built on tests/no-overlap-p24.js (same control list, same layers, same elementsFromPoint sampling) with:
//  OVERLAP   two visible controls (buttons, links that look like buttons, inputs, selects, tabs, switches...) cross and one is drawn on top
//            of the other where they cross (sampled with elementsFromPoint, so rounded corners/clipping count). A control inside another
//            (an icon in its own button, a button inside a card) is not an overlap; a page control scrolled under a bar or under a
//            panel / dialog that was opened on purpose is not one either. A floating control on a control IS one.
//  BLOCKED   a control whose centre is on screen but elementFromPoint(centre) is something else that is not intended to be over it:
//            a floating thing, another part of the page, or a non-modal panel over the navigation (header, tab row, bottom bar).
//  OFFSCREEN a control partly outside the left/right edge of the window (not inside a sideways scroller, where it can be scrolled to)
//  CUT       a control clipped by a container that does not scroll (overflow hidden/clip) by more than 3 px - it cannot be reached
//  HSCROLL   the page itself scrolls sideways (document wider than the window) - with the widest culprits
//  SMALL     a control smaller than 24 x 24 px (WCAG 2.2 target size) unless nothing else is within its 24 px circle (the spacing
//            exception) or it is a link inside running text
//  TEXT      words that run outside their own button / tab / chip, or are cut off without an ellipsis
//
// Modes (MODE=matrix,sweep,rotate,zoom,font,lang; default all):
//  matrix  every state at 320,360,375,390,430,600,768,1024,1280,1440,1920 portrait (height = phones 780-932, else 900-1080), landscape
//          phones 640x360, 740x360, 844x390, 932x430, tablet landscape 1024x768. One fresh page per state and device class (touch <=1024,
//          mouse above); the sizes of that class are reached by resizing the same page (a real resize, like turning or dragging a window).
//  sweep   key states resized continuously 320 -> 1440 in 16 px steps (height 800), scanned at every step, to find breakpoints
//  rotate  portrait -> landscape -> portrait on the same page (390x844 <-> 844x390, 430x932 <-> 932x430, 768x1024 <-> 1024x768)
//  zoom    browser zoom 125 / 150 / 200 % of a 1280x800 and a 1440x900 window (CSS viewport / zoom, deviceScaleFactor = zoom)
//  font    at 360x780, 768x1024, 1280x900: the browser's default font size 20 px and 24 px (125 / 150 %, CDP Page.setFontSizes) + SnakeList's own Text size "Extra Large"
//  lang    LANGS=pt,de,fr,es on every key state at 320/360/390/844x390/768/1280, + LANGX=it,nl,pl,ru,fi,ar,ja,ta (long words, right-to-left,
//          other scripts) on 5 states at 360/1280 - through the REAL Google Translate widget (network needed)
// Env: STATES=a,b  SHARD=0/4  W=360,1280 (matrix widths)  SHOTS=dir  JSON=out.json  LANGS=... LANGX=...  SWEEP_STEP=16
// Run: python3 build-site.py; node tools/perf/ghserve.js 9741 . ; PORT=9741 node tests/layout-p28.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9741) + '/');
const PAGE = process.env.PAGE || 'index.html';
const MODES = (process.env.MODE || 'matrix,sweep,rotate,zoom,font,lang').split(',');
const ONLY = process.env.STATES ? process.env.STATES.split(',') : null;
const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const JSON_OUT = process.env.JSON || '';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const report = [];
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

// ---------------- the scanner (runs in the page) ----------------
const SCAN = (opt) => {
  opt = opt || {};
  const W = document.documentElement.clientWidth || innerWidth, H = innerHeight;
  const name = (e) => { const out = []; for (let x = e; x && x.nodeType === 1 && out.length < 3; x = x.parentElement) {
    let s = x.tagName.toLowerCase(); if (x.id) { out.unshift(s + '#' + x.id); break; }
    const c = [...x.classList].filter((k) => !/^(on|is-|open|active|sel|sl-hov|hi$)/.test(k)).slice(0, 2); if (c.length) s += '.' + c.join('.'); out.unshift(s); }
    const t = (e.innerText || e.value || e.getAttribute('aria-label') || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return out.join('>') + (t ? ' "' + t + '"' : ''); };
  const key = (e) => name(e).replace(/ ".*/, '');
  const hidden = (e) => { // (content of a closed <details> keeps its display - checkVisibility() knows it is not drawn)
    if (e.checkVisibility && !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return true;
    for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || x.hidden || x.inert) return true;
      if (x.getAttribute('aria-hidden') === 'true' && x !== document.body) return true;
      if (cs.clipPath && cs.clipPath !== 'none' && /inset\(50%|circle\(0/.test(cs.clipPath)) return true;
      if (cs.position === 'absolute' && /rect\(0px,? 0px,? 0px,? 0px\)|rect\(1px,? 1px,? 1px,? 1px\)/.test(cs.clip)) return true; }
    return false; };
  const free = (x) => { try { if (x.matches(':modal, :popover-open')) return true; } catch (er) {} return getComputedStyle(x).position === 'fixed'; };
  const scrollsX = (cs) => /auto|scroll/.test(cs.overflowX), scrollsY = (cs) => /auto|scroll/.test(cs.overflowY);
  // the visible part of e (cut by clipping ancestors and the window) + what cut it
  const visInfo = (e) => { const r = e.getBoundingClientRect(); let L = r.left, T = r.top, R = r.right, B = r.bottom, inScrollX = false, inScrollY = false, cutBy = null, cutPx = 0;
    if (!free(e)) for (let x = e.parentElement; x && x !== document.documentElement && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x);
      if (cs.display !== 'contents' && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) { const q = x.getBoundingClientRect();
        if (cs.overflowX !== 'visible') { if (scrollsX(cs) && x.scrollWidth > x.clientWidth + 1) inScrollX = true;
          const c = Math.max(0, q.left - L) + Math.max(0, R - q.right); if (c > cutPx && !scrollsX(cs) && !inScrollX) { cutPx = c; cutBy = x; } L = Math.max(L, q.left); R = Math.min(R, q.right); }
        if (cs.overflowY !== 'visible') { if (scrollsY(cs) && x.scrollHeight > x.clientHeight + 1) inScrollY = true;
          const c = Math.max(0, q.top - T) + Math.max(0, B - q.bottom); if (c > cutPx && !scrollsY(cs) && !inScrollY) { cutPx = c; cutBy = x; } T = Math.max(T, q.top); B = Math.min(B, q.bottom); } }
      if (free(x)) break; }
    const v = { L: Math.max(L, 0), T: Math.max(T, 0), R: Math.min(R, W), B: Math.min(B, H) };
    return { r, v: v.R - v.L >= 2 && v.B - v.T >= 2 ? v : null, inScrollX, inScrollY, cutBy, cutPx }; };
  const layer = (e) => {
    for (let x = e; x && x !== document.body; x = x.parentElement) {
      const cs = getComputedStyle(x);
      const pop = x.matches('[role=dialog], [role=menu], [role=listbox], [aria-modal=true], dialog, [popover]') || /(^|[\s_-])(pop|popup|popover|menu|sheet|dialog|modal|panel|drawer|lb|lightbox|overlay|cp)([\s_-]|$)/i.test(typeof x.className === 'string' ? x.className : '') || /(pop|panel|sheet|dialog|modal|drawer|menu)$/i.test(x.id || '');
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        const r = x.getBoundingClientRect();
        if (r.width >= W * 0.9 && r.height <= H * 0.3 && (r.top <= 2 || r.bottom >= H - 2) && !pop) return { k: 'bar', el: x };
        if (pop || r.width * r.height >= W * H * 0.12) return { k: 'panel', el: x };
        return { k: 'float', el: x };
      }
      if (cs.position === 'absolute' && pop) { const r = x.getBoundingClientRect(); if (r.width * r.height >= 6000) return { k: 'panel', el: x }; }
    }
    return { k: 'flow', el: null };
  };
  const isBar = (x) => { const cs = getComputedStyle(x); if (cs.position !== 'fixed' && cs.position !== 'sticky') return false; const r = x.getBoundingClientRect();
    return r.width >= W * 0.9 && r.height <= H * 0.3 && (r.top <= 2 || r.bottom >= H - 2) && cs.backgroundColor !== 'rgba(0, 0, 0, 0)'; };
  const marker = (e) => !!e.closest('.lt-pins, .maplibregl-marker, .sl-map-pins, .gm-pin, [data-map-marker], #globe-svg, #globe-stage svg');
  const looksLikeButton = (a) => { if (/btn|button|chip|pill|tab|tool|fab/i.test(typeof a.className === 'string' ? a.className : '')) return true;
    const cs = getComputedStyle(a); const bg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const bd = cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0 && cs.borderLeftStyle !== 'none';
    return (bg || bd) && parseFloat(cs.paddingLeft) + parseFloat(cs.paddingTop) >= 4 && cs.display !== 'inline'; };
  // a link in running text (WCAG 2.5.8 "inline" exception): an inline link with words around it, or a footnote number (sup/sub)
  const inText = (a) => { const cs = getComputedStyle(a);
    if (a.tagName === 'BUTTON' && /inline/.test(cs.display) && a.parentElement && a.parentElement.tagName === 'P' && [...a.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2)) return true; // a link-like button in a sentence
    if (a.tagName !== 'A') return false; if (cs.display !== 'inline') return false;
    let p = a.parentElement; if (!p) return false; if (/^(SUP|SUB)$/.test(p.tagName)) return true;
    // (Google Translate wraps the words of a sentence in <font> elements: those count as the sentence's text too)
    const words = (n) => (n.nodeType === 3 || n.nodeType === 1 && n.tagName === 'FONT' && !n.querySelector('a, button')) && n.textContent.trim().length > 2;
    for (let k = 0; k < 2 && p; k++, p = p.parentElement) if ([...p.childNodes].some(words)) return true; return false; };
  // things drawn as parts of a PICTURE (the Cabin's 24 presents piled under the tree): they layer like the picture on purpose;
  // what counts for them is that each keeps a part you can tap (HOTSPOT below), not that their boxes never cross
  const PIC = '.xc-prs > .xc-pr, [data-hotspot]';
  const SEL = 'button, [role=button], [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=radio], select, summary, textarea, ' +
    'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]), label, a[href]';
  const all = [];
  document.querySelectorAll(SEL).forEach((e) => {
    const tag = e.tagName.toLowerCase();
    if (tag === 'label') { const i = e.querySelector('input[type=checkbox], input[type=radio]') || (e.htmlFor && document.getElementById(e.htmlFor));
      if (!i || !/checkbox|radio/.test(i.type || '')) return; }
    if (e.closest('.maplibregl-ctrl-attrib, .goog-te-banner-frame, #goog-gt-tt, .skiptranslate, .sl-sr, .sr-only, .visually-hidden')) return;
    if (e.ownerSVGElement) return; // hotspots drawn inside a picture (the Cabin's tree, fire, stockings): shapes, not boxes - they layer like the picture
    if (hidden(e)) return;
    const vi = visInfo(e); if (!vi.v) return;
    all.push({ e, r: vi.r, v: vi.v, vi, n: name(e), k: key(e), ly: layer(e), mk: marker(e), pic: e.matches(PIC), btn: tag !== 'a' || e.matches('[role]') || looksLikeButton(e) });
  });
  const modalOpen = [...document.querySelectorAll('[aria-modal=true], dialog[open], .sl-achdlg:not([hidden])')].some((d) => !hidden(d) && d.getBoundingClientRect().width > 50);
  const out = { n: all.length, overlaps: [], blocked: [], offscreen: [], cut: [], small: [], text: [], hscroll: null, modal: modalOpen };
  // ---- OVERLAP (no-overlap-p24's rule)
  const sy = scrollY, maxY = document.documentElement.scrollHeight - innerHeight, atEnd = sy >= maxY - 2, atTop = sy <= 2;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const A = all[i], B = all[j];
    const L = Math.max(A.v.L, B.v.L), R = Math.min(A.v.R, B.v.R), T = Math.max(A.v.T, B.v.T), Bo = Math.min(A.v.B, B.v.B);
    if (R - L <= 1 || Bo - T <= 1) continue;
    if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
    if (A.e.tagName === 'LABEL' && A.e.control === B.e || B.e.tagName === 'LABEL' && B.e.control === A.e) continue;
    if (A.pic && B.pic) continue;
    let hit = 0, tot = 0, topA = 0, topB = 0;
    const nx = Math.min(5, Math.max(2, Math.round((R - L) / 4))), ny = Math.min(5, Math.max(2, Math.round((Bo - T) / 4)));
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      const x = L + (R - L) * (a + 0.5) / nx, y = T + (Bo - T) * (b + 0.5) / ny; tot++;
      const st = document.elementsFromPoint(x, y);
      let ia = -1, ib = -1; st.forEach((el, k) => { if (ia < 0 && A.e.contains(el)) ia = k; if (ib < 0 && B.e.contains(el)) ib = k; });
      if (ia < 0 || ib < 0) continue;
      const up = ia < ib ? A : B, lo = ia < ib ? B : A, il = Math.max(ia, ib);
      if (st.slice(0, il).some((el) => !el.contains(lo.e) && !lo.e.contains(el) && (() => { const r = el.getBoundingClientRect(); return r.width >= W * 0.9 && r.height >= H * 0.85; })())) continue;
      if (lo.ly.k === 'flow' && st.slice(Math.min(ia, ib) + 1, il).some((el) => !el.contains(lo.e) && !el.contains(up.e) && isBar(el))) continue;
      hit++; if (ia < ib) topA++; else topB++;
    }
    if (!hit || hit / tot < 0.15) continue;
    const up = topA >= topB ? A : B, lo = up === A ? B : A;
    let why = null;
    if (lo.mk) continue;
    if (up.ly.k === 'float') why = 'floating control on top';
    else if (up.ly.k === 'bar' || up.ly.k === 'panel') {
      if (lo.ly.k === 'flow') {
        if (up.ly.k === 'bar' && (atEnd && lo.v.B > H / 2 || atTop && lo.v.T < H / 2)) why = 'cannot be scrolled clear of the bar';
        else continue;
      } else if (lo.ly.el === up.ly.el) why = 'inside the same ' + up.ly.k;
      else why = up.ly.k + ' on top of a ' + lo.ly.k;
    } else {
      if (lo.ly.k !== 'flow') { if (!up.mk) why = 'page control on top of a ' + lo.ly.k; else continue; }
      else why = 'layout overlap';
    }
    if (!up.btn && !lo.btn && why === 'layout overlap') continue;
    out.overlaps.push({ t: 'OVERLAP', up: up.n, lo: lo.n, k: up.k + ' ON ' + lo.k, why, box: [Math.round(L), Math.round(T), Math.round(R - L), Math.round(Bo - T)] });
  }
  // ---- HOTSPOT: a picture hotspot must keep some point where a tap reaches it (sampled 7 x 7 over its box)
  out.hotspot = [];
  all.forEach((A) => { if (!A.pic) return; let any = false;
    for (let a = 0; a < 7 && !any; a++) for (let b = 0; b < 7 && !any; b++) { const x = A.v.L + (A.v.R - A.v.L) * (a + 0.5) / 7, y = A.v.T + (A.v.B - A.v.T) * (b + 0.5) / 7; const t = document.elementFromPoint(x, y); if (t && A.e.contains(t)) any = true; }
    if (!any) out.hotspot.push({ t: 'HOTSPOT', k: A.k, what: A.n, why: 'no point of it can be tapped (buried under other things)' }); });
  // ---- BLOCKED: what is really at the centre of each control
  const NAV = '.hdr-actions, header, .tabs, #sl-bnav, .eyebrow-row';
  all.forEach((A) => {
    if (A.mk || A.pic) return;
    // (a link that wraps onto two lines: the centre of its biggest line box, not of the box round both lines)
    let cx = (A.v.L + A.v.R) / 2, cy = (A.v.T + A.v.B) / 2;
    const rs = [...A.e.getClientRects()]; if (rs.length > 1) { const q = rs.reduce((m, x) => x.width * x.height > m.width * m.height ? x : m, rs[0]); cx = (q.left + q.right) / 2; cy = (q.top + q.bottom) / 2; }
    if (cx < 0 || cy < 0 || cx > W || cy > H) return;
    const stack = document.elementsFromPoint(cx, cy), top = stack[0]; if (!top) return;
    if (top.closest('[aria-busy=true], [class*="busy"], [class*="loading"], [class$="-load"], .sl-skel')) return; // a loading cover (it goes once loaded)
    if (A.e.contains(top) || top.contains(A.e) || (A.e.tagName === 'LABEL' && A.e.control && (A.e.control === top || A.e.control.contains(top)))) return;
    if (top.closest('label') && top.closest('label').control === A.e) return;
    const tl = layer(top);
    if (tl.el && tl.el.contains(A.e)) { // the same floating box / panel: something inside it covers the control
      const ctl = top.closest(SEL); out.blocked.push({ t: 'BLOCKED', k: A.k + ' UNDER ' + key(ctl || top), what: A.n, by: name(ctl || top), why: 'covered inside its own ' + tl.k }); return; }
    if (A.ly.k === 'flow' && (tl.k === 'bar' || tl.k === 'panel')) return;        // the page scrolls under a bar / an opened panel or dialog
    const ia = stack.findIndex((el) => A.e.contains(el) || el === A.e);
    if (A.ly.k === 'flow' && ia > 0 && stack.slice(0, ia).some((el) => !el.contains(A.e) && isBar(el))) return; // under a strip of its own (the Bookmarks band)
    if (A.ly.k !== 'flow' && (tl.k === 'panel' && (modalOpen || tl.el !== A.ly.el))) { // a panel opened on top of a floating control / another panel
      if (A.e.closest(NAV) && !modalOpen) out.blocked.push({ t: 'BLOCKED', k: A.k + ' UNDER ' + key(tl.el), what: A.n, by: name(tl.el), why: 'navigation covered by a non-modal panel' });
      return; }
    if (tl.k === 'flow' && A.ly.k === 'flow') {
      const ctl = top.closest(SEL);
      out.blocked.push({ t: 'BLOCKED', k: A.k + ' UNDER ' + key(ctl || top), what: A.n, by: name(ctl || top), why: ctl ? 'another control is on top' : 'part of the page is drawn over it' }); return; }
    if (tl.k === 'float') { const ctl = top.closest(SEL); out.blocked.push({ t: 'BLOCKED', k: A.k + ' UNDER ' + key(tl.el), what: A.n, by: name(ctl || tl.el), why: 'a floating element is on top' }); return; }
    if (tl.k === 'bar' && A.ly.k !== 'flow' && A.ly.k !== 'bar') { out.blocked.push({ t: 'BLOCKED', k: A.k + ' UNDER ' + key(tl.el), what: A.n, by: name(tl.el), why: 'a bar is on top of a ' + A.ly.k }); return; }
  });
  // ---- OFFSCREEN / CUT
  all.forEach((A) => {
    if (A.mk) return;
    const r = A.r, partly = r.right > 0 && r.left < W;
    if (partly && !A.vi.inScrollX && (r.left < -1 || r.right > W + 1) && r.width < W) out.offscreen.push({ t: 'OFFSCREEN', k: A.k, what: A.n, px: Math.round(Math.max(-r.left, r.right - W)) });
    if (A.vi.cutPx > 3 && A.vi.cutBy && !A.vi.inScrollX && !A.vi.inScrollY) {
      const vis = (A.v.R - A.v.L) * (A.v.B - A.v.T), whole = r.width * r.height;
      if (whole > 0 && vis / whole < 0.9) out.cut.push({ t: 'CUT', k: A.k, what: A.n, px: Math.round(A.vi.cutPx), by: name(A.vi.cutBy) });
    }
  });
  // ---- HSCROLL
  const sw = document.documentElement.scrollWidth, bw = document.body ? document.body.scrollWidth : 0;
  if (Math.max(sw, bw) > W + 1) {
    const wide = [];
    const els = document.body.getElementsByTagName('*');
    for (let i = 0; i < els.length && wide.length < 40; i++) { const el = els[i]; const r = el.getBoundingClientRect(); if (r.right <= W + 1 || r.width === 0) continue;
      if (hidden(el)) continue; let inS = false; for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.overflowX !== 'visible') { inS = true; break; } } if (inS) continue;
      wide.push({ n: name(el), right: Math.round(r.right + scrollX) }); }
    const top = wide.filter((w) => !wide.some((o) => o !== w && o.n !== w.n && false)).slice(0, 4);
    out.hscroll = { t: 'HSCROLL', k: 'page ' + (top[0] ? top[0].n.replace(/ ".*/, '') : '?'), px: Math.max(sw, bw) - W, culprits: top.map((w) => w.n + ' ->' + w.right) };
  }
  // ---- SMALL
  all.forEach((A) => {
    if (A.mk || inText(A.e) || A.ly.k === 'bar' && false) return;
    // (the target is the control and what is drawn inside it: a logo image that overflows its link is tappable too)
    let r = A.r; if (r.width < 23.5 || r.height < 23.5) { let L = r.left, T = r.top, R = r.right, B = r.bottom;
      A.e.querySelectorAll('img, svg, canvas').forEach((k) => { const q = k.getBoundingClientRect(); if (q.width > 1 && q.height > 1) { L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); } });
      r = { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T }; }
    if (r.width >= 23.5 && r.height >= 23.5) return;
    if (A.e.matches('input[type=range]') && r.width >= 24) return; // a slider: the thumb is the target, the track is wide
    const lab = A.e.closest('label'); if (lab && lab !== A.e) { const q = lab.getBoundingClientRect(); if (q.width >= 24 && q.height >= 24) return; } // a field inside the label box it fills (the box is the target)
    if (A.v.R - A.v.L < 2) return;
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const near = all.some((B) => B !== A && !B.e.contains(A.e) && !A.e.contains(B.e) && !(A.e.tagName === 'LABEL' && A.e.control === B.e) && B.v.L < cx + 12 && B.v.R > cx - 12 && B.v.T < cy + 12 && B.v.B > cy - 12);
    if (!near) return; // the spacing exception
    out.small.push({ t: 'SMALL', k: A.k, what: A.n, size: Math.round(r.width) + 'x' + Math.round(r.height) });
  });
  // ---- TEXT outside its control (no-overlap-p24's rule)
  all.forEach(({ e, n, k, v, btn }) => {
    const tag = e.tagName.toLowerCase(); if (/^(input|select|textarea)$/.test(tag) || !btn) return;
    if (!(e.innerText || '').trim()) return;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (r.width < 8 || r.height < 8) return;
    let wout = 0; const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t;
    while ((t = tw.nextNode())) { if (!t.textContent.trim()) continue; const pe = t.parentElement; if (hidden(pe)) continue;
      let clipK = false; for (let x = pe; x && x !== e; x = x.parentElement) { const c2 = getComputedStyle(x); if (c2.overflowX !== 'visible') { clipK = true; break; } }
      if (clipK) continue;
      const r2 = document.createRange(); r2.selectNodeContents(t);
      [...r2.getClientRects()].forEach((q) => { if (q.width < 1) return; wout = Math.max(wout, r.left - q.left, q.right - r.right, r.top - q.top - 1, q.bottom - r.bottom - 1); }); }
    if (cs.overflowX !== 'visible') wout = 0;
    const clipped = (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== 'ellipsis' && !/auto|scroll/.test(cs.overflowX) && !e.querySelector('img, svg, canvas, video')) ? e.scrollWidth - e.clientWidth : 0;
    if (wout > 2 || clipped > 2) out.text.push({ t: 'TEXT', k, what: n, px: Math.round(Math.max(wout, clipped)), how: clipped > 2 ? 'cut off' : 'outside' });
  });
  return out;
};

// ---------------- opening pages ----------------
const isTouch = (w) => w <= 1024;
async function newCtx(b, vp, o) {
  o = o || {};
  const touch = o.touch != null ? o.touch : isTouch(vp.width);
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: o.dsf || 1, isMobile: touch, hasTouch: touch, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
  const lang = o.lang || 'en';
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (u.startsWith(BASE)) return r.continue(); // (BASE may be the live site, for the "before" run)
    if (lang !== 'en' && /translate\.google(apis)?\.com|translate\.googleapis\.com|translate-pa\.googleapis\.com|www\.gstatic\.com|fonts\.gstatic\.com|www\.google\.com\/images/.test(u)) return r.continue();
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await ctx.addInitScript(([skip, lang, ts]) => {
    if (sessionStorage.getItem('p28-init')) return; sessionStorage.setItem('p28-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (ts) localStorage.setItem('sl-text-size', String(ts));
    if (lang !== 'en') { localStorage.setItem('sl-lang', lang); localStorage.setItem('sl-lang-at', String(Date.now())); document.cookie = 'googtrans=/en/' + lang + '; path=/'; }
  }, [SKIP, lang, o.ts || 0]);
  return ctx;
}
async function openPage(ctx, url, o) {
  o = o || {};
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e.message).slice(0, 160) + ' @' + String((e.stack || '').split('\n')[1] || '').trim().slice(0, 120)));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  if (o.fontPx) { const s = await ctx.newCDPSession(p); await s.send('Page.setFontSizes', { fontSizes: { standard: o.fontPx, fixed: Math.round(o.fontPx * 0.8125) } }); }
  await p.goto(BASE + (url || PAGE), { waitUntil: url ? 'load' : 'domcontentloaded', timeout: 180000 });
  if (!url) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
    if (!o.keepHero) { await p.waitForTimeout(500); await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(900); }
  }
  if (o.lang && o.lang !== 'en') { await p.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(4000); }
  await p.waitForTimeout(700);
  return p;
}
const ev = (p, js, a) => p.evaluate(js, a);
const tab = (id) => async (p) => { await ev(p, (i) => { const t = document.getElementById(i); t.scrollIntoView({ block: 'center' }); t.click(); }, id); await p.waitForTimeout(1300); };
const byText = (p, sel, re) => ev(p, ([s, r]) => { const rx = new RegExp(r, 'i'); const b = [...document.querySelectorAll(s)].find((x) => x.offsetParent !== null && rx.test(x.textContent)); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; }, [sel, re]);
const toMap = async (p) => { await tab('tab-map')(p); await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_MAP_SELECT_COUNTRY, null, { timeout: 60000 }).catch(() => {});
  await ev(p, () => { const g = document.getElementById('globe-stage'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - (innerWidth <= 600 ? 4 : 90)); }); await p.waitForTimeout(900); };
const SP = 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html';
const SP_LONG = 'species/dermal-s-cylindrical-snake-crombie-s-stripe-lipped-snake-hologerrhum-dermali.html';
const SP_LONG2 = 'species/middle-american-burrowing-snake-quadrivirgatum-adelphicos-quadrivirgatum.html';
// each state: [id, how, page ('app' | 'app-hero' | url), key (used by sweep / rotate / lang)]
const STATES = [
  ['home-hero', async (p) => { await p.waitForTimeout(400); }, 'app-hero', 1],
  ['home-top', async (p) => { await ev(p, () => window.scrollTo(0, 0)); await p.waitForTimeout(500); }, 'app', 1],
  ['home-panels', async (p) => { await ev(p, () => { const t = document.querySelector('.tabs'); window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - innerHeight * 0.8)); }); await p.waitForTimeout(600); }, 'app', 1],
  ['tabs', async (p) => { await ev(p, () => { const t = document.querySelector('.tabs'); window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - 60)); }); await p.waitForTimeout(600); }, 'app', 1],
  ['search', async (p) => { await ev(p, () => { const s = document.getElementById('search'); s.scrollIntoView({ block: 'center' }); s.focus(); s.value = 'rattlesnake'; s.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(1200); }, 'app', 1],
  ['filters-many', async (p) => {
    await ev(p, () => { const s = document.getElementById('search'); if (s) { s.value = 'a'; s.dispatchEvent(new Event('input', { bubbles: true })); } }); await p.waitForTimeout(700);
    await ev(p, () => { const b = document.querySelector('.sl-fbtn'); if (b) b.click(); }); await p.waitForTimeout(600);
    await ev(p, () => { document.querySelectorAll('details.fsec').forEach((d) => d.open = true); const c = [...document.querySelectorAll('.fsec button, .fsec .chip, .fsec [data-f]')].filter((b) => b.offsetParent); [0, 2, 4, 7, 10, 13].forEach((i) => c[i] && c[i].click()); });
    await p.waitForTimeout(700);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    await ev(p, () => { const f = document.getElementById('fbar') || document.getElementById('grid'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); }); await p.waitForTimeout(800);
  }, 'app', 1],
  ['filters-open', async (p) => {
    await ev(p, () => { const b = document.querySelector('.sl-fbtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } }); await p.waitForTimeout(700);
    await ev(p, () => { document.querySelectorAll('details.fsec').forEach((d) => d.open = true); const c = [...document.querySelectorAll('.fsec button, .fsec .chip, .fsec [data-f]')].filter((b) => b.offsetParent); [0, 2, 4].forEach((i) => c[i] && c[i].click()); });
    await p.waitForTimeout(700);
  }, 'app', 0],
  ['cards', async (p) => { await ev(p, () => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent); const k = c[Math.min(c.length - 1, 4)]; window.scrollTo(0, k.getBoundingClientRect().top + scrollY - innerHeight * 0.3); }); await p.waitForTimeout(1000); }, 'app', 1],
  ['footer', async (p) => { for (let i = 0; i < 3; i++) { await ev(p, () => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(700); } }, 'app', 1],
  ['map', toMap, 'app', 1],
  ['map-layers', async (p) => { await toMap(p); await ev(p, () => { const b = document.getElementById('layers-btn'); if (b) b.click(); }); await p.waitForTimeout(900); }, 'app', 1],
  ['map-panel', async (p) => { await toMap(p); await ev(p, () => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(2500); }, 'app', 1],
  ['map-full', async (p) => { await toMap(p); await p.click('#globe-full', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1500); }, 'app', 1],
  ['map-full-panel', async (p) => { await toMap(p); await p.click('#globe-full', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(900); await ev(p, () => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(2200); }, 'app', 0],
  ['sightings-explore', async (p) => { await tab('tab-sightings')(p); await p.click('.sjx-switch [data-v="explore"]', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(1800); }, 'app', 1],
  ['sightings-mine', async (p) => { await tab('tab-sightings')(p); await p.click('#sj-tab-mine', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(1500); }, 'app', 0],
  ['want-to-see', tab('tab-wish'), 'app', 0],
  ['following', tab('tab-follow'), 'app', 0],
  ['quiz', tab('tab-quiz'), 'app', 1],
  ['camera', tab('tab-cam'), 'app', 0],
  ['settings', async (p) => { await ev(p, () => window.SL_OPEN_SETTINGS('display')); await p.waitForTimeout(900); }, 'app', 1],
  ['settings-quiz', async (p) => { await ev(p, () => window.SL_OPEN_SETTINGS('quiz')); await p.waitForTimeout(900); }, 'app', 1],
  ['settings-notify', async (p) => { await ev(p, () => window.SL_OPEN_SETTINGS('notify')); await p.waitForTimeout(900); }, 'app', 0],
  ['achievements', async (p) => { await ev(p, () => { const b = document.getElementById('sl-ach-btn'); b.scrollIntoView({ block: 'center' }); b.click(); }); await p.waitForTimeout(1200); }, 'app', 1],
  ['install', async (p) => { await ev(p, () => { window.scrollTo(0, 0); const b = document.getElementById('install-btn'); if (b) b.click(); }); await p.waitForTimeout(1200); }, 'app', 1],
  ['plus', async (p) => { await ev(p, () => window.scrollTo(0, 0)); const okk = await byText(p, 'button, a', '^\\s*Learn more\\s*$'); if (!okk) await ev(p, () => { const b = document.querySelector('.sl-plus-b, #slp-btn, [data-sl-plus]'); if (b) b.click(); }); await p.waitForTimeout(1400); }, 'app', 1],
  ['advent', async (p) => { await byText(p, 'button, a', 'Advent'); await p.waitForTimeout(1500); }, 'app', 1],
  ['xmas-tasks', async (p) => { await byText(p, 'button, a', 'Tasks'); await p.waitForTimeout(1500); }, 'app', 0],
  ['xmas-cabin', async (p) => { const okk = await byText(p, '.tabs button, .tab-btn', 'Cabin'); if (!okk) await byText(p, 'button, a', 'Cabin');
    await p.waitForFunction(() => document.querySelector('#xm-cabin .xc-scene') && !document.querySelector('#xm-cabin .xc-load:not([hidden])'), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500); }, 'app', 1],
  ['newyear', async (p) => { await ev(p, () => window.scrollTo(0, 0)); const okk = await ev(p, () => { const b = [...document.querySelectorAll('button, a')].find((x) => x.offsetParent && /countdown|new year/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.closest('[class*="cd"], [class*="ny"], [id*="cd"], [id*="ny"]') ? 'new year' : ''))); if (b) { b.click(); return true; } return false; }); await p.waitForTimeout(1800); }, 'app', 1],
  ['whats-new', async (p) => { await ev(p, () => { const v = document.querySelector('.sl-ver'); if (v) v.click(); }); await p.waitForTimeout(1200); }, 'app', 0],
  ['language-menu', async (p) => { await ev(p, () => window.SL_LANG && window.SL_LANG.open()); await p.waitForTimeout(800); }, 'app', 0],
  ['share', async (p) => { await ev(p, () => { const b = document.getElementById('share-btn'); if (b) b.click(); }); await p.waitForTimeout(900); }, 'app', 0],
  ['photo-viewer', async (p) => {
    await ev(p, () => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[1]; window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 150); }); await p.waitForTimeout(800);
    const r = await ev(p, () => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => { const r = c.getBoundingClientRect(); return c.offsetParent && r.top > -10 && r.top < innerHeight - 200; })[0]; if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.width / (window.SL_PHOTO_AR || 2.5) / 2 }; });
    if (r) await p.mouse.click(r.x, r.y); await p.waitForTimeout(1500); }, 'app', 0],
  ['species', async (p) => { await p.waitForTimeout(500); }, SP, 1],
  ['species-long', async (p) => { await p.waitForTimeout(500); }, SP_LONG, 1],
  ['species-long2', async (p) => { await p.waitForTimeout(500); }, SP_LONG2, 0],
  ['species-mid', async (p) => { await ev(p, () => window.scrollTo(0, document.documentElement.scrollHeight * 0.45)); await p.waitForTimeout(900); }, SP, 0],
  ['species-bottom', async (p) => { await ev(p, () => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(900); }, SP, 0],
  ['viewer-3d', async (p) => { await p.click('.sp-realbtn', { timeout: 5000 }).catch(() => {}); await p.waitForFunction(() => window.__sp3d || document.querySelector('canvas.sp3d-canvas'), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(2500); }, SP, 1],
  ['country-page', async (p) => { await p.waitForTimeout(600); }, 'species/country/brazil.html', 0],
  ['install-page', async (p) => { await p.waitForTimeout(600); }, 'install.html', 0],
];
const PORTRAIT = [[320, 640], [360, 780], [375, 667], [390, 844], [430, 932], [600, 960], [768, 1024], [1024, 1366], [1280, 900], [1440, 900], [1920, 1080]];
const LANDSCAPE = [[640, 360], [740, 360], [844, 390], [932, 430], [1024, 768]];
const WSEL = process.env.W ? process.env.W.split(',').map(Number) : null;
// the states used for zoom and bigger fonts (the busiest screens: header, panels, tabs, filters, cards, map, quiz, settings, species)
const ZSTATES = ['home-top', 'home-panels', 'tabs', 'filters-many', 'cards', 'footer', 'map', 'map-panel', 'quiz', 'settings', 'settings-quiz', 'achievements', 'species'];

function record(mode, tag, state, r, extra) {
  const issues = [].concat(r.overlaps, r.blocked, r.hotspot || [], r.offscreen, r.cut, r.small, r.text, r.hscroll ? [r.hscroll] : []);
  report.push(Object.assign({ mode, tag, state, controls: r.n, issues }, extra || {}));
  return issues;
}
const fmt = (x) => x.t + ' ' + (x.what || x.up || x.k) + (x.lo ? ' ON ' + x.lo : '') + (x.by ? ' UNDER ' + x.by : '') + (x.why ? ' (' + x.why + ')' : '') + (x.px != null ? ' ' + x.px + 'px' : '') + (x.size ? ' ' + x.size : '') + (x.culprits ? ' [' + x.culprits.join('; ') + ']' : '');
async function scanAndReport(p, mode, tag, id, extra) {
  await p.waitForTimeout(350);
  let r = await p.evaluate(SCAN, {});
  // (something found: look again 0.9 s later - the hearts / tags layer over the cards re-places itself after a resize or after
  // Google Translate re-flows the cards; only what is still wrong once the page has settled counts)
  if ([].concat(r.overlaps, r.blocked, r.offscreen, r.cut, r.small, r.text, r.hotspot || []).length || r.hscroll) { await p.waitForTimeout(900); r = await p.evaluate(SCAN, {}); }
  // (no control at all: the state did not open - e.g. a panel that failed to appear on a slow machine - that is not a pass)
  if (!r.n) { await p.waitForTimeout(1500); r = await p.evaluate(SCAN, {}); }
  if (!r.n) { ok(false, `${mode} ${tag} ${id}: nothing to check - the state did not open`); return []; }
  const issues = record(mode, tag, id, r, extra);
  ok(issues.length === 0, `${mode} ${tag} ${id}: ${r.n} controls${issues.length ? ' - ' + issues.slice(0, 6).map(fmt).join(' | ') + (issues.length > 6 ? ' | +' + (issues.length - 6) + ' more' : '') : ' - no overlap, obstruction, overflow, cut-off or tiny control'}`);
  if (SHOTS && issues.length && !process.env.NOSHOTS) await p.screenshot({ path: path.join(SHOTS, (mode + '-' + tag + '-' + id).replace(/[^\w.-]+/g, '-') + '.jpg'), type: 'jpeg', quality: 70 }).catch(() => {});
  return issues;
}

(async () => {
  let b = await chromium.launch({ args: GL });
  const relaunch = async () => { try { await b.close(); } catch (e) {} b = await chromium.launch({ args: GL }); };
  const t0 = Date.now();
  const run = async (label, fn) => { try { await fn(); } catch (e) { if (/has been closed|Browser closed|crashed|Target closed/i.test(String(e.message))) await relaunch(); ok(false, label + ': could not be run - ' + String(e.message).slice(0, 200)); } };
  // SHARD=i/n runs every n-th state (for running several copies side by side)
  const SH = (process.env.SHARD || '').split('/').map(Number);
  const states = STATES.filter((s, i) => (!ONLY || ONLY.includes(s[0])) && (!SH[1] || i % SH[1] === SH[0]));
  try {
    /* ---------------- matrix ---------------- */
    if (MODES.includes('matrix')) {
      const sizes = PORTRAIT.concat(LANDSCAPE).filter(([w]) => !WSEL || WSEL.includes(w));
      const classes = [sizes.filter(([w]) => isTouch(w)), sizes.filter(([w]) => !isTouch(w))].filter((c) => c.length);
      // (a state in real full screen cannot be resized - the browser window is full screen - so it gets a fresh page per size)
      const FRESH = /full/;
      for (const [id, fn, where] of states) for (const cls of (FRESH.test(id) ? classes.flat().map((s) => [s]) : classes)) await run(`matrix ${id}`, async () => {
        const ctx = await newCtx(b, { width: cls[0][0], height: cls[0][1] });
        const p = await openPage(ctx, /^app/.test(where) ? null : where, { keepHero: where === 'app-hero' });
        await fn(p);
        for (const [w, h] of cls) {
          if (w !== cls[0][0] || h !== cls[0][1]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); }
          await scanAndReport(p, 'matrix', w + 'x' + h, id);
        }
        ok(p.errs.length === 0, `matrix ${id} (${cls.length} sizes): no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      });
      console.log(`  (matrix done, ${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    /* ---------------- continuous resize sweep ---------------- */
    if (MODES.includes('sweep')) {
      const STEP = +(process.env.SWEEP_STEP || 16);
      const keyStates = states.filter((s) => ['home-top', 'home-panels', 'tabs', 'filters-many', 'cards', 'map', 'map-panel', 'quiz', 'settings', 'species', 'footer', 'sightings-explore'].includes(s[0]));
      for (const [id, fn, where] of keyStates) for (const touch of [true, false]) await run(`sweep ${id}`, async () => {
        const from = touch ? 320 : 1025, to = touch ? 1024 : 1440;
        const ctx = await newCtx(b, { width: from, height: 800 }, { touch });
        const p = await openPage(ctx, /^app/.test(where) ? null : where);
        await fn(p);
        const bad = new Map();
        for (let w = from; w <= to; w += STEP) {
          await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(280);
          let r = await p.evaluate(SCAN, {});
          // (something found: look again 0.9 s later - layers that follow the cards re-place themselves ~200 ms after a resize;
          // only what is still wrong once the page has settled counts)
          if ([].concat(r.overlaps, r.blocked, r.offscreen, r.cut, r.small, r.text, r.hotspot || []).length || r.hscroll) { await p.waitForTimeout(900); r = await p.evaluate(SCAN, {}); }
          const issues = record('sweep', w + 'x800', id, r, { touch });
          issues.forEach((x) => { const k = x.t + ' ' + x.k; if (!bad.has(k)) bad.set(k, { x, ws: [] }); bad.get(k).ws.push(w); });
          if (SHOTS && issues.length && !process.env.NOSHOTS && !bad.__shot) { bad.__shot = 1; await p.screenshot({ path: path.join(SHOTS, ('sweep-' + id + '-' + w).replace(/[^\w.-]+/g, '-') + '.jpg'), type: 'jpeg', quality: 70 }).catch(() => {}); }
        }
        const list = [...bad.values()].map((o) => fmt(o.x) + ' @' + (o.ws.length > 3 ? o.ws[0] + '-' + o.ws[o.ws.length - 1] + ' (' + o.ws.length + ' widths)' : o.ws.join(',')));
        ok(bad.size === 0, `sweep ${id} ${touch ? 'touch' : 'mouse'} ${from}->${to} step ${STEP}: ${bad.size ? list.slice(0, 8).join(' | ') : 'no failure at any width'}`);
        ok(p.errs.length === 0, `sweep ${id}: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      });
      console.log(`  (sweep done, ${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    /* ---------------- rotation ---------------- */
    if (MODES.includes('rotate')) {
      const rs = states.filter((s) => ['home-top', 'tabs', 'map', 'map-panel', 'quiz', 'settings', 'species', 'viewer-3d', 'sightings-explore', 'achievements'].includes(s[0]));
      for (const [pw, ph] of [[390, 844], [430, 932], [768, 1024]]) for (const [id, fn, where] of rs) await run(`rotate ${id}`, async () => {
        const ctx = await newCtx(b, { width: pw, height: ph }, { touch: true });
        const p = await openPage(ctx, /^app/.test(where) ? null : where);
        await fn(p);
        for (const [w, h, lab] of [[pw, ph, 'portrait'], [ph, pw, 'landscape'], [pw, ph, 'portrait-again']]) {
          await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(900);
          await scanAndReport(p, 'rotate', `${pw}x${ph}-${lab}`, id);
        }
        await ctx.close();
      });
      console.log(`  (rotate done, ${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    /* ---------------- browser zoom ---------------- */
    if (MODES.includes('zoom')) {
      const zs = states.filter((s) => ZSTATES.includes(s[0]));
      for (const [win, wh] of [[1280, 800], [1440, 900]]) for (const z of [1.25, 1.5, 2]) {
        const vp = { width: Math.round(win / z), height: Math.round(wh / z) };
        for (const [id, fn, where] of zs) await run(`zoom ${id}`, async () => {
          const ctx = await newCtx(b, vp, { dsf: z, touch: false });
          const p = await openPage(ctx, /^app/.test(where) ? null : where, { keepHero: where === 'app-hero' });
          await fn(p);
          await scanAndReport(p, 'zoom', `${win}x${wh}@${Math.round(z * 100)}%`, id);
          await ctx.close();
        });
      }
      console.log(`  (zoom done, ${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    /* ---------------- larger fonts ---------------- */
    if (MODES.includes('font')) {
      const fsx = states.filter((s) => ZSTATES.includes(s[0]));
      for (const [w, h] of [[360, 780], [768, 1024], [1280, 900]]) for (const f of [{ fontPx: 20 }, { fontPx: 24 }, { ts: 130 }]) for (const [id, fn, where] of fsx) await run(`font ${id}`, async () => {
        const ctx = await newCtx(b, { width: w, height: h }, { ts: f.ts });
        const p = await openPage(ctx, /^app/.test(where) ? null : where, { fontPx: f.fontPx, keepHero: where === 'app-hero' });
        await fn(p);
        await scanAndReport(p, 'font', `${w}x${h}-${f.fontPx ? 'browser' + f.fontPx + 'px' : 'SnakeList-XL'}`, id);
        await ctx.close();
      });
      console.log(`  (font done, ${Math.round((Date.now() - t0) / 1000)} s)`);
    }
    /* ---------------- languages (real Google Translate) ---------------- */
    if (MODES.includes('lang')) {
      const main = (process.env.LANGS || 'pt,de,fr,es').split(',').filter(Boolean), extra = (process.env.LANGX != null ? process.env.LANGX : 'it,nl,pl,ru,fi,ar,ja,ta').split(',').filter(Boolean);
      const ls = states.filter((s) => s[3] && !/viewer-3d|newyear|advent|xmas/.test(s[0]));
      for (const lang of main.concat(extra)) {
        const sizes = main.includes(lang) ? [[320, 640], [360, 780], [390, 844], [844, 390], [768, 1024], [1280, 900]] : [[360, 780], [1280, 900]];
        // (full-screen states cannot be resized inside one page: the matrix covers them with a fresh page per size)
        const st = main.includes(lang) ? ls.filter((s) => !/full/.test(s[0])) : ls.filter((s) => ['home-top', 'tabs', 'quiz', 'settings-quiz', 'species'].includes(s[0]));
        const classes = [sizes.filter(([w]) => isTouch(w)), sizes.filter(([w]) => !isTouch(w))].filter((c) => c.length);
        for (const [id, fn, where] of st) for (const cls of classes) await run(`lang ${lang} ${id}`, async () => {
          const ctx = await newCtx(b, { width: cls[0][0], height: cls[0][1] }, { lang });
          const p = await openPage(ctx, /^app/.test(where) ? null : where, { lang, keepHero: where === 'app-hero' });
          await fn(p);
          const tr = await ev(p, () => /translated-/.test(document.documentElement.className));
          for (const [w, h] of cls) {
            if (w !== cls[0][0] || h !== cls[0][1]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); }
            await scanAndReport(p, 'lang', `${lang}-${w}x${h}`, id, { translated: tr });
          }
          ok(tr, `lang ${lang} ${id}: the page is really translated by Google`);
          await ctx.close();
        });
        console.log(`  (lang ${lang} done, ${Math.round((Date.now() - t0) / 1000)} s)`);
        if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
      }
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
  // summary: each distinct problem once, with where it was seen
  const agg = new Map();
  report.forEach((r) => (r.issues || []).forEach((x) => { const k = x.t + ' ' + x.k; if (!agg.has(k)) agg.set(k, { x, where: [] }); agg.get(k).where.push(r.mode + ':' + r.tag + ':' + r.state); }));
  console.log('\nDistinct problems: ' + agg.size);
  [...agg.values()].sort((a, b) => b.where.length - a.where.length).slice(0, 80).forEach((o) => console.log('  ' + o.where.length + 'x  ' + fmt(o.x) + '   e.g. ' + o.where.slice(0, 3).join(', ')));
  console.log('\n' + passes + ' passed, ' + fails + ' failed (' + Math.round((Date.now() - t0) / 1000) + ' s)');
})();
