# CHANGELOG

## 0.2.0 — 2026-12-08（V5.1 品牌視覺升級，功能分支 feat/finance-visual）
- 首頁主視覺：左側深海軍藍文字區、右側台北天際線照片、底部玻璃質感訂閱帶；H1「金融知識，是你最重要的無形資產。」；搜尋與訂閱在桌機、平板、手機都在第一屏。
- 圖庫（Media Asset Library）：97 張開放授權照片（首頁主視覺 3、八大主題 94，每個主題 8–19 張）＋8 張品牌預設封面；每張含 20 個必填欄位、作者與授權；AVIF／WebP／JPEG 多尺寸，縮圖 ≤150KB、主視覺 ≤350KB。
- 八大主題頁（/topics/）、主題卡片、文章封面（30 篇不重複）、新聞配圖引擎（同機構優先、主題與標籤相關度、新聞不用 AI 照片）、同頁不重複用圖。
- 十張以公式計算的金融圖解（SVG／HTML），標示假設條件、公式與依據。
- 電子報：封面圖與新聞小圖（JPEG、ALT、署名、關閉圖片仍可讀）、每期 OG 圖。
- 社群分享圖：每篇文章 1200×630、1080×1080、1080×1920，另有首頁、主題、電子報 OG 圖（建置時產生，不自動發布）。
- 後台圖庫管理（/admin/media/）：搜尋、篩選、授權與使用頻率、人工換圖與重新分類；一次性設定中心新增 Pexels／Unsplash／AI 圖片服務。
- 圖片來源與授權頁（/credits/）、MEDIA_LIBRARY.md。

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
