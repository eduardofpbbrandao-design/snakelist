// D24-CAMAI (camera-ai-p24, 24 Dec 2026): the Camera tab's AI snake identification.
// Run: python3 build-site.py; node tools/perf/ghserve.js <port> . ; PORT=<port> node tests/camera-ai-p24.js [screenshot-dir]
// Checks, in a real browser, with the real recogniser (data/camid2) and the real upload control (#cam-file-pick):
//  * the tab says it is AI on the device; the photo step comes first, the place step is optional (no location needed to get an answer)
//  * a clear photo from tests/fixtures/camera-p24/ (iNaturalist, CC0 / CC BY, see CREDITS) gets its species in the AI's top results
//    from the photo alone, and in the top 3 once the country is chosen (the same result re-ranked - the AI is not run again)
//  * a cat photo gets "This may not be a snake", with "Show the closest snakes anyway"
//  * results: species-page links, scientific names translate="no", honest confidence wording, safety wording, Try another photo
//  * no two buttons/controls overlap at 360 / 390 / 412 / 768 / 1366 px (before and after a result), no page errors
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9681, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const FIX = path.join(__dirname, 'fixtures', 'camera-p24');
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const CASES = JSON.parse(fs.readFileSync(path.join(FIX, 'cases.json'), 'utf8'));

