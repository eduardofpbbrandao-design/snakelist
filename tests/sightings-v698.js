// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/sightings-v698.js [screenshot-dir]
// v6.98 Sightings overhaul (desktop 1366x900 and phone 390x844):
//  * Add sighting: only the snake, the date (today) and the place at first; photo, notes, count, behaviour, privacy... under
//    a closed "More details"; inline messages; no "are you sure" dialog; closing / a failed save keeps a draft (localStorage
//    sl-sj-draft) with a Try again button; a reload brings the draft back.
//  * Pick on map uses THE map of the Map tab (#globe-stage is lent into the picker, and goes back home afterwards).
//  * My Sightings: Edit / Delete on each card, Delete is one step with Undo; List / Cards; reload keeps everything.
//  * Main map: Sightings on -> your own sightings on that map + "Open in My Sightings" (the same map, same place) and
//    "Add a sighting here"; Back to the main map returns to the same place; ?tab=sightings&sj=<part> works with Back.
//  * No triangle (native <summary> marker) in Sightings.
// iNaturalist is answered with an empty list (no network).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const STATE = { done: ['boa-constrictor', 'python-regius'], wish: [], follow: [],
  notes: { 'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' }, 'python-regius': { iso: '2023-08', when: 'Aug 2023', where: 'Accra, Ghana' } } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 75 }); };

