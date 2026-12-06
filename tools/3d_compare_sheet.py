"""Before/after comparison sheets for the 3D snake models (v6.68).

Each sheet: the species' SnakeList reference photo (cut from the photo sprite sheets in species-photos/), then a BEFORE row
and an AFTER row of the views rendered by tools/3d_render_views.js (scene, side, top, front, head close-up).
Run: python3 tools/3d_compare_sheet.py BEFORE_DIR AFTER_DIR OUT_DIR id [id ...]
Writes OUT_DIR/<id>.jpg (about 1500 px wide, JPEG q78) and OUT_DIR/index.jpg (the scene + head views of every species).
"""
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIEWS = ["scene", "side", "top", "front", "head"]


def photo_index():
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    return json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))


def ref_photo(P, sid):
    it = P["items"].get(sid)
    if not it: return None, None
    sh, k = it[0], it[1]
    im = Image.open(os.path.join(ROOT, P["path"].replace("%d", str(sh))))
    x, y = (k % P["cols"]) * P["w"], (k // P["cols"]) * P["h"]
    return im.crop((x, y, x + P["w"], y + P["h"])).convert("RGB"), it[2]


def font(sz):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def load(d, sid, v, w, h):
    p = os.path.join(d, "%s__%s.png" % (sid, v))
    if not os.path.exists(p): return Image.new("RGB", (w, h), (90, 90, 90))
    return Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS)


def main():
    bdir, adir, out = sys.argv[1:4]
    ids = sys.argv[4:]
    os.makedirs(out, exist_ok=True)
    P = photo_index()
    names = json.load(open(os.path.join(ROOT, "species/3d/models.json")))["species"]
    tw, th = 300, 206
    f1, f2 = font(22), font(15)
    idx = []
    for sid in ids:
        ph, credit = ref_photo(P, sid)
        W = 20 + tw * 5 + 16 * 4 + 20
        pw = 420
        H = 50 + max(th * 2 + 40, 0) + 20
        sheet = Image.new("RGB", (W + pw + 16, H), (246, 244, 238))
        d = ImageDraw.Draw(sheet)
        nm = names.get(sid, {}).get("name", sid)
        d.text((20, 12), "%s  (%s)" % (nm, sid), fill=(20, 20, 20), font=f1)
        if ph:
            r = ph.resize((pw, int(pw * ph.height / ph.width)), Image.LANCZOS)
            sheet.paste(r, (20, 50)); d.text((20, 54 + r.height), "Reference photo: " + (credit or "")[:60], fill=(60, 60, 60), font=f2)
        x0 = 20 + pw + 16
        for row, (lab, dd) in enumerate([("BEFORE", bdir), ("AFTER", adir)]):
            y = 50 + row * (th + 24)
            for i, v in enumerate(VIEWS):
                sheet.paste(load(dd, sid, v, tw, th), (x0 + i * (tw + 16) - 16 * (i > 0) * 0 + 0, y))
                d.text((x0 + i * (tw + 16) + 6, y + 4), (lab + " " if i == 0 else "") + v, fill=(255, 255, 255) if v == "scene" else (30, 30, 30), font=f2)
        sheet = sheet.crop((0, 0, x0 + 5 * (tw + 16), H))
        sheet.save(os.path.join(out, sid + ".jpg"), quality=78, optimize=True)
        idx.append((sid, nm, ph))
    # index: photo | before scene | after scene | before head | after head, one row per species
    cw, ch = 220, 150
    sheet = Image.new("RGB", (cw * 5 + 60, 40 + len(idx) * (ch + 22)), (246, 244, 238))
    d = ImageDraw.Draw(sheet)
    for j, t in enumerate(["photo", "before", "after", "before head", "after head"]): d.text((10 + j * (cw + 10), 10), t, fill=(0, 0, 0), font=f2)
    for r, (sid, nm, ph) in enumerate(idx):
        y = 34 + r * (ch + 22)
        d.text((10, y), nm, fill=(0, 0, 0), font=f2)
        cells = [ph.resize((cw, ch)) if ph else Image.new("RGB", (cw, ch), (90, 90, 90)), load(bdir, sid, "scene", cw, ch), load(adir, sid, "scene", cw, ch), load(bdir, sid, "head", cw, ch), load(adir, sid, "head", cw, ch)]
        for j, c in enumerate(cells): sheet.paste(c, (10 + j * (cw + 10), y + 18))
    sheet.save(os.path.join(out, "index.jpg"), quality=75, optimize=True)


if __name__ == "__main__":
    main()
