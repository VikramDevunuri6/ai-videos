#!/bin/zsh
# Renders every reel one after another into output/ (one at a time so the laptop stays usable).
set -e
cd "$(dirname "$0")"
mkdir -p output
for id in ${@:-R01 R02 R03 R04 R05 R06 R07 R08}; do
  name=$(ls src/reels | grep "^${id#R}-")
  echo "== rendering $id -> output/$name.mp4"
  npx remotion render "$id" "output/$name.mp4" --concurrency=4 2>&1 | grep -E "Encoded|rror" | tail -1
done
ls -la output
