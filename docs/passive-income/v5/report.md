# V5 報告：Lighthouse、測試、SEO、資料完整度、評分、未完成、成本、部署

建置版本：feature/passive-income-v5（2026-12-09）。以下數字都是實測或由資料庫計算，沒有估計值。

## 1. Lighthouse 實測（行動版、模擬節流、本機靜態伺服器）

| 頁面 | 效能 | 無障礙 | 最佳做法 | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
|/passive-income/|92|100|96|100|3.2 s|0|0 ms|
|/passive-income/library/|94|99|96|100|2.8 s|0.004|40 ms|
|/passive-income/domain/finance/|97|100|96|100|2.6 s|0|0 ms|
|/passive-income/whole-unit-rental/|98|100|96|100|2.0 s|0|70 ms|
|/passive-income/stock-lending/|97|100|96|100|2.3 s|0|90 ms|
|/passive-income/yacht-charter/|99|100|96|69|1.8 s|0|0 ms|
|/passive-income/excavator-rental/|98|100|96|69|2.3 s|0|20 ms|
|/passive-income/online-course/|98|100|96|100|2.1 s|0|0 ms|
|/passive-income/asset-map/|100|100|96|100|1.5 s|0|0 ms|
|/passive-income/compare/|99|98|96|100|1.9 s|0|20 ms|
|/passive-income/tools/|99|100|96|100|1.9 s|0|40 ms|
|/passive-income/activation/|98|100|96|100|2.1 s|0|0 ms|
|/passive-income/cases/|99|100|96|100|2.0 s|0|0 ms|
|/passive-income/guide/|100|100|96|100|1.4 s|0|30 ms|
|/passive-income/newsletter/|100|100|96|100|1.4 s|0|0 ms|
|/passive-income/saved/|100|100|96|66|1.4 s|0|0 ms|
|/passive-income/image-credits/|100|100|96|100|1.5 s|0|0 ms|

- 桌機版首頁：效能 100／無障礙 96（之後已修正工具列連結對比）／最佳做法 96／SEO 100，LCP 0.7 s。
- **未達標**：首頁行動版 LCP 3.2 s（目標 ≤2.5 s）、收入大全 2.8 s、金融領域頁 2.6 s。本機測試時 Google Fonts 連不到（沙盒無外網），首頁 LCP「渲染延遲」2.4 s 主要卡在字型；上線後需在正式網址重測。
- 最佳做法 96：本機沒有 `/api/stats`（正式站有）與 Google Fonts，主控台出現 404／連線錯誤。
- SEO 66～69 的頁面是刻意 `noindex`（資料不足的研究頁、我的收藏）。
- INP：Lighthouse 實驗室測不到 INP，以 TBT（0～90 ms）代替；真實 INP 需上線後看 Chrome UX 報告。
- 原始報告（HTML＋JSON）：`docs/passive-income/v5/lighthouse/`。

## 2. 測試
| 測試 | 結果 |
|---|---|
| `tests/pi.test.mjs`（公式、資料驗證、建置頁面） | 50/50 通過 |
| `tests/pi_e2e.py`（Playwright：搜尋、同義詞、股票質押導向、篩選、分頁、收藏、比較 4 項上限、只看差異、試算器即時更新、資產地圖、表單、手機比較表） | 25/25 通過 |
| `tests/tools.test.mjs`、`tests/consistency.py`（主站） | 通過 |
| 截圖 11 頁 × 5 寬度（390／768／1024／1440／1920） | 改版前後各 55 張，全部無水平溢出、無 JS 錯誤：`docs/passive-income/screenshots/v5/` |

試算器測試重點：13 種試算器（新增存款、遊艇；股票出借、出租、設備、自助洗衣、數位產品改為專屬輸入）預設值全部有限且在滑桿範圍內；每種都輸出「營業收入／營運淨現金流／經濟淨收益／本金返還」四個分開的數字；悲觀≤基準≤樂觀；公式全部公開在頁面上。

## 3. SEO
- 每頁：獨立 title／description、canonical、OG／Twitter、BreadcrumbList、Organization。
- 研究頁：Article（作者＝Simon 被動收入研究所、`creativeWorkStatus`＝研究狀態、citation＝來源網址）＋ FAQPage。
- 資料不足的研究頁與「我的收藏」為 noindex；`config.publish` 為 true。
- 未做：真人作者頁（Person schema）與 Simon 人工審核紀錄——需 Simon 本人審核後才能標示。

