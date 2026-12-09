# DATABASE_SCHEMA

Cloudflare D1（SQLite）。遷移檔：`riskmap/migrations/0001_riskmap_init.sql`，已在本機 SQLite 載入並通過 `tests/test_pipeline.py` 約束測試。**尚未在 Cloudflare 建立資料庫**（需業主授權，見 BLOCKERS）。

共 16 張表：

| 表 | 用途 |
|---|---|
| `administrative_areas` | 22 縣市＋368 鄉鎮市區代碼（內政部國土測繪中心 TOWNCODE） |
| `source_registry` | 資料來源登錄（授權、頻率、限制、狀態） |
| `events` | 事件主表（公開欄位＋審核狀態；CHECK 限制等級、精度、類型） |
| `event_sources` | 事件來源（媒體、官方、URL、取得日期、獨立性鍵） |
| `event_locations` | **內部**定位資料（路段／地標）；不含門牌樓層，不對外 API |
| `event_reviews` | 審核紀錄（誰、何時、結論、理由） |
| `event_versions` | 事件每次修改的快照（可回溯） |
| `event_merge_candidates` | 疑似重複配對（待人工確認） |
| `source_fetch_runs` | 每次抓取的執行紀錄、筆數、錯誤 |
| `ingestion_jobs` | 回填工作佇列（來源×縣市×年份、檢查點、重試） |
| `coverage_statistics` | 各區涵蓋率快照 |
| `public_aggregates` | 已核准的公開聚合 JSON（版本化） |
| `correction_requests` | 民眾更正／下架申請 |
| `user_submissions` | 民眾通報（一律進審核，不自動公開） |
| `newsletter_subscribers` | 電子報訂閱（雙重確認、退訂權杖、同意時間） |
| `audit_logs` | 後台操作稽核（角色：admin／editor／reviewer／system） |

## 設計重點
- `events.verification_level` 只允許 A／B／C／D；`publication_status` 為 draft／review／published／withdrawn，公開 API 只讀 `published` 且等級 A–C。
- C 級公開時 `location_precision` 必須是 city（由發布程式與測試強制）。
- 不設姓名、家屬、門牌、樓層、戶別、座標欄位；`event_locations` 只到路段／地標並標記為內部。
- `event_versions` 與 `audit_logs` 提供可追溯性；更正與下架經 `correction_requests` 處理。
- `newsletter_subscribers` 需 `consent_at`、`confirmed_at` 與 `unsubscribe_token`，未確認前不寄送。

## 完整 DDL

