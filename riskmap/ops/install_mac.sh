#!/bin/bash
# 台灣凶宅資料研究所｜Mac 每日更新 安裝程式（可重複執行；重跑等於更新／修復）
# 用法（在要負責每日更新的那台 Mac 的「終端機」貼上一行）：
#   curl -fsSL https://raw.githubusercontent.com/simonchao888888/simonhc/main/riskmap/ops/install_mac.sh | bash
# 解除安裝：bash ~/riskmap-daily/uninstall.sh
#
# 相容性規則（macOS 內建 /bin/bash 是 3.2 版；tests/test_ops_scripts.py 會自動檢查）：
#   1. 變數一律寫成 ${VAR}（有大括號）。bash 3.2 在 macOS 會把緊接在變數名稱後面的中文／全形符號的位元組
#      當成變數名稱的一部分，搭配 set -u 就會以「unbound variable」中止（2026-12-09 實際發生過）。
#   2. 不使用 bash 4 以後才有的語法。
set -euo pipefail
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
LABEL="com.simonhc.riskmap.daily"
PLIST="${HOME}/Library/LaunchAgents/${LABEL}.plist"
say() { printf '\n▶ %s\n' "$1"; }

say "1/5 檢查 Python 3"
PY=""
SYSPY="$(command -v python3 || true)"
for c in "${RISKMAP_PYTHON:-}" /opt/homebrew/bin/python3 /usr/local/bin/python3 "${SYSPY}"; do
  if [ -z "${c}" ] || [ ! -x "${c}" ]; then continue; fi
  # /usr/bin/python3 在沒裝 Xcode 命令列工具時只是一個會跳安裝視窗的空殼，略過
  if [ "${c}" = /usr/bin/python3 ] && command -v xcode-select >/dev/null 2>&1 && ! xcode-select -p >/dev/null 2>&1; then continue; fi
  if "${c}" -c 'import ssl, json, urllib.request, sys; assert sys.version_info >= (3, 9)' >/dev/null 2>&1; then PY="${c}"; break; fi
done
if [ -z "${PY}" ]; then
  echo "找不到可用的 Python 3（3.9 以上）。請先在終端機執行：xcode-select --install ，安裝完成後再重跑這一行。"
  exit 1
fi
PYV="$("${PY}" -V 2>&1 || true)"
echo "使用 ${PY} （${PYV}）"
mkdir -p "${BASE}/logs"
echo "${PY}" > "${BASE}/python_path"

say "2/5 下載程式到 ${BASE}"
curl -fsSL "${RAW}/riskmap/ops/daily_update.sh" -o "${BASE}/daily_update.sh"
chmod +x "${BASE}/daily_update.sh"
cat > "${BASE}/uninstall.sh" <<UN
#!/bin/bash
launchctl bootout "gui/\$(id -u)" "${PLIST}" 2>/dev/null || launchctl unload "${PLIST}" 2>/dev/null || true
rm -f "${PLIST}"
echo "已停止每日更新。資料夾 ${BASE} 保留（裡面有審核佇列），不需要可自行刪除。"
UN
chmod +x "${BASE}/uninstall.sh"

say "3/5 立即試跑一次（更新程式 + 抓消防署最新公告）"
RISKMAP_RAW="${RAW}" bash "${BASE}/daily_update.sh" </dev/null || true
LAST="$(ls -1t "${BASE}/logs"/*.log 2>/dev/null | head -1 || true)"
if [ -n "${LAST}" ]; then tail -n 12 "${LAST}"; else echo "（沒有產生紀錄檔）"; fi

say "4/5 設定每天 07:17 自動執行（睡眠中錯過會在醒來後補跑）"
SCHED="略過（不是 macOS）"
if [ "$(uname)" = Darwin ]; then
  USER_ID="$(id -u)"
  mkdir -p "${HOME}/Library/LaunchAgents"
  cat > "${PLIST}" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>${BASE}/daily_update.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>7</integer><key>Minute</key><integer>17</integer></dict>
  <key>StandardOutPath</key><string>${BASE}/logs/launchd.out</string>
  <key>StandardErrorPath</key><string>${BASE}/logs/launchd.err</string>
</dict></plist>
PL
  plutil -lint "${PLIST}" >/dev/null
  launchctl bootout "gui/${USER_ID}" "${PLIST}" >/dev/null 2>&1 || true
  SCHED="未啟用"
  for try in 1 2 3; do
    if launchctl bootstrap "gui/${USER_ID}" "${PLIST}" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! launchctl print "gui/${USER_ID}/${LABEL}" >/dev/null 2>&1; then launchctl load -w "${PLIST}" >/dev/null 2>&1 || true; fi
  if launchctl print "gui/${USER_ID}/${LABEL}" >/dev/null 2>&1; then SCHED="已啟用"; fi
  echo "排程：${SCHED}"
else
  echo "（不是 macOS，略過 launchd 設定）"
fi

say "5/5 結果"
RES="$("${PY}" -c 'import json, sys
d = json.load(open(sys.argv[1], encoding="utf-8"))
print("OK" if d["ok"] else "FAIL", d["parsed_items"], d["new_candidates"])' "${BASE}/riskmap/data/state/last_fetch.json" 2>/dev/null || echo "FAIL 0 0")"
set -- ${RES}
R_OK="${1:-FAIL}"; R_ITEMS="${2:-0}"; R_NEW="${3:-0}"
if [ "${R_OK}" = OK ]; then FETCH="正常"; else FETCH="失敗"; fi
HOST="$(scutil --get ComputerName 2>/dev/null || hostname)"
NOW="$(date '+%Y-%m-%d %H:%M:%S')"
cat > "${BASE}/安裝結果.txt" <<R
台灣凶宅資料研究所｜每日更新 安裝結果
時間： ${NOW}
電腦： ${HOST}
Python： ${PY} （${PYV}）
程式版本： ${RAW##*/}
試跑抓取： ${FETCH} （讀到 ${R_ITEMS} 則公告，新候選 ${R_NEW} 筆）
每日排程： ${SCHED} （每天 07:17， ${LABEL} ）
待審清單： ${BASE}/待審核清單.txt
紀錄： ${BASE}/logs/
R
cat "${BASE}/安裝結果.txt"
echo
if [ "${R_OK}" = OK ] && [ "${SCHED}" != "未啟用" ]; then
  echo "✅ 安裝完成：RISKMAP-INSTALL-OK"
  if command -v osascript >/dev/null 2>&1; then
    osascript -e 'on run argv' -e 'display notification (item 1 of argv) with title "台灣凶宅資料研究所"' -e 'end run' "每日更新已安裝，每天 07:17 自動檢查消防署公告。" >/dev/null 2>&1 || true
  fi
else
  echo "⚠️ 安裝未完成：RISKMAP-INSTALL-CHECK （抓取=${FETCH} ，排程=${SCHED} ）。請把這個畫面留著給 Claude 看。"
fi
