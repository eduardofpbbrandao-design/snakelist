# Camera tab: AI snake identification (camera-ai-p24, 24-25 Dec 2026)

Eduardo, 24 Dec (verbatim): "Make snakelist use AI in the camera tab to identify snakes."

Status: **TESTED - NOT DEPLOYED** (worktree branch, not pushed, no version bump).

## What was there, and why it did not feel like AI

| Component | Class | Finding |
|---|---|---|
| On-device recogniser (`data/camid2`, TensorFlow.js graph model, EfficientNetV2 backbone + 3,007-species head, 16 MB) | KEEP (it is the AI) | It works and it runs on the device, but **from the photo alone it is weak**: right first guess 11.6%, right snake in the top 5 32.6% (172 new photos, table below). |
| Flow: "1. Where are you?" then "2. Photo" | REBUILD | **A photo without GPS data got no answer at all**: the tab said "This photo doesn't say where it was taken - tell SnakeList where you are above" and waited. Most shared / gallery / screenshot photos have no GPS, so for most people the camera never identified anything until they also gave a location. Nothing on the tab said "AI". (before shots `before-*-2-photo-no-location.jpg`) |
| Place weighting (country + state hard filter, iNaturalist sightings near the spot) | POLISH | Already the strongest part: with a place the right first guess goes from 11.6% to 47%. The nearby-sightings weight was a fixed push up / push down; a smooth "how often it is seen there" weight is measurably better (47% -> 54%). |
| Not-a-snake | NEW | There was no way to say "this is not a snake": a cat got five snake names with percentages. |
| Confidence words | POLISH | "High confidence" was shown at >= 50%; with a place those guesses were right only 66% of the time, from the photo alone 60%. |
| Results (photo, names, venom warning, meters, Mark seen, Try another photo) | KEEP | Kept; names now open the species page, scientific names `translate="no"`. |

### How the recogniser was trained (as far as the repository says)
The code comment says "EfficientNetV2 + a head trained on ~90,000 iNaturalist research-grade snake photos". There is no training script or data list in the repository or its history (the model first appears in the squashed launch commit of 28 Nov 2026). To keep the test photos out of anything it could have been trained on, **every test photo was uploaded to iNaturalist after 28 Nov 2026** (`created_d1=2026-11-29`).

## Evaluation set
- **172 snake photos, 79 species** in the recogniser's class list: research-grade iNaturalist observations, photo licence CC0 or CC BY only, uploaded 29 Nov - 24 Dec 2026, at most 3 per species and one per observer. 45 most-observed species of that period + 35 randomly picked less common ones (US 45, India 19, Australia 15, Taiwan 10, South Africa 8, Costa Rica 8, ... 39 countries). iNaturalist "large" (1024 px) images, like a phone photo shrunk.
- **60 non-snake photos** (CC0 / CC BY, iNaturalist): legless lizards (slow worm, glass lizards, sheltopusik) 9, lizards 9, earthworms 6, eels 6, domestic cats 6, amphisbaenians 6, caecilians 6, slugs 6, millipedes 6. **Rope, garden hose, sticks: not tested** - Wikimedia Commons and Openverse refused this machine (HTTP 429 rate limit) all session, and iNaturalist has no licensed object photos.
- Location for the "with a place" rows = the observation's own coordinates. The nearby-sightings lookup was capped at **sightings created up to 28 Nov 2026** (`created_d2`), so a test photo never counts as a sighting near itself.
- Not shipped: the photos stay in the scratch folder; 4 of them (3 snakes, 1 cat, with credits) are the test fixtures in `tests/fixtures/camera-p24/`.

## Accuracy (before / after)

Full set, 172 photos - the recogniser run with exactly the app's 8 looks and mixing (tfjs-node, same graph model; crops resized with TF bilinear instead of the browser canvas), ranked with the app's own logic:

| What the user does | Before: top-1 / top-3 / top-5 | After: top-1 / top-3 / top-5 |
|---|---|---|
| Photo only (no GPS in it, no place given) | **no answer** (asked for a place first) | 10.5% / 25.6% / 31.4% shown first (11.6 / 26.7 / 32.6 incl. "Show the closest snakes anyway") |
| Photo + exact place (GPS in photo, Use my location or map) | 47.1% / 64.5% / 69.2% | **52.3% / 68.6% / 70.9%** shown first (53.5 / 69.8 / 72.7 incl. the 5 snakes the snake check flagged) |
| Photo + country only (new country menu, no permission, nothing sent) | - | 33.7% / 54.7% / 58.7% |

Real browser, real Camera tab upload flow (`#cam-file-pick`, Playwright Chromium, iNaturalist lookups live but capped as above), every 4th photo of the set:

