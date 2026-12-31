# Simon 老屋價值再造（simonhc.com/renovation/）
2026-12-29 Simon 指示先上線；2026-12-30 首頁改成視覺模組，案例和照片改由後台管理。發布條件在 `src/data/renovation/site.json`，檢查：`node scripts/renovation/release_check.mjs`。條件不符時，正式建置只輸出 `/renovation/admin/`（noindex）與靜態檔，前台、sitemap、跨站連結都不輸出。

## 發布閘門
- `ok` 是真的完成；`waived` 是還沒完成，但 Simon 指示先上線（寫明日期和前台怎麼照實標示）。只有首圖、案例、指南核對可以 `waived`，不可以把它改寫成 `ok`。
- 三項完成的方式：首圖——後台有一件案例勾「放在首頁最上面」；案例——後台發布 3 件；指南——後台「網站設定」填核對者並勾同意（頁面上的提醒會自動換成名字）。完成後把 `waived` 拿掉、`ok` 改 `true`。

## 內容怎麼到網站上
1. Simon 在 `/renovation/admin/`（用 Google 帳號登入，信箱名單在 `finance-lab/worker/wrangler.toml` 的 `ADMIN_GOOGLE_EMAILS`，只能進老屋後台；或用 Simon HC 後台密碼）建案例、放前中後照片、寫筆記、換首頁圖、改設定。照片先在他的裝置上縮小並重新存成 JPEG（拍照地點會去掉），以 base64 存在 D1 的 `renovation_photos`；草稿只有登入才看得到。
2. 公開的內容一有變動，Worker 就觸發 `deploy.yml`（`touchSite`）；150 秒內的多次修改合併成下一次，由每 5 分鐘的排程補送（`contentTick`）。
3. 建置時 `scripts/renovation/sync_content.mjs` 讀 `/api/renovation/content`，照片轉成 640／1280／1600 的 WebP 與分享圖，產生 `src/data/renovation/content.json`、`public/renovation/photos/`（都不進 repo）。上一版網站已經有的照片直接沿用。後台連不上就用上一版網站的 `content.json`；兩邊都連不上才停止部署，舊網站留在線上。
4. Simon 直接指示公開的案例在分支 `reno-cases`（格式同後台的公開內容，照片檔名 `編號-640.webp`、`-1280.webp`、`-1600.webp`、`-og.jpg`，編號是 16 位十六進位、不可重複使用）。同步時用 `git fetch` 一次抓回來；本機測試用 `RENO_CONTENT_CASES=http://127.0.0.1:埠號` 指到自己的資料夾。改完要重跑 Deploy 才會上線。
5. 首屏放勾了 `featured` 的那一件，首頁案例區就不再重複它。首頁六張卡和案例列表的順序由 `reno-case.mjs` 的 `bySeen` 決定：卡片上看得到改造前後的最前面，再來是有改造前照片的，最後是只有施工中的，同一級新的在前。案例列表沒有填分類時，自動改成依地區篩選。
6. 後台打的標題，如果用到標題字型沒有的字，同步時會從 `serif-common.woff2` 另外做一個小字型。

## 首頁模組
- 清單與預設順序：`src/data/renovation/modules.json`；元件：`src/components/reno/mod/`；排序與開關規則：`src/lib/reno-home.mjs`（前台和後台共用）。首屏固定第一，結尾固定最後，底色自動交錯。
- 新增模組：加一個元件、在 `modules.json` 加一筆、在 `Home.astro` 的 `MOD` 對上名字。後台會自動出現，已經存過順序的也會接在預設位置。
- 版面參考 likehouse.pro 的分塊方式（前後照片放首屏、案例卡加兩三個大數字、擔心配圖、圖解、對話泡泡），沒有使用對方的文字、照片、程式或商標。
- 三個階段固定用色：改造前 `--s1` 棕灰、施工中 `--s2` 赭橘、完工後 `--s3` 墨綠。圖下面的「圖框欄」`.tbk` 寫圖是什麼、數字多少、從哪裡來。
- 3D 示意圖 `public/renovation/3d/`：`render_shots.cjs` 用智慧空間設計的引擎（`public/interior/b75`）算出，`pack_shots.mjs` 轉檔。每一張前台都要看得到「3D 示意」，不可當成完工照或案例。可以換成 Simon 照片的位置在 `reno-home.mjs` 的 `SLOT` 和 Worker 的 `SLOTS`。
- 正式站的圖片會快取 7 天：重做 3D 圖或分享圖要換檔名。分享圖現在是 `og-1230.jpg`，換名時一起改 `RenoLayout.astro`、`brand-registry.json`、`make_og.cjs`、`renovation_safari.mjs`。
- 分享圖：`make_og.cjs`。公開行情 `ROOM3` 沿用智慧空間設計整理的報導，改數字前先查來源。

