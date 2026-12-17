# Presentation mode + Santa-hat pom-pom class video player (P17 helper "present", 16 Dec 2026)

Status: **P17-PRES: TESTED - NOT DEPLOYED** (worktree branch, not merged, not pushed).
**VID-POMPOM: BUILT and TESTED (test mode only) - DISABLED until Eduardo approves the video** (`CLASS_VIDEO.enabled = false`;
nothing is clickable and nothing changes for anybody). No version bump, no NEWS, no video committed.

| Component | Classification | Reason |
|---|---|---|
| Pop-up turn `SL_canPrompt` / `SL_whenPrompt` / `SL_whenQuiet` (H9) | KEEP (wrapped, not edited) | already the one place every self-showing pop-up waits for; Presentation mode closes it instead of touching each pop-up |
| "Already seen" flags (opening, tutorial, level choice, What's new, Christmas welcome, tips, nudges) | KEEP (read-only overlay) | while the mode is on they are only *read* as seen; nothing is written, so turning it off gives the visitor's real state back |
| Settings > When SnakeList opens (`sl-start-from=photo`) | KEEP (reused) | the existing "start on the photo" path is what "no opening animation" means; the mode reads it as "photo" |
| Settings > Display | POLISH (one row added) | a "Presentation mode" switch next to Full-screen mode, same row/switch component |
| Santa hat on the logo (`christmas/xmas.js` XM_ART.hat) | KEEP, untouched | the brief says keep the logo and hat as they are; the hit area is drawn in the hat's own coordinates instead |
| Header logo click = home | KEEP, untouched | the pom-pom swallows only its own click (window capture), every other point of the logo still goes home |
| Class video player | NEW | none existed |

## 1. Presentation mode (P17-PRES)

**Switch:** Settings > Display > "Presentation mode" (switch), or `?present=1` (remembered on this device: localStorage
`sl-present=1`). Off: the switch, the pill's **Exit**, or `?present=0`. The pill (top centre, 22 px high, at the very top of the
page so it scrolls away and never sits over content; 55% opacity until hovered) has Exit and x (x hides the pill for this
visit only; the mode stays on).

**While on:**
* No opening: SnakeList opens straight on the cover photo (the existing quick-reopen path, `SL_QUICK_REOPEN`). Tested on a
  brand-new visitor.
* Nothing comes up by itself: `SL_canPrompt`, `SL_promptsReady`, `SL_promptsReadyHero` answer "no", `SL_whenPrompt` drops,
  `SL_whenQuiet` drops what comes by itself and runs at once what answers the user (`direct`). Read-as-seen keys:
  `sl-start-from` (photo), `sl-intro-seen`, `sl-tour-seen`, `sl-tour-done`, `sl-level-seen`, `sl-news-off`, `sl-news-shown`,
  `sl-xmas-welcome-seen(:*)`, `sl-idea-tip`, `sl-coach-tip`, `sl-bm-hint-done`, `sl-ev-pvtip`, `sl-install-nudge-shown`,
  `sl-ipc-shown` ("See snakes from" nudge), `sl-cabin-hint3d`, `sl-tour-tip-*`, `sl-ev-legend-seen:*`.
* CSS safety net (hidden if anything still shows): `.sl-nudge` (install, "See snakes from"), `.keep-nudge`, `#sl-idea`,
  `.sl-tour-tip`, `.sl-coach-tip`, `.sl-ev-toast` (seasonal achievement toasts), `#sl-welcome` (welcome back), `.xm-pt`
  (Christmas pointer tips), `#xm-welcome`, `#sl-fest-banner` (festival promo banner), `#slp-card` (Plus promo card).
* Still working: messages that answer a click (bookmark saved, Christmas toasts after a click: `#xm-toast`), sign-in and
  account, sync, "Poor connection"/offline notices, all navigation, the Christmas event button/card (they are page content,
  not pop-ups). No sound ever autoplays (Christmas music/fire start only when the user turns them on - checked in
  `christmas/xmas.js`: `st.music=false` at start); the only autoplaying video is the opening's own clip, which is skipped.
* Normal visitors (mode off): the overlay and wrappers are pass-through (`P.on` false) - tested: no class, no pill, settings
  read as they are.

