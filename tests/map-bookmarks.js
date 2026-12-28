// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-bookmarks.js [screenshot-dir]
// G22 (Eduardo, 5 Dec 2026): map bookmarks. A Bookmarks button in the map's column of buttons opens a panel: "Bookmark this
// view" saves where the map is (the spot, the zoom, what was picked, the map style and the Heatmap/Sightings layers) with
// the place's name and a small picture of the map there; a bookmark tapped flies the map back there (one Undo step);
// "Choose to delete" picks several, Delete, then Undo puts them back. At most 12. The same panel opens from the home
// screen - a Bookmarks button where the home starts and a small one in the top-right corner once that has scrolled away -
// and going to one opens the map; saving goes through the map. Kept per account ("sl-map-bookmarks": put away with the
// account on a switch, synced with it like the favourites) and read again when a sync brings another device's list.
// Desktop light (keyboard too), then a phone in dark mode. Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
async function open(phone, theme, home) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(th => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-theme', th);
  }, theme);
  await p.goto(BASE + 'index.html' + (home ? '' : '?tab=map'), { waitUntil: 'load', timeout: 120000 });
  if (!home) await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), theme);
  await p.waitForTimeout(1200);
  return { browser, ctx, p, errs };
}
const xyOf = (p, lon, lat) => p.evaluate(([lon, lat]) => {
  const c = document.getElementById('globe'), r = c.getBoundingClientRect(), b = window.SL_MAP_BOX();
  return [r.left + b[0] + (lon + 180) / 360 * b[2], r.top + b[1] + (90 - lat) / 180 * b[3]];
}, [lon, lat]);
// (H5: the map's toolbar sits above the map now, so the map starts lower on the page - a spot below the window is scrolled to first)
async function tapLL(p, lon, lat) { let xy = await xyOf(p, lon, lat); const vh = await p.evaluate(() => innerHeight); if (xy[1] > vh - 20) { await p.evaluate(dy => window.scrollBy(0, dy), Math.ceil(xy[1] - vh / 2)); await p.waitForTimeout(400); xy = await xyOf(p, lon, lat); } await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(1500); }
const saved = p => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('sl-map-bookmarks') || '[]'); } catch (e) { return null; } });
const sheetOpen = p => p.evaluate(() => document.getElementById('bm-sheet').classList.contains('open'));
const names = p => p.evaluate(() => [...document.querySelectorAll('#bm-list .bm-item .bm-name')].map(e => e.textContent));
const centre = p => p.evaluate(() => { const v = window.SL_MAP_VIEW(); return [(v.w + v.e) / 2, (v.s + v.n) / 2, v.e - v.w]; });
const title = p => p.evaluate(() => document.getElementById('country-panel').hidden ? null : document.getElementById('cp-title').textContent);

