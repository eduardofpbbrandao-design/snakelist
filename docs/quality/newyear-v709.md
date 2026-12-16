# New Year 2026-27 for every visitor (v7.09 helper "newyear")

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, not pushed). No version bump, no NEWS.

## What already existed (and was kept)

| Component | Classification | Reason |
|---|---|---|
| Date-driven festival logo system (`events/festival-dates.js`, `events/festival-logos.js`, `SL_MARK`) | KEEP | one table, Lisbon calendar, priorities, `?logo=` / `?logo-date=` previews - works; only extended |
| Party hat on the logo's S (`SL_MARK` HAT in `snakelist-synced.html`) | POLISH | the right object and place (eye + tongue clear, not cel-shaded) but pale champagne that washed out on the light header |
| Countdown box (`events/countdown.js`): "Time until New Year" all day on 31 Dec + its own big 10 ... 1 (v6.51) + a burst at zero | KEEP | already the 31 Dec countdown; a second countdown would compete with it. Only its burst words changed ("New Year!" -> "Happy New Year!", `events/config.js`) |
| Christmas look (decorations, Cabin, Advent recovery until 1 Jan local midnight, Christmas logo 1-30 Dec) | KEEP | not broken; Christmas rules not changed |
| New Year 2026-27 PREVIEW (`events/newyear.js`, Midnight Observatory, lounge) | KEEP, untouched | preview-only; Eduardo said it still looks bad and is being redesigned - not made public |
| Public New Year moment at midnight | NEW (was missing) | before this, a normal visitor got only the tiny pale hat + the box's burst at midnight |

## Dates (Europe/Lisbon calendar, one table: `events/festival-dates.js`)

* Christmas logo: 1-30 Dec (unchanged). Christmas decorations/Cabin: until 1 Jan 00:00 local (unchanged, `events/config.js` xmas2026).
* **New Year: 31 Dec - 2 Jan** (was 31 Dec - 5 Jan). 3-5 Jan: normal logo. 6 Jan: Three Kings (unchanged).
* Why 31 Dec and not 27 Dec (the brief's suggestion): the Christmas event (Cabin, Advent recovery, the Santa hat on the
  cover photo, snow) runs until 1 Jan; a party-hat logo from 27 Dec would sit next to the Santa-hatted cover snake for
  five days. The existing table and checklist row FL2 chose 31 Dec. One line to change (`from: "12-31"`) if Eduardo wants earlier.
* Why it ends 2 Jan now: the brief ("to about 2 Jan", "3 Jan normal"). `tests/festival-logos.js` updated for the new edge.
* The midnight moment itself is the visitor's **own** midnight (Settings > Time zone, else the device's) - the same moment
  the countdown box reaches zero (Eduardo, 30 Nov: local midnight). Tested for Lisbon and Tokyo.

## Changes

### 1. New Year logo (POLISH) - `events/festival-logos.js` (injected CSS)
* Problem: party hat pale/washed out on the light header; nothing said which year.
* Change: richer champagne gold on the same hat (`--sl-ph-a/#F3D27C`, `--sl-ph-b/#C28F2C`, `:root` defaults - per-element
  overrides still win); a small gold "2027" over the end of the wordmark (header, cover/hero wordmark), absolutely placed
  inside the title's own box (no layout shift), from `--sl-ny-year` (worked out from the Lisbon date, so it says 2028
  next year). Light gold on dark/hero, deeper gold on the light header. Only while the logo is "newyear".
* Before/after: `docs/evidence/newyear-v709/6-logo-before-top-after-bottom-1366-light.jpg`, all four sizes/themes:
  `7-logo-after-light-dark-desktop-phone.jpg`.

### 2. The New Year moment (NEW) - `events/ny-live.js`, `events/ny-live.css`
* Fetched by `festival-logos.js` only while today's logo is "newyear" by date (never for a `?logo=` preview, never on other days; checked every minute so an open page picks it up at midnight).
* Midnight (page open): gentle fireworks on one canvas (~8 s of launches, max 320 particles desktop / 160 phone,
  DPR capped at 2 / 1.5, no blur filters), stops by itself, canvas removed; plus a small navy/gold card
  "Happy New Year 2027!" that closes itself after 14 s (close button 40 px, Escape). Never catches taps (layer `pointer-events:none`).
