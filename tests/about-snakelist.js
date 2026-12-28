// About SnakeList page (about-snakelist.html, about/about.css, about/about.js, about/stats.json) - Eduardo, 8 Dec 2026
// (checklist "8 Dec - About SnakeList page", AB rows). Checks:
//  - it opens from the app's own entry point (the footer's "SnakeList" link at the bottom of SnakeList)
//  - desktop 1280 and phone 390, light and dark: no sideways scrolling, no page errors, every picture loads
//  - its numbers are the app's numbers: species total, living species, countries (+ territories) as the Map tab counts
//    them, families on the checklist cards, and the version
//  - honest status labels, worked out from events/config.js and today's date: Christmas 2026 Live only while it runs,
//    New Year 2026-27 Preview, SnakeList Plus Coming soon while its checkout isn't live ("Payments aren't switched on yet")
//  - the timeline's month filter and "Show every milestone", the before/after slider, the section links, all local
//    links reach a real file, no hover title= tooltips, reduced motion shows everything at once
//  - the app's new ?tab=updates link opens the list of every SnakeList update
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/about-snakelist.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8985, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
const cfg = require(path.join(__dirname, '..', 'events', 'config.js'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const num = s => +String(s).replace(/[^\d]/g, '');

async function ctxFor(browser, phone, dark, extra) {
  const ctx = await browser.newContext(Object.assign(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
    { colorScheme: dark ? 'dark' : 'light' }, extra || {}));
  // the app's links point at https://snakelist.com/... - serve those from this checkout; everything else outside is blocked
  await ctx.route(/^https?:\/\//, async r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return r.continue();
    if (u.hostname === 'snakelist.com' || u.hostname === 'www.snakelist.com') { const res = await r.fetch({ url: BASE + u.pathname.replace(/^\//, '') + u.search }); return r.fulfill({ response: res }); }
    return r.abort();
  });
  await ctx.addInitScript(() => {
    ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  return ctx;
}
async function scrollThrough(p) {
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(90); }
  await p.waitForTimeout(700);
}

(async () => {
  const browser = await chromium.launch();

  // ---------- 1. the app: its own numbers, and the entry point ----------
  const actx = await ctxFor(browser, false, false);
  const ap = await actx.newPage(), aerr = [];
  ap.on('pageerror', e => aerr.push(String(e)));
  await ap.goto(BASE + 'index.html?tab=map', { waitUntil: 'load', timeout: 120000 });
  let app = null;
  for (let i = 0; i < 60 && !app; i++) {
    await ap.waitForTimeout(500);
    app = await ap.evaluate(() => {
      const t = document.body.textContent.replace(/\s+/g, ' ');
      const m = /All ([\d,]+) living species · found across (\d+) countries \(\+(\d+) territories\)/.exec(t);
      const s = /Snakes seen\s*\d+\s*of\s*([\d,]+)/.exec(t);
      if (!m || !s) return null;
      const fams = new Set([].slice.call(document.querySelectorAll('.card[data-id][data-family]')).map(c => c.getAttribute('data-family')).filter(Boolean));
      return { living: m[1], countries: m[2], territories: m[3], species: s[1], families: fams.size, cards: document.querySelectorAll('.card[data-id]').length,
        version: ((document.querySelector('.sl-ver') || {}).textContent || '').trim() };
    });
  }
  ok(!!app, 'the app shows its Map count line and Snakes seen total' + (app ? ' (' + JSON.stringify(app) + ')' : ''));
  const foot = await ap.evaluate(() => { const a = document.querySelector('#sl-foot a[href*="about-snakelist"]'); return a ? a.getAttribute('href') : null; });
  ok(!!foot, 'the app footer links to About SnakeList (' + foot + ')');
  if (foot) {
    await ap.evaluate(() => { const a = document.querySelector('#sl-foot a[href*="about-snakelist"]'); a.removeAttribute('target'); a.scrollIntoView(); });
    await Promise.all([ap.waitForNavigation({ timeout: 60000 }), ap.click('#sl-foot a[href*="about-snakelist"]')]);
    const h1 = await ap.textContent('h1');
    ok(/about-snakelist\.html/.test(ap.url()) && /story behind a growing world of snakes/i.test(h1), 'clicking it opens the new About SnakeList page ("' + h1.trim() + '")');
  }
  ok(aerr.length === 0, 'no page errors in the app (' + aerr.slice(0, 2).join(' | ') + ')');
  await actx.close();

  // ---------- 2. the About page in four looks ----------
  const now = Date.now();
  const wall = iso => { const m = /^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(iso); return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime(); };
  const xm = cfg.events.find(e => e.id === 'xmas2026');
  const xs = xm.local ? wall(xm.start) : Date.parse(xm.start), xe = xm.local ? wall(xm.end) : Date.parse(xm.end);
  const wantX = now >= xe ? 'Ended' : (now >= xs && (cfg.xmasPublic === true || cfg.xmasPublic === 'auto')) ? 'Live' : 'Coming soon';
  const plusLive = cfg.subscription.stripe.mode === 'live' && cfg.subscription.stripe.priceId;
  for (const [phone, dark] of [[false, false], [false, true], [true, false], [true, true]]) {
    const tag = (phone ? 'phone 390' : 'desktop 1280') + (dark ? ' dark' : ' light');
    const ctx = await ctxFor(browser, phone, dark);
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(BASE + 'about-snakelist.html', { waitUntil: 'load', timeout: 120000 });
    await scrollThrough(p);
    // the strip of old versions scrolls sideways on a phone: bring each picture in so its lazy loading starts
    await p.evaluate(async () => { const s = document.querySelector('.ab-strip'); if (!s) return; s.scrollIntoView({ block: 'center' });
      for (let x = 0; x <= s.scrollWidth; x += 150) { s.scrollLeft = x; await new Promise(r => setTimeout(r, 120)); } await new Promise(r => setTimeout(r, 900)); s.scrollLeft = 0; });
    await p.waitForFunction(() => document.documentElement.getAttribute('data-ab-stats') && document.documentElement.getAttribute('data-ab-events'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(1600); // count-up finishes
    const r = await p.evaluate(() => {
      const q = s => document.querySelector(s), qa = s => [].slice.call(document.querySelectorAll(s));
      const txt = s => ((q(s) || {}).textContent || '').trim();
      const imgs = qa('main img').filter(i => !i.closest('[hidden]')); // a milestone folded away loads its picture when shown
      return {
        over: document.documentElement.scrollWidth - window.innerWidth,
        stats: document.documentElement.getAttribute('data-ab-stats'), events: document.documentElement.getAttribute('data-ab-events'),
        species: txt('[data-count="species"]'), living: txt('.ab-numbers [data-stat="living"]'), countries: txt('[data-count="countries"]'),
        territories: txt('[data-stat="territories"]'), families: txt('[data-count="families"]'), version: txt('.ab-numbers [data-stat="version"]'),
        heroSpecies: txt('.ab-hero [data-stat="species"]'),
        xmas: qa('[data-event-status="xmas2026"]').map(e => e.textContent.trim()), ny: qa('[data-event-status="newyear2027"]').map(e => e.textContent.trim()),
        plus: qa('[data-plus-status]').map(e => e.textContent.trim()), payNote: /Payments aren't switched on yet/.test(document.body.textContent),
        badImgs: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src')), nImgs: imgs.length,
        titles: qa('main [title]').length, sections: qa('.ab-nav-list a').map(a => !!document.getElementById(a.getAttribute('href').slice(1))),
        hidden: qa('.ab-reveal').filter(e => getComputedStyle(e).opacity < 0.99 && !e.closest('[hidden]')).length,
        links: qa('main a[href], .site-foot a[href], .site-top a[href]').map(a => a.getAttribute('href')).filter(h => !/^(https?:|#|mailto:)/.test(h)),
        h1: txt('h1')
      };
    });
    ok(r.over <= 1, tag + ': no sideways scrolling (' + r.over + ' px)');
    ok(errs.length === 0, tag + ': no page errors (' + errs.slice(0, 2).join(' | ') + ')');
    ok(r.stats === '1', tag + ': about/stats.json was read');
    ok(r.badImgs.length === 0 && r.nImgs >= 15, tag + ': all ' + r.nImgs + ' pictures load (' + r.badImgs.join(', ') + ')');
    ok(r.hidden === 0, tag + ': every section is shown after scrolling (' + r.hidden + ' still hidden)');
    ok(r.sections.every(Boolean) && r.sections.length === 10, tag + ': every section link has its section');
    ok(r.titles === 0, tag + ': no hover title= tooltips');
    if (app) {
      ok(num(r.species) === num(app.species) && num(r.heroSpecies) === num(app.species), tag + ': species ' + r.species + ' = app ' + app.species);
      ok(num(r.living) === num(app.living), tag + ': living species ' + r.living + ' = app Map tab ' + app.living);
      ok(num(r.countries) === num(app.countries) && num(r.territories) === num(app.territories), tag + ': countries ' + r.countries + ' (+' + r.territories + ') = app Map tab ' + app.countries + ' (+' + app.territories + ')');
      ok(app.families === 0 || num(r.families) === app.families, tag + ': families ' + r.families + ' = families on the app cards (' + app.families + ')');
      ok(r.version === app.version, tag + ': version ' + r.version + ' = app ' + app.version);
    }
    ok(r.events === '1' && r.xmas.length >= 2 && r.xmas.every(t => t === wantX), tag + ': Christmas 2026 says "' + wantX + '" (' + r.xmas.join(', ') + ')');
    ok(r.ny.length >= 2 && r.ny.every(t => t === 'Preview'), tag + ': New Year 2026-27 says Preview (' + r.ny.join(', ') + ')');
    ok(plusLive || (r.plus.length >= 2 && r.plus.every(t => t === 'Coming soon') && r.payNote), tag + ': SnakeList Plus says Coming soon and that payments are not on (' + r.plus.join(', ') + ')');
    if (!phone && !dark) {
      // every local link reaches a real file
      const bad = [];
      for (const h of [...new Set(r.links)]) {
        const u = new URL(h, BASE + 'about-snakelist.html'); u.search = ''; u.hash = '';
        const res = await p.request.get(u.href).catch(() => null);
        if (!res || res.status() !== 200) bad.push(h);
      }
      ok(bad.length === 0, 'every local link works (' + [...new Set(r.links)].length + ' checked; broken: ' + bad.join(', ') + ')');
      // timeline: biggest milestones first, a month shows all of that month, Show every milestone shows all
      const tl = async () => p.evaluate(() => [].slice.call(document.querySelectorAll('.ab-tl-item')).map(li => ({ m: li.dataset.month, show: !li.hidden && li.offsetParent !== null, major: li.classList.contains('ab-major') })));
      let t0 = await tl();
      ok(t0.filter(x => x.show).length === t0.filter(x => x.major).length && t0.length > t0.filter(x => x.major).length, 'timeline: shows the ' + t0.filter(x => x.show).length + ' biggest of ' + t0.length + ' milestones first');
      await p.click('.ab-chip[data-month="2026-11"]'); await p.waitForTimeout(200);
      let t1 = await tl();
      ok(t1.every(x => x.show === (x.m === '2026-11')) && t1.some(x => x.show), 'timeline: November shows only (and all) November milestones');
      await p.click('.ab-chip[data-month="all"]'); await p.click('#ab-tl-all'); await p.waitForTimeout(200);
      let t2 = await tl();
      ok(t2.every(x => x.show), 'timeline: Show every milestone shows all ' + t2.length);
      // the before/after slider follows its handle
      const pos = await p.evaluate(() => { const r = document.querySelector('.ab-ba-range'); r.value = 20; r.dispatchEvent(new Event('input')); return getComputedStyle(r.parentNode).getPropertyValue('--pos').trim(); });
      ok(pos === '20%', 'before/after: the slider moves the divide (' + pos + ')');
    }
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, 'after-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '.jpg'), fullPage: true, type: 'jpeg', quality: 70 });
    }
    await ctx.close();
  }

  // ---------- 3. reduced motion: everything visible at once, no count-up ----------
  {
    const ctx = await ctxFor(browser, false, false, { reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(BASE + 'about-snakelist.html#numbers', { waitUntil: 'load' });
    await p.waitForTimeout(900);
    const r = await p.evaluate(() => ({ hidden: [].slice.call(document.querySelectorAll('.ab-reveal')).filter(e => getComputedStyle(e).opacity < 0.99 && !e.closest('[hidden]')).length,
      species: document.querySelector('[data-count="species"]').textContent }));
    ok(r.hidden === 0 && num(r.species) > 4000, 'reduced motion: nothing waits to fade in, numbers shown straight away (' + r.species + ')');
    await ctx.close();
  }

  // ---------- 4. the app's ?tab=updates opens every update ----------
  {
    const ctx = await ctxFor(browser, false, false);
    const p = await ctx.newPage();
    await p.goto(BASE + 'index.html?tab=updates', { waitUntil: 'load', timeout: 120000 });
    const shown = await p.waitForFunction(() => { const h = document.getElementById('wn-h'); return h && !!h.closest('.open') && h.offsetParent !== null && /Every SnakeList update/.test(h.textContent); }, null, { timeout: 30000 }).then(() => true, () => false);
    ok(shown, '?tab=updates opens the list of every SnakeList update');
    const n = await p.evaluate(() => ((/All ([\d,]+) versions/.exec((document.getElementById('wn-subt') || {}).textContent || '') || [])[1]) || '');
    const stats = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'about', 'stats.json'), 'utf8'));
    ok(num(n) === stats.updates, 'the About page\'s ' + stats.updates + ' versions = the app\'s "All ' + n + ' versions"');
    await ctx.close();
  }

  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
