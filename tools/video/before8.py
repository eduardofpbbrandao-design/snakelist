#!/usr/bin/env python3
"""Side-by-side "17 s preview (v7) | full film draft (v8)" at matching moments (Eduardo's list: the checklist framing, the
opening, the logo end card).   python3 tools/video/before8.py V7.mp4 V8.mp4 W OUT.jpg"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

v7, v8, work, outp = sys.argv[1:5]
B = json.load(open(os.path.join(work, 'audio', 'beats.json'))); R, HIT = B['bars_video'], B['final_hit_video']


def grab(film, t, size=(800, 450)):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, 'f.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % t, '-i', film, '-frames:v', '1', f], check=True)
        return Image.open(f).convert('RGB').resize(size, Image.LANCZOS)


PAIRS = [('Checklist / Mark Seen', 12.4, R[17] + 0.8, 'v7: the whole 1280 px window, small type', 'v8: framed on the result cards, type ~1.6x larger'),
         ('Checklist filters', 11.5, R[15] + 1.4, 'v7: no filter shot', 'v8: Venom & poison (design B) opened, Venomous clicked'),
         ('Opening', 1.5, 1.5, 'v7: Common Bamboo Viper', 'v8: same photo, now from the 1967 px original'),
         ('Logo end card', 16.6, HIT + 2.6, 'v7: logo, tagline, address; still for 2.2 s', 'v8: same logo + credits; slow continuous push, no still frame')]
try:
    F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 24); Fs = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 19)
except Exception:
    F = Fs = ImageFont.load_default()
Wd, Hd = 800, 450
S = Image.new('RGB', (2 * Wd + 60, 70 + len(PAIRS) * (Hd + 74)), (16, 30, 21)); d = ImageDraw.Draw(S)
d.text((20, 20), '17 s preview v7 (left)  vs  full film draft v8 (right)', fill=(238, 246, 238), font=F)
y = 70
for (lab, t7, t8, c7, c8) in PAIRS:
    d.text((20, y), '%s  -  v7 %.1f s  |  v8 %.1f s' % (lab, t7, t8), fill=(155, 224, 124), font=F)
    d.text((20, y + 30), c7, fill=(168, 201, 180), font=Fs); d.text((Wd + 40, y + 30), c8, fill=(168, 201, 180), font=Fs)
    S.paste(grab(v7, t7), (20, y + 58)); S.paste(grab(v8, t8), (Wd + 40, y + 58))
    y += Hd + 74
S.save(outp, quality=80); print('wrote', outp)
