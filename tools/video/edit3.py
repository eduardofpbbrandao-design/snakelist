#!/usr/bin/env python3
"""Edits the SnakeList launch film v3 from tools/video/film3.json.

    python3 tools/video/edit3.py WORKDIR [--from S --to S] [--jobs 3] [--draft]

WORKDIR (scratch, never the repo) holds frames/<clip>/00000.jpg (capture/film3.js), cards/*.png (cards3.js) and
audio/score.wav + sfx.wav (score.py). Output: WORKDIR/<out> (1920x1080, 30 fps, H.264 High + AAC 48 kHz, faststart).

The picture model: one 1920x1080 "composition" per frame. Photographs fill the frame with a slow, eased push.
App footage is a floating panel (rounded corners, soft shadow) on the dark forest backdrop; a virtual camera
(scale s around the composition point cx, cy, eased between keyframes) frames the whole panel with its caption beside
it, then moves in on the detail being used, until the footage fills the frame. Every source pixel is resampled once,
straight from the high-resolution capture to the output size, with the exact sub-pixel box (no shimmer).
Shots overlap only for dissolves; captions and titles are PNG layers that fade and rise 14 px; a light grade is
applied to the whole film at the end (ffmpeg eq + vignette); the score is loudness-normalised to -16 LUFS, -1.5 dBTP.
"""
import json, os, subprocess, sys, math
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
W, H, FPS = 1920, 1080, 30
TL = json.load(open(os.path.join(HERE, 'film3.json')))
WORK = None


def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def ease_io(t): t = clamp(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def ease_s(t): t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10)       # smootherstep: camera moves
def ease_out(t): t = clamp(t); return 1 - (1 - t) ** 3


_img_cache = {}
def card(name):
    if name not in _img_cache:
        p = os.path.join(WORK, 'cards', name + '.png')
        _img_cache[name] = Image.open(p).convert('RGBA') if os.path.exists(p) else None
    return _img_cache[name]


def frames_of(src):
    d = os.path.join(WORK, 'frames', src)
    k = '_fl_' + src
    if k not in _img_cache: _img_cache[k] = sorted(os.path.join(d, f) for f in os.listdir(d) if f.endswith('.jpg'))
    return _img_cache[k]


def src_frame(src, t, blend=False):
    """the captured frame of clip `src` at time t (s), held at the ends. blend=True (slowed clips, rate < 1): the two
    neighbouring frames and the mix between them, so a slowed camera move stays smooth instead of repeating frames"""
    fl = frames_of(src)
    if blend:
        f = max(0.0, min(len(fl) - 1.0, t * FPS)); i = int(math.floor(f)); j = min(len(fl) - 1, i + 1); a = f - i
        if a > 0.04 and a < 0.96 and j != i: return (fl[i], fl[j], a)
        return fl[j] if a >= 0.96 else fl[i]
    i = int(round(t * FPS)); i = max(0, min(len(fl) - 1, i))
    return fl[i]


def cam_keys(sh, size):
    """film3.json camera keys are [t, w, x, y] in the footage's own terms: show the fraction w of its width, centred on
    (x, y) (fractions of its width / height); w = null = the whole floating panel, as laid out. -> [t, s, cx, cy]"""
    if sh.get('full'): px, py, pw = 0.0, 0.0, float(W)
    else: px, py, pw = sh.get('panel', [0, 0, W])
    ph = pw * size[1] / size[0]
    out = []
    for k in sh.get('cam', [[0, None, 0.5, 0.5]]):
        t, w = k[0], k[1]
        if w is None: out.append([t, 1.0, W / 2, H / 2])
        else: out.append([t, W / (w * pw), px + k[2] * pw, py + k[3] * ph])
    return out


def cam_at(keys, u):
    """keys: [[t, s, cx, cy], ...] (t relative to the shot start); eased between keys"""
    if u <= keys[0][0]: return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if u <= b[0]:
            e = ease_s((u - a[0]) / max(1e-6, b[0] - a[0]))
            # zoom interpolated in log space so a push feels constant
            s = math.exp(math.log(a[1]) + (math.log(b[1]) - math.log(a[1])) * e)
            return [s, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e]
    return keys[-1][1:]


_mask_cache = {}
def round_mask(w, h, r):
    """anti-aliased rounded-rectangle alpha, w x h (ints), radius r (px)"""
    k = (w, h, int(r))
    if k in _mask_cache: return _mask_cache[k]
    ss = 3
    m = Image.new('L', (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w * ss - 1, h * ss - 1], radius=max(1, r * ss), fill=255)
    m = m.resize((w, h), Image.LANCZOS)
    if len(_mask_cache) > 64: _mask_cache.clear()
    _mask_cache[k] = m
    return m


_shadow = None
def shadow_img():
    global _shadow
    if _shadow is None:
        base = Image.new('L', (1000, 600), 0)
        ImageDraw.Draw(base).rounded_rectangle([150, 150, 850, 450], radius=14, fill=255)
        _shadow = base.filter(ImageFilter.GaussianBlur(38))
    return _shadow


