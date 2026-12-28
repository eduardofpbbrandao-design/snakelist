// v7.07 ranges: species countries = records + sourced native countries (data/range-additions.json).
//   node tests/ranges-v707.js            (serves the repo on PORT, default 9281; PAGE=index.html by default)
// Checks: the additions file and its sources; the cards (snakelist-synced.html and the built index.html) carry them
// (data-countries + data-cadd); no fossil or extinct species changed; the Eyelash Viper keeps Colombia/Ecuador and its
// Danger section explains WHO 2017's wider list; the Copperhead and others list their added countries with sources;
// the app's Location filter (Mexico, Japan) and the country pages include the added species.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const PORT = +(process.env.PORT || 9281), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function cardsOf(html) {
  const out = {};
  for (const m of html.matchAll(/<div class="card" (data-id="[^"]*"[^>]*)>/g)) {
    const a = {}; for (const x of m[1].matchAll(/data-([a-z-]+)="([^"]*)"/g)) a[x[1]] = x[2];
    out[a.id] = { countries: (a.countries || '').split('|').filter(Boolean), cadd: (a.cadd || '').split('|').filter(Boolean),
      continents: (a.continents || '').split('|').filter(Boolean) };
  }
  return out;
}
function speciesPage(id) {
  const f = fs.readdirSync(path.join(ROOT, 'species')).filter((n) => n === id + '.html' || n.endsWith('-' + id + '.html')).sort((a, b) => b.length - a.length)[0];
  return f;
}

