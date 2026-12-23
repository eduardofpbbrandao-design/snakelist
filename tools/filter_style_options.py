#!/usr/bin/env python3
"""v7.05 filter design B "Modern Wildlife" - the filter look for everyone since 13 Dec 2026.

(v7.05 previewed three options A / B / C behind ?filterstyle=a|b|c; Eduardo chose B. v7.09 tidy: the unused A and C rules,
their palettes and the ?filterstyle switch were removed - see docs/quality/tidy-v709.md.)

Writes three blocks into snakelist-synced.html (replacing them if they are already there):
  <script id="sl-fstyle-early">   first thing in the page: sets data-sl-fstyle="b" on <html>; every rule below is scoped by it
                                   (kept as an attribute so the rules keep the weight they were tuned with).
  <style id="sl-fstyle-css">      the design B rules.
  <script id="sl-fstyle-js">      small group headings inside "Other filters", "Characteristics" and "Habitats".

The colour of every filter option is chosen by hand in the tables below (MAP, FAM, HAB, SEC_PAL).
Run:  python3 tools/filter_style_options.py   then   python3 build-site.py
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "snakelist-synced.html"

# ---------------------------------------------------------------- palettes: name -> (light-mode solid, dark-mode solid)
# light solid: white text on it is >= 5:1;  dark solid: near-black text on it is >= 9:1 (checked in docs/quality/filters-v705.md)
PAL = {
    # FC18 (18 Dec 2026, docs/quality/filters-classic-p18.md): Eduardo: "USE NATURAL SNAKELIST COLORS... STOP USING NEON COLORS".
    # The same names (so MAP / FAM / HAB keep working), retuned to natural, earthy colours: forest, leaf, moss, olive, bark,
    # ochre, rust, clay, river, slate, stone. These are the colour an option REVEALS when it is picked (at rest every option is
    # a muted, greyed version of itself). Light: cream text on it >= 4.5:1; dark: near-black text on it >= 7:1.
    "b": {
        "ocean": ("#3d6680", "#abc4d4"), "sky": ("#4a7682", "#b2cbd1"), "purple": ("#6a4c66", "#cdb7ca"),
        "coral": ("#a1452f", "#e4b4a5"), "gold": ("#85661f", "#d9c590"), "green": ("#2f6c44", "#a8cfb2"),
        "teal": ("#2f6a64", "#a7cdc8"), "rose": ("#97504d", "#dfb8b4"), "olive": ("#5c6829", "#cad19e"),
        "slate": ("#4e595e", "#c3cacc"), "emerald": ("#2a6950", "#a2cdbb"),
        "sage": ("#4d6d59", "#b8cebf"),
    },
}

# ---------------------------------------------------------------- which colour each filter option wears
# key: CSS selector (inside #fsecs) ; value: a colour from PAL["b"]
MAP = [
    # Characteristics
    ("#chip-venom",          "coral"),
    ("#chip-nonvenom",       "green"),
    ("#chip-constrictor",    "ocean"),
    ("#chip-nonconstrictor", "sky"),
    ("#chip-snakeeater",     "purple"),
    (".trait-chip",          "teal"),      # any other characteristic (search results)
    ('.trait-chip[data-trait="black"]',   "slate"),
    ('.trait-chip[data-trait="green"]',   "green"),
    ('.trait-chip[data-trait="red"]',     "rose"),
    ('.trait-chip[data-trait="striped"]', "gold"),
    ('.trait-chip[data-trait="banded"]',  "olive"),
    ('.trait-chip[data-trait="rattle"]',  "coral"),
    ('.trait-chip[data-trait="horned"]',  "purple"),
    ('.trait-chip[data-trait="keeled"]',  "teal"),
    ('.trait-chip[data-trait="tree"]',    "green"),
    # v7.06 Venom & poison, Reproduction (their own section; venom chips keep their colours from Characteristics)
    ("#chip-poison",         "purple"),
    ("#chip-nonpoison",      "sky"),
    ("#chip-eggs",           "gold"),
    ("#chip-live",           "teal"),
    ("#chip-repro-unk",      "slate"),
    # Other filters
    ("#chip-popular",   "gold"),
    ("#chip-common",    "green"),
    ("#chip-uncommon",  "sky"),
    ("#chip-rare",      "purple"),
    ("#chip-exotic",    "teal"),
    ("#chip-invasive",  "coral"),
    ("#chip-newsp",     "emerald"),
    ("#chip-hasphoto",  "ocean"),
    ("#chip-nophoto",   "slate"),
    ("#chip-extinct",   "slate"),
    # v7.06 pages2: Danger to humans - the species pages' badge colours (low green-grey, injury amber, medical coral, insufficient grey)
    ("#chip-dg-low",     "sage"),
    ("#chip-dg-injury",  "gold"),
    ("#chip-dg-medical", "coral"),
    ("#chip-dg-unknown", "slate"),
    # Location
    ("#chip-native",     "green"),
    ("#chip-introduced", "gold"),
    # My lists
    ("#chip-mine-follow",  "ocean"),
    ("#chip-mine-wish",    "gold"),
    ("#chip-mine-seen",    "green"),
    ("#chip-mine-notseen", "slate"),
    # Snake family - types (photo buttons)
    ('#type-chips .chip[data-type="Boa"]',      "coral"),
    ('#type-chips .chip[data-type="Colubrid"]', "green"),
    ('#type-chips .chip[data-type="Elapid"]',   "gold"),
    ('#type-chips .chip[data-type="Python"]',   "olive"),
    ('#type-chips .chip[data-type="Viper"]',    "rose"),
    ('#type-chips .chip[data-type="Other"]',    "ocean"),
    # Location - continents (photo buttons); the same colours are used for the habitat "Regions" below
    ('#continent-chips .chip[data-continent="Africa"]',        "gold"),
    ('#continent-chips .chip[data-continent="Asia"]',          "rose"),
    ('#continent-chips .chip[data-continent="Europe"]',        "ocean"),
    ('#continent-chips .chip[data-continent="North America"]', "teal"),
    ('#continent-chips .chip[data-continent="Oceania"]',       "sky"),
    ('#continent-chips .chip[data-continent="South America"]', "green"),
]
# families by lineage: one colour per natural group (32 families in 4 groups, not a rainbow)
FAM = {
    "teal": ["Acrochordidae", "Atractaspididae", "Colubridae", "Dipsadidae", "Elapidae", "Homalopsidae", "Lamprophiidae",
                               "Pareidae", "Prosymnidae", "Psammophiidae", "Pseudaspididae", "Pseudoxyrhophiidae", "Viperidae", "Xenodermidae"],  # advanced snakes
    "olive": ["Aniliidae", "Anomochilidae", "Boidae", "Bolyeriidae", "Cylindrophiidae", "Loxocemidae", "Pythonidae",
                                  "Tropidophiidae", "Uropeltidae", "Xenopeltidae", "Xenophidiidae"],  # pipe snakes, boas, pythons and relatives
    "gold": ["Anomalepididae", "Gerrhopilidae", "Leptotyphlopidae", "Typhlopidae", "Xenotyphlopidae"],  # blind snakes
    "slate": ["Dinilysiidae", "Lapparentophiidae", "Madtsoiidae", "Nigerophiidae", "Palaeophiidae", "Parviraptoridae",
                                 "Simoliophiidae"],  # known only from fossils
}
# habitats: parent id -> colour (sub-habitats data-of=id wear their parent's colour)
HAB = {
    277: "green",     # Rainforests
    278: "emerald",       # Forests & woodlands
    279: "gold",          # Savannas & grasslands
    280: "olive",         # Shrublands & heath
    281: "coral",  # Deserts & dunes
    282: "slate",         # Mountains & rocks
    283: "gold",           # Underground & forest floor
    284: "teal",            # Wetlands & swamps
    285: "ocean",          # Rivers & lakes
    286: "sky",              # Coasts & sea
    287: "purple",   # Around people
    # regions: the colour of their continent
    288: "gold", 291: "gold",            # Madagascar, Africa
    289: "rose", 292: "rose", 298: "rose",  # Borneo, S & SE Asia, E & C Asia
    290: "green",                                          # South America
    293: "sky",                                             # New Guinea & Australia (Oceania)
    294: "teal", 295: "teal",                  # North America, Central America & Caribbean
    296: "ocean",                                               # Europe & Mediterranean
    297: "gold",                                               # Middle East (next to Africa's warm tone)
}
# conservation: the IUCN Red List colours (the same ones the map and species pages use) (not from PAL)
CONS = {  # code: (light solid for selected fill, dark solid, text on solid light, text on solid dark)
    # P23: the night values were fluorescent (#7fd38a, #c8de5a lime, #f2d43a yellow, #fca06e, #ff9a8a); same IUCN hues, saturation about halved
    "LC": ("#2e7d32", "#94c59b"), "NT": ("#5f7a00", "#bccb84"), "VU": ("#8a6d00", "#d4c070"),
    "EN": ("#b4501c", "#dca487"), "CR": ("#b3200d", "#dfa198"), "EW": ("#6b2f5a", "#d9a0c8"),
    "EX": ("#2b2b2b", "#c2c6ca"), "DD": ("#5f6160", "#cfd1c9"), "NONE": ("#5f6160", "#cfd1c9"),
}

SEC_ICON = {  # FC18 (18 Dec 2026): classic, recognisable outline icons - 24x24 grid, one 1.75 stroke (P23), round caps and joins, no
    # fills, all the same visual size; drawn in one colour (forest by day, sage at night). Mask images: they take the tile's ink.
 "family": '<rect x="9" y="3" width="6" height="5" rx="1.2"/><rect x="3" y="16" width="6" height="5" rx="1.2"/><rect x="15" y="16" width="6" height="5" rx="1.2"/><path d="M12 8v4M6 16v-2.5A1.5 1.5 0 0 1 7.5 12h9a1.5 1.5 0 0 1 1.5 1.5V16"/>',  # a family tree
 "location": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.7 5.6 3.7 9s-1.3 6.4-3.7 9c-2.4-2.6-3.7-5.6-3.7-9S9.6 5.6 12 3z"/>',  # a globe
 "habitats": '<path d="m2.5 20 7-11.5 4.2 6.8M11.2 20l5.3-8.2 5 8.2M2.5 20h19"/><circle cx="17" cy="5.5" r="2"/>',  # a landscape
 "traits": '<path d="M12 3a9 9 0 0 0 0 18c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.6" cy="11.4" r=".9"/><circle cx="9.8" cy="7.4" r=".9"/><circle cx="14.4" cy="7.4" r=".9"/>',  # a palette: colours and patterns
 "venom": '<path d="M12 2.6s-6.6 7-6.6 11.6a6.6 6.6 0 0 0 13.2 0c0-4.6-6.6-11.6-6.6-11.6z"/><path d="M9 14.8a3 3 0 0 0 2.4 2.8"/>',  # a drop (P23: a little larger, same visual size as the others)
 "danger": '<path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.2v.01"/>',  # warning
 "repro": '<path d="M10 3.2c-2.9 0-5.5 5.2-5.5 9.6a5.5 5.5 0 0 0 11 0c0-4.4-2.6-9.6-5.5-9.6z"/><path d="M18.4 10.6c-1.5 0-2.7 2.5-2.7 4.6a2.7 2.7 0 0 0 5.4 0c0-2.1-1.2-4.6-2.7-4.6z"/>',  # two eggs: narrow tops, broad bases
 "other": '<path d="M4 6.5h8.5M16.5 6.5H20M4 12h2.5M10.5 12H20M4 17.5h10M18 17.5h2"/><circle cx="14.5" cy="6.5" r="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="16" cy="17.5" r="2"/>',  # sliders
 "cons": '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.2-6.1C9.6 14.4 12 13 13 12"/>',  # a leaf
 "mine": '<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16.5l-6.5-4.4-6.5 4.4V4.5a1 1 0 0 1 1-1z"/>',  # a bookmark
}


# P18 (18 Dec 2026, docs/quality/filters2-p18.md): Eduardo: "The bright yellow-green icon looks too neon... Use the real SnakeList
# palette". The big buttons now take their own calm, earthy colours (not the vivid chip palette PAL): (light = deep colour for the
# line icon / badge / open border, dark = soft pastel for the same on the dark surface). Distinct from each other, none saturated.
# P21 (21 Dec 2026, docs/quality/filters-p21.md): Eduardo: "THE BIG FILTER BUTTONS ARE STILL TOO DARK... Use beautiful, natural SnakeList
# colors: Fresh forest green. Soft emerald. Sage green. Muted mint. Natural olive... Do not make every button exactly the same color."
# Root cause of the darkness: at night every button was --fc-surface #17392a (relative luminance 0.033) with a #12301f tile - DARKER
# than the page (#1d5636, 0.072), so the row read as ten near-black blocks; by day all ten were the same near-white. Now each button
# has its own light, natural colour from one family (same lightness, different hue), worked out in docs/quality/filters-p21.md:
#   section: (light bg, light border, light icon+dot, dark bg, dark border, dark icon+dot)
#   light: bg luminance 0.84-0.86 (the page is 0.75), ink #1d2a22 on it >= 12:1, icon >= 5.5:1
#   dark:  bg luminance 0.15 (twice the page's, 4.5x the old buttons'), text #f7faf5 on it 5.0:1, soft pastel icon >= 3.2:1 (chroma <= 0.27)
# P22 PROPOSAL B1 (22 Dec 2026, docs/quality/design-p22.md) - NEEDS EDUARDO'S APPROVAL. Eduardo: "Ugly large filter buttons", "Do not turn
# every button into the same shade of green. Use coordinated variation, not random colors", "neither neon nor excessively dark". v7.15's
# fills went from mint to olive cream to moss gold to blue-grey (they read as random), and v7.14's night buttons were near-black.
# Now (B1 v2, after the lead's review): GREENS ONLY - forest, emerald, fern, jade, pine, moss green, leaf, sage, mint green, spruce, hue
# 134-157 (no olive, khaki, gold, grey or blue-grey), small steps of hue, lightness (+-0.02) and saturation, equal visual weight.
# Day: soft natural green tints (luminance 0.80-0.84, the page is 0.75; not white), hairline and icon+dot in a deeper tone of the
# button's own green (icon >= 5.3:1). Night: mid forest greens (luminance 0.125-0.145: about 4x v7.14's near-black 0.033, calmer and
# less milky than v7.15's 0.15 mixed hues), white words #f7faf5 >= 5.2:1, soft own-green icons >= 3.1:1.
# Generated by a small script (hue, saturation, target luminance); values and measurements are in the comment on each row.
# P23 (23 Dec 2026, docs/quality/design-p23-neon-root.md) - APPROVED to ship (Eduardo: "Natural medium-green or soft sage surfaces ...
# Readable cream or appropriately contrasting text"): by day a soft SAGE (saturation ~25%, hue 12 deg warmer than at night to sit with
# the page's leaf green), luminance ~0.62 - a step deeper than the page (0.75) so they read as buttons; words #1d2a22 >= 9:1; deeper
# own-green line icon and dot (>= 4.6:1). Night unchanged from B1 v2 (mid forest greens, cream words >= 5.2:1).
# The v7.15 table is kept below (SEC_COL_V715) - to undo, use it again.
SEC_COL = {
    "family": ("#b7d6bc", "#71b67c", "#27572f", "#2f7649", "#3e9c60", "#95d1ab"),  # Forest (hue 142, day hue -12; day L 0.618, ink #1d2a22 9.5:1, icon 5.4:1; night L 0.140, text #f7faf5 5.2:1, icon 3.1:1)
    "location": ("#bad7c4", "#72b589", "#275637", "#2f7353", "#3f9a70", "#92d0b4"),  # Emerald (hue 152, day hue -12; day L 0.630, ink #1d2a22 9.7:1, icon 5.5:1; night L 0.135, text #f7faf5 5.4:1, icon 3.2:1)
    "habitats": ("#b8d5ba", "#76b57b", "#27572b", "#307242", "#419c5a", "#95d1a5"),  # Fern (hue 136, day hue -12; day L 0.613, ink #1d2a22 9.4:1, icon 5.3:1; night L 0.131, text #f7faf5 5.5:1, icon 3.3:1)
    "traits": ("#b7d6c3", "#70b58a", "#275638", "#2e7456", "#3d9b72", "#92d0b6"),  # Jade (hue 154, day hue -12; day L 0.621, ink #1d2a22 9.5:1, icon 5.4:1; night L 0.137, text #f7faf5 5.3:1, icon 3.2:1)
    "venom": ("#b5d4bd", "#73b584", "#275733", "#2e704c", "#409b69", "#94d1af"),  # Pine (hue 147, day hue -12; day L 0.606, ink #1d2a22 9.3:1, icon 5.3:1; night L 0.127, text #f7faf5 5.6:1, icon 3.4:1)
    "danger": ("#bbd6bf", "#78b47f", "#27572d", "#337649", "#439b5f", "#95d1a8"),  # Moss green (hue 139, day hue -12; day L 0.624, ink #1d2a22 9.6:1, icon 5.4:1; night L 0.141, text #f7faf5 5.2:1, icon 3.1:1)
    "repro": ("#bcd8bd", "#73b676", "#275729", "#2f733f", "#409c56", "#95d1a3"),  # Leaf (hue 134, day hue -12; day L 0.635, ink #1d2a22 9.7:1, icon 5.5:1; night L 0.132, text #f7faf5 5.5:1, icon 3.3:1)
    "other": ("#bad4c1", "#79b388", "#275734", "#337351", "#459a6d", "#93d1b0"),  # Sage (hue 148, day hue -12; day L 0.614, ink #1d2a22 9.4:1, icon 5.3:1; night L 0.136, text #f7faf5 5.4:1, icon 3.2:1)
    "cons": ("#b4d5bb", "#70b67e", "#275731", "#2f774c", "#3d9b63", "#94d1ad"),  # Mint green (hue 144, day hue -12; day L 0.609, ink #1d2a22 9.4:1, icon 5.3:1; night L 0.143, text #f7faf5 5.2:1, icon 3.1:1)
    "mine": ("#b9d5c5", "#75b490", "#27563b", "#306f57", "#429a79", "#92d0b9"),  # Spruce (hue 157, day hue -12; day L 0.619, ink #1d2a22 9.5:1, icon 5.4:1; night L 0.127, text #f7faf5 5.6:1, icon 3.4:1)
}
SEC_COL_V715 = {
    "family": ("#daf4e2", "#97cdad", "#2b6845", "#367853", "#52a476", "#9fd8b8"),  # Fresh forest green
    "location": ("#d3f4e6", "#91cdb8", "#256852", "#307860", "#49a486", "#94d9c2"),  # Soft emerald
    "habitats": ("#eaf2d8", "#bbc89b", "#546231", "#5e733b", "#849d57", "#c3d1a3"),  # Natural olive
    "traits": ("#dcf3eb", "#9ccbbf", "#30665a", "#3d7669", "#59a191", "#a6d5ca"),  # Muted mint
    "venom": ("#e5f2e5", "#afcab2", "#436549", "#517457", "#789e7f", "#bbd1bf"),  # Sage green
    "danger": ("#f2f0da", "#cac49c", "#645e31", "#6c6e4a", "#95986b", "#cccdb5"),  # Moss gold by day, warm sage at night
    "repro": ("#e4f3db", "#adcb9d", "#446632", "#51753e", "#73a15c", "#b7d4a8"),  # Fern
    "other": ("#e6f1ed", "#b3c8c3", "#47625f", "#55716e", "#7d9a97", "#bdcfcd"),  # Sage grey
    "cons": ("#dff3de", "#9ecda0", "#336837", "#407844", "#60a465", "#acd6af"),  # Leaf green
    "mine": ("#e1f2f0", "#a2cacb", "#386468", "#447377", "#679ea2", "#afd2d4"),  # Seafoam
}
# (--sl / --sd: the deep / pastel accent of each section, used by its icon, the phone sheet tile and the "N selected" badge)
SEC_PAL = {k: (v[2], v[5]) for k, v in SEC_COL.items()}

# P22 (22 Dec 2026): what each big filter button contains - the small card a mouse resting on the button shows, the first line in its
# opened panel, the subtitle in the phone Filters sheet and the button's screen-reader description. The first four are Eduardo's words.
SEC_DESC = {
    "family": "Filter snakes by family, including Viperidae, Elapidae, Colubridae, Pythonidae and more.",
    "location": "Find snakes by country, region and geographic distribution.",
    "habitats": "Find snakes by where they live: rainforests, deserts, wetlands, mountains, coasts and more.",
    "traits": "Explore snakes by color, patterns, scales, horns, rattles and other physical characteristics.",
    "venom": "Filter by scientifically documented venomous and poisonous characteristics.",
    "danger": "Filter by risk to people, from generally low risk to medically significant venom.",
    "repro": "Filter by how snakes have their young: laying eggs or giving birth to live young.",
    "other": "Filter by how common or well known a snake is, new and extinct species, introduced or invasive snakes, and photos.",
    "cons": "Filter by IUCN Red List status, from Least Concern to Critically Endangered and Extinct.",
    "mine": "Show only snakes on your own lists: Following, Want to see, your sightings or species you have not seen yet.",
}


# ---------------------------------------------------------------- FC18 filter design tokens (18 Dec 2026)
# One set of tokens for every filter in SnakeList: the checklist's sections (#fsecs) and the other tools' filter chips reuse them.
#   default   = --fc-opt-*         (a cream pill, quiet ink)          muted    = --fc-f-rest (greyed: desaturated, never faded)
#   hover     = --fc-f-hover       (a little of its colour returns)    selected = the option's own natural colour, --fc-f-on (none)
#   focus     = --fc-focus ring    disabled = opacity .5 (the only faded state)
#   single-selected = a group whose options replace each other (Venomous / Non-venomous...) - the same look as selected
#   multi-selected  = several lit in one group (any of them) - the same look, the section badge says "N selected"
TOKENS = """html[data-sl-fstyle] {
  --fc-surface: #fbfcf8; --fc-pop: #fbfcf8; --fc-panel: #f3f5ee; --fc-ink: #1d2a22; --fc-ink-mut: #5a6659; --fc-line: #d8dfd2; --fc-focus: #2f5d43;
  --fc-accent: #355f45; --fc-accent-ink: #f8f7f0; --fc-tile: #edf1e7; --fc-tile-line: #d6dece; --fc-icon: #355f45; --fc-open: #eaf0e5;
  --fc-opt-bg: #f6f5ee; --fc-opt-line: #d9dccf; --fc-opt-ink: #3e4a40;
  --fc-chip-on-bg: #e3ebdf; --fc-chip-on-line: #a9bfa9; --fc-chip-on-ink: #1f3d2b;
  --fc-veil: rgba(16,20,17,.5); --fc-veil-on: rgba(10,14,11,.24); --fc-photo-edge: rgba(250,248,238,.95);
  --fc-ph-veil: rgba(240,244,235,.74); --fc-ph-ink: #1d2a22; --fc-ph-ink-mut: #4b5a4d; --fc-ph-line: #cfd8c9; --fc-ph-ring: #2f5d43;
  --fc-ph-rest: grayscale(.5); --fc-ph-hover: grayscale(.2);
  --fc-f-rest: saturate(.5); --fc-f-hover: saturate(.8); --fc-f-on: none; --fc-dur: .18s;
}
html[data-sl-theme="dark"][data-sl-fstyle] {
  --fc-surface: #17392a; --fc-pop: #245a40; --fc-panel: rgba(0,0,0,.2); --fc-ink: #eef4ef; --fc-ink-mut: #b6c4b9; --fc-line: #3b5446; --fc-focus: #b3cfba;
  --fc-accent: #b3cfba; --fc-accent-ink: #10241a; --fc-tile: #12301f; --fc-tile-line: #2d4a3a; --fc-icon: #b8d2bf; --fc-open: #1d4130;
  --fc-opt-bg: rgba(255,255,255,.07); --fc-opt-line: rgba(255,255,255,.2); --fc-opt-ink: #e8efe9;
  --fc-chip-on-bg: #24493a; --fc-chip-on-line: #4f7562; --fc-chip-on-ink: #e6efe8;
  --fc-veil: rgba(6,12,9,.56); --fc-veil-on: rgba(6,12,9,.3); --fc-photo-edge: rgba(240,244,236,.9);
  --fc-ph-veil: rgba(34,66,50,.72); --fc-ph-ink: #e8efe9; --fc-ph-ink-mut: #c3cfc6; --fc-ph-line: rgba(255,255,255,.14); --fc-ph-ring: #b3cfba;
}
@media (prefers-reduced-motion: reduce) { html[data-sl-fstyle] { --fc-dur: 0s; } }"""


def icon_url(markup):
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.75' "
           "stroke-linecap='round' stroke-linejoin='round'>%s</svg>" % markup.replace('"', "'"))
    return 'url("data:image/svg+xml,' + svg.replace("<", "%3C").replace(">", "%3E").replace("#", "%23") + '")'


def build_css():
    out = []
    w = out.append
    w("/* ==== v7.05 FILTER DESIGN B \"MODERN WILDLIFE\" (everyone's filter look since 13 Dec 2026) ====================\n"
      "   Generated by tools/filter_style_options.py (edit that, then run it). Every rule is scoped by html[data-sl-fstyle],\n"
      "   which sl-fstyle-early sets to \"b\" before anything is drawn.\n"
      "   !important is used on purpose: the older filter rules use :not(#id) chains for weight; these rules must win.\n"
      "   Selection = solid fill + weight (no tick, no extra ring after a click). ==== */")
    S = "html[data-sl-fstyle]"
    D = 'html[data-sl-theme="dark"][data-sl-fstyle]'
    # ---- palette custom properties
    for o, pal in PAL.items():
        w("html[data-sl-fstyle=\"%s\"] { %s }" % (o, " ".join("--hl-%s:%s; --hd-%s:%s;" % (k, l, k, d) for k, (l, d) in pal.items())))
    # ---- mapping chip -> hue
    P = 'html[data-sl-fstyle="b"]'
    for sel, h in MAP:
        w("%s #fsecs %s { --vl: var(--hl-%s); --vd: var(--hd-%s); }" % (P, sel, h, h))
    for h, fams in FAM.items():
        w("%s #fsecs :is(%s) { --vl: var(--hl-%s); --vd: var(--hd-%s); }" % (
            P, ", ".join('.family-row .chip[data-family="%s"]' % f for f in fams), h, h))
    groups = {}
    for hid, h in HAB.items():
        groups.setdefault(h, []).append(hid)
    for h, ids in groups.items():
        sels = ", ".join('.chip[data-habitat="%d"], .chip[data-of="%d"]' % (x, x) for x in ids)
        w("%s #habitat-chips :is(%s) { --vl: var(--hl-%s); --vd: var(--hd-%s); }" % (P, sels, h, h))
    for sec, (l, d) in SEC_PAL.items():  # P18: calm section colours (SEC_HUE was the vivid chip palette)
        w('%s #fsecs .fsec[data-sec="%s"] { --sl: %s; --sd: %s; }' % (P, sec, l, d))
    # P21: each big button's own light colour (bg, border, icon + dot), light and dark
    for sec, c in SEC_COL.items():
        w('%s #fsecs .fsec[data-sec="%s"] { --b-bg-l: %s; --b-ln-l: %s; --b-ac-l: %s; --b-bg-d: %s; --b-ln-d: %s; --b-ac-d: %s; }' % ((S, sec) + c))
    w("%s #fsecs .fsec { --bbg: var(--b-bg-l, #e5f2e5); --bln: var(--b-ln-l, #afcab2); --bac: var(--b-ac-l, #436549); --bink: #1d2a22; }" % S)
    w("%s #fsecs .fsec { --bbg: var(--b-bg-d, #517457); --bln: var(--b-ln-d, #789e7f); --bac: var(--b-ac-d, #b2d7b9); --bink: #f7faf5; }" % D)
    for code, (l, d) in CONS.items():
        w('%s #fsecs .chip[data-cons="%s"] { --vl: %s; --vd: %s; }' % (S, code, l, d))
    # ---- mode switch: --v is the hue for this theme, --on the text on a solid fill
    w(TOKENS)
    w("%s #fsecs { --fs-surf: var(--fc-surface); --fs-ink: var(--fc-ink); --fs-mut: var(--fc-ink-mut); --fs-line: var(--fc-line); --fs-panel: var(--fc-panel); --fs-focus: var(--fc-focus); }" % S)
    w("%s #fsecs .chip, %s #fsecs .fsec { --v: var(--vl, #4a6b59); --s: var(--sl, #4a6b59); --on: #ffffff; }" % (S, S))
    w("%s #fsecs .chip, %s #fsecs .fsec { --v: var(--vd, #b0cdb9); --s: var(--sd, #b0cdb9); --on: #0d1711; }" % (D, D))

    # ---- button anatomy
    C = "%s #fsecs .chip" % S
    w("""%(C)s { display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 6px !important;
  min-height: 36px !important; height: auto !important; padding: 0 13px !important; margin: 0 !important; box-sizing: border-box !important;
  font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif !important; font-size: 13.5px !important; font-weight: 550 !important;
  line-height: 1.2 !important; letter-spacing: .003em !important; text-shadow: none !important; vertical-align: middle !important;
  border-width: 1px !important; border-style: solid !important; opacity: 1 !important; transform: none !important;
  filter: none !important;
  transition: background-color var(--fc-dur) ease, border-color var(--fc-dur) ease, color var(--fc-dur) ease, box-shadow var(--fc-dur) ease, filter var(--fc-dur) ease !important;
  cursor: pointer; -webkit-tap-highlight-color: transparent; }
