# Simon HC 台灣老屋再生研究所（simonhc.com/old-house/）

## 結構
- `public/old-house/`：純 HTML／CSS／JS（無建置步驟）。`js/data.js` 是所有政策、縣市狀態、模組與 SEO 頁內容（附來源與查核日）。
- 各頁（`/old-house/<route>/index.html`）是 `scripts/old_house/prerender.py` 預先產生的靜態頁，供搜尋引擎索引；載入後由同一套程式接手互動。改了 `js/` 或內容後要重新產生：
  ```bash
  cd public && python3 -m http.server 8811 &   # 另開終端
  python3 scripts/old_house/prerender.py       # 需要 playwright 與 Chrome
  ```
  範本是 `scripts/old_house/template.html`（改頁首頁尾或 meta 時改這裡）。
- 名單 API：`finance-lab/worker/src/renewal.js`（finance.simonhc.com/api/renewal/*），資料表 `migrations/0006_old_house.sql`（renewal_leads／renewal_notify／renewal_spend）。姓名、手機、Email、LINE、地址、說明皆加密。
- 勾選行銷同意且有 Email 者，併入中央名單 `pi-weekly`（雙重確認）。
- 後台：`/old-house/admin/`，用金融後台密碼（ADMIN_TOKEN 或 admin_users）登入；密碼只存在分頁 sessionStorage。
- 通知：Email 經 Resend（ADMIN_ALERT_EMAIL 收新名單通知、客戶收件確認信）；LINE 需設定 `LINE_CHANNEL_TOKEN`、`LINE_ADMIN_TO`，未設定記為 pending_config。

## 測試
- Worker：`cd finance-lab/worker && bash test/run-e2e.sh`（含 `test/renewal.e2e.mjs`）
- 前台＋Worker：本機 wrangler dev（:8787）＋ `public` 於 :8811，執行 `python3 tests/old_house_e2e.py`

## 規則
- 本站不是政府官方申請平台；不得把截止、未開放或預算用罄的補助顯示為可申請；不得使用虛構案件數；沒有資料寫「尚未接入」。
- 測試名單以 `?test=1` 標記，儀表板預設排除。
- 圖片目前全為原創向量插畫；不得以示意圖冒充真實案例。
