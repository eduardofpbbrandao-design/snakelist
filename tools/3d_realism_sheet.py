"""Before/after sheets for the p18 3D realism pass (docs/evidence/realism3d-p18/).

Like tools/3d_compare_sheet.py (reference photo, a BEFORE row and an AFTER row of the five views rendered by
tools/3d_render_views.js), plus: the reference photo also comes from the photo index's hidden list (CC BY-SA photos the app
does not show; credited on the sheet), and an overview sheet with one row per species (photo | before | after scene | before |
after close-up view chosen per species).
Run: python3 tools/3d_realism_sheet.py BEFORE_DIR AFTER_DIR OUT_DIR id[:closeview] [id[:closeview] ...]
"""
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIEWS = ["scene", "side", "top", "front", "head"]


def font(sz):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def ref_photo(P, sid):
    it = P["items"].get(sid) or P.get("hidden", {}).get(sid)
    if not it: return None, None
    im = Image.open(os.path.join(ROOT, P["path"].replace("%d", str(it[0]))))
    x, y = (it[1] % P["cols"]) * P["w"], (it[1] // P["cols"]) * P["h"]
    return im.crop((x, y, x + P["w"], y + P["h"])).convert("RGB"), it[2]


def load(d, sid, v, w, h):
    p = os.path.join(d, "%s__%s.png" % (sid, v))
    if not os.path.exists(p): return Image.new("RGB", (w, h), (90, 90, 90))
    return Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS)


def main():
    bdir, adir, out = sys.argv[1:4]
    specs = [a.split(":") for a in sys.argv[4:]]
    os.makedirs(out, exist_ok=True)
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    P = json.loads(re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S).group(1))
    names = json.load(open(os.path.join(ROOT, "species/3d/models.json")))["species"]
    f1, f2 = font(22), font(15)
    tw, th, pw = 300, 169, 360
    rows = []
    for n, sp in enumerate(specs, 1):
        sid, close = sp[0], (sp[1] if len(sp) > 1 else "head")
        ph, credit = ref_photo(P, sid)
        nm = names.get(sid, {}).get("name", sid)
        W, H = 20 + pw + 16 + 5 * (tw + 12) + 8, 50 + 2 * (th + 26) + 34
        sheet = Image.new("RGB", (W, H), (246, 244, 238)); d = ImageDraw.Draw(sheet)
        d.text((20, 12), "%s  (%s)" % (nm, sid), fill=(20, 20, 20), font=f1)
        if ph:
            r = ph.resize((pw, int(pw * ph.height / ph.width)), Image.LANCZOS); sheet.paste(r, (20, 50))
            d.text((20, 56 + r.height), "Reference photo:", fill=(60, 60, 60), font=f2)
            d.text((20, 76 + r.height), (credit or "")[:44], fill=(60, 60, 60), font=f2)
        x0 = 20 + pw + 16
        for row, (lab, dd) in enumerate([("BEFORE", bdir), ("AFTER", adir)]):
            y = 50 + row * (th + 26)
            for i, v in enumerate(VIEWS):
                sheet.paste(load(dd, sid, v, tw, th), (x0 + i * (tw + 12), y))
                d.text((x0 + i * (tw + 12) + 6, y + 4), (lab + " " if i == 0 else "") + v, fill=(255, 255, 255) if v == "scene" else (30, 30, 30), font=f2)
        sheet.save(os.path.join(out, "%02d-%s.jpg" % (n, sid)), quality=80, optimize=True)
        rows.append((sid, nm, ph, close))
    # overview: photo | before scene | after scene | before close | after close
    cw, ch = 260, 146
    sheet = Image.new("RGB", (10 + 5 * (cw + 10), 40 + len(rows) * (ch + 24)), (246, 244, 238)); d = ImageDraw.Draw(sheet)
    for j, t in enumerate(["reference photo", "BEFORE (scene)", "AFTER (scene)", "BEFORE (close view)", "AFTER (close view)"]): d.text((10 + j * (cw + 10), 12), t, fill=(0, 0, 0), font=f2)
    for r, (sid, nm, ph, close) in enumerate(rows):
        y = 36 + r * (ch + 24); d.text((10, y), nm + "  - close view: " + close, fill=(0, 0, 0), font=f2)
        cells = [ph.resize((cw, ch)) if ph else Image.new("RGB", (cw, ch), (90, 90, 90)), load(bdir, sid, "scene", cw, ch), load(adir, sid, "scene", cw, ch), load(bdir, sid, close, cw, ch), load(adir, sid, close, cw, ch)]
        for j, c in enumerate(cells): sheet.paste(c, (10 + j * (cw + 10), y + 20))
    sheet.save(os.path.join(out, "00-overview.jpg"), quality=58, optimize=True)


if __name__ == "__main__":
    main()
