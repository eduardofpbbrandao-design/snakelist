#!/usr/bin/env python3
"""Logo check: the wordmark rendered for the video (the site's own markup at 4x, transparent) brought down to the site's size,
against the site's own 1x rendering of the same markup (transparent) and the on-page screenshot. Writes a side-by-side image
with a difference map, prints the numbers.   python3 tools/video/logodiff6.py STILLS OUT.jpg [light|dark] [LOGOS_DIR]"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops

st, outp = sys.argv[1], sys.argv[2]; theme = sys.argv[3] if len(sys.argv) > 3 else 'light'
logos = sys.argv[4] if len(sys.argv) > 4 else None
hi = Image.open(os.path.join(st, 'mark-transparent-%s-4x.png' % theme)).convert('RGBA')
lo = Image.open(os.path.join(st, 'mark-transparent-%s-1x.png' % theme)).convert('RGBA')
site = Image.open(os.path.join(st, 'mark-onsite-%s-1x.png' % theme)).convert('RGB')
down = hi.resize(lo.size, Image.LANCZOS)


def premul(im):
    a = np.asarray(im, float); return np.concatenate([a[..., :3] * a[..., 3:4] / 255, a[..., 3:4]], -1)


A, B = premul(down), premul(lo)
diff = np.abs(A - B).max(-1)
ink = (B[..., 3] > 8) | (A[..., 3] > 8)
stats = {'size_1x': lo.size, 'mean_abs_diff_on_logo_pixels': round(float(diff[ink].mean()), 2), 'p95_abs_diff': round(float(np.percentile(diff[ink], 95)), 1),
         'pixels_over_32_levels_pct': round(float((diff[ink] > 32).mean() * 100), 2), 'alpha_coverage_video_vs_site': [round(float(A[..., 3].sum() / 255), 0), round(float(B[..., 3].sum() / 255), 0)]}
# the on-page screenshot vs the video render laid on that same page background (the background = the site shot where the logo is not)
bgfill = Image.fromarray(np.asarray(site)).copy()
comp = bgfill.copy().convert('RGBA'); comp.alpha_composite(down)
pd = np.abs(np.asarray(comp.convert('RGB'), float) - np.asarray(site, float)).max(-1)
stats['onpage_mean_abs_diff_on_logo_pixels'] = round(float(pd[ink].mean()), 2)
print(json.dumps(stats))
k = 3; W, H = lo.size[0] * k, lo.size[1] * k
F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 20)
can = Image.new('RGB', (W * 2 + 60, H * 3 + 200), (16, 30, 21)); d = ImageDraw.Draw(can)
bgc = tuple(int(v) for v in np.asarray(site)[3, 3])
def on(im):
    b = Image.new('RGBA', im.size, bgc + (255,)); b.alpha_composite(im); return b.convert('RGB')
pane = [('VIDEO: site markup rendered at 4x, shown at site size', on(down)), ('SITE: same markup at 1x (browser)', on(lo)),
        ('VIDEO: rendered over the page background', comp.convert('RGB')), ('SITE: on-page screenshot (header)', site)]
for i, (lab, im) in enumerate(pane):
    x = 20 + (i % 2) * (W + 20); y = 40 + (i // 2) * (H + 50)
    d.text((x, y - 28), lab, fill=(168, 201, 180), font=F); can.paste(im.resize((W, H), Image.NEAREST), (x, y))
dm = Image.fromarray(np.clip(diff * 4, 0, 255).astype('uint8')).resize((W, H), Image.NEAREST).convert('RGB')
d.text((20, 40 + 2 * (H + 50) - 28), 'DIFFERENCE x4 (black = identical)  mean %.2f / 255 on logo pixels, %.2f%% of logo pixels differ by > 32' % (stats['mean_abs_diff_on_logo_pixels'], stats['pixels_over_32_levels_pct']), fill=(238, 246, 238), font=F)
can.paste(dm, (20, 40 + 2 * (H + 50)))
big = hi.copy(); bb = on(big).resize((W, int(W * big.height / big.width)), Image.LANCZOS)
d.text((W + 40, 40 + 2 * (H + 50) - 28), 'VIDEO MASTER at 4x (the sharpness the video gets)', fill=(168, 201, 180), font=F)
can.paste(bb.crop((0, 0, W, min(H, bb.height))), (W + 40, 40 + 2 * (H + 50)))
can.save(outp, quality=88)
json.dump(stats, open(outp.rsplit('.', 1)[0] + '.json', 'w'))
