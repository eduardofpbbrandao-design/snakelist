#!/usr/bin/env python3
"""Audit every image source SnakeList has, and the licence of each photo.

    python3 tools/licence/audit_photos.py [--offline] [--no-taxon-search] [--max-requests N]

Writes docs/licence/photo-audit.json (one record per photo) and docs/licence/PHOTO-AUDIT.md (the readable report:
counts per licence and source, and the list of photos that are disallowed or need review).

What it reads
  * species photos: #photo-index in snakelist-synced.html ("items" = shown, "hidden" = hidden by the licence rule)
  * opening (hero) photos: data/hero-pool.json and the retired list in the app
  * family-chip photos: #family-photos in the app + data/licence/hidden-family-photos.json
  * new-species figures: data/new-species.json (photo.credit / photo.licence)
  * habitat pictures: data/habitat-photos.json (Wikimedia Commons, via Wikidata)
  * pictures built into the app's styles (data: URIs - the type / continent chips, the opening's photo wall; on the website
    they become data/ui/<hash>.jpg): their provenance is not recorded anywhere, so they are flagged for review
  * every other image file in the repo, by folder (SnakeList's own artwork, screenshots, icons, libraries)

How a licence is decided (tools/licence/policy.py has the rule)
  1. the stored metadata (the credit "Creator, LICENCE" recorded when the photo was imported);
  2. iNaturalist's API, to check it: photos whose observation is known are looked up in batches
     (api.inaturalist.org/v2/observations?id=..., 200 a request); for shown iNaturalist photos without a known observation,
     the species' CC0 / CC BY observations are searched (api.inaturalist.org/v2/observations?taxon_name=...) for that photo id.
     iNaturalist has no public "photo by id" endpoint (v1/photos/<id> answers "Cannot GET"), which is why the search is needed.
     At most one request a second, every answer cached (SL_INAT_CACHE, default ~/.cache/snakelist-inat), a User-Agent that
     names the tool and the site only (no personal data). If the network is blocked the photo keeps its stored licence and
     the report says "not verified (network)".
"""
import base64, datetime, glob, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import policy as P

ROOT = P.ROOT
APP = os.path.join(ROOT, "snakelist-synced.html")
OUT_JSON = os.path.join(ROOT, "docs", "licence", "photo-audit.json")
OUT_MD = os.path.join(ROOT, "docs", "licence", "PHOTO-AUDIT.md")
CACHE = os.environ.get("SL_INAT_CACHE") or os.path.expanduser("~/.cache/snakelist-inat")
UA = "SnakeList-photo-licence-audit/1.0 (+https://snakelist.com)"
API = "https://api.inaturalist.org/v2/"
FIELDS = "id,uri,license_code,photos.id,photos.license_code,photos.attribution"
TODAY = datetime.date.today().isoformat()


class Net:
    def __init__(self, offline, max_requests):
        self.offline, self.max, self.n, self.last, self.blocked, self.errors = offline, max_requests, 0, 0.0, None, 0
        os.makedirs(CACHE, exist_ok=True)

    def get(self, url):
        key = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".json")
        if os.path.exists(key):
            try: return json.load(open(key, encoding="utf-8"))
            except ValueError: pass
        if self.offline or self.blocked or self.n >= self.max: return None
        wait = 1.05 - (time.time() - self.last)  # at most one request a second
        if wait > 0: time.sleep(wait)
        self.last = time.time(); self.n += 1
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"}), timeout=40) as r:
                d = json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            self.errors += 1
            if e.code in (403, 407): self.blocked = "HTTP %d from %s" % (e.code, urllib.parse.urlparse(url).netloc)
            if e.code == 429: time.sleep(30)
            return None
        except (urllib.error.URLError, OSError, ValueError) as e:
            self.errors += 1
            if self.errors >= 5 and self.n <= 5: self.blocked = "network unreachable (%s)" % (getattr(e, "reason", e),)
            return None
        json.dump(d, open(key, "w", encoding="utf-8"))
        return d


def licence_of(credit):
    m = re.search(r",\s*(CC[^,]*|public domain)\s*$", credit, re.I)
    return m.group(1).strip() if m else ""


