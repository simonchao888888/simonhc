"""驗證單一補強檔：python3 scripts/passive_income/patches/validate_patch.py p_05 ；並印出每頁補強後的來源數與事實數。"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from patches import base
D = os.path.join(HERE, '..', '..', '..', 'src/data/passive_income')
E = {e['id']: e for e in json.load(open(os.path.join(D, 'entries.json')))}
known = {s['id'] for s in json.load(open(os.path.join(D, 'sources.json')))}
import importlib
try: known |= set(importlib.import_module('gcases.agent_' + sys.argv[1].split('_')[1]).SOURCES)
except ModuleNotFoundError: pass
n, m = base.modules(sys.argv[1])[0]
errs = base.check(n, m, E, known)
for eid, p in m.PATCH.items():
    if eid not in E: continue
    e = E[eid]; s = set(e['sources']) | {f[2] for f in p.get('facts', [])} | set(p.get('sources', []))
    mc = p.get('set', {}).get('minCapital', e['minCapital'])
    print(eid, '來源', len(s), '事實', len({f['k'] for f in e['facts']} | {f[0] for f in p.get('facts', [])}), '最低資金', mc['v'], '步驟', len(p.get('set', {}).get('steps', e['steps'])))
print('\n'.join(errs) if errs else 'OK'); sys.exit(bool(errs))
