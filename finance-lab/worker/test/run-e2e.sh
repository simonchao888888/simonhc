#!/usr/bin/env bash
# 乾淨的本機 D1 → 套用 migration → 啟動 wrangler dev → 跑 E2E → 關閉
set -euo pipefail
cd "$(dirname "$0")/.."
pkill -f "wrangler dev" 2>/dev/null || true; sleep 1
rm -rf .wrangler/state
npx wrangler d1 migrations apply simon-finance-dev --env dev --local >/dev/null
npx wrangler dev --env dev --local --port 8787 > /tmp/wrangler.log 2>&1 &
PID=$!
for i in $(seq 1 60); do curl -sf localhost:8787/api/health >/dev/null && break; sleep 1; done
set +e; node test/e2e.mjs; RC=$?; set -e
kill $PID 2>/dev/null || true; pkill -f "wrangler dev" 2>/dev/null || true
exit $RC
