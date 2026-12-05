# SnakeList video checklist

## v1 - "SnakeList" (done 5 Dec 2026)
| Step | Status | Evidence |
|---|---|---|
| Production started | DONE | video/ sources, commit 7953e2309 |
| Footage captured | DONE | real app, Playwright deterministic capture |
| Scenes edited | DONE | 16 scenes, video/timeline.json |
| Music selected | DONE | original synthesized score (video/music.py), -14 LUFS |
| Rendering started | DONE | |
| Final file created | DONE | snakelist-official-v1.mp4 1920x1080 84.3 s; short 1080x1920 24.8 s; thumbnail |
| Playback verified | DONE | ffprobe, blackdetect, ebur128, frames inspected; sent to Eduardo |

## v2 - "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM" (5 Dec 2026)
| Step | Status | Evidence |
|---|---|---|
| Production started | DONE | v2 sources in video/ (timeline-v2.json, cards-v2.js, music2.py, deliver.sh, opening_clip.py, capture/s00-home, s12-cabin, s12b-advent, s13-plus, s14-newyear); edit.py/short.py take --tl |
| Footage captured | DONE | real app at this commit, demo profile, Playwright virtual-time capture; DSF 2 (2880x1620) for every pushed-in scene; See the spot captured live (Florida Cottonmouth, Court Harding CC BY); Cabin interior (full screen), Advent door 5 -> Golden Snake Egg, New Year preview + midnight moment, Plus page. NOT possible: Cabin exterior / door opening (not in the app yet - Cabin being rebuilt) |
| Scenes edited | DONE | 20 scenes, 88.7 s, 0.5 s dissolves (video/timeline-v2.json); Plus has a COMING SOON badge + "Optional extras - EUR 4.99/year" lower third over unaltered footage |
| Music selected | DONE | original score composed in code (video/music2.py, numpy synthesis, no samples): drone + hits on the title, pulse under the photos, boom on the logo, three-stage build under the features, sleigh bells for Christmas, glitter for New Year, resolve on the end card |
| Rendering started | DONE | edit.py --tl video/timeline-v2.json; short.py --tl video/timeline-short-v2.json (ffmpeg -threads 2) |
| Final file created | DONE | snakelist-official-film-v2.mp4 1920x1080 30 fps H.264/AAC 88.70 s 81.7 MB; snakelist-short-v2.mp4 1080x1920 26.0 s 17.3 MB; thumbnail.jpg 1280x720; web/ 1080p 15.4 MB, 720p 13.0 MB, poster; repo video/web/ opening clip (mp4 1.03 MB, webm 0.56 MB, portrait 1.12 MB, posters) |
| Playback verified | DONE | ffprobe (codecs/size/duration above); blackdetect: one 0.27 s dip at 79.7 s = the intended fade-through-black into the end card; ebur128 film -14.0 LUFS / true peak -1.4 dBTP, short -13.9 LUFS / -1.4 dBTP; contact-sheet.jpg (a frame every 2 s) and contact-sheet-short.jpg inspected: no pop-ups, no cut text, no personal data (footer with the creator's name kept out of frame), no broken layouts |

Requirements: 60-90 s, >=1920x1080, title "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM", opening photography + logo + "DISCOVER. EXPLORE. REMEMBER.", real footage of homepage, checklist, species pages, map, near me, sightings, quiz, camera, 3D, See in Spot, achievements, Christmas (logo, snow, cabin exterior, door, interior, tree, decorations, Advent, reward reveal), New Year, Plus marked Coming Soon; end card "SnakeList / Discover More. Explore Further. / snakelist.com"; licensed (original) music; thumbnail; web-optimised 1080p + 720p + poster.
