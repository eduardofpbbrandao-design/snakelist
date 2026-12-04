#!/bin/bash
# Contact sheet of a video: one frame every STEP seconds.   video/peek.sh VIDEO OUT.jpg [STEP] [COLS] [WIDTH]
set -e
V="$1"; OUT="$2"; STEP="${3:-1}"; COLS="${4:-5}"; WID="${5:-400}"
D="$(mktemp -d /tmp/claude-0/s/567477170536/scratchpad/video/work/peek.XXXXXX)"
ffmpeg -v error -i "$V" -vf "fps=1/$STEP" -q:v 3 "$D/f%03d.jpg"
python3 "$(dirname "$0")/sheet.py" "$OUT" "$D" --cols "$COLS" --w "$WID"
