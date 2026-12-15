#!/usr/bin/env bash
# Build docs/demo.gif from staged agent-browser screenshots (no screencast —
# avoids headless screencast color artifacts). Requires: dist/ built, ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p demo/frames

python3 -m http.server 4173 --directory dist --bind 127.0.0.1 >/tmp/cl-gif-server.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 2

S="--session cl-gif"
agent-browser $S open "http://127.0.0.1:4173/?layer=vibe" >/dev/null
agent-browser $S set viewport 1440 900 >/dev/null
agent-browser $S wait 6000 >/dev/null
agent-browser $S screenshot demo/frames/1-vibe.png >/dev/null

agent-browser $S find text "Comfort (modelled air)" click >/dev/null
agent-browser $S wait 4500 >/dev/null
agent-browser $S screenshot demo/frames/2-comfort.png >/dev/null

# Select a restaurant via the list (first eatery in category-sorted seed)
agent-browser $S eval "document.querySelector('.zone-item')?.click()" >/dev/null
agent-browser $S wait 2500 >/dev/null
agent-browser $S eval "(() => { const p = document.querySelector('.panel'); const d = document.querySelector('.zone-detail'); if (p && d) { const dy = d.getBoundingClientRect().top - p.getBoundingClientRect().top; p.scrollTop += dy - 16; } })()" >/dev/null
agent-browser $S wait 800 >/dev/null
agent-browser $S screenshot demo/frames/3-selected.png >/dev/null

agent-browser $S find text "Pocket" click >/dev/null
agent-browser $S wait 1800 >/dev/null
agent-browser $S screenshot demo/frames/4-pocket.png >/dev/null

agent-browser $S find text "Budget eats" click >/dev/null
agent-browser $S wait 1800 >/dev/null
agent-browser $S screenshot demo/frames/5-intent.png >/dev/null

agent-browser $S find text "Dark map" click >/dev/null
agent-browser $S wait 4000 >/dev/null
agent-browser $S screenshot demo/frames/6-dark.png >/dev/null
agent-browser $S close >/dev/null || true

# 6 stills x 2.2s -> slideshow GIF (960px, 12fps palette)
ffmpeg -y -v error \
  -loop 1 -t 2.2 -i demo/frames/1-vibe.png \
  -loop 1 -t 2.2 -i demo/frames/2-comfort.png \
  -loop 1 -t 2.4 -i demo/frames/3-selected.png \
  -loop 1 -t 2.0 -i demo/frames/4-pocket.png \
  -loop 1 -t 2.0 -i demo/frames/5-intent.png \
  -loop 1 -t 2.4 -i demo/frames/6-dark.png \
  -filter_complex "[0:v]scale=960:-1,fps=12[v0];[1:v]scale=960:-1,fps=12[v1];[2:v]scale=960:-1,fps=12[v2];[3:v]scale=960:-1,fps=12[v3];[4:v]scale=960:-1,fps=12[v4];[5:v]scale=960:-1,fps=12[v5];[v0][v1][v2][v3][v4][v5]concat=n=6:v=1:a=0[vc];[vc]split[q0][q1];[q0]palettegen=max_colors=128[p];[q1][p]paletteuse=dither=bayer" \
  demo/demo.gif
ls -lh demo/demo.gif
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 demo/demo.gif
