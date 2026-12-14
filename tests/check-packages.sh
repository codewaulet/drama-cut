#!/bin/bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
mac="release/Drama-Cut-$version-Mac-arm64.zip"
win="release/Drama-Cut-$version-Win-x64.zip"
for f in "$mac" "$win"; do unzip -tq "$f"; done
(cd release; shasum -a 256 -c SHA256SUMS)
cmp packaging/START.txt release/START.txt
mkdir -p work
tmp=$(mktemp -d work/check.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
ditto -x -k "$mac" "$tmp"
app="$tmp/Drama Cut.app"
codesign --verify --deep --strict "$app"
for path in package.json studio assets film/world.js film/worlds.js; do
 diff -qr -x .DS_Store "$path" "$app/Contents/Resources/app/$path"
done
unzip -p "$win" resources/app/package.json | cmp - package.json
python3 tests/windows.py
npm test
unset DRAMA_FIXTURES
node tests/v3.mjs "$app/Contents/MacOS/Electron"
python3 tests/check-output.py
