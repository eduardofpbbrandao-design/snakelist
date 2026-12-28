// v7.05 (Eduardo, 12 Dec 2026: "add music for all regions no matter what"): every one of the 18 music regions has music, and
// a Boa, an Adder, a Taipan, an African and a South American snake all get the "Music from its home" button; it plays, stops,
// and the region chooser works for a snake of several regions. Original SnakeList pieces say so ("Original music for ...",
// "Made by SnakeList"); real recordings keep "Music from ..." with licence + source.
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/music-v705.js   (W=1366,390 DARK=0,1)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9221) + '/';
const PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const data = JSON.parse(fs.readFileSync(__dirname + '/../sightings/music/music.json', 'utf8'));
const SNAKES = [ // [record id, species id, name, country of the sighting]
  ['SLO-T705-BOA1', 'boa-constrictor', 'Boa Constrictor', 'Costa Rica'],
  ['SLO-T705-ADD1', 'vipera-berus', 'European Adder', 'United Kingdom'],
  ['SLO-T705-TAI1', 'oxyuranus-scutellatus', 'Coastal Taipan', 'Australia'],
  ['SLO-T705-MAM1', 'dendroaspis-polylepis', 'Black Mamba', 'Kenya'],
  ['SLO-T705-LAN1', 'bothrops-atrox', 'Common Lancehead', 'Brazil'],
];

async function open(b, w, dark) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  if (process.env.DEBUG) { p.on('requestfailed', (r) => console.log('FAILED', r.url(), r.failure() && r.failure().errorText)); p.on('response', (r) => { if (/music/.test(r.url())) console.log('RESP', r.status(), r.url()); }); p.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 200))); }
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((snakes) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-t705')) {
      localStorage.setItem('sl-t705', '1');
      const rec = ([id, sp, name, country]) => ({ id, v: 1, source: 'snakelist', owner: 'device:t705', species: sp, name, sci: sp.replace(/-/g, ' '), date: { prec: 'day', iso: '2025-06-02' }, time: '', loc: { text: country, approx: true, method: 'text', country },
        privacy: 'private', count: 1, cond: 'alive', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: '', photos: 0, flags: [], idHistory: [], audit: [], createdAt: 1749000000000, updatedAt: 1749000000000 });
      localStorage.setItem('sl-sj-records', JSON.stringify({ v: 1, tomb: {}, del: {}, recs: snakes.map(rec) }));
    }
  }, SNAKES);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  await p.waitForTimeout(800);
  return { ctx, p, phone };
}

