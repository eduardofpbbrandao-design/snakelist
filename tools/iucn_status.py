"""iucn-p26 (26 Dec 2026): each SnakeList species' global IUCN Red List category, as recorded on iNaturalist, for the
species pages' Conservation section (build_species.py; a hand-checked species-info facts.iucn still comes first).

    python3 tools/iucn_status.py [--cache DIR]      (writes data/iucn-status.json)

Method: the iNaturalist taxon ids in data/inat-taxa.json (exact accepted-name matches, tools/inat_taxa.py) are asked in
groups of 30 from https://api.inaturalist.org/v1/taxa/<ids> (one request at a time, 1.5 s apart, User-Agent
"SnakeList, snakelist.com"; answers are cached in --cache, so a stopped run resumes). Only a conservation status whose
authority is "IUCN Red List" and whose place is empty (global) is used; regional and national lists are ignored. The
returned taxon must have exactly the species' scientific name. A species gets no entry when iNaturalist records no global
IUCN category, records Not Evaluated, or records two different global categories - nothing is guessed.
"""
import argparse, datetime, json, os, sys, tempfile, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "SnakeList, snakelist.com"
API = "https://api.inaturalist.org/v1/taxa/%s"
GROUP = 30
CODES = ("LC", "NT", "VU", "EN", "CR", "EW", "EX", "DD")
# iNaturalist's iucn numbers (Taxon::IUCN_* constants): 0 NE, 5 DD, 10 LC, 20 NT, 30 VU, 40 EN, 50 CR, 60 EW, 70 EX
BY_NUM = {5: "DD", 10: "LC", 20: "NT", 30: "VU", 40: "EN", 50: "CR", 60: "EW", 70: "EX", 0: "NE"}
BY_WORD = {"least concern": "LC", "near threatened": "NT", "vulnerable": "VU", "endangered": "EN", "critically endangered": "CR",
           "extinct in the wild": "EW", "extinct": "EX", "data deficient": "DD", "not evaluated": "NE"}


def code_of(s):
    """the category of one global IUCN Red List status, or None when its status word and iucn number disagree"""
    st = (s.get("status") or "").strip()
    a = st.upper() if st.upper() in CODES + ("NE",) else BY_WORD.get(st.lower())
    b = BY_NUM.get(s.get("iucn"))
    if a and b and a != b: return None
    return a or b


def get(u):
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Accept": "application/json"}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", e); time.sleep(15 * (t + 1))
    raise SystemExit("iNaturalist did not answer - stopped (rerun to resume from the cache)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=os.path.join(tempfile.gettempdir(), "snakelist-iucn-cache"))
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    taxa = json.load(open(os.path.join(ROOT, "data", "inat-taxa.json"), encoding="utf-8"))["species"]
    cat = {c["id"]: c["name"] for c in json.load(open(os.path.join(ROOT, "data", "catalog", "catalog.json"), encoding="utf-8"))["species"]}
    ids = sorted(set(taxa.values()))
    got = {}
    for n in range(0, len(ids), GROUP):
        part = ids[n:n + GROUP]
        f = os.path.join(a.cache, "taxa-%d-%d.json" % (part[0], part[-1]))
        if os.path.exists(f):
            d = json.load(open(f, encoding="utf-8"))
        else:
            d = get(API % ",".join(map(str, part)))
            json.dump(d, open(f, "w", encoding="utf-8"))
            print("asked %d-%d of %d taxa" % (n + 1, n + len(part), len(ids))); sys.stdout.flush()
            time.sleep(1.5)
        for t in d.get("results") or []: got[t["id"]] = t
    out, notes = {}, {"no_taxon_answer": 0, "name_mismatch": 0, "no_global_iucn": 0, "not_evaluated": 0, "conflicting": 0}
    for sid, tid in sorted(taxa.items()):
        t = got.get(tid)
        if not t: notes["no_taxon_answer"] += 1; continue
        if sid in cat and t.get("name", "").lower() != cat[sid].lower(): notes["name_mismatch"] += 1; continue
        gl = [s for s in t.get("conservation_statuses") or [] if (s.get("authority") or "").strip().lower() == "iucn red list" and not s.get("place")]
        cs = {code_of(s) for s in gl}
        if not gl: notes["no_global_iucn"] += 1; continue
        if len(cs) != 1 or None in cs: notes["conflicting"] += 1; print("conflicting IUCN statuses:", sid, [(s.get("status"), s.get("iucn")) for s in gl]); continue
        c = cs.pop()
        if c == "NE": notes["not_evaluated"] += 1; continue
        e = {"code": c, "source": "IUCN Red List via iNaturalist", "inat_taxon": tid, "checked": a.date}
        u = next((s.get("url") for s in gl if "iucnredlist.org" in (s.get("url") or "")), None)
        if u: e["iucn_url"] = u
        out[sid] = e
    counts = {k: sum(1 for v in out.values() if v["code"] == k) for k in CODES}
    about = {"text": __doc__.strip().split("\n\n")[0] + " " + __doc__.strip().split("\n\n")[2].replace("\n", " "),
             "built": a.date, "species_with_inat_taxon": len(taxa), "species_with_status": len(out), "by_category": counts, "skipped": notes}
    json.dump(dict(out, _about=about), open(os.path.join(ROOT, "data", "iucn-status.json"), "w", encoding="utf-8"), sort_keys=True, indent=0, separators=(",", ":"))
    print("statuses for %d of %d species with an iNaturalist taxon; %s; skipped %s" % (len(out), len(taxa), counts, notes))


if __name__ == "__main__":
    main()
