// Support SnakeList page (support/index.html, support/thanks/index.html, support/support.js, support/config.js) - 8 Dec 2026.
// Checks:
//  - "Support SnakeList — Coming soon": the amounts can be picked (click and keyboard) but the pay button stays disabled,
//    with the "Payments are not open yet" note, and nothing is ever sent: no checkout, no function call, no navigation
//  - the custom amount: EUR 1-500, euros, at most 2 decimals, clear messages
//  - one switch: SUPPORT_LIVE true without a functions address is still Coming soon; with one (mocked) the button opens
//    only a checkout.stripe.com address; the artifact copy's config is always Coming soon
//  - the thank-you page: the thanks ONLY when the (mocked) backend says paid; unpaid, cancelled, failure, a bad id, no
//    id and no backend each get their own honest message
//  - links: Settings > About & Help, About SnakeList (header, ending, footer), the app's footer, the other pages' footer;
//    /donate/ goes to /support/
//  - 360 px with no sideways scrolling, dark mode, 200% text, reduced motion, no hover title= tooltips
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/support-page.js [screenshot-dir]      (default screenshot dir: docs/evidence/support-v694)
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const { chromium } = pw;
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8977, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || path.join(__dirname, '..', 'docs', 'evidence', 'support-v694');
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const FN = 'https://fn.example.test/';
const LIVE_CFG = (base) => 'window.SL_SUPPORT_CONFIG = { SUPPORT_LIVE: true, functionsBase: ' + JSON.stringify(base) + ' };';

// a context: phone or desktop, light or dark; snakelist.com links served from this checkout, everything else outside
// blocked and recorded (so a request to Stripe or a function would show up)
async function ctxFor(browser, o) {
  o = o || {};
  const ctx = await browser.newContext(Object.assign(o.phone ? { viewport: { width: o.width || 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: o.width || 1366, height: 900 } },
    { colorScheme: o.dark ? 'dark' : 'light', reducedMotion: o.reduced ? 'reduce' : 'no-preference' }));
  ctx.outside = [];
  await ctx.route(/^https?:\/\//, async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') {
      if (o.config && u.pathname === '/support/config.js') return r.fulfill({ status: 200, contentType: 'application/javascript', body: o.config });
      return r.continue();
    }
    if (u.hostname === 'snakelist.com') { const res = await r.fetch({ url: BASE + u.pathname.replace(/^\//, '') + u.search }); return r.fulfill({ response: res }); }
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.abort();
    ctx.outside.push(r.request().method() + ' ' + u.href);
    if (o.backend && u.href.startsWith(FN)) return o.backend(r, u);
    if (o.stripe && u.hostname === 'checkout.stripe.com') return r.fulfill({ status: 200, contentType: 'text/html', body: '<title>mock checkout</title>' });
    return r.abort();
  });
  await ctx.addInitScript(() => {
    ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  return ctx;
}
async function page(ctx, url) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e)));
  await p.goto(BASE + url, { waitUntil: 'load' });
  await p.waitForTimeout(400);
  return p;
}
const noSideScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1);
const payState = (p) => p.evaluate(() => ({ disabled: document.getElementById('sp-pay').disabled, label: document.getElementById('sp-pay').textContent.replace(/\s+/g, ' ').trim(),
  checked: (document.querySelector('input[name="amount"]:checked') || {}).value, err: document.getElementById('sp-custom-err').textContent,
  invalid: document.getElementById('sp-custom-in').getAttribute('aria-invalid') }));
