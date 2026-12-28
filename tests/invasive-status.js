// v7.03 (Eduardo, 12 Dec 2026): "Invasive" is not the same as "introduced" or "non-established". Checks that
//  - data/introduced-status.json has the per-area model (origin / establishment / invasive / evidence) and agrees with the
//    app's INVASIVE table (est, inv) and with the cards (data-invasive = only the places a source calls invasive,
//    data-introduced = every place people brought it to);
//  - the Invasive filter counts and shows only species invasive somewhere; the cards say where ("Invasive in Guam",
//    "Introduced: Florida, Hawaii"), never a bare "Invasive";
//  - the Map's place panel says "introduced" vs "invasive" per species (Florida: Burmese python invasive, Brahminy
//    blindsnake introduced), and its count note too;
//  - the species pages have the "Native and introduced range" block with the right words and a source for every row.
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/invasive-status.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };

// ---- 1. the data, read straight from the files
const IS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'introduced-status.json'), 'utf8'));
const app = fs.readFileSync(path.join(ROOT, 'snakelist-synced.html'), 'utf8');
const tbl = app.split('var INVASIVE = {')[1].split('};')[0];
const T = {};
for (const m of tbl.matchAll(/"([a-z0-9-]+)":\s*\[([\s\S]*?)\](?=,\s*(?:\/\/[^\n]*\n\s*)*"|\s*$)/g)) {
  T[m[1]] = [...m[2].matchAll(/\{([^{}]*)\}/g)].map((o) => {
    const g = (k) => ((o[1].match(new RegExp(k + ':\\s*"([^"]*)"')) || [])[1] || '');
    return { name: g('name'), note: g('note'), est: g('est'), inv: g('inv') };
  });
}
const species = Object.keys(IS).filter((k) => k[0] !== '_');
ok(species.length >= 12, 'introduced-status.json lists ' + species.length + ' species');
let rows = 0, badRows = [];
for (const id of species) {
  for (const e of IS[id]) {
    rows++;
    if (e.origin !== 'introduced' || !['established', 'non-established', 'uncertain', 'unknown'].includes(e.establishment) ||
        !['yes', 'no', 'unknown'].includes(e.invasive) || !['strong', 'moderate', 'limited'].includes(e.evidence)) badRows.push(id + ' ' + e.area + ': fields');
    if (e.status !== (e.invasive === 'yes' ? 'invasive' : 'introduced')) badRows.push(id + ' ' + e.area + ': status (old field) disagrees');
    if (e.invasive === 'yes' && !(e.src && e.src.url) && !(e.more_sources || []).length) badRows.push(id + ' ' + e.area + ': invasive without a source');
    const t = (T[id] || []).find((x) => (x.note || x.name) === e.place);
    if (!t) badRows.push(id + ' ' + e.place + ': not in the app table');
    else if (t.inv !== e.invasive || t.est !== e.establishment) badRows.push(id + ' ' + e.place + ': app table says est ' + t.est + ' inv ' + t.inv);
  }
}
ok(!badRows.length, rows + ' per-area rows: complete, sourced where invasive, and the same as the app table' + (badRows.length ? ' - ' + badRows.join('; ') : ''));
ok(Object.keys(T).every((id) => species.includes(id)), 'every species in the app table has its sources in introduced-status.json');
const invIds = Object.keys(T).filter((id) => T[id].some((x) => x.inv === 'yes')).sort();
const cardAttr = (id, a) => { const m = app.match(new RegExp('<div class="card" data-id="' + id + '"[^>]*>')); const v = m && m[0].match(new RegExp(' ' + a + '="([^"]*)"')); return v ? v[1] : null; };
const withInvAttr = [...app.matchAll(/<div class="card" data-id="([a-z0-9-]+)"[^>]* data-invasive="/g)].map((m) => m[1]).sort();
ok(JSON.stringify(withInvAttr) === JSON.stringify(invIds), 'data-invasive is on exactly the ' + invIds.length + ' species invasive somewhere (' + withInvAttr.join(', ') + ')');
ok(Object.keys(T).every((id) => cardAttr(id, 'data-introduced')), 'every introduced species card has data-introduced');
ok(!/class="tag tag-inv"[^>]*>Invasive<\/span>/.test(app), 'no card has a bare "Invasive" tag');

// ---- 2. the app
const LS = { 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-xmas-welcome-seen:xmas2026': '1', 'sl-ann:xmas-extended-2027': '1', 'sl-season:seen:xmas2027': '1', 'sl-season:seen:newyear2027': '1', 'sl-consent': 'essential' };
async function open(b, vp, url) {
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript((ls) => { for (const k in ls) try { localStorage.setItem(k, ls[k]); } catch (e) {} }, LS);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return { ctx, p, errs };
}
(async () => {
  const b = await chromium.launch();
  for (const [vn, vp] of [['desktop', { width: 1366, height: 900 }], ['phone320', { width: 320, height: 700 }]]) {
    const { ctx, p, errs } = await open(b, vp, 'index.html');
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
    const tagsNow = () => p.evaluate(() => [...document.querySelectorAll('#grid .card .tag-inv, #grid .card .tag-intro')].filter((t) => t.closest('.card').offsetParent).map((t) => [t.closest('.card').dataset.id, t.className, t.textContent]));
    const r = { chip: await p.evaluate(() => document.getElementById('chip-invasive').textContent), tags: [] };
    for (const id of Object.keys(T).filter((x) => !invIds.includes(x))) {
      await p.fill('#search', await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"]').dataset.name, id)); await p.waitForTimeout(1000);
      r.tags.push(...(await tagsNow()).filter((t) => t[0] === id));
    }
    await p.fill('#search', ''); await p.waitForTimeout(800);
    ok(new RegExp('Invasive\\s*' + invIds.length + '\\b').test(r.chip), vn + ': the Invasive chip counts ' + invIds.length + ' (' + r.chip.trim() + ')');

    await p.evaluate(() => { const d = document.querySelector('details.fsec[data-sec="other"]'); if (d) d.open = true; document.getElementById('chip-invasive').click(); });
    await p.waitForTimeout(1200);
    const shown = await p.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).map((c) => c.dataset.id).sort());
    ok(JSON.stringify(shown) === JSON.stringify(invIds), vn + ': the Invasive filter shows exactly those species (not Viperine Snake, False Smooth Snake, Brahminy Blindsnake)');
    r.tags.push(...await tagsNow());
    if (r.tags.length !== Object.keys(T).length) console.log(JSON.stringify(r.tags));
    ok(r.tags.length === Object.keys(T).length && r.tags.every(([id, cls, t]) => (invIds.includes(id) ? /tag-inv/.test(cls) && /^Invasive (in|on) /.test(t) : /tag-intro/.test(cls) && /^Introduced: /.test(t))),
      vn + ': every introduced species has one tag saying where - "Invasive in ..." or "Introduced: ..."');
    const over = await p.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#grid .card').forEach((c) => {
        if (!c.offsetParent) return; const cr = c.getBoundingClientRect();
        const btns = [...c.querySelectorAll('.seen-btn, .map-btn')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect());
        c.querySelectorAll('.card-tags .tag').forEach((t) => { const q = t.getBoundingClientRect(); if (!t.offsetParent) return;
          if (q.right > cr.right + 1) bad.push(c.dataset.id + ' wider than card');
          if (btns.some((bb) => q.bottom > bb.top + 1 && q.top < bb.bottom - 1 && q.right > bb.left + 1 && q.left < bb.right - 1)) bad.push(c.dataset.id + ' tag over a button'); });
      });
      return bad;
    });
    ok(!over.length, vn + ': no tag wider than its card or over the Mark Seen / See more info buttons' + (over.length ? ' - ' + over.join(', ') : ''));
    ok(await p.evaluate(() => /introduced alone is not invasive/.test(document.getElementById('newsp-help').textContent) && !document.querySelector('#chip-invasive[title], #newsp-help [title]')), vn + ': the help line explains Invasive (no title tooltip)');
    if (SHOTS) { const g = await p.$('#grid'); await g.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await p.screenshot({ path: SHOTS + '/invasive-filter-' + vn + '.jpg', type: 'jpeg', quality: 75 }); }
    ok(await p.evaluate(() => window.SL_INTRO.sum(window.SL_INVASIVE['hemorrhois-hippocrepis']) === 'invasive in Ibiza, Formentera and Mallorca; introduced in Sardinia and Pantelleria'), vn + ': a species invasive in one place and only introduced in another says both');
    if (vn === 'desktop') { // the "where it lives" map sheet: the orange places, each with its own word
      const sh = {};
      for (const id of ['hemorrhois-hippocrepis', 'indotyphlops-braminus', 'python-bivittatus']) {
        await p.evaluate((id) => window.showMapSheet(document.querySelector('#grid .card[data-id="' + id + '"]')), id); await p.waitForTimeout(2000);
        sh[id] = await p.evaluate(() => ({ count: document.getElementById('map-count').textContent, list: [...document.querySelectorAll('.map-list span.inv')].map((x) => x.textContent).join(' | ') }));
      }
      ok(/invasive in Ibiza, Formentera and Mallorca; introduced in Sardinia and Pantelleria/.test(sh['hemorrhois-hippocrepis'].count) && /Sardinia and Pantelleria\) · introduced/.test(sh['hemorrhois-hippocrepis'].list), 'where-it-lives map: Horseshoe whip snake - invasive in the Balearics, introduced in Sardinia and Pantelleria');
      ok(/introduced in Florida, Hawaii/.test(sh['indotyphlops-braminus'].count) && !/invasive/.test(sh['indotyphlops-braminus'].count + sh['indotyphlops-braminus'].list), 'where-it-lives map: Brahminy blindsnake - introduced, never "invasive"');
      ok(/invasive in Florida Everglades/.test(sh['python-bivittatus'].count), 'where-it-lives map: Burmese python - invasive in the Florida Everglades');
    }
    ok(!errs.length, vn + ': no page errors' + (errs.length ? ' - ' + errs.join(' | ').slice(0, 300) : ''));
    await ctx.close();
  }

  // the Map: Florida's panel
  {
    const { ctx, p, errs } = await open(b, { width: 1280, height: 900 }, 'index.html?tab=map');
    await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }); await p.waitForTimeout(1000);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());
    const llClick = async (lon, lat, again) => {
      const xy = await p.evaluate(([lon, lat]) => { const c = document.getElementById('globe'), r = c.getBoundingClientRect();
        if (!window.SL_MAP_BOX) { const v = window.SL_MAP_VIEW(); return [r.left + (lon - v.w) / (v.e - v.w) * r.width, r.top + (v.n - lat) / (v.n - v.s) * r.height]; }
        const bx = window.SL_MAP_BOX(); return [r.left + bx[0] + (lon + 180) / 360 * bx[2], r.top + bx[1] + (90 - lat) / 180 * bx[3]]; }, [lon, lat]);
      if (!again && (xy[1] < 0 || xy[1] > 896)) { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView()); await p.waitForTimeout(300); return llClick(lon, lat, true); }
      await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(1500);
    };
    await p.evaluate(() => window.SL_FLY_BOX(-125, -66, 24, 50)); await p.waitForTimeout(1500);
    await llClick(-98, 39); // the United States, then its states, then Florida
    console.log('  (picked: ' + await p.evaluate(() => document.getElementById('cp-title').textContent) + ')');
    await p.click('#see-provinces'); await p.waitForTimeout(1500);
    await llClick(-81.6, 28.3);
    console.log('  (picked: ' + await p.evaluate(() => document.getElementById('cp-title').textContent + ' / ' + document.getElementById('cp-sub').textContent) + ')');
    const f = await p.evaluate(() => ({ title: document.getElementById('cp-title').textContent, sub: document.getElementById('cp-sub').textContent,
      rows: [...document.querySelectorAll('#cp-list .cp-row.cp-intro')].map((r) => [r.dataset.sp, r.classList.contains('cp-inv'), getComputedStyle(r.querySelector('b'), '::after').content]) }));
    ok(/Florida/.test(f.title), 'Map: Florida picked');
    const row = (id) => f.rows.find((x) => x[0] === id) || [];
    // the Map's search: the caption under it says which places are invasive and which only introduced
    await p.fill('#heat-search', 'Horseshoe Whip Snake'); await p.waitForTimeout(2500);
    const cap = await p.evaluate(() => { const c = document.querySelector('#heat-caption .cap-intro'); return c ? c.textContent : ''; });
    ok(/invasive in Ibiza, Formentera and Mallorca, Spain · introduced in [^·]*Sardinia/.test(cap), 'Map search caption: ' + cap);
    await p.fill('#heat-search', ''); await p.waitForTimeout(1200);
    ok(row('python-bivittatus')[1] === true && /invasive here/.test(row('python-bivittatus')[2]), 'Map, Florida: Burmese python "invasive here"');
    ok(row('indotyphlops-braminus')[1] === false && /introduced here/.test(row('indotyphlops-braminus')[2]), 'Map, Florida: Brahminy blindsnake "introduced here", not invasive');
    ok(/Including \d+ introduced \(\d+ invasive\)/.test(f.sub), 'Map, Florida: the count note separates introduced and invasive (' + f.sub + ')');
    // its colours on the map: the key names the place as introduced, not invasive (the Burmese python's says invasive)
    for (const [id, want, not] of [['indotyphlops-braminus', /Introduced/, /Invasive/], ['python-bivittatus', /Invasive/, /Introduced/]]) {
      const row = '#cp-list .cp-row[data-sp="' + id + '"]';
      await p.evaluate((r) => document.querySelector(r).scrollIntoView({ block: 'nearest' }), row); await p.waitForTimeout(700);
      await p.click(row + ' .cpc-card .area-btn'); await p.waitForTimeout(1800);
      const t = await p.evaluate(() => { const a = document.getElementById('ak-intro'); return a && !a.hidden ? a.textContent : ''; });
      ok(want.test(t) && !not.test(t) && /Florida/.test(t), 'Map, area key for ' + id + ': ' + t);
      if (SHOTS && id === 'indotyphlops-braminus') await p.locator('#globe-stage').screenshot({ path: SHOTS + '/map-area-key-braminus.jpg', type: 'jpeg', quality: 70 }).catch(() => {});
      await p.click(row + ' .cpc-card .area-btn'); await p.waitForTimeout(800);
    }
    if (SHOTS) await p.locator('#country-panel, .country-panel, #cp').first().screenshot({ path: SHOTS + '/map-florida-panel.jpg', type: 'jpeg', quality: 80 }).catch(() => {});
    ok(!errs.length, 'Map: no page errors' + (errs.length ? ' - ' + errs.join(' | ').slice(0, 300) : ''));
    await ctx.close();
  }

  // ---- 3. the species pages
  const page = (f) => fs.readFileSync(path.join(ROOT, 'species', f), 'utf8');
  const blk = (s) => { const i = s.indexOf('<h3>Native and introduced range</h3>'); return i < 0 ? '' : s.slice(i, s.indexOf('</ul>', i)); };
  const nat = page('viperine-snake-natrix-maura.html'), bur = page('burmese-python-python-bivittatus.html'), hh = page('horseshoe-whip-snake-hemorrhois-hippocrepis.html');
  const seb = page('african-rock-python-python-sebae.html'), bl = page('brahminy-blindsnake-indotyphlops-braminus.html');
  ok(/Not classed as invasive/.test(blk(nat)) && !/sp-ib inv/.test(blk(nat)), 'species page: Viperine Snake - introduced to Mallorca and Menorca, not classed as invasive');
  ok(/sp-ib inv">Invasive/.test(blk(bur)) && /Established/.test(blk(bur)), 'species page: Burmese python - established and invasive in Florida');
  ok(/Establishment not confirmed/.test(blk(seb)) && /sp-ib inv">Invasive/.test(blk(seb)), 'species page: African rock python - invasive (FWC), establishment not confirmed');
  ok(/Not classed as invasive/.test(blk(bl)) && /Established/.test(blk(bl)), 'species page: Brahminy blindsnake - established, not classed as invasive');
  ok((blk(hh).match(/sp-ib inv">Invasive/g) || []).length === 1 && /Sardinia and Pantelleria[\s\S]*Not classed as invasive/.test(blk(hh)), 'species page: Horseshoe whip snake - invasive in the Balearics, only introduced in Sardinia and Pantelleria');
  ok([nat, bur, hh, seb, bl].every((s) => (blk(s).match(/<li>/g) || []).length - 1 === (blk(s).match(/class="sp-ref"/g) || []).length), 'species pages: every introduced place in the block cites a source');
  ok(!/<span class="sp-ftag">.{0,80}Invasive in/.test(nat), 'species page: no "Invasive in" filter tag on the Viperine Snake');
  // the Viperine Snake page as a person sees it (phone 320)
  {
    const { ctx, p, errs } = await open(b, { width: 320, height: 700 }, 'species/viperine-snake-natrix-maura.html');
    await p.waitForLoadState('load');
    const el = await p.$('.sp-istat');
    ok(!!el, 'species page (320 px): the status block is on the page');
    if (el) {
      await el.scrollIntoViewIfNeeded();
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= 321), 'species page (320 px): no sideways scrolling');
      if (SHOTS) await el.screenshot({ path: SHOTS + '/species-natrix-status-320.jpg', type: 'jpeg', quality: 80 });
    }
    ok(!errs.length, 'species page: no page errors');
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