async function open(b, vp, phone) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/api\.inaturalist\.org\/v[12]\/observations/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ total_results: 0, results: [] }) });
    return r.abort();
  });
  await p.addInitScript((st) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-test-seeded', '1'); }
    // a save that fails: sessionStorage sl-test-fail = 1 makes writing the journal throw (as a full / blocked storage does)
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'sl-sj-records' && this === window.localStorage && sessionStorage.getItem('sl-test-fail') === '1') throw new Error('QuotaExceededError'); return set.call(this, k, v); };
  }, JSON.stringify(STATE));
  await load(p);
  return { ctx, p };
}
async function load(p, url) {
  await p.goto(url || BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  await p.waitForTimeout(500);
}
async function toSightings(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').scrollIntoView({ block: 'center' }));
  await p.click('#tab-sightings');
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready && document.querySelector('#sj-root .sj-wrap'), null, { timeout: 30000 });
  // (p27: since p25b Sightings opens on Explore; this test is about My Sightings, so open it)
  await p.click('#sj-tab-mine'); await p.waitForFunction(() => document.querySelector('#sj-root .sj-journal'), null, { timeout: 30000 });
  await p.waitForTimeout(300);
}
const recs = (p) => p.evaluate(() => window.SL_SJ.all());
const vis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; if (e.checkVisibility) return e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }); const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, sel);
const stageHome = (p) => p.evaluate(() => { const s = document.getElementById('globe-stage'); return !!s && s.parentElement && s.parentElement.id === 'globe-row' && !s.classList.contains('sj-lent'); });
async function pickSpecies(p, q) { await p.fill('#sj-f-sp', q); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
const centre = (v) => [(v.w + v.e) / 2, (v.n + v.s) / 2];

(async () => {
  const b = await chromium.launch();
  for (const [tag, vp, phone] of [['desktop', { width: 1366, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    console.log('== ' + tag);
    const { ctx, p } = await open(b, vp, phone);
    await toSightings(p);
    ok(/[?&]tab=sightings/.test(p.url()) && /[?&]sj=journal/.test(p.url()), 'the address names the tab and the part of Sightings (' + p.url().replace(BASE, '') + ')');
    // ---- no triangle: every <summary> in Sightings has no marker
    const marks = await p.evaluate(() => [...document.querySelectorAll('#sj-root summary')].map((s) => ({ ls: getComputedStyle(s).listStyleType, disp: getComputedStyle(s).display, mk: getComputedStyle(s, '::marker').content })));
    ok(marks.length > 0 && marks.every((m) => m.disp === 'flex' || m.ls === 'none'), 'no disclosure triangle on the summaries in Sightings (' + JSON.stringify(marks) + ')');
    // ---- the journal: list / cards, Edit and Delete on each card
    ok(await p.evaluate(() => document.querySelectorAll('#sj-gallery .sj-card').length) === 2, 'the two Seen-list encounters are in the journal');
    ok(await p.evaluate(() => [...document.querySelectorAll('#sj-gallery .sj-card')].every((c) => c.querySelector('[data-act="edit"]') && c.querySelector('[data-act="del"]'))), 'each journal card has Edit and Delete');
    const gv = await p.evaluate(() => document.getElementById('sj-gallery').classList.contains('sj-list'));
    ok(gv === phone, 'a phone starts with the List, a computer with Cards');
    await p.click('[data-jv="' + (phone ? 'cards' : 'list') + '"]');
    ok(await p.evaluate(() => document.getElementById('sj-gallery').classList.contains('sj-list')) === !phone, 'List / Cards switches the journal');
    await p.click('[data-jv="' + (phone ? 'list' : 'cards') + '"]');
    // ---- Add sighting: core first
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    const core = await p.evaluate(() => ({ more: document.getElementById('sj-f-more').open, day: document.getElementById('sj-f-day').value }));
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    ok(!core.more && core.day === today, 'Add sighting: More details starts closed and the date is today (' + core.day + ')');
    const cv = [await vis(p, '#sj-f-sp'), await vis(p, '#sj-f-day'), await vis(p, '[data-loc="map"]'), await vis(p, '#sj-f-addph'), await vis(p, '#sj-f-notes'), await vis(p, '[data-p="public-approx"]')];
    ok(cv.join() === 'true,true,true,false,false,false', 'species, date and place show; photo, notes and privacy are under More details (' + cv + ')');
    ok(await p.evaluate(() => /Private/.test(document.getElementById('sj-f-privline').textContent)), 'it says it is Private (the default)');
    await shot(p, tag + '-add-collapsed');
    // inline messages
    await p.click('#sj-f-save'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.getElementById('sj-f-err').hidden && !document.getElementById('sj-f-lerr').hidden && document.querySelectorAll('.sj-sheet-wrap').length === 1), 'Save with nothing: the snake and place say what is missing, next to them (no extra dialog)');
    await pickSpecies(p, 'grass snake');
    // ---- Pick on map: the Map tab's own map
    await p.click('[data-loc="map"]'); await p.waitForSelector('.sj-pick-sheet');
    ok(await p.evaluate(() => { const s = document.getElementById('globe-stage'); return !!s && !!s.closest('#sj-mp-box') && s.classList.contains('sj-lent') && !document.querySelector('.sj-pick-sheet .cam-zoom'); }), 'Pick on map shows the Map tab\'s own map (#globe-stage lent to the picker), not a second map');
    await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 }); await p.waitForTimeout(900);
    const box = await p.evaluate(() => { const c = document.getElementById('globe').getBoundingClientRect(); return { x: c.left + c.width * 0.5, y: c.top + c.height * 0.45, h: c.height }; });
    ok(box.h > 200, 'the picker map is tall enough (' + Math.round(box.h) + ' px)');
    await shot(p, tag + '-picker');
    ok(await p.evaluate(() => document.getElementById('sj-mp-use').disabled), 'Use this place waits for a tap');
    await p.mouse.click(box.x, box.y); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !document.getElementById('sj-mp-use').disabled && !!document.querySelector('#sj-mp-box .sj-mk.pick')), 'a tap puts the pin there');
    ok(await p.evaluate(() => !document.querySelector('#cp-panel.open, .cp-open')), 'the tap did not open a country panel');
    await shot(p, tag + '-picker-pinned');
    await p.click('#sj-mp-use'); await p.waitForTimeout(300);
    ok(await stageHome(p), 'the map went back to the Map tab (' + JSON.stringify(await p.evaluate(() => { const s = document.getElementById('globe-stage'); return { par: s.parentElement && (s.parentElement.id || s.parentElement.className), lent: s.className }; })) + ')');
    ok(await p.evaluate(() => /picked on the map/.test(document.getElementById('sj-f-locmsg').textContent)), 'the place says "picked on the map"');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    let R = await recs(p); const rA = R.find((r) => r.species === 'natrix-natrix');
    ok(rA && rA.loc.method === 'map' && typeof rA.loc.lat === 'number' && rA.privacy === 'private', 'saved with the map spot, Private');
    ok(!(await p.evaluate(() => localStorage.getItem('sl-sj-draft'))), 'no draft left after a save');
    // a second one by place search
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    await pickSpecies(p, 'european adder');
    await p.fill('#sj-f-where', 'Lisb'); await p.waitForSelector('#sj-f-plist li'); await p.click('#sj-f-plist li');
    await p.click('#sj-f-more summary'); await p.waitForTimeout(150);
    await shot(p, tag + '-add-expanded');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    R = await recs(p); const rB = R.find((r) => r.species === 'vipera-berus');
    ok(rB && rB.loc.country === 'Portugal', 'a second sighting by place search');
    // ---- Edit from the card
    await p.click('.sj-card[data-id="' + rB.id + '"] [data-act="edit"]'); await p.waitForSelector('#sj-f-notes');
    ok(await p.evaluate(() => document.getElementById('sj-f-more').open), 'Edit shows everything (More details open)');
    await shot(p, tag + '-edit');
    await p.fill('#sj-f-notes', 'Basking on a wall'); await p.click('#sj-f-save'); await p.waitForTimeout(400);
    ok((await p.evaluate((id) => window.SL_SJ.get(id), rB.id)).notes === 'Basking on a wall', 'Edit saves');
    // Edit from the detail goes back to the detail (where you came from); Escape there closes it
    await p.click('.sj-card[data-id="' + rB.id + '"] .sj-card-open'); await p.waitForSelector('.sj-det');
    await p.click('[data-d="edit"]'); await p.waitForSelector('#sj-f-notes');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.querySelector('.sj-det') && !document.querySelector('#sj-f-notes')), 'Escape in Edit goes back to the sighting it came from');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('.sj-sheet-wrap')), 'Escape again closes it');
    // ---- Delete: one step, Undo
    await p.click('.sj-card[data-id="' + rA.id + '"] [data-act="del"]'); await p.waitForTimeout(300);
    ok(!(await p.evaluate((id) => window.SL_SJ.get(id), rA.id)) && !(await p.evaluate(() => document.querySelector('.sj-sheet-wrap'))), 'Delete removes it at once, no "are you sure" dialog');
    await p.click('.sl-undo button'); await p.waitForTimeout(300);
    ok(!!(await p.evaluate((id) => window.SL_SJ.get(id), rA.id)), 'Undo brings it back');
    await p.click('.sj-card[data-id="' + rA.id + '"] [data-act="del"]'); await p.waitForTimeout(300);
    // ---- reload keeps it all
    await load(p); await toSightings(p);
    R = await recs(p);
    ok(!R.find((r) => r.id === rA.id) && (R.find((r) => r.id === rB.id) || {}).notes === 'Basking on a wall', 'after a reload: the deleted one stays deleted, the edited one keeps its notes');
    await shot(p, tag + '-journal');
    // ---- a failed save keeps what was typed
    await p.evaluate(() => sessionStorage.setItem('sl-test-fail', '1'));
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    await pickSpecies(p, 'ball python');
    await p.fill('#sj-f-where', 'Kumasi, Ghana');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !document.getElementById('sj-f-gerr').hidden && /Couldn't save/.test(document.getElementById('sj-f-gerr').textContent) && !!document.querySelector('[data-retry]')), 'a failed save says so, with Try again');
    ok(await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('sl-sj-draft') || 'null'); return !!d && d.species === 'python-regius' && /Kumasi/.test(d.loc.text); }), 'what was typed is kept as a draft');
    ok(!(await recs(p)).find((r) => r.species === 'python-regius' && /Kumasi/.test(r.loc.text)), 'nothing half-saved');
    await shot(p, tag + '-save-failed');
    await p.evaluate(() => sessionStorage.removeItem('sl-test-fail'));
    await load(p); await toSightings(p);
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet');
    ok(await p.evaluate(() => !!document.getElementById('sj-f-draftbar') && document.getElementById('sj-f-where').value === 'Kumasi, Ghana' && /Ball Python/i.test(document.getElementById('sj-f-sel').textContent)), 'after a reload, Add sighting brings the draft back');
    await shot(p, tag + '-draft-restored');
    await p.click('#sj-f-save'); await p.waitForTimeout(500);
    ok(!!(await recs(p)).find((r) => r.species === 'python-regius' && /Kumasi/.test(r.loc.text)) && !(await p.evaluate(() => localStorage.getItem('sl-sj-draft'))), 'Try again / Save then works and the draft is gone');
    // closing without saving: no question, the draft is kept
    await p.click('.sj-add'); await p.waitForSelector('.sj-sheet'); await pickSpecies(p, 'boa constrictor');
    await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('.sj-sheet-wrap') && JSON.parse(localStorage.getItem('sl-sj-draft') || '{}').species === 'boa-constrictor'), 'Escape closes Add sighting at once and keeps the draft');
    await p.click('.sj-add'); await p.waitForSelector('#sj-f-fresh'); await p.click('#sj-f-fresh'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !localStorage.getItem('sl-sj-draft') && !document.getElementById('sj-f-draftbar')), 'Start over throws the draft away');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    // ---- the parts of Sightings and Back
    await p.click('#sj-tab-favs'); await p.waitForTimeout(300);
    ok(/[?&]sj=favs/.test(p.url()), 'Favourites: ?sj=favs');
    await p.goBack(); await p.waitForTimeout(500);
    ok(await p.evaluate(() => window.SL_SJ.sub()) === 'journal', 'Back: the journal is showing again');
    // ---- main map: Sightings -> your sightings on it, and on to My Sightings at the same place
    await p.evaluate(() => document.getElementById('tab-map').scrollIntoView({ block: 'center' }));
    await p.click('#tab-map'); await p.waitForTimeout(800);
    ok(await stageHome(p), 'the map is in the Map tab');
    await p.evaluate(() => window.SL_FLY_BOX(-12, 2, 35, 45)); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'start' }));
    const v0 = await p.evaluate(() => window.SL_MAP_VIEW());
    if (!(await p.evaluate(() => document.getElementById('sg-toggle').getAttribute('aria-pressed') === 'true'))) await p.evaluate(() => document.getElementById('sg-toggle').click());
    await p.waitForTimeout(1200);
    ok(await p.evaluate(() => !document.getElementById('sj-bridge').hidden), 'Sightings on: the bar to your sightings shows on the map');
    ok(await p.evaluate(() => document.querySelectorAll('#globe-stage .sj-pins .sj-mk.sl, #globe-stage .sj-pins .sj-cl').length) > 0, 'your own sightings are on the main map too');
    await shot(p, tag + '-map-sightings-on');
    await p.click('#sj-bridge [data-bridge="open"]'); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.documentElement.classList.contains('sl-in-sightings') && window.SL_SJ.sub() === 'map'), 'Open in My Sightings opens the sightings map');
    ok(/[?&]tab=sightings/.test(p.url()) && /[?&]sj=map/.test(p.url()), 'the address says so (' + p.url().replace(BASE, '') + ')');
    ok(await p.evaluate(() => { const s = document.getElementById('globe-stage'); return !!s.closest('#sj-big-map') && window.SL_SJ.mapView() === 'map'; }), 'it is the same map (#globe-stage lent to the sightings view)');
    const v1 = await p.evaluate(() => window.SL_MAP_VIEW());
    const c0 = centre(v0), c1 = centre(v1);
    ok(Math.abs(c0[0] - c1[0]) < 2.5 && Math.abs(c0[1] - c1[1]) < 2.5, 'at the same place (centre ' + c0.map((x) => x.toFixed(1)) + ' -> ' + c1.map((x) => x.toFixed(1)) + ')');
    ok(await p.evaluate(() => document.querySelectorAll('#sj-big-map .sj-mk, #sj-big-map .sj-cl').length) > 0, 'your sightings are on it');
    await shot(p, tag + '-sightings-map-from-map');
    await p.click('[data-act="tomap"]'); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => document.body.classList.contains('tab-map')) && await stageHome(p), 'Back to the main map: the Map tab, the map back home');
    const v2 = await p.evaluate(() => window.SL_MAP_VIEW()), c2 = centre(v2);
    ok(Math.abs(c0[0] - c2[0]) < 2.5 && Math.abs(c0[1] - c2[1]) < 2.5, 'still at the same place (' + c2.map((x) => x.toFixed(1)) + ')');
    // Add a sighting here: the picker opens where the main map is
    await p.click('#sj-bridge [data-bridge="add"]'); await p.waitForSelector('.sj-sheet');
    await p.click('[data-loc="map"]'); await p.waitForSelector('.sj-pick-sheet'); await p.waitForTimeout(900);
    const v3 = await p.evaluate(() => window.SL_MAP_VIEW()), c3 = centre(v3);
    ok(Math.abs(c0[0] - c3[0]) < 3 && Math.abs(c0[1] - c3[1]) < 3, 'Add a sighting here: the picker starts at the place on the main map (' + c3.map((x) => x.toFixed(1)) + ')');
    await shot(p, tag + '-picker-from-map');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await stageHome(p) && await p.evaluate(() => !!document.querySelector('.sj-sheet') && !document.querySelector('.sj-pick-sheet')), 'Escape closes only the picker; the map is home again');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!(await p.evaluate(() => document.querySelector('.sj-sheet-wrap'))), 'and Escape closes Add sighting');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ') + ')');
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
