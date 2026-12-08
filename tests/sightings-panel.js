// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/sightings-panel.js [screenshot-dir]
// v6.43 The sighting panels sit like SnakeList's other panels:
//  * Mark Seen / log a sighting (#note-sheet): centred on the screen, inside it, its own scroll; the X at the top and
//    Save / Cancel at the bottom are always on the screen (also with the place map open, at 1280x900, 820x1180, 390x844
//    and 360x740); with the on-screen keyboard up the card fits above it; a photo button; nothing saved is changed by
//    opening and closing it.
//  * My Sightings: species and encounters are counted apart; the newest encounter's date and place are on the card.
//  * The map's sighting card on a phone: a sheet along the bottom of the screen (not squeezed inside the map), inside the
//    screen, its X on top and reachable; on a computer it stays a small card beside its dot, inside the map.
//  * Settings: no "[object Object]", "undefined" or "NaN" in any tab; the setting is called Share my location.
//  * No "Turn your phone sideways" screen on an upright phone.
// iNaturalist is MOCKED with tests/fixtures/inat-sightings.json.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
const FIX = require(path.join(__dirname, 'fixtures', 'inat-sightings.json')).results;
const BY_ID = {}; FIX.forEach(o => { BY_ID[o.id] = o; });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const STATE = {
  done: ['boa-constrictor', 'python-regius', 'natrix-natrix', 'vipera-berus'],
  wish: [], follow: [],
  notes: {
    'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' },
    'python-regius': { iso: '2023-08', when: 'Aug 2023', where: 'Accra, Ghana', more: JSON.stringify([{ iso: '2022-01-03', where: 'Kumasi, Ghana' }, { iso: '2021', where: '≈ Lomé, Togo', cond: 'dead' }]), n: '3' },
    'natrix-natrix': { where: 'Sintra, Portugal' },
  },
};
async function route(r) {
  const u = r.request().url();
  const J = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (/static\.inaturalist\.org\/photos\//.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
  if (/api\.inaturalist\.org\/v1\/taxa\?/.test(u)) return J({ results: [{ id: 85553, name: 'Serpentes' }] });
  const det = u.match(/api\.inaturalist\.org\/v1\/observations\/(\d+)/);
  if (det) return J(BY_ID[+det[1]] ? { total_results: 1, results: [BY_ID[+det[1]]] } : { total_results: 0, results: [] });
  if (/api\.inaturalist\.org\/v1\/observations\?/.test(u)) {
    if (/per_page=0/.test(u)) return J({ total_results: FIX.length, results: [] });
    const q = new URL(u).searchParams, s = +q.get('swlat'), w = +q.get('swlng'), n = +q.get('nelat'), e = +q.get('nelng');
    const res = (+q.get('page') || 1) > 1 ? [] : FIX.filter(o => { const [lo, la] = o.geojson.coordinates; return la >= s && la <= n && lo >= w && lo <= e; });
    return J({ total_results: res.length, page: 1, per_page: 200, results: res });
  }
  return r.abort();
}
// is the element on the screen and the top thing at its centre (so a tap reaches it)?
const reach = (p, sel) => p.evaluate((sel) => {
  const e = document.querySelector(sel); if (!e) return { ok: false, why: 'missing' };
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const inView = r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
  const top = document.elementFromPoint(x, y);
  return { ok: inView && !!top && (top === e || e.contains(top)), r: [r.left, r.top, r.right, r.bottom].map(Math.round), top: top && (top.id || top.className) };
}, sel);

async function page(b, vp, phone) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, route);
  await p.addInitScript((st) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-sighting-photos:boa-constrictor', JSON.stringify(['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='])); localStorage.setItem('sl-test-seeded', '1'); }
  }, JSON.stringify(STATE));
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p };
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [label, vp] of [['1280x900', { width: 1280, height: 900 }], ['820x1180', { width: 820, height: 1180 }], ['390x844', { width: 390, height: 844 }], ['360x740', { width: 360, height: 740 }]]) {
    if (process.env.ONLY && process.env.ONLY !== label) continue; // (ONLY=390x844 runs one size)
    const phone = vp.width < 600;
    const { ctx, p } = await page(b, vp, phone || vp.width < 900);
    console.log('--- ' + label);
    if (phone) ok(await p.evaluate(() => !/Turn your phone sideways/i.test(document.body.innerText) && !document.querySelector('.rotate-gate')), label + ': no "Turn your phone sideways" screen upright');
    // ---- My Sightings: species and encounters apart
    await p.click('#tab-sightings'); await p.waitForTimeout(900); await p.evaluate(() => { const t = document.getElementById('sj-tab-seen'); if (t) t.click(); }); await p.waitForTimeout(400);
    const rc = await p.evaluate(() => document.getElementById('result-count').textContent);
    ok(/^4 species seen · 5 encounters logged$/.test(rc), label + ': My Sightings counts species and encounters apart ("' + rc + '")');
    const nb = await p.evaluate(() => getComputedStyle(document.querySelector('#grid .card[data-id="boa-constrictor"] .note-btn'), '::before').content);
    ok(/Seen/.test(nb) && /\\A|\n/.test(nb) || /attr\(data-when\)/.test(nb) || /12 May 2024/.test(nb), label + ': the journal card shows the date and the place on their own lines (' + nb.slice(0, 80) + ')');
    const before = await p.evaluate(() => localStorage.getItem('sl-web-state'));
    // ---- the sighting form
    const btn = p.locator('#grid .card[data-id="python-regius"] .note-btn').first();
    await btn.scrollIntoViewIfNeeded(); await btn.click(); await p.waitForTimeout(600);
    const g = await p.evaluate(() => { const c = document.querySelector('#note-sheet .note-card').getBoundingClientRect(), sh = document.getElementById('note-sheet').getBoundingClientRect(); return { l: c.left, r: c.right, t: c.top, b: c.bottom, w: c.width, vw: innerWidth, cw: sh.left + sh.right, vh: innerHeight }; });
    ok(g.l >= 0 && g.r <= g.vw && g.t >= 0 && g.b <= g.vh, label + ': the sighting form is inside the screen ' + JSON.stringify(g));
    ok(Math.abs((g.l + g.r) / 2 - g.cw / 2) < 2, label + ': the sighting form is centred in its backdrop, like the other panels (the backdrop leaves the page scrollbar gutter, as every SnakeList dialog does)');
    ok((await reach(p, '#note-x')).ok, label + ': its X (close) is on the screen and reachable');
    ok((await reach(p, '#note-save')).ok, label + ': Save is on the screen and reachable ' + JSON.stringify(await reach(p, '#note-save')));
    ok(await p.evaluate(() => document.querySelectorAll('#note-encs .note-enc').length === 3), label + ': its three encounters are there to pick and edit');
    ok(await p.evaluate(() => !document.querySelector('.note-photo-f').hidden && /photo/i.test(document.getElementById('note-photo').textContent)), label + ': it has a photo button');
    // the place map open (the tallest the form gets): X and Save still on the screen, the card scrolls on its own
    await p.click('#note-map'); await p.waitForTimeout(700);
    await p.evaluate(() => { const c = document.querySelector('#note-sheet .note-card'); c.scrollTop = c.scrollHeight / 2; }); await p.waitForTimeout(150);
    ok((await reach(p, '#note-x')).ok && (await reach(p, '#note-save')).ok, label + ': with the place map open and scrolled, X and Save stay on the screen');
    const sc = await p.evaluate(() => { const c = document.querySelector('#note-sheet .note-card'); return { sh: c.scrollHeight, ch: c.clientHeight, b: c.getBoundingClientRect().bottom, vh: innerHeight }; });
    ok(sc.b <= sc.vh, label + ': the card never runs off the bottom of the screen ' + JSON.stringify(sc));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'note-' + label + '.png') });
    // the keyboard (emulated: --sl-kb / html.sl-kb, as the mobile code sets them): the card fits above it
    if (phone) {
      await p.evaluate(() => { const R = document.documentElement; R.style.setProperty('--sl-kb', '320px'); R.classList.add('sl-kb'); }); await p.waitForTimeout(200);
      const kb = await p.evaluate(() => { const c = document.querySelector('#note-sheet .note-card').getBoundingClientRect(); return { b: c.bottom, top: innerHeight - 320 }; });
      ok(kb.b <= kb.top + 1, label + ': with the keyboard up the form fits above it ' + JSON.stringify(kb));
      await p.evaluate(() => { const R = document.documentElement; R.style.removeProperty('--sl-kb'); R.classList.remove('sl-kb'); });
    }
    await p.click('#note-x'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !document.getElementById('note-sheet').classList.contains('open')), label + ': the X closes it (nothing was changed)');
    const after = await p.evaluate(() => localStorage.getItem('sl-web-state'));
    // (the app saves a note without a date as iso/when null - the same as leaving them out)
    const norm = (x) => { const o = JSON.parse(x || '{}'); ['done', 'wish', 'follow'].forEach((k) => { o[k] = (o[k] || []).slice().sort(); }); const n = {}; Object.keys(o.notes || {}).sort().forEach((k) => { const v = {}; Object.keys(o.notes[k]).sort().forEach((f) => { if (o.notes[k][f] != null) v[f] = o.notes[k][f]; }); n[k] = v; }); o.notes = n; return JSON.stringify(o); };
    ok(norm(before) === norm(after), label + ': opening and closing the form changed nothing saved' + (norm(before) === norm(after) ? '' : ' BEFORE ' + before + ' AFTER ' + after));
    // the photo button: a snake with your photo -> "See your photos" opens them (over the form); its X closes them again
    if (label === '1280x900') {
      const bb = p.locator('#grid .card[data-id="boa-constrictor"] .note-btn').first(); await bb.scrollIntoViewIfNeeded(); await bb.click(); await p.waitForTimeout(500);
      ok(await p.evaluate(() => document.getElementById('note-photo').textContent === 'See your photos'), label + ': with a photo saved, the form offers See your photos');
      await p.click('#note-photo'); await p.waitForTimeout(600);
      ok(await p.evaluate(() => !!document.querySelector('.ps-sheet.open')), label + ': See your photos opens your photos of this snake');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      if (await p.evaluate(() => document.getElementById('note-sheet').classList.contains('open'))) { await p.click('#note-x'); await p.waitForTimeout(400); }
      ok(norm(before) === norm(await p.evaluate(() => localStorage.getItem('sl-web-state'))) && await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sighting-photos:boa-constrictor') || '[]').length === 1), label + ': and nothing saved changed (list and photo) - Escape closed the photos, it did not press their Remove X');
      // Back with your photos open closes them - it never presses a photo's Remove X (it used to: the X matched the close-button pattern)
      await p.waitForTimeout(600); // (a click just after the form closes is swallowed on purpose - the double-tap shield)
      await p.evaluate(() => document.querySelector('#grid .card[data-id="boa-constrictor"] .photo-btn').click()); await p.waitForTimeout(600);
      const psOpen = await p.evaluate(() => !!document.querySelector('.ps-sheet.open'));
      await p.goBack().catch(() => {}); await p.waitForTimeout(700);
      const bk = await p.evaluate(() => ({ open: !!document.querySelector('.ps-sheet.open'), n: JSON.parse(localStorage.getItem('sl-sighting-photos:boa-constrictor') || '[]').length, url: location.href }));
      ok(psOpen && !bk.open && bk.n === 1, label + ': Back closes your photos and keeps every photo ' + JSON.stringify({ psOpen, bk }));
    }
    // ---- Settings: no [object Object] / undefined / NaN in any tab
    if (label === '1280x900' || label === '390x844') {
      await p.evaluate(() => document.getElementById('set-btn').click()); await p.waitForTimeout(500);
      const tabs = await p.$$eval('#sl-settings [role="tab"]', ts => ts.map(t => t.id));
      let bad = [];
      for (const t of tabs) {
        await p.evaluate((t) => document.getElementById(t).click(), t); await p.waitForTimeout(250);
        bad = bad.concat(await p.evaluate(() => { const box = document.getElementById('sl-settings'); const out = [];
          if (/\[object [A-Za-z]+\]|\bundefined\b|\bNaN\b/.test(box.innerText)) out.push(box.innerText.match(/.{0,40}(\[object [A-Za-z]+\]|\bundefined\b|\bNaN\b).{0,20}/)[0]);
          box.querySelectorAll('[aria-label],[title]').forEach(e => { const v = (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || ''); if (/\[object|undefined|NaN/.test(v)) out.push(v); });
          return out; }));
      }
      ok(tabs.length >= 5 && !bad.length, label + ': Settings shows no [object Object] / undefined / NaN in its ' + tabs.length + ' tabs ' + JSON.stringify(bad));
      ok(await p.evaluate(() => /Share my location/.test(document.getElementById('sl-settings').textContent) && !/\[object/.test(document.getElementById('sl-settings').innerHTML)), label + ': the setting is called Share my location; no [object Object] even in the markup');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    // ---- the map's sighting card
    if (label === '1280x900' || label === '390x844' || label === '360x740') {
      await p.click('#tab-map'); await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }); await p.waitForTimeout(800);
      await p.evaluate(() => window.SL_FLY_BOX(-9.7, -7.4, 38.35, 40.45)); await p.waitForTimeout(600);
      await p.click('#sg-toggle'); await p.waitForTimeout(2500);
      const d = await p.evaluate(() => (window.SL_SG_DEBUG().dots || [])[0] || null);
      ok(!!d, label + ': the sightings dots are on the map');
      if (d) {
        await p.evaluate((dot) => { const c = document.getElementById('globe').getBoundingClientRect(); window.scrollBy(0, c.top + dot.y - innerHeight / 2); }, d);
        const pos = await p.evaluate((dot) => { const c = document.getElementById('globe').getBoundingClientRect(); return { x: c.left + dot.x, y: c.top + dot.y }; }, d);
        await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(1500);
        const c = await p.evaluate(() => { const s = document.getElementById('sg-pop'), r = s.getBoundingClientRect(), st = document.getElementById('globe-stage').getBoundingClientRect(), cs = getComputedStyle(s);
          return { hidden: s.hidden, pos: cs.position, l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height, w: r.width, vw: innerWidth, vh: innerHeight, sl: st.left, sr: st.right, stt: st.top, sb: st.bottom }; });
        ok(!c.hidden && c.l >= 0 && c.r <= c.vw && c.t >= 0 && c.b <= c.vh, label + ': the sighting card is inside the screen ' + JSON.stringify(c));
        ok((await reach(p, '#sg-pop .sg-x')).ok, label + ': its X is on the screen and reachable');
        if (phone) {
          ok(c.pos === 'fixed' && c.vh - c.b < 30 && Math.abs((c.l + c.r) / 2 - c.vw / 2) < 2 && c.h > c.vh * 0.4, label + ': on a phone it is a sheet along the bottom of the screen, centred, tall enough to read');
          const dotY = await p.evaluate(() => { const m = window.SL_SG_DEBUG(); const o = (m.dots || []).find(x => x.id === m.open) || null; if (!o) return null; return document.getElementById('globe').getBoundingClientRect().top + o.y; });
          if (dotY != null) ok(dotY < c.t, label + ': the picked dot is above the sheet, not under it (' + Math.round(dotY) + ' < ' + Math.round(c.t) + ')');
        } else ok(c.w <= 310 && c.l >= c.sl && c.r <= c.sr && c.t >= c.stt && c.b <= c.sb, label + ': on a computer it is the small card beside its dot, inside the map');
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'mapcard-' + label + '.png') });
      }
    }
    ok(!p.errs.length, label + ': no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