| Browser, 18 photos (every 4th of the first 72; 17 for "before" - one run hit a timeout) | Before: top-1 / top-3 / top-5 | After: top-1 / top-3 / top-5 |
|---|---|---|
| Photo only | no answer (none of the 172 test photos carries GPS data, so every one would be asked for a place first - shown in `before-*-2-photo-no-location.jpg`) | 2/18 / 2/18 / 2/18 |
| Photo, then "Use my location" (observation's spot) | 9/17 / 10/17 / 10/17 | 10/18 / 13/18 / 14/18 (same 17 photos: 9 / 12 / 13) |

The browser subset is small (the machine was overloaded; full-set browser runs were killed by time-outs twice), so the full-set table above is the main measurement. On these 18 photos the with-place top-1 agreed with the tfjs-node run 13/18 times; photo-only answers differ more between the two (the browser's canvas resize vs TF's - checked: resize method alone moves photo-only top-1 between 9.3% and 10.5% on the full set, and WebGL and CPU backends in the browser give identical numbers). The "snake check" flagged none of these 18 snake photos.

Other tested variants (full set, with place; not shipped): country hard filter only 34.3% top-1; + state 40.1%; soft country prior (out-of-country x0.02) 33.1%; nearby sightings only 33.1%. Weight `(sightings near + a)^b`: every a in 0.5-5, b in 0.3-1.0 gave 48.8-55.8% top-1 (a broad plateau, so the pick a=1, b=0.7 is not tuned to a lucky point). Fewer looks: 1 look 43.6%, 2 looks 45.3%, 4 looks 52.9%, 8 looks 53.5% - kept 8.

Input preprocessing was checked (0-255, 0-1, -1..1, ImageNet mean/std, BGR): 0-255 is right (others 0-3.5%), so the weak photo-only result is the model itself, not a bug in how the app feeds it.

### Confidence calibration (full set, after)
| Top match share | With a place: right first guess | Photo only |
|---|---|---|
| >= 80% | 86% (66 photos) | (none reach it) |
| 50-80% | ~43% | 60% (10 photos >= 50%) |
| 20-50% | 21% | 21% |
| < 20% | 0% (4) | 3% (110) |

So the words are now: **Strong match** only with a place and >= 80% ("Usually right at this level"), **Likely - check it** at >= 50% ("Right about half the time at this level"), else **Not sure** ("Often wrong at this level - the right snake may be lower in the list, or not in it").

## Not a snake
The recogniser only knows snakes, and its own scores don't separate snakes from other things (max-logit / energy AUROC 0.71-0.74 on this set - a cat can score like a snake). New: a **logistic "is this a snake?" check on the recogniser's own photo features** (the 1,408-number average-pool layer, averaged over the 8 looks; `data/camid2/snakegate.json`, 38 KB; trainer `tools/camera/train_snake_gate.js`). Trained on 2,216 other iNaturalist photos (820 snakes; 1,396 others: cats, dogs, other mammals, birds, lizards of 6 families, anguids, eels, earthworms, nematodes, flatworms, millipedes, caterpillars, insects, spiders, molluscs, plants, fungi, turtles, crocodilians, amphisbaenians; all uploaded before 31 Oct 2026, none of them in the test set). Threshold set on held-out folds so ~2% of snake photos are flagged (held-out: 74% of others caught).

On the independent test set:
- snakes wrongly flagged: **5 of 172 (2.9%)** - small or hidden snakes (a sand boa in sand, a rattlesnake in leaf litter, sea kraits). They still get "Show the closest snakes anyway".
- other photos caught: **31 of 60 (52%)**: cats 6/6, lizards 7/9, slugs 5/6, millipedes 3/6, earthworms 3/6, eels 2/6, legless lizards 2/9, amphisbaenians 2/6, caecilians 1/6. Snake-shaped animals mostly pass as snakes (as they do for people); their results then show the closest snakes, with the usual "check before you trust it" wording.
- Before: every one of these photos got five snake names.

## Timing
The machine was shared with other helpers' browser tests the whole session (load average 12-34 on 4 cores; Chromium's WebGL runs in software here), so these are worst-case numbers, not a phone's:
- Desktop profile (1366 px), first photo including loading the model from the local server: 42-174 s, median ~100 s in the browser subset (before: 55-145 s, median ~94 s - the same 8 looks; the new snake check adds no extra pass, it reads a layer of the same run).
- Re-ranking when a place is given after the photo (new): 0.7-4.1 s, median ~1.7 s.
- For comparison, the same 8-look pass in native TensorFlow (tfjs-node) took about 1 s per photo on this machine.
Ranking again after a place is given does **not** run the AI again (1-2 s, mostly the iNaturalist lookup). The first use downloads the 16 MB model once (progress bar), then it is cached. A real phone runs TensorFlow.js on its GPU; the phone profile here (412 px, 4x CPU throttle) could not be timed meaningfully under this load - see "still weak".

