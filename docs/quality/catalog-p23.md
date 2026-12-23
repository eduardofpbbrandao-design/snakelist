# Catalog p23: why species went missing in parts of SnakeList, and a check that stops it (23 Dec 2026)

Checklist rows D23-CAUSE, D23-SELFDIFF, D23-CENTRAL, D23-ADD, D23-SEARCH, D23-PAGES, D23-COUNTS, D23-USERDATA, D23-TESTS,
D23-PHOTOS, D23-SEEMORE. Status of the whole round: **TESTED - NOT DEPLOYED** (worktree branch; the lead merges and publishes).

Eduardo (23 Dec): "SNAKELIST STILL HAS MISSING SPECIES, EVEN FROM ITS OWN ALL SPECIES PAGE ... EVEN SOME SPECIES THAT APPEAR ON
THE 'ALL SPECIES IN SNAKELIST' PAGE ARE MISSING FROM OTHER PARTS OF SNAKELIST. DO NOT JUST UPDATE THE SPECIES COUNT AGAIN.
Identify the actual cause instead of guessing." and "In the species page of snakelist each family should have a see more
instead of showing hundreds of species or thousands."

| Item | Class | Why |
|---|---|---|
| `SL_LIGHT.nameText(card, 1)` (the app's "scientific name of a card") | REBUILD (one line) | returned the words "No common name" for 713 species - the main cause found |
| 4 code paths reading `.card-sci` directly (sightings photo, Pick-a-city search x2, "Could be confused with") | POLISH | same cause |
| Search text of each card | POLISH | 23 names of former (merged) cards found nothing |
| Camera ID results | POLISH | 16 recogniser classes under merged old ids were thrown away |
| Red List / sightings name matching | POLISH | an iNaturalist name that is SnakeList's older name for a renamed species matched nothing |
| About SnakeList description | POLISH | still said "4,098 living ... (and 175 extinct)" |
| All species page | POLISH | each family: 15 names + "See more (N)" / "See less"; every link stays in the HTML |
| New `tools/catalog_consistency.py` + `data/catalog/catalog.json` | NEW | one catalogue as data, and a build check that fails when a species goes missing anywhere |
| Checklist cards, species pages, family/genus/country pages, map counts, 3D, sitemaps | KEEP | compared one by one with the catalogue: they already agree (numbers below) |

## 1. The causes (D23-CAUSE)

Every list on SnakeList is generated from the checklist cards in `snakelist-synced.html` (4,591 cards). I compared each list with
the cards, species by species (`tools/catalog_consistency.py`), and ran the app's real search in a browser for **every one of the
4,591 species by its scientific name** (Playwright on the built `index.html`, 857 s): **4,591 / 4,591 found**, including the cards
far beyond the first 60 drawn. The All species page lists exactly the same 4,591 species as the checklist (0 missing, 0 extra,
0 duplicates, 0 under the wrong family). So the gaps are not on the lists themselves - they are in features that match species
**by name**:

### Cause 1 - "No common name" used as a scientific name (713 species)

A snake with no English name shows its scientific name as its big name and keeps the words **"No common name"** in its second line
(`<div class="card-sci no-common">`, hidden by CSS). The app's helper `SL_LIGHT.nameText(card, 1)` - documented as "1 scientific
name" - returned that second line, so for these 713 species every feature that asked for "the scientific name" got
"No common name":

- **"Similar snakes" / look-alikes**: genus = "No", so e.g. *Atractus dapsilis* got random colubrids
  (*Taeniophallus nicagus, Thamnodynastes ramonriveroi, ...*) and never appeared among its own genus' relatives.
  After: *Atractus badius, A. flammigerus, A. latifrons, A. torquatus, A. snethlageae*.
- **Map species index** (`buildIndex`) and its **Red List / Conservation status** matching: these 713 could never get a status.
- **Community sightings habitat filter** (`sciToId`): sightings of these species were dropped when a habitat was picked.
- Species pickers (pin editor, suggestions) showed "No common name" in place of the scientific name.
- Direct readers fixed too: the Pick-a-city iNaturalist look-ups (would have asked iNaturalist for the taxon "No common name";
  no such species has US states today, so 0 visible cases), the e-mailed sighting photo ("Scientific name: No common name"),
  and "Could be confused with" (same genus / same family label).

Examples (all 713 in `data/catalog/catalog.json`, `common` = ""): *Atractus dapsilis, Tantilla stenigrammi, Erythrolamprus rochai,
Tantilla gottei, Rhadinella xerophila, Achalinus jianghuaensis, Crotalus caliginis, Palaeophis typhaeus*.
**Fix at the source:** `nameText(c, 1)` now returns the big name when the card is a no-common-name card (one place, `light cards`
script); the 4 direct readers use `sciOf()` / `nameText`. No extra override.

### Cause 2 - names of former cards were not searchable (23 names)

107 former cards were merged into another species (`SL_ALIAS`; their saved data and old pages already move to the kept card).
For 23 of them the old scientific name was in no search text, so typing it found **nothing** (before screenshot:
"0 species match"): *Lycodon unicolor* -> *Lycodon aulicus*; *Coluber tisiphone* and *Crotalus aquaticus* -> *Agkistrodon
piscivorus*; *Trigonocephalus cenchris* -> *A. contortrix*; *Boiga walli* -> *B. multomaculata*; *Coluber domicella* and *Natrix
forsteri* -> *Erythrolamprus poecilogyrus*; *Coluber hastatus* -> *Bothrops lanceolatus*; *Coluber hygeiae* -> *Homoroselaps
lacteus*; *Hydrophis neglectus* -> *H. stricticollis*; *Coluber chiametla* -> *Drymobius margaritiferus*; *Coluber doliatus* ->
*Lampropeltis triangulum*; *Leptophis vertebralis* -> *Uromacerina ricardinii*; *Rena affinis* -> *Trilepida affinis*; *Coluber
cupreus* -> *Coronella austriaca*; *Coluber atratus* -> *Ninia atrata*; *Brachyorrhos kuhli* -> *Atractus trilineatus*;
*Hydrophis pelamys* -> *H. platurus*; *Coluber corallinus* -> *Erythrolamprus triscalis*; *Cylindrophis resplendens* -> *C. ruffus*;
*Vipera weigeli* -> *Bothrops atrox*; *Bungarus romulusi* -> *B. caeruleus*; *Coluber merkurensis* -> *Natrix merkurensis*.
**Fix:** the search text of each card now also holds the names of the former cards merged into it (read from `SL_ALIAS`, so a
future merge is covered automatically). They are never counted as species.

### Cause 3 - Camera ID dropped 16 classes

The recogniser (`data/camid2/classes.json`, 3,007 classes) still names 16 merged old ids (e.g. `vipera-walser`, `micrurus-tikuna`,
`thamnophis-lineri`, `plecturus-aureus`). `cardInfo()` found no card and the guess was thrown away. **Fix:** such a class now counts
for the species it is part of (via `SL_ALIAS`), one row per species (probabilities added). The Camera can now name 2,992 species;
the other species were never trained (not enough photos) - by design, reported, not hidden.

### Cause 4 - outside names after a genus move

The Red List status (map and checklist filters) and sightings are matched by the iNaturalist name. When iNaturalist still uses
SnakeList's older name for a renamed species, nothing matched. **Fix:** `window.SL_SYN_ID(name)` - an older name (`#taxo-data`,
`#fossil-names`) reaches its species only if exactly one species lists it AND the species name part is the same (a genus move or
spelling change, e.g. *Adelophis copei* -> *Thamnophis copei*); names shared by several species (*Xenochrophis piscator* is listed
for 5) or with another epithet (splits/lumps, *Ahaetulla nasuta*) are never guessed. Accepted names always win.

