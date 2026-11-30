// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/consent.js [screenshot-dir]
// Cookie and ad consent (sl-consent.js), on for everyone since 1 Dec 2026 (it was the "cookies" preview):
// - Google Consent Mode v2 is "denied" before any Google tag.
// - Outside Europe (America/New_York): no AdSense / DoubleClick request and no ad cookie before an answer, on the app
//   and on every other page; Reject = limited, non-personalised ads; Accept = the ads script; Manage saves each switch,
//   and Cookie choices (footer, Settings) opens it again with the saved switches.
// - Europe (Europe/Lisbon, Europe/Paris): only Google's own consent message (the Privacy & messaging tag, faked here
//   with a TCF v2.2 API) is loaded; the AdSense script waits for a valid TCF answer; without Google's message (not
//   published) there are no ads at all and SnakeList's own bar asks about analytics only; a gdprApplies=false answer
//   means the rules for everywhere else.
// - Pages with data-noads (a photo still waiting for permission) never load ads.
// - Auto-placed ads never stay inside the card grid, a panel, the Christmas Cabin or the events.
// Google's servers are never reached: every outside request is logged and answered with a small fake (or refused).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } else passes++; };
const AD = /googlesyndication\.com|doubleclick\.net|googleadservices\.com|adtrafficquality\.google/;
const FC = /fundingchoicesmessages\.google\.com/;
const AD_COOKIE = /(^|; )(__gads|__gpi|__eoi|_gcl|IDE|test_cookie|DSID|FCNEC)/;
// the fake AdSense script: notes what the page had told Google (and whether a TCF answer existed) before it ran
const FAKE_ADS = `(function(){
  window.__adsAt = { dl: JSON.parse(JSON.stringify((window.dataLayer||[]).map(function(a){return [].slice.call(a);}))), npa: (window.adsbygoogle||{}).requestNonPersonalizedAds, tc: window.__tcNow || null };
})();`;
// the fake Google consent message (Privacy & messaging tag): with window.__fakeCmp = 'eea' it is a TCF v2.2 CMP for a
// visitor in the EEA (an earlier answer is kept in localStorage fake-tc, as Google keeps it in its own cookie);
// 'none' = the visitor is outside the EEA (gdprApplies false); anything else = no message published (nothing happens)
const FAKE_FC = `(function(){
  var mode = window.__fakeCmp; if (mode !== 'eea' && mode !== 'none') return;
  var L = [];
  function data(st) { var a = localStorage.getItem('fake-tc'); if (mode === 'none') return { gdprApplies: false, eventStatus: 'tcloaded' };
    if (a == null) return { gdprApplies: true, eventStatus: 'cmpuishown' };
    var y = a === 'yes', c = {}; [1,2,3,4,5,6,7,8,9,10].forEach(function(i){ c[i] = y; });
    return { gdprApplies: true, eventStatus: st || 'tcloaded', tcString: 'FAKE-' + a, purpose: { consents: c }, vendor: { consents: { 755: y } } }; }
  window.__tcfapi = function (cmd, v, cb) { if (cmd === 'addEventListener') { L.push(cb); setTimeout(function(){ var d = data(); window.__tcNow = d.tcString || null; cb(d, true); }, 50); } };
  window.googlefc = { showRevocationMessage: function () { window.__revoked = (window.__revoked || 0) + 1; } };
  window.__cmpAnswer = function (yes) { localStorage.setItem('fake-tc', yes ? 'yes' : 'no'); var d = data('useractioncomplete'); window.__tcNow = d.tcString; L.forEach(function (cb) { cb(d, true); }); };
})();`;

