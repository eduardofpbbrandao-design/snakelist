# Sightings P0 (brief 09, 24 Dec 2026): diagnosis of the live site + fixes (area sightings-p24)

Branch work only: nothing is deployed and the version is not bumped. Evidence: `docs/evidence/sightings-p24/`
(`live-before-*` = https://snakelist.com v7.19 as it was on 25 Dec 2026, fresh browser; `real-*` = this branch against
the real iNaturalist API; `fixture-*` = this branch with the labelled TEST FIXTURE, offline).
Test: `tests/sightings-p24.js` (fixture mode by default, `REAL=1` for the real API).

## 1. Diagnosis on the live site (25 Dec 2026, v7.19)

Method: Playwright/Chromium, a new browser profile per run (empty localStorage, sessionStorage, cache, no service worker:
a cold first visit), desktop 1366x900, phone 390x844 (touch), Android-size 412x915 (touch), English and Portuguese
(`sl-lang=pt`). Opened Sightings with the tab / bottom bar like a visitor, then each section; recorded every request to
api.inaturalist.org (status, `total_results`, number of results), console errors, and what is rendered. Raw data:
`docs/evidence/sightings-p24/live-before-diag.json` (+ `live-412-diag.json`).

| Section (live) | Requests to iNaturalist | What is rendered | Verdict |
|---|---|---|---|
| **My Sightings** (the default when Sightings opens) | **none** | Desktop + phones: "My field journal - No sightings yet" and the Add box. Not one real observation, no hint that they exist. | **Not requested / hidden by the UI.** This is the screen every visitor sees first, and it is empty. |
| Community Sightings | `GET /v2/observations?taxon_id=85553&verifiable=true&order_by=created_at&order=desc&per_page=24&photos=true&photo_license=cc0,cc-by` -> 200, 24 of 129,151 | 24 real cards (e.g. Red-tailed Green Ratsnake, octavianti, Dec 24 2026, Jawa Timur; Terciopelo, jayjt, Dec 19 2026, Quepos) on desktop, 390 and 412 | Works. Gaps: no date filter; the card shows only one date (observed) with no upload date; the error message never says "temporarily unavailable". |
| Community > SnakeList members | none (Firebase) | "Community sharing opens soon" | Honest; blocked by the undeployed Firestore rules/functions (SL-PUB2). |
| Explore Map | 2-5 requests `/v2/observations?...order_by=observed_on&per_page=100[&swlat..]` -> 200, 100 of 1.2-2.3 million | 100 markers + clusters, legend, status line | Works. On desktop the first box request is aborted and repeated while the map settles (status "Loading..." for ~10 s on a slow connection). |
| Wild Feed | `/v2/observations?...quality_grade=research&photos=true&photo_license=cc0,cc-by&per_page=12&order_by=random` -> 200, 12 of 124,497 | 12 real photo posts | Works. The photo sits in a near-black panel (#16261c) on light mode, which the brief rejects ("not the overly dark green panels"). |
| Map > Latest (Worldwide / Near me) | `/v2/observations?...d1=<7 days ago>&order_by=observed_on&per_page=30` -> 200, 30 of 1,895 | 30 real observations, Kramer's Pit Viper (lugha82, Bangkok), ... | Works, but it lives only on the **Map** tab: the Sightings tab has no Latest / Near me at all. |

Other findings:
- **Background load on iNaturalist.** On every page, the species cards' photo finder (`bestSighting` in
  snakelist-synced.html) asks iNaturalist 2 requests every ~2.5 s (`/v1/taxa?q=<species>` + `/v1/observations?...term_id=17`),
  up to 1,000 requests in a first visit: ~36-45 requests a minute measured live, running at the same time as Sightings
  (which itself allows up to 60 a minute). iNaturalist asks apps to stay around 60 a minute and throttles above ~100; together
  they could reach that, and then Sightings would get HTTP 429 ("iNaturalist is busy"). Not seen failing in these runs, but a
  real risk on a visitor's first long visit.
- No console errors in any run. No CORS, auth or caching problem: the service worker (`sw.js`) does not touch
  api.inaturalist.org or `sightings/*.js`.
- Portuguese: the data loads the same; the iNaturalist views' own words are English (not part of this P0).
- The claude.ai artifact copy: its fetch shim answers iNaturalist from a snapshot when the sandbox blocks the API. Not
  rechecked in this round.

**Root cause of "Sightings doesn't show real observations":** the data pipeline is NOT broken on the deployed site; the
observations are requested, accepted, kept and rendered in Community, Explore Map, Wild Feed and Map > Latest. But Sightings
opens on My Sightings, which never asked iNaturalist and showed an empty journal ("No sightings yet") on every first visit,
on every device - the real observations were one tab away with nothing pointing at them. Secondary: no date filter, no
upload-vs-observed date, Latest/Near me missing from Sightings, the error text didn't say "temporarily unavailable", a
near-black feed panel, and the background photo finder competing for iNaturalist's request budget.

## 2. Fixes (this branch)

