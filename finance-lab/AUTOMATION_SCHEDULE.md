# 自動化排程（Asia/Taipei）

執行者：GitHub Actions `finance-pipeline.yml`（擷取、產生、檢查）＋ Cloudflare Worker cron（寄送、監控）。不依賴 Claude Code 對話或 Mac mini 開機。

| 台北時間 | UTC cron | 階段 | 說明 |
|---|---|---|---|
| 每 15 分鐘 | 7,22,37,52 * * * * | events | 核心官方來源；有新內容才 commit |
| 05:30 | 30 21 * * * | collect | 指標＋事件（含 05:45 去重評分、06:00 AI 萃取、06:15 查證） |
| 06:30 | 30 22 * * * | newsletter | 產生網站內容與電子報；07:00 的「排除未通過內容」已內建於產生邏輯 |
| 07:15 | 15 23 * * * | precheck | 退訂連結、偏好、營運主體、隱私、免責、網頁版、大小、未驗證內容檢查 |
| 07:30 | Worker 30 23 * * * | send | Worker 讀 /newsletter/data/日期.json，precheck 通過且總開關開啟才寄 |
| 07:30（備援） | 30 23 * * * | send | Actions 以相同冪等鍵呼叫 Worker，不會重複寄送 |
| 每 5 分鐘 | Worker */5 | 接續 | 大名單分批（每次 ≤900 人） |
| 08:00 | 0 0 * * * | health | 寄送紀錄與來源健康彙整 |
| 12:00 | 0 4 * * * | collect | 台灣金融政策更新 |
| 18:00 | 0 10 * * * | collect | 當日整理 |
| 週一 06:40 | 40 22 * * 0 | weekly | 金融政策週報 |
| 每月 1 日 06:50 | 50 22 28-31 * * | monthly | 上月回顧（步驟內判斷台北日期） |
| 每小時 | Worker 0 * * * * | monitor | /status.json 超過 3 小時未更新 → 警示；清理過期 token |

## 可靠性機制
- 持久化：任務定義在 repo；結果在 Git／D1。
- 任務鎖：Actions `concurrency: finance-pipeline`。
- 冪等鍵：`issue-YYYY-MM-DD`；deliveries UNIQUE(campaign, subscriber)。
- 失敗重試：HTTP 指數退避 3 次；寄送失敗者最多 3 次。
- 補跑：workflow_dispatch 可指定 stage；Worker 每 5 分鐘接續未完成批次。
- 逾時：Actions 20 分鐘；HTTP 30 秒。
- 暫停：GitHub Variables `FIN_PIPELINE_PAUSED=true` 或後台開關。
- 寄送總開關：後台 `send_enabled` ＋ GitHub Variables `FIN_SEND_ENABLED`。
- 已知限制：GitHub 排程可能延遲數分鐘，因此準時寄送由 Worker cron 負責。
- 排程只在 main 分支生效；功能分支 push 時會跑一次完整管線做驗證。
