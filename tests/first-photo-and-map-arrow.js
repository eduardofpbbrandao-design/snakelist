// (Eduardo, 4 Dec 2026) two requests:
//  1. "the first photo you add in mark seen to a snake should be automatically chosen unless you choose another" - the first
//     photo added for a snake becomes its chosen photo (the card shows it, as after Choose photo); more photos never change the
//     choice; Choose photo still picks another; removing the chosen photo falls back to the next one, then to SnakeList's photo;
//     snakes that already had photos but no choice get their first photo chosen; the Camera's photo doesn't take its place.
//  2. "make the green button of the arrow ... appear in map when a panel appears below the map, you click the arrow and it goes
//     to the start of the panel" - #sl-map-down: back to top's round green button pointing down, on the Map, while a panel
//     under the map has its top below the screen; a tap glides to the panel's top and the button goes.
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/first-photo-and-map-arrow.js [screenshot-dir]        (PAGE=<file> tests another built page)
// Nothing outside localhost is reached (every other request is aborted).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8952, BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const shot = async (p, name, el) => { if (!SHOTS) return; try { if (el) await el.screenshot({ path: path.join(SHOTS, name + '.png') }); else await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } catch (e) {} };
const HERO = ['zamenis-scalaris', 'elaphe-quatuorlineata', 'vipera-berus', 'natrix-natrix'].map(h => path.join(ROOT, 'species-photos', 'hero', h + '-900.webp'));

async function open(b, vp, opts) {
  opts = opts || {};
  const phone = vp.width < 600 || vp.height < 500;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: vp.width < 600, colorScheme: opts.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort());
  await p.addInitScript(([st, seed]) => {
    ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (st && !localStorage.getItem('sl-fp-seeded')) {
      localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-fp-seeded', '1');
      // an "existing user": two photos of the Common Adder from before, never chosen
      if (seed) localStorage.setItem('sl-sighting-photos:vipera-berus', seed);
    }
  }, [opts.state ? JSON.stringify(opts.state) : null, opts.seed || null]);
  await p.goto(BASE + PAGE + (opts.q || ''), { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); const h = document.getElementById('sl-hero'); if (h) h.hidden = true; window.__heroEntered = true; });
  return { ctx, p, phone };
}
const search = async (p, q) => { await p.evaluate((q) => { const s = document.getElementById('search'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, q); await p.waitForTimeout(900); };
const photosOf = (p, id) => p.evaluate((id) => JSON.parse(localStorage.getItem('sl-sighting-photos:' + id) || '[]'), id);
const chosenMap = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sl-photo-chosen') || '{}'));
// what the card's big photo shows: the rule script#sl-sightings2 writes for a snake with a chosen photo
const cardShowsOwn = (p, id) => p.evaluate((id) => { const st = document.getElementById('sl-chosen-photos'); const c = document.querySelector('#grid .card[data-id="' + id + '"]');
  return !!st && st.textContent.indexOf('data-id="' + id + '"') >= 0 && !!c && /blob:|data:image/.test(getComputedStyle(c, '::before').backgroundImage); }, id);
async function addViaChooser(p, clickSel, file) {
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }), p.click(clickSel)]);
  await fc.setFiles(file); await p.waitForTimeout(1600);
}

