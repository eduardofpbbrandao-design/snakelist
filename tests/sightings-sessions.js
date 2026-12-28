// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/sightings-sessions.js [screenshot-dir]
// v7.02 (Eduardo, 12 Dec): MULTIPLE SNAKES, SPECIES AND INDIVIDUAL COUNTS in My Sightings.
//  * migration: older one-species sightings (sl-sj-records v1) stay as they are and show as one-observation outings; a
//    count that was never given stays "not known" (nothing invented); nothing is written, deleted or doubled by reading them
//  * Add sighting: When, Where, then the snakes (species + How many, default 1); "+ Add another species"; a live total;
//    0 / negative / decimals / empty / over 999 refused; About = an estimate; Unknown snake; a row's own place
//  * individual snakes (alive/dead, age, sex, size...), "maybe the same snake as an earlier one" (counted honestly)
//  * editing counts, removing one species from an outing (Undo), deleting an outing (Undo)
//  * the numbers (outings / snakes / species kept apart) checked against an independent count of the saved data
//  * public view of an outing: no coordinates, times or notes; venomous / rare / threatened -> month only
//  * an older SnakeList (the v7.01 sightings/sj.js) still opens the new data without errors; the account sync joins the
//    new key and never loses it when the other side (an older SnakeList) leaves it out - with a fake Google Drive
// iNaturalist and every outside request are answered locally (no network).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 78 }); };
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
// the OLD format: what users already have (v6.79 - v7.01)
const T0 = Date.UTC(2026, 0, 5);
const OLD = { v: 1, tomb: {}, del: {}, recs: [
  { id: 'SLO-OLD1-AAAA', v: 1, source: 'snakelist', owner: 'device:dtest', species: 'vipera-berus', name: 'European Adder', sci: 'Vipera berus', date: { prec: 'day', iso: '2025-06-02' }, time: '', loc: { text: 'New Forest, United Kingdom', approx: true, method: 'text', country: 'United Kingdom' }, privacy: 'private', count: 1, cond: 'alive', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: 'Basking on a heath path.', photos: 0, idHistory: [], audit: [], legacy: null, edited: false, createdAt: T0, updatedAt: T0 },
  { id: 'SLO-OLD2-BBBB', v: 1, source: 'snakelist', owner: 'device:dtest', species: 'farancia-erytrogramma', name: 'Rainbow Snake', sci: 'Farancia erytrogramma', date: { prec: 'day', iso: '2026-07-14' }, time: '09:30', loc: { text: 'Everglades, Florida, United States', approx: false, method: 'map', country: 'United States', lat: 25.39, lng: -80.6 }, privacy: 'private', count: 4, cond: '', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: '', photos: 1, idHistory: [], audit: [], legacy: null, edited: false, createdAt: T0 + 1000, updatedAt: T0 + 1000 },
  { id: 'SLO-OLD3-CCCC', v: 1, source: 'snakelist', owner: 'device:dtest', species: 'vipera-berus', name: 'European Adder', sci: 'Vipera berus', date: { prec: 'month', iso: '2026-03' }, time: '', loc: { text: 'Dartmoor, United Kingdom', approx: true, method: 'text', country: 'United Kingdom' }, privacy: 'private', count: null, cond: '', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: '', photos: 0, idHistory: [], audit: [], legacy: null, edited: false, createdAt: T0 + 2000, updatedAt: T0 + 2000 }
] };
const STATE = { done: ['natrix-natrix', 'vipera-berus'], wish: [], follow: [], notes: { 'natrix-natrix': { iso: '2024-05-01', when: '1 May 2024', where: 'Lisbon, Portugal' } } };