async function open(b, w, h, extra) {
  const phone = w < 600;
  const ctx = await b.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone }, extra || {}));
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()); // offline: no iNaturalist, nothing leaves the machine
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  await p.click('#tab-cam'); await p.waitForTimeout(600);
  return { ctx, p };
}
// every visible button / select / link in the camera card: no two may overlap
const overlaps = (p) => p.evaluate(() => {
  // (a select inside SnakeList's own dropdown .sl-dd is the invisible native control under its button - not a second control)
  const els = [...document.querySelectorAll('#cam-panel button, #cam-panel select:not(.sl-dd-native), #cam-panel a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
  const bad = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
    const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x > 1 && y > 1) bad.push((els[i].id || els[i].textContent.trim().slice(0, 24)) + ' / ' + (els[j].id || els[j].textContent.trim().slice(0, 24)));
  }
  const card = document.querySelector('#cam-panel .cam-card').getBoundingClientRect();
  const out = els.filter((e) => { const r = e.getBoundingClientRect(); return r.right > card.right + 1 || r.left < card.left - 1; }).map((e) => e.textContent.trim().slice(0, 24));
  return { n: els.length, bad, out, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
async function upload(p, file) {
  await p.evaluate(() => { document.getElementById('cam-results').innerHTML = ''; });
  const t0 = Date.now();
  await p.setInputFiles('#cam-file-pick', path.join(FIX, file));
  await p.waitForFunction(() => document.querySelector('#cam-results .cam-res, #cam-results .cam-nosnake, #cam-results [data-retry]'), null, { timeout: 240000 });
  return Date.now() - t0;
}
const topIds = (p) => p.$$eval('#cam-results .cam-res', (els) => els.map((e) => e.dataset.id));

(async () => {
  const b = await chromium.launch();
  try {
    // ---- desktop: the AI flow ----
    {
      const { ctx, p } = await open(b, 1366, 900);
      ok(await p.isVisible('#cam-panel .cam-ai'), 'the Camera tab says it is AI identification on the device');
      const order = await p.evaluate(() => { const a = document.getElementById('cam-shot'), l = document.getElementById('cam-loc'); return !!(a.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING); });
      ok(order, 'the photo step comes first, the place step second');
      ok(/Optional/.test(await p.textContent('#cam-loc')), 'the place step says it is optional');
      ok(/AI suggestions can be wrong/.test(await p.textContent('.cam-safe')) && /Never touch/.test(await p.textContent('.cam-safe')), 'safety wording: AI can be wrong, never touch a snake');
      for (const c of CASES.filter((c) => c.kind === 'snake')) {
        const ms = await upload(p, c.file);
        let ids = await topIds(p);
        ok(ids.length >= 3, c.file + ': the AI answers from the photo alone, no location asked first (' + ids.length + ' suggestions, ' + ms + ' ms)');
        ok(ids.slice(0, c.photoTop).includes(c.id), c.file + ': ' + c.id + ' in the top ' + c.photoTop + ' from the photo alone (got ' + ids.slice(0, 5).join(', ') + ')');
        ok(await p.isVisible('#cam-results .cam-place'), c.file + ': photo-only box asks where it was seen');
        // choose the country: same AI result, ranked for that country
        await p.evaluate(() => window.SL_CAM_FILL_COUNTRIES && window.SL_CAM_FILL_COUNTRIES());
        await p.selectOption('#cam-cty', c.country);
        await p.waitForFunction(() => document.querySelector('#cam-results .cam-res'), null, { timeout: 60000 });
        ids = await topIds(p);
        ok(ids.slice(0, 3).includes(c.id), c.file + ': ' + c.id + ' in the top 3 once ' + c.country + ' is chosen (got ' + ids.slice(0, 5).join(', ') + ')');
        ok(!(await p.isVisible('#cam-results .cam-place')), c.file + ': the photo-only box goes once a place is given');
        // "Choose the country..." again: back to the photo alone
        await p.selectOption('#cam-cty', '');
        await p.waitForFunction(() => document.querySelector('#cam-results .cam-place'), null, { timeout: 60000 });
        ok(!(await p.evaluate(() => document.getElementById('cam-loc').classList.contains('done'))), c.file + ': choosing no country goes back to the photo alone');
      }
      // the last snake again, to check the result's parts
      const c0 = CASES.find((c) => c.kind === 'snake');
      await upload(p, c0.file);
      const parts = await p.evaluate(() => {
        const r = document.querySelector('#cam-results .cam-res'), a = r.querySelector('a.cam-name'), i = r.querySelector('.cam-info i');
        return { href: a && a.getAttribute('href'), tr: i && i.getAttribute('translate'), conf: !!document.querySelector('#cam-results .cam-conf'), again: !!document.querySelector('#cam-results [data-again="pick"]'),
          note: /AI suggestions/.test(document.getElementById('cam-results').textContent), status: document.getElementById('cam-status').textContent };
      });
      ok(parts.href && /species\//.test(parts.href), 'each suggestion links to its species page (' + parts.href + ')');
      ok(parts.tr === 'no', 'scientific names are translate="no"');
      ok(parts.conf && /AI suggestion|AI best guess/.test(parts.status), 'confidence wording + "AI suggestion" headline (' + parts.status.slice(0, 60) + ')');
      ok(parts.again && parts.note, 'Try another photo + "AI suggestions ... a starting point" note');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cam-1366-result.jpg'), type: 'jpeg', quality: 75, fullPage: true });
      // not a snake
      for (const c of CASES.filter((c) => c.kind === 'other')) {
        await upload(p, c.file);
        ok(await p.isVisible('#cam-results .cam-nosnake'), c.file + ': "This may not be a snake"');
        await p.click('#cam-results [data-anyway]');
        await p.waitForFunction(() => document.querySelector('#cam-results .cam-res'), null, { timeout: 30000 });
        ok((await topIds(p)).length >= 3, c.file + ': "Show the closest snakes anyway" shows them');
      }
      ok(p.errs.length === 0, 'desktop: no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
      await ctx.close();
    }
    // ---- no overlap at every width, before and after a result; phone camera input ----
    for (const [w, h] of [[360, 780], [390, 844], [412, 880], [768, 1024], [1366, 900]]) {
      const { ctx, p } = await open(b, w, h);
      let o = await overlaps(p);
      ok(o.bad.length === 0 && o.out.length === 0, w + 'px: camera controls never overlap or stick out (' + o.n + ' controls) ' + JSON.stringify(o.bad.concat(o.out).slice(0, 4)));
      ok(o.sw <= o.cw + 1, w + 'px: no sideways scroll (' + o.sw + ' / ' + o.cw + ')');
      if (w < 600) ok(await p.getAttribute('#cam-file-take', 'capture') === 'environment' && /image/.test(await p.getAttribute('#cam-file-pick', 'accept')), w + 'px: Take a photo opens the phone camera (capture), Choose a photo the gallery');
      await upload(p, CASES[0].file);
      o = await overlaps(p);
      ok(o.bad.length === 0 && o.out.length === 0, w + 'px: with a result, no overlapping controls (' + o.n + ') ' + JSON.stringify(o.bad.concat(o.out).slice(0, 4)));
      if (SHOTS && (w === 412 || w === 360)) await p.screenshot({ path: path.join(SHOTS, 'cam-' + w + '-result.jpg'), type: 'jpeg', quality: 75, fullPage: true });
      ok(p.errs.length === 0, w + 'px: no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
      await ctx.close();
    }
    // ---- dark mode: the new parts are readable ----
    {
      const { ctx, p } = await open(b, 412, 880, { colorScheme: 'dark' });
      await p.evaluate(() => { document.documentElement.setAttribute('data-sl-theme', 'dark'); });
      await upload(p, CASES[0].file);
      const c = await p.evaluate(() => { const lum = (s) => { const m = s.match(/\d+(\.\d+)?/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
        const bgOf = (e) => { while (e) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/, 0\.\d+\)$/.test(b)) return b; e = e.parentElement; } return 'rgb(255,255,255)'; };
        return ['.cam-ai', '.cam-place', '#cam-status'].map((s) => { const e = document.querySelector(s); if (!e) return [s, 0]; const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); return [s, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)]; }); });
      ok(c.every((x) => x[1] >= 4.5), 'dark mode: AI label, photo-only box and status text readable ' + JSON.stringify(c));
      ok(p.errs.length === 0, 'dark: no page errors');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
