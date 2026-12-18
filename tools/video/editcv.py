#!/usr/bin/env python3
"""SnakeList class presentation film (6KH, 17 Dec 2026): the edit.

    python3 tools/video/editcv.py WORK OUT.mp4 [--from S] [--to S] [--fps30]

WORK holds: t/{opening,logo,journey,finale}/ (tools/video/titlescv.js), frames-preview/<scene>/ (tools/video/capture/filmcv.js,
recorded with PREVIEW=2, i.e. every 2nd frame of the 30 fps virtual clock = 15 distinct pictures a second), frames/logo/
(the site's own logo animation, transparent PNGs at 2x), chips/ (tools/video/chipscv.js), audio/mix.wav + audio/cues.json
(tools/video/musiccv.py).
Cuts sit on the music's phrase accents (cues.json): the opening and logo on 2.0 / 10.0 / 18.0 s, the website tour on the
8-second phrases, the development journey and the final logo on the chord changes of the composer's final build.
Designed scenes dissolve into the website (0.8-1.0 s, the site's crossfade curve); website shots cut hard into each other.
Every website shot has a slow camera push (1.00 -> 1.035) so no frame is ever frozen. No grade, no vignette; BT.709.
"""
import json, os, subprocess, sys, glob
from functools import lru_cache
import numpy as np
from PIL import Image

FPS, W, H = 30, 1920, 1080
work, outp = sys.argv[1], sys.argv[2]
args = sys.argv[3:]
def arg(k, d):
    return float(args[args.index(k) + 1]) if k in args else d
CUES = json.load(open(os.path.join(work, 'audio', 'cues.json')))
class _Cues(dict):
    __missing__ = lambda self, k: float(k)   # (v1 names in a v2 run: unused)
C = _Cues({float(k): v for k, v in CUES['cues'].items()})
DUR = CUES['dur']
P = os.path.join


def bezier(x1, y1, x2, y2):
    def f(x):
        if x <= 0: return 0.0
        if x >= 1: return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(30):
            t = (lo + hi) / 2
            bx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3
            lo, hi = (t, hi) if bx < x else (lo, t)
        t = (lo + hi) / 2
        return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3
    return f


XF = bezier(.4, 0, .2, 1)
EASE = bezier(.25, .1, .25, 1)
clamp = lambda v, a=0.0, b=1.0: max(a, min(b, v))


@lru_cache(maxsize=48)
def load(path, mode='RGB'):
    return Image.open(path).convert(mode)


@lru_cache(maxsize=None)
def listing(d):
    fs = sorted(glob.glob(P(d, '*.jpg')) + glob.glob(P(d, '*.png')))
    return [(int(os.path.basename(f)[:5]), f) for f in fs]


def seqframe(d, idx):
    """the recorded picture for virtual-clock frame idx (nearest recorded frame at or before it)"""
    L = listing(d)
    if not L: raise SystemExit('no frames in ' + d)
    lo = L[0][1]
    for i, f in L:
        if i > idx: break
        lo = f
    return lo


def push(im, z, cx=0.5, cy=0.5):
    iw, ih = im.size; bw, bh = iw / z, ih / z
    x0 = clamp(cx * iw - bw / 2, 0, iw - bw); y0 = clamp(cy * ih - bh / 2, 0, ih - bh)
    return im.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + bw, y0 + bh), reducing_gap=2.0)


def over(base, layer, xy, a=1.0):
    if a <= 0: return base
    if a < 1:
        layer = layer.copy(); layer.putalpha(layer.getchannel('A').point(lambda v: int(v * a + 0.5)))
    b = base.convert('RGBA'); b.alpha_composite(layer, (int(round(xy[0])), int(round(xy[1])))); return b.convert('RGB')


