# Sightings overhaul (v6.98 branch) — quality notes

Area: `sightings`. Files: `sightings/sj.js`, `sightings/sj.css`, small hooks in `snakelist-synced.html`, tests `tests/sightings-v698.js` (new) and `tests/sightings-v679.js` (updated for the new Delete / Edit flow).
Evidence: `docs/evidence/sightings-v698/` — `before-*` taken from the unchanged commit, `after-*` from this branch, same script, same seeded data, phone 390x844 (touch) and desktop 1366x900.

## 1. The stray triangle
- **Problem:** a small black triangle in the Sightings interface.
- **Root cause:** the browser's own disclosure marker on `<summary>` elements, which the Sightings CSS never styled: "▶ How sightings work" (journal), "▼ More details" (Add sighting), "Identification history" (detail view) and the community panels' `<details>`. Nothing else in Sightings draws a triangle (no CSS arrows, no ▲/▶ glyphs in sj.js or community.js).
- **Change:** `#sj-root summary, .sj-sheet summary` lose the marker (`list-style:none`, `::-webkit-details-marker`, `::marker`); each gets a quiet chevron on the right (CSS border chevron, rotates when open). Applies to the community panels' container only through this generic rule (community.js untouched).
- **Shots:** `before-desktop-journal.jpg` (▶ How sightings work) → `after-desktop-journal.jpg`; `before-phone-add-expanded.jpg` (▼ More details) → `after-phone-add-expanded.jpg`.
- **Test:** sightings-v698 "no disclosure triangle on the summaries in Sightings".

