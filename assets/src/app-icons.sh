#!/bin/sh
# Renders the home-screen icons from app-icon.html with headless Chrome.
set -e
cd "$(dirname "$0")/../.."
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=$1,$1 \
  --screenshot="public/icons/$2" "file://$PWD/assets/src/app-icon.html?pad=$3" 2>/dev/null; }
# headless Chrome will not draw a window under about 500 px, so every size is rendered at 512 and scaled down
shot 512 icon-512.png 0.62
shot 512 icon-maskable-512.png 0.5
sips -z 192 192 public/icons/icon-512.png --out public/icons/icon-192.png >/dev/null
sips -z 180 180 public/icons/icon-512.png --out public/icons/apple-touch-icon.png >/dev/null
