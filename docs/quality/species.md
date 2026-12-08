# Species pages redesign (OV8, v6.98 overhaul, helper "species")

Scope: the generated species pages `species/<common-name>-<scientific-name>.html` (4,273 cards; 4,268 pages use the new
layout, the 5 "pro" examples in `data/species-pro/enabled.json` keep their own v6.79 design). The app has **no separate
in-app species view**: a card's "See more info" button opens the same generated page (`location.href = "species/" + id`
in `snakelist-synced.html`), so **`snakelist-synced.html` was not edited**.

## Problem
- One long single column; the contents list was a horizontal pill bar at the top only, so on a long page you lost your place.
- Several topics Eduardo asked for had no place: names in other languages, classification as its own block, size
  (typical vs maximum vs hatchling, clearly labelled), lifespan, venom, predators, evolution, discovery, family facts,
  3D model + sightings.
- Missing information was scattered ("SnakeList doesn't have a verified source for this yet" in several places), so
  obscure species looked broken rather than honestly incomplete.

## Root cause
`build_species.py` `pages()` built 6-8 broad sections (Identification, Distribution, Habitat and behaviour, Diet,
Reproduction, Conservation, Related, Taxonomy, Sources) into one template (`PAGE`) with a pill-bar `sp-toc`.

## Implemented change (`build_species.py` only, plus the generated output)
- **New section list** (living species), built in `pages()` from data the build already loads, one card each, in this order:
  Names · Classification · Identification (+ similar species) · Distribution (map) · Habitat · Behaviour · Diet ·
  Reproduction · Size · Lifespan · Conservation · Family facts · Venom and safety · Predators · Evolution · Discovery ·
  3D model and sightings · Did you know? · Similar and related snakes · **Not yet documented** · Sources.
  A topic with no sourced data gets **no card**; it is listed once in the dashed "Not yet documented" card
  ("SnakeList has no checked source yet for these topics… Information unavailable here is not necessarily unknown to
  science", with The Reptile Database link). Fossil pages keep their own sections in the new layout.
- **Layout**: hero (photo + title card, unchanged), lead text and Key facts (unchanged), then a two-column grid on screens
  >= 1000 px: a sticky "On this page" contents list (current card highlighted in emerald) beside the cards. Below 1000 px
  (phones 320-430, tablets) the contents list becomes a compact sticky "On this page · <current card>" bar that opens a
  jump menu (closes on choosing, on Escape, or on tapping elsewhere). Without JavaScript the list is shown inline.
- **Style**: `species/sv.css` (new, written by the build from `SV_CSS`), loaded after `sp.css`: white/forest cards using
  sp.css's own colour tokens, one emerald accent (`--sv-em`), Fraunces headings, Inter labels, light + device dark mode.
  No hover tooltips (no `title=`), no hover-only information.
- **Behaviour**: `species/sv.js` (new, `SV_JS`): contents highlight/jump menu; "Open the 3D model" presses the page's own
  3D button; the Sightings block reads `sl-web-state` (read only) to say "You have marked it Seen" / "On your Want to see list".
- Template: `PAGE` now has one `{layout}` where `sp-toc` + `{before}` + range section + `{after}` were; the map block is
  its own `RANGE_TPL` (and `MAP_TPL` for the pro pages is derived from it). `sv.css` / `sv.js` are linked in `PAGE`.
- Unchanged: titles, meta descriptions, canonical URLs, Open Graph, JSON-LD (same `ld` object), robots/noindex rules,
  sitemap dates (`data/page-dates.json` only gets new content hashes; the "last changed" dates are unchanged because they
  follow the data fingerprint), consent/ads injection (`tools/add_adsense.py` still updates 8,304 pages), the photo
  figure and credit (`Photo: X · iNaturalist · CC BY 4.0 · Cropped`; hidden photos still show "No openly licensed photo
  yet" with the "Have a photo?" button), the 3D viewer, Report form, map, Compare with…, wd.js hooks (`#sp-who`, `#sp-wiki`).

## What data each card uses (all local, all already in the repo)
| Card | Data | Sourced how |
|---|---|---|
| Names | card name / scientific name; authority (`data/species-info` `authority`, `data/authorities.json`, `data/new-species.json`); Chinese name + English Wikipedia title (`data/wikidata-species.json`, cited to the species' Wikidata item; `data/chinese-names.json` cited to The Reptile Database); synonyms count; "Where the name comes from" (`data/genus-info.json` sourced, else `tools/etymology.py`, labelled as worked out) | numbered citation per value |
| Classification | family / genus from the checklist, family common name (`data/family-info.json`); Subfamily shown as "Not yet documented" (no subfamily data in the repo); species-count of the genus counted from the checklist; account `taxonomy` notes; synonyms | account sources |
| Identification | account `recognise`, `identification`, `juvenile`, `variation`; account `similar` | account sources |
| Distribution | unchanged: account `distribution` + SnakeList's country/state map | account sources; map note says it is records, not range |
| Habitat | account `habitat`; otherwise the existing labelled range-based estimate ("Inferred, not sourced") | account sources |
| Behaviour / Diet / Reproduction | account `activity`/`behaviour`, `diet` (+fact), `reproduction` (+fact) | account sources |
| Size | `data/adult-length.json` (typical adult, "Typical range" label, source's own words), account `length` fact labelled by `length_label()` ("Documented maximum" / "Typical range" / "Typical and maximum"), `data/growth-sizes.json` hatchling/newborn length with the source quote, account `size` paragraphs, the existing to-scale ruler | sources from those files |
| Lifespan | `longevity` paragraphs, else account sentences about lifespan | account sources |
| Conservation | unchanged: account `iucn` fact (code, text, sources) or "Not evaluated in our data" + IUCN search link | account sources |
| Family facts | `data/family-info.json` text; SnakeList's living-species count for the family; recognized species count + date from `data/species-pro/families/<F>.json` (The Reptile Database) where present | family sources |
| Venom and safety | checklist venom status + the app's `#harm-data` group rule; source sentence from `data/venom-status.json` (genus/family `why` + its `_sources`) or the family's own sourced "venomous/fangs" sentence; account `teeth`; up to 3 account sentences about venom/bites. Wording: "Venomous – treat as medically significant … (SnakeList rates groups, not single species)", "Mildly venomous", "Not venomous" | cited |
| Predators | only account sentences naming predators | account sources |
| Evolution | family `evolution` (`data/species-pro/families`, 4 families) + the family's fossil species in SnakeList (checklist) | family sources |
| Discovery | the scientific-name authority (describer + year, "N years ago"); wd.js may add a checked Wikidata name as before | as before |
| 3D model and sightings | `species/3d/models.json` (same description text as the JSON-LD 3DModel); private sightings links into the app; iNaturalist public-records link | - |

## Coverage (computed from the built pages, `species/*.html`, 8 Dec 2026)
4,268 pages use the new layout (4,099 living + 169 fossil); 5 keep the pro design.
| Card shown | Living species pages |
|---|---|
| Names, Classification, Habitat, Conservation, Venom, Family facts, Discovery, 3D & sightings, Related, Sources | 4,099 (all) |
| Chinese name | 857 |
| Evolution | 3,403 |
| Identification | 186 |
| Reproduction | 199 |
| Size | 163 (typical adult length 104, documented maximum 96, hatchling/newborn 48) |
| Diet | 143 |
| Behaviour | 124 |
| Did you know? | 49 |
| IUCN category | 16 |
| Predators | 11 |
| Lifespan | 2 |
| "Not yet documented" card | 4,099 (Identification missing on 3,913, Behaviour 3,975, Diet 3,956, Reproduction 3,900, Size 3,936, Lifespan 4,097, Predators 4,088) |
| 3D model button | 4,099 |

(Habitat appears on every page because the build's existing labelled habitat estimate - "Inferred, not sourced", or
"no verified source… kinds of habitat found across the places where it is recorded" - is shown there; only 150
species have a sourced habitat text.)

## Evidence
`docs/evidence/species-v698/` - before/after, phone 390 and desktop 1366, top of page and full page (full pages over
400 KB are cut at 6,000 px):
- well documented: Indian Cobra (`*-naja-naja-*`), Burmese Python (`*-python-bivittatus-*`, also has a 3D model)
- venomous viper: Western Diamond-backed Rattlesnake (`*-crotalus-atrox-*`)
- obscure, little data: Abor Hills Kukri Snake (`*-oligodon-melanozonatus-*`)
- hidden photo: Barkly Tableland Death Adder (`*-acanthophis-hawkei-*`)
- pro example (unchanged on purpose): Gaboon Viper (`*-bitis-gabonica-*`)
- extra after-shots: `after-desk1366-naja-naja-sticky-toc-0.jpg`, `after-phone390-naja-naja-jump-menu-0/1.jpg`
  (closed / open), `after-phone390-crotalus-atrox-size-0.jpg`, `after-phone390-dark-python-bivittatus-3d-0.jpg`

## Tests
| Test | Before | After |
|---|---|---|
| `tests/species-v679.js` | 247 pass / 0 fail | 247 pass / 0 fail |
| `tests/data-seo.js` | 37 pass / 2 fail | 37-38 pass / 1-2 fail over two runs: about-snakelist.html's "1,780" species total (not a species page) fails every time; the app-card "no common name" check failed before and in one of two runs after (app page, flaky; index.html unchanged) |
| `tests/licence-photos.js` | 38 pass / 0 fail | 38 pass / 0 fail |
| `tests/species-v698.js` (new) | - | 178 pass / 0 fail: contents list present + sticky, every link has its card, every [n] lands in Sources, no sideways scroll at 320/390/768/1366, JSON-LD parses, no title tooltips, jump menu opens/jumps/closes on phone, "Not yet documented" lists gaps, hidden-photo and credit text unchanged, "Open the 3D model" opens the viewer, no page errors |
| `tests/text-size.js` | (not run before) | 253 pass / 0 fail, then stopped by my 600 s timeout part-way (app pages only; no species pages in it) |
| `tests/consent.js` | (not run before) | fails in the **app** page: the Christmas welcome dialog (`#xm-welcome`) intercepts a click - not a species page; index.html is byte-identical to before |

Build: `python3 build-site.py` 82 s before, ~90 s after; no warnings added.

## Limitations / unfinished
- Most species (about 3,900 of 4,099 living) have no reviewed account, so their pages are mainly Names, Classification,
  Distribution, Habitat estimate, Venom, Family, Evolution, 3D and the "Not yet documented" list. More content needs
  more reviewed accounts in `data/species-info` - none were written here (no new facts).
- No subfamily data exists in the repo, so Subfamily always says "Not yet documented".
- Lifespan is almost never in the accounts (2 species).
- Pages got longer (e.g. obscure species phone 6,868 -> 10,864 px) because each topic is its own card; the contents
  menu makes them navigable.
- The 5 pro pages (`tools/species_pro.py`) are unchanged; folding them into this layout is a follow-up for the lead/Eduardo.
- Citation numbers follow first-use order in the build, which is not always the display order (every number still
  links to the right source).
