#!/usr/bin/env python3
"""Compare each species' countries on SnakeList with its published native range, and write the sourced additions.

Why (v7.07): the countries on SnakeList's cards (data-countries) come from records of the species, and for some
species they miss part of the published native range (a species native to Mexico did not show up when you filtered
Mexico). This script measures that gap and lists the countries that a source adds.

Sources compared
  - The Reptile Database, each species' "Distribution" row (data/rdb-distribution.json, fetched by
    tools/rdb_distribution_fetch.py on 14 Dec 2026). Uses the CURRENT taxonomy.
  - GARD 1.7 expert range maps (Roll et al. 2017; Caetano et al. 2022; CC0), as already drawn by the map in
    data/ranges/<id>.json ("s": "g"). Cut to the map's land, simplified.
  - WHO 2017 antivenom guidelines, Annex 5 Appendix 1 (data/danger.json "who" areas, from
    data/danger-sources/who2017-appendix1.json). Uses the taxonomy of 2017.

A country is ADDED to a species only when
  1. The Reptile Database's Distribution row names it as a place the species lives (sentences or clauses that say
     introduced, doubtful, possibly, probably, "?", erroneous, extinct, historical, absent, "not" are skipped; "Type
     locality" lines are skipped; ambiguous names such as Congo, Korea, Virgin Islands, Jersey are never guessed), and
  2. a second source agrees: the GARD range covers part of that country (at least 0.02 square degrees, about
     250 km2, or 2% of the range), or WHO 2017 lists the species there, and
  3. it is not already on the card, not a place the species was introduced to (SnakeList's INVASIVE/INTRODUCED
     tables), and the species is not a fossil or extinct.
Countries the Reptile Database names with no second source are listed in the report ("rdb_only"), not added.
WHO 2017 countries that neither the card nor the Reptile Database's current distribution include are written to
"who_outside" (the species page explains them: WHO 2017 used the names of 2017, and some species were split since).

Output: data/range-additions.json (read by tools/apply_range_additions.py, build_species.py and the tests).
Run: python3 tools/range_gaps.py [--report path.json]
"""
import json, os, re, sys, datetime, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shapely
from shapely.geometry import Polygon, MultiPolygon
from shapely import STRtree

APP = "snakelist-synced.html"
OUT = "data/range-additions.json"
MIN_AREA = 0.02     # square degrees of a GARD range inside a country to count as "GARD covers it"
MIN_FRAC = 0.02     # ... or this share of the whole range
# Countries a source names but SnakeList knows the species no longer lives in: never added (reason kept in the output)
EXCLUDE = {("crotalus-horridus", "Canada"): "Extirpated in Canada (Ontario): COSEWIC status 'Extirpated' for the Timber Rattlesnake; The Reptile Database still lists Canada (Ontario) as part of its range"}
# p20: countries the sourced country audit took off a card (data/country-corrections.json: remove / introduced / historical)
import country_corrections  # noqa: E402
EXCLUDE.update(country_corrections.off_pairs())
SKIP_NAMES = {"Crimea", "Southern Kuril Islands", "Jersey"}   # disputed / ambiguous: never added automatically

