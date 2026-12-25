# Sightings p25 (25 Dec 2026): where live iNaturalist sightings were still missing + Sightings controls in SnakeList's look

Eduardo, 25 Dec: live iNaturalist sightings are still missing; and "the sightings look weird for button, cards it shoud look
snakelist" (screenshot: a plain browser dropdown "All snake families" - white-grey box, black text, square corners).
Branch work only: not deployed, version not bumped, artifact not republished.
Evidence: `docs/evidence/sightings-p25/` (`live-before-*` = https://snakelist.com v7.19 on 25 Dec, fresh browser profile per
run; `after-*` / `real-*` = this branch against the real iNaturalist API; `fixture-*` = the labelled TEST FIXTURE, offline).

## 1. Every place checked on the live site (before)

`tests/sightings-p25-diag.js` (new browser profile per place, desktop 1366, phone 390 + Android 412 with touch, and Portuguese on
the phone; requests to api.inaturalist.org recorded with status and result counts). Raw: `live-before-diag.json`.

| Place (live, 25 Dec) | iNaturalist observation requests | Real observations shown | Verdict |
|---|---|---|---|
| App > Sightings > My Sightings ("Latest snake sightings", p24) | 1 | 8 (all 4 runs) | works |
| App > Sightings > Community | 1 | 24 of 129,164 | works |
| App > Sightings > Explore Map | 2-3 | 21-40 markers | works |
| App > Sightings > Wild Feed | 1 | 12 | works |
| App > Map > Latest (Worldwide) | 1 | 30 | works |
| App > Map > Latest (Near me, Lisbon) | 1 | 7 | works |
| **App > species card > "See more info"** (range sheet) | 0 for the sheet (the 2 seen were the background card-photo finder) | **0** - a map and the country list only | **GAP** |
| **Species pages** (Common Death Adder, Ball Python) | **0** | **0** - no sightings section at all | **GAP** |
| **Country page** (Portugal) | **0** | **0** | **GAP** |
| **State page** (Texas) | **0** | **0** | **GAP** |
| **City page** (Lisbon) | **0** (only a static link "browse on iNaturalist") | **0** | **GAP** |

Same on every device and in Portuguese. The app's Sightings data pipeline works (p24's fix is live); what was missing is every
OTHER place a visitor looks for "has this snake / this place been seen lately": the species' own page and its "See more info"
sheet, and the country / state / city pages - 8,668 species pages, 207 country pages, 2,137 state pages, 1,013 city pages with
no live observation anywhere.

**UI ("looks weird"):** reproduced on the live site. Every `<select>` becomes SnakeList's own dropdown button (v4.80 `sl-dd`),
which COPIES the select's computed look at the moment it is made. Sightings loads `inat.css` / `sj.css` / `latest.css` on demand;
when Community drew its filter bar before `inat.css` had arrived (slow connection, first visit), the button kept the browser's
look for good: `background rgb(239,239,239)`, `border 1px solid rgb(118,118,118)`, `border-radius 0`, `13.33px Arial` - the
owner's screenshot exactly (`live-before-ui-community-phone.jpg`). Also browser-default tick box ("Include observations whose
photo can't be shown"), browser date boxes, and the Explore map's marker / cluster buttons in Arial.
`tests/sightings-p25.js` part E against the live site: **8 failures** (`live-before-ui-test.txt`).

## 2. Fixes (this branch)

