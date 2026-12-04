#!/usr/bin/env python3
"""Contact sheet of frames:  python3 video/sheet.py OUT.jpg FRAME [FRAME ...] [--cols 4] [--w 640]
FRAME may be an image file or a directory (all its .jpg/.png). Each tile is labelled with its file name."""
import sys, os
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
cols, w = 4, 640
if '--cols' in args: i = args.index('--cols'); cols = int(args[i + 1]); del args[i:i + 2]
if '--w' in args: i = args.index('--w'); w = int(args[i + 1]); del args[i:i + 2]
out, items = args[0], []
for a in args[1:]:
    if os.path.isdir(a): items += [os.path.join(a, f) for f in sorted(os.listdir(a)) if f.endswith(('.jpg', '.png'))]
    else: items.append(a)
h = int(w * 9 / 16)
rows = (len(items) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * (h + 22)), (18, 22, 20))
d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 15)
except Exception: font = None
for k, f in enumerate(items):
    im = Image.open(f).convert('RGB'); im.thumbnail((w, h))
    x, y = (k % cols) * w, (k // cols) * (h + 22)
    sheet.paste(im, (x, y + 22))
    d.text((x + 6, y + 3), os.path.basename(os.path.dirname(f)) + '/' + os.path.basename(f), fill=(200, 230, 200), font=font)
sheet.save(out, quality=88)
print(out, len(items), 'frames')
