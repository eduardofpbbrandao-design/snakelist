# iucn-p26 - species pages said "Not evaluated" for assessed snakes (D26-IUCN-NE)

Eduardo, 26 Dec 2026 (verbatim): "Some species in pages say status not evaluated but the snake is evaluated"

## Cause

`build_species.py` took the IUCN Red List category only from `data/species-info/<id>.json` -> `facts.iucn`
(`iucn_of()`). Only 17 of 2,488 species-info files have that fact (16 with a category), so almost every species page
said "Not evaluated in our data" - also for snakes the IUCN has assessed, e.g. the Mainland Tiger Snake
(*Notechis scutatus*, Least Concern). The app's map Conservation filter asks iNaturalist live, so the two disagreed.

## Source and method

- New static table `data/iucn-status.json`, written by `tools/iucn_status.py` (reusable, resumable).
- Source: the IUCN Red List categories recorded on iNaturalist, from `https://api.inaturalist.org/v1/taxa/<ids>`
  (30 taxa per request, one request at a time, User-Agent "SnakeList, snakelist.com", answers cached so a stopped
  run resumes). The 26 Dec run used 139 requests about 1.1 s apart; iNaturalist answered "429 normal_throttling" a few
  times and the script waited and retried, so the delay is now 1.5 s.
- Taxon ids: `data/inat-taxa.json` (exact accepted-name matches only, `tools/inat_taxa.py`); the returned taxon's name
  must equal the species' scientific name (0 mismatches).
- Only statuses with authority "IUCN Red List" and no place (global) are used. Regional and national lists (for
  example Victoria's "Critically Endangered" for the Common Death Adder) are ignored.
- Category from the status word, checked against iNaturalist's iucn number (5 DD, 10 LC, 20 NT, 30 VU, 40 EN,
  50 CR, 60 EW, 70 EX); a disagreement, two different global categories, or Not Evaluated gives no entry. Nothing is
  guessed: a species with no global IUCN category on iNaturalist has no entry.
- Each entry: `code`, `source` "IUCN Red List via iNaturalist", `inat_taxon`, `checked` "2026-12-26", and the IUCN
  assessment link iNaturalist gives (`iucn_url`) when there is one.

## Pages

- `iucn_of()` now uses the hand-checked `facts.iucn` first, else the table. A table category shows as
  "IUCN Red List: Least Concern" (same `sp-iucn` / `sp-cat cat-XX` design), cited to the species' iNaturalist record in
  the page's numbered sources, with the note "Status as recorded on iNaturalist from the IUCN Red List (checked 26 Dec
  2026)" and the existing "Search the IUCN Red List" link.
- The same category is used everywhere the page shows it: hero Status, Quick facts "Conservation", the Conservation
  section and the Compare table's "IUCN Red List" row.
- Species SnakeList lists as extinct but the IUCN still lists as Critically Endangered (*Borikenophis sanctaecrucis*,
  *Erythrolamprus cursor*) show SnakeList's "Extinct since ..." first and the IUCN category after it.
- New badge colours for EX and EW (none existed). "Not evaluated in our data" stays only for species with no status in
  either source.
- Genus, family, country and category pages do not show or count IUCN statuses (checked: no `iucn` / "Not evaluated"
  in build_regions.py, build_categories.py, tools/build_*.py, species/sp.js). The five "pro" design pages
  (tools/species_pro.py) use their own checked `data/species-pro/<id>.json` categories, which all agree with the table.

## Counts (catalog: 4,294 living + 6 extinct + 301 fossil species)

- Table: 3,395 species with a category - LC 2,192, DD 642, EN 170, VU 162, NT 143, CR 82, EX 4, EW 0.
- Living species with a status on their page: 3,389 of 4,294 (LC 2,192, DD 642, EN 170, VU 162, NT 143, CR 80).
- Living species still "Not evaluated in our data": 905 (747 have an iNaturalist taxon without a global IUCN category,
  157 have no exact-name iNaturalist taxon, 1 is recorded as Not Evaluated). 905 generated pages carry the wording.
- SnakeList-extinct species: 6 (EX 4, CR 2). Fossil species: not applicable.

## Cross-check

Spot checks (table): notechis-scutatus LC, naja-naja LC, ophiophagus-hannah VU, python-bivittatus VU,
crotalus-adamanteus LC, dendroaspis-polylepis LC, bothrops-insularis CR, eunectes-murinus LC, vipera-berus LC,
boa-constrictor LC, bitis-gabonica VU, python-regius NT, vipera-latastei VU, crotalus-catalinensis CR,
bothrops-alcatraz VU, vipera-kaznakovi EN, vipera-ursinii VU, oxyuranus-microlepidotus LC, pseudonaja-textilis LC,
bolyeria-multocarinata EX. epicrates-inornatus has no entry (no global IUCN category found), so it still says
"Not evaluated in our data".

Hand-checked species-info `facts.iucn`: all 16 with a category agree with the table (no conflicts). bitis-gabonica's
species-info fact has no category ("Assessed in 2021 - category not confirmed by SnakeList"), so its page uses the
table's VU, which agrees with its checked species-pro account (VU, 2021).

## Tests

- `tests/iucn-p26.js` (12 pages incl. notechis-scutatus, hand-checked, CR, EN, EX, DD, extinct+CR, and achalinus-fani
  with no status): 124 passed, 0 failed.
- `tests/species-p18.js` 572/0; `tests/seo-species-p24.js` 39/0; `tests/species-v704.js` 266/0 (one run had 1
  failure in the app photo viewer's navigation timing, passed on re-run, unrelated). `tests/species-v698.js` stops at
  a missing `#venom` TOC link on the cobra page - the page's sections are identical before and after this change, so
  that old test was already out of date.
