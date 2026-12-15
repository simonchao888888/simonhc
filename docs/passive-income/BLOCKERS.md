# 阻塞與待辦（V10，2026-12-13；由 gen_tasks.py 狀態整理）

## B1 國際比較搜尋額度用盡（影響 74 個模式）
本輪所有研究代理人共用的 WebSearch 額度（200 次）用完，以下模式的國際搜尋紀錄如實記為「尚未搜尋」，研究頁顯示「待補搜」。沒有編造任何搜尋紀錄或案例。
**解法**：Simon 傳下一則訊息開新一輪，執行 `python3 scripts/passive_income/v10/run_research_queue.py --status BLOCKED --batch 10` 分批補搜。

模式（BLOCKED，其餘通過自動門檻）：stock-lending、settlement-lending、short-cover-lending、etf-lending、private-lending、p2p-lending、receivables-financing、mortgage-note、farmland-lease、industrial-land-lease、surface-rights、parking-space、telecom-tower、solar-site-lease、rental-management-service、self-service-lockers、shared-studio、luxury-car-rental、scooter-rental、e-bike-rental、truck-rental、vessel-leasing、aircraft-leasing、vending-machine、claw-machine、automated-coffee-kiosk、water-refill-station、ice-vending、power-bank-kiosk-host、rooftop-solar、aquavoltaics、battery-swap-site-lease、wind-project、energy-performance-contract、renewable-energy-certificates、farm-machinery-rental、greenhouse-lease、smart-farm-equipment、cold-storage-rental、orchard-rights、aquaculture-facility、agri-processing-equipment、irrigation-equipment、drying-equipment、font-licensing、industrial-design-licensing、youtube-channel、website-ads、blog-affiliate、podcast、domain-leasing、e-commerce-revenue-share、private-equity、franchise-royalties、operating-rights-licensing、crypto-staking、crypto-lending、defi-yield、validator-node、covered-call、cash-secured-put、option-income-etf、commercial-annuity、labor-pension-monthly、labor-insurance-old-age-pension、national-pension

## B2 來源少於 2 個（QA_FAILED，10 篇）
bond-lending、building-land-lease、billboard-wall、land-lease、container-leasing、lighting-rental、self-service-pet-wash、small-hydro、agribusiness-equity、private-company-equity。需在下一輪搜尋時補第二個獨立來源；在補齊前頁面維持研究初稿、不進排名。

## B3 最低資金未查證（170 篇）
未知一律顯示「待查證」（null），本輪把 28 篇原本沒有依據填 0 的頁面改為 null 或保留有說明的 0（例如「屋主不需出資」）。

## B4 匯率
只有 USD（央行 2026-12-10）可換算新台幣；JPY、GBP、HKD、EUR、SGD、AUD、CAD、KRW、CHF 案例只顯示原幣，待取得同日官方匯率。

## B5 網路白名單
建置環境只能連到套件庫與 GitHub；來源網址的 HTTP 狀態檢查記為「未測」。S&P 500 回測資料取自 GitHub 上的 datasets/s-and-p-500（月平均價）。

## B6 人工審核
全部 210 篇維持「研究初稿・待 Simon 審核」；RELEASE_READY 需 Simon 審核後才會出現（目前 0）。

## B7 未執行的檢查
Lighthouse 未執行（記為未測）。響應式檢查已用 Playwright 在 390／768／1440／1920 執行（無水平捲軸、無 JS 錯誤）。

## B8 非本專案
`tests/consistency.py`（新竹房產站：首頁／llms.txt 與實價登錄數字一致性）在 2026-12-12 實價登錄自動更新後失敗，與被動收入研究所無關，未修改。


# V12（2026-12-14）新增阻礙

## C1 寄信服務（正式發布阻擋條件）
正式 Worker 尚未設定 `RESEND_API_KEY`，simonhc.com 寄件網域未驗證 SPF／DKIM／DMARC。需要 Simon：建立 Resend 帳號（免費方案即可起步）、在 Cloudflare DNS 加入 Resend 提供的紀錄（不得由 AI 擅自修改 DNS）、把金鑰設為 Worker secret。完成前：前台顯示「寄信服務開通中」，訂閱申請先保存、不寄任何信，開通後排程自動補寄確認信。步驟見 finance-lab/EMAIL_SETUP.md。