def draw_panel(out, img_path, panel, cam, radius=18, full=False):
    """composite the captured frame as a floating panel. panel = [x, y, w] in composition px (h from the frame's
    aspect); cam = [s, cx, cy]. full=True: the frame fills the composition exactly (no panel chrome)."""
    s, cx, cy = cam
    mix = None
    if isinstance(img_path, tuple): img_path, mix_path, mix = img_path
    im = Image.open(img_path)
    SW, SH = im.size
    if full: px, py, pw = 0.0, 0.0, float(W)
    else: px, py, pw = panel
    ph = pw * SH / SW
    # composition -> output
    ox0 = (px - cx) * s + W / 2; oy0 = (py - cy) * s + H / 2
    ow = pw * s; oh = ph * s
    # integer output region covered (clipped to the frame)
    X0 = max(0, int(math.floor(ox0))); Y0 = max(0, int(math.floor(oy0)))
    X1 = min(W, int(math.ceil(ox0 + ow))); Y1 = min(H, int(math.ceil(oy0 + oh)))
    if X1 <= X0 or Y1 <= Y0: return
    # source box for exactly that region
    k = SW / ow
    bx0 = (X0 - ox0) * k; by0 = (Y0 - oy0) * k; bx1 = (X1 - ox0) * k; by1 = (Y1 - oy0) * k
    bx0, by0 = max(0.0, bx0), max(0.0, by0); bx1, by1 = min(float(SW), bx1), min(float(SH), by1)
    im2 = Image.open(mix_path) if mix is not None else None
    if k > 2.2:   # big reduction: let libjpeg decode at 1/2 first (faster, still > output resolution)
        im.draft('RGB', (SW // 2, SH // 2)); f = im.size[0] / SW
        if im2 is not None: im2.draft('RGB', (SW // 2, SH // 2))
        bx0, by0, bx1, by1 = bx0 * f, by0 * f, bx1 * f, by1 * f
    im = im.convert('RGB')
    if im2 is not None: im = Image.blend(im, im2.convert('RGB'), mix)
    region = im.resize((X1 - X0, Y1 - Y0), Image.LANCZOS if k > 1 else Image.BICUBIC, box=(bx0, by0, bx1, by1))
    if not full and (X0 > 0 or Y0 > 0 or X1 < W or Y1 < H or s < 1.6):
        # shadow (only when the panel's edge can be seen)
        sh = shadow_img()
        sw_, shh = int(ow * 1000 / 700), int(oh * 600 / 300)
        if sw_ < 6000:
            sm = sh.resize((max(1, sw_), max(1, shh)), Image.BILINEAR)
            dark = Image.new('RGBA', sm.size, (0, 0, 0, 0)); dark.putalpha(sm.point(lambda v: int(v * 0.62)))
            out.alpha_composite(dark, (int(round(ox0 - ow * 150 / 700)), int(round(oy0 - oh * 150 / 300 + 18 * s))))
        # rounded corners
        full_mask = round_mask(int(round(ow)) + 2, int(round(oh)) + 2, radius * s)
        mx, my = X0 - int(math.floor(ox0)), Y0 - int(math.floor(oy0))
        m = full_mask.crop((mx, my, mx + (X1 - X0), my + (Y1 - Y0)))
        out.paste(region, (X0, Y0), m)
    else:
        out.paste(region, (X0, Y0))


def kb_photo(path, z, cx, cy):
    im = Image.open(path).convert('RGB'); SW, SH = im.size
    base = max(W / SW, H / SH); sc = 1 / (base * z); vw, vh = W * sc, H * sc
    x0 = clamp(cx * SW - vw / 2, 0, SW - vw); y0 = clamp(cy * SH - vh / 2, 0, SH - vh)
    return im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + vw, y0 + vh)).convert('RGBA')


def layer(out, name, a, dy=0.0):
    c = card(name)
    if c is None or a <= 0.001: return
    if a < 0.999:
        c = c.copy(); c.putalpha(c.getchannel('A').point(lambda v: int(v * a)))
    out.alpha_composite(c, (0, int(round(dy))))


def render_shot(sh, t):
    """the shot's picture at film time t, as RGBA 1920x1080"""
    u = t - sh['t0']
    kind = sh['kind']
    if kind == 'photo':
        p = os.path.join(ROOT, 'species-photos/hero', sh['id'] + '-1920.webp')
        d = sh['t1'] - sh['t0']; e = ease_io(u / d) * 0.6 + (u / d) * 0.4   # mostly linear drift, eased ends
        z0, z1 = sh.get('z', [1.0, 1.1]); (x0, y0), (x1, y1) = sh.get('c', [[0.5, 0.5], [0.5, 0.5]])
        im = kb_photo(p, z0 + (z1 - z0) * e, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e)
        cr = sh.get('credit')
        if cr: layer(im, 'credit-' + sh['id'], clamp(u / 0.6) * clamp((sh['t1'] - t) / 0.4))
        return im
    out = card(sh.get('bg', 'backdrop')).copy() if kind in ('app', 'layers') else Image.new('RGBA', (W, H), (0, 0, 0, 255))
    if kind == 'app':
        st = sh.get('src_t', 0.0) + u * sh.get('rate', 1.0)
        path = src_frame(sh['src'], st, blend=sh.get('rate', 1.0) < 0.999)
        if '_size' not in sh: sh['_size'] = Image.open(path[0] if isinstance(path, tuple) else path).size
        cam = cam_at(cam_keys(sh, sh['_size']), u)
        draw_panel(out, path, sh.get('panel', [0, 0, W]), cam, full=sh.get('full', False))
    elif kind == 'layers':
        push = sh.get('push', 0.0)
        for L in sh['layers']:
            a = ease_out((u - L['t']) / L.get('d', 0.7))
            if 'out' in L: a *= 1 - ease_io((u - L['out']) / L.get('d_out', 0.5))
            if a <= 0: continue
            c = card(L['card'])
            if c is None: continue
            z = 1.0
            if 'z' in L: z = L['z'][0] + (L['z'][1] - L['z'][0]) * ease_out((u - L['t']) / (L.get('d', 0.7) * 2.5))
            z *= 1 + push * clamp(u / (sh['t1'] - sh['t0']))
            if abs(z - 1) > 1e-4:
                c = c.resize((W, H), Image.BICUBIC, box=(W / 2 - W / 2 / z, H / 2 - H / 2 / z, W / 2 + W / 2 / z, H / 2 + H / 2 / z))
            if L.get('blur') and a < 1: c = c.filter(ImageFilter.GaussianBlur(L['blur'] * (1 - a) ** 2))
            if a < 0.999:
                c = c.copy(); c.putalpha(c.getchannel('A').point(lambda v, a=a: int(v * a)))
            out.alpha_composite(c, (0, int(round((1 - a) * L.get('dy', 0)))))
    return out


def frame_at(t):
    shots = [s for s in TL['shots'] if s['t0'] - 1e-6 <= t < s['t1']]
    if not shots: return Image.new('RGBA', (W, H), (0, 0, 0, 255))
    shots.sort(key=lambda s: s['t0'])
    out = render_shot(shots[0], t)
    for s in shots[1:]:
        tr = s.get('in', {'type': 'dissolve', 'd': 0.5})
        a = 1.0 if tr.get('type') == 'cut' else ease_io((t - s['t0']) / tr.get('d', 0.5))
        nxt = render_shot(s, t)
        out = Image.blend(out, nxt, a) if a < 1 else nxt
    # captions (global layers)
    for c in TL['captions_on']:
        if c['t0'] - 0.01 <= t < c['t1'] + 0.6:
            a = ease_out((t - c['t0']) / 0.55) * (1 - ease_io((t - c['t1']) / 0.45))
            if a > 0: layer(out, c['card'], a, (1 - ease_out((t - c['t0']) / 0.7)) * 14)
    # fade from black at the start, and the film's last 0.5 s
    if t < TL.get('fade_in', 1.2): out = Image.blend(Image.new('RGBA', (W, H), (0, 0, 0, 255)), out, ease_io(t / TL.get('fade_in', 1.2)))
    end = TL['dur'] - TL.get('fade_out', 0.5)
    if t > end: out = Image.blend(out, Image.new('RGBA', (W, H), (0, 0, 0, 255)), ease_io((t - end) / TL.get('fade_out', 0.5)))
    return out


def render_range(args):
    work, a, b, path, draft = args
    global WORK; WORK = work
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'ultrafast' if draft else 'medium', '-crf', '24' if draft else '12', '-pix_fmt', 'yuv420p',
                            '-threads', '1', path], stdin=subprocess.PIPE)
    for i in range(a, b):
        enc.stdin.write(frame_at(i / FPS).convert('RGB').tobytes())
    enc.stdin.close(); enc.wait()
    return path


