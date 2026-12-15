#!/usr/bin/env bash
# Record the colored_location demo (WebM + contact sheet) with agent-browser,
# then convert to docs/demo.gif with ffmpeg. Requires: dist/ built, ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p demo

python3 -m http.server 4173 --directory dist --bind 127.0.0.1 >/tmp/cl-demo-server.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 2

S="--session cl-demo"
agent-browser $S open "http://127.0.0.1:4173/?layer=vibe"
agent-browser $S set viewport 1440 900
agent-browser $S wait 5000

agent-browser $S record start demo/demo.webm --cursor --contact-sheet --fps 30
# Comfort layer (triggers live CAMS fetch + NAQI colors)
agent-browser $S find text "Comfort (modelled air)" click
agent-browser $S wait 4500
# Select first zone via its list button (list-mirror parity path)
agent-browser $S eval "document.querySelector('.zone-item')?.click()"
agent-browser $S wait 2500
# Pocket layer (curated bands / unknown-grey)
agent-browser $S find text "Pocket" click
agent-browser $S wait 2000
# Budget-eats intent (ranked list + reasons)
agent-browser $S find text "Budget eats" click
agent-browser $S wait 2000
# Dark map toggle (style swap; overlay layers must carry over)
agent-browser $S find text "Dark map" click
agent-browser $S wait 3000
agent-browser $S record stop
agent-browser $S close || true

ffmpeg -y -v error -i demo/demo.webm -vf "fps=12,scale=960:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer" demo/demo.gif
ls -lh demo/demo.webm demo/demo.gif
