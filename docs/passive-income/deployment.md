# 部署文件（deployment.md）

## 現況
- 程式在分支 `feature/passive-income-lab`，**沒有合併 main、沒有觸發正式部署**（deploy.yml 只在 main 推送時發布）。
- 預覽：Claude artifact「Simon 被動收入研究所」（私人連結，僅 Simon 可見）。

## 上線步驟（需 Simon 同意）
1. 審核研究初稿：逐筆把 `review` 從 draft 改 approved（在 `scripts/passive_income/build_data.py` 處理或逐筆標記），並修正任何數字。
2. `src/data/passive_income/config.json`：`publish` 改 `true`；開通 LINE 官方帳號後填 `lineUrl`。
3. 執行 `python3 scripts/passive_income/build_data.py && npm run build && node tests/pi.test.mjs`。
4. 開 PR 合併到 main → GitHub Actions 自動部署 simonhc.com/passive-income/。
5. 事件計數：把 `cloudflare/worker.js`（已加入 pi_* 事件白名單）貼到 Cloudflare Worker 並部署。
6. Google Search Console 提交 sitemap（publish=true 後自動包含 /passive-income/）。

## 回復
- 合併後若有問題：`git revert` 該 merge commit 再推 main，即自動重新部署舊版。
- 只想先下架：把 `publish` 改回 false（頁面 noindex），或從 Base.astro 選單移除入口。
- 備份：所有資料為 Git 版控的 JSON／Python，無資料庫狀態；D1 事件計數可從 Cloudflare 匯出。

## 預覽包
`npm run build` 後執行 `python3 scripts/passive_income/make_preview.py` 產生相對路徑的靜態包（/home/claude/preview）。
