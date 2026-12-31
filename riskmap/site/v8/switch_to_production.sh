#!/usr/bin/env bash
# 建置正式站 V8（public/risk-map/）。業主 2026-12-31 核准換版；說明與退回方式在 docs/V8_REPORT.md。
# site/PRODUCTION_EDITION 是 v8，每日排程照舊執行 python3 site/build_site.py，就會呼叫這支腳本。
# 實價登錄備註只公開到路段；業主若要改回門牌，用 REGISTRY=address bash site/v8/switch_to_production.sh（選擇會記在 site/REGISTRY_PRECISION）。
# 這支腳本只在本機建置，不會自動推送。回復成 V7：echo v7 > site/PRODUCTION_EDITION && python3 site/build_site.py（或 git revert 切換的 commit）。
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -n "${REGISTRY:-}" ] && echo "$REGISTRY" > site/REGISTRY_PRECISION
REG="$(cat site/REGISTRY_PRECISION 2>/dev/null || echo road)"
echo v8 > site/PRODUCTION_EDITION
python3 -m pipeline.v4_build ../public/risk-map/data --registry "$REG"
python3 -c "from pipeline import data_audit as DA; from pipeline.common import ROOT; import collections; o=DA.run(pub=ROOT.parent/'public/risk-map/data', outdir=ROOT/'audit/v8/audit'); print('V8 稽核', len(o), dict(collections.Counter(x['overall'] for x in o)))"
python3 site/v8/build_v8.py --production
NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null || true)}" node site/v8/tools/make_pdf.cjs ../public risk-map || true
python3 site/release_check.py ../public/risk-map
echo "完成：public/risk-map/ 已是 V8（實價登錄精度：$REG）。請跑測試後再 commit、推送 main。"
