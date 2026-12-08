# Photo licences: quality report (December 2026)

Area: photo licences, photo credits and the iNaturalist feed. Rule source: `tools/licence/policy.py` (one file, used by every
script). Audit: `docs/licence/PHOTO-AUDIT.md` (readable) and `docs/licence/photo-audit.json` (every photo). Screenshots:
`docs/evidence/licence-v698/`.

## The rule

- An iNaturalist photo is shown only when its `license_code` is exactly `cc0` or `cc-by` (case-insensitive, any version).
  The only exception is a permission row, with a date and evidence, in "Granted permissions" at the end of
  `docs/PHOTO-PERMISSIONS.md`. There are none so far.
- Photos from elsewhere (Wikimedia Commons, journals, Zenodo, GBIF, Flickr) are kept when they are CC0, public domain,
  CC BY or CC BY-SA. NC, ND and all-rights-reserved photos are hidden, and photos with an unknown licence are hidden and
  flagged for review.
- Nothing is deleted. A hidden photo keeps its tile and sheet files and its record, which moves to `"hidden"` with the
  reason in `"hiddenWhy"`.
- Every shown photo carries a compact credit: `Photo: <creator> · <source, linked> · <licence + version, linked to its
  deed> · Cropped`. CC0 photos are credited the same way. No credit says or implies that SnakeList owns or endorses the
  photo, and the credits page says so plainly.

## What changed, item by item

### 1. Disallowed species photos hidden (app cards, viewer, species pages, quiz, "Has photo")

- **Problem:** 1,268 iNaturalist species photos were CC BY-NC, CC BY-SA or CC BY-NC-SA, and 2 had no known licence. All
  of them were shown.
- **Root cause:** the old rule allowed iNaturalist CC BY-SA, and it showed NC photos while permission was waiting.
- **Change:**
  - `tools/licence/apply_policy.py` (idempotent, `--dry-run`) moves those records from `items` to `hidden` in the app's
    `#photo-index` (now 1,780 shown and 1,269 hidden).
  - A card with a hidden photo shows "No openly licensed photo yet".
  - Species pages show the same placeholder and explain it.
  - The "Has photo" filter, the quiz and the viewer only use `items`.
  - The cards' live iNaturalist photo lookup (`SL_EXTRA_PHOTOS`) now asks for CC0 / CC BY only, so a hidden species can
    still get an allowed photo live. Its cache key was bumped to v5, so old cached NC photos are dropped.
- **Restored:** `mastigodryas-bruesi`. Its photo (iNaturalist photo 729226161) is now CC0 on iNaturalist, as the API
  showed on 8 Dec 2026, so its stored licence was updated and it is shown again.
- **Screenshots:** `before/after-{desk,phone}-card-hidden.jpg`, `before/after-{desk,phone}-species-hidden.jpg`.

### 2. Compact credit everywhere a photo is shown

- **Where:** app photo viewer (`openPhoto`), species pages (figcaption, sources paragraph), credits page
  (`species/photo-credits.html`), All About Snakes figures, Following feed, map sighting panel, sightings preview cards,
  Sightings journal (`sightings/sj.js`) and the species pages' live photo (sp.js).
- **Change:** each place now shows "Photo: X · iNaturalist · CC BY 4.0 · Cropped". The source links the photo or
  observation, and the licence links its deed. The cards' live photos say "Resized" rather than "Cropped".
- **Opening photos:** credits were rewritten to the same form. The hero list lost the 3 photos that are not allowed
  (`ahaetulla-prasina`, `natrix-natrix`, and the retired `rough-green-hq`). The fallback hero is now
  `corallus-hortulana`. The pool marks `licenceStatus`, and `tools/hero_pool.py` skips anything not allowed, so 17 remain.
- **Family chips:** 22 of the 25 chip photos are not allowed. They moved to `data/licence/hidden-family-photos.json`, and
  those chips show no photo.
- **Wikipedia:** the Following tab no longer uses the Wikipedia thumbnail, because its licence is unknown.
- **Screenshots:** `before/after-{desk,phone}-species-credit.jpg`, `before/after-{desk,phone}-viewer-credit.jpg`,
  `before/after-{desk,phone}-feed-credit.jpg`.

### 3. Per-photo metadata

- `tools/photo_licences.py` writes these fields to `data/photo-licences.json` for every photo, whether shown, hidden, hero
  or family chip: `photoId`, `sourceUrl`, `observationUrl`, `creator`, `licenceCode`, `licenceVersion`, `versionFrom`,
  `licenceLabel`, `licenceUrl`, `modifications`, `checked`, `checkedBy`, `status`, `statusReason` and `shown`.
  `commercialOK` is kept for older readers.
