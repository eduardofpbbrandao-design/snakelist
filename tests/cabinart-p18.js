// P18 (18 Dec 2026) "cabinart": the Christmas Cabin's room art - checks on the real page (index.html, forced 3D).
//  - the 3D room builds and the entrance can be skipped into it, with no page errors;
//  - three snakes are in the room, each with userData { speciesId, name, fact }: the speciesId is a real species card
//    on the page, and the fact is the app's own text (it appears on that species' page in species/);
//  - the exploring kingsnake really moves (its head changes place over time), the resting ones stay on their spots;
//  - with reduced motion nothing moves;
//  - the rebuilt firebox is in front of the log wall (its back is not buried in the wall), the armchair and bookshelf exist;
//  - a frame-time sample (software rendering here, so only reported, not judged against 60 fps).
// Run: python3 tools/build-christmas.py && python3 build-site.py, then  node tests/cabinart-p18.js
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const IPHONE = devices['iPhone 13'];
const VPS = { desktop: { viewport: { width: 1366, height: 768 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IPHONE.userAgent } };
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 90000, polling: 250 }).then(() => true, () => false);
const plain = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

async function open(b, vp, reduced) {
  const ctx = await b.newContext(Object.assign({}, VPS[vp], reduced ? { reducedMotion: 'reduce' } : {}));
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date().toUTCString(), 'Cache-Control': 'no-store' }, body: '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => {
    window.XM_CABIN_3D = 1; window.XM_CABIN_QUALITY = 0;
    ['sl-intro-seen', 'sl-intro-done', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-sounds', 'off');
  });
  await p.clock.install({ time: new Date('2026-12-18T10:00:00Z') }); await p.clock.resume();
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 60000 });
  await p.evaluate(() => XM.cabin.open(true));
  const ready = await p.evaluate(() => XM.cabin.ready().then(() => true, () => false));
  if (ready) { const sk = await p.$('#xm-cabin .xc-skip'); if (sk && await sk.isVisible()) await sk.click().catch(() => {}); }
  await until(p, () => XM.cabin.three() && XM.cabin.three().viewName() === 'main' && !XM.cabin.three().busy(), null, 120000);
  return { ctx, p, ready };
}
const snakes = (p) => p.evaluate(() => { const out = [], seen = {}; XM.cabin.three().scene().traverse((o) => { const d = o.userData; if (d && d.speciesId && o.isGroup && !seen[d.speciesId]) { seen[d.speciesId] = 1; o.updateMatrixWorld(true); const b = o.children[0]; b.geometry.computeBoundingBox(); const c = b.geometry.boundingBox.getCenter(new o.position.constructor()); const h = b.geometry.attributes.position; out.push({ id: d.speciesId, name: d.name, fact: d.fact, head: [h.getX(0), h.getY(0), h.getZ(0)].map((v) => +v.toFixed(4)), c: [c.x, c.y, c.z].map((v) => +v.toFixed(3)) }); } }); return out; });

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const vp of ['desktop', 'phone']) {
      const { ctx, p, ready } = await open(b, vp, false);
      ok(ready, vp + ': the 3D room loads');
      const S1 = await snakes(p);
      ok(S1.length === 3, vp + ': three snakes in the room (' + S1.map((s) => s.name).join(', ') + ')');
      for (const s of S1) {
        const card = await p.evaluate((id) => !!document.querySelector('.card[data-id="' + id + '"]'), s.id);
        const page = fs.readdirSync(path.join(ROOT, 'species')).find((f) => f.endsWith('-' + s.id + '.html'));
        const text = page ? plain(fs.readFileSync(path.join(ROOT, 'species', page), 'utf8')) : '';
        ok(card, vp + ': ' + s.name + ': speciesId "' + s.id + '" is a species card on the page');
        ok(!!s.fact && text.includes(s.fact), vp + ': ' + s.name + ': its fact is the app\'s own text (species/' + page + ')');
      }
      await p.waitForTimeout(10000);
      const S2 = await snakes(p);
      const moved = (id) => { const a = S1.find((s) => s.id === id), z = S2.find((s) => s.id === id); return a && z ? Math.hypot(a.head[0] - z.head[0], a.head[1] - z.head[1], a.head[2] - z.head[2]) : -1; };
      ok(moved('lampropeltis-californiae') > .02, vp + ': the kingsnake explores the bookshelf (its head moved ' + moved('lampropeltis-californiae').toFixed(3) + ' m in 10 s, which always spans some crawling: it rests about 7 s in every 22)');
      ok(moved('pantherophis-guttatus') < .15 && moved('morelia-viridis') < .15, vp + ': the corn snake and the python stay on their spots (moved ' + moved('pantherophis-guttatus').toFixed(3) + ' / ' + moved('morelia-viridis').toFixed(3) + ' m)');
      const geo = await p.evaluate(() => {
        const sc = XM.cabin.three().scene(); let fireBack = null, shelf = 0, chair = 0;
        sc.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && Array.isArray(o.material) && o.material.length === 6 && o.material[0].side === 1) { const bb = new o.position.constructor(); o.updateMatrixWorld(true); o.geometry.computeBoundingBox(); const v = o.geometry.boundingBox.min.clone().applyMatrix4(o.matrixWorld); fireBack = +v.z.toFixed(3); void bb; } });
        sc.traverse((o) => { if (o.userData.p18 === 'books') shelf = o.count; if (o.userData.p18 === 'armchair') o.traverse((q) => { if (q.material && q.material.isMeshPhysicalMaterial && q.material.sheen > 0) chair++; }); });
        return { fireBack, shelf, chair };
      });
      ok(geo.fireBack != null && geo.fireBack > -3.9, vp + ': the firebox\'s back (z ' + geo.fireBack + ') is in front of the log wall\'s face (z -3.89)');
      ok(geo.shelf > 0 && geo.chair > 0, vp + ': the bookshelf (' + geo.shelf + ' books) and the velvet armchair are there');
      const ft = await p.evaluate(async () => { XM.cabin.three().frameTimes(true); await new Promise((r) => setTimeout(r, 4000)); return XM.cabin.three().frameTimes(true); });
      const med = ft.slice().sort((x, y) => x - y)[Math.floor(ft.length / 2)] || 0;
      console.log('INFO ' + vp + ': ' + ft.length + ' frames in 4 s, median ' + med.toFixed(1) + ' ms (software WebGL), quality ' + JSON.stringify(await p.evaluate(() => XM.cabin.three().quality().level)) + ', ' + JSON.stringify(await p.evaluate(() => XM.cabin.three().stats())));
      ok(ft.length > 0, vp + ': the room keeps drawing frames');
      ok(p.errs.length === 0, vp + ': no page errors' + (p.errs.length ? ' (' + p.errs.join(' | ') + ')' : ''));
      await ctx.close();
    }
    {
      const { ctx, p, ready } = await open(b, 'desktop', true);
      ok(ready, 'reduced motion: the 3D room loads');
      const A = await snakes(p); await p.waitForTimeout(5000); const B = await snakes(p);
      const still = A.every((s) => { const z = B.find((q) => q.id === s.id); return z && Math.hypot(s.head[0] - z.head[0], s.head[1] - z.head[1], s.head[2] - z.head[2]) < 1e-4; });
      ok(still, 'reduced motion: the snakes keep still');
      ok(p.errs.length === 0, 'reduced motion: no page errors' + (p.errs.length ? ' (' + p.errs.join(' | ') + ')' : ''));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