## 檔案
- 案例頁版型：`src/lib/reno-case.mjs`，正式頁和後台預覽共用。試算公式：`src/lib/reno-calc.mjs`；健檢題目與規則：`src/lib/reno-check.mjs`。樣式：`reno.css`（共用與工具頁）、`reno-mod.css`（模組與案例）、`reno-admin.css`（後台）。
- 匯入案例檔：後台「案例」可以選一個 `.json`（`{type:"reno-case", case:{…}, photos:[{kind,room,alt,data(base64 JPEG)}]}`），只會建立草稿；公開前確認、佐證、公開狀態一律不匯入，要 Simon 本人勾。案例檔含原始照片，不可放進 repo。
- 後台程式：`src/scripts/reno/admin.js`、`adm-kit.js`、`adm-photo.js`、`adm-cases.js`、`adm-site.js`。
- 服務端：`finance-lab/worker/src/renovation.js`（諮詢、名單、案例）、`renovation-content.js`（照片、筆記、屋主的話、設定、公開內容）。收件開關 `RENOVATION_LEADS`，保存期 `RENOVATION_RETENTION_MONTHS`（要和 `privacy.retention_months`、個資告知一致）。
- `site.json` 的 `service` 是服務條件的預設寫法，後台「網站設定」有填就用後台的；`line_id` 同樣以後台為主。`events` 是匿名事件開關：只送事件名稱和來源分類，不送任何回答或金額。
- 現場筆記：`renovation.ts` 的 `OWN` 3 則摘自 Simon 公開貼文，每則連回原文；貼文刪除或改成不公開時要一起拿掉。後台新增的會排在一起。

## 測試
- `node --test tests/renovation_calc.test.mjs tests/renovation_check.test.mjs tests/renovation_sync.test.mjs tests/renovation_case.test.mjs`、`cd finance-lab/worker && bash test/run-e2e.sh`、`tests/renovation_e2e.py`（用法見檔頭；空白版、`LIVE=1` 正式版、`tests/fixtures/renovation-full` 有內容的版本都要跑）。
- 跨瀏覽器：`tests/renovation_browsers.mjs`、`renovation_safari.mjs`、`renovation_iphone.mjs`，由 `.github/workflows/renovation-browsers.yml` 在 GitHub 主機執行。
- 改標題文字要重跑 `scripts/renovation/font.py`。正式站收件測試：開 `/renovation/contact/?test=1`，測完用編號和查詢碼刪除。

## 下架與回復
- 下架：`release` 改回 `staging` 後重新建置；停止收件：`RENOVATION_LEADS = "off"`；移除資料：先備份再跑 `scripts/renovation/rollback.sql`。
- 回到 12 月 29 日的版本：還原 2026-12-30 的合併提交後推送 main（後端新增的資料表留著不影響）。
- repo 是公開的：案例草稿、佐證、原始照片、內部規格不可放進來。沒公開的案例留在後台草稿即可。
- `brand-registry.json` 的 status：`beta` 只在品牌中心標「公開測試」，`live` 才會進全站上方選單。2026-12-14 的「Simon 老屋再造」示範站已併入本站。

## B6.0（2026-12-31，分支 `reno-b6`，等 Simon 核准才合併）
- 首頁 12 個區塊照規格排（`modules.json`；`off:true` 是平常不放首頁、後台可以打開的）。首頁用哪幾件案例在 `site.json` 的 `flagship`。樣式在 `reno-b6.css`，寫在 `reno.css`、`reno-mod.css` 後面。
- 樣式直接寫進頁面；標題字型分三份（`font.py` 產生 `serif-a/b/c.woff2` 和 `reno-font.css`），只有首屏那份直接載，其餘頁面載好才補。首頁第 4 個區塊以下用 `content-visibility`，測試要先捲到再讀文字。
- 試算：空置損失只算少收的租金（固定支出出租時也要付，不重複計）；出售要扣等待期間的資金機會成本、貸款利息和持有支出；貸款的部分不再算機會成本。公式只在 `reno-calc.mjs`。
- 七個關鍵：內容在 `renovation.ts` 的 `KEYS`，圖在 `KeyArt.astro`；改了要重跑 `node scripts/renovation/keys_pdf.mjs dist`。
- 驗收：`node tests/renovation_b6.mjs <網址>`（正式版＋公開案例）。Lighthouse 與同尺寸截圖：把 `build`、`live` 或 `shots` 寫進 `scripts/renovation/audit/run.txt` 推上 `reno-b6`，看完要刪掉那次執行紀錄（裡面有競品畫面）。
- 上線阻擋項在 `site.json` 的 `b6`：官方 LINE、Simon 核准。上線＝合併到 main；回滾＝還原那次合併提交，或把 main 內容換回備份分支 `backup/reno-pre-b6-20261231`（資料庫沒有改動，不用還原）。
