#!/usr/bin/env python3
"""Apply SnakeList's photo licence rule (tools/licence/policy.py) to the app's built-in photos.

    python3 tools/licence/apply_policy.py [--dry-run]

* #photo-index in snakelist-synced.html: a photo that is not allowed moves from "items" to "hidden" (same record,
  nothing deleted - its tile file stays in species-photos/), with the reason in "hiddenWhy". Cards, species pages,
  the photo viewer, the quiz and the "Has photo" filter only use "items", so a hidden photo is never shown; the
  species then shows an openly licensed photo found live on iNaturalist (CC0 / CC BY only) or the
  "No openly licensed photo yet" placeholder. A photo that becomes allowed (a permission recorded in
  docs/PHOTO-PERMISSIONS.md) moves back.
* The opening (hero) photos: a photo that is not allowed leaves window.SL_HERO_PHOTOS (the live rotation) and the
  curated pool data/hero-pool.json gets "licenceStatus" (tools/hero_pool.py skips those).
Idempotent: running it twice changes nothing. Then run python3 tools/photo_licences.py and python3 build-site.py.
"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import policy as P

ROOT = P.ROOT
APP = os.path.join(ROOT, "snakelist-synced.html")
POOL = os.path.join(ROOT, "data", "hero-pool.json")


def licence_of(credit):
    m = re.search(r",\s*(CC[^,]*|public domain)\s*$", credit, re.I)
    return m.group(1).strip() if m else ""


def hero_parts(credit):
    """an opening photo's credit, old "Photo: X, CC BY 4.0 (iNaturalist)" or new "Photo: X · iNaturalist · CC BY 4.0 · Cropped"
    -> (creator, licence, source)"""
    cr = re.sub(r"^Photo:\s*", "", credit or "").strip()
    if "·" in cr:
        parts = [x.strip() for x in cr.split("·")]
        return parts[0], parts[2] if len(parts) > 2 else "", parts[1] if len(parts) > 1 else "unknown"
    m = re.match(r"^(.*?),\s*(CC[^,(]*?|public domain)\s*\(([^()]*)\)\s*$", cr, re.I)
    if m: return m.group(1).strip(), m.group(2).strip(), m.group(3).strip()
    return cr, "", "unknown"


def photo_status(sid, it, perm_sp, perm_ph):
    """-> (status, reason, source, code) for one #photo-index record"""
    credit = it[2]
    pid = it[4].split(".")[0] if len(it) > 4 and it[4] else ""
    url = "https://www.inaturalist.org/photos/%s" % pid if pid else (it[5] if len(it) > 5 else "")
    src = P.source_of(url)
    code, ver = P.norm(licence_of(credit))
    perm = perm_ph.get(pid) or perm_ph.get(url) or perm_sp.get(sid)
    st, why = P.decide(src, code, perm)
    return st, why, src, code


