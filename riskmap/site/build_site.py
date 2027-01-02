#!/usr/bin/env python3
"""凶宅研究所（Property Incident Institute）V3 靜態網站產生器（正式站）。
用法：python3 site/build_site.py [--staging] [--out DIR]
  預設輸出到 simonhc/public/risk-map/（正式網址 https://simonhc.com/risk-map/）
  --staging：站內連結改成明確的 index.html（給 Claude 預覽頁使用）
資料一律讀 public/risk-map/data/（由 pipeline.run build 產生），頁面上的每個數字都來自這份資料。"""
import re, json, math, html, pathlib, shutil, sys, re, datetime
from urllib.parse import quote
HERE = pathlib.Path(__file__).resolve().parent
RM = HERE.parent
SITE_ROOT = RM.parent / 'public' / 'risk-map'
STAGING = '--staging' in sys.argv
OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else SITE_ROOT
BASE_URL = 'https://simonhc.com/risk-map/'
MAIN = 'https://simonhc.com/'
# 品牌（V6 統一）：舊名「台灣凶宅資料研究所」「台灣房產事件研究所」「台灣房產事件地圖」一律改為「凶宅研究所」；網址不變
BRAND = '凶宅研究所'; BRAND_EN = 'Property Incident Institute'; POWERED = 'by SIMON HC ASSET'
PARENT_BRAND = 'SimonHC'; SLOGAN = '買房之前，先查歷史。'; SPIRIT = '看懂價差，先算風險。'
MISSION = '透過公開資料、地理資訊、交易揭露及司法實證研究，降低台灣不動產交易資訊不對稱。'
SEO_TITLE = '凶宅研究所｜全台凶宅地圖、歷史事件統計與司法實證'
SEO_DESC = 'SimonHC 凶宅研究所提供全台房產歷史事件、實價登錄揭露、司法案例研究及免費地圖查詢，協助購屋族與租屋族降低交易資訊不對稱。'
# V3 正式站目前沒有收錄裁判書（司法頁只有研究架構），首頁描述不寫「司法案例研究」，避免與頁面內容不符
SEO_DESC_V3 = 'SimonHC 凶宅研究所提供全台房產歷史事件、實價登錄揭露及免費地圖查詢，並建立凶宅司法實證研究架構，協助購屋族與租屋族降低交易資訊不對稱。'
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
TYPE_L = {'fire':'致死火災','co':'一氧化碳中毒','gas':'瓦斯氣爆','homicide':'刑事命案','suicide':'自殺相關','other':'其他非自然死亡','disclosed':'交易揭露的非自然死亡'}
LV_L = {'A':'A 官方紀錄','B':'B 多方查證','C':'C 單一來源'}
REL_L = {'confirmed':'住宅（已確認）','likely':'可能涉及住宅','unknown':'建物用途不明','not_residential':'非住宅／戶外'}
PREC_L = {'address':'門牌或地號','road':'路段','landmark':'地標','district':'鄉鎮市區','city':'縣市'}
VIEW_L = {'residential':'已確認住宅相關','unknown_use':'建物用途不明','non_residential':'非住宅／公共空間／戶外'}
VIEW_D = {'residential':'來源明確記載事故發生在住宅內','unknown_use':'官方或新聞紀錄沒有記載建物用途，不一定是住宅','non_residential':'來源記載為店面、工廠、公共空間或戶外'}
DIM_L = [('fact','事件事實'),('independence','來源獨立性'),('date','日期精度'),('location','地理定位'),('residential','住宅關聯性'),('cause','原因調查'),('judicial','司法認定')]
VAL_L = {'confirmed':'已確認','partial':'部分確認','unknown':'未知','na':'不適用'}
SRC_KIND_L = {'official_registry':'政府登錄資料','official_dataset':'官方開放資料','official_notice':'官方公告','news':'新聞報導','judicial':'司法資料'}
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
    drawer = ''.join(f'<a href="{rel(path, p)}">{ic(i)}{t}</a>' for p, t, i in NAV + [('legal/', '司法實證研究', 'gavel'), ('research/', '研究報告', 'file-text'), ('report/', '資料更正及通報', 'message-square-warning'), ('policy/', '編輯與資料政策', 'shield-check'), ('about/', '關於品牌', 'info')])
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
    if STAGING: robots += '<meta name="claude:search" content="凶宅研究所 V3 的預覽版網站：可依縣市、鄉鎮市區或路名查詢全台有官方或新聞來源的房產歷史事故，並瀏覽互動分色地圖、統計圖表與 22 縣市資料頁。深海軍藍與青綠色的資料平台風格，類似房產事故資料庫與統計儀表板。">'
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
<div><b style="color:#fff;font-size:16px">{BRAND}</b><p style="margin:8px 0">{BRAND_EN}<br>{POWERED}</p><p style="margin:0">{SLOGAN}{SPIRIT}</p><p style="margin:8px 0 0;font-size:13px">{MISSION}</p></div>
<div><ul><li><a href="{rel(path, 'map/')}">互動地圖</a></li><li><a href="{rel(path, 'statistics/')}">統計數據中心</a></li><li><a href="{rel(path, 'city/')}">縣市資料</a></li><li><a href="{rel(path, 'events/')}">歷史事件資料庫</a></li><li><a href="{rel(path, 'legal/')}">司法實證研究</a></li><li><a href="{rel(path, 'research/')}">研究報告</a></li></ul></div>
<div><ul><li><a href="{rel(path, 'guide/')}">購屋查證指南</a></li><li><a href="{rel(path, 'methodology/')}">資料來源及涵蓋率</a></li><li><a href="{rel(path, 'report/')}">資料更正及通報</a></li><li><a href="{rel(path, 'policy/')}">編輯與資料政策</a></li><li><a href="{rel(path, 'about/')}">關於品牌</a></li><li><a href="{MAIN}">新竹房產情報站 simonhc.com</a></li><li><a href="https://simonhc.com/newsletter/?from=risk-map">訂閱 SIMON HC 研究週報</a></li></ul></div>
<p class="fine">資料版本 {VERSION}，資料整理至 {DATA_AS_OF}。本站資料來自政府公開資料與新聞查證，每筆皆附來源；不公開當事人身分。實價登錄備註的紀錄依政府公開的門牌顯示，其他來源最細到路段。查無紀錄不代表該房屋或區域從未發生事故；收錄紀錄也不等於法律上認定的凶宅。本站資訊僅供參考，不構成法律意見。消防署資料依「政府資料開放授權條款第 1 版」使用。</p>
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

def factband(path):
    f = [(T['events'], '筆已收錄事件', f'每筆都有官方或新聞來源；{T["merged"]} 組重複紀錄已合併，不重複計算'),
         (T['view_residential'], '筆已確認住宅相關', '來源明確記載發生在住宅內'),
         (f'{T["districts_with_events"]}/{T["districts"]}', '有收錄紀錄的鄉鎮市區', '不是事件完整率；沒有紀錄不代表沒有發生'),
         (DATA_AS_OF, '資料整理日期', f'版本 {VERSION}')]
    return '<section class="factband" aria-label="資料庫現況"><div class="wrap">' + ''.join(f'<div class="f"><b class="num">{fmt(v)}</b><span>{t}</span><small>{d}</small></div>' for v, t, d in f) + '</div></section>'

def county_cards(path):
    def card(n):
        c = CNAME[n]; feats = [f for f in GC['features'] if f['properties']['name'] == n]
        svg = outline_svg(feats, 84, 'fill:var(--c2);stroke:var(--teal);stroke-width:1.2')
        res = AGG['by_view_city'].get(n, {}).get('residential', 0)
        return f'<a class="ccard" href="{rel(path, "city/" + c["slug"] + "/")}">{svg}<span><b>{n}</b><small><em class="num">{CBY[n]["total"]:,}</em> 筆已收錄<span><i>住宅相關 <em class="num">{res}</em></i><i>{sum(1 for t in c["towns"] if TBY[t]["total"])}/{len(c["towns"])} 區有紀錄</i></span></small></span></a>'
    return '<div class="ccards six">' + ''.join(card(n) for n in ORDER[:6]) + '</div><div class="ccards">' + ''.join(card(n) for n in ORDER[6:]) + '</div>'

def views_block(path):
    cells = [('', T['events'], '全部已收錄事件', '以下三類加總；不等於全台實際事故數')]
    for k in ('residential', 'unknown_use', 'non_residential'): cells.append((f'?view={k}', T['view_' + k], VIEW_L[k], VIEW_D[k]))
    h = ''.join(f'<a class="card vcell" href="{rel(path, "events/")}{q}"><b class="num">{fmt(v)}</b><span>{t}</span><small>{d}</small></a>' for q, v, t, d in cells)
    h += f'<a class="card vcell" href="{rel(path, "legal/")}"><b class="num">{fmt(T["judicial_cases"])}</b><span>司法實證研究</span><small>裁判書研究尚未收錄資料；案件數不等於事故數</small></a>'
    return f'<p class="eyebrow">資料分類</p><h2>這些紀錄不都是「凶宅」</h2><p class="lede">官方致死火災紀錄多數沒有記載建物用途。本站把事件分成三類分開呈現，查詢時預設把已確認住宅相關的排在最前面。</p><div class="vgrid">{h}</div>'

def ev_card(r, path, show_city=True):
    g = lambda c: r[COLS[c]]
    lv = g('level')
    meta = f'<span class="badge lv{lv}">{LV_L[lv]}</span><span>{E(TYPE_L[g("type")])}</span><span>{ic("calendar","ic sm")} {E(g("date") or "日期不明")}{"（交易日）" if g("date_precision") == "transaction_date" else ""}</span><span class="tag v-{g("view")}">{VIEW_L[g("view")]}</span>'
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
    recent = [r for r in ROWS if r[COLS['level']] in ('A', 'B') and r[COLS['date_precision']] == 'day' and r[COLS['location_precision']] in ('road', 'landmark')][:7]
    srcs = AGG['by_source']
    body = f'''
<section class="hero"><div class="wrap">
 <div>
  <p class="eyebrow" style="color:#5EEAD4">{BRAND}｜{BRAND_EN}</p>
  <h1>買房之前，先查歷史。</h1>
  <p class="lede">全台 22 縣市房產歷史事故與購屋查證資訊。輸入縣市、鄉鎮市區或路名，查詢實價登錄備註揭露的非自然死亡，以及有官方或新聞來源的致死火災、一氧化碳中毒、氣爆與刑事命案紀錄。</p>
  <div class="search" id="heroSearch"><form action="{rel(path, 'events/')}" method="get" role="search">
   <label class="visually-hidden" for="hq">搜尋縣市、鄉鎮市區或路名</label>
   <input id="hq" name="q" type="search" placeholder="輸入縣市、鄉鎮市區或路名，例如：中和區、慈雲路" autocomplete="off" aria-autocomplete="list" aria-controls="hsugg">
   <button type="submit">{ic('search')}<span>查詢</span></button></form>
   <div class="sugg" id="hsugg" role="listbox" hidden></div></div>
  <div class="chips">{''.join(f'<a class="chip" href="{rel(path, "city/" + CNAME[n]["slug"] + "/")}">{n}</a>' for n in ('台北市','新北市','桃園市','台中市','台南市','高雄市','新竹市'))}
   <a class="chip" href="{rel(path, 'map/')}">{ic('map','ic sm')}開啟地圖</a></div>
  <div class="hviews" aria-label="資料分類入口">{''.join(f'<a href="{rel(path, "events/")}?view={k}"><b class="num">{T["view_" + k]:,}</b>{VIEW_L[k]}</a>' for k in VIEW_L)}<a href="{rel(path, 'events/')}?src=registry"><b class="num">{T["registry"]:,}</b>實價登錄備註揭露</a><a href="{rel(path, 'legal/')}"><b class="num">{T["judicial_cases"]}</b>司法實證研究</a></div>
  <p class="hstat"><span><i></i>資料整理至 {DATA_AS_OF}</span><span>每日 07:17 自動檢查消防署公告（新事件經審核才公開）</span></p>
 </div>
 <div class="hero-art" aria-hidden="true"><svg class="tw" viewBox="0 0 {W:.0f} {H:.0f}">{hero_paths}</svg></div>
</div></section>
{factband(path)}
<section class="blk"><div class="wrap">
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
  <h3 style="margin-top:24px">依資料來源</h3><div class="bars">{''.join(f'<div class="bar" style="grid-template-columns:9em minmax(0,1fr) 3.4em"><span>{ {"official":"官方紀錄","news":"新聞查證","official+news":"官方＋新聞","registry":"實價登錄備註"}[k]}</span><i style="width:{v / max(srcs.values()) * 100:.1f}%"></i><b>{v}</b></div>' for k, v in sorted(srcs.items(), key=lambda x: -x[1]))}
  <div class="bar" style="grid-template-columns:9em minmax(0,1fr) 3.4em"><span>司法資料</span><i style="width:0"></i><b>0</b></div></div>
  <p style="font-size:13px;color:var(--mute);margin-bottom:0">司法資料（裁判書、法拍公告）尚在確認授權，目前未收錄。</p></div>
 </div>
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">22 縣市</p><h2>縣市快速查詢</h2></div><a class="more" href="{rel(path, 'city/')}">所有縣市頁 {ic('arrow-right','ic sm')}</a></div>
 {county_cards(path)}
</div></section>
<section class="blk"><div class="wrap">
 <div class="sec-head"><div><p class="eyebrow">近期事件</p><h2>最新查證事件</h2></div><a class="more" href="{rel(path, 'events/')}">事件資料庫 {ic('arrow-right','ic sm')}</a></div>
 <div class="feat"><div class="lead">{ev_card(recent[0], path)}</div>
 <div class="flist">{''.join(f'<a href="{rel(path, "event/" + r[COLS["id"]] + "/")}"><time>{E(r[COLS["date"]])}</time><span><b>{E(r[COLS["label"]])}</b><small>{TYPE_L[r[COLS["type"]]]}・{VIEW_L[r[COLS["view"]]]}・來源 {r[COLS["n_sources"]]}</small></span></a>' for r in recent[1:7])}</div></div>
</div></section>
<section class="blk"><div class="wrap tri">
 <div class="card panel-dark"><p class="eyebrow">購屋查證指南</p><h2 style="color:#fff">買屋、租屋前的四個步驟</h2>
  <ol class="steps"><li>在本站用<b>路名</b>與<b>鄉鎮市區</b>查詢，年份選全部。</li><li>請屋主在<b>建物現況確認書</b>書面勾選是否曾發生非自然死亡。</li><li>向管理員、管委會或里長詢問社區過去狀況。</li><li>比對實價登錄，同社區明顯偏低的成交要追問原因。</li></ol>
  <a class="btn pri" href="{rel(path, 'guide/')}">完整查證指南 {ic('arrow-right','ic sm')}</a></div>
 <div class="stack">
  <div class="card"><p class="eyebrow">司法實證研究</p><h3 style="margin-top:0">法院怎麼看「凶宅」爭議</h3><p style="margin:0 0 12px;color:var(--mute)">研究架構與欄位已定義，裁判書資料尚未收錄（目前 {T["judicial_cases"]} 筆）。案件數不等於事故數。</p><a class="btn sm" href="{rel(path, 'legal/')}">研究架構與進度</a></div>
  <div class="card"><p class="eyebrow">研究方法與資料涵蓋</p><h3 style="margin-top:0">每一筆都有來源，也都有限制</h3><p style="margin:0 0 12px;color:var(--mute)">全資料庫 {T["events"]:,} 筆已做 15 項稽核。2013–2024 為消防署完整火災資料；非火災事件仍以新聞逐案查證。</p><a class="btn sm" href="{rel(path, 'methodology/')}">資料來源及涵蓋</a> <a class="btn sm" href="{rel(path, 'research/')}">研究報告</a> <a class="btn sm" href="{rel(path, 'report/')}">回報錯誤</a></div>
 </div>
</div></section>
<section class="blk"><div class="wrap"><div class="card brandbox" id="brandBox">
 <div><p class="eyebrow">Simon 房產風險觀察</p><h2>用資料看房產風險，不用恐懼看房子</h2><p style="color:var(--mute);margin:0">本站由 {PARENT_BRAND}（Simon HC Asset 資產研究體系）維護。查詢永久免費、不需要留下 Email。電子報「Simon 房產風險觀察」正在準備中，開放後會在這裡提供訂閱（需雙重確認、可隨時退訂）；在那之前，可以追蹤 Simon 的粉絲專頁與 YouTube 取得更新。</p></div>
 <div style="display:flex;flex-wrap:wrap;gap:8px"><a class="btn pri" href="https://www.facebook.com/simonchao888/" rel="noopener" target="_blank">{ic('external-link','ic sm')}Facebook 粉絲專頁</a><a class="btn" href="https://www.youtube.com/@simonhouse168" rel="noopener" target="_blank">{ic('external-link','ic sm')}YouTube 頻道</a><a class="btn" href="{MAIN}">新竹房產情報站</a></div>
</div></div></section>'''
    ld = [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': BRAND, 'alternateName': BRAND_EN, 'url': BASE_URL,
           'potentialAction': {'@type': 'SearchAction', 'target': BASE_URL + 'events/?q={q}', 'query-input': 'required name=q'}},
          {'@context': 'https://schema.org', '@type': 'Organization', 'name': BRAND, 'alternateName': BRAND_EN, 'url': BASE_URL, 'slogan': SLOGAN,
           'parentOrganization': {'@type': 'Organization', 'name': PARENT_BRAND, 'url': MAIN}}]
    page(path, layout(path, SEO_TITLE, SEO_DESC_V3, body, scripts=['assets/home.js'], jsonld=ld))

