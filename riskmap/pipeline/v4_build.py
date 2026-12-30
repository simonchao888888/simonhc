"""V4 資料管線（預覽版）：python3 -m pipeline.v4_build [輸出資料夾] [--registry address|road]
與 pipeline.run build 相同的步驟（raw → 標準事件 → 查證 → 去重 → 隱私檢查 → 統計 → 公開資料），差別：
  1. 實價登錄揭露改用「同門牌＋同移轉層次＝同一戶別」分組；門牌相同但樓層不同的交易各自成一筆，互相標示為相關紀錄。
     分組紀錄寫到 data/v4/registry_merge_log.json；人工決定在 data/registry_merge_decisions.json（可撤銷）。
  2. 另外輸出 v4.json（紀錄類型分開統計、事故年份未知、交易年份、更正、執行紀錄、司法研究統計）與 judicial.json，
     並把這兩個檔案納入 manifest 的資料版本（所有頁面讀同一個版本）。
  3. 不寫入正式站使用的 data/merge_log.json、review_queue.json、coverage_report.json（正式站仍由 pipeline.run build 產生）。
  4. --registry road（V8）：實價登錄揭露只公開到路段，不輸出門牌、樓層、總價與登錄編號（規則見 registry_public.py）；
     更正與作業紀錄也只公開改了哪些欄位與數字（log_public.py），查證筆記裡涉及當事人的內容不輸出。
     預設 address 維持原本的門牌顯示，正式站 V7 不受影響。
預設輸出：public/risk-map-preview/data（預覽網址 https://simonhc.com/risk-map-preview/）。"""
import sys, pathlib, datetime, collections, hashlib, json
from .common import DATA, ROOT, load, dump, now_iso, TZ
from . import administrative_areas as AA, fire_data_import, news_ingestion, source_verifier, event_deduplicator as DD
from . import registry_import, registry_public, log_public, evidence, privacy_filter, statistics_builder, public_data_publisher, source_registry
PREVIEW_OUT = ROOT.parent / 'public' / 'risk-map-preview' / 'data'
V4_DIR = DATA / 'v4'
KPI_NOTES = {
    'records': '事故紀錄＋實價登錄揭露紀錄的筆數；兩者單位不同（一筆事故、一個戶別的交易揭露），可以相加成「已收錄紀錄」，但不等於事故數，更不等於凶宅數。',
    'incidents': '官方（消防署）與新聞查證的事故紀錄；官方與新聞重複者已合併，不重複計算。',
    'residential': '來源明確記載發生在住宅內的事故與交易揭露；是「全部已收錄紀錄」的子集合，不能再與其他項目相加。',
    'registry': '實價登錄備註曾揭露非自然死亡的戶別；同一戶別多次交易只算一筆。多半沒有事故日期與原因，是申報人填寫的備註，不是政府認證的凶宅。',
    'unknown_use': '來源沒有記載建物用途的紀錄（主要是消防署 2013–2024 火災資料）；是「全部已收錄紀錄」的子集合。',
    'judicial': '司法研究收錄的裁判件數；裁判不是事故，同一事故可能有多件裁判，不與事故紀錄相加。',
}

