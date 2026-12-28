// Sightings p25b (25 Dec 2026, docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md section 5). Eduardo: "Sightings
// must become simple and beautiful. Keep just two main tabs: Explore - for real iNaturalist observations and SnakeList community
// posts. My Sightings - for the user's own sightings. Within Explore, provide an easy Feed/Map switch ... Do not create a
// complicated maze of tabs. Most importantly, make real iNaturalist observations actually load."
//
// Checks: exactly two section tabs (Explore first and open by default, My Sightings); the Feed / Map switch; the old sub-tab links
// (?sj=community / feed / explore / members / discovered / journal) still land in the right place and the address names the new
// one; Back after the switch; observation cards with aligned photos (one 4:3 frame, cropped) in 1 / 2 / 3 columns; what a card
// says (names, place - only region + country when obscured, date, observer, licence credit, link to the original; no photo
// unless CC0 / CC BY; never coordinates); the map's list and its sheet (never under the bottom bar on a phone); My Sightings
// with Add sighting; no sideways scroll and no overlapping controls at 320-1920 px; light and dark; no page errors.
//
// Two modes:
//   default: api.inaturalist.org is answered by a LABELLED TEST FIXTURE made here (every common name starts with "TEST FIXTURE",
//     observers are fixture_*); it exists only in this test and is never on the website.
//   REAL=1: no mocks - the real iNaturalist API; a few observation ids shown are re-read from /v1/observations/<id>.
// Run: python3 build-site.py; node tools/perf/ghserve.js <port> . ; then
//   PORT=<port> PAGE=index.html BASE=http://127.0.0.1:<port>/ [REAL=1] node tests/sightings-p25b.js [shot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9891, PAGE = process.env.PAGE || 'index.html';
const BASE = (process.env.BASE || ('http://127.0.0.1:' + PORT + '/')) + PAGE;
const REAL = process.env.REAL === '1';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, n, full) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, (REAL ? 'real-' : 'fixture-') + n + '.jpg'), type: 'jpeg', quality: 72, fullPage: !!full }).catch(() => {}); };
const PX = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const IDS = {};