async function page(b, opts, seed) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.errs = errs;
  p.ext = [];
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url(); p.ext.push({ u, t: Date.now() });
    if (/adsbygoogle\.js/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_ADS });
    if (FC.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_FC });
    if (/googletagmanager\.com\/gtag/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.__gaLoaded=1;' });
    return r.abort();
  });
  await p.addInitScript((seed) => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen']) localStorage.setItem(k, '1');
    Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, seed[k]));
  }, seed || {});
  return p;
}
const consentCalls = (p) => p.evaluate(() => (window.dataLayer || []).filter((a) => a[0] === 'consent').map((a) => [a[1], a[2]]));
const last = (calls) => { const o = {}; calls.forEach((c) => Object.assign(o, c[1])); return o; };
const cookies = (p) => p.evaluate(() => document.cookie);
const adsReq = (p) => p.ext.filter((x) => AD.test(x.u));
const fcReq = (p) => p.ext.filter((x) => FC.test(x.u));
const adCookies = async (p) => AD_COOKIE.test(await cookies(p)) || (await p.context().cookies()).some((c) => !/^(127\.0\.0\.1|localhost)$/.test(c.domain));
const NET = [];
const netlog = (label, p) => { const h = {}; p.ext.forEach((x) => { const k = x.u.replace(/^https?:\/\/([^/]+).*$/, '$1'); h[k] = (h[k] || 0) + 1; }); NET.push(label + ': ' + (Object.keys(h).map((k) => k + ' x' + h[k]).join(', ') || 'none')); };
async function appReady(p) {
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  // into SnakeList past the opening photo (pop-ups wait while it is there)
  for (let k = 0; k < 30 && !(await p.evaluate(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'))); k++) {
    await p.mouse.move(200, 300).catch(() => {}); await p.mouse.wheel(0, 400).catch(() => {});
    await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(400);
  }
  await p.waitForFunction(() => !document.documentElement.classList.contains('sl-prompt-hold'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(500);
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.png' }); };

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--disable-gpu'] });
  const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' };
  const phone = { ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' };

  // ---------- outside Europe, the app: nothing before the answer, then Manage ----------
  for (const [label, opts] of [['desktop', desk], ['phone', phone]]) {
    console.log('--- app, New York, ' + label);
    const p = await page(b, { ...opts, timezoneId: 'America/New_York' });
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await appReady(p);
    const c0 = await consentCalls(p);
    ok(c0.length && c0[0][0] === 'default' && ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => c0[0][1][k] === 'denied') && c0[0][1].wait_for_update === 500,
      label + ': Consent Mode v2 default is denied for all four, with wait_for_update');
    ok(await p.evaluate(() => { const d = window.dataLayer; const i = d.findIndex((a) => a[0] === 'consent' && a[1] === 'default'), j = d.findIndex((a) => a[0] === 'config'); return i >= 0 && j > i; }), label + ': the default comes before the Google tag config');
    await p.evaluate(() => window.SL_3P && window.SL_3P()); // the moment the app loads Google's scripts
    await p.waitForTimeout(3500);
    ok(!adsReq(p).length, label + ': no AdSense / DoubleClick request before an answer (' + adsReq(p).map((x) => x.u).join(' ') + ')');
    ok(!/(^|; )(_ga|_gid|__gads|__gpi|__eoi|_gcl)/.test(await cookies(p)), label + ': no analytics or ad cookies before an answer');
    await p.evaluate(() => window.SL_showCookies());
    await p.waitForSelector('#ck-bar:not([hidden])', { timeout: 5000 });
    const btns = await p.$$eval('#ck-bar button', (l) => l.filter((x) => !x.hidden && x.offsetParent !== null).map((x) => x.innerText.trim()));
    ok(btns.join('|') === 'Reject|Manage|Accept cookies', label + ': the bar offers Reject, Manage, Accept (' + btns.join('|') + ')');
    ok(await p.$eval('#ck-bar .ck-ads', (x) => !x.hidden), label + ': outside Europe the bar mentions ads');
    const r = await p.$eval('#ck-bar', (x) => { const r = x.getBoundingClientRect(); return { h: r.height, b: innerHeight - r.bottom }; });
    ok(r.h < (label === 'phone' ? 190 : 110), label + ': the bar stays small (' + Math.round(r.h) + ' px high)');
    await shot(p, 'app-' + label + '-banner');
    await p.click('#ck-more');
    await p.waitForSelector('#slc-manage .slc-panel', { timeout: 3000 });
    ok(await p.$$eval('#slc-manage .slc-sw', (l) => l.map((x) => x.id).join(',')) === 'slc-an,slc-ads', label + ': Manage shows the Analytics and Advertising switches (Essential always on)');
    await shot(p, 'app-' + label + '-manage');
    await p.click('#slc-an'); // analytics on, ads stay off
    await p.click('#slc-manage .slc-save');
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => localStorage.getItem('sl-consent') === 'yes' && localStorage.getItem('sl-ads') === 'no'), label + ': Save choices stores analytics yes, ads no');
    const u = last(await consentCalls(p));
    ok(u.analytics_storage === 'granted' && u.ad_storage === 'denied' && u.ad_user_data === 'denied' && u.ad_personalization === 'denied', label + ': Consent Mode now: analytics granted, ads denied ' + JSON.stringify(u));
    ok(await p.evaluate(() => document.getElementById('ck-bar').hidden && !document.getElementById('slc-manage')), label + ': the bar and the panel are gone');
    await p.waitForTimeout(600);
    ok(adsReq(p).length === 1, label + ': the AdSense script loads after the answer');
    ok(await p.evaluate(() => window.__adsAt && window.__adsAt.npa === 1), label + ': ...asking for non-personalised ads');
    // the ad guard: an auto-placed ad inside the card grid is taken out, one between the page's own parts stays
    await p.evaluate(() => { const g = document.getElementById('grid'); const a = document.createElement('div'); a.className = 'google-auto-placed'; a.id = 'ad-in'; a.innerHTML = '<ins class="adsbygoogle"></ins>'; g.insertBefore(a, g.children[3]);
      const z = document.createElement('div'); z.className = 'google-auto-placed'; z.id = 'ad-out'; z.innerHTML = '<ins class="adsbygoogle"></ins>'; document.body.appendChild(z);
      const s = document.querySelector('.sl-achdlg') || document.body; const y = document.createElement('ins'); y.className = 'adsbygoogle'; y.id = 'ad-dlg'; (document.querySelector('.sl-achbox') || s).appendChild(y); });
    await p.waitForTimeout(100);
    ok(await p.evaluate(() => !document.getElementById('ad-in') && !!document.getElementById('ad-out')), label + ': an auto-placed ad inside the cards is removed, one outside stays');
    ok(await p.evaluate(() => !document.querySelector('.sl-achbox') || !document.getElementById('ad-dlg')), label + ': an auto-placed ad inside a panel is removed');
    // Cookie choices in Settings and the footer open the panel again with the saved switches
    ok(await p.evaluate(() => !document.getElementById('sl-foot-ck').hidden), label + ': the footer has Cookie choices');
    await p.evaluate(() => window.SL_OPEN_SETTINGS());
    await p.evaluate(() => { const t = document.getElementById('sst-about'); if (t) t.click(); }); // (v6.28 Settings tabs: Cookie choices is under About & Help)
    await p.waitForSelector('#ss-ck', { timeout: 3000 });
    await p.click('#ss-ck');
    await p.waitForSelector('#slc-manage', { timeout: 3000 });
    ok(await p.evaluate(() => document.getElementById('slc-an').getAttribute('aria-checked') === 'true' && document.getElementById('slc-ads').getAttribute('aria-checked') === 'false'), label + ': Settings > Cookie choices shows the saved choice');
    await p.keyboard.press('Escape');
    ok(await p.evaluate(() => !document.getElementById('slc-manage')), label + ': Escape closes the panel');
    ok(!p.errs.length, label + ': no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // ---------- Reject and Accept ----------
  for (const [label, btn, want, npa] of [['Reject', '#ck-no', 'denied', 1], ['Accept', '#ck-yes', 'granted', 0]]) {
    console.log('--- app, New York, ' + label);
    const p = await page(b, { ...desk, timezoneId: 'America/New_York' });
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await appReady(p);
    await p.evaluate(() => { window.SL_3P && window.SL_3P(); window.SL_showCookies(); });
    await p.waitForSelector('#ck-bar:not([hidden])', { timeout: 5000 });
    await p.waitForTimeout(3000);
    ok(!adsReq(p).length, label + ': no ad request while the question is open');
    await p.click(btn);
    await p.waitForTimeout(800);
    const u = last(await consentCalls(p));
    ok(['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => u[k] === want), label + ': Consent Mode is ' + want + ' for all four ' + JSON.stringify(u));
    ok(await p.evaluate(() => localStorage.getItem('sl-consent') + '/' + localStorage.getItem('sl-ads')) === (npa ? 'no/no' : 'yes/yes'), label + ': the choice is stored');
    ok(await p.evaluate((n) => window.__adsAt && window.__adsAt.npa === n, npa), label + ': ads load ' + (npa ? 'limited (non-personalised)' : 'personalised'));
    if (npa) ok(!/(^|; )(_ga|_gid|__gads|__gpi|__eoi|_gcl)/.test(await cookies(p)), label + ': still no analytics or ad cookies');
    // the choice is remembered: after a reload the stored answer is told to Google before its scripts
    await p.reload({ waitUntil: 'load' }); await appReady(p);
    const c = await consentCalls(p);
    ok(c.length >= 2 && c[1][0] === 'update' && c[1][1].ad_storage === want, label + ': after a reload the stored choice is applied straight away');
    ok(await p.evaluate(() => document.getElementById('ck-bar').hidden), label + ': and not asked again');
    await p.context().close();
  }

  // ---------- an older answer (before ads were asked about) ----------
  {
    console.log('--- app, older "yes"');
    const p = await page(b, { ...desk, timezoneId: 'America/Chicago' }, { 'sl-consent': 'yes' });
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await appReady(p);
    const u = last(await consentCalls(p));
    ok(u.analytics_storage === 'granted' && u.ad_storage === 'denied', 'an older "yes" keeps analytics, ads stay not personalised ' + JSON.stringify(u));
    await p.context().close();
  }

  // ---------- Europe with Google's consent message (faked) ----------
  {
    console.log('--- app, Lisbon, Google consent message');
    const p = await page(b, { ...desk, timezoneId: 'Europe/Lisbon' });
    await p.addInitScript(() => { window.__fakeCmp = 'eea'; });
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await appReady(p);
    ok(await p.evaluate(() => window.SLC && window.SLC.strict), 'Lisbon counts as Europe');
    await p.evaluate(() => window.SL_3P && window.SL_3P());
    await p.waitForFunction(() => window.SLC.cmpHandles(), null, { timeout: 10000 });
    ok(fcReq(p).length === 1, 'Google\'s consent message (Privacy & messaging tag) is loaded');
    await p.waitForTimeout(2500);
    ok(!adsReq(p).length, 'no AdSense / DoubleClick request before an answer in Google\'s message (' + adsReq(p).map((x) => x.u).join(' ') + ')');
    await p.evaluate(() => window.SL_showCookies());
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.getElementById('ck-bar').hidden), 'SnakeList\'s own bar is not shown when Google\'s message handles it');
    ok(!(await adCookies(p)) && !/(^|; )_ga/.test(await cookies(p)), 'no ad or analytics cookies before the answer in Google\'s message');
    await p.evaluate(() => window.__cmpAnswer(false));
    await p.waitForFunction(() => window.__adsAt, null, { timeout: 8000 }).catch(() => {});
    let u = last(await consentCalls(p));
    ok(['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => u[k] === 'denied') && await p.evaluate(() => localStorage.getItem('sl-consent')) === 'no', '"Do not consent" there keeps everything denied');
    ok(adsReq(p).length === 1 && await p.evaluate(() => window.__adsAt.tc === 'FAKE-no' && window.__adsAt.dl[0][2].ad_storage === 'denied'), 'then the AdSense script loads with the TCF "no" answer (Google: limited ads, no cookies)');
    ok(await p.evaluate(() => window.__adsAt.npa === undefined), 'in Europe SnakeList does not force non-personalised ads (Google\'s message decides)');
    ok(!(await adCookies(p)), 'still no ad cookies');
    await p.evaluate(() => window.__cmpAnswer(true));
    u = last(await consentCalls(p));
    ok(['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => u[k] === 'granted') && await p.evaluate(() => localStorage.getItem('sl-consent')) === 'yes', '"Consent" there grants all four and turns on Picked for you');
    await p.evaluate(() => window.SL_OPEN_SETTINGS()); await p.evaluate(() => { const t = document.getElementById('sst-about'); if (t) t.click(); });
    await p.waitForSelector('#ss-ck', { timeout: 3000 }); await p.click('#ss-ck');
    ok(await p.evaluate(() => window.__revoked === 1 && !document.getElementById('slc-manage')), 'Settings > Cookie choices reopens Google\'s message');
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    netlog('app Lisbon (Google message)', p);
    // the next visit: the stored answer in Google's message is read straight away
    await p.reload({ waitUntil: 'load' }); p.ext.length = 0; await appReady(p);
    await p.evaluate(() => window.SL_3P && window.SL_3P());
    await p.waitForFunction(() => window.__adsAt, null, { timeout: 10000 }).catch(() => {});
    ok(adsReq(p).length === 1 && await p.evaluate(() => window.__adsAt && window.__adsAt.tc === 'FAKE-yes'), 'next visit: ads load once Google\'s message has given the stored answer');
    await p.context().close();
  }
  {
    console.log('--- app, Lisbon, no Google message published');
    const p = await page(b, { ...desk, timezoneId: 'Europe/Lisbon' });
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await appReady(p);
    await p.evaluate(() => window.SL_3P && window.SL_3P());
    await p.waitForFunction(() => window.SLC.known(), null, { timeout: 15000 });
    await p.evaluate(() => window.SL_showCookies());
    await p.waitForSelector('#ck-bar:not([hidden])', { timeout: 5000 });
    ok(await p.$eval('#ck-bar .ck-ads', (x) => x.hidden), 'no message: SnakeList\'s bar asks about analytics only');
    await shot(p, 'app-desktop-banner-europe');
    await p.click('#ck-yes'); await p.waitForTimeout(1500);
    ok(!adsReq(p).length, 'no message: no AdSense request even after "Accept cookies" (' + adsReq(p).map((x) => x.u).join(' ') + ')');
    const u = last(await consentCalls(p));
    ok(u.analytics_storage === 'granted' && u.ad_storage === 'denied' && u.ad_personalization === 'denied', 'no message: analytics yes, ads stay denied ' + JSON.stringify(u));
    ok(!(await adCookies(p)), 'no message: no ad cookies');
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    netlog('app Lisbon (no message)', p);
    await p.context().close();
  }

  // ---------- the other pages ----------
  {
    console.log('--- privacy page, Paris, no Google message yet');
    const p = await page(b, { ...desk, timezoneId: 'Europe/Paris' });
    await p.goto(BASE + 'privacy.html', { waitUntil: 'load' });
    await p.waitForSelector('#slc-bar:not([hidden])', { timeout: 15000 });
    ok(await p.$eval('#slc-bar p', (x) => !/ads/.test(x.textContent)), 'Europe without Google\'s message: the bar asks about analytics only');
    ok(!adsReq(p).length && fcReq(p).length === 1, 'only Google\'s consent message tag is requested, no AdSense / DoubleClick');
    await p.click('#slc-bar .slc-more');
    ok(await p.evaluate(() => !document.getElementById('slc-ads') && /Google's own consent message/.test(document.getElementById('slc-manage').textContent)), 'Manage: no ad switch, it explains Google\'s message');
    await shot(p, 'page-desktop-manage-europe');
    await p.click('#slc-manage .slc-yes'); await p.waitForTimeout(1200);
    const u = last(await consentCalls(p));
    ok(u.analytics_storage === 'granted' && u.ad_storage === 'denied', 'Accept all there: analytics yes, ads stay denied until Google\'s message ' + JSON.stringify(u));
    ok(!adsReq(p).length && !(await adCookies(p)), 'and still no ads script, no ad cookies');
    netlog('privacy Paris (no message)', p);
    await p.context().close();
  }
  {
    console.log('--- about page, Lisbon, Google says: not in the EEA');
    const p = await page(b, { ...desk, timezoneId: 'Europe/Lisbon' });
    await p.addInitScript(() => { window.__fakeCmp = 'none'; });
    await p.goto(BASE + 'about-snakelist.html', { waitUntil: 'load' });
    await p.waitForSelector('#slc-bar:not([hidden])', { timeout: 15000 });
    ok(await p.evaluate(() => window.SLC.strict === false) && await p.$eval('#slc-bar p', (x) => /ads/.test(x.textContent)), 'gdprApplies=false: the rules for everywhere else (the bar asks about ads too)');
    ok(!adsReq(p).length, 'gdprApplies=false: no ads script before an answer');
    await p.click('#slc-bar .slc-yes'); await p.waitForTimeout(1200);
    ok(adsReq(p).length === 1 && await p.evaluate(() => window.__adsAt && window.__adsAt.npa === 0), 'gdprApplies=false: Accept loads the ads script');
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  for (const [label, opts, scheme] of [['phone', phone, 'light'], ['desktop', desk, 'light'], ['phone-dark', phone, 'dark'], ['desktop-dark', desk, 'dark']]) {
    console.log('--- species page, New York, ' + label);
    const p = await page(b, { ...opts, timezoneId: 'America/New_York', colorScheme: scheme });
    await p.goto(BASE + 'species/viperine-snake-natrix-maura.html', { waitUntil: 'load' });
    await p.waitForSelector('#slc-bar:not([hidden])', { timeout: 15000 });
    await p.waitForTimeout(1500);
    await shot(p, 'page-' + label + '-banner');
    if (label !== 'phone') { await p.click('#slc-bar .slc-more'); await shot(p, 'page-' + label + '-manage'); await p.context().close(); continue; }
    ok(!adsReq(p).length && !fcReq(p).length, 'species page: no ad request before an answer');
    ok(!(await adCookies(p)), 'species page: no ad cookies before an answer');
    ok(await p.evaluate(() => !!document.querySelector('footer [data-slc-open]')), 'species page: the footer has Cookie choices');
    await p.click('#slc-bar .slc-more');
    await p.click('#slc-manage .slc-no');
    await p.waitForTimeout(600);
    const u = last(await consentCalls(p));
    ok(['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => u[k] === 'denied'), 'species page: Reject all keeps everything denied');
    ok(adsReq(p).length === 1 && await p.evaluate(() => window.__adsAt.npa === 1), 'species page: then limited, non-personalised ads');
    ok(!(await adCookies(p)), 'species page: no ad cookies after Reject');
    ok(await p.evaluate(() => document.getElementById('slc-bar').hidden), 'species page: the bar is gone');
    // Manage: the switches are saved, and come back after a reload from Cookie choices
    await p.click('footer [data-slc-open]');
    ok(await p.evaluate(() => !!document.getElementById('slc-manage')), 'species page: Cookie choices opens the panel again');
    await p.click('#slc-ads'); await p.click('#slc-manage .slc-save'); await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !document.querySelector('#slc-bar:not([hidden])')), 'species page: not asked again after a reload');
    await p.click('footer [data-slc-open]');
    ok(await p.evaluate(() => document.getElementById('slc-an').getAttribute('aria-checked') === 'false' && document.getElementById('slc-ads').getAttribute('aria-checked') === 'true'), 'species page: Manage switches persist (analytics off, ads on)');
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    netlog('species page New York', p);
    await p.context().close();
  }
  {
    console.log('--- species page whose photo waits for permission (data-noads), New York and Lisbon');
    for (const tz of ['America/New_York', 'Europe/Lisbon']) {
      const p = await page(b, { ...desk, timezoneId: tz });
      await p.addInitScript(() => { window.__fakeCmp = 'eea'; localStorage.setItem('fake-tc', 'yes'); });
      await p.goto(BASE + 'species/barkly-tableland-death-adder-acanthophis-hawkei.html', { waitUntil: 'load' });
      await p.waitForSelector('#slc-bar:not([hidden])', { timeout: 15000 });
      ok(await p.$eval('#slc-bar p', (x) => !/ads/.test(x.textContent)), tz + ': no-ads page: the bar asks about analytics only');
      await p.click('#slc-bar .slc-yes'); await p.waitForTimeout(2500);
      ok(!adsReq(p).length && !fcReq(p).length, tz + ': no-ads page: no ads script and no consent message, even after Accept');
      ok(await p.evaluate(() => localStorage.getItem('sl-ads') === null), tz + ': no-ads page: Accept there does not answer about ads');
      netlog('no-ads species page ' + tz, p);
      await p.context().close();
    }
  }
  {
    console.log('--- species page, New York, Accept');
    const p = await page(b, { ...desk, timezoneId: 'America/New_York' });
    await p.goto(BASE + 'species/viperine-snake-natrix-maura.html', { waitUntil: 'load' });
    await p.waitForSelector('#slc-bar:not([hidden])', { timeout: 15000 });
    await p.click('#slc-bar .slc-yes'); await p.waitForTimeout(1200);
    ok(adsReq(p).length === 1 && await p.evaluate(() => window.__adsAt && window.__adsAt.npa === 0), 'Accept: the ads script loads, personalised ads allowed');
    const u = last(await consentCalls(p));
    ok(['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].every((k) => u[k] === 'granted'), 'Accept: Consent Mode granted for all four');
    // the placement guard on a species page: inside the photo / map an ad is removed
    await p.evaluate(() => { const f = document.querySelector('.sp-photo'); const a = document.createElement('div'); a.className = 'google-auto-placed'; a.id = 'ad-ph'; a.innerHTML = '<ins class="adsbygoogle"></ins>'; f.appendChild(a); });
    await p.waitForTimeout(100);
    ok(await p.evaluate(() => !document.getElementById('ad-ph')), 'species page: an auto-placed ad inside the photo is removed');
    await p.context().close();
  }
  {
    console.log('--- the guard selectors match the current pieces (Advent Calendar dialog, Cabin, events, New Year, photo viewer, 3D)');
    const p = await page(b, { ...desk, timezoneId: 'America/New_York' }, { 'sl-consent': 'no', 'sl-ads': 'no' });
    await p.goto(BASE + 'privacy.html', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__adsAt, null, { timeout: 15000 });
    const res = await p.evaluate(() => {
      const mk = (html) => { const w = document.createElement('div'); w.innerHTML = html; const el = w.firstElementChild; document.body.appendChild(el); return el; };
      const parts = { advent: '<div class="sl-achdlg sl-ev-dlg"><div class="sl-achbox"><div class="sl-ev-body"></div></div></div>',
        cabin: '<section id="xm-cabin" class="xc"><div class="in"></div></section>', countdown: '<div id="sl-ev-pub" class="sl-ev-pubwrap"><div></div></div>',
        newyear: '<div class="sl-ny-top"><span></span></div>', viewer: '<div class="photo-lightbox" role="dialog"><div class="pl-frame"></div></div>',
        three: '<div class="sl3d-bd"><div></div></div>', map: '<div class="map-wrap"><div class="leaflet-container"></div></div>', header: '<header><div></div></header>' };
      const out = {};
      Object.keys(parts).forEach((k) => { const el = mk(parts[k]); const t = el.querySelector('div,span') || el; const a = document.createElement('div'); a.className = 'google-auto-placed'; a.id = 'g-' + k; a.innerHTML = '<ins class="adsbygoogle"></ins>'; t.appendChild(a); });
      return new Promise((r) => setTimeout(() => { Object.keys(parts).forEach((k) => { out[k] = !document.getElementById('g-' + k); }); r(out); }, 150));
    });
    ok(Object.values(res).every(Boolean), 'auto-placed ads are removed from ' + Object.keys(res).filter((k) => res[k]).join(', ') + (Object.values(res).every(Boolean) ? '' : ' (kept in: ' + Object.keys(res).filter((k) => !res[k]).join(', ') + ')'));
    await p.context().close();
  }
  await b.close();
  console.log('--- outside requests (all answered with fakes or refused)'); NET.forEach((x) => console.log('  ' + x));
  console.log(passes + ' passed, ' + fails + ' failed'); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
