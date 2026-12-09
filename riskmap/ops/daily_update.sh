#!/bin/bash
# 台灣凶宅資料研究所｜Mac 每日更新（由 launchd 每天 07:17 執行；也可手動執行）
# 1. 從 GitHub 更新程式與「已收錄事件」清單（失敗就用現有版本）
# 2. 抓消防署災情訊息最新 3 頁 → 新事件只進審核佇列，不會自動公開、不會推送任何東西
# 3. 每週一檢查消防署火災開放資料是否出了新年度檔案
# 4. 有新候選事件或發生錯誤時，跳出 macOS 通知
#
# 相容性規則同 install_mac.sh：必須能在 macOS 內建 bash 3.2 執行；變數一律寫成 ${VAR}。
set -uo pipefail
# 固定用 UTF-8 語系（launchd 預設沒有語系，中文通知會變亂碼）；RISKMAP_LOCALE 只給測試用
export LANG="${RISKMAP_LOCALE:-en_US.UTF-8}" LC_ALL="${RISKMAP_LOCALE:-en_US.UTF-8}"
BASE="${RISKMAP_HOME:-${HOME}/riskmap-daily}"
REPO_RAW="https://raw.githubusercontent.com/simonchao888888/simonhc"
if [ -n "${RISKMAP_RAW:-}" ]; then RAW="${RISKMAP_RAW}"; else
  # 鎖定 main 最新一個提交，避免 GitHub 快取在推送後幾分鐘內混到新舊檔案
  SHA="$(curl -fsSL --max-time 20 -H 'Accept: application/vnd.github.sha' https://api.github.com/repos/simonchao888888/simonhc/commits/main 2>/dev/null || true)"
  case "${SHA}" in ''|*[!0-9a-f]*) SHA="";; esac
  if [ "${#SHA}" = 40 ]; then RAW="${REPO_RAW}/${SHA}"; else RAW="${REPO_RAW}/main"; fi
fi
PY="$(cat "${BASE}/python_path" 2>/dev/null || command -v python3 || true)"
mkdir -p "${BASE}/logs"
LOG="${BASE}/logs/$(date +%Y-%m-%d).log"
exec >>"${LOG}" 2>&1
echo "===== $(date '+%Y-%m-%d %H:%M:%S') 開始 ====="
echo "程式來源： ${RAW}"
# 通知文字以參數傳入（不拼進 AppleScript 程式碼），外部資料不會被當成指令執行
notify() {
  if command -v osascript >/dev/null 2>&1; then
    osascript -e 'on run argv' -e 'display notification (item 1 of argv) with title "台灣凶宅資料研究所"' -e 'end run' "$1" >/dev/null 2>&1 || true
  fi
}

# ---- 1. 自我更新（先下載到暫存，Python 能載入才替換）----
TMP="$(mktemp -d "${TMPDIR:-/tmp}/riskmap.XXXXXXXX")"
ok=1
if curl -fsSL --max-time 30 "${RAW}/riskmap/ops/mac_files.txt" -o "${TMP}/files.txt"; then
  while read -r f || [ -n "${f}" ]; do
    case "${f}" in ''|*..*) continue;; riskmap/*) ;; *) continue;; esac   # 只接受 riskmap/ 底下的檔案
    mkdir -p "${TMP}/$(dirname "${f}")"
    if ! curl -fsSL --max-time 60 "${RAW}/${f}" -o "${TMP}/${f}"; then ok=0; break; fi
  done < "${TMP}/files.txt"
  if ! curl -fsSL --max-time 30 "${RAW}/riskmap/ops/daily_update.sh" -o "${TMP}/daily_update.sh"; then ok=0; fi
else
  ok=0
fi
if [ "${ok}" = 1 ] && (cd "${TMP}/riskmap" && "${PY}" -c "import pipeline.run"); then
  rm -rf "${BASE}/riskmap/pipeline.old"
  if [ -d "${BASE}/riskmap/pipeline" ]; then mv "${BASE}/riskmap/pipeline" "${BASE}/riskmap/pipeline.old"; fi
  mkdir -p "${BASE}/riskmap/data/raw"
  mv "${TMP}/riskmap/pipeline" "${BASE}/riskmap/pipeline"
  mv "${TMP}/riskmap/data/raw/nfa_official_rows.json" "${BASE}/riskmap/data/raw/nfa_official_rows.json"
  if bash -n "${TMP}/daily_update.sh"; then cp "${TMP}/daily_update.sh" "${BASE}/daily_update.sh.next"; fi
  rm -rf "${BASE}/riskmap/pipeline.old"
  echo "程式已更新到 GitHub 最新版"
else
  echo "程式更新失敗，沿用現有版本"
fi
rm -rf "${TMP}"
if [ ! -d "${BASE}/riskmap/pipeline" ]; then
  echo "沒有可用的程式，停止"
  notify "每日更新失敗：程式不存在，請重新安裝"
  exit 1
fi

# ---- 2. 抓消防署災情訊息 ----
cd "${BASE}/riskmap" || exit 1
rm -f data/state/last_fetch.json
"${PY}" -m pipeline.run fetch-notices 3
RES="$("${PY}" -c 'import json
d = json.load(open("data/state/last_fetch.json", encoding="utf-8"))
print(d["new_candidates"], int(d["ok"]))' 2>/dev/null || echo "0 0")"
set -- ${RES}
N="${1:-0}"; OK="${2:-0}"
case "${N}" in ''|*[!0-9]*) N=0;; esac

# ---- 3. 每週一檢查開放資料新年度 ----
NEWYEAR=""
if [ "$(date +%u)" = 1 ] || [ ! -f data/state/opendata_seen.json ]; then
  rm -f data/state/last_opendata.json
  "${PY}" -m pipeline.run check-opendata
  NEWYEAR="$("${PY}" -c 'import json
print("、".join(json.load(open("data/state/last_opendata.json", encoding="utf-8"))["new_year_files"])[:120])' 2>/dev/null || true)"
fi

# ---- 4. 通知與收尾 ----
if [ "${OK}" != 1 ]; then
  notify "今天抓取消防署公告失敗，請看 ~/riskmap-daily/logs"
elif [ "${N}" -gt 0 ]; then
  notify "新增 ${N} 筆待審核事件（尚未公開），清單在 ~/riskmap-daily/待審核清單.txt"
fi
if [ -n "${NEWYEAR}" ]; then notify "消防署火災開放資料有新年度檔案： ${NEWYEAR}"; fi
cp "${BASE}/riskmap/待審核清單.txt" "${BASE}/待審核清單.txt" 2>/dev/null || true
# 下次執行改用新版腳本（執行中的檔案不在執行中被覆寫）
if [ -f "${BASE}/daily_update.sh.next" ]; then
  mv "${BASE}/daily_update.sh.next" "${BASE}/daily_update.sh"
  chmod +x "${BASE}/daily_update.sh"
fi
# 只保留最近 30 天的紀錄
ls -1t "${BASE}/logs"/*.log 2>/dev/null | tail -n +31 | while read -r old; do rm -f "${old}"; done
echo "===== $(date '+%Y-%m-%d %H:%M:%S') 結束（新候選 ${N} 筆，抓取正常=${OK} ）====="