# =================== 縣市 ===================
def build_cities():
    path = 'city/'
    body = f'''<section class="blk"><div class="wrap"><p class="eyebrow">縣市資料</p><h1>全台 22 縣市資料</h1>
<p class="lede">每個縣市頁面列出資料涵蓋期間、已收錄事件、各鄉鎮市區分布與資料限制。行政區索引完整，不代表事件資料完整。</p>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>縣市</th><th class="n">已收錄</th><th class="n">已確認住宅相關</th><th class="n">A 官方</th><th class="n">B 多方查證</th><th class="n">C 單一來源</th><th class="n">有紀錄的鄉鎮市區</th><th class="n">可定位到路段</th><th>資料年份</th></tr></thead><tbody>
{''.join(f'<tr><td><a href="{rel(path, "city/" + CNAME[n]["slug"] + "/")}">{n}</a></td><td class="n">{CBY[n]["total"]}</td><td class="n">{AGG["by_view_city"].get(n, {}).get("residential", 0)}</td><td class="n">{CBY[n]["A"]}</td><td class="n">{CBY[n]["B"]}</td><td class="n">{CBY[n]["C"]}</td><td class="n">{sum(1 for t in CNAME[n]["towns"] if TBY[t]["total"])}/{len(CNAME[n]["towns"])}</td><td class="n">{CBY[n]["road"]}</td><td>{(str(CBY[n]["earliest"]) + "–" + str(CBY[n]["latest"])) if CBY[n]["earliest"] else "—"}</td></tr>' for n in ORDER)}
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
        vc = AGG['by_view_city'].get(n, {})
        vlinks = ''.join(f'<a class="card vcell" href="{rel(p, "events/")}?city={slug}&amp;view={k}"><b class="num">{vc.get(k, 0):,}</b><span>{VIEW_L[k]}</span><small>{VIEW_D[k]}</small></a>' for k in VIEW_L)
        latest = ''.join(ev_card(r, p) for r in rows[:12])
        low = s['total'] < 5
        cover = outline_svg(feats, 240, 'fill:rgba(255,255,255,.08);stroke:#5EEAD4;stroke-width:1')
        body = f'''<section class="hero"><div class="wrap" style="padding-top:32px;padding-bottom:32px">
 <div><p class="eyebrow" style="color:#5EEAD4">縣市資料｜{c["en"]}</p><h1>{n}凶宅與房產事故資料</h1><p class="lede">{E(intro)}</p>
  <div class="chips"><a class="chip" href="{rel(p, "events/")}?city={slug}">{ic('database','ic sm')}查看全部事件</a><a class="chip" href="{rel(p, "map/")}?city={slug}">{ic('map','ic sm')}在地圖上看</a></div></div>
 <div class="hero-art">{cover}</div></div></section>
<section class="blk"><div class="wrap">
 <div class="grid g4">{''.join(f'<div class="card kpi"><b class="num">{fmt(v)}</b><span>{t}</span></div>' for v, t in ((s["total"], "已收錄事件"), (vc.get("residential", 0), "已確認住宅相關"), (f"{with_ev}/{len(c['towns'])}", "有紀錄的鄉鎮市區"), (s["road"], "可定位到路段")))}</div>
 <p style="font-size:13px;color:var(--mute)">資料整理至 {DATA_AS_OF}，資料版本 {VERSION}。已查證（A+B）{s["A"] + s["B"]} 筆。事件類型：{types or "—"}</p>
 <h2 style="font-size:20px;margin-top:24px">{n}的事件分成三類</h2><div class="vgrid v3">{vlinks}</div>
 <p style="font-size:13px;color:var(--mute);margin-top:8px">多數官方火災紀錄沒有記載建物用途，所以「建物用途不明」不等於住宅。<a href="{rel(p, "statistics/")}?city={quote(n)}">看{n}的完整統計圖表</a></p>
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
<div class="pair"><label class="fld"><span>資料來源</span><select id="{prefix}src"><option value="">全部</option><option value="official">消防署官方紀錄</option><option value="registry">實價登錄備註</option><option value="news">新聞查證</option><option value="both">官方＋新聞</option></select></label>
<label class="fld"><span>查證等級</span><select id="{prefix}lvl"><option value="">全部</option><option value="A">A 官方紀錄</option><option value="B">B 多方查證</option><option value="C">C 單一來源</option><option value="AB">A＋B</option></select></label></div>
<label class="fld"><span>資料視圖</span><select id="{prefix}view"><option value="">全部</option>{''.join(f'<option value="{k}">{v}</option>' for k, v in VIEW_L.items())}</select></label>
<label class="fld"><span>住宅關聯性（細分）</span><select id="{prefix}rel"><option value="">全部</option><option value="confirmed">住宅（已確認）</option><option value="likely">可能涉及住宅</option><option value="unknown">建物用途不明</option><option value="not_residential">非住宅／戶外</option></select></label>'''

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
            dn = {'day': '', 'month': '（只知道月份）', 'year': '（只知道年份）', 'notice_date': '（公告日，事件日期未載明）', 'transaction_date': '（交易日期；事件發生日期沒有記載）'}.get(e['date_precision'], '')
            reg = e.get('registry') or []
            dims = ''.join(f'<tr><th scope="row">{n}</th><td><span class="ev-val ev-{e["evidence"][k]["value"]}">{VAL_L[e["evidence"][k]["value"]]}</span></td><td>{E(e["evidence"][k]["note"])}</td></tr>' for k, n in DIM_L)
            srcs = ''.join(f'<li><span class="tag">{SRC_KIND_L.get(s_["kind"], s_["kind"])}</span> <a href="{E(s_["url"])}" target="_blank" rel="noopener nofollow">{E(s_["publisher"])}｜{E(s_["title"])}</a>{(" <small>" + E(s_["date"]) + "</small>") if s_.get("date") else ""}</li>' for s_ in e['sources'])
            merged = f'<p class="mute" style="font-size:13px">本筆由官方紀錄與新聞查證紀錄合併而成（原始識別碼：{E("、".join(e["merged_from"]))}），只計算一次。</p>' if e.get('merged_from') else ''
            cav = f'<div class="note"><b>資料限制：</b>{E(e["caveat"])}</div>' if e.get('caveat') else ''
            cm = e.get('community')
            community = f'<div><dt>社區名稱</dt><dd>{E(cm["name"])}<small>依據：{E(cm["basis"])}</small></dd></div>' if cm else ''
            regtbl = ''
            if reg:
                KL = {'sale': '買賣', 'rent': '租賃'}; WL = {'D': '記載曾發生', 'DC': '記載發生在公設或屋外', 'S': '用語為疑似或不明確'}
                rows_ = ''.join(f'<tr><td class="num" style="white-space:nowrap">{E(x["trade_date"])}</td><td style="white-space:nowrap">{KL[x["kind"]]}</td><td>{E(x["building_type"] or x["target"] or "—")}</td><td>{E(x["floor"] or "—")}／{E(x["total_floors"] or "—")}</td><td class="num" style="white-space:nowrap">{("NT$ " + format(x["price"], ",")) if x.get("price") else "—"}</td><td>{E(x["note"])}<br><small style="color:var(--mute)">{WL[x["wording"]]}｜{E(x["season"])} 季檔｜編號 {E(x["serial"])}</small></td></tr>' for x in reg)
                regtbl = f'''<h2>實價登錄紀錄（{len(reg)}）</h2>
<p class="mute" style="font-size:14px">下表照內政部公開的實價登錄資料列出。備註由申報人填寫；自殺方式的用語不顯示。{"租賃案件的金額是月租金。" if any(x["kind"] == "rent" for x in reg) else ""}</p>
<div class="tbl-wrap"><table class="tbl" style="min-width:680px"><thead><tr><th>交易日期</th><th>類別</th><th>建物型態</th><th>移轉層次／總樓層</th><th>{"金額" if any(x["kind"] == "rent" for x in reg) else "成交總價"}</th><th>備註（節錄原文）</th></tr></thead><tbody>{rows_}</tbody></table></div>
<div class="note" style="margin-top:12px">如果你或身邊的人正在經歷困難，可以撥打衛福部安心專線 <b>1925</b>（24 小時免付費）、生命線 <b>1995</b> 或張老師 <b>1980</b>。</div>'''
            if e['event_type'] == 'suicide' and not reg:
                regtbl = '<div class="note" style="margin-top:12px">如果你或身邊的人正在經歷困難，可以撥打衛福部安心專線 <b>1925</b>（24 小時免付費）、生命線 <b>1995</b> 或張老師 <b>1980</b>。</div>'
            area_q = ('district=' + e['district_code']) if e.get('district_code') else ('city=' + c['slug'])
            body = f'''<section class="blk" style="padding-top:24px"><div class="wrap" style="max-width:880px">
<p class="eyebrow">事件證據卡</p><h1 style="font-size:clamp(24px,3.4vw,36px)">{E(e["public_location_label"])}</h1>
<p class="lede">{E(e["public_summary"])}</p>
<div class="card ecard"><dl class="efacts">
<div><dt>{"交易日期" if reg else "事件日期"}</dt><dd>{E(e["event_date"] or "不明")}{dn}</dd></div>
<div><dt>公開位置</dt><dd>{E(e["public_location_label"])}<small>精度：{PREC_L[e["location_precision"]]}{"（依政府登錄資料原文）" if reg else "（不含門牌、樓層）"}</small></dd></div>{community}
<div><dt>事件類型</dt><dd>{TYPE_L[e["event_type"]]}</dd></div>
<div><dt>資料視圖</dt><dd><span class="tag v-{e["view"]}">{VIEW_L[e["view"]]}</span><small>{VIEW_D[e["view"]]}</small></dd></div>
<div><dt>最後查證</dt><dd>{E(e["last_verified_at"])}</dd></div>
<div><dt>紀錄版本</dt><dd>更新 {E(e["updated_at"])}<small>首次收錄 {E(e["created_at"])}</small></dd></div>
</dl></div>
{regtbl}<h2>證據狀態</h2>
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
  <p class="mattr">行政區界：內政部國土測繪中心｜事件：內政部消防署、新聞查證（{BRAND}）</p>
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
JUD_TOPICS = [('不動產非自然死亡爭議', '買受人主張房屋曾發生非自然死亡而請求解約、減價或賠償的民事案件。'), ('買賣告知義務', '出賣人、仲介在不動產說明書與現況確認書上的揭露範圍與違反效果。'),
              ('租賃告知義務', '出租人對承租人的告知範圍，以及租賃期間發生事故後的責任。'), ('不動產瑕疵', '非自然死亡是否構成物之瑕疵、屬於哪一種瑕疵。'),
              ('房屋價值減損', '法院採用的鑑價方法與減損認定方式（本站不自行計算折價率）。'), ('契約解除', '解除契約的要件與法院准駁理由。'), ('損害賠償', '賠償範圍、對象（出賣人、仲介、行為人或其繼承人）。'),
              ('法拍公告特殊事項', '法院拍賣公告中對非自然死亡的註記方式。'), ('專有部分與公共空間', '事故發生在專有部分、共用部分或戶外時，法律評價的差異。')]
