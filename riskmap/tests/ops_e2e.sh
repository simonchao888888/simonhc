#!/bin/bash
# Mac 每日更新安裝程式的端對端測試（在 Linux 上模擬 macOS 的關鍵行為）。
# 用法：bash tests/ops_e2e.sh        （在 riskmap/ 目錄；需要 localedef、python3，選用 python3.9）
#
# 模擬內容：
#   * macOS 的 libc 在 UTF-8 語系下把 0x80–0xFF 位元組依 Latin-1 分類（bash 3.2 因此會把中文
#     的第一個位元組當成變數名稱的一部分）。這裡在 LOCPATH 建立 en_US.ISO-8859-1 語系，
#     並用 RISKMAP_LOCALE 讓腳本改用它，bash 就會得到和 macOS 相同的位元組分類。
#   * 假的 uname／launchctl／plutil／scutil／osascript（記錄呼叫參數），用來走完 macOS 分支。
#   * 本機 HTTP 伺服器：一個提供 repo 檔案（代替 GitHub raw），一個提供假的消防署頁面與開放資料 API。
# 所有假資料只存在 /tmp，不會寫進 repo，也不會發布。
set -uo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"; REPO="$(cd "${HERE}/.." && pwd)"
W="$(mktemp -d /tmp/opse2e.XXXXXX)"; PASS=0; FAIL=0
ok() { PASS=$((PASS+1)); echo "PASS  $1"; }
ng() { FAIL=$((FAIL+1)); echo "FAIL  $1"; }
check() { if eval "$2"; then ok "$1"; else ng "$1"; fi; }
cleanup() { kill "${P1:-0}" "${P2:-0}" 2>/dev/null; rm -rf "${W}"; }
trap cleanup EXIT

mkdir -p "${W}/loc" "${W}/bin" "${W}/nfa" "${W}/home"
localedef -i en_US -f ISO-8859-1 "${W}/loc/en_US.ISO-8859-1" 2>/dev/null
SIM=en_US.ISO-8859-1
PY39="$(command -v python3.9 || ls /root/.local/bin/python3.9 2>/dev/null || command -v python3)"

# ---- 假的 macOS 指令 ----
cat > "${W}/bin/uname" <<'X'
#!/bin/bash
echo Darwin
X
cat > "${W}/bin/launchctl" <<'X'
#!/bin/bash
echo "$@" >> "${MOCK_DIR}/launchctl.log"
case "$1" in
  bootout) if [ -f "${MOCK_DIR}/loaded" ]; then rm -f "${MOCK_DIR}/loaded"; exit 0; else exit 3; fi;;
  bootstrap) touch "${MOCK_DIR}/loaded"; exit 0;;
  load) touch "${MOCK_DIR}/loaded"; exit 0;;
  print) [ -f "${MOCK_DIR}/loaded" ];;
esac
X
printf '#!/bin/bash\nexit 0\n' > "${W}/bin/plutil"
printf '#!/bin/bash\necho "Test Mac"\n' > "${W}/bin/scutil"
printf '#!/bin/bash\n[ "$1" = -p ] && echo /Library/Developer/CommandLineTools\n' > "${W}/bin/xcode-select"
cat > "${W}/bin/osascript" <<'X'
#!/bin/bash
python3 -c 'import json,sys; print(json.dumps(sys.argv[1:], ensure_ascii=False))' "$@" >> "${MOCK_DIR}/osascript.log"
X
chmod +x "${W}/bin/"*

# ---- 假的消防署頁面與開放資料 API ----
python3 - "${W}/nfa" <<'PYEOF'
import json, sys
d = sys.argv[1]
def page(rows): return '<table>' + ''.join(f'<tr>\n<td><a href="index.php?code=list&flag=detail&ids=22&article_id={i}" title="x">​{t}</a></td>\n<td>{p}</td>\n</tr>' for i, t, p in rows) + '</table>'
p1 = [(22465, '【工廠火災】【8日02:57彰化縣和美鎮厚北路32巷塑膠射出工廠火災，已撲滅，無傷亡】結報', '115-12-08'),
      (99999, '【住宅火災】【8日09:10測試縣測試鄉測試路住宅火災，已撲滅，1男死亡】測試用假公告', '115-12-08'),
      (22433, '【火災-疑似自殺】【3日20:02臺南市北門區南鯤鯓代天府萬善堂大金爐1民眾疑似自殺死亡】初(結)報', '115-12-04'),
      (22431, '【住宅火災】【3日12:35雲林縣虎尾鎮中興路住宅火災，已撲滅，救出3男送醫皆宣告死亡】更新結報', '115-12-04')]
