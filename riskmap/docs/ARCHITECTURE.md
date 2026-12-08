# ARCHITECTURE

```
資料來源                     本機／Mac mini（Python）                       GitHub                    Cloudflare
───────────                 ───────────────────────                       ──────                    ──────────
消防署火災開放資料 CSV ─┐   fire_data_import ─┐                          simonhc repo              Worker「simonhc」
消防署災情訊息公告 ─────┼─► source_connector ─┼─► location_normalizer      public/risk-map/ ──build──► gh-pages ──► 讀 raw 檔回應
新聞（人工查證）────────┘   news_ingestion ───┘   event_classifier           (靜態 HTML/JSON)                   /risk-map/*（約 5 分鐘快取）
                                                  event_deduplicator                                        D1（env.DB：造訪統計）
                                                  source_verifier                                           ─ 未來：riskmap D1、API
                                                  privacy_filter（失敗即停止）
                                                  review_queue（新事件只進佇列）
                                                  statistics_builder
                                                  public_data_publisher ─► public/risk-map/data/*.json
                                                  site/build_site.py ────► public/risk-map/**/index.html
```

## 前端
- 純靜態多頁網站（34 頁），不依賴框架；共用 `assets/app.js`（主題、選單、工具）、`filters.js`（篩選與網址同步，事件庫與地圖共用）。
- 地圖：MapLibre GL JS 5.24（自帶，不載入外部底圖），資料為國土測繪中心縣市／鄉鎮市區界線（mapshaper 簡化，counties 57 KB、towns 208 KB）。
- 圖表：Apache ECharts 5.6（SVG renderer，進入畫面才繪製）。圖示：Lucide（inline SVG sprite）。
- 字體：Noto Sans TC＋Inter（Google Fonts，display=swap）；系統字型備援。這是全站唯一的外部資源（地圖、圖表、圖示皆自帶）。
- 資料載入：`manifest.json` 版本號 → `?v=` 快取破壞；首頁只讀 `aggregates.json`（聚合），事件庫與地圖讀 `index.json`（公開欄位索引），來源細節按縣市分片 `events/<slug>.json` 延遲載入。

## 資料檔（public/risk-map/data/）
| 檔案 | 內容 | 大小（未壓縮） |
|---|---|---|
| manifest.json | 版本、資料日期、各檔雜湊 | 1.5 KB |
| index.json | 1,156 筆公開欄位（columns＋rows） | 476 KB |
| events/<slug>.json ×22 | 含來源清單的完整公開事件 | 合計 1.3 MB |
| aggregates.json | 所有統計（縣市、鄉鎮、年份、類型、等級…） | 68 KB |
| areas.json | 22 縣市＋368 鄉鎮市區代碼 | 43 KB |
| coverage.json | 368 區涵蓋率 | 78 KB |
| sources.json | 來源登錄 | 4 KB |
| search.json | 首頁搜尋建議 | 53 KB |

## 規模上限（壓力測試，見 TEST_REPORT）
單一 index.json 方式在 1 萬筆內順暢；5 萬筆以上（未壓縮 11–23 MB）應改為：依縣市分片索引＋Cloudflare D1 查詢 API（API_SPEC 已定義），首頁與統計仍用預先聚合檔。

## 與主站整合
- 共用網域與 Worker，不新增子網域；`/visits.js` 造訪統計沿用主站（建置時由 `scripts/hash_assets.mjs` 改寫成雜湊檔名）。
- `robots.txt` 新增 `Sitemap: https://simonhc.com/risk-map/sitemap.xml`（Astro sitemap 不收 public/ 檔案）。
- 更正與通報導向主站 `/feedback/?from=/risk-map/...`，不另建表單後端。
