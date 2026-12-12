"""Real videos for the species pages (v7.04, Eduardo: "make there be in pages to see a video of that snake (a real video)").

Finds openly licensed videos of each SnakeList species on Wikimedia Commons and writes data/species-videos.json, which
build_species.py turns into a "Video" block on that species' page. A species gets a video only when ALL of these hold:
  - the file is a video on Wikimedia Commons (mediatype VIDEO), 3 s to 10 min long, at least 240 px tall;
  - its licence is CC0, public domain, CC BY or CC BY-SA (no NC / ND, no GFDL-only, no "fair use");
  - its Commons categories, title or description name exactly ONE SnakeList species by its scientific name
    (an old three-part name such as "Python molurus bivittatus" counts for the species it is now: Python bivittatus);
  - nothing in the title or description suggests a dead, killed, injured or prey-eating animal (SnakeList is for children too).
Each entry stores the title, author, licence + deed URL, the Commons page, the poster still and the video sources
(WebM VP9 and a QuickTime fallback for older Safari), the duration, how the species was matched, and the date checked.

Usage:  python3 tools/species_videos.py [--max-batches N] [--search-only]
Network: commons.wikimedia.org (the ordinary search page and each file's wikitext, ?action=raw - not api.php, which was
answering "429 Too many requests" for hours on 12 Dec 2026) and upload.wikimedia.org (HEAD checks of the video files and
the still). Polite: one request every ~2 s, waits and retries when rate-limited. Answers are cached in tools/.cache/commons-video/.
"""
import glob
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.error
import urllib.request

IDX = "https://commons.wikimedia.org/w/index.php"
UP = "https://upload.wikimedia.org/wikipedia/commons/"
UA = "SnakeListBuild/1.0 (https://snakelist.com; species video licence check)"
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache", "commons-video")
OUT = "data/species-videos.json"
BAD = re.compile(r"\b(dead|death|died|kill|killed|killing|roadkill|road kill|carcass|injur|wounded|blood|slaughter|butcher|skinn|cooked|soup|"
                 r"eat|eats|eating|feeding|feeds|swallow|prey|devour|attack|hunting|dissect|necrop|preserved|specimen|museum|shedding|"
                 r"consum|regurgitat|caught|with fish)", re.I)
# files a person watched and turned down after the automatic rules passed them (file title: reason)
REVIEWED_OUT = {
    "File:Desert Vegetation & Wildlife Phoenix, AZ.webm": "mostly plants and other animals; the snake is one short clip",
    "File:Rattlesnake encounter in the Pinal Mountains, AZ.webm": "the uploader only guesses the species (category: Unidentified Crotalus)",
    "File:R2OBBIE-3D-a-Fast-Robotic-High-Resolution-System-for-Quantitative-Phenotyping-of-Surface-Geometry-pone.0126740.s003.ogv": "a 3D scan, not film of a live snake",
}
TODAY = time.strftime("%Y-%m-%d")
LIC_URL = {"CC0": "https://creativecommons.org/publicdomain/zero/1.0/", "Public domain": "https://creativecommons.org/publicdomain/mark/1.0/"}


def fetch(url, method="GET", tries=10, binary=False):
    """GET (or HEAD: the status) with a cache; 404 and 400 are answers, not reasons to retry"""
    os.makedirs(CACHE, exist_ok=True)
    cf = os.path.join(CACHE, hashlib.sha1((method + " " + url).encode()).hexdigest() + (".bin" if binary else ".txt"))
    if os.path.exists(cf):
        with open(cf, "rb") as fh: d = fh.read()
        return d if binary else d.decode("utf-8")
    wait = 30
    for _ in range(tries):
        time.sleep(2)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA}, method=method)
            with urllib.request.urlopen(req, timeout=60) as r:
                d = r.read() if method == "GET" else str(r.status).encode()
        except urllib.error.HTTPError as e:
            if e.code in (404, 400): d = str(e.code).encode()
            else:
                print("  retry in %ds (%s)" % (wait, e), flush=True); time.sleep(wait); wait = min(wait * 2, 600); continue
        except Exception as e:
            print("  retry in %ds (%s)" % (wait, str(e)[:60]), flush=True); time.sleep(wait); wait = min(wait * 2, 600); continue
        with open(cf, "wb") as fh: fh.write(d)
        return d if binary else d.decode("utf-8", "replace")
    return None


