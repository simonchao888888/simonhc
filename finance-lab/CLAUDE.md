# CLAUDE.md｜Simon 融資知識研究所（finance-lab；2026-12-15 由「Simon 金融知識研究所」改名）

接手前先讀：PROJECT_STATE.md → TASKS.md → BLOCKERS.md → DECISIONS.md → progress.csv。不要重建已完成的功能。

## 專案是什麼
- finance.simonhc.com：免費金融與融資教育網站＋每日「Simon 金融早報」。
- 位置：simonhc repo 的 `finance-lab/` 子資料夾（不影響 simonhc.com 主站）。**已上線**：main 有變更就自動部署，開發一律從 main 開新分支、經 PR 合併。
- 組成：Astro 靜態網站（src/）、Python 資料管線（pipeline/）、Cloudflare Worker＋D1（worker/，由 Cloudflare Workers Builds 部署）、GitHub Actions 排程（../.github/workflows/finance-*.yml）。

## 不可違反的規則
1. 只做金融教育：不推薦個股、不給買賣訊號、不代操、不賣金融商品、不做貸款媒合、不保證獲利、不虛構證照或合作關係。
2. 不捏造資料：數值只能來自實際擷取；失敗時保留上次資料並標示延遲；不用模擬數據冒充正式數據。
3. 文章 `reviewed: true` 只能由 Simon 本人確認後修改；AI 不得宣稱完成真人審核。
4. 黃色（政策變更／法規）內容未經人工審核不得發布或寄送。
5. 訂閱名單只存在 Worker 的 D1（加密），不得送進 AI、不得出現在 repo 或日誌。
6. 測試信只能寄到 TEST_RECIPIENTS；正式寄送需要寄送總開關 + FIN_SEND_ENABLED。
7. 不得繞過付費牆、登入或反爬蟲；新來源先加進 pipeline/sources.json 並記錄驗證方式。

## 常用指令
```bash
npm install && npm run build                    # 網站（含 Pagefind 搜尋索引）
node --test tests/*.test.mjs                    # 公式單元測試
python3 -m unittest discover -s pipeline/tests -t .   # 管線測試（自動使用測試資料夾，不碰正式資料）
FIN_ENV=test python3 -m pipeline.run all        # 本機乾跑管線（寫到 pipeline/.cache/test-data）
cd worker && npm install && npm test            # Worker 單元測試＋端對端測試（本機 D1，信件寫入 dev_outbox）
npm i --no-save playwright && node tests/e2e/run.mjs   # 瀏覽器測試（需先在 4399 埠提供 dist/）
```
