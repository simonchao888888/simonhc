# CHANGELOG

## 0.1.1 — 2026-12-08（上線）
- finance.simonhc.com 正式上線：Cloudflare Workers Builds 連結 GitHub main 自動部署 Worker；網站由 Finance deploy 發布到 gh-pages-finance。
- 修正：寄信服務與內部金鑰尚未設定時，訂閱 API 回 Cloudflare HTML 500 → 改回 503「即將開放」；所有 API 非同步錯誤改回 JSON；靜態頁每次回應都帶安全標頭（含 HSTS）。
- 訂閱表單在寄信服務未開放時顯示「即將開放」並停用；後台顯示伺服器錯誤訊息。
- 部署前自動補上缺少的內部金鑰（HASH_KEY、EMAIL_ENC_KEY），只新增不覆寫；修正舊 GitHub 工作流程在清單解析失敗時可能覆寫加密金鑰的風險。
- 降低自動 commit：15 分鐘排程只在有實質新內容時 commit（每小時心跳）；網站內容沒變就不重建；Workers Builds 只在 Worker 程式變更時建置。

## 0.1.0 — 2026-12-08
- 新增 finance-lab：Simon 金融知識研究所網站（72 頁）、30 篇文章、151 名詞、8 個試算工具。
- 新增資料管線：Source Registry（20 來源）、FRED／Fed RSS／央行／金管會／ECB 擷取、AI 萃取 Adapter、10 項查證、綠黃紅分級、電子報產生器、週報與月回顧。
- 新增 Cloudflare Worker：訂閱雙重確認、一鍵退訂（RFC 8058）、偏好、個資查詢刪除、內容回報、Webhook（Resend/Brevo）、後台 API、cron 寄送與監控；D1 migration。
- 新增 GitHub Actions：Finance pipeline（每日排程）、Finance deploy（gh-pages-finance）。
- 主站 deploy.yml 加入 paths-ignore，避免互相觸發。
