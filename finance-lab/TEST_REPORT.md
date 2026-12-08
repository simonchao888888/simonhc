# 測試報告（2026-12-08）

| 類別 | 範圍 | 結果 | 證據 |
|---|---|---|---|
| Financial Formula / Unit | 本息／本金攤還、寬限期、APR（IRR）、維持率、現金流、複利、通膨、壓力測試、邊界值 | **24/24** | tests/reports/formula.txt |
| Pipeline（Crawler、AI Schema、查證、電子報、Security） | RSS／FRED／央行表格／CSV 解析、時區、URL 標準化、去重、Schema 驗證、10 項查證、綠黃紅、週末模式、不捏造、寄送前檢查、SSRF、日誌遮罩 | **27/27** | tests/reports/pipeline.txt |
| Worker API／Email／Double Opt-in／Unsubscribe／Webhook／Duplicate Send／Security | 雙重確認、重送限制、蜜罐、CSRF、未確認者不寄、token 一次性、偏好、只寄 active、冪等不重寄、一鍵退訂（GET 不退）、抑制名單、寄送總開關、後台 401、測試信白名單、Svix 簽章與防重放、投訴抑制、Brevo token、回報驗證、個資刪除、名單匯出、限流、稽核 | **27/27** | tests/reports/worker-e2e.txt |
| Database Migration | 乾淨 D1 套用 0001_init.sql（每次 E2E 前重建） | 通過 | test/run-e2e.sh |
| Integration（真實瀏覽器 + Worker + 靜態網站） | 首頁訂閱 → 確認信 → 確認頁 → 後台 → 偏好 → 退訂 | **6/6** | tests/e2e/integration.mjs、screenshots/integration_unsubscribed.png |
| Responsive / Accessibility / SEO / 連結（桌面 1366 + 手機 390） | 34 頁 × 2 尺寸：HTTP 200、無 JS 錯誤、alt、單一 h1、表單標籤、無水平捲動、canonical；試算器即時更新與邊界訊息、試算不發外部請求、三種閱讀模式、手機選單、內部連結 | **492/492** | tests/e2e-result.json、tests/screenshots/ |
| Crawler（正式網路） | GitHub Actions 實際擷取 7 個來源、8 項指標 | 通過（購屋貸款餘額修正待驗） | src/data/sources_health.json、automation_log.json |
| Scheduler | workflow 語法、階段對應、冪等、鎖 | 通過（YAML 驗證）；**7 天持續排程測試：進行中（尚未開始，需合併 main）** | .github/workflows/finance-pipeline.yml |
| Failure Recovery | 無網路時全部來源失敗但管線不中斷；保留上次資料；Schema 失敗重試；郵件服務全失敗中止 | 通過（本機離線演練＋單元測試） | pipeline 乾跑紀錄 |

## 未能在此環境驗證
- 實際郵件寄達率、SPF/DKIM/DMARC（需站長的郵件服務與 DNS）。
- Cloudflare 正式環境部署（需站長帳號）。
- 7 天連續排程（需時間）。

## 95 分品質門檻（現況評分，誠實版）
| 項目 | 配分 | 得分 | 依據／扣分原因 |
|---|---|---|---|
| 品牌形象與視覺 | 15 | 14 | 設計系統完整、OG 圖；正式 Logo 待提供 |
| UI/UX 及行動裝置 | 15 | 14 | 492 項檢查通過；尚未做專業無障礙稽核工具（axe）全站掃描 |
| 融資教育內容 | 15 | 13 | 30 篇官方來源查證；尚待 Simon 真人審閱、EP53–72 課程未找到 |
| 金融資訊自動更新 | 15 | 12 | 10/12 指標與 9 個來源實際運行；台灣 GDP、五大銀行房貸利率待接；AI 萃取未設定金鑰 |
| Email 訂閱及寄送 | 15 | 9 | 流程完整且 E2E 通過；尚無正式郵件服務與部署 |
| 資料正確性 | 10 | 9 | 全部數值來自官方擷取、無模擬數據；匯率序列延遲已註明 |
| SEO 及搜尋 | 5 | 5 | meta、canonical、OG、Article/Breadcrumb/Organization/HowTo/Dataset/DefinedTerm Schema、sitemap、robots、RSS、Pagefind |
| 效能與穩定性 | 5 | 4 | 純靜態、容錯；7 天測試未完成 |
| 資安與隱私 | 5 | 4 | 加密、簽章、限流、CSRF、SSRF；建議後台再加 Cloudflare Access |
| **合計** | 100 | **84** | 未達 95 分正式發布門檻 |

**發布阻斷缺陷檢查**：虛假金融資訊 無／重大資安漏洞 未發現／未經同意寄送 無（未確認者不寄，已測）／退訂失效 無（已測）／重複大量寄送 無（冪等已測）／未授權金融推薦 無／正式資料庫遭破壞 無／金鑰或名單外洩 無（repo 無金鑰，.dev.vars 已忽略）。
**達到 95 分所需**：完成 BLOCKERS 第一節 2、3、4、6（+6 分）、台灣指標接通與 AI 金鑰（+4 分）、7 天排程（+1 分）、文章真人審閱（+2 分）。
