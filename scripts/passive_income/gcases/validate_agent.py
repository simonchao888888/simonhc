"""驗證單一研究代理人的產出檔：python3 scripts/passive_income/gcases/validate_agent.py agent_01
檢查：可匯入、來源欄位完整、案例欄位合法、證據類型/國家/適用性合法、0 不得代替未知、每個 entry 有搜尋紀錄且市場數 ≥2（或有說明）。"""
import sys, os, json, importlib, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
name = sys.argv[1]
os.environ['PI_VALIDATE'] = '1'
GC = importlib.import_module('global_cases')
m = importlib.import_module('gcases.' + name)
errs, warns = [], []
cands = {c['id'] for c in json.load(open(os.path.join(HERE, '..', '..', '..', 'src/data/passive_income/candidates.json')))}
extra = set(json.load(open(os.path.join(HERE, 'new_entries.json')))) if os.path.exists(os.path.join(HERE, 'new_entries.json')) else set()
ok_ids = cands | extra
allsrc = set(GC.SOURCES_GLOBAL)
import sources as S0
try:
    from sources_v9 import SOURCES_V9; allsrc |= set(SOURCES_V9)
except Exception: pass
allsrc |= set(getattr(S0, 'SOURCES', {}))
allsrc |= {s['id'] for s in json.load(open(os.path.join(HERE, '..', '..', '..', 'src/data/passive_income/sources.json')))}  # 站內既有來源可重用
for k, v in getattr(m, 'SOURCES', {}).items():
    for f in ('t', 'u', 'g', 'note'):
        if not v.get(f): errs.append(f'來源 {k} 缺 {f}')
    if v.get('g') not in ('A', 'B', 'C'): errs.append(f'來源 {k} 等級須 A/B/C')
    if not str(v.get('u', '')).startswith('http'): errs.append(f'來源 {k} 網址錯誤')
for c in getattr(m, 'CASES', []):
    cid = c.get('case_id')
    if c.get('entry_id') not in ok_ids: errs.append(f'{cid}: 未知 entry_id {c.get("entry_id")}')
    if c.get('evidence_type') not in GC.EVIDENCE: errs.append(f'{cid}: evidence_type')
    if c.get('country') not in GC.COUNTRIES: errs.append(f'{cid}: country {c.get("country")}')
    if c.get('taiwan_applicability') not in GC.APPLICABILITY: errs.append(f'{cid}: taiwan_applicability')
    for k in (c.get('source'), c.get('src2')):
        if k and k not in allsrc: errs.append(f'{cid}: 未知來源 {k}')
    for f in ('gross_revenue', 'net_profit', 'acquisition_cost', 'initial_capital', 'operating_cash_flow'):
        if c.get(f) == 0: errs.append(f'{cid}: {f} 不可用 0 代替未知')
    for f in ('case_name', 'business_model', 'calculation_method', 'case_limitations', 'taiwan_notes', 'original_currency', 'reporting_period'):
        if not c.get(f): errs.append(f'{cid}: 缺 {f}')
    if c.get('original_currency') not in GC.FX and c.get('original_currency') not in ('TWD','JPY','EUR','GBP','AUD','CAD','SGD','HKD','KRW','CHF','AED','CNY','NA'):
        warns.append(f'{cid}: 幣別 {c.get("original_currency")}')
    if c.get('evidence_type') == 'C' and c.get('operator_type') in ('個人', '個人經營者'): errs.append(f'{cid}: 企業財報不得標示為個人')
for k, v in getattr(m, 'SEARCH_LOG', {}).items():
    if k not in ok_ids: errs.append(f'搜尋紀錄 未知 entry {k}')
    for f in ('markets', 'queries', 'date', 'found'):
        if f not in v: errs.append(f'搜尋紀錄 {k} 缺 {f}')
    if len(v.get('markets', [])) < 2 and not v.get('note'): errs.append(f'搜尋紀錄 {k}: 市場少於 2 需寫 note 說明原因')
    for mk in v.get('markets', []):
        if mk not in GC.COUNTRIES: errs.append(f'搜尋紀錄 {k}: 市場代碼 {mk}')
    if not v.get('found') and not v.get('note'): errs.append(f'搜尋紀錄 {k}: 查無時須寫 note')
print(f'{name}: 來源 {len(getattr(m,"SOURCES",{}))}、案例 {len(getattr(m,"CASES",[]))}、搜尋紀錄 {len(getattr(m,"SEARCH_LOG",{}))}')
for w in warns: print('警告', w)
if errs:
    print('\n'.join('錯誤 ' + e for e in errs)); sys.exit(1)
print('OK')
