// D19-OPENING (19 Dec 2026, Eduardo: "the opening of snakelist is very bad. it stop suddenly and then reloads and then refreshes
// the snow AND DOES WHATVER. fix the opening to be smooth and professional"). Records the opening with Chrome's screencast and
// checks, for each case (desktop 1366 returning + first visit, desktop dark, phone 390 at 4x CPU):
//   * the first painted frame of the page is the opening's dark green, not white
//   * no hard cut (phone): the mean absolute pixel change between two consecutive frames, per 33 ms (one frame at 30 a second:
//     a change spread over two frames' time counts half), stays under a limit from the first frame until 2 s after the opening has
//     ended (a crossfade spreads the change over many frames; a cut or a frozen-then-jumping step does not).
//     On desktop this is only reported (INFO): this machine's headless Chrome draws a 1366 px screen in software at ~4-10
//     pictures a second, so even a smooth 0.75 s fade moves ~25 levels between two pictures - the measure can't tell a fade from a
//     cut there. The phone screen (390 px) is drawn at ~30 a second, where it can.
//   * exactly ONE snow layer (canvas.xm-snow on screen) at all times, and it is the same element from start to after the intro
//   * the photo wall never shows partly: once it is visible, its 8 photos are all at the same opacity
//   * the longest main-thread gap (between two animation frames) during the opening - reported (INFO), see the write-up
//   * no page errors
// Run: python3 build-site.py; node tools/perf/ghserve.js 9461 . &   then
//   PORT=9461 node tests/opening-smooth-p19.js [frames-dir]    (CASES=desktop-return,phone-return to pick cases)
// With a frames dir, every case's frames (10 per second, first ~7 s) are written there as JPEGs, for contact sheets.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9461, BASE = process.env.URL || ('http://127.0.0.1:' + PORT + '/' + (process.env.PAGE || ''));
const OUT = process.argv[2] || null;
const CUT_LIMIT = +(process.env.CUT_LIMIT || 8);   // mean |change| per 33 ms between consecutive phone frames, 0-255 (calibrated: see docs/quality/opening-p19.md)
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };

const CASES = {
  'desktop-return': { vp: { width: 1366, height: 800 }, seen: true },
  'desktop-first': { vp: { width: 1366, height: 800 }, seen: false },
  'desktop-return-dark': { vp: { width: 1366, height: 800 }, seen: true, theme: 'dark' },
  'phone-return': { vp: { width: 390, height: 844 }, seen: true, phone: true },
};

