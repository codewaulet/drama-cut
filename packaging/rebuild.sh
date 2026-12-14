#!/bin/bash
# Prepare the native toolchains from the existing v2 archives on Apple Silicon.
set -eu
d=work/v2
mkdir -p "$d/base"/{film,bin} release/v2
ditto -x -k "${1:-release/v2/Drama-Cut-2-Mac-arm64.zip}" "$d"
unzip -qo "${2:-release/v2/Drama-Cut-2-Win-x64.zip}" -d "$d/Windows"
app="$d/Drama Cut.app/Contents/Resources/app"
ditto "$app/notices" "$d/base/notices"
ditto "$app/node_modules" "$d/base/node_modules"
cp "$app/bin/seed.bin" "$d/base/bin/seed.bin"
bash packaging/v2.sh
