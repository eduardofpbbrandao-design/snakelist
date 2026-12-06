"""Turns the Cabin render (tools/cabin3d/render.js) into the page's pictures and layout.

    node tools/cabin3d/render.js /tmp/cabin-render
    python3 tools/cabin3d/pack.py /tmp/cabin-render [--preview out.jpg]

Writes into tools/christmas/ (tools/build-christmas.py copies them into christmas/):
  xmas-cabin.webp        the room, 2000 x 1250 (shown at 1600 x 1000 units)
  xmas-cabin-gifts.webp  every present spot wrapped and opened, packed together (each with its own shadow)
  xmas-cabin-glow.webp   the soft hover glows of the tree, the fireplace and the Advent board, packed together
  cabin-layout.json      where everything is, in 1600 x 1000 units (read by build-christmas.py into XM_ART.cabin)
"""
import sys, os, json
from PIL import Image, ImageFilter, ImageChops, ImageDraw

SRC = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(os.path.dirname(HERE), "christmas")
U = 1600.0            # layout units across
OUTW = 2000           # the room picture's width in pixels

raw = json.load(open(os.path.join(SRC, "raw.json")))
room = Image.open(os.path.join(SRC, "room.png")).convert("RGB")
RW, RH = room.size
k_out = OUTW / RW                     # render px -> output px
k_u = U / RW                          # render px -> layout units

# ---- the room: a gentle bloom on the brightest lights and a soft vignette ----
def grade(im):
    hi = im.point(lambda v: max(0, v - 200) * 4).filter(ImageFilter.GaussianBlur(RW / 180))
    im = ImageChops.add(im, hi.point(lambda v: v * .55))
    w, h = im.size
    vg = Image.new("L", (w, h), 0); d = ImageDraw.Draw(vg)
    d.ellipse((-w * .18, -h * .25, w * 1.18, h * 1.22), fill=255)
    vg = vg.filter(ImageFilter.GaussianBlur(w / 9))
    dark = Image.new("RGB", (w, h), (14, 7, 3))
    return Image.composite(im, Image.blend(dark, im, .42), vg)
room = grade(room).resize((OUTW, int(RH * k_out)), Image.LANCZOS)
room.save(os.path.join(DEST, "xmas-cabin.webp"), "WEBP", quality=80, method=6)

# ---- shelf packing ----
def pack(items, width):
    x = y = rowh = 0; out = []
    for key, im in items:
        if x + im.width > width: x = 0; y += rowh + 2; rowh = 0
        out.append((key, im, x, y)); x += im.width + 2; rowh = max(rowh, im.height)
    H = y + rowh
    atlas = Image.new("RGBA", (width, H), (0, 0, 0, 0))
    for key, im, ax, ay in out: atlas.paste(im, (ax, ay))
    return atlas, {key: (ax, ay, im.width, im.height) for key, im, ax, ay in out}

# ---- the presents ----
gifts = []
for g in raw["gifts"]:
    for st in ("w", "o"):
        im = Image.open(os.path.join(SRC, "gift-%d-%s.png" % (g["i"], st))).convert("RGBA")
        a = im.getchannel("A").point(lambda v: 255 if v > 6 else 0)
        bb = a.getbbox()
        c = im.crop(bb)
        c = c.resize((max(1, round(c.width * k_out)), max(1, round(c.height * k_out))), Image.LANCZOS)
        gifts.append(((g["i"], st), c, bb))
atlas, pos = pack([(k, c) for k, c, bb in gifts], 1400)
atlas.save(os.path.join(DEST, "xmas-cabin-gifts.webp"), "WEBP", quality=86, method=6)
G = []
for g in raw["gifts"]:
    e = {"i": g["i"], "hero": g["hero"], "top": g["top"], "foot": g["foot"], "depth": g["depth"]}
    for k, c, bb in gifts:
        if k[0] != g["i"]: continue
        e[k[1]] = {"a": pos[k], "r": [round(bb[0] * k_u, 1), round(bb[1] * k_u, 1), round((bb[2] - bb[0]) * k_u, 1), round((bb[3] - bb[1]) * k_u, 1)]}
    G.append(e)

