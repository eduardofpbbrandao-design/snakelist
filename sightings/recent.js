// ==== sightings-p25 (25 Dec 2026, Eduardo: live iNaturalist sightings still missing) - "Recent sightings on iNaturalist" ====
// Copied into species/sp.js (species pages) and species/country.js (country, state/province and city pages) by build_species.py.
// The page carries an empty section (.p25-obs, built by build_species.py / build_regions.py) that says what it will ask for:
//   data-p25-tid    the species' iNaturalist taxon id (data/inat-taxa.json, exact accepted name), or
//   data-p25-sci    its scientific name when there is no exact taxon (asked by name, then only that exact name or its
//                   subspecies is kept)
//   data-p25-place  an iNaturalist place id (data/inat-places.json), or data-p25-box "swlat,swlng,nelat,nelng" (the region's map
//                   rectangle - the section says it may reach past the border), or data-p25-ll "lat,lng,radius-km" (a city)
// Rules: real public observations only (research grade, iNaturalist API v2), never made up, never cached as if new; ONE request per
// page view, asked only when the section scrolls into view (so a reader who never gets there - and search-engine crawlers, whose
// user agent is also skipped - cost iNaturalist nothing); 15-minute copy in sessionStorage; the app's SL_INAT_BUSY signal is
// raised while asking. Photo shown only when ITS licence is CC0 or CC BY (tools/licence/policy.py), with the photographer's
// credit; every card links to the original observation and names its observer (no SnakeList account is made for anyone).
// Obscured / private positions: no coordinates are ever shown - only iNaturalist's public place text, marked "approximate".
(function () {
  var D = document, W = window;
  if (W.SL_P25_MOUNT) return;
  // mount(section, now): now = ask at once (the app's species sheet, opened by a tap); otherwise when it scrolls into view
  W.SL_P25_MOUNT = function (S, now) {
  if (!S || !S.getAttribute('data-p25')) return;
  if (S.__p25) { S.__p25.cancel(); }
  var body = S.querySelector('.p25-body'), dead = false;
  var API = 'https://api.inaturalist.org/v2/observations', WEB = 'https://www.inaturalist.org/observations';
  var FIELDS = 'id,uri,quality_grade,observed_on,created_at,place_guess,obscured,geoprivacy,taxon_geoprivacy,license_code,' +
    'taxon.id,taxon.name,taxon.rank,taxon.preferred_common_name,taxon.ancestor_ids,user.login,user.name,photos.id,photos.url,photos.license_code,photos.attribution';
  var lang = 'en'; try { lang = (localStorage.getItem('sl-lang') || D.documentElement.lang || 'en').slice(0, 2).toLowerCase(); } catch (e) {}
  var PT = lang === 'pt';
  var T = PT ? {
    wait: 'A carregar observações recentes do iNaturalist…', obs: 'Observado', up: 'carregado', by: 'por', rg: 'Grau de pesquisa',
    approx: 'local aproximado (oculto pelo iNaturalist)', noplace: 'Local não indicado', orig: 'Ver observação original',
    nophoto: 'Foto no iNaturalist', nolic: 'A licença da foto não permite que o SnakeList a mostre', err: 'O iNaturalist está temporariamente indisponível. Nenhuma observação foi inventada ou guardada para a substituir.',
    again: 'Tentar de novo', none: 'Ainda não há observações de grau de pesquisa no iNaturalist para isto.',
    count: function (n, t) { return 'As ' + n + ' observações mais recentes (pela data de observação) de ' + t.toLocaleString('pt-PT') + ' de grau de pesquisa no iNaturalist.'; },
    all: 'Ver todas no iNaturalist', bot: 'As observações recentes carregam quando abre esta secção.', ph: 'Foto'
  } : {
    wait: 'Loading recent observations from iNaturalist…', obs: 'Observed', up: 'uploaded', by: 'by', rg: 'Research Grade',
    approx: 'approximate (obscured by iNaturalist)', noplace: 'Place not given', orig: 'View original observation',
    nophoto: 'Photo on iNaturalist', nolic: 'Its licence does not let SnakeList show it here', err: 'iNaturalist is temporarily unavailable. Nothing old or made up is shown instead.',
    again: 'Try again', none: 'No research-grade observations on iNaturalist yet.',
    count: function (n, t) { return 'The ' + n + ' most recently observed of ' + t.toLocaleString('en-US') + ' research-grade observations on iNaturalist.'; },
    all: 'See them all on iNaturalist', bot: 'Recent observations load when this section is opened.', ph: 'Photo'
  };
  // SnakeList's own Portuguese words here: the page's Google translation (sl-lang) must not translate them a second time
  if (PT) body.setAttribute('translate', 'no');
  var none = S.getAttribute('data-p25-none'); if (none && !PT) T.none = none;
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function licOk(c) { c = String(c || '').toLowerCase(); return c === 'cc0' || c === 'cc-by'; }
  function licLabel(c) { return String(c || '').toLowerCase() === 'cc0' ? 'CC0 1.0' : 'CC BY 4.0'; }
  function deed(c) { return String(c || '').toLowerCase() === 'cc0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/by/4.0/'; }
  function credit(att, fb) { var m = /^\(c\)\s*(.+?),\s*(some|no) rights reserved/i.exec(att || ''); return m ? m[1] : (fb || 'iNaturalist user'); }
  function day(iso) {
    if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); if (p.length < 3) return iso;
    try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(PT ? 'pt-PT' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; }
  }
  function local(t) { if (!t) return ''; var d = new Date(t); if (isNaN(d)) return ''; return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var tid = S.getAttribute('data-p25-tid'), sci = S.getAttribute('data-p25-sci'), place = S.getAttribute('data-p25-place'),
    box = S.getAttribute('data-p25-box'), ll = S.getAttribute('data-p25-ll'), N = +(S.getAttribute('data-p25-n') || 8);
  // what is asked (the same words go to iNaturalist's own website for "See them all")
  var q = ['verifiable=true', 'quality_grade=research', 'captive=false'];
  if (tid) q.push('taxon_id=' + tid); else if (sci) q.push('taxon_name=' + encodeURIComponent(sci)); else q.push('taxon_id=85553');
  if (place) q.push('place_id=' + place);
  else if (box) { var b = box.split(','); q.push('swlat=' + b[0], 'swlng=' + b[1], 'nelat=' + b[2], 'nelng=' + b[3]); }
  else if (ll) { var l = ll.split(','); q.push('lat=' + l[0], 'lng=' + l[1], 'radius=' + l[2]); }
  var web = WEB + '?' + q.concat(['order_by=observed_on', 'order=desc']).join('&') + (tid || sci ? '' : '&iconic_taxa=Reptilia');
  var all = S.querySelector('a.p25-all'); if (all) { all.href = web; all.textContent = T.all; }
  var url = API + '?' + q.join('&') + '&order_by=observed_on&order=desc&per_page=' + (sci && !tid ? 30 : N) + '&fields=' + FIELDS;
  var KEY = 'sl-p25:' + url;
  function keep(o) {
    var t = o && o.taxon; if (!t || !t.name) return false;
    if ((t.ancestor_ids || []).indexOf(85553) < 0 && t.id !== 85553) return false; // snakes only (Serpentes)
    if (tid) return t.id === +tid || (t.ancestor_ids || []).indexOf(+tid) >= 0; // that species or one of its subspecies
    if (sci && !tid) { var n = t.name.toLowerCase(), s = sci.toLowerCase(); return n === s || n.indexOf(s + ' ') === 0; }
    return true;
  }
  function card(o) {
    var t = o.taxon || {}, ph = (o.photos || []).filter(function (p) { return p && p.url && licOk(p.license_code); })[0];
    var who = o.user ? (o.user.login || '') : '', whoName = o.user ? (o.user.name || '') : '';
    var approx = !!(o.obscured || (o.geoprivacy && o.geoprivacy !== 'open') || (o.taxon_geoprivacy && o.taxon_geoprivacy !== 'open'));
    var parts = String(o.place_guess || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    // an obscured observation: only the last two parts of the public place text (region, country) - never a precise spot
    var pl = (approx || !licOk(o.license_code)) ? parts.slice(-2).join(', ') : parts.join(', ');
    var link = 'https://www.inaturalist.org/observations/' + o.id, up = local(o.created_at);
    var common = t.preferred_common_name || '', name = common ? common.charAt(0).toUpperCase() + common.slice(1) : t.name;
    var img = ph ? '<a class="p25-ph" href="' + link + '" rel="noopener" target="_blank" aria-label="' + esc(T.orig + ': ' + name) + '"><img src="' + esc(ph.url.replace('/square.', '/small.')) +
      '" alt="' + esc(name + (o.observed_on ? ', ' + day(o.observed_on) : '')) + '" loading="lazy" decoding="async" width="240" height="180"></a>'
      : (o.photos || []).length ? '<a class="p25-ph p25-noph" href="' + link + '" rel="noopener" target="_blank" title="' + esc(T.nolic) + '">' + CAM + '<span>' + esc(T.nophoto) + '</span><span class="p25-sr"> (' + esc(T.nolic) + ')</span></a>' : '';
    return '<li class="p25-card" data-oid="' + o.id + '">' + img + '<div class="p25-b">' +
      '<p class="p25-n">' + esc(name) + '</p>' + (common ? '<p class="p25-sci" translate="no"><i>' + esc(t.name) + '</i></p>' : '') +
      '<p class="p25-m">' + esc(T.obs) + ' ' + esc(day(o.observed_on)) + (up && o.observed_on && up !== o.observed_on ? ' <small>&middot; ' + esc(T.up) + ' ' + esc(day(up)) + '</small>' : '') + '</p>' +
      '<p class="p25-m">' + esc(pl || T.noplace) + (approx ? ' <span class="p25-ap">' + esc(T.approx) + '</span>' : '') + '</p>' +
      '<p class="p25-m">' + esc(T.by) + ' <b translate="no">' + esc(who || whoName || 'iNaturalist user') + '</b> <span class="p25-rg">' + esc(T.rg) + '</span></p>' +
      (ph ? '<p class="p25-cr">' + esc(T.ph) + ': ' + esc(credit(ph.attribution, whoName || who)) + ' &middot; <a href="' + deed(ph.license_code) + '" rel="license noopener" target="_blank">' + licLabel(ph.license_code) + '</a></p>' : '') +
      '<a class="p25-orig" href="' + link + '" rel="noopener" target="_blank">' + esc(T.orig) + '</a></div></li>';
  }
  function show(d) {
    var L = (d.results || []).filter(keep).slice(0, N), tot = d.total_results || 0;
    S.setAttribute('data-p25-state', L.length ? 'ok' : 'empty');
    if (!L.length) { body.innerHTML = '<p class="p25-empty">' + esc(T.none) + '</p>'; return; }
    body.innerHTML = '<p class="p25-count">' + esc(T.count(L.length, sci && !tid ? Math.max(L.length, tot) : tot)) + '</p><ul class="p25-grid">' + L.map(card).join('') + '</ul>';
  }
  function fail() {
    S.setAttribute('data-p25-state', 'err');
    body.innerHTML = '<div class="p25-err" role="status"><p>' + esc(T.err) + '</p><button type="button" class="p25-again">' + esc(T.again) + '</button></div>';
    body.querySelector('.p25-again').addEventListener('click', function () { load(true); });
  }
  var asked = 0;
  // the app's signal: other iNaturalist users on the page (the photo finder) wait while this asks
  if (!W.__p25busy) { W.__p25busy = 1; var prevBusy = W.SL_INAT_BUSY; W.SL_INAT_BUSY = function () { return Date.now() - (W.__p25at || 0) < 60000 || (typeof prevBusy === 'function' && prevBusy()); }; }
  function load(again) {
    if (asked && !again) return; asked = 1;
    try { var c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < 9e5 && !again) { show(c.d); return; } } catch (e) {}
    S.setAttribute('data-p25-state', 'loading');
    body.innerHTML = '<p class="p25-wait">' + esc(T.wait) + '</p><ul class="p25-grid p25-sk" aria-hidden="true">' + new Array(Math.min(N, 4) + 1).join('<li class="p25-card"><span class="p25-ph"></span><div class="p25-b"><i></i><i></i><i></i></div></li>') + '</ul>';
    W.__p25at = Date.now(); W.__p25req = (W.__p25req || 0) + 1;
    fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
      if (dead) return;
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: { total_results: d.total_results, results: d.results } })); } catch (e) {}
      show(d);
    }).catch(function () { if (!dead) fail(); });
  }
  var io = null;
  S.__p25 = { cancel: function () { dead = true; if (io) io.disconnect(); } };
  W.SL_P25 = { load: load, url: url, web: web, state: function () { return S.getAttribute('data-p25-state') || 'idle'; } };
  // search-engine crawlers and link previews: no request (the section's static text and link stay)
  if (now) { load(); return; }
  if (/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|lighthouse|headlesschrome\/[\d.]+ .*google/i.test(navigator.userAgent || '')) { body.innerHTML = '<p class="p25-wait">' + esc(T.bot) + '</p>'; return; }
  body.innerHTML = '<p class="p25-wait">' + esc(T.bot) + '</p>';
  if ('IntersectionObserver' in W) {
    io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '250px 0px' });
    io.observe(S);
  } else load();
  // a link to #recent-sightings opens it at once
  if (location.hash === '#recent') load();
  };
  var S0 = D.querySelector('.p25-obs[data-p25]:not([data-p25-manual])');
  if (S0) W.SL_P25_MOUNT(S0);
})();
