// Run: python3 tools/build_danger.py && python3 build-site.py, serve the repo with UTF-8 headers, then
//   PORT=<port> node tests/danger-v706.js
// v7.06 "Danger to humans" (docs/quality/danger-v706.md):
//  - data/danger.json has an entry for every species card, each with a category, the rule that produced it and a non-empty why
//  - EVERY species page has the #danger section with one category badge and a non-empty, species-specific explanation
//  - Eduardo's four examples get the right category and text (Burmese Python, Inland Taipan, Green Tree Python, Boomslang),
//    plus Corn Snake and a blind snake; medically significant species carry WHO's first aid ("In an emergency")
//  - no danger section says "harmless" on its own (only "not ... harmless"), none says "aggressive", none says a snake is safe
//    to handle
//  - the key facts link to #danger; the app's species box links to the page's #danger
//  - phones 390 / 320 and a computer: no sideways scrolling, badge fully on screen; dark mode keeps readable contrast
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const PORT = process.env.PORT || 9245, BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };
const SKIP = ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const LABELS = ['Medically significant venom', 'Can cause injury', 'Generally low risk', 'Insufficient information', 'Extinct'];
const strip = h => h.replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, ' ').replace(/&ndash;/g, '-').replace(/&rsquo;|&#x27;|&#39;/g, "'")
  .replace(/&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const EX = {
  'burmese-python-python-bivittatus': ['Can cause injury', [/not venomous/i, /constriction/i, /never .completely harmless./i]],
  'inland-taipan-oxyuranus-microlepidotus': ['Medically significant venom', [/life-threatening envenoming/i, /shy/i, /urgent emergency care/i]],
  'green-tree-python-morelia-viridis': ['Can cause injury', [/not venomous/i, /teeth/i, /puncture wounds/i]],
  'boomslang-dispholidus-typus': ['Medically significant venom', [/rear-fanged/i, /does not make a snake harmless/i, /bleeding/i]],
  'corn-snake-pantherophis-guttatus': ['Generally low risk', [/non-venomous/i, /can bite/i]],
  'brahminy-blindsnake-indotyphlops-braminus': ['Generally low risk', [/burrowing/i]],
};

function dangerSection(html) {
  const i = html.indexOf('id="danger"');
  if (i < 0) return null;
  const s = html.lastIndexOf('<section', i), e = html.indexOf('</section>', i);
  return html.slice(s, e);
}

(async () => {
  // ---------- 1. data/danger.json covers every card ----------
  const D = JSON.parse(fs.readFileSync('data/danger.json', 'utf8'));
  const app = fs.readFileSync('snakelist-synced.html', 'utf8');
  const ids = [...app.matchAll(/<div class="card" data-id="([^"]+)"/g)].map(m => m[1]);
  const miss = ids.filter(id => !D.species[id]);
  ok(ids.length > 4000 && !miss.length, 'data/danger.json has all ' + ids.length + ' species cards' + (miss.length ? ' - missing ' + miss.slice(0, 5) : ''));
  const bad = Object.entries(D.species).filter(([k, v]) => !D._categories[v.cat] || !D._rules[v.rule] || !(v.why || '').trim() || (v.basis && !D._rules[v.basis]));
  ok(!bad.length, 'every entry has a known category, a known rule and a non-empty why' + (bad.length ? ' - ' + bad.slice(0, 5).map(x => x[0]) : ''));
  const srcBad = Object.entries(D.species).filter(([k, v]) => (v.src || []).some(s => !s.startsWith('acct:') && !D._sources[s]));
  ok(!srcBad.length, 'every source key is in _sources or the species account' + (srcBad.length ? ' - ' + srcBad.slice(0, 5).map(x => x[0]) : ''));
  const c = D._counts.categories;
  console.log('     counts:', JSON.stringify(c));

  // ---------- 2. every species page has the section ----------
  const files = fs.readdirSync('species').filter(f => f.endsWith('.html') && f !== 'index.html' && f !== 'photo-credits.html');
  let pages = 0; const noSec = [], noCat = [], noWhy = [], harmless = [], aggressive = [], safeHandle = [], noKf = [];
  for (const f of files) {
    const html = fs.readFileSync(path.join('species', f), 'utf8');
    if (html.slice(0, 700).includes('http-equiv="refresh"') || !html.includes('sp-fg')) continue;
    pages++;
    const sec = dangerSection(html);
    if (!sec) { noSec.push(f); continue; }
    const badge = (sec.match(/<span class="dg-badge dg-b-[a-z]+">([^<]+)<\/span>/) || [])[1];
    if (!badge || !LABELS.includes(badge)) noCat.push(f);
    const why = strip((sec.match(/<p class="dg-why">([\s\S]*?)<\/p>/) || [])[1] || '');
    if (why.length < 40) noWhy.push(f);
    const t = strip(sec);
    for (const m of t.matchAll(/harmless/gi)) {
      const before = t.slice(Math.max(0, m.index - 70), m.index);
      if (!/\b(not|never|no)\b|n't/i.test(before)) { harmless.push(f + ': ...' + before.slice(-40) + 'harmless'); break; }
    }
    if (/aggressi/i.test(t)) aggressive.push(f);
    if (/safe to handle/i.test(t) && !/no wild snake is safe to handle/i.test(t)) safeHandle.push(f);
    if (badge !== 'Extinct' && !/href="#danger"/.test(html.replace(sec, ''))) noKf.push(f);
  }
  ok(pages >= 4200 && !noSec.length, pages + ' species pages, every one has the #danger section' + (noSec.length ? ' - missing on ' + noSec.length + ': ' + noSec.slice(0, 5) : ''));
  ok(!noCat.length, 'every danger section has one category badge (' + LABELS.join(' / ') + ')' + (noCat.length ? ' - ' + noCat.slice(0, 5) : ''));
  ok(!noWhy.length, 'every danger section has a non-empty explanation of why' + (noWhy.length ? ' - ' + noWhy.slice(0, 5) : ''));
  ok(!harmless.length, 'no danger section says "harmless" on its own' + (harmless.length ? ' - ' + harmless.slice(0, 3) : ''));
  ok(!aggressive.length, 'no danger section calls a snake aggressive' + (aggressive.length ? ' - ' + aggressive.slice(0, 5) : ''));
  ok(!safeHandle.length, 'no danger section says a snake is safe to handle' + (safeHandle.length ? ' - ' + safeHandle.slice(0, 5) : ''));
  ok(!noKf.length, 'every living species page links to #danger from its key facts' + (noKf.length ? ' - ' + noKf.length + ': ' + noKf.slice(0, 5) : ''));

  // ---------- 3. the examples ----------
  for (const [f, [cat, rx]] of Object.entries(EX)) {
    const sec = dangerSection(fs.readFileSync('species/' + f + '.html', 'utf8')) || '';
    const badge = (sec.match(/<span class="dg-badge dg-b-[a-z]+">([^<]+)<\/span>/) || [])[1];
    const why = strip((sec.match(/<p class="dg-why">([\s\S]*?)<\/p>/) || [])[1] || '');
    const missRx = rx.filter(r => !r.test(why));
    ok(badge === cat && !missRx.length, f + ': ' + badge + (missRx.length ? ' - explanation lacks ' + missRx.join(', ') : ' - explanation names its reasons'));
    const em = /class="dg-em"/.test(sec);
    ok(cat === 'Medically significant venom' ? em && /tourniquet/.test(sec) && /emergency number/.test(sec) : !em, f + ': ' + (cat === 'Medically significant venom' ? 'has' : 'no') + ' "In an emergency" first-aid box');
    ok(['Venom', 'Medical significance', 'Defensive behaviour', 'Bite and teeth', 'Why this category', 'Precautions'].every(h => sec.includes('<dt>' + h + '</dt>')), f + ': venom, medical significance, defensive behaviour, bite and teeth, why, precautions rows');
  }
  // the other well-known species: right category (hand-written, checked against their sources)
  const want = { 'ophiophagus-hannah': 'medical', 'dendroaspis-polylepis': 'medical', 'oxyuranus-scutellatus': 'medical', 'bitis-gabonica': 'medical', 'crotalus-atrox': 'medical',
    'pseudonaja-textilis': 'medical', 'daboia-russelii': 'medical', 'echis-carinatus': 'medical', 'bungarus-caeruleus': 'medical', 'bitis-arietans': 'medical', 'bothrops-asper': 'medical',
    'malayopython-reticulatus': 'injury', 'eunectes-murinus': 'injury', 'boa-constrictor': 'injury', 'python-regius': 'low', 'natrix-natrix': 'low', 'vipera-berus': 'medical',
    'crotalus-scutulatus': 'medical', 'thelotornis-capensis': 'medical', 'heterodon-nasicus': 'injury', 'titanoboa-cerrejonensis': 'extinct' };
  const wrong = Object.entries(want).filter(([k, v]) => (D.species[k] || {}).cat !== v);
  ok(!wrong.length, Object.keys(want).length + ' well-known species have the expected category' + (wrong.length ? ' - ' + wrong.map(([k, v]) => k + '=' + (D.species[k] || {}).cat + ' (want ' + v + ')') : ''));
  // venomous is not the same as dangerous, non-venomous not the same as harmless: each category has venomous AND non-venomous members where it should
  const vc = {}; Object.values(D.species).forEach(v => { const k = v.cat + ':' + (/^Venomous/.test(v.venom || '') ? 'v' : 'n'); vc[k] = (vc[k] || 0) + 1; });
  ok(vc['injury:n'] > 0 && vc['injury:v'] > 0 && vc['unknown:v'] > 0 && vc['unknown:n'] > 0 && vc['medical:v'] > 0, 'categories are not just venomous / non-venomous: ' + JSON.stringify(vc));

  // ---------- 4. browser: layout, dark mode, the app's species box ----------
  const b = await chromium.launch();
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = x => (x /= 255) <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  for (const vp of [{ w: 1366, h: 900 }, { w: 390, h: 844, m: 1 }, { w: 320, h: 640, m: 1 }]) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, colorScheme: scheme });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
      await ctx.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {} });
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
      for (const f of ['burmese-python-python-bivittatus', 'inland-taipan-oxyuranus-microlepidotus', 'boomslang-dispholidus-typus']) {
        await p.goto(BASE + 'species/' + f + '.html', { waitUntil: 'load' }); await p.waitForTimeout(250);
        await p.click('a[href="#danger"]').catch(() => {}); await p.waitForTimeout(300);
        const r = await p.evaluate(() => {
          const s = document.getElementById('danger'), bd = s && s.querySelector('.dg-badge'), why = s && s.querySelector('.dg-why');
          const bg = el => { while (el) { const c = getComputedStyle(el).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; el = el.parentElement; } return 'rgb(255,255,255)'; };
          const br = bd.getBoundingClientRect();
          return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, top: s.getBoundingClientRect().top, bl: br.left, brr: br.right,
            whyC: getComputedStyle(why).color, whyBg: bg(why), bdC: getComputedStyle(bd).color, bdBg: bg(bd) };
        });
        const tag = vp.w + ' ' + scheme + ' ' + f.split('-').slice(-2).join(' ');
        ok(r.sw <= r.cw + 1 && r.bl >= 0 && r.brr <= r.cw + 1, tag + ': no sideways scrolling (' + r.sw + '/' + r.cw + '), badge on screen');
        ok(r.top < vp.h && r.top > -5, tag + ': the key-facts link jumps to #danger (top ' + Math.round(r.top) + ')');
        ok(contrast(r.whyC, r.whyBg) >= 4.5 && contrast(r.bdC, r.bdBg) >= 4.5, tag + ': text contrast ' + contrast(r.whyC, r.whyBg).toFixed(1) + ', badge ' + contrast(r.bdC, r.bdBg).toFixed(1));
      }
      ok(!errs.length, vp.w + ' ' + scheme + ': no page errors' + (errs.length ? ' - ' + errs.slice(0, 2) : ''));
      await ctx.close();
    }
  }
  // the app's species box (built index.html)
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    await ctx.addInitScript(SKIP => { SKIP.forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
    const p = await ctx.newPage();
    await p.goto(BASE + (process.env.PAGE || 'index.html'), { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }).catch(() => {});
    const href = await p.evaluate(() => { const f = window.SL_MAP_SPECIES_INFO; if (!f || !f('morelia-viridis')) return null; const a = document.querySelector('.sp-info-dg a.sl-dg-why'); return a && a.getAttribute('href'); /* v7.06 pages2: the Danger to humans row, Read why link */ });
    ok(/^(https:\/\/snakelist\.com\/)?species\/green-tree-python-morelia-viridis(\.html)?#danger$/.test(href || ''), "the app's species box links to the page's Danger to humans section: " + href);
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
