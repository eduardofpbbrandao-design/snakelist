// Sightings p25 diagnosis (25 Dec 2026): every place a visitor would expect live iNaturalist sightings, opened in a NEW browser
// profile each time (cold first visit), at desktop 1366, phone 390 and Android 412 (touch), English + Portuguese.
// For each place: the requests to api.inaturalist.org (path + status + results), and how many real observations are on screen.
// Run:  BASE=https://snakelist.com/ node tests/sightings-p25-diag.js <out.json> [shot-dir] [prefix]
//       BASE=http://127.0.0.1:9861/ ... for the branch build (no mocks: the real API).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'https://snakelist.com/';
const OUT = process.argv[2] || 'diag.json', SHOTS = process.argv[3] || null, PFX = process.argv[4] || 'live-before';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = { desk: { w: 1366, h: 900 }, phone: { w: 390, h: 844, m: 1 }, android: { w: 412, h: 915, m: 1 } };
const R = [];

async function ctxFor(b, vp, lang, geo) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m,
    permissions: geo ? ['geolocation'] : [], geolocation: geo || undefined });
  await ctx.addInitScript((lang) => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential'); if (lang) localStorage.setItem('sl-lang', lang);
  }, lang);
  const p = await ctx.newPage(); p.inat = []; p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('response', async (r) => {
    const u = r.url(); if (!/api\.inaturalist\.org/.test(u)) return;
    let n = null, tot = null; try { const j = await r.json(); n = (j.results || []).length; tot = j.total_results; } catch (e) {}
    p.inat.push({ u: u.replace('https://api.inaturalist.org', '').slice(0, 220), s: r.status(), n, tot });
  });
  p.on('requestfailed', (r) => { if (/api\.inaturalist\.org/.test(r.url())) p.inat.push({ u: r.url().replace('https://api.inaturalist.org', '').slice(0, 220), s: 'failed ' + (r.failure() || {}).errorText }); });
  return { ctx, p };
}
async function rec(place, dev, lang, p, extra, shotName) {
  const obsReq = p.inat.filter((x) => /\/observations(\?|\/\d)/.test(x.u) && !/species_counts|per_page=0/.test(x.u));
  const row = Object.assign({ place, dev, lang: lang || 'en', inatRequests: p.inat.length, obsRequests: obsReq.length, requests: p.inat.slice(0, 12), pageErrors: p.errs.slice(0, 3) }, extra);
  R.push(row); console.log(JSON.stringify({ place, dev, lang: row.lang, inat: p.inat.length, obs: obsReq.length, shown: extra.shown, text: (extra.text || '').slice(0, 90) }));
  if (SHOTS && shotName) await p.screenshot({ path: path.join(SHOTS, PFX + '-' + shotName + '.jpg'), type: 'jpeg', quality: 70 }).catch(() => {});
}
async function app(b, dev, lang) {
  const vp = VPS[dev];
  // Sightings: each sub-view
  const { ctx, p } = await ctxFor(b, vp, lang);
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  await p.evaluate(() => document.getElementById('tab-sightings').click());
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.sub, null, { timeout: 60000 }).catch(() => {});
  await p.waitForSelector('#sj-latest .sjl-card[data-oid]', { timeout: 40000 }).catch(() => {});
  await sleep(1500);
  let x = await p.evaluate(() => ({ shown: document.querySelectorAll('#sj-latest .sjl-card[data-oid]').length, ids: [...document.querySelectorAll('#sj-latest .sjl-card[data-oid]')].slice(0, 3).map((c) => +c.dataset.oid), text: ((document.getElementById('sj-latest') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 160) }));
  await p.evaluate(() => { const e = document.getElementById('sj-latest') || document.getElementById('sj-nav'); if (e) e.scrollIntoView({ block: 'start' }); });
  await rec('App > Sightings > My Sightings (Latest snake sightings)', dev, lang, p, x, dev + (lang ? '-' + lang : '') + '-mine');
  for (const [sec, sel, nm] of [['community', '.sji-card[data-oid]', 'Community'], ['explore', '.sj-pins .sji-m, .sj-pins .sji-c', 'Explore Map'], ['feed', '.sji-post[data-oid], .sji-post', 'Wild Feed']]) {
    p.inat = [];
    await p.evaluate((s) => document.getElementById('sj-tab-' + s).click(), sec);
    await p.waitForSelector(sel, { timeout: 45000 }).catch(() => {});
    await sleep(2000);
    x = await p.evaluate((sel) => ({ shown: document.querySelectorAll(sel).length, ids: [...document.querySelectorAll('[data-oid]')].slice(0, 3).map((c) => +c.dataset.oid).filter(Boolean),
      text: ((document.getElementById('sji-count') || document.querySelector('.sji-status') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 160) }), sel);
    await rec('App > Sightings > ' + nm, dev, lang, p, x, dev + (lang ? '-' + lang : '') + '-' + sec);
  }
  await ctx.close();
  // Map > Latest (Worldwide, then Near me with a Lisbon position)
  const g = await ctxFor(b, vp, lang, { latitude: 38.7223, longitude: -9.1393 });
  const q = g.p;
  await q.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await q.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  await q.evaluate(() => document.getElementById('tab-map').click());
  await q.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('lt-toggle'), null, { timeout: 60000 }).catch(() => {});
  await q.evaluate(() => { const t = document.getElementById('lt-toggle'); if (t) t.click(); });
  await q.waitForFunction(() => window.SL_LATEST && ['ok', 'err'].includes(window.SL_LATEST.state().state), null, { timeout: 45000 }).catch(() => {});
  await sleep(800);
  const lst = () => q.evaluate(() => { const s = window.SL_LATEST ? window.SL_LATEST.state() : null; return { shown: document.querySelectorAll('#lt-panel .lt-row').length, ids: s ? s.ids.slice(0, 3) : [], total: s && s.total, text: ((document.getElementById('lt-panel') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 160) }; });
  await rec('App > Map > Latest (Worldwide)', dev, lang, q, await lst(), dev + (lang ? '-' + lang : '') + '-map-latest');
  q.inat = [];
  await q.evaluate(() => { const b = document.querySelector('#lt-panel [data-lt="where"][data-v="near"]'); if (b) b.click(); });
  await q.waitForFunction(() => { const s = window.SL_LATEST && window.SL_LATEST.state(); return s && s.mode === 'near' && ['ok', 'err'].includes(s.state); }, null, { timeout: 45000 }).catch(() => {});
  await sleep(800);
  await rec('App > Map > Latest (Near me, Lisbon)', dev, lang, q, await lst(), dev + (lang ? '-' + lang : '') + '-map-near');
  await g.ctx.close();
  // a species card's "See more info" panel (the first card of the checklist)
  const h = await ctxFor(b, vp, lang);
  await h.p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await h.p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
  await sleep(1500); h.p.inat = [];
  const nm = await h.p.evaluate(() => { const b = document.querySelector('.card .map-btn, .map-btn'); if (!b) return null; const c = b.closest('[data-sci], .card'); b.click(); return c ? (c.dataset.sci || (c.querySelector('i, em') || {}).textContent || '') : ''; });
  await sleep(9000);
  x = await h.p.evaluate(() => { const d = document.querySelector('.sp-modal.open, .info-panel.open, [role="dialog"][aria-modal="true"], .modal.open, .mi-ov, #map-panel'); const t = d ? d.innerText : document.body.innerText; const m = t.match(/[^\n]*(iNaturalist|sighting|observ)[^\n]*/gi) || [];
    return { shown: document.querySelectorAll('[data-oid]').length, text: m.slice(0, 4).join(' | ').slice(0, 220) }; });
  await rec('App > species card > See more info (' + (nm || '?') + ')', dev, lang, h.p, x, dev + (lang ? '-' + lang : '') + '-moreinfo');
  await h.ctx.close();
}
async function staticPage(b, dev, lang, rel, label) {
  const { ctx, p } = await ctxFor(b, VPS[dev], lang);
  await p.goto(BASE + rel, { waitUntil: 'load', timeout: 120000 }).catch(() => {});
  // scroll through the whole page like a reader, then wait for anything that loads late
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 700) { await p.evaluate((y) => window.scrollTo(0, y), y); await sleep(120); }
  await sleep(6000);
  const x = await p.evaluate(() => { const s = document.querySelector('.p25-obs'); const t = document.body.innerText; const m = t.match(/[^\n]*(recent(ly)? (sightings|observations|seen)|avistamentos recentes|observa[cç][oõ]es recentes)[^\n]*/gi) || [];
    return { shown: document.querySelectorAll('.p25-card[data-oid]').length, ids: [...document.querySelectorAll('.p25-card[data-oid]')].slice(0, 3).map((c) => +c.dataset.oid), section: !!s, text: (s ? s.innerText : m.join(' | ')).replace(/\s+/g, ' ').slice(0, 200) }; });
  if (x.section) await p.evaluate(() => document.querySelector('.p25-obs').scrollIntoView({ block: 'start' }));
  await rec(label, dev, lang, p, x, dev + (lang ? '-' + lang : '') + '-' + rel.replace(/^species\//, '').replace(/[\/.]/g, '_'));
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const runs = [['desk', ''], ['phone', ''], ['android', ''], ['phone', 'pt']];
  for (const [dev, lang] of runs) {
    if (!ONLY.length || ONLY.includes('app')) await app(b, dev, lang).catch((e) => console.log('app error', dev, e.message));
    for (const [rel, label] of [['species/common-death-adder-acanthophis-antarcticus.html', 'Species page (Common Death Adder)'], ['species/ball-python-python-regius.html', 'Species page (Ball Python)'],
      ['species/country/portugal.html', 'Country page (Portugal)'], ['species/region/us-texas.html', 'State page (Texas)'], ['species/city/pt-lisbon.html', 'City page (Lisbon)']]) {
      if (ONLY.length && !ONLY.includes('static')) continue;
      if (dev === 'android' && /python|texas/.test(rel)) continue;
      await staticPage(b, dev, lang, rel, label).catch((e) => console.log('page error', rel, e.message));
    }
  }
  await b.close();
  fs.writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), rows: R }, null, 1));
})();
