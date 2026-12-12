# feat2 (v7.04 helper): Habitat Explorer, My Wildlife Year, Anatomy Explorer

Test build only, on the helper branch. Nothing is pushed, and the version is not bumped.

| Area | Before | Decision | What it is now |
|---|---|---|---|
| All About Snakes › Where snakes live (`#habitats`): 6 plain text tabs | text only, no photos, no species, no map link | **REBUILD** (the old tabs stay as the fallback) | **Habitat Explorer**: 14 habitats and 6 adaptations |
| All About Snakes › Snake anatomy (`#anatomy`): thin 3-layer schematic | 31 numbered dots on a 92-unit-tall strip that phones had to scroll sideways | **REBUILD** (the old diagram stays as the fallback; the "Organs, simplified" and "The skeleton" lists stay as they are) | **Anatomy Explorer**: 6 layers, 50 parts, 4 fang types, zoom and pan |
| My Sightings › Journal › "Your numbers" | good | **KEEP** (unchanged) | a new **My Wildlife Year** card sits just below it |
| Sightings counting (`SL_SIGHT_STATS`) | one counting path | **KEEP** (extended with an optional `{year}`) | the Wildlife Year counts with the same code, so its numbers always match the journal |

No new top-level buttons. Each feature lives in its own files, and those files load only when the feature is first used.

## 1. Habitat Explorer (All About Snakes › Where snakes live)
- **Where:** `about-snakes/#habitats`. Deep links: `#habitat-desert`, and `#habitat-adapt-sidewinding` (used by the Anatomy Explorer).
- **Files:** `about-snakes/habitat-explorer.{js,css,json}` and `about-snakes/habitats/*.jpg` (14 photos at 1024 px plus 14 at 512 px, 30–210 KB each). The data comes from `tools/about-snakes/habitat-explorer.src.json`. `tools/build_about_snakes.py` checks every species, family page, photo and source.
- **Habitats (14):** rainforest, temperate forest, desert, savanna, grassland, wetland, river, lake, marine, mountain, rocky, underground, tree-dwelling (arboreal) and urban. Each one has:
  - a Wikimedia Commons photo, with its licence checked through the Commons API and credited under the photo and in the page Credits
  - climate, ecology, adaptations and the families found there
  - a curated gallery. Each card has a photo with its credit, names, a range summary, a note on adaptation, **See more info** (species page) and **Explore in 3D** (shown only when `data/3d-inventory.json` has a model)
  - a map box that opens `../?hab=<habitat>`, with an honest note: the layer colours the *ranges of species estimated to use the habitat*. It is not the outline of the habitat, and it is not confirmed distribution. Tree-dwelling has no map layer and says so.
- **Adaptations (6):** sidewinding, climbing, aquatic, burrowing, camouflage and thermal. Each has a photo, text, habitat links and sources.
- **Test:** `tests/habitat-explorer.js`: **107 passed, 0 failed**.

## 2. My Wildlife Year (My Sightings › Journal)
- **Where:** the Journal tab. A card under "Your numbers" ("My Wildlife Year · See your 2026") appears only when at least one year has sightings. It opens a sheet with a year picker that lists only years with data.
- **Files:** `sightings/year.{js,css}`, loaded on the first tap.
- **Shared code touched in `sightings/sj.js`:** `stats(opt)` / `sesStats(o, VY, RY)` accept an optional year. With no argument they behave exactly as before. I also changed `renderJournal` (adds the card), the click handler (`data-act="year"`) and `_k` (exports a few helpers). `sightings/sj.css` has one appended block.
- **7 pages:**
  1. Your year in snakes: outings, snakes reported, species, families, countries, trips, photos and achievements. "At least N different snakes" appears only when the user marked repeats; otherwise it explains why individuals are not counted. Also first and latest sighting.
  2. Most encountered species, with the user's own photo or the SnakeList photo, labelled as such.
  3. Adventures: trips, countries and regions. No towns, no coordinates.
  4. Photography: the user's own photos.
  5. Achievements earned that year. Achievements without a recorded date cannot be placed in a year, and the page says so.
  6. Month by month: bars, the busiest month and a timeline. Outings that have only a year are counted, and the page says they are missing from the months.
  7. Favourite moments: the user picks them with hearts (shared with Favourites, `rec:<id>`).
- **Share:** an optional 1080×1350 PNG made on the device with a canvas (Save picture / Share…). The user chooses what goes in. By default it shows the numbers, the most-seen species and the countries. Regions and a photo are off by default. There are never towns, coordinates or notes, and nothing is uploaded. When no photo is chosen, a stylised snake track fills the space.
- **Empty state:** "Nothing to show yet". There are no fake numbers.
- **Test:** `tests/wildlife-year.js`: **43 passed, 0 failed**.

## 3. Anatomy Explorer (All About Snakes › Snake anatomy)
- **Where:** `about-snakes/#anatomy`. Deep link: `#anatomy-<part>`, for example `#anatomy-heart`.
- **Files:** `about-snakes/anatomy.{js,css,json}`. The text is in `tools/about-snakes/anatomy.src.json` and the drawing is made in `anatomy.js`.
- **The drawing:** a "Generalised snake (representative)", a colubroid seen from the left with the head on the left, built as an SVG from the part ids.
  - Positions are proportions of the body: snout 0, vent 820, tail tip 1000, so the tail is 18% of total length. The heart sits at about 29% of snout–vent length, which is in the front third.
  - Organ order: lung, then liver, stomach, gallbladder/pancreas/spleen, intestine, gonads and kidneys, with the right one in front of the left, then the cloaca.
  - The caption says that the head and body are drawn thicker than in life and that far fewer vertebrae are drawn. On narrow screens it adds that the snake is folded into three rows to fit (wide screens: two rows).
