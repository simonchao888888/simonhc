"""第二輪工作清單工具（說明見 docs/ROUND2.md）。
  python3 -m pipeline.round2 init                                            # 建立／補進清單（已有的狀態不動）
  python3 -m pipeline.round2 claim --pool official_use --n 60 --by 名稱 --out 檔案.json
  python3 -m pipeline.round2 apply 結果1.json 結果2.json ... --run "第 57 次" [--dry]
  python3 -m pipeline.round2 release --by 名稱                                # 沒做完的放回去
  python3 -m pipeline.round2 add 項目.json                                    # 加入業主另外指示的項目（key 可加 #r3 等後綴，代表同一筆資料的再一輪）
  python3 -m pipeline.round2 status
"""
import argparse, collections, datetime, hashlib, json, re, sys
from ..common import DATA, ROOT, TZ, load, now_iso
from .. import privacy_filter as PF
Q = DATA / 'round2_queue.json'
PUB = ROOT.parent / 'public/risk-map/data/events'
POOLS = ('official_use', 'second_source', 'leads', 'slices', 'enrich', 'sweep')   # enrich：補既有事件的判決、相驗、行政區與路段；sweep：指定縣市與月份找漏收的事件
EXPIRE_H = 4
# 同一媒體集團只算一家（B 級要兩家不同集團）
GROUPS = [('中時集團', r'中時|中國時報|工商時報|旺報|旺得富|中天|CTWANT|周刊王|中視'), ('聯合報系', r'聯合|經濟日報|世界日報'), ('自由時報', r'自由|Taipei Times'),
          ('公廣集團', r'公視|華視|公共電視'), ('鏡', r'鏡週刊|鏡新聞|鏡周刊'), ('蘋果', r'蘋果|壹蘋|壹週刊'), ('中央社', r'中央社|CNA|Focus Taiwan'), ('三立', r'三立'),
          ('ETtoday', r'ETtoday'), ('TVBS', r'TVBS'), ('東森', r'東森'), ('民視', r'民視'), ('台視', r'台視'), ('NOWnews', r'NOWnews|今日新聞')]
AGG = re.compile(r'^(Yahoo|PChome|MSN|LINE TODAY|蕃新聞|新浪|台灣英文新聞|PTT|台灣凶宅網)', re.I)
def group(p):
    base = re.sub(r'（.*?）|\(.*?\)', '', p or '').strip()   # 「中央社（聯合新聞網刊載）」以原始媒體為準
    if not base or AGG.match(base): return None
    return next((g for g, pat in GROUPS if re.search(pat, base, re.I)), base)
def dump(p, d):
    with open(p, 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, indent=1); f.write('\n')
def hours(ts): return (datetime.datetime.now(TZ) - datetime.datetime.fromisoformat(ts)).total_seconds() / 3600
def base(k): return (k or '').split('#')[0]   # 「nfa-XXX#r3」這類再一輪的項目，對應的資料用 # 前面的 key
def rnd(k): return next((n for t, n in (('#r4', '第四輪'), ('#r3', '第三輪')) if t in (k or '')), '第二輪')
def free(i): return i['status'] == 'pending' or (i['status'] == 'claimed' and hours(i['claimed_at']) > EXPIRE_H)
def road(e): return (e.get('public_location_label') or '').removeprefix(e['city_name'] + (e.get('district_name') or '')) if e['location_precision'] in ('road', 'landmark') else ''
def init():
    q = load(Q) if Q.exists() else dict(description='第二輪工作清單，用法見 docs/ROUND2.md；status：pending／claimed／done', items=[])
    have = {i['key'] for i in q['items']}; new = []
    ev = [e for f in sorted(PUB.glob('*.json')) for e in load(f)]
    off = [e for e in ev if e['event_id'].startswith('nfa-') and e['building_use'] == 'unknown' and e['residential_relevance'] == 'unknown']
    off.sort(key=lambda e: (e.get('cause') == '自殺', not road(e), (e.get('deaths') or 0) < 2, -e['year'], e['event_id']))
    for e in off: new.append(dict(key=e['event_id'], pool='official_use', city=e['city_name'], dist=e.get('district_name') or '', road=road(e), date=e['event_date'], cause=e.get('cause'), deaths=e.get('deaths')))
    c = sorted((e for e in ev if e['verification_level'] == 'C'), key=lambda e: str(e['event_date']), reverse=True)
    for e in c:
        tried = sum(int(n) for n in re.findall(r'另搜 ?(\d) ?次', e.get('caveat') or ''))
        if tried < 2: new.append(dict(key=e['event_id'], pool='second_source', city=e['city_name'], dist=e.get('district_name') or '', road=road(e), date=e['event_date'], summary=e['public_summary'], src=[[s['publisher'], s['url']] for s in e['sources']], tried=tried))
    cp = load(DATA / 'crawl_plan.json'); ch = False
    for l in cp['leads']:
        if not l.get('key'): l['key'] = 'lead-' + hashlib.sha1((l['url'] + l['desc']).encode()).hexdigest()[:10]; ch = True
        new.append(dict(key=l['key'], pool='leads', slice=l['slice']))
    if ch: dump(DATA / 'crawl_plan.json', cp)
    for s in sorted(cp['slices'], key=lambda s: (-s['year'], s['queries'])):
        if s['queries'] <= 5: new.append(dict(key='slice-' + s['id'], pool='slices', city=s['city'], year=s['year'], queries=s['queries']))
    add = [dict(i, status='pending') for i in new if i['key'] not in have]
    q['items'] += add; dump(Q, q); print('新加入', len(add)); status(q)
