#!/usr/bin/env python3
"""photos-p24 (25 Dec 2026, brief docs/requests/2026-12-24/05-full-integration-and-photos.md, sections 5-11): a wider search for
openly licensed photos of the living species that still have none, after gallery-p24 (tools/gallery_photos.py).

gallery-p24 asked iNaturalist only for observations ANNOTATED "Alive" whose catalogue name was exactly an iNaturalist species name.
For the 2,286 living species left with no photo this tool looks further, without loosening any rule that matters:

  1. Names: a catalogue name that is not an iNaturalist species name is looked up as a DOCUMENTED SYNONYM - iNaturalist's own
     taxon search must say it matched that exact name (matched_term) as a synonym of an active species under Serpentes, or
     SnakeList's catalogue must list the iNaturalist name among the species' synonyms. Refused when the iNaturalist species is
     itself another SnakeList species, or when two SnakeList species would land on the same iNaturalist taxon (a lump: its
     photos could be of the other species).
  2. Observations without the Alive annotation: most iNaturalist sightings carry no Alive / Dead annotation at all. They are asked
     for with "not annotated Dead" (without_term_value_id=19); research grade; each PHOTO's own licence must be cc0 or cc-by
     (tools/licence/policy.py: iNaturalist CC BY-SA / NC / ND are not shown); not hidden / flagged; not a shed skin / bone / egg;
     no "dead", "road kill", "DOR", "killed", "specimen", "museum", "preserved" ... in the observation's description or tags.
     Because "not annotated" is not "alive", every such photo was then LOOKED AT (contact sheets, docs/evidence/photos-p24/)
     and only clearly live snakes of the right kind of animal were kept (review list: data/photos-p24-review.json).
  3. GBIF (api.gbif.org) human observations with images, for species iNaturalist has nothing usable for (counted only; see the
     report).
Wikimedia Commons still answered HTTP 429 (too many requests) from this machine on 25 Dec, so it was not used.

Requests: about one a second, a generic client name (no site name), results cached in --cache.

Usage:
  python3 tools/photos_p24_wide.py syn   --cache <dir>   # synonym lookups for catalogue names iNaturalist does not use
  python3 tools/photos_p24_wide.py wide  --cache <dir>   # observations (not annotated Dead) for every species still without a photo
  python3 tools/photos_p24_wide.py gbif  --cache <dir>   # GBIF image records for the rest (counted for the report)
  python3 tools/photos_p24_wide.py sheets --cache <dir>  # candidates + contact sheets to look at
  python3 tools/photos_p24_wide.py apply --cache <dir>   # merges the approved photos into data/gallery-photos.json / gallery.json
"""
import json, os, re, sys, time, urllib.request, urllib.parse, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gallery_photos as GP  # noqa: E402

API = "https://api.inaturalist.org/v1/"
UA = "generic-research-client/1.0"
SERPENTES = 85553
GALLERY_CACHE_HINT = "the gallery-p24 cache (taxa.json) is needed: --g24 <dir>"
DEADWORDS = re.compile(r"\b(dead|deceased|d\.?o\.?r\.?|road[- ]?kill(?:ed)?|run over|killed|carcass|corpse|remains|specimen|museum|preserved|"
                       r"formalin|ethanol|alcohol|voucher|collected|euthan|skeleton|skull|shed|exuvi|slough|morto|muerto|muerta|atropelad|tot\b|überfahren)\b", re.I)


