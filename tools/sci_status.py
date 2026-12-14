#!/usr/bin/env python3
"""Reproduction and poison status for every snake on SnakeList (v7.06, the Reproduction and Venom & Poison filters).

Writes
  data/sci-status.json                      one record per species: value, level, sources, evidence (the readable data file)
  <script id="sci-data"> in snakelist-synced.html   the compact lists the checklist filters read

Venom is NOT decided here: it stays in data/venom-status.json (tools/venom_status.py writes it into the cards as
data-venomous). This file adds the two things SnakeList did not have:

REPRODUCTION  "eggs" (oviparous) | "live" (gives birth to live young: viviparous, incl. what older texts call
              ovoviviparous) | "both" (documented to do both) | "unknown"
  Sources, best first - nothing is ever assigned from the family alone:
  1. SnakeList's own sourced species accounts (data/species-info/<id>.json, facts.reproduction)  -> level "species"
  2. The Reptile Database species account, "Reproduction" row (cached by tools/sci_status_fetch.py in
     data/sci-status-rdb.json)                                                                    -> level "species"
     ... except rows the database marks "(manual imputation, fide Zimin et al. 2022)": the mode was estimated
     for the species from its relatives in that global study, not observed                          -> level "genus"
  Rows that only say "probably" / "presumably", and sources that disagree, are left "unknown" (see CONFLICT_FIX).

POISON  "poisonous" (toxins that harm an animal that eats or bites into the snake: defensive nuchal / nucho-dorsal
        glands or toxins kept from prey) | "non-poisonous" | "unknown"
  1. POISON_LIT below: species named in the primary literature (glands present -> poisonous, glands reported
     absent -> non-poisonous; Thamnophis sirtalis keeps newt tetrodotoxin -> poisonous)            -> level "species"
  2. species with a SnakeList sourced account that reports no toxin glands or stored toxins and no specialised
     toxic prey (toads, newts, fireflies)                                                         -> "non-poisonous"
     (an account that says the snake eats toads or newts -> "unknown": whether it keeps the toxins is not studied)
  3. everyone else: "unknown". Being non-venomous is never taken to mean non-poisonous, nor venomous to mean poisonous.

Run:  python3 tools/sci_status.py     (then python3 build-site.py)
"""
import glob, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "snakelist-synced.html"
RDB = ROOT / "data" / "sci-status-rdb.json"
OUT = ROOT / "data" / "sci-status.json"
FOSSIL_FAMILIES = {"Dinilysiidae", "Lapparentophiidae", "Madtsoiidae", "Nigerophiidae", "Palaeophiidae", "Parviraptoridae", "Simoliophiidae"}

SOURCES = {
    "rdb": {"title": "The Reptile Database - species accounts (Reproduction)", "publisher": "Uetz, P., Freed, P. & Hošek, J. (eds.)",
            "url": "https://reptile-database.reptarium.cz/"},
    "zimin2022": {"title": "A global analysis of viviparity in squamates highlights its prevalence in cold climates",
                  "authors": "Zimin, A., Zimin, S.V., Shine, R. et al.", "publisher": "Global Ecology and Biogeography 31: 2437-2452", "year": 2022,
                  "url": "https://doi.org/10.1111/geb.13598"},
    "takeuchi2018": {"title": "Evolution of nuchal glands, unusual defensive organs of Asian natricine snakes (Serpentes: Colubridae), inferred from a molecular phylogeny",
                     "authors": "Takeuchi, H., Savitzky, A.H., Ding, L. et al.", "publisher": "Ecology and Evolution 8: 10219-10232", "year": 2018,
                     "url": "https://doi.org/10.1002/ece3.4497"},
    "hutchinson2007": {"title": "Dietary sequestration of defensive steroids in nuchal glands of the Asian snake Rhabdophis tigrinus",
                       "authors": "Hutchinson, D.A., Mori, A., Savitzky, A.H. et al.", "publisher": "PNAS 104: 2265-2270", "year": 2007,
                       "url": "https://doi.org/10.1073/pnas.0610785104"},
    "yoshida2020": {"title": "Dramatic dietary shift maintains sequestered toxins in chemically defended snakes",
                    "authors": "Yoshida, T., Ujiie, R., Savitzky, A.H. et al.", "publisher": "PNAS 117: 5964-5969", "year": 2020,
                    "url": "https://doi.org/10.1073/pnas.1919065117"},
    "anita2025": {"title": "Morphology and chemical composition of the nuchal glands of Indonesian snakes with a description of a novel type of glands",
                  "authors": "Anita, S. et al.", "publisher": "Journal of Morphology 286: e70071", "year": 2025,
                  "url": "https://doi.org/10.1002/jmor.70071"},
    "fukuda2025": {"title": "A comparative study of prey-handling behavior of the Chiwen keelback snake (Rhabdophis chiwen) feeding on earthworms and firefly larvae",
                   "authors": "Fukuda, M., Chen, Q., Cao, C. & Mori, A.", "publisher": "Current Zoology 71: 573-580", "year": 2025,
                   "url": "https://doi.org/10.1093/cz/zoaf001"},
    "williams2004": {"title": "A resistant predator and its toxic prey: persistence of newt toxin leads to poisonous (not venomous) snakes",
                     "authors": "Williams, B.L., Brodie, E.D. Jr & Brodie, E.D. III", "publisher": "Journal of Chemical Ecology 30: 1901-1919", "year": 2004,
                     "url": "https://doi.org/10.1023/B:JOEC.0000045585.77875.09"},
}

