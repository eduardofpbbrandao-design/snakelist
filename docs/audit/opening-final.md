# The opening: frame-by-frame audit and one-timeline rebuild

Same concept and design as before: wall of snake photos with the logo -> the opening photo full screen -> SnakeList logo and the
short line -> soft blur into the page -> Scroll to continue. Nothing was redesigned. This is about *how* it plays.

Previews (`?opening=collage`, `?opening=cinematic`) are untouched. Everything below is the live opening.

## How it was recorded

`Page.startScreencast` (Chrome DevTools) with every frame kept and sampled every 100 ms for the first 9 s (slow runs: 22-34 s), plus
in-page logging of every class change of `#intro` / `#sl-hero`, long tasks, and any visible `<img>` that was not decoded yet.

* 1280x800 and 390x844 (touch), first visit (empty storage) and returning (`sl-intro-seen`).
* Slow: CDP `Emulation.setCPUThrottlingRate 4` + `Network.emulateNetworkConditions` 1.5 Mbit/s, 150 ms.
* Comparison runs used the unchanged page (`git show HEAD:index.html`) served next to the new one.

**Caveat, honestly:** the machine was shared by several agents (load average 14-27 on 4 cores). The screencast then only delivers
2-6 frames per second and the page's own start-up has long tasks of 0.5-2.5 s, so absolute times are stretched and fine smoothness
can't be judged from the frames. Root causes below were found from the code and confirmed in the recordings/traces; frame strips
show phases, not 60 fps motion.

## Glitches found (before)

| # | When (first visit, computer unless noted) | What | Root cause |
|---|---|---|---|
| 1 | 0.6 s (phone 0.3-0.6 s) | empty dark screen | the logo started at once on its own clock while the photos waited separately (see 2) |
| 2 | 0.9-1.5 s (phone 0.9-1.5 s; slow 4.6-6.0 s) | the logo and tick appear first, then the eight wall photos pop in one by one | the opening was released when the fonts were in (<= 250 ms); each tile paused its own fade (`ph-wait`) until *its* image decoded - 9 independent clocks |
| 3 | 1.5-3.9 s | the finished wall holds still for ~2.4 s (slow: ~15 s) | 2.1 s timer, then a "page calm?" poll (up to 3.8 s) and a 4.5 s fallback, both waiting for `readyState` - never true on a slow connection |
| 4 | returning run: 3.16-6.83 s | a 1.1 s glide took 3.7 s (slow motion), it paused with every long task | the glide and the wall's fade were moved frame by frame by `requestAnimationFrame` on the page's main thread (capped at 70 ms per frame) while SnakeList was still being read in |
| 5 | start of the hand-over | the thin gaps between the wall photos switched from dark green to the photo in one frame | `.intro-glide { background: transparent; transition: background-color }` - a gradient background can't transition, it vanished |
| 6 | during the hand-over | the green light stayed over the photo until the last 0.22 s | it was not part of the hand-over at all |
| 7 | from the end of the opening (computer) | a pale 10 px stripe down the right of the photo screen | the scrollbar strip (`scrollbar-gutter: stable`) shows the page's light background once the scroll lock ends |
| 8 | 3.2 s settle after the hand-over | the photo zoomed out around its middle (the head drifts); with `?christmas` the Santa hat (a separate layer) did not scale with the photo and slid on the head | the 1.07 -> 1 settle was a CSS transition on the `<img>` only, origin centre |
| 9 | slow: 14.7 s | the line and the Explore button faded in hidden under the still-playing opening, so when the photo finally appeared they were just there | an independent `setTimeout(go, 9000)` |
| 10 | slow: 2.8-3.0 s | two pale frames (SnakeList's light background) before the dark opening | the dark start was decided in a body script, after ~2 MB of HTML; the browser painted before it ran |
| 11 | slow: 19.8 s | a hard cut from the wall to the photo, and the photo's soft surround not drawn (flat green) | the hand-over never started (item 3); the 15 s watchdog ended it with `display:none` |
| 12 | slow: 3.8-4.2 s | "Loading SnakeList..." for a moment, then the logo alone on dark | (2): release after 250 ms whatever the photos did |
| 13 | reduced motion | wall -> photo was a hard cut after 0.82 s of nothing | `.intro-wipe { transition: none }` under reduced motion |
| 14 | returning visitors | same full-length opening every time | `sl-intro-seen` was never read |
| 15 | photo failing to load | after 1.8 s the hand-over went on into an empty green photo screen | fixed cap, no retry |
| 16 | photos | first visit always opened on the Smooth Green Snake (photographer/licence not recorded); Settings offered photos whose head is tiny full screen; on phones the logo sat on the snake's head/body for most photos | data |
| 17 | `?christmas` | Amazon Tree Boa and Ladder Snake: the hat brim touched/covered the eye | photo-hats.json positions |

Also found while fixing: two of the new hand-over animations could not be played by the graphics chip (Chrome trace:
`compositeFailed: 64`, "target has incompatible animations") because `.photo-zoom` still had its finished CSS `wall-in` holding
its transform; fixed (see below). The bottom blur itself was checked at full resolution with the contrast raised: no horizontal
edge, no dark rectangle, the text is never blurred (the blur layers are behind it) - no change needed there.

## What changed (snakelist-synced.html)

One timeline, driven by one moment and real readiness, not by guessing timers:

1. **hold** - the opening waits until all eight wall photos are decoded and the logo's built-in letters are in (max 2.5 s;
   "Loading SnakeList..." only after 1.1 s). Only the soft green light may already open (it is just light).
