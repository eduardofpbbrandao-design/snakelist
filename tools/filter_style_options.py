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
    "b": {  # Modern Wildlife: more expressive blue, purple, coral, gold, green, teal
        "ocean": ("#1f5fbf", "#93bcff"), "sky": ("#076c9f", "#80cdf5"), "purple": ("#6b40c2", "#c7adff"),
        "coral": ("#bd3e2d", "#ffab99"), "gold": ("#8f5d00", "#ffd273"), "green": ("#11793c", "#74e2a0"),
        "teal": ("#0a7279", "#6fdbe1"), "rose": ("#b02f69", "#ffa3cc"), "olive": ("#5a6c12", "#d0e47f"),
        "slate": ("#4a5568", "#c8ced9"), "emerald": ("#047857", "#62d6a8"),
        "sage": ("#4a6b59", "#b0cdb9"),  # v7.06 pages2: Generally low risk (green-grey, like the species pages' badge)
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
    "LC": ("#2e7d32", "#7fd38a"), "NT": ("#5f7a00", "#c8de5a"), "VU": ("#8a6d00", "#f2d43a"),
    "EN": ("#b4501c", "#fca06e"), "CR": ("#b3200d", "#ff9a8a"), "EW": ("#6b2f5a", "#d9a0c8"),
    "EX": ("#2b2b2b", "#c2c6ca"), "DD": ("#5f6160", "#cfd1c9"), "NONE": ("#5f6160", "#cfd1c9"),
}

SEC_ICON = {  # P17 (16 Dec 2026): one icon set for the big filter buttons - 24x24 grid, 1.9 stroke, round caps and joins,
    # drawn as outlines (no fills) and checked enlarged (docs/evidence/filters-p17/icons-*.png). Mask images, so they take the tile's text colour.
 # cladogram: a trunk that branches into three lineages (tips as small dots)
 # P18: a real cladogram (root on the left, three tips) - the P17 "trident" read as a candelabra at 18px
 "family": '<path d="M3 13h3M6 7v12M6 7h5M6 19h11.2M11 4v6M11 4h6.2M11 10h6.2"/><circle cx="19" cy="4" r="1.8"/><circle cx="19" cy="10" r="1.8"/><circle cx="19" cy="19" r="1.8"/>',
 "location": '<path d="M12 21.5s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.4"/>',
 "habitats": '<path d="M2.5 20.5 8.5 12l3.4 4.8M10 20.5l5-6.6 6.5 6.6M2.5 20.5h19"/><path d="M13 10.5c0-4.6 3-7.3 8-7.5 0 4.8-3 7.5-8 7.5zM13 10.5l4-4"/>',
 "traits": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M12 7.8c-1.4 1.2-1.4 7.2 0 8.4 1.4-1.2 1.4-7.2 0-8.4z"/>',
 # P18: a curved upper jaw, two curved fangs and one drop (the P17 straight bar + drips read as a comb)
 "venom": '<path d="M4 4.5c2.4 1.9 5 2.8 8 2.8s5.6-.9 8-2.8"/><path d="M7.5 6.4c.2 2.9.9 5.3 2 7.3.6-2 .9-4.2.9-6.5M16.5 6.4c-.2 2.9-.9 5.3-2 7.3-.6-2-.9-4.2-.9-6.5"/><path d="M14.5 16c-1.1 1.4-1.8 2.4-1.8 3.3a1.8 1.8 0 0 0 3.6 0c0-.9-.7-1.9-1.8-3.3z"/>',
 "danger": '<path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.2v.01"/>',
 "repro": '<path d="M12 3c3.8 0 6.8 5.6 6.8 10.4a6.8 6.8 0 0 1-13.6 0C5.2 8.6 8.2 3 12 3z"/><path d="M7.4 12.4l2.3 1.9 2.3-2.5 2.3 2.5 2.3-1.9"/>',
 "other": '<path d="M4 6.5h8.5M16.5 6.5H20M4 12h2.5M10.5 12H20M4 17.5h10M18 17.5h2"/><circle cx="14.5" cy="6.5" r="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="16" cy="17.5" r="2"/>',
 "cons": '<path d="M12 2.8 19.5 6v5.4c0 4.6-3.2 8.4-7.5 9.8-4.3-1.4-7.5-5.2-7.5-9.8V6z"/><path d="M8.3 15.7c0-4.6 2.8-7.2 7.4-7.4 0 4.7-2.8 7.4-7.4 7.4zM8.3 15.7l3.7-3.7"/>',
 "mine": '<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16.5l-6.5-4.4-6.5 4.4V4.5a1 1 0 0 1 1-1z"/>',
}