p2 = [(22430, '【住宅火災】【2日20:16新北市永和區中興街住宅火災，已撲滅，無傷亡】初(結)報', '115-12-02')]
for n, rows in (('p1', p1), ('p2', p2), ('p3', p2)): open(f'{d}/{n}.html', 'w', encoding='utf-8').write(page(rows))
evil = '114年火災統計" & (do shell script "touch /tmp/opse2e_pwned") & "'
json.dump({'result': {'distribution': [{'resourceDescription': '113年火災統計', 'resourceDownloadUrl': 'x'}, {'resourceDescription': evil, 'resourceDownloadUrl': 'y'}]}}, open(f'{d}/ds.json', 'w', encoding='utf-8'), ensure_ascii=False)
PYEOF
(cd "${REPO}" && exec python3 -m http.server 8790 >/dev/null 2>&1) & P1=$!
(cd "${W}/nfa" && exec python3 -m http.server 8791 >/dev/null 2>&1) & P2=$!
sleep 1

# 共同環境：假語系 + 假指令在 PATH 最前面；PYTHONUTF8 讓 Python 不受假語系影響（真的 macOS 是真 UTF-8）
run() {  # run <home> <notice-url-template> <script...>
  local home="$1" tpl="$2"; shift 2
  env -i HOME="${home}" PATH="${W}/bin:/usr/local/bin:/usr/bin:/bin" LOCPATH="${W}/loc" RISKMAP_LOCALE="${SIM}" PYTHONUTF8=1 MOCK_DIR="${W}" \
      no_proxy=localhost,127.0.0.1 RISKMAP_PYTHON="${PY39}" RISKMAP_RAW=http://localhost:8790 \
      RISKMAP_NOTICE_LIST="${tpl}" RISKMAP_DATASET_API=http://localhost:8791/ds.json "$@"
}
GOOD='http://localhost:8791/p{}.html'; DOWN='http://localhost:8799/p{}.html'

# 0. 自我檢查：模擬確實會重現「變數緊接全形符號」的錯誤（否則這個測試沒有意義）
printf 'set -u\nexport LC_ALL="${RISKMAP_LOCALE}"\nX=1\necho "$X（a）"\n' > "${W}/probe.sh"
OUT="$(run "${W}/home" "${GOOD}" bash "${W}/probe.sh" 2>&1)"
check "模擬環境能重現 bash 的變數名稱誤判（unbound variable）" 'echo "${OUT}" | grep -q "unbound variable"'

# A. 全新安裝（Python 3.9、有 1 則新的致死公告）
H="${W}/home"; T0=$(date +%s)
OUT="$(run "${H}" "${GOOD}" bash "${HERE}/ops/install_mac.sh" 2>&1)"; RC=$?
echo "${OUT}" > "${W}/A.out"
check "A 安裝程式結束碼 0" '[ "${RC}" = 0 ]'
check "A 沒有 unbound variable／語法錯誤" '! echo "${OUT}" | grep -Eq "unbound variable|syntax error|command not found"'
check "A 顯示 RISKMAP-INSTALL-OK" 'echo "${OUT}" | grep -q "RISKMAP-INSTALL-OK"'
check "A 使用指定的 Python" 'grep -q "${PY39}" "${H}/riskmap-daily/python_path"'
check "A 讀到 6 則公告、新候選 1 筆" 'grep -q "讀到 6 則公告，新候選 1 筆" "${H}/riskmap-daily/安裝結果.txt"'
check "A 排程已啟用（bootstrap 被呼叫）" 'grep -q "已啟用" "${H}/riskmap-daily/安裝結果.txt" && grep -q "^bootstrap gui/" "${W}/launchctl.log"'
check "A plist 內容正確" 'grep -q "<string>${H}/riskmap-daily/daily_update.sh</string>" "${H}/Library/LaunchAgents/com.simonhc.riskmap.daily.plist" && grep -q "<integer>7</integer>" "${H}/Library/LaunchAgents/com.simonhc.riskmap.daily.plist"'
check "A 待審清單只有測試公告（自殺、無死亡、已收錄都排除）" '[ "$(grep -c "^- " "${H}/riskmap-daily/待審核清單.txt")" = 1 ] && grep -q "article_id=99999" "${H}/riskmap-daily/待審核清單.txt"'
check "A 沒有產生任何公開檔或 git 動作" '[ ! -d "${H}/riskmap-daily/public" ] && [ ! -d "${H}/riskmap-daily/.git" ]'
check "A 通知文字以參數傳遞（AppleScript 程式碼固定）" 'python3 - "${W}/osascript.log" <<PYC
import json, sys
rows = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8")]
fixed = ["-e", "on run argv", "-e", "display notification (item 1 of argv) with title \"台灣凶宅資料研究所\"", "-e", "end run"]
assert rows and all(r[:6] == fixed and len(r) == 7 for r in rows), rows
assert any("do shell script" in r[6] for r in rows), "惡意檔名應該原樣出現在通知文字（當作資料）"
PYC'
check "A 外部資料沒有被當成指令執行" '[ ! -e /tmp/opse2e_pwned ]'

