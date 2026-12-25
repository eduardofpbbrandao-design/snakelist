"""Give every public SnakeList page the cookie and ad consent script (sl-consent.js), which loads Google AdSense.

Run by build-site.py after every build (index.html gets the same script inside its own head from build-site.py).
sl-consent.js sets Google Consent Mode v2 to "denied" first and only then loads the AdSense script (outside Europe
only after the visitor has answered the cookie question) - so pages must NOT carry the plain AdSense tag any more:
an old plain tag is replaced. Skipped: pages that only redirect (no content), the internal design tools.
The ?v= tag changes with the script's contents, so browsers fetch a new copy when it changes.

A page that says noindex (kept out of search because it has little content of its own) also gets data-noads, and so does a
species page marked <meta name="sl-ads" content="off"> (indexable, but its sourced account is still "limited": seo-species-p24).

A page that shows a photo still waiting for its photographer's permission (a non-commercial licence; see
data/photo-permissions.json and docs/PHOTO-PERMISSIONS.md) gets the tag with data-noads: sl-consent.js then never
loads any ads there (only the cookie question about analytics), so a CC BY-NC photo is never shown on a page with ads.
Once the permission is "granted ..." (or the photo is "replaced"), the next build puts the ads back.
"""
import hashlib, json, os, re

VER = hashlib.sha1(open("sl-consent.js", "rb").read()).hexdigest()[:10]
OLD = re.compile(r'<script async src="https://pagead2\.googlesyndication\.com/pagead/js/adsbygoogle\.js\?client=ca-pub-\d+"\s*crossorigin="anonymous"></script>\n?')
NEW = re.compile(r'<script src="[./]*sl-consent\.js(?:\?v=[0-9a-f]*)?"[^>]*></script>\n?')
SKIP_FILES = {"index.html", "snakelist-synced.html", "logo-lab.html", "snake-sizer.html", "tick-sizer.html", "404.html"}  # (404.html: served at any depth, no relative scripts; no ads or analytics on an error page)
SKIP_DIRS = {".git", ".claude", "node_modules", "christmas", "design", "tests", "scratchpad", "brand", "vendor", "data", "tools"}

def pending_refs():
    """the file names / photo ids of every photo still waiting for permission, as they appear in a page's HTML"""
    perm = json.load(open("data/photo-permissions.json", encoding="utf-8"))
    app = open("snakelist-synced.html", encoding="utf-8").read()
    items = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))["items"]
    refs = set()
    for sid, p in perm.items():
        st = str(p.get("permission", "needed"))
        if st.startswith("granted") or st.startswith("replaced") or sid not in items: continue
        v = items[sid]
        if "Illustration" in v[2]: continue
        refs.add("species-photos/t/%d-%d.webp" % (v[0], v[1]))
        if len(v) > 4 and v[4]: refs.add("inaturalist-open-data.s3.amazonaws.com/photos/%s/" % v[4].split(".")[0])
    return refs


PENDING = pending_refs()
REF = re.compile(r"species-photos/t/\d+-\d+\.webp|inaturalist-open-data\.s3\.amazonaws\.com/photos/\d+/")


def pages():
    for f in sorted(os.listdir(".")):
        if f.endswith(".html") and f not in SKIP_FILES:
            yield f
    if os.path.exists(os.path.join("about-snakes", "index.html")):
        yield os.path.join("about-snakes", "index.html")  # the All About Snakes page (tools/build_about_snakes.py)
    for root, dirs, files in os.walk("species"):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if f.endswith(".html"):
                yield os.path.join(root, f)

changed = 0
noads = {"species": 0, "other": 0, "noindex": 0, "limited": 0}
for p in pages():
    with open(p, encoding="utf-8") as fh:
        s = fh.read()
    if "</head>" not in s or "location.replace(" in s[:2000]:
        continue
    rel = "../" * p.count(os.sep)
    na = any(r in PENDING for r in set(REF.findall(s)))
    if na: noads["species" if p.count(os.sep) == 1 else "other"] += 1
    # a page kept out of search ("noindex": a thin species page, a region with too few species) shows no ads either
    elif re.search(r'<meta name="robots" content="noindex', s[:6000]): na = True; noads["noindex"] += 1
    # seo-species-p24: an indexable species page whose sourced account is still "limited" stays ad-free, as it was while noindex
    elif '<meta name="sl-ads" content="off">' in s[:6000]: na = True; noads["limited"] += 1
    tag = '<script src="%ssl-consent.js?v=%s" data-root="%s"%s defer></script>\n' % (rel, VER, rel, " data-noads" if na else "")
    t = OLD.sub("", s)
    t = NEW.sub("", t)
    t = t.replace("</head>", tag + "</head>", 1)
    if t != s:
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(t)
        changed += 1
print("consent/ads script: updated on %d page(s); ad-free because they show a photo waiting for permission: %d species page(s), %d other page(s); ad-free because noindex: %d; ad-free because their sourced account is still limited: %d"
      % (changed, noads["species"], noads["other"], noads["noindex"], noads["limited"]))
