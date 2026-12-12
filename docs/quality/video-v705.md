# SnakeList video, round v7.05: brand guide and three style previews

| Item | Status | Evidence |
|---|---|---|
| Video brand guide taken from the real site (tokens, fonts, logo, motion, photos) | IMPLEMENTED - NOT TESTED by Eduardo | this file, `docs/evidence/video-v705/site-*.jpg` |
| Logo rendered from the site's own vector markup, pixel-checked against the site | TESTED - NOT DEPLOYED | `docs/evidence/video-v705/logo-check.jpg` |
| Preview A (cinematic wildlife), B (product showcase), C (balanced brand film), 11 s each | TESTED - NOT DEPLOYED | contact sheets `docs/evidence/video-v705/sheet-*.jpg` |
| Side-by-side colour checks (video frame vs website, CIEDE2000) | TESTED - NOT DEPLOYED | `docs/evidence/video-v705/compare-*.jpg` |
| Full-length film | NOT STARTED (on purpose: Eduardo asked to agree the direction first) | - |
| Christmas version | NOT STARTED (guide only says which assets to use) | - |

Nothing here changes the website. The previews are not published anywhere; they live in the private preview page
the lead was given. No video or audio files are in the repository.

## 1. Why v5 did not look like SnakeList (root causes, measured)

`docs/evidence/video-v705/compare-v5.jpg` puts v5 frames next to the website.

| Problem in v5 | What the site actually does | Measured |
|---|---|---|
| Titles and end card set in **Outfit** capitals, tracked wide ("SNAKELIST / DISCOVER. EXPLORE. REMEMBER.") | The wordmark is the **SL Mark / EB Garamond** lettering with the snake S and the rattlesnake tick; headings are **Fraunces 600**; UI and labels are **Inter**. Outfit is only used by the events pages (`SL Outfit`), never for the brand. | - |
| Invented colours: mint accent `#7fe0a2`, near-black stage gradients `#123222` / `#040d08` | The site's darkest brand ground is the opening's radial ground `#1d5234 → #12371f → #0a2013 → #06140b`; its logo green is `#5fbf56` / tick `#5fb246` | v5 ground vs site ground ΔE00 8–19; v5 accent vs logo green ΔE00 19.6 |
| UI footage floated on an almost black stage `#010f08` | The dark theme's page is `#1d5637`–`#23633f` | ΔE00 25 |
| A colour grade (`eq=contrast=1.03:saturation=1.06:gamma=0.99`) and a vignette over everything | No grade: the site shows photos as they are | logo green drifted ΔE00 5.6 |
| Untagged colour (ffprobe: colour space unknown) converted with ffmpeg's default BT.601 matrix | Browsers play untagged HD as BT.709, so every green shifted | - |

v6 fixes all five: no grade, no vignette, pixels converted with the BT.709 matrix (`scale=out_color_matrix=bt709:out_range=tv`)
and tagged `bt709` (primaries, transfer, matrix), every colour taken from the site, every type layer drawn by Chromium with the
site's own Google Fonts URL, and the logo is the site's own markup, not a drawing of it.

## 2. Brand guide for video (from the real application)

All values below are the browser's **computed** styles (tools/video/tokens6.js reads them with `getComputedStyle` on the
running site), with the source line in `snakelist-synced.html` where the rule is declared.

### 2.1 Logo

