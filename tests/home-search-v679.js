// Home, search and settings fixes (8 Dec 2026, Eduardo's short list - checklist rows HS1-HS7). Against the real built page
// (index.html) over a local web server:
//   HS1 the opening is not "refreshed" while it plays: no second page load, sl-intro-done once, and at Christmas the decorations
//       (pine corners, lights, snow) stay above the opening clip instead of vanishing under it and coming back
//   HS2 Settings > Display > When SnakeList opens: Play the opening / Start from the photo (saved as sl-start-from), and its Test
//   HS3 coloured filter buttons wear their picked colour all the time (picked = tick + ring); photo buttons never grey out
//   HS4 no pop-up effect: filter buttons, filter boxes and the filter tags on species cards neither grow, lift nor cast a shadow
//   HS5 every New species tag says when it was described (from data/new-species.json), and the tags never cover the buttons
//   HS6 the corner Bookmarks button is bigger and says "Bookmarks"
//   HS7 search: a place's name gives exactly the place filter's list; a typo is never changed for you ("Did you mean", one tap);
//       the faint completion is only taken with Tab / the right arrow / a click
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/home-search-v679.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path'), fs = require('fs');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
const NEWSP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'new-species.json'), 'utf8'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function open(b, vp, o) {
  o = o || {};
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: o.dark ? 'dark' : 'light' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.navs = 0; p.on('framenavigated', (f) => { if (f === p.mainFrame()) p.navs++; });
  await p.addInitScript(([o]) => {
    if (sessionStorage.getItem('hs-seeded')) return; sessionStorage.setItem('hs-seeded', '1');
    localStorage.clear(); localStorage.setItem('sl-consent', 'essential');
    if (!o.fresh) ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    if (o.dark) localStorage.setItem('snakelist.theme', 'dark');
    Object.keys(o.ls || {}).forEach((k) => localStorage.setItem(k, o.ls[k]));
  }, [o]);
  await p.addInitScript(() => {
    window.__hs = { done: 0, decoAbove: [], clipSeen: false };
    document.addEventListener('sl-intro-done', () => { window.__hs.done++; });
    // did the opening play? (its scroll lock is on while it plays - set in the page's head)

    // while the opening clip is on screen: are the Christmas decorations above it?
    const tick = () => {
      if (document.documentElement && document.documentElement.classList.contains('sl-intro-lock')) window.__hs.introAtDCL = true;
      const c = document.querySelector('#intro > .intro-clip'), d = document.querySelector('#intro > .xm-deco');
      if (c && +getComputedStyle(c).opacity > 0.5) { window.__hs.clipSeen = true; if (d) window.__hs.decoAbove.push(+getComputedStyle(d).zIndex > +getComputedStyle(c).zIndex); }
      if (!window.__hs.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p.goto(BASE + (o.url || ''), { waitUntil: o.raw ? 'commit' : 'load', timeout: 180000 });
  if (o.raw) return { ctx, p };
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid') && window.SL_LIST_READY, null, { timeout: 90000 });
  await p.waitForTimeout(800);
  if (!o.keepHero) await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); const h = document.getElementById('sl-hero'); if (h) h.hidden = true; window.__heroEntered = true; });
  return { ctx, p };
}
const count = (p) => p.evaluate(() => { const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/); return m ? +m[1].replace(/,/g, '') : 0; });
const search = async (p, q) => { await p.evaluate((q) => { const s = document.getElementById('search'); s.value = q; s.dispatchEvent(new Event('input')); }, q); await p.waitForTimeout(400); };
const filterCount = async (p, f) => { await p.evaluate(() => document.getElementById('clear').click()); await p.evaluate((f) => window.SL_CK_APPLY(Object.assign({ query: '' }, f)), f); await p.waitForTimeout(400);
  const n = await count(p); await p.evaluate(() => window.SL_CK_APPLY({ query: '' })); await p.waitForTimeout(300); return n; };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 72 }); };

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch();
  try {
    // ================= HS1: a first visit's opening (with the clip) - one load, one ending, decorations kept on top =================
    {
      const { ctx, p } = await open(b, { width: 1280, height: 800 }, { fresh: true, raw: true });
      await p.waitForFunction(() => window.__hs.done > 0, null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const r = await p.evaluate(() => { window.__hs.stop = true; return { done: window.__hs.done, clip: window.__hs.clipSeen, above: window.__hs.decoAbove, xm: document.documentElement.classList.contains('xm'),
        cls: !!document.querySelector('#intro.intro-hasclip') }; });
      ok(p.navs === 1, 'HS1 opening: the page loaded once - no reload while the opening played (' + p.navs + ' loads)');
      ok(r.done === 1, 'HS1 opening: it ended exactly once (sl-intro-done x' + r.done + ')');
      if (r.xm && r.clip) ok(r.above.length > 0 && r.above.every(Boolean), 'HS1 Christmas: the decorations stayed above the opening clip in every frame it showed (' + r.above.length + ' frames)');
      else console.log('SKIP HS1 decorations-over-clip: ' + (!r.xm ? 'Christmas decorations not on' : 'the clip did not play here'));
      ok(!r.cls, 'HS1: the clip marker is gone once the clip is over (the decorations go back under the logo)');
      ok(!p.errs.length, 'HS1: no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    // ================= HS2: When SnakeList opens =================
    {
      // saved "photo": no opening
      const { ctx, p } = await open(b, { width: 1280, height: 800 }, { ls: { 'sl-start-from': 'photo' }, keepHero: true });
      const r = await p.evaluate(() => ({ quick: window.SL_QUICK_REOPEN, gone: !document.getElementById('intro') || document.getElementById('intro').classList.contains('intro-gone'),
        hero: (() => { const h = document.getElementById('sl-hero'); return !!h && !h.hidden && h.getBoundingClientRect().height > 200; })() }));
      ok(r.quick === true && r.gone, 'HS2 Start from the photo: no opening played');
      ok(r.hero, 'HS2 Start from the photo: SnakeList opens on the photo');
      ok(p.navs === 1, 'HS2: no extra reload');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, { width: 1280, height: 900 });
      await p.evaluate(() => window.SL_OPEN_SETTINGS('display')); await p.waitForTimeout(700);
      const s0 = await p.evaluate(() => { const g = document.getElementById('ss-start'), sec = document.getElementById('sl-startsec');
        return { has: !!g && !!sec, before: !!sec && !!sec.nextElementSibling && sec.nextElementSibling.classList.contains('sl-hpsec'),
          pressed: g && [].map.call(g.querySelectorAll('button'), (b) => b.dataset.v + ':' + b.getAttribute('aria-pressed')).join(','), test: !!document.getElementById('ss-start-test'), txt: sec && sec.textContent }; });
      ok(s0.has && s0.before, 'HS2 Settings > Display: "When SnakeList opens" sits just above Opening photo');
      ok(s0.pressed === 'opening:true,photo:false', 'HS2: default is Play the opening (today\'s behaviour) - ' + s0.pressed);
      ok(/Play the opening/.test(s0.txt) && /Start from the photo/.test(s0.txt) && s0.test, 'HS2: both choices and a Test button');
      await p.evaluate(() => { const e = document.getElementById('sl-startsec'); e.scrollIntoView({ block: 'start' }); });
      await p.click('#ss-start button[data-v="photo"]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => localStorage.getItem('sl-start-from') === 'photo' && document.querySelector('#ss-start button[data-v="photo"]').getAttribute('aria-pressed') === 'true'), 'HS2: picking Start from the photo saves it');
      await shot(p, 'hs2-settings');
      // Test (photo): reloads once, straight onto the photo
      await Promise.all([p.waitForNavigation({ timeout: 60000 }), p.click('#ss-start-test')]);
      await p.waitForFunction(() => window.__introDone, null, { timeout: 60000 });
      ok(await p.evaluate(() => window.SL_START_TEST === 'photo' && window.SL_QUICK_REOPEN === true), 'HS2 Test (photo): SnakeList opened again straight on the photo');
      // back to the opening, then Test plays it
      await p.evaluate(() => window.SL_OPEN_SETTINGS('display')); await p.waitForTimeout(700);
      await p.click('#ss-start button[data-v="opening"]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => localStorage.getItem('sl-start-from') === null), 'HS2: Play the opening = the default again (nothing saved)');
      await Promise.all([p.waitForNavigation({ timeout: 60000 }), p.click('#ss-start-test')]);
      const played = await p.evaluate(() => ({ test: window.SL_START_TEST, quick: window.SL_QUICK_REOPEN, playing: !!window.__hs.introAtDCL }));
      ok(played.test === 'opening' && played.quick === false && played.playing, 'HS2 Test (opening): the opening plays from the start ' + JSON.stringify(played));
      ok(!p.errs.length, 'HS2: no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    // ================= HS3-HS6 on a computer and a phone =================
    for (const [name, vp, dark] of [['desktop', { width: 1280, height: 900 }, false], ['desktop dark', { width: 1280, height: 900 }, true], ['phone', { width: 390, height: 844 }, false]]) {
      const { ctx, p } = await open(b, vp, { dark });
      await p.evaluate(() => ['family', 'location', 'other'].forEach((n) => { const d = document.querySelector('.fsec[data-sec="' + n + '"]'); if (!d.open) d.querySelector('summary').click(); }));
      await p.waitForTimeout(500);
      // HS3
      const st = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel), c = getComputedStyle(e), bf = getComputedStyle(e, '::before');
        return { bg: c.backgroundImage + ' ' + c.backgroundColor, col: c.color, before: bf.content, sh: c.boxShadow, op: c.opacity, f: c.filter }; }, sel);
      const off = await st('#chip-popular');
      await p.evaluate(() => document.getElementById('chip-popular').click()); await p.waitForTimeout(500);
      const on = await st('#chip-popular');
      ok(off.bg === on.bg && /gradient/.test(off.bg), name + ' HS3: Popular wears the same colour off and on (' + off.bg.slice(0, 50) + ')');
      ok(off.before === 'none' && /✓/.test(on.before) && on.sh !== 'none', name + ' HS3: picked = a tick and a ring');
      await p.evaluate(() => document.getElementById('chip-popular').click()); await p.waitForTimeout(400);
      const cons = await p.evaluate(() => { const e = document.querySelector('[data-cons="EN"]'); return e ? getComputedStyle(e).backgroundColor : null; });
      if (cons) ok(/252, 127, 63|fc7f3f/i.test(cons), name + ' HS3: a Red List button shows its own colour while not picked (' + cons + ')');
      await p.evaluate(() => { const t = document.querySelector('#type-chips .chip[data-type]'); t.click(); }); await p.waitForTimeout(500);
      const dims = await p.evaluate(() => [].map.call(document.querySelectorAll('#type-chips .chip[data-type]:not(.active), #continent-chips .chip[data-continent]'), (e) => +getComputedStyle(e).opacity));
      ok(dims.length > 3 && dims.every((x) => x === 1), name + ' HS3: the other photo buttons keep their colour (none faded) when one is picked');
      await p.evaluate(() => document.querySelector('#type-chips .chip.active').click()); await p.waitForTimeout(400);
      // HS4 (mouse only)
      if (!vp.isMobile && vp.width > 600) {
        const hov = async (sel) => { await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.hover(sel); await p.waitForTimeout(350);
          return p.evaluate((s) => { const c = getComputedStyle(document.querySelector(s)); return { t: c.transform, sh: c.boxShadow }; }, sel); };
        const h1 = await hov('#chip-uncommon');
        ok(h1.t === 'none' && h1.sh === 'none', name + ' HS4: a filter button pointed at does not pop (' + JSON.stringify(h1) + ')');
        const h2 = await hov('.fsec[data-sec="habitats"] > summary');
        const fs2 = await p.evaluate(() => getComputedStyle(document.querySelector('.fsec[data-sec="habitats"]')).boxShadow);
        ok(fs2 === 'none' || !/24px/.test(fs2), name + ' HS4: a filter box pointed at does not lift (' + fs2 + ')');
        await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY - 100)); await p.waitForTimeout(900);
        const tagSel = '#grid .card-tags .tag';
        const tg = await p.evaluate((s) => { const t = [].find.call(document.querySelectorAll(s), (x) => { const r = x.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 80; }); if (!t) return null; t.setAttribute('data-hs', '1'); return true; }, tagSel);
        if (tg) { await p.hover('[data-hs]'); await p.waitForTimeout(400); const r = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('[data-hs]')); return { t: c.transform, sh: c.boxShadow }; });
          ok(r.t === 'none' && r.sh === 'none', name + ' HS4: a filter tag on a species card does not pop (' + JSON.stringify(r) + ')'); }
      }
      // HS5
      await p.evaluate(() => { document.getElementById('chip-newsp').click(); }); await p.waitForTimeout(800);
      await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY - 60)); await p.waitForTimeout(1500);
      const tags = await p.evaluate(() => [].map.call(document.querySelectorAll('#fav-layer .sl-tag.newsp'), (t) => { const g = t.closest('.sl-tagrow'), c = document.querySelector('#grid .card[data-id="' + g.dataset.id + '"]');
        const tr = t.getBoundingClientRect(), btn = c && c.querySelector('.seen-btn, .card-actions button'), br = btn && btn.getBoundingClientRect();
        const all = [].map.call(g.children, (x) => x.getBoundingClientRect().bottom);
        return { id: g.dataset.id, txt: t.textContent, clear: !br || Math.max.apply(null, all) <= br.top + 1, vis: tr.width > 0 }; }).filter((x) => x.vis));
      const wrong = tags.filter((t) => { const d = NEWSP.species ? (NEWSP.species.find((x) => x.id === t.id) || {}).described : null; const m = /described ([A-Z][a-z]{2}) (\d{4})$/.exec(t.txt);
        if (!m) return true; if (!d) return false; return m[1] !== MON[+d.slice(5, 7) - 1] || m[2] !== d.slice(0, 4); });
      ok(tags.length > 0 && !wrong.length, name + ' HS5: every New species tag says when it was described, matching the data (' + tags.length + ' tags, e.g. "' + (tags[0] || {}).txt + '")' + (wrong.length ? ' WRONG ' + JSON.stringify(wrong.slice(0, 3)) : ''));
      ok(tags.every((t) => t.clear), name + ' HS5: the tags never sit on the card buttons ' + JSON.stringify(tags.filter((t) => !t.clear).slice(0, 2)));
      if (name === 'desktop') await shot(p, 'hs5-new-species');
      // HS6
      await p.evaluate(() => { document.getElementById('chip-newsp').click(); }); await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY + 600)); await p.waitForTimeout(400);
      await p.mouse.wheel(0, 200); await p.waitForTimeout(1600);
      const bm = await p.evaluate(() => { const c = document.getElementById('bm-corner'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); return { w: r.width, h: r.height, t: c.textContent.trim(), right: innerWidth - r.right, inView: r.left >= 0 }; });
      ok(!!bm && bm.h >= 44 && bm.w >= 100 && /Bookmarks/.test(bm.t) && bm.inView, name + ' HS6: the corner Bookmarks button is bigger and labelled ' + JSON.stringify(bm));
      if (bm) ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' HS6: no sideways scroll');
      if (name === 'phone') await shot(p, 'hs6-bookmarks-phone');
      ok(!p.errs.length, name + ': no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    // ================= HS7: search =================
    {
      const { ctx, p } = await open(b, { width: 1280, height: 900 });
      for (const [q, f] of [['arizona', { placeFilters: ['US:AZ'] }], ['Oman', { countryFilters: ['Oman'] }], ['niger', { countryFilters: ['Niger'] }], ['sudan', { countryFilters: ['Sudan'] }],
        ['asia', { continentFilters: ['Asia'] }], ['sonora', { placeFilters: ['MX:Sonora'] }], ['houston', { placeFilters: ['US:TX'] }], ['rainforests', { habitatFilters: null }]]) {
        let want = null;
        if (f.habitatFilters === null) { const i = await p.evaluate(() => [].findIndex.call(document.querySelectorAll('#habitat-chips .hab-chip'), () => true)); want = await p.evaluate(() => { const c = [].find.call(document.querySelectorAll('#habitat-chips .hab-chip'), (x) => /Rainforests/.test(x.textContent)); return c ? +c.querySelector('.chip-n').textContent.replace(/,/g, '') : null; }); }
        else want = await filterCount(p, f);
        await search(p, q); const got = await count(p);
        const note = await p.evaluate(() => { const n = document.getElementById('sl-qplace'); return n && !n.hidden ? n.textContent : ''; });
        ok(want != null && got === want && /the same list as picking/.test(note), 'HS7 search "' + q + '" = its filter: ' + got + ' vs ' + want + ' - "' + note.slice(0, 90) + '"');
      }
      // Georgia: the country and the US state
      const g = await filterCount(p, { countryFilters: ['Georgia'] }), ga = await filterCount(p, { placeFilters: ['US:GA'] });
      await search(p, 'georgia'); const gn = await count(p);
      ok(gn >= Math.max(g, ga) && gn <= g + ga, 'HS7 "georgia": both the country and the US state (' + gn + '; ' + g + ' + ' + ga + ')');
      // snakes named after the place: one tap
      await search(p, 'arizona');
      ok(await p.evaluate(() => !!document.querySelector('#sl-qplace [data-qname]')), 'HS7: "Show the snakes named arizona" is offered');
      await p.click('#sl-qplace [data-qname]'); await p.waitForTimeout(500);
      ok(await count(p) === 5, 'HS7: ...and shows the 5 snakes named Arizona (D19-CAT added Arizona occidentalis from The Reptile Database) (' + await count(p) + ')');
      await p.click('#sl-qplace [data-qplace]'); await p.waitForTimeout(500);
      ok(await count(p) === await filterCount(p, { placeFilters: ['US:AZ'] }), 'HS7: ...and back to the place');
      // a typo is not changed for you
      await p.evaluate(() => document.getElementById('clear').click());
      await p.click('#search'); await p.keyboard.type('burmse pyton', { delay: 20 }); await p.waitForTimeout(1200);
      const ty = await p.evaluate(() => ({ v: document.getElementById('search').value, n: document.getElementById('fuzzy-note').textContent, b: !!document.querySelector('#fuzzy-note .sl-dym') }));
      ok(ty.v === 'burmse pyton' && ty.b && /Did you mean/.test(ty.n), 'HS7 typo: the search stays as typed and offers "Did you mean" (' + ty.n + ')');
      await p.click('#fuzzy-note .sl-dym'); await p.waitForTimeout(600);
      ok(await p.evaluate(() => document.getElementById('search').value) === 'burmese python' && await count(p) === 1, 'HS7 typo: one tap searches the closest name');
      // the faint completion: shown, never taken by itself; Tab takes it
      await p.evaluate(() => document.getElementById('clear').click());
      await p.click('#search'); await p.keyboard.type('burmese py', { delay: 40 }); await p.waitForTimeout(1200);
      const gh = await p.evaluate(() => { const g = document.querySelector('.sl-ghost'); return { on: !!g && !g.hidden, rest: g && g.querySelector('.g-rest').textContent, v: document.getElementById('search').value }; });
      ok(gh.on && gh.rest === 'thon' && gh.v === 'burmese py', 'HS7 completion: faint "thon" after what you typed, the box itself unchanged ' + JSON.stringify(gh));
      await shot(p, 'hs7-completion');
      await p.keyboard.press('Tab'); await p.waitForTimeout(500);
      ok(await p.evaluate(() => document.getElementById('search').value) === 'Burmese Python' && await count(p) === 1, 'HS7 completion: Tab takes it');
      await p.evaluate(() => document.getElementById('clear').click());
      await p.click('#search'); await p.keyboard.type('arizo', { delay: 40 }); await p.waitForTimeout(800);
      ok(await p.evaluate(() => { const g = document.querySelector('.sl-ghost'); return !g.hidden && /na/.test(g.textContent) && document.getElementById('search').value === 'arizo'; }), 'HS7 completion: places are completed too (arizo|na)');
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.querySelector('.sl-ghost').hidden && document.getElementById('search').value === 'arizo'), 'HS7 completion: moving the cursor back hides it, nothing taken');
      // place suggestions in the list under the box
      ok(await p.evaluate(() => [].some.call(document.querySelectorAll('#sl-qsug .qs-pl'), (x) => /Arizona/.test(x.textContent))), 'HS7: Arizona is suggested under "Places"');
      ok(!p.errs.length, 'HS7: no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
