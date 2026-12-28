// Run: python3 build-site.py, serve the repo with UTF-8 headers, then
//   PORT=<port> node tests/species-v704.js
// v7.04 species pages (docs/quality/pages-v704.md):
//  - the page's Mark Seen / Want to see / Favourite / Follow really save into the app's own lists on this device
//    (localStorage sl-web-state {done, wish, follow, notes}, sl-favs, sl-follow-meta), keep everything else, have Undo, and
//    never unmark a snake that has logged sightings; the app shows what the page saved, and the page shows what the app saved;
//    an open SnakeList tab takes a change made on a page (storage event)
//  - Compare links to ../?vs=<id>; Add sighting opens the app
//  - grouped sections in field-guide order, every contents link has its section, sticky contents beside them on a computer and
//    one scrolling row on a phone; no sideways scrolling 320-1366; no page errors
//  - the video (where a species has one) is only a still + Play button until pressed; then a muted <video> with controls
//  - the app's photo viewer has "See more info" beside "Explore in 3D", going to that snake's page
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const PORT = process.env.PORT || 9211, BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };
const SKIP = ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const ATROX = 'western-diamond-backed-rattlesnake-crotalus-atrox', ID = 'crotalus-atrox';
const PAGES = { atrox: ATROX, bivittatus: 'burmese-python-python-bivittatus', caninus: 'emerald-tree-boa-corallus-caninus',
  natrix: 'grass-snake-natrix-natrix', blind: 'guinea-blind-snake-afrotyphlops-liberiensis', pro: 'green-tree-python-morelia-viridis' };
const videos = (() => { try { return JSON.parse(fs.readFileSync('data/species-videos.json', 'utf8')).videos || {}; } catch (e) { return {}; } })();

async function ctxFor(b, vp, seed) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await ctx.addInitScript(([SKIP, seed]) => {
    SKIP.forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (seed && !localStorage.getItem('sx-test-seeded')) { localStorage.setItem('sx-test-seeded', '1'); Object.keys(seed).forEach(k => localStorage.setItem(k, seed[k])); }
  }, [SKIP, seed || null]);
  return ctx;
}
const LS = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);

