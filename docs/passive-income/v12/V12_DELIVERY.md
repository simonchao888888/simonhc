# V12.0 交付說明（2026-12-14）

## P0 盤點結果（實際資料庫）
研究頁 210 篇（209 種模式＋1 篇方法論）、候選模式 209、國際實證 190 筆（全球 218 筆含台灣）、來源 778 筆、試算工具 32 種——與規格所列 12/14 公開數字一致。
- 既有寄信方案：finance-lab 已實作 Resend／Brevo 介面卡、雙重確認、Webhook，但正式環境未設定金鑰（BLOCKERS C1）。
- 既有 CRM：沒有獨立的 AI Command Center CRM；採用已上線的 simon-finance Worker＋D1 擴充為跨品牌中央名單服務（CRM_SCHEMA.md）。
- 部署：主站 main → GitHub Actions → gh-pages → simonhc Worker；名單服務 main → Cloudflare Workers Builds。未搬移到 Mac mini、未動 Mac mini 任何系統。
- 備份／回復：上線前 main 為 `9b8ba544`；回復方式 `git revert 2e09d3a4`（或在 GitHub 還原 PR），Worker 隨 main 自動回到前一版；資料表只新增不修改，回復不影響既有金融早報訂閱。

## 交付物對照（規格 24）
| # | 交付物 | 位置 |
|---|---|---|
| 1 | 可操作網站 | 已上線 simonhc.com/passive-income/（checkup、landlord、guide、contact、newsletter、admin/marketing） |
| 2 | 優化前後截圖 | v12/screenshots/ |
| 3 | 名單收集實際測試報告 | TEST_REPORT.md、TEST_REPORT_E2E.json |
| 4 | 電子報寄送及退訂測試報告 | TEST_REPORT.md 第四、五節（本機通過；正式寄送未測） |
| 5 | CRM 及資料庫架構 | CRM_SCHEMA.md |
| 6 | 跨品牌導流地圖 | CROSS_BRAND_MAP.md |
| 7 | SEO 及社群內容規格 | SEO_SOCIAL_SPEC.md、content/2026-W51.md |
| 8 | 自動化流程 | CRM_SCHEMA.md「排程」、weekly_content.py |
| 9 | 90 天行銷營運計畫 | PLAN_90D.md |
| 10 | 實際費用及未完成事項 | 費用 0 元（沒有新增付費服務）；未完成見 BLOCKERS.md C1–C9 |
| 11 | Git commit 及回復方式 | 本文件上方 |
| 12 | 正式發布審核清單 | RELEASE_CHECKLIST_V12.md |

## 品質自評（規格 21：沒有證據不宣稱 95 分）
| 面向 | 滿分 | 自評 | 證據／扣分原因 |
|---|---|---|---|
| 內容與研究品質 | 20 | 16 | 210 篇附來源；74 模式國際比較待補、10 篇來源不足、人工審核 0 篇 |
| 工具及實用價值 | 15 | 14 | 32 模型自動測試＋健檢、房東健檢、手冊 |
| UI 及使用者體驗 | 15 | 13 | 390／768／1440 無溢出、無 JS 錯誤；未做 Lighthouse |
| 品牌定位及信任 | 10 | 8 | 創辦人真實照片與確認事實、內容來源三分法；營運主體資訊待補 |
| SEO 及流量架構 | 10 | 8 | 群集、noindex 規則、UTM；尚無實際流量數據驗證 |
| 名單收集及轉換 | 15 | 10 | 本機全流程通過；正式寄信未開通（發布阻擋條件） |
| CRM 及自動化 | 10 | 7 | 12 表、排程、儀表板；歡迎信未在正式環境寄送過 |
| 資訊安全及隱私 | 5 | 5 | 加密、雜湊、限流、蜜罐、CORS、權限、稽核、不收財務資料 |
| **合計** | 100 | **81** | 主要差距在電子報未開通與研究補強；完成 C1–C3 後名單與自動化可再加約 8 分 |
