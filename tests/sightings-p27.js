// Sightings p27 (27 Dec 2026, docs/requests/2026-12-27/01-answers-sightings-backtotop-mobile.md). Eduardo: "Deploy the new
// Sightings design with only Explore and My Sightings. However, make sure: Real public iNaturalist snake observations actually
// appear. Explore has a beautiful photography feed and accessible map view. My Sightings displays and saves real personal
// observations ... No fake observations or empty feeds are presented as working features."
//
// Two modes:
//   default (iNaturalist BLOCKED): every request to api.inaturalist.org fails. Explore must say so plainly (error + Try again),
//     never show a card, a skeleton that looks like a feed, or anything made up; offline says "offline"; My Sightings still works:
//     add -> reload -> still there; edit -> reload -> changed; delete -> reload -> gone; private by default.
//   REAL=1 (real network, nothing mocked): at least 10 real observation cards with real loaded photos and the observer's name,
//     a few re-read from api.inaturalist.org/v1/observations/<id> (research grade, a snake, not captive, CC0 / CC BY photo);
//     the map shows markers and its list, usable from the keyboard; no page errors.
// Run: python3 build-site.py; node tools/perf/ghserve.js <port> . ; then
//   PORT=<port> PAGE=index.html BASE=http://127.0.0.1:<port>/ [REAL=1] node tests/sightings-p27.js [shot-dir]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9877, PAGE = process.env.PAGE || 'index.html';
const BASE = (process.env.BASE || ('http://127.0.0.1:' + PORT + '/')) + PAGE;
const REAL = process.env.REAL === '1';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, n, full) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 74, fullPage: !!full }).catch(() => {}); };
const KEYS = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const UA = 'SnakeList, snakelist.com (test)';

async function newCtx(b, vp, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, colorScheme: opt.dark ? 'dark' : 'light' });
  await ctx.addInitScript((o) => {
    if (sessionStorage.getItem('p27-init')) return; sessionStorage.setItem('p27-init', '1');
    for (const k of o.keys) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
    if (o.dark) { localStorage.setItem('sl-theme', 'dark'); localStorage.setItem('theme', 'dark'); }
  }, { keys: KEYS, dark: !!opt.dark });
  if (opt.block) {
    ctx.inatHits = 0;
    await ctx.route(/inaturalist\.org|inaturalist-open-data/, (r) => { ctx.inatHits++; return r.abort('failed'); });
  }
  return ctx;
}
async function open(ctx, q) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.goto(BASE + (q || ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  const cue = await p.$('#hero-cue'); if (cue && await cue.isVisible().catch(() => false)) await cue.click().catch(() => {});
  return p;
}
async function toSightings(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').click());
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 60000 });
  await sleep(400);
}
const toNav = (p) => p.evaluate(() => { const n = document.getElementById('sj-nav'); if (n) n.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); });
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const realCards = (p) => p.$$eval('#sj-root .sji-card[data-oid]', (l) => l.map((c) => { const i = c.querySelector('.sji-ph img');
  return { id: +c.dataset.oid, name: (c.querySelector('.sji-name') || {}).textContent || '', sci: (c.querySelector('.sji-sci') || {}).textContent || '',
    user: (c.querySelector('.sji-mu span') || {}).textContent || '', credit: (c.querySelector('.sji-credit') || {}).textContent || '',
    img: i ? i.currentSrc || i.src : '', loaded: !!(i && i.complete && i.naturalWidth > 0), orig: (c.querySelector('a.sji-orig') || {}).href || '' }; }));
// the floating / fixed controls of the page must not sit on the Sightings controls or the first card's photo
const coverCheck = (p) => p.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const fixed = [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return (s.position === 'fixed' || s.position === 'sticky') && s.pointerEvents !== 'none' && !(parseInt(s.zIndex, 10) < 0) && vis(e) && !e.closest('#sj-root') && !e.closest('#sl-bnav') && e.id !== 'sl-bnav' && !/header|topbar|sl-top/i.test(e.id + ' ' + e.className); });
  const targets = [...document.querySelectorAll('#sj-nav button, .sjx-switch button, .sji-card[data-oid] .sji-orig, .sji-card[data-oid] [data-ix="save"], .sji-state button, .sj-add')].filter(vis);
  const out = [];
  for (const f of fixed) { const a = f.getBoundingClientRect(); for (const t of targets) { const c = t.getBoundingClientRect();
    if (c.bottom < 0 || c.top > innerHeight) continue;
    const x = Math.min(a.right, c.right) - Math.max(a.left, c.left), y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
    if (x > 4 && y > 4) out.push((f.id || f.className || f.tagName).toString().slice(0, 30) + ' over ' + (t.getAttribute('aria-label') || t.textContent).trim().slice(0, 20)); } }
  return out;
});

