# Filters, classic design + selection logic (FC18, 18 Dec 2026)

Status: **DONE – awaiting lead review** (helper branch, not pushed, not deployed).
Source of truth for the look: `tools/filter_style_options.py` (run it, then `python3 build-site.py`). Logic: `snakelist-synced.html`, blocks marked `FC18`.
Test: `tests/filters-classic-p18.js` (new). Evidence: `docs/evidence/filters-classic-p18/` (before = base commit aa13c598b, after = this branch, same states, deviceScaleFactor 2).

Eduardo (18 Dec): "CLASSIC, BASIC, NATURAL, ELEGANT AND PROFESSIONAL... STOP USING NEON COLORS. STOP MAKING THE ICONS WORSE... MAKE UNSELECTED FILTERS SUBTLY GREYED OUT. MAKE SELECTED FILTERS REVEAL THEIR REAL NATURAL COLORS... NO ARTIFICIAL COLORED OVERLAYS... DO NOT ALLOW OPPOSING STATES LIKE VENOMOUS AND NON-VENOMOUS TO BE SELECTED TOGETHER."

## Classification

| Component | Verdict | Why |
|---|---|---|
| Big category buttons (10) | REDESIGN | Ten different hues (forest, dusk blue, moss, teal, plum, terracotta, ochre, slate, emerald, heather) read as random colours. Now one family: plain surface, neutral hairline, a small cream/sage tile (never brighter than the button) and a forest line icon (sage at night). |
| Icons | REDESIGN | The cladogram (Snake family), eye (Characteristics), fangs (Venom), shield-leaf (Conservation) and egg-with-zigzag were hard to read at 18 px. New classic set, one 1.8 stroke, 24 grid: family tree, globe, landscape, palette, drop, warning triangle (kept), egg, sliders (kept), leaf, bookmark (kept). |
| Photo options (Types, continents, family photos, habitats) | REDESIGN | Picked = a coloured wash over the photo (e.g. gold over Elapid) - exactly the "artificial colour over photos" Eduardo banned. Now: greyed photo at rest (`saturate(.2)`), the real photo when picked, neutral veil only, cream edge, same weight. |
| Text options | REDESIGN | Every option had its own tinted pill (blue, purple, coral...) and a picked option had a coloured glow and a heavier weight (the pill grew). Now: a neutral cream pill at rest, its natural colour (retuned earthy palette) when picked, no glow, the same weight. |
| Colour / pattern characteristics | POLISH | Picked Green/Red/Black are filled with the real colour; patterns (striped, banded, spotted, blotched, checkered, zigzag) got a small real pattern preview, greyed at rest. |
| "N selected" on the big buttons | REBUILD | The badge widened the button, so picking the first filter pushed every button after it sideways (80 px). Desktop: a small number badge on the tile corner (no width change; screen readers still hear "N selected"). Phone sheet keeps the pill. |
| Picked-filters bar above the row | REBUILD (small) | Appearing with the first filter it pushed the whole filter area down 48 px under the mouse. The page now scrolls by the same amount in the same frame (desktop). |
| Characteristics "Try" row | FIX | A picked "Try" chip jumped to the front of the row. It now stays where it is. |
| Hover preview, keyboard preview, the "no preview after Clear all" fix, ghost-button / one-panel-at-a-time click handling, phone sheet layout, help texts | KEEP | Already good (P17/P18); they pick up the new colours automatically. |
| Management row | POLISH | "Show all sections / Hide all sections" -> "Expand all sections / Collapse all sections" (the brief's words); "Clear all filters" kept. |
| Active-filter pills with x | POLISH | Already there (desktop bar + phone sheet "Active filters"); blue -> sage, x is a round target. |

## Single or multi, per category

Checked against the data and the filter code (`passes()`, `traitOk`, `sciOk`, the chip handlers), not guessed.

| Category | Rule | Why |
|---|---|---|
| Snake family - Types (Boa, Colubrid, Elapid, Python, Viper, Other) and the scientific families | **Multi, OR** - one category together: (Viper OR Elapid OR Typhlopidae) | Every snake has exactly one type and one family, so AND would always give 0. Before: one Type OR one family only, each clearing the other. |
| Location - continents / countries / states / cities | **Multi, OR within each level**; levels narrow each other (AND) | A snake lives in many places, "any of the picked" is the natural question. A continent + a country is read as "this country" (kept as before; changing it would also change the map's Native/Introduced logic). Said in the section's note. |
| Location - Native / Introduced | **Single** | Opposites (already one value). |
| Habitats and regions | **Multi, OR**; a habitat inside a picked section replaces that section (narrows it), tapping the last one goes back to the section | A snake uses several habitats. Before: one at a time. |
| Characteristics - colours | **Multi, OR** | Green OR Red. |
| Characteristics - patterns | **Multi, OR** | Striped OR Banded. |
| Characteristics - colour x pattern x body traits (rattle, horns, keeled...) | **AND** between those groups; every body trait AND | "Green + Striped" = green striped snakes; "Rattle + Horns" = both. Before: everything AND (Green + Red = snakes counted as both). |
| Constrictor / Non-constrictor | **Single** (pair) | Opposites (already). |
| Venom: Venomous / Non-venomous | **Single** - one replaces the other | Opposites. Before (v7.06) both could be on (= either = no filter). |
| Poison: Poisonous / Non-poisonous | **Single** - one replaces the other | Opposites. Before: both could be on. |
| Venom x Poison | **AND, both allowed together** | Not opposites: a snake can be venomous AND poisonous (e.g. *Rhabdophis*). Tested. |
| Danger to humans (4 categories) | **Multi, OR** (kept) | Each species is in exactly one category; "low risk OR can cause injury" is a real question. |
| Reproduction: Lays eggs / Live young / Unknown | **Single** (changed) | They describe one way of reproducing each. In the data 2,662 species lay eggs, 703 give birth, 1 is recorded as both (`#sci-data`); "eggs OR live" just meant "known", which is not a useful discovery question, and "eggs OR unknown" mixed a fact with missing data. The one "both" species appears under each. |
| Other filters | Toggles, **AND**; opposite pairs **single**: Well known / Less well known, Often / Rarely recorded, Has photo / No photos (already exclusive) | Each one narrows the list. |
| Conservation status (IUCN) | **Multi, OR** (kept) | One status per species. |
| My lists | Following / Want to see / My sightings **multi, OR** (kept); Not seen and My sightings exclusive (kept) | |
| Adult length | a range (unchanged) | |

Each multi section now says so in one quiet line ("Pick any: shows snakes in any of the picked types and families."); Venom & poison and Reproduction explain the one-at-a-time rule.

**Saved states** (Back restore, checklist bookmarks, `SL_CK_APPLY`): a Type is still a string - "Viper" loads as before; several are joined "Viper|Elapid". An old state with Venomous + Non-venomous both on loads as no venom filter (the same list it showed); Poisonous + Non-poisonous both on loads as no poison filter (honest note: the old "either" also hid species with no poison record - 4,053 of them - so that one rare saved state now shows more); two reproduction keys keep the first. Tested.

## Design tokens (`TOKENS` in the generator)
`--fc-surface, --fc-panel, --fc-ink, --fc-ink-mut, --fc-line, --fc-focus, --fc-accent, --fc-accent-ink, --fc-tile, --fc-tile-line, --fc-icon, --fc-open, --fc-opt-bg, --fc-opt-line, --fc-opt-ink, --fc-chip-on-*, --fc-veil, --fc-veil-on, --fc-photo-edge, --fc-f-rest, --fc-f-hover, --fc-f-on, --fc-dur` (light + dark; `--fc-dur` is 0 with reduced motion).
States: default/muted = cream pill, greyed swatch/photo (`--fc-f-rest`, never faded); hover = hairline + some colour back (`--fc-f-hover`); selected (single or multi) = natural colour fill / real photo, same size and weight; focus = 2 px forest ring; disabled = opacity .5 (the only faded state). The old `--fs-*` variables now point at these tokens.

## Measured (tests/filters-classic-p18.js, PORT 9441, PAGE=index.html)
- (Viper OR Elapid) = 743 = 743 counted from the cards; + Typhlopidae 1,025 = 1,025; AND Venomous 743; AND Australia **107 = 107**; pill x removes Viper only -> 107 (Elapid, Australia, Venomous).
- Venomous then Non-venomous: only Non-venomous on, 2,845 = 2,845; Venomous + Non-poisonous, then Poisonous replaces it; Venomous + Poisonous 15 = 15 (both allowed).
- Rainforests OR Deserts, Green OR Red bounded by the single counts; Green AND Striped <= Green.
- No layout shift: 48 chips and big buttons keep their boxes to 0.1 px after a click; venom chips keep their boxes when the pick swaps; a picked "Try" characteristic stays in place.
- Tiles never brighter than the button (light + dark), max chroma <= 0.15, one icon colour.
- No tick, no underline, no glow; unpicked text pill chroma < 0.06, picked > 0.2; picked Green is green, Red is red; photo filter `saturate(0.2)` -> `none`; the striped preview `saturate` -> `none`.
- 360 / 390 / 768 sheet: no horizontal overflow, every option >= 40 px. Zero page errors.

## Tests run
See the lead report for numbers. Old tests updated ONLY where they asserted what this brief removes: `filters2-p18.js` and `filters-p17.js` (ten distinct section colours -> one calm colour; 1.9 -> 1.8 stroke; "Show/Hide all sections" -> "Expand/Collapse all sections"); `danger-filter-v706.js` (exact old vivid picked colours -> the natural palette; "unpicked tints differ" -> "muted alike at rest, each reveals its own colour"; the unpicked background is composited over the panel because it is translucent at night).

## Not done / weaknesses (honest)
- Map, Sightings, Quiz, Habitat Explorer and Compare filters were NOT restyled in this round. The tokens are on `html[data-sl-fstyle]` so they can use them, but each tool has its own markup and tests; doing it well needs its own pass (D18C-FILT-CONSIST stays IN PROGRESS).
- Location: continent + country still narrow each other (AND), by design, explained in the section note.
- The desktop count badge sits on the tile corner; it is small (18 px). The open panel's header still says "N selected" in words.
- The pattern previews are small CSS drawings (not photos) in neutral browns, not each snake's real colours.
- Scroll compensation when the picked-filters bar appears only applies to clicks inside the filters (2.5 s window); at the very bottom of a short page it cannot scroll further.

## Lead review fixes (18 Dec, second pass)
1. Photo options (Types, family photos, continents, habitats): unpicked = `grayscale(.85)` photo under a soft light sage veil (rgba(238,242,233,.8)) with dark ink by day; a sage-grey veil (rgba(34,62,48,.8)) with light ink at night - worst-case contrast over a black or white photo 8.2:1 (tested). Picked = the full natural photo, a neutral darkening only (rgba(10,14,11,.38)), white words with a soft shadow, and a calm ring drawn inside the box: 2px forest (1px border + 1px inset; sage at night) + a 1.5px cream inner edge. Inset shadows only, so the box is identical (tested: 48 boxes unchanged). Evidence: `cmp-photo-chips-states.png` (1366 + 390, light + dark), `cmp-family-multi-light.png`, `cmp-family-multi-dark.png`.
2. Reproduction icon: two eggs (narrow tops, broad bases, a big and a small one) instead of one oval that read as "0"; same 1.8 stroke and size.
3. Count badge: 18x18px at the tile's top-right corner (left 38px, top -5px of the button), 11px number, 1.5px ring in the button-surface colour (the open-fill colour on the open button's copy); overlap with the 18px icon glyph box measured 4px2 (a corner, the glyphs never reach it).