async function scrollThrough(p) {
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 700) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(60); }
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1. Coming soon ----------
  let ctx = await ctxFor(browser);
  let p = await page(ctx, 'support/');
  const h1 = await p.evaluate(() => document.querySelector('h1').textContent.replace(/\s+/g, ' ').trim());
  ok(h1 === 'Support SnakeList — Coming soon', 'the heading says "Support SnakeList — Coming soon" (' + h1 + ')');
  let s = await payState(p);
  ok(s.disabled && s.checked === '5' && /Support with €5/.test(s.label), 'pay button disabled, EUR 5 picked to start (' + s.label + ')');
  const note = await p.evaluate(() => { const n = document.getElementById('sp-pay-note'); return !n.hidden && n.textContent; });
  ok(/Payments are not open yet/.test(note || ''), 'clear text: payments are not open yet');
  ok(await p.evaluate(() => document.getElementById('sp-pay').getAttribute('aria-describedby') === 'sp-pay-note'), 'the note is tied to the button (aria-describedby)');
  const amounts = await p.evaluate(() => [...document.querySelectorAll('.sp-chip span')].map((e) => e.textContent.trim()).join(' '));
  ok(amounts === '€1 €3 €5 €10 €20 Other', 'amounts €1 / €3 / €5 / €10 / €20 + Other (' + amounts + ')');

  // click selection
  await p.click('.sp-chip:has(input[value="10"]) span');
  s = await payState(p);
  ok(s.checked === '10' && /€10/.test(s.label) && s.disabled, 'clicking €10 picks it (still disabled)');
  // keyboard selection: Tab reaches the group on the picked amount; arrows move
  await p.focus('input[name="amount"][value="10"]');
  await p.keyboard.press('ArrowRight');
  s = await payState(p);
  ok(s.checked === '20' && /€20/.test(s.label), 'ArrowRight moves to €20');
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
  s = await payState(p);
  ok(s.checked === '5', 'ArrowLeft twice goes back to €5');
  const ring = await p.evaluate(() => getComputedStyle(document.activeElement.nextElementSibling).outlineStyle);
  ok(ring !== 'none', 'the focused amount shows a focus ring (' + ring + ')');
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement.id === 'sp-custom-in'), 'Tab goes on to the custom amount box');

  // custom amount validation
  const typeAmt = async (v) => { await p.fill('#sp-custom-in', v); await p.evaluate(() => document.getElementById('sp-custom-in').blur()); await p.waitForTimeout(60); return payState(p); };
  s = await typeAmt('0.5');
  ok(s.checked === 'custom' && /smallest amount is €1/.test(s.err) && s.invalid === 'true', 'custom 0.5 -> "The smallest amount is €1."');
  s = await typeAmt('600');
  ok(/largest amount is €500/.test(s.err), 'custom 600 -> "The largest amount is €500."');
  s = await typeAmt('12.345');
  ok(/in euros/.test(s.err), 'custom 12.345 -> asks for an amount in euros');
  s = await typeAmt('abc');
  ok(/in euros/.test(s.err), 'custom abc -> asks for an amount in euros');
  s = await typeAmt('');
  ok(/enter an amount/.test(s.err), 'custom empty -> "Please enter an amount."');
  s = await typeAmt('7,50');
  ok(!s.err && s.invalid === 'false' && /Support with €7\.50/.test(s.label) && s.disabled, 'custom 7,50 -> accepted as €7.50 (still disabled)');
  s = await typeAmt('500');
  ok(!s.err && /€500/.test(s.label), 'custom 500 -> accepted');
  s = await typeAmt('1');
  ok(!s.err && /€1\b/.test(s.label), 'custom 1 -> accepted');
  const v = await p.evaluate(() => [1, '1.00', '0.99', '500.01', '€20', '20 EUR'].map((x) => window.SL_SUPPORT.validateAmount(x).ok).join());
  ok(v === 'true,true,false,false,true,true', 'page rule = backend rule (' + v + ')');

  // never a checkout: submitting (Enter, requestSubmit, a forced click) does nothing
  const url0 = p.url();
  await p.focus('#sp-custom-in'); await p.keyboard.press('Enter');
  await p.evaluate(() => document.getElementById('sp-form').requestSubmit());
  await p.evaluate(() => { const b = document.getElementById('sp-pay'); b.disabled = false; b.click(); b.disabled = true; });
  await p.waitForTimeout(800);
  ok(p.url() === url0, 'no navigation after submitting');
  ok(!ctx.outside.some((x) => /stripe|cloudfunctions|createSupportCheckout|fn\.example/.test(x)), 'no checkout or function request (' + ctx.outside.length + ' outside request(s): ' + ctx.outside.slice(0, 3).join(', ') + ')');
  // (the shared Report button that species/sl-fx.js adds to every page carries its own title= - not this page's)
  ok(!(await p.$('[title]:not(.sl-report)')), 'no hover title= tooltips on this page');
  ok(await noSideScroll(p) && !p.errs.length, 'desktop: no sideways scroll, no page errors ' + p.errs.join(' '));
  // the FAQ has what it must say
  const faq = await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => (d.open = true)); return document.getElementById('faq').textContent.replace(/\s+/g, ' '); });
  ok(/refund/i.test(faq) && /personal data/i.test(faq) && /handled by Stripe for the adult account holder/.test(faq) && /not a charity/.test(faq) && /not tax-deductible/.test(faq), 'FAQ: refunds, privacy, who receives it (the account holder), not a charity / not tax-deductible');
  const body = await p.evaluate(() => document.body.textContent.replace(/\s+/g, ' '));
  ok(/does not give you Plus/.test(body) && /SnakeList stays free/.test(body) && /hosted for free on GitHub Pages/.test(body) && /snakelist\.com domain/.test(body) && /Firebase/.test(body), 'stays free, Plus separate, the real costs (no hosting fees)');
  ok(!/donat(e|ion) to (a|our) charity|tax[- ]deductible(?! )/i.test(body.replace(/not tax-deductible/g, '').replace(/Is this a donation to a charity\?/g, '')), 'never claims to be a charity');
  await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = false)));
  await p.click('.sp-chip:has(input[value="5"]) span');
  await scrollThrough(p);
  const imgs = await p.evaluate(() => [...document.querySelectorAll('main img')].map((i) => i.complete && i.naturalWidth > 0));
  ok(imgs.length === 2 && imgs.every(Boolean), 'both snake photos load (' + imgs.length + ')');
  await p.screenshot({ path: path.join(SHOTS, 'support-desktop-light.png'), fullPage: true });
  await p.goto(BASE + 'support/?status=cancelled'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('sp-cancelled').hidden), '?status=cancelled shows "Your payment was cancelled. Nothing was charged."');
  await ctx.close();

  // ---------- 2. the one switch ----------
  ctx = await ctxFor(browser, { config: LIVE_CFG('') });
  p = await page(ctx, 'support/');
  ok(await p.evaluate(() => document.getElementById('sp-pay').disabled), 'SUPPORT_LIVE true but no functions address -> still disabled');
  await ctx.close();
  // the artifact copy's config (tools/build_artifact.py) - always Coming soon, even with an address
  ctx = await ctxFor(browser, { config: 'window.SL_SUPPORT_CONFIG = { SUPPORT_LIVE: true, functionsBase: "' + FN + '" }; window.SL_SUPPORT_FORCE_SOON = true;' });
  p = await page(ctx, 'support/');
  ok(await p.evaluate(() => document.getElementById('sp-pay').disabled && !document.getElementById('sp-pay-note').hidden), 'artifact / offline copy (SL_SUPPORT_FORCE_SOON) -> Coming soon');
  await ctx.close();
  const art = fs.readFileSync(path.join(__dirname, '..', 'tools', 'build_artifact.py'), 'utf8');
  ok(/SUPPORT_LIVE: false, functionsBase: \\"\\"/.test(art) && /SL_SUPPORT_FORCE_SOON = true/.test(art), 'the artifact build writes a Coming-soon config');
  // offline browser -> Coming soon
  ctx = await ctxFor(browser, { config: LIVE_CFG(FN) });
  await ctx.setOffline(false);
  p = await ctx.newPage();
  await p.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }));
  await p.goto(BASE + 'support/'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('sp-pay').disabled), 'offline -> Coming soon even with the switch on');
  await ctx.close();
  // later, live (mocked backend): only a checkout.stripe.com address is followed
  let sent = null;
  ctx = await ctxFor(browser, { config: LIVE_CFG(FN), stripe: true, backend: (r) => { sent = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { url: 'https://checkout.stripe.com/c/pay/cs_test_mock', id: 'cs_test_mock' } }) }); } });
  p = await page(ctx, 'support/');
  await p.click('.sp-chip:has(input[value="3"]) span');
  ok(!(await p.evaluate(() => document.getElementById('sp-pay').disabled)), 'live (mocked): the button is enabled');
  await Promise.all([p.waitForURL(/checkout\.stripe\.com/, { timeout: 5000 }).catch(() => {}), p.click('#sp-pay')]);
  ok(/checkout\.stripe\.com/.test(p.url()) && sent && sent.data.amount === 3 && /^sup_/.test(sent.data.requestId) && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(sent.data.returnBase), 'live (mocked): EUR 3 sent to createSupportCheckout, then Stripe\'s hosted page');
  await ctx.close();
  ctx = await ctxFor(browser, { config: LIVE_CFG(FN), backend: (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { url: 'https://evil.example/pay' } }) }) });
  p = await page(ctx, 'support/');
  const u1 = p.url(); await p.click('#sp-pay'); await p.waitForTimeout(700);
  ok(p.url() === u1 && /couldn't start/.test(await p.textContent('#sp-pay-err')), 'live (mocked): any other address is refused, with a message');
  await ctx.close();

  // ---------- 3. the thank-you page ----------
  const thanks = async (q, reply, o) => {
    const c = await ctxFor(browser, Object.assign({ config: LIVE_CFG(FN), backend: (r) => (typeof reply === 'number' ? r.fulfill({ status: reply, contentType: 'application/json', body: '{"error":{"message":"x","status":"INTERNAL"}}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: reply }) })) }, o || {}));
    const pg = await page(c, 'support/thanks/' + q);
    await pg.waitForFunction(() => document.getElementById('sp-ty').getAttribute('data-shown') !== 'checking', null, { timeout: 8000 }).catch(() => {});
    const r = await pg.evaluate(() => ({ shown: document.getElementById('sp-ty').getAttribute('data-shown'), text: [...document.querySelectorAll('[data-state]')].filter((e) => !e.hidden).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join('|') }));
    return { c, pg, r };
  };
  const ID = '?session_id=cs_test_a1B2c3D4e5F6g7H8';
  let t = await thanks(ID, { status: 'paid', paid: true });
  ok(t.r.shown === 'paid' && t.r.text.includes('Thank you for supporting SnakeList! Your contribution helps support the continued development of the project.'), 'paid -> the thank-you message');
  ok(!/€|\bEUR\b/.test(t.r.text), 'paid -> no amount and no name shown');
  ok(await t.pg.evaluate(() => document.getElementById('sp-snake').classList.contains('is-happy')), 'paid -> the snake illustration (happy)');
  await t.pg.waitForTimeout(2200);
  await t.pg.screenshot({ path: path.join(SHOTS, 'thanks-paid-desktop-light.png') });
  await t.c.close();
  t = await thanks(ID, { status: 'unpaid', paid: false });
  ok(t.r.shown === 'unpaid' && !/Thank you for supporting/.test(t.r.text), 'unpaid -> "This payment isn\'t complete", no thanks');
  await t.c.close();
  t = await thanks(ID, { status: 'cancelled', paid: false });
  ok(t.r.shown === 'cancelled' && /cancelled/.test(t.r.text) && !/Thank you for supporting/.test(t.r.text), 'cancelled -> "The payment was cancelled"');
  await t.pg.screenshot({ path: path.join(SHOTS, 'thanks-cancelled-desktop-light.png') });
  await t.c.close();
  t = await thanks(ID, { status: 'paid', paid: false });
  ok(t.r.shown !== 'paid', 'a half-answer (status paid, paid false) -> no thanks');
  await t.c.close();
  t = await thanks(ID, 500);
  ok(t.r.shown === 'unknown' && /can't confirm/.test(t.r.text), 'backend error -> "We can\'t confirm this payment"');
  await t.c.close();
  t = await thanks('?session_id=%3Cscript%3E', { status: 'paid', paid: true });
  ok(t.r.shown === 'unknown' && !t.c.outside.length, 'a bad session id -> cannot confirm, and the backend is not even asked');
  await t.c.close();
  t = await thanks('', { status: 'paid', paid: true });
  ok(t.r.shown === 'missing' && !t.c.outside.length, 'no session id -> "No payment to show"');
  await t.c.close();
  t = await thanks(ID, { status: 'paid', paid: true }, { config: 'window.SL_SUPPORT_CONFIG = { SUPPORT_LIVE: false, functionsBase: "" };' });
  ok(t.r.shown === 'unknown' && !t.c.outside.length, 'no backend address -> cannot confirm (never a thanks without the backend)');
  await t.c.close();
  // reduced motion: the snake is still, and dark phone screenshot
  t = await thanks(ID, { status: 'paid', paid: true }, { phone: true, dark: true, reduced: true });
  const anim = await t.pg.evaluate(() => getComputedStyle(document.querySelector('#sp-snake .body')).animationName);
  ok(anim === 'none', 'reduced motion -> no snake animation (' + anim + ')');
  ok(await noSideScroll(t.pg), 'thanks page, phone: no sideways scroll');
  await t.pg.screenshot({ path: path.join(SHOTS, 'thanks-paid-phone-dark.png') });
  await t.c.close();

  // ---------- 4. phone 360 px, dark mode, 200% text ----------
  for (const dark of [false, true]) {
    ctx = await ctxFor(browser, { phone: true, width: 360, dark });
    p = await page(ctx, 'support/');
    await scrollThrough(p);
    ok(await noSideScroll(p) && !p.errs.length, '360 px ' + (dark ? 'dark' : 'light') + ': no sideways scroll, no errors');
    const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    ok(dark ? bg === 'rgb(18, 40, 26)' : bg === 'rgb(241, 247, 238)', (dark ? 'dark' : 'light') + ' mode colours (' + bg + ')');
    if (dark) {
      const c = await p.evaluate(() => [getComputedStyle(document.querySelector('#why h2')).color, getComputedStyle(document.querySelector('.sp-chip input:checked + span')).backgroundColor]);
      ok(c[0] === 'rgb(168, 239, 148)' && c[1] === 'rgb(223, 245, 214)', 'dark: light-green headings, a soft cream picked amount (' + c.join(' / ') + ')');
    }
    await p.screenshot({ path: path.join(SHOTS, 'support-phone-' + (dark ? 'dark' : 'light') + '.png'), fullPage: true });
    await ctx.close();
  }
  ctx = await ctxFor(browser, { dark: true });
  p = await page(ctx, 'support/');
  await scrollThrough(p);
  await p.screenshot({ path: path.join(SHOTS, 'support-desktop-dark.png'), fullPage: true });
  await ctx.close();
  for (const phone of [true, false]) {
    ctx = await ctxFor(browser, { phone, width: phone ? 360 : 1280 });
    for (const u of ['support/', 'support/thanks/']) {
      p = await page(ctx, u);
      const before = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('main p')).fontSize));
      await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await p.waitForTimeout(200);
      const after = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('main p')).fontSize));
      ok(after >= before * 1.9 && await noSideScroll(p), '200% text, ' + (phone ? '360 px' : 'desktop') + ' ' + u + ': text ' + before + ' -> ' + after + ' px, no sideways scroll');
      if (phone && u === 'support/') await p.screenshot({ path: path.join(SHOTS, 'support-phone-200pct-text.png'), fullPage: false });
      await p.close();
    }
    await ctx.close();
  }

  // ---------- 5. links ----------
  ctx = await ctxFor(browser);
  p = await page(ctx, 'about-snakelist.html');
  const ab = await p.evaluate(() => ({ nav: !!document.querySelector('.site-top nav a[href="support/"]'), end: !!document.querySelector('#ab-support-link[href="support/"]'), foot: !!document.querySelector('.site-foot a[href="support/"]') }));
  ok(ab.nav && ab.end && ab.foot, 'About SnakeList links to Support (header menu, ending, footer)');
  await Promise.all([p.waitForURL(/\/support\/$/), p.click('.site-foot a[href="support/"]')]);
  ok(/Coming soon/.test(await p.textContent('h1')), 'About SnakeList footer -> the Support page');
  for (const f of ['about.html', 'install.html', 'privacy.html', 'terms.html']) {
    await p.goto(BASE + f);
    ok(await p.evaluate(() => !!document.querySelector('.site-foot a[href="support/"]') && !!document.querySelector('.site-top nav a[href="support/"]')), f + ': Support in the menu and the footer');
  }
  await p.goto(BASE + 'donate/'); await p.waitForURL(/\/support\/$/, { timeout: 5000 }).catch(() => {});
  ok(/\/support\/$/.test(p.url()), '/donate/ -> /support/');
  const ROOT = path.join(__dirname, '..'); const sm = [...fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/snakelist\.com\/(sitemap-[a-z]+\.xml)<\/loc>/g)].map((m) => fs.readFileSync(path.join(ROOT, m[1]), 'utf8')).join(''); // seo-p19: the sitemap index's children
  ok(sm.includes('<loc>https://snakelist.com/support/</loc>'), 'sitemap.xml lists /support/');
  await ctx.close();

  // the app: Settings > About & Help, and the footer
  ctx = await ctxFor(browser);
  p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e)));
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(800);
  await p.click('#hero-cue').catch(() => {});
  await p.waitForTimeout(900);
  const foot = await p.evaluate(() => { const a = document.getElementById('sl-foot-support'); return a && a.getAttribute('href'); });
  ok(foot === 'https://snakelist.com/support/', 'the app footer has "Support SnakeList" (' + foot + ')');
  await p.click('#set-btn'); await p.waitForTimeout(400);
  await p.click('#sst-about'); await p.waitForTimeout(300);
  const row = await p.evaluate(() => { const a = document.getElementById('ss-support'); if (!a) return null; const r = a.closest('.sl-srow'); const b = a.getBoundingClientRect(); return { href: a.getAttribute('href'), text: r.textContent.replace(/\s+/g, ' '), vis: b.width > 0 && b.height > 0 }; });
  ok(row && row.vis && row.href === 'support/' && /Support SnakeList/.test(row.text) && /coming soon/i.test(row.text), 'Settings > About & Help: "Support SnakeList" row with an Open link');
  await p.screenshot({ path: path.join(SHOTS, 'app-settings-about-help.png') });
  await Promise.all([p.waitForURL(/\/support\/$/, { timeout: 10000 }).catch(() => {}), p.click('#ss-support')]);
  ok(/\/support\/$/.test(p.url()), 'Settings -> Open goes to the Support page');
  ok(!p.errs.length, 'the app: no page errors ' + p.errs.slice(0, 2).join(' '));
  await ctx.close();

  await browser.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
