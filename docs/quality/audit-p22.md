# audit-p22 — functional / layout bug audit (22 Dec 2026)

Eduardo (22 Dec): "FIND AND FIX PROBLEMS YOURSELF ... Broken interactions. Visual glitches. Bad mobile layouts. Floating or
overlapping panels. Poor spacing." and "STOP CHANGING THINGS THAT ALREADY LOOK GOOD".
Scope: functional and layout bugs only - no restyling, no new popups. Base: v7.15 (16cb77a9a). Tested on the BUILT
`index.html` (and species pages / other built pages) served locally, Playwright Chromium.

Viewports: phones 320x568, 360x780, 390x844, 430x932 (isMobile + hasTouch), landscape 844x390, tablets 768x1024 and
1024x1366 (touch), desktops 1366x768 and 1920x1080; light and dark (dark at 390 / 768 / 1366).

## What was checked
- Home + every tab (Checklist, Christmas Cabin, Sightings, Want to see, Following, Map, Quiz, Camera) at every viewport:
  page errors, failed local requests, horizontal overflow, fixed controls overlapping each other, off-screen fixed controls,
  broken images, tap targets < 40 px on touch.
- Every overlay opened, then Esc, then Back if still open: Settings, Achievements, Bookmarks, Plus (Learn more), Report,
  Share, Help/tutorial, What's New (version), Events banner, Advent door, Christmas Tasks, Share my sightings, 3D viewer,
  Filters sheet (phone), bottom-bar More (phone), See more info. Checked: it opens, it closes, the scroll lock
  (`html.sl-lock`, `sl-modal-on`, `sl3d-lock`, overflow) is cleared, the address is left clean.
- Card actions (Mark Seen, Want to see, bell/Follow, heart) - counts in the tabs update; search ("king cobra" -> 4 results,
  King Cobra first); Quiz start + play; Camera tab; Cabin open/exit; Map: tap a country, full screen, Esc.
- Species pages (King Cobra, Green Python), species index, a country page, About snakes, About SnakeList, Support,
  Install at 320/390/768/1366, light + dark.
- Opening (intro) at 390 and 1366 with no skip keys: no errors, no overlaps.

