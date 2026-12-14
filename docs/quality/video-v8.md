# SnakeList video, round v8: full film draft (70 s)

| Item | Status | Evidence |
|---|---|---|
| Full film draft, 70 s, 1920x1080 30 fps H.264 High + AAC, faststart, 35.3 MB | TESTED - NOT DEPLOYED (private; not published anywhere) | contact sheet `docs/evidence/video-v8/sheet-v8.jpg` |
| Music: one continuous stretch, no joins, -14 LUFS, true peak under -1 dBTP | TESTED - NOT DEPLOYED (measured; needs a human listen) | section 4 |
| Colours match the site (CIEDE2000 < 2 against the browser captures, BT.709 tagged) | TESTED - NOT DEPLOYED | `docs/evidence/video-v8/colour-v8.jpg` |
| Cuts on bars, clicks on beats | TESTED - NOT DEPLOYED | section 5 |
| Logo from the site's own markup, about 50% of frame width, reveal on the final chord, no still frame of 2 s or more | TESTED - NOT DEPLOYED | `docs/evidence/video-v8/end-card.jpg` |
| Tighter, readable website footage (filters with the new Venom & poison panel, Mark Seen, quiz) | TESTED - NOT DEPLOYED | `docs/evidence/video-v8/filter-venom.jpg`, `quiz.jpg`, `v7-vs-v8.jpg` |
| 3D in the film | NOT STARTED (skipped: the model did not load in the capture browser, see section 7) | - |

Nothing here changes the website, and no version number was bumped. The film, poster and preview page live only in the
lead's private scratch folder. **No video or audio files are in the repository.** Only the scripts
(`tools/video/*8*`), this file and small evidence JPEGs (each under 400 KB) are committed.

## 1. Timeline

The film is cut to the music's bar grid: 88 BPM, 4/4, one bar = 2.727 s. In the table, R*n* is bar *n* of the film,
and R0 = 0.6 s.

| Time (s) | Shot | Source |
|---|---|---|
| 0.0-6.1 | Common Bamboo Viper, slow push-in, fade up from the site's darkest ground `#06140b` | Tejas M, iNaturalist photo 403947456, CC BY 4.0 |
| 6.1-11.5 | Emerald Tree Boa, push-in (0.7 s dissolve on the bar) | eloise kerroux, iNaturalist photo 236510077 (obs. 138380737), CC BY 4.0 |
| 11.5-17.0 | Asian Vine Snake, push-in | Eric Lopes, iNaturalist photo 269490564 (obs. 155876942), CC BY-SA 4.0 |
| 17.0-22.4 | Eyelash Viper, push-in, then a match move into the same photo on its species page | Daniel Mesa, iNaturalist, CC BY 4.0 |
| 22.4-27.9 | Eyelash Viper species page (photo, name, facts), filmed with Fraunces | site capture |
| 27.9-33.3 | Danger to humans section | site capture |
| 33.3-38.8 | Range map; "Show states & provinces" clicked on a beat; zoom; label chip in the site's style | site capture |
| 38.8-44.2 | Checklist filters (design B): Venom & poison opens, then Venomous is clicked (4,273 to 1,428 species) | site capture, 1024 px window |
| 44.2-49.7 | Mark Seen on the Eyelash Viper result card | site capture, 1024 px window |
| 49.7-55.1 | Snake ID Challenge: the right answer is clicked on the bar, followed by a slow push on the feedback | site capture (quiz photo: Paul Prior, CC BY 4.0, credited on screen) |
| 55.1-60.6 | Sightings journal with made-up demo entries, then a tilt down to the cards | site capture, demo data only |
| 60.6-65.8 | Install page in its "Ready to install on this device" state | site capture |
| 65.8-70.0 | 0.3 s dip into the ground, then the logo on the final chord, tagline, address and credits; a slow push throughout; 1 s fade at the end | site logo markup |

## 2. What changed from the 17 s preview (v7)

`docs/evidence/video-v8/v7-vs-v8.jpg` shows matching frames side by side.

- **Length:** 17 s became 70 s; it now shows eight website features instead of three.
- **Music:** v7 joined two parts of the track. v8 uses one continuous stretch of the track, so there are no joins.
- **Checklist framing:** v7 showed the whole 1280 px window. v8 films the checklist in a 1024 px window and frames
  it on the cards, so text is about 1.3-1.6x larger.
- **New footage:** the new Venom & poison filter panel (design B), Danger to humans, the quiz, Sightings (demo data)
  and the Install page.
- **Photos:** each wildlife photo now comes from the photographer's original file, not the site's resized copy.
- **End card:** music and photo credits added, and it keeps moving slowly until the fade. The v7 end card held a
  still frame for 2.2 s.

## 3. Photos and credits

All photos are the site's own credited iNaturalist photos. The licences are CC BY 4.0, or CC BY-SA 4.0 for Eric
Lopes. The originals were downloaded to the scratch folder and are not committed. Credits appear on screen as lower
thirds and again on the end card. The music credit is on the end card and on the preview page:

> Music: "Rites of Passage" by Scott Buckley, released under CC BY 4.0, www.scottbuckley.com.au

## 4. Music

- **Track:** "Rites of Passage", Scott Buckley (CC BY 4.0).
- **Section used:** bars 96-120 plus the natural decay of the final chord (track time 261.78 s to the end). This is
  one continuous, unedited stretch: **0 joins**, so there are no crossfades to measure.