| Fix | Where |
|---|---|
| **"Recent sightings on iNaturalist" on every living species page** (8,668 pages; in the contents list, before "My sightings"): the 8 most recently OBSERVED research-grade observations of that species (or its subspecies). Asked by iNaturalist taxon id where one taxon has exactly the accepted name (4,143 of 4,601 species, `data/inat-taxa.json`, `tools/inat_taxa.py`), else by name with only that exact name / its subspecies kept. | `sightings/recent.js` (copied into `species/sp.js`), `sightings/recent.css` (into `sp.css`), `build_species.py` (`SX_GROUPS` "recent", `inat_taxa()`), `build_regions.recent_obs()` |
| **"Recent snake sightings on iNaturalist" on country, state and city pages**: snakes (taxon 85553) in the place. Country / state by iNaturalist place id (207 of 210 countries, 1,680 of 2,137 states - matched by exact name + admin level + parent country, `data/inat-places.json`, `tools/inat_places.py`); the other 457 states use their map rectangle and SAY so ("a few observations may come from just across its border"); a city: 10 km round its centre. | `build_regions.py` (region + city pages), `build_species.country_recent()` (country pages), `species/country.js` |
| **App: "Recently seen on iNaturalist" in the species sheet ("See more info")**: 4 newest research-grade observations of that species, asked once when the sheet opens (a tap); `recent.js/css` load on first use only. A snake with no common name is asked by its scientific name (not "No common name"). | `snakelist-synced.html` (`SL_P25_SHEET`, one call in the sheet's `show()`) |
| Each card: photo only when ITS licence is CC0 / CC BY (tools/licence/policy.py) with "Photo: <photographer> · CC BY 4.0 / CC0 1.0" (deed link); other photos -> a slim "Photo on iNaturalist" band linking to the observation; common + scientific name; "Observed <date>" (+ "uploaded <date>" when another day); iNaturalist's public place text - obscured / private / threatened-species records show only its last two parts + "approximate (obscured by iNaturalist)", never coordinates; "by <iNaturalist login>" (no SnakeList account is made for anyone); Research Grade; "View original observation". Count line uses iNaturalist's own total; "See them all on iNaturalist" opens the same search there. | `recent.js` `card()` |
| Rules: real public observations only (API v2), nothing made up; ONE request per page view, sent only when the section scrolls into view (250 px ahead) - readers who never get there, and crawlers (user-agent check), cost iNaturalist nothing; 15-minute copy in sessionStorage; the page raises SL_INAT_BUSY / `__p25at` so the background card-photo finder waits; loading skeleton, empty text ("No research-grade observations of ... yet"), error "iNaturalist is temporarily unavailable. Nothing old or made up is shown instead." + Try again. Static text + iNaturalist link stay for no-JS readers / search engines. Portuguese words of its own (marked translate="no" so the page's Google translation does not translate them twice). | `recent.js` |
| **Sightings controls in SnakeList's look** (light + dark): `!important` rules for every Sightings dropdown button (Community / Explore / Wild Feed filters, journal sort, year, Map > Latest "By") - surface colour, 1px sage border, 10px corners, Inter 14px, 40px tall, green hover / open ring - so they are right whenever the stylesheet arrives; SnakeList tick boxes (rounded, green tick); date boxes without the browser look (dark calendar icon at night); map markers / clusters in Inter. Cache-busting `?v=p25` for sj/inat/latest. | `sightings/sj.css`, `inat.css`, `latest.css` (same block in each), `snakelist-synced.html` + `sightings/sj.js` (version strings) |
| The offline claude.ai copy leaves `recent.js/css` out (file limit; needs the live API) and its sheet says so honestly. | `tools/build_artifact.py` |

Not changed: Community cards, Explore Map, Wild Feed, Map > Latest, My Sightings' Latest strip (all already real, verified again
below).

## 3. After (this branch, real iNaturalist API)

`after-diag.json` (same diagnosis script against the branch build): every place now shows real observations -

| Place | desktop | phone 390 | Android 412 | phone pt |
|---|---|---|---|---|
| Species page (Common Death Adder) | 1 request, 8 | 1, 8 | 1, 8 | 1, 8 |
| Species page (Ball Python) | 1, 8 | 1, 8 | - | 1, 8 |
| Country (Portugal, place 7122) | 1, 8 | 1, 8 | 1, 8 | 1, 8 |
| State (Texas, place 18) | 1, 8 | 1, 8 | - | 1, 8 |
| City (Lisbon, 10 km) | 1, 8 | 1, 8 | 1, 8 | 1, 8 |
| App species sheet (first card's species) | 1, 4 | 1, 4 | 1, 0 (*) | 1, 3 |
| App Sightings views + Map Latest | unchanged: 8 / 24 / 22-41 / 12 / 30 / 7 | | | |

(*) the diagnosis run that exposed the "No common name" bug - fixed and covered by test D afterwards.

Real observation ids shown (re-read from /v1/observations/<id>: research grade, Serpentes): species page / sheet
421316525 (Acanthophis antarcticus, lynchyw1ldlife, observed 2026-12-22), 421121073, 420747021, 420862281; Portugal 421648397
(Natrix astreptophora astreptophora, rafael2002, 2026-12-24), 421633549 (Hemorrhois hippocrepis, mimal, 2026-12-24); Texas
421653689 (Nerodia fasciata), 421562945 (Pantherophis emoryi); Lisbon 421633549, 421606598. All in `real-p25-ids.json`.

## 4. Tests

- `tests/sightings-p25.js` (new; fixture `tests/fixtures/inat-p25-fixture.json`, labelled TEST FIXTURE): **93 passed, 0 failed**
  (A species page desk + phone + pt, B error / Try again / empty / crawler / name-only species, C country / state / city desk +
  phone, D app sheet desk + Android + no-common-name, E every visible Sightings control with the stylesheet 4 s late, light +
  dark, desktop + phone). `REAL=1`: **72 passed, 0 failed** (incl. re-read of 3 ids). Against the LIVE site part E: 8 failures
  (the bug), against the branch: 0.
- Final build, same server (port 9861): `tests/sightings-p24.js` fixture 29/0, REAL 21/0; `tests/sightings-p22.js` (real API)
  61/0; `tests/map-p24.js` 131/0; `tests/seo-p19.js` ALL PASSED; `tests/gallery-p24.js` 76/0.

## 5. Still blocked / not done

- SnakeList member sharing (Community > SnakeList members, profiles, follows): needs the Firestore rules / functions deployed
  (SL-PUB2) - unchanged, still "Community sharing opens soon".
- Most recent iNaturalist photos are CC BY-NC (iNaturalist's default), which SnakeList's licence rule does not show, so many
  cards show the "Photo on iNaturalist" band instead of a picture. Asking only for CC0 / CC BY photos would make the list no
  longer "the most recent sightings", so it was not done.
- 457 state pages without an exact iNaturalist place use their map rectangle (said on the page); 3 countries (Crimea, Southern
  Kuril Islands, Northern Mariana Islands) and 4 states without a rectangle have no live section.
- The app's own Portuguese for the Sightings views is still English (as in p24).
