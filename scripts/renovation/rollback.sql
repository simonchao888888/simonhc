-- 移除老屋價值再造的資料表（會永久刪除這個站的名單、案例、照片與設定；執行前先匯出備份）。不影響其他網站的資料。
-- 最後一行必要：清掉版本紀錄，之後重新部署時 Worker 才會自動重建資料表。
DROP TABLE IF EXISTS renovation_leads;
DROP TABLE IF EXISTS renovation_dedupe;
DROP TABLE IF EXISTS renovation_cases;
DROP TABLE IF EXISTS renovation_photos;
DROP TABLE IF EXISTS renovation_content;
DELETE FROM lead_events WHERE brand_id = 'renovation';
DELETE FROM settings WHERE key = 'schema_version';
