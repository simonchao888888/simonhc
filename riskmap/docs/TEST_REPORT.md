# TEST_REPORT

測試日期：2026-12-09（Asia/Taipei）。環境：雲端 Linux、Python 3、Node 22、Playwright-core 1.59＋Chromium 1243（WebGL 以 SwiftShader 軟體繪圖）、Lighthouse 13.7。網站以本機 `python3 -m http.server`（**未壓縮、無 CDN**）提供，因此效能數字比正式站保守。

## 1. 資料測試 `python3 -m unittest tests.test_pipeline` — 16/16 通過
公告解析（月日格式、年齡不計入死亡、「救出 N 人」不計入、巷弄移除、自殺與無死亡排除、跨兩區標記、列表解析）、路名正規化、消防署 CSV、隱私規則、同系媒體獨立性、筆數核對、無禁止欄位、22／368 索引、D1 schema 約束載入。

## 2. 功能測試 `node tests/e2e.mjs` — 43/43 通過（結果 `audit/e2e_v2.json`）
所有預期值都由公開資料檔計算後與畫面比對：
- 資料一致：index 1,156 筆＝統計總數＝22 個縣市分檔合計；22 縣市、368 鄉鎮市區；無 D 級；C 級只到縣市。
- 隱私：公開文字無門牌／樓層／巷弄號；分檔無姓名、門牌、樓層、座標、電話欄位。
- 事件庫：台北 94、金門 5、澎湖 4、連江 0、新竹市 23（畫面＝資料）；網址同步；台北 12 區選單；鄉鎮市區篩選；路名「基隆路」搜尋；類型＋等級組合；年份區間；無結果說明；每頁 30 筆；分享網址還原。
- 地圖：WebGL 畫布、總數、澎湖／金門／連江跳轉、切換鄉鎮圖層寫入網址、`?city=` 還原。
- 22 個縣市頁 KPI 全部與資料一致。
- 統計：368 區表、圖表全部繪製、CSV 下載內容為 22 縣市聚合（不含路段）。
- 響應式：1920／1440／768／390／360 × 7 頁，無水平捲動。
- V1 舊連結 `#f-D18D08H1` 轉到 `events/?id=nfa-D18D08H1`；深色模式切換。
- 全程無未處理 JS 錯誤（唯一 Console 訊息是本機沒有主站 Worker 的 `/visits.js`、`/api/*` 404，正式站不會發生）。

## 3. Lighthouse（手機為模擬 4 倍 CPU 降速＋慢速 4G）
| 頁面 | 效能 | 無障礙 | 最佳做法 | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| 首頁 手機 | 100 | 100 | 96 | 100 | 1.3 s | 0 | 20 ms |
| 首頁 桌面 | 100 | 100 | 96 | 100 | 0.3 s | 0 | 0 ms |
| 事件庫 手機 | 100 | 100 | 96 | 100 | 1.0 s | 0.004 | 50 ms |
| 統計 手機 | 84 | 100 | 96 | 100 | 1.2 s | 0.076 | 570 ms |
| 統計 桌面 | 100 | 100 | 96 | 100 | 0.3 s | 0.023 | 50 ms |
| 地圖 手機 | 74 | 100 | 96 | 100 | 0.9 s | 0.022 | 1,240 ms |
| 地圖 桌面 | 99 | 100 | 96 | 100 | 0.3 s | 0.008 | 110 ms |
| **V1 首頁 手機（改版前）** | 75 | 99 | 96 | 100 | 2.6 s | 0 | 720 ms |

- 規格目標 LCP ≤ 2.5 s、CLS ≤ 0.1、無障礙 ≥ 90、SEO ≥ 95：**全部頁面達成**。
- 最佳做法 96：本機缺主站 `/visits.js` 造成 Console 404，正式站不會發生。
- 地圖手機 TBT 偏高：MapLibre（約 1 MB 未壓縮）在軟體 WebGL＋4 倍降速下執行；統計手機 TBT 來自 ECharts。兩者都不影響 LCP／CLS。
- 原始報告：`riskmap/audit/lh_v2_*.json`、`lh_v1_*.json`。

