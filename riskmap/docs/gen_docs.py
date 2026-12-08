"""由公開資料檔產生 DATA_SOURCES.md、DATA_COVERAGE.md、DATABASE_SCHEMA.md，避免文件與資料不一致。
用法：python3 docs/gen_docs.py（在 riskmap/ 目錄）"""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
D = R.parent / 'public/risk-map/data'
S = json.load(open(D / 'sources.json')); C = json.load(open(D / 'coverage.json')); A = json.load(open(D / 'aggregates.json')); M = json.load(open(D / 'manifest.json'))
T = A['totals']
v = lambda x: '—' if x in (None, '') else ('是' if x is True else '否' if x is False else str(x).replace('|', '／'))
out = [f'# DATA_SOURCES（SOURCE_REGISTRY）\n\n資料版本 `{M["version"]}`，資料整理至 {M["data_as_of"]}。本檔由 `docs/gen_docs.py` 從 `public/risk-map/data/sources.json` 產生，請勿手改。\n',
       '| ID | 來源 | 取得方式 | 期間 | 更新頻率 | 授權 | robots／存取限制 | 已知限制 | 需登入 | 可再散布 | 敏感 | 狀態 | 最後成功 |', '|' + '---|' * 13]
for s in S:
    out.append('| ' + ' | '.join(v(s.get(k)) for k in ('id', 'name', 'access', 'period', 'frequency', 'license', 'robots', 'limits', 'auth', 'redistribution', 'sensitive', 'status', 'last_success')) + ' |')
out += ['\n## 原則', '- 只用公開、合法、可標示來源的資料；不繞過付費牆、登入、CAPTCHA 或存取限制。',
        '- 台灣凶宅網等民間網站只當作「線索」，每筆仍要找到官方或兩家以上獨立媒體才公開；網站本身有 Cloudflare 驗證，不自動化抓取。',
        '- 新聞只存標題、日期、媒體與連結，摘要由本站改寫；同一新聞稿被多家轉載只算一個來源。',
        '- 司法資料（判決、法拍公告）需先確認授權與再利用條件，目前未收錄（見 BLOCKERS.md）。']
(R / 'docs/DATA_SOURCES.md').write_text('\n'.join(out) + '\n', encoding='utf-8')

rows = C['rows']; byc = {}
for r in rows: byc.setdefault(r['city'], []).append(r)
ORDER = [c['name'] for c in A['by_city']]
ORDER = ['台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '基隆市', '新竹市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '台東縣', '澎湖縣', '金門縣', '連江縣']
out = [f'# DATA_COVERAGE — 22 縣市／368 鄉鎮市區涵蓋率\n\n資料版本 `{M["version"]}`，資料整理至 {M["data_as_of"]}。由 `docs/gen_docs.py` 產生。\n',
       f'- 已公開事件 {T["events"]:,} 筆（A {T["A"]:,}、B {T["B"]}、C {T["C"]}；合併重複 {T["merged"]} 組）',
       f'- 有紀錄的縣市 {T["counties_with_events"]}/22；有紀錄的鄉鎮市區 {T["districts_with_events"]}/368；可定位到路段 {T["located_road"]:,} 筆',
       '- 「0 筆」代表**目前資料庫尚未收錄**，不代表該區從未發生事故。\n', '## 全國共同缺口'] + [f'- {g}' for g in C['common_gaps']] + ['\n## 各縣市',
       '| 縣市 | 鄉鎮市區 | 有紀錄的鄉鎮市區 | 事件（全縣市） | 其中定位到鄉鎮市區 | 只到縣市 | A | B | C | 官方 | 新聞 | 司法 | 可定位路段 | 年份範圍 | 待補 |', '|' + '---|' * 15]
BC = {c['name']: c for c in A['by_city']}
for cn in ORDER:
    L = byc.get(cn, []); ev = sum(r['events'] for r in L); ver = sum(r['verified'] for r in L)
    road = sum(round((r['road_located_share'] or 0) * r['events']) for r in L)
    ys = [r['earliest_year'] for r in L if r['earliest_year']] + [r['latest_year'] for r in L if r['latest_year']]
    gap = '新聞逐案查證' + ('；全縣尚無紀錄' if not ev else '')
    b = BC[cn]; ys = [y for y in (b.get('earliest'), b.get('latest')) if y]
    out.append(f'| {cn} | {len(L)} | {sum(1 for r in L if r["events"])} | {b["total"]} | {ev} | {b["total"] - ev} | {b["A"]} | {b["B"]} | {b["C"]} | {b["official"]} | {b["news"]} | 0 | {b["road"]} | {(str(ys[0])[:4] + "–" + str(ys[-1])[:4]) if ys else "—"} | {gap} |')
