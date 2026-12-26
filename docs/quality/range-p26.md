# range-p26 — card tag → "See precise range" → states, and the state data audit (26 Dec 2026)

Rows: D26-CARD-RANGE, D26-CARD-RANGE-STATES, D26-STATE-DATA.

Eduardo (verbatim):
- "When you click a cont I sent of a apecies card and it sends you to the map it dhould say see precise and it shows you exactly where so what countries and then you b could see the countries' states or whatver"
- "When clicking see sttes or whatver it should show the stayes or whatever of wherever something lives and in the panel it should so the same"
- "Data for states or whatever of species aRe wrong like mainland tiger snake and lots of mors"

## 1. The new flow (card tag → map)

Before: the pin chip on a card ("Oceania", "Africa") opened the map and typed the continent into the map's search, so the map showed
every snake of the continent. Nothing on the map was about the snake whose tag you tapped.

Now (block `sl-range-p26-css` / `sl-range-p26-js` at the end of `snakelist-synced.html`, plus one marked line in the map's
`searchHit`):
1. The tag still opens the map on its continent; a bar under the map's caption names the snake ("Mainland Tiger Snake lives in
   Oceania. The map shows the whole continent.") with **See precise range** and a close button.
2. **See precise range**: the map searches for that one snake (exactly that species — `SL_RANGE_EXACT`, so "Bothrops jararaca" no
   longer also brings in B. jararacussu). Only its countries are lit; the bar says "lives in 1 country: Australia" and offers
   **See states** (the map's own word for the country: states, provinces, regions...) and **Show range map**.
3. **See states**: its states/provinces are lit on the map (the map fits to its range), and the region panel lists the same places.
   Each place in the panel says how much of it the GARD expert range map covers ("Range map: a small part of it (6%)" for Western
   Australia, "most of it (100%)" for Victoria), from `data/state-range-share.json`.
4. **Show range map**: the existing "Show colours" range drawing (GARD 1.7) for that snake — exactly where it lives inside those
   states. On a phone the region sheet goes down to its handle so the range is not hidden under it.
5. A snake with no state data (e.g. Cunene Racer, Mopanveldophis zebrinus): no See states button, and the note says "No state or
   province data for this snake yet: its range is shown by country only."
Typing a new search by hand, or the close button, removes the bar. Buttons reuse the map's own `.all-countries` style, 40 px high,
no `title` tooltips; the bar is in the page flow (never over the map, toolbar or caption).

## 2. Why the state data was wrong

1. **Where the non-US states come from.** The cards' `data-provinces` for every country except the US were built from iNaturalist
   research-grade sightings (the app's own comment at `getCountryProvinces`: "which species live in each comes from iNaturalist
   research-grade sightings"). Sightings have gaps (a widespread snake with few photographed records in a state is missing it — the
   Indian Cobra had only 4 Indian states; Russell's Viper and the Common Krait were missing a dozen each) and strays (one mislabelled
   or captive record puts a snake in a state it does not live in — King Cobra in Gujarat, Plains Hog-nosed Snake in Indiana,
   De Vis' Banded Snake in South Australia).
2. **Whole states for a corner.** Even when the list of states is right, "See states" paints each state whole. The Mainland Tiger
   Snake's states are correct (the Reptile Database names New South Wales, Queensland, South Australia, Victoria, Western Australia
   and Tasmania; the ACT is an enclave inside NSW that the GARD range covers 100%), but the map painted all of Western Australia,
   Queensland and South Australia dark green although the snake lives only in their south-west / south-east corners (GARD: 6%, 8%
   and 25% of them). That is what looked wrong for the tiger snake; the fix is the per-state "Range map: a small part of it" in the
   panel and "Show range map", not a change of its states.
3. **US states** were sourced but had gaps too (Eastern Diamondback: Louisiana missing although the Reptile Database lists "SE
   Louisiana").

## 3. The audit (`tools/state_range_audit.py`)

For every species card with states/provinces and a Reptile Database distribution text (`data/rdb-distribution.json`), for every
country of the card that has state shapes on the map (US, the 5 calibrated countries BR MX IN CO ID, and the ~200 Natural Earth
countries), it reads which of that country's states the RDB text names and compares with the card:
- the "Type locality" part is dropped; "introduced", "extinct", "?", "possibly", "not", "border"... pieces count as named but not as
  native presence; text is split into country segments; subspecies lines with no country count; "Guinea (Conakry)" /
  "Congo (Brazzaville)" are country names, not provinces;
- a list is **closed** only when the country is followed by a bracketed list that is mostly place names and has no "incl.",
  "e.g.", "throughout", "most of", "north to"...;
- GARD 1.7 (`data/ranges/<id>.json`, `"s": "g"`) gives how much of each state the expert range covers.

Decisions (only where the sources agree — nothing invented):
- **add** a state the RDB names (native, certain) when the GARD range also reaches it (≥0.5% or ≥100 km²), or there is no GARD
  range, or the place is under 2,500 km² (the map's outlines of tiny places such as Puducherry lie partly off the coast);
- **remove** a state only when a closed RDB list does not name it AND the GARD range does not reach it AND it is not a sea /
  coastal snake AND the place is not tiny;
- everything else is kept and reported (on the GARD range map only; open RDB list; no GARD range; RDB names it but GARD does not
  reach it).
Written to `data/state-corrections.json` (each change with its reason), applied to the cards, idempotent (a second run changes
nothing), full report in `docs/quality/range-p26-audit.json`.

### Counts

| | before | after |
|---|---|---|
| species checked (state data + RDB text) | 3,081 | 3,080 (one species, Hebius sanguineus, lost its only state: a Selangor sighting, while the RDB says Pahang: Cameron Highlands and GARD does not reach Pahang either — it is now country-level only) |
| species × country pairs compared | 2,862 | 2,861 |
| pairs matching the RDB exactly | 1,188 | 1,775 |
| pairs with any difference | 1,674 (1,243 species) | 1,086 (914 species) |
| pairs where both sources agree on a fix | **1,076 (843 species)** | **0** |

Changes made: **2,200 states added, 151 removed, in 843 species.** The 1,086 pairs still different are all explained differences
kept on purpose: 2,311 extra states that the GARD range map covers (the RDB list just does not name them), 188 under an open RDB
list, 125 with no GARD range to confirm a removal, 42 tiny places, 22 sea/coastal snakes, and 417 states the RDB names but the GARD
range does not reach (reported, not added).

### Examples

| species | before | after |
|---|---|---|
| Mainland Tiger Snake (Notechis scutatus) | ACT, NSW, Qld, SA, Tas, Vic, WA — each painted whole | same 7 (they match the RDB; ACT is inside the GARD range) + the panel says WA "a small part (6%)", Qld "a small part (8%)", SA "parts (25%)", NSW "parts (54%)", Vic/Tas/ACT "most"; Show range map draws the real range |
| Eastern Diamondback Rattlesnake | NC SC GA FL AL MS | + LA (RDB "SE Louisiana", GARD 6%) |
| Indian Cobra (Naja naja) | India: MP, Gujarat, Uttarakhand, UP | + Assam, Tamil Nadu, Punjab, Maharashtra, Kerala, Jammu and Kashmir, Telangana |
| Russell's Viper (Daboia russelii) | gaps | + 13 Indian states the RDB names |
| Common Krait (Bungarus caeruleus) | gaps | + 12 Indian states |
| King Cobra (Ophiophagus hannah) | Gujarat | − Gujarat (closed RDB list, outside GARD); + Tripura, MP, Hoa Binh, Yen Bai |
| Plains Hog-nosed Snake | Indiana | − Indiana |
| De Vis' Banded Snake | South Australia | − SA (RDB: NSW, Qld, Vic) |
| Coastal Taipan | no NSW | + New South Wales |
| Common Death Adder | no Victoria | + Victoria |
| Cottonmouth | — | + Oklahoma, Kansas |
| Corn Snake | — | + Arkansas, West Virginia, Texas (RDB names them, GARD reaches them); Nebraska reported only (GARD 0%) |

## 4. Known limits / not done
- The map's own outlines of a few states are wrong (Pernambuco's shape is only a 14-point island, Nagaland ~1,000 km², Puducherry
  partly off the coast). They are judged by the RDB text alone here; the shapes themselves were not changed.
- `data/ranges/*.json` files with `"s": "f"` (439 snakes without a GARD map, drawn from their recorded places) were built from the
  old states; rebuilding them needs the GARD shapefile (tools/build_ranges.py) — not rerun.
- The RDB is the reference for presence; where it is out of date for a split species (e.g. Corn Snake in Texas), the card follows
  it only when GARD also reaches the state.

## 5. Files
- `snakelist-synced.html`: card `data-states` / `data-provinces` (843 cards); block `sl-range-p26-css` / `sl-range-p26-js` (end of
  file); one marked line in `searchHit` (`range-p26`); regenerated `index.html`, species / region / city / country pages, sitemaps.
- `tools/state_range_audit.py` (new), `data/state-corrections.json` (new), `data/state-range-share.json` (new),
  `docs/quality/range-p26-audit.json` (new), `tests/range-p26.js` (new), `docs/evidence/range-p26/`.

## 6. Tests
Local build (index.html served by tools/perf/ghserve.js), 26 Dec 2026:
- tests/range-p26.js: 62 passed, 0 failed (390x844, 360x780, 844x390, 1366x900, 390 dark; US, Brazil/Argentina, no-state-data and
  data checks; 0 page errors)
- map-panel-p26 434/434 · map-landscape-p26 181/181 · map-scroll-p25 92/92 · mobile-p18 221/221 · buttons-p18 264/264 ·
  tabs-p26 42/42 · map-p24 129/131 (the 2 known pre-existing "A 360 ... bottom bar" fails)

## 7. Evidence (docs/evidence/range-p26/)
- `tiger-snake-before-after.jpg` — snakelist.com (whole states) vs now (See states + Show range map)
- `phone-card-tag-before-after.jpg` — the card tag on a phone, before vs now ("See precise range")
- `phone-1-tag-opens-map.jpg`, `phone-2-precise-countries.jpg`, `phone-3-states-panel.jpg`, `phone-4-range-map.jpg`,
  `phone-dark-range-map.jpg`, `phone-brazil-jararaca.jpg`, `phone-no-state-data.jpg`, `desktop-tiger-states.jpg`,
  `desktop-tiger-states-panel.jpg`, `desktop-us-diamondback.jpg`

## 8. Follow-up: the states map shaded by the range (26 Dec 2026)

On a phone, "See states" for the Mainland Tiger Snake still filled WA, Qld and SA solid dark green, which still read as "wrong
state data". Now, while the bar's See states shows ONE snake and `data/state-range-share.json` has its shares:
- each state is shaded from the existing states ramp (`stateShadeColor`) by how much of it the GARD range covers: **most of it**
  (≥ 50%) the ramp's deep green, **part of it** (15–50%) its mid green, **a small part** (< 15%, or recorded with no share / 0%) its
  light sage. Tiger snake: NSW (54%), Vic (100%), Tas, ACT deep; SA (25%) mid; WA (6%), Qld (8%) light.
- the key reads "Most of it (range map) / Part of it / A small part / None recorded" (a third row is added for the mid green; the
  key stays in the bottom-right);
- the GARD range's own inland edges (`e` lines of `data/ranges/<id>.json`) are drawn over the lit states, so its real shape shows;
- the panel's words use the same bands ("most of it", "part of it", "a small part of it").
The many-species states view (shaded by species counts) is unchanged. Code: marked `range-p26` lines in `drawCountryProvinces`,
`drawMultiStates`, `updateLegend` (+ `window.SL_MAP_LEGEND`) and after the states are drawn in both draw passes
(`SL_RANGE_OUTLINE`); the logic is in `sl-range-p26-js` (`SL_RANGE_SHADE`, `SL_RANGE_LEGEND`).
Tests: tests/range-p26.js now reads the canvas pixels inside WA, Qld, SA, NSW and Vic at every viewport (light / mid / deep) and the
key's rows and position: 87/87. Evidence: `states-shading-before-after-390.jpg`, `states-shading-before-after-1366.jpg`.
