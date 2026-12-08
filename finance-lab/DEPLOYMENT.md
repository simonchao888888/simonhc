# 部署與維護

## 一、合併與網站發布
1. 審閱 Pull Request `feat/finance-lab` → 合併到 main。
2. main 上的 `Finance deploy` 會建置並推到 `gh-pages-finance` 分支；`Finance pipeline` 排程開始運作。
3. 主站 `deploy.yml` 已加 `paths-ignore: finance-lab/**`，兩站互不影響。

## 二、Cloudflare Worker 與 D1
```bash
cd finance-lab/worker && npm install
npx wrangler login
npx wrangler d1 create simon-finance            # 把 database_id 填入 wrangler.toml
npx wrangler d1 migrations apply simon-finance --remote
python3 -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())" | npx wrangler secret put EMAIL_ENC_KEY
openssl rand -base64 32 | npx wrangler secret put HASH_KEY
openssl rand -base64 32 | npx wrangler secret put ADMIN_TOKEN       # 記下來，後台登入用
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put RESEND_WEBHOOK_SECRET
npx wrangler secret put ADMIN_ALERT_EMAIL
npx wrangler deploy
```
Cloudflare 後台 → Workers → simon-finance → Domains & Routes → 新增自訂網域 `finance.simonhc.com`。
**EMAIL_ENC_KEY 與 HASH_KEY 一旦使用就不可更換**（否則無法解密既有 Email），請另外安全保存。

## 三、GitHub 設定
Secrets：`FIN_ADMIN_TOKEN`（同 ADMIN_TOKEN）、`ANTHROPIC_API_KEY`（選用）。
Variables：`FIN_WORKER_URL=https://finance.simonhc.com`、`AI_PROVIDER`、`AI_DAILY_BUDGET_USD`、`FIN_SEND_ENABLED`（7 天測試後才設 true）、`FIN_PIPELINE_PAUSED`、`FIN_TURNSTILE_SITEKEY`。

## 四、上線檢查
1. /admin/setup/ 全部必要項目為「已完成」。
2. 自己訂閱一次：收到確認信 → 確認 → 歡迎信 → Gmail 顯示取消訂閱按鈕。
3. 後台寄送測試信；precheck 通過。
4. 連續 7 天排程無錯誤後，開啟寄送總開關。

## 五、備份
D1 自帶 Time Travel（30 天）。另建議每週：`npx wrangler d1 export simon-finance --remote --output backup-$(date +%F).sql`（含加密 Email，請存放於私人加密空間，不可放 repo）。

## 六、Mac mini（選用）
本系統不需要 Mac mini 常駐。若要在 Mac mini 上跑管線（例如加大 AI 處理量），可用 launchd：
`~/Library/LaunchAgents/com.simonhc.finance.plist` 設定 `StartCalendarInterval`，執行 `cd ~/simonhc/finance-lab && FIN_WORKER_URL=… python3 -m pipeline.run collect && git commit/push`；重開機後 launchd 自動恢復。Worker 的每小時監控會在管線停擺時通知。

## 七、每月成本估算
| 項目 | 估算 |
|---|---|
| GitHub Actions（公開 repo） | US$0 |
| Cloudflare Workers Free（每日 10 萬請求）＋ D1 Free | US$0；流量變大時 Workers Paid US$5／月 |
| 郵件：Resend Pro（5 萬封／月，約 1,600 位訂閱者以內） | US$20／月（訂閱 <100 人可先用免費版測試） |
| AI 萃取（Claude Haiku 等級，每日上限 US$1） | 實際約 US$3–15／月（每日 10–30 則官方文件） |
| 網域 | 已有 simonhc.com，子網域免費 |
| **合計** | **約 US$25–40／月（約新台幣 800–1,300 元）**；不開 AI 時約 US$20 |
