#!/usr/bin/env python3
"""Side-by-side colour checks: a frame of a preview (as Chromium decodes it, tools/video/grab6.js) next to the real website
(a browser screenshot of the same element), with sampled swatches, hex values and CIEDE2000 colour differences.

    python3 tools/video/compare6.py SPEC.json OUT.jpg
SPEC: {"title": "...", "rows": [{"label": "...", "video": "a.png", "site": "b.png",
        "vcrop": [x, y, w, h] | null, "scrop": [...] | null,           (the same element in both, any size; shown at one height)
        "points": [["name", [vx, vy], [sx, sy]], ...]}]}               (points in each image's own pixels, 9x9 mean)
Prints a table and writes OUT.jpg and OUT.json (all numbers)."""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def srgb_to_lab(rgb):
    c = np.asarray(rgb, float) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = M @ c / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


def de2000(l1, l2):
    L1, a1, b1 = l1; L2, a2, b2 = l2
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2); Cb = (C1 + C2) / 2
    G = 0.5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360; h2p = math.degrees(math.atan2(b2, a2p)) % 360
    dLp, dCp = L2 - L1, C2p - C1p
    dh = h2p - h1p
    if C1p * C2p == 0: dh = 0
    elif dh > 180: dh -= 360
    elif dh < -180: dh += 360
    dHp = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dh / 2))
    Lbp, Cbp = (L1 + L2) / 2, (C1p + C2p) / 2
    if C1p * C2p == 0: hbp = h1p + h2p
    elif abs(h1p - h2p) > 180: hbp = (h1p + h2p + 360) / 2 if h1p + h2p < 360 else (h1p + h2p - 360) / 2
    else: hbp = (h1p + h2p) / 2
    T = 1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp)) + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63))
    dth = 30 * math.exp(-((hbp - 275) / 25) ** 2)
    Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
    Sl = 1 + 0.015 * (Lbp - 50) ** 2 / math.sqrt(20 + (Lbp - 50) ** 2); Sc = 1 + 0.045 * Cbp; Sh = 1 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2 * dth)) * Rc
    return math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))


def sample(im, xy, r=4):
    a = np.asarray(im.convert('RGB'), float)
    x, y = int(xy[0]), int(xy[1])
    return a[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1].reshape(-1, 3).mean(0)


def hexc(c): return '#%02x%02x%02x' % tuple(int(round(v)) for v in c)


def main():
    spec = json.load(open(sys.argv[1])); outp = sys.argv[2]
    try:
        F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 22); Fs = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 18)
        Fm = ImageFont.truetype('/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf', 17)
    except Exception:
        F = Fs = Fm = ImageFont.load_default()
    RH, PW = 450, 800     # row picture height, panel width (two panels per row) + swatch column
    rows = spec['rows']; results = []
    SW = 560
    canvas = Image.new('RGB', (2 * PW + SW + 60, 70 + len(rows) * (RH + 70)), (16, 30, 21)); d = ImageDraw.Draw(canvas)
    d.text((20, 18), spec['title'], fill=(238, 246, 238), font=F)
    y = 70
    for r in rows:
        v = Image.open(r['video']).convert('RGB'); s = Image.open(r['site']).convert('RGB')
        vc = r.get('vcrop'); sc = r.get('scrop')
        vv = v.crop((vc[0], vc[1], vc[0] + vc[2], vc[1] + vc[3])) if vc else v
        ss = s.crop((sc[0], sc[1], sc[0] + sc[2], sc[1] + sc[3])) if sc else s
        def fitp(im):
            k = min(PW / im.width, RH / im.height); return im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS), k
        vp, kv = fitp(vv); sp, ks = fitp(ss)
        d.text((20, y), r['label'], fill=(155, 224, 124), font=F)
        d.text((20, y + 28), 'NEW VIDEO (decoded by Chromium)', fill=(168, 201, 180), font=Fm)
        d.text((PW + 40, y + 28), 'ACTUAL SNAKELIST WEBSITE (browser screenshot)', fill=(168, 201, 180), font=Fm)
        canvas.paste(vp, (20, y + 52)); canvas.paste(sp, (PW + 40, y + 52))
        rr = []
        for k, (name, pv, ps) in enumerate(r.get('points', [])):
            cv, cs = sample(v, pv), sample(s, ps)
            de = de2000(srgb_to_lab(cv), srgb_to_lab(cs))
            rr.append({'name': name, 'video': hexc(cv), 'site': hexc(cs), 'dE2000': round(de, 2)})
            # mark the sample points
            for (px, py), (ox, oy, kk, crop) in (((pv[0], pv[1]), (20, y + 52, kv, vc)), ((ps[0], ps[1]), (PW + 40, y + 52, ks, sc))):
                cx = ox + (px - (crop[0] if crop else 0)) * kk; cy = oy + (py - (crop[1] if crop else 0)) * kk
                d.ellipse((cx - 9, cy - 9, cx + 9, cy + 9), outline=(255, 255, 255), width=2); d.text((cx + 11, cy - 11), str(k + 1), fill=(255, 255, 255), font=Fs)
            sx = 2 * PW + 60; sy = y + 52 + k * 50
            d.rectangle((sx, sy, sx + 44, sy + 40), fill=tuple(int(round(c)) for c in cv)); d.rectangle((sx + 48, sy, sx + 92, sy + 40), fill=tuple(int(round(c)) for c in cs))
            col = (155, 224, 124) if de <= 3 else (240, 165, 138)
            d.text((sx + 100, sy + 1), '%d %s' % (k + 1, name), fill=(238, 246, 238), font=Fs)
            d.text((sx + 100, sy + 21), '%s vs %s  dE00 %.2f' % (hexc(cv), hexc(cs), de), fill=col, font=Fm)
        results.append({'label': r['label'], 'samples': rr})
        y += RH + 70
    canvas.save(outp, quality=84)
    json.dump({'title': spec['title'], 'rows': results}, open(outp.rsplit('.', 1)[0] + '.json', 'w'), indent=1)
    for r in results:
        print(r['label'])
        for s in r['samples']: print('   %-34s video %s  site %s  dE00 %5.2f' % (s['name'], s['video'], s['site'], s['dE2000']))


if __name__ == '__main__':
    main()
