"""資料管線入口。
  python3 -m pipeline.run build                 # 離線：raw → 標準事件 → 查證 → 去重 → 隱私檢查 → 統計 → 公開資料
  python3 -m pipeline.run save-notices          # Mac mini：手動執行一次，歷年公告標題存到桌面 nfa_notices.json
  python3 -m pipeline.run fetch-notices [頁數]   # Mac mini：抓消防署災情訊息新公告 → 審核佇列（不自動公開）
"""
import sys, pathlib, datetime, collections
from .common import DATA, ROOT, load, dump, now_iso, TZ
from . import administrative_areas as AA, fire_data_import, news_ingestion, source_verifier, event_deduplicator as DD
from . import registry_import
from . import evidence, privacy_filter, review_queue, statistics_builder, public_data_publisher, source_registry, judicial_ingestion
PUBLIC_OUT = ROOT.parent / 'public' / 'risk-map' / 'data'
def build(out=PUBLIC_OUT):
    today = datetime.datetime.now(TZ).date().isoformat()
    counties, towns = AA.build()
    official = fire_data_import.apply_corrections(fire_data_import.to_events(load(DATA / 'raw/nfa_official_rows.json'), towns), load(DATA / 'official_corrections.json'))
    news = news_ingestion.to_events(load(DATA / 'raw/news_hsinchu.json'), towns) + news_ingestion.to_events(load(DATA / 'raw/news_national.json'), towns)
    registry = registry_import.to_events(load(DATA / 'raw/lvr_disclosures.json'), towns)
    notes = {}
    for e in official + news + registry:
        n = source_verifier.verify(e)
        if n: notes[e['event_id']] = n
    withdrawn = load(DATA / 'withdrawn.json')
    decisions = load(DATA / 'merge_decisions.json')
    pairs, merge_log, merge_pending = DD.resolve(news, official, decisions)
    dump(DATA / 'merge_log.json', merge_log); dump(DATA / 'merge_candidates_pending.json', merge_pending)
    merged_news = {n['event_id'] for n, _ in pairs}; merged = {o['event_id']: DD.merge(n, o) for n, o in pairs}
    events = [merged.get(o['event_id'], o) for o in official] + [n for n in news if n['event_id'] not in merged_news] + registry
    for e in events:
        if e['event_id'] in withdrawn: e['publication_status'] = 'withdrawn'; e['withdraw_reason'] = withdrawn[e['event_id']]['reason']
        e['view'] = evidence.view_of(e); e['evidence'] = evidence.dimensions(e)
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
        inputs=dict(official_rows=len(official), news_items=len(news), registry_events=len(registry)), merged_pairs=[[o['event_id'], n['event_id']] for n, o in pairs], merge_pending=len(merge_pending), withdrawn=sorted(withdrawn),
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
    down = []
    def handler(job):
        if down: raise RuntimeError('略過：本次第一頁就連線失敗')
        try: html = SC.http_get(SC.NOTICE_LIST.format(job['year'])).decode('utf-8', 'replace')
        except Exception: down.append(1); raise
        items = SC.parse_notice_list(html)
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
    added = [c for c in cand if c['row'][8] not in known]
    dump(q, old)
    st = [r['status'] for r in res]
    errs = [r.get('error') for r in res if r.get('error')]
    parsed = sum(r.get('items') or 0 for r in res)
    ok = bool(st) and all(x == 'ok' for x in st) and parsed > 0
    dump(DATA / 'state/last_fetch.json', dict(at=now_iso(), new_candidates=len(added), queue_total=len(old), jobs=st,
                                              parsed_items=parsed, ok=ok, error=(errs[0] if errs else ('頁面格式可能改變：讀到 0 則公告' if not ok else None))))
    write_review_txt(old)
    print(f'新候選 {len(added)} 筆，全部進審核佇列（不自動公開）；佇列共 {len(old)} 筆；讀到 {parsed} 則公告；任務結果：', st)
    if errs: print('抓取錯誤：', errs[0])
    return len(added)
