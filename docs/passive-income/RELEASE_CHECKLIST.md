# 發布清單（V10）

1. `python3 scripts/passive_income/v10/merge_research.py`（驗證代理人檔 → build_data → 圖片報告 → OG → 任務佇列）
2. 同步到建置目錄並 `npm run build`
3. `python3 scripts/passive_income/v10/release_check.py` 全部 PASS
4. 響應式截圖 390／768／1440／1920（Playwright）；Lighthouse 若未實際執行，寫「未測」
5. 記錄回滾點（上一個 main commit）→ 合併 main → 部署工作流程成功
6. 上線冒煙測試：首頁、FCN 研究中心、3 個新研究頁、搜尋、試算器
7. 更新 CHANGELOG.md、PROGRESS.json、BLOCKERS.md，回報 Simon（含未完成與阻塞）
