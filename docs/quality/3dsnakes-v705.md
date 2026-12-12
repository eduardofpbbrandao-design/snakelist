# 3D snakes v7.05 (the snakes themselves: body plans, heads, tails, colours, patterns, review system)

Helper "3d-snakes", worktree branch, based on 71080a0f3 (v7.04). Not deployed. The 3D scene / UI / controls / habitats /
lighting belong to the "3d-scene" helper and were not touched.

## Classification

| Component | Class | Reason (one line) |
|---|---|---|
| Western Diamond-backed Rattlesnake model | **REDESIGN** | small rounded head on a 1:20 tube; black-and-white rings ran 6% of the length onto the full-girth body; warm pinkish-brown, not dusty grey |
| Rattlesnake tail rings (all 60 Crotalus/Sistrurus, hand + generated) | **REBUILD (rule)** | tail band layers started before the vent in every rattlesnake profile |
| Ground viper head-body relationship (99 vipers, 237 pit vipers) | **POLISH (rule)** | stout vipers' heads were 0.6-0.7 of the body width (Gaboon, puff adder); neck now ~half the head width |
| Gaboon Viper | **REDESIGN** | head was a small rounded loaf on a neck a third of its width; real head is huge, flat, leaf-shaped |
| Sand boas (21 species) | **REDESIGN (rule)** | a stout sand boa had a slender snake's head - half the body width on a long tapering neck |
| Blind snakes (478) | **POLISH (rule)** | one build for all three families; thread snakes now much thinner; eye spots smaller and fainter |
| Sea snakes (76) | **POLISH (rule)** | one shape for all: sea kraits now round in section, Aipysurus/Emydocephalus stout, microcephalic Hydrophis small-headed |
| Tree vipers (prehensile, draped) | **POLISH (rule)** | slimmer than ground vipers (1:27 minimum), Tropidolaemus excepted |
| Burmese Python colours | **POLISH** | blotch fill was near-black so the black rims and giraffe pattern were lost |
| Texas Coral Snake | **POLISH** | black neck ring touched red directly (every black ring is yellow-bordered); red rings now black-flecked |
| Slender-necked Sea Snake | **REDESIGN** | generated model was black all over; its photo shows black rings on a pale body |
| Plastic look (all non-iridescent snakes) | **POLISH (rule)** | clear-coat strength lowered (keeled snakes most); iridescent and blind snakes keep their sheen |
| 3D review system | **NEW** | `data/3d-review.json` + `tools/3d_review.py` + `P.review` in the viewer: honest per-species status |
| Corn snake, milk snake, grass snake, adder, mambas, taipan, rough green snake, rainbow boa, king/monocled cobra, GTP, emerald tree boa, vine snakes, yellow-bellied sea snake | **KEEP** | checked beside their account text and reference photos (review-keep-1/2.jpg): already recognisable; only the shared rules (viper head, coat) reach them |

## Where the code is

* `species/3d/viewer.js`: one marked block `// ===== v7.05 SNAKES ... ===== end v7.05 SNAKES =====` just before `mountOne`
  (`V705_GROUP` family/ecomorph rules, `V705_SPECIES` reviewed-species corrections, `v705Snake()` the final pass).
  It runs last, on the finished profile (after `normProfile` and `realism`), so earlier tables (HEAD_SET, SPECIES_LOOK,
  REAL...) are untouched. Values are final ones: head.w = head width / body width, head.len = head length / total length.
* Shared lines touched (surgical): `mountOne` (the `P = ...` line now wraps `v705Snake(...)`), `makeBodyFns` (rattle tail
  outline reads optional `B.rtMid` / `B.rtEnd`, defaults unchanged), `_internals` export (adds `v705Snake`),
  and `minEl` in the `mountOne` controls options (camera floor). The bigger rattlesnake head made `dFit*0.6` smaller than
  `Hl*4`, so the two `sstep` edges swapped and the camera could orbit to 2 degrees. The far edge is now kept beyond the
  near edge. The result is the same as before for every model where the edges were already in order.
* `tools/auto_models.py`: `apply_review_705()` at the end of `build()` copies status / checked / limits from
  `data/3d-review.json` into the profile (`review`) of each reviewed species. Nothing else in the generator changed.
* `data/3d-review.json` (new, hand-edited): per reviewed species - status, date, checked aspects, notes (what was found /
  changed), limits, sources (SnakeList account + its cited sources + the reference photo with licence).
* `tools/3d_review.py` (new): validates the table, writes the summary counts, and `tools/3d-review.md`.
* For the 3d-scene helper: every built profile now has `P.review = { status: 'reviewed' | 'approximate', ... }` (reviewed
  ones also `checked`, `limits`, `date`), available wherever the viewer has `P` (e.g. `window.__sp3d.P.review`) if a UI
  slot is wanted. No UI was added by this helper.

## Items

### 1. Western Diamond-backed Rattlesnake (known issue from docs/evidence/video-v704/3d-model-check.jpg)
* Problem: small rounded head, thick tube body, coon-tail rings as thick as the body and too long, warm pink-brown.
* Root cause: hand profile body 1:20 with head 0.86 of body width; tail `band`/`tint` layers t 0.862-0.995 while the tail
  (vent) starts at t 0.925; rattle tail outline ended at 0.36 of vent width.
