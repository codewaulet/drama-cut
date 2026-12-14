#!/bin/bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
base=work/v2
out=release
mkdir -p "$out" "$base/base/film" "$base/base/notices"
mac="$base/Drama Cut.app"
win="$base/Windows"
if [[ ! -x "$mac/Contents/Resources/app/bin/ffmpeg" || ! -f "$win/resources/app/bin/ffmpeg.exe" ]]; then echo "Сначала подготовьте окружение через packaging/rebuild.sh"; exit 1; fi
# Synchronize only source directories so files removed in a new version cannot survive a rebuild.
for app in "$base/base" "$mac/Contents/Resources/app" "$win/resources/app"; do
  for source in studio assets; do
    rsync -a --delete --exclude=.DS_Store "$source/" "$app/$source/"
  done
  rsync -a --delete --include=world.js --include=worlds.js --exclude='*' film/ "$app/film/"
done
cp film/{world,worlds}.js "$base/base/film/"
cp package.json "$base/base/"
cp packaging/NOTICE.txt "$base/base/notices/"
cp packaging/START.txt "$win/START.txt"
cp packaging/START.txt "$out/"
ditto "$base/base" "$mac/Contents/Resources/app"
ditto "$base/base" "$win/resources/app"
plutil -replace CFBundleShortVersionString -string "$version" "$mac/Contents/Info.plist"
plutil -replace CFBundleVersion -string "$version" "$mac/Contents/Info.plist"
codesign --force --deep --sign - "$mac"
codesign --verify --deep --strict "$mac"
if [[ -e "$out/Drama Cut.app" ]]; then
  backup=$(mktemp -d work/previous-build.XXXXXXXX)
  mv "$out/Drama Cut.app" "$backup/"
fi
ditto "$mac" "$out/Drama Cut.app"
if [[ "${1:-}" = test ]]; then exit; fi
archive=$(mktemp -d "$PWD/work/bundle.XXXXXXXX")
trap 'rm -rf "$archive"' EXIT
cd "$base"
ditto -c -k --zlibCompressionLevel 1 --keepParent 'Drama Cut.app' "$archive/Drama-Cut-$version-Mac-arm64.zip" &
pid=$!
(cd Windows; zip -q -1 -r "$archive/Drama-Cut-$version-Win-x64.zip" . -x '*.DS_Store')
wait "$pid"
cd ../../release
mv "$archive"/*.zip .
shasum -a 256 "Drama-Cut-$version-Mac-arm64.zip" "Drama-Cut-$version-Win-x64.zip" > SHA256SUMS
