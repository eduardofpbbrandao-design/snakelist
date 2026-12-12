# Filters v7.05: three colour + layout design options (preview only, NOT applied for visitors)

Status: **TESTED - NOT DEPLOYED** (preview only; Eduardo chooses the direction first: "Let me choose the design direction before applying it globally. Do not automatically deploy.")

## How to view the options (on any build of this branch, e.g. a local server or the lead's test build)
| What | URL | Notes |
|---|---|---|
| Option A - Premium Nature | `index.html?filterstyle=a` | remembered on that device (localStorage `sl-filterstyle`) |
| Option B - Modern Wildlife | `index.html?filterstyle=b` | |
| Option C - Elegant Colorful | `index.html?filterstyle=c` | |
| Back to the normal look | `index.html?filterstyle=off` | removes the remembered choice |

Without the parameter (and without `sl-filterstyle` in localStorage) **nothing changes**: every new rule is scoped by `html[data-sl-fstyle]`, which only the tiny `sl-fstyle-early` script sets. Dark mode = the site's own theme switch (`snakelist.theme` = dark).

Comparison sheets (Current | A | B | C, same selection: Asia, Lives in trees, Venomous, Has photo, Critically Endangered):
- `docs/evidence/filters-v705/compare-desktop-1366-light.jpg`, `compare-desktop-1366-dark.jpg` (Characteristics + Other filters + Conservation open)
- `docs/evidence/filters-v705/compare-phone-390-light.jpg`, `compare-phone-390-dark.jpg` (Filters sheet: Characteristics, Other filters, Conservation)

Per option (and the current look, `current-*`): `<option>-desktop1366-{light,dark}-characteristics-other-conservation.jpg`, `<option>-desktop1366-{light,dark}-family-location-habitats-lists.jpg`, `<option>-phone390-{light,dark}.jpg` (8 sheet states), `<option>-tablet768-light.jpg`.
Note: the Red List statuses in every screenshot come from a **mocked** iNaturalist answer (as in `tests/new-filters.js`), so the conservation counts in the pictures (e.g. "CR 6") are not real Red List numbers.

## Classification of the current filter UI (inspected at 1366, 768, 390, 320; light + dark)
| Part | Verdict | Reason |
|---|---|---|
| Filters button + bottom sheet on phones/tablets (v6.98) | KEEP | Works well (open/close, search, Clear all, Show N). Options only restyle inside it. |
| Section accordion rows in the sheet | POLISH | Plain text rows; options add a small coloured icon tile per section and a coloured "N selected" badge. |
| Desktop section pills + panels | POLISH | Same structure kept; icon tile + coloured badge added. Current "N selected" badge is dark text on dark green (hard to read, see current-desktop shots). |
| Text filter buttons (Characteristics, Other, Conservation, My lists, Native/Introduced) | REDESIGN | Every one is the same cream pill; selected = the same emerald + a ✓ tick (Eduardo: never a tick); counts in a monospace font that fights the label; desktop height 29 px at 768 px (iPad) - too small to tap. |
| Conservation status colours | REBUILD (selected state) | Picked Critically Endangered turns cheerful emerald with a tick - the opposite of the meaning. Dots already use the IUCN colours (kept). |
| "Other filters": 12 unrelated chips in one wall | SIMPLIFY | Grouped under 5 small headings (How common, Special lists, Danger to people, Not native, Photos). |
| Characteristics venom/hunting row | SIMPLIFY | Two headings: Venom, Hunting. |
| Habitats (22 photo buttons) | POLISH | Three headings (Ecosystems / Ground, water & people / Regions); 2-column tidy grid on phones and tablets instead of a ragged wall. |
| Photo buttons (types, continents, habitats, photo families) | KEEP the photos, POLISH the states | Photos stay (Eduardo likes them). A slightly darker even veil for legible white text; picked = the button's own colour washed over the photo (no tick, no extra border). |
| Long help text under Other filters (`.nf-help`) | POLISH | Stays visible (Eduardo asked; tested), now a quiet note box. |
| Active-filter pills above the list | POLISH | Calm accent per option; unchanged behaviour. |
| Length unit switch (cm / m / ft+in), country/state/city boxes | KEEP (not touched) | Not filter buttons; listed below as a site-wide colour issue. |
| Filter logic, data, counts, ids, handlers | KEEP | Not changed (counts identical, below). |

