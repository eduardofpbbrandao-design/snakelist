#!/usr/bin/env python3
"""SnakeList extinct-snake catalogue from the Paleobiology Database (D19-CAT-EXTINCT).

Three steps, each idempotent:

  python3 tools/fossil_catalog.py fetch   # download PBDB snake taxa, occurrences, references -> data/fossil-catalog/pbdb-*.json
  python3 tools/fossil_catalog.py build   # compare with the app's cards -> data/fossil-catalog.json (decisions + page data)
  python3 tools/fossil_catalog.py apply   # change snakelist-synced.html (see below); then run build-site.py
  python3 tools/fossil_catalog.py all     # build + apply (uses the cached download)

What counts as an extinct species that gets a card ("add"): a species-rank taxon in PBDB under
Ophidia (snakes incl. stem snakes such as Najash) whose PBDB status is 'valid', that PBDB marks
as extinct, with an authority and year, a reference, and at least one dated fossil occurrence in a
known country - and that is not already a SnakeList card under this or an earlier name.
Synonyms, nomina dubia/nuda/vana and replaced names are NOT counted as species: they are listed
in the catalogue and made searchable (they point to the accepted taxon when it has a card).
Hand-checked decisions (duplicates, synonyms of living species, disputed taxa) are in
data/fossil-catalog-review.json.

apply (re-runnable after merging other helpers' card additions):
  1. demotes the cards listed under "demote" with tools/remove_cards.py ID=TARGET (user data moves);
  2. adds the new species with tools/add_fossils.py (cards appended at the END of the card list);
  3. writes page data for the new species into data/fossil-pbdb.json (sites, age, countries);
  4. fixes misspelt scientific names listed under "sci_fix" (ids are kept);
  5. writes the #fossil-names block (old/other names -> card) that the search reads.
"""
import argparse
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict, Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "fossil-catalog")
OUT = os.path.join(ROOT, "data", "fossil-catalog.json")
REVIEW = os.path.join(ROOT, "data", "fossil-catalog-review.json")
APP = os.path.join(ROOT, "snakelist-synced.html")
API = "https://paleobiodb.org/data1.2/"
FOSSIL_MARK = "// prehistoric snakes known only from fossil bones"

# sub-epochs (ICS 2023 boundaries, million years ago): (older, younger, label) - same style as the app's FOSSIL_AGE
EPOCHS = [(0.0117, 0, "Holocene"), (0.129, 0.0117, "late Pleistocene"), (0.774, 0.129, "middle Pleistocene"),
          (2.58, 0.774, "early Pleistocene"), (3.6, 2.58, "late Pliocene"), (5.333, 3.6, "early Pliocene"),
          (11.63, 5.333, "late Miocene"), (15.98, 11.63, "middle Miocene"), (23.03, 15.98, "early Miocene"),
          (27.82, 23.03, "late Oligocene"), (33.9, 27.82, "early Oligocene"), (37.71, 33.9, "late Eocene"),
          (47.8, 37.71, "middle Eocene"), (56.0, 47.8, "early Eocene"), (59.2, 56.0, "late Paleocene"),
          (61.6, 59.2, "middle Paleocene"), (66.0, 61.6, "early Paleocene"), (100.5, 66.0, "Late Cretaceous"),
          (145.0, 100.5, "Early Cretaceous"), (163.5, 145.0, "Late Jurassic"), (174.7, 163.5, "Middle Jurassic")]
FAMILY_FIX = {"Crotalidae": "Viperidae", "Natricidae": "Colubridae", "Nigeropheidae": "Nigerophiidae",
              "Lapparentopheidae": "Lapparentophiidae", "Pachyophidae": "Simoliophiidae", "Pachyophiidae": "Simoliophiidae"}
TYPE_OF = {"Boidae": "Boa", "Pythonidae": "Python", "Colubridae": "Colubrid", "Elapidae": "Elapid", "Viperidae": "Viper"}
CONT_FIX = {"France": "Europe", "Austria": "Europe", "Denmark": "Europe", "Estonia": "Europe", "Finland": "Europe", "Ireland": "Europe",
            "Norway": "Europe", "Slovakia": "Europe", "Sweden": "Europe", "Malta": "Europe", "Belarus": "Europe", "Lithuania": "Europe",
            "Latvia": "Europe", "Iceland": "Europe", "Faroe Islands": "Europe", "Greenland": "North America", "New Zealand": "Oceania",
            "Guam": "Oceania", "Tonga": "Oceania", "Northern Mariana Islands": "Oceania", "North Korea": "Asia", "Crimea": "Europe"}
