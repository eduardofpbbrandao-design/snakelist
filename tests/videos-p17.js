// P17 videos (docs/quality/videos-p17.md): no unapproved SnakeList video plays or is requested on the homepage, and the
// version label opens the version history (no video).
//  A. first visit + a returning visitor after 3 weeks: the opening runs to the end, no video/web/* request, no <video>
//     element during or after it, no near-white frame, one page load, no page errors (desktop 1366x768 + phone 390)
//  B. the version label: click / Enter opens #wn-sheet as the version history: the current version from .sl-ver, its release
//     date and changes, older versions grouped by month (collapsible, filled when opened), no <video>; fits the screen,
//     no sideways scroll; Escape closes it and focus goes back to the label; Settings > All SnakeList updates opens the same
//     panel (1366x768, 1920x1080, 390 phone; light + dark)
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/videos-p17.js  (PART=A or B)
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9301) + '/';
const PART = (process.env.PART || 'A,B').split(',');
const SHOTS = process.env.SHOTS; // a folder: save screenshots of B there
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const OFFSITE = /^https?:\/\/(?!localhost|127\.0\.0\.1|fonts\.googleapis\.com|fonts\.gstatic\.com)/;
const isVideo = (u) => /\/video\/web\/|\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u) && !/\/christmas\/music\//.test(u);

// the NEWS data of the page itself (the history must show exactly this, nothing invented)
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const NEWS = (() => { const i = SRC.indexOf('var NEWS = ['), j = SRC.indexOf('\n  ];', i); return eval(SRC.slice(i + 11, j + 4)); })();

