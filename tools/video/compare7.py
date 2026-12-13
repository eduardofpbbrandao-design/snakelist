#!/usr/bin/env python3
"""v7 checks, part 2:
  bvsnew  side-by-side sheet "previous Preview B | new v7 preview" at matching moments (opening, transition, product, ending)
          python3 tools/video/compare7.py bvsnew B.mp4 V7.mp4 OUT.jpg
  colour  writes a compare6.py spec: frames of the v7 MP4 decoded by Chromium (tools/video/grab6.js) next to the browser captures
          they were made from (the species page still, the map and checklist recordings = browser screenshots), with sample points
          placed through the same camera boxes edit7.py uses; then run tools/video/compare6.py on it
          python3 tools/video/compare7.py colour W GRABDIR OUT_SPEC.json
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))


def grab(film, t, size=(800, 450)):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, 'f.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % t, '-i', film, '-frames:v', '1', f], check=True)
        return Image.open(f).convert('RGB').resize(size, Image.LANCZOS)


def bvsnew(b, v, outp):
    PAIRS = [('Opening', 1.5, 1.5, 'B: the site\'s photo screen, logo + words small on it', 'new: documentary photo, slow push-in, species lower third'),
             ('Second photo', 2.3, 4.3, 'B: still the photo screen', 'new: the Eyelash Viper, push-in, credit'),
             ('Into the product', 2.95, 5.6, 'B: photo and checklist blended for 0.7 s', 'new: the photo shrinks into the same photo on its page'),
             ('Product shot 1', 4.0, 7.6, 'B: whole checklist width, small type', 'new: species page framed, words whole'),
             ('Between UI shots', 6.1, 8.4, 'B: checklist and species page blended', 'new: hard cut on the bar line, map'),
             ('Action', 5.5, 12.4, 'B: Mark Seen, the same screen', 'new: Mark Seen, count 12 -> 13, label'),
             ('Ending', 10.5, 16.5, 'B: logo 38 % of the width (measured), small words', 'new: logo 53 % of the width, larger tagline + address')]
    try:
        F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 24); Fs = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 19)
    except Exception:
        F = Fs = ImageFont.load_default()
    Wd, Hd = 800, 450
    S = Image.new('RGB', (2 * Wd + 60, 70 + len(PAIRS) * (Hd + 74)), (16, 30, 21)); d = ImageDraw.Draw(S)
    d.text((20, 20), 'Previous Preview B (left)  vs  new combined preview v7 (right), same moments in the story', fill=(238, 246, 238), font=F)
    y = 70
    for (lab, tb, tv, cb, cv) in PAIRS:
        d.text((20, y), '%s  -  B %.1f s  |  v7 %.1f s' % (lab, tb, tv), fill=(155, 224, 124), font=F)
        d.text((20, y + 30), cb, fill=(168, 201, 180), font=Fs); d.text((Wd + 40, y + 30), cv, fill=(168, 201, 180), font=Fs)
        S.paste(grab(b, tb), (20, y + 58)); S.paste(grab(v, tv), (Wd + 40, y + 58))
        y += Hd + 74
    S.save(outp, quality=80); print('wrote', outp)


def colour(work, grabdir, specp):
    sys.argv = ['edit7', work, grabdir]
    sys.path.insert(0, HERE)
    import edit7 as E
    film = os.path.join(os.path.dirname(grabdir.rstrip('/')), 'out', 'snakelist-preview-v7.mp4') if not os.environ.get('FILM') else os.environ['FILM']
    T = {'page': 8.25, 'map': 8.7, 'seen': 13.25, 'end': 16.6}
    subprocess.run(['node', os.path.join(HERE, 'grab6.js'), grabdir, film + ':' + ','.join('%.2f' % t for t in T.values())], check=True)
    g = lambda t: os.path.join(grabdir, 'snakelist-preview-v7@%.2f.png' % t)

    def v(box, css):   # CSS px -> video px through a camera box
        k = 1920 / box[2]; return [round((css[0] - box[0]) * k, 1), round((css[1] - box[1]) * k, 1)]
    rows = []
    # species page (still, dsf 3; the page still is padded by PADT CSS px on top inside edit7, the site image is not)
    tp = T['page']; bx = E.page_box(tp)
    site = os.path.join(work, 'frames', 'page', 'ui.png')
    pts = [('page background', (200, 540)), ('info card surface', (1150, 140)), ('View on map button', (780, 425)), ('Venomous pill', (770, 138)), ('photo (species page)', (300, 300))]
    rows.append({'label': 'Species page (%.2f s)' % tp, 'video': g(tp), 'site': site, 'vcrop': None, 'scrop': [int(bx[0] * 3), max(0, int(bx[1] * 3)), int(bx[2] * 3), int(bx[2] * 27 / 16)],
                 'points': [[n, v(bx, c), [c[0] * 3, c[1] * 3]] for n, c in pts]})
    # map (recording frames are browser screenshots at 3x)
    tm = T['map']; click = E.B3 + E.BEAT; rt = tm - click + 1.1; i = int(round(rt * 30))
    bx = E.zoombox(E.MAP0, E.MAP1, E.INOUT(E.clamp((tm - (click + 0.25)) / (E.B4 - click - 0.25))))
    site = os.path.join(work, 'frames', 'map', '%05d.jpg' % i)
    pts = [('sea', (500, 150)), ('country with records', (780, 236)), ('land without records', (1000, 400)), ('panel surface', (340, 300))]
    rows.append({'label': 'Range map (%.2f s)' % tm, 'video': g(tm), 'site': site, 'scrop': [int(bx[0] * 3), int(bx[1] * 3), int(bx[2] * 3), int(bx[2] * 27 / 16)],
                 'points': [[n, v(bx, c), [c[0] * 3, c[1] * 3]] for n, c in pts]})
    ts = T['seen']; click = E.B4 + E.BEAT; rt = ts - click + 1.1; i = int(round(rt * 30))
    bx = E.zoombox(E.SEEN0, E.SEEN1, E.EASE(E.clamp((ts - E.B4) / (E.HIT - E.B4))))
    site = os.path.join(work, 'frames', 'seen', '%05d.jpg' % i)
    pts = [('page background', (900, 300)), ('search field', (600, 94)), ('card surface', (250, 560)), ('Seen button', (396, 628))]
    rows.append({'label': 'Checklist after Mark Seen (%.2f s)' % ts, 'video': g(ts), 'site': site, 'scrop': [int(bx[0] * 3), int(bx[1] * 3), int(bx[2] * 3), int(bx[2] * 27 / 16)],
                 'points': [[n, v(bx, c), [c[0] * 3, c[1] * 3]] for n, c in pts]})
    json.dump({'title': 'v7 preview frames (decoded by Chromium) vs the browser captures they were made from', 'rows': rows}, open(specp, 'w'), indent=1)
    print('spec', specp)


if __name__ == '__main__':
    if sys.argv[1] == 'bvsnew': bvsnew(*sys.argv[2:5])
    else: colour(*sys.argv[2:5])
