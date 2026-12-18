# Leftovers after v7.10 (helper `polish2`, 18 Dec 2026)

Status: items 1-4 are **TESTED - NOT DEPLOYED** (worktree branch only, not merged, version not bumped). Item 5 (performance) is
**MEASURED, NOT FIXED** - see below. All screenshots were taken in headless Chromium: SwiftShader (software WebGL) for the
Cabin, the normal renderer for the page. No real phone, iPad or GPU was used.

## Classification

| Component | Verdict | Reason |
|---|---|---|
| Cabin tree: branches | REBUILD | The tree was smooth lobed "leaves" (8 shells of drooping lobes), which looked like a cartoon cone, not a fir. |
| Cabin tree: baubles and ornaments | POLISH (size) | The baubles were 17-25 cm across and the snake ornaments 23-31 cm on a 3.15 m tree. They looked like toys stuck on. |
| Cabin tree: lights, star, garland, ribbon, bead garland, tub | KEEP | They are unchanged. They now sit on the new boughs: the spots come from the bough tips, and the ribbon and bead radius is 0.8 of the tips. |
| Cabin sofa | REBUILD | The seat was 78 cm high, with slab cushions, sausage arms, a stretched print and a bright orange-red. It looked like a toy next to the new armchair. |
| Cabin: everything else (cabinart / cabinux KEEP list: armchair, fireplace, fire, rug, bookshelf, snakes, camera, labels, presents) | KEEP | Not touched. Camera and UI code were not touched either. |
| Map on an upright iPad | POLISH | The map was 365-493 px tall (half its width), with empty page under it. |
| Map toolbar words on phones | POLISH | They were 9.5-10 px. At 320 px, "Full screen" sat alone on a second row. |
| Map hint, country list "species", "Coming soon" / "Soon" badges, About snakes credits | POLISH | They were 9.5-10.5 px. |
| Home "Snakes seen / Achievements / Share my sightings" | REDESIGN (phones only) | It took 2 lines at 360-430 px and 3 lines at 320 px. Its buttons were 36 px tall. |
| Homepage loading on a phone | NOT CHANGED (measured) | The biggest costs are structural (see 5). No low-risk fix that I could prove helped was found in the time. |

## 1. Christmas Cabin: tree and sofa (D18-CABIN-ART)

All edits are in `tools/christmas/cabin3d.js`, in blocks marked `P18 polish2`. `christmas/cabin3d.js` was rebuilt with
`tools/build-christmas.py`. Only model and material code was changed; no camera or UI code.

**Tree.** Root cause: every "branch" was a lobe of one smooth shell with a needle bump. There were no separate branches,
no gaps and no depth. The change, `buildFronds()`:
- Every bough is now a real fir spray. A canvas texture holds a twig with alternating side branchlets, each with
  needles (a 256x512 texture on a computer, 128x256 on a phone), cut out with `alphaTest`.
- Each spray bends along its length: it rises from the trunk, then droops. It is also arched across its width, and it
  has two side sprays.
- The boughs grow in 14 whorls on a computer (12 on a phone), turned by the golden angle so they never line up in
  columns. Shorter, darker inner boughs sit between the whorls, which gives the tree depth. Six short sprays and a
  crossed leader make the top.
- Colour is baked per vertex: dark near the trunk, fresh at the tips, and a little different on every bough.
- The normals are bent outwards. A flat spray facing up caught only the room's cool blue sky light and looked
  grey-blue. For the same reason the sprays do not use the moonlit rim shader.
- All boughs are one mesh, so one draw call.
- The old lobed shells stay inside, at 80 % size and in deeper greens, as the tree's shaded inside.
  `window.XM_CABIN_OLDTREE = 1` switches back to the old tree, for comparisons only.
- Baubles now hang from the bough tips at 10-15 cm across (radius 5-7.2 cm, every fifth one a little bigger). There are
  up to 42 of them, where there were 34.
- The snake ornaments are now 15-19 cm across, and your own ornaments 21-27 cm. The ribbon and bead garland lie in the
  boughs.

**Sofa.** It was rebuilt at real sizes to match the club armchair:
- Seat 47 cm high, arms 70 cm, back 98 cm, 2.0 x 0.92 m.
- A frame with a piped top seam.
- Two crowned seat cushions and two plump back cushions, each with piped seams and a small gap between them.
- Rolled arms with flat, piped round fronts.
- The armchair's turned walnut legs.
- The fabric is a new deep-cranberry chenille: a woven texture with its own bump map and a soft sheen. It is laid on
  with a box projection at real-world size, so it is not stretched on the long frame.
- The snowflake cushion, the cream cushion, the sage throw (now resting on the seat, not floating) and the folded
  blanket are kept.