```sql
-- 台灣凶宅資料研究所 V2 資料庫結構（Cloudflare D1／SQLite 語法；可移植到 PostgreSQL＋PostGIS）
-- 狀態：已撰寫、尚未在正式環境執行（需要業主建立 D1 資料庫或提供部署權杖，見 BLOCKERS.md）
PRAGMA foreign_keys = ON;
CREATE TABLE administrative_areas (code TEXT PRIMARY KEY, level TEXT NOT NULL CHECK (level IN ('city','district')), name TEXT NOT NULL,
  name_en TEXT, parent_code TEXT REFERENCES administrative_areas(code), slug TEXT);
CREATE TABLE source_registry (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT, access TEXT, period TEXT, frequency TEXT, license TEXT,
  robots TEXT, limits TEXT, auth TEXT, redistribution INTEGER, sensitive INTEGER, status TEXT, last_success TEXT, last_error TEXT);
CREATE TABLE events (
  event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL CHECK (event_type IN ('fire','co','gas','homicide','other','disclosed')),
  event_date TEXT, date_precision TEXT NOT NULL CHECK (date_precision IN ('day','month','year','notice_date','transaction_date','unknown')), year INTEGER,
  city_code TEXT NOT NULL REFERENCES administrative_areas(code), district_code TEXT REFERENCES administrative_areas(code),
  public_location_label TEXT NOT NULL, location_precision TEXT NOT NULL CHECK (location_precision IN ('address','road','landmark','district','city')),
  building_use TEXT NOT NULL DEFAULT 'unknown', space_type TEXT NOT NULL DEFAULT 'unknown',
  residential_relevance TEXT NOT NULL CHECK (residential_relevance IN ('confirmed','likely','unknown','not_residential')),
  verification_level TEXT NOT NULL CHECK (verification_level IN ('A','B','C','D')), source_type TEXT NOT NULL,
  cause TEXT, deaths INTEGER, public_summary TEXT NOT NULL, caveat TEXT,
  legal_status TEXT NOT NULL DEFAULT 'not_determined', publication_status TEXT NOT NULL CHECK (publication_status IN ('published','review','withdrawn')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_verified_at TEXT,
  CHECK (NOT (verification_level = 'D' AND publication_status = 'published')),
  CHECK (NOT (verification_level = 'C' AND location_precision IN ('road','landmark') AND publication_status = 'published')));
CREATE INDEX idx_events_city_year ON events(city_code, year);
CREATE INDEX idx_events_district ON events(district_code);
CREATE INDEX idx_events_pub ON events(publication_status, verification_level);
CREATE TABLE event_sources (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  source_id TEXT REFERENCES source_registry(id), publisher TEXT NOT NULL, title TEXT, url TEXT, published_date TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('official_dataset','official_notice','official_registry','news','judicial')), independent_group TEXT, retrieved_at TEXT);
-- 私人位置與公開資料分離：event_locations 只存內部查證用的資訊，不同步到公開資料
CREATE TABLE event_locations (event_id TEXT PRIMARY KEY REFERENCES events(event_id) ON DELETE CASCADE, road TEXT, landmark TEXT,
  internal_note TEXT, geocode_precision TEXT, reviewed_by TEXT, reviewed_at TEXT);
CREATE TABLE event_reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL REFERENCES events(event_id), reviewer TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve','reject','downgrade','withdraw','request_more')), reason TEXT, created_at TEXT NOT NULL);
CREATE TABLE event_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL, snapshot TEXT NOT NULL, changed_by TEXT, created_at TEXT NOT NULL);
CREATE TABLE event_merge_candidates (id INTEGER PRIMARY KEY AUTOINCREMENT, primary_id TEXT NOT NULL, duplicate_id TEXT NOT NULL, score REAL,
  rule TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','merged','rejected')), created_at TEXT NOT NULL);
CREATE TABLE source_fetch_runs (run_id TEXT PRIMARY KEY, source_id TEXT REFERENCES source_registry(id), job_id TEXT, started_at TEXT, finished_at TEXT,
  status TEXT, items INTEGER, error TEXT, cost_note TEXT);
CREATE TABLE ingestion_jobs (job_id TEXT PRIMARY KEY, source_id TEXT, city_code TEXT, year INTEGER, status TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0, next_run_at TEXT, checkpoint TEXT, updated_at TEXT);
CREATE TABLE coverage_statistics (area_code TEXT NOT NULL, computed_at TEXT NOT NULL, events INTEGER, verified INTEGER, official INTEGER, news INTEGER,
  judicial INTEGER, earliest_year INTEGER, latest_year INTEGER, road_located_share REAL, unverified INTEGER, PRIMARY KEY (area_code, computed_at));
CREATE TABLE public_aggregates (key TEXT PRIMARY KEY, version TEXT NOT NULL, payload TEXT NOT NULL, computed_at TEXT NOT NULL);
CREATE TABLE correction_requests (id TEXT PRIMARY KEY, event_id TEXT, category TEXT NOT NULL, message TEXT NOT NULL, contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','reviewing','temporarily_hidden','resolved','rejected')),
  created_at TEXT NOT NULL, resolved_at TEXT, resolution TEXT);
CREATE TABLE user_submissions (id TEXT PRIMARY KEY, payload TEXT NOT NULL, source_urls TEXT, status TEXT NOT NULL DEFAULT 'received', created_at TEXT NOT NULL);
CREATE TABLE newsletter_subscribers (email TEXT PRIMARY KEY, nickname TEXT, cities TEXT, topics TEXT, consent_at TEXT NOT NULL,
  confirm_token TEXT, confirmed_at TEXT, unsubscribed_at TEXT);
CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','editor','reviewer','system')),
  action TEXT NOT NULL, target TEXT, detail TEXT, created_at TEXT NOT NULL);
```