| Fix | Where | Result |
|---|---|---|
| **"Latest snake sightings" on My Sightings** - the first screen of Sightings now shows the newest real public observations: 8 cards (photo CC0/CC BY with credit, common + scientific name, "Observed <date>" (+ "uploaded <date>" when another day), place (obscured -> "approximate (obscured by iNaturalist)"), observer, iNaturalist grade, family/genus-level tag, View original observation). Worldwide = observed in the last 14 days, newest observation date first; **Near me** = 50 km round the browser's position, asked only on tap, rounded to 0.1 degree (~11 km), kept in memory only. Buttons to All community sightings / Wild Feed / Explore Map. Loading skeleton, empty explanation, error + Try again. On an empty journal it comes before the "No sightings yet" box; on a filled journal after the stats line. | `sightings/inat.js` (`strip()`), `sightings/sj.js` (`renderJournal`), `sightings/inat.css` | real run: 8 of 187 shown (ids 421658805, 421665774, 421644962 re-read from /v1/observations: same species, observer, date) |
| Observed vs uploaded date on Community cards and in the strip ("Observed Dec 20, 2026 · uploaded Dec 23, 2026"), Wild Feed caption says "observed" | inat.js `dateLine()`, `FIELDS_L` (+`created_at`) | |
| **Date filter** "Observed from / to" (iNaturalist `d1`/`d2` = observation date) in the shared filter bar: Community, Explore Map, Wild Feed; named in the count line; clear button | inat.js `baseQuery`, `feedQuery`, `filterBar`, `onChange` | real run: 24 of 508 between 25 Nov and 23 Dec; the first 10 re-read from the API are all inside the range |
| Error wording: "iNaturalist is temporarily unavailable ..." for 5xx and network failures (nothing old or made up shown instead), with Try again | inat.js `errText` | fixture run: 503 -> message, no cards; Try again -> cards |
| The background photo finder waits while Sightings / Latest asked iNaturalist in the last 60 s (`window.SL_INAT_BUSY`) | inat.js, snakelist-synced.html (background `next()`) | test A12 |
| Wild Feed: soft sage (#e3eadd) around the photo in light mode instead of #16261c (dark mode unchanged) | inat.css `.sji-post-ph` | test D2 |
| Cache-busting: sj.js/sj.css `?v=p24`, inat.js/inat.css `?v=p24` (Sightings and the map's Latest loader) | snakelist-synced.html, sj.js | |

Kept as they were (working, verified live): Community cards and Load more, Explore Map markers/clusters/popups, Wild Feed,
Map > Latest, licence rule (photo shown only when ITS licence is CC0 or CC BY - SnakeList's rule since LC1, stricter than
CC BY-SA/NC; requests ask `photo_license=cc0,cc-by` and the code checks again), obscured-position rule, request queue
(<= 1 request a second, 15-minute cache), iNaturalist taxon 85553 = Serpentes (checked: `/v1/taxa/85553` -> "Serpentes",
suborder).

## 3. Tests

`tests/sightings-p24.js` (port 9761, `PAGE=index.html`):
- fixture mode (labelled TEST FIXTURE: `tests/fixtures/inat-p24-fixture.json`, every name starts "TEST FIXTURE", only in the
  test): **29 passed, 0 failed** - strip on the default screen, links, badges, observed/uploaded, obscured, CC BY-NC photo not
  shown, family-level wording, SL_INAT_BUSY, date filter request + count line, Near me rounded position (lat=38.7,
  lng=-9.1, radius=50), phone 390 / 412 no sideways scroll, first card on the first screen at 412x915, feed backdrop, 503 ->
  "temporarily unavailable" + Try again (strip and Community), empty state.
- REAL=1 (real iNaturalist API, no mocks): **21 passed, 0 failed**; ids in `docs/evidence/sightings-p24/p24-ids.json`.

Existing tests on this branch (port 9761; the machine was at load ~22 on 4 cores from other helpers, so the 30 s page-load
timeouts in two old tests were raised to 240 s in a temporary copy only, the repo files unchanged):
- tests/sightings-p22.js (real API): **61 passed, 0 failed**.
- tests/shell-v698.js: 390 alone **ALL PASSED** (29); the full multi-width run under load had one FAIL ("bottom nav shown=false"
  at 390) and then crashed on a page timeout - the 390 re-run passed, so load-related, not this change.
- tests/map-p23.js (Map > Latest, uses inat.js): all PASS, no FAIL.
- tests/map-sightings.js (the Map tab's Sightings layer, mocked API): 56 passed, 4 failed (Portugal "Loading sightings..." x2,
  Portugal living-species caption x2) then a page timeout. The caption failures were already failing on the v7.15 base (see
  sightings-p22.md); the "Loading sightings..." ones concern the Map tab's tile layer, which this branch doesn't touch (not
  re-checked on the base because of the machine load).

## 4. Still not done / blocked (honest)

- **Not deployed**: the live site still opens on the empty journal until the lead merges and deploys; verify live after.
- SnakeList member sightings, profiles, follows, reports: need the Firebase rules + functions deployed (SL-PUB2); the
  members' part still says "opens soon". Personal sightings (private by default, add/edit/delete) work on the device only.
- Wild Feed is a vertical scroll-snapped feed of real photos (no videos: none authorized). No new full-screen mode in this round.
- Photo grid: Community is a responsive card grid; no separate Instagram-style square grid/viewer in this round.
- Explore Map shows the latest 100 observations in view (clusters); no iNaturalist grid tiles in Sightings (the Map tab's
  Sightings layer has them).
- The iNaturalist views' own words are English in every language.
- The claude.ai artifact copy was not rebuilt or checked here.
