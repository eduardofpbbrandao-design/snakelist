// Sightings p25 (25 Dec 2026, docs/quality/sightings-p25.md): live iNaturalist sightings where a visitor expects them beyond the
// Sightings tab - "Recent sightings on iNaturalist" on species pages, country / state / city pages and the app's species sheet
// ("See more info") - and the Sightings controls in SnakeList's own look (no browser-default dropdowns, tick boxes or date boxes).
//
// Two modes:
//   default (offline): api.inaturalist.org is answered from tests/fixtures/inat-p25-fixture.json - a LABELLED TEST FIXTURE (every
//     common name starts with "TEST FIXTURE", observers are fixture_*); it exists only in this test and is never on the website.
//   REAL=1: no mocks - the real iNaturalist API; observation ids shown are written to <shot-dir>/p25-ids.json and some are re-read
//     from /v1/observations/<id> (taxon, quality grade).
// Run: python3 build-site.py; node tools/perf/ghserve.js 9861 . ; then
//   PORT=9861 [REAL=1] [PART=ABCDEF] node tests/sightings-p25.js [shot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9861, BASE = process.env.BASEURL || ('http://127.0.0.1:' + PORT + '/');
const REAL = process.env.REAL === '1', PART = process.env.PART || 'ABCDEF';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'inat-p25-fixture.json'), 'utf8'));
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, n, full) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, (REAL ? 'real-' : 'fixture-') + n + '.jpg'), type: 'jpeg', quality: 72, fullPage: !!full }).catch(() => {}); };
const PX = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const IDS = {};
const SP = 'species/common-death-adder-acanthophis-antarcticus.html';

async function open(b, vp, st, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, userAgent: opt.ua || undefined, colorScheme: opt.dark ? 'dark' : 'light' });
  await ctx.addInitScript((o) => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
    if (o.dark) { localStorage.setItem('sl-theme', 'dark'); localStorage.setItem('theme', 'dark'); }
    if (o.lang) localStorage.setItem('sl-lang', o.lang);
  }, opt);
  st = st || {};
  st.seen = st.seen || [];
  if (opt.slowCss) await ctx.route(/sightings\/(inat|sj|latest)\.css/, async (r) => { await sleep(opt.slowCss); r.continue(); });
  if (!REAL) {
    await ctx.route(/static\.inaturalist\.org|inaturalist-open-data/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: PX }));
    await ctx.route(/api\.inaturalist\.org/, (r) => {
      const u = r.request().url();
      const H = { 'Access-Control-Allow-Origin': '*' };
      if (/\/v2\/observations\?/.test(u) && /quality_grade=research&captive=false/.test(u)) {
        st.seen.push(u);
        if (st.mode === 'err') return r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"test 503"}', headers: H });
        const body = st.mode === 'empty' ? { total_results: 0, page: 1, per_page: 8, results: [] } : FIX;
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body), headers: H });
      }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"total_results":0,"page":1,"per_page":0,"results":[]}', headers: H });
    });
  }
  const p = await ctx.newPage(); p.errs = []; p.p25 = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('request', (r) => { if (/api\.inaturalist\.org\/v2\/observations\?.*quality_grade=research&captive=false/.test(r.url())) p.p25.push(r.url()); });
  return { ctx, p, st };
}
const cards = (p, root) => p.$$eval((root || '') + ' .p25-card[data-oid]', (l) => l.map((c) => ({ id: +c.dataset.oid, name: c.querySelector('.p25-n').textContent,
  sci: (c.querySelector('.p25-sci') || {}).textContent || '', link: c.querySelector('a.p25-orig').href, img: (c.querySelector('img') || {}).src || '',
  noph: !!c.querySelector('.p25-noph'), cred: (c.querySelector('.p25-cr') || {}).textContent || '', lic: (c.querySelector('.p25-cr a') || {}).href || '',
  text: c.innerText })));
async function toSection(p) {
  await p.evaluate(() => document.querySelector('.p25-obs').scrollIntoView({ block: 'center' }));
  await p.waitForFunction(() => window.SL_P25 && ['ok', 'empty', 'err'].includes(window.SL_P25.state()), null, { timeout: 45000 }).catch(() => {});
  await sleep(300);
}
async function staticPage(b, rel, vp, check) {
  const { ctx, p, st } = await open(b, vp);
  await p.goto(BASE + rel, { waitUntil: 'load', timeout: 120000 });
  await sleep(800);
  // (a section already on the first screen, within the 250 px look-ahead, loads at once - that is "scrolled into view")
  const onFirst = await p.evaluate(() => document.querySelector('.p25-obs').getBoundingClientRect().top < innerHeight + 250);
  const before = onFirst ? 0 : p.p25.length;
  await toSection(p);
  const r = await check(p, st, before);
  await ctx.close();
  return r;
}

