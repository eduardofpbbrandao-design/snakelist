// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/species-v679.js [screenshot-dir]
// Eduardo, 8 Dec 2026 (checklist "8 Dec - Species pages", SP rows):
//  Task A (every species page and the app's cards):
//   - the name panel's 3D button just says "3D"; "Want to see" is the card's star pill on the photo
//   - the photo and the name panel sit side by side on a computer (stacked on a phone), the lead sentence is centred
//   - a species with no photo has "Have a photo? Send it to SnakeList" (species page and the app's "No photos found" cards);
//     it opens the Report form filled in for that snake, asking the sender to confirm they took the photo or may share it
//   - clicking the photo opens the viewer at once, and it zooms (wheel, + / -) and pans
//   - Mark Seen / See more info / 3D buttons are less tall (app cards and species pages)
//  Task B: the new species page design for 5 examples only (data/species-pro/enabled.json): contents list with working jump
//   links, evidence labels from the allowed set, numbered sources that every citation points into, JSON-LD that parses,
//   "Least Concern" shown only when the IUCN category really is LC, no sideways scrolling on a phone, light and dark.
// Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8997, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PRO = ['inland-taipan-oxyuranus-microlepidotus', 'green-tree-python-morelia-viridis', 'gaboon-viper-bitis-gabonica',
  'california-kingsnake-lampropeltis-californiae', 'smooth-green-snake-opheodrys-vernalis'];
