// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-h5-redesign.js [screenshot-dir]
// H5 / H6 (5 Dec 2026) - the map redesign:
//  - one toolbar fixed to the map's top edge (never over the map) with the groups Explore / Filter / My wildlife / View;
//    only zoom in, zoom out and Reset view stay on the map, as one joined group
//  - every control has words (no icon-only buttons), no hover title tooltips, one clear "on" look (filled green)
//  - one menu at a time (Filters, Map style, the Near me question)
//  - full screen: the toolbar floats over the map under the search; back out, it is above the map again
//  - the Heatmap map style hides the layers that don't go with it; the map style button names the style showing
//  - a phone (390 and 320 wide): the toolbar is one row that scrolls sideways, nothing covers the map but the zoom group,
//    and the page never scrolls sideways
//  - Near me (H6): blocked / no position / too slow each get their own message; a spot can be picked on the map (no
//    location needed); the list says it is range records for the area, never "right here"
// Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
async function open(o = {}) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const co = o.phone ? { ...devices['iPhone 13'], viewport: { width: o.w || 390, height: o.h || 844 } } : { viewport: { width: o.w || 1280, height: o.h || 860 } };
  const ctx = await browser.newContext(co);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(geo => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (geo != null) { // the browser's answer to "where am I?" (a number is an error code: 1 blocked, 2 no position, 3 too slow)
      const g = { getCurrentPosition: (ok, err) => setTimeout(() => typeof geo === 'number' ? err({ code: geo, message: '' }) : ok({ coords: { latitude: geo[0], longitude: geo[1], accuracy: 30 } }), 60), watchPosition: () => 0, clearWatch: () => {} };
      Object.defineProperty(navigator, 'geolocation', { get: () => g, configurable: true });
    }
  }, o.geo == null ? null : o.geo);
  await p.goto(BASE + 'index.html?tab=map', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('mx-bar'), null, { timeout: 90000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, document.getElementById('mx-bar').getBoundingClientRect().top + scrollY - 70));
  await p.waitForTimeout(300);
  return { browser, p, errs };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/h5-' + n + '.png' }); };