%(C)s .chip-n { font-family: inherit !important; font-variant-numeric: tabular-nums; font-size: 11.5px !important; font-weight: 500 !important;
  letter-spacing: 0 !important; opacity: 1 !important; margin: 0 0 0 1px !important; line-height: 1 !important; }
%(C)s .chip-label { line-height: inherit !important; }
%(C)s::before { content: none !important; }
%(C)s::after { display: none; }
/* FC18: muted at rest = a text option's dot or pattern preview is greyed (its pill is already quiet cream); picked = the natural
   colours; the same weight in both states, so nothing changes size */
%(C)s:not(.active)::before { filter: var(--fc-f-rest); transition: filter var(--fc-dur) ease; }
@media (hover: hover) { %(C)s:not(.active):hover::before { filter: var(--fc-f-hover); } }
%(S)s #fsecs .chip:is(#chip-dg-low, #chip-dg-injury, #chip-dg-medical, #chip-dg-unknown), %(S)s #fsecs .chip:is(#chip-dg-low, #chip-dg-injury, #chip-dg-medical, #chip-dg-unknown).active { font-weight: 620 !important; } /* v7.06 pages2: picked = colour fill + border only, the same weight, so the button never changes size */
%(C)s:focus { outline: none !important; }
%(C)s:focus-visible { outline: 2px solid var(--fc-focus) !important; outline-offset: 2px !important; filter: none !important; }
%(C)s.sl-chip-zero:not(.active), %(C)s.nf-wait:not(.active), %(C)s[aria-disabled="true"] { opacity: .5 !important; } /* disabled: faded, the only faded state */
%(S)s #fsecs .chip-row { gap: 8px !important; align-items: center; }
""" % {"C": C, "S": S})
    # dots: colour characteristics + IUCN keep their real colour
    w("""%(C)s:is([data-cons], .trait-chip[data-trait="black"], .trait-chip[data-trait="green"], .trait-chip[data-trait="red"])::before {
  content: "" !important; width: 9px; height: 9px; border-radius: 50%%; flex: none; margin: 0 !important; background: var(--dot, var(--cc, var(--v)));
  box-shadow: 0 0 0 1.5px rgba(255,255,255,.85); }
