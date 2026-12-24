#!/bin/sh
# Renders tools/preview.html to og-image.jpg, the picture shown by WhatsApp, LinkedIn etc. (macOS, needs Chrome)
cd "$(dirname "$0")" || exit 1
tmp=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
  --window-size=1200,630 --virtual-time-budget=2000 --screenshot="$tmp/p.png" "file://$PWD/preview.html" >/dev/null 2>&1
sips -z 630 1200 -s format jpeg -s formatOptions 88 "$tmp/p.png" --out ../og-image.jpg >/dev/null
rm -r "$tmp"
