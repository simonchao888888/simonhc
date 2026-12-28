"""新聞查證事件 → 標準事件。新聞來源只收已人工查證的 JSON（data/raw/news_*.json），
新的新聞候選先進 review_queue，人工確認兩個以上獨立來源後才會有 B 級。"""
import re
from . import location_normalizer as LN, event_classifier as EC
def date_info(d):
    d = str(d)
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)$', d)
    if m: return d, 'day', int(m[1])
    m = re.match(r'(\d{4})-(\d\d)', d)
    if m: return f'{m[1]}-{m[2]}', 'month', int(m[1])
    m = re.search(r'(19|20)\d\d', d)
    if m: return m[0], 'year', int(m[0])
    return None, 'unknown', None
def to_events(items, towns, default_city='新竹市', collected='2026-12-04'):
    out = []
    for e in items:
        city = LN.tw(e.get('city') or default_city)
        lvl = 'B' if e['ver'].startswith('B') else 'C'
        dist_raw = re.sub(r'（.*', '', e.get('dist') or '')
        rec = LN.district(city, dist_raw, towns) if dist_raw else None
        inferred = bool(re.search(r'推定|待確認', e.get('dist') or ''))
        date, dp, y = date_info(e['date'])
        et = EC.news_type(e)
        chk = e.get('checked') or collected   # 這筆實際查證的日期
        b, s = EC.building_from_text(e.get('kind'))
        if b == 'unknown': b, s = EC.building_from_text(e.get('summary'))
        rel = EC.relevance(b, s)
        # 業主 2026-12-11：新聞只寫到路段或社區名稱，就照報導寫的路段／社區標示（單一來源也一樣，另加註記）
        if e.get('lvl') not in ('路段', '地標') or not e.get('addr'):
            prec, rd = ('district', None) if rec else ('city', None)
            lab = city + (rec['name'] if rec else '')
        else:
            prec = 'landmark' if e.get('lvl') == '地標' else 'road'
            lab = e['addr']; rd = re.sub(r'^' + city + r'(東區|北區|香山區|[^區鄉鎮市]{1,3}[區鄉鎮市])?', '', lab)
            # 行政區名稱本身含「鎮、鄉、市、區」（例如前鎮區、平鎮區、新市區）時，上面的通用規則會切錯，已知行政區就直接去掉「縣市＋行政區」
            if rec and lab.startswith(city + rec['name']): rd = lab[len(city + rec['name']):]
            rd = re.sub(r'^(西區或東區|信義區或大安區)', '', rd)
            lab = city + (rec['name'] if rec else '') + rd
        cav = []
        if e.get('warn'): cav.append(e['warn'])
        # 單一來源不顯示路段時，原因可能是報導沒寫、也可能是資料庫限制（C 級不得公開路段），用中性措辭避免誤寫成「報導未寫」
        if lvl == 'C': cav.append('只有單一新聞來源；' + ('路段為該報導所寫，尚無第二來源佐證。' if prec in ('road', 'landmark') else '不顯示路段。'))
        if inferred and rec: cav.append('行政區依路名推定，原報導未寫。')
        out.append(dict(event_id=e['id'], event_type=et, event_date=date, date_precision=dp, year=y,
            city_name=city, city_code=None, district_name=rec['name'] if rec else None, district_code=rec['code'] if rec else None,
            public_location_label=lab, location_precision=prec, road=rd if prec in ('road','landmark') else None,
            building_use=b, space_type=s, residential_relevance=rel, cause=None, deaths=e.get('deaths'),   # 依摘要逐筆判讀的死亡人數，寫得不明確就留空
           
            verification_level=lvl, source_type='news', source_label='新聞查證',
            public_summary=e['summary'], caveat=' '.join(cav), legal_status='not_determined', publication_status='published',
            sources=[dict(publisher=s_[0], title=s_[1], url=s_[2], date=(s_[3] if s_[3] not in ('—','') else None), kind=('official_notice' if re.search(r'消防署|消防局|地檢署|檢察署|政府|警察局', s_[0]) else 'news')) for s_ in e['src']],
            community=e.get('community'),   # 社區名稱：只收來源報導有寫的（basis 記錄出處）
            related_ids=[], tags=['arson'] if '縱火' in e.get('kind','') else [],
            created_at=chk, updated_at=chk, last_verified_at=chk))
        # 兩家以上報導的建物用途與消防署公告類型不一致、人工核對後以報導為準時才設（內部欄位，不公開；見 event_deduplicator.merge）
        if e.get('building_confirmed'): out[-1]['building_confirmed'] = True
    return out