(async () => {
  // ---- the data: 18 regions, all with music, all countries covered, honest labels, small files
  ok(data.regions.length === 18, data.regions.length + ' of 18 regions have music');
  const okLic = /^(Public domain|CC0( 1\.0)?|CC BY \d\.\d|CC BY-SA \d\.\d)$/;
  for (const r of data.regions) {
    const t = r.track, f = __dirname + '/../sightings/music/' + t.file, size = fs.existsSync(f) ? fs.statSync(f).size : -1;
    ok(size > 100000 && size < 600000 && size === t.bytes, r.id + ': ' + t.file + ' is there, ' + size + ' bytes (< 600 KB)');
    ok(okLic.test(t.licence) && /^https:\/\/creativecommons\.org\//.test(t.licenceUrl), r.id + ': allowed licence ' + t.licence);
    if (t.original) ok(/^Original SnakeList music inspired by /.test(t.title) && /not a traditional recording/.test(t.about) && t.licence === 'CC0 1.0', r.id + ': original piece, labelled as one: "' + t.title + '"');
    else ok(/^https:\/\//.test(t.source) && t.performer && t.credit, r.id + ': recording with source, performer and credit (' + t.licence + ', ' + t.source.replace(/^https:\/\/([^/]+).*/, '$1') + ')');
  }
  const mc = (fs.readFileSync(__dirname + '/../sightings/sj.js', 'utf8').match(/MUS_C start \*\/ "([^"]*)"/) || [])[1] || '';
  ok(mc === [...new Set(data.regions.flatMap((r) => r.countries))].sort().join('|'), 'sj.js MUS_C matches music.json');

  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const SETS = (process.env.W || '1366,390').split(',').map(Number).flatMap((w) => (process.env.DARK || (w < 600 ? '1' : '0')).split(',').map((d) => [w, d === '1']));
  for (const [w, dark] of SETS) {
    const { ctx, p, phone } = await open(b, w, dark); const T = '@' + w + (dark ? ' dark' : ' light') + ': ';
    const tap = async (sel, n = 0) => { const l = p.locator(sel).nth(n); await l.scrollIntoViewIfNeeded(); if (phone) await l.tap(); else await l.click(); };
    await p.evaluate(() => { const t = document.getElementById('tab-sightings'); t.scrollIntoView({ block: 'center' }); t.click(); });
    await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
    // every country on the checklist cards (every species, not only the 60 shown) is in a music region
    const cov = await p.evaluate((all) => { const S = new Set(all), seen = new Set(), out = new Set();
      document.querySelectorAll('#grid .card[data-countries]').forEach((c) => c.getAttribute('data-countries').split('|').filter(Boolean).forEach((x) => { seen.add(x); if (!S.has(x)) out.add(x); }));
      return { n: seen.size, cards: document.querySelectorAll('#grid .card[data-countries]').length, missing: [...out] }; }, data.regions.flatMap((r) => r.countries));
    ok(cov.cards > 4000 && !cov.missing.length, T + 'all ' + cov.n + ' countries on ' + cov.cards + ' species cards are in a music region' + (cov.missing.length ? ' - MISSING ' + cov.missing.join(', ') : ''));
    const btn = '.sj-sheet-wrap .sj-mus [data-mus]';
    for (const [rid, , name] of SNAKES) {
      await p.evaluate((id) => window.SL_SJ.open(id), rid); await p.waitForTimeout(700);
      const has = await p.locator(btn).count();
      ok(has === 1, T + name + ': has the "Music from its home" button');
      if (!has) { await p.evaluate(() => { const c = document.querySelector('.sj-sheet-wrap [data-close]'); if (c) c.click(); }); continue; }
      await tap(btn);
      await p.waitForFunction(() => document.querySelector('.sj-sheet-wrap .sj-mus-reg') || (window.SL_SJ_MUSIC && window.SL_SJ_MUSIC.playing()), null, { timeout: 30000 }).catch(() => {});
      const regs = await p.evaluate(() => [...document.querySelectorAll('.sj-sheet-wrap .sj-mus-reg')].map((b) => b.getAttribute('data-mreg')));
      if (process.env.DEBUG) console.log(await p.evaluate(() => (document.querySelector('.sj-sheet-wrap .sj-mus') || {}).outerHTML));
      if (regs.length) {
        ok(regs.length >= 2, T + name + ': lives in ' + regs.length + ' music regions - chooser ' + JSON.stringify(regs));
        for (let i = 0; i < regs.length; i++) {
          await tap('.sj-sheet-wrap .sj-mus-reg', i); await p.waitForTimeout(1200);
          const st = await p.evaluate(() => ({ playing: window.SL_SJ_MUSIC.playing(), now: window.SL_SJ_MUSIC.now(), pressed: [...document.querySelectorAll('.sj-sheet-wrap .sj-mus-reg[aria-pressed="true"]')].map((b) => b.getAttribute('data-mreg')), h: (document.querySelector('.sj-sheet-wrap .sj-mus-h') || {}).textContent || '', t: (document.querySelector('.sj-sheet-wrap .sj-mus-t') || {}).textContent || '' }));
          const r = data.regions.find((x) => x.id === regs[i]);
          ok(st.playing && st.now === regs[i] && st.pressed.join() === regs[i], T + name + ': chooser "' + r.name + '" plays it and marks it (' + st.now + ')');
          ok(r.track.original ? /^Original music for .*Made by SnakeList/.test(st.h) && /^Original SnakeList music inspired by/.test(st.t) : /^Music from /.test(st.h), T + name + ': honest heading "' + st.h.trim() + '" / "' + st.t.trim().slice(0, 70) + '"');
        }
      } else {
        await p.waitForTimeout(1200);
        const st = await p.evaluate(() => ({ playing: window.SL_SJ_MUSIC.playing(), now: window.SL_SJ_MUSIC.now(), h: (document.querySelector('.sj-sheet-wrap .sj-mus-h') || {}).textContent || '' }));
        ok(st.playing && !!st.now, T + name + ': one region - it plays straight away (' + st.now + ', "' + st.h.trim() + '")');
      }
      if (process.env.SHOTS) await p.locator('.sj-sheet-wrap .sj-mus').screenshot({ path: process.env.SHOTS + '/music-' + rid.slice(9, 12).toLowerCase() + '-' + w + (dark ? '-dark' : '-light') + '.jpg', type: 'jpeg', quality: 80 }).catch(() => {});
      await tap('.sj-sheet-wrap [data-mctl="stop"]'); await p.waitForTimeout(300);
      ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()) && await p.locator('.sj-sheet-wrap [data-mctl="play"]').count() === 1, T + name + ': Stop stops it (Play offered again)');
      await p.evaluate(() => document.querySelector('.sj-sheet-wrap [data-close]').click()); await p.waitForTimeout(400);
    }
    // every region's file really decodes and plays (~60 s) in the browser
    if (w === 1366) {
      const res = await p.evaluate(async (files) => {
        const out = [];
        for (const f of files) out.push(await new Promise((res) => { const a = new Audio(); a.muted = true; a.preload = 'auto'; let done = false;
          const fin = (v) => { if (!done) { done = true; a.pause(); res(v); } };
          a.addEventListener('canplaythrough', () => { a.play().then(() => setTimeout(() => fin([f, a.duration, a.currentTime > 0]), 400), (e) => fin([f, a.duration, 'play: ' + e.name])); });
          a.addEventListener('error', () => fin([f, 0, 'error']));
          setTimeout(() => fin([f, a.duration, 'timeout']), 15000); a.src = 'sightings/music/' + f; }));
        return out; }, data.regions.map((r) => r.track.file));
      for (const [f, d, playing] of res) ok(d > 55 && d < 62 && playing === true, T + f + ' decodes and plays (' + (d || 0).toFixed(1) + ' s, ' + playing + ')');
    }
    ok(!p.errs.length, T + 'no page errors (' + p.errs.join(' | ').slice(0, 200) + ')');
    await ctx.close();
  }
  await b.close();
  console.log((fails ? 'FAILED ' : 'ALL PASSED ') + passes + ' passed, ' + fails + ' failed');
})();
