set -eu
mkdir -p work/base/notices work/base/node_modules/three/{build,examples/jsm/{loaders,geometries,utils}} work/base/bin work/base/film work/Drama.iconset
cp node_modules/three/{LICENSE,package.json} work/base/node_modules/three/
cp node_modules/three/build/three.{module,core}.js work/base/node_modules/three/build/
for file in loaders/GLTFLoader.js geometries/RoundedBoxGeometry.js utils/{BufferGeometryUtils,SkeletonUtils}.js; do cp node_modules/three/examples/jsm/"$file" work/base/node_modules/three/examples/jsm/"$file"; done
cp node_modules/electron/dist/LICENSE work/base/notices/electron.txt
cp node_modules/electron/dist/LICENSES.chromium.html work/base/notices/
cp ../../MeetAI/frontend/desktop/native/whisper-addon/deps/whisper.cpp/LICENSE work/base/notices/whisper-cpp.txt
cp work/ffmpeg-8.0.1/COPYING.{GPLv3,LGPLv2.1} work/base/notices/
curl -fsSL --retry 2 https://raw.githubusercontent.com/openai/whisper/main/LICENSE -o work/base/notices/whisper.txt
cp "$HOME/Library/Application Support/meeting-ai-assistant/models/ggml-large-v3-turbo-q5_0.bin" work/base/bin/model.bin
shasum -a 256 work/base/bin/model.bin
unzip -qo work/win.zip -d work/Windows
mv work/Windows/electron.exe 'work/Windows/Drama Cut.exe'
rm -f work/Windows/resources/default_app.asar
ditto node_modules/electron/dist/Electron.app 'work/Drama Cut.app'
node --input-type=module <<'JS'
import sharp from 'sharp'
const face=await sharp('assets/face.png').resize(900,900,{fit:'cover',position:'top'}).toBuffer()
const cover=await sharp({create:{width:1024,height:1024,channels:4,background:'#19181c'}}).composite([{input:face,gravity:'center'},{input:Buffer.from('<svg width="1024" height="1024"><rect x="36" y="36" width="952" height="952" rx="220" /></svg>'),blend:'dest-in'}]).png().toBuffer()
for(const x of [16,32,128,256,512])for(const j of [1,2])await sharp(cover).resize(x*j).toFile('work/Drama.iconset/icon_'+x+'x'+x+(j===2?'@2x':'')+'.png')
JS
mac="work/Drama Cut.app/Contents"
iconutil -c icns work/Drama.iconset -o "$mac/Resources/electron.icns"
rm -f "$mac/Resources/default_app.asar"
plutil -remove ElectronAsarIntegrity "$mac/Info.plist"
plutil -replace CFBundleDisplayName -string 'Drama Cut' "$mac/Info.plist"
plutil -replace CFBundleName -string 'Drama Cut' "$mac/Info.plist"
plutil -replace CFBundleIdentifier -string 'studio.dramarecord.cut' "$mac/Info.plist"
plutil -replace LSApplicationCategoryType -string 'public.app-category.video' "$mac/Info.plist"
plutil -replace CFBundleShortVersionString -string '1.0.0' "$mac/Info.plist"
echo DONE
