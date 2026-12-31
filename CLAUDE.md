# CLAUDE.md — simonhc.com

全站為 Astro 靜態網站，推送 main 會觸發 Deploy 工作流程。回覆 Simon 一律用中文；可以直接上線，上線後有問題他會再提出。

## 被動收入研究所（/passive-income/）
- 規格與進度：`docs/passive-income/MASTER_SPEC.md`（V10 主規格）、`PROGRESS.json`、`MASTER_TASKS.json`、`BLOCKERS.md`。新工作階段先跑 `bash scripts/passive_income/v10/resume_project.sh`。
- 資料管線：`python3 scripts/passive_income/build_data.py` 產生 `src/data/passive_income/*.json`。研究頁在 `entries_*.py`／`entries_v10.py`（以 `seed` 對應 `taxonomy.py` 的中文名稱），來源在 `sources_*.py`。
- 國際案例：研究代理人只寫 `scripts/passive_income/gcases/agent_*.py`，用 `gcases/validate_agent.py` 驗證；整合者執行 `scripts/passive_income/v10/merge_research.py` 合併。`entry_id` 用候選模式 id。
- 財務模型：`src/lib/pi-calc.mjs`（單一公式來源）、模式對應 `src/lib/pi-models.mjs`；測試 `node tests/calc10.test.mjs`。
- 公開統計只從 `src/lib/pi-stats.ts` 讀，不手填完成率。
- 發布前：`python3 scripts/passive_income/v10/release_check.py` 必須 PASS。
- `npm run build` 會先跑 `tests/pi_consistency.test.mjs`（存款 27 萬扣除額、配息只算股利／利息支撐、情境與行情一致），失敗就不部署；瀏覽器實測 `tests/pi_stage1_e2e.mjs`（先 `python3 -m http.server 8790 -d dist`）。
- 配息型試算的 gross 只放股利或利息支撐的部分，賣股價差與平準金放 `scenario.extraDist`；存款利息用 `tax.savingsDeduction`。研究頁試算器必須和本頁結論相同（`calcMatches`，不符就用 `OWN_CALC`）；限額優惠用 `maxCapital`。只改試算部分欄位時用 patches 的 `merge=dict(scenario=…)`。
- 首頁固定 6 個區塊、導覽 5 項、手機 8 個螢幕以內（`tests/pi_stage2_e2e.mjs`）；首頁五項比較在 `pi.ts` 的 `home5()`。債券跌價放 `scenario.priceLoss`（不扣現金流，但扣經濟淨收益率與排名）。被動收入研究所的檔案有改時，Deploy 後由 `pi-postdeploy.yml` 實測正式站（內容沒變就略過；要重測在 Actions 手動執行）。
- 正式站在 Cloudflare 免費方案，每天只有 10 萬次請求、0.5 GB 日誌。瀏覽器測試先對本機 `dist` 跑；要打正式站的 Playwright 測試一律用 `tests/e2e-net.mjs` 的 `limitNet`（開攔截會停用瀏覽器快取，不用它一輪約 4,140 次請求，用了約 565 次）。
- 內部頁（內容工作台、商業驗證儀表板、研究進度、圖片審核）在 `src/internal/`，正式站只輸出佔位頁；本機用 `PI_INTERNAL=1 npm run dev` 看。

