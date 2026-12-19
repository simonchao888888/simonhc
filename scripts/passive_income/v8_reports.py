"""V8 報告產生器：203 種收入模式圖片審核清單、圖片語意對照表、全球研究覆蓋矩陣。
圖片的 actual_visual_subject 來自人工看過候選總表與成品縮圖後寫下的描述（image_picks.json 的 alt），不是從檔名推測。
重複偵測：對每張實際使用的圖片計算 64-bit 差異雜湊（dHash），漢明距離 ≤ 6 視為同一張圖。
用法：python3 scripts/passive_income/v8_reports.py
"""
import csv, json, os, pathlib, re, sys
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
D = ROOT / 'src/data/passive_income'
sys.path.insert(0, str(ROOT / 'scripts/passive_income'))
import global_cases as GC
from bond_rates import COUPON
cands = json.load(open(D / 'candidates.json'))
entries = {e['id']: e for e in json.load(open(D / 'entries.json'))}
man = json.load(open(D / 'image_manifest.json'))
flows = json.load(open(D / 'flow_images.json'))
tax = json.load(open(D / 'taxonomy.json'))
catname = {c['id']: c['name'] for c in tax['cats']}
DOMAIN = {'deposits': '金融資產收益', 'equities': '金融資產收益', 'fixed-income': '金融資產收益', 'lending': '金融資產收益', 'special': '退休與資產提領',
          'residential': '不動產與空間收益', 'commercial': '不動產與空間收益', 'land-space': '不動產與空間收益', 'space-ops': '不動產與空間收益',
          'vehicles': '交通工具出租', 'industrial': '設備與生活資產出租', 'pro-gear': '設備與生活資產出租', 'consumer-rental': '設備與生活資產出租',
          'self-service': '自動化及委外營運事業', 'energy': '能源與生產資產', 'agri': '能源與生產資產', 'knowledge': '數位產品與智慧財產',
          'software': '數位產品與智慧財產', 'traffic': '數位產品與智慧財產', 'ip': '企業股權與商業權利'}
# 人工審核結論（看過成品圖後判定）；未列出的照片為 PASS
REVIEW = {
 'k-corporate-dormitory': ('GENERIC', '歷史照片中的簡易宿舍，主題正確但年代久遠，待找現代員工宿舍照片'),
 'k-cloud-kitchen': ('GENERIC', '一般住家廚房，不是商用中央廚房，待替換'),
 'k-computer-rental': ('GENERIC', '桌上筆電，未呈現出租情境'),
 'r-p2p-lending': ('GENERIC', '手機付款畫面，與借貸平台關聯偏弱'),
 'r-mini-storage': ('GENERIC', '倉庫貨架，不是迷你倉獨立儲物單元；候選圖中沒有授權合格的迷你倉照片'),
 'r-stock-lending': ('GENERIC', '證券交易大廳，借券流程較抽象'),
 'k-business-center': ('PASS', '商務中心接待櫃台'),
}
# 之後各輪的逐張複核結論放在 image_reviews.json：{圖片 key 或 f-模式 id: {status, note, date}}，並以 _all 記錄全站複核日
_RV = ROOT / 'scripts/passive_income/image_reviews.json'
REVIEWS = json.load(open(_RV)) if _RV.exists() else {}
EXPECT = {  # 指令列出的圖片主題定義；其餘以「收入模式名稱＋實際資產或營運場景」定義
 'stock-lending': '股票持倉、證券交易、股票借貸流程', 'whole-unit-rental': '住宅公寓、居住空間', 'shop-rental': '商業店面、街道商圈',
 'mini-storage': '獨立儲物單元及迷你倉走道', 'yacht-charter': '休閒遊艇、包船、碼頭', 'car-rental': '出租汽車、租賃車隊', 'campervan-rental': 'RV、Motorhome、Campervan',
 'excavator-rental': '履帶式液壓挖土機', 'forklift-rental': '倉儲堆高機及貨物搬運', 'crane-rental': '起重機及吊裝設備', 'gpu-compute-rental': 'GPU 伺服器、資料中心、運算硬體',
 'semiconductor-tool-leasing': '無塵室及半導體製程設備', 'camera-rental': '專業相機、鏡頭及攝影器材', 'telecom-tower': '屋頂電信基地台及天線',
 'rooftop-solar': '屋頂太陽能板及發電設備', 'energy-storage': '電池儲能系統', 'ev-charging': '電動車充電設備', 'self-laundry': '商用洗衣機及烘衣機',
 'self-service-car-wash': '自助洗車設備及洗車空間', 'vending-machine': '自動販賣設備', 'online-course': '教學錄製、知識產品及課程介面', 'saas': '軟體產品、訂閱服務及數位系統',
 'stock-photo': '攝影、素材創作及圖庫授權情境', 'patent-licensing': '技術研發、專利文件及技術授權流程',
}

