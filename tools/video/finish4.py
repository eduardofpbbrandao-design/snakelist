#!/usr/bin/env python3
"""Deliverables + checks for the v4 film (after edit4.py). Re-uses the v3 helpers (finish3.py).

    python3 tools/video/finish4.py WORKDIR OUTDIR [--old V3_MASTER]

OUTDIR gets: snakelist-preview-v4-master-1080p.mp4 (copy), snakelist-preview-v4-web.mp4 (two-pass H.264 + AAC,
faststart, <= 14 MB), snakelist-preview-v4-app720.mp4 (1280x720 for the in-app preview, <= 11.5 MB),
snakelist-preview-v4-thumbnail.jpg (1920x1080), snakelist-preview-v4-contact-sheet.jpg (a frame every 0.5 s),
and with --old snakelist-preview-v4-vs-v3.jpg (the same story beat in each film, side by side). Prints ffprobe,
ebur128 (integrated / LRA / true peak), blackdetect and freezedetect for each file.
"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw
import finish3 as F3
from finish3 import run, frame, dur, font, contact, checks

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = json.load(open(os.path.join(HERE, 'film4.json')))

# the same beat of the story in v3 (old) and v4 (new): (label, v3 t, v4 t)
PAIRS = [('Opening photo', 3.0, 1.8), ('Title', 14.6, 13.6), ('Search', 18.5, 17.0), ('Mark seen', 23.6, 19.1),
         ('Species page', 36.6, 22.0), ('Range map', 27.5, 26.5), ('Globe', 31.8, 30.0), ('Sighting', 42.0, 33.6),
         ('Quiz', 47.4, 36.0), ('3D', 50.0, 39.0), ('3D close', 54.0, 43.0), ('Checklist', 20.0, 46.0),
         ('Christmas Cabin (v3) / last photo (v4)', 59.3, 49.5), ('End card', 70.0, 54.5)]


def compare(old, new, out, w=560):
    h = w * 9 // 16; head = 46
    S = Image.new('RGB', (2 * w + 3 * 12 + 230, head + len(PAIRS) * (h + 12)), (14, 18, 16)); d = ImageDraw.Draw(S)
    f, fb = font(20), font(26)
    d.text((230 + 12, 10), 'v3 (before)', fill=(230, 200, 190), font=fb)
    d.text((230 + 24 + w, 10), 'v4 (after)', fill=(170, 235, 195), font=fb)
    for i, (name, to, tn) in enumerate(PAIRS):
        y = head + i * (h + 12)
        words = name.split(' / ')
        for j, wd in enumerate(words): d.text((12, y + h // 2 - 30 + j * 24), wd, fill=(220, 230, 222), font=f)
        d.text((12, y + h // 2 + 22), '%.1f s / %.1f s' % (to, tn), fill=(140, 160, 150), font=font(16))
        S.paste(frame(old, min(to, dur(old) - 0.1), w), (230 + 12, y)); S.paste(frame(new, tn, w), (230 + 24 + w, y))
    S.save(out, quality=82)


def encode(master, out, target_mb, scale=None, abr=128):
    """two-pass H.264 High + AAC, faststart, aimed under target_mb (10^6 bytes)"""
    D = dur(master)
    vbr = int((target_mb * 8e6 / D - abr * 1000 - 30000) / 1000)
    vf = ['-vf', 'scale=%s:flags=lanczos' % scale] if scale else []
    base = ['ffmpeg', '-v', 'error', '-y', '-i', master] + vf + ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high',
            '-pix_fmt', 'yuv420p', '-b:v', '%dk' % vbr, '-maxrate', '%dk' % int(vbr * 2.2), '-bufsize', '%dk' % (vbr * 4)]
    log = out + '.2pass'
    run(base + ['-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', '/dev/null'])
    r = run(base + ['-pass', '2', '-passlogfile', log, '-c:a', 'aac', '-b:a', '%dk' % abr, '-ar', '48000', '-movflags', '+faststart', out])
    for fn in os.listdir(os.path.dirname(out) or '.'):
        if fn.startswith(os.path.basename(log)): os.remove(os.path.join(os.path.dirname(out), fn))
    if r.returncode: print(r.stderr)
    print('%s: %.2f MB at %d kb/s video' % (os.path.basename(out), os.path.getsize(out) / 1e6, vbr))


if __name__ == '__main__':
    work, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    src = os.path.join(work, FILM['out']); master = os.path.join(outdir, FILM['out'])
    if os.path.abspath(src) != os.path.abspath(master): shutil.copyfile(src, master)
    shutil.copyfile(os.path.join(work, 'cards', 'thumbnail.jpg'), os.path.join(outdir, 'snakelist-preview-v4-thumbnail.jpg'))
    contact(master, os.path.join(outdir, 'snakelist-preview-v4-contact-sheet.jpg'), step=0.5, cols=10, w=256)
    if '--old' in sys.argv:
        compare(sys.argv[sys.argv.index('--old') + 1], master, os.path.join(outdir, 'snakelist-preview-v4-vs-v3.jpg'))
    print('master'); checks(master)
    w = os.path.join(outdir, 'snakelist-preview-v4-web.mp4'); encode(master, w, 13.4); print('web'); checks(w)
    a = os.path.join(outdir, 'snakelist-preview-v4-app720.mp4'); encode(master, a, 11.0, scale='1280:720', abr=112); print('app720'); checks(a)