// ---------------------------------------------------------------- the labelled fixture (API v2 shape)
function fixObs(id, i) {
  const k = i % 6;
  const o = {
    id, uuid: 'fixture-' + id, quality_grade: k === 3 ? 'needs_id' : 'research', observed_on: '2026-12-' + String(20 - (i % 15)).padStart(2, '0'), created_at: '2026-12-24T10:00:00Z',
    place_guess: 'Fixture Street ' + i + ', Fixture Town, Fixture State, Testland', obscured: false, geoprivacy: null, taxon_geoprivacy: null, license_code: 'cc-by', public_positional_accuracy: 10,
    geojson: { type: 'Point', coordinates: [-84 + (i % 10) * 3.1, 10 + (i % 7) * 2.3] },
    taxon: { id: 30000 + i, name: 'Fixturus serpens', rank: 'species', preferred_common_name: 'TEST FIXTURE Snake ' + id },
    user: { login: 'fixture_user_' + (i % 5), name: 'Fixture Person ' + (i % 5) },
    photos: [{ id: 900000 + i, url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/' + (900000 + i) + '/square.jpg', license_code: 'cc-by', attribution: '(c) Fixture Photographer ' + i + ', some rights reserved (CC BY)' }]
  };
  if (k === 1) { o.obscured = true; o.geoprivacy = 'obscured'; o.place_guess = 'Secret Gully ' + i + ', Hidden Creek, Western Australia, AU'; o.photos[0].license_code = 'cc0'; o.photos[0].attribution = '(c) Fixture Photographer ' + i + ', no rights reserved (CC0)'; }
  if (k === 2) o.photos[0].license_code = 'cc-by-nc';
  if (k === 4) { o.taxon.rank = 'genus'; o.taxon.name = 'Fixturus'; o.taxon.preferred_common_name = 'TEST FIXTURE Genus ' + id; }
  return o;
}
function fixPage(u) {
  const q = new URL(u).searchParams, per = +q.get('per_page') || 24;
  let start = 2000000000;
  if (q.get('id_below')) start = +q.get('id_below') - 1;
  else if (q.get('page')) start -= (+q.get('page') - 1) * per;
  else if (q.get('_r')) start -= (+q.get('_r') - 1) * per * 3;
  const res = [];
  for (let i = 0; i < per; i++) {
    const o = fixObs(start - i, i);
    if (q.get('photo_license') && !/cc-by$|cc0/.test(o.photos[0].license_code)) o.photos = []; // (the API filters by photo licence)
    if (q.get('quality_grade') === 'research') o.quality_grade = 'research';
    res.push(o);
  }
  return { total_results: 4321, page: 1, per_page: per, results: res };
}
async function mock(ctx) {
  await ctx.route(/static\.inaturalist\.org|inaturalist-open-data/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: PX }));
  await ctx.route(/api\.inaturalist\.org/, (r) => {
    const u = r.request().url(), H = { 'Access-Control-Allow-Origin': '*' };
    if (/\/v2\/observations\?/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fixPage(u)), headers: H });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"total_results":0,"page":1,"per_page":0,"results":[]}', headers: H });
  });
}
async function open(b, vp, sj, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, colorScheme: opt.dark ? 'dark' : 'light' });
  await ctx.addInitScript((o) => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
    if (o.dark) { localStorage.setItem('sl-theme', 'dark'); localStorage.setItem('theme', 'dark'); }
  }, opt);
  if (!REAL) await mock(ctx);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.goto(BASE + (sj === null ? '' : '?tab=sightings' + (sj ? '&sj=' + sj : '')), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  if (sj !== null) await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 60000 }).catch(() => {});
  return { ctx, p };
}
const toNav = (p) => p.evaluate(() => { const n = document.getElementById('sj-nav'); if (n) n.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); });
const cardsReady = (p) => p.waitForSelector('.sji-card[data-oid]', { timeout: 60000 }).catch(() => {});
const mapReady = (p) => p.waitForFunction(() => window.SL_SJI && window.SL_SJI.mapState().state === 'ok' && document.querySelector('.sjx-row'), null, { timeout: 60000 }).catch(() => {});
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
// every visible control of the Sightings header area: inside the screen, and no two of them overlapping
const overlaps = (p) => p.evaluate(() => {
  const sel = '#sj-nav button, #sj-subnav button, .sjx-switch button, .sji-src button, .sjx-modes button, .sji-fsum, .sji-filters > *, .sj-head .sj-add, .sjx-heart, .sjx-card .sji-badge';
  // (the inside of a closed <details> - the folded Filters on a phone - is not on screen)
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && e.offsetParent !== null && !(e.closest('details:not([open])') && !e.closest('summary')); };
  const L = [...document.querySelectorAll(sel)].filter(vis).map((e) => ({ e, r: e.getBoundingClientRect(), n: (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 24) }));
  const out = [];
  L.forEach((a) => { if (a.r.left < -1 || a.r.right > innerWidth + 1) out.push('off-screen: ' + a.n); });
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], c = L[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
    const x = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left), y = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
    // (the source badge and the Save heart sit on the photo on purpose - only each other must not touch)
    if (x > 1 && y > 1) out.push(a.n + ' x ' + c.n);
  }
  return out;
});

