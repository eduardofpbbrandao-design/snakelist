"""The Santa hats on the Christmas photos and next to the species names: SVG copies of the S's own hat (tools/christmas_art.py
santa_hat - the same drawing, soft light and shade, never cel shaded), each a little different, written into
tools/christmas/hats/<key>.svg with hats.json, which xmas.js reads (via tools/build-christmas.py, XM_ART.hatImgs):

  f   the file           iw  the image's width / the brim's width     ar  height / width
  ax, ay  where the middle of the brim's underside is in the image (parts of its width and height) - the point that sits
          on the head (photo-hats.json x, y), just behind the eyes, so the hat never covers the face

Run: python3 tools/christmas/make_hats.py && python3 tools/build-christmas.py
"""
import json, math, os, sys, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import christmas_art as art

OUT = os.path.join(HERE, "hats")
# the hat's outline in its own units (brim 100 wide, centred on 0, 0), with room for every variant's taller crown / drooping
# tip / bigger pompom and the fur filter's fluffy edge
BOX = (-82.0, -114.0, 60.0, 26.0)


def variant(key):
    return art.SANTA_HATS[zlib.crc32(key.encode()) % len(art.SANTA_HATS)]


def hat_svg(key, tilt=0.0, flip=False, back=-6.0, detail=True, prefix="sh"):
    sy, droop, pom, brim, size = variant(key)
    fx = -1 if flip else 1
    # the hat leans back (its tip towards the neck) a little, then turns with the head; mirrored when the snake looks left
    a = math.radians(tilt + fx * back)
    ca, sa = math.cos(a), math.sin(a)
    def tr(x, y):
        x, y = x * size * fx, y * size
        return x * ca - y * sa, x * sa + y * ca
    x0, y0, x1, y1 = BOX
    pts = [tr(x, y) for x in (x0, x1) for y in (y0, y1)]
    vx0, vy0 = min(p[0] for p in pts), min(p[1] for p in pts)
    vx1, vy1 = max(p[0] for p in pts), max(p[1] for p in pts)
    w, h = vx1 - vx0, vy1 - vy0
    foot = tr(*art.santa_hat_foot(brim))
    body = ('<g transform="rotate(%.2f) scale(%.4f %.4f)">%s</g>'
            % (tilt + fx * back, size * fx, size, art.santa_hat(prefix, sy, droop, pom, brim, detail)))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.1f %.1f %.1f %.1f" width="%d" height="%d">'
           '<defs>%s</defs>%s</svg>' % (vx0, vy0, w, h, round(w * 4), round(h * 4), art.logo_hat_defs(prefix, droop, detail), body))
    meta = {"iw": round(w / 100, 4), "ar": round(h / w, 4), "ax": round((foot[0] - vx0) / w, 4), "ay": round((foot[1] - vy0) / h, 4)}
    return svg, meta


def main():
    photos = json.load(open(os.path.join(HERE, "photo-hats.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):  # the old rendered hats go
        if f.endswith((".webp", ".png", ".svg")) or f == "hats.json":
            os.remove(os.path.join(OUT, f))
    index = {}
    for key, P in photos.items():
        if key.startswith("_"):
            continue
        facing = P.get("yaw", 0) <= -30  # a snake looking straight at you: no lean, the tip falls to the side
        svg, meta = hat_svg(key, P.get("a", 0), P.get("flip", False), 0 if facing else -6)
        f = key.replace("/", "-") + ".svg"
        open(os.path.join(OUT, f), "w", encoding="utf-8").write(svg)
        index[key] = dict(f=f, **meta)
    # the little hats by the species names (xmas.js tilts and sizes them per species; small: the soft folds, but no fur
    # displacement or cloth noise, which would only be noise at that size)
    for n in range(4):
        svg, meta = hat_svg("mini-%d" % n, 0, False, 0, detail="soft", prefix="sm")
        f = "mini-%d.svg" % n
        open(os.path.join(OUT, f), "w", encoding="utf-8").write(svg)
        index["mini/%d" % n] = dict(f=f, **meta)
    json.dump(index, open(os.path.join(OUT, "hats.json"), "w", encoding="utf-8"), indent=1)
    print(len(index), "hats")


if __name__ == "__main__":
    main()
