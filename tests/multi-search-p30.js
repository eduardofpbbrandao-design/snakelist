// MS-P30 (Eduardo, 30 Dec 2026): "search more than one species at a time ... make it a button you click which lets you search as many as
// you want ... when you search one and click enter it saves that and remembers it ... all at one search ... if you search a thing that's
// not an exact species it shows you options."
//  A  the "Search several" button is there, labelled in words, and overlaps nothing at 320 / 390 / 768 / 1366 px
//  B  on: type + Enter -> a removable chip, the box empties (focus stays in the box)
//  C  rattlesnake, cottonmouth, water snake one by one -> the list is all of them together (a Crotalus, the Cottonmouth, a Nerodia)
//  D  "rattlesnake, watersnake or cottonmouth" in one go -> 3 chips; "watersnake" (one word) finds the "... Water Snake" snakes too
//  E  a refresh keeps the chips and the list
//  F  remove one chip (x), Backspace in the empty box, Clear, turning it off clears
//  G  a word that is not one exact snake ("rattle") -> the options; picking one adds it as a chip; "Keep all" keeps the word
//  H  nonsense -> no chip, "No snake matches", the closest name offered
//  I  the filters still narrow the kept searches; the count line says what is shown; typing (not entered yet) counts live
//  J  keyboard: Tab to the button, Space turns it on, Enter keeps, Arrow + Enter picks an option, chip removed from the keyboard
//  K  dark theme readable; checklist bookmark keeps the kept searches; no page errors
// Run: PORT=9761 PAGE=index.html BASE=http://127.0.0.1:9761/ node tests/multi-search-p30.js [screenshot dir]
const { chromium } = require('playwright');
const BASE = (process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9761) + '/').replace(/\/?$/, '/');
const PAGE = process.env.PAGE != null ? process.env.PAGE : 'index.html';
const SHOTS = process.argv[2] || '';
const SEED = { 'sl-consent': 'essential', 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-ann:xmas-extended-2027': 'seen|1' };
let passes = 0, fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const errs = [];
async function open(b, w, h, mobile, extra) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|snakelist\.com)/, (r) => r.abort());
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('__seeded')) { for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('__seeded', '1'); } }, Object.assign({}, SEED, extra || {}));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  await load(p);
  return { ctx, p };
}
async function load(p) {
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card') && window.SL_SHOWN_IDS && document.getElementById('sl-ms-btn'), null, { timeout: 180000 });
  await p.waitForTimeout(1200);
}
const st = (p) => p.evaluate(() => {
  const ids = window.SL_SHOWN_IDS || [], line = (document.getElementById('result-count') || {}).textContent || '';
  const n = +((line.match(/^([\d,]+)/) || [0, '0'])[1].replace(/,/g, ''));
  return { chips: [...document.querySelectorAll('#sl-ms-chips .sl-ms-chip .sl-ms-t')].map((x) => x.textContent), box: document.getElementById('search').value, n, line: line.trim(), ids,
    hint: (document.getElementById('sl-ms-hint') || {}).textContent || '', on: document.getElementById('sl-ms-btn').getAttribute('aria-pressed') === 'true',
    focus: document.activeElement && document.activeElement.id, opts: [...document.querySelectorAll('#sl-qsug:not([hidden]) .qs-i .qs-t')].map((x) => x.textContent) };
});
// is a snake (by id pattern) in the whole filtered list (not only the drawn page)?
const inList = (p, re) => p.evaluate((src) => { const r = new RegExp(src); return [...document.querySelectorAll('#grid .card')].some((c) => r.test(c.dataset.id) && window.SL_PASSES(c)); }, re);
async function type(p, t) { await p.click('#search'); await p.fill('#search', ''); await p.keyboard.type(t, { delay: 8 }); await p.waitForTimeout(350); }
async function turnOn(p) { if (!(await st(p)).on) { await p.click('#sl-ms-btn'); await p.waitForTimeout(300); } }

