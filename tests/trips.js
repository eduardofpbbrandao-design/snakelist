// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/trips.js [screenshot-dir]
// v7.02 (Eduardo, 12 Dec): WILDLIFE TRIPS inside My Sightings.
//  * Start a trip (live): the "Trip in progress" bar, Add encounter (= an outing, with its own place and snakes),
//    Pause, a reload in the middle of the trip, Resume, Finish (the end date is set)
//  * the trip page: numbers (species, new species for you, snake observations, encounters), the map (the main SnakeList
//    map lent to the page: one marker per encounter, a popup, an optional time-order line that is not a route)
//  * adding sightings you already saved (linked, never copied: no duplicate records, counted once)
//  * editing a finished trip, privacy (private / summary only / public: never coordinates, times, notes or routes)
//  * delete + Undo (the sightings stay), adding an encounter while offline, phone 390
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 78 }); };
const T0 = Date.UTC(2026, 0, 5);
const OLD = { v: 1, tomb: {}, del: {}, recs: [
  { id: 'SLO-OLD2-BBBB', v: 1, source: 'snakelist', owner: 'device:dtest', species: 'farancia-erytrogramma', name: 'Rainbow Snake', sci: 'Farancia erytrogramma', date: { prec: 'day', iso: '2026-07-14' }, time: '09:30', loc: { text: 'Everglades, Florida, United States', approx: false, method: 'map', country: 'United States', lat: 25.39, lng: -80.6 }, privacy: 'private', count: 4, cond: '', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: 'Old note', photos: 0, idHistory: [], audit: [], legacy: null, edited: false, createdAt: T0, updatedAt: T0 },
  { id: 'SLO-OLD1-AAAA', v: 1, source: 'snakelist', owner: 'device:dtest', species: 'vipera-berus', name: 'European Adder', sci: 'Vipera berus', date: { prec: 'day', iso: '2025-06-02' }, time: '', loc: { text: 'New Forest, United Kingdom', approx: true, method: 'text', country: 'United Kingdom' }, privacy: 'private', count: 1, cond: 'alive', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: '', photos: 0, idHistory: [], audit: [], legacy: null, edited: false, createdAt: T0 + 1, updatedAt: T0 + 1 }
] };

async function open(b, vp, phone) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (/api\.inaturalist\.org\/v[12]\/observations/.test(r.request().url())) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"total_results":0,"results":[]}' });
    return r.abort();
  });
  await p.addInitScript((old) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-sj-records', old); localStorage.setItem('sl-test-seeded', '1'); }
  }, JSON.stringify(OLD));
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
  await p.waitForTimeout(300);
}
async function pick(p, sel, q) { await p.fill(sel, q); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(120); }
async function place(p, q, re) { // (the bigger town list loads in the background; type again if it was not there yet)
  for (let i = 0; i < 4; i++) { await p.fill('#sj-f-where', ''); await p.fill('#sj-f-where', q); if (await p.waitForSelector('#sj-f-plist li', { timeout: 8000 }).catch(() => null)) break; }
  const i = await p.evaluate((re) => [...document.querySelectorAll('#sj-f-plist li')].findIndex((l) => new RegExp(re).test(l.textContent)), re); await p.click('#sj-f-plist li >> nth=' + Math.max(0, i)); }
