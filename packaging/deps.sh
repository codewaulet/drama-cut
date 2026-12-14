#!/bin/bash
# Builds run on this Mac with the same Whisper dependency checkout as MeetAI.
set -eu
mkdir -p work/{win,mac} release
cd work
download(){
  if [ ! -e "$2" ]; then curl -fLsS --retry 3 "$1" -o "$2"; fi
  echo "$3  $2" | shasum -a 256 -c -
}
download https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip whisper.zip ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b
download https://github.com/electron/electron/releases/download/v41.10.7/electron-v41.10.7-win32-x64.zip win.zip 43f2f823a263ee7d3ac71282e26c417c9e4417bbefdfa97ede3fde15daf5a46d
download https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-win32-x64.gz win32-x64.gz 450d66226c79405c724e821f291cab0911e934bfa9fa2231adcab587f3e07b50
download https://ffmpeg.org/releases/ffmpeg-8.0.1.tar.xz ffmpeg-8.0.1.tar.xz 05ee0b03119b45c0bdb4df654b96802e909e0a752f72e4fe3794f487229e5a41
gzip -dc win32-x64.gz >win/ffmpeg.exe
unzip -jo whisper.zip 'Release/*.dll' 'Release/whisper-cli.exe' -d win
cd ..
cmake -S ../../MeetAI/frontend/desktop/native/whisper-addon/deps/whisper.cpp -B work/wbuild -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF -DGGML_METAL_EMBED_LIBRARY=ON -DCMAKE_BUILD_TYPE=Release
cmake --build work/wbuild --target whisper-cli -j4
cp work/wbuild/bin/whisper-cli work/mac/
bash build-ffmpeg.sh
bash packaging/prepare.sh