T18 = "Takeuchi et al. 2018, Table 1"
GL = "Has nuchal glands that store toxins (bufadienolides) taken from its prey"
POISON_LIT = {  # id: (value, [sources], note) - only what the papers say for that species (names as on SnakeList)
    "rhabdophis-tigrinus": ("poisonous", ["hutchinson2007", "takeuchi2018"], GL + ": toads it eats (Hutchinson et al. 2007)."),
    "rhabdophis-ceylonensis": ("poisonous", ["takeuchi2018"], GL.replace(" taken from its prey", "") + " (listed as Balanophis ceylonensis, %s)." % T18),
    "rhabdophis-plumbicolor": ("poisonous", ["takeuchi2018"], "Has nuchal glands (listed as Macropisthodon plumbicolor, %s)." % T18),
    "rhabdophis-rhodomelas": ("poisonous", ["takeuchi2018", "anita2025"], "Has nuchal glands (listed as Macropisthodon rhodomelas, %s; found in some Sumatran specimens by Anita et al. 2025)." % T18),
    "rhabdophis-flaviceps": ("poisonous", ["anita2025", "takeuchi2018"], "Nuchal glands found and toad toxins (bufadienolides) identified in their fluid (Anita et al. 2025); not every individual has visible glands."),
    "rhabdophis-subminiatus": ("poisonous", ["takeuchi2018", "anita2025"], "Has nuchal glands holding toad toxins (bufadienolides) (%s; Anita et al. 2025)." % T18),
    "rhabdophis-adleri": ("poisonous", ["takeuchi2018"], "Listed with nuchal glands in %s (citing Mori et al. 2016); an older diagnosis quoted by The Reptile Database says it has none." % T18),
    "rhabdophis-callichroma": ("poisonous", ["takeuchi2018"], "Has nuchal glands (listed as R. callichromus, %s)." % T18),
    "rhabdophis-himalayanus": ("poisonous", ["takeuchi2018"], "Has nuchal glands (%s)." % T18),
    "rhabdophis-nigrocinctus": ("poisonous", ["takeuchi2018"], "Has nuchal glands (%s)." % T18),
    "rhabdophis-nuchalis": ("poisonous", ["takeuchi2018", "yoshida2020"], "Has nucho-dorsal glands with toxins taken mainly from fireflies it eats (Yoshida et al. 2020)."),
    "rhabdophis-pentasupralabialis": ("poisonous", ["takeuchi2018", "yoshida2020"], "Has nucho-dorsal glands with toxins taken mainly from fireflies it eats (Yoshida et al. 2020)."),
    "rhabdophis-leonardi": ("poisonous", ["takeuchi2018", "yoshida2020"], "Has nucho-dorsal glands with toxins taken mainly from fireflies it eats (Yoshida et al. 2020)."),
    "rhabdophis-chiwen": ("poisonous", ["fukuda2025"], "Stores toxins (cardiotonic steroids) from firefly larvae in its nucho-dorsal glands (Fukuda et al. 2025)."),
    "thamnophis-sirtalis": ("poisonous", ["williams2004"], "Garter snakes that eat toxic rough-skinned newts keep the newts' tetrodotoxin in their liver for a month or more, "
                            "enough to harm a bird or mammal that eats them (Williams et al. 2004). Only populations that eat these newts carry the toxin."),
    # glands reported absent
    "rhabdophis-chrysargos": ("non-poisonous", ["takeuchi2018", "anita2025"], "Nuchal glands reported absent (%s; Anita et al. 2025)." % T18),
    "rhabdophis-conspicillatus": ("non-poisonous", ["takeuchi2018"], "Nuchal glands reported absent (%s)." % T18),
    "rhabdophis-spilogaster": ("non-poisonous", ["takeuchi2018"], "Nuchal glands reported absent (%s)." % T18),
    "fowlea-melanzostus": ("non-poisonous", ["anita2025"], "No nuchal glands found in the specimens examined by Anita et al. 2025."),
    "xenochrophis-trianguligerus": ("non-poisonous", ["anita2025"], "No nuchal glands found in the specimens examined by Anita et al. 2025."),
    "tropidonophis-mairii": ("non-poisonous", ["anita2025"], "No nuchal glands found in the specimen examined by Anita et al. 2025."),
    "tropidonophis-doriae": ("non-poisonous", ["anita2025"], "No nuchal glands found in the specimen examined by Anita et al. 2025."),
    # conflicting / not known in the same table
    "rhabdophis-murudensis": ("unknown", ["takeuchi2018"], "Sources disagree on whether it has nuchal glands (%s)." % T18),
    "rhabdophis-swinhonis": ("unknown", ["takeuchi2018"], "Sources disagree on whether it has nuchal glands (%s)." % T18),
}
for _i in ("akraios", "angeli", "auriculatus", "barbouri", "chrysargoides", "guangdongensis", "lineatus"):
    POISON_LIT["rhabdophis-" + _i] = ("unknown", ["takeuchi2018"], "Whether it has nuchal glands is not known (%s)." % T18)

