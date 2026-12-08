#!/usr/bin/env python3
"""SnakeList's photo licence rule, in one place (used by tools/licence/apply_policy.py, tools/licence/audit_photos.py,
tools/photo_licences.py and tools/import_photo_batch.py).

THE RULE (Eduardo, Dec 2026)
  * An iNaturalist photo may be shown only when its iNaturalist `license_code` is exactly `cc0` or `cc-by`
    (case-insensitive; any version). Everything else is hidden: cc-by-nc, cc-by-nc-sa, cc-by-sa, cc-by-nd,
    cc-by-nc-nd, "all rights reserved", a missing / null / unknown licence.
  * The only exception: written permission from the photographer, recorded in docs/PHOTO-PERMISSIONS.md
    (section "Granted permissions", one table row per photo, with the evidence). Nothing else counts.
  * Photos from elsewhere (Wikimedia Commons, journals, GBIF, Zenodo, Flickr...): their licence is recorded too.
    CC0, public domain, CC BY and CC BY-SA (any version) are kept - they allow reuse with credit, including on a
    site with ads. NC / ND / unknown are hidden and flagged for review.
  * Every shown CC BY photo is credited "Photo: <creator> · <source> · CC BY 4.0 · Cropped" (creator, a link to the
    source, the licence and version linked to its deed, and what SnakeList changed). CC0 photos are credited too.

iNaturalist's API gives `license_code` without a version (e.g. "cc-by"). iNaturalist's own pages link those codes
to the 4.0 deeds (CC0 to 1.0), so that is the version recorded for them (`versionFrom` says so).
"""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PERMISSIONS_MD = os.path.join(ROOT, "docs", "PHOTO-PERMISSIONS.md")

INAT_ALLOWED = ("cc0", "cc-by")
OTHER_ALLOWED = ("cc0", "cc-by", "cc-by-sa", "pd")

# what SnakeList does to every built-in photo: a 3:2 crop (540 x 360 tile; species pages crop iNaturalist's large copy
# with object-fit: cover) and a smaller size
MODS_TILE = "Cropped and resized"
MODS_CLEANED = "Cropped (printed name removed) and resized"


def norm(lic):
    """'CC BY 4.0' / 'cc-by' / 'CC0' / 'public domain' / '' -> (code, version or None).
    code is one of cc0, cc-by, cc-by-sa, cc-by-nc, cc-by-nc-sa, cc-by-nd, cc-by-nc-nd, pd, arr, unknown"""
    s = (lic or "").strip().lower()
    if not s or s in ("unknown", "none", "null"): return "unknown", None
    if "all rights reserved" in s or s in ("arr", "c", "(c)"): return "arr", None
    if s.startswith("public domain") or s in ("pd", "pdm", "public-domain"): return "pd", None
    s = s.replace("_", "-")
    m = re.match(r"^cc[\s-]?0(?:\s*(\d\.\d))?$", s)
    if m: return "cc0", m.group(1)
    # (a ported licence keeps its jurisdiction: 'CC BY-SA 3.0 igo' -> version '3.0 igo', deed .../by-sa/3.0/igo/)
    m = re.match(r"^cc[\s-]+(by(?:-(?:nc|sa|nd))*)(?:\s+(\d\.\d(?:\s+[a-z]{2,3})?))?$", s)
    if m:
        parts = m.group(1).split("-")
        order = ["by"] + [p for p in ("nc", "sa", "nd") if p in parts]  # canonical order (by-nc-sa, by-nc-nd)
        return "cc-" + "-".join(order), m.group(2)
    return "unknown", None


def label(code, version=None):
    if code == "cc0": return "CC0 " + (version or "1.0")
    if code == "pd": return "Public domain"
    if code.startswith("cc-by"): return "CC " + code[3:].upper() + (" " + version.upper() if version else "")
    if code == "arr": return "All rights reserved"
    return "Unknown licence"


def deed(code, version=None):
    if code == "cc0": return "https://creativecommons.org/publicdomain/zero/%s/" % (version or "1.0")
    if code == "pd": return "https://creativecommons.org/publicdomain/mark/1.0/"
    if code.startswith("cc-by"): return "https://creativecommons.org/licenses/%s/%s/" % (code[3:], (version or "4.0").replace(" ", "/"))
    return ""


