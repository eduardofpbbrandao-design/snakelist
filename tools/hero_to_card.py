#!/usr/bin/env python3
"""Give every species in the opening-photo pool the SAME photo on its card and species page (Eduardo, Nov 2026:
"if a snake's photo is in the opening, its card should show that photo").

    python3 tools/hero_to_card.py [--dry-run]

For each photo in data/hero-pool.json whose species card shows a different photo, this cuts the opening photo
(species-photos/hero/<id>-<largest width>.webp) to SnakeList's 540x360 tile around the snake's head (the pool's
`focal`), writes it into the species' own slot (species-photos/t/<sheet>-<n>.webp and the sprite p<sheet>.jpg),
and stores the opening photo's credit and source in the #photo-index of snakelist-synced.html:
    [sheet, n, "Author, LICENCE", band, "", "<source url>"]
(no iNaturalist photo id, so the species page and the app show SnakeList's own tile, which is this crop).
A pool photo that already is the card's photo (same iNaturalist photo id in its source) is left alone.
Then run python3 tools/photo_licences.py, python3 build_species.py (species pages) and python3 build-site.py.
"""
import json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "snakelist-synced.html")
TW, TH = 540, 360
# opening photos whose source is an iNaturalist observation and whose card already shows that same photo
# (compared side by side, Nov 2026) - nothing to transfer
SAME_PHOTO = {"agkistrodon-contortrix"}


def tile(path, focal):
    im = Image.open(path).convert("RGB"); w, h = im.size
    fx, fy = focal
    if w / h > TW / TH:  # wider than 3:2: keep the full height, centre the width on the head
        nw = round(h * TW / TH); x0 = min(max(0, round(fx * w - nw / 2)), w - nw)
        im = im.crop((x0, 0, x0 + nw, h))
    else:
        nh = round(w * TH / TW); y0 = min(max(0, round(fy * h - nh / 2)), h - nh)
        im = im.crop((0, y0, w, y0 + nh))
    return im.resize((TW, TH), Image.LANCZOS)


def main():
    dry = "--dry-run" in sys.argv
    pool = json.load(open(os.path.join(ROOT, "data", "hero-pool.json"), encoding="utf-8"))["photos"]
    app = open(APP, encoding="utf-8").read()
    m = re.search(r'(<script type="application/json" id="photo-index">)(.*?)(</script>)', app, re.S)
    D = json.loads(m.group(2)); items = D["items"]; sheets = {}
    for p in pool:
        sid = p["species"]; it = items.get(sid)
        if not it or "Illustration" in it[2]:
            print("SKIP %s: no photo slot" % sid); continue
        pm = re.search(r"inaturalist\.org/photos/(\d+)", p.get("source", ""))
        if pm and len(it) > 4 and it[4].split(".")[0] == pm.group(1):
            print("SAME %s: card already shows the opening photo" % sid); continue
        if sid in SAME_PHOTO:
            print("SAME %s: card already shows the opening photo (checked by eye)" % sid); continue
        if len(it) > 5 and it[5] == p["source"]:
            print("SAME %s: already transferred" % sid); continue
        src = os.path.join(ROOT, "species-photos", "hero", "%s-%d.webp" % (p["id"], max(p["widths"])))
        t = tile(src, p.get("focal") or [0.5, 0.5])
        # the card's strip (60% of the tile's height) placed over the head, as the band offset the app expects (0..0.4)
        fy = (p.get("focal") or [0.5, 0.5])[1]
        band = round(min(0.4, max(0.0, fy - 0.3)), 4)
        credit = "%s, %s" % (p["author"], p["licence"])
        old = it[2]
        items[sid] = [it[0], it[1], credit, band, "", p["source"]]
        print("HERO->CARD %s -> %d-%d  %s  (was: %s)" % (sid, it[0], it[1], credit, old))
        if dry: continue
        t.save(os.path.join(ROOT, "species-photos", "t", "%d-%d.webp" % (it[0], it[1])), "WEBP", quality=84, method=6)
        sp = sheets.get(it[0])
        if sp is None:
            sp = sheets[it[0]] = Image.open(os.path.join(ROOT, "species-photos", "p%d.jpg" % it[0])).convert("RGB")
        sp.paste(t, ((it[1] % D["cols"]) * TW, (it[1] // D["cols"]) * TH))
    if dry: return
    for s, im in sheets.items(): im.save(os.path.join(ROOT, "species-photos", "p%d.jpg" % s), "JPEG", quality=86)
    js = json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    open(APP, "w", encoding="utf-8").write(app[:m.start(2)] + js + app[m.end(2):])


if __name__ == "__main__":
    main()
