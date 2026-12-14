#!/bin/bash
set -eu
mkdir -p work/mac
cd work
test -e ffmpeg-8.0.1.tar.xz || curl -fLsS https://ffmpeg.org/releases/ffmpeg-8.0.1.tar.xz -o ffmpeg-8.0.1.tar.xz
tar xf ffmpeg-8.0.1.tar.xz
cd ffmpeg-8.0.1
./configure --disable-autodetect --enable-videotoolbox --enable-audiotoolbox --enable-zlib --disable-debug --disable-doc --disable-ffprobe --disable-ffplay --disable-network --disable-devices --disable-encoders --enable-encoder=h264_videotoolbox,aac,pcm_s16le,pcm_f32le,png,mjpeg --disable-x86asm
make -j5 ffmpeg
cp ffmpeg ../mac/ffmpeg
