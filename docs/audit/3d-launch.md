# 3D realism and See the spot - launch audit (batch after v6.42)

Request (Eduardo): "Don't simply add glow effects and call them remodeled"; "do not claim every snake is realistic without
visual inspection". So: render, look, list what is wrong, fix the worst in geometry and materials, render again from the
same cameras.

## What is live and what is preview

- **Live** (everyone): the plain models (`species/3d/viewer.js` without the realism pass) and See the spot's v6.35 live fixes.
- **Preview "3d"** (`tools/previews.js`, `?preview=3d`): the realism pass (`realism()`, `REAL`, `REAL_LOOK`) - every model fix
  below is in it, so nothing changes for normal visitors until Eduardo approves.
- **Preview "spot"** (`?preview=spot`): See the spot's new look - and now the habitat re-pick, the rainforest understory, the
  sandy dune ground and the "Scene type" line below.
- **Live in this batch** (honesty and plain bugs, no design change): the "3D Model Unavailable" / "3D Reconstruction
  Unavailable" notes, and See the spot no longer building the open-sea look (water over everything, grass standing on it)
  for a sea snake's sighting.

## How it was inspected

`scratchpad/cs/sheet.js` (Playwright, SwiftShader): each species opened in the app's 3D panel with the "3d" preview on,
rendered from three fixed cameras: a 3/4 view of the head (45 degrees off the snout, 19 degrees up, 5.5 head lengths away),
a side view of the head at eye level, and the app's own first full-body view. Idle movement is frozen (reduced motion) for
the before/after pairs so the same pose is compared. Twenty species: the homepage hero (Rough Green Snake), Smooth Green
Snake, Inland Taipan, corn snake, common garter snake, Asian vine snake, eastern hognose, puff adder, western
diamond-backed rattlesnake, fer-de-lance (Bothrops atrox), Indian cobra, black mamba, eastern coral snake, common death
adder, ball python, boa constrictor, green anaconda, yellow-bellied sea snake, yellow-lipped sea krait, brahminy blind
snake. Each sheet was looked at image by image, and the worst compared with the species' SnakeList photo.

## Defects found (worst first)

