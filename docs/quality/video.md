# SnakeList video - private preview (v6.98 overhaul, area `video`)

Eduardo: "DO NOT PUBLISH THE VIDEO BEFORE I APPROVE IT." He had asked several times for a preview he could actually
play and never got one. This work gives him one **inside the private claude.ai testing copy only**, behind a clearly
labelled control. Nothing here touches the public website: no video in `index.html`, `main`, GitHub Pages or the repo.

## Files (all outside the repo, in the scratchpad)

| File | What | Size | Format |
|---|---|---|---|
| `/tmp/claude-0/s/567477170536/scratchpad/video/preview/snakelist-preview-v2-master-1080p.mp4` | master (keep) | 61.1 MB | 1920x1080, 30 fps, H.264 High, ~6.3 Mbps + AAC LC 48 kHz stereo 256 kbps, 74.30 s, faststart |
| `/tmp/claude-0/s/567477170536/scratchpad/video/preview/snakelist-preview-v2-web.mp4` | web copy for the artifact | 11.6 MB (limit 15 MB per file) | 1920x1080, 30 fps, H.264 High two-pass 1.15 Mbps (max 2.5) + AAC LC 96 kbps stereo, 74.30 s, `+faststart` (moov at byte 36) |
| `/tmp/claude-0/s/567477170536/scratchpad/video/preview/snakelist-preview-v2-poster.jpg` | poster | 94 KB | 1280x720 JPEG (title card: logo, DISCOVER. EXPLORE. REMEMBER., Asian Vine Snake, photo credit) |
| `/tmp/claude-0/s/567477170536/scratchpad/video/preview/snakelist-preview-v2-contact-sheet.jpg` | one frame per scene, labelled | 0.56 MB | 2560x1560 |
| `/tmp/claude-0/s/567477170536/scratchpad/video/preview/art-vp/` | the built testing copy with the preview control | 504 files, 234.3 MB + page 14.6 MB = 248.9 MB | `publish/batch-1..6.json` ready (not published) |

Earlier renders are unchanged: `scratchpad/video/v3/snakelist-preview-v1.mp4` (v1, 74.3 s) and the 4 Dec
`snakelist-official-v1.mp4` / `snakelist-short-v1.mp4`.

## How to view

* Locally: `python3 /tmp/claude-0/s/567477170536/scratchpad/u8serve.py 9003 /tmp/claude-0/s/567477170536/scratchpad/video/preview/art-vp`
  then open `http://127.0.0.1:9003/index.html`, click **"Opening video preview (private)"** (bottom left) or
  **Previews -> Opening video (private) -> Play**.
* In the claude.ai testing copy: once the lead publishes this build (`python3 tools/build_artifact.py --out <dir> --christmas on --events on --offline --video-preview <web mp4> --video-poster <poster jpg>`), the same control is there.
* The files themselves can be played directly with any player.

## Items

### 1. Inspect the v1 preview
* **Problem:** in v1 the homepage scene (17-20 s, "4,273 snake species") showed the **SnakeList Plus "COMING SOON" promo
  card** (EUR 4.99/year, Learn more / Not now) and the red **"Door 8 is ready to open"** and **"Christmas tasks 1 present
  ready"** chips - a pop-up and to-dos in the opening of the film. It also showed the header badge V6.78.
  Evidence: `docs/evidence/video-v698/before-film-home-scene-18s.jpg`.
  Everything else checked on ~30 frames (contact sheets of 0-24 s and 24-74 s): no broken frames; the only black
  frames are the intended fade-to-black transitions (blackdetect: 0-0.23 s, 10.57-10.90, 58.40-58.70, 63.90-64.20).
* **Root cause:** `tools/video/capture/scenes.js` `home()` hid only nudges/cookie bar/welcome (`lib.js`), not the Plus
  card (`#slp-card`) or the event "hot" chips (`.sl-ev-xn.is-hot`).
* **Change:** `home()` now adds `#slp-card, .sl-ev-xn.is-hot { display: none !important; }` to the page before
  recording (the countdown banner and the "Christmas Cabin" chip stay). Re-captured only the home clip against the
  current app (v6.97) and re-rendered only that scene (`edit.py <work> --only home --join`); all other scenes are the
  v1 renders (work dir `scratchpad/video/v4`, frames symlinked from v3).
