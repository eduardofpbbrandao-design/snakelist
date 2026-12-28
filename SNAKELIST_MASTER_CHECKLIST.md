# SnakeList - MASTER DEVELOPMENT CHECKLIST (Parts A-U, + V accessibility, W testing)

**The central reference for SnakeList development** (Eduardo, 24 Dec 2026: "I DO NOT WANT YOU TO FORGET A SINGLE IMPORTANT REQUEST"). Brief: `docs/requests/2026-12-24/08-master-checklist.md`. Generated from `data/master-checklist.json` by `python3 tools/build_master_checklist.py` - edit the JSON, not this file.

The detailed history (every request since 30 Nov with its row id, e.g. D24-SEO, F12, R45) stays in `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`; each item below links to those row ids. Requests: `docs/requests/`; quality write-ups: `docs/quality/`; evidence: `docs/evidence/`.

Last updated: 2026-12-28 (UTC): layout-p28 + quiz level deployed; O07 verified live, H14 live matrix 779/5 (Cabin pile open)

## How to use (every session)
- Before: read this file, review the P0/P1 items and the Top 10, pick items, check dependencies.
- After: update each touched item (status, files, tests run, deployed?, verified live?, remaining problems), regenerate, commit.
- Never mark VERIFIED COMPLETE because code was written or a fix was claimed: only with a test you ran or a live check on https://snakelist.com, written as evidence with the date.
- Never silently delete unfinished items or reset the checklist. Newer corrections from Eduardo win (hover = short description only; natural-colour filters, not neon and not near-black; adding a species = full integration; a selected map region is never "your location"; New Year celebration for every 1 Jan visitor).
- Never claim "everything is fixed", "all snakes have 3D models", "all species have photographs", "Google indexing is complete", "every page works" or "every feature is finished" unless demonstrably true.
- Statuses: NOT STARTED / IN PROGRESS / BLOCKED / IMPLEMENTED, NOT VERIFIED / VERIFIED COMPLETE. Priorities: P0 critical broken (routes, lost data, language resets, broken filters/search, false location claims, navigation failures); P1 important incomplete; P2 big UX; P3 refinement. Real deadlines (Christmas, New Year, Three Kings) raise an item; decoration never permanently displaces major bugs.

## PROGRESS SUMMARY (computed from the 255 entries below)

| Status | Items |
|---|---|
| NOT STARTED | 28 |
| IN PROGRESS | 94 |
| BLOCKED | 6 |
| IMPLEMENTED, NOT VERIFIED | 109 |
| VERIFIED COMPLETE | 18 |
| **Total** | **255** |

- Critical unresolved (P0, not VERIFIED COMPLETE): **18** - A09, E10, H14, I10, J05, J06, K01, M04, M05, P0-3DMAP-01, P0-3DMAP-02, P0-3DMAP-03, P0-3DMAP-04, P0-3DMAP-05, N01, N19, N20, U13
- By priority: P0 26, P1 103, P2 106, P3 20
- Per part (verified / total): A 3/10; B 0/6; C 0/10; D 1/12; E 3/19; F 3/24; G 3/8; H 1/14; I 0/12; J 0/11; K 0/9; L 0/5; M 0/17; N 1/20; O 1/7; P 0/9; Q 0/11; R 0/7; S 0/9; T 0/7; U 1/17; V 0/6; W 1/5
- Legacy rows still open in the old tracker (appendix, not counted above): 453 (79 of them in helper sections whose work a later release shipped)

## TOP 10 UNRESOLVED SNAKELIST PROBLEMS (ranked by impact and urgency)

| # | Item | Priority | Status | Why now | Related |
|---|---|---|---|---|---|
| 1 | J06 25 Dec: "MERRY CHRISTMAS!" + Christmas Day panel (snow, tree, branding) | P0 | IN PROGRESS | Christmas Day is today: the greeting is live, but the Christmas Day panel art, the timeline (New Year countdown already shown on 25 Dec; brief says from 26 Dec) and the New Year countdown identity (K01, 26 Dec 00:00) are unverified; 3 launch-dec1 checks still fail. | J05, K01 |
| 2 | N01 Diagnose why Eduardo sees no real iNaturalist observations; fix the root cause | P0 | IN PROGRESS | P0 Sightings: Eduardo still reports no real iNaturalist observations; desktop Community works live, so the failing screen/device must be found and proven fixed on phone + desktop. | N19, N09 |
| 3 | M04 Wrong automatic location ("Guarda") - find and fix the root cause | P0 | IN PROGRESS | False location claim: wrong automatic location ("Guarda") and Selected region shown as "your location" (P0 class: false location claims). | M05, I10 |
| 4 | F09 Make the 1,897 noindex species pages indexable with real sourced content | P1 | IN PROGRESS | SEO: 1,897 of 4,591 species pages are noindex and absent from sitemaps; species pages cannot rank if they are not indexable. | D01, F01 |
| 5 | F04 Unique, correct titles for every species | P1 | IN PROGRESS | SEO titles: 108 indexable pages (162 total) omit the scientific name - including Eduardo's own example Bothrops pauloensis. | F16, E19 |
| 6 | A03 Lycodon penrissenensis, Gloydius shambhala, Dendrelaphis beddomei | P1 | IN PROGRESS | Newly described species missing live (Lycodon penrissenensis absent; G. shambhala + D. beddomei held as pending) + 8 more pending; policy decision needed. | A04, B02 |
| 7 | K06 Automatic celebration for every 1 Jan visitor, once, after the opening; Skip; Replay; not on every refresh | P1 | IN PROGRESS | New Year celebration for every 1 Jan visitor (Skip/Replay, once per visitor), preview to Eduardo before it goes live; deadline 1 Jan. | K03, K05 |
| 8 | H09 No clipping or horizontal overflow | P2 | IMPLEMENTED, NOT VERIFIED | Overlapping buttons/panels anywhere (D24-NOOVERLAP), incl. the filter hover card covering the second filter row. | E07, Q04 |
| 9 | C01 Photo coverage report with real numbers and exact names | P1 | NOT STARTED | Photos: 2,436 living species have no photo; no coverage report with names; galleries with several photos not live yet. | C02, C05 |
| 10 | T02 S icon / favicon sharp at 16-512 px | P2 | IMPLEMENTED, NOT VERIFIED | Logo: website pages show letters instead of the real snake-S logo (Eduardo, 24 Dec). | G01, U01 |

## RECENTLY VERIFIED IMPROVEMENTS (tested only)

- **A01** No accepted living species missing vs the dated Reptile Database snapshot - tools/catalog_consistency.py run 24 Dec: "4591 species = 4284 living + 6 extinct + 301 fossil, 40 families - 0 problem(s), 5 note(s)"; live homepage shows 4,591 cards. Snapshot is 19 Dec: species described later are A03/A04. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **A07** Every accepted species in A-Z and the main checklist (no one-catalog-only species) - catalog_consistency 0 problems (24 Dec run); live /species/ index has per-family "See more (N)" lists; live homepage 4,591 cards. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **A08** Accurate counts everywhere, generated from the catalogue - Live homepage text "4,591 species in SnakeList (4,284 living, 307 extinct)" (screenshot 24 Dec) = catalog.json; consistency check 0 problems. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **D12** Species routes work: 200 for existing pages, real 404 for missing, refresh works - Live 24 Dec: 11 species URLs (corn snake, king cobra, green anaconda, inland taipan, ball python, Bothrops pauloensis, 6 random sitemap URLs) = 200, extensionless and .html; /species/no-such-snake-xyz = 404 "Page not found - SnakeList" with robots noindex. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **E01** No neon in the filter buttons (permanently) - tests/neon-p23.js run against snakelist.com 23 Dec = 63/0 (D23-NEON-NOW); live screenshot 24 Dec (light, 1366) shows calm sage buttons. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **E05** Hover = short description only - Live 24 Dec, 1366: hovering "Snake family" shows "Filter snakes by family, including Viperidae, Elapidae, Colubridae, Pythonidae and more."; 0 panels open. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **E06** Click opens the filter panel - Live 24 Dec: click on "Snake family" -> 1 panel open. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **F02** A permanent page per accepted species with a stable URL; direct links + refresh work; no login - Live 24 Dec: /species/corn-snake-pantherophis-guttatus (and .html) 200; /species/pantherophis-guttatus (scientific-name slug) is a noindex meta-refresh stub to the canonical page. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **F05** Titles for species without common names - Live: "Atractus dapsilis – Range & Facts / SnakeList" (index,follow). _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **F07** Meaningful HTML for crawlers (static), interactivity kept - curl of the live corn snake page: H1, scientific name, description, canonical, JSON-LD (Taxon, BreadcrumbList, ImageObject, WebPage) in the first response. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **G02** Language persists after refresh, across pages and on return - Live 24 Dec with sl-lang=pt: corn snake page title "Cobra-do-milho (Pantherophis guttatus) – Fotos, Distribuição e Informações / SnakeList", h1 "Cobra-do-milho", googtrans=/en/pt; still Portuguese after a reload. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **G04** No translated-route 404s; links built from stable ids - Live 24 Dec: Eduardo's URL /species/jararaca-do-cerrado-paulensis-bothrops-paulensis -> HTTP 404 page that forwards to /species/cerrado-lancehead-pauloensis-bothrops-pauloensis (correct species). GitHub Pages cannot send a 301, so search engines see a 404 for that wrong slug (acceptable: it is not a canonical URL). _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **G07** Scientific names never translated - Live 24 Dec (Portuguese): h1 translated, ".sp-sci" stays "Pantherophis guttatus (Linnaeus, 1766)". _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **H01** Install page: one consistent theme (no dark/light mix) - also Part S - Live 24 Dec, 390 px phone, device scheme set to the opposite: snakelist.theme=dark -> body + header rgb(16,42,32); =light -> rgb(245,245,238); screenshot shows a consistent dark page. _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **N02** Real public iNaturalist snake observations with real names, dates, attribution and source links - Live 24 Dec, desktop 1366, /?tab=sightings&sj=community: 24 cards, API responses 200; e.g. 421674429 Terciopelo (Bothrops asper), jayjt, 19 Dec 2026, Quepos, Costa Rica, "Photo: jayjt · CC BY 4.0", link https://www.inaturalist.org/observations/421674429 - matches /v1/observations/421674429 (Bothrops asper, jayjt, 2026-12-19). Also 421665774 North American Racer (Research Grade), 421660899 genus-level "Identified only to genus level". _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **O07** Settings -> Quiz & Learning -> Snake Knowledge Level (28 Dec brief 03, part 1) - Helper layout-p28 (worktree, not deployed): tests/quiz-level-p28.js 29 passed / 0 failed locally (account part with a stubbed account). Not checked on the live site yet. / 28 Dec LIVE: tests/quiz-level-p28.js against https://snakelist.com/ 29 passed, 0 failed (deployed c1b7b70ec). _(2026-12-28)_
- **U10** Live site = repository release (no stale deployment) - Live https://snakelist.com/version.json {"v": "7.19"} = repo version.json (24 Dec). _(live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_
- **W03** Catalog consistency gate in the build - build-site.py line 620 runs tools/catalog_consistency.py; run 24 Dec: 0 problems, 5 notes. _(tool run 24 Dec)_

## REPO vs LIVE DISCREPANCIES AND NEW FINDINGS