# where the two reproduction sources disagree, the answer after checking (value, note); anything not here stays "unknown"
CONFLICT_FIX = {}
# Reptile Database rows that mention both modes, read by hand (value, why); anything not here stays "unknown"
RDB_FIX = {
    "leptodeira-annulata": ("eggs", "The row says \"oviparous\"; its later \"give birth to young\" is about females storing sperm for years, not live birth."),
}

TOXIC_PREY = re.compile(r"\b(toads?|newts?|firefl\w*|Taricha|poison[- ]dart frogs?|dendrobatid\w*)\b", re.I)
TOXIN_WORDS = re.compile(r"nuchal|poisonous|bufadienol|tetrodotoxin|sequester", re.I)


def cards():
    s = APP.read_text(encoding="utf8")
    idx = [m.start() for m in re.finditer(r'<div class="card" data-id="', s)]
    out = []
    for n, i in enumerate(idx):
        j = idx[n + 1] if n + 1 < len(idx) else i + 6000
        blk = s[i:min(j, i + 6000)]
        m = re.match(r'<div class="card" data-id="([^"]+)"([^>]*)>', blk)
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(2)))
        sc = re.search(r'<div class="card-sci">([^<]*)</div>', blk)
        out.append({"id": m.group(1), "family": a.get("family", ""), "venomous": a.get("venomous") == "1",
                    "sci": sc.group(1).strip() if sc else ""})
    return s, out


EGG_RX = re.compile(r"\boviparous|\boviparity|\blays?\b.{0,30}\beggs?|\begg-laying", re.I)
LIVE_RX = re.compile(r"\b(?:ovo)?viviparous|\bviviparity|live young|live birth|gives? birth|live-bearing|eggs hatch inside", re.I)
# a Reptile Database row that names one mode and mentions the other only as a caveat ("although sometimes reported...",
# "typically oviparous but some females...", "other species in the genus are...") keeps its main statement
CAVEAT_RX = re.compile(r"although|sometimes|occasionally|typically|some (?:females|authors|populations)|facultative|reversib|other species|"
                       r"reported|erroneous|in error|annotated|considered", re.I)


def repro_of_text(t):
    """eggs / live / both / uncertain / conflict / None from an English sentence or a Reptile Database row"""
    l = t.lower()
    if re.search(r"\bor give live birth|\bbimodal|both (?:oviparous|egg)|known to have both|oviparous and (?:ovo)?viviparous|(?:ovo)?viviparous and oviparous", l): return "both"
    if re.search(r"oviparous or (?:ovo)?viviparous|(?:ovo)?viviparous or (?:ovo)?ovi?parous|\bovoviparous", l): return "uncertain"  # "X or Y" (old compilations)
    egg, live = bool(EGG_RX.search(l)), bool(LIVE_RX.search(l))
    if egg and live: return "conflict"
    return "eggs" if egg else "live" if live else None


def first_mode(t):
    e, v = EGG_RX.search(t), LIVE_RX.search(t)
    if e and (not v or e.start() < v.start()): return "eggs"
    return "live" if v else None


