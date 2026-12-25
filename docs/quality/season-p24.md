# Season moments, 25 Dec 2026 → 7 Jan 2027 (season-p24)

Branch work, not deployed. Code: `events/countdown.js` (stages, boxes, row, panel hero), `events/season.js` + `events/season.css`
(the moments, fetched only when one can be due), `events/core.js` (preview clock), `events/config.js` `decorUntil`.

## Timeline (the visitor's local midnight)

| From | Stage | Homepage box | Moment |
|---|---|---|---|
| 1 Nov | xmas-countdown | SnakeList Christmas 2026 (unchanged) | 24 Dec 23:59:50: final 10 s → MERRY CHRISTMAS! (snow, warm lights, no fireworks) |
| 25 Dec | xmas-day | "Merry Christmas from SnakeList!" counting to the New Year (unchanged) | none |
| 26 Dec | ny-countdown | COUNTDOWN TO 2027, navy/gold identity + compact Christmas row | first click: short opening; 31 Dec 23:59:50: final 10 s |
| 1 Jan | ny-day | HAPPY NEW YEAR 2027! (no clock) + Replay chip | 2026 → particles → 2027, HAPPY NEW YEAR 2027!, wordmark. At midnight, or ONCE per visitor on their first visit that day |
| 2 Jan | kings-countdown | Countdown to Three Kings Day | 5 Jan 23:59:50: final 10 s → HAPPY THREE KINGS DAY! (guiding star, gold motes) |
| 6 Jan | kings-day | Happy Three Kings Day! (the last day of Christmas) + gifts/quiz chip | none (the festival's slim Kings banner is hidden so it is not shown twice) |
| 7 Jan | after | counts to Christmas 2027 (as since v7.03); archive chip for people with Advent progress | none |

**Time zone decision.** Eduardo asked for Europe/Lisbon. Every season boundary uses the visitor's own midnight (Settings time
zone, else the device's), like the live Christmas countdown since Eduardo's 30 Nov decision: for a visitor in Portugal this is
exactly Europe/Lisbon, and a visitor in New York does not get "Happy New Year" at 7 pm on New Year's Eve. Unlocking still uses
the trusted server time (`EV.time.now()`), never the device clock.

## Rules kept

- Rewards: the event end and Advent recovery stay at 1 Jan 00:00. Nothing new becomes claimable; `decorUntil` (7 Jan) only keeps
  the decorations, Cabin and Christmas tasks *visible*. All progress, rewards and achievements are kept; nothing is deleted.
- Once per visitor: `localStorage sl-season:seen:newyear2027` is set to `started` the moment it plays, then `done`/`skipped`.
  A refresh never replays it; the Replay chip and the panel button play it by choice.
- Never interrupts: the opening, map, quiz, 3D, Cabin, video, tour, level-up, dialogs and typing make it wait, or show a small
  "Watch the celebration" invitation for midnight moments. One moment at a time; no generic burst stacked on top.
- Accessibility: prefers-reduced-motion / calm mode get cross-faded still frames (no particles, no camera); Skip is always
  there (44 px, focus moved to it); no flashes; sound is off by default (Sound toggle); all words are HTML.
- Performance: one canvas, particles capped (900 desktop / 420 phone), device-pixel ratio capped (2 / 1.5), paused when the tab
  is hidden, the overlay removed afterwards. The code is not fetched outside the moments.

## Preview

`?season-preview=<stage>` (xmas-countdown, xmas-ten, xmas-day, xmas-to-ny, ny-countdown, ny-opening, ny-ten, ny-midnight,
ny-day, kings-countdown, kings-day, xmas-ending). It pretends the *display* clock only; the trusted time stays real, and
"seen" state goes to sessionStorage (`sl-season-pv:*`), so real progress is never touched. A small bar switches stages.

## Honest limits

- The Christmas final 10 s and the Christmas Day moment are built and previewed, but Christmas 2026 has passed: they can first
  be seen live on 24/25 Dec 2027.
- The frame rate could not be measured meaningfully on the build machine (no GPU, heavily loaded): the page alone renders at
  13-16 fps there. The celebration's own script time per frame was median 0.3 ms / p95 5.2 ms with 4x CPU throttling on a phone
  viewport. A real-phone check after deployment is still needed.
