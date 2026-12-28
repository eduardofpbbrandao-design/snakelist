// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/about-snakes.js [screenshot-dir]
// The All About Snakes page (about-snakes/index.html, built by tools/build_about_snakes.py from tools/about-snakes/page.src.html):
// - loads on desktop (1280) and phone (390), light and dark, with no page errors and no sideways scrolling;
// - every image loads (after scrolling the whole page, so the lazy ones load too);
// - every link works: in-page #links have a target, links into the site point at a real file, app links (../?tab=...) go to the app;
// - the interactive parts work: contents search, anatomy layers (Anatomy Explorer), movement modes, fang explorer, habitats, family explorer,
//   myths (guess first), quiz (10 questions, the answers in a random order), back to top, phone contents panel;
// - reduced motion: everything is visible at once and the movement animation does not play by itself;
// - the app links to it ("All about snakes" in the header and the footer) and the link opens the page.
// Outside hosts are never reached: https://snakelist.com/* is answered from the local server, everything else is refused.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } else passes++; };

async function open(browser, url, { w = 1280, h = 900, dark = false, phone = false, reduced = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: phone ? 390 : w, height: phone ? 844 : h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone,
    colorScheme: dark ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  // the live site's links are answered from the local server, so the app's real https://snakelist.com/... links can be followed
  await p.route(/^https:\/\/snakelist\.com\//, async r => {
    const u = new URL(r.request().url());
    try { const res = await r.fetch({ url: BASE + u.pathname.slice(1) + u.search }); await r.fulfill({ response: res }); } catch (e) { await r.abort(); }
  });
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost|snakelist\.com\/)/, r => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForTimeout(500);
  return { ctx, p, errs };
}
// scroll down the whole page in steps (lazy images load, reveal animations run), then back to the top
async function scrollAll(p) {
  await p.evaluate(async () => {
    const step = innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await p.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(300);
}
// does a link inside the site point at a real file? (GitHub Pages serves /species/x from species/x.html)
function fileFor(href) {
  const u = new URL(href, BASE + 'about-snakes/index.html');
  if (u.origin + '/' !== BASE && u.origin !== 'https://snakelist.com') return null;
  let rel = decodeURIComponent(u.pathname.slice(1));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const f = path.join(ROOT, rel);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  if (!path.extname(rel) && fs.existsSync(f + '.html')) return f + '.html';
  return false;
}

(async () => {
  const browser = await chromium.launch();
  const PAGE = BASE + 'about-snakes/';

  // 1. desktop + phone, light + dark: no errors, no sideways scroll, every image loads, the theme follows the device
  for (const phone of [false, true]) for (const dark of [false, true]) {
    const tag = (phone ? 'phone 390' : 'desktop 1280') + (dark ? ' dark' : ' light');
    const { ctx, p, errs } = await open(browser, PAGE, { phone, dark });
    ok(await p.title().then(t => /All About Snakes/.test(t)), tag + ': page title');
    await scrollAll(p);
    // images on screen must have loaded; images inside a closed tab (other habitats) are fetched to check they exist
    const im = await p.evaluate(() => { const a = [...document.images], shown = a.filter(i => i.getClientRects().length);
      // v7.04: lazy images that the explorers draw after the scroll passed them have not been asked for yet - fetch those too
      const wait = i => (!i.complete || !i.naturalWidth) && i.loading === 'lazy';
      return { n: a.length, bad: shown.filter(i => (!i.complete || !i.naturalWidth) && !wait(i)).map(i => i.getAttribute('src')), later: a.filter(i => !i.getClientRects().length || wait(i)).map(i => i.currentSrc || i.src) }; });
    for (const u of im.later) { const r = await p.request.get(u); if (!r.ok() || !/image/.test(r.headers()['content-type'] || '')) im.bad.push(u); }
    ok(im.n >= 30 && im.bad.length === 0, tag + ': all ' + im.n + ' images load (' + im.later.length + ' in closed tabs fetched)' + (im.bad.length ? ' - broken: ' + im.bad.slice(0, 5).join(', ') : ''));
    const sw = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    ok(sw[0] <= sw[1] + 1, tag + ': no sideways scrolling (' + sw[0] + ' / ' + sw[1] + ')');
    const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const lum = bg.match(/\d+/g).slice(0, 3).reduce((s, v) => s + +v, 0) / 3;
    ok(dark ? lum < 80 : lum > 200, tag + ': ' + (dark ? 'dark' : 'light') + ' background (' + bg + ')');
    // everything that was scrolled past is visible (the reveal animation finished)
    const hidden = await p.evaluate(() => [...document.querySelectorAll('.as-sec')].filter(s => +getComputedStyle(s).opacity < 0.99).map(s => s.id));
    ok(hidden.length === 0, tag + ': every chapter is visible after scrolling' + (hidden.length ? ' - not: ' + hidden.join(', ') : ''));
    if (SHOTS) {
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, 'after-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '-full.jpg'), fullPage: true, scale: 'css', type: 'jpeg', quality: 40 });
    }
    ok(errs.length === 0, tag + ': no page errors' + (errs.length ? ' - ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // 2. links and structure (desktop light)
  {
    const { ctx, p, errs } = await open(browser, PAGE);
    const info = await p.evaluate(() => ({
      h1: document.querySelectorAll('h1').length,
      desc: (document.querySelector('meta[name=description]') || {}).content || '',
      canon: (document.querySelector('link[rel=canonical]') || {}).href || '',
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { return JSON.parse(s.textContent)['@type']; } catch (e) { return 'BAD'; } }),
      chapters: document.querySelectorAll('.as-sec[id]').length,
      steps: [...document.querySelectorAll('.as-sec[data-step]')].map(s => +s.dataset.step).sort((a, b) => a - b).join(','),
      toc: document.querySelectorAll('.as-toc-list a').length,
      links: [...document.querySelectorAll('a[href]:not([data-slc-open])')].map(a => a.getAttribute('href')), // (Cookie choices is the consent script's own link)
      ids: [...document.querySelectorAll('[id]')].map(e => e.id),
      refs: document.querySelectorAll('#sources li[id^="ref-"], #sources ol > li').length,
      credits: document.querySelectorAll('.as-credits li, #credits li').length,
      evidence: ['t-doc', 't-rep', 't-est', 't-dis'].map(c => document.querySelectorAll('.' + c).length),
      noTitleAttr: document.querySelectorAll('body [title]').length,
    }));
    ok(info.h1 === 1, 'one h1');
    ok(info.desc.length > 80, 'meta description');
    ok(info.canon === 'https://snakelist.com/about-snakes/', 'canonical link');
    ok(info.ld.includes('Article') && !info.ld.includes('BAD'), 'Article structured data');
    ok(info.chapters >= 22, info.chapters + ' chapters');
    ok(info.steps === '1,2,3,4,5,6,7,8,9,10', 'the 10-step learning path covers steps 1-10');
    ok(info.toc >= 22, 'the contents list links every chapter (' + info.toc + ')');
    ok(info.refs >= 40, info.refs + ' numbered sources');
    ok(info.credits >= 30, info.credits + ' photo credits');
    ok(info.evidence.every(n => n > 0), 'record evidence labels: documented/reported/estimated/disputed = ' + info.evidence.join('/'));
    ok(info.noTitleAttr === 0, 'no hover title= tooltips');
    const ids = new Set(info.ids), bad = [];
    let inPage = 0, site = 0, app = 0, outside = 0;
    for (const h of info.links) {
      if (h.startsWith('#')) { inPage++; if (h.length > 1 && !ids.has(decodeURIComponent(h.slice(1)))) bad.push(h); continue; }
      if (/^(mailto:|tel:)/.test(h)) continue;
      if (/^https?:\/\//.test(h) && !/^https:\/\/snakelist\.com\//.test(h)) { outside++; if (!/^https:\/\//.test(h)) bad.push(h); continue; }
      const u = new URL(h, BASE + 'about-snakes/index.html');
      if (u.search && (u.pathname === '/' || u.pathname === '/index.html')) { app++; if (!/^\?(tab|hab|map|fam|f|q)=/.test(u.search)) bad.push(h); continue; }
      site++; if (!fileFor(h)) bad.push(h);
    }
    ok(bad.length === 0, 'every link works: ' + inPage + ' in-page, ' + site + ' site pages, ' + app + ' app links, ' + outside + ' outside (https)' + (bad.length ? ' - broken: ' + bad.slice(0, 8).join(', ') : ''));
    // an app link really opens the app on the right tab
    const quizLink = await p.$('a[href^="../?tab=quiz"]');
    ok(!!quizLink, 'a link to the SnakeList quiz');

    // 3. interactions
    // contents search
    await p.fill('[data-topic-search]', 'venom');
    const sr = await p.$$eval('.as-search-res a', a => a.map(x => x.getAttribute('href')));
    ok(sr.length > 0, 'topic search "venom" finds ' + sr.length + ' topics');
    await p.fill('[data-topic-search]', 'anaconda');
    await p.waitForTimeout(100);
    const sr2 = await p.$$eval('.as-search-res a', a => a.map(x => x.textContent));
    ok(sr2.length > 0, 'topic search "anaconda" finds ' + sr2.length + ' (' + sr2.slice(0, 2).join('; ') + ')');
    await p.fill('[data-topic-search]', '');
    ok(await p.$eval('.as-search-res', e => e.hidden), 'clearing the search shows the contents again');
    // anatomy layers (v7.04: the Anatomy Explorer replaces the simple diagram once it has loaded; tests/anatomy-explorer.js covers it in full)
    await p.evaluate(() => document.getElementById('anatomy').scrollIntoView());
    await p.waitForSelector('.ax-info h3', { timeout: 15000 });
    for (const L of ['ext', 'org', 'skel']) {
      await p.click('[data-ax-layer=' + L + ']'); await p.waitForTimeout(150);
      const s = await p.evaluate(() => ({ sel: document.querySelector('[data-ax-layer][aria-selected=true]').dataset.axLayer, n: document.querySelectorAll('.ax-list button').length }));
      ok(s.sel === L && s.n >= 6, 'anatomy layer ' + L + ': ' + s.n + ' numbered parts');
    }
    await p.click('.ax-list button >> nth=3'); await p.waitForTimeout(100);
    const part = await p.$eval('.ax-info h3', h => h.textContent);
    ok(part.length > 2, 'choosing a numbered part explains it (' + part + ')');
    // movement modes: the canvas draws something for every mode
    for (const m of ['lateral', 'concertina', 'rectilinear', 'sidewinding']) {
      await p.click('[data-mode=' + m + ']'); await p.waitForTimeout(400);
      const drawn = await p.evaluate(() => { const c = document.querySelector('[data-module=movement] canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 64) if (d[i + 3] > 0) n++; return n; });
      ok(drawn > 50, 'movement: ' + m + ' is drawn');
    }
    // fangs
    for (const f of ['aglyph', 'opistho', 'protero', 'soleno']) {
      await p.click('[data-fang=' + f + ']'); await p.waitForTimeout(80);
      ok(await p.evaluate(f => document.querySelector('[data-fang][aria-selected=true]').dataset.fang === f && document.querySelector('.as-fang-svg').innerHTML.length > 200, f), 'fang explorer: ' + f);
    }
    // habitats
    // (v7.04: the Habitat Explorer replaces the simple tabs once it has loaded; tests/habitat-explorer.js covers it in full)
    await p.evaluate(() => document.getElementById('habitats').scrollIntoView());
    await p.waitForSelector('.hx-panel h3', { timeout: 15000 });
    await p.click('[data-hx=desert]'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => /Desert/.test(document.querySelector('.hx-panel h3').textContent)), 'habitats: Desert shows the desert panel');
    // family explorer
    await p.click('#fam-viperidae .as-fam-btn'); await p.waitForTimeout(150);
    const fp = await p.evaluate(() => { const x = document.querySelector('.as-fx-panel'); return { shown: !x.hidden, text: x.textContent.length, exp: document.querySelector('#fam-viperidae .as-fam-btn').getAttribute('aria-expanded') }; });
    ok(fp.shown && fp.text > 100 && fp.exp === 'true', 'family explorer: Viperidae opens its details');
    await p.click('.as-fx-filter [data-ff=constrict]'); await p.waitForTimeout(80);
    const ff = await p.evaluate(() => ({ vip: document.querySelector('#fam-viperidae').hidden, py: document.querySelector('#fam-pythonidae').hidden, panel: document.querySelector('.as-fx-panel').hidden }));
    ok(ff.vip && !ff.py && ff.panel, 'family filter "constrictors" hides the vipers and closes the details');
    await p.click('.as-fx-filter [data-ff=all]');
    // myths: guess first
    const myth = await p.$('.as-myth');
    const ans = await myth.getAttribute('data-answer');
    await myth.$eval('button[data-g="' + ans + '"]', b => b.click()); await p.waitForTimeout(80);
    ok(await myth.evaluate(d => d.open && /Correct/.test(d.querySelector('.as-myth-res').textContent)), 'myths: a right guess says Correct and opens the answer');
    const myth2 = (await p.$$('.as-myth'))[1];
    const wrong = (await myth2.getAttribute('data-answer')) === 'myth' ? 'fact' : 'myth';
    await myth2.$eval('button[data-g="' + wrong + '"]', b => b.click()); await p.waitForTimeout(80);
    ok(await myth2.evaluate(d => d.open && /Not quite/.test(d.querySelector('.as-myth-res').textContent)), 'myths: a wrong guess says Not quite');
    // quiz: answer all 10 (always the first button), the score is shown; the answers are not always in the same place
    const firstRight = [];
    for (let i = 0; i < 10; i++) {
      firstRight.push(await p.$eval('[data-module=quiz] .as-q-opts button', b => b.dataset.k));
      await p.click('[data-module=quiz] .as-q-opts button >> nth=0');
      ok(await p.$eval('[data-module=quiz] .as-q-ex', e => /Correct|Not quite/.test(e.textContent)), 'quiz question ' + (i + 1) + ' gives feedback');
      await p.click('[data-module=quiz] .as-q-nav button');
    }
    ok(await p.$eval('[data-module=quiz] .as-q-score', e => /^\d+ \/ 10$/.test(e.textContent.trim())), 'quiz: the score is shown');
    ok(new Set(firstRight).size > 1, 'quiz: the answers come in a random order (first button keys: ' + firstRight.join('') + ')');
    // back to top
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2)); await p.waitForTimeout(400);
    ok(await p.$eval('.as-top-btn', b => !b.hidden && getComputedStyle(b).display !== 'none'), 'back-to-top button shows after scrolling');
    await p.click('.as-top-btn');
    ok(await p.waitForFunction(() => scrollY < 2, null, { timeout: 5000 }).then(() => true, () => false), 'back to top scrolls to the very top');
    ok(errs.length === 0, 'no page errors while using the page' + (errs.length ? ' - ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // 4. phone: the contents panel opens and closes
  {
    const { ctx, p, errs } = await open(browser, PAGE, { phone: true });
    await p.evaluate(() => scrollTo(0, document.querySelector('#venom').offsetTop)); await p.waitForTimeout(400);
    const t = await p.$('.as-side-toggle');
    ok(t && await t.isVisible(), 'phone: contents button is visible while reading');
    await t.click(); await p.waitForTimeout(250);
    ok(await p.$eval('.as-side-toggle', b => b.getAttribute('aria-expanded') === 'true') && await p.isVisible('.as-toc-list a >> nth=0'), 'phone: contents panel opens');
    await p.click('.as-toc-list a[href="#myths"]'); await p.waitForTimeout(300);
    ok(await p.$eval('.as-side-toggle', b => b.getAttribute('aria-expanded') === 'false'), 'phone: choosing a chapter closes the panel');
    ok(await p.waitForFunction(() => Math.abs(document.querySelector('#myths').getBoundingClientRect().top) < 200, null, { timeout: 6000 }).then(() => true, () => false), 'phone: ...and goes to that chapter');
    ok(errs.length === 0, 'phone: no page errors');
    await ctx.close();
  }

  // 5. reduced motion: no reveal animation, the movement animation waits for Play
  {
    const { ctx, p, errs } = await open(browser, PAGE + '#records', { reduced: true });
    const r = await p.evaluate(() => ({
      hidden: [...document.querySelectorAll('.as-sec')].filter(s => +getComputedStyle(s).opacity < 0.99).length,
    }));
    ok(r.hidden === 0, 'reduced motion: every chapter visible without scrolling');
    await p.evaluate(() => document.querySelector('#movement').scrollIntoView()); await p.waitForTimeout(600);
    const btn = await p.$eval('.as-move-stage .as-play-t', b => b.textContent.trim()).catch(() => '');
    ok(/Play/.test(btn), 'reduced motion: the movement animation waits for Play (' + btn + ')');
    ok(errs.length === 0, 'reduced motion: no page errors');
    await ctx.close();
  }

  // 6. the entry point in the app: "All about snakes" in the header (and the footer) opens the page
  for (const phone of [false, true]) {
    const { ctx, p, errs } = await open(browser, BASE + 'index.html', { phone });
    const links = await p.$$eval('a[href="https://snakelist.com/about-snakes/"]', a => a.map(x => (x.closest('header, footer') || {}).tagName));
    ok(links.includes('HEADER') && links.includes('FOOTER'), (phone ? 'phone' : 'desktop') + ' app: All about snakes link in the header and the footer');
    const head = p.locator('.sl-header a[data-sl-about-snakes]');
    // the opening still covers the app for a moment after load: the header link shows once it ends
    await p.waitForSelector('.sl-root:not(.intro-on)', { timeout: 30000 }).catch(() => {});
    await head.scrollIntoViewIfNeeded();
    ok(await head.isVisible(), (phone ? 'phone' : 'desktop') + ' app: the header link is visible');
    if (SHOTS) { await p.waitForTimeout(400); await p.locator('.sl-header').screenshot({ path: path.join(SHOTS, 'after-app-entry-' + (phone ? 'phone' : 'desktop') + '.jpg'), type: 'jpeg', quality: 70 }); }
    await Promise.all([p.waitForURL(/about-snakes\/$/, { timeout: 30000 }), head.click()]);
    await p.waitForLoadState('load');
    ok(await p.$eval('h1', h => h.textContent.trim() === 'All About Snakes'), (phone ? 'phone' : 'desktop') + ' app: the link opens All About Snakes');
    ok(errs.filter(e => !/snakelist\.com|net::|Failed to fetch|NetworkError/.test(e)).length === 0, (phone ? 'phone' : 'desktop') + ' app: no page errors' + (errs.length ? ' - ' + errs.join(' | ').slice(0, 300) : ''));
    await ctx.close();
  }

  // 7. the sitemap and the guide for AI tools list the page
  const sm = [...fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/snakelist\.com\/(sitemap-[a-z]+\.xml)<\/loc>/g)].map((m) => fs.readFileSync(path.join(ROOT, m[1]), 'utf8')).join(''); // seo-p19: the sitemap index's children
  ok(sm.includes('<loc>https://snakelist.com/about-snakes/</loc>'), 'sitemap.xml lists the page');
  ok(fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8').includes('https://snakelist.com/about-snakes/'), 'llms.txt lists the page');

  await browser.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