def inat_version(code, version):
    """the version to show for an iNaturalist licence code without one (iNaturalist links its codes to these deeds)"""
    if version: return version, "stored"
    if code == "cc0": return "1.0", "iNaturalist links cc0 to CC0 1.0 (the API gives no version)"
    if code.startswith("cc-by"): return "4.0", "iNaturalist links its CC codes to the 4.0 deeds (the API gives no version)"
    return None, ""


def source_of(url):
    if not url: return "unknown"
    for k, v in (("inaturalist.org", "iNaturalist"), ("inaturalist-open-data", "iNaturalist"), ("static.inaturalist", "iNaturalist"),
                 ("wikimedia.org", "Wikimedia Commons"), ("wikipedia.org", "Wikimedia Commons"), ("flickr.com", "Flickr"),
                 ("gbif.org", "GBIF"), ("zenodo.org", "Zenodo"), ("doi.org", "journal"), ("mdpi.com", "journal"), ("pensoft", "journal"),
                 ("biotaxa", "journal"), ("snakelist.com", "SnakeList")):
        if k in url: return v
    return "other"


def granted_permissions(path=PERMISSIONS_MD):
    """rows of the "## Granted permissions" table in docs/PHOTO-PERMISSIONS.md:
    | species id | photo (URL or iNaturalist photo id) | photographer | licence | permission date | evidence |
    -> {species id: row dict} and {photo id/url: row dict}. A row without a date AND evidence is ignored."""
    by_sp, by_photo = {}, {}
    if not os.path.exists(path): return by_sp, by_photo
    txt = open(path, encoding="utf-8").read()
    m = re.search(r"^## Granted permissions\s*$(.*?)(?=^## |\Z)", txt, re.M | re.S)
    if not m: return by_sp, by_photo
    for line in m.group(1).splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 6 or not line.strip().startswith("|"): continue
        if cells[0].lower() in ("species id", "species") or set(cells[0]) <= set("-: "): continue
        sp, photo, who, lic, date, ev = cells[:6]
        if not (re.match(r"^\d{4}-\d{2}-\d{2}$", date) and ev): continue
        row = {"species": sp, "photo": photo, "photographer": who, "licence": lic, "date": date, "evidence": ev}
        by_sp[sp] = row
        pid = re.search(r"(\d{4,})", photo)
        by_photo[photo] = row
        if pid: by_photo[pid.group(1)] = row
    return by_sp, by_photo


def decide(source, code, permission=None):
    """-> (status, reason). status: allowed | allowed-permission | disallowed | review"""
    if source == "iNaturalist":
        if code in INAT_ALLOWED: return "allowed", "iNaturalist %s" % label(code)
        if permission: return "allowed-permission", "permission granted %s (docs/PHOTO-PERMISSIONS.md)" % permission.get("date", "")
        if code in ("unknown", "arr"): return "disallowed", "iNaturalist photo with no usable licence (%s)" % label(code)
        return "disallowed", "iNaturalist %s is not CC0 or CC BY" % label(code)
    if code in OTHER_ALLOWED: return "allowed", "%s %s" % (source, label(code))
    if permission: return "allowed-permission", "permission granted %s (docs/PHOTO-PERMISSIONS.md)" % permission.get("date", "")
    if code == "unknown": return "review", "%s photo with an unknown licence: hidden until checked" % source
    return "disallowed", "%s %s does not allow reuse on SnakeList" % (source, label(code))


def credit_text(creator, source, code, version, mods="Cropped"):
    """the compact credit line: Photo: Jane Doe · iNaturalist · CC BY 4.0 · Cropped"""
    parts = ["Photo: " + (creator or "unknown photographer"), source or "source unknown", label(code, version)]
    if mods: parts.append(mods)
    return " · ".join(parts)


if __name__ == "__main__":
    for t in ["CC BY", "cc-by", "CC BY 4.0", "CC BY-NC", "cc-by-nc-sa", "CC BY-SA 2.0", "CC0", "CC0 1.0", "cc0", "public domain", "", "unknown", "All rights reserved", "CC BY-SA-NC"]:
        c, v = norm(t)
        print(repr(t), "->", c, v, label(c, v), deed(c, v), decide("iNaturalist", c)[0], decide("Wikimedia Commons", c)[0])