Result of the sweep: **0 page errors anywhere, 0 failed local requests, no horizontal overflow at any viewport, no fixed
controls on top of each other, no broken images.** (Console "ERR_FAILED" lines are the test's own blocking of external hosts.)

## Findings

| # | Severity | Where | Viewport | Screenshot | Cause | Status |
|---|---|---|---|---|---|---|
| 1 | Medium | One-time guide offer ("New to the map? ... Show me") stays on screen after leaving the Map - floats over the Quiz / Camera / Cabin for up to 15 s, over the next tab's buttons | all; worst on phones (bottom bar never dismissed it) | `docs/evidence/audit-p22/cmp-tip.jpg` (before left, after right) | its dismiss listener runs in the capture phase, i.e. before the click has changed the tab, and only for `.tabs .tab-btn` (not the phones' bottom bar, not the Cabin) | **FIXED** |
| 2 | Medium | Plus page: closing it (Esc or its Back button) left `#plus` in the address and an extra history entry, so the next Back press did nothing (and a copied link would reopen Plus) | all | (URL state - test B) | two history systems both added a step: the Plus page's own `#plus` step and the generic "Back closes the top panel" layer step; the layer's `history.go(-1)` landed on the `#plus` entry | **FIXED** |
| 3 | Medium | Touch tap targets on every species card: Want to see 28 px, bell 34 px, heart 36 px; home "Bookmarks" 27 px; Plus banner "Not now" 27 px | phones + tablets (iPad 768/1024 too) | `cmp-card-390.jpg`, `cmp-card-1024.jpg` (look identical - intended) | the 44 px touch rules exist only inside `#sl-ds-css`, the "New design" preview stylesheet, which is `media="not all"` for everyone else | **FIXED** (invisible tap area; drawn size unchanged) |
| 4 | Low-Med | Christmas Tasks panel: "Door 22 of the Advent Calendar is ready. Open it for two new games." squeezed into a 2-3-words-a-line column beside its button | 320-360 px | `cmp-xtasks-320.jpg` | `.xt-adv` is a single flex row at every width | **FIXED** (button under the text <= 400 px) |
| 5 | Medium | Phone on its side, full-screen map: the map tools took 216 of 390 px, the map got a 174 px strip; the phones' "fold the tools" button was not offered (it exists only for a <= 700 px wide bar) | 844x390 | `cmp-mapland.jpg` | the fold rules are in `@container (max-width: 700px)`; a landscape phone's bar is 820 px wide | **FIXED** (fold button also in full-screen map on short touch screens; folded map 174 -> 216 px; not folded by default) |
| 6 | Medium | Christmas Cabin: opening the Cabin tab leaves the previous tab looking selected too (two "selected" tabs: e.g. Species Checklist filled + Christmas Cabin gold); phones' bottom bar still shows Checklist | all | `found-cabin-two-tabs-1366.jpg`, `found-cabin-two-tabs-390.jpg` | `tools/christmas/cabin.js openCabin()` only adds `.xm-active` to the Cabin button; the previous `.tab-btn.active` stays | **LEFT - reported**: the selected-tab style is being redone by design-p22 in this round; the fix belongs with that change (suggested: while `body.xm-cabin-on`, render `.tabs .tab-btn.active:not(#tab-cabin)` with the unselected style and mark More in the bottom bar) |
| 7 | Low-Med | Phones: the floating "Bookmarks" pill (top-right, `#bm-corner`, appears once the home's Bookmarks button has scrolled away) sits over the top-right of the cards while scrolling - it covers a card's heart or its 3D button at some scroll positions | 320-430 | `found-bookmarks-pill-over-card-390.jpg` | by design (HS6 made it bigger and labelled) | **LEFT - needs Eduardo's decision** (options: only show it near the top, or move it into the bottom bar's More; changing a requested feature's placement is not a bug fix) |
| 8 | Low | Achievement toasts ("First Map", "First Model") cover the top of the screen (Door / Tasks chips, a sheet's header) for a few seconds, and on a first Map visit the guide offer appears at the same time | phones | `found-map-tip-and-toast-320.jpg` | two independent notices | LEFT (short-lived, by design; #1 removes the stale part) |
| 9 | Low | What's New: closing it shows the "Secret Chamber" achievement reveal (full-screen card) | all | - | intended secret achievement for clicking the version number | KEEP |
| 10 | Low | Desktop: opening a dialog hides the page scrollbar (scrollWidth 1366 -> 1356) | 1366/1920 | - | `overflow: hidden` on `<html>` while a dialog is open | KEEP (no visible jump; the dialog covers the page) |
| 11 | Info | Small (< 40 px) inline text links on the species pages / breadcrumbs, map zoom buttons 34 px, "See islands" 30 px | touch | - | inline links in sentences are exempt; map controls are dense by design and have been reviewed in earlier map rounds | LEFT |
| 12 | Info | Card for `pareas-xuelinensis` shows "Pareas yunnanensis" (id and shown name differ) | - | - | taxonomy rename (taxo-p21); ids kept for user data | not mine - flag for taxo review if unintended |
| 13 | Info | Home "All 4,284 living snake species A-Z · Snakes of Mexico · B..." is cut at the right on phones | phones | - | it is a horizontally scrolling row with a fade mask (intended) | KEEP |

Not found (checked and OK): every overlay closes with Esc and clears its scroll lock; Back closes the top panel; no sheet
that cannot be closed; Quiz, Camera, Cabin open/exit, search, card actions, species page actions (links into the app),
species range map; intro has no errors or overlaps; dark mode has the same results as light.

## Fixes (all in clearly-commented `audit-p22` blocks)
1. **Guide offer leaves with its tab** - `snakelist-synced.html`, tutorial code, `offer()`: the `off` click listener now checks
   `activeTab()` after the click has been handled (`setTimeout 0`), for any click (also the bottom bar), and also closes when
   the Cabin opens (`body.xm-cabin-on`).
2. **Plus page history** - `snakelist-synced.html`, "Back closes the top panel" (`tops()` in the v-shell back-button block):
   `#sl-plus-page` is no longer counted as a layer there; the Plus page keeps managing its own `#plus` step (as it was
   written to). Esc / its Back button / the browser's Back all close it with a clean address. Plus still "Coming soon".
3. **Tap areas** - new `<style id="sl-audit-p22-css">` (after `#sl-a11y-css`): under `(pointer: coarse)` an invisible
   `::after` extends Want to see (-8px), the bell (-5px), the heart (-4px), home Bookmarks and Plus "Not now" (-7px). Nothing
   is drawn; with a mouse nothing changes. Checked that Mark Seen / See more info / 3D below still get their own taps.
4. **Christmas Tasks Door row** - `tools/christmas/tasks.css` (-> `christmas/xmas.css` via `tools/build-christmas.py`):
   `@media (max-width: 400px)` the row wraps and the button goes under the text.
5. **Landscape full-screen map fold** - same new style block: `@media (max-height: 500px) and (pointer: coarse)` shows the
   existing `#sl-mx-fold` button in the full-screen map bar (`#mx-bar.mx-full`) and its folded state hides the tool row
   (the colour choice and Exit-by-Esc/Back stay). Default unchanged (not folded); the fold choice is the phones' existing
   `sl-mx-folded` setting.

## Tests
- `tests/audit-p22.js` (new): A tip, B Plus history, C tap areas (390/768/1024 touch + 1366 mouse unchanged), D Christmas
  Tasks row (320/360/430), E landscape map fold, F general sweep (9 viewports, light + dark at 390/768/1366, home + 8 tabs:
  no page errors, no sideways scroll, no overlapping fixed controls). Result: A-E 51/0 + F sweep 41/0 (the one early FAIL
  was the test's own 430 px threshold, corrected). On the v7.15 base A, B, C, D and E fail (before shots / numbers above).
- Existing tests, one at a time on the built page: shell-v698 173/0, home-p17 17/0, mobile-p18 221/0, buttons-p18 264/0,
  map-place-species 11/0, country-card 38/0 (ALL PASSED), achievements-v680 82/0, species-p18 572/0.

## Unfinished / uncertain
- #6 (two selected tabs with the Cabin) and #7 (floating Bookmarks pill over cards) are reported, not fixed (owner / decision).
- The tap-area fix measures 41-44 px (not the full 44 px) because a neighbouring element sits on top at the far edge.
- Folding the full-screen map on a landscape phone gives +42 px of map; the search box and "See islands" row still take room.