(async () => {
  const b = await chromium.launch();
  const DESK = { w: 1366, h: 900 }, PHONE = { w: 390, h: 844, m: 1 }, TAB = { w: 768, h: 1024, m: 1 };
  try {
    // ---------------------------------------------------------------- A. two tabs, Explore first, Feed / Map switch
    {
      const { ctx, p } = await open(b, DESK, null);
      await p.click('#tab-sightings');
      await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 60000 });
      await cardsReady(p); await sleep(500);
      const t = await p.evaluate(() => ({ tabs: [...document.querySelectorAll('#sj-nav [role="tab"]')].map((x) => x.id + ':' + x.innerText.replace(/\s+/g, ' ').replace(/ \d+$/, '').trim() + ':' + x.getAttribute('aria-selected')),
        old: ['sj-tab-community', 'sj-tab-feed'].filter((i) => document.getElementById(i)).length, sub: window.SL_SJ.sub(), url: location.search,
        sw: [...document.querySelectorAll('#sj-root .sjx-switch [data-ix="xview"]')].map((x) => x.getAttribute('data-v') + ':' + x.textContent.trim() + ':' + x.getAttribute('aria-pressed')) }));
      ok(t.tabs.length === 2 && /^sj-tab-explore:Explore:true$/.test(t.tabs[0]) && /^sj-tab-mine:My Sightings:false$/.test(t.tabs[1]) && t.old === 0, 'A1 exactly two section tabs - Explore (open) and My Sightings: ' + t.tabs.join(' | '));
      ok(t.sub === 'feed' && /sj=feed/.test(t.url), 'A2 Sightings opens on Explore > Feed (' + t.sub + ', ' + t.url + ')');
      ok(t.sw.join() === 'feed:Feed:true,explore:Map:false', 'A3 the Feed / Map switch: ' + t.sw.join(', '));
      // the open tab / switch: a rounded rectangle (no pill or oval), no underline, no glow
      const st = await p.evaluate(() => ['#sj-tab-explore', '.sjx-switch [aria-pressed="true"]', '.sjx-modes [aria-pressed="true"]'].map((s) => { const e = document.querySelector(s), c = getComputedStyle(e), r = e.getBoundingClientRect(); return { s, rad: parseFloat(c.borderTopLeftRadius), h: Math.round(r.height), td: c.textDecorationLine, sh: c.boxShadow }; }));
      ok(st.every((x) => x.rad <= 12 && x.rad < x.h / 2.5 && x.td === 'none' && x.sh === 'none'), 'A4 selected tab / switch / Show: rounded rectangles, no pill, no underline, no glow (' + st.map((x) => x.rad + '/' + x.h).join(', ') + ')');
      const src = await p.$$eval('.sji-src [data-ix="src"]', (l) => l.map((x) => x.getAttribute('data-v') + ':' + x.getAttribute('aria-pressed')));
      const modes = await p.$$eval('.sjx-modes [data-ix="mode"]', (l) => l.map((x) => x.textContent.trim()));
      ok(src.join() === 'inat:true,sl:false' && modes.join() === 'Newest,Discover,Featured,For you', 'A5 the feed: sources iNaturalist / SnakeList members, Show: ' + modes.join(' · '));
      ok(await p.evaluate(() => !!document.querySelector('#sj-root .sji-filters [data-acin="place"]') && !!document.querySelector('#sj-root .sji-filters [data-acin="taxon"]') && !!document.querySelector('#sj-root .sji-filters [data-ix="fam"]') && !!document.querySelector('#sj-root .sji-dates') && !!document.querySelector('#sj-root [data-ix="grade"]')), 'A6 the filters stay: place, snake, family, dates, ID status');
      await toNav(p); await shot(p, 'A-feed-desk');
      // Feed -> Map -> Back -> Feed
      await p.click('.sjx-switch [data-v="explore"]');
      await p.waitForFunction(() => window.SL_SJ.sub() === 'explore', null, { timeout: 10000 }).catch(() => {});
      await mapReady(p);
      const m = await p.evaluate(() => ({ url: location.search, sel: document.querySelector('#sj-tab-explore').getAttribute('aria-selected'), sw: document.querySelector('.sjx-switch [data-v="explore"]').getAttribute('aria-pressed'), map: !!document.querySelector('#sji-map canvas, #sji-map .globe-stage, #sji-map svg'), rows: document.querySelectorAll('.sjx-row').length, st: window.SL_SJI.mapState() }));
      ok(m.sel === 'true' && m.sw === 'true' && /sj=explore/.test(m.url) && m.map, 'A7 Map: still in Explore, the map drawn (' + m.url + ')');
      ok(m.rows > 0 && m.st.n > 0, 'A8 the map lists the observations in view beside it (' + m.rows + ' rows, ' + m.st.n + ' of ' + m.st.total + ' loaded)');
      const lay = await p.evaluate(() => { const a = document.getElementById('sji-map').getBoundingClientRect(), s = document.getElementById('sjx-side').getBoundingClientRect(); return { side: s.left >= a.right - 1 && Math.abs(s.top - a.top) < 4 }; });
      ok(lay.side, 'A9 desktop: the list stands beside the map');
      await p.click('.sjx-row'); await p.waitForSelector('.sji-pop .sji-pop1', { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => /inaturalist\.org\/observations\/\d+$/.test((document.querySelector('.sji-pop .sji-orig') || {}).href || '') && !!document.querySelector('.sjx-row.on')), 'A10 a row of the list opens that observation on the map (popup + highlighted row)');
      await toNav(p); await shot(p, 'A-map-desk');
      await p.goBack(); await p.waitForFunction(() => window.SL_SJ.sub() === 'feed', null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => window.SL_SJ.sub() === 'feed' && document.querySelector('.sjx-switch [data-v="feed"]').getAttribute('aria-pressed') === 'true'), 'A11 Back from the map returns to the feed');
      // the Explore tab remembers Feed / Map; My Sightings and back
      await p.click('#sj-tab-mine'); await sleep(500);
      ok(await p.evaluate(() => window.SL_SJ.sub() === 'journal' && !document.getElementById('sj-subnav').hidden), 'A12 My Sightings: the journal, with its chips');
      ok(p.errs.length === 0, 'A13 no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ---------------------------------------------------------------- B. the old links still land in the right place
    for (const [old, want, sec, extra] of [['community', 'feed', 'explore', 'inat'], ['feed', 'feed', 'explore', ''], ['explore', 'explore', 'explore', ''], ['members', 'feed', 'explore', 'sl'], ['discovered', 'discovered', 'explore', ''], ['journal', 'journal', 'mine', ''], ['favs', 'favs', 'mine', '']]) {
      const { ctx, p } = await open(b, PHONE, old);
      await p.waitForFunction((w) => window.SL_SJ.sub() === w, want, { timeout: 30000 }).catch(() => {});
      await sleep(1500);
      const r = await p.evaluate(() => ({ sub: window.SL_SJ.sub(), url: location.search, sel: (document.querySelector('#sj-nav [aria-selected="true"]') || {}).id, src: window.SL_SJI ? window.SL_SJI.feedState().src : '' }));
      const urlOk = new RegExp('sj=' + want + '(&|$)').test(r.url);
      ok(r.sub === want && r.sel === 'sj-tab-' + sec && urlOk && (!extra || r.src === extra), 'B ?sj=' + old + ' -> ' + r.sub + ' in ' + r.sel + (extra ? ' (source ' + r.src + ')' : '') + ', address ' + r.url);
      ok(p.errs.length === 0, 'B ?sj=' + old + ': no page errors ' + p.errs.slice(0, 1).join(''));
      await ctx.close();
    }
    // ---------------------------------------------------------------- C. the cards: aligned photos, what they say, 1 / 2 / 3 columns
    for (const [vp, nm, cols] of [[DESK, 'desk', 3], [TAB, 'tablet', 2], [PHONE, 'phone', 1], [{ w: 1920, h: 1080 }, 'wide', 3]]) {
      const { ctx, p } = await open(b, vp, 'feed');
      await cardsReady(p); await sleep(1000);
      const al = await p.evaluate(() => {
        const C = [...document.querySelectorAll('.sji-card[data-oid]')].slice(0, 6);
        const ph = C.map((c) => { const e = c.querySelector('.sji-ph'), r = e.getBoundingClientRect(), i = e.querySelector('img'); return { t: Math.round(r.top), l: Math.round(r.left), w: r.width, h: r.height, fit: i ? getComputedStyle(i).objectFit : 'cover', iw: i ? i.getBoundingClientRect().width : r.width, ih: i ? i.getBoundingClientRect().height : r.height }; });
        const tops = {}; ph.forEach((x) => { tops[x.t] = (tops[x.t] || 0) + 1; });
        const firstRow = ph.filter((x) => x.t === ph[0].t);
        return { n: C.length, ratio: ph.every((x) => Math.abs(x.w / x.h - 4 / 3) < 0.03), fill: ph.every((x) => x.fit === 'cover' && Math.abs(x.iw - x.w) < 2 && Math.abs(x.ih - x.h) < 2), perRow: firstRow.length, sameW: ph.every((x) => Math.abs(x.w - ph[0].w) < 2),
          cardsH: (() => { const H = C.slice(0, firstRow.length).map((c) => Math.round(c.getBoundingClientRect().height)); return Math.max(...H) - Math.min(...H); })() };
      });
      ok(al.n > 0 && al.ratio && al.fill && al.sameW, 'C ' + nm + ': every photo fills the same 4:3 frame (cropped, never letterboxed)');
      ok(al.perRow === cols && al.cardsH <= 1, 'C ' + nm + ': ' + al.perRow + ' card(s) per row (want ' + cols + '), cards of a row the same height (diff ' + al.cardsH + ' px)');
      if (nm === 'desk') {
        const cards = await p.$$eval('.sji-card[data-oid]', (l) => l.map((c) => ({ id: +c.dataset.oid, name: c.querySelector('.sji-name').textContent, sci: (c.querySelector('.sji-sci') || {}).textContent || '',
          place: (c.querySelector('.sji-mp span') || {}).textContent || '', date: (c.querySelector('.sji-md span') || {}).textContent || '', user: (c.querySelector('.sji-mu span') || {}).textContent || '',
          img: (c.querySelector('.sji-ph img') || {}).src || '', credit: (c.querySelector('.sji-credit') || {}).textContent || '', lic: (c.querySelector('.sji-credit a') || {}).href || '', orig: (c.querySelector('a.sji-orig') || {}).href || '',
          noph: (c.querySelector('.sji-noph') || {}).textContent || '', badge: (c.querySelector('.sji-badge') || {}).textContent || '', save: !!c.querySelector('[data-ix="save"]'), text: c.innerText })));
        IDS.feed = cards.map((c) => c.id);
        ok(cards.every((c) => c.orig === 'https://www.inaturalist.org/observations/' + c.id && c.badge === 'iNaturalist' && c.save), 'C desk: every card links to its original observation, says iNaturalist, has Save');
        ok(cards.every((c) => c.name && c.place && /^Observed /.test(c.date) && c.user), 'C desk: every card has the name, place, "Observed <date>" and the observer');
        ok(cards.every((c) => !c.img || (/inaturalist/.test(c.img) && /Photo: .+ · (CC0|CC BY 4\.0) · iNaturalist/.test(c.credit))), 'C desk: every photo shown is CC0 / CC BY, from iNaturalist, with its credit');
        ok(cards.every((c) => !/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(c.text)), 'C desk: no coordinates written on any card');
        if (!REAL) {
          const ob = cards.filter((c) => /Western Australia/.test(c.place)), nc = cards.filter((c) => /TEST FIXTURE/.test(c.name) && c.noph), gn = cards.filter((c) => /Genus/.test(c.name));
          ok(cards.every((c) => /^TEST FIXTURE/.test(c.name) && /^fixture_user_/.test(c.user)), 'C (fixture) every card visibly labelled TEST FIXTURE, observers are iNaturalist logins (no SnakeList accounts)');
          ok(ob.length > 0 && ob.every((c) => /^Western Australia, AU/.test(c.place) && /approximate/.test(c.place) && !/Secret Gully|Hidden Creek/.test(c.text)), 'C (fixture) obscured: only "Western Australia, AU" + approximate, never the hidden spot (' + (ob[0] || {}).place + ')');
          ok(nc.length === 0 || nc.every((c) => /licence doesn't allow|No photo/.test(c.noph)), 'C (fixture) a photo without CC0 / CC BY is never shown');
          ok(gn.length > 0 && gn.every((c) => /isn't confirmed/.test(c.text)), 'C (fixture) a genus-level ID says the species is not confirmed');
        } else ok(cards.length > 0, 'C (real) ' + cards.length + ' real observations: ' + cards.slice(0, 3).map((c) => c.id + ' ' + c.sci).join('; '));
      }
      ok(await noHScroll(p), 'C ' + nm + ': no sideways scroll');
      await toNav(p); await shot(p, 'C-feed-' + nm);
      await ctx.close();
    }
    // ---------------------------------------------------------------- D. phone: Discover / For you, the map sheet above the bottom bar
    {
      const { ctx, p } = await open(b, PHONE, 'feed');
      await cardsReady(p);
      await p.click('[data-ix="mode"][data-v="discover"]');
      await p.waitForFunction(() => window.SL_SJI.feedState().mode === 'discover' && window.SL_SJI.feedState().state === 'ok', null, { timeout: 45000 }).catch(() => {});
      await sleep(500);
      const g = await p.$$eval('.sji-card[data-oid] .sji-grade:first-child', (l) => l.map((e) => e.textContent));
      ok(g.length > 0 && g.every((x) => x === 'Research Grade') && await p.evaluate(() => !document.querySelector('#sj-root video, #sj-root iframe')), 'D1 Discover (the old Wild Feed): ' + g.length + ' research-grade photo cards, no video');
      // scroll the page to the end: the next cards come
      const n0 = await p.$$eval('.sji-card[data-oid]', (l) => l.length);
      await p.evaluate(() => document.getElementById('sji-more').scrollIntoView({ block: 'end' })); await sleep(1200);
      await p.waitForFunction((n) => document.querySelectorAll('.sji-card[data-oid]').length > n, n0, { timeout: 30000 }).catch(() => {});
      ok(await p.$$eval('.sji-card[data-oid]', (l) => l.length) > n0, 'D2 scrolling down the vertical feed loads more cards (' + n0 + ' -> ' + await p.$$eval('.sji-card[data-oid]', (l) => l.length) + ')');
      await p.click('[data-ix="mode"][data-v="picked"]'); await sleep(500);
      ok(await p.evaluate(() => /Turn on/.test(document.getElementById('sji-list').textContent) && !document.querySelector('.sji-card[data-oid]')), 'D3 For you: off until the switch is turned on (nothing read from this device before)');
      await p.click('[data-ix="mode"][data-v="newest"]'); await cardsReady(p);
      // the map on a phone: the list under the map; a popup is a sheet inside the map, above the bottom bar
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.click('.sjx-switch [data-v="explore"]'); await mapReady(p); await sleep(800);
      const lay = await p.evaluate(() => { const a = document.getElementById('sji-map').getBoundingClientRect(), s = document.getElementById('sjx-side').getBoundingClientRect(); return s.top >= a.bottom - 1; });
      ok(lay, 'D4 phone: the observations list comes under the map');
      await p.evaluate(() => { const r = document.querySelector('.sjx-row'); r.scrollIntoView({ block: 'center' }); });
      await p.click('.sjx-row'); await p.waitForSelector('.sji-pop .sji-pop1', { timeout: 10000 }).catch(() => {});
      await sleep(600);
      const sh = await p.evaluate(() => { const s = document.querySelector('.sji-pop'), n = document.getElementById('sl-bnav'); if (!s) return null; const r = s.getBoundingClientRect(), nr = n && getComputedStyle(n).display !== 'none' ? n.getBoundingClientRect() : null;
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), bnavTop: nr ? Math.round(nr.top) : null, w: Math.round(r.width), iw: innerWidth, rad: parseFloat(getComputedStyle(s).borderTopLeftRadius) }; });
      ok(sh && sh.bnavTop !== null && sh.bottom <= sh.bnavTop && sh.top >= 0, 'D5 phone: the observation sheet is fully on screen, above the bottom bar (' + JSON.stringify(sh) + ')');
      ok(sh && sh.w <= sh.iw && sh.rad >= 12, 'D6 phone: the sheet fits the width, rounded corners');
      await shot(p, 'D-map-sheet-phone');
      await p.click('.sji-pop [data-ix="popx"]').catch(() => {});
      ok(await noHScroll(p) && p.errs.length === 0, 'D7 phone map: no sideways scroll, no page errors ' + p.errs.slice(0, 1).join(''));
      await ctx.close();
    }
    // ---------------------------------------------------------------- E. 320-1920 px: no sideways scroll, no overlapping controls
    for (const w of [320, 360, 390, 412, 600, 768, 1024, 1366, 1920]) {
      const vp = { w, h: w < 700 ? 800 : 1000, m: w < 1024 ? 1 : 0 };
      const { ctx, p } = await open(b, vp, 'feed');
      await cardsReady(p); await sleep(600);
      const res = [];
      for (const part of ['feed', 'explore', 'journal']) {
        if (part === 'explore') { await p.click('.sjx-switch [data-v="explore"]'); await mapReady(p); await sleep(500); }
        if (part === 'journal') { await p.click('#sj-tab-mine'); await sleep(900); }
        await toNav(p); await sleep(200);
        const ov = await overlaps(p), hs = await noHScroll(p);
        res.push(part + (hs ? '' : ' SIDEWAYS SCROLL') + (ov.length ? ' overlaps: ' + ov.slice(0, 3).join('; ') : ''));
        ok(hs && ov.length === 0, 'E ' + w + ' px ' + part + ': no sideways scroll, controls on screen and not overlapping' + (ov.length ? ' (' + ov.slice(0, 4).join('; ') + ')' : ''));
        if ([320, 768].includes(w)) await shot(p, 'E-' + part + '-' + w);
      }
      ok(p.errs.length === 0, 'E ' + w + ' px: no page errors ' + p.errs.slice(0, 1).join(''));
      await ctx.close();
    }
    // ---------------------------------------------------------------- F. dark mode (phone): the same quiet look, no near-black panels
    {
      const { ctx, p } = await open(b, PHONE, 'feed', { dark: true });
      await cardsReady(p); await sleep(800);
      const c = await p.evaluate(() => {
        const lum = (s) => { const m = (s.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return (m[0] + m[1] + m[2]) / 3; };
        const card = getComputedStyle(document.querySelector('.sji-card[data-oid]')).backgroundColor, on = getComputedStyle(document.querySelector('.sjx-switch [aria-pressed="true"]')), txt = getComputedStyle(document.querySelector('.sji-name')).color;
        return { theme: document.documentElement.getAttribute('data-sl-theme'), card, cardL: lum(card), txtL: lum(txt), onBg: on.backgroundColor };
      });
      ok(c.theme === 'dark' && c.cardL > 18 && c.cardL < 110 && c.txtL > 170, 'F dark: cards on a deep-green surface (not near-black), light text (' + JSON.stringify(c) + ')');
      await toNav(p); await shot(p, 'F-feed-phone-dark');
      await p.click('.sjx-switch [data-v="explore"]'); await mapReady(p); await toNav(p); await shot(p, 'F-map-phone-dark');
      ok(p.errs.length === 0, 'F dark: no page errors');
      await ctx.close();
    }
    // ---------------------------------------------------------------- G. My Sightings: the user's own records + Add sighting, private by default
    {
      const { ctx, p } = await open(b, PHONE, 'journal');
      await p.waitForSelector('#sj-root [data-act="add"]', { timeout: 30000 }).catch(() => {});
      const g = await p.evaluate(() => ({ sel: document.querySelector('#sj-nav [aria-selected="true"]').id, chips: [...document.querySelectorAll('#sj-subnav [data-sub]')].map((x) => x.textContent.trim()), add: !!document.querySelector('#sj-root [data-act="add"]'),
        chipRad: (() => { const e = document.querySelector('#sj-subnav [data-sub]'); return parseFloat(getComputedStyle(e).borderTopLeftRadius) / e.getBoundingClientRect().height; })(), privText: /private/i.test(document.querySelector('#sj-root .sj-lead').textContent) }));
      ok(g.sel === 'sj-tab-mine' && g.chips.join() === 'Journal,Map,Favourites,Seen list' && g.add, 'G1 My Sightings: Journal / Map / Favourites / Seen list + Add sighting');
      ok(g.chipRad < 0.4, 'G2 its chips are rounded rectangles, not ovals (radius/height ' + g.chipRad.toFixed(2) + ')');
      ok(g.privText, 'G3 says the sightings are private unless the user chooses otherwise');
      await p.locator('#sj-root [data-act="add"]:visible').first().click(); // (an empty journal shows one Add button: the header's copy is hidden)
      await p.waitForSelector('.sj-sheet', { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => { const s = document.querySelector('.sj-sheet'); if (!s) return false; const r = s.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.width > 200; }), 'G4 Add sighting opens its form, inside the screen');
      await shot(p, 'G-add-phone');
      ok(await p.evaluate(() => (JSON.parse(localStorage.getItem('sl-sj-records') || '{"recs":[]}').recs || []).length === 0), 'G5 nothing saved or shared by opening the form');
      ok(p.errs.length === 0, 'G6 no page errors');
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  // ---------------------------------------------------------------- H. (real) re-read some observations shown
  if (REAL && IDS.feed && IDS.feed.length) {
    const ids = IDS.feed.slice(0, 3);
    try {
      const api = await (await fetch('https://api.inaturalist.org/v1/observations?id=' + ids.join(',') + '&per_page=3')).json();
      IDS.check = api.results.map((o) => ({ id: o.id, sci: o.taxon && o.taxon.name, user: o.user && o.user.login, observed_on: o.observed_on }));
      ok(api.results.length === ids.length && api.results.every((o) => (o.taxon.ancestor_ids || []).includes(85553)), 'H (real) ' + ids.join(', ') + ' exist on iNaturalist and are snakes: ' + JSON.stringify(IDS.check));
    } catch (e) { ok(false, 'H (real) re-read failed: ' + e.message); }
  }
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, (REAL ? 'real' : 'fixture') + '-p25b-ids.json'), JSON.stringify({ when: new Date().toISOString(), ...IDS }, null, 1));
  console.log((REAL ? 'REAL API' : 'FIXTURE') + ' mode: ' + passes + ' passed, ' + fails + ' failed');
})();