# ---- hover glows + touch areas from the masks ----
glows, hits = [], {}
mant = raw["mantel"]
for name in ("tree", "fire", "advent"):
    m = Image.open(os.path.join(SRC, "mask-%s.png" % name)).convert("L").point(lambda v: 255 if v > 100 else 0)
    if name == "fire":       # the fireplace's touch area: the mantel and everything below it (not the chimney above)
        cut = int((mant[1] - 40) / k_u); ImageDraw.Draw(m).rectangle((0, 0, RW, cut), fill=0)
    bb = m.getbbox()
    # the touch area: the outline, row by row (left and right edges every 12 units)
    step = max(1, int(12 / k_u)); L, R = [], []
    for y in range(bb[1], bb[3], step):
        row = m.crop((0, y, RW, y + 1)).getbbox()
        if row: L.append((round(row[0] * k_u, 1), round(y * k_u, 1))); R.append((round(row[2] * k_u, 1), round(y * k_u, 1)))
    hits[name] = L + R[::-1]
    # the glow: a soft warm halo the shape of the object (just around its outline; almost nothing on the thing itself)
    pad = int(RW / 40)
    sm = m.crop((bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad)).resize((max(1, (bb[2] - bb[0] + 2 * pad) // 4), max(1, (bb[3] - bb[1] + 2 * pad) // 4)), Image.BILINEAR)
    bl = sm.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(RW / 4 / 120))
    solid = sm.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1))   # the outline, closed (no holes between the branches)
    alpha = ImageChops.subtract(bl.point(lambda v: min(255, v * 1.45)), solid)
    if name == "fire":       # (cut off at the top - fade it out there instead of a straight edge)
        fh = pad // 2 + 1; fade = Image.linear_gradient("L").resize((alpha.width, fh)); top = Image.new("L", alpha.size, 255)
        top.paste(0, (0, 0, alpha.width, pad // 4)); top.paste(fade, (0, pad // 4))
        alpha = ImageChops.multiply(alpha, top)
    glow = Image.new("RGBA", sm.size, (255, 206, 128, 0)); glow.putalpha(alpha)
    glows.append((name, glow, [round((bb[0] - pad) * k_u, 1), round((bb[1] - pad) * k_u, 1), round((bb[2] - bb[0] + 2 * pad) * k_u, 1), round((bb[3] - bb[1] + 2 * pad) * k_u, 1)]))
gatlas, gpos = pack([(n, g) for n, g, r in glows], 900)
gatlas.save(os.path.join(DEST, "xmas-cabin-glow.webp"), "WEBP", quality=80, method=6)

# ---- parts of the room in another version: the window by day, the two other kinds of stockings ----
extras, epos = [], {}
for name, box in (("day", raw["win"]), ("stock-knit", raw["stock"]), ("stock-flake", raw["stock"])):
    f = os.path.join(SRC, "var-%s.png" % name)
    if not os.path.exists(f): continue
    im = grade(Image.open(f).convert("RGB")).resize((OUTW, int(RH * k_out)), Image.LANCZOS)
    s = OUTW / U; pad = 6
    bb = (int(box[0] * s) - pad, int(box[1] * s) - pad, int(box[2] * s) + pad, int(box[3] * s) + pad)
    extras.append((name, im.crop(bb).convert("RGBA"), [round(bb[0] / s, 1), round(bb[1] / s, 1), round((bb[2] - bb[0]) / s, 1), round((bb[3] - bb[1]) / s, 1)]))
eatlas, eapos = pack([(n, c) for n, c, r in extras], 800)
eatlas.convert("RGB").save(os.path.join(DEST, "xmas-cabin-extra.webp"), "WEBP", quality=82, method=6)

lay = {
    "extra_atlas": list(eatlas.size), "extras": {n: {"a": eapos[n], "r": r} for n, c, r in extras},
    "size": [1600, 1000], "pic": [OUTW, room.height], "gifts_atlas": list(atlas.size), "glow_atlas": list(gatlas.size),
    "tree": raw["tree"], "stock": raw["stock"], "spots": raw["spots"], "garland": raw["garland"], "fire": raw["fire"], "win": raw["win"], "mantel": raw["mantel"],
    "gifts": G, "hits": hits, "glows": {n: {"a": gpos[n], "r": r} for n, g, r in glows}, "scale": k_out / k_u,
}
json.dump(lay, open(os.path.join(DEST, "cabin-layout.json"), "w"), separators=(",", ":"))

# ---- a preview: the room with every present wrapped (today's one in front) ----
if "--preview" in sys.argv:
    out = sys.argv[sys.argv.index("--preview") + 1]
    pv = room.copy().convert("RGBA"); s = OUTW / U
    for e in sorted(G, key=lambda e: -e["depth"]):
        st = "o" if e["i"] % 3 == 1 else "w"
        ax, ay, aw, ah = e[st]["a"]; r = e[st]["r"]
        pv.alpha_composite(atlas.crop((ax, ay, ax + aw, ay + ah)), (round(r[0] * s), round(r[1] * s)))
    pv.convert("RGB").save(out, quality=85)
print("room", room.size, "gifts atlas", atlas.size, "glow atlas", gatlas.size)
for f in ("xmas-cabin.webp", "xmas-cabin-gifts.webp", "xmas-cabin-glow.webp", "xmas-cabin-extra.webp", "cabin-layout.json"):
    print(f, os.path.getsize(os.path.join(DEST, f)))