def rec(kind, ident, source, url, creator, lic, *, photo_id="", obs="", file="", mods=P.MODS_TILE, shown=None, note=""):
    code, ver = P.norm(lic)
    how = "stored"
    if source == "iNaturalist": ver, how = P.inat_version(code, ver)
    st, why = P.decide(source, code)
    return {"kind": kind, "species": ident, "source": source, "sourceUrl": url or None, "photoId": photo_id or None,
            "observationUrl": obs or None, "file": file or None, "creator": creator or None,
            "licenceStored": lic or "unknown", "licenceCode": code, "licenceVersion": ver, "versionFrom": how,
            "licenceLabel": P.label(code, ver), "licenceUrl": P.deed(code, ver) or None, "modifications": mods,
            "status": st, "statusReason": why, "shownNow": shown, "verified": "not checked", "checked": TODAY,
            "checkedBy": "stored metadata", "note": note or None}


def main():
    args = sys.argv[1:]
    offline = "--offline" in args
    mx = int(args[args.index("--max-requests") + 1]) if "--max-requests" in args else 5000
    net = Net(offline, mx)
    app = open(APP, encoding="utf-8").read()
    perm_sp, perm_ph = P.granted_permissions()
    perms_needed = json.load(open(os.path.join(ROOT, "data", "photo-permissions.json"), encoding="utf-8"))
    R = []

    # ---- 1. species photos
    PI = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))
    for shown, group in ((True, PI["items"]), (False, PI.get("hidden", {}))):
        for sid in sorted(group):
            it = group[sid]
            if it[2].startswith("Illustration"):
                continue
            pid = it[4].split(".")[0] if len(it) > 4 and it[4] else ""
            url = "https://www.inaturalist.org/photos/%s" % pid if pid else (it[5] if len(it) > 5 else "")
            src = P.source_of(url)
            lic = licence_of(it[2])
            who = it[2][: len(it[2]) - len(lic)].rstrip().rstrip(",").strip() if lic else it[2]
            obs = (perms_needed.get(sid) or {}).get("observation", "")
            r = rec("species", sid, src, url, who, lic, photo_id=pid, obs=obs, file="species-photos/t/%d-%d.webp" % (it[0], it[1]), shown=shown)
            p = perm_ph.get(pid) or perm_sp.get(sid)
            if p: r["status"], r["statusReason"] = P.decide(src, r["licenceCode"], p)
            R.append(r)
    # ---- 2. opening photos (the pool + the retired list)
    pool = json.load(open(os.path.join(ROOT, "data", "hero-pool.json"), encoding="utf-8"))["photos"]
    live = json.loads(re.search(r"var P = window\.SL_HERO_PHOTOS = (\[.*?\]);\n", app).group(1))
    live_ids = {h[0] for h in live}
    for h in pool:
        s = h.get("source", ""); om = re.search(r"/observations/(\d+)", s); pm = re.search(r"/photos/(\d+)", s)
        R.append(rec("opening", h["species"], P.source_of(s), s, h.get("author", ""), h.get("licence", ""), photo_id=pm.group(1) if pm else "",
                     obs=s if om else "", file="species-photos/hero/%s-*.webp" % h["id"], mods="Cropped and resized (full-screen opening crop)",
                     shown=h["id"] in live_ids or None, note="in the live rotation" if h["id"] in live_ids else "curated pool / preview only"))
    pool_ids = {h["id"] for h in pool}
    for h in json.loads(re.search(r"var RETIRED = window\.SL_HERO_RETIRED = (\[.*?\]);\n", app).group(1)):
        if h[0] in pool_ids: continue
        R.append(rec("opening", h[0], "unknown", "", "", "", file="species-photos/hero/%s-*.webp" % h[0], shown=False, note="retired opening photo"))
    # ---- 3. family chips
    fam = json.loads(re.search(r'<script type="application/json" id="family-photos">(.*?)</script>', app, re.S).group(1))
    fhp = os.path.join(ROOT, "data", "licence", "hidden-family-photos.json")
    fam_h = json.load(open(fhp, encoding="utf-8")).get("photos", {}) if os.path.exists(fhp) else {}
    for f, v in sorted(list(fam.items()) + list(fam_h.items())):
        bm = re.match(r"^\(c\)\s*(.*?),\s*(CC[^,]*|public domain),\s*via iNaturalist\s*$", v.get("by", ""), re.I)
        R.append(rec("family-chip", "family:" + f, "iNaturalist", "", bm.group(1) if bm else v.get("by", ""), bm.group(2) if bm else "",
                     mods="Cropped and resized (chip background)", shown=f in fam,
                     note="no photo id or observation was recorded for it, so it cannot be checked against iNaturalist"))
    # ---- 4. new-species figures (journal figures)
    ns = json.load(open(os.path.join(ROOT, "data", "new-species.json"), encoding="utf-8"))
    for k, x in ns.items():
        if not isinstance(x, list): continue
        for sp in x:
            if not isinstance(sp, dict): continue
            ph = sp.get("photo") or {}
            if not (ph.get("file") or ph.get("url")): continue
            u = ph.get("pageUrl") or ph.get("source") or ph.get("url") or ""
            R.append(rec("new-species", sp.get("id") or (sp.get("sci") or "").lower().replace(" ", "-"), "journal" if "inaturalist" not in u else "iNaturalist",
                         u, ph.get("credit", ""), ph.get("licence", ""), file=ph.get("file", ""), mods="Resized", shown=bool(ph.get("credit") and ph.get("licence"))))
    # ---- 5. habitat pictures (Wikimedia Commons)
    hp = json.load(open(os.path.join(ROOT, "data", "habitat-photos.json"), encoding="utf-8"))
    rows = []
    for v in hp.values():
        if isinstance(v, list): rows += [r for r in v if isinstance(r, list) and len(r) >= 6]
        elif isinstance(v, dict):
            for vv in v.values():
                if isinstance(vv, list): rows += [r for r in vv if isinstance(r, list) and len(r) >= 6]
    for r in rows:
        f = str(r[0])
        R.append(rec("habitat", r[6] if len(r) > 6 else f, "Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(f.replace(" ", "_")),
                     str(r[4]), str(r[5]), mods="Resized (thumbnail)", shown=True))
    # ---- 6. pictures inside the app's styles (data: URIs)
    for m in re.finditer(r"url\((['\"]?)data:image/([a-z+]+);base64,([A-Za-z0-9+/=]+)\1\)", app):
        raw = base64.b64decode(m.group(3)); h = hashlib.sha1(raw).hexdigest()[:14]
        ctx = app[max(0, m.start() - 160):m.start()]
        where = (re.findall(r'data-(?:type|continent)="([^"]+)"', app[m.end(): m.end() + 200]) or re.findall(r'class="(ph ph-\d+)"', ctx) or ["app style"])[0]
        if raw[:4] == b"<svg" or m.group(2) == "svg+xml": continue
        R.append(rec("app-style", where, "unknown", "", "", "", file="data/ui/%s.%s" % (h, {"jpeg": "jpg"}.get(m.group(2), m.group(2))), shown=True,
                     mods="Cropped and resized", note="built into the app's CSS (type / continent chip or the opening's photo wall); where it came from is not recorded"))
        R[-1]["statusReason"] = "part of the app's design; where it came from is not recorded - kept, listed for review"

    # ---- verification with iNaturalist
    by_obs = {}
    for r in R:
        om = re.search(r"/observations/(\d+)", r.get("observationUrl") or "")
        if r["source"] == "iNaturalist" and om: by_obs.setdefault(om.group(1), []).append(r)
    ids = sorted(by_obs)
    for i in range(0, len(ids), 200):
        d = net.get(API + "observations?per_page=200&id=" + ",".join(ids[i:i + 200]) + "&fields=" + FIELDS)
        for o in (d or {}).get("results", []):
            for r in by_obs.get(str(o.get("id")), []):
                verify(r, o)
    if "--no-taxon-search" not in args:
        for r in R:
            if r["kind"] != "species" or r["source"] != "iNaturalist" or not r["shownNow"] or r["verified"] != "not checked": continue
            sci = r["species"].replace("-", " ").capitalize()
            d = net.get(API + "observations?per_page=200&order_by=votes&photos=true&photo_license=cc0,cc-by&taxon_name=" + urllib.parse.quote(sci) + "&fields=" + FIELDS)
            if d is None:
                r["verified"] = "not verified (network)" if (net.blocked or net.offline) else "not verified (request limit or error)"
                continue
            hit = None
            for o in d.get("results", []):
                if any(str(ph.get("id")) == r["photoId"] for ph in o.get("photos", [])): hit = o; break
            if hit: verify(r, hit)
            else: r["verified"] = "not found among the species' %d most-voted CC0 / CC BY observations - stored licence kept" % len(d.get("results", []))
    for r in R:
        if r["verified"] == "not checked" and r["source"] == "iNaturalist":
            r["verified"] = "not verified (network)" if (net.blocked or net.offline) else "not verified (no observation recorded)"

    # ---- write
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    count = lambda f: dict(sorted(_count(R, f).items(), key=lambda kv: -kv[1]))
    summary = {"date": TODAY, "network": "offline (--offline)" if offline else (net.blocked or "reachable"), "requests": net.n,
               "photos": len(R), "byStatus": count(lambda r: r["status"]), "byKind": count(lambda r: r["kind"]),
               "byLicence": count(lambda r: "%s · %s" % (r["source"], r["licenceLabel"])),
               "verification": count(lambda r: re.sub(r"species' \d+ most-voted", "species' most-voted", r["verified"].split(" - ")[0]) if r["source"] == "iNaturalist" else "n/a (not iNaturalist)")}
    head = json.dumps({"about": "Photo licence audit written by tools/licence/audit_photos.py - see docs/licence/PHOTO-AUDIT.md", "summary": summary},
                      ensure_ascii=False, indent=1)[:-2]
    open(OUT_JSON, "w", encoding="utf-8").write(head + ',\n "photos": [\n' + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in R) + "\n ]\n}\n")
    write_md(R, summary)
    print(json.dumps(summary, ensure_ascii=False, indent=1))


