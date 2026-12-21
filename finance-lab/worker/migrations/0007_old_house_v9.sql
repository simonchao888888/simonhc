-- 台灣老屋再生研究所 V9：狀態名稱調整、重送去重、潛力基地研究資料庫。
-- 只用 CREATE IF NOT EXISTS／INSERT OR IGNORE／UPDATE，可重複執行；既有名單不刪除。
UPDATE renewal_leads SET status='新需求' WHERE status='新名單';
UPDATE renewal_leads SET status='評估' WHERE status IN ('初步評估','安排現場評估');
UPDATE renewal_leads SET status='合作' WHERE status='合作成立';
CREATE TABLE IF NOT EXISTS renewal_dedupe (hash TEXT PRIMARY KEY, lead_id TEXT NOT NULL, created_at TEXT NOT NULL);
-- 研究候選基地：非政府認定、非住戶意願、非成功率。面積原始單位為平方公尺（area_m2），坪 = ㎡ / 3.305785；reported_area_ping 為報載數字，未核實。
CREATE TABLE IF NOT EXISTS renewal_sites (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL DEFAULT '新竹市', district TEXT, address TEXT,
  reported_area_ping REAL, area_m2 REAL, area_source TEXT, built_year INTEGER, floors_max INTEGER, units INTEGER,
  building_type TEXT, elevator TEXT NOT NULL DEFAULT '未知', ur_status TEXT, verification TEXT NOT NULL DEFAULT '待查',
  source_url TEXT, verified_at TEXT, evidence TEXT, notes TEXT, origin TEXT, public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT, updated_by TEXT
);
INSERT OR IGNORE INTO renewal_sites (id, name, city, district, reported_area_ping, verification, elevator, source_url, origin, created_at) VALUES
 ('hc-001', '孟竹國宅', '新竹市', '東區', 9545, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-002', '空軍二村國宅', '新竹市', '北區', 2436, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-003', '光復路一段385巷公寓', '新竹市', '東區', 1118, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-004', '春福大地NO.1', '新竹市', '東區', 1097, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-005', '甫園五期', '新竹市', '東區', 1067, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-006', '中華路四段451巷110弄公寓', '新竹市', '香山區', 853, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-007', '光華街62巷3號公寓', '新竹市', '北區', 316, '待核研究樣本', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-008', '仁愛國宅', '新竹市', '東區', NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-009', '仁德國宅', '新竹市', '東區', NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-010', '仁風國宅', '新竹市', '東區', NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-011', '仁和國宅', '新竹市', NULL, NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-012', '仁旺國宅', '新竹市', '北區', NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-013', '甫園一期', '新竹市', NULL, NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-014', '甫園二期', '新竹市', NULL, NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-015', '甫園新廈', '新竹市', NULL, NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-016', '清大二期', '新竹市', NULL, NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now')),
 ('hc-017', '琴韻園', '新竹市', '北區', NULL, '待查', '未知', NULL, 'seed:SEED_CANDIDATES.csv', datetime('now'));
