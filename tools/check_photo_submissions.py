#!/usr/bin/env python3
"""Did anyone send the creator a photo (Send to creator), post a sighting, or report one?

v6.63 (Eduardo, F62: "a button underneath to Send to creator, which you tell me if anyone did").
The app writes:
  photoSubmissions/{id}  {uid, species, sci, common, photo (JPEG data URL), consent: true, takenOn, at, ver}
  sightings/{id}         {uid, name (nickname), species, sci, common, when, place, cond, photo, lat, lng, at, hidden, reports}
  sightingReports/{id}   {post, uid, at}            (sightings preview)
The Firestore rules let nobody read photoSubmissions / sightingReports from the app (only admins), so this script
reads them with an ADMIN login (Google Cloud), which the rules don't apply to. It never changes anything.

Usage:
  python3 tools/check_photo_submissions.py                 # counts + one line per item (newest first)
  python3 tools/check_photo_submissions.py --since 2026-12-01
  python3 tools/check_photo_submissions.py --save DIR      # also save the photos sent in as DIR/<date>-<species>-<id>.jpg
  python3 tools/check_photo_submissions.py --json          # the same, as JSON (no photo data)

Login (one of):
  * gcloud: `gcloud auth login` (or `gcloud auth application-default login`) with an account that can read the
    Firebase project snakelist-7f5b4 - the script runs `gcloud auth print-access-token`.
  * FIRESTORE_TOKEN=<an OAuth access token with the datastore or cloud-platform scope> in the environment.

Without a login: Firebase console -> Firestore Database -> Data -> the photoSubmissions collection (each document is
one photo; its "at" field is when it was sent). Or the Query builder: collection photoSubmissions, order by at desc.
"""
import argparse, base64, json, os, re, subprocess, sys, urllib.request, urllib.error

PROJECT = os.environ.get("SL_FIREBASE_PROJECT", "snakelist-7f5b4")
BASE = "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents" % PROJECT


def token():
    t = os.environ.get("FIRESTORE_TOKEN", "").strip()
    if t:
        return t
    for cmd in (["gcloud", "auth", "print-access-token"], ["gcloud", "auth", "application-default", "print-access-token"]):
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
            if out.returncode == 0 and out.stdout.strip():
                return out.stdout.strip()
        except (OSError, subprocess.TimeoutExpired):
            pass
    sys.exit("No login: run `gcloud auth login` with an account that can read the Firebase project %s, or set FIRESTORE_TOKEN.\n"
             "(Or look in the Firebase console: Firestore Database -> Data -> photoSubmissions.)" % PROJECT)


def value(v):
    """A Firestore REST value -> a plain Python value."""
    if "stringValue" in v: return v["stringValue"]
    if "integerValue" in v: return int(v["integerValue"])
    if "doubleValue" in v: return float(v["doubleValue"])
    if "booleanValue" in v: return v["booleanValue"]
    if "timestampValue" in v: return v["timestampValue"]
    if "nullValue" in v: return None
    if "mapValue" in v: return {k: value(x) for k, x in v["mapValue"].get("fields", {}).items()}
    if "arrayValue" in v: return [value(x) for x in v["arrayValue"].get("values", [])]
    return None


def query(tok, collection, since=None):
    q = {"from": [{"collectionId": collection}], "orderBy": [{"field": {"fieldPath": "at"}, "direction": "DESCENDING"}], "limit": 500}
    if since:
        q["where"] = {"fieldFilter": {"field": {"fieldPath": "at"}, "op": "GREATER_THAN_OR_EQUAL", "value": {"timestampValue": since + "T00:00:00Z"}}}
    req = urllib.request.Request(BASE + ":runQuery", data=json.dumps({"structuredQuery": q}).encode(),
                                 headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
    try:
        rows = json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        sys.exit("Firestore said %s for %s: %s" % (e.code, collection, e.read().decode("utf-8", "replace")[:400]))
    out = []
    for r in rows:
        d = r.get("document")
        if not d:
            continue
        f = {k: value(v) for k, v in d.get("fields", {}).items()}
        f["_id"] = d["name"].rsplit("/", 1)[1]
        out.append(f)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--since", help="only items sent on or after this date (YYYY-MM-DD)")
    ap.add_argument("--save", metavar="DIR", help="save the photos sent to the creator into DIR")
    ap.add_argument("--json", action="store_true", help="print JSON")
    a = ap.parse_args()
    if a.since and not re.match(r"^\d{4}-\d{2}-\d{2}$", a.since):
        sys.exit("--since: write the date like 2026-12-01")
    tok = token()
    subs, posts, reports = query(tok, "photoSubmissions", a.since), query(tok, "sightings", a.since), query(tok, "sightingReports", a.since)

    def short(uid):  # (an account id is not a name, but only a short piece of it is shown)
        return (uid or "?")[:6] + "..."

    if a.save:
        os.makedirs(a.save, exist_ok=True)
        for s in subs:
            m = re.match(r"^data:image/jpeg;base64,(.*)$", s.get("photo") or "", re.S)
            if m:
                fn = os.path.join(a.save, "%s-%s-%s.jpg" % ((s.get("at") or "")[:10], re.sub(r"[^a-z0-9-]", "", s.get("species", "x")), s["_id"][:8]))
                with open(fn, "wb") as fh:
                    fh.write(base64.b64decode(m.group(1)))
    for L in (subs, posts):
        for s in L:
            s["photoKB"] = round(len(s.pop("photo", "") or "") * 3 / 4 / 1024)
    if a.json:
        print(json.dumps({"project": PROJECT, "photoSubmissions": subs, "sightings": posts, "sightingReports": reports}, indent=1, ensure_ascii=False))
        return
    print("SnakeList (%s)%s" % (PROJECT, " since " + a.since if a.since else ""))
    print("\nPhotos sent to the creator: %d" % len(subs))
    for s in subs:
        print("  %s  %-28s %-26s taken %-10s %4d KB  from %s  (%s)" % ((s.get("at") or "")[:16].replace("T", " "), s.get("common") or s.get("species"), s.get("sci", ""),
              s.get("takenOn") or "?", s["photoKB"], short(s.get("uid")), s["_id"]))
    print("\nSightings posted: %d (%d hidden after a report)" % (len(posts), sum(1 for p in posts if p.get("hidden"))))
    for p in posts:
        print("  %s  %-28s by %-16s seen %-10s %-30s %s%s" % ((p.get("at") or "")[:16].replace("T", " "), p.get("common") or p.get("species"), p.get("name", ""),
              p.get("when") or "?", (p.get("place") or "place unknown")[:30], "photo" if p["photoKB"] else "no photo", "  HIDDEN (reported)" if p.get("hidden") else ""))
    print("\nReports: %d" % len(reports))
    for r in reports:
        print("  %s  sighting %s  by %s" % ((r.get("at") or "")[:16].replace("T", " "), r.get("post"), short(r.get("uid"))))
    if a.save:
        print("\nPhotos saved in %s" % a.save)


if __name__ == "__main__":
    main()
