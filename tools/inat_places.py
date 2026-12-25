"""sightings-p25 (25 Dec 2026): iNaturalist place ids for SnakeList's country and state/province pages, so their
"Recent snake sightings on iNaturalist" section can ask iNaturalist for observations IN that place (place_id) instead of a
rectangle that also covers the neighbours.

    python3 tools/inat_places.py [--limit N]      (writes data/inat-places.json; resumable, already-looked-up places are kept)

How a place is matched (nothing is guessed):
  - one request per place to https://api.inaturalist.org/v1/places/autocomplete?q=<name> (one request every 1.5 s, i.e. at
    most 40 a minute - below iNaturalist's ~60 a minute guidance), User-Agent "SnakeList, snakelist.com";
  - a country: a result with admin_level 0 whose name is the country's name (accents, case and "the" ignored);
  - a state / province / district: a result with admin_level 10 or 20 whose ancestors include the country's iNaturalist place
    and whose name is the page's name, with or without a generic word (District, Province, State, Region, Emirate of...).
  - no match -> null; the page then asks by the region's map rectangle and says so (see tools/sightings_p25_page.js).
"""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request, glob, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "inat-places.json")
UA = "SnakeList, snakelist.com"
API = "https://api.inaturalist.org/v1/places/autocomplete?per_page=20&q="
GEN = r"\b(district|province|state|region|regional|county|department|departamento|governorate|prefecture|oblast|krai|republic|of|the|emirate|autonomous|community|municipality|territory|division|parish|canton|voivodeship|federal|capital|special|administrative|city|island|islands|metropolitan)\b"


def fold(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def core(s):
    return re.sub(r"\s+", " ", re.sub(GEN, " ", fold(s))).strip()


def get(q):
    req = urllib.request.Request(API + urllib.parse.quote(q), headers={"User-Agent": UA, "Accept": "application/json"})
    for t in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r).get("results", [])
        except Exception as e:  # 429 / network: wait and try again (then give up on this place, it stays unknown)
            print("  retry", q, e); time.sleep(10 * (t + 1))
    return None


# countries iNaturalist names differently (checked by hand on iNaturalist's place pages); still matched by the rules above
ALIAS = {"ivory-coast": ["Côte d'Ivoire", "Ivory Coast"], "turkey": ["Türkiye", "Turkey"], "timor-leste": ["Timor-Leste", "East Timor"],
         "micronesia": ["Federated States of Micronesia", "Micronesia"], "northern-mariana-islands": ["Northern Mariana Islands"],
         "us-virgin-islands": ["U.S. Virgin Islands", "United States Virgin Islands", "Virgin Islands"]}


def main():
    lim = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else 10 ** 9
    D = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    D.setdefault("about", __doc__.strip().split("\n\n")[0])
    C, R = D.setdefault("country", {}), D.setdefault("region", {})
    slug2name = {v: k for k, v in json.load(open(os.path.join(ROOT, "species", "countries.json"), encoding="utf-8")).items()}
    n = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "species", "country", "*.html"))):
        sl = os.path.basename(f)[:-5]; nm = slug2name.get(sl)
        if not nm or n >= lim or (sl in C and not ("--retry-none" in sys.argv and C[sl] is None and sl in ALIAS)): continue
        names = ALIAS.get(sl, [nm]) if C.get(sl, 0) is None else [nm]
        m = []
        for q in names:
            res = get(q); n += 1; time.sleep(1.5)
            if res is None: break
            m = [r for r in res if r.get("admin_level") == 0 and core(r.get("name")) in {core(x) for x in names + [nm]}]
            if m: break
        if res is None: continue
        C[sl] = {"id": m[0]["id"], "name": m[0]["name"]} if m else None
        print("country", sl, C[sl])
        if n % 20 == 0: json.dump(D, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    for f in sorted(glob.glob(os.path.join(ROOT, "species", "region", "*.html"))):
        k = os.path.basename(f)[:-5]
        if k in R or n >= lim: continue
        s = open(f, encoding="utf-8").read()
        h1 = re.search(r"<h1>Snakes of ([^<]+)", s); cs = re.search(r'href="\.\./country/([^"]+)"', s)
        if not h1 or not cs: R[k] = None; continue
        nm = html.unescape(h1.group(1)).strip(); cp = C.get(cs.group(1))
        if not cp: R[k] = None; continue
        res = get(core(nm) or nm); n += 1; time.sleep(1.5)
        if res is None: continue
        m = [r for r in res if r.get("admin_level") in (10, 20) and cp["id"] in (r.get("ancestor_place_ids") or []) and r["id"] != cp["id"]
             and core(r.get("name")) == core(nm)]
        m.sort(key=lambda r: r.get("admin_level"))
        R[k] = {"id": m[0]["id"], "name": m[0]["name"]} if m else None
        print("region", k, nm, R[k])
        if n % 20 == 0: json.dump(D, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(D, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    print("countries matched %d / %d, regions matched %d / %d" % (sum(1 for v in C.values() if v), len(C), sum(1 for v in R.values() if v), len(R)))


if __name__ == "__main__":
    main()