const closeAll = async (p) => { for (let i = 0; i < 4; i++) { if (!(await p.$('.sj-sheet-wrap'))) break; await p.keyboard.press('Escape'); await p.waitForTimeout(200); } await p.evaluate(() => localStorage.removeItem('sl-sj-draft')); };
const recs = (p) => p.evaluate(() => window.SL_SJ.all());
const live = (p) => p.evaluate(() => window.SL_SJ.liveTrip());
const overflow = (p) => p.evaluate(() => { const w = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('.sj-sheet *, #sj-root *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('.sj-ses-gal, .sj-seg, #globe-stage, .sj-tripmap'); }).slice(0, 4).map((e) => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right)); return { doc: document.documentElement.scrollWidth > w + 1, bad }; });

(async () => {
  const b = await chromium.launch();
  let TID = '';
  {
    console.log('== desktop 1366');
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, false);
    await toSightings(p);
    await p.click('[data-jm="trips"]'); await p.waitForSelector('[data-act="trip-new"][data-live="1"]');
    await shot(p, 'desktop-trips-empty');
    // ---- start a live trip
    await p.click('[data-act="trip-new"][data-live="1"]'); await p.waitForSelector('#sj-t-name');
    ok(await p.evaluate(() => !document.getElementById('sj-t-to') && /No GPS tracking/.test(document.querySelector('.sj-sheet').textContent)), 'Start a trip: name, start, place, description; no end date; says there is no GPS tracking');
    await p.click('#sj-t-save'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.getElementById('sj-t-nerr').hidden), 'a trip needs a name');
    await p.fill('#sj-t-name', 'Florida weekend'); await p.fill('#sj-t-place', 'Florida, United States'); await p.fill('#sj-t-desc', 'Looking for water snakes.');
    await shot(p, 'desktop-trip-start-form');
    await p.click('#sj-t-save'); await p.waitForSelector('.sj-trip-d');
    let t = await live(p); TID = t && t.id;
    ok(t && t.state === 'live' && t.name === 'Florida weekend' && t.privacy === 'private' && !t.to, 'the trip is live, private by default, saved at once (' + TID + ')');
    await closeAll(p);
    ok(await p.evaluate(() => /Trip in progress/.test((document.querySelector('.sj-live') || {}).textContent || '')), 'My Sightings shows the "Trip in progress" bar');
    // ---- encounter 1 (from the bar): Miami, Rainbow Snake x 2
    await p.click('.sj-live [data-act="trip-add"]'); await p.waitForSelector('#sj-f-qty');
    ok(await p.evaluate(() => !!document.querySelector('.sj-tripbar') && /Add an encounter/.test(document.querySelector('.sj-sheet-h h2').textContent) && /Save encounter/.test(document.getElementById('sj-f-save').textContent)), 'Add encounter opens the same form, marked for the trip ("Add an encounter", "Save encounter")');
    await place(p, 'Miami', 'United States');
    await pick(p, '#sj-f-sp', 'rainbow snake'); await p.click('[data-row="0"] [data-step="1"]');
    await shot(p, 'desktop-trip-encounter-form');
    await p.click('#sj-f-save'); await p.waitForTimeout(600); await closeAll(p);
    // ---- encounter 2: Orlando, Cottonmouth x 3 (estimate) + an unknown snake
    await p.click('.sj-live [data-act="trip-add"]'); await p.waitForSelector('#sj-f-qty');
    await place(p, 'Orlando', 'United States');
    await pick(p, '#sj-f-sp', 'cottonmouth'); await p.fill('#sj-f-qty', '3'); await p.check('#sj-f-est');
    await p.click('#sj-f-addrow'); await p.waitForSelector('#sj-fr1-unk'); await p.check('#sj-fr1-unk');
    await p.click('#sj-f-save'); await p.waitForTimeout(600); await closeAll(p);
    let ses = await p.evaluate((id) => window.SL_SJ.tripSessions(id).map((v) => ({ id: v.id, n: v.recs.length, total: v.total, loc: v.loc.text })), TID);
    ok(ses.length === 2 && ses[0].total === 2 && ses[1].n === 2 && ses[1].total === 4, 'two encounters in the trip (2 snakes; 3 + 1 unknown) ' + JSON.stringify(ses));
    // ---- pause, reload in the middle of the trip, resume
    await p.click('.sj-live [data-act="trip-pause"]'); await p.waitForTimeout(300);
    ok((await p.evaluate((id) => window.SL_SJ.trip(id).state, TID)) === 'paused' && await p.evaluate(() => /Trip paused/.test(document.querySelector('.sj-live').textContent) && !document.querySelector('.sj-live [data-act="trip-add"]')), 'Pause: the bar says "Trip paused"');
    await load(p); await toSightings(p);
    ok(await p.evaluate(() => /Trip paused · Florida weekend · 2 encounters/.test((document.querySelector('.sj-live') || {}).textContent || '')), 'after a reload mid-trip: still paused, with its 2 encounters');
    await p.click('.sj-live [data-act="trip-resume"]'); await p.waitForTimeout(300);
    ok((await p.evaluate((id) => window.SL_SJ.trip(id).state, TID)) === 'live', 'Resume: live again');
    // ---- encounter 3 = Rainbow Snake again (a repeat), typed place (no map spot)
    await p.click('.sj-live [data-act="trip-add"]'); await p.waitForSelector('#sj-f-qty');
    await p.fill('#sj-f-where', 'Everglades, Florida, United States');
    await pick(p, '#sj-f-sp', 'rainbow snake');
    await p.click('#sj-f-save'); await p.waitForTimeout(600); await closeAll(p);
    // ---- finish
    await p.click('.sj-live [data-act="trip-finish"]'); await p.waitForTimeout(300);
    t = await p.evaluate((id) => window.SL_SJ.trip(id), TID);
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    ok(t.state === 'done' && t.to === today && !(await p.$('.sj-live')), 'Finish: the trip is done, its end date set (' + t.to + '), the bar is gone');
    // ---- the numbers
    let st = await p.evaluate((id) => window.SL_SJ.tripStats(id), TID);
    ok(st.encounters === 3 && st.observations === 4 && st.snakes === 7 && st.unknownCounts === 0 && st.est === true && st.species === 2, 'trip numbers: 3 encounters, 4 observations, ≈7 snakes, 2 species (' + [st.encounters, st.observations, st.snakes, st.species] + ')');
    ok(st.newSpecies === 1 && st.spList.find((x) => x.species === 'agkistrodon-piscivorus').isNew && !st.spList.find((x) => x.species === 'farancia-erytrogramma').isNew, 'new for you: only the Cottonmouth (the Rainbow Snake was already in the journal from July) - nothing counted "new" twice');
    ok(st.most.species === 'farancia-erytrogramma' && st.most.encounters === 2 && st.countries.join() === 'United States' && st.regions.join() === 'Florida', 'most frequent: Rainbow Snake (2 encounters); countries: United States; regions: Florida');
    // ---- the trip page + its map
    await p.click('[data-jm="trips"]'); await p.waitForSelector('.sj-trip[data-tid="' + TID + '"]');
    await shot(p, 'desktop-trips');
    await p.click('.sj-trip[data-tid="' + TID + '"] .sj-card-open'); await p.waitForSelector('.sj-trip-d');
    ok(/2\s*species/.test(await p.textContent('.sj-trip-stats')) && /1 new for you/.test(await p.textContent('.sj-trip-stats')) && /≈ 7\s*snake observations/.test(await p.textContent('.sj-trip-stats')) && /3\s*encounters/.test(await p.textContent('.sj-trip-stats')), 'the trip page shows: ' + (await p.textContent('.sj-trip-stats')).replace(/\s+/g, ' '));
    ok(await p.evaluate(() => document.querySelectorAll('.sj-tl > li').length >= 1 && document.querySelectorAll('.sj-tl .sj-pop-row').length === 3), 'the timeline lists the 3 encounters by day');
    await p.waitForFunction(() => document.querySelectorAll('#sj-tm-box .sj-mk').length === 2, null, { timeout: 20000 }).catch(() => {}); // (after the camera has flown to Florida)
    await p.waitForTimeout(600);
    const mk = await p.evaluate(() => ({ mk: document.querySelectorAll('#sj-tm-box .sj-mk').length, cl: document.querySelectorAll('#sj-tm-box .sj-cl').length, lent: !!document.querySelector('#sj-tm-box #globe-stage.sj-lent'), note: document.getElementById('sj-tm-note').textContent }));
    ok(mk.lent && mk.mk + mk.cl === 2 && /2 encounters on the map · 1 without a position/.test(mk.note), 'the trip map is the main SnakeList map, a marker per encounter with a position (Miami, Orlando); the typed "Everglades" one is honestly listed as without a position (' + JSON.stringify(mk) + ')');
    await p.waitForTimeout(800); await shot(p, 'desktop-trip-page');
    await p.click('#sj-tm-box .sj-mk >> nth=0'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !!document.querySelector('#sj-tm-box .sj-pop [data-sesrow]')), 'tapping a marker opens a popup with that encounter');
    await shot(p, 'desktop-trip-map-popup');
    await p.click('#sj-tm-box .sj-pop-x');
    await p.check('#sj-tm-line'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => { const l = document.querySelector('#sj-tm-box svg.sj-order polyline'); return !!l && l.getAttribute('points').trim().split(/\s+/).length === 2; }), 'Connect in time order draws a dashed line between the encounters on the map (labelled "not your real route")');
    await shot(p, 'desktop-trip-map-line');
    // ---- add sightings you already saved (linked, never copied)
    const n0 = (await recs(p)).length;
    await p.click('[data-d="t-attach"]'); await p.waitForSelector('.sj-attach');
    await p.check('.sj-attach input[value="R:SLO-OLD2-BBBB"]');
    await shot(p, 'desktop-trip-attach');
    await p.click('#sj-at-go'); await p.waitForTimeout(500);
    st = await p.evaluate((id) => window.SL_SJ.tripStats(id), TID);
    ok((await recs(p)).length === n0 && st.encounters === 4 && st.snakes === 11 && st.species === 2, 'the July sighting is linked to the trip: no new record, the trip counts it once (4 encounters, ≈11 snakes, still 2 species)');
    ok(st.newSpecies === 2, 'now the July Rainbow Snake is part of the trip, it is "new for you" there too (' + st.newSpecies + ')');
    ok(await p.evaluate(() => { const r = window.SL_SJ.get('SLO-OLD2-BBBB'); return r && r.count === 4 && r.notes === 'Old note' && r.date.iso === '2026-07-14'; }), 'the linked sighting itself is unchanged (count, notes, date)');
    await closeAll(p);
    await p.click('[data-jm="sessions"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#sj-gallery .sj-card')].some((c) => /Florida weekend/.test(c.textContent))), 'journal cards show the trip chip');
    ok(await p.evaluate(() => !!document.querySelector('#globe-stage') && !document.querySelector('.sj-sheet-wrap #globe-stage')), 'closing the trip gives the map back to the main page');
    // ---- edit the finished trip: name + privacy
    await p.evaluate((id) => window.SL_SJ.openTrip(id), TID); await p.waitForSelector('[data-d="t-edit"]');
    await p.click('[data-d="t-edit"]'); await p.waitForSelector('#sj-t-to');
    ok(await p.evaluate(() => document.getElementById('sj-t-to').value !== ''), 'Edit trip shows its end date');
    await p.fill('#sj-t-name', 'Florida weekend 2026'); await p.click('[data-tp="summary"]');
    await shot(p, 'desktop-trip-edit');
    await p.click('#sj-t-save'); await p.waitForSelector('.sj-trip-d');
    t = await p.evaluate((id) => window.SL_SJ.trip(id), TID);
    ok(t.name === 'Florida weekend 2026' && t.privacy === 'summary' && t.state === 'done', 'the finished trip was edited (name, Public summary only) and stays finished');
    let pt = await p.evaluate((id) => window.SL_SJ.publicTrip(id), TID);
    ok(pt && !pt.encounters && pt.stats.encounters === 4 && pt.species.length === 2 && !/lat|lng|Miami|Orlando|Old note|09:30/.test(JSON.stringify(pt)), 'summary only: name, dates, totals and species - no encounters, places, times or notes');
    await p.evaluate((id) => window.SL_SJ.tripSave({ privacy: 'public' }, id), TID);
    pt = await p.evaluate((id) => window.SL_SJ.publicTrip(id), TID);
    const cm = pt.encounters.find((e) => e.species.some((x) => x.species === 'agkistrodon-piscivorus'));
    ok(pt.encounters.length === 4 && !/"lat"|"lng"|09:30|Old note|Miami|Orlando/.test(JSON.stringify(pt)) && cm.date.prec === 'month', 'public: each encounter with species, counts and country - no coordinates, towns, times or notes; the venomous Cottonmouth only by month');
    await p.evaluate((id) => window.SL_SJ.tripSave({ privacy: 'private' }, id), TID);
    ok(await p.evaluate((id) => window.SL_SJ.publicTrip(id) === null, TID), 'private: nothing public at all');
    // ---- delete the trip, then Undo (the sightings always stay)
    await closeAll(p);
    await p.evaluate((id) => window.SL_SJ.openTrip(id), TID); await p.waitForSelector('[data-d="t-del"]');
    const nR = (await recs(p)).length;
    await p.click('[data-d="t-del"]'); await p.waitForTimeout(400);
    ok(!(await p.evaluate((id) => window.SL_SJ.trip(id), TID)) && (await recs(p)).length === nR, 'Delete trip: the trip goes, all its sightings stay');
    await p.click('.sl-undo button'); await p.waitForTimeout(400);
    ok(!!(await p.evaluate((id) => window.SL_SJ.trip(id), TID)) && (await p.evaluate((id) => window.SL_SJ.tripSessions(id).length, TID)) === 4, 'Undo: the trip is back with its 4 encounters');
    // ---- offline: start a trip and add an encounter with no connection, then reload online
    await ctx.setOffline(true);
    await p.evaluate(() => window.SL_SJ.startTrip()); await p.waitForSelector('#sj-t-name');
    await p.fill('#sj-t-name', 'Offline walk'); await p.click('#sj-t-save'); await p.waitForSelector('.sj-trip-d');
    await p.click('.sj-trip-d [data-d="t-add"]'); await p.waitForSelector('#sj-f-qty');
    await p.fill('#sj-f-where', 'Back garden'); await pick(p, '#sj-f-sp', 'grass snake');
    await p.click('#sj-f-save'); await p.waitForTimeout(600); await closeAll(p);
    const off = await live(p);
    ok(off && off.name === 'Offline walk' && (await p.evaluate((id) => window.SL_SJ.tripSessions(id).length, off.id)) === 1, 'offline: the trip and its encounter are saved on the device');
    await ctx.setOffline(false);
    await load(p); await toSightings(p);
    ok((await p.evaluate((id) => window.SL_SJ.tripSessions(id).length, off.id)) === 1 && await p.evaluate(() => /Offline walk/.test((document.querySelector('.sj-live') || {}).textContent || '')), 'after a reload they are all still there');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ') + ')');
    await ctx.close();
  }
  {
    console.log('== phone 390');
    const { ctx, p } = await open(b, { width: 390, height: 844 }, true);
    await toSightings(p);
    await p.click('[data-jm="trips"]'); await p.click('[data-act="trip-new"][data-live="1"]'); await p.waitForSelector('#sj-t-name');
    await p.fill('#sj-t-name', 'Algarve week'); await p.fill('#sj-t-place', 'Portugal');
    await shot(p, 'phone-trip-start-form');
    await p.click('#sj-t-save'); await p.waitForSelector('.sj-trip-d'); await closeAll(p);
    for (const [q, s, n] of [['Lisb', 'ladder snake', 2], ['Porto', 'montpellier snake', 1]]) {
      await p.click('.sj-live [data-act="trip-add"]'); await p.waitForSelector('#sj-f-qty');
      await place(p, q, 'Portugal'); await pick(p, '#sj-f-sp', s); await p.fill('#sj-f-qty', String(n));
      if (q === 'Lisb') { let o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the encounter form fits 390 px (' + JSON.stringify(o) + ')'); await shot(p, 'phone-trip-encounter-form'); }
      await p.click('#sj-f-save'); await p.waitForTimeout(600); await closeAll(p);
    }
    let o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the journal with the live bar fits (' + JSON.stringify(o) + ')');
    await p.evaluate(() => document.querySelector('.sj-live').scrollIntoView({ block: 'start' })); await shot(p, 'phone-live-bar');
    const tid = (await live(p)).id;
    ok((await p.evaluate((id) => window.SL_SJ.tripStats(id), tid)).encounters === 2, 'phone: 2 encounters added from the bar');
    await p.click('.sj-live [data-act="trip"]'); await p.waitForSelector('.sj-trip-d');
    await p.waitForFunction(() => document.querySelectorAll('#sj-tm-box .sj-mk, #sj-tm-box .sj-cl').length > 0, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(800);
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the trip page fits (' + JSON.stringify(o) + ')');
    ok(await p.evaluate(() => document.querySelectorAll('#sj-tm-box .sj-mk, #sj-tm-box .sj-cl').length > 0), 'phone: the trip map shows its markers');
    await shot(p, 'phone-trip-page');
    await p.evaluate(() => document.querySelector('.sj-tl').scrollIntoView({ block: 'start' })); await shot(p, 'phone-trip-timeline');
    await p.click('.sj-trip-d [data-d="t-finish"]'); await p.waitForTimeout(400);
    ok((await p.evaluate((id) => window.SL_SJ.trip(id).state, tid)) === 'done', 'phone: Finish trip');
    await p.click('.sj-trip-d [data-d="t-attach"]'); await p.waitForSelector('.sj-attach');
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: Add saved sightings fits'); await shot(p, 'phone-trip-attach');
    await closeAll(p); await p.evaluate((id) => window.SL_SJ.openTrip(id), tid); await p.waitForSelector('[data-d="t-edit"]');
    await p.click('[data-d="t-edit"]'); await p.waitForSelector('#sj-t-to'); await p.click('[data-tp="public"]');
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: Edit trip fits'); await shot(p, 'phone-trip-edit');
    await p.click('#sj-t-save'); await p.waitForSelector('.sj-trip-d');
    ok((await p.evaluate((id) => window.SL_SJ.trip(id), tid)).privacy === 'public', 'phone: the trip was made public by tapping its card');
    await closeAll(p);
    await p.click('[data-jm="trips"]'); await p.waitForSelector('.sj-trip');
    o = await overflow(p); ok(!o.doc && !o.bad.length, 'phone: the Trips view fits');
    await p.evaluate(() => document.querySelector('.sj-modes').scrollIntoView({ block: 'start' })); await shot(p, 'phone-trips');
    ok(p.errs.length === 0, 'phone: no page errors (' + p.errs.join(' | ') + ')');
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
