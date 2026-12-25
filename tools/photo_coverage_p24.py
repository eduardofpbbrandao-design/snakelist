#!/usr/bin/env python3
"""photos-p24 (25 Dec 2026, brief 05 section 11): SnakeList's photo coverage in real numbers, before and after, with the exact
names of every species still without a photo and the reason (section 10).

A species' photos = its built-in card photo (#photo-index items, not an illustration, licence allowed) + its gallery photos
(species-photos/gallery.json). "Before" = the files as committed at --before (default HEAD), "after" = the working tree.

Reasons for a living species with no photo (each species gets the first that applies):
  awaiting photographer permission  - SnakeList has a photo whose licence does not allow it (CC BY-NC ...); the photographer is
                                      identified and the permission request is prepared (data/photo-permissions.json, "needed")
  found but not openly licensed     - a built-in photo hidden by the licence rule (no permission entry)
  found but not usable              - an openly licensed candidate was found in this round but rejected when looked at
                                      (data/photos-p24-review.json: dead / not clearly alive / not a snake photo / doubtful)
  on iNaturalist, nothing usable    - iNaturalist has observations of it, but none research grade with a CC0 / CC BY photo of a
                                      snake that is not marked dead
  no known image                    - iNaturalist has no observation of it (or no taxon by that name or a documented synonym)

Usage: python3 tools/photo_coverage_p24.py [--before <git rev>] [--g24 <gallery cache dir with taxa.json>] [--wide <dir>]
Writes data/photo-coverage-p24.json and prints the Markdown table.
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def arg(k, d=None):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d


def git_show(rev, path):
    return subprocess.run(["git", "-C", ROOT, "show", "%s:%s" % (rev, path)], capture_output=True, text=True, check=True).stdout


def photo_index(html):
    return json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', html, re.S).group(1))


def counts(cat, items, gal):
    out = {}
    for c in cat:
        it = items.get(c["id"])
        has1 = bool(it) and not str(it[2]).startswith("Illustration")
        out[c["id"]] = (1 if has1 else 0) + len(gal.get(c["id"], []))
    return out


def main():
    before = arg("--before", "HEAD")
    cat = json.load(open(os.path.join(ROOT, "data", "catalog", "catalog.json"), encoding="utf-8"))["species"]
    living = [c for c in cat if c["status"] == "living"]
    gone = [c for c in cat if c["status"] != "living"]
    app_now = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    pi_now = photo_index(app_now)
    pi_then = photo_index(git_show(before, "snakelist-synced.html"))
    gal_now = json.load(open(os.path.join(ROOT, "species-photos", "gallery.json"), encoding="utf-8"))["s"]
    gal_then = json.loads(git_show(before, "species-photos/gallery.json"))["s"]
    n_now, n_then = counts(living, pi_now["items"], gal_now), counts(living, pi_then["items"], gal_then)
    gp = json.load(open(os.path.join(ROOT, "data", "gallery-photos.json"), encoding="utf-8"))["species"]

    def row(n):
        z = sum(1 for v in n.values() if v == 0); o = sum(1 for v in n.values() if v == 1); m = sum(1 for v in n.values() if v >= 2)
        return {"with": o + m, "without": z, "one": o, "multiple": m, "photos": sum(n.values())}
    rb, ra = row(n_then), row(n_now)
    # low quality (measured): photos under 800 px on the long side (the gallery records carry the original's size; the built-in
    # card tiles are SnakeList's own 540 x 360 crops of larger originals, not measured here)
    small = sum(1 for v in gp.values() for p in v["photos"] if max(p["w"], p["h"]) < 800)
    # reasons
    perm = json.load(open(os.path.join(ROOT, "data", "photo-permissions.json"), encoding="utf-8"))
    rev_f = os.path.join(ROOT, "data", "photos-p24-review.json")
    rev = json.load(open(rev_f, encoding="utf-8")) if os.path.exists(rev_f) else {"reject": {}, "species_rejected": {}}
    g24 = arg("--g24")
    taxa = {}
    if g24 and os.path.exists(os.path.join(g24, "taxa.json")):
        for t in json.load(open(os.path.join(g24, "taxa.json"))): taxa.setdefault(t["name"].lower(), []).append(t)
    wide = arg("--wide")
    syn = json.load(open(os.path.join(wide, "syn-decisions.json"))) if wide and os.path.exists(os.path.join(wide, "syn-decisions.json")) else {}
    reasons, names = {}, {}
    for c in living:
        if n_now[c["id"]]: continue
        sid = c["id"]
        if sid in pi_now.get("hidden", {}) and perm.get(sid, {}).get("permission") == "needed": r = "awaiting photographer permission"
        elif sid in pi_now.get("hidden", {}): r = "found but not openly licensed"
        elif sid in rev.get("species_rejected", {}): r = "found but not usable"
        else:
            t = taxa.get(c["name"].lower(), [])
            obs = t[0]["obs"] if len(t) == 1 else (syn.get(sid, {}).get("obs", 0) if syn.get(sid, {}).get("ok") else 0)
            r = "on iNaturalist, nothing usable" if obs > 0 else "no known image"
        reasons[r] = reasons.get(r, 0) + 1
        names.setdefault(r, []).append(c["name"] + ((" (" + c["common"] + ")") if c.get("common") else ""))
    newly = sorted(c["name"] for c in living if n_now[c["id"]] and not n_then[c["id"]])
    more = sorted(c["name"] for c in living if n_now[c["id"]] > n_then[c["id"]] and n_then[c["id"]])
    out = {"about": __doc__.strip().split("\n\n")[0], "before_rev": subprocess.run(["git", "-C", ROOT, "rev-parse", "--short", before], capture_output=True, text=True).stdout.strip(),
           "living": len(living), "extinct_or_fossil": len(gone), "extinct": sum(1 for c in gone if c["status"] == "extinct"), "fossil": sum(1 for c in gone if c["status"] == "fossil"),
           "before": rb, "after": ra, "gallery_photos_under_800px": small, "uncertain_id": 0,
           "reasons_without_photo": reasons, "species_gaining_first_photo": newly, "species_gaining_more_photos": len(more),
           "without_photo_by_reason": {k: sorted(v) for k, v in names.items()},
           "found_not_usable_photos": len(rev.get("reject", {}))}
    json.dump(out, open(os.path.join(ROOT, "data", "photo-coverage-p24.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    f = lambda x: "{:,}".format(x)
    print("| Living species (%s) | Before (%s) | After |" % (f(len(living)), out["before_rev"]))
    print("|---|---|---|")
    for k, lab in (("with", "with at least one photo"), ("without", "without a photo"), ("one", "only one photo"), ("multiple", "2 or more photos"), ("photos", "photos in all")):
        print("| %s | %s | %s |" % (lab, f(rb[k]), f(ra[k])))
    print("\nreasons:", json.dumps(reasons), "\nfirst photo:", len(newly), "more photos:", len(more), "under 800px:", small)


if __name__ == "__main__":
    main()
