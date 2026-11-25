#!/usr/bin/env bash
# 重新產生網站資料並推上 GitHub Pages。
# 用法：bash scripts/refresh.sh            （直接重建＋推送）
#       bash scripts/refresh.sh --wait PID  （先等某個註解工作結束，再等語料匯出更新，然後重建＋推送）
set -euo pipefail
cd "$(dirname "$0")/.."
EXPORT="${CORPUS_EXPORT:-/workspace/daniel/corpus/export}"
if [[ "${1:-}" == "--wait" && -n "${2:-}" ]]; then
  PID="$2"; echo "等待工作 $PID 結束…"
  while kill -0 "$PID" 2>/dev/null; do sleep 60; done
  END=$(date +%s); echo "工作已結束，等待 manifest.json 更新（最多 90 分鐘）…"
  for _ in $(seq 1 90); do
    M=$(stat -c %Y "$EXPORT/manifest.json" 2>/dev/null || echo 0)
    [[ "$M" -ge "$END" ]] && break; sleep 60
  done
  # 匯出寫完後再多等一下，避免讀到寫到一半的檔案
  sleep 60
  if [[ "$(stat -c %Y "$EXPORT/manifest.json")" -lt "$END" ]]; then
    echo "manifest.json 未在工作結束後更新，請先手動跑 export_corpus.py"; exit 1
  fi
fi
python3 scripts/build_data.py
if [[ -n "$(git status --porcelain data)" ]]; then
  N=$(python3 -c 'import json;print(json.load(open("data/meta.json"))["counts"]["annotations"])')
  NEW_VERSION=$(python3 scripts/bump_version.py patch "資料自動更新（註解 ${N} 筆）")
  git add -A data version.json CHANGELOG.md
  git commit -q -m "v${NEW_VERSION} 資料自動更新"
  git push -q origin main
  echo "已推送（v${NEW_VERSION}）；GitHub Pages 約 1–2 分鐘後更新"
else
  echo "資料沒有變動，不需推送"
fi
