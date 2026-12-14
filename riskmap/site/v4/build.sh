#!/usr/bin/env bash
# V4 預覽版完整建置（在 riskmap/ 執行）：資料 → 稽核 → 網站 → PDF
# 正式站（V3）不受影響：正式資料仍由 python3 -m pipeline.run build、python3 site/build_site.py 產生。
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -m pipeline.v4_build
python3 -c "from pipeline import data_audit as DA; from pipeline.common import ROOT; import collections; o=DA.run(pub=ROOT.parent/'public/risk-map-preview/data', outdir=ROOT/'audit/v4/audit'); print('V4 稽核', len(o), dict(collections.Counter(x['overall'] for x in o)))"
python3 site/v4/build_v4.py
NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null || true)}" node site/v4/tools/make_pdf.cjs ../public risk-map-preview || true