out += ['\n## 368 鄉鎮市區明細', '| 代碼 | 縣市 | 鄉鎮市區 | 事件 | 已查證 | 官方 | 新聞 | 年份 | 路段定位比例 |', '|' + '---|' * 9]
for cn in ORDER:
    for r in sorted(byc.get(cn, []), key=lambda r: r['district_code']):
        yr = f'{r["earliest_year"]}–{r["latest_year"]}' if r['earliest_year'] else '—'
        out.append(f'| {r["district_code"]} | {cn} | {r["district"]} | {r["events"]} | {r["verified"]} | {r["official"]} | {r["news"]} | {yr} | {"—" if not r["events"] else f"{(r["road_located_share"] or 0) * 100:.0f}%"} |')
(R / 'docs/DATA_COVERAGE.md').write_text('\n'.join(out) + '\n', encoding='utf-8')

sql = (R / 'migrations/0001_riskmap_init.sql').read_text()
tabs = re.findall(r'CREATE TABLE (\w+)', sql)
PURPOSE = {'administrative_areas': '22 縣市＋368 鄉鎮市區代碼（內政部國土測繪中心 TOWNCODE）', 'source_registry': '資料來源登錄（授權、頻率、限制、狀態）',
           'events': '事件主表（公開欄位＋審核狀態；CHECK 限制等級、精度、類型）', 'event_sources': '事件來源（媒體、官方、URL、取得日期、獨立性鍵）',
           'event_locations': '**內部**定位資料（路段／地標）；不含門牌樓層，不對外 API', 'event_reviews': '審核紀錄（誰、何時、結論、理由）',
           'event_versions': '事件每次修改的快照（可回溯）', 'event_merge_candidates': '疑似重複配對（待人工確認）', 'source_fetch_runs': '每次抓取的執行紀錄、筆數、錯誤',
           'ingestion_jobs': '回填工作佇列（來源×縣市×年份、檢查點、重試）', 'coverage_statistics': '各區涵蓋率快照', 'public_aggregates': '已核准的公開聚合 JSON（版本化）',
           'correction_requests': '民眾更正／下架申請', 'user_submissions': '民眾通報（一律進審核，不自動公開）', 'newsletter_subscribers': '電子報訂閱（雙重確認、退訂權杖、同意時間）',
           'audit_logs': '後台操作稽核（角色：admin／editor／reviewer／system）'}
out = ['# DATABASE_SCHEMA\n', 'Cloudflare D1（SQLite）。遷移檔：`riskmap/migrations/0001_riskmap_init.sql`，已在本機 SQLite 載入並通過 `tests/test_pipeline.py` 約束測試。**尚未在 Cloudflare 建立資料庫**（需業主授權，見 BLOCKERS）。\n',
       f'共 {len(tabs)} 張表：\n', '| 表 | 用途 |', '|---|---|'] + [f'| `{t}` | {PURPOSE.get(t, "")} |' for t in tabs] + [
       '\n## 設計重點', '- `events.verification_level` 只允許 A／B／C／D；`publication_status` 為 draft／review／published／withdrawn，公開 API 只讀 `published` 且等級 A–C。',
       '- C 級公開時 `location_precision` 必須是 city（由發布程式與測試強制）。', '- 不設姓名、家屬、門牌、樓層、戶別、座標欄位；`event_locations` 只到路段／地標並標記為內部。',
       '- `event_versions` 與 `audit_logs` 提供可追溯性；更正與下架經 `correction_requests` 處理。', '- `newsletter_subscribers` 需 `consent_at`、`confirmed_at` 與 `unsubscribe_token`，未確認前不寄送。',
       '\n## 完整 DDL\n', '```sql', sql.strip(), '```']
(R / 'docs/DATABASE_SCHEMA.md').write_text('\n'.join(out) + '\n', encoding='utf-8')
print('ok')
