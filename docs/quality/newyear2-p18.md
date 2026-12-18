# New Year 2027 - its own identity, a real preview on a simulated clock (18 Dec 2026, helper "newyear2")

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, not pushed). No version bump, no NEWS.

Eduardo (18 Dec): "MAKE NEW YEAR LOOK BEAUTIFUL, FESTIVE, ELEGANT AND SPECIAL. Do not simply recolor Christmas. Give New Year
its own visual identity while preserving SnakeList branding."

## Classification

| Component | Class | Reason |
|---|---|---|
| Preview midnight moment ("Preview the midnight moment" -> `celebrate(true)`, a gold-framed window onto the 3D Observatory, `events/newyear.js`) | **REBUILD** | toy-like low-poly 3D room in a box, washed-out lilac light, Times-like headline repeating "2027" three times, a big gold Skip button with a green focus ring; no way to see the countdown, the last 10 s, the greeting or the return to normal on demand |
| New Year preview card above the tabs | **POLISH** | layout and content fine (kept), but a flat navy box: no festive detail, the midnight-moment button was a quiet text link |
| Simulated-time preview | **NEW** | did not exist: the only way to see midnight was a fake clock in a test |
| Live 31 Dec / 1 Jan look (`events/ny-live.js/.css`, v7.09) | **POLISH (CSS only + one class)** | works and is tested; the greeting card used a heavy sans headline unrelated to the preview; the countdown box on New Year's Eve still had Christmas-cream digits |
| Live fireworks, timing, dates, logo hat + 2027 (`festival-logos.js`, `festival-dates.js`, `countdown.js`) | KEEP | tested in v7.09; not touched |
| Midnight Observatory (3D terrace, `lounge.js`, `ny-world.js`), rewards panel, quiz, review | KEEP (untouched) | outside this brief; still reachable from the card; the old `celebrate()` stays as the API the Observatory and its tests use, and still plays at a real midnight inside the preview |
| Preview-only "10 ... 1" disc over the cover logo (`finalTen` in `newyear.js`) | KEEP (not changed - see Unfinished) | only shows in the preview on the real 31 Dec; not public |

## 1. The New Year preview (REBUILD) - `events/ny-studio.js`, `events/ny-studio.css` (new)

One full-screen midnight scene with its own identity: **midnight navy, champagne gold, restrained silver, a little emerald**,
EB Garamond (SnakeList's own wordmark face) for the big moments, Inter for the rest.
* **Sky**: deep navy gradient, a faint Milky Way band, a crescent moon with a soft halo, ~420 stars (170 on phones) drawn
  once per resize into a cached bitmap, ~28 of them twinkling. **SnakeList's forest at the horizon**: wooded ridges (conifers
  and rounded broadleaf crowns) and a dark lake - nature, not a city.
* **Decorations**: three strings of hanging lights with warm-white / silver / emerald bulbs that twinkle softly; a slim gold
  ribbon swag with three bows; slim metallic confetti (strips + discs in gold, silver, white, emerald) from midnight.
* **The clock** (original): a gold-bezel clock with roman numerals and SNAKELIST on the dial, ringed by a slim green snake
  whose head rests at XII; the hands follow the simulated Lisbon time; in the last ten seconds the dial grows and shows 10 ... 1.
* **The logo**: the header's own wordmark cloned unchanged (the snake mark wears the existing gold party hat) with the gold
  "2027" accent used live; light green on the night sky, the normal green on the 2 January morning.
* **Fireworks**: peony, ring and gold willow bursts in gold / silver / emerald / champagne; thin trails, a small head on each
  spark, one brief soft flash per burst, no full-screen glow; launched mostly to the sides so they frame the words.
  **Capped at 320 particles (160 on phones)**, DPR capped at 2 (1.5 on phones), the loop stops when the tab is hidden and
  when the preview closes.
* **Midnight**: a short warm bloom, the year rolls 2026 -> 2027 in gold, "Happy New Year!" rises underneath; then the
  fireworks scene; then the greeting card ("Happy New Year 2027!" - thank you for exploring snakes with SnakeList in 2026),
  then it settles (fireworks thin out). **Back to normal (2 Jan)**: a clear winter morning over the same forest, the lights
  and ribbon lifted away, and an honest note: the New Year logo stays until the end of 2 January, from 3 January
  SnakeList looks as it does the rest of the year (the real dates in `festival-dates.js`).
* **Simulated time** bar: Countdown (31 Dec 23:58) . Last 10 seconds (23:59:50) . Midnight . Fireworks (00:00:08) .
  Greeting (00:00:24) . Back to normal (2 Jan). The clock then runs on by itself (Last 10 seconds flows into midnight,
  the fireworks and the greeting). The bar shows the simulated date and time in Lisbon; the button of the current moment
  is filled gold.
* **Correct for Lisbon**: midnight = 2027-01-01T00:00:00Z (Lisbon is GMT in winter); all times formatted with
  `timeZone: Europe/Lisbon`; a viewer elsewhere also reads Lisbon's midnight on their own clock ("That is 31 Dec, 19:00 on
  your clock (New York)").
* **Safe**: the simulated time lives only inside this file. It never reads or writes localStorage/sessionStorage, never
  calls the seasonal achievements, visits, Advent or reward code (tested: localStorage identical before and after every
  scene; `sl-ny-midnight-seen:2027` and `sl-ny-fx-seen:2027` untouched).
* **Reachable** (preview only, lazy - nothing fetched until asked): the card's **"New Year preview"** button (was "Preview the
  midnight moment"), **Settings > Previews > New Year 2026-27 > "Open the New Year preview"**, or
  `?preview=newyear&ny-preview=countdown|ten|midnight|fireworks|greeting|normal`.