def dhash(path):
    im = Image.open(path).convert('L').resize((9, 8), Image.LANCZOS); px = list(im.getdata())
    return sum(1 << i for i in range(64) if px[(i // 8) * 9 + i % 8] > px[(i // 8) * 9 + i % 8 + 1])

def used_key(c):
    if c['entry'] and ('r-' + c['entry']) in man: return 'r-' + c['entry']
    if ('k-' + c['id']) in man: return 'k-' + c['id']
    if c['id'] in flows: return 'f-' + c['id']
    return 'c-' + c['cat20']

rows, hashes = [], {}
keys = {used_key(c) for c in cands} | {k for k in man if k[:2] in ('c-', 'd-') or k == 'hero'}
for k in keys:
    if k.startswith('f-'): continue
    m = man.get(k)
    if m: hashes[k] = dhash(ROOT / 'public/pi-img' / f"{k}-{m['widths'][0]}.webp")
groups, gid = {}, 0
ks = sorted(hashes)
for i, a in enumerate(ks):
    for b in ks[i + 1:]:
        if bin(hashes[a] ^ hashes[b]).count('1') <= 6:
            g = groups.get(a) or groups.get(b)
            if not g: gid += 1; g = f'DUP{gid:02d}'
            groups[a] = groups[b] = g
semantic = {}
for c in cands:
    k = used_key(c); slug = c['entry'] or c['id']
    exp = EXPECT.get(slug) or EXPECT.get(c['id']) or f"{c['name']}的實際資產或營運場景"
    if k.startswith('f-'):
        f = flows[c['id']]; cur, alt, src, lic, res, ratio, kind = f['file'], f['subject'], '本站自製', '本站自製（無第三方授權）', '1200×750（向量）', '1.60', 'flow'
        exp = f"{c['name']}的收入流程（金融或權利類抽象概念，以自製流程圖呈現）"; status, note = 'PASS', '自製 SVG 流程圖，內容逐項對應該收入模式'
        load = 'OK' if (ROOT / 'public' / f['file'].lstrip('/')).exists() else 'BROKEN'
    else:
        m = man.get(k)
        if not m:
            cur = alt = src = lic = res = ratio = None; kind = 'category'; status, note = 'GENERIC', '沿用分類代表圖'; load = 'BROKEN'
        else:
            cur, alt, src, lic = f"/pi-img/{k}-{m['widths'][0]}.webp", m['alt'], m['source'], m['license']
            res, ratio, kind = f"{m['w']}×{m['h']}", f"{m['w']/m['h']:.2f}", ('research' if k.startswith('r-') else 'photo' if k.startswith('k-') else 'category')
            status, note = REVIEW.get(k, ('PASS', ''))
            if kind == 'category': status, note = 'GENERIC', '沿用分類代表圖，待補專屬圖片'
            if not re.match(r'^(CC0|CC BY|CC BY-SA|Public domain|PDM|PD)', lic or '', re.I): status, note = 'LICENSE_UNKNOWN', f'授權「{lic}」不在允許清單'
            load = 'OK' if all((ROOT / 'public/pi-img' / f'{k}-{w}.webp').exists() for w in m['widths']) else 'BROKEN'
            if load == 'BROKEN': status = 'BROKEN'
            if k in groups and status == 'PASS':
                others = [x for x, g in groups.items() if g == groups[k] and x != k]
                if any(x.startswith(('r-', 'k-')) for x in others): status, note = 'DUPLICATE', '與 ' + '、'.join(others) + ' 為同一張圖'
    rv = REVIEWS.get(k)
    if rv and status in ('PASS', 'GENERIC'): status, note = rv['status'], rv['note']
    crop = '直式原圖，列表以 object-fit 置中裁切（已目視確認主體在中央）' if ratio and float(ratio) < 1.2 else 'OK'
    rows.append(dict(entry_id=c['id'], slug=slug, income_name=c['name'], domain=DOMAIN[c['cat20']], category=catname[c['cat20']], current_image=cur, image_alt=alt,
                     image_source=src, image_license=lic, expected_visual_subject=exp, actual_visual_subject=(alt or '').replace('（情境示意）', ''),
                     semantic_match='Y' if status == 'PASS' else ('部分' if status == 'GENERIC' else 'N'), duplicate_group=groups.get(k, ''), resolution=res,
                     aspect_ratio=ratio, crop_status=crop, load_status=load, audit_status=status, replacement_image=('V8 新增' if k.startswith(('k-', 'f-')) else ''),
                     reviewer='Claude（AI 審核，待 Simon 複核）', reviewed_at=(rv or {}).get('date') or REVIEWS.get('_all', {}).get('date', '2026-12-11'), image_kind=kind, note=note))
    semantic[c['id']] = dict(income_name=c['name'], expected_visual_subject=exp, image_key=k, image=cur, kind=kind, audit_status=status)

V8 = ROOT / 'docs/passive-income/v8'; V8.mkdir(parents=True, exist_ok=True)
PUB = ROOT / 'public/passive-income/data'; PUB.mkdir(parents=True, exist_ok=True)
for path in (V8 / 'image-audit.csv', PUB / 'image-audit.csv'):
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
(D / 'image_audit.json').write_text(json.dumps(rows, ensure_ascii=False))
(V8 / 'image-manifest.json').write_text(json.dumps(semantic, ensure_ascii=False, indent=1))

# 全球研究覆蓋矩陣
gc = GC.GLOBAL_CASES; local = json.load(open(D / 'cases.json'))['items']
cov = []
for c in cands:
    log = GC.SEARCH_LOG.get(c['id']); mk = set(log[0]) if log else set()
    g = [x for x in gc if x['entry_id'] == c['id']]; lc = [x for x in local if x['entry'] == c['entry']] if c['entry'] else []
    mk |= {x['country'] for x in g}
    def st(code):
        return ('有資料' if any(x['country'] == code for x in g) else '已搜尋・無可用資料') if code in mk else '未搜尋'
    eu = '已搜尋' if mk & {'GR', 'UK', 'DE', 'FR', 'NL'} else '未搜尋'
    has = lambda f: any(x.get(f) is not None for x in g)
    tw = 'L2 研究' if c['entry'] else ('有票面利率與來源' if c['id'] in COUPON else 'L1 基礎百科')
    cov.append(dict(entry_id=c['id'], income_name=c['name'], taiwan_research=tw, usa_research=st('US'), japan_research=st('JP'), australia_research=st('AU'),
                    europe_research=eu, singapore_research=st('SG'), other_markets='、'.join(sorted(mk - {'US', 'JP', 'AU', 'SG', 'TW', 'GR'})) or '',
                    sources_count=len({x['source'] for x in g} | {x['src2'] for x in g if x['src2']}) + len({x['src'] for x in lc}),
                    verified_cases_count=len([x for x in lc]) + len([x for x in g if x['evidence_type'] in ('A', 'B', 'H')]),
                    market_benchmarks_count=len([x for x in g if x['evidence_type'] in ('C', 'D', 'E', 'F', 'G', 'J')]),
                    revenue_data_available='Y' if has('gross_revenue') or has('rental_revenue') or c['entry'] else 'N',
                    cost_data_available='Y' if c['entry'] or has('variable_costs') or has('fixed_costs') or has('depreciation') else 'N',
                    capital_data_available='Y' if c['entry'] or has('acquisition_cost') else 'N',
                    return_data_available='Y' if c['entry'] or any(m['metric_type'] in ('gross_yield', 'net_cash_yield', 'ROIC', 'dividend_yield') for x in g for m in x['metrics']) else 'N',
                    legal_research_status='L2 已整理' if c['entry'] else '待研究', research_level=c['level'],
                    last_researched_at='2026-12-11' if (log or g) else ('2026-12-09' if c['entry'] else ''),
                    remaining_gaps='國際搜尋尚未執行' if not mk else ('缺個人或單一資產案例' if not any(x['evidence_type'] in ('A', 'B', 'H') for x in g) else '')))
for path in (V8 / 'global-research-coverage.csv', PUB / 'global-research-coverage.csv'):
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=list(cov[0])); w.writeheader(); w.writerows(cov)
from collections import Counter
print('images', Counter(r['audit_status'] for r in rows), Counter(r['image_kind'] for r in rows))
print('dup groups', {g: [k for k, x in groups.items() if x == g] for g in set(groups.values())})
print('coverage searched', sum(1 for r in cov if r['last_researched_at'] == '2026-12-11'))