def claim(a):
    q = load(Q); want = set(a.keys or [])   # --keys：指定優先領取的項目（例如近期的單一來源事件）
    cand = [i for i in q['items'] if i['pool'] == a.pool and free(i)]
    got = [i for i in cand if i['key'] in want] + [i for i in cand if i['key'] not in want]; got = got[:max(a.n, len(want))] if want else got[:a.n]
    for i in got: i.update(status='claimed', claimed_by=a.by, claimed_at=now_iso())
    if a.pool == 'leads':
        L = {l.get('key'): l for l in load(DATA / 'crawl_plan.json')['leads']}
        out = [dict(i, desc=L[base(i['key'])]['desc'], url=L[base(i['key'])]['url'], why=L[base(i['key'])]['why']) for i in got if base(i['key']) in L]
    else: out = got
    dump(Q, q); dump(a.out, out); print(f'領取 {len(got)} 筆 → {a.out}；請立刻提交並推送 round2_queue.json')
def add(a):
    q = load(Q); have = {i['key'] for i in q['items']}; n = 0
    for i in load(a.file):
        if i.get('key') and i.get('pool') in POOLS and i['key'] not in have: q['items'].append(dict(i, status='pending')); have.add(i['key']); n += 1
    dump(Q, q); print('新加入', n); status(q)
def release(a):
    q = load(Q); n = 0
    for i in q['items']:
        if i['status'] == 'claimed' and i.get('claimed_by') == a.by: i['status'] = 'pending'; i.pop('claimed_by'); i.pop('claimed_at'); n += 1
    dump(Q, q); print('放回', n)
def status(q=None):
    q = q or load(Q); c = collections.Counter((i['pool'], i['status']) for i in q['items'])
    for p in POOLS: print(p, {s: c[(p, s)] for s in ('pending', 'claimed', 'done')}, dict(collections.Counter(i.get('result') for i in q['items'] if i['pool'] == p and i['status'] == 'done')))
def text_errs(*vals):
    t = ' '.join(str(v or '') for v in vals); e = [f'疑似門牌／樓層：{m[0]}' for m in (p.search(t) for p in PF.PATTERNS) if m]
    if PF.METHOD.search(t): e.append('含自殺方式用語')
    return e
# 政府研究報告與大事紀：一頁列多筆事件、頁面沒有刊出日，所以網址可重複、日期可填「—」
GOV_LISTS = ('內政部建築研究所研究報告', '台北消防大事紀')
def src_errs(src, read, first=None):
    e = []
    for s in src:
        if len(s) != 4 or not all(s): e.append(f'來源欄位不完整：{s}'); continue
        if s[0] in GOV_LISTS and s[3] == '—' and s[2].startswith('https://'): pass
        elif not re.match(r'https?://', s[2]) or not re.match(r'\d{4}-\d\d-\d\d$', s[3]): e.append(f'網址或日期格式錯誤：{s[2]} {s[3]}')
        elif first and s[3] < str(first)[:len(s[3])]: e.append(f'報導日期 {s[3]} 早於事件日期 {first}')
        if s[2] not in read: e.append(f'沒有開啟紀錄：{s[2]}')
        e += text_errs(s[1])
    return e