Not done / known: Settings > "When SnakeList opens" shows "photo" while the mode is on (it is read through the same overlay);
the cookie banner (`sl-consent`) was left alone on purpose (a legal choice, not a promotion) - on a computer that never chose,
it still asks once.

## 2. Pom-pom class video player (VID-POMPOM) - DISABLED

Code: `snakelist-synced.html` `<script id="sl-classvideo-js">` + `<style id="sl-classvideo-css">`, config at its top:
`var CLASS_VIDEO = { enabled: false, src: "", poster: "" };` While `enabled` is false (or src is empty) the script returns
before adding anything: no hit area, no key button, no player, `?classvideo=1` does nothing (tested).

**To enable after Eduardo approves the full video with sound:** put the MP4 next to index.html (or a CDN URL), set
`enabled: true, src: "video/<file>.mp4", poster: "<thumbnail>.jpg"`, rebuild, test with `tests/present-p17.js`.

**Trigger - only the pom-pom:**
* The hat is a painted picture (`XM_ART.hat`, 284x272 webp) inside `#mark-snake`. The pom-pom's centre/radius were measured
  from its pixels: (0.1848, 0.5799) of the picture, radius 0.0968 of its width. At run time those points are put through the
  hat's real SVG transforms up to `#mark-snake`, and an invisible `<circle class="sl-cv-hit">` is added to each logo that shows
  the hat (the cover photo's logo `#sl-hero svg.snake-s` and the header logo `.sl-header .sl-title svg.snake-s`). Being in
  the logo's own drawing it moves and scales with the logo in every layout; it is also re-placed on resize, font load,
  pointer-type change and every 1.5 s (the cover's logo is rebuilt by the page), and hidden when the hat is hidden
  (`--xm-hat-o` 0, e.g. New Year) or gone (after Christmas).
* Size (honest trade-off): the pom-pom on the logo is tiny - about 6.5 px across on the cover-photo logo at 1366x768 and
  1920x1080, ~3.5 px on the phone header logo - and the hat touches it on the right (crown), above (the folded tip) and
  the S is right below. A 24 px area (the brief's touch size) would cover the hat's tip and crown, which Eduardo said must NOT
  open it. So the circle always holds the whole pom-pom, may grow (mouse: up to pom-pom + 3 px; finger: up to 22 px) only up
  and to the left, and is shrunk until it stays 1.5 px clear of keep-out points on the crown, the folded tip and the brim.
  Result: ~9.5 px across on the cover-photo logo at 1366 and 1920 (the pom-pom + ~1.5 px), ~6 px on a phone. Precise with a
  mouse (Eduardo's classroom computer); on a phone it needs a careful tap. If Eduardo prefers a bigger target that may
  touch the hat's tip, change `KEEP` / the 1.5 px margin in `place()`.
* Clicks on the circle are taken at window capture (pointerdown...click), so the logo's "home", the cover photo's "go into
  SnakeList" and the activity log never see them. Every other point of the logo behaves as before (tested: header click on
  the letters still goes home; the brim, crown, S and letters are not part of the hit area and do not open anything).
* Keyboard: a hidden `<button class="sl-cv-key" aria-label="Open the class video">` right after each logo (Tab order); when
  focused it becomes a yellow ring on the pom-pom; Enter/Space open the player (and go no further).
* After Christmas: `?classvideo=1` opens the same player once SnakeList is on screen; closing removes the parameter from the
  address (history.replaceState, no reload).
* Tests only: `?classvideo-test=1&cv-src=<same-site path>` works on localhost/127.0.0.1 only (never on snakelist.com - no
  outside video can be injected), `&classvideo-debug=1` outlines the hit area.

**Player:** dark forest-green dialog (`role=dialog`, `aria-modal`), the real SnakeList wordmark (`#mark-snake` + "nake
List") and "Class presentation", 16:9 video, big "Play video" button (no autoplay - he presses Play), bar under
the video: Play/Pause, time, seek, Mute, Volume, Full screen (the whole player goes full screen, bar auto-hides after 2.5 s
while playing). Close (x), Escape (first Escape leaves full screen), Tab trapped inside, focus returns to where it was. At
the end: "Thank you for watching!" + **Return to SnakeList** (primary, focused) and Watch again. Closing pauses the video,
restores the exact scroll (the page behind cannot scroll while it is open), reloads nothing, does not replay the opening,
starts no other video, and the cover photo stays as it was.

## Tests

`tests/present-p17.js` (PORT=<port> VIDEO=<small mp4 outside the repo> node tests/present-p17.js <evidence-dir>):
* Presentation-mode part: all PASS (run of 00:20-00:30, 17 Dec): off by default; ?present=1 on + remembered; no opening
  (`SL_QUICK_REOPEN`, never a Skip button); brand-new visitor idle 60 s on the photo + 45 s in the list = nothing came up;
  returning visitor idle 20 s + 30 s = nothing; the real "seen" settings are not written; a message answering a click still
  shows, one that comes by itself does not; Settings switch shows ON, turns OFF and ON at once; pill Exit turns it off,
  x hides only the pill; ?present=0 turns it off with data and the user's own `sl-start-from` intact; no page errors.
  (The first full run flagged the "Loading SnakeList..." cover that every visit shows while the 14 MB page arrives; the test
  now counts the opening by its Skip button instead.)
* Pom-pom part: **94 passed, 0 failed** (final run): disabled by default (also with ?classvideo=1 and with the test flag
  but no video): nothing added, no focusable control, the pom-pom click opens nothing. Test mode at 1366x768, 1920x1080
  and phone 390 (tap): the rendered pixel at the computed pom-pom is white/whitish (the geometry really lands on the
  pom-pom), the hit area is on top there; clicking exactly the pom-pom opens the player (16:9, on screen, paused, focus
  inside) on the cover logo AND the header logo; Escape closes it with the same scroll, the cover photo still there, a
  window marker still set (no reload); brim, crown, S and letters are not part of the hit area and clicks there open
  nothing; the header logo's own click still goes home; keyboard: the hidden button takes the focus with a ring on the
  pom-pom, Enter and Space open, Tab stays inside; Play, Pause, Mute, Volume slider, Full screen (in and out); at the end
  "Return to SnakeList" is shown and focused and closes it, focus back on the logo, no other video playing; x closes;
  ?classvideo=1 opens it and closing removes the parameter. No page errors.

Older tests re-run one at a time (results below).
* `tests/shell-v698.js` - ALL PASSED
* `tests/festival-logos.js` - 55 passed, 0 failed (the Christmas hat / logo unchanged)
* `tests/newyear-v709.js` - 70 PASS, 0 FAIL
* `tests/mobile.js` - ALL PASSED
* `tests/xmas-v699.js` - ALL PASSED

## Evidence (`docs/evidence/present-p17/`)
* `before-normal-hero-1366.jpg` (mode off, a normal visit) / `after-present-hero-1366.jpg`, `-1920.jpg`, `-390.jpg` (mode
  on: the same page + the small pill at the top), `after-present-list-top-1366.jpg` (top of SnakeList: pill above the header
  buttons), `after-present-settings-1366.jpg` (Settings > Display: Presentation mode ON).
* `debug-pompom-hit-area-hero-4x.jpg` (the hit area outlined in pink - debug flag only, never shown to anyone) and
  `debug-pompom-no-outline-hero-4x.jpg` (the same spot as everybody sees it: nothing visible).
* `keyboard-focus-ring-1366.jpg` (Tab to the hidden button: a ring on the pom-pom).
* `player-open-1366x768.jpg`, `player-open-1920x1080.jpg`, `player-open-390x844.jpg`, `player-end-1366.jpg` (with a generated
  colour-bar TEST clip - not the class video, which is not in the repo and not approved yet).

## Merge notes (shared code touched)
* `snakelist-synced.html` head: new `<script id="sl-present-early">` right after `sl-fstyle-early` (before every other script).
  It wraps `Storage.prototype.getItem` (pass-through unless the mode is on, then only for the keys listed above) and turns
  `window.SL_canPrompt / SL_promptsReady / SL_promptsReadyHero / SL_quietNow / SL_whenPrompt / SL_whenQuiet` into accessor
  properties whose setter wraps whatever function is assigned (copies own properties such as xmas.js's `__xm`).
* Settings builder: one `row("tour", "Presentation mode", ..., sw("ss-present", ...))` after the Full-screen row, and one
  `setSw("ss-present", ...)` in `paint()`. The click is handled in `sl-present-js`.
* End of the file: `sl-present-css`, `sl-classvideo-css`, `sl-present-js`, `sl-classvideo-js` (own blocks).
* No other function edited.
