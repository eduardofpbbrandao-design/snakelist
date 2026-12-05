# SnakeList - official video (v1)

The source of SnakeList's first official video: real footage of snakelist.com recorded in a headless browser, edited in
code, with an original score. Renders are NOT kept in git (they go to a scratch folder); only these sources are.

## Build
1. Serve the repo root: `python3 -m http.server 8968 --bind 127.0.0.1`
2. Capture each scene (frames go to `$FRAMES`, default `/tmp/claude-0/s/567477170536/scratchpad/video/frames`):
   `node video/capture/s01-opening.js`, `s02-checklist.js`, ... `s13-plus.js` (`PREVIEW=20` = every 20th frame only, to plan).
   `s10-spot.js` (See the spot) is kept but not in the v1 edit: the recreated place did not finish loading here (see PROGRESS.md).
3. `node video/cards.js WORK/cards` - title cards, lower thirds, photo credits, thumbnail (Outfit font, SnakeList logo).
4. `python3 video/music.py WORK/audio` - the score and sound effects (`timeline-short.json` as 2nd argument for the short).
5. `python3 video/edit.py WORK` - renders every scene, mixes the audio to -14 LUFS, joins and grades the film.
6. `python3 video/short.py WORK` - the vertical 1080x1920 social cut.

## How the capture works
`capture/lib.js` records in **virtual time**: Playwright's fake clock runs the page's timers / requestAnimationFrame /
Date, and every CSS animation, transition and Web Animation is paused and stepped by hand 1/30 s per frame before each
screenshot. Motion is therefore perfectly even at 30 fps even though the software-GPU browser needs up to ~4 s per frame
for the heaviest screens. Where a feature must wait for real things (the 3D map's tiles, the camera recogniser, GPS),
the clock runs freely off-camera and the edit dissolves across the gap.
The browser is 1440x810 CSS px at device scale 4/3, so frames are sharp 1920x1080 with the desktop layout.

Privacy: a made-up demo profile is seeded in localStorage (`DEMO_STATE`, places say "Demo place"); there is no sign-in
and no real account. Ads, analytics and the IP-country lookup are blocked while recording; nudge pop-ups are hidden.
Demo positions for Near me / camera are public places (Costa Rica, the New Forest).

## Music
`music.py` composes the score from scratch in numpy - additive synth pads, piano-like plucks, bells, synthesised kick,
shaker and sleigh bells, a convolution reverb from generated noise, synthesised whooshes, riser and boom. No samples or
third-party music are used: **the music and sound effects are original**, made for this video, and free to use with it.

## Photos and fonts
The wildlife intro uses SnakeList's own opening photos (CC BY family licences, listed in `wild.json` and credited on screen
and on the end credits; see `data/photo-licences.json`). Typeface: Outfit, SIL Open Font License (`events/fonts/OFL.txt`).

## v2 - "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM"
`W=/tmp/claude-0/s/567477170536/scratchpad/video2`
1. Serve the worktree: `python3 -m http.server 8979 --bind 127.0.0.1`
2. Capture (one browser at a time; `DSF=2` = 2880x1620 frames for scenes the edit pushes into):
   `PORT=8979 FRAMES=$W/frames DSF=2 node video/capture/<script>.js` for s04-map, s06-sightings, s07-quiz, s08-camera,
   s11-achievements, s12-cabin, s12b-advent, s13-plus, s14-newyear; `DSF=1.3333333` for s00-home and s10-spot;
   s01/s02/s03/s04 flat/s05/s09 are v1 frames (copied from the v1 work folder) - re-run their scripts to refresh them.
3. `node video/cards-v2.js $W/cards` - every title, lower third, credit card, the thumbnail and the short's cards.
4. `python3 video/music2.py $W/audio video/timeline-v2.json` - the v2 score.
5. `python3 video/edit.py $W --tl video/timeline-v2.json` (or `--only a,b` then `--join`) -> `$W/snakelist-official-film-v2.mp4`.
6. `python3 video/short.py $W --tl video/timeline-short-v2.json` -> `$W/snakelist-short-v2.mp4`.
7. `bash video/deliver.sh $W` - web copies (1080p, 720p, poster) in `$W/web/`, and the checks + contact sheets.

Re-capturing a scene after an app change (e.g. the rebuilt Christmas Cabin): run its script, re-render that scene with
`--only <scene>`, then `--join`, then `deliver.sh`. Christmas = s12-cabin.js + s12b-advent.js (scene "christmas"),
New Year = s14-newyear.js ("newyear"), Plus = s13-plus.js ("plus"), homepage = s00-home.js ("home").
