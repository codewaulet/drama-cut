#!/bin/bash
set -eu
for f in release/v2/*.zip; do unzip -tq "$f"; done
ditto -x -k release/v2/Drama-Cut-2-Mac-arm64.zip work/v2/unpacked
mac='work/v2/unpacked/Drama Cut.app'
codesign --verify --deep --strict "$mac"
python3 tests/windows.py
npm test
node tests/smoke.mjs "$mac/Contents/MacOS/Electron"
node tests/interaction.mjs "$mac/Contents/MacOS/Electron"
python3 tests/check-output.py
(cd release/v2; shasum -a 256 ./*.zip >SHA256SUMS)
