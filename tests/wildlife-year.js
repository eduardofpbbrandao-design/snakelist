// Run: python3 build-site.py, serve the repo, then  PORT=<port> PAGE=index.html node tests/wildlife-year.js [screenshot-dir]
// My Wildlife Year (v7.04), inside My Sightings > Journal:
//  * no card (and nothing loaded) for a new user, or for one whose only sighting has no date; the sheet itself has an
//    honest empty state;
//  * sightings in 2025 and 2026 (several species, counts, an estimate, an unknown snake, photos, a trip, a "maybe the same
//    snake" link, achievement dates): only 2025 and 2026 can be chosen; every number equals window.SL_SIGHT_STATS({year})
//    AND an independent count of the saved data; snakes reported are not called individuals; switching years changes them;
//  * the seven pages open (buttons, dots, arrow keys); favourite moments use the same hearts as Favourites;
//  * the share picture: defaults (numbers, most-seen, countries; no regions, no photo), never a town; Save makes a PNG;
//  * year.js / year.css are fetched only when opened; SL_SIGHT_STATS() without a year is unchanged;
//  * desktop 1366 + phone 390, light + dark: no page errors, no sideways scrolling.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9215, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function open(b, { phone = false, dark = false } = {}) {
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, colorScheme: dark ? 'dark' : 'light', acceptDownloads: true });
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('request', (r) => p.reqs.push(r.url()));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('sl-theme', 'dark');
  }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p };
}
async function toJournal(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').scrollIntoView({ block: 'center' }));
  await p.click('#tab-sightings');
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready && document.querySelector('#sj-root .sj-wrap'), null, { timeout: 60000 });
  await p.evaluate(() => window.SL_SJ.show('journal')); await p.waitForTimeout(300);
}
// the test data, saved through SnakeList's own functions (as the Add sighting form does)
async function seed(p) {
  return p.evaluate((px) => {
    const S = window.SL_SJ, L = (t, c) => ({ text: t, country: c });
    const ses = (iso, loc, rows) => S.saveSession({ date: { prec: iso.length === 10 ? 'day' : iso.length === 7 ? 'month' : 'year', iso }, start: '', end: '', loc, notes: 'secret note', privacy: 'private' }, rows);
    const a = ses('2026-05-03', L('Sintra, Lisbon, Portugal', 'Portugal'), [{ species: 'vipera-latastei', count: 2 }, { species: 'malpolon-monspessulanus', count: 1, photos: [px] }]);
    const b = ses('2026-05-20', L('Sintra, Lisbon, Portugal', 'Portugal'), [{ species: 'vipera-latastei', count: 3, est: true }]);
    const c = ses('2026-08-11', L('Bordeaux, Nouvelle-Aquitaine, France', 'France'), [{ species: 'natrix-helvetica', count: 4, photos: [px, px] }, { species: '', count: 1 }]);
    const d = ses('2026-08', L('France', 'France'), [{ species: 'vipera-latastei', count: 1 }]);
    const e = ses('2025-06-02', L('Faro, Algarve, Portugal', 'Portugal'), [{ species: 'malpolon-monspessulanus', count: 1 }]);
    const f = ses('2026', L('Spain', 'Spain'), [{ species: 'coronella-austriaca', count: 1 }]);
    const t = S.tripSave({ name: 'Summer in France', from: '2026-08-10', to: '2026-08-12', place: 'France', state: 'done', privacy: 'private' });
    S.setSessionTrip(c.sid || ('R:' + c.recs[0].id), t.id);
    // "maybe the same snake": one of the 3 snakes of outing b may be one of outing a's
    const rb = b.recs[0].id, ra = a.recs[0].id;
    S.setIndividuals(rb, [{ cond: 'alive', same: ra }]);
    try { localStorage.setItem('sl-ach-dates', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('sl-ach-dates') || '{}'), { sjSes1: '2026-05-03', sjMix: '2026-05-03', sp1: '2025-01-02' }))); } catch (x) {}
    return { ok: [a, b, c, d, e, f].every((x) => x.ok), trip: !!t };
  }, PX);
}
// an independent count from the saved data (localStorage), not through sightings/sj.js
async function independent(p, year) {
  return p.evaluate((y) => {
    const R = JSON.parse(localStorage.getItem('sl-sj-records')).recs, X = JSON.parse(localStorage.getItem('sl-sj-sessions') || '{"ses":{},"ox":{},"trips":{}}');
    const dateOf = (r) => { const o = X.ox[r.id]; return o && o.s && X.ses[o.s] ? X.ses[o.s].date.iso : r.date.iso; };
    const Ry = R.filter((r) => String(dateOf(r)).slice(0, 4) === y);
    const out = new Set(Ry.map((r) => { const o = X.ox[r.id]; return o && o.s && X.ses[o.s] ? o.s : 'R:' + r.id; }));
    const sp = new Set(Ry.filter((r) => r.species).map((r) => r.species));
    return { outings: out.size, snakes: Ry.reduce((s, r) => s + (r.count || 0), 0), species: sp.size, countries: [...new Set(Ry.map((r) => r.loc.country).filter(Boolean))].sort(), photos: Ry.reduce((s, r) => s + (r.photos || 0), 0) };
  }, year);
}

