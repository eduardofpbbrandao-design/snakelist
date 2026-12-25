# map-p24 (24 Dec 2026): the mobile map sheet, photo alignment, the wrong "Guarda", location labels, bottom tab bar

Rows: D24-MAP, D24-MAPLABEL, D24-BOTTOMNAV. Status: TESTED - NOT DEPLOYED (worktree branch, not pushed, no version bump).
Test: `tests/map-p24.js` (parts A-K, plus S for screenshots). Evidence: `docs/evidence/map-p24/` (`before-*` = the live v7.19 code,
`after-*` = this branch, same flows, same mocked location).

The owner's screenshot was not available. Everything below was reproduced on phone profiles (390x844, 360x780, 412x915), a tablet
(768x1024) and a desktop (1366x900). The "very dark green" sheet is the dark (night) theme: the sheet was hard-coded to `#13241a`
there, and the page's own night background is `#1F5A3A`.

## Root cause of the wrong "Guarda" (point 3)

Nothing in SnakeList picks a random district or uses a default one, and the internet-connection lookup (api.country.is /
get.geojs.io) only ever returns a **country**, never a district. Latitude/longitude order was checked at every call site (they
are right). These three faults could name the wrong district:

1. **The district was looked up from a rounded position.** Near me rounded the device position to 0.1 degree (~11 km grid, up to
   ~6 km off) *before* finding the district (`setPos` -> `r1()`, then `SL_NEARME_MAP.find(roundedLat, roundedLon)` took the region
   under the rounded point as "your area"). Measured on a 0.05-degree grid over mainland Portugal: **9.0% of positions got the
   wrong district**. A band south and west of the Serra da Estrela (Belmonte and Covilha area, Castelo Branco district; Oliveira do
   Hospital, Coimbra district; parts of Viseu) rounds **into Guarda** (test B: e.g. 40.27,-7.35 in Castelo Branco -> rounded
   40.3,-7.3 is in Guarda). Lisbon city itself (38.72,-9.14) rounds into the Tagus, so a Lisbon user was told "Setubal and Lisbon"
   (see `before-nearme-lisbon-390-dark.jpg`).
2. **Neighbouring districts were named as if you were in them.** The places within 5-9 km of the rounded point were added to the
   list and to the title line ("Castelo Branco and Guarda, Portugal", under "Snakes recorded in your area"). About 3% of non-Guarda
   positions had "Guarda" in that line.
