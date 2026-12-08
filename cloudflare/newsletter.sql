-- Simon 現金流研究週報（雙重確認訂閱）
-- 建立：wrangler d1 execute simonhc-visits --remote --file cloudflare/newsletter.sql
CREATE TABLE IF NOT EXISTS nl_subscribers (email TEXT PRIMARY KEY, status TEXT NOT NULL, token TEXT, consent_at TEXT, confirmed_at TEXT, unsubscribed_at TEXT, src TEXT);
CREATE INDEX IF NOT EXISTS nl_token ON nl_subscribers (token);
CREATE TABLE IF NOT EXISTS nl_sends (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, email TEXT, kind TEXT, ok INTEGER);
