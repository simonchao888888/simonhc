# CHANGELOG

## V12.0（2026-12-14）品牌流量入口與名單收集
- SIMON HC 中央名單服務（finance.simonhc.com/api/crm/*）：12 張資料表、雙重確認、一鍵退訂、偏好、興趣分群、諮詢需求、匿名事件、個資查詢刪除、後台與稽核、7 封歡迎信排程（預設關閉）。
- 新頁面：免費資產現金流健檢 /checkup/、房東及閒置資產活化健檢 /landlord/、研究手冊 /guide/（摘要）＋ /guide/full/＋PDF、提出需求 /contact/、行銷儀表板 /admin/marketing/（noindex）。
- 首頁改為 14 區塊結構（主 CTA＝免費健檢），移除重複區塊；研究頁加下一步、跨品牌導流、訂閱表單；未過品質門檻的 10 篇 noindex。
- 隱私權政策依個資法第 8 條改寫；每週內容草稿包產生器。
- 電子報：寄信服務未開通，前台如實顯示「開通中」，未宣稱已運作。

## V10.0（2026-12-13）
- 新增 6 種收入模式研究頁：FCN、ELN／RCN、Autocallable、保本型結構型商品、雙元貨幣、設備融資租賃（候選 203 → 209）。
- FCN 研究中心 /passive-income/fcn/：條款名詞、到期損益比較（FCN／Sell Put／Covered Call／持股）、瀏覽器端 Worst-of 路徑模擬、台港新瑞真實條款、S&P 500 1871–2026 回測與限制、專業投資人與疊券。
- 財務模型 14 → 32 種（31 個試算器＋FIRE），全部有自動測試；每個研究頁對應模型或明確「不提供試算」理由。
- 全球實證資料庫 18 → 218 筆（4 個研究代理人＋首席研究員），國際搜尋紀錄 207 個模式，研究頁顯示搜尋紀錄與「待補搜」。
- 首頁改為「你想解決什麼問題」入口；統計改由 pi-stats.ts 單一來源計算，分開顯示研究頁 210 篇＝209 種模式＋1 篇方法論。
- 搜尋改用共用模組 pi-search.mjs，27 個中英文、縮寫、別名測試案例。
- 未知不得填 0：28 篇最低資金修正。
- 持久化：CLAUDE.md、MASTER_SPEC／TASKS／PROGRESS／RESEARCH_STANDARD／QUALITY_GATES／BLOCKERS／RELEASE_CHECKLIST／COST_LOG、執行器腳本、內部進度頁 /passive-income/admin/progress/、30 則內容草稿（未發布）。
- 回滾點：main c5cb6a18（V10 上線前最後一版，含 V9 1c2c81d1）。上線 commit 3690ac37，部署工作流程 49058464487 成功；上線後已抽查 FCN 研究中心、首頁統計、設備融資租賃研究頁。
