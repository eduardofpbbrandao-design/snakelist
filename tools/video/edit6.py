#!/usr/bin/env python3
"""SnakeList style previews v6 (v7.05): three ~11 s previews (A wildlife, B product, C balanced) built ONLY from the real site:
the opening photo screen and its logo layer (stills/), the opening's own logo animation (frames/logoanim), app footage
(frames/find, page, griddark), the opening photos in species-photos/hero, and type layers drawn by the browser with the
site's CSS (cards/). Motion = the site's own: the photo settle (scale 1.07 -> 1, cubic-bezier(.16,.6,.2,1), 3.2 s), the
opening's crossfades (cubic-bezier(.4,0,.2,1)), words fading in (0.35 s ease), the logo's fade-up + tick draw.
No colour grade, no vignette: pixels go to the encoder untouched, converted with the BT.709 matrix and tagged BT.709.

    python3 tools/video/edit6.py W OUT [A B C] [--still T]
W = work dir (stills/, frames/, cards/, audio/mix.wav).  OUT gets snakelist-preview-v6-{A,B,C}.mp4 + posters.
"""
import json, os, subprocess, sys
from functools import lru_cache
from PIL import Image

FPS, W, H = 30, 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
work, out = sys.argv[1], sys.argv[2]
args = sys.argv[3:]
STILL = None
if '--still' in args: i = args.index('--still'); STILL = float(args[i + 1]); args = args[:i] + args[i + 2:]
which = args or ['A', 'B', 'C']
DUR = 11.0


def bezier(x1, y1, x2, y2):
    def f(x):
        if x <= 0: return 0.0
        if x >= 1: return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(40):
            t = (lo + hi) / 2
            bx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3
            if bx < x: lo = t
            else: hi = t
        t = (lo + hi) / 2
        return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3
    return f


SETTLE = bezier(.16, .6, .2, 1)     # the photo layer's settle (handOver: md.animate ... T.settle)
XF = bezier(.4, 0, .2, 1)           # the opening's crossfades (.intro-wipe, the wall fade)
EASE = bezier(.25, .1, .25, 1)      # CSS "ease" (the words: transition opacity 0.35s ease)
INOUT = bezier(.65, 0, .35, 1)      # the glide's camera curve (cubic-bezier(.65,0,.35,1))


def P(*a): return os.path.join(*a)


@lru_cache(maxsize=64)
def img(path, mode='RGB'):
    return Image.open(path).convert(mode)


@lru_cache(maxsize=16)
def fit(path):
    """a 2x RGBA layer brought to 1920x1080 once"""
    return img(path, 'RGBA').resize((W, H), Image.LANCZOS)


def zoomed(im, s, cx=0.5, cy=0.5, size=(W, H)):
    """the image scaled by s about (cx, cy) (fractions), cover-fitted to size"""
    iw, ih = im.size
    k = max(size[0] / iw, size[1] / ih) * s
    bw, bh = size[0] / k, size[1] / k
    x0 = min(max(cx * iw - bw / 2, 0), iw - bw); y0 = min(max(cy * ih - bh / 2, 0), ih - bh)
    return im.resize(size, Image.BICUBIC, box=(x0, y0, x0 + bw, y0 + bh), reducing_gap=2.0)


def over(base, layer, a=1.0):
    if a <= 0: return base
    if layer.mode != 'RGBA': layer = layer.convert('RGBA')
    if a < 1:
        al = layer.getchannel('A').point(lambda v: int(v * a + 0.5)); layer = layer.copy(); layer.putalpha(al)
    b = base.convert('RGBA'); b.alpha_composite(layer); return b.convert('RGB')


def mix(a, b, t):
    return a if t <= 0 else b if t >= 1 else Image.blend(a, b, t)


# ---------------- shared pieces ----------------
ST = P(work, 'stills'); FR = P(work, 'frames'); CA = P(work, 'cards')
GEO = json.load(open(P(ST, 'hero-geo.json')))


