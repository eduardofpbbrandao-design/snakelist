# Christmas art style, v6.99 (helper "xmas", 9 Dec 2026)

Eduardo: the Christmas decorations "look terrible and inconsistent" (cartoonish, plastic, too realistic, different colours);
"MORE DECORATIONS DOES NOT AUTOMATICALLY MEAN BETTER". Goal: one cozy, stylized, polished look. The 3D Cabin room is not in
this pass (another helper). Evidence: `docs/evidence/xmas-v699/` (before-* / after-*, same viewport and state; desktop
1366x900, phone 390x844 @2x, fake clock 9 Dec 2026 12:00 UTC, door 8 missed, doors 1-7 claimed).

## Classification (every Christmas element)

| Element | Where | Class | Reason / what changed |
|---|---|---|---|
| Santa hats on photos (cover, opening wall, 23 photos) | `tools/christmas_art.py soft_hat`, `make_hats.py`, `photo-hats.json`, `xmas.js putHat` | **REBUILD** | "red plastic lumps": a wide dome nearly as wide as the brim, drawn 1.4x the head. Now a slouchy fabric cone (narrower than the brim, top third folds over and hangs to the pompom), visible drape folds, lumpy fur brim, fluffy pompom; drawn 1.1x (0.8-0.85 for snakes facing the camera). Same frame, so every placement kept its fit. Never cel shaded, nothing below the brim. |
| Hat on the logo's S, favicons, app icons, events S, name-icon minis | same drawing | **POLISH** (follows the rebuild) | Eduardo's rule: every hat looks like the S's hat. It is still ONE drawing, so the S's hat got the same better silhouette; checked at 16/32/48/180 px. |
| Christmas logo (S hat, snow on letters, stocking) | `christmas/xmas-logo-*.svg` | **KEEP** (hat polished) | Stocking: Eduardo asked on 6 Dec for it "how it was before" - kept. Normal logo untouched. |
| Cover pine corners | `christmas_art.corner` -> `christmas/xmas-corner-l/r.svg` | **SIMPLIFY** | Photo-real needles with white frost flecks and three glossy baubles per side, 525 KB. Now fewer, thicker needles (a softer painted pine), no frost flecks, two matte baubles per side in cranberry/gold. 328 KB raw (94 KB gzip, was 166 KB gzip). Tried a fully flat "frond" pine first - it read as palm leaves, reverted. |
| Fairy lights on the corners | xmas.css `.xm-bulb` | **KEEP**, + off-screen pause | Now hold still while off screen (see Performance). |
| Falling snow (cover + whole page) | xmas.js makeSnow / side snow | **KEEP** | Eduardo asked (v6.78) for snow everywhere except panels/buttons; already 30 fps, 1x pixels, holes for buttons. Measured, not changed. |
| Event page string of bulbs + countdown tree baubles | `events/countdown.js BULBC`, `sceneSvg` | **POLISH** | Eduardo asked for coloured bulbs (v6.79); they were saturated rainbow incl. orange. Same bulbs in the palette: cranberry, warm gold, evergreen, deep blue, warm white. Tree baubles + star likewise. |
| Presents (event page, countdown box) | `countdown.js GIFTC` | **KEEP** | Already the palette (cranberry, evergreen, cream, gold) and Eduardo-directed. |
| Advent doors | `events/events.css` (block at the end), `events/advent.js` | **REDESIGN** | Five door colours (cranberry, green, slate blue, cream, dark green) with diagonal stripes = generic cards. Now one material: evergreen felt panels, champagne hairline, brass knob, two close evergreen tones; only today's door is cranberry; locked doors show only the weekday under the number (was "18 / 18 FRI"). States unchanged: locked / today-open / missed / claimed (reward on evergreen, check badge) / reserved / ready. Storage untouched. |
| Reward reveal (card, rays, rise animation) | events.css / advent.js | **KEEP** | Already one coherent card; its artwork improved (below). |
| Reward artwork (64 items) | `events/art.js item()` | **POLISH** 3 shapes, **KEEP** rest | Wreath was a dashed ring -> leafy wreath, berries, cranberry bow (milk-snake wreath keeps its banded snake, snow wreath gets snow); garland was a thick line with dots -> fluffy pine swag with lights; "Peppermint Milk Snake Cane" was drawn as a garland -> a real striped cane; plush snakes were three brown ovals -> a plush snake with coils, head, eye, knitted scarf. Ids, names, colours unchanged. |
| Legendary Christmas Serpent | `art.js serpentModel` | **POLISH** | Neck was 62% of the body width with a small head ("worm with eyes"): neck 84%, head 15% broader. Same model, same id. |
| Achievement medals / icons, event trophy | app panel + `art.js icon` | **KEEP** | Line icons in medallions, consistent with the app's own achievements; no change. |
| Christmas Tasks panel | `tools/christmas/tasks.js/.css` | **SIMPLIFY** | 20 game cards in a wall (often the same games twice). Now the first 4 are shown, the rest folded under "More games (N)"; a highlighted task is always shown. No task logic changed. |
| Tasks / pop-ups during the opening | | **KEEP** (verified) | First visit, door ready, 20 games waiting: nothing pops up while the opening plays (scratch script `opening.js`, desktop + phone; only the page's own countdown banner is inserted under the cover). |
| "Christmas preview" pill, heading accents, name mini-snakes, music button, welcome panel | xmas.js | **KEEP** | Small, in palette, not over content. |
| Dead hat families `hatSvgs` / `hatMinis` / `ART.hatFor` | build-christmas.py, xmas.js | **REMOVE** | 24 inline hats in the OLD drawing (~170 KB raw) shipped in xmas.js, never drawn since hats became files. |

## The Christmas design system (one style)

- **Palette** (`--x5-*` in events.css, same values in christmas_art.py): evergreen `#123D2A / #1D5A3D / #24613F`,
  cranberry `#A3253A / #C23A4C` (velvet `#AD2A3D -> #5F1020`), warm gold `#C9A55A / #D9B66F`, champagne `#F1DDA8`,
  cream/snow `#FFF8ED`, deep blue `#2E5A8C / #4677B8` (only for "missed" and one bulb colour).
- **Material / shading**: matte, soft gradients lit from the upper left, soft (blurred) folds and shade, small catchlights
  at low opacity; no outlines, no glossy blob highlights, never cel shaded.
- **Shape language**: rounded, slightly plump silhouettes (fabric cone, fur tufts, leaf ellipses, plush coils); pine in
  painted needle strokes.
- **Animation**: slow opacity twinkles and rises (no bounce); everything still with reduced motion / Calm; off-screen
  decorations pause.

## Tests

Run on 9 Dec 2026 on a shared machine with a load average of about 22:

| Test | Result |
|---|---|
| `tests/xmas-v699.js` (new) | ALL PASSED (20) |
| `tests/christmas-r4.js` | 77 / 0 |
| `tests/xmas-h12-h15.js` | 22 / 0. The first run had 2 two-tab claim failures. They passed on the rerun and on the old build, so they come from timing under load. `advent.js` claim code is not changed. |
| `tests/festival-logos.js` | 55 / 0 |
| `tests/signin-advent.js` | 16 / 0 |
| `tests/favicons-v698.js` | ALL PASSED (31) |
| `tests/events.js` | 157 / 2. Both failures are cursor-trail long-task checks in `cursor.js`, which this work did not touch. |
| `tests/achievements-v680.js` | 81 / 1, with the reload timeout raised for the load. The failure is the "hiss" search critter check, which waits only 300 ms. That code is not touched here. |

Scratch scripts (not in the repo): before/after shots `home.js`,
`panels.js`, `hatsheet.js`, `rewards.js`, `serp.js`, opening check `opening.js`, CPU `cpu.js` / `cpu2.js`, bytes `bytes.js`
(all in the helper's scratchpad).

## Performance (measured)

Christmas bytes on a homepage load (route-served from disk, deterministic, same 26 requests before/after):

| | christmas/ + events/ raw | gzip | christmas/ only raw | gzip |
|---|---|---|---|---|
| before | 1914 KB | 557 KB | 1350 KB | 372 KB |
| after | 1616 KB | 488 KB | 1041 KB | 300 KB |

xmas.js 506 KB -> 371 KB raw (123.6 -> 117.5 KB gzip); corners 166 -> 94 KB gzip.
Main-thread busy time, desktop, idle 6 s on the scrolled list (headless software rendering on a shared, heavily loaded
machine - load average ~23 - so read the numbers relatively): Christmas on 99% -> 80% after pausing off-screen
decorations; of the remaining cost, the whole-page falling snow canvas is ~45 points (Eduardo-requested, already 30 fps
and 1x pixels - kept); Christmas off 13%. `tools/perf/measure.js` runs (FCP/LCP/TBT) were made but are not usable: the
machine was shared by other helpers, before/after differed by 2x in both directions run to run.

## Limitations / not done

- The `+2 Christmas games` line in the reveal still uses a gift icon from `tools/christmas/cabin.js` (another helper's
  file) - not touched.
- Achievement medal icons were kept as they are (line icons); no new trophy artwork.
- Remaining reward shapes (ornaments, bells, eggs, badges, globes, lanterns, cookie, bow, aurora, fireplace) keep their
  existing flat-gradient look - consistent palette, but simpler than the new wreath/plush.
- Eduardo has not seen any of this yet. Hats are verified on all 23 photos (sheet), not every photo on every screen size.