3. **A saved or chosen place was treated as where you are.** For a signed-in account the position was kept in localStorage
   (`sl-nearme`) for good, with no age check, and reused as "your area" on every later visit, even after travelling. A town chosen
   from the list or a spot tapped on the map was stored in the same record and shown with the same title ("Snakes recorded in your
   area") and the same blue "you" dot as a real device location. Tapping a region on the map (Guarda) showed only "Guarda", with
   nothing saying it was a selected region rather than your location.

We can't tell which of the three hit the owner without his coordinates. If he lives near the Guarda border, (1) and (2) explain
it. Otherwise (3) does: he once chose or tapped Guarda, or his saved location was out of date. All three are fixed.

## The 12 points

| # | Point | Status | How | Evidence | Weak spots |
|---|---|---|---|---|---|
| 1 | Brighter panel | Done | Sheet by day: sage `#edf3e6` with near-white cards (`#fbfdf8`). By night: SnakeList forest green `#21603f` with lighter green cards (`#2c7151`), where it was near-black `#13241a`. The Latest panel at night got the same green. Subtle borders, a softer shadow, no gradients, no neon. | I (luminance 0.015 -> 0.090 at night, not neon), `after-region-guarda-390-dark.jpg` vs `before-...` | The night colours are my choice inside the site's palette, so the owner should look at them before release. |
| 2 | Photo alignment | Done | Each list gets one photo box: its height (`--p24-ph`) is worked out from the room the sheet has, minus the tallest card's words and buttons, measured on the cards themselves. Photos fill the box with `cover` (cropped, never stretched). The card fills its row and its buttons are pinned to the bottom. At half height the card is compact (one-line name, sci name, buttons); tags show when the sheet is pulled up. Before, a card could be taller than the sheet and was cut off. | H: at 390/360/412, half and expanded, every card in a row has the same photo height, top, card height and button height, with photo and no-photo cards mixed | At 360x780 half height the photo is small (about 60-80 px). Pull the sheet up for big photos. |
| 3 | Wrong Guarda | Done | The district now comes from the exact position, held in memory only and never stored (`find(..., {at})`). The official boundaries in the site's own `geo/admin` files (CAOP 2024 for Portugal, geoBoundaries elsewhere) give the district/region and municipality. Only the rounded position and those names are stored. A device location older than 6 h is re-asked quietly if the browser already allows it; if not, it says "Last location you shared, N days ago, it may be out of date". Old records without a time count as old. | B (root cause reproduced + fixed at the Guarda-band points), C (Lisbon, Porto, Coimbra, Faro, Covilha -> correct district, never Guarda), G (stale) | Districts whose map shape (the map's own region outlines) differs from the official one: the label follows the official one, and the species list follows the map's region of the same name. |
| 4 | Your location / Selected / Map view | Done | A label block under the count. **Selected** `Guarda, Portugal · district` for a tapped/searched region (type from the official data). **Your location** (device, approximate) or **Chosen place** (picked by you, "not your device location"). If a location is known, it says "inside / outside this district". **Map view** ("centred on Portugal, Spain and 1 more") on tablet/desktop and on the pulled-up sheet. A chosen place is drawn as a green ring; the blue dot now means device location only. | E (Lisbon user exploring Guarda -> "outside this district"; Guarda user -> "inside"; nobody shared -> nothing claimed), K | Map view is hidden at half height on phones, for room. |
| 5 | Accurate Near me | Done | Location is still asked only when Near me is tapped. The exact position is used once, in memory. The label says it is approximate and how it was rounded. If location is blocked: no district is claimed; you get the reason plus a country from your internet connection (offered as a country) or "choose a place". | C, D | - |
| 6 | Manual correction | Done | Near me's question gained "Or choose a region": search districts, municipalities and countries from the official list. A district or municipality becomes a **Chosen place**. A country opens as the **Selected** country. It is remembered on the device as a preference: offered next time ("Use it / Forget it"), never applied by itself, never called your location. "Use my current location", "Choose another place" and "Turn off location" are in the panel. | F | Towns still come from the existing (small) town list or "Pick the spot on the map". |
| 7 | Better sheet | Done | Forest/sage surface, 24 px drag zone with a larger handle, 40 px pill buttons, a tidier header, and compact cards at half height. The sheet follows the bottom bar (sits on it, or goes to the screen's bottom when the bar slides away), and its bottom padding keeps the safe-area inset. Short phones (under 760 px available height) open at 58% instead of 52%. | I, H, screenshots | Expand/collapse gestures are map-p23's, unchanged. |
| 8 | Nothing hidden under the nav | Done | The list's height is now the room left in the sheet, never its content's. Before, a card taller than the sheet ran past its bottom and looked as if it went under the bar. The sheet's bottom is the bar's top, measured where the bar settles. | H (last of 468 cards scrolls fully into view, buttons above the bar), I | - |
| 9 | Buttons | Done | Grid/list, Clear and Close are 40 px pills: soft tint by day, translucent light at night, grid "on" in SnakeList green (`#3f7d43` / `#a3d4b0`). See more info is a soft pill. New label buttons use the same style. | I (40/40/40 px) | Card buttons (3D, Mark Seen, See more info) unchanged (shared with the checklist). |
| 10 | Geographic info | Done | Region name, country, administrative type (official), and the count is still "N species (range records, not sightings)". Near me says "living species whose range includes these places" and names neighbours as "nearby", not as where you are. | E, screenshots | Boundary source for the drawn region shapes is the map's own data (unchanged). The official CAOP source is used for the type/names. |
| 11 | Tests | Done | `tests/map-p24.js` A-K: permission, Near me, blocked/IP-only, region search, selected-region labels, reverse geocoding against official boundaries, boundary matching, manual corrections, Portuguese districts and municipalities, photo alignment, sheet scrolling, nav overlap, 360/390/412 phones, tablet, desktop, users outside the selected region | see Test results | - |
| 12 | Results | Done (not deployed) | Before/after screenshots below. Deployment status: **not deployed** (branch only, by instruction). | `docs/evidence/map-p24/` | - |

### D24-BOTTOMNAV (bottom tab bar)
On phones (up to 600 px wide) the bottom bar now slides away while the main tabs at the top can be seen. "Seen" means at least
36 px of the tab row is on screen. The bar comes back once the tabs scroll out of sight and hides again at the top. The page keeps
the same bottom room either way, so nothing jumps. Things that sat above the bar (back-to-top button, toasts) come down when it is
hidden. The map sheet re-sits on the bar whenever it shows or hides. Test A at 390/360/412, plus I.

### Also fixed
- The place line used for notes and the camera (`SL_placeLabel`) named a "nearest big city" from another district ("Felgueiras,
  Vila Real" for Vila Real; "Monsanto, Santarem" for Santarem). Now only a town within ~15 km in the same district is named (test J).

## Test results (this branch, own server on port 9711, one test at a time, 24-25 Dec)
| Test | Result |
|---|---|
| map-p24 A-E | 64 passed, 0 failed |
| map-p24 F-H | 48 passed, 0 failed |
| map-p24 I-K | 18/19 on the first run. K 1366 read the label before the official "district" type had loaded, so the test now waits for it. Rerun of K: 6/6 |
| map-p23 | 60/60 |
| home-p23 | 94/94 |
| mobile-p18 | 221/221 |
| buttons-p18 | 264/264 (an earlier run caught "Have a photo?" hidden on short photo boxes; fixed, it stays on the photo) |
| sightings-p22 | 61/61 |
| neon-p23 | 63/63 |
| lang-fix-p23b | 47/47 (an earlier run caught needless class writes on the species list, which wake Google Translate; fixed) |
| photo-p23 | 28/28 on rerun (first run: "double-tap zooms" timing in the photo viewer under machine load 36; this code does not touch the viewer) |
| first-photo-and-map-arrow | 113/113 on rerun (first run: "scrolled back up: the arrow is back" timing) |
| shell-v698 | 173/173. **Test updated**: it tapped the bottom bar's More while the top tabs were on screen, where the bar is now hidden by the owner's request. It now scrolls past the tabs first. |

An earlier full map-p24 run in one go (under heavy load) had A 390 "bar shown after scrolling" (the slide had not finished; the
test now waits for it) and H 412 expanded failures. Neither came back in the split runs above.

## Privacy
The exact position is used once, in memory, and is never stored or sent. The test checks that the mocked coordinates appear in no
storage. Only the rounded position (0.1 degree) and the district/municipality names are kept: for this visit (sessionStorage), or
for a signed-in account as before. The boundary lookup reads only SnakeList's own files (test B checks no outside request). A chosen
place is kept as a preference (`sl-p24-place`, two decimals of the region's inside point).

## Not done / open
- The owner should check the new night colours of the sheet before release (identity rule: show before deploying).
- The drawn region shapes on the map are unchanged (the map's own simplified data). Near the border of a district, the shape on the
  map can differ slightly from the official boundary that now names your district.
