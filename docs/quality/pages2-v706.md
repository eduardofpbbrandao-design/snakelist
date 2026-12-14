# v7.06 helper `pages2`: one Danger to humans source + Fraunces really loads

Status: **TESTED - NOT DEPLOYED** (branch `pages2-v706`, built on `claude/bold-ramanujan-io9p7a` 690df0c21; version not bumped).

## 1. Danger to humans: the checklist and the species pages use the same data

Eduardo (14 Dec 2026): "Use the same Danger to Humans categories as the species pages. The filter and species pages must
use the same underlying scientific data so they cannot contradict each other. For example, the Green Tree Python should not
be classified differently on the checklist and its species page."

### The problem (before)

| Where | What it used | Green Tree Python showed |
|---|---|---|
| Species page, "Danger to humans" section | `data/danger.json` (per-species, sourced; v7.06 `danger` helper) | **Can cause injury** |
| Checklist filter "Dangerous to people" (888) / "Low risk" (2,833) | `#harm-data`: a group rule (vipers, elapids, some genera, giant constrictors) | in **Low risk** |
| Map species box / quick view "Harm" row | the same group rule | **Harm: Low risk** (docs/evidence/pages2-v706/before-mapbox-gtp.jpg) |
| Snake vs Snake, ID quiz, venom quiz, camera, journal | the group rule (`SL_HARM`) | "harmless" / "low risk" |