# The Reptile Database's spellings -> SnakeList's country names
ALIAS = {"USA": "United States", "U.S.A.": "United States", "United States of America": "United States",
         "Czech Republic": "Czechia", "Côte d'Ivoire": "Ivory Coast", "Cote d'Ivoire": "Ivory Coast", "Côte d’Ivoire": "Ivory Coast",
         "Burma": "Myanmar", "Swaziland": "Eswatini", "Macedonia": "North Macedonia", "Trinidad": "Trinidad and Tobago",
         "Tobago": "Trinidad and Tobago", "Bosnia": "Bosnia and Herzegovina", "Herzegovina": "Bosnia and Herzegovina",
         "Antigua": "Antigua and Barbuda", "Barbuda": "Antigua and Barbuda", "St. Lucia": "Saint Lucia", "St Lucia": "Saint Lucia",
         "St. Vincent": "Saint Vincent and the Grenadines", "St Vincent": "Saint Vincent and the Grenadines",
         "São Tomé": "Sao Tome and Principe", "Sao Tomé": "Sao Tome and Principe", "São Tome": "Sao Tome and Principe",
         "Sao Tome": "Sao Tome and Principe", "Príncipe": "Sao Tome and Principe", "Principe": "Sao Tome and Principe",
         "Guinea Bissau": "Guinea-Bissau", "East Timor": "Timor-Leste", "Timor Leste": "Timor-Leste", "Brunei Darussalam": "Brunei",
         "Republic of Congo": "Republic of the Congo", "Congo (Brazzaville)": "Republic of the Congo",
         "Congo-Brazzaville": "Republic of the Congo", "Democratic Republic of Congo": "Democratic Republic of the Congo",
         "Congo (Kinshasa)": "Democratic Republic of the Congo", "Zaire": "Democratic Republic of the Congo",
         "DR Congo": "Democratic Republic of the Congo", "D.R. Congo": "Democratic Republic of the Congo",
         "The Gambia": "Gambia", "Viet Nam": "Vietnam", "Lao PDR": "Laos", "Curacao": "Curaçao", "St. Barthelemy": "Saint Barthélemy",
         "Saint Barthelemy": "Saint Barthélemy", "U.S. Virgin Islands": "US Virgin Islands", "Turks and Caicos": "Turks and Caicos Islands",
         "Turks & Caicos": "Turks and Caicos Islands", "Federated States of Micronesia": "Micronesia", "Türkiye": "Turkey",
         "West Bank": "Palestine", "Gaza": "Palestine", "Persia": "Iran", "Kirghizia": "Kyrgyzstan", "Kirgizia": "Kyrgyzstan",
         "Kyrgyz Republic": "Kyrgyzstan", "Byelorussia": "Belarus", "Moldavia": "Moldova", "Republic of Korea": "South Korea",
         "Hispaniola": None, "Korea": None, "Virgin Islands": None, "Congo": None}
NOT_BEFORE = re.compile(r"(?:New|Papua New|Equatorial|French|American|Western|South|North|Northern|Gulf of|Bay of|Sea of|Lake|Upper|Lower|Little|Great|Rio|River|Baja)\s+$")
NOT_AFTER = re.compile(r"^\s*(?:River|Valley|Delta|Basin|Inland|Desert|Sea|Gulf|Strait|Bank|Antilles)")
UNSURE = re.compile(r"\?|doubt|possibl|probabl|erroneous|error|confirm|uncertain|question|historic|extinct|extirpat|introduc|"
                    r"\bnot\b|absent|exclud|except|perhaps|likely|expected|may occur|might|reported|record[s]? from|unverified|dubious|"
                    r"fide|accidental|vagrant|captiv|escaped|feral|trade|translocat|released|imported|sight", re.I)


def plain(t):
    return re.sub(r"\s+", " ", t).strip()


def load_cards():
    s = open(APP, encoding="utf-8").read()
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", s).group(1))
    fossils = set(re.findall(r'"([a-z0-9-]+)"', s.split("// prehistoric snakes known only from fossil bones", 1)[1].split("]", 1)[0]))
    extinct = set(re.findall(r'"([a-z0-9-]+)": "(?:Extinct|Possibly extinct)', s.split("const EXTINCT = ", 1)[1].split("};", 1)[0]))
    intro = {}
    for name in ("INVASIVE", "INTRODUCED"):
        blk = s.split("var %s = {" % name, 1)[1].split("};", 1)[0]
        for m in re.finditer(r'"([a-z0-9-]+)":\s*\[(.*?)\](?=,\s*"[a-z0-9-]+":|\s*$)', blk, re.S):
            intro.setdefault(m.group(1), set()).update(re.findall(r'(?:name|area):\s*"([^"]*)"', m.group(2)))
    cards = []
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.*?)<div class="card-bottom">', s, re.S):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        sci = re.search(r'<div class="card-sci">(.*?)</div>', m.group(2))
        nm = re.search(r'<div class="card-name( is-sci)?">(.*?)</div>', m.group(2))
        cards.append({"id": a["id"], "sci": (sci.group(1) if sci else nm.group(2) if nm else ""), "name": nm.group(2) if nm else "",
                      "countries": [x for x in a.get("countries", "").split("|") if x],
                      "added": [x for x in a.get("cadd", "").split("|") if x],
                      "continents": [x for x in a.get("continents", "").split("|") if x],
                      "fossil": a["id"] in fossils, "extinct": a["id"] in extinct,
                      "intro": intro.get(a["id"], set()) | {x.strip() for x in re.split(r"\||, | and ", html.unescape(a.get("introduced", ""))) if x.strip()}})
    return iso, cards