### Cause 5 - a stale total in a public page

About SnakeList's description said "all **4,098** living snake species ... (and **175** extinct ones)" - the numbers from before the
19 Dec catalogue round. `build-site.py`'s total fixer did not match the wording ("living" sits between the number and "species"),
and helpers restore `about-snakelist.html` after every build (it was treated as date-only), so even its version line still said
v7.13. **Fix:** the fixer now handles "N living snake species" and "(and N extinct ones)"; `about-snakelist.html` committed rebuilt
(4,284 / 307, v7.16). The new check fails the build if this text ever disagrees again.

### Not a cause (checked, already consistent)

| list | result |
|---|---|
| All species page vs checklist | 4,591 = 4,591, same ids, same families, title/lead counts right |
| Built `index.html` cards | 4,591, same order |
| Species pages | 4,591 pages exist, none a redirect, every one names its scientific name and links its family; **HTTP 200 for all 4,591** from a local server |
| Family pages (40) / genus pages (700) / country pages (210) | every species on its family and genus page; every living species on the page of every country on its card |
| Map counts (`species/place-counts.js`) | 211 countries, living + fossil counts equal the cards |
| 3D profiles | 4,591 / 4,591 |
| Search synonyms (`#taxo-data`, 1,294 older names on 414 cards) and fossil names (21) | every one points to a card and is in its search text |
| Living vs extinct | 4,284 living + 6 historically extinct + 301 fossil; `sitemap-extinct.xml` holds no living species and vice versa |
| The Reptile Database (checklist of 19 Dec 2026, 4,252) | **4,252 / 4,252** accepted names are cards (5 recently extinct ones listed as Extinct: *Bolyeria multocarinata, Borikenophis sanctaecrucis, Clelia errabunda, Erythrolamprus cursor, Erythrolamprus perfuscus*) |
| Fossil catalogue (PBDB) | 135 added + 166 kept fossil names are all cards; the 3 demoted ones (*Macrovipera gedulyi, Morelia antiqua, Crotalus potterensis*) are merged, searchable |

