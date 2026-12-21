# 凶宅研究所（Property Incident Institute）

> 買房之前，先查歷史。｜品牌精神：看懂價差，先算風險。｜by SIMON HC ASSET

母品牌：SimonHC（https://simonhc.com/），屬於 Simon HC Asset 資產研究體系。
品牌使命：透過公開資料、地理資訊、交易揭露及司法實證研究，降低台灣不動產交易資訊不對稱。

正式網址：https://simonhc.com/risk-map/（V3）；預覽版：https://simonhc.com/risk-map-preview/（V4 架構＋V6 介面，見 `V4_RELEASE.md`）。
2026-12-21 起舊名「台灣凶宅資料研究所」「台灣房產事件研究所」「台灣房產事件地圖」統一改為「凶宅研究所」，網址不變。

## 目錄
| 路徑 | 內容 |
|---|---|
| `riskmap/pipeline/` | Python 資料管線（匯入、正規化、分級、去重、隱私檢查、統計、發布） |
| `riskmap/site/build_site.py` | 靜態網站產生器（34 頁），輸出到 `public/risk-map/` |
| `riskmap/site/assets/` | CSS、JS、圖示；`vendor/` 由建置時從 node_modules 複製 MapLibre、ECharts |
| `riskmap/migrations/` | Cloudflare D1 schema（尚未在雲端建立） |
| `riskmap/tests/` | 單元測試、端對端測試、截圖、壓力測試 |
| `riskmap/data/` | 原始資料（raw）、行政區界（geo）、審核佇列、檢查點 |
| `riskmap/backup_v1/` | V1 頁面備份與 SHA256 |
| `riskmap/docs/` | 本資料夾（所有規格與報告） |

## 一鍵重建
```bash
cd riskmap
npm ci                                   # MapLibre、ECharts、Lucide、Playwright（只需第一次）
python3 -m pipeline.run build            # 資料 → public/risk-map/data/
python3 site/build_site.py               # 網頁 → public/risk-map/
python3 docs/gen_docs.py                 # 由資料重新產生 DATA_SOURCES／DATA_COVERAGE／DATABASE_SCHEMA
python3 -m unittest tests.test_pipeline  # 16 個資料測試
node tests/e2e.mjs http://localhost:8766/risk-map/   # 43 項功能測試（需先在 public/ 起本機伺服器）
python3 -m unittest tests.test_ops_scripts  # Mac 每日更新腳本靜態檢查（6 項）
bash tests/ops_e2e.sh                    # Mac 每日更新安裝程式端對端模擬（23 項）
```
本機預覽：`cd public && python3 -m http.server 8766`，開 http://localhost:8766/risk-map/

Staging 版（全部連結指向 index.html，可在檔案預覽環境瀏覽）：`python3 site/build_site.py --staging --out /tmp/staging/risk-map`

## 每日更新
Mac 一行安裝：`curl -fsSL https://raw.githubusercontent.com/simonchao888888/simonhc/main/riskmap/ops/install_mac.sh | bash`（每天 07:17 抓消防署公告 → 審核佇列，**不會自動公開**；每週檢查開放資料新年度）。細節見 DEPLOYMENT.md。

## 文件索引
AUDIT_V1・PRD_V2・ARCHITECTURE・DESIGN_SYSTEM・DATA_SOURCES・DATA_COVERAGE・DATA_GOVERNANCE・DATABASE_SCHEMA・API_SPEC・DEPLOYMENT・COST_ESTIMATION・LEGAL_REVIEW_CHECKLIST・UI_REVIEW・TEST_REPORT・BLOCKERS・CHANGELOG・progress.json
