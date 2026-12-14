"""SnakeList's real numbers for the About SnakeList page (about-snakelist.html), read from the app itself.

Run by build-site.py on every build; writes about/stats.json, which about/about.js reads when the page opens (the page's
own HTML carries the same numbers as a fallback, kept in step by build-site.py's _fix_totals and by update_html() here).
Every number is counted from snakelist-synced.html exactly the way the app counts it:
  species         - every species card in the checklist (the same count as build-site.py's N_SPECIES)
  living          - minus the fossil and extinct snakes (the app's SL_FACTS.EXTINCT list + its fossil-only list), the
                    number the Map tab shows ("All 4,098 living species")
  families        - the different families on the cards (living and fossil)
  countries / territories - the places where living species are recorded, split like the Map tab (its NON_SOVEREIGN list)
  photos          - species with a real photo (not a fossil illustration), like build-site.py's P_TXT
  updates         - versions in the app's update history (Settings > About & Help > All SnakeList updates: "All N versions")
  version         - the app's current version
  firstVersion    - the oldest version kept in the project's GitHub history (the first commit, 21 August 2026)
  tests           - the automated test scripts in tests/
Nothing here is estimated; a number the app can't count is simply not shown.
"""
import datetime, glob, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIRST_VERSION = {"v": "v0.43", "date": "2026-08-21"}  # the first commit in github.com/eduardofpbbrandao-design/snakelist


def gone_ids(app):
    """the extinct and fossil-only snakes (the app's SL_FACTS.EXTINCT): the one list every "living species" count leaves out
    (v7.06: also used by tools/build_about_snakes.py, so All About Snakes says the same number as the app and the About page)"""
    m = re.search(r"const EXTINCT = \{(.*?)\};", app, re.S)
    gone = set(re.findall(r'"([a-z0-9-]+)":', m.group(1))) if m else set()
    m = re.search(r"// prehistoric snakes known only from fossil bones\s*\[(.*?)\]\.forEach", app, re.S)
    if m: gone |= set(re.findall(r'"([a-z0-9-]+)"', m.group(1)))
    return gone


def compute():
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    cards = re.findall(r'<div class="card" data-id="([^"]*)"([^>]*)>', app)
    gone = gone_ids(app)
    m = re.search(r"var NON_SOVEREIGN = \{(.*?)\};", app, re.S)
    nonsov = set(re.findall(r'"([^"]+)":1', m.group(1))) if m else set()
    fams, places, living = set(), set(), 0
    for sid, attrs in cards:
        f = re.search(r'data-family="([^"]*)"', attrs)
        if f and f.group(1): fams.add(f.group(1))
        if sid in gone: continue
        living += 1
        c = re.search(r'data-countries="([^"]*)"', attrs)
        if c: places.update(x.strip() for x in c.group(1).split("|") if x.strip())
    pi = re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S)
    photos = sum(1 for v in json.loads(pi.group(1))["items"].values() if "Illustration" not in v[2]) if pi else 0
    # the same list as the app's "Every SnakeList update" (Settings > About & Help): its written notes (NEWS) plus the
    # full history from the first version (the wn-history list), each version once
    news = set(re.findall(r'\{ v: "(v[\d.]+)"(?:, d: "[^"]*")?, items: \[', app))
    wh = re.search(r'id="wn-history"[^>]*>(.*?)</script>', app, re.S)
    if wh: news |= {n["v"] for n in json.loads(wh.group(1))}
    ver = re.search(r'class="sl-ver">v?([\d.]+)<', app)
    return {
        "about": "Counted from the SnakeList app by tools/build_about_stats.py - see that file for how each number is counted.",
        "built": datetime.date.today().isoformat(),
        "version": "v" + ver.group(1) if ver else "",
        "species": len(cards), "living": living, "fossilExtinct": len(cards) - living,
        "families": len(fams),
        "countries": len([p for p in places if p not in nonsov]), "territories": len([p for p in places if p in nonsov]),
        "photos": photos,
        "updates": len(news),
        "firstVersion": FIRST_VERSION,
        "tests": len(glob.glob(os.path.join(ROOT, "tests", "*.js"))),
    }


def update_html(stats, path):
    """the page's fallback numbers (what shows before about.js has read stats.json, or without JavaScript)"""
    try: t = open(path, encoding="utf-8").read()
    except OSError: return
    def fmt(v): return "{:,}".format(v) if isinstance(v, int) else str(v)
    t2 = re.sub(r'(<[^>]+data-stat="(\w+)"[^>]*>)[^<]*(</)', lambda m: m.group(1) + (fmt(stats[m.group(2)]) if m.group(2) in stats else "") + m.group(3) if m.group(2) in stats else m.group(0), t)
    t2 = re.sub(r'(<[^>]+data-count="(\w+)"[^>]*>)[^<]*(</)', lambda m: m.group(1) + fmt(stats[m.group(2)]) + m.group(3) if m.group(2) in stats else m.group(0), t2)
    if t2 != t: open(path, "w", encoding="utf-8").write(t2)


if __name__ == "__main__":
    s = compute()
    os.makedirs(os.path.join(ROOT, "about"), exist_ok=True)
    with open(os.path.join(ROOT, "about", "stats.json"), "w", encoding="utf-8") as f: json.dump(s, f, indent=1)
    update_html(s, os.path.join(ROOT, "about-snakelist.html"))
    print("about/stats.json:", {k: v for k, v in s.items() if k not in ("about",)})