def event_errs(e, ids, urls):
    need = ('id', 'city', 'lvl', 'addr', 'kind', 'date', 'ver', 'summary', 'type', 'src'); r = [f'缺欄位 {k}' for k in need if not e.get(k)]
    if r: return r
    if e['id'] in ids: r.append('id 重複')
    if not re.match(r'tw-\d{4}(-\d\d)?-[a-z0-9-]+$', e['id']): r.append('id 格式')
    if e['type'] not in ('火災／氣爆', '一氧化碳', '刑案', '自殺', '其他'): r.append('type')
    if e['lvl'] not in ('路段', '地標', '縣市'): r.append('lvl')
    if e['lvl'] == '縣市' and e['addr'] != e['city'] + (e.get('dist') or ''): r.append('lvl 是縣市時 addr 只能寫到行政區')
    if not e['addr'].startswith(e['city'] + (e.get('dist') or '')): r.append('addr 要以縣市＋行政區開頭')
    if e['ver'] == 'B' and len({group(s[0]) for s in e['src']} - {None}) < 2: r.append('B 級需要兩家不同媒體集團')
    if e['ver'] not in ('B', 'C'): r.append('ver')
    if e['type'] != '火災／氣爆' and '火' in e['kind']: r.append('非火災事件的 kind 不能有「火」字')
    if not re.search(r'死|亡|罹難|不治|遇害|喪命', e['summary']): r.append('摘要沒有寫死亡')
    d = [s[2] for s in e['src'] if s[2] in urls and s[0] not in GOV_LISTS]
    if d and not e.pop('shared_url', None): r.append('來源網址已在資料庫：' + '、'.join(d))   # 同一篇報導寫兩件不同事件時，事件加 shared_url: true
    return r + text_errs(e['addr'], e['kind'], e['summary'], e.get('warn'))
