# Filters P17 (16 Dec 2026): the big filter buttons, for the 6KH presentation

Status: TESTED - NOT DEPLOYED (on the helper branch; the lead merges and deploys).
Source of truth: `tools/filter_style_options.py` (run it, then `python3 build-site.py`). Test: `tests/filters-p17.js`.

## Classification

| Component | Verdict | Why |
|---|---|---|
| Icons of the 10 big buttons | REDESIGN | Eduardo: "especially bad". Old set: thin 16px outlines on a pale tile; family was a squiggle, habitats a lone leaf, venom a plain drop, characteristics a generic eye, conservation a tick in a shield (a tick is what Eduardo does not want near filters). |
| Colours of the big buttons | POLISH | Design B kept. Before, every button was the same off-white and colour lived only in a pale icon tile; two pairs shared a colour (Characteristics/Danger coral, Venom/Conservation rose). |
| Hover preview | NEW | Requested. |
| Click behaviour | REBUILD (the click handling only) | Frame recording found a real jump (below). |
| Open/selected look | POLISH | v7.06 made the open button bold, so it grew 1-2 px and pushed its row. |
| Management row | NEW (restored idea) | Requested. The repo is a shallow clone (532 commits): `git log -S"Expand all" / "Collapse all" / "Clear all filters" / "Hide all"` on `snakelist-synced.html` finds nothing, so the old controls could not be recovered; built new, in the existing style. |
| Phone Filters sheet | POLISH | Touch has no hover: each section now says what is inside in one line. |
| Panels' contents, chip colours, group headings, photo buttons | KEEP | Already good (v7.05/v7.06); untouched. |
| `#fbar` (Active filters pills) | KEEP (pills) | Its "Reset all filters" button is hidden on desktop only because "Clear all filters" now sits right below it (it still exists and works; the phone sheet is unchanged). |

## 1. Icons
- Problem: inconsistent metaphors, too small (16 px, 1.33 px strokes), several unclear.
- Change: one new set, 24 grid, 1.9 stroke, round caps/joins, outlines only, drawn as mask images (`SEC_ICON`), shown 18 px on a 28 px solid tile in the section's colour (white icon by day, near-black icon at night). Family = branching tree (cladogram), Location = map pin, Habitats = mountains + leaf, Characteristics = snake eye with a slit pupil, Venom & poison = two fangs + drop, Danger to humans = warning triangle, Reproduction = cracked egg, Other filters = sliders, Conservation = shield + leaf, My lists = bookmark.
- Danger is a triangle, not the suggested shield-alert, because Conservation is a shield: two shields side by side read as the same button.
- Location, Danger, Reproduction and My lists are close to the old shapes (they were already recognisable), just re-drawn on the new grid; the visible change there is mostly the solid tile.
- Evidence: `docs/evidence/filters-p17/icons-before-after.jpg` (72 px, 24 px, 18 px), `cmp-1366-light-rest.jpg`, `cmp-1366-dark-rest.jpg`, `cmp-1920-*-rest.jpg`.

## 2. Colours (light + dark)
- Ten distinct hues from design B's own palette, no two sections alike: family olive, location ocean, habitats green, characteristics teal, venom rose, danger coral, reproduction gold, other slate, conservation emerald, my lists purple.
- Rest: 7 % tint of that colour + 28 % border; hover 13 % / 55 %; a section with filters on gets a solid border in its colour plus its "N selected" badge (in the same colour).
- Open (selected): 20 % fill + solid border in its colour, same 1 px border, same 600 weight (no tick, no extra ring) - so it never changes size.
- Dark: the same tints on the dark surface, pastel tiles with dark icons.

