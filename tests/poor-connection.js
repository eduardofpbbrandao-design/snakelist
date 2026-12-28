// "Poor connection" notice (snakelist-synced.html #sl-slowconn-js; Eduardo, 7 Dec 2026: "if snakelist opens on a slow device
// it should say poor connection"). Checks, against the real built page (index.html) over a real local web server:
//   - a normal fast load never shows it (watched for 10 s from the start)
//   - a throttled network (CDP Network.emulateNetworkConditions) shows it after ~7 s, small, at the bottom, closable,
//     and it goes away by itself once the page has loaded
//   - a faked navigator.connection (3g, 2g, Data Saver) shows it early on a slowish load; a fake 4g with a fast load does not
//   - closing it works, and it shows at most once per tab session
//   - offline at the start: "You're offline", gone when the connection is back
//   - phone width: fits, no sideways scroll
// Run: python3 build-site.py, then  node tests/poor-connection.js [screenshot-dir]
// (uses http://127.0.0.1:8998/ - started here if nothing is listening there)
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, '..'), PORT = 8998, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const up = () => new Promise((res) => { const r = http.get(BASE + 'version.json', (x) => { x.resume(); res(true); }); r.on('error', () => res(false)); r.setTimeout(2000, () => { r.destroy(); res(false); }); });
const SEED = { 'sl-consent': 'essential', 'sl-intro-done': '1', 'sl-tour-done': '1', 'sl-xmas-welcome-seen:xmas2026': '1', 'sl-ann:xmas-extended-2027': '1', 'sl-season:seen:xmas2027': '1', 'sl-season:seen:newyear2027': '1' };

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, o.ctx || {}));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { if (/slowconn/i.test(e.stack || e.message)) ok(false, 'page error in the notice: ' + e.message); });
  await p.addInitScript((seed) => {
    Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); localStorage.setItem('sl-clip-at', String(Date.now()));
    // record whether the notice was EVER on screen, and when (ms since the page started)
    window.__slowSeen = null;
    new MutationObserver(() => { const n = document.getElementById('sl-slowconn'); if (n && !window.__slowSeen) window.__slowSeen = { at: Math.round(performance.now()), text: n.textContent }; })
      .observe(document, { childList: true, subtree: true });
  }, SEED);
  if (o.conn) await p.addInitScript((c) => { Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => Object.assign({ addEventListener() {}, removeEventListener() {} }, c) }); }, o.conn);
  if (o.offline) await p.addInitScript(() => { window.__fakeOn = false; Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => window.__fakeOn }); });
  if (o.net) {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', Object.assign({ offline: false, latency: 150, uploadThroughput: 100000 }, o.net));
    p.cdp = cdp;
  }
  return { ctx, p };
}
const go = (p) => p.goto(BASE + 'index.html', { waitUntil: 'commit', timeout: 60000 });
const underNotice = (p) => p.evaluate(() => {
  const n = document.getElementById('sl-slowconn'); if (!n) return null;
  const r = n.getBoundingClientRect(), hit = [];
  document.querySelectorAll('button, a[href], [role=button], input, select, textarea, summary').forEach((c) => {
    if (n.contains(c)) return; const q = c.getBoundingClientRect(), cs = getComputedStyle(c);
    if (!q.width || !q.height || cs.visibility === 'hidden' || +cs.opacity < 0.05 || cs.pointerEvents === 'none') return;
    if (q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom) return;
    // really on top at that spot (not hidden under a cover)?
    const x = Math.max(q.left, r.left) + 2, y = Math.max(q.top, r.top) + 2, top = document.elementsFromPoint(x, y).filter((e) => e !== n && !n.contains(e))[0];
    if (top && (top === c || c.contains(top))) hit.push((c.id || c.className || c.tagName).toString().slice(0, 40) + ':' + (c.textContent || '').trim().slice(0, 20));
  });
  return { pos: n.getAttribute('data-pos'), hit };
});
const state = (p) => p.evaluate(() => ({ s: window.SL_SLOWCONN ? SL_SLOWCONN.state() : null, seen: window.__slowSeen, el: !!document.getElementById('sl-slowconn'), rs: document.readyState, t: Math.round(performance.now()) }));
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); };