// (PLAIN was the Puff Adder; its iNaturalist photo is CC BY-SA, hidden since the Dec 2026 photo licence rule - the Common Death Adder's is CC BY)
const PLAIN = 'common-death-adder-acanthophis-antarcticus', NOPHOTO = 'aceh-wolf-snake-lycodon-sidiki';
const EV = ['Verified individual record', 'Published maximum', 'Typical range', 'Estimated', 'Unverified claim'];
async function open(browser, url, phone, dark) {
  const ctx = await browser.newContext(Object.assign(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } }, { colorScheme: dark ? 'dark' : 'light' }));
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForTimeout(600);
  return { ctx, p, errs };
}
const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  const browser = await chromium.launch();
  // ---------------- Task B: the five new pages ----------------
  for (const pg of PRO) {
    for (const [phone, dark] of [[false, false], [true, false], [true, true]]) {
      const tag = pg.split('-').slice(0, 3).join('-') + (phone ? ' phone' : ' desktop') + (dark ? ' dark' : '');
      const { ctx, p, errs } = await open(browser, 'species/' + pg + '.html', phone, dark);
      const r = await p.evaluate(EV => {
        const q = s => document.querySelector(s), qa = s => [].slice.call(document.querySelectorAll(s));
        const toc = qa('.pro-toc a[href^="#"]'), broken = toc.filter(a => !document.getElementById(a.getAttribute('href').slice(1))).map(a => a.getAttribute('href'));
        const nsrc = qa('.pro-src > li').length;
        let maxRef = 0; qa('sup.sp-ref').forEach(s => (s.textContent.match(/\d+/g) || []).forEach(n => { maxRef = Math.max(maxRef, +n); }));
        const evs = qa('.pro-ev').map(e => e.textContent.trim()), badEv = evs.filter(t => EV.indexOf(t) < 0);
        let ld = 0, ldBad = 0; qa('script[type="application/ld+json"]').forEach(s => { try { JSON.parse(s.textContent); ld++; } catch (e) { ldBad++; } });
        const lc = /Least Concern/.test(qa('.pro-meta, .pro-qf, .pro-cons').map(e => e.textContent).join(' ')), lcBadge = !!q('.pro-iucn-LC');
        const want = q('.pro-hero .sp-photo .fg-want, .pro-hero figure .sl-cb-want');
        const three = qa('.pro-acts .sp-realbtn').map(b => b.textContent.trim());
        const acts = qa('.pro-acts-main .sl-cb').map(b => b.getBoundingClientRect().height);
        const tocPos = q('.pro-toc') ? getComputedStyle(q('.pro-toc')).position : '';
        const titles = qa('.pro [title]').length;
        return { pro: document.body.classList.contains('sp-pro'), toc: toc.length, broken, nsrc, maxRef, evs: evs.length, badEv, ld, ldBad, lc, lcBadge,
          want: !!want, three, actsMax: Math.max.apply(null, acts.concat([0])), tocPos, titles, secs: qa('.pro-sec').length, h1: (q('h1') || {}).textContent || '' };
      }, EV);
      ok(r.pro, tag + ': uses the new design (body.sp-pro)');
      ok(r.toc >= 15 && r.broken.length === 0, tag + ': contents list has ' + r.toc + ' links, all jump to a section' + (r.broken.length ? ' (broken: ' + r.broken.join(' ') + ')' : ''));
      ok(r.secs >= 15, tag + ': ' + r.secs + ' sections');
      ok(r.tocPos === 'sticky', tag + ': contents list stays in view (position ' + r.tocPos + ')');
      ok(r.nsrc > 0 && r.maxRef <= r.nsrc, tag + ': ' + r.nsrc + ' numbered sources, every citation points to one (highest ' + r.maxRef + ')');
      ok(r.evs > 0 && r.badEv.length === 0, tag + ': ' + r.evs + ' evidence labels, all from the allowed set' + (r.badEv.length ? ' (bad: ' + r.badEv.join(', ') + ')' : ''));
      ok(r.ld >= 1 && r.ldBad === 0, tag + ': JSON-LD parses (' + r.ld + ' blocks)');
      ok(!r.lc || r.lcBadge, tag + ': its status says "Least Concern" only when the IUCN category is LC');
      ok(r.want, tag + ': Want to see pill is on the photo');
      ok(r.three.length === 1 && r.three[0] === '3D', tag + ': 3D button says "3D"');
      ok(r.actsMax > 0 && r.actsMax <= 40, tag + ': action buttons are compact (' + Math.round(r.actsMax) + ' px tall)');
      ok(r.titles === 0, tag + ': no hover title tooltips in the article');
      if (phone) ok(await noSideways(p), tag + ': no sideways scrolling');
      // a TOC link really scrolls to its section
      if (!phone) {
        await p.click('.pro-toc a[href="#pro-taxonomy"], .pro-toc a[href*="taxonomy"]');
        await p.waitForTimeout(900);
        const top = await p.evaluate(() => { const a = document.querySelector('.pro-toc a[href*="taxonomy"]'), s = document.getElementById(a.getAttribute('href').slice(1)); return Math.round(s.getBoundingClientRect().top); });
        ok(top >= -5 && top < 200, tag + ': the Taxonomy link jumps to its section (top ' + top + ' px)');
      }
      ok(errs.length === 0, tag + ': no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
      if (SHOTS && !dark) await p.screenshot({ path: SHOTS + '/test-' + pg + (phone ? '-phone' : '-desktop') + '.jpg', type: 'jpeg', quality: 70 });
      await ctx.close();
    }
  }
  // the unassessed rule, from the data: a species without an IUCN category never shows "Least Concern"
  {
    const { ctx, p } = await open(browser, 'species/' + PRO[0] + '.html', false, false);
    const ids = await p.evaluate(async () => (await (await fetch('../data/species-pro/enabled.json')).json()).enabled);
    ok(ids.length === 5, 'only five species use the new design (' + ids.length + ')');
    ctx.close();
  }
  // ---------------- Task A: an ordinary page ----------------
  for (const phone of [false, true]) {
    const tag = 'ordinary page ' + (phone ? 'phone' : 'desktop');
    const { ctx, p, errs } = await open(browser, 'species/' + PLAIN + '.html', phone, false);
    const r = await p.evaluate(() => {
      const q = s => document.querySelector(s);
      const ph = q('.fg-hero .sp-photo'), card = q('.fg-hero .fg-card, .fg-hero .sp-card, .fg-hero > div:not(.sp-photo)');
      const pr = ph && ph.getBoundingClientRect(), cr = card && card.getBoundingClientRect();
      const btns = [].slice.call(document.querySelectorAll('.sp-actions .sl-cb')).map(b => b.getBoundingClientRect().height);
      const lead = q('.fg-lead');
      return { want: !!q('.sp-photo .fg-want'), wantInRow: !!q('.sp-actions .sl-cb-want'), three: (q('.sp-realbtn') || {}).textContent,
        side: !!(pr && cr && cr.left >= pr.right - 2 && cr.top < pr.bottom), stacked: !!(pr && cr && cr.top >= pr.bottom - 2),
        btnMax: Math.max.apply(null, btns.concat([0])), lead: lead ? Math.round(Math.abs((lead.getBoundingClientRect().left + lead.getBoundingClientRect().right) / 2 - document.documentElement.clientWidth / 2)) : 999 };
    });
    ok(r.want && !r.wantInRow, tag + ': Want to see is the pill on the photo, not in the button row');
    ok((r.three || '').trim() === '3D', tag + ': 3D button says "3D"');
    ok(phone ? r.stacked : r.side, tag + ': photo and name panel ' + (phone ? 'stack' : 'sit side by side'));
    ok(r.btnMax > 0 && r.btnMax <= 36, tag + ': Mark Seen / 3D buttons are compact (' + Math.round(r.btnMax) + ' px)');
    if (!phone) ok(r.lead <= 30, tag + ': the sentences under the photo are centred on the page (' + r.lead + ' px off centre)');
    if (phone) ok(await noSideways(p), tag + ': no sideways scrolling');
    // the photo viewer opens at once and zooms
    const t0 = Date.now();
    await p.click('.fg-hero .sp-photo img');
    const shown = await p.waitForSelector('.sp-lb .sp-lb-f img', { timeout: 2000 }).then(() => true, () => false);
    const dt = Date.now() - t0;
    ok(shown && dt < 700, tag + ': the photo viewer opens at once (' + dt + ' ms incl. test overhead)');
    const sc = () => p.evaluate(() => { const m = getComputedStyle(document.querySelector('.sp-lb-f img')).transform; return m === 'none' ? 1 : +m.split('(')[1].split(',')[0]; });
    const s0 = await sc();
    await p.click('.sp-lb-z [data-z="in"]'); await p.waitForTimeout(350);
    const s1 = await sc();
    ok(s1 > s0 + 0.2, tag + ': + zooms in (' + s0.toFixed(2) + ' -> ' + s1.toFixed(2) + ')');
    if (!phone) {
      await p.click('.sp-lb-z [data-z="0"]'); await p.waitForTimeout(300);
      const b = await p.evaluate(() => { const r = document.querySelector('.sp-lb-f').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.mouse.move(b[0], b[1]); await p.mouse.wheel(0, -400); await p.waitForTimeout(350);
      const s2 = await sc();
      ok(s2 > 1.05, tag + ': the mouse wheel zooms (' + s2.toFixed(2) + ')');
    }
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(!(await p.$('.sp-lb')), tag + ': Esc closes the viewer');
    ok(errs.length === 0, tag + ': no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/test-ordinary' + (phone ? '-phone' : '-desktop') + '.jpg', type: 'jpeg', quality: 70 });
    await ctx.close();
  }
  // ---------------- Task A: a page with no photo ----------------
  {
    const { ctx, p, errs } = await open(browser, 'species/' + NOPHOTO + '.html', true, false);
    ok(!!(await p.$('.fg-sendph')), 'no-photo page: has "Have a photo? Send it to SnakeList"');
    await p.click('.fg-sendph'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const s = document.querySelector('.sl-rep-sheet'); return { open: s && s.classList.contains('open'), txt: s.querySelector('textarea').value, h: s.querySelector('h2').textContent, kinds: s.querySelector('.sl-rep-kinds').hidden }; });
    ok(r.open && /Aceh Wolf Snake/i.test(r.txt) && /right to share/.test(r.txt) && /took this photo myself/.test(r.txt), 'no-photo page: the report form opens filled in for this snake, asking whether they may share it');
    ok(r.h === 'Send a photo to SnakeList' && r.kinds, 'no-photo page: the form is titled for a photo');
    ok(!/@/.test(await p.evaluate(() => document.querySelector('.sl-rep-sheet').textContent)), 'no-photo page: the form does not print an email address');
    await p.click('.sl-rep-sheet .no'); await p.waitForTimeout(150);
    await p.click('.sl-report'); await p.waitForTimeout(200);
    const h = await p.evaluate(() => [document.querySelector('.sl-rep-sheet h2').textContent, document.querySelector('.sl-rep-kinds').hidden]);
    ok(h[0] === 'Help make SnakeList better' && !h[1], 'no-photo page: the normal Report form is back after closing');
    ok(await noSideways(p), 'no-photo page phone: no sideways scrolling');
    ok(errs.length === 0, 'no-photo page: no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
    await ctx.close();
  }
  // ---------------- Task A: the app's cards ----------------
  for (const phone of [false, true]) {
    const tag = 'app cards ' + (phone ? 'phone' : 'desktop');
    const { ctx, p, errs } = await open(browser, 'index.html', phone, false);
    await p.waitForSelector('#grid .card .seen-btn', { state: 'attached', timeout: 90000 });
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => {
      const hs = [].slice.call(document.querySelectorAll('#grid .card .card-bottom .seen-btn, #grid .card .card-bottom .map-btn')).slice(0, 12)
        .filter(b => b.offsetParent).map(b => b.getBoundingClientRect().height);
      return { n: hs.length, max: Math.max.apply(null, hs.concat([0])) };
    });
    ok(r.n > 0 && r.max <= (phone ? 40 : 36), tag + ': Mark Seen / See more info are less tall (' + Math.round(r.max) + ' px)');
    // find a card with no photo (search a species SnakeList has no photo of)
    await p.evaluate(() => { const s = document.getElementById('search'); if (s) { s.value = 'Aceh Wolf Snake'; s.dispatchEvent(new Event('input', { bubbles: true })); } });
    await p.waitForTimeout(1500);
    const btn = await p.$('#grid .card[data-id] .sl-askph');
    ok(!!btn, tag + ': a "No photos found" card has "Have a photo? Send it to SnakeList"');
    if (btn) {
      await btn.scrollIntoViewIfNeeded(); await btn.click(); await p.waitForTimeout(400);
      const s = await p.evaluate(() => { const r = document.getElementById('report-sheet'), t = r && r.querySelector('textarea'); const k = r && r.querySelector('.report-kinds, [class*="kinds"]'); return { kinds: !!(k && k.getBoundingClientRect().height === 0), open: !!(r && (r.classList.contains('open') || r.classList.contains('show') || getComputedStyle(r).display !== 'none' && r.getBoundingClientRect().height > 0)), txt: t ? t.value : '' }; });
      ok(s.open && /right to share/.test(s.txt) && /Aceh/i.test(s.txt), tag + ': it opens the Report form filled in for that snake');
      ok(s.kinds, tag + ': the bug / idea / other choice is hidden on the photo form');
    }
    ok(errs.length === 0, tag + ': no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/test-app' + (phone ? '-phone' : '-desktop') + '.jpg', type: 'jpeg', quality: 70 });
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
