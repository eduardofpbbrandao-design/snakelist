#!/usr/bin/env python3
"""Helper for tools/build_growth_sizes.py: download (once, into a cache folder outside the repo) the pages
SnakeList's species accounts already cite, plus each species' Reptile Database page, and list every sentence
that gives a size for hatchlings / newborns / young, and every reproduction statement (oviparous / viviparous).
The list is only for a person to READ: nothing it prints goes into the data by itself - the numbers used are
the hand-checked ones in build_growth_sizes.py, each with its exact quote.

Run:  python3 tools/growth_sources_fetch.py --cache /tmp/growth-cache [--fetch] [--ids a,b,c] > candidates.txt
"""
import argparse, glob, hashlib, html, json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO = os.path.join(ROOT, "data", "species-info")
# sources good enough for a size figure (university, museum, government, zoo, herp society, journal, Reptile Database);
# Wikipedia and pop-science pages are not used for growth sizes
SKIP = re.compile(r"wikipedia\.org|a-z-animals|livescience|reptilesmagazine|guinnessworldrecords|discoverwildlife|nationalgeographic\.com|britannica|thesprucepets|reptiles\.swelluk|petmd|youtube", re.I)


def rdb_url(sid):
    g, s = sid.split("-", 1)
    return "https://reptile-database.reptarium.cz/species?genus=%s&species=%s" % (g.capitalize(), s.split("-")[0])


def adw_url(sid):
    g, s = sid.split("-", 1)
    return "https://animaldiversity.org/accounts/%s_%s/" % (g.capitalize(), s.split("-")[0])


NAMES = {}


def extra_urls(sid):
    """Field-guide pages found by name: Florida Museum snake ID, Virginia Herpetological Society, CaliforniaHerps."""
    if not NAMES:
        try:
            NAMES.update({k: v.get("name", "") for k, v in json.load(open(os.path.join(ROOT, "species", "3d", "models.json")))["species"].items()})
        except Exception:
            NAMES["_"] = ""
    nm = re.sub(r"[^a-z0-9]+", "-", NAMES.get(sid, "").lower().replace("'", "")).strip("-")
    g, s = sid.split("-", 1)
    out = ["https://californiaherps.com/snakes/pages/%s.%s.html" % (g[0], s.split("-")[0])]
    if nm:
        out += ["https://www.floridamuseum.ufl.edu/florida-snake-id/snake/%s/" % nm, "https://www.virginiaherpetologicalsociety.com/reptiles/snakes/%s/" % nm]
    return out


def cache_path(cache, url):
    return os.path.join(cache, hashlib.sha1(url.encode()).hexdigest()[:20] + ".txt")


def text_of(raw):
    raw = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", raw)
    raw = re.sub(r"(?i)<br\s*/?>|</(p|div|li|tr|td|h\d)>", "\n", raw)
    raw = re.sub(r"<[^>]+>", " ", raw)
    return re.sub(r"[ \t\r\f\v]+", " ", html.unescape(raw))


def fetch(url, cache):
    p = cache_path(cache, url)
    if os.path.exists(p):
        return open(p, encoding="utf-8").read()
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (snake checklist research script)"})
        with urllib.request.urlopen(req, timeout=25) as r:
            ct = r.headers.get("content-type", "")
            if "pdf" in ct or url.lower().endswith(".pdf"):
                t = ""
            else:
                t = text_of(r.read(3_000_000).decode("utf-8", "replace"))
    except Exception as e:  # unreachable page: remembered as empty
        t = ""
        print("  ! %s: %s" % (url, e), file=sys.stderr)
    open(p, "w", encoding="utf-8").write(t)
    time.sleep(0.4)
    return t


YOUNG = re.compile(r"\b(hatchlings?|neonates?|newborns?|new-borns?|young|babies|baby|juveniles?|at birth|when born|at hatching|yearlings?|first year)\b", re.I)
LEN = re.compile(r"\d+(?:[.,]\d+)?\s*(?:-|–|to)?\s*\d*(?:[.,]\d+)?\s*(?:cm|mm|centimet|millimet|inches|inch|in\b|m\b)", re.I)
REPRO = re.compile(r"\b(ovoviviparous|viviparous|oviparous|live[- ]bearing|bears? live|gives? birth|live young|lays? (?:\w+ )?eggs|egg[- ]laying|clutch)\b", re.I)


def sentences(t):
    for s in re.split(r"(?<=[.;!?])\s+|\n+", t):
        s = s.strip()
        if 12 < len(s) < 600:
            yield s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--ids", default="")
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    ids = [x for x in a.ids.split(",") if x] or sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(INFO, "*.json")))
    for sid in ids:
        d = json.load(open(os.path.join(INFO, sid + ".json"))) if os.path.exists(os.path.join(INFO, sid + ".json")) else {}
        urls = [rdb_url(sid), adw_url(sid)] + extra_urls(sid) + [v.get("url") for v in (d.get("sources") or {}).values() if v.get("url")]
        seen = set()
        print("== %s" % sid)
        for u in urls:
            if not u or u in seen or SKIP.search(u):
                continue
            seen.add(u)
            t = fetch(u, a.cache) if a.fetch else (open(cache_path(a.cache, u)).read() if os.path.exists(cache_path(a.cache, u)) else "")
            for s in sentences(t):
                if YOUNG.search(s) and LEN.search(s):
                    print("  SIZE  %s\n        %s" % (u, s[:400]))
                elif REPRO.search(s) and len(s) < 300:
                    print("  REPRO %s\n        %s" % (u, s[:300]))


if __name__ == "__main__":
    main()
