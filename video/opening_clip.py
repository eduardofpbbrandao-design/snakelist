#!/usr/bin/env python3
"""The website's opening clip (muted autoplay): three licensed snake photos with a slow camera move, each with its small
photo credit (CC BY attribution), then the SnakeList logo reveal. No title cards, no audio.

    python3 video/opening_clip.py WORKDIR OUTDIR
WORKDIR holds cards/ from cards-v2.js (credit-N.png, v-credit-N.png, bg.png). Writes to OUTDIR:
  opening-clip.mp4 (1280x720 H.264, faststart), opening-clip.webm (VP9), opening-clip-portrait.mp4 / .webm (720x1280),
  opening-poster.jpg (the first frame), opening-poster-portrait.jpg.
"""
import os, sys, subprocess
from PIL import Image, ImageEnhance, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import kb, ease, ease_io, alpha_over, load_card, ROOT, WILD

FPS = 30
PHOTOS = ['craspedocephalus-gramineus', 'corallus-caninus', 'dendroaspis-angusticeps']
SEG, XF, LOGO_T, DUR = 1.75, 0.5, 4.6, 7.0     # photo length, dissolve, logo starts, total (s)


def logo_layer(size, width_frac):
    lg = Image.open(os.path.join(ROOT, 'snakelist-logo.png')).convert('RGBA')
    lg = ImageEnhance.Brightness(lg).enhance(1.5)
    w = int(size[0] * width_frac); lg = lg.resize((w, int(lg.height * w / lg.width)), Image.LANCZOS)
    out = Image.new('RGBA', size, (0, 0, 0, 0)); out.alpha_composite(lg, ((size[0] - w) // 2, (size[1] - lg.height) // 2))
    return out


def frames(work, size, portrait):
    W_ = {w['id']: (i, w) for i, w in enumerate(WILD)}
    ph = [Image.open(os.path.join(ROOT, 'species-photos/hero', p + '-1920.webp')).convert('RGB') for p in PHOTOS]
    cr = []
    for p in PHOTOS:
        c = load_card(work, ('v-credit-%d' if portrait else 'credit-%d') % W_[p][0])
        cr.append(c.resize(size, Image.LANCZOS) if c else None)
    bg = load_card(work, 'bg').convert('RGB')
    logo = logo_layer(size, 0.78 if portrait else 0.5)
    n = int(DUR * FPS)
    for f in range(n):
        t = f / FPS
        def shot(j, tl):
            i, w = W_[PHOTOS[j]]; u = tl / (SEG + XF)
            fx, fy = w['focal']
            k = 1.0 if portrait else 0.4 + 0.5 * u     # portrait: the narrow window sits on the head all along
            im = kb(ph[j], 1.0 + 0.12 * ease_io(u), 0.5 + (fx - 0.5) * k, 0.5 + (fy - 0.5) * k, out=size).convert('RGBA')
            if cr[j]: alpha_over(im, cr[j], min(1, tl / 0.3) * (1 - ease((tl - SEG) / 0.3)))
            return im
        j = min(len(PHOTOS) - 1, int(t / SEG)); tl = t - j * SEG
        im = shot(j, tl)
        if j + 1 < len(PHOTOS) and tl > SEG - XF: im = Image.blend(im, shot(j + 1, tl - SEG + XF), ease((tl - (SEG - XF)) / XF))
        if t >= LOGO_T - 0.7:   # into the dark background, then the logo un-blurs in
            b = kb(bg, 1.0 + 0.03 * (t - LOGO_T + 0.7) / (DUR - LOGO_T + 0.7), 0.5, 0.5, out=size).convert('RGBA')
            im = Image.blend(im, b, ease((t - (LOGO_T - 0.7)) / 0.7))
            a = ease((t - LOGO_T) / 1.0)
            if a > 0:
                z = kb(logo, 1.05 - 0.05 * ease_io(min(1, (t - LOGO_T) / 2.2)), 0.5, 0.5, out=size)
                if a < 1: z = z.filter(ImageFilter.GaussianBlur(8 * (1 - a) ** 1.5))
                alpha_over(im, z, a)
        yield im.convert('RGB')


def encode(work, out_dir, size, portrait, outs):
    raw = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size, '-r', str(FPS), '-i', '-']
    lossless = os.path.join(work, 'opening-%s.mkv' % ('portrait' if portrait else 'land'))
    p = subprocess.Popen(raw + ['-c:v', 'libx264', '-crf', '8', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-threads', '2', lossless], stdin=subprocess.PIPE)
    first = None
    for im in frames(work, size, portrait):
        if first is None: first = im
        p.stdin.write(im.tobytes())
    p.stdin.close(); p.wait()
    first.save(os.path.join(out_dir, 'opening-poster%s.jpg' % ('-portrait' if portrait else '')), quality=86)
    for o in outs:
        path = os.path.join(out_dir, o)
        if o.endswith('.webm'):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', lossless, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '33', '-row-mt', '1', '-threads', '2', '-deadline', 'good', '-cpu-used', '2', path], check=True)
        else:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', lossless, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-maxrate', '2400k', '-bufsize', '4000k',
                            '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-threads', '2', path], check=True)
        print(o, os.path.getsize(path), 'bytes')


if __name__ == '__main__':
    work, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    encode(work, out_dir, (1280, 720), False, ['opening-clip.mp4', 'opening-clip.webm'])
    encode(work, out_dir, (720, 1280), True, ['opening-clip-portrait.mp4', 'opening-clip-portrait.webm'])