# B. 重複安裝（同一天）：不重複加入、排程重新載入
OUT="$(run "${H}" "${GOOD}" bash "${HERE}/ops/install_mac.sh" 2>&1)"; RC=$?
check "B 重複安裝仍成功" '[ "${RC}" = 0 ] && echo "${OUT}" | grep -q "RISKMAP-INSTALL-OK"'
check "B 新候選 0 筆、佇列仍 1 筆" 'grep -q "新候選 0 筆" "${H}/riskmap-daily/安裝結果.txt" && [ "$(python3 -c "import json;print(len(json.load(open(\"${H}/riskmap-daily/riskmap/data/review_queue_candidates.json\"))))")" = 1 ]'
check "B 先 bootout 再 bootstrap" 'grep -q "^bootout gui/" "${W}/launchctl.log" && [ "$(grep -c "^bootstrap gui/" "${W}/launchctl.log")" = 2 ]'

# C. 模擬 launchd 環境執行每日腳本（沒有 LANG、PATH 只有系統路徑）
: > "${W}/osascript.log"
env -i HOME="${H}" PATH="${W}/bin:/usr/bin:/bin" LOCPATH="${W}/loc" RISKMAP_LOCALE="${SIM}" PYTHONUTF8=1 MOCK_DIR="${W}" no_proxy=localhost,127.0.0.1 \
    RISKMAP_RAW=http://localhost:8790 RISKMAP_NOTICE_LIST="${GOOD}" RISKMAP_DATASET_API=http://localhost:8791/ds.json /bin/bash "${H}/riskmap-daily/daily_update.sh"; RC=$?
LOGF="$(ls -1t "${H}/riskmap-daily/logs"/*.log | head -1)"
check "C launchd 式執行結束碼 0" '[ "${RC}" = 0 ]'
check "C 紀錄檔完整（有結束列、無錯誤）" 'tail -1 "${LOGF}" | grep -q "結束（新候選 0 筆，抓取正常=1 ）" && ! grep -Eq "unbound variable|syntax error|Traceback" "${LOGF}"'
check "C 沒有新事件就不發通知" '[ ! -s "${W}/osascript.log" ]'

# D. 消防署連不上：快速失敗、發通知、安裝程式明確顯示未完成
H2="${W}/home2"; mkdir -p "${H2}"; rm -f "${W}/loaded"; : > "${W}/osascript.log"; T0=$(date +%s)
OUT="$(run "${H2}" "${DOWN}" bash "${HERE}/ops/install_mac.sh" 2>&1)"; RC=$?; T1=$(date +%s)
check "D 顯示 RISKMAP-INSTALL-CHECK（不會假裝成功）" 'echo "${OUT}" | grep -q "RISKMAP-INSTALL-CHECK" && ! echo "${OUT}" | grep -q "RISKMAP-INSTALL-OK"'
check "D 顯示錯誤原因" 'echo "${OUT}" | grep -q "抓取錯誤"'
check "D 60 秒內結束（實際 $((T1-T0)) 秒）" '[ $((T1-T0)) -lt 60 ]'
check "D 發出失敗通知" 'grep -q "抓取消防署公告失敗" "${W}/osascript.log"'

# E. GitHub 連不上：沿用現有程式繼續跑
env -i HOME="${H}" PATH="${W}/bin:/usr/bin:/bin" LOCPATH="${W}/loc" RISKMAP_LOCALE="${SIM}" PYTHONUTF8=1 MOCK_DIR="${W}" no_proxy=localhost,127.0.0.1 \
    RISKMAP_RAW=http://localhost:8799 RISKMAP_NOTICE_LIST="${GOOD}" RISKMAP_DATASET_API=http://localhost:8791/ds.json /bin/bash "${H}/riskmap-daily/daily_update.sh"; RC=$?
check "E 更新失敗時沿用現有版本並完成抓取" 'grep -q "程式更新失敗，沿用現有版本" "${LOGF}" && tail -1 "${LOGF}" | grep -q "抓取正常=1" && [ -d "${H}/riskmap-daily/riskmap/pipeline" ]'

echo; echo "${PASS} passed, ${FAIL} failed"
if [ "${FAIL}" != 0 ]; then echo "--- A 的輸出 ---"; cat "${W}/A.out"; fi
[ "${FAIL}" = 0 ]
