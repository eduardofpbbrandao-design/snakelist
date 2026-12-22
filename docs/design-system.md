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
| `--sl-primary` | #3f7d43 | #8fd46c (neon) | **#93cfa5** | primary buttons, selected states |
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

## 3. Big filter buttons *(proposal B1)*
Ten categories, ONE coordinated green family (hue 104-168: forest, emerald, moss, juniper, sage, olive-sage, fern, sage grey, leaf, spruce),
same lightness and similar saturation, so they read as a set with gentle variation, not random colours and not one identical green.
Day: very light leaf tints (L about 0.88) with a darker same-hue icon and line - close to the v7.14 white buttons Eduardo liked.
Night: calm mid forest greens (L about 0.11), not near-black (v7.14 was 0.033) and not v7.15's olive/blue-grey/khaki mix.
Source of truth: `SEC_COL` in `tools/filter_style_options.py` (the v7.15 table is kept as `SEC_COL_V715` for an easy revert).
Behaviour (Part A, approved type of change): hover shows a short description card after 250 ms; only a click opens the panel; no checkmarks on
picked buttons; labels vertically centred.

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