## 3. Hover preview (`#sl-fprev`)
- Mouse only (`(hover: hover) and (pointer: fine)`), 420 ms wait, never in the phone sheet.
- Built from the real buttons in that section at the moment of hovering (labels, counts and each button's own colour): Snake family = types with counts + "and all 32 snake families"; Location = continents; Habitats = top-level habitats with counts; Characteristics = the same "Try" characteristics the section shows (their labels from `SL_TRAIT_LIST`); the others = their buttons. Max 7 + "and N more".
- Placed under the whole row of big buttons (never over a button), aligned with the hovered one and kept inside the window; `pointer-events: none`, `aria-hidden` (the section itself has the same buttons for screen readers). Goes on mouse leave, click, scroll, resize, Escape.
- Evidence: `cmp-1366-light-hover.jpg`, `cmp-1366-dark-hover.jpg`, `after-1920-light-hover.jpg`.

## 4. Click glitches (recorded frame by frame)
Recording: CDP screencast (every painted frame) + a `requestAnimationFrame` probe of every big button's box, while clicking Characteristics at 1366x768 and tapping it at 390 (`frames-before-1366.jpg`, `frames-after-1366.jpg`, `frames-*-390.jpg`).
- **Jump (real, seen every time):** v7.06 keeps a copy ("ghost") of the open button in the row, but created it on the `toggle` event + one more frame. In between, the opened section had already moved below the row, so the row closed up: Venom & poison slid into Characteristics' place and Reproduction jumped up to the first row, then everything jumped back (frame "1794ms" in `frames-before-1366.jpg`; on this loaded machine that wrong frame stayed ~0.3-0.9 s). Root cause: asynchronous ghost. Fix: the big-button click is handled in the capture phase - the panel opens and `SL_FGHOST_SYNC()` inserts the copy in the same task (one paint); closing (from the copy, from the panel header, or by keyboard) removes it in the same task. Measured after: max movement of any other big button on any frame = 0 px (open, switch, close), page never scrolls.
- **Size change:** the copy was bold (700) and 1.7 px wider, moving the rest of its row by 1-2 px. Fixed (weight 600, same border).
- **Two panels:** clicking a second section left the first open and stacked the new panel above it. Now a click opens one panel at a time; when several are open on purpose (Show all sections, or the filter search) a click only toggles its own.
- **Smoothness:** the panel fades/slides in (0.2 s, `prefers-reduced-motion` respected). Closing is instant (a closing animation would need a delayed close; not worth the risk before tomorrow).
- Phone (sheet list): the browser's own open/close is kept; sections above never move (0 px measured); the panel body fades in.
- Freeze check: the click work is ~40-90 ms the first time Characteristics opens (it builds its "Try" chips and counts once); later opens are a few ms. Same as before the change (traced both).

## 5. Management row (`#sl-fmgmt`)
- "Show all sections" (becomes "Hide all sections" when all are open; `aria-expanded`), a hairline, "Clear all filters" (disabled until a filter is on; it runs the existing `#fbar-reset`, so it clears exactly what Reset did). Small (30 px), quiet text buttons, muted colour, hover tint, focus ring only for keyboard.
- Hide all keeps the button where it was on the screen (the page is scrolled back by the height that disappeared).
- Phone sheet: "Show all sections" only (the sheet footer already has "Clear all").
- Evidence: `cmp-1366-*-rest.jpg`, `cmp-390-*-sheet.jpg`.

## 6. Touch equivalent
In the phone Filters sheet each section name has one muted line built from its real buttons, e.g. "Boa, Colubrid, Elapid, Python...", "Black, Green, Red, Striped...", "Generally low risk, Can cause injury, ..." (`cmp-390-light-sheet.jpg`, `cmp-390-dark-sheet.jpg`). It is a CSS `::after` from `data-sub`, so the filter search does not match it.

## Tests
- `tests/filters-p17.js`: 41 / 0 (icons, colours, preview show/hide/place/content, geometry on every frame for open, switch, close, keyboard, one panel at a time, no tick / same size / colour fill, management row, Clear all, dark preview, phone sub-lines, phone geometry, no page errors).
- Regression (one at a time, PAGE=index.html, on a machine shared with other helpers):
  - new-filters 87/0; danger-filter-v706 77/0.
  - sci-filters-v706: first run 80/2 ("Lays eggs + Live young = either" and "bookmark restores ..." both read the unfiltered 4,273 - timing); re-run 82/0; the base commit 82/0.
  - mobile 72/1: "an hour later: the opening plays as usual" (the opening, not filters; not re-checked on the base commit).
  - ui-v704 PART 1 46/4 then timed out: the browser crashed during the Map buttons ("Target page, context or browser has been closed"), so later states clicked 0 buttons. The filter checks it did reach passed (filter section summary: no focus outline, same border/shadow after the click). PART 2 370/0, PART 3 10/0, PART 4 52/0.

## Unfinished / honest notes
- No closing animation (instant close).
- The preview does not appear for keyboard focus (focus moves fast through ten buttons; a pop-up for each would be noise).
- Old "Expand all / Collapse all" controls could not be found in the shallow history.
- Dark mode buttons are a little darker than before (tint on the dark surface); readable, but a matter of taste.

## Merge notes (shared code touched)
- Only `tools/filter_style_options.py` was edited (+ generated `snakelist-synced.html` blocks `sl-fstyle-css` and the new `sl-fp17-js`, and `index.html` by build-site.py).
- New script `sl-fp17-js` relies on `window.SL_FGHOST_SYNC` (ux706 #7), `#fbar.on`, `#fbar-reset`, `SL_TRAIT_LIST`, and `html.sl-fs-mode`. It calls `preventDefault()` on clicks on big-button summaries on desktop and opens/closes them itself (toggle events still fire).
- CSS override (in sl-fstyle-css, P17 part): `#fsecs > .fsec.sl-fghost > summary { font-weight: 600 }` beats ux706's 700.
