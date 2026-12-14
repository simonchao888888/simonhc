"""實價登錄備註欄揭露 → 標準事件。
來源：內政部不動產成交案件實際資訊資料供應系統 OpenData 季檔（買賣 *_lvr_land_a.csv、租賃 *_lvr_land_c.csv）的「備註」欄。
data/raw/lvr_disclosures.json 只收「逐筆人工判讀後」確定是揭露的紀錄（label：D 標的本身｜DC 公設、電梯、社區或屋外｜S 用語為疑似或不明確）。
公開方式（業主 2026-12-09 決定）：政府已公開的門牌或地號照原始資料顯示；備註原文照錄，但自殺方式用語不顯示；不標示死因。
事件日期多半沒有記載，所以 event_date 放的是「交易日期」，date_precision = transaction_date，year = None（不進事件年份統計）。"""
import re, collections
from . import location_normalizer as LN
URL = 'https://lvr.land.moi.gov.tw/'
KIND_L = {'sale': '買賣', 'rent': '租賃'}
RES_TYPES = ('透天厝', '公寓', '華廈', '住宅大樓', '套房', '農舍')
NONRES_TYPES = ('店面', '辦公商業大樓', '廠辦', '工廠', '倉庫')
# 自殺方式用語：依自殺防治的報導準則不顯示（意外、火災等原因照錄）
METHOD = re.compile(r'(?<!意外)(?<!不慎)(燒炭|上吊|自縊|跳樓|墜樓|仰藥|喝農藥|服藥|割腕)')
CAVEAT = '備註由申報人填寫，主管機關沒有逐筆查證；只代表交易時揭露過這件事，事件日期與原因多半沒有記載。'
_FW = {i: i - 0xFEE0 for i in list(range(0xFF10, 0xFF1A)) + list(range(0xFF21, 0xFF3B)) + list(range(0xFF41, 0xFF5B))} | {0xFF0D: '-', 0x3000: ' ', 0x5DFF: '市'}
def half(s): return (s or '').translate(_FW).replace('臺', '台').strip()   # 只轉全形英數；標點照原文
def public_note(note):
    n = re.sub(r'\s+', ' ', half(note))
    n = METHOD.sub('〔方式不顯示〕', n)
    return n if len(n) <= 220 else n[:220] + '…'
def district(city, dist, towns):
    d = LN.tw(dist)
    for cand in (d, re.sub(r'[鄉鎮市]$', '區', d), re.sub(r'區$', '市', d)):
        rec = LN.district(city, cand, towns)
        if rec: return rec
    return None
def label_of(city, rec, addr):
    a = half(addr)
    a = re.sub(r'^(' + re.escape(city) + r'){2,}', city, a)                    # 原始資料偶有縣市重複
    if re.match(r'^.{2}[縣市]', a): return a                                    # 原始資料已含縣市（含改制前的舊名，照原始資料）
    return f"{city}{rec['name'] if rec else ''}{a}"
def building(r):
    bt, use = r.get('btype') or '', r.get('use') or ''
    if any(k in bt for k in RES_TYPES) or '住家' in use: return 'residential'
    if '住商' in use: return 'mixed'
    if any(k in bt for k in NONRES_TYPES) or re.search(r'商業|辦公|工業', use): return 'non_residential'
    return 'unknown'
def unit_key(r):
    """V4：同一戶別＝同縣市、同門牌、同移轉層次。門牌相同但樓層不同，視為不同戶別。"""
    return (r['city'], half(r['addr']), re.sub(r'\s+', '', half(r.get('floor') or '')))
def group_rows(data, by_unit=False, decisions=None):
    """把交易分組。by_unit=False：舊規則（同門牌字串合併，正式站 V3 使用）。
    by_unit=True：同門牌＋同移轉層次才歸為同一戶別；decisions（data/registry_merge_decisions.json）可把某筆交易標成 split 單獨成一筆（可撤銷：刪掉該筆決定即可）。"""
    dec = (decisions or {}).get('decisions', {})
    groups = collections.OrderedDict()
    for r in data['rows']:
        k = unit_key(r) if by_unit else (r['city'], half(r['addr']))
        if by_unit and dec.get(r['serial'], {}).get('action') == 'split': k = k + (r['serial'],)
        groups.setdefault(k, []).append(r)
    return groups