# ---- shots -------------------------------------------------------------------------------------------------------
# site scenes: (name, film start cue, film end cue, recorded seconds to use from, camera centre)
SITE = {   # camera: centre (fractions of the recorded frame) and base zoom (1 = the whole recorded window)
    'home': dict(cx=0.5, cy=0.5, z0=1.0), 'filter': dict(cx=0.5, cy=0.4, z0=1.0), 'seen': dict(cx=0.5, cy=0.45, z0=1.0),
    'page': dict(cx=0.43, cy=0.45, z0=1.12), 'map': dict(cx=0.5, cy=0.5, z0=1.0), 'td': dict(cx=0.5, cy=0.43, z0=1.2),
    'quiz': dict(cx=0.5, cy=0.6, z0=1.0), 'sight': dict(cx=0.5, cy=0.45, z0=1.0), 'xmas': dict(cx=0.5, cy=0.42, z0=1.28),
    'ach': dict(cx=0.5, cy=0.5, z0=1.0), 'grid': dict(cx=0.5, cy=0.5, z0=1.0),
}
T_LOGO, T_HOME = C[18.0], C[26.0]
TL = [  # (start, end, kind, name)
    (0.0, T_LOGO, 'title', 'opening'),
    (T_LOGO, T_HOME, 'logo', 'logo'),
    (T_HOME, C[34.0], 'site', 'grid'),
    (C[34.0], C[42.0], 'site', 'filter'),
    (C[42.0], C[50.0], 'site', 'seen'),
    (C[50.0], C[58.0], 'site', 'page'),
    (C[58.0], C[74.0], 'site', 'map'),
    (C[74.0], C[90.0], 'site', 'td'),
    (C[90.0], C[106.5], 'site', 'quiz'),
    (C[106.5], C[116.0], 'site', 'sight'),
    (C[116.0], C[124.0] + 2.0, 'site', 'xmas'),
    (C[124.0] + 2.0, C[132.0], 'site', 'ach'),
    (C[132.0], C[148.0], 'title', 'journey'),
    (C[148.0], C[156.0], 'site', 'home'),
    (C[156.0], DUR, 'finale', 'finale'),
]
DISSOLVE = {T_HOME: 1.0, C[132.0]: 0.9, C[148.0]: 0.9, C[156.0]: 1.0}   # cuts that dissolve (designed <-> website)
SLOW = {'home': None, 'td': 8.6}   # name -> recorded seconds used (None = all); shown slowed over the whole slot
SKIP = {}   # name -> recorded seconds skipped at the start of the shot
V2 = os.environ.get('V2') == '1'
if V2:
    # v2 (17 Dec, Eduardo: "make the video less long"): about 1:40 on the 52 s / 273 s music edit (musiccv.py), cuts on its
    # accents; the opening and the journey retimed (titlescv.js opening2 / journey2); no slowed homepage, no achievements,
    # the quiz holds about 3 s after the answer, a 6.5 s 3D turn; the logo is the site's opening logo (filmcv.js logo) with
    # its tick fixed (v1 drew the tick unclipped, see filmcv.js)
    TL = [
        (0.0, C[14.0], 'title', 'opening2'),
        (C[14.0], C[22.0], 'logo', 'logo'),
        (C[22.0], C[27.0], 'site', 'grid'),
        (C[27.0], C[33.0], 'site', 'filter'),
        (C[33.0], C[39.0], 'site', 'seen'),
        (C[39.0], C[46.0], 'site', 'page'),
        (C[46.0], C[55.0], 'site', 'map'),
        (C[55.0], C[61.5], 'site', 'td'),
        (C[61.5], C[68.5], 'site', 'quiz'),
        (C[68.5], C[74.5], 'site', 'xmas'),
        (C[74.5], C[79.5], 'site', 'sight'),
        (C[79.5], C[87.5], 'title', 'journey2'),
        (C[87.5], DUR, 'finale', 'finale'),
    ]
    T_HOME = C[22.0]
    DISSOLVE = {C[22.0]: 1.0, C[79.5]: 0.8, C[87.5]: 1.0}
    SLOW = {'td': 7.0}
    SKIP = {'filter': 0.8, 'map': 0.8, 'quiz': 1.0, 'xmas': 1.6, 'sight': 5.0}
CHIPS = {'grid', 'filter', 'seen', 'page', 'map', 'td', 'quiz', 'sight', 'xmas', 'ach'}


@lru_cache(maxsize=1)
def logo_clip():
    return json.load(open(P(work, 'frames', 'logo', 'clip.json')))


def logo_layer(t):
    """the site's own logo animation (72 frames, then its last frame), captured at 2x: scaled to 1x"""
    i = min(71, int(t * FPS))
    im = load(P(work, 'frames', 'logo', '%05d.png' % i), 'RGBA')
    return im


def put_logo(base, t, scale=1.0, cy=470):
    lay = logo_layer(t)
    w, h = lay.size
    k = 0.5 * scale
    lay = lay.resize((int(round(w * k)), int(round(h * k))), Image.LANCZOS)
    return over(base, lay, ((W - lay.size[0]) / 2, cy - lay.size[1] / 2))