| species | what is wrong (seen on the renders) |
|---|---|
| **all grounded snakes in the "3d" preview** (shared) | **Floating head.** The preview held the head and neck up `lift 0.9`, which the code doubles: the head hovered almost two head heights off the ground on a straight ramp of neck, its shadow well clear of it (ball python, green snakes, taipan, mamba side views). |
| **Puff adder** | **Wrong pattern and colour, sausage body.** Broad dark bands edged with pale lines ringed the body - a kingsnake's look - in warm orange-brown; the real snake is grey-brown with pale backward-pointing chevrons. Body 1:11, a tube; head looked small on it. |
| **Green anaconda** (and the other *Eunectes*) | **Wrong pattern.** The flank ocelli came out as tall narrow orange bars in black frames, like stitching, a third as long as high round the thick body. |
| **Eastern hognose** (and every hognose: the preview's `hog` group) | **Wrong head shape.** The keeled rostral's ridge and the upturn made a hooked horn on the snout tip with a notch behind it. |
| **Common death adder** | **Wrong head shape, plastic skin.** A small elapid oval head on a body twice its width (the stout body pushed the head-length rule into narrowing it), glossy white highlights on every scale. Real: broad flat triangular head, dull scales. |
| Asian vine snake | Full-body view: the default camera frames the branch, so the thread-thin snake is barely visible. Head itself good (long pointed snout, horizontal pupil). Not fixed. |
| Common garter snake | Full-body first view: a grass blade right in front of the lens fills a corner (the harness bypasses the viewer's own grass-bowing near the lens, so this may not happen in the app). Not fixed. |
| Yellow-lipped sea krait | Head lacks the dark head band; acceptable otherwise. Not fixed. |
| Brahminy blind snake | Worm-like - correctly, it is one; the head shield's gloss is strong but blind snakes really are glassy. No change. |

Looked at and found acceptable (no change): Rough Green Snake (head and eye fine; it no longer floats), Smooth Green Snake,
Inland Taipan, corn snake, western diamond-backed rattlesnake (coil, head on the coil, rattle), fer-de-lance, Indian cobra
(raised, hood), black mamba (coffin head, grey), eastern coral snake, ball python, boa constrictor (red tail saddles),
yellow-bellied sea snake. "Acceptable" means no glaring defect at these three cameras - not that they are photoreal.

## Fixes (all in the "3d" preview; viewer.js)

1. **Head lift (shared, every grounded snake in the wave pose).** `lift` 0.9 -> 0.42 and over a longer neck (`liftLen`
   4.6 head lengths), and a new `pose.droop` (0.35): a raised head is held a little nose-down, the chin near the ground.
   `makePose` applies it to the head only.
2. **Hognose snout (shared, `hog` group).** The ridge (`snoutUp`) capped at 0.2, the upturn at 0.3 over a longer run
   (`upLen` 0.46): a smooth, slightly upturned shovel point.
3. **Flank ocelli (shared, any pattern with pale-centred flank blotches - the anacondas).** 72% as many, about as long as
   high, jittered out of a ruler-straight row, smaller pale centres.
4. **Puff adder** (`REAL_LOOK`, with a new `patch` hook for hand-made profiles): body 1:12.8, greyer brown, the chevron
   layers made narrow V's (pale ones thin, dark ones deeper), so from above the back reads as chevrons.
5. **Common death adder** (`REAL_LOOK`): triangular viper-like head 1.12x the body's width, deep brows, shallower head,
   body 1:16.5, gloss 0.3.

Before/after, same cameras: `scratchpad/cs/ba1.jpg` (puff adder, hognose), `scratchpad/cs/ba2.jpg` (anaconda first pass,
ball python, Rough Green Snake) - both against the unchanged viewer with idle movement frozen; `scratchpad/cs/ba3.jpg` and
`scratchpad/cs/ba-worst.jpg` (the six changed models, final). Full sheets (20 species x head 3/4 | head side | first view):
before `scratchpad/cs/sheet-before.jpg`, after `scratchpad/cs/sheet-after.jpg` (the "before" set was rendered with idle
movement running, so unchanged species can differ a little in pose).

Honest result, from the renders: the hognose's hooked horn is gone (a smooth, slightly upturned point) and the floating
heads are fixed (ball python, green snakes: the chin near the ground, the head tipped down). The anaconda's flank spots
read as rounded pale-centred spots now, though still in a fairly regular row. The puff adder reads as chevrons from above,
but from the side its pale chevrons still look like rings and the colour is only a little greyer - better, not right. The
death adder's head is broader and more triangular and the plastic sparkle is gone, but its body still reads as a banded
sausage with too-regular bands. None of these is photoreal.

## Honest fallbacks (live)

- **No model** (a species missing from `models.json`, or a profile marked `noModel`): "3D Model Unavailable - A reliable 3D
  reconstruction is not currently available for this species." with a button to the species page. It said "This snake
  doesn't have a 3D model yet." as a one-line status.
- **Fossils**: "3D Reconstruction Unavailable - A scientifically supported 3D reconstruction is not currently available."
  Before: the v6.34 note, shown only for fossils without a real photo. All 169 fossil species have only generated bodies
  (none has a hand-made, sourced reconstruction) and none has a real photo today, so all 169 already got the note; the photo
  condition is removed, so a photo added later (e.g. of the fossil itself) can't bring back a made-up body. The 6 recently
  extinct species (known from museum specimens: Round Island burrowing boa and others) keep their models.
- **Species pages**: a fossil's own species page (its "Explore in 3D" button) still mounted the generated model - seen on
  Laophis crotaloides. `viewer.js mount()` now refuses a fossil profile itself (unless `allowFossil`) and puts the same note
  in the panel, returning a stand-in whose methods do nothing; checked on that page (no canvas, no page error). Still not
  changed: the fossil pages' text and structured data say "in 3D" / `3DModel` (build_species.py).

## See the spot

Real iNaturalist sightings (fetched for the audit), real satellite and land-height tiles; OpenStreetMap's Overpass API is
unreachable from this machine (as in the v6.35 audit), so roads, water and OSM land cover were never available:

| case | sighting |
|---|---|
| rainforest | Bothriechis schlegelii, obs. 369715055, Carepa, Antioquia, Colombia |
| desert | Crotalus cerastes, obs. 346435208, Mojave National Preserve, CA |
| temperate forest | Agkistrodon contortrix, obs. 43499418, Heartwood Natural Area, LA |
| grassland | Crotalus oreganus, obs. 12957107, New Melones Lake, CA (oak grassland) |
| wetland | Agkistrodon piscivorus, obs. 267777813, Brazoria County, TX |
| mountain / rocky | Crotalus lepidus, obs. 407974038, Guadalupe Mountains National Park, TX |
| coast | Laticauda colubrina, obs. 343953709, Coron, Palawan, Philippines |

### Found

1. **The same scene for every sighting of a species.** The view opens after at most 1.2 s (v6.28); when the satellite
   picture hadn't arrived by then - in all 7 cases - the scene took the **species'** habitat look, and kept it after the
   data came. So the oak-grassland rattlesnake stood in the same tall-trunk forest as the copperhead, the rock rattlesnake
   on sand. (`__slSpot.why` was "species" in all 7.)
2. **Coast**: the sea krait's habitat is "sea": the viewer's open-sea look laid water over the whole place, with grass
   tufts standing on the water.
3. **Rainforest**: tall bare trunks over bare ground - no understory.
4. **Dunes**: the gibber plain's stone pavement (thousands of dark red and blue-grey stones) on sand.
5. Snakes rest on the ground in every case (no floating, no sinking seen); the scene is already labelled "Recreated scene
   based on location data" and the controls are the viewer's (drag, pinch/scroll, back, fullscreen).

6. **The card covered the snake.** The sighting's photo opens beside the scene, leaving it ~650 px wide, and the card
   (which opens by itself when a layer is missing) then hid the snake in the first view (rainforest case).
7. Reading the land cover from the satellite picture (once it was used at all) mistook water for forest: the lake-shore
   rattlesnake and the reef sea krait both had dark or turquoise water right round the point; the rock rattlesnake's
   limestone canyon read as woodland.

### Fixed (spot.js)

- (preview) Once the satellite picture is in, the land cover is read from it (`chooseKind`), and if the place is a different
  kind of land than the one opened, the scene is rebuilt once as that kind. The card says which: "Scene type: Woodland
  (read from the satellite picture of the place). Plants and ground are typical of it, not the real ones." - or that it is
  only the species' usual habitat when the place's data couldn't be read.
- (preview) Water in the picture round the point (blue well over red) makes it a shore (sea snakes) or a water's edge; steep
  land (35 m or more of height within 100 m, from the land-height tiles) not under dense forest is a "Rocky slope"; no
  grass tufts are stood on water the picture shows.
- (live) "sea" is shown as a shore (no water laid over the whole place).
- (live) The card starts shut when the sighting's photo opens beside the scene (or the scene is under 760 px wide); its
  title still says "1 layer missing". `tests/spot-3d.js` updated to expect that.
- (preview) Rainforest: a few hundred ferns and seedlings, knee- to head-high, kept clear of the snake.
- (preview) Sand dunes: a sparse scatter of grit and small pebbles instead of a stone pavement; other dry land (not the
  Australian gibber plain) gets pale grey-brown stones instead of red-brown and blue-grey ones.

### Result per habitat (after, preview on)

| case | scene type picked | how it looks |
|---|---|---|
| rainforest | Rainforest (satellite) | tall trunks, ferns and seedlings round the snake, leaf litter; the eyelash viper on its branch |
| desert | Sand dunes (satellite) | pale sand, a few small pebbles, no forest |
| temperate forest | Woodland (satellite) | trunks, leaf litter, tufts |
| grassland | Water's edge (satellite: the point is at New Melones Lake's shore) | **weak**: without OSM's water outline there is no water surface, so the snake lies on the lake's dark-green satellite colour; distant trunks |
| wetland | Woodland (satellite: Brazos bottomland forest) | plausible for the place, though the sighting's photo shows grass straw |
| mountain / rocky | Rocky slope (land height + satellite) | grey sandy rock floor with stones |
| coast | Shore (satellite: reef water) | turquoise reef floor, no grass on it; the krait lies on it (it was under water in the photo) |

So the scenes now differ by place; they are still approximate - typical plants on the real satellite colours, not the real
vegetation - and the grassland case shows the remaining gap (water from the satellite alone is not drawn as water).

Scenes, before and after (open view / close view / wide view): `scratchpad/cs/spotB/`, `scratchpad/cs/spotA/`, montages
`scratchpad/cs/spotB-all.jpg`, `scratchpad/cs/spotA-all.jpg`.

## Still to do (honest)

- Only 20 species were inspected; ~4,200 others take their group's shape and have not been looked at one by one.
- Puff adder side view, vine snake first view, sea krait head band (above).
- See the spot with Overpass reachable (roads, water, OSM land cover) was not seen; water seen only in the satellite picture
  is not drawn as a water surface.
- The habitat re-pick rebuilds the scene once after the data arrives (a second build of the place, ~1-3 s on a computer).
- The fossil pages' "in 3D" wording and `3DModel` structured data (build_species.py) should follow the honest note.
