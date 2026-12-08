# Simon 金融知識研究所｜Simon Financial Literacy Lab

> 懂金融、懂融資、懂風險。　網址：https://finance.simonhc.com（2026-12-08 上線）

免費金融與融資教育網站，加上每天台灣時間 07:30 寄出的「Simon 金融早報」。內容只做教育，不推薦個股、不銷售金融商品、不做貸款媒合。

## 目前狀態（2026-12-08）
- ✅ 網站 72 個頁面（規格的 29 個頁面全部完成）、30 篇核心文章、151 個名詞、8 個試算工具
- ✅ 官方資料管線已在 GitHub Actions 實際運行：Fed／ECB RSS、央行與金管會新聞稿、FRED、央行貼放利率
- ✅ 訂閱系統（雙重確認、一鍵退訂、偏好、個資刪除、Webhook、後台）本機端對端測試 27/27 通過
- ✅ 已上線：Cloudflare Workers Builds 自動部署 Worker，GitHub Actions 發布網站與執行資料管線
- ✅ V5.1 品牌視覺升級：99 張開放授權照片圖庫、新聞自動配圖、八大主題頁、10 張公式圖解、社群分享圖、後台圖庫管理（見 MEDIA_LIBRARY.md）
- ⏳ 電子報：寄信服務與後台密碼待站長設定（訂閱表單目前顯示「即將開放」），見 BLOCKERS.md、EMAIL_SETUP.md
- ⏳ 7 天連續排程測試：從 main 排程第一次觸發起算

## 資料夾
| 路徑 | 內容 |
|---|---|
| `src/` | Astro 網站（頁面、元件、30 篇文章、資料 JSON） |
| `public/js/` | 試算公式庫 `fincalc.js`、工具介面、訂閱表單、後台 |
| `pipeline/` | Python 資料管線：來源登錄、擷取、解析、AI 萃取、查證分級、電子報產生 |
| `worker/` | Cloudflare Worker：靜態網站代理、訂閱／退訂 API、寄送、Webhook、後台 API、cron |
| `public/media/` | 圖庫圖檔（由 GitHub Actions「Finance media」產生，勿手動修改） |
| `media-review/` | 候選圖片縮圖總表與 candidates.json（人工挑選用，不發布） |
| `scripts/social_images.py` | 建置時產生社群分享圖 |
| `tests/` | 公式單元測試、瀏覽器 E2E、視覺截圖與指標（tests/visual） |
| `*.md` | 規格與營運文件（見下） |

## 文件
PRD・BRAND_STRATEGY・DESIGN_SYSTEM・MEDIA_LIBRARY・ARCHITECTURE・SOURCE_REGISTRY・DATA_SCHEMA・AI_EXTRACTION_RULES・AUTOMATION_SCHEDULE・EDITORIAL_POLICY・EMAIL_SETUP・SECURITY・DEPLOYMENT・TEST_REPORT・PROJECT_STATE・TASKS・DECISIONS・BLOCKERS・CHANGELOG・progress.csv・.env.example

## 快速開始
見 CLAUDE.md「常用指令」與 DEPLOYMENT.md。