def rdb_repro(rec):
    """(value, level, text) from a Reptile Database "Reproduction" row, or None when it says nothing about the mode"""
    t = ((rec or {}).get("repro") or "").strip()
    if not t: return None
    t = re.sub(r"\(ovo-\)\s*viparous", "ovoviviparous", t)   # Montivipera rows: "(ovo-) viparous."
    bare = re.sub(r"\([^)]*\)", " ", t)                      # without the bracketed remarks (citations, imputation notes)
    main = re.split(r"[;.]", bare, maxsplit=1)[0]
    v = repro_of_text(main)
    if v is None: v = repro_of_text(bare)
    if v is None: return None
    if v == "uncertain": return ("unknown", None, "The Reptile Database: \"%s\" (either mode - not settled)" % t[:160])
    if v == "conflict":
        if not CAVEAT_RX.search(main): return ("conflict", None, t)
        v = first_mode(main)
    if v in ("eggs", "live"):
        other = "live" if v == "eggs" else "eggs"
        rest = t.replace(main, " ", 1)
        if (LIVE_RX if other == "live" else EGG_RX).search(rest) and not re.search(r"imput", rest, re.I) or (
                re.search(r"imput", rest, re.I) and (LIVE_RX if other == "live" else EGG_RX).search(re.sub(r"\([^)]*imput[^)]*\)", " ", rest))):
            if not CAVEAT_RX.search(t): return ("conflict", None, t)
    if re.search(r"presumabl|probabl|likely|possibl|\?|assumed|suspected", main, re.I):
        return ("unknown", None, "The Reptile Database: \"%s\" (not confirmed)" % main.strip())
    lvl = "genus" if re.search(r"(?<!not )imput", t, re.I) else "species"   # "(not imputed, fide Zimin et al. 2022)" = documented
    return (v, lvl, t)


def account_text(d):
    return json.dumps(d.get("sections", {}), ensure_ascii=False) + json.dumps(d.get("facts", {}), ensure_ascii=False)