%(D)s #fsecs .chip:is([data-cons], .trait-chip[data-trait="black"], .trait-chip[data-trait="green"], .trait-chip[data-trait="red"])::before { box-shadow: 0 0 0 1.5px rgba(0,0,0,.45); }
%(S)s #fsecs .trait-chip[data-trait="black"] { --dot: #1c1c1c; }
/* FC18: a colour characteristic, picked, is filled with that real colour (both themes, cream text) */
%(S)s #fsecs .trait-chip[data-trait="black"] { --v: #2c2f2b !important; --on: #f6f4ec !important; }
%(S)s #fsecs .trait-chip:is([data-trait="black"], [data-trait="green"], [data-trait="red"]) { --vt: var(--fc-opt-ink); } /* P21: readable at rest at night too */
%(S)s #fsecs .trait-chip[data-trait="green"] { --v: #3d7a46 !important; --on: #f6f4ec !important; }
%(S)s #fsecs .trait-chip[data-trait="red"] { --v: #a63b2d !important; --on: #f6f4ec !important; }
%(S)s #fsecs .trait-chip:is([data-trait="brown"], [data-trait="grey"], [data-trait="yellow"], [data-trait="orange"], [data-trait="blue"], [data-trait="white"], [data-trait="purple"])::before {
  content: "" !important; width: 9px; height: 9px; border-radius: 50%%; flex: none; margin: 0 !important; background: var(--dot); box-shadow: 0 0 0 1.5px rgba(255,255,255,.85); }