Evidence (`docs/evidence/polish2-p18/`, BEFORE v7.10 left, AFTER right, same cameras, quality 3):
`cabin-overview-1366.jpg`, `cabin-tree-1366.jpg`, `cabin-treeclose-1366.jpg`, `cabin-treelow-1366.jpg`,
`cabin-sofa-1366.jpg`, `cabin-sofa2-1366.jpg`, `cabin-furniture-1366.jpg`, and `cabin-overview-390.jpg`,
`cabin-tree-390.jpg`, `cabin-sofa-390.jpg` (390x844 at DPR 2).

Performance (software WebGL on a shared machine, so frame times are only a rough guide):

| Quality 3, standalone room | draw calls | triangles | programs | textures | median frame (software) |
|---|---|---|---|---|---|
| 1366x768 before | 354 | 328,630 | 46 | 71 | 1366 ms |
| 1366x768 after | 355 | 364,626 | 48 | 73 | 1202 ms |
| 390x844 phone before | 210 | 235,526 | 41 | 70 | 388 ms |
| 390x844 phone after | 210 | 244,026 | 42 | 72 | 425 ms |

The boughs add about 26k triangles on a computer and 8k on a phone. Draw calls are unchanged: the boughs are one mesh,
and the sofa is baked by material. Frame times are within the noise of this machine. Not measured on a real GPU.

Unfinished / honest notes:
- Up close, the old smooth core lobes can still be seen between the boughs (see `cabin-treelow-1366.jpg`).
- The top of the tree is a little thinner than the rest on a phone.
- The bauble colours are spread at random, so one view can show more blue than red.

## 2. Map on an upright iPad (M18-MAP)

Root cause: in `resize()` the map's height was `width / 2` on every screen except an upright phone. A rule for upright
tablets already existed, but only behind the hidden "mobile" preview (`sl-pv-mobile`). The change makes that rule apply
to every upright tablet (700-1100 px wide, taller than wide), at 60 % of the screen's height (it was 56 % in the
preview). The touch-screen cap (never taller than the screen minus 56 px) still applies. The world then fits the taller
box, as on an upright phone: the map opens on the Atlantic and Asia is a drag away.

| | before | after |
|---|---|---|
| 768x1024 | 726x363 | 726x614 |
| 834x1194 | 792x396 | 792x716 |
| 1024x1366 | 982x491 | 982x820 |
| phones, computers, 844x390 | unchanged | unchanged (390x844 356x445, 1366x900 1278x639, 844x390 802x334) |

Evidence: `map-ipad-768x1024.jpg`, `map-ipad-834x1194.jpg`, `map-ipad-1024x1366.jpg`. The zoom buttons stay in the corner
and the hint stays at the bottom left; the test checks both are inside the map and do not overlap.

## 3. Small text (M18-TYPE)

All in the new `<style id="sl-polish2-css">` block, except the About snakes rules, which are in `about-snakes/about-snakes.css`.

| Text | before | after |
|---|---|---|
| Map toolbar words (Filters, Places, Near me, Bookmarks, Layers, 3D map, Full screen), phones | 9.5 px at 320-360, 10 px at 390-430 | 11.5 px. Under a 420 px toolbar the seven tools form a tidy 4 + 3 grid (46 px tall each). Before, they were squeezed into one row, and at 320 px "Full screen" sat alone on a second row. |
| Map hint "Drag to explore..." with the toolbar | 10 px, cut with "..." | 11.5 px, may wrap to 2 lines |
| Country list "species" | 10.5 px | 11.5 px |
| "Coming soon" badge (header card / Plus card), "Soon" chip | 9.5 / 10.5 px | 11.5 px |
| About snakes: hero photo credit (phones), family-card credits | 10.5 px | 11.5 px (a licence such as "CC BY-SA 4.0" never breaks across lines) |

Evidence: `map-toolbar-320-430.jpg` (320/360/390/430 from top to bottom, before left), `type-plus-390.jpg`,
`type-about-hero-390.jpg`, `type-about-cr-390.jpg`.

What remains small and was not in scope: the tab counters (10.5 px), the achievement toast's small tag, the compact map
legend (9.5 px), and the countdown's "Days/Hours" (10 px, set by the mobile pass). The homepage hero photo credit is
7.9 px on phones (0.72em of an 11 px line). It is on the opening photo and was not part of this list; it should be
looked at next.

## 4. Home row "Snakes seen / Achievements / Share my sightings" on phones

Under 440 px wide:
- The count becomes a small stat: "SEEN" (11.5 px, uppercase) over "0 of 4,098". "Snakes " is in its own span, hidden
  on phones; computers still read "Snakes seen 0 of 4,098".
- Achievements keeps its full word.
- Share my sightings shows "Share". Under 350 px it shows only its icon, 42x42.
- The button keeps `aria-label="Share my sightings"`.
- Both buttons are 42 px tall (44 px where the touch-target rule applies). Everything is one row at 320, 360, 390 and 430.

Changed: the markup of `#sl-achrow .sl-seen` (one extra span) and the Share button's inner HTML (two spans plus
aria-label) in the "Share my sightings" script. Evidence: `home-seen-row-320-430.jpg`.

