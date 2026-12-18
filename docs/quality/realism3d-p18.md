# 3D realism p18 (12 species against their reference photos; cobra hoods, Gaboon, boa, honest model note)

Helper "realism3d", 18 Dec 2026, worktree branch based on b014798ff (v7.10). Status: **TESTED - NOT DEPLOYED** (no push, no
version bump). Eduardo: "MAKE ALL 3D SNAKES MORE REALISTIC AND ACCURATE... representative models, no false claims."

## Classification (12 species, each rendered at 1366x768 with the same five cameras and put beside its SnakeList photo)

| Species / component | Class | Reason (one line) |
|---|---|---|
| True cobras' hood (all 33 Naja models; Indian cobra shown) | **REBUILD (rule)** | spread hood was ~2.1 head widths and strongly cupped, so from the front/behind it read as a thick neck; photo: ~3 head widths |
| Indian cobra spectacle mark | **POLISH** | the bridge joining the two ocelli ran in front of them; in the photo (and by definition) it curves behind them |
| Gaboon Viper pattern + body | **REDESIGN** | 17 short cream blotches as wide as the back read as a ladder of rungs; photo: ~11 narrow, long buff blotches with dark hourglasses between; body fatter than the photo |
| Boa Constrictor pattern | **REDESIGN** | 22 narrow dark bars on tan read as a banded kingsnake; photo: pale ovals over the back between saddles that flare dark on the flanks, reddish-brown centres, darker tail saddles |
| 3D model note ("Scientifically reviewed model" / "Approximate model") | **SIMPLIFY (wording)** | "scientifically reviewed" claimed more than was done (one photo + listed sources; one representative individual) |
| Western diamondback, black mamba, green tree python, Burmese python, corn snake, California kingsnake, grass snake, yellow-bellied sea snake, brahminy blind snake | **KEEP** | beside their photos: proportions (body L/D, tail share, head/neck), scale rows, pupils, colours and pattern placement already match (table below); v7.05/v7.06 fixed these; changing them would be change for its own sake |

Measured proportions of the 12 (viewer's own profile code; `L/D` = length over maximum body width):

| species | plan | L/D | tail | head/body width | scale rows | pupil |
|---|---|---|---|---|---|---|
| Crotalus atrox | rattlesnake | 20.3 | 0.075 | 1.02 | 27 | slit |
| Bitis gabonica | viper | 8.7 -> **10.8** | 0.065 | 0.90 -> 1.12 (head size kept) | 37 | slit |
| Naja naja | cobra | 43.9 | 0.16 | 0.95; hood **2.14 -> 3.26** head widths | 21 | round |
| Dendroaspis polylepis | mamba | 65.3 | 0.20 | 0.93 | 23 | round |
| Morelia viridis | python | 31.9 | 0.17 | 0.81 | 50 | slit |
| Python bivittatus | python | 21.2 | 0.12 | 0.49 | 65 | slit |
| Boa constrictor | boa | 15.9 | 0.12 | 0.48 | 75 | slit |
| Pantherophis guttatus | colubrine | 35.6 | 0.15 | 0.86 | 27 | round |
| Lampropeltis californiae | colubrine | 31.8 | 0.13 | 0.70 | 23 | round |
| Natrix natrix | natricine | 30.8 | 0.19 | 0.67 | 19 | round |
| Hydrophis platurus | sea (paddle tail) | 34.8 | 0.11 | 0.82 | 47 | round |
| Indotyphlops braminus | blind | 38.0 | 0.022 | 0.98 (no distinct head) | 20 | none (eye spot) |

## Where the code is

`species/3d/viewer.js`, one marked block `// ===== p18 REALISM ... ===== end p18 REALISM =====` right after the v7.06 ACCURACY
block: `P18_NAJA_HOOD`, `P18_SPECIES` (per-species fixes, each with the photo it was checked against), `p18Real()`, the final
pass on the finished profile. Shared lines touched (surgical):
* `mountOne`: the `P = ...` line now wraps `p18Real(v706Acc(...))`.
* `makeBodyFns`: returns `hoodCup` (from optional `body.hood.cup`); the head/neck skin's `cupF` reads it (default 0.45, so
  every hood without `cup` is unchanged).
* `habChipSync` (v7.05 3d-scene habitat + model note): the note text.
* `_internals` export adds `p18Real`, `P18_NAJA_HOOD`.

## Items

### 1. Cobra hood (rule for all Naja) - TESTED - NOT DEPLOYED
* Problem: in the raised pose the Indian cobra's hood was barely wider than the head from the front (before: 01-naja-naja.jpg,
  front view) and the spectacle mark was a small patch.
