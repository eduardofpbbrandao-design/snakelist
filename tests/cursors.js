// Cursor rules (Christmas preview): the real mouse pointer changes (PNG + 2x image-set, with the SVG as fallback),
// text fields keep the I-beam, the map and 3D models keep grab / grabbing, the default is the computer's own arrow,
// locked cursors can be previewed but never chosen, the choice survives a reload, and touch screens get nothing.
// Run: python3 build-site.py, then  node tests/cursors.js   (like tests/events.js, files are served from disk)
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || null);
  await p.clock.install({ time: Date.parse('2026-12-05T10:00:00Z') });
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.cursor && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
  return { ctx, p };
}
const cur = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).cursor : null; }, sel);
// elements with the classes the map and 3D viewer use, to check the page rules leave their grab hands alone
const addProbes = (p) => p.evaluate(() => {
  const d = document.createElement('div'); d.id = 'cprobe'; d.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;opacity:0';
  d.innerHTML = '<div class="leaflet-container leaflet-grab" id="pb-map"></div><canvas class="sp3d-canvas" id="pb-3d"></canvas><textarea id="pb-ta"></textarea><input id="pb-in" type="text"><a href="#x" id="pb-a">a</a>';
  document.body.appendChild(d);
});

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    console.log('--- default: the computer\'s own pointer');
    {
      const { ctx, p } = await open(b);
      ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'system'), 'with nothing chosen the style is the Normal Pointer');
      ok(await p.evaluate(() => !document.getElementById('sl-ev-cur-style') && !document.documentElement.classList.contains('sl-ev-cur')), 'no cursor CSS is added to the page by default');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- a chosen cursor really replaces the mouse pointer (TEST subscription)');
    {
      const { ctx, p } = await open(b, { seed: { 'sl-ev-test-sub': '1' } });
      await p.evaluate(() => SL_EVENTS.setTestMode(true));
      await p.evaluate(() => SL_EVENTS.cursor.open()); await p.waitForSelector('#sl-ev-cur');
      await p.click('#sl-ev-cur [data-style="modern"]');
      ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'modern'), 'an unlocked style is equipped with one click');
      await p.waitForFunction(() => /image-set\(url\("data:image\/png/.test((document.getElementById('sl-ev-cur-style') || {}).textContent || ''), null, { timeout: 5000 });
      const css = await p.evaluate(() => document.getElementById('sl-ev-cur-style').textContent);
      ok(/data:image\/svg\+xml/.test(css) && /url\("data:image\/png/.test(css) && /1x, url\("data:image\/png[^)]*\) 2x\)/.test(css), 'the pointer is an SVG fallback, a PNG and a 1x/2x PNG pair');
      await p.keyboard.press('Escape');
      await addProbes(p);
      ok(/url\(/.test(await cur(p, 'body')), 'the page itself uses the custom pointer (' + (await cur(p, 'body')).slice(0, 40) + '...)');
      ok(/url\(/.test(await cur(p, '#pb-a')), 'links get the matching pointer, not the system hand');
      ok(await cur(p, '#pb-in') === 'text' && await cur(p, '#pb-ta') === 'text', 'text fields and text areas keep the I-beam');
      ok(await cur(p, '#pb-map') === 'grab', 'the map keeps its grab hand');
      ok(await cur(p, '#pb-3d') === 'grab', '3D models keep their grab hand');
      // the size never goes over 32 px (browsers drop bigger cursors near the window edge)
      ok(await p.evaluate(() => ['system', 'classic', 'gsnake', 'flake', 'xstar', 'eshead', 'candycane', 'xserpent', 'snake'].every((s) => ['small', 'normal', 'large'].every((z) => ['', 'match'].every((v) => {
        const c = SL_EVENTS.cursor._svg(Object.assign(SL_EVENTS.cursor.pref(), { style: s, size: z }), v); return c.px <= 32 && c.x >= 0 && c.y >= 0 && c.x < c.px && c.y < c.px; })))), 'every pointer is at most 32 x 32 with its hotspot inside it');
      // clicking still works with the custom pointer on
      await p.evaluate(() => { window.__clicked = 0; const bt = document.createElement('button'); bt.id = 'pb-btn'; bt.textContent = 'x'; bt.style.cssText = 'position:fixed;left:300px;top:300px;z-index:2147483646'; bt.onclick = () => window.__clicked++; document.body.appendChild(bt); });
      await p.click('#pb-btn'); ok(await p.evaluate(() => window.__clicked === 1), 'clicking a button still works');
      // the locked Christmas cursors: previewed, never equipped
      await p.evaluate(() => SL_EVENTS.cursor.open('seasonal')); await p.waitForSelector('#sl-ev-cur [data-style="eshead"]');
      ok(/Advent present - door 16/.test(await p.textContent('#sl-ev-cur [data-style="eshead"]')), 'a locked card says what earns it (Emerald Snake Head: Advent door 16)');
      for (const id of ['xstar', 'candycane', 'gsnake', 'flake', 'eshead']) {
        await p.click('#sl-ev-cur [data-style="' + id + '"]');
        ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'modern' && document.querySelector('#sl-ev-cur [data-act="equip"]').disabled), 'locked ' + id + ' is only previewed: Equip stays disabled');
      }
      await p.click('#sl-ev-cur [data-act="equip"]', { force: true }).catch(() => {});
      ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'modern'), 'forcing Equip on a locked cursor changes nothing');
      // a door reserved for a later day with a skip does not unlock its cursor before that day
      ok(await p.evaluate(() => { const st = SL_EVENTS.advent.state(); return !(st.doors && st.doors[16]) && !SL_EVENTS.cursor.unlocked('style:eshead'); }), 'Emerald Snake Head stays locked while door 16 is not open');
      // persistence
      await p.keyboard.press('Escape');
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.cursor && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
      await p.evaluate(() => SL_EVENTS.setTestMode(true));
      ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'modern'), 'the chosen cursor is still chosen after a reload');
      await p.waitForFunction(() => document.documentElement.classList.contains('sl-ev-cur') && /url\(/.test(getComputedStyle(document.body).cursor), null, { timeout: 5000 }).then(() => ok(true, '... and applied to the page again'), () => ok(false, '... and applied to the page again'));
      // Reset: back to the computer's own arrow
      await p.evaluate(() => SL_EVENTS.cursor.open()); await p.click('#sl-ev-cur [data-act="reset"]');
      ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'system' && !document.getElementById('sl-ev-cur-style')), 'Reset brings back the computer\'s own pointer');
      await p.evaluate(() => SL_EVENTS.setTestMode(false));
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- touch screen: no custom cursor at all');
    {
      const { ctx, p } = await open(b, { ctx: devices['iPhone 13'], seed: { 'sl-ev-test-sub': '1', 'sl-ev-cursor': JSON.stringify({ style: 'modern', colour: 'gold' }) } });
      ok(await p.evaluate(() => !SL_EVENTS.cursor.supported() && !document.getElementById('sl-ev-cur-style') && !document.documentElement.classList.contains('sl-ev-cur')), 'a saved cursor is not applied on a phone');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