# PBDB country codes the app's ISO table spells differently or lacks
CC_FIX = {"UK": "gb"}
BAD_STATUS = ("synonym", "nomen", "replaced", "misspelling", "invalid", "recombined", "corrected", "misapplied")


def sid(name):
    """the app's id of a scientific name: subgenus dropped, lower case, hyphens"""
    n = re.sub(r"\s*\([^)]*\)", "", name).strip()
    return n.lower().replace(" ", "-")


def clean(name):
    return re.sub(r"\s*\([^)]*\)", "", name).strip()


def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(url, timeout=180) as r:
                return json.load(r)
        except Exception as e:  # be polite: back off and retry
            err = e
            time.sleep(3 * (k + 1))
    raise SystemExit("PBDB request failed: %s (%s)" % (url, err))


def load(p, default=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return default


def dump(p, obj, compact=False):
    with open(p, "w", encoding="utf-8") as f:
        if compact:
            f.write("{\n" + ",\n".join("%s:%s" % (json.dumps(k), json.dumps(v, ensure_ascii=False, separators=(",", ":"))) for k, v in obj.items()) + "\n}\n")
        else:
            json.dump(obj, f, ensure_ascii=False, indent=1)
            f.write("\n")


# ---------------------------------------------------------------- app reading
def read_app(s):
    cards = re.findall(r'<div class="card" data-id="([^"]+)"', s)
    fos = re.findall(r'"([a-z0-9-]+)"', s.split(FOSSIL_MARK, 1)[1].split("]", 1)[0])
    ext = dict(re.findall(r'"([a-z0-9-]+)": "((?:Extinct|Possibly extinct)[^"]*)"', s.split("const EXTINCT = ", 1)[1].split("};", 1)[0]))
    i = s.index("const FOSSIL_AGE = ") + len("const FOSSIL_AGE = ")
    ages = json.loads(s[i:s.index("};", i) + 1])
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", s).group(1))
    info = {}
    for m in re.finditer(r'<div class="card" data-id="([^"]+)"([^>]*)>(.*?)<div class="card-tags">', s):
        a = m.group(2)
        g = lambda k: html.unescape((re.search(k + r'="([^"]*)"', a) or [None, ""])[1])
        sci = re.search(r'class="card-sci[^"]*">([^<]*)<', m.group(3)).group(1)
        nm = re.search(r'class="card-name[^"]*">([^<]*)<', m.group(3)).group(1)
        info[m.group(1)] = {"sci": html.unescape(nm if "No common" in sci else sci), "name": html.unescape(nm),
                            "family": g("data-family"), "countries": [x for x in g("data-countries").split("|") if x],
                            "continents": [x for x in g("data-continents").split("|") if x]}
    cont = defaultdict(Counter)
    for v in info.values():
        if len(v["continents"]) == 1:
            for c in v["countries"]:
                cont[c][v["continents"][0]] += 1
    c2cont = {c: n.most_common(1)[0][0] for c, n in cont.items()}
    c2cont.update(CONT_FIX)
    return {"cards": cards, "fossils": fos, "extinct": ext, "ages": ages, "iso": iso, "info": info, "c2cont": c2cont}


# ---------------------------------------------------------------- fetch
def fetch(app):
    os.makedirs(CACHE, exist_ok=True)
    taxa = get(API + "taxa/list.json?base_name=Ophidia&rank=species&taxon_status=all&show=attr,app,parent,class,ref,crmod&limit=all")["records"]
    occs = get(API + "occs/list.json?base_name=Ophidia&taxon_reso=species&show=loc,strat,class,ident,ref&limit=all")["records"]
    # existing fossil cards that the Ophidia tree does not reach (other combination, misspelling, or a genus PBDB keeps outside Ophidia)
    names = {}
    have = {sid(x["nam"]) for x in taxa}
    for k in app["fossils"]:
        if k in have:
            continue
        sci = app["info"].get(k, {}).get("sci", k.replace("-", " ").capitalize())
        r = get(API + "taxa/list.json?" + urllib.parse.urlencode({"match_name": sci, "taxon_status": "all", "show": "attr,app,parent,class,ref"}))
        names[k] = r.get("records", [])
        time.sleep(0.3)
        for x in names[k]:  # the accepted name's occurrences too
            if x.get("tdf", "valid") == "valid" and sid(x["nam"]) not in have:
                o = get(API + "occs/list.json?" + urllib.parse.urlencode({"taxon_id": x["oid"], "show": "loc,strat,class,ident,ref"}))
                occs += o.get("records", [])
                time.sleep(0.3)
    genera = sorted({clean(x["nam"]).split()[0] for x in taxa if x.get("fml") in (None, "NO_FAMILY_SPECIFIED")})
    parents = {}
    for g in genera:
        r = get(API + "taxa/list.json?" + urllib.parse.urlencode({"name": g, "rel": "all_parents"}))
        chain = [x["nam"] for x in r.get("records", [])]
        parents[g] = chain[chain.index("Squamata"):] if "Squamata" in chain else []
        time.sleep(0.3)
    rids = sorted({x["rid"] for x in taxa if x.get("rid")} | {o["rid"] for o in occs if o.get("rid")} |
                  {x["rid"] for v in names.values() for x in v if x.get("rid")})
    refs = []
    for i in range(0, len(rids), 80):
        refs += get(API + "refs/list.json?show=both&ref_id=" + ",".join(r.split(":")[1] for r in rids[i:i + 80]))["records"]
        time.sleep(0.5)
    KEEP_T = ("oid", "nam", "tdf", "acn", "acc", "att", "aut", "pby", "rid", "ext", "noc", "fea", "fla", "lea", "lla", "tei", "tli", "fml", "gnl", "prl", "par")
    KEEP_O = ("oid", "cid", "tna", "tid", "idn", "oei", "oli", "eag", "lag", "rid", "cc2", "stp", "sfm", "sgr", "smb", "fml")
    slim = lambda rows, keep: [{k: x[k] for k in keep if k in x} for x in rows]
    stamp = time.strftime("%Y-%m-%d")
    dump(os.path.join(CACHE, "pbdb-taxa.json"), {"_fetched": stamp, "_url": API + "taxa/list.json?base_name=Ophidia&rank=species&taxon_status=all",
                                                 "records": slim(taxa, KEEP_T), "by_name": {k: slim(v, KEEP_T) for k, v in names.items()}, "parents": parents})
    seen, occs2 = set(), []
    for o in slim(occs, KEEP_O):
        if o["oid"] not in seen:
            seen.add(o["oid"]); occs2.append(o)
    dump(os.path.join(CACHE, "pbdb-occs.json"), {"_fetched": stamp, "_url": API + "occs/list.json?base_name=Ophidia&taxon_reso=species", "records": occs2})
    dump(os.path.join(CACHE, "pbdb-refs.json"), {"_fetched": stamp, "records": {r["oid"]: {k: r[k] for k in ("ref", "doi", "pby", "tit", "pbt") if k in r} for r in refs}})
    print("fetched %d taxa, %d occurrences, %d references, %d genus classifications" % (len(taxa), len(occs2), len(refs), len(parents)))


# ---------------------------------------------------------------- build
def epoch(m):
    for old, young, lab in EPOCHS:
        if young <= m <= old:
            return lab
    return None


def fmt_ma(x):
    x = float(x)
    return ("%d" % x) if x >= 10 and x.is_integer() else ("%g" % round(x, 2))


def close(a, b):
    """two epithets that differ only in a Latin ending (yatkolai / yatkolae) or one letter"""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 2:
        return False
    n = min(len(a), len(b))
    return a[:n - 2] == b[:n - 2] and n >= 5


def authority(t):
    """'(Marsh 1871)' -> '(Marsh, 1871)'; 'Klein et al. 2017' -> 'Klein et al., 2017'"""
    a = (t.get("att") or "").strip()
    m = re.match(r"^(\(?)(.*?)\s+(\d{4})(\)?)$", a)
    if not m:
        return None
    who = m.group(2).replace(" and ", " & ")
    return "%s%s, %s%s" % (m.group(1), who, m.group(3), m.group(4))


def build(app, quiet=False):
    T = load(os.path.join(CACHE, "pbdb-taxa.json"))
    O = load(os.path.join(CACHE, "pbdb-occs.json"))
    RF = load(os.path.join(CACHE, "pbdb-refs.json"))["records"]
    RV = load(REVIEW)
    if not T or not O:
        sys.exit("no cached PBDB data - run: python3 tools/fossil_catalog.py fetch")
    taxa, parents = T["records"], T["parents"]
    by_oid = {x["oid"]: x for x in taxa}
    for v in T["by_name"].values():
        for x in v:
            by_oid.setdefault(x["oid"], x)
    by_name = {}
    for x in by_oid.values():
        by_name.setdefault(clean(x["nam"]), x)
    occ = defaultdict(list)
    for o in O["records"]:
        occ[o["tid"]].append(o)
    iso_inv = {v: k for k, v in app["iso"].items()}
    prev = load(OUT) or {}
    prev_added = set(prev.get("added") or {})  # species this catalogue added earlier: still "added", not "existing"
    cards, fos = set(app["cards"]), set(app["fossils"]) - prev_added
    excl = RV.get("exclude", {})

    def excluded(name):
        k = sid(name)
        return excl.get(k) or next((v for p, v in excl.items() if p.endswith("*") and k.startswith(p[:-1])), None)

    def accepted(x):
        """follow PBDB's accepted-name link"""
        seen = set()
        while x and x.get("acc") and x["acc"] != x["oid"] and x["oid"] not in seen:
            seen.add(x["oid"])
            nx = by_oid.get(x["acc"]) or by_name.get(clean(x.get("acn") or ""))
            if not nx:
                return x, x.get("acn")
            x = nx
        return x, clean(x["nam"])

    def ref_of(rid):
        r = RF.get(rid or "")
        if not r:
            return None
        o = {"text": r["ref"]}
        if r.get("doi"):
            o["doi"] = re.sub(r"\s+", "", r["doi"])
        return o

    def group_of(t):
        fo = RV.get("family_override", {}).get(clean(t["nam"]).split()[0])
        if fo:
            return fo["family"], fo["group"]
        fam = t.get("fml")
        if fam and fam != "NO_FAMILY_SPECIFIED":
            return FAMILY_FIX.get(fam, fam), FAMILY_FIX.get(fam, fam)
        if clean(t["nam"]).split()[0] not in parents:
            return "", ""
        ch = parents.get(clean(t["nam"]).split()[0]) or []
        ch = [c for c in ch if c not in ("Squamata",) and c != clean(t["nam"]).split()[0]]
        if not ch:
            return "", "Squamata (snake status uncertain)"
        if "Serpentes" not in ch:
            return "", "stem snake (Ophidia, outside crown-group Serpentes)"
        return "", " > ".join(ch[ch.index("Serpentes"):])

    def occ_summary(t):
        rows = [o for o in occ.get(t["oid"], [])]
        if not rows:
            return None
        sites, countries = [], []
        for o in sorted(rows, key=lambda o: -float(o.get("eag") or 0)):
            c = iso_inv.get(CC_FIX.get(o.get("cc2"), (o.get("cc2") or "").lower()))
            if c and c not in countries:
                countries.append(c)
            where = ", ".join(x for x in ((o.get("sfm") + " Formation") if o.get("sfm") else "", o.get("stp") or "", c or o.get("cc2") or "") if x)
            iv = o.get("oei", "") + (("-" + o["oli"]) if o.get("oli") else "")
            line = "%s - %s (%s to %s million years ago)" % (where, iv, fmt_ma(o["eag"]), fmt_ma(o["lag"]))
            if line not in sites:
                sites.append(line)
        dated = [o for o in rows if o.get("eag") is not None and float(o["eag"]) - float(o["lag"]) <= 8]
        pool = sorted(dated or rows, key=lambda o: (float(o["lag"]) + float(o["eag"])) / 2)
        outlier = None
        # one record far younger (> 10 million years) than all the others may be misidentified or misdated: the age
        # shown is then that of the others, and the page names the odd record
        if len(pool) >= 2 and float(pool[1]["lag"]) - float(pool[0]["eag"]) > 10:
            o = pool[0]
            outlier = "%s%s - %s (%s to %s million years ago)" % ((o.get("sfm") + " Formation, ") if o.get("sfm") else "", iso_inv.get(CC_FIX.get(o.get("cc2"), (o.get("cc2") or "").lower()), o.get("cc2") or ""),
                                                                 o.get("oei", ""), fmt_ma(o["eag"]), fmt_ma(o["lag"]))
            pool = pool[1:]
        yo = pool[0]
        mid = round((float(yo["eag"]) + float(yo["lag"])) / 2, 1)
        if mid >= 10:
            mid = round(mid)
        return {"countries": countries, "sites": sites[:12], "n_occ": len(rows),
                "oldest": max(float(o["eag"]) for o in rows), "youngest": min(float(o["lag"]) for o in rows),
                "age": [epoch(mid), mid], "age_from": {"interval": yo.get("oei", "") + (("-" + yo["oli"]) if yo.get("oli") else ""),
                                                      "max": float(yo["eag"]), "min": float(yo["lag"]), "occurrence": yo["oid"].split(":")[-1]},
                "age_wide": not dated, "age_outlier": outlier}

    # existing cards: which PBDB taxon each fossil card is
    card_taxon = {}
    for k in fos:
        x = next((t for t in taxa if sid(t["nam"]) == k), None)
        if not x:
            recs = T["by_name"].get(k) or []
            x = next((r for r in recs if r.get("tdf", "valid") == "valid"), None) or (recs[0] if recs else None)
        card_taxon[k] = x
    covered = {}  # accepted PBDB oid -> card id
    for k, x in card_taxon.items():
        if x:
            a, _ = accepted(x)
            covered.setdefault(a["oid"], k)
            covered.setdefault(x["oid"], k)

    cat = {"_about": ("Extinct snake catalogue: every species-rank snake name (Ophidia, incl. stem snakes) in the Paleobiology Database that "
                      "PBDB does not mark as living, compared with SnakeList's cards. Built by tools/fossil_catalog.py from the PBDB download "
                      "in data/fossil-catalog/ (dated). PBDB is a community database and is not complete: this is not a list of every extinct "
                      "snake that ever lived, nor even of every fossil snake ever named."),
           "source": {"title": "The Paleobiology Database", "url": "https://paleobiodb.org", "fetched": T.get("_fetched")},
           "existing": {}, "added": {}, "names": {}, "not_added": {}, "recently_extinct": {}}

    # 1. the existing fossil cards (a card demoted by an earlier apply is kept in the list, from the previous catalogue)
    for k, e in (prev.get("existing") or {}).items():
        if k not in fos and e.get("status") == "demoted":
            cat["existing"][k] = e
    for k in app["fossils"]:
        if k not in fos:
            continue
        x = card_taxon.get(k)
        e = {"sci": app["info"][k]["sci"], "status": "kept"}
        rv = RV["demote"].get(k)
        if rv:
            e.update(status="demoted", target=rv["target"], why=rv["why"], src=rv["src"])
        if not x:
            e["pbdb"] = "not in PBDB"
            e["note"] = "PBDB does not list this name; kept on the original description cited on its page"
        else:
            a, an = accepted(x)
            st = x.get("tdf", "valid")
            if x.get("acn") and " " in clean(x["acn"]) and clean(x["acn"]) != clean(x["nam"]):
                an = clean(x["acn"])  # 'recombined as': PBDB keeps the same taxon number, the current combination is acn
            if an and " " not in an:
                an = None  # a nomen dubium points at a higher taxon, not at another species
            e["pbdb"] = st if st != "valid" else "valid"
            e["pbdb_url"] = "https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=%s" % x["oid"].split(":")[1]
            if st != "valid" and an and sid(an) != k:
                e["current_name"] = an
                if e["status"] == "kept" and "synonym" not in st and "nomen" not in st:
                    e["status"] = "kept - other current combination"
            if authority(a):
                e["authority"] = authority(a if sid(clean(a["nam"])) == k else x)
            e["ref"] = ref_of(x.get("rid"))
            if a.get("ext") == "1":
                e["pbdb_extant"] = True
            g = group_of(a)
            e["group"] = app["info"][k]["family"] or g[0] or g[1]
            sm = occ_summary(a)
            if sm:
                e["occurrences"] = sm["n_occ"]
                e["range_ma"] = [sm["oldest"], sm["youngest"]]
                e["countries"] = sm["countries"]
                have_age = app["ages"].get(k)
                if have_age and sm["age"][1] and abs(have_age[1] - sm["age"][1]) > max(3, 0.12 * have_age[1]):
                    e["age_check"] = "SnakeList says %s (%s Ma); PBDB youngest occurrence %s (%s Ma) - kept SnakeList's (sourced) age" % (
                        have_age[0], have_age[1], sm["age"][0], sm["age"][1])
                if sm["countries"] and app["info"][k]["countries"] and not set(sm["countries"]) & set(app["info"][k]["countries"]):
                    e["country_check"] = "SnakeList: %s; PBDB: %s" % (", ".join(app["info"][k]["countries"]), ", ".join(sm["countries"]))
        if k in RV["disputed"]:
            e["disputed"] = RV["disputed"][k]
        if k in RV.get("sci_fix", {}):
            e["sci_fix"] = RV["sci_fix"][k]["sci"]
            e["status"] = "corrected (spelling)"
        cat["existing"][k] = e
    for k, v in app["extinct"].items():
        cat["recently_extinct"][k] = {"sci": app["info"].get(k, {}).get("sci"), "label": v,
                                      "note": "a living-taxonomy species (The Reptile Database) that died out in historical times or may have; not a fossil-only species"}

    # 2. every other PBDB name
    for t in sorted(taxa, key=lambda t: t["nam"]):
        name = clean(t["nam"])
        k = sid(name)
        st = t.get("tdf", "valid")
        if t.get("ext") == "1":
            continue  # living species (or a fossil record of one)
        if (k in fos and k not in prev_added) or t["oid"] in covered:
            continue
        a, an = accepted(t)
        if st != "valid":
            to = covered.get(a["oid"]) if a else None
            if not to and an and sid(an) in cards:
                to = sid(an)
            cat["names"][name] = {"status": st, "accepted": an if an != name else None, "card": to,
                                  "authority": authority(t), "pbdb_url": "https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=%s" % t["oid"].split(":")[1]}
            continue
        why = []
        ex = excluded(name)
        if ex:
            why.append(ex)
        if k in cards and k not in prev_added:
            why.append("a living species card has this name (PBDB extant status: %s)" % (t.get("ext") or "not recorded"))
        if t.get("ext") != "0":
            why.append("PBDB does not record whether it is extinct")
        au = authority(t)
        if k in RV.get("authority_fix", {}):
            au = RV["authority_fix"][k]["authority"]
        if not au:
            why.append("no authority/year in PBDB")
        rf = ref_of(t.get("rid"))
        if not rf:
            why.append("no reference in PBDB")
        sm = occ_summary(t)
        if not sm:
            why.append("no dated fossil occurrence in PBDB")
        elif not sm["countries"]:
            why.append("no fossil locality country in PBDB")
        epi = name.split()[-1]
        dup = [f for f in fos if f.split("-")[-1] == epi and (app["info"][f].get("sci") or "") and
               (cat["existing"][f].get("authority") or "").split(",")[-1].strip(" )") == (au or "").split(",")[-1].strip(" )")]
        g0 = name.split()[0].replace("Palae", "Pale")
        near = [f for f in list(fos) + list(cat["added"]) if f != k and f.split("-")[0].replace("palae", "pale") == g0.lower()
                and close(f.split("-")[-1], epi.lower())]
        if dup or near:
            why.append("possibly the same species as %s (same or nearly the same name and year)" % (dup or near)[0])
        fam, grp = group_of(t)
        if grp.startswith("Squamata"):
            why.append("PBDB does not place it in a snake group")
        if why:
            cat["not_added"][name] = {"why": why, "authority": au, "pbdb_url": "https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=%s" % t["oid"].split(":")[1]}
            continue
        ctry = sm["countries"]
        cat["added"][k] = {
            "sci": name, "authority": au, "family": fam, "group": grp,
            "type": TYPE_OF.get(fam, "Other"),
            "countries": ctry, "continents": sorted({app["c2cont"][c] for c in ctry if c in app["c2cont"]}),
            "period": sm["age"][0], "mya": sm["age"][1], "age_from": sm["age_from"], "age_wide": sm["age_wide"], "age_outlier": sm["age_outlier"],
            "range_ma": [sm["oldest"], sm["youngest"]], "sites": sm["sites"], "occurrences": sm["n_occ"],
            "ref": rf, "authority_note": (RV.get("authority_fix", {}).get(k) or {}).get("why"), "pbdb_url": "https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=%s" % t["oid"].split(":")[1]}
    for k, v in (RV.get("manual_add") or {}).items():  # recently described species PBDB does not have yet (hand-checked)
        if k in fos and k not in prev_added:
            continue
        cat["added"][k] = dict(v, manual=True, age_from=None, age_wide=False, occurrences=None, pbdb_url=None)
    for n2, v in cat["names"].items():  # a synonym of a species added above points at its new card
        if not v.get("card") and v.get("accepted") and sid(v["accepted"]) in cat["added"]:
            v["card"] = sid(v["accepted"])
    # searchable other names of existing cards (current combinations, misspellings)
    for k, e in cat["existing"].items():
        if e.get("current_name") and e["status"] != "demoted":
            cat["names"].setdefault(e["current_name"], {"status": "current PBDB combination of a SnakeList card", "card": k})
        if e.get("sci_fix"):
            old = RV["sci_fix"][k].get("old_sci") or e["sci"]
            cat["names"].setdefault(old, {"status": "misspelling", "card": k})
        if e["status"] == "demoted":
            cat["names"].setdefault(e["sci"], {"status": "demoted card: " + e["why"], "card": e["target"]})
    for k, v in T["by_name"].items():  # other combinations PBDB gave for existing cards
        for x in v:
            n = clean(x["nam"])
            if sid(n) != k and n not in cat["names"] and k in cat["existing"] and cat["existing"][k]["status"] != "demoted":
                cat["names"][n] = {"status": x.get("tdf", "valid"), "card": k}
    cnt = Counter(e["status"] for e in cat["existing"].values())
    cat["counts"] = {"existing_fossil_cards": len(cat["existing"]), "existing_by_status": dict(cnt), "added": len(cat["added"]),
                     "names_searchable": sum(1 for v in cat["names"].values() if v.get("card")), "names_listed": len(cat["names"]),
                     "not_added": len(cat["not_added"]), "recently_extinct_living_taxonomy": len(cat["recently_extinct"]),
                     "fossil_species_after_apply": len(cat["existing"]) - cnt.get("demoted", 0) + len(cat["added"])}
    dump(OUT, cat)
    if not quiet:
        print(json.dumps(cat["counts"], indent=1))
    return cat


# ---------------------------------------------------------------- apply
def apply(cat, dry=False):
    RV = load(REVIEW)
    s = open(APP, encoding="utf-8").read()
    have = set(re.findall(r'<div class="card" data-id="([^"]+)"', s))
    # 1. demotions
    dem = ["%s=%s" % (k, v["target"]) for k, v in RV["demote"].items() if k in have and v["target"] in have]
    if dem:
        print("demoting:", " ".join(dem))
        if not dry:
            subprocess.run([sys.executable, os.path.join(ROOT, "tools", "remove_cards.py")] + dem + ["--app", APP], check=True)
    # 2. new cards
    add = [dict(id=k, sci=v["sci"], name=v["sci"], family=v["family"], type=v["type"], countries=v["countries"],
                continents=v["continents"], venomous=0, period=v["period"], mya=v["mya"]) for k, v in cat["added"].items()]
    tmp = os.path.join(CACHE, "_add.json")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(add, f, ensure_ascii=False)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "add_fossils.py"), APP, "--json", tmp] + (["--dry-run"] if dry else []), check=True)
    os.remove(tmp)
    if dry:
        return
    s = open(APP, encoding="utf-8").read()
    # 2b. the ages of the species this catalogue added follow the catalogue (ages from other sources are never touched)
    i = s.index("const FOSSIL_AGE = ") + len("const FOSSIL_AGE = ")
    j = s.index("};", i) + 1
    ages = json.loads(s[i:j])
    nfix = 0
    for k, v in cat["added"].items():
        if k in ages and ages[k] != [v["period"], v["mya"]]:
            ages[k] = [v["period"], v["mya"]]; nfix += 1
    if nfix:
        s = s[:i] + json.dumps(ages, ensure_ascii=False, separators=(",", ":")) + s[j:]
        print("ages updated: %d" % nfix)
    # 3. page data: data/fossil-pbdb.json (read by build_species.py) for the new species
    fp = os.path.join(ROOT, "data", "fossil-pbdb.json")
    P = load(fp)
    n = 0
    for k, v in cat["added"].items():
        src = ({"title": "%s: fossil occurrences" % v["sci"], "publisher": "Paleobiology Database", "url": v["pbdb_url"]} if v.get("pbdb_url") else
               {"title": v["ref"]["text"], "publisher": "original description", "url": "https://doi.org/" + v["ref"]["doi"]})
        P[k] = {"sci": v["sci"], "src": src,
                "age": [v["period"], v["mya"]], "age_from": v["age_from"], "countries": v["countries"], "continents": v["continents"], "sites": v["sites"]}
        if v.get("age_outlier"):
            P[k]["age_outlier"] = v["age_outlier"]
        n += 1
    with open(fp, "w", encoding="utf-8") as f:
        json.dump(P, f, ensure_ascii=False, indent=1)
        f.write("\n")
    # 4. spelling fixes (id kept)
    for k, v in RV.get("sci_fix", {}).items():
        m = re.search(r'<div class="card" data-id="%s"[^>]*>.*?<div class="card-tags">' % re.escape(k), s)
        if not m:
            continue
        old = cat["existing"][k]["sci"]
        blk = m.group(0).replace(">%s<" % old, ">%s<" % v["sci"]).replace('data-name="%s"' % old, 'data-name="%s"' % v["sci"])
        s = s[:m.start()] + blk + s[m.end():]
    # 5. other names -> card, for the search (#fossil-names)
    names = {}
    for n2, v in sorted(cat["names"].items()):
        if v.get("card") and v["card"] in set(re.findall(r'<div class="card" data-id="([^"]+)"', s)):
            names.setdefault(v["card"], []).append(n2)
    blk = '<script type="application/json" id="fossil-names">%s</script>' % json.dumps(names, ensure_ascii=False, separators=(",", ":"))
    # (it must come before the checklist script, which reads it while it builds the search text)
    note = "<!-- D19-CAT-EXTINCT: other names (synonyms, earlier combinations) of fossil cards, for the search - tools/fossil_catalog.py -->\n"
    m = re.search(r'(?:<!-- D19-CAT-EXTINCT: other names[^>]*-->\n)?<script type="application/json" id="fossil-names">.*?</script>\n?', s, re.S)
    if m:
        s = s[:m.start()] + s[m.end():]
    i = s.index('<script type="application/json" id="trait-data">')
    s = s[:i] + note + blk + "\n" + s[i:]
    # 6. the fossil placeholder's caption (species-photos/t/121-5.webp says "No verified image available")
    s = s.replace('"Illustration by SnakeList - known only from fossils, no photo can exist"', '"Illustration by SnakeList - placeholder: no verified image available (known only from fossils)"')
    open(APP, "w", encoding="utf-8").write(s)
    # 7. per-card data that must cover every card: the Danger to humans categories (fossils -> "extinct")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_danger.py")], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    print("page data added: %d; searchable other names: %d on %d cards" % (n, sum(len(v) for v in names.values()), len(names)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("step", choices=["fetch", "build", "apply", "all"])
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    app = read_app(open(APP, encoding="utf-8").read())
    if a.step == "fetch":
        fetch(app)
    elif a.step == "build":
        build(app)
    else:
        cat = build(app, quiet=a.step == "apply") if a.step == "all" or not load(OUT) else load(OUT)
        if a.step == "apply":  # rebuild against the current app so the catalogue matches what is applied
            cat = build(app, quiet=True)
        apply(cat, a.dry_run)


if __name__ == "__main__":
    main()
