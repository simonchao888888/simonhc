"""V8 網站用的精簡資料檔。全部由同一批 data/*.json 換算，不另外查資料、不改口徑。
檔名帶內容雜湊（data/h/<名稱>.<雜湊>.json）：同一頁引用的檔案一定是同一批，邊緣快取不會把新頁面配到舊資料。
  core    每筆一列的查詢索引（地圖、事件資料庫、統計共用；不含摘要，約為 index.json 的六分之一）
  search  搜尋建議（縣市、行政區、路段或社區）
  statsx  統計中心另外需要的欄位（起火原因、證據維度、收錄與查證月份），順序和 core 相同
原本沒有雜湊的 data/*.json 照常輸出，外部引用不受影響。"""
import json, hashlib, collections, pathlib
TYPES = ['fire', 'co', 'gas', 'homicide', 'suicide', 'other', 'disclosed']
LEVELS = ['A', 'B', 'C']; RELS = ['confirmed', 'likely', 'unknown', 'not_residential']; SRCS = ['official', 'news', 'official+news', 'registry']
DPREC = ['day', 'month', 'year', 'notice_date', 'transaction_date']; LPREC = ['address', 'road', 'landmark', 'district', 'city']; VIEWS = ['residential', 'unknown_use', 'non_residential']
def dumps(o): return json.dumps(o, ensure_ascii=False, separators=(',', ':'))
def put(folder, name, obj, ext='json'):
    """寫入帶雜湊的檔案，回傳檔名（相對於 folder）。"""
    b = (obj if isinstance(obj, str) else dumps(obj)).encode('utf-8'); f = f'{name}.{hashlib.sha256(b).hexdigest()[:10]}.{ext}'
    folder = pathlib.Path(folder); folder.mkdir(parents=True, exist_ok=True); (folder / f).write_bytes(b)
    return f

def core(ROWS, COLS, EVENTS, slugs):
    ver = sorted({e['last_verified_at'] or '' for e in EVENTS.values()}); vi = {v: i for i, v in enumerate(ver)}
    g = lambda r, k: r[COLS[k]]; rows = []
    for r in ROWS:
        lab, pre = g(r, 'label') or '', g(r, 'city') + (g(r, 'district') or '')
        date, year, dp = g(r, 'date'), g(r, 'year'), g(r, 'date_precision')
        assert year == (None if dp == 'transaction_date' or not date else int(date[:4])), f'{g(r, "id")} 的年份和日期對不起來'
        rows.append([g(r, 'id'), date, slugs.index(g(r, 'slug')), int(g(r, 'district_code')) if g(r, 'district_code') else 0, lab[len(pre):] if lab.startswith(pre) else '~' + lab,
                     TYPES.index(g(r, 'type')), LEVELS.index(g(r, 'level')), RELS.index(g(r, 'relevance')), g(r, 'deaths') or 0, SRCS.index(g(r, 'source_type')),
                     DPREC.index(dp), LPREC.index(g(r, 'location_precision')), g(r, 'n_sources'), VIEWS.index(g(r, 'view')), vi[EVENTS[g(r, 'id')]['last_verified_at'] or '']])
    return dict(cols=['id', 'date', 'slug', 'district', 'label', 'type', 'level', 'rel', 'deaths', 'src', 'dprec', 'lprec', 'nsrc', 'view', 'ver'],
                enum=dict(slug=slugs, type=TYPES, level=LEVELS, rel=RELS, src=SRCS, dprec=DPREC, lprec=LPREC, view=VIEWS, ver=ver), rows=rows)

def search(ROWS, COLS, COUNTIES, TOWNS, cby, tby):
    g = lambda r, k: r[COLS[k]]; place = collections.Counter()
    for r in ROWS:
        lab, pre = g(r, 'label') or '', g(r, 'city') + (g(r, 'district') or '')
        if g(r, 'location_precision') in ('road', 'landmark') and lab.startswith(pre) and len(lab) > len(pre): place[(g(r, 'slug'), g(r, 'district_code') or '', lab[len(pre):], g(r, 'location_precision') == 'landmark')] += 1
    return dict(c=[[c['slug'], c['name'], cby[c['name']]['total']] for c in COUNTIES], t=[[t['code'], t['city'], t['name'], tby[t['code']]['total']] for t in TOWNS],
                r=[[s, int(d or 0), n, k] + ([1] if lm else []) for (s, d, n, lm), k in sorted(place.items(), key=lambda x: (-x[1], x[0]))])

def statsx(ROWS, COLS, AGG, SOURCES, topics, n_cases):
    g = lambda r, k: r[COLS[k]]; causes = []; ci = {}
    def cid(c):
        if not c: return -1
        if c not in ci: ci[c] = len(causes); causes.append(c)
        return ci[c]
    return dict(cause=[cid(g(r, 'cause')) for r in ROWS], causes=causes, ev=[g(r, 'ev') for r in ROWS], created=AGG['by_created_month'], verified=AGG['by_verified_month'], news_pub=AGG['by_news_pub_year'],
                sources=[dict(name=s['name'], status=s['status'], last_success=s.get('last_success')) for s in SOURCES], topics=topics, cases=n_cases)
