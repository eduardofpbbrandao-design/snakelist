# Quiz - Snake ID Game (presentation round P17, area `quiz`)

Eduardo (16 Dec, presenting to 6KH on 17 Dec): the Quiz should feel like a real, professional snake identification game -
big real photo, elegant answer buttons, clear progress, an explanation after every answer from real data, a good results
screen, a compact setup screen with the site's own filters, and mixed question types.

## Classification

| component | class | one line |
|---|---|---|
| Quiz start screen | POLISH | one new card at the top: **Snake ID Game** (real photo, title, one Play button). Nothing removed, no new tab or menu entry |
| Snake ID Game (setup, questions, explanation, results) | NEW (lazy) | `features/idgame.js` + `.css`, fetched only when the card is clicked - nothing extra loads with the homepage |
| "Where do these snakes live?" (Easy / Medium / Hard / Impossible) | KEEP | works and has its own achievements; untouched |
| Snake ID Challenge + Venomous or harmless? (H20 / v7.04) | KEEP | already good (credited photo, hints, explanations, no-farming Sharp Eyes); untouched, tests still pass |
| `initQuizTab()` | POLISH (1 line) | keeps a Snake ID Game round on screen when the tab is re-shown (as it already did for the photo quizzes) |
| Achievements | KEEP (hooked in) | a finished round counts in `sl-quiz-rounds` (First Quiz / Quiz rounds badges); a species named right from its photo counts for Sharp Eyes with the Challenge's rule (first time only, so it can't be farmed) |

## 1. The Snake ID Game

- **Problem:** the Quiz had good pieces (photo ID challenge, map quiz) but no game where you choose *what* to be asked about,
  every photo question was "which snake is this?", and the start screen led with "Where do these snakes live?".
