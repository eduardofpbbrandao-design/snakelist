# SnakeList launch film v5 (v7.04 round, area `video`)

Eduardo, 12 Dec: "I am STILL unhappy with the SnakeList video. I don't like the music, editing, presentation or
overall appearance." This round reviewed the preview he watched (v1, `snakelist-video.mp4` in the private preview
page, 74.3 s), replaced the music, rebuilt the edit around the new track, re-captured every app scene (Sightings
from the LIVE site after it was published), used only an accurate 3D model, recorded the NEW v7.02 Christmas Cabin
(no old cabin footage), and rendered a new 87.3 s film. **Nothing was published.** No video or audio file is in the
repo; the renders are in the scratch folder, waiting for Eduardo's approval ("DO NOT PUBLISH THE VIDEO BEFORE I
APPROVE IT").

Honesty notes: I cannot hear. Everything said about sound below comes from measurements (ebur128 loudness, spectra,
onsets, peak counts), not from listening. I reviewed the pictures frame by
frame (contact sheets every 0.5-1 s and full-size stills), not as moving video.

## Classification (v1 -> v5)

| Component (v1 time) | Verdict | One-line reason |
|---|---|---|
| Music - generated "Original score" (whole film) | **REPLACE** | Measured: 63.6 % of its energy under 150 Hz and only 1.0 % above 2.5 kHz (dull, muddy), loudest during the credits, quietest under the app. Now "Rites of Passage" by Scott Buckley (CC BY 4.0), edited on its bars. |
| Sound mix (-16 LUFS, app scenes at -18 to -20) | **REBUILD** | Now -14 LUFS integrated, a level ride on the quiet opening, the build lands on the app scenes, 3 quiet UI ticks, AAC copies under -1 dBTP. |
| Opening photos (0-11 s) | **KEEP / POLISH** | Still the strongest material. 4 CC BY photos cut on the music (2 bars each), on-screen credits. |
| Title (11-15 s) | **POLISH** | Wordmark from a soft blur on the music's first hit + "Every snake on Earth, in one place." |
| Christmas homepage (15-18 s) | **REMOVE** | A pale page with nothing happening. |
| Checklist + Mark Seen (18-23 s, pale, small) | **REBUILD** | Dark theme at 2x, framed tight: "eyelash viper" typed, Mark Seen clicked (tick), "See more info". |
| Species page (23-27 s, reading text) | **REBUILD** | The page that "See more info" opens: hero photo + name, short scroll, no weak "key facts" block. |
| Map (27-29 s) + globe (29-33 s) | **REBUILD / MORE IMPRESSIVE** | Dark Species Heatmap full frame, then a 3D globe flight South America -> East Africa -> India -> Lesser Sundas, with a photo chip for a real species of each region (the regions come from the app's own data). |
| Sightings / Journal (34-38 s, demo journal list) | **REBUILD from LIVE** | Recorded on https://snakelist.com (v7.03) in a new, empty browser: a 2-species outing (Burmese Python x2, Southern Water Snake x1) with "Use my location", saved, then its pin on "My Sightings" map. Test outing deleted afterwards. Community not shown. |
| 3D Western Diamond-backed Rattlesnake (38-44 s) | **REPLACE** | Model checked against a reference photo: head too small and rounded, tubular body, tail rings as thick as the body and too long, diamonds read as zigzags. Not used. Corn Snake model (matches its reference: orange with black-edged red saddles) used for 4.8 s. |
| Quiz (44-48 s) | **REBUILD** | Photo, "Which snake is this?", four answers, the right one clicked, the "Right! Miter Snake ..." feedback - all readable. |
| Achievements (48-51 s) | **REMOVE** | Pop-ups over the UI; not a reason to visit. |
| Cabin (51-55 s) + reward with Skip / Plus rows (55-58 s) | **REPLACE (new footage)** | The rebuilt v7.02 Cabin in real 3D: outside in the snow, through the door, the room, tree, fireplace + Advent board, presents, today's present tapped, the Door 12 reward (Plus rows and "Skip animation" hidden). |
| Black frame (58 s) | **REMOVE** | |
| What's next (59-64 s) | **REBUILD** | Honest labels: Available now / Coming soon (New Year, SnakeList Plus) / In development (Community sharing). |
| End card (64-68 s) + credits (69-74 s) | **POLISH** | SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com on the last chord, then a readable credits card (music, photos, maps, footage, type). |

Evidence: `docs/evidence/video-v704/v1-review-1s-1.jpg`, `v1-review-1s-2.jpg` (v1 every 1 s),
`v1-audio-analysis.jpg` (v1 loudness + spectrogram), `3d-model-check.jpg` (models vs reference photos),
`v5-contact-1.jpg`, `v5-contact-2.jpg` (v5 every 1 s), `v5-vs-v1-1.jpg`, `v5-vs-v1-2.jpg` (same beats side by
side), `v5-cabin.jpg` (the new Cabin sequence), `v5-audio-analysis.jpg` (new mix).

## Review of v1 (what was wrong)

Pictures (contact sheets every 1 s): pale, washed-out light-theme UI shown whole, so text is tiny at 1080p; the
Christmas homepage and the Journal list hold with nothing happening; achievements pop-ups; the old Cabin plus a
reward card showing "Skip animation" and a "PLUS BONUS" row; one black frame at 58 s; the What's next card is small
text on a slab; credits arrive after a second end card.

Sound (measured with `tools/video/audio_review.py`): -16.0 LUFS integrated, LRA 6.0 LU, true peak -1.5 dBTP;
spectral share bass 63.6 % / low-mid 30.6 % / mid 4.7 % / presence 0.6 % / air 0.4 % - a very dark, muddy score;
short-term loudness -18 to -20 LUFS under the app scenes and about -12 LUFS at the credits (the loudest moment of
the film is the part nobody watches). Correction to my own first measurement: I first counted 281 "clipped"
samples, but that came from a mono downmix that adds two in-phase channels; counted on the real channels v1 has
0 clipped samples. The script now counts on the file's own channels.

## Music (licence checked)

* **Track:** "Rites of Passage" - Scott Buckley, 5:36, 88 BPM (bar 2.727 s; beat grid fitted to the track's onsets - the rough autocorrelation tempo in audio_review.py reads 63, which is not the beat), from the composer's own
  library page
  https://www.scottbuckley.com.au/library/rites-of-passage/ (mp3 downloaded 12 Dec 2026; not in the repo).
* **Licence:** Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated on that
  page and on the library's licence page: free to use commercially and to edit, with credit; the track may not be
  resold on its own. Credit, worded as the composer asks, on screen in the end credits and in
  `tools/video/film5.json`:
  `'Rites of Passage' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au`
  If the film is ever put on YouTube, the same line goes in the description.
* **Other candidates analysed** (all Scott Buckley, CC BY 4.0): Aphelion, Artemis, Age of Wonder, Race The Sun.
  "Rites of Passage" has a quiet start, a long build and a clean final chord, and a steady 88 BPM grid to cut on.
* **Edit:** three passages of the track, joined just before a downbeat with a 60 ms equal-power crossfade, chosen by
  comparing the harmony (chroma) of the bars on each side of every possible join: bars 0-8 (the opening), bars 59-68
  (the build), bars 108-end (the climax and the final chord). The film starts one beat into bar 0 so the music is
  there from the first second; every shot change sits on a bar or half bar; the final chord lands on the end card
  (78.4 s). The film is longer than v4 (87 s vs 57 s) because the brief asks for more scenes (Sightings, Cabin, honest
  What's next) and each needs time to read.
* **Mix** (`tools/video/mix5.py`): level ride +5 dB on the quiet opening, eased to +0.5 dB at the title hit (so the
  limiter does not squash that hit), +3.5 dB under the title and search, back to 0 dB at the first join (21 s);
  3 original 45 ms UI ticks at -32 dBFS (Mark Seen, Save, quiz answer); gain to -14 LUFS; oversampled (192 kHz)
  limiter with a -3 dB ceiling so the AAC copies, which overshoot by up to 1.5 dB, stay under -1 dBTP.

## Picture and scenes

* **Footage:** the app on this branch (v7.03 base, `index.html` built from it, served on port 9216) in its dark theme,
  Playwright on a virtual clock (`tools/video/capture/film5.js`), demo profile, 2x pixels; pop-ups/toasts, footer and
  Plus promos hidden. Sightings: the LIVE site, a new browser profile (only the onboarding-skip keys and the dark
  theme), the browser's test location set to a point in Everglades National Park. Cabin: forced into its real 3D
  path (this machine has no GPU), quality 3, one 60 Hz Cabin frame per recorded frame; the reward card re-recorded
  at 2x with the 3D paused.
* **Window shots** (`tools/video/edit5.py`, the v4 engine): UI in a rounded window on a dark stage with a virtual
  camera inside that frames only the part that matters; globe, map, 3D and Cabin full frame.
* **Type:** Outfit (SIL OFL). Eyebrow + 2-4 word headline; map chips; one fade + rise motion.

| Film time (s) | Music | Scene |
|---|---|---|
| 0.0-10.2 | bars 0-4, quiet opening | 4 photos (Common Bamboo Viper, Eyelash Viper, Rainbow Snake, White-lipped Island Pitviper): "4,273 kinds of snake." / "Each one worth knowing." |
| 10.2-15.7 | first hit | SnakeList wordmark + "Every snake on Earth, in one place." |
| 15.7-21.1 | | DISCOVER "Find any snake." - "eyelash viper" typed, Mark Seen (tick), See more info |
| 21.1-25.2 | join 1 (21.1) | LEARN "Meet every species." - the Eyelash Viper page |
| 25.2-28.6 | build | EXPLORE "See where snakes live." - dark Species Heatmap |
| 28.6-37.5 | build | EXPLORE "Fly the 3D globe." - Colombia/Ecuador, East Africa, India, Lesser Sundas, with species chips |
| 37.5-53.9 | join 2 (45.7), build | REMEMBER "Log every outing." - LIVE Sightings: Use my location, Burmese Python x2, + Southern Water Snake, Save (3 snakes, 2 species), My Sightings map pin in Florida |
| 53.9-58.6 | climax | LEARN "Test what you know." - quiz photo, answers, "Right! Miter Snake ..." |
| 58.6-63.4 | climax | IN 3D - CORN SNAKE "Turn it. Look closer." |
| 63.4-73.0 | climax | DECEMBER - THE CHRISTMAS CABIN "A present behind every door." - outside, the door, the room, tree, fire + Advent board, presents, taps, Door 12 reward "Night Adder Lantern" |
| 73.0-78.4 | climax | "What's here, what's next": Available now - Checklist, Sightings, Quiz and 3D; Coming soon - New Year at SnakeList (from 31 December), SnakeList Plus; In development - Community sharing |
| 78.4-83.9 | final chord | SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com |
| 83.3-87.3 | chord tail | Credits: music, photographs, maps, footage, type |

## Photos and credits

| Photo | Photographer | Licence |
|---|---|---|
| Common Bamboo Viper *Craspedocephalus gramineus* | Tejas M | CC BY 4.0 (iNaturalist) |
| Eyelash Viper *Bothriechis schlegelii* | Daniel Mesa | CC BY 4.0 (iNaturalist) |
| Rainbow Snake *Farancia erytrogramma* | Joshua Liverman | CC BY 4.0 (iNaturalist) |
| White-lipped Island Pitviper *Trimeresurus insularis* | James Hunt | CC BY 4.0 (iNaturalist) |
| Green Mamba *Dendroaspis angusticeps* (globe chip) | Holger Krisp | CC BY 3.0 (Wikimedia Commons) |

All are `allowed` + `commercialOK` in `data/photo-licences.json` (checked by `tests/video-film5.js`). Photos inside
app screens carry their own credits in the app (e.g. the quiz photo "Photo (c) Dean Hester, CC BY"). Globe imagery:
Esri, Maxar, Earthstar Geographics, and the GIS User Community; country outlines Natural Earth.

## Measurements and verification

| | Master | Web copy | In-app 720p |
|---|---|---|---|
| File | `snakelist-preview-v5-master-1080p.mp4`, 74.9 MB | `snakelist-preview-v5-web.mp4`, 13.23 MB (limit 14) | `snakelist-preview-v5-app720.mp4`, 10.68 MB (limit 11) |
| Video | H.264 High 1920x1080 30 fps, CRF 16 | H.264 High two-pass ~1.07 Mb/s, 1920x1080 | H.264 High two-pass ~0.84 Mb/s, 1280x720 |
| Audio | AAC LC 48 kHz stereo 256 kb/s | AAC LC 128 kb/s | AAC LC 128 kb/s |
| Length | 87.32 s | 87.34 s | 87.34 s |
| Faststart | yes | yes | yes |
| Integrated loudness (ebur128) | **-14.0 LUFS** | -14.2 LUFS | -14.2 LUFS |
| True peak (ebur128 peak=true) | **-2.7 dBTP** | -2.0 dBTP | -2.0 dBTP |
| Loudness range | 7.9 LU | 7.9 LU | 7.9 LU |

The mix WAV itself: -14.0 LUFS, true peak -3.0 dBTP, 0 clipped samples; spectral share bass 37 % / low-mid 38 % /
mid 22 % / presence 2.8 % (v1: 64 / 31 / 4.7 / 0.6 %). Short-term loudness (LUFS): 2-9 s about -19 (photos),
10-21 s -18 to -20 (title, search), 24-45 s -15 to -16 (page, map, globe, Sightings), 46-80 s -11 to -12 (Sightings
map, quiz, 3D, Cabin, What's next, end card), then the final chord's tail under the credits (-29 at 82 s, -45 at 85 s).

* **blackdetect** (d >= 0.1 s, pixel threshold 0.06), all three files: only 0-0.27 s (fade in) and 87.0-87.27 s (fade out).
* **freezedetect** (noise 0.002, 1.5 s), all three files: none. (The first render froze for 1.5 s on the title in
  the web copy and 2.5 s on the credits; both now have a slow push.)
* **Playback:** each file loads in Chromium's `<video>`, reports its size and 87.3 s, plays forward unmuted and
  decodes audio (tests/video-film5.js).

## Tests

* `node tests/video-film5.js` (with `DIR=` the output folder): **83 PASS, 0 FAIL** (photo licences + credits, music credit, -14 LUFS target, required shots, no rattlesnake model, honest labels, end card words, every frame covered, captions defined, few quiet SFX, no personal names, no media in tools/video; per file: codec, size, length, size limits, faststart, loudness, true peak, black, freeze, Chromium playback with audio).
* Frame review for spelling: no OCR tool is installed, so I read every caption, chip, card and credit line in
  full-size stills (`edit5.py --still`) and in the contact sheets. All card text comes from `film5.json`
  (spell-checked by eye). No misspelling found.
* Stills checked for: text over subjects (moved the 3D caption to the top so it does not cover the snake's head),
  leftover chips over the next scene (fixed), the Cabin hint text and header (cropped), Plus rows (hidden and
  verified: 0 visible in the reward recording), dead frames (the empty stage before "What's next" fixed).

## Changes vs v1 (and v4)

* New music (CC BY 4.0, credited), new mix at -14 LUFS with the build on the app scenes instead of the credits.
* Every app scene re-recorded in the dark theme and framed tight; Sightings from the live site; new Cabin footage.
* Inaccurate WDB 3D model dropped; Corn Snake model (checked) used briefly.
* Map/globe: heatmap + a 4-region globe flight with species chips (v4 flew to one place).
* Honest What's next card; end card on the last chord; one readable credits card.
* Versus v4 (57 s, "Our Story Begins", no Cabin, no Sightings live): longer, Sightings and Cabin added, map richer.

## Limitations (honest)

* I could not listen to the music or watch the film in real time; the music choice and the mix are by measurement,
  the structure analysis. Eduardo should listen before approving.
* The Cabin is recorded with software 3D at a fixed step: its motion is smooth in the film, but the recording is
  not a live-play capture. The tap shake of the present is short in the edit (2.7 s for presents + taps).
* "4,273 kinds of snake." is the number SnakeList's checklist shows (Snakes seen ... of 4,273). The map's heatmap
  says "All 4,098 living species" (species with range data). The film uses the checklist number, as v4 did.
* The web copy (13.2 MB for 87 s of 1080p) is about 1.1 Mb/s video; leafy shots (3D ground, photos) are softer than
  the master. The master (CRF 16) is the one to judge quality on.
* The reward card is shown without its Plus rows (hidden in the recording) - the real card shows them to everyone.
* The credits text is sized for a full-screen 1080p view; on a small phone it is small. It is also in this report.

## Files

Scripts and docs (this branch): `tools/video/capture/film5.js`, `tools/video/film5.json`, `tools/video/cards5.js`,
`tools/video/edit5.py`, `tools/video/mix5.py`, `tools/video/finish5.py`, `tools/video/audio_review.py`,
`tests/video-film5.js`, this report, `docs/evidence/video-v704/*.jpg`.

Renders (scratch, private, NOT published): `/tmp/claude-0/s/567477170536/scratchpad/video/v5/out/` - `snakelist-preview-v5-master-1080p.mp4`, `snakelist-preview-v5-web.mp4`, `snakelist-preview-v5-app720.mp4`, `snakelist-preview-v5-thumbnail.jpg`, `snakelist-preview-v5-contact-sheet.jpg` (every 0.5 s), `snakelist-preview-v5-vs-v1.jpg` (16 story beats, v1 left, v5 right).

Rebuild: start a server on the built site (port 9216), then
`PORT=9216 FRAMES=W/frames node tools/video/capture/film5.js` (+ `sightings` against the live site, `reveal`),
`node tools/video/cards5.js W/cards`, `python3 tools/video/mix5.py W RitesOfPassage.mp3`,
`python3 tools/video/edit5.py W --jobs 3`, `python3 tools/video/finish5.py W OUT --old v1.mp4`.
