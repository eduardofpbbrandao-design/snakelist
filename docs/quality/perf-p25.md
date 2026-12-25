# perf-p25 and seasonal-mobile-p25: performance and the winter season on phones (25 Dec 2026)

Owner brief: `docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md`, section 9 (seasonal on mobile) and
section 14 (performance). Branch only: **TESTED - NOT DEPLOYED** (no version bump, nothing pushed).

## How it was measured

* `tools/perf/probe-p25.js <url> [out.json] [stage]`: one cold load on a slow phone (390x844, touch, 4x CPU, "slow 4G"),
  returning visitor, then: FCP, LCP, TBT until usable, requests and bytes per type, JS bytes, requests per outside host,
  images much larger than shown, rAF callbacks, interval callbacks and main-thread time per second while idle (top / list /
  hidden tab), and the JS heap over 2 minutes of use (scrolling, a search, Map tab, back).
* `tools/perf/idle-p25.js <url> [stage] [top|list] [s]`: a CPU profile of the idle page (4x CPU): self time per script and
  function, native calls (querySelector, drawImage...) charged to the script that made them, rAF and interval callbacks by
  caller, requests made while idle. `FX=lite|full` forces the lighter effects on or off.
* Chrome traces (CDP Tracing) and `document.getAnimations()` for what keeps the page drawing.
* Before = `HEAD` (dc0d423ae) served from a copy on another port; after = this branch. Same machine, same minute.

**Caveat, stated plainly:** this machine renders without a GPU and was shared with other test sessions while I measured. The
whole-page probes run at the same time on the old and new build came out at 150-165 s "usable" and 120-128 s TBT for *both*
(normally ~30 s / ~15 s here), so they are kept as files (`docs/evidence/seasonal-perf-p25/before-local.json`,
`after-local.json`) but **not used to claim any gain**. The numbers below are targeted A/B measurements of the specific
mechanism, each taken on old and new together.

## Live baseline (https://snakelist.com, 25 Dec 2026 18:45 UTC, phone profile)

`docs/evidence/seasonal-perf-p25/before-live.json` (the Christmas Day celebration played in this run):

| metric | value |
|---|---|
| FCP / LCP | 3.3 s / 7.6 s |
| usable (opening over, cards there) | 33.8 s |
| TBT until usable | 18.5 s (141 long tasks) |
| JS transferred | 1.01 MB (25 scripts) |
| requests / bytes (load + 2 min of use) | 353 / 8.35 MB |
| iNaturalist API requests in ~3.5 min | **83** (taxa + observations, a different snake each ~2.2 s) |
| country.is | 1 (no repeats) |
| idle at the top, main thread busy | 985 ms/s (4x CPU; 178 ms/s of it style recalculation) |
| hidden tab | rAF 0/s (all loops stop), intervals ~25 callbacks/s (browser throttles them to 1/s on a real hidden tab) |
| DOM nodes / JS heap after 2 min | 46,432 / 53.7 MB (no growth during the 2 minutes) |
| images far larger than shown | none found |

## Problems found and fixed

### P1. Each card photo found in the background restyled every card (the biggest one)

`snakelist-synced.html`, card photos found live (`applyX`): the background look-up finds a photo for one snake every
2.2-4 s (up to 500 snakes) and, for every photo found, **rewrote the whole card-photo style sheet** (274+ rules
`.card[data-id="..."]::before{...}`). Each rewrite made the browser re-match every card.

| rewrite of the sheet (4x CPU, measured 3x) | at the top | scrolled to the list |
|---|---|---|
| before: whole style sheet rewritten | **1486 / 800 / 819 ms** | 986 / 678 / 334 ms |
| after: custom property on that one card | 0 / 0 / 0 ms | 0 / 0 / 3 ms |

Fix: the sheet is written once at start (unchanged); a photo found later is set on its card(s) as `--xp` + `data-xp`,
drawn by one static rule in the same (later) sheet, so it still wins over the "No openly licensed photo yet" placeholder.
Test: `tests/perf-p25.js` A (old build: sheet 61,687 -> 66,678 characters while photos were found and no `data-xp` card;
new: sheet unchanged, the photo is on the card).

### P2. Whole-page searches several times a second on an idle page

* `document.querySelector(".sl-root.intro-on")` ("is the opening still on?") was asked by the prompt queue's `hold()`
  loop, the floating-bar `tick()` (400 ms), `SL_WHEN_DRAWN` and others: **31 whole-page searches in 6 s** of idle. Now
  `window.SL_INTRO_ON()` remembers the one `.sl-root` and reads its class: **0**.
* `events/countdown.js` `finalTen` searched the page for the New Year preview's `.sl-ny-ten` **4 times a second**
  (14 in 6 s) for every visitor; that element exists only with the events preview on, so it is looked for only then: **0**.
