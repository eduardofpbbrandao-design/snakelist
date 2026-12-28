// p20 country audit: the sourced decisions in data/country-corrections.json reach the cards (app + built index.html),
// the species pages (country list, map, removal note), the country pages and the app's Location filter.
// Run: node tests/countries-p20.js [port]   (serves the worktree itself)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..'), PORT = +(process.argv[2] || 9532), BASE = 'http://127.0.0.1:' + PORT + '/';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function cards(html) {
  const out = {};
  for (const m of html.matchAll(/<div class="card" (data-id="[^"]*"[^>]*)>/g)) {
    const a = {}; for (const x of m[1].matchAll(/data-([a-z-]+)="([^"]*)"/g)) a[x[1]] = x[2];
    out[a.id] = a;
  }
  return out;
}
const list = (s) => (s || '').split('|').filter(Boolean);

(async () => {
  const C = JSON.parse(rd('data/country-corrections.json')).species;
  const MM = JSON.parse(rd('docs/quality/country-mismatch-p19.json'));
  // ---- A. the decisions file
  let missing = [];
  for (const [id, qs] of MM) for (const q of qs) if (!(C[id] && C[id].countries.some((e) => e.country === q))) missing.push(id + '/' + q);
  ok(MM.length === 148 && !missing.length, 'every one of the 148 flagged species and each questioned country has a decision' + (missing.length ? ' - missing ' + missing.slice(0, 5) : ''));
  const all = Object.entries(C).flatMap(([id, v]) => v.countries.map((e) => ({ id, ...e })));
  ok(all.every((e) => ['keep', 'unsure', 'uncertain', 'remove', 'add', 'introduced', 'historical'].includes(e.status) && e.reason && e.reason.length > 20 && e.sources && e.sources.length), 'every decision has a status, a written reason and at least one source (' + all.length + ')');
  const rem = all.filter((e) => e.status === 'remove'), add = all.filter((e) => e.status === 'add'), kept = all.filter((e) => e.status === 'keep' || e.status === 'unsure' || e.status === 'uncertain');  // taxo-p21: unsure -> uncertain
  // ---- B. cards in the canonical app and in the built site
  for (const f of ['snakelist-synced.html', 'index.html']) {
    const K = cards(rd(f));
    const iso = JSON.parse(rd(f).match(/var ISO = (\{.*?\});/)[1]);
    const badR = rem.filter((e) => list(K[e.id] && K[e.id].countries).includes(e.country));
    ok(!badR.length, f + ': no removed country is still on its card (' + rem.length + ' removals)' + (badR.length ? ' - ' + badR.slice(0, 4).map((e) => e.id + '/' + e.country) : ''));
    const badP = rem.filter((e) => iso[e.country] && list(K[e.id] && K[e.id].provinces).some((p) => p.split(':')[0] === iso[e.country].toUpperCase()));
    ok(!badP.length, f + ': no province of a removed country is left on its card' + (badP.length ? ' - ' + badP.slice(0, 4).map((e) => e.id + '/' + e.country) : ''));
    const badK = kept.filter((e) => !list(K[e.id] && K[e.id].countries).includes(e.country));
    ok(!badK.length, f + ': every kept / unsure country is still on its card (' + kept.length + ')' + (badK.length ? ' - ' + badK.slice(0, 4).map((e) => e.id + '/' + e.country) : ''));
    const badA = add.filter((e) => !list(K[e.id].countries).includes(e.country) || !list(K[e.id].cadd).includes(e.country));
    ok(!badA.length, f + ': verified additions are on the card as published range (' + add.map((e) => e.id + '/' + e.country).join(', ') + ')');
    ok(list(K['bothrops-sazimai'].countries).join() === 'Brazil' && list(K['bothrops-sazimai'].continents).join() === 'South America', f + ': Bothrops sazimai = Brazil, South America');
    ok(list(K['naja-philippinensis'].countries).join() === 'Philippines', f + ': Naja philippinensis = Philippines');
    ok(!['India', 'Pakistan', 'Sri Lanka'].some((n) => list(K['daboia-siamensis'].countries).includes(n)) && list(K['daboia-russelii'].countries).includes('India'), f + ': India/Pakistan/Sri Lanka off D. siamensis, still on D. russelii');
    ok(list(K['lycodon-rosozonatus'].countries).includes('Russia') && !list(K['lycodon-rosozonatus'].continents).includes('Europe'), f + ': Dinodon rosozonatus keeps Russia (named by The Reptile Database) but not "Europe"');
    ok(list(K['typhlops-lumbricalis'].countries).join() === 'Bahamas' && list(K['psammophis-sibilans'].countries).includes('Egypt') && !list(K['psammophis-sibilans'].countries).includes('South Africa'), f + ': split species keep only their current range (T. lumbricalis, P. sibilans)');
  }
  // ---- C. persistence: the generators read the file
  const ra = JSON.parse(rd('data/range-additions.json'));
  ok(!rem.some((e) => (ra.species[e.id] || []).some((x) => x.country === e.country)), 'range-additions.json adds none of the removed countries');
  ok((ra.excluded['dendrelaphis-terrificus'] || []).some((x) => x.country === 'Philippines' && /country-corrections/.test(x.why)), 'range_gaps.py excludes a removed country The Reptile Database still names in a subspecies line (D. terrificus / Philippines)');
  ok(/country_corrections/.test(rd('tools/apply_range_additions.py')) && /country_corrections/.test(rd('tools/range_gaps.py')) && /country_corrections/.test(rd('tools/taxonomy_sync.py')), 'apply_range_additions, range_gaps and taxonomy_sync read the corrections');
  // ---- D. species pages and country pages (static HTML)
  const page = (id) => { const f = fs.readdirSync(path.join(ROOT, 'species')).find((x) => x.endsWith('-' + id + '.html')) || id + '.html'; return rd('species/' + f); };
  const codes = (h) => ((h.match(/class="sp-map" data-codes="([^"]*)"/) || [])[1] || '').split(' ');
  const where = (h) => [...(h.split('sp-whereh')[1] || '').split('</ul>')[0].matchAll(/\?map=([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
  let h = page('bothrops-sazimai');
  ok(!codes(h).includes('fr') && codes(h).includes('br') && where(h).join() === 'Brazil', 'Bothrops sazimai page: map shades Brazil not France; country list = Brazil');
  ok(/sp-cnote[\s\S]{0,400}<b>France<\/b> &ndash; A data error/.test(h), 'Bothrops sazimai page: says France was taken off and why');
  h = page('naja-philippinensis');
  ok(!codes(h).includes('pk') && !codes(h).includes('th') && where(h).join() === 'Philippines' && /<b>Pakistan<\/b>/.test(h) && /<b>Thailand<\/b>/.test(h), 'Naja philippinensis page: map + list = Philippines; Pakistan and Thailand named as removed');
  h = page('daboia-siamensis');
  ok(!['in', 'pk', 'lk'].some((c) => codes(h).includes(c)) && codes(h).includes('th') && /<b>India, Pakistan and Sri Lanka<\/b>/.test(h) && /Daboia russelii/.test(h), 'Daboia siamensis page: India/Pakistan/Sri Lanka off the map and list, explained (D. russelii)');
  h = page('boaedon-mendesi');
  ok(codes(h).join() === 'st' && /published range/.test(h), 'Boaedon mendesi page: S\u00e3o Tom\u00e9 and Pr\u00edncipe only (published range)');
  h = page('pareas-komaii');
  ok(!/Its published distribution also names[^<]*China/.test(h), 'Pareas komaii page: does not call China part of its published range');
  h = page('bothrops-lanceolatus');
  ok(codes(h).includes('fr') && !/sp-cnote/.test(h), 'kept French overseas species (Bothrops lanceolatus, Martinique) unchanged, no removal note');
  const cp = (n) => rd('species/country/' + n + '.html');
  ok(!/bothrops-sazimai/.test(cp('france')) && /bothrops-lanceolatus/.test(cp('france')), 'France country page: no B. sazimai, still B. lanceolatus');
  ok(!/naja-philippinensis/.test(cp('pakistan')) && /naja-philippinensis/.test(cp('philippines')), 'Pakistan page no longer lists the Philippine Cobra; Philippines page does');
  ok(!/daboia-siamensis/.test(cp('sri-lanka')) && /daboia-russelii/.test(cp('sri-lanka')), 'Sri Lanka page: Russell\'s Viper, not the Eastern Russell\'s Viper');
  const PC = JSON.parse(rd('species/place-counts.js').replace(/^window\.SL_PLACE_COUNTS=/, '').replace(/;\s*$/, ''));
  ok(typeof PC === 'object', 'place-counts.js parses');
  // ---- E. the app's Location filter (built site, desktop + phone)
  const srv = spawn('python3', ['/tmp/claude-0/s/567477170536/scratchpad/u8serve.py', String(PORT), ROOT], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); const errs = [];
  try {
    for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844, phone: true }]) {
      const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.phone, hasTouch: !!vp.phone });
      await ctx.addInitScript(() => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
      await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
      await p.waitForTimeout(1200);
      const tag = vp.phone ? ' (390)' : ' (1366)';
      for (const [cty, q, inc, exc] of [['France', 'bothrops', ['bothrops-lanceolatus'], ['bothrops-sazimai']], ['Pakistan', 'naja', [], ['naja-philippinensis']],
        ['Philippines', 'naja', ['naja-philippinensis'], []], ['Sri Lanka', 'daboia', ['daboia-russelii'], ['daboia-siamensis']], ['Cuba', 'typhlops', [], ['typhlops-lumbricalis']],
        ['Bahamas', 'typhlops', ['typhlops-lumbricalis'], []], ['Russia', 'rosozonat', ['lycodon-rosozonatus'], []], ['Sao Tome and Principe', 'mendesi', ['boaedon-mendesi'], []]]) {
        await p.evaluate((n) => window.SL_CK_COUNTRY.set([n]), cty); await p.waitForTimeout(500);
        await p.evaluate((s) => { const i = document.getElementById('search'); i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); }, q); await p.waitForTimeout(700);
        const shown = await p.evaluate(() => (window.SL_SHOWN_IDS || []).slice());
        ok(inc.every((x) => shown.includes(x)) && exc.every((x) => !shown.includes(x)), 'Location ' + cty + ' + "' + q + '"' + tag + ': ' + (inc.length ? 'shows ' + inc : '') + (exc.length ? ' hides ' + exc : ''));
      }
      // Location filter count = cards carrying the country
      await p.evaluate(() => { const i = document.getElementById('search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.evaluate(() => window.SL_CK_COUNTRY.set(['Israel'])); await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({ n: +((document.getElementById('result-count').textContent || '').match(/^([\d,]+)/) || [0, '-1'])[1].replace(/,/g, ''),
        c: [...document.querySelectorAll('#grid .card')].filter((c) => (c.dataset.countries || '').split('|').includes('Israel')).length }));
      ok(r.n === r.c && r.n > 0, 'Israel filter' + tag + ': ' + r.n + ' species = cards listing Israel (' + r.c + ')');
      await p.evaluate(() => window.SL_CK_COUNTRY.set([])); await p.waitForTimeout(300);
      await ctx.close();
    }
    // species page in a browser: map shading
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(String(e)));
    const f = fs.readdirSync(path.join(ROOT, 'species')).find((x) => x.endsWith('-bothrops-sazimai.html'));
    await p.goto(BASE + 'species/' + f, { waitUntil: 'load' }); await p.waitForTimeout(1500);
    const sh = await p.evaluate(() => [...document.querySelectorAll('.sp-map svg .on, .sp-map svg [class~="on"]')].map((e) => e.id || e.getAttribute('data-c') || e.getAttribute('class')).slice(0, 20));
    const vis = await p.evaluate(() => { const n = document.querySelector('.sp-cnote'); if (!n) return false; const r = n.getBoundingClientRect(); return r.height > 10; });
    ok(vis, 'Bothrops sazimai page in a browser: the removal note is rendered (' + sh.length + ' shaded map shapes)');
    await ctx.close();
  } finally { await b.close(); srv.kill(); }
  ok(!errs.length, 'no console / page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
