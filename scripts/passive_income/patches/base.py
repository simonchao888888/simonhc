"""研究補強檔的共用工具。每個研究代理人只寫自己的 patches/p_*.py，build_data.py 會自動載入並套用到既有研究頁。
格式：
  D = 'YYYY-MM-DD'（查證日）
  SOURCES = {'p05-xxx': dict(t='標題', u='https://…', g='A|B|C', note='這個來源實際寫了什麼（含數字）')}
  PATCH = {'研究頁 id': dict(set={欄位: 新值}, facts=[(k, v, src, 資料日期)], sources=['來源 id'], faq=[['問','答']], faqDrop=['要刪掉的舊題目'], note='更新紀錄說明')}
scenario（收益試算）另需 evidence=dict(capital=來源 id 或 None, gross=來源 id 或 None)：
  anchored=True 只在 capital 與 gross 都有台灣來源時允許；其餘一律 False。假設值的 basis 必須寫明「假設」；gross 至少要由 grossCalc 重算得出。
set 只能改 SETTABLE 欄位；facts 的 k 與既有相同時取代，否則新增；facts 的來源會自動加入該頁來源清單。
"""
import copy, glob, importlib, os, re
SETTABLE = {'summary', 'how', 'income', 'tw', 'minCapital', 'typicalCapital', 'setupHours', 'monthlyHours', 'fixedCosts', 'variableCosts', 'tax', 'law',
            'financing', 'capexReserve', 'pros', 'cons', 'failures', 'scaleCost', 'steps', 'stress', 'drawdown', 'credibility', 'scenario', 'exit', 'missing', 'upside'}
# merge=dict(scenario={...})：只改既有試算的部分欄位（不必重寫整份 scenario）
MERGEABLE = {'tax', 'gross', 'grossBasis', 'grossCalc', 'nhiNote', 'extraDist', 'anchored', 'maxCapital', 'scaleNote', 'payouts', 'costs', 'priceLoss', 'evidence'}
TAX_MODELS = {'interest', 'dividend', 'separate', 'rent', 'other', 'business', 'overseas', 'none', 'unknown'}
LISTS = {'fixedCosts', 'variableCosts', 'pros', 'cons', 'failures', 'steps'}
HERE = os.path.dirname(os.path.abspath(__file__))


def modules(only=None):
    out = []
    for f in sorted(glob.glob(os.path.join(HERE, 'p_*.py')), key=lambda f: int(os.path.basename(f)[2:-3])):  # 依編號排序，p_100 要排在 p_99 之後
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


def check_scenario(w, sc, ok):
    """收益試算的格式、算術與證據規則。"""
    if sc is None: return []
    errs = []
    need = {'anchored', 'capital', 'capitalItems', 'gross', 'grossBasis', 'grossCalc', 'costs', 'tax', 'nhi', 'nhiNote', 'principalRetained', 'years', 'evidence'}
    if need - set(sc): return [f'{w} scenario 缺 {sorted(need - set(sc))}']
    if set(sc) - need - {'depreciationIncluded', 'nonCapital', 'dataYears', 'timeLimited', 'note', 'extraDist'}: errs.append(f'{w} scenario 未知鍵')
    if not sc['capital'] > 0 or sum(x[1] for x in sc['capitalItems']) != sc['capital']: errs.append(f'{w} 資本項目合計不等於 capital')
    if not sc['gross'] > 0: errs.append(f'{w} gross 須大於 0')
    prod = 1
    for lab, x in sc['grossCalc']: prod *= x
    if not sc['grossCalc'] or abs(prod - sc['gross']) > max(1, sc['gross'] * 0.001): errs.append(f'{w} grossCalc 相乘 {prod} 不等於 gross {sc["gross"]}')
    for c in sc['costs']:
        if set(c) - {'k', 'v', 'kind', 'basis', 'vacancy'} or not c.get('k') or not c.get('basis') or c.get('kind') not in ('fixed', 'variable') or not c.get('v', 0) > 0: errs.append(f'{w} 成本項目格式錯誤 {c.get("k")}')
    if sc['tax'].get('model') not in TAX_MODELS: errs.append(f'{w} 稅制模型錯誤')
    if sc['tax'].get('model') == 'rent' and not {'monthlyRent', 'months', 'exempt', 'expenseRate'} <= set(sc['tax']): errs.append(f'{w} 租金稅制缺參數')
    if sc['tax'].get('model') == 'separate' and 'rate' not in sc['tax']: errs.append(f'{w} 分離課稅缺稅率')
    ev = sc['evidence']
    if set(ev) != {'capital', 'gross'}: errs.append(f'{w} evidence 須為 capital、gross')
    for k in ('capital', 'gross'):
        if ev.get(k) is not None and ev[k] not in ok: errs.append(f'{w} evidence 來源未知 {ev[k]}')
    if not (ev.get('capital') or ev.get('gross')): errs.append(f'{w} 資本與收入都沒有來源，不得建立試算')
    if sc['anchored'] and not (ev.get('capital') and ev.get('gross')): errs.append(f'{w} anchored 需要資本與收入都有來源')
    if not sc['anchored'] and '假設' not in sc['grossBasis'] + ''.join(x[0] for x in sc['capitalItems']) + ''.join(c['basis'] for c in sc['costs']): errs.append(f'{w} 未錨定的試算須標明哪些是假設')
    if not sc['principalRetained'] and not sc['years'] > 0: errs.append(f'{w} years')
    return errs


