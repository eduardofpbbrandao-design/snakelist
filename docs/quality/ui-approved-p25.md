# UI approved p25 - dark cards, selected tab, S icon, Bookmarks on phones (25 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (helper branch; no push, no version bump, no artifact).
Rows: D22-CARDS, D22-TABS, D22-LOGO, D25-BOOKMARKS (SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md).

Eduardo (25 Dec) approved three P22 proposals: "Yes to slightly brighter dark-mode cards, the improved selected-tab style, and the
clearer S icon." About Bookmarks: "For the floating mobile Bookmarks button, only use it if it doesn't overlap content or navigation.
Otherwise, integrate Bookmarks into the existing layout."

The proposals were made on 22 Dec (branch `worktree-agent-a730b9fff3b04e719`: commits faf21beac (B2 cards) and 0c156a396 (B3 tabs);
`design/icon-p22/`). HEAD has moved far since, so only these pieces were ported, each re-checked against today's page. The old branch
was not merged.

## 1. D22-CARDS - dark species cards a little brighter

Re-checked first: today's night cards are still exactly what the proposal started from (surface #24684a, border #37855f, names
#eef6ee, scientific names #cfe3d5). The P23 neon work changed the accents, not the cards, so the proposal applies as it was.

| | Before (live) | After |
|---|---|---|
| Card surface | #24684a (L 0.105) | #2a7151 (L 0.133); page is #1d5637 |
| Card vs page | 1.29:1 | 1.47:1 |
| Border | #37855f | #4a9572 (hover #5aa381, surface #2e7856: no glow, no movement) |
| Species name | #eef6ee | #ffffff |
| Scientific name | #cfe3d5 | #e6f3ea |
| Tags | ink #cfe4d3, border #37855f | ink #e4f1e8, border #5a9f7d |
| Mark Seen / 3D | a box of the old card colour | sit on the card (white 5 %), border #5a9f7d |
| See more info | sage tint .14 | lighter sage tint .10, white words |

All the card's text is at least 4.5:1 on the new surface (test part A). Day cards are unchanged.
One difference from the 22 Dec block: the tags' colours are forced with `!important` by `sl-tagph-css` (from `--tag-ink` and
`--border`), so the plain rule of the proposal no longer reached them. The new block sets those two variables on the card's
`.card-tags` instead (no `!important`). The proposal's faint tag background is not used, because sl-tagph keeps tags flat.

## 2. D22-TABS - the selected main tab

Before: the open tab was a pill (radius 999 px on computers, 14 px tiles on phones) of green tint, with green words, and it was bolder
(600) than the others (500). That made it about 2 px wider, so the tabs moved slightly when you switched.
After: a softly rounded rectangle (10 px on computers, 12 px on phones and tablets). By day it uses the page's own light surface with
a hairline edge, dark words and a forest icon. At night it uses a white 9 % surface with a hairline edge, white words and a sage icon.
Every tab has the same weight (500) in every state, and a 0.3 px text stroke gives the emphasis without changing width. There is no
underline, no glow, no neon and no jump, only a 160 ms colour/surface fade (none with reduced motion).
Secondary tabs were checked and left alone: Sightings' sub-tabs, the Bookmarks sheet's Map/Checklist and Settings' sections already
use rectangles (8-9 px) of one weight with no glow or underline. The phone bottom bar keeps its small icon indicator.

## 3. D22-LOGO - the standalone S icon

The approved p22 icons are now the live ones, made the durable way, so later builds keep them:
- `tools/icon_s.py`: the p22 generator (from `design/icon-p22/make_icons_p22.py`). The hand-placed 16 px drawings moved to
  `brand/snakelist-icon-16.txt` and `brand/snakelist-icon-16-xmas.txt`.
- `tools/make_favicons.py`: `master()` / `xmas_master()` now come from `icon_s`, and it also writes `app/icon-light-s.svg`. The old
  v6.98 big/small drawings were removed. `tools/build-christmas.py` keeps calling `xmas_master()`, so a later Christmas build keeps
  the new hat icon.
