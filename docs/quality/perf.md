# Performance + opening (area `perf`, overhaul v6.98)

Evidence: `docs/evidence/perf-v698/` (before.json = the lead's baseline; after.json; ab-same-load.json; cpu-ab.json; before-/after- screenshots and filmstrips).
Method: `tools/perf/measure.js` (phone 390x844, 4x CPU, slow 4G; desktop unthrottled), plus two same-time A/B scripts kept in
`tools/perf/cpu-ab.js` and `tools/perf/profile.js` (base build served on :9012 next to this branch on :9011, runs alternating).

**Important caveat about the timing numbers.** While this work was done the shared machine ran at a load average of 12-25 on 4
cores (other helpers' Chromium runs, ffmpeg video encodes, site builds). Under that load the *same baseline build* measured
"usable" 72-98 s on the phone profile instead of the 24.9 s in before.json, so phone wall-clock numbers taken now are not
comparable with before.json and their run-to-run spread (±15 s) is larger than any effect. I therefore report three kinds of
numbers: (1) load-independent ones (layout shift, bytes, CPU time of the page's main thread, counts of style/layout passes);
(2) A/B wall-clock medians where both builds ran alternately under the same load; (3) after.json, measured with the lead's
script exactly as asked, but under the heavy load - **do not compare it with before.json**. The lead should re-run
`node tools/perf/measure.js <url> 3` on a quiet machine for both builds.

## Results

| metric | before | after | how measured |
|---|---|---|---|
| CLS, phone | 9.689 (before.json); 6.0-6.8 in A/B | **0.049-0.051** (all runs) | measure.js, A/B, 3+3 runs |
| CLS, desktop | 0.004 | 0.002-0.006 | same |
| index.html download (gzip) | 1,620 KB | **1,460 KB (-160 KB, -10%)** | encodedBodySize |
| index.html raw | 7.59 MB | 7.37 MB | file size |
| card photos downloaded before the page itself has arrived (phone, returning visit, list not in view) | ~60 photos, ~2 MB, from ~14.6 s, competing with the page | **0** - they start when the list comes within half a screen or the page has arrived | request waterfall (profile script) |
| main-thread CPU time until usable (phone, slow 4G, no CPU throttle) | 2,558 ms | **2,399 ms (-6%)** | cpu-ab.json, median of 3 alternating |
| style recalculation time / count | 792 ms / 466 | **657 ms / 423 (-17% time)** | cpu-ab.json |
| layout passes | 128 | **103 (-20%)** | cpu-ab.json |
| forced style/layout from the poor-connection pill, layers watcher, text-size and cursor panel | ~13 s of a 4x-throttled phone profile (CPU profile, inflated by the profiler) | cursor panel 0, text size 0, layers ~60% less, pill ~half | CPU profiles before/after |
| A/B usable, desktop (median of 3, same load) | 17.4 s | 10.9 s | ab-same-load.json - spread 5-19 s, treat as indicative only |
| A/B usable, phone (median of 3, same load) | 77.9 s | 81.5 s | ab-same-load.json - **no difference measurable** under this load (spread 73-98 s both) |

So: the layout shift is fixed (the single biggest measured problem), the page download is 10% smaller, the photos no longer
compete with the page on a slow connection, and the main thread does less style/layout work. I can **not** claim a faster
"usable" time on the phone from the numbers I could take: the remaining time is dominated by downloading and running the
7.4 MB page itself (see "Not done").

## Items

### 1. Huge layout shift (CLS 9.7 on a phone)
- Problem: Eduardo saw "a huge layout shift"; measure.js gave CLS 9.689 on the phone profile.
- Root cause (layout-shift entries logged with their nodes): 100% came from `#sl-slowconn`, the "Poor connection" pill. Its
  `place()` ran every second and tried each position on the real pill (`data-pos` b -> t -> b...) to see whether a button was
  under it - every trial was a full-screen jump of a fixed element (0.205 each, ~30 times per slow load). The pill also hopped
  between top and bottom whenever the Skip button / scroll arrow came and went.
- Change (`snakelist-synced.html`, `<script id="sl-slowconn-js">`: `gaps()`, `rectAt()`, `covers(r)`, `place()`): candidate places
  are computed from the pill's size and the screen (safe-area gaps measured once with a hidden probe); the pill is only moved
  when its current place is covered (no hopping back); the periodic check runs inside a frame (`requestAnimationFrame`).
- After: CLS 0.049-0.051 (what is left is one 0.0486 shift of `.tabs`/`#tab-wish` collapsing to 0x0 - harmless, < 0.1 "good").
- Tests: `tests/poor-connection.js` 25/26 pass; the 1 fail ("offline: gone when the connection is back") fails identically on
  the base build (pre-existing timing issue, the test waits 600 ms for a 320 ms fade on a loaded machine).

### 2. Scroll lag / frozen page while the opening and the photo show
- Root cause (CPU profiles + Chrome traces): while the 7.4 MB page is still arriving, every forced style/layout read redoes the
  whole half-parsed page. Main offenders: the layers watcher (`covers()` on each body-child added by the parser, ~5.5 s in the
  throttled profile), the text-size code measuring the browser's default font each time `SL_APPLY_LOOK` ran (~3.4 s), the
  cursor settings panel being built inside the *closed* Settings dialog every 1.5 s until found (`events/cursor.js`, ~4 s),
  the light cards' `nearFull()` measuring cards right during `refresh()` (twice; and behind the opening it forced the hidden
  page to be laid out), and the pill's `elementsFromPoint` each second. The hero's own wheel/touch listeners are non-passive by
  design (the swipe glides to the list), so every long task directly delays the swipe.
- Changes:
  - layers watcher (`// a11y layers` script, `var mo = new MutationObserver`, `plain()`, `soon()`): childList changes that only
    add/remove scripts/styles/text are ignored; parser-added parts during loading are looked at once at DOMContentLoaded;
    the 400 ms second look runs in a frame.
  - text size (`/* ---- sl-ts shared start ---- */`, `browserBase()` -> memoised `browserBase0()`); regenerated into
    `species/sp.js`, `species/country.js`, `species/sl-fx.js` by build-site.py.
  - `events/cursor.js`: the 1.5 s `lookForSettings` interval only runs while `#sl-settings` is open (opening Settings still
    builds it at once via `sl-settings-open`).
  - light cards `show()`: `nearFull(ids, 5)` now runs in the next frame, or via `SL_WHEN_DRAWN` while `.sl-root.intro-on`
    (the first 60 cards are still made whole synchronously, as before).
- After: style -17%, layout passes -20%, main-thread CPU -6% until usable (cpu-ab.json). Still long tasks remain (see Not done).

### 3. Download contention on slow connections
- Card photos: on a returning phone visit ~60 card photos (~2 MB) downloaded from ~14 s, while the page (1.6 MB gzip) was still
  arriving at 200 KB/s. Change (photo script, `web` branch after `st.textContent`): while `document.readyState === "loading"`,
  `html.sl-ph-hold` blanks `#grid .card::before` photos; released by an IntersectionObserver on `#grid` (rootMargin 50%), at
  DOMContentLoaded, or after 30 s. Visible cards are never held (the observer fires as soon as the list is near the screen).
- Family photos: `#family-photos` held 25 JPEGs as base64 text (227 KB raw, 162 KB gzip - incompressible). `build-site.py`
  `_family_photos()` now writes them to `data/ui/<sha>.jpg` (same helper `_pic_file()` as the CSS pictures); the families row
  loads them only when shown. index.html -160 KB gzip. (`snakelist-synced.html` / the claude.ai artifact keep them inline.)
- Checked: the families row shows its 25 photos from the new files (200 image/jpeg); request sets before/after are the same
  apart from the random card order; no failed requests.

### 4. "Refresh / reset" feeling and pop-ups during the opening
- No `location.reload()` runs on its own during a normal open (the remaining reloads: account switch, backup restore, the
  Restart button, the preview switches, and events/core.js's once-per-session Christmas clock veto / countdown reopen - all
  user-triggered or date-bound, not changed).
- The pill jumping top <-> bottom looked like the page re-laying itself out; fixed in item 1.
- An HS1 fix already on the base (decorations stay on top of the opening clip) covers the other "reload look".
- Pop-ups during the opening (script `popups.js`, fresh visit, phone + desktop): only the opening's own clip video and Skip
  button appear before `sl-intro-done`; the first other overlay (`.xm-side`) appears after it. No toasts, rewards, news or
  update bars during the opening - nothing needed changing.
- A user scroll during the load: the main thread is still busy for long stretches after the photo appears (see Not done),
  so a swipe on the photo can take seconds to answer on a slow phone. Not solved.

## Tests run (this branch, served on :9001/:9011)
- poor-connection: 25 pass / 1 fail (same fail on base).
- a11y-perf: 1 fail "phone/computer first visit: during the opening only the opening is in the accessibility tree" - flaky, fails
  on the base build too (once phone, once computer); one run also had a flaky computer 3D-Escape focus fail that passed on rerun.
- cursors: all passed. christmas-r4: all passed. opening-final: all passed. prompt-gate: all passed. text-size: 400/0.
- hero-scroll: 20 fails - identical 20 fails on the base build (countdown digit animations, pre-existing).
- scroll-order: 4 fails (filter rows overlap / countdown height) - the same 4 fail on the base build.
- home-search-v679: all pass. mobile: 1 fail ("an hour later: the opening plays as usual") - also fails on the base build (which had 6 fails in that run).
- Smoke (`smoke.js`): family photos from files, photo hold released, cards whole after scrolling, search, Settings cursor
  section, Map tab, a species page, no page errors, no failed requests.

## Screenshots
- `before-home-hero-phone390.jpg` / `after-home-hero-phone390.jpg`, `before-home-grid-phone390.jpg` / `after-...`,
  same for `-desktop` (no visual change intended; card order is random per visit).
- Filmstrips (throttled phone, first 26 s; desktop first 7 s): `before-film-phone-fresh.jpg`, `before-film-phone-returning.jpg`,
  `before-film-desktop-fresh.jpg` and the `after-` versions. Before: the pill is at the bottom at 20 s and the top at 14/26 s
  (jumping); after: it stays at the top.

## Not done / limitations
- Phone "usable" (~25 s on a quiet machine) is still dominated by the page itself: 1.46 MB gzip to download and ~3.8 MB of
  inline scripts after the cards, executed as single long tasks (the checklist script ~476 KB runs `refresh()` once during
  parsing and again at DOMContentLoaded; the map module ~460 KB; xmas.js `start()` at DOMContentLoaded). Real wins need
  structural moves, not done here because other helpers edit the same file in parallel:
  1. Pre-stubbed light cards built by build-site.py (cards arrive as empty `<div class="card" ...>` with their names in
     `#sl-card-parts`; saves parsing ~17k elements and the runtime `stub()` pass, ~1.7 s of a 4x phone). Note: card names
     would leave the HTML text (SEO consideration; the species pages carry them).
  2. Move the map module, 3D map, bookmarks, trail cameras, Plus, tour and sightings scripts to files loaded when their tab /
     dialog first opens (needs build_artifact.py to pack them - it already packs `sightings/sj.js` the same way).
  3. Split the DOMContentLoaded work (xmas `start()` and checklist `refresh()`) into separate tasks.
- The `.tabs` 0.0486 shift remains.
- I did not change the opening's design, its clip, or the hero's non-passive swipe handling.

## Final measurement after all merges (8 Dec, quiet machine, same method: tools/perf/measure.js, median of 3)

| | before (v6.97) | after (v6.98 test build) |
|---|---|---|
| phone FCP | 1972 ms | 2020 ms |
| phone LCP | 3508 ms | 7544 ms |
| phone usable | 24941 ms | 18773 ms |
| phone CLS | 9.689 | 0.049 |
| phone TBT | 4439 ms | 4758 ms |
| desktop usable | 3012 ms | 3219 ms |
| desktop CLS | 0.004 | 0.004 |

Phone LCP got worse because of the licence rule, not the code: the LCP element is the opening photo, and the
old first-visit photo (Asian Vine Snake, 45 KB at 1920 px) is hidden because it isn't CC0 / CC BY. Its replacement
(Amazon Tree Boa, a detailed close-up) was 317 KB -> LCP 10.4 s. Re-encoded at WebP quality 55 (no visible
difference at 1:1, `docs/evidence/perf-v698/hero-q55-compare.jpg`): 182 KB -> LCP 7.5 s. A lighter CC0 / CC BY
opening photo would bring it lower. It downloads alongside the opening's 8 photo-wall pictures (~620 KB).