* Profile cost before (4x CPU): `ready()` 22.6 ms/s + `finalTen` 14.9 ms/s + `tick` 9.5 ms/s.
Test: `tests/perf-p25.js` B.

### P3. The background photo crawl on Data Saver / slow connections

The crawl makes two iNaturalist requests per snake about every 2.2 s for as long as the page is open (live: 83 requests in
~3.5 min; up to 1,000 a visit). It now does not run on Data Saver or a 2G/3G connection; the cards that come on screen still
look up their own photo. Test: `tests/perf-p25.js` D (Data Saver, 20 s at the top: 0 requests; it was ~2 a second).
Not changed for normal connections (it is how the cards and the "No photos" list get right without scrolling).

### P4. Heavy seasonal effects on weak phones (section 9 + 14)

New `window.SL_FX_LITE` (christmas/xmas.js, source `tools/christmas/xmas.js`): **lighter effects** on a device with 2 GB of
memory or less, 2 cores or less, Data Saver, or (watched while the whole-screen snow falls) a phone that keeps under
16 frames a second for two stretches of ~60 frames while not scrolling. Then `html.sl-fx-lite`: half the snowflakes, the
screen's snow drawn every third frame instead of every other, the snow lying on the logo stepped every other frame, the
lights stay lit (each at its own brightness) but stop twinkling, and `events/season.js` moments use half the particles
(and a moment that drops under 16 fps while it plays goes lighter there and then). Nothing is switched off.
`localStorage sl-fx = "full"` never lightens; `"lite"` forces it.

| 8 s idle at the top, 4x CPU (`idle-p25.js`) | full | lighter |
|---|---|---|
| christmas/xmas.js self time | 36.4 ms/s | **19.2 ms/s** |
| snow `drawImage` (native) | 14.1 ms/s | 8.4 ms/s |
| logo-snow `closePath` + `drawImage` | 29.8 ms/s | 21.8 ms/s |

With 4x CPU the watchdog switched on after ~15 s ("slow frames, 12 a second"); unthrottled it stayed off.
Test: `tests/seasonal-mobile-p25.js` D.

## Seasonal on phones: found and fixed

| # | issue | device | fix | test |
|---|---|---|---|---|
| S1 | Countdown unit words translated by Google Translate as loose words ("HOURS" -> "ÖFFNUNGSZEITEN") | all, translated | words are `notranslate`/`translate="no"` and written in the visitor's SnakeList language by the browser (`Intl.NumberFormat` unit names: Tage/Stunden/Minuten/Sekunden, dias/horas/...; English if unknown); rewritten on `sl-lang-changed`; a word too wide is drawn smaller, never cut | A |
| S2 | 320 px, 25 Dec: Advent / Tasks / Cabin squeezed into one row - "Tasks 12 games" broke into 2-3 lines, "Cabin" had 4 px left in its pill | 320-374 px | the shortcuts wrap (two, then one across), as the New Year box already did | B |
| S3 | 320 px: the box label "MERRY CHRISTMAS FROM SN..." cut off with an ellipsis | 320-374 px | the label may wrap (rounded rectangle) | B |
| S4 | Three Kings box on phones: the guiding star's tail of light crossed the SECONDS cell | 320 px | shorter tail on the phone sky | C |

Checked and fine (no change): no horizontal overflow and no seasonal element over the tabs / header buttons / search at
320x568, 390x844 and 844x390 for xmas-day, ny-countdown and kings-countdown; with reduced motion 0 CSS animations run on
the home page (Christmas Day and New Year countdown); scrolled down to the list 0 CSS animations run (the lights pause off
screen); a hidden tab stops every rAF loop; celebrations are remembered per visitor (season-p24); the Santa hat sits on top
of the snake's head, never over its eyes.

## Before / after evidence

`docs/evidence/seasonal-perf-p25/`: `before-*.png` / `after-*.png` (320x568 boxes: Christmas Day, Three Kings in German),
`before-live.json`, `before-local.json`, `after-local.json` (see caveat).

## Not fixed here (measured, for later)

* The page itself: ~39,000-46,000 DOM nodes. On an idle page with the Christmas decorations every frame costs ~24 ms of
  "Layerize" + ~36 ms of "Commit" at 4x CPU (software rendering inflates Commit), so a slow phone's main thread is
  saturated at the top of the page (the hero photo's slow zoom, the snow canvases and the countdown each force frames).
  `content-visibility:auto` on `#grid` cut Layerize to ~9 ms/frame in an experiment, but changes scroll height before the
  list is drawn, so it was not shipped (general layout owner).
* Google Analytics (`gtag/js`) ~45 ms/s at 4x CPU on the idle page (third-party).
* `christmas/xmas.js` `wantOrSeen()` counts wish/seen cards with a page-wide selector up to twice a second (~15 ms/s at 4x).
* Hidden tab: ~20 interval callbacks a second keep firing (real browsers throttle them to 1/s); most return early.