def main():
    app, cs = cards()
    rdb = json.loads(RDB.read_text()) if RDB.exists() else {}
    acc = {}
    for f in glob.glob(str(ROOT / "data" / "species-info" / "*.json")):
        try: acc[pathlib.Path(f).stem] = json.load(open(f, encoding="utf8"))
        except Exception: pass
    species, conflicts = {}, []
    cov = {"species": len(cs), "repro": {}, "poison": {}, "rdb_fetched": sum(1 for c in cs if c["id"] in rdb and not rdb[c["id"]].get("error")),
           "rdb_found": sum(1 for c in cs if (rdb.get(c["id"]) or {}).get("found")), "rdb_repro_row": sum(1 for c in cs if (rdb.get(c["id"]) or {}).get("repro"))}
    for c in cs:
        cid, fossil = c["id"], c["family"] in FOSSIL_FAMILIES
        a = acc.get(cid) or {}
        rec = {}
        # ---- reproduction
        av = None
        ft = ((a.get("facts") or {}).get("reproduction") or {}).get("text")
        if ft:
            v = repro_of_text(ft)
            if v and v != "conflict": av = (v, ft)
        rv = rdb_repro(rdb.get(cid)) if not fossil else None
        if rv and rv[0] == "conflict" and cid in RDB_FIX: rv = (RDB_FIX[cid][0], "species", rdb[cid]["repro"])
        rtxt = ((rdb.get(cid) or {}).get("repro") or "")
        ovo = "acct" if ft and re.search(r"eggs hatch inside|ovovivipar", ft, re.I) else "rdb" if re.search(r"ovovivipar", rtxt, re.I) else None
        r = {"value": "unknown", "level": None, "src": []}
        if fossil:
            r["note"] = "Known only from fossils: how it reproduced is not known."
        elif av and rv and rv[0] not in ("unknown", "conflict") and rv[0] != av[0] and not (rv[1] == "genus"):
            fix = CONFLICT_FIX.get(cid)
            if "both" in (av[0], rv[0]):
                r = {"value": "both", "level": "species", "src": ["acct", "rdb"], "note": "Documented to lay eggs in some places and give birth to live young in others."}
            elif fix:
                r = {"value": fix[0], "level": "species", "src": ["acct", "rdb"], "note": fix[1]}
            else:
                conflicts.append((cid, av[1], rtxt)); r["note"] = "Sources disagree (%s / The Reptile Database: %s)." % (av[1], rtxt[:80])
        elif av:
            r = {"value": av[0], "level": "species", "src": ["acct"] + (["rdb"] if rv and rv[0] == av[0] else []), "text": av[1]}
        elif rv and rv[0] == "conflict":
            conflicts.append((cid, "", rtxt)); r["note"] = "The Reptile Database row mentions both modes: %s" % rtxt[:120]
        elif rv and rv[0] != "unknown":
            r = {"value": rv[0], "level": rv[1], "src": ["rdb"] + (["zimin2022"] if rv[1] == "genus" else [])}
            if rv[1] == "genus": r["note"] = "Estimated for this species from its relatives (imputed) in Zimin et al. 2022, as listed by The Reptile Database - not yet observed in the species itself."
        elif rv:
            r["note"] = rv[2]
        if rtxt and "rdb" in r.get("src", []): r["rdb"] = rtxt[:300]
        if r["value"] == "live" and ovo and ovo in r.get("src", []): r["ovo"] = ovo  # who uses the word (the note on the page says so)
        rec["repro"] = r
        # ---- poison
        if cid in POISON_LIT:
            v, src, note = POISON_LIT[cid]
            p = {"value": v, "level": "species", "src": src, "note": note}
        elif fossil:
            p = {"value": "unknown", "level": None, "src": [], "note": "Known only from fossils."}
        elif a and a.get("status") != "limited":
            t = account_text(a)
            if TOXIN_WORDS.search(t):
                p = {"value": "unknown", "level": None, "src": [], "note": "Its account mentions toxins: needs checking before SnakeList says either way."}
                conflicts.append((cid, "poison words in account", TOXIN_WORDS.search(t).group(0)))
            elif TOXIC_PREY.search(t):
                p = {"value": "unknown", "level": None, "src": ["acct"], "note": "It eats %s, which are toxic; whether it keeps their toxins in its body has not been studied in SnakeList's sources." % TOXIC_PREY.search(t).group(1).lower()}
            else:
                p = {"value": "non-poisonous", "level": "species", "src": ["acct", "takeuchi2018"],
                     "note": "No toxin glands or toxins kept from prey are reported for it. Nuchal glands - defensive toxin glands in the skin - are known in only 17 snake species, all Asian keelbacks (Takeuchi et al. 2018)."}
        else:
            p = {"value": "unknown", "level": None, "src": []}  # not checked: most snakes have never been studied for this
        rec["poison"] = p
        species[cid] = rec
    for k in ("repro", "poison"):
        for x in species.values():
            key = x[k]["value"] + ("/" + x[k]["level"] if x[k].get("level") else "")
            cov[k][key] = cov[k].get(key, 0) + 1
    cov["repro_ovo_note"] = sum(1 for x in species.values() if x["repro"].get("ovo"))
    data = {"_about": __doc__.strip().split("\n\n")[0] + " Generated by tools/sci_status.py - do not edit by hand.",
            "_sources": SOURCES, "_coverage": cov, "_conflicts": [{"id": a, "account": b, "rdb": c} for a, b, c in conflicts], "species": species}
    OUT.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf8")
    # ---- compact lists for the checklist (#sci-data)
    lists = {"eggs": [], "live": [], "both": [], "ovo": [], "pois": [], "npois": [], "rg": []}
    for cid, x in species.items():
        rv = x["repro"]["value"]
        if rv in ("eggs", "live", "both"): lists[rv].append(cid)
        if x["repro"].get("level") == "genus": lists["rg"].append(cid)
        if x["repro"].get("ovo"): lists["ovo"].append(cid)
        if x["poison"]["value"] == "poisonous": lists["pois"].append(cid)
        if x["poison"]["value"] == "non-poisonous": lists["npois"].append(cid)
    blob = json.dumps({k: sorted(v) for k, v in lists.items()}, separators=(",", ":"))
    tag = '<script type="application/json" id="sci-data">' + blob + "</script>"
    if 'id="sci-data"' in app:
        app = re.sub(r'<script type="application/json" id="sci-data">.*?</script>', lambda m: tag, app, count=1, flags=re.S)
    else:
        anchor = '<script type="application/json" id="trait-data">'
        assert anchor in app, "trait-data block not found"
        app = app.replace(anchor, tag + "\n" + anchor, 1)
    APP.write_text(app, encoding="utf8")
    print(json.dumps(cov, indent=1))
    print("conflicts:", len(conflicts))
    for x in conflicts[:60]: print("  ", x[0], "|", x[1][:70], "|", x[2][:110])
    print("sci-data", len(blob), "bytes")


if __name__ == "__main__":
    main()