%(S)s #fsecs .trait-chip[data-trait="brown"] { --dot: #7a5534; } %(S)s #fsecs .trait-chip[data-trait="grey"] { --dot: #8a8d88; }
%(S)s #fsecs .trait-chip[data-trait="yellow"] { --dot: #d4b23c; } %(S)s #fsecs .trait-chip[data-trait="orange"] { --dot: #c9722e; }
%(S)s #fsecs .trait-chip[data-trait="blue"] { --dot: #3f6f9e; } %(S)s #fsecs .trait-chip[data-trait="white"] { --dot: #f2f0e8; } %(S)s #fsecs .trait-chip[data-trait="purple"] { --dot: #7a4f86; }
/* FC18: a pattern characteristic shows a small preview of the real pattern (greyed at rest, its natural browns when picked) */
%(S)s #fsecs .trait-chip:is([data-trait="striped"], [data-trait="banded"], [data-trait="spotted"], [data-trait="blotched"], [data-trait="checkered"], [data-trait="zigzag"])::before {
  content: "" !important; width: 18px; height: 12px; border-radius: 4px; flex: none; margin: 0 !important; box-shadow: 0 0 0 1px rgba(0,0,0,.18); background: var(--pat); }
%(S)s #fsecs .trait-chip[data-trait="striped"] { --pat: repeating-linear-gradient(0deg, #5b4a2e 0 2px, #d8c79c 2px 4px); }
%(S)s #fsecs .trait-chip[data-trait="banded"] { --pat: repeating-linear-gradient(90deg, #2f2a22 0 3px, #d9c9a0 3px 6px); }
%(S)s #fsecs .trait-chip[data-trait="spotted"] { --pat: radial-gradient(circle at 3px 3px, #3b3125 1.6px, transparent 2px) 0 0 / 6px 6px, #cdbb8e; }
%(S)s #fsecs .trait-chip[data-trait="blotched"] { --pat: radial-gradient(ellipse 4px 3px at 4px 6px, #4d3b25 90%%, transparent) 0 0 / 9px 12px, #c9b588; }
%(S)s #fsecs .trait-chip[data-trait="checkered"] { --pat: repeating-conic-gradient(#3a3226 0 25%%, #d6c59a 0 50%%) 0 0 / 6px 6px; }
%(S)s #fsecs .trait-chip[data-trait="zigzag"] { --pat: linear-gradient(135deg, #cdbb8e 25%%, transparent 25%%) -3px 0 / 6px 6px, linear-gradient(225deg, #cdbb8e 25%%, transparent 25%%) -3px 0 / 6px 6px, #3d3328; }
%(D)s #fsecs .trait-chip[data-trait="black"] { --dot: #0a0a0a; }
%(S)s #fsecs .trait-chip[data-trait="green"] { --dot: #2f9a4c; }
%(S)s #fsecs .trait-chip[data-trait="red"] { --dot: #cf3a2c; }
%(D)s #fsecs .chip[data-cons="EX"] { --cc: #0a0a0a; }
%(D)s #fsecs .chip[data-cons="EW"] { --cc: #a0558a; }
""" % {"C": C, "S": S, "D": D})

    # ---- photo buttons (types, continents, photo families, habitats). FC18: NO colour wash over the photo any more.
    # At rest the photo is greyed (desaturated) under a neutral veil; picked, the real photo comes back in its own colours with a
    # lighter neutral veil and a cream edge (the same 1px border, the same weight - nothing moves).
    PH = ":is(#type-chips .chip[data-type], #continent-chips .chip[data-continent], .family-row .chip.fam-photo, #habitat-chips .chip.hab-chip[data-habitat])"
    # Lead review (18 Dec): picked vs unpicked must be obvious at a glance. Unpicked = a nearly grey photo under a soft light sage
    # veil with dark ink (dark veil + light ink at night); picked = the full natural photo, only a neutral darkening for the white
    # words, and a calm ring drawn INSIDE the box (2px forest / sage + a thin cream edge) - inset shadows, so the box never changes.
    w("""%(S)s #fsecs %(PH)s { font-weight: 600 !important; position: relative; overflow: hidden; border-color: var(--fc-ph-line) !important;
  color: var(--fc-ph-ink) !important; text-shadow: none !important; box-shadow: inset 0 0 0 300px var(--fc-ph-veil) !important; }
%(S)s #fsecs %(PH)s .chip-n { color: var(--fc-ph-ink-mut) !important; text-shadow: none !important; }
%(S)s #fsecs %(PH)s .chip-pic-btn { color: inherit !important; }
%(S)s #fsecs %(PH)s:not(.active) { filter: var(--fc-ph-rest) !important; }
@media (hover: hover) { %(S)s #fsecs %(PH)s:not(.active):hover { filter: var(--fc-ph-hover) !important; border-color: var(--fc-ph-ring) !important; } }
%(S)s #fsecs %(PH)s.active { filter: none !important; color: #fff !important; text-shadow: 0 1px 2px rgba(0,0,0,.7), 0 0 6px rgba(0,0,0,.35) !important;
  border-color: var(--fc-ph-ring) !important;
  box-shadow: inset 0 0 0 1px var(--fc-ph-ring), inset 0 0 0 2.5px var(--fc-photo-edge), inset 0 0 0 300px var(--fc-veil-on) !important; }
%(S)s #fsecs %(PH)s.active .chip-n { color: rgba(255,255,255,.92) !important; text-shadow: inherit !important; }
""" % {"S": S, "PH": PH})

    NP = ":not(#type-chips .chip):not(#continent-chips .chip):not(.fam-photo):not(.hab-chip[data-habitat])"  # text buttons (not photo buttons)
    # ---- text options. FC18: at rest a cream pill with quiet ink (a hint of its own colour) and greyed by --fc-f-rest; picked =
    # filled with its natural colour (--v), cream text, no glow. One weight in both states.
    B = 'html[data-sl-fstyle="b"] #fsecs .chip'
    w("""%(B)s { border-radius: 999px !important; }
%(B)s%(NP)s { background: var(--fc-opt-bg) !important; border-color: var(--fc-opt-line) !important;
  color: color-mix(in srgb, var(--vt, var(--v)) 45%%, var(--fc-opt-ink)) !important; box-shadow: none !important; }
%(B)s%(NP)s .chip-n { color: var(--fc-ink-mut) !important; }
@media (hover: hover) { %(B)s%(NP)s:not(.active):hover { border-color: color-mix(in srgb, var(--v) 45%%, var(--fc-opt-line)) !important; } }
%(B)s%(NP)s.active { background: var(--v) !important; border-color: var(--v) !important; color: var(--on) !important; box-shadow: none !important; }
%(B)s%(NP)s.active .chip-n { color: var(--on) !important; opacity: .85 !important; }
@media (hover: hover) { %(B)s%(NP)s.active:hover { background: color-mix(in srgb, var(--v) 90%%, var(--fc-ink)) !important; } }
""" % {"B": B, "NP": NP})

    # dark: the count on a picked button follows the button's text (the dark rules above are heavier)
    w("%s #fsecs .chip.active .chip-n { color: var(--on) !important; opacity: 1 !important; }" % ('html[data-sl-theme="dark"][data-sl-fstyle] body'))
    w("html[data-sl-fstyle] body #fsecs .chip.active .chip-n { color: var(--on) !important; opacity: 1 !important; }")
    # conservation picked = the IUCN colour itself (map / species pages)
    w("""%(S)s #fsecs .chip[data-cons].active { background: var(--v) !important; border-color: var(--v) !important; color: var(--on) !important; }
