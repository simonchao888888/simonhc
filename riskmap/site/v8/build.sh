#!/usr/bin/env bash
# V8 預覽版完整建置（在 riskmap/ 執行）：資料 → 稽核 → 網站 → PDF → 一致性檢查。輸出到 public/risk-map-preview/（noindex）。
# 只動預覽站；正式站由 site/PRODUCTION_EDITION 決定（2026-12-31 起是 v8），由 site/v8/switch_to_production.sh 建置。
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -m pipeline.v4_build ../public/risk-map-preview/data --registry road
python3 -c "from pipeline import data_audit as DA; from pipeline.common import ROOT; import collections; o=DA.run(pub=ROOT.parent/'public/risk-map-preview/data', outdir=ROOT/'audit/v8/audit'); print('V8 稽核', len(o), dict(collections.Counter(x['overall'] for x in o)))"
python3 site/v8/build_v8.py
NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null || true)}" node site/v8/tools/make_pdf.cjs ../public risk-map-preview || true
python3 site/release_check.py ../public/risk-map-preview
