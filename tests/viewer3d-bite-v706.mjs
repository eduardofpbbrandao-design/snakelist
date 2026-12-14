// v7.06 (3d-bite): every snake's own teeth and fangs, and its own See bite.
// Part A (offline, after python3 build-site.py): data/dentition.json is valid and every living model carries a dentition
//   ("form|level") that fits its family - vipers rotating front fangs, elapids fixed front fangs, pythons and boas none, the
//   listed rear-fanged genera rear fangs, blind snakes their own one-jaw teeth.
// Part B (browser, needs BASE=http://127.0.0.1:<port> serving the repo): the mouths built in the real viewer -
//   no fang meshes on pythons/boas/colubrids, front fangs on elapids (fixed), rear fangs on the boomslang (under the eye),
//   rotating fangs on vipers (they turn > 60 degrees as the mouth opens), Atractaspis' fang swings out sideways, typhlopid
//   teeth only on the upper jaw; See bite's animation differs by group; the dental view's labels; no page errors.
// Run: node tests/viewer3d-bite-v706.mjs            (part A only)
//      BASE=http://127.0.0.1:9250 node tests/viewer3d-bite-v706.mjs   (A and B)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'species/3d/models.json'), 'utf8')).species;
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dentition.json'), 'utf8'));
// ---------------- A
{
  let bad = [];
  for (const sec of ['family', 'genus', 'species']) for (const [k, r] of Object.entries(D[sec])) { if (!D.types[r.type] || !D.forms[r.form] || !r.refs.length || r.refs.some((x) => !D.refs[x]) || !r.note) bad.push(sec + ':' + k); }
  ok(bad.length === 0, 'data/dentition.json: every rule has a known type, form, note and references (' + bad.slice(0, 5).join(', ') + ')');
  const living = Object.keys(M).filter((id) => !String((M[id].auto || {}).x || '').includes('f'));
  const form = (id) => String(M[id].dent || '').split('|')[0], lv = (id) => String(M[id].dent || '').split('|')[1];
  const none = living.filter((id) => !M[id].dent);
  ok(none.length === 0, living.length + ' living models all carry a dentition (' + none.slice(0, 5).join(', ') + ')');
  const plan = (id) => M[id].plan || (M[id].auto || {}).p;
  const vip = living.filter((id) => (plan(id) === 'viper' || plan(id) === 'pitviper') && !/^atractaspis-/.test(id));
  ok(vip.length > 300 && vip.every((id) => form(id) === 'viper'), vip.length + ' vipers and pit vipers: rotating front fangs (viper)');
  const py = living.filter((id) => plan(id) === 'python');
  ok(py.length > 100 && py.every((id) => /^(python|boa|colubrid)/.test(form(id))), py.length + ' pythons, boas and relatives: no fangs');
  ok(living.filter((id) => /^python-/.test(id)).every((id) => form(id) === 'python') && form('boa-constrictor') === 'boa', 'pythons have premaxillary teeth (python), Boa constrictor not (boa)');
  const el = living.filter((id) => plan(id) === 'elapid' || plan(id) === 'sea');
  ok(el.length > 300 && el.every((id) => /^elapid/.test(form(id))), el.length + ' elapids and sea snakes: fixed front fangs');
  for (const [id, f] of [['crotalus-atrox', 'viper'], ['bitis-gabonica', 'viper'], ['naja-naja', 'elapid'], ['ophiophagus-hannah', 'elapid'], ['dendroaspis-polylepis', 'elapid'], ['naja-nigricollis', 'elapid-spit'], ['hydrophis-platurus', 'elapid'],
    ['dispholidus-typus', 'rear-grooved-eye'], ['boiga-irregularis', 'rear-grooved'], ['rhabdophis-tigrinus', 'rear-plain'], ['python-bivittatus', 'python'], ['morelia-viridis', 'python-long'], ['boa-constrictor', 'boa'],
    ['pantherophis-guttatus', 'colubrid'], ['indotyphlops-braminus', 'typhlopid'], ['rena-dulcis', 'leptotyphlopid'], ['atractaspis-bibronii', 'atractaspis'], ['uropeltis-macrolepis', 'basal'], ['dasypeltis-scabra', 'egg']])
    ok(M[id] && form(id) === f, id + ': ' + f + ' (' + (M[id] && M[id].dent) + ')');
  ok(living.filter((id) => /^(dispholidus|boiga|psammophis|ahaetulla|thelotornis)-/.test(id)).every((id) => /^rear/.test(form(id))), 'rear-fanged genera never get front fangs');
  ok(lv('crotalus-atrox') === 's' && lv('dispholidus-typus') === 'g' && lv('pantherophis-guttatus') === 'f', 'levels recorded (species / genus / family)');
}
// ---------------- B
const BASE = process.env.BASE;
if (!BASE) { console.log('(part B skipped: set BASE=http://127.0.0.1:<port>)'); }
else {
  const require = createRequire(import.meta.url);
  const { chromium } = require('/opt/node22/lib/node_modules/playwright');
  const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const R = {};
  const IDS = ['crotalus-atrox', 'bitis-gabonica', 'naja-naja', 'naja-nigricollis', 'dendroaspis-polylepis', 'dispholidus-typus', 'python-bivittatus', 'boa-constrictor', 'pantherophis-guttatus', 'indotyphlops-braminus', 'atractaspis-bibronii', 'dasypeltis-scabra'];
  for (const id of (process.env.IDS ? process.env.IDS.split(',') : IDS)) {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 720 } }), pg = await ctx.newPage(); pg.setDefaultTimeout(300000);
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await pg.addInitScript(() => { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); window.SL_3D_TEST = true; window.SL_3D_QUALITY = 'low'; });
    await pg.goto(BASE + '/index.html');
    await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel);
    await pg.evaluate((i) => window.SL_3D.panel(i, null, ''), id);
    await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info() && window.__sp3d.extras(), null, { timeout: 300000 });
    R[id] = await pg.evaluate(() => {
      const S = window.__sp3d, mo = S.extras().mouth, V = mo && mo.v706; if (!V) return { none: true };
      const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * 180 / Math.PI;
      const f0 = V.meshes.fang[0];
      mo.set(0.05); const q0 = f0 && f0.quaternion.clone(); mo.set(1); const q1 = f0 && f0.quaternion.clone();
      let side = 0; if (V.side) { mo.set(0.07, { fang: 0, stab: 1, stabSide: 1 }); side = ang(q0, f0.quaternion); mo.set(0.05, { stab: 0 }); }
      const Hl = S.info().F.Hl; let fx = null; if (f0) { f0.updateMatrix(); S.group.updateMatrixWorld(true); const w = S.group.worldToLocal(f0.getWorldPosition(new S.THREE.Vector3())); fx = +(w.sub(S.info().body.spine(0)).length() / Hl).toFixed(3); } if (f0) { /* (the fang's base in the snake's own frame, from the snout tip, in head lengths) */ }
      const btn = [...document.querySelectorAll('.sp3d-b')].find((b) => /^See bite$/.test(b.textContent.trim()));
      btn.click(); const info = S.fx.bite.test.info(); S.fx.bite.test.dental(); S.frame();
      const labs = [...document.querySelectorAll('.sp3d-bite-lab')].map((e) => e.dataset.k), panel = document.querySelector('.sp3d-bite');
      const toggles = panel ? [...panel.querySelectorAll('.sp3d-bite-t')].map((b) => b.textContent) : [];
      const tB = panel && [...panel.querySelectorAll('.sp3d-bite-t')].find((b) => b.textContent === 'Show teeth'); if (tB) tB.click();
      const teethHidden = V.meshes.teeth.every((m) => !m.visible); if (tB) tB.click();
      const link = panel && panel.querySelector('.sp3d-bite-danger'); const href = link && link.getAttribute('href');
      btn.click(); const closed = !document.querySelector('.sp3d-bite') && !S.show;
      return { form: V.form, type: V.type, counts: V.counts, rot: q0 ? +ang(q0, q1).toFixed(1) : 0, side: +side.toFixed(1), fangX: fx, kind: info.kind, phases: info.phases.join(','), labels: labs, toggles, teethHidden, href, closed, Hl };
    });
    R[id].errors = errs;
    console.log(id, JSON.stringify(R[id]));
    await ctx.close();
  }
  await br.close();
  const g = (id) => R[id] || {};
  const noFangs = (id) => g(id).counts && g(id).counts.fang === 0 && g(id).counts.repl === 0;
  for (const id of ['python-bivittatus', 'boa-constrictor', 'pantherophis-guttatus']) if (R[id]) ok(noFangs(id), id + ': no fang meshes at all');
  if (R['python-bivittatus']) ok(g('python-bivittatus').labels.includes('premax') && !g('boa-constrictor').labels.includes('premax'), 'premaxillary teeth: python yes, boa no');
  for (const id of ['crotalus-atrox', 'bitis-gabonica']) if (R[id]) ok(g(id).counts.repl === 4 && g(id).counts.nMax === 0 && g(id).rot > 60, id + ': front fangs rotate ' + g(id).rot + ' degrees as the mouth opens, 2 replacement fangs each side, no other maxillary teeth');
  if (R['bitis-gabonica'] && R['crotalus-atrox']) ok(g('bitis-gabonica').counts.fangLen > g('crotalus-atrox').counts.fangLen, 'Gaboon viper fangs longer for its head than the rattlesnake\'s (' + g('bitis-gabonica').counts.fangLen + ' vs ' + g('crotalus-atrox').counts.fangLen + ' head lengths)');
  for (const id of ['naja-naja', 'naja-nigricollis', 'dendroaspis-polylepis']) if (R[id]) ok(g(id).counts.fang === 2 && g(id).rot < 1 && g(id).counts.nMax === 4 && g(id).counts.xFront != null && g(id).counts.xFront < g(id).counts.xEye && g(id).counts.xRear == null, id + ': fixed front fangs (turn ' + g(id).rot + ' deg), a few small maxillary teeth behind');
  if (R['dispholidus-typus']) ok(/^rear/.test(g('dispholidus-typus').form) && g('dispholidus-typus').counts.xRear < 0.5 && g('dispholidus-typus').counts.groove >= 2 && g('dispholidus-typus').counts.xFront == null && Math.abs(g('dispholidus-typus').counts.xRear - g('dispholidus-typus').counts.xEye) < 0.1, 'boomslang: grooved rear fangs under the eye (fangs at ' + g('dispholidus-typus').counts.xRear + ', eye at ' + g('dispholidus-typus').counts.xEye + ' head lengths from the snout), no front fangs');
  if (R['atractaspis-bibronii']) ok(g('atractaspis-bibronii').side > 40, 'Atractaspis: the fang swings out sideways (' + g('atractaspis-bibronii').side + ' deg)');
  if (R['indotyphlops-braminus']) ok(g('indotyphlops-braminus').counts.nDen === 0 && g('indotyphlops-braminus').counts.nMax > 0 && g('indotyphlops-braminus').kind === 'blind', 'blind snake: teeth on the upper jaw only, no strike');
  if (R['dasypeltis-scabra']) ok(g('dasypeltis-scabra').counts.nMax <= 4 && g('dasypeltis-scabra').kind === 'egg', 'egg-eater: only a few tiny teeth');
  const kinds = new Set(Object.values(R).map((r) => r.phases)); ok(kinds.size >= 6, kinds.size + ' different bite animations among ' + Object.keys(R).length + ' snakes');
  ok(Object.values(R).every((r) => r.labels && r.labels.length >= 4 && r.labels.includes('quadrate')), 'dental view labels in every one (quadrate, teeth rows...)');
  ok(Object.values(R).every((r) => r.teethHidden), '"Show teeth" hides the teeth');
  ok(Object.entries(R).every(([id, r]) => (r.toggles.some((t) => /fangs/.test(t))) === ['viper', 'atractaspis'].includes(r.form) || (r.toggles.some((t) => /fangs/.test(t)) && /^(elapid|rear)/.test(r.form)) || (!r.toggles.some((t) => /fangs/.test(t)) && !/^(viper|atractaspis|elapid|rear)/.test(r.form))), '"Show fangs" only where there are fangs');
  ok(Object.values(R).every((r) => /#danger$/.test(r.href || '')), 'links to Danger to humans (#danger)');
  ok(Object.values(R).every((r) => r.closed), 'See bite closes again (panel gone, show stopped)');
  ok(Object.values(R).every((r) => !r.errors.length), 'no page errors (' + Object.entries(R).filter(([, r]) => r.errors.length).map(([id, r]) => id + ': ' + r.errors[0]).join('; ') + ')');
}
console.log(fails ? fails + ' FAILED' : 'all passed');
