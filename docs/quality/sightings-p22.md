# Sightings with real iNaturalist observations (22 Dec 2026, area sightings-p22)

Branch work only: nothing is deployed, the version is not bumped. Evidence: `docs/evidence/sightings-p22/` (before-* = v7.15
as it is live; after-* = this branch, all real data from the iNaturalist API on 22 Dec 2026). Test:
`PORT=<port> PAGE=index.html node tests/sightings-p22.js <shot-dir>` (real API, no mocks).

## Classification

| Part | Decision | Why |
|---|---|---|
| My Sightings (journal, Map chip, Favourites, Seen list, trips, stats, Add sighting) | KEEP | Works; data keys untouched (`sl-sj-records`, `sl-sj-sessions`, `sl-sj-favs`, `sl-sj-photo:*`, ...). Sightings still opens here. |
| My Sightings > Map: its iNaturalist request | POLISH | It downloaded ~7 MB (v1, 120 full records) per visit. Now the same search via API v2 with `fields`: ~106 KB. Same records, same licence rule. |
| Section tabs (#sj-nav) | POLISH | 3 -> 4 sections (My Sightings, Community Sightings, Explore Map, Wild Feed). Selected state: soft 8 px sage surface + deep-green words; no pill container, no underline, no ring/shadow, same weight (no width change). |
| Community Sightings | REBUILD | Was only the members' part, which shows "opens soon" (backend not deployed) - an empty-looking page. Now opens on real iNaturalist observations; the members' part is one switch away and still honest. |
| Species Discovered | KEEP (moved) | Same view (community.js), reached from Community > SnakeList members ("Species discovered by members") instead of a top-level tab. |
| Explore Map | NEW | Real observations on SnakeList's own map (the Map tab's map, lent through `SL_SJ.mapShow`, like the My Sightings map). |
| Wild Feed | NEW | Vertical, scroll-snapped feed of CC0 / CC BY research-grade photos. Photos only. |
| Main Map tab Sightings layer (#sg-toggle) | KEEP | Not touched. |

## What a visitor sees

- **Community Sightings** (`?tab=sightings&sj=community`): the newest public snake observations with an openly licensed photo,
  24 at a time, Load more. Each card: photo (or an honest placeholder), common + scientific name, observer, observation date,
  place, iNaturalist quality grade, source badge "iNaturalist", photo credit (`Photo: <name> · CC BY 4.0 (deed link) ·
  iNaturalist`), See More Info (only when the taxon is a SnakeList species - opens its card's info), View on Map, View
  Original Observation (`https://www.inaturalist.org/observations/<id>`). "Showing the latest 24 of 128,937 public photo
  observations of snakes." Filters: place (iNaturalist places search), species / genus / family (taxa search limited to
  Serpentes), family list, ID (Any / Research Grade / Needs ID), and "Include observations whose photo can't be shown".
  On phones the filters fold under one "Filters" row that names the active filters.
- **Genus/family-level IDs** are never shown as a species: the title is the group ("Colubrid Snakes", "Family Colubridae"),
  a "Family-level ID" tag and the line "Identified only to family level - the species isn't confirmed."
- **SnakeList members** switch: sightings/community.js unchanged - "Community sharing opens soon" while its Firestore
  rules/functions are not deployed (SL-PUB2). No made-up members.
- **Explore Map** (`sj=explore`): the area in view is asked for when the map stops (700 ms); markers in natural colours
  (forest green = Research Grade, ochre = Needs ID, grey-green = Casual), dashed translucent rings for obscured positions,
  green clusters with counts (the shared map's 30 px grouping). A marker opens a compact popup (photo, names, observer,
  date, place, ID status, source, See More Info, Original observation); a cluster lists its observations. Legend, status
  line ("Showing the latest 100 of 93,017 public observations of snakes in this area - zoom in to see more of them"),
  the map's own zoom buttons, the same filters. A card's View on Map opens Explore Map, flies to the observation, rings it
  and opens its popup.
- **Wild Feed** (`sj=feed`): Discover (random), Recent Observations, Featured Photography (most faved), Picked for You.
  Each post: large photo, names, place + date, `Photo: <name> · licence · observed by <login> on iNaturalist`, Save
  (favourite sightings, `sl-sj-favs`), See More Info, View on Map, Mark Species Seen (only on tap: it presses the species
  card's own Seen button; an already-seen species just says so), Explore in 3D (only when `SL_3D_FOR` finds a model),
  Original. Picked for You is OFF until the visitor ticks "Use what's on this device" (stored as `sl-sji-pick`); it uses
  only the Following list and the journal's species on the device and sends only a species name to iNaturalist's search.

## API use, rate limits, caching

- Observations: `https://api.inaturalist.org/v2/observations` (official API v2) with
  `fields=id,uri,quality_grade,observed_on,place_guess,obscured,geoprivacy,taxon_geoprivacy,geojson,public_positional_accuracy,
  license_code,taxon.id,taxon.name,taxon.rank,taxon.preferred_common_name,user.login,user.name,photos.id,photos.url,
  photos.license_code,photos.attribution`. Measured 22 Dec: 100 records = 102 KB with v2 fields vs 6.4 MB with v1.
  - Community: `taxon_id=85553&verifiable=true&photos=true&photo_license=cc0,cc-by&order_by=created_at&order=desc&per_page=24`
    (+ `place_id`, `quality_grade`, a taxon id), next pages with `id_below=<last id>`.
  - Map: `...&order_by=observed_on&order=desc&per_page=100&swlat&swlng&nelat&nelng` (no box at whole-world view).
  - Feed: `quality_grade=research&photos=true&photo_license=cc0,cc-by&per_page=12` + `order_by=random` / `created_at` /
    `votes`; Picked for You adds `taxon_name=`.
- Search boxes: `https://api.inaturalist.org/v1/places/autocomplete?q=` and
  `https://api.inaturalist.org/v1/taxa/autocomplete?q=&taxon_id=85553` (results also filtered by `ancestor_ids` contains 85553).
- 85553 = Serpentes (checked: `/v1/taxa/85553` -> "Serpentes", suborder, "Snakes", 2,420,161 observations).
- One queue for every request: at most one request a second; each channel (list, map, feed, each search box) cancels its
  older request (AbortController); map moves debounced 700 ms, typing 450 ms; answers cached in memory and in
  sessionStorage (`sl-sji:<url>`, 15 minutes; on a full sessionStorage the old entries are dropped). 20 s timeout.
- Never "all observations": the count line always says how many of how many (`total_results`).

## Licences and attribution

- SnakeList's rule (docs/quality/licence.md, LC1) is stricter than "CC BY-SA allowed": iNaturalist photos only when the
  PHOTO's licence is CC0 or CC BY. Requests ask for `photo_license=cc0,cc-by`, and the code checks each photo again
  (`licOk`). Other photos are never shown ("Photo not shown here - its licence doesn't allow it. See it on iNaturalist.").
- Photos are hot-linked from iNaturalist's own URLs (square / medium / large), never copied.
- Each photo: credit with the photographer's name from iNaturalist's attribution, licence linked to its deed, link to the
  observation. Every view ends with "Observations from iNaturalist.org ..." and says SnakeList is not an official
  iNaturalist product.
- The observation's own licence still decides how much place text is shown (as in the Sightings map since v6.98): open
  records show the full `place_guess`, others its last two parts.

## Privacy and separation

- Only the coordinates the public API returns. `obscured`, `geoprivacy` or `taxon_geoprivacy` not "open" -> "approximate
  (obscured by iNaturalist)" in text and a dashed ring on the map, never a precise pin; nothing tries to work out the real spot.
- Nothing in sightings/inat.js reads, sends or shows the user's own sightings (Picked for You reads species names only,
  after opt-in). Private SnakeList sightings stay private (unchanged).
- iNaturalist, SnakeList-member and personal records stay separate: source badge on every card, Save goes to favourite
  sightings only, nothing is added to Seen unless the user taps Mark Species Seen. Test D5: Save -> `sl-sj-favs` gains
  `inat:<id>`, `#grid .card.done` count unchanged.

## Offline / claude.ai copy

Without the API (offline, blocked, the claude.ai artifact): a clear message with Try again instead of an empty panel, e.g.
"iNaturalist observations couldn't load (no connection, or iNaturalist can't be reached). Try again." In the claude.ai copy
(`window.claude.use`) or a file:// copy: "This copy of SnakeList can't reach iNaturalist (outside websites are blocked here).
Open snakelist.com to see live observations." Test F1 (all api.inaturalist.org requests aborted). The offline snapshot
(`ad/inat-*.json`) is not used by these views. **Artifact note for the lead:** tools/build_artifact.py copies every
`sightings/*.js|css`, so it will pick up the two new files (inat.js, inat.css) - its comment says the copy is near its file
limit; check the count when building.

## Performance

- Homepage: nothing new loads. sightings/inat.js (~40 KB) + inat.css (~16 KB) load only when Community, Explore Map or Wild
  Feed is opened (test A1: 0 inat.js / API v2 requests during the first 4 s on the homepage). sj.js grew by ~2 KB.
- My Sightings > Map: ~7 MB -> ~106 KB per visit (v2 fields).

## Tests (real API, 22 Dec 2026)

`tests/sightings-p22.js` on the built page (`PAGE=index.html`): **61 passed, 0 failed** (two full runs, 22 Dec; the ids
below are from the final run, whose screenshots are in the evidence folder; raw list: `docs/evidence/sightings-p22/observed-ids.json`).
It covers: default My Sightings, 4 sections, selected tab style (radius 8 px, no underline, no shadow, identical box
before/after), 24 real cards with links/badges/observer/date/grade, photo credits CC0/CC BY only, count line,
genus/family wording, Load more (`id_below`, older, no duplicates), place filter (Costa Rica), Research Grade filter,
species filter (Boa imperator), family filter (Viperidae), members "opens soon", View on Map -> highlighted popup, Explore
Map in Australia / Costa Rica / India / USA (every loaded observation inside the view; the marker nearest the centre ->
popup), Wild Feed (credits, no video, scroll-snap, more on scroll, Save not Seen, Featured, Picked off by default),
phones 320 / 390 (light + dark) and tablet 768 with no sideways scroll, offline message, 5 observations re-read from
`/v1/observations/<id>`.

| Check | Observation ids (real, 22 Dec 2026) |
|---|---|
| Community cards (first 10) | 421314307, 421309993, 421309836, 421309833, 421309825, 421309714, 421303617, 421293598, 421293584, 421293580 |
| View on Map (highlighted + popup) | 421314307 (False Coral Snake, Anilius scytale, rafaelbernhard, Brazil) |
| Place filter Costa Rica | 421210291, 421022565, 420977691, 420958073, 420816959, 420806981 |
| Species filter Boa imperator | 420565901, 420247293, 420120390, 417354133, 415565280, 412628109 |
| Family filter Viperidae | 421216635, 421210291, 421188778, 421170595, 421170525, 421170426 |
| Map Australia - popup 421168767 (Olive Python, marcgardner, NT) | 421314374, 421306941, 421296073, 421293212, 421289036 (100 of 93,023 in view) |
| Map Costa Rica - popup 421179580 (Köhler's Vine Snake, jonfife, "approximate (obscured by iNaturalist)") | 421272769, 421253649, 421210429, 421252540, 421208162 (100 of 46,678) |
| Map India - popup 421037621 (Chequered Keelback, bugfreebird, Maharashtra) | 421310312, 421307247, 421217707, 421217713, 421217718 (100 of 93,732; the view is wider than India) |
| Map USA - popup 421099956 (Common Garter Snake, envy_eao, Nebraska) | 421255559, 421262724, 421254608, 421256371, 421277926 (100 of 1,424,392) |
| Wild Feed (Discover, random) | 9740853, 30722448, 1466895, 281692305, 110552241, 193377930, 287361123, 103349416 |
| Featured Photography | 111494406 (Atheris ceratophora, 46 faves), 18630850, 58409270 |

Spot-check against `https://api.inaturalist.org/v1/observations/<id>` (for card ids the card's observer, scientific name
and photo id were compared and matched):

| id | Taxon | Observer | Observed | Photo licence | Notes |
|---|---|---|---|---|---|
| 421314307 | Anilius scytale (False Coral Snake) | rafaelbernhard | 2026-12-20 | cc-by | Needs ID, Brazil |
| 421309993 | Erythrolamprus poecilogyrus (Yellow-bellied Liophis) | cris_de_los_humedales | 2026-12-21 | cc0 | Needs ID, Paraguay |
| 9740853 | Spilotes sulphureus (Amazon Puffing Snake) | vincentvosriberalta | 2018-02-03 | cc-by | Research Grade, Bolivia (feed) |
| 421210291 | Bothriechis nigroadspersus | andabata | 2026-11-28 | cc0 | Research Grade, Costa Rica |
| 420565901 | Boa imperator | trevvan | 2026-12-16 | cc-by | Research Grade, Roatán (Honduras) |

Earlier run (same test, same day) also checked 421309836 (Colubridae, family-level - shown as "Colubrid Snakes / Family
Colubridae" with the family-level tag) and 412887394 (Calamaria schmidti, rob21, obscured=true -> "approximate").

Existing tests on the built page (PORT 9561): sightings-community 88/0, sightings-v679 91/0, sightings-v698 ALL PASSED
(100), sightings-sessions 74/0, trips 44/0, licence-photos 38/0, mapsight-p17 28/0, shell-v698 ALL PASSED, home-p17 17/0.
sightings-card 23/1 and map-sightings 2 FAILED fail identically on the untouched v7.15 base (main Map tab's Sightings
layer: a phone dot under the bottom bar; Portugal living-species caption) - not caused by this work.
Test updates (because the product changed, not to hide failures): sightings-community + sightings-v679 expect four
sections and open the members' part through Community's "SnakeList members" switch; sightings-v679, sightings-v698,
trips and licence-photos mock `/v[12]/observations` because the My Sightings map now asks API v2.

## Remaining limitations (honest)

- Not deployed and not checked on the live site (helpers don't deploy). The live test steps (D22-LIVETEST) are for the lead
  after the merge.
- The map shows the latest 100 observations of the area in view (clusters by the shared map's 30 px grid); it does not use
  iNaturalist's aggregated grid tiles (the main Map tab's Sightings layer does). Zooming in shows more.
- The members' part (SnakeList Member sightings) still needs the Firebase rules + functions deployed (SL-PUB2).
- Wild Feed: no Wikimedia Commons photos yet (iNaturalist only); no videos (VIDEO_ON = false, Eduardo's rule). No video
  candidates were researched in this round.
- Picked for You picks one followed / journal species per page through `taxon_name` (a simple approach).
- The phone tab label for Explore Map is "Explore" (changed after the test run, so the after-*-phone*.jpg test shots still read "Map"; after-journal-phone-*.jpg show the final label).
- Places search shows iNaturalist's place names (some local-language place_guess text, e.g. Japanese, comes straight from
  the observer).
- The claude.ai offline copy shows the "can't reach iNaturalist" message instead of observations.
