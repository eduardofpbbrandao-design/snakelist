# Santa hats rebuilt + Christmas look check, v7.02 (helper "xmas", 12 Dec 2026)

Eduardo (12 Dec): "COMPLETELY REBUILD THE SANTA HATS. The current Santa hats do not even look like proper Santa hats. They
look like strange red plastic shapes. STOP REUSING THE SAME BAD HAT MODEL ..." Standing rules kept: every hat looks like
the S's hat (a bit different per snake), never cel shaded, never over a snake's face.
Evidence: `docs/evidence/xmas-v702/` (JPEG, all < 400 KB). Fake clock 12 Dec 2026 12:00 UTC; desktop 1366x900, phone 390x844 @2x.

## Classification

| Element | Class | Reason / change |
|---|---|---|
| Santa hat drawing (one hat for logo S, favicons, app icons, events S, photo hats, name minis) | **REBUILD** | The v6.98/v6.99 hat was a few gradient-filled vector curves with blurred strokes for folds; whatever the silhouette, that construction reads as smooth plastic. Replaced by a new hat **painted** pixel by pixel (`tools/christmas_hat.py`): two cloth pieces (crown + folded-over top hanging down the back to the pompom), each shaded as soft cloth from its distance to its own edge, lit from the upper left with a matte velvet response (no gloss; edges catch a pale sheen), real creases in a height field (pull folds from the bend to the brim, compression wrinkles at the bend, a twist in the hanging tip, gathers at the fur), the folded top casting a soft shadow on the crown, a fine felt texture; the brim and pompom are ~9,000 / 3,200 short hairs grouped in tufts, lit on top, shaded underneath. New silhouette: a slouchier cone with a round bend and a limp tip that falls down the back, pompom beside the crown above the brim. |
| Photo hats (23 photos incl. 4 opening-wall `ui/...` photos) | **REBUILD** (art) + **POLISH** (5 placements) | Each now a WebP turned/scaled from the painted master (premultiplied, no fringes). Checked every photo whole + close-up old vs new. Re-seated 5 whose brim was in the air or touching an eye: `ui/1310f8ba59b7c4` (tilt -18 -> -24), `ui/1c35c8d9842dba` (Gaboon viper facing: lower and 10 % smaller - was floating above the head), `corallus-hortulana` (cover photo; tilt -20 -> -27, a bit lower), `craspedocephalus-gramineus` (tilt -19, lower, a bit left - brim touched the eye), `pseudechis-porphyriacus` (lower - sat on the outline). No photo dropped: all 23 can carry the hat with eyes/face clear (the 6 photos without a hat already have none on purpose, see photo-hats.json `_about`/`_wall`). |
| Logo hat (S on header, cover wordmark, pages' logo SVGs, events preview S, xmas-icon.svg / PNG 16-192, app icons 192/512/maskable) | **REBUILD** (same new hat) | Same placement (`LOGO_HAT2`), new painted hat embedded as a WebP `<image>` in the SVG (15 KB). Checked at header size, 2x, icon 240 px zoom and 16/32/48/180 px. |
| Name mini hats | **REBUILD** | painted "small" variant (bolder hairs), 4 files. Checked on cards. |
| v7.00 fix: photo hat re-placed on cover box / window resize | **KEEP** | `xmas.js` untouched. |
| Pine corners, fairy lights, snow, Advent doors, reward art, tasks panel, event card, buttons (Door ready / Tasks / Cabin), welcome, pill | **KEEP** | Re-inspected on home desktop/phone (light) after the v6.99 clean-up: palette evergreen/cranberry/gold/warm white, primary (cranberry "Door N ready") vs quieter cream secondaries, nothing crowded. No bad decoration found worth removing this round, so nothing else changed (rule: keep what is good). |
| Cabin | not touched | other helper |
| Dead code | **REMOVE** | old vector hat (`soft_hat` drawing, `_fur_band`, `_SH_*`), the F38 `HAT_PALS / HAT_TIPS / HAT_VARIANTS / _hat_v / hat_variant` family and `HAT / HAT_DEFS / hat_at` (no callers). |

## Files

- `tools/christmas_hat.py` (new): the painter (`paint(variant, ppu, ss, shadow, small)`, `BOX`, `santa_hat_foot`). Needs numpy, scipy, Pillow (already used by the build). Deterministic (fixed seeds).
- `tools/christmas_art.py`: `soft_hat()` now an `<image>` of the painted hat (data: WebP, cached); `soft_hat_defs/logo_hat_defs` return "" (kept for callers); `logo_hat_at` unchanged API.
- `tools/christmas/make_hats.py`: paints each variant once (4.5 px/unit) and writes `<key>.webp` per photo (about 2x display size; wall photos sized for their tiles), `hats.json` same fields (`f, iw, ar, ax, ay`) so `xmas.js putHat / wallHats / hatSym` are unchanged.
- `tools/build-christmas.py`: `rehat()` fallback regex also finds the new hat group.
- `tools/christmas/photo-hats.json`: 5 placements, `_about` text.
- Generated: `christmas/hats/*.webp` (+ removed *.svg), `christmas/xmas.js`, logos, icons, `events/art.js` (XM-HAT), `app/icon-*-xmas.png`, `sw.js`, `index.html` (hash only).

## Evidence

- `hat-sheet-big-before-after.jpg` - old vs new at 700 px, the 8 per-snake variations, real sizes (brim 16/30/50/90 px) on dark, light and a photo.
- `per-photo-whole-before-closeup-after-closeup-1..6.jpg` - every photo with a hat: whole photo (new), close-up old (old placement), close-up new.
- `before-photo-hats-sheet.jpg` / `after-photo-hats-sheet.jpg` - the repo's hat-sheet tool.
- `before-left-after-right-cover-hat-desktop.jpg`, `-home-desktop.jpg`, `-home-phone.jpg` - the live cover (Amazon tree boa) desktop + phone.
- `before-left-after-right-header-logo-2x.jpg`, `-event-card-2x.jpg`, `-app-icon-hat-zoom.jpg`, `before-top-after-bottom-logos-icons-16-32-48-180.jpg`, `before-top-after-bottom-name-mini-hats.jpg` (different random cards before/after; the hat is what to compare).

## Tests (12 Dec, shared machine)

| Test | Result |
|---|---|
| tests/xmas-v699.js | ALL PASSED |
| tests/christmas-r4.js | ALL PASSED (77) |
| tests/xmas-h12-h15.js | ALL PASSED |
| tests/favicons-v698.js (`http://127.0.0.1:9204/`) | ALL PASSED (31) |
| tests/festival-logos.js | 55 passed, 0 failed |
| tests/achievements-v680.js (PORT=9204) | 1 FAILED: "Back from an event goes to the trophy list" - achievements panel navigation; no achievements/ or events files it uses were changed here (only events/art.js's generated hat string). Not re-run against the old build. |

Console: no page errors on home desktop/phone (only the test harness's blocked outside requests).

## Performance

Hat files: 27 WebP = 436 KB in the repo (old: 27 SVG x 8.8 KB = 238 KB). On a homepage load the 5 hats used (cover +
4 wall photos) are ~150 KB vs ~44 KB before; in exchange no SVG filters (turbulence/displacement/blur) are run for them
when painted. Logo hat adds ~20 KB (base64) to christmas/xmas.js and to each Christmas logo SVG. Not measured with
tools/perf/measure.js (machine shared; FCP/LCP numbers were not reliable last round either).

## Not done / uncertain

- The opening photo wall could not be screenshotted live in headless runs (the opening is skipped/finished before the
  wall shows); wall hats were checked with the sheet tool, which uses the same placement maths (cover-fit, centred).
- The hat is now a raster inside the logo SVGs: crisp up to the 512 px app icon (painted at 2 px/unit), would soften if
  someone scaled the logo far beyond that.
- `tools/render_hats.mjs` and `tools/christmas/hat-render.html` (old 3D pipeline) are unused; left in place.
- The artifact build (`tools/build_artifact.py`) already embeds non-SVG hats as `data:image/webp`; a full artifact build
  was started offline but stopped early on the missing sightings snapshot, so it is not verified here.
- Eduardo has not seen it yet.
