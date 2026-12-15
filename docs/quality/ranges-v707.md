# Ranges v7.07: species countries vs. the published native range

Status: **TESTED - NOT DEPLOYED** (helper "ranges", worktree branch; not pushed, no version bump).

| Item | Class | One line |
|---|---|---|
| Per-species country list (cards `data-countries`) | REBUILD (data) | 311 living species get 900 sourced native countries they were missing (records + published range) |
| Eyelash Viper page | POLISH | Its countries were right for today's taxonomy; the Danger section now explains why WHO 2017 names Mexico..Venezuela |
| Species page "where" list, key facts, map note, legend | POLISH | Added countries marked "published range", heading "Countries where it lives", sources cited; unchanged for the other 3,787 species |
| App Location filter, map counts, country pages | KEEP (code) | No code change: they read `data-countries`, which now holds the native range |

## 1. The problem and its real cause

The brief: the Eyelash Viper (*Bothriechis schlegelii*) page says "found in Colombia and Ecuador" while its Danger
section (WHO 2017) names Mexico, Belize, Costa Rica, Guatemala, Honduras, Nicaragua, Panama, Peru and Venezuela.

**For the Eyelash Viper itself, SnakeList's list is not the error.** The Reptile Database's account
(https://reptile-database.reptarium.cz/Bothriechis/schlegelii, read 14 Dec 2026) gives its Distribution as
"Colombia" and says in its comment: "This formerly widespread (and variable) species was split up into 9 or so species
by Arteaga et al. 2024" and "B. schlegelii was long considered a widespread species throughout central and norther south
America but was restricted to a rather small area in Colombia by Arteaga et al. 2024". The Central American eyelash
vipers are now *Bothriechis nigroadspersus* (Reptile Database: "Mexico (from the isthmus of Tehuantepec south), Costa
Rica, Guatemala, Honduras, Nicaragua, Panama, Colombia"), and Ecuador's are e.g. *B. rahimi* ("Ecuador, SW Colombia").
WHO's 2017 list uses the old, broad species. So adding Mexico to *B. schlegelii* would have been wrong (invented, by
today's taxonomy). What was missing is an explanation on the page; that is added (section 4). *B. nigroadspersus*,
*B. rahimi*, *B. klebbai* and the other split species are **not on SnakeList at all** - adding new species is a separate
job (tools/new_species.py), not done here.

**But the general suspicion was right.** Measured against The Reptile Database for every species, many cards miss
native countries. Examples before this change: the Copperhead (*Agkistrodon contortrix*) only "United States" (it is
native to NE Mexico too); *Achalinus spinalis* only "Vietnam" (Japan and China missing); *Oxyrhopus petolarius* only El
Salvador, Guatemala and Mexico (it ranges to Argentina); the European Adder without Hungary, Czechia, Romania...

**Root cause.** The card attribute `data-countries` predates the repository's history (git starts at v6.42) and no
generator or doc in the repo rebuilds it; the pages have always described it honestly as "countries with records of
it in SnakeList" (and the map as "range records, not sightings"). Whatever records it came from, it was never checked
against a published distribution, so a species whose records cover only part of its range shows only that part - and
the Location filter, the map counts and the country pages (which all read `data-countries`) inherited the gap. The
v7.04 "published distribution" note (build_species.py `pub_missing`) only covered the ~218 species with a reviewed
account.

## 2. Size of the gap (14 Dec 2026, 4,098 living species)

Sources compared: The Reptile Database Distribution row (fetched for all 3,774 cards it has an account for; 3,769 have
a Distribution row; cached in `data/rdb-distribution.json` by `tools/rdb_distribution_fetch.py`, ~1 request/s, 3
workers); GARD 1.7 expert range maps (already in `data/ranges/*.json`, 3,624 species); WHO 2017 Appendix 1
(`data/danger.json` "who" areas).

| Measure | Number |
|---|---|
| Species where The Reptile Database names a native country the card lacks | **395** (1,212 countries) |
| ... added (Reptile Database + GARD or WHO agree) | **311 species, 900 countries** (898 confirmed by GARD, 71 by WHO) |
| ... named only by The Reptile Database, no second source: listed, **not added** | 139 species, 311 countries |
| ... excluded by hand | 1 (Timber Rattlesnake, Canada: extirpated - COSEWIC "Extirpated"; RDB still lists Ontario) |
| Species whose WHO 2017 countries are missing from the card | 84 (180 countries) |
| ... WHO countries that today's Reptile Database distribution also lacks (shown as a note on the page) | 63 species |
| Species with a card country The Reptile Database does not name (not changed) | 457 (887 countries) |

Most added species: *Spalerosophis diadema* 24, *Malpolon insignitus* 22, *Natrix tessellata* 21, *Coronella
austriaca* 20, *Vipera berus* 19, *Psammophis schokari* 17, *Oxyrhopus petolarius* 16, *Zamenis longissimus* 16,
*Acrochordus granulatus* 14, *Platyceps najadum* 14. Countries gaining most species: China 31, Malaysia 28, Vietnam 27,
Colombia 27, Laos 26, French Guiana 23, Thailand 21, Palestine 20, Ecuador 20, Venezuela 20. Mexico gains 14.

## 3. The rule (tools/range_gaps.py -> data/range-additions.json)

A country is added only when (1) The Reptile Database's Distribution row names it as a place the species lives -
"Type locality" lines are dropped, and a clause that says introduced, "?", doubtful, possibly, probably, erroneous,
historic, extinct/extirpated, absent, "not", fide, pers. comm.-style hedges (`UNSURE` regex) is skipped; ambiguous names
are never guessed (Congo, Korea, Virgin Islands, Hispaniola, Jersey, "S Sudan", Georgia in a US range, Mexico after
"New"/"Gulf of", Guinea after "New"/"Equatorial", "Netherlands Antilles"...); **and** (2) a second source agrees: the
GARD range covers part of that country (>= 0.02 square degrees, about 250 km2, or 2% of the range) or WHO 2017 lists the
species there (not WHO's four multi-country lines, which do not say which country); **and** (3) it is not on the card,
not a place the species was introduced to (INVASIVE/INTRODUCED tables, `data-introduced`), and the species is not a
fossil or extinct. Each addition stores `{country, source: "rdb", rdb: <the clause>, also: [gard|who2017]}`; the file
carries the three sources with links. Crimea and the Southern Kuril Islands are never added automatically.

`tools/apply_range_additions.py` writes them into the cards: `data-countries` = records + added (alphabetical),
`data-cadd` = the added ones, `data-ccont` = a continent that had to be added (not for countries on two continents:
Russia, Turkey, Egypt, Kazakhstan, Georgia, Azerbaijan, Indonesia). It is idempotent (re-running gives 0 changes) and
reversible (records = countries minus cadd).

Chosen display: **one corrected native list** (records + published range) feeds the filter, map counts and country
pages, so "a species native to Mexico appears when filtering Mexico". On the species page the added countries stay
distinguishable: they come after the record countries with a small "published range" tag; the heading becomes
"Countries where it lives (N countries: X with records of it in SnakeList, Y more from its published range)"; the map
note names both groups and cites The Reptile Database (species account link) and GARD/WHO as used; key facts and hero
say "Native to N countries" instead of "Recorded in". Pages of the other 3,787 species keep the old wording.

## 4. Eyelash Viper page

Range unchanged (Colombia, Ecuador). In Danger to humans > Medical significance, after the WHO sentence:
"WHO's list dates from 2017, and names and ranges have been revised since: this species' current distribution in The
Reptile Database does not include Mexico, Belize, Costa Rica, Guatemala, Honduras, Nicaragua, Panama, Peru and
Venezuela. The Reptile Database: "B. schlegelii was long considered a widespread species ... restricted to a rather
small area in Colombia by Arteaga et al. 2024"." The same note (without the quote unless the database's comment says
split/restricted) appears for the 63 species in `who_outside`.

## 5. Evidence

`docs/evidence/ranges-v707/`: eyelash-range-before (unchanged after, so no after copy), eyelash-danger-before/after, achalinus-range-before/after,
copperhead-range-after, mexico-filter-before/after (Mexico + search "copperhead": 0 before, Copperhead and
Broad-banded Copperhead after).

## 6. Tests (run one at a time on the built site, 15 Dec 2026)

| Test | Result |
|---|---|
| tests/ranges-v707.js (new) | 47 pass / 0 fail: sources; every addition RDB + GARD/WHO; cards in app and index.html; no fossil/extinct touched; Eyelash Viper unchanged + WHO note; Copperhead, Broad-banded Copperhead, *Achalinus spinalis*, *Ahaetulla prasina* pages; Mexico country page; Mexico filter 453 = 439 records + 14 published range, Japan 39 = 36 + 3 (desktop and phone), search spot checks; no console errors |
| tests/danger-v706.js | 91 / 0 |
| tests/danger-filter-v706.js | 77 / 0 (first run aborted on one page navigation, a rerun passed) |
| tests/species-v704.js | 266 / 0 |
| tests/new-filters.js (PAGE=index.html) | 87 / 0 |
| tests/shell-v698.js index.html | ALL PASSED (Viper + Asia count now 176 at every width: continents gained by added countries) |
| tests/ui-v704.js | part 2: 370/0, part 3: 10/0, part 4: 52/0; part 1: 293/0 on a rerun (the first run's browser was closed mid-run at 390 dark around the container restart: 268/1) |
| tests/map-place-species.js | all passed |
| tests/country-card.js | ALL PASSED |
| tests/data-seo.js | 2 fail, both already failing before this work (species-page images without alt text; about page "1,780"). **Changed on purpose:** the two Asian Vine Snake checks now expect "Native to 13 countries", the records/published-range heading and India still told apart |

## 7. Limits (honest)

- The Reptile Database is the authority for "native"; the second source only guards against my text parsing. GARD is
  2017 taxonomy, so for recently split species both can be broad in the same way - an addition can still reflect an old
  broad species where the database has not split it. The parser is conservative but not perfect; every addition keeps
  its clause so it can be checked.
- 311 RDB-only countries were not added (no second source). A reviewer could accept many of them.
- 887 card countries that The Reptile Database does not name were left alone: some are real records, some may be old
  taxonomy (for example Ecuador for *B. schlegelii*, now *B. rahimi* by the database). Removing them needs a review.
- Country pages' lead still says "N snake species recorded in X in SnakeList"; the app map's "(range records, not
  sightings)" caption was not changed. The species count per country now includes the published-range species.
- The new split eyelash vipers (and other recent splits) are missing species, out of scope here.
- The fetch is a cache of 14 Dec 2026; re-run `python3 tools/rdb_distribution_fetch.py` (skips cached ids) after deleting
  entries to refresh, then `python3 tools/range_gaps.py && python3 tools/apply_range_additions.py && python3 build-site.py`.
- Found in passing (not changed): `data/danger.json` gives WHO's line "Aruba, Martinique, Saint Lucia, Trinidad and
  Tobago" to every species on it, so e.g. *Lachesis muta* shows WHO Category 2 in Aruba and Saint Lucia, though WHO
  writes "(Trinidad)" next to it. tools/build_danger.py should split that line by the island in brackets.
