-- 老屋價值再造：案例照片（改造前、施工中、完工後）、現場筆記、屋主的話、網站設定。只新增資料表，不改動既有資料。
-- 照片在瀏覽器先縮小並重新編碼（去掉 GPS 與相機資訊）才上傳，存 base64 JPEG。沒有發布的內容不會出現在公開 API。
CREATE TABLE IF NOT EXISTS renovation_photos (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL,   -- 案例 id、note:<id>、quote:<id>
  kind TEXT NOT NULL, room TEXT NOT NULL DEFAULT '', alt TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL,
  w INTEGER NOT NULL, h INTEGER NOT NULL, bytes INTEGER NOT NULL, lg TEXT NOT NULL, sm TEXT NOT NULL,
  created_at TEXT NOT NULL, created_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_renovation_photos_owner ON renovation_photos(owner, sort);
CREATE TABLE IF NOT EXISTS renovation_content (key TEXT PRIMARY KEY, data_json TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT);
