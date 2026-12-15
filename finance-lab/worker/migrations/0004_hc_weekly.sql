-- SIMON HC 研究週報（2026-12-15）：全品牌共用一份週報；金融內容併入週報，不再每日寄送
INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('crm_weekly_auto', 'false', datetime('now'));
INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('crm_weekly_paused', 'false', datetime('now'));