def opening(t):
    """0 .. 2.6 s: the opening photo screen, exactly as the site shows it at 1920x1080 (stills/: the photo layer, its credit, its
    logo + words layer, all browser captures). The photo settles from 1.07 to 1 as the site's own photo layer does (handOver:
    scale(1.07) -> none, 3.2 s, cubic-bezier(.16,.6,.2,1)); the logo and words fade in as the photo screen's words do
    (.sl-hero.hero-go: opacity 0.35 s ease). The logo's own drawing animation is kept for the end card."""
    s = 1.07 - 0.07 * SETTLE(t / 3.2)
    f = zoomed(img(P(ST, 'hero-photo-nocredit.png')), s)
    f = over(f, fit(P(ST, 'hero-credit-layer.png')))
    T1 = 0.55
    if t >= T1: f = over(f, fit(P(ST, 'hero-copy-layer.png')), EASE((t - T1) / 0.35))
    if t < 0.3:   # the opening's own dark ground under the very first frames (no hard cut from black)
        f = mix(Image.new('RGB', (W, H), (6, 20, 11)), f, XF(t / 0.3))
    return f


def endcard(t):
    """the site's opening logo animation on the opening's own ground and green light (frames/logoground: the site's markup and
    CSS, recorded 1:1 at 1920x1080), then the photo screen's words and the address, fading in as the photo screen's words do"""
    d = P(FR, 'logoground'); files = sorted(x for x in os.listdir(d) if x.endswith('.png'))
    n = min(max(int((t - 0.15) * FPS), 0), len(files) - 1)
    g = img(P(d, files[n])).resize((W, H), Image.LANCZOS)
    if t >= 1.6: g = over(g, img(P(CA, 'endwords.png'), 'RGBA'), EASE((t - 1.6) / 0.35))
    return g


def photo(name, t, dur, focus=(0.5, 0.45)):
    s = 1.06 - 0.06 * SETTLE(t / max(dur, 3.2))
    return zoomed(img(P(ROOT, 'species-photos/hero', name + '-1920.webp')), s, *focus)


def footage(scene, t, box, push=(1.0, 1.05), cam=None, ax=0.5):
    """an app recording (2x frames). box = (x, y, w) in CSS px of the part to frame (16:9); a slow push in on it"""
    d = P(FR, scene); files = sorted(x for x in os.listdir(d) if x.endswith('.jpg'))
    i = min(int(t * FPS), len(files) - 1)
    fr = img(P(d, files[i]))
    x, y, w = box; h = w * 9 / 16
    u = INOUT(min(t / 3.5, 1)) if cam is None else cam(t)
    s = push[0] + (push[1] - push[0]) * u
    bw, bh = w / s, h / s; x0 = x + (w - bw) * ax; y0 = y + (h - bh) / 2
    return fr.resize((W, H), Image.BICUBIC, box=(x0 * 2, y0 * 2, (x0 + bw) * 2, (y0 + bh) * 2), reducing_gap=2.0)


def card(name): return img(P(CA, name + '.png'), 'RGBA')


def seq(t, shots, xf=0.7):
    """shots: [(start, end, fn(local_t))]; neighbours overlap by xf with the opening's crossfade curve"""
    cur = None
    for i, (a, b, fn) in enumerate(shots):
        if a <= t < b + (xf if i < len(shots) - 1 else 0):
            fr = fn(t - a)
            if cur is None: cur = fr
            else: cur = mix(cur, fr, XF((t - a) / xf))
    return cur


def cap(fr, name, t, t0=0.35, d=0.42):
    """type layers come in like the opening's letters (fade-up: 0.42 s ease, 8 px rise at the site's size)"""
    if t < t0: return fr
    u = EASE((t - t0) / d); lay = card(name)
    if u < 1:
        sh = Image.new('RGBA', (W, H)); sh.alpha_composite(lay, (0, int(round(12 * (1 - u))))); lay = sh
    return over(fr, lay, u)