* First visit after midnight (until 2 Jan): a shorter show (~4 s) + the card, once per device (`localStorage sl-ny-fx-seen:2027`).
* Colours follow the backdrop: bright champagne/silver/emerald on dark (dark theme, cover photo); deeper gold/emerald/navy/ruby on the light page - so the page is never darkened.
* Reduced motion (device setting or SnakeList's Calm): no canvas, no sliding - just the card.
* No sound at all. Nothing uploaded or shared. The card adds "Your list so far: N snakes seen" only when the visitor's own on-page count (`#sl-seen-n`) is above 0 (honest wording: it is the all-time count, not "your 2026").
* The last ten seconds use the countdown box's existing 10 ... 1; `ny-live.js` only shows its own numbers on a page without that countdown.
* Test override: `?logo-date=2026-12-31T23:59:50` (Lisbon wall time, the clock runs on from it, this tab only; the date-only form still works). `?ny-fx=again` replays the first-visit show.

### 2b. The box's "Happy New Year!" burst no longer sits on the digits (follow-up)
* Problem: at zero the box's burst text lay on top of its digits (already counting to Christmas 2027) - messy on desktop and phone.
* Change (`ny-live.js` + `ny-live.css`): on the box's `countdown-zero` event with New Year words, `html.sl-nyl-burst` for 3 s:
  the box's digits, label and date fade out (0.2 s) and fade back (0.45 s). The box rewrites its own class list every
  tick, so the host is found with `:has(> .sl-ev-burst)` (banner fallback). Reduced motion / Calm: hidden and shown without
  a fade. The Christmas burst is untouched (test: digits stay at "Merry Christmas!").
* After: `docs/evidence/newyear-v709/3-jan01-000002-midnight-*` (re-taken).

### 3. Countdown burst words - `events/config.js`
`done: "Happy New Year!"` on the xmas2026 countdown's New Year step (was the auto "New Year!").

## Evidence (`docs/evidence/newyear-v709/`, JPEG < 400 KB)
* `1-dec26-christmas-{1366,390}-{light,dark}.jpg` - Christmas unchanged
* `2-dec31-235950-countdown-*` - 31 Dec 23:59:50, the box's 10 ... 1 and the New Year logo
* `3-jan01-000002-midnight-*` - 2 s after midnight: fireworks + card + the box's "Happy New Year!" burst
* `4-jan03-normal-*` - normal logo, nothing New Year left
* `5-jan01-first-visit-cover-{1366,390}.jpg` - first visit on 1 Jan, show over the cover photo
* `6-…`, `7-…` logo before/after
* Video of the midnight moment (not committed): `/tmp/claude-0/s/567477170536/scratchpad/newyear/video/newyear-midnight-1366-light.webm`

## Tests
* NEW `tests/newyear-v709.js`: **70 PASS, 0 FAIL** (after the burst follow-up; 61 before) - date switching (26/30 Dec Christmas, 31 Dec + 2 Jan New Year, 3 Jan normal, 6 Jan Kings), file fetched only on New Year days, "2027" only then, party hat / Santa hat per date, midnight with the page open (starts at local midnight, capped, stops, canvas removed, card closes, remembered, no replay on reload), Tokyo midnight, box digits fade under the New Year burst and come back (normal + reduced motion), Christmas burst unchanged, first visit + Escape, reduced motion (no canvas, no slide), phone 390 light/dark (fits, no horizontal scroll, 40 px close, fewer particles, tap closes), the `?logo-date=` override on a real clock, no page errors.
* Regression runs (one at a time, built page, port 9285): xmas-v699 20/0, signin-advent 16/0, christmas-r4 77/0,
  shell-v698 173/0, mobile 73/0, ui-v704 parts 1-3 + part 4 desktop 690/0 (the full run hit the 25-min timeout in part 4
  phone) and PART=4 re-run 52/0, festival-logos 55/0 (updated for the 2 Jan edge).
* festivals-2027: 171 PASS, 5 FAIL - "a day before - COMING SOON banner" for kings/lunar/carnival/stpatrick/easter.
  **Pre-existing**: the same 5 fail on the untouched base commit 4a88999a4 (checked in a separate checkout).
* Bug found by festival-logos and fixed: my first version named the minute timer `tick()`, which shadowed festival-logos'
  own `tick(id)` (the wordmark's tick for `SL_LOGO.wordmark`), so the `?logo=all` panel lost its ticks and scrolled
  sideways on a phone. Renamed to `minute()`; 55/0 again.

## Not done / limits
* The Christmas decorations still show on 31 Dec (until local midnight) next to the New Year logo - by the existing Christmas rule, not changed.
* After midnight the countdown box switches straight to "Christmas 2027 - 357 days" (v7.03 `countdownAlways`, Eduardo's rule) - not changed; the burst "Happy New Year!" plays over it.
* The midnight moment was tested with a faked clock (Playwright) and the URL override, not on a real 31 December.
* The New Year Observatory preview was not touched or made public.
* Not shown on species pages / country pages (they do not load the festival logos).