(async () => {
  const b = await chromium.launch();
  const DESK = { w: 1366, h: 900 }, PHONE = { w: 390, h: 844, m: 1 }, SMALL = { w: 360, h: 780, m: 1 }, LAND = { w: 844, h: 390, m: 1 };
  try {
    if (!REAL) {
      // ------------------------------------------------------------ A. iNaturalist blocked: honest error, no fake cards
      for (const [vp, nm] of (process.env.ONLY_C ? [] : [[PHONE, 'phone'], [DESK, 'desk']])) {
        const ctx = await newCtx(b, vp, { block: true });
        const p = await open(ctx, '?tab=sightings&sj=feed');
        await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 60000 }).catch(() => {});
        await p.waitForSelector('#sj-root .sji-state.err', { timeout: 60000 }).catch(() => {});
        const r = await p.evaluate(() => { const e = document.querySelector('#sj-root .sji-state.err'); return { err: e ? e.innerText : '', role: e ? e.getAttribute('role') : '', retry: !!(e && e.querySelector('[data-ix^="retry"]')),
          cards: document.querySelectorAll('#sj-root .sji-card[data-oid]').length, skel: [...document.querySelectorAll('#sj-root .sji-skel')].filter((x) => x.offsetParent).length,
          count: (document.getElementById('sji-count') || {}).textContent || '', text: document.getElementById('sj-root').innerText }; });
        ok(!!r.err && /unavailable|couldn't|can't|offline/i.test(r.err) && r.role === 'alert', 'A ' + nm + ': iNaturalist blocked -> a plain error ("' + r.err.replace(/\s+/g, ' ').slice(0, 90) + '")');
        ok(r.retry, 'A ' + nm + ': the error has a Try again button');
        ok(r.cards === 0 && r.skel === 0, 'A ' + nm + ': no observation card and no loading skeleton dressed as a feed (' + r.cards + ' cards, ' + r.skel + ' skeletons)');
        ok(!/Showing the latest|research-grade observations .* shown/.test(r.count), 'A ' + nm + ': no count line claiming observations ("' + r.count + '")');
        ok(!/TEST FIXTURE|Lorem|placeholder/i.test(r.text), 'A ' + nm + ': no placeholder or fixture text');
        if (nm === 'phone') { await toNav(p); await shot(p, 'blocked-feed-phone'); }
        const h0 = ctx.inatHits;
        await p.click('#sj-root .sji-state.err [data-ix^="retry"]'); await sleep(2500);
        await p.waitForSelector('#sj-root .sji-state.err', { timeout: 30000 }).catch(() => {});
        ok(ctx.inatHits > h0 && await p.$$eval('#sj-root .sji-card[data-oid]', (l) => l.length) === 0 && !!(await p.$('#sj-root .sji-state.err')), 'A ' + nm + ': Try again really asks iNaturalist again, and still shows the error, not cards (' + (ctx.inatHits - h0) + ' new requests)');
        // the map: an error line with Try again, no rows
        await p.click('.sjx-switch [data-v="explore"]'); await sleep(2500);
        await p.waitForFunction(() => window.SL_SJI && window.SL_SJI.mapState().state === 'err', null, { timeout: 40000 }).catch(() => {});
        const m = await p.evaluate(() => ({ st: window.SL_SJI && window.SL_SJI.mapState().state, rows: document.querySelectorAll('.sjx-row').length, line: (document.querySelector('.sji-errline') || {}).textContent || '', retry: !!document.querySelector('[data-ix="retry-map"]') }));
        ok(m.st === 'err' && m.rows === 0 && !!m.line && m.retry, 'A ' + nm + ': Map says it could not load ("' + m.line.slice(0, 70) + '"), Try again, no rows');
        if (nm === 'phone') { await toNav(p); await shot(p, 'blocked-map-phone'); }
        ok(p.errs.length === 0, 'A ' + nm + ': no page errors ' + p.errs.slice(0, 2).join(' | '));
        await ctx.close();
      }
      // ------------------------------------------------------------ B. offline: says offline
      if (!process.env.ONLY_C) {
        const ctx = await newCtx(b, PHONE, { block: true });
        const p = await open(ctx, '?tab=sightings&sj=feed');
        await p.waitForSelector('#sj-root .sji-state.err', { timeout: 60000 }).catch(() => {});
        await ctx.setOffline(true);
        await p.click('#sj-root .sji-state.err [data-ix^="retry"]').catch(() => {}); await sleep(2500);
        const t = await p.evaluate(() => (document.querySelector('#sj-root .sji-state.err') || {}).innerText || '');
        ok(/offline/i.test(t) && /own sightings still work/i.test(t), 'B offline: "' + t.replace(/\s+/g, ' ').slice(0, 90) + '"');
        ok(await p.$$eval('#sj-root .sji-card[data-oid]', (l) => l.length) === 0, 'B offline: no observation cards');
        await toNav(p); await shot(p, 'offline-feed-phone');
        await ctx.close();
      }
      // ------------------------------------------------------------ C. My Sightings: add, reload, edit, reload, delete, reload
      for (const [vp, nm] of [[PHONE, 'phone'], [DESK, 'desk']]) {
        const ctx = await newCtx(b, vp, { block: true });
        let p = await open(ctx, '');
        await toSightings(p);
        await p.click('#sj-tab-mine'); await sleep(600);
        ok(await p.evaluate(() => window.SL_SJ.sub() === 'journal'), 'C ' + nm + ': My Sightings opens the journal');
        const n0 = (await p.evaluate(() => window.SL_SJ.all())).length;
        await p.locator('#sj-root .sj-add:visible, #sj-root button:has-text("Add your first sighting"):visible').first().click(); await p.waitForSelector('.sj-sheet');
        await p.fill('#sj-f-sp', 'grass snake'); await sleep(250); await p.keyboard.press('Enter');
        await p.fill('#sj-f-where', 'near Sintra, Portugal'); await sleep(100);
        await p.fill('#sj-f-notes', 'p27 test: basking by a stream').catch(() => {});
        if (nm === 'phone') await shot(p, 'mine-form-phone');
        await p.click('#sj-f-save'); await sleep(700);
        let R = await p.evaluate(() => window.SL_SJ.all());
        const rec = R.find((r) => !r.legacy && r.species === 'natrix-natrix');
        ok(R.length === n0 + 1 && rec && rec.privacy === 'private', 'C ' + nm + ': saved a Grass Snake sighting, private by default (' + (rec && rec.id) + ')');
        ok(await p.evaluate((id) => !!document.querySelector('.sj-card[data-id="' + id + '"], [data-id="' + id + '"]'), rec && rec.id), 'C ' + nm + ': it is shown in My Sightings');
        if (nm === 'phone') { await toNav(p); await shot(p, 'mine-list-phone'); }
        if (nm === 'desk') { await toNav(p); await shot(p, 'mine-list-desk'); }
        // reload: still there
        await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
        await toSightings(p); await p.click('#sj-tab-mine'); await sleep(600);
        R = await p.evaluate(() => window.SL_SJ.all());
        ok(R.some((r) => r.id === rec.id && /Sintra/.test(JSON.stringify(r))), 'C ' + nm + ': after a reload the sighting is still there');
        const stored = await p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('sl-sj-records')); return s && s.v === 1 && Array.isArray(s.recs); } catch (e) { return false; } });
        ok(stored, 'C ' + nm + ': stored on this device in the existing format (sl-sj-records v1)');
        // (p27 found: the merged p25b code re-declared the outings key, so outings went to 'sl-sj-xview' and were overwritten by 'feed')
        const keys = await p.evaluate(() => ({ xv: localStorage.getItem('sl-sj-xview'), ses: localStorage.getItem('sl-sj-sessions') }));
        ok((keys.xv === null || /^(feed|explore)$/.test(keys.xv)) && (keys.ses === null || /^\{"v":1/.test(keys.ses)), 'C ' + nm + ': the Explore view and the outings are kept under their own keys (sl-sj-xview ' + keys.xv + ', sl-sj-sessions ' + (keys.ses ? keys.ses.slice(0, 12) : null) + ')');
        // edit
        await p.evaluate((id) => { const c = document.querySelector('.sj-card[data-id="' + id + '"] .sj-card-open, [data-id="' + id + '"] .sj-card-open, .sj-row[data-id="' + id + '"]'); if (c) c.click(); }, rec.id);
        await p.waitForSelector('.sj-det', { timeout: 10000 }).catch(() => {});
        await p.click('[data-d="edit"]'); await p.waitForSelector('#sj-f-notes');
        await p.fill('#sj-f-notes', 'p27 edited: swimming across a pond');
        await p.click('#sj-f-save'); await sleep(600);
        await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
        await toSightings(p); await p.click('#sj-tab-mine'); await sleep(600);
        R = await p.evaluate(() => window.SL_SJ.all());
        ok(R.some((r) => r.id === rec.id && /p27 edited: swimming/.test(JSON.stringify(r))), 'C ' + nm + ': the edit is kept after a reload');
        // delete
        await p.keyboard.press('Escape').catch(() => {});
        await p.evaluate((id) => { const c = document.querySelector('.sj-card[data-id="' + id + '"] .sj-card-open, [data-id="' + id + '"] .sj-card-open, .sj-row[data-id="' + id + '"]'); if (c) c.click(); }, rec.id);
        await p.waitForSelector('.sj-det', { timeout: 10000 }).catch(() => {});
        await p.click('[data-d="del"]'); await sleep(7000); // (past the Undo window)
        await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
        await toSightings(p); await p.click('#sj-tab-mine'); await sleep(600);
        R = await p.evaluate(() => window.SL_SJ.all());
        ok(!R.some((r) => r.id === rec.id) && R.length === n0, 'C ' + nm + ': deleted, and still gone after a reload (' + R.length + ' left)');
        ok(p.errs.length === 0, 'C ' + nm + ': no page errors ' + p.errs.slice(0, 2).join(' | '));
        await ctx.close();
      }
    } else {
      // ------------------------------------------------------------ R. the real iNaturalist API
      const seen = new Set();
      for (const [vp, nm, opt] of [[DESK, 'desk', {}], [PHONE, 'phone', {}], [SMALL, 'small', {}], [LAND, 'landscape', {}], [PHONE, 'phone-dark', { dark: true }], [DESK, 'desk-dark', { dark: true }]]) {
        const ctx = await newCtx(b, vp, opt);
        const reqs = []; ctx.on('request', (q) => { if (/api\.inaturalist\.org\/v\d\/observations/.test(q.url())) reqs.push(q.url()); });
        const p = await open(ctx, '');
        await toSightings(p);
        await p.waitForSelector('#sj-root .sji-card[data-oid]', { timeout: 60000 }).catch(() => {});
        // the first page has 24; on a phone the photos below the screen load lazily - scroll through them
        for (let i = 0; i < 6; i++) { await p.evaluate(() => window.scrollBy(0, innerHeight * 0.9)); await sleep(500); }
        await p.waitForFunction(() => [...document.querySelectorAll('#sj-root .sji-card[data-oid] .sji-ph img')].filter((i) => i.complete && i.naturalWidth > 0).length >= 10, null, { timeout: 45000 }).catch(() => {});
        const C = await realCards(p);
        const good = C.filter((c) => c.loaded && /inaturalist/.test(c.img) && c.user && /Photo: .+ · (CC0|CC BY 4\.0)/.test(c.credit) && /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(c.orig));
        good.forEach((c) => seen.add(c.id));
        ok(good.length >= 10, 'R ' + nm + ': ' + good.length + ' real observation cards with a loaded photo, observer and licence credit (of ' + C.length + '), e.g. ' + good.slice(0, 3).map((c) => c.id + ' ' + c.sci + ' by ' + c.user).join('; '));
        ok(reqs.length > 0 && reqs.every((u) => /captive=false/.test(u) && /taxon_id=85553/.test(u)), 'R ' + nm + ': asked iNaturalist live for snakes (taxon 85553), captive=false (' + reqs.length + ' request(s))');
        ok(reqs.some((u) => /quality_grade=research/.test(u)), 'R ' + nm + ': the feed asks for Research Grade');
        ok(await noHScroll(p), 'R ' + nm + ': no sideways scroll');
        await toNav(p); await sleep(400);
        const cov = await coverCheck(p);
        ok(cov.length === 0, 'R ' + nm + ': no floating control covers the tabs, cards or buttons ' + cov.slice(0, 3).join(' | '));
        await shot(p, 'after-feed-' + nm);
        // the map
        await p.click('.sjx-switch [data-v="explore"]');
        await p.waitForFunction(() => window.SL_SJI && window.SL_SJI.mapState().state === 'ok' && document.querySelector('.sjx-row'), null, { timeout: 60000 }).catch(() => {});
        await sleep(800);
        const m = await p.evaluate(() => ({ st: window.SL_SJI.mapState(), rows: document.querySelectorAll('.sjx-row').length, mk: document.querySelectorAll('#sji-map .sj-mk, #sji-map .sj-cl, #sji-map [class*="mk"], #sji-map canvas').length }));
        ok(m.st.state === 'ok' && m.st.n >= 10 && m.rows > 0 && m.mk > 0, 'R ' + nm + ': the map has ' + m.st.n + ' real observations (' + m.mk + ' markers / layers) and a list of ' + m.rows + ' rows');
        if (nm === 'desk' || nm === 'phone') {
          // keyboard: Tab to the first row of the list and press Enter -> that observation opens
          await p.focus('.sjx-row'); await p.keyboard.press('Enter');
          await p.waitForSelector('.sji-pop .sji-pop1, .sji-pop .sji-orig', { timeout: 10000 }).catch(() => {});
          const k = await p.evaluate(() => ({ orig: (document.querySelector('.sji-pop .sji-orig') || {}).href || '', fv: getComputedStyle(document.querySelector('.sjx-row')).outlineStyle }));
          ok(/inaturalist\.org\/observations\/\d+$/.test(k.orig), 'R ' + nm + ': keyboard - Enter on a list row opens that observation (' + k.orig + ')');
          const inSheet = await p.evaluate(() => !!(document.activeElement && document.activeElement.closest('.sji-pop')));
          await p.keyboard.press('Escape'); await sleep(300);
          const esc = await p.evaluate(() => ({ open: !!document.querySelector('.sji-pop'), back: !!(document.activeElement && document.activeElement.classList.contains('sjx-row')) }));
          ok(inSheet && !esc.open && esc.back, 'R ' + nm + ': keyboard - the focus moves into the sheet; Escape closes it and returns the focus to the list row (in sheet ' + inSheet + ', closed ' + !esc.open + ', back ' + esc.back + ')');
          const zoom = await p.$$eval('#sji-map button', (l) => l.filter((x) => x.offsetParent).map((x) => x.getAttribute('aria-label') || x.textContent.trim()).filter(Boolean));
          ok(zoom.length >= 2, 'R ' + nm + ': the map controls are labelled buttons (' + zoom.slice(0, 4).join(', ') + ')');
        }
        await toNav(p); await sleep(300); await shot(p, 'after-map-' + nm);
        // My Sightings
        await p.click('#sj-tab-mine'); await sleep(800); await toNav(p); await shot(p, 'after-mine-' + nm);
        ok(p.errs.length === 0, 'R ' + nm + ': no page errors ' + p.errs.slice(0, 2).join(' | '));
        await ctx.close();
      }
      // re-read a few from iNaturalist itself
      const ids = [...seen].slice(0, 4);
      const ctx = await b.newContext({ userAgent: UA });
      const rq = ctx.request;
      const res = await rq.get('https://api.inaturalist.org/v1/observations?id=' + ids.join(',') + '&per_page=4', { headers: { 'User-Agent': UA } }).then((r) => r.json()).catch(() => ({ results: [] }));
      const rr = res.results || [];
      ok(rr.length === ids.length && rr.every((o) => o.quality_grade === 'research' && (o.taxon.ancestor_ids || []).includes(85553) && o.captive === false && (o.photos || []).some((ph) => /^(cc0|cc-by)$/.test(ph.license_code || ''))),
        'R re-read from iNaturalist: ' + rr.map((o) => o.id + ' ' + o.taxon.name + ' (' + o.quality_grade + ', captive ' + o.captive + ', ' + o.user.login + ', ' + o.observed_on + ')').join('; '));
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'real-p27-ids.json'), JSON.stringify(rr.map((o) => ({ id: o.id, taxon: o.taxon.name, grade: o.quality_grade, captive: o.captive, observer: o.user.login, observed_on: o.observed_on })), null, 1));
      await ctx.close();
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log((REAL ? 'REAL API' : 'BLOCKED') + ' mode: ' + passes + ' passed, ' + fails + ' failed');
})();
