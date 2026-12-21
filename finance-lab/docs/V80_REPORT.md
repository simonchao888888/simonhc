# V8.0 交付報告（2026-12-19，分支 feat/finance-v80）

> 本報告由實際擷取結果產生；尚未合併到 main 前，正式網站仍是舊版。7 天連續營運驗收尚未開始，不宣稱通過。

## 1. P0 問題原因與修正

| 外部檢查發現 | 原因 | 修正（修資料管線，不是改畫面） |
|---|---|---|
| 核心數據 8/20 正常、11 項延遲 | FRED 自 2026-12-19 起對 GitHub Actions 主機回 HTTP 403，11 項依賴 FRED 的指標全部失敗 | 美債改財政部官方 CSV、CPI／失業率／非農改 BLS 官方 API、新增紐約聯準銀行 EFFR、Fed 區間以 FOMC 聲明為主；FRED 降為備援。分支實跑後 22/24 項正常，只剩 PCE（只有 FRED／BEA 提供）延遲 |
| fred_csv 異常 | 同上 | 健康紀錄改由實際擷取函式寫入，不再被快取成功覆蓋 |
| fsc_news 異常 | 金管會網站對排程主機回 403（列表頁與官方 RSS 都是） | 改官方 RSS（data.gov.tw 6040）＋列表頁備援；仍被擋，列為 BLOCKERS V8-3，不繞過 |
| 數據頁仍用 9 月信用管制 | 信用管制是寫死的 JSON，沒有版本與生效日 | 改為 Policy Registry，依生效日自動切換；已收錄 12/17 決議 |
| 新聞只有官方標題 | 沒有 AI 金鑰，AI 萃取 0 則 | 頁面明確標示未啟用，並顯示官方摘要原文；金鑰列 BLOCKERS V8-1 |
| 重貼現率 2.125% 顯示 2.13% | 網站與電子報用固定 2 位小數 | 新增 `pct()`：至少 2 位、有第 3 位就保留 |
| 五大銀行房貸利率顯示異常 | 月資料新聞稿尚未發布被當成擷取失敗 | 新增「沒有新一期」狀態，沿用最近一期且不算故障 |

## 2. 實際數據核對

| 項目 | 本站擷取值 | 官方來源核對 |
|---|---|---|
| 台灣重貼現率／擔保放款／短期融通 | 2.125%／2.5%／4.375%，2026-12-18 起 | 央行 12/17 公告：2.125%／2.5%／4.375%，12/18 起 ✓ |
| 信用管制 | Policy Registry 2026-12-18 版 | 逐項與央行修正重點對照表核對 ✓（待 Simon 複核） |
| Fed 目標區間 | 4.00%–4.25%，2026-12-10 起 | FOMC 12/9 聲明：升 25bp 至 4.00%–4.25% ✓ |
| EFFR | 4.14%（2026-12-17） | 落在目標區間內 ✓ |
| 美債 2026-12-18（1M…30Y） | 4.31, 4.42, 4.61, 4.74, 4.81, 4.82, 4.82, 4.88, 4.98, 5.41, 5.37 | 與財政部 CSV 2026-12-18 列逐一相同 ✓ |
| 10 年減 2 年 | 0.17 百分點 | 4.98−4.81 ✓（同日同源） |
| ECB 存款機制利率 | 現行 2.5%（2026-09-16 起）；即將生效 2.75%（2026-12-23） | ECB 12/17 新聞稿：12/23 起 2.75% ✓ |
| BOJ | 現行 1.25%；即將生效 1.5%（2026-12-21） | 多家媒體交叉核對；官方原文待核 |
| PBOC | 7 天逆回購 1.40%；LPR 1Y 3.00%／5Y 3.50%（11/20） | 媒體轉述人民銀行公告；官方原文待核 |
| BOE／BOC | 4.0%／2.75% | 官方 API 自動擷取 |

## 3. 官方來源與備援清單

| 資料 | 主要來源 | 備援 |
|---|---|---|
| 美債 1M–30Y | U.S. Treasury Daily Par Yield Curve CSV | FRED DGS*（只補缺日，不平均）；保留上次已查證資料 |
| Fed 政策 | Federal Reserve FOMC 聲明（RSS） | FRED DFEDTARL/U 歷史序列 |
| EFFR | 紐約聯準銀行 Markets Data API | FRED EFFR |
| 美國 CPI／失業率／非農 | BLS Public API v1（每 12 小時最多 1 次） | FRED |
| 美國 PCE | FRED（BEA 需金鑰） | 保留上次資料 |
| 台灣政策利率 | 央行貼放利率頁 | data.gov.tw 10783 |
| 全球央行 | ECB Data Portal、BoE IADB、Bank of Canada Valet、RBA F1.1 | 保留上次資料；即將生效決議人工查證 |
| 金管會新聞 | 官方 RSS（data.gov.tw 6040） | 新聞稿列表頁 |

## 4. 排程健康（分支實跑後的 sources_health.json）

| 來源 | 狀態 | 最後成功 | 最後錯誤 |
|---|---|---|---|
| bls_api | healthy | 2026-12-19T20:31 |  |
| boc_valet | healthy | 2026-12-19T22:11 |  |
| boe_iadb | healthy | 2026-12-19T22:11 |  |
| cbc_fx_api | healthy | 2026-12-19T22:10 |  |
| cbc_opendata_csv | healthy | 2026-12-19T22:10 |  |
| cbc_press | healthy | 2026-12-19T22:11 |  |
| cbc_rates_page | healthy | 2026-12-19T22:10 |  |
| datagov_consumer_loans | healthy | 2026-12-19T22:10 |  |
| dgbas_opendata | healthy | 2026-12-19T22:10 |  |
| ecb_data | healthy | 2026-12-19T22:11 |  |
| ecb_press | healthy | 2026-12-19T22:11 |  |
| fed_monetary | healthy | 2026-12-19T22:11 |  |
| fed_press_all | healthy | 2026-12-19T22:11 |  |
| fred_csv | down | 2026-12-19T08:49 | https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCEPI&cosd=2020-01-01 → HTTP 403 |
| fsc_news | down | 2026-12-18T16:30 | https://www.fsc.gov.tw/RSS/Messages?serno=201202290009&language=chinese → HTTP 403 ｜ https |
| nyfed_api | healthy | 2026-12-19T22:10 |  |
| rba_csv | healthy | 2026-12-19T22:11 |  |
| treasury_csv | healthy | 2026-12-19T22:10 |  |

排程（台北時間）：每 15 分鐘官方公告（新利率決議觸發優先更新）；03:50–05:50 備援；05:30 全面擷取；06:30 每日摘要；09:00、12:00、18:00、22:00 更新；Cloudflare Worker 每小時再觸發一次，以補 GitHub 排程延遲。美債依美東交易日判斷「等待官方發布／資料延遲」，並排除美國債市休市日。

## 5. API 與 AI 營運成本
- 新增來源全部為官方免費公開端點，不需金鑰，**新增成本 $0**。
- AI：目前未設定金鑰，花費 $0；若啟用，管線已有每日上限 `AI_DAILY_BUDGET_USD`（預設 1 美元），且只對新公告萃取一次，15 分鐘排程不重跑 AI、不重建整站。
- Resend 電子報：免費方案（每月 3,000 封）。

## 6. UI 驗收
390／768／1440 px 截圖在 `tests/screenshots/v80/`（首頁資訊條、/rates/、/rates/treasury/、/news/、/data/、/policy/cbc/、房貸試算器），三種寬度皆無水平捲動；殖利率圖表滑鼠與觸控查值測試通過（游標數值與 treasury.json 逐筆相同）。