2. **in** - everything of the wall (tiles' wave, wall zoom, logo, tick) starts on the same frame (the CSS animations are released
   together). Returning visitors: the same animations at 1.6x.
3. **look** - 2.1 s (returning 1.25 s, reduced motion 1.7 / 1.1 s). If the opening photo is already decoded at the start of the
   look (usual: it is preloaded at the top of the page), the whole hand-over is **put on the clock right then**, with the look as
   its delay - so a busy page can't stretch the still wall. Otherwise it starts when the look is over and the photo is decoded
   (`img.decode()`; on failure the next photo of the rotation is tried, never last visit's; after 6.5 s it hands over anyway and the
   photo fades in only once decoded - `hm-wait`).
4. **hand-over** - all Web Animations on transform/opacity, created in one go so they share one start (graphics chip, not the main
   thread): logo glide 1.1 s (0.8 s), wall push + fade, its dark ground and green light fade with it (now `.intro::after` /
   `::before`, fading on the same delay), the photo layer settles 1.07 -> 1 around the **snake's head** (`--hero-fo`, from each
   photo's focal point) - the whole layer, so a Christmas hat moves with the photo.
5. **landed** - also on the same clock: the photo's identical logo is switched on under the gliding one the moment it arrives and
   the opening fades 0.22 s. The logo is revealed once. The page's bookkeeping (`hero-landed`, `sl-intro-done`, the words) follows
   whenever the main thread gets to it - nothing on screen waits for it.
6. **skip** - a scroll/tap/key at any moment: a hand-over still waiting starts now (every part moved on by the same amount - no
   jump), what is left plays 1.8x, and the scroll carries on into SnakeList as before. No new scroll lock; the page never jumps.
7. **watchdog** (15 s) fades (0.45 s) instead of cutting. **Reduced motion** (system or Settings > Reduce motion): nothing moves -
   wall and logo fade in together, then the opening fades into the photo screen.
8. First frames: the dark start is decided in the `<head>` (`SL_QUICK_REOPEN`, `SL_CAME_BACK` and `sl-intro-lock` moved there),
   and the page's ground while locked is the opening's own first frame (green light + wash), so there is no step when it arrives.
9. The words' 9 s fallback only fires once the opening is over. The scrollbar strip has the photo screen's dark green while the
   photo screen is on (`html.sl-on-hero`).
10. `placeLogo` measures the photo from its layout (not the possibly-scaled screen box); the logo keeps exactly its old size.

### Photos

* Live rotation 15 -> 11. Out (kept only so a photo someone already chose in Settings still opens for them):
  Smooth Green Snake (no recorded photographer/licence), Central Plains Milksnake and Texas Coral Snake (head too small at full
  screen), Oman Saw-scaled Viper (camouflaged on a busy background, snake and logo hard to read). No new photos were added (the 10
  extra pool photos of the cinematic preview are still waiting for Eduardo).
* First visit now opens on the Asian Vine Snake. No repeat of last visit, stable within a visit, Settings choice wins (unchanged
  logic, now tested).
* Per photo: focal point `fo` (the head) for the settle and the phone crop (`pm`, head as central as the photo allows); on upright
  screens the logo sits just under the photo (`lgm`) instead of across the snake. Computers show the whole photo (unchanged).
* Christmas: hats re-checked zoomed at 1280x800 and 390x844 for all 11; Amazon Tree Boa and Ladder Snake moved back off the eye
  (`tools/christmas/photo-hats.json`).

## After

Re-recorded with the same tools: no black or pale frame (first visit, returning, computer, phone, slow); wall and logo arrive
together; no photo shown before it is decoded; hand-over parts share one start time (spread 0 ms in the test); the slow 4x/1.5 Mbit
run now ends at ~12 s with a normal hand-over instead of the watchdog cut at 19.8 s. Still visible on this overloaded machine: the
start of each phase can be late by the page's long tasks (it is delayed, never skipped), and on a very slow connection wall photos
still missing after 2.5 s fade in late on their own.

Tests: `tests/opening-final.js` (new).
