#!/usr/bin/env python3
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
import updates_20261208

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
    entries = updates_20261208.apply(FIN + RE + BIZ + DIG)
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
    if errs:
        print('\n'.join(errs)); sys.exit(1)
    os.makedirs(OUT, exist_ok=True)
    srcs = [dict(id=k, title=v['t'], url=v['u'], grade=v['g'], note=v['note'], accessed=VERIFIED) for k, v in SOURCES.items()]
    used = {s for e in entries for s in e['sources']} | {f['src'] for e in entries for f in e['facts']}
    unused = [s['id'] for s in srcs if s['id'] not in used]
    research = [dict(name=e['name'], cat=e['cat'], status='draft', id=e['id']) for e in entries]
    for cat, names in PENDING.items():
        research += [dict(name=n, cat=cat, status='pending', id=None) for n in names]
    with open(os.path.join(OUT, 'entries.json'), 'w', encoding='utf-8') as f:
        json.dump(entries, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, 'sources.json'), 'w', encoding='utf-8') as f:
        json.dump(srcs, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, 'research_list.json'), 'w', encoding='utf-8') as f:
        json.dump(research, f, ensure_ascii=False, indent=1)
    print(f'entries={len(entries)} sources={len(srcs)} research_list={len(research)} unused_sources={unused}')

if __name__ == '__main__':
    main()