## 4. 研究資料庫完整度
| 項目 | 目標（V5） | 現況 |
|---|---|---|
| L1 基礎百科 | 203 | **203**（171 L1＋32 L2 對應候選；全部有原理、成本、風險、資格欄位） |
| L2 研究初稿 | ≥100 | **33**（未達標） |
| L3 實戰研究（人工審核＋真實案例） | ≥30 | **0**（未達標：需 Simon 審核與訪談） |
| 有收益情境 | — | 20；市場數據錨定 16；計算 CQI 16；正式排名 13 |
| 查證數據 | — | 127 筆；來源 122 筆（A 38／B 60／C 24） |
| 公開案例 | — | 6 則（全部附來源） |
| 研究專屬封面照片 | 每份研究 | 33 份中 32 份有專屬照片（1 份重新下載中） |

## 5. 95 分評分表（自評，無證據者不給分）
| 項目 | 配分 | 得分 | 證據／扣分原因 |
|---|---|---|---|
| 品牌與設計系統 | 10 | 9 | 色票、字型、8px 間距、12 欄格線已實作（design-system.md）；Noto Serif 標題在本機無法驗證字型載入 |
| 首頁 15 區塊 | 8 | 7 | 10 個主要區塊＋統計列＋領域入口；個別區塊合併 |
| 圖片系統 | 8 | 7 | 60 張開放授權照片、WebP 四種寬度、manifest、授權頁；部分主題照片相關性普通 |
| 收入大全（篩選、切換、收藏、比較、同義詞） | 10 | 10 | 14 個篩選、卡片／表格、分頁、e2e 測試 |
| 研究頁 A–Q | 12 | 11 | 17 段全部實作；L3 案例不足 |
| 圖表 | 8 | 7 | 圓環、堆疊、瀑布、折線、累積現金流、雷達、熱力、情境、流程；每張附單位／期間；tooltip |
| 試算器 | 10 | 9 | 13 種＋FIRE，滑桿、情境、公式公開 |
| 資產地圖與活化中心 | 8 | 8 | 15 種資產規則引擎；維持率熱力圖、利率壓力、借款 vs 真實收益 |
| 比較 | 5 | 5 | 4 項上限、sticky 首欄、只看差異、圖表、不標最佳投資 |
| 轉換（週報、指南、LINE、收藏、表單、投稿） | 6 | 3 | 表單接既有 /api/feedback；週報寄信未啟用（缺 Resend 金鑰）；LINE 未開通 |
| 研究數量 L2≥100／L3≥30 | 10 | 2 | 33／0 |
| 效能與無障礙 | — | — | 列於第 1 節，未計分 |
| **合計** | **95** | **78** | |

## 6. 未完成事項
1. L2 研究 33/100、L3 0/30：需持續研究與 Simon 人工審核、案例訪談。
2. 電子報寄信：需 Simon 建立 Resend 帳號、設定 DNS、在 simon-finance worker 加 `RESEND_API_KEY`。目前頁面誠實顯示「尚未開始寄送」，不收集 Email。
3. LINE 官方帳號網址未提供（頁面顯示「籌備中」）。
4. 首頁行動版 LCP 3.2 s 未達 2.5 s，需上線後以正式網址重測。
5. 表單寄信通知主旨沿用「新竹房產情報站」（主 worker 需手動在 Cloudflare 後台修改，我無法部署）。
6. OG 分享圖 `/pi-og.jpg` 尚未製作（研究頁已用各自封面）。
7. 法律與稅務內容需專業人員確認（V5 規定須人工授權）。

## 7. 實際成本
NT$0。全部使用既有 GitHub Actions、Cloudflare、開放授權圖片；沒有新增付費服務。

## 8. 部署與回復計畫
- 部署：把 `feature/passive-income-v5` 合併到 `main`，GitHub Pages 自動建置；不需更動 Cloudflare Worker。
- 回復：`backup/pi-v4-live-20261209` 分支保存目前線上 V4；出問題時把 main revert 到合併前的提交（或 `git revert -m 1 <merge>`）即可，約 5 分鐘生效。
- 上線後檢查：正式網址重跑 Lighthouse、確認 `/api/feedback` 表單可送出、Search Console 重新提交 sitemap。
