# 系統架構

```
            ┌──────────── GitHub（simonchao888888/simonhc，finance-lab/） ────────────┐
官方來源 ──▶│ Actions「Finance pipeline」(cron, Asia/Taipei)                         │
Fed/FRED/   │   pipeline.run: indicators → events(去重→AI萃取→查證→分級) → newsletter │
央行/金管會 │   → precheck → 結果 commit 到 src/data/*.json（Git 歷史＝版本紀錄）      │
ECB         │ Actions「Finance deploy」: astro build + pagefind → gh-pages-finance 分支 │
            └──────────────────────────────┬──────────────────────────────────────────┘
                                           │ raw 檔案
                    ┌──────────────────────▼───────────────────────┐
訪客 ─HTTPS────────▶│ Cloudflare Worker「simon-finance」             │
finance.simonhc.com │  /*        靜態網站（邊緣快取 5 分鐘）         │
                    │  /api/*    訂閱、確認、退訂、偏好、個資、回報  │
                    │  /api/admin/*  後台（Bearer token、角色）      │
                    │  cron 07:30 寄送／每5分接續批次／每小時監控    │──▶ 郵件服務（Resend／Brevo）
                    │  D1：subscribers（AES-GCM 加密 Email）等 25 表 │◀── Webhook（簽章驗證）
                    └───────────────────────────────────────────────┘
```

## 為什麼這樣設計（詳見 DECISIONS.md）
- **沿用現有架構**：simonhc.com 已採 Astro + GitHub Actions + Cloudflare Worker + D1，零月費且站長熟悉。
- **不依賴 Claude Code 或 Mac mini 保持開機**：排程在 GitHub Actions、寄送在 Cloudflare cron；Mac mini 可選用於開發或額外運算。
- **名單與內容分離**：Actions 只處理公開官方資料；名單只存在 D1，寄送由 Worker 完成，管線永遠拿不到 Email。
- **靜態優先**：網站是純靜態檔，任何後端故障都不影響閱讀與試算工具。

## 故障處理
| 狀況 | 行為 |
|---|---|
| 單一來源失效 | 其他來源照常；保留上次資料並標示「資料延遲」；健康狀態 degraded → 連續 3 次 down |
| AI API 失效／超預算 | 轉規則萃取（只發布官方標題＋連結）；可用 AI_PROVIDER 切換已授權備援 |
| AI 輸出不符 Schema | 重試一次，仍失敗則該則不自動發布 |
| 查證失敗 | 紅色，禁止發布 |
| 郵件服務失效 | 該批全部失敗即中止並寫 system_alerts、通知管理者 |
| 部分寄送成功 | 冪等鍵相同；只補寄 queued／failed（最多 3 次） |
| 管線停擺（Actions 或 Mac mini） | Worker 每小時檢查 /status.json，>3 小時未更新發出警示 |
| 當日無有效新聞 | 電子報改用已查證教育內容；週末改知識專題或一週回顧 |
| 資安異常 | 後台「寄送總開關」「暫停管線」；GitHub Variables 同步開關 |
