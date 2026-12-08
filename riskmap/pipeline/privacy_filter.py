"""公開前隱私檢查：不得出現門牌號、樓層、戶別、巷弄號，或任何內部欄位。違反就讓建置失敗。"""
import re
FORBIDDEN_FIELDS = {'addr_private','raw_address','victim','name','phone','lat','lng','latitude','longitude','det'}
PATTERNS = [re.compile(r'\d+\s*號'), re.compile(r'\d+\s*樓(?!梯)'), re.compile(r'\d+\s*(巷|弄)'), re.compile(r'[A-Za-z]?\d+室')]
def check_event(e):
    errs = [f'{e["event_id"]}: 禁止欄位 {k}' for k in e if k in FORBIDDEN_FIELDS]
    for f in ('public_location_label', 'public_summary', 'caveat'):
        for pat in PATTERNS:
            if pat.search(e.get(f) or ''): errs.append(f'{e["event_id"]}: {f} 疑似含門牌／樓層：{e.get(f)}')
    if e['verification_level'] == 'C' and e['location_precision'] in ('road', 'landmark'):
        errs.append(f'{e["event_id"]}: C 級不得公開路段')
    if e['publication_status'] != 'published': errs.append(f'{e["event_id"]}: 未核准事件不得進入公開資料')
    return errs
