// H11 (5 Dec 2026): morphology by family and genus, checked on the viewer's own profile code (no browser needed).
// Run: node tests/viewer3d-morph.mjs
//  - heat pits only where the genus has them (pythons but Aspidites; Corallus, Epicrates, Chilabothrus, Sanzinia), none in
//    Boa, anacondas, sand boas, dwarf boas, file snakes, sunbeam snakes; loreal pits in every pit viper and in no true viper;
//  - pupils: vertical in vipers, pythons, boas and the night colubrids, round in most colubrids, elapids and sea snakes,
//    horizontal keyholes in vine snakes, none in blind snakes;
//  - group templates: mud snakes, file snakes, sunbeam snakes, African file snakes; heads wider than the neck in vipers,
//    pythons and boas, hardly in blind snakes; sea snakes' paddle tails; cobras' hoods; rattles;
//  - tree snakes in trees: arboreal genera that had no pose of their own now rest on a branch;
//  - iridescence where the genus is known for it;
//  - the realism pass on by default (the viewer's realismOn outside a browser).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const V = await import(path.join(ROOT, 'species/3d/viewer.js'));
const I = V._internals, M = JSON.parse(fs.readFileSync(path.join(ROOT, 'species/3d/models.json'), 'utf8')).species;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const prof = (id) => I.realism(I.normProfile(I.autoProfile(I.realLook(I.withLook(M[id], id), id)), id), id);
const geo = (P) => { const F = I.makeBodyFns(P, 'medium'); let jw = 0, jx = 0; for (let x = 0; x < F.Hl * 1.1; x += F.Hl / 50) if (F.W(x) > jw) { jw = F.W(x); jx = x; } let nw = 1e9; for (let x = jx; x < F.Hl * 2.5; x += F.Hl / 50) nw = Math.min(nw, F.W(x)); return { headNeck: jw / nw, F }; };
ok(V.realismOn() === true, 'the realism pass is on by default');
const all = Object.keys(M).filter((id) => !String((M[id].auto || {}).x || '').includes('f'));
const P = {}; for (const id of all) P[id] = prof(id);
const g = (id) => id.split('-')[0];
// pits
const pitBad = all.filter((id) => P[id].plan === 'python' && (P[id].head.pits === 'labial') !== I.LABIAL_PITS.has(g(id)));
ok(pitBad.length === 0, 'labial pits exactly in the pitted python and boa genera (' + pitBad.slice(0, 5).join(', ') + ')');
for (const id of ['boa-constrictor', 'eunectes-murinus', 'eryx-johnii', 'tropidophis-melanurus', 'acrochordus-javanicus', 'xenopeltis-unicolor', 'aspidites-melanocephalus']) if (P[id]) ok(!P[id].head.pits, id + ': no heat pits');
for (const id of ['python-regius', 'morelia-viridis', 'corallus-caninus', 'epicrates-cenchria', 'sanzinia-madagascariensis']) if (P[id]) ok(P[id].head.pits === 'labial', id + ': labial heat pits');
const pv = all.filter((id) => P[id].plan === 'pitviper'), tv = all.filter((id) => P[id].plan === 'viper');
ok(pv.every((id) => P[id].head.pits === 'loreal'), 'every pit viper has its loreal pit (' + pv.length + ')');
ok(tv.every((id) => P[id].head.pits !== 'loreal'), 'no true viper has a loreal pit (' + tv.length + ')');
// pupils
const pu = (id) => P[id] && P[id].head.pupil;
ok(pv.concat(tv).filter((id) => g(id) !== 'causus' && g(id) !== 'azemiops').every((id) => pu(id) === 'slit'), 'vipers: vertical pupils (night adders and Fea\'s viper excepted)');
ok(all.filter((id) => g(id) === 'causus').every((id) => pu(id) === 'round'), 'night adders (Causus): round pupils');
ok(all.filter((id) => P[id].plan === 'sea').every((id) => pu(id) === 'round'), 'sea snakes: round pupils');
ok(all.filter((id) => P[id].plan === 'blind').every((id) => pu(id) === 'none'), 'blind snakes: no pupil');
ok(['ahaetulla-prasina', 'ahaetulla-nasuta'].every((id) => pu(id) === 'hslit'), 'vine snakes: horizontal keyhole pupils');
ok(['pantherophis-guttatus', 'thamnophis-sirtalis', 'naja-naja', 'dendroaspis-polylepis', 'leioheterodon-madagascariensis'].every((id) => pu(id) === 'round'), 'rat, garter, cobra, mamba, Madagascar hognose: round pupils');
ok(['boiga-dendrophila', 'python-regius', 'boa-constrictor', 'homalopsis-buccata', 'lycodon-aulicus'].every((id) => pu(id) === 'slit'), 'cat snake, ball python, boa, mud snake, wolf snake: vertical pupils');
// groups and shapes
const grp = { 'homalopsis-buccata': 'mud', 'cerberus-schneiderii': 'mud', 'acrochordus-javanicus': 'file', 'xenopeltis-unicolor': 'sandboa', 'loxocemus-bicolor': 'sandboa', 'leioheterodon-madagascariensis': 'hognose', 'boa-constrictor': 'boa', 'python-regius': 'python', 'crotalus-atrox': 'rattlesnake', 'naja-naja': 'cobra', 'hydrophis-platurus': 'sea', 'indotyphlops-braminus': 'blind' };
for (const [id, k] of Object.entries(grp)) if (P[id]) ok(P[id].realism === k, id + ': group ' + k + ' (' + P[id].realism + ')');
for (const id of ['crotalus-atrox', 'bitis-gabonica', 'trimeresurus-macrops']) ok(geo(P[id]).headNeck >= 1.7, id + ': broad viper head on a thin neck (' + geo(P[id]).headNeck.toFixed(2) + 'x the neck)');
for (const id of ['python-regius', 'boa-constrictor']) ok(geo(P[id]).headNeck >= 1.3, id + ': head distinct from the neck (' + geo(P[id]).headNeck.toFixed(2) + ')');
for (const id of ['naja-naja', 'acrochordus-javanicus', 'indotyphlops-braminus']) ok(geo(P[id]).headNeck <= 1.2, id + ': head hardly wider than the neck (' + geo(P[id]).headNeck.toFixed(2) + ')');
ok(P['acrochordus-javanicus'].scales.kind === 'juxta' && P['acrochordus-javanicus'].body.tailFlat > 0.5 && P['acrochordus-javanicus'].pose.kind === 'wave', 'file snake: granular skin, flattened tail, lying stretched out');
ok(all.filter((id) => P[id].plan === 'sea').every((id) => P[id].body.paddle), 'every sea snake has a paddle tail');
ok(['naja-naja', 'ophiophagus-hannah'].every((id) => P[id].body.hood), 'cobras have their hood');
ok(all.filter((id) => g(id) === 'crotalus' || g(id) === 'sistrurus').every((id) => P[id].tail && P[id].tail.rattle), 'every rattlesnake has a rattle');
ok(['mehelya-capensis', 'gonionotophis-brussauxi', 'limaformosa-crossi'].filter((id) => P[id]).every((id) => P[id].body.ridge >= 0.05 && P[id].body.tri > 0.5), 'African file snakes: triangular body with a raised spine');
// trees
const arb = all.filter((id) => ['boiga', 'philothamnus', 'trimeresurus', 'craspedocephalus', 'leptophis', 'chrysopelea', 'gonyosoma', 'dispholidus'].includes(g(id)));
const onGround = arb.filter((id) => !['branch', 'drape'].includes(P[id].pose.kind));
ok(onGround.length === 0, 'arboreal genera rest in a tree (' + arb.length + ' species; on the ground: ' + onGround.slice(0, 5).join(', ') + ')');
// sheen
ok(P['xenopeltis-hainanensis'].scales.iridescence >= 0.9 && P['epicrates-cenchria'].scales.iridescence >= 0.6, 'sunbeam snakes and rainbow boas are iridescent');
ok(!(P['pantherophis-guttatus'].scales.iridescence > 0), 'a corn snake is not');
console.log(fails ? fails + ' failed' : 'all passed');
