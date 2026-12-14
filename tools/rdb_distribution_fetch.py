#!/usr/bin/env python3
"""Fetch each species' "Distribution" row from The Reptile Database (v7.07 ranges check).

SnakeList's per-species countries (data-countries on the cards) come from observation records, which can miss
parts of a species' published native range. To measure and fix that gap with a source, this script saves the
database's own Distribution text for every species card that data/sci-status-rdb.json says has an account there
(3,774 of 4,273 on 14 Dec 2026), plus the "Distribution:" note of its Comment row when it has one (for example
"... was restricted to a rather small area in Colombia by Arteaga et al. 2024").

Output: data/rdb-distribution.json { "<card id>": {"url": ..., "dist": "...", "note": "..."} }
It is a cache: species already in the file are skipped, so it can be stopped and restarted.
Polite: 3 workers, about one request per second each, an identifying User-Agent.

Run:  python3 tools/rdb_distribution_fetch.py [--limit N]
Then: python3 tools/range_gaps.py   (compares, writes data/range-additions.json and the report)
"""
import html, json, pathlib, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "sci-status-rdb.json"
OUT = ROOT / "data" / "rdb-distribution.json"
UA = "SnakeList-data-check/1.0 (species checklist; one request per second)"


def text(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", " ", h))
    return "\n".join(re.sub(r"[ \t\r\f\v]+", " ", x).strip() for x in t.split("\n")).strip()


def fetch(url):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                page = r.read().decode("utf8", "replace")
            break
        except Exception:  # network hiccup: wait and retry
            time.sleep(5 * (attempt + 1))
    else:
        return {"url": url, "error": "fetch failed"}
    rows = {}
    for a, b in re.findall(r"<tr[^>]*>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>\s*</tr>", page, re.S):
        k = text(a)
        if k and k not in rows:
            rows[k] = b
    rec = {"url": url}
    if "Distribution" in rows:
        d = re.sub(r"\n{2,}", "\n", text(rows["Distribution"]))
        rec["dist"] = d[:3000]
    if "Comment" in rows:
        m = re.search(r"Distribution:\s*(.*?)(?=\s+[A-Z][a-z]+(?: [a-z]+)?:\s|$)", text(rows["Comment"]).replace("\n", " "))
        if m:
            rec["note"] = m.group(1)[:800]
    return rec


def main():
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    src = json.loads(SRC.read_text())
    data = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [(c, v["url"]) for c, v in sorted(src.items()) if v.get("found") and (c not in data or data[c].get("error"))]
    if limit:
        todo = todo[:limit]
    print(len(todo), "species to fetch", flush=True)
    lock = threading.Lock()
    done = [0]

    def save():
        OUT.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, indent=0, separators=(",", ":")))

    def work(item):
        cid, url = item
        rec = fetch(url)
        time.sleep(1.0)
        with lock:
            data[cid] = rec
            done[0] += 1
            if done[0] % 50 == 0:
                save()
                print(done[0], "fetched", flush=True)

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(work, todo))
    save()
    print("done", len(data), flush=True)


if __name__ == "__main__":
    main()