def title(name, t):
    d = P(work, 't', name); L = listing(d)
    return load(seqframe(d, min(int(round(t * FPS)), L[-1][0])))


def site(name, t, slot):
    d = P(work, 'frames-preview', name); L = listing(d)
    rec = (L[-1][0] + 1) / FPS
    if name in SLOW:                    # the homepage hero, slowed down (snow in slow motion): blend neighbouring pictures
        last = L[-1][0] if SLOW[name] is None else min(L[-1][0], int(SLOW[name] * FPS))
        f = (t / slot) * last
        k = max(i for i, (n, _) in enumerate(L) if n <= f) if f >= L[0][0] else 0
        k2 = min(k + 1, len(L) - 1)
        u = 0 if k2 == k else clamp((f - L[k][0]) / (L[k2][0] - L[k][0]))
        im = Image.blend(load(L[k][1]), load(L[k2][1]), u)
    else:
        if rec < slot:                  # shorter than its slot: hold the first and last pictures (the camera keeps moving)
            lead = (slot - rec) * 0.4
            tt = clamp(t - lead, 0, rec)
        else:
            tt = t + SKIP.get(name, float(os.environ.get('SKIP_' + name.upper(), 0)))
        im = load(seqframe(d, int(round(tt * FPS))))
    s = SITE[name]; u = t / slot
    z = s['z0'] * (1.0 + 0.035 * EASE(u))
    return push(im, z, s['cx'], s['cy'])


def chip(base, name, t, slot):
    if name not in CHIPS: return base
    lay = load(P(work, 'chips', name + '.png'), 'RGBA')
    a = clamp((t - 0.5) / 0.45) * (1 - clamp((t - 4.2) / 0.5))
    if a <= 0: return base
    rise = (1 - EASE(clamp((t - 0.5) / 0.6))) * 16
    return over(base, lay, (36, H - lay.size[1] - 28 + rise), EASE(a))


def shot(i, t):
    s, e, kind, name = TL[i]
    lt = t - s
    if kind == 'title': return title(name, lt)
    if kind == 'logo':
        base = title('logo', lt)
        return put_logo(base, lt, 1.0 + 0.03 * EASE(lt / (e - s)))
    if kind == 'finale':
        base = title('finale', lt)
        im = put_logo(base, lt, 1.0 + 0.025 * EASE(lt / (e - s)), cy=440)
        fade = clamp((DUR - t) / 1.5)
        if fade < 1: im = Image.blend(Image.new('RGB', (W, H), (0, 0, 0)), im, fade)
        return im
    return chip(site(name, lt, e - s), name, lt, e - s)


def frame(t):
    for i, (s, e, kind, name) in enumerate(TL):
        if s <= t < e or i == len(TL) - 1:
            break
    im = shot(i, t)
    # dissolve from the previous shot over cuts listed in DISSOLVE (centred on the cut)
    for cut, d in DISSOLVE.items():
        if abs(t - cut) < d / 2:
            j = [k for k, x in enumerate(TL) if abs(x[0] - cut) < 1e-6][0]
            a, b = shot(j - 1, min(t, TL[j - 1][1] - 1e-3) if t < cut else t), shot(j, max(t, cut))
            # before the cut the incoming shot is held on its first picture; after it the outgoing one keeps its last
            u = XF((t - (cut - d / 2)) / d)
            im = Image.blend(a, b, u)
    return im


def main():
    t0, t1 = arg('--from', 0.0), arg('--to', DUR)
    still = '--stills' in args
    n0, n1 = int(round(t0 * FPS)), int(round(t1 * FPS))
    if still:
        os.makedirs(outp, exist_ok=True)
        for k in range(n0, n1, int(arg('--every', 60))):
            frame(k / FPS).save(P(outp, 'f%06.2f.jpg' % (k / FPS)), quality=88)
        return
    vf = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
           '-ss', str(t0), '-t', str(t1 - t0), '-i', P(work, 'audio', 'mix.wav'),
           '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-profile:v', 'high', '-maxrate', '2600k', '-bufsize', '5200k',
           '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
           '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', outp]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for k in range(n0, n1):
        pr.stdin.write(frame(k / FPS).tobytes())
        if k % 300 == 0: print('  %.1f s' % (k / FPS), flush=True)
    pr.stdin.close(); pr.wait()


main()
