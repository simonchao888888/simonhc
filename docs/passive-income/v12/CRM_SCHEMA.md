# SIMON HC 中央名單服務：架構與資料表（V12）

## 位置與部署
- 程式：`finance-lab/worker/src/crm.js`（API）、`crm-mail.js`（信件範本）、`migrations/0003_crm.sql`（資料表）。
- 沿用既有 Cloudflare Worker `simon-finance`（finance.simonhc.com）與其 D1 資料庫，main 有 `finance-lab/worker/*` 變更時由 Cloudflare Workers Builds 自動部署；資料表在 Worker 首次收到請求時自動建立。
- 為什麼放這裡：這是目前唯一已上線、具備 D1、Email 加密、雙重確認、退信／投訴 Webhook、後台權限與稽核的系統；`simonhc.com` 主站 Worker 需手動貼上部署。V12 不新建付費服務、不搬到 Mac mini。
- 與「Simon 金融早報」訂閱表（subscribers…）分開，互不影響；共用 `audit_logs`、`settings`、`admin_users`。

## API（前端在 simonhc.com，跨網域，CORS 只允許 ALLOWED_ORIGINS）
| 路徑 | 用途 |
|---|---|
| `GET /api/crm/status` | 名單服務與寄信服務狀態（布林值） |
| `POST /api/crm/lead` | 手冊／訂閱／健檢／房東／FIRE 表單；行銷同意必須明確為 true；蜜罐＋送出時間＋IP 雜湊限流 |
| `GET /api/crm/confirm?token=` | 雙重確認（token 只存 SHA-256、48 小時、只能用一次） |
| `GET/POST /api/crm/unsubscribe?t=` | GET 只導到確認頁（防預取）；POST 一鍵退訂（RFC 8058） |
| `GET/POST /api/crm/preferences?t=` | 讀取／修改興趣與頻率、取消訂閱（HMAC 簽章連結） |
| `POST /api/crm/consult` | 諮詢需求（內容 AES-GCM 加密；拒收身分證、帳號格式） |
| `POST /api/crm/event` | 匿名事件計數（白名單事件、品牌、來源類別；不含個資與金額；過濾機器人） |
| `POST /api/crm/privacy`、`GET /api/crm/privacy/confirm` | 查詢／刪除本人資料（Email 確認） |
| `/api/admin/crm/stats｜contacts｜consultations｜export｜settings｜test-welcome` | 後台（Bearer token；export 需 owner 並寫稽核） |

## 資料表
| 表 | 內容 | 不存的東西 |
|---|---|---|
| brand_registry | 品牌、網址、是否公開、是否納入漏斗（勝算研究室 in_funnel=0） | — |
| contacts | contact_id、email_hash（去重）、email_enc、email_hint、name_enc（選填）、line_contact_enc（選填）、首次品牌／頁面、UTM、email_status、最近互動 | 資產、負債、持股、收入、身分證、帳號 |
| consents | 目的（guide_delivery／marketing_email／consultation／privacy）、動作、同意版本、品牌、頁面、IP／UA 雜湊、時間 | 原始 IP |
| subscriptions | list_id（pi-weekly）、狀態、頻率、歡迎信進度、申請／確認／退訂時間 | — |
| interest_tags | 使用者自選興趣（9 類白名單） | 推測的財富或資產等級 |
| lead_sources | 每次留資料的品牌、頁面、表單、UTM、來源網域 | 完整 referrer 網址 |
| lead_events | 日期×品牌×事件×來源類別 的計數 | 任何個人識別資料 |
| email_campaigns、email_delivery_logs | 寄送紀錄、供應商 message id、錯誤 | 信件收件人明文 |
| unsubscribe_records | 退訂方式與時間 | — |
| consultation_requests | 主題、加密說明、狀態 | — |
| crm_tokens | 確認／個資申請 token 的雜湊 | 原始 token |

## 名單欄位對照（規格 08）
contact_id → contacts.contact_id；Email → email_enc／email_hash；姓名 → name_enc；LINE → line_contact_enc（目前表單不收，LINE 官方帳號未確認）；首次來源品牌／頁面 → first_brand／first_page；UTM → utm_*；研究興趣 → interest_tags；訂閱偏好 → subscriptions.frequency；同意版本及時間 → consents；Email 確認狀態 → contacts.email_status、subscriptions.status；退訂狀態 → subscriptions.status、unsubscribe_records；最近互動 → last_activity_at。

## 排程（Cloudflare Cron，每小時）
- 歡迎信：開關 `crm_welcome_enabled`（預設關閉）開啟且寄信服務可用時，依第 0、2、4、7、10、14、21 天寄送；先推進序號再寄，避免重複。
- 維護：寄信服務開通後，補寄「開通前送出的訂閱申請」確認信（每次 50 封）；寄出確認信 30 天未確認的申請刪除。