* Change: body 1:23 (head and neck keep their real size), head 1.02 of body width, length:width 1.12, neck 0.46 of head,
  broader blunter snout; dusty grey-brown ground with stronger dark speckling (account: "speckled with dark spots, giving a
  dusty look"), darker diamonds with paler centres and a thin cream edge; rings only on the tail (vent to rattle), 5 rings,
  wider tail at the rattle, 8 segments.
* Evidence: `docs/evidence/3dsnakes-v705/rattlesnake-wdb-before-after.jpg` (side / top / head, with the CC BY-SA reference),
  `phone-390-wdb-before-after.jpg` (scene view at phone width).
* Status: TESTED - NOT DEPLOYED. Limits: diamonds still more regular than in life; the head is still slightly smooth-domed
  in side view.

### 2. Family / ecomorph rules (reach ~1,000 "approximate" species automatically)
* Ground vipers: head >= 0.85 of body width when the body is stouter than 1:20; neck clamped to 0.42-0.52 of head width;
  head length kept >= 0.95-1.08 of its width. Distribution over 99 vipers: head/body 10th percentile 0.63 -> 0.85.
* Rattlesnakes (60): every tail band/tint layer starts at the vent; dorsal blotches end at the vent.
* Sand boas (21): head 0.62 of body, neck 0.94 of head, blunt snout, small high eyes.
* Blind snakes (478): Leptotyphlopidae (14 genera) 1:62; Anomalepididae and Afrotyphlops 1:32; eye spots <= 0.036.
* Sea snakes (76): Laticauda round (xs 1.0, 1:36); Aipysurus/Emydocephalus 1:24; 9 microcephalic Hydrophis small head,
  thin forebody, widest at 0.7 of the length.
* Tree vipers: >= 1:27 (except Tropidolaemus).
* Clear coat: `coatK` <= 0.62 (<= 0.5 keeled) for every snake without iridescence > 0.25.
* Evidence: `sand-boa-blind-snake-before-after.jpg`, `sea-snakes-tree-viper-before-after.jpg`, `gaboon-viper-before-after.jpg`.
* Status: TESTED - NOT DEPLOYED (offline test over all 4,104 living models + renders of examples).

### 3. Species corrections
* Gaboon Viper: head 0.9 of the very thick body, length:width 0.95, flatter crown, broad blunt snout (was 0.62, rounded).
* Burmese Python: mid-brown blotch fill (#665333) with a black rim on golden tan, less gloss - the rims now read in renders.
* Texas Coral Snake: narrow yellow ring after the black neck ring; ~1/3 of red scales black-flecked.
* Brahminy Blind Snake: eye spot smaller and fainter.
* Slender-necked Sea Snake: black head + black rings on pale grey-yellow (approximate: photo only, no account).
* Evidence: `burmese-python-coral-before-after.jpg`, `desktop-1366-bitis-gabonica-before-after.jpg`,
  `desktop-1366-crotalus-atrox-before-after.jpg`, `shared-rules-viper-coat-before-after.jpg` (adder head rule + the lower
  clear coat on corn snake, grass snake, black mamba, king cobra: KEEP models stay as they were, a little less wet),
  `review-keep-1.jpg`, `review-keep-2.jpg` (the KEEP species beside their reference photos).

### 4. Review system
* `data/3d-review.json`: 23 entries - 21 **reviewed** (every species on the requested list, 21 species, each with sources and limits), 2
  **approximate** with notes (Eyelash Viper: no SnakeList account yet, photo only; Slender-necked Sea Snake: photo only).
* Summary (tools/3d_review.py): 4,273 models = **21 reviewed**, **4,083 approximate**, 169 fossils (no model shown).
* Honest: "reviewed" means compared with the account text and reference photo at normal viewing size in this pass; for
  14 of them the result was KEEP (no change). Sources were not re-researched beyond the accounts' cited sources and the
  licensed photos; no measured specimens were used.

## Tests
* `node tests/viewer3d-v705-snakes.mjs` (new, offline, all 4,104 living models): **all passed** (24 checks). On the base
  viewer it cannot run (no v705Snake) - expected.
* `node tests/viewer3d-morph.mjs`: **all passed** (51) - unchanged.
* `python3 tools/3d_review.py`: table valid.
* Browser tests (PAGE=index.html, port 9227): `tests/viewer3d-realism.js` 46 PASS / 0 FAIL; `tests/viewer3d.js`
  46 PASS / 1 FAIL ("one-finger touch orbits"). The base commit 71080a0f3 gives the same FAIL, so it was already there.
  The first run on this branch also failed "cannot orbit below 8 degrees" (el 2.0 degrees). That was the `minEl` edge swap above; it passes after the fix.
* Offline: `tests/viewer3d-v705-snakes.mjs` 24 PASS; `tests/viewer3d-morph.mjs` all passed.
* Renders: `tools/3d_render_views.js` (headless, software GL) for 26 species before (base viewer, served from a copy)
  and after; no page errors in any run.

## Performance
Same geometry and textures: before/after per species (software GL, shared CPU, so timings are noisy):
crotalus-atrox 172,286 -> 172,278 triangles, 35 -> 36 draw calls (rattle has 8 segments, was 7), textures 18 -> 17;
bitis-gabonica 257,682 -> 256,602 tris; python-bivittatus 277,168 = ; micrurus-tener 243,220 = ; eryx 192,874 -> 192,970.
No new textures or materials; the pass itself is a few object copies per model.

## Unfinished / uncertain
* Species not reviewed one by one are approximations (4,083). The rules improve groups, not individual species.
* Not done: per-species juvenile / geographic colour variants; keeled vs smooth scale normal maps were left as they were
  (already per group/genus); idle motion (tongue, breathing) not changed - already present and not judged broken.
* Eyelash Viper still reads heavy in the draped pose; its colour morph is one of many.
* Rattlesnake head in side view is still a little domed; Gaboon head still slightly rounded in profile.
* Texas coral snake: the first red ring (before the band layer starts) has no flecks.