| Asset | File / source | Use in video |
|---|---|---|
| Wordmark (light page) | site markup `.sl-header .sl-title` + `<svg class="mark-defs">` (`#mark-snake`, gradients `sgrad` `#96dd78→#81ce65`, `tickgrad` `#5fb246→#3b8429`, line 2458) | rendered by Chromium at 4x, downscaled |
| Wordmark on the photo screen | `.hero-title.hero-wm` (line ~3826): the header's darker wordmark + tick, with the hero's dark drop shadows | captured as a transparent layer at 2x |
| Opening logo + its drawing animation | `#intro .intro-content` (`.intro-title` line 514, `fade-up 0.42s .22s`; `.intro-box` box-in `.5s .28s`; `tick-wipe .62s .42s` line 507; `tick-detail .45s .9s`) | recorded frame by frame from the site's own CSS keyframes |
| Vector masters for print / big sizes | `brand/snakelist-logo-primary.svg`, `brand/snakelist-logo-dark.svg`, `brand/snakelist-logo-mono.svg`, `brand/snakelist-icon.svg` | rasterised by `tools/video/logo6.js` (checked by eye: identical) |
| Christmas | `christmas/xmas-logo-dark.svg`, `christmas/xmas-logo-light.svg` (Santa hat, snow, stocking), and the site's own `events/festival-logos.js` hat | only these; never draw a new Christmas logo |

Rules:
- Never retype the word "SnakeList" in another font. The S is a snake (`#mark-snake`), the tick is a rattlesnake; both must keep their markings.
- Clear space: at least the height of the "n" (x-height, about 0.45 of the font size) on every side; on the photo screen the site
  keeps the words line 0.55 em below the logo baseline. Minimum size in a 1080p frame: 300 px wide (below that the S markings blur).
- Light grounds use the header wordmark (letters filled with `--mark-grad`, snake `#5fbf56`, tick `#5fb246`); dark grounds and photos use the
  photo-screen / opening wordmark (`#5fbf56` letters, `#5fb246` tick) with the hero's dark drop shadow.
- Pixel check (logo-check.jpg): the 4x master downscaled vs the browser at 1x differs by a mean of 5.4/255 (light) and 4.8/255 (dark)
  on logo pixels, only on anti-aliased edges; coverage 4984 vs 5013 px (light), 5853 vs 6005 px (dark).

### 2.2 Colours (computed, with source)

