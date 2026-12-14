#!/usr/bin/env python3
"""Fetch the facts SnakeList's Reproduction and Venom & Poison filters need from The Reptile Database.

For every species card in snakelist-synced.html it opens the species account at
  https://reptile-database.reptarium.cz/species?genus=<Genus>&species=<epithet>
and keeps only short extracts:
  - the "Reproduction" row (oviparous / viviparous / ovoviviparous ... as the database states it),
  - sentences anywhere in the account that mention nuchal / nucho-dorsal glands, bufadienolides,
    sequestered toxins or "poisonous" (raw material for the poison review - never used automatically).

Output: data/sci-status-rdb.json  { "<card id>": {"url":..., "found":bool, "repro":"...", "poison_snips":[...]} }
It is a cache: species already in the file are skipped, so the script can be stopped and restarted.
"found": false = the database has no account under SnakeList's name (a newer or different name): left Unknown.
Fetched 14 Dec 2026 for all 4,273 cards (3,774 found, 3,379 with a Reproduction row).
Polite: 3 workers, about one request per second each.

Run:  python3 tools/sci_status_fetch.py [--limit N]
Then: python3 tools/sci_status.py   (builds data/sci-status.json from this cache + the other sourced data)
"""
import html, json, pathlib, re, sys, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "snakelist-synced.html"
OUT = ROOT / "data" / "sci-status-rdb.json"
UA = "SnakeList-data-check/1.0 (species checklist; one request per second)"
POISON_RX = re.compile(r"nuchal|nucho-?dorsal|bufadienolid|sequest|poisonous|toxic to (?:eat|predators)|nuchal gland", re.I)


def cards():
    s = APP.read_text(encoding="utf8")
    idx = [m.start() for m in re.finditer(r'<div class="card" data-id="', s)]
    out = []
    for n, i in enumerate(idx):
        j = idx[n + 1] if n + 1 < len(idx) else i + 6000
        blk = s[i:min(j, i + 6000)]
        cid = re.match(r'<div class="card" data-id="([^"]+)"', blk).group(1)
        sc = re.search(r'<div class="card-sci">([^<]*)</div>', blk)
        sci = sc.group(1).strip() if sc else ""
        if not sci:
            p = cid.split("-")
            sci = p[0].capitalize() + " " + "-".join(p[1:])
        out.append((cid, sci))
    return out


def text(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


def fetch(cid, sci):
    g, sp = sci.split(" ", 1)
    url = "https://reptile-database.reptarium.cz/species?" + urllib.parse.urlencode({"genus": g, "species": sp})
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                page = r.read().decode("utf8", "replace")
                final = r.geturl()
            break
        except Exception as e:  # network hiccup: wait and retry
            time.sleep(5 * (attempt + 1))
    else:
        return {"url": url, "error": "fetch failed"}
    rows = {}
    for a, b in re.findall(r"<tr[^>]*>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>\s*</tr>", page, re.S):
        k = text(a)
        if k and k not in rows:
            rows[k] = b
    rec = {"url": final, "found": "Higher Taxa" in rows}
    if "Reproduction" in rows:
        rec["repro"] = text(rows["Reproduction"])[:600]
    snips = []
    for k, v in rows.items():
        if k in ("References", "Synonym", "Types", "External links", "Common Names"):
            continue
        t = text(v)
        for sent in re.split(r"(?<=[.;])\s+", t):
            if POISON_RX.search(sent) and len(snips) < 6:
                snips.append((k + ": " + sent)[:400])
    if snips:
        rec["poison_snips"] = snips
    return rec


def main():
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    data = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [(c, s) for c, s in cards() if c not in data or data[c].get("error")]
    if limit:
        todo = todo[:limit]
    print(len(todo), "species to fetch", flush=True)
    lock = threading.Lock()
    done = [0]

    def work(item):
        cid, sci = item
        rec = fetch(cid, sci)
        time.sleep(1.0)
        with lock:
            data[cid] = rec
            done[0] += 1
            if done[0] % 50 == 0:
                OUT.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
                print(done[0], "fetched", flush=True)

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(work, todo))
    OUT.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    print("done", len(data), flush=True)


if __name__ == "__main__":
    main()
