#!/bin/bash
# v2 delivery + checks:  bash video/deliver.sh WORKDIR
# - web-optimised copies of the film (H.264 High, 1080p ~10 MB/min and a 720p fallback, +faststart) and a poster JPG
# - checks: ffprobe, blackdetect, ebur128 (integrated loudness + true peak), a frame every 2 s -> contact-sheet.jpg
set -e
W=${1:-/tmp/claude-0/s/567477170536/scratchpad/video2}
HERE=$(cd "$(dirname "$0")" && pwd)
F=$W/snakelist-official-film-v2.mp4
S=$W/snakelist-short-v2.mp4
mkdir -p $W/web
# 1080p web: two-pass ABR at 1250 kb/s video (~9.4 MB/min incl. 128k audio), capped peaks, faststart
ffmpeg -v error -y -i $F -c:v libx264 -preset slow -b:v 1250k -maxrate 2000k -bufsize 3000k -pass 1 -passlogfile $W/web/p1080 -profile:v high -pix_fmt yuv420p -threads 2 -an -f mp4 /dev/null
ffmpeg -v error -y -i $F -c:v libx264 -preset slow -b:v 1250k -maxrate 2000k -bufsize 3000k -pass 2 -passlogfile $W/web/p1080 -profile:v high -pix_fmt yuv420p -threads 2 \
  -c:a aac -b:a 128k -ar 48000 -movflags +faststart $W/web/snakelist-film-v2-1080p-web.mp4
# 720p fallback
ffmpeg -v error -y -i $F -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 24 -maxrate 1200k -bufsize 2400k -profile:v main -pix_fmt yuv420p -threads 2 \
  -c:a aac -b:a 96k -ar 48000 -movflags +faststart $W/web/snakelist-film-v2-720p-web.mp4
# poster: the end card's logo frame (from the master) - 1920x1080 JPG
ffmpeg -v error -y -ss ${POSTER_AT:-81.4} -i $F -frames:v 1 -q:v 2 $W/web/snakelist-film-v2-poster.jpg
rm -f $W/web/p1080*
echo "== files"; ls -la $W/*.mp4 $W/thumbnail.jpg $W/web/ 2>/dev/null
for v in $F $S $W/web/snakelist-film-v2-1080p-web.mp4 $W/web/snakelist-film-v2-720p-web.mp4; do
  echo "== ffprobe $(basename $v)"
  ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,pix_fmt,sample_rate -of compact $v
done
echo "== blackdetect (film)"; ffmpeg -v info -i $F -vf blackdetect=d=0.25:pix_th=0.06 -an -f null - 2>&1 | grep -o 'black_start.*' || echo "no black segments >= 0.25 s"
for v in $F $S; do echo "== ebur128 $(basename $v)"; ffmpeg -v info -i $v -af ebur128=peak=true -f null - 2>&1 | grep -A12 'Summary' | grep -E 'I:|Peak:|LRA:'; done
rm -rf $W/sheet && mkdir -p $W/sheet
ffmpeg -v error -i $F -vf "fps=1/2,scale=640:-1" $W/sheet/f%03d.jpg
python3 $HERE/sheet.py $W/contact-sheet.jpg $W/sheet --cols 6 --w 400
rm -rf $W/sheet-short && mkdir -p $W/sheet-short
ffmpeg -v error -i $S -vf "fps=1/2,scale=270:-1" $W/sheet-short/f%03d.jpg
python3 - "$W" <<'EOF'
import sys, os
from PIL import Image
w = sys.argv[1]; d = os.path.join(w, 'sheet-short'); fs = sorted(os.listdir(d))
ims = [Image.open(os.path.join(d, f)) for f in fs]; tw, th = ims[0].size
sheet = Image.new('RGB', (tw * len(ims), th), (0, 0, 0))
for i, im in enumerate(ims): sheet.paste(im, (i * tw, 0))
sheet.save(os.path.join(w, 'contact-sheet-short.jpg'), quality=88); print('short sheet', len(ims))
EOF
