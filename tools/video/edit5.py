#!/usr/bin/env python3
"""Edits the SnakeList launch film v5 from tools/video/film5.json (the v4 engine: edit4.py windows + edit3.py photos
and typography, unchanged).

    python3 tools/video/edit5.py WORKDIR [--from S --to S] [--jobs 3] [--draft] [--no-audio] [--still T]

WORKDIR (scratch, never the repo): frames/<clip>/00000.jpg (capture/film5.js), cards/*.png (cards5.js),
audio/mix.wav (mix5.py). Output: WORKDIR/<out>, 1920x1080, 30 fps, H.264 High + AAC 48 kHz, faststart.
New in v5: a shot can 'push' through a cut ("in": {"type": "zoom", "d": s}: the new shot starts 6 % larger and
settles while it dissolves in - used where one screen leads into the next, e.g. "See more info" -> the species page).
"""
import json, os, subprocess, sys
from multiprocessing import Pool
from PIL import Image
import edit3 as E
import edit4 as E4

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = E.W, E.H, E.FPS
TL = json.load(open(os.path.join(HERE, 'film5.json')))
ease_io, ease_out, clamp = E.ease_io, E.ease_out, E.clamp


def zoom(img, z):
    if abs(z - 1) < 1e-4: return img
    return img.resize((W, H), Image.BICUBIC, box=(W / 2 - W / 2 / z, H / 2 - H / 2 / z, W / 2 + W / 2 / z, H / 2 + H / 2 / z))


def frame_at(t):
    shots = sorted([s for s in TL['shots'] if s['t0'] - 1e-6 <= t < s['t1']], key=lambda s: s['t0'])
    if not shots: return Image.new('RGBA', (W, H), (0, 0, 0, 255))
    out = E4.render_shot(shots[0], t)
    for s in shots[1:]:
        tr = s.get('in', {'type': 'dissolve', 'd': 0.5})
        u = (t - s['t0']) / tr.get('d', 0.5)
        a = 1.0 if tr.get('type') == 'cut' else ease_io(u)
        nxt = E4.render_shot(s, t)
        if tr.get('type') == 'zoom': nxt = zoom(nxt, 1 + 0.06 * (1 - ease_out(clamp(u / 1.6))))
        out = Image.blend(out, nxt, a) if a < 1 else nxt
    for c in TL['captions_on']:
        if c['t0'] - 0.01 <= t < c['t1'] + 0.5:
            a = ease_out((t - c['t0']) / 0.5) * (1 - ease_io((t - c['t1']) / 0.4))
            if a > 0: E.layer(out, c['card'], a, (1 - ease_out((t - c['t0']) / 0.6)) * c.get('dy', 18))
    fi = TL.get('fade_in', 1.0)
    if t < fi: out = Image.blend(Image.new('RGBA', (W, H), (0, 0, 0, 255)), out, ease_io(t / fi))
    end = TL['dur'] - TL.get('fade_out', 0.8)
    if t > end: out = Image.blend(out, Image.new('RGBA', (W, H), (0, 0, 0, 255)), ease_io((t - end) / TL.get('fade_out', 0.8)))
    return out


def render_range(args):
    work, a, b, path, draft = args
    E.WORK = work
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'ultrafast' if draft else 'medium', '-crf', '24' if draft else '12', '-pix_fmt', 'yuv420p',
                            '-threads', '1', path], stdin=subprocess.PIPE)
    for i in range(a, b):
        enc.stdin.write(frame_at(i / FPS).convert('RGB').tobytes())
    enc.stdin.close(); enc.wait()
    return path


if __name__ == '__main__':
    WORK = os.path.abspath(sys.argv[1]); E.WORK = WORK
    arg = lambda k, d: type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
    if '--still' in sys.argv:   # JPEG stills: --still T[,T,...]
        for tt in sys.argv[sys.argv.index('--still') + 1].split(','):
            frame_at(float(tt)).convert('RGB').save(os.path.join(WORK, 'still-%06.2f.jpg' % float(tt)), quality=86)
        sys.exit(0)
    t_from, t_to = arg('--from', 0.0), arg('--to', float(TL['dur']))
    jobs = arg('--jobs', 3); draft = '--draft' in sys.argv
    f0, f1 = int(round(t_from * FPS)), int(round(t_to * FPS))
    seg = os.path.join(WORK, 'seg'); os.makedirs(seg, exist_ok=True)
    n = f1 - f0; k = max(1, min(jobs * 3, n // 45))
    bounds = [f0 + n * i // k for i in range(k + 1)]
    tasks = [(WORK, bounds[i], bounds[i + 1], os.path.join(seg, 'part%03d.mp4' % i), draft) for i in range(k)]
    with Pool(jobs) as pool:
        for pth in pool.imap(render_range, tasks): print('  rendered', os.path.basename(pth), flush=True)
    lst = os.path.join(seg, 'list.txt')
    open(lst, 'w').write(''.join("file '%s'\n" % t[3] for t in tasks))
    picture = os.path.join(WORK, 'picture.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', picture], check=True)
    if '--no-audio' in sys.argv: sys.exit(0)
    out = os.path.join(WORK, TL['out'])
    grade = 'eq=contrast=1.03:saturation=1.06:gamma=0.99,vignette=angle=0.30:mode=forward,format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', picture, '-ss', '%.3f' % t_from, '-t', '%.3f' % (t_to - t_from), '-i', os.path.join(WORK, 'audio', 'mix.wav'),
                    '-vf', grade, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-r', str(FPS),
                    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], check=True)
    print('film:', out)
