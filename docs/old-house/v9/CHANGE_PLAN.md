# V9 變更計畫（Phase A 盤點）

## 路由清冊（改版前 68 個，全部保留，無需 301）
首頁、services、extension、check、map、interest、old-house-renewal、subsidy-check、renovation-consultation、health、elevator、partner-application、community-renewal、subscribe、calc、academy、cases、privacy、sources、seo-index、admin、module-×12、seo-×13、county-×22。
V9 新增：subsidies、extension-interest、renovation、urban、radar、tools、search、about、site-hc-001…017。
語意變更：`health` 原本是登記表，改為免個資健診（登記改在 interest／extension-interest）。`map` 與 `urban` 內容相同。`module-radar`、`module-asset-calc`、`module-academy` 改顯示新版頁面。

## API 清冊（finance.simonhc.com）
公開：`GET /api/renewal/status`、`POST /api/renewal/lead`、`POST /api/renewal/event`、`GET /api/renewal/sites`（新）
後台（Bearer，沿用金融後台角色 owner／editor／viewer）：`GET leads`、`POST leads/:id`、`GET notify`、`GET events`、`GET|POST spend`、`GET|POST sites[/id]`（新）、`GET export.csv`（新，僅擁有者）、`GET me`（新）

## 資料表
既有：renewal_leads（個資加密）、renewal_notify、renewal_spend、lead_events（共用）、contacts／subscriptions（中央名單）
新增：renewal_dedupe、renewal_sites

## 表單流程
健診（無個資）→（自願）三步驟登記 → 伺服器驗證、去重、限流 → 寫入 D1 → 回傳案件編號 → 客戶收件信（有 Email 且已開通）＋管理員通知＋站內提示；LINE 未設定時記為待設定。

## 階段紀錄
- A 盤點、備份（backup 分支）、改版前截圖：完成
- B 設計系統、首頁、共用元件：完成
- C 健診、補助、登記、CRM：完成
- D 地圖、基地資料、研究工具、案例原則、知識學院：完成（官方案件資料匯入列為阻礙）
- E QA、效能、SEO、資安、預覽：完成；等待正式部署授權
