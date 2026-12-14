# 3D accuracy v7.06 (anatomy, eyes, pits, scales, horns, hoods, movement checked against sources)

Helper "3d-accuracy", worktree branch `worktree-agent-ab489250e44aa0a91`, based on 0fc2f3ed0 (v7.05).
Status: **TESTED - NOT DEPLOYED** (not pushed, no version bump). Teeth, fangs, the mouth and See Bite belong to
the "3d-bite" helper and were not touched; the tongue is part of the mouth code and was left alone.

Eduardo's request: "I WANT SCIENTIFICALLY ACCURATE 3D SNAKES, NOT GENERIC MODELS THAT SIMPLY LOOK LIKE SNAKES."

## What "verified" means here (honest counts)

* SnakeList has 4,273 3D entries: 4,104 living species with a model and 169 fossils without one.
* **44 species are now "reviewed"** (21 in v7.05 + 23 in v7.06). For each, the model was rendered (full body,
  head, eye) and compared with the SnakeList reference photo (licence in `data/3d-review.json`) and the sources
  listed there, and an accuracy record (`acc`) says what the model shows for eyes, pits, head scales, scales,
  body, pattern, habitat and movement, with a confidence level.
* **All other living species (about 4,060) are still "approximate"**: their models come from family/genus rules.
  v7.06 tightened those rules (pits, pupils, hoods, keeling, sidewinding, rattling - below) and an offline test
  checks them on every model, but the colours and patterns of those species have **not** been checked one by one.

## Classification

| Component | Class | Reason (one line) |
|---|---|---|
| Heat pits (all 4,104 models) | **REBUILD (rule)** | one pit viper had no loreal pit (Cryptelytrops honsonensis); the rule now gives a loreal pit to every Crotalinae genus and to no other snake; labial pits only on pythons/boas that have them |
| Cobra hood (all models) | **REBUILD (rule)** | hood and raised hood pose only for Naja, Ophiophagus, Hemachatus, Aspidelaps, Pseudohaje; Walterinnesia had a raised hood ("rarely rears up or produces a hood") |
| Horns (12 species) | **POLISH** | horned species without horns: rhinoceros viper (nasal), horned adder, many-horned adder, Persian/Field's/spider-tailed horned vipers, horned bush viper, Mexican horned pit vipers (3), Lataste's viper (nose horn), rhinoceros ratsnake |
| Eyes: iris / pupil (10 species) | **POLISH** | Azemiops round black eye -> vertical pupil, yellowish iris; king cobra dark -> golden; eastern brown blackish with orange ring; coastal taipan orange -> hazel; green mamba olive with golden rim; reticulated python yellow -> orange; common krait pink -> black; two coral snakes pale -> black |
| Eyes on top of the head | **POLISH** | green anaconda (eyes and nostrils on top, for breathing while submerged); Peringuey's adder (eyes on top of the head) |
| Scales keeled vs smooth (4 species) | **POLISH** | boomslang and Tropidechis were smooth (both keeled); Azemiops (2 species) were keeled (smooth) |
| Arboreal poses (3 mambas) | **POLISH** | eastern, western and Jameson's green mambas lay on the ground; now on branches |
| Western hognose snout | **POLISH** | upturned rostral sharpened (the visible change is small) |
| Sidewinding (6 species) | **NEW** | Slither on Cerastes (4), Peringuey's adder and the sidewinder (Crotalus cerastes) is now sidewinding: lifted body waves, static ground contacts, sideways travel; before they did lateral undulation |
| Rectilinear creeping (13 heavy species) | **POLISH** | puff adder, Gaboon/rhinoceros vipers, boas, big pythons, anacondas now creep straight instead of undulating |
| Rattle (every model with a rattle) | **NEW** | idle rattling: tail raised and shaken every 10-20 s; only Crotalus/Sistrurus have a rattle |
| One-finger touch orbit test | **FIX (test)** | the viewer was correct (a real touch drag on a 390 px phone rotates the view); the test read the camera angle synchronously while the camera follows on the next frames |
| 3D review table | **POLISH** | `acc` record per reviewed species; `tools/3d_review.py` validates it and lists confidence |
| Naja naja, Boa constrictor, Morelia viridis, corn snake, sea snakes, blind snake, Uropeltis, Ahaetulla, rattlesnakes, Russell's viper, saw-scaled viper, Bothrops asper, ball python, Mojave rattlesnake, coral snakes' rings | **KEEP** | checked beside the reference photo and sources: already correct in the aspects listed in the review table |