## The three options (all share the improved layout; colours and button shape differ)
- **A - Premium Nature.** Cream buttons with a hairline border in the button's own colour and a small colour dot; picked = a deep solid fill (forest, emerald, sage, teal, olive, amber, terracotta, lake blue, rose, heather, stone). Radius 10 px. Calmest, most "field guide".
- **B - Modern Wildlife.** Softly tinted pills with coloured words (ocean, sky, purple, coral, gold, green, teal, rose, olive, slate); picked = vivid solid fill with a soft coloured glow (a shadow, not a border). Most colourful and clearly the most distinctive per option.
- **C - Elegant Colorful.** Soft coloured surfaces with a 3 px accent edge on the left (emerald, sage, teal, ocean, sky, lavender, plum, amber, terracotta, coral, rose, olive, slate); picked = solid fill keeping a deeper edge. Radius 8 px.

Shared in all three:
- Button anatomy: 36 px tall on computers, 40 px in the Filters sheet (≥ 40 px touch targets, also at 768 px where today's buttons are 29 px), labels vertically centred (measured: worst offset 0.09 px at 1366, 0.91 px at 390), Inter 13.5/14 px, count in the same font at 11.5 px and a quieter colour (tabular numbers, no monospace).
- States: default, hover (lift 1 px + stronger tint, only on devices that can hover), pressed (scale .97), picked (solid fill + bold 700 + count in the same colour), picked + hover, keyboard focus (2.5 px blue outline, offset 2 px, `:focus-visible` only - no ring after a mouse click or tap), "nothing here right now" (`.sl-chip-zero`, 50 % opacity, still works), Red List loading (`.nf-wait`, 50 %).
- **No tick:** `::before` content is removed on every filter button; only the round colour dots (IUCN, Black/Green/Red) are drawn, and they turn into a plain dot in the text colour when picked. Checked in the browser: no ✓ in content, `::before` or `::after` of any picked button in all 6 runs.
- Conservation: dots keep the exact IUCN colours used by the map and species pages (#60c659 LC, #b8cf1c NT, #f2d40a VU, #fc7f3f EN, #d81e05 CR, #542344 EW, #1b1b1b EX, greys DD/NE); a picked status is filled with a deeper version of its own IUCN hue (CR deep red #b3200d, LC green #2e7d32 ...). Never emerald on CR, never red on LC.
- Venomous / Dangerous to people use warm caution hues (terracotta / coral / rose), never a harsh alarm red; Non-venomous / Low risk use greens.

## Colour of every filter option (chosen by hand; source of truth: `tools/filter_style_options.py`, tables MAP / FAM / HAB / CONS)
Families are coloured by lineage (one colour per natural group, not a rainbow of 32); habitat Regions use the colour of their continent button, so Asia is rose everywhere.

| Filter option | A Premium Nature | B Modern Wildlife | C Elegant Colorful |
|---|---|---|---|
| Venomous | terracotta | coral | coral |
| Non-venomous | emerald | green | emerald |
| Constrictor | teal | ocean | ocean |
| Non-constrictor | lake | sky | sky |
| Snake eater | heather | purple | lavender |
| any other characteristic (search results) | sage | teal | teal |
| Black | stone | slate | slate |
| Green | forest | green | emerald |
| Red | rose | rose | rose |
| Striped | olive | gold | amber |
| Banded | amber | olive | olive |
| Rattle | terracotta | coral | terracotta |
| Horned | heather | purple | plum |
| Keeled | teal | teal | teal |
| Tree | forest | green | sage |
| popular | amber | gold | amber |
| common | sage | green | sage |
| uncommon | lake | sky | sky |
| rare | heather | purple | lavender |
| exotic | teal | teal | teal |
| invasive | terracotta | coral | terracotta |
| newsp | emerald | emerald | emerald |
| hasphoto | lake | ocean | ocean |
| nophoto | stone | slate | slate |
| extinct | stone | slate | plum |
| harmful | rose | rose | coral |
| harmless | forest | green | emerald |
| native | forest | green | emerald |
| introduced | amber | gold | amber |
| My lists: follow | lake | ocean | ocean |
| My lists: wish | amber | gold | amber |
| My lists: seen | emerald | green | emerald |
| My lists: notseen | stone | slate | slate |
| Boa | terracotta | coral | terracotta |
| Colubrid | forest | green | emerald |
| Elapid | amber | gold | amber |
| Python | olive | olive | olive |
| Viper | rose | rose | rose |
| Other | lake | ocean | ocean |
| Africa | amber | gold | amber |
| Asia | rose | rose | rose |
| Europe | lake | ocean | ocean |
| North America | teal | teal | teal |
| Oceania | terracotta | sky | sky |
| South America | emerald | green | emerald |
| Families: Acrochord, Atractaspid, Colubr, Dipsad, Elap, Homalops, Lamprophi, Pare, Prosymn, Psammophi, Pseudaspid, Pseudoxyrhophi, Viper, Xenoderm | teal | teal | teal |
| Families: Anili, Anomochil, Bo, Bolyeri, Cylindrophi, Loxocem, Python, Tropidophi, Uropelt, Xenopelt, Xenophidi | olive | olive | olive |
| Families: Anomalepid, Gerrhopil, Leptotyphlop, Typhlop, Xenotyphlop | amber | gold | amber |
| Families: Dinilysi, Lapparentophi, Madtsoi, Nigerophi, Palaeophi, Parviraptor, Simoliophi | stone | slate | plum |
| Habitat: Rainforests (+ its sub-habitats) | emerald | green | emerald |
| Habitat: Forests & woodlands (+ its sub-habitats) | forest | emerald | sage |
| Habitat: Savannas & grasslands (+ its sub-habitats) | amber | gold | amber |
| Habitat: Shrublands & heath (+ its sub-habitats) | olive | olive | olive |
| Habitat: Deserts & dunes (+ its sub-habitats) | terracotta | coral | terracotta |
| Habitat: Mountains & rocks (+ its sub-habitats) | stone | slate | slate |
| Habitat: Underground & forest floor (+ its sub-habitats) | amber | gold | plum |
| Habitat: Wetlands & swamps (+ its sub-habitats) | teal | teal | teal |
| Habitat: Rivers & lakes (+ its sub-habitats) | lake | ocean | ocean |
| Habitat: Coasts & sea (+ its sub-habitats) | lake | sky | sky |
| Habitat: Around people (+ its sub-habitats) | heather | purple | lavender |
| Habitat: Madagascar (+ its sub-habitats) | amber | gold | amber |
| Habitat: Africa (+ its sub-habitats) | amber | gold | amber |
| Habitat: Borneo (+ its sub-habitats) | rose | rose | rose |
| Habitat: South & Southeast Asia (+ its sub-habitats) | rose | rose | rose |
| Habitat: East & Central Asia (+ its sub-habitats) | rose | rose | rose |
| Habitat: South America (+ its sub-habitats) | emerald | green | emerald |
| Habitat: New Guinea & Australia (+ its sub-habitats) | terracotta | sky | sky |
| Habitat: North America (+ its sub-habitats) | teal | teal | teal |
| Habitat: Central America & Caribbean (+ its sub-habitats) | teal | teal | teal |
| Habitat: Europe & Mediterranean (+ its sub-habitats) | lake | ocean | ocean |
| Habitat: Middle East (+ its sub-habitats) | amber | gold | amber |

| Conservation (all options) | picked fill, light | picked fill, dark | dot (unchanged IUCN colour) |
|---|---|---|---|
| LC | #2e7d32 | #7fd38a | #60c659 |
| NT | #5f7a00 | #c8de5a | #b8cf1c |
| VU | #8a6d00 | #f2d43a | #f2d40a |
| EN | #b4501c | #fca06e | #fc7f3f |
| CR | #b3200d | #ff9a8a | #d81e05 |
| EW | #6b2f5a | #d9a0c8 | #542344 |
| EX | #2b2b2b | #c2c6ca | #1b1b1b |
| DD | #5f6160 | #cfd1c9 | #b9b9ad |
| NONE | #5f6160 | #cfd1c9 | #9aa39b |

| Palette | light solid (white text) | dark solid (dark text) |
|---|---|---|
| A forest | #1f5c40 | #8fd4ab |
| A emerald | #047857 | #62d6a8 |
| A sage | #4a6b59 | #b0cdb9 |
| A teal | #0e6a6a | #7fd3cf |
| A olive | #56631c | #c9d483 |
| A amber | #8a5300 | #f2c467 |
| A terracotta | #a2442a | #f4ab8c |
| A lake | #2c5d78 | #9fc9e0 |
| A rose | #8e3d55 | #eeabbf |
| A heather | #5d5185 | #c3b8ea |
| A stone | #585c55 | #c7c9c0 |
| B ocean | #1f5fbf | #93bcff |
| B sky | #076c9f | #80cdf5 |
| B purple | #6b40c2 | #c7adff |
| B coral | #bd3e2d | #ffab99 |
| B gold | #8f5d00 | #ffd273 |
| B green | #11793c | #74e2a0 |
| B teal | #0a7279 | #6fdbe1 |
| B rose | #b02f69 | #ffa3cc |
| B olive | #5a6c12 | #d0e47f |
| B slate | #4a5568 | #c8ced9 |
| B emerald | #047857 | #62d6a8 |
| C emerald | #0f765a | #7fdcb8 |
| C sage | #55765f | #b8d4c0 |
| C teal | #11726f | #8edbd6 |
| C ocean | #2b5f9e | #a6c6f0 |
| C sky | #1a6b98 | #99d0ee |
| C lavender | #6a59a3 | #cbbff0 |
| C plum | #7d4a86 | #dfb6e6 |
| C amber | #8a5c0c | #f0c77a |
| C terracotta | #a24d36 | #f2b39c |
| C coral | #ae4444 | #f6b0aa |
| C rose | #a3436a | #f0b0c9 |
| C olive | #5f6b22 | #d2db92 |
| C slate | #546069 | #c9d0d6 |

## Recommendation: **Option B - Modern Wildlife** (with A as the safe fallback)
- **Usability:** B is the only option where every button is recognisable by colour at a glance *and* the picked one jumps out (tinted pill → vivid solid with a soft glow). In A the unpicked buttons are nearly all cream, so the variety is only in a 7 px dot; in C the accent edge reads well up close but the 3 px edge on a rounded corner looks like a bracket at small sizes.
- **Harmony:** B's 11 hues share one lightness/saturation band (all light solids give white text 5.4-7.5:1, all dark solids give dark text 9-13:1), so the screen looks coordinated, not a rainbow. It also reads best in dark mode (coloured words on deep-forest pills) - A and C in dark mode are mostly dark tiles.
- **Accessibility:** all three pass WCAG AA in every state (table below); B's picked state differs from unpicked in fill, text colour, weight *and* lightness, not only hue.
- **Risk:** A is closest to today's calm look; choose A if Eduardo finds B too colourful. C is the most "boutique" but the weakest on phones.

## Tests and measurements (all on the built `index.html`, port 9222)
| Check | Result |
|---|---|
| WCAG contrast, every variant x state (default, hover, picked, picked+hover; label and count) computed in the browser from the computed colours (canvas-resolved, backgrounds composited), 36 representative buttons covering every colour of every option: A light/dark, B light/dark, C light/dark at 1366, B light at 390 | **0 failures** after fixes. Lowest label ratio: A 4.92 / 8.92, B 4.92 / 5.54, C 4.92 / 7.89 (light / dark); 4.92 = picked Vulnerable (IUCN gold-brown fill, white text). First runs found 125 dark-mode failures (counts on picked buttons, hover tints) and 7 light ones (counts at 86 % opacity) - fixed (counts full colour, darker dark base, gentler dark hover). |
| White text on photo buttons (measured from pixels: text hidden, 90th-percentile brightest background pixel behind the label) 34 photo buttons, unpicked and picked | worst 4.14:1 before the last veil change (Elapid), median 10.4:1; veil raised from .46 to .52 to bring the worst above 4.5 (plus the existing 1-2 px text shadow). Picked: worst 4.94:1. |
| Keyboard focus | Tab onto a chip: `:focus-visible` true, 2 px blue outline (#0b5cad light, #8cc4ff dark), 6.3:1 / 3.6:1 against the panel (≥ 3:1 needed). Mouse clicks / taps show no ring. |
| No checkmark | 0 ticks in content, `::before`, `::after` of picked buttons, all options and themes. |
| Labels centred | worst vertical offset of the label box vs the button box: 0.09 px (1366), 0.91 px (390). |
| Touch targets | 40 px minimum for every filter button in the sheet at 320, 390 and 768 (photo tiles 46 px). Current look at 768: 29 px. |
| Horizontal scroll | none at 320 (page and sheet `scrollWidth` = 320 in every section) and 768, for current, A, B, C. |
| Filter counts unchanged | 10 combinations, run with no option and with A, B, C: identical - base 4,273; Venomous 1,428; Dangerous to people 888; Non-venomous + Common 343; Extinct 175; Viper + Asia 173; Constrictor + Rare 135; CR 6 (mocked Red List); Has photo + Not seen 1,780; Wetlands & swamps 359 (same numbers as v6.98 shell.md). |
| `PAGE=index.html tests/new-filters.js` (no option) | 87 passed, 0 failed |
| `tests/shell-v698.js` | ALL PASSED (173) |
| `tests/map-v668-toolbar.js` | ALL PASSED (45) |
| `tests/mobile.js` | first run 72 / 1 ("an hour later: the opening plays as usual" - opening code, not touched here); rerun ALL PASSED (73). A run on the unchanged v7.04 `index.html` crashed on an unrelated click timeout, so the first failure looks flaky. |
| Console errors | none (page errors 0 in every screenshot / contrast run). |
| new-filters with `?filterstyle=` | the test has no URL option, so the count script above is the check for the options. |

## Group headings (only while an option is on)
`sl-fstyle-js` wraps chips into `div.slx-grp role="group" aria-label=...` inside the same `.chip-row` (Other filters, Characteristics) and inserts `span.slx-hg` headings before the first Ecosystem / Ground & water / Region habitat button (habitat buttons are not moved: code selects `.hab-sec > .chip-row > .chip`). Chip ids, classes, handlers and order inside a group are unchanged; the filter search hides the headings while it is filtering.

## Other colour problems seen across the site (not changed here - input for the next step)
1. **Light page background is a strong mint green** (#d6e7c9) behind everything - white panels look greenish and every green accent loses contrast (`current-desktop1366-light-*`).
2. **Dark mode is mid-green, not dark** - panels ~#24603f with bright mint borders; dark-mode text sits on green, not on a calm dark surface (`current-desktop1366-dark-*`, `compare-desktop-1366-dark.jpg`).
3. **"N selected" badges** in the current look: dark text on dark green in light mode (unreadable at a glance; see `current-desktop1366-light-characteristics-other-conservation.jpg`).
4. **Length unit switch (cm / m / ft+in)** uses a bright off-palette green (#5cb85c-like) unlike every other control.
5. **Primary "Show N species" button** is a muted mid green in light mode and lime in dark mode; the scroll-to-top button is a third, brighter green. Three greens for primary actions.
6. **Card tags** (region, family, Venomous, Rare) are all identical grey outlines - Venomous is not distinguishable from a region tag (see `docs/evidence/filters-v705/current-*` top of grid, and the before shots in the shell docs).
7. **Conservation colour today:** a picked Critically Endangered filter is emerald with a tick - fixed in all three options, but still live for visitors until an option is chosen.
8. **My lists "Picked for you: On / Edit / Refresh"** are bright green pills that clash with the filter buttons (options restyle them as quiet buttons).

## What is unfinished / uncertain
- Not applied for visitors on purpose (Eduardo chooses first). Once chosen: drop the `data-sl-fstyle` scoping for that option, delete the other two, and remove the older G23/HS3/SH4 chip rules this block overrides with `!important` (the `!important` is only there to win over the old `:not(#id)` chains during the preview).
- The map's own filter panel (always dark) and the Sightings/community filters are not restyled (other helpers' areas).
- Desktop panels still allow several sections open at once (existing behaviour, kept).
- Habitat sub-habitat rows (e.g. 31 forest types after picking Forests) get their parent's colour but no further grouping.
- Phone habitat tiles: long names ("Savannas & grasslands") wrap to two lines in the 2-column grid at 390 px.
- Contrast was measured on 36 representative buttons per run (one per colour), not on all ~400 chips; all chips of one colour share the same rules.
- Red List statuses in screenshots are mocked (see top).

## Files
- `tools/filter_style_options.py` (new): palettes + per-option colour tables + the generator. Run it, then `python3 build-site.py`.
- `snakelist-synced.html`: three new blocks only - `<script id="sl-fstyle-early">` right after `<title>`, `<style id="sl-fstyle-css">` and `<script id="sl-fstyle-js">` at the very end. No existing code changed.
- `index.html` (built).
- `docs/evidence/filters-v705/*` (32 images), this file.
