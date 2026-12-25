#!/usr/bin/env python3
"""gallery-p24 (24 Dec 2026, Eduardo: "Snakelist should let you see more than one photo."): more real photographs per species.

Source: iNaturalist (api.inaturalist.org), research-grade observations only, photos licensed CC0 or CC BY only
(SnakeList's licence rule, tools/licence/policy.py), each one credited (photographer, licence, link to the photo and the
observation). Wikimedia Commons was not reachable from the build machine (HTTP 429), so it is not used this round.

How a species is verified (never by name alone):
  1. every active iNaturalist species under Serpentes (taxon 85553) is listed; a SnakeList species is matched only when its
     catalogue name (data/catalog/catalog.json) is EXACTLY the iNaturalist species name - synonyms are not matched (an old
     name can cover a species that was later split);
  2. observations are asked for by that taxon id, and each one is checked again: its taxon must be that taxon or one of its
     subspecies (the taxon id is in its ancestry), research grade, annotated Alive (never a dead snake - the same rule as the
     pages' own photo lookup), and not annotated as a shed skin, bone, track or egg.
Labels (Adult / Juvenile / Male / Female / subspecies) come only from iNaturalist's own data (annotations, the observation's
taxon); nothing is guessed. Colour form, habitat and "close-up" are not recorded by iNaturalist, so they are never labelled.

Duplicates: one photo per observation, never the species' existing SnakeList photo (same iNaturalist photo id), at most two
per photographer, and the photos SnakeList took out on purpose (NOSHOW) are never used.

Images are NOT copied into the repository: the pages show iNaturalist's open-data copies (inaturalist-open-data.s3...: small
240 px for thumbnails, medium 500 px on the page, large 1024 px full screen, original only when zoomed), as the species pages
already do for their main photo. Only the records are stored.

Usage:
  python3 tools/gallery_photos.py fetch --cache <dir>     # slow: about one request a second (iNaturalist's guideline)
  python3 tools/gallery_photos.py build --cache <dir>     # writes data/gallery-photos.json, species-photos/gallery.json and the
                                                         # app's blocks in snakelist-synced.html
  (photos-p24: a build rewrites the two gallery files from this cache alone - run tools/photos_p24_wide.py apply again after it,
   or the 190 photos of the wider search are lost)
  python3 tools/gallery_photos.py blocks                  # only the app's blocks (counts, card photos), from gallery.json
  python3 tools/gallery_photos.py review                  # takes the photos rejected in data/photos-p24-watermark-review.json
                                                         # out of both gallery files, then writes the blocks
  (photos-p24-watermark, 25 Dec 2026: every lead photo was looked at; build, blocks, review and photos_p24_wide.py apply all
   leave out the photos rejected there - a watermark, a dead snake, a snake that can't be made out, another subject)
"""
import json, os, re, sys, time, urllib.request, urllib.parse, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.inaturalist.org/v1/"
UA = "generic-research-client/1.0"  # (a generic client name, photos-p24)
MAX_TOTAL = 8          # photos per species shown in the gallery, the existing SnakeList photo included
SERPENTES = 85553
NOSHOW = {"686444096", "361861740", "469163756", "413023143", "446866738", "59701035", "393889698"}
LIFE = {2: "Adult", 8: "Juvenile"}
SEX = {10: "Female", 11: "Male"}
BAD_EVIDENCE = {25, 26, 27, 28, 30, 31, 23, 32, 29, 35}   # scat, track, bone, molt, egg, hair, feather, leafmine, gall, construction


REVIEW_FILE = os.path.join(ROOT, "data", "photos-p24-watermark-review.json")


def rejected():
    """photo ids rejected when looked at (photos-p24-watermark): never shown, whatever a build or merge picks"""
    if not os.path.exists(REVIEW_FILE): return set()
    return {int(k) for k in json.load(open(REVIEW_FILE, encoding="utf-8")).get("reject", {})}


