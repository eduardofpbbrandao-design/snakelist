"""seo-species-p24: date every non-species page in the sitemaps by the day its CONTENT last changed, from Git history.

Run once (already done on 25 Dec 2026), after `python3 build-site.py`, from the repository root:

    python3 tools/seed_page_dates.py            # writes the "@<address>" entries of data/page-dates.json
    python3 tools/seed_page_dates.py --dry-run  # only prints what it would write

Why: the sitemap dates of these pages used to come from data/sitemap-dates.json (a hash of the whole file). Builds re-dated
every page whenever the shared template changed, so that file and the sitemaps were restored by hand after builds and the
sitemaps stayed at 19 Dec. build-site.py now keeps these dates in data/page-dates.json, keyed "@" + the page's address, with
build_species.content_fingerprint (the text, links and pictures inside <main>). This tool fills those entries honestly:
for each page it walks the committed versions of its file (newest first) and takes the date of the oldest commit in the
unbroken run of versions whose content fingerprint equals today's built file. A page whose built file differs from every
committed version gets today's date. Nothing is guessed: a page with no history gets today's date too.
"""
import json, os, re, subprocess, sys, datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build_species  # noqa: E402

SITE = build_species.SITE
TODAY = datetime.date.today().isoformat()
DRY = "--dry-run" in sys.argv


def rel_of(u):
    rel = u[len(SITE):] or "index.html"
    if rel.endswith("/"): rel += "index.html"
    elif not rel.endswith(".html"): rel += ".html"
    return rel


def main():
    urls = []
    for k in ("pages", "families", "places"):
        if os.path.exists("sitemap-%s.xml" % k):
            urls += re.findall(r"<loc>([^<]+)</loc>", open("sitemap-%s.xml" % k, encoding="utf-8").read())
    pd = json.load(open(build_species.PageDates.FILE, encoding="utf-8"))
    cat = subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def blob(spec):
        cat.stdin.write((spec + "\n").encode()); cat.stdin.flush()
        head = cat.stdout.readline().decode().split()
        if len(head) < 3 or head[1] == "missing": return None
        data = cat.stdout.read(int(head[2])); cat.stdout.read(1)
        return data.decode("utf-8", "replace")

    # one pass over the history: for each file, the commits that changed it (newest first)
    rels = {rel_of(u) for u in urls}
    hist, h, d = {}, None, None
    for line in subprocess.run(["git", "log", "--format=C %H %cs", "--name-only", "--"] + sorted({r.split("/")[0] if "/" not in r[8:] or not r.startswith("species/") else "/".join(r.split("/")[:2]) for r in rels}),
                               capture_output=True, text=True).stdout.split("\n"):
        if line.startswith("C "): _, h, d = line.split(); continue
        if line in rels: hist.setdefault(line, []).append((h, d))
    out, stats = {}, {"history": 0, "today": 0}
    for i, u in enumerate(urls):
        rel = rel_of(u)
        try: cur = build_species.content_fingerprint(open(rel, encoding="utf-8").read())
        except OSError: continue
        day = None
        for h, d in hist.get(rel, []):
            b = blob("%s:%s" % (h, rel))
            if b is None or build_species.content_fingerprint(b) != cur: break
            day = d  # this committed version says the same as today's file: the content is at least this old
        out["@" + u[len(SITE):]] = [cur, day or TODAY]
        stats["history" if day else "today"] += 1
        if i % 500 == 0: print("  %d/%d" % (i, len(urls)), file=sys.stderr)
    cat.stdin.close(); cat.wait()
    from collections import Counter
    print("pages: %d (dated from Git history %d, today %d)" % (len(out), stats["history"], stats["today"]))
    print("dates:", sorted(Counter(v[1] for v in out.values()).items()))
    if not DRY:
        pd = {k: v for k, v in pd.items() if not k.startswith("@")}; pd.update(out)
        with open(build_species.PageDates.FILE, "w", encoding="utf-8") as fh: json.dump(pd, fh, separators=(",", ":"), sort_keys=True)
        print("wrote", build_species.PageDates.FILE)


if __name__ == "__main__":
    main()
