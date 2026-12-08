# 資料結構

## D1（worker/migrations/0001_init.sql）
規格要求的 24 張表全部建立，另加 settings、dev_outbox、content_reports。

| 表 | 重點欄位 / 約束 |
|---|---|
| subscribers | id PK、email_hash UNIQUE（HMAC）、email_enc（AES-GCM）、email_hint、status CHECK(pending/active/unsubscribed/bounced/complained/deleted) |
| subscriber_consents | action、consent_text_version、purpose='newsletter'、ip_hash、ua_hash、at |
| subscriber_preferences | topics JSON、weekend |
| confirmation_tokens | token_hash PK（只存 SHA-256）、purpose、expires_at（48h）、used_at |
| newsletter_campaigns | idempotency_key UNIQUE（issue-YYYY-MM-DD）、status、total/sent/failed |
| newsletter_deliveries | UNIQUE(campaign_id, subscriber_id)、status、provider_message_id、attempts |
| unsubscribe_events / suppression_list | 退訂方法；抑制名單以 email_hash 為鍵 |
| email_webhook_events | id PK（供應商事件 id，防重放）、payload（已移除 Email） |
| source_registry / source_documents / policy_events / articles / article_revisions / economic_indicators / economic_observations / financial_calendar / review_queue | 內容鏡像；正式版本在 Git |
| automation_jobs / automation_logs / system_alerts / ai_usage_logs | 營運紀錄 |
| admin_users / audit_logs | 角色 owner/editor/viewer；token_hash；稽核 |

## Git 內的 JSON（src/data/）
| 檔案 | 產生者 | 內容 |
|---|---|---|
| indicators.json | pipeline.indicators | 12 指標：value、period、history、status、stale、revisions、fetched_at |
| events.json | pipeline.events | 已發布事件（綠色＋已核准黃色） |
| review_queue.json | pipeline.events | 黃色待審、紅色封鎖 |
| sources_health.json | pipeline.health | 來源健康狀態 |
| newsletters/YYYY-MM-DD.json | pipeline.newsletter | 期數、HTML、純文字、段落、precheck |
| reports/ | pipeline.run report | 週報、月回顧 |
| automation_log.json / automation_jobs.json / ai_usage.json / ai_cache.json | pipeline | 日誌與成本 |
| calendar.json / notes.json / glossary.json / site.json | 人工＋AI 輔助 | 行事曆、筆記、字典、品牌設定 |

修訂：每次 commit 即一個版本；指標同期數值改變時另記入 revisions。
