#!/bin/bash
set -eu
d=work/v2
mkdir -p "$d/base"/{film,bin} release/v2
src="release/Drama Cut.app/Contents/Resources/app"
ditto 'release/Drama Cut.app' "$d/Drama Cut.app"
unzip -qo release/Drama-Cut-Win-x64.zip -d "$d/Windows"
ditto "$src/notices" "$d/base/notices"
ditto "$src/node_modules" "$d/base/node_modules"
cp "$d/seed.bin" "$d/base/bin/seed.bin"
cp "$d/codex-LICENSE" "$d/uv/uv-LICENSE" "$d/base/notices/"
for sys in mac win; do
 if [[ "$sys" = mac ]]; then
   app="$d/Drama Cut.app/Contents/Resources/app"
   cli="$d/darwin-arm64/package/vendor/aarch64-apple-darwin"
   cp "$d/uv/uv-aarch64-apple-darwin/uv" "$app/bin/"
   plutil -replace CFBundleShortVersionString -string 2.0.0 "$d/Drama Cut.app/Contents/Info.plist"
 else
   app="$d/Windows/resources/app"
   cli="$d/win32-x64/package/vendor/x86_64-pc-windows-msvc"
   cp "$d/uv/uv.exe" "$app/bin/"
 fi
 rm -f "$app/bin/model.bin"
 ditto "$cli" "$app/bin/cli"
done
