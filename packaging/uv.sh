set -eu
mkdir -p work/v2/uv
cd work/v2/uv
base=https://github.com/astral-sh/uv/releases/download/0.12.7
for name in uv-x86_64-pc-windows-msvc.zip uv-aarch64-apple-darwin.tar.gz; do
 curl -fsSL --retry 2 "$base/$name" -o "$name"
 curl -fsSL --retry 2 "$base/$name.sha256" -o "$name.sha256"
 shasum -a 256 -c "$name.sha256"
done
tar xf uv-aarch64-apple-darwin.tar.gz
unzip -qo uv-x86_64-pc-windows-msvc.zip
curl -fsSL https://raw.githubusercontent.com/astral-sh/uv/0.12.7/LICENSE-MIT -o uv-LICENSE
