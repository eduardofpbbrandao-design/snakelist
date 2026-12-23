# Neon in and around the big filter buttons: root cause and fix at source (P23, 23 Dec 2026)

Eduardo (23 Dec): "THE FILTER BUTTONS ARE STILL NEON ... Investigate why [neon keeps returning] ... Remove or correct the underlying
conflicting styles. Do not simply add another CSS override on top." This note is his go-ahead to ship the neon removal (B0) and the
filter button colours (B1). The B2 dark cards and the B3 tabs are still waiting for his approval and are **not** in this state.

## How it was checked
`tests/neon-p23.js` uses the real built page in Chromium, with the Christmas theme ON (`html.xm`, it is December). It covers:
- desktop 1366 and phone 390, light and dark;
- the "Expand all / Clear all" row and the ten big buttons;
- the hover description card on three buttons;
- the keyboard focus ring;
- four open panels, with two options picked in each, then the button that holds the picks;
- the phone Filters sheet, with a section open, an option picked, the help "?" and the "Show species" button.

It walks every visible element and reads every computed colour that paints something: text, background, borders, outline, SVG
fill/stroke and shadows. It FAILS when it finds either of these:
- a **fluorescent** colour: HSL saturation > 60% with lightness > 55%, or a yellow-green (hue 55-160) with saturation > 45% and lightness 45-82%;
- an **almost-black** button: background luminance < 0.06.

`AUDIT=1` also prints the CSS rules behind each finding, via the DevTools protocol. Tints with alpha below 0.35 and photos are skipped.

| Page | Result |
|---|---|
| Live v7.16 (`claude/bold-ramanujan-io9p7a`, before) | 26 failures (37 checks passed) |
| This branch (after) | 0 failures (63 checks passed) |

## Why the neon kept coming back
1. **The night accent green was defined five times, in five layers of tokens.** The layers are: the oldest `:root` block (`--gold`,
   `--map-on` #9be07c), `sl-ds-css` and `sl-ds7-css` (`--sl-primary` #8fd46c, hover #a5e486, press #7cc35a, tint rgba(155,224,124,..),
   focus #b8f09f, ink #dff7cf), `sl-shell698-css` (`--sl-emerald` **#34d399**, hover #6ee7b7 - the bright Tailwind-style emerald used for
   picked options, counts and the "has picks" border) and `sl-ui699-css` (`--slb-link` #b8f09f).
2. **About 110 hard-coded copies of the same neon values** were spread over the old style blocks and a few scripts: #9be07c x63,
   rgba(155,224,124,..) x24, #8fd46c x14, and others.
3. **Every earlier fix was one more override block on top.** P22 B0 was the latest of these. An override only wins where it is more
   specific and later. It loses wherever a rule names the old literal directly, or uses a token that was never overridden (for example
   `--sl-emerald`). It also lost on panels that carry their own `data-sl-theme` and so re-declare the old tokens on that element: this is
   how the phone sheet's "Show species" button showed #8fd46c again.
4. **The night IUCN colours in `tools/filter_style_options.py` were fluorescent:** lime NT #c8de5a, yellow VU #f2d43a, EN #fca06e,
   CR #ff9a8a, LC #7fd38a. Picking "Vulnerable" filled the option bright yellow.
5. No seasonal override is involved. `christmas/xmas.css` and the `html.xm` rules do not touch the filter row; the audit ran with
   Christmas on. No inline style attributes set colours in the filter area. There is no caching problem: the built `index.html` holds
   the same CSS as `snakelist-synced.html`.

## Findings on the live page and the fix at source

| What still showed (live v7.16) | Where | Source | Fix (at source, no override) |
|---|---|---|---|
| Border of a big button with picks, picked options, count badges: **#34d399** (night) | all panels, every button with picks | `sl-shell698-css` `[data-sl-theme="dark"] { --sl-emerald: #34d399; --sl-emerald-hover: #6ee7b7; --sl-emerald-tint: rgba(52,211,153,.16) }` | token values changed to #7fbf98 / #94cdaa / rgba(127,191,152,.16) |
| Phone sheet "Show species" button and "?" help ring: **#8fd46c** (night) | sheet | `sl-ds7-css` dark `--sl-primary` (+hover #a5e486, press #7cc35a, tint, ink #dff7cf, focus #b8f09f) | token values changed to #93cfa5 / #a7d9b6 / #80bf94 / rgba(163,212,176,..) / #e2f2e6 / #b9e0c5 |
| (same green elsewhere) `--gold`, `--map-on` #9be07c | headings, map | oldest `:root` dark block | changed to #a3d4b0 / #8fc9a0 |
| Picked "Vulnerable" filled **#f2d43a** (fluorescent yellow); NT lime #c8de5a, EN #fca06e, CR #ff9a8a, LC #7fd38a | Conservation panel (night) | `CONS` table in `tools/filter_style_options.py` | same IUCN hues, saturation about halved: LC #94c59b, NT #bccb84, VU #d4c070, EN #dca487, CR #dfa198 |
| Conservation "not available" note text **#f0a27a** | Conservation panel (night) | `.nf-cons-state[data-state=failed/off]` | #d9a88e |
| Focus ring and sheet arrows #94d9c2; light "Location" fill #d3f4e6 (pale mint at 60% saturation) | row, sheet | the v7.15 `SEC_COL` table | new `SEC_COL` (below) |
| Length unit (cm/in) picked: a bright-green gradient #58b351 -> lighter | Characteristics | the original `.len-units button[aria-checked=true]` rule | the rule itself now uses `var(--sl-primary)` |
| ~110 hard-coded copies of #9be07c, #8fd46c, #b8f09f, #a5e486, #7cc35a, rgba(155,224,124,..), #34d399, #6ee7b7 | style blocks across the app, 3 script strings (drop-down list, share picture) | literals | replaced by `tools/design/neon_root_fix.py` (idempotent: a second run changes 0) |
| The P22 override block `sl-p22-neon-css` | - | an override on top | **deleted** (its values now live in the tokens themselves) |

Not changed, on purpose:
- The wordmark/logo greens (#9fe08a).
- The Sightings styles. Another helper owns them; 4 literals remain there (#9be07c x3, #8fd46c x1), flagged to the lead.
- The festive gold/red art.
- The light-mode IUCN colours. They are deep and calm.

## The new big-button colours (`SEC_COL`, generated by hue + saturation + target luminance)
Light: soft sage, saturation about 25%. The buttons are a step deeper than the page (luminance about 0.62 against the page's 0.75),
so they read as buttons; they are not white, mint or neon. Words are #1d2a22, at least 9:1. Line icons and the small dot use a deeper
tone of each button's own green. Dark: the mid forest greens from P22 B1 v2, with cream words #f7faf5 at least 5.2:1.
Shape: a 12px rounded rectangle ("modest rounded corners"), with no shadow and no glow. Icons are one outline set: 24-unit grid,
1.75 stroke, 18px, no tiles.
See the comment on each row of `SEC_COL` for the measured luminance and contrast.

## Tests
See `docs/quality/design-p22.md` (P23 section) and the final report.
