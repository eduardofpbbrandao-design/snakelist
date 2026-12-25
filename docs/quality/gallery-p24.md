# gallery-p24: several real photos per species (24 Dec 2026)

Eduardo: "Snakelist should let you see more than one photo." Brief points 3-13 (multi-photo galleries), plus the extra request
from the same day: a "View All Photos" grid on species pages. Row `D24-GALLERY`. Status: TESTED - NOT DEPLOYED (worktree branch).

## Audit (what existed)

- Every species had **at most one** photo. `#photo-index` in `snakelist-synced.html` holds one record per species
  (`[sheet, n, credit, band, inat photo file, source url]`); `species-photos/p<N>.jpg` are 25-photo sprite sheets and
  `species-photos/t/<sheet>-<n>.webp` the per-card copy of that same single photo (25 per sheet, not 25 per species).
- The app's photo viewer (`.photo-lightbox`, p23 arrows/counter/keys/swipe) iterated over **the next snakes in the list**
  ("1 / 9" = 9 Pantherophis cards), not over photos of one snake. Screenshot: `docs/evidence/gallery-p24/before-app-viewer-desktop.jpg`.
- Species pages (`build_species.py` -> `species/*.html`, `species/sp.js`) showed one hero photo (iNaturalist open-data copy
  or SnakeList's own tile) and a single-photo zoom viewer (`.sp-lb`). No-photo pages looked one photo up live.
- Photo counts, living species (4,284), before: **0 photos: 2,436** (1,180 none + 1,256 hidden for licence) · **1 photo: 1,848** · **2+: 0**.
  (301 fossil + 5 extinct species show the honest "no verified image" illustration; unchanged.)

## After

- Photo counts, living species, after: **0: 2,279 · 1: 1,135 · 2+: 870**. 937 species gained photos, **3,424 new photos**;
  157 species that had no usable photo now have at least one (their page leads with it). Cap: 8 per species, the
  existing SnakeList photo included (first round).
- By size: 297 species +1, 156 +2, 72 +3, 68 +4, 42 +5, 36 +6, 227 +7, 39 +8 (the +8 ones had no built-in photo).
- Corn Snake: 8 photos (its card photo + 7). Example evidence: `after-species-desktop.jpg`, `after-species-viewall-desktop.jpg`.

## Sources, licences, verification (point 9)

- Source: **iNaturalist only** (api.inaturalist.org, reachable). Wikimedia Commons answered HTTP 429 (rate limited) from this
  machine, so it was not used this round.
- Rules applied by `tools/gallery_photos.py` (records in `data/gallery-photos.json`, compact copy `species-photos/gallery.json`):
  research grade; photo licence **CC0 or CC BY only** (2,926 CC BY, 498 CC0); observation annotated **Alive** (never a dead
  snake; same rule as the pages' own live lookup) and not annotated as shed skin / bone / track / egg; photo not hidden or
  flagged; at least 800 px long side, 480 px short side, aspect 0.5-2.2; never one of the NOSHOW photos.
- **Species verified by taxon id, not name**: all 4,248 active iNaturalist species under Serpentes were listed; a SnakeList
  species is matched only when its catalogue name equals the iNaturalist species name exactly (no synonym matching - an old name
  can cover a later split); every observation is re-checked: its taxon must be that taxon id or a subspecies of it. 0 mismatches
  in a post-check (subspecies names all start with the species name; matched names all equal the catalogue).
- **Duplicates**: one photo per observation; never the species' existing photo (same photo id); never two photos by the same
  photographer within 3,000 photo ids (same outing, very likely the same snake - this caught e.g. a second photo of the Vipera
  latastei card snake); at most two per photographer. 3,424 photos, 3,424 distinct ids.
- **Credit** with every photo: photographer (iNaturalist attribution name), link to the photo on iNaturalist, licence linked to its
  deed (CC BY 4.0 / CC0 1.0), "Resized" (or "Cropped" on a page hero).
- **Labels only from source data**: Adult 1,389 · Juvenile 478 · Female 45 · Male 44 (iNaturalist annotations) · subspecies on 291
  (the observation's own taxon). Colour form, habitat and "ID close-up" are **not recorded** by iNaturalist, so they are never
  labelled or used as groups - that part of point 3 is not met by data and is not faked.
- **Images are not copied into the repo**: pages show iNaturalist's open-data copies (square 75 px thumbnails, small 240 px in the
  View all grid, medium 500 px on the page, large 1024 px full screen, original only when zoomed) - as the species pages already do
  for their hero. Repo growth: about **0.8 MB of records** (`data/gallery-photos.json` 0.53 MB, `species-photos/gallery.json` 0.26 MB),
  +34 KB in the app, ~0.5 MB across 934 rebuilt species pages, 2.1 MB of evidence screenshots. 0 new image files.

## Points

| # | Status | How | Evidence | Weak |
|---|---|---|---|---|
| 3 multiple photos | Done (870 species with 2+) | iNaturalist research-grade CC0/CC BY, taxon-id verified | photo counts above; `after-species-desktop*.jpg` | Adults/juveniles/subspecies only where recorded; no colour-form/habitat/close-up data. Many photos show the snake held in a hand (genuine wild records; no data field to filter that) |
| 4 arrows | Done | round 44 px dark-green glass buttons with a chevron (same family as the p23 viewer arrows), brighter + 6 % larger on hover, dim at the ends; track slides 0.42 s ease-out; swipe follows the finger; arrow keys when the gallery has focus and always in full screen | gallery-p24 C/D, `after-species-desktop-photo2.jpg` | Arrows always visible (80 % opacity until hover on desktop) |
| 5 counter | Done | "Photo 2 of 8" (+ " · Juvenile" etc. when recorded), computed from the data, never hard-coded; one photo -> no arrows, no counter | test: counter == 1 + records in gallery.json on app and page | - |
| 6 thumbnails | Done | 56 px rounded row under the page photo (tablet/desktop), 40 px row beside the zoom buttons in the app viewer; hidden on phones (swipe) | `after-species-desktop.jpg`, `after-app-viewer-desktop.jpg` | - |
| 7 fullscreen | Done | app: the existing viewer now steps through the snake's photos (zoom, credit, See more info, 3D, Compare kept); page: viewer in the page's `.sp-lb` look with arrows, counter, name, credit + licence + source, See more info (jumps to Quick facts), Explore in 3D, zoom, swipe | `after-species-fullscreen-*.jpg`, `after-app-viewer-*.jpg` | - |
| 8 same component | Done where photos open | every photo opener goes through the one app viewer (cards, search results, map lists/previews, Sightings) -> all get the gallery; cards: small "▣ 8" count on the photo, bottom-left; species pages: full gallery | `after-card.jpg` | Map preview boxes have no count badge (kept minimal, as asked); app cards of the 157 species that newly have photos still show "No openly licensed photo yet" (their pages show the photo) |
| 9 more photos | Done (iNaturalist) | see Sources | `data/gallery-photos.json` | Commons not reachable (429) |
| 10 design | Done | rounded 18-24 px page photo (unchanged), 14 px viewer, calm green glass, Inter/Fraunces, no neon, no gradients, no layout jump (thumbnail row's height is in the page HTML) | screenshots | Needs Eduardo's eye |
| 11 responsive | Done | phone: swipe (`touch-action: pan-y pinch-zoom`, so scroll and pinch stay), 40 px arrows, counter visible, no overflow at 360/390/412; tablet 768 thumbnails; desktop arrows + keys | gallery-p24 F (5 widths), D | - |
| 12 loading | Done | only current + neighbours requested (tested on app and page), thumbnails lazy, grid lazy, large copies of neighbours preloaded in full screen, spinner while loading, "could not be loaded - see it on iNaturalist" fallback | gallery-p24 A/C lazy checks | Relies on iNaturalist's CDN being up (thumbnail errors fall back to an empty tile) |
| 13 tests | Done locally | `tests/gallery-p24.js` 77/77 | below | Not verified on the live site (not deployed - lead's job) |
| View all photos | Done | "View all N photos" pill at the end of the thumbnail row (on phones on its own); a grid of every photo at its own shape (CSS columns, nothing cropped), counter + photographer + licence on each, groups Adults / Juveniles / "Life stage not recorded" only when iNaturalist's annotations give more than one; photo -> full screen; Esc back to the grid, then the page; only with 2+ photos | `after-species-viewall-desktop.jpg`, test C | - |

## Behaviour change (on purpose)

The app viewer's arrows used to go to the next snake in the list (p23). The owner asked for arrows that browse ONE snake's photos
and none when there is only one photo, so the arrows/keys/swipe now go through that snake's photos. `tests/photo-p23.js` was
updated accordingly (it now opens a Pantherophis card with several photos and checks Next/keys/swipe stay on that snake).
The claude.ai artifact copy can't reach outside sites, so there the viewer keeps the old behaviour (gallery code returns early).

## Tests (own server, port 9721, one at a time; machine load average ~30)

- gallery-p24: 77 passed, 0 failed.
- photo-p23 (updated): 28/28 at lower load; the last two reruns (load average ~30) 26/28: B swipe and B double-tap. A probe
  of the same swipe measured 895 ms between touch start and end inside the page (the viewer's swipe rule is < 700 ms, the
  double-tap rule < 320 ms) - the machine, not the code; the same swipe passes in gallery-p24 B and passed earlier.
- home-p23 94/94 · first-photo-and-map-arrow 113/113 · mobile-p18 221/221 · buttons-p18 264/264 · lang-cards-p23c 20/20 ·
  catalog-p23 56/56 · shell-v698 173/173 (ALL PASSED).
- map-p23: last run 59/60 - "H flick up -> collapsed" (the map bottom sheet's flick gesture, timing-based, map helper's area).
  Earlier runs failed in its live iNaturalist checks while the photo fetch was using the API, and on a "since yesterday" label
  near midnight UTC; none of this touches the gallery code.

## Files

`tools/gallery_photos.py` (fetch + build), `tools/gallery_p24_page.js` / `.css` (page gallery, copied into sp.js / sp.css by
`build_species.py`), `build_species.py` (data + thumbnail row in pages; lead photo for no-photo species), `snakelist-synced.html`
(`#sl-gallery-p24-css`, `#sl-gallery-p24-counts`, `#sl-gallery-p24`; small hooks in `#sl-photo-p23` and `window.SL_PHOTO_HQ` in the
base viewer so zooming loads the right original), `species-photos/gallery.json`, `data/gallery-photos.json`, `tests/gallery-p24.js`.
