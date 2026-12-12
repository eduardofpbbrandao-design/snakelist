"""The Santa hats on the Christmas photos and next to the species names: the S's own hat (tools/christmas_hat.py - the
painted velvet hat, v7.02), each a little different (christmas_art.SANTA_HATS), turned to its snake's head and written
into tools/christmas/hats/<key>.webp with hats.json, which xmas.js reads (via tools/build-christmas.py, XM_ART.hatImgs):

  f   the file           iw  the image's width / the brim's width     ar  height / width
  ax, ay  where the middle of the brim's underside is in the image (parts of its width and height) - the point that sits
          on the head (photo-hats.json x, y), just behind the eyes, so the hat never covers the face

Each variant is painted once, large, and every photo's hat is turned and scaled from it (premultiplied alpha, so no dark
fringes), at about twice the size it is shown on a wide screen.

Run: python3 tools/christmas/make_hats.py && python3 tools/build-christmas.py
"""
import json, math, os, sys, zlib
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import christmas_art as art
import christmas_hat as ch

OUT = os.path.join(HERE, "hats")
MASTER_PPU = 4.5        # the painted master: pixels per hat unit (the brim is 100 units wide)
_masters = {}


def variant(key):
    return art.SANTA_HATS[zlib.crc32(key.encode()) % len(art.SANTA_HATS)]


def master(v, small=False):
    k = (tuple(v[:4]), small)
    if k not in _masters:
        _masters[k] = ch.paint(tuple(v[:4]), MASTER_PPU, 2, False, small)
    return _masters[k]


def _premul(im):
    a = np.asarray(im, np.float32) / 255.0
    a[..., :3] *= a[..., 3:4]
    return a


def _unpremul(a):
    al = a[..., 3:4]
    rgb = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.clip(np.concatenate([rgb, al], -1), 0, 1) * 255 + .5).astype(np.uint8), "RGBA")


def hat_img(key, tilt=0.0, flip=False, back=-6.0, ppu=3.0, small=False):
    sy, droop, pom, brim, size = variant(key)
    fx = -1 if flip else 1
    # the hat leans back (its tip towards the neck) a little, then turns with the head; mirrored when the snake looks left
    a = math.radians(tilt + fx * back)
    ca, sa = math.cos(a), math.sin(a)
    def tr(x, y):
        x, y = x * size * fx, y * size
        return x * ca - y * sa, x * sa + y * ca
    x0, y0, x1, y1 = ch.BOX
    pts = [tr(x, y) for x in (x0, x1) for y in (y0, y1)]
    vx0, vy0 = min(p[0] for p in pts), min(p[1] for p in pts)
    vx1, vy1 = max(p[0] for p in pts), max(p[1] for p in pts)
    w, h = vx1 - vx0, vy1 - vy0
    foot = tr(*ch.santa_hat_foot(brim))
    W, H = int(round(w * ppu)), int(round(h * ppu))
    # output pixel (u, v) -> transformed units (X, Y) -> the hat's own units (x, y) -> the master's pixels
    # X = vx0 + u / ppu; [x, y] = R(-a) [X, Y] / (size * fx, size); px = (x - x0) * M
    M = MASTER_PPU
    ss = 2                                          # turned at twice the size, then reduced: smooth edges
    k = 1.0 / (ppu * ss)
    # x = (ca * X + sa * Y) / (size * fx);  y = (-sa * X + ca * Y) / size
    A = M * ca * k / (size * fx); B = M * sa * k / (size * fx); Cc = M * ((ca * vx0 + sa * vy0) / (size * fx) - x0)
    D = -M * sa * k / size;       E = M * ca * k / size;        F = M * ((-sa * vx0 + ca * vy0) / size - y0)
    src = master((sy, droop, pom, brim), small).convert("RGBa")
    big = src.transform((W * ss, H * ss), Image.AFFINE, (A, B, Cc, D, E, F), resample=Image.BICUBIC)
    pm = np.asarray(big, np.float32) / 255.0
    pm = pm[:H * ss, :W * ss].reshape(H, ss, W, ss, 4).mean((1, 3))
    # (RGBa from PIL is premultiplied; the mean of premultiplied pixels is right)
    img = _unpremul(pm)
    meta = {"iw": round(w / 100, 4), "ar": round(h / w, 4), "ax": round((foot[0] - vx0) / w, 4), "ay": round((foot[1] - vy0) / h, 4)}
    return img, meta


def main():
    photos = json.load(open(os.path.join(HERE, "photo-hats.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):  # the old hats go
        if f.endswith((".webp", ".png", ".svg")) or f == "hats.json":
            os.remove(os.path.join(OUT, f))
    index = {}
    total = 0
    for key, P in photos.items():
        if key.startswith("_"):
            continue
        facing = P.get("yaw", 0) <= -30  # a snake looking straight at you: no lean, the tip falls to the side
        # about twice the brim's size on a 1500 px wide cover (the opening wall's tiles: about 600 px wide at most), at most
        # 4 px per unit (a 400 px brim)
        ppu = max(1.4, min(4.0, P["w"] * P.get("k", 1.1) * (600 if key.startswith("ui/") else 1500) * 2 / 100))
        img, meta = hat_img(key, P.get("a", 0), P.get("flip", False), 0 if facing else -6, ppu)
        f = key.replace("/", "-") + ".webp"
        img.save(os.path.join(OUT, f), "WEBP", quality=80, alpha_quality=90, method=6)
        total += os.path.getsize(os.path.join(OUT, f))
        index[key] = dict(f=f, **meta)
    # the little hats by the species names (xmas.js tilts and sizes them per species): painted for icon size - bolder,
    # simpler hairs
    for n in range(4):
        img, meta = hat_img("mini-%d" % n, 0, False, 0, 1.0, small=True)
        f = "mini-%d.webp" % n
        img.save(os.path.join(OUT, f), "WEBP", quality=86, alpha_quality=90, method=6)
        total += os.path.getsize(os.path.join(OUT, f))
        index["mini/%d" % n] = dict(f=f, **meta)
    json.dump(index, open(os.path.join(OUT, "hats.json"), "w", encoding="utf-8"), indent=1)
    print(len(index), "hats,", total // 1024, "KB")


if __name__ == "__main__":
    main()