CHART_GROUPS = [
 ('a', '全國事件分布', '事件在哪些縣市、鄉鎮市區與年份。', [
  ('kpi', '全台已收錄事件數', '不重複事件數（官方與新聞重複者合併為一筆）。'),
  ('county', '22 縣市事件數分布', '依事件所在縣市計算，依件數排序。件數多半反映人口與建物密度。'),
  ('district', '368 鄉鎮市區統計', '只計入能對應到鄉鎮市區的事件（C 級與無法對應者不計）。顯示件數前 20 名，完整表格見下方。'),
  ('heat', '年份與縣市交叉熱力圖', '每格為該縣市該年份的已收錄事件數。'),
 ]),
 ('b', '歷史事件趨勢', '依年份與月份；事件發生、新聞發布、本站收錄與最後查證四種日期分開統計。', [
  ('year', '歷年事件收錄趨勢', '依事件發生年份。2013–2024 為消防署完整年度；2025 年後只有重大公告，不能與前期比較增減。'),
  ('month', '每月事件數（事件發生月份）', '依事件發生月份計算近 60 個月；只有年份的事件不列入。本站收錄月份另見「四種日期分開統計」。'),
  ('dates', '四種日期分開統計', '事件發生年份、新聞發布年份、本站收錄月份與最後查證月份各自統計，互不混用。'),
 ]),
 ('c', '住宅及司法研究', '事件是否與住宅有關、事件類型與原因，以及司法研究進度。', [
  ('view', '三類資料視圖', '已確認住宅相關、建物用途不明、非住宅／公共空間／戶外。'),
  ('relevance', '住宅關聯性', '消防署開放資料沒有建物用途，多數標為「不明」；不能把全部火災視為住宅事故。'),
  ('type', '事件類型分布', '致死火災、交易揭露的非自然死亡（實價登錄備註，死因未載）、刑事命案、一氧化碳中毒、瓦斯氣爆與其他非自然死亡。'),
  ('cause', '官方致死火災起火原因', '消防署火災事件資料 2013–2024 的起火原因分類（已排除自殺）。'),
  ('judicial', '司法研究主題分布', '九個研究主題的已收錄裁判數。資料尚未收錄。'),
 ]),
 ('d', '資料品質與涵蓋程度', '來源、查證、定位精度與各縣市的收錄狀況。這些是「收錄了多少」，不是「發生了多少」。', [
  ('source', '官方、實價登錄、新聞及司法資料占比', '依事件的來源組合。司法資料尚未收錄。'),
  ('level', '查證等級統計', 'A 官方紀錄、B 兩個以上獨立來源、C 單一來源（只顯示到縣市）。D 級不公開。'),
  ('evidence', '七個證據維度的分布', '每筆事件的每個證據維度各自標示已確認、部分確認、未知或不適用。'),
  ('precision', '地理定位精度統計', '實價登錄備註依政府公開的門牌或地號；其他來源最細到路段或地標。不提供座標。'),
  ('coverage', '各縣市收錄狀況矩陣', '注意：這是「有收錄紀錄的行政區比例」，不是真實事件的完整率。每個縣市：有紀錄的鄉鎮市區比例、可定位到路段比例、A+B 查證比例、新聞查證件數。'),
  ('progress', '全站資料更新進度', '各資料來源目前的匯入狀態。'),
  ('completeness', '歷年官方資料來源完整度', '每一年有哪些官方來源可用。'),
  ('percapita', '每萬人口已收錄事件數', '需要與事件年度一致的人口分母，目前尚未提供。'),
 ]),
]
CHARTS = [c for g in CHART_GROUPS for c in g[3]]
def build_stats():
    path = 'statistics/'
    H = {"kpi":120,"district":420,"heat":560,"coverage":560,"county":520,"progress":200,"completeness":220,"percapita":80,"dates":220,"judicial":200,"view":220,"evidence":360,"type":260,"source":220}
    num = {k: i + 1 for i, (k, _, _) in enumerate(CHARTS)}
    def card(k, t, d): return f'''<section class="card" id="c-{k}" aria-labelledby="h-{k}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><h3 id="h-{k}" style="font-size:18px;margin:0">{num[k]}. {t}</h3>
<button class="btn sm dl" type="button" data-chart="{k}" aria-label="下載「{t}」的 CSV">{ic('download','ic sm')}CSV</button></div>
<p style="font-size:13px;color:var(--mute);margin:6px 0 10px">定義：{d}</p><div class="chart" data-chart="{k}" style="min-height:{H.get(k, 340)}px"><div class="sk" style="height:100%;min-height:inherit"></div></div>
<p style="font-size:12px;color:var(--mute);margin:8px 0 0">篩選條件：<span class="fcond">全部已公開事件</span>｜資料更新：{DATA_AS_OF}｜來源：內政部消防署、內政部實價登錄、新聞查證（{BRAND}整理）</p></section>'''
    cards = ''.join(f'<div class="sgroup" id="g-{g}"><h2>{t}</h2><p>{d}</p><div class="grid" style="gap:16px">{"".join(card(*c) for c in cs)}</div></div>' for g, t, d, cs in CHART_GROUPS)
    snav = '<nav class="snav" aria-label="統計分類">' + ''.join(f'<a href="#g-{g}">{t}</a>' for g, t, _, _ in CHART_GROUPS) + '<a href="#g-towns">368 鄉鎮市區表</a></nav>'
    sfilter = f'''<div class="card" style="margin-bottom:8px"><div class="sfilter"><label class="fld"><span>縣市</span><select id="sf-city"><option value="">全國</option>{''.join(f'<option>{n}</option>' for n in ORDER)}</select></label>
<label class="fld"><span>資料視圖</span><select id="sf-view"><option value="">全部</option>{''.join(f'<option value="{k}">{v}</option>' for k, v in VIEW_L.items())}</select></label>
<label class="fld"><span>事件類型</span><select id="sf-type"><option value="">全部類型</option>{''.join(f'<option value="{k}">{v}</option>' for k, v in TYPE_L.items())}</select></label>
<button class="btn sm" type="button" id="sf-reset">清除</button></div><p class="mute" style="font-size:13px;margin:8px 0 0" id="sf-status" aria-live="polite">交叉篩選：選擇條件後，下方圖表會一起更新（資料來源進度、官方來源完整度等與事件無關的區塊不變）。</p></div>'''
    towns_tbl = ''.join(f'<tr data-city="{E(t["city"])}"><td>{E(t["city"])}</td><td>{E(t["name"])}</td><td class="n">{t["total"]}</td><td class="n">{t["A"]}</td><td class="n">{t["B"]}</td><td class="n">{t["road"]}</td><td>{(str(t["earliest"]) + "–" + str(t["latest"])) if t["earliest"] else "—"}</td></tr>' for t in sorted(AGG['by_town'], key=lambda t: (ORDER.index(t['city']), -t['total'])))
    body = f'''<section class="blk" style="padding-top:24px"><div class="wrap">
<p class="eyebrow">統計數據中心</p><h1>全台房產歷史事故統計</h1>
<p class="lede">所有圖表與首頁、地圖、縣市頁使用同一份資料（版本 {VERSION}），統計口徑一致。這些數字是本站「已收錄」的事件，不是全台實際凶宅總數，也不是事故發生率；本站不提供縣市危險排行、社區安全分數或凶宅折價率。</p>
{snav}{sfilter}{cards}
<script type="application/json" id="judTopics">{json.dumps([t for t, _ in JUD_TOPICS], ensure_ascii=False)}</script>
<section class="card sgroup" id="g-towns"><h2 style="font-size:18px">368 鄉鎮市區完整統計表</h2>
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
<li><b>地理精度</b>：門牌或地號（只有實價登錄備註，照政府公開的原始資料）、路段、地標、鄉鎮市區、縣市。消防署資料與新聞查證事件不提供門牌、樓層、戶別；新聞報導有寫社區名稱時才顯示社區名稱。不提供座標；不以行政區中心點假裝事故位置；不做隨機偏移。</li>
<li><b>日期精度</b>：日、月、年；少數公告未寫日期時以公告日代替並註明。事件發生日期與本站收錄日期分開統計。</li>
<li><b>去重</b>：同縣市、日期相差一天內、行政區相同、類型相容的官方紀錄與新聞合併為一筆（目前合併 {T["merged"]} 組）。</li>
<li><b>實價登錄備註</b>：從內政部實價登錄開放資料的備註欄找出記載「凶宅」「非自然死亡」「事故屋」等字樣的交易，逐筆人工判讀，排除「凶宅除外」的瑕疵擔保條款、租約的惜命條款、繼承與自然死亡等。這類紀錄只代表交易時揭露過，多半沒有事件日期與原因，可能包含自殺；本站不另外標示死因，也不顯示方式。</li>
<li><b>自殺相關事件</b>：2026-12-11 起，業主將自殺相關案件明確納入本站的凶宅範疇，獨立歸類為「自殺相關」。來源包括消防署火災事件資料中起火原因記載為自殺的案件（2013–2024），以及報導明確寫出原因的新聞；一律不寫方式。原因未經警方或檢方說明的死亡（例如高處墜落）仍歸「其他非自然死亡」，標示「原因待查」。</li>
<li><b>新聞的位置</b>：2026-12-11 起，新聞只寫到路段或社區名稱時，就照報導寫的路段或社區標示；只有一家媒體報導的事件也一樣，但會註明「單一新聞來源」。報導沒寫路段的只到行政區。</li>
<li><b>不收錄</b>：網路傳聞、論壇貼文、死者與家屬姓名、私人聯絡資訊。</li></ul>
<h2 style="margin-top:32px">資料來源登錄</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>來源</th><th>涵蓋期間</th><th>更新頻率</th><th>授權</th><th>限制</th><th>狀態</th></tr></thead><tbody>{srcs}</tbody></table></div>
<h2 style="margin-top:32px">全台 368 鄉鎮市區資料覆蓋矩陣</h2>
<p>行政區索引完整，不等於事件資料完整。所有行政區共同的資料缺口：{"、".join(COV["common_gaps"])}。最近一次蒐集：{COV["last_collected"]}。</p>
<div class="grid" style="gap:8px">{cov}</div>'''
    ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{BRAND} 資料來源與涵蓋率', 'url': BASE_URL + 'methodology/', 'creator': {'@type': 'Organization', 'name': BRAND},
           'dateModified': DATA_AS_OF, 'isBasedOn': ['https://data.gov.tw/dataset/13764', 'https://www.nfa.gov.tw/cht/index.php?code=list&ids=22'],
           'description': '資料來源、查證等級、地理精度定義與 368 鄉鎮市區資料覆蓋矩陣。'}]
    simple('methodology/', '資料來源及涵蓋率', f'{BRAND}的資料來源、查證等級（A／B／C）、地理精度、去重與隱私原則，以及全台 368 鄉鎮市區資料覆蓋矩陣。',
           '資料來源、查證方法與涵蓋率', '資料來源及涵蓋率', c, '資料來源及涵蓋率', jsonld=ld)

