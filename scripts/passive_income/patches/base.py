"""研究補強檔的共用工具。每個研究代理人只寫自己的 patches/p_*.py，build_data.py 會自動載入並套用到既有研究頁。
格式：
  D = 'YYYY-MM-DD'（查證日）
  SOURCES = {'p05-xxx': dict(t='標題', u='https://…', g='A|B|C', note='這個來源實際寫了什麼（含數字）')}
  PATCH = {'研究頁 id': dict(set={欄位: 新值}, facts=[(k, v, src, 資料日期)], sources=['來源 id'], faq=[['問','答']], note='更新紀錄說明')}
set 只能改 SETTABLE 欄位；facts 的 k 與既有相同時取代，否則新增；facts 的來源會自動加入該頁來源清單。
"""
import glob, importlib, os, re
SETTABLE = {'summary', 'how', 'income', 'tw', 'minCapital', 'typicalCapital', 'setupHours', 'monthlyHours', 'fixedCosts', 'variableCosts', 'tax', 'law',
            'financing', 'capexReserve', 'pros', 'cons', 'failures', 'scaleCost', 'steps', 'stress', 'drawdown', 'credibility'}
LISTS = {'fixedCosts', 'variableCosts', 'pros', 'cons', 'failures', 'steps'}
HERE = os.path.dirname(os.path.abspath(__file__))


def modules(only=None):
    out = []
    for f in sorted(glob.glob(os.path.join(HERE, 'p_*.py'))):
        n = os.path.basename(f)[:-3]
        if only is None or n == only:
            out.append((n, importlib.import_module('patches.' + n)))
    return out


def all_sources():
    """回傳 ({來源 id: 資料}, {來源 id: 查證日})"""
    s, acc = {}, {}
    for n, m in modules():
        for k, v in m.SOURCES.items():
            assert k not in s, f'來源 id 重複 {k}（{n}）'
            s[k] = v; acc[k] = m.D
    return s, acc


def check(n, m, ids, known_src):
    errs = []
    for k, v in m.SOURCES.items():
        if not re.match(r'^p\d+-[a-z0-9-]+$', k): errs.append(f'{n} 來源 id 格式錯誤 {k}')
        if any(not v.get(f) for f in ('t', 'u', 'g', 'note')) or v['g'] not in 'ABC' or not v['u'].startswith('http'): errs.append(f'{n} 來源欄位錯誤 {k}')
    ok = set(known_src) | set(m.SOURCES)
    for eid, p in m.PATCH.items():
        if eid not in ids: errs.append(f'{n} 未知研究頁 {eid}')
        if set(p) - {'set', 'facts', 'sources', 'faq', 'note'}: errs.append(f'{n}/{eid} 未知鍵 {set(p)}')
        if not p.get('note'): errs.append(f'{n}/{eid} 缺 note')
        for f, v in p.get('set', {}).items():
            if f not in SETTABLE: errs.append(f'{n}/{eid} 不可設定欄位 {f}')
            if f in LISTS and not (isinstance(v, list) and v and all(isinstance(x, str) for x in v)): errs.append(f'{n}/{eid} {f} 須為非空字串清單')
            if f in ('minCapital', 'typicalCapital'):
                if not isinstance(v, dict) or set(v) != {'v', 'note'} or not v['note']: errs.append(f'{n}/{eid} {f} 須為 dict(v, note)')
                elif v['v'] is not None and not (isinstance(v['v'], (int, float)) and v['v'] >= 0): errs.append(f'{n}/{eid} {f} 數值錯誤')
                elif v['v'] == 0 and len(v['note']) < 8: errs.append(f'{n}/{eid} {f}=0 需說明為何確實不需出資')
        for x in p.get('facts', []):
            if len(x) != 4 or not all(x): errs.append(f'{n}/{eid} facts 須為 (k, v, src, 日期) {x[:1]}')
            elif x[2] not in ok: errs.append(f'{n}/{eid} 事實來源未知 {x[2]}')
            elif not re.match(r'^20\d\d(-\d\d){0,2}$', x[3]): errs.append(f'{n}/{eid} 日期格式 {x[3]}')
        for s in p.get('sources', []):
            if s not in ok: errs.append(f'{n}/{eid} 來源未知 {s}')
        for q in p.get('faq', []):
            if len(q) != 2 or not all(q): errs.append(f'{n}/{eid} faq 須為 [問, 答]')
    return errs


def apply(entries, known_src):
    E = {e['id']: e for e in entries}
    errs = []
    for n, m in modules():
        errs += check(n, m, E, known_src)
        if errs: continue
        for eid, p in m.PATCH.items():
            e = E[eid]
            e.update(p.get('set', {}))
            for (k, v, src, date) in p.get('facts', []):
                new = dict(k=k, v=v, src=src, date=date)
                i = next((i for i, f in enumerate(e['facts']) if f['k'] == k), None)
                if i is None: e['facts'].append(new)
                else: e['facts'][i] = new
                if src not in e['sources']: e['sources'].append(src)
            for s in p.get('sources', []):
                if s not in e['sources']: e['sources'].append(s)
            e['faq'] = list(e.get('faq', [])) + [list(q) for q in p.get('faq', [])]
            e['updated'] = m.D
            e.setdefault('changes', []).append(dict(date=m.D, note=p['note']))
    assert not errs, '\n'.join(errs)
    return entries
