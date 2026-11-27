#!/usr/bin/env bash
# 版本升級、檢查、掃描、提交並推送網站。
# 用法：bash scripts/deploy.sh patch|minor|major "變更說明"
#       bash scripts/deploy.sh --current "變更說明"   （不升級版本，直接發佈目前版本）
set -euo pipefail
cd "$(dirname "$0")/.."

USAGE='用法：bash scripts/deploy.sh patch|minor|major "變更說明"
      bash scripts/deploy.sh --current "變更說明"'

if [[ $# -ne 2 ]]; then
  echo "$USAGE" >&2; exit 2
fi
PART="$1"; MESSAGE="$2"
case "$PART" in
  patch|minor|major|--current) ;;
  *) echo "$USAGE" >&2; exit 2 ;;
esac

node --check i18n.js
node --check account.js
node --check admin.js
node --check app.js
node --check compose.js
node --check namehymn.js
node --check section-nav.js
node --check model-picker.js
node --check install.js
node --check config.js

if [[ "$PART" == "--current" ]]; then
  VERSION=$(python3 -c 'import json;print(json.load(open("version.json"))["version"])')
else
  VERSION=$(python3 scripts/bump_version.py "$PART" "$MESSAGE")
fi

FILES=(i18n.js account.js admin.js app.js compose.js namehymn.js section-nav.js model-picker.js install.js docs config.js index.html style.css md.js 404.html privacy.html sw.js manifest.webmanifest manifest-en.webmanifest favicon.svg favicon.ico icons assets data scripts version.json CHANGELOG.md CREDITS.md README.md .gitignore)
STAGE=()
for f in "${FILES[@]}"; do
  [[ -e "$f" ]] && STAGE+=("$f")
done
git add -- "${STAGE[@]}"

while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  case "$f" in
    i18n.js|account.js|admin.js|app.js|compose.js|namehymn.js|section-nav.js|model-picker.js|install.js|docs/*|config.js|index.html|style.css|md.js|404.html|privacy.html|sw.js|manifest.webmanifest|manifest-en.webmanifest|favicon.svg|favicon.ico|icons/*|assets/*|version.json|CHANGELOG.md|CREDITS.md|README.md|.gitignore|data/*|scripts/*) ;;
    *) echo "拒絕提交非預期檔案：$f" >&2; exit 1 ;;
  esac
done < <(git diff --cached --name-only)

if command -v gitleaks >/dev/null 2>&1; then
  echo "執行 gitleaks 掃描（僅已暫存變更）…"
  if gitleaks help git >/dev/null 2>&1; then
    gitleaks git --staged --redact --no-banner
  else
    gitleaks protect --staged --redact -v
  fi
fi

if ! git diff --cached --quiet; then
  git commit -q -m "v${VERSION} ${MESSAGE}"
else
  echo "沒有需要提交的變更"
fi
git push origin main
echo "已推送 v${VERSION}；GitHub Pages 約 1–2 分鐘後更新"