def apply(a):
    today = datetime.datetime.now(TZ).date().isoformat()
    q = load(Q); I = {i['key']: i for i in q['items']}
    nn = load(DATA / 'raw/news_national.json'); hc = load(DATA / 'raw/news_hsinchu.json'); N = {e['id']: e for e in nn + hc}
    urls = {s[2] for e in nn + hc for s in e['src']}
    oc = load(DATA / 'official_corrections.json'); md = load(DATA / 'merge_decisions.json'); cl = load(DATA / 'corrections_log.json'); cp = load(DATA / 'crawl_plan.json')
    urls_oc = {s[2] for v in oc.values() for s in v['src']}
    cnt = collections.Counter(); bad = []; added = []
    def add_event(e, read, by):
        e = dict(dict(tier='national', det='', warn='', dist=''), **e); e['checked'] = today
        errs = event_errs(e, N, urls) + src_errs(e['src'], read, e['date'])
        if errs: return errs
        e['st'] = '兩家以上獨立媒體' if e['ver'] == 'B' else '單一來源'
        nn.append(e); N[e['id']] = e; urls.update(s[2] for s in e['src']); added.append((e['id'], e['ver'], e['type'], e['date'], e['addr'], e['kind'])); cnt['新增' + e['ver']] += 1
        return []
    def log(eid, label, action, reason): cl['corrections'].append(dict(date=today, event_id=eid, label=label, action=action, reason=reason))
    rows = [(f, r) for f in a.files for r in load(f)]
    for f, r in rows:
        k = r.get('key'); it = I.get(k); read = set(r.get('read') or []); errs = []; oc_ = r.get('outcome'); k0 = base(k)
        if not it: bad.append((f, k, ['清單沒有這個 key'])); continue
        if it['status'] == 'done': bad.append((f, k, ['已經做完，略過'])); continue
        cnt['搜尋'] += r.get('searches') or 0; cnt['開啟'] += r.get('fetches') or 0
        if it['pool'] == 'official_use' and oc_ == 'confirmed':
            use = r.get('building_use'); m = dict(residential=('residential', 'unknown', 'confirmed'), mixed=('mixed', 'unknown', 'confirmed'), non_residential=('non_residential',) * 2 + ('not_residential',), outdoor=('outdoor', 'outdoor', 'not_residential')).get(use)
            if not m: errs.append('building_use')
            if not r.get('src') or not r.get('caveat') or not r.get('reason'): errs.append('缺 src／caveat／reason')
            else: errs += text_errs(r['caveat']) + src_errs(r['src'], read, it['date'])
            if k0 in oc: errs.append('official_corrections 已有這一筆')
            if any(s[2] in urls | urls_oc for s in r.get('src') or []) and not r.get('shared_ok'): errs.append('來源網址已用在別筆，請確認是不是同一事件')
            if not errs:
                oc[k0] = dict(building_use=m[0], space_type=m[1], residential_relevance=m[2], caveat=r['caveat'], src=r['src'], reason=r['reason'], checked=today, by=f'新聞搜尋排程{a.run}（{rnd(k)}）')
                urls_oc.update(s[2] for s in r['src']); cnt['建物用途:' + use] += 1
                log(k0, f"消防署火警紀錄（{it['city']}{it['dist']}{it['road']} {it['date']}）", '補建物用途與新聞來源', r['reason'])
        elif it['pool'] == 'second_source' and oc_ == 'found':
            e = N.get(k0); src = r.get('src_add') or []
            if not e: errs.append('找不到事件')
            elif e['ver'] != 'C': errs.append('已不是 C 級')
            else:
                errs += src_errs(src, read, e['date']) + text_errs(r.get('warn'), r.get('summary'), r.get('addr'), r.get('kind'))
                if len({group(s[0]) for s in e['src'] + src} - {None}) < 2: errs.append('仍不足兩家不同媒體集團')
                if any(s[2] in urls for s in src): errs.append('來源網址已在資料庫')
                if not r.get('reason'): errs.append('缺 reason')
                if r.get('addr') and not r['addr'].startswith((e.get('city') or it['city']) + (r.get('dist') or e.get('dist') or '')): errs.append('addr 開頭不符')
            if not errs:
                e['src'] += src; urls.update(s[2] for s in src); e['ver'] = 'B'; e['st'] = '兩家以上獨立媒體'; e['checked'] = today
                ch = [f for f in ('warn', 'summary', 'addr', 'lvl', 'dist', 'kind', 'type') if r.get(f) is not None and r[f] != e.get(f)]
                for f_ in ch: e[f_] = r[f_]
                cnt['C 升 B'] += 1; log(k0, f"{e.get('city') or it['city']}{e.get('dist') or ''}{e['kind']}（{e['date']}）", f"補來源：{'、'.join(s[0] for s in src)}、C 升 B" + ('、補路段' if 'addr' in ch else ''), r['reason'])
        elif it['pool'] == 'second_source':
            e = N.get(k0)
            if e and r.get('searches'): e['warn'] = ((e.get('warn') or '') + f"（{today} 另搜 {r['searches']} 次沒有找到第二家）").strip()
        elif it['pool'] == 'enrich' and oc_ == 'updated':
            e = N.get(k0); src = r.get('src_add') or []; ch = {f_: v for f_, v in (r.get('changes') or {}).items() if v is not None}
            if not e: errs.append('找不到事件')
            else:
                if set(ch) - {'summary', 'warn', 'addr', 'lvl', 'dist', 'kind', 'type', 'date', 'community'}: errs.append('changes 有不允許的欄位')
                if not r.get('reason'): errs.append('缺 reason')
                if not ch and not src: errs.append('沒有任何更動')
                if not src and not set(s[2] for s in e['src']) & read: errs.append('要有新來源，或重新開啟過既有來源')
                if any(s[2] in urls for s in src): errs.append('來源網址已在資料庫')
                n = dict(e, **ch, src=e['src'] + src); n['city'] = e.get('city') or '新竹市'
                b = e['ver'].startswith('C') and r.get('second_confirms_death') and len({group(s[0]) for s in n['src']} - {None}) >= 2
                if not errs:
                    x = event_errs(dict(n, id='tw-2000-check', ver='C', src=src or [['x', 'x', 'x', 'x']]), {}, set())
                    old = event_errs(dict(e, city=n['city'], id='tw-2000-check', ver='C', src=[['x', 'x', 'x', 'x']]), {}, set())   # 原本就有的格式問題不擋
                    errs += [i for i in x if i not in old] + src_errs(src, read, n['date'])
            if not errs:
                e.update(ch); e['src'] += src; e['checked'] = today; urls.update(s[2] for s in src)
                if b: e['ver'] = 'B'; e['st'] = '兩家以上獨立媒體'; cnt['C 升 B'] += 1
                act = '、'.join(dict(summary='更新摘要', warn='更新註記', addr='補地點', dist='補行政區', type='更正類型', kind='更正型態', date='更正日期', community='補社區名稱').get(f_, '') for f_ in ch if f_ != 'lvl')
                log(k0, f"{e.get('city') or '新竹市'}{e.get('dist') or ''}{e['kind']}（{e['date']}）", '、'.join(x for x in (act, '補來源：' + '、'.join(s[0] for s in src) if src else '', 'C 升 B' if b else '') if x), r['reason'])
                for f_ in ch: cnt['補:' + f_] += 1
        elif it['pool'] in ('enrich', 'sweep') and oc_ in ('no_change', 'done'): pass
        elif it['pool'] == 'leads':
            L = cp['leads']; l = next((x for x in L if x.get('key') == k0), None)
            if not l: errs.append('線索已不在清單')
            elif oc_ == 'new_event':
                errs += add_event(r['event'], read, a.run) if r.get('event') else ['缺 event']
                if not errs: L.remove(l)
            elif oc_ == 'close':
                if r.get('note'): L.remove(l); cnt['線索結案'] += 1
                else: errs.append('結案要寫 note')
            elif oc_ == 'keep': l['why'] += f" {today}（{a.run}）{r.get('note') or '沒有新資訊'}"; l['desc'] = r.get('desc') or l['desc']
            else: errs.append('outcome')
        elif it['pool'] == 'slices':
            s = next(s for s in cp['slices'] if 'slice-' + s['id'] == k0)
            if not r.get('searches') or not r.get('note'): errs.append('缺 searches／note')
            else:
                s['queries'] += r['searches']; s['note'] = (s.get('note') or '') + f" {today}（{a.run}，{rnd(k)}）{r['note']}"
        elif oc_ not in ('not_found', 'unclear'): errs.append('outcome')
        for e in r.get('extra_events') or []:
            x = add_event(e, read, a.run)
            if x: bad.append((f, k + ' 的 extra_events ' + str(e.get('id')), x))
            else:
                n = next((s for s in cp['slices'] if s['year'] == int(e['date'][:4]) and s['city'].split('／')[0].rstrip('縣市') == e['city'].rstrip('縣市')), None)
                if n: n['added'] = (n.get('added') or 0) + 1; n['note'] = (n.get('note') or '') + f" {today}（{a.run}，{rnd(k)}）新增 {e['id']}（{e['ver']}）。"
        for m in r.get('merge') or []:   # 新聞事件與消防署紀錄確認是同一件
            if m['news'] in N and m.get('reason'): md[f"{m['news']}|{m['official']}"] = dict(decision='approve', reason=m['reason'], reviewed_by='Claude（依來源文字複核，待業主確認）', reviewed_at=today); cnt['核准合併'] += 1
        for l in r.get('new_leads') or []:
            if l.get('desc') and l.get('url') and l.get('slice') and not any(x['url'] == l['url'] for x in cp['leads']) and l['url'] not in urls | urls_oc:
                cp['leads'].append(dict(slice=l['slice'], desc=l['desc'], url=l['url'], why=f"{today}（{a.run}）{l.get('why') or ''}", key='lead-' + hashlib.sha1((l['url'] + l['desc']).encode()).hexdigest()[:10])); cnt['新線索'] += 1
        if errs: bad.append((f, k, errs)); continue
        it.update(status='done', result=oc_ or 'done', done_at=now_iso(), run=a.run); cnt[f"{it['pool']}:{oc_ or 'done'}"] += 1
    print(dict(cnt)); [print('＋', *x) for x in added]; [print('✗', *b) for b in bad]
    if a.dry: print('（dry：沒有寫入）'); return
    for p, d in (('raw/news_national.json', nn), ('raw/news_hsinchu.json', hc), ('official_corrections.json', oc), ('merge_decisions.json', md), ('corrections_log.json', cl), ('crawl_plan.json', cp)): dump(DATA / p, d)
    dump(Q, q)
ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
sp.add_parser('init'); sp.add_parser('status')
c = sp.add_parser('claim'); c.add_argument('--pool', choices=POOLS, required=True); c.add_argument('--n', type=int, required=True); c.add_argument('--by', required=True); c.add_argument('--out', required=True); c.add_argument('--keys', nargs='*', help='優先領取的 key')
r = sp.add_parser('release'); r.add_argument('--by', required=True)
ad = sp.add_parser('add'); ad.add_argument('file')
p = sp.add_parser('apply'); p.add_argument('files', nargs='+'); p.add_argument('--run', required=True); p.add_argument('--dry', action='store_true')
a = ap.parse_args(); dict(init=lambda: init(), status=lambda: status(), claim=lambda: claim(a), release=lambda: release(a), add=lambda: add(a), apply=lambda: apply(a))[a.cmd]()