- **Root cause:** each mode was built separately; none reads the checklist's filters.
- **Change:**
  - **Card** at the top of the Quiz tab (`script#sl-idg-boot` + `style#sl-idg-boot-css` in `snakelist-synced.html`): a real
    photo from the photo sheets (first of Emerald Tree Boa / White-lipped Island Pitviper / ... that has one) with its
    photographer + licence on the photo, "Can you identify these snakes?", one Play button. The setup header shows the same
    photo with its full credit (source + licence links).
  - **Setup screen** (compact, one card with a photo header): Difficulty (Easy = well-known snakes, Medium, Hard = rarer
    snakes, wrong answers from the same genus or family), Venom (Any / Venomous / Non-venomous), **Danger to humans** (the four categories of
    `#danger-data`, with the site's own labels: Generally low risk / Can cause injury / Medically significant venom /
    Insufficient information - a separate row from Venom, so venomous is never confused with dangerous), Family, Country,
    Habitat (the habitat kinds of `SL_HABITATS`), Colour and Pattern (the checklist's characteristic traits).
    Every filter is applied with **`SL_CK.pass`** - the checklist's own filter function - so a snake is in the game for
    exactly the reasons it would be in the checklist. A live count says how many snakes with photos match; under 6 it says
    so, suggests widening (or a harder level, which has more species) and disables Start; "Clear filters" resets. Choices
    are remembered on the device (`sl-idg-opts`).
  - **Questions** (10 per round, 6 to 9 if the filters leave fewer snakes; each snake once): identify the species from the
    photo; which family; which kind of habitat; two look-alikes from the same genus (Medium/Hard); lays eggs or live young;
    which country it is recorded in. Each round mixes at least 4 kinds and starts with a photo ID.
    Only real data: families from the cards + `data/family-info.json`; reproduction from `#sci-data` (only snakes with a
    documented "eggs" or "live" answer are asked); countries from the cards - wrong countries are only ones never recorded
    for any snake on the same continent(s); habitats from SnakeList's habitat lists - the right answer is the kind most of
    its genus is listed in, and wrong answers are kinds where *no* species of its genus is listed (these lists are worked
    out from where species are recorded, so this avoids marking a plausible habitat as wrong). The question text says
    "does SnakeList list".
  - **Look:** big credited photo (left on desktop, top on phones), Fraunces question, Inter answers, JetBrains Mono numbers,
    "3 / 10" with a slim progress bar, answer buttons with labels vertically centred, number keys 1-4 on desktop. After an
    answer the chosen and right buttons fill (green / rust) - no checkmark glyph anywhere - and an **explanation** appears:
    one sentence for the question, then Family, Lives in (continents + how many countries), Danger to humans (the coloured
    category label from `SL_DANGER_HTML`), Venom (`SL_VENOM_WORD`), Reproduction (when documented), Habitat, and "Open the
    species page". Smooth: fade/slide between questions, bar animates; all off with reduced motion.
  - **Results:** score ring, verdict, % correct and best on that level, a line per question kind (e.g. "Which family? 1 / 1"),
    the snakes you got wrong with their photo, name, scientific name and a link to their page, then Play again (primary),
    Change filters, Quiz menu.
  - Safety line on the setup screen ("Never touch or approach a wild snake ...").
- **Photos:** only the licence-allowed photo sheets (`SL_PHOTOS`, never an illustration) with `SL_LIC.item` credits. I tried
  the large iNaturalist copy the photo viewer uses and dropped it: one showed the photographer's printed date/name that the
  sheet's cropped copy removes, it needs the network (classroom Wi-Fi) and it is blocked in the claude.ai copy.
- **Before / after** (`docs/evidence/quiz-p17/`):
  - start screen: `before-quiz-menu-{1366-light,1920-dark,390-light}.jpg` -> `after-menu-{1366-light,1920-dark,390-light,390-dark}.jpg`
  - photo quiz setup: `before-idchallenge-setup-*.jpg` -> `after-setup-{1366-light,1920-dark,390-light}.jpg`, `after-setup-narrow-1366-light.jpg` (too few snakes)
  - question: `before-idchallenge-question-*.jpg` -> `after-q1-{1366-light,1920-dark,390-light}.jpg`
  - answer + explanation: `before-idchallenge-answer-*.jpg` -> `after-a1-name-{1366-light,1366-dark,1920-dark,390-light}.jpg`, `after-a3-habitat-1366-light.jpg`, `after-a3-family-390-dark.jpg`, `after-a2-repro-hard-1920-dark.jpg`
  - results: `after-results-{1366-light,1366-dark,390-light}.jpg`
  - same-genus question (Hard): `after-genus-q-1366-light.jpg`, `after-genus-answer-1366-light.jpg`
  (`after-setup-narrow-*` and `after-a2-repro-hard-*` come from the test run, which blocks outside hosts, so their titles use
  the fallback serif instead of Fraunces.)

## Tests

`tests/quiz-p17.js` (new; 1366x768 light, 1920x1080 dark, 390x844 light + dark) - **130 passed, 0 failed**:
lazy loading; the card has a real photo; one panel at a time; every setup filter label; Danger to humans = the site's 4
categories with its own labels; each filter changes the pool and every snake passes `SL_CK.pass` (Venomous, Non-venomous,
Viperidae, + Brazil, Banded, Deserts & dunes); Venomous + Medically significant venom is smaller than Venomous; a
too-narrow combination disables Start with a message; Clear filters; Easy smaller than Hard; no checkmark glyph; selected
state is a fill; labels vertically centred (setup and answers); full rounds on Easy / Medium / Hard: every question has
exactly one right answer and distinct choices, a credited real photo, "n / N" progress, an explanation with Family / Danger
to humans / Venom / species page link, repro and family answers match the data, at least 4 kinds mixed (genus questions
appear on Medium/Hard); Next is on screen after answering (above the phone bottom bar); results (score, kinds, missed snakes
with links, 3 actions); `sl-quiz-rounds` +1; Play again; leaving the tab and coming back keeps the round; Quiz menu goes
back; the other quizzes still start; no sideways scrolling; no page errors.

Existing tests (one at a time, on the built `index.html`, port 9307):

| test | result | note |
|---|---|---|
| tests/feat1-vs-idquiz.js (Snake ID Challenge + Snake vs Snake) | 122 passed, 0 failed | |
| tests/achievements-v680.js | 82 passed, 0 failed | |
| tests/danger-filter-v706.js | 77 passed, 0 failed | |
| tests/shell-v698.js | 173 passed, 0 failed | |
| tests/level-chooser.js | 25 passed, 1 failed | same failure on the untouched base 3487a2e4b ("pointing at another choice ... gradient") |
| tests/mobile.js | 1 failed ("an hour later: the opening plays as usual") | same failure on the base |
| tests/feat-journal-quiz-cam.js | 9 passed, 3 failed, then stops (Journal part) | same 3 failures + stop on the base. A copy with the Journal part skipped ran the photo-quiz part: 1280x800 all quiz checks pass (Name that snake + Venomous or harmless? rounds, Photo Detective + Venom Spotter earned, no page errors) |

## Merge notes

- `snakelist-synced.html`: one line added in `initQuizTab()` (`if (window.SL_IDG && window.SL_IDG.active()) return;`), and a
  new block between `<!-- ==== H20 photo quiz modes (end) ==== -->` and the sign-in page:
  `<!-- ==== P17 Snake ID Game ... (start) ==== -->` ... `(end)` with `style#sl-idg-boot-css` + `script#sl-idg-boot`.
- New files: `features/idgame.js`, `features/idgame.css` (included in the claude.ai artifact automatically - the build copies
  every `features/*.js|css`), `tests/quiz-p17.js`.
- Reads (no changes): `SL_CK.pass`, `SL_HABITATS`, `SL_TRAIT_LIST`, `SL_DANGER*`, `SL_VENOM_WORD`, `SL_SCI.repro`, `SL_PHOTOS`,
  `SL_LIC`, `SL_FACTS`, `SL_DISPLAY_NAME`, `SL_FEAT_LOAD`, `SL_QUIZ_LEVELS`, `SL_checkAch`.
- localStorage: new `sl-idg-opts`, `sl-idg-played`, `sl-idg-best-<level>` (device only); existing `sl-quiz-rounds`,
  `sl-quiz-photo-ok`, `sl-quiz-id-known` written exactly as the Snake ID Challenge does.

## Not done / honest notes

- Habitat answers rely on SnakeList's habitat lists, which are worked out from where species are recorded, not from field
  accounts; the genus rule keeps wrong answers safe, but a "right" habitat can be a broad one (e.g. Forests & woodlands).
- Country answers say "recorded in" (the card's country list), not a full range.
- The "which of two similar species" question uses two species of the same genus (as asked) and says "same genus", not "look-alikes" - it does not use the documented look-alike lists.
- The Snake ID Game has no achievements of its own (it feeds the existing First Quiz / rounds and Sharp Eyes counters).