(async () => {
  const b = await chromium.launch();
  // 1. empty states
  {
    const { ctx, p } = await open(b);
    await toJournal(p);
    ok(!(await p.$('.sj-yearcard')), 'new user: no My Wildlife Year card');
    ok(!p.reqs.some((u) => /sightings\/year\./.test(u)), 'year.js / year.css not loaded with the journal');
    await p.evaluate(() => window.SL_SJ.saveSession({ date: { prec: 'unknown', iso: '' }, loc: { text: '', country: '' }, privacy: 'private' }, [{ species: 'natrix-helvetica', count: 1 }]));
    await p.evaluate(() => window.SL_SJ.render()); await p.waitForTimeout(200);
    ok(!(await p.$('.sj-yearcard')), 'only an undated sighting: still no card (it is in no year)');
    // the sheet itself, opened with no years
    await p.evaluate(() => new Promise((res) => { const s = document.createElement('script'); s.src = 'sightings/year.js'; s.onload = res; document.head.appendChild(s); }));
    await p.evaluate(() => window.SL_SJ_YEAR.open());
    ok(/Nothing to show yet/.test(await p.textContent('.sjy')), 'opened with no dated sightings: an honest empty state');
    ok(p.errs.length === 0, 'empty: no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // 2. data, numbers, pages, share (desktop light)
  {
    const { ctx, p } = await open(b);
    await toJournal(p);
    const before = await p.evaluate(() => JSON.stringify(window.SL_SIGHT_STATS()));
    const s = await seed(p); ok(s.ok && s.trip, 'test sightings saved through SnakeList\'s own save');
    await p.evaluate(() => window.SL_SJ.render()); await p.waitForTimeout(300);
    const all = await p.evaluate(() => window.SL_SIGHT_STATS());
    ok(all.sessions === 6 && !all.year && all.byYear.length === 2, 'SL_SIGHT_STATS() without a year still counts everything (6 outings, 2 years) - before seeding: ' + JSON.parse(before).sessions);
    ok(await p.$('.sj-yearcard'), 'card shown under Your numbers');
    ok(/See your 2026/.test(await p.textContent('.sj-yearcard')), 'the card offers the latest year (2026)');
    await p.click('.sj-yearcard [data-act="year"]');
    await p.waitForSelector('.sjy-page h3', { timeout: 15000 });
    ok(p.reqs.filter((u) => /sightings\/year\.(js|css)/.test(u)).length === 2, 'year.js + year.css fetched on first open');
    const years = await p.$$eval('#sjy-y option', (o) => o.map((x) => x.textContent));
    ok(JSON.stringify(years) === '["2026","2025"]', 'only years with data: ' + years.join(', '));
    for (const y of ['2026', '2025']) {
      if (y === '2025') { await p.selectOption('#sjy-y', '2025'); await p.waitForTimeout(150); }
      const S = await p.evaluate((y) => window.SL_SIGHT_STATS({ year: y }), y), I = await independent(p, y);
      ok(S.sessions === I.outings && S.snakes === I.snakes && S.species === I.species && JSON.stringify(S.countryList) === JSON.stringify(I.countries) && S.photoCount === I.photos,
        y + ': shared numbers = independent count (outings ' + S.sessions + ', snakes ' + S.snakes + ', species ' + S.species + ', countries ' + S.countryList.join('/') + ', photos ' + S.photoCount + ')');
      const tiles = await p.$$eval('.sjy-tiles li', (l) => l.map((x) => x.textContent));
      ok(tiles.some((t) => t.startsWith(String(S.sessions)) && /outing/.test(t)) && tiles.some((t) => t.startsWith(String(S.species)) && /species/.test(t)), y + ': page 1 shows those numbers (' + tiles.join(' | ') + ')');
      const txt = await p.textContent('.sjy-page');
      ok(!/individual/i.test(txt), y + ': reported snakes are never called individuals');
      if (y === '2026') {
        ok(S.sessions === 5 && S.snakes === 13 && S.species === 4 && S.unknownCounts === 0 && S.trips === 1 && S.links === 1 && S.distinctMin === 12, '2026 hand-checked: 5 outings, 13 snakes, 4 species, 1 trip, 1 "maybe same" -> at least 12 different');
        ok(/at least\s*12\s*were different/.test(txt.replace(/\s+/g, ' ')), '2026: "at least 12 were different snakes" only because of the "maybe the same snake" mark');
        ok(S.regionList.join('|') === 'Lisbon, Portugal|Nouvelle-Aquitaine, France' && !/Sintra|Bordeaux/.test(JSON.stringify(S.regionList)), '2026 regions without towns: ' + S.regionList.join(' / '));
      } else {
        ok(S.sessions === 1 && S.species === 1 && /Only 1 outing/.test(txt), '2025: 1 outing + "only 1 outing so far" note');
        ok(/the same snake seen twice counts twice/.test(txt), '2025 (no "maybe same" marks): says reports can include the same snake twice');
      }
    }
    await p.selectOption('#sjy-y', '2026'); await p.waitForTimeout(150);
    // pages
    const titles = [];
    for (let i = 0; i < 7; i++) { titles.push(await p.textContent('.sjy-t')); if (i < 6) await p.click('[data-y="next"]'); }
    ok(titles.join('|') === 'Your year in snakes|Most encountered species|Adventures|Photography|Achievements|Month by month|Favourite moments', 'seven pages with Next: ' + titles.join(', '));
    ok(await p.$eval('[data-y="next"]', (x) => x.disabled), 'Next is off on the last page');
    await p.click('.sjy-dots button[data-i="1"]');
    const most = await p.textContent('.sjy-page');
    ok(/Lataste/.test(most) && /3 outings/.test(most), 'most encountered: Lataste\'s viper on 3 outings (' + most.slice(0, 80).replace(/\s+/g, ' ') + ')');
    await p.keyboard.press('ArrowRight');
    const adv = await p.textContent('.sjy-page');
    ok(/Summer in France/.test(adv) && /Portugal/.test(adv) && !/Sintra|Bordeaux|secret note/.test(adv), 'adventures: the trip, countries, no towns or notes');
    await p.keyboard.press('ArrowRight');
    ok((await p.$$('.sjy-photos img')).length === 3, 'photography: the 3 own photos of 2026');
    await p.keyboard.press('ArrowRight');
    const ach = await p.textContent('.sjy-page');
    ok(/First Outing/.test(ach) && /Mixed Bag/.test(ach) && !/First Snake|sp1/.test(ach), 'achievements: the 2 with a 2026 date only');
    await p.keyboard.press('ArrowRight');
    const mon = await p.$$eval('.sjy-months b', (b) => b.map((x) => x.textContent));
    ok(mon[4] === '2' && mon[7] === '2', 'month by month: 2 in May, 2 in August (' + mon.join(',') + ')');
    ok(/1 outing has only a year/.test(await p.textContent('.sjy-page')), 'the outing with only a year is said not to be in a month');
    await p.keyboard.press('ArrowRight');
    const n0 = (await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sj-favs') || '[]'))).length;
    await p.click('.sjy-fav .sjy-heart');
    const favs = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sj-favs') || '[]'));
    ok(favs.length === n0 + 1 && /Your favourite moment/.test(await p.textContent('.sjy-page')), 'a heart picks a favourite moment (saved as a favourite sighting)');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'year-fav-desktop-light.jpg'), type: 'jpeg', quality: 78 });
    // share picture
    await p.click('[data-y="share"]'); await p.waitForTimeout(300);
    const opts = await p.$$eval('.sjy-opts input', (i) => i.map((x) => x.value + ':' + x.checked));
    ok(opts.join(',') === 'nums:true,most:true,ctry:true,reg:false,photo:false', 'share defaults: numbers, most-seen, countries on; regions and photo off (' + opts.join(',') + ')');
    const dl = p.waitForEvent('download', { timeout: 10000 }).catch(() => null);
    await p.click('[data-y="png"]');
    const d = await dl;
    let png = false; if (d) { const f = await d.path(); const buf = fs.readFileSync(f); png = buf.slice(1, 4).toString() === 'PNG' && buf.length > 5000; if (SHOTS) fs.copyFileSync(f, path.join(SHOTS, 'year-share.png')); }
    ok(png && d.suggestedFilename() === 'snakelist-wildlife-year-2026.png', 'Save picture downloads a PNG (' + (d ? d.suggestedFilename() : 'none') + ')');
    await p.click('.sjy-opts input[value="photo"]'); await p.waitForTimeout(300);
    ok(await p.$eval('.sjy-canvas', (c) => c.toDataURL().length > 10000), 'ticking "one of my photos" redraws the picture');
    ok(p.errs.length === 0, 'desktop: no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // 3. looks: desktop + phone, light + dark
  for (const phone of [false, true]) for (const dark of [false, true]) {
    const tag = (phone ? 'phone 390' : 'desktop 1366') + (dark ? ' dark' : ' light');
    const { ctx, p } = await open(b, { phone, dark });
    await toJournal(p); await seed(p); await p.evaluate(() => window.SL_SJ.render()); await p.waitForTimeout(300);
    if (SHOTS) { const c = await p.$('.sj-yearcard'); await c.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, 'year-card-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '.jpg'), type: 'jpeg', quality: 72 }); }
    await p.click('.sj-yearcard [data-act="year"]'); await p.waitForSelector('.sjy-page h3', { timeout: 15000 });
    for (let i = 0; i < 7; i++) {
      await p.evaluate((i) => window.SL_SJ_YEAR.go(i), i); await p.waitForTimeout(120);
      const sw = await p.evaluate(() => { const s = document.querySelector('.sjy-sheet'); return [document.documentElement.scrollWidth, innerWidth, s.scrollWidth, s.clientWidth]; });
      if (sw[0] > sw[1] + 1 || sw[2] > sw[3] + 1) ok(false, tag + ' page ' + (i + 1) + ': sideways overflow ' + sw.join('/'));
      if (SHOTS && (i < 3 || i === 5 || (!phone && !dark))) await p.screenshot({ path: path.join(SHOTS, 'year-p' + (i + 1) + '-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '.jpg'), type: 'jpeg', quality: 72 });
    }
    ok(true, tag + ': all 7 pages drawn');
    if (phone && !dark && SHOTS) { await p.click('[data-y="share"]'); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('.sjy-share').scrollIntoView()); await p.screenshot({ path: path.join(SHOTS, 'year-share-phone-light.jpg'), type: 'jpeg', quality: 72 }); }
    ok(p.errs.length === 0, tag + ': no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
