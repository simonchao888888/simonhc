"""開啟原文前的比對指令：一次查公開事件（含消防署、實價登錄）、新聞原始檔、消防署更正、審核佇列、撤下紀錄、線索與切片備註。
  python3 -m pipeline.round2.lookup --city 高雄市 --date 2020-02-05 --days 3      # 同縣市、前後 3 天
  python3 -m pipeline.round2.lookup --city 高雄市 --month 2020-02                  # 同縣市、整個月（含只標月份或年份的事件）
  python3 -m pipeline.round2.lookup --kw 中華五路 --kw 火                           # 關鍵字（全部都要出現），查所有文字欄位
  python3 -m pipeline.round2.lookup --url https://news.ltn.com.tw/news/society/paper/166676
可以合併使用（例如 --city 台南市 --kw 殺妻）。--kw 也查線索與切片備註；比對人數時阿拉伯數字與國字都要各查一次。
"""
import argparse, datetime, glob, json, re
from ..common import DATA, ROOT

PUB = ROOT.parent / 'public/risk-map/data/events'


def load(p):
    with open(p, encoding='utf-8') as f: return json.load(f)


def norm(s): return (s or '').replace('臺', '台')


def date_hit(d, lo, hi):
    """d 可能是 YYYY-MM-DD／YYYY-MM／YYYY；只標月份或年份的事件只要範圍有重疊就算。"""
    d = str(d or '')
    if not d: return False
    if len(d) == 4: a, b = d + '-01-01', d + '-12-31'
    elif len(d) == 7: a, b = d + '-01', d + '-31'
    else: a = b = d[:10]
    return not (b < lo or a > hi)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--city'); ap.add_argument('--dist'); ap.add_argument('--date'); ap.add_argument('--days', type=int, default=3)
    ap.add_argument('--month'); ap.add_argument('--year'); ap.add_argument('--kw', action='append', default=[]); ap.add_argument('--url', action='append', default=[])
    ap.add_argument('--full', action='store_true', help='摘要與註記不截斷')
    a = ap.parse_args()
    city = norm(a.city).rstrip('縣市') if a.city else None
    lo = hi = None
    if a.date:
        d = datetime.date.fromisoformat(a.date); lo, hi = str(d - datetime.timedelta(days=a.days)), str(d + datetime.timedelta(days=a.days))
    elif a.month: lo, hi = a.month + '-01', a.month + '-31'
    elif a.year: lo, hi = a.year + '-01-01', a.year + '-12-31'
    kws = [norm(k) for k in a.kw]; urls = [u.rstrip('/') for u in a.url]
    cut = (lambda s: s) if a.full else (lambda s: (s or '')[:110])

    def ok_city(c, dist=None):
        if city and norm(c).rstrip('縣市') != city: return False
        if a.dist and a.dist not in norm(dist or ''): return False
        return True

    def ok_text(t):
        t = norm(t); return all(k in t for k in kws)

    def ok_url(us):
        return not urls or any(u.rstrip('/') == x or u.rstrip('/') in x for x in urls for u in us if u)

    oc = load(DATA / 'official_corrections.json')
    seen = set(); out = []
    # 1. 公開事件（消防署、新聞、實價登錄、災情公告，已合併）
    for f in sorted(PUB.glob('*.json')):
        for e in load(f):
            src_urls = [s.get('url') for s in e.get('sources') or []]
            if not ok_city(e.get('city_name'), e.get('district_name')): continue
            if lo and not date_hit(e.get('event_date'), lo, hi): continue
            text = ' '.join(str(x) for x in (e.get('event_id'), e.get('public_location_label'), e.get('public_summary'), e.get('caveat'), e.get('cause'),
                                             ' '.join((s.get('title') or '') + (s.get('publisher') or '') for s in e.get('sources') or []),
                                             json.dumps(e.get('community') or '', ensure_ascii=False), ' '.join(e.get('merged_from') or [])))
            if kws and not ok_text(text): continue
            if not ok_url(src_urls): continue
            seen.add(e['event_id']); seen.update(e.get('merged_from') or [])
            fix = oc.get(e['event_id'])
            out.append(f"[事件] {e['event_id']} | {e.get('event_date')} | {e.get('public_location_label')} | {e.get('event_type')} | {e.get('verification_level')} | 死{e.get('deaths')} | 用途 {e.get('building_use')}/{e.get('residential_relevance')} | {cut(e.get('public_summary'))}"
                       + (f" | 註記：{cut(e.get('caveat'))}" if e.get('caveat') else '') + (f" | 已補用途：{fix['building_use']}" if fix else '')
                       + (f" | 合併自 {','.join(e['merged_from'])}" if e.get('merged_from') else ''))
    # 2. 新聞原始檔裡沒有公開的（審核中、撤下、合併前）
    for p in ('raw/news_national.json', 'raw/news_hsinchu.json'):
        for e in load(DATA / p):
            if e['id'] in seen: continue
            if not ok_city(e.get('city'), e.get('dist')): continue
            if lo and not date_hit(e.get('date'), lo, hi): continue
            if kws and not ok_text(' '.join(str(e.get(k) or '') for k in ('id', 'addr', 'kind', 'summary', 'warn', 'det')) + ' '.join(s[1] for s in e.get('src') or [])): continue
            if not ok_url([s[2] for s in e.get('src') or []]): continue
            out.append(f"[新聞原始檔，未單獨公開] {e['id']} | {e.get('date')} | {e.get('addr')} | {e.get('ver')} | {cut(e.get('summary'))}")
    # 3. 消防署更正（補建物用途）
    for k, v in oc.items():
        if k in seen and not kws and not urls: continue
        t = ' '.join([k, v.get('caveat') or '', v.get('reason') or ''] + [s[1] for s in v.get('src') or []])
        if city and city not in norm(t) and k not in seen: continue
        if kws and not ok_text(t): continue
        if not ok_url([s[2] for s in v.get('src') or []]): continue
        if lo and k not in seen and not urls: continue
        out.append(f"[消防署更正] {k} | {v.get('building_use')} | {cut(v.get('caveat'))} | 來源 {', '.join(s[2] for s in v.get('src') or [])}")
    # 4. 審核佇列、撤下
    rq = load(DATA / 'review_queue.json')['items']
    for it in rq:
        e = it['event']
        if not ok_city(e.get('city_name'), e.get('district_name')) or (lo and not date_hit(e.get('event_date'), lo, hi)): continue
        if kws and not ok_text(json.dumps(e, ensure_ascii=False)): continue
        if not ok_url([s.get('url') for s in e.get('sources') or []]): continue
        out.append(f"[審核佇列／撤下] {e['event_id']} | {e.get('event_date')} | {e.get('public_location_label')} | {it.get('reasons')}")
    # 5. 線索與切片備註（文字比對）
    cp = load(DATA / 'crawl_plan.json')
    for l in cp['leads']:
        t = ' '.join((l.get('slice') or '', l.get('desc') or '', l.get('why') or ''))
        if city and city not in norm(t): continue
        if kws and not ok_text(t): continue
        if urls and not any(u in t or u in (l.get('url') or '') for u in urls): continue
        if lo and not kws and not urls:   # 只用日期查時，線索文字要出現同年月（YYYY-MM）
            if lo[:7] not in t and hi[:7] not in t and not (a.year and a.year in t): continue
        out.append(f"[線索] {l.get('key')} | {l.get('slice')} | {cut(l.get('desc'))} | {l.get('url')}")
    for s in cp['slices']:
        note = s.get('note') or ''
        if city and norm(s['city']).split('／')[0].rstrip('縣市') != city and city not in norm(note): continue
        if not kws and not urls: continue   # 備註只用關鍵字或網址查，避免整片倒出
        if kws and not ok_text(note): continue
        if urls and not any(u in note for u in urls): continue
        for m in re.finditer('|'.join(re.escape(k) for k in (kws or urls)), norm(note)):
            st = max(0, m.start() - 70); out.append(f"[切片備註 {s['id']}] …{norm(note)[st:m.end() + 90]}…"); break
    # 6. 第二輪清單裡已做過的同筆
    q = load(DATA / 'round2_queue.json')['items']
    for i in q:
        if i['status'] == 'pending': continue
        if not ok_city(i.get('city') or '', i.get('dist')) or (lo and not date_hit(i.get('date'), lo, hi)): continue
        if kws and not ok_text(json.dumps(i, ensure_ascii=False)): continue
        if urls: continue
        if not (city or lo): continue
        out.append(f"[第二輪 {i['pool']}] {i['key']} | {i['status']} | 結果 {i.get('result')} | {i.get('date')} {i.get('road') or ''}")
    print('\n'.join(out) if out else '（沒有符合的紀錄）')
    print(f'共 {len(out)} 筆')


if __name__ == '__main__':
    main()
