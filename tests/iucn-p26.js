// Run: python3 build-site.py, serve the repo (node tools/perf/ghserve.js 9844 .), then
//   PORT=9844 node tests/iucn-p26.js
// iucn-p26 (docs/quality/iucn-p26.md): species pages show the IUCN Red List category from the hand-checked species-info
// facts.iucn first, else from data/iucn-status.json (IUCN Red List as recorded on iNaturalist, with that source cited);
// only species with neither still say "Not evaluated in our data".
const fs = require('fs'), path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 9844, BASE = 'http://127.0.0.1:' + PORT + '/species/';
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/iucn-status.json'), 'utf8'));
const NAME = { LC: 'Least Concern', NT: 'Near Threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically Endangered', EW: 'Extinct in the Wild', EX: 'Extinct', DD: 'Data Deficient' };
const handChecked = id => { try { const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/species-info', id + '.json'), 'utf8')); return ((f.facts || {}).iucn || {}).code || null; } catch (e) { return null; } };
const FILES = fs.readdirSync(path.join(ROOT, 'species')).filter(f => f.endsWith('.html'));
const pageOf = id => FILES.filter(f => f === id + '.html' || f.endsWith('-' + id + '.html'))
  .find(f => !/http-equiv="refresh"/.test(fs.readFileSync(path.join(ROOT, 'species', f), 'utf8').slice(0, 600)));
// [species id, expected code or null (= no status in either source)]
const IDS = ['notechis-scutatus', 'bothrops-insularis', 'crotalus-catalinensis', 'vipera-kaznakovi', 'naja-naja', 'eunectes-murinus',
  'bolyeria-multocarinata', 'erythrolamprus-cursor', 'ophiophagus-hannah', 'python-regius', 'achalinus-fani'];
const DD = Object.keys(T).find(k => k !== '_about' && T[k].code === 'DD' && !handChecked(k) && pageOf(k)); if (DD) IDS.push(DD);
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL', m); } }
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {} });
  ok(T.notechis_scutatus === undefined && T['notechis-scutatus'] && T['notechis-scutatus'].code === 'LC', 'table: Mainland Tiger Snake is LC');
  ok(!T['achalinus-fani'], 'table: Achalinus fani has no entry');
  for (const id of IDS) {
    const hc = handChecked(id), tb = T[id] ? T[id].code : null, want = hc || tb;
    const f = pageOf(id); ok(!!f, id + ': page file found'); if (!f) continue;
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const r = await p.goto(BASE + f, { waitUntil: 'load' });
    ok(r.status() === 200, id + ': loads');
    const d = await p.evaluate(() => {
      const s = document.querySelector('#conservation'); if (!s) return null;
      const cat = s.querySelector('.sp-iucn .sp-cat');
      const st = [...document.querySelectorAll('.sx-meta div')].find(x => /Status/.test((x.querySelector('dt') || {}).textContent || ''));
      const srcs = [...document.querySelectorAll('a[href*="inaturalist.org/taxa/"]')].map(a => a.getAttribute('href'));
      return { text: s.innerText, cls: cat ? cat.className : '', status: st ? st.innerText : '', srcs };
    });
    ok(!!d, id + ': has a Conservation section'); if (!d) { await p.close(); continue; }
    if (want) {
      ok(d.cls.split(' ').includes('cat-' + want), id + ': badge cat-' + want + ' (got ' + d.cls + ')');
      ok(d.text.includes('IUCN Red List: ' + NAME[want]), id + ': says "IUCN Red List: ' + NAME[want] + '"');
      ok(!/Not evaluated in our data/.test(d.text), id + ': no "Not evaluated in our data"');
      ok(d.status.includes(NAME[want]), id + ': hero Status shows ' + NAME[want] + ' (got "' + d.status.replace(/\s+/g, ' ') + '")');
      if (!hc) {
        ok(/Status as recorded on iNaturalist from the IUCN Red List \(checked 26 Dec 2026\)/.test(d.text), id + ': iNaturalist source note');
        ok(/Search the IUCN Red List/.test(d.text), id + ': link to search the IUCN Red List');
        ok(d.srcs.includes('https://www.inaturalist.org/taxa/' + T[id].inat_taxon), id + ': iNaturalist record in the sources');
      } else {
        ok(!/recorded on iNaturalist/.test(d.text), id + ': hand-checked status keeps its own sources');
      }
    } else {
      ok(/Not evaluated in our data/.test(d.text) && d.cls.includes('cat-NE'), id + ': still "Not evaluated in our data"');
    }
    ok(errs.length === 0, id + ': no page errors ' + errs.join(' | '));
    await p.close();
  }
  await b.close();
  console.log('iucn-p26: ' + pass + ' passed, ' + fail + ' failed (' + IDS.length + ' pages)');
  process.exit(fail ? 1 : 0);
})();
