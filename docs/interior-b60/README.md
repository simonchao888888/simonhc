# Simon HC Interior Studio B6.0（測試版，尚未上線）

正式站 `/interior/` 仍是 B5.0。B6.0 在 `public/interior-b60/`（noindex）。回復節點：commit 9349a484。

## 結構
- 畫面：`index.html`、`b60/style.css`、`b60/app.js`（工作室）、`home.js`（首頁）。
- 辨識：`detect.js`（B6 演算法 `opt.alg=6`）、`detect5.js`（舊專案沿用，結果不變）、`detectw.js`（背景執行緒）、`ocr.js`（本機讀房名）。
- 平面：`plan.js`、`plan2d.js`、`houses.js`（十戶）、`fit.js`、`layout.js`。
- 3D：`engine.js`、`cam.js`、`materials.js`、`tex.js`、`loader.js`、`catalog.js`。
- 功能：`health.js` 健檢、`budget.js` 20 類預算、`reno.js` 前後比較、`purpose.js` 使用目的與投資試算、`pdf.js` 提案、`site.js` 聯絡管道設定、`store.js` 本機儲存。
- 模型：`scripts/interior/build_models_b60.py` → `optimize_b60.mjs`；展示圖：`render_shots_b60.cjs`（全部由網站的 3D 引擎算出）。

## 上傳流程：先確認格局，再配置家具
1. 上傳後專案為 `P.draft=true`，只有 2D 平面與格局工具；3D、家具、預算、提案都要確認後才開放。
2. 點圖上的牆、門窗、房間即可選取：刪除、拖曳、改類型、改寬度、改用途、刪除誤抓的空間。每一步可復原。
3. 刪外牆若會讓房間變成室外，系統還原並說明。
4. 按「確認格局」才自動配置家具。之後可「回到格局確認」，保留或重配家具。
- 修正記在 `over.edits`（矩形 `r` 為圖片比例座標，不受尺寸校正影響）、`over.addOps`、`over.openings`、`over.at`（`del:1` 為刪除空間）。

## 測試
在 `public/` 開 `python3 -m http.server 8766`，`export NODE_PATH=$(npm root -g)`，可並行：
- `node tests/interior-b60/ui.cjs layout|edit|edit2|edit3|plan|store|upload|upload2|report|houses`
- `node tests/interior-b60/ui6.cjs fix1|fix2|fix3|fixm|migrate|compare|states|health|money|draw|view|view2|mobile`
- `node tests/interior-b60/houses.mjs`、`tests/interior-b60/detect/`（見該處 README）

## 上線方式（需 Simon 同意）
1. 把 `public/interior/` 複製成 `public/interior-b50/` 並加 noindex。
2. 用 `public/interior-b60/` 取代 `public/interior/`，移除 noindex 與「測試版」字樣；資料夾 `b60/`、`thumbs60/`、`shots60/`、`models/` 需是新名稱（正式站快取忽略查詢字串，JS 1 小時、圖片 7 天）。`models/` 與 B5.0 同名，上線前要改名。
3. 回復：反向操作，或還原該次合併。專案存在同一個瀏覽器資料庫，B5.0 專案可直接開啟。

## 素材授權
- 家具模型、材質、窗景：程式產生，本專案自製。
- `kh_chair`：SheenChair，Eric Chadwick／Wayfair，CC0。
- `kh_glam_sofa`：GlamVelvetSofa，Eric Chadwick／Wayfair，CC BY 4.0（改材質與尺寸，加入環境遮蔽）。
- `kh_plant`：DiffuseTransmissionPlant，Eric Chadwick／DGG，CC BY 4.0；原始模型 Rico Cilliers，CC0（已簡化）。
- three.js MIT；PDF.js Apache-2.0；tesseract.js 與繁中辨識資料 Apache-2.0；Noto Serif TC OFL 1.1。