* Root cause: `HOODED.naja` (tools/auto_models.py) spreads the neck to 2.7x its width, but the neck is only 0.83 of the body and
  the spread is 85% in the pose, so the hood peaked at 2.1 head widths; the H11 cup (edges curving forward by 0.45 of the
  hood's half-width) narrowed it further in projection.
* Change: Naja hoods `w` 2.7 -> 4.2, `cup` 0.45 -> 0.2 -> peak 3.26 head widths (photo: about 3). The hood marks are laid in
  angle round the body, so spectacles/monocles scale with the hood. King cobra (narrow long hood), Hemachatus, Aspidelaps,
  Pseudohaje unchanged (tested). Indian cobra: the spectacle's bridge now curves behind the ocelli.
* Evidence: docs/evidence/realism3d-p18/01-naja-naja.jpg (front + top rows), 13-after-app-desktop-1366-cobra.jpg (real app).

### 2. Gaboon Viper - TESTED - NOT DEPLOYED
* Problem: a ladder of 17 wide cream rungs; much fatter than in the photo (02-bitis-gabonica.jpg).
* Root cause: the generated `rect` blotch was wide across (wid 0.15) and short along the body, at a spacing of only ~0.45 body
  widths; v7.05 made the head big by making the whole body broad.
* Change (photo: Marius Burger, CC0): 11 narrow long buff (#b89a62) blotches, dark yellow-edged hourglasses between, flank
  marks at the same count; body 1:8.7 -> 1:10.8 (still the stoutest of the 12) with the head kept at its absolute size
  (head now 1.12 of the body width; the v7.05 >= 0.82 rule still passes). Colours are taken from the photo.

### 3. Boa Constrictor - TESTED - NOT DEPLOYED
* Problem: dark thin bars on a tan ground; reads as a banded kingsnake (03-boa-constrictor.jpg; the photo is the app's hidden
  CC BY-SA reference by Gustavo Sandres, credited on the sheet).
* Change: 15 saddles (was 22), `hourglass2` (narrow over the spine, wide on the flanks) with reddish-brown centres, dark flank
  blotches between them, darker orange-brown tail saddles with black edges. The side view now shows the pale dorsal ovals
  of the photo. Honest limit: the pale ground still renders a little lighter and creamier than the photo's grey-beige.

### 4. Model note wording - TESTED - NOT DEPLOYED
* "Scientifically reviewed model" -> **"Representative model · checked against photos"**; "Approximate model" ->
  **"Representative model · approximate"**. Checked on a phone (390, species page: 14-after-species-page-390-boa-note.jpg;
  320, app: 15-after-app-phone-320-gaboon-note.jpg): 280 px wide, inside the stage. On the desktop app panel the note is not
  displayed (0x0, unchanged existing layout). The "About this model and its sources" text on species pages already says
  "It is not a scan of a real snake, and individual snakes vary" - left as is.

## Performance (draw calls / triangles of one rendered frame, 1366x768, medium tier, software GL)

| species | calls before -> after | triangles before -> after |
|---|---|---|
| Naja naja | 35 -> 35 | 309,134 -> 308,266 |
| Bitis gabonica | 67 -> 67 | 256,602 -> 255,040 |
| Boa constrictor | 51 -> 51 | 228,324 -> 228,324 |
| the other 9 | identical | identical |

Parameter-only changes: no new meshes, textures or materials. (One after-batch showed more geometries for the kingsnake, grass
snake and sea snake; their profiles are byte-identical (test) and a re-measurement gave exactly the before numbers - the
habitat had loaded extra scenery in that run.)

## Tests (run one at a time)
* NEW tests/realism3d-p18.js: 22/22 PASS (hood 33 Naja 2.6-3.8 head widths, other hooded genera unchanged, bridge, Gaboon,
  boa, the other 9 of the dozen + 313 sampled models unchanged, wording).
* tests/viewer3d-v705-snakes.mjs: all passed. tests/viewer3d-acc-v706.mjs: all passed. tests/viewer3d-morph.mjs: all passed.
* tests/viewer3d-acc-v706.js (browser: touch orbit, sidewinding, rattle, hood only on cobras): all passed.
* tests/viewer3d-bite-v706.mjs (See bite, browser): all passed.
* tests/viewer3d.js: 47 checks PASS, then **page.goto timeout** on `smooth-snake-coronella-austriaca.html#real` (reduced-motion
  step). **Pre-existing**: the same failure at the same step with the base viewer.js (b014798ff) on this machine; the page
  itself loads in 2.4 s in a separate run.
* Not run (time): viewer3d-realism.js, viewer3d-scene.js, viewer3d-stages.js, viewer3d-v679.js, anatomy-explorer.js.
* `python3 build-site.py`: no generated output changed (viewer.js is served as is).

## Unfinished / honest limits
* Only 3 of the 12 species changed visibly (plus all 33 Naja hoods); the other 9 were judged KEEP after comparing with their
  photos - they were already reviewed in v7.05/v7.06. "ALL 3D SNAKES" (4,104 models) are not re-checked one by one.
* Not done: resting-coil posture (the cobra's ground coil is a regular spiral), blind snake head highlights, boa ground tone.
* Reference photos for boa, kingsnake and grass snake are the app's hidden CC BY-SA photos (shown in the evidence with credit).
