# Seasonal events - v6.99 quality pass

Area: `events` (New Year, Three Kings, Lunar New Year, Carnival, St Patrick's, Easter, Anniversary, seasonal logos).
Christmas (Cabin, decorations, Advent, Christmas logo) belongs to other helpers and was not touched.

Rule followed: "keep what is good". Every event was screenshotted first, classified, and only changed where there was a
clear problem. The New Year Observatory was **not** rebuilt from scratch: the 8 Dec 3D world is substantial and works;
it got a targeted visual polish instead (see below), and that is said honestly here.

## Classification

| Item | Class | Problem seen | What changed |
|---|---|---|---|
| New Year Observatory (3D) | POLISH | lilac/purple colour cast made the stone look plastic; marquee bulbs too big and the "off" bulbs read as grey balls; no party-hat snake in the scene | colour grade (fog, stone, dome, sky light) moved to a cooler night blue; smaller, calmer marquee bulbs, dark off-bulbs; a small party-hat snake modelled into the scene (coiled body, patterned skin, normal-size eyes, hat sized to the head); MSAA reduced on phones (4 -> 2 samples) |
| New Year card on the homepage | KEEP | - | - |
| New Year logo | POLISH | floating streamers + twinkles around the logo; hat a bit oversized for the head | floating bits removed; hat resized/rotated to sit on the head (`SL_MARK` HAT transform in `snakelist-synced.html`) |
| Three Kings panel | KEEP | - | - |
| Three Kings logo | POLISH | a floating star above the crown | star removed; crown kept |
| Lunar New Year panel | KEEP | (minor: on phone the title text overlaps the goat art a little) | - |
| Lunar New Year logo | POLISH | stray floating star next to the lantern | star removed; hairpin + lantern kept |
| Carnival panel | POLISH | "Reveal the mask" collectible showed grey boxes with a "?" before reveal - looked unfinished | the unrevealed masks are now drawn wrapped in tissue paper with a ribbon and bow |
| Carnival logo | POLISH | confetti flecks floating around the logo | confetti removed; mask + plumes kept |
| St Patrick's panel | KEEP | - | - |
| St Patrick's logo | POLISH | small floating star/dot | removed; top hat kept |
| Easter panel art | POLISH | flat, generic hero art; title overlay covered the picture with a white block | new hero painting: spring sky, hills, painted eggs, and a snake clutch with a corn-snake hatchling (snakes are the theme of the site); title overlay is now a soft left-to-right fade |
| Easter logo | KEEP | - | - |
| Festival homepage banners | POLISH | banner did not line up with the page column; nothing festive about it except colour; "All events" link looked like body text | banner aligned to the column; a thin themed garland strip on top (bunting / stars / lanterns / shamrocks / eggs - per festival, 18 px, never over buttons or text); quieter underlined "All events" link |
| Anniversary | REBUILD (proportionate) | the calendar only said "planned" - nothing to look at | a preview panel: ring-snake "1 YEAR" artwork, SnakeList's real history timeline (from `about-snakelist.html`), a 4-question "How well do you know SnakeList?" quiz, the planned collectible, a clear "PREVIEW / PLANNED" note. Opened from the calendar's "Take a look" button. It never records rewards (`noRecord`) |
| Events calendar | KEEP (+ Anniversary "Take a look" button) | - | - |
| Achievements / rewards ids | KEEP | - | none renamed; no saved data touched |

Removed: the floating logo decorations (New Year streamers + twinkles, Kings star, Lunar star, Carnival confetti,
St Patrick's star) and the "?" placeholder boxes of the Carnival mask collectible (replaced by wrapped masks). No
saved data is involved in either, so nothing needed migrating.

## 2027 dates (checked)

`events/festival-dates.js` / `events/config.js` already had the right dates; nothing changed.

- Lunar New Year: Saturday 6 Feb 2027, Year of the Goat - https://www.gov.hk/en/about/abouthk/holiday/2027.htm, https://www.labour.gov.hk/eng/news/latest_holidays2027.htm, https://publicholidays.hk/lunar-new-year/
- Easter Sunday 28 Mar 2027, Good Friday 26 Mar - https://www.almanac.com/content/when-easter
- Ash Wednesday 10 Feb 2027, so Carnival Tuesday is 9 Feb - https://www.officeholidays.com/amp/holidays/ash-wednesday
- Three Kings 6 Jan, St Patrick's 17 Mar: fixed dates.
- Anniversary: the history page says SnakeList started 21 Aug 2026; the panel says "founding date to be confirmed" because only that page is the source.

## Per item

### New Year Observatory (`events/ny-world.js`)
- Problem: lilac fog + warm-grey stone gave a purple, plastic look; marquee bulbs large, the unlit ones grey; no snake.
- Root cause: `FOG` 0x45457E and hemisphere light (0x8C9CF0 sky, 0x24183A ground, .85) tint everything purple; bulb radius .068 with a bright off material.
- Change: `FOG` 0x2B3560; stone 0x9E9C9A / light 0xBCB8B0 / dark 0x54576A; dome 0xBAC4D2; hemisphere (0x7E90CE, 0x1C1A26, .8); bulb radius .058, on-glow x1.45, off bulbs 0x1A1D2C; `partySnake()` adds a coiled snake (tube body, canvas skin texture, small eyes, striped party hat with brim and gold tip) by the pavilion; MSAA samples 2 on phones, 4 on desktop.
- Kept: countdown logic, fake-clock behaviour, rewards/achievement ids, dock, quality levels, no-WebGL poster (a new poster render came out blank under SwiftShader, so the existing poster was kept).
- Before/after: `docs/evidence/events-v699/{before,after}-ny-{intro,clock,live,valley,telescope,pavilion,below}-{desktop,phone}.jpg`, `after-ny-card-*.jpg`.
- Performance: see "FPS" below.

### Logos (`events/festival-logos.js`, `snakelist-synced.html` SL_MARK)
- Before/after: `before-logo-sheet.jpg` / `after-logo-sheet.jpg` (16/32/48/96 px, light + dark), `*-logo-big.jpg`, `*-logo-header-<id>-{desktop,phone}.jpg`.
- Limitation: at the 16 px / phone-header size the smaller champagne New Year hat is pale on the light header; it is still visible, and fits the head better than before.

### Carnival / Easter / banners / Anniversary (`events/festivals.js`, `events/festivals.css`)
- Before/after: `{before,after}-<theme>-panel[2]-{desktop,phone}.jpg`, `{before,after}-<theme>-top-{desktop,phone}.jpg`, `after-anniversary-panel*.jpg`, `{before,after}-calendar-*.jpg`.
- `live()` now ignores events marked `noRecord` (the Anniversary preview), so the preview can never grant rewards.

## Tests

RESULTS_PLACEHOLDER

## FPS

FPS_PLACEHOLDER

## Limitations / not done
- The New Year world was polished, not rebuilt; the phone place card still covers the lower half of the scene (existing layout).
- On phones the site-wide floating "Bookmarks" pill can overlap the New Year title (not part of this area).
- Lunar panel title slightly overlaps the goat on phones (left as is - minor).
- No new no-WebGL poster (render failed in the headless renderer); old poster kept.
