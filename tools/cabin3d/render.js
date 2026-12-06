// Renders the Christmas Cabin's room once, offline (tools/cabin3d/scene.js, three.js in Chromium's software WebGL).
//   node tools/cabin3d/render.js <out-dir> [--only room] [--scale 2]
// Writes <out-dir>/room.png, mask-*.png, gift-<slot>-<w|o>.png and raw.json; tools/cabin3d/pack.py makes the
// page's pictures from them. Nothing here is loaded by the site.
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || path.join(ROOT, 'tmp-cabin');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TYPES = { '.js': 'application/javascript', '.html': 'text/html' };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('console', (m) => console.log('[page]', m.text())); p.on('pageerror', (e) => console.log('[error]', e.message));
  await p.route('http://cabin.local/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script type="module" src="/tools/cabin3d/scene.js"></script></body>' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await p.goto('http://cabin.local/');
  await p.waitForFunction(() => typeof window.cabinRender === 'function', null, { timeout: 60000 });
  const t0 = Date.now();
  const res = await p.evaluate((o) => window.cabinRender(o), { only: arg('--only', ''), scale: +arg('--scale', 2), exposure: +arg('--exposure', 0) || undefined });
  const save = (name, url) => fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));
  save('room.png', res.room);
  Object.keys(res.masks || {}).forEach((k) => save('mask-' + k + '.png', res.masks[k]));
  Object.keys(res.variants || {}).forEach((k) => save('var-' + k + '.png', res.variants[k]));
  (res.gifts || []).forEach((g) => save('gift-' + g.slot + '-' + (g.opened ? 'o' : 'w') + '.png', g.png));
  if (res.layout) fs.writeFileSync(path.join(OUT, 'raw.json'), JSON.stringify(res.layout));
  console.log('rendered in', ((Date.now() - t0) / 1000).toFixed(1), 's ->', OUT);
  await b.close();
})();