async function lum(b, buf) { // share of near-white pixels and mean brightness of a JPEG
  const p = await b.newPage();
  const r = await p.evaluate(async (d) => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + d; await im.decode();
    const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 160, 90);
    const px = x.getImageData(0, 0, 160, 90).data; let w = 0, s = 0; for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; s += l; if (l > 235) w++; }
    return { white: w / (px.length / 4), mean: s / (px.length / 4) }; }, buf.toString('base64'));
  await p.close(); return r;
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  if (PART.includes('A')) {
    for (const [label, w, h, ls] of [['first visit 1366', 1366, 768, {}], ['first visit 390', 390, 844, {}],
      ['back after 3 weeks 1366', 1366, 768, { 'sl-intro-seen': '1', 'sl-tour-seen': '1', 'sl-tour-done': '1', 'sl-visit-at': String(Date.now() - 21 * 864e5), 'sl-clip-at': '0' }]]) {
      const phone = w < 600;
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
      const p = await ctx.newPage(); const errs = [], vids = [];
      p.on('pageerror', (e) => errs.push(e.message));
      p.on('request', (r) => { if (isVideo(r.url())) vids.push(r.url()); });
      await p.route(OFFSITE, (r) => r.abort());
      await p.addInitScript((ls) => { if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1'); localStorage.setItem('sl-consent', 'essential'); for (const k in ls) localStorage.setItem(k, ls[k]); }, ls);
      await p.goto(BASE + 'index.html', { waitUntil: 'commit', timeout: 180000 });
      // every frame the page paints (Chrome's screencast), through the opening and its hand-over (at least 8 s), checked afterwards
      let maxVideoEls = 0, worst = { white: 0 }; const bufs = [], t0 = Date.now();
      const cdp = await ctx.newCDPSession(p);
      cdp.on('Page.screencastFrame', (f) => { if (Date.now() - t0 > 300) bufs.push(Buffer.from(f.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: 480, maxHeight: 480, everyNthFrame: 3 });
      while (Date.now() - t0 < 30000) {
        const st = await p.evaluate(() => ({ v: document.querySelectorAll('video').length, done: !!window.__introDone,
          gone: (() => { const i = document.getElementById('intro'); return !i || i.hidden || i.classList.contains('intro-gone'); })() })).catch(() => null);
        if (st) { maxVideoEls = Math.max(maxVideoEls, st.v); if (st.done && st.gone && Date.now() - t0 > 8000) break; }
        await p.waitForTimeout(150);
      }
      await cdp.send('Page.stopScreencast').catch(() => {});
      for (const buf of bufs) { const l = await lum(b, buf); if (l.white > worst.white) worst = l; }
      const frames = bufs.length;
      await p.waitForFunction(() => window.__introDone, null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const end = await p.evaluate(() => ({ v: document.querySelectorAll('video').length, done: !!window.__introDone, nav: performance.getEntriesByType('navigation').length,
        cards: document.querySelectorAll('#grid .card').length, clip: !!document.querySelector('.intro-clip') }));
      ok(end.done && end.cards > 0, `${label}: the opening ends and the checklist is there (${end.cards} cards)`);
      ok(vids.length === 0, `${label}: no video requested (${vids.length ? vids.join(', ') : 'none'})`);
      ok(maxVideoEls === 0 && end.v === 0 && !end.clip, `${label}: no <video> element during (${maxVideoEls}) or after (${end.v}) the opening`);
      ok(frames >= 3 && worst.white < 0.5, `${label}: no white flash in ${frames} frames (most near-white share ${(worst.white * 100).toFixed(1)}%)`);
      ok(end.nav === 1, `${label}: one page load (no reload)`);
      ok(errs.length === 0, `${label}: no page errors ${errs.slice(0, 2).join(' | ')}`);
      await ctx.close();
    }
  }

  if (PART.includes('B')) {
    for (const [label, w, h, dark] of [['1366x768', 1366, 768, false], ['1920x1080', 1920, 1080, false], ['390 phone', 390, 844, false], ['1366x768 dark', 1366, 768, true], ['390 phone dark', 390, 844, true]]) {
      const phone = w < 600;
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
      const p = await ctx.newPage(); const errs = [], vids = [];
      p.on('pageerror', (e) => errs.push(e.message));
      p.on('request', (r) => { if (isVideo(r.url())) vids.push(r.url()); });
      await p.route(OFFSITE, (r) => r.abort());
      await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
        localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('sl-theme', 'dark'); }, dark);
      await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
      await p.click('#hero-cue', { timeout: 4000 }).catch(() => {});
      await p.waitForTimeout(1200); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
      const ver = (await p.textContent('.sl-ver')).trim();
      const cur = NEWS.find((n) => n.v === ver);
      await p.click('.sl-ver'); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const s = document.getElementById('wn-sheet'), c = s.querySelector('.wn-card').getBoundingClientRect();
        return { open: s.classList.contains('open'), hist: s.classList.contains('wn-hist'), video: s.querySelectorAll('video').length, h: document.getElementById('wn-h').textContent,
          now: (s.querySelector('.vh-now-v') || {}).textContent, date: (s.querySelector('.vh-now-d') || {}).textContent, items: s.querySelectorAll('.vh-now li').length,
          months: [...s.querySelectorAll('.vh-m')].map((d) => ({ n: d.querySelector('.vh-m-n').textContent, open: d.open, e: d.querySelectorAll('.vh-e').length })),
          focus: document.activeElement && document.activeElement.id, card: { x: c.x, y: c.y, r: c.right, b: c.bottom }, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight,
          oneOpen: document.querySelectorAll('.wn-sheet.open, .ed-sheet.open, .ins-sheet.open, .qp-sheet.open, .bm-sheet.open').length,
          mono: getComputedStyle(s.querySelector('#wn-h')).fontFamily }; });
      ok(r.open && r.hist && r.h === 'Version history', `${label}: the version label opens the version history`);
      ok(r.video === 0 && vids.length === 0, `${label}: no video in the panel, none requested`);
      ok(!!cur && r.now === 'SnakeList ' + ver, `${label}: current version at the top = the label (${ver})`);
      const d = cur && cur.d; ok(!!d && r.date === 'Released ' + d.replace(/^0/, ''), `${label}: its release date from NEWS (${r.date})`);
      ok(cur && r.items === cur.items.length, `${label}: its ${r.items} changes listed`);
      ok(r.months.length >= 4 && r.months[0].open && r.months[0].e > 0 && r.months.slice(1).every((m) => !m.open && m.e === 0), `${label}: older versions in ${r.months.length} month groups (${r.months.map((m) => m.n).join(', ')}), newest open`);
      ok(r.focus === 'wn-x', `${label}: focus moves to the close button`);
      ok(r.card.x >= 0 && r.card.y >= 0 && r.card.r <= r.iw + 0.5 && r.card.b <= r.ih + 0.5 && r.sw <= r.iw, `${label}: the panel fits the screen, no sideways scroll`);
      ok(r.oneOpen === 1, `${label}: only one panel open`);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `test-history-${w}${dark ? '-dark' : ''}.jpg`), type: 'jpeg', quality: 78 });
      // open an older month: its versions appear (and every version in the page's data is in the panel once all are open)
      await p.evaluate(() => { const ds = [...document.querySelectorAll('#wn-sheet .vh-m')]; ds[ds.length - 2].querySelector('summary').scrollIntoView({ block: 'center' }); });
      await p.click('#wn-sheet .vh-m:nth-last-child(2) summary'); await p.waitForTimeout(300);
      const m2 = await p.evaluate(() => { const ds = [...document.querySelectorAll('#wn-sheet .vh-m')]; const d = ds[ds.length - 2]; return { open: d.open, e: d.querySelectorAll('.vh-e').length }; });
      ok(m2.open && m2.e > 0, `${label}: clicking an older month opens it (${m2.e} versions)`);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `test-history-${w}${dark ? '-dark' : ''}-older.jpg`), type: 'jpeg', quality: 78 });
      const all = await p.evaluate(() => { document.querySelectorAll('#wn-sheet .vh-m').forEach((d) => { d.open = true; }); return new Promise((res) => setTimeout(() => res([...document.querySelectorAll('#wn-sheet .vh-e-h b')].map((x) => x.textContent)), 200)); });
      const want = NEWS.filter((n) => n.v !== ver).map((n) => n.v);
      ok(want.every((v) => all.includes(v)) && new Set(all).size === all.length, `${label}: every older version of NEWS listed once (${all.length} shown)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const c = await p.evaluate(() => ({ open: document.getElementById('wn-sheet').classList.contains('open'), f: document.activeElement && document.activeElement.classList.contains('sl-ver') }));
      ok(!c.open && c.f, `${label}: Escape closes it and focus goes back to the version label`);
      // the "found the version" achievement (first click only) waits until the panel is closed, then may show: let it go first
      await p.waitForTimeout(1500);
      const cel = await p.evaluate(() => { const a = document.activeElement, d = a && a.closest && a.closest('[role=dialog]'); return d && d.id !== 'wn-sheet' ? (d.getAttribute('aria-label') || d.className) : ''; });
      if (cel) { console.log('      (after closing: ' + cel + ')'); await p.keyboard.press('Escape'); await p.waitForTimeout(600); }
      await p.focus('.sl-ver'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
      const k = await p.evaluate(() => document.getElementById('wn-sheet').classList.contains('wn-hist') && document.getElementById('wn-sheet').classList.contains('open'));
      ok(k, `${label}: Enter on the label opens it again`);
      await p.click('#wn-x'); await p.waitForTimeout(300);
      const cx = await p.evaluate(() => ({ open: document.getElementById('wn-sheet').classList.contains('open'), lock: document.documentElement.classList.contains('sl-lock'), f: document.activeElement && document.activeElement.classList.contains('sl-ver') }));
      ok(!cx.open && !cx.lock && cx.f, `${label}: the close button closes it (scroll unlocked, focus back on the label)`);
      await p.evaluate(() => window.SL_openAllUpdates && window.SL_openAllUpdates()); await p.waitForTimeout(400);
      const sa = await p.evaluate(() => ({ h: document.getElementById('wn-h').textContent, v: document.querySelectorAll('#wn-sheet video').length }));
      ok(sa.h === 'Version history' && sa.v === 0, `${label}: Settings > All SnakeList updates opens the same history, no video`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      ok(errs.length === 0, `${label}: no page errors ${errs.slice(0, 2).join(' | ')}`);
      await ctx.close();
    }
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