(async () => {
  // ---------- data ----------
  const D = JSON.parse(rd('data/range-additions.json'));
  const S = D._sources || {};
  ok(S.rdb && /reptile-database/.test(S.rdb.url) && S.gard && /zenodo/.test(S.gard.url) && S.who2017 && /who\.int/.test(S.who2017.url), 'additions file names its three sources with links');
  const all = Object.entries(D.species);
  ok(all.length > 50 && all.every(([, L]) => L.every((e) => e.source === 'rdb' && e.rdb && Array.isArray(e.also) && e.also.length >= 1 && e.also.every((k) => k === 'gard' || k === 'who2017'))),
    'every added country: named by The Reptile Database AND confirmed by GARD or WHO 2017 (' + all.length + ' species, ' + all.reduce((s, [, L]) => s + L.length, 0) + ' countries)');
  ok(all.every(([, L]) => L.every((e) => !/introduc|\?|doubt|possibl|probabl/i.test(e.rdb.split('(')[0]))), 'no added country comes from an "introduced" or doubtful clause');
  const app = rd('snakelist-synced.html'), built = rd('index.html');
  const C = cardsOf(app), B = cardsOf(built);
  const fossils = new Set([...app.split('// prehistoric snakes known only from fossil bones')[1].split(']')[0].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]));
  const extinct = new Set([...app.split('const EXTINCT = ')[1].split('};')[0].matchAll(/"([a-z0-9-]+)": "(?:Extinct|Possibly extinct)/g)].map((m) => m[1]));
  ok(all.every(([id, L]) => C[id] && L.every((e) => C[id].countries.includes(e.country) && C[id].cadd.includes(e.country))), 'every addition is on its card (data-countries and data-cadd) in snakelist-synced.html');
  // p20: a verified addition from data/country-corrections.json ("add") is also published range
  const CC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/country-corrections.json'), 'utf8')).species;
  ok(Object.entries(C).every(([id, c]) => c.cadd.every((n) => (D.species[id] || []).some((e) => e.country === n) || ((CC[id] || {}).countries || []).some((e) => e.status === 'add' && e.country === n))), 'no card has a data-cadd country the additions file (or the p20 country corrections) does not list');
  ok(JSON.stringify(C) === JSON.stringify(B), 'the built index.html has the same species countries as snakelist-synced.html');
  ok([...fossils, ...extinct].every((id) => !C[id] || !C[id].cadd.length) && all.every(([id]) => !fossils.has(id) && !extinct.has(id)), 'no fossil or extinct species affected (' + fossils.size + ' fossils, ' + extinct.size + ' extinct)');
  const st = D._stats || {};
  ok(st.species_added === all.length && st.countries_added === all.reduce((s, [, L]) => s + L.length, 0), 'stats match the additions (' + st.species_added + ' species / ' + st.countries_added + ' countries)');

  // ---------- Eyelash Viper: current taxonomy keeps it in Colombia/Ecuador; WHO 2017's wider list explained ----------
  const ev = C['bothriechis-schlegelii'];
  ok(ev && ev.countries.join('|') === 'Colombia|Ecuador' && !ev.cadd.length, 'Eyelash Viper: still Colombia and Ecuador, nothing added (The Reptile Database: Colombia; split by Arteaga et al. 2024)');
  const wo = (D.who_outside || {})['bothriechis-schlegelii'];
  ok(wo && ['Mexico', 'Belize', 'Costa Rica', 'Guatemala', 'Honduras', 'Nicaragua', 'Panama'].every((n) => wo.areas.includes(n)) && /Arteaga et al\. 2024/.test(wo.why || ''), 'Eyelash Viper: WHO 2017 places outside the current range recorded, with the Reptile Database note (' + (wo ? wo.areas.join(', ') : '-') + ')');
  const evp = rd('species/' + speciesPage('bothriechis-schlegelii'));
  const dg = (evp.split('id="danger"')[1] || '').slice(0, 9000);
  ok(/dg-whonote/.test(dg) && /dates from 2017/.test(dg) && /reptile-database\.reptarium\.cz\/Bothriechis\/schlegelii/.test(dg) && /Mexico/.test(dg) && /Arteaga et al\. 2024/.test(dg), 'Eyelash Viper page: Danger section explains WHO 2017 used older names, links its Reptile Database account');
  ok(!/sp-pubr/.test(evp) && /Countries with records of it in SnakeList/.test(evp), 'Eyelash Viper page: no "published range" countries, heading unchanged');

  // ---------- fixed species: pages list the added countries with their sources ----------
  for (const [id, want] of [['agkistrodon-contortrix', ['Mexico']], ['agkistrodon-laticinctus', ['Mexico']], ['achalinus-spinalis', ['China', 'Japan']], ['ahaetulla-prasina', ['Indonesia', 'Philippines']]]) {
    const c = C[id];
    ok(c && want.every((n) => c.cadd.includes(n) && c.countries.includes(n)), id + ': card adds ' + want.join(', ') + ' (cadd: ' + (c ? c.cadd.join(', ') : '-') + ')');
    const f = speciesPage(id), h = rd('species/' + f);
    const rg = (h.split('id="range"')[1] || '').split('id="habitat"')[0] || '';
    ok(want.every((n) => new RegExp('>' + n + '</a></b> <small class="sp-terr sp-pubr">published range</small>').test(h)), id + ' page: ' + want.join(', ') + ' marked "published range" in the country list');
    ok(/Countries where it lives/.test(h) && /more from its published range/.test(h), id + ' page: heading says where it lives (records + published range)');
    // p18 species: a reference may start with its publisher label (<span class="p18-rl">)
    ok(/according to The Reptile Database/.test(h) && /<li id="src-\d+">(?:<span class="p18-rl">[^<]*<\/span><span class="p18-rx">)?<a href="https:\/\/reptile-database\.reptarium\.cz\/[A-Z][a-z]+\/[a-z-]+"/.test(h), id + ' page: map note credits The Reptile Database, reference links the species account');
    const L = D.species[id];
    if (L.some((e) => e.also.includes('gard'))) ok(/zenodo\.org\/records\/6499637/.test(h), id + ' page: GARD range maps listed as a source');
  }

  // ---------- country pages ----------
  const mx = rd('species/country/mexico.html');
  ok(/agkistrodon-contortrix/.test(mx) && /agkistrodon-laticinctus/.test(mx), 'Mexico country page lists the Copperhead and the Broad-banded Copperhead');
  ok(!/bothriechis-schlegelii/.test(mx), 'Mexico country page does not list Bothriechis schlegelii');

  // ---------- the app: Location filter ----------
  const srv = spawn('python3', ['/tmp/claude-0/s/567477170536/scratchpad/u8serve.py', String(PORT), ROOT], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch();
  const errs = [];
  try {
    for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844, phone: true }]) {
      const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.phone, hasTouch: !!vp.phone });
      await ctx.addInitScript(() => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
      await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
      await p.waitForTimeout(1200);
      const tag = vp.phone ? ' (phone)' : '';
      for (const [cty, inc, exc] of [['Mexico', ['agkistrodon-contortrix', 'agkistrodon-laticinctus'], ['bothriechis-schlegelii']], ['Japan', ['achalinus-spinalis'], []]]) {
        await p.evaluate((n) => window.SL_CK_COUNTRY.set([n]), cty); await p.waitForTimeout(700);
        const r = await p.evaluate((n) => {
          const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/);
          const cards = [...document.querySelectorAll('#grid .card')].filter((c) => (c.dataset.countries || '').split('|').includes(n));
          const added = cards.filter((c) => (c.dataset.cadd || '').split('|').includes(n)).length;
          return { n: m ? +m[1].replace(/,/g, '') : -1, ids: (window.SL_SHOWN_IDS || []).slice(), withC: cards.length, added };
        }, cty);
        ok(r.added > 0 && r.n === r.withC, cty + ' filter' + tag + ': ' + r.n + ' species = cards with ' + cty + ' (' + r.withC + '), ' + r.added + ' of them from the published range (records alone: ' + (r.n - r.added) + ')');
        // each expected species: search its name with the country picked (only the first 60 cards are drawn)
        for (const id of inc.concat(exc)) {
          const sci = id.replace(/-/g, ' ');
          await p.evaluate((q) => { const i = document.getElementById('search'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }, sci); await p.waitForTimeout(700);
          const got = await p.evaluate((id) => (window.SL_SHOWN_IDS || []).includes(id), id);
          ok(got === inc.includes(id), cty + ' filter' + tag + ' + search "' + sci + '": ' + (inc.includes(id) ? 'shown' : 'not shown'));
        }
        await p.evaluate(() => { const i = document.getElementById('search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(500);
      }
      await p.evaluate(() => window.SL_CK_COUNTRY.set([])); await p.waitForTimeout(500);
      await ctx.close();
    }
  } finally { await b.close(); srv.kill(); }
  ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