- **Why bar 96:** the biggest chord changes (chroma cosine) fall at bars 88, 96, 104 and 112, so the music's
  phrases are 8 bars long. Starting at bar 96 begins the film on a phrase start and ends it on the composer's final
  chord.
- **Edits to the audio:** a sin² fade-in over 2.0 s, a fade over the last 1.5 s, 0.6 s of silence before the
  music, and gain to reach the loudness target. The look-ahead limiter never engaged.
- **Beat grid:** spectral-flux onsets give 88.00 BPM, tested on three separate stretches of the track (88.00, 88.00,
  87.95). A -16.9 ms phase correction was applied (the median onset offset in the stretch used). After the
  correction, the grid error is a median of -3.1 ms on the bars (max 10.8 ms) and 0.0 ms on the beats.
- **Loudness:** -14.1 LUFS integrated, true peak -2.2 dBTP, LRA 2.8 LU (ffmpeg ebur128 on the final MP4).

## 5. Measurements (final MP4)

From `tools/video/measure8.py`, which writes `measure-v8.json` next to the film.

| Measure | Result |
|---|---|
| Container | h264 High 1920x1080 30 fps yuv420p, bt709/bt709/bt709 tv range; AAC LC 48 kHz stereo 160 kb/s; faststart yes; 35.34 MB; 70.0 s |
| Loudness / true peak | -14.1 LUFS / -2.2 dBTP |
| Black frames (blackdetect) | none |
| Still stretches (freezedetect, 1 s, noise 0.002) | 55.17-56.53, 59.23-60.60, 60.60-61.60; the longest is 1.37 s, all under 2 s |
| Cuts, dissolves and logo start vs bars | all 0 ms (11 edits) |
| Clicks vs beats | all 0 ms (5 clicks; the quiz answer lands on a bar) |
| Match move (fastest moment) | +25 ms from the bar |
| Tagline | +1 ms from the beat |
| Logo width | 1044 px = 54.4% of the frame width (bbox x 439, y 358, h 168) |
| Colour, max ΔE00 per shot | species page 0.94, Danger 0.82, map 0.94, filters 0.70, Mark Seen 0.77, quiz 0.70, Sightings 0.70, install 0.58, end card 0.77; **overall max 0.94** |
| Camera jitter (phase correlation; per-frame shift minus a smooth Savitzky-Golay fit, max) | photos 0.024-0.036 px, website pushes 0.006-0.070 px, Sightings tilt 0.325 px, end card 0.002 px; **max 0.33 px** |
| Largest frame-to-frame change in camera speed | 1.9 px (Sightings tilt, a deliberate eased move of up to 7.6 px per frame) |

**Colour method:** frames are rendered by the compositor, then the same frames are decoded from the MP4 by
Chromium at (f+0.5)/30 s. CIEDE2000 is computed on automatically chosen flat 9x9 patches
(`tools/video/compare8.py`).

**Contact sheet:** `sheet-v8.jpg` has one frame per second. Every frame was checked by eye: no header slivers,
banners, cookie bars, toasts or back-to-top buttons are visible, and no busy UI screens are blended together. Cuts
between website shots are hard cuts on bars.

## 6. Honest flaws

- Nobody on this side can listen to the film. Loudness, peaks and the grid are measured, but only a human ear can
  judge the music.
- The Danger to humans text for the Eyelash Viper names Central American countries (from WHO) while the same page
  says the species lives in Colombia and Ecuador. The film shows the site's data as it is. This is a site data issue
  worth checking.
- The Sightings stats show "0+ Snakes" (real UI for entries without a count). In earlier test captures, real
  range-check flags ("Outside listed range") appeared for a Western Whip Snake entered in Italy and for a Boa
  Constrictor entry. Those entries were replaced with others, but the flag for Italy may be a range-data gap.
- The Sightings tilt is the fastest move in the film; it may feel quick next to the slow push-ins.
- On the Install page, the left edge of the text sits about 19 px from the frame edge.
- The quiz shuffle was seeded, so the film always shows the same question (Triangle Keelback).
- Species pages are filmed with Fraunces loaded. If the live font fix does not ship, the real page currently shows
  a different heading font.
- Of the label chips, only the range-map chip is used. The other screens rely on their own headings, because the
  chips would have covered content.
- The filter shot shows a small layout move when the panel opens (the chip row reflows, as it does on the site). The
  camera follows the 48 px page shift, so it is not a jump in the frame.

## 7. Features left out

**3D:** in the capture browser (headless Chromium, software WebGL), "Loading the 3D model..." was still showing
after 45 s, so 3D was skipped. The rule was not to use ugly or unfinished footage.

## 8. Rebuild

The scratch folders are W (work) and O (out). The site is served locally from the worktree.

```
PORT=9260 FRAMES=W/frames node tools/video/capture/film8.js   # scenes: page danger map filter seen quiz sight install logo (quiz seed 2 by default)
python3 tools/video/music8.py W video/v5/music/RitesOfPassage.mp3 96 3.95
python3 tools/video/edit8.py W O            # FROM=<s> re-renders only the tail
python3 tools/video/sheet8.py O/snakelist-film-v8.mp4 O/sheet-v8.jpg
python3 tools/video/compare8.py W O/snakelist-film-v8.mp4 O/colour-v8.jpg O/colour-v8.json
python3 tools/video/measure8.py O/snakelist-film-v8.mp4 W O/measure-v8.json O/colour-v8.json
python3 tools/video/before8.py V7.mp4 O/snakelist-film-v8.mp4 W O/v7-vs-v8.jpg
python3 tools/video/page8.py O PAGE
```
