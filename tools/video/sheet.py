#!/usr/bin/env python3
"""Checks for the rendered preview film: a contact sheet with one frame per scene (taken at `at` of the way through the
scene, labelled), ffprobe of the streams, the loudness (ebur128) and any black stretches (blackdetect).

    python3 tools/video/sheet.py WORKDIR [at=0.6]   -> WORKDIR/contact-sheet.jpg, prints the checks
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'timeline.json')))
work = sys.argv[1]; at = float(sys.argv[2]) if len(sys.argv) > 2 else 0.6
film = os.path.join(work, TL['out'])
x = TL['xfade']; t0 = 0.0; marks = []
for i, s in enumerate(TL['scenes']):
    marks.append((s['id'], t0 + s['dur'] * at)); t0 += s['dur'] - x
cols, w, h = 4, 640, 360
rows = (len(marks) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * (h + 30)), (18, 22, 20)); d = ImageDraw.Draw(S)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except Exception: font = ImageFont.load_default()
tmp = os.path.join(work, '_sheet.jpg')
for k, (sid, t) in enumerate(marks):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '%.2f' % t, '-i', film, '-frames:v', '1', '-vf', 'scale=%d:%d' % (w, h), tmp], check=True)
    c, r = k % cols, k // cols
    S.paste(Image.open(tmp), (c * w, r * (h + 30) + 30))
    d.text((c * w + 8, r * (h + 30) + 6), '%d. %s  @%.1fs' % (k + 1, sid, t), fill=(200, 235, 205), font=font)
os.remove(tmp)
S.save(os.path.join(work, 'contact-sheet.jpg'), quality=86)
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,profile,width,height,r_frame_rate,sample_rate,channels',
                      '-of', 'compact', film], capture_output=True, text=True).stdout)
r = subprocess.run(['ffmpeg', '-nostats', '-i', film, '-vf', 'blackdetect=d=0.2:pix_th=0.08', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('\n'.join(l.strip() for l in r.splitlines() if 'blackdetect' in l or l.strip().startswith(('I:', 'Peak:', 'LRA:'))))