(async () => {
  const b = await chromium.launch();
  // ---- A: the button at four widths ----
  for (const [w, h, mobile] of [[320, 640, true], [390, 844, true], [768, 1024, true], [1366, 900, false]]) {
    const { ctx, p } = await open(b, w, h, mobile);
    await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const R = (e) => e && e.getBoundingClientRect(), bt = document.getElementById('sl-ms-btn'), rb = R(bt);
      const others = ['.search-box', '#sl-fbtn', '#sl-ach-btn', '#sl-ipc', '#result-count', '#sl-qplace'].map((s) => document.querySelector(s)).filter((e) => e && e.offsetParent !== null);
      const hit = others.filter((e) => { const o = R(e); return o.width && !(o.right <= rb.left || o.left >= rb.right || o.bottom <= rb.top || o.top >= rb.bottom); }).map((e) => e.id || e.className);
      const box = R(document.querySelector('.search-box')), fb = document.getElementById('sl-fbtn'), rf = fb && fb.offsetParent ? R(fb) : null;
      return { text: bt.textContent.trim(), w: Math.round(rb.width), h: Math.round(rb.height), inView: rb.left >= 0 && rb.right <= innerWidth, hit, boxW: Math.round(box.width), sameLine: !rf || Math.abs(rf.top - box.top) < 4, hScroll: document.documentElement.scrollWidth > innerWidth + 1, title: bt.hasAttribute('title') };
    });
    ok(/Search several/.test(r.text) && r.inView && r.hit.length === 0 && r.h >= 32 && !r.title, `A[${w}] "${r.text}" button ${r.w}x${r.h}, inside the screen, overlaps nothing${r.hit.length ? ' (hits ' + r.hit.join(',') + ')' : ''}, no hover title`);
    ok(r.sameLine && r.boxW >= 150 && !r.hScroll, `A[${w}] the search box (${r.boxW}px) and Filters stay on one line, no sideways scroll`);
    if (SHOTS && (w === 390 || w === 1366)) await p.screenshot({ path: `${SHOTS}/after-${w === 390 ? 'phone' : 'desktop'}-off.png` });
    if (w === 320) {
      await turnOn(p); await type(p, 'rattlesnake'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
      await type(p, 'San Esteban Island Rattlesnake'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
      const o = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(); const cs = [...document.querySelectorAll('#sl-ms .sl-ms-chip, #sl-ms-btn')].map(R); return { out: cs.filter((r) => r.left < 0 || r.right > innerWidth + 0.5).length, n: cs.length, hs: document.documentElement.scrollWidth > innerWidth + 1 }; });
      ok(o.out === 0 && !o.hs && o.n === 3, `A[320] with two chips (one long name) everything still fits (${o.n} buttons, ${o.out} outside, sideways scroll ${o.hs})`);
      if (SHOTS) { await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${SHOTS}/after-320-chips.png` }); }
    }
    await ctx.close();
  }

  // ---- B..K on a phone and on a computer ----
  for (const [w, h, name, mobile] of [[390, 844, 'phone', true], [1366, 900, 'desktop', false]]) {
    const { ctx, p } = await open(b, w, h, mobile);
    await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' }));
    const all = (await st(p)).n;
    await turnOn(p);
    let s = await st(p);
    ok(s.on && /Enter/.test(s.hint) && /clears/.test(s.hint), `B[${name}] turned on: the line says how ("${s.hint.slice(0, 70)}...")`);
    // B + C: one at a time
    await type(p, 'rattlesnake'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    s = await st(p);
    const nRattle = s.n;
    ok(s.chips.join('|') === 'rattlesnake' && s.box === '' && s.focus === 'search', `B[${name}] Enter kept "rattlesnake" as a chip, the box is empty and still has the focus (${nRattle} species)`);
    ok(/Added/.test(s.hint), `B[${name}] said so: "${s.hint.slice(0, 60)}"`);
    await type(p, 'cottonmouth'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    const nTwo = (await st(p)).n;
    await type(p, 'water snake'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    s = await st(p);
    const [cro, cot, ner] = [await inList(p, '^crotalus-'), await inList(p, '^agkistrodon-piscivorus$'), await inList(p, '^nerodia-')];
    ok(s.chips.length === 3 && nRattle < nTwo && nTwo < s.n && s.n < all, `C[${name}] three kept searches: ${nRattle} -> ${nTwo} -> ${s.n} species (of ${all}) - the count rises with each`);
    ok(cro && cot && ner, `C[${name}] together: a Crotalus ${cro}, the Cottonmouth (Agkistrodon piscivorus) ${cot}, a Nerodia ${ner}`);
    ok(/any of your 3 searches/.test(s.line), `I[${name}] count line honest: "${s.line}"`);
    if (SHOTS) { await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/after-${name}-3-searches.png` }); }
    // I: typing (not entered yet) counts live, and leaves the chips alone
    await type(p, 'python'); await p.waitForTimeout(700);
    s = await st(p);
    ok(s.n > nTwo && /or what you are typing/.test(s.line) && s.chips.length === 3 && await inList(p, '^python-regius$'), `I[${name}] typing "python" adds its snakes live (${s.n}) - "${s.line.slice(0, 80)}"`);
    await p.fill('#search', ''); await p.waitForTimeout(500);
    // E: refresh keeps them
    await load(p);
    s = await st(p);
    ok(s.on && s.chips.length === 3 && await inList(p, '^agkistrodon-piscivorus$') && await inList(p, '^nerodia-') && /any of your 3/.test(s.line), `E[${name}] after a refresh: on, ${s.chips.length} chips (${s.chips.join(', ')}), the same list (${s.n})`);
    const stored = await p.evaluate(() => localStorage.getItem('sl-multi-q'));
    ok(/rattlesnake/.test(stored || '') && /"on":true/.test(stored || ''), `E[${name}] remembered in localStorage sl-multi-q`);
    // I: filters still narrow the kept searches (Venomous: the water snakes go, the rattlesnakes and the Cottonmouth stay)
    const vOk = await p.evaluate(() => { const c = document.getElementById('chip-venom'); if (!c) return null; c.click(); return true; });
    if (vOk) {
      await p.waitForTimeout(800); s = await st(p);
      const ner2 = await inList(p, '^nerodia-'), cot2 = await inList(p, '^agkistrodon-piscivorus$');
      ok(s.n < (await p.evaluate(() => 1e9)) && !ner2 && cot2 && /and the filters/.test(s.line), `I[${name}] Venomous filter narrows the kept searches: Nerodia gone ${!ner2}, Cottonmouth stays ${cot2} - "${s.line.slice(0, 90)}"`);
      await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(600);
    } else ok(false, `I[${name}] Venomous filter chip not found`);
    // K: a checklist bookmark keeps the kept searches
    const bm = await p.evaluate(() => { const f = window.SL_CK_SNAP(); const ok1 = Array.isArray(f.multiQ) && f.multiQ.length === 3; window.SL_MS.clear(); const empty = window.SL_MS.items().length === 0; window.SL_CK_APPLY(f); return ok1 && empty && window.SL_MS.items().length === 3; });
    ok(bm, `K[${name}] a checklist bookmark saves and puts back the 3 kept searches`);
    await p.waitForTimeout(400);
    // F: remove one with its x, Backspace removes the last, Clear removes all
    await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' }));
    await p.click('#sl-ms-chips .sl-ms-chip >> nth=1'); await p.waitForTimeout(500);
    s = await st(p);
    ok(s.chips.join('|') === 'rattlesnake|water snake' && !(await inList(p, '^agkistrodon-piscivorus$')) && /Removed/.test(s.hint), `F[${name}] x on "cottonmouth" removed it (and the Cottonmouth left the list): ${s.chips.join(', ')}`);
    await p.click('#search'); await p.fill('#search', ''); await p.keyboard.press('Backspace'); await p.waitForTimeout(500);
    s = await st(p);
    ok(s.chips.join('|') === 'rattlesnake', `F[${name}] Backspace in the empty box removed the last one: ${s.chips.join(', ')}`);
    // D: several in one go
    await type(p, 'rattlesnake, watersnake or cottonmouth'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    s = await st(p);
    const ws = await p.evaluate(() => [...document.querySelectorAll('#grid .card')].some((c) => /Water Snake$/.test(c.dataset.name) && c.dataset.type !== 'Watersnake' && window.SL_PASSES(c)));
    ok(s.chips.join('|') === 'rattlesnake|watersnake|cottonmouth' || s.chips.join('|') === 'rattlesnake|watersnake|Cottonmouth', `D[${name}] "rattlesnake, watersnake or cottonmouth" + Enter -> 3 chips (${s.chips.join(', ')}), box empty "${s.box}"`);
    ok(ws && await inList(p, '^nerodia-sipedon$'), `D[${name}] "watersnake" (one word) finds the Common Watersnake and the "... Water Snake" snakes too`);
    await p.click('#sl-ms-clear'); await p.waitForTimeout(500);
    s = await st(p);
    ok(s.chips.length === 0 && s.n === all && s.on, `F[${name}] Clear removed them all - the whole list again (${s.n}), still on`);
    await type(p, 'rattlesnake and cottonmouth'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    s = await st(p);
    ok(s.chips.length === 2, `D[${name}] "rattlesnake and cottonmouth" -> 2 chips (${s.chips.join(', ')})`);
    // G: not one exact snake -> options; pick one
    await type(p, 'rattle'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    s = await st(p);
    ok(s.chips.length === 2 && s.box === 'rattle' && s.opts.length >= 3 && /not one exact snake/.test(s.hint), `G[${name}] "rattle" is not kept by itself: options shown (${s.opts.length}: ${s.opts.slice(0, 3).join(' / ')}...)`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/after-${name}-options.png` });
    const pickName = await p.evaluate(() => { const it = [...document.querySelectorAll('#sl-qsug .qs-i:not(.qs-all):not(.qs-pl)')].find((x) => !x.querySelector('[data-qs-rm]')); return it ? it.querySelector('.qs-t').textContent : null; });
    await p.evaluate(() => { const it = [...document.querySelectorAll('#sl-qsug .qs-i:not(.qs-all):not(.qs-pl)')].find((x) => !x.querySelector('[data-qs-rm]')); it.click(); });
    await p.waitForTimeout(600);
    s = await st(p);
    ok(pickName && s.chips.includes(pickName) && s.box === '' && s.chips.length === 3, `G[${name}] picking "${pickName}" kept it as a chip (${s.chips.join(', ')})`);
    // G: "Keep all" from the keyboard (ArrowDown + Enter on the first option)
    await type(p, 'rattle'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    s = await st(p);
    ok(s.chips.includes('rattle') && s.box === '', `J[${name}] ArrowDown + Enter on "Keep all ... rattle" kept the word (${s.chips.join(', ')})`);
    // H: nonsense
    const before = s.chips.length;
    await type(p, 'cottonmuoth'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    s = await st(p);
    const dym = await p.evaluate(() => { const b = document.querySelector('#sl-ms-hint [data-ms-dym]'); return b ? b.textContent : null; });
    ok(s.chips.length === before && /No snake matches/.test(s.hint) && /cottonmouth/i.test(dym || ''), `H[${name}] "cottonmuoth": no dead chip, "No snake matches", offers "${dym}"`);
    await type(p, 'qqxzzv'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    s = await st(p);
    ok(s.chips.length === before && /No snake matches/.test(s.hint), `H[${name}] "qqxzzv": no chip, message "${s.hint.slice(0, 70)}"`);
    await p.fill('#search', ''); await p.waitForTimeout(300);
    // F: turning it off clears back to the normal search
    await p.click('#sl-ms-btn'); await p.waitForTimeout(600);
    s = await st(p);
    ok(!s.on && s.chips.length === 0 && s.n === all && /cleared/.test(s.hint), `F[${name}] turned off: no chips, whole list (${s.n}), "${s.hint}"`);
    await type(p, 'boa'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    s = await st(p);
    ok(s.chips.length === 0 && s.box === 'boa' && s.n > 0 && s.n < all, `F[${name}] off: Enter is the normal search again (no chip, ${s.n} boas)`);
    await p.fill('#search', ''); await p.waitForTimeout(500);
    ok(await p.evaluate(() => localStorage.getItem('sl-multi-q')) === null, `F[${name}] off: nothing left in localStorage`);
    await ctx.close();
  }

  // ---- J: keyboard only + screen-reader labels (desktop) ----
  {
    const { ctx, p } = await open(b, 1366, 900, false);
    await p.focus('#search'); await p.keyboard.press('Tab');
    let f = await p.evaluate(() => document.activeElement && document.activeElement.id);
    // (the clear x may come first when shown; walk until the button)
    for (let i = 0; i < 4 && f !== 'sl-ms-btn'; i++) { await p.keyboard.press('Tab'); f = await p.evaluate(() => document.activeElement && document.activeElement.id); }
    ok(f === 'sl-ms-btn', `J Tab reaches the button`);
    await p.keyboard.press('Space'); await p.waitForTimeout(400);
    let s = await st(p);
    ok(s.on && s.focus === 'search', `J Space turns it on and puts the focus in the box`);
    await p.keyboard.type('boa'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.keyboard.type('Crotalus'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const a = await p.evaluate(() => ({ live: document.getElementById('sl-ms-hint').getAttribute('aria-live'), lab: [...document.querySelectorAll('.sl-ms-chip')].map((c) => c.getAttribute('aria-label')), list: document.getElementById('sl-ms-chips').getAttribute('aria-label'), pressed: document.getElementById('sl-ms-btn').getAttribute('aria-pressed'), nt: [...document.querySelectorAll('.sl-ms-chip .sl-ms-t')].every((x) => x.classList.contains('notranslate') && x.getAttribute('translate') === 'no') }));
    ok(a.live === 'polite' && a.lab.join('|') === 'Remove boa|Remove Crotalus' && a.list && a.pressed === 'true' && a.nt, `J screen readers: aria-live ${a.live}, chips "${a.lab.join('", "')}", list labelled, aria-pressed ${a.pressed}, names notranslate`);
    await p.focus('#sl-ms-chips .sl-ms-chip >> nth=0'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    s = await st(p);
    ok(s.chips.join('|') === 'Crotalus' && /sl-ms-chip/.test(await p.evaluate(() => document.activeElement.className)), `J Enter on a chip removes it and the focus moves to the next chip`);
    await p.click('#search'); await p.keyboard.type('rattle'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    s = await st(p);
    ok(s.opts.length === 0, `J Escape closes the options`);
    await ctx.close();
  }

  // ---- K: dark theme ----
  {
    const { ctx, p } = await open(b, 390, 844, true, { 'snakelist.theme': 'dark', 'sl-open-theme': 'dark' });
    await turnOn(p); await type(p, 'rattlesnake'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await type(p, 'cottonmouth'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('search').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    const c = await p.evaluate(() => {
      const lum = (s) => { const m = s.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
      const bgOf = (e) => { let x = e; while (x) { const b = getComputedStyle(x).backgroundColor; const m = b.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.5)) return b; x = x.parentElement; } return 'rgb(255,255,255)'; };
      const ratio = (e) => { const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
      return { rootDark: !!document.querySelector('.sl-root[data-sl-theme="dark"]'), dark: document.documentElement.getAttribute('data-sl-theme'), btn: ratio(document.getElementById('sl-ms-btn')), chip: ratio(document.querySelector('.sl-ms-chip .sl-ms-t')), hint: ratio(document.getElementById('sl-ms-hint')) };
    });
    ok((c.dark === 'dark' || c.rootDark) && c.btn >= 4.5 && c.chip >= 4.5 && c.hint >= 4.5, `K dark theme: contrast button ${c.btn.toFixed(1)}, chip ${c.chip.toFixed(1)}, line ${c.hint.toFixed(1)} (>= 4.5), theme ${c.dark}`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/after-phone-dark.png` });
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(`multi-search-p30: ${passes} passed, ${fails} failed`);
})();
