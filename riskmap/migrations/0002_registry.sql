-- 實價登錄備註揭露（2026-12-09）。0001 的 CHECK 已同步放寬（事件類型 disclosed、日期精度 transaction_date、定位精度 address、來源種類 official_registry）；
-- 目前沒有正式資料庫，所以直接修改 0001，沒有做資料表重建。
-- 只有 source_type = 'registry' 的事件可以有 address 精度（由 pipeline/privacy_filter.py 在發布前檢查）。
CREATE TABLE IF NOT EXISTS event_registry (
  event_id TEXT NOT NULL REFERENCES events(event_id), serial TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('sale','rent')), season TEXT NOT NULL,
  trade_date TEXT, target TEXT, building_type TEXT, floor TEXT, total_floors TEXT, price INTEGER, note TEXT NOT NULL,
  wording TEXT NOT NULL CHECK (wording IN ('D','DC','S')), PRIMARY KEY (event_id, serial));
