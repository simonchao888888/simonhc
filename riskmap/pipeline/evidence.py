"""證據維度與資料視圖（V3）。原本單一的 A／B／C 等級拆成 7 個獨立維度，每個維度只有四種值：
confirmed（已確認）、partial（部分確認）、unknown（未知）、na（不適用）。一律由來源資料的實際內容推導，不用 AI 信心分數。
資料視圖（view）：residential 已確認住宅相關｜unknown_use 官方或新聞紀錄但建物用途不明｜non_residential 非住宅、公共空間、戶外。
司法實證研究（judicial）是另一個資料集，不混在事件裡。"""
from . import source_verifier as SV
VIEW_LABEL = {'residential': '已確認住宅相關', 'unknown_use': '建物用途不明', 'non_residential': '非住宅／公共空間／戶外'}
DIM_LABEL = {'fact': '事件事實', 'independence': '來源獨立性', 'date': '日期精度', 'location': '地理定位', 'residential': '住宅關聯性', 'cause': '原因調查', 'judicial': '司法認定'}
VAL_LABEL = {'confirmed': '已確認', 'partial': '部分確認', 'unknown': '未知', 'na': '不適用'}
UNKNOWN_CAUSES = {'', '其他', '原因不明', '不明', '調查中', None}
def view_of(e):
    r = e['residential_relevance']
    if r == 'confirmed' and e.get('space_type') not in ('common_area', 'outdoor', 'non_residential'): return 'residential'
    if r == 'not_residential' or e.get('space_type') in ('common_area', 'outdoor', 'non_residential'): return 'non_residential'
    return 'unknown_use'
def dimensions(e):
    official = [s for s in e['sources'] if s['kind'].startswith('official')]
    registry = e.get('source_type') == 'registry'
    indep = SV.independent_count(e['sources'])
    d = {}
    # 事件事實：官方紀錄，或兩家以上獨立媒體 → 已確認；單一媒體 → 部分確認
    if registry: d['fact'] = ('partial', '備註用語為疑似或不明確') if 'suspected' in e.get('tags', []) else ('confirmed', '政府登錄資料的備註（申報人填寫，主管機關未逐筆查證）')
    else: d['fact'] = ('confirmed', '官方紀錄' if official else f'{indep} 家獨立媒體') if (official or indep >= 2) else ('partial', '單一媒體報導，尚無第二個獨立來源')
    # 來源獨立性：官方＋媒體，或兩家以上獨立媒體 → 已確認；只有一個來源 → 部分確認
    if official and indep >= 1: d['independence'] = ('confirmed', f'官方紀錄＋{indep} 家獨立媒體')
    elif indep >= 2: d['independence'] = ('confirmed', f'{indep} 家獨立媒體（同集團、轉載平台不重複計算）')
    else: d['independence'] = ('partial', '只有單一官方來源，沒有第二個獨立來源' if official else '只有單一媒體來源')
    d['date'] = {'day': ('confirmed', '精確到日'), 'month': ('partial', '只知道月份'), 'year': ('partial', '只知道年份'),
                 'notice_date': ('partial', '公告日期（事件日期未載明）'),
                 'transaction_date': ('unknown', '事件日期沒有記載；顯示的是交易日期')}.get(e['date_precision'], ('unknown', '日期不明'))
    d['location'] = {'address': ('confirmed', '政府登錄資料公開的門牌或地號'), 'road': ('confirmed', '路段（不含門牌）'), 'landmark': ('confirmed', '公開地標'), 'district': ('partial', '只到鄉鎮市區'),
                     'city': ('partial', '只到縣市')}[e['location_precision']]
    d['residential'] = {'confirmed': ('confirmed', '來源明確記載為住宅'), 'likely': ('partial', '住商混合，可能涉及住宅'),
                        'unknown': ('unknown', '來源沒有建物用途'), 'not_residential': ('na', '來源記載為非住宅或戶外')}[e['residential_relevance']]
    kinds = {s['kind'] for s in e['sources']}
    if 'official_dataset' in kinds:
        d['cause'] = ('unknown', '官方統計原因欄為「其他／不明」') if e.get('cause') in UNKNOWN_CAUSES else ('confirmed', f"消防機關火災原因統計：{e['cause']}")
    elif registry: d['cause'] = ('unknown', '備註通常只寫「非自然死亡」，沒有記載原因')
    elif e['event_type'] == 'homicide': d['cause'] = ('partial', '依報導時的偵查或起訴階段，未追蹤判決')
    elif 'official_notice' in kinds: d['cause'] = ('unknown', '災情公告為初步通報，未記載原因')
    else: d['cause'] = ('partial', '依媒體報導的初步調查')
    d['judicial'] = ('unknown', '尚未查得相關裁判；收錄紀錄不等於法律上的凶宅認定')
    return {k: dict(value=v[0], note=v[1]) for k, v in d.items()}
