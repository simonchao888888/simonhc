#!/usr/bin/env python3
"""台灣凶宅資料研究所 V2 靜態網站產生器。
用法：python3 site/build_site.py [--staging] [--out DIR]
  預設輸出到 simonhc/public/risk-map/（正式網址 https://simonhc.com/risk-map/）
  --staging：站內連結改成明確的 index.html（給 Claude 預覽頁使用）
資料一律讀 public/risk-map/data/（由 pipeline.run build 產生），頁面上的每個數字都來自這份資料。"""
import re, json, math, html, pathlib, shutil, sys, re, datetime
HERE = pathlib.Path(__file__).resolve().parent
RM = HERE.parent
SITE_ROOT = RM.parent / 'public' / 'risk-map'
STAGING = '--staging' in sys.argv
OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else SITE_ROOT
BASE_URL = 'https://simonhc.com/risk-map/'
MAIN = 'https://simonhc.com/'
BRAND = '台灣凶宅資料研究所'; BRAND_EN = 'Taiwan Property Incident Observatory'; POWERED = 'Powered by Simon 房產情報站'
E = html.escape
def J(o): return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
def load(n): return json.loads((SITE_ROOT / 'data' / n).read_text(encoding='utf-8'))
AGG, AREAS, IDX, SOURCES, COV, MAN = (load(n) for n in ('aggregates.json', 'areas.json', 'index.json', 'sources.json', 'coverage.json', 'manifest.json'))
COLS = {c: i for i, c in enumerate(IDX['columns'])}; ROWS = IDX['rows']
T = AGG['totals']
COUNTIES = AREAS['counties']; TOWNS = {t['code']: t for t in AREAS['towns']}
CBY = {c['name']: c for c in AGG['by_city']}; TBY = {t['code']: t for t in AGG['by_town']}
ORDER = ['台北市','新北市','桃園市','台中市','台南市','高雄市','基隆市','新竹市','新竹縣','苗栗縣','彰化縣','南投縣','雲林縣','嘉義市','嘉義縣','屏東縣','宜蘭縣','花蓮縣','台東縣','澎湖縣','金門縣','連江縣']
CNAME = {c['name']: c for c in COUNTIES}
TYPE_L = {'fire':'致死火災','co':'一氧化碳中毒','gas':'瓦斯氣爆','homicide':'刑事命案','other':'其他非自然死亡'}
LV_L = {'A':'A 官方紀錄','B':'B 多方查證','C':'C 單一來源'}
REL_L = {'confirmed':'住宅（已確認）','likely':'可能涉及住宅','unknown':'建物用途不明','not_residential':'非住宅／戶外'}
PREC_L = {'road':'路段','landmark':'地標','district':'鄉鎮市區','city':'縣市'}
VIEW_L = {'residential':'已確認住宅相關','unknown_use':'建物用途不明','non_residential':'非住宅／公共空間／戶外'}
VIEW_D = {'residential':'來源明確記載事故發生在住宅內','unknown_use':'官方或新聞紀錄沒有記載建物用途，不一定是住宅','non_residential':'來源記載為店面、工廠、公共空間或戶外'}
DIM_L = [('fact','事件事實'),('independence','來源獨立性'),('date','日期精度'),('location','地理定位'),('residential','住宅關聯性'),('cause','原因調查'),('judicial','司法認定')]
VAL_L = {'confirmed':'已確認','partial':'部分確認','unknown':'未知','na':'不適用'}
SRC_KIND_L = {'official_dataset':'官方開放資料','official_notice':'官方公告','news':'新聞報導','judicial':'司法資料'}
DATA_AS_OF = MAN['data_as_of']; VERSION = MAN['version']
TODAY = datetime.date.today().isoformat()
ICONS = (HERE / 'assets/icons.svg.txt').read_text(encoding='utf-8')
def ic(n, cls='ic'): return f'<svg class="{cls}" aria-hidden="true"><use href="#i-{n}"/></svg>'
def fmt(n): return f'{n:,}' if isinstance(n, int) else ('—' if n is None else str(n))

# ---------- 連結 ----------
import hashlib as _hl
_AV = {}
def av(to):
    """資產檔的內容雜湊，作為 ?v= 快取版本（程式碼改了就換網址，不必等快取過期）。"""
    if to not in _AV:
        src = {'assets/vendor/maplibre-gl.js': HERE.parent / 'node_modules/maplibre-gl/dist/maplibre-gl.js',
               'assets/vendor/maplibre-gl.css': HERE.parent / 'node_modules/maplibre-gl/dist/maplibre-gl.css',
               'assets/vendor/echarts.min.js': HERE.parent / 'node_modules/echarts/dist/echarts.min.js'}.get(to, HERE / to)
        _AV[to] = _hl.sha1(src.read_bytes()).hexdigest()[:10] if src.exists() else VERSION
    return _AV[to]

def rel(frm, to):
    """frm、to 皆為相對於 risk-map 根目錄的資料夾路徑（'' 或 'map/'）。"""
    depth = frm.count('/')
    p = '../' * depth + to
    if STAGING and (to == '' or to.endswith('/')): p += 'index.html'
    return p or './'

