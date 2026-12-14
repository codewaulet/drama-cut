#!/bin/bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
base=work/v2
out=release
mkdir -p "$out" "$base/base/film" "$base/base/notices"
mac="$base/Drama Cut.app"
win="$base/Windows"
if [[ ! -x "$mac/Contents/Resources/app/bin/ffmpeg" || ! -f "$win/resources/app/bin/ffmpeg.exe" ]]; then echo "Сначала подготовьте окружение через packaging/rebuild.sh"; exit 1; fi
ditto studio "$base/base/studio"
ditto assets "$base/base/assets"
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
ditto "$mac" "$out/Drama Cut.app"
if [[ "${1:-}" = test ]]; then exit; fi
cd "$base"
ditto -c -k --zlibCompressionLevel 1 --keepParent 'Drama Cut.app' "../../release/Drama-Cut-$version-Mac-arm64.zip" &
pid=$!
(cd Windows; zip -q -1 -r "../../../release/Drama-Cut-$version-Win-x64.zip" . -x '*.DS_Store')
wait "$pid"
cd ../../release
shasum -a 256 "Drama-Cut-$version-Mac-arm64.zip" "Drama-Cut-$version-Win-x64.zip" > SHA256SUMS
