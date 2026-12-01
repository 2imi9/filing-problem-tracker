#!/usr/bin/env sh
# Builds the demo into space-build/: one index.html made from demo/page.html, demo/styles.css and
# demo/js/*.js (joined in name order), plus the images and the Hugging Face Space files.
set -eu
cd "$(dirname "$0")/.."
rm -rf space-build
mkdir -p space-build
cp space/README.md space/Dockerfile space/server.py docs/assets/courthouse-ascii-hero.jpg docs/assets/mark.svg space-build/
{
  sed '/^<!-- styles.css -->$/,$d' demo/page.html
  cat demo/styles.css
  sed '1,/^<!-- styles.css -->$/d; /^<!-- js\/\*.js -->$/,$d' demo/page.html
  cat demo/js/*.js
  sed '1,/^<!-- js\/\*.js -->$/d' demo/page.html
} > space-build/index.html
echo "Built space-build/"
