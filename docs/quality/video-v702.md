# SnakeList launch film v4 (v7.02 remake, area `video`)

Eduardo watched v3 on 12 Dec: "THE VIDEO IS STILL BAD - REMAKE IT AGAIN, PROPERLY." This round re-made the film:
new music (a real, professionally produced, licensed track instead of the generated score), new dark-theme app
footage framed tightly through a window on a dark stage, bigger and fewer words, no Cabin, a shorter film (57 s) and
a shorter end card. Nothing was published or pushed; no video file is in the repo. The files are private, in the
scratch folder (paths at the end), waiting for Eduardo's approval.

## Classification (v3 -> v4)

| Component (v3 time) | Verdict | One-line reason |
|---|---|---|
| Music - generated "orchestral" score (whole film) | **REPLACE** | Sample-player score built in code: thin, MIDI-like, no real performance; the most likely reason it "sounds bad". Now a professionally produced CC BY 4.0 track. |
| Sound effects (25 cues) | **SIMPLIFY** | 25 ticks/chimes were busy and synthetic. Now 3 very quiet ticks (Mark Seen, Save, quiz answer), peak -30 dBFS, well under the music. |
| Opening photos (0-12 s) | **KEEP / POLISH** | The best part of v3. Kept the 4 strongest CC BY 4.0 photos, cut on the music's bars (2 bars each), type made larger (96 px). |
| Title card (12-16.8 s, 4.8 s static) | **POLISH** | Static hold, dim logo. Now 4.2 s, the dark-background wordmark (brand/snakelist-logo-dark.svg without its box) zooming in from a soft blur, on a cut on the music's first big phrase. |
| Empty backdrop frame (16.5 s) | **REMOVE** | A frame of nothing between title and app. Now a hard cut on the bar. |
| Search + Mark Seen (17-26 s, pale full-screen UI, toast covering it) | **REBUILD** | Small pale UI on a big green slab, then a washed-out full-frame page; achievement pop-up covering the top. Re-captured in the app's own dark theme at 2x, shown through a window with the camera on the search box, then on the card as Mark Seen is clicked (cursor + click ring). Pop-ups hidden. |
| Range map (26.4-29 s, pale small panel) | **REBUILD** | Now the dark map, full frame, pushing in on Africa. |
| 3D globe flight (29-33.6 s) | **KEEP** | Strong footage; re-used (same capture), cut on the music edit, played 1.4x so the flight lands in 4 s. |
| Species page (33.6-38.4 s, reading-page text) | **POLISH** | Shortened to 4.2 s, starts closer and pushes on the hero (photo + name). Still the light page (the species pages have no dark theme). |
| Sighting form (38.4-43 s) + Journal (43-45.6 s) | **REBUILD / CUT** | Pale form with a blank frame at 42.5 s; the Journal was tiny. Now the dark form, tight on WHERE + Save, then a cut to the card showing "12 Dec 2026 - Mole National Park, Ghana". Journal cut. |
| Quiz (45.6-48 s, small panel, pale) | **REBUILD** | Re-captured dark: big photo + the four answers, the right one clicked. |
| 3D Ball Python (48-55.5 s) | **KEEP** | The best app footage. Re-used, now on the musical climax, with a lower-left caption instead of a plate. |
| Christmas homepage + Cabin + present (55.5-63 s) | **REMOVE** | Eduardo: no ugly Cabin footage as a selling point; the Cabin is being rebuilt by another helper. Nothing Christmas-only is shown (the app's small Santa hats on icons are visible, as on the live site this month). |
| "What's next / Coming soon" (63-67 s, small text on a slab) | **REMOVE** | Static text card, hard to read on a phone. |
| New: checklist scroll (44.5-47.9 s) | **NEW** | The dark checklist's photo cards scrolling - shows breadth. |
| New: last photo (47.7-51.1 s) | **NEW** | Red-tailed Racer, "Which will you find next?", leading into the end card on the music's final hit. |
| End card (67-76.4 s, 9.2 s) | **POLISH** | Same required words; now 5.9 s, lands on the last chord, credits fade in under it (incl. the music licence), then fade out. |

## Review of v3 (watched frame by frame)

Contact sheets every 0.5 s (`scratchpad/video/w4/review/sheet0..3.jpg`, evidence copy
`docs/evidence/video-v702/v3-review-0.5s.jpg`). Weak moments, honestly:

* 0-0.5 s black; 12-16.5 s the title holds still for 4.5 s; 16.5 s one frame of empty backdrop.
* 17-19.5 s: the whole checklist page as a small pale panel on a big dark-green slab - the UI text is tiny.
* 19.5-26 s: light-green full-frame UI that looks washed out; small cursor; the "Achievement unlocked / First
  Python / Family Collector" pop-up sits over the top of the frame for 2 s.
* 26.5-28.5 s: the range map is pale (light map), small, the Ball Python range hard to see.
* 33.5-38.5 s: the species page reads like a document (body text and key facts), pale.
* 38.5-43 s: the sighting form on a pale background; 42.5 s is an almost empty light-green frame with only a cursor.
* 43-48 s: Journal and Quiz as small pale panels; the quiz only becomes big at the end.
* 55.5-62.5 s: Christmas homepage then the Cabin (which Eduardo does not want to sell yet) and a reward card with a
  "Skip animation" button and a "PLUS BONUS" row visible.
* 63-67 s: "What's next" - small text rows on a flat slab, 4 s static.
* 67-76.4 s: a 9 s end card with an unreadable billing block.
* Audio: the generated score (VSCO 2 CE samples played by a script) has no human performance; v3's own spectrogram
  notes and the 25 synthetic UI sounds (ticks, key ticks, glockenspiel chimes) make it sound like a demo.

## Music (licence checked)

* **Track:** "Our Story Begins" - Kevin MacLeod (incompetech.com), 1:25, 129 BPM, "Epic, Suspenseful, Uplifting"
  (winds, strings, brass, percussion, choir), ISRC USUAN1100856 (from incompetech's own catalogue `pieces.json`).
* **Source:** https://incompetech.com/music/royalty-free/mp3-royaltyfree/Our%20Story%20Begins.mp3 (downloaded
  12 Dec 2026, 320 kb/s MP3, 84.6 s; not in the repo).
* **Licence:** Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/) - allows commercial
  use and editing with attribution. The attribution text is copied from incompetech's licence page generator
  (https://incompetech.com/music/royalty-free/licenses/):
  `"Our Story Begins" Kevin MacLeod (incompetech.com) Licensed under Creative Commons: By Attribution 4.0 http://creativecommons.org/licenses/by/4.0/`
  It is on screen in the end credits and in `tools/video/film4.json` ("music"). The edit (one cut) is a change
  permitted by CC BY 4.0; the credit line says "Music:", not that the track is unaltered.
* Other candidates checked (all incompetech, CC BY 4.0): Heroic Age, Americana, At Launch, Fanfare for Space,
  Inspired, Crossing the Chasm, Heartwarming. "Our Story Begins" has the right arc for a 1-minute film: a quiet,
  suspenseful opening, a build, and a big climax that ends on a clean final hit with a reverb tail (ideal for the logo).
* **Edit:** one cut, at two phrase starts found from the onset analysis (spectral flux): 0-28.02 s of the track
  (the opening, 8 + 3 bars of 1.393 s from 0.15 s), then 56.47 s to the end (the build and the climax), joined by a
  40 ms equal-power crossfade just before the downbeat at 56.53 s. Film time after the edit = track time - 28.49 s.
  Every shot change sits on a bar line or a strong onset of the music; the 3D model starts on the climax (37.22 s) and
  the end card on the final hit (51.12 s).
* **SFX:** 3 original generated ticks (45 ms, peak -30 dBFS before normalisation), at the Mark Seen click (18.88 s),
  the Save click (33.74 s) and the quiz answer (35.81 s).
* **Mix:** two-pass loudnorm (linear) to -16 LUFS integrated, true peak target -1.5 dBTP.

## Picture

* **Footage:** the real app (this branch, v7.01 base), recorded with Playwright on a virtual clock at 1280x720 CSS px
  x2 (2560x1440) in the app's **dark theme** (`snakelist.theme = dark`, a setting users have) - deep forest green
  instead of pale green. New captures (`tools/video/capture/film4.js`): find + log, range, quiz, grid. Re-used from
  the v3 captures (same app, 2x-3x, theme-independent): globe, species page, 3D (td-wide, td-close). Demo profile,
  no account. Hidden in every shot: footer (owner's name), Plus promo, red to-do chips, achievement pop-ups.
  (One "First Country" pop-up still appears at the very top of the log capture after Save; it is outside the
  framed area, never on screen.)
* **The window:** `edit4.py` "win" shots show the capture through a 1120x780 rounded window with a soft shadow and a
  hairline edge on a near-black green stage, with a virtual camera inside the window that frames only the part being
  used (search box, the card, the WHERE field and Save, the quiz photo + answers) and eases between keys. UI text is
  ~2x its CSS size at 1080p. Globe, range map and 3D are full frame.
* **Type:** Outfit only (SIL OFL). Captions are 2-3 words: eyebrow (28 px, tracked, emerald) + headline (104 px,
  600). Photo lines 96 px. One motion: 0.5 s fade + 18 px rise.
* **Grade:** light contrast/saturation and vignette over everything (ffmpeg eq + vignette), as v3.

| Film time | Music | Shot |
|---|---|---|
| 0-11.3 | opening, 4 x 2 bars | 4 photos (Bamboo Viper, Eyelash Viper, Rainbow Snake, White-lipped Island Pitviper), "4,273 kinds of snake." / "Each one worth knowing." |
| 11.3-15.5 | phrase 2 | SnakeList wordmark + "Every snake on Earth, in one place." |
| 15.5-19.7 | | DISCOVER "Find any snake." - "ball python" typed, Mark Seen clicked |
| 19.7-23.8 | | EXPLORE "Learn its story." - Ball Python page hero |
| 23.8-28.0 | | EXPLORE "See where it lives." - dark range map, push into Africa |
| 28.0-32.0 | the edit -> build | 3D globe flies to West Africa |
| 32.0-34.6 | build | REMEMBER "Log every sighting." - place typed, Save, the card shows the sighting |
| 34.6-37.2 | build | LEARN "Test what you know." - quiz photo, right answer |
| 37.2-44.5 | climax | IN 3D "Every scale, up close." - Ball Python model, orbit then close-up |
| 44.5-47.9 | climax | 4,273 SPECIES "Build your own list." - checklist scroll |
| 47.7-51.1 | climax | Red-tailed Racer, "Which will you find next?" |
| 51.1-57.0 | final hit + tail | SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com, credits |

## Photos and credits

| Photo | Photographer | Licence (data/photo-licences.json: allowed, commercialOK) |
|---|---|---|
| Common Bamboo Viper *Craspedocephalus gramineus* | Tejas M | CC BY 4.0 |
| Eyelash Viper *Bothriechis schlegelii* | Daniel Mesa | CC BY 4.0 |
| Rainbow Snake *Farancia erytrogramma* | Joshua Liverman | CC BY 4.0 |
| White-lipped Island Pitviper *Trimeresurus insularis* | James Hunt | CC BY 4.0 |
| Red-tailed Racer *Gonyosoma oxycephalum* | Bernard Dupont | CC BY 4.0 |

Each has its own on-screen credit while it is shown and is in the end credits. Photos inside app screens carry their
own credits in the app (visible in frame: the Ball Python page photo "liam0066 - iNaturalist - CC BY 4.0", the quiz
photo credit). Globe imagery Esri, Maxar, Earthstar Geographics; map data OpenMapTiles / OpenStreetMap contributors.

## Measurements and verification

| | Master | Web copy | In-app 720p |
|---|---|---|---|
| File | `snakelist-preview-v4-master-1080p.mp4`, 54.0 MB | `snakelist-preview-v4-web.mp4`, 13.29 MB (limit 14) | `snakelist-preview-v4-app720.mp4`, 10.91 MB (limit 11.5) |
| Video | H.264 High 1920x1080 30 fps, CRF 16 (7.3 Mb/s) | H.264 High two-pass 1.73 Mb/s, 1920x1080 | H.264 High two-pass 1.41 Mb/s, 1280x720 |
| Audio | AAC LC 48 kHz stereo 256 kb/s | AAC LC 128 kb/s | AAC LC 112 kb/s |
| Length | 57.00 s | 57.00 s | 57.00 s |
| Faststart | yes | yes | yes |
| Integrated loudness (ebur128) | **-16.0 LUFS** | -16.0 LUFS | -16.1 LUFS |
| True peak (ebur128 peak=true) | **-2.8 dBTP** (<= -1) | -3.2 dBTP | -3.1 dBTP |
| Loudness range | 7.4 LU | 7.4 LU | 7.4 LU |

Short-term loudness of the mix every 2 s (LUFS): 4 s -17, 8 s -17, 12 s -20 (title), 16-22 s -17, 24 s -20,
28 s -17 (the edit), 30-36 s -18, 38 s -17, 40 s -15, 42-46 s -14 (climax), 48 s -13, 50 s -12, 52 s -13 (final
hit), 54 s -21, then the reverb tail. Quiet opening, build, climax on the 3D model, end on the last chord.

* **blackdetect** (d >= 0.1 s, pixel threshold 0.06), all three files: only 0-0.33 s (fade in) and 56.8-56.97 s (fade out).
* **freezedetect** (1.5 s): nothing - no static hold anywhere (v3: 2.1 s title hold).
* **Contact sheet every 0.5 s** (`v4/snakelist-preview-v4-contact-sheet.jpg`, evidence copy
  `docs/evidence/video-v702/v4-contact-sheet-0.5s.jpg`) checked frame by frame. Found and fixed on the way: the
  wordmark's green box (the dark logo SVG has a backing rect - removed for the film); the search shot cropping the
  left edge of the UI; the sighting form cropped on the left; an empty green window for 0.5 s after Save (the form
  closes - now a cut to the card that shows the saved sighting); captions over the busy checklist (now beside a
  window); 5-line credits (now 3 lines); achievement pop-ups over the action (hidden in capture).
* **v3 vs v4, same story beats side by side:** `v4/snakelist-preview-v4-vs-v3.jpg` (evidence
  `docs/evidence/video-v702/v4-vs-v3.jpg`).
* **Chromium playback:** `node tests/video-film4.js` -> **82 PASS 0 FAIL**: serves each file over HTTP with range
  requests and plays it (unmuted, autoplay allowed) in Playwright's Chromium: correct size, 57.00 s, playback
  advances ~2.42 s in 2.5 s, audio decoded (`webkitAudioDecodedByteCount` > 0) for master, web and 720p. It also
  checks the photo licences against `data/photo-licences.json`, the music attribution text in the credits, the end
  card words, no Cabin footage, loudness/true peak, black frames, sizes and faststart. `node tests/video-film3.js`
  (v3 files, unchanged) -> 66 PASS 0 FAIL.
* **Licence check:** every photo `allowed` + `commercialOK` CC BY 4.0 in `data/photo-licences.json`, author matches,
  on-screen credit + end credits; music CC BY 4.0 with the exact attribution incompetech asks for; Outfit SIL OFL;
  map/globe credits. Music file SHA-256 (downloaded copy): `0d76fed1f908e8141a285674acb3aaa486a8fa91b93e6f90374efddd243f32b1`.

## Files

* `tools/video/capture/film4.js` (new captures), `tools/video/cards4.js` (type), `tools/video/film4.json` (the edit),
  `tools/video/edit4.py` (renderer, re-uses edit3.py), `tools/video/mix4.py` (music edit + mix),
  `tools/video/finish4.py` (deliverables + checks), `tests/video-film4.js`. v1-v3 tools untouched.

To rebuild (W = a scratch folder holding frames/globe, page, td-wide, td-close from the v3 capture):

```
PORT=9205 FRAMES=$W/frames node tools/video/capture/film4.js                   # find(+log) range quiz grid
node tools/video/cards4.js $W/cards
curl -o $W/osb.mp3 "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Our%20Story%20Begins.mp3"
python3 tools/video/mix4.py $W $W/osb.mp3
python3 tools/video/edit4.py $W --jobs 3
python3 tools/video/finish4.py $W <out dir> --old <v3 master>
node tests/video-film4.js
```

## Unfinished / uncertain

* I cannot listen to audio here. The music choice and edit point were made from incompetech's catalogue data,
  loudness curves, spectrograms and onset analysis, not by ear. The splice is at two phrase starts with a 40 ms
  crossfade, but the tempo of the second half is a little faster (the track accelerates), so Eduardo should listen to
  the join at 28.0 s. If it sounds wrong, the alternative is the full 84.6 s track with a longer film.
* The species page is still the light theme (species pages have no dark mode); it is the one pale shot.
* The range map lights South Africa as well as West/Central Africa for the Ball Python (that is the app's data,
  shown as-is; worth a check by the data helper).
* The app's December Santa hats appear on small icons (it is December on the live site too).

## Delivered (private, not published)

`/tmp/claude-0/s/567477170536/scratchpad/video/v4/`: `snakelist-preview-v4-master-1080p.mp4`,
`snakelist-preview-v4-web.mp4`, `snakelist-preview-v4-app720.mp4`, `snakelist-preview-v4-thumbnail.jpg`,
`snakelist-preview-v4-contact-sheet.jpg`, `snakelist-preview-v4-vs-v3.jpg`. The v2 and v3 files are untouched.
(An older, unrelated Dec 8 scratch folder that was also called `v4` was renamed `v4-dec8-old`.)