def rdb_countries(text, names):
    """[(country, clause)] the Reptile Database's Distribution text names with certainty, and [(country, clause)] it names
    only with a doubt (introduced, '?', possibly...)"""
    sure, unsure = {}, {}
    alias = {n: n for n in names}
    alias.update({k: v for k, v in ALIAS.items() if v is None or v in names})
    usa = re.search(r"\bUSA\b|United States|Florida|Alabama|Carolina|Tennessee|Texas", text)
    for line in text.split("\n"):
        line = re.split(r"Type locality", line, maxsplit=1)[0]
        if re.match(r"\s*(?:Type|Holotype|Syntype|Lectotype|Neotype)", line): continue
        # clauses: split on ; and on commas/semicolons outside brackets
        depth, cur, clauses = 0, "", []
        for ch in line:
            if ch in "([": depth += 1
            elif ch in ")]": depth = max(0, depth - 1)
            if ch in ";," and depth == 0:
                clauses.append(cur); cur = ""
            else:
                cur += ch
        clauses.append(cur)
        line_unsure = bool(re.match(r"\s*(?:introduced|\[?introduced|record[s]? from|doubtful|erroneous)", line, re.I))
        for cl in clauses:
            head = re.split(r"[(\[]", cl, maxsplit=1)[0]   # the words before a bracket: the country; the bracket: its provinces
            inner = cl[len(head):]
            for k in sorted(alias, key=len, reverse=True):
                for mm in re.finditer(r"(?<![\w-])%s(?![\w-])" % re.escape(k), head):
                    if NOT_BEFORE.search(head[max(0, mm.start() - 14):mm.start()]): continue
                    if NOT_AFTER.search(head[mm.end():mm.end() + 10]): continue
                    if k == "Georgia" and usa: continue
                    if k == "Sudan" and re.search(r"(?:\bS|[Ss]outh(?:ern)?)\.?\s+$", head[max(0, mm.start() - 10):mm.start()]): break  # "S Sudan": Sudan or South Sudan?
                    v = alias[k]
                    if v is None or v in SKIP_NAMES: break
                    # the country's own clause decides: "Peru ?" / "possibly Peru" / "Peru (introduced)" are not sure.
                    # A doubt about a province inside the bracket ("Mexico (Chiapas ?)") is not a doubt about the country.
                    whole_doubt = UNSURE.search(head) or re.match(r"\s*[(\[]\s*(?:introduc|\?|doubt|possibl|probabl|erroneous|extinct|historic)", inner, re.I)
                    tgt = unsure if (whole_doubt or line_unsure) else sure
                    tgt.setdefault(v, plain(cl)[:160])
                    break
                head = re.sub(r"(?<![\w-])%s(?![\w-])" % re.escape(k), " ", head)  # longest names first: "Papua New Guinea" before "Guinea"
    for v in list(unsure):
        if v in sure: del unsure[v]
    return sure, unsure