- `checked` / `checkedBy` come from `docs/licence/photo-audit.json` when the audit verified the photo. Otherwise they
  record the import date.
- The import script `tools/import_photo_batch.py` now refuses any row that the rule does not allow, and reports
  `REFUSED ...` (tested with a dry run). New photos never take a hidden photo's slot, so a hidden file is never
  overwritten.

### 4. Observation licence is separate from photo licence (minimal facts)

- **Decision:** a record that is not CC0 / CC BY (most are CC BY-NC, iNaturalist's default) shows only:
  - species, date and quality grade
  - a coarse place (the last two comma parts of iNaturalist's place name, for example "Braga, Portugal")
  - the observer's name, the observation id and the link back
- Its notes and full place text are never shown. The photo still follows its own licence, so a CC BY photo on an NC
  record is shown with its credit.
- **Where:**
  - the map sighting panel (`obsHTML` / `obsHTML2` notes are gated by `SL_LIC.obsOk`)
  - Following (`sightings()`)
  - the sightings preview (`fromInat`)
  - the Sightings journal (`inatObs` / `openInat`), which adds a "Record: Only basic facts..." row
- **Why:** facts such as species, date and place are not covered by copyright, but notes and detailed descriptions can
  be. A coarse place also avoids republishing more of the record than a link needs.
- **Screenshot:** `after-*-feed-hidden.jpg` (records 8103 / 8106 / 8107).

### 5. Obscured and private positions

- **Change:**
  - When iNaturalist marks a position obscured or private (`obscured`, `geoprivacy` or `taxon_geoprivacy` not open),
    SnakeList rounds it to 0.1° (about 11 km) before showing or mapping it.
  - The text reads "About ... (the exact spot is hidden by iNaturalist)" (`fmtCoord(lat, lon, rough)` and the 4 places
    that call it).
  - The Sightings journal rounds it the same way.
- **Note:** iNaturalist already returns obscured coordinates for these records. The rounding is a second guard, so the
  page never prints many decimals that look precise.

### 6. iNaturalist API use

- **Audit script:** at most 1 request every 1.05 s, answers cached in `SL_INAT_CACHE`, and a User-Agent with no personal
  data (`SnakeList-photo-licence-audit/1.0 (+https://snakelist.com)`).
- **App:**
  - The Sightings journal caches its single request for 30 minutes.
  - The extra-photo background loop waits 2.2 s between requests (was 1.3 s).
  - Every lookup asks for `photo_license=cc0,cc-by`, so small payloads come back.

### 7. Audit (`tools/licence/audit_photos.py`)

- **What it covers:** species photos (shown and hidden), opening pool and retired heroes, family chips, new-species
  figures, habitat photos and the pictures inside the app's CSS.
- **How it checks:** it verifies against the iNaturalist API v2 in batches of known observation ids, and with a taxon
  search for shown iNaturalist species. Flags: `--offline`, `--no-taxon-search`, `--max-requests`.
- **Result (8 Dec, full run with taxon search, 1,599 API requests at most 1 per second):** 2,180 allowed, 1,292
  disallowed and 30 to review. Of the 1,625 iNaturalist photos shown, 1,540 were confirmed CC BY or CC0 on iNaturalist
  itself (1,258 CC BY, 282 CC0). No species, hero, family or habitat photo is shown without being allowed. Full numbers
  are in `docs/licence/PHOTO-AUDIT.md`.
- **Ported licences:** `policy.norm` now reads Wikimedia's ported licences ("CC BY-SA 3.0 igo", "CC BY 3.0 br", ...) and
  links them to their own deed.

## Tests

- `tests/licence-photos.js` (new; `PORT=9007 node tests/licence-photos.js docs/evidence/licence-v698 after`) passes every
  check on desktop 1366 and phone 390. It covers:
  - the species page credit and deed link
  - no ownership claim
  - an NC photo absent from its page
  - the placeholder
  - the hidden card
  - the viewer credit
  - the feed showing CC BY / CC0 photos and hiding NC / SA / unlicensed ones
  - a CC BY photo on an NC record
  - minimal facts
  - obscured rounding
  - no script errors
- Fixture: `tests/fixtures/inat-licence.json`, with made-up observations 8101-8107.
- The related older tests were run before and after (logs in the helper's scratchpad). Six tests were updated for the
  new rule because their fixtures used CC BY-NC photos or a species whose photo is now hidden: `sightings-v679` (S13),
  `map-sightings`, `sightings2`, `sightings-card`, `species-v679` and `new-filters`.
- Script syntax: all 107 scripts in `index.html` and `sightings/sj.js` parse.

## Still uncertain or not done

1. **85 shown iNaturalist photos could not be confirmed on iNaturalist.** Most stored photos have only a photo id, and
   the API has no lookup by photo id, so they are checked with a taxon search (1 request per species, about 30 minutes),
   which only sees a species' 200 most-voted CC0 / CC BY photos. Not confirmed:
   - 64 photos were not found that way
   - 13 photos are no longer on their observation
   - 8 photos have no observation recorded
   They keep their stored CC BY / CC0 licence. This means "not confirmed", not "wrong".
2. **3 photos changed licence on iNaturalist since import.** One is now CC0 and was restored. Two are now CC BY-NC-SA and
   stay hidden. Licences can change at any time, so the audit should be rerun before each release.
3. **14 records have an observation id whose photos no longer include the stored photo.** 13 of them are shown (stored as
   CC BY / CC0). The photographer may have removed or replaced the photo, so they are worth a manual look.
4. **24 pictures inside the app's CSS have no recorded origin:** type chips, continent chips and the opening's
   photo-wall images (listed one by one in `docs/licence/PHOTO-AUDIT.md`). They are kept, because they are part of the design, and
   listed for review. Replacing them is Eduardo's call.
5. **2 species photos have an unknown licence** ("Photo sent to SnakeList" for natriciteres-bipostocularis, "S. Blair
   Hedges" for tetracheilostoma-carlae). Both are hidden until a written permission or licence is found.
6. **iNaturalist licence codes carry no version.** iNaturalist links them to the 4.0 deeds (CC0 to 1.0), so 4.0 / 1.0 is
   shown and recorded with `versionFrom`. Some non-iNaturalist "CC BY" photos have no stored version. They show no
   version, and their link goes to the 4.0 deed.
7. **Browsers cannot set a User-Agent**, so the app's own iNaturalist requests carry the browser's.
8. **The map's city-count features fire many parallel iNaturalist count requests**, more than 1 per second. That part
   belongs to the map helper and was not changed.
9. **Some credits are less complete than the rest:**
   - A family chip's credit is only in its aria-description and on the credits page, because the chip is too small for a
     visible line.
   - Opening photo credits are plain text with no deed link.
10. **8 All About Snakes figures were left out** because their species has no allowed photo now: bitis-peringueyi,
    boa-constrictor, boaedon-fuliginosus, crotalus-cerastes, laticauda-colubrina, pareas-carinatus,
    psammophis-schokari and rhinophis-philippinus.
11. **Species pages with a hidden photo now show the placeholder**, so about 1,270 species lose their photo. The "Has
    photo" filter count drops from about 3,050 to 1,780. This is what the rule requires. Asking photographers for
    permission (`docs/PHOTO-PERMISSIONS.md`) or finding CC0 / CC BY replacements will bring photos back.
12. **The opening's Santa hats are drawn per photo.** The removed opening photos no longer appear, so their hats are
    unused.

## Changed in `snakelist-synced.html` (for merging)

- **New script before `#photo-index`:** `window.SL_LIC` (`ok`, `norm`, `label`, `deed`, `who`, `html`, `text`, `item`,
  `itemInfo`, `obsOk`, `obscured`, `coarse`, `coarsePlace`, `photos`, `esc`, `INAT_PARAM`).
- **`#photo-index` JSON:** `hidden`, `hiddenWhy` and `licencePolicy` added; 1,269 records moved out of `items`.
- **Photo script:**
  - `HID` / `window.SL_PHOTO_OFF`
  - `cardPhoto()` (`data-ph-off`)
  - CSS `.card[data-ph-off]::before`
  - the `openPhoto()` caption
- **Extra photos:** `sl-xphoto-v` 5, `bestSighting()`, background delay 2200 ms.
- **Following:** `photoHTML()`, `sightings()`, the feed render (`.fp-ow` / `.fp-cr`), and CSS `.fp-ow`, `.fp-cr`,
  `.fp-img`.
- **Map:** `sgPhotos()`, `sgShowPhoto()`, the `spotOf` credit, `obsHTML` / `obsHTML2` (notes and coordinates), and
  `fmtCoord()`.
- **Sightings preview:** `inatUrl`, `fromInat()` and `cardHtml`.
- **Opening:** the `SL_HERO_PHOTOS` / `SL_HERO_RETIRED` lists, the `/*HERO_POOL*/` block and the fallback hero file.
- **`#family-photos`:** 22 photos removed (kept in `data/licence/hidden-family-photos.json`).
