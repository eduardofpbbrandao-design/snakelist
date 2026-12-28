// v7.05 Install entry point + Install page (docs/quality/install-v705.md).
// The app header's Install button: native install window when the browser offered one (a synthetic beforeinstallprompt
// with a prompt() stub), otherwise the Install page at this device's section; hidden in the installed app (display-mode
// standalone, faked through matchMedia), with Sign in then taking the phone row. The Install page: the tab picked from the
// browser, #hash links, the installed / ready / not-supported states, keyboard tabs, no sideways scroll at 320 px, dark mode.
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/install-v705.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9223) + '/';
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:133.0) Gecko/20100101 Firefox/133.0',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0',
};
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const STANDALONE = () => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : mm(q); };
async function ctx(b, o) {
  const phone = o.w < 600;
  const c = await b.newContext({ viewport: { width: o.w, height: o.h || (phone ? 844 : 900) }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, userAgent: o.ua, colorScheme: o.dark ? 'dark' : 'light' });
  const p = await c.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) p.errs.push(m.text().slice(0, 160)); });
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(() => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); });
  if (o.standalone) await p.addInitScript(STANDALONE);
  return p;
}
async function app(p) {
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.click('#hero-cue', { timeout: 4000 }).catch(() => {});
  await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast, .sl-ipc').forEach((e) => e.remove()); scrollTo(0, 0); });
}
const fakeBIP = (outcome) => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome }); window.dispatchEvent(e); };
const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

