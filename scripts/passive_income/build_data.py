#!/usr/bin/env python3
import re
"""產生 src/data/passive_income/*.json（被動收入研究所資料庫）。
資料本體寫在 entries_a/b/c.py 與 sources.py；本程式只做整併與基本驗證。
用法：python3 scripts/passive_income/build_data.py
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sources import SOURCES
from entries_a import FIN
from entries_b import RE
from entries_c import BIZ, DIG
import updates_20261208, updates_20261209, updates_20261209_v6, updates_20261213
from sources_v4 import SOURCES_V4
from taxonomy import GROUPS, NATURES, RANKED_NATURES, STATUSES, TW, LIC, CATS20, SEEDS, SYNONYMS
from activation import ACTIVATION
from factcheck import FACTCHECK, SEARCH_LOG, NOT_COVERED
from l1 import CAT as L1CAT, HOW as L1HOW
from asset_map import KINDS as AM_KINDS, ASSETS as AM_ASSETS
from market import M as MARKET, AUTO as MARKET_AUTO
from cases_db import CASES, FIELDS as CASE_FIELDS, TYPES as CASE_TYPES
from cases_v61 import SOURCES_V61
import global_cases as GC
from sources_v9 import SOURCES_V9
from sources_v10 import SOURCES_V10
from entries_d import NEW as V9_NEW
from bond_rates import SOURCES_BOND, COUPON, EXTRA_SRC, apply as bond_apply
SOURCES.update(SOURCES_V4)
SOURCES.update(updates_20261209_v6.SOURCES_V6)
SOURCES.update(SOURCES_V61)
SOURCES.update(SOURCES_BOND)
SOURCES.update(GC.SOURCES_GLOBAL)
SOURCES.update(SOURCES_V9)
SOURCES.update(SOURCES_V10)
from patches import base as PATCHES
SOURCES_PATCH, PATCH_ACC = PATCHES.all_sources()
SOURCES.update(SOURCES_PATCH)
PATCH_ACC.update(GC.SOURCE_ACC)

OUT = os.path.join(HERE, '..', '..', 'src', 'data', 'passive_income')
VERIFIED = '2026-12-07'  # 初次查證日；更新者另有 updated 欄位
CATS = {'finance': '金融資產', 'realestate': '不動產', 'business': '實體事業', 'digital': '數位與知識'}

PENDING = {
 'finance': ['市值型 ETF 配息', '金融股存股', '特別股', '公債直接持有', '儲蓄型保單', '年金保險', '海外高股息 ETF', '可轉債', '貨幣市場基金', '主動式 ETF 配息', '定期定額基金配息', '外幣（澳幣）定存', '高收益債 ETF', '黃金存摺（無配息，對照組）', '台股權證造市（排除）', '選擇權賣方收權利金', '期貨價差（排除）', '員工持股信託', '勞退自提', '私募基金（排除）'],
 'realestate': ['學生宿舍出租', '整棟透天分層出租', '商辦出租', '廠房出租', '倉庫出租', '廣告看板／牆面出租', '共享辦公室', '會議室時租', '攝影棚出租', '露營地', '農地出租', '危老都更分回出租', '法拍屋整理出租', '預售屋交屋後出租', '長照機構租賃', '社區型儲物櫃', '機車位出租', '團體家屋出租（待查證法規）', '地上權', '租賃住宅包租業（公司化）'],
 'business': ['無人商店', '自助洗車', '自助影印', '投幣式按摩椅', '共享充電寶場域', '加盟抽成型品牌', '代收包裹櫃', '自助冰淇淋機', '自助咖啡機', '娃娃機場主（店面收租）', '健身房會員制', '補習班（排除：高度主動）', '民宿代管', '社區洗衣代收', '寵物美容加盟'],
 'digital': ['Podcast 贊助', '電子報付費訂閱', 'Instagram 業配', 'Threads／Facebook 內容分潤', 'App 與小工具訂閱', 'SaaS 微型產品', '軟體外掛銷售', '音樂授權', '字型與設計素材', '線上社群會員', '網站買賣（收購既有網站）', '域名出租', 'LINE 貼圖', 'Notion 與試算表模板市集', '付費問答平台'],
}

def main():
    entries = updates_20261213.apply(bond_apply(updates_20261209_v6.apply(updates_20261209.apply(updates_20261208.apply(FIN + RE + BIZ + DIG)))) + V9_NEW)
    entries = PATCHES.apply(entries, SOURCES)
    seedmap = {e['seed']: e['id'] for e in V9_NEW}
    for c_ in SEEDS:
        SEEDS[c_] = [(r[0], r[1], r[2], r[3], r[4], seedmap.get(r[0], r[5])) for r in SEEDS[c_]]
    bad = set(seedmap) - {r[0] for rows in SEEDS.values() for r in rows}
    if bad: print('V9 seed 對不上：', bad); sys.exit(1)
    link = {lk: (cat, nm) for cat, rows in SEEDS.items() for (nm, en, nat, tw, lic, lk) in rows if lk}
    ids = set()
    errs = []
    for e in entries:
        if e['id'] in ids: errs.append('重複 id ' + e['id'])
        ids.add(e['id'])
        for s in e['sources']:
            if s not in SOURCES: errs.append(f"{e['id']}: 未知來源 {s}")
        for f in e['facts']:
            if f['src'] not in SOURCES: errs.append(f"{e['id']}: 事實來源未知 {f['src']}")
        for c in e.get('cases', []):
            if c['src'] not in SOURCES: errs.append(f"{e['id']}: 案例來源未知 {c['src']}")
        for k in ('principalRisk', 'liquidity', 'passivity', 'rciCapital', 'rciSystem', 'recessionRisk', 'skill'):
            if not (1 <= e[k] <= 5): errs.append(f"{e['id']}: {k} 超出 1~5")
        sc = e.get('scenario')
        if sc:
            items = sum(v for _, v in sc['capitalItems'])
            if items != sc['capital']: errs.append(f"{e['id']}: 資本項目合計 {items} ≠ capital {sc['capital']}")
        e['catLabel'] = CATS[e['cat']]
        e['verified'] = e.get('updated', VERIFIED)
        e['review'] = 'draft'  # draft＝研究初稿，待 Simon 審核；approved 才可對外發布
        if e['id'] not in link and e['id'] != 'withdraw-4pct': errs.append(f"{e['id']}: 未對應 20 大分類")
        c20 = link.get(e['id'], ('equities', None))[0]
        e['cat20'] = c20
        row = next((r for r in SEEDS[c20] if r[5] == e['id']), None)
        e.setdefault('nature', row[2] if row else 'sale')
        e['tw20'], e['lic20'] = (row[3], row[4]) if row else ('Y', '0')
        e.setdefault('status', '資料不足' if not e.get('scenario') else '待人工審核')
    if errs:
        print('\n'.join(errs)); sys.exit(1)
    os.makedirs(OUT, exist_ok=True)
    srcs = [dict(id=k, title=v['t'], url=v['u'], grade=v['g'], note=v['note'], accessed=PATCH_ACC[k] if k in PATCH_ACC else '2026-12-13' if (k in SOURCES_V10 or k in GC.SOURCES_GLOBAL and k[:1]=='a' and k[3:4]=='-') else '2026-12-11' if k in SOURCES_V9 else '2026-12-09' if (k in SOURCES_V4 or k in updates_20261209_v6.SOURCES_V6 or k in SOURCES_V61 or k in SOURCES_BOND or k in GC.SOURCES_GLOBAL or k in SOURCES_V9) else VERIFIED) for k, v in SOURCES.items()]
    used = {s for e in entries for s in e['sources']} | {f['src'] for e in entries for f in e['facts']} | {r[2] for a in ACTIVATION for r in a['rules']} | {x for f in FACTCHECK for x in f['src']} | {c['src'] for c in CASES} | {x for v in COUPON.values() for x in [v[1]]} | set(EXTRA_SRC.values()) | {c['source'] for c in GC.GLOBAL_CASES} | {c['src2'] for c in GC.GLOBAL_CASES if c['src2']} | {c['src2'] for c in CASES if c.get('src2')}
    unused = [s['id'] for s in srcs if s['id'] not in used]
    research = [dict(name=e['name'], cat=e['cat'], status='draft', id=e['id']) for e in entries]
    for cat, names in PENDING.items():
        research += [dict(name=n, cat=cat, status='pending', id=None) for n in names]
    E = {e['id']: e for e in entries}
    cands, seen = [], set()
    import re
    for c in CATS20:
        for (nm, en, nat, tw, lic, lk) in SEEDS[c[0]]:
            cid = re.sub(r'[^a-z0-9]+', '-', en.lower()).strip('-')
            while cid in seen: cid += '-2'
            seen.add(cid)
            l1c = L1CAT[c[0]]
            how = E[lk]['summary'] if lk else L1HOW.get(nm)
            level = 'L2' if lk else ('L1' if how else 'L0')
            cands.append(dict(id=cid, name=nm, en=en, cat20=c[0], group=c[1], nature=nat, tw=tw, lic=lic, entry=lk,
                              status=E[lk]['status'] if lk else '待研究', level=level, how=how, cost=l1c[0], risk=l1c[1], qual=l1c[2],
                              **({'coupon': dict(text=COUPON[cid][0], src=[COUPON[cid][1]] + ([EXTRA_SRC[cid]] if cid in EXTRA_SRC else []), date='2026-12-11')} if cid in COUPON else {})))
    tax = dict(groups={k: dict(name=v[0], en=v[1]) for k, v in GROUPS.items()},
               natures={k: dict(name=v[0], desc=v[1]) for k, v in NATURES.items()}, ranked=RANKED_NATURES, statuses=STATUSES, tw=TW, lic=LIC,
               cats=[dict(id=c[0], group=c[1], name=c[2], en=c[3], desc=c[4], color=c[5], n=i + 1) for i, c in enumerate(CATS20)],
               synonyms=[dict(keys=a, terms=b) for a, b in SYNONYMS])
    missing_l1 = [c['name'] for c in cands if c['level'] == 'L0']
    if missing_l1: errs.append('L1 缺少收入原理：' + '、'.join(missing_l1))
    byname = {c['name']: c for c in cands}
    actids = {a['id'] for a in ACTIVATION}
    amap = []
    for aid, name, imgk, opts in AM_ASSETS:
        oo = []
        for (on, kind, ref) in opts:
            if kind not in AM_KINDS: errs.append(f'asset-map {aid}: 未知本質 {kind}')
            if ref and ref.startswith('e:') and ref[2:] not in E: errs.append(f'asset-map {aid}: 未知研究 {ref}')
            if ref and ref.startswith('a:') and ref[2:] not in actids: errs.append(f'asset-map {aid}: 未知活化 {ref}')
            if ref and ref.startswith('c:') and ref[2:] not in byname: errs.append(f'asset-map {aid}: 未知候選 {ref}')
            cref = byname.get(ref[2:]) if ref and ref.startswith('c:') else None
            oo.append(dict(name=on, kind=kind, ref=ref, cand=cref['id'] if cref else None, candEntry=cref['entry'] if cref else None, candCat=cref['cat20'] if cref else None))
        amap.append(dict(id=aid, name=name, img=imgk, options=oo))
    # 市場行情：每筆必須對應研究中的查證事實，來源與日期由事實帶入（不另填數字來源）
    market = []
    for r in MARKET:
        e_ = E.get(r['entry'])
        f_ = next((f for f in (e_ or {}).get('facts', []) if f['k'] == r['fact']), None)
        if not f_: errs.append(f"market {r['id']}: 找不到研究 {r['entry']} 的事實「{r['fact']}」"); continue
        num_ok = r['num'] is None or (str(r['num']).rstrip('0').rstrip('.') in f_['v'].replace(',', '')) or (f"{r['num']:,}" in f_['v'])
        if not num_ok: errs.append(f"market {r['id']}: 數值 {r['num']} 不在事實「{f_['v']}」中")
        # 同一指標全站一致：行情文字裡的每個數字都要出現在研究頁事實中，而且第一個百分比要相同（避免舊股價算的配息率和研究頁並存）
        fv = f_['v'].replace(',', '')
        miss = [x for x in re.findall(r'\d+(?:\.\d+)?', r['value'].replace(',', '')) if x not in fv]
        if miss: errs.append(f"market {r['id']}: 行情文字的數字 {miss} 不在研究頁事實「{f_['v']}」中")
        p1, p2 = re.findall(r'(\d+(?:\.\d+)?)\s*%', r['value']), re.findall(r'(\d+(?:\.\d+)?)\s*%', fv)
        if p1 and p2 and p1[0] != p2[0]: errs.append(f"market {r['id']}: 行情 {p1[0]}% 與研究頁 {p2[0]}% 不一致")
        src_ = SOURCES[f_['src']]
        market.append(dict(r, src=f_['src'], srcTitle=src_['t'], url=src_['u'], grade=src_['g'], date=f_['date'], fetched=next((x['accessed'] for x in srcs if x['id'] == f_['src']), VERIFIED)))
    cases_out = []
    for c in CASES:
        if c['src'] not in SOURCES: errs.append(f"case {c['id']}: 未知來源 {c['src']}")
        if c['entry'] not in E: errs.append(f"case {c['id']}: 未知研究 {c['entry']}")
        if c['type'] not in CASE_TYPES: errs.append(f"case {c['id']}: 類型錯誤")
        if c.get('src2') and c['src2'] not in SOURCES: errs.append(f"case {c['id']}: 未知來源 {c['src2']}")
        for k in ('cap', 'gross', 'net'):
            if k in c and not (isinstance(c[k], (int, float)) and c[k] > 0): errs.append(f"case {c['id']}: {k} 數值錯誤")
        if any(k in c for k in ('gross', 'net')) and not ('cap' in c and c.get('basis')): errs.append(f"case {c['id']}: 有收益數字但缺本金或換算說明")
        s_ = SOURCES.get(c['src'], {}); s2 = SOURCES.get(c.get('src2'), {})
        extra = dict(src2Title=s2.get('t'), url2=s2.get('u'), grade2=s2.get('g')) if s2 else {}
        cases_out.append(dict(c, srcTitle=s_.get('t'), url=s_.get('u'), grade=s_.get('g'), overseas=bool(c.get('overseas')), **extra, license='引用摘要並連回原文；未轉載全文與圖片'))
    for a in ACTIVATION:
        for r in a['rules']:
            if r[2] not in SOURCES: errs.append(f"activation {a['id']}: 未知來源 {r[2]}")
    for f in FACTCHECK:
        for s_ in f['src']:
            if s_ not in SOURCES: errs.append(f"factcheck {f['n']}: 未知來源 {s_}")
    if errs:
        print('\n'.join(errs)); sys.exit(1)
    # V8 全球實證案例
    cid_set = {c['id'] for c in cands}; centry = {c['id']: c['entry'] for c in cands}; cname = {c['id']: c['name'] for c in cands}
    gout = []
    for g in GC.GLOBAL_CASES:
        if g['entry_id'] not in cid_set: errs.append(f"global {g['case_id']}: 未知收入模式 {g['entry_id']}")
        for k in (g['source'], g['src2']):
            if k and k not in SOURCES: errs.append(f"global {g['case_id']}: 未知來源 {k}")
        if g['evidence_type'] not in GC.EVIDENCE: errs.append(f"global {g['case_id']}: 證據類型錯誤")
        if g['taiwan_applicability'] not in GC.APPLICABILITY: errs.append(f"global {g['case_id']}: 適用性分類錯誤")
        for f in ('gross_revenue', 'net_profit', 'acquisition_cost'):
            if g[f] == 0: errs.append(f"global {g['case_id']}: {f} 不可用 0 代替未知")
        s1 = SOURCES[g['source']]; s2 = SOURCES.get(g['src2']) if g['src2'] else None
        fx = GC.FX.get(g['original_currency'])
        twd = {f: round(g[f] * fx['rate']) for f in ('gross_revenue', 'rental_revenue', 'net_profit', 'acquisition_cost', 'operating_cash_flow', 'depreciation', 'variable_costs', 'fixed_costs') if fx and isinstance(g[f], (int, float))}
        gout.append(dict(g, income_name=cname.get(g['entry_id']), research_entry=centry.get(g['entry_id']), country_name=GC.COUNTRIES[g['country']][0], flag=GC.COUNTRIES[g['country']][1],
                         evidence_label=GC.EVIDENCE[g['evidence_type']], source_title=s1['t'], source_url=s1['u'], source_grade=s1['g'],
                         source2_title=s2['t'] if s2 else None, source2_url=s2['u'] if s2 else None,
                         metrics=[dict(m, label=GC.METRIC_TYPES[m['metric_type']]) for m in g['metrics']],
                         fx=dict(fx, currency=g['original_currency'], inflation_adjusted=False) if fx else None, twd=twd or None))
    search_log = {k: dict(markets=v[0], queries=v[1], date='2026-12-11') for k, v in GC.SEARCH_LOG.items()}
    for k, logs in GC.SEARCH_LOG_V10.items():
        prev = search_log.get(k)
        rounds = ([dict(markets=prev['markets'], queries=prev['queries'], date=prev['date'], found=True, note=None)] if prev else []) + logs
        mk = sorted({m for r in rounds for m in r['markets']})
        search_log[k] = dict(markets=mk, queries=[q for r in rounds for q in r['queries']], date=max(r['date'] for r in rounds), rounds=rounds,
                             pending=any(not r['markets'] and not r['found'] for r in logs) and not prev and len(mk) == 0)
    open(os.path.join(OUT, 'global_cases.json'), 'w').write(json.dumps(dict(items=gout, evidence=GC.EVIDENCE, metric_types=GC.METRIC_TYPES, applicability=GC.APPLICABILITY,
        countries={k: dict(name=v[0], flag=v[1]) for k, v in GC.COUNTRIES.items()}, search_log=search_log, fx=GC.FX, updated=max(x['accessed'] for x in srcs)), ensure_ascii=False, indent=1))
    for name, obj in [('candidates', cands), ('taxonomy', tax), ('activation', ACTIVATION),
                      ('factcheck', dict(items=FACTCHECK, searches=SEARCH_LOG, notCovered=NOT_COVERED, date='2026-12-09')),
                      ('asset_map', dict(kinds=AM_KINDS, assets=amap)),
                      ('market', dict(items=market, auto=MARKET_AUTO, built='2026-12-09')),
                      ('cases', dict(items=cases_out, fields=CASE_FIELDS, types=CASE_TYPES))]:
        with open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, indent=1)
    print('candidates', len(cands), 'activation', len(ACTIVATION), 'factcheck', len(FACTCHECK))
    with open(os.path.join(OUT, 'entries.json'), 'w', encoding='utf-8') as f:
        json.dump(entries, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, 'sources.json'), 'w', encoding='utf-8') as f:
        json.dump(srcs, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, 'research_list.json'), 'w', encoding='utf-8') as f:
        json.dump(research, f, ensure_ascii=False, indent=1)
    print(f'entries={len(entries)} sources={len(srcs)} research_list={len(research)} unused_sources={unused}')

if __name__ == '__main__':
    main()