def merge_log(data, decisions=None):
    """V4 合併紀錄：舊規則合併、新規則（同戶別）的分組差異，以及每組的審核狀態。"""
    dec = (decisions or {}).get('decisions', {})
    old = group_rows(data, False); new = group_rows(data, True, decisions)
    out = []
    for k, rows in new.items():
        if len(rows) < 2: continue
        st = {dec.get(r['serial'], {}).get('action') for r in rows} - {None}
        out.append(dict(key=f'{k[0]}｜{k[1]}｜{k[2] or "（未載層次）"}', serials=[r['serial'] for r in rows], trade_dates=[r['trade_date'] for r in rows],
                        rule='同縣市、同門牌、同移轉層次', status='confirmed' if st == {'confirm'} else 'pending_review',
                        note='同一戶別有多筆交易備註；是否為同一事故未經確認。'))
    for k, rows in old.items():
        if len(rows) < 2: continue
        floors = {re.sub(r'\s+', '', half(r.get('floor') or '')) for r in rows}
        if len(floors) > 1:
            out.append(dict(key=f'{k[0]}｜{k[1]}', serials=[r['serial'] for r in rows], trade_dates=[r['trade_date'] for r in rows],
                            rule='V3 舊規則只比對門牌字串', status='split_v4',
                            note=f'移轉層次不同（{"、".join(sorted(f or "未載" for f in floors))}），V4 改為各自成一筆，並互相標示為同門牌的相關紀錄。'))
    return out
def to_events(data, towns, collected='2026-12-09', by_unit=False, decisions=None):
    groups = group_rows(data, by_unit, decisions)
    out = []
    for key, rows in groups.items():
        city, addr = key[0], key[1]
        rows.sort(key=lambda x: x['trade_date'] or '')
        first, last = rows[0], rows[-1]
        rec = district(city, first['dist'], towns)
        b = building(first)
        labels = {r['label'] for r in rows}
        common = labels == {'DC'}; suspected = 'D' not in labels and 'S' in labels
        space = 'common_area' if common else 'unknown'
        rel = {'residential': 'confirmed', 'mixed': 'likely', 'non_residential': 'not_residential'}.get(b, 'unknown')
        parcel = '地號' in addr
        cav = [CAVEAT]
        if suspected: cav.append('備註用語是「疑似」「傳聞」或沒有說清楚，不能當成已確認的事實。')
        if common: cav.append('備註記載的位置不在這一戶的專有部分（公設、電梯、社區或屋外）。')
        if parcel: cav.append('交易標的以地號表示，沒有門牌。')
        if len(rows) > 1: cav.append(f'同一門牌、同一移轉層次有 {len(rows)} 筆交易備註，列為同一戶別的紀錄；是否為同一事故未經確認。' if by_unit else f'同一門牌有 {len(rows)} 筆交易備註，合併成一筆。')
        reg = [dict(kind=r['kind'], season=r['season'], serial=r['serial'], trade_date=r['trade_date'], target=r['target'], building_type=r['btype'] or None,
                    floor=half(r['floor']) or None, total_floors=half(r['floors']) or None, price=r['price'], note=public_note(r['note']), wording=r['label']) for r in rows]
        lab = label_of(city, rec, first['addr'])
        out.append(dict(event_id='lvr-' + first['serial'], event_type='disclosed', event_date=last['trade_date'], date_precision='transaction_date', year=None,
            city_name=city, city_code=None, district_name=rec['name'] if rec else None, district_code=rec['code'] if rec else None,
            public_location_label=lab, location_precision='address', road=None,
            building_use=b, space_type=space, residential_relevance=rel, cause=None, deaths=None,
            verification_level='A', source_type='registry', source_label='實價登錄備註',
            public_summary=f"實價登錄{KIND_L[last['kind']]}案件（交易日期 {last['trade_date']}）的備註欄記載：「{reg[-1]['note']}」",
            caveat=' '.join(cav), legal_status='not_determined', publication_status='published',
            sources=[dict(publisher='內政部（不動產成交案件實際資訊）', title=f"{KIND_L[r['kind']]}案件備註｜{r['season']} 季檔｜編號 {r['serial']}", url=URL, date=r['trade_date'], kind='official_registry') for r in rows],
            registry=reg, related_ids=[], tags=(['suspected'] if suspected else []) + (['common_area'] if common else []) + (['parcel'] if parcel else []),
            created_at=collected, updated_at=collected, last_verified_at=collected))
        out[-1]['_addr'] = (city, addr if not by_unit else half(first['addr']))
    if by_unit:   # 同門牌、不同樓層：各自成一筆，互相標示為相關紀錄（不認定為同一事故）
        same = collections.defaultdict(list)
        for e in out: same[e['_addr']].append(e['event_id'])
        for e in out:
            others = [i for i in same[e['_addr']] if i != e['event_id']]
            if others:
                e['related_ids'] = others; e['tags'] = e['tags'] + ['same_address']
                e['caveat'] += f' 同一門牌的其他樓層另有 {len(others)} 筆揭露紀錄（見相關紀錄）；是否為同一事故未經確認。'
    for e in out: e.pop('_addr', None)
    return out