## 2. Simple Add sighting
- **Problem:** the form showed everything at once (privacy cards, photos, time, notes…), a "close again to throw it away" guard, one error line at the bottom, and a failed save only said "storage full".
- **Change (`openForm`, `openPicker`, `draftGet/draftSet`):**
  - Core only: *Which snake?* (searchable picker, unchanged), *When?* (date input = today, Today / Yesterday, small Exact day / Month / Year / Don't know chips), *Where?* (**Pick on map** first, Use my location, place search / free text, "I don't remember where"). A line says it is **Private** (default unchanged).
  - **More details** (closed): photos, notes, time, how many, alive/dead, behaviour, habitat, weather, size, confidence, who can see it. It opens by itself for Edit, for a restored draft that has extras, and when a photo is added.
  - Inline messages next to the snake, the date and the place (`#sj-f-err` picker, `#sj-f-derr`, `#sj-f-lerr`); the first problem is scrolled into view. No extra dialogs.
  - **Draft:** what is typed in Add is written to `localStorage["sl-sj-draft"]` (per account through the existing `sl-sj-` prefix, never synced) 0.4 s after each change, on close and on a failed save. Closing never asks "are you sure"; a toast says it is kept. Next Add sighting restores it with a bar "We kept what you typed last time · Start over". Photos are kept in the draft only while the draft stays under ~1.4 MB (else dropped, and the bar says so). Cleared after a successful save.
  - **Failed save** (storage full/blocked, missing record, unexpected error): a red box "Couldn't save this sighting. <why>. What you typed is kept on this device as a draft…" + **Try again**. `update()` now reports a failed write (`ok:false`) instead of pretending it saved.
  - Storage format unchanged (`sl-sj-records` v1, same fields, `norm()` untouched); offline save works as before (local first) and the toast says it goes to the account when back online.
- **Shots:** `before/after-{phone,desktop}-add-collapsed.jpg`, `…-add-expanded.jpg`; test run shots of the failed save and restored draft are produced by `tests/sightings-v698.js <dir>` (`*-save-failed.jpg`, `*-draft-restored.jpg`).
- **Tests:** sightings-v698 (core/collapsed, today's date, inline errors, failed save keeps draft + Try again, reload restores draft, save clears it, Escape keeps draft, Start over).

## 3. My Sightings journal
- **Change (`cardHTML`, `renderJournal`, `doDelete`, `onRootClick`):** every card has **Edit** and **Delete**; a **List / Cards** switch (`sl-sj-jview`, phones start with List: 64 px photo, snake, date, place, status chip, Edit/Delete). Delete is one step with the site's Undo bar (photos and favourite restored by the existing `remove()` undo); the old "Delete this sighting?" dialog is gone. Status chips are the existing ones only (Needs ID / Photo-supported / Unverified; "Verified" is never set on a device) — nothing invented. Edit / Correct ID opened from a sighting return to that sighting (Cancel, Escape or Save).
- The journal's small second map was removed (it was a second map system); the card now says how many sightings can go on the map with an **Open the map** button.
- **Shots:** `before/after-*-journal.jpg`, `…-detail.jpg`, `…-edit.jpg`, `…-home.jpg`.
- **Tests:** sightings-v698 (Edit/Delete on cards, List/Cards, Edit saves, Delete + Undo, reload persists); sightings-v679 updated (2 lines: no confirm click; after Edit the detail is open again).

## 4. One shared map system
- **Problem:** Sightings drew its own SVG map (`species/world.svg` via `SL_buildPicker`) for the picker, the journal mini-map and the sightings map — a different map from the Map tab's canvas map.
- **Change:** the Map tab's own map element `#globe-stage` (canvas `#globe` + its zoom buttons) is **lent** to Sightings views and put back afterwards (`smLend / smRelease / smPlace` in sj.js). While lent, the stage gets `.sj-lent` (toolbar, panels, legends hidden by CSS; only the map, zoom and pins show). Your sightings are drawn as accessible buttons (`.sj-pins`, grouped with counts) over the canvas, positioned from the map's own projection (`SL_MAP_LL`) and following every redraw (`SL_MAP_DREW` chained).
  - **Location picker** (`openPicker`): tall panel with the shared map; tap = pin (country taps never fire), "Use this place". The main map's camera is saved and put back, so the picker never moves the main map. Fallback to the old SVG picker only if the shared map is missing.
  - **Sightings map** (My Sightings > Map): the shared map with your pins + iNaturalist dots (same `INATS` data as before), filters and list unchanged.
  - **Main map's Sightings button:** its handler/toolbar is NOT changed (map/shell helpers' areas). When its Sightings view is on, your own sightings are drawn on the main map too and a small bar appears in the map: "N of your sightings in view · **Add a sighting here** · **Open in My Sightings**". Open in My Sightings goes to Sightings > Map on the *same map at the same place* (camera is the shared one); Add a sighting here opens Add sighting whose picker starts where the main map is.
- **Hooks added in snakelist-synced.html (main map IIFE):** `resize()` honours `window.SL_MAP_SIZE_HOOK(w,h)`; `tapAt()` first asks `window.SL_MAP_BORROW_TAP(mx,my)`; new `window.SL_MAP_RELAYOUT()` (next to `SL_MAP_REDRAW`; builds the map if never built). All are no-ops unless Sightings sets them.
- **Shots:** `before/after-*-picker.jpg`, `…-picker-pinned.jpg`, `before/after-*-map-sightings-btn.jpg`, `after-*-map-btn-opens-sightings-map.jpg`, `after-*-map-btn-add-here-picker.jpg`.
- **Tests:** sightings-v698: stage lent into the picker (no `.cam-zoom` SVG picker), tap pins and fills "picked on the map", stage back home, own pins on main map, Open in My Sightings same centre (±2.5°), Back to the main map same centre, Add here picker same centre, Escape closes only the picker and the map returns.

## 5. Navigation
- `?tab=sightings&sj=<journal|map|favs|seen|community|discovered>`: arriving names the part (replaceState), your taps on the sections/chips add a history step (pushState), Back/Forward step through them (`setUrl`, popstate in sj.js). The tab router's param clean-up now also removes `sj` when you switch tab (one word in snakelist-synced.html).
- Panels: Escape/Back close only the top panel (existing generic layer code); Edit/Correct ID return to the sighting; on the sightings map reached from the main map, **Back to the main map** button and Escape go back (history.back when we pushed the step).
- Tests: sightings-v698 (?sj=favs then Back → journal; tomap; Escape sequence).

## 6. iNaturalist feed
- `sightings/community.js` not touched; `inatLoad/inatObs/openInat` in sj.js not touched.

## Tests run (port 9006, this branch) — and baseline (same tests at the unchanged commit)
| test | after | before |
|---|---|---|
| sightings-v698 (new) | 100 pass / 0 fail | — |
| sightings-v679 | 91 / 0 (updated: 1 new check, 2 lines) | 90 / 0 |
| sightings-community | 88 / 0 | 88 / 0 |
| feat-journal-quiz-cam | 67 / 0 | 67 / 0 |
| map-sightings | 65 / 0 when run alone (one run in parallel with 8 other suites gave 64/1: the Iceland note still said "Loading sightings…" after 2.5 s — timing under load) | 65 / 0 |
| sightings-panel, sightings-card, sightings2, sightings-empty-search | same as before: panel crashes after 16 passes (pre-existing); card 24/0; sightings2 37/1 (same pre-existing check); empty-search 10/0 | panel crashes after 16 passes at line 140 (pre-existing); card 24/0; sightings2 37/1 ("Sightings button on the home screen", pre-existing); empty-search 10/0 |
- Firestore rules tests: not run — need firebase-tools + the emulator jar (not installed; disk is tight). No rules were changed.
- Console: no page errors in sightings-v698 or the screenshot runs.

## Performance
- No new downloads. Removing the journal mini-map means opening the journal no longer loads `species/world.svg`. The shared map is only built when a map view is actually opened (picker / sightings map) — the same build the Map tab does, done once per visit. Not measured with tools/perf (no loading-path change).

## Limitations / unfinished
- The main map's Sightings *button* still toggles the map's iNaturalist layer (unchanged, to keep the map helper's layer, 3D pins and tests); the "open the sightings experience" step is the bar it shows. If the lead wants the button itself to jump to My Sightings, call `SL_SJ.goMap()` from its handler.
- The Mark seen panel's place picker (`#note-pick` in snakelist-synced.html) still uses the small SVG picker (`SL_buildPicker`); it is not part of Add sighting.
- If the 3D map is on when a Sightings view borrows the map, 3D is switched off (pins are flat-map only).
- Your pins on the main map show only while its Sightings view is on.
- Real-phone / real-GPU checks not done (Playwright Chromium only).
