# Phone loading speed (P18 perf, 18 Dec 2026)

Eduardo (18 Dec): "fix the phone loading speed." Base: v7.10 + polish (44e740c99). Goal: a big, measured improvement on
phones without changing how anything looks or behaves.

| Component | Class | Reason |
|---|---|---|
| Two `body:has(... :not([hidden]))` CSS rules (poor-connection notice, Christmas pill) | REBUILD (same behaviour) | Root cause of ~85% of the style work: every show/hide anywhere restyled the whole page |
| Opening-photo choice + preload | POLISH (moved, same code) | It ran after ~0.8 MB of head styles, so the photo's download started late |
| Card grid, `content-visibility` on `#grid` | tried, NOT KEPT | Small gain; Chrome keeps the grid "near the screen" on a phone (its margin reaches the list) |
| Select enhancer, layers menu, logo placement, snow sizing | KEEP | After the main fix each costs 0.1-0.6 s; reordering their reads changes measured styles (risk of visible change) |
| Opening animation, Christmas decorations, snow, card photos, hero size | KEEP | Visible design; unchanged (screenshots below) |

## How it was measured

`tools/perf/phone-p18.js` (new): Playwright + CDP, 390x844 DPR 3 touch, 4x CPU slowdown, slow 4G (1.6 Mbps / 150 ms), cold
cache (new context, cache off), returning visitor, outside sites blocked, served like GitHub Pages (`tools/perf/ghserve.js`,
gzip). Per run: FCP, LCP, TBT (long tasks over 50 ms until "usable"), usable (page parsed + opening over + cards), Chrome's
Performance metrics (style recalculation count/time, layout, script, task), bytes and requests until the network is quiet 3 s.
`tools/perf/trace-p18.js` (new): a traced cold load; groups every style recalculation / layout by the JS function that forced
it (stack) and, with `INV=1`, by what invalidated the page before each big recalculation.

## Root cause

The first trace showed ~280 style recalculations, ~150 of them "frame updates with no JS" each restyling ~7,800 elements
(0.5-1 s each at 4x). Invalidation tracking (`INV=1`) named them: **"pseudo has @BODY -> Invalidation set invalidates subtree
@BODY"** before 42 of the big ones. Two rules caused it:

- `body:has(#intro:not(.intro-hold):not(.intro-gone):not([hidden])) #sl-slowconn{visibility:hidden}` (poor-connection notice)
- `body:has(.xm-panel-wrap:not([hidden])) .xm-pill { opacity: 0 }` (Christmas preview pill, christmas/xmas.css)

A negated attribute inside `:has()` makes Chrome re-check `body` whenever ANY element's `hidden` changes, and the `:has()`
invalidation set (shared by all `:has` rules, some of which end in `*`) restyles the whole subtree. While the page loads,
dozens of things are shown/hidden, so each frame restyled all ~4,300 cards. A micro-benchmark (6,000 elements, 200 hidden
toggles) confirmed: none 10 ms, `body:has(X:not([hidden])) .y` 129-159 ms, `body:has(.X.open)` 11 ms, `body:has(> X:not([hidden]))`
14 ms. Removing the two rules (experiment) took traced style time from 28.0 s to 5.6 s.

## Changes (all behaviour-preserving)

1. **Poor-connection notice** (snakelist-synced.html, `sl-slowconn-js`): the rule is now `html.sl-sc-wall #sl-slowconn{...}`.
   `wallSync()` sets `html.sl-sc-wall` with exactly the old test (`body > .sl-root > #intro` without intro-hold / intro-gone /
   hidden), via a MutationObserver on `#intro`'s class/hidden (and, until `#intro` exists, on the document's children). It only
   runs while the notice is up, and stops when it goes. MutationObserver callbacks run before the next frame, so the notice
   is still hidden "from the very frame the wall starts". tests/perf-p18.js A checks this every 60 ms during a slow load.
2. **Christmas pill** (tools/christmas/xmas.css, xmas.js, cabin.js -> christmas/ by tools/build-christmas.py): the rule is now
   `html.xm-wl-up .xm-pill, html.xc-panel-on .xm-pill`. `xm-wl-up`: added with the welcome, removed when the welcome element
   is removed after its 200 ms fade (the old rule matched until then too). `xc-panel-on`: a MutationObserver on the Cabin's root
   (`hidden` attributes) keeps it equal to "a Cabin dialog is open". These are the only two places that make `.xm-panel-wrap`.
3. **Opening photo** (snakelist-synced.html): the hero-choice IIFE moved unchanged from the top of the body into a new head
   script `sl-hero-pick` (after `SL_DEEP_LINK`, before the hoisted styles). Its own comment said "chosen at the very top, so
   its download starts at once"; build-site's style hoisting had put 0.8 MB of CSS in front of it. Preload now added at ~2.0 s
   instead of ~2.3 s: the remaining wait is the parser-blocking Christmas script (`xmas.js`, document.written so the decorations
   are there from the first frame), which I left alone. Small gain, kept (it restores the intended order; all tests pass).

## Results (median of 3, cold cache)

Measured twice an hour apart (the shared machine's load changed; both sets shown, same script, same port, base served from a
copy of 44e740c99). "Set 2" was taken back to back.