(async () => {
  const b = await chromium.launch();
  // ---------------- the app header ----------------
  {
    const p = await ctx(b, { w: 1366, ua: UA.win }); await app(p);
    const st = await p.evaluate(() => { const e = document.getElementById('install-btn'), s = getComputedStyle(e), a = getComputedStyle(document.querySelector('.hdr-actions .auth-btn')), r = e.getBoundingClientRect();
      return { disp: s.display, bg: s.backgroundColor, authBg: a.backgroundColor, h: Math.round(r.height), authH: Math.round(document.querySelector('.hdr-actions .auth-btn').getBoundingClientRect().height), label: e.innerText.trim(), icon: !!e.querySelector('svg') && getComputedStyle(e.querySelector('svg')).display !== 'none' }; });
    ok(st.disp !== 'none' && st.label === 'Install app' && st.icon, 'desktop: header shows "Install app" with its icon');
    ok(st.bg === st.authBg && st.h === st.authH, 'desktop: Install is the same quiet pill as Sign in (fill ' + st.bg + ', height ' + st.h + ')');
    await p.evaluate(fakeBIP, 'accepted');
    await p.click('#install-btn'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => window.__prompted === 1), 'desktop + beforeinstallprompt: clicking Install opens the browser install window (prompt() called)');
    ok(await p.evaluate(() => document.documentElement.classList.contains('sl-installed') && getComputedStyle(document.getElementById('install-btn')).display === 'none'), 'accepted: the Install button goes away');
    ok(!p.errs.length, 'desktop app: no console errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await ctx(b, { w: 1366, ua: UA.win }); await app(p);
    await p.focus('#install-btn'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
    const ring = await p.evaluate(() => { const e = document.activeElement; return e.id === 'install-btn' && getComputedStyle(e).outlineStyle !== 'none'; });
    ok(ring, 'keyboard: Install shows a focus ring');
    await Promise.all([p.waitForURL(/install\.html#computer$/, { timeout: 15000 }), p.click('#install-btn')]).catch(() => {});
    ok(/install\.html#computer$/.test(p.url()), 'no install window offered: Install opens the Install page at Chrome & Edge');
    await p.waitForTimeout(800);
    ok(await p.evaluate(() => document.getElementById('t-computer').getAttribute('aria-selected') === 'true' && !document.getElementById('p-computer').hidden), 'install page opened at the Chrome & Edge steps');
    await p.context().close();
  }
  for (const [ua, hash] of [['iphone', 'ios'], ['android', 'android']]) {
    const p = await ctx(b, { w: 390, ua: UA[ua] }); await app(p);
    const geo = await p.evaluate(() => { const i = document.getElementById('install-btn').getBoundingClientRect(), a = document.querySelector('.hdr-actions .auth-btn').getBoundingClientRect(), t = [...document.querySelectorAll('.hdr-actions .theme-btn')].find((e) => e.offsetWidth).getBoundingClientRect(); return { iw: i.width, aw: a.width, same: Math.abs(i.top - a.top) < 2, ax: a.left < i.left, iconsBelow: t.top > i.bottom }; });
    ok(geo.same && geo.ax && geo.iw < 130 && geo.aw > geo.iw * 1.5 && geo.iconsBelow, ua + ' 390: Sign in + a compact Install share row 1, round buttons on row 2 (' + Math.round(geo.aw) + ' / ' + Math.round(geo.iw) + ' px)');
    await Promise.all([p.waitForURL(new RegExp('install\\.html#' + hash + '$'), { timeout: 15000 }), p.click('#install-btn')]).catch(() => {});
    ok(new RegExp('#' + hash + '$').test(p.url()), ua + ': Install opens the Install page at #' + hash);
    await p.context().close();
  }
  for (const w of [320, 360, 390, 430]) {
    for (const standalone of [false, true]) {
      const p = await ctx(b, { w, ua: UA.android, standalone }); await app(p);
      const r = await p.evaluate(() => { const btns = [...document.querySelectorAll('.eyebrow-row .hdr-actions > *')].filter((e) => e.offsetWidth); const tops = [...new Set(btns.map((e) => Math.round(e.getBoundingClientRect().top)))]; const ins = document.getElementById('install-btn');
        return { rows: tops.length, insShown: !!ins.offsetWidth, authFull: Math.round(document.querySelector('.hdr-actions .auth-btn').getBoundingClientRect().width), rowW: Math.round(document.querySelector('.eyebrow-row .hdr-actions').getBoundingClientRect().width) }; });
      ok(r.rows === 2 && r.insShown === !standalone && (!standalone || r.authFull >= r.rowW - 2), w + (standalone ? ' installed' : ' website') + ': header buttons in exactly 2 rows, Install ' + (standalone ? 'hidden, Sign in full width' : 'shown'));
      ok(await over(p) <= 0, w + (standalone ? ' installed' : ' website') + ': no sideways scroll');
      await p.context().close();
    }
  }
  // ---------------- the Install page ----------------
  async function page(o) { const p = await ctx(b, o); await p.goto(BASE + 'install.html' + (o.hash || ''), { waitUntil: 'load' }); await p.waitForTimeout(700); return p; }
  const sel = (p) => p.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]').id.slice(2));
  const state = (p) => p.evaluate(() => ({ t: document.getElementById('st-t').textContent, cls: document.getElementById('state').className,
    btn: ['st-install', 'st-steps', 'st-open', 'st-copy'].filter((id) => !document.getElementById(id).hidden) }));
  for (const [ua, tab, re] of [['iphone', 'ios', /Share menu/], ['android', 'android', /menu/], ['win', 'computer', /menu/], ['macSafari', 'safari', /Dock/], ['macFirefox', 'firefox', /can't install/], ['winFirefox', 'firefox', /web apps button/], ['instagram', 'ios', /in your browser/]]) {
    const p = await page({ w: /iphone|android|instagram/.test(ua) ? 390 : 1366, ua: UA[ua] });
    const s = await state(p);
    ok(await sel(p) === tab && re.test(s.t), 'page, ' + ua + ': tab "' + tab + '" picked, state "' + s.t + '" [' + s.btn.join(',') + ']');
    if (ua === 'macFirefox' || ua === 'instagram') ok(s.btn.includes('st-copy') && /warn/.test(s.cls), 'page, ' + ua + ': not supported here - the alternative (copy link / other browser) is offered');
    await p.context().close();
  }
  {
    const p = await page({ w: 390, ua: UA.iphone, hash: '#firefox' });
    ok(await sel(p) === 'firefox', 'page: #firefox opens the Firefox tab even on an iPhone');
    await p.context().close();
  }
  {
    const p = await page({ w: 1366, ua: UA.win });
    await p.evaluate(fakeBIP, 'dismissed'); await p.waitForTimeout(200);
    let s = await state(p);
    ok(/Ready to install/.test(s.t) && s.btn.join() === 'st-install', 'page + beforeinstallprompt: "Ready to install" with the Install SnakeList button');
    await p.click('#st-install'); await p.waitForTimeout(300);
    s = await state(p);
    ok(await p.evaluate(() => window.__prompted === 1) && /menu/.test(s.t) && /No problem/.test(await p.textContent('#st-note')), 'page: Install opens the native window; dismissed -> back to the menu steps, with a calm note');
    await p.evaluate(fakeBIP, 'accepted'); await p.click('#st-install'); await p.waitForTimeout(300);
    s = await state(p);
    ok(/is installed/.test(s.t) && s.btn.join() === 'st-open', 'page: accepted -> "SnakeList is installed" + Open SnakeList');
    // keyboard: tabs move with the arrow keys
    await p.focus('#t-computer'); await p.keyboard.press('ArrowRight');
    ok(await sel(p) === 'safari' && await p.evaluate(() => document.activeElement.id === 't-safari'), 'page: ArrowRight moves to the next tab');
    ok(!p.errs.length, 'page: no console errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await page({ w: 390, ua: UA.android, standalone: true });
    const s = await state(p);
    ok(/installed app/.test(s.t) && s.btn.join() === 'st-open' && await p.evaluate(() => document.getElementById('st-web').hidden), 'page inside the installed app: "You\'re using the installed app" + Open SnakeList only');
    await p.context().close();
  }
  for (const w of [320, 360, 390, 768, 1366]) for (const dark of [false, true]) {
    const p = await page({ w, ua: w < 600 ? UA.android : UA.win, dark, h: w === 768 ? 1024 : undefined });
    ok(await over(p) <= 0, 'page ' + w + (dark ? ' dark' : '') + ': no sideways scroll');
    const imgs = await p.evaluate(async () => { const l = [...document.querySelectorAll('img')]; l.forEach((i) => { i.loading = 'eager'; }); await new Promise((r) => setTimeout(r, 1200)); return l.filter((i) => i.complete && !i.naturalWidth).map((i) => i.getAttribute('src')); });
    ok(!imgs.length, 'page ' + w + (dark ? ' dark' : '') + ': every screenshot loads ' + imgs.join(' '));
    if (dark) ok(await p.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(16, 42, 32)'), 'page ' + w + ' dark: dark page colours');
    await p.context().close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