- **Layers and parts:**
  - Outside (11): snout/rostral, nostril, eye and spectacle, head shields, labials, tongue, dorsals, ventrals, vent, subcaudals, tail.
  - Skeleton (8): braincase, upper jaw and palate (pterygoid walk), quadrate and supratemporal, lower jaw, vertebrae, ribs (no sternum), tail vertebrae, and the hip remnant, drawn dashed and marked "only in boas, pythons and some blind snakes".
  - Organs (14): brain, trachea (tracheal lung), oesophagus, heart, right lung (vascular and saccular parts), left lung (reduced or absent; present in boas and pythons), liver, stomach, gallbladder/pancreas/spleen, intestines, gonads, kidneys, cloaca, hemipenes.
  - Muscles (5): epaxial (3 columns), hypaxial, costocutaneous (rectilinear locomotion), jaw muscles, and how the muscles move the snake (an animated wave that is off with reduced motion).
  - Venom (5): gland, duct, fang, replacement fangs and the gland-squeezing muscle. There are **4 fang types** that redraw the head: aglyphous (Colubridae, Boidae, Pythonidae), opisthoglyphous (Colubridae, Psammophiidae), proteroglyphous (Elapidae) and solenoglyphous (Viperidae, Atractaspididae). Parts that are missing for a fang type say so.
  - Senses (7): spectacle, tongue, vomeronasal organ, nose, loreal pit (pit vipers only), labial pits (many pythons and some boas), inner ear with jaw hearing.
- **Every part has:** where it is, what it does, a "Did you know?" fact, related adaptations (links to chapters, or to `#habitat-adapt-<key>` in the Habitat Explorer), sources (numbered links into the page's Sources list) and a scope badge: "Typical of most snakes", "Varies between species" or "Only in some snakes", with a note.
- **Controls:**
  - Choosing: tap a number or a shape, or use the list. A tag names the chosen part on the diagram. Previous and Next buttons step through the parts.
  - Zooming: + / − / Head / Reset, pinch, Ctrl + wheel, drag to pan. Choosing a head part, or opening the Venom or Senses layer, zooms to the head.
  - Keyboard: arrow keys on the layer tabs and the list; + / − / 0 and the arrow keys on the diagram.
  - Screen readers: the list and an `aria-live` info panel. The markers are `aria-hidden` duplicates of the list.
- **Test:** `tests/anatomy-explorer.js`: **69 passed, 0 failed**.

### Sources (all in the page's numbered Sources list)
- Added this round and checked through Crossref: Roll 2017, Peterson 1993, Marvi 2014, Astley & Jayne 2007, Gartner 2010, Lillywhite 2012, Heatwole 1999, Lillywhite 2019, Savitzky 1983, Allen 2013, Fathinia 2015, Wallach 1998, Cundall & Greene 2000, Jayne 1988, Lissmann 1950, Newman & Jayne 2018, Jackson 2003, Vonk 2008, Goris 2011, Christensen 2012.
- Already on the page and reused: Lillywhite 2014, Vitt & Caldwell 2014, Schwenk 1994, Gracheva 2010, Fry 2006, Kazandjian 2021, Boback 2012/2015, Secor & Diamond 1998, Kvon 2016, Jayne 2020.

## Tests run (port 9215, one at a time)
- `tests/habitat-explorer.js`: 107 / 0
- `tests/wildlife-year.js`: 43 / 0 (built `index.html`)
- `tests/anatomy-explorer.js`: 69 / 0
- `tests/about-snakes.js`: **90 / 0**. Two changes were needed:
  1. The image check now also fetches `loading="lazy"` explorer images that were drawn after the scroll had passed them, as it already did for images in closed tabs.
  2. The anatomy and habitat checks now use the explorers, because the old diagram and tabs are hidden once the explorers load.

  This test also found a real problem: on a phone, a contents jump to a later chapter could stop short when an explorer loaded during the glide. `about-snakes.js` now checks again after 0.9 s and 1.8 s, unless the reader has scrolled themselves.
- Existing tests (built `index.html`):
  - sightings-sessions 74 / 0
  - trips 44 / 0
  - sightings-v698 100 / 0
  - ui-v699 45 / 0
  - map-sightings: all passed
  - achievements-v680: all passed

## Evidence
- Before: `docs/evidence/feat2-v704/before/` (old habitat tabs and old anatomy diagram, 4 looks each)
- After: `docs/evidence/feat2-v704/after/`
  - `hx-*`: Habitat Explorer
  - `ax-*`: Anatomy Explorer, 4 looks
  - `year-*`: Wildlife Year pages, the journal card in 4 looks, and the share picture
- There is no "before" for the Wildlife Year card because it is new. "Your numbers" itself is unchanged.

## Limitations / not done
- Habitat membership in the app is estimated from countries and species type, which makes it noisy, so the explorer shows curated examples and never "N confirmed species". The map is labelled as an estimate.
- The anatomy drawing is a schematic, not a photo-real illustration. Organ lengths are typical proportions, and real species vary. That is stated on the page.
- Wildlife Year: achievements earned before dates were recorded (no `sl-ach-dates`) cannot be placed in a year. "Different snakes" is shown only when the user marked repeats.
- The share picture is made on the device and never uploaded. Sharing a file needs the Web Share API; where it is missing, the picture downloads instead.