def gard_overlap(ids, iso):
    """id -> {country: (area in square degrees, share of the range)} for the species whose map range is GARD's"""
    from fix_state_borders import load, country_land
    _, G = load()
    pb = G["prebuilt"]
    land = country_land(pb["poly"], pb.get("scale", 100))
    code_name = {}
    for n, c in iso.items(): code_name.setdefault(c, n)
    codes = [c for c in land if c in code_name]
    geoms = [land[c] for c in codes]
    tree = STRtree(geoms)
    out = {}
    for i in ids:
        p = os.path.join("data", "ranges", i + ".json")
        if not os.path.exists(p): continue
        d = json.load(open(p))
        if d.get("s") != "g": continue
        k = d.get("k", 100); ps = []
        for rings in d["p"]:
            rs = []
            for f in rings:
                x = y = 0; r = []
                for j in range(0, len(f), 2):
                    x += f[j]; y += f[j + 1]; r.append((x / k, y / k))
                if len(set(r)) >= 3: rs.append(r)
            if rs: ps.append(Polygon(rs[0], rs[1:]))
        if not ps: continue
        g = shapely.make_valid(MultiPolygon(ps) if len(ps) > 1 else ps[0])
        tot = g.area or 1e-9
        res = {}
        for j in tree.query(g, predicate="intersects"):
            try: a = g.intersection(geoms[j]).area
            except shapely.errors.GEOSException: a = 0
            if a > 0: res[code_name[codes[j]]] = (round(a, 4), round(a / tot, 4))
        out[i] = res
    return out


