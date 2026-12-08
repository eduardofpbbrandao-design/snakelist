"""geo/admin/gbif.json for the Places browser's live GBIF records: GBIF backbone speciesKey -> SnakeList species index
(the order of geo/admin/index.json "species"), and the GBIF family keys of every snake family (the search's taxonKey list).

Input: a JSON file {species id: [speciesKey, familyKey, family, status, matchType] or null}, made with GBIF's species/match API
(name + class Squamata, strict), e.g. by tools/build_admin_gbif.py --match <out.json>.
Run:  python3 -I tools/build_admin_gbif.py <match.json>
"""
import json, os, sys, re, time, urllib.request, urllib.parse
ROOT = os.getcwd()
def match(out):
    import html
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    done = json.load(open(out)) if os.path.exists(out) else {}
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.*?)<div class="card-bottom">', app, re.S):
        sid = re.search(r'data-id="([^"]*)"', m.group(1)).group(1)
        if sid in done and done[sid] != "ERR": continue
        nm = re.search(r'<div class="card-name( is-sci)?">(.*?)</div>', m.group(2)); sci = re.search(r'<div class="card-sci">(.*?)</div>', m.group(2))
        s = html.unescape(nm.group(2)) if nm.group(1) else (html.unescape(sci.group(1)) if sci else "")
        try:
            d = json.load(urllib.request.urlopen("https://api.gbif.org/v1/species/match?" + urllib.parse.urlencode({"name": s, "class": "Squamata", "strict": "true"}), timeout=30))
            done[sid] = [d["speciesKey"], d.get("familyKey"), d.get("family"), d.get("status"), d.get("matchType")] if d.get("classKey") == 11592253 and d.get("speciesKey") else None
        except Exception: done[sid] = "ERR"
    json.dump(done, open(out, "w"))
if __name__ == "__main__":
    if sys.argv[1] == "--match": match(sys.argv[2]); sys.exit()
    m = json.load(open(sys.argv[1]))
    idx = json.load(open(os.path.join(ROOT, "geo", "admin", "index.json")))
    si = {s: i for i, s in enumerate(idx["species"])}
    sp, fam = {}, set()
    for sid, v in m.items():
        if isinstance(v, list) and sid in si:
            sp.setdefault(str(v[0]), si[sid])
            if v[1]: fam.add(v[1])
    json.dump({"built": time.strftime("%Y-%m-%d"), "fam": sorted(fam), "sp": sp}, open(os.path.join(ROOT, "geo", "admin", "gbif.json"), "w"), separators=(",", ":"))
    print(len(sp), "species,", len(fam), "families")
