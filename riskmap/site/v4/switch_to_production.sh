#!/usr/bin/env bash
# 業主核准後才執行：把 V7（V4 架構＋V7 介面）切換為正式站（public/risk-map/）。執行前請先讀 docs/V7_REPORT.md「切換正式站」。
# 一步完成：寫入 site/PRODUCTION_EDITION（v7），之後每日排程照舊執行 python3 site/build_site.py 也會建置 V7，不會被 V3 覆蓋。
# 這支腳本只在本機建置，不會自動推送；確認測試通過後再 commit、push。回滾：刪除 site/PRODUCTION_EDITION 後執行
#   python3 -m pipeline.run build && python3 site/build_site.py（或 git revert 切換的 commit）。
set -euo pipefail
cd "$(dirname "$0")/../.."
echo v7 > site/PRODUCTION_EDITION
python3 -m pipeline.v4_build ../public/risk-map/data
python3 -c "from pipeline import data_audit as DA; from pipeline.common import ROOT; import collections; o=DA.run(pub=ROOT.parent/'public/risk-map/data', outdir=ROOT/'audit/v4/audit'); print('V4 稽核', len(o), dict(collections.Counter(x['overall'] for x in o)))"
python3 site/v4/build_v4.py --production
NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null || true)}" node site/v4/tools/make_pdf.cjs ../public risk-map || true
echo "完成：public/risk-map/ 已是 V7（site/PRODUCTION_EDITION=v7）。請跑測試（見 docs/V7_REPORT.md）後再 commit、推送 main。"