def build_misc():
    up = [('2027-01-02', '每日查證：新增 2 筆', '下午 1 點 49 分這一次（每日排程）：查 2026 年 12 月 31 日到 2027 年 1 月 2 日各縣市的最新事件，並追蹤 12 月留下、只差死亡結果、相驗結果或行凶地點的 7 條線索。新增 2 筆（都是兩家以上獨立來源）：台北士林區通河東街一段一棟公寓的住處火災，一名女子死亡（2027-01-02 上午，起火原因待調查）；高雄楠梓區一棟透天住宅，一名五十多歲男子自住家高處墜落、送醫不治（2027-01-02 上午，報導沒有寫路名，只標到行政區，原因待查）。7 條線索都還沒有可以判定的後續，繼續追蹤。公開事件由 5,270 變為 5,272 筆。搜尋過不代表資料完整無漏。'),
          ('2027-01-01', '每日查證：新增 2 筆', '下午 1 點 49 分這一次（每日排程）：查 2026 年 12 月 30 日到 2027 年 1 月 1 日各縣市的最新事件，並追蹤 12 月留下、只差死亡結果或相驗結果的 6 條線索。新增 2 筆（都是兩家以上獨立來源）：台中西屯上石路一處民宅，一名七十多歲婦人自住家高處墜落、送醫不治（2026-12-31，原因待查）；台南善化區一處三合院平房住宅火災，一對年長夫妻送醫後都不治（2027-01-01 清晨，報導沒有寫路名，只標到行政區）。6 條線索都還沒有後續報導，繼續追蹤。公開事件由 5,268 變為 5,270 筆。搜尋過不代表資料完整無漏。'),
          ('2026-12-30', '補齊缺漏資料（續）：新增 116 筆，並重新核對近日新增的事件', '再查以前很少用到的媒體（Taipei Times、民視、公視、華視、中華日報等）、ETtoday 舊稿與累積的線索，並專查起訴與判決帶出的住處死亡事件。今天新增 116 筆，31 筆找到第二家媒體而升級，11 筆火警確認是不是住宅，40 多筆補上判決、定讞或來源。另外把今天與前兩天新增的 1,806 筆全部核對一次（888 筆重開來源網頁，918 筆用收集時讀過的網頁內容比對），修正 231 筆細節（多數是案件只到移送或起訴，改寫成涉嫌），撤下 5 筆；另有 74 筆沒有判決的案件，摘要改成涉嫌的寫法。7 筆死者未成年的事件拿掉路段，只標到行政區或縣市。上午 10 點前再查一輪遺漏，補進 8 筆（包含 1996 年台中中區一棟大樓火災 13 人死亡、2025 年南投埔里與新北新店的住宅氣爆，以及 3 筆先前漏收的住家命案），另更新 3 筆消防署火警紀錄的註記。下午例行更新再補進 3 筆（台中大肚 12 月 29 日透天住宅火災、母女兩人送醫後不治；苗栗頭份 12 月 29 日深夜住處公寓高處墜落；嘉義市 2024 年 11 月一起發生在住家外馬路上的傷害致死案，標為戶外）。公開事件由 5,149 變為 5,264 筆。抽查發現刑案類仍有不少缺漏。搜尋過不代表資料完整無漏。'),
        ('2026-12-29', '補齊缺漏資料（續）：新增 993 筆，111 筆找到第二家媒體', '業主指示把還不完整的部分補足。今天把累積的線索逐條查完，清查 2003 到 2026 年各家媒體的地方報導，並從凶宅判決、法拍與求售報導回推，新增 993 筆（兩家以上獨立來源 455、單一來源 538）；111 筆原本只有一家的事件找到第二家媒體而升級。撤下 1 筆（檢方認定是失足意外），一筆縣市與日期寫錯已更正。公開事件由 4,157 變為 5,149 筆。之後回到每天一次的例行更新。搜尋過不代表資料完整無漏。'),
        ('2026-12-28', '補齊缺漏資料：新增 702 筆、撤下 4 筆，約 160 筆火警確認是不是住宅', '業主指示把還不完整的部分補足。今天重新查約 780 筆缺少後續或地點的事件，約 390 筆補上起訴、各審判決、定讞、地點或其他來源；消防署 2018 年以後的災情公告全部比對一次，連同當年報導，約 160 筆火警補上建物用途。另外清查致死住宅火警、住宅一氧化碳中毒、嬰幼兒在住處受傷死亡，以及 1990 到 2020 年各縣市沒收過的舊案。2 筆經判決確認不是發生在住宅、1 筆經核對是重複紀錄、1 筆後續報導顯示無法證實，都已撤下；死者有未成年人的新聞事件一律只標到行政區。約 1,700 筆新聞事件補上死亡人數，寫得不明確的留空。公開事件由 3,459 變為 4,157 筆。搜尋過不代表資料完整無漏。'),
          ('2026-12-27', '每日查證：新增 2 筆，第三輪再查 47 項', '下午 1 點 49 分這一次（每日排程）：查 12 月 25 到 27 日各縣市的最新事件，並在用量上限內做第三輪清單 47 項：用還沒用過的鄉鎮名稱補查 2020 到 2024 年小縣市與離島 29 個切片、替 13 筆 2013 年的消防署火警紀錄找當年報導、替 5 筆 2008 到 2009 年的單一來源事件再找一次第二家媒體。新增 2 筆（都是兩家以上獨立來源）：台北徐州路一處醫院的醫護人員宿舍男子死亡（2026-12-23 發現、12-25 不治，原因待查；報導沒有寫行政區）、桃園住家熱水器一氧化碳中毒女童死亡（2019-08-14，死者未成年，只標到縣市；替單一來源事件找第二家時順帶找到）。第三輪補查的切片都沒有找到當年新事件，13 筆消防署火警仍找不到同一件的報導，5 筆單一來源事件仍只有一家。公開事件由 3,457 增為 3,459 筆。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-26', '每日查證：新增 1 筆，第三輪再查 33 項', '下午 1 點 49 分這一次（每日排程）：查 12 月 24 到 26 日各縣市的最新事件，並在用量上限內做第三輪清單 33 項：用還沒用過的鄉鎮名稱補查 2023 到 2026 年小縣市與離島 28 個切片、替 2 筆消防署火警紀錄找當年報導、替 3 筆單一來源事件再找一次第二家媒體。新增 1 筆（兩家以上獨立來源）：台北中山區住家高處墜落（2026-12-25，報導沒有寫路名，只標到行政區）。第三輪補查都沒有找到新事件，2 筆消防署火警仍找不到報導，3 筆單一來源事件仍只有一家。公開事件由 3,456 增為 3,457 筆。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-25', '第三輪：把還沒搜過的行政區、火警與線索再查一次，今天累計總數由 3,340 增為 3,456 筆、17 筆升級、46 筆消防署火警補上建物用途', '業主指示把還沒搜過的部分一起搜完，加入第三輪清單：消防署火警紀錄第二輪找不到報導的再查一次、各切片用還沒用過的行政區名稱補查、舊線索與單一來源事件再查一次。今天多個場次累計公開事件由 3,340 增為 3,456 筆，多為 2014 到 2026 年各縣市的住宅墜落與住處命案，另有台北南港鐵皮工廠兼住家火警兩人死亡（2026-03）、新北土城移工宿舍火警（2025-01）等；17 筆單一來源事件補到第二家獨立媒體而升級，46 筆消防署火警紀錄補上建物用途。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-24', '第二輪查證完成、回到日常工作：今天累計新增 379 筆、282 筆消防署火警補上建物用途', '晚上 10 點這一次（第二輪完成後的日常工作）：查 12 月 22 到 24 日的最新事件、替 2 筆單一來源事件找第二家媒體，並用行政區名稱補查 35 個切片。新增 12 筆（兩家以上獨立來源 9、單一來源 3），都是住宅墜落：台中北屯雷中街公寓住處墜落（2015-01-08）、新北中和壽德街社區住處墜落（2015-05-17）、新北中和圓通路公寓住家墜落（2015-07-12，單一來源）、台北內湖公寓住家墜落（2018-08-07，死者未成年，只標到行政區）、新北新店北宜路一段社區大樓墜落（2023-05-25）、高雄三民鼎中路社區大樓墜落（2026-08-16）、新北蘆洲長榮路社區大樓住戶墜落（2021-06-30）、台中西屯七期住宅大樓租屋處墜落（2019-05-14）、新北蘆洲長興路社區大樓墜落（2026-04-14）、新北汐止環山路社區住宅墜落（2023-06-12）、新北汐止湖前路社區住戶墜落（2017-03-17，單一來源）、新北汐止大同路二段社區大樓墜落（2023-06-10，單一來源）。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。晚上 8 點這一次（第二輪完成後的日常工作）：查 12 月 22 到 24 日的最新事件、查證 3 條舊線索，並用行政區名稱補查 28 個切片。新增 17 筆（兩家以上獨立來源 9、單一來源 8），多為住宅墜落：台北大安路一段大樓住戶墜落（2019-02-18）、台北大安敦化南路二段公寓頂樓水塔發現遺體（2025-04-25）、新北永和永貞路社區大樓墜落（2019-03-01）、新北板橋館前西路大樓墜落（2019-05-02）、新北板橋新府路社區大樓住戶墜落（2019-08-08）、新北板橋中山路一段住商混合大樓住戶墜落（2024-11-18）、新北板橋社區大樓租屋處墜落（2023-11-23）、新北板橋縣民大道公寓蓄水池發現遺體（2015-04-23）、台中北屯社區大樓墜落（2025-09-21）、新北板橋僑中一街住家墜落（2017-01-02，單一來源）、新北中和公寓住家墜落（2015-02-01，死者未成年，只標到行政區，單一來源）、新北中和大仁街公寓墜落（2015-04-18，單一來源）、桃園蘆竹社區大樓住戶墜落（2016-10-10，單一來源）、新北三重安和路住家墜落（2014-04-24，單一來源）、新北三重集美街住家墜落（2014-11-21，單一來源）、新北新店建國路民宅墜落（2014-02-26，單一來源）、台北文山住宅大樓住戶墜落（2015-09-02，單一來源）。台南仁德社區大樓墜落（2024-04-01）補到第二家獨立媒體而升級。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。下午 6 點這一次（第二輪完成後的日常工作）：查 12 月 22 到 24 日的最新事件（另看新聞網站火災、陳屍、命案標籤頁的近期標題）、查證 4 條舊線索、替 2 筆單一來源事件找第二家媒體，並用行政區名稱補查 19 個切片。新增 10 筆（兩家以上獨立來源 9、單一來源 1）：新北淡水民族路社區大樓住家衝突致死（2026-11-17）、新北中和民安街社區大樓住戶墜落（2026-03-03）、高雄鳳山大樓母女墜落（2024-09-14，死者未成年，只標到行政區）、台南永康中華路住商大樓墜落（2024-06-07）、新北新莊中港路公寓住處墜落（2021-06-19）、新北中和公寓住處墜落（2021-06-13）、高雄鳳山住家母女死亡（2019-11-20，只標到行政區）、新北新店三民路民宅墜落（2019-07-29，單一來源）、新北板橋南雅南路社區大樓住戶墜落（2018-04-14）、台北北投致遠一路公寓兩人死亡（2022-07-26）。另撤下下午 4 點這一次重複收錄的桃園中壢拘禁案 1 筆（與既有紀錄是同一件，來源已併入）。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。下午 4 點這一次（第二輪完成後的日常工作）：查 12 月 22 到 24 日的最新事件（另看新聞網站墜樓相關標籤頁的近期標題）、查證 3 條舊線索、替 3 筆單一來源事件找第二家媒體，並用行政區名稱補查 6 個切片。新增 13 筆（兩家以上獨立來源 11、單一來源 2），多為住宅墜落：高雄小港大樓住戶墜落樓下住戶陽台（2025-12-04）、高雄鳳山林森路住家大樓墜落（2026-04-24）、高雄三民同盟三路友人住處墜落（2026-02-06）、高雄小港秀水路公寓租屋處墜落（2025-09-27）、高雄鳳山大樓住家墜落（2021-01-14）、高雄鳳山光復路二段社區大樓墜落（2021-01-30，單一來源）、桃園中壢詐騙集團租用的社區大樓住處拘禁求職者三人死亡（2022 年 10 月）、桃園桃園區與新竹竹北兩起住家墜落（2026-07-08、2024-05-20，死者未成年，只標到行政區）、基隆七堵光明路住宅社區墜落（2024-09-11）、基隆中山區租屋處墜落（2021 年 3 月）、台中西屯社區住宅大樓墜落（2021-07-05）、台中北區崇德路一段公寓墜落（2026-05-30，單一來源）。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。下午 2 點這一次（第二輪完成後的日常工作）：查 12 月 22 到 24 日的最新事件、查證 17 條舊線索、替 2 筆單一來源事件找第二家媒體，並用行政區名稱補查 4 個切片。新增 3 筆（都是兩家以上獨立來源）：台中南屯文心路一段住宅大樓住戶墜落（2026-02-13）、台北中山民生東路一段大樓租屋者墜落（2026-01-29）、新北中和中山路二段社區大樓男子因債務糾紛墜落（2024-06-25）；新北汐止社區大樓墜落（2025-03-31）補到第二家獨立媒體而升級。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。中午 12 點這一次（第二輪查證，分兩批）：查證 75 條舊線索、23 筆單一來源事件，並用行政區名稱補查 1990 到 1994 年的 104 個切片，第二輪的工作清單已全部做完（查過一輪不代表資料完整無漏）。新增 39 筆（兩家以上獨立來源 26、單一來源 13）：住處命案 20 筆、其他非自然死亡 18 筆（多為住宅墜落）、一氧化碳中毒 1 筆，其中 3 筆發生在 1990 到 1994 年（台北信義路五段、內湖康寧路一段、新北淡水），其餘是搜尋時順帶找到的其他年份。3 筆單一來源事件補到第二家獨立媒體而升級；彰化芳苑、台北大同歸綏街兩筆消防署火警補上建物用途，高雄廣州一街租屋處命案補上確切日期。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。上午 10 點這一次（第二輪查證）：用行政區名稱補查 1995 到 2004 年的 209 個切片，並替 11 筆單一來源事件找第二家媒體。新增 50 筆（兩家以上獨立來源 32、單一來源 18）：住處命案 27 筆、其他非自然死亡 15 筆、致死火災或氣爆 6 筆、一氧化碳中毒 2 筆，其中 22 筆發生在 1995 到 2004 年，其餘是搜尋時順帶找到的其他年份。3 筆單一來源事件補到第二家獨立媒體而升級。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。早上 8 點這一次（第二輪查證）：查證 89 條舊線索、56 筆單一來源事件，並用行政區名稱補查 2012 到 2020 年的 122 個切片。新增 85 筆（兩家以上獨立來源 70、單一來源 15）：致死火災或氣爆 14 筆、住處命案 16 筆、一氧化碳中毒 2 筆、自殺相關 5 筆、其他非自然死亡 48 筆（多為社區大樓與公寓墜落），其中 48 筆發生在 2024 到 2026 年。19 筆單一來源事件補到第二家獨立媒體而升級；6 筆消防署火警補上建物用途，另有 5 筆火災公告與 1 筆一氧化碳公告合併新聞報導。1993 年中和家教命案的判決描述已更正。12 月 22 到 24 日沒有查到資料庫以外、符合收錄條件的新事件。早上 6 點這一次（第二輪查證）：用行政區名稱補查 2005 到 2012 年的 150 個切片，新增 86 筆（兩家以上獨立來源 40、單一來源 46）：致死火災或氣爆 27 筆、住處命案 27 筆、其他非自然死亡 27 筆、自殺相關 5 筆，其中 44 筆發生在 2005 到 2012 年，其餘是搜尋時順帶找到的其他年份，最早的是 1998 年台中中清路透天民宅火警（12 人死亡）。死者有未成年人的事件只標到行政區。2 筆單一來源事件補到第二家獨立媒體而升級（新北新店富貴街 2007-12-14、彰化員林 2020-11-13）；另有 6 筆消防署火警（台北萬華桂林路、大同環河北路二段、基隆七堵明德二路、台中西屯、台中北區育強街、雲林斗六雲林路二段）與基隆樂利二街一氧化碳中毒補上建物用途，都是住宅。12 月 22 到 24 日沒有查到資料庫以外的新事件。凌晨 2 點這一次（第二輪查證）：消防署火警紀錄剩下的 202 筆（起火原因記為自殺）全部找過當年報導，67 筆補上建物用途與新聞來源（住宅 26、非住宅 3、戶外 38，戶外多半是車輛起火），127 筆找不到報導、8 筆無法判定。7 筆單一來源事件補到第二家獨立媒體而升級。新增 51 筆（兩家以上獨立來源 35、單一來源 16）：致死火災或氣爆 7 筆（宜蘭冬山得安路平房 2026-02-26、彰化市南郭路一段民宅 2025-12-31、台中西區五權八街社區大樓 2025-08-05、屏東市逢甲路民宅 2025-05-01、桃園八德平房住家 2025-03-15〔死者未成年，只標到行政區〕、基隆中興路民宅 2025-02-18、台中漢口路大樓套房氣爆 2004-02-25〔3 人死亡〕），另有社區大樓與公寓墜落 18 筆（其中 6 筆死者未成年，只標到行政區）、住處命案 16 筆、住處或租屋處死亡 7 筆、一氧化碳中毒 3 筆，多為舊線索與補查切片時查證後收錄；另撤下 1 筆重複的新竹市金山十一街火警紀錄（2010-04）。12 月 22 到 24 日沒有查到資料庫以外的新事件。凌晨 0 點這一次（第二輪查證）：替 398 筆消防署火警紀錄找當年報導，201 筆補上建物用途與新聞來源（住宅 140、店面或工廠兼住家 17、非住宅 15、戶外 29），這些紀錄原本只有路段，網站標示不一定發生在住宅；另有 175 筆找不到報導、22 筆無法判定。10 筆單一來源事件補到第二家獨立媒體而升級。新增 14 筆（兩家以上獨立來源 9、單一來源 5），都是舊線索查證後收錄：高雄楠梓啟昌街住處命案（2021-07-03）、台中西屯國安一路社區住宅墜落（2026-08-23）、新竹竹東住家未成年人死亡（2018-03-28，只標到鎮）、台北內湖文德路社區大樓住處墜落（2022-10-17）、嘉義市彌陀路店面兼住家命案（2001 年 4 月）、金門金湖四合院住家火警（2004-01-26）、金門出租公寓嫌犯死亡（2017-08-19）、新北淡水自強路社區大樓墜落（2015-10-26）、花蓮吉安精舍兼住處命案（2008-06-01）、花蓮吉安租屋處幼兒死亡（2024-11-29，只標到鄉）、新北土城社區大樓住處命案（2012-09-18）、台北延平北路五段公寓火警（2013-01-23）、高雄鳳山南進七街出租透天厝命案（2011-05-18）、彰化永靖租屋住處死亡（2012-05-07）。另替台中太平（2022-04）、嘉義大林（2014-02）兩起住處命案補上一審判決，高雄大社民生路鐵皮民宅火警（2026-01-02）補上起訴結果，新北中和興南路二段出租套房縱火案（2017-11-22，9 人死亡）補上更審與定讞結果，桃園八德家族命案（2016-03-07）補上路段。12 月 22 到 24 日查到的住宅死亡事件都已收錄。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-23', '第一輪搜尋完成、第二輪開始：今天累計新增 315 筆', '1990 到 2026 年、全台 21 個地區共 777 個切片，第一輪搜尋今天全部完成；今天處理 139 個切片，並把累積的 701 條舊線索重新查過一次。今天累計新增 315 筆：兩個以上獨立來源 227 筆、單一來源 88 筆；刑案 76、其他非自然死亡 177、致死火災或氣爆 36、自殺相關 20、一氧化碳 6。晚上 10 點這一次（第二輪第 4 到 7 批）：消防署火警紀錄再補 247 筆建物用途與新聞來源（住宅 197、兼住家 26、非住宅 16、戶外 8，今天第二輪合計 485 筆）；13 筆單一來源事件補到第二家獨立媒體而升級；新增 60 筆（兩家以上獨立來源 48、單一來源 12），其中致死火警 10 筆：高雄永安保安路（2026-09-12）、路竹華光路（2025-06-25）、鳳山國泰路二段（2025-05-10，兩人死亡）、苓雅成功二路（2025-02-01）、仁武（2025-01-14，只標到行政區），新北三峽紫微路（2026-10-16）、板橋南雅南路二段（2026-07-20）、三重三和路三段（2025-07-14）、中和華安街（2025-04-08），桃園楊梅三民東路（2026-10-03）；其餘是社區大樓與公寓墜落、租屋處死亡與住處命案，多為舊線索查證後收錄。晚上 8 點這一次（第二輪第 2、3 批）：消防署火警紀錄再補 114 筆建物用途與新聞來源（住宅 98、兼住家 11、非住宅 5）；48 筆單一來源事件補到第二家獨立媒體而升級（台中霧峰柳豐路 2024 年命案並依兩家當天報導把日期更正為 3 月 29 日）；新增 19 筆（兩家以上獨立來源 12、單一來源 7）：高雄楠梓秀群路透天民宅火警（2026-08-21）、台東市青海路二段鐵皮屋住宅火警（2026-02-07）、新北淡水社區大樓墜落（2018-11-28）、台北內湖路三段社區大樓墜落（2018-08-09）、新北土城金城路一段平房火警（2026-06-22）、新北淡水忠愛街老舊民宅火警（2025-06-18）、桃園龜山幸福九街公寓火警（2026-04-28）、彰化北斗大新路透天火警（2025-09-16）、台中南區南和路集合住宅火警（2025-03-01，父女兩人死亡）、雲林崙背民主路鐵皮平房住家火警（2026-08-25）、新北板橋香社一路社區大樓住戶墜落（2026-11-03）、彰化市住宅大樓住戶墜落（2023-08-31）、高雄鳳山文龍東路大樓住戶墜落（2026-09-05）、台中大甲住家男子死亡（2026-06-15，原因待查）、花蓮市中正路出租套房衝突後男子不治（2026-10-21）、台中大里與北屯兩起未成年住戶自住處墜落（2026-10-17、2026-04-20，只標到行政區）、彰化和美和頭路鐵皮屋租屋處命案（2023-03-13）、嘉義六腳住處命案（2026-07-13）；嘉義市西區福州八街（2025-07-27）與屏東市清白巷（2025-02-09）兩起消防署公告的火警補上兩家報導。12 月 21 到 23 日查到的住宅死亡事件都已收錄。下午 2 點這一次新增 5 筆（都有兩家以上獨立來源）：台南新營區復興路出租民宅火警（2026-12-23，三人死亡）、台南新營區透天民宅債務糾紛毆打致死案（2024-02-02）、新北新莊區民安東路社區大樓住戶墜落（2025-04-22）、台中北區忠太東路華廈租客墜落（2025-02-11）、南投仁愛鄉民宅男子死亡（2024-01-16，原因待查）；另有 14 筆單一來源事件補到第二家獨立媒體而升級（竹北 2026-06-21 火警並補上路名博愛街），並補查 2024 年 6 個搜尋次數較少的小縣市與離島切片（只有南投帶出上述仁愛鄉 1 筆）。下午 3 點起開始第二輪：替消防署火警紀錄找當年報導，已有 124 筆補上建物用途與新聞來源（住宅 84、兼住家 23、非住宅 16、戶外 1），這些紀錄原本只有路段，無法判斷是不是住宅。上午 10 點這一次新增 204 筆，多半是舊線索查證後收錄的其他年份事件（2020 年以後 115 筆、2010 到 2019 年 64 筆、2009 年以前 25 筆），1990 年新收錄高雄小港一處住處命案（1990-04-07）；另有 11 筆補到第二家獨立媒體而升級，48 筆消防署紀錄補上建物用途或新聞來源。早上 8 點以前的明細：新增 27 筆，其中 24 筆是搜尋帶出或查舊線索收錄的其他年份事件：高雄左營區左營下路分租套房火警（2026-10-29）、高雄燕巢區三合院出租住宅火警（2026-05-02）、新北永和區社區大樓住戶墜落（2026-12-01）、彰化鹿港住家弒母案（2025-10-30）、台中大甲住家女子疑遭家人限制行動致死案（2025-09-25）、新北新莊公寓房東與房客兩人死亡（2013-07-27）、新北新莊中和街租屋處兩名房客死亡（2013-04-24）、高雄林園五福路公寓住戶墜落（2026-03-14）、台南中西區民權路三段住商大樓墜落（2025-10-06）、新北新店環河路社區大樓住戶墜落（2023-07-30）、新北新店達觀路與新莊昌平街兩處社區大樓墜落（2026-12-22）、台中神岡東洲路租屋處兩人死亡（2023-09-13）、基隆中正區山海觀社區墜落（2025-10-05）與觀海街大型社區墜落（2024-03-24）、台中市成功路中英育樂大樓地下樓層火警（1999-01-28，2 名住在隔間房間的榮民死亡，依市府當年新聞稿與報時光回顧）、新北板橋萬板路社區大樓住戶火警（2026-10-23）、新北三重富福街租屋處男子死亡（2014-08-24）、苗栗頭份住處自殺相關死亡（2014-08-25）、新北新莊公寓房東住處命案（2021-11-26）、新北新店寶興路公寓住戶陽台墜落（2024-04-01）、新店中正路社區大樓陽台墜落（2026-11-08）、新店北宜路一段社區住戶墜落（2026-11-19）、台南東區林森路二段透天民宅火警（2026-02-26）。另有基隆住處頂樓墜落（2026-11-02）、基隆安樂樂利三街社區墜落（2025-06-14）、桃園龜山文化七路社區一氧化碳中毒（2023-07-21）、台北中正區中華路二段一氧化碳中毒（2024-12-23）、新北八里中山路一段社區一氧化碳中毒（2025-01-01）五筆補到第二家獨立媒體而升級（龜山、八里並補上路段）；新北汐止 2006-04 家庭命案補上社區名稱（林肯大郡）；消防署資料的台北大安新生南路三段（2013-09-04）、雲林口湖興港路（2013-12-02）、苗栗三義（2014-03-19）、台中西屯福瑞街（2024-05-07）、彰化員林萬年路三段（2015-12-19）五起火災依兩家報導補上建物用途與新聞來源（大安、口湖並補到路段）；消防署資料的新北新店新明街（2022-02-14）、屏東市（2015-11-29）、台南永康復華八街（2019-05-16）、屏東內埔嘉應路（2022-10-17）、雲林斗南興北路（2023-08-15）五起依報導補上建物用途（住宅）與新聞來源；消防署公告的桃園中壢一氧化碳中毒（2021-01-22，4 人死亡）補上建物用途與新聞來源；南投竹山 2014-12 縱火補上起訴結果；花蓮壽豐 2025-07 火警補上兩家報導村名不一的原因；彰化大村 2025-02 命案補上一審判決。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-22', '每 2 小時新聞搜尋：今天累計新增 84 筆', '今天累計處理 237 個切片（2007 年台北、新北以外的 19 個地區；1997 到 2006 年全部 21 個地區；1996 年台北、新北、桃園、台中、台南、高雄、新竹縣市、基隆），1997 到 2026 年 21 個地區的切片都已搜過一輪，接著回溯 1990 到 1996 年。新增 84 筆：兩家以上獨立媒體 60 筆、單一來源 24 筆；刑案 42、其他非自然死亡 24、致死火災 10、瓦斯氣爆 3、一氧化碳中毒 3、自殺相關 2。其中 51 筆是搜尋帶出或查舊線索收錄、不在這 237 片範圍內的其他縣市或年份事件，例如高雄三民大昌二路豪宅住處命案（2015-04-27）、桃園中壢成章二街移工租屋處命案（2023-07-19）、桃園大溪租屋處情侶拉扯過失致死（2024-02-28）、台北士林天母德行東路透天別墅命案（2007-12-26）、台北南京西路住商混合大樓套房氣爆（2007-03-10）、新北泰山明志路住處兩名孩童遇害（2019-04-21）、新北瑞芳柴寮路住家同居男女死亡（2018-12-25）、新北土城慶利街社區住處兩人死亡（2020-03-20）、新北汐止康寧街租屋處夫妻死亡（2025-07-22）、苗栗竹南萬大街社區大樓墜落（2024-12-09）、花蓮磚造平房火警（2025-07）、苗栗市中山路住商大樓住家火警（2025-12-24）、高雄苓雅四維三路住宅大樓墜落（2020-06-06）、新北鶯歌福隆一街公寓住家縱火命案（2025-04-02，2 人死亡）、新北鶯歌育德街富貴吉祥社區瓦斯氣爆（2009-01-25，4 人死亡）、新竹市住家弒父命案（2019-05-31）、台東卑南太平村民宅母子死亡（2023-07-09）、台北南港中南街大樓住家命案（2015-10-03）、台南北區實踐街住家母子死亡（2016-06-01）、宜蘭羅東公寓母女命案（1999）、高雄鼓山住家大樓墜落（2021-03-28）、基隆安樂民宅一氧化碳中毒（2022-02-26）、高雄三民住處老翁命案（2020-06）、台北大安安和路二段住家大樓墜落（2019-06-13）、新北三重公寓母子死亡（2020-09-24）、新北新莊中正路租屋套房男子死亡（2018-01-05）、新北八里中山路二段早餐店兼住家夫妻一氧化碳中毒（2024-12-21）、新北汐止秀山路社區住家墜落（2023-06-17，2 人死亡）、新北樹林租屋套房母親殺害幼子（2022-10-19）、高雄鳳山女方娘家家暴命案（2020-07）、高雄左營獨居婦人遭竊賊殺害（2019-04-17）、台中西屯住宅大樓婦人墜落（2025-04-13）、基隆住處女研究生死亡（2014-10）、台南安平公寓大樓住戶墜落（2025-04-23）、高雄鼓山美術東六街社區住宅命案（2024-07-06）、桃園中壢一號社會住宅墜落（2024-03-14）、台中沙鹿透天別墅社區殺妻案（2020-04-29）、台中市住處前夫殺害前妻（2020-11-29）、高雄苓雅青年二路合租住處命案（2025-06-03）、桃園同德十一街豪宅社區墜落（2026-05-06）。1996 到 2005 年新收錄的包括桃園縣長官邸槍擊命案（1996-11-21，8 人死亡）、屏東學生租屋處命案（1999-10-06）、台北北投舊公寓分租套房命案（1999-06-03）、台北大安區女教師住處無屍命案（2001-06）、台南市住處女子遭鄰居侵入殺害（2001-05-08）、新北金山教師分租公寓命案（2002-10-25）、雲林北港少女住家命案懸案（2002-03-07）、新北蘆洲大囍市社區火警（2003-08-31，16 人死亡、68 人受傷）、新北鶯歌中正二路店面兼住家縱火命案（2003-03，4 人死亡）、台南新化透天厝住家母子命案（2003-08-12）、台北南京東路五段兄弟同住的住處命案（2003-02-05）、新北鶯歌福德二街住宅氣爆（2003-10-28）、台中東區十甲里社區大樓住處情殺命案（2004-01-05，4 人死亡）、高雄林森二路出租房屋房客一氧化碳中毒（2004-02-14）、新北樹林民宅火警兩名孩童死亡（2004-12-27）、新竹湖口社區大樓女童遇害（2004-07）、新北樹林龍興街民宅火警（2005-02-01，5 人死亡）、苗栗後龍棉被店店面兼住家火警（2005-01-11，3 人死亡）、桃園區宏昌十二街住家命案（2005-02-04）。另有 14 筆舊資料補到第二家獨立媒體而升級（桃園楊梅永美路、台中霧峰、苗栗頭份自強路、新北土城金城路二段、新北三重大同南路、桃園蘆竹住家命案、台中北區大樓水塔死亡、台中中清路租屋處女子死亡、高雄苓雅租屋處情侶命案、新北三重借住友人傷害致死、台南東區民宅兩人死亡、台中北屯環太東路女房客死亡、桃園區住家女子死亡、台南安南同安路社區大樓墜落；桃園區一案依兩家報導把日期由 2020-07-22 更正為 7 月 21 日，安南一案補上路段並依警方初步研判改列自殺相關，頭份一案依新報導改標為租屋處外的路上，土城一案依羈押報導改列刑案），14 筆補上路段、建物用途、偵查進度或新聞來源（含台中南區學府路、台南永康復興路 2014-09-10 氣爆、彰化北斗 2024-07-30 出租屋火警、高雄大社 2025-08 租屋處女子死亡依起訴報導改列刑案，以及消防署資料的台中東區 2014-02-13 補上旱溪六街、屏東麟洛 2014-07-16 補上中山路、台中龍井 2020-09-19、金門金城 2021-04-01、新北新莊民本街 2024-10-02 與屏東市民享路 2023-10-29〔刺青工作室兼住家〕補上建物用途）。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-21', '每 2 小時新聞搜尋：今天累計新增 243 筆','今天累計處理 148 個切片（2014 年台北以外的 20 個地區；2013、2012、2011、2010、2009、2008 年全部 21 個地區；2007 年台北、新北 2 個地區），2008 到 2014 年 21 個地區都搜過一輪。新增 243 筆：兩家以上獨立媒體 98 筆、單一來源 145 筆；其他非自然死亡 100（原因待查的住處死亡與高處墜落）、刑案 74、致死火災 36、一氧化碳中毒 16、自殺相關 14、瓦斯氣爆 3。其中 55 筆是搜尋帶出或查舊線索收錄、不在這 148 片範圍內的其他縣市或年份事件，最早的是 2002 年基隆的住處縱火案（三名女童死亡，依 2013 年執行死刑時的報導），最近的是新北新店桂山路一棟透天民宅的火警（2026-12-21）。台北內湖路一段 2013-11-08 的住宅火警（5 人死亡）消防署開放資料沒有這一筆，依兩家報導補上；台中沙鹿星河路（2025-01-19，2 人死亡）與台南七股（2025-07-12）兩起住宅火警，消防署 2025 年的資料目前也沒有，同樣依兩家報導補上。另替新北三重（2014-07-10）、嘉義市（2014-12-14）、高雄新興（2014-10-12）、高雄楠梓（2025-11-01）、新竹竹北（2025-12-03）、花蓮萬榮（2025-06-11）、嘉義朴子（2014-04-23）、台北林森北路（2024-04-25）、新北中和（2023-01）、新竹寶山（2012-06）、高雄岡山（2026-03-23）、台中北屯（2025-12-22）、高雄左營（2024-10-21）、台南安平（2025-04-08）、新北新莊（2025-06-10）、新北新莊自強街（2024-05-04）、彰化縣（2026-05-03）、新北板橋光復街（2018-10-04）、高雄三民大昌二路（2026-01-09）、新北板橋南雅東路（2026-06-09）、嘉義番路（2010-05）、台中清水（2011-02-07）、台中七期（2012-02-21）二十三筆先前收錄的事件補到第二家獨立媒體而升級，三重補上福德南路、嘉義市補上成功街、新興補上六合一路、嘉義縣那一筆補上朴子市、安平補上建平七街，三重與嘉義市也補上確切日期；台北信義吳興街命案補上發現日（2024-05-03）與檢方偵結內容，並把一筆不是原始報導的來源換掉；高雄新興七賢二路一家五口（2024-01-21）依檢警複驗報導由原因待查改列刑案，高雄三民鼎強街（2018-10-06）依報導寫的警方初步研判由原因待查改列自殺相關。消防署資料的基隆暖暖 2013-01-24、桃園 2013-12-12、台中中區 2013-12-30、台北文山 2014-10-21 四起各 3 人死亡的火警，分別補上水源路、天祥六街、平等街、木新路三段，彰化員林 2014-04-14 火警（5 人死亡）補上中山路一段，台中西屯 2014-02-13 火警（3 人死亡）補上至善路，桃園蘆竹 2014-12-31（3 人死亡）與嘉義六腳 2014-04-17（2 人死亡）兩起火警補上建物用途（民宅）與新聞來源；彰化溪湖那一筆原本只標 2014 年 11 月，依當天兩家報導確認是 11 月 18 日，並補上海豐路；南投竹山 2014-12-19 火警補上建物用途（民宅），南投草屯 2014-06-05 那一筆依報導確認在國小操場，改標為非住宅；彰化北斗 2024-07-30 火警（3 人死亡）依判決報導補上建物用途（隔間出租的住宅）；新北中和光華街 2012-07 一筆的註記誤寫當時是台北縣，已更正；台北士林 2009-03-09 看屋命案依 TVBS 當年報導補上德行東路。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-20', '每 2 小時新聞搜尋：今天累計新增 264 筆', '今天累計處理 126 個切片（2020 年台北以外的 20 個地區；2019、2018、2017、2016、2015 年全部 21 個地區；2014 年台北），2015 到 2020 年 21 個地區都搜過一輪。新增 264 筆：兩家以上獨立媒體 177 筆、單一來源 86 筆、消防署公告 1 筆；刑案 112、其他非自然死亡 107（原因待查的住處死亡與高處墜落）、自殺相關 25、一氧化碳中毒 13、致死火災 7。其中 78 筆是搜尋帶出、不在這 126 片範圍內的其他縣市或年份事件，最早的是 1998 年新北新店（媒體 2016 年的回顧報導），最近的是 2026-12-18 台北北投中和街的公寓火警。另替新北八里、新北汐止、台南大內、台南市區（2020-08-02）、台南永康（2018-03-13）、花蓮市（2025-11-18）、桃園中壢（2023-02-05）、桃園八德（2016-03）、台中龍井（2025-03-20）、彰化員林（2026-11-24）、雲林褒忠（2019-07-29）十一筆先前收錄的事件補到第二家獨立媒體而升級，汐止補上大同路二段、花蓮市補上國富九街、雲林一筆補上褒忠鄉，桃園八德的案發日由 3 月 6 日更正為 3 月 7 日；新北板橋南雅東路一筆換成原始報導連結，桃園平鎮 2026-08 命案補上起訴結果，屏東市 2025-07 命案補上一審判決；新北新莊龍安路 2026-06 一案依起訴報導由原因待查改列刑案。消防署的台北中山 2018-02-26 一氧化碳中毒補上林森北路與房東判決。比對時發現新北汐止環河街（2022-12-09）與八里中山路一段（2024-01-11）兩起事件，消防署公告與開放資料各記一次，撤下重複的 2 筆；宜蘭市陽明路（2017-09-21）的消防署紀錄，報導寫明起火的是路邊車輛，改標為非建物。另外發現消防署開放資料有 13 筆火警，月日欄和案件編號裡的日期對不上：桃園新屋保齡球館火警（6 名消防員殉職）等 4 筆打開當年報導後更正日期，新屋這一筆由 2015-04-16 改為 2015-01-20；其餘 9 筆還沒查到報導，先只標月份或年份並加註。台北士林 2014-11-24 火警（消防署資料，2 人死亡）依當年報導補上建物用途：承德路四段一處老舊國宅。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-19', '新聞搜尋改為每 2 小時一次（衝刺模式）：今天累計新增 120 筆', '業主指示加快進度，搜尋排程改為每 2 小時執行一次，目標先把全台近 30 年（1997 年起）的資料搜過一輪。今天累計處理 63 個切片（2024 年澎湖、金門、連江；2023 年台南、高雄、新竹縣市、基隆、苗栗、彰化、南投、雲林、嘉義市、嘉義縣、屏東、宜蘭、花蓮、台東、澎湖、金門、連江；2022 年與 2021 年全部 21 個地區；2020 年台北），新增 120 筆：兩家以上獨立媒體 102 筆、單一來源 18 筆；其他非自然死亡 55（原因待查的住處死亡與高處墜落）、刑案 54、自殺相關 5、一氧化碳中毒 4、致死火災 2。其中 52 筆是搜尋帶出、不在這 63 片範圍內的其他縣市或年份事件，最早的是 2003 年台東與 2006 年花蓮吉安。另替 13 筆先前收錄的事件補到第二家獨立媒體而升級：彰化市全福街火警依後續報導把死亡人數更正為四人，彰化市南校街、新北貢寮、台中梧棲三筆補上位置，桃園八德永忠街命案補上日期；桃園楊梅一氧化碳案補上路段。南投魚池 10 月的火警，消防署公告類型寫工廠火災，依兩家報導更正為鐵皮屋住宅。搜尋過一輪不代表資料完整無漏。'),
          ('2026-12-18', '每日新聞搜尋第 7 次：補 2024 年中南部與東部，新增 22 筆', '處理 9 個切片（2024 年彰化、南投、雲林、嘉義市、嘉義縣、屏東、宜蘭、花蓮、台東），切片內新增 11 筆；另由搜尋帶出 11 筆 2022、2023、2025、2026 年事件（彰化大村、彰化市全福街、台中大里、嘉義民雄、宜蘭礁溪、花蓮市國聯四路、花蓮吉安與萬榮、屏東竹田、南投、台南大內）。合計 22 筆：兩家以上獨立媒體 13 筆、單一來源 9 筆；命案 11、其他非自然死亡 9（多為原因待查的住處死亡）、致死火災 2。另重新打開原始報導，替高雄苓雅一筆夫妻命案補上路段並更新判決狀態（最高法院撤銷發回更審），屏東市 2 筆補到第二家獨立媒體而升級，高雄前鎮、雲林虎尾 2 筆更正註記。'),
          ('2026-12-17', '每日新聞搜尋第 6 次：補上東部與南部的 2025 年事件，新增 10 筆', '處理 10 個切片（2025 年嘉義縣、屏東、宜蘭、花蓮、台東、澎湖、金門、連江；2024 年基隆、苗栗），新增 10 筆：兩家以上獨立媒體 6 筆、單一來源 4 筆；致死火災 6、命案 4。宜蘭、花蓮、台東第一次有 2025 年事件（蘇澳出租透天火警、壽豐鐵皮加蓋住宅火警、台東市強國街出租民宅縱火等）；澎湖、金門、連江、苗栗這次沒有符合條件的新事件。另重新查證 15 筆只標到縣市或行政區的舊資料：替新北中和一筆墜落事件補上行政區與地標；板橋一筆民宅死亡因報導寫明警方初判疾病猝逝、無外力，不符收錄條件而下架；3 筆更正來源（移除一筆民間凶宅網站來源、改回報導原標題、補上漏列的報導）。'),
          ('2026-12-16', '每日新聞搜尋第 5 次：首次搜尋離島，新增 10 筆', '處理 10 個切片（2026 年台東、澎湖、金門、連江；2025 年基隆、苗栗、彰化、南投、雲林、嘉義市），切片內新增 9 筆，另由搜尋帶出 1 筆 2025 年嘉義縣水上鄉事件。合計 10 筆：兩家以上獨立媒體 8 筆、單一來源 2 筆；命案 6、其他非自然死亡 2（原因待查的住處死亡）、致死火災 1、自殺相關 1。連江縣第一次有事件紀錄。另重新打開原始報導，替 3 筆既有事件補上報導寫的路段（桃園平鎮、台北北投、新竹竹北）、1 筆補上行政區，2 筆補到第二家獨立媒體而升級；北投、竹北兩筆把原本的列表頁來源換成單篇報導。'),
          ('2026-12-15', '每日新聞搜尋第 4 次：擴大到七都以外縣市，新增 22 筆', '處理 10 個切片（2026 年基隆、苗栗、彰化、南投、雲林、嘉義市、嘉義縣、屏東、宜蘭、花蓮），切片內新增 16 筆；另查證前次留下的線索，新增 6 筆 2023–2025 年事件（高雄苓雅、台中北區、南投埔里、苗栗頭份、雲林虎尾、嘉義中埔）。合計 22 筆：兩家以上獨立媒體 15 筆、單一來源 7 筆；致死火災 10、命案 8、其他非自然死亡 4（原因待查的住處死亡與高處墜落）。另重新打開原始報導，替 2 筆既有事件補上行政區；花蓮秀林一案依報導更正為住家門前（戶外）事件。'),
          ('2026-12-14', '每日新聞搜尋第 3 次：新增 21 筆，既有 11 筆補上位置', '處理 10 個切片（2024 年新北、桃園、台中、台南、高雄、新竹縣市；2023 年台北、新北、桃園、台中），新增 21 筆：兩家以上獨立媒體 10 筆、單一來源 11 筆；命案 12、其他非自然死亡 5（多為原因待查的高處墜落與住處死亡）、自殺相關 2、氣爆 1、一氧化碳中毒 1。其中 4 筆是搜尋帶出的 2018、2022、2026 年事件。另重新打開原始報導，替 8 筆既有事件補上報導寫的路段、3 筆補上行政區或地標，5 筆補到第二家獨立媒體而升級；內湖環山路一段命案依報導更正為路邊（戶外）事件，台南仁德房東案更正判決罪名。'),
          ('2026-12-13', '每日新聞搜尋第 2 次：新增 22 筆，既有 13 筆補上路段', '處理 10 個切片（2026 年高雄、新竹縣市；2025 年台北、新北、桃園、台中、台南、高雄、新竹縣市；2024 年台北），新增 22 筆：兩家以上獨立媒體 11 筆、單一來源 11 筆；命案 6、致死火災 5、自殺相關 2、一氧化碳中毒 1、其他非自然死亡 8（多為原因待查的高處墜落與住處死亡）。其中 4 筆是搜尋帶出的 2023、2024 年事件與 2026 年台北事件。另重新打開原始報導，替 13 筆既有事件補上報導寫的路段、9 筆補到第二家獨立媒體而升級，高雄鳥松、台中烏日兩筆補上確切日期。'),
          ('2026-12-12', '每日新聞搜尋開始運作：兩批共新增 33 筆', '每日排程第 1 次處理 2026 年台北、新北、桃園、台中、台南，新增 15 筆；加上 12/11 人工搜尋去除重複後的 18 筆，共新增 33 筆（多為命案與致死火災），並更正台中西區、吳興街、桃園觀音三筆既有事件。單一來源事件從今天起可照報導標示路段，並註明「單一新聞來源」。排程每天下午持續依地區與年份補齊。'),
          ('2026-12-11', '自殺相關事件納入；新聞位置照報導標示；每日新聞搜尋排程', '業主重新定義本站的凶宅範疇：致死火災、一氧化碳中毒、氣爆、刑事命案與自殺相關事件。新增「自殺相關」類型，先匯入消防署火災事件資料 2013–2024 年起火原因記載為自殺的致死案件 336 筆（過去排除），一律不寫方式並附求助專線。新聞只寫到路段或社區名稱時照報導標示，單一來源另加註記。另設每日新聞搜尋排程，依六都與新竹縣市、近 30 年逐年補齊新聞事件。'),
          ('2026-12-10', '新聞關鍵字搜尋第一批：新增 8 筆', '以火災、氣爆、一氧化碳中毒、命案、墜落等關鍵字搜尋 2026 年的新聞，逐筆比對後新增 8 筆：3 筆有兩家以上獨立媒體（台中烏日住宅火警、桃園秀山路疑似氣爆、新北土城一氧化碳中毒），顯示到路段；5 筆只有單一來源，只顯示到縣市。政策變更：新聞中的自殺或原因未明的死亡可以收錄，但不寫方式。'),
          ('2026-12-09', '新增資料來源：實價登錄備註揭露；地址與自殺事件政策變更', f'從內政部實價登錄開放資料（2012 年第 3 季至 2026 年第 3 季，買賣 4,906,098 筆、租賃 834,039 筆）的備註欄，逐筆人工判讀出 317 筆記載「凶宅」「非自然死亡」「事故屋」的交易，合併同門牌後新增 {T["registry"]} 筆。政策變更：這類紀錄依政府公開的門牌或地號顯示；備註的非自然死亡可能包含自殺，照登錄原文呈現但不顯示方式。新聞查證事件在來源報導有寫時顯示社區名稱。'),
('2026-12-09', 'V3.0 第二階段：首頁、統計中心與研究報告', '首頁改版（分類入口、縣市輪廓卡、最新查證事件）；統計中心分成四大研究分類並可依縣市、資料視圖、事件類型交叉篩選；新增研究報告中心與編輯及資料政策；司法實證研究公開研究架構（尚無資料）。事件資料沒有新增或刪除。'),
          ('2026-12-09', 'V3.0 第一階段：資料稽核與分類', f'全資料庫 1,156 筆完成 15 項稽核；事件分成已確認住宅相關、建物用途不明、非住宅三類；每筆事件新增固定網址的證據卡；去重規則改為沒有路名證據就不自動合併。'),
          ('2026-12-09', 'V2.0 改版', f'網站改版為多頁架構（地圖、統計、事件庫、22 縣市頁）；資料加入查證等級、住宅關聯性與定位精度；官方與新聞重複紀錄合併 7 組，公開事件數由 1,163 修正為 1,156（不重複計算）。'),
          ('2026-12-08', '正式上線', '本站第一版上線於 simonhc.com/risk-map/。'),
          ('2026-12-04', '全國資料匯入', '匯入消防署火災事件資料 2013–2024（1,072 筆，排除自殺）、災情訊息 2025–2026 建物致死火災 45 筆、2018–2024 一氧化碳／氣爆 9 筆；新聞查證 37 筆（新竹市 22、其他 9 縣市 15）；新竹市天府路一氧化碳事件確認為 2022-04-11。'),
          ('2026-12-03', '新竹市新聞查證', '新竹市事件逐案查證，B 級需兩個以上獨立來源。')]
    c = f'''<p class="lede">資料更新、更正與下架都會記錄在這裡。未經審核的新事件不會自動公開。</p>
<div class="grid g3" style="margin-bottom:24px"><div class="card kpi"><b class="num">{DATA_AS_OF}</b><span>資料整理日期</span></div><div class="card kpi"><b class="num">{VERSION}</b><span>資料版本</span></div><div class="card kpi"><b class="num">0</b><span>待審核公開事件</span><small>自動抓取的新公告先進審核佇列</small></div></div>
<ol style="list-style:none;padding:0;display:grid;gap:12px">{''.join(f'<li class="card"><p class="eyebrow" style="margin:0">{d}</p><h2 style="font-size:19px;margin:4px 0">{t}</h2><p style="margin:0">{x}</p></li>' for d, t, x in up)}</ol>
<h2 style="margin-top:32px">公開更正紀錄</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>日期</th><th>事件</th><th>處理</th><th>原因</th></tr></thead><tbody>
<tr><td>2026-12-09</td><td>新竹市 2014-09 一則單一來源火警紀錄</td><td>下架，並撤銷與官方紀錄的合併</td><td>唯一來源的標題是「1 命危 3 人嗆傷」，沒有記載死亡，不符合收錄條件</td></tr>
<tr><td>2026-12-09</td><td>新竹市 2018-04 千甲路火災</td><td>更換來源連結</td><td>消防署公告的列印版網址失效，改為同一公告的正式網址</td></tr>
<tr><td>2026-12-09</td><td>新竹市 2019-10 湳雅街火災</td><td>新聞來源由「多方查證」改為「單一來源」</td><td>轉載平台不算獨立來源；該筆已有官方紀錄，公開內容不變</td></tr></tbody></table></div>
<h2 style="margin-top:32px">自動更新</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>工作</th><th>頻率</th><th>狀態</th></tr></thead><tbody>
<tr><td>檢查消防署災情公告，新的致死事件放進審核佇列</td><td>每天 07:17</td><td>已啟用（2026-12-09 完成第一次執行：讀到 45 則公告，新候選 0 筆）</td></tr>
<tr><td>檢查消防署火災開放資料是否發布新年度</td><td>每週一</td><td>已啟用</td></tr>
<tr><td>審核候選事件並發布</td><td>有候選時</td><td>人工進行；未審核事件不會自動公開</td></tr>
<tr><td>新聞來源連結檢查、資料品質日報</td><td>—</td><td>尚未啟用</td></tr></tbody></table></div>
<p class="mute" style="font-size:13px">自動更新在維護者的電腦上執行；電腦關機時，網站仍提供最近一次發布的資料。</p>'''
    simple('updates/', '最新資料更新紀錄', f'{BRAND}的資料更新、更正與下架紀錄，以及每日自動更新排程。', '最新資料更新', '更新紀錄', c, '最新資料更新')
    topics = JUD_TOPICS
    fields = [('法院、裁判日期、裁判字號', '官方原文'), ('案件類型、審級', '民事／刑事；一審、二審、三審'), ('裁判結果', '原告勝訴、敗訴或部分勝訴'), ('案件爭點', '研究者整理'),
              ('當事人主張', '與「法院認定事實」分開記錄；主張不等於事實'), ('法院認定事實', '只記錄裁判書載明的認定'), ('法律判斷、適用法規', '條號與見解摘要'),
              ('是否確定', '能從公開資料得知才記錄，否則標「未知」'), ('原始官方連結', '司法院裁判書系統')]
    c = f'''<p class="lede">這個研究區整理法院如何處理與房屋非自然死亡有關的交易爭議。研究架構、欄位與規則已經定義；<b>裁判書資料尚未收錄，目前 {T["judicial_cases"]} 筆</b>。</p>
<div class="note"><b>讀這個研究區之前：</b>司法案件數不等於事故數，同一事故可能衍生多個案件；裁判書裡的內容有些只是當事人的主張，不是法院認定的事實；個案的判斷不能直接套用到其他房屋。</div>
<h2>研究主題</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>主題</th><th>研究範圍</th><th class="n">已收錄</th></tr></thead><tbody>{''.join(f'<tr><th scope="row" style="white-space:nowrap">{t}</th><td>{d}</td><td class="n">0</td></tr>' for t, d in topics)}</tbody></table></div>
<div class="grid g2" style="align-items:start;margin-top:24px"><div><h2>每筆研究資料的欄位</h2><div class="tbl-wrap"><table class="tbl"><tbody>{''.join(f'<tr><th scope="row">{t}</th><td>{d}</td></tr>' for t, d in fields)}</tbody></table></div></div>
<div><h2>規則</h2><ul style="padding-left:20px"><li>只使用司法院公開的裁判書與公告，附官方連結。</li><li>裁判書已遮蔽的地址與姓名<b>不還原</b>，也不和本站事件資料比對出私人位置。</li><li>當事人主張、法院認定事實、法律判斷、裁判結果分四個欄位記錄。</li><li>官方撤回或更正裁判書時，本站同步下架或更新。</li><li>摘要由本站撰寫，不是法律意見；法律文章會標示法規版本、最後複核日期與是否經法律專業人員審查。</li></ul>
<h2>目前進度</h2><ul style="padding-left:20px"><li>研究架構與資料欄位：完成。</li><li>資料介接：等待司法院資料開放平台的 API 帳號與授權條款確認。</li><li>法律專業人員審查：尚未安排。</li></ul>
<a class="btn" href="{rel('legal/', 'guide/')}">先看購屋查證指南</a> <a class="btn" href="{rel('legal/', 'methodology/')}">資料來源登錄</a></div></div>'''
    simple('legal/', '司法實證研究｜凶宅交易爭議的裁判研究架構', '台灣凶宅相關民事爭議的司法實證研究：九個研究主題、資料欄位與規則。裁判書資料尚未收錄。', '司法實證研究', '司法實證研究', c, '司法實證研究', noindex=True)
    fb = f'{MAIN}feedback/?from=/risk-map/report/'
    kinds = [('錯誤事件', '事件不存在或與來源不符', '先暫時下架，3 個工作天內查證'), ('事件位置錯誤', '路段或行政區標錯', '先降到縣市層級，3 個工作天內查證'), ('來源失效', '來源連結打不開', '7 天內補上有效來源或標示'),
             ('內容更正', '日期、類型、摘要有誤', '7 天內'), ('隱私申訴', '內容可識別特定人或住戶', '收件後立即下架，再查證'), ('資料撤回', '當事人或家屬要求下架', '收件後立即下架，7 天內回覆處理結果'), ('新增事件線索', '有公開來源的未收錄事件', '排入查證；需官方或兩家獨立媒體才公開')]
    c = f'''<p class="lede">發現錯誤、想補充有公開來源的事件，或希望下架某筆資料，都可以通報。可能標錯住宅或涉及隱私的通報會先降低公開風險，再查證。</p>
<h2>通報類型與處理目標</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>類型</th><th>說明</th><th>處理目標</th></tr></thead><tbody>{''.join(f'<tr><th scope="row" style="white-space:nowrap">{a_}</th><td>{b_}</td><td>{c_}</td></tr>' for a_, b_, c_ in kinds)}</tbody></table></div>
<div class="grid g2" style="align-items:start;margin-top:24px"><div><h2>處理流程</h2><ol class="steps"><li><b>收件</b>：透過表單送出，請附事件識別碼（每張證據卡最下方都有）與理由。</li>
<li><b>降低風險</b>：可能錯誤標記或涉及隱私時，先暫時下架或降低公開層級。</li><li><b>查證</b>：比對官方紀錄與原始報導。</li>
<li><b>結果</b>：更正、維持或永久下架；資料版本更新，並記錄在<a href="{rel('report/', 'updates/')}">公開更正紀錄</a>（不公開通報者身分）。</li></ol>
<p class="mute" style="font-size:13px">目前通報以事件識別碼追蹤，還沒有獨立的案件編號與進度查詢；處理結果請看公開更正紀錄。</p></div>
<div class="card"><h2 style="font-size:20px">送出通報</h2><p>請說明：事件識別碼或路段、錯誤內容、正確資訊與公開來源（若有）。請勿提供他人的個人資料。</p>
<a class="btn pri" href="{fb}">{ic('message-square-warning','ic sm')}前往通報表單</a><p style="font-size:13px;color:var(--mute);margin-bottom:0">表單由新竹房產情報站提供；不要求你留下聯絡方式。本站不接受付費下架，也不因任何商業關係更改資料。</p></div></div>'''
    simple('report/', '資料更正及通報', '資料更正、補充與下架通報：處理流程（收件、暫時下架、查證、處理結果）與通報表單。', '資料更正及通報', '更正及通報', c, '資料更正及通報')
    c = f'''<div class="grid g2" style="align-items:start"><div class="prose"><p class="lede">{BRAND}（{BRAND_EN}）把分散在政府公開資料與新聞中的房產歷史事故整理成可以查詢、可以查證的資料庫。</p>
<h2>品牌標語</h2><p><b>{SLOGAN}</b>品牌精神：<b>{SPIRIT}</b></p><p>品牌使命：{MISSION}</p>
<h2>我們的原則</h2><ul><li>每一筆都附來源；查不到不代表沒有發生。</li><li>不公開當事人身分。門牌只有政府在實價登錄公開的才顯示；其他來源最細到路段。</li><li>自殺相關事件獨立分類，但不描述方式，並附上求助專線；原因未確認的死亡只寫「原因待查」。</li><li>不做恐懼行銷，不提供危險排行、社區安全分數或凶宅折價率。</li><li>查詢免費，不需要留下 Email。</li></ul>
<h2>由誰維護</h2><p>{BRAND}屬於 {PARENT_BRAND} 母品牌的 Simon HC Asset 資產研究體系（{POWERED}），由創辦人 Simon 維護。Simon 哥 2010 年開始在新竹投資中古屋、2025 年起全職，累積真實交易 250 間以上；本站是 {PARENT_BRAND} 的公益資料專案。</p><h2>資料與元件授權</h2><p>事故資料：內政部消防署（政府資料開放授權條款第 1 版）與新聞查證；行政區界：內政部國土測繪中心開放資料。開源元件：MapLibre GL JS（BSD-3-Clause）、Apache ECharts（Apache-2.0）、Lucide 圖示（ISC），授權全文附於網站 assets/vendor/。</p></div>
<div class="card"><h3>相關連結</h3><ul style="padding-left:20px"><li><a href="{MAIN}">新竹房產情報站 simonhc.com</a></li><li><a href="https://www.facebook.com/simonchao888/" rel="noopener" target="_blank">Simon 哥 Facebook 粉絲專頁</a></li><li><a href="https://www.youtube.com/@simonhouse168" rel="noopener" target="_blank">YouTube 頻道</a></li></ul></div></div>'''
    simple('about/', f'關於{BRAND}', f'{BRAND}（{BRAND_EN}）的品牌理念、資料原則與維護團隊。{SLOGAN}', '關於品牌', '關於品牌', c, '關於品牌')

