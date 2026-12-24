# Simon HC Interior Studio B7.5 Premium（測試版，尚未上線）

正式站仍是 B7.1（main）。B7.5 在分支 `claude/trusting-brown-vxac3i` 的 `public/interior/b75/`，Simon 確認後才合併。沒寫到的沿用 `docs/interior-b68/README.md`。

## 改了什麼
1. **鏡頭**：`goScene` 在 3D 還沒好時記住最後一次選擇；`load3D` 載入家具時若又換房間就再載一次；`World` 準備完成只重新打光、不重設鏡頭；切換房間、換角度、拖曳都會停掉舊的平滑移動（`engine.halt()`）。剖視時牆外改素色底，不露出戶外街景。
2. **預算風險** `risk.js`：綠＝高標≤上限、黃＝上限在低標與高標之間、紅＝上限<低標、灰＝必要工程待確認。工作室、預算頁、三方案、首期、CSV、PDF 都用 `risk()`；總額已含預備金，不再另加。`budget.limAuto` 為 true 才是系統建議值，會隨屋況更新並提示；使用者填過就不再更動。
3. **三方案 3D** `trio.js`：同一個 Viewer 依序算三張（720×480），鏡頭取三案都看得清楚的位置；快取在記憶體與 IndexedDB `trio:<專案>`；失敗會寫原因並改顯示平面配置。不改原專案。
4. **手機三種模式**：看房（預設）、設計、專業，存在 `shc-tier`；打開某工具時會自動切到有它的模式（`needTier`）。
5. **首頁四個入口**：圖用 `scripts/interior/home_shots_b75.cjs` 與三方案算圖產生。
6. **裝修決策報告**（PDF）：決策摘要、健檢圖、三方案比較、必要／可延後工程、投資試算；預覽可點開放大。

## 測試
`tests/interior-b65/ui75.cjs`：`cam:<戶>`、`risk`、`trio`、`trio:m`、`modes:<寬>`、`home`、`pdf:<戶>`。結果見 `TEST.md`。

## 換版與回復
- 上線：合併分支。改 JS 要換資料夾名（目前 `b75/`），再跑 `font_split.py b75`、`guide_numbers.mjs`、`prerender.cjs`。
- 回復：在 main 還原該次合併；B6.5 以前的備份頁不受影響。