def verify(r, o):
    ph = next((p for p in o.get("photos", []) if str(p.get("id")) == str(r["photoId"])), None) if r["photoId"] else (o.get("photos") or [None])[0]
    if not ph:
        r["verified"] = "observation found, photo not on it"; return
    api = ph.get("license_code") or "unknown"
    code = P.norm(api)[0] if api != "unknown" else "unknown"
    r["licenceApi"] = api
    r["attributionApi"] = ph.get("attribution")
    r["observationLicenceApi"] = o.get("license_code")
    if not r["observationUrl"]: r["observationUrl"] = o.get("uri") or "https://www.inaturalist.org/observations/%s" % o.get("id")
    if not r["photoId"]: r["photoId"] = str(ph.get("id"))
    r["checked"], r["checkedBy"] = TODAY, "iNaturalist API"
    if code == r["licenceCode"]:
        r["verified"] = "verified with the iNaturalist API (%s)" % api
    else:
        r["verified"] = "LICENCE CHANGED on iNaturalist: stored %s, now %s" % (r["licenceStored"], api)
        r["status"], r["statusReason"] = P.decide("iNaturalist", code)
        r["statusReason"] += " (licence now on iNaturalist; was %s)" % r["licenceStored"]


def _count(R, f):
    c = {}
    for r in R: c[f(r)] = c.get(f(r), 0) + 1
    return c