def build_policy():
    c = f'''<p class="lede">這一頁說明本站怎麼決定收錄什麼、怎麼查證、怎麼保護隱私，以及維護者的利益關係。</p>
<div class="prose" style="max-width:820px">
<h2>研究編輯政策</h2><ul><li>只收錄有官方紀錄或可查證新聞來源、且有死亡事實的房產相關事件；不收錄傳聞、論壇貼文與 AI 生成內容。</li><li>實價登錄備註欄記載的「非自然死亡」可能包含自殺，本站照政府公開的登錄原文呈現，但不顯示方式，也不另外標示死因。（2026-12-09 起）</li><li>本站的凶宅範疇包含致死火災、一氧化碳中毒、氣爆、刑事命案與自殺相關事件（2026-12-11 起）。自殺相關事件獨立分類，不寫方式；原因未明的死亡歸「其他非自然死亡」。</li><li>新聞只寫到路段或社區名稱，就照報導標示到路段或社區；單一新聞來源的事件註明「單一新聞來源」，以 C 級呈現。（2026-12-11 起）</li><li>來源沒有記載的欄位標示「未知」，不推測、不補資料。</li><li>摘要由本站依來源改寫，不轉載新聞內文與圖片，不描述死亡方式細節。</li><li>不提供危險排行、社區安全分數或凶宅折價率；已收錄件數不等於全台實際總數。</li><li>AI 只用於解析公告文字與草擬摘要；不產生事件、不補地址、不取代人工審核。</li></ul>
<h2>資料治理</h2><ul><li>資料分成原始資料、審核中、已核准公開、版本化發布四層；網站只讀取已核准的版本，首頁、地圖與統計使用同一個版本。</li><li>每筆事件有七個證據維度（事件事實、來源獨立性、日期、定位、住宅關聯性、原因調查、司法認定），各自標示已確認、部分確認、未知或不適用。</li><li>同集團媒體、轉載平台與民間凶宅網站不算獨立來源。</li><li>官方紀錄與新聞紀錄只有在路名相符時才自動合併，其餘由人工審核；每次合併與下架都有紀錄，可以撤銷。</li><li>每次發布前自動檢查隱私規則，不通過就不發布。</li></ul>
<h2>隱私</h2><ul><li>不公開姓名、家屬、聯絡方式與座標。</li><li>實價登錄備註的紀錄：照內政部公開的門牌或地號顯示（2026-12-09 起）。這些門牌是政府依法公開的交易資料；如果原始登錄已更正或你認為備註有誤，可以要求複查。</li><li>消防署資料與新聞查證事件：最細到路段；新聞報導有寫社區名稱時顯示社區名稱；不顯示門牌、樓層、戶別。</li><li>只有單一來源的事件只顯示到縣市，且不開放搜尋引擎收錄。</li><li>查詢不需要註冊，本站不記錄你查了什麼。網站字型由 Google Fonts 提供，瀏覽器會連到 Google 的伺服器。</li><li>當事人或家屬可以要求下架，收件後先下架再查證。</li></ul>
<h2>利益衝突揭露</h2><ul><li>本站屬於 {PARENT_BRAND} 母品牌的 Simon HC Asset 資產研究體系（{POWERED}），由創辦人 Simon 維護。維護者本人在新竹從事中古屋買賣、整修與出租，與房產市場有直接利益關係。</li><li>本站不評估個別待售或待租物件，不因維護者或任何人的交易而新增、修改或隱藏資料。</li><li>目前沒有廣告、付費收錄或付費下架。未來若有商業合作，會在這一頁揭露。</li><li>本站沒有取得政府、律師或學術機構的認證或授權背書；消防署資料依政府資料開放授權條款使用；實價登錄資料依內政部政府網站資料開放宣告使用並註明出處。</li></ul>
<h2>聯絡</h2><p>資料更正與下架：<a href="{rel('policy/', 'report/')}">資料更正及通報</a>。其他事項：<a href="{MAIN}feedback/?from=/risk-map/policy/">意見回饋表單</a>。</p>
<p class="mute" style="font-size:13px">本頁最後更新：{TODAY}。法律相關內容尚未經法律專業人員審查。</p></div>'''
    simple('policy/', '編輯政策、資料治理與利益衝突揭露', f'{BRAND}的研究編輯政策、資料治理、隱私保護與維護者利益衝突揭露。', '編輯與資料政策', '政策', c, '編輯與資料政策')

