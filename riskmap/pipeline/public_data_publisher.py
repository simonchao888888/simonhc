"""把已核准、通過隱私檢查的資料寫到網站的 data/ 資料夾：版本化 manifest、預先聚合統計、縣市分片、搜尋索引。"""
import hashlib, json
from .common import dump
PUBLIC_FIELDS = ['event_id','event_type','event_date','date_precision','year','city_code','city_name','district_code','district_name',
 'public_location_label','location_precision','building_use','space_type','residential_relevance','cause','deaths','verification_level',
 'source_type','source_label','public_summary','caveat','legal_status','publication_status','sources','related_ids','tags',
 'created_at','updated_at','last_verified_at','view','evidence','merged_from','registry','community']
EV_DIMS = ('fact','independence','date','location','residential','cause','judicial')   # index.json 的 ev 欄：七個維度各一碼 c/p/u/n
INDEX_COLUMNS = ['id','year','date','slug','district_code','label','type','level','relevance','deaths','source_type','cause','related','summary','caveat','date_precision','location_precision','city','district','building','space','n_sources','view','ev']
def publish(out, events, stats, areas, sources, cov, generated_at):
    by_slug = {}
    for e in events:
        pub = {k: e.get(k) for k in PUBLIC_FIELDS}
        by_slug.setdefault(areas['counties'][e['city_name']]['slug'], []).append(pub)
    files = {}
    for slug, evs in by_slug.items():
        evs.sort(key=lambda x: (x['event_date'] or ''), reverse=True)
        files[f'events/{slug}.json'] = evs
    files['index.json'] = dict(columns=INDEX_COLUMNS, rows=[[e['event_id'], e['year'], e['event_date'], areas['counties'][e['city_name']]['slug'], e['district_code'],
        e['public_location_label'], e['event_type'], e['verification_level'], e['residential_relevance'], e['deaths'], e['source_type'],
        e.get('cause'), e['related_ids'], e['public_summary'], e['caveat'], e['date_precision'], e['location_precision'], e['city_name'],
        e['district_name'], e['building_use'], e['space_type'], len(e['sources']), e['view'],
        ''.join(e['evidence'][k]['value'][0] for k in EV_DIMS)] for e in sorted(events, key=lambda x: x['event_date'] or '', reverse=True)])
    files['aggregates.json'] = stats
    files['areas.json'] = dict(counties=[{k: v for k, v in c.items() if k != 'towns'} | dict(towns=c['towns']) for c in areas['counties'].values()],
                               towns=list(areas['towns'].values()))
    files['sources.json'] = sources
    files['coverage.json'] = cov
    versions = {}
    for name, obj in files.items():
        txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
        versions[name] = hashlib.sha256(txt.encode()).hexdigest()[:10]
        (out / name).parent.mkdir(parents=True, exist_ok=True); (out / name).write_text(txt, encoding='utf-8')
    manifest = dict(version=hashlib.sha256(''.join(sorted(versions.values())).encode()).hexdigest()[:12], generated_at=generated_at,
                    data_as_of=max(e['last_verified_at'] for e in events), files=versions, totals=stats['totals'])
    dump(out / 'manifest.json', manifest)
    return manifest