def save_notices(pages=900, out=None):
    """手動執行一次：把消防署災情訊息的歷年公告標題存成一個檔案，用來比對「缺建物用途」的火警。只讀公開列表頁，每頁間隔 0.5 秒以上。"""
    from . import source_connector as SC
    out = pathlib.Path(out) if out else pathlib.Path.home() / 'Desktop/nfa_notices.json'
    rows, err = {}, None
    for p in range(1, pages + 1):
        try: items = SC.parse_notice_list(SC.http_get(SC.NOTICE_LIST.format(p)).decode('utf-8', 'replace'))
        except Exception as e: err = f'第 {p} 頁讀取失敗：{e}'; break
        fresh = [n for n in items if n['id'] not in rows]
        if not fresh: break                      # 沒有新內容＝已經到最後一頁
        rows.update({n['id']: n for n in fresh})
        if p % 50 == 0: print(f'已讀 {p} 頁、{len(rows)} 則（到 {fresh[-1]["published"]}）', flush=True)
    dump(out, sorted(rows.values(), key=lambda n: n['id']))
    print(f'完成：{len(rows)} 則公告存到 {out}' + (f'；中途停止：{err}' if err else ''))
    return len(rows)
def write_review_txt(queue):
    """給人看的待審清單（每次重寫）。審核後請在 JSON 加上 "status": "published" 或 "rejected"，不要刪除，避免下次又出現。"""
    from .fire_data_import import NOTICE as url
    pend = [c for c in queue if c.get('status') not in ('published', 'rejected')]
    lines = [f'凶宅研究所｜待審核候選事件（{now_iso()[:16]}）', f'待審 {len(pend)} 筆；這些事件尚未公開，需人工確認後才會上網站。', '']
    for c in pend:
        r = c['row']
        lines += [f"- {c['published']}｜{r[1]}{r[2]}{r[3]}｜{r[5]}｜死亡 {r[6] or '待確認'}{'｜需特別確認' if c.get('needs_review') else ''}", f"  {c['title']}", f'  {url.format(r[8])}', '']
    (DATA.parent / '待審核清單.txt').write_text('\n'.join(lines), encoding='utf-8')
def check_opendata():
    """檢查消防署火災開放資料是否出了新年度檔案（目前已匯入 2013–2024）。"""
    import re
    from . import source_connector as SC
    res = SC.opendata_resources()
    names = sorted({(d or u or '').strip() for d, u in res})
    def newer(n):
        ys = [int(y) for y in re.findall(r'(?<!\d)(\d{3,4})(?!\d)', n)]
        return any(114 <= y <= 200 or 2025 <= y <= 2100 for y in ys)
    st = DATA / 'state/opendata_seen.json'
    old = set(load(st)) if st.exists() else set()
    fresh = [n for n in names if n not in old and newer(n)]
    dump(st, sorted(old | set(names)))
    dump(DATA / 'state/last_opendata.json', dict(at=now_iso(), files=len(names), new_year_files=fresh))
    print(f'消防署火災開放資料：共 {len(names)} 個檔案；' + (f'發現新年度檔案 {len(fresh)} 個：' + '、'.join(fresh) if fresh else '沒有新年度檔案'))
    return fresh
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'build':
        r = build(); print({k: r[k] for k in ('published', 'review_queue', 'merged_pairs', 'verification_changes')}); print(r['totals'])
    elif cmd == 'save-notices': save_notices(int(sys.argv[2]) if len(sys.argv) > 2 else 900)
    elif cmd == 'fetch-notices': fetch_notices(int(sys.argv[2]) if len(sys.argv) > 2 else 5)
    elif cmd == 'check-opendata': check_opendata()
    else: sys.exit(f'未知指令：{cmd}（可用：build、fetch-notices、save-notices、check-opendata）')
