"""消防署官方資料 → 標準事件。
來源一：政府資料開放平臺「火災事件資料」（資料集 13764），每列 [年,縣市,區,路,月日,起火原因,死亡,案件編號]。
來源二：消防署「災情訊息」公告，多一欄公告編號（之後補收的再多一欄收錄日），起火原因欄為公告類型。"""
import datetime, re
from . import location_normalizer as LN, event_classifier as EC
DS13764 = 'https://data.gov.tw/dataset/13764'
NOTICE = 'https://www.nfa.gov.tw/cht/index.php?code=list&flag=detail&ids=22&article_id={}'
NOTICE_DATE_IS_PUBLISH = set()   # 公告標題沒有日期時，把公告編號放進來，以公告日期代替（3410、3532 已由當年報導證實事件日就是公告日）
def case_date(no):
    """開放資料的案件編號含發生日：縣市代碼後面依序是 2 碼西元年、A–L（1–12 月）、2 碼日，例如 I15A20C1 → 2015-01-20。解析不了回傳 None。"""
    m = re.match(r'[A-Z](\d\d)([A-L])(\d\d)', str(no or ''))
    try: return datetime.date(2000 + int(m[1]), 'ABCDEFGHIJKL'.index(m[2]) + 1, int(m[3])) if m else None
    except ValueError: return None
def to_events(rows, towns, collected='2026-12-04'):
    out = []
    for r in rows:
        y, city, dist, road, md, cause, dead, no = r[:8]; art = r[8] if len(r) > 8 else None
        got = r[9] if len(r) > 9 else collected   # 2026-12-04 之後才補進來的公告，第 10 欄記實際收錄日
        rec = LN.district(city, dist, towns)
        rd = LN.road(road)
        if art:
            et = EC.official_type(cause) if ('一氧化碳' in cause or '氣爆' in cause or cause == '自殺') else 'fire'
            b, s = EC.building_from_text(cause)
            if et == 'co' and b == 'unknown': b, s = 'unknown', 'unknown'
            src = [dict(publisher='內政部消防署', title=f'災情訊息公告（公告編號 {art}）', url=NOTICE.format(art), date=None, kind='official_notice')]
            eid = f'nfan-{art}'; dp = 'notice_date' if art in NOTICE_DATE_IS_PUBLISH else 'day'
            src_label = '消防署災情訊息'
        else:
            et = 'suicide' if cause == '自殺' else 'fire'; b, s = 'unknown', 'unknown'
            src = [dict(publisher='內政部消防署', title=f'火災事件資料（{y} 年，案件編號 {no}）', url=DS13764, date=None, kind='official_dataset')]
            eid = f'nfa-{no}'; dp = 'day' if md else 'year'
            src_label = '消防署火災事件資料'
        date = f'{y}-{md[:2]}-{md[2:]}' if md else str(y)
        # 月日欄和案件編號所含日期相差超過 3 天時，官方資料自己互相矛盾：只標兩者一致的部分（同月標到月、不同月標到年），不擇一採用
        cd = case_date(no) if md and not art else None
        mismatch = cd and cd.year == y and abs((cd - datetime.date(y, int(md[:2]), int(md[2:]))).days) > 3
        if mismatch: dp, date = ('month', date[:7]) if cd.month == int(md[:2]) else ('year', str(y))
        rel = EC.relevance(b, s, cause)
        if rel == 'unknown' and not art: rel = 'unknown'
        prec = 'road' if rd else ('district' if rec else 'city')
        lab = f"{LN.tw(city)}{rec['name'] if rec else ''}{rd}"
        cav = []
        if not art: cav.append('消防署開放資料只有街路段與起火原因，沒有建物用途，不一定發生在住宅。')
        if not rd: cav.append('原始資料沒有街路段，只能定位到行政區。' if rec else '原始資料無法對應到鄉鎮市區。')
        if dp == 'notice_date': cav.append('公告標題未寫事件日期，日期為公告日。')
        if mismatch: cav.append(f'消防署資料的月日欄寫 {int(md[:2])} 月 {int(md[2:])} 日，案件編號所含的日期是 {cd.month} 月 {cd.day} 日，兩者不一致，確切日期待核對。')
        if cause == '燃燒雜草': cav.append('起火原因為燃燒雜草、垃圾或掃墓，多半發生在戶外。')
        out.append(dict(event_id=eid, event_type=et, event_date=date, date_precision=dp, year=y,
            city_name=LN.tw(city), city_code=None, district_name=rec['name'] if rec else None, district_code=rec['code'] if rec else None,
            public_location_label=lab, location_precision=prec, road=rd or None,
            building_use=b, space_type=s, residential_relevance=rel, cause=cause, deaths=dead,
            verification_level='A', source_type='official', source_label=src_label,
            public_summary=(f"{date}，{lab}有 {dead} 人死亡；消防署紀錄的起火原因為自殺。" if et == 'suicide' else
                            f"{date}，{lab}發生{EC.TYPE_LABEL[et]}，{dead} 人死亡" + (f"（起火原因：{cause}）" if not art else f"（公告類型：{cause}）") + '。'),
            caveat=' '.join(cav), legal_status='not_determined', publication_status='published',
            sources=src, related_ids=[], tags=['arson'] if cause == '縱火' else [],
            created_at=got, updated_at=got, last_verified_at=got))
    return out
def official_dates(e):
    """官方資料自己寫過的日期：案件編號所含日期，以及兩者矛盾時註記裡留下的月日欄日期。"""
    out = {str(case_date(e['event_id'].removeprefix('nfa-')))}
    m = re.search(r'月日欄寫 (\d+) 月 (\d+) 日', e['caveat'] or '')
    if m: out.add(f"{e['year']}-{int(m[1]):02d}-{int(m[2]):02d}")
    return out - {'None'}
def apply_corrections(events, corrections):
    """人工核對後更正官方紀錄的建物用途（data/official_corrections.json，例如報導寫明起火的是路邊車輛、不是建物）。
    只改建物用途、空間類型、住宅關聯性與註記，並附上佐證來源；地點、死亡人數維持官方原文。
    日期只有在設定寫了 event_date 時才改：月日欄和案件編號所含日期互相矛盾時，只能填當時報導證實的那一個（兩個日期以外的都會報錯）。刪除該筆設定即可撤銷。"""
    by = {e['event_id']: e for e in events}
    for eid, c in corrections.items():
        e = by[eid]   # 編號不存在就直接報錯，避免留下無效設定
        dates = official_dates(e)   # 下面會改掉註記，先取出官方資料自己寫的日期
        e['building_use'], e['space_type'], e['residential_relevance'] = c['building_use'], c['space_type'], c['residential_relevance']
        e['caveat'] = c['caveat']
        if c.get('event_date'):
            assert c['event_date'] in dates, f'{eid}：更正日期不是官方資料寫過的日期（{sorted(dates)}）'
            e['public_summary'] = c['event_date'] + e['public_summary'].removeprefix(e['event_date'])
            e['event_date'], e['date_precision'] = c['event_date'], 'day'
        e['sources'] = e['sources'] + [dict(publisher=p, title=t, url=u, date=d, kind='official_notice' if '消防署' in p else 'news') for p, t, u, d in c['src']]
        only_nfa = all('消防署' in x[0] for x in c['src'])
        e['source_type'] = 'official+news'; e['source_label'] += '＋災情訊息' if only_nfa else '＋新聞查證'
        e['updated_at'] = e['last_verified_at'] = c['checked']
    return events
