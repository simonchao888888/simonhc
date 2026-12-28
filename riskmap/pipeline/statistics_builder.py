"""從「已核准公開」的事件計算所有統計。全站 KPI、地圖、圖表都用這一份，口徑一致；合併後的事件只算一次。"""
import collections
COMPLETE = range(2013, 2025)   # 消防署火災開放資料完整年度
def year_scope(y):
    if y is None: return 'unknown'
    if y in COMPLETE: return 'official_complete'
    if y >= 2025: return 'official_partial'
    return 'news_only'
def build(events, counties, towns, today):
    C = collections.Counter
    by_city = {}
    for c in counties.values():
        by_city[c['name']] = dict(code=c['code'], slug=c['slug'], name=c['name'], total=0, A=0, B=0, C=0, official=0, news=0, registry=0, judicial=0,
            deaths=0, road=0, district=0, city_only=0, years=C(), types=C(), relevance=C(), earliest=None, latest=None)
    by_town = {t['code']: dict(code=t['code'], name=t['name'], city=t['city'], total=0, A=0, B=0, C=0, official=0, news=0, registry=0, road=0, earliest=None, latest=None) for t in towns.values()}
    years, types, ver, prec, rel, cause, src, ym, created = C(), C(), C(), C(), C(), C(), C(), collections.defaultdict(C), C()
    for e in events:
        b = by_city[e['city_name']]
        b['total'] += 1; b[e['verification_level']] += 1
        if 'official' in e['source_type']: b['official'] += 1
        if 'news' in e['source_type']: b['news'] += 1
        b['deaths'] += (e['deaths'] or 0) if 'official' in e['source_type'] else 0   # 統計欄位只算官方登記的死亡人數
        b[{'address':'road','road':'road','landmark':'road','district':'district','city':'city_only'}[e['location_precision']]] += 1
        if e['source_type'] == 'registry': b['registry'] += 1
        if e['year']:
            b['years'][e['year']] += 1
            b['earliest'] = min(filter(None, [b['earliest'], e['year']])); b['latest'] = max(filter(None, [b['latest'], e['year']]))
        b['types'][e['event_type']] += 1; b['relevance'][e['residential_relevance']] += 1
        if e['district_code']:
            t = by_town[e['district_code']]; t['total'] += 1; t[e['verification_level']] += 1
            if 'official' in e['source_type']: t['official'] += 1
            if 'news' in e['source_type']: t['news'] += 1
            if e['location_precision'] in ('address','road','landmark'): t['road'] += 1
            if e['source_type'] == 'registry': t['registry'] += 1
            if e['year']:
                t['earliest'] = min(filter(None, [t['earliest'], e['year']])); t['latest'] = max(filter(None, [t['latest'], e['year']]))
        years[e['year']] += 1; types[e['event_type']] += 1; ver[e['verification_level']] += 1; prec[e['location_precision']] += 1
        rel[e['residential_relevance']] += 1; src[e['source_type']] += 1; created[(e['created_at'] or '')[:7]] += 1
        if e.get('cause') and 'official' in e['source_type'] and e['event_type'] == 'fire' and not e['event_id'].startswith('nfan'): cause[e['cause']] += 1
        if e['year']: ym[e['year']][e['city_name']] += 1
    for b in by_city.values():
        b['years'] = dict(sorted(b['years'].items())); b['types'] = dict(b['types']); b['relevance'] = dict(b['relevance'])
    month = today[:7]
    totals = dict(events=len(events), verified=ver['A'] + ver['B'], A=ver['A'], B=ver['B'], C=ver['C'],
        official=sum(1 for e in events if 'official' in e['source_type']), news=sum(1 for e in events if 'news' in e['source_type']), registry=src['registry'], judicial=0,
        deaths_official=sum(e['deaths'] or 0 for e in events if 'official' in e['source_type']),
        counties_with_events=sum(1 for b in by_city.values() if b['total']), counties=len(by_city),
        districts_with_events=sum(1 for t in by_town.values() if t['total']), districts=len(by_town),
        located_road=prec['road'] + prec['landmark'] + prec['address'], located_address=prec['address'], new_this_month=created.get(month, 0), month=month,
        merged=sum(1 for e in events if e.get('merged_from')),
        view_residential=sum(1 for e in events if e.get('view') == 'residential'), view_unknown_use=sum(1 for e in events if e.get('view') == 'unknown_use'),
        view_non_residential=sum(1 for e in events if e.get('view') == 'non_residential'), judicial_cases=0)
    year_rows = [dict(year=y, count=years[y], scope=year_scope(y)) for y in sorted(k for k in years if k)]
    return dict(totals=totals, by_city=list(by_city.values()), by_town=list(by_town.values()), by_year=year_rows,
        by_view=dict(C(e.get('view') for e in events)), by_view_city={n: dict(C(e.get('view') for e in events if e['city_name'] == n)) for n in by_city},
        by_evidence={k: dict(C(e['evidence'][k]['value'] for e in events)) for k in ('fact','independence','date','location','residential','cause','judicial')} if events and 'evidence' in events[0] else {},
        by_verified_month=dict(sorted(C((e.get('last_verified_at') or '')[:7] for e in events).items())),
        by_news_pub_year=dict(sorted(C(str(x['date'])[:4] for e in events for x in e['sources'] if x['kind'] == 'news' and x.get('date') and str(x['date'])[:4].isdigit()).items())),
        by_type=dict(types), by_verification=dict(ver), by_precision=dict(prec), by_relevance=dict(rel), by_source=dict(src),
        by_cause=dict(cause.most_common()), by_created_month=dict(sorted(created.items())),
        year_city={str(y): dict(v) for y, v in sorted(ym.items())})
COMMON_GAPS = ['1990–2012 尚無可合法批次取得的官方事故資料', '2013 年官方資料無街路段', '2025 年起僅有消防署重大事件公告（不完整年度）',
               '司法資料尚未蒐集', '非火災命案僅逐案新聞查證']
def coverage(stats, today):
    rows = []
    for t in stats['by_town']:
        rows.append(dict(district_code=t['code'], city=t['city'], district=t['name'], events=t['total'], verified=t['A'] + t['B'],
            official=t['official'], news=t['news'], judicial=0, earliest_year=t['earliest'], latest_year=t['latest'],
            road_located_share=round(t['road'] / t['total'], 2) if t['total'] else None, unverified=t['C']))
    return dict(generated=today, last_collected='2026-12-09', common_gaps=COMMON_GAPS,
                source_status=dict(lvr_registry='已匯入 101S3–115S3 備註揭露', nfa_fire_opendata='已匯入 2013–2024', nfa_notices='已匯入 2018-01～2026-12-03', news='部分縣市', judicial='未啟用'),
                rows=rows)