function inPage() {
  const L = window.__P19 = { t0: performance.now(), snow: [], maxSnow: 0, snowTimes: [], tagged: null, swaps: 0, gaps: [], wallPartial: [], wallSeen: false, doneAt: 0, goneAt: 0, errs: [] };
  // the snow layers on screen (canvas.xm-snow that is rendered: not inside a display:none / hidden box)
  const shown = () => [...document.querySelectorAll('canvas.xm-snow')].filter((c) => c.isConnected && c.getClientRects().length);
  const snowCheck = () => {
    const s = shown(); if (s.length > L.maxSnow) L.maxSnow = s.length;
    if (s.length > 1) L.snowTimes.push(Math.round(performance.now()));
    if (s.length && !L.tagged) { L.tagged = s[0]; s[0].__p19 = 1; }
    if (s.length === 1 && L.tagged && s[0] !== L.tagged) { L.swaps++; L.tagged = s[0]; }
  };
  // the wall's 8 photos: their opacities (wall visible = any above 0.15); "partial" = one well below another
  const wallCheck = () => {
    const i = document.getElementById('intro'); if (!i || i.classList.contains('intro-gone') || i.hidden) return;
    const ph = i.querySelectorAll('.photo-wall .ph'); if (ph.length < 8) return;
    const zo = i.querySelector('.photo-zoom'); const zop = zo ? +getComputedStyle(zo).opacity : 1;
    if (zop < 0.15 || i.classList.contains('intro-hold')) return;
    const op = [...ph].map((p) => +getComputedStyle(p).opacity * zop), mx = Math.max(...op), mn = Math.min(...op);
    if (mx > 0.15) { L.wallSeen = true; if (mx - mn > 0.25) L.wallPartial.push([Math.round(performance.now()), +mn.toFixed(2), +mx.toFixed(2)]); }
  };
  let last = 0, on = true;
  const raf = (t) => { if (last && on) L.gaps.push([Math.round(last), Math.round(t - last)]); last = t; snowCheck(); if (on) requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  const iv = setInterval(() => { snowCheck(); wallCheck(); }, 50);
  document.addEventListener('sl-intro-done', () => { L.doneAt = performance.now(); });
  new MutationObserver(() => { const i = document.getElementById('intro'); if (i && !L.goneAt && (i.classList.contains('intro-gone') || i.hidden || !i.isConnected)) { L.goneAt = performance.now(); setTimeout(() => { on = false; clearInterval(iv); }, 2500); } })
    .observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  L.perf0 = Date.now() - performance.now();
  L.resp = () => { const fp = performance.getEntriesByName('first-paint')[0], n = performance.getEntriesByType('navigation')[0]; return fp ? fp.startTime : n ? n.responseStart : 0; };
  window.addEventListener('error', (e) => L.errs.push(String(e.message).slice(0, 160)));
}

async function runCase(b, name, o) {
  const ctx = await b.newContext(Object.assign({ viewport: o.vp }, o.phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}, o.reduce ? { reducedMotion: 'reduce' } : {}));
  const host = new URL(BASE).host; await ctx.route((u) => new URL(u.href || u).host !== host, (r) => r.abort()).catch(() => {});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.addInitScript(([seen, theme]) => {
    if (sessionStorage.getItem('p19-seeded')) return; sessionStorage.setItem('p19-seeded', '1');
    ['sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    localStorage.setItem('sl-clip-at', String(Date.now())); // (no opening clip: the opening itself is checked)
    if (seen) localStorage.setItem('sl-intro-seen', '1');
    if (theme) localStorage.setItem('sl-theme', theme);
  }, [!!o.seen, o.theme || '']);
  await p.addInitScript(inPage);
  const cdp = await ctx.newCDPSession(p);
  if (o.phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ ts: f.metadata.timestamp * 1000, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: o.phone ? 390 : 683, maxHeight: o.phone ? 844 : 400 });
  const tNav = Date.now();
  await p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
  const tCommit = Date.now();
  const done = await p.waitForFunction(() => window.__P19 && window.__P19.goneAt, null, { timeout: o.phone ? 120000 : 60000, polling: 200 }).then(() => true, () => false);
  await p.waitForTimeout(2600);
  await cdp.send('Page.stopScreencast').catch(() => {});
  const L = await p.evaluate(() => { const L = window.__P19; const s = [...document.querySelectorAll('canvas.xm-snow')].filter((c) => c.getClientRects().length);
    return { perf0: L.perf0, resp: L.resp(), maxSnow: L.maxSnow, snowTimes: L.snowTimes.slice(0, 5), swaps: L.swaps, tagKept: s.length === 1 && !!s[0].__p19, nowSnow: s.length,
      gaps: L.gaps, wallPartial: L.wallPartial, wallSeen: L.wallSeen, doneAt: L.doneAt, goneAt: L.goneAt, errs: L.errs }; });
  // frames of this page only (after the navigation committed), to ~2 s after the opening has gone
  const end = L.perf0 + L.goneAt + 2000;
  // (frames of this page: from its first paint - earlier ones are the blank tab it was opened in)
  const fr = frames.filter((f) => f.ts >= L.perf0 + L.resp - 5 && f.ts <= end); void tCommit;
  const an = await ctx.newPage();
  const m = await an.evaluate(async (fr) => {
    const W = 96, H = 56, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); const out = [];
    for (const f of fr) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + f.data; await im.decode(); g.drawImage(im, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data, y = new Uint8Array(W * H); let s = 0, r = 0, gg = 0, bb = 0;
      for (let i = 0, j = 0; i < px.length; i += 4, j++) { y[j] = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) | 0; s += y[j]; r += px[i]; gg += px[i + 1]; bb += px[i + 2]; }
      out.push({ ts: f.ts, mean: s / (W * H), rgb: [r, gg, bb].map((v) => Math.round(v / (W * H))), y: Array.from(y) }); }
    return out;
  }, fr);
  await an.close();
  const diffs = [];
  for (let i = 1; i < m.length; i++) { let d = 0; const a = m[i - 1].y, bb = m[i].y; for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - bb[k]); diffs.push({ t: Math.round(m[i].ts - L.perf0), raw: d / a.length, d: d / a.length * 33 / Math.max(33, m[i].ts - m[i - 1].ts), dt: Math.round(m[i].ts - m[i - 1].ts) }); }
  const big = diffs.filter((x) => x.d > CUT_LIMIT).sort((a, c) => c.d - a.d);
  const maxD = diffs.reduce((a, x) => Math.max(a, x.d), 0);
  const first = m[0];
  // main-thread gaps between frames while the opening plays (until it has gone)
  const gapsIn = L.gaps.filter(([t]) => t <= L.goneAt + 300), maxGap = gapsIn.reduce((a, [, g]) => Math.max(a, g), 0);
  const longGaps = gapsIn.filter(([, g]) => g > 100).length;
  console.log('-- ' + name + ': ' + m.length + ' frames, opening gone at ' + Math.round(L.goneAt) + ' ms; first frame ' + (first ? 'mean ' + first.mean.toFixed(0) + ' rgb ' + first.rgb + ' at ' + Math.round(first.ts - L.perf0) + ' ms' : 'none'));
  ok(done, name + ': the opening ends');
  ok(first && first.mean < 90 && first.rgb[1] >= first.rgb[0], name + ': the first painted frame is the dark green, not white (mean ' + (first ? first.mean.toFixed(0) + ', rgb ' + first.rgb : '-') + ')');
  (o.phone ? ok : (c, t) => console.log('INFO ' + t))(m.length > 20 && !big.length, name + ': no hard cut - largest frame-to-frame change per 33 ms ' + maxD.toFixed(1) + ' (limit ' + CUT_LIMIT + ')' + (big.length ? '; over the limit at ' + big.slice(0, 5).map((x) => x.t + ' ms (' + x.d.toFixed(1) + ' per 33 ms; ' + x.raw.toFixed(1) + ' in ' + x.dt + ' ms)').join(', ') : ''));
  ok(L.maxSnow === 1 && L.swaps === 0 && L.tagKept, name + ': one snow layer all the time, the same canvas from start to after the opening (max on screen ' + L.maxSnow + (L.snowTimes.length ? ' at ' + L.snowTimes.join(',') + ' ms' : '') + ', swaps ' + L.swaps + ', same canvas after: ' + L.tagKept + ')');
  ok(L.wallSeen && !L.wallPartial.length, name + ': the photo wall never shows partly (' + (L.wallPartial.length ? L.wallPartial.length + ' samples uneven, e.g. ' + JSON.stringify(L.wallPartial.slice(0, 3)) : 'all 8 photos together') + ')');
  console.log('INFO ' + name + ': longest main-thread gap during the opening ' + maxGap + ' ms (gaps over 100 ms: ' + longGaps + ')' + (o.phone ? ' - 4x CPU' : ''));
  const allErr = errs.concat(L.errs);
  ok(!allErr.length, name + ': no page errors' + (allErr.length ? ': ' + allErr.slice(0, 2).join(' | ') : ''));
  if (OUT) {
    // 10 frames a second over the first 7 s of the page: the frame on screen at each tick
    const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
    const t0 = first ? first.ts : 0;
    for (let k = 0; k <= 70; k++) {
      const t = t0 + k * 100; let f = null; for (const x of fr) { if (x.ts <= t) f = x; else break; }
      if (f) fs.writeFileSync(path.join(dir, String(k).padStart(3, '0') + '.jpg'), Buffer.from(f.data, 'base64'));
    }
    fs.writeFileSync(path.join(dir, 'diffs.json'), JSON.stringify({ perf0: L.perf0, firstFrameAt: first && Math.round(first.ts - L.perf0), navAt: tNav - L.perf0, goneAt: L.goneAt, diffs, maxGap, gaps: gapsIn.filter(([, g]) => g > 50) }));
  }
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    for (const name of (process.env.CASES || Object.keys(CASES).join(',')).split(',')) await runCase(b, name, CASES[name]);
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
