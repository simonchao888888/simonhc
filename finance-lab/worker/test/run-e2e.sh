#!/usr/bin/env bash
# 乾淨的本機 D1 → 套用 migration → 啟動 wrangler dev → 跑 E2E → 關閉
set -euo pipefail
cd "$(dirname "$0")/.."
pkill -f "wrangler dev" 2>/dev/null || true; sleep 1
rm -rf .wrangler/state
# 不跑 migration：驗證 Worker 首次啟動會自動建立資料表
npx wrangler dev --env dev --local --test-scheduled --port 8787 > /tmp/wrangler.log 2>&1 &
PID=$!
for i in $(seq 1 60); do curl -sf localhost:8787/api/health >/dev/null && break; sleep 1; done
set +e; node test/e2e.mjs; RC=$?; node test/crm.e2e.mjs; RC2=$?; [ $RC2 -ne 0 ] && RC=$RC2; node test/renewal.e2e.mjs; RC3=$?; [ $RC3 -ne 0 ] && RC=$RC3; node test/interior.e2e.mjs; RC4=$?; [ $RC4 -ne 0 ] && RC=$RC4; node test/renovation.e2e.mjs; RC5=$?; [ $RC5 -ne 0 ] && RC=$RC5; set -e
kill $PID 2>/dev/null || true; pkill -f "wrangler dev" 2>/dev/null || true
exit $RC
