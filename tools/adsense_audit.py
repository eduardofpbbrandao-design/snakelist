"""Content-quality audit of the public website (the pages in sitemap.xml), the way an ad reviewer or a search crawler
sees them: only the HTML as served (no JavaScript).

    python3 tools/adsense_audit.py              # prints a summary per page type
    python3 tools/adsense_audit.py --json out.json

Per page type it measures: visible words, "own" words (text that is not shared with many other pages of the same
type), boilerplate share, placeholder wording, a sources/references section, links to outside sources, missing or
duplicate titles and descriptions, broken internal links, near-identical pages, and pages in the sitemap that say
noindex (or indexable pages missing from it). Read-only: it changes nothing.
"""
import re, os, sys, json, html as H, collections, hashlib, statistics
from urllib.parse import urlsplit, unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://snakelist.com/"
os.chdir(ROOT)

PLACEHOLDERS = [
    ("lorem", r"lorem ipsum"), ("todo", r"\bTODO\b|\bTBD\b|\bFIXME\b"), ("n/a", r"(?<![\w/])N/A(?![\w/])"),
    ("coming soon", r"coming soon"), ("not recorded", r"not recorded"),
    ("no verified source", r"doesn.t have a verified source|no species-specific source|no reviewed species account"),
    ("not available", r"details not available|not available yet|\bnot available\b"),
    ("no photo yet", r"no photo of this snake yet|no photos yet"),
    ("empty value", r"<(td|dd)[^>]*>\s*(-|–|—)?\s*</(td|dd)>"),
]
SOURCE_HOSTS = ["reptile-database", "reptarium", "iucnredlist", "inaturalist", "gbif.org", "wikipedia.org", "doi.org",
                "wikidata.org", "paleobiodb", "ncbi.nlm.nih.gov", "jstor", "researchgate", "biodiversitylibrary", "who.int"]


def ptype(u):
    p = u[len(SITE):]
    if p in ("", "index.html"): return "home"
    if not p.startswith("species/"): return "static"
    rest = p[len("species/"):]
    if "/" in rest: return rest.split("/")[0]  # city, country, region, genus, family
    if rest in ("", "index.html"): return "species-index"
    if rest == "photo-credits.html": return "photo-credits"
    return "species"


def local(u):
    p = u[len(SITE):] if u.startswith(SITE) else u
    if p == "" or p.endswith("/"): p += "index.html"
    if not os.path.splitext(p)[1]: p += ".html"
    return p


def visible_chunks(s):
    """the page's text as the crawler reads it: tag-separated chunks, scripts/styles/svg/templates removed"""
    b = re.sub(r"(?is)<(script|style|svg|noscript|template)\b[^>]*>.*?</\1>", " ", s)
    b = re.sub(r"(?is)<!--.*?-->", " ", b)
    m = re.search(r"(?is)<body\b[^>]*>(.*)</body>", b)
    b = m.group(1) if m else b
    out = []
    for c in re.split(r"<[^>]+>", b):
        c = re.sub(r"\s+", " ", H.unescape(c)).strip()
        if c: out.append(c)
    return out


def meta(s, name):
    m = re.search(r'<meta\s+name="%s"\s+content="([^"]*)"' % name, s) or re.search(r'<meta\s+content="([^"]*)"\s+name="%s"' % name, s)
    return H.unescape(m.group(1)) if m else None