%(S)s #fsecs .chip[data-cons].active::before { background: currentColor !important; box-shadow: none !important; opacity: .9; }
%(S)s #fsecs .trait-chip.active::before { box-shadow: 0 0 0 1.5px rgba(246,244,236,.9) !important; }
%(S)s #fsecs .trait-chip.active:is([data-trait="black"], [data-trait="green"], [data-trait="red"])::before { background: var(--on) !important; }
%(S)s #fsecs .trait-chip:not(.active):is([data-trait="black"], [data-trait="green"], [data-trait="red"]) { color: var(--fc-opt-ink) !important; }
html[data-sl-theme="dark"][data-sl-fstyle] #fsecs .trait-chip.active:is([data-trait="black"], [data-trait="green"], [data-trait="red"]) { border-color: rgba(246,244,236,.75) !important; }""" % {"S": S})

    # ---- shared panel layout: section headings with an icon tile, group headings, quieter notes
    w("""%(S)s #fsecs .fsec > summary { gap: 10px; }
%(S)s #fsecs .fsec > summary::before { content: ""; width: 26px; height: 26px; flex: none; border-radius: 8px;
  background: color-mix(in srgb, var(--s) 14%%, var(--fs-surf)) var(--fs-ico-bg, none); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--s) 22%%, transparent); order: -1; position: relative; }
%(S)s #fsecs .fsec > summary .fsec-t { position: relative; }
%(S)s #fsecs .fsec > summary .fsec-t::before { content: ""; position: absolute; left: -31px; top: 50%%; width: 16px; height: 16px; margin-top: -8px;
  background: var(--s); -webkit-mask: var(--fs-ico) center / contain no-repeat; mask: var(--fs-ico) center / contain no-repeat; }
%(S)s #fsecs .fsec > summary .fsec-n:not([hidden]) { display: inline-flex !important; align-items: center; min-height: 20px; padding: 0 8px; border-radius: 999px;
  background: var(--s) !important; color: var(--on) !important; font: 700 11.5px/1 Inter, system-ui, sans-serif !important; letter-spacing: 0; border: 0 !important; }
%(S)s #fsecs .slx-grp { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-right: 14px; }
%(S)s #fsecs .slx-g, %(S)s #fsecs .trait-hint, %(S)s #fsecs .filter-label { font: 700 11px/1.2 Inter, system-ui, sans-serif !important; letter-spacing: .07em !important;
  text-transform: uppercase !important; color: var(--fs-mut) !important; margin: 0 !important; }
%(S)s #fsecs .filter-label { margin: 4px 0 8px !important; }
%(S)s #fsecs .slx-g { flex: none; padding-right: 2px; }
%(S)s #fsecs .slx-hg { flex: 0 0 100%%; margin: 6px 0 -2px !important; }
%(S)s #fsecs .slx-hg:first-child { margin-top: 0 !important; }
%(S)s #fsecs .fsec:has(.sl-fq-hide) :is(.slx-g, .slx-hg) { display: none !important; }
%(S)s #fsecs .nf-help, %(S)s #fsecs .sl-fnote { font-size: 12.5px !important; line-height: 1.5 !important; color: var(--fs-mut) !important;
  background: var(--fs-panel); border: 1px solid var(--fs-line); border-radius: 10px; padding: 10px 12px !important; max-width: 62em; margin-top: 12px !important; }
%(S)s #fsecs .nf-help b { color: var(--fs-ink); }
%(S)s #fsecs .see-all-btn { min-height: 34px; border-radius: 10px !important; font: 600 12.5px/1 Inter, system-ui, sans-serif !important; display: inline-flex !important; align-items: center !important; }
@media (min-width: 901px) {
  %(S)s #fsecs .slx-grp { padding: 4px 0; margin-right: 26px; }
}
""" % {"S": S})
    w("""%(S)s #fsecs .ml-tools button { min-height: 34px !important; padding: 0 12px !important; border-radius: 10px !important; display: inline-flex !important; align-items: center !important;
  font: 600 12.5px/1.1 Inter, system-ui, sans-serif !important; background: var(--fs-surf) !important; color: var(--fs-ink) !important;
  border: 1px solid color-mix(in srgb, var(--s) 35%%, var(--fs-surf)) !important; box-shadow: none !important; }
%(S)s #fsecs .ml-tools button[aria-pressed="true"] { background: color-mix(in srgb, var(--s) 14%%, var(--fs-surf)) !important; border-color: color-mix(in srgb, var(--s) 55%%, var(--fs-surf)) !important; }
%(S)s #fsecs .ml-tools button:focus-visible { outline: 2.5px solid var(--fs-focus) !important; outline-offset: 2px !important; }
""" % {"S": S})
    for sec, path in SEC_ICON.items():
        w('%s #fsecs .fsec[data-sec="%s"] { --fs-ico: %s; }' % (S, sec, icon_url(path)))

    # ---- phones / tablets (the Filters sheet): 40px+ targets, photo buttons in a tidy 2-column grid, groups stacked
    w("""@media (max-width: 900px) {
  %(S)s.sl-fs-mode #fsecs .chip { min-height: 40px !important; font-size: 14px !important; }
  %(S)s.sl-fs-mode #fsecs .chip-row { gap: 8px !important; }
  %(S)s.sl-fs-mode #fsecs .slx-grp { display: flex; width: 100%%; margin: 0 0 10px; }
  %(S)s.sl-fs-mode #fsecs .slx-g { flex: 0 0 100%%; margin-bottom: -2px !important; }
  %(S)s.sl-fs-mode #fsecs :is(#type-chips, #continent-chips, #habitat-chips .hab-sec > .chip-row) { display: grid !important; grid-template-columns: 1fr 1fr; gap: 8px !important; }
  %(S)s.sl-fs-mode #fsecs :is(#type-chips, #continent-chips, #habitat-chips .hab-sec > .chip-row) > .chip { width: 100%% !important; max-width: none !important; min-width: 0 !important; justify-content: flex-start !important; text-align: left; min-height: 46px !important; border-radius: 12px !important; padding: 0 12px !important; }
  %(S)s.sl-fs-mode #fsecs :is(#type-chips, #continent-chips, #habitat-chips .hab-sec > .chip-row) > .chip .chip-n { margin-left: auto !important; }
  %(S)s.sl-fs-mode #fsecs #habitat-chips .hab-sec > .chip-row > .slx-hg { grid-column: 1 / -1; }
  %(S)s.sl-fs-mode #fsecs .fsec > summary { min-height: 56px; }
  %(S)s.sl-fs-mode #fsecs .fsec[open] > summary { color: var(--fs-ink); }
  %(S)s.sl-fs-mode #fsecs .fsec[open] > .fsec-body { background: color-mix(in srgb, var(--s) 5%%, transparent); border-radius: 14px; padding: 12px !important; margin-bottom: 10px; }
  %(S)s.sl-fs-mode #fsecs .chip-pic-btn { display: none !important; }
  %(S)s.sl-fs-mode #fsecs #habitat-chips .hab-sec > .chip-row > .chip { font-size: 13px !important; padding: 0 10px !important; gap: 4px !important; line-height: 1.15 !important; }
}
@media (max-width: 360px) {
  %(S)s.sl-fs-mode #fsecs :is(#type-chips, #continent-chips, #habitat-chips .hab-sec > .chip-row) > .chip { font-size: 13px !important; padding: 0 10px !important; }
}
""" % {"S": S})
    # active-filter pills above the list + the Filters button badge: one calm accent, consistent with the options
    w("""%(S)s .fbar-pill { border-radius: 10px !important; min-height: 34px !important; background: var(--fs-pill-bg, #e3efe6) !important; border: 1px solid var(--fs-pill-line, #9cc5aa) !important;
  color: var(--fs-pill-ink, #14432b) !important; font-weight: 650 !important; }
html[data-sl-fstyle="b"] .fbar-pill { border-radius: 999px !important; --fs-pill-bg: var(--fc-chip-on-bg); --fs-pill-line: var(--fc-chip-on-line); --fs-pill-ink: var(--fc-chip-on-ink); }
/* FC18: one picked filter = one pill with an x - its x is the remove target (sage, like the rest of the filters) */
html[data-sl-fstyle] .fbar-pill i { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%%; margin-right: -4px; opacity: 1 !important; font-size: 14px !important; color: var(--fc-ink-mut); }
@media (hover: hover) { html[data-sl-fstyle] .fbar-pill:hover i { background: color-mix(in srgb, var(--fc-ink) 10%%, transparent); color: var(--fc-ink); } }
html[data-sl-fstyle] .fbar-pill:focus-visible { outline: 2px solid var(--fc-focus) !important; outline-offset: 2px; }
""" % {"S": S})
    out.append(P17_CSS % {"S": S, "D": D})
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- P17 (16 Dec 2026, docs/quality/filters-p17.md)
# The big filter buttons: tinted in their own colour with a solid icon tile, the open one filled (same size, same weight -
# no tick, no extra border), a short fade when a panel opens, the hover preview (#sl-fprev; P21: replaced by the drop-down panel), the management row
# (#sl-fmgmt: Show all sections / Hide all sections, Clear all filters) and, in the phone Filters sheet, one line under each
# section name saying what is inside.
P17_CSS = """/* ==== P17 big filter buttons (P18, 18 Dec 2026: calm palette - docs/quality/filters2-p18.md) ==== */
/* P18: Eduardo: "STOP USING NEON-LOOKING COLORS FOR THESE BUTTONS... Do not use a huge fluorescent icon background."
   At rest a big button is the plain filter surface with a hairline; its colour lives in a soft tinted tile holding a deep line
   icon (pastel line icon at night). Hover warms the border; open = a calm tint of its colour + a coloured border (same size,
   same weight, no tick); a section with filters on keeps a coloured border + its quiet "N selected" badge. */
/* FC18 (18 Dec 2026): Eduardo: "CLASSIC, BASIC, NATURAL, ELEGANT AND PROFESSIONAL". All ten big buttons are one family now:
   the filter surface with a neutral hairline, a small cream/sage tile (never brighter than the button) with a forest line icon
   (sage at night). Hover = a forest hairline; open = a soft sage fill + forest hairline; filters on = forest hairline + badge.
   Same size and weight in every state, no tick, no glow, no extra border. */
/* P21 (21 Dec 2026, docs/quality/filters-p21.md): Eduardo: "THE BIG FILTER BUTTONS ARE STILL TOO DARK... lighter, fresher, more elegant,
   and unmistakably SnakeList". Each big button wears its own light natural colour (SEC_COL: forest green, emerald, olive, mint,
   sage, moss gold, fern, sage grey, leaf, seafoam - one lightness, different hues): a clean tinted fill, a hairline of the same hue,
   a simple line icon and a small dot of its colour beside the label. By day the fills sit just above the page's sage; at night
   they are mid greens LIGHTER than the page (they used to be #17392a, darker than the page). Hover = the hairline deepens and a
   soft shadow (no brighter cover); open = (P22) its panel in the page under the rows, a copy of the button kept selected in the row. Same size and
   weight in every state, no tick, no glow, no extra border. */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) { background: var(--bbg) !important; border: 1px solid var(--bln) !important;
  box-shadow: 0 1px 2px rgba(22,60,38,.07) !important; transition: border-color .18s ease, box-shadow .18s ease, background-color .18s ease; }
html[data-sl-theme="dark"][data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) { box-shadow: 0 1px 3px rgba(0,0,0,.18) !important; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary { color: var(--bink) !important; gap: 9px !important; padding: 0 12px 0 14px !important;
  font: 600 14px/1 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif !important; letter-spacing: .005em; }
@media (hover: hover) { html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:not([open]):not(.sl-fghost):hover {
  border-color: color-mix(in srgb, var(--bac) 60%%, var(--bln)) !important; box-shadow: 0 3px 10px -3px rgba(22,60,38,.22) !important; } }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:not([open]):not(.sl-fghost):has(> summary > .fsec-n:not([hidden])) { border-color: color-mix(in srgb, var(--bac) 70%%, var(--bln)) !important; }
/* open: the hairline takes the button's own deep colour (the same 1px), the arrow turns; the panel hangs right under it */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec.sl-fghost { border-color: var(--bac) !important; box-shadow: 0 3px 10px -3px rgba(22,60,38,.22) !important; }
html[data-sl-fstyle] #fsecs > .fsec.sl-fghost > summary { font-weight: 600 !important; }
/* keyboard focus: a ring in the button's own colour that follows the pill (it was a square light-green box) - never after a mouse click */
/* P23: Eduardo asked for "modest rounded corners" - a 12px rounded rectangle instead of the full pill */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary { border-radius: 12px !important; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec > summary:focus { outline: none !important; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec > summary:focus-visible { outline: 2px solid var(--bac) !important; outline-offset: 3px !important; }
/* the icon (a simple line drawing in the button's deep colour - pastel at night) and the small dot beside the label */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec > summary::before { width: 18px !important; height: 18px !important; border-radius: 0 !important; box-shadow: none !important;
  background: var(--bac) !important; -webkit-mask: var(--fs-ico) center / contain no-repeat; mask: var(--fs-ico) center / contain no-repeat; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary .fsec-t { display: inline-flex; align-items: center; gap: 7px; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary .fsec-t::before { position: static !important; flex: none; width: 6px !important; height: 6px !important;
  margin: 0 !important; border-radius: 50%%; background: var(--bac) !important; -webkit-mask: none !important; mask: none !important; opacity: .7; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec[open]:not(.sl-fghost) > summary .fsec-t::before { display: none; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec > summary .fsec-arrow { color: color-mix(in srgb, var(--bac) 55%%, var(--bink)) !important; opacity: .85; transition: transform .2s ease; }
/* phones / tablets (the Filters sheet): the section's tile takes the same light colour as its button, the icon its deep colour */
%(S)s #fsecs .fsec > summary::before { width: 30px; height: 30px; border-radius: 8px; background: var(--bbg) !important; box-shadow: inset 0 0 0 1px var(--bln) !important; }
%(S)s #fsecs .fsec > summary .fsec-t::before { left: -34px; width: 18px; height: 18px; margin-top: -9px; background: var(--bac) !important; }
%(S)s #fsecs .fsec > summary .fsec-n:not([hidden]) { background: var(--bac) !important; color: #fff !important; box-shadow: none !important; }
%(D)s #fsecs .fsec > summary .fsec-n:not([hidden]) { color: #10241a !important; }
/* P21 phones / small tablets (the Filters sheet): each section is a light button of its own colour too (was a plain list row), and the
   open one becomes a clean panel of the filter surface with its colour as the edge */
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec { background: var(--bbg) !important; border: 1px solid var(--bln) !important; border-radius: 14px !important;
  margin: 0 0 8px !important; overflow: hidden; transition: background-color .18s ease, border-color .18s ease; }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec > summary { padding: 0 12px !important; min-height: 60px; color: var(--bink); }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec > summary .fsec-t[data-sub]::after { color: color-mix(in srgb, var(--bink) 72%%, var(--bbg)) !important; }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec > summary .fsec-arrow { color: var(--bac); opacity: .9; }
html[data-sl-fstyle].sl-fs-mode #fsecs .fsec > summary::before { background: rgba(255,255,255,.62) !important; }
html[data-sl-theme="dark"][data-sl-fstyle].sl-fs-mode #fsecs .fsec > summary::before { background: rgba(255,255,255,.1) !important; }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec[open] { background: var(--fc-pop) !important; border-color: var(--bac) !important; }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec[open] > summary { background: var(--bbg); border-bottom: 1px solid var(--bln) !important; }
html[data-sl-fstyle].sl-fs-mode .sl-root #sl-fsheet #fsecs > .fsec[open] > .fsec-body { background: transparent !important; margin: 0 !important; padding: 12px !important; }
/* FC18: on the desktop row the "N selected" count is a small badge on the icon's corner - it never widens the button, so picking the
   first filter of a section never pushes the buttons after it sideways (screen readers still hear "N selected") */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary { position: relative; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary .fsec-n:not([hidden]) { position: absolute !important; left: 24px; top: -7px;
  min-width: 18px; min-height: 18px !important; height: 18px; padding: 0 5px !important; box-sizing: border-box; justify-content: center; margin: 0 !important;
  font-size: 0 !important; line-height: 0 !important; box-shadow: 0 0 0 1.5px var(--bbg) !important; pointer-events: none; z-index: 1; }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:is(:not([open]), .sl-fghost) > summary .fsec-n:not([hidden])::after { content: attr(data-n); font: 700 11px/1 Inter, system-ui, sans-serif; }
/* P22 (22 Dec 2026, docs/quality/design-p22.md): Eduardo: "I do NOT want the entire filter panel opening on hover. ON HOVER, SHOW A
   SMALL DESCRIPTION OF WHAT THE CATEGORY CONTAINS." The P21 drop-down (a panel hanging over the list on hover) is gone: a click
   opens the section's panel in the page under the rows of buttons again (as in v7.14), and a mouse resting on a big button shows
   a small description card (#sl-fdesc) right under it. The card is fixed-position (no layout shift) and never takes a click
   (pointer-events: none). The same words are the first line inside the opened panel and the section's subtitle in the phone
   Filters sheet (touch screens have no hover), and every button points at them with aria-describedby. */
#sl-fdesc { position: fixed; z-index: 2147483000; left: 0; top: 0; box-sizing: border-box; width: max-content; max-width: min(300px, calc(100vw - 16px));
  padding: 9px 13px 10px; border-radius: 10px; background: var(--fc-pop, #fbfcf8); color: var(--fc-ink, #1d2a22);
  border: 1px solid var(--fd-line, #d8dfd2); box-shadow: 0 10px 26px -12px rgba(15,40,25,.34), 0 2px 6px rgba(15,40,25,.07);
  font: 500 13px/1.42 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; letter-spacing: 0; text-align: left;
  pointer-events: none; opacity: 0; visibility: hidden; transform: translateY(-3px); transition: opacity .14s ease, transform .14s ease, visibility 0s linear .14s; }
#sl-fdesc.on { opacity: 1; visibility: visible; transform: none; transition: opacity .14s ease, transform .14s ease, visibility 0s; }
#sl-fdesc.up { transform: translateY(3px); } #sl-fdesc.up.on { transform: none; }
#sl-fdesc b { display: block; margin: 0 0 2px; font-weight: 650; font-size: 13px; color: var(--fc-ink, #1d2a22); }
#sl-fdesc span { color: var(--fc-ink-mut, #5a6659); }
/* (a small pointer towards the button, in the card's own surface and hairline) */
#sl-fdesc::before { content: ""; position: absolute; top: -6px; left: var(--fd-ax, 24px); width: 10px; height: 10px; margin-left: -5px; background: inherit;
  border: inherit; border-right: 0; border-bottom: 0; transform: rotate(45deg); border-radius: 2px 0 0 0; }
#sl-fdesc.up::before { top: auto; bottom: -6px; transform: rotate(225deg); }
html[data-sl-theme="dark"] #sl-fdesc { box-shadow: 0 12px 28px -12px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.2); }
@media (prefers-reduced-motion: reduce) { #sl-fdesc, #sl-fdesc.on { transition: none; transform: none; } }
/* the description as the first line inside an opened panel (desktop row and tablets; the phone sheet shows it as the subtitle) */
#fsecs .sl-fdesc-in { margin: 0 0 12px; font: 500 13px/1.45 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fs-mut, #5a6659); max-width: 70ch; }
html.sl-fs-mode #fsecs .sl-fdesc-in { display: none; }
/* the live count + Done at the foot of a single opened panel */
#fsecs .sl-fd-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 14px 0 0; padding: 10px 0 0;
  border-top: 1px solid var(--fs-line, #d8dfd2); font: 600 13px/1.3 Inter, system-ui, sans-serif; color: var(--fs-mut, #5a6659); }
#fsecs .sl-fd-foot b { color: var(--fs-ink, #1d2a22); font-weight: 650; }
#fsecs .sl-fd-foot button { min-height: 34px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--bln); background: var(--bbg); color: var(--bink);
  font: 600 13px/1 Inter, system-ui, sans-serif; cursor: pointer; display: inline-flex; align-items: center; }
@media (hover: hover) { #fsecs .sl-fd-foot button:hover { border-color: var(--bac); } }
#fsecs .sl-fd-foot button:focus { outline: none; }
#fsecs .sl-fd-foot button:focus-visible { outline: 2px solid var(--fc-focus); outline-offset: 2px; }
html.sl-fs-mode #fsecs .sl-fd-foot { display: none; }
@keyframes slFp17In { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec[open]:not(.sl-fghost) { animation: slFp17In .2s cubic-bezier(.2,.7,.3,1) backwards; }
  html[data-sl-fstyle].sl-fs-mode #fsecs > .fsec[open] > .fsec-body { animation: slFp17In .18s ease-out backwards; }
}
/* the management row: small and quiet, above the big buttons */
html[data-sl-fstyle] #fsecs > .sl-fmgmt { flex: 0 0 100%%; order: -5; display: flex; align-items: center; gap: 2px; margin: 0 0 2px -10px; min-height: 30px; }
html[data-sl-fstyle] #fsecs > .sl-fmgmt button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 30px; padding: 0 10px; margin: 0;
  border: 0; border-radius: 8px; background: transparent; color: var(--fs-mut); font: 600 12.5px/1 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  cursor: pointer; box-shadow: none; -webkit-tap-highlight-color: transparent; transition: background-color .15s ease, color .15s ease; }
html[data-sl-fstyle] #fsecs > .sl-fmgmt button svg { width: 15px; height: 15px; flex: none; }
@media (hover: hover) { html[data-sl-fstyle] #fsecs > .sl-fmgmt button:not(:disabled):hover { background: color-mix(in srgb, var(--fs-ink) 7%%, transparent); color: var(--fs-ink); } }
html[data-sl-fstyle] #fsecs > .sl-fmgmt button:disabled { opacity: .45; cursor: default; }
html[data-sl-fstyle] #fsecs > .sl-fmgmt button:focus { outline: none; }
html[data-sl-fstyle] #fsecs > .sl-fmgmt button:focus-visible { outline: 2.5px solid var(--fs-focus); outline-offset: 1px; }
html[data-sl-fstyle] #fsecs > .sl-fmgmt .sl-fm-sep { width: 1px; height: 14px; background: var(--fs-line); margin: 0 4px; }
/* (Clear all filters is in the row now, so the bar of picked filters keeps only its pills; the phone sheet keeps its own Clear all) */
html[data-sl-fstyle]:not(.sl-fs-mode) #fbar.sl-fp17 #fbar-reset { display: none !important; }
html[data-sl-fstyle].sl-fs-mode #fsecs > .sl-fmgmt { margin: 0 0 4px -6px; }
html[data-sl-fstyle].sl-fs-mode #fsecs > .sl-fmgmt :is(#sl-fm-clear, .sl-fm-sep) { display: none; }
/* phones (the Filters sheet): what each section holds, in one quiet line under its name (there is no hover on a touch screen) */
html[data-sl-fstyle].sl-fs-mode #fsecs .fsec > summary .fsec-t { flex: 1 1 0; min-width: 0; }
/* (P22: the subtitle is the section's short description - the same words as the desktop hover card - on up to two lines) */
html[data-sl-fstyle].sl-fs-mode #fsecs .fsec > summary .fsec-t[data-sub]::after { content: attr(data-sub); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  margin-top: 2px; overflow: hidden; white-space: normal; font: 500 12.5px/1.3 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fs-mut); letter-spacing: 0; }
"""