def get(url, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            wait = 5 * (k + 1) * (3 if "429" in str(e) else 1)
            print("  retry in %ds: %s" % (wait, e), file=sys.stderr)
            time.sleep(wait)
    return None


def state(g24):
    """living catalogue species with no photo at all (no card photo, no gallery photo)"""
    items, hidden = GP.app_items()
    gal = json.load(open(os.path.join(ROOT, "species-photos", "gallery.json"), encoding="utf-8"))["s"]
    taxa = json.load(open(os.path.join(g24, "taxa.json")))
    return items, hidden, gal, taxa


def has_card(items, sid):
    it = items.get(sid)
    return bool(it) and not str(it[2]).startswith("Illustration")


def zero_species(items, gal):
    return [c for c in GP.catalog() if c["status"] == "living" and not has_card(items, c["id"]) and not gal.get(c["id"])]


def syn(cache, g24):
    items, hidden, gal, taxa = state(g24)
    by = {}
    for t in taxa: by.setdefault(t["name"].lower(), []).append(t)
    living = {c["name"].lower(): c["id"] for c in GP.catalog() if c["status"] == "living"}
    out_f = os.path.join(cache, "syn.json")
    out = json.load(open(out_f)) if os.path.exists(out_f) else {}
    todo = [c for c in zero_species(items, gal) if c["name"].lower() not in by]
    print("names iNaturalist does not use: %d" % len(todo))
    for c in todo:
        if c["id"] in out: continue
        d = get(API + "taxa?" + urllib.parse.urlencode({"q": c["name"], "per_page": 10, "is_active": "true"}))
        time.sleep(1.05)
        if d is None: continue
        res = []
        for t in d.get("results", []):
            res.append({"id": t["id"], "name": t["name"], "rank": t.get("rank"), "active": t.get("is_active"), "matched_term": t.get("matched_term"),
                        "obs": t.get("observations_count", 0), "anc": t.get("ancestor_ids", [])})
        out[c["id"]] = {"name": c["name"], "synonyms": c.get("synonyms", []), "results": res}
        json.dump(out, open(out_f, "w"), indent=0)
    # decide
    dec = {}
    target_count = {}
    for sid, v in out.items():
        pick, why = None, ""
        for t in v["results"]:
            if t["rank"] != "species" or not t["active"] or SERPENTES not in (t["anc"] or []): continue
            mt = (t.get("matched_term") or "").strip().lower()
            if t["name"].lower() == v["name"].lower(): continue
            if mt == v["name"].lower():
                pick, why = t, "iNaturalist lists %s as a synonym of %s" % (v["name"], t["name"]); break
            if t["name"].lower() in [s.lower() for s in v["synonyms"]]:
                pick, why = t, "SnakeList's catalogue lists %s as a synonym of %s" % (t["name"], v["name"]); break
        if not pick: dec[sid] = {"ok": False, "why": "no documented synonym on iNaturalist"}; continue
        other = [c["id"] for c in GP.catalog() if c["id"] != sid and pick["name"].lower() in [x.lower() for x in c.get("synonyms", [])]]
        if other:
            dec[sid] = {"ok": False, "why": "iNaturalist's %s is also a synonym of other SnakeList species (%s) - its photos could be of them" % (pick["name"], ", ".join(other))}; continue
        if pick["name"].lower() in living:
            dec[sid] = {"ok": False, "why": "iNaturalist's %s is another SnakeList species (%s)" % (pick["name"], living[pick["name"].lower()])}; continue
        dec[sid] = {"ok": True, "taxon": pick["id"], "inat_name": pick["name"], "obs": pick["obs"], "why": why}
        target_count[pick["id"]] = target_count.get(pick["id"], 0) + 1
    for sid, x in dec.items():
        if x.get("ok") and target_count[x["taxon"]] > 1:
            x["ok"] = False; x["why"] = "two SnakeList species map to iNaturalist's %s (a lump)" % x["inat_name"]
    json.dump(dec, open(os.path.join(cache, "syn-decisions.json"), "w"), indent=1, sort_keys=True)
    print("synonym matches accepted: %d of %d" % (sum(1 for x in dec.values() if x["ok"]), len(dec)))


def wide(cache, g24):
    items, hidden, gal, taxa = state(g24)
    by = {}
    for t in taxa: by.setdefault(t["name"].lower(), []).append(t)
    sdec_f = os.path.join(cache, "syn-decisions.json")
    sdec = json.load(open(sdec_f)) if os.path.exists(sdec_f) else {}
    os.makedirs(os.path.join(cache, "wide"), exist_ok=True)
    todo = []
    for c in zero_species(items, gal):
        m = by.get(c["name"].lower(), [])
        if len(m) == 1 and m[0]["obs"] > 0 and SERPENTES in m[0]["anc"]:
            todo.append((c["id"], m[0]["id"], "exact"))
        elif not m and sdec.get(c["id"], {}).get("ok") and sdec[c["id"]]["obs"] > 0:
            todo.append((c["id"], sdec[c["id"]]["taxon"], "synonym"))
    print("species to ask for: %d" % len(todo))
    for n, (sid, tid, how) in enumerate(todo):
        f = os.path.join(cache, "wide", "%d.json" % tid)
        if os.path.exists(f): continue
        q = {"taxon_id": tid, "quality_grade": "research", "photos": "true", "photo_license": "cc0,cc-by",
             "without_term_value_id": 19, "order_by": "votes", "per_page": 30}
        d = get(API + "observations?" + urllib.parse.urlencode(q))
        time.sleep(1.05)
        if d is None: continue
        keep = []
        for o in d.get("results", []):
            keep.append({"id": o["id"], "q": o.get("quality_grade"), "user": (o.get("user") or {}).get("login"), "uname": (o.get("user") or {}).get("name"),
                         "taxon": {k: (o.get("taxon") or {}).get(k) for k in ("id", "name", "rank", "ancestor_ids")},
                         "ann": [[a.get("controlled_attribute_id"), a.get("controlled_value_id"), a.get("vote_score", 0)] for a in o.get("annotations") or []],
                         "text": ((o.get("description") or "") + " " + " ".join(o.get("tags") or []))[:600],
                         "captive": o.get("captive"),
                         "photos": [{k: p.get(k) for k in ("id", "license_code", "original_dimensions", "url", "attribution", "flags", "hidden")} for p in (o.get("photos") or [])[:4]]})
        json.dump({"sid": sid, "how": how, "total": d.get("total_results", 0), "results": keep, "fetched": datetime.date.today().isoformat()}, open(f, "w"))
        if n % 50 == 0: print("%d / %d  %s  (%d)" % (n, len(todo), sid, d.get("total_results", 0)), flush=True)


def gbif(cache, g24):
    """GBIF: species still without a photo; human observations with an image, outside iNaturalist. Counted for the report."""
    items, hidden, gal, taxa = state(g24)
    out_f = os.path.join(cache, "gbif.json")
    out = json.load(open(out_f)) if os.path.exists(out_f) else {}
    wide_have = set()
    for f in os.listdir(os.path.join(cache, "wide")):
        r = json.load(open(os.path.join(cache, "wide", f)))
        if r["results"]: wide_have.add(r["sid"])
    todo = [c for c in zero_species(items, gal) if c["id"] not in wide_have]
    print("species for GBIF: %d" % len(todo))
    INAT_DS = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"
    for n, c in enumerate(todo):
        if c["id"] in out: continue
        m = get("https://api.gbif.org/v1/species/match?" + urllib.parse.urlencode({"name": c["name"], "kingdom": "Animalia", "strict": "true"}))
        time.sleep(0.6)
        rec = {"name": c["name"], "match": None, "images": []}
        if m and m.get("matchType") == "EXACT" and m.get("rank") == "SPECIES":
            rec["match"] = {k: m.get(k) for k in ("usageKey", "scientificName", "status", "acceptedUsageKey", "orderKey", "classKey", "familyKey")}
            d = get("https://api.gbif.org/v1/occurrence/search?" + urllib.parse.urlencode({"taxonKey": m.get("acceptedUsageKey") or m["usageKey"], "mediaType": "StillImage",
                                                                                            "basisOfRecord": "HUMAN_OBSERVATION", "limit": 50}))
            time.sleep(0.6)
            for o in (d or {}).get("results", []):
                if o.get("datasetKey") == INAT_DS: continue
                for md in o.get("media") or []:
                    if md.get("type") != "StillImage": continue
                    rec["images"].append({"key": o.get("key"), "dataset": o.get("datasetName") or o.get("datasetKey"), "publisher": o.get("publishingOrgKey"),
                                          "species": o.get("species"), "url": md.get("identifier"), "lic": md.get("license"), "creator": md.get("creator") or md.get("rightsHolder"),
                                          "verif": o.get("identificationVerificationStatus"), "remarks": (o.get("occurrenceRemarks") or "")[:200]})
        out[c["id"]] = rec
        if n % 25 == 0:
            json.dump(out, open(out_f, "w"))
            print("%d / %d" % (n, len(todo)), flush=True)
    json.dump(out, open(out_f, "w"))


def candidates(cache, g24):
    """the wide search's candidates per species, every rule but the visual check applied, best first"""
    items, hidden, gal, taxa = state(g24)
    zero = {c["id"] for c in zero_species(items, gal)}
    out = {}
    sdec_f = os.path.join(cache, "syn-decisions.json")
    sdec = json.load(open(sdec_f)) if os.path.exists(sdec_f) else {}
    for f in sorted(os.listdir(os.path.join(cache, "wide"))):
        raw = json.load(open(os.path.join(cache, "wide", f)))
        sid, tid = raw["sid"], int(f.split(".")[0])
        if sid not in zero: continue
        if raw["how"] == "synonym" and not sdec.get(sid, {}).get("ok"): continue
        cs, seen = [], set()
        for o in raw["results"]:
            tx = o["taxon"] or {}
            if o.get("q") != "research": continue
            if tx.get("id") != tid and tid not in (tx.get("ancestor_ids") or []): continue
            ann = {}
            for a, v, sc in o["ann"]:
                if (sc or 0) >= 0: ann.setdefault(a, set()).add(v)
            if 19 in ann.get(17, set()): continue                       # annotated Dead
            if ann.get(22, set()) & GP.BAD_EVIDENCE: continue
            if DEADWORDS.search(o.get("text") or ""): continue
            alive = 18 in ann.get(17, set())
            for p in o["photos"][:2]:
                lic = (p.get("license_code") or "").lower()
                if lic not in ("cc0", "cc-by") or p.get("hidden") or p.get("flags"): continue
                pid = str(p["id"])
                if pid in GP.NOSHOW: continue
                dim = p.get("original_dimensions") or {}
                w, h = dim.get("width") or 0, dim.get("height") or 0
                if min(w, h) < 400 or max(w, h) < 640 or not (0.5 <= w / float(h or 1) <= 2.2): continue
                u = p.get("url") or ""
                m = re.match(r"^(https://[^/]+/photos/\d+/)square\.(\w+)$", u)
                if not m or m.group(1).split("/")[2] not in ("inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org"): continue
                tags = [GP.LIFE[v] for v in sorted(ann.get(1, set())) if v in GP.LIFE][:1] + [GP.SEX[v] for v in sorted(ann.get(9, set())) if v in GP.SEX][:1]
                rec = {"pid": int(pid), "ext": m.group(2), "w": w, "h": h, "by": GP.author_of(p, o), "lic": lic, "obs": o["id"], "user": o.get("user") or "",
                       "alive": alive, "how": raw["how"], "taxon": tid}
                if m.group(1).split("/")[2] != "inaturalist-open-data.s3.amazonaws.com": rec["host"] = m.group(1).split("/")[2]
                if tags: rec["tags"] = tags
                if tx.get("rank") == "subspecies" and tx.get("name"): rec["ssp"] = tx["name"]
                if o["id"] in seen: continue
                cs.append(rec); seen.add(o["id"])
                break
        if cs: out[sid] = cs
    return out


def sheets(cache, g24):
    """contact sheets of the first few candidates of each species (the photo, its species, its id), to be looked at"""
    from PIL import Image, ImageDraw
    cand = candidates(cache, g24)
    pick = []
    for sid in sorted(cand):
        for r in GP.choose(cand[sid], 4):
            pick.append((sid, r))
    print("species with candidates: %d, photos to look at: %d" % (len(cand), len(pick)))
    tdir = os.path.join(cache, "thumbs500"); os.makedirs(tdir, exist_ok=True)
    for n, (sid, r) in enumerate(pick):
        f = os.path.join(tdir, "%d.jpg" % r["pid"])
        if os.path.exists(f): continue
        host = r.get("host", "inaturalist-open-data.s3.amazonaws.com")
        url = "https://%s/photos/%d/medium.%s" % (host, r["pid"], r["ext"])
        for k in range(3):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=60) as x: open(f, "wb").write(x.read())
                break
            except Exception as e:
                print("  thumb retry", r["pid"], e, file=sys.stderr); time.sleep(3)
        time.sleep(0.25)
        if n % 100 == 0: print("thumb %d / %d" % (n, len(pick)), flush=True)
    sdir = os.path.join(cache, "sheets"); os.makedirs(sdir, exist_ok=True)
    per, cols, W, H = 12, 4, 460, 400
    idx = []
    for s in range(0, len(pick), per):
        im = Image.new("RGB", (cols * W, ((per + cols - 1) // cols) * (H + 30)), "white")
        dr = ImageDraw.Draw(im)
        for k, (sid, r) in enumerate(pick[s:s + per]):
            x, y = (k % cols) * W, (k // cols) * (H + 30)
            f = os.path.join(tdir, "%d.jpg" % r["pid"])
            try:
                t = Image.open(f).convert("RGB"); t.thumbnail((W - 6, H - 6)); im.paste(t, (x + 3, y + 3))
            except Exception:
                dr.text((x + 10, y + 100), "missing", fill="red")
            dr.text((x + 4, y + H + 2), "%d %s" % (s + k, sid[:30]), fill="black")
            dr.text((x + 4, y + H + 15), "%d%s" % (r["pid"], " A" if r["alive"] else ""), fill="blue")
            idx.append({"n": s + k, "sid": sid, "pid": r["pid"]})
        im.save(os.path.join(sdir, "sheet-%03d.jpg" % (s // per)), quality=80)
    json.dump(idx, open(os.path.join(cache, "sheet-index.json"), "w"))
    print("sheets: %d" % ((len(pick) + per - 1) // per))


def apply(cache, g24):
    """merge the approved photos (data/photos-p24-review.json: {"reject": {pid: reason}}) into the gallery data"""
    rev = json.load(open(os.path.join(ROOT, "data", "photos-p24-review.json"), encoding="utf-8"))
    rejected = {int(k) for k in rev["reject"]}
    looked = {int(k) for k in rev["looked_at"]}
    wm_rejected = GP.rejected()
    cand = candidates(cache, g24)
    sdec_f = os.path.join(cache, "syn-decisions.json")
    sdec = json.load(open(sdec_f)) if os.path.exists(sdec_f) else {}
    gp_f = os.path.join(ROOT, "data", "gallery-photos.json")
    data = json.load(open(gp_f, encoding="utf-8"))
    comp_f = os.path.join(ROOT, "species-photos", "gallery.json")
    comp = json.load(open(comp_f, encoding="utf-8"))
    added_sp, added_ph = 0, 0
    for sid in sorted(cand):
        ok = GP.choose([r for r in cand[sid] if r["pid"] in looked and r["pid"] not in rejected], 4)
        ok = [r for r in ok if r["pid"] not in wm_rejected]   # photos-p24-watermark review (data/photos-p24-watermark-review.json)
        if not ok: continue
        recs = []
        for r in ok:
            x = {k: v for k, v in r.items() if k not in ("user", "alive", "how", "taxon")}
            x["check"] = "annotated Alive" if r["alive"] else "looked at: live snake (not annotated)"
            recs.append(x)
        rec = {"taxon": ok[0]["taxon"], "name": None, "photos": recs, "round": "photos-p24"}
        if ok[0]["how"] == "synonym":
            rec["synonym"] = sdec[sid]["why"]; rec["inat_name"] = sdec[sid]["inat_name"]
        data["species"][sid] = rec
        comp["s"][sid] = [[r["pid"], r["ext"], r["w"], r["h"], r["by"], 0 if r["lic"] == "cc0" else 1, r["obs"], r.get("tags", []), r.get("ssp", "")] + ([r["host"]] if r.get("host") else []) for r in ok]
        added_sp += 1; added_ph += len(ok)
    names = {c["id"]: c["name"] for c in GP.catalog()}
    for sid, v in data["species"].items():
        if not v.get("name"): v["name"] = names.get(sid)
    data["photos_p24"] = {"built": datetime.date.today().isoformat(), "species_added": added_sp, "photos_added": added_ph,
                          "how": "tools/photos_p24_wide.py: research grade, photo licence cc0 / cc-by, not annotated Dead, no dead / specimen words, "
                                 "every photo not annotated Alive looked at (data/photos-p24-review.json)"}
    json.dump(data, open(gp_f, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(comp, open(comp_f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print("species added: %d, photos added: %d" % (added_sp, added_ph))


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) < 3 or a[1] != "--cache": sys.exit(__doc__)
    g24 = a[a.index("--g24") + 1] if "--g24" in a else os.path.join(os.path.dirname(a[2].rstrip("/")), "g24cache")
    if not os.path.exists(os.path.join(g24, "taxa.json")): sys.exit(GALLERY_CACHE_HINT)
    os.makedirs(a[2], exist_ok=True)
    {"syn": syn, "wide": wide, "gbif": gbif, "sheets": sheets, "apply": apply}[a[0]](a[2], g24)
