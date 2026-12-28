// Sightings p24 (25 Dec 2026, docs/quality/sightings-p24.md): real iNaturalist observations on the FIRST screen of Sightings
// ("Latest snake sightings" on My Sightings: Worldwide / Near me), observed vs uploaded dates, the date filter, the
// "iNaturalist is temporarily unavailable" error + Try again, the empty state, the licence rule, obscured positions, and the
// background photo finder pausing while Sightings asks iNaturalist.
//
// Two modes:
//   default (offline): api.inaturalist.org is answered from tests/fixtures/inat-p24-fixture.json - a LABELLED TEST FIXTURE
//     (every name starts with "TEST FIXTURE"); it exists only in this test and is never shown on the website.
//   REAL=1: no mocks at all - the real iNaturalist API. The observation ids checked are written to <shot-dir>/p24-ids.json and
//     3 of them are re-read from /v1/observations/<id> (name, observer, observed date).
// Run: serve the repo (python3 build-site.py first), then
//   PORT=<port> PAGE=index.html [REAL=1] node tests/sightings-p24.js [screenshot-dir]
// Updated for p25b (25 Dec 2026, docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md section 5: "Keep just two
// main tabs: Explore ... My Sightings"): Sightings now opens on Explore, so these checks open My Sightings (where the "Latest
// snake sightings" strip stays) with its tab or ?sj=journal; the strip's buttons lead to Explore > Feed / Map; the old
// Community / Wild Feed tabs are Explore > Feed. The real checks are unchanged.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9761, PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/' + PAGE;
const REAL = process.env.REAL === '1';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'inat-p24-fixture.json'), 'utf8'));
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, (REAL ? 'real-' : 'fixture-') + n + '.jpg'), type: 'jpeg', quality: 72 }); };
const PX = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const IDS = {};

// mock: mode = 'ok' | 'err' | 'empty'; seen = list of v2 observation URLs asked
async function mock(ctx, st) {
  await ctx.route(/static\.inaturalist\.org|inaturalist-open-data/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: PX }));
  await ctx.route(/api\.inaturalist\.org/, (r) => {
    const u = r.request().url();
    if (/\/v2\/observations\?/.test(u)) {
      st.seen.push(u);
      if (st.mode === 'err') return r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"test 503"}', headers: { 'Access-Control-Allow-Origin': '*' } });
      const body = st.mode === 'empty' ? { total_results: 0, page: 1, per_page: 8, results: [] } : FIX;
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"total_results":0,"page":1,"per_page":0,"results":[]}', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
}
async function open(b, vp, url, st, geo) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m,
    permissions: geo ? ['geolocation'] : [], geolocation: geo || undefined });
  await ctx.addInitScript(() => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
  });
  if (!REAL) await mock(ctx, st);
  const p = await ctx.newPage(); p.errs = []; p.v2 = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('request', (r) => { if (/api\.inaturalist\.org\/v2\/observations\?/.test(r.url())) p.v2.push(r.url()); });
  await p.goto(BASE + (url || ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  return { ctx, p };
}
async function toSightings(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').click());
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => document.getElementById('sj-tab-mine').click()); // (p25b: Sightings opens on Explore)
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub && window.SL_SJ.sub() === 'journal', null, { timeout: 30000 }).catch(() => {});
}
const stripCards = (p) => p.$$eval('#sj-latest .sjl-card[data-oid]', (l) => l.map((c) => ({ id: +c.dataset.oid, name: c.querySelector('.sji-name').textContent,
  link: (c.querySelector('a.sjl-orig') || {}).href, ph: (c.querySelector('a.sjl-ph') || {}).href, img: (c.querySelector('img') || {}).src || '',
  credit: (c.querySelector('.sji-credit') || {}).textContent || '', noph: (c.querySelector('.sji-noph') || {}).textContent || '',
  meta: [...c.querySelectorAll('.sji-meta li > span')].map((s) => s.textContent), badge: (c.querySelector('.sji-badge') || {}).textContent })));