(async () => {
  const b = await chromium.launch();
  // ---------- 1. the list buttons save into the app's own lists ----------
  {
    const seed = { 'sl-web-state': JSON.stringify({ done: ['naja-naja'], wish: ['boa-imperator'], follow: [], notes: { 'naja-naja': { iso: '2026-05-01', where: 'Goa' } }, extra: 'kept' }),
      'sl-favs': JSON.stringify(['morelia-viridis']), 'sl-follow-meta': JSON.stringify({ 'morelia-viridis': { since: '2026-01-01T00:00:00Z', last: '2026-01-01T00:00:00Z' } }) };
    const ctx = await ctxFor(b, { w: 1366, h: 900 }, seed);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(BASE + 'species/' + ATROX + '.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
    const acts = await p.evaluate(() => [...document.querySelectorAll('.fg-card .sx-acts a, .fg-card .sx-acts button')].map(a => a.textContent.trim() + '|' + (a.getAttribute('href') || '')));
    ok(['Mark Seen', 'Favourite', 'Follow', 'Add sighting', 'View on map', '3D', 'Anatomy', 'Compare'].every(t => acts.some(a => a.startsWith(t))), 'hero has Mark Seen, Favourite, Follow, Add sighting, View on map, 3D, Anatomy, Compare: ' + acts.map(a => a.split('|')[0]).join(', '));
    ok(acts.some(a => a === 'Compare|../?vs=' + ID), 'Compare links to ../?vs=' + ID);
    ok(acts.some(a => a.startsWith('Add sighting|../?sp=' + ID + '&do=sighting')), 'Add sighting opens the app on its card');
    await p.click('.fg-card .sx-act[data-act="seen"]'); await p.waitForTimeout(200);
    let st = await LS(p, 'sl-web-state');
    ok(st.done.includes(ID) && st.done.includes('naja-naja') && st.wish.includes('boa-imperator') && st.notes['naja-naja'].where === 'Goa' && st.extra === 'kept', 'Mark Seen adds it to sl-web-state.done and keeps every other entry and key');
    ok(await p.evaluate(() => document.querySelector('.fg-card .sl-cb-seen').classList.contains('is-on') && document.querySelector('.fg-card .sl-cb-seen').getAttribute('aria-pressed') === 'true'), 'Mark Seen shows "Seen" (aria-pressed true)');
    ok(/marked as seen/.test(await p.textContent('.fg-card .sx-say')), 'a short confirmation is shown');
    await p.click('.fg-card .sx-undo'); await p.waitForTimeout(150);
    st = await LS(p, 'sl-web-state'); ok(!st.done.includes(ID) && st.done.includes('naja-naja'), 'Undo takes it off again (others kept)');
    await p.click('.fg-card .sx-act[data-act="seen"]'); await p.click('.fg-want'); await p.click('.fg-card .sx-act[data-act="fav"]'); await p.click('.fg-card .sx-act[data-act="follow"]'); await p.waitForTimeout(150);
    st = await LS(p, 'sl-web-state'); const favs = await LS(p, 'sl-favs'), meta = await LS(p, 'sl-follow-meta');
    ok(st.done.includes(ID) && st.wish.includes(ID) && st.follow.includes(ID), 'Seen, Want to see and Follow saved in sl-web-state');
    ok(favs.includes(ID) && favs.includes('morelia-viridis'), 'Favourite saved in sl-favs (others kept)');
    ok(meta[ID] && meta[ID].since && meta['morelia-viridis'], 'Follow records since/last in sl-follow-meta (others kept)');
    ok(await p.evaluate(() => /Seen/.test(document.querySelector('.sx-ystate').textContent) && /Favourite/.test(document.querySelector('.sx-ystate').textContent)), 'My sightings & lists shows the state: ' + (await p.textContent('.sx-ystate')));
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => ['seen', 'fav', 'follow'].every(k => document.querySelector('.fg-card .sx-act[data-act="' + k + '"]').classList.contains('is-on')) && document.querySelector('.fg-want').classList.contains('is-on')), 'after a reload all four show as on');
    // unfavourite also drops an old Following-made favourite
    await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('sl-follow-meta')); m['crotalus-atrox'].fav = true; localStorage.setItem('sl-follow-meta', JSON.stringify(m)); });
    await p.click('.fg-card .sx-act[data-act="fav"]'); await p.waitForTimeout(100);
    ok(!(await LS(p, 'sl-favs')).includes(ID) && !(await LS(p, 'sl-follow-meta'))[ID].fav, 'Favourite off removes it from sl-favs and the old follow-meta flag');
    // a snake with logged sightings is not unmarked here
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('sl-web-state')); s.notes['crotalus-atrox'] = { iso: '2026-06-01', where: 'Arizona' }; localStorage.setItem('sl-web-state', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
    await p.click('.fg-card .sx-act[data-act="seen"]'); await p.waitForTimeout(100);
    st = await LS(p, 'sl-web-state');
    ok(st.done.includes(ID) && st.notes[ID].where === 'Arizona' && /SnakeList itself/.test(await p.textContent('.fg-card .sx-say')), 'with logged sightings, Seen is not taken off here (sighting kept, points to the app)');
    ok(!errs.length, 'no page errors' + (errs[0] ? ' ' + errs[0] : ''));
    // ---------- 2. the app shows what the page saved, and an open app tab takes a change at once ----------
    const app = await ctx.newPage(), aerr = []; app.on('pageerror', e => aerr.push(String(e)));
    await app.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
    await app.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
    await app.waitForTimeout(800);
    const cls = await app.evaluate(id => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); return c ? c.className : ''; }, ID);
    ok(/\bdone\b/.test(cls) && /\bwish\b/.test(cls) && /\bfollow\b/.test(cls), 'the app shows the page\'s Seen / Want to see / Following on the card: ' + cls);
    ok(await app.evaluate(id => window.SL_isFav ? !window.SL_isFav(id) : true, ID), 'the app\'s favourites agree (it was taken off on the page)');
    // the page changes something while the app is open in the other tab
    await p.click('.fg-card .sx-act[data-act="follow"]'); await p.waitForTimeout(600);
    const cls2 = await app.evaluate(id => document.querySelector('#grid .card[data-id="' + id + '"]').className, ID);
    ok(!/\bfollow\b/.test(cls2) && /\bdone\b/.test(cls2), 'an open SnakeList tab takes Unfollow from the page at once (storage event)');
    await app.waitForTimeout(1500); // the app saves its own copy after a card changes: the page's change must survive it
    st = await LS(app, 'sl-web-state'); ok(!st.follow.includes(ID) && st.done.includes(ID) && st.notes[ID] && st.notes['naja-naja'], 'after the app saves, the lists still hold the page\'s change and the sightings');
    // the app marks something; the page shows it
    await app.evaluate(() => { const c = document.querySelector('#grid .card[data-id="python-bivittatus"]'); c.classList.add('wish'); });
    await app.waitForTimeout(1500);
    const q = await ctx.newPage(); await q.goto(BASE + 'species/' + PAGES.bivittatus + '.html', { waitUntil: 'load' }); await q.waitForTimeout(300);
    ok(await q.evaluate(() => document.querySelector('.fg-want').classList.contains('is-on')), 'a Want to see made in the app shows on the species page');
    ok(!aerr.length, 'no app page errors' + (aerr[0] ? ' ' + aerr[0] : ''));
    // ---------- 3. See more info in the app's photo viewer ----------
    for (const vp of [{ w: 1366, h: 900 }, { w: 390, h: 844, m: true }]) {
      const c2 = await ctxFor(b, vp), a2 = await c2.newPage(), e2 = []; a2.on('pageerror', e => e2.push(String(e)));
      await a2.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 120000 });
      await a2.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
      await a2.waitForTimeout(600);
      await a2.evaluate(() => window.SL_openPhoto('crotalus-atrox', 'Western Diamond-backed Rattlesnake', 'Crotalus atrox'));
      await a2.waitForTimeout(300);
      const r = await a2.evaluate(() => { const acts = document.querySelector('.photo-lightbox.open .pl-acts'); if (!acts) return null;
        return { t: [...acts.children].map(x => x.textContent.trim()), href: acts.querySelector('.pl-more').getAttribute('href'),
          boxes: [...acts.children].map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }) }; });
      // v7.05 quick: "Compare with another snake" joins the same row of long buttons (Eduardo: "be how they were before so long")
      ok(r && r.t.slice(0, 2).join() === 'See more info,Explore in 3D' && r.t.length <= 3, (vp.m ? 'phone' : 'desktop') + ': photo viewer shows See more info beside Explore in 3D: ' + JSON.stringify(r && r.t));
      ok(r && /species\/western-diamond-backed-rattlesnake-crotalus-atrox(\.html)?$/.test(r.href), 'See more info goes to the snake\'s page: ' + (r && r.href));
      ok(r && r.boxes.every(x => x[3] <= 40) && (vp.m ? r.boxes.every(x => x[0] === r.boxes[0][0] && x[2] === r.boxes[0][2] && x[2] > 250) : r.boxes.every(x => x[1] === r.boxes[0][1] && x[2] > 150)),
        (vp.m ? 'phone: long full-width buttons, one under the other' : 'desktop: long buttons on one line') + ', not taller than 40 px: ' + JSON.stringify(r && r.boxes));
      await a2.screenshot({ path: 'docs/evidence/pages-v704/seemore-after-' + (vp.m ? 'phone' : 'desk') + '.jpg', type: 'jpeg', quality: 78 });
      await Promise.all([a2.waitForNavigation({ timeout: 20000 }), a2.click('.photo-lightbox .pl-more')]);
      ok(/crotalus-atrox/.test(a2.url()) && await a2.evaluate(() => document.querySelector('main.sp-main') && document.querySelector('main.sp-main').dataset.id === 'crotalus-atrox'), 'clicking it opens that page: ' + a2.url().replace(BASE, ''));
      ok(!e2.length, 'no app page errors' + (e2[0] ? ' ' + e2[0] : ''));
      await c2.close();
    }
    await ctx.close();
  }
  // ---------- 4. layout: sections, contents, sideways, video ----------
  for (const vp of [{ n: 'w320', w: 320, h: 700, m: true }, { n: 'phone390', w: 390, h: 844, m: true }, { n: 'w430', w: 430, h: 900, m: true }, { n: 'tablet', w: 768, h: 1024, m: true }, { n: 'desk', w: 1366, h: 900 }]) {
    const ctx = await ctxFor(b, vp);
    for (const [k, slug] of Object.entries(PAGES)) {
      const p = await ctx.newPage(), errs = [], media = [];
      p.on('pageerror', e => errs.push(String(e))); p.on('request', r => { if (/\.(webm|mov|ogv|mp4)(\?|$)/.test(r.url())) media.push(r.url()); });
      await p.goto(BASE + 'species/' + slug + '.html', { waitUntil: 'load' }); await p.waitForTimeout(350);
      const r = await p.evaluate(() => {
        const links = [...document.querySelectorAll('.sv-toclist a, .pro-toc a')].map(a => a.getAttribute('href').slice(1));
        const toc = document.querySelector('.sx-toc, .pro-toc'), ol = document.querySelector('.sx-toc .sv-toclist');
        return { ids: links, missing: links.filter(i => !document.getElementById(i)), pos: toc && getComputedStyle(toc).position,
          rowScroll: ol ? getComputedStyle(ol).overflowX : '', rowFlex: ol ? getComputedStyle(ol).flexWrap : '',
          sideways: document.documentElement.scrollWidth - innerWidth, video: !!document.querySelector('.sx-vplay'), vtag: document.querySelectorAll('video').length,
          titles: [...document.querySelectorAll('.sx-acts [title], .sx-yours [title], .sx-video [title]')].length,
          overlap: (() => { const bs = [...document.querySelectorAll('.fg-card .sx-acts a, .fg-card .sx-acts button')].map(x => x.getBoundingClientRect()).filter(x => x.width);
            for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) return true; } return false; })() };
      });
      const L = vp.n + ' ' + k + ': ';
      ok(r.ids.length >= 5 && !r.missing.length, L + r.ids.length + ' contents links, every one has its section' + (r.missing.length ? ' (missing ' + r.missing + ')' : ''));
      ok(r.sideways <= 1, L + 'no sideways scrolling (' + r.sideways + ')');
      ok(!r.overlap, L + 'hero buttons do not overlap');
      ok(!r.titles, L + 'no hover title tooltips on the new UI');
      if (k !== 'pro') {
        ok(r.pos === 'sticky', L + 'contents list is sticky');
        if (vp.w < 1000) ok(r.rowScroll === 'auto' && r.rowFlex === 'nowrap', L + 'contents list is one scrolling row on a phone/tablet');
        // p18 species (18 Dec): the order changed on purpose - Family & taxonomy after Did you know; Venom is part of Danger to humans
        const order = ['overview', 'where', 'size', 'diet-behaviour', 'life-cycle', 'conservation', 'danger', 'facts', 'taxonomy', 'similar', 'media', 'yours', 'gaps', 'sources'];
        const seq = r.ids.filter(i => order.includes(i)).map(i => order.indexOf(i));
        ok(seq.every((v, i) => !i || v > seq[i - 1]) && r.ids[r.ids.length - 1] === 'sources', L + 'sections in field-guide order: ' + r.ids.join(','));
      }
      if (k === 'blind' && vp.n === 'desk') {
        const g = await p.evaluate(() => (document.getElementById('gaps') || {}).textContent || '');
        ok(/Not yet documented/.test(g) && /Diet|Reproduction/.test(g), L + 'a poorly known species names what is not yet documented');
      }
      const sid = await p.evaluate(() => document.querySelector('main').dataset.id);
      if (videos[sid]) {
        ok(r.video && !r.vtag && !media.length, L + 'video is a still + Play button; no video file fetched before Play');
        if (vp.n === 'desk' || vp.n === 'phone390') {
          await p.evaluate(() => document.querySelector('.sx-vplay').scrollIntoView({ block: 'center' }));
          await p.click('.sx-vplay'); await p.waitForTimeout(300);
          const v = await p.evaluate(() => { const v = document.querySelector('.sx-video video, .sx-vfail'); return v ? { tag: v.tagName, muted: v.muted, controls: v.controls, auto: v.autoplay } : null; });
          ok(v && ((v.tag === 'VIDEO' && v.muted && v.controls && !v.auto) || v.tag === 'P'), L + 'Play makes a muted <video> with controls (or the Commons link when it cannot play offline): ' + JSON.stringify(v));
        }
      }
      ok(!errs.length, L + 'no page errors' + (errs[0] ? ' ' + errs[0] : ''));
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
