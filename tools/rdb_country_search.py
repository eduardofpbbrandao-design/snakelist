"""Check, once, which "snakes recorded in <country>" searches on The Reptile Database give a sensible list, and save the
ones that do in data/rdb-country-search.json (the country pages link to those, as a place to check SnakeList's list).

The Reptile Database matches the words in its distribution text, so some names find the wrong countries
("Niger" also finds Nigeria) or almost nothing ("United States" is written "USA" there). A search is kept only when
the number of snake species it finds is between 0.6x and 1.8x of the living species SnakeList counts for that
country (and at least 1). Others are left out rather than linked wrongly. Needs the network; the build does not.

    python3 tools/rdb_country_search.py
"""
import json, os, re, time, urllib.parse, urllib.request, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
ALIAS = {"United States": "USA", "Eswatini": "Swaziland", "North Macedonia": "Macedonia"}


def search(loc):
    q = urllib.parse.urlencode({"taxon": "snakes", "location": loc, "submit": "Search"})
    u = "https://reptile-database.reptarium.cz/advanced_search?" + q
    req = urllib.request.Request(u, headers={"User-Agent": "SnakeList link check"})
    s = urllib.request.urlopen(req, timeout=40).read().decode("utf-8", "replace")
    m = re.search(r"Species found: (\d+)", s)
    if m: return u, int(m.group(1))
    return u, 0


out = {"_about": __doc__.strip().split("\n\n")[0], "_checked": datetime.date.today().isoformat()}
for name, slug in json.load(open("species/countries.json")).items():
    m = re.search(r'data-total="(\d+)"', open("species/country/%s.html" % slug, encoding="utf-8").read())
    n = int(m.group(1)) if m else 0
    if not n: continue
    loc = ALIAS.get(name, name)
    try: u, k = search(loc)
    except Exception as e:
        print("!", name, e, flush=True); continue
    ok = k >= 1 and 0.6 * n <= k <= 1.8 * n
    print("%-4s %-32s SnakeList %4d  RDB %4d" % ("ok" if ok else "--", name, n, k), flush=True)
    if ok: out[name] = {"url": u, "found": k}
    time.sleep(0.4)
json.dump(out, open("data/rdb-country-search.json", "w"), indent=1, ensure_ascii=False)
print(sum(1 for k in out if not k.startswith("_")), "countries kept")