def main():
    rep_path = sys.argv[sys.argv.index("--report") + 1] if "--report" in sys.argv else None
    iso, cards = load_cards()
    names = set(iso)
    rdb = json.load(open("data/rdb-distribution.json"))
    danger = json.load(open("data/danger.json"))["species"]
    live = [c for c in cards if not c["fossil"] and not c["extinct"]]
    # WHO lines for a group of countries ("Kazakhstan, Kyrgyzstan, Tajikistan, Uzbekistan and Turkmenistan") do not say
    # which of them each snake lives in: those countries are not used as WHO evidence (nor in who_outside)
    # (the four such lines in WHO 2017 Appendix 1; checked by hand in data/danger-sources/who2017-appendix1.json)
    who_grouped = {"Aruba", "Saint Lucia", "Trinidad and Tobago", "Belarus", "Estonia", "Latvia", "Lithuania", "Moldova",
                   "Kazakhstan", "Kyrgyzstan", "Tajikistan", "Uzbekistan", "Turkmenistan", "Kuwait", "Qatar"}
    gard = gard_overlap([c["id"] for c in live], iso)
    adds, rdb_only, who_out, unsure_all, card_not_rdb, excluded = {}, {}, {}, {}, {}, {}
    st = {"cards": len(cards), "living": len(live), "rdb_with_distribution": 0, "gard_ranges": len(gard),
          "species_missing_rdb_country": 0, "rdb_countries_missing": 0, "species_added": 0, "countries_added": 0,
          "added_with_gard": 0, "added_with_who": 0, "rdb_only_not_added": 0, "species_missing_who_country": 0,
          "who_countries_missing": 0, "who_outside_rdb": 0, "species_card_country_not_in_rdb": 0,
          "who_grouped_countries_ignored": sorted(who_grouped)}
    for c in live:
        recs = [x for x in c["countries"] if x not in c["added"]]   # the record countries (before any earlier run's additions)
        r = rdb.get(c["id"]) or {}
        dist = r.get("dist") or ""
        who = ((danger.get(c["id"]) or {}).get("who") or {}).get("areas") or []
        who = [w for w in who if w in names and w not in who_grouped]
        sure, unsure = rdb_countries(dist, names) if dist else ({}, {})
        if dist: st["rdb_with_distribution"] += 1
        miss = [n for n in sure if n not in recs and n not in c["intro"]]
        if miss:
            st["species_missing_rdb_country"] += 1; st["rdb_countries_missing"] += len(miss)
        if dist:
            extra = [n for n in recs if n not in sure and n not in unsure]
            if extra and sure:
                card_not_rdb[c["id"]] = extra; st["species_card_country_not_in_rdb"] += 1
        wmiss = [w for w in who if w not in recs]
        if wmiss: st["species_missing_who_country"] += 1; st["who_countries_missing"] += len(wmiss)
        g = gard.get(c["id"], {})
        for n in miss:
            if (c["id"], n) in EXCLUDE:
                excluded.setdefault(c["id"], []).append({"country": n, "why": EXCLUDE[(c["id"], n)]}); continue
            ga = g.get(n)
            gok = bool(ga) and (ga[0] >= MIN_AREA or ga[1] >= MIN_FRAC)
            wok = n in who
            if gok or wok:
                e = {"country": n, "source": "rdb", "rdb": sure[n]}
                also = []
                if gok: also.append("gard"); st["added_with_gard"] += 1
                if wok: also.append("who2017"); st["added_with_who"] += 1
                e["also"] = also
                adds.setdefault(c["id"], []).append(e)
            else:
                rdb_only.setdefault(c["id"], []).append({"country": n, "rdb": sure[n], "gard": list(ga) if ga else None})
                st["rdb_only_not_added"] += 1
        if unsure: unsure_all[c["id"]] = unsure
        # WHO 2017 places that the current sources do not include for this species (old, broader names)
        wo = [w for w in who if w not in recs and w not in sure and w not in c["intro"]]
        if wo and dist:
            short = plain(dist.split("Type locality")[0]).rstrip(" ,;.")
            if len(short) > 140: short = short[:140].rsplit(" ", 1)[0] + "..."
            who_out[c["id"]] = {"areas": wo, "url": r.get("url", ""), "rdb_short": short}
            note = r.get("note") or ""
            if re.search(r"split|restricted|separate species|revalidat|former(?:ly)? (?:considered|widespread)", note, re.I):
                first = re.split(r"(?<=[a-z0-9)]\.)\s+(?=[A-Z])", note.strip())[0]
                who_out[c["id"]]["why"] = "The Reptile Database: \u201c%s\u201d" % first.rstrip(".") + "."
            st["who_outside_rdb"] += 1
    st["species_added"] = len(adds); st["countries_added"] = sum(len(v) for v in adds.values())
    out = {
        "_about": ("Native countries added to SnakeList species from their published distribution (v7.07). Each species' countries on "
                   "SnakeList come from records of it; a country is added here only when The Reptile Database's Distribution row names it "
                   "as native AND a second source agrees (GARD 1.7 expert range map, or WHO 2017). Generated by tools/range_gaps.py - "
                   "do not edit by hand; applied to the cards by tools/apply_range_additions.py."),
        "_generated": datetime.date.today().isoformat(),
        "_sources": {
            "rdb": {"title": "The Reptile Database, species accounts (Distribution)", "authors": "Uetz, P., Freed, P., Aguilar, R., Reyes, F., Kudera, J. & Hošek, J. (eds.)",
                    "url": "https://reptile-database.reptarium.cz/", "accessed": "2026-12-14"},
            "gard": {"title": "GARD 1.7 - Global Assessment of Reptile Distributions (expert range maps)", "authors": "Roll, U. et al. 2017 (Nature Ecology & Evolution 1: 1677-1682); Caetano, G. H. O. et al. 2022 (PLoS Biology)",
                     "url": "https://zenodo.org/records/6499637", "licence": "CC0"},
            "who2017": {"title": "Guidelines for the production, control and regulation of snake antivenom immunoglobulins (WHO TRS 1004, Annex 5), Appendix 1",
                        "authors": "World Health Organization", "year": 2017,
                        "url": "https://cdn.who.int/media/docs/default-source/biologicals/blood-products/document-migration/antivenomglrevwho_trs_1004_web_annex_5.pdf"}},
        "_stats": st,
        "species": {k: adds[k] for k in sorted(adds)},
        "who_outside": {k: who_out[k] for k in sorted(who_out)},
        "excluded": excluded,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=False)
        f.write("\n")
    if rep_path:
        json.dump({"stats": st, "rdb_only": rdb_only, "unsure": unsure_all, "card_not_rdb": card_not_rdb,
                   "adds": adds, "who_outside": who_out}, open(rep_path, "w"), ensure_ascii=False, indent=1)
    print(json.dumps(st, indent=1))


if __name__ == "__main__":
    main()
