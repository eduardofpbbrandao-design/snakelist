# SnakeList design system (P22, 22 Dec 2026)

Written down so the look stops drifting between releases. **Any change to the colours, the logo, the main layout or a big component needs
Eduardo's approval before it ships** - show him CURRENT | LAST GOOD | PROPOSED pictures first (see "Checking a change" at the end).

Status: the values marked *(proposal B0-B3)* are in commits on the design-p22 branch and are **not yet approved or live**. Everything else is
what v7.15 has now.

## 1. Character
Natural, calm, scientific: forest and leaf greens, sage, warm off-white. No neon, no fluorescent yellow, no glowing outlines, no rainbow of
unrelated hues, no artificial gradients on controls. Photos are the colourful part of the page; the frame around them stays quiet.

## 2. Colour tokens
Defined in the `sl-ds7-css` block of `snakelist-synced.html` (`:root` = day, `[data-sl-theme="dark"]` = night). Use the tokens, never new hex values.

| Token | Day | Night (v7.15) | Night *(proposal B0)* | Use |
|---|---|---|---|---|
| `--sl-primary` | #3f7d43 | #8fd46c (neon, until v7.16) | **#93cfa5** (live from P23, set in sl-ds7-css itself) | primary buttons, selected states |
| `--sl-primary-hover` / `-press` | darker forest | - | #a7d9b6 / #80bf94 | |
| `--sl-primary-tint` | rgba(63,125,67,.1x) | rgba(143,212,108,..) | rgba(147,207,165,.14) | soft selected backgrounds |
| `--sl-focus` | forest | #b8f09f | #b9e0c5 | keyboard focus ring |
| `--gold` (night accent) | - | #9be07c (neon) | **#a3d4b0** | headings, map buttons, links at night |
| `--map-on` | - | #9be07c | #8fc9a0 | map highlights |
| page background | #d5e6c9 | rgb(29,86,55) | unchanged | |
| `--surface` (cards) | #f6faf1 | #24684a | cards: **#2a7151** *(B2)* | |
| `--border` | | #37855f | cards: #4a9572 *(B2)* | |

Rules:
- Neon test (what `tools/design/colour-audit.js` flags): HSL lightness 0.45-0.82 with saturation >= 0.62, or >= 0.42 for yellow-greens (hue 55-160).
  Accent colours must stay under it.
- Text contrast at least 4.5:1 (WCAG AA) for body and labels, 3:1 for large headings and icons.
- Gold and red are only for festive (Christmas) art and Plus "Coming soon"; the IUCN Red List badges keep the IUCN colours.
- The wordmark/logo gradient is part of the logo and does not change without Eduardo.

## 3. Big filter buttons (P23 - approved by Eduardo on 23 Dec, docs/quality/design-p23-neon-root.md)
Ten categories, greens only: forest, emerald, fern, jade, pine, moss green, leaf, sage, mint green, spruce. Small steps of hue,
lightness and saturation, all with equal visual weight. No olive, khaki, gold, grey, blue-grey or neon.
- Day: soft sage surfaces (saturation about 25%, luminance about 0.62, a step deeper than the page's 0.75). Words #1d2a22 at least 9:1.
  The hairline, line icon and small dot use a deeper tone of the button's own green.
- Night: mid forest greens (luminance 0.13-0.14; v7.14 was 0.033). Cream words #f7faf5 at least 5.2:1, with soft own-green icons.
- Shape: 12px rounded rectangle, no shadow or glow. Icons are one outline set: 24 grid, 1.75 stroke, 18px (20px in the phone sheet),
  no tiles.
- Picked options and counts use `--sl-emerald`. At night it is #7fbf98, not #34d399.
- Source of truth: `SEC_COL` in `tools/filter_style_options.py`. The v7.15 table is kept as `SEC_COL_V715`.
- Behaviour: hover shows a short description card after 250 ms, and only a click opens the panel. Picked buttons have no checkmarks,
  and labels are vertically centred.
- Guard: `tests/neon-p23.js` must pass. It finds no fluorescent and no almost-black colour in the row, hover card, focus ring, open or
  picked panels and the phone sheet, in light and dark, with Christmas on.
- Rule: change a token or rule **where it is defined**. Never add another override block on top; that is how neon kept coming back.

## 4. Main navigation tabs *(proposal B3)*
Selected tab = a softly rounded rectangle (10px radius, 12px on tablets and phones), a faint inset hairline and a light raised fill
(day: white 66%, night: white 9%). Same font weight as the other tabs, so nothing changes width or moves. 0.16 s fade. No pill, no underline,
no glow, no neon text.

## 5. Species cards
Day unchanged. Night *(proposal B2)*: emerald surface #2a7151, border #4a9572, white names, #e6f3ea scientific names, light tags, neutral
"Mark Seen"/"3D" outlines and a soft sage "See more info". Hover lifts to #2e7856.

## 6. Type and spacing
Fraunces for names and headings, Inter for interface text. Controls 36-44px tall (44px touch targets on phones). Radii: 10-14px for buttons,
cards and panels; 999px only for small chips and counters.

## 7. Motion
150-250 ms fades and small lifts only; everything respects `prefers-reduced-motion`.

## Checking a change
1. `python3 build-site.py`, serve the folder.
2. `PORT=<port> PAGE=index.html node tools/visual-regression.js docs/evidence/visual-baseline-new --compare=docs/evidence/visual-baseline`
   lists every screenshot that changed.
3. `PORT=<port> PAGE=index.html node tools/design/colour-audit.js <dir>` lists any neon, harsh or glowing colour.
4. Make CURRENT | LAST GOOD | PROPOSED pictures for Eduardo and wait for his OK before deploying a visual change.