def build_research():
    PUB = '2026-12-09'   # 報告發表日（固定，不隨每次建置變動；內容更新時改版號並更新此日期）
    AUD = json.loads((RM / 'audit/DATA_AUDIT.json').read_text(encoding='utf-8'))
    def cite(title, path): return f'<h2>引用格式</h2><p class="cite">{BRAND}（{PUB[:4]}）。{title}（資料版本 {VERSION}）。{BASE_URL}{path}（{PUB} 版）</p>'
    # ---- 報告一：資料品質
    p1 = 'research/data-quality-2026-12/'
    tab = {c['key']: {} for c in AUD['checks']}
    for r in AUD['rows']:
        for k, v in r['checks'].items(): tab[k][v['status']] = tab[k].get(v['status'], 0) + 1
    rows = ''.join(f'<tr><th scope="row">{c["name"]}</th>' + ''.join(f'<td class="n">{tab[c["key"]].get(k, 0):,}</td>' for k in ('pass', 'warn', 'fail', 'unknown')) + '</tr>' for c in AUD['checks'])
    ev = AGG['by_evidence']
    erows = ''.join(f'<tr><th scope="row">{n}</th>' + ''.join(f'<td class="n">{ev[k].get(v, 0):,}</td>' for v in ('confirmed', 'partial', 'unknown', 'na')) + '</tr>' for k, n in DIM_L)
    c1 = f'''<p class="lede">這份報告說明資料庫 {AUD["events"]:,} 筆公開事件的稽核結果：哪些有證據、哪些只是部分確認、哪些來源根本沒有記載。</p>
<p class="mute">版本 {VERSION}｜發表 {AUD["generated"]}｜資料期間：事件發生於 {min(y["year"] for y in AGG["by_year"])}–{max(y["year"] for y in AGG["by_year"])} 年｜方法：每筆事件執行 15 項規則檢查，並逐一開啟 54 則消防署公告比對</p>
<h2>15 項檢查結果</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>檢查項目</th><th class="n">通過</th><th class="n">有疑點</th><th class="n">錯誤</th><th class="n">來源未記載</th></tr></thead><tbody>{rows}</tbody></table></div>
<h2>七個證據維度</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>維度</th><th class="n">已確認</th><th class="n">部分確認</th><th class="n">未知</th><th class="n">不適用</th></tr></thead><tbody>{erows}</tbody></table></div>
<h2>主要發現</h2><ul><li><b>多數事件不知道是不是住宅。</b>{T["view_unknown_use"]:,} 筆（{T["view_unknown_use"] / T["events"] * 100:.0f}%）的來源沒有建物用途，主要是消防署 2013–2024 火災事件資料；只有 {T["view_residential"]} 筆確認與住宅相關。</li>
<li><b>多數事件只有一個來源。</b>來源獨立性「已確認」的只有 {ev["independence"].get("confirmed", 0)} 筆；官方紀錄可信，但沒有第二個來源交叉比對。</li>
<li><b>稽核找到一筆不該收錄的紀錄並已下架</b>：唯一來源沒有記載死亡。</li><li>14 筆官方紀錄的案件編號日期與日期欄不一致，屬官方資料本身的差異，已逐筆標示。</li></ul>
<h2>這份報告的限制</h2><ul><li>新聞來源的連結這次沒有逐一重新開啟核對。</li><li>官方資料尚未做人工抽樣比對，目前是規則檢查加上整檔雜湊比對。</li><li>稽核由本站自行執行，不是外部第三方驗證。</li></ul>{cite('台灣房產歷史事件資料品質報告', p1)}'''
    # ---- 報告二：致死火災 2013–2024
    p2 = 'research/fatal-fires-2013-2024/'
    C = COLS; fr = [r for r in ROWS if r[C['type']] == 'fire' and r[C['year']] and 2013 <= r[C['year']] <= 2024 and 'official' in r[C['source_type']] and r[C['id']].startswith('nfa-')]
    by_y = {}; 
    for r in fr: y = by_y.setdefault(r[C['year']], [0, 0]); y[0] += 1; y[1] += r[C['deaths']] or 0
    causes = {}
    for r in fr: causes[r[C['cause']]] = causes.get(r[C['cause']], 0) + 1
    top_c = sorted(causes.items(), key=lambda x: -x[1])[:8]
    by_c = {}
    for r in fr: by_c[r[C['city']]] = by_c.get(r[C['city']], 0) + 1
    multi = sum(1 for r in fr if (r[C['deaths']] or 0) >= 2); tot_d = sum(v[1] for v in by_y.values())
    co = sum(1 for r in ROWS if r[C['type']] == 'co')
    c2 = f'''<p class="lede">消防署「火災事件資料」2013–2024 年共有 {len(fr):,} 筆致死火災列入本站（已排除自殺），合計 {tot_d:,} 人死亡。這是目前唯一涵蓋 22 縣市、12 個完整年度的官方來源。</p>
<p class="mute">版本 {VERSION}｜發表 {PUB}｜資料期間 2013–2024（完整年度）｜來源：<a href="https://data.gov.tw/dataset/13764" rel="noopener" target="_blank">政府資料開放平臺 資料集 13764</a>（更新頻率：不定期）</p>
<div class="note"><b>這些數字不是凶宅數量。</b>這份官方資料沒有建物用途欄位，火災可能發生在住宅、工廠、車輛或戶外；也不包含非火災的非自然死亡。</div>
<h2>各年件數與死亡人數</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>年份</th><th class="n">致死火災（件）</th><th class="n">死亡（人）</th></tr></thead><tbody>{''.join(f'<tr><td class="num">{y}</td><td class="n">{v[0]}</td><td class="n">{v[1]}</td></tr>' for y, v in sorted(by_y.items()))}<tr><th scope="row">合計</th><td class="n"><b>{len(fr):,}</b></td><td class="n"><b>{tot_d:,}</b></td></tr></tbody></table></div>
<h2>起火原因（官方分類，前 8 項）</h2><div class="bars">{''.join(f'<div class="bar" style="grid-template-columns:6em minmax(0,1fr) 7.5em"><span>{E(k or "未記載")}</span><i style="width:{v / top_c[0][1] * 100:.1f}%"></i><b>{v}（{v / len(fr) * 100:.0f}%）</b></div>' for k, v in top_c)}</div>
<h2>其他觀察</h2><ul><li>一次造成 2 人以上死亡的有 {multi} 件（{multi / len(fr) * 100:.0f}%）。</li><li>件數最多的縣市依序為 {'、'.join(f"{k}（{v}）" for k, v in sorted(by_c.items(), key=lambda x: -x[1])[:5])}；件數大致跟人口與建物數量有關，本站不把它解讀為危險程度。</li><li>一氧化碳中毒不在這份火災資料裡；本站另由消防署災情公告與新聞收錄 {co} 筆，涵蓋並不完整。</li></ul>
<h2>統計方法與限制</h2><ul><li>以官方案件編號計件，排除起火原因為自殺的案件。</li><li>2025 年以後官方年度資料尚未發布，只有重大事件公告，本報告不納入，也不計算 2024 年之後的增減。</li><li>2013 年的資料沒有街路段；14 筆紀錄的案件編號日期與日期欄不一致（見資料品質報告）。</li></ul>{cite('台灣致死火災官方紀錄觀察 2013–2024', p2)}'''
    art = lambda path_, name: [{'@context': 'https://schema.org', '@type': 'Article', 'headline': name, 'datePublished': PUB, 'dateModified': PUB, 'author': {'@type': 'Organization', 'name': BRAND}, 'publisher': {'@type': 'Organization', 'name': BRAND}, 'mainEntityOfPage': BASE_URL + path_}]
    for path_, name, desc, c_ in ((p1, '台灣房產歷史事件資料品質報告（2026 年 12 月）', f'{AUD["events"]:,} 筆公開事件的 15 項稽核結果與七個證據維度分布。', c1), (p2, '台灣致死火災官方紀錄觀察 2013–2024', f'消防署火災事件資料 2013–2024 年 {len(fr):,} 筆致死火災的年度、起火原因與縣市分布。', c2)):
        body = f'<section class="blk" style="padding-top:24px"><div class="wrap report" style="max-width:880px"><p class="eyebrow">研究報告</p><h1 style="font-size:clamp(26px,3.6vw,40px)">{name}</h1>{c_}</div></section>'
        page(path_, layout(path_, name, desc, body, crumbs=[('research/', '研究報告'), (path_, name)], jsonld=art(path_, name)))
    planned = [('各縣市資料涵蓋研究', '等新聞回溯完成後發表'), ('不動產交易告知義務司法研究', '等司法資料介接後發表')]
    c = f'''<p class="lede">研究報告用本站已核准的公開資料撰寫，每份都寫明版本、資料期間、方法與限制。媒體與研究者引用時請使用文末的引用格式。</p>
<div class="rlist"><a class="card" href="{rel('research/', p2)}"><p class="eyebrow" style="margin:0">年度觀察・{PUB}</p><h2>台灣致死火災官方紀錄觀察 2013–2024</h2><p style="margin:0;color:var(--mute)">{len(fr):,} 件、{tot_d:,} 人死亡；起火原因、年度與縣市分布。</p></a>
<a class="card" href="{rel('research/', p1)}"><p class="eyebrow" style="margin:0">資料品質・{AUD["generated"]}</p><h2>台灣房產歷史事件資料品質報告</h2><p style="margin:0;color:var(--mute)">{AUD["events"]:,} 筆事件 × 15 項稽核；七個證據維度的分布與主要發現。</p></a></div>
<h2 style="margin-top:32px">準備中</h2><ul style="padding-left:20px">{''.join(f'<li><b>{a_}</b>：{b_}。</li>' for a_, b_ in planned)}</ul>'''
    simple('research/', f'研究報告｜{BRAND}', '台灣房產歷史事件的研究報告：致死火災官方紀錄觀察、資料品質報告，附統計方法與引用格式。', '研究報告', '研究報告中心', c, '研究報告')

