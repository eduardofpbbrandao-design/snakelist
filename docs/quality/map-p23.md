# map-p23: Latest Snake Sightings, the phone map sheet, the photo viewer (23 Dec 2026)

Checklist rows: D23B-LATEST, D23B-SHEET, D23B-PHOTO. Worked on a helper branch and not deployed yet. No version bump.
Before shots come from https://snakelist.com, which was v7.17 (the same code this work started from). After shots come from a local build of this branch.
Evidence is in `docs/evidence/map-p23/`.

## What changed

| Request | What was done | Where |
|---|---|---|
| Latest Snake Sightings on the main map | A new **Latest** button in the map tools (next to Bookmarks) opens a "Latest snake sightings" panel over the main map. Modes: **Worldwide** and **Near me**, plus "Or search a place…" (iNaturalist places). Time: **24 hours / 7 days / 30 days / Custom**. "By": **Observed date** (iNaturalist `d1`/`d2`) or **Upload time** (`created_d1`/`created_d2`); the count line says which one, e.g. "observed on or after 16 Dec 2026" or "uploaded in the last 24 hours". Optional "With a photo SnakeList can show" (CC0 / CC BY only). Each observation is a dot on the main map (clustered when close), and the map's own layers, satellite and 3D are left alone. | `sightings/latest.js`, `sightings/latest.css` (new, loaded only when Latest is first tapped); `sightings/inat.js` (shares its helpers); button and loader in `<script id="sl-map-p23">` |
| Details of an observation | Shows the photo when its licence allows it (otherwise a "licence doesn't allow it" placeholder), common name, scientific name (`translate="no"`), "Needs ID" / "Research Grade" / "Casual", and "Identified only to genus/family level" when that applies. Also shows observer, observed date + "uploaded … ago", general place, the iNaturalist source badge and the photo credit and licence. Buttons: **See More Info** (that species' SnakeList page), **Explore in 3D** (only when a model exists), **Zoom the map here** and **Original observation** (iNaturalist). | same |
| Privacy | iNaturalist's obscured or private locations are drawn only as a dashed ring as big as their uncertainty, never as a dot, and the details say "approximate (obscured by iNaturalist)". Near me asks the browser for the location only when Near me is tapped. The location is rounded to 0.1° (about 11 km), kept only in memory (never stored) and used for a 50 km circle. If location is refused or fails, the panel suggests searching for a place. | `sightings/latest.js` |
| SnakeList members' sightings | **Not included.** SnakeList has no public sightings feed; members' sightings are private, so the panel shows iNaturalist only and says so at the bottom. | - |
| Phone map bottom sheet | Phones held upright (narrower than 768 px, portrait): Latest, the selected country/region panel, Filters, Places and an iNaturalist sighting's details now open as **one rounded bottom sheet** above the bottom bar. It has a handle and three sizes (collapsed / half / expanded): tap the handle, drag the handle or header, or swipe the list. The list scrolls inside the sheet, and pulling down only moves the sheet once the list is at its top. The map above the sheet still drags and zooms. Only one sheet shows at a time: opening Filters over Latest hides Latest, and pressing Done brings it back. When the sheet opens, the page scrolls so the map's top is near the top of the screen. | `<style id="sl-map-p23-css">`, `<script id="sl-map-p23">` (`SL_MAP_SHEET`) |
| Tablets | At 768 px and wider (820x1180 and 768x1024 tested), Latest is a side panel inside the map, not a stretched phone sheet. Other panels keep their tablet layout. | `sightings/latest.css` |
| Photo viewer (app) | Corners are 14 px, and the frame clips the photo, so they stay rounded while zoomed. New: **previous / next arrows** (the photos of the cards currently shown, or of the country list), a "3 / 60" counter, ←/→ keys, swipe left/right on touch, **+ / − / 0 keys** for zoom, and a loading spinner (shown only if the large photo takes more than 0.35 s). Closing goes back to exactly the same scroll position and returns focus to what opened it. Kept as they were: the long buttons Eduardo approved (See more info / Explore in 3D / Compare), the caption with credit and licence, wheel/pinch/double-tap zoom, drag to pan, Esc, and keeping keyboard focus inside the viewer. | `<style id="sl-photo-p23-css">`, `<script id="sl-photo-p23">` |
| Photo viewer (species pages) | Corners 14 px (were 10 px). New: + / − / 0 keys, and keyboard focus stays inside the viewer. | `build_species.py` (generator; `species/sp.css`, `species/sp.js` regenerated) |

## Real observations seen in the tests (iNaturalist ids)

These came from the live iNaturalist API on 23 Dec 2026; nothing was mocked except the browser's location for Near me.

- Worldwide, last 7 days by observed date (2,069 in total): 421508288, 421507749, 421507711, 421505749, 421507547, 421496224, 421498677, 421494279, 421494755, 421492980.
- Marker clicked → details of 421502991 (*Natrix tessellata*).
- See More Info: 421508288 *Heterodon platirhinos* → `species/eastern-hognose-snake-heterodon-platirhinos.html` (page loaded and checked).
- Obscured location: 421507711 *Hydrophis platurus*, Guanacaste, CR. Shown as a dashed ring, "approximate".
- Uploaded in the last 24 hours: 421508288, 421507749, 421507711, 421507547, 421506452.
- Near me (browser location set to São Paulo, rounded to -23.6, -46.7): 421190376, 420610990, 420486072 (3 in 7 days).
- Place search "Costa Rica" (place_id=6924): 421507711, 421484467, 421486556, 421411080, 421504641.
- With a photo SnakeList can show (105 in 7 days): 421376234 (*Leptophis marginatus*, Research Grade, photo shown), 421421516, 421365429, 421467663.

## Tests

- `tests/map-p23.js` (60 checks, all passing; real iNaturalist data). It checks:
  - lazy loading;
  - Worldwide list and map markers;
  - two ids re-read from iNaturalist's API;
  - a marker opens the right details;
  - the See More Info id and the species page loading;
  - an obscured observation shown as a ring;
  - the time filters' request parameters (`d1`, `d2`, `created_d1`, `created_d2`) and that each result lies inside the range;
  - Near me: location asked only on tap, rounded, not stored;
  - place search;
  - at 390x844 with touch, light and dark: sheet sizes, handle, header drag, list scroll versus sheet drag, flick, map panning outside the sheet, one sheet at a time with Filters, details, region panel, Places;
  - tablets 820x1180 and 768x1024;
  - Sightings layer, Heatmap, Filters, Satellite.
- `tests/photo-p23.js` (29 checks, all passing). It checks:
  - desktop light and dark: radius 14 px and clipping, the long buttons, Next button, ←/→ keys, + + zoom with the corners still rounded, arrows ignored while zoomed, −/0, wheel zoom, focus kept inside, See More Info pointing to the right page (and loading it), Esc closing at the same scroll position;
  - phone: swipe next/previous, double-tap zoom, the close button at the same scroll position;
  - the species page viewer.
- Existing tests run one at a time on the built page (port 9631). These all pass:
  - sightings-p22: 61;
  - map-place-species: 11;
  - audit-p22: 76, including the 844x390 landscape "fold the map tools" checks;
  - mobile-p18: 221;
  - shell-v698: 174;
  - home-p17: 17;
  - buttons-p18: 264;
  - neon-p23: 63;
  - map-v704: 29;
  - licence-photos: 38;
  - first-photo-and-map-arrow: 122.

  Two other tests fail **the same way on the v7.17 base** (checked against the base build on a second port), so the failures came before this work:
  - map-sightings: Portugal now lists "2 fossil or extinct", while the test expects 1;
  - map-clusters: the sighting preview is 460 px wide and has no "1 / 2" counter, while the test expects the old 320–360 px panel.
- `tests/first-photo-and-map-arrow.js` was updated for the phone sheet. On a phone held upright the region panel is now a sheet over the map, so the green down-arrow takes you to the map, where the sheet then shows, instead of to a panel below the map. Desktop and tablet are unchanged.

## Limits (honest)

- **24 hours by observed date** means "observed yesterday or today". iNaturalist's observed date has no time of day in the filter, and the panel says "since yesterday". The exact last-24-hours option is "By: Upload time".
- **The first page holds 30 observations**, with "Show more" for the next 30 (up to 300). The map shows the observations loaded so far, not all of iNaturalist.
- **Photos are shown only under CC0 or CC BY.** Many new iNaturalist photos are CC BY-NC or all rights reserved, so by default many rows show a placeholder with a link to iNaturalist. Ticking "With a photo SnakeList can show" lists only observations whose photos can be shown.
- **The selected observation can sit inside a cluster** when other sightings are very close. The cluster then gets the highlight ring instead of a single dot.
- **The sheet uses existing panels.** It was not applied to the species-info popup (`.sp-info`) or to the docked heatmap/habitat legends, which stay where they were.
- **Region panel on phones.** It is now in the sheet instead of below the map. Its species cards are unchanged: they are still a sideways-scrolling row with the next card peeking in at the right, the same as on v7.17 (`before-phone-region-scrolled.jpg`).
- Not deployed: this is a helper branch for the coordinator to merge, build and deploy.
