#!/usr/bin/env bash
# 重新產生網站資料並推上 GitHub Pages；資料有變動時一併更新後台 Worker。
# 用法：bash scripts/refresh.sh                  （直接重建＋推送）
#       bash scripts/refresh.sh --wait PID        （先等某個註解工作結束，再等語料匯出更新）
#       bash scripts/refresh.sh --wait-progress   （輪詢註解進度，完成後再等語料匯出更新）
set -euo pipefail
cd "$(dirname "$0")/.."
EXPORT="${CORPUS_EXPORT:-/workspace/daniel/corpus/export}"
PROGRESS="${ANNOTATION_PROGRESS:-/workspace/daniel/corpus/annot/annotate_all_progress.json}"
WORKER_DIR="${WORKER_DIR:-/workspace/hymn-translation-worker}"

wait_for_manifest() {
  local end="$1"
  echo "等待 manifest.json 更新（最多 90 分鐘）…"
  for _ in $(seq 1 90); do
    M=$(stat -c %Y "$EXPORT/manifest.json" 2>/dev/null || echo 0)
    [[ "$M" -ge "$end" ]] && break
    sleep 60
  done
  # 匯出寫完後再多等一下，避免讀到寫到一半的檔案
  sleep 60
  if [[ "$(stat -c %Y "$EXPORT/manifest.json" 2>/dev/null || echo 0)" -lt "$end" ]]; then
    echo "manifest.json 未更新，請先手動跑 export_corpus.py" >&2
    exit 1
  fi
}

if [[ "${1:-}" == "--wait" && -n "${2:-}" ]]; then
  PID="$2"; echo "等待工作 $PID 結束…"
  while kill -0 "$PID" 2>/dev/null; do sleep 60; done
  END=$(date +%s); echo "工作已結束"
  wait_for_manifest "$END"
elif [[ "${1:-}" == "--wait-progress" ]]; then
  while :; do
    if [[ ! -f "$PROGRESS" ]]; then
      echo "找不到註解進度檔 $PROGRESS" >&2; exit 1
    fi
    DONE=$(python3 -c 'import json,sys; print(int(json.load(open(sys.argv[1])).get("done", 0)))' "$PROGRESS")
    TODO=$(python3 -c 'import json,sys; print(int(json.load(open(sys.argv[1])).get("todo", 0)))' "$PROGRESS")
    [[ "$TODO" -gt 0 && "$DONE" -ge "$TODO" ]] && break
    PM=$(stat -c %Y "$PROGRESS" 2>/dev/null || echo 0)
    NOW=$(date +%s)
    if [[ "$PM" -gt 0 ]] && (( NOW - PM > 21600 )); then
      echo "註解進度已超過 6 小時未更新（done ${DONE}/${TODO}），停止等待。" >&2; exit 1
    fi
    echo "等待註解進度（${DONE}/${TODO}）…"; sleep 60
  done
  END=$(date +%s); echo "註解已完成（${DONE}/${TODO}）"
  wait_for_manifest "$END"
fi

# 先與遠端同步，避免覆蓋其他版本的網站變更
git pull --ff-only -q origin main
python3 scripts/build_data.py
if [[ -n "$(git status --porcelain data)" ]]; then
  N=$(python3 -c 'import json;print(json.load(open("data/meta.json"))["counts"]["annotations"])')
  NEW_VERSION=$(python3 scripts/bump_version.py patch "資料自動更新（註解 ${N} 筆）")
  git add -A data version.json CHANGELOG.md sw.js
  git commit -q -m "v${NEW_VERSION} 資料自動更新"
  git push -q origin main
  echo "已推送（v${NEW_VERSION}）；GitHub Pages 約 1–2 分鐘後更新"

  if [[ -d "$WORKER_DIR" && -d .private ]]; then
    mkdir -p "$WORKER_DIR/private/handbooks"
    cp -f .private/isaiah.json .private/rhymes.json "$WORKER_DIR/private/"
    [[ -f .private/lexicon.json ]] && cp -f .private/lexicon.json "$WORKER_DIR/private/"
    [[ -f .private/official.json ]] && cp -f .private/official.json "$WORKER_DIR/private/"
    rm -rf "$WORKER_DIR/private/handbooks"
    mkdir -p "$WORKER_DIR/private/handbooks"
    cp -f .private/handbooks/* "$WORKER_DIR/private/handbooks/"
    (
      cd "$WORKER_DIR"
      git pull --ff-only -q origin main
      python3 scripts/build_handbook_digests.py
      python3 build_admin.py
      PATH="/home/box/.local/node22/bin:$PATH" npx wrangler deploy
    )
    echo "已更新後台資料並部署 Worker"
  elif [[ ! -d "$WORKER_DIR" ]]; then
    echo "找不到 Worker 目錄 $WORKER_DIR，略過部署" >&2
  else
    echo "找不到 .private，略過 Worker 更新" >&2
  fi
else
  echo "資料沒有變動，不需推送或部署"
fi
