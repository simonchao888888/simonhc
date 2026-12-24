# Simon HC Interior Studio B7.1（95 分優化，分四階段上線；B7.0、B7.1 為獨立審查後的修正）

沒寫到的部分沿用 `docs/interior-b65/README.md`。

## 階段一：不迷路、不誤導
- `route.js`：`#/studio/專案/檢視/面板`、`#/budget/專案` 等。使用者操作一次只新增一筆紀錄；收合面板等於回到打開前。舊網址 `#demo`、`#budget` 仍可用。
- 重新整理會從瀏覽器資料庫還原同一個專案與畫面；只有真的還沒存到才跳離開提醒。
- `health.js`：資料完整度低於 90% 時 `total` 為 null，`need` 列出缺什麼；每個扣分項目的 `lose` 都有位置、差多少、改法。
- `dims.js`：讀圖上的尺寸文字，用標註線與其他尺寸互相核對後提出**建議**，使用者按「對，套用」才會改比例。
- 房間形狀與房名的把握分開；缺口沒確認時會逐一帶去看，可略過但會說明影響。

## 階段二：預算可信
- `prices.js`：三種屋況（新成屋裝潢／屋況良好的中古屋／老屋全室翻新）各自的工項與 `[低標, 高標, 來源]`。沒有可靠來源的標 `demo`（示範值）。公開行情是 2026-12-24 用搜尋引擎摘要查到的，**沒有讀到原文全文**，更新時請先打開來源網址核對。
- Simon 填好 `單價表-待Simon填寫.xlsx` 後，把數字放進 `SIMON`，會自動取代並標示「由 Simon 提供」。填之前不可寫「Simon 實際行情」。
- `budget.js`：`totals()` 回傳 `lo／hi／total（中間值）`；對外一律用 `rg()` 顯示區間、`scope()` 列含與不含、`sanity()` 和公開行情比每坪單價。
- 舊專案沒有 `budget.cond`，沿用舊單價，金額不變，頁面會提示可改用新版。
- 預算上限預設用高標自動估（`limAuto`），使用者一改就固定。
- 首頁案例、案例頁、工作室、預算頁、投資頁、PDF 用同一個函式；`ui67.cjs five` 會比對六處。
- `ensure3D()`：同一戶載入中再進來會等同一次載入（`ui67.cjs race`）。

## 階段三：把看完的人留下來
- 站內表單 `lead.js`：必填稱呼、一種聯絡方式、縣市、想做什麼。同意與附上摘要都不預先勾選；摘要只有坪數、格局、風格、用途、屋況，沒有金額。平面圖不會送出（沒有做上傳圖檔，保存方式要先由 Simon 決定）。
- 服務端 `finance-lab/worker/src/interior.js`：`POST /api/interior/lead`（編號 `SD-…` 與查詢碼）、`/mine`（查看或刪除自己的資料）、`/event`（匿名次數，白名單 6 種）、`GET /status`。聯絡資料加密；有設定 `ADMIN_ALERT_EMAIL` 才會寄通知信給 Simon，否則只在後台顯示。
- 後台：與老屋再生研究所共用 `https://simonhc.com/old-house/#admin`，類型顯示「室內設計」。事件統計 `GET /api/admin/renewal/events?brand=interior`。
- 服務入口三個（`site.js` 的 `SERVICES`）；`area`、`reply` 由 Simon 確認後才填，空白時表單會寫「尚未公布」。
- `share.js`：在瀏覽器合成分享圖（畫面、坪數、風格、區間、含／不含、QR code），不產生公開網址。
- PDF 最後一頁是下一步、聯絡方式與 QR code（內容固定，連到 `#/consult`；改網址要重新產生 `share.js` 的矩陣並實際掃描）。
- 投資頁 `purpose.js` 的 `flow()`：租金、空置、持有成本、裝修費同一張圖，並列出還缺的欄位。
- 真實案例版型：`#/real`，全部［待補］。

