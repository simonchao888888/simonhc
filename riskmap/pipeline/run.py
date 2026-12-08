"""資料管線入口。
  python3 -m pipeline.run build                 # 離線：raw → 標準事件 → 查證 → 去重 → 隱私檢查 → 統計 → 公開資料
  python3 -m pipeline.run fetch-notices [頁數]   # Mac mini：抓消防署災情訊息新公告 → 審核佇列（不自動公開）
"""
import sys, pathlib, datetime, collections
from .common import DATA, ROOT, load, dump, now_iso, TZ
from . import administrative_areas as AA, fire_data_import, news_ingestion, source_verifier, event_deduplicator as DD
from . import privacy_filter, review_queue, statistics_builder, public_data_publisher, source_registry, judicial_ingestion
PUBLIC_OUT = ROOT.parent / 'public' / 'risk-map' / 'data'
def build(out=PUBLIC_OUT):
    today = datetime.datetime.now(TZ).date().isoformat()
    counties, towns = AA.build()
    official = fire_data_import.to_events(load(DATA / 'raw/nfa_official_rows.json'), towns)
    news = news_ingestion.to_events(load(DATA / 'raw/news_hsinchu.json'), towns) + news_ingestion.to_events(load(DATA / 'raw/news_national.json'), towns)
    notes = {}
    for e in official + news:
        n = source_verifier.verify(e)
        if n: notes[e['event_id']] = n
    pairs = DD.find_merges(news, official)
    merged_news = {n['event_id'] for n, _ in pairs}; merged = {o['event_id']: DD.merge(n, o) for n, o in pairs}
    events = [merged.get(o['event_id'], o) for o in official] + [n for n in news if n['event_id'] not in merged_news]
    for e in events: e['city_code'] = counties[e['city_name']]['code']
    ids = collections.Counter(e['event_id'] for e in events); assert all(v == 1 for v in ids.values()), 'event_id 重複'
    queue, published, perr = [], [], []
    for e in events:
        errs = privacy_filter.check_event(e)
        if errs: queue.append(dict(event=e, reasons=errs)); perr += errs
        else: published.append(e)
    review_queue.write(queue)
    stats = statistics_builder.build(published, counties, towns, today)
    cov = statistics_builder.coverage(stats, today)
    sources = source_registry.SOURCES
    manifest = public_data_publisher.publish(pathlib.Path(out), published, stats, dict(counties=counties, towns=towns), sources, cov, now_iso())
    report = dict(generated_at=now_iso(), data_as_of=manifest['data_as_of'], version=manifest['version'],
        inputs=dict(official_rows=len(official), news_items=len(news)), merged_pairs=[[o['event_id'], n['event_id']] for n, o in pairs],
        verification_changes=notes, published=len(published), review_queue=len(queue), review_reasons=perr[:50],
        counties_processed=sorted({e['city_name'] for e in published}), years=sorted({e['year'] for e in published if e['year']}),
        sources=[dict(id=s['id'], status=s['status'], last_success=s['last_success']) for s in sources],
        judicial=judicial_ingestion.STATUS,
        unfinished=['1990–2012 年：沒有可合法批次取得的官方事故資料，新聞逐案回溯中', '2025–2026：等待消防署開放資料年度更新',
                    '非火災命案：全國無路段層級公開資料，只能逐案查證', '司法資料：待授權確認'],
        totals=stats['totals'])
    dump(DATA / 'coverage_report.json', report)
    return report
def fetch_notices(pages=5):
    from . import source_connector as SC, historical_backfill as HB
    seen = {r[8] for r in load(DATA / 'raw/nfa_official_rows.json') if len(r) > 8}
    cand = []
    def handler(job):
        items = SC.parse_notice_list(SC.http_get(SC.NOTICE_LIST.format(job['year'])).decode('utf-8', 'replace'))
        for n in items:
            if n['id'] in seen: continue
            r = SC.notice_to_row(n)
            if r: cand.append(dict(row=r[0], needs_review=r[1], title=n['title'], published=n['published']))
        return len(items)
    jobs = [dict(job_id=f'nfa_notices:page:{p}:{datetime.date.today()}', source='nfa_notices', city='全國', year=p) for p in range(1, pages + 1)]
    res = HB.run_jobs(jobs, handler)
    q = DATA / 'review_queue_candidates.json'
    old = load(q) if q.exists() else []
    known = {c['row'][8] for c in old}
    old += [c for c in cand if c['row'][8] not in known]
    dump(q, old)
    print(f'新候選 {len(cand)} 筆，全部進審核佇列（不自動公開）；任務結果：', [r['status'] for r in res])
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'build':
        r = build(); print({k: r[k] for k in ('published', 'review_queue', 'merged_pairs', 'verification_changes')}); print(r['totals'])
    elif cmd == 'fetch-notices': fetch_notices(int(sys.argv[2]) if len(sys.argv) > 2 else 5)
