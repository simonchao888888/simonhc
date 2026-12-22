# Simon HC Interior V3.1（正式版 /interior/）

- 程式：`public/interior/`（JS、CSS 在 `js31/`）。舊版 V1 備份在 `public/interior-v1/`（`noindex`，未連結）。
- 快取：正式站 Worker 以路徑快取 JS 1 小時且忽略 `?v=`。改版時請把 `js31/` 換成新資料夾名稱並更新 `index.html`，避免新舊模組混用。
- 流程：`source.js` 讀圖 → `detect.js` 辨識 → `plan.js` 開口、碰撞、配置 → `plan2d.js` 2D、`engine.js` 3D。`materials.js` 材質、`catalog.js` 家具與風格、`main.js` 介面與復原。
- 家具：`scripts/interior/build_models.py`（`pip install bpy`）→ `optimize_models.mjs`；外部三件用 `convert_khronos.mjs`。授權見 `ASSETS.md`。
- 測試：`python3 -m http.server 8766 -d public`，再執行 `node tests/interior-v31/ui.mjs desktop|tablet|mobile|upload|pdf|other|fail`。
- 資料：設定存 localStorage（`shc31:demo`、`shc31:user`），平面圖存 IndexedDB `shc31`，都只在使用者的裝置；頁面沒有分析工具，也不載入第三方資源。
- 回復：把 `public/interior/` 換回 `public/interior-v1/` 的內容（移除 noindex），推到 main。