# ---------- 地圖投影（SVG） ----------
def geo(n): return json.loads((SITE_ROOT / 'geo' / n).read_text(encoding='utf-8'))
GC, GT = geo('counties.json'), geo('towns.json')
def rings(g):
    return [r for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']) for r in poly]
def proj_factory(feats, w):
    xs, ys = [], []
    for f in feats:
        for r in rings(f['geometry']):
            for x, y in r: xs.append(x); ys.append(y)
    lat0 = (min(ys) + max(ys)) / 2; k = math.cos(math.radians(lat0))
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = w / ((x1 - x0) * k); h = (y1 - y0) * s
    return (lambda x, y: ((x - x0) * k * s, (y1 - y) * s)), w, h
def path_d(g, P):
    out = []
    for r in rings(g):
        pts = []; last = None
        for x, y in r:
            q = P(x, y); q = (round(q[0], 1), round(q[1], 1))
            if q != last: pts.append(q); last = q
        if len(pts) > 3: out.append('M' + 'L'.join(f'{a:g},{b:g}' for a, b in pts) + 'Z')
    return ''.join(out)
def outline_svg(feats, w, style):
    P, W, H = proj_factory(feats, w)
    return f'<svg viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true" style="width:100%;max-height:240px"><g style="{style}">' + ''.join(f'<path d="{path_d(f["geometry"], P)}"/>' for f in feats) + '</g></svg>'
def breaks(values, k=5):
    v = sorted(x for x in values if x > 0)
    if not v: return []
    qs = sorted({v[min(len(v) - 1, int(len(v) * i / k))] for i in range(1, k)})
    return qs
def cls_of(n, br):
    if n == 0: return 0
    return 1 + sum(1 for b in br if n >= b)
def legend_html(br, unit='筆'):
    items = ['<span><i style="background:var(--c0)"></i>0 筆（已涵蓋，無符合事件）</span>']
    lo = 1
    for i, b in enumerate(br + [None]):
        hi = (b - 1) if b else None
        if hi is not None and hi < lo: continue
        items.append(f'<span><i style="background:var(--c{i+1})"></i>{lo}{"–" + str(hi) if hi and hi != lo else ("" if hi == lo else " 以上")} {unit}</span>')
        lo = b or lo
    return '<div class="legend">' + ''.join(items) + '</div>'
def choropleth(feats, counts, key, label, href=None, w=420, extra_cls=''):
    P, W, H = proj_factory(feats, w)
    br = breaks([counts.get(f['properties'][key], 0) for f in feats])
    ps = []
    for f in feats:
        code = f['properties'][key]; n = counts.get(code, 0); nm = label(f)
        a = f' data-href="{href(f)}"' if href else ''
        ps.append(f'<path d="{path_d(f["geometry"], P)}" style="fill:var(--c{cls_of(n, br)})" data-tip="{E(nm)}：{n} 筆" tabindex="0" role="link" aria-label="{E(nm)} {n} 筆"{a}></path>')
    return f'<svg class="choro {extra_cls}" viewBox="0 0 {W:.0f} {H:.0f}" role="img" aria-label="各區事件數分色地圖">{"".join(ps)}</svg>', br

# ---------- 版型 ----------
NAV = [('', '首頁', 'home'), ('map/', '互動地圖', 'map'), ('statistics/', '統計中心', 'bar-chart-3'), ('city/', '縣市資料', 'building-2'),
       ('events/', '事件資料庫', 'database'), ('guide/', '購屋查證指南', 'book-open'), ('methodology/', '資料來源', 'shield-check'), ('updates/', '更新紀錄', 'refresh-cw')]
BNAV = [('', '首頁', 'home'), ('map/', '地圖', 'map'), ('events/', '查詢', 'search'), ('statistics/', '統計', 'bar-chart-3'), ('city/', '縣市', 'building-2')]
CDN = {'assets/vendor/maplibre-gl.js': 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js',
       'assets/vendor/maplibre-gl.css': 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css',
       'assets/vendor/echarts.min.js': 'https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js'}
def vsrc(path, s):
    # staging 預覽：第三方程式庫改由官方 npm CDN 載入同一版本；正式站自帶檔案
    return CDN[s] if STAGING and s in CDN else f'{rel(path, s)}?v={av(s)}'

def layout(path, title, desc, body, crumbs=None, scripts=(), noindex=False, jsonld=None, active=None, head_extra='', main_cls='', full=False):
    canon = BASE_URL + path
    active = active if active is not None else path
    nav = ''.join(f'<a href="{rel(path, p)}"{" aria-current=page" if p == active else ""}>{t}</a>' for p, t, _ in NAV)
    drawer = ''.join(f'<a href="{rel(path, p)}">{ic(i)}{t}</a>' for p, t, i in NAV + [('legal/', '司法實證研究', 'gavel'), ('report/', '資料更正及通報', 'message-square-warning'), ('about/', '關於品牌', 'info')])
    bnav = ''.join(f'<a href="{rel(path, p)}"{" aria-current=page" if p == active else ""}>{ic(i)}<span>{t}</span></a>' for p, t, i in BNAV)
    cr = ''
    ld = list(jsonld or [])
    if crumbs:
        items = [('', '首頁')] + crumbs
        cr = '<nav class="crumbs wrap" aria-label="麵包屑"><ol>' + ''.join(
            f'<li>{"<a href=" + chr(34) + rel(path, p) + chr(34) + ">" + E(t) + "</a>" if i < len(items) - 1 else "<span aria-current=page>" + E(t) + "</span>"}</li>' for i, (p, t) in enumerate(items)) + '</ol></nav>'
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': t, 'item': BASE_URL + p} for i, (p, t) in enumerate(items)]})
    full_title = title if BRAND in title else f'{title}｜{BRAND}'
    sc = ''.join(f'<script src="{vsrc(path, s)}" defer></script>' for s in scripts)
    robots = '<meta name="robots" content="noindex,follow">' if (noindex or STAGING) else ''
    if STAGING: robots += '<meta name="claude:search" content="台灣凶宅資料研究所 V2 的預覽版網站：可依縣市、鄉鎮市區或路名查詢全台有官方或新聞來源的房產歷史事故，並瀏覽互動分色地圖、統計圖表與 22 縣市資料頁。深海軍藍與青綠色的資料平台風格，類似房產事故資料庫與統計儀表板。">'
    lds = ''.join(f'<script type="application/ld+json">{J(x)}</script>' for x in ld)
    return f'''<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(full_title)}</title><meta name="description" content="{E(desc)}">{robots}
<link rel="canonical" href="{canon}"><meta property="og:type" content="website"><meta property="og:site_name" content="{BRAND}">
<meta property="og:title" content="{E(full_title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}">
<meta property="og:image" content="{BASE_URL}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0B1728">
<link rel="icon" href="{rel(path, 'assets/favicon.svg')}" type="image/svg+xml">
<script>try{{var t=localStorage.getItem('rm-theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}window.RM={{base:'{rel(path, '') if path else './'}'.replace('index.html',''),idx:'{"index.html" if STAGING else ""}',v:'{VERSION}'}};</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Noto+Sans+TC:wght@400;500;700;900&display=swap" media="print" onload="this.media='all'">
<link rel="stylesheet" href="{rel(path, 'assets/app.css')}?v={av('assets/app.css')}">{head_extra}{lds}
</head><body{' class="full"' if full else ''}>{ICONS}
<a class="skip" href="#main">跳到主要內容</a>
<header class="hdr"><div class="wrap">
<a class="brand" href="{rel(path, '')}" aria-label="{BRAND} 首頁"><span class="logo">{ic('map-pin')}</span><span><b>{BRAND}</b><small>{BRAND_EN}</small></span></a>
<nav class="nav" aria-label="主要導覽">{nav}</nav>
<button class="iconbtn" id="themeBtn" type="button" aria-label="切換深色／淺色模式">{ic('moon')}</button>
<button class="iconbtn menu-btn" id="menuBtn" type="button" aria-label="開啟選單" aria-expanded="false" aria-controls="drawer">{ic('menu')}</button>
</div><nav class="drawer" id="drawer" aria-label="完整選單">{drawer}</nav></header>
{cr}<main id="main" class="{main_cls}">{body}</main>
<footer class="ftr"><div class="wrap">
<div><b style="color:#fff;font-size:16px">{BRAND}</b><p style="margin:8px 0">{BRAND_EN}<br>{POWERED}</p><p style="margin:0">買房之前，先查歷史。看懂價差，先算風險。</p></div>
<div><ul><li><a href="{rel(path, 'map/')}">互動地圖</a></li><li><a href="{rel(path, 'statistics/')}">統計數據中心</a></li><li><a href="{rel(path, 'city/')}">縣市資料</a></li><li><a href="{rel(path, 'events/')}">歷史事件資料庫</a></li><li><a href="{rel(path, 'legal/')}">司法實證研究</a></li></ul></div>
<div><ul><li><a href="{rel(path, 'guide/')}">購屋查證指南</a></li><li><a href="{rel(path, 'methodology/')}">資料來源及涵蓋率</a></li><li><a href="{rel(path, 'report/')}">資料更正及通報</a></li><li><a href="{rel(path, 'about/')}">關於品牌</a></li><li><a href="{MAIN}">新竹房產情報站 simonhc.com</a></li></ul></div>
<p class="fine">資料版本 {VERSION}，資料整理至 {DATA_AS_OF}。本站資料來自政府公開資料與新聞查證，每筆皆附來源；不公開門牌、樓層與當事人身分，不收錄自殺事件。查無紀錄不代表該房屋或區域從未發生事故；收錄紀錄也不等於法律上認定的凶宅。本站資訊僅供參考，不構成法律意見。消防署資料依「政府資料開放授權條款第 1 版」使用。</p>
</div></footer>
<nav class="bnav" aria-label="快速導覽">{bnav}</nav>
<div class="tip" id="tip" role="tooltip"></div>
<script src="{rel(path, 'assets/app.js')}?v={av('assets/app.js')}" defer></script>{sc}
{'' if STAGING else '<script src="/visits.js" defer></script>'}
</body></html>'''

PAGES = {}
def page(path, html_):
    if path.startswith('event/'):   # 事件頁沒有動態產生的圖示：只保留用到的圖示，並去掉行首空白，縮小 1,000 多頁的體積
        used = set(re.findall(r'href="#i-([a-z0-9-]+)"', html_))
        html_ = html_.replace(ICONS, re.sub(r'<symbol id="i-([a-z0-9-]+)"[\s\S]*?</symbol>', lambda m: m[0] if m[1] in used else '', ICONS))
    PAGES[path] = html_

def kpis(path):
    items = [
        (T['events'], '已收錄事件', f'不重複計算；{T["merged"]} 組官方與新聞重複紀錄已合併'),
        (T['verified'], '已查證事件', f'A 官方紀錄 {fmt(T["A"])}＋B 多方查證 {fmt(T["B"])}'),
        (T['districts_with_events'], '有收錄事件的鄉鎮市區', f'全台 {T["districts"]} 個鄉鎮市區皆已建立索引'),
        (T['official'], '官方來源件數', '內政部消防署開放資料與災情公告'),
        (T['new_this_month'], f'本月新增收錄（{T["month"]}）', '依收錄日期計算，不是事件發生日期'),
        (DATA_AS_OF, '最近一次資料更新', f'資料版本 {VERSION}'),
    ]
    return '<div class="grid g3 kpis">' + ''.join(f'<div class="card kpi"><b class="num">{fmt(v)}</b><span>{t}</span><small>{s}</small></div>' for v, t, s in items) + '</div>'

def views_block(path):
    cells = [('', T['events'], '全部已收錄事件', '以下三類加總；不等於全台實際事故數')]
    for k in ('residential', 'unknown_use', 'non_residential'): cells.append((f'?view={k}', T['view_' + k], VIEW_L[k], VIEW_D[k]))
    h = ''.join(f'<a class="card vcell" href="{rel(path, "events/")}{q}"><b class="num">{fmt(v)}</b><span>{t}</span><small>{d}</small></a>' for q, v, t, d in cells)
    h += f'<a class="card vcell" href="{rel(path, "legal/")}"><b class="num">{fmt(T["judicial_cases"])}</b><span>司法實證研究</span><small>裁判書研究尚未收錄資料；案件數不等於事故數</small></a>'
    return f'<h2 style="margin-top:32px">這些紀錄不都是「凶宅」</h2><p class="lede">官方致死火災紀錄多數沒有記載建物用途。本站把事件分成三類分開呈現，查詢時預設把已確認住宅相關的排在最前面。</p><div class="vgrid">{h}</div>'

def ev_card(r, path, show_city=True):
    g = lambda c: r[COLS[c]]
    lv = g('level')
    meta = f'<span class="badge lv{lv}">{LV_L[lv]}</span><span>{E(TYPE_L[g("type")])}</span><span>{ic("calendar","ic sm")} {E(g("date") or "日期不明")}</span><span class="tag v-{g("view")}">{VIEW_L[g("view")]}</span>'
    cav = f'<div class="cav">{E(g("caveat"))}</div>' if g('caveat') else ''
    href = rel(path, f"event/{g('id')}/")
    return f'<article class="ev"><div class="meta">{meta}</div><div class="loc">{E(g("label"))}</div><p>{E(g("summary"))}</p>{cav}<div class="act"><a class="btn sm" href="{href}">{ic("list","ic sm")}證據卡與來源（{g("n_sources")}）</a></div></article>'

def year_bars(years, path=''):
    mx = max([y['count'] for y in years] + [1])
    rows = []
    for y in years:
        part = y['scope'] != 'official_complete'
        note = {'official_partial': '（不完整年度）', 'news_only': '（僅新聞）'}.get(y['scope'], '')
        rows.append(f'<div class="bar"><span>{y["year"]}{"*" if part else ""}</span><i class="{"partial" if part else ""}" style="width:{y["count"] / mx * 100:.1f}%" title="{y["year"]} 年 {y["count"]} 筆{note}"></i><b>{y["count"]}</b></div>')
    return '<div class="bars">' + ''.join(rows) + '</div><p class="legend" style="margin-top:8px"><span><i style="background:var(--c4)"></i>消防署完整年度（2013–2024）</span><span><i style="background:repeating-linear-gradient(135deg,var(--c3) 0 4px,var(--c1) 4px 8px)"></i>* 不完整：2025 年後只有重大事件公告；2013 年前只有新聞查證</span></p>'

# =================== 首頁 ===================
def build_home():
    path = ''
    main_feats = [f for f in GC['features'] if f['properties']['name'] not in ('金門縣', '連江縣')]
    ccounts = {CNAME[c['name']]['code']: c['total'] for c in AGG['by_city']}
    svg, br = choropleth(main_feats, ccounts, 'code', lambda f: f['properties']['name'], href=lambda f: rel(path, f'city/{CNAME[f["properties"]["name"]]["slug"]}/'), w=380)
    hero_feats = main_feats
    P, W, H = proj_factory(hero_feats, 360)
    hero_paths = ''.join(f'<path class="{"h" if f["properties"]["name"] in ("新竹市","台北市","台中市","高雄市","台南市","新北市") else ""}" d="{path_d(f["geometry"], P)}"/>' for f in hero_feats)
    top_d = sorted(AGG['by_town'], key=lambda t: -t['total'])[:6]
    by_type = sorted(AGG['by_type'].items(), key=lambda x: -x[1])
    recent = [r for r in ROWS if r[COLS['level']] in ('A', 'B') and r[COLS['date_precision']] == 'day' and r[COLS['location_precision']] in ('road', 'landmark')][:6]
    srcs = AGG['by_source']
    body = f'''
<section class="hero"><div class="wrap">
 <div>
  <p class="eyebrow" style="color:#5EEAD4">{BRAND}｜{BRAND_EN}</p>
  <h1>買房之前，先查歷史。</h1>
  <p class="lede">全台 22 縣市房產歷史事故與購屋查證資訊。輸入縣市、鄉鎮市區或路名，查詢有官方或新聞來源的致死火災、一氧化碳中毒、氣爆與刑事命案紀錄。</p>
  <div class="search" id="heroSearch"><form action="{rel(path, 'events/')}" method="get" role="search">
   <label class="visually-hidden" for="hq">搜尋縣市、鄉鎮市區或路名</label>
   <input id="hq" name="q" type="search" placeholder="輸入縣市、鄉鎮市區或路名，例如：中和區、慈雲路" autocomplete="off" aria-autocomplete="list" aria-controls="hsugg">
   <button type="submit">{ic('search')}<span>查詢</span></button></form>
   <div class="sugg" id="hsugg" role="listbox" hidden></div></div>
  <div class="chips">{''.join(f'<a class="chip" href="{rel(path, "city/" + CNAME[n]["slug"] + "/")}">{n}</a>' for n in ('台北市','新北市','桃園市','台中市','台南市','高雄市','新竹市'))}
   <a class="chip" href="{rel(path, 'map/')}">{ic('map','ic sm')}開啟地圖</a></div>
 </div>
 <div class="hero-art" aria-hidden="true"><svg class="tw" viewBox="0 0 {W:.0f} {H:.0f}">{hero_paths}</svg></div>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">即時資料</p><h2>目前資料庫收錄狀況</h2></div><p>所有數字都由同一份公開資料計算，資料版本 {VERSION}。</p></div>
 {kpis(path)}
 {views_block(path)}
 <p class="note" style="margin-top:16px"><b>請注意：</b>收錄數不是全台實際凶宅總數，也不是事故發生率。2013–2024 年為消防署完整火災資料；2025 年起只有消防署重大事件公告；非火災命案目前以新聞逐案查證。</p>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">全台地圖</p><h2>各縣市已收錄事件分布</h2></div><a class="more" href="{rel(path, 'map/')}">開啟可縮放的互動地圖 {ic('arrow-right','ic sm')}</a></div>
 <div class="grid g2" style="align-items:start" id="homeMap">
  <div class="card" style="padding:16px">{svg}{legend_html(br)}<p style="font-size:12px;color:var(--mute);margin:8px 0 0">金門縣 {CBY["金門縣"]["total"]} 筆、連江縣 {CBY["連江縣"]["total"]} 筆（離島請由縣市列表查詢）。分級依實際資料的分位數計算。</p></div>
  <div class="card"><h3>收錄件數最多的鄉鎮市區</h3><table class="tbl"><thead><tr><th>鄉鎮市區</th><th class="n">件數</th><th class="n">查證 A+B</th></tr></thead><tbody>
  {''.join(f'<tr><td><a href="{rel(path, "events/")}?district={t["code"]}">{E(t["city"] + t["name"])}</a></td><td class="n">{t["total"]}</td><td class="n">{t["A"] + t["B"]}</td></tr>' for t in top_d)}
  </tbody></table><p style="font-size:13px;color:var(--mute)">件數多半反映人口與建物密度，不代表該區比較危險。本站不提供危險排行或社區安全分數。</p></div>
 </div>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">統計摘要</p><h2>事件年份、類型與來源</h2></div><a class="more" href="{rel(path, 'statistics/')}">完整統計數據中心 {ic('arrow-right','ic sm')}</a></div>
 <div class="grid g2">
  <div class="card"><h3>依事件發生年份</h3>{year_bars(AGG['by_year'])}</div>
  <div class="card"><h3>依事件類型</h3><div class="bars">{''.join(f'<div class="bar" style="grid-template-columns:7em minmax(0,1fr) 3.4em"><span>{TYPE_L[k]}</span><i style="width:{v / by_type[0][1] * 100:.1f}%"></i><b>{v}</b></div>' for k, v in by_type)}</div>
  <h3 style="margin-top:24px">依資料來源</h3><div class="bars">{''.join(f'<div class="bar" style="grid-template-columns:9em minmax(0,1fr) 3.4em"><span>{ {"official":"官方紀錄","news":"新聞查證","official+news":"官方＋新聞"}[k]}</span><i style="width:{v / max(srcs.values()) * 100:.1f}%"></i><b>{v}</b></div>' for k, v in sorted(srcs.items(), key=lambda x: -x[1]))}
  <div class="bar" style="grid-template-columns:9em minmax(0,1fr) 3.4em"><span>司法資料</span><i style="width:0"></i><b>0</b></div></div>
  <p style="font-size:13px;color:var(--mute);margin-bottom:0">司法資料（裁判書、法拍公告）尚在確認授權，目前未收錄。</p></div>
 </div>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">22 縣市</p><h2>縣市快速查詢</h2></div><a class="more" href="{rel(path, 'city/')}">所有縣市頁 {ic('arrow-right','ic sm')}</a></div>
 <div class="cgrid">{''.join(f'<a href="{rel(path, "city/" + CNAME[n]["slug"] + "/")}"><b>{n}</b><span class="num">{CBY[n]["total"]}</span><small>筆事件・{sum(1 for t in CNAME[n]["towns"] if TBY[t]["total"])}/{len(CNAME[n]["towns"])} 區有紀錄</small></a>' for n in ORDER)}</div>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">近期事件</p><h2>最近發生、已完成查證的事件</h2></div><a class="more" href="{rel(path, 'events/')}">事件資料庫 {ic('arrow-right','ic sm')}</a></div>
 <div class="grid g3">{''.join(ev_card(r, path) for r in recent)}</div>
</div></section>
<section class="blk"><div class="wrap grid g2">
 <div class="card"><p class="eyebrow">購屋查證指南</p><h2>買屋、租屋前的四個步驟</h2>
  <ol class="steps"><li>在本站用<b>路名</b>與<b>鄉鎮市區</b>查詢，年份選全部。</li><li>請屋主在<b>建物現況確認書</b>書面勾選是否曾發生非自然死亡。</li><li>向管理員、管委會或里長詢問社區過去狀況。</li><li>比對實價登錄，同社區明顯偏低的成交要追問原因。</li></ol>
  <a class="btn pri" href="{rel(path, 'guide/')}">完整查證指南 {ic('arrow-right','ic sm')}</a></div>
 <div class="card"><p class="eyebrow">資料透明度</p><h2>每一筆都有來源</h2>
  <ul style="padding-left:20px;margin:0 0 16px"><li><b>A 官方紀錄</b>：內政部消防署火災事件資料（2013–2024）與災情公告（2018 起）。</li><li><b>B 多方查證</b>：兩個以上獨立媒體報導；同一新聞稿轉載只算一個。</li><li><b>C 單一來源</b>：只顯示到縣市，避免錯誤標記。</li><li>官方紀錄與新聞重複時合併為一筆，不重複計算。</li></ul>
  <a class="btn" href="{rel(path, 'methodology/')}">資料來源及涵蓋率 {ic('arrow-right','ic sm')}</a> <a class="btn" href="{rel(path, 'report/')}">回報錯誤</a></div>
</div></section>
<section class="blk"><div class="wrap"><div class="card brandbox" id="brandBox">
 <div><p class="eyebrow">Simon 房產風險觀察</p><h2>用資料看房產風險，不用恐懼看房子</h2><p style="color:var(--mute);margin:0">本站由 Simon 房產情報站維護。查詢永久免費、不需要留下 Email。電子報「Simon 房產風險觀察」正在準備中，開放後會在這裡提供訂閱（需雙重確認、可隨時退訂）；在那之前，可以追蹤 Simon 的粉絲專頁與 YouTube 取得更新。</p></div>
 <div style="display:flex;flex-wrap:wrap;gap:8px"><a class="btn pri" href="https://www.facebook.com/simonchao888/" rel="noopener" target="_blank">{ic('external-link','ic sm')}Facebook 粉絲專頁</a><a class="btn" href="https://www.youtube.com/@simonhouse168" rel="noopener" target="_blank">{ic('external-link','ic sm')}YouTube 頻道</a><a class="btn" href="{MAIN}">新竹房產情報站</a></div>
</div></div></section>'''
    ld = [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': BRAND, 'alternateName': BRAND_EN, 'url': BASE_URL,
           'potentialAction': {'@type': 'SearchAction', 'target': BASE_URL + 'events/?q={q}', 'query-input': 'required name=q'}},
          {'@context': 'https://schema.org', '@type': 'Organization', 'name': BRAND, 'url': BASE_URL, 'parentOrganization': {'@type': 'Organization', 'name': '新竹房產情報站', 'url': MAIN}}]
    page(path, layout(path, f'{BRAND}｜買房之前，先查歷史', f'全台 22 縣市凶宅與房產歷史事故查詢：以縣市、鄉鎮市區或路名查詢有官方或新聞來源的致死火災、一氧化碳中毒與命案紀錄，共 {T["events"]:,} 筆，每筆附來源。',
        body, scripts=['assets/home.js'], jsonld=ld))

