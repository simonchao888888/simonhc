"""確定性驗證：研究頁 20 項標準中可自動檢查的部分、代理人檔案、未知不得填 0。失敗時回傳非 0。
用法：python3 validate_research.py
"""
import json, subprocess, sys, glob, os
from common import ROOT, D, load
err = []
for e in load('entries.json'):
    for f in ('summary', 'how', 'income', 'tax', 'law'):
        if not e.get(f): err.append(f"{e['id']} 缺 {f}")
    mc = e.get('minCapital') or {}
    if mc.get('v') == 0 and len(mc.get('note') or '') < 4: err.append(f"{e['id']} 最低資金填 0（未知應為 null）")
    for fct in e.get('facts', []):
        if not fct.get('src') or not fct.get('date'): err.append(f"{e['id']} 事實缺來源或日期：{fct.get('k')}")
    if '保本' in e['name'] and e['id'] == 'fixed-coupon-note': err.append('FCN 不得稱保本')
src = {s['id']: s for s in load('sources.json')}
for s in src.values():
    if not s.get('url') or not s.get('accessed'): err.append(f"來源 {s['id']} 缺網址或查證日")
for f in sorted(glob.glob(str(ROOT / 'scripts/passive_income/gcases/agent_*.py'))):
    n = os.path.basename(f)[:-3]
    r = subprocess.run([sys.executable, str(ROOT / 'scripts/passive_income/gcases/validate_agent.py'), n], capture_output=True, text=True, cwd=ROOT)
    if r.returncode or 'OK' not in r.stdout: err.append(f'{n} 驗證失敗：{r.stdout[-300:]}{r.stderr[-300:]}')
fc = (ROOT / 'src/pages/passive-income/fcn.astro').read_text(encoding='utf-8')
for must in ('不是預期報酬', '不保本', '專業投資人', '疊券'):
    if must not in fc: err.append(f'FCN 研究中心缺必要警語：{must}')
print('\n'.join(err) if err else 'validate_research: OK'); sys.exit(1 if err else 0)