- Regenerated: favicon.svg, favicon.ico (16+32+48), app/favicon-16/32, app/favicon-48-b/96-b, apple-touch-icon-b, icon-192-b,
  icon-512-b, icon-maskable-512-b, app/icon-light-s.svg; Christmas: christmas/xmas-icon.svg + xmas-icon-16/32/48/180/192.png
  (also in tools/christmas/), app/icon-192/512-xmas.png, icon-maskable-512-xmas.png. build-site.py updated the manifests' `?v=` hashes
  and sw.js's Christmas icon list on its own.
- Checked: favicon.svg, christmas/xmas-icon.svg and app/icon-light-s.svg are byte-identical to the approved proposal files. Every live
  PNG is pixel-identical to the proposal PNG.
- christmas/xmas.js `icons()` was not changed: it already links `xmas-icon.svg` and the `xmas-icon-*.png` files, which are now the new
  ones. The test turns the Christmas theme on and checks this.
- The wordmark logo (brand/, species/logo-*.svg, christmas/xmas-logo-*.svg) was not touched.

Tab-size previews, before (live) vs after, in docs/evidence/ui-approved-p25/: `tabs-16px-1x.png` (true 16 px, light + dark browser),
`tabs-32px-2x.png` (retina), `tabs-xmas-16px-1x.png`, `ladder-true-size.png`, `ladder-xmas-true-size.png`,
`small-sizes-enlarged.png`, `home-screen.png`.

## 4. D25-BOOKMARKS - the floating pill on phones

**Decision: on phones, the floating pill is removed and Bookmarks is now part of the existing layout.**

Evaluation (320x700, 360x780, 390x844, 412x915, light + dark, home list scrolled to 900 / 2500 px; `cmp-bookmarks-phone390-*.jpg`):
- Once the home's own Bookmarks chip scrolls away, the pill (134x44 px, top-right) floats over the species list. On 24 Dec (p24) it was
  given a page-coloured strip, 68 px tall, so the cards' buttons pass under the strip and not under the pill. But the strip itself is
  a fixed band over the content. On every phone width it hides the top 68 px of the list (photos and names scroll under it). On a
  320x700 phone the strip plus the bottom bar (61 px) take 18 % of the screen.
- It does not overlap the bottom bar, but it does overlap content in the normal scrolling state. Eduardo's condition is therefore not
  met.

