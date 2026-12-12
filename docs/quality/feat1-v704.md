# Snake vs Snake + Snake ID Challenge (area `feat1`, v7.04)

Eduardo: "BUILD ALL FIVE FEATURES ... DO NOT MAKE NAVIGATION MORE COMPLICATED ... DO NOT RELEASE UNFINISHED PLACEHOLDERS ... SHOW ACTUAL WORKING PREVIEWS AND TEST RESULTS."
This area covers two of the five: **Snake vs Snake** (compare 2 or 3 snakes) and the **Snake Identification Challenge** (inside the existing Quiz).

## Classification

| component | class | one line |
|---|---|---|
| Compare sheet (old `SL_compare` "Compare side by side") | REBUILD | replaced by Snake vs Snake (`features/vs.js`, loaded only when opened); the old sheet is kept as the fallback if the file cannot load |
| Compare entry in the photo viewer | POLISH | one small "Compare with another snake" pill next to "Explore in 3D" (no new top-level button, nothing added to the cards) |
| `?vs=<id>[,<id>[,<id>]]` link | NEW | opens the sheet on those snakes (aliases mapped, at most 3); species pages can link `../?vs=<id>` |
| "Name that snake" photo quiz mode | REBUILD | becomes the Snake ID Challenge: levels, credited photos, optional hints, an explanation after every answer, streaks, accuracy, safety note |
| Quiz levels Easy / Medium / Hard | POLISH | labelled Beginner / Intermediate / Expert in this mode (stored keys and best scores unchanged); Expert puts documented look-alikes first |
| Sharp Eyes / Photo Detective achievements | POLISH | can no longer be farmed: only a right answer **without a hint**, for a snake **not already named before**, counts; a perfect round needs no hints |
| Hidden toast `.ff-toast` | POLISH (bug) | the invisible toast sat just above the phone bottom bar and swallowed taps there (it made the quiz's "Next photo" fail at 390x844); hidden toast now has `pointer-events: none` |
| "Venomous or harmless?" and "Where do these snakes live?" quizzes | KEEP | unchanged; tests confirm they still start |
| Daily ID mode, "Similar species" mode | not built | asked "only if done well": not enough sourced look-alike data for a good mode yet (see Not done) |

## 1. Snake vs Snake

- **Problem:** the old compare sheet was a plain two-column list; no photos credit, no scale, no map, no look-alikes, no third snake, no link.
- **Root cause:** written before `data/species-info`, `adult-length.json`, `growth-sizes.json` and the range files existed.
- **Change:** `features/vs.js` + `features/vs.css` (lazy, `?v=704a`), booted by the small commented block `sl-feat1-boot` in `snakelist-synced.html`.
  - 2 snakes by default, "Add a third snake" tile, inline search (suggests similar snakes when empty), Change, Remove (with 3), ← / → swap. Copy link.
  - Sticky heads: real licence-allowed photo (`SL_PHOTOS`), name, scientific name, photographer credit (`SL_LIC.item`).
  - Rows (only from repo data): appearance, typical length, record/max length, weight, males and females, family, genus, kind, venom, habitat, distribution, diet, active when, reproduction, conservation (IUCN), defence. Each cell shows its sources. Missing data = "Not documented"; rows undocumented for all are folded into one line. "Differs" / "Same" tags only on rows where every snake has a value (family, genus, kind, venom, reproduction, conservation).
  - **Size, to scale:** a person 1.70 m tall plus each snake at the middle of its sourced adult length (thin bar = usual range); unknown length = dashed "?" and "not drawn" (no guessed sizes).
  - **Look-alikes:** documented "similar species" text (species-info / species-pro), with sources, and each snake's "how to recognise" notes side by side.
  - **Where they live:** world land from `species/world.svg` plus each range from `data/ranges/<id>.json` (A filled, B/C hatched). Legend says which ranges are an expert map (GARD 1.7) and which are drawn from the places SnakeList records; note "not individual sightings". Drawn only when scrolled to.
  - Phones: full-screen sheet, compact heads (40 px photo, icon buttons with 3 snakes), stacked cells with the snake's name for 3 snakes, size labels as a list. Dark mode, text-size (XL) and reduced motion / calm mode respected. Back button and Escape close it and clean `?vs=` from the address.
- **How to reach it:** photo viewer → "Compare with another snake"; Map list → "Compare side by side" (`SL_compare`); `?vs=` link; "Compare X with Y" in the ID Challenge explanation.
- **Before/after:** `docs/evidence/feat1-v704/before-compare-{1366,390}.jpg` → `after-compare-{1366,390}.jpg`; `before/after-photo-viewer-*`; more after: `after-vs-desktop-1366-{top,three,map,dark}.jpg`, `after-vs-phone-320-3.jpg`, `after-vs-phone-390-{2,3,scrolled,dark-xl}.jpg`.

## 2. Snake ID Challenge

- **Problem:** "Name that snake" asked names with no explanation, no levels beyond Easy/Medium/Hard, and its achievement could be farmed by replaying.
- **Change:** `features/idquiz.js` + `.css` (lazy) and a patch of the existing H20 photo-quiz block (same mode key `name`, same stored keys; no duplicate quiz).
  - Only real credited photos (licence-allowed `SL_PHOTOS`), credit shown under the photo.
  - Levels Beginner / Intermediate / Expert; Expert uses rarer snakes with documented look-alikes as wrong options; up to 7 of 10 questions use snakes with sourced accounts so the explanation has content.
  - Optional hints (one per tap): region, habitat, family, pattern note (the snake's own names masked) - all from data; a right answer with a hint counts half.
  - After every answer: **How to recognise it** (sourced notes), **Where it lives**, **How the other choices differ** (documented look-alike text, different family/kind, no shared continent, venom status, egg-laying vs live-bearing), the pick marked "your answer", link to the species page, "Compare X with Y" (opens Snake vs Snake and returns to the same question), and the safety note ("You can't reliably tell a dangerous snake from a harmless one from a single photo or colour pattern - in the wild, watch snakes from a safe distance and never handle one.").
  - Score, accuracy, points, hints used, streak and best streak (`sl-quiz-id-best-streak`).
  - Achievements: Sharp Eyes counts each snake once (`sl-quiz-id-known`, capped at 3000) and only without hints; Photo Detective (perfect round) only without hints.
  - Phone: the answer and Next are kept above the bottom bar.
- **How to reach it:** Quiz tab → "More ways to play · with photos" → Snake ID Challenge.
- **Before/after:** `before/after-quiz-menu-*`, `before/after-idq-setup-*`, `before/after-idq-answer-*`; more after: `after-idq-question-hint-{390x844,320x640}.jpg`, `after-idq-answer-why-1366x900.jpg`, `after-idq-results-{390x844,1366x900}.jpg`.

## Data sources

`data/species-info/*.json` (218 species, with per-fact sources), `data/species-pro/*.json` (enabled list), `data/adult-length.json`, `data/growth-sizes.json`, `data/family-info.json`, `data/genus-info.json`, `data/ranges/*.json` (GARD 1.7 or SnakeList's recorded places), `species/world.svg`, the app's own `SL_PHOTOS` / `SL_LIC` (photo credits), `SL_HARM`, `SL_HABITATS`, `SL_INVASIVE`, IUCN via `SL_CONS_LOAD` (iNaturalist/GBIF, online only). Nothing was invented: missing values say "Not documented".

## Tests

| test | result |
|---|---|
| `tests/feat1-vs-idquiz.js` (new; lazy loading, `?vs=`, rows, swap/add/change/remove, true scale within 4 %, map, Escape/Back, entry points, 320/360/390/430/768 no sideways scroll, dark + XL, ID levels, credits, Expert decoys, hints, no farming, streak, explanation, compare from quiz, results, old quizzes still start, no page errors) | **ALL PASS, 122 passed** |
| `CAM=0 tests/feat-journal-quiz-cam.js` (existing quiz test, 1280 + 390) | 60 PASS, 1 FAIL: "Boa constrictor: the photo with its credit and licence" - a species-page check; species pages are not touched by this branch (pre-existing) |

The earlier 390x844 "Next photo" timeouts in the existing test were caused by the hidden `.ff-toast` catching taps above the bottom bar (fixed) plus the answer sitting under the bar (now scrolled above it after layout).

## Not done / limitations

- Daily mode and a "Similar species" mode were not built (asked only if done well).
- Only 101 species have a sourced typical length, so many snakes show "?" in the size drawing; most rare species have no identification notes, so their explanation is shorter.
- IUCN needs iNaturalist: offline / inside the claude.ai artifact the conservation row says "Not documented".
- v4.71 once removed Compare from the photo viewer; the new small pill should be confirmed by Eduardo.
- All About Snakes has no link to Snake vs Snake (owned by another helper); species pages' `../?vs=<id>` link is added by the species-page helper.
- `tools/build_artifact.py` now copies `features/*` and the needed data files, but a full artifact build was not run in this area.
