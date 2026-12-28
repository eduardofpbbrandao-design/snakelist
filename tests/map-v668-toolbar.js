// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-v668-toolbar.js [screenshot-dir]
// v6.68 (Eduardo, 6 Dec 2026):
//  - the map toolbar redesign: what colours the map is ONE segmented choice (Plain / Species Heatmap / Habitats, one on at a
//    time), Sightings a switch beside it, no group captions, no "My lists" twin of Filters; a phone gets the choice across the
//    width and one row of tools that fits 390px and 360px without scrolling sideways;
//  - Species heatmap borders: a light line in a thin dark edge, visible on the dark greens (it used to vanish there);
//  - Bookmarks: two tabs (Map, Checklist); "Choose to delete" now says "Delete"; a checklist (search + filters + sort) is
//    saved and opened again; the home screen's Bookmarks opens the Checklist tab; going to the map from the panel shows
//    "Your bookmarks are here" once;
//  - no browser autofill on the map's (and filters') boxes;
//  - the home screen's corner Bookmarks button never sits over the search box.
//    (v7.04: Eduardo asked for the corner button to stay put and look the same while scrolling, so it no
//    longer hides when the search box scrolls under it; it must still never cover where you type -
//    the left 60% of the search box.)
// Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
async function open(browser, opts) {
  const ctx = await browser.newContext(opts.phone ? { ...devices['iPhone 13'], viewport: { width: opts.w || 390, height: 844 } } : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(o => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-clip-at', String(Date.now()));
    if (o.theme) localStorage.setItem('sl-theme', o.theme);
  }, opts);
  await p.goto(BASE + 'index.html' + (opts.home ? '' : '?tab=map'), { waitUntil: 'load', timeout: 120000 });
  if (!opts.home) await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  return { ctx, p, errs };
}
const pressed = (p, id) => p.evaluate(i => { const b = document.getElementById(i); return b ? b.getAttribute('aria-pressed') : null; }, id);
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/v668-' + n + '.jpg', type: 'jpeg', quality: 70 }); };

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

  // ---- 1. the toolbar on a computer
  {
    const { ctx, p, errs } = await open(browser, {});
    await p.evaluate(() => document.getElementById('mx-bar').scrollIntoView({ block: 'center' }));
    const L = await p.evaluate(() => {
      const bar = document.getElementById('mx-bar'), seg = bar.querySelector('.mx-seg'), r = bar.getBoundingClientRect(), st = document.getElementById('globe-stage').getBoundingClientRect();
      const vis = e => e.offsetParent !== null && getComputedStyle(e).display !== 'none';
      return { seg: seg ? [...seg.querySelectorAll('.mx-b')].map(b => b.id) : null, h: r.height, above: r.bottom <= st.top + 1,
        caps: [...bar.querySelectorAll('.mx-cap')].filter(vis).length, mine: !!document.getElementById('mx-mine') && vis(document.getElementById('mx-mine')),
        sw: document.getElementById('sg-toggle').classList.contains('mx-sw'), tops: [...bar.querySelectorAll('.mx-b')].filter(vis).map(b => Math.round(b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2)) };
    });
    // (v6.79, Eduardo: "make the sighting button switch in map not have a SWITCH" / "make it a tab": Sightings is the 4th tab)
    ok(L.seg && L.seg.join() === 'mx-plain,hm-toggle,hab-toggle,sg-toggle', 'one segmented choice: Plain | Species Heatmap | Habitats | Sightings (' + L.seg + ')');
    ok(!L.sw, 'Sightings has no on/off switch any more');
    ok(L.h <= 56 && L.above, 'the bar is one slim row above the map (' + L.h + 'px), not over it');
    ok(L.caps === 0 && !L.mine, 'no group captions and no second "My lists" button');
    ok(Math.max(...L.tops) - Math.min(...L.tops) <= 2, 'every tool is on one centre line');
    ok(await pressed(p, 'mx-plain') === 'true', 'Plain is the one chosen at the start');
    await shot(p, 'desktop-bar');
    await p.click('#hm-toggle'); await p.waitForTimeout(1200);
    ok(await pressed(p, 'hm-toggle') === 'true' && await pressed(p, 'mx-plain') === 'false', 'Species Heatmap chosen: it is the one filled, Plain is not');
    const fill = await p.evaluate(() => [getComputedStyle(document.getElementById('hm-toggle')).backgroundColor, getComputedStyle(document.getElementById('hab-toggle')).backgroundColor]);
    ok(fill[0] === 'rgb(63, 125, 67)' && fill[1] !== fill[0], 'filled with the SnakeList green #3f7d43 (' + fill[0] + ')');
    // ---- 2. heatmap borders: light lines between the dark greens
    const light = await p.evaluate(() => {
      const c = document.getElementById('globe'), g = c.getContext('2d'), b = window.SL_MAP_BOX(), k = c.width / c.getBoundingClientRect().width;
      const X = lon => (b[0] + (lon + 180) / 360 * b[2]) * k, Y = lat => (b[1] + (90 - lat) / 180 * b[3]) * k;
      const x0 = Math.round(X(10)), y0 = Math.round(Y(10)), w = Math.round(X(40) - X(10)), h = Math.round(Y(-30) - Y(10)); // central Africa
      const d = g.getImageData(x0, y0, w, h).data; let lightN = 0, darkN = 0;
      for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; if (l > 190) lightN++; else if (l < 110) darkN++; }
      return { light: lightN / (d.length / 4), dark: darkN / (d.length / 4) };
    });
    ok(light.light > 0.01 && light.dark > 0.3, 'heatmap: clear light border lines across the dark greens of Africa (' + (light.light * 100).toFixed(1) + '% light pixels)');
    await shot(p, 'desktop-heat');
    await p.click('#hab-toggle'); await p.waitForTimeout(1000);
    ok(await pressed(p, 'hab-toggle') === 'true' && await pressed(p, 'hm-toggle') === 'false', 'Habitats chosen: the heatmap goes (one at a time)');
    await p.click('#sg-toggle'); await p.waitForTimeout(800);
    ok(await pressed(p, 'sg-toggle') === 'true' && await pressed(p, 'hab-toggle') === 'false', 'Sightings tab: the habitats go (one tab at a time, v6.79)');
    await p.click('#mx-plain'); await p.waitForTimeout(800);
    ok(await pressed(p, 'mx-plain') === 'true' && await pressed(p, 'hab-toggle') === 'false' && await pressed(p, 'sg-toggle') === 'false', 'Plain: the colours and the sightings go');
    // ---- 5. autofill
    await p.click('#mf-toggle'); await p.waitForTimeout(500);
    const af = await p.evaluate(() => [...document.querySelectorAll('#heat-panel input[type=text], #heat-panel input[type=search], #heat-panel input:not([type])')].map(i => (i.id || i.className) + ':' + i.getAttribute('autocomplete') + ':' + i.getAttribute('data-lpignore')));
    ok(af.length >= 4 && af.every(s => /:sl-search:true$/.test(s)), 'every map box tells the browser not to autofill it (' + af.length + ' boxes)');
    ok(await p.evaluate(() => { const c = document.getElementById('city-search'); return !!c && c.getAttribute('autocomplete') === 'sl-search' && !/city/i.test(c.getAttribute('name') || ''); }), 'the Location filter\'s "Add a city" box too (no "city" in its name)');
    ok(await p.evaluate(() => { const s = document.getElementById('signin-email'); return !s || s.getAttribute('autocomplete') === 'email'; }), 'real sign-in boxes keep their own autofill');
    ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }

  // ---- 1b. the phone toolbar (390 and 360 wide)
  for (const w of [390, 360]) {
    const { ctx, p, errs } = await open(browser, { phone: true, w });
    await p.evaluate(() => document.getElementById('mx-bar').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(400);
    const L = await p.evaluate(() => {
      const bar = document.getElementById('mx-bar'), br = bar.getBoundingClientRect();
      const bs = [...bar.querySelectorAll('.mx-b')].filter(b => b.offsetParent !== null).map(b => { const r = b.getBoundingClientRect(); return { id: b.id, l: r.left, r: r.right, w: r.width, h: r.height, seg: b.classList.contains('mx-segb') }; });
      return { bs, br: [br.left, br.right, br.height], sx: document.documentElement.scrollWidth, vw: innerWidth, scroll: bar.querySelector('.mx-in').scrollWidth - bar.querySelector('.mx-in').clientWidth };
    });
    ok(L.sx <= L.vw && L.scroll <= 1, w + 'px: no sideways scroll, on the page or in the bar');
    ok(L.bs.every(b => b.l >= L.br[0] - 1 && b.r <= L.br[1] + 1), w + 'px: every tool fully inside the bar (' + L.bs.length + ')');
    ok(L.bs.filter(b => !b.seg).every(b => b.h >= 44 && b.w >= 30) && L.bs.filter(b => b.seg).every(b => b.h >= 30), w + 'px: comfortable to tap (tools ' + Math.min(...L.bs.filter(b => !b.seg).map(b => Math.round(b.w))) + 'px wide at least, 44px+ high)');
    // (P18 polish2: the tools' words are 11.5 px now - they were 9.5-10 px - so under a 420 px bar they sit in two rows, 4 + 3)
    ok(L.br[2] <= (L.br[1] - L.br[0] <= 420 ? 165 : 112), w + 'px: the bar takes ' + Math.round(L.br[2]) + 'px of height');
    const labels = await p.evaluate(() => ['layers-btn', 'globe-full', 'globe-bm', 'nm-toggle'].map(id => getComputedStyle(document.getElementById(id), '::after').content));
    ok(labels.every(c => c && c !== 'none' && c !== 'normal'), w + 'px: icons have their words (' + labels.join(', ') + ')');
    await shot(p, 'phone-' + w + '-bar');
    await p.click('#globe-full'); await p.waitForTimeout(800);
    const fs = await p.evaluate(() => { const b = document.getElementById('globe-full').getBoundingClientRect(); return b.width > 0 && b.right <= innerWidth && b.left >= 0; });
    ok(fs, w + 'px: in full screen the exit button can be reached without scrolling');
    await p.click('#globe-full'); await p.waitForTimeout(500);
    ok(errs.length === 0, w + 'px: no page errors');
    await ctx.close();
  }

  // ---- 3. bookmarks: tabs, Delete, checklist bookmarks
  {
    const { ctx, p, errs } = await open(browser, {});
    await p.click('#globe-bm'); await p.waitForTimeout(400);
    let T = await p.evaluate(() => ({ tabs: [...document.querySelectorAll('#bm-sheet [role=tab]')].map(t => t.textContent.trim() + ':' + t.getAttribute('aria-selected')), pick: document.getElementById('bm-pick').textContent }));
    ok(T.tabs.join() === 'Map:true,Checklist:false', 'the map\'s Bookmarks opens on the Map tab (' + T.tabs + ')');
    await p.click('#bm-add'); await p.waitForTimeout(500);
    T = await p.evaluate(() => ({ pick: document.getElementById('bm-pick'), n: JSON.parse(localStorage.getItem('sl-map-bookmarks') || '[]').length })).catch(() => null);
    const pickTxt = await p.evaluate(() => document.getElementById('bm-pick').textContent.trim());
    ok(pickTxt === 'Delete', 'the button that was "Choose to delete" says "Delete" (' + pickTxt + ')');
    await p.click('#bm-pick'); await p.waitForTimeout(200);
    await p.click('#bm-list .bm-item >> nth=0'); await p.click('#bm-del'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !localStorage.getItem('sl-map-bookmarks') && /Deleted/.test(document.getElementById('bm-note').textContent)), 'Delete, pick it, Delete 1: gone, with Undo');
    await p.click('#bm-undo'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-map-bookmarks') || '[]').length === 1), 'Undo puts it back (same storage, same format)');
    await p.click('#bm-tab-ck'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.getElementById('bm-tab-ck').getAttribute('aria-selected') === 'true' && /Go to the Checklist to add one/.test(document.getElementById('bm-add').textContent) && /No bookmarks yet/.test(document.getElementById('bm-list').textContent)), 'Checklist tab (on the map): its own empty list and "Go to the Checklist to add one" (v6.79)');
    await p.keyboard.press('Escape');
    ok(errs.length === 0, 'no page errors');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(browser, { home: true });
    await p.evaluate(() => { const g = document.getElementById('tab-guide'); if (g && !g.classList.contains('active')) g.click(); });
    await p.waitForTimeout(500);
    await p.fill('#search', 'viper'); await p.waitForTimeout(900);
    const sortSel = await p.evaluate(() => { const s = document.getElementById('sl-sort'); if (!s) return false; s.value = 'name-za'; s.dispatchEvent(new Event('change')); return true; });
    await p.waitForTimeout(600);
    const count0 = await p.evaluate(() => (document.querySelector('.result-count') || {}).textContent || '');
    await p.click('#bm-home'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.getElementById('bm-tab-ck').getAttribute('aria-selected') === 'true'), 'the home screen\'s Bookmarks opens on the Checklist tab');
    await shot(p, 'home-ck-empty');
    await p.click('#bm-add'); await p.waitForTimeout(500);
    const S = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ck-bookmarks') || '[]'));
    ok(S.length === 1 && S[0].f.query === 'viper' && (!sortSel || S[0].f.sort === 'name-za') && /viper/.test(S[0].name), 'Bookmark this checklist: saved the search and the sort ("' + (S[0] && S[0].name) + '", ' + (S[0] && S[0].n) + ' species)');
    await shot(p, 'home-ck-saved');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.fill('#search', ''); await p.waitForTimeout(800);
    await p.evaluate(() => { const s = document.getElementById('sl-sort'); s.value = 'default'; s.dispatchEvent(new Event('change')); });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#bm-home'); await p.waitForTimeout(300);
    await p.click('#bm-list .bm-item >> nth=0'); await p.waitForTimeout(1200);
    const R = await p.evaluate(() => ({ q: document.getElementById('search').value, sort: window.SL_SORT(), open: document.getElementById('bm-sheet').classList.contains('open'), count: (document.querySelector('.result-count') || {}).textContent || '' }));
    ok(!R.open && R.q === 'viper' && (!sortSel || R.sort === 'name-za') && R.count === count0, 'tapping it brings the checklist back: search "' + R.q + '", sort ' + R.sort + ', "' + R.count.slice(0, 40) + '"');
    // ---- 4. the hint, once
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#bm-home'); await p.waitForTimeout(300);
    await p.click('#bm-tab-map'); await p.waitForTimeout(200);
    await p.click('#bm-add'); // "Open the map to add one"
    await p.waitForFunction(() => document.getElementById('bm-hint'), null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(600);
    const H = await p.evaluate(() => { const h = document.getElementById('bm-hint'), b = document.getElementById('globe-bm'); if (!h) return null; const r = h.getBoundingClientRect(), q = b.getBoundingClientRect();
      return { txt: h.textContent, below: r.top >= q.bottom && r.top - q.bottom < 30, near: Math.abs((r.left + r.right) / 2 - (q.left + q.right) / 2) < 140 || (r.left <= q.left + q.width / 2 && r.right >= q.left + q.width / 2), lit: b.classList.contains('bm-hinted') }; });
    ok(H && /Your bookmarks are here/.test(H.txt) && H.below && H.near && H.lit, 'on the map: "Your bookmarks are here" points at the Bookmarks button');
    await shot(p, 'hint');
    await p.click('#bm-hint button'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('bm-hint') && localStorage.getItem('sl-bm-hint-done') === '1'), 'Got it: the hint goes and is remembered');
    await p.evaluate(() => document.getElementById('tab-guide').click()); await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#bm-home'); await p.waitForTimeout(300); await p.click('#bm-tab-map'); await p.click('#bm-add');
    await p.waitForTimeout(3000);
    ok(await p.evaluate(() => !document.getElementById('bm-hint')), 'the next time: no hint again');
    ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }

  // ---- 6. the corner Bookmarks button never covers the checklist's search
  for (const phone of [true, false]) {
    const { ctx, p } = await open(browser, { home: true, phone });
    const bad = await p.evaluate(async () => {
      const s = document.getElementById('search'), c = document.getElementById('bm-corner'); let n = 0, over = 0;
      for (let y = 0; y < 2600; y += 40) {
        window.scrollTo(0, y); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (!c || c.hidden || getComputedStyle(c).display === 'none') continue; n++;
        const a = c.getBoundingClientRect(), b0 = (s.closest('.search-box') || s).getBoundingClientRect(), b = { left: b0.left, top: b0.top, bottom: b0.bottom, right: b0.left + b0.width * 0.6 }; // v7.04: the typing part
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) over++;
      }
      return { n, over };
    });
    ok(bad.over === 0, (phone ? 'phone' : 'desktop') + ': the corner Bookmarks button never sits over the search box (' + bad.n + ' positions with it showing)');
    await ctx.close();
  }

  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
