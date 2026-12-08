-- 圖庫人工指定（後台操作；資料管線同步成 src/data/media_overrides.json）
--   kind=target：替換某個版位的圖片，key＝event:<新聞id>｜article:<文章slug>｜topic:<主題>，value＝asset_id
--   kind=category：調整圖片分類，key＝asset_id，value＝八大主題代碼
CREATE TABLE IF NOT EXISTS media_overrides (
  kind TEXT NOT NULL CHECK (kind IN ('target', 'category')),
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, key)
);