## 階段四：讓人找得到
- 首頁文字預寫在 `index.html` 的 `<!--pre-->…<!--/pre-->`，由 `scripts/interior/prerender.cjs` 產生（`--check` 比對）。**改首頁、頁尾、案例或單價後要重跑**；預算文字會直接沿用，使用者調整時才重算。
- 6 個獨立頁面：內容 `src/data/interior_guides.mjs`、版型 `src/pages/interior/[slug].astro`、分享圖 `scripts/interior/guide_og.cjs`。金額由 `scripts/interior/guide_numbers.mjs` 用同一套公式寫進 `src/data/interior_numbers.json`；`npm run build` 會先 `--check`，不一致就不部署。
- 工具首頁由 `astro.config.mjs` 的 `customPages` 加進網站地圖。頁尾連結在 `site.js` 的 `GUIDE_LINKS`、`SITE_LINKS`；品牌中心資料在 `src/data/brand-registry.json`。
- 首頁速度：`maps.js`（材質紋理）從 `materials.js` 拆出，首頁不再載入 3D 引擎；使用者開始操作或停留 6 秒才在背景準備。標題字型拆成兩檔，首頁標題換字後重跑 `scripts/interior/font_split.py`。

## B7.0：獨立審查後的修正
- 換版：`deploy.yml` 會多留最近兩版的 `interior/bNN`，暫存的舊首頁才不會讀不到檔案而整頁空白。
- 前後比較的起點是模擬老屋：專案設成「新成屋」時，比較面板與 PDF 的前後比較改用老屋單價（`renoB()`），並寫明和預算頁的差別。
- 比較畫面重新整理會還原左右狀態（`P.left`、`P.right`），左右不會相同。
- 「不含」清單全部列出，不再只取前 5 項；中古屋行情標明參考的是「老屋翻新」。
- PDF 疊一層看不見的文字（`rec()`），可以搜尋、複製，Email、網址、QR code 可以點。
- 材質只能加在 `tex.js` 的 `MATS`，否則背景計算程式會停掉（`mats.mjs` 檢查）。
- B7.1：「轉售」「老屋活化」兩種用途在新成屋專案會改用中古屋／老屋單價（`PURPOSE.cond`，原屋況存在 `budget.cond0`，換用途或復原會還原）；方案卡列出屋況與不含項目；健檢面積與平面圖共用 `areaRows()`。
- 測試：`ui70.cjs cmp|cmpm|note|flip|pdf|dimm`、`mats.mjs`。

## 測試（本機 `public/` 開 8766）
- `ui66.cjs nav|navm|reload|health|scale|gap`，其餘 `ui.cjs`、`ui6.cjs`、`ui65.cjs` 同前；一次最多 4 組，否則軟體 3D 會逾時。
- `ui67.cjs race|five|fivem|cond|legacy`：階段二。
- `ui68.cjs form|formm|find|invest|investm|share|pages`：階段三，要先在 `finance-lab/worker` 跑 `npx wrangler dev --env dev --local --port 8787`（`.dev.vars` 用測試值），網站另開 8811。服務端測試 `test/interior.e2e.mjs`。
- `guides.cjs`（`SITE` 指向建置後的網站）：6 個獨立頁面、網站地圖、首頁預寫文字。`browsers.cjs chromium|firefox|webkit`：三種瀏覽器核心。
- `live.cjs`：正式站的完整流程，由 `interior-postdeploy.yml` 執行。
- `detect/twenty.cjs`：20 張測試圖，結果見 `plan-test-report.md`；`detect/dims.cjs`：尺寸文字。

## 回復
`public/interior/index.html` 改回載入 `b65/`（B6.5 檔案都在原處），或還原該次合併；B6.6、B6.7 要從 git 歷史還原 `b66/`、`b67/`。`/interior-b65/` 是 B6.5 備份入口（noindex）。
