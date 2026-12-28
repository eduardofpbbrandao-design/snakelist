// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/sightings-v679.js [screenshot-dir]
// v6.79 (8 Dec 2026) the Sightings tab: Eduardo's "COMPLETELY IMPROVE THE SIGHTINGS SYSTEM", section 14's 18 scenarios
// (each line says which), plus: the old encounters are copied into the journal and never lost, the inner tabs,
// favourites (hearts on journal cards and on the Species Checklist's cards), and the Seen list as before.
// iNaturalist is MOCKED with tests/fixtures/inat-sightings.json (and made to fail in the phone run).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const FIX = require(path.join(__dirname, 'fixtures', 'inat-sightings.json')).results;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let fails = 0; const results = {};
const ok = (c, m, sc) => { console.log((c ? 'PASS ' : 'FAIL ') + (sc ? '[S' + sc + '] ' : '') + m); if (!c) { fails++; process.exitCode = 1; } if (sc) { results[sc] = results[sc] || { pass: 0, fail: 0 }; results[sc][c ? 'pass' : 'fail']++; } };
const STATE = { done: ['boa-constrictor', 'python-regius', 'natrix-natrix', 'vipera-berus'], wish: [], follow: [],
  notes: { 'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' },
    'python-regius': { iso: '2023-08', when: 'Aug 2023', where: 'Accra, Ghana', more: JSON.stringify([{ iso: '2022-01-03', where: 'Kumasi, Ghana', cond: 'dead' }]), n: '2' },
    'natrix-natrix': { where: 'Sintra, Portugal' } } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 72 }); };

async function open(b, vp, opts) {
  opts = opts || {};
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: opts.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.outside = [];
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url(); p.outside.push({ u, body: r.request().postData() || '' });
    const J = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/static\.inaturalist\.org\/photos\//.test(u)) return opts.inatDown ? r.abort() : r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    if (/api\.inaturalist\.org\/v[12]\/observations\?/.test(u)) /* (p22: the Sightings map asks v2 with fields) */ return opts.inatDown ? r.abort() : J({ total_results: FIX.length, results: FIX });
    return r.abort();
  });
  if (opts.blockSj) await p.route(/sightings\/sj\.js/, (r) => r.abort());
  await p.addInitScript((a) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (a.dark) localStorage.setItem('snakelist.theme', 'dark');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-web-state', a.st); localStorage.setItem('sl-test-seeded', '1'); }
  }, { st: JSON.stringify(STATE), dark: !!opts.dark });
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p };
}
async function toSightings(p, sub) {
  await p.evaluate(() => { document.getElementById('tab-sightings').click(); });
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready, null, { timeout: 20000 });
  // (p27: since p25b Sightings opens on Explore; this test is about My Sightings, so open it first)
  await p.click('#sj-tab-mine'); await p.waitForTimeout(300);
  if (sub && sub !== 'mine') await p.click('#sj-tab-' + sub);
  await p.waitForTimeout(400);
}
const recs = (p) => p.evaluate(() => window.SL_SJ.all());
async function pickSpecies(p, px, q, id) {
  await p.fill('#' + px + '-sp', q); await p.waitForTimeout(150);
  const first = await p.evaluate((px) => { const li = document.querySelector('#' + px + '-list li'); return li && li.textContent; }, px);
  if (id) await p.evaluate((a) => { const S = window.SL_SJ; void S; }, null);
  return first;
}
// a big JPEG with an EXIF (APP1) block that holds a fake GPS position and a marker we can look for afterwards
async function exifJpeg(p) {
  const b64 = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 2400, 1600); g.addColorStop(0, '#2b6a2a'); g.addColorStop(1, '#e0a526'); x.fillStyle = g; x.fillRect(0, 0, 2400, 1600); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
  const jpg = Buffer.from(b64, 'base64');
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), Buffer.from('MM\0*\0\0\0\x08', 'binary'), Buffer.from('GPS-SECRET-MARKER 38.72231N 9.13934W', 'ascii')]);
  const len = Buffer.alloc(2); len.writeUInt16BE(payload.length + 2);
  return Buffer.concat([jpg.slice(0, 2), Buffer.from([0xff, 0xe1]), len, payload, jpg.slice(2)]);
}

