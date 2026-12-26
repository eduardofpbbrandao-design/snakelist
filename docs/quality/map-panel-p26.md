# map-panel-p26 - the map's country/region panel: header composition + search and filters (26 Dec 2026)

Owner requests: `docs/requests/2026-12-26/02-region-panel-header.md` (header) and `docs/requests/2026-12-26/03-map-search-filters.md`
(search + filters, including the added request "click a country and search of that country ... it says searching from whatever country
you clicked"), plus "The map glitches sometimes and doesn't show the country image when showing a country".
Rows: `D26-PANEL-01..07`, `D26-MAPFILTER-01..10`, `D26-MAP-COUNTRYPHOTO` in `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`.
Test: `tests/map-panel-p26.js`. Evidence: `docs/evidence/map-panel-p26/` (`before-*` = live https://snakelist.com, `after-*` = this branch,
`ba-*` = side by side).

Status: **TESTED - NOT DEPLOYED** (worktree branch only, not pushed, not live).

## What was wrong (measured on the live site)

| | Before (live) |
|---|---|
| Header gap | "Australia" left, grid / Clear / Close pushed right by `margin-left: auto` (v4.63): empty gap between the name and the first button of **91 px** at 390 px, 61 at 360, 131 at 430, 539 at 844x390, 463 at 768x1024, **1015 px** at 1366x900; Papua New Guinea 73 px; Saint Vincent and the Grenadines squeezed to 15 px and wrapped into 2 lines beside the buttons |
| Duplicated info | the title, then a "SELECTED Australia · country" line saying the same again, then a full-width "See more info Australia" pill row |
| Buttons | 40 px pills on phones, 27 px tall on tablets/computers; Close and Clear as text pills, hover `title` tooltips |
| Search "Python", then Australia | the panel listed **all 214** Australian species ("214 species ... 10 fossil or extinct listed apart"); picked from the top-10 list or a link (`SL_MAP_SELECT_COUNTRY`) the search box was **emptied** too |
| Search "Naja", then India | **all 394** Indian species, search box emptied |
| Tap on a country outside the search's countries | the search was cleared (G20 rule) |
| Tap on the sea / an empty part of the panel | the search was cleared |
| Your location (beside a picked region) | "outside this district · Lisbon (municipality), Lisboa district, Portugal" - or "about 38.7, -9.1" (coordinates) when no place name was known |

## Causes

1. `fillPanel(code)` listed `countryLiving(code)` - the country's species narrowed only by the map's Filters (`MFSET`), never by the
   text typed in the map's search box.
2. `SL_MAP_SELECT_COUNTRY`, the sea tap, the "tap outside the searched countries" rule and the empty-panel click all called
   `cancelSearch()`.
3. The map's own search (`textHit` over name + scientific name + tags + countries) was a second implementation next to the checklist's
   (`passes()`: names, type, family, continents, countries, older names, merged names, HS7 place names): "naja" found 45 on the map and
   46 in the checklist, "boa" 134 vs 137.
4. `SL_CK.pass` (the checklist's rule as the map asks it) copied the checklist's **current** search's place (`pq`, HS7) into every
   question it asked - a checklist searched for "arizona" made the map's filters answer as if "arizona" were picked.
5. Header: `.cp-head { justify-content: space-between }` + `.cp-head-btns { margin-left: auto }`.

## Fix

Map script (inside the existing map IIFE, small marked `map-p26` edits):
- `searchHit(raw)`: the map's species search **is** the checklist's rule (`SL_CK.passer({ q })`, a new batch form of `SL_CK.pass` that
  works the state out once). Used by `paint()` (lit-up countries, caption) and by the panel. `textHit` stays only as the fallback before
  the checklist is ready.
- `fillPanel(code)`: with a species search (`mapSearchKind === "text"`) the list (native + introduced + fossil section) is narrowed by
  `searchHit`; with the map's Filters by `MFSET` as before (same rule). The count reads `N matching species · M total species` (M =
  the country's whole list, `countryLiving(code, true)`) only when a search or filter is on, the plain `214 species` otherwise. No match:
  an empty list and `window.SL_MAP_P26.zero`. `window.SL_MAP_P26` = { cc, q, n, total, ids, intro, zero, filters } for the panel script
  and the tests.
- A species search is never cleared by picking a country (tap, top-10 list, links via `SL_MAP_SELECT_COUNTRY`), by a tap on the sea
  (only the pick goes) or on an empty part of the panel. Place searches (a country, city or island typed in) behave as before.
- A species search with no match anywhere keeps a picked country's panel (zero state instead of a vanished panel); searching inside a
  picked country no longer pans the map away from it.
- `SL_MAP_P26_API`: selected(), clearRegion(), openFilters(), chips(), removeChip(i), clearFilters() - the panel's buttons use the map's own
  functions (clearSelection, mfOpen, the map's filter chips), so the panel, the map, its Filters panel and chips stay one state.
- Checklist script: `blankState()` no longer carries the checklist's own search place (`pq = null`); a search handed over is read like the
  checklist's box reads it (lower case, HS7 place). New `SL_CK.passer(st)`.
- map-p24 "Your location" beside a picked region: a general status only ("Your location **outside** this district") - no town,
  district or coordinates (the Near-me panel itself is unchanged).

New block `<style id="sl-map-p26-panel-css">` + `<script id="sl-map-p26-panel-js">` (after map-p25):
- Header: one column, left-aligned - [pin] **Name** (Fraunces, wraps fully, never cut) + its kind (COUNTRY / DISTRICT / STATE, taken from
  the map-p24 line, which is then hidden as a duplicate), the count right under it (name and count connected), then one toolbar:
  **See more info** (filled, the main action; the place name moves to its aria-label) · list/cards · Clear · Close (an X icon, "Close"
  read out). All 40 px, 10 px corners (no pills), no hover tooltips. Same composition on phones, tablets, computers and full screen.
- Active filters chips under the header (only when a search/filter narrows the list): `Search: "Python"` · `Country: Australia` · each map
  filter (`Family: Pythonidae`, `Non-venomous`...), each removable on its own; `Clear all` (search + filters; the country stays) from 3
  chips. Phones drop the "Active filters" word (still the group's accessible name).
- Zero state: "No matching species found in this region." + "Australia has 214 species, but none of them match your search." + Clear
  search / Clear region / Adjust filters.
- "Search snakes in Australia…" in the map's search box while a country is picked (back to the normal words when it is let go), and in
  the checklist's box while the checklist is filtered to one country (written again after the v6.99 phone shortener).
- Half-sheet strip: every card one width, `clamp(250px, 80% of the strip, 300px)`, so the next card always shows (about 70-90 px on
  360-430 px phones, ~30 px at 320) with scroll-snap; the expanded grid (p25: `--p25-ch: 340px`, `.card-top > div {min-width:0}`) is
  untouched.
- Dark mode variants; no neon, no new gradients or glow; reduced motion respected.

Strings are English in the page, so Google Translate (the app's translation system) translates them like the rest; the typed search in
the chip is `translate="no"`; scientific names are untouched.

### Why the map panel and the checklist can still differ (explained, not hidden)

- **Introduced populations:** the panel also lists species people brought to the country (`INTRODUCED`, orange "brought there" rows);
  the checklist's country filter lists native ranges only. The test compares the panel's native species with the checklist exactly and
  reports the introduced ones apart.
- **Fossil and extinct species** are listed apart under the panel's list and never counted ("2 fossil or extinct listed apart"); the
  checklist shows them in its list. The test compares living species.

## Results

| | After (this branch) |
|---|---|
| "Python" then Australia | **16 matching species · 214 total species** (+2 fossil or extinct listed apart); the checklist (same words, country Australia, living): **16** - same ids |
| "Naja" then India | **4 matching species · 394 total species**; checklist: 4 - same ids |
| "Python" then United Kingdom | 0 matching species · 3 total species - "No matching species found in this region." + Clear search / Clear region / Adjust filters |
| Header gap | none: the toolbar starts under the name at every size (first control within 26 px of the name's left edge, nothing beside the name) |

## Country image (D26-MAP-COUNTRYPHOTO)

The panel has no separate country photo; what shows a picked country is the map drawing and the species cards' photos. Probed: 30
countries one after another plus a burst of 8 picks 40 ms apart, the same country twice, phone 390x844 and computer 1366x900, and (in a
probe) with every local request delayed 1.8 s. Result: the picked country was always drawn (checked on the screen's own pixels - a
screenshot read back in the page: 80-97 % of the points inside the country in the picked green, the rest borders, the name and the zoom
buttons), and every card in view showed its own species' photo file (loaded, `naturalWidth` 540) or, for species with no photo, the
clean "Have a photo?" box - never another species' or country's. One trap found on the way, not a user-visible bug: on a computer the
`#globe` canvas's own pixels (`getImageData`) sometimes still held the previous view while the screen already showed the new country, so
the test reads the screen, not the canvas. **Not reproduced** - kept as a regression test (part P) and left open for a screenshot or the
exact steps from Eduardo (which device, which map style, which country).

## Tests (last runs, local build of this branch, 26 Dec)

| Test | Result |
|---|---|
| `tests/map-panel-p26.js` H + F (header 7 sizes x 6 names + German-length words + night; the 11 filter cases at 390 and 1366 + placeholders) | 426 passed, 0 failed |
| `tests/map-panel-p26.js` P (30 countries + burst, phone + computer) | 8 passed, 0 failed |
| `tests/map-p24.js` | 129 passed, 2 failed - both "A 360" bottom-bar checks on the home page, which fail the same way on the unchanged build (`git show HEAD:index.html`, PART=A: 20 passed, 2 failed) - not this change |
| `tests/map-scroll-p25.js` | 92 passed, 0 failed |
| `tests/qa-p25.js` | 102 passed, 0 failed |
| `tests/no-overlap-p24.js` | 600 passed, 0 failed (a first run caught "Mark Seen" 9 px outside its button at 320 px with 222 px strip cards: the strip cards' minimum went to 250 px) |
| `tests/mobile-p18.js` | 221 passed, 0 failed (before the last CSS step); re-run after it: 218 passed, then part F's 3D viewer did not open in time (checklist 3D, untouched here) - PART=F again: 3 passed, 0 failed |
| `tests/buttons-p18.js` | 264 passed, 0 failed |

Changed expectation: `tests/map-p24.js` E - the location line beside a picked district must no longer name the user's town/district
("Lisboa") or show coordinates - D26-PANEL-04 asks for a general status only.

Files: `snakelist-synced.html` (map script: searchHit / panelSearchQ / fillPanel / tapAt / SL_MAP_SELECT_COUNTRY / panel click /
SL_MAP_P26_API; checklist script: blankState / ckState / SL_CK.passer; map-p24: the location line; new block `sl-map-p26-panel-css` +
`sl-map-p26-panel-js`), `index.html` and the other generated files (build-site.py), `tests/map-panel-p26.js`, `tests/map-p24.js`,
`docs/evidence/map-panel-p26/`, this file, the master checklist.