EARLY = r"""<script id="sl-fstyle-early">
// v7.05: Eduardo chose filter design B "Modern Wildlife" (13 Dec 2026) - the look for everyone (the rules in sl-fstyle-css)
document.documentElement.setAttribute("data-sl-fstyle", "b");
</script>
"""

JS = r"""<script id="sl-fstyle-js">
// v7.05 filter design B: small group headings inside "Other filters", "Characteristics" and "Habitats".
// Chips keep their ids, classes and handlers.
(function () {
  var D = document;
  function grp(groups) {
    var first = D.getElementById(groups[0][1][0]); var row = first && first.closest(".chip-row");
    if (!row || row.querySelector(".slx-grp")) return;
    groups.forEach(function (g) {
      var box = D.createElement("div"); box.className = "slx-grp"; box.setAttribute("role", "group"); box.setAttribute("aria-label", g[0]);
      var h = D.createElement("span"); h.className = "slx-g"; h.setAttribute("aria-hidden", "true"); h.textContent = g[0]; box.appendChild(h);
      g[1].forEach(function (id) { var c = D.getElementById(id); if (c && c.closest(".chip-row") === row) box.appendChild(c); });
      if (box.children.length > 1) row.appendChild(box);
    });
    [].slice.call(row.children).forEach(function (c) { if (!c.classList.contains("slx-grp")) row.appendChild(c); });
  }
  function hab() {
    var row = D.querySelector("#habitat-chips .hab-sec > .chip-row"); if (!row || row.querySelector(".slx-hg")) return;
    [[277, "Ecosystems"], [283, "Ground, water & people"], [288, "Regions"]].forEach(function (x) {
      var c = row.querySelector('.chip[data-habitat="' + x[0] + '"]'); if (!c) return;
      var h = D.createElement("span"); h.className = "slx-hg slx-g"; h.setAttribute("aria-hidden", "true"); h.textContent = x[1];
      h.setAttribute("data-step", c.getAttribute("data-step") || "0"); row.insertBefore(h, c);
    });
  }
  // FC18 (18 Dec 2026): one short line in each section saying how its buttons combine (any of them, or one at a time)
  var RULES = [
    ["#family-chips", "Pick any: shows snakes in any of the picked types and families."],
    ["#continent-chips", "Pick any: shows snakes found in any of the picked continents (the same for countries, states and cities). A continent and a country together show snakes found in both."],
    ["#habitat-chips", "Pick any: shows snakes living in any of the picked habitats and regions."],
    ["#trait-chips", "Colours: any of the picked colours. Patterns: any of the picked patterns. A colour, a pattern and body features together must all match. Constrictor or Non-constrictor: one at a time."],
    ["#cons-none", "Pick any: shows snakes with any of the picked statuses."],
    ["#chip-popular", "Each button narrows the list. Opposite pairs replace each other: Well known or Less well known, Often or Rarely recorded, Has photo or No photos."]
  ];
  function rules() {
    RULES.forEach(function (r) {
      var el = D.querySelector(r[0]); if (!el) return;
      var host = r[0] === "#chip-popular" || r[0] === "#continent-chips" ? el.closest(".filter-group") : el.closest(".filter-group") || el;
      if (!host || host.parentNode.querySelector(":scope > .sl-fc-rule")) return;
      var n = D.createElement("p"); n.className = "place-note nf-hint sl-fc-rule"; n.textContent = r[1];
      host.parentNode.insertBefore(n, host.nextSibling);
    });
  }
  function run() {
    rules();
    grp([["How common", ["chip-common", "chip-uncommon", "chip-rare"]], ["Special lists", ["chip-popular", "chip-newsp", "chip-extinct"]],
         ["Not native", ["chip-exotic", "chip-invasive"]], ["Photos", ["chip-hasphoto", "chip-nophoto"]]]);
    grp([["Hunting", ["chip-constrictor", "chip-nonconstrictor", "chip-snakeeater"]]]); // (Venom moved to its own section in v7.06)
    hab();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", run); else run();
  window.addEventListener("load", function () { setTimeout(run, 0); });
})();
</script>
"""