(async () => {
  const b = await chromium.launch();
  // ================================================================== desktop
  {
    const vp = { width: 1280, height: 860 }, { ctx, p } = await open(b, vp);
    const before = await p.evaluate(() => localStorage.getItem('sl-web-state'));
    // the tab is called Sightings and has its own tabs inside
    ok(/^\s*Sightings\s*\(?4/.test(await p.textContent('#tab-sightings')), 'the main tab is called "Sightings" (was My Sightings) and still counts the seen snakes');
    ok(await p.evaluate(() => document.getElementById('sj-host').hidden), 'the inner tabs are not shown on the Species Checklist');
    await toSightings(p);
    // v6.94: three sections (My Sightings, Community Sightings, Species Discovered); My Sightings keeps Journal / Map / Favourites / Seen list as chips
    ok(await p.evaluate(() => !document.getElementById('sj-host').hidden && document.querySelectorAll('#sj-nav [role=tab]').length === 2 && document.querySelectorAll('#sj-subnav [data-sub]').length === 4), 'Sightings has 2 sections (p25b: Explore, My Sightings), and My Sightings has Journal, Map, Favourites, Seen list');
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('grid')).display === 'none'), 'My Sightings (the journal) puts the Seen list cards away');
    // ---- migration: the 4 encounters logged with Mark seen are in the journal, and nothing saved changed
    let R = await recs(p);
    ok(R.length === 4 && R.every((r) => r.legacy && r.privacy === 'private'), 'the 4 encounters logged before (Mark seen) are copied into the journal, private (' + R.length + ')');
    ok(await p.evaluate(() => document.querySelectorAll('#sj-gallery .sj-card').length) === 4, 'the journal gallery shows them');
    ok((await p.evaluate(() => localStorage.getItem('sl-web-state'))) === before, 'opening the journal never changes the saved list (sl-web-state)');
    ok(await p.evaluate(() => /SnakeList observation/i.test(document.querySelector('.sj-card').textContent)), 'cards are labelled SnakeList observation');
    await shot(p, 'desk-journal');

    // ---- S1: a private sighting without a photo
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    const first = await pickSpecies(p, 'sj-f', 'grass snake');
    ok(/^Grass Snake/.test(first || ''), 'typing "grass snake" offers the Grass Snake first ("' + first + '")', 1);
    await p.keyboard.press('Enter');
    await p.fill('#sj-f-where', 'near Sintra, Portugal'); await p.waitForTimeout(100);
    await shot(p, 'desk-form');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); let r1 = R.find((r) => !r.legacy && r.species === 'natrix-natrix');
    ok(r1 && r1.privacy === 'private' && r1.photos === 0 && r1.date.prec === 'day' && /^SLO-/.test(r1.id), 'saved: Grass Snake, private by default, no photo, today\'s date, its own SnakeList ID', 1);
    ok(r1 && await p.evaluate((id) => window.SL_SJ.statusOf(id), r1.id) === 'unverified', 'its status is Unverified (no iNaturalist, photo or expert needed)', 1);
    ok(r1 && await p.evaluate((id) => !!document.querySelector('.sj-card[data-id="' + id + '"]'), r1.id), 'it is in the journal at once', 1);
    // validation: nothing chosen -> a clear message, nothing saved
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    await p.click('#sj-f-save'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.getElementById('sj-f-err').hidden), 'Save without a snake says what is missing', 1);
    // ---- S2: a sighting with a photo (EXIF / GPS removed, made smaller)
    const big = await exifJpeg(p);
    ok(big.includes('GPS-SECRET-MARKER'), 'the test photo really carries an EXIF block with a GPS marker', 2);
    await pickSpecies(p, 'sj-f', 'european adder'); await p.keyboard.press('Enter');
    await p.click('[data-prec="month"]'); await p.fill('#sj-f-month', '2023-06');
    await p.fill('#sj-f-where', 'Lisb'); await p.waitForSelector('#sj-f-plist li'); await p.click('#sj-f-plist li');
    await p.setInputFiles('#sj-f-file', { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: big });
    await p.waitForSelector('#sj-f-photos img', { timeout: 15000 });
    ok(await p.evaluate(() => document.querySelector('[data-p="public-exact"]').disabled), 'Public · precise is not offered for a venomous snake (European Adder)', 8);
    await shot(p, 'desk-form-photo');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); const r2 = R.find((r) => !r.legacy && r.species === 'vipera-berus');
    ok(r2 && r2.photos === 1, 'saved with its photo', 2);
    const ph = r2 ? await p.evaluate((id) => window.SL_SJ.photos(id)[0], r2.id) : '';
    const bytes = Buffer.from(ph.split(',')[1] || '', 'base64');
    ok(/^data:image\/jpeg;base64,/.test(ph) && !bytes.includes('GPS-SECRET-MARKER') && !bytes.includes('Exif'), 'the saved photo has NO EXIF block and no GPS marker (re-encoded)', 2);
    const dims = await p.evaluate((u) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.src = u; }), ph);
    ok(dims[0] <= 1280 && dims[1] <= 1280 && dims[0] > 600, 'and it was made smaller (' + dims.join('x') + ', was 2400x1600)', 2);
    ok(r2 && await p.evaluate((id) => window.SL_SJ.statusOf(id), r2.id) === 'photo', 'its status is Photo-supported', 2);
    // ---- S3: an approximate date
    ok(r2 && r2.date.prec === 'month' && r2.date.iso === '2023-06', 'month-and-year date saved as 2023-06 (month precision)', 3);
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    await pickSpecies(p, 'sj-f', 'ball python'); await p.keyboard.press('Enter');
    await p.click('[data-prec="year"]'); await p.fill('#sj-f-year', '2019');
    await p.fill('#sj-f-where', 'Ghana'); await p.click('#sj-f-another'); await p.waitForTimeout(500);
    R = await recs(p);
    ok(R.some((r) => !r.legacy && r.species === 'python-regius' && r.date.prec === 'year' && r.date.iso === '2019'), 'year-only date saved', 3);
    ok(await p.evaluate(() => !!document.querySelector('.sj-sheet') && document.querySelector('[data-prec="year"]').getAttribute('aria-checked') === 'true'), 'Save & add another opens a fresh form that keeps the date', 3);
    // ---- S4: an unknown snake (the form from "add another")
    await p.check('#sj-f-unk'); await p.click('[data-prec="unknown"]'); await p.check('#sj-f-nowhere');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); const r4 = R.find((r) => !r.legacy && !r.species);
    ok(r4 && r4.date.prec === 'unknown' && r4.loc.method === 'none' && r4.privacy === 'private', 'an Unknown snake with no date and no place is saved (private)', 4);
    ok(r4 && await p.evaluate((id) => window.SL_SJ.statusOf(id), r4.id) === 'needs-id', 'its status is Needs ID', 4);
    ok(r4 && await p.evaluate((id) => /Unknown snake/.test(document.querySelector('.sj-card[data-id="' + id + '"]').textContent), r4.id), 'its card says Unknown snake', 4);
    // ---- S12: filter by status (journal)
    await p.click('[data-jf="needs-id"]');
    ok(await p.evaluate(() => [...document.querySelectorAll('#sj-gallery .sj-card')].length === 1 && /Unknown snake/.test(document.querySelector('#sj-gallery .sj-card').textContent)), 'journal filter Needs ID shows only the unknown snake', 12);
    await p.click('[data-jf="photo"]');
    ok(await p.evaluate(() => document.querySelectorAll('#sj-gallery .sj-card').length === 1), 'journal filter Photo-supported shows only the one with a photo', 12);
    await p.click('[data-jf="all"]');
    // ---- S5: edit
    await p.click('.sj-card[data-id="' + r1.id + '"] .sj-card-open'); await p.waitForSelector('.sj-det');
    await shot(p, 'desk-detail');
    await p.click('[data-d="edit"]'); await p.waitForSelector('#sj-f-notes');
    await p.fill('#sj-f-notes', 'Swimming across a pond'); await p.evaluate(() => { const s = document.getElementById('sj-f-beh'); s.value = 'Swimming'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.click('#sj-f-save'); await p.waitForTimeout(400);
    let e1 = await p.evaluate((id) => window.SL_SJ.get(id), r1.id);
    ok(e1.notes === 'Swimming across a pond' && e1.behaviour === 'Swimming' && e1.audit.some((a) => a.what === 'Edited') && e1.updatedAt >= e1.createdAt, 'Edit saves the notes and behaviour, with an audit entry', 5);
    // ---- S7: correct the identification (history kept)
    // (v6.98: saving an Edit opened from the sighting goes back to that sighting - where you came from)
    ok(await p.evaluate(() => !!document.querySelector('.sj-det')), 'after Edit, the sighting it came from is open again');
    if (!(await p.$('.sj-det'))) { await p.click('.sj-card[data-id="' + r1.id + '"] .sj-card-open'); await p.waitForSelector('.sj-det'); }
    await p.click('[data-d="id"]'); await p.waitForSelector('#sj-c-sp');
    await pickSpecies(p, 'sj-c', 'iberian grass'); await p.keyboard.press('Enter');
    await p.fill('#sj-c-why', 'Grass snakes in Portugal are this species'); await p.click('#sj-c-go'); await p.waitForTimeout(400);
    e1 = await p.evaluate((id) => window.SL_SJ.get(id), r1.id);
    ok(e1.species === 'natrix-astreptophora' && e1.idHistory.length === 2 && e1.idHistory[0].species === 'natrix-natrix' && /Portugal/.test(e1.idHistory[1].why), 'Correct ID: now Iberian Grass Snake, the first identification and the reason kept in the history', 7);
    ok(await p.evaluate(() => /Identification history \(2\)/.test(document.querySelector('.sj-hist summary').textContent)), 'the detail view shows the identification history', 7);
    // ---- S8: privacy
    await p.click('[data-priv="public-approx"]'); await p.waitForTimeout(300);
    e1 = await p.evaluate((id) => window.SL_SJ.get(id), r1.id);
    ok(e1.privacy === 'public-approx' && e1.audit.some((a) => /Privacy/.test(a.what)), 'privacy changed to Public · approximate from the detail view (audited)', 8);
    ok(await p.evaluate(() => document.querySelector('[data-priv="public-exact"]').disabled), 'Public · precise is disabled without a map spot', 8);
    await p.keyboard.press('Escape');
    // ---- S14: an incorrect location claim (Inland Taipan in Portugal)
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    await pickSpecies(p, 'sj-f', 'inland taipan'); await p.keyboard.press('Enter');
    await p.fill('#sj-f-where', 'Lisb'); await p.waitForSelector('#sj-f-plist li'); await p.click('#sj-f-plist li');
    const taipanBefore = await p.evaluate(() => document.querySelector('#grid .card[data-id="oxyuranus-microlepidotus"]').getAttribute('data-countries'));
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); const rT = R.find((r) => r.species === 'oxyuranus-microlepidotus');
    ok(rT && rT.flags.indexOf('outside-range') >= 0 && rT.loc.country === 'Portugal', 'an Inland Taipan "in Portugal" is saved but flagged Outside listed range', 14);
    ok(await p.evaluate(() => document.querySelector('#grid .card[data-id="oxyuranus-microlepidotus"]').getAttribute('data-countries')) === taipanBefore && !/Portugal/.test(taipanBefore), 'the Inland Taipan\'s official countries are unchanged (no Portugal)', 14);
    ok(await p.evaluate((id) => /Outside listed range/.test(document.querySelector('.sj-card[data-id="' + id + '"]').textContent), rT.id), 'its card shows the flag', 14);
    // ---- S6: delete (with undo), and a deleted copied encounter never comes back
    const legacy = R.find((r) => r.legacy && r.species === 'boa-constrictor');
    await p.click('.sj-card[data-id="' + legacy.id + '"] .sj-card-open'); await p.waitForSelector('.sj-det');
    await p.click('[data-d="del"]'); /* v6.98: one step, with Undo */ await p.waitForTimeout(300);
    ok(!(await p.evaluate((id) => window.SL_SJ.get(id), legacy.id)), 'Delete removes the sighting from the journal', 6);
    ok(await p.evaluate(() => document.querySelector('#grid .card[data-id="boa-constrictor"]').classList.contains('done')), 'the snake stays marked Seen in the checklist', 6);
    await p.click('.sl-undo button'); await p.waitForTimeout(300);
    ok(!!(await p.evaluate((id) => window.SL_SJ.get(id), legacy.id)), 'Undo brings it back', 6);
    await p.click('.sj-card[data-id="' + legacy.id + '"] .sj-card-open'); await p.waitForSelector('.sj-det');
    await p.click('[data-d="del"]'); /* v6.98: one step, with Undo */ await p.waitForTimeout(300);
    // ---- favourites: heart on a journal card, heart on a checklist card
    await p.click('.sj-card[data-id="' + r2.id + '"] .sj-heart');
    ok(await p.evaluate((id) => window.SL_SJ.favs().indexOf('rec:' + id) >= 0, r2.id), 'the heart on a sighting card makes it a favourite sighting (sl-sj-favs)');
    // ---- S9: personal map (Map tab) + S11 / S12 filters + S13 an iNaturalist observation
    await p.click('#sj-tab-map'); await p.waitForFunction(() => document.querySelectorAll('#sj-big-map .sj-mk, #sj-big-map .sj-cl').length > 0, null, { timeout: 20000 });
    await p.waitForFunction(() => /recent iNaturalist observations/.test((document.getElementById('sj-inat-status') || {}).textContent || ''), null, { timeout: 15000 });
    await p.waitForTimeout(300);
    const mk = await p.evaluate(() => ({ sl: document.querySelectorAll('#sj-big-map .sj-mk.sl, #sj-big-map .sj-cl.sl, #sj-big-map .sj-cl.mix').length, inat: document.querySelectorAll('#sj-big-map .sj-mk.in, #sj-big-map .sj-cl.in, #sj-big-map .sj-cl.mix').length, rows: document.querySelectorAll('#sj-maplist .sj-pop-row').length }));
    ok(mk.sl > 0, 'your SnakeList sightings are on the sightings map (' + mk.sl + ' markers)', 9);
    ok(mk.inat > 0, 'iNaturalist observations are on it too, with their own marker colour (' + mk.inat + ')', 13);
    await shot(p, 'desk-map');
    await p.click('[data-mf="src"][data-v="sl"]'); await p.waitForTimeout(500);
    let lst = await p.evaluate(() => [...document.querySelectorAll('#sj-maplist .sj-pop-row')].map((r) => r.textContent));
    ok(lst.length > 0 && lst.every((t) => /SnakeList observation/.test(t)) && !(await p.evaluate(() => document.querySelectorAll('#sj-big-map .sj-mk.in').length)), 'Source: SnakeList shows only SnakeList observations', 11);
    await p.click('[data-mf="src"][data-v="inat"]'); await p.waitForTimeout(500);
    lst = await p.evaluate(() => [...document.querySelectorAll('#sj-maplist .sj-pop-row')].map((r) => r.textContent));
    ok(lst.length === FIX.length && lst.every((t) => /iNaturalist observation/.test(t)) && !(await p.evaluate(() => document.querySelectorAll('#sj-big-map .sj-mk.sl').length)), 'Source: iNaturalist shows only iNaturalist observations (' + lst.length + ')', 11);
    await p.click('[data-mf="grade"][data-v="research"]'); await p.waitForTimeout(400);
    lst = await p.evaluate(() => [...document.querySelectorAll('#sj-maplist .sj-pop-row')].map((r) => r.textContent));
    ok(lst.length === FIX.filter((o) => o.quality_grade === 'research').length && lst.every((t) => /Research Grade/.test(t)), 'iNaturalist grade: Research Grade shows only those (' + lst.length + ')', 12);
    await p.click('[data-mf="src"][data-v="all"]'); await p.click('[data-mf="st"][data-v="needs-id"]'); await p.waitForTimeout(400);
    lst = await p.evaluate(() => [...document.querySelectorAll('#sj-maplist .sj-pop-row')].map((r) => r.textContent));
    ok(lst.every((t) => /SnakeList observation/.test(t) && /Needs ID/.test(t)), 'SnakeList status: Needs ID shows only SnakeList Needs-ID sightings (' + lst.length + ' with a map spot)', 12);
    await p.click('[data-mf="st"][data-v="verified"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelectorAll('#sj-maplist .sj-pop-row').length === 0), 'SnakeList status: Verified shows nothing (nobody can verify their own)', 12);
    await p.click('[data-mf="st"][data-v="any"]'); await p.click('[data-mf="src"][data-v="inat"]'); await p.waitForTimeout(400);
    await p.click('#sj-maplist [data-open="inat:7001"]'); await p.waitForSelector('.sj-det');
    const det = await p.evaluate(() => ({ t: document.querySelector('.sj-det').textContent, href: (document.querySelector('.sj-det a[href*="inaturalist.org/observations/"]') || {}).href || '' }));
    ok(/iNaturalist observation/.test(det.t) && /iNaturalist: Needs ID/.test(det.t) && /Not a SnakeList verification/.test(det.t), 'an iNaturalist observation is labelled as such, with ITS grade, and says it is not a SnakeList verification', 13);
    // (photo licence rule, Dec 2026: the fixture's photo is CC BY-NC and the record has no open licence - so no photo, no
    // photographer credit line, only basic facts, and always the link back to the original observation)
    ok(!/\(c\) Ana Silva/.test(det.t) && /Only basic facts/.test(det.t) && det.href === 'https://www.inaturalist.org/observations/7001', 'a CC BY-NC photo is not shown, the record keeps basic facts and links to the original observation', 13);
    await shot(p, 'desk-inat');
    await p.click('.sj-favw'); await p.keyboard.press('Escape');
    // ---- favourites tab
    await p.click('#sj-tab-favs'); await p.waitForTimeout(300);
    ok(await p.evaluate((id) => !!document.querySelector('.sj-favv .sj-card[data-id="' + id + '"]') && /Viperine Water Snake/.test(document.querySelector('.sj-favv').textContent), r2.id), 'Favourites shows the favourite sighting and the favourite iNaturalist observation');
    // ---- S10: eligible public sightings (Community) - honest "coming soon", nothing uploaded
    (await p.click('#sj-tab-explore'), await p.evaluate(() => { const b = document.querySelector('#sj-root [data-ix="xview"][data-v="feed"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); })); await p.waitForSelector('#sj-root [data-ix="src"][data-v="sl"]', { timeout: 20000 }); await p.click('#sj-root [data-ix="src"][data-v="sl"]'); // (p22: the members' part of Community Sightings)
    await p.waitForSelector('.sjc-soon', { timeout: 15000 });
    const comm = await p.evaluate(() => document.querySelector('#sj-root').textContent);
    ok(/Community sharing opens soon/.test(comm) && /nothing is uploaded/.test(comm) && /1\s*of your sightings is marked Public/.test(comm.replace(/\s+/g, ' ')), 'Community says sharing is not live yet, nothing is uploaded, and counts your Public sightings', 10);
    await shot(p, 'desk-community');
    // ---- S18: protected coordinates in the public copy
    const pubs = await p.evaluate((ids) => ids.map((id) => window.SL_SJ.publicView(id)), [r1.id, r2.id, rT.id]);
    ok(pubs[1] === null, 'a private sighting has no public copy at all (European Adder)', 18);
    await p.evaluate((id) => window.SL_SJ.update(id, { privacy: 'public-exact' }), r2.id);
    const adder = await p.evaluate((id) => window.SL_SJ.publicView(id), r2.id);
    const adderRec = await p.evaluate((id) => window.SL_SJ.get(id), r2.id);
    ok(adderRec.privacy === 'public-approx', 'asking for precise public coordinates of a venomous snake is turned into approximate', 18);
    ok(adder && adder.lat === Math.round(adderRec.loc.lat) && adder.lng === Math.round(adderRec.loc.lng) && adder.precisionKm === 100 && adder.date.prec === 'month', 'the venomous snake\'s public copy is blurred to whole degrees (~100 km) and never gives the day (' + (adder && adder.lat) + ',' + (adder && adder.lng) + ')', 18);
    await p.evaluate((id) => window.SL_SJ.update(id, { privacy: 'public-approx', loc: { lat: 38.71234, lng: -9.13987, method: 'map', text: 'Lisbon, Portugal' } }), rT.id);
    const taipan = await p.evaluate((id) => window.SL_SJ.publicView(id), rT.id);
    ok(taipan && taipan.precisionKm === 100, 'the Inland Taipan (venomous) is blurred to ~100 km too', 18);
    const t1 = await p.evaluate((id) => window.SL_SJ.publicView(id), r1.id);
    ok(t1 && !('notes' in t1) && !('owner' in t1) && !('loc' in t1) && t1.by === 'A SnakeList member' && t1.place === 'Portugal', 'public copies have no notes, no owner, no full place - just the country and "A SnakeList member"', 18);
    ok(!p.outside.some((x) => /firestore\.googleapis|firebaseio|identitytoolkit|googleapis\.com\/(?!css)/.test(x.u)), 'nothing was sent to any server (no Firestore / Firebase requests) while adding, editing or making sightings public', 18);
    ok(!p.outside.some((x) => /38\.71|9\.13/.test(x.u + x.body)), 'no request anywhere carried the sightings\' coordinates', 18);
    // ---- S15: unauthorized verification
    const att = await p.evaluate((id) => window.SL_SJ.update(id, { status: 'verified', verified: true, review: { by: 'me' }, owner: 'someone-else' }), r1.id);
    ok(att.refused && ['status', 'verified', 'review', 'owner'].every((k) => att.refused.indexOf(k) >= 0), 'update() refuses status / verified / review / owner from the page (' + (att.refused || []).join(',') + ')', 15);
    ok(await p.evaluate((id) => window.SL_SJ.statusOf(id), r1.id) !== 'verified', 'the sighting is still not Verified', 15);
    await p.evaluate((id) => { const S = JSON.parse(localStorage.getItem('sl-sj-records')); const r = S.recs.find((x) => x.id === id); r.status = 'verified'; r.verified = true; r.review = { by: 'reviewer', at: 1 }; localStorage.setItem('sl-sj-records', JSON.stringify(S)); window.SL_SJ.reload(); }, r1.id);
    const tam = await p.evaluate((id) => ({ st: window.SL_SJ.statusOf(id), r: window.SL_SJ.get(id) }), r1.id);
    ok(tam.st !== 'verified' && !('verified' in tam.r) && !('review' in tam.r) && !('status' in tam.r), 'a hand-edited "verified" in this device\'s storage is dropped when read (status ' + tam.st + ')', 15);
    // ---- the Seen list is the old view
    await p.click('#sj-tab-mine'); await p.click('#sj-tab-seen'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('grid')).display !== 'none' && document.querySelectorAll('#grid .card.done').length >= 4 && !document.getElementById('jv-bar').hidden), 'Seen list shows the old My Sightings cards with Cards / Journal');
    // ---- a reload: everything still there, the deleted copied encounter not copied again, the inner tab remembered
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }); await p.waitForTimeout(600);
    await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
    await toSightings(p);
    ok(await p.evaluate(() => window.SL_SJ.sub()) === 'seen', 'the last inner tab is remembered');
    const R2 = await recs(p);
    ok(R2.length === R.length - 1 && !R2.some((r) => r.legacy && r.species === 'boa-constrictor'), 'after a reload: every sighting is still there and the deleted copy did not come back (' + R2.length + ')', 6);
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('sl-web-state')).notes['boa-constrictor'].where)) === 'Tortuguero, Costa Rica', 'the Seen list still has that encounter (deleting in the journal never removes what Mark seen saved)', 6);
    // ---- the Species Checklist's heart
    await p.click('#tab-guide'); await p.waitForTimeout(800);
    const hid = await p.evaluate(() => { const h = document.querySelector('#fav-layer .fav-heart'); return h && h.dataset.id; });
    ok(!!hid, 'every checklist card on screen has a heart');
    await p.click('#fav-layer .fav-heart[data-id="' + hid + '"]'); await p.waitForTimeout(300);
    ok(await p.evaluate((id) => window.SL_isFav(id), hid), 'the heart makes the snake a favourite (the favourites list, shared with Want to see)');
    await toSightings(p, 'favs');
    ok(await p.evaluate((id) => !!document.querySelector('.sj-favv [data-act="sp"][data-id="' + id + '"]'), hid), 'it appears in Sightings > Favourites > Favourite snakes');
    await shot(p, 'desk-favs');
    // ---- stats for the achievements
    const S = await p.evaluate(() => window.SL_SIGHT_STATS());
    ok(S.total === R2.length && S.species >= 4 && S.needsId === 1 && S.photoSupported === 1 && S.verified === 0, 'window.SL_SIGHT_STATS() gives the journal\'s numbers (' + JSON.stringify({ t: S.total, s: S.species, n: S.needsId, p: S.photoSupported }) + ')');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ').slice(0, 300) + ')');
    await ctx.close();
  }
  // ================================================================== phone (S16) + iNaturalist down (S17)
  for (const dark of [false, true]) {
    const vp = { width: 390, height: 844 }, { ctx, p } = await open(b, vp, { inatDown: true, dark });
    const tag = '390' + (dark ? ' dark' : '');
    await toSightings(p);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(ov <= 391, tag + ': no sideways scrolling in the journal (' + ov + 'px)', 16);
    await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    await shot(p, 'phone-journal' + (dark ? '-dark' : ''));
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet'); await p.waitForTimeout(400);
    const sh = await p.evaluate(() => { const s = document.querySelector('.sj-sheet').getBoundingClientRect(), b = document.getElementById('sj-f-save').getBoundingClientRect(), x = document.querySelector('.sj-sheet .sj-x').getBoundingClientRect(); return { s: [s.left, s.top, s.right, s.bottom], save: b.bottom <= innerHeight && b.top >= 0 && b.width > 60, x: x.top >= 0 }; });
    ok(sh.s[0] >= 0 && sh.s[2] <= 390.5 && sh.s[3] <= 844.5 && sh.save && sh.x, tag + ': the Add sighting sheet fits the phone with Save and X on screen (' + sh.s.map(Math.round) + ')', 16);
    await shot(p, 'phone-form' + (dark ? '-dark' : ''));
    await pickSpecies(p, 'sj-f', 'grass snake'); await p.keyboard.press('Enter');
    await p.fill('#sj-f-where', 'Porto'); await p.click('#sj-f-save'); await p.waitForTimeout(500);
    ok((await recs(p)).some((r) => !r.legacy && r.species === 'natrix-natrix'), tag + ': saving on a phone works', 16);
    // S17: no network for iNaturalist
    await p.click('#sj-tab-map'); await p.waitForTimeout(400);
    await p.waitForFunction(() => /couldn't load/.test((document.getElementById('sj-inat-status') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const st = await p.evaluate(() => ({ t: document.getElementById('sj-inat-status').textContent, retry: !!document.querySelector('[data-act="inat-retry"]'), rows: document.querySelectorAll('#sj-maplist .sj-pop-row').length }));
    ok(/couldn't load/.test(st.t) && st.retry && st.rows > 0, tag + ': iNaturalist down: says so, offers Try again, your own sightings still listed (' + st.rows + ')', 17);
    const ov2 = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(ov2 <= 391, tag + ': no sideways scrolling on the map tab (' + ov2 + 'px)', 16);
    await shot(p, 'phone-map' + (dark ? '-dark' : ''));
    // a sighting of a snake with no photo shows a clean placeholder (missing images)
    const noPhoto = await p.evaluate(() => { const S = window.SL_SJ; const r = S.all().find((x) => !x.species); return !r; });
    void noPhoto;
    await p.click('#sj-tab-journal'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('.sj-card .sj-ph')].every((e) => e.classList.contains('none') ? !!e.querySelector('.sj-ph-q') : true)), tag + ': cards without any photo show a placeholder, not a broken image', 17);
    for (const s of ['favs', 'community', 'seen']) { if (s === 'community') (await p.click('#sj-tab-explore'), await p.evaluate(() => { const b = document.querySelector('#sj-root [data-ix="xview"][data-v="feed"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); })); else { await p.click('#sj-tab-mine'); await p.click('#sj-tab-' + s); } await p.waitForTimeout(300); const o = await p.evaluate(() => document.documentElement.scrollWidth); ok(o <= 391, tag + ': ' + s + ' fits the phone (' + o + 'px)', 16); }
    (await p.click('#sj-tab-explore'), await p.evaluate(() => { const b = document.querySelector('#sj-root [data-ix="xview"][data-v="feed"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); })); await p.waitForSelector('#sj-root [data-ix="src"][data-v="sl"]', { timeout: 20000 }); await p.click('#sj-root [data-ix="src"][data-v="sl"]'); // (p22: the members' part of Community Sightings)
    await shot(p, 'phone-community' + (dark ? '-dark' : ''));
    ok(p.errs.length === 0, tag + ': no page errors (' + p.errs.join(' | ').slice(0, 300) + ')');
    await ctx.close();
  }
  // ---- S17: the journal file can't be downloaded -> an honest message, and the Seen list still works
  {
    const { ctx, p } = await open(b, { width: 1280, height: 800 }, { blockSj: true });
    await p.evaluate(() => document.getElementById('tab-sightings').click()); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => ({ msg: (document.getElementById('sj-root') || {}).textContent || '', grid: getComputedStyle(document.getElementById('grid')).display }));
    ok(/couldn't load/.test(t.msg) && t.grid !== 'none', 'no connection for the journal file: it says so and the Seen list cards are shown instead', 17);
    await ctx.close();
  }
  await b.close();
  console.log('\nPer scenario (section 14):'); Object.keys(results).sort((a, b) => a - b).forEach((k) => console.log('  S' + k + ': ' + results[k].pass + ' pass, ' + results[k].fail + ' fail'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