# =================== 縣市 ===================
def build_cities():
    path = 'city/'
    body = f'''<section class="blk"><div class="wrap"><p class="eyebrow">縣市資料</p><h1>全台 22 縣市資料</h1>
<p class="lede">每個縣市頁面列出資料涵蓋期間、已收錄事件、各鄉鎮市區分布與資料限制。行政區索引完整，不代表事件資料完整。</p>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>縣市</th><th class="n">已收錄</th><th class="n">A 官方</th><th class="n">B 多方查證</th><th class="n">C 單一來源</th><th class="n">有紀錄的鄉鎮市區</th><th class="n">可定位到路段</th><th>資料年份</th></tr></thead><tbody>
{''.join(f'<tr><td><a href="{rel(path, "city/" + CNAME[n]["slug"] + "/")}">{n}</a></td><td class="n">{CBY[n]["total"]}</td><td class="n">{CBY[n]["A"]}</td><td class="n">{CBY[n]["B"]}</td><td class="n">{CBY[n]["C"]}</td><td class="n">{sum(1 for t in CNAME[n]["towns"] if TBY[t]["total"])}/{len(CNAME[n]["towns"])}</td><td class="n">{CBY[n]["road"]}</td><td>{(str(CBY[n]["earliest"]) + "–" + str(CBY[n]["latest"])) if CBY[n]["earliest"] else "—"}</td></tr>' for n in ORDER)}
</tbody></table></div></div></section>'''
    page(path, layout(path, '全台 22 縣市凶宅與房產事故資料', '全台 22 縣市的凶宅與房產歷史事故收錄狀況：各縣市事件數、查證等級、鄉鎮市區分布與資料限制。', body, crumbs=[('city/', '縣市資料')]))
    for n in ORDER:
        c = CNAME[n]; s = CBY[n]; slug = c['slug']; p = f'city/{slug}/'
        feats = [f for f in GT['features'] if f['properties']['city'] == n]
        tcounts = {t: TBY[t]['total'] for t in c['towns']}
        svg, br = choropleth(feats, tcounts, 'code', lambda f: f['properties']['name'], href=lambda f: rel(p, 'events/') + '?district=' + f['properties']['code'], w=520)
        rows = [r for r in ROWS if r[COLS['slug']] == slug]
        yrs = [dict(year=int(y), count=v, scope=('official_complete' if 2013 <= int(y) <= 2024 else 'official_partial' if int(y) >= 2025 else 'news_only')) for y, v in s['years'].items()]
        towns_tbl = ''.join(f'<tr><td><a href="{rel(p, "events/")}?district={t}">{E(TOWNS[t]["name"])}</a></td><td class="n">{TBY[t]["total"]}</td><td class="n">{TBY[t]["A"] + TBY[t]["B"]}</td><td class="n">{TBY[t]["road"]}</td><td>{(str(TBY[t]["earliest"]) + "–" + str(TBY[t]["latest"])) if TBY[t]["earliest"] else "—"}</td></tr>' for t in sorted(c['towns'], key=lambda t: (-TBY[t]['total'], TOWNS[t]['name'])))
        types = ''.join(f'<span class="tag">{TYPE_L[k]} {v}</span> ' for k, v in sorted(s['types'].items(), key=lambda x: -x[1]))
        with_ev = sum(1 for t in c['towns'] if TBY[t]['total'])
        intro = (f'{n}目前收錄 {s["total"]} 筆有來源的事件，分布在 {with_ev} 個鄉鎮市區（全縣市共 {len(c["towns"])} 個）。'
                 + (f'其中 {s["A"]} 筆來自內政部消防署官方紀錄，{s["B"]} 筆經兩個以上獨立媒體查證，{s["C"]} 筆只有單一新聞來源（只顯示到縣市）。' if s['total'] else '目前沒有符合收錄條件的事件。')
                 + (f'資料年份為 {s["earliest"]}–{s["latest"]} 年；{s["road"]} 筆可定位到路段。' if s['earliest'] else ''))
        latest = ''.join(ev_card(r, p) for r in rows[:12])
        low = s['total'] < 5
        cover = outline_svg(feats, 240, 'fill:rgba(255,255,255,.08);stroke:#5EEAD4;stroke-width:1')
        body = f'''<section class="hero"><div class="wrap" style="padding-top:32px;padding-bottom:32px">
 <div><p class="eyebrow" style="color:#5EEAD4">縣市資料｜{c["en"]}</p><h1>{n}凶宅與房產事故資料</h1><p class="lede">{E(intro)}</p>
  <div class="chips"><a class="chip" href="{rel(p, "events/")}?city={slug}">{ic('database','ic sm')}查看全部事件</a><a class="chip" href="{rel(p, "map/")}?city={slug}">{ic('map','ic sm')}在地圖上看</a></div></div>
 <div class="hero-art">{cover}</div></div></section>
<section class="blk"><div class="wrap">
 <div class="grid g4">{''.join(f'<div class="card kpi"><b class="num">{fmt(v)}</b><span>{t}</span></div>' for v, t in ((s["total"], "已收錄事件"), (s["A"] + s["B"], "已查證（A+B）"), (f"{with_ev}/{len(c['towns'])}", "有紀錄的鄉鎮市區"), (s["road"], "可定位到路段")))}</div>
 <p style="font-size:13px;color:var(--mute)">資料整理至 {DATA_AS_OF}，資料版本 {VERSION}。事件類型：{types or "—"}</p>
</div></section>
<section class="blk"><div class="wrap grid g2" style="align-items:start">
 <div class="card"><h2 style="font-size:20px">各鄉鎮市區分布</h2>{svg}{legend_html(br)}<p style="font-size:12px;color:var(--mute)">點選行政區可查看該區事件。只有能對應到鄉鎮市區的事件會計入；C 級事件只顯示到縣市。</p></div>
 <div class="card"><h2 style="font-size:20px">歷年收錄件數</h2>{year_bars(yrs) if yrs else '<div class="empty">目前沒有資料</div>'}</div>
</div></section>
<section class="blk"><div class="wrap"><h2>鄉鎮市區快速查詢</h2><div class="tbl-wrap" style="max-height:520px"><table class="tbl"><thead><tr><th>鄉鎮市區</th><th class="n">已收錄</th><th class="n">已查證</th><th class="n">可定位到路段</th><th>資料年份</th></tr></thead><tbody>{towns_tbl}</tbody></table></div></div></section>
<section class="blk"><div class="wrap"><div class="sec-head"><h2>最近的公開事件</h2><a class="more" href="{rel(p, "events/")}?city={slug}">全部 {s["total"]} 筆 {ic('arrow-right','ic sm')}</a></div>
 {('<div class="grid g3">' + latest + '</div>') if latest else '<div class="empty">目前資料庫尚未收錄符合條件的事件，不代表該區域從未發生事故。</div>'}</div></section>
<section class="blk"><div class="wrap grid g2">
 <div class="card"><h2 style="font-size:20px">資料來源及限制</h2><ul style="padding-left:20px;margin:0"><li>2013–2024 年：消防署火災事件資料（完整年度，但沒有建物用途，不一定是住宅）。</li><li>2025 年起：只有消防署公告的重大事件。</li><li>非火災命案：新聞逐案查證，{n}{"已系統整理" if n == "新竹市" else "仍在補充中"}。</li><li>1990–2012 年、司法資料：尚未收錄。</li></ul></div>
 <div class="card"><h2 style="font-size:20px">在{n}買屋、租屋前</h2><p>查詢只是第一步。請以建物現況確認書書面確認，並向管委會或里長詢問。</p><a class="btn pri" href="{rel(p, "guide/")}">購屋查證指南</a> <a class="btn" href="{rel(p, "report/")}">回報資料錯誤</a></div>
</div></section>'''
        ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{n}房產歷史事故資料（{BRAND}）', 'description': intro, 'url': BASE_URL + p,
               'creator': {'@type': 'Organization', 'name': BRAND}, 'license': 'https://data.gov.tw/license', 'spatialCoverage': n,
               'temporalCoverage': f'{s["earliest"]}/{s["latest"]}' if s['earliest'] else None, 'dateModified': DATA_AS_OF,
               'isBasedOn': ['https://data.gov.tw/dataset/13764']}]
        page(p, layout(p, f'{n}凶宅查詢與房產事故資料', f'{n}凶宅與房產歷史事故查詢：{s["total"]} 筆有來源的事件、{with_ev} 個鄉鎮市區分布、歷年統計與資料限制。', body,
            crumbs=[('city/', '縣市資料'), (p, n)], active='city/', noindex=low, jsonld=ld, scripts=[]))

