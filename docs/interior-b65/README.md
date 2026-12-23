# Simon HC Interior Studio B6.5（正式版 /interior/，2026-12-23 上線）

前一版 B6.0（`b61/`）的說明見 `docs/interior-b60/README.md`；沒寫到的部分沿用該文件。

## 結構差異
- 程式 `public/interior/b65/`；圖片 `thumbs65/`、`shots65/`；模型沿用 `models60/`，新增 `fridge65.bin`、`outdoor_set65.bin`。
- `decision.js` 預算決策（三方案比較、首期、舊專案選擇、匯入檔檢查）；`site65.js` 屋況與施工條件。
- 展示圖：`scripts/interior/render_shots_b60.cjs`；縮圖：`scripts/interior/thumbs_b65.cjs`；模型：`build_models_b60.py`。

## 規則
- 屋況只會多列工項與提醒，不用係數加價；沒有可靠單價的工項標「單價待填」，不計入總額。
- 首期只影響預算，3D 保留完整配置；提案會列出延後項目。
- 舊專案的開關來源不明時（`budget.ask65`）詢問使用者，不自動改。
- 復原只還原配置與開關，不會清掉之後輸入的單價、數量、上限、屋況。

## 測試
在 `public/` 開 `python3 -m http.server 8766`，`export NODE_PATH=$(npm root -g)`：
- `node tests/interior-b65/budget65.mjs`、`ui65.cjs budget|undo|site|legacy|narrow|pdf65`
- `ui.cjs`、`ui6.cjs`、`houses.mjs` 用法同 B6.0
- `detect/furnish.cjs dev|hold`：上傳圖自動配置的碰撞、通道、鏡頭
- `detect/real.cjs <資料夾>`：真實圖評測。在網站修正好格局 → 我的設計 → 匯出，把 .json 放進資料夾即可計分。**客戶圖不得放進程式庫。**

## 上線與回復
2026-12-23 依 Simon 指示上線。回復：`public/interior/index.html` 換回載入 `b61/`（B6.0 的程式、圖片、模型都還在原處），或還原該次合併。`/interior-b60/` 是 B6.0 備份入口（noindex）。

素材授權同 B6.0；新增的冰箱與陽台桌椅為自製。