| Role | Light theme | Dark theme | Source |
|---|---|---|---|
| Page background | `--bg #eef1e2`; page gradient `#e9efdc → #dcead0 → #d6e7c9` | `--bg #1f5a3a`; gradient `#23633f → #1f5a3a → #1d5637` | `:root` line 220; dark line 42265; gradient line 43607 |
| Card / surface | `--surface #f6faf1`, border `#c8d6bc`, radius 16px | `--surface #24684a`, border `#37855f` | line 220 ff.; 42265 ff. |
| Text | `--text #24321f`, muted `#55614f` | `#eef6ee`, muted `#cfe3d5` | line 235 |
| Brand green (buttons, links, active tab) | `--gold #3f7d43`, fill `#58b351`, active tab text `#2f6b33` | `--gold #9be07c`, fill `#8fd46c` | lines 237, 282 |
| Logo | snake `#5fbf56`, tick `#5fb246`, mark gradient `#84cc69 / #5bab46 / #45923a / #276522` | `#9ce27e / #74c75a / #5bb048 / #3c862d` | `--sl-snake`, `--sl-check`, `--mark-grad` |
| Photo-screen words | gradient `#6fc255 → #57ab45 → #449236`, Inter 600, 0.06em | same | line 3899–3902 |
| Opening ground (video's dark brand ground) | radial `#1d5234 0% / #12371f 42% / #0a2013 75% / #06140b 100%` at 50% 46% | same | line 361 |
| Photo-screen ground under the photo | `#0f2a17` | same | `.sl-hero` line 3775 |
| Warning / venomous | `--rust #a24b34` | `#eda183` | `:root` |

No other colours are allowed in the video except those inside photographs and real UI footage. The caption chip uses the
dark card colours (`rgba(14,47,30,.92)` on `#37855f` border, label `#9be07c`).

### 2.3 Type

| Role | Family, weight, case, spacing | Where on the site |
|---|---|---|
| Wordmark | SL Mark / EB Garamond 600, 0.010em, mixed case | header, opening, photo screen |
| Headings / species names | Fraunces 600, -0.005em (card names 18px, species page title) ; scientific names Fraunces 500 italic | cards, species pages |
| UI, body | Inter 400/500/600 (buttons 13px 600, tags 12px 500, tabs 14.5px 600) | everywhere |
| Small labels ("eyebrows") | Inter 600, UPPERCASE, 0.14em (11.5px on the site; 25px in a 1080p frame) | `.eyebrow` line 300 (computed font is Inter) |
| Photo-screen words | Inter 600, 0.06em, "Explore • Identify • Discover" | line 3899 |
| Mono | JetBrains Mono 400/500, only for small badges such as "Picked for you" | cards |

Scale in a 1080p frame (1 site px = 1.5 video px at 1280-wide footage): caption heading 64px Fraunces, chip title 30px, eyebrow
19–25px, credits 13px×1.5. Copy is the site's own words only (meta description, photo-screen words), no new claims.

### 2.4 Motion (the site's own)

- Photo settle: scale 1.07 → 1 over 3.2 s, `cubic-bezier(.16,.6,.2,1)` (photo-screen hand-over, line 3464).
- Crossfades: `cubic-bezier(.4,0,.2,1)`, 0.7 s (the opening's photo crossfades).
- Words appear: opacity 0.35 s ease (`.sl-hero.hero-go`).
- Logo: fade-up 0.42 s ease (8 px rise), tick wipe 0.62 s, tick markings 0.45 s.
- UI footage: real recordings at 30 fps (virtual clock), slow push 1.00 → 1.04–1.06.
- No spinning, glitching, flashing, 3D shapes, glow boxes or light leaks: the site has none.

### 2.5 Photographs

Only the opening's own photos from `species-photos/hero/` (crops chosen for the site), shown ungraded, with the site's credit
line style (`.hero-sp`: name in Inter 600, credit in Inter 13px `#e9f6e2`). Credits used:
- Amazon Tree Boa (*Corallus hortulana*): Geoff Gallice, CC BY 2.0, Wikimedia Commons (species-photos/hero/CREDITS.txt)
- Eyelash Viper (*Bothriechis schlegelii*): Daniel Mesa, CC BY 4.0, iNaturalist photo 84758579 (data/hero-pool.json)
- Emerald Tree Boa (*Corallus caninus*): eloise kerroux, CC BY 4.0, iNaturalist observation 138380737 (CREDITS.txt)
- Green Mamba (*Dendroaspis angusticeps*): Holger Krisp, CC BY 3.0, Wikimedia Commons (CREDITS.txt)

No Christmas Cabin footage is used.

### 2.6 Opening

Every preview opens on the **photo screen** exactly as the site shows it to a first-time visitor at 1920x1080 (Amazon Tree Boa,
wordmark, "Explore • Identify • Discover", credit), captured from the browser, with the site's own settle and word fade.
Note: the site's very first moment for a new visitor is `video/web/opening-clip.mp4` (three photos, first a Common Bamboo
Viper, then the logo); the previews start on the photo screen that clip hands over to. If "opening photo" meant the clip's
first photo, that is a one-line change.

## 3. The previews

All three: 11.0 s, 1920x1080, 30 fps, H.264 High, yuv420p BT.709 tagged, AAC 160k 48 kHz stereo, two-pass ~3.8 Mbit/s,
faststart, under 6 MB. Built by `tools/video/edit6.py` from browser captures (`tools/video/capture/film6.js`) and
browser-drawn type layers (`tools/video/cards6.js`).

| | Content | Size | Loudness | True peak |
|---|---|---|---|---|
| A, cinematic wildlife | photo screen → Eyelash Viper → Emerald Tree Boa → Green Mamba (two caption lines) → opening logo on its ground | 5.28 MB | -14.1 LUFS | -3.1 dBTP |
| B, product showcase | photo screen → search "eyelash viper" + Mark Seen (light theme) → species page → logo | 5.13 MB | -14.1 LUFS | -3.1 dBTP |
| C, balanced | photo screen → Eyelash Viper photo → its species page → dark-theme checklist → logo | 5.19 MB | -14.1 LUFS | -3.1 dBTP |

Music: "Rites of Passage" by Scott Buckley, CC BY 4.0 (https://www.scottbuckley.com.au/library/rites-of-passage/), excerpt from
bar 117 (319.6 s), 0.6 s fade-in, 1.2 s fade-out, -2.5 dB. Credit line: `'Rites of Passage' by Scott Buckley - released under
CC-BY 4.0. www.scottbuckley.com.au`. I cannot hear: loudness was measured with ffmpeg `ebur128=peak=true`, and the level curve
(RMS every 0.5 s) shows the excerpt's final chord decaying from about 8.3 s, under the end card. Whether it *feels* like
discovery needs a human ear.

## 4. Colour comparisons (video frame decoded by Chromium vs the website)

Frames were decoded by Chromium (`tools/video/grab6.js`, the same decoder a viewer uses) and compared with browser screenshots of the same screen (`tools/video/compare6.py`, 9x9 px means, CIEDE2000). Under 1 is invisible; the target was under 3. Images: `docs/evidence/video-v705/compare-{A,B,C}.jpg`, and `compare-v5.jpg` for the rejected film.

| Preview | Row | Sample | Video | Site | ΔE00 |
|---|---|---|---|---|---|
| A | Opening photo screen (2.3 s) | logo letters | `#5fbf5a` | `#5fbf56` | 0.63 |
| A | Opening photo screen (2.3 s) | logo tick | `#60b149` | `#5fb246` | 0.51 |
| A | Opening photo screen (2.3 s) | photo shadow | `#050503` | `#050503` | 0.23 |
| A | End card (10.5 s) | logo letters | `#60bf5c` | `#5fbf56` | 0.83 |
| A | End card (10.5 s) | logo tick | `#60b34d` | `#5fb246` | 0.92 |
| A | End card (10.5 s) | ground centre | `#275b35` | `#285b35` | 0.20 |
| A | End card (10.5 s) | ground edge | `#091c11` | `#091c11` | 0.34 |
| B | Opening photo screen (2.3 s) | logo letters | `#60bf5b` | `#5fbf56` | 0.77 |
| B | Opening photo screen (2.3 s) | logo tick | `#5fb24a` | `#5fb246` | 0.58 |
| B | Opening photo screen (2.3 s) | photo shadow | `#050504` | `#050503` | 0.14 |
| B | Product footage: search (3.35 s) | page background | `#d6e6cb` | `#d6e6c9` | 0.63 |
| B | Product footage: search (3.35 s) | card surface | `#f7fbf1` | `#f7faf1` | 0.64 |
| B | Product footage: search (3.35 s) | search field | `#f7fbf1` | `#f7faf1` | 0.61 |
| B | Product footage: species page (6.65 s) | page background | `#fbfef9` | `#fbfdf8` | 0.49 |
| B | Product footage: species page (6.65 s) | info card | `#fbfef9` | `#fbfdf8` | 0.49 |
| B | Product footage: species page (6.65 s) | View on map button | `#4fa54f` | `#4fa54a` | 0.84 |
| B | Product footage: species page (6.65 s) | photo (species page) | `#547a16` | `#517a10` | 0.57 |
| B | End card (10.5 s) | logo letters | `#5fbf5b` | `#5fbf56` | 0.78 |
| B | End card (10.5 s) | logo tick | `#5fb24b` | `#5fb246` | 0.68 |
| B | End card (10.5 s) | ground centre | `#275b36` | `#285b35` | 0.44 |
| B | End card (10.5 s) | ground edge | `#091c11` | `#091c11` | 0.34 |
| C | Species page (5.15 s) | page background | `#fbfef8` | `#fbfdf8` | 0.58 |
| C | Species page (5.15 s) | info card | `#fbfef9` | `#fbfdf8` | 0.49 |
| C | Species page (5.15 s) | View on map button | `#4ea54e` | `#4fa54a` | 0.74 |
| C | Species page (5.15 s) | photo (species page) | `#547915` | `#517a10` | 0.78 |
| C | Dark-theme checklist (6.95 s) | page background | `#1c5637` | `#1d5636` | 0.37 |
| C | Dark-theme checklist (6.95 s) | card surface | `#236849` | `#236849` | 0.00 |
| C | End card (10.5 s) | logo letters | `#60bf5b` | `#5fbf56` | 0.77 |
| C | End card (10.5 s) | logo tick | `#5fb24a` | `#5fb246` | 0.66 |
| C | End card (10.5 s) | ground centre | `#275b35` | `#285b35` | 0.23 |
| C | End card (10.5 s) | ground edge | `#091c11` | `#091c11` | 0.33 |

Result: every sample is under 1 ΔE00 (max 0.92; A max 0.92, B 0.84, C 0.78). For v5 the same check gave 5.6 (logo), 8–19 (grounds), 19.6 (accent) and 25 (UI stage). Two samples were dropped after looking at them because they landed on a photograph, not on UI (a moving result card in B, a small badge in C); they are not hidden mismatches.

## 5. What still does not match / limitations

- **The previews have only been checked by me, from frames.** Eduardo has not seen them. Nothing is deployed.
- **I cannot hear.** Loudness and peak are measured (-14.1 LUFS integrated, -3.1 dBTP true peak, LRA 2.6 LU, all three identical
  because they share one 11 s music excerpt); whether the music feels like discovery needs a listener.
- **Opening = the photo screen.** I read "the opening photo of SnakeList" as the first-visit photo screen (Amazon Tree Boa). The
  site's very first moment is actually `video/web/opening-clip.mp4` (Common Bamboo Viper first). My attempt to record that live
  first-visit sequence frame by frame failed (the virtual clock made it glide straight to the photo screen), so the opening logo
  animation is recorded separately, from the site's own CSS keyframes, and used on the end card.
- **The photo screen in the video has no "Scroll to continue" cue** (it is a website control, not part of the brand frame).
- **UI footage is from 2x JPEG frames** (quality loss invisible at 1080p; colour ΔE under 1). The dark-theme checklist (B is
  light only, C ends dark) still shows the site's round green "back to top" button at the bottom edge, because that capture was made
  before I hid it; the species page in B and C freezes for its last 0.6 s instead of scrolling, so the caption never covers the title.
- **Captions and chips are new layouts** (not screens that exist on the site), built only from site tokens and the site's own words.
  They are the part most likely to still feel "added"; Preview A uses two of them, B and C use one chip per shot.
- **The last ~1.6 s are a still end card** (ffmpeg freezedetect from 9.4 s) while the music's final chord decays. Intentional, but it
  could be cut to 10 s.
- **Year-round look only.** The Christmas variant would swap the end-card logo for `christmas/xmas-logo-dark.svg` and record the site
  with `?christmas=on`; not rendered, because Eduardo asked to agree the direction first.
- Honest pick: **C** is the most "SnakeList" (photo + the real app in both themes + the real logo animation). **A** is the most
  cinematic but the least about the product. **B** is the clearest product demo but the light-theme UI next to the dark opening is
  the biggest brightness jump of the three.

## 6. Tools

`tools/video/tokens6.js` (computed tokens), `logo6.js` (SVG masters), `logodiff6.py` (logo pixel diff), `capture/film6.js`
(browser captures), `cards6.js` (type layers), `edit6.py` (compositor + encoder), `grab6.js` (Chromium decode of a frame),
`compare6.py` (side-by-side + ΔE00), `sheet6.py` (contact sheet + ffprobe + ebur128 + black/freeze), `page6.py` (private preview page).
