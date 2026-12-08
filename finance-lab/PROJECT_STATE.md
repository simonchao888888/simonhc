# PROJECT_STATE（最後更新 2026-12-08 17:45 台北）

- **已上線**：https://finance.simonhc.com（2026-12-08 17:16 台北首次部署）。
- 程式在 `main`：PR #2（上線 V0.1）、PR #3（上線修正）。之後一律從 main 開分支；**main 有變更就會自動上線**。
- 網站：GitHub Actions「Finance deploy」建置 72 頁 → `gh-pages-finance` 分支 → Worker 從 raw.githubusercontent 讀取（Worker 與上游各快取 5 分鐘）。上線時 40 個網址實測正常（頁面 200、不存在頁面 404、API 404 為 JSON）。
- Worker：Cloudflare **Workers Builds** 連結 GitHub main（根目錄 `/finance-lab/worker`、監看路徑 `finance-lab/worker/*`、部署命令 `npx wrangler deploy`、預覽分支建置關閉）；自訂網域 finance.simonhc.com；D1 `simon-finance`；Cron 23:30 UTC 寄送、每 5 分鐘續寄、每小時監控。PR #3 部署版本 0b325f69（Workers Builds 檢查通過）。
- 內部金鑰 HASH_KEY／EMAIL_ENC_KEY：每次部署前由 `worker/scripts/ensure-secrets.mjs` 檢查，缺少才在 Cloudflare 端產生。PR #3 是第一次帶這個檢查的部署，**尚待確認**是否已產生（看 Cloudflare 建置紀錄的 `[ensure-secrets]` 行，或 `/api/health` 的 `features.report` 是否為 true）。
- 電子報：寄信服務未設定（Simon 決定稍後處理）→ 訂閱表單顯示「即將開放」；寄送總開關關閉。後台密碼 ADMIN_TOKEN 也尚未設定。
- 資料管線：workflow 已在 main，但合併後約 30 分鐘仍未見 GitHub 排程觸發（新排程首次觸發常有延遲）；資料停在 13:40 的分支實測結果。Worker 每小時監控會因此記錄一筆 `pipeline_stale` 警示，排程開始後資料即恢復更新。
- 目前任務：確認排程開始執行、commit 頻率符合預期（15 分鐘排程只在有實質新內容時 commit，否則每小時一次心跳）。
- 下一個任務：Simon 完成寄信設定（EMAIL_SETUP.md）→ 真實寄送測試；7 天排程測試；T1、T2 台灣指標。
