-- SIMON HC 中央名單服務（V12，跨品牌）：與「Simon 金融早報」既有訂閱表分開，避免互相影響。
-- 原則：Email 以 AES-GCM 加密（email_enc）、查詢用 HMAC 雜湊（email_hash）；不存資產金額、負債、持股、收入等試算輸入值；
-- 不收身分證、銀行帳號。行銷同意與手冊交付分開記錄，同意不預先勾選；行銷信只寄給「已雙重確認且未退訂」者。
CREATE TABLE IF NOT EXISTS brand_registry (
  brand_id TEXT PRIMARY KEY,                 -- passive-income、hsinchu、finance、riskmap…
  name TEXT NOT NULL, url TEXT NOT NULL,
  public INTEGER NOT NULL DEFAULT 1,         -- 0＝私人或未發布品牌，不可對外導流
  in_funnel INTEGER NOT NULL DEFAULT 1,      -- 0＝不納入主要資產投資行銷漏斗（如勝算研究室）
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contacts (
  contact_id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL UNIQUE,           -- 去重：同一 Email 只有一筆聯絡人
  email_enc TEXT NOT NULL,
  email_hint TEXT NOT NULL,
  name_enc TEXT,                             -- 選填
  line_contact_enc TEXT,                     -- 選填（使用者自行提供的 LINE 聯繫方式）
  first_brand TEXT, first_page TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  email_status TEXT NOT NULL DEFAULT 'unverified' CHECK (email_status IN ('unverified','confirmed','bounced','complained','deleted')),
  last_activity_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id TEXT NOT NULL REFERENCES contacts(contact_id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('guide_delivery','marketing_email','consultation','privacy')),
  action TEXT NOT NULL CHECK (action IN ('granted','confirmed','withdrawn','deleted')),
  consent_version TEXT NOT NULL, brand_id TEXT, page TEXT, ip_hash TEXT, ua_hash TEXT, at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_consents_contact ON consents(contact_id);
CREATE TABLE IF NOT EXISTS subscriptions (
  contact_id TEXT NOT NULL REFERENCES contacts(contact_id) ON DELETE CASCADE,
  list_id TEXT NOT NULL,                     -- pi-weekly（Simon 全球現金流研究週報）
  brand_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','active','unsubscribed','bounced','complained')),
  frequency TEXT NOT NULL DEFAULT 'weekly',
  welcome_step INTEGER NOT NULL DEFAULT -1,  -- 已寄出的歡迎信序號（-1＝尚未）
  requested_at TEXT NOT NULL, confirmed_at TEXT, unsubscribed_at TEXT, updated_at TEXT NOT NULL,
  PRIMARY KEY (contact_id, list_id)
);
CREATE INDEX IF NOT EXISTS idx_subs_status ON subscriptions(list_id, status);
CREATE TABLE IF NOT EXISTS interest_tags (
  contact_id TEXT NOT NULL REFERENCES contacts(contact_id) ON DELETE CASCADE,
  tag TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'self', at TEXT NOT NULL,   -- 只收使用者自己勾選的興趣
  PRIMARY KEY (contact_id, tag)
);
CREATE TABLE IF NOT EXISTS lead_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id TEXT NOT NULL REFERENCES contacts(contact_id) ON DELETE CASCADE,
  brand_id TEXT, page TEXT, form TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, referrer_host TEXT, at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lead_sources_at ON lead_sources(at);
-- 匿名事件計數（不含任何個資、不含金額）：k＝日期:品牌:事件:來源
CREATE TABLE IF NOT EXISTS lead_events (
  k TEXT PRIMARY KEY, day TEXT NOT NULL, brand_id TEXT NOT NULL, event TEXT NOT NULL, source TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_lead_events_day ON lead_events(day);
CREATE TABLE IF NOT EXISTS email_campaigns (
  id TEXT PRIMARY KEY, list_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('confirm','guide','welcome','weekly','test')),
  step INTEGER, subject TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id TEXT, contact_id TEXT, kind TEXT NOT NULL,
  status TEXT NOT NULL, provider_message_id TEXT, error TEXT, at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_edl_contact ON email_delivery_logs(contact_id);
CREATE TABLE IF NOT EXISTS unsubscribe_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id TEXT, list_id TEXT, method TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS consultation_requests (
  id TEXT PRIMARY KEY, contact_id TEXT REFERENCES contacts(contact_id) ON DELETE CASCADE,
  brand_id TEXT NOT NULL, topic TEXT NOT NULL, message TEXT, status TEXT NOT NULL DEFAULT 'new', at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_tokens (
  token_hash TEXT PRIMARY KEY, contact_id TEXT NOT NULL, list_id TEXT, purpose TEXT NOT NULL CHECK (purpose IN ('confirm','privacy_delete','privacy_access')),
  expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL
);
INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('crm_welcome_enabled', 'false', datetime('now'));
INSERT OR IGNORE INTO brand_registry (brand_id, name, url, public, in_funnel, updated_at) VALUES
 ('passive-income', 'Simon 被動收入研究所', 'https://simonhc.com/passive-income/', 1, 1, datetime('now')),
 ('hsinchu', '新竹房產情報站', 'https://simonhc.com/', 1, 1, datetime('now')),
 ('finance', 'Simon 金融知識研究所', 'https://finance.simonhc.com/', 1, 1, datetime('now')),
 ('risk-map', '台灣凶宅資料研究所', 'https://simonhc.com/risk-map/', 1, 1, datetime('now')),
 ('odds', '勝算研究室', 'https://simonhc.com/odds/', 1, 0, datetime('now')),
 ('insight', '知行圖譜', 'https://insight.simonhc.com/', 1, 0, datetime('now'));