* Accessibility: modal dialog, Escape closes, Tab stays inside, focus and scroll come back, a polite live region says each
  moment, 44 px buttons, no hover tooltips, no focus ring drawn on mouse clicks. **Reduced motion / Calm**: no animation
  loop - still frames (a frozen show at midnight / fireworks / greeting, no rising rockets).
* Responsive: desktop 1366/1920 (clock beside the countdown), tablet 768 (stacked), phones 390/360/320 (stacked, the scene
  bar a 3 x 2 grid, short phones hide the logo behind the greeting and the time line), landscape 844x390 (one row).
  The scene is always a night scene, so it looks the same with the light or the dark site theme.

Before/after: `docs/evidence/newyear2-p18/01-midnight-moment-before-after-1366.jpg`, `02-...-390.jpg`,
`03-last-ten-seconds-before-after-1366.jpg`; every scene at 1366x768, 1920x1080, 768x1024, 390x844, 320x568 and 844x390: `10-scene-<scene>-<w>x<h>.jpg` (dark site theme: `10-scene-darktheme-*` - identical, the scene is always night);
frame strips of the midnight transition: `20-midnight-frame-strip-1366.jpg`, `21-midnight-frame-strip-390.jpg`
(the exact simulated time is printed in each frame's bar).

## 2. The preview card (POLISH) - `events/newyear.css` (appended block), label in `events/newyear.js`
* A starry midnight background with a soft gold glow, a string of warm lights along the top edge, EB Garamond heading and
  digits, gold-hairline tiles, and "New Year preview" as a visible outlined gold button instead of a quiet text link.
* Before/after: `04-card-before-after-1366.jpg`, `05-card-before-after-390.jpg`.

## 3. The live New Year look (POLISH, cheap and safe) - `events/ny-live.css` (appended), one line in `events/ny-live.js`
* Greeting card (1 Jan, every visitor): the same starry navy, a gold hairline, kicker in letter-spaced Inter gold, the
  greeting in EB Garamond with a gold "2027". Same markup, same timings, same close button.
* New Year's Eve: `ny-live.js` sets `html.sl-nyl-eve` while it is the New Year window and before the visitor's midnight;
  the countdown box's "Time until New Year" digits become navy tiles with gold EB Garamond numbers. Gone after midnight
  (the box then counts to Christmas 2027 in its normal look).
* Before/after: `06-live-eve-countdown-before-after-1366.jpg`, `07-live-greeting-before-after-1366.jpg`,
  `08-live-eve-countdown-before-after-390-dark.jpg`.

## Tests (built page, one at a time)
Built page (`index.html` after `python3 build-site.py`), one test at a time. `PART=1..6 node tests/newyear2-p18.js` runs parts of the new test.

| Test | Result |
|---|---|
| `tests/newyear2-p18.js` (NEW) | **56 PASS, 0 FAIL** - lazy loading, the card button, six scenes, Lisbon countdown (and New York's own clock), the clock running on from the last ten seconds into midnight, fireworks and greeting, particle caps (320 / 160), Escape + focus + scroll restore, localStorage byte-identical, `?ny-preview=`, Settings > Previews button, reduced motion stills, 320x568 / 360x740 / 390x844 / 768x1024 / 844x390 fit (no sideways scroll, all buttons on screen and >= 44 px), the live Eve class on 31 Dec and not on 1 Jan, no page errors |
| `tests/festival-logos.js` | 55 passed, 0 failed |
| `tests/xmas-v699.js` | 20 PASS, 0 FAIL (ALL PASSED) |
| `tests/festivals-2027.js` | 171 passed, 5 failed - the same 5 "a day before - COMING SOON banner" failures that v7.09 documented as **pre-existing** on the untouched base |
| `tests/newyear-v709.js` | 1st run **68 PASS, 2 FAIL**; re-run 29 PASS, 4 FAIL (crashed in part 2). Both are the **load-timing** of part 2: it opens the page at 23:59:45 with a clock that keeps running while the page loads, and on this shared machine (load average 9-12 on 4 cores, other helpers running) loading took 12-19 s, so midnight had already passed ("fireworks running ... at 00:00:13.7 / 00:00:19.2", "before midnight: nothing plays"). Checked directly with a paused clock (scratch `mid.js`): at 00:00:02 the live fireworks run on one canvas, capped at 320, and the "Happy New Year 2027!" card shows - **identically with the base (v7.09) files and with this branch**; `sl-nyl-eve` is on before midnight and off after. Needs a re-run on a quiet machine before merging. |

## Performance
* Nothing of the preview loads for a normal visitor or until the preview is opened (`ny-studio.js` 34 KB, `ny-studio.css`
  19 KB, unminified). One canvas; sky/stars/hills cached per resize; per frame: one bitmap blit for the sky, one for the
  hills, at most 320 (160) sparks, 70 (36) confetti pieces, ~28 twinkles. The rAF loop stops while hidden and on close.

## Unfinished / honest notes
* Not tested on physical devices (only Chromium device emulation: 320x568, 360x740, 390x844, 768x1024, 844x390, 1366x768, 1920x1080).
* The preview's own 10 ... 1 disc that appears over the cover logo at a REAL 23:59:50 (preview only, `finalTen` in
  `newyear.js`) and the old 3D midnight window that plays at a real midnight inside the preview are unchanged; the new
  preview scene could replace them later (it can already run on real time - it would need `ny-studio.js` to take the
  real clock instead of the simulated one).
* The live fireworks (`ny-live.js`) keep their v7.09 code and colours (tested and public); only the card and the Eve digits changed.
* EB Garamond comes from Google Fonts (already loaded by the site); where it is blocked the headline falls back to Georgia.
