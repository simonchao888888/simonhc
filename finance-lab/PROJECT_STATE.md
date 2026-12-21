# PROJECT_STATE（最後更新 2026-12-21 台北）

## V9.2＋V8.0（分支 `feat/finance-v80`，PR #24，待 Simon 合併上線）
- 設計母版：Simon_Finance_V9_UI_Kit/demo.html。Token 與元件在 src/styles/fin.css 末段「V9.2 設計母版」（v9- 前綴，DOM 結構同 demo）。首頁依規格 13 區重排（src/pages/index.astro）。
- 銀行 VIP：src/data/banks.json（69 筆研究種子，名錄基準存保 2026-11-30；研究初稿・待 Simon 審核）、src/lib/banks.ts、/bank-vip/（搜尋、篩選、最多 4 家比較）、/bank-vip/<代碼>/（五大類欄位，未查得顯示「尚未查得公開資訊」）、/bank-vip/rankings/（只排公開入門門檻）。每日 18:00 pipeline/banks.py 監測官方頁內容雜湊（bank_watch.json），不自動改寫權益。
- 圖片：分類封面 src/lib/catphoto.ts；人工設定 src/data/media_overrides.json（港口與歷史債券圖 archive；當舖／合會／汽車／法律照片為專屬分類）。盤點 docs/IMAGE_AUDIT_V92.md。
- 美債：財政部 CSV → Fed H.15 → FRED 三層；V8.0 其餘見 docs/V80_REPORT.md；V9.2 交付見 docs/V92_REPORT.md。


## V7.0 增量優化（分支 `feat/finance-v53`，PR #7）
- 先讀 docs/FEATURE_MATRIX.md（功能完成度矩陣）。
- 電子報 12/10–12/14 沒有產生：GitHub 06:30 排程被略過，且備援排程在未合併的 PR #7 裡。已加自我補產生（05:00 後任一擷取工作發現今日電子報不存在就產生；07:20 後補產生的只發網頁版、不寄送）。


## V6.0 融資百科（同一分支 `feat/finance-v53`，PR #7 一併包含 V5.3＋V6.0）
- 十二大分類、60 種工具資料庫、20 套工具、槓桿實驗室、四個專區已完成並測試；誠實評分 84/100。
- 資料庫來源：research/instruments.py（修改後執行 `python3 research/instruments.py` 重新產生 JSON）。


## V5.3 品質衝刺（功能分支 `feat/finance-v53`）
- V5.2（PR #6）已於 2026-12-09 10:35 合併上線並驗證。
- V5.3 內容見 CHANGELOG 0.4.0、TEST_REPORT「V5.3」、docs/DATA_VERIFICATION.md、docs/IMAGE_MATCHING.md。誠實評分 84/100。


## V5.2 營運品質升級（功能分支 `feat/finance-v52`，待 Simon 合併上線）
- V5.1（PR #5）已於 2026-12-08 合併上線並驗證。
- V5.2 內容見 CHANGELOG 0.3.0 與 TEST_REPORT「V5.2」。新指標已在功能分支以 GitHub Actions 對真實官方端點執行成功（run 48210771960，20 項中 19 項有資料，台灣 GDP 仍為端點驗證中）。
- 仍需 Simon 設定：GH_DISPATCH_TOKEN、郵件服務（RESEND_API_KEY＋網域驗證）、營運主體、AI 金鑰（選用，付費）、ADMIN_TOKEN。見 BLOCKERS 第一節。


## V5.1 品牌視覺升級（功能分支 `feat/finance-visual`，待合併上線）
- 首頁主視覺改版：左側深海軍藍文字區（H1「金融知識，是你最重要的無形資產。」、搜尋、八大主題快捷、信任標語）＋右側台北天際線照片，底部玻璃質感訂閱帶；桌機、平板、手機的搜尋與訂閱都在第一屏。
- 圖庫：97 張開放授權照片（Wikimedia Commons、Openverse）＋8 張程式繪製的品牌預設封面，每張 20 個必填欄位、作者與授權；人工目視挑選（media-review/ 縮圖總表）→ catalog.json → GitHub Actions「Finance media」自動下載、裁切、轉檔、去重。細節見 MEDIA_LIBRARY.md。
- 新聞配圖：資料管線 media 階段（每次 events 之後）產生 media_assignments.json；同機構建築優先、不用其他機構照片、主題與標籤相關度排序、新聞不用 AI 照片；網站同頁不重複。
- 新頁面：/topics/（八大主題）、/topics/<主題>/、/credits/（圖片來源與授權）、/admin/media/（圖庫管理）。文章 30 篇各有不重複封面；10 張以公式計算的金融圖解；電子報封面與新聞小圖；社群分享圖（建置時產生，不自動發布）。
- Worker 新增 media_overrides（後台換圖與重新分類）與 /media/ 一年快取；合併到 main 後由 Workers Builds 自動部署。

- **已上線**：https://finance.simonhc.com（2026-12-08 17:16 台北首次部署）。
- 程式在 `main`：PR #2（上線 V0.1）、PR #3（上線修正）。之後一律從 main 開分支；**main 有變更就會自動上線**。
- 網站：GitHub Actions「Finance deploy」建置 72 頁 → `gh-pages-finance` 分支 → Worker 從 raw.githubusercontent 讀取（Worker 與上游各快取 5 分鐘）。上線時 40 個網址實測正常（頁面 200、不存在頁面 404、API 404 為 JSON）。
- Worker：Cloudflare **Workers Builds** 連結 GitHub main（根目錄 `/finance-lab/worker`、監看路徑 `finance-lab/worker/*`、部署命令 `npx wrangler deploy`、預覽分支建置關閉）；自訂網域 finance.simonhc.com；D1 `simon-finance`；Cron 23:30 UTC 寄送、每 5 分鐘續寄、每小時監控。PR #3 部署版本 0b325f69（Workers Builds 檢查通過）。
- 內部金鑰 HASH_KEY／EMAIL_ENC_KEY：每次部署前由 `worker/scripts/ensure-secrets.mjs` 檢查，缺少才在 Cloudflare 端產生。PR #3 是第一次帶這個檢查的部署，**尚待確認**是否已產生（看 Cloudflare 建置紀錄的 `[ensure-secrets]` 行，或 `/api/health` 的 `features.report` 是否為 true）。
- 電子報：寄信服務未設定（Simon 決定稍後處理）→ 訂閱表單顯示「即將開放」；寄送總開關關閉。後台密碼 ADMIN_TOKEN 也尚未設定。
- 資料管線：17:54 在 main 手動執行一次 collect 成功（9 個來源全部正常；10/12 指標有資料，台灣 CPI 更新到 2026-11 的 2.53%）→ 自動 commit → 網站自動重建。接著手動跑一次 events 驗證：只有時間戳變動 → 不 commit → 網站略過重建（正式環境驗證通過）。**GitHub 排程本身尚未在 main 觸發**；同 repo 主站的排程實測常延遲 1–2 小時、甚至略過（見 BLOCKERS T8）。
- 目前任務：觀察 GitHub 排程開始在 main 觸發；寄信開放前要先解決排程延遲（BLOCKERS T8 的建議做法）。
- 下一個任務：Simon 完成寄信設定（EMAIL_SETUP.md）→ 真實寄送測試；7 天排程測試；T1、T2 台灣指標。
