#!/usr/bin/env python3
"""Colour check for the v8 film: frames of the final MP4 decoded by Chromium (tools/video/grab6.js, the decoder a viewer uses)
against the pixels the encoder was given at the same moment (edit8.frame(t): the browser captures through the virtual camera,
no grade). Sample points are picked automatically on flat 9x9 patches (low variance in the source, so sub-pixel motion and
compression edges are not measured), spread over the frame and over different colours; 9x9 means, CIEDE2000.

    python3 tools/video/compare8.py W FILM.mp4 OUT.jpg OUT.json
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
work, film, outj, outjson = sys.argv[1:5]
sys.argv = ['edit8', work, os.path.dirname(outj)]
sys.path.insert(0, HERE)
import edit8 as E
from compare6 import srgb_to_lab, de2000

T = {'Species page': E.R[9] + 0.5, 'Danger to humans': E.R[11], 'Range map (states)': E.R[13] + 1.4, 'Filters: Venom & poison': E.R[15] + 1.6,
     'Mark Seen': E.R[17] + 1.0, 'Snake ID Challenge': E.R[19] + 1.8, 'Sightings': E.R[21] + 1.8, 'Install page': E.R[23], 'End card': E.HIT + 2.5}
T = {k: round(v * 30) for k, v in T.items()}          # frame numbers; Chromium is asked for the middle of each frame's interval
grab = os.path.join(work, 'grab8')
subprocess.run(['node', os.path.join(HERE, 'grab6.js'), grab, film + ':' + ','.join('%.4f' % ((f + 0.5) / 30) for f in T.values())], check=True)
tag = os.path.basename(film)[:-4]


def pick(src, n=6):
    a = np.asarray(src, float); g = a.mean(2)
    pts = []
    for gy in range(60, 1020, 40):
        for gx in range(60, 1860, 40):
            p = a[gy - 4:gy + 5, gx - 4:gx + 5]
            if p.reshape(-1, 3).std(0).max() < 1.2: pts.append((gx, gy, p.reshape(-1, 3).mean(0)))
    sel = []
    for (x, y, c) in sorted(pts, key=lambda q: -np.ptp(q[2])):           # colourful first, then distinct
        if all(np.abs(c - s[2]).max() > 18 or (abs(x - s[0]) + abs(y - s[1]) > 700 and np.abs(c - s[2]).max() > 6) for s in sel): sel.append((x, y, c))
        if len(sel) == n: break
    return sel


rows, res = [], {}
for name, fno in T.items():
    t = fno / 30
    src = E.frame(t)
    vid = Image.open(os.path.join(grab, '%s@%.2f.png' % (tag, (fno + 0.5) / 30))).convert('RGB')
    v = np.asarray(vid, float)
    out = []
    for (x, y, c) in pick(src):
        vc = v[y - 4:y + 5, x - 4:x + 5].reshape(-1, 3).mean(0)
        out.append({'xy': [x, y], 'source': '#%02x%02x%02x' % tuple(int(round(q)) for q in c), 'video': '#%02x%02x%02x' % tuple(int(round(q)) for q in vc),
                    'dE00': round(de2000(srgb_to_lab(vc), srgb_to_lab(c)), 2)})
    res[name] = {'t': round(t, 3), 'points': out, 'max_dE00': max(p['dE00'] for p in out) if out else None}
    print('%-26s %.2f s  max dE00 %s  %s' % (name, t, res[name]['max_dE00'], ' '.join('%s/%s %.2f' % (p['source'], p['video'], p['dE00']) for p in out)))
    rows.append((name, t, src, vid, out))
res['overall_max_dE00'] = max(r['max_dE00'] for r in res.values() if isinstance(r, dict) and r.get('max_dE00') is not None)
json.dump(res, open(outjson, 'w'), indent=1)
# evidence sheet: source | Chromium-decoded video, with the sample points and their dE00 (first 4 rows)
try: F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 18)
except Exception: F = ImageFont.load_default()
Wd, Hd = 640, 360
S = Image.new('RGB', (2 * Wd + 30, 40 + 4 * (Hd + 40)), (16, 30, 21)); d = ImageDraw.Draw(S)
d.text((10, 10), 'Left: pixels given to the encoder (browser captures)   Right: the MP4 as Chromium decodes it   (dE00 at the marked points)', fill=(238, 246, 238), font=F)
for k, (name, t, src, vid, out) in enumerate([rows[i] for i in (0, 3, 5, 8)]):
    y = 40 + k * (Hd + 40)
    d.text((10, y), '%s, %.2f s - max dE00 %.2f' % (name, t, max(p['dE00'] for p in out)), fill=(155, 224, 124), font=F)
    for j, im in enumerate((src, vid)):
        sm = im.resize((Wd, Hd), Image.LANCZOS); dd = ImageDraw.Draw(sm)
        for p in out:
            x, yy = p['xy'][0] / 3, p['xy'][1] / 3; dd.rectangle((x - 5, yy - 5, x + 5, yy + 5), outline=(255, 64, 160), width=2)
            if j: dd.text((x + 8, yy - 8), '%.2f' % p['dE00'], fill=(255, 64, 160), font=F)
        S.paste(sm, (10 + j * (Wd + 10), y + 26))
S.save(outj, quality=82)
print('overall max dE00', res['overall_max_dE00'], '->', outj)
