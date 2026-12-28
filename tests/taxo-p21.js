// taxo-p21 (21 Dec 2026): the 59 "unsure" countries of the p20 country audit and the questioned countries of the 17
// renamed cards are resolved in data/country-corrections.json (keep / remove / add / uncertain), and the decisions reach
// the cards (app + built index.html), the species pages (list, map, notes), the country pages, the Location filter, the
// quiz and search (old + accepted names); saved user data on the 17 renamed cards survives.
// Run: node tests/taxo-p21.js [port] [page]   (serves the worktree itself; page defaults to index.html)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..'), PORT = +(process.argv[2] || 9542), PAGE = process.argv[3] || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const list = (s) => (s || '').split('|').filter(Boolean);
function cards(html) {
  const out = {};
  for (const m of html.matchAll(/<div class="card" (data-id="[^"]*"[^>]*)>/g)) {
    const a = {}; for (const x of m[1].matchAll(/data-([a-z-]+)="([^"]*)"/g)) a[x[1]] = x[2];
    out[a.id] = a;
  }
  return out;
}
const RENAMED = ['antillotyphlops-richardi', 'lycodon-ruhstrati', 'lycodon-subcinctus', 'lycodon-tristrigatus', 'thamnodynastes-ramonriveroi', 'lycodonomorphus-inornatus',
  'euprepiophis-conspicillata', 'fowlea-flavipunctatus', 'hypsiscopus-plumbea', 'stegonotus-australis', 'thamnodynastes-strigatus', 'hydrophis-gracilis',
  'phrynonax-polylepis', 'philodryas-patagoniensis', 'lycodon-muelleri', 'toxicodryas-adamanteus', 'vipera-transcaucasiana'];
const JARGON = /\b(unsure|listed for review|D19|p20|p21|taxo-p21|helper|RDB)\b/;

(async () => {
  const C = JSON.parse(rd('data/country-corrections.json')).species;
  const NAMES = JSON.parse(rd('data/taxonomy/names.json')).species;
  const all = Object.entries(C).flatMap(([id, v]) => v.countries.map((e) => ({ id, ...e })));
  // ---- A. the decisions file
  ok(!all.some((e) => e.status === 'unsure'), 'no "unsure" status is left (' + all.length + ' decisions)');
  const was = all.filter((e) => e.previous_status === 'unsure' && !e.renamed_card);
  ok(was.length === 59, 'the 59 former "unsure" entries all have a new decision (' + was.length + ')');
  ok(was.every((e) => ['keep', 'remove', 'uncertain'].includes(e.status) && e.reason.length > 40 && e.sources.length && e.checked === '2026-12-21'), 'each of the 59 is keep / remove / uncertain with a written reason, sources and the check date');
  const ren = all.filter((e) => e.renamed_card);
  ok(RENAMED.every((id) => ren.some((e) => e.id === id)), 'each of the 17 renamed cards has its questioned countries decided (' + ren.length + ' decisions)');
  const unc = all.filter((e) => e.status === 'uncertain');
  ok(unc.every((e) => e.public && e.public.length > 30 && !JARGON.test(e.public)), 'every uncertain country has a plain-language public note without internal jargon (' + unc.length + ')');
  const cnt = (L, s) => L.filter((e) => e.status === s).length;
  console.log('   59: keep ' + cnt(was, 'keep') + ', remove ' + cnt(was, 'remove') + ', uncertain ' + cnt(was, 'uncertain') + ' | 17 renamed: keep ' + cnt(ren, 'keep') + ', remove ' + cnt(ren, 'remove') + ', add ' + cnt(ren, 'add') + ', uncertain ' + cnt(ren, 'uncertain'));
  // ---- B. cards (canonical app + built site)
  for (const f of ['snakelist-synced.html', 'index.html']) {
    const K = cards(rd(f));
    const bad = [];
    for (const e of all.filter((x) => x.checked === '2026-12-21')) {
      const k = K[e.id], cs = list(k && k.countries), cu = list(k && k.cunc), ca = list(k && k.cadd);
      if (e.status === 'remove' && cs.includes(e.country)) bad.push('removed still on ' + e.id + '/' + e.country);
      if (e.status === 'keep' && (!cs.includes(e.country) || cu.includes(e.country))) bad.push('kept not plain on ' + e.id + '/' + e.country);
      if (e.status === 'uncertain' && (!cs.includes(e.country) || !cu.includes(e.country))) bad.push('uncertain not on card or not marked ' + e.id + '/' + e.country);
      if (e.status === 'add' && (!cs.includes(e.country) || !ca.includes(e.country))) bad.push('addition missing ' + e.id + '/' + e.country);
    }
    ok(!bad.length, f + ': every decision is on the cards (removed off; kept on; uncertain on + data-cunc; added as published range)' + (bad.length ? ' - ' + bad.slice(0, 5).join('; ') : ''));
    ok(list(K['enhydris-jagorii'].countries).join() === 'Thailand', f + ': Enhydris jagorii = Thailand only');
    ok(!list(K['hydrophis-gracilis'].countries).includes('Australia') && list(K['hydrophis-gracilis'].countries).length === 14 && list(K['hydrophis-gracilis'].continents).includes('Asia'), f + ': Microcephalophis gracilis: Australia off, its 14 Asian-coast countries on, Asia added');
    ok(list(K['vipera-transcaucasiana'].countries).join('|') === 'Azerbaijan|Georgia|Turkey', f + ': Vipera meridionalis (transcaucasiana card) = Azerbaijan, Georgia, Turkey');
    ok(RENAMED.every((id) => K[id]), f + ': all 17 renamed cards still exist under their ids');
  }
  // ---- C. species pages (static)
  const page = (id) => { const f = fs.readdirSync(path.join(ROOT, 'species')).find((x) => x.endsWith('-' + id + '.html') && !/^(genus|family)/.test(x)) || id + '.html'; return rd('species/' + f); };
  const attr = (h, a) => ((h.match(new RegExp('class="sp-map" [^>]*data-' + a + '="([^"]*)"')) || [])[1] || '').split(' ').filter(Boolean);
  let h = page('philothamnus-irregularis');
  ok(['ke', 'tz', 'ug', 'mw', 'zm', 'zw'].every((c) => attr(h, 'unc').includes(c) && !attr(h, 'codes').includes(c)) && attr(h, 'codes').includes('gh'), 'Philothamnus irregularis page: the 6 uncertain countries are on the map in the paler "unc" layer, not as native');
  ok((h.match(/sp-unc">not confirmed</g) || []).length === 6 && /<i class="un"><\/i>Record not confirmed/.test(h), 'Philothamnus irregularis page: 6 list rows say "not confirmed"; the legend explains the paler shade');
  ok(/sp-uncnote[\s\S]{0,300}not confirmed by a published source[\s\S]{0,1200}Experts disagree/.test(h), 'Philothamnus irregularis page: the not-confirmed note gives the plain reason');
  h = page('enhydris-jagorii');
  ok(attr(h, 'codes').join() === 'th' && /sp-cnote[\s\S]{0,600}<b>Cambodia, Laos and Vietnam<\/b>|<b>Cambodia<\/b>/.test(h) && /subtaeniata/.test(h), 'Enhydris jagorii page: map = Thailand; Cambodia, Laos, Vietnam named as taken off, with the reason (E. subtaeniata)');
  h = page('hydrophis-gracilis');
  ok(!attr(h, 'codes').includes('au') && attr(h, 'codes').includes('in') && /<b>Australia<\/b> &ndash;/.test(h), 'Microcephalophis gracilis page: Australia off the map, explained; India on');
  h = page('psammophis-phillipsii');
  ok(['cm', 'ga', 'cd', 'ao'].every((c) => !attr(h, 'codes').includes(c) && !attr(h, 'unc').includes(c)) && ['ke', 'ug'].every((c) => attr(h, 'unc').includes(c)), 'Psammophis phillipsii page: Central African countries off; Kenya, Uganda shown as not confirmed');
  const affected = [...new Set(all.filter((e) => e.checked === '2026-12-21').map((e) => e.id))];
  const jbad = affected.filter((id) => { const t = page(id).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' '); return JARGON.test(t.replace(/RDB speciesID|NCBI/g, '')); });
  ok(!jbad.length, 'no internal maintenance words (unsure, listed for review, D19, p20, helper, RDB...) on the ' + affected.length + ' affected species pages' + (jbad.length ? ' - ' + jbad.slice(0, 5) : ''));
  // ---- D. country pages
  const cp = (n) => rd('species/country/' + n + '.html');
  ok(/boaedon-olivaceus[\s\S]{0,1500}?Not confirmed here/.test(cp('benin')) && !/lycophidion-meleagre/.test(cp('benin')), 'Benin page: Boaedon olivaceus listed but marked "Not confirmed here"; Lycophidion meleagre gone');
  ok(!/enhydris-jagorii/.test(cp('vietnam')) && !/vipera-transcaucasiana/.test(cp('china')) && /vipera-transcaucasiana/.test(cp('azerbaijan')), 'Vietnam page without E. jagorii; China page without the viper; Azerbaijan page with it');
  // ---- E. the app (built site): Location filter, search old + new names, quiz pool, saved data
  const srv = spawn('python3', ['/tmp/claude-0/s/567477170536/scratchpad/u8serve.py', String(PORT), ROOT], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); const errs = [];
  try {
    for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844, phone: true }]) {
      const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.phone, hasTouch: !!vp.phone });
      const seed = { done: RENAMED.slice(0, 9), wish: RENAMED.slice(9), follow: RENAMED.slice(0, 5), notes: { 'lycodon-muelleri': { iso: '2026-05-01', when: '1 May 2026', where: 'Test place' } } };
      await ctx.addInitScript((seed) => {
        if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1');
        ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
        localStorage.setItem('sl-web-state', JSON.stringify(seed));
        localStorage.setItem('sl-ach-seen', JSON.stringify(['t1'])); localStorage.setItem('sl-ach-dates', JSON.stringify({ t1: '2026-12-01' })); localStorage.setItem('sl-follow-meta', JSON.stringify({ 'lycodon-muelleri': { fav: 1 }, 'vipera-transcaucasiana': { fav: 1 } }));
      }, seed);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|firebase|google|CORS policy/i.test(m.text())) errs.push(m.text()); });
      await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
      await p.waitForTimeout(1500);
      const tag = vp.phone ? ' (390)' : ' (1366)';
      const S = await p.evaluate(() => { const g = (s) => [...document.querySelectorAll('#grid .card' + s)].map((c) => c.dataset.id); const n = document.querySelector('.card[data-id="lycodon-muelleri"] .note-btn'); return { done: g('.done'), wish: g('.wish'), follow: g('.follow'), saved: JSON.parse(localStorage.getItem('sl-web-state') || '{}'), note: n && n.dataset.where, ach: localStorage.getItem('sl-ach-dates'), fm: localStorage.getItem('sl-follow-meta') }; });
      ok(seed.done.every((x) => S.done.includes(x)) && seed.wish.every((x) => S.wish.includes(x)) && seed.follow.every((x) => S.follow.includes(x)), 'seeded Seen / Want to see / Following on the 17 renamed cards are all shown' + tag);
      ok(seed.done.every((x) => (S.saved.done || []).includes(x)) && seed.wish.every((x) => (S.saved.wish || []).includes(x)) && (S.saved.notes || {})['lycodon-muelleri'] && S.note === 'Test place', 'the saved profile still holds them, and the sighting note on Lycodon muelleri' + tag);
      const A = JSON.parse(S.ach || '{}'), FM = JSON.parse(S.fm || '{}');
      ok(A.t1 === '2026-12-01' && FM['lycodon-muelleri'] && FM['lycodon-muelleri'].fav && FM['vipera-transcaucasiana'] && FM['vipera-transcaucasiana'].fav, 'achievement dates kept; favourites (sl-follow-meta) on renamed cards kept' + tag);
      const search = async (q) => { await p.evaluate((s) => { const i = document.getElementById('search'); i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); }, q); await p.waitForTimeout(450); return p.evaluate(() => (window.SL_SHOWN_IDS || []).slice()); };
      const miss = [];
      for (const id of RENAMED) {
        const now = NAMES[id].accepted, old = (NAMES[id].formerly || [])[0];
        if (!(await search(now)).includes(id)) miss.push(id + ' by ' + now);
        if (!(await search(old)).includes(id)) miss.push(id + ' by ' + old);
      }
      ok(!miss.length, 'all 17 renamed species are found by both the accepted and the previous name' + tag + (miss.length ? ' - ' + miss.slice(0, 4).join('; ') : ''));
      for (const [cty, q, inc, exc] of [['Benin', 'olivaceus', ['boaedon-olivaceus'], []], ['Benin', 'meleagre', [], ['lycophidion-meleagre']], ['Vietnam', 'jagorii', [], ['enhydris-jagorii']],
        ['Kenya', 'irregularis', ['philothamnus-irregularis'], []], ['Australia', 'gracilis', [], ['hydrophis-gracilis']], ['India', 'gracilis', ['hydrophis-gracilis'], []], ['China', 'meridionalis', [], ['vipera-transcaucasiana']]]) {
        await p.evaluate((n) => window.SL_CK_COUNTRY.set([n]), cty); await p.waitForTimeout(450);
        const shown = await search(q);
        ok(inc.every((x) => shown.includes(x)) && exc.every((x) => !shown.includes(x)), 'Location ' + cty + ' + "' + q + '"' + tag + ': ' + (inc.length ? 'finds ' + inc + ' (not confirmed there, still findable)' : '') + (exc.length ? 'no ' + exc : ''));
      }
      await p.evaluate(() => window.SL_CK_COUNTRY.set([])); await search('');
      await ctx.close();
    }
    // species page in a browser: the paler layer is drawn
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(String(e)));
    const f = fs.readdirSync(path.join(ROOT, 'species')).find((x) => x.endsWith('-philothamnus-irregularis.html'));
    await p.goto(BASE + 'species/' + f, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('.sp-map').scrollIntoView()); await p.waitForTimeout(2500);
    const m = await p.evaluate(() => ({ un: document.querySelectorAll('.sp-map svg path.un').length, on: document.querySelectorAll('.sp-map svg path.on').length, op: (document.querySelector('.sp-map svg path.un') && getComputedStyle(document.querySelector('.sp-map svg path.un')).fillOpacity) }));
    ok(m.un === 6 && m.on > 10 && +m.op < 0.6, 'Philothamnus irregularis page in a browser: 6 countries drawn paler (fill-opacity ' + m.op + '), ' + m.on + ' native');
    await ctx.close();
  } finally { await b.close(); srv.kill(); }
  ok(!errs.length, 'no console / page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
