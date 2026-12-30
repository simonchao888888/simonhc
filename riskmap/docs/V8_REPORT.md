# 凶宅研究所 V8.0：交付報告（2026-12-31）

依業主 2026-12-30 的「V8.0｜Map-first 精品級 UI 落地工程」規格改版。**只上預覽站，正式站仍是 V7。**

- 預覽站：https://simonhc.com/risk-map-preview/ （noindex）
- 正式站：https://simonhc.com/risk-map/ （這次沒有動）
- 換正式站：業主明確同意後才執行 `bash site/v8/switch_to_production.sh`

## 現況稽核（改版前）
| 項目 | 結果 |
|---|---|
| 已完成（沿用） | 五種地圖模式、368 行政區、統計四頁籤與 CSV、6 件裁判、國土測繪中心界線、OpenFreeMap 街道底圖 |
| 要修（已修） | 正式站的頁面與資料檔不是同一批：頁面寫 5,268 筆（04ed3f38ad07），地圖與列表讀到 5,264 筆（e8aaaf86b59e）。原因是建置測試會覆寫正式站的資料檔。測試已改寫到暫存資料夾，並新增 `site/release_check.py`，不同批就算測試失敗。正式站的檔案會在下一次每日更新時一併修正 |
| 要修（已修） | 首頁 4,788px 高、地圖不在首屏主位；手機首頁 10,223px、底部固定列占畫面 |
| 已查明 | 規格提到統計頁另有版本 3c22a7772886：那是 12 月 30 日 10:09 那一批頁面的版本，14:10 每日更新後全站都變成 04ed3f38ad07。抓到舊版是擷取時間或快取的差別，不是統計算錯 |

## 改了什麼
- **首頁**：標題與搜尋同一列，下面就是三欄地圖工作台（縣市與行政區列表、地圖、區域摘要）。點縣市會移動地圖、載入行政區、更新列表與摘要。手機改成地圖加可拉起的底部面板，沒有固定列。頁高 1440px 由 4,788 變 2,527，390px 由 10,223 變 4,106。
- **地圖引擎**：行政區地圖改用向量圖（國土測繪中心界線），不需要 WebGL；街道、深色、2.5D 用到才下載 MapLibre 與 OpenFreeMap／國土測繪中心圖磚。圖磚或 WebGL 不能用時留在行政區地圖並提示重試。
- **完整地圖**：剛好一個畫面高。篩選、圖層、年份時間軸、2.5D（標明高度是筆數，不是危險程度）、紀錄清單、分享連結。V7 的分享連結照樣能用。
- **統計**：圖表預設只算事故（件），交易揭露（戶）與裁判（件）分開。368 區表格可搜尋、分頁。兩張名稱相近、數字不同的圖改了名稱與定義。
- **事件與司法**：事件先列位置、類型與查證等級，展開才讀摘要與來源。司法可依爭點、法院、年份查，當事人主張與法院認定分區，維持「研究初稿」標示，6 件內容沒有改寫。
- **隱私（最小揭露）**：
  - 實價登錄備註只公開到路段與月份，頁面、JSON、CSV 都沒有門牌、樓層、總價、登錄編號；備註裡的地址與金額以 ○ 代替。
  - 更正與作業紀錄只公開改了哪些欄位；「資料限制」拿掉搜尋次數等工作筆記；新聞來源標題一律改成中性寫法（媒體：地點＋類型）。
  - 搜尋輸入門牌或樓層，在瀏覽器裡就拿掉，不會進到網址。
  - 14 筆新聞事件的摘要或來源標題寫到樓層，已拿掉。撤下或併入別筆的紀錄留說明頁，避免快取繼續送出舊內容。

## 驗收
<!--QA-->

## 資料版本、費用
<!--DATA-->

## 還沒做到、需要業主決定
<!--TODO-->

## 回復方式
- 預覽站回到 V7：`echo v7 > site/PREVIEW_EDITION && bash site/v4/build.sh`。
- 正式站換成 V8 後要退回：`echo v7 > site/PRODUCTION_EDITION && python3 site/build_site.py`，或 `git revert` 切換的那個 commit。
- 實價登錄要顯示門牌：`REGISTRY=address bash site/v8/switch_to_production.sh`。

## 檔案
- 產生器 `site/v8/`（`build_v8.py`、`geo8.py`、`data8.py`、`assets/`）；資料管線 `pipeline/registry_public.py`、`pipeline/log_public.py`、`pipeline/v4_build.py --registry road`。
- 檢查 `site/release_check.py`、`tests/test_v4.py`（V8 的 7 項）、`tests/v8_e2e.cjs`、`v8_axe.cjs`、`v8_perf.cjs`、`v8_lh.sh`、`v8_safari.mjs`、`tests/ios/`；跨瀏覽器流程 `.github/workflows/riskmap-browsers.yml`、`riskmap-mac.yml`（截圖放在 `risk-map-v8-shots`、`risk-map-v8-shots-mac` 分支）。
- risk-map 以外只動了 `CLAUDE.md`、`.gitignore` 與上面兩支流程；樣式只在 risk-map 的頁面載入，沒有動母站的 CSS。
