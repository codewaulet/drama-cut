#!/bin/bash
# Prepare the native toolchains from an earlier internal build on Apple Silicon.
set -euo pipefail
mkdir -p work release
if [[ $# -eq 0 ]]; then
  root=$(mktemp -d work/bootstrap.XXXXXXXX)
  trap 'rm -rf "$root"' EXIT
  gh release download -R codewaulet/drama-cut -D "$root" -p 'Drama-Cut-*-Mac-arm64.zip' -p 'Drama-Cut-*-Win-x64.zip' -p SHA256SUMS
  (cd "$root"; shasum -a 256 -c SHA256SUMS)
  set -- "$root"/*-Mac-arm64.zip "$root"/*-Win-x64.zip
fi
if [[ $# -ne 2 || ! -f "$1" || ! -f "$2" ]]; then
  echo 'Передайте два проверенных архива, сначала Mac, затем Windows.'
  exit 1
fi
d=work/v2
if [[ -d "$d" ]]; then
  echo 'Окружение work/v2 уже существует. Используйте npm run build или переместите work/v2 для замены окружения.'
  exit 1
fi
mkdir -p "$d/base"/{film,bin}
ditto -x -k "$1" "$d"
unzip -qo "$2" -d "$d/Windows"
app="$d/Drama Cut.app/Contents/Resources/app"
codesign --verify --deep --strict "$d/Drama Cut.app"
ditto "$app/notices" "$d/base/notices"
ditto "$app/node_modules" "$d/base/node_modules"
cp "$app/bin/seed.bin" "$d/base/bin/seed.bin"
bash packaging/build.sh