def mix_audio(work):
    a = os.path.join(work, 'audio')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(a, 'score.wav'), '-i', os.path.join(a, 'sfx.wav'), '-filter_complex',
                    '[0][1]amix=inputs=2:normalize=0[o]', '-map', '[o]', '-c:a', 'pcm_f32le', os.path.join(a, 'premix.wav')], check=True)
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', os.path.join(a, 'premix.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=14:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(a, 'premix.wav'), '-af',
                    'loudnorm=I=-16:TP=-1.5:LRA=14:measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s:linear=true,aresample=48000' %
                    (m['input_i'], m['input_tp'], m['input_lra'], m['input_thresh'], m['target_offset']), '-c:a', 'pcm_s24le', os.path.join(a, 'mix.wav')], check=True)


if __name__ == '__main__':
    WORK = os.path.abspath(sys.argv[1])
    arg = lambda k, d: type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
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
    mix_audio(WORK)
    out = os.path.join(WORK, TL['out'])
    grade = 'eq=contrast=1.03:saturation=1.05:gamma=0.995,vignette=angle=0.28:mode=forward,format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', picture, '-ss', '%.3f' % t_from, '-t', '%.3f' % (t_to - t_from), '-i', os.path.join(WORK, 'audio', 'mix.wav'),
                    '-vf', grade, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-r', str(FPS),
                    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], check=True)
    print('film:', out)