## C2 後台密碼
`ADMIN_TOKEN` 需 Simon 在 Cloudflare → simon-finance → 變數和機密 設定；未設定前行銷儀表板與名單後台無法登入（這是正確的安全行為）。

## C3 正式環境實測
本工作環境無法連到 finance.simonhc.com；部署後請 Simon 在 /passive-income/guide/ 用自己的信箱送出一次，並登入 /passive-income/admin/marketing/ 確認寫入。Worker 若缺內部金鑰（HASH_KEY／EMAIL_ENC_KEY），表單會顯示「名單服務尚在設定中」。

## C4 LINE 官方帳號
品牌登錄中 LINE 為 null（未確認）。依規格不建立假連結；Simon 提供正式加入連結後，加到 brand-registry.json 的 social.line 即可顯示。

## C5 營運主體資訊
營運主體已依 finance V7.0 設定為「Simon Chao（個人經營）」；正式聯絡地址仍待 Simon 決定是否公開。

## C6 每週內容自動排程
`scripts/passive_income/v12/weekly_content.py` 已可產生每週草稿包；✅ 已解決（2026-12-14 Simon 同意）：`.github/workflows/pi-weekly-content.yml` 每週一 06:07（台灣時間）自動產生草稿並提交，只動 docs/passive-income/content/，不發布。

## C7 點擊與開信統計
需寄信服務 Webhook（Resend → finance.simonhc.com/api/webhooks/email/resend）回傳；未開通前儀表板顯示「尚未取得數據」。

## C8 跨網域分析同意
目前只送匿名事件計數（無 Cookie、無個人識別），未啟用跨網域個人追蹤；若未來要做跨品牌個人旅程追蹤，需先加上告知與同意機制。

## C9 授權範圍
涉及個人化金融商品建議、招攬或轉介報酬前，必須先確認法規與資格；本次只做教育內容與名單，不提供諮詢服務定價或轉介。


# 2026-12-15：SIMON HC 研究週報
- 寄送仍需 C1（Resend 金鑰與 DNS）；開通並以測試信箱驗收後，在後台開啟 `weekly_auto`（週六自動寄送）與 `welcome_enabled`。
- 金融知識研究所品牌名稱是否改為「Simon 融資知識研究所」：待 Simon 決定（目前只改了首頁主標與描述，強調融資教學）。

## C10 Google 帳號一鍵帶入 Email（2026-12-15）— 已解決：專案 simonhc-newsletter（simon.chao888@gmail.com，psyched-cubist-517809-c8），OAuth 已發布為正式版，用戶端 ID 已填入 wrangler.toml
程式已上線，但按鈕要等 `GOOGLE_CLIENT_ID` 設定後才會出現（目前空白＝自動隱藏，不影響手動輸入）。需要 Simon 用自己的 Google 帳號在 Google Cloud Console 建立「OAuth 用戶端 ID（網頁應用程式）」，免費：
1. console.cloud.google.com → 建立專案（例如 simonhc-newsletter）。
2. 「API 和服務 → OAuth 同意畫面」：外部、應用程式名稱「SIMON HC 研究週報」、支援信箱 simon.chao888@gmail.com、授權網域 simonhc.com、隱私權政策 https://simonhc.com/passive-income/privacy/ ；範圍只需預設的 email／openid（不需送審）。發布狀態改為「正式版」。
3. 「憑證 → 建立憑證 → OAuth 用戶端 ID → 網頁應用程式」，已授權的 JavaScript 來源：https://simonhc.com 、 https://www.simonhc.com 、 https://finance.simonhc.com （不需重新導向 URI）。
4. 把產生的「用戶端 ID」（xxxx.apps.googleusercontent.com，公開值、不是密鑰）交給 Claude，填進 finance-lab/worker/wrangler.toml 的 `GOOGLE_CLIENT_ID` 後上線即可。
用 Google 訂閱時：只保存 Email（不存姓名、頭像、Google ID），仍須使用者自己勾選同意；Google 已驗證信箱，所以直接完成訂閱、不寄確認信。
