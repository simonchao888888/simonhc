# Simon HC Interior Studio B6.7（95 分優化，分四階段上線）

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

## 測試（本機 `public/` 開 8766）
- `ui66.cjs nav|navm|reload|health|scale|gap`，其餘 `ui.cjs`、`ui6.cjs`、`ui65.cjs` 同前；一次最多 4 組，否則軟體 3D 會逾時。
- `ui67.cjs race|five|fivem|cond|legacy`：階段二。
- `detect/twenty.cjs`：20 張測試圖，結果見 `plan-test-report.md`；`detect/dims.cjs`：尺寸文字。

## 回復
`public/interior/index.html` 改回載入 `b65/`（B6.5 檔案都在原處），或還原該次合併；B6.6 要從 git 歷史還原 `b66/`。`/interior-b65/` 是 B6.5 備份入口（noindex）。