(async () => {
  let server = null;
  if (!(await up())) {
    server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250));
  }
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch();
  try {
    // ------------------------------------------------ 1. a normal fast load: never shown
    {
      const { ctx, p } = await open(b);
      await go(p); await p.waitForLoadState('load'); await p.waitForTimeout(Math.max(0, 10000 - (await state(p)).t));
      const st = await state(p);
      ok(st.rs === 'complete' && st.seen === null && !st.el, 'normal fast load: no notice within 10 s (' + JSON.stringify(st) + ')');
      ok(st.s && st.s.once === false, 'normal fast load: the once-per-session flag is not used up');
      await ctx.close();
    }
    // ------------------------------------------------ 1b. a fast load on a device that says 4g: never shown
    {
      const { ctx, p } = await open(b, { conn: { effectiveType: '4g', saveData: false, downlink: 10, rtt: 50 } });
      await go(p); await p.waitForLoadState('load'); await p.waitForTimeout(Math.max(0, 9000 - (await state(p)).t));
      const st = await state(p);
      ok(st.seen === null, 'fake 4g + fast load: no notice (' + JSON.stringify(st.seen) + ')');
      await ctx.close();
    }
    // ------------------------------------------------ 2a. throttled network (CDP) alone: Chrome then reports the emulated
    // connection in navigator.connection too, so the notice comes early (from the connection type)
    {
      const { ctx, p } = await open(b, { net: { latency: 300, downloadThroughput: 450 * 1024 } });
      await go(p);
      await p.waitForFunction(() => !!document.getElementById('sl-slowconn'), null, { timeout: 30000 }).catch(() => {});
      const st = await state(p);
      ok(!!st.seen && st.seen.at < 7000 && /^slow:/.test(st.s.why), 'CDP throttled: shown while loading (' + JSON.stringify(st.seen && st.seen.at) + ' ms, ' + (st.s && st.s.why) + ', effectiveType ' + (await p.evaluate(() => navigator.connection && navigator.connection.effectiveType)) + ')');
      await ctx.close();
    }
    // ------------------------------------------------ 2b. throttled network but the device claims a fast connection (4g):
    // only the page's own load time counts - shows after ~7 s, then goes by itself once loaded
    {
      const { ctx, p } = await open(b, { conn: { effectiveType: '4g', saveData: false }, net: { latency: 300, downloadThroughput: 450 * 1024 } });
      await go(p);
      await p.waitForFunction(() => !!document.getElementById('sl-slowconn'), null, { timeout: 30000 }).catch(() => {});
      let st = await state(p);
      ok(!!st.seen, 'throttled: the notice appears (' + JSON.stringify(st.seen) + ')');
      ok(st.seen && st.seen.at >= 6500 && st.seen.at <= 9500, 'throttled: it appears at about 7 s (at ' + (st.seen && st.seen.at) + ' ms)');
      ok(st.seen && /^Poor connection – SnakeList may take longer to load\.$/.test(st.seen.text.trim()), 'throttled: the words are "Poor connection – SnakeList may take longer to load." (' + (st.seen && st.seen.text) + ')');
      ok(st.rs !== 'complete', 'throttled: the page really was still loading (' + st.rs + ')');
      await p.waitForTimeout(500);
      const box = await p.evaluate(() => { const n = document.getElementById('sl-slowconn'), r = n.getBoundingClientRect(), b = n.querySelector('button'), br = b.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, vw: innerWidth, vh: innerHeight, role: n.getAttribute('role'), live: n.getAttribute('aria-live'), btn: b.getAttribute('aria-label'), bw: br.width, bh: br.height, title: !!document.querySelector('#sl-slowconn [title]'), pe: getComputedStyle(n).pointerEvents, op: getComputedStyle(n).opacity }; });
      ok(box.h <= 60 && box.bottom <= box.vh - 8 && box.top >= 8, 'throttled: small, inside the screen (' + JSON.stringify(box) + ')');
      const un = await underNotice(p);
      ok(un && un.hit.length === 0, 'throttled: no button or link under it (' + JSON.stringify(un) + ')');
      ok(box.left >= 16 && box.right <= box.vw - 16, 'throttled: inside the screen with a 16 px margin');
      ok(box.role === 'status' && box.live === 'polite' && /close/i.test(box.btn) && box.bw >= 24 && box.bh >= 24, 'throttled: role=status, aria-live=polite, a labelled close button (' + box.bw + 'x' + box.bh + ')');
      ok(!box.title, 'throttled: no title tooltips');
      await shot(p, 'notice-desktop');
      // let the page finish: lift the throttle a little so the test doesn't take minutes
      await p.cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: 20 * 1024 * 1024, uploadThroughput: 1024 * 1024 });
      await p.waitForLoadState('load', { timeout: 120000 });
      const tl = (await state(p)).t;
      await p.waitForFunction(() => !document.getElementById('sl-slowconn'), null, { timeout: 15000 }).catch(() => {});
      st = await state(p);
      ok(!st.el, 'throttled: gone by itself after the page loaded (' + (st.t - tl) + ' ms after load)');
      ok(st.t - tl <= 4000, 'throttled: it went within ~4 s of the load');
      await ctx.close();
    }
    // ------------------------------------------------ 3. fake slow connection types: shown early (~1.5 s), on a slowish load
    for (const c of [{ effectiveType: '3g', saveData: false }, { effectiveType: '2g', saveData: false }, { effectiveType: 'slow-2g', saveData: false }, { effectiveType: '4g', saveData: true }]) {
      const { ctx, p } = await open(b, { conn: c, net: { latency: 200, downloadThroughput: 1.5 * 1024 * 1024 } });
      await go(p);
      await p.waitForFunction(() => !!window.__slowSeen || document.readyState === 'complete', null, { timeout: 30000 }).catch(() => {});
      const st = await state(p);
      ok(!!st.seen && st.seen.at < 4000 && st.s && /^slow:(type:|savedata)/.test(st.s.why), 'fake ' + JSON.stringify(c) + ': shown early (' + JSON.stringify(st.seen && st.seen.at) + ' ms, ' + (st.s && st.s.why) + ')');
      await ctx.close();
    }
    // ------------------------------------------------ 4. close button + once per session (a reload in the same tab)
    {
      const { ctx, p } = await open(b, { conn: { effectiveType: '3g' }, net: { latency: 200, downloadThroughput: 1.5 * 1024 * 1024 } });
      await go(p);
      await p.waitForSelector('#sl-slowconn button', { timeout: 30000 });
      await p.click('#sl-slowconn button');
      await p.waitForTimeout(100);
      let st = await state(p);
      ok(!st.el && st.s.done, 'close button: the notice is gone at once');
      await p.waitForLoadState('load', { timeout: 120000 });
      await p.reload({ waitUntil: 'commit' });
      await p.waitForTimeout(5000);
      st = await state(p);
      ok(st.seen === null && st.s && st.s.once === true, 'once per session: not shown again after a reload in the same tab (' + JSON.stringify(st.seen) + ')');
      await ctx.close();
    }
    // ------------------------------------------------ 5. offline at the start: "You're offline", gone when back online
    {
      const { ctx, p } = await open(b, { offline: true });
      await go(p);
      await p.waitForSelector('#sl-slowconn', { timeout: 15000 }).catch(() => {});
      let st = await state(p);
      ok(!!st.seen && /^You’re offline – SnakeList is using the copy saved on this device\.$/.test(st.seen.text.trim()) && st.s.why === 'offline', 'offline: "You\'re offline" notice (' + (st.seen && st.seen.text) + ')');
      await p.evaluate(() => { window.__fakeOn = true; window.dispatchEvent(new Event('online')); });
      await p.waitForTimeout(600);
      st = await state(p);
      ok(!st.el, 'offline: gone when the connection is back');
      await ctx.close();
    }
    // ------------------------------------------------ 6. phone: fits, no sideways scroll; reduced motion: no fade needed
    {
      const { ctx, p } = await open(b, { ctx: Object.assign({}, devices['iPhone 13'], { reducedMotion: 'reduce' }), net: { latency: 300, downloadThroughput: 450 * 1024 } });
      await go(p);
      await p.waitForSelector('#sl-slowconn', { timeout: 30000 });
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => { const n = document.getElementById('sl-slowconn').getBoundingClientRect(); return { l: n.left, r: n.right, b: n.bottom, h: n.height, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth }; });
      ok(r.l >= 15.5 && r.r <= r.vw - 15.5 && r.b <= r.vh && r.h <= 70, 'phone: fits on screen with 16 px sides, at most two lines (' + JSON.stringify(r) + ')');
      ok(r.sw <= r.vw + 1, 'phone: no sideways scroll');
      // the opening's Skip button (bottom right) fades in a moment later: the notice moves out of its way (checked every second)
      await p.waitForFunction(() => { const s = [...document.querySelectorAll('button')].find((x) => /^\s*Skip/.test(x.textContent) && x.getBoundingClientRect().width); return !!s; }, null, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(1300);
      const un = await underNotice(p);
      ok(un && un.hit.length === 0, 'phone: no button or link under it - e.g. the opening\'s Skip (' + JSON.stringify(un) + ')');
      await shot(p, 'notice-phone');
      await ctx.close();
    }
  } finally {
    await b.close();
    if (server) server.kill();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
