# Houlala 網感剪輯（Worker `houlala-editor`）部署與設定

> **不可使用 `houlala` 這個 Worker 名稱，也不可綁 houlala.win／www.houlala.win。** 這兩者屬於「火辣辣 AI 影像工作室」官網（分支 `houlala-site`），用同名部署會蓋掉官網。剪輯工具的專屬網址是 `edit.houlala.win`。

## 架構
- `public/`：網頁（首頁、剪輯器 `/app/`、會員中心 `/account/`、條款、隱私權）。剪輯、字幕辨識、匯出都在使用者瀏覽器執行，影片不上傳。
- `src/`：Cloudflare Worker，只處理 `/api/*`：註冊登入（Email＋密碼，PBKDF2；可選 Google 登入）、會員方案、綠界付款。
- 資料庫：Cloudflare D1 `houlala`（資料表在第一次請求時自動建立）。

## 第一次上線（Simon 要做的事）
1. **網址**：`https://edit.houlala.win`。houlala.win 網域在 Chua0920 的 Cloudflare 帳號，程式在 simon.chao888 的帳號（已連 GitHub）。做法和官網相同：Chua0920 帳號的轉接 Worker `houlala-edit-proxy`（原始碼 `proxy/worker.js`，綁自訂網域 `edit.houlala.win`）轉到 `houlala-editor.simon-chao888.workers.dev`。平常更新剪輯工具不用動轉接 Worker。
2. **部署**：simon.chao888 帳號的 Worker `houlala-editor` 用 Workers Builds 連結 GitHub，根目錄 `/houlala`，正式分支 `main`，部署指令 `npx wrangler deploy`，關閉預覽分支建置。不要使用現有的 `houlala`。（`.github/workflows/houlala-deploy.yml` 是備用方式，需要 Secret `CLOUDFLARE_API_TOKEN`。）
3. **D1 資料庫**：`wrangler.toml` 沒填 `database_id`，部署時 wrangler 會自動建立名為 `houlala` 的資料庫。如果部署失敗、訊息說找不到資料庫：在 Cloudflare 儀表板 → D1 → 建立 `houlala`，把 ID 填到 `wrangler.toml` 的 `database_id`。
4. **管理密碼（選用）**：Worker 設定 → 變數和機密 → 新增機密 `ADMIN_TOKEN`（或 GitHub Secret `HOULALA_ADMIN_TOKEN`）。用來手動開通會員：
   ```bash
   curl -X POST https://edit.houlala.win/api/admin/grant -H "authorization: Bearer <ADMIN_TOKEN>" -H "content-type: application/json" -d '{"email":"someone@example.com","days":365}'
   ```
   查看統計：`curl https://edit.houlala.win/api/admin/stats -H "authorization: Bearer <ADMIN_TOKEN>"`

## 綠界付款（正式收款）
目前 `ECPAY_MODE = "off"`：付費方案未開放，網站隱藏價格與升級按鈕，付款 API 停用。檢查：`test/pay_off.mjs`。

`"stage"`（只供本機測試，測試金鑰是公開的，**不可用在正式站**）：使用綠界公開的測試商店，付款頁是綠界測試環境，**不會真的扣款**，但測試付款會開通會員（方便驗證流程）。

正式收款步驟：
1. 申請綠界會員與金流服務（個人賣家或公司皆可），取得 MerchantID、HashKey、HashIV。
2. 設定三個機密：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`（Worker 機密，或同名 GitHub Secrets 讓工作流程寫入）。
3. 把 `wrangler.toml` 的 `ECPAY_MODE` 改成 `"prod"`，推上 main。
4. 用自己的卡實際付一筆 888 元確認開通，再於綠界後台退款。

付款流程：會員按升級 → `/api/pay/checkout` 建立訂單 → 瀏覽器轉到綠界 → 綠界背景通知 `/api/pay/notify`（驗證 CheckMacValue、金額、訂單）→ 加 365 天。ATM／超商代碼在實際繳費後才開通。同一筆訂單只會加一次天數。

**注意**：電子發票目前沒有串接。若需開立發票，可在綠界後台開啟電子發票服務，或另行處理。

## Google 登入（選用）
Google Cloud Console → OAuth 用戶端 → 已授權的 JavaScript 來源加入 `https://edit.houlala.win`，把用戶端 ID 填進 `wrangler.toml` 的 `GOOGLE_CLIENT_ID`。

## 免費／付費功能
功能對照表在 `public/auth.js` 的 `HL.FEATURES`（首頁與升級視窗共用），實際限制在 `public/app/app.js` 的 `plan()`、`proUsed()`。
限制在使用者瀏覽器端執行（影片本來就不經過伺服器），懂技術的人可以繞過；對 888 元年費的工具是合理的取捨。

## 本機開發與測試
```bash
cd houlala && npm install
npm test                      # 綠界 CheckMacValue 單元測試
npm run dev                   # http://localhost:8799（本機 D1，付款為測試模式）
node test/api_e2e.mjs         # 會員、付款通知 e2e（需先 npm run dev）
```

## 自動字幕
`public/app/asr-worker.js` 用 transformers.js（從 cdn.jsdelivr.net 載入）在瀏覽器跑 Whisper，模型從 huggingface.co 下載後快取。標準模式 `Xenova/whisper-base`、高精準 `Xenova/whisper-small`。不使用任何付費 API。

## 學員開通碼（2026-12）
- 網站是火辣辣學員專屬：註冊必須輸入開通碼（`codes` 資料表），一組碼開通一個帳號，預設 365 天（`users.pro_until`）。管理員（`ADMIN_EMAILS`）不需開通碼。
- 管理後台 `/admin/`：產生／作廢開通碼、會員到期篩選、加減天數、停用。需用管理員帳號以 Google 登入（或點過 Email 確認信）。
- Google 登入：Google Cloud 專案 `houlala-edit`（simon.chao888），OAuth 網頁用戶端，授權來源 `https://edit.houlala.win`，已發布為正式版。
- 尚未做：寄信（Resend 的 houlala.win 網域與 `RESEND_API_KEY`）、忘記密碼、到期提醒、續約付款（`ECPAY_MODE=off`）。
- 測試：`npm test`；`npm run dev` 後分別在乾淨的本機狀態下執行 `node test/codes_e2e.mjs`、`node test/api_e2e.mjs`（同一個本機狀態連跑會觸發註冊次數限制）。
