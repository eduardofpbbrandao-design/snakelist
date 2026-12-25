"""sightings-p25 (25 Dec 2026): each SnakeList species' iNaturalist taxon id, for the species pages' "Recent sightings on
iNaturalist" section (tools/sightings_p25_page.js asks /v2/observations?taxon_id=<id>).

    python3 tools/inat_taxa.py           (writes data/inat-taxa.json)

Every active iNaturalist taxon of rank species under Serpentes (taxon 85553) is listed (about 25 requests, one every 1.5 s,
User-Agent "SnakeList, snakelist.com"). A SnakeList species (data/catalog/catalog.json) gets a taxon id only when exactly one
of those taxa has EXACTLY its accepted scientific name - no synonym or near match. Species without one: the page asks by name
(taxon_name) and keeps only observations whose taxon is that exact name or one of its subspecies.
"""
import json, os, time, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "SnakeList, snakelist.com"
API = "https://api.inaturalist.org/v1/taxa?taxon_id=85553&rank=species&is_active=true&per_page=200&order_by=id&order=asc&id_above=%d"


def get(u):
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Accept": "application/json"}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", e); time.sleep(10 * (t + 1))
    raise SystemExit("iNaturalist did not answer")


def main():
    taxa, last = [], 0
    while True:
        d = get(API % last)
        R = d.get("results") or []
        taxa += [(t["id"], t["name"]) for t in R if 85553 in (t.get("ancestor_ids") or [])]
        print("taxa: %d of %d" % (len(taxa), d.get("total_results", 0)))
        if not R: break
        last = R[-1]["id"]; time.sleep(1.5)
    by = {}
    for i, n in taxa: by.setdefault(n.lower(), []).append(i)
    cat = json.load(open(os.path.join(ROOT, "data", "catalog", "catalog.json"), encoding="utf-8"))["species"]
    out = {}
    for c in cat:
        m = by.get(c["name"].lower(), [])
        if len(m) == 1: out[c["id"]] = m[0]
    json.dump({"about": __doc__.strip().split("\n\n")[0], "built": datetime.date.today().isoformat(), "inat_species_taxa": len(taxa),
               "matched": len(out), "species": out}, open(os.path.join(ROOT, "data", "inat-taxa.json"), "w", encoding="utf-8"), sort_keys=True, separators=(",", ":"))
    print("matched %d of %d SnakeList species" % (len(out), len(cat)))


if __name__ == "__main__":
    main()
