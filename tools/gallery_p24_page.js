// ==== gallery-p24 (24 Dec 2026, Eduardo: "Snakelist should let you see more than one photo.") - species page photo gallery ====
// Copied into species/sp.js by build_species.py. The page carries its extra photos in #g24-data (from species-photos/gallery.json,
// written by tools/gallery_photos.py: iNaturalist, research grade, CC0 / CC BY, annotated Alive, matched by taxon id) and an
// empty thumbnail row (.g24-strip, its height kept so nothing jumps). With two or more photos the hero photo becomes a gallery:
// left / right arrows (always shown on touch screens, brighter when pointed at), "Photo 1 of 8", a swipe that follows the finger
// (vertical scrolling and pinch-zoom stay the browser's), arrow keys while the gallery has focus, and a tap on the photo opens it
// full screen (zoom, arrows, counter, credit, licence, source, See more info, Explore in 3D). Only the photo on screen and its
// neighbours are fetched (iNaturalist's 500 px copy; 1024 px full screen; the original only when zoomed in).
(function () {
  var dj = document.getElementById('g24-data'), fig = document.querySelector('.sp-head .sp-photo.fg-ph');
  if (!dj || !fig) return;
  var G; try { G = JSON.parse(dj.textContent); } catch (e) { return; }
  var im0 = fig.querySelector('img'), cap = fig.querySelector('figcaption');
  if (!im0 || !cap || !G || !G.x) return;
  var D = document, OD = 'https://inaturalist-open-data.s3.amazonaws.com/photos/';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function U(r, s) { return (r[9] ? 'https://' + r[9] + '/photos/' : OD) + r[0] + '/' + s + '.' + r[1]; }
  function el(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var SVG = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var LEFT = SVG('M15 18l-6-6 6-6'), RIGHT = SVG('M9 18l6-6-6-6');
  // Photo: <photographer> · iNaturalist (the photo's page) · CC BY 4.0 / CC0 1.0 (the deed) · what SnakeList changed
  function credit(r, mods) {
    var lic = r[5] ? ['https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'] : ['https://creativecommons.org/publicdomain/zero/1.0/', 'CC0 1.0'];
    return 'Photo: ' + esc(r[4] || 'iNaturalist user') + ' &middot; <a href="https://www.inaturalist.org/photos/' + r[0] + '" rel="noopener">iNaturalist</a> &middot; <a href="' + lic[0] + '" rel="license noopener">' + lic[1] + '</a> &middot; ' + (mods || 'Resized');
  }
  // what iNaturalist itself records about the photo's snake (life stage, sex, subspecies) - never guessed
  function tags(r) { var t = (r && r[7] || []).slice(); if (r && r[8]) t.push('Subspecies ' + r[8]); return t; }
  var name = G.name || '', sci = G.sci || '';
  var P = [{ hero: 1, r: G.lead ? G.x[0] : null, cap: cap.innerHTML, src: im0.currentSrc || im0.src }];
  G.x.slice(G.lead ? 1 : 0).forEach(function (r) { P.push({ r: r }); });
  var N = P.length;
  if (N < 2) return; // one photo: the page stays exactly as it was (no arrows, no counter)
  fig.classList.add('g24');
  // ---- the gallery on the page ----
  var vp = el('div', 'g24-vp'), tr = el('div', 'g24-track');
  vp.tabIndex = 0; vp.setAttribute('role', 'region'); vp.setAttribute('aria-roledescription', 'carousel');
  vp.setAttribute('aria-label', 'Photos of ' + name + ': ' + N + ' photos. Use the left and right arrow keys to move between them.');
  im0.parentNode.insertBefore(vp, im0); vp.appendChild(tr);
  P.forEach(function (p, i) {
    var s = el('div', 'g24-sl' + (i ? ' g24-x' : ''));
    s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N);
    if (i === 0) s.appendChild(im0);
    else {
      var bg = el('span', 'g24-bg'), im = new Image(); bg.setAttribute('aria-hidden', 'true');
      im.alt = 'Photo ' + (i + 1) + ' of ' + N + ': ' + name + (sci && sci !== name ? ' (' + sci + ')' : '') + (tags(p.r).length ? ', ' + tags(p.r).join(', ').toLowerCase() : '');
      im.decoding = 'async'; im.draggable = false; im.width = p.r[2]; im.height = p.r[3];
      s.appendChild(bg); s.appendChild(im); p.img = im; p.bg = bg; s.setAttribute('aria-hidden', 'true');
    }
    p.sl = s; tr.appendChild(s);
  });
  var prev = el('button', 'g24-nav g24-prev', LEFT), next = el('button', 'g24-nav g24-next', RIGHT);
  prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
  var count = el('p', 'g24-count'); count.setAttribute('aria-live', 'polite');
  vp.appendChild(prev); vp.appendChild(next); vp.appendChild(count);
  var pbg = fig.querySelector('.p18-bg'); if (pbg) P[0].sl.insertBefore(pbg, im0); // (a small built-in photo's soft blurred copy moves with it)
  // the thumbnails (the row is in the page already, so its space is kept from the start)
  var strip = D.querySelector('.g24-strip'), TH = [];
  if (strip) {
    strip.innerHTML = '';
    strip.removeAttribute('aria-hidden'); strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', 'Choose a photo of ' + name);
    P.forEach(function (p, i) {
      var b = el('button', 'g24-th'), t = new Image(); b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N);
      t.alt = ''; t.width = 56; t.height = 56; t.loading = 'lazy'; t.decoding = 'async'; t.draggable = false;
      t.src = p.hero ? (im0.getAttribute('data-fb') || p.src) : U(p.r, 'square');
      t.onerror = function () { b.classList.add('g24-th-err'); t.removeAttribute('src'); };
      b.appendChild(t); b.addEventListener('click', function () { go(i); }); strip.appendChild(b); TH.push(b);
    });
    // "View all photos" (Eduardo, 24 Dec): every photo of this snake at once, in a grid (also on phones, where the thumbnails hide)
    var va = el('button', 'g24-all-btn', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg><span>View all ' + N + ' photos</span>');
    va.type = 'button'; va.setAttribute('aria-haspopup', 'dialog'); va.addEventListener('click', function () { openAll(); }); strip.appendChild(va);
  }
  // only the photo on screen and its neighbours are fetched
  function want(i) {
    var p = P[i]; if (!p || p.hero || p.req) return; p.req = 1;
    p.sl.classList.add('g24-ld');
    p.img.onload = function () { p.sl.classList.remove('g24-ld'); p.bg.style.backgroundImage = 'url("' + (p.img.currentSrc || p.img.src) + '")'; };
    p.img.onerror = function () { p.sl.classList.remove('g24-ld'); p.sl.classList.add('g24-err');
      if (!p.sl.querySelector('.g24-errm')) p.sl.appendChild(el('p', 'g24-errm', 'This photo could not be loaded right now. <a href="https://www.inaturalist.org/photos/' + p.r[0] + '" rel="noopener">See it on iNaturalist</a>')); };
    p.img.sizes = '(min-width:900px) 640px, 100vw';
    p.img.srcset = U(p.r, 'medium') + ' 500w, ' + U(p.r, 'large') + ' 1024w';
    p.img.src = U(p.r, 'medium');
  }
  var cur = 0;
  function label(i) { var t = tags(P[i].r); return 'Photo ' + (i + 1) + ' of ' + N + (t.length ? ' \u00b7 ' + t.join(' \u00b7 ') : ''); }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N - 1, i));
    var moved = i !== cur; cur = i;
    tr.style.transition = quiet || RM ? 'none' : '';
    tr.style.transform = 'translate3d(' + (-100 * i) + '%,0,0)';
    P.forEach(function (p, k) { if (k === i) p.sl.removeAttribute('aria-hidden'); else p.sl.setAttribute('aria-hidden', 'true'); });
    want(i); want(i + 1); want(i - 1);
    cap.innerHTML = i === 0 ? P[0].cap : credit(P[i].r);
    count.textContent = label(i);
    prev.disabled = i === 0; next.disabled = i === N - 1;
    TH.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if (strip && TH[i]) { var b = TH[i], l = b.offsetLeft - strip.offsetLeft, r = l + b.offsetWidth; if (l < strip.scrollLeft) strip.scrollLeft = l - 8; else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth + 8; }
    return moved;
  }
  prev.addEventListener('click', function (e) { e.stopPropagation(); go(cur - 1); });
  next.addEventListener('click', function (e) { e.stopPropagation(); go(cur + 1); });
  vp.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === vp) { e.preventDefault(); openViewer(cur); }
  });
  if (strip) strip.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); if (TH[cur]) TH[cur].focus({ preventScroll: true }); }
  });
  // swipe: the photos follow the finger sideways; a flick or more than a fifth of the width moves on (two fingers = the browser's zoom)
  var sw = null, dragged = false;
  vp.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.g24-nav')) { sw = null; return; }
    sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: false, w: vp.clientWidth };
    dragged = false;
  });
  vp.addEventListener('pointermove', function (e) {
    if (!sw || e.pointerId !== sw.id) return;
    var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { sw.on = true; try { vp.setPointerCapture(e.pointerId); } catch (_) {} } else if (Math.abs(dy) > 10) { sw = null; return; } else return; }
    dragged = true;
    var edge = (cur === 0 && dx > 0) || (cur === N - 1 && dx < 0) ? 0.3 : 1; // a soft stop at the first and last photo
    tr.style.transition = 'none'; tr.style.transform = 'translate3d(calc(' + (-100 * cur) + '% + ' + (dx * edge) + 'px),0,0)';
  });
  function swEnd(e) {
    if (!sw || e.pointerId !== sw.id) return;
    var s = sw; sw = null; if (!s.on) return;
    var dx = e.clientX - s.x, v = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    var to = cur; if (e.type === 'pointerup' && (Math.abs(dx) > s.w * 0.2 || (v > 0.45 && Math.abs(dx) > 30))) to = cur + (dx < 0 ? 1 : -1);
    tr.style.transition = ''; go(to);
    setTimeout(function () { dragged = false; }, 50);
  }
  vp.addEventListener('pointerup', swEnd); vp.addEventListener('pointercancel', swEnd);
  vp.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // a tap / click on the photo: full screen (in the capture phase, so the page's single-photo viewer does not open as well)
  vp.addEventListener('click', function (e) { if (e.target.closest('.g24-nav')) return; e.stopPropagation(); e.preventDefault(); if (dragged) { dragged = false; return; } openViewer(cur); }, true);
  im0.style.cursor = 'zoom-in';
  go(0, true);

  // ---- full screen ----
  function openViewer(start) {
    var i = start, op = D.activeElement;
    var o = el('div', 'sp-lb g24-lb'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    var fr = el('div', 'sp-lb-f g24-lbf'), big = new Image(); big.draggable = false; fr.appendChild(big);
    var ld = el('span', 'g24-spin'); ld.setAttribute('aria-hidden', 'true'); fr.appendChild(ld);
    var lp = el('button', 'g24-nav g24-lnav g24-prev', LEFT), ln = el('button', 'g24-nav g24-lnav g24-next', RIGHT);
    lp.type = ln.type = 'button'; lp.setAttribute('aria-label', 'Previous photo'); ln.setAttribute('aria-label', 'Next photo');
    var zb = el('div', 'sp-lb-z', '<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Fit the photo">&#8635;</button>');
    var cp = el('div', 'g24-lbc'), nm = el('p', 'g24-lbn'), ct = el('p', 'g24-lbk'), cr = el('p', 'g24-lbcr'), acts = el('div', 'g24-lba');
    nm.innerHTML = '<b>' + esc(name) + '</b>' + (sci && sci !== name ? ' <i>' + esc(sci) + '</i>' : ''); ct.setAttribute('aria-live', 'polite');
    var more = el('a', 'g24-btn g24-more', 'See more info'); more.href = '#h-qf';
    more.addEventListener('click', function (e) { e.preventDefault(); close(); var q = D.getElementById('h-qf') || D.querySelector('.fg-lead'); if (q) q.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); });
    acts.appendChild(more);
    var rb = D.querySelector('.sp-realbtn');
    if (rb) { var b3 = el('button', 'g24-btn g24-3d', 'Explore in 3D'); b3.type = 'button'; b3.addEventListener('click', function () { close(); rb.click(); }); acts.appendChild(b3); }
    cp.appendChild(nm); cp.appendChild(ct); cp.appendChild(cr); cp.appendChild(acts);
    var hint = el('p', 'sp-lb-h', 'Pinch, scroll or double-tap to zoom &middot; swipe or use the arrows for the next photo');
    var x = el('button', 'sp-lb-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    o.appendChild(fr); o.appendChild(zb); o.appendChild(cp); o.appendChild(hint); o.appendChild(lp); o.appendChild(ln); o.appendChild(x);
    D.body.appendChild(o); D.documentElement.classList.add('g24-lock');
    try { x.focus({ preventScroll: true }); } catch (e) {}
    var Z = { k: 1, x: 0, y: 0 }, PT = {}, last = null, pin = null, moved = false, tap = 0, full = '';
    function ap(an) { var w = fr.clientWidth, h = fr.clientHeight, mx = (Z.k - 1) * w / 2, my = (Z.k - 1) * h / 2; Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
      big.style.transition = an ? 'transform .18s ease-out' : 'none'; big.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.k + ')'; fr.classList.toggle('zoomed', Z.k > 1.01);
      if (Z.k >= 1.6 && full) { var u = full; full = ''; var O = new Image(); O.onload = function () { if (O.dataset.i == i) big.src = O.src; }; O.dataset.i = i; O.src = u; } }
    function zt(k, cx, cy, an) { k = Math.max(1, Math.min(6, k)); var w = fr.clientWidth, h = fr.clientHeight, ox = cx - w / 2, oy = cy - h / 2; Z.x = ox - (ox - Z.x) * k / Z.k; Z.y = oy - (oy - Z.y) * k / Z.k; Z.k = k; ap(an); }
    function z0(an) { Z.k = 1; Z.x = 0; Z.y = 0; ap(an); }
    function show(j, dir) {
      j = Math.max(0, Math.min(N - 1, j)); i = j; var p = P[j];
      z0(false);
      var w = p.hero ? (im0.naturalWidth || 3) : p.r[2], h = p.hero ? (im0.naturalHeight || 2) : p.r[3];
      fr.style.setProperty('--ar', (w / h).toFixed(4));
      fr.classList.remove('g24-in-l', 'g24-in-r'); if (dir && !RM) { void fr.offsetWidth; fr.classList.add(dir < 0 ? 'g24-in-l' : 'g24-in-r'); }
      big.alt = p.hero ? im0.alt : (p.img && p.img.alt) || name;
      var s0, L, O;
      if (p.hero) { s0 = p.src; L = /\/medium\./.test(s0) ? s0.replace('/medium.', '/large.') : ''; O = L ? s0.replace('/medium.', '/original.') : ''; }
      else { s0 = U(p.r, 'medium'); L = U(p.r, 'large'); O = U(p.r, 'original'); }
      big.onerror = function () { if (big.src !== s0 && s0) big.src = s0; };
      big.src = s0; full = O;
      if (L) { fr.classList.add('g24-ldg'); var Li = new Image(); Li.onload = function () { if (i === j) { big.src = L; fr.classList.remove('g24-ldg'); } }; Li.onerror = function () { if (i === j) fr.classList.remove('g24-ldg'); }; Li.src = L; }
      else fr.classList.remove('g24-ldg');
      // the neighbours' large copies come next, so the arrows feel instant
      [j - 1, j + 1].forEach(function (k) { var q = P[k]; if (q && !q.hero && !q.pre) { q.pre = 1; var n = new Image(); n.src = U(q.r, 'large'); } });
      ct.textContent = label(j);
      cr.innerHTML = j === 0 ? P[0].cap : credit(p.r);
      lp.disabled = j === 0; ln.disabled = j === N - 1;
      o.setAttribute('aria-label', label(j) + ': ' + name);
    }
    fr.addEventListener('pointerdown', function (e) { try { fr.setPointerCapture(e.pointerId); } catch (_) {} PT[e.pointerId] = [e.clientX, e.clientY, e.timeStamp]; moved = false; var ids = Object.keys(PT);
      if (ids.length === 2) { var a = PT[ids[0]], b = PT[ids[1]]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: Z.k }; } last = [e.clientX, e.clientY]; if (ids.length === 1) fr._sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, k: Z.k }; else fr._sw = null; });
    fr.addEventListener('pointermove', function (e) { if (!PT[e.pointerId]) return; PT[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(PT), r = fr.getBoundingClientRect();
      if (ids.length === 2 && pin) { var a = PT[ids[0]], b = PT[ids[1]]; zt(pin.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pin.d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, false); moved = true; fr._sw = null; }
      else if (ids.length === 1 && last && Z.k > 1) { Z.x += e.clientX - last[0]; Z.y += e.clientY - last[1]; ap(false); if (Math.abs(e.clientX - last[0]) + Math.abs(e.clientY - last[1]) > 1) moved = true; }
      else if (ids.length === 1 && fr._sw && Math.abs(e.clientX - fr._sw.x) + Math.abs(e.clientY - fr._sw.y) > 8) moved = true;
      last = [e.clientX, e.clientY]; });
    function up(e) { delete PT[e.pointerId]; if (Object.keys(PT).length < 2) pin = null;
      var s = fr._sw; fr._sw = null;
      if (s && e.type === 'pointerup' && s.k <= 1.01 && Z.k <= 1.01) { var dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.7 && e.timeStamp - s.t < 800) { show(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); tap = 0; return; }
        if (Math.abs(dx) + Math.abs(dy) > 10) return; }
      if (!moved && e.type === 'pointerup') { var n = Date.now(), r = fr.getBoundingClientRect();
        if (n - tap < 320) { if (Z.k > 1.01) z0(true); else zt(2.5, e.clientX - r.left, e.clientY - r.top, true); tap = 0; } else tap = n; } }
    fr.addEventListener('pointerup', up); fr.addEventListener('pointercancel', up);
    fr.addEventListener('wheel', function (e) { e.preventDefault(); var r = fr.getBoundingClientRect(); zt(Z.k * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX - r.left, e.clientY - r.top, false); }, { passive: false });
    zb.addEventListener('click', function (e) { var b = e.target.closest('[data-z]'); if (!b) return; var z = b.getAttribute('data-z'); if (z === '0') z0(true); else zt(Z.k * (z === 'in' ? 1.6 : 1 / 1.6), fr.clientWidth / 2, fr.clientHeight / 2, true); });
    lp.addEventListener('click', function (e) { e.stopPropagation(); show(i - 1, -1); });
    ln.addEventListener('click', function (e) { e.stopPropagation(); show(i + 1, 1); });
    function close() { o.remove(); if (!D.querySelector('.g24-all')) D.documentElement.classList.remove('g24-lock'); D.removeEventListener('keydown', k, true); go(i, true); try { (op && op.isConnected && op !== D.body ? op : vp).focus({ preventScroll: true }); } catch (e) {} }
    function k(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { var f = [].slice.call(o.querySelectorAll('button:not([disabled]), a[href]')).filter(function (q) { return q.offsetParent !== null; }); if (!f.length) return;
        var n = f.indexOf(D.activeElement); if (e.shiftKey && n <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (n === f.length - 1 || n < 0)) { e.preventDefault(); f[0].focus(); } return; }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var zz = function (v) { var q = zb.querySelector('[data-z="' + v + '"]'); if (q) q.click(); };
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (Z.k > 1.01) return; e.preventDefault(); e.stopPropagation(); show(i + (e.key === 'ArrowLeft' ? -1 : 1), e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); zz('in'); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); zz('out'); } else if (e.key === '0') { e.preventDefault(); zz('0'); }
    }
    o.addEventListener('click', function (e) { if (e.target === o || e.target === x || e.target === hint) close(); });
    D.addEventListener('keydown', k, true);
    show(i);
  }
  // ---- View all photos: a grid of every photo, each at its own shape (nothing cropped), grouped by life stage only when
  // iNaturalist's annotations give more than one (Adults / Juveniles); photos without that record are "Life stage not recorded".
  // Colour forms, habitat and close-ups are not recorded by the source, so they are never used as groups. Thumbnails: iNaturalist's
  // 240 px copies, loaded lazily. A photo opens full screen; Esc or Close returns to the page.
  function openAll() {
    var op = D.activeElement, o = el('div', 'g24-all'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'All ' + N + ' photos of ' + name);
    var pn = el('div', 'g24-all-in'), hd = el('div', 'g24-all-hd');
    hd.innerHTML = '<h2>' + esc(name) + (sci && sci !== name ? ' <i>' + esc(sci) + '</i>' : '') + '</h2><p>' + N + ' photos &middot; tap a photo to see it full screen</p>';
    var x = el('button', 'g24-all-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close all photos'); hd.appendChild(x);
    pn.appendChild(hd); o.appendChild(pn);
    var life = function (p) { var t = (p.r && p.r[7]) || []; return t.indexOf('Juvenile') >= 0 ? 'Juveniles' : t.indexOf('Adult') >= 0 ? 'Adults' : ''; };
    var groups = {}, order = ['Adults', 'Juveniles', ''];
    P.forEach(function (p, i) { (groups[life(p)] = groups[life(p)] || []).push(i); });
    var named = order.filter(function (g) { return g && groups[g]; }), split = named.length > 1 || (named.length === 1 && groups['']);
    order.forEach(function (g) {
      if (!groups[g]) return;
      if (split) pn.appendChild(el('h3', 'g24-all-g', esc(g || 'Life stage not recorded') + ' <span>' + groups[g].length + '</span>'));
      var grid = el('div', 'g24-all-grid');
      groups[g].forEach(function (i) {
        var p = P[i], b = el('button', 'g24-all-it'), im = new Image(), w = p.hero ? (im0.naturalWidth || 3) : p.r[2], h = p.hero ? (im0.naturalHeight || 2) : p.r[3];
        b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N + ', open full screen');
        im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.width = 240; im.height = Math.round(240 * h / w);
        im.src = p.hero ? (im0.getAttribute('data-fb') || p.src) : U(p.r, 'small');
        im.onerror = function () { b.classList.add('g24-all-err'); im.removeAttribute('src'); };
        var t = tags(p.r), who = p.hero ? (cap.textContent.split('\u00b7')[0] || '').replace(/^\s*Photo:\s*/, '').trim() : (p.r[4] || 'iNaturalist user');
        var c = el('span', 'g24-all-c', '<b>Photo ' + (i + 1) + ' of ' + N + '</b>' + (t.length ? ' &middot; ' + esc(t.join(' \u00b7 ')) : '') + '<br>' + esc(who) + (p.hero ? '' : ' &middot; ' + (p.r[5] ? 'CC BY 4.0' : 'CC0 1.0')));
        b.appendChild(im); b.appendChild(c); b.addEventListener('click', function () { openViewer(i); }); grid.appendChild(b);
      });
      pn.appendChild(grid);
    });
    D.body.appendChild(o); D.documentElement.classList.add('g24-lock');
    try { x.focus({ preventScroll: true }); } catch (e) {}
    function close() { o.remove(); D.removeEventListener('keydown', k); if (!D.querySelector('.g24-lb')) D.documentElement.classList.remove('g24-lock'); try { (op && op.isConnected ? op : vp).focus({ preventScroll: true }); } catch (e) {} }
    function k(e) {
      if (D.querySelector('.g24-lb')) return; // (the full-screen photo handles its own keys)
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') { var f = [].slice.call(o.querySelectorAll('button')); var n = f.indexOf(D.activeElement);
        if (e.shiftKey && n <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (n === f.length - 1 || n < 0)) { e.preventDefault(); f[0].focus(); } }
    }
    x.addEventListener('click', close); o.addEventListener('click', function (e) { if (e.target === o) close(); });
    D.addEventListener('keydown', k);
  }
  window.SL_G24_PAGE = { n: N, state: function () { return { i: cur, n: N, label: count.textContent }; }, go: go, open: openViewer, all: openAll };
})();
// ==== gallery-p24 (end) ====
