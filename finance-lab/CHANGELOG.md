# CHANGELOG

## 0.1.0 — 2026-12-08
- 新增 finance-lab：Simon 金融知識研究所網站（72 頁）、30 篇文章、151 名詞、8 個試算工具。
- 新增資料管線：Source Registry（20 來源）、FRED／Fed RSS／央行／金管會／ECB 擷取、AI 萃取 Adapter、10 項查證、綠黃紅分級、電子報產生器、週報與月回顧。
- 新增 Cloudflare Worker：訂閱雙重確認、一鍵退訂（RFC 8058）、偏好、個資查詢刪除、內容回報、Webhook（Resend/Brevo）、後台 API、cron 寄送與監控；D1 migration。
- 新增 GitHub Actions：Finance pipeline（每日排程）、Finance deploy（gh-pages-finance）。
- 主站 deploy.yml 加入 paths-ignore，避免互相觸發。
