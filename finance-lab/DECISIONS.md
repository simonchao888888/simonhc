# 技術與產品決策紀錄

| 日期 | 決策 | 理由 |
|---|---|---|
| 2026-12-08 | 放在 simonhc repo 的 `finance-lab/` 子資料夾、獨立分支 `feat/finance-lab` | 無法在此環境建立新 repo；沿用既有 GitHub 帳號與 Cloudflare 流程；以 paths 篩選讓兩站部署互不影響 |
| 2026-12-08 | Astro 靜態網站（而非 Next.js） | 規格要求「優先沿用現有架構」；simonhc.com 已用 Astro，零伺服器成本、速度快、SEO 佳 |
| 2026-12-08 | Cloudflare Worker＋D1（而非 PostgreSQL） | 與主站一致、免費額度足夠、無需維運資料庫；D1 提供 Time Travel 備份 |
| 2026-12-08 | 排程用 GitHub Actions＋Worker cron（不用 Mac mini 常駐） | 規格要求不依賴 Claude Code 對話；Mac mini 斷電或睡眠不影響；Worker cron 準時寄送 |
| 2026-12-08 | 名單只在 D1，寄送由 Worker 執行 | 管線與 AI 永遠接觸不到 Email，符合「不得將正式訂閱名單傳送給 AI」 |
| 2026-12-08 | Python 管線只用標準函式庫 | Actions 免安裝、攻擊面小 |
| 2026-12-08 | 預設郵件 Adapter：Resend；備援 Brevo | Resend 批次 API 與 Svix 簽章最完整；免費版每日 100 封只適合測試 |
| 2026-12-08 | 無 AI 金鑰時採規則萃取（只發布官方標題＋連結） | 不得假設訂閱含 API 額度；寧可少寫也不捏造 |
| 2026-12-08 | 每 15 分鐘檢查核心來源，有變動才 commit | 符合規格頻率，同時避免 repo 被大量自動 commit 灌爆 |
| 2026-12-08 | 指標「資料延遲」門檻：日資料 14 天、月資料 100 天、季資料 200 天；政策利率屬事件型不判延遲 | 依官方發布時差設定，避免把正常發布落差誤標為延遲 |
| 2026-12-08 | 美元兌新台幣暫用 FRED DEXTAUS 並註明 | 立即可用的官方序列；央行收盤匯率端點待接 |
| 2026-12-08 | 一鍵退訂：GET 只導到確認頁、POST 才執行 | 避免信箱安全掃描器預取連結誤退訂；POST 符合 RFC 8058 |
| 2026-12-08 | 30 篇文章由 3 個子代理人平行撰寫並逐篇查證官方來源 | 加速；所有文章 reviewed=false 待真人審閱 |
| 2026-12-08 | 搜尋用 Pagefind | 靜態全文索引、支援中文、零伺服器 |
| 2026-12-08 | 主站 deploy.yml 加 paths-ignore | 防止金融站資料每 15 分鐘觸發主站重建 |
| 2026-12-08 | Worker 改用 Cloudflare Workers Builds 部署（不靠 GitHub Actions＋API Token） | 用 Simon 已登入的 Cloudflare 連結 GitHub 即可，不必另建有 DNS 權限的 API Token；push 到 main 自動部署 |
| 2026-12-08 | Workers Builds 監看路徑只設 `finance-lab/worker/*` | 資料管線與主站每天大量 commit；不限制會每次都重建、耗用免費建置分鐘數 |
| 2026-12-08 | 資料表由 Worker 首次請求自動建立 | Workers Builds 只執行 deploy，不跑 migration；CREATE TABLE IF NOT EXISTS 可重複執行 |
| 2026-12-08 | 內部金鑰在部署時於 Cloudflare 端自動產生（只新增、不覆寫） | 沒有人需要看到或保管這兩把金鑰；讀不到清單就不動，避免覆寫導致 Email 無法解密 |
| 2026-12-08 | 15 分鐘排程只在有實質變動時 commit，另每小時一次心跳 | 時間戳與分數每次都會變；心跳讓 Worker 監控（3 小時門檻）知道管線仍在運作 |
| 2026-12-08 | 寄信服務未設定時，訂閱表單直接顯示「即將開放」 | 先上線再設定寄信；不讓訪客白填 Email，也不假裝已寄出 |