## What changed and why (references)

All corrections are in one marked block in `species/3d/viewer.js` (`// ===== v7.06 ACCURACY` ... `end v7.06 ACCURACY`,
`v706Acc()`), which runs last on the finished profile, so earlier tables are untouched. Each species fix carries its
source in `V706_SPECIES[id].src`.

* **Pits.** Crotalinae (pit vipers) have a loreal pit between eye and nostril; Viperinae and Azemiopinae do not
  (Wikipedia: Crotalinae; Azemiops). Boa and Eunectes lack labial pits; pythons, Corallus, Epicrates, Morelia have
  them (already correct, now tested).
* **Hood.** Only true cobras and their relatives spread a hood. Walterinnesia: "rarely rear up or produce a hood"
  (Wikipedia: Walterinnesia).
* **Horns.** Wikipedia pages: Bitis nasicornis, Bitis caudalis, Bitis cornuta, Pseudocerastes, Atheris ceratophora,
  Ophryacus, Vipera latastei, Rhinoceros ratsnake.
* **Eyes.** Wikipedia: Azemiops feae (vertical pupils), King cobra (golden iris), Eastern brown snake (blackish iris
  with an orange ring), Coastal taipan (light brown iris), Dendroaspis angusticeps (olive-green iris, golden rim),
  Green anaconda (eyes and nostrils on top of the head), Bitis peringueyi (eyes on top of the head), Common krait;
  SnakeList reference photos for the reticulated python and the coral snakes.
* **Keels.** Wikipedia: Boomslang ("strongly keeled"), Tropidechis (keeled), Reptile Database: Azemiops (smooth).
* **Tree pose.** Wikipedia: Dendroaspis angusticeps ("primarily arboreal ... seldom settles on the ground"),
  Dendroaspis viridis.
* **Sidewinding.** Species list from Wikipedia (Cerastes, Bitis peringueyi, Crotalus cerastes). Gait modelled as a
  travelling wave with lifted segments and static contacts (Marvi et al. 2014, Science 346: 224-229, sidewinding on sand).
* **Rectilinear.** Lissmann 1950 (J. Exp. Biol. 26: 368-379); Marvi, Bridges & Hu 2013 (J. R. Soc. Interface 10: 20130188); Wikipedia: Puff adder ("rectilinear").
* **Rattle.** Wikipedia: Rattlesnake (the tail is raised and the rattle shaken very fast, tens of times a second).

## Evidence

`docs/evidence/3dacc-v706/` (JPEG, each under 400 KB): BEFORE and AFTER sheets (full body, head, eye, scene,
reference photo with credit), movement strips (sidewinding, rectilinear, rattling), phone controls.

