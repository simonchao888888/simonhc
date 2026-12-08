# 資安與隱私

| 項目 | 實作 |
|---|---|
| HTTPS | Cloudflare 終端；HSTS 標頭；管線只允許 https |
| 環境變數／金鑰 | Worker secrets、GitHub Secrets；repo 只有 .env.example；後台設定狀態只回報布林值 |
| 管理後台驗證 | Bearer token（固定時間比較）、admin_users 角色 owner/editor/viewer、失敗限流、稽核紀錄；建議再加 Cloudflare Access |
| 最小權限 | 匯出與寄送僅 owner；審核 editor；viewer 唯讀 |
| Rate limiting | 訂閱 5 次／10 分、退訂申請與個資申請 5／3 次／時、回報 5 次／時、後台 120 次／分（IP 雜湊） |
| CSRF | 變更請求檢查 Origin；後台用 Bearer（非 Cookie） |
| XSS | Astro 自動跳脫；後台 JS 自行 escape；電子報預覽 iframe sandbox |
| SQL Injection | D1 全部 prepared statement＋bind |
| SSRF | 管線主機白名單＋拒絕私有 IP；Worker 只抓固定網址 |
| Webhook 簽章 | Resend：Svix HMAC-SHA256＋5 分鐘時窗＋事件 id 防重放；Brevo：長 token |
| 防機器人 | 蜜罐欄位、限流、Cloudflare Turnstile（選用） |
| 個資保護 | Email AES-GCM 加密；HMAC 雜湊查詢；後台遮罩；日誌遮罩 Email 與金鑰；Webhook payload 移除 Email |
| 個資權利 | /privacy/ 查詢與刪除（Email 驗證）；刪除後只留抑制雜湊 |
| 同意紀錄 | subscriber_consents（版本、來源、時間、IP/UA 雜湊） |
| 退訂抑制 | suppression_list；寄送時再次排除 |
| 名單與 AI | 名單只在 D1；管線與 AI 永遠拿不到 |
| 備份 | D1 Time Travel（30 天還原點）；建議每週 `wrangler d1 export` 到私人儲存（見 DEPLOYMENT.md） |

## 正式上線前須確認（非技術）
- 營運主體（個人或公司）與聯絡地址，填入隱私權政策與電子報頁尾。
- 個資法第 8 條告知事項已列於 /privacy/，請確認文字並視需要請律師審閱。
- 若未來提供付費服務或與金融機構合作，須重新檢視金融相關法規（例如證券投資顧問、保險招攬）。