async function open(b, vp, phone) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (/api\.inaturalist\.org\/v1\/observations/.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"total_results":0,"results":[]}' });
    return r.abort();
  });
  await p.addInitScript(([st, old, px]) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-test-seeded')) {
      localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-sj-records', old); localStorage.setItem('sl-sj-photo:SLO-OLD2-BBBB', JSON.stringify([px]));
      localStorage.setItem('sl-test-seeded', '1');
    }
  }, [JSON.stringify(STATE), JSON.stringify(OLD), PX]);
  await load(p);
  return { ctx, p };
}
async function load(p) {
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  await p.waitForTimeout(400);
}
async function toSightings(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').scrollIntoView({ block: 'center' }));
  await p.click('#tab-sightings');
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready && document.querySelector('#sj-root .sj-wrap'), null, { timeout: 60000 });
  // (p27: since p25b Sightings opens on Explore; this test is about My Sightings, so open it)
  await p.click('#sj-tab-mine'); await p.waitForFunction(() => document.querySelector('#sj-root .sj-journal'), null, { timeout: 30000 });
  await p.waitForTimeout(300);
}
async function pick(p, sel, q) { await p.fill(sel, q); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(120); }
const S = (p) => p.evaluate(() => window.SL_SIGHT_STATS());
const recs = (p) => p.evaluate(() => window.SL_SJ.all());
const closeAll = async (p) => { for (let i = 0; i < 4; i++) { if (!(await p.$('.sj-sheet-wrap'))) break; await p.keyboard.press('Escape'); await p.waitForTimeout(200); } await p.evaluate(() => localStorage.removeItem('sl-sj-draft')); };
// (p27: .sjl-row = the Latest snake sightings strip, which scrolls sideways inside its own box by design - p24 C4)
const overflow = (p) => p.evaluate(() => { const w = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('.sj-sheet *, #sj-root *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('.sj-ses-gal, .sj-seg, .sj-det-gal, .sj-sheet-wrap .sj-pins, #globe-stage, .sjl-row'); }).slice(0, 4).map((e) => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right)); return { doc: document.documentElement.scrollWidth > w + 1, bad }; });
// an independent count of the saved data (not the app's own code): outings, snakes, species...
function expected(R, X) {
  const ses = {}; R.forEach((r) => { const o = X.ox[r.id], k = o && o.s && X.ses[o.s] ? o.s : 'R:' + r.id; (ses[k] = ses[k] || []).push(r); });
  let snakes = 0, unknown = 0, est = 0, max = 0, multi = 0; const sp = {}, spSes = {};
  Object.keys(ses).forEach((k) => {
    let t = 0; const here = {};
    ses[k].forEach((r) => { const o = X.ox[r.id]; if (r.count) t += r.count; else { unknown++; if (o && o.ind) t += o.ind.length; } if (o && o.est) est++; if (r.species) { sp[r.species] = 1; here[r.species] = 1; } });
    Object.keys(here).forEach((s) => { spSes[s] = (spSes[s] || 0) + 1; });
    if (Object.keys(here).length >= 2) multi++;
    snakes += t; if (t > max) max = t;
  });
  const most = Object.keys(spSes).sort((a, b) => spSes[b] - spSes[a])[0];
  return { sessions: Object.keys(ses).length, observations: R.length, snakes, unknownCounts: unknown, estimates: est, species: Object.keys(sp).length, max, multi, most, mostN: spSes[most] };
}

(async () => {
  const b = await chromium.launch();
  // =================================================================================================== desktop: everything
  {
    console.log('== desktop 1366');
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, false);
    await toSightings(p);
    // ---- migration of the old records
    let R = await recs(p);
    ok(R.length === 4 && R.filter((r) => /^SLO-OLD/.test(r.id)).length === 3 && R.some((r) => r.legacy && r.species === 'natrix-natrix'), 'the 3 old sightings and the Mark-seen copy are all there, once each (' + R.length + ')');
    const o2 = R.find((r) => r.id === 'SLO-OLD2-BBBB'), o3 = R.find((r) => r.id === 'SLO-OLD3-CCCC'), lg = R.find((r) => r.legacy);
    ok(o2.count === 4 && o2.photos === 1 && o2.loc.lat === 25.39 && o2.time === '09:30' && o3.count === null && lg.count === null, 'old counts kept (4), a count never given stays not known (null) - also for the Mark-seen copy; place, time, photo kept');
    ok(await p.evaluate(() => localStorage.getItem('sl-sj-sessions')) === null, 'reading the old journal writes no outings (nothing invented, nothing to sync)');
    let st = await S(p);
    ok(st.sessions === 4 && st.observations === 4 && st.snakes === 5 && st.unknownCounts === 2 && st.species === 3, 'old data as one-observation outings: 4 outings, 5 snakes counted + 2 without a count, 3 species (' + [st.sessions, st.snakes, st.unknownCounts, st.species] + ')');
    ok(await p.evaluate(() => document.querySelectorAll('#sj-gallery .sj-card').length) === 4 && await p.evaluate(() => !document.querySelector('#sj-gallery .sj-ses')), 'the journal shows them as 4 ordinary sighting cards');
    ok(await p.evaluate(() => /4 snakes/.test(document.querySelector('.sj-card[data-id="SLO-OLD2-BBBB"]').textContent) && !/snake/.test(document.querySelector('.sj-card[data-id="SLO-OLD3-CCCC"] .sj-chips').textContent)), 'the card with a count says "4 snakes"; the one without says no number');
    ok(await p.evaluate(() => /\+/.test(document.querySelectorAll('.sj-stat')[1].textContent) && /Outing/i.test(document.querySelectorAll('.sj-stat')[0].textContent)), 'the tiles: Outings, then Snakes with "+" (some older sightings have no count)');
    await shot(p, 'desktop-migrated-journal');
    await p.click('.sj-card[data-id="SLO-OLD3-CCCC"] .sj-card-open'); await p.waitForSelector('.sj-det');
    ok(await p.evaluate(() => /How many\s*Not recorded/.test(document.querySelector('.sj-dl').textContent)), 'its detail says How many: Not recorded');
    await p.click('[data-d="edit"]'); await p.waitForSelector('#sj-f-qty');
    ok(await p.evaluate(() => document.getElementById('sj-f-qty').value === '' && document.getElementById('sj-f-qty').placeholder === '?' && !!document.querySelector('.sj-qold')), 'Edit: How many is empty with "?" and says the older sighting never said how many');
    await p.click('#sj-f-save'); await p.waitForTimeout(400);
    ok((await p.evaluate(() => window.SL_SJ.get('SLO-OLD3-CCCC'))).count === null, 'saving it without a number keeps "not known" (no 1 invented)');
    await closeAll(p);

    // ---- Add: one species x 1 (the 4 steps: when, where, species, how many)
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
    const order = await p.evaluate(() => ['#sj-f-day', '#sj-f-where', '#sj-f-sp', '#sj-f-qty'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    ok(order[0] < order[1] && order[1] < order[2] && order[2] < order[3], 'Add sighting asks When, then Where, then the snake, then How many (' + order.map(Math.round) + ')');
    ok(await p.evaluate(() => document.getElementById('sj-f-qty').value === '1' && !document.getElementById('sj-f-more').open && !document.querySelector('.sj-rowmore[open]')), 'How many starts at 1; everything else is folded away');
    await p.fill('#sj-f-where', 'Lisb'); await p.waitForSelector('#sj-f-plist li'); await p.click('#sj-f-plist li');
    await pick(p, '#sj-f-sp', 'grass snake');
    ok(/1 snake · 1 species/.test(await p.textContent('#sj-f-total')), 'the live total: 1 snake · 1 species');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p);
    const a1 = R.find((r) => r.species === 'natrix-natrix' && !r.legacy);
    ok(a1 && a1.count === 1 && a1.loc.country === 'Portugal' && !(await p.evaluate((id) => window.SL_SJ.extras(id), a1.id)), 'one species x 1: saved with count 1, no outing object needed');
    ok(await p.evaluate((id) => !!document.querySelector('#sj-gallery .sj-card[data-id="' + id + '"]'), a1.id), 'it is in the journal');

    // ---- one species x several (the + button)
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
    await p.fill('#sj-f-where', 'Dartmoor, United Kingdom');
    await pick(p, '#sj-f-sp', 'european adder');
    for (let i = 0; i < 4; i++) await p.click('[data-row="0"] [data-step="1"]');
    await p.click('[data-row="0"] [data-step="-1"]'); await p.click('[data-row="0"] [data-step="1"]');
    ok(/5 snakes · 1 species/.test(await p.textContent('#sj-f-total')), 'the + and - buttons: 5 snakes · 1 species');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); const a5 = R.find((r) => r.species === 'vipera-berus' && r.count === 5);
    ok(!!a5, 'one species x 5 saved with count 5');

    // ---- invalid numbers are refused
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
    await p.fill('#sj-f-where', 'Somewhere'); await pick(p, '#sj-f-sp', 'grass snake');
    const n0 = (await recs(p)).length, bad = {};
    for (const v of ['0', '-3', '2.5', '', '1000']) {
      await p.fill('#sj-f-qty', v); await p.click('#sj-f-save'); await p.waitForTimeout(250);
      bad[v] = await p.evaluate(() => { const e = document.getElementById('sj-f-qerr'); return !e.hidden && e.textContent; });
    }
    ok(Object.values(bad).every(Boolean) && (await recs(p)).length === n0, 'How many refuses 0, -3, 2.5, empty and 1000 with a message next to it, and saves nothing (' + JSON.stringify(bad) + ')');
    await shot(p, 'desktop-add-invalid-count');
    await p.click('[data-row="0"] [data-step="-1"]'); // (from "1000": the stepper brings it back into range)
    ok(await p.evaluate(() => document.getElementById('sj-f-qty').value === '999' && document.getElementById('sj-f-qerr').hidden), 'the - button brings a number back into range (999) and clears the message');
    await closeAll(p);

    // ---- several species, an unknown snake, an estimate, its own place
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
    await p.fill('#sj-f-day', '2026-07-14');
    await p.fill('#sj-f-where', 'Everglades, Florida, United States');
    await pick(p, '#sj-f-sp', 'rainbow snake'); await p.fill('#sj-f-qty', '2');
    await p.click('#sj-f-addrow'); await p.waitForSelector('#sj-fr1-sp');
    await pick(p, '#sj-fr1-sp', 'cottonmouth'); await p.fill('#sj-fr1-qty', '40'); await p.check('#sj-fr1-est');
    await p.click('#sj-fr1-rmore summary'); await p.fill('#sj-fr1-oplace', 'the second pond');
    await p.click('#sj-f-addrow'); await p.waitForSelector('#sj-fr2-unk'); await p.check('#sj-fr2-unk');
    const tot = await p.textContent('#sj-f-total');
    ok(/≈ 43 snakes · 2 species · 1 unknown/.test(tot), 'live total with an estimate and an unknown snake: ' + tot);
    ok(await p.evaluate(() => !document.getElementById('sj-f-onotes-f').hidden), 'with 2+ species, More details offers notes about the outing');
    await shot(p, 'desktop-add-three-species');
    await p.click('#sj-f-save'); await p.waitForSelector('.sj-ses-d');
    const sum = await p.textContent('.sj-ses-sum');
    ok(/2 species · 1 unknown · ≈ 43 snakes/.test(sum) && /Everglades/.test(await p.textContent('.sj-ses-d .sj-det-n')), 'after saving, the outing summary: "Everglades — date", ' + sum.trim());
    ok(await p.evaluate(() => document.querySelectorAll('.sj-obslist li').length === 3 && /About 40 snakes/.test(document.querySelector('.sj-obslist').textContent)), 'it lists the 3 species with their counts (About 40 = an estimate)');
    await shot(p, 'desktop-session-summary');
    R = await recs(p);
    const rb = R.find((r) => r.species === 'farancia-erytrogramma' && r.count === 2), cm = R.find((r) => r.species === 'agkistrodon-piscivorus'), uk = R.find((r) => !r.species && !r.legacy);
    const xs = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sj-sessions')));
    const sid = xs && xs.ox[rb.id] && xs.ox[rb.id].s;
    ok(sid && xs.ox[cm.id].s === sid && xs.ox[uk.id].s === sid && xs.ses[sid] && /Everglades/.test(xs.ses[sid].loc.text), 'the 3 observations are one outing (sl-sj-sessions), each a normal record');
    ok(cm.count === 40 && xs.ox[cm.id].est === true && xs.ox[cm.id].ol === true && cm.loc.text === 'the second pond' && rb.loc.text.indexOf('Everglades') === 0 && rb.date.iso === '2026-07-14', 'estimate flag, its own place for the Cottonmouth, the outing\'s place and date on the others');
    ok(uk.count === 1 && await p.evaluate((id) => window.SL_SJ.statusOf(id), uk.id) === 'needs-id', 'the unknown snake is counted and says Needs ID');
    await closeAll(p);
    ok(await p.evaluate((sid) => !!document.querySelector('.sj-card.sj-ses[data-sid="' + sid + '"]') && /2 species · 1 unknown · ≈ 43 snakes/.test(document.querySelector('.sj-card.sj-ses[data-sid="' + sid + '"]').textContent), sid), 'the journal shows it as ONE outing card with its numbers');

    // ---- individual snakes
    await p.click('.sj-card.sj-ses[data-sid="' + sid + '"] .sj-card-open'); await p.waitForSelector('.sj-ses-d');
    await p.click('.sj-obsrow[data-rec="' + rb.id + '"]'); await p.waitForSelector('.sj-inds');
    await p.click('[data-d="ind-add"]'); await p.waitForSelector('[data-k="cond"]');
    await p.click('[data-k="cond"][data-v="alive"]'); await p.click('[data-k="age"][data-v="juvenile"]'); await p.click('[data-k="sex"][data-v="female"]');
    await p.selectOption('#sj-i-size', '30-60 cm'); await p.fill('#sj-i-notes', 'Under a log');
    await shot(p, 'desktop-individual');
    await p.click('[data-d="isave"]'); await p.waitForSelector('.sj-inds');
    await p.click('[data-d="ind-add"]'); await p.waitForSelector('[data-k="cond"]'); await p.click('[data-k="cond"][data-v="dead"]'); await p.click('[data-d="isave"]'); await p.waitForSelector('.sj-inds');
    let ind = await p.evaluate((id) => window.SL_SJ.individuals(id), rb.id);
    ok(ind.length === 2 && ind[0].cond === 'alive' && ind[0].age === 'juvenile' && ind[0].sex === 'female' && ind[0].size === '30-60 cm' && ind[0].notes === 'Under a log' && ind[1].cond === 'dead', 'two individual snakes described (alive juvenile female 30-60 cm "Under a log"; dead)');
    ok(await p.evaluate(() => !document.querySelector('[data-d="ind-add"]') && /All 2 snakes are described/.test(document.querySelector('.sj-inds').textContent)), 'no more than the count: "All 2 snakes are described"');
    await closeAll(p);
    // maybe the same snake as an earlier one (the adder x5 -> the 2025 adder)
    await p.evaluate((id) => window.SL_SJ.open(id), a5.id); await p.waitForSelector('.sj-inds');
    await p.click('[data-d="ind-add"]'); await p.waitForSelector('#sj-i-same');
    const opts = await p.evaluate(() => [...document.querySelectorAll('#sj-i-same option')].map((o) => o.value));
    ok(opts.includes('SLO-OLD1-AAAA') && !opts.includes('SLO-OLD2-BBBB'), 'it offers earlier adder sightings only (' + opts.length + ' choices)');
    await p.selectOption('#sj-i-same', 'SLO-OLD1-AAAA'); await p.click('[data-d="isave"]'); await p.waitForSelector('.sj-inds');
    ok(/Maybe the same snake as European Adder on .*not confirmed/.test(await p.textContent('.sj-inds')), 'the snake says "Maybe the same snake as European Adder on … - not confirmed"');
    st = await S(p);
    ok(st.links === 1 && st.distinctMin === st.snakes - 1, 'the numbers keep counts and different snakes apart: ' + st.snakes + ' snakes counted, at least ' + st.distinctMin + ' different');
    await closeAll(p);

    // ---- editing counts (individual details never exceed the count)
    await p.click('.sj-card.sj-ses[data-sid="' + sid + '"] [data-act="ses-edit"]'); await p.waitForSelector('#sj-fr1-qty');
    ok(await p.evaluate(() => document.querySelectorAll('.sj-obs').length === 3 && document.getElementById('sj-f-qty').value === '2' && document.getElementById('sj-fr1-qty').value === '40' && document.getElementById('sj-fr1-est').checked), 'Edit opens the whole outing: 3 rows with their counts and the estimate');
    await p.fill('#sj-f-qty', '1'); await p.fill('#sj-fr1-qty', '35');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    ok((await p.evaluate((id) => window.SL_SJ.get(id), rb.id)).count === 1 && (await p.evaluate((id) => window.SL_SJ.get(id), cm.id)).count === 35, 'edited counts saved (2 -> 1, 40 -> 35)');
    ind = await p.evaluate((id) => window.SL_SJ.individuals(id), rb.id);
    ok(ind.length === 1 && ind[0].cond === 'alive', 'the count went down to 1, so only the first described snake stays');
    await closeAll(p);

    // ---- removing one species from the outing (and Undo)
    const nBefore = (await recs(p)).length;
    await p.click('.sj-card.sj-ses[data-sid="' + sid + '"] [data-act="ses-edit"]'); await p.waitForSelector('[data-rmrow="2"]');
    await p.click('[data-rmrow="2"]');
    ok(/≈ 36 snakes · 2 species/.test(await p.textContent('#sj-f-total')) && !/unknown/.test(await p.textContent('#sj-f-total')), 'removing the row updates the total at once');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    ok((await recs(p)).length === nBefore - 1 && !(await p.evaluate((id) => window.SL_SJ.get(id), uk.id)), 'Save removes that species entry');
    await p.click('.sl-undo button'); await p.waitForTimeout(400);
    ok((await recs(p)).length === nBefore && (await p.evaluate((id) => (window.SL_SJ.sessionOf(id) || {}).id, uk.id)) === sid, 'Undo brings it back, in the same outing');
    await closeAll(p);

    // ---- deleting a whole outing (and Undo)
    await p.click('.sj-card.sj-ses[data-sid="' + sid + '"] [data-act="ses-del"]'); await p.waitForTimeout(400);
    ok((await recs(p)).length === nBefore - 3 && !(await p.$('.sj-card.sj-ses[data-sid="' + sid + '"]')), 'Delete removes the outing with its 3 species at once (no dialog)');
    await p.click('.sl-undo button'); await p.waitForTimeout(400);
    ok((await recs(p)).length === nBefore && !!(await p.$('.sj-card.sj-ses[data-sid="' + sid + '"]')) && (await p.evaluate((id) => window.SL_SJ.individuals(id), rb.id)).length === 1, 'Undo brings the whole outing back (with its described snake)');

    // ---- Species view: repeated encounters counted per outing
    await p.click('[data-jm="species"]'); await p.waitForSelector('.sj-spgrid');
    const adder = await p.evaluate(() => { const c = document.querySelector('.sj-spcard[data-id="vipera-berus"]'); return c && c.textContent; });
    ok(/3 outings/.test(adder || '') && /6 snakes\+/.test(adder || ''), 'Species view: European Adder in 3 outings, 6 snakes + one without a count (' + adder + ')');
    ok(await p.evaluate(() => !!document.querySelector('.sj-spcard.sj-spunk')), 'unknown snakes have their own card (to identify)');
    await shot(p, 'desktop-species-view');
    await p.click('.sj-spcard[data-id="vipera-berus"]'); await p.waitForSelector('.sj-sheet .sj-poplist');
    ok(await p.evaluate(() => document.querySelectorAll('.sj-sheet .sj-poplist .sj-pop-row').length === 3), 'tapping it lists its 3 outings');
    await closeAll(p);
    await p.click('[data-jm="sessions"]'); await p.waitForSelector('#sj-gallery');

    // ---- the numbers, checked against an independent count of what is saved
    R = await recs(p); const X = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sj-sessions')));
    const E = expected(R, X); st = await S(p);
    ok(st.sessions === E.sessions && st.observations === E.observations && st.snakes === E.snakes && st.unknownCounts === E.unknownCounts && st.estimates === E.estimates && st.species === E.species,
      'numbers = independent count: outings ' + st.sessions + '/' + E.sessions + ', observations ' + st.observations + ', snakes ' + st.snakes + '/' + E.snakes + ', no count ' + st.unknownCounts + ', estimates ' + st.estimates + ', species ' + st.species + '/' + E.species);
    ok(st.maxInSession.n === E.max && st.multiSessions === E.multi && st.mostFrequent.species === E.most && st.mostFrequent.sessions === E.mostN, 'most in one outing ' + st.maxInSession.n + ', multi-species outings ' + st.multiSessions + ', most frequent ' + st.mostFrequent.name + ' (' + st.mostFrequent.sessions + ')');
    // hand-checked values for this exact data
    ok(st.sessions === 7 && st.snakes === 48 && st.species === 4 && st.observations === 9 && st.unknownCounts === 2, 'hand-checked: 7 outings, 48 snakes (1+4 old, 1, 5, 1+35+1), 4 species, 9 observations, 2 without a count (' + [st.sessions, st.snakes, st.species, st.observations, st.unknownCounts] + ')');
    const y26 = st.byYear.find((y) => y.year === '2026');
    ok(y26 && y26.sessions === 5 && st.byMonth[6] === 2 && st.milestones[0].n === 1 && st.milestones[0].species === 'natrix-natrix' && st.milestones[0].iso === '2024-05-01' && st.milestones.length === 1, 'by year (2026: ' + (y26 && y26.sessions) + ' outings), by month (July: ' + st.byMonth[6] + '), first species Grass Snake on 1 May 2024 (from the Seen list note); no 5th-species milestone with 4 species');
    await p.click('#sj-numbers summary'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /Outings\s*7/.test(document.getElementById('sj-numbers').textContent) && /Snakes counted\s*48/.test(document.getElementById('sj-numbers').textContent) && /Different species\s*4/.test(document.getElementById('sj-numbers').textContent)), 'Your numbers shows outings, snakes counted and species as separate lines');
    await shot(p, 'desktop-numbers');
    const ach = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ach-dates') || '{}'));
    ok('sjSes1' in ach && 'sjMix' in ach && !('sjSp5' in ach) && 'sjSn10' in ach, 'achievements from the saved data: First Outing, Mixed Bag, Ten Snakes Counted - and not Five in the Journal (only 4 species)');

    // ---- reload: everything is still there
    const before = JSON.stringify({ s: await S(p), r: (await recs(p)).map((r) => r.id).sort() });
    await load(p); await toSightings(p);
    ok(JSON.stringify({ s: await S(p), r: (await recs(p)).map((r) => r.id).sort() }) === before, 'after a reload: the same records and the same numbers');

    // ---- privacy: the public copy of an outing
    ok(await p.evaluate((sid) => window.SL_SJ.publicSession(sid) === null, sid), 'a private outing has no public copy');
    await p.click('.sj-card.sj-ses[data-sid="' + sid + '"] .sj-card-open'); await p.waitForSelector('[data-spriv="public-approx"]');
    await p.click('[data-spriv="public-approx"]'); await p.waitForTimeout(300);
    const pub = await p.evaluate((sid) => window.SL_SJ.publicSession(sid), sid), pj = JSON.stringify(pub);
    ok(pub && pub.total === 37 && pub.speciesCount === 2 && pub.place.country === 'United States' && !/lat|lng|"time"|second pond|notes|25\.39/.test(pj), 'the public copy: species, counts (37 = 1 + about 35 + 1 unknown), total, country - no coordinates, times, own places or notes');
    ok(pub.date.prec === 'month' && pub.date.iso === '2026-07', 'a venomous snake in it (Cottonmouth): the public date is the month only');
    ok(pub.species.find((x) => x.species === 'agkistrodon-piscivorus').verification.count === 'estimated' && pub.species.every((x) => x.verification.officialMaps === false && x.verification.status !== 'expert-reviewed'), 'verification labels: the estimate says "estimated"; nothing is expert-reviewed; nothing feeds the official maps');
    const v2 = await p.evaluate(() => window.SL_SJ.verification('SLO-OLD2-BBBB'));
    ok(v2.status === 'photo-supported' && v2.photoCovers === 'some', 'one photo of 4 snakes: photo-supported, but the photo covers only some of them');
    await closeAll(p);
    ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ') + ')');

    // ---- an older SnakeList (v7.01 sightings/sj.js) opening this data: no crash, every observation shown with its count
    const oldJs = cp.execSync('git show d457c96a9:sightings/sj.js', { cwd: path.join(__dirname, '..'), maxBuffer: 8e6 }).toString();
    const xBefore = await p.evaluate(() => localStorage.getItem('sl-sj-sessions'));
    const res = await p.evaluate((code) => {
      try {
        window.SL_SJ = null; (0, eval)(code);
        window.SL_SJ.show('journal');
        const cards = document.querySelectorAll('#sj-gallery .sj-card').length;
        return { ok: true, n: window.SL_SJ.all().length, cards, cnt: window.SL_SJ.all().filter((r) => r.count).map((r) => r.count).sort((a, b) => a - b).join(',') };
      } catch (e) { return { ok: false, e: String(e) }; }
    }, oldJs);
    await p.waitForTimeout(500);
    ok(res.ok && res.n === 9 && res.cards === 9 && res.cnt === '1,1,1,1,4,5,35', 'the v7.01 code shows all 9 observations as sightings with their counts, no crash (' + JSON.stringify(res) + ')');
    ok(await p.evaluate(() => localStorage.getItem('sl-sj-sessions')) === xBefore && p.errs.length === 0, 'and it leaves the outings key alone (no errors)');
    await ctx.close();
  }

  // =================================================================================================== the account sync (fake Google Drive)
  {
    console.log('== account sync');
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    const uploads = []; let remote = null;
    const X = { v: 1, ses: { 'SLS-SYNC-0001': { id: 'SLS-SYNC-0001', date: { prec: 'day', iso: '2026-07-14' }, start: '', end: '', loc: { text: 'Everglades, Florida, United States', approx: true, method: 'text', country: 'United States' }, notes: '', weather: '', trip: '', createdAt: T0, updatedAt: T0 } },
      trips: {}, ox: { 'SLO-OLD2-BBBB': { s: 'SLS-SYNC-0001', est: true, ol: false, ot: false, ind: [], at: T0 } }, del: {} };
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
      const u = new URL(r.request().url()), json = { 'Content-Type': 'application/json' };
      if (u.hostname === 'www.googleapis.com') {
        if (u.pathname === '/oauth2/v3/userinfo') return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ name: 'Test Person', email: 'tester@example.invalid' }) });
        if (r.request().method() === 'GET' && u.pathname === '/drive/v3/files') return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ files: remote ? [{ id: 'list1', name: 'snakelist.json', modifiedTime: new Date().toISOString() }] : [] }) });
        if (r.request().method() === 'GET' && /\/drive\/v3\/files\/list1/.test(u.pathname)) return r.fulfill({ status: 200, headers: json, body: JSON.stringify(remote) });
        if (/^\/upload\/drive\/v3\/files/.test(u.pathname)) { uploads.push(r.request().postData() || ''); return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ id: 'list1', modifiedTime: new Date().toISOString() }) }); }
        return r.fulfill({ status: 200, headers: json, body: '{}' });
      }
      return r.abort();
    });
    await p.addInitScript(([old, x]) => {
      ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
      localStorage.setItem('sl-consent', 'essential');
      if (!localStorage.getItem('sl-test-seeded')) {
        localStorage.setItem('sl-google', JSON.stringify({ name: 'Test Person', email: 'tester@example.invalid', picture: '' }));
        localStorage.setItem('sl-gtoken', JSON.stringify({ t: 'tokT', exp: Date.now() + 3600e3 }));
        localStorage.setItem('sl-sj-records', old); localStorage.setItem('sl-sj-sessions', x); localStorage.setItem('sl-test-seeded', '1');
      }
    }, [JSON.stringify(OLD), JSON.stringify(X)]);
    await load(p);
    const sync = async () => { const n = uploads.length; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); for (let i = 0; i < 40 && uploads.length === n; i++) await p.waitForTimeout(250); await p.waitForTimeout(600); };
    await sync();
    const body = uploads.length ? uploads[uploads.length - 1] : '';
    const kv = (() => { try { const m = body.match(/\{"at":[\s\S]*\}(?=\s*\r?\n--)/); return JSON.parse(m[0]).kv; } catch (e) { return null; } })();
    ok(kv && kv['sl-sj-sessions'] && JSON.parse(kv['sl-sj-sessions']).ses['SLS-SYNC-0001'] && JSON.parse(kv['sl-sj-records']).recs.length === 3, 'the synced file carries the outings key (sl-sj-sessions) next to the records (' + uploads.length + ' upload(s))');
    // the other side is an older SnakeList: its file has the records but no outings key, and the last synced copy had it
    remote = JSON.parse(body.match(/\{"at":[\s\S]*\}(?=\s*\r?\n--)/)[0]); delete remote.kv['sl-sj-sessions']; remote.at = new Date().toISOString();
    await sync();
    ok(JSON.parse(await p.evaluate(() => localStorage.getItem('sl-sj-sessions')) || '{}').ses && JSON.parse(await p.evaluate(() => localStorage.getItem('sl-sj-sessions'))).ses['SLS-SYNC-0001'], 'a file from an older SnakeList (no outings key) does not delete the outings here');
    const last = uploads[uploads.length - 1] || '';
    ok(/SLS-SYNC-0001/.test(last), 'and the next upload puts them back into the account file');
    // the join itself: both sides' outings, the newer edit wins, a deletion stays deleted
    const m = await p.evaluate(() => {
      const a = { v: 1, ses: { 'SLS-A': { id: 'SLS-A', updatedAt: 5 }, 'SLS-B': { id: 'SLS-B', updatedAt: 9, notes: 'new' } }, trips: { 'SLT-T': { id: 'SLT-T', updatedAt: 1 } }, ox: { 'SLO-1': { s: 'SLS-A', at: 3 } }, del: {} };
      const b2 = { v: 1, ses: { 'SLS-B': { id: 'SLS-B', updatedAt: 4, notes: 'old' }, 'SLS-C': { id: 'SLS-C', updatedAt: 2 } }, trips: { 'SLT-T': { id: 'SLT-T', updatedAt: 7, name: 'later' } }, ox: { 'SLO-1': { s: 'SLS-B', at: 8 } }, del: { 'SLS-A': 6 } };
      return JSON.parse(window.SL_SJ_MERGE(JSON.stringify(a), JSON.stringify(b2), 'sl-sj-sessions'));
    });
    ok(!m.ses['SLS-A'] && m.ses['SLS-B'].notes === 'new' && m.ses['SLS-C'] && m.trips['SLT-T'].name === 'later' && m.ox['SLO-1'].s === 'SLS-B' && m.del['SLS-A'], 'SL_SJ_MERGE for outings: union, newer copy wins, deletions kept');
    ok(await p.evaluate(() => { const r = JSON.parse(window.SL_SJ_MERGE(JSON.stringify({ v: 1, recs: [{ id: 'SLO-X', updatedAt: 1 }], tomb: {}, del: {} }), null)); return r.recs.length === 1; }), 'the records join (v1) still works as before');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ') + ')');
    await ctx.close();
  }

  // =================================================================================================== phone 390
  {
    console.log('== phone 390');
    const { ctx, p } = await open(b, { width: 390, height: 844 }, true);
    await toSightings(p);
    let o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the journal fits (' + JSON.stringify(o) + ')');
    await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView()); await shot(p, 'phone-migrated-journal');
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
    await shot(p, 'phone-add-start');
    await p.fill('#sj-f-where', 'Everglades, Florida, United States');
    await pick(p, '#sj-f-sp', 'rainbow snake'); await p.click('[data-row="0"] [data-step="1"]');
    await p.click('#sj-f-addrow'); await pick(p, '#sj-fr1-sp', 'cottonmouth'); await p.fill('#sj-fr1-qty', '5');
    await p.click('#sj-f-addrow'); await p.check('#sj-fr2-unk');
    ok(/8 snakes · 2 species · 1 unknown/.test(await p.textContent('#sj-f-total')), 'phone: 3 species rows, live total 8 snakes · 2 species · 1 unknown');
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the form with 3 rows fits 390 px (' + JSON.stringify(o) + ')');
    const tap = await p.evaluate(() => [...document.querySelectorAll('.sj-step button, .sj-obs-x, #sj-f-addrow')].map((x) => Math.min(x.getBoundingClientRect().width, x.getBoundingClientRect().height)));
    ok(tap.every((x) => x >= 34), 'phone: the + / - / remove / add buttons are big enough to tap (' + Math.min(...tap) + ' px)');
    await p.evaluate(() => document.querySelector('#sj-f-rows').scrollIntoView({ block: 'start' })); await shot(p, 'phone-add-three-species');
    await p.click('#sj-f-save'); await p.waitForSelector('.sj-ses-d'); await p.waitForTimeout(300);
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the outing summary fits (' + JSON.stringify(o) + ')');
    await shot(p, 'phone-session-summary');
    await closeAll(p);
    { const rid = await p.evaluate(() => window.SL_SJ.all().find((r) => r.species === 'agkistrodon-piscivorus').id);
      await p.evaluate((id) => window.SL_SJ.open(id), rid); await p.waitForSelector('[data-d="ind-add"]'); await p.click('[data-d="ind-add"]'); await p.waitForSelector('[data-k="cond"]');
      await p.click('[data-k="cond"][data-v="alive"]'); await p.click('[data-k="age"][data-v="adult"]');
      o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: describing one snake fits'); await shot(p, 'phone-individual');
      await p.click('[data-d="isave"]'); await p.waitForSelector('.sj-inds'); await shot(p, 'phone-detail-individuals');
      ok((await p.evaluate((id) => window.SL_SJ.individuals(id), rid)).length === 1, 'phone: the described snake is saved'); await closeAll(p); }
    await p.click('[data-jm="species"]'); await p.waitForSelector('.sj-spgrid');
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the Species view fits');
    await p.evaluate(() => document.querySelector('.sj-modes').scrollIntoView({ block: 'start' })); await shot(p, 'phone-species-view');
    await p.click('[data-jm="sessions"]'); await p.click('#sj-numbers summary'); await p.waitForTimeout(200);
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: Your numbers fits');
    await p.evaluate(() => document.getElementById('sj-numbers').scrollIntoView({ block: 'start' })); await shot(p, 'phone-numbers');
    await p.evaluate(() => document.querySelector('.sj-modes').scrollIntoView({ block: 'start' })); await shot(p, 'phone-journal-sessions');
    ok(p.errs.length === 0, 'phone: no page errors (' + p.errs.join(' | ') + ')');
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
