#!/usr/bin/env sh
# Builds the demo into space-build/: one index.html made from demo/page.html, demo/styles.css and
# demo/js/*.js (joined in name order), plus the images and the Hugging Face Space files.
set -eu
cd "$(dirname "$0")/.."
for marker in '<!-- styles.css -->' '<!-- js/*.js -->'; do
  grep -qxF -- "$marker" demo/page.html || { echo "demo/page.html has no line: $marker" >&2; exit 1; }
done
rm -rf space-build
mkdir -p space-build
cp space/README.md space/Dockerfile space/server.py docs/assets/courthouse-ascii-hero.jpg docs/assets/mark.svg space-build/
{
  sed '/^<!-- styles.css -->$/,$d' demo/page.html
  cat demo/styles.css
  sed '1,/^<!-- styles.css -->$/d; /^<!-- js\/\*.js -->$/,$d' demo/page.html
  awk 1 demo/js/*.js   # awk 1 ends every file with a newline, so one file cannot run into the next
  sed '1,/^<!-- js\/\*.js -->$/d' demo/page.html
} > space-build/index.html
echo "Built space-build/"
