# Email 設定

## 最短開通路徑（2026-12-11 更新，免費方案即可：Resend 每日 100 封、每月 3,000 封）
程式已全部完成（雙重確認、歡迎信、一鍵退訂、退信／投訴抑制、07:30 排程、測試信只寄 TEST_RECIPIENTS）。只差兩件必須由 Simon 本人登入完成的事：
1. **Resend**：登入 https://resend.com → Domains → Add Domain `simonhc.com` → 選「Auto configure with Cloudflare」（或把列出的 DNS 紀錄加到 Cloudflare）→ 等待 Verified。
2. **金鑰**：Resend → API Keys → Create（Sending access、限 simonhc.com）→ 複製 → Cloudflare → Workers 和 Pages → simon-finance → 設定 → 變數和機密 → 新增「祕密」`RESEND_API_KEY` → 部署。
完成後告訴 Claude：會檢查 /api/health 的 subscribe＝true、寄測試信到 simon.chao888@gmail.com 驗證 SPF／DKIM／DMARC，再開啟寄送總開關。
（Claude 依安全規則不能替你登入或把 API 金鑰貼進任何欄位，所以這兩步只能本人操作。）

## 服務評估（2026-12 查詢，價格以官方頁為準）
| 服務 | 免費額度 | 入門付費 | 優點 | 缺點 | 結論 |
|---|---|---|---|---|---|
| Resend | 每月 3,000 封、每日上限 100 封 | Pro US$20／月 5 萬封，無每日上限 | API 簡潔、批次 API、Svix 簽章 Webhook、List-Unsubscribe 標頭 | 免費版每日 100 封不足以做每日電子報 | **建議（預設 Adapter）**：上線初期 Pro |
| Brevo | 每日 300 封 | Starter 約 US$9 起 | 免費額度較大 | Webhook 無 HMAC 簽章（以 URL token 驗證） | 備援 Adapter，已實作 |
| Amazon SES | — | 約 US$0.10／千封（à la carte） | 量大時最便宜 | 設定較繁瑣（SigV4、沙盒申請） | 訂閱破萬後再評估 |
| MailerLite | 有免費方案 | — | 行銷工具完整 | 名單需放在對方平台，與本站自建雙重確認重複 | 不採用 |

每日電子報寄送量 ≈ 有效訂閱人數 × 30。例：500 人 ≈ 15,000 封／月 → Resend Pro 或 Brevo Starter。

## 設定步驟
1. 申請 Resend 帳號 → Domains → 新增 `simonhc.com`（或子網域 `mail.simonhc.com`）。
2. Cloudflare DNS 加入 Resend 提供的 SPF（TXT）、DKIM（CNAME/TXT）、回信 MX（若需要）。
3. 新增 DMARC：`_dmarc.simonhc.com TXT "v=DMARC1; p=none; rua=mailto:simon.chao888@gmail.com"`，觀察 2–4 週後改 `p=quarantine`。
4. Resend → API Keys 建立金鑰（權限選 Sending access、網域限 simonhc.com）→ Cloudflare 儀表板 → Workers 和 Pages → simon-finance → 設定 → 變數和機密 → 新增 → 類型「祕密」、名稱 `RESEND_API_KEY`。儲存後 `/api/health` 的 `features.subscribe` 會變成 true，訂閱表單自動開放。
5. Resend → Webhooks → `https://finance.simonhc.com/api/webhooks/email/resend`，事件勾 delivered、bounced、complained、opened、clicked；把 signing secret 設為 `RESEND_WEBHOOK_SECRET`。
6. wrangler.toml 已設定 `EMAIL_FROM = "Simon 金融早報 <daily@simonhc.com>"`、`TEST_RECIPIENTS = simon.chao888@gmail.com`；寄件網域若改用子網域，記得一起改 EMAIL_FROM。
7. 後台 → 寄送測試信 → 確認 Gmail「顯示原始郵件」中 SPF/DKIM/DMARC 皆 PASS、可看到「取消訂閱」按鈕。

## 合規重點
- 雙重確認；確認前不寄正式電子報。
- 每封信 `List-Unsubscribe` ＋ `List-Unsubscribe-Post: List-Unsubscribe=One-Click`（RFC 8058）。
- 頁尾：營運主體、聯絡方式、偏好設定、一鍵退訂、隱私權政策、金融教育聲明。
- 退信（硬退）、投訴自動加入抑制名單。
- 禁止使用個人 Gmail 大量寄送；不購買名單、不爬取 Email。

## V12：SIMON HC 中央名單服務（被動收入研究所）共用同一個寄信設定
- 同一把 `RESEND_API_KEY`、同一個已驗證網域；寄件者 `CRM_EMAIL_FROM = "Simon 被動收入研究所 <research@simonhc.com>"`（wrangler.toml）。
- 同一個 Webhook 端點會同時更新金融早報與中央名單的退信／投訴狀態。
- 開通後：後台 `POST /api/admin/crm/test-welcome` 把 7 封歡迎信寄到 TEST_RECIPIENTS 驗收；通過後 `POST /api/admin/crm/settings {"welcome_enabled":true}` 開啟歡迎信。開通前送出的訂閱申請會由每小時排程自動補寄確認信。