- D24-SIGHTINGS says Sightings is broken, but on 24 Dec the live Community section loaded 24 real iNaturalist observations (API 200, ids match the API). The broken screen still has to be identified (N01).
- 162 species pages (108 indexable) have titles without the scientific name, e.g. live "Cerrado Lancehead (pauloensis) – Photos, Range & Facts | SnakeList" (F04). Not in any earlier tracker.
- All 5 sitemaps carry lastmod 2026-12-19 although pages changed up to v7.19 (24 Dec); helpers restore data/sitemap-dates.json + sitemap.xml after building (F08).
- Old or translated species slugs are resolved by the 404 page in the browser; the HTTP status stays 404 (GitHub Pages cannot send 301). Scientific-name slugs are noindex meta-refresh stubs (F02, G04).
- Internal notes (/CLAUDE.md, the checklists, /docs/quality/*) are publicly reachable on snakelist.com (U16, D21-NOINTERNAL still IN PROGRESS).
- On 25 Dec the live homepage shows "TIME UNTIL NEW YEAR" next to "MERRY CHRISTMAS FROM SNAKELIST!"; brief 02.13 asks for the New Year countdown from 26 Dec (J06).
- Install page phone mockup shows "V7.04"; the site is v7.19 (S02).
- Filter hover description card visually covers the "Other filters" button and the results line at 1366 px (E07) although D22-FHOVER is VERIFIED LIVE.
- Older tracker rows still say IMPLEMENTING / NOT STARTED / TESTED - NOT DEPLOYED for work that later releases may have shipped (see the legacy appendix); they were not re-checked one by one in this audit.
- data/new-species.json holds 10 peer-reviewed 2025-2026 species as "pending" until The Reptile Database lists them; brief 04 asks to add genuinely new species now (A04: decision needed).

## STANDING RULES (apply to every item; not counted as tasks)

- Keep SnakeList's identity; visual-identity changes (colours, buttons, cards, logo, favicon, tabs) are shown as current / last good / proposed and deployed only after Eduardo approves (rules-p22; D22-COMPARE).
- Do not change the main wordmark logo (rules-p22; D22-LOGO).
- Never publish or enable a video without Eduardo's explicit approval (VID-NEVER).
- No neon; no near-black buttons; natural, coordinated SnakeList greens (D23-NEON-NOW).
- No hover title= tooltips; a small styled description under a filter button is wanted (rules-p22).
- No fake data: no invented observations, photos, species facts, rankings, popularity or Search Console numbers.
- Adding a species means full integration everywhere (brief 05), not a name in a list.
- Never promise a Google position; no keyword stuffing (briefs 03, 07).
- Versioning: bump .sl-ver only for a verified public release, with honest NEWS (CLAUDE.md).

## OPEN DECISIONS / UNCERTAINTY (documented, not invented)

- Which Sightings screen Eduardo sees empty (N01).
- Canonical slug policy: keep "<common>-<scientific>" or switch to scientific-only (F03).
- Whether to add species not yet in The Reptile Database (A04).
- Whether "Bothrops paulensis" is only a misspelling or an attested older spelling (E19).
- Search Console data: no access, so indexing/ranking status is unknown (F14, F15).
- Older rows marked DONE/TESTED by earlier sessions were not all re-checked; they are IMPLEMENTED, NOT VERIFIED here unless a live check was run in this audit.

## Acceptance evidence for major items
- Language: pick a language -> species page -> refresh -> another page -> return later: still that language; scientific names untranslated; no 404 (G02, G04).
- Species integration: brief 05.14 checklist for each added species on the live site (A-Z, checklist, search, page, family, geo, filters, quiz, photo, credits, gallery, sitemap, languages, user data) (B02, B06).
- Photos: coverage report with real numbers + exact names; licence + credit per image (C01, C03).
- SEO: live titles/descriptions/canonicals/sitemap entries for named species; Search Console numbers only with access (F01-F16).
- Christmas / New Year / Three Kings: simulated-time runs at the 8 transition instants (Europe/Lisbon), incl. a later 1 Jan visitor, desktop + phone screenshots (J05, J06, K06, L05).
- Map labels: Your location vs Selected region vs Map view with screenshots (M05).
- UI: screenshots at 320/390/768/1366/1920, light + dark, before/after (H09, Q04).

## Part A - Species database and taxonomy

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| A01 | No accepted living species missing vs the dated Reptile Database snapshot | P1 | VERIFIED COMPLETE | Every accepted species in the dated RDB snapshot is a SnakeList card; the build fails if one would disappear. | data/catalog/catalog.json, tools/catalog_consistency.py, build-site.py | tools/catalog_consistency.py run 24 Dec: "4591 species = 4284 living + 6 extinct + 301 fossil, 40 families - 0 problem(s), 5 note(s)"; live homepage shows 4,591 cards. Snapshot is 19 Dec: species described later are A03/A04. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-ADD, D19-CAT-LIVING, D23-TESTS |
| A02 | Documented extinct / fossil species complete (PBDB + papers) | P2 | IMPLEMENTED, NOT VERIFIED | Species (not genera), fossil vs historical extinction vs synonym vs doubtful labelled; no invented modern data. | data/fossil-catalog/, tools/ | PBDB round of 19 Dec (134 added). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit. Brief 04.3 asks to keep improving. | D19-CAT-EXTINCT, D23-ADD |
| A03 | Lycodon penrissenensis, Gloydius shambhala, Dendrelaphis beddomei | P1 | IN PROGRESS | Verified accepted status; added with full integration (Part B); pages live; proof table (name, year, source, previously present?, URL, photo, verified live). | data/new-species.json | Live 24 Dec: /species/lycodon-penrissenensis, /species/gloydius-shambhala, /species/dendrelaphis-beddomei all 404. G. shambhala + D. beddomei are in data/new-species.json "pending" (held: not yet in The Reptile Database); L. penrissenensis is not in the data at all. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D24-NEWSPECIES |
| A04 | Other 2024-2026 descriptions, elevations, resurrections, genus transfers | P1 | IN PROGRESS | Every newly described species found and decided (added / held with reason); reassignment is not counted as discovery. | data/new-species.json | data/new-species.json: 30 added, 10 pending (Gloydius shambhala, G. alticola, Achalinus fani, Trimeresurus anantambanii, Dendrelaphis beddomei, Ovophis orlovi, Indotyphlops orlovi, Dinodon orlovi, Calamaria flavicollaris, Trimeresurus hongheensis). DECISION NEEDED: the pipeline holds species until The Reptile Database lists them; Eduardo asked to add peer-reviewed new species now. | D24-NEWSPECIES |
| A05 | New description vs reassignment vs newly added to SnakeList distinguished | P2 | IN PROGRESS | Each record says which it is; UI labels follow. | data/new-species.json, build_species.py | "Scientifically described in YEAR" box + NEW SPECIES tag exist (F70-F72, v6.64); no "newly added to SnakeList" label yet. | F70, F71, F72, D24-NEWSPECIES |
| A06 | Names, synonyms, duplicates, outdated combinations | P2 | IN PROGRESS | Accepted names current; old names searchable synonyms; no duplicates; flagged names resolved. | data/catalog/catalog.json | 17 renames resolved (D21-RENAMED17). 37 species "rdb-not-listed (kept, flagged for review)" in catalog.json still unresolved. | D21-RENAMED17, D23-CAUSE |
| A07 | Every accepted species in A-Z and the main checklist (no one-catalog-only species) | P1 | VERIFIED COMPLETE | All species page = checklist; every species has a page and a search name. | species/index.html, data/catalog/consistency.json | catalog_consistency 0 problems (24 Dec run); live /species/ index has per-family "See more (N)" lists; live homepage 4,591 cards. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-SELFDIFF, D23-SEEMORE |
| A08 | Accurate counts everywhere, generated from the catalogue | P1 | VERIFIED COMPLETE | Living / extinct / total identical everywhere; build fails on a mismatch. | build-site.py, tools/catalog_consistency.py | Live homepage text "4,591 species in SnakeList (4,284 living, 307 extinct)" (screenshot 24 Dec) = catalog.json; consistency check 0 problems. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-COUNTS, D19-CAT-COUNTS |
| A09 | Stable ids; user data (Seen, Want, Following, sightings, achievements) survives renames | P0 | IMPLEMENTED, NOT VERIFIED | Merged/renamed ids migrate; no doubles; survives reload. | snakelist-synced.html, data/catalog/catalog.json | tests/catalog-p23.js E (23 Dec). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23-USERDATA, D19-CAT-USERDATA |
| A10 | Repeatable reviewed taxonomy update process | P2 | IMPLEMENTED, NOT VERIFIED | Import dated checklist -> compare -> report -> approve -> import -> pages/search/sitemaps -> consistency tests; never auto-add unverified names. | data/new-species.json (_pipeline), tools/ | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D19-CAT-WORKFLOW |

## Part B - Complete species integration (adding a species = full integration)

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| B01 | One canonical species record feeds every feature | P1 | IN PROGRESS | Checklist, A-Z, search, family/genus/country pages, filters, quiz, map, 3D, sightings, sitemaps all read the same record; no separate outdated arrays. | data/catalog/catalog.json, build-site.py | catalog.json is written on every build and checked, but the generators are not rewritten to read it (D23-CENTRAL note). | D23-CENTRAL |
| B02 | Full integration of each newly added species (page, search + autocomplete, family/genus, geography, sourced facts, filters, quiz eligibility, lists/achievements, sightings, map, indexable page, sitemap) | P1 | NOT STARTED | Brief 05.1 checklist passes for each added species, tested on the live site. |  | Blocked behind A03 (the three named species are not added yet). | D24-NEWSPECIES |
| B03 | 3D for new species, or a transparent "approximate" label | P2 | NOT STARTED | No recoloured generic model presented as accurate. | species/3d/ |  | D24-NEWSPECIES |
| B04 | "Recently Described Snakes" section + filter by description year | P2 | NOT STARTED | Name, photo, region, year, publication, short explanation, link; newly described vs newly added to SnakeList; reassignment is not discovery. |  | Live /recently-described = 404. A NEW SPECIES tag, "Scientifically described in" box and "Recently described" sort exist (F70-F72). | D24-NEWSPECIES, D24-SEOPAGES, F72 |
| B05 | Unknowns labelled, no family-level guesses as species facts | P2 | IMPLEMENTED, NOT VERIFIED | Every missing field shows an honest no-data state. | build_species.py | Elegant no-data states reported in D19-CAT-PAGES (IN PROGRESS). | D19-CAT-PAGES |
| B06 | Per-species integration tests (A-Z, checklist, search, page, family, geo, filters, quiz, photo, credits, gallery, sitemap, languages, user data) | P2 | NOT STARTED | A test run per added species against the live deployment. | tests/ |  | D24-NEWSPECIES |

## Part C - Photographs

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| C01 | Photo coverage report with real numbers and exact names | P1 | NOT STARTED | Living/extinct totals; with/without/one/multiple/low quality/uncertain ID/found-but-not-usable; names of every unresolved species. | data/catalog/catalog.json | Current numbers from catalog.json (24 Dec): 1,848 of 4,284 living species have a photo, 2,436 have none; 306 extinct/fossil use illustrations, 1 none. No report with names yet. | D24-PHOTOS, D23-PHOTOS, D19-CAT-PHOTOS |
| C02 | Thorough photo search for every species without one (papers + supplements, museums, Commons, licensed iNaturalist, GBIF, archives; current + old names) | P1 | NOT STARTED | Each species: found + verified, or a recorded reason (no known image / no licence / awaiting verification / awaiting permission). |  |  | D24-PHOTOS, R60 |
| C03 | Verified species ID, credit and licence for every shown photo | P1 | IMPLEMENTED, NOT VERIFIED | Credit + source + licence deed on every shown photo; no ownership/endorsement implied. | species-photos/, tools/ | Licence system (LC rows, tests/licence-photos.js); card credit "Photo: ... CC BY 4.0" seen live in Sightings cards. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | LC2, D19-SEO-IMAGES |
| C04 | Replace poor covers (eating/dead snakes, blurry, wrong species, bad crops, watermarks) | P1 | IN PROGRESS | Audit done for every cover; flagged ones replaced or justified. | species-photos/ | H10: 3,075 photos checked, 135 flagged, 4 fixed (old); milk snake eating photo (F3) never confirmed fixed. | H10, F3, 34, D24-PHOTOS |
| C05 | Multiple photos per species + gallery (arrows, "Photo 2 of 8", swipe, keys, fullscreen, rounded corners, View All Photos grid, credits) | P1 | IN PROGRESS | Same component on cards, species pages, search, map previews, sightings; tested live desktop + phone. | build_species.py, snakelist-synced.html | Helper working (D24-GALLERY). | D24-GALLERY, SP10 |
| C06 | Honest placeholders, never a substitute species | P2 | IMPLEMENTED, NOT VERIFIED | Neutral placeholder text, translated; reason tracked per species. | snakelist-synced.html | "No openly licensed photo yet" placeholder (commits 669ec6871, ae3c68fdb). Reason tracking per species not started. | D23-PHOTOS |
| C07 | Photo viewer: rounded corners, prev/next, counter, keys, swipe, zoom, close keeps position | P2 | IMPLEMENTED, NOT VERIFIED | As D23B-PHOTO. | snakelist-synced.html, build_species.py | tests/photo-p23.js. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-PHOTO |
| C08 | Fast photo loading (srcset, lazy, fallbacks) | P2 | IMPLEMENTED, NOT VERIFIED | Measured on a slow phone. | build_species.py | Live corn snake page uses srcset 500w/1024w + local fallback (24 Dec). Speed not re-measured. | D19-SEO-IMAGES |
| C09 | Every place page (country/state/region) has a correct, licensed photo of that place | P1 | IN PROGRESS | 2,348 place pages each with a credited place photo. | species/country/, tools/ | Helper working. | D24-PLACEPHOTO |
| C10 | Photos centred on the head/eyes | P3 | IMPLEMENTED, NOT VERIFIED | Card and page crops keep the head in view. | snakelist-synced.html | F60/G17 visually verified on a helper branch (3-5 Dec); deployment not confirmed. | F60, G17 |

## Part D - Species pages

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| D01 | Identification + description + references for every species | P1 | IN PROGRESS | Sourced write-up for every accepted species (no generic filler). | build_species.py, data/species-info/ | 1,897 of 4,591 pages are still noindex because they lack a write-up (catalog.json indexable=false). | D19-THIN, D19-CAT-PAGES |
| D02 | Taxonomy + conservation status | P2 | IMPLEMENTED, NOT VERIFIED | Authority, family/genus links, IUCN where sourced. | build_species.py | Live corn snake page: "Pantherophis guttatus (Linnaeus, 1766)" + family link. | D18-SPECIES |
| D03 | Size, anatomy, habitat, diet, behaviour, reproduction sections (where data exists) | P2 | IMPLEMENTED, NOT VERIFIED | Sections present; no invented facts. | build_species.py | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit (D18-SPECIES, 18 Dec). | D18-SPECIES |
| D04 | Venomous vs poisonous explained correctly | P1 | IMPLEMENTED, NOT VERIFIED | Distinct concepts on pages + filters. | build_species.py, snakelist-synced.html | Released v7.06. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | V706S-1, V706S-5 |
| D05 | Danger to Humans with evidence and reasons | P1 | IMPLEMENTED, NOT VERIFIED | Category + WHY + sources on every page; same data as the filter. | tools/build_danger.py, data/danger.json | Released v7.06-v7.08; only 408 species are per-species sourced (V706-D5). | V706-D1, V706-D2, V706P-1, V706-D5 |
| D06 | Similar species | P2 | IMPLEMENTED, NOT VERIFIED | Real look-alikes linked. | build_species.py | Live corn snake page shows a similar-species photo (Black Rat Snake). |  |
| D07 | Range map + photos on pages | P2 | IMPLEMENTED, NOT VERIFIED | Range and records distinguished. | build_species.py | "published range" vs records tag (V707R-3, released v7.08). | V707R-3 |
| D08 | View All Photos gallery on species pages | P1 | IN PROGRESS | See C05. | build_species.py | Helper working. | D24-GALLERY |
| D09 | 3D links from pages | P2 | IMPLEMENTED, NOT VERIFIED | Working link or honest absence. | build_species.py |  |  |
| D10 | Fix wrong information (ranges, countries, WHO lines) | P1 | IN PROGRESS | Every reported error fixed at the data source. | data/, tools/ | Country audit: 148 species with a country RDB does not name (D19-COUNTRY-AUDIT); 59 unsure resolved (D21-UNSURE59). | D19-COUNTRY-AUDIT, D21-UNSURE59, DATA-RANGE, DANGER-WHO-ISLANDS |
| D11 | Readable on phones and tablets | P2 | IMPLEMENTED, NOT VERIFIED | No overflow 320-1366. | build_species.py | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit (M18-PAGES). | M18-PAGES |
| D12 | Species routes work: 200 for existing pages, real 404 for missing, refresh works | P0 | VERIFIED COMPLETE | Direct links + refresh 200; unknown slugs 404 with a noindex helpful page. | species/*.html, 404.html | Live 24 Dec: 11 species URLs (corn snake, king cobra, green anaconda, inland taipan, ball python, Bothrops pauloensis, 6 random sitemap URLs) = 200, extensionless and .html; /species/no-such-snake-xyz = 404 "Page not found - SnakeList" with robots noindex. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-PAGES, D23B-404 |

## Part E - Search and filters

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| E01 | No neon in the filter buttons (permanently) | P0 | VERIFIED COMPLETE | Natural greens/sage; neon regression test. | snakelist-synced.html, tests/neon-p23.js | tests/neon-p23.js run against snakelist.com 23 Dec = 63/0 (D23-NEON-NOW); live screenshot 24 Dec (light, 1366) shows calm sage buttons. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-NEON-NOW, D23-ROOT, D22-NEON |
| E02 | Not almost-black in dark mode either | P1 | IMPLEMENTED, NOT VERIFIED | Dark-mode buttons pass the luminance check. | snakelist-synced.html | neon-p23 covers dark (23 Dec). Not re-checked in dark here. | D21-FILTERS-LIGHT, D23-NEON-NOW |
| E03 | Classic icons, spacing, type for filter buttons | P2 | IMPLEMENTED, NOT VERIFIED | Eduardo approves the look. | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23-FICONS, D18C-FILT-ICONS |
| E04 | Selected + hover states (muted unselected, natural selected, no glow/jump) | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-MUTED, D18C-FILT-GLITCH |
| E05 | Hover = short description only | P0 | VERIFIED COMPLETE | Mouse hover shows a small description; no panel opens. | snakelist-synced.html, tests/filters-hover-p22.js | Live 24 Dec, 1366: hovering "Snake family" shows "Filter snakes by family, including Viperidae, Elapidae, Colubridae, Pythonidae and more."; 0 panels open. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D22-FHOVER |
| E06 | Click opens the filter panel | P0 | VERIFIED COMPLETE |  | snakelist-synced.html | Live 24 Dec: click on "Snake family" -> 1 panel open. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D22-FHOVER |
| E07 | Hover popups never cover content | P2 | NOT STARTED | The description card never covers buttons or text. | snakelist-synced.html | NEW (24 Dec live screenshot, 1366): the hover card under "Snake family" covers the "Other filters" button of the second row and the "4,591 species in SnakeList..." line. It takes no clicks (pointer-events none, per the test), but it hides them visually. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D22-FHOVER |
| E08 | Multiple compatible selections (OR within a category, AND between) | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | tests/filters-classic-p18.js. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-MULTI, D18C-FILT-LOGIC, D23-FSELECT |
| E09 | Mutually exclusive choices replace each other | P1 | IMPLEMENTED, NOT VERIFIED | Venomous/Non-venomous, Poisonous/Non-poisonous. | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-EXCL |
| E10 | Search + filters work together; neither clears the other; kept on Back and refresh | P0 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | tests/home-p23.js C. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-SEARCHFILT |
| E11 | Query shown as a removable chip; removable filter chips | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Portuguese "Search:"/"Family:" labels may stay English (D23B-SEARCHCHIP leftover). | D23B-SEARCHCHIP |
| E12 | Clear All / Reset / collapse | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-CLEAR |
| E13 | Autocomplete/suggestions that never auto-apply; search places, people, cities | P2 | IN PROGRESS |  | snakelist-synced.html | No auto-rewrite + Tab hint done; people-name search not done (R39 PARTLY). | R39, HS7, V706U-11 |
| E14 | Correct counts after every combination | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-LOGIC |
| E15 | No overlap on phones | P1 | IN PROGRESS | Filter sheet and chips never overlap at 320-430. | snakelist-synced.html | Site-wide overlap helper working. | D24-NOOVERLAP, D18C-FILT-MOBILE |
| E16 | Natural colours in selected filter images (no overlay) | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18C-FILT-MUTED |
| E17 | No old styles bringing neon back (fixed at the token source; regression test) | P1 | IMPLEMENTED, NOT VERIFIED | neon-p23 runs before each release. | tests/neon-p23.js | Root cause fixed v7.17; neon-p23 is not yet an automatic release gate. | D23-ROOT |
| E18 | Same filter design in Map, Sightings, Quiz, Habitat Explorer, Compare | P2 | IN PROGRESS |  | snakelist-synced.html | Tokens shared; those tools not restyled. | D18C-FILT-CONSIST |
| E19 | Search tolerates common misspellings (e.g. "Bothrops paulensis" for B. pauloensis) | P2 | NOT STARTED | A misspelt or older spelling finds the accepted species (or a "Did you mean"). | snakelist-synced.html, data/catalog/catalog.json | NEW: Eduardo searches "Bothrops paulensis"; catalog.json has no "paulensis" synonym (the accepted name is B. pauloensis). UNCERTAIN: whether the app's "Did you mean" already catches it was not tested. | D24-SEO |

## Part F - Google / SEO / dedicated pages

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| F01 | Diagnose why species pages do not appear on Google (live audit report) | P1 | IN PROGRESS | Report of actual problems: indexed? excluded? titles? canonicals? JS? links? sitemaps? 404s? language? thin content? (Search Console where authorised). | docs/quality/ | Partial audit 24 Dec (live): canonical = extensionless URL; content + H1 + JSON-LD in the initial HTML (64 KB); robots allows /species/; sitemap index with 5 sitemaps; 1,897 of 4,591 species pages are noindex and not in any sitemap; 108 indexable titles lack the scientific name (F04); all sitemap lastmod = 2026-12-19 (F08); no Search Console access. Full D24-SEO report not written. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D24-SEO, D19-SEO-AUDIT |
| F02 | A permanent page per accepted species with a stable URL; direct links + refresh work; no login | P0 | VERIFIED COMPLETE | /species/<slug> answers 200, also without .html, with a working refresh. | species/*.html | Live 24 Dec: /species/corn-snake-pantherophis-guttatus (and .html) 200; /species/pantherophis-guttatus (scientific-name slug) is a noindex meta-refresh stub to the canonical page. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23-PAGES, D24-SEO |
| F03 | URL stability policy (canonical slug contains the common name) | P2 | IN PROGRESS | Decide whether the canonical slug stays "<common>-<scientific>" or becomes scientific-only (Eduardo's example /species/pantherophis-guttatus); old slugs redirect when names change. | build_species.py, species/slug-index.json | DECISION NEEDED. Today a common-name change would change the canonical URL; scientific-name stubs already exist. | D24-SEO |
| F04 | Unique, correct titles for every species | P1 | IN PROGRESS | "Common (Scientific) - ... / SnakeList"; scientific-only titles for species without a common name; current taxonomy. | build_species.py | Live titles are unique (0 duplicate descriptions among 2,696 indexable pages, titles follow "Corn Snake (Pantherophis guttatus) – Photos, Range & Facts / SnakeList"). BUG (NEW): 162 pages (108 indexable) whose common name carries an epithet in brackets get titles without the scientific name, e.g. live "Cerrado Lancehead (pauloensis) – Photos, Range & Facts / SnakeList" for Bothrops pauloensis (Eduardo's example) and "Bahama-Wood Snake (canus)" for Tropidophis canus. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D24-SEO |
| F05 | Titles for species without common names | P2 | VERIFIED COMPLETE | Scientific name + useful suffix. | build_species.py | Live: "Atractus dapsilis – Range & Facts / SnakeList" (index,follow). _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D24-SEO |
| F06 | Species-specific meta descriptions (no mass duplicates; nothing the page lacks) | P1 | IMPLEMENTED, NOT VERIFIED |  | build_species.py | Built pages (= live v7.19): 2,696 indexable pages, 0 duplicate descriptions (24 Dec scan); corn snake description is species-specific live. | D24-SEO, D19-THIN |
| F07 | Meaningful HTML for crawlers (static), interactivity kept | P1 | VERIFIED COMPLETE | Title, H1, scientific name, overview, taxonomy, facts, links, metadata in the raw HTML. | build_species.py | curl of the live corn snake page: H1, scientific name, description, canonical, JSON-LD (Taxon, BreadcrumbList, ImageObject, WebPage) in the first response. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D19-SEO-RENDER |
| F08 | Complete, fresh XML sitemaps | P1 | IN PROGRESS | Every indexable species/extinct/family/genus/place URL, canonical format, working, updated when species change. | build-site.py, sitemap*.xml, data/sitemap-dates.json | Live 24 Dec: sitemap index -> pages 10, species 2,406, extinct 288, families/genera 740, places 2,348; 2,406 + 288 = 2,694 = catalog indexable count; 6 random species URLs 200. NEW: every lastmod is still 2026-12-19 - probably because helpers restore data/sitemap-dates.json + sitemap.xml after each build (rules-p22 step). _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D19-SEO-SITEMAP |
| F09 | Make the 1,897 noindex species pages indexable with real sourced content | P1 | IN PROGRESS | Each gets a sourced write-up, then index + sitemap. | build_species.py, data/species-info/ | 1,897 noindex (1,879 without a photo). | D19-THIN, D24-SEO |
| F10 | Crawlable internal links to every species (A-Z, family, genus, country, similar species) | P1 | IN PROGRESS | Real <a href>; species beyond the first 60 discoverable. | species/index.html, build_species.py | A-Z page links every species (without JS all links visible). Links work still IN PROGRESS. | D19-SEO-LINKS |
| F11 | Valid structured data (no fake ratings) | P2 | IMPLEMENTED, NOT VERIFIED | Validated JSON-LD. | build_species.py | JSON-LD present live; not validated in this audit. | D19-SEO-SCHEMA |
| F12 | Image SEO (alt, dimensions, stable URLs, credit/licence) | P2 | IMPLEMENTED, NOT VERIFIED |  | build_species.py | Live alt "Photo of Corn Snake (Pantherophis guttatus)". | D19-SEO-IMAGES, V709T-1a |
| F13 | Language handling: stable canonicals, hreflang only for separate URLs | P2 | IMPLEMENTED, NOT VERIFIED |  | species/sl-lang.js | No hreflang (correct: translations are client-side, no separate URLs). | D23B-LANGROUTES |
| F14 | Search Console: indexing status, impressions, clicks, positions; request indexing | P1 | BLOCKED | Real numbers recorded; never invented. |  | No Search Console access in this environment; needs Eduardo/his dad. | D19-SEO-GSC, D24-SEO |
| F15 | Real Google searches ("Corn Snake SnakeList", etc.) recorded only when verifiable | P2 | BLOCKED |  |  | No reliable automated Google results from here; needs Eduardo or Search Console. | D24-SEO |
| F16 | Automated SEO tests (working URL, unique title, metadata, canonical, sitemap, links, language routes, noindex rules) | P1 | IN PROGRESS | Run on every species-data or routing change. | tests/data-seo.js, tests/seo-p19.js, tools/catalog_consistency.py | Existing checks did not catch the 162 epithet-only titles. | D24-SEO, D23-TESTS |
| F17 | Filter-category pages (venomous, arboreal, egg-laying, ...) with real content | P2 | NOT STARTED | Only important topics; no thin or duplicate pages. |  | Live /snakes/venomous 404. | D24-SEOPAGES |
| F18 | Family and genus pages | P2 | IN PROGRESS | Every family + genus: taxonomy, traits, distribution, photos, member links. | species/family/, species/genus/ | Live sitemap: 40 family + 700 genus pages (/species/family/viperidae, /species/genus/bothrops). _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D19-SEO-FAMILIES, D24-SEOPAGES |
| F19 | Country and region guides (incl. Florida, Everglades, Amazon where data allows) | P2 | IN PROGRESS | Verified species, photo, map, habitat; no empty subdivision pages. | species/country/ | 2,348 place pages; place photos D24-PLACEPHOTO; ecoregion guides not started. | D19-SEO-REGIONS, D24-SEOPAGES, GX10 |
| F20 | Recently Described Snakes + "Described in 2026/2025/2024" pages | P2 | NOT STARTED |  |  | See B04. | D24-SEOPAGES |
| F21 | Identification / education guides (families, scales, heads, movement, venom, reproduction, conservation, evolution, fossils) | P3 | IN PROGRESS | Real references; no head/pupil venom shortcuts. | about-snakes/ | All About Snakes page exists (/about-snakes/ 200); separate guides not started. | D19-SEO-ARTICLES, D24-SEOPAGES |
| F22 | Breadcrumbs + page hierarchy | P2 | IMPLEMENTED, NOT VERIFIED | SnakeList > Species > Family > Genus > Species, every step a real page. | build_species.py | BreadcrumbList on species pages live. | D24-SEOPAGES |
| F23 | Filters offer "Explore Viperidae"-style links to guides without forcing users away | P2 | NOT STARTED |  | snakelist-synced.html |  | D24-SEOPAGES |
| F24 | Google snippet no longer "Loading SnakeList..." | P2 | IMPLEMENTED, NOT VERIFIED | Google shows the real description. | snakelist-synced.html | data-nosnippet deployed 24 Dec; waiting for Google to recrawl (cannot be checked without Search Console). | D24-SNIPPET |

## Part G - Languages

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| G01 | Whole site in the chosen language (tabs, buttons, filters, map, sightings, quiz, achievements, events, settings, errors, notifications) | P1 | IN PROGRESS | No stray English in a full walk-through. | snakelist-synced.html, species/sl-lang.js | Remaining (D23B-LANG): aria-* attributes, canvas/image text, phone filter sub-lines (attr(data-sub)), chip labels. | D23B-LANG |
| G02 | Language persists after refresh, across pages and on return | P0 | VERIFIED COMPLETE |  | species/sl-lang.js | Live 24 Dec with sl-lang=pt: corn snake page title "Cobra-do-milho (Pantherophis guttatus) – Fotos, Distribuição e Informações / SnakeList", h1 "Cobra-do-milho", googtrans=/en/pt; still Portuguese after a reload. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23B-LANGKEEP |
| G03 | Account-level language preference | P2 | IMPLEMENTED, NOT VERIFIED | Signed-in choice syncs; newest explicit choice wins. | snakelist-synced.html | Code only - not run against real Firebase (D23B-LANGKEEP). | D23B-LANGKEEP |
| G04 | No translated-route 404s; links built from stable ids | P0 | VERIFIED COMPLETE |  | snakelist-synced.html, 404.html | Live 24 Dec: Eduardo's URL /species/jararaca-do-cerrado-paulensis-bothrops-paulensis -> HTTP 404 page that forwards to /species/cerrado-lancehead-pauloensis-bothrops-pauloensis (correct species). GitHub Pages cannot send a 301, so search engines see a 404 for that wrong slug (acceptable: it is not a canonical URL). _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23B-404, D23B-LANGROUTES |
| G05 | No missing keys / untranslated leftovers | P1 | IN PROGRESS |  | snakelist-synced.html | See G01. | D23B-LANG, D23B-VERIFY |
| G06 | Long labels stay inside buttons (subtle end fade only when needed); full label accessible | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | tests/lang-p23.js. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-LONGLBL |
| G07 | Scientific names never translated | P1 | VERIFIED COMPLETE |  | snakelist-synced.html, build_species.py | Live 24 Dec (Portuguese): h1 translated, ".sp-sci" stays "Pantherophis guttatus (Linnaeus, 1766)". _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D23B-404 |
| G08 | Cards revealed by search/filter/Show more are translated | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | tests/lang-cards-p23c.js; verified live 24 Dec by the earlier session; not re-checked here. | D23B-LANGCARDS |

## Part H - Themes and design

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| H01 | Install page: one consistent theme (no dark/light mix) - also Part S | P1 | VERIFIED COMPLETE | App dark -> page dark; app light -> page light; device setting followed otherwise. | install.html | Live 24 Dec, 390 px phone, device scheme set to the opposite: snakelist.theme=dark -> body + header rgb(16,42,32); =light -> rgb(245,245,238); screenshot shows a consistent dark page. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D24-DARKPAGES |
| H02 | Every other page and component follows the theme (species pages, About, Plus, Settings, Map, Sightings, Achievements, Quiz, Events, 3D, popups) | P1 | IN PROGRESS | Audit of every route in light, dark, default. | all pages | D24-DARKPAGES fixed 8 website pages (verified live by the earlier session); app tabs/popups not audited route by route. | D24-DARKPAGES |
| H03 | Theme persists across navigation, refresh, new tab, modals, language switch | P2 | IMPLEMENTED, NOT VERIFIED |  |  | Install page follows the saved app theme (H01). | D24-DARKPAGES |
| H04 | No flash of the wrong theme on load | P2 | NOT STARTED | Measured on slow load. |  |  | D24-DARKPAGES |
| H05 | No neon anywhere on the site (beyond the filters) | P1 | IN PROGRESS | Colour audit passes site-wide. | snakelist-synced.html | Filters done (E01); site-wide colour proposal waiting for Eduardo's approval. | D22-NEON |
| H06 | No ugly near-black panels (map sheet etc.) | P1 | IN PROGRESS |  | snakelist-synced.html | Map sheet colours in D24-MAP point 1. | D24-MAP, D22-CARDS |
| H07 | Better buttons, icons, spacing, type; no unstyled default buttons | P2 | IN PROGRESS |  | snakelist-synced.html | Unstyled-button audit done (D18-WHITEBTN); internal icon set + Plus mark not started (P17-ICONS). | D18-WHITEBTN, P17-ICONS, D18-UX |
| H08 | No overlapping buttons, popups or panels anywhere (any size, any language) | P1 | IN PROGRESS | Automated overlap audit passes at all widths + languages. | snakelist-synced.html | Helper working; see also E07. | D24-NOOVERLAP |
| H09 | No clipping or horizontal overflow | P2 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit (M18-PAGES). | M18-PAGES |
| H10 | Selected tab: no giant oval, no underline, no glow, no jump | P2 | IMPLEMENTED, NOT VERIFIED | Deploy, then check the selected tab on the live site. | snakelist-synced.html | Approved by Eduardo 25 Dec; ported in ui-approved-p25 (helper branch, TESTED - NOT DEPLOYED): tests/ui-approved-p25.js 165/0; before/after docs/evidence/ui-approved-p25/cmp-tabs-*.jpg. | D22-TABS |
| H11 | Dark-mode species cards slightly brighter | P2 | IMPLEMENTED, NOT VERIFIED | Deploy, then check dark cards on the live site. | snakelist-synced.html | Approved by Eduardo 25 Dec; ported in ui-approved-p25 (TESTED - NOT DEPLOYED): card #2a7151, all text >= 4.5:1; docs/evidence/ui-approved-p25/cmp-cards-*.jpg. | D22-CARDS |
| H12 | Page-to-page consistency, desktop/mobile/tablet verified | P2 | IN PROGRESS |  |  |  | D23B-QUALITY, G12, CQ8 |
| H13 | Documented design system | P3 | IMPLEMENTED, NOT VERIFIED |  | docs/ | Merged with the proposal (D22-DESIGNSYS). | D22-DESIGNSYS |
| H14 | Overlapping controls everywhere: broad layout audit + shared fixes (28 Dec brief 03, part 2) | P0 | IMPLEMENTED, NOT VERIFIED | No overlapping, offscreen, cut, tiny (<24 px) or overflowing controls on every page and state at 320-1920, landscape phones, continuous resize, rotation, zoom 125/150/200 %, larger fonts and en/pt/de/fr/es + other languages; fixed with Grid/Flexbox, never hidden with overflow:hidden, no features removed. | snakelist-synced.html (layout-p28 block), build_species.py, build_regions.py, christmas/xmas.js, tests/layout-p28.js, docs/quality/layout-p28.md | Helper layout-p28 (worktree, not deployed): tests/layout-p28.js found 12 real problems (species/install header Report button over About, Plus chip text, landscape + translated map toolbar, Map style menu off screen, language menu off a short screen, Cabin Try 3D over presents, folded Sources links, small targets, Settings tabs, snow page error); all fixed except the Cabin present pile. Not checked on the live site yet. / 28 Dec LIVE: tests/layout-p28.js MODE=matrix against https://snakelist.com/ 779 passed, 5 failed - all 5 the Christmas Cabin present pile (presents hidden behind others, 390-1366 wide). Bookmarks button at 150% zoom also still open. Rotate/zoom/font/language modes run locally only. | D28-LAYOUT-01, D28-LAYOUT-12, D24-NOOVERLAP |

## Part I - Homepage and opening

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| I01 | Opening smooth and fast; no remount, reload or replay on refresh | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | D19-OPENING verified live v7.12. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D19-OPENING, P17-OPEN, T1 |
| I02 | Opening ends on one featured, licensed snake photo | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | P17-OPEN, H8 |
| I03 | Opening + homepage fast on phones | P1 | IN PROGRESS | Usable time on a mid phone measured and improved. | snakelist-synced.html | Phone (4x CPU, slow 4G) usable ~20 s (M18-PERF). | M18-PERF, D19-SEO-SPEED |
| I04 | Panels appear promptly after the opening (Christmas panels never minutes late) | P1 | IMPLEMENTED, NOT VERIFIED |  | events/core.js, snakelist-synced.html | D23B-PANELS verified live v7.18. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-PANELS |
| I05 | "How Well Do You Know Snakes?" quiz panel | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-QUIZPANEL |
| I06 | Discovery + photography panels ("Looking for something to explore?", photography showcase) | P2 | NOT STARTED |  |  |  | P17-BORED, P17-PHOTO |
| I07 | Homepage panel visibility/order settings | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Settings > Homepage panels (M18-PANELS, D23B-QUIZPANEL). | M18-PANELS, P17-PANELS |
| I08 | No popup overload (one prompt at a time, none during opening/map/3D) | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Prompt queue (I4, V706U-13). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | I4, V706U-13, P17-POPUPS |
| I09 | "See snakes from your country" in a stable place (never floating) | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | D23B-COUNTRY verified live v7.18. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-COUNTRY, M18-FLOAT |
| I10 | Geographic suggestion is never called "your location" | P0 | IN PROGRESS |  | snakelist-synced.html | Part of D24-MAPLABEL. | D24-MAPLABEL |
| I11 | Favicon + standalone S icon sharp at small sizes | P2 | IMPLEMENTED, NOT VERIFIED | Deploy, then check the live tab icon (light + dark browser, Christmas). | app/ | Approved by Eduardo 25 Dec; p22 icons swapped in via tools/icon_s.py (TESTED - NOT DEPLOYED); favicons-v698 33/0; previews docs/evidence/ui-approved-p25/tabs-16px-1x.png. | D22-LOGO |
| I12 | Seasonal logo decorations never hide the logo | P2 | NOT STARTED | Checked for Christmas, New Year, Three Kings logos at all sizes. |  | No recorded check. |  |

## Part J - Christmas

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| J01 | Opening-animation trees: lights wrapped naturally (spacing, size, soft glow, occlusion) | P2 | NOT STARTED | Before/after close-ups; no floating dots. | snakelist-synced.html | Queued (brief 06). | D24-LIGHTS |
| J02 | Garlands, wreaths, window lights follow their shapes; homepage/countdown decorations | P3 | NOT STARTED |  |  | Queued. | D24-LIGHTS |
| J03 | Cabin: lighting, materials, camera, presents, performance | P2 | IMPLEMENTED, NOT VERIFIED | Eduardo judges the result. | christmas/, events/ | D18-CABIN-* verified live 18 Dec. Lights in the Cabin are in D24-LIGHTS. | D18-CABIN-ART, D18-CABIN-360, D18-PRESENTS, D24-LIGHTS |
| J04 | Natural Santa hats | P3 | IMPLEMENTED, NOT VERIFIED |  |  | v6.97 + BR3. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | HT rows, BR3, DS8 |
| J05 | Cinematic final 10-second Christmas countdown (Europe/Lisbon), never covering map/quiz/3D/Cabin | P0 | IN PROGRESS |  | events/ | Deadline was 24 Dec 23:59:50 Lisbon; see J06 for what the live site showed after midnight. | D24-SEASON |
| J06 | 25 Dec: "MERRY CHRISTMAS!" + Christmas Day panel (snow, tree, branding) | P0 | IN PROGRESS | Correct greeting all of 25 Dec Lisbon, desktop + phone, no negative numbers. | events/ | launch-dec1 test: Christmas Day checks pass; 3 old checks fail (Nov 30, Jan 1 public banner, ?christmas=off). Live 25 Dec 00:01-00:04 Lisbon (desktop 1366 + phone 390, timezone Europe/Lisbon): the page text contains "MERRY CHRISTMAS FROM SNAKELIST!" and "TIME UNTIL NEW YEAR", no negative numbers, 0 page errors. Not verified: the Christmas Day panel art (snow, tree, snowman) and the final 10 s before midnight. NOTE: brief 02.13 puts the New Year countdown from 26 Dec; the live site already shows it on 25 Dec next to the greeting. | D24-SEASON |
| J07 | Snowfall (never over buttons) | P3 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | X1 |
| J08 | Christmas available through 6 Jan; during New Year a compact Cabin/event link only | P1 | IN PROGRESS |  | events/ |  | D24-SEASON |
| J09 | Advent rewards kept; no expired claims | P1 | IMPLEMENTED, NOT VERIFIED | Server-side enforcement live. | firebase/firestore.rules | Client + rules refuse expired claims; rules NOT deployed (needs account holder) (H18). | H18, G8 |
| J10 | Christmas event archived after 6 Jan with history/rewards kept | P1 | NOT STARTED |  | events/ |  | D24-SEASON |
| J11 | Interactive previews of every seasonal stage (no effect on real rewards) | P1 | IN PROGRESS | Shown to Eduardo before deployment. | events/ |  | D24-SEASON |

## Part K - New Year 2027

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| K01 | 26 Dec 00:00 Lisbon: "COUNTDOWN TO 2027" with its own identity (not a recoloured Christmas panel) | P0 | IN PROGRESS | Live on 26 Dec desktop + phone. | events/ | Deadline 26 Dec 00:00 Lisbon. | D24-SEASON |
| K02 | New Year branding / logo | P2 | IMPLEMENTED, NOT VERIFIED |  | events/festival-dates.js | NY709-2 (party hat logo, window 31 Dec - 2 Jan) tested, released in v7.09; not re-checked. | NY709-1, NY709-2, D18-NY |
| K03 | Night sky, fireworks, opening sequence (Skip/Replay) | P1 | IN PROGRESS |  | events/ | Helper building on a branch; previews first. | D24-NEWYEAR, D24-SEASON |
| K04 | Final 10 s at 23:59:50 31 Dec | P1 | IN PROGRESS |  | events/ |  | D24-SEASON |
| K05 | 2026 -> 2027 transformation + "HAPPY NEW YEAR 2027!" | P1 | IN PROGRESS | Readable, not a text swap. | events/ |  | D24-NEWYEAR |
| K06 | Automatic celebration for every 1 Jan visitor, once, after the opening; Skip; Replay; not on every refresh | P1 | IN PROGRESS | Tested with a later 1 Jan visit (simulated date). | events/ |  | D24-NEWYEAR |
| K07 | Reduced motion + audio respected; no loud autoplay; no seizure flashing | P1 | IN PROGRESS |  | events/ |  | D24-NEWYEAR |
| K08 | Simulated-midnight tests + previews shown before publishing | P1 | IN PROGRESS |  | tests/ |  | D24-NEWYEAR, D24-SEASON |
| K09 | Christmas still reachable during New Year | P1 | IN PROGRESS |  | events/ |  | D24-SEASON |

## Part L - Three Kings Day (6 Jan 2027)

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| L01 | 2 Jan: countdown to Three Kings Day | P1 | IN PROGRESS |  | events/ | SF2 preview exists; timeline work in D24-SEASON. | D24-SEASON, SF2 |
| L02 | Three Kings branding (crown + star), event panel | P2 | IMPLEMENTED, NOT VERIFIED |  | events/ | SF2 "TESTED / PREVIEW READY" (night-blue + gold, star, gift boxes). | SF2, FL rows |
| L03 | 6 Jan 00:00: "HAPPY THREE KINGS DAY!" (star, gold particles, logo, message) | P1 | NOT STARTED |  | events/ |  | D24-SEASON |
| L04 | Christmas ends after 6 Jan, rewards kept; normal SnakeList on 7 Jan | P1 | NOT STARTED |  | events/ |  | D24-SEASON |
| L05 | All 8 transitions tested in Europe/Lisbon time (24 Dec 23:59:50 ... 7 Jan 00:00) | P1 | NOT STARTED | Greeting, countdown, logo, availability, rewards, no negatives, no duplicates, no refresh. | tests/ |  | D24-SEASON |

## Part M - Maps and locations

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| M01 | Main map UI, layers, navigation; satellite kept | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Many map rounds (H5, MAP704, map-p23). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | H5, G1, MAP704-5 |
| M02 | Distribution display (range is not occurrence) | P2 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | V707R-3 |
| M03 | Latest Snake Sightings on the map: Near Me + Worldwide, date ranges, observed vs uploaded date, real sources, privacy | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html, sightings/inat.js | D23B-LATEST verified live (v7.18 + 24 Dec). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-LATEST |
| M04 | Wrong automatic location ("Guarda") - find and fix the root cause | P0 | IN PROGRESS |  | snakelist-synced.html | Helper map-p24 working. | D24-MAP, D24-MAPLABEL |
| M05 | Your Location vs Selected Region vs Map View clearly separate; "Selected: Guarda, Portugal" | P0 | IN PROGRESS |  | snakelist-synced.html |  | D24-MAPLABEL |
| M06 | Manual location correction remembered as a map preference (never as physical location) | P1 | IN PROGRESS |  | snakelist-synced.html |  | D24-MAP |
| M07 | Clear permission handling; no fake precision | P1 | IN PROGRESS |  | snakelist-synced.html | Earlier H6 implemented; Near me rounding 0.1 deg (D23B-LATEST). | D24-MAP, H6, T11 |
| M08 | Phone bottom sheets (rounded, handle, collapsed/half/expanded, never covering navigation) | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | D23B-SHEET verified live v7.18; colours/nothing hidden behind bottom nav are D24-MAP 1/8. | D23B-SHEET, D24-MAP |
| M09 | Aligned species photos in map cards/sheets (no distortion) | P1 | IN PROGRESS |  | snakelist-synced.html |  | D24-MAP |
| M10 | Brighter natural sheet colours, smooth | P2 | IN PROGRESS |  | snakelist-synced.html |  | D24-MAP |
| M11 | Older map one-liners (city list order F1, region greying F7, tooltips F8, cities F9-F10, islands F11, satellite F13, enclaves F14, legend F22-F23) | P2 | IN PROGRESS | Each re-checked on the live map and closed or fixed. | snakelist-synced.html | Old tracker still says NOT STARTED for these; many may have been fixed by later map rounds - not re-checked. | F1, F7, F8, F9, F10, F11, F13, F14, F22, F23 |
| M12 | 3D map: sightings as pins; smoother | P2 | IMPLEMENTED, NOT VERIFIED |  |  | Superseded 27 Dec: the 3D map is INTENTIONALLY REMOVED (P0-3DMAP-01..05, Eduardo's P0 brief). Earlier: MP1 pins done; smoothness partly measured. | MP1, R14 |
| P0-3DMAP-01 | No 3D map button in any map context or size; toolbar re-flows with no gap | P0 | IMPLEMENTED, NOT VERIFIED | Eduardo 27 Dec: remove the 3D map from main, mobile, desktop, tablet, toolbars, full screen, Sightings map, Explore map, settings, menus. | snakelist-synced.html (mx-bar, td-toggle CSS/JS) | INTENTIONALLY REMOVED - TESTED, NOT DEPLOYED (27 Dec, worktree branch no-3dmap-p27). tests/no-3dmap-p27.js part B: 360/390/844x390/768/1366, light+dark, map / full screen / country panel / Layers / Heatmap / Habitats / Sightings / Sightings tab - no 3D button, no empty group, phone rows filled (gap 0 px); map-landscape-p26 178/0 asserts it absent in row + More. Screenshots docs/evidence/no-3dmap-p27/. | P0-3DMAP-01 |
| P0-3DMAP-02 | Old routes / links / saved settings cannot launch the 3D map | P0 | IMPLEMENTED, NOT VERIFIED | An old route or saved preference falls back to the 2D map without error. | snakelist-synced.html (guide idxOf) | INTENTIONALLY REMOVED - TESTED, NOT DEPLOYED (27 Dec, worktree branch no-3dmap-p27). No route or saved pref ever existed; tests/no-3dmap-p27.js part R: ?map=3d, ?view=3d, ?3d=1, #3d, #map3d, ?tab=map#3d, saved map-3D keys -> 2D map, 0 errors; tutorial saved at map-3d resumes at map-near. | P0-3DMAP-02 |
| P0-3DMAP-03 | 3D map code and exclusive assets removed | P0 | IMPLEMENTED, NOT VERIFIED | Remove the implementation code where safe and dependencies/assets used only by the 3D map. | snakelist-synced.html, sightings/latest.js, sightings/sj.js, vendor/maplibre/ (deleted), tools/build_artifact.py, events/cursor.js | INTENTIONALLY REMOVED - TESTED, NOT DEPLOYED (27 Dec, worktree branch no-3dmap-p27). ~60 KB of 3D-map script/CSS + hooks removed; vendor/maplibre (1.1 MB) deleted; ESLint no-undef before/after: no new undefined names; part N: no maplibre / habitat-photos / terrain request when using the map, vendor/maplibre 404. | P0-3DMAP-03 |
| P0-3DMAP-04 | Tutorials, tours, help and info pages no longer mention the 3D map | P0 | IMPLEMENTED, NOT VERIFIED | Tutorials, help pages and any other location. | snakelist-synced.html (tour + guide), privacy.html, about-snakelist.html, docs/MAP-INVENTORY.md, tools/map-review.md | INTENTIONALLY REMOVED - TESTED, NOT DEPLOYED (27 Dec, worktree branch no-3dmap-p27). 3D map step removed from the tour and guides (part R checks SL_TOUR); privacy 3D map paragraph and MapLibre credit removed; historical NEWS kept as history. | P0-3DMAP-04 |
| P0-3DMAP-05 | Individual 3D snake models kept | P0 | IMPLEMENTED, NOT VERIFIED | DO NOT REMOVE THE INDIVIDUAL 3D SNAKE MODELS: Explore in 3D, species models, anatomy, viewer controls. | snakelist-synced.html (3D snakes on the map script kept), species/3d/ (untouched) | KEPT - TESTED, NOT DEPLOYED (27 Dec). tests/no-3dmap-p27.js part S: map species box Explore in 3D opens + draws (non-blank canvas) + Back to map closes; SL_3D.panel opens/draws/closes; species page 3D button opens and draws; 0 page errors. | P0-3DMAP-05 |

## Part N - Sightings and Wild Feed (P0 brief 09)

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| N01 | Diagnose why Eduardo sees no real iNaturalist observations; fix the root cause | P0 | IN PROGRESS | Written diagnosis of the actual failing screen/device; fix; proof on the deployed site. | sightings/inat.js, snakelist-synced.html | UNCERTAIN: on 24 Dec the live Community section DID load real observations (N02). The screen Eduardo means (My Sightings default? phone? Wild Feed? Explore Map? a blocked network?) is not known yet. Helper diagnosing. | D24-SIGHTINGS |
| N02 | Real public iNaturalist snake observations with real names, dates, attribution and source links | P0 | VERIFIED COMPLETE | Cards show real records that match the iNaturalist API. | sightings/inat.js | Live 24 Dec, desktop 1366, /?tab=sightings&sj=community: 24 cards, API responses 200; e.g. 421674429 Terciopelo (Bothrops asper), jayjt, 19 Dec 2026, Quepos, Costa Rica, "Photo: jayjt · CC BY 4.0", link https://www.inaturalist.org/observations/421674429 - matches /v1/observations/421674429 (Bothrops asper, jayjt, 2026-12-19). Also 421665774 North American Racer (Research Grade), 421660899 genus-level "Identified only to genus level". _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D22-INAT, D22-SIGHT-CARDS, D24-SIGHTINGS |
| N03 | Worldwide coverage + geographic filtering | P1 | IMPLEMENTED, NOT VERIFIED | Records from every continent reachable. | sightings/inat.js | First 5 live cards: Indonesia, Costa Rica, Mexico, USA, Canada. Other continents not re-checked (D22-INAT-GEO tested Australia, India). | D22-INAT-GEO |
| N04 | Server-side pagination, caching, clustering; historical records via search | P1 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | Load more tested 22 Dec. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D22-INAT-GEO |
| N05 | Sections: My Sightings (default), Community, Wild Feed, Explore Map, Discover | P1 | IN PROGRESS |  | snakelist-synced.html | Four sections exist (mine, community, explore, feed); no Discover section. | D22-SIGHT-UI |
| N06 | Wild Feed: full-screen vertical swipe, credit, Save, View Original; no autoplay audio; reduced motion | P2 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | Photos only; videos OFF until Eduardo approves. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D22-FEED, P17-FEED |
| N07 | Instagram-style photo grid (SnakeList look, not Instagram branding) | P2 | NOT STARTED |  |  | No grid view recorded in any tracker. | D24-SIGHTINGS |
| N08 | Real accounts: profile photo, record/edit/delete own sightings, private/public per sighting, save public observations | P1 | IN PROGRESS |  | snakelist-synced.html, firebase/ | Journal + sessions + trips exist; public sharing needs Firestore rules deployed. | SG rows, CQ12, D24-SIGHTINGS |
| N09 | Member profiles + Community (real members' public sightings) | P1 | BLOCKED | Rules + functions deployed; privacy controls. | firebase/firestore.rules | BLOCKED on the Firebase deploy by the account holder (SL-PUB2, SG29). | SL-PUB2, SG25, SG29, GX11 |
| N10 | "iNaturalist Observation" vs "SnakeList Member Sighting" labels; observers are not SnakeList users | P1 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | Live cards start with an "iNaturalist" source badge (24 Dec); member badge not seen (no public member sightings live). | D22-SEPARATE, D22-SIGHT-CARDS |
| N11 | Safe interactions: save, follow, report, moderation, anti-spam, younger users | P2 | IN PROGRESS |  | firebase/ | Reviewer tools need the owner (SG29). | SG29, R24 |
| N12 | Easy submission (species, date, general location, count, photos, notes, privacy; several species per outing) | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Sessions + trips (CQ12, v7.03). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | CQ12, T12 |
| N13 | Sightings map: real markers, clustering, popups, filters; cards open the right spot | P1 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D22-SIGHT-MAP |
| N14 | Mobile wildlife-app feel; no dark panels; no neon; no overlap | P1 | IN PROGRESS |  |  |  | D24-SIGHTINGS, M18-SIGHT |
| N15 | Legal media only; licence + credit + source per item | P1 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | Live cards show photographer + licence. | D22-INAT |
| N16 | Discovery: species/country/family filters, recent, rarely seen, featured photography | P2 | IN PROGRESS | No invented popularity. |  |  | D24-SIGHTINGS |
| N17 | Never empty screens: loading, skeletons, retry, "iNaturalist is temporarily unavailable" | P1 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | Offline message tested 22 Dec. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D22-LIVETEST |
| N18 | Tests (queries, pagination, attribution, cards, markers, privacy, feed, gestures, errors); fixtures only in tests | P1 | IMPLEMENTED, NOT VERIFIED |  | tests/sightings-p22.js | tests/sightings-p22.js 61/0 against the real API (22 Dec). Member/permission/gesture tests not written. | D22-LIVETEST |
| N19 | Live verification: desktop + mobile, grid, feed, markers, member sightings persist, links open the records | P0 | IN PROGRESS | Evidence from the deployed site with real records. |  | Desktop Community verified 24 Dec (N02); mobile, Wild Feed, markers and member persistence not re-checked; Eduardo still reports it broken. | D24-SIGHTINGS, D22-LIVETEST |
| N20 | Location privacy: only public coordinates; obscured/private respected; member locations private by default | P0 | IMPLEMENTED, NOT VERIFIED |  | sightings/inat.js | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D22-PRIVACY |

## Part O - Quiz and achievements

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| O01 | Snake ID quiz with real, correctly identified, licensed photos | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | Snake ID Challenge (FT1-2); released with v7.04 per the release notes (not re-checked). | FT1-2, H20, P17-QUIZ |
| O02 | New species in quizzes where verified data exists | P3 | NOT STARTED |  |  |  | D24-NEWSPECIES |
| O03 | Family, distribution, habitat, verified venom, careful safety questions with explanations | P2 | IN PROGRESS |  | snakelist-synced.html |  | T13 |
| O04 | Quiz appearance + performance | P3 | IN PROGRESS |  |  |  | T13, quiz-p17 |
| O05 | Progress kept; achievements update correctly | P2 | IMPLEMENTED, NOT VERIFIED |  | achievements/ | tests/achievements-v680.js. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | AC rows, T21 |
| O06 | Achievements tied to discovery; Trophies place; Easter eggs | P2 | IN PROGRESS |  | achievements/ | Trophies hook missing (AB16); Easter eggs (R43) not started. | R43, R45, R47, AB16, H22 |
| O07 | Settings -> Quiz & Learning -> Snake Knowledge Level (28 Dec brief 03, part 1) | P2 | VERIFIED COMPLETE | Same options/labels as the onboarding question, shows the current choice, same storage (sl-level), account sync where preferences already sync, applies live to quiz + recommendations, never resets progress, no onboarding again, theme + language. | snakelist-synced.html, events/cursor.js, tests/quiz-level-p28.js | Helper layout-p28 (worktree, not deployed): tests/quiz-level-p28.js 29 passed / 0 failed locally (account part with a stubbed account). Not checked on the live site yet. / 28 Dec LIVE: tests/quiz-level-p28.js against https://snakelist.com/ 29 passed, 0 failed (deployed c1b7b70ec). _(checked 2026-12-28)_ | D28-QUIZLEVEL-01, D28-QUIZLEVEL-06 |

## Part P - 3D

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| P01 | Species colours, patterns, heads, proportions, scales, eyes | P2 | IN PROGRESS | Side-by-side photo review recorded per species. | species/3d/, data/3d-review.json | Round 1 live 18 Dec; data/3d-review.json reviewed ~21 species; most models not checked one by one. | D18-3D, SN705-4, F49, K5 |
| P02 | Movement; the view never moves with the snake when the user does not move | P2 | IN PROGRESS |  | species/3d/ | R27 ("told you 5 times") never confirmed fixed. | R27, K4, 42 |
| P03 | Accurate mouths/teeth per group (no viper fangs on pythons) | P2 | IMPLEMENTED, NOT VERIFIED |  | species/3d/, data/dentition.json | Released v7.06 (V706B). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | V706B-1, V706B-2, V706B-3 |
| P04 | Family differences visible | P2 | IMPLEMENTED, NOT VERIFIED |  | species/3d/ | Released v7.05 (SN705-2). | SN705-2 |
| P05 | Habitats + lighting | P3 | IN PROGRESS |  | species/3d/ |  | T19 |
| P06 | Performance (load time, memory, presets) | P2 | IN PROGRESS |  | species/3d/ |  | T17, F59, 45 |
| P07 | Camera, no clipping | P3 | IN PROGRESS |  | species/3d/ |  | D18-3D |
| P08 | New species in 3D or labelled approximate | P3 | NOT STARTED |  |  |  | D24-NEWSPECIES |
| P09 | Honest labels: approximations marked; never claim thousands of verified unique models | P1 | IMPLEMENTED, NOT VERIFIED |  | species/3d/ | Honest model note live (D18-3D). | D18-3D |

## Part Q - Mobile and tablets

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| Q01 | Homepage on phones (panels, cards 1-2 per row) | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit (M18 rows). | M18-PANELS, M18-CARDS |
| Q02 | Header not crowded | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | M18-GEAR |
| Q03 | Bottom tab bar only when the top tabs cannot be seen | P1 | IN PROGRESS |  | snakelist-synced.html | Helper map-p24 working. | D24-BOTTOMNAV |
| Q04 | No button overlap on phones | P1 | IN PROGRESS |  |  | See H09. | D24-NOOVERLAP |
| Q05 | No text overflow | P2 | IMPLEMENTED, NOT VERIFIED |  |  | D23B-LONGLBL. | D23B-LONGLBL, M18-TYPE |
| Q06 | Filters usable on phones | P2 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | M18-SEARCH, D18C-FILT-MOBILE |
| Q07 | Bottom sheets / bottom nav never cover content | P1 | IN PROGRESS |  |  |  | D24-MAP, D24-BOTTOMNAV |
| Q08 | Portrait, landscape, tablets | P2 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit (M18-PAGES). | M18-PAGES, G15, T3 |
| Q09 | Galleries on phones (swipe) | P2 | IN PROGRESS |  |  |  | D24-GALLERY |
| Q10 | Seasonal animations on phones (countdown sizing, fireworks framing, safe areas) | P1 | IN PROGRESS |  | events/ |  | D24-SEASON |
| Q11 | Slow devices | P1 | IN PROGRESS | Usable time and memory measured and improved. |  | Usable ~20 s on a 4x-slow phone; iPad lag rows (D3, 37) partly done. | M18-PERF, D3, 37, 38 |

## Part R - Events, photography and community

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| R01 | Event pages + events calendar (LIVE / COMING SOON / PREVIEW / ENDED) | P2 | IMPLEMENTED, NOT VERIFIED |  | events/ | SF1 tested; goes live by itself on each festival date. | SF1, R50 |
| R02 | Legitimate photo submissions with credit + permission | P2 | IN PROGRESS |  |  | "Send photo to creator" flow (F62) status unclear. | F62, P17-PHOTO |
| R03 | Photographer of the Week (Month/Year where planned) | P3 | NOT STARTED | Fair rules, credit, permission. |  |  | P17-PHOTO |
| R04 | Community discovery | P2 | IN PROGRESS |  |  | Blocked partly by N09. | SL-PUB2 |
| R05 | Event visibility without popup overload | P2 | IMPLEMENTED, NOT VERIFIED |  | events/ |  | SF10, I4 |
| R06 | Moderation + privacy for community content | P1 | IN PROGRESS |  | firebase/ |  | SG29 |
| R07 | Small 2027 festivals (Lunar New Year - Goat, Carnival, St Patrick, Easter, Anniversary plan) | P3 | IMPLEMENTED, NOT VERIFIED |  | events/ | SF3-SF7 preview ready; go live by date. | SF3, SF4, SF5, SF6, SF7, FL rows |

## Part S - Plus, Install App and Settings

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| S01 | Install page UX with real, current screenshots | P2 | IN PROGRESS |  | install.html | NEW (24 Dec live screenshot): the phone mockup on the Install page still shows "V7.04" while the site is v7.19. | P17-INSTALL, T20 |
| S02 | New Plus mark based on the real logo | P3 | NOT STARTED |  |  |  | P17-ICONS |
| S03 | Plus shown as "Coming soon" until real subscriptions work (no working-looking checkout) | P1 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | H17. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | H17, S2 |
| S04 | Stripe test-mode lifecycle (checkout, webhook, unlock, reload, cancel, renewal); test kept separate from live | P1 | BLOCKED |  | firebase/functions/, firebase/ | Website + code tested; Firebase functions/secrets wait for the account holder (D21-PLUS). | D21-PLUS, D19-PLUSLIVE, G9, 49 |
| S05 | Live payments at EUR 4.99/year (price_1Uf5QmRp3maaJph4gsOnrtnQ) | P2 | BLOCKED |  | firebase/functions/ | Waiting for the account holder steps. | D19-STRIPE, D21-PLUS, 50 |
| S06 | Settings layout (same size across tabs, organised) | P2 | IN PROGRESS |  | snakelist-synced.html |  | G27, T8 |
| S07 | Language, appearance and panel preferences persist and work site-wide | P1 | IMPLEMENTED, NOT VERIFIED |  |  | Language G02 and theme H01 verified; panel prefs not re-checked. | D23B-LANGKEEP, D24-DARKPAGES |
| S08 | Account + navigation issues (switching accounts, Google sign-in) | P2 | IMPLEMENTED, NOT VERIFIED |  |  | F46 not a bug (preview copy); F48 status unknown. | F46, F48 |
| S09 | Text Size setting (5 sizes, slider, preview, saved) | P3 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | TS rows functionally tested; release not confirmed in the tracker. | TS1, TS2, TS6 |

## Part T - Video, logo and presentation

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| T01 | Every page header shows the real snake-S logo, not plain letters | P1 | IN PROGRESS |  | all website pages | Helper working. | D24-LOGO |
| T02 | S icon / favicon sharp at 16-512 px | P2 | IMPLEMENTED, NOT VERIFIED | Deploy, then check live. | app/ | Approved 25 Dec; swapped in (ui-approved-p25, TESTED - NOT DEPLOYED). | D22-LOGO, BR rows |
| T03 | Santa hats on logo + snakes | P3 | IMPLEMENTED, NOT VERIFIED |  |  | earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | BR3, HT rows |
| T04 | Pom-pom secret video trigger | P3 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | VID-POMPOM deployed + tested live 17 Dec. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | VID-POMPOM |
| T05 | Presentation / update film (real footage, licensed music) | P3 | BLOCKED |  | video/ | VIDEO-v8 waiting for Eduardo (music + approval). | VIDEO-v8, V704-10, DS1 |
| T06 | Truthful versions + changelogs; never claim media exists without checking | P1 | IMPLEMENTED, NOT VERIFIED |  | version.json, NEWS | Live version.json = repo = 7.19 (24 Dec). Install mockup shows an old version (S02). | VID-VERBTN |
| T07 | Share card logo identical to the real logo; more share targets | P3 | IN PROGRESS |  |  | F27/F28/E3/E5 waiting for approval since 1-3 Dec (old tracker). | F27, F28, E3, E5 |

## Part U - Performance and reliability

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| U01 | Slow first load (15 MB page) | P1 | IN PROGRESS | Measured before/after on phone + desktop. | snakelist-synced.html | Phone usable ~20 s (M18-PERF); D19-SEO-SPEED IN PROGRESS. | D19-SEO-SPEED, M18-PERF, PERF702, V703-2 |
| U02 | No needless reloads (opening, Plus refresh) | P1 | IMPLEMENTED, NOT VERIFIED |  |  | D18B-PLUSREFRESH, D19-OPENING. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D18B-PLUSREFRESH, D19-OPENING |
| U03 | Image loading | P2 | IMPLEMENTED, NOT VERIFIED |  |  | srcset/lazy live. | D19-SEO-IMAGES |
| U04 | Map performance (phone jank) | P2 | IN PROGRESS |  |  | MAP704-5 remaining phone jank: Open. | MAP704-5 |
| U05 | 3D performance | P2 | IN PROGRESS |  |  |  | T17 |
| U06 | Seasonal animation performance | P2 | IN PROGRESS |  |  |  | D24-LIGHTS, D24-SEASON |
| U07 | Remove conflicting/dead code | P2 | IN PROGRESS |  |  | Dead filter designs removed (V709T-2); more remains. | V709T-2, V709T-3 |
| U08 | No JS errors | P1 | IMPLEMENTED, NOT VERIFIED |  |  | Live 24 Dec: 0 page errors on the homepage (1366) and the Portuguese species page. No site-wide error monitoring. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ |  |
| U09 | No CSS conflicts (night green defined once) | P2 | IMPLEMENTED, NOT VERIFIED |  |  | Root cause fixed v7.17 (D23-ROOT). | D23-ROOT |
| U10 | Live site = repository release (no stale deployment) | P1 | VERIFIED COMPLETE | version.json live equals repo after each release. | version.json | Live https://snakelist.com/version.json {"v": "7.19"} = repo version.json (24 Dec). _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ |  |
| U11 | No needless requests (Sightings code loads only when opened) | P2 | IMPLEMENTED, NOT VERIFIED |  |  | sightings-p22 A1 (22 Dec). | D22-LIVETEST |
| U12 | Loading states + error handling everywhere | P1 | IMPLEMENTED, NOT VERIFIED |  |  |  | N17, S5 |
| U13 | Never lose user data across changes | P0 | IMPLEMENTED, NOT VERIFIED |  |  | Ongoing rule; catalog-p23 E (23 Dec). | T2, D23-USERDATA |
| U14 | No broken navigation | P1 | IMPLEMENTED, NOT VERIFIED |  |  | Routes audit (D23B-LANGROUTES). | D23B-LANGROUTES |
| U15 | No visual regressions (screenshot baseline as a release step) | P1 | IN PROGRESS |  | tools/ | Baseline tool exists (design-p22 B4); not a release gate. | D22-DESIGNSYS |
| U16 | Internal files not publicly reachable | P2 | IN PROGRESS | Internal notes not served (or not linkable) on snakelist.com. | build-site.py | Live 24 Dec: /CLAUDE.md, /SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md and /docs/quality/catalog-p23.md answer 200 (robots.txt only disallows them). This new master checklist will be public too once pushed. _(checked live check 24-25 Dec (Playwright/curl against https://snakelist.com, v7.19))_ | D21-NOINTERNAL |
| U17 | Memory use (Eduardo measured 700 MB; target ~100 MB) | P2 | IN PROGRESS |  |  | Old row 38 "IMPLEMENTING" since 1 Dec; no recent measurement. | 38 |

## Part V - Accessibility (added: listed in brief 08.1, not in Parts A-U)

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| V01 | Keyboard navigation and visible focus everywhere (tabs, filters, map, viewer, Cabin, events) | P2 | IN PROGRESS | Every control reachable and operable by keyboard. | snakelist-synced.html | Focus/Escape checked on species pages (G38, v6.65); site-wide audit T26 never done. | T26, G38 |
| V02 | Contrast AA in light and dark | P2 | IMPLEMENTED, NOT VERIFIED |  | snakelist-synced.html | AA reported for filter buttons (V706S-4) and in I13. earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | V706S-4, I13 |
| V03 | Reduced motion respected (opening, seasonal effects, fireworks, Wild Feed, 3D) | P1 | IN PROGRESS |  | snakelist-synced.html, events/ | Implemented for several features; new seasonal work (D24-NEWYEAR/SEASON) must include it. | D24-NEWYEAR, D24-SEASON, S4 |
| V04 | Labels and aria attributes (also translated) | P2 | IN PROGRESS |  | snakelist-synced.html | aria-* not translated yet (D23B-LANG). | D23B-LANG, T26 |
| V05 | Touch targets >= 44 px | P2 | IMPLEMENTED, NOT VERIFIED |  |  | 44 px targets reported (I13, M18). | I13, M18-CABIN |
| V06 | Screen-reader announcements for dynamic content (results count, Sightings loading/errors) | P3 | NOT STARTED |  |  |  |  |

## Part W - Automated testing and deployment verification (added: listed in brief 08.1)

| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |
|---|---|---|---|---|---|---|---|
| W01 | One regression run before every release | P1 | IN PROGRESS | A documented list/runner of the release-gate tests, run and recorded per release. | tests/ | 155 test files exist; no runner or CI in the repo; each helper runs its own subset. | D23B-TESTS |
| W02 | Tests can run against the live site | P1 | NOT STARTED | A BASE/URL override so the same test checks https://snakelist.com after deploy. | tests/ | NEW: tests hard-code http://127.0.0.1:PORT; earlier "run against snakelist.com" results needed ad-hoc edits. |  |
| W03 | Catalog consistency gate in the build | P1 | VERIFIED COMPLETE | build-site.py stops when a species would disappear or a total disagrees. | build-site.py, tools/catalog_consistency.py | build-site.py line 620 runs tools/catalog_consistency.py; run 24 Dec: 0 problems, 5 notes. _(checked tool run 24 Dec)_ | D23-TESTS |
| W04 | Live verification after every public release (+ artifact republished) | P1 | IMPLEMENTED, NOT VERIFIED | Named scenario on desktop + phone after deploy; artifact link sent. | tools/build_artifact.py | v7.19 verified live + artifact updated (commit 8299d54b3). earlier session reported VERIFIED LIVE; not re-checked in the 24-25 Dec audit | D23B-VERIFY, V710-R |
| W05 | SEO + seasonal-timeline tests in the release gate | P2 | NOT STARTED | F16 + L05 tests run automatically before a release. | tests/ |  | D24-SEO, D24-SEASON |

## Appendix - rows the old tracker still shows as not done (453)

Taken from `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md` on 24 Dec (status words such as NOT STARTED, IMPLEMENTING, PARTLY, TESTED - NOT DEPLOYED, WAITING, PROPOSAL, BUILT, TO DO). Many were later shipped by a release row or replaced by a newer request; they stay listed here until someone re-checks each one and records the result (in the old row, and in the master item named by its part). Part = keyword guess.

| Line | Old id | Part | Request | Old status (verbatim, shortened) | Hint |
|---|---|---|---|---|---|
| 18 | Opening: scroll  | I | Opening: scroll lag while it plays + looks like a reload at the end | INVESTIGATING (helper) |  |
| 20 | Christmas logo:  | J | Christmas logo: professional art-directed holiday logo (lettering, festive snake + hat, holly/snow, colours, entrance, responsive) — normal logo uncha | IMPLEMENTING (helper) → needs Eduardo's approval |  |
| 21 | 3D colours/heads | P | 3D colours/heads round 2: corn snake + ~40 famous species | IMPLEMENTING (helper) |  |
| 22 | Memory toward ~1 | U | Memory toward ~100 MB (Eduardo measured 700 MB) | IMPLEMENTING (helper) |  |
| 23 | Plus sandbox tes | S | Plus sandbox test with Eduardo: checkout → webhook → unlock → reload → cancel → renewal | waiting for Eduardo's retry |  |
| 42 | D18-3D | K | 3D snakes: real improvements to representative models (colours, patterns, eyes, anatomy, scales, heads, teeth, movement, habitats, lighting, textures, | IN PROGRESS (round 1 LIVE 18 Dec: Naja hoods, Gaboon + boa patterns, honest model note; most other models not |  |
| 43 | D18-UX | K | UX across the site: simplify confusing flows; small details (alignment, padding, heights, radius, wrapping, cropping, shadows, hover, fonts, duplicate | NOT STARTED |  |
| 44 | D18-IDEAS | K | Own improvement ideas, implemented where useful | NOT STARTED |  |
| 71 | D18C-FILT-CONSIS | N | (18 Dec filter brief) Same design principles across Checklist, Map, Sightings, Quiz, Habitat Explorer, Compare and other discovery tools (keep behavio | IN PROGRESS |  |
| 84 | P17-OPEN | C | Opening: never refresh/restart/flash; photos in background -> smooth transition -> one random featured photo | PARTLY - DEPLOYED: opening ends on a random photo of the licensed hero set (was always the same); unapproved o |  |
| 86 | P17-FBTN | E | Big filter buttons: better icons (one style), Modern Wildlife colours, hover preview of contents (touch equivalent), no click glitches | DEPLOYED 17 Dec (live, smoke-tested 1366+390, 0 errors): new 10-icon set, 10 distinct colours, hover preview f |  |
| 90 | P17-CABIN | J | Cabin: much more beautiful, nothing overlapping, Shake Present + Unwrap Present, smooth entrance, no replay claims | NOT STARTED |  |
| 92 | P17-SIGHT | N | Sightings opens on My Sightings; nicer empty state; Community (iNaturalist permitted + public SnakeList); better sightings map linked to list | PARTLY - DEPLOYED: opens on My Sightings, clearer empty state, map key matches pins, group list fixed. Communi |  |
| 93 | P17-FEED | N | Wild Feed (vertical photo/video feed) with credits, Save/More info/3D/Mark seen; non-personalised by default, opt-in personalisation, no compulsive de | NOT STARTED (P2 - preview only) |  |
| 94 | P17-MAP | M | Main map cut-off area: find the real cause and fix; better markers/colours | DEPLOYED 17 Dec (live, smoke-tested 1366+390, 0 errors): map capped to window height on desktop (projector 136 |  |
| 95 | P17-PANELS | S | Homepage panels: clean default, Settings > Homepage Panels (show/hide, order, max, compact), one-time dismissible hint | NOT STARTED |  |
| 96 | P17-BORED | U | "Looking for something to explore?" activities prompt + compact menu, hideable | NOT STARTED |  |
| 97 | P17-PHOTO | R | Photography showcase (credited), future competitions with fair judging rules, uploads with ownership/privacy | NOT STARTED (showcase first; competitions P2) |  |
| 98 | P17-ICONS | S | Internal icons redesign (one style); new SnakeList Plus mark based on the real logo; main logo unchanged | NOT STARTED |  |
| 99 | P17-INSTALL | S | Install App button/page review | NOT STARTED |  |
| 100 | P17-POPUPS | P | Popup/panel coordinator: one major modal at a time, nothing during opening/map/3D; settings for optional prompts | NOT STARTED |  |
| 101 | P17-3D | P | 3D: realistic, accurate featured species (anatomy, colours, patterns, movement, See Bite, habitats, controls, performance) | NOT STARTED for this round (earlier rounds: 3d-bite, 3d-accuracy) |  |
| 103 | P17-REHEARSE | Q | Full rehearsal of the presentation path on snakelist.com (desktop classroom size + phone) | DONE on live (1366x768, 1920x1080, 390): all 14 steps work, 0 page errors. Found + fixed and deployed: achieve |  |
| 104 | P17-IDEAS | E | Own improvement ideas (spotlight, compare, recently explored, search, sources, random snake, loading) | NOT STARTED |  |
| 114 | F1 | M | Location → city search panel: cities in alphabetical order | NOT STARTED |  |
| 115 | F2 | M | All search bars (location etc.) look like the homepage search bar: white placeholder words, solid box (no lines/gaps), same shape | IMPLEMENTED (not deployed, needs Eduardo OK - visual) |  |
| 118 | F5 | C | Can't scroll before the photo; scrolling during the photo works and is smooth (not laggy); no reload look at end | NOT STARTED |  |
| 119 | F6 | D | Mark Seen button (and all buttons/colours) on species & other pages identical to the app's checklist cards | IMPLEMENTED (not deployed, needs Eduardo OK - visual) |  |
| 122 | F3 | C | Milk snake photo still shows it eating a snake — replace; re-scan ALL photos for eating/hurt/inappropriate | NOT STARTED |  |
| 123 | F4 | C | Clicking a photo: no name/text on the image; open in high quality | NOT STARTED |  |
| 126 | F7 | M | See regions/states etc.: don't grey out everything else; show regions only; when picking a region inside a country, other areas keep their normal colo | NOT STARTED |  |
| 127 | F8 | M | Hover tooltip after See regions: some spots show only the country — always show region + country | NOT STARTED |  |
| 128 | F9 | K | See cities: many more cities, with the city name next to each dot | NOT STARTED |  |
| 129 | F10 | M | See states → See cities → Hide states → See states: cities must be hidden (each button resets the other layers) | NOT STARTED |  |
| 130 | F11 | M | Holding down (press/drag) on the map must not hide islands | NOT STARTED |  |
| 131 | F12 | J | Christmas countdown box left edge aligned with the left edge of 'About creator' | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 132 | F13 | M | Satellite: whole map at the sharp zoomed-in quality without zooming; no blocky 'cubes' while tiles load | NOT STARTED |  |
| 133 | F14 | M | Clicking a country with an enclave inside: the enclave must not be coloured | NOT STARTED |  |
| 142 | F15 | M | Regions with no recorded species get a different colour — Eduardo will choose the colour | BLOCKED |  |
| 143 | F16 | S | Never show recent updates again after 'stop showing' (remembered on the device, signed in or not); brief: remove the automatic Updates popup completel | NOT STARTED |  |
| 144 | F17 | J | Countdown panel: presents along the bottom | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 145 | F18 | J | Stockings red; clicking a stocking gives presents | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 146 | F19 | J | Mistletoe on/above the Christmas tree | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 147 | F20 | J | After finishing a task and clicking Open present, the task is hidden | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 148 | F21 | J | Pop-up effect better and used on more Christmas things | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 155 | F22 | M | Colour legend after See regions smaller when the map panel is small (don't block the map) | NOT STARTED |  |
| 156 | F23 | M | See districts etc.: buttons only say 'Most species' / 'Fewest species', side by side | NOT STARTED |  |
| 157 | F24 | J | A finished task stays 'finished — open your present' after leaving and coming back | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 158 | F25 | J | Opening a present: never by itself — click the button, present shakes, then opens | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 159 | F26 | J | Presents in different colours, always on the cabin floor (never floating), locked until their task is done | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) |  |
| 169 | G1 | N | Full map redesign: grouped toolbar (Explore/Layers/Filters/My wildlife/Tools), clean panels, markers + clustering + compact popups, range legend nativ | NOT STARTED |  |
| 170 | F60 | C | "Photos should always be centred to the eyes or head" (3 Dec) | VISUALLY VERIFIED (not deployed - on a helper branch) |  |
| 171 | G2 | M | Independent deep audit of EVERY map feature and combinations; feature inventory in this file | INVESTIGATING — found while fixing F1–F23 (map-fix branch): fixed - a tap on a country's coast/border with its |  |
| 172 | G3 | J | Rebuild: entrance sequence (snowy forest → cabin → door opens → inside, skippable), beautiful exterior, interior (tree, fireplace, stockings, presents | NOT STARTED |  |
| 173 | G4 | J | Hover effects + popups replaced with refined ones (no big scaling/glow/jumps) | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) - Cabin tree/fire/basket: so |  |
| 174 | G5 | J | Tasks redesigned: varied, fun, short (snake ID, map clue, cabin find, photo challenge, quiz, decoration) — no grinding, persistent progress | NOT STARTED |  |
| 175 | G6 | J | Clear states (today/claimed/missed-recoverable/future/skip/Plus bonus), skips & streak rules explained, server validation, multi-tab/account safe | NOT STARTED |  |
| 176 | G7 | S | Permanent Plus page + nav/account link, Free vs Plus, €4.99/yr auto-renew wording, status + Manage subscription; ad-free = planned | NOT STARTED |  |
| 177 | G8 | S | Event archive for Plus (revisit past events) — expired limited rewards NEVER claimable, enforced on the server | NOT STARTED |  |
| 178 | G9 | S | Lifecycle verification: purchase, webhook, persistence, renewal, cancel, failed payment, expiry (needs Eduardo for sandbox actions) | waiting for Eduardo |  |
| 179 | G10 | P | Remove automatic Updates popup forever; keep All Updates in Settings; Update Videos library in Settings; newest video offered once (per account/device | PART DONE: automatic Updates popup removed, All Updates in Settings (see F16); Update Videos library not start |  |
| 180 | G11 | T | First official SnakeList update film (real footage, captions, licensed music, MP4 1080p + thumbnail) | NOT STARTED |  |
| 181 | G12 | H | Coherent visual system (buttons, inputs, cards, tabs, dialogs, focus) — keep original colours | NOT STARTED |  |
| 182 | G13 | C | Cinematic intro identity (snake imagery, S + tick, letters), Skip, quick for returning users | NOT STARTED |  |
| 183 | G14 | P | System-wide 3D realism + performance (shared architecture, all species, coverage report) | ongoing |  |
| 184 | G15 | S | Installed app + phone/tablet audit (safe areas, back button, overflow, gestures) | NOT STARTED |  |
| 185 | G16 | N | New features only if useful: compare, habitat explorer, species of the day, sighting stats, collections | NOT STARTED |  |
| 186 | F27 | J | Share picture logo must be IDENTICAL to the opening logo (letters + snake S + tick; Christmas version during Christmas) — Eduardo: "wrong letters, wro | IMPLEMENTING |  |
| 187 | F28 | N | Share my sightings: more places to share (TikTok, Instagram, WhatsApp, etc.) | IMPLEMENTING |  |
| 188 | F29 | J | Better physics for the snow on the SnakeList letters (sits, piles and drapes naturally on each letter's top) | BUILT — waiting for Eduardo's OK (2 Dec: snow computed from the font's own glyph outlines - only on sky-facing |  |
| 189 | F30 | J | Presents on the countdown look better | BUILT — waiting for Eduardo's OK (2 Dec: 3D boxes with lid/side shading, ribbons crossing on the lid, bows; sm |  |
| 190 | F31 | J | Stocking tick: back to how it looked before the 1 Dec logo redesign, only adding the white lines (stripes) | BUILT — waiting for Eduardo's OK (2 Dec: the v6.58 and v6.59 stockings were the same SVG; new = that stocking |  |
| 191 | F32 | J | Snow in the "Merry Christmas from SnakeList" panel white (snowflakes were gold) | IMPLEMENTED (work branch) — screenshot sent |  |
| 192 | F33 | M | Under the map: countries with the most species; hidden when typing/clicking in the map | IMPLEMENTING (helper) |  |
| 193 | F34 | J | "Merry Christmas from SnakeList" appears faster on entering (right after the opening, not after scrolling) | IMPLEMENTED (work branch): before = never appeared without scrolling into the list; after = 1.2–1.8 s after th |  |
| 194 | F35 | M | Top-countries list: rank numbers (1, 2, 3…) centred vertically on the left, not top-left | IMPLEMENTING |  |
| 195 | F40 | J | Improve the snow on the logo: soft domed pillows with rolling lumps instead of flat slabs, rounder edges, fewer drips, lighter body shade, small twink | DONE (preview v6.61) - before/after screenshots at 1400px light+dark, checked by eye |  |
| 202 | F47 | M | Clicking Allow location makes SnakeList hide the location - fix | DONE (work branch, 3 Dec) - cause: the camera's Use my location looked the place up before the map's country o |  |
| 203 | F48 | S | Switching accounts: take you back to the home screen instead of reloading SnakeList | DONE (work branch, 3 Dec) - switching (and adding) an account happens in place: no reload, the other account's |  |
| 204 | F49 | K | Colours and patterns still wrong - recheck EVERY snake against many photos | IN PROGRESS (work branch, 3 Dec): 44 best-known species checked side + head close-up against their photos befo |  |
| 205 | F50 | P | Movement very glitchy/laggy - fix | DONE (work branch c479ca13, 3 Dec) - steep belly-line ramp under the snout was tipping the neck; trail heights |  |
| 206 | F51 | P | Scales really 3D; nostrils and every detail accurately carved | BUILT (work branch, 3 Dec): parallax-occlusion scales from a real height map with self-shadowing (overlapping |  |
| 207 | F52 | U | Switching habitats (and anything else) opens fast, never ~20 s | PART DONE (work branch, 3 Dec) - habitat switching: the habitat list is no longer rebuilt on every pick, the m |  |
| 208 | F53 | H | 'Introduced by people' -> 'Invasive' | DONE (work branch, 3 Dec) - every user-visible "introduced (by people)" now says "invasive": app (map key, cou |  |
| 209 | F54 | P | Stop slithering: snake slithers well and fast into a good viewing position | DONE (work branch) - Stop slithers into a relaxed curve in ~1.1 s (max 1.5), head ~40 deg to camera, camera gl |  |
| 210 | F55 | P | See it eat absolutely accurate (based on real feeding videos) | DONE (work branch) - by species: constrictors strike+coil; vipers (and mambas on rodents/birds) strike-release |  |
| 211 | F56 | P | After coiling, show the snake moving back into place the way a snake would (no snapping) | DONE (work branch) - crawls out of its coils along the head path and back to rest (no morph) |  |
| 212 | F57 | K | Mouth invisible during See it eat - fix (+ any other problems) | DONE (work branch) - camera looks at the mouth from front/side, choosing a view no body part blocks, during ho |  |
| 213 | F58 | P | Caption words stay long enough to read | DONE (work branch) - each caption >= 2.5 s + 60 ms/letter; too-short captions 10/10 -> 0/9 in all four eat run |  |
| 214 | F59 | P | 3D takes too long to load - faster everywhere | IMPROVED (work branch, 3 Dec): pattern-worker race fixed (every open sat at a 30 s timeout), first picture no |  |
| 216 | F61 | C | Choose photo button inside your images of the snake; choosing closes the panel and shows it as the snake's photo | FUNCTIONALLY TESTED (helper branch, public, not deployed yet) - Your photos: a Choose photo button under each |  |
| 218 | F63 | U | 'Date and place' -> 'Description' in Mark seen | FUNCTIONALLY TESTED (public, not deployed yet) - card button "+ date & place" -> "+ Description"; Mark seen pa |  |
| 219 | F64 | N | See other photos (everyone's posts); Post sighting button (description required, date/place may be 'I don't know'); shows your posted sighting; iNatur | BUILT AS PREVIEW "sightings2" (?preview=sightings2) - waiting for Eduardo's OK + rules deploy: Mark seen gets |  |
| 220 | F65 | J | Santa hats all real Santa hats - vary size/shape/type only, no striped or other-colour hats | DONE (work branch, 3 Dec) - all 12 hat variants are classic red Santa hats (red or scarlet, white trim and pom |  |
| 221 | F66 | J | Stocking less thin on the right side going up; remove the jingle bell from the S's Santa hat | DONE (work branch, 3 Dec) - the stocking's leg is wider (about +35%) with a fuller heel and cuff; the logo S's |  |
| 222 | F67 | N | Filters in the iNaturalist feature; also a home-screen button showing sightings as cards like the normal ones - PREVIEW FIRST | BUILT AS PREVIEW "sightings2" - waiting for Eduardo's OK: filters All/iNaturalist/SnakeList, species, place/co |  |
| 223 | F68 | J | "Improve the snow physics. 20th time I tell you." - real physics: falling flakes land on and build up on the letters, slide off slopes, drift with win | DONE (work branch, 3 Dec) - real snowfall on the header and cover logos: flakes at different depths drift on t |  |
| 228 | F73 | E | Has photo (verified, licensed photo) - check against the existing No photos chip, no duplicates | FUNCTIONALLY TESTED (v6.64) - Has photo = built-in photo with a recorded photographer and licence (3,060 speci |  |
| 238 | F36 | J | "Delete the mouth on the snake in the logo" (3 Dec) | BUILT — waiting for Eduardo's OK (3 Dec: the closed-mouth line and its corner stroke removed from snake_face() |  |
| 239 | F37 | J | "Make the stocking like it was way before Christmas was launched" (3 Dec) | BUILT — waiting for Eduardo's OK (3 Dec: git shows the stocking art of 26 Nov v6.42 (206e6089) and 30 Nov v6.4 |  |
| 240 | F38 | J | "Don't make all the santa hats on the snakes the same" (3 Dec) | BUILT — waiting for Eduardo's OK (3 Dec: 12 hat variants - tilt (back only, so the brim never drops on the eye |  |
| 242 | G17 | J | New art-directed Christmas logo + real logo on share card | BUILT — waiting for Eduardo's OK (screenshots sent) |  |
| 247 | G1 | M | Under the map: "Countries with the most snake species" (top 10, like it used to say); hidden as soon as you type or click something on the map, back o | FUNCTIONALLY TESTED (not deployed - visual, needs Eduardo's OK) |  |
| 254 | E3 | N | "My snake sightings" share picture shows plain text "SnakeList": must show the Christmas logo during Christmas and the normal logo (S snake + tick) th | FUNCTIONALLY TESTED - waiting for Eduardo's OK |  |
| 255 | E5 | T | "Add more websites to share like TikTok and stuff" | FUNCTIONALLY TESTED - waiting for Eduardo's OK |  |
| 262 | T1 | E | Scroll lag during opening; apparent refresh at end; keep scroll/auth/filters/data; no flash; strong homepage photos | IMPLEMENTED (branch) |  |
| 263 | T2 | N | Never lose lists, sightings, rewards, Plus, settings across UI changes | ongoing |  |
| 264 | T3 | Q | Phone/tablet layout audit at 320–1920 px, portrait + landscape; compact navigation; no overflow/clipping | NOT STARTED |  |
| 265 | T4 | J | Critical Christmas bugs (Advent 24 days, claims, streaks, skips, countdown Lisbon dates, no negative times) | partly (see A) |  |
| 267 | T6 | H | One colour palette, type scale, spacing, button system; less glow/gradients/nesting | NOT STARTED |  |
| 268 | T7 | I | Every button states; modal sizes, close, focus, scrolling | NOT STARTED |  |
| 269 | T8 | S | Organised settings | NOT STARTED |  |
| 270 | T9 | F | Field-guide quality pages, sections, missing-data states, SEO, consistent counts | partly (AdSense helper covers content/SEO) |  |
| 271 | T10 | M | Control grouping, phone drawers, markers, native/introduced, smooth transitions | NOT STARTED |  |
| 272 | T11 | M | Button not disappearing when a country is chosen; manual location; honest "near" wording | NOT STARTED |  |
| 273 | T12 | N | Panel layout, form, My Sightings journal, privacy | FUNCTIONALLY TESTED (sightings helper, v6.98 branch, not deployed) |  |
| 274 | T13 | O | All difficulties: correctness, design, feedback, results | NOT STARTED |  |
| 275 | T14 | H | Flow, uncertainty wording, retry, orientation | NOT STARTED |  |
| 276 | T15 | J | Palette (evergreen/cranberry/gold), Advent doors, Cabin, Serpent, snow performance | NOT STARTED (logo in progress) |  |
| 277 | T16 | C | Quality/crop/licence audit, responsive sizes, lazy loading | partly (see 34, 52) |  |
| 278 | T17 | P | Load time, memory, quality presets (Performance/Balanced/High) | partly (45) |  |
| 279 | T18 | P | Morphology templates per group, heads, scales, eyes, movement, coverage report | IMPLEMENTING (round 2) |  |
| 280 | T19 | M | Realistic habitats per region, snakes touch surfaces, honest "approximate" labels | NOT STARTED |  |
| 281 | T20 | S | Balanced colours, real screenshots, accurate Plus wording | TESTED - NOT DEPLOYED (v7.05 install helper): header Install button redesigned as a quiet pill (phones: compac |  |
| 282 | T21 | O | Verify progress/unlocks/persistence; cursor options | NOT STARTED |  |
| 283 | T22 | I | Short steps covering every feature, Back/Skip/Restart | NOT STARTED |  |
| 284 | T23 | S | Permanent Plus page (all year) from menu + account: price, auto-renew, Available now vs Coming soon (ad-free = planned) | NOT STARTED |  |
| 285 | T24 | K | Midnight Observatory-style preview, New Year snake; stays separate until its date | partly (preview exists) |  |
| 286 | T25 | I | Routine updates at most once per day; major ones once each; manual What's New | NOT STARTED |  |
| 287 | T26 | U | Keyboard, focus, contrast, reduced motion, labels | NOT STARTED |  |
| 288 | T27 | Q | Test all 10 user journeys on phone/tablet/desktop | NOT STARTED |  |
| 295 | 1 | J | Advent says "Sign in" while Eduardo is signed in | IMPLEMENTING |  |
| 297 | 3 | J | Stocking tick: only add Christmas stripes, keep the same shape | IMPLEMENTING |  |
| 300 | 6 | J | More (realistic) snow on the SnakeList letters | IMPLEMENTING |  |
| 307 | 13 | J | Merry Christmas panel without empty space | IMPLEMENTING |  |
| 309 | 15 | J | Christmas music: famous songs like "All I Want for Christmas Is You" | BLOCKED |  |
| 310 | 16 | J | Installed app icon turns Christmas without reinstalling | IMPLEMENTING |  |
| 311 | 17 | J | Big Christmas polish brief (Advent doors, rewards, Cabin, Serpent, mobile) | NOT STARTED |  |
| 318 | 20 | T | Logo doesn't shrink then jump big | IMPLEMENTING |  |
| 319 | 21 | E | Filter buttons "in the sky" when SnakeList opens | IMPLEMENTING |  |
| 320 | 22 | Q | Opening starts right away, smooth on iPad | IMPLEMENTING |  |
| 329 | 31 | M | Map reset button normal size | IMPLEMENTING |  |
| 331 | 33 | U | Pop-up effect in more places | IMPLEMENTING |  |
| 332 | 34 | C | No dead / eating snakes in photos | IMPLEMENTING |  |
| 334 | 36 | C | Pampas Lancehead big photo ≠ card photo | IMPLEMENTING |  |
| 335 | 37 | Q | iPad bugs | IMPLEMENTING |  |
| 336 | 38 | U | Memory: Eduardo measured 700 MB (1 Dec); target ~100 MB | IMPLEMENTING |  |
| 337 | 39 | S | Install page redesign, better colours site-wide | IMPLEMENTING |  |
| 338 | 40 | U | App looks like a real app | IMPLEMENTING |  |
| 339 | 41 | Q | Huge QA/mobile briefs (bottom navigation, click-every-button audit) | NOT STARTED |  |
| 346 | 42 | P | Slither smoothly, no stop-and-reset | IMPLEMENTING |  |
| 347 | 43 | P | Correct head shapes, colours, patterns, eye colours for every species (check online) | IMPLEMENTING |  |
| 348 | 44 | P | Smooth Green Snake: white belly, smaller eyes | IMPLEMENTING |  |
| 349 | 45 | P | 3D too laggy; slow to respond to every button (open, mouth, slither, habitats, quality…) | FUNCTIONALLY TESTED (partly) |  |
| 357 | 48 | C | Stripe webhook + signing secret | IMPLEMENTING |  |
| 358 | 48b | C | Test checkout button for an admin test account | IMPLEMENTING |  |
| 359 | 48c | C | Google sign-in reaches Firebase (shows errors instead of failing silently) | IMPLEMENTING |  |
| 360 | 49 | C | Test a sandbox payment, renewal, cancellation for the right account | NOT STARTED |  |
| 361 | 50 | C | Live payments | NOT STARTED |  |
| 362 | 51 | C | Cookie choice (Accept/Reject/Manage), no ads before consent | IMPLEMENTING |  |
| 363 | 52 | C | Photos that can't be used with ads | IMPLEMENTING |  |
| 387 | G15 | J | Logo never jumps to the corner and back; Santa hat stays put; S has no dots/lines in its skin; opening lag when scrolling + ending looks like a refres | PARTLY - hat drift 1.05%->0, S texture removed, snow kept at hand-over; logo corner jump NOT reproduced (safet |  |
| 404 | G32 | K | Full redesign: midnight palette, heading, hat snake, Lisbon countdown from timestamp, before/at/after midnight, lounge depth + activities, rewards car | FUNCTIONALLY TESTED v6.65 (preview) - tests/newyear-g32.js 50/0, newyear.js 67/0 |  |
| 407 | G35 | P | Representative species realism improved and listed; resources released; inactive scenes stop | PARTLY - 6 species checked vs photos (sea snake, blind snake, ball python, cobra, racer, diamondback); poses u |  |
| 423 | H6 | M | Reliable See snakes near me: permission handling, manual location, honest wording (country-level distribution != right here) | IMPLEMENTED (MAP): blocked/unavailable/timeout messages, Pick the spot on the map, honest country-level wordin |  |
| 427 | H10 | C | Audit every species photo: wrong species, blurry, bad crop, broken, missing; replace with licensed real photos; keep attribution | PARTLY (OPEN): 3,075 photos checked, 135 flagged, 4 fixed; 11 still need a better photo (no open licence found |  |
| 428 | H11 | P | Catalog-wide: family morphology (heads/eyes/mouths/bodies/tails), patterns/UVs/materials, lighting, natural poses + movement (no floating/twisting), h | PARTLY (3D): realism pass on for everyone; per-genus heat pits; file/mud/sunbeam/African file snake templates; |  |
| 431 | H14 | J | Every door improved (size, numbers, hover, opening, rewards, locked/claimed, streaks, skips, Plus bonus, completion reward); no duplicate claims | IMPLEMENTED (XMAS): "what to do now" card, today/locked-date/claimed states, Plus labelled; double-click/two-t |  |
| 435 | H18 | S | Archived events: revisit allowed, expired rewards never claimable - backend enforced (rules written v6.65, need deploy); lifecycle verification before | IMPLEMENTED in code (PLUS): client + firestore.rules refuse expired claims, rules tests added; rules NOT deplo |  |
| 439 | H22 | O | Categories, progress, reward display, unlocking, seasonal; saves correctly | PARTLY (FEAT): 3 new quiz achievements (160 total), synced keys; account-switch test not run; categories uncha |  |
| 441 | H24 | U | Chosen with judgment: e.g. species of the day, compare species, personal stats, collections; remove/simplify confusing things; preserve user data | PARTLY: field journal + photo quizzes + Compare with... done; Species of the day / custom collections NOT done |  |
| 453 | I4 | S | One overlay coordinator: no tasks / notifications / Plus promos / event popups during the opening, video or other blocking experiences; never stacked | FUNCTIONALLY TESTED (v6.66): one prompt queue + busy rule + SL_whenQuiet; "here" offers no longer stuck behind |  |
| 456 | I7 | J | Cabin substantial redesign: composition, perspective, lighting, textures, decorations, interactions, performance; depth + atmosphere | IMPLEMENTED (v6.66): new exterior + door entrance + panorama interior; christmas-r4 78/78. Waiting for Eduardo |  |
| 457 | I8 | J | Advent: obvious today / claimed / locked + why / next reward / Plus benefits; gifts, streaks, skips, progress, claim animations; touch + mouse + keybo | FUNCTIONALLY TESTED (v6.66): what-to-do card, locked dates, Plus labels, duplicate claims blocked; xmas-h12-h1 |  |
| 486 | K4 | P | 3D: no jumping/falling animations | IMPLEMENTING (3D helper) |  |
| 487 | K5 | P | 3D: species-accurate colours/patterns/sizes/anatomy/heads/scales/movement/habitats/viewer/See in Spot/perf for all species, tracking per stage, honest | IMPLEMENTING (3D helper) |  |
| 501 | K19 | P | Own design review of all pages | PARTLY v6.68: audit of every page (report in session); fixed: phone header (tabs 740 -> 595 px), Plus card sli |  |
| 522 | K3D2 | P | 3D redesign: colours/patterns/proportions per species | PARTLY: 7 species changed after side-by-side checks with their photos (green tree python, California kingsnake |  |
| 526 | K3D6 | P | Version bump, deploy, artifact | TO DO by whoever merges: this work did not touch snakelist-synced.html / index.html |  |
| 536 | H4 | J | "make the curve of the stocking in the logo ... be less fat, make the end of it longer" | DONE v6.72: logo-only boot STK_LOGO_BODY in tools/christmas_art.py (heel bulge -13 not -16, foot 17 tall not 2 |  |
| 551 | C8 | J | Progress = one small display; history/tasks/explanations in an optional view | DONE: one line ("Today's present is waiting · 3 of 24 opened"); "More" holds the explanation, Advent calendar |  |
| 557 | C14 | J | Version bump, deploy, artifact | TO DO by whoever merges (not done here on purpose) |  |
| 578 | E8 | J | Keep the simple v6.74 experience, states, glow, reward, saved data | DONE: same bar, 3 hot spots + 24 presents; "Today / Tap to open" tag restyled chunky (red, ink border), the "O |  |
| 580 | D3 | J | "Snakelist on iPad is too laggy" | PARTLY DONE v6.77 (emulated iPad Pro 11 in Chromium, CPU x4 slower; no real iPad/Safari here). Measured: Chris |  |
| 595 | S1 | S | "Make in settings you be able to change your click effect when you click something with the subscription having more stuff to use" | FUNCTIONALLY TESTED (not deployed): Settings > Display > new "Click effect" section, right after the Cursor se |  |
| 596 | S2 | S | Plus effects locked while payments aren't live | FUNCTIONALLY TESTED: Plus = SL_PLUS.active() (real subscription, or the events preview's labelled TEST switch |  |
| 598 | S4 | S | Light, never blocks the click, touch, reduced motion / calm, preview | FUNCTIONALLY TESTED: one small fixed box per click with 1-11 tiny nodes (CSS transform/opacity animations), re |  |
| 599 | S5 | S | "if snakelist opens on a slow device it should say poor connection" | FUNCTIONALLY TESTED (not deployed): a small dark pill "Poor connection – SnakeList may take longer to load." w |  |
| 616 | R1 | J | "don't let the snow ever go on top of buttons covering them" | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 617 | R2 | I | "make the opening not refresh during it" | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 618 | R3 | C | Settings: always start from the opening or from the photo, with a test | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 619 | R4 | E | A filter button's clicked colour should be its colour always | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 620 | R5 | A | New species always say when found | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 621 | R6 | E | No pop-up effect on species filters / filter buttons | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 622 | R7 | C | Species photos open right away when clicked | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 623 | R8 | P | Species page panel: "3D" not "Explore in 3D"; Want to see as a star on the picture like the homepage | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 624 | R9 | C | Species pages: sentences centred; the info panel next to the image, not on top | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 625 | R10 | C | No photo -> button to send a photo to the creator | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 626 | R11 | J | Opening a present: shaking sound, then click/drag 3 times | IN PROGRESS |  |
| 627 | R12 | J | Christmas Cabin rebuilt in a stylized 3D game look (long spec) | IN PROGRESS |  |
| 628 | R13 | J | Fullscreen in the Cabin | IN PROGRESS |  |
| 629 | R14 | N | 3D map: sightings as markers, not dots; 3D map less laggy | IN PROGRESS |  |
| 630 | R15 | C | Look around (zoom/pan) when you click a species photo | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 631 | R16 | N | Sighting panel wider/bigger on laptops and computers (keep phone one) | IN PROGRESS |  |
| 632 | R17 | N | Sightings a tab instead of a button | TO DO (wave 2) |  |
| 633 | R18 | J | "countdown on the left side not center" | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 634 | R19 | D | Species pages completely redesigned (long spec) - 5 example species first, then all | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 635 | R20 | J | Pop-up effect of the buttons below the countdown much smaller | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 636 | R21 | N | Map sightings switch -> just a button | IN PROGRESS |  |
| 637 | R22 | M | Map buttons (Bookmarks etc.) with a border like the Filters button | IN PROGRESS |  |
| 638 | R23 | M | Map Filters = the new homepage filters; "See it in spot" shows exactly where the photo was taken | IN PROGRESS |  |
| 639 | R24 | N | Favourite button on sighting cards (and homepage) -> Favourite sightings in the Sightings tab | TO DO (wave 2) |  |
| 640 | R25 | N | Sightings tab with its own tabs: map sightings, favourites, SnakeList community sightings, My sightings with a posting form + photo from gallery | TO DO (wave 2) |  |
| 641 | R26 | P | Mark seen / See more info / 3D buttons less tall | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 642 | R27 | P | 3D: the view must not move with the snake when the user doesn't move ("told you 5 times") | TO DO (wave 2) |  |
| 643 | R28 | P | 3D snakes more realistic per species: head shape, scale size... | TO DO (wave 2) |  |
| 644 | R29 | P | 3D fullscreen button bigger | TO DO (wave 2) |  |
| 645 | R30 | P | The panel at the top of the map also in the 3D panel | IN PROGRESS (map helper checks meaning) |  |
| 646 | R31 | P | 3D anatomy: fewer labels when zoomed in; "Head parts" not "Head: its parts"; bigger explanation panel | TO DO (wave 2) |  |
| 647 | R32 | U | A page about snakes and everything about snakes: "ALL ABOUT SNAKES" (long spec) | BUILT + TESTED on worktree branch (not versioned / deployed yet) - see "8 Dec - All About Snakes page (AS rows |  |
| 648 | R33 | N | Complete sightings system: own SnakeList sightings + iNaturalist, verification states, journal, privacy, community map (long spec, phases 1-4) | TO DO (wave 2) |  |
| 649 | R34 | M | Map country click -> "See more info" button -> that country's page | IN PROGRESS |  |
| 650 | R35 | N | Modes that don't go together hide each other (e.g. Sightings vs Near me), everywhere | IN PROGRESS |  |
| 651 | R36 | M | Map "See near me" doesn't scroll you down to the panel | IN PROGRESS |  |
| 652 | R37 | M | Bookmark in the map with the checklist -> say "go to the checklist to add" instead of nothing | IN PROGRESS |  |
| 653 | R38 | M | Bookmarks button at the top right bigger in the checklist | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 654 | R39 | M | Search: no auto-doing things (Tab hint like Google); search countries/states/cities/people/places = same results as filters; truer answers | PARTLY: no auto-rewrite, Tab hint, places = same as filters; people names in sightings waits for the sightings |  |
| 655 | R40 | J | Christmas Cabin button below the countdown uses the Cabin's tree logo | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 656 | R41 | J | Christmas lights on top of the countdown | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 657 | R42 | J | Clicking the countdown: those lights replace the top lights; presents bigger and more; clicking them -> Cabin to open an Easter-egg present | LIVE v6.79 (snakelist.com + artifact, 8 Dec; tests: species-v679, home-search-v679, map, click-effects, poor-c |  |
| 658 | R43 | O | Secret SnakeList Easter eggs around the site; find them all -> a really good award | TO DO (wave 2) |  |
| 659 | R44 | J | Opened presents appear unwrapped | IN PROGRESS |  |
| 660 | R45 | O | Achievements rebuilt from scratch (long spec), keep all earned data | TO DO (wave 2) |  |
| 661 | R46 | U | About SnakeList page completely rebuilt (long spec): story, real timeline from git, before/after, features, numbers, behind the scenes, sources, missi | TO DO (wave 2) |  |
| 662 | R47 | O | A Trophies place: every event you've been in, click one -> the awards you got | TO DO (wave 2) |  |
| 663 | R48 | K | New Year 2026-27 completely redesigned (stylized 3D Midnight Observatory, party hat "HAPPY NEW YEAR!" on the logo snake) | IN PROGRESS |  |
| 664 | R49 | T | The SnakeList video: real 60-90 s MP4 private preview; NOT published until Eduardo approves | PREVIEW READY: 74 s 1080p MP4 sent privately to Eduardo on 8 Dec; waiting for his OK (not published) |  |
| 665 | R50 | R | One seasonal events system + an Events calendar (LIVE / COMING SOON / PREVIEW / ENDED) | TO DO (wave 2) |  |
| 666 | R51 | K | Three Kings Day, 6 Jan 2027 (small) | TO DO (wave 2) |  |
| 667 | R52 | K | Lunar New Year, Feb 2027 - Year of the Goat/Sheep, not the Snake (small) | TO DO (wave 2) |  |
| 668 | R53 | K | Carnival 2027 (real dates; small) | TO DO (wave 2) |  |
| 669 | R54 | K | St. Patrick's Day, 17 Mar 2027 - legend vs no native snakes in Ireland (small) | TO DO (wave 2) |  |
| 670 | R55 | K | Easter 2027 (real date; spring / egg-laying snakes; small) | TO DO (wave 2) |  |
| 671 | R56 | R | SnakeList Anniversary: plan + config only (verify the real launch date from git) | TO DO (wave 2) |  |
| 672 | R57 | R | The small festivals smaller than Christmas | TO DO (wave 2) |  |
| 673 | R58 | K | A special logo for EVERY festival (Christmas, New Year, Three Kings, Lunar New Year, Carnival, St Patrick's, Easter, Anniversary), one reusable logo s | TO DO (wave 2) |  |
| 675 | R60 | C | Improve ALL species photos across the whole catalog (sharp, correct species, good crop, credits kept, fill missing; a system to find bad photos and tr | TO DO (wave 2) |  |
| 676 | R61 | S | Text Size in Settings: 5 sizes + slider + live preview, instant, saved + synced when signed in, Reset, whole site, no broken layouts at the largest si | TO DO (wave 2) |  |
| 691 | SP10 | C | Comparison tool (spec #5), photo gallery | NOT DONE: there is no compare tool yet. The gallery is still the single existing photo, because SnakeList has |  |
| 692 | SP11 | D | Tests | tests/species-v679.js: 247 PASS, 0 FAIL. tests/data-seo.js ALL PASSED. tests/previews.js 3 FAIL and tests/cons |  |
| 693 | SP12 | D | Version bump, NEWS, deploy, artifact | NOT DONE (on purpose): left for the coordinator |  |
| 707 | HS7 | E | Search: no auto-applied suggestion; place searches = place filter; fix wrong answers | PARTLY DONE: typos are no longer rewritten (it shows "Did you mean …?"), and a faint completion is accepted on |  |
| 715 | VID1 | T | "START ACTUAL PRODUCTION NOW" - a real playable MP4, 60-90 s, 1920x1080 | DONE (preview, awaiting approval): snakelist-preview-v1.mp4, 74.3 s, 1920x1080 30 fps H.264 High + AAC LC 48 k |  |
| 723 | VID9 | K | Scene 8 - Christmas Cabin, Advent, New Year where ready | PARTLY: Cabin room + today's Advent present opened (Gingerbread Hognose reveal). New Year left OUT on purpose: |  |
| 727 | VID13 | T | Thumbnail, preview, explanation, remaining issues | DONE: snakelist-preview-v1-thumbnail.jpg (1280x720), contact-sheet.jpg (one frame per scene, inspected), repor |  |
| 729 | VID15 | T | A playable PRIVATE preview Eduardo can actually watch (asked repeatedly, never received) | IMPLEMENTED (v6.98, testing copy only, not published): film v2 = v1 with the homepage shot re-filmed without t |  |
| 736 | MP1 | N | 3D map: sightings as clear pins; make 3D much smoother | DONE (pins) / PARTLY MEASURED (smoothness). Sightings in 3D are now standing pins (MapLibre symbol layer, grou |  |
| 775 | SG6 | N | Statuses: Unverified, Photo-supported, Needs ID; Verified only from a reviewer | DONE locally: the app can never set "verified" (norm() drops status/verified/review fields; update() refuses t |  |
| 778 | SG9 | N | Sightings map with personal + iNaturalist points and a source filter | DONE (in the Sightings tab). NOT DONE: the main Map tab doesn't show journal points yet - hook SL_SJ.mapPoints |  |
| 782 | SG13 | N | Counts for the achievements helper | DONE: window.SL_SIGHT_STATS() and the "sl-sightings-changed" event. Sighting achievements themselves: NOT DONE |  |
| 803 | SG25 | N | Backend: rules for publicProfiles / publicCollections / publicSightings / speciesCounts; Cloud Function onWrite counts; merge the proposal keeping eve | DONE (not deployed): new "Community sharing" block in firebase/firestore.rules (all older rules unchanged; the |  |
| 807 | SG29 | N | Not done / needs the owner | Deploy the rules and the 2 functions (DEPLOY.md 3d). Reviewer tools (who verifies, the standard) and reporting |  |
| 829 | NY1 | K | "Completely redesign the New Year 2026-2027 preview" - not tweaks, a destination: the SnakeList Midnight Observatory, a polished stylized 3D look, ter | FUNCTIONALLY TESTED (not deployed): the old room (events/observatory.js) is replaced by a new world, events/ny |  |
| 836 | NY8 | K | Own original badge art, preserved permanently | FUNCTIONALLY TESTED: ten SVG medals (EV.nyBadge) - rosette ring in silver/gold/rose-gold by rarity, navy centr |  |
| 837 | NY9 | K | Preview works fully without activating the live event or granting rewards; no broken buttons / fake states / placeholders / accidental claims | FUNCTIONALLY TESTED: in the preview every activity works but says "Preview: not recorded"; golden snakes found |  |
| 839 | NY11 | K | Achievements: keep reward data in a clear structure, documented for the achievements rebuild | DONE: each New Year achievement in events/config.js now has a `badge` key (pioneer, observatory, spotter, star |  |
| 851 | V3-2 | P | "snakes in 3d should look more realistic ... head shape ... scales bigger or smaller" | PARTLY DONE: the viewer already shapes heads, bodies and scales per group and genus (vipers broad triangular h |  |
| 868 | FL4 | K | Lunar New Year: tasteful red and gold | VISUALLY VERIFIED: gold hairpin with red plum blossoms on the head + a red silk lantern with gold caps and tas |  |
| 877 | FL13 | R | Applied consistently (navigation, homepage, event pages, loading/opening screens, other branded areas) | PARTLY DONE: everything that draws the snake symbol follows by itself - header, the cover/opening wordmark (te |  |
| 879 | FL15 | R | One reusable system: preview, update artwork, configure dates, return to normal, add future festivals | FUNCTIONALLY TESTED: dates only in events/festival-dates.js (fixed MM-DD windows, Easter-relative, or per-year |  |
| 881 | FL16b | R | Existing tests still pass | FUNCTIONALLY TESTED: tests/newyear-h16.js 32/0, tests/newyear-g32.js 50/0, tests/christmas-r4.js 77/0, tests/n |  |
| 882 | FL17 | R | Version bump, NEWS, deploy, artifact | NOT DONE here (helper agent rule) - for the main session. |  |
| 890 | TS1 | S | Text Size section in Settings (Appearance or Accessibility), easy to find, SnakeList's colours | FUNCTIONALLY TESTED (not deployed): Settings > Display, right after Appearance: "Text size" with a small and a |  |
| 891 | TS2 | S | Five options: Extra Small, Small, Normal, Large, Extra Large + a slider + live preview | FUNCTIONALLY TESTED: slider 0-4 (arrow keys work, aria-valuetext says the name), tapping a name works too; siz |  |
| 895 | TS6 | S | Synced across devices for signed-in users where supported | PARTLY DONE (honest limit): rides in the account the same way the Click effect does - prefs/{uid}.cursor.p as |  |
| 907 | AC1 | O | R45 "Scrap the old Achievements interface and rebuild it from scratch" - professional, SnakeList look, simple groups | FUNCTIONALLY TESTED (not deployed): new panel in separate lazy files (achievements/ach.js, ach.css, art.js; lo |  |
| 909 | AC3 | K | Unlock animations, Christmas + New Year presentation | FUNCTIONALLY TESTED: toast for normal unlocks, a full reveal with particles for Legendary (auto-closes); reduc |  |
| 915 | AC9 | O | Artifact copy | tools/build_artifact.py now copies achievements/*.js / *.css (not built / published here) |  |
| 927 | AB5 | U |  | DONE: Live / Preview / Coming soon; Christmas 2026 Live (computed from events/config.js + date), New Year 2026 |  |
| 938 | AB16 | U |  | NOT DONE: no hook (window.SL_ACH.openTrophies) exists yet - add it once the Achievements helper ships one |  |
| 939 | AB17 | U |  | NOT DONE: no encyclopedia exists; no archived species-page shot; New Year is being redesigned, so not shown |  |
| 963 | AS17 | D | Species pages link to the new page | NOT DONE: only the app header + footer link to it (species pages are built by build_species.py; left for a fol |  |
| 964 | AS18 | M | A real geographic map inside the page | PARTLY DONE: the page shows country and continent bars from SnakeList's data and links into the app's world ma |  |
| 972 | SF1 (R50) | K | One consistent events framework + an events calendar (LIVE / COMING SOON / PREVIEW / ENDED), one theme at a time, no pop-ups | TESTED (preview ready; goes live by itself on each festival's dates): every festival uses the same banner, pan |  |
| 973 | SF2 (R51) | K | Three Kings Day, 6 Jan 2027 (small) | TESTED / PREVIEW READY: night-blue + gold artwork (star, three gift boxes, golden ball python), learning secti |  |
| 974 | SF3 (R52) | K | Lunar New Year 2027 - Year of the Goat, not the Snake | TESTED / PREVIEW READY: 6-8 Feb 2027; red + gold, lanterns, plum blossom, original goat emblem; text says "202 |  |
| 975 | SF4 (R53) | K | Carnival 2027 (real dates, small) | TESTED / PREVIEW READY: Sat 6 - Carnival Tuesday 9 Feb 2027 (47 days before Easter Sunday 28 Mar); ribbons, bu |  |
| 976 | SF5 (R54) | K | St Patrick's Day 17 Mar 2027, legend vs science | TESTED / PREVIEW READY: emerald + gold, shamrocks; "The legend" / "The science" side by side (no native land s |  |
| 977 | SF6 (R55) | K | Easter 2027 (verified date; nature-focused) | TESTED / PREVIEW READY: Good Friday 26 - Easter Monday 29 Mar 2027 (Easter Sunday 28 Mar computed and checked; |  |
| 978 | SF7 (R56) | K | Anniversary: plan + config only, real founding date | PLANNED: events/ANNIVERSARY-2027-PLAN.md + config `founding: { date: "2026-08-21", status: "to confirm" }`. Ev |  |
| 980 | SF9 | K | Nothing awarded outside the live window | TESTED: rewards are recorded only when the SERVER time (EV.time.now) is inside the dates; tests: a day before |  |
| 1000 | GX10 | M | Regional pages | NOT DONE (honest): no separate county pages; places are deep-linkable with `#place=<id>` |  |
| 1001 | GX11 | N | Sightings filtered by area | WAITING: needs the community backend (Firestore rules not yet deployed) |  |
| 1013 | SU7 | S | Backend createSupportCheckout / getSupportSession / webhook (kind=support, once per event, never Plus) | FUNCTIONALLY TESTED (unit, Stripe mocked) - NOT DEPLOYED |  |
| 1035 | OV1 | N | Loading speed + opening (lag, refresh, CLS, no popups in opening) | partly done (test build only): phone page-jumping CLS 9.69 -> 0.049, phone usable 24.9 s -> 18.8 s; phone LCP |  |
| 1036 | OV2 | N | Cabin: entrance freeze root cause, FPS, adaptive quality, new cosy look, presents | done on work branch (test build only): root cause = shaders compiling mid-walk, now prepared before the walk; |  |
| 1037 | OV3 | N | Opening video private preview (control in the test build only) | done in the claude.ai test build only (pill "Opening video preview (private)"); NOT published - waiting for Ed |  |
| 1038 | OV4 | N | Mobile layouts 320-430/tablet, Filters bottom sheet, calm filter colours, design system, compact map panel | done on work branch (test build only): Filters sheet, phone bottom nav, map toolbar fold, calm selected-chip c |  |
| 1039 | OV5 | N | Favicon set (16-512, SVG master, Christmas variant) + Santa hat redesign | done on work branch (tests: favicons-v698 31/31, xmas-h12-h15, christmas-r4 77/77, festival-logos 55/0) |  |
| 1040 | OV6 | N | Sightings: triangle removed, simple Add Sighting, journal, shared map, map Sightings button | done on work branch (sightings-v698 100/0 after merge; older sightings suites unchanged vs before) - map butto |  |
| 1041 | OV7 | N | iNaturalist licences: only CC0 / CC BY, credits, audit, obscured locations | done on work branch (licence-photos all pass after merge); 1,269 species photos hidden (Has photo 3,050 -> 1,7 |  |
| 1042 | OV8 | N | Species pages redesign + sourced content | done on work branch (merged; test build only): 4,268 pages in card layout with contents list; "Not yet documen |  |
| 1043 | OV9 | N | All other pages inspected + fixed | done on work branch (test build only): 6 fixes (tour tip text, tour photo credit, 3D toolbar 38% -> 19% of pho |  |
| 1044 | OV10 | N | 3D accuracy | not started - left for the next session |  |
| 1050 | LC2 | C | Compact credit with source + deed links on every shown photo, no ownership/endorsement implied | FUNCTIONALLY TESTED: viewer, species pages, credits page, All About Snakes, Following, map panel, sightings pr |  |
| 1062 | BR3 | J | Logo hat redesigned: soft fabric, folds, gentle droop, fluffy brim, pompom attached, no plastic, no floating, no intersections | VISUALLY VERIFIED (header size + 6x, light/dark): one continuous crown+tip silhouette, pompom over the tip's e |  |
| 1072 | CV1 | J | Entrance stops halfway: find the real root cause, preload, loading state, one smooth transition | FUNCTIONALLY TESTED: root cause measured = shaders compiled during the walk (frame 1: +10 - presents/decoratio |  |
| 1075 | CV4 | J | Polished stylised warm cosy 3D look: tree with lights + SNAKE ornaments, fireplace, presents, stockings, furniture, warm light, snowy windows | PARTLY: kept the v6.79 procedural room (all already there) and added 12 coiled snake ornaments (emerald/red/go |  |
| 1124 | DS1 | J | Video remake: new story, new licensed music, cropped real-app footage, typography, ending "DISCOVER. EXPLORE. REMEMBER." + private preview + old/new c | done in preview - waiting for Eduardo's approval (not published publicly) |  |
| 1125 | DS2 | J | Christmas Cabin rebuild (Winterfest-style stylized, cozy lighting, tree, presents, fireplace, architecture, smooth entrance, simple interactions, perf | done in test build v6.99 - waiting for review |  |
| 1126 | DS3 | J | Christmas site-wide: one art style, decorations, fabric Santa hats, Christmas logo, Advent calendar, tasks, achievements + Legendary Serpent | done in test build v6.99 - waiting for review |  |
| 1127 | DS4 | N | Batch 1: KEEP/POLISH audit table, Favourite decision (+ safe data migration), button colour + hierarchy system, Sightings navigation, layout bugs, log | done in test build v6.99 - waiting for review |  |
| 1128 | DS5 | K | Event previews (New Year rebuild in stylized 3D, Anniversary, smaller festivals) + seasonal logos | partly done - New Year was POLISHED, not rebuilt |  |
| 1129 | DS6 | J | Batch 3: species pages (records, facts, photos), main map, mobile, remaining pages, 3D accuracy, performance | to do (after batch 1-2 merge) |  |
| 1130 | DS7 | J | (11 Dec) "The hat is flying" - opening-photo Santa hat off the head (on the neck) on Eduardo's phone | fixed in test build v7.00 - live site still has the bug until Eduardo says to publish |  |
| 1138 | CQ2 | M | Species-page map: Show states / See cities buttons must stay in place (not pushed under the "Lighter..." key) | done in test build v7.01 |  |
| 1139 | CQ3 | U | "SnakeList takes too long to refresh" + performance root causes | in progress (perf helper) |  |
| 1140 | CQ4 | N | Sightings integration (status table, add form, journal, community, iNat separation, one map, triangle) + main map review | in progress (sightmap helper) |  |
| 1141 | CQ5 | J | Cabin rebuild: composition, materials, cabin snake, star fit, smooth entrance, performance | done in TEST v7.02 (artifact v347), not live |  |
| 1142 | CQ6 | J | Santa hats rebuilt from scratch + Christmas look site-wide | done in TEST v7.02 (artifact v347), not live |  |
| 1143 | CQ7 | T | Video remade again (v4) | done in preview - waiting for Eduardo's approval (private) |  |
| 1144 | CQ8 | E | Every page individually inspected + design system (Batch 3: colours, buttons, filters, panels, navigation, species pages, empty/complicated pages) | to do after batch 1-2 |  |
| 1145 | CQ9 | P | 3D scientific accuracy system (colours, patterns, anatomy, sizes, habitats, review tracking) (Batch 4) | to do |  |
| 1146 | CQ10 | O | Events, logos, achievements, settings, useful features, Favourites/Following/Seen/Want overlap (Batch 5) | to do |  |
| 1147 | CQ11 | S | Cookie bar buttons smaller | done in test build |  |
| 1148 | CQ12 | N | Multi-species sighting sessions with counts + Wildlife Trips (live trip mode, stats, trip map, journal, safe sharing, migration) | in progress (sessions helper) |  |
| 1149 | DS8 | J | (12 Dec) "COMPLETELY REBUILD THE SANTA HATS" - new recognisable hat (red fabric, drooping tip, folds, fluffy brim, attached pompom), fit heads, no eye | done on helper branch v7.02 (not versioned / not published) - waiting for review |  |
| 1150 | PERF702 | Q | (12 Dec) "snakelist takes too long to refresh" / "too long to load on anything" (iPad) | done in test build v7.02 - waiting for review |  |
| 1155 | V703-1 | E | "filter buttons are flutching on iPad" | done in test |  |
| 1156 | V703-2 | U | "takes too long to load" | partly done |  |
| 1157 | V703-3 | J | "countdown on the left side forever until I say to show nothing" | done in test |  |
| 1161 | CQ13 | M | (12 Dec) "Invasive" is not the same as "Non-established"/"introduced": keep the Invasive filter but show only species genuinely invasive somewhere (so | done on helper branch "status" (v7.03 round; not versioned / not published) |  |
| 1167 | SL-PUB2 | N | Community Sightings | BLOCKED on Firebase deploy |  |
| 1169 | SL-PUB4 | N | Species search should accept "banded water snake" for "Banded Watersnake" | todo |  |
| 1170 | V703-6 | N | Invasive vs Non-established correction | in progress (status helper) |  |
| 1175 | F704-1 | P | Habitat Explorer in All About Snakes > Where snakes live (14 habitats, licensed photos, gallery with See more info / Explore in 3D, map link with esti | done in test (helper) | section shipped in v7.04 (release row) - likely done, re-check |
| 1176 | F704-2 | N | My Wildlife Year in My Sightings > Journal (per-year stats from the same counting code, 7 pages, favourite moments, optional private share picture) | done in test (helper) | section shipped in v7.04 (release row) - likely done, re-check |
| 1177 | F704-3 | P | Interactive Snake Anatomy in All About Snakes > Snake anatomy (generalised colubroid SVG, 6 layers, 50 parts with sources and scope badges, 4 fang typ | done in test (helper) | section shipped in v7.04 (release row) - likely done, re-check |
| 1181 | FT1-1 | M | (G16 / H24 / SP10) Compare snakes: 2 or 3, search/replace/remove/swap, real photos + credits, sourced rows with "Not documented", differences marked, | FUNCTIONALLY TESTED in worktree (tests/feat1-vs-idquiz.js ALL PASS 122) - waiting for merge/review | section shipped in v7.04 (release row) - likely done, re-check |
| 1182 | FT1-2 | O | Snake Identification Challenge inside the existing Quiz: credited photos, explanation after each answer, Beginner/Intermediate/Expert, optional hints, | FUNCTIONALLY TESTED in worktree (same test; existing feat-journal-quiz-cam.js quiz checks pass at 1280 and 390 | section shipped in v7.04 (release row) - likely done, re-check |
| 1183 | FT1-3 | O | Hidden toast swallowed taps above the phone bottom bar (found while testing the quiz) | FIXED in worktree | section shipped in v7.04 (release row) - likely done, re-check |
| 1205 | V704-7 | N | Sightings "music from where the snake is from" with a region chooser | Partial: 1 of 18 regions (Southeast Asia, CC BY 4.0); Wikimedia rate-limited the rest; button only shows where |  |
| 1208 | V704-10 | T | Video remake v5 | Rendered, private preview only - waiting for Eduardo's approval |  |
| 1215 | Christmas Cabin  | J | Christmas Cabin 3D interior + entrance freeze | IN PROGRESS |  |
| 1216 | 3D snakes scient | P | 3D snakes scientific accuracy | NOT STARTED |  |
| 1217 | Website colours  | H | Website colours (site-wide) | NOT STARTED |  |
| 1218 | Filter button de | E | Filter button design + panels (desktop + mobile) | IN PROGRESS |  |
| 1219 | Filter: no check | E | Filter: no checkmark on selected buttons | IN PROGRESS |  |
| 1220 | Characteristics  | U | Characteristics checkbox styled | IN PROGRESS |  |
| 1221 | Button labels ve | H | Button labels vertically centred | IN PROGRESS |  |
| 1222 | Photo viewer lon | C | Photo viewer long buttons (as before v7.04) | IN PROGRESS |  |
| 1225 | Mobile UX | Q | Mobile UX | NOT STARTED (as a whole) |  |
| 1226 | Install App butt | S | Install App button + page | IN PROGRESS |  |
| 1227 | Glitchy opening | I | Glitchy opening | IN PROGRESS |  |
| 1228 | Events (New Year | K | Events (New Year, others) + seasonal logos | NOT STARTED |  |
| 1229 | Santa hats (fabr | J | Santa hats (fabric look) | NOT STARTED |  |
| 1230 | Advent calendar  | J | Advent calendar polish | NOT STARTED |  |
| 1231 | SnakeList video | T | SnakeList video | IN PROGRESS |  |
| 1233 | Sightings Commun | N | Sightings Community sharing | BLOCKED |  |
| 1234 | Sightings music, | N | Sightings music, all regions | IN PROGRESS |  |
| 1235 | Loading performa | U | Loading performance | IN PROGRESS |  |
| 1236 | Achievements | O | Achievements | NOT STARTED (review) |  |
| 1237 | Overall design c | H | Overall design consistency | IN PROGRESS |  |
| 1244 | SN705-1 | P | Western Diamond-backed Rattlesnake: broad triangular head, narrow neck, short coon-tail section before the rattle, dusty colours | TESTED - NOT DEPLOYED | section shipped in v7.05 (release row) - likely done, re-check |
| 1245 | SN705-2 | J | Families should visibly differ (vipers, rattlesnakes, sand boas, blind/thread snakes, sea kraits / stout / microcephalic sea snakes, tree vipers) | TESTED - NOT DEPLOYED (group rules; species not reviewed one by one stay "approximate") | section shipped in v7.05 (release row) - likely done, re-check |
| 1246 | SN705-3 | P | Colours and patterns corrected where wrong (Burmese python, Texas coral snake ring order + flecks, slender-necked sea snake, Gaboon head) | TESTED - NOT DEPLOYED | section shipped in v7.05 (release row) - likely done, re-check |
| 1247 | SN705-4 | P | Species-by-species review system + tracking | TESTED - NOT DEPLOYED: data/3d-review.json (21 reviewed, 2 approximate with notes), tools/3d_review.py, tools/ | section shipped in v7.05 (release row) - likely done, re-check |
| 1248 | SN705-5 | P | Less plastic look | TESTED - NOT DEPLOYED (lower clear coat on non-iridescent snakes) | section shipped in v7.05 (release row) - likely done, re-check |
| 1249 | SN705-6 | P | Poses / idle motion, juvenile & geographic colour variants, per-species scale maps | NOT STARTED (left as they were) | section shipped in v7.05 (release row) - likely done, re-check |
| 1254 | V705Q-1 | M | "add music for all regions no matter what" | TESTED - NOT DEPLOYED: 18 of 18 regions have a track. 5 real recordings (Southeast Asia CC BY 4.0, South Asia | section shipped in v7.05 (release row) - likely done, re-check |
| 1255 | V705Q-2 | E | Characteristics filter checkbox: a normal SnakeList checkbox, not white | TESTED - NOT DEPLOYED | section shipped in v7.05 (release row) - likely done, re-check |
| 1256 | V705Q-3 | E | Filter buttons never get a check mark next to them | TESTED - NOT DEPLOYED: 140 chips clicked, 0 ticks, 0 width jumps (before: 138 ticks, 138 width jumps) | section shipped in v7.05 (release row) - likely done, re-check |
| 1257 | V705Q-4 | H | Words always in the middle of buttons | TESTED - NOT DEPLOYED: 9,305 buttons measured, 230 flagged (144 real: the 8 desktop nav tabs, words 1.5px high | section shipped in v7.05 (release row) - likely done, re-check |
| 1258 | V705Q-5 | C | Photo viewer buttons long again, not small | TESTED - NOT DEPLOYED | section shipped in v7.05 (release row) - likely done, re-check |
| 1259 | V705-F1 | E | (12 Dec) Filter buttons + colours: "beautiful, colorful, premium design with distinctive color variants", all states, never a tick, labels centred, be | TESTED - NOT DEPLOYED (preview only, waiting for Eduardo's choice; recommendation B): `?filterstyle=a | section shipped in v7.05 (release row) - likely done, re-check |
| 1269 | V706-D1 | D | "Every species page must explain whether the snake poses a danger to humans and WHY" - categories Generally low risk / Can cause injury / Medically si | TESTED - NOT DEPLOYED: section `#danger` on all 4,273 species pages (387 medically significant, 20 can cause i | section shipped in v7.06 (release row) - likely done, re-check |
| 1270 | V706-D2 | J | Species-specific WHY; his four examples verified (Burmese Python, Inland Taipan, Green Tree Python, Boomslang) | TESTED - NOT DEPLOYED: 50 hand-written explanations checked against cited sources (WHO 2017 lists, USGS, Headl | section shipped in v7.06 (release row) - likely done, re-check |
| 1271 | V706-D3 | P | Venom status, medical significance, defensive behaviour, bite characteristics (dentition), reason, precautions, references; "In an emergency" with WHO | TESTED - NOT DEPLOYED (checked on every page by the test) | section shipped in v7.06 (release row) - likely done, re-check |
| 1272 | V706-D4 | P | Small summary in the app species box; data for the 3D viewer; stable anchor `#danger` | TESTED - NOT DEPLOYED: species box row "Danger to humans: Read why on its page"; 3D Information quick fact; da | section shipped in v7.06 (release row) - likely done, re-check |
| 1277 | V706S-1 | E | "In filters there should be poisonous as a filter next to venomous, there should also be non poisonous" - a Venom & poison section: Venomous, Non-veno | TESTED - NOT DEPLOYED: Poisonous 15 (nuchal-gland keelbacks + garter snake, from primary papers), Non-poisonou | section shipped in v7.06 (release row) - likely done, re-check |
| 1278 | V706S-2 | E | Reproduction filter: Lays eggs / Gives birth to live young / Unknown, never from the family alone | TESTED - NOT DEPLOYED: from The Reptile Database species rows + sourced accounts; eggs 2,663, live young 704 ( | section shipped in v7.06 (release row) - likely done, re-check |
| 1279 | V706S-3 | M | AND between categories, OR within one, stated in the UI; counts, pills, Reset, bookmarks, URL | TESTED - NOT DEPLOYED: Venomous + Live young + Australia = 74; Non-venomous + Lays eggs + Green = 120 | section shipped in v7.06 (release row) - likely done, re-check |
| 1280 | V706S-4 | E | Design B buttons, AA contrast light + dark, no ticks, centred labels, "?" help (venomous is not the same as dangerous, non-venomous is not the same as | TESTED - NOT DEPLOYED | section shipped in v7.06 (release row) - likely done, re-check |
| 1281 | V706S-5 | E | Species pages: Reproduction + Poison facts linked to the filtered checklist, with sources; ovoviviparous explained where a source says so | TESTED - NOT DEPLOYED (the 5 curated pages from tools/species_pro.py keep their own reviewed reproduction fact | section shipped in v7.06 (release row) - likely done, re-check |
| 1286 | V706B-1 | P | "every snake must have the correct teeth and fang anatomy ... DO NOT GIVE EVERY SNAKE THE SAME FANGS OR TEETH" | TESTED - NOT DEPLOYED: 19 dentition forms from `data/dentition.json` (23 references), written into every livin | section shipped in v7.06 (release row) - likely done, re-check |
| 1287 | V706B-2 | P | "DO NOT GIVE PYTHONS VIPER FANGS. DO NOT GIVE REAR-FANGED SPECIES FRONT FANGS" | TESTED - NOT DEPLOYED: pythons/boas/colubrids have 0 fang meshes; boomslang rear grooved fangs under the eye ( | section shipped in v7.06 (release row) - likely done, re-check |
| 1288 | V706B-3 | P | "Do not use the same mouth model or biting animation for every snake" + a "See bite" action | TESTED - NOT DEPLOYED: See bite button with 8 different bites, back to rest, then a dental view (Show teeth, S | section shipped in v7.06 (release row) - likely done, re-check |
| 1306 | V706C-1 | R | Cosy premium cabin like a winter-festival game lobby: stylized, warm, playful; NOT clay, NOT photoreal, no copied assets/names | TESTED - NOT DEPLOYED - clearly better, honestly NOT yet full game-lobby level (no real bloom, tree/fire model | section shipped in v7.06 (release row) - likely done, re-check |
| 1307 | V706C-2 | J | Walls too orange and stripy | TESTED - NOT DEPLOYED: new less-saturated log texture (grain, knots, checks), end rings, chinking, per-log tin | section shipped in v7.06 (release row) - likely done, re-check |
| 1308 | V706C-3 | J | Presents: festive papers, no tartan/cream | TESTED - NOT DEPLOYED: 12 festive colours x dots/stars/flakes/candy/zigzag/stripes/scales/snakes | section shipped in v7.06 (release row) - likely done, re-check |
| 1309 | V706C-4 | J | Armchair/sofa with blankets + cushions, rug, mantel candles, reading lamp, door wreath, snow on roof/sills, warm window light, distant pines, snowfall | TESTED - NOT DEPLOYED | section shipped in v7.06 (release row) - likely done, re-check |
| 1310 | V706C-5 | J | Gold star as default topper (owned toppers kept), gentle twinkle | TESTED - NOT DEPLOYED: free "Gold tree star"; only unchosen/old-default toppers migrate; twinkle loop bug fixe | section shipped in v7.06 (release row) - likely done, re-check |
| 1311 | V706C-6 | J | Snake curled on a cushion by the fire; fabric Santa hat like the logo's, never cel shaded, never covering the face; head turn + tongue flick | TESTED - NOT DEPLOYED | section shipped in v7.06 (release row) - likely done, re-check |
| 1312 | V706C-7 | J | Lighting polish (fire flicker, moonlight, glow, no muddy darks) | TESTED - NOT DEPLOYED (glow sprites, not real bloom; star close-up ceiling still darkish) | section shipped in v7.06 (release row) - likely done, re-check |
| 1313 | V706C-8 | J | Entrance must not stall: outside shown at once with progress, room prepared in slices | TESTED - NOT DEPLOYED: first picture 4.6-6.1 s (phone), 5.5 s (desktop, was 27.5 s); longest task desktop 8.0 | section shipped in v7.06 (release row) - likely done, re-check |
| 1319 | V706P-1 | J | "Use the same Danger to Humans categories as the species pages ... the Green Tree Python should not be classified differently on the checklist and its | TESTED - NOT DEPLOYED: GTP = Can cause injury everywhere (was "Harm: Low risk" in the map box); counts low 2,5 | section shipped in v7.06 (release row) - likely done, re-check |
| 1320 | V706P-2 | E | Filter: four categories (Generally low risk, Can cause injury, Medically significant venom, Insufficient information), design B, no ticks, no size cha | TESTED - NOT DEPLOYED | section shipped in v7.06 (release row) - likely done, re-check |
| 1321 | V706P-3 | D | "Explain the reasons on species pages" - every box showing the category links "Read why" to the species page's #danger section | TESTED - NOT DEPLOYED | section shipped in v7.06 (release row) - likely done, re-check |
| 1322 | V706P-4 | D | "Fix the Fraunces font so it actually loads on the live website" - self-hosted Fraunces (OFL) in species/fonts/, metric-matched fallbacks, no layout j | TESTED - NOT DEPLOYED: before every h1 rendered Liberation Serif (Fraunces was never loaded); after every h1 r | section shipped in v7.06 (release row) - likely done, re-check |
| 1328 | VIDEO-v8 | T | Full 70 s film draft | WAITING FOR EDUARDO (music + approval); private page only, NOT published |  |
| 1329 | UX-v706 | H | Site-check fixes (ux-fixes helper) | TESTED - NOT DEPLOYED (branch worktree-agent-a0a2254f4862b81bb), planned for v7.07 |  |
| 1330 | DATA-RANGE | U | Eyelash Viper page lists only Colombia + Ecuador; WHO lists Mexico..Nicaragua | NOT STARTED - found by the video helper |  |
| 1334 | V706U-12 | H | Audit #12: floating buttons cover controls (1366/768/390/320) | TESTED - NOT DEPLOYED for the toolbar: corner Bookmarks pill waits until search, filters and sort have scrolle | section shipped in v7.07 (release row) - likely done, re-check |
| 1335 | V706U-13 | H | Audit #13: one prompt at a time, never over the bottom bar | TESTED - NOT DEPLOYED: idea tip in the prompt gate and only on the checklist tab; achievement pop-ups queue; e | section shipped in v7.07 (release row) - likely done, re-check |
| 1336 | V706U-11 | E | Audit #11: search suggestions | TESTED - NOT DEPLOYED: full row width on phones (250 -> 356 px at 390), close after scrolling away (already an | section shipped in v7.07 (release row) - likely done, re-check |
| 1337 | V706U-7 | E | Audit #7: filter buttons stay still while clicking (design B) | TESTED - NOT DEPLOYED: the opened section's button keeps its place as a selected copy, no checkmark; second cl | section shipped in v7.07 (release row) - likely done, re-check |
| 1338 | V706U-18 | F | Audit #18: 404 page; donate canonical; developer pages noindex | TESTED - NOT DEPLOYED: new 404.html (noindex, no ads, search prefilled). SKIPPED: donate/ redirect and dev-pag | section shipped in v7.07 (release row) - likely done, re-check |
| 1339 | V706U-19 | J | Audit #19: Advent "Missed" doors for new visitors | TESTED - NOT DEPLOYED: days before a visitor started say "Earlier" and are not counted as missed; returning pl | section shipped in v7.07 (release row) - likely done, re-check |
| 1340 | V706U-5 | A | Audit #5: one honest species count | TESTED - NOT DEPLOYED: 4,098 living + 175 extinct everywhere (app, meta, About pages, species index, install, | section shipped in v7.07 (release row) - likely done, re-check |
| 1341 | V706U-10 | C | Audit #10: living species with photos first in "Picked for you" | TESTED - NOT DEPLOYED: first 60 cards all living with a photo at 1366 and 390 | section shipped in v7.07 (release row) - likely done, re-check |
| 1342 | V706U-14 | E | Audit #14: honest key-fact / filter labels | TESTED - NOT DEPLOYED: Well known, Less well known, Not from North America, Often recorded, Rarely recorded; f | section shipped in v7.07 (release row) - likely done, re-check |
| 1343 | V706U-CY | D | Country jump box placeholder | TESTED - NOT DEPLOYED: "Go to another country..." | section shipped in v7.07 (release row) - likely done, re-check |
| 1344 | V706U-1/2 | H | Audit #1/#2: long first screen | PROPOSAL (needs Eduardo; would be a redesign) | section shipped in v7.07 (release row) - likely done, re-check |
| 1345 | V706U-P2/P3 | A | Taxonomy "checked on" line; Recently viewed | PROPOSAL (P2: no real check date in the data, not invented; P3: new feature) | section shipped in v7.07 (release row) - likely done, re-check |
| 1350 | V707R-1 | D | Eyelash Viper page lists only Colombia/Ecuador while its WHO 2017 danger list names Mexico..Venezuela | TESTED - NOT DEPLOYED: range kept (The Reptile Database: *B. schlegelii* restricted to Colombia by Arteaga et | section shipped in v7.08 (release row) - likely done, re-check |
| 1351 | V707R-2 | M | Species country lists miss native countries (Location filter, map counts, country pages) | TESTED - NOT DEPLOYED: 311 species gain 900 native countries, each named by The Reptile Database AND confirmed | section shipped in v7.08 (release row) - likely done, re-check |
| 1352 | V707R-3 | D | Species pages show which countries are records and which come from the published range | TESTED - NOT DEPLOYED: "published range" tag, heading "Countries where it lives (... with records, ... from it | section shipped in v7.08 (release row) - likely done, re-check |
| 1353 | V707R-4 | D | Follow-ups (not done) | NOT STARTED: add the split eyelash vipers (*B. nigroadspersus*, *B. rahimi*, *B. klebbai*...); review 311 Rept | section shipped in v7.08 (release row) - likely done, re-check |
| 1360 | RANGES-v707 | D | Species country lists: 311 species gain 900 countries (Reptile Database + second source) | TESTED - NOT DEPLOYED (merged d0e45763d) |  |
| 1361 | DANGER-WHO-ISLAN | D | data/danger.json gives WHO's grouped Caribbean line to every species on it (e.g. Lachesis muta shown in Aruba) | NOT STARTED - found by the ranges helper |  |
| 1368 | V709T-1a | C | data-seo: every species-page image has alt text (43 video stills had alt="") | TESTED - NOT DEPLOYED: build_species.py gives the Wikimedia video still alt "Still from a video of <name> (<sc | section shipped in v7.09 (release row) - likely done, re-check |
| 1369 | V709T-1b | C | data-seo: "1,780 species have a real photo" read as a species total | TESTED - NOT DEPLOYED: About SnakeList now says "So far, 1,780 of the 4,098 living species have a real photo." | section shipped in v7.09 (release row) - likely done, re-check |
| 1370 | V709T-1c | O | Boa constrictor structured data "no main photo" (feat-journal-quiz-cam) | TESTED - NOT DEPLOYED: the check was wrong - Boa's only photo is hidden by the licence policy, so no photo ent | section shipped in v7.09 (release row) - likely done, re-check |
| 1371 | V709T-2 | E | Remove unused filter designs A/C and the ?filterstyle switch (design B only) | TESTED - NOT DEPLOYED: 86/88 filter screenshots pixel-identical (max diff 0; the 2 others = snow animation, sa | section shipped in v7.09 (release row) - likely done, re-check |
| 1372 | V709T-3 | U | Other dead code in the same blocks | TESTED - NOT DEPLOYED: 1 always-overridden dark pill rule, a duplicate if, the always-true guard, the sl-filte | section shipped in v7.09 (release row) - likely done, re-check |
| 1377 | NY709-1 | K | New Year look switches on/off by date (Europe/Lisbon), testable with a URL date override, normal logo back afterwards | TESTED - NOT DEPLOYED: New Year logo window now 31 Dec - 2 Jan (was 31 Dec - 5 Jan; 3-5 Jan normal, 6 Jan King | section shipped in v7.09 (release row) - likely done, re-check |
| 1378 | NY709-2 | K | New Year logo in the Christmas logo's style: party hat on the S + subtle "2027", sharp, light/dark, phone/desktop, never covering the face | TESTED - NOT DEPLOYED: same SVG party hat (eye + tongue clear), richer champagne gold instead of the pale one; | section shipped in v7.09 (release row) - likely done, re-check |
| 1379 | NY709-3 | K | New Year moment: countdown on 31 Dec, gentle fireworks at midnight and once on a first visit, reduced motion, never blocking, no sound, cheap on phone | TESTED - NOT DEPLOYED: countdown = the existing box ("Time until New Year" + its 10 ... 1, unchanged; burst no | section shipped in v7.09 (release row) - likely done, re-check |
| 1380 | NY709-3b | K | The box's "Happy New Year!" burst sat on top of its digits | TESTED - NOT DEPLOYED: for the New Year burst only, the digits/label/date fade out while it plays and come bac | section shipped in v7.09 (release row) - likely done, re-check |
| 1381 | NY709-4 | K | Optional "Your 2026 in snakes" from local data only | PARTLY (honest version): the card adds "Your list so far: N snakes seen" from the page's own count when N > 0 | section shipped in v7.09 (release row) - likely done, re-check |
| 1382 | NY709-5 | K | Christmas / Advent keep working | TESTED - NOT DEPLOYED: see NY709-TESTS | section shipped in v7.09 (release row) - likely done, re-check |
| 1384 | NY709-LIMITS | K | Known limits | Christmas decorations still show on 31 Dec next to the New Year logo (existing Christmas rule); after midnight | section shipped in v7.09 (release row) - likely done, re-check |
| 1389 | D19-CAT-PAGES | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1390 | D19-CAT-PHOTOS | N | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1398 | D19-SEO-FAMILIES | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1399 | D19-SEO-REGIONS | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1400 | D19-SEO-ARTICLES | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1402 | D19-SEO-LINKS | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1404 | D19-SEO-SPEED | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1405 | D19-SEO-TRUST | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | IN PROGRESS | section shipped in v7.09 (release row) - likely done, re-check |
| 1406 | D19-SEO-GSC | K | (19 Dec, briefs "BECOME ONE OF THE WORLD'S LEADING SNAKE ENCYCLOPEDIAS" + "URGENT - SNAKELIST IS MISSING LIVING AND EXTINCT SNAKE SPECIES" + "INCLUDE | BLOCKED | section shipped in v7.09 (release row) - likely done, re-check |
| 1422 | D22-NEON | T | Audit every colour; remove neon green, fluorescent yellow, over-bright icons, harsh button backgrounds, random saturated colours, artificial gradients | PROPOSAL SENT - WAITING FOR APPROVAL |  |
| 1423 | D22-LOGO | T | Standalone S logo + favicon: smaller natural eye, head proportions, S shape, scales, balance; optimized variants 16/32/48/192/512; keep the S design; | PROPOSAL READY - WAITING FOR EDUARDO'S APPROVAL |  |
| 1424 | D22-CARDS | H | Dark-mode species cards slightly brighter (natural forest/emerald), borders, text/scientific-name contrast, badges, buttons, hover; subtle | PROPOSAL SENT - WAITING FOR APPROVAL |  |
| 1426 | D22-RESTORE | T | Review Git history/screenshots, find last good colours/buttons/icons/spacing/cards; restore individual better elements, keep new features/data | PROPOSAL SENT - WAITING FOR APPROVAL |  |
| 1427 | D22-DESIGNSYS | T | Documented design system (brand/surface colours, buttons, icons, type, borders, spacing, dark/light, hover, accessibility) + visual regression screens | IMPLEMENTED (with the proposal; merged after approval) |  |
| 1428 | D22-COMPARE | E | Show current / last good / proposed for homepage, filter buttons, dark cards, S logo, favicon, mobile; explain what is restored and why; approval befo | PROPOSAL SENT - WAITING FOR APPROVAL |  |
| 1429 | D22-TABS | T | Selected nav tab: no big oval/pill, no underline, no neon/glow, no size change/jump; refined surface or icon indicator; smooth short transition; no re | PROPOSAL SENT - WAITING FOR APPROVAL |  |
| 1431 | D22-CONTINUE | N | Keep improving Cabin, 3D, science, species pages, map, sightings, quiz, events, opening, speed, nav, mobile/tablet, content, photos | IN PROGRESS (batches) |  |
| 1469 | D23B-LANG | N | Chosen language applies everywhere (home, tabs, buttons, filters, species pages, search, map, sightings, quiz, achievements, Christmas, New Year, even | MOSTLY DONE - LIVE (v7.19, 24 Dec) |  |
| 1482 | D23B-QUALITY | E | Keep improving navigation/layout/colours/type/icons/buttons/popups/panels/animation/mobile/tablet/loading/accessibility/errors; preserve good designs; | ONGOING |  |
| 1483 | D23B-TESTS | M | Regression tests: language, panels, search+filters, routing, map, photos (as listed in the brief) | IN PROGRESS (all helpers) |  |
| 1484 | D23B-VERIFY | J | Real browser scenario (Portuguese -> species page -> refresh -> still Portuguese -> map -> back -> Viperidae + Bothrops -> photo -> See More Info -> h | MOSTLY DONE - LIVE (v7.18) |  |