async function run(phone, theme) {
  const tag = (phone ? 'phone-' : 'desktop-') + theme;
  console.log('--- ' + tag);
  let { browser, ctx, p, errs } = await open(phone, theme);
  const shot = async (n, full) => { if (!SHOTS) return; await p.waitForTimeout(400); await p.screenshot({ path: SHOTS + '/bm-' + n + '-' + tag + '.png', fullPage: !!full }); };
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());

  // ---- the map's button
  const btn = await p.evaluate(() => {
    // H5 (map redesign): the button moved from the column of round buttons on the map to the map's toolbar, group My wildlife
    const b = document.getElementById('globe-bm'), g = b && b.closest('#mx-bar .mx-g'), bar = document.getElementById('mx-bar');
    if (!b) return null;
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // (on a phone the toolbar's row scrolls sideways: bring it into the row first)
    // (P18 polish2: the map's top is read after that scroll - on a phone the toolbar can wrap to two rows, and the scroll moves the page)
    const r = b.getBoundingClientRect(), br = bar.getBoundingClientRect(), st = document.getElementById('globe-stage').getBoundingClientRect();
    return { inCol: !!g && g.getAttribute('data-g') === 'mine', label: b.getAttribute('aria-label'), pop: b.getAttribute('aria-haspopup'), title: b.hasAttribute('title'),
      inside: r.left >= br.left - 1 && r.right <= br.right + 1 && (bar.parentNode.id === 'globe-stage' || br.bottom <= st.top + 1), w: r.width, h: r.height };
  });
  ok(btn && btn.inCol && btn.inside, 'a Bookmarks button in the map\'s toolbar (My wildlife), above the map - not over it');
  ok(btn && /Bookmarks/.test(btn.label) && btn.pop === 'dialog' && !btn.title, 'it has a spoken name ("' + (btn && btn.label) + '"), says it opens a panel, and no hover tooltip');
  ok(btn && btn.w >= 28 && btn.h >= 28, 'big enough to tap (' + (btn && btn.w) + 'x' + (btn && btn.h) + ')');
  await p.click('#globe-bm'); await p.waitForTimeout(400);
  ok(await sheetOpen(p), 'it opens the Bookmarks panel');
  ok(await p.evaluate(() => { const s = document.getElementById('bm-sheet'); return s.getAttribute('role') === 'dialog' && s.getAttribute('aria-modal') === 'true' && !!document.getElementById(s.getAttribute('aria-labelledby')) && s.contains(document.activeElement); }), 'a dialog with a name, and the keyboard is in it');
  ok(await p.evaluate(() => /No bookmarks yet/.test(document.getElementById('bm-list').textContent) && /Bookmark this view/.test(document.getElementById('bm-add').textContent) && document.getElementById('bm-pick').hidden), 'empty: it says how to add one; "Bookmark this view"; nothing to delete');
  await shot('empty');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(!(await sheetOpen(p)) && await p.evaluate(() => document.activeElement && document.activeElement.id === 'globe-bm'), 'Escape closes it and the keyboard is back on the map\'s Bookmarks button');

  // ---- saving: São Paulo (Brazil's states, one tapped)
  await p.evaluate(() => window.SL_FLY_BOX(-75, -30, -35, 6)); await p.waitForTimeout(1200);
  await tapLL(p, -50, -10);
  await p.click('#see-provinces'); await p.waitForTimeout(2000);
  await tapLL(p, -48.6, -22.4);
  ok(await title(p) === 'São Paulo', 'São Paulo tapped on Brazil\'s states');
  const c1 = await centre(p);
  await p.click('#globe-bm'); await p.waitForTimeout(300);
  await p.click('#bm-add'); await p.waitForTimeout(500);
  let L = await saved(p);
  ok(L.length === 1 && L[0].name === 'São Paulo, Brazil', 'Bookmark this view: saved as "' + (L[0] && L[0].name) + '"');
  ok(L[0] && /^data:image\/jpeg;base64,/.test(L[0].thumb) && L[0].thumb.length < 20000, 'with a small picture of the map there (' + (L[0] && L[0].thumb.length) + ' characters)');
  ok(L[0] && L[0].sel.sel === 'br' && L[0].sel.st === 'br' && L[0].sel.pk === 'São Paulo' && L[0].sel.panel === 'prov', 'and what was picked: Brazil, its states, São Paulo');
  ok(await p.evaluate(() => { const i = document.querySelector('#bm-list .bm-item img'); return !!i && i.naturalWidth > 0 && i.getAttribute('alt') === ''; }), 'the list shows it with its picture');
  ok(await p.evaluate(() => /Saved/.test(document.getElementById('bm-note').textContent)), 'it says it was saved (read out too: role=status)');
  await shot('saved-one');
  await p.click('#bm-close'); await p.waitForTimeout(300);

  // ---- a second one: Europe with the Species heatmap on, nothing picked
  await p.click('#see-provinces'); await p.waitForTimeout(800);
  await p.click('#cp-close'); await p.waitForTimeout(400);
  await p.evaluate(() => window.SL_FLY_BOX(-12, 32, 34, 60)); await p.waitForTimeout(1200);
  await tapLL(p, -25, 45); // (the sea: lets go of Brazil)
  await p.click('#hm-toggle'); await p.waitForTimeout(1500);
  const c2 = await centre(p);
  await p.click('#globe-bm'); await p.waitForTimeout(300);
  await p.click('#bm-add'); await p.waitForTimeout(500);
  L = await saved(p);
  ok(L.length === 2 && /^Near /.test(L[0].name) && L[0].heat === true && !L[0].sel.sel, 'a view of Europe with the heatmap on: "' + (L[0] && L[0].name) + '", newest first, heatmap kept, nothing picked');
  ok(JSON.stringify(await names(p)) === JSON.stringify(L.map(b => b.name)), 'the panel lists them in that order');
  await shot('saved-two');
  await p.click('#bm-close'); await p.waitForTimeout(200);
  await p.click('#hm-toggle'); await p.waitForTimeout(1200);
  await p.evaluate(() => window.SL_FLY_BOX(100, 150, -40, 0)); await p.waitForTimeout(1200);

  // ---- going to one
  await p.click('#globe-bm'); await p.waitForTimeout(300);
  await p.click('#bm-list .bm-item >> nth=1'); await p.waitForTimeout(2200);
  ok(!(await sheetOpen(p)), 'a bookmark tapped: the panel closes');
  ok(await title(p) === 'São Paulo' && (await p.evaluate(() => window.SL_MAP_LAYERS().states)) === 'br', 'and the map is back on São Paulo with Brazil\'s states');
  let c = await centre(p);
  ok(Math.abs(c[0] - c1[0]) < Math.max(2, c1[2] * 0.06) && Math.abs(c[1] - c1[1]) < Math.max(2, c1[2] * 0.06) && Math.abs(c[2] / c1[2] - 1) < 0.15, 'at the same spot and zoom (centre ' + c.slice(0, 2).map(x => x.toFixed(1)) + ' vs ' + c1.slice(0, 2).map(x => x.toFixed(1)) + ', width ' + c[2].toFixed(1) + ' vs ' + c1[2].toFixed(1) + ')');
  ok(await p.evaluate(() => !document.getElementById('map-undo').hidden), 'Undo is there to go back');
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());
  await shot('went-sao-paulo');
  await p.click('#map-undo'); await p.waitForTimeout(1500);
  c = await centre(p);
  ok(c[0] > 95 && c[0] < 155 && !(await p.evaluate(() => window.SL_MAP_LAYERS().states)), 'Undo: back where the map was (Indonesia/Australia), no states');
  await p.click('#globe-bm'); await p.waitForTimeout(300);
  await p.click('#bm-list .bm-item >> nth=0'); await p.waitForTimeout(2200);
  c = await centre(p);
  ok(await p.evaluate(() => document.getElementById('hm-toggle').getAttribute('aria-pressed') === 'true') && Math.abs(c[0] - c2[0]) < 3 && Math.abs(c[1] - c2[1]) < 3, 'the Europe one: the heatmap comes back on, at that spot');
  await p.click('#hm-toggle'); await p.waitForTimeout(1000);

  // ---- choosing which to delete, Undo
  await p.click('#globe-bm'); await p.waitForTimeout(300);
  for (let i = 0; i < 3; i++) { await p.evaluate(() => window.SL_FLY_BOX(-130 + Math.random() * 200, -60 + Math.random() * 200, -30, 50)); await p.waitForTimeout(500); await p.click('#bm-add'); await p.waitForTimeout(300); }
  ok((await saved(p)).length === 5, '5 bookmarks');
  await p.click('#bm-pick'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('bm-list').classList.contains('picking') && !document.getElementById('bm-delbar').hidden && document.getElementById('bm-del').disabled), 'Choose to delete: tap bookmarks to choose (Delete waits for a choice)');
  const before = (await saved(p)).map(b => b.id);
  await p.click('#bm-list .bm-item >> nth=0'); await p.click('#bm-list .bm-item >> nth=2'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelectorAll('#bm-list .bm-item[aria-pressed="true"]').length === 2 && /Delete 2/.test(document.getElementById('bm-del').textContent)), 'two chosen: they are marked (aria-pressed) and the button says Delete 2');
  await shot('choosing');
  await p.click('#bm-del'); await p.waitForTimeout(300);
  let after = (await saved(p)).map(b => b.id);
  ok(after.length === 3 && !after.includes(before[0]) && !after.includes(before[2]), 'Delete 2: just those two go');
  ok(await p.evaluate(() => /Deleted 2 bookmarks/.test(document.getElementById('bm-note').textContent) && !!document.getElementById('bm-undo')), 'it says so, with Undo');
  await shot('deleted');
  await p.click('#bm-undo'); await p.waitForTimeout(300);
  ok(JSON.stringify((await saved(p)).map(b => b.id)) === JSON.stringify(before), 'Undo puts them back where they were');
  await p.click('#bm-pick'); await p.click('#bm-list .bm-item >> nth=0'); await p.click('#bm-del-cancel'); await p.waitForTimeout(200);
  ok((await saved(p)).length === 5 && !(await p.evaluate(() => document.getElementById('bm-list').classList.contains('picking'))), 'Cancel deletes nothing');

  // ---- at most 12
  for (let i = 0; i < 8; i++) { await p.click('#bm-add').catch(() => {}); await p.waitForTimeout(150); }
  ok((await saved(p)).length === 12 && await p.evaluate(() => document.getElementById('bm-add').disabled && /12 bookmarks is the most/.test(document.getElementById('bm-note').textContent)), 'at most 12: then the button waits and it says to delete one first');
  ok(JSON.stringify(await saved(p)).length < 200000, 'all 12 fit what the account sync carries (' + JSON.stringify(await saved(p)).length + ' characters)');
  // keyboard: Tab stays inside the panel
  let inside = true; for (let i = 0; i < 20; i++) { await p.keyboard.press('Tab'); inside = inside && await p.evaluate(() => document.getElementById('bm-sheet').contains(document.activeElement)); }
  ok(inside, 'Tab goes round the panel\'s buttons without leaving it');
  // another device's list arrives (the account's sync): read again
  await p.evaluate(() => { const all = JSON.parse(localStorage.getItem('sl-map-bookmarks')), a = [all[0], all.find(b => /^São Paulo/.test(b.name))]; localStorage.setItem('sl-map-bookmarks', JSON.stringify(a)); window.dispatchEvent(new Event('sl-kv-synced')); });
  await p.waitForTimeout(200);
  ok((await names(p)).length === 2, 'a sync with another device: the open panel shows the list it brought');
  await p.click('#bm-close');

  // ---- kept per account like the other lists
  const src = await (await ctx.request.get(BASE + 'index.html')).text();
  ok(/var ACCT_KEYS = \[[^\]]*"sl-map-bookmarks"/.test(src) && /KV\.push\("sl-map-bookmarks"\)/.test(src), 'stored per account ("sl-map-bookmarks" put away with the account on a switch) and synced with it (KV)');
  await p.reload({ waitUntil: 'load', timeout: 120000 });
  // (after a reload the map starts only once it is on screen - the same on the live site - so it is scrolled to)
  await p.evaluate(() => { const s = document.getElementById('globe-stage'); if (s) s.scrollIntoView(); }); await p.waitForTimeout(1500);
  await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), theme);
  ok((await saved(p)).length === 2, 'still there after a reload');

  // ---- the home screen
  await p.click('#tab-guide'); await p.waitForTimeout(800);
  await p.evaluate(() => { const h = document.getElementById('bm-home'); h.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(500);
  const hb = await p.evaluate(() => { const b = document.getElementById('bm-home'); const r = b.getBoundingClientRect(); return { vis: r.width > 30 && r.height > 20 && !!b.offsetParent, text: b.textContent.trim(), inHeader: !!b.closest('.sl-header'), title: b.hasAttribute('title') }; });
  ok(hb.vis && hb.text === 'Bookmarks' && hb.inHeader && !hb.title, 'home: a "Bookmarks" button where the home starts (in its header)');
  ok(await p.evaluate(() => document.getElementById('bm-corner').hidden), 'the small corner one waits while that one is on screen');
  await shot('home-start');
  await p.evaluate(() => window.scrollTo(0, document.getElementById('bm-home').getBoundingClientRect().top + scrollY + 2500)); await p.waitForTimeout(900);
  const cb = await p.evaluate(() => { const b = document.getElementById('bm-corner'); const r = b.getBoundingClientRect(); return { vis: !b.hidden && r.width > 30, right: innerWidth - r.right, top: r.top, label: b.getAttribute('aria-label') }; });
  ok(cb.vis && cb.right < 40 && cb.top < 40 && /Bookmarks/.test(cb.label), 'scrolled down the home: a small Bookmarks button in the top-right corner (no need to scroll up)');
  await shot('home-corner');
  await p.click('#bm-corner'); await p.waitForTimeout(400);
  // (v6.68: from the home the panel opens at its Checklist tab; the map's places are one tap away, in the Map tab)
  ok(await p.evaluate(() => document.getElementById('bm-tab-ck').getAttribute('aria-selected') === 'true'), 'from the home it opens at the Checklist tab');
  await p.click('#bm-tab-map'); await p.waitForTimeout(300);
  ok(await sheetOpen(p) && (await names(p)).length === 2 && /Open the map/.test(await p.evaluate(() => document.getElementById('bm-add').textContent)), 'it opens the same panel, with "Open the map to add one" (saving goes through the map)');
  await shot('home-panel');
  const homeNames = await names(p);
  await p.click('#bm-list .bm-item:has-text("São Paulo")');
  // (after the reload above the map has not started yet: it starts now, then flies there)
  await p.waitForFunction(() => document.getElementById('cp-title') && document.getElementById('cp-title').textContent === 'São Paulo', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.body.classList.contains('tab-map')) && await title(p) === 'São Paulo', 'a bookmark tapped from home: the map opens on it (' + homeNames.join(' / ') + ' -> ' + (await title(p)) + ')');
  ok(await p.evaluate(() => document.getElementById('bm-corner').hidden), 'no corner button on the map (the map has its own)');
  await p.click('#tab-guide'); await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.click('#bm-home'); await p.waitForTimeout(300);
  await p.click('#bm-tab-map'); await p.waitForTimeout(300);
  await p.click('#bm-add'); await p.waitForTimeout(2000);
  // (v6.68: the first time, the "Your bookmarks are here" bubble says it instead of the note)
  ok(await p.evaluate(() => document.body.classList.contains('tab-map') && !document.getElementById('bm-sheet').classList.contains('open') && (!document.getElementById('bm-toast').hidden || !!(document.getElementById('bm-hint') && !document.getElementById('bm-hint').hidden))), '"Open the map to add one": the map opens and a note says how to save');

  // ---- phone: a sheet from the bottom, nothing wider than the screen
  if (phone) {
    await p.click('#globe-bm'); await p.waitForTimeout(500);
    const sh = await p.evaluate(() => { const c = document.querySelector('#bm-sheet .bm-card').getBoundingClientRect(); return { w: c.width, left: c.left, bottom: c.bottom, iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, cols: getComputedStyle(document.getElementById('bm-list')).gridTemplateColumns.split(' ').length }; });
    ok(Math.abs(sh.w - sh.iw) < 2 && Math.abs(sh.bottom - sh.ih) < 2, 'phone: the panel is a sheet across the bottom of the screen (' + Math.round(sh.w) + ' of ' + sh.iw + ' wide)');
    ok(sh.cols === 2 && sh.sw <= sh.iw, 'two pictures a row, nothing wider than the screen');
    await shot('phone-sheet');
    await p.click('#bm-close');
  }
  ok(errs.length === 0, tag + ': no page errors ' + errs.join(' | '));
  await browser.close();
}
(async () => {
  await run(false, 'light');
  await run(true, 'dark');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.error(e); process.exit(1); });