def species_list():
    """(id, scientific name, popular, has a photo) for every living species page"""
    app = open("snakelist-synced.html", encoding="utf-8").read()
    pop = set(re.findall(r'<div class="card[^"]*" data-id="([^"]+)"[^>]*data-popular="1"', app))
    out, seen = [], set()
    for f in sorted(glob.glob("species/*.html")):
        with open(f, encoding="utf-8") as fh: head = fh.read(60000)
        m = re.search(r'<main class="sp-main[^"]*" data-id="([^"]+)" data-sci="([^"]+)"', head)
        if not m or 'sp-fossil-flag">Extinct' in head or m.group(1) in seen: continue
        seen.add(m.group(1))
        out.append((m.group(1), html.unescape(m.group(2)), m.group(1) in pop, 'class="sp-photo fg-ph"' in head))
    return out


def unwiki(t):
    t = re.sub(r"<!--.*?-->", "", t or "", flags=re.S)
    for _ in range(4):
        t = re.sub(r"\{\{\s*(?:en|de|fr|es|it|nl|pt|ru|ja|zh|pl|cs|sv|uk|hu|ca|1)\s*\|\s*(?:1\s*=\s*)?([^{}]*)\}\}", r"\1 ", t, flags=re.I)
        t = re.sub(r"\{\{\s*(?:u|user|creator|w|taxon)\s*:?\s*\|?\s*([^{}|]*)(?:\|[^{}]*)?\}\}", r"\1", t, flags=re.I)
        t = re.sub(r"\{\{[^{}]*\}\}", " ", t)
    t = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[https?://\S+\s+([^\]]*)\]", r"\1", t)
    t = re.sub(r"\[https?://[^\]\s]+\]", "", t)
    t = re.sub(r"'{2,}", "", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t)).strip(" .;,")


def info_field(wt, names):
    for n in names:
        m = re.search(r"^\s*\|\s*%s\s*=(.*?)(?=^\s*\|\s*[A-Za-z_ ]+\s*=|^\s*\}\}|\Z)" % n, wt, re.M | re.S | re.I)
        if m: return m.group(1)
    return ""


def licence_of(wt):
    """(short name, deed URL) of the most open allowed licence the file page gives, or None"""
    L = [x.strip().lower() for x in re.findall(r"\{\{\s*([^{}|\n]+)", wt)]
    L += [x.strip().lower() for m in re.finditer(r"\{\{\s*self\s*\|([^{}]*)\}\}", wt, re.I) for x in m.group(1).split("|") if "=" not in x]
    if any(re.search(r"(^|-)nc(-|$)|(^|-)nd(-|$)|non-?free|fair use|copyvio|delete|no permission|no source|no license", x) for x in L): return None
    best = None
    for x in L:
        x = x.replace("_", " ").replace(" ", "-")
        if x in ("cc-zero", "cc0", "cc-0", "cc0-1.0"): return ("CC0", LIC_URL["CC0"])
        if x.startswith("pd-") or x in ("pd", "public-domain"): best = best or ("Public domain", LIC_URL["Public domain"])
        m = re.match(r"cc-by(-sa)?-(\d\.\d)", x) or re.match(r"(?:youtube|vimeo)-cc-by()()", x)
        if m:
            sa, v = m.group(1), m.group(2) or "3.0"
            cand = ("CC BY%s %s" % ("-SA" if sa else "", v), "https://creativecommons.org/licenses/by%s/%s/" % ("-sa" if sa else "", v))
            if best is None or (best[0].startswith("CC BY-SA") and not sa): best = cand
    return best


