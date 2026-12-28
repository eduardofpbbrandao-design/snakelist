// v6.63 (Eduardo, F61-F64, F67): Description, Choose photo, Send to creator (public) and the "sightings2" preview
// (See other photos, Post sighting, the Sightings feed with filters).
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/sightings2.js [screenshot-dir]          (PAGE=<file> tests another built page)
// iNaturalist is MOCKED (made-up observations whose photos are SnakeList's own hero photos) and Firebase is replaced
// inside the page by a small in-memory Firestore (window.SL_FB.load / .user) - nothing reaches the real services.
// The browser is seeded with a seen Grass Snake (one encounter) and three of "your" photos of it.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8874, BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = path.join(__dirname, '..');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const HERO = ['natrix-natrix', 'vipera-berus', 'elaphe-quatuorlineata', 'zamenis-scalaris', 'natrix-natrix', 'vipera-berus', 'elaphe-quatuorlineata', 'zamenis-scalaris'];
// three "own" photos: small JPEGs made in the page from a hero photo (so the test needs no image library)
const STATE = { done: ['natrix-natrix', 'vipera-berus'], wish: [], follow: [], notes: { 'natrix-natrix': { iso: '2025-06-14', when: '14 Jun 2025', where: 'Sintra, Portugal', cond: 'alive' } } };
const OBS = HERO.map((h, i) => ({ id: 9100 + i, uri: 'https://www.inaturalist.org/observations/' + (9100 + i), quality_grade: i % 3 ? 'research' : 'needs_id',
  observed_on: '2025-0' + (9 - i) + '-1' + i, user: { login: 'naturalist_' + (i + 1), name: null }, place_guess: ['Sintra, Portugal', 'Gerês, Portugal', 'Picos de Europa, Spain', 'Camargue, France'][i % 4],
  taxon: { id: 26089, name: 'Natrix natrix', preferred_common_name: 'Grass Snake' }, license_code: 'cc-by-nc',
  photos: [{ id: 91000 + i, url: 'https://static.inaturalist.org/photos/' + h + '-' + i + '/square.jpg', attribution: '(c) naturalist_' + (i + 1) + ', some rights reserved (CC BY)', license_code: 'cc-by' }] })); // (photo licence rule: iNaturalist is asked for CC0 / CC BY photos only)
