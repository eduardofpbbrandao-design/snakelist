#!/usr/bin/env python3
"""v7.05 filter design B "Modern Wildlife" - the filter look for everyone since 13 Dec 2026.

(v7.05 previewed three options A / B / C behind ?filterstyle=a|b|c; Eduardo chose B. v7.09 tidy: the unused A and C rules,
their palettes and the ?filterstyle switch were removed - see docs/quality/tidy-v709.md.)

Writes three blocks into snakelist-synced.html (replacing them if they are already there):
  <script id="sl-fstyle-early">   first thing in the page: sets data-sl-fstyle="b" on <html>; every rule below is scoped by it
                                   (kept as an attribute so the rules keep the weight they were tuned with).
  <style id="sl-fstyle-css">      the design B rules.
  <script id="sl-fstyle-js">      small group headings inside "Other filters", "Characteristics" and "Habitats".

The colour of every filter option is chosen by hand in the tables below (MAP, FAM, HAB, SEC_HUE).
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

SEC_ICON = {  # 24x24 stroke icons (section headings); mask images so they take the section colour
    "family": "M4 17c3 0 3-4 6-4s3 4 6 4 3-3 4-3M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M18 7c0 3-4 3-4 6",
    "location": "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    "habitats": "M5 19c9 0 14-6 14-14C10 5 5 10 5 19zM5 19l7-7",
    "traits": "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    "other": "M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4",
    "cons": "M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3zM9 12l2 2 4-4",
    "mine": "M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z",
    "venom": "M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z",           # a drop (v7.06)
    "danger": "M12 4 2.5 20h19L12 4zM12 10v4.5M12 17.5v.01",  # a warning triangle (v7.06 pages2)
    "repro": "M12 3c3.6 0 6.5 5.4 6.5 10.3A6.5 6.5 0 0 1 5.5 13.3C5.5 8.4 8.4 3 12 3zM8.3 12.5l2 1.6 1.7-2 1.7 2 2-1.6",  # a hatching egg (v7.06)
}
SEC_HUE = {  # section -> colour for the icon tile / open state / "N selected" badge
    "family": "olive", "location": "ocean", "habitats": "green",
    "traits": "coral", "other": "gold", "cons": "rose",
    "mine": "purple",
    "venom": "rose", "repro": "teal",  # v7.06
    "danger": "coral",  # v7.06 pages2
}


def icon_url(path):
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' "
           "stroke-linecap='round' stroke-linejoin='round'><path d='%s'/></svg>" % path)
    return 'url("data:image/svg+xml,' + svg.replace("<", "%3C").replace(">", "%3E").replace("#", "%23").replace('"', "'") + '")'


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
    for sec, h in SEC_HUE.items():
        w('%s #fsecs .fsec[data-sec="%s"] { --sl: var(--hl-%s); --sd: var(--hd-%s); }' % (P, sec, h, h))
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
    return "\n".join(out) + "\n"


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
    s = s.rstrip("\n") + "\n\n" + css + JS
    APP.write_text(s, encoding="utf8")
    print("wrote", len(css), "bytes of CSS")


if __name__ == "__main__":
    main()
