#!/bin/sh
# Draws the toolbar and store icons from HEY's mark (assets/icon-source.png, 512x512) with macOS `sips`.
set -eu
cd "$(dirname "$0")/.."
mkdir -p assets/icons
for size in 16 32 48 128; do
  sips -s format png -z "$size" "$size" assets/icon-source.png --out "assets/icons/icon-$size.png" >/dev/null
done
ls -l assets/icons
