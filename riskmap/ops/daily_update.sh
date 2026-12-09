#!/bin/bash
# 台灣凶宅資料研究所｜Mac 每日更新（由 launchd 每天 07:17 執行；也可手動執行）
# 1. 從 GitHub 更新程式與「已收錄事件」清單（失敗就用現有版本）
# 2. 抓消防署災情訊息最新 3 頁 → 新事件只進審核佇列，不會自動公開、不會推送任何東西
# 3. 每週一檢查消防署火災開放資料是否出了新年度檔案
# 4. 有新候選事件或發生錯誤時，跳出 macOS 通知
set -uo pipefail
BASE="${RISKMAP_HOME:-$HOME/riskmap-daily}"
if [ -n "${RISKMAP_RAW:-}" ]; then RAW="$RISKMAP_RAW"; else
  # 鎖定 main 最新一個提交，避免 GitHub 快取在推送後幾分鐘內混到新舊檔案
  SHA="$(curl -fsSL --max-time 20 -H 'Accept: application/vnd.github.sha' https://api.github.com/repos/simonchao888888/simonhc/commits/main 2>/dev/null || true)"
  if [[ "$SHA" =~ ^[0-9a-f]{40}$ ]]; then RAW="https://raw.githubusercontent.com/simonchao888888/simonhc/$SHA"; else RAW="https://raw.githubusercontent.com/simonchao888888/simonhc/main"; fi
fi
PY="$(cat "$BASE/python_path" 2>/dev/null || command -v python3)"
mkdir -p "$BASE/logs"
LOG="$BASE/logs/$(date +%Y-%m-%d).log"
exec >>"$LOG" 2>&1
echo "===== $(date '+%F %T') 開始 ====="
echo "程式來源：$RAW"
notify() { command -v osascript >/dev/null && osascript -e "display notification \"$1\" with title \"台灣凶宅資料研究所\"" >/dev/null 2>&1 || true; }

# ---- 1. 自我更新（先下載到暫存，Python 能載入才替換）----
TMP="$(mktemp -d)"; ok=1
if curl -fsSL --max-time 30 "$RAW/riskmap/ops/mac_files.txt" -o "$TMP/files.txt"; then
  while read -r f; do
    [ -z "$f" ] && continue
    case "$f" in *..*) continue;; riskmap/*) ;; *) continue;; esac   # 只接受 riskmap/ 底下的檔案
    mkdir -p "$TMP/$(dirname "$f")"
    curl -fsSL --max-time 60 "$RAW/$f" -o "$TMP/$f" || { ok=0; break; }
  done < "$TMP/files.txt"
  curl -fsSL --max-time 30 "$RAW/riskmap/ops/daily_update.sh" -o "$TMP/daily_update.sh" || ok=0
else ok=0; fi
if [ $ok = 1 ] && (cd "$TMP/riskmap" && "$PY" -c "import pipeline.run" ); then
  rm -rf "$BASE/riskmap/pipeline.old"; [ -d "$BASE/riskmap/pipeline" ] && mv "$BASE/riskmap/pipeline" "$BASE/riskmap/pipeline.old"
  mkdir -p "$BASE/riskmap/data/raw"
  mv "$TMP/riskmap/pipeline" "$BASE/riskmap/pipeline"
  mv "$TMP/riskmap/data/raw/nfa_official_rows.json" "$BASE/riskmap/data/raw/nfa_official_rows.json"
  bash -n "$TMP/daily_update.sh" && cp "$TMP/daily_update.sh" "$BASE/daily_update.sh.next"
  rm -rf "$BASE/riskmap/pipeline.old"
  echo "程式已更新到 GitHub 最新版"
else
  echo "程式更新失敗，沿用現有版本"
fi
rm -rf "$TMP"
[ -d "$BASE/riskmap/pipeline" ] || { echo "沒有可用的程式，停止"; notify "每日更新失敗：程式不存在，請重新安裝"; exit 1; }

# ---- 2. 抓消防署災情訊息 ----
cd "$BASE/riskmap"
"$PY" -m pipeline.run fetch-notices 3
read -r N OK <<<"$("$PY" -c "import json;d=json.load(open('data/state/last_fetch.json'));print(d['new_candidates'], int(d['ok']))" 2>/dev/null || echo "0 0")"

# ---- 3. 每週一檢查開放資料新年度 ----
NEWYEAR=""
if [ "$(date +%u)" = 1 ] || [ ! -f data/state/opendata_seen.json ]; then
  "$PY" -m pipeline.run check-opendata
  NEWYEAR="$("$PY" -c "import json;print('、'.join(json.load(open('data/state/last_opendata.json'))['new_year_files']))" 2>/dev/null || true)"
fi

# ---- 4. 通知與收尾 ----
if [ "$OK" != 1 ]; then notify "今天抓取消防署公告失敗，請看 ~/riskmap-daily/logs"
elif [ "$N" -gt 0 ]; then notify "新增 $N 筆待審核事件（尚未公開），清單：~/riskmap-daily/待審核清單.txt"; fi
[ -n "$NEWYEAR" ] && notify "消防署火災開放資料有新年度檔案：$NEWYEAR"
cp "$BASE/riskmap/待審核清單.txt" "$BASE/待審核清單.txt" 2>/dev/null || true
# 下次執行改用新版腳本（本次執行中的檔案不在執行中被覆寫）
[ -f "$BASE/daily_update.sh.next" ] && mv "$BASE/daily_update.sh.next" "$BASE/daily_update.sh" && chmod +x "$BASE/daily_update.sh"
ls -1t "$BASE/logs"/*.log 2>/dev/null | tail -n +31 | while read -r old; do rm -f "$old"; done   # 只保留最近 30 天
echo "===== $(date '+%F %T') 結束（新候選 $N 筆，抓取正常=$OK）====="