# =================== 事件資料庫 ===================
def filters_html(prefix):
    return f'''<div class="fld"><span>關鍵字（路名、鄉鎮市區）</span><input type="search" id="{prefix}q" placeholder="例如：慈雲路、中和區" autocomplete="off"></div>
<div class="pair"><label class="fld"><span>縣市</span><select id="{prefix}city"><option value="">全國</option>{''.join(f'<option value="{CNAME[n]["slug"]}">{n}</option>' for n in ORDER)}</select></label>
<label class="fld"><span>鄉鎮市區</span><select id="{prefix}district" disabled><option value="">全部</option></select></label></div>
<label class="fld"><span>事件類型</span><select id="{prefix}type"><option value="">全部類型</option>{''.join(f'<option value="{k}">{v}</option>' for k, v in TYPE_L.items())}</select></label>
<div class="pair"><label class="fld"><span>年份起</span><select id="{prefix}y0"></select></label><label class="fld"><span>年份迄</span><select id="{prefix}y1"></select></label></div>
<div class="pair"><label class="fld"><span>資料來源</span><select id="{prefix}src"><option value="">全部</option><option value="official">官方紀錄</option><option value="news">新聞查證</option><option value="both">官方＋新聞</option></select></label>
<label class="fld"><span>查證等級</span><select id="{prefix}lvl"><option value="">全部</option><option value="A">A 官方紀錄</option><option value="B">B 多方查證</option><option value="C">C 單一來源</option><option value="AB">A＋B</option></select></label></div>
<label class="fld"><span>住宅關聯性</span><select id="{prefix}rel"><option value="">全部</option><option value="confirmed">住宅（已確認）</option><option value="likely">可能涉及住宅</option><option value="unknown">建物用途不明</option><option value="not_residential">非住宅／戶外</option></select></label>'''

def build_events():
    path = 'events/'
    body = f'''<section class="blk" style="padding-top:24px"><div class="wrap">
<p class="eyebrow">歷史事件資料庫</p><h1>查詢歷史事件</h1>
<p class="lede">共 {T["events"]:,} 筆。篩選條件會同步到網址，可以直接分享查詢結果。</p>
<div class="grid" style="grid-template-columns:320px minmax(0,1fr);align-items:start" id="evGrid">
<details class="card" style="position:sticky;top:80px" id="evFilters" aria-label="篩選條件"><summary>{ic('sliders-horizontal','ic sm')}篩選條件<span id="f-count" class="mute" style="font-weight:400"></span><span class="fchev" style="margin-left:auto">{ic('chevron-down','ic sm')}</span></summary><div class="fbody">{filters_html('f-')}
<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" id="f-reset">清除條件</button><button class="btn sm" type="button" id="f-share">{ic('share-2','ic sm')}複製查詢連結</button></div></div></details><script>if(innerWidth>900)document.getElementById('evFilters').open=true</script>
<div><div class="vtabs" id="vtabs" role="tablist" aria-label="資料視圖"><button type="button" role="tab" data-view="">全部 <b>{T["events"]:,}</b></button><button type="button" role="tab" data-view="residential">已確認住宅相關 <b>{T["view_residential"]:,}</b></button><button type="button" role="tab" data-view="unknown_use">建物用途不明 <b>{T["view_unknown_use"]:,}</b></button><button type="button" role="tab" data-view="non_residential">非住宅／公共空間／戶外 <b>{T["view_non_residential"]:,}</b></button></div>
<p class="mute" style="font-size:13px;margin:0 0 12px">「全部」會把已確認住宅相關的事件排在最前面，其次是用途不明，最後是非住宅。</p>
<div id="evStatus" aria-live="polite" style="margin-bottom:12px"><div class="sk" style="height:20px;width:40%"></div></div>
<div id="evList" class="grid" style="gap:12px"><div class="sk" style="height:120px"></div><div class="sk" style="height:120px"></div><div class="sk" style="height:120px"></div></div>
<nav id="evPager" style="display:flex;gap:8px;justify-content:center;margin-top:16px" aria-label="分頁"></nav></div></div>
<noscript><p class="note">此頁需要 JavaScript 進行篩選。各縣市的事件也可以在<a href="{rel(path, 'city/')}">縣市資料頁</a>瀏覽。</p></noscript>
</div></section>
<style>@media (max-width:900px){{#evGrid{{grid-template-columns:minmax(0,1fr)!important}}#evFilters{{position:static!important}}}}</style>'''
    page(path, layout(path, '歷史事件資料庫｜全台凶宅與房產事故查詢', f'依縣市、鄉鎮市區、路名、年份、事件類型、資料來源與查證等級查詢全台 {T["events"]:,} 筆房產歷史事故紀錄。', body,
        crumbs=[('events/', '歷史事件資料庫')], scripts=['assets/filters.js', 'assets/events.js']))

