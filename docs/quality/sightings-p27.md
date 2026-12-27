# Sightings p27 (27 Dec 2026): the 2-tab Sightings, made ready to deploy with real iNaturalist data

Eduardo, 27 Dec (docs/requests/2026-12-27/01-answers-sightings-backtotop-mobile.md): "New 2-tab Sightings: YES. Deploy the new
Sightings design with only Explore and My Sightings. However, make sure: Real public iNaturalist snake observations actually
appear. Explore has a beautiful photography feed and accessible map view. My Sightings displays and saves real personal
observations. The cards, buttons, typography and spacing look professional. Mobile works properly. No fake observations or empty
feeds are presented as working features. Do not call Sightings finished until the live data integration is verified."

Branch work only: **TESTED - NOT DEPLOYED**. Version not bumped, artifact not republished. The live check after deploying is
still to do.

## 1. Merge

The 2-tab design (helper commit c406831fa, 25 Dec, docs/quality/sightings-p25.md section and checklist D25-SIGHT-2TABS) was merged
into the current code (42 commits newer). Only generated files conflicted (about-snakelist.html, about/stats.json,
data/page-dates.json): ours kept, then `python3 build-site.py`. snakelist-synced.html and the checklist merged cleanly. After the
merge, all 139 inline scripts of index.html pass `node --check`, and `nameIsSci` is still there 8 times.

## 2. Changes on top of the merge