const urls = [];
async function route(r) {
  const u = r.request().url(); urls.push(u);
  const J = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  const ph = u.match(/static\.inaturalist\.org\/photos\/([a-z-]+?)-\d+\/\w+\.jpg/);
  if (ph) return r.fulfill({ status: 200, contentType: 'image/webp', body: fs.readFileSync(path.join(ROOT, 'species-photos', 'hero', ph[1] + '-900.webp')) });
  if (/api\.inaturalist\.org\/v1\/places\/autocomplete/.test(u)) return J({ total_results: 0, results: [] });
  if (/api\.inaturalist\.org\/v1\/observations\?/.test(u)) {
    const q = new URL(u).searchParams;
    if (+q.get('per_page') === 0) return J({ total_results: OBS.length, results: [] });
    let L = OBS.slice();
    if (q.get('quality_grade') === 'research') L = L.filter(o => o.quality_grade === 'research');
    if (q.get('d1')) L = L.filter(o => o.observed_on >= q.get('d1'));
    if (q.get('d2')) L = L.filter(o => o.observed_on <= q.get('d2'));
    return J({ total_results: L.length, page: 1, per_page: 24, results: (+q.get('page') || 1) > 1 ? [] : L });
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return r.continue();
  return r.abort();
}
// the in-memory Firestore (only what script#sl-sightings2 uses)
function fakeFirebase() {
  const store = window.__fs = { photoSubmissions: {}, sightings: {}, sightingReports: {} };
  let n = 0;
  const TS = { __ts: 1 }, INC = (k) => ({ __inc: k });
  const fix = (o, old) => { const x = {}; Object.keys(o).forEach(k => { const v = o[k]; x[k] = v === TS ? { toDate: () => new Date(), __t: Date.now() } : v && v.__inc ? ((old && old[k]) || 0) + v.__inc : v; }); return x; };
  function col(name, fl) {
    fl = fl || [];
    const api = {
      where(f, op, v) { return col(name, fl.concat([[f, v]])); },
      limit() { return api; },
      get() { const rows = Object.keys(store[name]).filter(id => fl.every(([f, v]) => store[name][id][f] === v)).map(id => ({ id, data: () => store[name][id] })); return Promise.resolve({ forEach: (cb) => rows.forEach(cb), size: rows.length }); },
      add(d) { const id = name.slice(0, 2) + (++n); store[name][id] = fix(d); return Promise.resolve({ id }); },
      doc(id) { return { _c: name, _id: id, delete() { delete store[name][id]; return Promise.resolve(); } }; },
    };
    return api;
  }
  const db = { collection: col, batch() { const ops = []; return { set(ref, d) { ops.push(() => { store[ref._c][ref._id] = fix(d); }); }, update(ref, d) { ops.push(() => { store[ref._c][ref._id] = Object.assign({}, store[ref._c][ref._id], fix(d, store[ref._c][ref._id])); }); }, commit() { ops.forEach(f => f()); return Promise.resolve(); } }; } };
  window.firebase = { firestore: { FieldValue: { serverTimestamp: () => TS, increment: INC } } };
  window.__user = null;
  window.SL_FB.load = () => Promise.resolve(db);
  window.SL_FB.user = () => window.__user;
  // someone else's post, already there
  store.sightings.other1 = { uid: 'other-user', name: 'HerpKid', species: 'natrix-natrix', sci: 'Natrix natrix', common: 'Grass Snake', when: '2025-05-02', place: 'Sintra, Portugal', cond: 'alive', photo: (() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.fillStyle = '#6d7f4a'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#2f3a22'; g.beginPath(); g.ellipse(160, 130, 110, 40, 0.3, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.8); })(), lat: null, lng: null, at: { toDate: () => new Date() }, hidden: false, reports: 0 };
}

async function open(b, vp, preview) {
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, route);
  await p.addInitScript(([st]) => {
    ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-t2-seeded')) { localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-t2-seeded', '1'); }
  }, [JSON.stringify(STATE)]);
  await p.goto(BASE + PAGE + (preview ? '?preview=sightings2' : '?preview=sightings2-off'), { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); const h = document.getElementById('sl-hero'); if (h) h.hidden = true; window.__heroEntered = true; });
  // "your" three photos of the Grass Snake (made here once: three crops of a hero photo), then shown on the card
  const made = await p.evaluate(async () => {
    if (localStorage.getItem('sl-sighting-photos:natrix-natrix')) return JSON.parse(localStorage.getItem('sl-sighting-photos:natrix-natrix')).length;
    const im = new Image(); im.src = 'species-photos/hero/natrix-natrix-900.webp'; await im.decode();
    const out = [[0, 0, 1, 1], [0.25, 0.15, 0.55, 0.6], [0, 0, 0.5, 0.6]].map(([x, y, w, h]) => {
      const c = document.createElement('canvas'); c.width = 480; c.height = 360;
      c.getContext('2d').drawImage(im, x * im.naturalWidth, y * im.naturalHeight, w * im.naturalWidth, h * im.naturalHeight, 0, 0, 480, 360);
      return c.toDataURL('image/jpeg', 0.75);
    });
    localStorage.setItem('sl-sighting-photos:natrix-natrix', JSON.stringify(out));
    window.SL_showPhotosFor('natrix-natrix');
    return out.length;
  });
  await p.evaluate(fakeFirebase);
  return { ctx, p, phone, made };
}
const shot = async (p, name, el) => { if (!SHOTS) return; if (el) await el.screenshot({ path: path.join(SHOTS, name + '.png') }); else await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const search = async (p, q) => { await p.evaluate((q) => { const s = document.getElementById('search'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, q); await p.waitForTimeout(900); };

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [label, vp] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    if (process.env.ONLY && process.env.ONLY !== label) continue;
    // ======================= public (no preview) =======================
    {
      const { ctx, p, made } = await open(b, vp, false);
      console.log('--- ' + label + ' (public)');
      ok(made === 3, label + ': three of your photos seeded');
      ok(await p.evaluate(() => !document.getElementById('sl-sightings-btn') && !document.getElementById('note-sx') && !window.SL_SIGHTINGS2), label + ': without the preview: no Sightings button, no Post sighting / See other photos');
      await search(p, 'Vipera berus');
      await p.locator('#grid .card[data-id="vipera-berus"]').scrollIntoViewIfNeeded();
      const nb = await p.evaluate(() => { const b = document.querySelector('#grid .card[data-id="vipera-berus"] .note-btn'); return b ? getComputedStyle(b, '::before').content : ''; });
      ok(/\+ Description/.test(nb), label + ': a seen snake with nothing logged says "+ Description" (' + nb + ')');
      await search(p, 'Natrix natrix');
      let card = p.locator('#grid .card[data-id="natrix-natrix"]'); await card.scrollIntoViewIfNeeded();
      await card.locator('.note-btn').click(); await p.waitForTimeout(500);
      ok(await p.evaluate(() => { const h = document.getElementById('note-desc-h'); return !!h && h.textContent === 'Description' && !!h.offsetParent; }), label + ': Mark seen panel: the Description heading, over the date and place fields');
      ok(await p.evaluate(() => !!document.getElementById('note-date').closest('.note-card') && !!document.getElementById('note-where')), label + ': the date and the place are still there');
      await p.evaluate(() => window.SL_closeNote()); await p.waitForTimeout(300);
      // Choose photo
      const before = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sighting-photos:natrix-natrix')));
      for (let t = 0; t < 4 && !(await p.evaluate(() => document.getElementById('ps-sheet').classList.contains('open'))); t++) { await card.locator('.photo-btn-open').click(); await p.waitForTimeout(700); }
      const nChoose = await p.locator('#ps-sheet .ps-choose').count();
      // (4 Dec 2026: the first photo is chosen automatically - it says "Your snake's photo", the others have Choose photo)
      const nChosen = await p.locator('#ps-sheet .ps-ph:first-child .ps-chosen').count();
      ok(nChoose === 2 && nChosen === 1, label + ': Your photos: the first is the snake\'s photo (chosen automatically), a Choose photo button in each of the others (' + nChoose + ')');
      await shot(p, label + '-pub-1-yourphotos');
      await p.locator('#ps-sheet .ps-choose[data-choose="2"]').click(); await p.waitForTimeout(1500);
      const after = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-sighting-photos:natrix-natrix')));
      ok(!(await p.evaluate(() => document.getElementById('ps-sheet').classList.contains('open'))), label + ': choosing closes the panel');
      ok(after.length === 3 && after[0] === before[2] && after[1] === before[0] && after[2] === before[1], label + ': the chosen photo is now first, none lost');
      const top = await card.evaluate((c) => { const r = c.getBoundingClientRect(); return { bg: getComputedStyle(c, '::before').backgroundImage, inView: r.top >= -5 && r.bottom <= innerHeight + 5 }; });
      ok(/blob:|data:image/.test(top.bg) && top.inView, label + ': the card (on the screen) shows the chosen photo at the top ' + JSON.stringify(top).slice(0, 80));
      ok(await card.evaluate((c) => { const b = c.querySelector('.send-photo-btn'); return !b || !b.offsetParent; }), label + ': Send to creator stays hidden until the database rules are live');
      // switch Send to creator on (as it will be once the rules are deployed) and come back to the card
      await p.evaluate(() => { localStorage.setItem('sl-send-live', '1'); window.dispatchEvent(new Event('sl-refreshed')); }); await p.waitForTimeout(500);
      ok(await card.evaluate((c) => { const b = c.querySelector('.send-photo-btn'); return !!b && !!b.offsetParent && b.textContent === 'Send to creator'; }), label + ': with it switched on: a Send to creator button under the chosen photo');
      await shot(p, label + '-pub-2-chosen-card', card);
      await shot(p, label + '-pub-2b-chosen-screen');
      // Send to creator - not signed in, then signed in
      await card.locator('.send-photo-btn').click(); await p.waitForTimeout(400);
      ok(await p.evaluate(() => document.getElementById('slx-send').classList.contains('open') && document.getElementById('slx-send-go').disabled), label + ': Send to creator opens, Send waits for the "I took this photo" tick');
      await p.locator('#slx-consent').check(); await p.locator('#slx-send-go').click(); await p.waitForTimeout(600);
      ok(/Sign in/.test(await p.locator('#slx-send-msg').innerText()), label + ': not signed in: asked to sign in');
      await shot(p, label + '-pub-3-send-signin');
      await p.evaluate(() => { window.__user = { uid: 'test-user-1', email: 'x@example.com', displayName: 'Real Name' }; });
      await p.locator('#slx-send-go').click(); await p.waitForTimeout(1500);
      const subs = await p.evaluate(() => Object.values(window.__fs.photoSubmissions).map(d => ({ uid: d.uid, species: d.species, consent: d.consent, takenOn: d.takenOn, jpeg: /^data:image\/jpeg;base64,/.test(d.photo), size: d.photo.length, keys: Object.keys(d).sort().join(',') })));
      ok(subs.length === 1 && subs[0].uid === 'test-user-1' && subs[0].species === 'natrix-natrix' && subs[0].consent === true && subs[0].jpeg && subs[0].size < 900000 && subs[0].takenOn === '2025-06-14', label + ': sent: photoSubmissions has it ' + JSON.stringify(subs));
      ok(subs.length === 1 && subs[0].keys === 'at,common,consent,photo,sci,species,takenOn,uid,ver', label + ': only the fields the rules allow (' + (subs[0] || {}).keys + ')');
      await shot(p, label + '-pub-4-sent');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(await card.evaluate((c) => c.querySelector('.send-photo-btn').textContent === 'Sent to creator ✓'), label + ': the button then says Sent to creator');
      // reload: everything kept (photos, the choice, the encounter)
      await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 }); await p.waitForTimeout(1500);
      const kept = await p.evaluate(() => ({ n: JSON.parse(localStorage.getItem('sl-sighting-photos:natrix-natrix')).length, st: JSON.parse(localStorage.getItem('sl-web-state') || '{}'), chosen: window.SL_photoChosen('natrix-natrix') }));
      ok(kept.n === 3 && kept.chosen && kept.st.done.indexOf('natrix-natrix') >= 0 && kept.st.notes['natrix-natrix'].where === 'Sintra, Portugal', label + ': after a reload: 3 photos, the chosen one, the sighting - all kept');
      ok(p.errs.length === 0, label + ': no page errors (public) ' + JSON.stringify(p.errs.slice(0, 3)));
      await ctx.close();
    }
    // ======================= preview "sightings2" =======================
    {
      const { ctx, p, phone } = await open(b, vp, true);
      console.log('--- ' + label + ' (preview sightings2)');
      ok(await p.evaluate(() => window.SL_SIGHTINGS2 === true && document.documentElement.classList.contains('sl-pv-sightings2')), label + ': ?preview=sightings2 turns the preview on');
      await p.evaluate(() => { const t = document.querySelector('.tabs'); t.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); }); await p.waitForTimeout(500);
      ok(await p.evaluate(() => { const h = document.getElementById('sl-sightings-btn'); return !!h && !!h.offsetParent; }), label + ': the Sightings button on the home screen');
      await shot(p, label + '-pv-1-home');
      await search(p, 'Natrix natrix');
      const card = p.locator('#grid .card[data-id="natrix-natrix"]'); await card.scrollIntoViewIfNeeded();
      await card.locator('.note-btn').click(); await p.waitForTimeout(500);
      ok(await p.evaluate(() => !!document.getElementById('note-post').offsetParent && !!document.getElementById('note-others').offsetParent), label + ': Mark seen: Post sighting and See other photos');
      await p.evaluate(() => { document.querySelector('#note-sheet .note-card').scrollTop = 0; });
      await shot(p, label + '-pv-2-markseen');
      // the Description must be finished: clear the place -> Post sighting waits
      await p.fill('#note-where', ''); await p.waitForTimeout(200);
      const dis = await p.evaluate(() => ({ d: document.getElementById('note-post').getAttribute('aria-disabled'), h: document.getElementById('note-sx-hint').textContent }));
      ok(dis.d === 'true' && /where/.test(dis.h), label + ': with no place, Post sighting waits and says what is missing (' + dis.h + ')');
      await p.evaluate(() => { document.getElementById('note-sx').scrollIntoView({ block: 'center' }); });
      await shot(p, label + '-pv-3-description-incomplete');
      // See other photos
      await p.click('#note-others'); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => [...document.querySelectorAll('#slx-grid .slx-card')].map(c => c.querySelector('.slx-src').textContent));
      ok(g.filter(x => x === 'iNaturalist').length === 8 && g.filter(x => x === 'SnakeList').length === 1, label + ': See other photos: 8 iNaturalist + 1 SnakeList, each labelled (' + g.join(',') + ')');
      ok(await p.evaluate(() => [...document.querySelectorAll('#slx-grid .slx-card')].every(c => /Posted on (iNaturalist|SnakeList)/.test(c.querySelector('.slx-label').textContent))), label + ': under each: Posted on iNaturalist / SnakeList');
      ok(await p.evaluate(() => { const a = document.querySelector('#slx-grid .slx-card a[href*="inaturalist.org/observations/"]'); return !!a && /CC BY 4\.0/.test(a.closest('.slx-card').textContent) && /naturalist_/.test(a.closest('.slx-card').textContent); }), label + ': an iNaturalist card: observer, licence, link');
      ok(urls.some(u => /observations\?.*taxon_name=Natrix%20natrix/.test(u) && /photo_license=cc0,cc-by(&|$)/.test(u)), label + ': iNaturalist asked for this species, CC-licensed photos');
      await shot(p, label + '-pv-4-other-photos');
      // filters
      await p.click('#slx-explore [data-src="sl"]'); await p.waitForTimeout(300);
      ok((await p.locator('#slx-grid .slx-card').count()) === 1, label + ': filter SnakeList: only SnakeList posts');
      await p.click('#slx-explore [data-src="inat"]'); await p.waitForTimeout(300);
      ok((await p.locator('#slx-grid .slx-card').count()) === 8, label + ': filter iNaturalist: only iNaturalist');
      await p.click('#slx-explore [data-src="all"]');
      await p.fill('#slx-place', 'Spain'); await p.waitForTimeout(1500);
      const sp = await p.evaluate(() => [...document.querySelectorAll('#slx-grid .slx-card')].map(c => c.querySelector('.slx-meta small').textContent));
      ok(sp.length === 2 && sp.every(x => /Spain/.test(x)), label + ': filter by place (name match when iNaturalist has no place id): ' + sp.join(' | '));
      await p.fill('#slx-place', ''); await p.selectOption('#slx-qual', 'research'); await p.waitForTimeout(1500);
      const rg = await p.evaluate(() => [...document.querySelectorAll('#slx-grid .slx-card')].map(c => c.textContent));
      ok(rg.length === 5 && rg.every(t => /Research grade/.test(t)), label + ': Research grade only: ' + rg.length + ' cards');
      await shot(p, label + '-pv-5-filters');
      await p.selectOption('#slx-qual', 'any'); await p.waitForTimeout(800);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(!(await p.evaluate(() => document.getElementById('slx-explore').classList.contains('open'))), label + ': Escape closes it');
      // finish the Description with "I don't know" for the place, then Post sighting
      await p.check('#note-where-unk'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById('note-post').getAttribute('aria-disabled') === 'false'), label + ': "I don\'t know where" completes the Description');
      await p.click('#note-post'); await p.waitForTimeout(600);
      ok(await p.evaluate(() => document.getElementById('slx-post').classList.contains('open') && !document.getElementById('note-sheet').classList.contains('open')), label + ': Post sighting: the post panel (your nickname, your photo)');
      await p.fill('#slx-name', 'Real.Person@gmail.com'); await p.click('#slx-post-go'); await p.waitForTimeout(300);
      ok(/nickname/.test(await p.locator('#slx-post-msg').innerText()), label + ': an email is refused as the name');
      await p.fill('#slx-name', 'SnakeFan11');
      await shot(p, label + '-pv-6-post');
      await p.click('#slx-post-go'); await p.waitForTimeout(500);
      ok(/Sign in/.test(await p.locator('#slx-post-msg').innerText()), label + ': not signed in: asked to sign in');
      await p.evaluate(() => { window.__user = { uid: 'test-user-1', email: 'x@example.com', displayName: 'Real Name' }; });
      await p.click('#slx-post-go'); await p.waitForTimeout(1800);
      const posts = await p.evaluate(() => Object.entries(window.__fs.sightings).filter(([k, d]) => d.uid === 'test-user-1').map(([k, d]) => ({ name: d.name, species: d.species, when: d.when, place: d.place, cond: d.cond, lat: d.lat, hidden: d.hidden, reports: d.reports, photo: d.photo.length, keys: Object.keys(d).sort().join(',') })));
      ok(posts.length === 1 && posts[0].name === 'SnakeFan11' && posts[0].species === 'natrix-natrix' && posts[0].place === '' && posts[0].cond === 'alive' && posts[0].hidden === false && posts[0].reports === 0 && posts[0].photo > 1000 && posts[0].lat === null, label + ': posted to sightings: ' + JSON.stringify(posts).slice(0, 220));
      const mine = await p.evaluate(() => { const c = document.querySelector('#slx-grid .slx-card'); return c && { mine: c.classList.contains('mine'), src: c.querySelector('.slx-src').textContent, t: c.textContent }; });
      ok(mine && mine.mine && mine.src === 'SnakeList' && /Your sighting/.test(mine.t) && /SnakeFan11/.test(mine.t) && !/Real Name|x@example/.test(mine.t), label + ': then your sighting is shown first, labelled SnakeList, with your nickname only');
      await shot(p, label + '-pv-7-your-sighting');
      // report someone else's post: it is hidden
      await p.click('#slx-grid [data-report="other1"]'); await p.waitForTimeout(600);
      const rep = await p.evaluate(() => ({ hidden: window.__fs.sightings.other1.hidden, reports: window.__fs.sightings.other1.reports, rep: Object.keys(window.__fs.sightingReports), shown: !!document.querySelector('#slx-grid [data-report="other1"]') }));
      ok(rep.hidden === true && rep.reports === 1 && rep.rep[0] === 'other1_test-user-1' && !rep.shown, label + ': Report hides it until it is checked ' + JSON.stringify(rep));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      // the home screen's Sightings button: a feed of cards
      await p.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.tabs').scrollIntoView({ block: 'start' }); });
      await p.click('#sl-sightings-btn'); await p.waitForTimeout(1500);
      const feed = await p.evaluate(() => ({ n: document.querySelectorAll('#slx-grid .slx-card').length, h: document.querySelector('#slx-explore h2').textContent, q: document.getElementById('slx-q').value }));
      ok(feed.n >= 9 && feed.h === 'Sightings' && feed.q === '', label + ': the Sightings feed: cards for all snakes ' + JSON.stringify(feed));
      ok(urls.some(u => /observations\?.*taxon_id=85553/.test(u)), label + ': the feed asks iNaturalist for all snakes');
      await shot(p, label + '-pv-8-feed');
      await p.fill('#slx-q', 'grass snake'); await p.waitForTimeout(1500);
      ok(urls.some(u => /taxon_name=Natrix%20natrix/.test(u)), label + ': species search in the feed');
      await p.keyboard.press('Escape');
      ok(p.errs.length === 0, label + ': no page errors (preview) ' + JSON.stringify(p.errs.slice(0, 3)));
      await ctx.close();
    }
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
})().catch(e => { console.error(e); process.exit(1); });
