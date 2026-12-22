# Simon HC Interior Studio B5.0（測試版 /interior-b50/，尚未上線）

正式站仍是 V3.1（`public/interior/`）。本版未經 Simon 確認，不得合併到 main。

## 結構
- 畫面：`public/interior-b50/index.html`、`b50/style.css`（沿用交接包 ui.css）、`b50/app.js`。
- 資料：`houses.js` 六戶獨立格局、`plan.js` 辨識後的平面／配置／三方案、`cam.js` 鏡位、`health.js` 健檢、`budget.js` 預算、`store.js` IndexedDB、`pdf.js` 提案 PDF。
- 3D：`engine.js`、`materials.js`、`loader.js`、`catalog.js`；模型由 `scripts/interior/build_models_b50.py` 產生，`optimize_b50.mjs` 壓縮。
- `shots/`、`thumbs/` 全部由同一套 3D 模型算出，沒有使用交接包的 AI 情境圖。改模型或格局後要重新產生。

## 相對 V3.1 的改變
1. 衛浴：小空間改用「剖視鏡位」（切開鏡頭側的牆、門改為關上），畫面左上會標示「剖視」。走動時回到室內。
2. 廚房、臥室、衛浴模型重做；六戶共用同一套模型與材質。
3. 手機：面板可收合、拖曳 15／40／80%，不蓋住畫布與導覽；按鈕不換行。
4. 載入：先顯示預覽圖再載入 3D；示範屋合計約 4.7 MB（V3.1 約 6.7 MB）；縮圖預先算好。
5. PDF 會在前 8 頁自動找平面圖；輸入坪數後總面積與輸入值一致。
6. 新增：六戶、八風格、三方案、健檢定位、日夜光、預算 19 項＋預備金、專案版本比較、JSON 匯出入、提案 PDF。

## 測試
在 `public/` 開 `python3 -m http.server 8766`，再執行（可並行）：
`node tests/interior-b50/ui.cjs layout|edit|plan|store|upload|upload2|report|houses`

未測：真實建商平面圖、實體手機、有顯示卡電腦的流暢度、Safari／Firefox。

## 限制
- 預算單價是示範數字（2026-12-22），不是市場行情；設計費與家電預設不計入。
- 健檢門檻是常用經驗值，不是法規。未校正尺寸時不評估。
- 諮詢表單未做：尚無確認的聯絡方式與平面圖分享授權文字。

## 素材授權
- `kh_chair` CC0；`kh_glam_sofa` CC BY 4.0；`kh_plant` CC BY 4.0 與 CC0（Khronos glTF Sample Assets，作者標示在頁面「模型來源與授權」）。其餘模型、材質、窗景為本專案自製。
- three.js MIT；PDF.js Apache-2.0；Noto Serif TC OFL 1.1（子集字型）。

## 上線與回復
上線前把 `b50/` 內容換到 `public/interior/`，保留資料夾名 `b50/` 避開正式站 1 小時 JS 快取，移除 `noindex`，並把 V3.1 備份為 `public/interior-v31/`。回復時把備份換回即可。測試版不需要時，直接刪除 `public/interior-b50/`。