def main(dry):
    app = open(APP, encoding="utf-8").read()
    perm_sp, perm_ph = P.granted_permissions()
    m = re.search(r'(<script type="application/json" id="photo-index">)(.*?)(</script>)', app, re.S)
    D = json.loads(m.group(2))
    items, hidden, why = D["items"], D.get("hidden", {}), D.get("hiddenWhy", {})
    allrec = dict(items); allrec.update(hidden)
    new_items, new_hidden, new_why, counts = {}, {}, {}, {}
    for sid in list(items) + [k for k in hidden if k not in items]:
        it = allrec[sid]
        if it[2].startswith("Illustration"):  # SnakeList's own drawing of a fossil-only snake, not a photo
            new_items[sid] = it; counts["illustration"] = counts.get("illustration", 0) + 1; continue
        st, reason, src, code = photo_status(sid, it, perm_sp, perm_ph)
        counts[st] = counts.get(st, 0) + 1
        if st.startswith("allowed"): new_items[sid] = it
        else: new_hidden[sid] = it; new_why[sid] = reason
    D2 = {k: v for k, v in D.items() if k not in ("items", "hidden", "hiddenWhy")}
    D2["items"] = new_items
    D2["hidden"] = new_hidden
    D2["hiddenWhy"] = new_why
    D2["licencePolicy"] = "iNaturalist photos: CC0 / CC BY only; others: CC0 / CC BY / CC BY-SA / public domain; or permission in docs/PHOTO-PERMISSIONS.md. tools/licence/apply_policy.py"
    raw = json.dumps(D2, ensure_ascii=False, separators=(",", ":"))
    app2 = app[: m.start(2)] + raw + app[m.end(2):]

    # ---- opening photos: the live rotation
    hm = re.search(r"(var P = window\.SL_HERO_PHOTOS = )(\[.*?\])(;\n)", app2)
    H = json.loads(hm.group(2))
    pool = json.load(open(POOL, encoding="utf-8"))
    pool_by = {p["id"]: p for p in pool["photos"]}
    keep, gone = [], []
    for h in H:
        p = pool_by.get(h[0]) or {}
        _, lic, src = hero_parts(h[5])
        if src == "unknown" and p.get("source"): src = P.source_of(p["source"])
        code, _ = P.norm(p.get("licence") or lic)
        st, reason = P.decide(src, code, perm_sp.get("hero:" + h[0]))
        if st.startswith("allowed"): keep.append(h)
        else: gone.append((h[0], reason))
    if gone:
        app2 = app2[: hm.start(2)] + json.dumps(keep, ensure_ascii=False) + app2[hm.end(2):]
    # the fallback opening photo (only used if the script choosing one failed) must be an allowed one too
    fb_ids = re.findall(r'h = \{ srcset: "species-photos/hero/([a-z-]+)-900\.webp', app2)
    for fid in set(fb_ids):
        if any(fid == g[0] for g in gone) and keep:
            k = keep[0][0]
            app2 = app2.replace("species-photos/hero/%s-" % fid, "species-photos/hero/%s-" % k)
    # ---- the curated pool (data/hero-pool.json): mark, don't delete
    pool_changed = False
    for p in pool["photos"]:
        src = P.source_of(p.get("source", ""))
        code, _ = P.norm(p.get("licence", ""))
        st, reason = P.decide(src, code, perm_sp.get("hero:" + p["id"]))
        val = st if st.startswith("allowed") else st + ": " + reason
        if p.get("licenceStatus") != val:
            p["licenceStatus"] = val; pool_changed = True
    # ---- the credit of each opening photo in the compact format: Photo: <creator> · <source> · <licence version> · Cropped
    def hero_credit(cr, pool_lic=""):
        mm = re.match(r"^Photo:\s*(.*?),\s*(CC[^,(]*?|public domain)\s*\(([^()]*)\)\s*$", cr or "", re.I)
        if not mm: return cr
        code, ver = P.norm(pool_lic or mm.group(2))
        src = mm.group(3).strip()
        if src == "iNaturalist": ver = P.inat_version(code, ver)[0]
        return P.credit_text(mm.group(1).strip(), src, code, ver, "Cropped")
    for mk in (r"(var P = window\.SL_HERO_PHOTOS = )(\[.*?\])(;\n)", r"(var RETIRED = window\.SL_HERO_RETIRED = )(\[.*?\])(;\n)"):
        hm2 = re.search(mk, app2)
        if not hm2: continue
        L2 = json.loads(hm2.group(2))
        if "RETIRED" in mk:  # retired opening photos stay pickable from Settings only if their licence is allowed too
            keep2 = []
            for h in L2:
                _, lic2, src2 = hero_parts(h[5])
                st2, reason2 = P.decide(src2, P.norm(lic2)[0], perm_sp.get("hero:" + h[0]))
                if st2.startswith("allowed"): keep2.append(h)
                else: gone.append((h[0] + " (retired)", reason2))
            L2 = keep2
        for h in L2: h[5] = hero_credit(h[5], (pool_by.get(h[0]) or {}).get("licence", ""))
        app2 = app2[: hm2.start(2)] + json.dumps(L2, ensure_ascii=False) + app2[hm2.end(2):]
    for p in pool["photos"]:
        nc = hero_credit(p.get("credit", ""), p.get("licence", ""))
        if nc != p.get("credit"): p["credit"] = nc; pool_changed = True

    # ---- the family chips' photos (#family-photos, iNaturalist): a disallowed one leaves the page; its record (with the
    # picture itself) is kept in data/licence/hidden-family-photos.json so nothing is lost
    fm = re.search(r'(<script type="application/json" id="family-photos">)(.*?)(</script>)', app2, re.S)
    fam_hidden_path = os.path.join(ROOT, "data", "licence", "hidden-family-photos.json")
    fam_hidden = json.load(open(fam_hidden_path, encoding="utf-8")) if os.path.exists(fam_hidden_path) else {}
    fam = json.loads(fm.group(2)); fam_all = dict(fam_hidden.get("photos", {})); fam_all.update(fam)
    fam_keep, fam_off = {}, {}
    for f, v in fam_all.items():
        bm = re.match(r"^\(c\)\s*(.*?),\s*(CC[^,]*|public domain),\s*via iNaturalist\s*$", v.get("by", ""), re.I)
        code = P.norm(bm.group(2))[0] if bm else "unknown"
        st, reason = P.decide("iNaturalist", code, perm_sp.get("family:" + f))
        if st.startswith("allowed"): fam_keep[f] = v
        else: fam_off[f] = dict(v, why=reason)
    fam_keep = {f: fam_keep[f] for f in [k for k in fam if k in fam_keep] + [k for k in fam_keep if k not in fam]}
    app2 = app2[: fm.start(2)] + json.dumps(fam_keep, ensure_ascii=False, separators=(",", ":")) + app2[fm.end(2):]
    print("family chip photos: %d kept, %d hidden (%s)" % (len(fam_keep), len(fam_off), ", ".join(sorted(fam_off))))

    print("photo-index: %s; hidden now %d" % (", ".join("%s %d" % kv for kv in sorted(counts.items())), len(new_hidden)))
    print("opening photos left out of the rotation: %s" % (", ".join("%s (%s)" % g for g in gone) or "none"))
    if dry: return
    if app2 != app: open(APP, "w", encoding="utf-8").write(app2)
    if fam_off or os.path.exists(fam_hidden_path):
        os.makedirs(os.path.dirname(fam_hidden_path), exist_ok=True)
        open(fam_hidden_path, "w", encoding="utf-8").write(json.dumps({
            "about": "Family-chip photos taken out of snakelist-synced.html (#family-photos) by tools/licence/apply_policy.py because their "
                     "iNaturalist licence is not CC0 / CC BY. Kept here, picture included, so nothing is lost; a permission recorded in "
                     "docs/PHOTO-PERMISSIONS.md (species id 'family:<Family>') brings one back on the next run.",
            "photos": fam_off}, ensure_ascii=False, indent=1) + "\n")
    if pool_changed:
        open(POOL, "w", encoding="utf-8").write(json.dumps(pool, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main("--dry-run" in sys.argv)
