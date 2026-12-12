# What happened to the last update (checked 12 Dec 2026, evening)

**Live check:** https://snakelist.com shows **v7.04** (`version.json` = 7.04, page `.sl-ver` = v7.04, deployed at 19:32 UTC from `main` commit 71080a0f3). The service worker (`sw.js`) loads the home page network-first, so an online visitor gets the newest version; an already-open tab shows a "new version" bar. If the site still looked like v7.03, it was opened before ~19:30 UTC on 12 Dec or the tab was not refreshed.

| Feature | Main files | Commit | Deployed | Visible on snakelist.com | Before/after |
|---|---|---|---|---|---|
| Invasive vs introduced, per place | snakelist-synced.html, build_species.py | 2a2a99e10 | yes (v7.04) | yes - fewer, sourced species under Invasive; cards say "Invasive in X" | docs/evidence/status-v703/ |
| Species pages: list buttons, videos, grouped sections, Compare | build_species.py, tools/species_pro.py, data/species-videos.json | 95c180c1e | yes | yes - e.g. /species/burmese-python-python-bivittatus.html | docs/evidence/v704-summary/1-species-page.jpg |
| Photo viewer: See more info + Compare | snakelist-synced.html | 95c180c1e, cca46597b | yes | yes - but the buttons became small; Eduardo wants the old long style back (task in progress) | v704-summary/2-photo-viewer.jpg |
| Snake vs Snake | features/vs.js, vs.css | cca46597b | yes | yes - ?vs= link verified live | v704-summary/9-live-snake-vs-snake.jpg |
| Snake ID Challenge | features/idquiz.js | cca46597b | yes | yes - Quiz > More ways to play | v704-summary/6-quiz-id-challenge.jpg |
| Habitat Explorer, Anatomy Explorer | about-snakes/* | cf2db32f7 | yes | yes - verified live (about-snakes) | v704-summary/7, 8 |
| My Wildlife Year | sightings/year.js | cf2db32f7 | yes | yes, only once you have sightings in a year | docs/evidence/feat2-v704/after/year-* |
| Map: smoother dragging, toolbar above map, area button | snakelist-synced.html, sightings/sj.js | a860c90a6 | yes | yes - measured, but the difference in dragging is felt more than seen | v704-summary/3-map.jpg, 4-choose-smaller-area.jpg |
| No border after tap, search boxes, Bookmarks button | snakelist-synced.html, sightings/sj.css | 5fd266fcd | yes | partly - subtle changes | v704-summary/5-search-boxes.jpg |
| Sightings music | sightings/music.js | 5fd266fcd | yes | only for Southeast Asian snakes (1 of 18 regions) - NOT finished | - |
| Cursor-stealing pop-up fix | achievements/ach.js, sightings/sj.js | 64511d927 | yes | not visible (bug fix) | - |
| Video v5 | tools/video/*5* | 694ff1787 | NO (private preview only, waiting for approval) | no | private artifact |
| Filter colours, Install App, Cabin, colours site-wide, opening glitch, events, 3D accuracy, Santa hats | - | - | NOT IMPLEMENTED in v7.04 | no | in progress in v7.05 |

**Honest summary:** v7.04 did deploy, and its new features are real and live. But most of them are new features, not visible fixes to the things Eduardo finds ugly (filter colours, Install button, Cabin, opening, events). That is why the site "looked the same": the parts he looks at most did not change. v7.05 targets exactly those.
