# float-p27: back to top, the bottom bar at 360 px, achievement pop-ups, overlapping floating controls (27 Dec 2026)

Eduardo, 27 Dec 2026 (docs/requests/2026-12-27/01-answers-sightings-backtotop-mobile.md):
"Back to Top button: YES. Stop the floating button from covering species photographs or other important content. Tapping the
currently selected bottom navigation tab again should scroll to the top. The separate Back to Top button should only appear when
useful, such as near the end of a long list, and must not cover other controls. Also fix the other mobile issues mentioned:
Bottom navigation problems on 360-pixel-wide phones. Achievement notifications covering map buttons. Overlapping floating
controls. Poor spacing and positioning."

Checklist rows: D27-TOP-01, D27-TOP-02, D27-TOP-03, D27-BNAV-360, D27-TOAST-MAP, D27-FLOAT-OVERLAP, D27-SPACING.
Code: `sl-float-p27-css` / `sl-float-p27-js` at the end of `snakelist-synced.html`, plus two one-line changes in older blocks
(the bottom bar's IntersectionObserver in `sl-map-p24`, and a guard at the top of the old `paintTop`). Sightings code was not touched.

## Causes

| Problem | Cause |
|---|---|
| Back to top over photos | It appeared anywhere past 900 px (or 1.5 screens) and was checked only for buttons/links under it once the scrolling paused; after that it stayed while cards and photos scrolled under it (live, 390x844 mid-list: at 171,720 over a card photo). |
| Bottom bar at 360x780 | The bar showed whenever the top tab row was not "seen" (>= 36 px on screen). At 360x780 the hero pushes the row to y 775, 5 px on screen, so the bar showed at the very top of the page and covered the row's edge; at 390 the row is at 732, so it did not. map-p24 A 360 failed 2 checks. |
| Achievement pop-up over map buttons | The pop-up region is fixed at the top centre (y 14). Opening the Map from the bottom bar puts the map toolbar at the top of the screen, so "First Map" covered Layers / 3D map / Full screen (live, 360 and 390). |
| Near-black pop-up | `.ac-toast` (achievements/ach.css) used `linear-gradient(135deg, #1f5236, #10301f)`. |
| Full-screen map + bottom sheet (found by the new test) | After entering full screen the sheet was not measured again, so it kept the bottom bar's 62 px under it; on phones its top covered the zoom buttons and the Show controls / Exit pair (360x780: sheet 302-719, zoom stack 280-384). At 320x640 it also reached into the toolbar. |
| Map caption under the sheet | "Drag to explore · pinch to zoom" stayed visible under the country sheet (overlap 7-12k px2 at 320-430). |

## What changed

1. **Back to top** (`sl-float-p27-js` 1): shown only on list tabs (not Map / Quiz / Achievements / Camera), only when the page is
   longer than 4 screens, you are more than 2 screens down, and within 1.5 screens of the end, and only on a spot where nothing is
   under it (no photo, card, button, link, field, other floating control or text: 25 sample points with elementsFromPoint and text
   ranges). It comes in once the scrolling pauses (180 ms) and goes at once when its spot is taken. Spot: bottom centre above the
   bottom bar (Eduardo's round green button); on wide screens also the right-hand margin. Tapping it still goes to the top.
2. **Same-tab re-tap** (`sl-float-p27-js` 2): tapping the bottom bar's tab you are on glides (smooth scroll; instant with
   reduced motion) to the top of that tab (the tab row 8 px from the top). Another tab: unchanged. `tabs-p26` is unaffected (its hold
   only starts on taps of the top tab row; its scrollTo wrapper ends any hold).
3. **Bottom bar** (`sl-map-p24`, one line): the IntersectionObserver's root now reaches far below the screen
   (`rootMargin: 0px 0px 100000px 0px`), so a row still below the screen counts as "not passed yet". The bar shows only once the
   row has gone up out of sight, the same at every width; jumps (top -> middle) are caught too.
4. **Achievement pop-ups** (`sl-float-p27-js` 3): when a pop-up appears (and when its size settles, the page scrolls, full screen
   or the window changes and something it must not cover is under it) it is placed in the highest free place of the screen: a
   grid scan (columns every ~10 px, rows every 8 px, `elementFromPoint`) avoids buttons/fields, other floating controls/panels and
   photos, and prefers the centre. On the map it sits on the map below the toolbar, clear of the zoom stack. The pop-up takes no taps
   (`pointer-events: none`). Logic and timing of achievements unchanged.
5. **Pop-up colours**: `.ac-toast` (and the egg pop-up) is now the same calm card as "Achievement earned": `var(--surface)` with
   the gold-soft border, green small caps, dark text (light: rgb(246,250,241); dark theme: the forest-green surface rgb(36,104,74)
   with light text).
6. **Full-screen map sheet** (`sl-float-p27-js` 4): the sheet is measured again when full screen starts/ends (bottom at the
   screen's bottom), never rises over the toolbar, stops up to 10 % lower so the zoom buttons stay usable, and corner controls it
   still covers step aside until it is lowered. The caption hides while a sheet is open over the map.

## Before / after (live https://snakelist.com vs this branch)

| Measurement | Before (live) | After |
|---|---|---|
| 390x844 back to top, middle of the list | shown at 171,720 over a card photo | hidden |
| 360x780 back to top, middle of the list | shown at 156,656 over a card photo | hidden |
| 390x844 / 360x780 back to top at the very end | hidden / shown | shown at 171,721 / 156,657, nothing under it |
| 360x780 bottom bar at the top of the page | shown (row at y 775) | hidden, not tappable |
| 360x780 "First Map" pop-up | y 14, covers lt-toggle, layers-btn, td-toggle, globe-full; near-black gradient | y 190 on the map, covers nothing; light card |
| 390x844 "First Map" pop-up | y 14, covers the same 4 toolbar buttons | y 190, covers nothing |
| 360x780 full screen + Brazil sheet | sheet 302-719 (62 px gap under it), zoom − and reset under it | sheet 392-780, zoom stack visible and usable |

Screenshots: `docs/evidence/float-p27/` — `before-*` (live) and `after-*` (this branch): `backtotop-middle-390/360`,
`backtotop-end-390/360`, `bnav-top-390/360`, `map-toast-390/360` (+ `after-map-toast-390-dark`), `map-fullscreen-sheet-360`.

## Tests

`tests/float-p27.js` (new): N bottom bar at 320/360/375/390/412/430; R same-tab re-tap (smooth, reduced motion, other tab);
T back-to-top rules; F every floating control at 320x640, 360x780, 390x844, 430x932, 844x390, 1366x900 (light; dark at 360, 390,
844, 1366) on Checklist top / middle / 5 positions near the end / end / with a fresh achievement, Map world with "First Map", Map +
Brazil, Map full screen, Sightings, Sightings scrolled, Quiz and a species page (top / middle / end): no floating control overlaps
another, none covers a card photo / card button / toolbar button (a pop-up may sit over a photo only when the screen has no place
free of photos and buttons; it never covers a button); A pop-up colours and no taps; S the end of the list above the bottom bar.

Results (local build of this branch, `PAGE=index.html`, 27 Dec 2026), each with 0 failures:

| Test | Passed | Failed |
|---|---|---|
| float-p27 (new) | 324 | 0 |
| map-p24 (all parts, incl. A 360) | 131 | 0 |
| tabs-p26 | 42 | 0 |
| heart-p26 | 6 | 0 |
| map-scroll-p25 | 92 | 0 |
| map-landscape-p26 | 181 | 0 |
| map-panel-p26 | 434 | 0 |
| range-p26 | 87 | 0 |
| mobile-p18 | 221 | 0 |
| buttons-p18 | 264 | 0 |
| qa-p25 | 102 | 0 |
| home-p23 | 94 | 0 |
| no-overlap-p24 (run last) | 600 | 0 |

no-overlap-p24 found one 2 px overlap on the first run (390x844 home-bottom: back to top placed while the bottom bar was still
sliding in); back to top now uses the bar's final position and is placed again when the bar comes or goes. Re-run: 600 / 0.
All 140 inline scripts of index.html pass `node --check`.

Not changed: the dark slate zoom stack on the map, the Sightings tab (being redesigned in parallel), species pages (no floating
back-to-top there; their floats passed).