(async () => {
  const b = await chromium.launch();
  const DESK = { w: 1366, h: 900 }, PHONE = { w: 390, h: 844, m: 1 }, AND = { w: 412, h: 915, m: 1 };
  // ---------------------------------------------------------------- A: species page (taxon id known)
  if (PART.includes('A')) {
    for (const [vp, nm] of [[DESK, 'desk'], [PHONE, 'phone']]) {
      const { ctx, p, st } = await open(b, vp);
      await p.goto(BASE + SP, { waitUntil: 'load', timeout: 120000 }); await sleep(1000);
      ok(p.p25.length === 0, 'A ' + nm + ': no iNaturalist sightings request before the section is reached (' + p.p25.length + ')');
      ok(await p.evaluate(() => !!document.querySelector('#recent .p25-obs[data-p25-tid="35060"]') && /Recent sightings/.test(document.querySelector('.sv-toclist').textContent)), 'A ' + nm + ': section "Recent sightings on iNaturalist" with taxon 35060, in the contents list');
      await toSection(p);
      ok(p.p25.length === 1, 'A ' + nm + ': exactly one request (' + p.p25.length + ')');
      const u = p.p25[0] || '';
      ok(/taxon_id=35060/.test(u) && /quality_grade=research/.test(u) && /verifiable=true/.test(u) && /order_by=observed_on/.test(u) && /order=desc/.test(u), 'A ' + nm + ': asks research grade, taxon 35060, newest observation date first');
      const L = await cards(p);
      IDS['species-' + nm] = L.map((c) => c.id);
      if (!REAL) {
        ok(L.length === 5, 'A ' + nm + ': 5 cards - the species and its subspecies, never the lizard or another species (' + L.map((c) => c.id).join(',') + ')');
        ok(!L.some((c) => /not a snake|Other Adder/.test(c.name)), 'A ' + nm + ': non-snake and other-species records dropped');
        ok(L.every((c) => c.link === 'https://www.inaturalist.org/observations/' + c.id), 'A ' + nm + ': every card links to its original observation');
        const c1 = L.find((c) => c.id === 1000000101), c2 = L.find((c) => c.id === 1000000102), c3 = L.find((c) => c.id === 1000000103), c4 = L.find((c) => c.id === 1000000104), c7 = L.find((c) => c.id === 1000000107);
        ok(c1 && /square|small/.test(c1.img) && /Fixture Photographer 1/.test(c1.cred) && /licenses\/by\/4\.0/.test(c1.lic), 'A ' + nm + ': CC BY photo shown with photographer credit + licence link');
        ok(c3 && !c3.img && c3.noph, 'A ' + nm + ': CC BY-NC photo NOT shown (slim "Photo on iNaturalist" band instead)');
        ok(c4 && /zero\/1\.0/.test(c4.lic), 'A ' + nm + ': CC0 photo credited CC0 1.0');
        ok(c2 && /approximate/.test(c2.text) && !/Secret Gully|Hidden Creek/.test(c2.text) && /Western Australia, AU/.test(c2.text), 'A ' + nm + ': obscured record: only "Western Australia, AU" + approximate, never the hidden spot');
        ok(c2 && /uploaded/.test(c2.text) && c1 && /Observed Dec 20, 2026/.test(c1.text), 'A ' + nm + ': observed date, and the upload date when it is another day');
        ok(c7 && !c7.img && !c7.noph, 'A ' + nm + ': record without photos: no photo box at all');
        ok(L.every((c) => /fixture_user_/.test(c.text) && /Research Grade/.test(c.text)), 'A ' + nm + ': observer named (iNaturalist login, no SnakeList account) + Research Grade');
        ok(await p.evaluate(() => /321 research-grade/.test(document.querySelector('.p25-count').textContent) && /taxon_id=35060/.test(document.querySelector('a.p25-all').href)), 'A ' + nm + ': count line uses iNaturalist\'s total; "See them all" opens the same search on iNaturalist');
        ok(await p.evaluate(() => window.SL_INAT_BUSY && window.SL_INAT_BUSY() === true), 'A ' + nm + ': SL_INAT_BUSY raised while/after asking (the photo finder waits)');
      } else {
        ok(L.length > 0, 'A ' + nm + ': real observations shown (' + L.length + '): ' + L.slice(0, 3).map((c) => c.id + ' ' + c.sci).join('; '));
        ok(L.every((c) => /^Acanthophis antarcticus/.test(c.sci)), 'A ' + nm + ': all of them Acanthophis antarcticus (or a subspecies)');
        ok(L.every((c) => !c.img || /static\.inaturalist|inaturalist-open-data/.test(c.img)), 'A ' + nm + ': photos only from iNaturalist');
      }
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'A ' + nm + ': no sideways scroll');
      ok(p.errs.length === 0, 'A ' + nm + ': no page errors ' + p.errs.slice(0, 2).join(' | '));
      await p.evaluate(() => document.getElementById('recent').scrollIntoView({ block: 'start' })); await sleep(400);
      await shot(p, 'species-' + nm);
      // reload in the same tab: answered from the 15-minute copy, no new request
      const n0 = p.p25.length;
      await p.reload({ waitUntil: 'load' }); await toSection(p);
      ok(p.p25.length === n0 && (await cards(p)).length === L.length, 'A ' + nm + ': a reload within 15 minutes asks iNaturalist nothing more');
      await ctx.close();
    }
    // Portuguese (the page's own translation must not re-translate SnakeList's Portuguese words)
    {
      const { ctx, p } = await open(b, PHONE, null, { lang: 'pt' });
      await p.goto(BASE + SP, { waitUntil: 'load', timeout: 120000 }); await sleep(800); await toSection(p);
      const t = await p.evaluate(() => ({ c: (document.querySelector('.p25-count') || document.querySelector('.p25-empty') || {}).textContent || '', no: document.querySelector('.p25-body').getAttribute('translate') }));
      ok(/observa/.test(t.c) && t.no === 'no', 'A pt: Portuguese words, marked translate=no (' + t.c.slice(0, 70) + ')');
      await shot(p, 'species-phone-pt');
      await ctx.close();
    }
  }
  // ---------------------------------------------------------------- B: states (error, empty, crawler, name-only species)
  if (PART.includes('B') && !REAL) {
    {
      const st = { mode: 'err' };
      const { ctx, p } = await open(b, PHONE, st);
      await p.goto(BASE + SP, { waitUntil: 'load', timeout: 120000 }); await toSection(p);
      const e = await p.evaluate(() => ({ t: document.querySelector('.p25-err') && document.querySelector('.p25-err').innerText, n: document.querySelectorAll('.p25-card[data-oid]').length }));
      ok(e.t && /temporarily unavailable/.test(e.t) && e.n === 0, 'B 503: "iNaturalist is temporarily unavailable", no cards, nothing made up');
      await shot(p, 'species-error-phone');
      st.mode = 'ok';
      await p.click('.p25-again');
      await p.waitForSelector('.p25-card[data-oid]', { timeout: 20000 }).catch(() => {});
      ok((await cards(p)).length === 5, 'B Try again: the cards come');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, DESK, { mode: 'empty' });
      await p.goto(BASE + SP, { waitUntil: 'load', timeout: 120000 }); await toSection(p);
      ok(await p.evaluate(() => /No research-grade observations of Common Death Adder/.test((document.querySelector('.p25-empty') || {}).textContent || '')), 'B empty: says there are none yet (no blank box)');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, DESK, null, { ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
      await p.goto(BASE + SP, { waitUntil: 'load', timeout: 120000 });
      await p.evaluate(() => document.querySelector('.p25-obs').scrollIntoView()); await sleep(2500);
      ok(p.p25.length === 0 && await p.evaluate(() => !!document.querySelector('a.p25-all[href*="inaturalist.org/observations"]')), 'B crawler: no request; the static text + iNaturalist link stay');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, DESK);
      await p.goto(BASE + 'species/crotalus-caliginis.html', { waitUntil: 'load', timeout: 120000 }).catch(() => {});
      const has = await p.evaluate(() => { const o = document.querySelector('.p25-obs'); return o ? [o.getAttribute('data-p25-tid'), o.getAttribute('data-p25-sci')] : null; });
      if (has && !has[0] && has[1]) {
        // name-only species: the fixture's Acanthophis records are all dropped (another name) -> empty state, never shown as this species
        await toSection(p);
        ok(/taxon_name=Crotalus%20caliginis/.test(p.p25[0] || '') && (await cards(p)).length === 0, 'B name-only species: asked by taxon_name, other species\' records never shown as it');
      } else ok(false, 'B crotalus-caliginis has a name-only section (' + JSON.stringify(has) + ')');
      await ctx.close();
    }
  }
  // ---------------------------------------------------------------- C: place pages
  if (PART.includes('C')) {
    for (const [rel, re, nm] of [['species/country/portugal.html', /place_id=7122/, 'country'], ['species/region/us-texas.html', /place_id=18\b|swlat=/, 'state'], ['species/city/pt-lisbon.html', /lat=38\.\d+&lng=-9\.\d+&radius=10/, 'city']]) {
      for (const [vp, dn] of [[DESK, 'desk'], [PHONE, 'phone']]) {
        await staticPage(b, rel, vp, async (p, st, before) => {
          ok(before === 0, 'C ' + nm + ' ' + dn + ': nothing asked before the section is reached');
          ok(p.p25.length === 1 && re.test(p.p25[0]) && /taxon_id=85553/.test(p.p25[0]), 'C ' + nm + ' ' + dn + ': one request, snakes (85553) in the place (' + (p.p25[0] || '').replace(/&fields=.*/, '').slice(-120) + ')');
          const L = await cards(p); IDS[nm + '-' + dn] = L.map((c) => c.id);
          ok(L.length > 0, 'C ' + nm + ' ' + dn + ': observations shown (' + L.length + ')' + (REAL ? ': ' + L.slice(0, 3).map((c) => c.id + ' ' + c.sci).join('; ') : ''));
          ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'C ' + nm + ' ' + dn + ': no sideways scroll');
          ok(p.errs.length === 0, 'C ' + nm + ' ' + dn + ': no page errors');
          await p.evaluate(() => document.getElementById('recent').scrollIntoView({ block: 'start' })); await sleep(300);
          await shot(p, nm + '-' + dn);
        });
      }
    }
  }
  // ---------------------------------------------------------------- D: the app's species sheet ("See more info")
  if (PART.includes('D')) {
    for (const [vp, dn] of [[DESK, 'desk'], [AND, 'android']]) {
      const { ctx, p } = await open(b, vp);
      await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
      await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
      await sleep(1000);
      const n0 = p.p25.length;
      // the Common Death Adder's card (search, then its See more info)
      const sci = await p.evaluate(() => { const c = document.querySelector('#grid .card[data-id="acanthophis-antarcticus"]') || document.querySelector('#grid .card'); c.scrollIntoView(); c.querySelector('.map-btn').click(); return c.querySelector('.card-sci').textContent.trim(); });
      await p.waitForFunction(() => window.SL_P25 && ['ok', 'empty', 'err'].includes(window.SL_P25.state()), null, { timeout: 45000 }).catch(() => {});
      await sleep(400);
      ok(p.p25.length === n0 + 1 && p.p25[p.p25.length - 1].indexOf('taxon_name=' + encodeURIComponent(sci)) > 0, 'D ' + dn + ': opening See more info asks once, by the species\' name (' + sci + ')');
      const L = await cards(p, '#map-sheet');
      IDS['sheet-' + dn] = L.map((c) => c.id);
      if (!REAL) ok(L.length === 4 && L.every((c) => /^Acanthophis antarcticus/.test(c.sci)), 'D ' + dn + ': 4 cards, only that species (+ subspecies)');
      else ok(L.length > 0 && L.every((c) => c.sci.indexOf(sci) === 0), 'D ' + dn + ': real observations of ' + sci + ' (' + L.map((c) => c.id).join(', ') + ')');
      await p.evaluate(() => document.querySelector('#map-sheet .p25-sheet').scrollIntoView({ block: 'start' })); await sleep(400);
      await shot(p, 'sheet-' + dn);
      ok(p.errs.length === 0, 'D ' + dn + ': no page errors ' + p.errs.slice(0, 2).join(' | '));
      // a snake with no common name ("No common name" under its scientific name) is asked by its scientific name
      if (dn === 'desk') {
        const n1 = p.p25.length;
        const sci2 = await p.evaluate(() => { document.getElementById('map-close').click(); const c = document.querySelector('#grid .card .card-sci.no-common').closest('.card'); c.querySelector('.map-btn').click(); return c.querySelector('.card-name').textContent.trim(); });
        await sleep(2500);
        const u2 = p.p25[n1] || '';
        ok(u2.indexOf('taxon_name=' + encodeURIComponent(sci2)) > 0 && !/No%20common/.test(u2), 'D no-common-name species asked by its scientific name (' + sci2 + ')');
      }
      await ctx.close();
    }
  }
  // ---------------------------------------------------------------- E: Sightings controls in SnakeList's look (light + dark)
  if (PART.includes('E')) {
    for (const dark of [false, true]) {
      for (const [vp, dn] of [[DESK, 'desk'], [PHONE, 'phone']]) {
        // the Sightings stylesheets arrive 4 s late (a slow connection): the owner's "All snake families" white box came from that
        const { ctx, p } = await open(b, vp, null, { dark, slowCss: 4000 });
        await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
        await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
        if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-sl-theme', 'dark'));
        await p.evaluate(() => document.getElementById('tab-sightings').click());
        await sleep(1200);
        const bad = []; let famFirst = null;
        for (const sec of ['community', 'mine', 'explore', 'feed']) {
          // p25b (25 Dec 2026, request 10 section 5: "Keep just two main tabs: Explore ... My Sightings"): the same four views,
          // reached through the two tabs - 'community' = Explore > Feed (Newest), 'explore' = Explore > Map, 'feed' = Explore >
          // Feed > Discover (the old Wild Feed), 'mine' = My Sightings
          if (sec === 'mine') await p.evaluate(() => document.getElementById('sj-tab-mine').click());
          else {
            await p.evaluate(() => document.getElementById('sj-tab-explore').click()); await sleep(800);
            await p.evaluate((v) => { const b2 = document.querySelector('#sj-root [data-ix="xview"][data-v="' + v + '"]'); if (b2 && b2.getAttribute('aria-pressed') !== 'true') b2.click(); }, sec === 'explore' ? 'explore' : 'feed'); await sleep(800);
            if (sec !== 'explore') await p.evaluate((m) => { const b2 = document.querySelector('#sj-root [data-ix="mode"][data-v="' + m + '"]'); if (b2 && b2.getAttribute('aria-pressed') !== 'true') b2.click(); }, sec === 'feed' ? 'discover' : 'newest');
          }
          await sleep(7000);
          // open the collapsed filter panel on phones
          await p.evaluate(() => { document.querySelectorAll('#sj-root details').forEach((d) => { d.open = true; }); const t = document.querySelector('#sj-root [aria-controls][aria-expanded="false"].sji-fbtn, #sj-root .sji-ftog[aria-expanded="false"]'); if (t) t.click(); });
          await sleep(500);
          const r = await p.evaluate(() => {
            const out = [];
            const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.opacity !== '0' && e.offsetParent !== null; };
            document.querySelectorAll('#sj-root select, #sj-root .sl-dd-btn, #sj-root input, #sj-root button').forEach((e) => {
              if (!vis(e)) return;
              const s = getComputedStyle(e), t = e.tagName, ty = (e.type || '').toLowerCase();
              const bg = s.backgroundColor, rad = parseFloat(s.borderTopLeftRadius) || 0, ff = s.fontFamily;
              const label = t + (ty ? '[' + ty + ']' : '') + ' ' + ((e.getAttribute('aria-label') || e.textContent || e.className || '').trim().slice(0, 30));
              if (t === 'SELECT' && s.appearance !== 'none') out.push(label + ': native select');
              if (t === 'INPUT' && (ty === 'checkbox' || ty === 'radio' || ty === 'date') && s.appearance !== 'none') out.push(label + ': browser default appearance');
              if (/^(BUTTON|SELECT)$/.test(t) || (t === 'INPUT' && /text|search|date/.test(ty))) {
                if (/Arial|Times|serif$/.test(ff) && !/Inter|Fraunces|system-ui/.test(ff)) out.push(label + ': browser font ' + ff.slice(0, 20));
                if ((bg === 'rgb(239, 239, 239)' || bg === 'rgb(255, 255, 255)') && rad === 0) out.push(label + ': white/grey square box');
                if (bg === 'rgb(239, 239, 239)') out.push(label + ': browser button grey');
              }
            });
            return out;
          });
          r.forEach((x) => bad.push(sec + ': ' + x));
          if (sec === 'community') famFirst = await p.evaluate(() => { const b2 = document.querySelector('.sji-sel .sl-dd-btn'); if (!b2) return null; const s = getComputedStyle(b2); return { bg: s.backgroundColor, rad: s.borderTopLeftRadius, ff: s.fontFamily }; });
          await p.evaluate(() => { const f = document.querySelector('#sj-root .sji-filters, #sj-root .sji-bar, #sj-latest, #sj-root .sji-legend') || document.getElementById('sj-nav'); const n = document.getElementById('sj-nav'); (n || f).scrollIntoView({ block: 'start' }); });
          await sleep(300);
          await shot(p, 'ui-' + sec + '-' + dn + (dark ? '-dark' : ''));
        }
        ok(famFirst && famFirst.bg !== 'rgb(239, 239, 239)' && parseFloat(famFirst.rad) >= 8 && /Inter/.test(famFirst.ff), 'E ' + dn + (dark ? ' dark' : ' light') + ': family dropdown styled when Community first draws with a late stylesheet (' + JSON.stringify(famFirst) + ')');
        ok(bad.length === 0, 'E ' + dn + (dark ? ' dark' : ' light') + ': every visible Sightings control in SnakeList\'s look, even with the stylesheet late (' + bad.length + ')' + (bad.length ? ': ' + bad.slice(0, 6).join(' | ') : ''));
        // the family dropdown itself
        const fam = await p.evaluate(() => { document.getElementById('sj-tab-explore').click(); setTimeout(() => { const m = document.querySelector('#sj-root [data-ix="mode"][data-v="newest"]'); if (m) m.click(); }, 600); return null; }).then(() => sleep(2500)).then(() => p.evaluate(() => {
          const b2 = document.querySelector('.sji-sel .sl-dd-btn'); if (!b2) return null; const s = getComputedStyle(b2); return { bg: s.backgroundColor, rad: s.borderTopLeftRadius, ff: s.fontFamily, h: b2.getBoundingClientRect().height }; }));
        ok(fam && fam.bg !== 'rgb(239, 239, 239)' && parseFloat(fam.rad) >= 8 && /Inter/.test(fam.ff) && fam.h >= 36, 'E ' + dn + (dark ? ' dark' : ' light') + ': "All snake families" is a SnakeList dropdown (' + JSON.stringify(fam) + ')');
        await ctx.close();
      }
    }
  }
  // ---------------------------------------------------------------- F: REAL re-read of ids
  if (PART.includes('F') && REAL) {
    const pick = [].concat(IDS['species-desk'] || [], IDS['country-desk'] || [], IDS['city-desk'] || []).filter(Boolean);
    const sample = [pick[0], (IDS['country-desk'] || [])[0], (IDS['city-desk'] || [])[0]].filter(Boolean);
    const ctx = await b.newContext(); const p = await ctx.newPage();
    const chk = await p.evaluate(async (ids) => { const out = []; for (const id of ids) { const r = await fetch('https://api.inaturalist.org/v1/observations/' + id); const j = await r.json(); const o = j.results && j.results[0]; out.push(o ? { id: o.id, name: o.taxon && o.taxon.name, grade: o.quality_grade, snake: (o.taxon.ancestor_ids || []).indexOf(85553) >= 0, user: o.user && o.user.login, observed: o.observed_on } : null); await new Promise((r) => setTimeout(r, 1100)); } return out; }, sample);
    IDS.reread = chk;
    ok(chk.length > 0 && chk.every((o) => o && o.grade === 'research' && o.snake), 'F re-read from iNaturalist: ' + chk.map((o) => o && (o.id + ' ' + o.name + ' ' + o.grade + ' ' + o.user + ' ' + o.observed)).join('; '));
    ok(chk[0] && /^Acanthophis antarcticus/.test(chk[0].name), 'F the species page\'s first record is really Acanthophis antarcticus');
    await ctx.close();
  }
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, (REAL ? 'real' : 'fixture') + '-p25-ids.json'), JSON.stringify(IDS, null, 1));
  await b.close();
  console.log((fails ? 'FAILED' : 'ALL PASSED') + ': ' + passes + ' passed, ' + fails + ' failed');
})();
