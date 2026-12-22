# Simon HC Interior V3.1（獨立測試版）

- 程式：`public/interior-v31/`（`noindex`，未被任何頁面連結）。正式版 `public/interior/` 未改動。
- 流程：`source.js` 讀圖 → `detect.js` 辨識 → `plan.js` 開口、碰撞、配置 → `plan2d.js` 2D、`engine.js` 3D。`materials.js` 材質、`catalog.js` 家具與風格、`main.js` 介面與復原。
- 家具：`scripts/interior/build_models.py`（`pip install bpy`）→ `optimize_models.mjs`；外部三件用 `convert_khronos.mjs`。授權見 `ASSETS.md`。
- 測試：`python3 -m http.server 8766 -d public`，再執行 `node tests/interior-v31/ui.mjs desktop|tablet|mobile|upload|other|fail`。
- 資料：設定存 localStorage（`shc31:demo`、`shc31:user`），平面圖存 IndexedDB `shc31`，都只在使用者的裝置；頁面沒有分析工具，也不載入第三方資源。
- 回復：刪除 `public/interior-v31/` 即可，正式版不受影響。
