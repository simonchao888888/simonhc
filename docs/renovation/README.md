# Simon 老屋價值再造（simonhc.com/renovation/）
2026-12-29 Simon 指示先上線。發布條件在 `src/data/renovation/site.json`，檢查：`node scripts/renovation/release_check.mjs`。條件不符時，正式建置只輸出 `/renovation/admin/`（noindex 登入頁）與 `og.jpg`，前台、sitemap、跨站連結都不輸出。

- 閘門有兩種過法：`ok` 是真的完成；`waived` 是還沒完成，但 Simon 指示先上線（寫明日期和前台怎麼照實標示）。只有首圖、案例、指南核對可以 `waived`，不可以把它改寫成 `ok`。
- 先上線的三項，完成後把 `waived` 拿掉、`ok` 改 `true`：首圖換成真實翻新照（填 `hero`）；案例至少 3 件（發布第 1 件後，案例頁、選單和首頁按鈕會自動出現）；指南由專業人員核對（填 `guide_reviewer`，頁面上的提醒會自動消失）。

- 內容與閘門：`src/data/renovation/`、`src/lib/renovation.ts`；試算公式：`src/lib/reno-calc.mjs`；快速健檢題目與規則：`src/lib/reno-check.mjs`；頁面：`src/components/reno/`；樣式：`src/styles/reno.css`。
- `site.json` 的選填欄位：`hero.before`（填了，首圖就變成前後對照）、`hero.case`（首圖對應的案例代稱，首頁就不會重複放同一件）、`line_id`（`@` 開頭的 LINE 官方帳號 ID；填了並實測過，全站主要按鈕就改成加 LINE，手機的健檢結果可以直接帶進對話框）、`line_url`（要用自訂的加好友網址才填）。
- `service` 是網站上公開的服務條件，要改就改這裡。`privacy.retention_months` 要和 `wrangler.toml` 的 `RENOVATION_RETENTION_MONTHS`、個資告知一致。
- 現場筆記 `NOTES` 摘自 Simon 自己公開的貼文，只寫貼文有的事實，每則連回原文；貼文刪除或改成不公開時要一起拿掉。
- 還不能公開的案例草稿與照片：放在 repo 外的資料夾（`draft.json`＋`cases/`），建置預覽版時設定 `RENO_DRAFT=<資料夾>` 才會出現；正式建置一律忽略。`photos.mjs` 設同一個變數就會輸出到那裡。
- 收件、CRM、案例：`finance-lab/worker/src/renovation.js`（`/api/renovation/*`、`/api/admin/renovation/*`），收件開關 `RENOVATION_LEADS`，保存期 `RENOVATION_RETENTION_MONTHS`。
- 發布：照片用 `photos.mjs` 處理（清 GPS、多尺寸）→ 後台建案例、送審、核准 → `sync_cases.mjs` → 閘門都是 `ok` 或 `waived` → `release` 改 `live`。`brand-registry.json` 的 status：`beta` 只在品牌中心標「公開測試」，`live` 才會進全站上方選單。
- 下架：`release` 改回 `staging` 後重新建置；停止收件：`RENOVATION_LEADS = "off"`；移除資料：先備份再跑 `scripts/renovation/rollback.sql`（最後一行清版本紀錄是必要的）。
- 測試：`node --test tests/renovation_calc.test.mjs tests/renovation_check.test.mjs`、`cd finance-lab/worker && bash test/run-e2e.sh`、`tests/renovation_e2e.py`（用法見檔頭；測正式版加 `LIVE=1`）。改標題文字要重跑 `scripts/renovation/font.py`。
- 跨瀏覽器：`tests/renovation_browsers.mjs`（Chromium、Firefox、WebKit）、`tests/renovation_safari.mjs`（macOS 真 Safari）、`tests/renovation_iphone.mjs`（iPhone 模擬器），由 `.github/workflows/renovation-browsers.yml` 在 GitHub 主機執行（推到 `feat/renovation-b5` 會自動跑，也可以在 Actions 手動執行）。
- 正式站收件測試：開 `/renovation/contact/?test=1` 送出，名單與通知信會標「測試」，不計入統計；測完在同一頁用編號和查詢碼刪除。
- repo 是公開的：案例草稿、佐證、原始照片、內部規格不可放進來。
- 2026-12-14 的「Simon 老屋再造」示範站（原定 renew.simonhc.com）已併入本站，不再另外上線。只併功能與主題，示範案例、示範數字和插圖都沒有帶過來。
