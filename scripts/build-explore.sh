#!/bin/bash
# Brings Explore over from the iOS app: its map, its places and its pictures (Mac with Xcode's tools).
#   scripts/build-explore.sh [the app's folder, ../baobao unless given]
# FONT=1 also cuts the Chinese font down to the characters it uses (python3 with fonttools and brotli).
set -euo pipefail
cd "$(dirname "$0")/.."
ios=${1:-../baobao} to=src/data/explore tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$ios/App/Resources/Data/explore-map.json" $to/map.json
cp "$ios/App/Resources/Data/explore-places.json" $to/places.json
swiftc -Onone -parse-as-library -o "$tmp/art" scripts/explore-art.swift "$ios"/App/Design/Explore/*.swift
"$tmp/art" $to/art.json
if [ -n "${FONT:-}" ]; then
  python3 -m fontTools.subset "$ios/Shared/Fonts/LXGWWenKaiGB-Baobao.ttf" --text-file=<(cat $to/places.json $to/map.json) --flavor=woff2 --output-file=src/assets/explore-han.woff2
fi