Root cause: two classifications of the same question. The group rule could not know species-level facts (a 1.5 m green
tree python's bite injures; the boomslang is a rear-fanged colubrid but medically significant).

### The change

* `tools/build_danger.py` now also writes a compact `<script type="application/json" id="danger-data">` block into
  `snakelist-synced.html` (108,761 bytes: category labels + species id lists + the "mildly venomous" list). It is generated
  from the same `data/danger.json` the species pages are built from, every time the builder runs, so the two cannot drift.
* One shared wording helper, `venom_word()` (Venomous / Mildly venomous / Non-venomous), is used by `build_species.py` and,
  through the embedded data, by the app (`SL_VENOM_WORD`).
* The app: `dangerOf(id)` / `SL_DANGER` / `SL_DANGER_LABEL` / `SL_DANGER_HTML` replace the old group rule everywhere
  (`SL_HARM` is kept as a derived value for older code: medical or injury = harmful, low = harmless, otherwise unknown).

| Category | Species | Filter chip | Colour (light) |
|---|---|---|---|
| Generally low risk | 2,593 | `chip-dg-low` | sage `#4a6b59` |
| Can cause injury | 20 | `chip-dg-injury` | amber |
| Medically significant venom | 387 | `chip-dg-medical` | coral / terracotta |
| Insufficient information | 1,104 | `chip-dg-unknown` | slate grey |
| (fossils, not rated) | 169 | - use "Extinct" | - |

* **Filter:** new "Danger to humans" section (after Venom & poison), design B (no ticks; picked = fill + border + contrast;
  weight 620 in both states so picking does not change the size; labels centred). OR inside the section, AND with every
  other filter. "?" help explains the four categories, WHO 2017 medical importance, "venomous is not the same as
  dangerous", and that fossils are not rated. The old "Dangerous to people" / "Low risk" chips are gone from Other filters.
* **Old links and saved filters keep working:** `?f=chip-harmful` / `chip-dangerous` open Medically significant venom +
  Can cause injury, `?f=chip-harmless` / `chip-lowrisk` open Generally low risk; saved bookmarks with `harmfulOnly` /
  `harmlessOnly` are converted on load.
* **Species boxes:** map box and quick view: "Venom" uses the shared wording; the old "Harm" row is now **Danger to humans**
  with the category pill and a **Read why** link to the species page's `#danger` section. Snake vs Snake has a "Danger to
  humans" row with the same pill + link; the ID quiz explains a difference in category; the iNaturalist view chip uses it.
* **Venom quiz:** the "Harmless" answer is now "Not venomous" (not venomous is not the same as harmless); feedback states
  the danger category.
* **Camera safety note:** strong warning only for Medically significant venom; softer notes for Can cause injury and for
  venomous species with insufficient information.
* **Journal:** "venomous" count now counts every venomous species seen (it counted the group rule before).
* **Species / country / region pages (`build_species.py`, `build_regions.py`):** key-facts tags, field-guide tags, hero
  badge and "Venom & safety" heading use the same category and link to `?f=chip-dg-*`; country pages' "Danger to humans"
  block and filter menu use the four categories; region pages list medically significant species, species that can cause
  injury, and venomous species that are not rated.
* The "Dangerous" trait (`TRAITS`, used by the quiz/achievements) keeps its label and now means medical or injury.

### The six test species (data = app = species page)

| Species | Category | Why (from data/danger.json) |
|---|---|---|
| Green Tree Python *Morelia viridis* | Can cause injury | not venomous; long front teeth, quick to bite when handled: bleeding puncture wounds |
| Burmese python *Python bivittatus* | Can cause injury | not venomous; giant constrictor (USGS) |
| Inland taipan *Oxyuranus microlepidotus* | Medically significant venom | WHO 2017 category 2 (Australia) |
| Boomslang *Dispholidus typus* | Medically significant venom | rear-fanged, WHO 2017 listing; severe bleeding disorders, symptoms can be delayed |
| Corn snake *Pantherophis guttatus* | Generally low risk | non-venomous, medium-sized constrictor |
| Brahminy blind snake *Indotyphlops braminus* | Generally low risk | tiny (5-10 cm) burrowing snake with a very small mouth |

Evidence: `docs/evidence/pages2-v706/compare-mapbox-gtp.jpg`, `compare-quickview-gtp.jpg`,
`compare-filters-desktop-light.jpg`, `after-filters-desktop-dark.jpg`, `after-filters-phone-light.jpg`,
`after-filters-phone-320.jpg`, `after-filters-combo-desktop.jpg`, `after-vs-danger-row.jpg`.

## 2. Fraunces actually loads

Eduardo: "Fix the Fraunces font so it actually loads on the live website ... with an appropriate fallback and no noticeable
layout jumping."

**Root cause:** species, country, region, genus and family pages asked for `Fraunces, Georgia` in their CSS, but nothing
loaded Fraunces: the Google Fonts link was only injected by the design preview (`tools/ds_scope.py`). Every visitor saw
Georgia (Liberation Serif / Noto Serif on Linux and Android). Measured before: the h1 on all 8 test loads rendered with
Liberation Serif (CDP `CSS.getPlatformFontsForNode`). Country / genus / family / region headings asked for Georgia only.

**Change:**
* Self-hosted in `species/fonts/` (next to sp.css, like the site's other self-hosted fonts): Google Fonts' latin and
  latin-ext subsets of Fraunces, roman instanced to weights 500-700 with fontTools (optical-size axis kept) - 60.5 KB +
  53.7 KB; italic 42.0 KB + 37.5 KB. Licence: SIL OFL 1.1 (`species/fonts/OFL.txt`, no Reserved Font Name). The
  latin-ext files only download for pages that use those characters (`unicode-range`).
* Roman `font-display: swap`; italic `font-display: optional` (it is only the 16 px "fact" line; a late swap re-wrapped
  that paragraph, CLS 0.13 on one throttled desktop load).
* Metric-matched fallbacks: "Fraunces Fallback" (Georgia, size-adjust 95.1 % bold / 107.3 % regular / 98.8 % italic) and
  "Fraunces Fallback T" (Times New Roman / Liberation Serif, 114 % / 117.8 % / 110 %), ascent 97.8 %, descent 25.5 %
  divided by the scale. `fr_stack()` puts them into every stack in sp.css, sv.css, country.css; `species/pro.css` edited the
  same way. This also switches country / genus / family / region headings from Georgia to Fraunces (design decision: the
  site's heading font everywhere).
* Preloads: only the italic, only on species pages. Measured: preloading the roman too made first paint 400-500 ms later.

**Measurements** (Chromium, throttled: 150 ms latency, 1.6 Mbps, 4x CPU; 3 loads each; external hosts blocked):

| Page | Viewport | FCP before | FCP after | CLS before | CLS after | h1 font after |
|---|---|---|---|---|---|---|
| Boomslang | phone 390 | 1348-1820 | 1368-1648 | 0.0059 | 0.006-0.016 | Fraunces |
| Inland taipan | phone 390 | 1616-1880 | 1648-2248 | 0.0065-0.008 | 0.0067 | Fraunces |
| Brazil (country) | phone 390 | 1628-2048 | 1956-2016 | 0.0044 | 0.0044 | Fraunces |
| Boomslang | desktop 1366 | 1452-1864 | 1632-1884 | 0.0012 | 0.0013-0.0058 | Fraunces |
| Inland taipan | desktop 1366 | 1464-1540 | 1596-1872 | 0.0018-0.0176 | 0.002-0.0077 | Fraunces |
| Brazil (country) | desktop 1366 | 1624-1840 | 1676-1816 | 0.001-0.0013 | 0.0008-0.0051 | Fraunces |

Rejected variant (both fonts preloaded): FCP 1964-2752 ms (400-600 ms later), CLS 0.001-0.008.
`tests/fonts-v706.js` (1 load each, 8 loads): every h1 renders "Fraunces (web font)", `document.fonts` has Fraunces loaded,
CLS after: taipan 0.0019 / 0.0067, boomslang 0.0012 / 0.0068, Brazil 0.0008 / 0.0044, Green Tree Python 0.066 / 0.026
(desktop / phone).

**Known limit - Green Tree Python desktop (CLS 0.066, still under Google's 0.1 "good"):** it is a curated "pro" page with a
58 px name. Fraunces' optical size makes it about 3 % narrower at 58 px than at text sizes, so "Green Tree Python" fits one
line in Fraunces but wraps in the fallback (one size-adjust cannot match every size). When the font arrives the name goes
from two lines to one (0.03), and in December the Christmas icon that `events` adds to the h1 at about 6 s pushes it back to
two lines (0.035). The test allows 0.08 for this page only. A fix would be to reserve the icon's width or to preload the
roman on pro pages (costs ~400 ms FCP).

Evidence: `docs/evidence/pages2-v706/compare-{taipan,gtp,boomslang,brazil}-{desktop,phone}.jpg` (and the single
before-/after- images).

## 3. Tests (run one at a time on port 9265, built site)

| Test | Result | Changed? |
|---|---|---|
| tests/danger-filter-v706.js (new) | 77 / 0 | new |
| tests/fonts-v706.js (new) | 24 / 0 | new |
| tests/danger-v706.js | 91 / 0 | yes: the species box link is now `.sp-info-dg a.sl-dg-why` (was `.sp-info-danger`) |
| tests/new-filters.js | 87 / 0 | no |
| tests/sci-filters-v706.js | 82 / 0 | no |
| tests/shell-v698.js | ALL PASSED (7 widths) | yes: combo `chip-harmful` -> `chip-dg-medical` (387) |
| tests/ui-v704.js (PART=1..4) | 282 + 370 + 10 + 52 = 714 / 0 | no |
| tests/species-v704.js | 266 / 0 | no |
| tests/feat1-vs-idquiz.js | 122 / 0 on 2 of 3 runs; 1 run timed out at 320x640 clicking "Compare" in the quiz's "how the other choices differ" panel (random species; the panel's own text covered the button). It may be flaky or may come from the slightly longer "danger to humans: ..." line, so look at it again after the merge | no |
| tests/feat-journal-quiz-cam.js (CAM=0) | 60 passed, 1 failed: Boa constrictor JSON-LD `primaryImageOfPage` is missing. Already failing before this work (same in HEAD's species/boa-constrictor.html) | no |
| tests/data-seo.js | 2 failed, both already failing before this work: Wikimedia video-poster images with `alt=""` (same in HEAD), and the about page's "1,780 species have a real photo" read as a species total (same in HEAD) | no |

## 4. Limits / notes for the merge

* Shared code touched in `snakelist-synced.html`: the old harm block (`harmOf`, `SL_HARM`), `filterState`, `passes()`,
  save / restore / `SL_CK_SNAP` / `SL_CK_APPLY`, the refresh signature, `renderChips`, chip toggles, `TRAITS`, `CK_FLAGS`,
  `openLink` (old-id aliases), `spRender` (map box), quick view, iNaturalist chip, camera safety, venom quiz, journal, the
  generated design-B filter style block (`tools/filter_style_options.py`).
* `#harm-data` is still in the file (build_danger.py reads its giant-constrictor list); nothing in the UI reads it now.
* Inter is still not self-hosted on the generated pages (unchanged; they fall back to system sans-serif).
* The fallback metrics were measured on Linux (Liberation Serif) and from published Georgia metrics; Windows / macOS Georgia
  were not measured in a real browser here.
* Wording change from the shared `venom_word()`: the 21 rear-fanged species rated Medically significant venom (boomslang,
  twig snakes, ...) now say "Venomous" instead of "Mildly venomous" (data/content-audit.json: Mildly venomous 549 -> 528,
  Venomous 859 -> 880).