P17_JS = r"""<script id="sl-fp17-js">
// P17 (16 Dec 2026, docs/quality/filters-p17.md): the big filter buttons.
//  - (P21: the preview below was replaced by the real panel dropping down under its button - see P21 further down)
//  - a mouse resting on a closed one showed a small preview of what is inside (#sl-fprev), built from the real buttons in
//    that section; it sits under the row of big buttons (never over them), never takes a click, and goes when the mouse does
//  - a click opens one panel at a time (the one open before closes) unless "Show all sections" opened them all
//  - the management row above them: "Show all sections" / "Hide all sections" and "Clear all filters" (only when one is on)
//  - in the phone Filters sheet each section name gets one line saying what is inside (touch screens have no hover)
(function () {
  var D = document, W = window, fsecs = D.getElementById("fsecs"); if (!fsecs) return;
  var TRAITC = __TRAITC__, TRY = ["black", "green", "red", "striped", "banded", "rattle", "horned", "keeled"];
  var SKIP = "#country-chips, #place-chips, #city-chips, #gx-chips, #len-active, #trait-chips";
  function secs() { return [].slice.call(fsecs.querySelectorAll(":scope > .fsec:not(.sl-fghost)")); }
  function sheet() { return D.documentElement.classList.contains("sl-fs-mode"); }
  function dark() { return D.documentElement.getAttribute("data-sl-theme") === "dark"; }
  function name(c) { var k = c.cloneNode(true); [].forEach.call(k.querySelectorAll(".chip-n, .chip-pic-btn, svg, img"), function (e) { e.remove(); });
    return k.textContent.replace(/[\u00d7\u2715\u2716]/g, "").replace(/\s+/g, " ").trim(); }
  // what a section holds: its real buttons (not the hidden ones, not picked places) - P18: per section, the most useful list
  var TYPEFAM = { Boa: "Boidae", Colubrid: "Colubridae", Elapid: "Elapidae", Python: "Pythonidae", Viper: "Viperidae" };
  function num(c) { var n = c && c.querySelector(".chip-n"); return n ? n.textContent.trim() : ""; }
  function val(n) { return parseInt(String(n).replace(/[^\d]/g, ""), 10) || 0; }
  function items(d) {
    var sec = d.dataset.sec, out = [], cs;
    if (sec === "family") { // the scientific family names with their live counts: the five big ones first, then the largest others
      var big = [], rest = [];
      [].forEach.call(d.querySelectorAll("#type-chips .chip"), function (c) { var f = TYPEFAM[name(c)]; if (f) big.push({ t: f, n: num(c) }); });
      [].forEach.call(d.querySelectorAll("#family-chips .chip[data-family]"), function (c) { var n = num(c); if (val(n) > 0) rest.push({ t: c.getAttribute("data-family"), n: n }); });
      var by = function (a, b) { return val(b.n) - val(a.n); };
      return big.sort(by).concat(rest.sort(by));
    }
    if (sec === "location") {
      [].forEach.call(d.querySelectorAll("#continent-chips .chip[data-continent]"), function (c) { out.push({ t: name(c), n: num(c) }); });
      return out.sort(function (a, b) { return val(b.n) - val(a.n); });
    }
    if (sec === "habitats") { // the 22 habitats and regions (the first ones are shown in the section, the rest behind "more")
      [].forEach.call(d.querySelectorAll("#habitat-chips .hab-chip[data-habitat]"), function (c) { if (+c.getAttribute("data-habitat") >= 277) out.push({ t: name(c), n: num(c) }); });
      if (out.length) return out;
    }
    if (sec === "traits" && W.SL_TRAIT_LIST) {
      var L = {}; W.SL_TRAIT_LIST().forEach(function (t) { L[t.key] = t.label; });
      TRY.forEach(function (k) { if (L[k]) out.push({ t: L[k], c: /^(black|green|red)$/.test(k) ? (TRAITC[k] || [])[dark() ? 1 : 0] || "" : "", n: "" }); });
    }
    [].forEach.call(d.querySelectorAll(".chip"), function (c) {
      if (c.closest(SKIP) || c.hasAttribute("data-of")) return;
      var h = c.parentElement.closest("[hidden]"); if (h && h !== d && d.contains(h)) return;
      var t = name(c); if (!t || /^All\b/.test(t)) return;
      cs = getComputedStyle(c);
      out.push({ t: t, c: c.hasAttribute("data-cons") ? (cs.getPropertyValue("--v") || "").trim() : "", n: num(c) });
    });
    return out;
  }

  // ---------- P22 (22 Dec 2026, docs/quality/design-p22.md): hover = a small description, click = the panel ----------
  // Eduardo: "I do NOT want the entire filter panel opening on hover. ON HOVER, SHOW A SMALL DESCRIPTION OF WHAT THE CATEGORY CONTAINS."
  //  - mouse (hover-capable, fine pointer): resting ~0.25 s on a closed big button shows a small card (#sl-fdesc) right under it
  //    (above it when there is no room; kept on the screen). It is fixed-position and never takes a click; it goes when the mouse
  //    leaves, on a click, a scroll or Esc. (P21's drop-down panel on hover is gone.)
  //  - ONLY a click / tap / Enter opens the panel: in the page under the rows of buttons, as in v7.14 (a copy of the button stays
  //    selected in the row - sl-ux706 #7), one panel at a time unless "Expand all sections" opened them all
  //  - touch: no card; the description is the first line inside the opened panel and the subtitle in the phone Filters sheet
  //  - screen readers: every big button's aria-describedby points at its description
  var DESC = __DESC__;
  var fine = W.matchMedia && W.matchMedia("(hover: hover) and (pointer: fine)");
  var hovT = 0, pend = null, card = null, cur = null, lastTouch = 0, foot = null;
  function descOf(d) { return DESC[d.dataset.sec] || ""; }
  function inPanel() {
    secs().forEach(function (d) {
      var t = descOf(d), body = d.querySelector(":scope > .fsec-body"), sm = d.querySelector(":scope > summary"); if (!t || !body || !sm) return;
      var id = "sl-fdesc-" + d.dataset.sec, p = D.getElementById(id);
      if (!p) { p = D.createElement("p"); p.id = id; p.className = "sl-fdesc-in"; p.textContent = t; }
      if (body.firstElementChild !== p) body.insertBefore(p, body.firstChild);
      var by = (sm.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (by.indexOf(id) < 0) { by.push(id); sm.setAttribute("aria-describedby", by.join(" ")); }
    });
  }
  function hide() {
    clearTimeout(hovT); hovT = 0; pend = null; cur = null;
    if (card && card.classList.contains("on")) card.classList.remove("on");
  }
  function show(d) {
    var t = descOf(d); if (!t || d.open || sheet()) return;
    if (!card) { card = D.createElement("div"); card.id = "sl-fdesc"; card.setAttribute("aria-hidden", "true"); D.body.appendChild(card); }
    var nm = d.querySelector(":scope > summary .fsec-t"), title = nm ? nm.firstChild && nm.firstChild.nodeType === 3 ? nm.firstChild.nodeValue.trim() : nm.textContent.trim() : "";
    card.innerHTML = ""; var b = D.createElement("b"); b.textContent = title; var sp = D.createElement("span"); sp.textContent = t; card.appendChild(b); card.appendChild(sp);
    var ln = getComputedStyle(d).getPropertyValue("--bln").trim(); card.style.setProperty("--fd-line", ln || "");
    var r = d.getBoundingClientRect(), vw = D.documentElement.clientWidth, vh = W.innerHeight;
    card.classList.remove("up"); card.style.left = "0px"; card.style.top = "0px";
    var cw = card.offsetWidth, ch = card.offsetHeight, gap = 9;
    var x = Math.max(8, Math.min(r.left, vw - cw - 8)), y = r.bottom + gap, up = y + ch > vh - 8 && r.top - gap - ch >= 8;
    if (up) { y = r.top - gap - ch; card.classList.add("up"); }
    card.style.left = Math.round(x) + "px"; card.style.top = Math.round(y) + "px";
    card.style.setProperty("--fd-ax", Math.round(Math.max(14, Math.min(cw - 14, r.left + Math.min(26, r.width / 2) - x))) + "px");
    cur = d; card.offsetWidth; card.classList.add("on");
  }
  function target(e) { var s = e.target.closest && e.target.closest("#fsecs > .fsec > summary"); return s ? s.parentNode : null; }
  // only a REAL pointer movement arms it (P18 lesson: Chrome re-sends the mouse position when the layout moves under a still mouse)
  var lx = null, ly = null;
  D.addEventListener("touchstart", function () { lastTouch = Date.now(); hide(); }, { passive: true, capture: true });
  D.addEventListener("mousemove", function (e) {
    var moved = e.clientX !== lx || e.clientY !== ly; lx = e.clientX; ly = e.clientY;
    if (!moved || !fine || !fine.matches || sheet() || Date.now() - lastTouch < 900) return;
    var d = target(e);
    if (!d || d.classList.contains("sl-fghost") || d.open) { if (cur || pend) hide(); return; }
    if (d === cur || d === pend) return;
    var quick = !!(card && card.classList.contains("on"));
    clearTimeout(hovT); pend = d;
    hovT = setTimeout(function () { hovT = 0; pend = null; if (d.matches(":hover") && !d.open && !sheet()) show(d); }, quick ? 80 : 250);
  }, { passive: true });
  fsecs.addEventListener("mouseout", function (e) {
    var d = target(e); if (!d || (e.relatedTarget && d.contains(e.relatedTarget))) return;
    if (d === cur || d === pend) hide();
  });
  // keyboard: the same card while a big button has the keyboard focus (never after a mouse click)
  fsecs.addEventListener("focusin", function (e) {
    var d = target(e); if (!d || d.classList.contains("sl-fghost") || sheet()) return;
    var s = d.querySelector(":scope > summary"); if (!s || !s.matches(":focus-visible")) return;
    clearTimeout(hovT); hovT = setTimeout(function () { if (s.matches(":focus") && !d.open) show(d); }, 250);
  });
  fsecs.addEventListener("focusout", function (e) { var d = target(e); if (d && (d === cur || d === pend)) hide(); });
  D.addEventListener("pointerdown", hide, true);
  D.addEventListener("keydown", function (e) { if (e.key === "Escape" && (cur || pend)) hide(); }, true);
  // Esc inside an opened panel (or on its button) closes that panel and puts the focus back on its button
  fsecs.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || sheet()) return;
    var d = e.target.closest && e.target.closest("#fsecs > .fsec:not(.sl-fghost)"); if (!d || !d.open) return;
    var open = secs().filter(function (o) { return o.open; }); if (open.length !== 1) return;
    e.preventDefault(); d.open = false; ghostSync();
    var s = d.querySelector(":scope > summary"); try { s.focus({ preventScroll: true }); } catch (x) {}
  });
  W.addEventListener("scroll", function () { if (cur || pend) hide(); }, { passive: true, capture: true });
  W.addEventListener("resize", hide); W.addEventListener("blur", hide);

  // the live count + Done at the foot of a single opened panel (Done closes it)
  function ghostSync() { if (W.SL_FGHOST_SYNC) try { W.SL_FGHOST_SYNC(); } catch (x) {} }
  function count() {
    if (!foot) return;
    var rc = D.getElementById("result-count"), m = rc && /^([\d,]+)/.exec(rc.textContent.trim());
    var b = foot.querySelector("b"), t = m ? m[1] + " species" : "";
    if (b.textContent !== t) b.textContent = t;
  }
  function syncFoot() {
    var open = secs().filter(function (o) { return o.open; });
    if (open.length !== 1 || sheet()) { if (foot && foot.parentNode) foot.remove(); return; }
    if (!foot) {
      foot = D.createElement("div"); foot.className = "sl-fd-foot";
      foot.innerHTML = '<span><b></b> shown</span><button type="button">Done</button>';
      foot.querySelector("button").addEventListener("click", function () {
        var o = foot.closest(".fsec"); if (!o) return; o.open = false; ghostSync();
        var s = o.querySelector(":scope > summary"); try { s.focus({ preventScroll: true }); } catch (x) {}
      });
      var rc = D.getElementById("result-count"); if (rc && W.MutationObserver) new MutationObserver(count).observe(rc, { childList: true, characterData: true, subtree: true });
    }
    var body = open[0].querySelector(":scope > .fsec-body"); if (body && foot.parentNode !== body) body.appendChild(foot);
    count();
  }
  W.SL_FDROP_SYNC = syncFoot; // (kept name: older code may call it)
  fsecs.addEventListener("toggle", function () { hide(); syncFoot(); }, true);
  inPanel();

  // ---------- a click on a big button: one panel at a time, and the row never moves ----------
  // (the panel opens and the copy of its button appears in the same moment; closing takes the copy away in the same moment too)
  fsecs.addEventListener("click", function (e) {
    var s = e.target.closest && e.target.closest("#fsecs > .fsec > summary"); if (!s) return;
    var d = s.parentNode; hide();
    if (sheet()) return; // (the phone sheet is a plain list: the browser opens and closes it)
    if (d.classList.contains("sl-fghost")) {
      var real = d.__slOf; if (!real) return;
      e.preventDefault(); e.stopPropagation();
      real.open = false; ghostSync();
      var rs = real.querySelector(":scope > summary"); try { (rs || real).focus({ preventScroll: true }); } catch (x) {}
      return;
    }
    e.preventDefault();
    if (d.open) { d.open = false; ghostSync(); return; }
    var open = secs().filter(function (o) { return o.open; });
    if (open.length === 1) open[0].open = false; // (several open = "Expand all sections" or the filter search: leave them)
    d.open = true; ghostSync();
  }, true);

  // ---------- the management row ----------
  var IC = { all: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>', none: '<path d="m7 20 5-5 5 5M7 4l5 5 5-5"/>', clear: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>' };
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; }
  var row = D.createElement("div"); row.className = "sl-fmgmt"; row.id = "sl-fmgmt"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Filter sections");
  row.innerHTML = '<button type="button" id="sl-fm-all" aria-controls="fsecs" aria-expanded="false"></button><span class="sl-fm-sep" aria-hidden="true"></span>' +
    '<button type="button" id="sl-fm-clear" disabled>' + svg(IC.clear) + "<span>Clear all filters</span></button>";
  fsecs.insertBefore(row, fsecs.firstChild);
  var bAll = row.querySelector("#sl-fm-all"), bClr = row.querySelector("#sl-fm-clear"), bar = D.getElementById("fbar");
  if (bar) bar.classList.add("sl-fp17");
  function paintAll() {
    var s = secs(), every = s.length && s.every(function (d) { return d.open; });
    var html = svg(every ? IC.none : IC.all) + "<span>" + (every ? "Collapse all sections" : "Expand all sections") + "</span>";
    if (bAll.innerHTML !== html) bAll.innerHTML = html;
    bAll.setAttribute("aria-expanded", String(!!every));
  }
  function paintClear() { var on = !!(bar && bar.classList.contains("on")); if (bClr.disabled === on) bClr.disabled = !on; }
  bAll.addEventListener("click", function () {
    hide();
    var s = secs(), every = s.every(function (d) { return d.open; }), y = bAll.getBoundingClientRect().top;
    s.forEach(function (d) { if (d.open === every) d.open = !every; });
    ghostSync();
    // the button keeps its place on the screen (closing everything above it would otherwise move the page)
    requestAnimationFrame(function () { var dy = bAll.getBoundingClientRect().top - y; if (Math.abs(dy) > 1 && !fsecs.closest("#sl-fsheet")) W.scrollBy(0, dy); paintAll(); });
    paintAll();
  });
  bClr.addEventListener("click", function () { var r = D.getElementById("fbar-reset"); if (r) r.click(); setTimeout(paintClear, 1400); });
  fsecs.addEventListener("toggle", function () { requestAnimationFrame(paintAll); }, true);
  if (bar && W.MutationObserver) new MutationObserver(paintClear).observe(bar, { attributes: true, attributeFilter: ["class"] });
  paintAll(); paintClear();

  // ---------- FC18: the bar of picked filters above the row appears with the first filter and goes with the last (~48px): the page
  // now scrolls by the same amount in the same frame, so the buttons under the mouse never jump (desktop; the phone sheet has its own bar)
  (function () {
    var bar = D.getElementById("fbar"); if (!bar || !W.MutationObserver) return;
    var last = null, until = 0;
    function mark() { last = fsecs.getBoundingClientRect().top; until = Date.now() + 2500; }
    ["pointerdown", "keydown"].forEach(function (ev) { D.addEventListener(ev, function (e) { if (e.target.closest && e.target.closest("#fsecs, #fbar")) mark(); }, true); });
    new MutationObserver(function () {
      if (last == null || Date.now() > until || sheet() || fsecs.closest("#sl-fsheet.open")) return;
      var dy = fsecs.getBoundingClientRect().top - last;
      if (Math.abs(dy) > 0.5) { W.scrollBy(0, dy); }
      last = fsecs.getBoundingClientRect().top;
    }).observe(bar, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
  })();

  // ---------- phones: one line under each section name (P22: the same short description as the hover card) ----------
  function subs() {
    inPanel();
    secs().forEach(function (d) {
      var t = d.querySelector(":scope > summary .fsec-t"); if (!t) return;
      var v = descOf(d);
      if (!v) { var it = items(d).slice(0, 4).map(function (x) { return x.t; }); v = it.length ? it.join(", ") + "\u2026" : ""; }
      if (v && t.getAttribute("data-sub") !== v) t.setAttribute("data-sub", v);
    });
  }
  function soon() { (W.requestIdleCallback || function (f) { return setTimeout(f, 200); })(subs, { timeout: 2500 }); }
  if (D.readyState === "complete") soon(); else W.addEventListener("load", function () { setTimeout(soon, 600); });
  D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#sl-fbtn")) subs(); }, true);
})();
</script>
"""


