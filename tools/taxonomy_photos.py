#!/usr/bin/env python3
"""Card photos for the species tools/taxonomy_sync.py added (D19-CAT-PHOTOS), through SnakeList's own photo pipeline.

  python3 tools/taxonomy_photos.py [--date 2026-12-19] [--limit N] [--dry-run]

For every species data/taxonomy/names.json marks "added" that has no photo yet:
  1. iNaturalist's taxon whose name is EXACTLY the accepted name (rank species, active) - no synonym, no near match,
     so a photo is never of another species (where iNaturalist uses another name, the species gets no photo);
  2. its research-grade observations (community-verified identification) with photos, best first; the first photo whose
     OWN licence (photo.license_code, not the observation's) is CC0 or CC BY - SnakeList's rule for iNaturalist photos
     (tools/licence/policy.py; CC BY-SA / NC / ND / all rights reserved are never used), and whose observation's taxon is
     the species itself (or one of its subspecies);
  3. tools/import_photo_batch.py makes the 540x360 tile and stores "Photographer, licence" + the photo's iNaturalist id in
     #photo-index (the card and the species page credit it); tools/photo_licences.py records the licence.
Species with no such photo keep the app's "No openly licensed photo yet" placeholder.
The result per species (found: photographer, licence, observation; or why not) is written to
data/taxonomy/photos-<date>.json. Polite: about one request a second to the iNaturalist API.
"""
import argparse, csv, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.inaturalist.org/v1/"
UA = "SnakeList-photo-check/1.0 (species checklist; one request per second)"
OK = ("cc0", "cc-by")


def get(path, **q):
    url = API + path + "?" + urllib.parse.urlencode(q)
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                d = json.load(r)
            time.sleep(1.0)
            return d
        except Exception:
            time.sleep(5 * (k + 1))
    return None


def find(name):
    d = get("taxa", q=name, rank="species", per_page=10)
    if d is None: return None, "iNaturalist did not answer"
    t = [x for x in d.get("results", []) if x.get("name") == name and x.get("rank") == "species" and x.get("is_active")]
    if not t: return None, "no iNaturalist species with exactly this name"
    tid = t[0]["id"]
    o = get("observations", taxon_id=tid, quality_grade="research", photos="true", photo_license="cc0,cc-by", per_page=30, order_by="votes")
    if o is None: return None, "iNaturalist did not answer"
    for ob in o.get("results", []):
        tx = ob.get("taxon") or {}
        if not (tx.get("name") == name or (tx.get("rank") == "subspecies" and tx.get("name", "").startswith(name + " "))): continue
        for ph in ob.get("photos", []):
            if (ph.get("license_code") or "").lower() in OK:
                return {"photo_id": ph["id"], "licence": ph["license_code"], "attribution": ph.get("attribution", ""),
                        "observation": "https://www.inaturalist.org/observations/%s" % ob["id"], "observer": (ob.get("user") or {}).get("login"),
                        "url": ph["url"].replace("/square.", "/large."), "taxon_id": tid}, None
    return None, "no research-grade observation with a CC0 / CC BY photo (iNaturalist taxon %d, %d research-grade results checked)" % (tid, len(o.get("results", [])))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--date", default=None); ap.add_argument("--limit", type=int, default=0); ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    names = json.load(open(os.path.join(ROOT, "data", "taxonomy", "names.json"), encoding="utf-8"))
    date = a.date or names["date"]
    outp = os.path.join(ROOT, "data", "taxonomy", "photos-%s.json" % date)
    res = json.load(open(outp, encoding="utf-8")) if os.path.exists(outp) else {"_about": __doc__.split("\n")[0], "species": {}}
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    items = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))["items"]
    todo = [(k, v["accepted"]) for k, v in sorted(names["species"].items()) if v.get("added") and k not in items and k not in res["species"]]
    if a.limit: todo = todo[:a.limit]
    tmp = tempfile.mkdtemp(prefix="taxo-photos-"); rows = []
    for k, n in todo:
        r, why = find(n)
        if not r:
            res["species"][k] = {"name": n, "found": False, "why": why}; print("no photo  %s: %s" % (n, why)); continue
        f = os.path.join(tmp, "%s.jpg" % k)
        if subprocess.run(["curl", "-sSfL", "--max-time", "60", "-A", UA, "-o", f, r["url"]]).returncode:
            res["species"][k] = {"name": n, "found": False, "why": "download failed"}; continue
        cred = r["attribution"]
        if not re.match(r"^\(c\)\s*\S", cred): cred = "%s (iNaturalist observer, %s)" % (r["observer"], r["licence"].upper())  # CC0: "no rights reserved" names nobody
        rows.append({"scientific_name": n, "action": "add", "file": f, "width": "", "height": "", "credit": cred, "license": r["licence"],
                     "license_url": "", "source": "https://www.inaturalist.org/photos/%s" % r["photo_id"], "reason": "species added from The Reptile Database"})
        res["species"][k] = dict(r, name=n, found=True); print("photo     %s: %s" % (n, r["attribution"]))
    if rows and not a.dry_run:
        with open(os.path.join(tmp, "photo_changes.csv"), "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "import_photo_batch.py"), tmp], check=True)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "photo_licences.py")], check=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)
    if not a.dry_run:
        res["species"] = dict(sorted(res["species"].items()))
        json.dump(res, open(outp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("%d checked: %d with a photo, %d without" % (len(todo), sum(1 for k, _ in todo if res["species"][k]["found"]), sum(1 for k, _ in todo if not res["species"][k]["found"])))


if __name__ == "__main__":
    main()