# P18 (18 Dec 2026, docs/quality/filters2-p18.md): Eduardo: "The bright yellow-green icon looks too neon... Use the real SnakeList
# palette". The big buttons now take their own calm, earthy colours (not the vivid chip palette PAL): (light = deep colour for the
# line icon / badge / open border, dark = soft pastel for the same on the dark surface). Distinct from each other, none saturated.
SEC_PAL = {
    "family": ("#2e5f43", "#a6cdb2"),    # forest
    "location": ("#3a5f86", "#a9c1de"),  # dusk blue
    "habitats": ("#5d6b2c", "#c6cf98"),  # moss
    "traits": ("#2f6c70", "#9ccbcb"),    # deep teal
    "venom": ("#7d3a5a", "#dcaac2"),     # plum
    "danger": ("#a04a2c", "#e2b3a1"),    # terracotta
    "repro": ("#87631c", "#d8c294"),     # ochre
    "other": ("#545e69", "#c3c9d0"),     # slate
    "cons": ("#17704f", "#93d3b4"),      # emerald
    "mine": ("#5e4b82", "#c5b8de"),      # heather
}


def icon_url(markup):
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.9' "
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
    for code, (l, d) in CONS.items():
        w('%s #fsecs .chip[data-cons="%s"] { --vl: %s; --vd: %s; }' % (S, code, l, d))
    # ---- mode switch: --v is the hue for this theme, --on the text on a solid fill
    w("%s #fsecs { --fs-surf: #fbfcf8; --fs-ink: #18261e; --fs-mut: #52604f; --fs-line: #d9e2d3; --fs-panel: #f3f6ef; --fs-focus: #0b5cad; }" % S)
    w("%s #fsecs { --fs-surf: #17392a; --fs-ink: #eef4ef; --fs-mut: #b6c4b9; --fs-line: #3b5446; --fs-panel: rgba(0,0,0,.2); --fs-focus: #8cc4ff; }" % D)
    w("%s #fsecs .chip, %s #fsecs .fsec { --v: var(--vl, #4a6b59); --s: var(--sl, #4a6b59); --on: #ffffff; }" % (S, S))
    w("%s #fsecs .chip, %s #fsecs .fsec { --v: var(--vd, #b0cdb9); --s: var(--sd, #b0cdb9); --on: #0d1711; }" % (D, D))

    # ---- button anatomy
    C = "%s #fsecs .chip" % S
    w("""%(C)s { display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 6px !important;
  min-height: 36px !important; height: auto !important; padding: 0 13px !important; margin: 0 !important; box-sizing: border-box !important;
  font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif !important; font-size: 13.5px !important; font-weight: 550 !important;
  line-height: 1.2 !important; letter-spacing: .003em !important; text-shadow: none !important; vertical-align: middle !important;
  border-width: 1px !important; border-style: solid !important; opacity: 1 !important; filter: none !important; transform: none;
  transition: background-color .18s ease, border-color .18s ease, color .18s ease, box-shadow .18s ease, transform .18s ease !important;
  cursor: pointer; -webkit-tap-highlight-color: transparent; }
%(C)s .chip-n { font-family: inherit !important; font-variant-numeric: tabular-nums; font-size: 11.5px !important; font-weight: 500 !important;
  letter-spacing: 0 !important; opacity: 1 !important; margin: 0 0 0 1px !important; line-height: 1 !important; }
%(C)s .chip-label { line-height: inherit !important; }
%(C)s::before { content: none !important; }
%(C)s::after { display: none; }
%(C)s.active { font-weight: 700 !important; }
%(S)s #fsecs .chip:is(#chip-dg-low, #chip-dg-injury, #chip-dg-medical, #chip-dg-unknown), %(S)s #fsecs .chip:is(#chip-dg-low, #chip-dg-injury, #chip-dg-medical, #chip-dg-unknown).active { font-weight: 620 !important; } /* v7.06 pages2: picked = colour fill + border only, the same weight, so the button never changes size */
@media (hover: hover) { %(C)s:not(.active):hover { transform: translateY(-1px); } }
%(C)s:active { transform: translateY(0) scale(.97) !important; }
%(C)s:focus { outline: none !important; }
%(C)s:focus-visible { outline: 2.5px solid var(--fs-focus) !important; outline-offset: 2px !important; }
%(C)s.sl-chip-zero:not(.active), %(C)s.nf-wait:not(.active), %(C)s[aria-disabled="true"] { opacity: .5 !important; }
%(S)s #fsecs .chip-row { gap: 8px !important; align-items: center; }
""" % {"C": C, "S": S})
    # dots: colour characteristics + IUCN keep their real colour
    w("""%(C)s:is([data-cons], .trait-chip[data-trait="black"], .trait-chip[data-trait="green"], .trait-chip[data-trait="red"])::before {
  content: "" !important; width: 9px; height: 9px; border-radius: 50%%; flex: none; margin: 0 !important; background: var(--dot, var(--cc, var(--v)));
  box-shadow: 0 0 0 1.5px rgba(255,255,255,.85); }
%(D)s #fsecs .chip:is([data-cons], .trait-chip[data-trait="black"], .trait-chip[data-trait="green"], .trait-chip[data-trait="red"])::before { box-shadow: 0 0 0 1.5px rgba(0,0,0,.45); }
%(S)s #fsecs .trait-chip[data-trait="black"] { --dot: #1c1c1c; }
%(D)s #fsecs .trait-chip[data-trait="black"] { --dot: #0a0a0a; }
%(S)s #fsecs .trait-chip[data-trait="green"] { --dot: #2f9a4c; }
%(S)s #fsecs .trait-chip[data-trait="red"] { --dot: #cf3a2c; }
%(D)s #fsecs .chip[data-cons="EX"] { --cc: #0a0a0a; }
%(D)s #fsecs .chip[data-cons="EW"] { --cc: #a0558a; }
""" % {"C": C, "S": S, "D": D})

    # ---- photo buttons (types, continents, photo families, habitats): keep the photo, a calm dark veil, colour wash when picked
    PH = ":is(#type-chips .chip[data-type], #continent-chips .chip[data-continent], .family-row .chip.fam-photo, #habitat-chips .chip.hab-chip[data-habitat])"
    w("""%(S)s #fsecs %(PH)s { color: #fff !important; border-color: rgba(255,255,255,.22) !important; font-weight: 600 !important;
  box-shadow: inset 0 0 0 300px rgba(7,16,11,.52) !important; text-shadow: 0 1px 2px rgba(0,0,0,.55) !important; position: relative; overflow: hidden; }
%(S)s #fsecs %(PH)s .chip-n { color: rgba(255,255,255,.86) !important; }
%(S)s #fsecs %(PH)s .chip-pic-btn { color: #fff !important; }
@media (hover: hover) { %(S)s #fsecs %(PH)s:not(.active):hover { box-shadow: inset 0 0 0 300px color-mix(in srgb, var(--vl) 55%%, rgba(7,16,11,.6)) !important;
  border-color: rgba(255,255,255,.5) !important; } }
%(S)s #fsecs %(PH)s.active { box-shadow: inset 0 0 0 300px color-mix(in srgb, var(--vl) 86%%, transparent) !important; font-weight: 750 !important;
  border-color: color-mix(in srgb, var(--vl) 70%%, #fff) !important; }
%(S)s #fsecs %(PH)s.active .chip-n { color: #fff !important; }
""" % {"S": S, "PH": PH})

    NP = ":not(#type-chips .chip):not(#continent-chips .chip):not(.fam-photo):not(.hab-chip[data-habitat])"  # text buttons (not photo buttons)
    # ---- design B: Modern Wildlife - tinted pills with coloured words; picked = vivid solid with a soft coloured glow
    B = 'html[data-sl-fstyle="b"] #fsecs .chip'
    BD = 'html[data-sl-theme="dark"][data-sl-fstyle="b"] #fsecs .chip'
    w("""%(B)s { border-radius: 999px !important; }
%(B)s%(NP)s { background: color-mix(in srgb, var(--v) 9%%, #fff) !important; border-color: color-mix(in srgb, var(--v) 24%%, #fff) !important;
  color: color-mix(in srgb, var(--v) 82%%, #000) !important; box-shadow: none !important; }
%(B)s%(NP)s .chip-n { color: color-mix(in srgb, var(--v) 62%%, #3a3a3a) !important; }
@media (hover: hover) { %(B)s%(NP)s:not(.active):hover { background: color-mix(in srgb, var(--v) 16%%, #fff) !important;
  border-color: color-mix(in srgb, var(--v) 45%%, #fff) !important; } }
%(B)s%(NP)s.active { background: var(--v) !important; border-color: var(--v) !important; color: var(--on) !important;
  box-shadow: 0 4px 14px -5px color-mix(in srgb, var(--v) 85%%, transparent) !important; }
%(B)s%(NP)s.active .chip-n { color: var(--on) !important; opacity: 1 !important; }
@media (hover: hover) { %(B)s%(NP)s.active:hover { background: color-mix(in srgb, var(--v) 88%%, #000) !important; } }
%(BD)s%(NP)s { background: color-mix(in srgb, var(--v) 10%%, var(--fs-surf)) !important; border-color: color-mix(in srgb, var(--v) 30%%, var(--fs-surf)) !important;
  color: color-mix(in srgb, var(--v) 78%%, #fff) !important; }
%(BD)s%(NP)s .chip-n { color: color-mix(in srgb, var(--v) 78%%, #fff) !important; }
@media (hover: hover) { %(BD)s%(NP)s:not(.active):hover { background: color-mix(in srgb, var(--v) 15%%, var(--fs-surf)) !important; border-color: color-mix(in srgb, var(--v) 55%%, var(--fs-surf)) !important; } }
%(BD)s%(NP)s.active { background: var(--v) !important; color: var(--on) !important; box-shadow: 0 0 0 0 transparent, 0 4px 16px -6px color-mix(in srgb, var(--v) 70%%, transparent) !important; }
%(BD)s%(NP)s.active .chip-n { color: var(--on) !important; opacity: 1 !important; }
@media (hover: hover) { %(BD)s%(NP)s.active:hover { background: color-mix(in srgb, var(--v) 86%%, #fff) !important; } }
""" % {"B": B, "BD": BD, "NP": NP})

    # dark: the count on a picked button follows the button's text (the dark rules above are heavier)
    w("%s #fsecs .chip.active .chip-n { color: var(--on) !important; opacity: 1 !important; }" % ('html[data-sl-theme="dark"][data-sl-fstyle] body'))
    w("html[data-sl-fstyle] body #fsecs .chip.active .chip-n { color: var(--on) !important; opacity: 1 !important; }")
    # conservation picked = the IUCN colour itself (map / species pages)
    w("""%(S)s #fsecs .chip[data-cons].active { background: var(--v) !important; border-color: var(--v) !important; color: var(--on) !important; }
%(S)s #fsecs .chip:is([data-cons], .trait-chip).active::before { background: currentColor !important; box-shadow: none !important; opacity: .9; }""" % {"S": S})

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
html[data-sl-fstyle="b"] .fbar-pill { border-radius: 999px !important; --fs-pill-bg: #e6eefc; --fs-pill-line: #a9c2ee; --fs-pill-ink: #173f80; }
html[data-sl-theme="dark"][data-sl-fstyle="b"] .fbar-pill { --fs-pill-bg: #1c2a40; --fs-pill-line: #3d5a8a; --fs-pill-ink: #d3e2ff; }
""" % {"S": S})
    out.append(P17_CSS % {"S": S, "D": D})
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- P17 (16 Dec 2026, docs/quality/filters-p17.md)
# The big filter buttons: tinted in their own colour with a solid icon tile, the open one filled (same size, same weight -
# no tick, no extra border), a short fade when a panel opens, the hover preview (#sl-fprev), the management row
# (#sl-fmgmt: Show all sections / Hide all sections, Clear all filters) and, in the phone Filters sheet, one line under each
# section name saying what is inside.
P17_CSS = """/* ==== P17 big filter buttons (P18, 18 Dec 2026: calm palette - docs/quality/filters2-p18.md) ==== */
/* P18: Eduardo: "STOP USING NEON-LOOKING COLORS FOR THESE BUTTONS... Do not use a huge fluorescent icon background."
   At rest a big button is the plain filter surface with a hairline; its colour lives in a soft tinted tile holding a deep line
   icon (pastel line icon at night). Hover warms the border; open = a calm tint of its colour + a coloured border (same size,
   same weight, no tick); a section with filters on keeps a coloured border + its quiet "N selected" badge. */
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:not([open]):not(.sl-fghost) { background: var(--fs-surf) !important;
  border-color: color-mix(in srgb, var(--s) 16%%, var(--fs-line)) !important; }
@media (hover: hover) { html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:not([open]):not(.sl-fghost):hover { background: color-mix(in srgb, var(--s) 5%%, var(--fs-surf)) !important;
  border-color: color-mix(in srgb, var(--s) 50%%, var(--fs-surf)) !important; } }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec:not([open]):not(.sl-fghost):has(> summary > .fsec-n:not([hidden])) { border-color: color-mix(in srgb, var(--s) 70%%, var(--fs-surf)) !important; }
/* the open one: a calm tint of its colour, the same size and weight as at rest (v7.06 made it bold, so the row moved by 1-2px) */
html[data-sl-fstyle] #fsecs > .fsec.sl-fghost { background: color-mix(in srgb, var(--s) 14%%, var(--fs-surf)) !important; border-color: color-mix(in srgb, var(--s) 65%%, var(--fs-surf)) !important; }
html[data-sl-theme="dark"][data-sl-fstyle] #fsecs > .fsec.sl-fghost { background: color-mix(in srgb, var(--s) 20%%, var(--fs-surf)) !important; }
html[data-sl-fstyle] #fsecs > .fsec.sl-fghost > summary { font-weight: 600 !important; }
%(S)s #fsecs .fsec > summary::before { width: 30px; height: 30px; border-radius: 9px; background: color-mix(in srgb, var(--s) 13%%, var(--fs-surf)) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--s) 18%%, transparent) !important; }
%(D)s #fsecs .fsec > summary::before { background: color-mix(in srgb, var(--s) 17%%, var(--fs-surf)) !important; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--s) 22%%, transparent) !important; }
%(S)s #fsecs > .fsec.sl-fghost > summary::before { background: color-mix(in srgb, var(--s) 22%%, var(--fs-surf)) !important; }
%(S)s #fsecs .fsec > summary .fsec-t::before { left: -34px; width: 18px; height: 18px; margin-top: -9px; background: var(--s) !important; }
%(S)s #fsecs .fsec > summary .fsec-n:not([hidden]) { background: var(--s) !important; color: var(--on) !important; }
%(D)s #fsecs .fsec > summary .fsec-n:not([hidden]) { background: color-mix(in srgb, var(--s) 24%%, var(--fs-surf)) !important; color: var(--s) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--s) 40%%, transparent); }
html[data-sl-fstyle]:not(.sl-fs-mode) #fsecs > .fsec > summary .fsec-arrow { color: color-mix(in srgb, var(--s) 60%%, var(--fs-mut)); opacity: .9; }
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
html[data-sl-fstyle].sl-fs-mode #fsecs .fsec > summary .fsec-t[data-sub]::after { content: attr(data-sub); display: block; margin-top: 2px; overflow: hidden; white-space: nowrap;
  text-overflow: ellipsis; font: 500 12.5px/1.3 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fs-mut); letter-spacing: 0; }
