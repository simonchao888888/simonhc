#!/bin/bash
# 台灣凶宅資料研究所｜Mac 每日更新 安裝程式（可重複執行；重跑等於更新／修復）
# 用法（在要負責每日更新的那台 Mac 的「終端機」貼上一行）：
#   curl -fsSL https://raw.githubusercontent.com/simonchao888888/simonhc/main/riskmap/ops/install_mac.sh | bash
# 解除安裝：bash ~/riskmap-daily/uninstall.sh
set -euo pipefail
BASE="${RISKMAP_HOME:-$HOME/riskmap-daily}"
if [ -n "${RISKMAP_RAW:-}" ]; then RAW="$RISKMAP_RAW"; else
  # 鎖定 main 最新一個提交，避免 GitHub 快取在推送後幾分鐘內混到新舊檔案
  SHA="$(curl -fsSL --max-time 20 -H 'Accept: application/vnd.github.sha' https://api.github.com/repos/simonchao888888/simonhc/commits/main 2>/dev/null || true)"
  if [[ "$SHA" =~ ^[0-9a-f]{40}$ ]]; then RAW="https://raw.githubusercontent.com/simonchao888888/simonhc/$SHA"; else RAW="https://raw.githubusercontent.com/simonchao888888/simonhc/main"; fi
fi
LABEL="com.simonhc.riskmap.daily"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
say() { printf '\n▶ %s\n' "$1"; }

say "1/5 檢查 Python 3"
PY=""
for c in /opt/homebrew/bin/python3 /usr/local/bin/python3 "$(command -v python3 || true)"; do
  [ -n "$c" ] && [ -x "$c" ] || continue
  if [ "$c" = /usr/bin/python3 ] && command -v xcode-select >/dev/null && ! xcode-select -p >/dev/null 2>&1; then continue; fi
  if "$c" -c 'import ssl, json, urllib.request, sys; assert sys.version_info >= (3, 8)' 2>/dev/null; then PY="$c"; break; fi
done
if [ -z "$PY" ]; then
  echo "找不到可用的 Python 3（3.8 以上）。請先在終端機執行：xcode-select --install ，安裝完成後再重跑這一行。"
  exit 1
fi
echo "使用 $PY（$("$PY" -V 2>&1)）"
mkdir -p "$BASE/logs"
echo "$PY" > "$BASE/python_path"

say "2/5 下載程式到 $BASE"
curl -fsSL "$RAW/riskmap/ops/daily_update.sh" -o "$BASE/daily_update.sh"
chmod +x "$BASE/daily_update.sh"
cat > "$BASE/uninstall.sh" <<UN
#!/bin/bash
launchctl bootout gui/\$(id -u) "$PLIST" 2>/dev/null || launchctl unload "$PLIST" 2>/dev/null || true
rm -f "$PLIST"
echo "已停止每日更新。資料夾 $BASE 保留（裡面有審核佇列），不需要可自行刪除。"
UN
chmod +x "$BASE/uninstall.sh"

say "3/5 立即試跑一次（更新程式 + 抓消防署最新公告）"
RISKMAP_RAW="$RAW" bash "$BASE/daily_update.sh" </dev/null || true
LAST="$(ls -1t "$BASE/logs"/*.log | head -1)"
tail -n 25 "$LAST"

say "4/5 設定每天 07:17 自動執行（launchd；睡眠中錯過會在醒來後補跑）"
if [ "$(uname)" = Darwin ]; then
  mkdir -p "$HOME/Library/LaunchAgents"
  cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$BASE/daily_update.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>7</integer><key>Minute</key><integer>17</integer></dict>
  <key>StandardOutPath</key><string>$BASE/logs/launchd.out</string>
  <key>StandardErrorPath</key><string>$BASE/logs/launchd.err</string>
</dict></plist>
PL
  plutil -lint "$PLIST" >/dev/null
  launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST" 2>/dev/null || launchctl load -w "$PLIST"
  launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1 && echo "排程已啟用：$LABEL" || echo "排程狀態無法確認，請截圖這個畫面給 Claude"
else
  echo "（不是 macOS，略過 launchd 設定）"
fi

say "5/5 完成"
OKV="$("$PY" -c "import json;d=json.load(open('$BASE/riskmap/data/state/last_fetch.json'));print('正常' if d['ok'] else '失敗', d['parsed_items'], d['new_candidates'])" 2>/dev/null || echo '失敗 0 0')"
set -- $OKV
cat > "$BASE/安裝結果.txt" <<R
台灣凶宅資料研究所｜每日更新 安裝結果
時間：$(date '+%F %T')
電腦：$(scutil --get ComputerName 2>/dev/null || hostname)
Python：$PY
試跑抓取：$1（讀到 $2 則公告，新候選 $3 筆）
排程：每天 07:17（$LABEL）
待審清單：$BASE/待審核清單.txt
紀錄：$BASE/logs/
R
cat "$BASE/安裝結果.txt"
cp "$BASE/安裝結果.txt" "$HOME/Downloads/凶宅資料每日更新_安裝結果.txt" 2>/dev/null || true
