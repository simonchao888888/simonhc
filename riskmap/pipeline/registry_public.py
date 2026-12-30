"""實價登錄揭露的公開精度（最小揭露）。python3 -m pipeline.v4_build <輸出> --registry road 時使用；不加參數就維持原本的門牌顯示，可隨時切回。
V8 規格（業主 2026-12-30 提供）：不公開私人住宅的精確位置、樓層、戶別；頁面、公開 JSON、地圖與索引口徑一致。所以這裡只留：
  位置：縣市＋行政區＋路名（含段）；沒有路名（地號、村里、巷名）只到行政區。
  交易：買賣／租賃、交易年月、建物型態、季檔、揭露類型、備註（遮去地址、地號、樓層、室號、棟名、車位、權利範圍與金額）。
不輸出：門牌、樓層、總樓層、總價、交易日、登錄編號。原始資料（data/raw/lvr_disclosures.json）不變。
注意：event_id 仍是 lvr-<登錄編號>（保留正式網址），可以拿去政府開放資料反查；要不要更換網址是業主的決定，見 docs/V8_REPORT.md。"""
import re
N = '一二三四五六七八九十'
_ROAD = re.compile(rf'^(?:[\u4e00-\u9fff]{{1,4}}[村里])?(?:\d+鄰)?([\u4e00-\u9fff\d]{{1,9}}?(?:路|街|大道)(?:[{N}\d]{{1,3}}段)?)(?![\u4e00-\u9fff]*段\d)')
_OLD = re.compile(r'^[\u4e00-\u9fff]{2}[縣市](?:[\u4e00-\u9fff]{1,3}[鄉鎮市區])?')     # 改制前的舊地名（例如 桃園縣新屋鄉）
KIND = {'sale': '買賣', 'rent': '租賃'}
SAID = {'D': '記載曾發生非自然死亡', 'DC': '記載曾有非自然死亡，位置在公設、電梯、社區或屋外', 'S': '寫到非自然死亡，但用語是疑似或不明確'}
# 備註裡會指到某一戶、某一筆交易的細節 → ○；順序有意義（先長後短）
_MASK = [(re.compile(rf'(?:[\u4e00-\u9fff]{{1,3}}[縣市鄉鎮區])*[\u4e00-\u9fff]{{1,6}}(?:路|街|大道)(?:[{N}\d]+段)?(?:\d+巷)?(?:\d+弄)?[\d之\-]+號(?:之\d+)?'), '〔地址不顯示〕'),
         (re.compile(r'(?:[\u4e00-\u9fff]{2,3}[鄉鎮市區])?[\u4e00-\u9fff]{1,5}段(?:[\u4e00-\u9fff]{1,4}小段)?\d[\d\-]*地號'), '〔地號不顯示〕'),
         (re.compile(r'(?:權利範圍[:：]?)\s*\d+/\d+'), '權利範圍○'),
         (re.compile(rf'(?:地下)?第?(?:[{N}壹貳參\d]+(?:\.[\d]+)?)(?:F|樓|層)(?:之\d+)?(?:[~～\-至到](?:[{N}壹貳參\d]+)(?:F|樓|層))?'), '○樓'),
         (re.compile(r'[A-Za-z]?\d+室'), '○室'), (re.compile(r'\d+(?:\-\d+)?號'), '○號'), (re.compile(r'\d+[巷弄]'), ''),
         (re.compile(r'(?<=本大廈)[\u4e00-\u9fff]{1,6}大廈'), ''), (re.compile(r'(?<=房客)[\u4e00-\u9fff]{2,4}籍人?'), ''),
         (re.compile(r'\d{2,3}/\d{1,2}/\d{1,2}(?:\-\d{2,3}/\d{1,2}/\d{1,2})?'), '○'),
         (re.compile(r'(?:新台幣)?\d[\d,.]*\s*萬?元'), '○元'), (re.compile(r'約?\d+坪'), '')]
_LEFT = re.compile(rf'\d+\s*[號巷弄室樓]|\d+\-?\d*地號|(?<!○)[{N}\d]+樓|\d+\s*萬?元')

def road_label(city, district, label):
    """回傳 (公開位置, 精度)。"""
    t = label
    for p in (city, district or ''):
        if p and t.startswith(p): t = t[len(p):]
    t = _OLD.sub('', t) if re.match(r'^[\u4e00-\u9fff]{2}縣', t) else t
    m = _ROAD.match(t); base = city + (district or '')
    if m and '地號' not in t: return base + m[1], 'road'
    return base, 'district' if district else 'city'

def public_note(note):
    for pat, to in _MASK: note = pat.sub(to, note)
    note = note.replace('物〔地址', '物件〔地址')
    assert not _LEFT.search(note), f'備註仍有位置或金額細節：{note}'
    return note

def minimise(e):
    """標準事件（registry）→ 只到路段的公開版本。"""
    lab, prec = road_label(e['city_name'], e.get('district_name'), e['public_location_label'])
    ym = lambda d: (d or '')[:7]
    y, m = (ym(e['event_date']) + '-').split('-')[:2]
    reg = [dict(kind=r['kind'], season=r['season'], trade_date=ym(r['trade_date']), target=None, building_type=r['building_type'], floor=None, total_floors=None, price=None,
                serial=None, note=public_note(r['note']), wording=r['wording']) for r in e['registry']]
    last = reg[-1]; cav = e['caveat'].replace('交易標的以地號表示，沒有門牌。', '交易標的以地號表示，沒有門牌，只標到行政區。')
    return dict(e, public_location_label=lab, location_precision=prec, event_date=ym(e['event_date']), registry=reg,
                public_summary=f'{y} 年 {int(m)} 月的實價登錄{KIND[last["kind"]]}案件，備註欄{SAID[last["wording"]]}。備註是申報人填寫的，主管機關沒有逐筆查證。',
                caveat=cav + ' 本站只顯示到路段，不顯示門牌、樓層、戶別與交易金額。',
                sources=[dict(s, title=re.sub(r'｜編號 .*$', '', s['title']), date=ym(s.get('date'))) for s in e['sources']])

def minimise_log(groups, by_serial):
    """分組紀錄：地址改成公開位置；登錄編號只留筆數。by_serial：登錄編號 → 已最小化的事件。"""
    out = []
    for g in groups:
        e = next((by_serial[s] for s in g['serials'] if s in by_serial), None)
        note = g['note'] if g['status'] != 'split_v4' else '移轉層次不同，各自成一筆，並互相標示為同門牌的相關紀錄。'
        out.append(dict(g, key=e['public_location_label'] if e else '（未公開）', serials=[None] * len(g['serials']), trade_dates=[(d or '')[:7] for d in g['trade_dates']], note=note))
    return out