# ---------------- the three previews ----------------
FIND_BOX = None


def find_box():
    # the search box and the whole Eyelash Viper card in one 16:9 frame (CSS px of the 1280x860 recording)
    return (0, 60, 1240)


def prevA(t):
    return seq(t, [
        (0.0, 2.6, opening),
        (2.6, 4.6, lambda u: cap(over(photo('bothriechis-schlegelii', u, 2.7, (0.72, 0.4)), card('cr-bothriechis-schlegelii')), 'capA1', u, 0.45)),
        (4.6, 6.4, lambda u: cap(over(photo('corallus-caninus', u, 2.5, (0.42, 0.43)), card('cr-corallus-caninus')), 'capA2', u, 0.45)),
        (6.4, 7.9, lambda u: over(photo('dendroaspis-angusticeps', u, 2.2, (0.36, 0.4)), card('cr-dendroaspis-angusticeps'))),
        (7.9, DUR, endcard),
    ])


def prevB(t):
    fb = find_box()
    return seq(t, [
        (0.0, 2.6, opening),
        (2.6, 5.9, lambda u: cap(footage('find', u + 0.25, fb, (1.0, 1.06), ax=0.0), 'chipFind', u, 0.4)),
        (5.9, 7.9, lambda u: cap(footage('page', min(u, 1.05) + 0.4, (70, 30, 1140), (1.0, 1.04)), 'chipPage', u, 0.35)),
        (7.9, DUR, endcard),
    ])


def prevC(t):
    return seq(t, [
        (0.0, 2.6, opening),
        (2.6, 4.4, lambda u: over(photo('bothriechis-schlegelii', u, 2.5, (0.72, 0.4)), card('cr-bothriechis-schlegelii'))),
        (4.4, 6.2, lambda u: cap(footage('page', min(u, 1.05) + 0.4, (70, 30, 1140), (1.0, 1.04)), 'chipPage', u, 0.35)),
        (6.2, 7.9, lambda u: cap(footage('griddark', u + 0.2, (12, 0, 1220), (1.0, 1.03)), 'chipGrid', u, 0.35)),
        (7.9, DUR, endcard),
    ])


PREV = {'A': prevA, 'B': prevB, 'C': prevC}

os.makedirs(out, exist_ok=True)
if STILL is not None:
    for k in which: PREV[k](STILL).save(P(out, 'still-%s-%.2f.jpg' % (k, STILL)), quality=90)
    sys.exit()

mixwav = P(work, 'audio', 'mix.wav')
for k in which:
    dst = P(out, 'snakelist-preview-v6-%s.mp4' % k); tmp = P(work, 'tmp-%s.mp4' % k)
    n = int(round(DUR * FPS))
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                            '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p',
                            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp], stdin=subprocess.PIPE)
    for f in range(n):
        fr = PREV[k](f / FPS)
        enc.stdin.write(fr.tobytes())
        if f == 0: fr.save(P(out, 'snakelist-preview-v6-%s-first.jpg' % k), quality=88)
        if f == int(2.3 * FPS): fr.save(P(out, 'snakelist-preview-v6-%s-poster.jpg' % k), quality=86)   # the opening photo screen
        if f % 60 == 0: print(k, f, '/', n, flush=True)
    enc.stdin.close(); enc.wait()
    # web copy: two-pass ~3.6 Mb/s (under 6 MB for 11 s), AAC 160 kb/s, faststart, BT.709 tags kept
    vb = '3600k'
    common = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-b:v', vb, '-maxrate', '6000k', '-bufsize', '8000k', '-pix_fmt', 'yuv420p',
              '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-g', '60']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp] + common + ['-pass', '1', '-passlogfile', P(work, 'pass-' + k), '-an', '-f', 'mp4', '/dev/null'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-i', mixwav] + common + ['-pass', '2', '-passlogfile', P(work, 'pass-' + k),
                    '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', dst], check=True)
    print('wrote', dst, os.path.getsize(dst))
