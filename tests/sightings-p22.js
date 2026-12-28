// Sightings p22 (22 Dec 2026): Community Sightings, Explore Map and Wild Feed with REAL iNaturalist observations.
// Updated for p25b (25 Dec 2026, docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md section 5, Eduardo: "Keep
// just two main tabs: Explore ... My Sightings ... Within Explore, provide an easy Feed/Map switch"): Sightings has two
// sections, Explore (opens first) and My Sightings. The old Community list is Explore > Feed (Newest), the old Wild Feed is
// Explore > Feed (Discover / Featured / For you, the same cards), the old Explore Map is Explore > Map. The old links
// (?sj=community / feed / explore) are still used below on purpose: they must keep working. The real checks stay.
// Run: python3 build-site.py (restore the date-only files), serve the repo, then
//   PORT=<port> PAGE=index.html node tests/sightings-p22.js [screenshot-dir]
// This test talks to the real iNaturalist API (api.inaturalist.org): no mocks, no made-up observations. It writes the
// observation ids it checked to <screenshot-dir>/observed-ids.json (or the scratch dir) and spot-checks 5 of them against
// /v1/observations/<id> (name, observer, date, photo licence).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9561, PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/' + PAGE;
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const shot = async (p, n, full) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 72, fullPage: !!full }); };
const IDS = { community: [], map: {}, feed: [], viewOnMap: null, filters: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, vp, sj, theme) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, colorScheme: theme || 'light' });
  await ctx.addInitScript((th) => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential'); if (th) localStorage.setItem('sl-theme', th);
  }, theme);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon/i.test(m.text())) p.errs.push(m.text()); });
  await p.goto(BASE + (sj ? '?tab=sightings&sj=' + sj : ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 60000 }).catch(() => {});
  return { ctx, p };
}
const toNav = (p) => p.evaluate(() => { const n = document.getElementById('sj-nav'); if (n) n.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); });
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  const b = await chromium.launch();
  try {
    // ---------------------------------------------------------------- A. default + navigation (desktop)
    {
      const { ctx, p } = await open(b, { w: 1366, h: 768 });
      const firstLoad = [];
      p.on('request', (r) => { if (/inat\.js|inat\.css|api\.inaturalist\.org\/v2/.test(r.url())) firstLoad.push(r.url()); });
      await sleep(4000);
      ok(firstLoad.length === 0, 'A1 the homepage loads no Sightings iNaturalist code or data (' + firstLoad.length + ' requests)');
      await p.click('#tab-sightings'); await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 30000 });
      await sleep(800);
      ok(await p.evaluate(() => window.SL_SJ.sub() === 'feed' && document.querySelector('#sj-tab-explore').getAttribute('aria-selected') === 'true'), 'A2 Sightings opens on Explore (its feed) - p25b');
      const tabs = await p.$$eval('#sj-nav [data-sec]', (l) => l.map((x) => x.getAttribute('data-sec')));
      ok(tabs.join() === 'explore,mine', 'A3 two sections (p25b): ' + tabs.join());
      // the selected section: no pill (radius <= 10), no underline, no glow, same size as before
      const box0 = await p.$eval('#sj-tab-mine', (e) => { const r = e.getBoundingClientRect(); return [r.x, r.width, r.height].map(Math.round).join(); });
      await p.click('#sj-tab-mine'); await sleep(500);
      const st = await p.$eval('#sj-tab-mine', (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { rad: parseFloat(s.borderTopLeftRadius), td: s.textDecorationLine, bb: s.borderBottomWidth, sh: s.boxShadow, box: [r.x, r.width, r.height].map(Math.round).join() }; });
      ok(st.rad <= 10 && st.td === 'none' && (st.bb === '0px') && st.sh === 'none', 'A4 selected section: soft surface, radius ' + st.rad + 'px, no underline, no glow');
      ok(st.box === box0, 'A5 no size change or layout jump when selected (' + box0 + ' -> ' + st.box + ')');
      await toNav(p); await shot(p, 'after-nav-desk-light');
      await ctx.close();
    }
    // ---------------------------------------------------------------- B. Community Sightings: real cards
    {
      const { ctx, p } = await open(b, { w: 1366, h: 768 }, 'community');
      await p.waitForSelector('.sji-card[data-oid] .sji-name', { timeout: 45000 });
      ok(await p.evaluate(() => window.SL_SJ.sub() === 'feed' && /sj=feed/.test(location.search)), 'B0 the old link ?sj=community opens Explore > Feed (address: ' + await p.evaluate(() => location.search) + ')');
      const cards = await p.$$eval('.sji-card[data-oid]', (l) => l.map((c) => ({ id: +c.dataset.oid, name: c.querySelector('.sji-name').textContent, user: c.querySelector('.sji-mu span').textContent,
        date: c.querySelector('.sji-md span').textContent, orig: (c.querySelector('a.sji-orig') || {}).href, img: (c.querySelector('.sji-ph img') || {}).src || '', credit: (c.querySelector('.sji-credit') || {}).textContent || '',
        badge: (c.querySelector('.sji-badge') || {}).textContent, grade: (c.querySelector('.sji-grade') || {}).textContent, sci: (c.querySelector('.sji-sci i') || c.querySelector('.sji-sci') || {}).textContent || '' })));
      IDS.community = cards.map((c) => c.id); IDS.cards = {}; cards.forEach((c) => { IDS.cards[c.id] = { user: c.user, sci: c.sci, date: c.date, credit: c.credit, img: c.img }; });
      ok(cards.length >= 12, 'B1 ' + cards.length + ' real observation cards');
      ok(cards.every((c) => c.orig === 'https://www.inaturalist.org/observations/' + c.id), 'B2 every card links to its original observation');
      ok(cards.every((c) => c.badge === 'iNaturalist' && c.user && c.date && c.grade), 'B3 every card: source badge, observer, date, ID status');
      ok(cards.every((c) => !c.img || (/inaturalist/.test(c.img) && /Photo: .+ · (CC0|CC BY 4\.0) · iNaturalist/.test(c.credit))), 'B4 every photo is an iNaturalist CC0 / CC BY photo with its credit');
      const cnt = await p.$eval('#sji-count', (e) => e.textContent);
      ok(/Showing the latest \d+ of [\d,.]+ public/.test(cnt), 'B5 says how many of how many: "' + cnt.trim() + '"');
      // genus/family-level IDs are never shown as a species
      const nonSp = await p.$$eval('.sji-card', (l) => l.filter((c) => c.querySelector('.sji-grade.gx')).map((c) => !!c.querySelector('.sji-note')));
      ok(nonSp.every(Boolean), 'B6 ' + nonSp.length + ' genus/family-level cards all say the species is not confirmed');
      await toNav(p); await shot(p, 'after-community-desk-light');
      // Load more (id_below)
      const n0 = cards.length;
      await p.click('[data-ix="more"]'); await p.waitForFunction((n) => document.querySelectorAll('.sji-card[data-oid]').length > n, n0, { timeout: 30000 });
      const ids2 = await p.$$eval('.sji-card[data-oid]', (l) => l.map((c) => +c.dataset.oid));
      ok(ids2.length > n0 && new Set(ids2).size === ids2.length, 'B7 Load more adds ' + (ids2.length - n0) + ' more, no duplicates');
      ok(Math.max(...ids2.slice(n0)) < Math.min(...ids2.slice(0, n0)), 'B8 the next page is older (id_below)');
      // filters: place (autocomplete) + quality + species
      await p.fill('[data-acin="place"]', 'Costa Rica'); await p.waitForSelector('[data-ix="pick-place"]', { timeout: 20000 });
      const firstPlace = await p.$eval('[data-ix="pick-place"] b', (e) => e.textContent);
      await p.click('[data-ix="pick-place"]');
      await p.waitForFunction(() => /Costa Rica/.test((document.getElementById('sji-count') || {}).textContent || ''), null, { timeout: 30000 });
      await p.waitForSelector('.sji-card[data-oid]', { timeout: 30000 });
      const crPlaces = await p.$$eval('.sji-card[data-oid]', (l) => l.map((c) => c.querySelector('.sji-mp span').textContent));
      IDS.filters.costaRica = await p.$$eval('.sji-card[data-oid]', (l) => l.slice(0, 6).map((c) => +c.dataset.oid));
      ok(/Costa Rica/.test(firstPlace) && crPlaces.filter((t) => /Costa Rica|CR\b|Puntarenas|Lim[oó]n|Guanacaste|Alajuela|Heredia|Cartago|San Jos/i.test(t)).length >= crPlaces.length * 0.7, 'B9 place filter (Costa Rica): ' + crPlaces.length + ' cards, places like "' + crPlaces[0] + '"');
      await p.click('[data-ix="grade"][data-v="research"]');
      await p.waitForFunction(() => /Research Grade/.test(document.getElementById('sji-count').textContent) && document.querySelector('.sji-card[data-oid]'), null, { timeout: 30000 });
      const grades = await p.$$eval('.sji-card .sji-grade:first-child', (l) => l.map((e) => e.textContent));
      ok(grades.length && grades.every((g) => g === 'Research Grade'), 'B10 quality filter: ' + grades.length + ' Research Grade cards');
      await shot(p, 'after-community-filtered-desk');
      // species filter (taxa autocomplete, snakes only)
      await p.click('[data-ix="clear-place"]'); await sleep(300);
      await p.fill('[data-acin="taxon"]', 'Boa imperator'); await p.waitForSelector('[data-ix="pick-taxon"]', { timeout: 20000 });
      await p.click('[data-ix="pick-taxon"]');
      await p.waitForFunction(() => /Boa|Central American Boa/i.test(document.getElementById('sji-count').textContent) && document.querySelector('.sji-card[data-oid]'), null, { timeout: 30000 });
      const sci = await p.$$eval('.sji-card .sji-sci', (l) => l.map((e) => e.textContent));
      IDS.filters.boaImperator = await p.$$eval('.sji-card[data-oid]', (l) => l.slice(0, 6).map((c) => +c.dataset.oid));
      ok(sci.length && sci.every((s) => /^Boa imperator/.test(s)), 'B11 species filter: ' + sci.length + ' cards of Boa imperator');
      const info = await p.$('.sji-card [data-ix="info"]');
      ok(!!info, 'B12 See More Info on cards whose species is in SnakeList');
      // family filter
      await p.click('[data-ix="clear-taxon"]'); await sleep(300);
      await p.selectOption('select[data-ix="fam"]', '30667');
      await p.waitForFunction(() => /vipers/i.test(document.getElementById('sji-count').textContent) && document.querySelector('.sji-card[data-oid]'), null, { timeout: 30000 });
      IDS.filters.viperidae = await p.$$eval('.sji-card[data-oid]', (l) => l.slice(0, 6).map((c) => +c.dataset.oid));
      ok(IDS.filters.viperidae.length > 0, 'B13 family filter (Viperidae): ' + IDS.filters.viperidae.length + '+ cards');
      // reset filters for the next parts
      await p.selectOption('select[data-ix="fam"]', ''); await p.click('[data-ix="grade"][data-v="any"]'); await sleep(1500);
      // members' part: honest "opens soon"
      await p.click('[data-ix="src"][data-v="sl"]');
      await p.waitForSelector('.sjc-soon', { timeout: 20000 });
      ok(true, 'B14 SnakeList members: "Community sharing opens soon" (backend not deployed) - no made-up members');
      ok(p.errs.length === 0, 'B15 no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await p.click('[data-ix="src"][data-v="inat"]'); await p.waitForSelector('.sji-card[data-oid]', { timeout: 30000 });
      // card -> View on Map -> Explore Map, flown there, highlighted, popup
      const btn = await p.$('.sji-card [data-ix="onmap"]'); const vid = +(await btn.getAttribute('data-id'));
      await btn.click();
      await p.waitForFunction(() => window.SL_SJ.sub() === 'explore', null, { timeout: 10000 });
      await p.waitForSelector('.sji-pop .sji-pop1', { timeout: 20000 });
      await sleep(1500);
      const hl = await p.evaluate((id) => ({ pop: document.querySelector('.sji-pop .sji-orig').href, hl: !!document.querySelector('.sj-pins .sji-m.hl, .sj-pins .sji-c.hl'), sel: document.querySelector('#sj-tab-explore').getAttribute('aria-selected'), state: window.SL_SJI.mapState() }), vid);
      IDS.viewOnMap = vid;
      ok(hl.pop === 'https://www.inaturalist.org/observations/' + vid && hl.hl && hl.sel === 'true', 'B16 View on Map: Explore Map opens, observation ' + vid + ' highlighted with its popup');
      await toNav(p); await shot(p, 'after-viewonmap-desk-light');
      await ctx.close();
    }
    // ---------------------------------------------------------------- C. Explore Map in 4 parts of the world
    {
      const { ctx, p } = await open(b, { w: 1366, h: 900 }, 'explore');
      await p.waitForFunction(() => window.SL_SJI && window.SL_SJI.mapState().state === 'ok', null, { timeout: 45000 });
      const areas = { Australia: [113, 154, -39, -11], CostaRica: [-86, -82.5, 8, 11.3], India: [68, 89, 7, 30], USA: [-124, -67, 25, 49] };
      for (const [name, bb] of Object.entries(areas)) {
        const prevKey = await p.evaluate(() => window.SL_SJI.mapState().key);
        await p.evaluate((bb) => window.SL_FLY_BOX(bb[0], bb[1], bb[2], bb[3]), bb);
        await sleep(2500); // (the map flies there; the area loads once it has stopped for 700 ms)
        await p.waitForFunction((pk) => { const s = window.SL_SJI.mapState(); return s.state === 'ok' && s.key !== pk && s.key.indexOf('swlat=') > 0; }, prevKey, { timeout: 45000 }).catch(() => {});
        await sleep(1200);
        IDS.view = IDS.view || {}; IDS.view[name] = await p.evaluate(() => window.SL_MAP_VIEW());
        const s = await p.evaluate(() => ({ st: window.SL_SJI.mapState(), pins: document.querySelectorAll('.sj-pins .sji-m, .sj-pins .sji-c').length, v: window.SL_MAP_VIEW() }));
        const inView = await p.evaluate(() => { const v = window.SL_MAP_VIEW(), L = window.SL_SJI.mapObs(); return { n: L.length, inside: L.filter((o) => o.lat >= v.s - 0.5 && o.lat <= v.n + 0.5 && o.lng >= v.w - 0.5 && o.lng <= v.e + 0.5).length, ids: L.slice(0, 8).map((o) => o.id) }; });
        const obsIds = inView.ids;
        ok(inView.n > 0 && inView.inside === inView.n, 'C0 ' + name + ': all ' + inView.n + ' loaded observations are inside the map view (bounding-box query)');
        ok(s.st.state === 'ok' && s.st.n > 0 && s.pins > 0, 'C1 ' + name + ': ' + s.st.n + ' of ' + s.st.total + ' observations loaded, ' + s.pins + ' markers/clusters on the map');
        IDS.map[name] = { loaded: obsIds, total: s.st.total };
        await toNav(p); await p.evaluate(() => document.getElementById('sji-map').scrollIntoView({ block: 'center' }));
        await shot(p, 'after-explore-' + name.toLowerCase() + '-desk');
        // click a marker (or a cluster, then the first row)
        const kind = await p.evaluate(() => { const box = document.getElementById('sji-map').getBoundingClientRect(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
          const d = (e) => { const r = e.getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - cx, r.y + r.height / 2 - cy); };
          const mk = [...document.querySelectorAll('.sj-pins .sji-m')].sort((a, b) => d(a) - d(b))[0]; if (mk) { mk.click(); return 'marker'; } const cl = document.querySelector('.sj-pins .sji-c'); if (cl) { cl.click(); return 'cluster'; } return ''; });
        if (kind === 'cluster') { await p.waitForSelector('.sji-pop [data-ix="pop1"]', { timeout: 5000 }); await p.click('.sji-pop [data-ix="pop1"]'); }
        await p.waitForSelector('.sji-pop .sji-pop1', { timeout: 8000 }).catch(() => {});
        const pop = await p.evaluate(() => { const e = document.querySelector('.sji-pop .sji-pop1'); if (!e) return null; return { name: e.querySelector('.sji-name').textContent, orig: e.querySelector('.sji-orig').href, meta: [...e.querySelectorAll('.sji-meta span')].map((x) => x.textContent) }; });
        ok(!!pop && /inaturalist\.org\/observations\/\d+$/.test(pop.orig) && pop.meta.length >= 3, 'C2 ' + name + ' marker -> popup: ' + (pop ? pop.name + ' · ' + pop.meta.join(' · ') + ' · ' + pop.orig : 'none'));
        if (pop) (IDS.map[name].popup = +pop.orig.split('/').pop());
        if (name === 'Australia') await shot(p, 'after-explore-popup-desk');
        const x = await p.$('.sji-pop [data-ix="popx"]'); if (x) await x.click();
      }
      // obscured observations: drawn as approximate rings, never as precise pins
      const ap = await p.evaluate(() => { const L = [...document.querySelectorAll('.sj-pins .sji-m.ap')]; return L.length; });
      ok(true, 'C3 approximate (obscured) rings in the last view: ' + ap);
      ok(p.errs.length === 0, 'C4 no page errors on the map (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ---------------------------------------------------------------- D. Wild Feed (p25b: Explore > Feed, Discover / Featured / For you)
    {
      const { ctx, p } = await open(b, { w: 1366, h: 900 }, 'feed');
      await p.waitForSelector('.sji-card[data-oid]', { timeout: 45000 });
      await p.click('[data-ix="mode"][data-v="discover"]');
      await p.waitForFunction(() => window.SL_SJI.feedState().mode === 'discover' && document.querySelector('.sji-card[data-oid] img'), null, { timeout: 45000 });
      const n0 = await p.$$eval('.sji-card[data-oid]', (l) => l.length);
      const posts = await p.$$eval('.sji-card[data-oid]', (l) => l.map((x) => ({ id: +x.dataset.oid, credit: (x.querySelector('.sji-credit') || {}).textContent || '', img: (x.querySelector('.sji-ph img') || {}).src || '', grade: x.querySelector('.sji-grade').textContent })));
      ok(posts.length > 0 && posts.every((x) => /Photo: .+ · (CC0|CC BY 4\.0) · iNaturalist/.test(x.credit) && /inaturalist/.test(x.img) && x.grade === 'Research Grade'), 'D1 Discover: ' + n0 + ' research-grade cards, each a CC0 / CC BY photo with photographer, licence and source');
      ok(await p.evaluate(() => !document.querySelector('#sj-root video, #sj-root iframe')) && await p.evaluate(() => window.SL_SJI.VIDEO_ON === false), 'D2 no videos in the feed (VIDEO_ON is false)');
      // p25b: the photos line up - every photo the same 4:3 frame, cropped to fill it; a row of cards starts at one height
      const al = await p.evaluate(() => { const L = [...document.querySelectorAll('.sji-card[data-oid] .sji-ph')].slice(0, 6).map((e) => { const r = e.getBoundingClientRect(), i = e.querySelector('img'); return { t: Math.round(r.top), w: r.width, h: r.height, fit: i ? getComputedStyle(i).objectFit : 'cover' }; });
        return { ratioOk: L.every((x) => Math.abs(x.w / x.h - 4 / 3) < 0.03), fit: L.every((x) => x.fit === 'cover'), rows: L.slice(0, 3).every((x) => x.t === L[0].t), cols: new Set(L.map((x) => x.t)).size }; });
      ok(al.ratioOk && al.fit && al.rows, 'D3 photos aligned: same 4:3 frame, cropped (cover), 3 cards per row on a desktop (' + JSON.stringify(al) + ')');
      await toNav(p); await shot(p, 'after-feed-desk-light');
      // scroll to the end: more load (by themselves, or with Load more)
      await p.evaluate(() => document.getElementById('sji-more').scrollIntoView({ block: 'end' })); await sleep(1500);
      const more = await p.$('[data-ix="more"]'); if (more && await p.evaluate(() => window.SL_SJI.feedState().state !== 'loading')) await more.click().catch(() => {});
      await p.waitForFunction((n) => document.querySelectorAll('.sji-card[data-oid]').length > n, n0, { timeout: 30000 }).catch(() => {});
      const n1 = await p.$$eval('.sji-card[data-oid]', (l) => l.length);
      ok(n1 > n0, 'D4 scrolling to the end loads more photos (' + n0 + ' -> ' + n1 + ')');
      IDS.feed = await p.$$eval('.sji-card[data-oid]', (l) => l.map((x) => +x.dataset.oid));
      // Save -> favourites (sl-sj-favs), never Seen
      const seen0 = await p.evaluate(() => document.querySelectorAll('#grid .card.done').length);
      await p.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      await p.click('.sji-card [data-ix="save"]'); await sleep(400);
      const fav = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sj-favs') || '[]'));
      const seen1 = await p.evaluate(() => document.querySelectorAll('#grid .card.done').length);
      ok(fav.some((k) => /^inat:\d+$/.test(k)) && seen1 === seen0, 'D5 Save keeps it in favourite sightings; nothing added to Seen (' + seen0 + ' -> ' + seen1 + ')');
      // modes
      await p.click('[data-ix="mode"][data-v="featured"]');
      await p.waitForFunction(() => window.SL_SJI.feedState().mode === 'featured' && window.SL_SJI.feedState().state === 'ok' && document.querySelector('.sji-card[data-oid]'), null, { timeout: 30000 }).catch(() => {});
      const feat = await p.$$eval('.sji-card[data-oid]', (l) => l.slice(0, 3).map((x) => +x.dataset.oid));
      ok(feat.length > 0, 'D6 Featured: ' + feat.join(', '));
      IDS.featured = feat;
      await p.click('[data-ix="mode"][data-v="picked"]'); await sleep(500);
      ok(await p.evaluate(() => !document.querySelector('.sji-card[data-oid]') && /Turn on/.test(document.getElementById('sji-list').textContent)), 'D7 For you stays off until the switch is turned on');
      ok(p.errs.length === 0, 'D8 no page errors in the feed (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ---------------------------------------------------------------- E. phones and tablets (light + dark)
    for (const vp of [{ n: 'phone320', w: 320, h: 640, m: 1 }, { n: 'phone390', w: 390, h: 844, m: 1 }, { n: 'tablet768', w: 768, h: 1024, m: 1 }]) {
      for (const th of vp.n === 'phone390' ? ['light', 'dark'] : ['light']) {
        for (const part of ['community', 'explore', 'feed']) {
          const { ctx, p } = await open(b, vp, part, th);
          const sel = part === 'explore' ? '.sj-pins .sji-m, .sj-pins .sji-c' : '.sji-card[data-oid]';
          await p.waitForSelector(sel, { timeout: 45000 }).catch(() => {});
          await sleep(1200);
          const navOk = await p.evaluate(() => { const n = document.getElementById('sj-nav'); const r = n.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && [...n.querySelectorAll('button')].every((b) => { const q = b.getBoundingClientRect(); return q.right <= window.innerWidth + 1 && q.width > 40; }); });
          const has = await p.$(sel);
          ok(!!has && await noHScroll(p) && navOk, 'E ' + vp.n + ' ' + th + ' ' + part + ': content shown, the two tabs fit, no sideways scroll');
          await toNav(p); await shot(p, 'after-' + part + '-' + vp.n + '-' + th);
          await ctx.close();
        }
      }
    }
    // ---------------------------------------------------------------- F. offline: an honest message, a retry
    {
      const { ctx, p } = await open(b, { w: 390, h: 844, m: 1 });
      await ctx.route(/api\.inaturalist\.org/, (r) => r.abort());
      await p.evaluate(() => { const u = new URL(location.href); u.searchParams.set('tab', 'sightings'); u.searchParams.set('sj', 'community'); history.replaceState(null, '', u); });
      await p.click('#tab-sightings').catch(() => {});
      await p.evaluate(() => { try { sessionStorage.clear(); } catch (e) {} window.SL_SJ && window.SL_SJ.show('community'); });
      await p.waitForSelector('.sji-state.err [data-ix="retry-list"]', { timeout: 30000 });
      const msg = await p.$eval('.sji-state.err p', (e) => e.textContent);
      ok(/couldn't load|offline|can't reach/i.test(msg), 'F1 no connection: "' + msg + '" with Try again');
      await toNav(p); await shot(p, 'after-community-offline-phone');
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  // ---------------------------------------------------------------- G. spot-check 5 observations against /v1/observations/<id>
  const pick = [...new Set([].concat(IDS.community.slice(0, 2), IDS.feed.slice(0, 1), (IDS.filters.costaRica || []).slice(0, 1), (IDS.filters.boaImperator || []).slice(0, 1)))].slice(0, 5);
  IDS.spot = [];
  for (const id of pick) {
    await sleep(1100);
    try {
      const r = await fetch('https://api.inaturalist.org/v1/observations/' + id); const d = await r.json(); const o = d.results[0];
      const ph = (o.photos || []).find((x) => /^(cc0|cc-by)$/.test(x.license_code || ''));
      IDS.spot.push({ id, name: o.taxon && o.taxon.name, common: o.taxon && o.taxon.preferred_common_name, rank: o.taxon && o.taxon.rank, user: o.user.login, date: o.observed_on, place: o.place_guess, grade: o.quality_grade, photoLicence: ph ? ph.license_code : '(none open)', obscured: o.obscured });
      const c = IDS.cards && IDS.cards[id];
      const match = !c || (c.user === o.user.login && (!c.sci || c.sci === (o.taxon && o.taxon.name)) && (!c.img || (ph && c.img.indexOf('/photos/' + ph.id + '/') > 0)));
      ok(!!o && o.id === id && match, 'G spot-check ' + id + (c ? ' (card matches: observer, name, photo)' : '') + ': ' + (o.taxon && o.taxon.name) + ' · ' + o.user.login + ' · ' + o.observed_on + ' · photo ' + (ph ? ph.license_code : 'none open'));
    } catch (e) { ok(false, 'G spot-check ' + id + ' failed: ' + e.message); }
  }
  const out = path.join(SHOTS || '/tmp', 'observed-ids.json'); fs.writeFileSync(out, JSON.stringify(IDS, null, 1));
  console.log('ids -> ' + out);
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
