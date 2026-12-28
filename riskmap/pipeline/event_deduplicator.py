"""去重引擎 V3：新聞查證事件與官方紀錄是否為同一事件。
原則：只憑「同行政區＋相近日期」不得自動合併。
  1. 候選：同縣市、兩邊日期都精確到日且相差 ≤1 天、類型相容。
  2. 每組候選算出證據特徵（路名、行政區、死亡人數、日期差、候選是否唯一）。
  3. 自動合併只有一種情況：兩邊都有路名且路名相符，而且候選唯一。
  4. 其餘候選一律進人工審核（data/merge_decisions.json 記錄核准／駁回、理由、時間；刪除該筆決定即可撤銷）。
  5. 每次合併寫入 merge log（保留雙方原始事件識別碼與依據）。"""
import datetime, re
CN = {'一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10', '兩': '2'}
def _d(s):
    try: return datetime.date.fromisoformat(s)
    except Exception: return None
def _compatible(n, o):
    if n['event_type'] in ('fire', 'gas', 'co'): return o['event_type'] == n['event_type'] or {n['event_type'], o['event_type']} <= {'fire', 'gas'}
    if n['event_type'] == 'homicide': return 'arson' in n['tags'] and o.get('cause') == '縱火'
    return False
def _nz(r): return re.sub(r'[一二三四五六七八九]', lambda m: CN[m[0]], r or '')
def road_match(a, b):
    """True 相符／False 不符／None 無法比較（至少一方沒有路名）"""
    if not a or not b: return None
    a, b = _nz(a), _nz(b)
    return a in b or b in a
def deaths_in_text(t):
    """從摘要取出明確的死亡人數；沒有明確數字就回傳 None（不推測）。"""
    m = re.search(r'([0-9一二三四五六七八九十兩]+)\s*(?:名|人|位)?[^，。；]{0,8}?(?:死亡|罹難|身亡|不治|遇害|喪生)', t or '')
    if not m: return None
    v = m[1]
    return int(v) if v.isdigit() else (int(CN[v]) if v in CN else None)
def features(n, o):
    rm = road_match(n.get('road'), o.get('road'))
    dn = n.get('deaths') or deaths_in_text(n.get('public_summary'))   # 有人工判讀的人數就用它
    return dict(date_diff=abs((_d(n['event_date']) - _d(o['event_date'])).days), road=rm,
                district=(None if not n['district_code'] or not o['district_code'] else n['district_code'] == o['district_code']),
                deaths=(None if dn is None or o.get('deaths') is None else dn == o['deaths']), news_deaths=dn, official_deaths=o.get('deaths'))
def candidates(news, official):
    idx = {}
    for o in official:
        if o['date_precision'] == 'day': idx.setdefault((o['city_name'], o['event_date']), []).append(o)
    out = []
    for n in news:
        if n['date_precision'] != 'day': continue
        d = _d(n['event_date']); cs = []
        for k in (-1, 0, 1): cs += idx.get((n['city_name'], str(d + datetime.timedelta(days=k))), [])
        cs = [o for o in cs if _compatible(n, o)]
        for o in cs:
            f = features(n, o); f['n_candidates'] = len(cs)
            if f['road'] is False or f['district'] is False: f['verdict'] = 'reject_conflict'      # 路名或行政區互相矛盾
            elif f['road'] is True and len([x for x in cs if road_match(n.get('road'), x.get('road'))]) == 1: f['verdict'] = 'auto_merge'
            else: f['verdict'] = 'needs_review'
            out.append((n, o, f))
    return out
def resolve(news, official, decisions):
    """回傳 (要合併的配對, merge log, 待人工審核清單)。decisions：{ 'newsid|officialid': {decision: approve|reject, ...} }"""
    pairs, log, pending = [], [], []
    for n, o, f in candidates(news, official):
        key = f"{n['event_id']}|{o['event_id']}"; dec = decisions.get(key)
        entry = dict(news_id=n['event_id'], official_id=o['event_id'], features=f)
        if f['verdict'] == 'auto_merge' and not (dec and dec['decision'] == 'reject'):
            pairs.append((n, o)); log.append(dict(entry, action='merged', basis='auto：兩邊路名相符、日期相差 ≤1 天、類型相容、候選唯一'))
        elif dec and dec['decision'] == 'approve' and f['verdict'] != 'reject_conflict':
            pairs.append((n, o)); log.append(dict(entry, action='merged', basis='人工核准：' + dec['reason'], reviewed_by=dec.get('reviewed_by'), reviewed_at=dec.get('reviewed_at')))
        elif dec and dec['decision'] == 'reject':
            log.append(dict(entry, action='kept_separate', basis='人工駁回：' + dec['reason'], reviewed_by=dec.get('reviewed_by'), reviewed_at=dec.get('reviewed_at')))
        elif f['verdict'] == 'needs_review': pending.append(entry)
    seen = set(); uniq = []
    for n, o in pairs:                      # 一則新聞只能併入一筆官方紀錄
        if n['event_id'] in seen: continue
        seen.add(n['event_id']); uniq.append((n, o))
    return uniq, log, pending
def find_merges(news, official, decisions=None):
    return resolve(news, official, decisions or {})[0]
def merge(n, o):
    m = dict(o)
    have = {s['url'] for s in o['sources'] if s['kind'] == 'news'}   # 官方紀錄已依 official_corrections 附過的報導不重複列
    m['sources'] = o['sources'] + [s for s in n['sources'] if s['url'] not in have]
    m['source_type'] = 'official+news'; m['source_label'] = o['source_label'].removesuffix('＋新聞查證') + '＋新聞查證'
    m['related_ids'] = [n['event_id']]
    m['public_summary'] = n['public_summary'] + f'（消防署紀錄：{o["deaths"]} 人死亡）'
    if n['verification_level'] == 'B' and n['location_precision'] in ('road', 'landmark') and not o['road']:
        m['road'] = n['road']; m['location_precision'] = n['location_precision']
        m['public_location_label'] = o['city_name'] + (o['district_name'] or '') + n['road']
    # 公告類型（例如「工廠火災」）與兩家以上獨立媒體寫的建物用途不一致，且人工核對後標記 building_confirmed，才以報導為準
    override = n.get('building_confirmed') and n['verification_level'] == 'B'
    if n['building_use'] != 'unknown' and (m['building_use'] == 'unknown' or override):
        m['building_use'], m['space_type'], m['residential_relevance'] = n['building_use'], n['space_type'], n['residential_relevance']
    cav = [c for c in (n['caveat'], o['caveat']) if c]
    cav = [c for c in cav if '只有單一新聞來源' not in c and '行政區依路名推定' not in c]
    if m['residential_relevance'] != 'unknown': cav = [c.replace('消防署開放資料只有街路段與起火原因，沒有建物用途，不一定發生在住宅。', '') for c in cav]
    if m.get('road') and not o['road']: cav = [c.replace('原始資料沒有街路段，只能定位到行政區。', '') for c in cav]   # 路段已由兩家以上報導補上，舊註記不再成立
    m['caveat'] = ' '.join(c for c in cav if c).strip()
    m['tags'] = sorted(set(o['tags']) | set(n['tags']))
    m['merged_from'] = [o['event_id'], n['event_id']]
    if n.get('community'): m['community'] = n['community']
    for k in ('updated_at', 'last_verified_at'): m[k] = max(o[k], n[k])   # 補上新聞來源後，查證日期以較新的為準
    return m