## What changed (snakelist-synced.html, camera block only)
- Markup: "AI - Snake identification that runs on your device" label; intro says the AI compares the photo with about 3,000 snake species on the device and the photo is never uploaded; **step 1 is the photo, step 2 "Where did you see it? (Optional)"** with Use my location / Choose on a map / **Choose the country** (menu built from the species' countries; no permission, nothing sent; choosing the empty entry goes back to the photo alone). Safety line: "AI suggestions can be wrong - check before you trust one. Never touch, catch or approach a snake..."
- `onFile`: a photo without GPS is identified at once (it used to wait for a place). GPS in the photo is still used automatically.
- `identify`: the same 8 looks; also reads the feature layer for the snake check; keeps the result (`last`), so a place given afterwards re-ranks it (`refine()`) without running the AI again.
- `show`: not-a-snake box ("SnakeList's AI doesn't think this photo shows a snake..." + Show the closest snakes anyway / Try another photo / Take a new photo); headline "AI suggestion: probably / perhaps X" or "AI best guess: X"; calibrated confidence words; photo-only box ("Photo only. Without a place, the AI's first guess was right only about 1 in 10 times in SnakeList's tests - with the place, about half the time. Where did you see this snake?" + the three place buttons); names link to the species page; `translate="no"` on scientific names; note "AI suggestions, made on your device from what the snake looks like...".
- Nearby weight: `(sightings within 50/150 km + 1)^0.7` instead of x1.6-3.0 / x0.4.
- Country-only places: no iNaturalist call, no introduced-population check (needs a spot), sightings saved with the country name.
- Camera guide (30-second guide): steps reordered and reworded to match.
- CSS (own block `D24-CAMAI`): AI tag, Optional chip, country menu, photo-only and not-a-snake boxes, link style; phones: step buttons two per row, menu full width, result buttons two per row - nothing overlaps at 360-1366 px. Dark mode: AI label #d7efd3 on the dark card (contrast >= 4.5).
- New files: `data/camid2/snakegate.json`, `tools/camera/train_snake_gate.js`, `tests/camera-ai-p24.js`, `tests/fixtures/camera-p24/` (4 JPEGs + CREDITS.txt + cases.json).

## Evidence
`docs/evidence/camera-ai-p24/`: `before-1366-*`, `before-412-*` (tab open; a GPS-less copperhead photo -> "doesn't say where it was taken", no answer), `after-1366-*`, `after-412-*` (tab open; same photo -> AI suggestions + photo-only box; then United States chosen -> re-ranked; a cat -> "This may not be a snake"; 412 dark).

## Tests
All on my own server (port 9681), one at a time, against the built `index.html`:
- `tests/camera-ai-p24.js` (new): **55/55 PASS** - AI label, photo step first, place optional; vipera-berus / daboia-russelii / micrurus-fulvius fixtures in the top 5 from the photo alone and the top 3 once the country is chosen; clearing the country goes back to photo-only; species-page links, `translate="no"`, confidence + "AI suggestion" headline, Try another photo; cat -> "This may not be a snake" -> Show the closest snakes anyway; no overlapping or overflowing controls at 360 / 390 / 412 / 768 / 1366 before and after a result; phone camera `capture="environment"` + gallery input; dark-mode contrast; no page errors.
- `home-p23` 94/94, `buttons-p18` 264/264, `lang-fix-p23b` 47/47, `neon-p23` 63/63, `shell-v698` ALL PASSED, `mobile-p18` 221/221 (first run hit a 30 s reload time-out under load 25+, passed on the rerun; `home-p23` likewise passed on its second run).

## Still weak / not done
- **The recogniser itself is the bottleneck**: from the photo alone it names the right snake first only ~1 in 10 times, top 5 ~1 in 3. With a place it is about half / 70%. A better model needs retraining (more photos per species, fine-tuning the backbone), which this session could not do (no GPU, no training data list). Openly licensed alternatives checked: BioCLIP (MIT) is ~600 MB - far too big for a web page; iNat21-trained timm models cover only ~300 snake species and have unclear licences; Google SpeciesNet (Apache 2.0) is for camera-trap mammals/birds, not snake species. Nothing was added.
- Rope / garden hose / stick photos were not tested (no licensed source reachable). The snake check never saw objects in training either.
- Snake-shaped animals (glass lizards, slow worms, caecilians, amphisbaenians, eels) are mostly still treated as snakes.
- No crop/zoom step: the 8 looks already include close-ups and the four corners; a manual crop UI was not added.
- Phone timing under a 4x CPU throttle could not be measured meaningfully on this overloaded machine.
- The tab's "30-second guide" toast can sit over the lower part of the page on phones until dismissed (site-wide toast, not changed here).
