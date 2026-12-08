# 部署與維護

## 一、架構與自動部署（2026-12-08 已上線）
| 部分 | 部署方式 | 何時部署 |
|---|---|---|
| 網站（Astro 靜態頁） | GitHub Actions「Finance deploy」→ `gh-pages-finance` 分支，Worker 從 raw.githubusercontent 讀取 | main 的 `finance-lab/**` 有變更；資料管線執行後（`finance-lab` 內容沒變就略過重建） |
| Worker（API、寄送、Cron） | Cloudflare Workers Builds（Worker `simon-finance`） | main 的 `finance-lab/worker/*` 有變更 |
| 資料管線 | GitHub Actions「Finance pipeline」排程 | 見 AUTOMATION_SCHEDULE.md；15 分鐘排程只在有實質新內容時 commit，否則每小時保存一次心跳 |

主站 `deploy.yml` 已 `paths-ignore: finance-lab/**`，兩站互不影響。開發一律從 main 開分支，合併到 main 就會上線。

## 二、Cloudflare 現況與設定
- Worker `simon-finance`：自訂網域 finance.simonhc.com；D1 `simon-finance`（ID 在 wrangler.toml）；Cron `30 23 * * *`、`*/5 * * * *`、`0 * * * *`（UTC）。
- Workers Builds：存放庫 simonchao888888/simonhc、生產分支 main、根目錄 `/finance-lab/worker`、部署命令 `npx wrangler deploy`、建置監看路徑 `finance-lab/worker/*`、預覽分支建置關閉（避免每次資料 commit 都重建、耗用建置分鐘數）。
- 資料表：Worker 第一次收到請求時自動建立（`src/schema.js`，由 `migrations/` 以 `node scripts_embed_schema.mjs` 產生）。不需手動跑 migration。
- 內部金鑰 `HASH_KEY`、`EMAIL_ENC_KEY`：每次部署前由 `scripts/ensure-secrets.mjs`（wrangler `[build]`）檢查，只在 Workers Builds 的 main 分支、且金鑰不存在時於 Cloudflare 端隨機產生；不覆寫、不輸出金鑰值、讀不到清單就不動。
  **不要刪除 simon-finance Worker 或這兩個 secret**：EMAIL_ENC_KEY 遺失＝已加密的 Email 無法解密，只能請訂閱者重新訂閱。
- 需要 Simon 自己新增的 secret（Cloudflare 儀表板 → Workers 和 Pages → simon-finance → 設定 → 變數和機密 → 新增 → 類型選「祕密」）：
  | 名稱 | 用途 |
  |---|---|
  | `ADMIN_TOKEN` | 後台登入密碼（自己設定一組 32 字以上的長密碼，存在密碼管理器） |
  | `RESEND_API_KEY`、`RESEND_WEBHOOK_SECRET` | 寄信服務與寄送結果回傳（見 EMAIL_SETUP.md） |
  | `TURNSTILE_SECRET`（選用） | Cloudflare Turnstile 防機器人 |
- 也可以改用 GitHub Secrets（`CLOUDFLARE_API_TOKEN`、`FIN_ADMIN_TOKEN`、`RESEND_API_KEY`）＋手動執行「Finance worker secrets」工作流程。

## 三、GitHub 設定（皆為選用）
Variables：`FIN_SEND_ENABLED`（7 天測試後才設 true）、`FIN_PIPELINE_PAUSED`、`AI_PROVIDER`、`AI_DAILY_BUDGET_USD`、`FIN_TURNSTILE_SITEKEY`、`FIN_WORKER_URL`（讓管線讀取後台審核結果）。
Secrets：`FIN_ADMIN_TOKEN`（同 ADMIN_TOKEN）、`ANTHROPIC_API_KEY`。

## 四、上線檢查
1. `https://finance.simonhc.com/api/health` 回 `ok: true`；`features.report` 為 true 代表內部金鑰已就緒，`features.subscribe` 為 true 代表寄信服務已設定。
2. /admin/setup/ 全部必要項目為「已完成」（需先設定 ADMIN_TOKEN）。
3. 自己訂閱一次：收到確認信 → 確認 → 歡迎信 → Gmail 顯示取消訂閱按鈕。
4. 後台寄送測試信；precheck 通過。
5. 連續 7 天排程無錯誤後，開啟寄送總開關（後台＋GitHub Variable `FIN_SEND_ENABLED=true`）。

## 五、備份
D1 自帶 Time Travel（30 天）。另建議每週：`npx wrangler d1 export simon-finance --remote --output backup-$(date +%F).sql`（含加密 Email，請存放於私人加密空間，不可放 repo）。

## 六、Mac mini（選用）
本系統不需要 Mac mini 常駐。若要在 Mac mini 上跑管線（例如加大 AI 處理量），可用 launchd：
`~/Library/LaunchAgents/com.simonhc.finance.plist` 設定 `StartCalendarInterval`，執行 `cd ~/simonhc/finance-lab && FIN_WORKER_URL=… python3 -m pipeline.run collect && git commit/push`；重開機後 launchd 自動恢復。Worker 的每小時監控會在管線停擺時通知。

## 七、每月成本估算
| 項目 | 估算 |
|---|---|
| GitHub Actions（公開 repo） | US$0 |
| Cloudflare Workers Free（每日 10 萬請求）＋ D1 Free＋ Workers Builds（免費版每月建置分鐘數有上限，已用監看路徑限制只在 Worker 程式變更時建置） | US$0；流量變大時 Workers Paid US$5／月 |
| 郵件：Resend Pro（5 萬封／月，約 1,600 位訂閱者以內） | US$20／月（訂閱 <100 人可先用免費版測試） |
| AI 萃取（Claude Haiku 等級，每日上限 US$1） | 實際約 US$3–15／月（每日 10–30 則官方文件） |
| 網域 | 已有 simonhc.com，子網域免費 |
| **合計** | **約 US$25–40／月（約新台幣 800–1,300 元）**；不開 AI 時約 US$20 |