// the toolbar and what is over the map
const layout = p => p.evaluate(() => {
  const bar = document.getElementById('mx-bar'), stage = document.getElementById('globe-stage'), cv = document.getElementById('globe');
  const br = bar.getBoundingClientRect(), cr = cv.getBoundingClientRect();
  const vis = el => el && !el.hidden && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
  const groups = [...bar.querySelectorAll('.mx-g')].map(g => g.getAttribute('data-g') + ':' + [...g.querySelectorAll('.mx-b')].filter(vis).map(b => b.id || b.className).join(','));
  // buttons drawn over the map (inside the map's box), other than the zoom group and the sightings' own chips
  const over = [...stage.querySelectorAll('button')].filter(b => vis(b) && !b.closest('.globe-zoom, .sg-acts, .country-panel, .hm-panel, .sp-info-wrap, .sg-pop, .layers-pop, #mx-bar, .sg-note, .map-legend')).map(b => b.id || b.className);
  const words = [...bar.querySelectorAll('.mx-b')].filter(vis).map(b => { const a = getComputedStyle(b, '::after').content; return (b.textContent.trim() || (a && a !== 'none' && a !== 'normal' ? a : '')).replace(/"/g, ''); });
  return { barAbove: br.bottom <= cr.top + 1 && br.top < cr.top, barW: Math.round(br.width), barH: Math.round(br.height), groups, over,
    zoom: [...stage.querySelectorAll('.globe-zoom > button')].filter(vis).map(b => b.id), words,
    titles: [...document.querySelectorAll('#heat-panel [title], #mx-bar [title]')].map(e => e.id || e.className).slice(0, 8),
    sideways: document.scrollingElement.scrollWidth > innerWidth + 1, inBarScroll: bar.querySelector('.mx-in').scrollWidth > bar.querySelector('.mx-in').clientWidth + 2 };
});
const onLook = (p, id) => p.evaluate(id => { const b = document.getElementById(id), cs = getComputedStyle(b); return cs.backgroundColor + '|' + cs.color; }, id);

(async () => {
  // ---------- desktop ----------
  {
    const { browser, p, errs } = await open();
    let L = await layout(p);
    ok(L.barAbove, 'desktop: the toolbar sits above the map, not over it');
    // (v6.68 toolbar: Plain | Species Heatmap | Habitats is one segmented choice, Sightings a switch after it; "My lists" went -
    // it was the same as Filters > My lists)
    ok(L.groups.join(' ') === 'explore:mx-plain,hm-toggle,hab-toggle,sg-toggle filter:mf-toggle mine:nm-toggle,globe-bm view:layers-btn,globe-full', 'desktop: four groups in order - ' + L.groups.join(' '));
    ok(await p.evaluate(() => !document.getElementById('td-toggle')), 'desktop: no 3D map button in the toolbar (removed 27 Dec 2026)');
    ok(L.zoom.join(',') === 'globe-in,globe-out,globe-reset', 'desktop: only zoom in / zoom out / Reset view stay on the map (' + L.zoom.join(',') + ')');
    ok(L.over.length === 0, 'desktop: no other button floats over the map (' + L.over.join(',') + ')');
    ok(L.words.every(w => w.length >= 2), 'desktop: every toolbar button has words (' + L.words.join(' | ') + ')');
    ok(await p.evaluate(() => [...document.querySelectorAll('#mx-bar .mx-g')].map(g => g.getAttribute('aria-label')).join(',')) === 'Colour the map,Filter,My wildlife,View' && await p.evaluate(() => [...document.querySelectorAll('#mx-bar .mx-cap')].filter(c => c.offsetParent).length) === 0, 'desktop: the groups are named for screen readers (no printed captions since v6.68)');
    ok(L.titles.length === 0, 'no hover title tooltips on the map\'s controls (' + L.titles.join(',') + ')');
    ok(await p.evaluate(() => document.getElementById('layers-btn').getAttribute('data-mx-style')) === 'SnakeList map', 'the map style button names the style showing (SnakeList map)');
    await shot(p, 'desktop-plain');
    // one "on" look for the map's colours (the segmented choice), Sightings a switch
    const looks = [];
    for (const id of ['hm-toggle', 'hab-toggle']) {
      await p.click('#' + id); await p.waitForTimeout(900);
      looks.push(await onLook(p, id) + ':' + await p.evaluate(id => document.getElementById(id).getAttribute('aria-pressed'), id));
      await p.click('#' + id); await p.waitForTimeout(700);
    }
    ok(new Set(looks).size === 1 && /true$/.test(looks[0]), 'Species heatmap and Habitats look the same when chosen (' + looks.join(' / ') + ')');
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('hm-toggle')).backgroundColor) !== looks[0].split('|')[0], 'and different when not');
    await p.click('#sg-toggle'); await p.waitForTimeout(900);
    const sw = await p.evaluate(() => { const b = document.getElementById('sg-toggle'); return b.getAttribute('aria-pressed') + '|' + getComputedStyle(b).backgroundColor; });
    await p.click('#sg-toggle'); await p.waitForTimeout(700);
    const sw0 = await p.evaluate(() => getComputedStyle(document.getElementById('sg-toggle'), '::after').backgroundColor);
    // (v6.79: Sightings is the 4th tab - no switch - so when chosen it looks like the other chosen tabs)
    ok(/^true\|/.test(sw) && sw.split('|')[1] === looks[0].split('|')[0], 'Sightings: chosen, it looks like the other chosen tabs (' + sw + ')');
    // one menu at a time
    await p.click('#mf-toggle'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !document.getElementById('mf-panel').hidden), 'Filters opens its panel');
    await p.click('#layers-btn'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.getElementById('mf-panel').hidden && !document.getElementById('layers-pop').hidden), 'opening Map style closes Filters (one menu at a time)');
    await shot(p, 'desktop-style-menu');
    await p.click('#layers-pop button[data-style="satellite"]'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => document.getElementById('layers-btn').getAttribute('data-mx-style')) === 'Satellite', 'picking Satellite: the button says Satellite');
    await p.click('#layers-btn'); await p.waitForTimeout(300); await p.click('#layers-pop button[data-style="heatonly"]'); await p.waitForTimeout(1500);
    L = await layout(p);
    ok(!/sg-toggle|hab-toggle|mf-toggle|nm-toggle/.test(L.groups.join(' ')) && /hm-toggle/.test(L.groups.join(' ')), 'Heatmap style: the layers that don\'t go with it step aside (' + L.groups.join(' ') + ')');
    await p.click('#layers-btn'); await p.waitForTimeout(300); await p.click('#layers-pop button[data-style="classic"]'); await p.waitForTimeout(1200);
    if (await p.evaluate(() => document.getElementById('hm-toggle').getAttribute('aria-pressed') === 'true')) { await p.click('#hm-toggle'); await p.waitForTimeout(600); }
    // My lists (My sightings, Want to see, Following) are in the Filters (v6.68: no second toolbar button for them)
    await p.click('#mf-toggle'); await p.waitForTimeout(700);
    ok(await p.evaluate(() => !document.getElementById('mf-panel').hidden && !!document.querySelector('#mf-panel details.mf-sec[data-s="mine"]') && !document.querySelector('#mx-bar #mx-mine')), 'My lists (My sightings, Want to see, Following) are in the map filters');
    await p.evaluate(() => document.querySelector('#mf-panel .mf-x').click()); await p.waitForTimeout(300);
    // full screen
    await p.click('#globe-full'); await p.waitForTimeout(1200);
    const F = await p.evaluate(() => {
      // v7.04 (Eduardo: "the panel to choose stuff in map ... should be on top of map never inside the map"): in full screen the
      // toolbar is in the bar ABOVE the map (#mx-fhead), under the search - it used to float over the map (this check changed on purpose)
      const bar = document.getElementById('mx-bar'), s = document.querySelector('.heat-search'), br = bar.getBoundingClientRect(), sr = s.getBoundingClientRect();
      const btns = document.getElementById('globe-btns').getBoundingClientRect(), cv = document.getElementById('globe').getBoundingClientRect();
      return { above: bar.parentNode.id === 'mx-fhead' && br.bottom <= cv.top + 1 && sr.bottom <= cv.top + 1, vis: br.width > 200 && br.top >= 0 && br.bottom < innerHeight, underSearch: br.top >= sr.bottom - 1,
        btnsClear: !btns.height || btns.top >= br.bottom - 1 || btns.bottom <= br.top + 1 };
    });
    ok(F.above && F.vis && F.underSearch && F.btnsClear, 'full screen: the toolbar is above the map (not over it), under the search, nothing under it ' + JSON.stringify(F));
    await shot(p, 'desktop-full');
    await p.click('#globe-full'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => document.getElementById('mx-bar').nextElementSibling === document.getElementById('globe-row')), 'out of full screen: the toolbar is back above the map');
    ok(errs.length === 0, 'no page errors (desktop)' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await browser.close();
  }
  // ---------- phones ----------
  for (const w of [390, 320]) {
    const { browser, p, errs } = await open({ phone: true, w, h: w === 320 ? 640 : 844 });
    const L = await layout(p);
    // (v6.68: a phone's own layout - the colour choice across the width, then one row of tools with an icon over a word, all in
    // sight: nothing to scroll sideways for)
    // (P18 polish2: the tools' words are 11.5 px now, so up to ~430 px the tools sit in two rows, 4 + 3)
    ok(L.barAbove && L.barH <= (w <= 440 ? 165 : 112), w + ' px: the toolbar sits above the map (' + L.barH + ' px tall)');
    ok(!L.inBarScroll && await p.evaluate(() => { const br = document.getElementById('mx-bar').getBoundingClientRect(); return [...document.querySelectorAll('#mx-bar .mx-b')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(); return r.left >= br.left - 1 && r.right <= br.right + 1; }); }), w + ' px: every tool in sight, no sideways scrolling');
    ok(L.over.length === 0 && L.zoom.length === 3, w + ' px: only the zoom group is over the map (' + L.over.join(',') + ')');
    ok(!L.sideways, w + ' px: the page never scrolls sideways');
    // the last button can be reached by scrolling the row, and works
    await p.evaluate(() => document.getElementById('globe-bm').scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(300);
    await p.click('#globe-bm'); await p.waitForTimeout(600);
    ok(await p.evaluate(() => document.querySelector('.bm-sheet.open') !== null), w + ' px: Bookmarks (scrolled to) opens');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('layers-btn').scrollIntoView({ inline: 'center', block: 'nearest' })); await p.waitForTimeout(300);
    await p.click('#layers-btn'); await p.waitForTimeout(500);
    const S = await p.evaluate(() => { const r = document.getElementById('layers-pop').getBoundingClientRect(); return { bottom: Math.round(innerHeight - r.bottom), left: Math.round(r.left), w: Math.round(r.width), vw: innerWidth }; });
    ok(S.bottom <= 1 && S.left <= 1 && S.w >= S.vw - 2, w + ' px: Map style opens as a sheet from the bottom ' + JSON.stringify(S));
    await shot(p, 'phone' + w + '-style');
    await p.click('#layers-btn'); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('globe-full').scrollIntoView({ inline: 'center', block: 'nearest' }));
    await p.click('#globe-full'); await p.waitForTimeout(1200);
    const F = await p.evaluate(() => { const b = document.getElementById('mx-bar').getBoundingClientRect(), z = document.querySelector('#globe-stage .globe-zoom').getBoundingClientRect();
      const x = document.getElementById('globe-full').getBoundingClientRect(), cv = document.getElementById('globe').getBoundingClientRect();
      return { h: Math.round(b.height), left: Math.round(b.left), right: Math.round(innerWidth - b.right), zoomClear: z.top >= b.bottom - 1 || z.bottom <= b.top + 1, exitShown: x.left >= b.left && x.right <= b.right && x.bottom <= innerHeight,
        above: b.bottom <= cv.top + 1 }; });
    // (v7.04: and above the map, not over it - changed on purpose)
    ok(F.h <= (w <= 440 ? 165 : 112) && F.left >= 0 && F.right >= 0 && F.zoomClear && F.above, w + ' px, full screen: the toolbar across the top above the map, clear of the zoom group ' + JSON.stringify(F));
    ok(F.exitShown, w + ' px, full screen: Exit is in sight without scrolling the row');
    await shot(p, 'phone' + w + '-full');
    await p.click('#globe-full'); await p.waitForTimeout(800);
    ok(errs.length === 0, 'no page errors (' + w + ' px)' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await browser.close();
  }
  // ---------- Near me (H6) ----------
  for (const [code, want] of [[1, /blocked/i], [2, /couldn.t work out where you are|location services/i], [3, /took too long/i]]) {
    const { browser, p, errs } = await open({ geo: code });
    await p.click('#nm-toggle'); await p.waitForTimeout(600);
    await p.click('.nm-ask .nm-ask-go'); await p.waitForTimeout(700);
    const m = await p.evaluate(() => document.querySelector('.nm-ask-msg').textContent);
    ok(want.test(m), 'Near me, location error ' + code + ': its own message (' + m + ')');
    if (code === 3) {
      ok(await p.evaluate(() => { const r = document.getElementById('mx-bar').getBoundingClientRect(); return r.top >= -1; }), 'the question keeps the map\'s toolbar in view');
      // pick the spot on the map instead (Lisbon)
      await p.click('.nm-ask-pickmap'); await p.waitForTimeout(500);
      ok(await p.evaluate(() => { const e = document.querySelector('.mx-pick'); return !!e && !e.hidden && /Tap the map where you are/.test(e.textContent); }), 'Pick the spot on the map: the map asks for a tap (with Cancel)');
      await shot(p, 'nearme-pick');
      const xy = await p.evaluate(() => { const c = document.getElementById('globe'), r = c.getBoundingClientRect(), b = window.SL_MAP_BOX(); return [r.left + b[0] + (-9.14 + 180) / 360 * b[2], r.top + b[1] + (90 - 38.72) / 180 * b[3]]; });
      await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(2500);
      const P = await p.evaluate(() => ({ t: document.getElementById('cp-title').textContent, sub: document.getElementById('cp-sub').textContent, n: document.querySelectorAll('#cp-list .cp-sp').length,
        note: (document.querySelector('#cp-list .cp-note') || {}).textContent || '', on: document.getElementById('nm-toggle').getAttribute('aria-pressed'), all: document.getElementById('country-panel').innerText }));
      ok(P.on === 'true' && P.n > 3 && /Portugal/.test(P.sub), 'a tap on Portugal: the snakes recorded there (' + P.n + ', ' + P.sub + ')');
      ok(/recorded in your (area|country)/i.test(P.t) && /range includes/.test(P.sub) && /not from sightings at your exact spot/.test(P.note), 'honest words: range records for the area, not sightings at your spot (' + P.t + ')');
      ok(!/right here|right around you|records it where you are|Look around here/i.test(P.all), 'never "right here" for range-level data');
      await shot(p, 'nearme-picked');
    }
    ok(errs.length === 0, 'no page errors (near me ' + code + ')' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await browser.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
