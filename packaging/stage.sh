#!/bin/bash
set -eu
cp -R studio assets work/base/
cp package.json work/base/
cp film/{world,worlds}.js work/base/film/
cp packaging/NOTICE.txt build-ffmpeg.sh work/base/notices/
mac="work/Drama Cut.app"
for sys in mac win; do
 if [[ "$sys" = mac ]]; then app="$mac/Contents/Resources/app"; else app=work/Windows/resources/app; fi
 ditto work/base "$app"
 ditto work/$sys "$app/bin"
done
cp packaging/START.txt work/Windows/START.txt
cp packaging/START.txt release/START.txt
codesign --force --deep --sign - "$mac"
codesign --verify --deep --strict "$mac"