# =================== 事件證據卡（每筆事件一個預先產生的 HTML 頁）===================
def build_event_pages():
    n_index = 0
    for c in COUNTIES:
        f = SITE_ROOT / 'data' / 'events' / f"{c['slug']}.json"
        if not f.exists(): continue
        for e in json.loads(f.read_text(encoding='utf-8')):
            eid = e['event_id']; path = f'event/{eid}/'
            dn = {'day': '', 'month': '（只知道月份）', 'year': '（只知道年份）', 'notice_date': '（公告日，事件日期未載明）'}.get(e['date_precision'], '')
            dims = ''.join(f'<tr><th scope="row">{n}</th><td><span class="ev-val ev-{e["evidence"][k]["value"]}">{VAL_L[e["evidence"][k]["value"]]}</span></td><td>{E(e["evidence"][k]["note"])}</td></tr>' for k, n in DIM_L)
            srcs = ''.join(f'<li><span class="tag">{SRC_KIND_L.get(s_["kind"], s_["kind"])}</span> <a href="{E(s_["url"])}" target="_blank" rel="noopener nofollow">{E(s_["publisher"])}｜{E(s_["title"])}</a>{(" <small>" + E(s_["date"]) + "</small>") if s_.get("date") else ""}</li>' for s_ in e['sources'])
            merged = f'<p class="mute" style="font-size:13px">本筆由官方紀錄與新聞查證紀錄合併而成（原始識別碼：{E("、".join(e["merged_from"]))}），只計算一次。</p>' if e.get('merged_from') else ''
            cav = f'<div class="note"><b>資料限制：</b>{E(e["caveat"])}</div>' if e.get('caveat') else ''
            area_q = ('district=' + e['district_code']) if e.get('district_code') else ('city=' + c['slug'])
            body = f'''<section class="blk" style="padding-top:24px"><div class="wrap" style="max-width:880px">
<p class="eyebrow">事件證據卡</p><h1 style="font-size:clamp(24px,3.4vw,36px)">{E(e["public_location_label"])}</h1>
<p class="lede">{E(e["public_summary"])}</p>
<div class="card ecard"><dl class="efacts">
<div><dt>事件日期</dt><dd>{E(e["event_date"] or "不明")}{dn}</dd></div>
<div><dt>公開位置</dt><dd>{E(e["public_location_label"])}<small>精度：{PREC_L[e["location_precision"]]}（不含門牌、樓層）</small></dd></div>
<div><dt>事件類型</dt><dd>{TYPE_L[e["event_type"]]}</dd></div>
<div><dt>資料視圖</dt><dd><span class="tag v-{e["view"]}">{VIEW_L[e["view"]]}</span><small>{VIEW_D[e["view"]]}</small></dd></div>
<div><dt>最後查證</dt><dd>{E(e["last_verified_at"])}</dd></div>
<div><dt>紀錄版本</dt><dd>更新 {E(e["updated_at"])}<small>首次收錄 {E(e["created_at"])}</small></dd></div>
</dl></div>
<h2>證據狀態</h2>
<p class="mute" style="font-size:14px">每個項目依來源實際記載判定，不是 AI 評分。官方來源不代表每個欄位都已查證。</p>
<div class="tblwrap"><table class="tbl etbl"><thead><tr><th>項目</th><th>狀態</th><th>依據</th></tr></thead><tbody>{dims}</tbody></table></div>
<h2>原始來源（{len(e["sources"])}）</h2><ul class="esrc">{srcs}</ul>{merged}{cav}
<div class="note"><b>法律認定：</b>未經法律認定。收錄紀錄不等於這個地點是法律上的凶宅；是否構成交易上應告知的情形，須依個案與契約判斷。</div>
<p class="mute" style="font-size:13px">事件識別碼：<code>{E(eid)}</code>。這個網址固定不變，可以引用。</p>
<div class="act" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><a class="btn" href="{rel(path, "events/")}?{area_q}">{ic("list","ic sm")}同區其他事件</a><a class="btn" href="{rel(path, "map/")}?{area_q}">{ic("map","ic sm")}地圖上看</a><a class="btn" href="{MAIN}feedback/?from=/risk-map/event/{E(eid)}/&event={E(eid)}">{ic("message-square-warning","ic sm")}回報錯誤或申請更正</a></div>
</div></section>'''
            # 只有「官方＋新聞」或兩家以上獨立媒體、且不是單一來源的事件才開放搜尋引擎索引
            index = e['evidence']['independence']['value'] == 'confirmed' and e['verification_level'] != 'C'
            n_index += index
            title = f'{e["public_location_label"]} {e["event_date"] or ""} {TYPE_L[e["event_type"]]}｜事件證據卡'
            page(path, layout(path, title, f'{e["public_summary"]} 來源 {len(e["sources"])} 個；{VIEW_L[e["view"]]}；未經法律認定。'[:150], body,
                 crumbs=[('events/', '歷史事件資料庫'), (path, e['public_location_label'])], noindex=not index, active='events/'))
    return n_index

# =================== 地圖 ===================
def map_prerender(n=8):
    import html as H
    C = {c: i for i, c in enumerate(IDX['columns'])}
    out = []
    for r in IDX['rows'][:n]:
        out.append(f'<button class="mitem" type="button" data-id="{H.escape(r[C["id"]])}"><small><span class="badge lv{r[C["level"]]}">{r[C["level"]]}</span> {TYPE_L[r[C["type"]]]}・{H.escape(r[C["date"]] or "")}</small><b>{H.escape(r[C["label"]])}</b><small>{REL_L[r[C["relevance"]]]}</small></button>')
    return ''.join(out)

def build_map():
    path = 'map/'
    head = f'<link rel="preload" as="style" href="{vsrc(path, "assets/vendor/maplibre-gl.css")}" onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet" href="{vsrc(path, "assets/vendor/maplibre-gl.css")}"></noscript>'
    body = f'''<h1 class="visually-hidden">全台互動地圖</h1>
<div class="mapapp" id="mapApp">
 <aside class="mpanel" id="mpanel" aria-label="查詢與結果">
  <div class="mhandle" id="mhandle" role="button" tabindex="0" aria-label="展開或收合結果面板"><span></span></div>
  <div class="mtop"><div class="fld" style="flex:1"><label class="visually-hidden" for="m-q">搜尋</label><input type="search" id="m-q" placeholder="搜尋路名、鄉鎮市區" autocomplete="off"></div>
   <button class="btn sm" type="button" id="m-ftoggle" aria-expanded="false" aria-controls="m-filters">{ic('sliders-horizontal','ic sm')}篩選</button></div>
  <div id="m-filters" class="mfilters" hidden>{filters_html('m-').split('</div>', 1)[1]}
   <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="m-bbox"> 只列出目前地圖畫面內的事件</label>
   <div style="display:flex;gap:8px"><button class="btn sm" type="button" id="m-reset">清除條件</button></div></div>
  <div class="mstat" id="mstat" aria-live="polite"><b class="num">{T["events"]:,}</b> 筆</div>
  <div class="mlist" id="mlist">{map_prerender()}</div>
 </aside>
 <div class="mapwrap"><div id="map" role="application" aria-label="可縮放的全台事件分色地圖"></div>
  <div class="mtools">
   <details class="card mlayers" id="mlayers" open style="padding:12px"><summary style="font-size:13px;display:flex;gap:6px;align-items:center;font-weight:700;cursor:pointer">{ic('layers','ic sm')}圖層</summary>
    <label><input type="radio" name="layer" value="county" checked> 縣市分色圖</label><label><input type="radio" name="layer" value="district"> 鄉鎮市區分色圖</label>
    <label><input type="checkbox" id="m-timeline"> 年度時間軸</label>
    <details><summary style="font-size:12px">尚未開放的圖層</summary><p style="font-size:12px;margin:4px 0;color:var(--mute)">事件群聚、熱力圖：公開資料只到路段，沒有可公開的精確座標，不能用行政區中心點假裝事故位置。<br>街道底圖、衛星圖：需要合法授權的圖磚服務（見資料來源頁）。</p></details>
   </details>
   <div class="mjump"><button class="btn sm" data-jump="tw" type="button">{ic('locate-fixed','ic sm')}全台</button><button class="btn sm" data-jump="ph" type="button">澎湖</button><button class="btn sm" data-jump="km" type="button">金門</button><button class="btn sm" data-jump="lj" type="button">連江</button><button class="btn sm" id="m-share" type="button">{ic('share-2','ic sm')}分享</button></div>
  </div>
  <div class="mtime card" id="mtime" hidden><button class="btn sm" id="m-play" type="button" aria-label="播放年度變化">▶</button><input type="range" id="m-year" min="2010" max="2026" step="1" aria-label="年份"><b id="m-yearlab" class="num"></b></div>
  <div class="mlegend card" id="mlegend"></div>
  <div class="mdetail card" id="mdetail" hidden></div>
  <p class="mattr">行政區界：內政部國土測繪中心｜事件：內政部消防署、新聞查證（台灣凶宅資料研究所）</p>
 </div>
</div>
<style>
main.mapmain{{padding:0}}
.mapapp{{display:grid;grid-template-columns:360px minmax(0,1fr);height:calc(100vh - 64px);height:calc(100dvh - 64px)}}
.mpanel{{background:var(--card);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}}
.mtop{{display:flex;gap:8px;padding:12px;border-bottom:1px solid var(--line);align-items:center}}
.mfilters{{padding:12px;display:grid;gap:10px;border-bottom:1px solid var(--line);max-height:55vh;overflow:auto}}
.mstat{{padding:8px 12px;font-size:13px;color:var(--mute);border-bottom:1px solid var(--line)}}
.mlist{{overflow:auto;padding:8px;display:grid;gap:8px;align-content:start;flex:1}}
.mitem{{border:1px solid var(--line);border-radius:10px;padding:10px 12px;cursor:pointer;background:var(--card);text-align:left;font:inherit;color:inherit;width:100%}}
.mitem:hover,.mitem.on{{border-color:var(--teal);box-shadow:0 0 0 2px rgba(15,118,110,.15)}}
.mitem b{{display:block;font-size:15px}}.mitem small{{color:var(--mute);font-size:12px}}
.mapwrap{{position:relative;min-height:0}}#map{{position:absolute;inset:0;background:var(--bg)}}
.mtools{{position:absolute;top:12px;right:12px;display:grid;gap:8px;justify-items:end;z-index:5;pointer-events:none}}.mtools>*{{pointer-events:auto}}
.mlayers{{font-size:14px;min-width:200px}}.mlayers[open]{{display:grid;gap:6px}}.mlayers label{{display:flex;gap:8px;align-items:center;min-height:28px}}
.mjump{{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;max-width:360px}}
.mtime{{position:absolute;left:50%;transform:translateX(-50%);bottom:16px;display:flex;gap:12px;align-items:center;padding:10px 16px;z-index:5;width:min(520px,90%)}}.mtime input{{flex:1}}
.mlegend{{position:absolute;left:12px;bottom:16px;padding:10px 12px;z-index:5;max-width:280px}}
.mdetail{{position:absolute;top:12px;left:12px;width:min(340px,calc(100% - 24px));max-height:calc(100% - 140px);overflow:auto;z-index:6}}
.mhandle{{display:none}}
body.full .bnav{{display:none}}body.full{{padding-bottom:0}}
.maplibregl-ctrl-bottom-right{{bottom:0}}
@media (max-width:760px){{
 .mapapp{{display:block;position:relative;height:calc(100dvh - 64px)}}
 .mapwrap{{position:absolute;inset:0}}
 .mpanel{{position:absolute;left:0;right:0;bottom:0;z-index:8;border-radius:16px 16px 0 0;border:1px solid var(--line);box-shadow:0 -8px 24px rgba(0,0,0,.15);height:30%;transition:height .25s}}
 .mpanel.half{{height:58%}}.mpanel.fullh{{height:calc(100% - 8px)}}
 .mhandle{{display:flex;justify-content:center;padding:8px 0 2px;cursor:grab}}.mhandle span{{width:44px;height:5px;border-radius:3px;background:var(--line)}}
 .mtools{{top:8px;right:8px}}.mlayers{{min-width:0}}.mlegend{{display:none}}
 .mjump{{max-width:240px}}.mtime{{bottom:calc(30% + 12px)}}
 .mdetail{{top:auto;bottom:calc(30% + 12px);max-height:40%}}
}}
</style>'''
    page(path, layout(path, '全台互動地圖｜凶宅與房產事故分布', '可縮放、拖曳的全台互動地圖：依縣市與 368 鄉鎮市區顯示已收錄事件分布，支援年份、事件類型、資料來源與查證等級篩選，並可分享查詢條件。', body,
        crumbs=None, scripts=['assets/vendor/maplibre-gl.js', 'assets/filters.js', 'assets/map.js'], head_extra=head, main_cls='mapmain', full=True))

