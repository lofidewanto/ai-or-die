#!/bin/sh
# Renders tools/preview.html to og-image.jpg (shown by X, LinkedIn, WhatsApp etc.)
# and icon.svg to the PNG icons (macOS, needs Chrome)
cd "$(dirname "$0")" || exit 1
tmp=$(mktemp -d)
shot() { # url size scale output
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --user-data-dir="$tmp/profile" \
    --default-background-color=00000000 --force-device-scale-factor="$3" --window-size="$2" --virtual-time-budget=2000 --screenshot="$4" "$1" >/dev/null 2>&1
}
shot "file://$PWD/preview.html" 1200,630 2 "$tmp/p.png"
sips -z 630 1200 -s format jpeg -s formatOptions 85 "$tmp/p.png" --out ../og-image.jpg >/dev/null

# Phones round the corners themselves, so the touch icon is a full square.
sed 's/ rx="14"//' ../icon.svg > "$tmp/square.svg"
for i in "../icon.svg favicon-32 32" "$tmp/square.svg apple-touch-icon 180"; do
  set -- $i
  printf '<style>body{margin:0}svg{display:block;width:500px;height:500px}</style>%s' "$(cat "$1")" > "$tmp/i.html"
  shot "file://$tmp/i.html" 500,500 1 "$tmp/i.png"
  sips -z "$3" "$3" "$tmp/i.png" --out "../$2.png" >/dev/null
done
rm -r "$tmp"
