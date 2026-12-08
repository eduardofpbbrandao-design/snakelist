#!/usr/bin/env python3
"""Write data/photo-licences.json: every photo SnakeList shows, with its licence and whether it may be used
on a site with ads (commercial use).

    python3 tools/photo_licences.py

Reads the species photos from the #photo-index of snakelist-synced.html and the opening (hero) photos from
window.SL_HERO_PHOTOS. Photos that are not commercial-OK but are kept until their photographer answers are
listed in data/photo-permissions.json ({"<species-id>": {"login": ..., "observation": ..., "why": ...}}),
which docs/PHOTO-PERMISSIONS.md is written from.

Commercial-OK: CC0, public domain, CC BY, CC BY-SA (credit given). Not OK: any NC licence, any ND licence
(SnakeList crops every photo, so it is never used unmodified), all rights reserved, or an unknown licence -
unless the photographer has given SnakeList permission (then "permission": "granted <date>" in
data/photo-permissions.json makes it OK).

Since Dec 2026 each record also carries the licence rule's verdict (tools/licence/policy.py: iNaturalist photos only CC0 /
CC BY) and the fields every photo needs: photoId, sourceUrl, creator, licenceCode, licenceVersion, licenceUrl, checked,
modifications, status, shown. Hidden photos (#photo-index "hidden") are listed too, with shown = false; also the whole
opening-photo pool and the family chips' photos.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "snakelist-synced.html")
OUT = os.path.join(ROOT, "data", "photo-licences.json")
PERM = os.path.join(ROOT, "data", "photo-permissions.json")


def licence_of(credit):
    m = re.search(r",\s*(CC[^,]*|public domain)\s*$", credit, re.I)
    return m.group(1).strip() if m else ""


def commercial_ok(lic):
    l = lic.upper()
    if not l: return False
    if l.startswith("PUBLIC DOMAIN"): return True
    if not l.startswith("CC"): return False
    return "NC" not in l and "ND" not in l


def author_of(credit):
    lic = licence_of(credit)
    a = credit[: len(credit) - len(lic)].rstrip().rstrip(",").strip() if lic else credit.strip()
    return a


def source_of(url):
    if not url: return "unknown"
    for k, v in (("inaturalist.org", "iNaturalist"), ("wikimedia.org", "Wikimedia Commons"), ("flickr.com", "Flickr"),
                 ("gbif.org", "GBIF"), ("zenodo.org", "Zenodo"), ("doi.org", "journal"), ("mdpi.com", "journal")):
        if k in url: return v
    return "other"


def main():
    import datetime, sys
    sys.path.insert(0, os.path.join(ROOT, "tools", "licence"))
    import policy as POL
    app = open(APP, encoding="utf-8").read()
    PI = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))
    D = dict(PI["items"]); D.update(PI.get("hidden", {}))
    perm = json.load(open(PERM, encoding="utf-8")) if os.path.exists(PERM) else {}
    perm_sp, perm_ph = POL.granted_permissions()
    # the date each photo's licence was last checked: from the audit (tools/licence/audit_photos.py) when it has one
    AUD = os.path.join(ROOT, "docs", "licence", "photo-audit.json")
    checked = {}
    if os.path.exists(AUD):
        for r in json.load(open(AUD, encoding="utf-8")).get("photos", []):
            if r.get("checked"): checked[(r.get("kind"), r.get("species"))] = (r["checked"], r.get("checkedBy", ""))
    today = datetime.date.today().isoformat()
    cm = re.search(r"var CLEANED = (\{.*?\});", app)
    cleaned = set(re.findall(r'"(\d+-\d+)": 1', cm.group(1))) if cm else set()

    def fields(rec, kind, sid, src, lic, url, creator, pid="", obs="", mods=POL.MODS_TILE, perm_row=None):
        code, ver = POL.norm(lic)
        how = "stored"
        if src == "iNaturalist": ver, how = POL.inat_version(code, ver)
        elif not ver and code.startswith("cc-by"): how = "version not recorded at import - check the source"
        st, why = POL.decide(src, code, perm_row)
        ck = checked.get((kind, sid))
        rec.update({"photoId": pid or None, "sourceUrl": url or None, "observationUrl": obs or None, "creator": creator or None,
                    "licenceCode": code, "licenceVersion": ver, "versionFrom": how, "licenceLabel": POL.label(code, ver),
                    "licenceUrl": POL.deed(code, ver) or None, "modifications": mods,
                    "checked": ck[0] if ck else today, "checkedBy": ck[1] if ck else "stored metadata (import record)",
                    "status": st, "statusReason": why, "shown": st.startswith("allowed")})
        return rec

    photos = []
    for sid in sorted(D):
        v = D[sid]
        credit = v[2]
        if credit.startswith("Illustration"): continue
        pid = v[4].split(".")[0] if len(v) > 4 and v[4] else ""
        url = "https://www.inaturalist.org/photos/%s" % pid if pid else (v[5] if len(v) > 5 else "")
        lic = licence_of(credit)
        ok = commercial_ok(lic)
        p = perm.get(sid) or {}
        rec = {"species": sid, "kind": "species", "tile": "species-photos/t/%d-%d.webp" % (v[0], v[1]),
               "source": source_of(url), "url": url, "author": author_of(credit), "licence": lic or "unknown",
               "commercialOK": ok}
        if not ok:
            granted = str(p.get("permission", "")).startswith("granted")
            rec["commercialOK"] = granted
            rec["permission"] = p.get("permission", "needed")
            if p.get("observation"): rec["observation"] = p["observation"]
            if p.get("login"): rec["login"] = p["login"]
        fields(rec, "species", sid, rec["source"], lic, url, rec["author"], pid, p.get("observation", ""),
               POL.MODS_CLEANED if "%d-%d" % (v[0], v[1]) in cleaned else POL.MODS_TILE, perm_ph.get(pid) or perm_sp.get(sid))
        photos.append(rec)
    # the opening photos: the whole curated pool (data/hero-pool.json) - the live rotation is the allowed part of it
    pool = json.load(open(os.path.join(ROOT, "data", "hero-pool.json"), encoding="utf-8"))["photos"]
    for h in pool:
        lic = h.get("licence", "")
        src = POL.source_of(h.get("source", ""))
        rec = {"species": h["species"], "kind": "opening", "file": "species-photos/hero/%s-*.webp" % h["id"],
               "source": src, "url": h.get("source", ""), "author": h.get("author", ""), "licence": lic or "unknown",
               "commercialOK": commercial_ok(lic)}
        om = re.search(r"/observations/(\d+)", h.get("source", "")); pm = re.search(r"/photos/(\d+)", h.get("source", ""))
        fields(rec, "opening", h["species"], src, lic, h.get("source", ""), h.get("author", ""), pm.group(1) if pm else "",
               h["source"] if om else "", "Cropped and resized (full-screen opening crop)", perm_sp.get("hero:" + h["id"]))
        rec["inLiveRotation"] = bool(h.get("inLiveRotation")) and rec["shown"]
        photos.append(rec)
    # the family chips' small photos (#family-photos in the app; the hidden ones in data/licence/hidden-family-photos.json)
    fam = json.loads(re.search(r'<script type="application/json" id="family-photos">(.*?)</script>', app, re.S).group(1))
    fhp = os.path.join(ROOT, "data", "licence", "hidden-family-photos.json")
    if os.path.exists(fhp): fam.update(json.load(open(fhp, encoding="utf-8")).get("photos", {}))
    for f in sorted(fam):
        bm = re.match(r"^\(c\)\s*(.*?),\s*(CC[^,]*|public domain),\s*via iNaturalist\s*$", fam[f].get("by", ""), re.I)
        who, lic = (bm.group(1), bm.group(2)) if bm else (fam[f].get("by", ""), "")
        rec = {"species": "family:" + f, "kind": "family-chip", "source": "iNaturalist", "url": "", "author": who,
               "licence": lic or "unknown", "commercialOK": commercial_ok(lic)}
        fields(rec, "family-chip", "family:" + f, "iNaturalist", lic, "", who, "", "", "Cropped and resized (chip background)", perm_sp.get("family:" + f))
        photos.append(rec)
    n_ok = sum(1 for p in photos if p["commercialOK"])
    n_shown = sum(1 for p in photos if p["shown"])
    out = {"about": "Every built-in photo SnakeList has, with its licence and whether it is shown. The rule (tools/licence/policy.py): "
                    "an iNaturalist photo is shown only when its licence is CC0 or CC BY (or a permission is recorded in "
                    "docs/PHOTO-PERMISSIONS.md); other sources: CC0 / public domain / CC BY / CC BY-SA. status: allowed | "
                    "allowed-permission | disallowed | review (hidden until checked); shown = status is allowed*. "
                    "Per photo: photoId, sourceUrl, creator, licenceCode / licenceVersion / licenceUrl (deed), checked (date) + "
                    "checkedBy, modifications. commercialOK is the older ads rule (kept for tools/add_adsense.py and others). "
                    "Written by tools/photo_licences.py; tools/licence/apply_policy.py hides what is not shown.",
           "counts": {"photos": len(photos), "shown": n_shown, "hidden": len(photos) - n_shown,
                      "commercialOK": n_ok, "needPermission": len(photos) - n_ok},
           "photos": photos}
    # one photo per line: small, and easy to read and diff
    head = json.dumps({k: v for k, v in out.items() if k != "photos"}, ensure_ascii=False)[:-1]
    body = ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in photos)
    open(OUT, "w", encoding="utf-8").write(head + ', "photos": [\n' + body + "\n]}\n")
    print(out["counts"])


if __name__ == "__main__":
    main()