## 4. 合成資料壓力測試 `node tests/load_synthetic.mjs`（結果 `audit/load_synthetic.json`）
合成資料只在測試瀏覽器內攔截 `index.json` 替換（複製公開列並改 id 為 `SYN-…`），**沒有寫入檔案或發布**。
| 筆數 | 事件庫 桌面 就緒 | 事件庫 手機（4 倍降速）就緒 | 篩選台北（手機） | 地圖 桌面 就緒 | 記憶體 | 未壓縮資料量 |
|---|---|---|---|---|---|---|
| 1,156（實際） | 0.33 s | 0.75 s | 0.18 s | 0.21 s | 4–8 MB | 276 KB |
| 10,000 | 0.37 s | 0.90 s | 0.18 s | 0.48 s | 15–19 MB | 2.3 MB |
| 50,000 | 0.86 s | 1.60 s | 0.11 s | 0.93 s | 40–44 MB | 11.5 MB |
| 100,000 | 1.41 s | 3.11 s | 0.29 s | 1.68 s | 80–103 MB | 23 MB |
結論：目前的單一索引檔架構可支撐約 1 萬筆；超過 5 萬筆時下載量過大（本機無網路延遲，實際更慢），應改為縣市分片索引＋D1 查詢 API（API_SPEC C 節）。

## 5. 主站相容性
- 在副本執行 `npm ci && SITE_URL=https://simonhc.com npm run build`：Astro **619 頁**建置成功（與改版前相同），`hash_assets.mjs` 改寫 653 個頁面（含風險地圖 34 頁）的 `/visits.js` 雜湊檔名。
- `dist/robots.txt` 含兩個 Sitemap；`dist/risk-map/` 34 個 index.html 與資料檔完整。
- `src/` 只改動 `src/pages/robots.txt.ts` 一行。

## 6. 去重合併清單（7 組，官方為主）
nfa-D24E26W1 ↔ hc-2024-05-cdl-fire｜nfa-D18D08H1 ↔ hc-2018-04-house-fire｜nfan-11841 ↔ new-2013-05-tianfu-co｜nfa-D22F15W1 ↔ n-2022-06-tire-shop-arson｜nfa-D14L19E1 ↔ n-2014-12-guanghua2-fire｜nfa-D19J14W1 ↔ n-2019-10-nanya-fire｜nfa-D14I04C2 ↔ n-2014-09-xida-fire

## 7. Mac 每日更新腳本（`ops/install_mac.sh`、`ops/daily_update.sh`）
- **2026-12-09 首次在 Mac mini 安裝失敗**：第 1 步印出後即中止，訊息 `bash: line 28: PY?: unbound variable`。原因：macOS 內建 bash 3.2 在 UTF-8 語系下，把緊接在 `$PY` 後面的全形括號「（」的第一個位元組（0xEF）當成變數名稱的一部分；先前只用 bash 5（Linux）測試，沒有重現。
- 修正：所有變數改寫為 `${VAR}`；不再使用 here-string 與 `=~`；`mktemp` 改用明確樣板；通知文字改以參數傳給 AppleScript（外部資料不會被當成程式碼）；抓取第一頁失敗就不再重試其餘頁面（失敗時 4 秒內結束）；錯誤原因寫入紀錄；Python 最低版本改為 3.9（與完整管線一致）。
- 靜態檢查 `python3 -m unittest tests.test_ops_scripts` — 6/6：變數一律加大括號、沒有 bash 4 以後的語法、`bash -n`、檔案清單涵蓋所有管線模組、通知以參數傳遞。
- 端對端模擬 `bash tests/ops_e2e.sh` — 23/23：以 ISO-8859-1 語系重現 macOS 的位元組分類（**舊版腳本在此環境於同一行以同樣訊息失敗，新版通過**），搭配 Python 3.9、假的 `launchctl`／`osascript` 與本機假消防署頁面，涵蓋：全新安裝、重複安裝、launchd 式環境（無語系、系統 PATH）、消防署連不上、GitHub 連不上、惡意檔名不會被執行。
- 管線單元測試另在 Python 3.9 執行 16/16。
- 限制：沙箱取不到真正的 bash 3.2 與 macOS，以上是行為模擬；真機結果見 DEPLOYMENT.md「上線紀錄」。

## 8. 未測試／限制
- Safari／WebKit：雲端環境無法安裝（BLOCKERS #12）。
- 真實手機 GPU 效能：以 SwiftShader 模擬，真機通常更快。
- Mac mini 每日抓取的線上連線：雲端無法連到消防署網站，只測解析器（BLOCKERS #11）。
- 正式網域上的 V2：尚未上線，staging 預覽另見最終報告。