# =================== 統計中心 ===================
CHARTS = [
 ('kpi', '全台已收錄事件數', '不重複事件數（官方與新聞重複者合併為一筆）。'),
 ('county', '22 縣市事件數分布', '依事件所在縣市計算，依件數排序。件數多半反映人口與建物密度。'),
 ('district', '368 鄉鎮市區統計', '只計入能對應到鄉鎮市區的事件（C 級與無法對應者不計）。顯示件數前 20 名，完整表格見下方。'),
 ('year', '歷年事件收錄趨勢', '依事件發生年份。2013–2024 為消防署完整年度；2025 年後只有重大公告，不能與前期比較增減。'),
 ('month', '每月事件數與資料新增', '依事件發生月份計算近 60 個月；只有年份的事件不列入。資料收錄月份另列於圖上與 CSV。'),
 ('type', '事件類型分布', '致死火災、一氧化碳中毒、瓦斯氣爆、刑事命案與其他非自然死亡。'),
 ('source', '官方、新聞及司法資料占比', '依事件的來源組合。司法資料尚未收錄。'),
 ('coverage', '各縣市收錄狀況矩陣', '注意：這是「有收錄紀錄的行政區比例」，不是真實事件的完整率。每個縣市：有紀錄的鄉鎮市區比例、可定位到路段比例、A+B 查證比例、新聞查證件數。'),
 ('heat', '年份與縣市交叉熱力圖', '每格為該縣市該年份的已收錄事件數。'),
 ('level', '查證等級統計', 'A 官方紀錄、B 兩個以上獨立來源、C 單一來源（只顯示到縣市）。D 級不公開。'),
 ('precision', '地理定位精度統計', '公開資料最細只到路段或地標；不提供門牌與座標。'),
 ('relevance', '住宅關聯性', '消防署開放資料沒有建物用途，多數標為「不明」；不能把全部火災視為住宅事故。'),
 ('cause', '官方致死火災起火原因', '消防署火災事件資料 2013–2024 的起火原因分類（已排除自殺）。'),
 ('progress', '全站資料更新進度', '各資料來源目前的匯入狀態。'),
 ('completeness', '歷年官方資料來源完整度', '每一年有哪些官方來源可用。'),
 ('percapita', '每萬人口已收錄事件數', '需要與事件年度一致的人口分母，目前尚未提供。'),
]
def build_stats():
    path = 'statistics/'
    cards = ''.join(f'''<section class="card" id="c-{k}" aria-labelledby="h-{k}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><h2 id="h-{k}" style="font-size:18px;margin:0">{i + 1}. {t}</h2>
<button class="btn sm dl" type="button" data-chart="{k}" aria-label="下載「{t}」的 CSV">{ic('download','ic sm')}CSV</button></div>
<p style="font-size:13px;color:var(--mute);margin:6px 0 10px">定義：{d}</p><div class="chart" data-chart="{k}" style="min-height:{ {"kpi":120,"district":420,"heat":560,"coverage":560,"county":520,"progress":200,"completeness":220,"percapita":80}.get(k, 340)}px"><div class="sk" style="height:100%;min-height:inherit"></div></div>
<p style="font-size:12px;color:var(--mute);margin:8px 0 0">篩選條件：全部已公開事件｜資料更新：{DATA_AS_OF}｜來源：內政部消防署、新聞查證（{BRAND}整理）</p></section>''' for i, (k, t, d) in enumerate(CHARTS))
    towns_tbl = ''.join(f'<tr data-city="{E(t["city"])}"><td>{E(t["city"])}</td><td>{E(t["name"])}</td><td class="n">{t["total"]}</td><td class="n">{t["A"]}</td><td class="n">{t["B"]}</td><td class="n">{t["road"]}</td><td>{(str(t["earliest"]) + "–" + str(t["latest"])) if t["earliest"] else "—"}</td></tr>' for t in sorted(AGG['by_town'], key=lambda t: (ORDER.index(t['city']), -t['total'])))
    body = f'''<section class="blk" style="padding-top:24px"><div class="wrap">
<p class="eyebrow">統計數據中心</p><h1>全台房產歷史事故統計</h1>
<p class="lede">所有圖表與首頁、地圖、縣市頁使用同一份資料（版本 {VERSION}），統計口徑一致。這些數字是本站「已收錄」的事件，不是全台實際凶宅總數，也不是事故發生率；本站不提供縣市危險排行、社區安全分數或凶宅折價率。</p>
<div class="grid" style="gap:16px">{cards}</div>
<section class="card" style="margin-top:16px"><h2 style="font-size:18px">368 鄉鎮市區完整統計表</h2>
<label class="fld" style="max-width:280px;margin-bottom:12px"><span>篩選縣市</span><select id="townCity"><option value="">全部</option>{''.join(f'<option>{n}</option>' for n in ORDER)}</select></label>
<div class="tbl-wrap" style="max-height:560px"><table class="tbl" id="townTbl"><thead><tr><th>縣市</th><th>鄉鎮市區</th><th class="n">已收錄</th><th class="n">A</th><th class="n">B</th><th class="n">可定位到路段</th><th>資料年份</th></tr></thead><tbody>{towns_tbl}</tbody></table></div></section>
</div></section>'''
    ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{BRAND} 全台房產歷史事故聚合統計', 'description': '全台 22 縣市、368 鄉鎮市區已收錄房產歷史事故的聚合統計（不含個資）。',
           'url': BASE_URL + path, 'creator': {'@type': 'Organization', 'name': BRAND}, 'dateModified': DATA_AS_OF, 'spatialCoverage': '台灣',
           'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': BASE_URL + 'data/aggregates.json'}], 'isBasedOn': ['https://data.gov.tw/dataset/13764']}]
    page(path, layout(path, '統計數據中心｜全台凶宅與房產事故統計', f'全台 {T["events"]:,} 筆已收錄房產歷史事故的互動統計：22 縣市、368 鄉鎮市區、歷年趨勢、事件類型、來源占比、查證等級與資料涵蓋率。', body,
        crumbs=[('statistics/', '統計數據中心')], scripts=['assets/vendor/echarts.min.js', 'assets/stats.js'], jsonld=ld))

# =================== 內容頁 ===================
def simple(path, title, desc, h1, eyebrow, content, crumbs_name, noindex=False, jsonld=None):
    body = f'<section class="blk" style="padding-top:24px"><div class="wrap"><p class="eyebrow">{eyebrow}</p><h1>{h1}</h1>{content}</div></section>'
    page(path, layout(path, title, desc, body, crumbs=[(path, crumbs_name)], noindex=noindex, jsonld=jsonld))

