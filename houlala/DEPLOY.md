# Houlala 網感剪輯（Worker `houlala-editor`）部署與設定

> **不可使用 `houlala` 這個 Worker 名稱，也不可綁 houlala.win／www.houlala.win。** 這兩者屬於「火辣辣 AI 影像工作室」官網（分支 `houlala-site`），用同名部署會蓋掉官網。剪輯工具的專屬網址是 `edit.houlala.win`。

## 架構
- `public/`：網頁（首頁、剪輯器 `/app/`、會員中心 `/account/`、條款、隱私權）。剪輯與匯出都在使用者瀏覽器執行，影片、照片、音樂不上傳；雲端辨識模式只送出聲音片段與字幕文字，本機隱私模式什麼都不送。
- `src/`：Cloudflare Worker，只處理 `/api/*`：註冊登入（Email＋密碼，PBKDF2；可選 Google 登入）、會員方案、綠界付款、字幕辨識（`asr.js`）、內容分析（`analyze.js`）。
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
npm test                      # 單元測試（付款驗證、字幕斷句、重複句、節拍、自動包裝、API 格式）
npm run dev                   # http://localhost:8799（本機 D1，付款為測試模式）
node test/api_e2e.mjs         # 會員、付款通知 e2e（需先 npm run dev）
node test/asr_e2e.mjs         # 雲端辨識上限與不留內容（啟動方式寫在檔案開頭）
node test/b21/pack.cjs        # 一鍵成片的瀏覽器測試（同資料夾還有 broll、beats、samples、restore、layer、slow；網址用 BASE 指定）
```

## 自動字幕與內容分析（Workers AI，只用免費額度）
- **雲端辨識（預設）**：`POST /api/asr`，`@cf/openai/whisper-large-v3-turbo`。瀏覽器把聲音轉成 16 kHz 單聲道、壓縮後，在安靜處切成 25～30 秒的段落，同時送出多段；失敗自動重試一次，再失敗只有那一段改用本機辨識。
- **內容分析**：`POST /api/analyze`，`@cf/zai-org/glm-4.7-flash`，備用 `@cf/google/gemma-4-26b-a4b-it`。只收字幕文字，回傳標題、重點詞、鉤子／轉折／數字／結論的位置、建議模板與配樂情緒。超過 6 秒沒回應就改用瀏覽器裡的規則（`public/app/pack.js`）。
- **本機隱私模式**：`public/app/asr-worker.js` 用 transformers.js 在瀏覽器跑 Whisper（`Xenova/whisper-base`／`small`），聲音與文字都不送出，也不呼叫內容分析。
- **不留內容**：伺服器不把聲音或逐字稿寫進資料庫、檔案或記錄，D1 `ai_usage` 只有日期、代碼（IP 雜湊）、秒數與額度。
- **額度**（`wrangler.toml` 的 `[vars]`）：`AI_SITE_NEURONS` 全站每日上限（9,000；Cloudflare 免費額度是每天 10,000 neurons，台灣時間早上 8 點重置）、`ASR_IP_SECONDS` 每個 IP 每日秒數（10,800＝180 分鐘；全站上限約 193 分鐘，一個網路可能用掉大部分）、`ASR_JOB_SECONDS` 單支影片最長秒數（1,200）。達到上限時網站自動改用本機模式並說明原因。
- 查詢剩餘額度：`curl https://edit.houlala.win/api/asr/quota -H 'origin: https://edit.houlala.win'`
- 本機開發（`[env.dev]`）用 `ASR_MOCK=1` 假資料，不會用到額度。**升級 Workers 付費方案後，超過免費額度會照用量計費**，要先調整上限再升級。
- 沒有開啟跨來源隔離（COOP／COEP）：開了會擋住 Google 登入視窗，Safari 也不支援較寬鬆的 `credentialless`。

## 量各階段秒數
- 網址加 `?perf=1` 會顯示匯入、抽聲音、辨識、分析、套用、匯出各花幾秒（只有秒數，不含內容）。
- `.github/workflows/houlala-mac-perf.yml`（手動執行，公開專案免費）：在 GitHub 的 macOS 主機跑，參數 `what`：`now` 用真的 Chrome／Safari 連跑正式站、`safari` 只跑 Safari、`before` 同一台主機比較改版前的 B2.0、`ios` 在 iPhone 模擬器找 iOS 專屬錯誤（速度不能代表真機）。

## 學員開通碼（2026-12）
- 網站是火辣辣學員專屬：註冊必須輸入開通碼（`codes` 資料表），一組碼開通一個帳號，預設 365 天（`users.pro_until`）。管理員（`ADMIN_EMAILS`）不需開通碼。
- 管理後台 `/admin/`：產生／作廢開通碼、會員到期篩選、加減天數、停用。需用管理員帳號以 Google 登入（或點過 Email 確認信）。
- Google 登入：Google Cloud 專案 `houlala-edit`（simon.chao888），OAuth 網頁用戶端，授權來源 `https://edit.houlala.win`，已發布為正式版。
- 尚未做：寄信（Resend 的 houlala.win 網域與 `RESEND_API_KEY`）、忘記密碼、到期提醒、續約付款（`ECPAY_MODE=off`）。
- 測試：`npm test`；`npm run dev` 後分別在乾淨的本機狀態下執行 `node test/codes_e2e.mjs`、`node test/api_e2e.mjs`（同一個本機狀態連跑會觸發註冊次數限制）。
