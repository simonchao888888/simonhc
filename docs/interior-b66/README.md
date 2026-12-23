# Simon HC Interior Studio B6.6（95 分優化，分四階段上線）

沒寫到的部分沿用 `docs/interior-b65/README.md`。

## 階段一：不迷路、不誤導
- `route.js`：`#/studio/專案/檢視/面板`、`#/budget/專案` 等。使用者操作一次只新增一筆紀錄；收合面板等於回到打開前。舊網址 `#demo`、`#budget` 仍可用。
- 重新整理會從瀏覽器資料庫還原同一個專案與畫面；只有真的還沒存到才跳離開提醒。
- `health.js`：資料完整度低於 90% 時 `total` 為 null，`need` 列出缺什麼；每個扣分項目的 `lose` 都有位置、差多少、改法。
- `dims.js`：讀圖上的尺寸文字，用標註線與其他尺寸互相核對後提出**建議**，使用者按「對，套用」才會改比例。
- 房間形狀與房名的把握分開；缺口沒確認時會逐一帶去看，可略過但會說明影響。

## 測試（本機 `public/` 開 8766）
- `ui66.cjs nav|navm|reload|health|scale|gap`，其餘 `ui.cjs`、`ui6.cjs`、`ui65.cjs` 同前；一次最多 4 組，否則軟體 3D 會逾時。
- `detect/twenty.cjs`：20 張測試圖，結果見 `plan-test-report.md`；`detect/dims.cjs`：尺寸文字。

## 回復
`public/interior/index.html` 改回載入 `b65/`（B6.5 檔案都在原處），或還原該次合併。`/interior-b65/` 是 B6.5 備份入口（noindex）。
