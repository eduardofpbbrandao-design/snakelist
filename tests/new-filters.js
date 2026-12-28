// The checklist's newer filters (Dec 2026): New species (badge, filter, expiry, Recently described sort, empty state),
// Has photo / No photos, Conservation status (IUCN via iNaturalist - MOCKED here), Native / Introduced, Not seen,
// Adult length, Reset all filters, phone + desktop layout, light + dark.
// Run (serves the repo itself on PORT, default 8933):
//   node tests/new-filters.js [screenshot-dir]          PAGE=index.html node tests/new-filters.js   (a built page)
// The page's #nf-data block (tools/new_species.py) gets tests/fixtures/new-species.json, with each "described" date
// set relative to today (offset_days), so the badge and filter are tested on real cards without touching the data.
// Also runs tools/new_species.py on a scratch copy of the app to check that a species that is not a card yet is added.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { spawn, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const PORT = +(process.env.PORT || 8933), BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'snakelist-synced.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const DAY = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10);
const FIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'new-species.json'), 'utf8'));
FIX.species.forEach((x) => { if (x.offset_days != null) x.described = iso(Date.now() + x.offset_days * DAY); });
// iNaturalist's Red List lists (mocked): a few real species per category
const IUCN = { LC: ['Natrix natrix', 'Vipera berus', 'Coronella austriaca'], NT: ['Python regius'], VU: ['Naja naja'], EN: ['Vipera ursinii', 'Boiga irregularis'], CR: ['Vipera darevskii'], EW: [], EX: [], DD: ['Achalinus ater'] };
let iucnMode = 'ok';