/* the preview (P18: a refined list - icon tile + name, then what is inside with live counts; mouse hover and keyboard focus) */
#sl-fprev { --p-surf: #fbfcf8; --p-ink: #18261e; --p-mut: #5b6858; --p-line: #dde5d7;
  position: fixed; z-index: 45; left: 0; top: 0; box-sizing: border-box; width: 300px; max-width: calc(100vw - 24px); padding: 12px 14px 12px;
  border-radius: 14px; background: var(--p-surf); border: 1px solid var(--p-line); color: var(--p-ink);
  box-shadow: 0 16px 36px -14px rgba(15,40,25,.30), 0 2px 6px rgba(15,40,25,.06); pointer-events: none;
  opacity: 0; transform: translateY(-4px); transition: opacity .14s ease, transform .14s ease; font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
#sl-fprev.sl-fp-2 { width: 440px; }
html[data-sl-theme="dark"] #sl-fprev { --p-surf: #183a2b; --p-ink: #eef4ef; --p-mut: #b6c4b9; --p-line: #36513f; box-shadow: 0 18px 38px -12px rgba(0,0,0,.6); }
#sl-fprev[hidden] { display: none; }
#sl-fprev.on { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { #sl-fprev { transition: none; transform: none; } }
#sl-fprev .sl-fp-h { display: flex; align-items: center; gap: 9px; margin: 0 0 8px; padding: 0 0 9px; border-bottom: 1px solid var(--p-line); }
#sl-fprev .sl-fp-i { width: 24px; height: 24px; border-radius: 7px; flex: none; display: grid; place-items: center;
  background: color-mix(in srgb, var(--c, #4a6b59) 14%%, var(--p-surf)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c, #4a6b59) 20%%, transparent); }
#sl-fprev .sl-fp-i::before { content: ""; width: 15px; height: 15px; background: var(--c, #4a6b59); -webkit-mask: var(--ico) center / contain no-repeat; mask: var(--ico) center / contain no-repeat; }
#sl-fprev .sl-fp-t { font-weight: 700; font-size: 13.5px; line-height: 1.2; }
#sl-fprev .sl-fp-k { font-weight: 500; font-size: 11.5px; line-height: 1.2; color: var(--p-mut); margin-left: auto; white-space: nowrap; }
#sl-fprev .sl-fp-l { display: grid; grid-template-columns: 1fr; column-gap: 18px; margin: 0; padding: 0; list-style: none; }
#sl-fprev.sl-fp-2 .sl-fp-l { grid-template-columns: 1fr 1fr; grid-auto-flow: column; }
#sl-fprev .sl-fp-c { display: flex; align-items: center; gap: 8px; min-height: 26px; font-size: 12.5px; font-weight: 550; line-height: 1.2; min-width: 0; }
#sl-fprev .sl-fp-c i { width: 7px; height: 7px; border-radius: 50%%; background: var(--cc, var(--c, #4a6b59)); flex: none; opacity: .85; }
#sl-fprev .sl-fp-c span { line-height: 16px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0; }
#sl-fprev .sl-fp-c b { line-height: 16px; margin-left: auto; padding-left: 6px; font-weight: 500; font-size: 11.5px; color: var(--p-mut); font-variant-numeric: tabular-nums; }
#sl-fprev .sl-fp-m { margin: 7px 0 0; padding: 8px 0 0; border-top: 1px dashed var(--p-line); font-size: 11.5px; line-height: 1.35; color: var(--p-mut); }
#sl-fprev .sl-fp-m b { font-weight: 600; color: var(--p-ink); }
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
  function run() {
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
//  - a mouse resting on a closed one shows a small preview of what is inside (#sl-fprev), built from the real buttons in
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
  var topC = null; // the countries with the most species in SnakeList (all species, worked out once)
  function countries() {
    if (topC) return topC; var m = {};
    [].forEach.call(D.querySelectorAll("#grid .card[data-countries]"), function (c) { c.getAttribute("data-countries").split("|").forEach(function (k) { if (k) m[k] = (m[k] || 0) + 1; }); });
    topC = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 4).map(function (k) { return [k, m[k]]; });
    return topC;
  }
  function more(d, shown, all) {
    var sec = d.dataset.sec;
    if (sec === "family") return all > shown ? "and " + (all - shown) + " more snake families" : "";
    if (sec === "traits") return "and many more to search - colours, patterns, body shapes";
    if (sec === "location") { var c = countries(); return c.length ? "Most species: " + c.map(function (x) { return x[0] + " " + x[1].toLocaleString("en-US"); }).join(" \u00b7 ") : "and every country, state and city"; }
    if (sec === "habitats") return all > shown ? "and " + (all - shown) + " more habitats and regions" : "";
    return all > shown ? "and " + (all - shown) + " more" : "";
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

  // ---------- the preview: mouse resting on a closed big button, or keyboard focus on it ----------
  // P18: it starts only after a REAL pointer movement onto a button (Chrome re-sends the mouse position when the layout moves
  // under a still mouse - e.g. after "Clear all filters" - and that used to pop up the Location preview by itself)
  var fine = W.matchMedia && W.matchMedia("(hover: hover) and (pointer: fine)");
  var pop = null, timer = 0, cur = null, pend = null, lx = null, ly = null;
  function hide() {
    clearTimeout(timer); timer = 0; cur = null; pend = null;
    if (pop && !pop.hidden) { pop.classList.remove("on"); pop.hidden = true; }
  }
  function place(d) {
    var s = d.querySelector(":scope > summary"), r = s.getBoundingClientRect(), bottom = r.bottom;
    // under the whole row of big buttons (closed ones and the copies of open ones), so it never covers one
    [].forEach.call(fsecs.querySelectorAll(":scope > .fsec:not([open]), :scope > .sl-fghost"), function (e) { var b = e.getBoundingClientRect(); if (b.height && b.bottom > bottom) bottom = b.bottom; });
    var w = pop.offsetWidth, h = pop.offsetHeight, x = Math.max(12, Math.min(r.left, W.innerWidth - w - 12)), y = bottom + 8;
    if (y + h > W.innerHeight - 8) { var top = fsecs.getBoundingClientRect().top - h - 8; if (top > 8) y = top; }
    pop.style.left = Math.round(x) + "px"; pop.style.top = Math.round(y) + "px";
  }
  function show(d, kb) {
    if (!pop) { pop = D.createElement("div"); pop.id = "sl-fprev"; pop.setAttribute("aria-hidden", "true"); pop.hidden = true; D.body.appendChild(pop); }
    var all = items(d), list = all.slice(0, 8), cs = getComputedStyle(d), m = more(d, list.length, all.length);
    var t = (d.querySelector(".fsec-t") || {}).textContent || "";
    pop.style.setProperty("--c", (cs.getPropertyValue("--s") || "").trim() || "#4a6b59");
    pop.style.setProperty("--ico", (cs.getPropertyValue("--fs-ico") || "").trim() || "none");
    pop.classList.toggle("sl-fp-2", list.length > 4);
    pop.innerHTML = '<div class="sl-fp-h"><span class="sl-fp-i"></span><span class="sl-fp-t">' + esc(t) + '</span><span class="sl-fp-k">' + (kb ? "Enter to open" : "Click to open") + "</span></div>" +
      '<ul class="sl-fp-l"' + (list.length > 4 ? ' style="grid-template-rows:repeat(' + Math.ceil(list.length / 2) + ',auto)"' : "") + ">" + list.map(function (x) { return '<li class="sl-fp-c"' + (x.c ? ' style="--cc:' + esc(x.c) + '"' : "") + "><i></i><span>" + esc(x.t) + "</span>" + (x.n ? "<b>" + esc(x.n) + "</b>" : "") + "</li>"; }).join("") + "</ul>" +
      (m ? '<p class="sl-fp-m">' + esc(m) + "</p>" : "");
    pop.hidden = false; place(d); cur = d;
    requestAnimationFrame(function () { if (cur === d) pop.classList.add("on"); });
  }
  function arm(d, ms, still, kb) {
    hide();
    if (d.open || d.classList.contains("sl-fghost") || !d.dataset.sec || sheet()) return;
    pend = d; timer = setTimeout(function () { pend = null; timer = 0; if (still() && !d.open && !sheet()) show(d, kb); }, ms);
  }
  function target(e) { var s = e.target.closest && e.target.closest("#fsecs > .fsec > summary"); return s ? s.parentNode : null; }
  D.addEventListener("mousemove", function (e) {
    var moved = e.clientX !== lx || e.clientY !== ly; lx = e.clientX; ly = e.clientY;
    if (!moved || !fine || !fine.matches || sheet()) return;
    var d = target(e); if (!d || d === cur || d === pend) return;
    arm(d, 420, function () { return d.matches(":hover"); }, false);
  }, { passive: true });
  fsecs.addEventListener("mouseout", function (e) { var d = target(e); if (!d || (d !== cur && d !== pend)) return; if (e.relatedTarget && d.contains(e.relatedTarget)) return; hide(); });
  fsecs.addEventListener("focusin", function (e) {
    var s = e.target; if (!s.matches || !s.matches("#fsecs > .fsec > summary")) return;
    var ok = false; try { ok = s.matches(":focus-visible"); } catch (x) {} if (!ok) return;
    var d = s.parentNode; arm(d, 450, function () { return D.activeElement === s; }, true);
  });
  fsecs.addEventListener("focusout", function (e) { var d = target(e); if (d && (d === cur || d === pend)) hide(); });
  fsecs.addEventListener("pointerdown", hide, true);
  W.addEventListener("scroll", hide, { passive: true });
  W.addEventListener("resize", hide);
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });

  // ---------- a click on a big button: one panel at a time, and the row never moves ----------
  // (v7.06 put a copy of the open button in its place - but only a frame after the panel had opened, so for a frame or more
  // the row closed up and the buttons after it jumped left and up, then back. Now the panel opens and its copy appears in
  // the same moment, and closing takes the copy away in the same moment too.)
  function ghostSync() { if (W.SL_FGHOST_SYNC) try { W.SL_FGHOST_SYNC(); } catch (x) {} }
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
    if (open.length === 1) open[0].open = false; // (several open = "Show all sections" or the filter search: leave them)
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
    var html = svg(every ? IC.none : IC.all) + "<span>" + (every ? "Hide all sections" : "Show all sections") + "</span>";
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

  // ---------- phones: one line under each section name ----------
  function subs() {
    secs().forEach(function (d) {
      var t = d.querySelector(":scope > summary .fsec-t"); if (!t) return;
      var it = items(d).slice(0, 4).map(function (x) { return x.t; });
      var v = it.length ? it.join(", ") + "\u2026" : "";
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
    return P17_JS.replace("__TRAITC__", json.dumps(tc, separators=(",", ":")))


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
