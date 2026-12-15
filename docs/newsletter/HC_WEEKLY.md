# SIMON HC 研究週報（2026-12-15 Simon 決定）

## 決策
- 全品牌只有一份電子報：**SIMON HC 研究週報**，每週六 08:00（台灣）寄出；一份名單、一個同意、一個退訂、一個後台。
- Simon 金融知識研究所不再寄每日「金融早報」（Worker 設 `FIN_DAILY_RETIRED=true`）；融資教學併入週報「融資知識」段。網站上的每日金融重點、利率與數據照常更新。
- 讀者勾選興趣決定區塊順序（例：勾「凶宅資料更新」者，凶宅段排第一）。

## 每期結構（scripts/newsletter/build_issue.py 自動組稿）
| 區塊 | 資料來源 |
|---|---|
| 本週重點 | 新竹房市週報＋本週融資主題 |
| 房地產 | 新竹房市週報（實價登錄）＋本週新聞（只列標題連原文） |
| 融資知識 | 融資方式資料庫每週輪替一種＋央行重貼現率、五大銀行房貸利率（附日期與官方來源） |
| 被動收入研究 | 研究頁輪替 2 篇，只用附來源事實，收入與風險並列 |
| 凶宅資料更新 | 台灣凶宅資料研究所統計與資料日期 |
| 實用工具 | 健檢、FIRE、房貸試算等輪替 |
| Simon 觀點 | 由 Simon 親自填寫，未填不顯示 |

## 排程
- 週一、週四 06:07（台灣）GitHub Actions 產生下一期資料（`src/data/hc_weekly/latest.json`、`public/data/hc-weekly-latest.json`）。
- 週五 09:00：Worker 把本期寄給 Simon 審閱（ADMIN_ALERT_EMAIL）。要暫停：後台設定 `weekly_paused=true`。
- 週六 08:00：Worker 寄給「已確認、未退訂」的訂閱者（開關 `weekly_auto` 預設關閉；寄信服務通過測試後由 Simon 開啟）。
- 試閱：https://simonhc.com/newsletter/preview/ （與實際信件同一份範本）。

## 訂閱入口
simonhc.com/newsletter/（共用頁，也處理確認、退訂、偏好）、新竹房產情報站首頁／租金頁／房市週報、被動收入研究所各頁、金融知識研究所各頁、台灣凶宅資料研究所頁尾連結（?from=risk-map 記錄來源）。
