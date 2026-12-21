-- Simon HC 台灣老屋再生研究所 V7.0（simonhc.com/old-house/）：服務需求名單、通知紀錄、渠道費用。
-- 原則：姓名、手機、Email、LINE、地址、說明一律 AES-GCM 加密；轉換事件只記日期／品牌／事件／來源類別（沿用 lead_events）。
-- 線上登記不等於政府補助申請，也不具都市更新同意書效力。
CREATE TABLE IF NOT EXISTS renewal_leads (
  id TEXT PRIMARY KEY,                 -- SH／SC／SP／SN-YYMMDD-XXXX
  created_at TEXT NOT NULL, updated_at TEXT,
  lead_type TEXT NOT NULL,             -- service／community／partner／subscription
  landing TEXT, channel TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, referrer TEXT,
  county TEXT, town TEXT,
  house_json TEXT, community_json TEXT, partner_json TEXT, dedupe_key TEXT,
  needs_json TEXT, categories_json TEXT, timing TEXT, budget TEXT, discussed TEXT,
  message_enc TEXT, address_enc TEXT,
  name_enc TEXT, phone_enc TEXT, email_enc TEXT, line_enc TEXT, pref TEXT, ptime TEXT,
  contact_id TEXT,                     -- 有 Email 時連到中央 contacts（統一名單）
  consent_service_at TEXT, consent_marketing_at TEXT, consent_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '新名單', priority INTEGER NOT NULL DEFAULT 0, owner TEXT,
  history_json TEXT, notes_enc TEXT,
  is_test INTEGER NOT NULL DEFAULT 0, ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_renewal_created ON renewal_leads(created_at);
CREATE INDEX IF NOT EXISTS idx_renewal_status ON renewal_leads(status);
CREATE TABLE IF NOT EXISTS renewal_notify (
  id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id TEXT, at TEXT NOT NULL,
  target TEXT NOT NULL, channel TEXT NOT NULL, status TEXT NOT NULL, detail TEXT, is_test INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS renewal_spend (month TEXT NOT NULL, channel TEXT NOT NULL, amount INTEGER NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (month, channel));
INSERT OR IGNORE INTO brand_registry (brand_id, name, url, public, in_funnel, updated_at) VALUES
 ('old-house', 'Simon HC 台灣老屋再生研究所', 'https://simonhc.com/old-house/', 1, 1, datetime('now'));