(async () => {
  const b = await chromium.launch();
  const st = { mode: 'ok', seen: [] };
  try {
    // ---------------------------------------------------------------- A. the first screen of Sightings (desktop, cold visit)
    {
      const { ctx, p } = await open(b, { w: 1366, h: 900 }, '', st);
      await toSightings(p);
      await p.waitForSelector('#sj-latest .sjl-card[data-oid]', { timeout: 45000 }).catch(() => {});
      const cards = await stripCards(p);
      IDS.strip = cards.map((c) => c.id);
      ok(cards.length >= (REAL ? 1 : 4), 'A1 My Sightings shows ' + cards.length + ' observation cards in "Latest snake sightings"');
      ok(cards.length && cards.every((c) => c.link === 'https://www.inaturalist.org/observations/' + c.id && c.ph === c.link), 'A2 every card opens its own original iNaturalist observation');
      ok(cards.length && cards.every((c) => c.badge === 'iNaturalist' && c.meta.length === 3 && /^Observed /.test(c.meta[0]) && c.meta[2]), 'A3 every card: source badge, "Observed <date>", place, observer');
      ok(cards.every((c) => !c.img || /Photo: .+ · (CC0|CC BY 4\.0) · iNaturalist/.test(c.credit)), 'A4 every photo shown is CC0 / CC BY with its credit');
      const line = await p.$eval('#sj-latest .sjl-count', (e) => e.textContent).catch(() => '');
      ok(/The newest \d+ of [\d,.]+ public snake observations/.test(line), 'A5 says how many of how many: "' + line.trim().slice(0, 140) + '"');
      ok(p.v2.some((u) => /taxon_id=85553/.test(u) && /order_by=observed_on/.test(u) && /d2=\d{4}-\d\d-\d\d/.test(u) && /photo_license=cc0,cc-by/.test(u)), 'A6 asks iNaturalist for snakes (taxon 85553), newest observation date first, open-licence photos');
      if (!REAL) {
        const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
        ok(cards.every((c) => /^TEST FIXTURE/.test(c.name)), 'A7 (fixture) every card is visibly labelled TEST FIXTURE');
        ok(/uploaded/.test(byId[1000000001].meta[0]) && !/uploaded/.test(byId[1000000002].meta[0]), 'A8 observed vs uploaded: "' + byId[1000000001].meta[0] + '" / same-day upload not repeated');
        ok(/approximate \(obscured by iNaturalist\)/.test(byId[1000000002].meta[1]), 'A9 obscured observation is only "approximate"');
        ok(!byId[1000000003].img && /licence doesn't allow/.test(byId[1000000003].noph), 'A10 a CC BY-NC photo is not shown ("' + byId[1000000003].noph.trim() + '")');
        ok(/Family/.test(await p.$eval('#sj-latest .sjl-card[data-oid="1000000004"]', (e) => e.textContent)), 'A11 a family-level ID says so');
      }
      ok(await p.evaluate(() => !!(window.SL_INAT_BUSY && window.SL_INAT_BUSY())), 'A12 the species cards\' background photo finder is told to wait (SL_INAT_BUSY) while Sightings asks iNaturalist');
      await p.evaluate(() => { const n = document.getElementById('sj-nav'); if (n) n.scrollIntoView({ block: 'start' }); });
      await sleep(600); await shot(p, 'mysightings-desk');
      // the strip's buttons lead to Explore's two views (p25b)
      ok(await p.$$eval('#sj-latest [data-sjl-go]', (l) => l.map((x) => x.getAttribute('data-sjl-go')).join()) === 'feed,explore', 'A13a the strip links to Explore > Feed and Explore > Map');
      await p.click('#sj-latest [data-sjl-go="feed"]');
      await p.waitForFunction(() => window.SL_SJ.sub() === 'feed', null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => window.SL_SJ.sub() === 'feed' && document.getElementById('sj-tab-explore').getAttribute('aria-selected') === 'true'), 'A13 "Explore the feed" opens Explore > Feed');
      await p.waitForSelector('.sji-card[data-oid]', { timeout: 45000 }).catch(() => {});
      // B. the date filter (observed from / to)
      const n0 = p.v2.length;
      const d1 = await p.evaluate(() => { const d = new Date(Date.now() - 30 * 864e5); return d.toISOString().slice(0, 10); });
      const d2 = await p.evaluate(() => { const d = new Date(Date.now() - 2 * 864e5); return d.toISOString().slice(0, 10); });
      await p.fill('.sji-dates input[data-ix="d1"]', d1); await p.dispatchEvent('.sji-dates input[data-ix="d1"]', 'change');
      await p.waitForSelector('.sji-dates input[data-ix="d2"]'); await p.fill('.sji-dates input[data-ix="d2"]', d2); await p.dispatchEvent('.sji-dates input[data-ix="d2"]', 'change');
      await p.waitForFunction((n) => document.querySelectorAll('.sji-card[data-oid]').length > 0 && window.SL_SJI.filters().d2, n0, { timeout: 45000 }).catch(() => {});
      await sleep(2500);
      const last = p.v2.slice(n0).pop() || '';
      ok(last.includes('d1=' + d1) && last.includes('d2=' + d2), 'B1 the date filter asks iNaturalist for observed d1=' + d1 + ' d2=' + d2);
      const cnt = await p.$eval('#sji-count', (e) => e.textContent).catch(() => '');
      ok(/observed .+ - /.test(cnt), 'B2 the count line names the dates: "' + cnt.trim().slice(0, 150) + '"');
      if (REAL) {
        const dates = await p.$$eval('.sji-card[data-oid]', (l) => l.map((c) => ({ id: +c.dataset.oid, t: c.querySelector('.sji-md span').textContent })));
        IDS.dated = dates.map((x) => x.id);
        const api = await (await fetch('https://api.inaturalist.org/v1/observations?id=' + IDS.dated.slice(0, 10).join(',') + '&per_page=10')).json();
        ok(api.results.length > 0 && api.results.every((o) => o.observed_on >= d1 && o.observed_on <= d2), 'B3 (real) the first ' + api.results.length + ' cards were all observed between the two dates');
      }
      await shot(p, 'community-dates-desk');
      await p.evaluate(() => { const x = document.querySelector('[data-ix="clear-dates"]'); if (x) x.click(); });
      await sleep(800);
      ok(await p.evaluate(() => !window.SL_SJI.filters().d1 && !window.SL_SJI.filters().d2), 'B4 the dates clear');
      ok(p.errs.length === 0, 'A14 no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ---------------------------------------------------------------- C. Near me (phone, location granted)
    {
      const { ctx, p } = await open(b, { w: 390, h: 844, m: 1 }, '?tab=sightings&sj=journal', st, { latitude: 38.7223, longitude: -9.1393 });
      await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 30000 }).catch(() => {});
      await p.waitForSelector('#sj-latest [data-sjl="near"]', { timeout: 45000 });
      await p.evaluate(() => document.getElementById('sj-latest').scrollIntoView({ block: 'start' }));
      await p.click('#sj-latest [data-sjl="near"]');
      await p.waitForFunction(() => window.SL_SJI.stripState().mode === 'near' && /ok|err/.test(window.SL_SJI.stripState().state), null, { timeout: 45000 }).catch(() => {});
      const nearUrl = p.v2.filter((u) => /radius=50/.test(u)).pop() || '';
      ok(/lat=38\.7&lng=-9\.1&radius=50/.test(nearUrl), 'C1 Near me sends only a rounded position (lat=38.7, lng=-9.1, 50 km): ' + (nearUrl.match(/lat=[^&]+&lng=[^&]+&radius=50/) || [''])[0]);
      const ns = await p.evaluate(() => window.SL_SJI.stripState());
      ok(ns.state === 'ok', 'C2 Near me answered: ' + ns.n + ' of ' + ns.total + ' observations');
      if (REAL) IDS.near = (await stripCards(p)).map((c) => c.id);
      const nh = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      ok(nh, 'C3 phone 390: no sideways page scroll');
      const rowScroll = await p.evaluate(() => { const r = document.querySelector('#sj-latest .sjl-row'); return r ? r.scrollWidth > r.clientWidth : null; });
      ok(rowScroll !== false, 'C4 the cards row scrolls sideways on its own (' + rowScroll + ')');
      await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView({ block: 'start' }));
      await sleep(500); await shot(p, 'mysightings-phone-near');
      await p.click('#sj-latest [data-sjl="world"]').catch(() => {});
      await ctx.close();
    }
    // ---------------------------------------------------------------- D. Android-size phone: first screen + Wild Feed backdrop
    {
      const { ctx, p } = await open(b, { w: 412, h: 915, m: 1 }, '?tab=sightings&sj=journal', st);
      await p.waitForSelector('#sj-latest .sjl-card[data-oid]', { timeout: 45000 }).catch(() => {});
      // p27 (27 Dec 2026): Sightings opens on Explore's live feed, so My Sightings starts with the visitor's OWN journal (the empty
      // card with Add your first sighting) and the public strip follows it; it still loads real observations
      const top = await p.evaluate(() => { const c = document.querySelector('#sj-latest .sjl-card[data-oid]'), e = document.querySelector('#sj-root .sj-empty, #sj-root #sj-jbody'); return c && e ? { strip: Math.round(c.getBoundingClientRect().top), own: Math.round(e.getBoundingClientRect().top) } : null; });
      ok(top && top.own < top.strip, 'D1 412x915: My Sightings shows your own journal first, then the real public strip (' + JSON.stringify(top) + ')');
      await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView({ block: 'start' }));
      await sleep(500); await shot(p, 'mysightings-android');
      // (p25b: the old Wild Feed is Explore > Feed's Discover; its photos fill a sage 4:3 frame)
      await p.click('#sj-nav [data-sec="explore"]');
      await p.waitForSelector('[data-ix="mode"][data-v="discover"]', { timeout: 45000 }).catch(() => {});
      await p.click('[data-ix="mode"][data-v="discover"]');
      await p.waitForSelector('.sji-card[data-oid] .sji-ph', { timeout: 45000 }).catch(() => {});
      const bg = await p.$eval('.sji-card[data-oid] .sji-ph', (e) => getComputedStyle(e).backgroundColor).catch(() => '');
      const lum = (bg.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number).reduce((a, x) => a + x, 0) / 3;
      ok(lum > 180, 'D2 Explore > Feed (Discover): the frame behind a photo is soft sage, not a near-black panel (' + bg + ')');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'D3 412: no sideways page scroll on the feed');
      await shot(p, 'feed-android');
      await ctx.close();
    }
    // ---------------------------------------------------------------- E. failure + empty states (fixture mode only: a real outage can't be ordered)
    if (!REAL) {
      st.mode = 'err';
      const { ctx, p } = await open(b, { w: 390, h: 844, m: 1 }, '?tab=sightings&sj=journal', st);
      await p.waitForSelector('#sj-latest .sji-state.err', { timeout: 45000 }).catch(() => {});
      const msg = await p.$eval('#sj-latest .sji-state.err', (e) => e.textContent).catch(() => '');
      ok(/temporarily unavailable/.test(msg), 'E1 iNaturalist down (503): "' + msg.trim().slice(0, 110) + '"');
      ok(await p.$$eval('#sj-latest .sjl-card[data-oid]', (l) => l.length) === 0, 'E2 nothing made up is shown instead');
      await p.evaluate(() => document.getElementById('sj-latest').scrollIntoView({ block: 'center' })); await shot(p, 'error-phone');
      st.mode = 'ok';
      await p.click('#sj-latest [data-sjl="retry"]');
      await p.waitForSelector('#sj-latest .sjl-card[data-oid]', { timeout: 30000 }).catch(() => {});
      ok(await p.$$eval('#sj-latest .sjl-card[data-oid]', (l) => l.length) >= 4, 'E3 Try again loads the observations once iNaturalist answers');
      // Community: the same error wording + Try again
      st.mode = 'err';
      await p.evaluate(() => sessionStorage.clear());
      await p.click('#sj-nav [data-sec="explore"]'); // (p25b: the old Community list is Explore > Feed)
      await p.waitForSelector('#sji-list .sji-state.err', { timeout: 30000 }).catch(() => {});
      const m2 = await p.$eval('#sji-list .sji-state.err', (e) => e.textContent).catch(() => '');
      ok(/temporarily unavailable/.test(m2) && /Try again/.test(m2), 'E4 Community, iNaturalist down: "' + m2.trim().slice(0, 90) + '" + Try again');
      await ctx.close();
      st.mode = 'empty';
      const o2 = await open(b, { w: 1366, h: 900 }, '?tab=sightings&sj=journal', st);
      await o2.p.waitForSelector('#sj-latest .sji-state.empty', { timeout: 45000 }).catch(() => {});
      const m3 = await o2.p.$eval('#sj-latest .sji-state.empty', (e) => e.textContent).catch(() => '');
      ok(/No public snake observations/.test(m3), 'E5 nothing found: an explanation, not a blank box ("' + m3.trim().slice(0, 80) + '")');
      await o2.ctx.close();
      st.mode = 'ok';
    }
    // ---------------------------------------------------------------- F. (real) re-read 3 observations from the API
    if (REAL && IDS.strip && IDS.strip.length) {
      const ids = IDS.strip.slice(0, 3);
      const api = await (await fetch('https://api.inaturalist.org/v1/observations?id=' + ids.join(',') + '&per_page=3')).json();
      IDS.check = api.results.map((o) => ({ id: o.id, sci: o.taxon && o.taxon.name, common: o.taxon && o.taxon.preferred_common_name, user: o.user && o.user.login, observed_on: o.observed_on, created_at: o.created_at, photo_licence: o.photos && o.photos[0] && o.photos[0].license_code, place: o.place_guess }));
      ok(api.results.length === ids.length && api.results.every((o) => (o.taxon.ancestor_ids || []).includes(85553) || o.taxon.id === 85553), 'F1 (real) ' + ids.join(', ') + ' exist on iNaturalist and are snakes (Serpentes)');
      console.log('  ' + JSON.stringify(IDS.check));
    }
  } catch (e) { ok(false, 'crashed: ' + e.message); }
  await b.close();
  if (REAL) fs.writeFileSync(path.join(SHOTS || '/tmp', 'p24-ids.json'), JSON.stringify({ when: new Date().toISOString(), ...IDS }, null, 1));
  console.log((REAL ? 'REAL API' : 'FIXTURE') + ' mode: ' + passes + ' passed, ' + fails + ' failed');
})();
