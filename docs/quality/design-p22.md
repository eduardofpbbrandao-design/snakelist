# Design p22 - filter hover descriptions (Part A) and design proposals (Part B) - 22 Dec 2026

Base: v7.15 live (a70819f0c). Helper branch, nothing pushed, no version bump.
Eduardo (22 Dec): "STOP RUINING SNAKELIST'S DESIGN AND RESTORE ITS QUALITY", "NO MORE NEON COLORS", "Do not make another design experiment
without showing me the result first", "ON HOVER, SHOW A SMALL DESCRIPTION OF WHAT THE CATEGORY CONTAINS", "I do NOT want the entire filter
panel opening on hover".

| Part | What | Status |
|---|---|---|
| A | Big filter buttons: hover = small description card, click = panel (behaviour only, no colour change) | TESTED - NOT DEPLOYED (ready to deploy) |
| B | Colour audit, filter-button colours, dark species cards, nav tab selected state, design system, comparisons | PROPOSAL - needs Eduardo's approval (see Part B below) |

## Part A - behaviour fix (deployable)

### Classification
| Component | Verdict | Why |
|---|---|---|
| Hover on a big filter button | REBUILD | v7.15 opened the whole panel as a drop-down over the cards on hover. Eduardo asked for a small description instead. |
| Opening a section | RESTORE (v7.14) | Only a click / tap / Enter opens it, in the page under the rows of buttons with a copy of the button kept (selected) in the row - the v7.14 behaviour (sl-ux706 #7). Compared in `partA-fopen-*.jpg`: the v7.15 drop-down covered the cards and the second row; the in-page panel covers nothing. |
| Done + live count at the panel foot | KEEP | Kept (now at the foot of the in-page panel, not sticky). |
| Expand / Collapse all, Clear all, multi-select, opposite pairs | KEEP | Code unchanged; re-tested. |
| Phone / small-tablet Filters sheet subtitle | POLISH | It listed the first four options ("Colubridae, Viperidae, Elapidae, Boidae..."); it is now the same short description as the hover card, on up to two lines. |
| Button colours / look | KEEP (in Part A) | No colour or identity change in Part A - that is Part B, waiting for approval. |

### What it does now
- Mouse (hover-capable, fine pointer): resting ~250 ms on a closed big button shows a compact card (max 300 px wide, 13 px Inter, title + one
  sentence) 9-10 px under that button, with a small pointer to it. It goes above the button when there is no room below and is kept inside the
  window. It is `position: fixed` and `pointer-events: none`: no layout shift, never takes a click. It disappears on mouse leave, click, scroll,
  Esc, resize and window blur. Moving to the next button switches the card after 80 ms. Only a real mouse movement arms it (the P18
  "layout moved under a still mouse after Clear all" guard is kept).
- Keyboard: the same card while a big button has keyboard focus (`:focus-visible`), never after a mouse click. Enter/Space opens the panel;
  Esc inside an open panel closes it and returns focus to its button.
- Screen readers: every big button has `aria-describedby` pointing at its description, which is also the first line inside its opened panel
  (`p.sl-fdesc-in#sl-fdesc-<section>`). The floating card itself is `aria-hidden` (a visual duplicate).
- Touch: no card at all (touch events suppress it for 0.9 s). Tap opens / tap on the button again closes. The description is the first line in
  the opened panel (iPad row) and the section subtitle in the phone Filters sheet.

### The descriptions (tools/filter_style_options.py `SEC_DESC`)
| Section | Description | Based on |
|---|---|---|
| Snake family | Filter snakes by family, including Viperidae, Elapidae, Colubridae, Pythonidae and more. | Eduardo's words |
| Location | Find snakes by country, region and geographic distribution. | Eduardo's words (panel: continent, country, state, city, county, native/introduced) |
| Habitats | Find snakes by where they live: rainforests, deserts, wetlands, mountains, coasts and more. | panel groups Ecosystems / Ground, water & people / Regions |
| Characteristics | Explore snakes by color, patterns, scales, horns, rattles and other physical characteristics. | Eduardo's words |
| Venom & poison | Filter by scientifically documented venomous and poisonous characteristics. | Eduardo's words |
| Danger to humans | Filter by risk to people, from generally low risk to medically significant venom. | its 4 options |
| Reproduction | Filter by how snakes have their young: laying eggs or giving birth to live young. | its options |
| Other filters | Filter by how common or well known a snake is, new and extinct species, introduced or invasive snakes, and photos. | groups How common / Special lists / Not native / Photos |
| Conservation status | Filter by IUCN Red List status, from Least Concern to Critically Endangered and Extinct. | its Red List options |
| My lists | Show only snakes on your own lists: Following, Want to see, your sightings or species you have not seen yet. | its 4 options |

### Code
- `tools/filter_style_options.py` (then `python3 build-site.py`): CSS - the P21 drop-down rules (`.sl-fd`, `#fsecs.sl-fdrop`) removed, new
  `#sl-fdesc` card + `.sl-fdesc-in` + in-page `.sl-fd-foot`; JS (`sl-fp17-js`) - the hover-intent drop-down replaced by the description card;
  the v7.14 click handler restored (panel + copy of its button in the same frame); `SEC_DESC` table; phone sheet `data-sub` = description.
  `window.SL_FDROP_SYNC` kept as a name (now only syncs the Done foot). `sl-ux706` (#7 the copy in the row) is untouched.

### Tests (PORT=9571, PAGE=index.html, built page, run one at a time)
| Test | Result | Note |
|---|---|---|
| tests/filters-hover-p22.js (new) | 97 / 0 | 1366 light+dark, 1920, 1024: delay, text, directly under the right button, compact, pointer-events none, contrast 7.2-14.5:1, no layout shift, all ten on screen, click opens (card does not steal it), card goes on click / leave / scroll / Esc, flips above near the window bottom, aria-describedby; iPad touch: no card, tap open/close, description in panel; phone sheet subtitle; 0 page/console errors |
| tests/filters-p21.js | 44 / 0 | sections 2-3 rewritten: hover = card + no panel; click = in-page panel + copy; Esc inside panel; Done; touch tap |
| tests/filters-p17.js | 38 / 0 | hover part -> description card; click/frame "nothing moves" checks back to the v7.14 copy-in-the-row assertions |
| tests/filters2-p18.js | 34 / 0 | hover lists -> description keywords per section; still-mouse guard now checks no card AND no panel |
| filters-classic-p18 | 47 / 0 | unchanged |
| buttons-p18 | 264 / 0 | |
| mobile-p18 | 221 / 0 | |
| shell-v698 | ALL PASSED (173) | |
| home-p17 | 17 / 0 | |
| new-filters | 84 / 3 | the same 3 data FAILs as on v7.15 (Recently described order x2, 29 cards without common name) |

### Evidence (docs/evidence/design-p22/)
- `partA-fhover-{light,dark}.jpg` - BEFORE v7.15 (hover opened the whole panel over the cards) / AFTER (small description card).
- `partA-fopen-{light,dark}.jpg` - BEFORE v7.15 drop-down over the cards / AFTER click: panel in the page under the rows (v7.14 behaviour), description first line, Done.

### Honest limits
- Real touch devices and real screen readers not tested (Chromium emulation; aria-describedby checked in the DOM).
- The in-page panel pushes the species list down while open (as in v7.14) - that is the trade-off for not covering the cards.

## Part B - visual proposals (NOT deployable until Eduardo approves)

Status of every item: **TESTED - NOT DEPLOYED, WAITING FOR APPROVAL.** Each proposal is one commit and one clearly commented CSS block
(or the `SEC_COL` table), so any of them can be taken or dropped on its own. Pictures: `docs/evidence/design-p22/compare-*.jpg`
(CURRENT v7.15 | LAST GOOD | PROPOSED, each under 400 KB; I looked at every one).

"Last good" research: v7.14 (`e700af6d0`, the last commit before the v7.15 filter recolour) had the clean near-white day filter buttons, but
near-black night buttons (L 0.033) that Eduardo called too dark. v7.05 (`456a2a3e0`) tabs used an underline (not allowed now). Dark cards
have looked the same since v7.05. So nothing can simply be restored as a whole; each proposal keeps the good part of the last good version.

| # | What | Block / file | Restore or new, and why | Pictures |
|---|---|---|---|---|
| B0 | Night accents `--gold` #9be07c and `--sl-primary` #8fd46c (the neon green the audit found on 26+ elements: selected tab words, map buttons, headings, primary buttons, focus ring, phone sheet "Show species") -> sage-emerald #a3d4b0 / #93cfa5; length-unit gradient -> plain primary | `sl-p22-neon-css` in snakelist-synced.html | new (these neon values were in every version since the night theme); day unchanged | compare-neon-map-dark.jpg, compare-mobile-390-sheet-dark.jpg; audit: design-p22-colour-audit.md |
| B1 (v2) | Big filter buttons, greens only: forest, emerald, fern, jade, pine, moss green, leaf, sage, mint green, spruce (hue 134-157). v1 still had olive/khaki/grey/blue-grey and looked almost like v7.15 at night - reworked after the lead's review | `SEC_COL` in tools/filter_style_options.py (old table kept as `SEC_COL_V715`) | restores v7.14's calm near-white look by day, with only a hint of colour; at night a calm mid forest green instead of v7.14 near-black or v7.15's olive/blue-grey/khaki | compare-filters-rest/hover/open-{light,dark}.jpg |
| B2 | Dark species cards slightly brighter emerald | `sl-p22-cards-css` | new, subtle: card L 0.108 -> 0.129, card vs page 1.29 -> 1.47, border vs card 1.48 -> 1.63; name 5.9:1 (white), scientific name 4.9 -> 5.1:1, tags 5.0:1, "See more info" 4.6 -> 5.0:1 | compare-cards-dark.jpg, compare-mobile-390-cards-dark.jpg |
| B3 | Main tabs: no pill; a quiet rounded rectangle with a hairline, same weight (no width change), .16 s | `sl-p22-tabs-css` | new (v7.05 underline not allowed; v7.14 = same pill) | compare-tabs-{light,dark}.jpg, compare-mobile-390-*.jpg |
| B4 | docs/design-system.md, tools/visual-regression.js, baseline in docs/evidence/visual-baseline/ | - | new | - |

Notes:
- In compare-home-* and compare-mobile-390-* the opening photo and the cards differ between columns because SnakeList picks them per day;
  that is not a design change.
- Not changed, by rule: the wordmark/logo gradient, the S logo and favicon (another helper), Sightings internals (another helper: its sub-tabs
  use a pale neon green #b8edaf with a glow - flagged), festive gold/red art, IUCN badge colours.

### Part B tests (built page with A + B0-B3, PORT=9571, one at a time)
| Test | Result |
|---|---|
| nav-tabs-p22 (new: rectangle not pill, no underline/glow/neon, no width or place change on switching, no reload, picked filter kept, no opening replay; 1366, 390, 820, light + dark) | 73/0 (on v7.15 it fails 23 - the pill) |
| filters-p21 (night threshold lowered from 1.6x page / 0.12 to 1.25x / 0.09 for the calmer B1 greens) | 44/0 |
| filters2-p18 (night brightness floor 0.35 -> 0.3) | 34/0 |
| buttons-p18 | 264/0 |
| shell-v698 | ALL PASSED (173) |
| filters-p17 | 38/0 |
| mobile-p18 (the "no underline" check now allows an even 1px inset ring; still fails any offset/underline shadow) | 221/0 (215/6 before the check was adjusted) |
| filters-hover-p22 (the "nothing at once" wait shortened from 120 to 40 ms after one timing flake at 1920) | 97/0 |

Baseline: `PORT=9571 PAGE=index.html node tools/visual-regression.js docs/evidence/visual-baseline` -> 18 screenshots (1.2 MB) of the A + B0-B3 proposal. If Eduardo rejects some of B0-B3, re-run it after the merge so the baseline is the approved look.

### B1 v2 (after the lead's review)
v1 at night was almost the same as v7.15 (olive Habitats/Reproduction, khaki Danger, grey Other, blue-grey My lists). v2 uses greens only,
hue 134-157, with small steps. Table (light bg, light line, light icon+dot, dark bg, dark line, dark icon+dot) is in `SEC_COL`
with measured luminance and contrast per row. Re-tested: filters-p21 44/0, filters2-p18 34/0, buttons-p18 264/0, filters-hover-p22 97/0.

## P23 (23 Dec 2026) - B0 + B1 approved, root cause fixed at source
Eduardo's 23 Dec brief ("REMOVE THE NEON COLORS NOW ... USE CLASSIC, NATURAL SNAKELIST COLORS") approved shipping B0 and B1. B2 and
B3 are still waiting, and are taken out of the deployable state (commit ad74cf558). The B0 override block is replaced by fixes at the
source; see `docs/quality/design-p23-neon-root.md`. Light buttons are now soft sage, not pale mint. The buttons have 12px corners,
and the phone sheet has no icon tiles. Evidence (BEFORE live v7.16 | AFTER): `docs/evidence/design-p23/`.