def build_v4(out=PREVIEW_OUT, registry_precision='address'):
    out = pathlib.Path(out); road = registry_precision == 'road'
    today = datetime.datetime.now(TZ).date().isoformat()
    counties, towns = AA.build()
    official = fire_data_import.apply_corrections(fire_data_import.to_events(load(DATA / 'raw/nfa_official_rows.json'), towns), load(DATA / 'official_corrections.json'))
    news = news_ingestion.to_events(load(DATA / 'raw/news_hsinchu.json'), towns) + news_ingestion.to_events(load(DATA / 'raw/news_national.json'), towns)
    lvr = load(DATA / 'raw/lvr_disclosures.json')
    decisions = load(DATA / 'registry_merge_decisions.json')
    registry = registry_import.to_events(lvr, towns, by_unit=True, decisions=decisions)
    by_serial = {}
    if road:
        serials = {e['event_id']: [r['serial'] for r in e['registry']] for e in registry}
        registry = [registry_public.minimise(e) for e in registry]; by_serial = {s: e for e in registry for s in serials[e['event_id']]}
    for e in official + news + registry: source_verifier.verify(e)
    withdrawn = load(DATA / 'withdrawn.json')
    pairs, merge_log, merge_pending = DD.resolve(news, official, load(DATA / 'merge_decisions.json'))
    merged_news = {n['event_id'] for n, _ in pairs}; merged = {o['event_id']: DD.merge(n, o) for n, o in pairs}
    events = [merged.get(o['event_id'], o) for o in official] + [n for n in news if n['event_id'] not in merged_news] + registry
    for e in events:
        if e['event_id'] in withdrawn: e['publication_status'] = 'withdrawn'; e['withdraw_reason'] = withdrawn[e['event_id']]['reason']
        e['view'] = evidence.view_of(e); e['evidence'] = evidence.dimensions(e)
        e['city_code'] = counties[e['city_name']]['code']
        e['record_kind'] = 'disclosure' if e['source_type'] == 'registry' else 'incident'
    ids = collections.Counter(e['event_id'] for e in events); assert all(v == 1 for v in ids.values()), 'event_id 重複'
    published = [e for e in events if not privacy_filter.check_event(e)]
    if road: published = [dict(log_public.news_titles(e), caveat=log_public.caveat(e['caveat'])) for e in published]
    stats = statistics_builder.build(published, counties, towns, today)
    cov = statistics_builder.coverage(stats, today)
    public_data_publisher.PUBLIC_FIELDS = public_data_publisher.PUBLIC_FIELDS + ['record_kind']
    manifest = public_data_publisher.publish(out, published, stats, dict(counties=counties, towns=towns), source_registry.SOURCES, cov, now_iso())

    # ---------- V4 附加資料 ----------
    jud = load(DATA / 'raw/judicial_cases.json')
    corr = load(DATA / 'corrections_log.json')['corrections']
    runs = load(DATA / 'ops_runs.json')['runs']
    if road: corr = log_public.corrections(corr, published, withdrawn); runs = log_public.runs(runs)
    rlog = registry_import.merge_log(lvr, decisions)
    pub_log = registry_public.minimise_log(rlog, by_serial) if road else rlog
    V4_DIR.mkdir(exist_ok=True); dump(V4_DIR / 'registry_merge_log.json', dict(generated_at=now_iso(), groups=rlog))
    inc = [e for e in published if e['record_kind'] == 'incident']; dis = [e for e in published if e['record_kind'] == 'disclosure']
    tx = [x for e in dis for x in (e.get('registry') or [])]
    y_inc = collections.Counter(e['year'] for e in inc if e['year'])
    scope = lambda y: 'official_complete' if 2013 <= y <= 2024 else ('official_partial' if y >= 2025 else 'news_only')
    by_trade_year = collections.Counter(x['trade_date'][:4] for x in tx if x.get('trade_date'))
    lab = collections.Counter(x['wording'] for x in tx); kind = collections.Counter(x['kind'] for x in tx)
    dis_city = collections.Counter(e['city_name'] for e in dis)
    inc_type = collections.Counter(e['event_type'] for e in inc)
    jtopics = collections.Counter(t for c in jud['cases'] for t in c['topics'])
    corr_month = collections.Counter(c['date'][:7] for c in corr)
    added_month = collections.Counter()
    for r in runs:
        if r.get('added'): added_month[r['date'][:7]] += r['added']
    ok_runs = sum(1 for r in runs if r['status'] == 'success')
    v4 = dict(   # 不放產生時間：同樣的資料要得到同樣的資料版本
        kpi=dict(records=len(published), incidents=len(inc), residential=stats['totals']['view_residential'], registry_units=len(dis), registry_transactions=len(tx),
                 unknown_use=stats['totals']['view_unknown_use'], non_residential=stats['totals']['view_non_residential'], judicial_cases=len(jud['cases']),
                 merged_pairs=len(pairs), registry_groups=sum(1 for g in rlog if g['status'] != 'split_v4'), registry_split=sum(1 for g in rlog if g['status'] == 'split_v4'),
                 data_as_of=manifest['data_as_of']),
        kpi_notes=KPI_NOTES,
        incident_by_year=[dict(year=y, count=y_inc[y], scope=scope(y)) for y in sorted(y_inc)],
        incident_year_unknown=sum(1 for e in inc if not e['year']),
        disclosure_year_unknown=len(dis),
        incident_by_type=dict(inc_type.most_common()),
        disclosure_by_trade_year=dict(sorted(by_trade_year.items())), disclosure_by_wording=dict(lab), disclosure_by_kind=dict(kind),
        disclosure_by_city=dict(dis_city.most_common()),
        registry_merge_log=pub_log,
        judicial_by_topic=dict(jtopics.most_common()),
        corrections=corr, corrections_by_month=dict(sorted(corr_month.items())),
        added_by_month=dict(sorted(added_month.items())),
        runs=runs, runs_success=ok_runs, runs_total=len(runs),
    )
    extra = {'v4.json': v4, 'judicial.json': dict(meta=jud['meta'], cases=jud['cases'])}
    for name, obj in extra.items():
        txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
        manifest['files'][name] = hashlib.sha256(txt.encode()).hexdigest()[:10]
        (out / name).write_text(txt, encoding='utf-8')
    manifest['version'] = hashlib.sha256(''.join(sorted(manifest['files'].values())).encode()).hexdigest()[:12]
    manifest['edition'] = 'v4'
    if road: manifest['registry_precision'] = 'road'
    dump(out / 'manifest.json', manifest)
    report = dict(generated_at=now_iso(), version=manifest['version'], published=len(published), incidents=len(inc), disclosures=len(dis), transactions=len(tx),
                  judicial=len(jud['cases']), merged_pairs=len(pairs), merge_pending=len(merge_pending), registry_groups=rlog)
    dump(V4_DIR / 'build_report.json', report)
    return report

if __name__ == '__main__':
    a = sys.argv[1:]; prec = 'address'
    if '--registry' in a: i = a.index('--registry'); prec = a[i + 1]; del a[i:i + 2]
    assert prec in ('address', 'road'), '--registry 只能是 address 或 road'
    r = build_v4(a[0] if a else PREVIEW_OUT, prec)
    print({k: v for k, v in r.items() if k != 'registry_groups'})