def build_404():
    body = f'<section class="blk"><div class="wrap"><h1>找不到這個頁面</h1><p class="lede">網址可能已變更。可以從<a href="{rel("404/", "")}">首頁</a>或<a href="{rel("404/", "events/")}">事件資料庫</a>重新查詢。</p></div></section>'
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
    build_home(); build_cities(); build_events(); build_event_pages(); build_map(); build_stats(); build_guide(); build_methodology(); build_misc(); build_policy(); build_research(); build_404()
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
    # site/PRODUCTION_EDITION 記正式站是哪一版（v7：2026-12-22 起；v8：2026-12-31 起）。每日排程照舊執行本檔，
    # 由該版的產生器建置 public/risk-map/，不會用 V3 覆蓋（檔案不存在時才由本檔產生 V3）。
    _ed = HERE / 'PRODUCTION_EDITION'
    _dir = {'v7': 'v4', 'v8': 'v8'}.get(_ed.read_text(encoding='utf-8').strip()) if _ed.exists() else None
    if _dir and not STAGING and '--out' not in sys.argv:
        import subprocess
        print(f'site/PRODUCTION_EDITION = {_ed.read_text(encoding="utf-8").strip()}：正式站由 site/{_dir}/switch_to_production.sh 建置')
        if _dir == 'v4':      # 從 V8 退回時，清掉只有 V8 用的資料檔
            for q in ('data/h', 'geo/c8'): shutil.rmtree(OUT / q, ignore_errors=True)
            (OUT / 'data/corrections.csv').unlink(missing_ok=True)
        subprocess.run(['bash', str(HERE / _dir / 'switch_to_production.sh')], check=True)
        sys.exit(0)
    write_all()
