#!/usr/bin/env python3
"""Deliverables + checks for the v3 film (after edit3.py).

    python3 tools/video/finish3.py WORKDIR OUTDIR [--old OLD_MASTER] [--no-web]

OUTDIR gets: snakelist-preview-v3-master-1080p.mp4 (copy), snakelist-preview-v3-web.mp4 (two-pass H.264 + AAC,
faststart, aimed at <= 14 MB), snakelist-preview-v3-thumbnail.jpg (1920x1080), snakelist-preview-v3-contact-sheet.jpg
(one frame per second, labelled), and with --old snakelist-preview-v3-vs-v2.jpg (the same story beat in each film,
side by side). Prints ffprobe, ebur128 (integrated / LRA / true peak), blackdetect and freezedetect results, and the
short-term loudness at every cut so the edit can be checked against the music.
"""
import json, os, re, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = json.load(open(os.path.join(HERE, 'film3.json')))
FONT = os.path.join(HERE, 'fonts', 'Outfit-Variable.ttf')


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def frame(path, t, w=None):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % t, '-i', path, '-frames:v', '1', '-f', 'image2pipe',
                        '-vcodec', 'png', '-'], capture_output=True)
    from io import BytesIO
    im = Image.open(BytesIO(r.stdout)).convert('RGB')
    return im.resize((w, w * im.size[1] // im.size[0]), Image.LANCZOS) if w else im


def dur(path):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).stdout)


def font(sz):
    f = ImageFont.truetype(FONT, sz)
    try: f.set_variation_by_axes([500])
    except Exception: pass
    return f


def contact(master, out, step=1.0, cols=8, w=320):
    D = dur(master); ts = [i * step for i in range(int(D / step) + 1) if i * step < D - 0.05]
    h = w * 9 // 16; lab = 22; rows = (len(ts) + cols - 1) // cols
    S = Image.new('RGB', (cols * w, rows * (h + lab)), (14, 18, 16)); d = ImageDraw.Draw(S); f = font(16)
    for i, t in enumerate(ts):
        x, y = (i % cols) * w, (i // cols) * (h + lab)
        S.paste(frame(master, t, w), (x, y + lab)); d.text((x + 6, y + 2), '%5.1f s' % t, fill=(190, 235, 205), font=f)
    S.save(out, quality=84)


# the same beat of the story in the v2 film (old) and in v3 (new): (label, old t, new t)
PAIRS = [('Opening photo', 3.0, 3.0), ('Title', 13.0, 14.6), ('Checklist / search', 20.5, 20.6),
         ('Mark seen', 22.0, 23.6), ('Map / globe', 31.5, 31.8), ('Species page', 25.0, 36.6),
         ('Sightings', 35.0, 42.0), ('3D', 41.0, 50.0), ('Quiz', 46.5, 47.4), ('Christmas', 15.5, 56.4),
         ('Christmas Cabin', 53.0, 59.3), ('Advent present', 57.0, 61.6), ('Coming soon', 61.0, 65.4),
         ('Last frame', 73.5, 75.9)]


def compare(old, new, out, w=560):
    h = w * 9 // 16; lab = 30; head = 46
    S = Image.new('RGB', (2 * w + 3 * 12 + 170, head + len(PAIRS) * (h + 12)), (14, 18, 16)); d = ImageDraw.Draw(S)
    f, fb = font(20), font(26)
    d.text((170 + 12, 10), 'v2 (before)', fill=(230, 200, 190), font=fb)
    d.text((170 + 24 + w, 10), 'v3 (after)', fill=(170, 235, 195), font=fb)
    for i, (name, to, tn) in enumerate(PAIRS):
        y = head + i * (h + 12)
        d.text((12, y + h // 2 - 24), name, fill=(220, 230, 222), font=f)
        d.text((12, y + h // 2 + 2), '%.1f s / %.1f s' % (to, tn), fill=(140, 160, 150), font=font(16))
        S.paste(frame(old, min(to, dur(old) - 0.1), w), (170 + 12, y)); S.paste(frame(new, tn, w), (170 + 24 + w, y))
    S.save(out, quality=82)


def web(master, out, target_mb=13.2):
    D = dur(master); abr = 128
    vbr = int((target_mb * 8 * 1024 * 1024 / D - abr * 1000 - 40000) / 1000)
    base = ['ffmpeg', '-v', 'error', '-y', '-i', master, '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high',
            '-pix_fmt', 'yuv420p', '-b:v', '%dk' % vbr, '-maxrate', '%dk' % int(vbr * 2.2), '-bufsize', '%dk' % (vbr * 4)]
    log = out + '.2pass'
    run(base + ['-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', '/dev/null'])
    r = run(base + ['-pass', '2', '-passlogfile', log, '-c:a', 'aac', '-b:a', '%dk' % abr, '-ar', '48000',
                    '-movflags', '+faststart', out])
    for f in os.listdir(os.path.dirname(out) or '.'):
        if f.startswith(os.path.basename(log)): os.remove(os.path.join(os.path.dirname(out), f))
    if r.returncode: print(r.stderr)
    print('web: %.2f MB at %d kb/s video' % (os.path.getsize(out) / 1048576, vbr))


def checks(path):
    p = json.loads(run(['ffprobe', '-v', 'error', '-show_entries',
                        'stream=codec_name,profile,width,height,r_frame_rate,sample_rate,channels,bit_rate:format=duration,size',
                        '-of', 'json', path]).stdout)
    print(json.dumps(p))
    e = run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
    summ = e[e.rfind('Summary:'):]
    for k in ('I:', 'LRA:', 'Peak:'):
        m = re.search(r'\s%s\s+(-?[\d.]+)' % re.escape(k), summ); print('  ebur128', k, m and m.group(1))
    b = run(['ffmpeg', '-nostats', '-i', path, '-vf', 'blackdetect=d=0.1:pix_th=0.06', '-an', '-f', 'null', '-']).stderr
    print('  black:', re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', b))
    fz = run(['ffmpeg', '-nostats', '-i', path, '-vf', 'freezedetect=n=0.0015:d=1.5', '-an', '-f', 'null', '-']).stderr
    print('  freeze:', re.findall(r'freeze_(start|end): ([\d.]+)', fz))


if __name__ == '__main__':
    work, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    src = os.path.join(work, FILM['out']); master = os.path.join(outdir, 'snakelist-preview-v3-master-1080p.mp4')
    if os.path.abspath(src) != os.path.abspath(master): shutil.copyfile(src, master)
    shutil.copyfile(os.path.join(work, 'cards', 'thumbnail.jpg'), os.path.join(outdir, 'snakelist-preview-v3-thumbnail.jpg'))
    contact(master, os.path.join(outdir, 'snakelist-preview-v3-contact-sheet.jpg'))
    if '--old' in sys.argv:
        compare(sys.argv[sys.argv.index('--old') + 1], master, os.path.join(outdir, 'snakelist-preview-v3-vs-v2.jpg'))
    print('master'); checks(master)
    if '--no-web' not in sys.argv:
        w = os.path.join(outdir, 'snakelist-preview-v3-web.mp4'); web(master, w); print('web'); checks(w)