def write_md(R, S):
    L = ["# Photo licence audit", "",
         "Written by `python3 tools/licence/audit_photos.py` on %s (the rule: `tools/licence/policy.py`; how it is applied: "
         "`tools/licence/apply_policy.py`; per-photo metadata: `data/photo-licences.json`). Do not edit by hand." % S["date"], "",
         "**The rule.** An iNaturalist photo is shown only when its licence is CC0 or CC BY (any version), or the photographer's "
         "permission is recorded in `docs/PHOTO-PERMISSIONS.md`. Photos from elsewhere: CC0, public domain, CC BY and CC BY-SA are kept; "
         "NC / ND / unknown are hidden or flagged for review. Nothing is deleted: a hidden photo stays in the repo, marked in the metadata.", "",
         "iNaturalist API: %s; %d requests made in this run (cached answers are not counted)." % (S["network"], S["requests"]), "",
         "## Totals", "", "| | photos |", "|---|---:|"]
    L += ["| %s | %d |" % kv for kv in S["byStatus"].items()]
    L += ["", "By kind:", "", "| kind | photos |", "|---|---:|"] + ["| %s | %d |" % kv for kv in S["byKind"].items()]
    L += ["", "## Per source and licence", "", "| source · licence | photos | shown now |", "|---|---:|---:|"]
    lic = {}
    for r in R:
        k = "%s · %s" % (r["source"], r["licenceLabel"]); a = lic.setdefault(k, [0, 0]); a[0] += 1; a[1] += 1 if r["shownNow"] else 0
    L += ["| %s | %d | %d |" % (k, v[0], v[1]) for k, v in sorted(lic.items(), key=lambda kv: -kv[1][0])]
    L += ["", "## Checked against iNaturalist", "", "| result | photos |", "|---|---:|"] + ["| %s | %d |" % kv for kv in S["verification"].items()]
    changed = [r for r in R if r["verified"].startswith("LICENCE CHANGED")]
    L += ["", "## Licence changed on iNaturalist since import (%d)" % len(changed), ""]
    L += ["- `%s` (%s): stored %s, now %s - %s" % (r["species"], r["kind"], r["licenceStored"], r.get("licenceApi"), r["sourceUrl"] or r["observationUrl"]) for r in changed] or ["None found."]
    bad_shown = [r for r in R if r["shownNow"] and not r["status"].startswith("allowed")]
    bad_sp = [r for r in bad_shown if r["kind"] != "app-style"]
    L += ["", "## Shown now although not allowed (%d) - must be zero except the app's style pictures" % len(bad_shown), "",
          "Species, hero, family and habitat photos that are shown must all be allowed: %d are not%s." % (
              len(bad_sp), "" if bad_sp else " (good)"),
          "The app's style pictures (type / continent chips, the opening's photo wall) are part of the design and their origin is not",
          "recorded, so they are kept and listed here for review rather than hidden: replacing them is a design change for Eduardo.", ""]
    L += ["- `%s` (%s): %s - %s" % (r["species"], r["kind"], r["licenceLabel"], r["statusReason"]) for r in bad_shown] or ["None."]
    rev = [r for r in R if r["status"] == "review"]
    L += ["", "## Needs review: licence or provenance unknown (%d)" % len(rev), "",
          "| kind | what | file | shown now | note |", "|---|---|---|---|---|"]
    L += ["| %s | %s | %s | %s | %s |" % (r["kind"], r["species"], r["file"] or "", "yes" if r["shownNow"] else "no", r["note"] or r["statusReason"]) for r in rev]
    dis = [r for r in R if r["status"] == "disallowed"]
    L += ["", "## Disallowed (%d): hidden, kept in the repo" % len(dis), "",
          "| kind | species | creator | licence | source | shown now |", "|---|---|---|---|---|---|"]
    L += ["| %s | %s | %s | %s | %s | %s |" % (r["kind"], r["species"], (r["creator"] or "").replace("|", "/"), r["licenceLabel"],
                                              r["sourceUrl"] or r["observationUrl"] or "", "yes" if r["shownNow"] else "no") for r in dis]
    L += ["", "## Other image files in the repo (not photos of a particular snake's record)", ""]
    for d, what in (("about/img", "screenshots of SnakeList itself (SnakeList's own)"), ("app", "app icons and screenshots (SnakeList's own)"),
                    ("brand", "SnakeList logos (own artwork)"), ("design", "logo proposals (own artwork)"), ("christmas", "Christmas artwork (own)"),
                    ("tools/christmas", "Christmas artwork sources (own)"), ("events", "event artwork (own)"), ("video", "video stills (own footage)"),
                    ("vendor", "map library images (Leaflet, BSD-2-Clause; vendor/earth: see its own notice)"), ("species/3d", "3D textures - see species/3d/CREDITS.txt"),
                    ("species-photos/hab", "habitat button pictures cut from species-photos/habitats.jpg (Wikimedia Commons; data/habitat-photos.json)"),
                    ("species-photos/new-species", "figures from the original descriptions (journal licences above)"),
                    ("species-photos", "the 25-photo sheets p<N>.jpg hold the same photos as the tiles (hidden ones included; not shown for them)"),
                    ("data/ui", "the app's built-in style pictures, written by build-site.py (see 'Needs review' above)")):
        n = len([f for f in glob.glob(os.path.join(ROOT, d, "*")) if re.search(r"\.(jpe?g|png|webp|gif|avif)$", f, re.I)])
        if n: L.append("- `%s/` - %d file(s): %s" % (d, n, what))
    open(OUT_MD, "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
