#!/usr/bin/env bash
# 業主核准後才執行：把 V4 切換為正式站（public/risk-map/）。執行前請先讀 docs/V4_RELEASE.md。
# 這支腳本只在本機建置，不會自動推送；確認測試通過後再 commit、push。
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -m pipeline.v4_build ../public/risk-map/data
python3 -c "from pipeline import data_audit as DA; from pipeline.common import ROOT; import collections; o=DA.run(pub=ROOT.parent/'public/risk-map/data', outdir=ROOT/'audit/v4/audit'); print('V4 稽核', len(o), dict(collections.Counter(x['overall'] for x in o)))"
python3 site/v4/build_v4.py --production
NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null || true)}" node site/v4/tools/make_pdf.cjs ../public risk-map || true
echo "完成：public/risk-map/ 已是 V4。下一步：改 docs/DAILY_NEWS_CRAWL.md 第 3 步的建置指令（見 V4_RELEASE.md），跑測試後再推送。"
