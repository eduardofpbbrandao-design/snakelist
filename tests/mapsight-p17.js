// Run: python3 build-site.py, serve the repo, then PORT=<port> node tests/mapsight-p17.js
// P17 (mapsight, 16 Dec 2026), Eduardo: "There is a part of the main SnakeList map that appears cut off."
//  * the main map fits a classroom screen (1366x768 with the browser's bars = ~657 px of page): toolbar + whole world visible
//  * where the stage is wider than the 2:1 world (full screen, the screen-height map) the land cut by the date line goes on
//    into the side room (drawn, fading) instead of stopping at a straight edge
//  * bigger screens and phones keep exactly the map they had
//  * Sightings opens on My Sightings (never the map / another section left open last time); ?sj= links still work
//  * empty journal: one Add action + what a sighting needs; sightings map: key matches the pins, the list opens above them
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = () => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); };

async function page(b, vp, extra) {
  const ctx = await b.newContext(Object.assign({ viewport: vp, deviceScaleFactor: 1 }, extra || {}));
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await p.addInitScript(SKIP);
  return { ctx, p };
}
const mapState = (p) => p.evaluate(() => { const g = document.getElementById('globe'), r = g.getBoundingClientRect(); return { box: window.SL_MAP_BOX().map(Math.round), w: g.clientWidth, h: g.clientHeight, top: r.top, bottom: r.bottom, vh: innerHeight }; });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // ---- 1. classroom projector: 1366 wide, 657 px of page
  {
    const { ctx, p } = await page(b, { width: 1366, height: 657 });
    await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const s = document.getElementById('globe-stage'); window.scrollBy(0, s.getBoundingClientRect().top - 70); }); await p.waitForTimeout(500);
    const s = await mapState(p);
    ok(s.h <= s.vh - 96 + 1, `1366x657: the map is no taller than the screen minus its toolbar (${s.h} px of ${s.vh})`);
    ok(s.bottom <= s.vh, `1366x657: with the toolbar at the top, the whole world is on screen (map bottom ${Math.round(s.bottom)} <= ${s.vh})`);
    ok(Math.abs(s.box[2] - 2 * s.box[3]) <= 2 && s.box[1] === 0 && s.box[3] === s.h, `1366x657: the world stays 2:1 and fills the height (${s.box})`);
    // the side room shows the other side of the world: a land pixel left of the map, at Chukotka's latitude (~66N, lon 175-180)
    const px = await p.evaluate(() => {
      const cv = document.getElementById('globe'), g = cv.getContext('2d'), bx = window.SL_MAP_BOX(), k = cv.width / cv.clientWidth;
      const at = (x, y) => Array.from(g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data);
      const y = bx[1] + (90 - 66.5) / 180 * bx[3];
      const sea = at(bx[0] + bx[2] / 2, bx[1] + (90 - 0) / 180 * bx[3] + 0); // mid Atlantic, the equator
      let land = 0; for (let x = Math.max(1, bx[0] - 20); x < bx[0] - 1; x += 1) { const c = at(x, y); if (Math.abs(c[0] - sea[0]) + Math.abs(c[1] - sea[1]) + Math.abs(c[2] - sea[2]) > 24) land++; }
      return { land, left: bx[0] };
    });
    ok(px.left > 20 && px.land > 0, `1366x657: Chukotka goes on left of the map instead of a plain-sea gap (${px.land} land pixels in the side room)`);
    // a click on the real map still picks a country (Brazil)
    const xy = await p.evaluate(() => { const bx = window.SL_MAP_BOX(), c = document.getElementById('globe').getBoundingClientRect(); return [c.left + bx[0] + (-50 + 180) / 360 * bx[2], c.top + bx[1] + (90 + 10) / 180 * bx[3]]; });
    await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(1200);
    const cp = await p.evaluate(() => { const c = document.getElementById('country-panel'); return c && !c.hidden ? document.getElementById('cp-title').textContent : ''; });
    ok(/Brazil/.test(cp), `1366x657: a click on Brazil still opens Brazil (${cp})`);
    // zoom in and out: the 2:1 box comes back exactly
    for (let i = 0; i < 3; i++) { await p.click('#globe-in'); await p.waitForTimeout(250); }
    const z = await mapState(p); ok(z.box[2] > s.box[2] * 2, 'zoom in works (' + z.box + ')');
    for (let i = 0; i < 6; i++) { await p.click('#globe-out'); await p.waitForTimeout(250); }
    const z2 = await mapState(p); ok(JSON.stringify(z2.box) === JSON.stringify(s.box), 'zoom back out: the same whole-world view (' + z2.box + ')');
    // full screen: the side room on both sides shows the world going on
    await p.click('#globe-full'); await p.waitForTimeout(1500);
    const f = await mapState(p);
    const fx = await p.evaluate(() => {
      const cv = document.getElementById('globe'), g = cv.getContext('2d'), bx = window.SL_MAP_BOX(), k = cv.width / cv.clientWidth, sea = Array.from(g.getImageData(Math.round((bx[0] + bx[2] / 2) * k), Math.round((bx[1] + bx[3] / 2) * k), 1, 1).data);
      const landIn = (x0, x1, lat) => { let n = 0; const y = bx[1] + (90 - lat) / 180 * bx[3]; for (let x = x0; x < x1; x++) { const c = Array.from(g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data); if (Math.abs(c[0] - sea[0]) + Math.abs(c[1] - sea[1]) + Math.abs(c[2] - sea[2]) > 24) n++; } return n; };
      return { right: landIn(bx[0] + bx[2] + 1, bx[0] + bx[2] + 25, 66.5), left: landIn(Math.max(1, bx[0] - 25), bx[0] - 1, 66.5) };
    });
    ok(f.box[0] > 20 && fx.right > 0 && fx.left > 0, `full screen 1366x657: land carries on past both edges of the world (right ${fx.right}, left ${fx.left})`);
    await p.click('#globe-full'); await p.waitForTimeout(800);
    // a taller window: the map grows back to half the width
    await p.setViewportSize({ width: 1366, height: 900 }); await p.waitForTimeout(1200);
    const t = await mapState(p); ok(t.h === Math.round(t.w / 2) && t.box[0] === 0, `resized to 1366x900: back to the full 2:1 map (${t.w}x${t.h}, ${t.box})`);
    ok(!p.errs.length, 'no page errors (' + p.errs.slice(0, 2) + ')');
    await ctx.close();
  }
  // ---- 2. big screen and phone: unchanged
  {
    const { ctx, p } = await page(b, { width: 1920, height: 1080 });
    await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 }); await p.waitForTimeout(1200);
    const s = await mapState(p); ok(s.h === Math.round(s.w / 2) && s.box[0] === 0 && s.box[2] === s.w, `1920x1080: the same full-width 2:1 map as before (${s.w}x${s.h})`);
    await ctx.close();
  }
  {
    const { ctx, p } = await page(b, { width: 390, height: 844 }, { isMobile: true, hasTouch: true });
    await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 }); await p.waitForTimeout(1200);
    const s = await mapState(p); ok(s.w === 356 && s.h === 445 && s.box[2] === 890, `phone 390: the same tall map as before (${s.w}x${s.h}, ${s.box})`);
    await ctx.close();
  }
  // ---- 3. Sightings opens on My Sightings
  {
    const { ctx, p } = await page(b, { width: 1366, height: 768 });
    await p.addInitScript(() => { if (!sessionStorage.getItem('p17')) { localStorage.setItem('sl-sj-sub', 'map'); localStorage.setItem('sl-sj-mine', 'map'); sessionStorage.setItem('p17', '1'); } });
    await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }); await p.waitForTimeout(600);
    const tab = async (t) => { await p.click('#tab-' + t); await p.waitForTimeout(1400); };
    const sub = () => p.evaluate(() => window.SL_SJ ? window.SL_SJ.sub() : '');
    await tab('sightings'); await p.waitForFunction(() => window.SL_SJ, null, { timeout: 60000 }); await p.waitForTimeout(800);
    ok(await sub() === 'journal', 'last visit ended on the map: the tab opens on My Sightings (journal) - ' + await sub());
    // empty journal: one Add action, the three things a sighting needs
    const e = await p.evaluate(() => { const r = document.getElementById('sj-root'); const vis = (el) => !!el && el.offsetParent !== null; return { adds: [...r.querySelectorAll('[data-act="add"]')].filter(vis).length, needs: r.querySelectorAll('.sj-empty-needs li').length, empty: !!r.querySelector('.sj-empty'), priv: /private/i.test((r.querySelector('.sj-empty-needs') || {}).textContent || '') }; });
    ok(e.empty && e.adds === 1, `empty journal: exactly one visible Add action (${e.adds})`);
    ok(e.needs === 3 && e.priv, `empty journal: which snake / when / where (kept private) (${e.needs})`);
    await p.click('#sj-root .sj-empty [data-act="add"]'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => !!document.querySelector('#sj-f-sel, .sj-form, [id^="sj-f-"]')), 'Add your first sighting opens the form');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    await p.evaluate(() => { const x = document.querySelector('.sj-sheet .sj-x, .sj-sheet [data-act="close"]'); if (x) x.click(); }); await p.waitForTimeout(400);
    // the map chip, another tab, back: My Sightings again
    await p.click('#sj-subnav [data-sub="map"]'); await p.waitForTimeout(1000);
    ok(await sub() === 'map' && /sj=map/.test(p.url()), 'the Map chip still opens the sightings map (?sj=map)');
    await tab('guide'); await tab('sightings');
    ok(await sub() === 'journal', 'back to the tab after the map: My Sightings again (' + await sub() + ')');
    await p.click('#sj-subnav [data-sub="favs"]'); await p.waitForTimeout(600); await tab('guide'); await tab('sightings');
    ok(await sub() === 'favs', 'a My Sightings chip (Favourites) is still remembered (' + await sub() + ')');
    // from the main map's Sightings bridge: straight to the sightings map
    await tab('map'); await p.evaluate(() => window.SL_SJ.goMap()); await p.waitForTimeout(1500);
    ok(await sub() === 'map' && /sj=map/.test(p.url()), 'the main map\'s "Open in My Sightings" still goes to the sightings map');
    // a link that names the part
    await p.goto(BASE + PAGE + '?tab=sightings&sj=map', { waitUntil: 'load', timeout: 120000 }); await p.waitForFunction(() => window.__introDone && window.SL_SJ, null, { timeout: 120000 }); await p.waitForTimeout(1200);
    ok(await sub() === 'map', 'a ?tab=sightings&sj=map link opens the sightings map');
    // ---- 4. the sightings map: key, pins, list above the pins, the same details as the list
    await p.evaluate(() => {
      const S = window.SL_SJ;
      S.create({ species: 'python-regius', date: { prec: 'day', iso: '2026-07-02' }, loc: { lat: 5.6, lng: -0.19, method: 'map', text: 'Accra, Ghana' }, privacy: 'private' });
      S.create({ species: 'python-regius', date: { prec: 'day', iso: '2026-07-03' }, loc: { lat: 5.62, lng: -0.21, method: 'map', text: 'Accra, Ghana' }, privacy: 'private' });
      S.create({ species: null, date: { prec: 'day', iso: '2026-03-03' }, loc: { lat: -33.9, lng: 151.2, method: 'map', text: 'Sydney, Australia', country: 'Australia' }, privacy: 'private' });
      S.reload(); S.show('map');
    });
    await p.waitForTimeout(2000);
    const k = await p.evaluate(() => { const l = document.querySelector('#sj-root .sj-legend'); return l ? l.textContent : ''; });
    ok(/Needs an ID/.test(k) && /Several here/.test(k) && await p.evaluate(() => !!document.querySelector('.sj-legend .sj-key-cl')), 'the key names every pin: yours, iNaturalist, Needs an ID, a numbered group');
    const pins = await p.evaluate(() => ({ cl: document.querySelectorAll('.sj-pins .sj-cl').length, nid: document.querySelectorAll('.sj-pins .sj-mk.nid').length }));
    ok(pins.cl >= 1 && pins.nid >= 1, `pins: a numbered group for Accra and an orange Needs-ID pin for Sydney (${JSON.stringify(pins)})`);
    await p.evaluate(() => document.querySelector('.sj-pins .sj-cl').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    await p.click('.sj-pins .sj-cl'); await p.waitForTimeout(700);
    const pop = await p.evaluate(() => { const el = document.querySelector('.sj-pop'), pins = document.querySelector('.sj-pins'); return el ? { head: (el.querySelector('.sj-pop-h') || {}).textContent || '', rows: el.querySelectorAll('.sj-pop-row').length, z: +getComputedStyle(el).zIndex, pz: pins ? +getComputedStyle(pins).zIndex : 0, row: (el.querySelector('.sj-pop-row small') || {}).textContent || '' } : null; });
    ok(pop && /2 sightings here/.test(pop.head) && pop.rows === 2, 'the group opens a list headed "2 sightings here" (' + JSON.stringify(pop && pop.head) + ')');
    ok(pop && pop.z > pop.pz, `the list sits above the pins (z ${pop && pop.z} > ${pop && pop.pz})`);
    const listRow = await p.evaluate(() => { const r = document.querySelector('#sj-maplist .sj-pop-row small'); return r ? r.textContent : ''; });
    ok(pop && listRow && pop.row === listRow, 'a row in the map\'s list says the same as the row in the list under the map');
    await p.click('.sj-pop .sj-pop-row'); await p.waitForTimeout(900);
    const det = await p.evaluate(() => { const all = document.querySelectorAll('.sj-sheet-wrap'), d = all[all.length - 1]; return d ? d.getAttribute('aria-label') + ' | ' + d.textContent.slice(0, 300) : ''; });
    ok(/Ball Python/.test(det), 'a row opens the sighting\'s own details (the same sheet as the list): ' + det.slice(0, 80));
    ok(!p.errs.length, 'no page errors (' + p.errs.slice(0, 2) + ')');
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED, ${passes} passed` : `ALL PASSED (${passes})`);
})().catch((e) => { console.error(e); process.exit(1); });