def main():
    # seo-p19: sitemap.xml is a sitemap index - read the child sitemaps it names
    urls = [u for s in re.findall(r"<loc>https://snakelist\.com/(sitemap-[a-z]+\.xml)</loc>", open("sitemap.xml").read())
            for u in re.findall(r"<loc>([^<]+)</loc>", open(s).read())]
    pages = {}
    for u in urls:
        f = local(u)
        try: s = open(f, encoding="utf-8").read()
        except OSError:
            pages[u] = None; continue
        t = re.search(r"(?is)<title>(.*?)</title>", s)
        rob = meta(s, "robots") or ""
        hrefs = re.findall(r'<a\b[^>]*\bhref="([^"]+)"', s)
        chunks = visible_chunks(s)
        pages[u] = dict(type=ptype(u), file=f, title=H.unescape(t.group(1)).strip() if t else "", desc=meta(s, "description") or "",
                        noindex="noindex" in rob, chunks=chunks, hrefs=hrefs,
                        refsec=bool(re.search(r'(?i)<h[2-4][^>]*>\s*(sources|references)', s) or re.search(r'id="(sources|refs|references)"', s)),
                        srclinks=sum(1 for h in hrefs if any(x in h for x in SOURCE_HOSTS)),
                        ph={k: len(re.findall(rx, s if k == "empty value" else " ".join(chunks), re.I)) for k, rx in PLACEHOLDERS})
    # chunk frequency per type: a chunk on many pages of its type is boilerplate (menus, footers, template sentences,
    # the same related-species list); a chunk on few pages is the page's own text
    freq = collections.defaultdict(collections.Counter)
    for u, p in pages.items():
        if p: freq[p["type"]].update(set(p["chunks"]))
    ntype = collections.Counter(p["type"] for p in pages.values() if p)
    for u, p in pages.items():
        if not p: continue
        lim = max(2, int(ntype[p["type"]] * 0.01))  # on at most 1% of the type's pages (and at least 2)
        words = sum(len(c.split()) for c in p["chunks"])
        own = sum(len(c.split()) for c in p["chunks"] if freq[p["type"]][c] <= lim)
        p["words"], p["own"] = words, own
        # a template fingerprint: the page's text with its own name(s) and every number taken out
        name = re.split(r"[|–(]", p["title"])[0].strip()
        body = " ".join(c for c in p["chunks"] if name not in c)
        p["fp"] = hashlib.md5(re.sub(r"\d+", "#", body).encode()).hexdigest()
    # broken internal links (the static site: a path resolves to a file, dir/ to dir/index.html, a bare name to .html)
    exist = {}
    def ok(path):
        if path not in exist:
            cands = [path] if os.path.splitext(path)[1] else [path + ".html", os.path.join(path, "index.html")]
            if path.endswith("/") or path == "": cands = [os.path.join(path, "index.html")]
            exist[path] = any(os.path.isfile(c) for c in cands)
        return exist[path]
    broken = collections.Counter(); broken_pages = collections.Counter()
    for u, p in pages.items():
        if not p: continue
        base = os.path.dirname(p["file"])
        for h in p["hrefs"]:
            h = H.unescape(h)
            if re.match(r"(?i)(mailto:|tel:|javascript:|#|data:)", h): continue
            if "'" in h or "+" in h or "{" in h: continue  # a link built by a script (inside a JS string), not a real href
            sp = urlsplit(h)
            if sp.scheme in ("http", "https"):
                if not h.startswith(SITE): continue
                path = unquote(sp.path)[1:]
            else:
                if sp.scheme: continue
                path = os.path.normpath(os.path.join(base, unquote(sp.path))) if sp.path else p["file"]
                if sp.path.endswith("/"): path += "/"
            if path.startswith(".."): continue
            if path in (".", "./"): path = ""
            if not ok(path): broken["%s <- %s" % (path, p["file"])] += 1; broken_pages[p["type"]] += 1
    # summary
    res = {"pages_in_sitemap": len(urls), "missing_files": [u for u, p in pages.items() if p is None], "types": {}}
    by = collections.defaultdict(list)
    for p in pages.values():
        if p: by[p["type"]].append(p)
    titles = collections.Counter(p["title"] for p in pages.values() if p)
    descs = collections.Counter(p["desc"] for p in pages.values() if p and p["desc"])
    for t, L in sorted(by.items(), key=lambda x: -len(x[1])):
        W = [p["words"] for p in L]; O = [p["own"] for p in L]
        fps = collections.Counter(p["fp"] for p in L)
        r = {"pages": len(L),
             "words_median": int(statistics.median(W)), "own_words_median": int(statistics.median(O)),
             "own_words_p10": int(sorted(O)[len(O) // 10]),
             "boilerplate_share_median": round(statistics.median([1 - p["own"] / max(1, p["words"]) for p in L]), 2),
             "thin_under_50_own_words": sum(1 for o in O if o < 50),
             "thin_under_100_own_words": sum(1 for o in O if o < 100),
             "with_sources_section": sum(1 for p in L if p["refsec"]),
             "with_outside_source_links": sum(1 for p in L if p["srclinks"]),
             "placeholders_pages": {k: sum(1 for p in L if p["ph"][k]) for k, _ in PLACEHOLDERS if any(p["ph"][k] for p in L)},
             "placeholders_total": {k: sum(p["ph"][k] for p in L) for k, _ in PLACEHOLDERS if any(p["ph"][k] for p in L)},
             "missing_title": sum(1 for p in L if not p["title"]), "missing_description": sum(1 for p in L if not p["desc"]),
             "duplicate_title": sum(1 for p in L if titles[p["title"]] > 1), "duplicate_description": sum(1 for p in L if p["desc"] and descs[p["desc"]] > 1),
             "noindex_but_in_sitemap": sum(1 for p in L if p["noindex"]),
             "near_identical_pages": sum(c for c in fps.values() if c > 1),
             "pages_with_broken_internal_links": broken_pages[t]}
        res["types"][t] = r
    res["broken_internal_link_targets"] = dict(broken.most_common(15))
    res["broken_internal_links_total"] = sum(broken.values())
    # indexable pages that the sitemap leaves out (species tree only)
    insm = {local(u) for u in urls}
    orphan = 0
    for d, _, fs in os.walk("species"):
        if d.startswith(os.path.join("species", "3d")): continue
        for f in fs:
            if not f.endswith(".html"): continue
            fp = os.path.join(d, f)
            if fp in insm: continue
            with open(fp, encoding="utf-8") as fh: head = fh.read(4000)
            if 'content="noindex' not in head and "http-equiv=\"refresh\"" not in head: orphan += 1
    res["indexable_pages_not_in_sitemap"] = orphan
    if "--json" in sys.argv:
        out = sys.argv[sys.argv.index("--json") + 1]
        json.dump(res, open(out, "w"), indent=1)
        thin = sorted(((p["own"], u) for u, p in pages.items() if p), key=lambda x: x[0])[:40]
        json.dump(thin, open(out.replace(".json", "-thinnest.json"), "w"), indent=0)
    print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
