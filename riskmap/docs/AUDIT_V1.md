# AUDIT_V1｜台灣房產事件地圖 V1 現況審計

審計日期：2026-12-09（Asia/Taipei）
審計對象：https://simonhc.com/risk-map/（simonhc repo commit 80d4010，tag `risk-map-v1`）
方法：閱讀程式碼與部署設定；以本機建置結果（與正式站同一份 gh-pages 檔案）在 Chromium 1243 用 Playwright 截圖、Lighthouse 13.7 量測；12/08 另以使用者電腦上的瀏覽器開啟正式網址確認可用、無 Console 錯誤、`/api/hit` 與 `/api/stats` 皆回 200。

> 原則：以下「已確認」皆為實測結果；未實測者標示「推論」或「未測」。

## 1. 現有功能（已確認）
- 單一靜態頁 `public/risk-map/index.html`（233,876 bytes，資料全部內嵌），由 GitHub Actions `deploy.yml` 建置到 gh-pages，Cloudflare Worker「simonhc」讀 gh-pages 回應（約 5 分鐘快取）。
- 資料：消防署火災事件資料 2013–2024 致死火災 1,072 筆（排除自殺）、消防署災情訊息 2025–2026 建物致死火災 45 筆、2018–2024 一氧化碳／氣爆 9 筆、新聞查證 37 筆（新竹市 22、其他 9 縣市 15）。合計 1,163 筆。
- 功能：路名查詢（數字國字轉換）、縣市／鄉鎮市區／年份／起火原因／資料類型篩選、隱藏戶外燒雜草、縣市分色 SVG 地圖（可點選）、每年件數長條、每筆事件可複製連結（#hash）、新聞與消防署紀錄互相跳轉、凶宅定義、購屋檢查清單、資料方法說明。
- 主站整合：品牌列、`/visits.js` 匿名造訪統計、`/feedback/?from=/risk-map/` 更正入口、og.jpg 分享圖。

## 2. 已確認的問題
| # | 問題 | 證據 |
|---|---|---|
| 1 | 地圖不能縮放、拖曳，沒有鄉鎮市區圖層；金門、連江不在地圖上 | 程式碼（SVG 只畫 20 縣市）、截圖 |
| 2 | 手機版先看到大地圖，查詢框在第二屏以下 | screenshots/v1/home-390.png |
| 3 | 篩選條件不會寫進網址，無法分享查詢結果（只有單筆 #hash） | 程式碼 |
| 4 | 沒有統計頁、縣市頁、事件頁，Google 只能索引一頁 | dist/sitemap-0.xml 不含 /risk-map/（Astro sitemap 不收 public/ 檔案） |
| 5 | 缺 `<main>` landmark | Lighthouse：landmark-one-main 未通過 |
| 6 | 手機 Lighthouse 效能 75 分：LCP 2.6 s、TBT 720 ms（整包 1,163 筆資料內嵌並一次渲染） | riskmap/audit/lh_v1_mobile.json |
| 7 | 消防署資料沒有建物用途欄位，頁面只能文字提醒「不一定是住宅」，資料本身沒有「住宅關聯性」分類 | 資料欄位 |
| 8 | 驗證等級只有 B／C，官方資料沒有獨立等級；定位精度沒有欄位化 | 資料結構 |
| 9 | 本機量測時 Console 有 404：`/api/stats`（本機沒有 Worker，正式站不會發生） | 正式站 12/08 實測 200 |

## 3. 資料庫限制
- 風險地圖沒有資料庫：資料以 JSON 內嵌在 HTML。主站 Worker 只綁一個 D1（`env.DB`，造訪統計 `counters`、`meta` 兩表）。
- 事件資料不分片，任何查詢都要下載全部資料（235 KiB，gzip 後約 40 KiB）。
- 沒有版本、審核紀錄、更正紀錄的資料表。

## 4. Cloudflare 服務限制
- 主站 Worker 程式碼在 Cloudflare 後台手動編輯（README.md），repo 沒有主站 Worker 的自動部署；新增 API（電子報、後台、D1 查詢）需要業主在後台貼上程式或提供部署權杖 → 見 BLOCKERS.md。
- 金融研究所另有獨立 Worker（finance-lab，Workers Builds 自動部署，已有 RESEND_API_KEY）。
- 免費方案每天 10 萬次 Worker 請求（README.md 記載）。

## 5. UI 問題（已確認）
- 視覺以米色＋褐色為主，與指令要求的深海軍藍＋深青綠專業風格不同。
- 首頁資訊密度高、說明文字長，主要行動（查路名）不夠突出（手機尤其明顯）。
- 沒有 Loading skeleton、深色模式只靠 light-dark() 自動切換、沒有圖示系統。

## 6. 地圖操作問題（已確認）
- 只能點縣市，無法縮放、拖曳、看鄉鎮市區分布、全螢幕、恢復視角或分享視角。
- 圖例分級是寫死的（1–20／21–60／61–120／>120），不是依資料動態計算。

## 7. 資料覆蓋缺口
- 2013 年 65 筆無街路段；2025–2026 只有消防署公告的重大事件（不完整年度）。
- 非火災命案只有新聞逐筆查證 37 筆；一氧化碳／氣爆只有 2018 年起公告。
- 沒有司法（裁判書、法拍公告）資料；沒有 1990–2012 年資料。
- 368 鄉鎮市區中，有收錄事件的行政區數量見 DATA_COVERAGE.md（V2 產生）。

## 8. 建議的技術調整（V2 採用）
- 多頁靜態站（首頁、地圖、統計、事件庫、22 縣市頁、指南、方法、更新、司法、通報、關於），資料改為版本化 manifest＋縣市分片 JSON，首頁只載入預先聚合的統計。
- MapLibre GL JS（自帶、不依賴外部底圖）＋官方縣市／鄉鎮市區界線，做可縮放的分色圖；沒有可公開的精確座標，因此不做點位群聚與熱力圖（見 BLOCKERS）。
- 統計中心使用 Apache ECharts（延遲載入）。
- 事件資料加入 verification_level（A／B／C）、residential_relevance、location_precision、date_precision 等欄位；Python 管線輸出 coverage_report.json。

## 9. 改版前效能數據（Lighthouse 13.7，本機伺服器，Chromium 1243）
| 項目 | 手機 | 桌面 |
|---|---|---|
| Performance | 75 | 100 |
| Accessibility | 99 | 99 |
| Best Practices | 96 | 96 |
| SEO | 100 | 100 |
| LCP | 2.6 s | 0.6 s |
| TBT | 720 ms | 0 ms |
| CLS | 0 | 0 |
| 傳輸量 | 235 KiB | 235 KiB |
DOM 元素 1,296 個；五種寬度（1440／1920／768／390／360）皆無水平溢出。

## 10. 改版後驗收目標（實驗室數據）
- 首頁手機 LCP ≤ 2.5 s、CLS ≤ 0.1、TBT ≤ 200 ms；Accessibility ≥ 90、SEO ≥ 95。
- 五種寬度無水平溢出、無未處理 JS 錯誤。
- 所有頁面的 KPI 與地圖、統計數字一致（同一份聚合資料）。
- 公開資料不含禁止欄位（門牌號、樓層、姓名），測試自動檢查。
- 原有網址 /risk-map/ 及單筆 #hash 連結持續可用；主站其他頁面不受影響（完整建置 619 頁通過）。