async function photoTests(b, label, vp) {
  // a 2-photo seed for the Common Adder, made from SnakeList's own hero photos (small data: URLs)
  const seed = JSON.stringify(HERO.slice(1, 3).map(f => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64')));
  const { ctx, p } = await open(b, vp, { state: { done: ['natrix-natrix', 'vipera-berus'], wish: [], follow: [], notes: {} }, seed });
  console.log('--- ' + label + ': first photo chosen automatically');
  // existing photos, never chosen: the first one counts as chosen
  await p.waitForTimeout(600);
  ok((await chosenMap(p))['vipera-berus'] === 1, label + ': a snake that already had photos (never chosen) gets its first photo chosen');
  await search(p, 'Vipera berus'); await p.locator('#grid .card[data-id="vipera-berus"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  ok(await cardShowsOwn(p, 'vipera-berus'), label + ': ...and its card shows that photo');
  // the Grass Snake: no photos yet
  await search(p, 'Natrix natrix');
  const card = p.locator('#grid .card[data-id="natrix-natrix"]'); await card.scrollIntoViewIfNeeded();
  ok(!(await chosenMap(p))['natrix-natrix'] && !(await cardShowsOwn(p, 'natrix-natrix')), label + ': no photos: SnakeList\'s own photo, nothing chosen');
  await shot(p, label + '-photo-0-before-add', card);
  await addViaChooser(p, '#grid .card[data-id="natrix-natrix"] .photo-btn', HERO[0]);
  const L1 = await photosOf(p, 'natrix-natrix');
  ok(L1.length === 1, label + ': the first photo is saved (' + L1.length + ')');
  ok((await chosenMap(p))['natrix-natrix'] === 1 && await p.evaluate(() => window.SL_photoChosen('natrix-natrix')), label + ': the first photo is chosen automatically (saved in sl-photo-chosen, as Choose photo does)');
  ok(await cardShowsOwn(p, 'natrix-natrix'), label + ': the card shows it as the snake\'s photo');
  await card.scrollIntoViewIfNeeded(); await shot(p, label + '-photo-1-first-auto-chosen', card);
  // the panel: the first photo is "Your snake's photo"
  await card.locator('.photo-btn-open').click({ force: true }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const s = document.getElementById('ps-sheet'); return s.classList.contains('open') && !!s.querySelector('.ps-ph .ps-chosen') && !s.querySelector('.ps-choose'); }), label + ': Your photos: the one photo says "Your snake\'s photo"');
  // a second photo, added from the panel: the choice stays
  await addViaChooser(p, '#ps-sheet [data-add]', HERO[1]);
  const L2 = await photosOf(p, 'natrix-natrix');
  ok(L2.length === 2 && L2[0] === L1[0], label + ': a second photo goes after it - the chosen one stays first');
  ok(await p.evaluate(() => { const s = document.getElementById('ps-sheet'); const ph = s.querySelectorAll('.ps-ph'); return ph.length === 2 && !!ph[0].querySelector('.ps-chosen') && !!ph[1].querySelector('.ps-choose'); }), label + ': the panel: first is the snake\'s photo, the second has Choose photo');
  await shot(p, label + '-photo-2-panel-two');
  // manual choice wins
  await p.click('#ps-sheet .ps-choose[data-choose="1"]'); await p.waitForTimeout(1500);
  const L3 = await photosOf(p, 'natrix-natrix');
  ok(L3[0] === L2[1] && L3[1] === L2[0] && await cardShowsOwn(p, 'natrix-natrix'), label + ': Choose photo on the second one: it becomes the snake\'s photo');
  ok(!(await p.evaluate(() => document.getElementById('ps-sheet').classList.contains('open'))), label + ': choosing closes the panel (as before)');
  await p.evaluate(() => { const u = document.querySelector('.sl-undo'); if (u) u.hidden = true; });
  // a third photo does not undo the choice
  await card.scrollIntoViewIfNeeded(); await card.locator('.photo-btn-open').click({ force: true }); await p.waitForTimeout(600);
  await addViaChooser(p, '#ps-sheet [data-add]', HERO[2]);
  const L4 = await photosOf(p, 'natrix-natrix');
  ok(L4.length === 3 && L4[0] === L3[0], label + ': a third photo added later keeps your choice');
  // the Camera's photo doesn't take the chosen one's place either
  await p.evaluate(() => window.SL_keepSighting('natrix-natrix', JSON.parse(localStorage.getItem('sl-sighting-photos:natrix-natrix'))[2], 'Test'));
  await p.waitForTimeout(400);
  const L5 = await photosOf(p, 'natrix-natrix');
  ok(L5.length === 4 && L5[0] === L3[0], label + ': a photo kept from the Camera goes second, the chosen one stays first');
  // deleting the chosen photo: the next one takes over, still chosen
  await p.evaluate(() => { const s = document.getElementById('ps-sheet'); if (!s.classList.contains('open')) window.SL_showPhotosFor('natrix-natrix'); });
  if (!(await p.evaluate(() => document.getElementById('ps-sheet').classList.contains('open')))) { await card.scrollIntoViewIfNeeded(); await card.locator('.photo-btn-open').click({ force: true }); await p.waitForTimeout(600); }
  await p.click('#ps-sheet .ps-x[data-del="0"]'); await p.waitForTimeout(800);
  const L6 = await photosOf(p, 'natrix-natrix');
  ok(L6.length === 3 && L6[0] === L5[1] && await p.evaluate(() => window.SL_photoChosen('natrix-natrix')) && await cardShowsOwn(p, 'natrix-natrix'), label + ': removing the chosen photo: your next photo becomes the snake\'s photo');
  ok(await p.evaluate(() => !!document.querySelector('#ps-sheet .ps-ph .ps-chosen')), label + ': ...and the panel marks it as the snake\'s photo');
  // remove them all: back to SnakeList's photo
  for (let i = 0; i < 3; i++) { if (!(await p.evaluate(() => document.getElementById('ps-sheet').classList.contains('open')))) break; await p.click('#ps-sheet .ps-x[data-del="0"]'); await p.waitForTimeout(700); }
  await p.waitForTimeout(500);
  ok((await photosOf(p, 'natrix-natrix')).length === 0 && !(await cardShowsOwn(p, 'natrix-natrix')) && !(await p.evaluate(() => window.SL_photoChosen('natrix-natrix'))), label + ': none left: the card shows SnakeList\'s photo again');
  await p.evaluate(() => { const u = document.querySelector('.sl-undo'); if (u) u.hidden = true; });
  // adding one again: it is chosen again
  await card.scrollIntoViewIfNeeded();
  await addViaChooser(p, '#grid .card[data-id="natrix-natrix"] .photo-btn', HERO[3]);
  ok(await cardShowsOwn(p, 'natrix-natrix'), label + ': adding a photo again: chosen again');
  // reload: kept
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => window.SL_photoChosen('natrix-natrix') && window.SL_photoChosen('vipera-berus')), label + ': after a reload: both snakes keep their chosen photos');
  ok(p.errs.length === 0, label + ': no page errors (photos) ' + JSON.stringify(p.errs.slice(0, 3)));
  await ctx.close();
}

