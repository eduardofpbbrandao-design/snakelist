#!/usr/bin/env python3
"""Deliverables + checks for the v5 film (after edit5.py). Re-uses the v3/v4 helpers (finish3.py, finish4.py).

    python3 tools/video/finish5.py WORKDIR OUTDIR [--old V1_PREVIEW]

OUTDIR gets: snakelist-preview-v5-master-1080p.mp4 (copy), snakelist-preview-v5-web.mp4 (two-pass H.264 + AAC,
faststart, <= 14 MB), snakelist-preview-v5-app720.mp4 (1280x720 for the in-app preview, <= 11.5 MB),
snakelist-preview-v5-thumbnail.jpg (1920x1080), snakelist-preview-v5-contact-sheet.jpg (a frame every 0.5 s),
and with --old snakelist-preview-v5-vs-v1.jpg (the same story beat in each film, side by side). Prints ffprobe,
ebur128 (integrated / LRA / true peak), blackdetect and freezedetect for each file.
"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw
import finish3 as F3
from finish4 import encode
from finish3 import run, frame, dur, font, contact, checks

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = json.load(open(os.path.join(HERE, 'film5.json')))

# the same beat of the story in v1 (old, the preview Eduardo reviewed) and v5 (new): (label, v1 t, v5 t)
PAIRS = [('Opening photo', 3.0, 3.0), ('Title', 13.0, 12.5), ('Checklist / Mark Seen', 20.5, 19.6), ('Species page', 25.0, 23.5),
         ('Map', 28.0, 27.0), ('Globe', 31.0, 33.0), ('Sightings', 36.0, 45.0), ('Sightings map', 37.5, 52.5),
         ('3D', 41.0, 60.5), ('Quiz', 46.0, 57.0), ('Christmas Cabin', 53.0, 65.0), ('Cabin inside', 54.5, 68.5),
         ('Advent reward', 56.5, 72.4), ('What is next', 61.0, 76.5), ('End card', 66.0, 81.5), ('Credits', 71.0, 86.0)]


def compare(old, new, out, w=560):
    h = w * 9 // 16; head = 46
    S = Image.new('RGB', (2 * w + 3 * 12 + 230, head + len(PAIRS) * (h + 12)), (14, 18, 16)); d = ImageDraw.Draw(S)
    f, fb = font(20), font(26)
    d.text((230 + 12, 10), 'v1 (the preview Eduardo reviewed)', fill=(230, 200, 190), font=fb)
    d.text((230 + 24 + w, 10), 'v5 (after)', fill=(170, 235, 195), font=fb)
    for i, (name, to, tn) in enumerate(PAIRS):
        y = head + i * (h + 12)
        words = name.split(' / ')
        for j, wd in enumerate(words): d.text((12, y + h // 2 - 30 + j * 24), wd, fill=(220, 230, 222), font=f)
        d.text((12, y + h // 2 + 22), '%.1f s / %.1f s' % (to, tn), fill=(140, 160, 150), font=font(16))
        S.paste(frame(old, min(to, dur(old) - 0.1), w), (230 + 12, y)); S.paste(frame(new, tn, w), (230 + 24 + w, y))
    S.save(out, quality=82)


if __name__ == '__main__':
    work, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    src = os.path.join(work, FILM['out']); master = os.path.join(outdir, FILM['out'])
    if os.path.abspath(src) != os.path.abspath(master): shutil.copyfile(src, master)
    shutil.copyfile(os.path.join(work, 'cards', 'thumbnail.jpg'), os.path.join(outdir, 'snakelist-preview-v5-thumbnail.jpg'))
    contact(master, os.path.join(outdir, 'snakelist-preview-v5-contact-sheet.jpg'), step=0.5, cols=10, w=256)
    if '--old' in sys.argv:
        compare(sys.argv[sys.argv.index('--old') + 1], master, os.path.join(outdir, 'snakelist-preview-v5-vs-v1.jpg'))
    print('master'); checks(master)
    w = os.path.join(outdir, 'snakelist-preview-v5-web.mp4'); encode(master, w, 13.4); print('web'); checks(w)
    a = os.path.join(outdir, 'snakelist-preview-v5-app720.mp4'); encode(master, a, 10.9, scale='1280:720', abr=128); print('app720'); checks(a)