## 5. Phone loading performance (M18-PERF): measured, not fixed

Method: `tools/perf/measure.js` (an extended copy that also reads Chrome's Performance metrics and resource timing).
Phone profile: 390x844 DPR 3, 4x CPU slowdown, slow 4G (1.6 Mbps, 150 ms). Returning visitor, outside sites blocked,
gzip like GitHub Pages (`tools/perf/ghserve.js`), median of 3 runs, v7.10 `index.html`. Machine load average was about 2-3.

| v7.10 | phone (slow 4G, 4x CPU) | desktop |
|---|---|---|
| FCP | 2372 ms | 324 ms |
| LCP | 8252 ms (the hero photo, `*-1920.webp`) | 624 ms |
| CLS | 0.000 | 0.002 |
| TBT (until usable) | 18564 ms | 895 ms |
| usable (opening over, cards drawn) | 33050 ms | 3440 ms |
| JS executed (Chrome ScriptDuration) | 7342 ms | 1830 ms |
| Style recalculation | 26669 ms | 560 ms |
| bytes / requests | 6.37 MB / 121 | 6.10 MB / 120 |
| images | 85 (4.0 MB) | 85 (3.7 MB) |

What the traces show (`trace` of a first load at 4x CPU):
- **Style recalculation is the biggest cost, not JavaScript.** There are 304 recalculations totalling about 17.7 s, and
  the largest 25 are full-page ones (about 7,800 elements, 0.4-0.8 s each). The page keeps all ~4,200 species cards
  in the DOM. Runtime style changes make the browser re-check rules on every card: there were 4,273 "related style
  rule" recalculations of `div.card` in one load. Each forced read during loading then pays for a whole-page restyle.
  The scripts that force those reads are the layers menu (`covers`/`openLayers`), the bottom bar (`fits`), the logo
  placement, the select enhancer, the Christmas logo, the map's `flatBox` and the country panel.
- **Images:** 60 card sprite sheets (2.9 MB) load at about 3 s for the first page of cards, which on a phone is below
  the opening photo. The 8 opening-wall photos (618 KB) load at 200 ms beside the hero.
- CLS is already about 0. The hero is already preloaded with `fetchpriority=high`. Every external script is deferred or
  loaded on demand.

What I tried: I moved the select enhancer's stylesheet to load time, so that adding it would not restyle every card. A
re-trace showed the same 4,273 card recalculations: the cost is forced by the reads, not by that sheet. So the change
was **reverted**, and no performance change ships in this branch. A real fix is design work, not a low-risk tweak: keep
far cards out of the DOM, stop runtime stylesheet rewrites that touch `.card`, and batch the reads of the scripts above
after the opening. Lazy-loading the card sprite sheets on phones would save about 2.9 MB of early downloads. It needs
care in the card photo code. Next steps are in the checklist row.

## Tests (built index.html, port 9422, one at a time)

See the final report for the full list with results. `tests/polish2-p18.js` (new) covers the map at 10 sizes, the toolbar
words and grid, the badges, the home row at 6 widths, and the Cabin's boughs, sofa, bauble sizes and page errors.

Results on this branch:

| Test | Result |
|---|---|
| polish2-p18 (new) | 138 passed, 0 failed |
| cabinart-p18, cabin-3d, cabin-v698 | all passed |
| cabinux-p18 | all passed on a re-run (the first run failed "Corn Snake can be found on the screen" twice; it passed on base and on the re-run, so it is a timing problem) |
| mobile-p18 / mobile | 221 / 73 passed, 0 failed |
| map-v704, mapsight-p17, map-v678, map-see-area, map-sightings, map-borders, map-place-species, first-photo-and-map-arrow (122) | all passed |
| map-v668-toolbar, map-bookmarks, map-3d-mode, map-g19-g21 | all passed after updating the tests (see below) |
| map-h5-redesign | 1 failed: "desktop: four groups in order". The same check fails on base v7.10, so it was already failing |
| map-v679 | 5 failed. The same 5 fail on base, so they were already failing |
| map-clusters | 2 failed ("preview: panel docked", "1 / 2 photo counter"). Both also fail on base, so they were already failing |

Tests changed because of the phone toolbar's two-row 4+3 grid (the layout is intentional, so these are not app bugs):
- map-v668-toolbar and map-h5-redesign: the toolbar can now be up to 165 px tall at 440 px or narrower (it was 112).
- map-3d-mode: on a phone the 3D button can be up to 120 px wide, because the tools now share a 4-per-row grid.
- map-bookmarks: the test now reads the map's top after it scrolls the toolbar row. The toolbar still ends above the map
  (105 vs 111 px).
- map-g19-g21: the map now starts 53 px lower on a phone. That put the tap point under the bottom tab bar, so the tap
  went to the tab bar instead. The test now scrolls the map into view when the point is covered.