def apply_review():
    """take the rejected photos out of data/gallery-photos.json and species-photos/gallery.json (the order of the rest is kept, so
    a species whose first photo was rejected now leads with its next photo); a species left with none is dropped from both"""
    rej = rejected()
    gp_f = os.path.join(ROOT, "data", "gallery-photos.json")
    comp_f = os.path.join(ROOT, "species-photos", "gallery.json")
    data = json.load(open(gp_f, encoding="utf-8"))
    comp = json.load(open(comp_f, encoding="utf-8"))
    gone = 0
    for sid in list(data["species"]):
        v = data["species"][sid]
        keep = [r for r in v["photos"] if int(r["pid"]) not in rej]
        gone += len(v["photos"]) - len(keep)
        if keep: v["photos"] = keep
        else: del data["species"][sid]
    for sid in list(comp["s"]):
        keep = [r for r in comp["s"][sid] if int(r[0]) not in rej]
        if keep: comp["s"][sid] = keep
        else: del comp["s"][sid]
    data["watermark_review"] = {"file": "data/photos-p24-watermark-review.json", "rejected": len(rej),
                                "how": "every lead photo looked at on contact sheets; rejected photos are left out by tools/gallery_photos.py and tools/photos_p24_wide.py"}
    json.dump(data, open(gp_f, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(comp, open(comp_f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    return gone


def get(url, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # rate limit / network: wait and try again
            wait = 5 * (k + 1) * (3 if "429" in str(e) else 1)
            print("  retry in %ds: %s" % (wait, e), file=sys.stderr)
            time.sleep(wait)
    return None


def app_items():
    s = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    d = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', s, re.S).group(1))
    return d["items"], d.get("hidden", {})


def catalog():
    return json.load(open(os.path.join(ROOT, "data", "catalog", "catalog.json"), encoding="utf-8"))["species"]


def fetch(cache):
    os.makedirs(os.path.join(cache, "obs"), exist_ok=True)
    tf = os.path.join(cache, "taxa.json")
    if not os.path.exists(tf):
        taxa, page = [], 1
        while True:
            d = get(API + "taxa?taxon_id=%d&rank=species&is_active=true&per_page=200&page=%d&order_by=id" % (SERPENTES, page))
            if not d: sys.exit("taxa list failed")
            taxa += [{"id": t["id"], "name": t["name"], "obs": t.get("observations_count", 0), "anc": t.get("ancestor_ids", [])} for t in d["results"]]
            print("taxa page %d: %d / %d" % (page, len(taxa), d["total_results"]))
            if len(taxa) >= d["total_results"] or not d["results"]: break
            page += 1; time.sleep(1.1)
        json.dump(taxa, open(tf, "w"))
    taxa = json.load(open(tf))
    by = {}
    for t in taxa:
        by.setdefault(t["name"].lower(), []).append(t)
    todo = []
    for c in catalog():
        if c["status"] != "living": continue
        m = by.get(c["name"].lower(), [])
        if len(m) == 1 and m[0]["obs"] > 0 and SERPENTES in m[0]["anc"]:
            todo.append((c["id"], m[0]))
    print("species to ask for: %d" % len(todo))
    for n, (sid, t) in enumerate(todo):
        f = os.path.join(cache, "obs", "%d.json" % t["id"])
        if os.path.exists(f): continue
        q = {"taxon_id": t["id"], "quality_grade": "research", "photos": "true", "photo_license": "cc0,cc-by",
             "term_id": 17, "term_value_id": 18, "order_by": "votes", "per_page": 60}
        d = get(API + "observations?" + urllib.parse.urlencode(q))
        if d is None: continue
        keep = []
        for o in d.get("results", []):
            keep.append({"id": o["id"], "q": o.get("quality_grade"), "user": (o.get("user") or {}).get("login"), "uname": (o.get("user") or {}).get("name"),
                         "taxon": {k: (o.get("taxon") or {}).get(k) for k in ("id", "name", "rank", "ancestor_ids")},
                         "ann": [[a.get("controlled_attribute_id"), a.get("controlled_value_id"), a.get("vote_score", 0)] for a in o.get("annotations") or []],
                         "photos": [{k: p.get(k) for k in ("id", "license_code", "original_dimensions", "url", "attribution", "flags", "hidden")} for p in (o.get("photos") or [])[:3]]})
        json.dump({"total": d.get("total_results", 0), "results": keep, "fetched": datetime.date.today().isoformat()}, open(f, "w"))
        if n % 50 == 0: print("%d / %d  %s  (%d)" % (n, len(todo), sid, d.get("total_results", 0)), flush=True)
        time.sleep(1.05)


def author_of(p, o):
    a = re.sub(r"^\s*(\(c\)|©)\s*", "", p.get("attribution") or "", flags=re.I)
    a = re.sub(r",?\s*(some|all|no) rights reserved.*$", "", a, flags=re.I).strip()
    a = re.sub(r"\s*\((CC[^)]*|public domain)\)\s*$", "", a, flags=re.I).strip()
    if a.lower() in ("", "no rights reserved"): a = ""
    return a or o.get("uname") or o.get("user") or ""


def candidates(sid, tid, raw, skip_pid):
    out, seen_obs = [], set()
    for o in raw["results"]:
        tx = o["taxon"] or {}
        if o.get("q") != "research": continue
        if tx.get("id") != tid and tid not in (tx.get("ancestor_ids") or []): continue   # the taxon id, not the name
        ann = {}
        for a, v, sc in o["ann"]:
            if (sc or 0) >= 0: ann.setdefault(a, set()).add(v)
        if 18 not in ann.get(17, set()) or 19 in ann.get(17, set()): continue            # Alive, never Dead
        if ann.get(22, set()) & BAD_EVIDENCE: continue                                    # a snake, not a shed skin / bone / egg
        if o["id"] in seen_obs: continue
        for p in o["photos"][:1]:                                                         # the observation's own first photo
            lic = (p.get("license_code") or "").lower()
            if lic not in ("cc0", "cc-by") or p.get("hidden") or p.get("flags"): continue
            pid = str(p["id"])
            if pid in NOSHOW or pid == skip_pid: continue
            dim = p.get("original_dimensions") or {}
            w, h = dim.get("width") or 0, dim.get("height") or 0
            if min(w, h) < 480 or max(w, h) < 800 or not (0.5 <= w / float(h or 1) <= 2.2): continue
            u = p.get("url") or ""
            m = re.match(r"^(https://[^/]+/photos/\d+/)square\.(\w+)$", u)
            if not m or m.group(1).split("/")[2] not in ("inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org"): continue
            tags = [LIFE[v] for v in sorted(ann.get(1, set())) if v in LIFE][:1] + [SEX[v] for v in sorted(ann.get(9, set())) if v in SEX][:1]
            rec = {"pid": int(pid), "ext": m.group(2), "w": w, "h": h, "by": author_of(p, o), "lic": lic, "obs": o["id"], "user": o.get("user") or ""}
            if m.group(1).split("/")[2] != "inaturalist-open-data.s3.amazonaws.com": rec["host"] = m.group(1).split("/")[2]
            if tags: rec["tags"] = tags
            if tx.get("rank") == "subspecies" and tx.get("name"): rec["ssp"] = tx["name"]
            out.append(rec); seen_obs.add(o["id"])
    return out


def near(a, b):
    """the same photographer uploading within a few thousand photo ids (minutes apart): the same outing, very likely the same snake"""
    return a["by"].lower() == b["by"].lower() and abs(a["pid"] - b["pid"]) < 3000


def choose(c, n, primary=None):
    """the gallery's photos: the most-liked first, then a juvenile and other subspecies when iNaturalist records them,
    at most two per photographer, never two from the same outing (nor one from the outing of the species' existing photo)"""
    pick, per = [], {}
    def take(r):
        if r in pick or per.get(r["user"], 0) >= 2 or len(pick) >= n: return False
        if (primary and near(r, primary)) or any(near(r, q) for q in pick): return False
        pick.append(r); per[r["user"]] = per.get(r["user"], 0) + 1; return True
    if c: take(c[0])
    juv = [r for r in c if "Juvenile" in r.get("tags", [])]
    if juv: take(juv[0])
    ssp = []
    for r in c:
        if r.get("ssp") and r["ssp"] not in ssp and r["ssp"] not in [x.get("ssp") for x in pick]:
            ssp.append(r["ssp"])
            if len(ssp) <= 2: take(r)
    for r in c: take(r)
    # keep the most-liked order for what was picked (the juvenile / subspecies just make sure they are in)
    order = {id(r): i for i, r in enumerate(c)}
    return sorted(pick, key=lambda r: order[id(r)])


def app_blocks():
    """the app's two small data blocks, from species-photos/gallery.json:
    #sl-gallery-p24-counts  {id: number of photos} for every species with 2+ (so a card can say so before anything loads);
    #sl-photos-p24-cards    {id: [pid, ext, photographer, licence (0 = CC0, 1 = CC BY), host?]} (photos-p24, 25 Dec 2026): the
                            card photo of a species whose only verified photos are gallery photos - the first of them, the same
                            photo its species page leads with - so the card and the page agree (before: "No openly licensed photo yet")"""
    items, hidden = app_items()
    gal = json.load(open(os.path.join(ROOT, "species-photos", "gallery.json"), encoding="utf-8"))["s"]
    rej = rejected()
    counts, cards = {}, {}
    for sid, x in gal.items():
        x = [r for r in x if int(r[0]) not in rej]   # (photos-p24-watermark: a rejected photo is never a card photo)
        it = items.get(sid)
        has1 = bool(it) and not str(it[2]).startswith("Illustration")
        tot = (1 if has1 else 0) + len(x)
        if tot > 1: counts[sid] = tot
        if not has1 and x:
            r = x[0]
            cards[sid] = [r[0], r[1], r[4], r[5]] + ([r[9]] if len(r) > 9 and r[9] else [])
    p = os.path.join(ROOT, "snakelist-synced.html")
    s = open(p, encoding="utf-8").read()
    # (photos-p24-watermark: the rejected photo ids, so the app's live photo look-up never finds them again either - read into its NOSHOW)
    for bid, val in (("sl-gallery-p24-counts", counts), ("sl-photos-p24-cards", cards), ("sl-photos-p24-reject", sorted(rej))):
        blk = '<script type="application/json" id="%s">' % bid + json.dumps(val, ensure_ascii=False, separators=(",", ":"), sort_keys=True).replace("</", "<\\/") + "</script>"
        if 'id="%s"' % bid in s:
            s = re.sub(r'<script type="application/json" id="%s">.*?</script>' % bid, lambda m: blk, s, count=1, flags=re.S)
        elif bid == "sl-photos-p24-cards":
            # (right after #photo-index: the photo code that reads it runs while the page is still arriving)
            m = re.search(r'<script type="application/json" id="photo-index">.*?</script>', s, re.S)
            s = s[:m.end()] + "\n" + blk + s[m.end():]
        elif bid == "sl-photos-p24-reject":
            m = re.search(r'<script type="application/json" id="sl-photos-p24-cards">.*?</script>', s, re.S)
            s = s[:m.end()] + "\n" + blk + s[m.end():]
        else:
            sys.exit("snakelist-synced.html has no %s block yet (add it next to #photo-index)" % bid)
    open(p, "w", encoding="utf-8").write(s)
    return counts, cards


def build(cache):
    items, hidden = app_items()
    rej = rejected()
    taxa = {t["name"].lower(): t for t in json.load(open(os.path.join(cache, "taxa.json")))}
    out, compact, counts = {}, {}, {}
    stats = {"species_with_new": 0, "new_photos": 0, "before": {"0": 0, "1": 0, "2+": 0}, "after": {"0": 0, "1": 0, "2+": 0}}
    for c in catalog():
        if c["status"] != "living": continue
        sid = c["id"]
        it = items.get(sid)
        has1 = bool(it) and not str(it[2]).startswith("Illustration")
        stats["before"]["1" if has1 else "0"] += 1
        skip = str(it[4]).split(".")[0] if has1 and len(it) > 4 and it[4] else ""
        t = taxa.get(c["name"].lower())
        new = []
        if t:
            f = os.path.join(cache, "obs", "%d.json" % t["id"])
            if os.path.exists(f):
                prim = {"by": str(it[2]).rpartition(", ")[0] or str(it[2]), "pid": int(skip)} if skip.isdigit() else None
                new = choose(candidates(sid, t["id"], json.load(open(f)), skip), MAX_TOTAL - (1 if has1 else 0), prim)
                new = [r for r in new if r["pid"] not in rej]   # photos-p24-watermark: rejected when looked at
        tot = (1 if has1 else 0) + len(new)
        stats["after"]["0" if tot == 0 else "1" if tot == 1 else "2+"] += 1
        if not new: continue
        stats["species_with_new"] += 1; stats["new_photos"] += len(new)
        out[sid] = {"taxon": t["id"], "name": t["name"], "photos": [{k: v for k, v in r.items() if k != "user"} for r in new]}
        # compact, for the app: [pid, ext, w, h, by, lic(0 = CC0, 1 = CC BY), obs, tags, ssp, host]
        compact[sid] = [[r["pid"], r["ext"], r["w"], r["h"], r["by"], 0 if r["lic"] == "cc0" else 1, r["obs"], r.get("tags", []), r.get("ssp", "")] + ([r["host"]] if r.get("host") else []) for r in new]
        if has1: counts[sid] = tot
    meta = {"about": __doc__.strip().split("\n\n")[0] + " Written by tools/gallery_photos.py build.", "source": "iNaturalist (research grade; CC0 / CC BY only; annotated Alive)",
            "built": datetime.date.today().isoformat(), "max_per_species": MAX_TOTAL, "stats": stats}
    json.dump(dict(meta, species=out), open(os.path.join(ROOT, "data", "gallery-photos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump({"v": 1, "built": meta["built"], "s": compact}, open(os.path.join(ROOT, "species-photos", "gallery.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    app_blocks()
    print(json.dumps(stats, indent=1))


if __name__ == "__main__":
    if sys.argv[1:2] == ["review"]:
        g = apply_review(); c, k = app_blocks(); print("photos taken out: %d; counts: %d, card photos: %d" % (g, len(c), len(k))); sys.exit(0)
    if sys.argv[1:2] == ["blocks"]:
        c, k = app_blocks(); print("counts: %d, card photos: %d" % (len(c), len(k))); sys.exit(0)
    if len(sys.argv) < 4 or sys.argv[2] != "--cache": sys.exit(__doc__)
    {"fetch": fetch, "build": build}[sys.argv[1]](sys.argv[3])
