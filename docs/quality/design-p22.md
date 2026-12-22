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