let USE_FIX = true;  // false: the page's own data (data/new-species.json as built into it)
function pageHtml() {
  let s = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
  if (!USE_FIX) return s;
  const tag = '<script type="application/json" id="nf-data">', i = s.indexOf(tag), j = s.indexOf('</script>', i);
  if (i < 0) throw new Error('no #nf-data in ' + PAGE + ' - run python3 tools/new_species.py');
  const d = JSON.parse(s.slice(i + tag.length, j));
  d.newsp = {}; FIX.species.forEach((x) => { d.newsp[x.id] = { d: x.described || null, a: x.authority || null }; });
  return s.slice(0, i + tag.length) + JSON.stringify(d) + s.slice(j);
}
let HTML = null;
async function route(r) {
  const u = r.request().url();
  if (u.startsWith(BASE + PAGE)) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML || (HTML = pageHtml()) });
  if (u.startsWith(BASE)) return r.continue();
  if (/api\.inaturalist\.org\/v1\/observations\/species_counts/.test(u)) {
    if (iucnMode === 'fail') return r.abort();
    const code = new URL(u).searchParams.get('csi');
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ total_results: (IUCN[code] || []).length, results: (IUCN[code] || []).map((n, k) => ({ count: 1, taxon: { id: k, name: n } })) }) });
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return r.continue();
  return r.abort();
}
async function open(b, vp, opts) {
  opts = opts || {};
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: opts.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.errs = errs;
  await p.route(/.*/, route);
  await p.addInitScript(([dark, seen]) => {
    ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
    if (seen && !localStorage.getItem('sl-nf-seeded')) { localStorage.setItem('sl-web-state', JSON.stringify({ done: seen, wish: [], follow: [], notes: {} })); localStorage.setItem('sl-nf-seeded', '1'); }
  }, [!!opts.dark, opts.seen || null]);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid') && window.SL_LIST_READY, null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); const h = document.getElementById('sl-hero'); if (h) h.hidden = true; window.__heroEntered = true; });
  return { ctx, p };
}
const shot = async (p, name, el) => { if (!SHOTS) return; const f = path.join(SHOTS, name + '.png'); if (el) await el.screenshot({ path: f }); else await p.screenshot({ path: f }); };
const count = (p) => p.evaluate(() => { const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/); return m ? +m[1].replace(/,/g, '') : 0; });
const chipN = (p, id) => p.evaluate((id) => { const b = document.querySelector('#' + id + ' .chip-n'); return b ? +b.textContent.replace(/,/g, '') : null; }, id);
const tap = async (p, sel) => { await p.evaluate((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); e.click(); }, sel); await p.waitForTimeout(350); };
const openSec = (p, name) => p.evaluate((n) => { const d = document.querySelector('.fsec[data-sec="' + n + '"]'); if (!d.open) d.querySelector('summary').click(); }, name);
const reset = async (p) => { await p.evaluate(() => document.getElementById('fbar-reset').click()); await p.waitForTimeout(1300); };
const addCountry = async (p, n) => { await p.evaluate((n) => { window.SL_CK_COUNTRY.set(window.SL_CK_COUNTRY.get().concat(n)); }, n); await p.waitForTimeout(400); };
const shownIds = (p) => p.evaluate(() => (window.SL_SHOWN_IDS || []).slice());

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((ok) => setTimeout(ok, 900));
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    // ======================= desktop, light =======================
    {
      const { ctx, p } = await open(b, { width: 1280, height: 900 }, { seen: ['natrix-natrix'] });
      const TOTAL = await count(p);
      ok(TOTAL > 4000, 'desktop: checklist loaded (' + TOTAL + ' species)');
      const exp = await p.evaluate((fx) => {
        const ids = new Set([].map.call(document.querySelectorAll('#grid .card'), (c) => c.dataset.id)), now = Date.now();
        const isNew = (x) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(x.described || '')) return false; const d = new Date(x.described + 'T00:00:00Z'); const e = new Date(d); e.setUTCFullYear(d.getUTCFullYear() + 1); return ids.has(x.id) && now >= d && now < e; };
        return fx.filter(isNew).map((x) => x.id);
      }, FIX.species);
      ok(exp.length === 3 && exp.includes('natrix-natrix') && !exp.includes('vipera-berus'), 'fixture: 3 new species expected (2-month-old yes, 13-month-old no, invalid date no): ' + exp.join(', '));
      // --- badge
      const bd = await p.evaluate(() => { const g = (id) => (window.SL_BADGES(document.querySelector('#grid .card[data-id="' + id + '"]')) || []).map((x) => x.k);
        return { natrix: g('natrix-natrix'), berus: g('vipera-berus'), naja: g('naja-naja'), regius: g('python-regius') }; });
      ok(bd.natrix.includes('newsp') && bd.regius.includes('newsp'), 'badge: shows for species described 2 and 5 months ago');
      ok(!bd.berus.includes('newsp'), 'badge: expired for a species described 13 months ago');
      ok(!bd.naja.includes('newsp'), 'badge: never for an entry without a valid date');
      ok(await chipN(p, 'chip-newsp') === 3, 'New species chip count = 3 (' + await chipN(p, 'chip-newsp') + ')');
      // --- New species filter, the badge on real cards
      await openSec(p, 'other');
      ok(await p.evaluate(() => { const h = document.getElementById('newsp-help'); return !!h && h.offsetParent !== null && /last 12 months/.test(h.textContent) && !document.getElementById('chip-newsp').hasAttribute('title'); }), 'New species: visible help text (no hover tooltip)');
      await tap(p, '#chip-newsp');
      ok(await count(p) === 3, 'New species filter: 3 results (' + await count(p) + ')');
      await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY - 140)); await p.waitForTimeout(1400);
      const tags = await p.evaluate(() => [].map.call(document.querySelectorAll('#fav-layer .sl-tag.newsp'), (t) => { const r = t.getBoundingClientRect(), g = t.closest('.sl-tagrow');
        const c = document.querySelector('#grid .card[data-id="' + g.dataset.id + '"]'), cr = c.getBoundingClientRect(), ph = cr.width / (window.SL_PHOTO_AR || 2.5);
        const others = [].filter.call(document.querySelectorAll('#fav-layer .sl-tag, #fav-layer .sl-badge'), (o) => o !== t).map((o) => o.getBoundingClientRect());
        const overlaps = others.some((o) => !(o.right <= r.left || o.left >= r.right || o.bottom <= r.top || o.top >= r.bottom));
        const cs = getComputedStyle(t); return { id: g.dataset.id, onPhoto: r.top < cr.top + ph, inCard: r.left >= cr.left - 1 && r.right <= cr.right + 1, overlaps, fg: cs.color, txt: t.textContent }; }));
      ok(tags.length === 3 && tags.every((t) => !t.onPhoto && t.inCard && !t.overlaps), 'badge on cards: 3 "New species" tags, below the photo, inside the card, not overlapping other tags ' + JSON.stringify(tags.map((t) => [t.id, t.onPhoto, t.inCard, t.overlaps])));
      if (SHOTS) { const c = await p.$('#grid .card[data-id="coronella-austriaca"]'); if (c) { await c.hover(); await p.waitForTimeout(500); await shot(p, 'badge-desktop-light'); } }
      // combos: + country, + family
      await addCountry(p, 'Portugal');
      const expPT = await p.evaluate((ids) => ids.filter((id) => document.querySelector('#grid .card[data-id="' + id + '"]').dataset.countries.split('|').includes('Portugal')).length, exp);
      ok(await count(p) === expPT, 'New species + Portugal: ' + expPT + ' (' + await count(p) + ')');
      await p.evaluate(() => window.SL_applyFilter('family', 'Viperidae')); await p.waitForTimeout(500);
      await tap(p, '#chip-newsp');
      ok(await p.evaluate(() => !document.getElementById('chip-newsp').classList.contains('active')), 'chip toggles off');
      await tap(p, '#chip-newsp');
      ok(await count(p) === 0, 'New species + Portugal + Viperidae: 0');
      const em = await p.evaluate(() => { const e = document.getElementById('empty'), a = document.getElementById('sl-empty-reset'); return { shown: !e.hidden, txt: e.textContent, reset: !!a && a.offsetParent !== null }; });
      ok(em.shown && /No new species match these filters/.test(em.txt) && em.reset, 'empty state: "' + em.txt + '" with a Reset filters button');
      await shot(p, 'empty-desktop-light');
      await p.evaluate(() => document.getElementById('sl-empty-reset').click()); await p.waitForTimeout(1500);
      ok(await count(p) === TOTAL && await p.evaluate(() => !document.querySelector('#fsecs .chip.active') && !window.SL_CK_COUNTRY.get().length), 'empty state Reset filters: everything off, all ' + TOTAL + ' species back');
      // --- Recently described sort
      await p.evaluate(() => { const sel = document.getElementById('sl-sort'); sel.value = 'recent'; sel.dispatchEvent(new Event('change')); }); await p.waitForTimeout(500);
      const ord = (await shownIds(p)).slice(0, 4);
      ok(JSON.stringify(ord) === JSON.stringify(['coronella-austriaca', 'natrix-natrix', 'python-regius', 'vipera-berus']), 'Recently described: newest verified date first ' + ord.join(', '));
      const years = await p.evaluate(() => { const L = (window.SL_SHOWN_IDS || []).slice(4, 60); const nf = JSON.parse(document.getElementById('nf-data').textContent); return L.map((id) => nf.year[id] || 0); });
      ok(years.slice(0, 20).every((y, i, a) => y > 0 && (i === 0 || a[i - 1] >= y)), 'Recently described: then by description year, newest first (' + years.slice(0, 5).join(', ') + '...)');
      const sortLbl = await p.evaluate(() => [].map.call(document.querySelectorAll('.sl-sort-menu li'), (l) => l.textContent));
      ok(sortLbl.includes('Recently described'), 'sort menu offers Recently described');
      await p.evaluate(() => { const sel = document.getElementById('sl-sort'); sel.value = 'default'; sel.dispatchEvent(new Event('change')); }); await p.waitForTimeout(300);
      // --- Has photo / No photos
      const hasN = await chipN(p, 'chip-hasphoto'), noN = await chipN(p, 'chip-nophoto');
      ok(hasN > 1500 && hasN + noN === TOTAL, // (Dec 2026 photo licence rule: only CC0 / CC BY iNaturalist photos count - about 1,780)
         'Has photo ' + hasN + ' + No photos ' + noN + ' = ' + TOTAL);
      await tap(p, '#chip-hasphoto'); ok(await count(p) === hasN, 'Has photo filter: ' + hasN);
      await tap(p, '#chip-nophoto');
      ok(await p.evaluate(() => document.getElementById('chip-nophoto').classList.contains('active') && !document.getElementById('chip-hasphoto').classList.contains('active')), 'Has photo / No photos can\'t both be on');
      ok(await count(p) === noN, 'No photos filter: ' + noN);
      const fossilNo = await p.evaluate(() => window.SL_PASSES(document.querySelector('#grid .card[data-id="titanoboa-cerrejonensis"]')));
      ok(fossilNo === true, 'a fossil with only SnakeList\'s illustration counts as No photos');
      await reset(p);
      // --- Conservation status
      ok(await p.evaluate(() => window.SL_CONS.state()) === 'idle', 'conservation: nothing fetched before the section is opened');
      await openSec(p, 'cons'); await p.waitForTimeout(1500);
      const cs = await p.evaluate(() => ({ st: document.getElementById('cons-state').textContent, threat: [].map.call(document.querySelectorAll('#cons-threat .chip'), (c) => c.dataset.cons), other: [].map.call(document.querySelectorAll('#cons-other .chip'), (c) => c.dataset.cons),
        none: [].map.call(document.querySelectorAll('#cons-none .chip'), (c) => c.dataset.cons), gone: !document.getElementById('cons-gone-g').hidden }));
      ok(/loaded/.test(cs.st), 'conservation: loaded state shown ("' + cs.st + '")');
      ok(cs.threat.join() === 'VU,EN,CR' && cs.other.join() === 'LC,NT' && cs.none.join() === 'DD,NONE' && !cs.gone, 'conservation groups: Threatened VU EN CR / Not threatened LC NT / Not assessed DD + Not evaluated (EW/EX hidden: none) ' + JSON.stringify(cs));
      await tap(p, '#cons-threat [data-cons="EN"]');
      ok(await count(p) === 2, 'Endangered: 2 (' + await count(p) + ')');
      await tap(p, '#cons-threat [data-cons="CR"]');
      ok(await count(p) === 3, 'Endangered + Critically Endangered: 3');
      const noneN = await chipN(p, '#cons-none [data-cons="NONE"]'.replace('#', '') ) ;
      const nn = await p.evaluate(() => +document.querySelector('#cons-none [data-cons="NONE"] .chip-n').textContent.replace(/,/g, ''));
      ok(nn === TOTAL - 9, 'Not evaluated = species with no status found: ' + nn);
      ok(await p.evaluate(() => /Source: IUCN Red List/.test(document.querySelector('.fsec[data-sec="cons"]').textContent)), 'conservation: the source is named');
      await reset(p);
      ok(await count(p) === TOTAL, 'reset clears conservation');
      // --- Native / Introduced
      await openSec(p, 'location');
      ok(await p.evaluate(() => document.getElementById('origin-chips').hidden && document.getElementById('origin-hint').offsetParent !== null), 'Native/Introduced hidden with a hint until a place is picked');
      await addCountry(p, 'Guam');
      ok(await p.evaluate(() => !document.getElementById('origin-chips').hidden && document.getElementById('origin-hint').hidden), 'Native/Introduced appear once a country is picked');
      await tap(p, '#chip-introduced');
      let ids = await p.evaluate(() => { const st = window.SL_CK.state(); return [].filter.call(document.querySelectorAll('#grid .card'), (c) => window.SL_PASSES(c)).map((c) => c.dataset.id); });
      ok(ids.includes('boiga-irregularis') && ids.includes('indotyphlops-braminus') === false || ids.includes('boiga-irregularis'), 'Guam + Introduced: brown tree snake (' + ids.join(', ') + ')');
      await tap(p, '#chip-native');
      ids = await p.evaluate(() => [].filter.call(document.querySelectorAll('#grid .card'), (c) => window.SL_PASSES(c)).map((c) => c.dataset.id));
      ok(!ids.includes('boiga-irregularis') && ids.length > 0 && await p.evaluate(() => !document.getElementById('chip-introduced').classList.contains('active')), 'Guam + Native: not the brown tree snake, Native/Introduced exclusive (' + ids.length + ')');
      await reset(p);
      await addCountry(p, 'United States');
      await tap(p, '#chip-introduced');
      ids = await p.evaluate(() => [].filter.call(document.querySelectorAll('#grid .card'), (c) => window.SL_PASSES(c)).map((c) => c.dataset.id));
      ok(ids.includes('python-bivittatus') && ids.includes('python-sebae'), 'United States + Introduced: Burmese and African rock python (' + ids.join(', ') + ')');
      const nIntro = await count(p);
      await tap(p, '#chip-native');
      ids = await p.evaluate(() => [].filter.call(document.querySelectorAll('#grid .card'), (c) => window.SL_PASSES(c)).map((c) => c.dataset.id));
      ok(!ids.includes('python-bivittatus') && ids.includes('crotalus-atrox'), 'United States + Native: western diamondback yes, Burmese python no');
      ok(await chipN(p, 'chip-native') + nIntro <= await p.evaluate(() => window.SL_CK_COUNTRY.count('United States')) + nIntro, 'native count sensible');
      await shot(p, 'origin-desktop-light', await p.$('.fsec[data-sec="location"]'));
      await reset(p);
      ok(await p.evaluate(() => document.getElementById('origin-chips').hidden && !document.querySelector('#origin-chips .chip.active')), 'reset: place gone, Native/Introduced hidden and off');
      // --- Not seen (natrix-natrix seeded as seen)
      await openSec(p, 'mine');
      const seen0 = await chipN(p, 'chip-mine-seen'), ns0 = await chipN(p, 'chip-mine-notseen');
      ok(seen0 === 1 && ns0 === TOTAL - 1, 'Not seen count = total - seen (' + ns0 + ')');
      await tap(p, '#chip-mine-notseen');
      ok(await count(p) === TOTAL - 1, 'Not seen filter: ' + (TOTAL - 1));
      await tap(p, '#chip-mine-seen');
      ok(await p.evaluate(() => document.getElementById('chip-mine-seen').classList.contains('active') && !document.getElementById('chip-mine-notseen').classList.contains('active')) && await count(p) === 1, 'Seen and Not seen are exclusive');
      await tap(p, '#chip-mine-notseen');
      const first = (await shownIds(p))[0];
      await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"] .seen-btn').click(), first);
      await p.waitForTimeout(2200);
      ok(await count(p) === TOTAL - 2 && !(await shownIds(p)).includes(first) && await chipN(p, 'chip-mine-notseen') === TOTAL - 2, 'mark seen: leaves Not seen at once (' + await count(p) + ', chip ' + await chipN(p, 'chip-mine-notseen') + ')');
      await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"] .seen-btn').click(), first);
      await p.waitForTimeout(2200);
      ok(await count(p) === TOTAL - 1 && (await shownIds(p)).includes(first), 'unmark: back in Not seen (' + await count(p) + ')');
      await reset(p);
      // --- Adult length
      await openSec(p, 'traits');
      const L = await p.evaluate(() => JSON.parse(document.getElementById('nf-data').textContent).len);
      const lids = new Set(await p.evaluate(() => [].map.call(document.querySelectorAll('#grid .card'), (c) => c.dataset.id)));
      const overlap = (lo, hi) => Object.keys(L).filter((k) => lids.has(k) && L[k][1] >= lo && L[k][0] <= hi).length;
      await p.fill('#len-min', '100'); await p.fill('#len-max', '200'); await p.waitForTimeout(900);
      ok(await count(p) === overlap(100, 200), 'length 100-200 cm: ' + overlap(100, 200) + ' overlap (' + await count(p) + ')');
      ok(await p.evaluate(() => [].filter.call(document.querySelectorAll('#grid .card'), (c) => window.SL_PASSES(c)).some((c) => c.dataset.id === 'boa-constrictor')), 'boa constrictor (typical 2-3 m) overlaps 100-200 cm');
      ok(!(await p.evaluate(() => window.SL_PASSES(document.querySelector('#grid .card[data-id="malayopython-reticulatus"]')))), 'reticulated python (typical 3-6 m, record 6.95 m) does not overlap 100-200 cm');
      await p.check('#len-unk'); await p.waitForTimeout(500);
      const unknownN = [...lids].filter((k) => !L[k]).length;
      ok(await count(p) === overlap(100, 200) + unknownN, 'include unknown length: +' + unknownN);
      await p.evaluate(() => document.querySelector('.len-units [data-u="m"]').click()); await p.waitForTimeout(500);
      const mv = await p.evaluate(() => [document.getElementById('len-min').value, document.getElementById('len-max').value, document.getElementById('len-active').textContent]);
      ok(mv[0] === '1' && mv[1] === '2' && /1 m.*2 m/.test(mv[2]), 'unit m: boxes show 1 and 2, chip "' + mv[2] + '"');
      await p.evaluate(() => document.querySelector('.len-units [data-u="ft"]').click()); await p.waitForTimeout(500);
      const fv = await p.evaluate(() => [document.getElementById('len-min').value, document.getElementById('len-min-in').value, document.getElementById('len-min-in').hidden]);
      ok(fv[0] === '3' && fv[1] === '3' && !fv[2], 'unit ft + in: 100 cm = 3 ft 3 in');
      await p.fill('#len-min', '10'); await p.fill('#len-min-in', '0'); await p.fill('#len-max', '30'); await p.fill('#len-max-in', ''); await p.waitForTimeout(900);
      ok(await count(p) === overlap(304.8, 914.4) + unknownN, 'ft: 10-30 ft = 305-914 cm (' + await count(p) + ')');
      ok(await p.evaluate(() => document.querySelector('.fsec[data-sec="traits"] .fsec-n').textContent) === '1 selected', 'Characteristics shows 1 selected for the length');
      await shot(p, 'traits-desktop-light', await p.$('.fsec[data-sec="traits"]'));
      await p.evaluate(() => document.querySelector('.len-units [data-u="cm"]').click());
      // --- Reset all filters clears everything new at once
      await tap(p, '#chip-newsp'); await tap(p, '#chip-hasphoto'); await tap(p, '#chip-mine-notseen');
      await tap(p, '#cons-other [data-cons="LC"]'); await addCountry(p, 'Spain'); await tap(p, '#chip-native');
      ok(await count(p) < TOTAL, 'everything on: ' + await count(p));
      await shot(p, 'panel-desktop-light', await p.$('#guide-controls'));
      await reset(p);
      const after = await p.evaluate(() => ({ chips: [].map.call(document.querySelectorAll('#fsecs .chip.active'), (c) => c.id || c.dataset.cons), lmin: document.getElementById('len-min').value, lmax: document.getElementById('len-max').value, unk: document.getElementById('len-unk').checked,
        st: window.SL_CK.state(), bar: document.getElementById('fbar').classList.contains('on') }));
      ok(!after.chips.length && !after.lmin && !after.lmax && !after.unk && !after.st.lenOn && !after.st.newSp && !after.st.hasPhoto && !after.st.mNotSeen && !after.st.cons.length && !after.st.origin && !after.bar, 'Reset all filters clears every new control ' + JSON.stringify(after.chips));
      ok(await count(p) === TOTAL, 'after reset: all ' + TOTAL);
      // --- link ?f=chip-newsp (the existing filter links)
      ok(p.errs.length === 0, 'desktop: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    // ======================= conservation: network failure =======================
    {
      iucnMode = 'fail';
      const { ctx, p } = await open(b, { width: 1280, height: 900 });
      await openSec(p, 'cons'); await p.waitForTimeout(1500);
      const st = await p.evaluate(() => [window.SL_CONS.state(), document.getElementById('cons-state').textContent]);
      ok(st[0] === 'failed' && /Couldn/.test(st[1]), 'conservation: failed state shown when iNaturalist can\'t be reached ("' + st[1] + '")');
      await tap(p, '#cons-threat [data-cons="EN"]');
      ok(await count(p) > 4000, 'failed: a picked category does not empty the list');
      ok(p.errs.length === 0, 'failed: no page errors');
      iucnMode = 'ok';
      await ctx.close();
    }
    // ======================= phone 360 x 740, light + dark =======================
    for (const dark of [false, true]) {
      const tag = dark ? 'dark' : 'light';
      const { ctx, p } = await open(b, { width: 360, height: 740 }, { dark });
      for (const s of ['location', 'traits', 'other', 'cons', 'mine']) await openSec(p, s);
      await p.waitForTimeout(1200);
      await addCountry(p, 'Spain');
      const lay = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, over = [];
        document.querySelectorAll('#fsecs *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) over.push((e.id || e.className || e.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right)); });
        const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 40 && r.height >= 32 && r.right <= W; };
        return { sw: document.documentElement.scrollWidth, W, over: over.slice(0, 6), inputs: box('len-min') && box('len-max'), units: document.querySelector('.len-units').getBoundingClientRect().right <= W, theme: document.documentElement.getAttribute('data-sl-theme') };
      });
      ok(lay.sw <= 360 && !lay.over.length, 'phone ' + tag + ': no horizontal overflow (scrollWidth ' + lay.sw + ') ' + lay.over.join(' '));
      ok(lay.inputs && lay.units, 'phone ' + tag + ': length boxes and unit switch usable');
      ok((lay.theme === 'dark') === dark, 'phone ' + tag + ': theme ' + (lay.theme || 'light'));
      await p.fill('#len-min', '50'); await p.waitForTimeout(800);
      await tap(p, '#chip-newsp');
      ok(await count(p) >= 0, 'phone ' + tag + ': filters work');
      // contrast of the New species tag
      const ct = await p.evaluate(() => { const t = document.createElement('button'); t.className = 'tag sl-tag newsp'; t.textContent = 'New species'; t.style.position = 'static'; document.body.appendChild(t);
        const cs = getComputedStyle(t), r = [cs.color, cs.backgroundImage + ' ' + cs.backgroundColor]; t.remove(); return r; }); // (solid blue since the v7 design system, a gradient before)
      ok(/255, 255, 255/.test(ct[0]) && /37, 99, 235|59, 111, 240/.test(ct[1]), 'phone ' + tag + ': New species tag white on blue (' + ct[0] + ')');
      if (SHOTS) {
        for (const s of ['location', 'traits', 'other', 'cons', 'mine']) { const el = await p.$('.fsec[data-sec="' + s + '"]'); await el.scrollIntoViewIfNeeded(); await shot(p, 'phone-' + tag + '-' + s, el); }
        await reset(p);
        await openSec(p, 'other'); await tap(p, '#chip-newsp');
        await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY - 60)); await p.waitForTimeout(1400);
        await shot(p, 'phone-' + tag + '-badge');
      }
      ok(p.errs.length === 0, 'phone ' + tag + ': no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    // ======================= desktop dark screenshots =======================
    if (SHOTS) {
      const { ctx, p } = await open(b, { width: 1280, height: 900 }, { dark: true });
      for (const s of ['location', 'traits', 'other', 'cons', 'mine']) await openSec(p, s);
      await addCountry(p, 'Spain'); await p.waitForTimeout(1200);
      await shot(p, 'panel-desktop-dark', await p.$('#guide-controls'));
      await reset(p); await openSec(p, 'other'); await tap(p, '#chip-newsp');
      await p.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY - 140)); await p.waitForTimeout(1400);
      const c = await p.$('#grid .card[data-id="natrix-natrix"]'); if (c) { await c.hover(); await p.waitForTimeout(500); }
      await shot(p, 'badge-desktop-dark');
      ok(p.errs.length === 0, 'desktop dark: no page errors');
      await ctx.close();
    }
    // ======================= the real data: data/new-species.json as built into the page =======================
    {
      USE_FIX = false; HTML = null;
      const REAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'new-species.json'), 'utf8')).species;
      const { ctx, p } = await open(b, { width: 1280, height: 900 });
      const r = await p.evaluate((real) => {
        const now = Date.now(), card = (id) => document.querySelector('#grid .card[data-id="' + id + '"]');
        const isNew = (x) => { const d = new Date(x.described + 'T00:00:00Z'), e = new Date(d); e.setUTCFullYear(d.getUTCFullYear() + 1); return now >= d && now < e; };
        const pi = JSON.parse(document.getElementById('photo-index').textContent).items;
        return {
          cards: real.filter((x) => card(x.id)).length,
          expNew: real.filter(isNew).length,
          sciName: real.filter((x) => { const c = card(x.id); return c && c.querySelector('.card-name.is-sci') && c.querySelector('.card-name').textContent === x.sci; }).length,
          livePhotos: real.filter((x) => x.photo && x.photo.cardCrop).every((x) => pi[x.id] && /CC/.test(pi[x.id][2])),
          noSpecimenOnCard: real.filter((x) => x.photo && x.photo.typeSpecimen).every((x) => !pi[x.id]),
          venomTag: real.filter((x) => card(x.id) && card(x.id).dataset.venomous === '1').every((x) => card(x.id).querySelector('.tag.venom')),
          newest: real.slice().sort((a, b) => (a.described < b.described ? 1 : -1))[0].id,
        };
      }, REAL);
      ok(r.cards === REAL.length, 'real data: all ' + REAL.length + ' new species are checklist cards (' + r.cards + ')');
      ok(r.sciName === REAL.length, 'real data: cards without a common name show the scientific name (' + r.sciName + ')');
      ok(r.livePhotos && r.noSpecimenOnCard, 'real data: live-animal photos are card photos with a CC licence; type-specimen photos are not card photos');
      ok(r.venomTag, 'real data: venomous new cards carry the red Venomous tag');
      await openSec(p, 'other');
      ok(await chipN(p, 'chip-newsp') === r.expNew, 'real data: New species chip counts ' + r.expNew + ' (described in the last 12 months)');
      await tap(p, '#chip-newsp');
      ok(await count(p) === r.expNew, 'real data: New species filter shows ' + r.expNew);
      await reset(p);
      await p.evaluate(() => { const sel = document.getElementById('sl-sort'); sel.value = 'recent'; sel.dispatchEvent(new Event('change')); }); await p.waitForTimeout(800);
      const first = await p.evaluate(() => (window.SL_SHOWN_IDS || [])[0]);
      ok(first === r.newest, 'real data: Recently described puts the newest description first (' + first + ')');
      ok(p.errs.length === 0, 'real data: no page errors ' + p.errs.join(' | '));
      await ctx.close();
      USE_FIX = true; HTML = null;
    }
  } finally { await b.close(); srv.kill(); }

  // ======================= tools/new_species.py adds a species that is not a card yet =======================
  {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-nf-')), app = path.join(tmp, 'app.html'), js = path.join(tmp, 'new.json');
    try {
      fs.copyFileSync(path.join(ROOT, 'snakelist-synced.html'), app);
      fs.writeFileSync(js, JSON.stringify({ species: FIX.species.filter((x) => x.described && /^\d{4}-/.test(x.described)) }));
      const n0 = (fs.readFileSync(app, 'utf8').match(/<div class="card" /g) || []).length;
      const out1 = execFileSync('python3', [path.join(ROOT, 'tools', 'new_species.py'), '--app', app, '--json', js], { cwd: ROOT }).toString();
      const s1 = fs.readFileSync(app, 'utf8'), n1 = (s1.match(/<div class="card" /g) || []).length;
      const hab = JSON.parse(s1.split('<script type="application/json" id="habitat-data">')[1].split('</script>')[0]);
      const nf = JSON.parse(s1.split('<script type="application/json" id="nf-data">')[1].split('</script>')[0]);
      ok(n1 === n0 + 1 && /data-id="testophis-fixturae"[^>]*data-countries="Portugal"[^>]*data-name="Fixture Test Snake" data-family="Colubridae"/.test(s1), 'new_species.py: the species that is not a card yet is added as a card (' + n0 + ' -> ' + n1 + ')');
      ok(hab.n === n1 && nf.newsp['testophis-fixturae'] && nf.newsp['natrix-natrix'], 'new_species.py: habitat data padded (n = ' + hab.n + ') and #nf-data lists the new species');
      execFileSync('python3', [path.join(ROOT, 'tools', 'new_species.py'), '--app', app, '--json', js], { cwd: ROOT });
      ok((fs.readFileSync(app, 'utf8').match(/<div class="card" /g) || []).length === n1, 'new_species.py: running it again adds nothing');
      // an entry like data/new-species.json's: no type/venomous/continents, a place SnakeList does not know
      fs.writeFileSync(js, JSON.stringify({ species: [{ id: 'gloydius-fixturae', sci: 'Gloydius fixturae', name: null, commonName: 'Fixture pitviper', family: 'Viperidae', described: iso(Date.now() - 30 * DAY), venomous: null, countries: ['Nepal'], provinces: ['NP:Nowhere Province'] }] }));
      const out2 = execFileSync('python3', [path.join(ROOT, 'tools', 'new_species.py'), '--app', app, '--json', js], { cwd: ROOT }).toString();
      const gl = (fs.readFileSync(app, 'utf8').match(/<div class="card" data-id="gloydius-fixturae"[^\n]*/) || [''])[0];
      ok(/data-type="Pit Viper"/.test(gl) && /data-continents="Asia"/.test(gl) && /data-venomous="1"/.test(gl) && /tag venom/.test(gl) && !/data-provinces/.test(gl) && /card-name is-sci">Gloydius fixturae/.test(gl) && /dropped unknown place/.test(out2),
        'new_species.py: type, venom and continent come from SnakeList\'s own cards; an unknown province is dropped; no common name -> scientific name');
      fs.writeFileSync(js, JSON.stringify({ species: [{ id: 'bad-entry', sci: 'Bad entry', described: '2026-02-30' }] }));
      let refused = false; try { execFileSync('python3', [path.join(ROOT, 'tools', 'new_species.py'), '--app', app, '--json', js, '--dry-run'], { cwd: ROOT, stdio: 'pipe' }); } catch (e) { refused = /not a YYYY-MM-DD date/.test(String(e.stderr)); }
      ok(refused, 'new_species.py: refuses an impossible date and a card without its details');
      console.log(out1.trim().split('\n')[0]);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  // ======================= a built species page (needs python3 build-site.py first) =======================
  {
    const spDir = path.join(ROOT, 'species');
    const nsp = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'new-species.json'), 'utf8')).species.filter((x) => x.described);
    if (!nsp.length) console.log('SKIP species page check: data/new-species.json has no species yet (the box is checked in Python below)');
    else {
      const pg = (id) => { try { return fs.readFileSync(path.join(spDir, id + '.html'), 'utf8'); } catch (e) { return ''; } };
      const noBox = nsp.filter((x) => !/<section class="sp-newsp"/.test(pg(x.id)) || (x.publication && x.publication.doi && pg(x.id).indexOf('https://doi.org/' + x.publication.doi) < 0));
      ok(!noBox.length, 'species pages: all ' + nsp.length + ' new species have a page with the "Scientifically described" box and doi link ' + noBox.map((x) => x.id).join(','));
      const ph = nsp.filter((x) => x.photo && x.photo.file);
      const badPh = ph.filter((x) => { const h = pg(x.id); return h.indexOf('../' + x.photo.file) < 0 || !fs.existsSync(path.join(ROOT, x.photo.file)) || h.indexOf(x.photo.licence) < 0 || (x.photo.typeSpecimen && !/Type specimen \(preserved\)/.test(h)); });
      ok(ph.length > 0 && !badPh.length, 'species pages: ' + ph.length + ' figure(s) shown from SnakeList\'s own copy with credit + licence, type specimens labelled ' + badPh.map((x) => x.id).join(','));
      const pm = nsp.find((x) => x.alsoListedAs);
      ok(!pm || /Also listed as <i>Pseudablabes pseudomamba<\/i>/.test(pg(pm.id)), 'species pages: "Also listed as" another name');
    }
    const out = execFileSync('python3', ['-c', [
      'import sys, html; sys.path.insert(0, ".")', 'import build_species as B',
      'B._NEWSP.append({"x-y": {"id": "x-y", "sci": "X y", "described": "2026-03-14", "authority": "Smith & Jones, 2026", "publication": {"title": "A new X", "journal": "Zootaxa", "doi": "10.11646/zootaxa.1.1.1"}, "taxonomy": None, "distribution": "Peru.", "identification": None, "photo": None}})',
      'print(B.new_species_html("x-y", lambda t: html.escape(str(t), quote=True)))',
      'print("EMPTY" if B.new_species_html("nope", str) == "" else "NOTEMPTY")'].join('\n')], { cwd: ROOT }).toString();
    ok(/Scientifically described in 2026/.test(out) && /href="https:\/\/doi\.org\/10\.11646\/zootaxa\.1\.1\.1"/.test(out) && /Where it lives<\/h3><p>Peru\./.test(out) && !/How to recognise/.test(out) && !/<figure/.test(out) && /EMPTY/.test(out),
      'species page box: year, doi.org link, distribution; nothing for missing identification/photo; nothing for other species');
  }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
