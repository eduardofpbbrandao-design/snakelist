// v6.99 ui (docs/quality/ui-v699.md): bright green buttons have readable (AA) words, favourites are a heart everywhere,
// the Sightings chips fit on phones, the journal's card photos line up, the phone search hint fits, no sideways scroll.
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/ui-v699.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9104) + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const STATE = JSON.stringify({ done: ['boa-constrictor', 'python-regius'], wish: ['dendroaspis-polylepis', 'crotalus-adamanteus'], follow: ['ophiophagus-hannah'],
  notes: { 'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' }, 'python-regius': { iso: '2023-08', when: 'Aug 2023', where: 'Accra, Ghana' } } });
async function open(b, w) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((st) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-t699')) { localStorage.setItem('sl-t699', '1'); localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-favs', JSON.stringify(['dendroaspis-polylepis', 'ophiophagus-hannah'])); }
  }, STATE);
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  await p.waitForTimeout(800);
  return { ctx, p };
}
const tab = async (p, id) => { await p.evaluate((id) => { const t = document.getElementById(id); t.scrollIntoView({ block: 'center' }); t.click(); }, id); await p.waitForTimeout(1500); };
// contrast of an element's words on its own solid background
const CR = (p, sel) => p.evaluate((sel) => {
  const e = document.querySelector(sel); if (!e) return -1;
  const P = (c) => c.match(/[\d.]+/g).map(Number);
  const L = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const cs = getComputedStyle(e), a = L(P(cs.color)), b = L(P(cs.backgroundColor));
  return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
}, sel);
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 390, 1366]) {
    const { ctx, p } = await open(b, w); const t = '@' + w + ': ';
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + 'no sideways scroll on the checklist');
    const ph = await p.evaluate(() => { const i = document.getElementById('search'); const c = document.createElement('canvas').getContext('2d'); const cs = getComputedStyle(i); c.font = cs.fontSize + ' ' + cs.fontFamily; return { text: i.placeholder, fits: c.measureText(i.placeholder).width <= i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 1 }; });
    ok(ph.fits, t + 'the search hint fits its box ("' + ph.text + '")');
    // Plus "Learn more" (gold) is AA
    const lm = await CR(p, '.slp-card .slp-btn[data-slp="open"]');
    ok(lm === -1 || lm >= 4.5, t + 'Plus "Learn more" words ' + lm + ':1');
    // Sightings
    await tab(p, 'tab-sightings');
    await p.waitForFunction(() => window.SL_SJ && document.querySelector('#sj-root .sj-add'), null, { timeout: 30000 });
    const add = await CR(p, '#sj-root .sj-add');
    ok(add >= 4.5, t + 'Add sighting words ' + add + ':1 (white on the bright green was 2.63)');
    const nav = await p.evaluate(() => getComputedStyle(document.querySelector('#sj-nav [aria-selected="true"]')).backgroundColor);
    ok(!/88, 179, 81/.test(nav), t + 'the open Sightings section is not a second bright green block (' + nav + ')');
    const chips = await p.evaluate(() => { const n = document.getElementById('sj-subnav').getBoundingClientRect(); return [...document.querySelectorAll('#sj-subnav [data-sub]')].map((c) => { const r = c.getBoundingClientRect(); return r.left >= n.left - 1 && r.right <= Math.min(n.right, innerWidth) + 1 && c.scrollWidth <= c.clientWidth + 1; }); });
    ok(chips.length === 4 && chips.every(Boolean), t + 'Journal / Map / Favourites / Seen list all fit, nothing cut ' + JSON.stringify(chips));
    await p.evaluate(() => { const b = document.querySelector('#sj-root [data-jv="cards"]'); if (b) b.click(); }); await p.waitForTimeout(400);
    const tops = await p.evaluate(() => [...document.querySelectorAll('#sj-gallery .sj-card')].map((c) => Math.round(c.querySelector('.sj-ph').getBoundingClientRect().top - c.getBoundingClientRect().top)));
    ok(tops.length === 2 && tops.every((x) => x === tops[0]), t + 'every journal card\'s photo starts at the top of its card ' + JSON.stringify(tops));
    const tiles = await p.evaluate(() => [...document.querySelectorAll('.sj-stats .sj-stat')].filter((e) => e.offsetParent).length);
    ok(tiles === (w <= 760 ? 3 : 5), t + tiles + ' number tiles in one row');
    { const fx = await p.evaluate(() => [...document.querySelectorAll('.sj-facts span')].filter((e) => e.offsetParent).map((e) => e.innerText).join(' ')); // (v7.02: the tiles are Outings, Snakes, Species, Countries, Need an ID - phones show the first 3)
      ok(/needs ID/.test(fx) && /countr/i.test(fx), t + 'the numbers of the hidden tiles (countries, needs ID) are still in the lines under the tiles'); }
    await p.evaluate(() => window.SL_SJ.add()); await p.waitForTimeout(800);
    const save = await CR(p, '#sj-f-save');
    ok(save >= 4.5, t + 'Save sighting words ' + save + ':1');
    const unk = await p.evaluate(() => { const l = document.querySelector('.sj-check .sj-check-t'); return !!l && /Needs ID/.test(l.textContent); });
    ok(unk, t + '"(it will say Needs ID)" stays with its words');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    // Want to see: the favourite is a heart, not a second gold star
    await tab(p, 'tab-wish'); await p.waitForTimeout(1200);
    const fav = await p.evaluate(() => { const b = document.querySelector('.fav-btn.on:not(.fav-heart)'); if (!b) return null; return { heart: /M12 20\.5/.test(b.innerHTML), pressed: b.getAttribute('aria-pressed'), bg: getComputedStyle(b).backgroundColor }; });
    ok(fav && fav.heart && fav.pressed === 'true' && !/224, 165, 38/.test(fav.bg), t + 'Want to see: a favourite shows a heart (not a gold star) ' + JSON.stringify(fav));
    // Following: the same heart
    await tab(p, 'tab-follow'); await p.waitForTimeout(1500);
    const ff = await p.evaluate(() => { const b = document.querySelector('.fp-fav.on'); return b ? { heart: /M12 20\.5/.test(b.innerHTML), pressed: b.getAttribute('aria-pressed') } : null; });
    ok(ff && ff.heart && ff.pressed === 'true', t + 'Following: the favourite button is the heart ' + JSON.stringify(ff));
    // the Quick Tour's start button (a --gold-fill button)
    await p.evaluate(() => { scrollTo(0, 0); document.getElementById('tour-replay').click(); }); await p.waitForTimeout(900);
    const tq = await CR(p, '.tour-choices button.primary');
    ok(tq === -1 || tq >= 4.5, t + 'Start Quick Tour words ' + tq + ':1');
    ok(!p.errs.length, t + 'no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
