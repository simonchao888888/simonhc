-- Simon 老屋價值再造 B5（simonhc.com/renovation/）：諮詢名單與案例管理。
-- 只新增資料表，不改動既有資料。獨立成表的原因：狀態流程與老屋再生研究所不同，且 0007 會改寫 renewal_leads 的「新名單」。
-- 稱呼、聯絡方式、說明、備註、下一步與案例佐證一律 AES-GCM 加密。
CREATE TABLE IF NOT EXISTS renovation_leads (
  lead_id TEXT PRIMARY KEY,            -- SR-YYMMDD-XXXX
  created_at TEXT NOT NULL, updated_at TEXT,
  name_enc TEXT NOT NULL, contact_kind TEXT NOT NULL, contact_enc TEXT NOT NULL,
  district TEXT NOT NULL, building_type TEXT, condition TEXT, intent TEXT NOT NULL, budget TEXT, message_enc TEXT,
  status TEXT NOT NULL DEFAULT '新名單', assigned_to TEXT, next_action_enc TEXT, notes_enc TEXT, history_json TEXT,
  origin TEXT, landing TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  consent_version TEXT NOT NULL, consent_at TEXT NOT NULL, closed_at TEXT,
  notify_status TEXT, is_test INTEGER NOT NULL DEFAULT 0, ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_renovation_leads_created ON renovation_leads(created_at);
CREATE TABLE IF NOT EXISTS renovation_dedupe (hash TEXT PRIMARY KEY, lead_id TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS renovation_cases (
  id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'draft',  -- draft／review／published
  data_json TEXT NOT NULL,             -- 可公開欄位
  private_enc TEXT,                    -- 佐證位置、內部備註（加密，不輸出到公開網站）
  history_json TEXT, created_at TEXT NOT NULL, updated_at TEXT, updated_by TEXT, published_at TEXT
);
