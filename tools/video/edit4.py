#!/usr/bin/env python3
"""Edits the SnakeList launch film v4 from tools/video/film4.json (re-uses the v3 engine in edit3.py for photos and
typography layers).

    python3 tools/video/edit4.py WORKDIR [--from S --to S] [--jobs 3] [--draft] [--no-audio]

WORKDIR (scratch, never the repo): frames/<clip>/00000.jpg (capture/film4.js; globe/page/td-* from capture/film3.js),
cards/*.png (cards4.js), audio/mix.wav (mix4.py). Output: WORKDIR/<out>, 1920x1080, 30 fps, H.264 High + AAC.

New in v4 - the "win" shot: the app is shown through a window on the dark stage (rounded corners, soft shadow) and a
virtual camera inside the window frames only the part that matters (cam = [t, w, x, y]: show the fraction w of the
capture's width centred on x, y, fractions of the capture), eased between keys, so the UI is large and moving rather
than a whole pale page. The window itself can move/grow ("rects" = [t, x, y, w, h] keys) - e.g. to fill the frame.
Full-frame footage (globe, 3D, map) is a window the size of the frame with no corners.
"""
import json, os, subprocess, sys, math
from multiprocessing import Pool
from PIL import Image, ImageDraw
import edit3 as E

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = E.W, E.H, E.FPS
TL = json.load(open(os.path.join(HERE, 'film4.json')))
clamp, ease_io, ease_s, ease_out = E.clamp, E.ease_io, E.ease_s, E.ease_out


def interp(keys, u, n):
    """keys [[t, v1..vn]], eased (smootherstep) between them; held at the ends"""
    if u <= keys[0][0]: return keys[0][1:1 + n]
    for a, b in zip(keys, keys[1:]):
        if u <= b[0]:
            e = ease_s((u - a[0]) / max(1e-6, b[0] - a[0]))
            return [a[i] + (b[i] - a[i]) * e for i in range(1, n + 1)]
    return keys[-1][1:1 + n]


def cam_at(keys, u):
    """[w, x, y]; the zoom (w) is interpolated in log space so a push feels constant"""
    if u <= keys[0][0]: return keys[0][1:4]
    for a, b in zip(keys, keys[1:]):
        if u <= b[0]:
            e = ease_s((u - a[0]) / max(1e-6, b[0] - a[0]))
            w = math.exp(math.log(a[1]) + (math.log(b[1]) - math.log(a[1])) * e)
            return [w, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e]
    return keys[-1][1:4]


def draw_window(out, path, rect, cam, radius):
    x, y, w, h = rect
    X0, Y0, X1, Y1 = int(round(x)), int(round(y)), int(round(x + w)), int(round(y + h))
    ww, hh = X1 - X0, Y1 - Y0
    mix = None
    if isinstance(path, tuple): path, path2, mix = path
    im = Image.open(path); SW, SH = im.size
    cw, cx, cy = cam
    bw = cw * SW; bh = bw * hh / ww
    if bh > SH: bh = SH; bw = bh * ww / hh
    bx = clamp(cx * SW - bw / 2, 0, SW - bw); by = clamp(cy * SH - bh / 2, 0, SH - bh)
    box = [bx, by, bx + bw, by + bh]
    k = bw / ww
    im2 = Image.open(path2) if mix is not None else None
    if k > 2.2:
        im.draft('RGB', (SW // 2, SH // 2)); f = im.size[0] / SW; box = [v * f for v in box]
        if im2 is not None: im2.draft('RGB', (SW // 2, SH // 2))
    im = im.convert('RGB')
    if im2 is not None: im = Image.blend(im, im2.convert('RGB'), mix)
    region = im.resize((ww, hh), Image.LANCZOS if k > 1 else Image.BICUBIC, box=tuple(box))
    if radius > 0:
        sh = E.shadow_img()
        sw_, shh = int(ww * 1000 / 700), int(hh * 600 / 300)
        sm = sh.resize((max(1, sw_), max(1, shh)), Image.BILINEAR)
        dark = Image.new('RGBA', sm.size, (0, 0, 0, 0)); dark.putalpha(sm.point(lambda v: int(v * 0.78)))
        out.alpha_composite(dark, (int(round(X0 - ww * 150 / 700)), int(round(Y0 - hh * 150 / 300 + 26))))
        m = E.round_mask(ww, hh, radius)
        out.paste(region, (X0, Y0), m)
        # a hairline edge so the dark UI separates from the dark stage
        ImageDraw.Draw(out).rounded_rectangle([X0, Y0, X1 - 1, Y1 - 1], radius=radius, outline=(150, 220, 175, 46), width=2)
    else:
        out.paste(region, (X0, Y0))


def render_shot(sh, t):
    u = t - sh['t0']
    if sh['kind'] in ('photo', 'layers'):
        return E.render_shot(sh, t)
    # win
    out = E.card(sh.get('bg', 'stage')).copy() if not sh.get('full') else Image.new('RGBA', (W, H), (0, 0, 0, 255))
    rate = sh.get('rate', 1.0)
    st = sh.get('src_t', 0.0) + u * rate
    path = E.src_frame(sh['src'], st, blend=rate < 0.999 or rate > 1.001)
    rect = [0, 0, W, H] if sh.get('full') else (interp(sh['rects'], u, 4) if 'rects' in sh else sh['rect'])
    cam = cam_at(sh.get('cam', [[0, 1.0, 0.5, 0.5]]), u)
    rad = 0 if sh.get('full') else sh.get('radius', 22)
    if rect[2] >= W - 1 and rect[3] >= H - 1: rad = 0
    draw_window(out, path, rect, cam, rad)
    return out


def frame_at(t):
    shots = sorted([s for s in TL['shots'] if s['t0'] - 1e-6 <= t < s['t1']], key=lambda s: s['t0'])
    if not shots: return Image.new('RGBA', (W, H), (0, 0, 0, 255))
    out = render_shot(shots[0], t)
    for s in shots[1:]:
        tr = s.get('in', {'type': 'dissolve', 'd': 0.5})
        a = 1.0 if tr.get('type') == 'cut' else ease_io((t - s['t0']) / tr.get('d', 0.5))
        nxt = render_shot(s, t)
        out = Image.blend(out, nxt, a) if a < 1 else nxt
    for c in TL['captions_on']:
        if c['t0'] - 0.01 <= t < c['t1'] + 0.5:
            a = ease_out((t - c['t0']) / 0.5) * (1 - ease_io((t - c['t1']) / 0.4))
            if a > 0: E.layer(out, c['card'], a, (1 - ease_out((t - c['t0']) / 0.6)) * 18)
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
    t_from, t_to = arg('--from', 0.0), arg('--to', float(TL['dur']))
    jobs = arg('--jobs', 3); draft = '--draft' in sys.argv
    if '--still' in sys.argv:   # one frame as a JPEG: --still T
        tt = arg('--still', 0.0); frame_at(tt).convert('RGB').save(os.path.join(WORK, 'still-%06.2f.jpg' % tt), quality=88); sys.exit(0)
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