def p17_js():
    import json
    tc = {}
    for sel, h in MAP:
        m = re.match(r'\.trait-chip\[data-trait="(\w+)"\]$', sel)
        if m: tc[m.group(1)] = list(PAL["b"][h])
    return P17_JS.replace("__TRAITC__", json.dumps(tc, separators=(",", ":"))).replace("__DESC__", json.dumps(SEC_DESC, ensure_ascii=False, indent=None))


def main():
    s = APP.read_text(encoding="utf8")
    css = '<style id="sl-fstyle-css">\n' + build_css() + "</style>\n"
    # the early script: right after the page title (first thing that runs)
    s = re.sub(r'<script id="sl-fstyle-early">.*?</script>\n', "", s, flags=re.S)
    t = "<title>SnakeList</title>\n"
    assert s.startswith(t), "page no longer starts with its title"
    s = t + EARLY + s[len(t):]
    s = re.sub(r'\n?<style id="sl-fstyle-css">.*?</style>\n', "\n", s, flags=re.S)
    s = re.sub(r'\n?<script id="sl-fstyle-js">.*?</script>\n', "\n", s, flags=re.S)
    s = re.sub(r'\n?<script id="sl-fp17-js">.*?</script>\n', "\n", s, flags=re.S)
    s = s.rstrip("\n") + "\n\n" + css + JS + p17_js()
    APP.write_text(s, encoding="utf8")
    print("wrote", len(css), "bytes of CSS")


if __name__ == "__main__":
    main()