### Explained gaps (not bugs; listed so nobody calls them "missing")

- **1,897 species pages are `noindex`** (1,878 living, 19 extinct/fossil) and not in the sitemaps until their sourced account is
  ready (D19-THIN rule, `data/species-accounts-report.json`). The pages work and the species are in every list and in search -
  but Google does not show them yet. Unchanged this round.
- **4 living species have no country** because The Reptile Database gives no known locality: *Tantilla trilineata* ("Unknown"),
  *Opisthotropis atra* ("unknown"), *Epictia unicolor* ("unknown"), *Indotyphlops filiformis* ("South Asia", type locality
  unknown). They are on the All species page, in search, their family/genus pages - but on no country page, map or quiz. Not invented.
- **37 living cards** are not names on the RDB list (kept and flagged since 19 Dec, list in `catalog-living-p19.md`), e.g.
  *Crotalus caliginis, Pantherophis spiloides, Atractus eriki*.
- **37 fossil snakes** belong to no family (stem snakes, *Najash rionegrina, Coniophis precedens, Boavus brevis*...): "Other snakes".

## 2. Self-diff report (D23-SELFDIFF)

`tools/catalog_consistency.py` writes `docs/quality/catalog-p23-diff.md` + `data/catalog/consistency.json` on every build: all
numbers, every problem (with species names) and every explained gap. Current result: **PASS, 0 problems, 5 notes**.
`--http http://127.0.0.1:PORT/` also requests every species page (all 4,591 answered 200).

## 3. One catalogue (D23-CENTRAL) - what was and was not done

- The authoritative catalogue **is** the checklist cards (one card = one accepted species, stable id). Every generator that builds
  a list or a total (build-site.py, build_species.py, build_regions.py, build_about_stats.py, tools/auto_models.py, the app's own
  scripts) already reads the cards; I found **no separate hardcoded species array** that decides what is listed. Small hand lists
  exist only for extra features and hold ids, not the species list: `QUIZ_KNOWN` (245 ids, quiz difficulty; one stale merged id
  `xenochrophis-piscator`, harmless), `#fame-data` (popularity; includes merged ids, unused), hero photos.
- New `data/catalog/catalog.json` (written by the check on every build, ~1.9 MB): one row per species - id, accepted name, common
  name, family, genus, status (living / extinct / fossil), authority, older names, merged ids, references (RDB / PBDB url), page,
  photo (photo / illustration / none), verification (`rdb`, `rdb-not-listed`, `pbdb:<status>`), indexable.
- Not done (deliberately, too big for a safe surgical change): rewriting the generators to read catalog.json instead of the cards.
  Both carry the same data; the build check guarantees they agree.

## 4. Additions and corrections (D23-ADD)

- **Species added: none.** Verified against the dated snapshot `data/taxonomy/rdb-snakes-2026-12-19.json` (no re-download): every
  one of the 4,252 accepted RDB species already has a card. No fossil species added this round (the 19 Dec PBDB round is complete;
  no new documented species found to add without a new source review).
- Taxonomic corrections: none needed this round.
- Data fixes: 4 English names imported from RDB with a full stop at the end - *Khwarg's Eyelash-Pitviper.*, *Schmidt's
  Coffee-Snake.*, *Ahumada's Alpine Garter Snake.*, *Tudors's Cof- fee-Snake.* - full stops removed (page addresses unchanged).

## 5. Search (D23-SEARCH)