def check_scenario_rules(w, sc):
    """跨頁共用的試算規則（舊資料與 merge 後都檢查）。"""
    errs = []
    t = sc.get('tax') or {}
    # 配息型：主要數字只能用股利或利息支撐的部分；賣股價差、平準金放 extraDist 另外顯示（價格下跌讓配息率變高，不得讓項目往前排）
    if t.get('model') == 'dividend' and t.get('taxableShare', 1) < 1: errs.append(f'{w} 配息含非股利來源（taxableShare<1）：gross 只能放股利支撐的部分，其餘放 extraDist')
    ex = sc.get('extraDist')
    if ex is not None and not (isinstance(ex, dict) and ex.get('v', 0) > 0 and ex.get('label')): errs.append(f'{w} extraDist 須為 dict(v>0, label)')
    pl = sc.get('priceLoss')
    if pl is not None and not (isinstance(pl, dict) and pl.get('v', 0) > 0 and pl.get('label')): errs.append(f'{w} priceLoss 須為 dict(v>0, label)')
    if t.get('savingsDeduction') and t.get('model') != 'interest': errs.append(f'{w} savingsDeduction 只適用存款利息')
    return errs


def check(n, m, ids, known_src):
    errs = []
    for k, v in m.SOURCES.items():
        if not re.match(r'^p\d+-[a-z0-9-]+$', k): errs.append(f'{n} 來源 id 格式錯誤 {k}')
        if any(not v.get(f) for f in ('t', 'u', 'g', 'note')) or v['g'] not in 'ABC' or not v['u'].startswith('http'): errs.append(f'{n} 來源欄位錯誤 {k}')
    ok = set(known_src) | set(m.SOURCES)
    for eid, p in m.PATCH.items():
        if eid not in ids: errs.append(f'{n} 未知研究頁 {eid}')
        if set(p) - {'set', 'merge', 'facts', 'sources', 'faq', 'faqDrop', 'note'}: errs.append(f'{n}/{eid} 未知鍵 {set(p)}')
        mg = p.get('merge', {})
        if set(mg) - {'scenario'} or set(mg.get('scenario', {})) - MERGEABLE: errs.append(f'{n}/{eid} merge 只能改 scenario 的 {sorted(MERGEABLE)}')
        if eid in ids and mg.get('scenario'):
            base_sc = ids[eid].get('scenario')
            if not base_sc: errs.append(f'{n}/{eid} merge 需要既有試算')
            new = dict(base_sc or {}, **mg['scenario'])
            if 'grossCalc' in mg['scenario'] or 'gross' in mg['scenario']:
                prod = 1
                for lab, x in new.get('grossCalc', []): prod *= x
                if not new.get('grossCalc') or abs(prod - new['gross']) > max(1, new['gross'] * 0.001): errs.append(f'{n}/{eid} merge 後 grossCalc 相乘 {prod} 不等於 gross {new.get("gross")}')
            errs += check_scenario_rules(f'{n}/{eid}', new)
        up = p.get('set', {}).get('upside')
        if up is not None and not (isinstance(up, dict) and up.get('gross', 0) > 0 and up.get('label') and up.get('src') in (set(known_src) | set(m.SOURCES))): errs.append(f'{n}/{eid} upside 須為 dict(gross>0, label, src)')
        if not p.get('note'): errs.append(f'{n}/{eid} 缺 note')
        for f, v in p.get('set', {}).items():
            if f not in SETTABLE: errs.append(f'{n}/{eid} 不可設定欄位 {f}')
            if f in LISTS and not (isinstance(v, list) and v and all(isinstance(x, str) for x in v)): errs.append(f'{n}/{eid} {f} 須為非空字串清單')
            if f == 'scenario': errs += check_scenario(f'{n}/{eid}', v, ok)
            if f == 'exit' and not (isinstance(v, str) and len(v) >= 40): errs.append(f'{n}/{eid} exit 至少 40 字')
            if f == 'missing' and not (isinstance(v, list) and all(isinstance(x, str) for x in v)): errs.append(f'{n}/{eid} missing 須為字串清單')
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
    # 部分舊資料的研究頁共用同一個清單物件；先各自複製，避免更新紀錄寫進別的頁
    entries = [copy.deepcopy(e) for e in entries]
    E = {e['id']: e for e in entries}
    errs = []
    for n, m in modules():
        errs += check(n, m, E, known_src)
        if errs: continue
        for eid, p in m.PATCH.items():
            e = E[eid]
            e.update(p.get('set', {}))
            if p.get('merge', {}).get('scenario'): e['scenario'] = dict(e['scenario'], **p['merge']['scenario'])
            if p.get('set', {}).get('scenario') and e.get('status') == '資料不足': del e['status']  # 由 build_data 依試算重新判定
            for (k, v, src, date) in p.get('facts', []):
                new = dict(k=k, v=v, src=src, date=date)
                i = next((i for i, f in enumerate(e['facts']) if f['k'] == k), None)
                if i is None: e['facts'].append(new)
                else: e['facts'][i] = new
                if src not in e['sources']: e['sources'].append(src)
            for s in p.get('sources', []):
                if s not in e['sources']: e['sources'].append(s)
            for q in p.get('faqDrop', []):  # 刪掉已過時的舊問答（題目需完全相同）
                assert any(x[0] == q for x in e['faq']), f'{n}/{eid} faqDrop 找不到「{q}」'
                e['faq'] = [x for x in e['faq'] if x[0] != q]
            e['faq'] = list(e.get('faq', [])) + [list(q) for q in p.get('faq', [])]
            e['updated'] = m.D
            e.setdefault('changes', []).append(dict(date=m.D, note=p['note']))
    for e in entries:
        if e.get('scenario'): errs += check_scenario_rules(e['id'], e['scenario'])
    assert not errs, '\n'.join(errs)
    return entries