| Sheet | What it shows |
|---|---|
| 01-rattlesnake-eyelash-viper.jpg | western diamondback, eyelash viper: reference photo, BEFORE and AFTER (scene, side, head, eye, 3/4) - kept |
| 02-hoods-cobras.jpg | Indian cobra (hood kept), king cobra (golden iris), desert black snake (hood removed) |
| 03-tree-snakes.jpg | boomslang (keeled), green tree python, vine snake, green mamba (now on a branch, olive iris) |
| 04-boa-corn-sea-snakes.jpg | boa (no labial pits), corn snake, sea krait, yellow-bellied sea snake - kept |
| 05-blind-snake-burrowers.jpg | Brahminy blind snake, western hognose (upturned snout), Uropeltis |
| 06-horns.jpg | 7 of the 12 species that gained horns |
| 07-eyes.jpg | Azemiops, coastal taipan, eastern brown, common krait, reticulated python, 2 coral snakes |
| 08-pits-keels-eye-placement.jpg | Cryptelytrops (pit added), Tropidechis (keeled), anaconda and Peringuey's adder (eyes on top) |
| 09-movement-sidewinding.jpg | sidewinder, horned viper, Peringuey's adder: BEFORE lateral undulation, AFTER sidewinding |
| 10-movement-rectilinear-rattle.jpg | puff adder BEFORE/AFTER (rectilinear), western diamondback rattle and Slither |
| 11-movement-unchanged.jpg | cobra, sea krait, green tree python: movement checked and kept |
| 12-phone-touch-orbit.jpg | 390 px phone, before/after a real one-finger touch drag |


## Performance (software GL in the test container, relative numbers only)

Rendered at 900x860 with SwiftShader (software GL) on a shared, heavily loaded container, so times are only rough.
34 species measured before (v7.05 base) and after (this branch):

| | before (median) | after (median) |
|---|---|---|
| triangles | 257,197 | 257,323 |
| draw calls | 50 | 50 |
| median frame time (ms, software GL) | 133 | 117 |
| time to full detail (ms) | 17,566 | 23,110 |

* Geometry is unchanged except where something was added: a horn adds 126 triangles and 1 draw call per horn
  (e.g. rhinoceros viper 242,088 -> 242,340 triangles, 35 -> 37 calls); the green mamba's branch adds 37,548
  triangles and 3 calls (it is now in a tree scene); Walterinnesia +5,648 triangles (ground scenery replaces the hood pose).
* The time to full detail moved both ways by up to 3x for unchanged species (king cobra 60 s -> 14 s; corn snake
  15 s -> 47 s), i.e. it follows the container's load from other jobs, not the code. The new code adds no textures
  and no per-frame work except while sidewinding or rattling (a 720-point pose per frame, as Slither already did).


## Tests

Run one at a time against this branch served on 127.0.0.1:9255 (base v7.05 on :9256 for comparisons), 14 Dec 2026.

| Test | Result |
|---|---|
| tests/viewer3d-acc-v706.mjs (new, offline: pupils, pits, keels, paddles, hoods, sidewinders, rattles, horns both ways, tree poses, review table) | all passed |
| tests/viewer3d-acc-v706.js (new, browser: real touch orbit on a 390 px phone, synthetic touch orbit, sidewinding lift and static contacts, Slither back home, no sidewinding for the western diamondback, rattle raises the tail, hood only on the cobra, no page errors) | 15/15 passed |
| tests/viewer3d-v705-snakes.mjs | all passed |
| tests/viewer3d-morph.mjs | all passed |
| tests/viewer3d.js | 47 passed, 0 failed; "one-finger touch orbits" now passes (it failed on v7.05). The last check ("renders on demand only ... hidden tab") was not reached: the smooth-snake page never fired "load" after the close-zoom check (also with a 180 s timeout). The same hang happens on the v7.05 base when sections 9, 6, 7 are run alone, so it is an environment problem, not this change; one full v7.05 run did reach and pass it. |
| tests/viewer3d-realism.js | 46 passed, exit 0 |
| tests/viewer3d-stages.js | 13 passed, exit 0 |
| tests/viewer3d-scene.js | 18 passed, exit 0 |
| tests/map-3d-mode.js | first run 3 phone failures (3D landscape not drawn within 150 s, load average 12); re-run 64 passed, 0 failed. It does not use the files changed here. |


## Limits (honest)

