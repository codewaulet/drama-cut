#!/bin/bash
set -eu
d=work/v2
ditto studio "$d/base/studio"
ditto assets "$d/base/assets"
cp film/{world,worlds}.js "$d/base/film/"
cp package.json "$d/base/"
cp packaging/NOTICE.txt "$d/base/notices/"
cp packaging/START.txt "$d/Windows/START.txt"
cp packaging/START.txt release/v2/
ditto "$d/base" "$d/Drama Cut.app/Contents/Resources/app"
ditto "$d/base" "$d/Windows/resources/app"
codesign --force --deep --sign - "$d/Drama Cut.app"
codesign --verify --deep --strict "$d/Drama Cut.app"
ditto "$d/Drama Cut.app" 'release/v2/Drama Cut.app'
if [[ "${1:-}" = test ]]; then exit; fi
cd "$d"
ditto -c -k --keepParent 'Drama Cut.app' ../../release/v2/Drama-Cut-2-Mac-arm64.zip &
pid=$!
(cd Windows; zip -q -1 -r ../../../release/v2/Drama-Cut-2-Win-x64.zip . -x '*.DS_Store')
wait "$pid"
