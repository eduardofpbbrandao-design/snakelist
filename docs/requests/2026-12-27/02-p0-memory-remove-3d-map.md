# P0 (Eduardo, 27 Dec 2026): SnakeList uses about 1 GB of memory when opening - fix memory and remove the 3D map everywhere

Two separate requirements, both must be implemented.

1. Investigate the 1 GB problem with real profiling (do not guess): JS heap, total tab memory, GPU memory, decoded images, WebGL,
   3D models/textures, map rendering, large species datasets, retained DOM, listeners, timers/animation loops, cached API responses,
   background requests, seasonal animations, Christmas Cabin assets, video preloading, leaks. Separate normal browser allocation from
   memory retained by SnakeList. Record measurements BEFORE changing anything.
2. Stop loading the whole website at startup (photos, full species records, all map layers, worldwide sightings, 3D models, Cabin assets,
   fireworks, quiz photos, unopened galleries, unused videos, species-page data). Load by what the visitor does.
   DO NOT MAKE THE QUIZ HERO PHOTOGRAPH OR HOMEPAGE PANELS SLOW AGAIN.
3. Image memory: responsive sizes, WebP/AVIF where appropriate, card thumbnails, full resolution only when needed, lazy offscreen galleries,
   controlled preloading (only a few important images), caching, remove unneeded references. Preserve photographic quality.
4. 2D map memory: excessive features, huge GeoJSON, layers, duplicate instances, unreleased objects, markers, render loops, repeated loads,
   textures. Simplify / viewport loading / clustering where beneficial; do not remove useful detail without justification.
5. REMOVE THE 3D MAP VIEW EVERYWHERE (main, mobile, desktop, tablet, toolbars, fullscreen, Sightings map, Explore Map, settings, menus,
   tutorials, help pages, anywhere). Remove buttons and exclusive code/assets where safe; no broken buttons or empty spaces.
   DO NOT REMOVE INDIVIDUAL 3D SNAKE MODELS (Explore in 3D, species models, anatomy, viewer controls).
6. 3D snake viewer loads only when requested; on close stop rendering, dispose GPU resources, models, textures, listeners, loops,
   no hidden canvases retained. Same for Christmas Cabin and other seasonal 3D scenes.
7. Animation leaks: snowfall, lights, fireworks, opening, seasonal backgrounds, animated cards, map interactions - loops stop when hidden,
   no duplicate particle systems, no endless timers/listeners, respect reduced motion.
8. JS leaks: heap snapshots + allocation profiling; fix actual causes; never rely on refreshing.
9. Repeatable benchmark: initial load, 5 min idle, checklist scroll, map open/close, several species pages, photos, 3D model open/close,
   Christmas Cabin, switching sections. Measure before/after each. Well below 1 GB; device budgets from real measurements;
   don't claim identical RAM on every device.
10. Mobile especially (small Android, Samsung, iPhone, tablets, desktop Chrome, slow/low-memory): crashes, freezing, scroll lag,
    battery, heat, delayed images, slow navigation. Don't sacrifice usability for one benchmark.
11. Keep every feature (catalog, species pages, search/filters, 2D maps, live iNaturalist, quiz, galleries, 3D snakes, Christmas,
    New Year, achievements, accounts, Plus) - load efficiently when needed. Don't delete content to save memory.
12. Test memory over time: loop species page -> checklist -> map open/close -> quiz -> home -> 3D model open/close; must not keep growing.
13. Verify live: deploy, measure production, 3D map button gone and not launchable from old routes/menus, 3D snakes work,
    startup and long-session before/after, no new loading problems. Real measurements only.
14. Add to SNAKELIST_MASTER_CHECKLIST.md; mark 3D map intentionally removed; performance done only after real measurements;
    document remaining memory problems.
