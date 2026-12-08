# Source Registry

機器可讀版本：`pipeline/sources.json`。執行結果（last_success_at、last_error_at、retry_count、health_status）由程式寫入 `src/data/sources_health.json`，不手動填寫。網站 /sources/ 即時顯示。

## 優先順序
官方 API ＞ 官方 RSS ＞ 官方公開資料 ＞ 合法網頁擷取 ＞ 具授權新聞來源（目前未使用新聞來源）。

## 已實際運行（2026-12-08 GitHub Actions 驗證）
| source_id | 機構 | 類型 | 端點 | 結果 |
|---|---|---|---|---|
| fed_press_all | Federal Reserve | RSS | federalreserve.gov/feeds/press_all.xml | ✅ 20 則 |
| fed_monetary | Federal Reserve | RSS | feeds/press_monetary.xml | ✅ 15 則 |
| fred_csv | FRED | CSV | fredgraph.csv?id=… | ✅ 7 項指標 |
| cbc_rates_page | 中央銀行 | 合法 HTML | cbc.gov.tw/tw/lp-370-1.html | ✅ 重貼現率 2%（2024-03-22 起） |
| cbc_press | 中央銀行 | 合法 HTML | cbc.gov.tw/tw/lp-302-1.html | ✅ 新聞稿列表（只收 cp-302） |
| fsc_news | 金管會 | 合法 HTML | fsc.gov.tw 新聞稿列表 | ✅ |
| ecb_press | ECB | RSS | ecb.europa.eu/rss/press.html | ✅ |
| datagov_consumer_loans | 央行（開放平臺 6549） | 開放資料 | data.gov.tw API v2 → cbc.gov.tw EF99M01.csv | ✅ 購置住宅貸款餘額 2026-10 |
| dgbas_opendata | 主計總處（開放平臺 6019） | 開放資料 XML | ws.dgbas.gov.tw pr0101a1m.xml | ✅ 台灣 CPI 年增率 2026-10 |

## 尚未接通（見 BLOCKERS.md）
台灣 GDP（只找到新聞稿 PDF）、五大銀行購屋貸款利率（附件格式調整中）、聯徵中心與其他引用型來源（只作文章引用，不自動擷取）。

## 規則
- 只連線到 Registry 列出的主機（SSRF 白名單）、僅 https、拒絕內部 IP。
- User-Agent 標示本站與聯絡方式；每來源遵守 poll_minutes。
- 不繞過付費牆、登入、反爬蟲；robots 或授權不允許的來源不擷取。