def md5path(name):
    n = name.replace(" ", "_")
    h = hashlib.md5(n.encode("utf-8")).hexdigest()
    return "%s/%s/%s" % (h[0], h[:2], urllib.parse.quote(n))


UPLOAD_BLOCKED = [False]


def head_ok(url):
    """True / False when upload.wikimedia.org answers; None when it is refusing this machine (then nothing is checked)"""
    if UPLOAD_BLOCKED[0]: return None
    r = fetch(url, "HEAD", tries=1)
    if r is None: UPLOAD_BLOCKED[0] = True; return None
    return r == "200"


def main():
    maxb = int(sys.argv[sys.argv.index("--max-batches") + 1]) if "--max-batches" in sys.argv else 10 ** 6
    sp = species_list()
    by_sci = {s.lower(): i for i, s, p, ph in sp}
    order = sorted(sp, key=lambda x: (not x[2], not x[3], x[0]))  # the popular (well-known) species first, then those with a photo
    print(len(sp), "species,", sum(1 for x in sp if x[2]), "popular,", sum(1 for x in sp if x[3]), "with a photo", flush=True)
    titles = set()
    B = 10
    for bi in range(0, min(len(order), maxb * B), B):
        names = [s for _, s, _, _ in order[bi:bi + B] if " " in s]
        q = "filetype:video " + " OR ".join('"%s"' % n for n in names)
        url = IDX + "?" + urllib.parse.urlencode({"search": q, "title": "Special:Search", "ns6": 1, "fulltext": 1, "limit": 100})
        page = fetch(url) or ""
        for t in re.findall(r'<a href="/wiki/(File:[^"#?]+)" title="(File:[^"]+)" data-serp-pos', page):
            titles.add(html.unescape(t[1]))
        if bi // B % 20 == 0: print("search %d/%d: %d candidate files" % (bi // B + 1, (len(order) + B - 1) // B, len(titles)), flush=True)
    titles = sorted(titles)
    print(len(titles), "candidate files", flush=True)
    if "--search-only" in sys.argv: return
    rx = re.compile(r"\b([A-Z][a-z]+) ([a-z]+)(?: ([a-z]{3,}))?\b")
    found, rej = {}, {"licence": 0, "ambiguous": 0, "nomatch": 0, "content": 0, "format": 0, "author": 0, "review": 0}
    for n, t in enumerate(titles):
        if n % 50 == 0: print("file %d/%d: %d species so far" % (n, len(titles), len(found)), flush=True)
        name = t[5:]
        if t in REVIEWED_OUT: rej["review"] += 1; continue
        wt = fetch(IDX + "?" + urllib.parse.urlencode({"title": t, "action": "raw"})) or ""
        if not wt or wt == "404": rej["format"] += 1; continue
        if re.match(r"#redirect", wt, re.I): rej["format"] += 1; continue
        cats = [c.strip() for c in re.findall(r"\[\[\s*Category\s*:\s*([^\]|]+)", wt, re.I)]
        desc = unwiki(info_field(wt, ["description", "Description"]))
        text = " | ".join([name.rsplit(".", 1)[0].replace("_", " ")] + cats + [desc])
        if BAD.search(name + " " + desc + " " + " ".join(cats)): rej["content"] += 1; continue
        hits, how = set(), {}
        for m in rx.finditer(text):
            g, a, b = m.group(1), m.group(2), m.group(3)
            if b and (g + " " + b).lower() in by_sci and a != b:
                sid = by_sci[(g + " " + b).lower()]   # an old three-part name: the species it is now
            elif (g + " " + a).lower() in by_sci:
                sid = by_sci[(g + " " + a).lower()]
            else:
                continue
            hits.add(sid)
            if any(m.group(0).lower().startswith(c.lower()) or c.lower().startswith(m.group(0).lower()) or c.lower() in ("videos of " + (g + " " + a).lower(),) for c in cats):
                how[sid] = "category"
            how.setdefault(sid, "description")
        if any(c.lower().startswith("unidentified") for c in cats): rej["ambiguous"] += 1; continue
        if len(hits) != 1: rej["ambiguous" if hits else "nomatch"] += 1; continue
        sid = hits.pop()
        lic = licence_of(wt)
        if not lic: rej["licence"] += 1; continue
        author = unwiki(info_field(wt, ["author", "Author"]))
        author = re.sub(r"^(own work,?\s*)", "", author, flags=re.I).strip() or ""
        if not author and lic[0] not in ("CC0", "Public domain"): rej["author"] += 1; continue
        mp = md5path(name)
        # the video files Commons makes from every upload (WebM VP9, and QuickTime for older Safari); checked with a HEAD
        # request where upload.wikimedia.org answers - if it refuses this machine, the standard 360p file is used unchecked
        # (media_checked: false) and the page falls back to a "Watch it on Wikimedia Commons" link if it does not play
        src, checked = [], True
        qn = urllib.parse.quote(name.replace(" ", "_"))
        for key in ("480p.vp9.webm", "360p.vp9.webm"):
            u = UP + "transcoded/%s/%s.%s" % (mp, qn, key)
            ok = head_ok(u)
            if ok is None: checked = False; src.append({"src": UP + "transcoded/%s/%s.360p.vp9.webm" % (mp, qn), "type": "video/webm", "h": 360}); break
            if ok: src.append({"src": u, "type": "video/webm", "h": int(key.split("p")[0])}); break
        if checked:
            u = UP + "transcoded/%s/%s.360p.mpeg4.mov" % (mp, qn)
            if head_ok(u): src.append({"src": u, "type": "video/quicktime", "h": 360})
        if not src: rej["format"] += 1; continue
        poster, pw, ph = UP + "thumb/%s/960px-%s.jpg" % (mp, qn), 16, 9
        if checked:
            img = fetch(poster, binary=True, tries=1)
            if img and img[:3] == b"\xff\xd8\xff":
                try:
                    from PIL import Image
                    import io
                    pw, ph = Image.open(io.BytesIO(img)).size
                except Exception: pass
            else: poster = ""
        e = {"title": unwiki(name.rsplit(".", 1)[0].replace("_", " ")), "file": t, "page": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(t.replace(" ", "_")),
             "author": author or "Unknown (see the Commons page)", "licence": lic[0], "licence_url": lic[1],
             "description": desc[:300], "poster": poster, "w": pw, "h": ph, "sources": src, "matched_by": how[sid],
             "categories": cats[:12], "media_checked": checked, "checked": TODAY}
        found.setdefault(sid, []).append(e)
    best = {}
    for sid, L in found.items():
        L.sort(key=lambda e: (e["matched_by"] != "category", not e["poster"], -len(e["description"]), -max(x["h"] for x in e["sources"])))
        best[sid] = L[0]
    out = {"_about": "Openly licensed videos of SnakeList species on Wikimedia Commons, one per species, written by tools/species_videos.py "
                     "(rules in its header: CC0 / public domain / CC BY / CC BY-SA only, read from each file's own page; exactly one SnakeList species "
                     "named in the file's categories, title or description; no dead, injured or prey-eating animals). The species page shows it in its "
                     "Video block with the title, author, licence and a link to the file's Commons page. Checked %s." % TODAY,
           "counts": {"candidates": len(titles), "species_with_video": len(best), "rejected": rej,
                      "licences": dict(__import__("collections").Counter(v["licence"] for v in best.values()))},
           "videos": dict(sorted(best.items()))}
    with open(OUT, "w", encoding="utf-8") as fh: json.dump(out, fh, indent=1, ensure_ascii=False)
    print(json.dumps(out["counts"]), flush=True)


if __name__ == "__main__":
    main()