async function arrowState(p) {
  return p.evaluate(() => {
    const d = document.getElementById('sl-map-down'), cp = document.getElementById('country-panel');
    const r = d && !d.hidden ? d.getBoundingClientRect() : null, cr = cp.getBoundingClientRect();
    return { sheet: cp.classList.contains('slm-sheet'), away: cp.classList.contains('slm-away'), shown: !!r && r.width > 0 && getComputedStyle(d).display !== 'none', rect: r && { l: r.left, t: r.top, r: r.right, b: r.bottom }, cpTop: cr.top, cpOpen: !cp.hidden, ih: innerHeight, sy: scrollY, cw: document.body.getBoundingClientRect().width + 2 * document.body.getBoundingClientRect().left, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 2 };
  });
}
// the arrow over a map button / back to top / another floating button?
const overlaps = (p) => p.evaluate(() => {
  const d = document.getElementById('sl-map-down'); if (!d || d.hidden) return [];
  const a = d.getBoundingClientRect(), out = [];
  document.querySelectorAll('#globe-stage button, #globe-btns button, #sl-top, .globe-zoom button, .sg-acts button, .map-tools button').forEach((el) => {
    if (!el.offsetParent || el === d) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    if (r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) out.push(el.id || el.className);
  });
  return out;
});

async function arrowTests(b, label, vp, dark) {
  const { ctx, p, phone } = await open(b, vp, { q: '?tab=map', dark });
  console.log('--- ' + label + ': the down arrow on the Map');
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }); await p.waitForTimeout(800);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(500);
  ok(!(await arrowState(p)).shown, label + ': no panel open: no arrow');
  ok(await p.evaluate(() => { const d = document.getElementById('sl-map-down'); return !!d && d.getAttribute('aria-label') === 'Go down to the panel below the map' && !d.hasAttribute('title') && d.tagName === 'BUTTON'; }), label + ': a real button with an aria-label and no hover tooltip');
  await shot(p, label + '-map-0-before');
  // open Brazil's panel (search + Enter, as a visitor would)
  await p.fill('#heat-search', 'Brazil'); await p.waitForTimeout(1200); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
  let s = await arrowState(p);
  await shot(p, label + '-map-1-panel-opened');
  const below = s.cpOpen && s.cpTop > s.ih - 90;
  if (!below) {
    ok(!s.shown, label + ': the panel\'s top is already on the screen (' + Math.round(s.cpTop) + ' of ' + s.ih + '): no arrow');
  } else {
    ok(s.shown, label + ': Brazil\'s panel opened below the screen (top ' + Math.round(s.cpTop) + ', screen ' + s.ih + '): the arrow shows');
    const st = await p.evaluate(() => { const d = getComputedStyle(document.getElementById('sl-map-down')); return { bg: d.backgroundColor, br: d.borderRadius, w: d.width }; });
    ok(st.bg === 'rgb(58, 143, 60)' && st.br === '50%' && st.w === '48px', label + ': back to top\'s round green look (' + JSON.stringify(st) + ')');
    ok(s.rect.b <= s.ih && s.rect.t >= 0 && Math.abs((s.rect.l + s.rect.r) / 2 - s.cw / 2) < 2, label + ': at the bottom in the middle, on the screen ' + JSON.stringify([s.rect, s.cw, s.ih]));
    const ov = await overlaps(p); ok(ov.length === 0, label + ': not over any map button or back to top (' + ov.join(',') + ')');
    await shot(p, label + '-map-1-arrow');
    await p.click('#sl-map-down'); await p.waitForTimeout(1400);
    s = await arrowState(p);
    // (p23: on a phone held upright the panel is a bottom sheet over the map - the tap goes to the map, and the sheet shows)
    if (s.sheet) ok(!s.away && s.cpTop > 0 && s.cpTop < s.ih - 90, label + ': a tap glides to the map, and the panel is back as its bottom sheet (top at ' + Math.round(s.cpTop) + 'px)');
    else ok(s.cpTop >= -2 && (s.cpTop <= 40 || (s.end && s.cpTop < s.ih - 90)), label + ': a tap glides to the top of the panel (its top now at ' + Math.round(s.cpTop) + 'px' + (s.end ? ', the page\'s end' : '') + ')');
    ok(!s.shown, label + ': ...and the arrow goes');
    await shot(p, label + '-map-2-after-tap');
    // back up: it comes back; from the keyboard it goes on into the panel
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
    ok((await arrowState(p)).shown, label + ': scrolled back up: the arrow is back');
    if (!phone) {
      await p.focus('#sl-map-down'); await p.keyboard.press('Enter'); await p.waitForTimeout(1300);
      s = await arrowState(p);
      ok(s.cpTop >= -2 && (s.cpTop <= 40 || (s.end && s.cpTop < s.ih - 90)) && await p.evaluate(() => !!document.activeElement.closest('#country-panel')), label + ': keyboard: Enter goes down and focus moves into the panel');
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
    }
    // full screen: the panels are on the map there - no arrow
    await p.click('#globe-full'); await p.waitForTimeout(900);
    ok(!(await arrowState(p)).shown, label + ': full-screen map: no arrow');
    await shot(p, label + '-map-3-fullscreen');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    if (await p.evaluate(() => document.body.classList.contains('map-full'))) { await p.click('#globe-full'); await p.waitForTimeout(600); }
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
    // close the panel: the arrow goes
    await p.evaluate(() => document.getElementById('cp-close').click()); await p.waitForTimeout(700);
    s = await arrowState(p);
    ok(!s.cpOpen && !s.shown, label + ': panel closed: no arrow');
  }
  // phone: the Heatmap's panel docks under the map
  if (vp.width <= 640) {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.evaluate(() => document.getElementById('hm-toggle').click()); await p.waitForTimeout(1200);
    const hm = await p.evaluate(() => { const e = document.getElementById('hm-panel'); const r = e.getBoundingClientRect(); return { docked: e.classList.contains('docked'), top: r.top, open: !e.hidden && !!e.offsetParent }; });
    if (hm.open && hm.docked && hm.top > vp.height - 90) {
      ok((await arrowState(p)).shown, label + ': the Heatmap panel opened under the map: the arrow shows');
      await shot(p, label + '-map-4-heatmap-arrow');
      await p.click('#sl-map-down'); await p.waitForTimeout(1400);
      const t = await p.evaluate(() => document.getElementById('hm-panel').getBoundingClientRect().top), end = await p.evaluate(() => scrollY >= document.documentElement.scrollHeight - innerHeight - 2);
      ok(t >= -2 && (t <= 40 || (end && t < vp.height - 90)) && !(await arrowState(p)).shown, label + ': a tap goes to the Heatmap panel\'s top (' + Math.round(t) + ') and the arrow goes');
    } else console.log('(skip) heatmap panel not below the screen here ' + JSON.stringify(hm));
    await p.evaluate(() => document.getElementById('hm-toggle').click()); await p.waitForTimeout(500);
  }
  // another tab: never
  await p.evaluate(() => document.getElementById('tab-guide').click()); await p.waitForTimeout(600);
  ok(!(await arrowState(p)).shown, label + ': on the checklist: no arrow');
  ok(p.errs.length === 0, label + ': no page errors (map) ' + JSON.stringify(p.errs.slice(0, 3)));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const only = process.env.ONLY;
  if (!only || only === 'photo') {
    await photoTests(b, 'desktop', { width: 1280, height: 900 });
    await photoTests(b, 'phone', { width: 390, height: 844 });
  }
  if (!only || only === 'map') {
    await arrowTests(b, 'desktop', { width: 1280, height: 900 });
    await arrowTests(b, 'desktop-dark', { width: 1280, height: 900 }, true);
    await arrowTests(b, 'ipad', { width: 820, height: 1180 });
    await arrowTests(b, 'ipad-landscape', { width: 1180, height: 820 });
    await arrowTests(b, 'phone', { width: 390, height: 844 });
    await arrowTests(b, 'phone-landscape', { width: 844, height: 390 });
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