* **After:** `docs/evidence/video-v698/after-film-home-scene-18s.jpg`, `after-film-contact-sheet.jpg`. Same length
  (74.30 s), loudness -16.0 LUFS, true peak -1.5 dBFS, LRA 6 LU.
* **Tests:** `VIDEO=<master> node tests/video-preview.js` -> 50 PASS 0 FAIL.

### 2. Web copy
* Two-pass 1.15 Mbps at 1080p and at 720p compared against the master: SSIM 0.981 (1080p) vs 0.977 (720p); text
  crops viewed side by side - the 1080p copy keeps the UI text sharper, so it is the one used (11.6 MB).
  Frames viewed: species-page text crop, photo dissolve at 9 s.

### 3. Preview control in the testing copy only (`tools/build_artifact.py`)
* New options `--video-preview <mp4>` (must be .mp4, <= 15 MB, asserted) and `--video-poster <jpg>`. Without them
  nothing is added (checked: no `sl-vp-pill` in a build without the option).
* Files: `vp/snakelist-video-preview.mp4`, `vp/snakelist-video-poster.jpg` (published next to the page).
* UI (`VIDEO_PREVIEW_JS` / `VIDEO_PREVIEW_CSS`, injected after the Previews script):
  * a dark-green pill **"Opening video preview (private)"** fixed bottom-left, shown only while the homepage hero
    (first screen) is on screen: once it scrolls away (SnakeList then folds the hero up) the pill steps aside, so it
    never covers the checklist, the "See snakes from" sheet or toasts (a first version stayed and covered that sheet on
    the phone). From then on the way in is **Previews -> Opening video (private) -> Play** in the header;
    on the hero it sits just above the photo credit (`.hero-sp`) so it never covers the licence credit;
  * a row **"Opening video (private)" / Play** in the Previews panel;
  * a modal player: title, yellow tag **"Private preview - not published"**, length and size, the poster,
    native controls, a close button (x, Esc, click outside), and "Only in this testing copy. It is not on
    snakelist.com and is not public until you approve it." It never autoplays; closing pauses it.
  * The video element is only created on the first click (nothing downloads before). It first asks the file with
    `Range: bytes=0-1`: if the host answers 206 the file is streamed; otherwise (or on a media error) it is fetched
    whole and played from a blob URL, so seeking works on hosts without byte ranges (the claude.ai file host's range
    support was not verifiable from here).
* The real first-visit opening is untouched (checked: a fresh visit still shows the opening, the preview is closed and
  nothing of it plays).
* **Limits:** build is 504 files (assert <= 505) and 248.9 MB incl. page (assert <= 250 MB); the assertion was NOT
  raised. There is only ~1 MB / 1 file of headroom left under the existing assertion.

### 4. Tests (Playwright, `scratchpad/video/preview/test_vp.js`, served with u8serve on 9003)
See the result block below. Desktop 1366x900 and phone 390x844 (isMobile, hasTouch; the test adds the viewport meta
that the claude.ai publish wrapper adds).

`node tests/video-preview-artifact.js http://127.0.0.1:9003/ docs/evidence/video-v698 1 after` against
`scratchpad/video/preview/art-vp` served by u8serve (no byte ranges, so the play-from-memory path) - final run:

```
PASS desktop: pill visible
PASS desktop: pill label "Opening video preview (private)"
PASS desktop: pill inside the viewport {"x":14,"y":798.359375,"width":249.03125,"height":35.59375,"vw":1366,"vh":900}
PASS desktop: pill does not cover the hero photo credit (clear)
  under the pill (centre): DIV.hero-media fill-drawn
PASS desktop: no video element before the control is clicked
PASS desktop: modal says "Private preview — not published"
PASS desktop: metadata loaded {"d":74.304,"w":1920,"h":1080,"src":"blob:http://127.0.0.1:9003/ec4dbfaa-2034-4628-b71b-b2a1ef8424cf","poster":"0.0.1:9003/vp/snakelist-video-poster.jpg"}
PASS desktop: not autoplaying after opening
PASS desktop: playing, currentTime [0,2.522416,false]
PASS desktop: seeking to 0:30 works {"t":31.252342,"src":"blob:http://","seek":74.304}
PASS desktop: close works {"hidden":true,"paused":true,"pill":true,"lock":false}
PASS desktop: Escape closes
  before the Previews panel: {"scrollY":0,"heroBottom":900,"heroH":900,"vh":900,"pill":"visible"}
PASS desktop: pill shown only while the hero is on screen
PASS desktop: Previews panel open for the screenshot
PASS desktop: row in the Previews panel
  Previews panel at {"x":766,"y":73,"w":300,"h":864,"scrollY":0}
PASS desktop: Previews row opens the player
PASS desktop: pill steps aside once scrolled to the checklist
PASS desktop: back at the top, pill follows the hero {"hero":false,"pill":"hidden"}
PASS desktop page errors: []
PASS phone390: pill visible
PASS phone390: pill label "Opening video preview (private)"
PASS phone390: pill inside the viewport {"x":10,"y":697.015625,"width":230.640625,"height":32.390625,"vw":390,"vh":844}
PASS phone390: pill does not cover the hero photo credit (clear)
  under the pill (centre): DIV.hero-media fill-drawn
PASS phone390: no video element before the control is clicked
PASS phone390: modal says "Private preview — not published"
PASS phone390: metadata loaded {"d":74.304,"w":1920,"h":1080,"src":"blob:http://127.0.0.1:9003/e1872ace-0ce9-41aa-9e63-f21edbf514f3","poster":"0.0.1:9003/vp/snakelist-video-poster.jpg"}
PASS phone390: not autoplaying after opening
PASS phone390: playing, currentTime [0,2.659677,false]
PASS phone390: seeking to 0:30 works {"t":31.685534,"src":"blob:http://","seek":74.304}
PASS phone390: close works {"hidden":true,"paused":true,"pill":true,"lock":false}
PASS phone390: Escape closes
  before the Previews panel: {"scrollY":0,"heroBottom":844,"heroH":844,"vh":844,"pill":"visible"}
PASS phone390: pill shown only while the hero is on screen
PASS phone390: Previews panel open for the screenshot
PASS phone390: row in the Previews panel
  Previews panel at {"x":74,"y":112,"w":300,"h":864,"scrollY":0}
PASS phone390: Previews row opens the player
PASS phone390: pill steps aside once scrolled to the checklist
PASS phone390: back at the top, pill follows the hero {"hero":false,"pill":"hidden"}
PASS phone390 page errors: []
PASS desktop fresh visit: video preview not open, nothing of it playing {"intro":true,"vpOpen":false,"playing":[]}
ALL PASS
EXIT 0
```

Same test against a range-capable server (`serve`, 206 answers, so the streamed path): metadata, play, seek to 0:30 all
PASS on desktop and phone ("ALL PASS"). Build without the option (`... 0 before`): no control, no console errors on
desktop and phone ("ALL PASS"). `VIDEO=<master> node tests/video-preview.js`: 50 PASS 0 FAIL.

Screenshots (`docs/evidence/video-v698/`): `before-*-home.jpg` (no control without the option), `after-*-control.jpg`,
`after-*-control-scrolled.jpg`, `after-*-player.jpg` (poster + labels), `after-*-playing.jpg` (after seeking to 0:30),
`after-*-previews-panel.jpg` (the panel itself), `after-*-top-after-scroll.jpg` (pill gone once the hero folded), `after-desktop-first-visit.jpg`.

## Not done / uncertain
* Only the home scene was re-filmed. The other scenes are the v1 captures from the morning of 8 Dec (app ~v6.78-6.9x);
  they show no pop-ups, but small UI details may differ from v6.97/6.98.
* Range support of the claude.ai file host is unknown; the code handles both cases (tested both locally: u8serve has
  no ranges).
* Nothing was published; the lead/Eduardo publish the testing copy. The film itself stays unpublished until Eduardo approves.
