# API_SPEC

V2 目前是**靜態 JSON API**（已上線於 staging，正式站待發布）。動態 D1 API 為規劃，需業主授權建立 D1 與部署 Worker 路由（BLOCKERS #5）。

## A. 靜態 JSON（已實作）
基底：`https://simonhc.com/risk-map/data/`，所有請求加 `?v=<manifest.version>` 以利長期快取。

| 路徑 | 說明 |
|---|---|
| `manifest.json` | `{version, generated_at, data_as_of, files:{path: hash}}` |
| `index.json` | `{columns:[...], rows:[[...]]}`；columns：id, year, date, slug, district_code, label, type, level, relevance, deaths, source_type, cause, related, summary, caveat, date_precision, location_precision, city, district, building, space, n_sources |
| `events/{county_slug}.json` | 該縣市完整公開事件（含 sources：publisher、title、url、date、kind） |
| `aggregates.json` | totals、by_city、by_town、by_year（含 scope）、by_type、by_verification、by_precision、by_relevance、by_source、by_cause、by_created_month、year_city |
| `areas.json` | counties（code、slug、name、towns）、towns（code、name、city_code） |
| `coverage.json` | generated、last_collected、common_gaps、source_status、rows（368 區） |
| `sources.json` | 來源登錄 |
| `../geo/counties.json`、`../geo/towns.json` | GeoJSON（properties：code、name、city） |

縣市 slug：taipei, new-taipei, taoyuan, taichung, tainan, kaohsiung, keelung, hsinchu-city, hsinchu-county, miaoli, changhua, nantou, yunlin, chiayi-city, chiayi-county, pingtung, yilan, hualien, taitung, penghu, kinmen, lienchiang。

## B. 網頁查詢參數（已實作，可分享）
`/risk-map/events/?q=&city=&district=&type=&y0=&y1=&src=&lvl=&rel=&id=&page=`
`/risk-map/map/?…同上…&layer=county|district&t=<年份>&v=<lng>,<lat>,<zoom>`
- type：fire, co, gas, homicide, other；src：official, news, both；lvl：A, B, C, AB；rel：confirmed, likely, unknown, not_residential。

## C. 動態 API（規劃，Cloudflare Worker＋D1）
| 方法 | 路徑 | 權限 | 說明 |
|---|---|---|---|
| GET | `/api/riskmap/events?city=&district=&q=&type=&from=&to=&level=&page=` | 公開 | 只回 `publication_status='published'` 且等級 A–C；C 級不回鄉鎮市區與路段 |
| GET | `/api/riskmap/events/{id}` | 公開 | 單筆公開欄位＋來源 |
| GET | `/api/riskmap/stats/{key}` | 公開 | 讀 `public_aggregates` |
| POST | `/api/riskmap/corrections` | 公開（Turnstile） | 寫 `correction_requests`；不立即改資料 |
| POST | `/api/riskmap/subscribe` | 公開（Turnstile） | 寫 `newsletter_subscribers`（未確認）並寄確認信 |
| GET | `/api/riskmap/confirm?token=` / `unsubscribe?token=` | 公開 | 雙重確認／退訂 |
| GET/POST | `/api/riskmap/admin/*` | Cloudflare Access＋角色 | 審核佇列、合併、發布、稽核紀錄 |

共同規則：回應加 `Cache-Control: public, max-age=300`（公開）、`no-store`（後台）；速率限制每 IP 每分鐘 60 次；錯誤格式 `{error:{code, message}}`；不記錄查詢內容與 IP 原文。
