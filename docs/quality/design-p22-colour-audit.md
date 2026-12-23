# Colour audit - 22 Dec 2026 (D22-NEON)

Tool: `tools/design/colour-audit.js` (`PORT=<port> PAGE=index.html node tools/design/colour-audit.js docs/evidence/design-p22/audit`).
It opens the built site at 1366x900 in light and dark mode on: homepage (species checklist), Sightings, Map, Quiz, Christmas Cabin, and a
species page (King Cobra); walks every visible element (photos excluded) and records every computed colour (text, background, borders,
outline, SVG fill/stroke, box/text shadows) that is:
- **neon**: HSL lightness 0.45-0.82 and saturation >= 0.62 (>= 0.42 for yellow-green hues 55-160, the colours Eduardo named),
- **harsh**: a background larger than 600 px^2 with saturation >= 0.5 and lightness 0.35-0.42,
- **glow**: a saturated light shadow colour,
- plus every gradient background (artificial gradients).
Raw data: `docs/evidence/design-p22/audit/colour-audit.json`; crops of the largest findings per screen: `docs/evidence/design-p22/audit/crops/`.
Data is from the v7.15 colours (Part A changes no colour). Very light pastels (L > 0.82) are tints, not neon, and are not listed.

## Verdicts

| Finding | Where | Verdict | Action |
|---|---|---|---|
| `--gold` at night = **#9be07c** (HSL 101/62%/68%) | night: map buttons (Plain), map/panel headings ("Countries with the most snake species"), icons, links - 26+ elements on 4 screens | **NEON - fix** | Proposal B0: `#a3d4b0` (sage-emerald, same lightness, saturation 36%) |
| `--sl-primary` at night = **#8fd46c** (100/55%/63%) | night: selected nav tab words + icon, primary buttons (Sightings empty state, map), focus rings, Seen fill | **NEON - fix** | Proposal B0: `#93cfa5`, hover `#a7d9b6`, press `#80bf94`, tints `rgba(147,207,165,.14/.22)`, ink `#e2f2e6`, focus `#b9e0c5` |
| `--map-on` at night #9be07c | map highlight | NEON - fix | Proposal B0: `#8fc9a0` |
| `.len-units button[aria-checked=true]` gradient #58b351 -> lighter | Characteristics > length unit picked | **artificial bright-green gradient - fix** | Proposal B0: plain `var(--sl-primary)` |
| Sightings sub-tabs `#sj-tab-*` border/glow #b8edaf, `.sj-link` #b8eeb0 | Sightings (night) | neon-ish pale green + glow | NOT CHANGED here: Sightings is being rebuilt by the sightings-p22 helper - flagged to the lead |
| Big filter buttons (v7.15 ten hues incl. moss gold, olive, blue-grey) | home | "random colours" (Eduardo) | Proposal B1 (one green family) |
| Wordmark / opening title gradient (`.sl-titletext`, `.intro-title`, #9fe08a..#5bab46) | header, opening | brand logo | KEEP - the main logo must not change (rules) |
| `.hero-words` green gradient text (#6fc255 -> #449236) | homepage hero line "Explore - Identify ..." | slightly bright, part of the hero wordmark style | KEEP for now (identity element; listed for Eduardo to decide) |
| Event banner / countdown gold glow (#e4c57a), Plus "Coming soon" gold (#e2bc5b), red "hot" day button (#c8364a gradient), Cabin flame/star/tag fills (#ff5a24, #ff9d1e, #ffd84a, #ff5f66) | Christmas event + Cabin | festive gold/red (rules: gold allowed for festive/premium) | KEEP (seasonal art; the red "hot" gradient and the Cabin price tag are the most saturated - candidates if Eduardo wants them calmer) |
| `#slp-card` border #4cc386 | SnakeList Plus card (night) | borderline (S 50%) | KEEP (1 px hairline) |
| `.sp-cat.cat-VU` #c9a400 | species page Red List badge | harsh yellow, but it is the IUCN category colour convention | KEEP |
| `.quiz-level-imp` dark red radial gradient | Quiz "Impossible" level | dark, not neon | KEEP |
| Habitat photo chips dark overlay gradient, hero shade/edges | home | photo legibility scrims | KEEP |

## All findings (aggregated; theme | kind | property | colour | HSL | elements | screens | example selector | crop)

| theme | kind | property | colour | HSL | n | screens | selector | crop |
|---|---|---|---|---|---|---|---|---|
| dark | neon | borderTopColor | #4cc386 | [149, 0.5, 0.53] | 8 | home, map, quiz, sightings | `div#slp-card` | crops/home-dark-2.jpg |
| dark | glow | boxShadow | #e4c57a | [42, 0.66, 0.69] | 4 | home, map, quiz, sightings | `button#sl-ev-banner` | crops/home-dark-0.jpg |
| dark | saturated gradient | backgroundImage | radial-gradient(circle at 30% 40%, rgb(156, 226, 126) 0%, rgb(116, 199 |  | 5 | home, map, quiz, sightings | `.hero-line > div.intro-title.xm-simon` | crops/home-dark-1.jpg |
| light | neon | color | #9fe08a | [105, 0.58, 0.71] | 8 | home, map, quiz, sightings | `.sl-title > span.sl-titletext.xm-simon` | crops/home-light-2.jpg |
| dark | neon | color | #9fe08a | [105, 0.58, 0.71] | 8 | home, map, quiz, sightings | `.sl-title > span.sl-titletext.xm-simon` | crops/home-dark-5.jpg |
| light | saturated gradient | backgroundImage | radial-gradient(circle at 30% 40%, rgb(156, 226, 126) 0%, rgb(116, 199 |  | 1 | home | `.hero-line > div.intro-title.xm-simon` | crops/home-light-0.jpg |
| dark | neon | borderTopColor | #e2bc5b | [43, 0.7, 0.62] | 16 | home, map, quiz, sightings | `button#slp-chip` |  |
| dark | neon | color | #9be07c | [101, 0.62, 0.68] | 26 | home, map, quiz, sightings | `button#bm-home` | crops/map-dark-3.jpg |
| dark | glow | boxShadow | #e3c57a | [43, 0.65, 0.68] | 12 | home, quiz, sightings | `.sl-ev-clock > div.sl-ev-g` | crops/sightings-dark-5.jpg |
| light | neon | color | #57ab45 | [109, 0.42, 0.47] | 3 | home | `.hero-below > p.hero-sub.hero-words` | crops/home-light-1.jpg |
| dark | neon | color | #57ab45 | [109, 0.42, 0.47] | 3 | home | `.hero-below > p.hero-sub.hero-words` | crops/home-dark-4.jpg |
| light | glow | boxShadow | #ffe7a7 | [44, 1, 0.83] | 4 | home, map, quiz, sightings | `.sl-ev-xnav > button.sl-ev-xn.is-hot` | crops/home-light-3.jpg |
| light | saturated gradient | backgroundImage | linear-gradient(160deg, rgb(200, 54, 74), rgb(142, 28, 46)) |  | 4 | home, map, quiz, sightings | `.sl-ev-xnav > button.sl-ev-xn.is-hot` | crops/home-light-4.jpg |
| dark | saturated gradient | backgroundImage | linear-gradient(160deg, rgb(200, 54, 74), rgb(142, 28, 46)) |  | 4 | home, map, quiz, sightings | `.sl-ev-xnav > button.sl-ev-xn.is-hot` |  |
| dark | neon | borderTopColor | #8fd46c | [100, 0.55, 0.63] | 4 | map, sightings | `#sl-empty-go > button.sl-btn.is-primary` |  |
| dark | neon | color | #8fd46c | [100, 0.55, 0.63] | 9 | home, map, quiz, sightings | `button#tab-guide` |  |
| dark | neon | backgroundColor | #9be07c | [101, 0.62, 0.68] | 12 | map, quiz | `button#mx-plain` |  |
| light | saturated gradient | backgroundImage | radial-gradient(closest-side, rgba(255, 214, 140, 0.55), rgba(255, 190 |  | 1 | cabin | `.xc-pr > i.xc-halo` | crops/cabin-light-0.jpg |
| dark | saturated gradient | backgroundImage | radial-gradient(closest-side, rgba(255, 214, 140, 0.55), rgba(255, 190 |  | 1 | cabin | `.xc-pr > i.xc-halo` | crops/cabin-dark-0.jpg |
| dark | neon | color | #f3dfa3 | [45, 0.77, 0.8] | 8 | home, map, quiz, sightings | `.slp-ctx > span.slp-badge` |  |
| light | neon | borderTopColor | #eab09d | [15, 0.65, 0.77] | 2 | species-page | `.fg-badges > a.fg-b.p18-dgb` | crops/species-page-light-0.jpg |
| dark | neon | backgroundColor | #8fd46c | [100, 0.55, 0.63] | 2 | map, sightings | `#sl-empty-go > button.sl-btn.is-primary` |  |
| light | harsh | backgroundColor | #9e1b32 | [349, 0.71, 0.36] | 3 | home, quiz, sightings | `.sl-ev-b-txt > small` | crops/home-light-5.jpg |
| dark | harsh | backgroundColor | #9e1b32 | [349, 0.71, 0.36] | 3 | home, quiz, sightings | `.sl-ev-b-txt > small` |  |
| dark | neon | color | #f0cc7a | [42, 0.8, 0.71] | 8 | home, map, quiz, sightings | `span > b` |  |
| dark | neon | fill | #ff5a24 | [15, 1, 0.57] | 5 | cabin | `.xc-fl > path` | crops/cabin-dark-1.jpg |
| light | neon | fill | #ff5a24 | [15, 1, 0.57] | 5 | cabin | `.xc-fl > path` | crops/cabin-light-1.jpg |
| dark | neon | color | #dae7a9 | [73, 0.56, 0.78] | 1 | home | `#cons-other > span.chip.nf-wait` |  |
| dark | neon | color | #ede39a | [53, 0.7, 0.77] | 1 | home | `#cons-threat > span.chip.nf-wait` |  |
| dark | neon | borderTopColor | #b8edaf | [111, 0.63, 0.81] | 2 | sightings | `button#sj-tab-journal` |  |
| dark | glow | boxShadow | #b8edaf | [111, 0.63, 0.81] | 1 | sightings | `button#sj-tab-mine` |  |
| light | neon | borderTopColor | #f0b4a2 | [14, 0.72, 0.79] | 2 | species-page | `.fg-badges > span.fg-b.fg-b-danger` | crops/species-page-light-2.jpg |
| light | saturated gradient | backgroundImage | linear-gradient(rgb(255, 95, 102), rgb(226, 40, 58)) |  | 1 | cabin | `.xc-pr > span.xc-tag` | crops/cabin-light-2.jpg |
| dark | saturated gradient | backgroundImage | linear-gradient(rgb(255, 95, 102), rgb(226, 40, 58)) |  | 1 | cabin | `.xc-pr > span.xc-tag` | crops/cabin-dark-2.jpg |
| dark | neon | fill | #ff9d1e | [34, 1, 0.56] | 5 | cabin | `.xc-fl > path` | crops/cabin-dark-3.jpg |
| light | neon | fill | #ff9d1e | [34, 1, 0.56] | 5 | cabin | `.xc-fl > path` | crops/cabin-light-3.jpg |
| light | neon | stroke | #e8c46a | [43, 0.73, 0.66] | 9 | home, quiz, sightings | `.sl-ev-b-scene > path` | crops/sightings-light-4.jpg |
| dark | neon | stroke | #e8c46a | [43, 0.73, 0.66] | 9 | home, quiz, sightings | `.sl-ev-b-scene > path` |  |
| dark | neon | stroke | #8fd46c | [100, 0.55, 0.63] | 21 | home, map, quiz, sightings | `#tab-guide > svg` |  |
| dark | neon | stroke | #8fd3a6 | [140, 0.44, 0.69] | 16 | home, map, quiz, sightings | `.sl-ev-xn > svg` |  |
| light | neon | stroke | #e9c76a | [44, 0.74, 0.66] | 8 | home, map, quiz, sightings | `.slp-cic > svg` | crops/sightings-light-5.jpg |
| dark | neon | stroke | #e9c76a | [44, 0.74, 0.66] | 8 | home, map, quiz, sightings | `.slp-cic > svg` |  |
| light | neon | stroke | #efdbb0 | [41, 0.66, 0.81] | 1 | cabin | `.xc-star > path` | crops/cabin-light-4.jpg |
| dark | neon | stroke | #efdbb0 | [41, 0.66, 0.81] | 1 | cabin | `.xc-star > path` | crops/cabin-dark-4.jpg |
| light | neon | fill | #ffd84a | [47, 1, 0.65] | 5 | cabin | `.xc-fl > path` | crops/cabin-light-5.jpg |
| dark | neon | fill | #ffd84a | [47, 1, 0.65] | 5 | cabin | `.xc-fl > path` | crops/cabin-dark-5.jpg |
| dark | neon | color | #b8eeb0 | [112, 0.65, 0.81] | 1 | sightings | `.sj-muted > button.sj-link` |  |
| dark | neon | stroke | #e2bd5c | [43, 0.7, 0.62] | 8 | home, map, quiz, sightings | `#slp-chip > svg` |  |
| dark | neon | stroke | #9be07c | [101, 0.62, 0.68] | 8 | home, map, quiz, sightings | `#bm-home > svg` |  |
| light | neon | fill | #d6a63a | [42, 0.66, 0.53] | 4 | cabin | `.xc-star > path` |  |
| dark | neon | fill | #d6a63a | [42, 0.66, 0.53] | 4 | cabin | `.xc-star > path` |  |
| light | neon | color | #ffe58a | [47, 1, 0.77] | 1 | cabin | `.xc-tag > b` |  |
| dark | neon | color | #ffe58a | [47, 1, 0.77] | 1 | cabin | `.xc-tag > b` |  |
| light | neon | fill | #e6bd57 | [43, 0.74, 0.62] | 3 | home, quiz, sightings | `.sl-ev-b-scene > path` |  |
| dark | neon | fill | #e6bd57 | [43, 0.74, 0.62] | 3 | home, quiz, sightings | `.sl-ev-b-scene > path` |  |
| light | harsh | backgroundColor | #c9a400 | [49, 1, 0.39] | 1 | species-page | `dd > span.sp-cat.cat-VU` | crops/species-page-light-4.jpg |
| dark | harsh | backgroundColor | #c9a400 | [49, 1, 0.39] | 1 | species-page | `dd > span.sp-cat.cat-VU` | crops/species-page-dark-0.jpg |
| light | neon | fill | #e8ce93 | [42, 0.65, 0.74] | 3 | cabin | `.xc-star > path` |  |
| dark | neon | fill | #e8ce93 | [42, 0.65, 0.74] | 3 | cabin | `.xc-star > path` |  |
| dark | neon | fill | #8fd3a6 | [140, 0.44, 0.69] | 8 | home, map, quiz, sightings | `svg > path` |  |
| light | neon | fill | #e2b857 | [42, 0.71, 0.61] | 12 | home, quiz, sightings | `.sl-ev-b-scene > circle` |  |
| dark | neon | fill | #e2b857 | [42, 0.71, 0.61] | 12 | home, quiz, sightings | `.sl-ev-b-scene > circle` |  |
| light | neon | fill | #ffd98a | [41, 1, 0.77] | 5 | cabin | `.xc-tl > ellipse` |  |
| dark | neon | fill | #ffd98a | [41, 1, 0.77] | 5 | cabin | `.xc-tl > ellipse` |  |
| light | neon | fill | #e9cf8a | [44, 0.68, 0.73] | 9 | home, quiz, sightings | `g > path` |  |
| dark | neon | fill | #e9cf8a | [44, 0.68, 0.73] | 9 | home, quiz, sightings | `g > path` |  |
| light | neon | fill | #edd9a1 | [44, 0.68, 0.78] | 12 | home, quiz, sightings | `g > path` |  |
| dark | neon | fill | #edd9a1 | [44, 0.68, 0.78] | 12 | home, quiz, sightings | `g > path` |  |