Real app search, built page: all 4,591 by scientific name (full run); plus named tests (tests/catalog-p23.js B): no-common-name
(*Atractus dapsilis*), added (*Achalinus jianghuaensis*), renamed accepted + old name (*Thamnophis copei* / *Adelophis copei*),
synonym (*Xenochrophis piscator*), common name (*Chequered Keelback*), merged former cards (*Lycodon unicolor*, *Coluber tisiphone*,
*Vipera walser*), fossil (*Palaeophis typhaeus*), historically extinct (*Bolyeria multocarinata*, *Erythrolamprus cursor*),
flagged (*Crotalus caliginis*), no-country (*Tantilla trilineata*), genus (*Achalinus*), family (*Cyclocoridae*) - none of them
among the first 60 cards drawn; photo or no photo makes no difference (search reads the card's names, not its picture).

## 6. Pages (D23-PAGES)

All 4,591 species have a working page (checked by file and by HTTP). No page needed repair this round.

## 7. Counts (D23-COUNTS)

Verified, all computed from the cards: 4,591 species = 4,284 living + 307 extinct (6 historically extinct + 301 fossil), 40
families (+ "Other" stem snakes), RDB 4,252 matched. Checked places: About stats JSON, About SnakeList text and description (fixed),
All species title + lead, llms.txt, home description, app count line. The app's line already separates the three numbers:
"4,591 species in SnakeList (4,284 living, 307 extinct) · showing the first 60" and, filtered, "1 species matches · 4,591 in
SnakeList". The build now fails if any of those totals disagree.

## 8. User data (D23-USERDATA)

No id changed this round (fixes are in name matching, not ids). Seeded-profile test (tests/catalog-p23.js E): Seen / Want to see /
Following / a sighting note on a no-common-name species (*Atractus dapsilis*), a renamed one (*adelophis-copei*), an added one
(*achalinus-jianghuaensis*) stay; Seen on the merged old id `vipera-walser` shows on *Vipera berus*, Want to see on
`lycodon-meridionalis` on `lycodon-flavozonatus`; no doubled ids; all still there after a reload.

## 9. Tests (D23-TESTS)

- `tools/catalog_consistency.py` runs **last in build-site.py**; any problem prints `CATALOG FAIL [...]` lines and the build exits
  with status 1 ("BUILD FAILED ..."). Proven: deleting `species/atractus-dapsilis.html` -> `CATALOG FAIL [pages] species with no
  page: 1 atractus-dapsilis`, exit 1. Fails on: duplicate ids/names, living species without family, RDB species without card,
  synonym / fossil name / SL_ALIAS pointing nowhere, search text missing a name, built index.html differing, All species page
  missing/extra/duplicate/wrong family, page missing / redirect / not naming the species / not linking its family / extinct page not
  saying so, family/genus/country page missing a species, map counts, sitemap living/extinct mix-ups, 3D profiles, Camera classes,
  every printed total. `SL_CATALOG_CHECK=0` skips it (debug only).
- `tests/catalog-p23.js`: **56 passed, 0 failed**.
- Existing tests on this branch: catalog-p19 56/0, taxo-p21 48/0, countries-p20 54/0, species-p18 572/0, thinpages-p19 all pass,
  data-seo ALL PASSED, shell-v698 ALL PASSED (first run timed out loading the page under machine load; re-run passed; the
  pre-change build also passed), home-p17 17/0, map-place-species all passed, country-card ALL PASSED.

## 10. See more on the All species page (D23-SEEMORE)

Before: every family listed in full - Colubridae alone 2,304 names; the page was **68,861 px** tall on a computer and **183,433 px**
on a phone. After: each family shows its first **15** species A-Z, then **"See more (N)"** (N = how many more) opens the whole family
in place; **"See less"** folds it (and scrolls back to the heading if you were far below). Families of 17 or fewer show everything
(no button). Page height now **14,250 px** (computer) / **28,264 px** (phone 390). The button is the site's existing small pill
("See all" on species pages), light and dark.
- The page's "Find a snake" search still looks through every name, opens hidden matches and hides the buttons while searching.
- Without JavaScript all 4,591 links are visible (the hiding needs `html.js`), so search engines and no-JS visitors keep every link.
- Family pages (`species/family/*`) already show 60 cards with "Show more" - unchanged (KEEP).

Evidence (`docs/evidence/catalog-p23/`): `before-index-colubridae-{desktop,phone390}.jpg` vs
`after-index-colubridae-{desktop,phone390}.jpg` (+ `-dark`); search `before-search-lycodon-unicolor-*.jpg` (0 matches) vs
`after-search-lycodon-unicolor-*.jpg` (Common Wolf Snake), `before/after-search-coluber-tisiphone-desktop.jpg` (Cottonmouth).

## 11. Photos (D23-PHOTOS) - report only

Living species with a real photo: **1,848 of 4,284**; **2,436 living species have no photo** (placeholder). Extinct/fossil: 0 photos,
307 illustration/placeholder. No photo file is missing. A missing photo never hides a species: every check above counts all 4,591
cards whatever their photo. No photo hunt this round.

## Unresolved

- *Tudors's Cof- fee-Snake* (*Ninia guytudori*), *Central Ameri- can Eyelash-Pitviper* (*Bothriechis nigroadspersus*) and
  *Rahim's Eye- lash-Pitviper*: line-break artefacts from the RDB import. Fixing the words changes the page address,
  which needs a redirect for the old one - left for a round that adds that redirect.
- 108 older names are shared between two cards (RDB lists the old name for both after a split, "partim"): a search for such a name
  shows both species - correct, but the Red List matcher (cause 4) deliberately ignores them.
- 37 living names not on the RDB list, 4 living species with unknown locality, 1,897 noindex pages (above).
