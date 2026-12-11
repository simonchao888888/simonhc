"""公開前隱私檢查：不得出現任何內部欄位、姓名欄位；門牌號、樓層、戶別、巷弄號只有「政府已公開的登錄資料」（source_type = registry）可以照原始資料顯示，
其他來源（消防署資料、新聞查證）一律不得出現，最多顯示到路段與來源有寫的社區名稱。違反就讓建置失敗。"""
import re
METHOD = re.compile(r'(?<!意外)(?<!不慎)(燒炭|上吊|自縊|跳樓|仰藥|喝農藥|割腕)')
FORBIDDEN_FIELDS = {'addr_private','raw_address','victim','name','phone','lat','lng','latitude','longitude','det'}
PATTERNS = [re.compile(r'\d+\s*號'), re.compile(r'\d+\s*樓(?!梯)'), re.compile(r'\d+\s*(巷|弄)'), re.compile(r'[A-Za-z]?\d+室')]
def check_event(e):
    errs = [f'{e["event_id"]}: 禁止欄位 {k}' for k in e if k in FORBIDDEN_FIELDS]
    registry = e.get('source_type') == 'registry'
    if registry and not all(s.get('kind') == 'official_registry' for s in e.get('sources', [])): errs.append(f'{e["event_id"]}: registry 事件的來源必須全部是政府登錄資料')
    for f in ('public_location_label', 'public_summary', 'caveat', 'community'):
        if registry: break
        for pat in PATTERNS:
            v = e.get(f); v = v.get('name') if isinstance(v, dict) else v
            if pat.search(v or ''): errs.append(f'{e["event_id"]}: {f} 疑似含門牌／樓層：{v}')
    # 自殺方式用語不得出現在任何公開文字（依自殺防治報導準則；意外、不慎開頭的照錄）
    for f in ('public_location_label', 'public_summary', 'caveat', 'cause'):
        if METHOD.search(str(e.get(f) or '')): errs.append(f'{e["event_id"]}: {f} 含自殺方式用語')
    if e['publication_status'] != 'published': errs.append(f'{e["event_id"]}: 未核准事件不得進入公開資料')
    return errs