* Only 44 species are checked one by one; the rest rely on rules.
* Juvenile colours, sexual dimorphism and geographic colour forms are not modelled (one adult form per species).
* Pseudocerastes persicus is plain dark brown in the model; real animals show darker blotches on grey-brown.
* Azemiops: the pale head marks are not drawn exactly.
* Cerastes horns vary (some individuals have none); the model always shows them.
* Sidewinding is idealised: no tracks in the sand, a fixed wave, and the body returns home when stopped.
* The rattle is shown slower than in life (17 shakes a second drawn; real rattling is faster - tens of shakes a second, faster when warm - more than a screen can show).
* The tongue is left to the mouth code (3d-bite helper).
* Burrowers (blind snakes, Uropeltis, Rena) are shown on the surface; burrowing is not animated, and the eye spots of
  thread snakes are too faint to see.
* The eyelash viper's supraciliary scales are drawn as a few spikes, not a fringe.
* The hognose upturn and the anaconda eye placement changes are small on screen.
* The horned adder (Bitis caudalis) model is orange-red; its reference photo shows a greyer, blotched animal. Not changed (it is not one of the reviewed species).
* The rattling tail rises about 1.5 body radii; real rattlesnakes often hold the rattle higher.

## Merge notes (shared lines touched)

* `species/3d/viewer.js`
  * new marked block `// ===== v7.06 ACCURACY` ... `// ===== end v7.06 ACCURACY =====` right after `end v7.05 SNAKES`
    (`V706_CROTALINAE`, `V706_SIDEWIND`, `V706_RECTI`, `V706_SPECIES`, `v706NoHood`, `v706Branch`, `v706Acc`).
  * `mountOne`: the `P = ...` line now wraps `v706Acc(v705Snake(...), opts.id, opts.profile)`.
  * horn sizes: the nasal and supraocular `hh = F.W(x) * ...` lines multiply by `(H.hornK || 1)` (default unchanged).
  * `_internals` export adds `v706Acc, V706_CROTALINAE, V706_SIDEWIND, V706_RECTI, V706_SPECIES`.
* `species/3d/extras.js` (no mouth/teeth/tongue/bite code touched)
  * `startSlither`: `stout` also true for `P.loco === 'rectilinear'`; one line hands `P.loco === 'sidewind'` to `startSidewind`.
  * `stepSlither` first line, `parkSlither` condition, `stopSlither` soft branch: handle `slither.side`.
  * new marked blocks: sidewinding (`sidePose`, `startSidewind`, `stepSidewind`) before `stepSlither`; the rattle (`rattleStep`) after `idleStep`.
  * `idleStep` calls `rattleStep(t)` before the low-quality return; `idleSetup`/`idleStop` reset `idle.rat`;
    the `moving`/`lightOnly` flags include `idle.rat.on`; `fx.rattleNow()` and `fx.sidewinding` added (tests).
* `tests/viewer3d.js`: the "one-finger touch orbits" check is split in two evaluates with a 600 ms wait between
  them (the camera follows the drag target on later frames). The pass condition is unchanged.
* `tools/3d_review.py`: validates the `acc` record, adds `reviewed_confidence` to the summary and confidence/eyes/pits/
  scales/habitat columns to `tools/3d-review.md`.
* `data/3d-review.json`: `acc` for the 21 v7.05 species, 23 newly reviewed species, aspects `pits`, `habitat`,
  `movement`, `head-scales`, `acc_about`. `species/3d/models.json` regenerated by `build-site.py` (review copied in).
* `build-site.py` also re-dated the 23 newly reviewed species pages (dateModified only); those pages,
  `data/page-dates.json` and the four date-only files were restored, so the next build will re-date them.
* New files: `tests/viewer3d-acc-v706.mjs` (offline rules), `tests/viewer3d-acc-v706.js` (browser),
  `tools/3d_render_acc.js` (renders), `tools/3d_acc_sheet.py` (sheets), `docs/evidence/3dacc-v706/`.

