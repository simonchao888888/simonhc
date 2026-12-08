-- Simon 金融知識研究所 D1 資料庫（Cloudflare D1 / SQLite）
-- 訂閱 Email 以 AES-GCM 加密存放（email_enc），查詢與唯一性用 HMAC 雜湊（email_hash）；明文 Email 不落地。
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS subscribers (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL UNIQUE,
  email_enc TEXT NOT NULL,
  email_hint TEXT NOT NULL,                 -- 遮罩後顯示用，例如 s***@gmail.com
  status TEXT NOT NULL CHECK (status IN ('pending','active','unsubscribed','bounced','complained','deleted')),
  source TEXT,
  created_at TEXT NOT NULL,
  confirmed_at TEXT,
  unsubscribed_at TEXT,
  confirm_sent_count INTEGER NOT NULL DEFAULT 0,
  last_confirm_sent_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sub_status ON subscribers(status);
CREATE INDEX IF NOT EXISTS idx_sub_created ON subscribers(created_at);

CREATE TABLE IF NOT EXISTS subscriber_consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id TEXT NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('requested','confirmed','preferences','unsubscribed','privacy_delete')),
  consent_text_version TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'newsletter',  -- 同意僅限「Simon 金融早報」，不延伸至其他行銷用途
  source TEXT,
  ip_hash TEXT,
  ua_hash TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_consent_sub ON subscriber_consents(subscriber_id);

CREATE TABLE IF NOT EXISTS subscriber_preferences (
  subscriber_id TEXT PRIMARY KEY REFERENCES subscribers(id) ON DELETE CASCADE,
  topics TEXT NOT NULL DEFAULT '[]',          -- JSON 陣列
  weekend INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS confirmation_tokens (
  token_hash TEXT PRIMARY KEY,                -- 只存 SHA-256，不存原始 token
  subscriber_id TEXT NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('confirm','privacy_access','privacy_delete','unsubscribe_request')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tok_sub ON confirmation_tokens(subscriber_id);

CREATE TABLE IF NOT EXISTS newsletter_campaigns (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,       -- issue-YYYY-MM-DD：重複寄送防護
  issue_date TEXT NOT NULL,
  number INTEGER,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  text TEXT NOT NULL,
  web_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('queued','sending','sent','partial','paused','failed','test')),
  total INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS newsletter_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id TEXT NOT NULL REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
  subscriber_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','sent','failed','delivered','bounced','complained','opened','clicked')),
  provider_message_id TEXT,
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (campaign_id, subscriber_id)         -- 同一期同一人最多一筆
);
CREATE INDEX IF NOT EXISTS idx_del_status ON newsletter_deliveries(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_del_msg ON newsletter_deliveries(provider_message_id);

CREATE TABLE IF NOT EXISTS unsubscribe_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id TEXT NOT NULL,
  method TEXT NOT NULL,                       -- one_click | link | request | admin | complaint | bounce
  campaign_id TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suppression_list (
  email_hash TEXT PRIMARY KEY,
  reason TEXT NOT NULL,                       -- unsubscribed | bounced | complained | deleted | admin
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_webhook_events (
  id TEXT PRIMARY KEY,                        -- 供應商事件 id（防重放）
  provider TEXT NOT NULL,
  type TEXT NOT NULL,
  message_id TEXT,
  payload TEXT NOT NULL,                      -- 已移除收件者 Email
  received_at TEXT NOT NULL
);

-- 內容與資料表：正式版本存在 Git（src/data/*.json，Git 歷史即版本紀錄），此處為後台查詢用的鏡像，由 /api/admin/sync 寫入
CREATE TABLE IF NOT EXISTS source_registry (source_id TEXT PRIMARY KEY, institution TEXT, country TEXT, source_type TEXT, endpoint TEXT, update_frequency TEXT, rate_limit TEXT, authorization_requirements TEXT, licensing_status TEXT, last_success_at TEXT, last_error_at TEXT, retry_count INTEGER DEFAULT 0, health_status TEXT, parser_version TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS source_documents (id TEXT PRIMARY KEY, source_id TEXT REFERENCES source_registry(source_id), url TEXT NOT NULL, url_key TEXT NOT NULL UNIQUE, title TEXT, published_at TEXT, content_hash TEXT, fetched_at TEXT);
CREATE TABLE IF NOT EXISTS policy_events (id TEXT PRIMARY KEY, document_id TEXT, title TEXT NOT NULL, institution TEXT, country TEXT, published_at TEXT, tier TEXT CHECK (tier IN ('green','yellow','red')), score REAL, review_status TEXT, extract_json TEXT, checks_json TEXT, updated_at TEXT);
CREATE INDEX IF NOT EXISTS idx_pe_pub ON policy_events(published_at);
CREATE TABLE IF NOT EXISTS articles (slug TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT, verified_at TEXT, reviewed INTEGER NOT NULL DEFAULT 0, updated_at TEXT);
CREATE TABLE IF NOT EXISTS article_revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, git_commit TEXT, summary TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS economic_indicators (id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT, freq TEXT, source_id TEXT, status TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS economic_observations (indicator_id TEXT NOT NULL REFERENCES economic_indicators(id), period TEXT NOT NULL, value REAL, value_hi REAL, vintage TEXT NOT NULL, PRIMARY KEY (indicator_id, period, vintage));
CREATE TABLE IF NOT EXISTS financial_calendar (id TEXT PRIMARY KEY, date TEXT NOT NULL, title TEXT NOT NULL, institution TEXT, url TEXT, verified_at TEXT);
CREATE TABLE IF NOT EXISTS review_queue (event_id TEXT PRIMARY KEY, decision TEXT CHECK (decision IN ('approved','rejected')), note TEXT, decided_by TEXT, decided_at TEXT);
CREATE TABLE IF NOT EXISTS automation_jobs (id TEXT PRIMARY KEY, name TEXT NOT NULL, lock_until TEXT, last_run_at TEXT, last_status TEXT, last_message TEXT);
CREATE TABLE IF NOT EXISTS automation_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, job TEXT NOT NULL, status TEXT NOT NULL, message TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_log_at ON automation_logs(at);
CREATE TABLE IF NOT EXISTS system_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, level TEXT NOT NULL, kind TEXT NOT NULL, message TEXT NOT NULL, at TEXT NOT NULL, resolved_at TEXT);
CREATE TABLE IF NOT EXISTS ai_usage_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT, model TEXT, tokens_in INTEGER, tokens_out INTEGER, usd REAL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_users (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')), token_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, last_login_at TEXT);
CREATE TABLE IF NOT EXISTS audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, detail TEXT, ip_hash TEXT, at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_logs(at);

-- 營運開關（人工暫停、寄送總開關）
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('send_enabled', 'false', datetime('now')), ('pipeline_paused', 'false', datetime('now'));
-- 開發／測試環境的寄件匣（未設定郵件服務時，信件記在這裡而不是寄出；正式環境不使用）
CREATE TABLE IF NOT EXISTS dev_outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, to_hash TEXT NOT NULL, to_hint TEXT, subject TEXT, text TEXT, headers TEXT, at TEXT NOT NULL);
-- 內容錯誤回報
CREATE TABLE IF NOT EXISTS content_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, page TEXT, category TEXT NOT NULL, message TEXT NOT NULL, contact_enc TEXT, status TEXT NOT NULL DEFAULT 'new', at TEXT NOT NULL);
