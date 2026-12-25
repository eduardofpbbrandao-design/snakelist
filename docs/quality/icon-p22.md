# D22-LOGO - the standalone S icon (favicon / app icon)

**25 Dec 2026: APPROVED by Eduardo and swapped in (helper branch, TESTED - NOT DEPLOYED) - see docs/quality/ui-approved-p25.md.**
The durable way below was used: the generator is now `tools/icon_s.py` (called by tools/make_favicons.py and, for the Christmas icon,
tools/build-christmas.py), and the pixel drawings are now `brand/snakelist-icon-16.txt` / `-16-xmas.txt`. Everything below is the
original 22 Dec proposal write-up.

Original status: PROPOSAL - waiting for Eduardo's approval. No file the live site uses was changed (favicon.svg,
favicon.ico, app/*, christmas/*, the manifest and the wordmark logo are all untouched). Everything new is in
`design/icon-p22/`; the previews are in `docs/evidence/icon-p22/`.

Eduardo (22 Dec): "The standalone SnakeList S logo has an eye that looks much too large. This is especially noticeable
in browser tabs and other small icons ... Use appropriately optimized icon variants for small sizes. Do not simply
shrink a complicated large logo. Preserve the recognizable SnakeList S design ... Show me the favicon previews at actual
browser-tab size before replacing the approved icon."

| Part | Verdict | Why |
|---|---|---|
| Eye at 16 / 32 px (tabs) | REDESIGN | the small drawing *enlarged* the eye on purpose (v6.98): 48 % of the head's width |
| Eye at 48 px and up | POLISH | 31 % of the head's width - a bit big and "cartoon"; made ~23-26 % |
| Head at 16 / 32 px | POLISH | blown up x1.26 for small sizes; now x1.12 and a touch slimmer |
| S curve at 16 / 32 px | REDESIGN | was the logo's outline with a 9-unit stroke round it (lumpy); now a smooth outline rebuilt from the logo's own centre line |
| 16 px | REBUILD | was the 32 px drawing shrunk (blurred); now placed pixel by pixel |
| Markings (scales) | KEEP at 192/512, POLISH at 48/96, REMOVE at 16/32 | at 48 full-strength markings turn into mud; softer (opacity .68 -> .45) they still read as the logo's pattern |
| Tile, gradient, rim, colours, S silhouette, tongue, neck line | KEEP | they are the identity and already look good |
| Christmas icon | same fixes | December version, with the same Santa hat (16 px: a pixel-drawn hat) |

## What was wrong (measured from the SVG geometry)

The head shape in all versions is the logo's head path: 59.1 units long, 33.1 units wide (before any scaling).

| Size tier | Eye diameter / head width - before | after |
|---|---|---|
| 16 px (tab, 1x) | ~48 % (eye r 7.9 in a head scaled x1.26) -> a 2 px dark blob in a ~4 px head | **25 %**: 1 pixel in a 4-pixel-tall head |
| 32 px (tab, retina) | ~48 % -> a 3 x 3 px dark blob | **~27 %**: a 2 x 2 px block on the pixel grid in a ~7 px head |
| 48 / 96 px | 30.5 % (r 5.05) | **25.7 %** (r 4.0, head 6 % slimmer) |
| 180 / 192 / 512 | 30.5 % (r 5.05) | **22.8 %** (r 3.55, head 6 % slimmer) |

Head length as a share of the S's height: small drawing 50 % before -> 45 % after (the logo itself is 43 %).
Eye placement: same spot along the head (about a quarter of the head length back from the snout, upper third), moved
0.6 units forward and 0.5 down so it no longer touches the top edge of the head.

Root cause: `tools/make_favicons.py small_mark()` (v6.98, 8 Dec) deliberately made "a bigger head and eye" for
16-40 px (`r="7.14"` -> `r="7.9"`, head `scale(1.26)`), and the same small drawing served both 16 and 32 px.

Older versions: the repository's history is shallow (671 commits back to late November). The only earlier icon in it
(28 Nov, `7f0074629`) had the same oversized eye, so there is no "last good" icon to go back to; the proposal is based
on the logo itself (brand/snakelist-icon.svg), which is the recognisable SnakeList S.

## What changed (proposal)

One master SVG with four drawings, picked by the size the icon is drawn at (an SVG used as an icon is its own viewport):

| Drawn at | Drawing |
|---|---|
| up to 20 px (16) | `pix16.txt`: every pixel placed by hand - 3-pixel body, 1-pixel eye, no markings, no tongue, a darker pixel where the neck meets the head |
| 21-40 px (32) | smooth S (1.12 x the logo's body width), head x1.12, eye a 2 x 2 px block snapped to the 32 px grid, no markings, no tongue |
| 41-100 px (48, 96) | the logo S, all markings at lower opacity, eye r 4.0, tongue 1.35 x thicker so it survives |
| over 100 px (180, 192, 512) | the logo S exactly (markings, tongue), eye r 3.55, head 6 % slimmer |

Colours are unchanged (#66c75c S, #123320 eye / neck line, the same green tile gradient and rim). The 16 px drawing
uses one in-between green (#3f8f4a) for soft edges.

## Files (all new, under design/icon-p22/)

- `make_icons_p22.py` - generator (reuses the live pieces from tools/make_favicons.py, read only)
- `pix16.txt`, `pix16-xmas.txt` - the hand-placed 16 x 16 drawings (normal / Christmas)
- `snakelist-icon-p22.svg` - proposed master (replaces favicon.svg)
- `xmas-icon-p22.svg` - proposed Christmas master (replaces christmas/xmas-icon.svg)
- `icon-16.svg`, `icon-32.svg`, `icon-48.svg`, `icon-large.svg` - each size drawing on its own
- `icon-light-s.svg` - proposed version of app/icon-light-s.svg (the S on the light tile, species pages' header)
- `favicon.ico` (16 + 32 + 48), `xmas-favicon.ico`
- `png/` - favicon-16/32/48/96, apple-touch-icon-180, icon-192, icon-512, icon-maskable-512 (safe zone 80 %),
  xmas-icon-16/32/48/180/192, icon-512-xmas, icon-maskable-512-xmas
- `previews.js` - draws the previews below

## Previews (docs/evidence/icon-p22/)

- `tabs-16px-1x.png` - Chrome-style tab strip, light + dark browser theme, current vs proposed at true 16 px, with 8x pixel view
- `tabs-32px-2x.png` - the same on a retina screen (32 px icon in a 16 css px tab), with enlarged view
- `tabs-xmas-16px-1x.png` - the Christmas icon in the tab strip
- `ladder-true-size.png` - 16 / 32 / 48 / 192 / 512 at true size, current vs proposed
- `small-sizes-enlarged.png` - 16 / 32 / 48 enlarged (normal and Christmas), current vs proposed
- `ladder-xmas-true-size.png` - Christmas 16 / 32 / 48 / 192
- `home-screen.png` - iPhone 180 and Android 192 at true size, and on a phone home screen

## Tests done

- Every PNG was drawn by Chromium from the SVG as an `<img>` (how a browser draws a favicon), so the size-based drawing
  switch was exercised at 16, 32, 48, 96, 180, 192 and 512; each was looked at enlarged.
- favicon.ico checked: contains 16, 32 and 48.
- NOT tested: a real browser's tab with the proposed icon installed (it is not live). Not tested in Safari/Firefox.

## Known limits / honest notes

- The proposed master SVG is 44.6 KB (the live one is 27.3 KB): the logo outline is in it twice (48 px and large
  drawings). Could be reduced with `<use>` later; gzip makes it ~15 KB.
- If a browser draws the SVG favicon at 16 css px on a 2x screen with the SVG's viewport at 16 px, it shows the 16 px
  pixel drawing doubled (still sharp) instead of the 32 px drawing. The live icon has the same behaviour.
- In `icon-light-s.svg` the S is placed smaller on the tile (as in the live file), so the 32 px eye is not exactly on
  the pixel grid there.
- The wordmark logo (brand/snakelist-logo-*.svg, header logo) still has the r 5.05 eye. It was not touched (not allowed
  in this round). If Eduardo likes the smaller eye, the same r 3.55 could be proposed for it separately.

## Swap-in steps (only after Eduardo approves)

Durable way (so later builds keep it - build-christmas.py regenerates christmas/xmas-icon.svg from tools/make_favicons.py):

1. `git mv design/icon-p22/pix16.txt brand/snakelist-icon-16.txt` and `git mv design/icon-p22/pix16-xmas.txt brand/snakelist-icon-16-xmas.txt`.
2. In `tools/make_favicons.py` replace `big_mark`, `small_mark`, `STYLE`, `master` and `xmas_master` with the p22 versions
   (`large_mark`, `medium_mark`, `small_mark`, `pixel_mark`, `pixel_mark_xmas`, `STYLE`, `master`, `xmas_parts`,
   plus the helpers `centre_line`, `smooth_body`, `head_group`, `neck_line`, `_markings`, `eye_tile`) and point the
   pixel files at brand/. Keep its output names and the `render`, `app_tile`, `maskable` code.
3. `python3 tools/make_favicons.py` -> favicon.svg, favicon.ico, app/favicon-16.png, app/favicon-32.png,
   app/favicon-48-b.png, app/favicon-96-b.png, app/apple-touch-icon-b.png, app/icon-192-b.png, app/icon-512-b.png,
   app/icon-maskable-512-b.png.
4. `python3 tools/build-christmas.py` (writes christmas/xmas-icon.svg), then `node tools/christmas-icons.js` and
   `node tools/app-icons-xmas.js` (Christmas PNGs and app/icon-*-xmas.png).
5. Copy `design/icon-p22/icon-light-s.svg` to `app/icon-light-s.svg` (species pages' header).
6. `python3 build-site.py` (the manifest's `?v=` hashes update by themselves), restore the date-only files, commit.
7. Favicons are cached hard by browsers and the `<link rel="icon">` addresses have no `?v=`: consider adding `?v=p22`
   to the favicon links in snakelist-synced.html / build-site.py so visitors see the new icon soon.
8. Check on the live site: tab icon (light + dark browser), bookmark, Add to Home Screen, and in December the Christmas icon.

Quick way (no generator change - but the next build-christmas.py run would put the old Christmas icon back):
copy `snakelist-icon-p22.svg` -> `favicon.svg`, `favicon.ico` -> `favicon.ico`, and `png/favicon-16.png` ->
`app/favicon-16.png`, `png/favicon-32.png` -> `app/favicon-32.png`, `png/favicon-48.png` -> `app/favicon-48-b.png`,
`png/favicon-96.png` -> `app/favicon-96-b.png`, `png/apple-touch-icon-180.png` -> `app/apple-touch-icon-b.png`,
`png/icon-192.png` -> `app/icon-192-b.png`, `png/icon-512.png` -> `app/icon-512-b.png`,
`png/icon-maskable-512.png` -> `app/icon-maskable-512-b.png`; Christmas: `xmas-icon-p22.svg` -> `christmas/xmas-icon.svg`,
`png/xmas-icon-{16,32,48,180,192}.png` -> `tools/christmas/` and `christmas/`, `png/icon-512-xmas.png` and
`png/icon-maskable-512-xmas.png` -> `app/` (and `png/xmas-icon-192.png` -> `app/icon-192-xmas.png`).
