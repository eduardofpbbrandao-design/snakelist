# Filters 2 - P18 (18 Dec 2026): the ten big filter buttons without neon

Status: TESTED - NOT DEPLOYED (helper branch; the lead merges and deploys).
Source of truth: `tools/filter_style_options.py` (run it, then `python3 build-site.py`). Tests: `tests/filters2-p18.js` (new), `tests/filters-p17.js` (updated).

Eduardo: "The bright yellow-green icon looks too neon. It does not fit the rest of SnakeList. STOP USING NEON-LOOKING COLORS FOR THESE BUTTONS. Use the real SnakeList palette... Do not use a huge fluorescent icon background. The buttons should feel elegant and professional."

## Classification

| Component | Verdict | Why |
|---|---|---|
| Icon tiles (all ten) | REDESIGN | P17 used a solid tile in the chip palette: by day olive/ocean/rose/coral solids with a white icon, at night pastel solids (#d0e47f yellow-green for Snake family, #6fdbe1 aqua, #ffa3cc pink...) = the fluorescent squares Eduardo means. |
| Button colours (rest / hover / open / filters on) | REDESIGN | P17 tinted every button in its own vivid hue (7 %), so the row read as ten different coloured pills. |
| Section palette | REDESIGN | It came from `PAL` (the vivid chip palette). Now its own calm table `SEC_PAL`. The chips inside the panels keep their colours (not part of this request). |
| Icons | POLISH | 8 of 10 KEEP. Snake family (read as a candelabra/trident) and Venom (a bar with drips, read as a comb) redrawn. |
| Hover preview | REDESIGN (contents + look) | Snake family listed "Boa, Colubrid..." (types), not families; Location listed continents alphabetically with no countries; Habitats only the visible half; pills in the vivid chip colours. No keyboard version. |
| Preview trigger | REBUILD (small) | Bug: after "Clear all filters" the row moved under a still mouse and the Location preview popped up by itself. |
| Click handling (one panel, ghost copy, no jump) | KEEP | P17 rebuilt it; re-verified frame by frame (tests/filters-p17.js). |
| Management row, arrows' rotation, phone sheet layout | KEEP | Already good; the phone sheet picks up the new tiles and the better one-line summaries automatically. |

## 1. Buttons and tiles (light + dark)
- Problem: neon/fluorescent icon tiles, ten saturated pills.
- Root cause: the big buttons borrowed the vivid chip palette (`PAL`, designed for small selected chips) and used it as a solid fill.
- Variants tried (rendered at 1366, light + dark, with one open and one with a filter on; scratch shots `var-A/B/C-*.jpg`):
  - A - plain surface button, soft tinted rounded tile (13 % of the colour), deep line icon. **Chosen**: calm, each category still recognisable by its tile, reads as one product with the cards and the sort select.
  - B - lightly tinted pill + thin coloured ring around the icon: elegant but the ring icons looked small and "outlined", less identity; the row still looked multi-coloured.
  - C - no tile, coloured icon only: cleanest, but the categories lost their colour identity and the open state was weaker.
- Change (`SEC_PAL`): forest #2e5f43 (Snake family), dusk blue #3a5f86 (Location), moss #5d6b2c (Habitats), deep teal #2f6c70 (Characteristics), plum #7d3a5a (Venom & poison), terracotta #a04a2c (Danger), ochre #87631c (Reproduction), slate #545e69 (Other), emerald #17704f (Conservation), heather #5e4b82 (My lists); night = soft pastels of the same (#a6cdb2, #a9c1de, #c6cf98, #9ccbcb, #dcaac2, #e2b3a1, #d8c294, #c3c9d0, #93d3b4, #c5b8de).
  - Rest: the filter surface + a hairline lightly tinted toward its colour; tile 30 px (was 28), radius 9, 13 % tint (17 % at night) + 1 px inner line; 18 px line icon in the deep colour (pastel at night).
  - Hover: 5 % tint, border 50 % of its colour. Open: 14 % tint (20 % at night) + 65 % border, tile 22 % - same size, same weight, no tick, no extra outline. Filters on: 70 % border + the "N selected" badge (deep fill + white by day; at night a tinted badge with pastel text instead of a bright pastel block).
  - Arrow: tinted toward the section colour, 90 % opacity.
- Measured (tests/filters2-p18.js, chroma = max-min of RGB): tiles max 0.07 by day / 0.15 at night (P17: 0.63 by day; Snake family night tile #d0e47f 0.40); buttons 0.02 / 0.13 (the night value is the dark green surface itself); night icons <= 0.30.
- Evidence: `docs/evidence/filters2-p18/cmp-1366-{light,dark}-{rest,hover,open}.jpg`, `cmp-1920-*`, `icons-before-after.jpg`.

## 2. Icons
- Snake family: a real cladogram (root on the left, two splits, three tips). Venom & poison: curved upper jaw, two curved fangs, one drop. Others unchanged (same 24 grid, 1.9 stroke, round caps - the P17 checks still pass).

## 3. Preview (hover and keyboard focus)
- New look: 300 px card (440 px, two columns, when there are more than 4 entries), header = the section's own tile + name + "Click to open" ("Enter to open" for keyboard), a thin divider, then a list - dot, name, live count right-aligned (tabular numbers), then a muted footer line. Dots are the section colour, except Conservation (the real IUCN colours) and the colour characteristics (black / green / red). Light + dark.
- Contents per section (all from the live buttons, so the counts follow the other filters):
  - Snake family: Colubridae 2,070, Viperidae 417, Elapidae 326, Boidae 117, Pythonidae 47 (the five type families, by size), then the largest others (Typhlopidae 282, Leptotyphlopidae 145, Pseudoxyrhophiidae 93) + "and 29 more snake families". (Type -> family mapping is SnakeList's own `TYPE_FAMILIES`; the type counts add up to the 4,273 total.)
  - Location: continents by number of species + "Most species: Mexico 453 - Brazil 451 - ..." (counted once from the species list, all species).
  - Habitats: the habitats and regions (top-level ones, including those behind "more") + "and N more habitats and regions".
  - Characteristics: the "Try" characteristics; Venom & poison, Danger, Reproduction, Other filters (8 + "and 2 more"), Conservation status, My lists: their options with counts where the button has one.
- Keyboard: Tab onto a big button shows its preview after 0.45 s (only for keyboard focus - `:focus-visible`), the next Tab moves it, Escape/blur/Enter hide it. Still `aria-hidden` and `pointer-events: none` (the section holds the same buttons for screen readers).
- Touch: no preview; the phone sheet's one-line summary uses the same lists ("Colubridae, Viperidae, Elapidae, Boidae...", "Asia, North America, South America, Africa...").
- Evidence: `cmp-1366-*-hover.jpg`, `cmp-1920-*-hover.jpg`, `cmp-390-*-sheet.jpg`.

## 4. "Location preview pops up after Clear all"
- Root cause: the preview started on `mouseover`. When the row moves (a filter turned off removes the active-filter bar, ~48 px), the browser re-sends the pointer position and a still mouse "enters" whichever button slid under it.
- Fix: the preview is armed only by a `mousemove` whose coordinates changed (a real movement); `mouseout` only cancels the preview it belongs to. Keyboard path separate (focus-visible).
- Verified: `tests/filters2-p18.js` turns Venomous on (row moves 181 -> 229 px), puts the mouse where Location will be, clears with "Clear all filters" without moving the mouse: P17 code (base commit) = FAIL, the Location preview appeared; P18 = no preview; a 4 px real movement then shows it.

## 5. Click glitches (re-verified)
- `tests/filters-p17.js` records every big button's box on every animation frame while opening Habitats, switching to Characteristics and closing: max movement 0 px, the page never scrolls, never two panels, no size change, no tick (see test results).

## Tests (PORT=9402, PAGE=index.html, one at a time, on a machine shared with other helpers - load average 14-18 on 4 cores)
- `tests/filters2-p18.js` (new): **38 / 0**. Against the base commit's page (P17) the same test gives 23 / 15 - including the Clear-all bug (FAIL: "Location" preview shown under a still mouse), the neon tiles (tile chroma 0.63) and the family preview without family names - so the test really catches what Eduardo reported.
- `tests/filters-p17.js` (updated as noted in merge notes): **41 / 0** - every-frame geometry: open Habitats 16 frames max 0 px, switch max 0 px, close max 0 px, page never scrolls, one panel at a time, labels off-centre 0.00 px.
- new-filters: first run (inside the long queue) 85 / 2 (conservation "Loading IUCN Red List statuses..." not finished after the test's 1.5 s wait - timing under load); re-run alone **87 / 0**.
- sci-filters-v706 **82 / 0**; danger-filter-v706 **pass** (exit 0).
- ui-v704: PART 1 71 / 3 then the browser crashed ("Target page, context or browser has been closed", timeout) - the same crash the P17 round reported; the filter checks it reached passed (filter section summary: no focus outline, same border/shadow after the click). PART 2 **370 / 0**, PART 3 **10 / 0**, PART 4 **52 / 0**.
- mobile: 1 failed - "an hour later: the opening plays as usual" (the opening, not filters; the same failure P17 reported).
- Screenshots looked at: 1366 + 1920 light/dark rest/hover/open, 390 light/dark sheet + sheet open (all in `docs/evidence/filters2-p18/`).

## Unfinished / honest notes
- The Venom icon is clearer than before but still a small stylised jaw; at 18 px it reads as fangs + drop, enlarged it is a bit abstract.
- "Most species" countries are counted from all species (not narrowed by other filters, unlike the continent counts).
- Panel contents (the chips inside) keep the vivid design-B chip palette; only the ten big buttons, their badge, the open panel heading tile and the preview changed.

## Merge notes (shared code touched)
- Only `tools/filter_style_options.py` (+ generated blocks `sl-fstyle-css`, `sl-fp17-js` in `snakelist-synced.html`, and `index.html` by build-site.py).
- `SEC_HUE` (section -> chip palette name) replaced by `SEC_PAL` (section -> own light/dark colours). `P17_CSS` first block and the `#sl-fprev` block rewritten; `P17_JS`: `items()`, `more()`, `show()`, the preview listeners (`mouseover` -> `mousemove` with real movement, + `focusin`/`focusout`), new `countries()`, `arm()`. Click handling, management row and phone sub-lines code unchanged.
- `tests/filters-p17.js`: tile 28 -> 30 px; "10 different backgrounds" now checks the 10 tiles (buttons are intentionally the plain surface); family preview now expects Boidae/Colubridae.