def build_guide():
    c = f'''<p class="lede">本站可以幫你查到「有公開來源的歷史事件」，但查不到不代表沒有發生。真正有法律效果的是交易文件上的書面說明。</p>
<div class="grid g2" style="align-items:start"><div class="prose">
<h2>買屋前的查證步驟</h2><ol class="steps">
<li><b>在本站查路名與鄉鎮市區</b>：年份選全部。注意本站只到路段，同一條路可能有上百戶，<b>不能推論某一戶是凶宅</b>。</li>
<li><b>要求書面的「建物現況確認書」</b>：內政部「成屋買賣定型化契約應記載事項」附件的建物現況確認書，要求賣方說明建物<b>專有部分</b>在產權持有期間或之前，是否曾發生兇殺、自殺、一氧化碳中毒或其他非自然死亡。不要只聽口頭說明。</li>
<li><b>看「不動產說明書」</b>：透過仲介買賣時，經紀業者應依「不動產說明書應記載事項」製作說明書並向買方說明。</li>
<li><b>問管委會、管理員、里長</b>：社區過去的事故，鄰里通常比網路清楚。</li>
<li><b>搜尋新聞</b>：用「路名＋火警／命案／一氧化碳」搜尋。</li>
<li><b>比對實價登錄</b>：同社區明顯低於行情的成交，值得追問原因（備註欄有時會註明特殊交易）。</li>
<li><b>看屋時檢查熱水器</b>：屋外型熱水器裝在加窗封閉的陽台，是一氧化碳中毒的常見原因。</li></ol>
<h2>租屋前</h2><ul><li>在本站查詢地址所在路段與鄉鎮市區。</li><li>直接詢問房東；租賃契約可以約定房東說明房屋是否曾發生非自然死亡。</li><li>檢查熱水器位置與通風、有無住宅用火災警報器。</li></ul>
<h2>2026 年 4 月 1 日生效的修正</h2>
<p>內政部修正的「成屋買賣定型化契約應記載事項」（建物現況確認書）與「不動產說明書應記載事項」自 2026 年 4 月 1 日起生效，新增揭露的是太陽光電發電設備、建築能效標示、硬固混凝土氯離子含量檢測標準，以及社區用戶加壓受水設備。<b>關於非自然死亡的揭露項目，這次沒有修正</b>，仍依原有規定。（來源：<a href="https://www.moi.gov.tw/News_Content.aspx?n=4&amp;s=337606" rel="noopener" target="_blank">內政部新聞稿 2026-04-01</a>）</p>
<h2>需要分清楚的幾件事</h2><ul>
<li><b>專有部分 vs 公共空間</b>：確認書問的是專有部分；樓梯間、地下室、走廊、戶外空間發生的事件，本站會另外標示。</li>
<li><b>鄰近事件</b>：同一條路或同一社區曾發生事件，不代表整棟或其他住戶就是凶宅。</li>
<li><b>非住宅建物</b>：店面、工廠、旅館發生的事件，本站標示為非住宅。</li>
<li><b>法律認定</b>：本站所有紀錄都標示「未經法律認定」；個案是否構成瑕疵，需依契約與法院判斷，必要時請諮詢律師。</li></ul>
</div>
<aside class="card" style="position:sticky;top:80px"><h3>{ic('check')} 簽約前檢查清單</h3><ul style="padding-left:20px">
<li>本站路名、鄉鎮市區查詢結果截圖</li><li>建物現況確認書（非自然死亡欄位）已書面勾選</li><li>不動產說明書已說明</li><li>管委會或里長已詢問</li><li>實價登錄行情已比對</li><li>熱水器、警報器已檢查</li></ul>
<a class="btn pri" href="{rel('guide/', 'events/')}">開始查詢 {ic('arrow-right','ic sm')}</a></aside></div>'''
    ld = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': '買房如何查凶宅：購屋與租屋查證指南', 'author': {'@type': 'Organization', 'name': BRAND},
           'publisher': {'@type': 'Organization', 'name': BRAND}, 'dateModified': TODAY, 'mainEntityOfPage': BASE_URL + 'guide/'}]
    simple('guide/', '買房如何查凶宅？購屋與租屋查證指南', '買房、租屋如何查凶宅：本站查詢、建物現況確認書、不動產說明書、管委會與實價登錄的完整查證步驟，以及 2026 年 4 月新制重點。',
           '買房、租屋如何查凶宅', '購屋查證指南', c, '購屋查證指南', jsonld=ld)

def build_methodology():
    srcs = ''.join(f'<tr><td><b>{E(s["name"])}</b>{"<br><a href=" + chr(34) + E(s["url"]) + chr(34) + " rel=noopener target=_blank>" + E(s["url"]) + "</a>" if s.get("url") else ""}</td><td>{E(s.get("period") or "—")}</td><td>{E(s.get("frequency") or "—")}</td><td>{E(s.get("license") or "—")}</td><td>{E(s.get("limits") or "—")}</td><td>{E(s["status"])}</td></tr>' for s in SOURCES)
    cov_by_city = {}
    for r in COV['rows']: cov_by_city.setdefault(r['city'], []).append(r)
    cov = ''.join(f'<details><summary><b>{n}</b>：{sum(1 for r in cov_by_city[n] if r["events"])}/{len(cov_by_city[n])} 個鄉鎮市區有紀錄</summary><div class="tbl-wrap"><table class="tbl"><thead><tr><th>鄉鎮市區</th><th class="n">已收錄</th><th class="n">已查證</th><th class="n">官方</th><th class="n">新聞</th><th class="n">司法</th><th>最早／最新年份</th><th class="n">路段定位比例</th><th class="n">未查證（C）</th></tr></thead><tbody>'
                  + ''.join(f'<tr><td>{E(r["district"])}</td><td class="n">{r["events"]}</td><td class="n">{r["verified"]}</td><td class="n">{r["official"]}</td><td class="n">{r["news"]}</td><td class="n">0</td><td>{r["earliest_year"] or "—"}／{r["latest_year"] or "—"}</td><td class="n">{"—" if r["road_located_share"] is None else str(round(r["road_located_share"] * 100)) + "%"}</td><td class="n">{r["unverified"]}</td></tr>' for r in sorted(cov_by_city[n], key=lambda r: -r['events'])) + '</tbody></table></div></details>' for n in ORDER)
    c = f'''<p class="lede">本站只收錄有公開來源、可查證的事件。以下說明資料從哪裡來、怎麼分級、哪些資料還沒有。</p>
<div class="grid g4" style="margin-bottom:24px">{''.join(f'<div class="card kpi"><b class="num">{v}</b><span>{t}</span></div>' for v, t in ((f"{T['events']:,}", "已公開事件"), (f"{T['districts_with_events']}/{T['districts']}", "有紀錄的鄉鎮市區"), (T['merged'], "合併的重複紀錄"), (0, "司法資料（尚未收錄）")))}</div>
<h2>查證等級</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>等級</th><th>定義</th><th>公開方式</th></tr></thead><tbody>
<tr><td><span class="badge lvA">A</span></td><td>官方原始紀錄（消防署火災事件資料、災情公告）。官方紀錄不等於法律上的凶宅認定。</td><td>公開，最細到路段</td></tr>
<tr><td><span class="badge lvB">B</span></td><td>兩個以上獨立可靠來源交叉驗證。同一新聞稿被多家轉載只算一個來源。</td><td>公開，最細到路段</td></tr>
<tr><td><span class="badge lvC">C</span></td><td>單一可信來源，仍有待確認事項。</td><td>只顯示到縣市</td></tr>
<tr><td><span class="badge">D</span></td><td>來源不足、內容矛盾或未查證通報。</td><td>不公開</td></tr></tbody></table></div>
<h2 style="margin-top:32px">其他分類</h2><ul class="prose">
<li><b>住宅關聯性</b>：已確認住宅、可能涉及住宅（店面兼住家）、建物用途不明（消防署開放資料多為此類）、非住宅／戶外。</li>
<li><b>空間類型</b>：專有部分、公共空間（樓梯間等）、戶外、非住宅建物；能判斷才標示，不推測。</li>
<li><b>地理精度</b>：路段、地標、鄉鎮市區、縣市。不提供門牌、樓層、戶別與座標；不以行政區中心點假裝事故位置；不做隨機偏移。</li>
<li><b>日期精度</b>：日、月、年；少數公告未寫日期時以公告日代替並註明。事件發生日期與本站收錄日期分開統計。</li>
<li><b>去重</b>：同縣市、日期相差一天內、行政區相同、類型相容的官方紀錄與新聞合併為一筆（目前合併 {T["merged"]} 組）。</li>
<li><b>不收錄</b>：自殺事件（公開政策）、網路傳聞、門牌、樓層、死者與家屬姓名、私人聯絡資訊。</li></ul>
<h2 style="margin-top:32px">資料來源登錄</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>來源</th><th>涵蓋期間</th><th>更新頻率</th><th>授權</th><th>限制</th><th>狀態</th></tr></thead><tbody>{srcs}</tbody></table></div>
<h2 style="margin-top:32px">全台 368 鄉鎮市區資料覆蓋矩陣</h2>
<p>行政區索引完整，不等於事件資料完整。所有行政區共同的資料缺口：{"、".join(COV["common_gaps"])}。最近一次蒐集：{COV["last_collected"]}。</p>
<div class="grid" style="gap:8px">{cov}</div>'''
    ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{BRAND} 資料來源與涵蓋率', 'url': BASE_URL + 'methodology/', 'creator': {'@type': 'Organization', 'name': BRAND},
           'dateModified': DATA_AS_OF, 'isBasedOn': ['https://data.gov.tw/dataset/13764', 'https://www.nfa.gov.tw/cht/index.php?code=list&ids=22'],
           'description': '資料來源、查證等級、地理精度定義與 368 鄉鎮市區資料覆蓋矩陣。'}]
    simple('methodology/', '資料來源及涵蓋率', '台灣凶宅資料研究所的資料來源、查證等級（A／B／C）、地理精度、去重與隱私原則，以及全台 368 鄉鎮市區資料覆蓋矩陣。',
           '資料來源、查證方法與涵蓋率', '資料來源及涵蓋率', c, '資料來源及涵蓋率', jsonld=ld)

