#!/usr/bin/env bash
# SnakeList preview film (the 10-scene brief, Dec 2026): builds snakelist-preview-v1.mp4 from the real app.
# Renders stay OUT of the repo (the repo is the public website): everything goes to $W.
#
#   bash tools/video/make.sh [WORKDIR]            # all steps
#   SKIP_CAPTURE=1 bash tools/video/make.sh       # re-edit only (frames already captured)
#
# Steps: 1 serve the repo on 8986; 2 capture each app scene in virtual time (capture/scenes.js, demo profile, no account);
# 3 title cards / lower thirds / credits / thumbnail (cards.js, Outfit OFL); 4 original score + sound effects
# (music.py, numpy synthesis, no samples); 5 edit (edit.py: Ken Burns, dissolves, grade, loudnorm -16 LUFS, H.264/AAC);
# 6 checks + contact sheet (sheet.py).
# Wildlife photos: wild.json (CC BY / CC BY-SA / CC0, credited on screen and in the credits).
set -euo pipefail
cd "$(dirname "$0")/../.."
W="${1:-/tmp/claude-0/s/567477170536/scratchpad/video/v3}"
mkdir -p "$W"
if [ -z "${SKIP_CAPTURE:-}" ]; then
  python3 -m http.server 8986 --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!
  trap 'kill $SRV' EXIT
  sleep 1
  FRAMES="$W/frames" node tools/video/capture/scenes.js
fi
node tools/video/cards.js "$W/cards"
python3 tools/video/music.py "$W/audio"
python3 tools/video/edit.py "$W"
cp "$W/cards/thumbnail.jpg" "$W/snakelist-preview-v1-thumbnail.jpg"
python3 tools/video/sheet.py "$W"
