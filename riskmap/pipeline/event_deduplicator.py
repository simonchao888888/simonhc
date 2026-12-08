"""同一事件的官方紀錄與新聞合併為一筆（不重複計算）。
規則：同縣市；日期都精確到日且相差 ≤1 天；行政區相同或其中一方未知；兩邊都有路名時路名須重疊；
類型相容（火災／氣爆／一氧化碳；新聞為縱火命案時，官方起火原因須為縱火）。"""
import datetime
def _d(s):
    try: return datetime.date.fromisoformat(s)
    except Exception: return None
def _compatible(n, o):
    if n['event_type'] in ('fire','gas','co'): return o['event_type'] == n['event_type'] or {n['event_type'], o['event_type']} <= {'fire','gas'}
    if n['event_type'] == 'homicide': return 'arson' in n['tags'] and o.get('cause') == '縱火'
    return False
def _road_ok(a, b):
    if not a or not b: return True
    a, b = a.replace('一段','1段'), b.replace('一段','1段')
    return a in b or b in a
def find_merges(news, official):
    pairs = []
    idx = {}
    for o in official:
        if o['date_precision'] == 'day': idx.setdefault((o['city_name'], o['event_date']), []).append(o)
    for n in news:
        if n['date_precision'] != 'day': continue
        d = _d(n['event_date']); cands = []
        for k in (-1, 0, 1):
            cands += idx.get((n['city_name'], str(d + datetime.timedelta(days=k))), [])
        cands = [o for o in cands if _compatible(n, o) and (not n['district_code'] or not o['district_code'] or n['district_code'] == o['district_code']) and _road_ok(n['road'], o['road'])]
        if len(cands) == 1: pairs.append((n, cands[0]))
    return pairs
def merge(n, o):
    m = dict(o)
    m['sources'] = o['sources'] + n['sources']
    m['source_type'] = 'official+news'; m['source_label'] = o['source_label'] + '＋新聞查證'
    m['related_ids'] = [n['event_id']]
    m['public_summary'] = n['public_summary'] + f'（消防署紀錄：{o["deaths"]} 人死亡）'
    if n['verification_level'] == 'B' and n['location_precision'] in ('road', 'landmark') and not o['road']:
        m['road'] = n['road']; m['location_precision'] = n['location_precision']
        m['public_location_label'] = o['city_name'] + (o['district_name'] or '') + n['road']
    if n['building_use'] != 'unknown' and m['building_use'] == 'unknown':
        m['building_use'], m['space_type'], m['residential_relevance'] = n['building_use'], n['space_type'], n['residential_relevance']
    cav = [c for c in (n['caveat'], o['caveat']) if c]
    cav = [c for c in cav if '只有單一新聞來源' not in c and '行政區依路名推定' not in c]
    if m['residential_relevance'] != 'unknown': cav = [c.replace('消防署開放資料只有街路段與起火原因，沒有建物用途，不一定發生在住宅。', '') for c in cav]
    m['caveat'] = ' '.join(c for c in cav if c).strip()
    m['tags'] = sorted(set(o['tags']) | set(n['tags']))
    m['merged_from'] = [o['event_id'], n['event_id']]
    return m
