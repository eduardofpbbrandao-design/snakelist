#!/usr/bin/env python3
"""Contact sheet of the v7 preview, one frame every STEP seconds, labelled with the time; plus its checks (streams, colour tags,
loudness / true peak with ebur128, black and frozen stretches).   python3 tools/video/sheet7.py FILM.mp4 OUT.jpg [STEP=0.5]  (as sheet6.py)"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

film, outp = sys.argv[1], sys.argv[2]; step = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film], capture_output=True, text=True).stdout)
ts = [round(i * step, 2) for i in range(int(dur / step) + 1) if i * step < dur - 0.02]
cols, w, h = 6, 400, 225
rows = (len(ts) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * (h + 26)), (16, 30, 21)); d = ImageDraw.Draw(S)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf', 16)
except Exception: font = ImageFont.load_default()
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf', 'fps=%g,scale=%d:%d' % (1 / step, w, h), os.path.join(tmp, '%04d.png')], check=True)
    files = sorted(os.listdir(tmp))
    for k, t in enumerate(ts):
        if k >= len(files): break
        c, r = k % cols, k // cols
        S.paste(Image.open(os.path.join(tmp, files[k])).convert('RGB'), (c * w, r * (h + 26) + 26))
        d.text((c * w + 6, r * (h + 26) + 4), '%.1f s' % t, fill=(168, 201, 180), font=font)
S.save(outp, quality=82)
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,color_space,color_primaries,color_transfer,color_range,sample_rate,channels',
                      '-of', 'compact', film], capture_output=True, text=True).stdout.strip())
r = subprocess.run(['ffmpeg', '-nostats', '-i', film, '-vf', 'blackdetect=d=0.1:pix_th=0.06,freezedetect=n=0.002:d=1.0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('\n'.join(l.strip() for l in r.splitlines() if 'black_start' in l or 'freeze_start' in l or 'freeze_duration' in l or l.strip().startswith(('I:', 'Peak:', 'LRA:'))))