What phones (<= 600 px, the bottom bar's range) get now:
- no corner pill and no strip on the home (the bookmarks module's `syncButtons()` and a CSS safety rule in `sl-p25-ui-css`);
- **Bookmarks in the bottom bar's More menu** (its own tile with the bookmark icon, between Christmas Cabin and Achievements). It opens
  the same Bookmarks sheet: Checklist bookmarks from the list, map bookmarks on the Map. The new `window.SL_OPEN_BOOKMARKS` is
  exposed by the bookmarks module;
- the existing **Bookmarks chip** at the top of the home (next to "All about snakes · About creator") is unchanged;
- the Map's own Bookmarks button in its tool column is unchanged.
Tablets (601 px and up) and desktop are unchanged: the corner pill and its p24 strip stay as before. If the bottom bar were ever
switched off (`html.sl-bnav-off`), the pill would come back on phones too, so Bookmarks is never unreachable.
Evidence: `cmp-bookmarks-phone390-{light,dark}.jpg` (before: pill + strip over the list / after: nothing over the list),
`after-bookmarks-more-menu-phone390-*.jpg`, `after-bookmarks-sheet-phone390-*.jpg`, `after-bookmarks-chip-phone390-*.jpg`.

## Before / after pictures (docs/evidence/ui-approved-p25/)

| File | What |
|---|---|
| cmp-cards-desktop1366-{light,dark}.jpg, cmp-cards-phone390-{light,dark}.jpg | species cards (day unchanged; night brighter) |
| cmp-tabs-desktop1366-{light,dark}.jpg, cmp-tabs-phone390-{light,dark}.jpg | top of the app with the tabs |
| cmp-tabstrip-desktop1366-{light,dark}.jpg, cmp-tabstrip-phone390-{light,dark}.jpg | the tab strip alone, true size |
| cmp-bookmarks-phone390-{light,dark}.jpg + after-bookmarks-*.jpg | Bookmarks on phones |
| tabs-16px-1x.png, tabs-32px-2x.png, tabs-xmas-16px-1x.png, ladder-*.png, small-sizes-enlarged.png, home-screen.png | the S icon |

The cards differ between the before and after columns because SnakeList picks them per visit, and some photos were still loading.
That is not a design change.

## Code

- `snakelist-synced.html`: new `<style id="sl-p25-ui-css">` (before `sl-nooverlap-p24-css`): cards, tabs, phone Bookmarks safety
  rule. Bookmarks module: `window.SL_OPEN_BOOKMARKS` and the phone check in `syncButtons()`. v698 shell bottom bar: `@bm` entry in
  `MORE`, the `bmk` icon, `go("@bm")`.
- `tools/icon_s.py` (new), `tools/make_favicons.py`, `brand/snakelist-icon-16*.txt` (moved from design/icon-p22/),
  `design/icon-p22/make_icons_p22.py` (reads the moved files), the regenerated icon files listed above.
- `tests/ui-approved-p25.js` (new).

## Tests (built page, ghserve on 9841, run one at a time)

| Test | Result | Note |
|---|---|---|
| tests/ui-approved-p25.js (new) | 165 / 0 | A cards (1366/390 dark, 1366 light), B tabs (1366 light+dark, 1024, 820 dark, 390 light+dark), C icons + Christmas icon, D Bookmarks (320/360/390/412, 390 dark, Map; 768 + 1366 pill unchanged). On the old page (HEAD index.html saved as a copy) it fails every card colour, the tab pill/weight/jump and the phone pill/More entry, so it really checks the change |
| tests/neon-p23.js | 63 / 0 | |
| tests/buttons-p18.js | 264 / 0 | |
| tests/home-p23.js | 94 / 0 | |
| tests/shell-v698.js | ALL PASSED (173) | |
| tests/mobile-p18.js | 221 / 0 | Before the update it was 215/6: its "no underline on the open tab" check wanted `box-shadow: none`. It now allows an even 1px inset ring (the same on all four sides) and a small soft drop shadow, the same change P22 made for this proposal. An inset shadow with an offset (an underline) and a visible bottom border still fail |
| tests/logo-theme-p24.js | 1762 / 0 | the wordmark on every page type is unchanged |
| tests/favicons-v698.js | 33 / 0 | Before the update it was 29/2: it checked the v6.98 icon's two drawings (`.t-s` up to 40 px, `.t-b` above). It now checks that exactly one of the four p22 drawings shows at 16/32/48/96/192/512 |
| tests/no-overlap-p24.js | 599 / 1 | The 1 is the 844x390 photo viewer, where the words "Compare with another snake" run 8 px outside their button. HEAD without this change fails in the same way (checked with the saved copy), so this change did not cause it |

## Honest limits

- Chromium emulation only. Real iOS Safari, Android Chrome and Firefox were not tested, and neither was a real installed PWA.
- Favicons are cached hard by browsers and the `<link rel="icon">` addresses carry no `?v=`, so some visitors may see the old tab icon
  for a while. Adding `?v=` would also need tests/favicons-v698.js's `favicon.svg$` checks changed. Not done in this round. The app
  manifests' icons do carry new `?v=` hashes.
- The selected tab's "emphasis without weight change" is a 0.3 px text stroke. It looks slightly bolder, not semibold.