| Change | Why | Where |
|---|---|---|
| Explore opens on **Research Grade** (Any ID / Needs ID one tap away; the Filters count does not count the default) | The brief asks for research-grade public observations | `sightings/inat.js` (`F.grade`, filter count) |
| Every iNaturalist observations request in Sightings asks **`captive=false`** (Newest list, Map, Discover / Featured / For you, Latest strip) | Never show captive / cultivated snakes (they were already left out by `verifiable=true`; now it's explicit) | `sightings/inat.js` |
| Map: the observation sheet opened **from the keyboard** puts the focus on its Close button; **Escape** closes it and returns the focus to the list row it came from. A tap or click doesn't move the focus | Accessible map view (keyboard) | `sightings/inat.js` (`popFocus`, `closePop`) |
| Phones held sideways (844 x 390): the filters fold under one "Filters" row as on a portrait phone | Before, the open filters filled the whole first screen; now the first photos show | `sightings/inat.css`, `inat.js` (`foldF`) |
| My Sightings starts with **your own** journal (Add sighting, stats, your sightings); the public "Latest snake sightings" strip comes after them | Sightings now opens on Explore's live feed, so My Sightings is for the visitor's own sightings; an iNaturalist error no longer sits above them | `sightings/sj.js` (`renderJournal`) |
| **Data-loss bug from the merged p25b code fixed**: `sj.js` declared `var XKEY` twice in the same scope (outings `"sl-sj-sessions"` and the new Explore view `"sl-sj-xview"`); the second silently replaced the first, so outings / trips would have been saved under `sl-sj-xview` and then overwritten with "feed" the next time Explore opened. Renamed the new one `XVKEY`. Found by sightings-sessions ("the 3 observations are one outing"); never deployed, so no visitor lost data; existing `sl-sj-sessions` data is read as before | Preserve all existing user data | `sightings/sj.js` |
| Save (heart) button on observation photos in Inter, not the browser's Arial | Found by sightings-p25 E once the Discover cards really loaded | `sightings/inat.css` |
| Cache version `p27` for sj.js / sj.css / inat.js / inat.css, and for the main Map's Latest loader (it was still `p25` after the p25b merge, so a visitor who opened Map > Latest first could get the old inat.js) | Stale files after deploy | `snakelist-synced.html`, `sightings/sj.js` |

Kept as it was (the project's rules): a photo only when ITS licence is CC0 or CC BY (CC BY-NC / BY-SA / all rights reserved ->
"Photo not shown here - its licence doesn't allow it" + link to iNaturalist), with "Photo: <name> · CC BY 4.0 · iNaturalist";
obscured / private positions -> region + country + "approximate (obscured by iNaturalist)", never the spot or coordinates; the
observer's iNaturalist login; one queued request per second at most, 15-minute cache, small pages (24 list / 100 map / 12 feed);
My Sightings stored on this device in `sl-sj-records` (format unchanged, so no migration is needed), private by default.

## 3. Tests

`tests/sightings-p27.js` (new). Two modes:

- **iNaturalist blocked** (every request to inaturalist.org fails): **36 passed, 0 failed**. Feed: plain error ("iNaturalist is
  temporarily unavailable: observations couldn't load ..."), role=alert, Try again (really asks again), 0 cards, 0 skeletons,
  no count line; Map: error line + Try again, 0 rows; offline: "You're offline ... Your own sightings still work."; My Sightings
  (390 and 1366): add a Grass Snake sighting (private) -> shown -> reload -> still there -> edit notes -> reload -> edit kept ->
  delete -> reload -> gone; stored as `sl-sj-records` v1; Explore view and outings under their own keys; no page errors.
- **Real network** (nothing mocked, the local build calling api.inaturalist.org): **49 passed, 0 failed**. Cards with a loaded
  photo + observer + licence credit + link to the original: desktop 24, phone 390 12, 360 x 780 10, 844 x 390 14,
  phone dark 12, desktop dark 30-39 (the rest of the 24-48 are further down and load lazily). Every request: taxon 85553,
  captive=false; the feed asks quality_grade=research. Map: 100 real observations, 23-37 markers, side list 6 (phone) / 60
  (desktop) rows; Enter on a list row opens it, focus in the sheet, Escape closes and returns the focus; zoom buttons labelled.
  No floating control over the tabs / cards / buttons; no sideways scroll; no page errors.
  Re-read from api.inaturalist.org/v1/observations: **422055920**
  Morelia spilota (scottwgavins, 2026-12-27), **422059881** Demansia psammophis (nmain, 2026-12-20), **422065186**
  Borikenophis portoricensis (lucanus95, 2026-12-23), **422075877** Ahaetulla prasina (yunglunlin) - all research grade, captive false, CC0 / CC BY photo
  (`docs/evidence/sightings-p27/real-p27-ids.json`).

Other suites run on this branch (120 s load limit, local build):

| Test | Result |
|---|---|
| sightings-p27 blocked / REAL | 36/36, 49/49 |
| sightings-p25b fixture / REAL | 98/98, 96/96 |
| sightings-p25 | 93/93 (part E now also covers the Discover cards' Save button) |
| sightings-p24 | 30/30 |
| sightings-p22 (real API) | 62/62 |
| sightings-community | 88/88 |
| sightings-v679 / v698 / sessions | 91/91, 100/100, 74/74 |
| tabs-p26 | 42/42 |
| map-panel-p26 | 434/434 |
| map-landscape-p26 | 181/181 |
| range-p26 | 87/87 |
| mobile-p18 | 221/221 |
| buttons-p18 | 264/264 |
| qa-p25 | 102/102 |
| home-p23 | 94/94 |
 Old tests that still
expected Sightings to open on My Sightings with 4 sections (sightings-v679, v698, sessions - written before p25b) now open My
Sightings first; sightings-p24 D1 now checks the p27 order (own journal first, then the strip).

## 4. Evidence (`docs/evidence/sightings-p27/`)

- `before-live-phone.jpg`, `before-live-desk.jpg`, `before-live-phone-dark.jpg`: https://snakelist.com v7.19 today - Sightings
  opens on My Sightings with 4 tabs (My Sightings | Community | Explore | Wild Feed), "Favourite s" broken over two lines.
- `after-feed-*`, `after-map-*`, `after-mine-*` (`phone` 390 x 844, `desk` 1366, `small` 360 x 780, `landscape` 844 x 390,
  `-dark`): this branch with the real API.
- `blocked-feed-phone.jpg`, `blocked-map-phone.jpg`, `offline-feed-phone.jpg`: the honest error / offline states.
- `mine-form-phone.jpg`, `mine-list-phone.jpg`, `mine-list-desk.jpg`: adding a sighting and the journal with it.

## 5. Not done / open

- Not deployed; the live check (real cards on https://snakelist.com, Map, My Sightings saving) is still to do after deploying.
- The offline claude.ai copy leaves inat.js out (file limit), so its Explore says honestly that it needs snakelist.com.
- SnakeList members' sharing (Explore > Feed > SnakeList members) still waits for the Firestore rules; it says so.
- Dark mode map: the sea is a very dark green (the shared map palette, same as the main Map) - not changed here.
- The "Achievement unlocked" toast appears over the top of Sightings for a few seconds after the first sighting is saved
  (`mine-list-phone.jpg`); the achievement-toast position is part of the separate mobile-fixes work.
