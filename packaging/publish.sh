#!/bin/bash
# Publish only the four files checked by the release verifier.
set -euo pipefail
repo=codewaulet/drama-cut
version=$(node -p "require('./package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ -z "$(git status --porcelain)" ]] || { echo "Сначала сохраните изменения в git"; exit 1; }
[[ "$(gh repo view "$repo" --json visibility --jq .visibility)" = PRIVATE ]]
commit=$(git rev-parse HEAD)
[[ "$commit" = "$(gh api "repos/$repo/commits/main" --jq .sha)" ]] || { echo "Загрузите этот коммит в main"; exit 1; }
if gh release view "v$version" -R "$repo" >/dev/null 2>&1; then
 echo "Версия уже существует. Проверьте релизы и черновики."
 exit 1
fi
previous=$(gh api "repos/$repo/releases/latest" --jq .tag_name)
node -e 'if(!require("./studio/updates.cjs").newer(process.argv[1],process.argv[2].replace(/^v/,"")))throw Error("Увеличьте версию")' "$version" "$previous"
bash tests/check-packages.sh
gh release create "v$version" -R "$repo" --draft --target "$commit" --title "Drama Cut $version" --notes-file packaging/RELEASE.md \
 "release/Drama-Cut-$version-Mac-arm64.zip" "release/Drama-Cut-$version-Win-x64.zip" release/START.txt release/SHA256SUMS
node packaging/verify.mjs --draft
gh release edit "v$version" -R "$repo" --target "$commit" --draft=false --latest
node packaging/verify.mjs --published
[[ "$(gh api "repos/$repo/releases/latest" --jq .tag_name)" = "v$version" ]]
