"""v7.06 (3D accuracy) evidence sheets: the species' licensed SnakeList reference photo (credit + licence printed on the
sheet), then BEFORE and AFTER rows of views rendered by tools/3d_render_acc.js.
Run: python3 tools/3d_acc_sheet.py BEFORE_DIR AFTER_DIR OUT.jpg id[:view,view,...] [id ...]
     (default views: scene,side,head,eye,q34; a missing render is shown as a grey tile)
Movement strips: python3 tools/3d_acc_sheet.py --strip DIR OUT.jpg id prefix(move|rattle) n [label]
Writes a JPEG (q 80, shrunk until it is under 400 KB).
"""
import importlib, io, os, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
cs = importlib.import_module("3d_compare_sheet")
TW, TH = 300, 250


def tile(d, sid, v):
    p = os.path.join(d, "%s__%s.png" % (sid, v))
    if not os.path.exists(p): return Image.new("RGB", (TW, TH), (90, 90, 90))
    im = Image.open(p).convert("RGB")
    # centre crop to the tile's aspect, then resize
    w, h = im.size; k = TW / TH
    if w / h > k: nw = int(h * k); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else: nh = int(w / k); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return im.resize((TW, TH), Image.LANCZOS)


def save(S, out):
    q = 80
    while True:
        b = io.BytesIO(); S.save(b, "JPEG", quality=q, optimize=True)
        if b.tell() < 400 * 1024 or q <= 45:
            if b.tell() >= 400 * 1024: S = S.resize((int(S.width * 0.85), int(S.height * 0.85)), Image.LANCZOS); continue
            open(out, "wb").write(b.getvalue()); return b.tell()
        q -= 6


def sheet(bd, ad, out, specs):
    P = cs.photo_index(); f, fs = cs.font(17), cs.font(13)
    rows = []
    for spec in specs:
        sid, _, vs = spec.partition(":"); views = vs.split(",") if vs else ["scene", "side", "head", "eye", "q34"]
        ref, cred = cs.ref_photo(P, sid)
        rows.append((sid, views, ref, cred))
    ncol = max(len(r[1]) for r in rows) + 1
    S = Image.new("RGB", (TW * ncol, len(rows) * (2 * TH + 30)), (24, 24, 24)); D = ImageDraw.Draw(S)
    for k, (sid, views, ref, cred) in enumerate(rows):
        y = k * (2 * TH + 30)
        D.text((6, y + 6), sid + "   reference photo: " + (cred or "none in the photo index"), fill=(255, 230, 120), font=f)
        if ref:
            r = ref.copy(); r.thumbnail((TW, 2 * TH)); S.paste(r, (0, y + 30 + (2 * TH - r.height) // 2))
        for j, v in enumerate(views):
            S.paste(tile(bd, sid, v), (TW * (j + 1), y + 30)); S.paste(tile(ad, sid, v), (TW * (j + 1), y + 30 + TH))
            D.text((TW * (j + 1) + 5, y + 33), "BEFORE " + v, fill=(255, 255, 255), font=fs)
            D.text((TW * (j + 1) + 5, y + 33 + TH), "AFTER " + v, fill=(140, 255, 160), font=fs)
    return save(S, out)


def strip(d, out, sid, pre, n, label):
    f = cs.font(16)
    S = Image.new("RGB", (TW * n, TH + 26), (24, 24, 24)); D = ImageDraw.Draw(S)
    D.text((6, 4), label or sid, fill=(255, 230, 120), font=f)
    for j in range(n):
        S.paste(tile(d, sid, "%s%d" % (pre, j + 1)), (TW * j, 26))
    return save(S, out)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--strip": print(strip(a[1], a[2], a[3], a[4], int(a[5]), a[6] if len(a) > 6 else ""))
    else: print(sheet(a[0], a[1], a[2], a[3:]))
