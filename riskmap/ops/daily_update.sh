#!/bin/bash
# 台灣凶宅資料研究所：每日抓取（Mac mini 用）。只抓消防署災情訊息公告的新事件到審核佇列，不會自動公開、不會推送 GitHub。
set -euo pipefail
REPO="${RISKMAP_REPO:-$HOME/simonhc}"
cd "$REPO/riskmap"
LOG="$REPO/riskmap/data/state/daily-$(date +%Y%m%d).log"
mkdir -p "$(dirname "$LOG")"
{
  echo "== $(date '+%F %T') fetch-notices"
  /usr/bin/env python3 -m pipeline.run fetch-notices 3
  python3 - <<'PY'
import json, pathlib
p = pathlib.Path('data/review_queue_candidates.json')
n = len(json.loads(p.read_text())) if p.exists() else 0
print(f'待審核候選事件：{n} 筆（請人工審核後再執行 build）')
PY
} >> "$LOG" 2>&1