def build_misc():
    up = [('2026-12-09', 'V2.0 改版預覽', f'網站改版為多頁架構（地圖、統計、事件庫、22 縣市頁）；資料加入查證等級、住宅關聯性與定位精度；官方與新聞重複紀錄合併 {T["merged"]} 組，公開事件數由 1,163 修正為 {T["events"]:,}（不重複計算）。'),
          ('2026-12-08', '正式上線', '台灣房產事件地圖上線於 simonhc.com/risk-map/。'),
          ('2026-12-04', '全國資料匯入', '匯入消防署火災事件資料 2013–2024（1,072 筆，排除自殺）、災情訊息 2025–2026 建物致死火災 45 筆、2018–2024 一氧化碳／氣爆 9 筆；新聞查證 37 筆（新竹市 22、其他 9 縣市 15）；新竹市天府路一氧化碳事件確認為 2022-04-11。'),
          ('2026-12-03', '新竹市新聞查證', '新竹市事件逐案查證，B 級需兩個以上獨立來源。')]
    c = f'''<p class="lede">資料更新、更正與下架都會記錄在這裡。未經審核的新事件不會自動公開。</p>
<div class="grid g3" style="margin-bottom:24px"><div class="card kpi"><b class="num">{DATA_AS_OF}</b><span>資料整理日期</span></div><div class="card kpi"><b class="num">{VERSION}</b><span>資料版本</span></div><div class="card kpi"><b class="num">0</b><span>待審核公開事件</span><small>自動抓取的新公告先進審核佇列</small></div></div>
<ol style="list-style:none;padding:0;display:grid;gap:12px">{''.join(f'<li class="card"><p class="eyebrow" style="margin:0">{d}</p><h2 style="font-size:19px;margin:4px 0">{t}</h2><p style="margin:0">{x}</p></li>' for d, t, x in up)}</ol>
<h2 style="margin-top:32px">自動更新排程（規劃，Asia/Taipei）</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>時間</th><th>工作</th><th>狀態</th></tr></thead><tbody>
<tr><td>每日 06:00</td><td>檢查消防署災情公告與官方資料更新</td><td>程式已完成，待 Mac mini 啟用</td></tr><tr><td>每日 07:00</td><td>分類、去重、來源比對</td><td>程式已完成，待啟用</td></tr>
<tr><td>每日 08:00</td><td>產生待審核事件與資料品質報告</td><td>程式已完成，待啟用</td></tr><tr><td>每日 18:00</td><td>第二次增量更新</td><td>待啟用</td></tr>
<tr><td>每日 23:00</td><td>更新已核准資料的聚合統計、檢查一致性</td><td>待啟用</td></tr><tr><td>每週／每月</td><td>缺口分析、來源健康檢查、備份還原測試</td><td>待啟用</td></tr></tbody></table></div>'''
    simple('updates/', '最新資料更新紀錄', '台灣凶宅資料研究所的資料更新、更正與下架紀錄，以及每日自動更新排程。', '最新資料更新', '更新紀錄', c, '最新資料更新')
    c = f'''<p class="lede">司法資料（裁判書、法拍公告）可以補足新聞與官方紀錄以外的事故，也能幫助了解法院如何看待「凶宅」爭議。這個研究區正在建置，目前<b>尚未收錄任何司法資料</b>。</p>
<div class="grid g2"><div class="card"><h2 style="font-size:20px">規劃蒐集的資料</h2><ul style="padding-left:20px"><li>司法院資料開放平台的裁判書（凶宅、非自然死亡相關的民事爭議）。</li><li>司法院法拍公告中的特殊事項註記。</li></ul>
<h2 style="font-size:20px">為什麼還沒開始</h2><ul style="padding-left:20px"><li>需要先確認司法院資料的授權條款、API 帳號與可再發布範圍。</li><li>裁判書中的地址已依法遮蔽，本站<b>不會</b>用其他資料拼湊還原私人位置。</li><li>不繞過任何驗證或存取限制。</li></ul></div>
<div class="card"><h2 style="font-size:20px">上線後的呈現方式</h2><ul style="padding-left:20px"><li>以研究摘要呈現法院判斷的重點（例如專有部分、告知義務、價差），不公開當事人。</li><li>每篇附裁判字號與官方連結。</li><li>司法個案的認定不會套用到其他房屋。</li></ul><a class="btn" href="{rel('legal/', 'methodology/')}">資料來源登錄</a></div></div>'''
    simple('legal/', '司法實證研究（建置中）', '台灣凶宅相關裁判書與法拍公告的研究區（建置中）：規劃的資料、授權確認進度與呈現原則。', '司法實證研究', '司法實證研究', c, '司法實證研究', noindex=True)
    fb = f'{MAIN}feedback/?from=/risk-map/report/'
    c = f'''<p class="lede">發現錯誤標記、要補充有公開來源的事件，或希望下架某筆資料，都可以通報。可信且具體的錯誤標記會優先處理，先降低公開風險，再完成查證。</p>
<div class="grid g2" style="align-items:start"><div><h2>處理流程</h2><ol class="steps"><li><b>收件</b>：透過意見回饋表單送出，請附事件連結（每筆事件都有「查看來源」連結）與理由。</li>
<li><b>初步評估</b>：若可能錯誤標記住宅，先將該筆<b>暫時下架</b>或降低公開層級。</li><li><b>查證</b>：比對官方紀錄與原始報導，必要時聯繫提供者補充資料。</li>
<li><b>處理結果</b>：更正、維持或永久下架，並記錄在更新紀錄（不公開通報者身分）。</li></ol></div>
<div class="card"><h2 style="font-size:20px">送出通報</h2><p>請說明：事件連結或路段、錯誤內容、正確資訊與公開來源（若有）。請勿提供他人的個人資料。</p>
<a class="btn pri" href="{fb}">{ic('message-square-warning','ic sm')}前往通報表單</a><p style="font-size:13px;color:var(--mute);margin-bottom:0">表單由新竹房產情報站提供；本站不要求你留下聯絡方式。</p></div></div>'''
    simple('report/', '資料更正及通報', '資料更正、補充與下架通報：處理流程（收件、暫時下架、查證、處理結果）與通報表單。', '資料更正及通報', '更正及通報', c, '資料更正及通報')
    c = f'''<div class="grid g2" style="align-items:start"><div class="prose"><p class="lede">{BRAND}（{BRAND_EN}）把分散在政府公開資料與新聞中的房產歷史事故整理成可以查詢、可以查證的資料庫。</p>
<h2>品牌標語</h2><p><b>買房之前，先查歷史。</b>品牌核心：<b>看懂價差，先算風險。</b></p>
<h2>我們的原則</h2><ul><li>每一筆都附來源；查不到不代表沒有發生。</li><li>不公開門牌、樓層、當事人；不收錄自殺事件。</li><li>不做恐懼行銷，不提供危險排行、社區安全分數或凶宅折價率。</li><li>查詢免費，不需要留下 Email。</li></ul>
<h2>由誰維護</h2><p>{POWERED}。Simon 哥自 2010 年起在新竹全職投資中古屋，累積真實交易 250 間以上；本站是 Simon 房產情報站的公益資料專案。</p><h2>資料與元件授權</h2><p>事故資料：內政部消防署（政府資料開放授權條款第 1 版）與新聞查證；行政區界：內政部國土測繪中心開放資料。開源元件：MapLibre GL JS（BSD-3-Clause）、Apache ECharts（Apache-2.0）、Lucide 圖示（ISC），授權全文附於網站 assets/vendor/。</p></div>
<div class="card"><h3>相關連結</h3><ul style="padding-left:20px"><li><a href="{MAIN}">新竹房產情報站 simonhc.com</a></li><li><a href="https://www.facebook.com/simonchao888/" rel="noopener" target="_blank">Simon 哥 Facebook 粉絲專頁</a></li><li><a href="https://www.youtube.com/@simonhouse168" rel="noopener" target="_blank">YouTube 頻道</a></li></ul></div></div>'''
    simple('about/', '關於台灣凶宅資料研究所', '台灣凶宅資料研究所（Taiwan Property Incident Observatory）的品牌理念、資料原則與維護團隊。', '關於品牌', '關於品牌', c, '關於品牌')

def build_404():
    body = f'<section class="blk"><div class="wrap"><h1>找不到這個頁面</h1><p class="lede">網址可能已變更。可以從<a href="{rel("", "")}">首頁</a>或<a href="{rel("", "events/")}">事件資料庫</a>重新查詢。</p></div></section>'
    page('404/', layout('404/', '找不到頁面', '找不到這個頁面', body, noindex=True))

# =================== 搜尋索引、sitemap、輸出 ===================
def build_search_index():
    roads = {}
    for r in ROWS:
        if r[COLS['location_precision']] in ('road', 'landmark') and r[COLS['label']]:
            road = r[COLS['label']].replace(r[COLS['city']], '', 1).replace(r[COLS['district']] or '', '', 1)
            if road: roads.setdefault((r[COLS['slug']], road), [0, r[COLS['city']]])[0] += 1
    return dict(c=[[c['slug'], c['name'], CBY[c['name']]['total']] for c in COUNTIES],
                t=[[t['code'], t['city'], t['name'], TBY[t['code']]['total'], CNAME[t['city']]['slug']] for t in AREAS['towns']],
                r=[[slug, city, road, n] for (slug, road), (n, city) in roads.items()])

def write_all():
    build_home(); build_cities(); build_events(); build_event_pages(); build_map(); build_stats(); build_guide(); build_methodology(); build_misc(); build_404()
    keep = {'data', 'geo', 'og.jpg'}
    if OUT.exists():
        for p in OUT.iterdir():
            if p.name in keep: continue
            shutil.rmtree(p) if p.is_dir() else p.unlink()
    OUT.mkdir(parents=True, exist_ok=True)
    if OUT != SITE_ROOT:
        for k in ('data', 'geo'): shutil.copytree(SITE_ROOT / k, OUT / k, dirs_exist_ok=True)
        shutil.copy(SITE_ROOT / 'og.jpg', OUT / 'og.jpg')
    for path, h in PAGES.items():
        f = OUT / path / 'index.html'; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(h, encoding='utf-8')
    # 404 也放一份到 risk-map/404.html 供參考（主站 Worker 使用主站 404）
    shutil.copytree(HERE / 'assets', OUT / 'assets', dirs_exist_ok=True, ignore=shutil.ignore_patterns('icons.svg.txt'))
    vend = OUT / 'assets' / 'vendor'; vend.mkdir(parents=True, exist_ok=True)
    nm = RM / 'node_modules'
    shutil.copy(nm / 'maplibre-gl/dist/maplibre-gl.js', vend); shutil.copy(nm / 'maplibre-gl/dist/maplibre-gl.css', vend); shutil.copy(nm / 'echarts/dist/echarts.min.js', vend)
    shutil.copy(nm / 'maplibre-gl/LICENSE.txt', vend / 'MAPLIBRE-LICENSE.txt'); shutil.copy(nm / 'echarts/LICENSE', vend / 'ECHARTS-LICENSE.txt'); shutil.copy(nm / 'lucide-static/LICENSE', vend / 'LUCIDE-LICENSE.txt')
    (OUT / 'data' / 'search.json').write_text(J(build_search_index()), encoding='utf-8')
    idx_pages = [p for p, h in PAGES.items() if 'noindex' not in h[:2000] and p != '404/']
    sm = ''.join(f'<url><loc>{BASE_URL}{p}</loc><lastmod>{TODAY}</lastmod></url>' for p in sorted(idx_pages))
    (OUT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{sm}</urlset>', encoding='utf-8')
    print(f'pages={len(PAGES)} indexable={len(idx_pages)} out={OUT} staging={STAGING}')

if __name__ == '__main__':
    write_all()