| Phone (390, 4x CPU, slow 4G) | v7.10 set 1 | v7.10 set 2 | after set 1 (fix2) | after set 2 | change (set 2) |
|---|---|---|---|---|---|
| Style recalculation time | 33.6 s (483x) | 27.1 s (629x) | 4.4 s (686x) | **3.4 s** (832x) | **-87%** |
| TBT (until usable) | 28.9 s | 16.3 s | 8.6 s | **6.2 s** | **-62%** |
| Long-task time over 50 ms (whole load) | 40.4 s | 27.5 s | 11.3 s | 7.6 s | -72% |
| Main-thread task time | 51.2 s | 41.9 s | 31.7 s | 28.5 s | -32% |
| Usable (opening over, cards there) | 42.9 s | 30.1 s | 21.5 s | **20.0 s** | **-34%** |
| LCP (opening photo) | 8.8 s | 11.7 s | 6.3 s | 7.6 s | better, but noisy (see below) |
| FCP | 2.50 s | 2.31 s | 2.46 s | 2.34 s | same |
| CLS | 0.000 | 0.000 | 0.000 | 0.000 | same |
| Script time | 8.1 s | 6.0 s | 10.6 s | 8.7 s | **higher** (see below) |
| Bytes / requests | 6.37 MB / 121 | 6.58 MB / 121 | 6.28 MB / 121 | 6.34 MB / 124 | same (photos are random) |

| Desktop 1366 (no throttling) | v7.10 | after |
|---|---|---|
| FCP / LCP | 408 / 828 ms | 260 / 548 ms |
| TBT | 1176 ms | 595 ms |
| Style recalculation | 591 ms | 453 ms |
| Usable | 3.35 s | 3.08 s |

Honest notes:
- **Script time went up** (6.0 -> 8.7 s in set 2). The main thread is free far more often, so the opening's and the snow's
  per-frame JavaScript runs more frames (`FireAnimationFrame` 235 frames, timers 393 in the after-trace). It does not block:
  TBT fell 62%.
- **LCP is noisy**: the opening photo is random (100-150 KB) and on this emulated HTTP/1.1 link it shares bandwidth with the 8
  wall photos and the 1.7 MB page. It is painted under the opening, so it is not what a visitor sees first anyway. Moving the
  hero choice before the Christmas script (tried) gave LCP 3.2-3.5 s but FCP +0.6 s (the parser-blocking xmas.js shares the
  link): not kept.
- **What bounds "usable" now** is the download of the page itself: index.html is 1.72 MB gzipped (3 MB of card markup, ~1.2 MB
  of JSON data blocks, 4 MB of script, all raw) and takes ~15 s on slow 4G. That needs a real split of data out of the page
  (next step, not done here).
- **Tried and dropped:** `#grid { content-visibility: auto }` (style 33.6 -> 27.5 s only; on a phone the list starts ~1,900 px
  down and Chrome's margin for `content-visibility` counts it as near the screen once the header above it has settled).

## Screenshots (nothing looks different)

Same states before/after, hero fixed to the Amazon Tree Boa (Settings choice), 390 phone and 1366 desktop, in
`docs/evidence/perf-p18/`: `before-390-top.jpg` / `after-390-top.jpg`, `before-390-cards.jpg` / `after-390-cards.jpg`,
`before-1366-top.jpg` / `after-1366-top.jpg`, `before-1366-cards.jpg` / `after-1366-cards.jpg`. Pixel-identical design; the
cards differ only because "Default (Picked for you)" shuffles the list on every visit (page height differs by the same reason).

## Tests (built index.html, port 9431, one at a time)

| Test | Result |
|---|---|
| perf-p18 (new: A slow phone load, B rules / welcome / Show all, C preview pill + Cabin dialog) | 17 passed. Against v7.10 it failed: style 16.6 s, the body:has rule, xm-wl-up x2 (run with the first limits 16 s / 18 s; with the final 10 s / 12 s its TBT 14.5 s fails too) |
| mobile | 73 passed |
| mobile-p18 | 221 passed |
| shell-v698 | 173 passed |
| home-p17 | 17 passed (Show all 4,273 cards in 2.8 s, longest task 457 ms) |
| ui-v704 PART 1 / 2 / 3 / 4 | 274 / 370 / 10 / 52 passed, 0 failed (PART 1 printed its summary but its browser did not exit; killed by my 20-min timeout) |
| new-filters / filters-p17 / filters2-p18 | 87 / 41 / 38 passed |
| ip-country | 41 passed |
| buttons-p18 | 264 passed |
| xmas-v699 | 20 passed |
| opening-final | 68 passed |
| sightings-v679 | 91 passed |
| quiz-p17 | 130 passed |
| map-v704 | 29 passed |

## Unfinished / next

- Split the big JSON blocks (photo-index, habitat, card-parts, fame, trait, danger, sci, rarity: ~1.2 MB raw) out of
  index.html into cacheable files loaded when needed; this is what limits "usable" on slow connections now.
- `xmas.js` is document.written (parser-blocking, 137 KB): an async load would let the opening photo start ~1.7 s earlier but
  needs checking that no decoration appears late.
- Remaining forced layouts (select enhancer 0.65 s, `__introUnhide` 0.8 s - one intended full layout, notice `place()` 0.3 s).