## V12 名單與行銷（/passive-income/）
- 規格：`docs/passive-income/MASTER_SPEC_V12.md`；交付與阻礙：`docs/passive-income/v12/`、`BLOCKERS.md`（C1–C9）。
- 中央名單服務在 `finance-lab/worker/src/crm.js`（finance.simonhc.com/api/crm/*），前端用 `public/pi-crm.js`、`src/components/PiLead.astro`。改 Worker 後跑 `cd finance-lab/worker && bash test/run-e2e.sh`；前端跑 `python3 tests/v12_e2e.py`（需本機 wrangler dev 與 :8811）。
- 名單不得保存任何試算金額；行銷同意不得預先勾選；寄信服務通過授權測試信箱實測前，不得宣稱電子報已運作。

## 台灣老屋再生研究所（/old-house/）
- 說明：`docs/old-house/README.md`。前台 `public/old-house/`（內容在 `js/data.js`），改完要跑 `scripts/old_house/prerender.py` 重新產生靜態頁。
- 名單 API 在中央服務 `finance-lab/worker/src/renewal.js`（/api/renewal/*、/api/admin/renewal/*）；改完跑 `cd finance-lab/worker && bash test/run-e2e.sh`。
- 本站非政府申請平台；不得顯示虛構案件數或把未受理的補助標成可申請。

## 室內設計（/interior/）
- 正式版是 B7.5（`b75/`，說明、測試與回復方式在 `docs/interior-b75/README.md`、`TEST.md`）。之前版本的說明、回復方式在 `docs/interior-b68/README.md`（沒寫到的沿用 `docs/interior-b65/`、`docs/interior-b60/README.md`，含素材授權）。舊版備份：`public/interior-b65/`、`interior-b60/`、`interior-b50/`、`interior-v31/`、`interior-v1/`（noindex）。
- 上傳平面圖後先「確認格局」（`P.draft`，可點圖修改、刪除、「加空間」），確認後才配置家具；B5.0 專案沿用 `detect5.js`，不可改動其結果。
- 正式站快取忽略查詢字串（JS 1 小時、圖片 7 天）：改 JS 要換 `b75/` 資料夾名，改圖或模型要換 `thumbs65/`、`shots65/`、`models60/` 資料夾名（或用新檔名）。
- `public/interior/` 裡的 `b65/`（B6.5）與 `b61/`、`thumbs60/`、`shots60/`（B6.0）是備份要用的，不可刪。預算的屋況工項沒有單價就標待填，不可用係數推估。單價與來源在 `b75/prices.js`，對外金額一律用區間並列含／不含；Simon 填單價表前不可寫「Simon 實際行情」。
- 服務聯絡方式在 `b75/site.js`，沒確認的管道留空。
- 測試：`python3 -m http.server 8766 -d public` 後跑 `tests/interior-b65/ui.cjs`、`ui6.cjs`、`ui66.cjs`、`ui67.cjs`、`ui68.cjs`（每次最多 4 組並行）與 `houses.mjs`。
- 網址狀態在 `b75/route.js`；健檢資料不足 90% 不給總分；圖上尺寸只提出建議，使用者確認才套用。Simon 確認承接方式前，不可寫設計施工承諾。
- 改首頁、頁尾或單價後要重跑 `scripts/interior/guide_numbers.mjs` 與 `scripts/interior/prerender.cjs`（首頁文字與金額預寫在 `index.html`，6 個說明頁在 `src/data/interior_guides.mjs`）；數字不一致時 `npm run build` 會失敗。
- 諮詢表單 `b75/lead.js` → 中央服務 `finance-lab/worker/src/interior.js`（/api/interior/*，名單存 `renewal_leads`、`lead_type='interior'`，後台與老屋共用）。不收平面圖檔與任何試算金額；設計摘要要使用者勾選才送。要收圖檔前必須先問 Simon 保存方式。
- 真實案例在 `b75/real.js`，資料沒補齊（含屋主同意）前不會出現在首頁，不可用 3D 圖冒充完工照。室內設計有更新時 `interior-postdeploy.yml` 會實測正式站（`tests/interior-b65/live.cjs`）。

## 凶宅研究所（/risk-map/，程式在 `riskmap/`）
- 正式站是 V8（地圖優先的版面，2026-12-31 經 Simon 同意換版），預覽站 `/risk-map-preview/` 也是 V8，由 `riskmap/site/PRODUCTION_EDITION`、`PREVIEW_EDITION` 決定；每日排程的指令不變。說明、驗收與退回 V7 的方式在 `riskmap/docs/V8_REPORT.md`。
- 一般修正可以直接上線；**換成別的版本、或讓實價登錄重新顯示門牌，要 Simon 明確同意**。
- V8 只公開到路段：實價登錄不顯示門牌、樓層與金額（紀錄編號仍含登錄編號，改編號要先問 Simon），更正與作業紀錄不公開查證筆記（`pipeline/registry_public.py`、`log_public.py`）。頁面、JSON、CSV 的口徑要一致，`tests/test_v4.py` 會檢查。
- 頁面、資料檔、manifest 必須同一批，用 `python3 site/release_check.py` 檢查；測試不可以寫進 `public/`。
- 改 `riskmap/site/v8/` 後，正式站（`python3 site/build_site.py`）和預覽站（`bash site/v4/build.sh`）都要重建，再跑 `node tests/v8_e2e.cjs <本機網址>`；推到 `risk-map-v8*` 分支會在 Actions 用 Chromium、Firefox、WebKit、Safari、iPhone 模擬器實測。Deploy 後由 `riskmap-postdeploy.yml` 實測正式站（`tests/v8_live.mjs`；內容沒變就略過，要重測在 Actions 手動執行）。

## 老屋價值再造（/renovation/）
- 說明 `docs/renovation/README.md`。2026-12-29 依 Simon 指示先上線：首圖、案例、指南核對還沒完成，在 `site.json` 用 `waived` 記錄，前台照實標示。**不可自行把沒完成的閘門改成 `ok`**；要公開案例、人物或翻新照片、合作業者，或改服務條件，先經 Simon 同意。
- 公式只改 `src/lib/reno-calc.mjs`，健檢規則只改 `src/lib/reno-check.mjs`；老屋主題只留這一站（原「老屋再造」已併入）；repo 是公開的，案例草稿、佐證、原始照片不可放進來（留在後台草稿）。
- 案例、照片、筆記、屋主的話、首頁順序與設定都由 Simon 在 `/renovation/admin/` 管理，建置時由 `scripts/renovation/sync_content.mjs` 同步；**不可代他公開案例或勾「本人同意」**。首頁由 `src/components/reno/mod/` 的模組組成（清單 `src/data/renovation/modules.json`）。
- Simon 在對話中明確指示公開的案例（2026-12-30：布魯、小傅兩個聊天室的相簿，共 16 件，清單看分支上的 `published.json`），放在獨立分支 `reno-cases`（`published.json`＋`photos/`，只放網頁尺寸、沒有拍攝資訊的照片），建置時用 git 併入；後台有同名案例時以後台為準。加案例直接推新提交；要下架：從分支拿掉該案例再重跑 Deploy，照片要連歷史一起清掉時先問 Simon。只寫照片看得到的事和行政區；是不是他自有、屋主有沒有同意，沒確認就不寫。案例可以只有施工中和完工後（標籤照實寫「施工中」，不可寫成改造前）。沒有他明確指示，不可新增。
- B6.0（分支 `reno-b6`）：說明在 `docs/renovation/README.md` 最後一段；要 Simon 看過預覽、同意後才能合併到 main。官方 LINE 還沒有 ID 時不可放任何 LINE 連結。
- `public/renovation/3d/` 是自家 3D 引擎算的示意圖，前台每一張都要看得到「3D 示意」，不可當成完工照或案例。

## 不可違反
- 不捏造案例、收益、報酬率；未知寫 null／未揭露，不填 0。企業財報不能冒充個人案例；海外報酬不能冒充台灣報酬。
- 年化票息不是預期報酬；FCN 等非保本結構型商品不得稱保本。
- 所有研究頁維持「研究初稿・待 Simon 審核」，AI 不得標示已審核；不提供個人化投資建議。
- 引用改寫，直接引述少於 15 字；不繞過付費牆；不改 Simon 的形象照或公開實績；不猜社群帳號網址。
- 不新增付費 API、不建立無限循環背景任務、不關閉安全權限；工作階段結束後不會有背景程式繼續跑，不要宣稱會。
- 電子報與社群內容只產生草稿，不自動發布、不假裝寄送、不建立假訂閱名單。

## Houlala 網感剪輯（`houlala/`）
- houlala.win 與 Worker `houlala` 是「火辣辣 AI 影像工作室」官網（分支 `houlala-site`），不可用這裡的程式部署過去。
- 剪輯工具的專屬網址是 `edit.houlala.win`（火辣辣品牌，與 simonhc.com 是不同品牌），由 Chua0920 帳號的轉接 Worker `houlala-edit-proxy`（`houlala/proxy/worker.js`）接到 `houlala-editor`。
- simonhc.com 不放剪輯工具：舊網址 `/houlala-preview/…`、`/video-editor/` 只留轉址頁（`scripts/houlala_redirect.mjs`，由 deploy.yml 產生），工具頁也不連到剪輯工具。
- 獨立的 Cloudflare Worker `houlala-editor`：`houlala/public/` 網頁（剪輯器 `/app/`），`houlala/src/` 會員與綠界付款 API，D1 `houlala`。部署見 `houlala/DEPLOY.md`、`.github/workflows/houlala-deploy.yml`。
- 測試：`cd houlala && npm test`；`npm run dev` 後 `node test/api_e2e.mjs`。
- B2.0：盤點 `docs/B2-AUDIT.md`、交付與驗收 `docs/B2-REPORT.md`、測試 `houlala/test/b2/`。模板定義在 `public/app/templates.js`；預備環境 `npx wrangler deploy --env staging`。新開通碼只存雜湊，產生時只顯示一次。
- B2.1（一鍵成片）：選好影片就自動做完，流程在 `public/app/auto.js`；交付與實測 `docs/B21-REPORT.md`、錯字比對 `docs/B21-CER.md`、還原方式 `docs/B21-BACKUP.md`、測試 `houlala/test/b21/`。改 `public/app/` 的 js／css 後，`index.html` 裡對應的 `?v=` 要加一；會影響成片的設定不可放在 `S.auto`（`exportSig()` 不看它，會拿到舊成片）。
- 匯出有三種畫法（`hl:path`：`w` 中間畫布、`d` 直接畫、`g` 整格用顯示卡合成，見 `glfx.js` 的 `mix`），每台裝置試跑後挑最快的；在 `render()` 新增效果時要同時支援 `GX`，做不到就在 `canGX()` 排除，再跑 `test/b21/gx.cjs`、`gxfail.cjs`、`stall.cjs`、`crash.cjs`；改停止、重做或保持螢幕亮著的部分，跑 `halt.cjs`、`stall.cjs`、`awake.cjs`。成片聲音一律先用自己的編碼器（`aac-enc.js`）：Safari 內建的 AAC 編碼器會給錯誤的聲音設定，成片沒有聲音；改聲音後要跑 `sound.cjs`。`vendor/mp4-muxer.min.js` 有自己改過的部分（寫入聲音前導長度，檔頭有註明），不可直接換成原版。H.264 規格由 `pickEnc()` 真的試編後決定：iPhone／Safari 用 Baseline，因為 High 會卡住完全沒回應；改編碼或解碼後要跑 `encpick.cjs`、`order.cjs`、`bench.cjs`。Mac 的真實 Chrome／Safari 與 iPhone 模擬器用 `houlala-mac-perf.yml` 測（可選分支，用存好的辨識結果，不花雲端額度；`enc` 只查編碼器與聲音位置）。
- 手機版面（`b2.css` 最後一段）預覽優先：面板有收合、一般、拉高三種高度，另有「放大」；改完跑 `test/b21/phone.cjs`。
- 影片速度：整支是 `S.speed`，單段是片段的 `sp`（`segs` 裡的 `r`）；時間換算一律用 `toSrc`／`toTL`／`segLen`／`rateOf`，不可假設時間軸 1 秒＝來源 1 秒。匯出的變速聲音由 `stretch.js` 處理（音調不變）；改完跑 `test/b21/speed.cjs`。
- 配樂 80 首由 `houlala/tools/music/`（真實樂器取樣，MIT 授權）產生，做法見裡面的 `README.md`；id 不可刪，舊專案和模板會用到。
- 雲端辨識 `/api/asr` 與內容分析 `/api/analyze`（尖峰時兩個模型一起問，改完跑 `test/analyze.test.mjs`、`test/b21/late.cjs`）用 Cloudflare Workers AI 的**免費額度**（Simon 已同意，不可升級付費）；上限在 `wrangler.toml`。伺服器不可把聲音或逐字稿寫進資料庫、檔案或記錄；頁面文字不可再寫「聲音不上傳」，本機隱私模式不可呼叫這兩個 API。
- 全開放模式（2026-12-23 20:47 依 Simon 要求重新開啟，供其他 AI agent 檢視；等通知再關）：`OPEN_ACCESS`／後台開關 `settings.open_access`，開啟時不用登入、不用開通碼即可用全部功能。
- 學員專屬：註冊需開通碼（`codes` 表），到期日在 `users.pro_until`；後台 `/admin/` 管理開通碼與會員，管理員名單 `ADMIN_EMAILS`。測試 `test/codes_e2e.mjs`。
- 付費方案目前關閉（`ECPAY_MODE=off`）：新增頁面文字時用 `data-pay="on|off"` 區分。`stage` 的金鑰是公開的，不可用在正式站。`stage` 期間不得宣稱已能正式收款；免費／付費功能表在 `public/auth.js` 的 `HL.FEATURES`，限制在 `public/app/app.js` 的 `plan()`／`proUsed()`，兩邊要一致。
