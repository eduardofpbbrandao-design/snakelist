// v7.06 (3D accuracy): anatomy rules checked on the viewer's own profile code for every living model (no browser needed).
// Run: node tests/viewer3d-acc-v706.mjs   (after python3 build-site.py, for the review entries)
// The browser half (one-finger touch orbit with real touch events, sidewinding, the rattle, hood) is tests/viewer3d-acc-v706.js.
//  - pupils per group: vertical in vipers (not night adders), pythons and boas, Boiga and the other night-hunting colubrid
//    genera, the Australian elapids that have them; round in the other elapids, sea snakes and most colubrids; horizontal
//    keyhole in the vine snakes (Ahaetulla, Oxybelis...); none in blind snakes (eye spots under the scales);
//  - heat pits only where present: the loreal pit in every pit viper and nowhere else; labial pits only in pythons and the
//    boa genera that have them (not Boa, Eunectes, sand boas);
//  - keeled vs smooth for the reference genera; sea snakes' tails flat (paddle); a hood (and the raised hood pose) only on
//    cobras; sidewinding only for the sidewinders; a rattle shake only for rattlesnakes; horns only on the horned species.
// The lists below are written out from the sources (not imported from the viewer), so the test checks the viewer.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const V = await import(path.join(ROOT, 'species/3d/viewer.js'));
const I = V._internals, M = JSON.parse(fs.readFileSync(path.join(ROOT, 'species/3d/models.json'), 'utf8')).species;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const prof = (id) => I.v706Acc(I.v705Snake(I.realism(I.normProfile(I.autoProfile(I.realLook(I.withLook(M[id], id), id)), id), id), id, M[id]), id, M[id]);
const all = Object.keys(M).filter((id) => !String((M[id].auto || {}).x || '').includes('f'));
const P = {}; for (const id of all) P[id] = prof(id);
const gen = (id) => id.split('-')[0], set = (s) => new Set(s.split(' '));
const bad = (ids, f) => ids.filter((id) => !f(P[id], id));
const show = (l) => l.length + (l.length ? ' (' + l.slice(0, 6).join(', ') + ')' : '');
// ---- pupils
const vip = all.filter((id) => P[id].plan === 'viper' || P[id].plan === 'pitviper');
let b = bad(vip, (p, id) => (gen(id) === 'causus' ? p.head.pupil === 'round' : p.head.pupil === 'slit'));
ok(vip.length > 380 && b.length === 0, vip.length + ' vipers: vertical pupils (round only in the night adders, Causus); wrong: ' + show(b));
const boid = all.filter((id) => ['python', 'boa'].includes(P[id].realism));
b = bad(boid, (p) => p.head.pupil === 'slit'); ok(boid.length > 90 && b.length === 0, boid.length + ' pythons and boas: vertical pupils; wrong: ' + show(b));
const NIGHT = set('boiga toxicodryas dipsadoboa telescopus crotaphopeltis leptodeira imantodes dipsas sibon hypsiglena trimorphodon lycodon dasypeltis boaedon lycophidion acanthophis suta denisonia hoplocephalus cryptophis');
b = bad(all.filter((id) => NIGHT.has(gen(id))), (p) => p.head.pupil === 'slit'); ok(b.length === 0, 'night-hunting colubrids, house/wolf snakes, death adders etc.: vertical pupils; wrong: ' + show(b));
const ROUNDEL = all.filter((id) => P[id].plan === 'elapid' && !NIGHT.has(gen(id)) && !['paroplocephalus'].includes(gen(id)));
b = bad(ROUNDEL, (p) => p.head.pupil === 'round'); ok(ROUNDEL.length > 250 && b.length === 0, ROUNDEL.length + ' other elapids (cobras, mambas, kraits, coral snakes, taipans...): round pupils; wrong: ' + show(b));
b = bad(all.filter((id) => P[id].plan === 'sea'), (p) => p.head.pupil === 'round'); ok(b.length === 0, 'sea snakes: round pupils; wrong: ' + show(b));
const HSLIT = set('ahaetulla oxybelis thelotornis');
b = bad(all.filter((id) => HSLIT.has(gen(id))), (p) => p.head.pupil === 'hslit'); ok(b.length === 0, 'vine snakes (Ahaetulla, Oxybelis, Thelotornis): horizontal keyhole pupils; wrong: ' + show(b));
b = all.filter((id) => P[id].head.pupil === 'hslit' && !set('ahaetulla oxybelis thelotornis dryophiops xenoxybelis').has(gen(id))); ok(b.length === 0, 'no horizontal pupil anywhere else: ' + show(b));
for (const id of ['pantherophis-guttatus', 'natrix-natrix', 'thamnophis-sirtalis', 'dispholidus-typus', 'coluber-constrictor']) if (P[id]) ok(P[id].head.pupil === 'round', id + ': round pupil');
b = bad(all.filter((id) => P[id].plan === 'blind'), (p) => p.head.pupil === 'none'); ok(b.length === 0, 'blind snakes: no pupil (eye spots under the head scales); wrong: ' + show(b));
ok(P['azemiops-feae'].head.pupil === 'slit' && P['azemiops-kharini'].head.pupil === 'slit', "Fea's vipers: vertical pupils (Wikipedia: 'yellowish eyes with vertical pupils')");
// ---- heat pits
const CROT = set('agkistrodon atropoides bothriechis bothrocophias bothrops calloselasma cerrophidion craspedocephalus crotalus cryptelytrops deinagkistrodon garthius gloydius hypnale lachesis metlapilcoatlus mixcoatlus ophryacus ovophis popeia porthidium protobothrops sistrurus trimeresurus tropidolaemus');
b = bad(all, (p, id) => (p.head.pits === 'loreal') === CROT.has(gen(id))); ok(b.length === 0, 'loreal pit in every pit viper and in no other snake; wrong: ' + show(b));
const LAB = set('australiasis python malayopython morelia simalia liasis antaresia apodora leiopython bothrochilus nyctophilopython corallus epicrates chilabothrus sanzinia');
b = bad(all, (p, id) => (p.head.pits === 'labial') === LAB.has(gen(id))); ok(b.length === 0, 'labial pits in pythons (not Aspidites) and Corallus/Epicrates/Chilabothrus/Sanzinia only; wrong: ' + show(b));
for (const id of ['boa-constrictor', 'eunectes-murinus', 'aspidites-ramsayi', 'vipera-berus', 'bitis-arietans', 'naja-naja', 'pantherophis-guttatus']) if (P[id]) ok(!P[id].head.pits, id + ': no heat pits');
for (const id of ['morelia-viridis', 'python-regius', 'corallus-caninus']) ok(P[id].head.pits === 'labial', id + ': labial pits');
for (const id of ['crotalus-atrox', 'bothriechis-schlegelii', 'cryptelytrops-honsonensis']) ok(P[id].head.pits === 'loreal', id + ': loreal pit');
// ---- keels
const keeled = ['crotalus-atrox', 'natrix-natrix', 'thamnophis-sirtalis', 'vipera-berus', 'bitis-arietans', 'echis-carinatus', 'heterodon-nasicus', 'dispholidus-typus', 'tropidechis-carinatus', 'hemachatus-haemachatus', 'bothrops-asper', 'agkistrodon-piscivorus'];
const smooth = ['dendroaspis-polylepis', 'micrurus-fulvius', 'python-regius', 'morelia-viridis', 'boa-constrictor', 'naja-naja', 'oxyuranus-scutellatus', 'lampropeltis-triangulum', 'ahaetulla-prasina', 'azemiops-feae', 'laticauda-colubrina', 'indotyphlops-braminus'];
b = keeled.filter((id) => !(P[id].scales.keel >= 0.5)); ok(b.length === 0, 'keeled scales where the species has them (' + keeled.length + '); wrong: ' + show(b));
b = smooth.filter((id) => P[id].scales.keel > 0.05); ok(b.length === 0, 'smooth scales where the species has them (' + smooth.length + '); wrong: ' + show(b));
b = all.filter((id) => ['python'].includes(P[id].realism) && P[id].scales.keel > 0.05); ok(b.length === 0, 'every python smooth-scaled: ' + show(b));
// ---- sea snakes
const sea = all.filter((id) => P[id].plan === 'sea');
b = bad(sea, (p) => { if (!p.body.paddle) return false; const F = I.makeBodyFns(p, 'medium'); return F.XS(F.L * 0.97) < F.XS(F.L * 0.5) * 0.6; });
ok(sea.length > 70 && b.length === 0, sea.length + ' sea snakes: flat paddle tail (flattened side to side); wrong: ' + show(b));
// ---- hood, raised pose, locomotion, horns
const HOOD = set('naja ophiophagus hemachatus aspidelaps pseudohaje');
b = all.filter((id) => P[id].body.hood && !HOOD.has(gen(id))); ok(b.length === 0, 'a hood only on cobras (Naja, Ophiophagus, Hemachatus, Aspidelaps, Pseudohaje); others: ' + show(b));
b = all.filter((id) => P[id].pose && P[id].pose.kind === 'raised' && !HOOD.has(gen(id))); ok(b.length === 0, 'the raised hood display only on cobras: ' + show(b));
ok(!P['walterinnesia-aegyptia'].body.hood && P['naja-naja'].body.hood && P['ophiophagus-hannah'].body.hood, "desert black snake has no hood (it 'rarely rears up or produces a hood'); Indian and king cobras do");
const SW = new Set(['cerastes-cerastes', 'cerastes-vipera', 'cerastes-gasperettii', 'cerastes-boehmei', 'bitis-peringueyi', 'crotalus-cerastes']);
b = all.filter((id) => (P[id].loco === 'sidewind') !== SW.has(id) && M[id]); ok(b.length === 0 && all.filter((id) => P[id].loco === 'sidewind').length >= 4, 'sidewinding only for Cerastes, Peringuey\'s adder and the sidewinder: ' + show(b));
b = all.filter((id) => P[id].tail && P[id].tail.rattle && !['crotalus', 'sistrurus'].includes(gen(id))); ok(b.length === 0, 'a rattle only on Crotalus and Sistrurus: ' + show(b));
const HORNED = new Set(['bitis-gabonica', 'bitis-nasicornis', 'bitis-caudalis', 'bitis-cornuta', 'cerastes-cerastes', 'crotalus-cerastes', 'vipera-ammodytes', 'vipera-latastei', 'bothriechis-schlegelii', 'pseudocerastes-persicus', 'pseudocerastes-fieldi', 'pseudocerastes-urarachnoides', 'atheris-ceratophora', 'ophryacus-undulatus', 'ophryacus-sphenophrys', 'ophryacus-smaragdinus', 'erpeton-tentaculatum', 'langaha-madagascariensis', 'gonyosoma-boulengeri']);
b = all.filter((id) => P[id].head.horns && !HORNED.has(id)); ok(b.length === 0, 'horns/appendages only on species documented with them: ' + show(b));
b = [...HORNED].filter((id) => P[id] && !P[id].head.horns); ok(b.length === 0, 'every documented horned species has its horns: ' + show(b));
ok(P['bitis-arietans'].head.horns == null && P['cerastes-vipera'].head.horns == null, 'puff adder and Sahara sand viper: no horns');
// ---- tree snakes on branches, Peringuey's adder on sand with eyes on top
for (const id of ['morelia-viridis', 'corallus-caninus', 'bothriechis-schlegelii', 'ahaetulla-prasina', 'dispholidus-typus', 'dendroaspis-angusticeps']) ok(P[id].pose && ['branch', 'drape'].includes(P[id].pose.kind), id + ': in a tree (' + (P[id].pose && P[id].pose.kind) + ')');
ok(P['bitis-peringueyi'].scene.kind === 'sand' && P['bitis-peringueyi'].head.eyeA <= 36, "Peringuey's adder: dune sand, eyes on top of the head");
// ---- the review table (data/3d-review.json -> models.json review)
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/3d-review.json'), 'utf8'));
const rv = Object.keys(R.species).filter((k) => R.species[k].status === 'reviewed');
ok(rv.length >= 41, rv.length + ' species reviewed one by one');
b = rv.filter((id) => { const a = R.species[id].acc; return !a || !a.eyes || !a.pits || !a.scales || !a.body || !a.habitat || !a.confidence || !(a.refs && a.refs.length); });
ok(b.length === 0, 'every reviewed species has the v7.06 accuracy record (eyes, pits, scales, body, habitat, refs, confidence): ' + show(b));
b = rv.filter((id) => P[id] && P[id].review.status !== 'reviewed'); ok(b.length === 0, 'reviewed species carry "reviewed" in the viewer: ' + show(b));
console.log(fails ? fails + ' FAILED' : 'all passed');
