#!/usr/bin/env python3
"""凶宅研究所 V8 產生器：Map-first 版面（2026-12-30 業主規格）。
用法（在 riskmap/ 執行）：
  bash site/v8/build.sh                         預覽版 → public/risk-map-preview/（noindex、不寫 sitemap）
  bash site/v8/switch_to_production.sh          正式站 public/risk-map/（2026-12-31 業主核准後換成 V8；每日排程由 site/build_site.py 呼叫）
做法：以模組匯入 V7 產生器 site/v4/build_v4.py（它又匯入 V3 的 build_site.py），沿用資料讀取、內容頁與文字口徑，覆寫版型、首頁、地圖、事件、統計、司法頁。
所有數字由 data/*.json 計算；這裡沒有寫死的件數，也沒有業主原型包裡的 snapshot.json。"""
import sys, pathlib, re, json, hashlib, collections, shutil, math, html
HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'v4'), str(HERE)]
import build_v4 as V      # noqa: E402  讀 sys.argv 的 --production、--out
import geo8, data8        # noqa: E402
B = V.B; E, ic, fmt, rel = B.E, B.ic, B.fmt, B.rel
K, T, ROWS, COLS, EVENTS, CORR = V.K, V.T, V.ROWS, V.COLS, V.EVENTS, V.CORR
OUT, PRODUCTION, VERSION, AS_OF = V.OUTDIR, V.PRODUCTION, V.VERSION, V.DATA_AS_OF
LIVE8 = PRODUCTION or (V.RM / 'site/PRODUCTION_EDITION').read_text(encoding='utf-8').strip() == 'v8'      # 正式站已經是 V8：預覽站的說明與更新紀錄跟著改
STAGE = '' if PRODUCTION else '（預覽站，正式站是 simonhc.com/risk-map/）' if LIVE8 else '（V8 預覽版，正式站仍為 V7）'
ROAD_ONLY = B.MAN.get('registry_precision') == 'road'
R_ = lambda r, k: r[COLS[k]]
SLUG = {c['name']: c['slug'] for c in B.COUNTIES}; NAME = {c['slug']: c['name'] for c in B.COUNTIES}
_s = V._sym
B.ICONS = B.ICONS.replace('</svg>', ''.join(_s(n) for n in ('panel-right-close', 'panel-right-open', 'chevron-left', 'rotate-ccw', 'mouse-pointer-2', 'play', 'pause', 'expand', 'table-2', 'loader-circle', 'circle-check')) + '</svg>', 1) if B.ICONS.rstrip().endswith('</svg>') else B.ICONS
_ic_end = B.ICONS.rfind('</svg>')
# 上面的 replace 只會換到第一個 </svg>；圖示檔最外層只有一個結尾，這裡再確認一次
assert B.ICONS.count('id="i-panel-right-close"') == 1

# ---------- 帶雜湊檔名的資產 ----------
ASSETS = {}      # 檔名 → 內容（輸出到 assets/）
def _min_css(s):
    s = re.sub(r'/\*[\s\S]*?\*/', '', s); s = re.sub(r'\s+', ' ', s); return re.sub(r'\s*([{};,>])\s*', r'\1', s).replace(';}', '}').strip()
def css_bundle():
    v8 = (HERE / 'assets/v8.css').read_text(encoding='utf-8'); m = re.search(r'/\*@dark([\s\S]*?)@\*/', v8); dk = m[1]
    v8 = v8.replace(m[0], '[data-theme=dark]{' + dk + '}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){' + dk + '}}')
    parts = [(B.HERE / 'assets/app.css').read_text(encoding='utf-8'), (V.HERE / 'assets/v4.css').read_text(encoding='utf-8'), (V.HERE / 'assets/v7.css').read_text(encoding='utf-8'), v8]
    return _min_css('\n'.join(parts))
def asset(name, text):
    b = text.encode('utf-8') if isinstance(text, str) else text
    stem, ext = name.rsplit('.', 1); f = f'{stem}.{hashlib.sha256(b).hexdigest()[:10]}.{ext}'; ASSETS[f] = b; return 'assets/' + f
def src(name):
    for d in (HERE, V.HERE, B.HERE):
        if (d / 'assets' / name).exists(): return (d / 'assets' / name).read_bytes()
    raise FileNotFoundError(name)
_NM = V.RM / 'node_modules'
VENDOR = {'assets/vendor/maplibre-gl.js': _NM / 'maplibre-gl/dist/maplibre-gl.js', 'assets/vendor/maplibre-gl.css': _NM / 'maplibre-gl/dist/maplibre-gl.css', 'assets/vendor/echarts.min.js': _NM / 'echarts/dist/echarts.min.js'}
_H = {}
def hashed(s):
    """assets/ 裡的檔名 → 帶雜湊的檔名。內容改了檔名就換，不靠 ?v=（正式站的快取鍵不看查詢字串）。"""
    if s not in _H:
        if s in VENDOR: _H[s] = asset('vendor/' + s.rsplit('/', 1)[1], VENDOR[s].read_bytes())
        else: _H[s] = asset(s.split('/', 1)[1], src(s.split('/', 1)[1]))
    return _H[s]
B.vsrc = lambda path, s: rel(path, hashed(s))
CSS = asset('v8.css', css_bundle())
FAV = hashed('assets/favicon.svg')
DATA = {}        # 名稱 → data/h/ 的檔案（寫進每頁的 RM.f）

# ---------- 導覽 ----------
NAV = [('', '地圖查詢'), ('events/', '歷史事件'), ('statistics/', '統計研究'), ('legal/', '司法實證'), ('guide/', '購屋查證')]
MORE = [('查詢與研究', [('map/', '完整地圖', '街道底圖、篩選、年份時間軸'), ('city/', '22 縣市資料', '各縣市與行政區的收錄狀況'), ('disclosures/', '實價登錄交易揭露', '備註欄揭露非自然死亡的交易'), ('research/', '研究報告', '資料品質與官方火災觀察'), ('checklist/', '免費查證清單', '買房、租屋前逐項確認')]),
        ('方法與政策', [('methodology/', '資料來源與方法', '來源、分級、去重、涵蓋率'), ('updates/', '更新與更正紀錄', '每次作業與更正都公開'), ('report/', '資料更正及通報', '回報錯誤或申請下架'), ('policy/', '編輯與資料政策', '收錄標準、隱私、利益揭露'), ('about/', '關於凶宅研究所', '創辦人與研究原則')])]
NAV_OF = {'map/': '', 'city/': '', 'disclosures/': 'statistics/', 'research/': 'statistics/', 'checklist/': 'guide/'}
LOGO = f'<span class="mk8" aria-hidden="true">{ic("map-pin-house")}</span>'
bh = V.bh; PARENT, SOCIAL = V.PARENT, V.SOCIAL
FONT = "https://fonts.googleapis.com/css2?family=Inter:wght@400..800&family=Noto+Sans+TC:wght@400..800&display=swap"
LIMIT = '查到紀錄不代表特定住宅；查無紀錄也不代表沒有事故。'
nb = lambda t: ''.join(f'<span class="nb">{x}</span>' for x in re.findall(r'[^；，]+[；，]?', t))   # 手機換行時整句一起換，不把「事故。」單獨留在下一行

def footer(path):
    a = lambda p, t: f'<li><a href="{rel(path, p)}">{t}</a></li>'
    social = [('Facebook', SOCIAL.get('facebook')), ('YouTube', SOCIAL.get('youtube')), ('Instagram', SOCIAL.get('instagram')), ('LINE 官方帳號', SOCIAL.get('line'))]
    loc = '所有紀錄最細只到路段，不顯示門牌、樓層與戶別。' if ROAD_ONLY else '實價登錄備註的紀錄依政府公開的門牌顯示，其他來源最細到路段。'
    return f'''<footer class="f8"><div class="w8">
<div class="fbr"><a class="lg8" href="{rel(path, '')}">{LOGO}<span><b>{B.BRAND}</b><small>PROPERTY INCIDENT INSTITUTE</small></span></a><p>{B.SLOGAN}{E(PARENT["spirit"])}</p><p>{V.SIGN_BY}・母品牌 <a href="{bh(PARENT["hub_url"])}">{E(B.PARENT_BRAND)}</a></p></div>
<div><h2>查詢與研究</h2><ul>{a('', '地圖查詢')}{a('events/', '歷史事件')}{a('statistics/', '統計研究')}{a('legal/', '司法實證')}{a('guide/', '購屋查證')}{''.join(a(p, t) for p, t, _ in MORE[0][1])}</ul></div>
<div><h2>方法與政策</h2><ul>{''.join(a(p, t) for p, t, _ in MORE[1][1])}</ul></div>
<div><h2>SIMON HC 相關品牌</h2><ul>{''.join(f'<li><a href="{bh(b["canonical_url"])}">{E(b["brand_name"])}</a></li>' for b in V.LIVE if b['brand_id'] != 'risk-map')}<li><a href="{bh(PARENT["hub_url"])}">品牌中心</a></li></ul></div>
<div><h2>創辦人與聯絡</h2><ul><li><a href="{bh(PARENT["founder_url"])}">創辦人 Simon</a></li>{''.join(f'<li><a href="{E(u)}" target="_blank" rel="me noopener">{n}</a></li>' for n, u in social if u)}<li><a href="mailto:{E(SOCIAL["email"])}">Email</a></li></ul></div>
<p class="fn">資料版本 <code>{VERSION}</code>，整理至 {AS_OF}{STAGE}。資料來自政府公開資料、新聞查證與司法院公開裁判，每筆都附來源，不公開當事人身分。{loc}{LIMIT}收錄紀錄不等於法律上認定的凶宅；本站資訊僅供參考，不構成法律意見。消防署資料依「政府資料開放授權條款第 1 版」使用；行政區界 © 內政部國土測繪中心。</p>
</div></footer>'''

# <script>RM.css=1</script>：行內程式會等前面的樣式表載完才執行，解析也跟著等，所以後面的 defer 程式一定在樣式套用後才跑。
# WebKit（Safari、iPhone）的 defer 程式不等樣式表，第一次造訪時會用沒有樣式的尺寸去算面板高度與地圖範圍（2026-12-31 在 WebKit 實測發現）。
def layout8(path, title, desc, body, crumbs=None, scripts=(), noindex=False, jsonld=None, active=None, head_extra='', main_cls='', full=False, extra_js='', data=None, nofoot=False):
    canon = B.BASE_URL + path; active = active if active is not None else path
    top = active if active in [p for p, _ in NAV] else NAV_OF.get(active, NAV_OF.get(active.split('/')[0] + '/'))
    cur = lambda p: ' aria-current="page"' if p == active else ''
    in_more = top is None and any(active == p for _, xs in MORE for p, _, _ in xs)
    nav = ''.join(f'<a href="{rel(path, p)}"{cur(p) if p == active else (" aria-current=true" if p == top else "")}>{t}</a>' for p, t in NAV)
    more = ''.join(f'<div><p>{g}</p>' + ''.join(f'<a href="{rel(path, p)}"{cur(p)}>{t}<small>{d}</small></a>' for p, t, d in xs) + '</div>' for g, xs in MORE)
    drawer = ''.join(f'<a href="{rel(path, p)}"{cur(p)}>{t}</a>' for p, t in NAV) + ''.join(f'<p>{g}</p><div>' + ''.join(f'<a href="{rel(path, p)}"{cur(p)}>{t}</a>' for p, t, _ in xs) + '</div>' for g, xs in MORE) + f'<p>母品牌</p><a href="{bh(PARENT["hub_url"])}">SIMON HC 品牌中心</a>'
    cr, ld = '', list(jsonld or [])
    if crumbs:
        items = [('', '地圖查詢')] + crumbs
        cr = '<nav class="crumbs w8" aria-label="麵包屑"><ol>' + ''.join(f'<li><a href="{rel(path, p)}">{E(t)}</a></li>' if i < len(items) - 1 else f'<li><span aria-current="page">{E(t)}</span></li>' for i, (p, t) in enumerate(items)) + '</ol></nav>'
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': t, 'item': B.BASE_URL + p} for i, (p, t) in enumerate(items)]})
    ft = title if B.BRAND in title else f'{title}｜{B.BRAND}'
    is_ev = path.startswith('event/'); f = '' if is_ev or not DATA else f',f:{data8.dumps(DATA if data is None else {k: DATA[k] for k in data})}'
    sc = ''.join(f'<script src="{B.vsrc(path, s)}" defer></script>' for s in ('assets/app8.js',) + tuple(scripts))
    return f'''<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(ft)}</title><meta name="description" content="{E(desc)}">{'<meta name="robots" content="noindex,follow">' if noindex or not PRODUCTION else ''}
<link rel="canonical" href="{canon}"><meta property="og:type" content="website"><meta property="og:site_name" content="{E(V.SIGN)}"><meta property="og:title" content="{E(ft)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}">
<meta property="og:image" content="{B.BASE_URL}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="zh_TW"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#19312D" media="(prefers-color-scheme: dark)"><link rel="icon" href="{rel(path, FAV)}" type="image/svg+xml">
<script>try{{var t=localStorage.getItem('rm-theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}window.RM={{base:'{rel(path, '') if path else './'}',idx:'',v:'{VERSION}'{f}}};if(matchMedia('(min-width:820px)').matches){{var l=document.createElement('link');l.rel='stylesheet';l.href='{FONT}';l.media='print';l.onload=function(){{l.media='all'}};document.head.appendChild(l)}}</script>
<link rel="stylesheet" href="{rel(path, CSS)}"><script>RM.css=1</script>{head_extra}{''.join(f'<script type="application/ld+json">{B.J(x)}</script>' for x in ld)}
</head><body{' class="full"' if full else ''}>{B.ICONS}
<a class="skip" href="#main">跳到主要內容</a>
<header class="h8"><div class="w8"><a class="lg8" href="{rel(path, '')}">{LOGO}<span><b>{B.BRAND}</b><small>PROPERTY INCIDENT INSTITUTE</small></span><span class="vh">首頁</span></a>
<nav class="nv8" aria-label="主要導覽">{nav}<details{" data-on" if in_more else ""}><summary>更多{ic('chevron-down', 'ic sm')}</summary><div class="mo8">{more}</div></details></nav>
<a class="by8" href="{bh(PARENT["hub_url"])}" title="SIMON HC 品牌中心"><span><i>by</i> <b>SIMON HC ASSET</b></span>{ic('arrow-up-right', 'ic sm')}</a>
<a class="ib8 find8" href="{rel(path, 'events/')}" aria-label="搜尋歷史事件">{ic('search')}</a><button class="ib8" id="themeBtn" type="button" aria-label="切換深色或淺色">{ic('moon')}</button><button class="ib8 menu8" id="menuBtn" type="button" aria-label="開啟選單" aria-expanded="false" aria-controls="drawer">{ic('menu')}</button></div>
<nav class="dw8" id="drawer" aria-label="完整選單">{drawer}</nav></header>
{cr}<main id="main" class="{main_cls}">{body}</main>
{'' if nofoot else footer(path)}
<div class="tip" id="tip" role="tooltip"></div>{sc}{extra_js}{'<script src="/visits.js" defer></script>' if PRODUCTION else ''}
</body></html>'''
B.layout = layout8

_CELL = re.compile(r'<(t[dh])((?:\s[^>]*)?)>([\s\S]*?)</\1>')
def _wid(inner): return max(sum(1 if ord(c) > 0x2E7F else .56 for c in html.unescape(re.sub(r'<[^>]+>', '', x)).strip()) for x in re.split(r'<br\s*/?>|<small class="bl"', inner))
def fit_tables(h):
    """窄畫面不要把短詞擠成直排：短的儲存格不換行，長文字留最小寬度，放不下就讓表格左右捲；有兩欄以上長文字的，手機改成一筆一塊。"""
    def cell(m):
        w = _wid(m[3]); c = 'nw' if w <= 9 else 'mm' if w <= 16 else 'mw'; a = m[2]
        a = re.sub(r'class="([^"]*)"', lambda k: f'class="{k[1]} {c}"', a, count=1) if 'class="' in a else f'{a} class="{c}"'
        return f'<{m[1]}{a}>{m[3]}</{m[1]}>'
    def table(t):
        rows = [[_wid(c[2]) for c in _CELL.findall(r)] for r in re.findall(r'<tr[^>]*>([\s\S]*?)</tr>', t[0])]; cols = [max(r[i] for r in rows if i < len(r)) for i in range(max(map(len, rows), default=0))]
        long = sum(w > 16 for w in cols); need = sum((w if w <= 9 else 7 if w <= 16 else 13) * 14 + 22 for w in cols)   # 在手機上至少要多寬
        return _CELL.sub(cell, stack_table(t[0]) if '<thead>' in t[0] and 'colspan' not in t[0] and (long > 1 or long and len(cols) <= 4 and need > 340) else t[0])
    return re.sub(r'<table[\s\S]*?</table>', table, h)
def stack_table(t):
    """欄多、文字又長的表：手機改成一筆一塊，每格前面標欄名。加上 role，改了 display 後讀屏軟體仍讀得出是表格。"""
    heads = [re.sub(r'<[^>]+>', '', x[2]) for x in _CELL.findall(re.search(r'<thead>([\s\S]*?)</thead>', t)[1])]
    def row(m):
        i = iter(heads); return '<tr role="row">' + _CELL.sub(lambda c: f'<{c[1]}{c[2]} role="{"rowheader" if c[1] == "th" else "cell"}" data-l="{E(next(i))}">{c[3]}</{c[1]}>', m[1]) + '</tr>'
    a, b = t.split('</thead>', 1); a = a.replace('<tr>', '<tr role="row">').replace('<th', '<th role="columnheader"').replace('<th role="columnheader"ead', '<thead role="rowgroup"')
    if 'class="' not in a.split('>', 1)[0]: a = a.replace('<table', '<table class=""', 1)
    return re.sub(r'<table([^>]*)class="([^"]*)"', r'<table\1role="table" class="\2 stk"', a, count=1) + '</thead>' + re.sub(r'<tr>([\s\S]*?)</tr>', row, b).replace('<tbody>', '<tbody role="rowgroup">')

_JS_IC = None
def page8(path, html_):
    """只保留這一頁用得到的圖示（HTML 裡用到的＋程式會動態產生的）。"""
    global _JS_IC
    if _JS_IC is None: _JS_IC = set(re.findall(r"(?:#i-|ic\('|ic8\(')([a-z0-9-]+)", ''.join(p.read_text(encoding='utf-8') for p in (HERE / 'assets').glob('*.js'))))
    used = set(re.findall(r'href="#i-([a-z0-9-]+)"', html_)) | {'sun', 'moon', 'menu', 'x'} | (set() if path.startswith('event/') else _JS_IC)
    B.PAGES[path] = html_.replace(B.ICONS, re.sub(r'<symbol id="i-([a-z0-9-]+)"[\s\S]*?</symbol>', lambda m: m[0] if m[1] in used else '', B.ICONS))
B.page = page8

# ---------- 地圖幾何與資料 ----------
TOPO = geo8.Topo(V.RM / 'data/geo/towns.topo.json')
CC = {name: code for code, (_, name) in TOPO.counties.items()}
assert {c['name']: c['code'] for c in B.COUNTIES} == CC, '縣市代碼和界線檔不同'
_ll = lambda lon, lat: tuple(round(v, 1) for v in geo8.P(lon, lat))
# 縣市統計標記的位置：預設是多邊形內離邊界最遠的點；下列縣市改放在平地一側（仍在自己的界線內），標籤才排得開。只是統計標記，不是事故位置。
PIN = {'高雄市': _ll(120.44, 22.76), '嘉義縣': _ll(120.62, 23.42), '屏東縣': _ll(120.57, 22.50), '新北市': _ll(121.60, 24.93), '南投縣': _ll(120.92, 23.86)}
SIDE = {'桃園市': 'W', '新竹市': 'W', '苗栗縣': 'W', '台中市': 'W', '彰化縣': 'W', '雲林縣': 'W', '嘉義市': 'W', '台南市': 'W', '高雄市': 'W', '屏東縣': 'W', '基隆市': 'E', '新北市': 'E', '宜蘭縣': 'E', '花蓮縣': 'E', '台東縣': 'E',
        '台北市': 'N', '新竹縣': 'in', '嘉義縣': 'in', '南投縣': 'in', '澎湖縣': 'L', '金門縣': 'in', '連江縣': 'in'}
SHORT = lambda n: n if n[:2] in ('新竹', '嘉義') else n[:-1]
def _inside(x, y, polys):
    for p in polys:
        c = False
        for r in p:
            for i in range(len(r)):
                ax, ay = r[i]; bx, by = r[i - 1]
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
        if c: return True
    return False
MAIN = max((p for _, (g, _) in TOPO.counties.items() for p in TOPO.polys(g, 0.7)), key=len)
_LAND = [p for c, (g, n) in TOPO.counties.items() if n not in ('澎湖縣', '金門縣', '連江縣') for p in TOPO.polys(g, 0.7) if max(geo8.bbox([p])[2] - geo8.bbox([p])[0], geo8.bbox([p])[3] - geo8.bbox([p])[1]) > 30]
def coast(y, side):
    """高度 y（±10 unit）處，台灣本島最西或最東的 x。"""
    xs = [ax + (y + d - ay) / (by - ay) * (bx - ax) for d in (-10, 0, 10) for p in _LAND for r in p for (ax, ay), (bx, by) in zip(r, r[1:]) if (ay > y + d) != (by > y + d)]
    return round(min(xs) if side == 'W' else max(xs), 1)
CNT = {}      # 縣市或行政區代碼 → [全部, 住宅相關, 交易揭露]
for r in ROWS:
    f3 = (1, R_(r, 'view') == 'residential', R_(r, 'source_type') == 'registry')
    for code in {CC[R_(r, 'city')], R_(r, 'district_code') or ''} - {''}:
        c = CNT.setdefault(code, [0, 0, 0])
        for i in range(3): c[i] += f3[i]
GEO, WS = {}, {}
def build_geo():
    """每個縣市一個幾何檔（鄉鎮市區界、標籤點），以及較細的全台輪廓；檔名帶雜湊。"""
    g8 = OUT / 'geo' / 'c8'; shutil.rmtree(g8, ignore_errors=True); g8.mkdir(parents=True)
    main_town, lp = {}, {}
    for code, (g, city, name) in TOPO.towns.items():
        x, y, r = geo8.label_point(TOPO.polys(g, 0)); lp[code] = [round(x, 1), round(y, 1), round(r, 1)]; main_town.setdefault(city, []).append([code, geo8.path(TOPO.polys(g, 0), 100, 0, 8), *lp[code]])
    for city, ts in main_town.items():
        cg = TOPO.counties[CC[city]][0]; big = [p for p in TOPO.polys(cg, 0)]
        # 畫面範圍以主要島嶼為準（金門的烏坵、高雄的東沙離本體很遠，不放進預設範圍，仍可平移過去）
        m = geo8.bbox([max(big, key=lambda p: (geo8.bbox([p])[2] - geo8.bbox([p])[0]) * (geo8.bbox([p])[3] - geo8.bbox([p])[1]))]); w = max(m[2] - m[0], m[3] - m[1])
        near = [p for p in big if (lambda b: b[0] > m[0] - w * 1.1 and b[2] < m[2] + w * 1.1 and b[1] > m[1] - w * 1.1 and b[3] < m[3] + w * 1.1 and max(b[2] - b[0], b[3] - b[1]) > w * .02)(geo8.bbox([p]))]
        bb = [round(v, 1) for v in geo8.bbox(near)]
        GEO[city] = dict(f=data8.put(g8, SLUG[city], dict(s=100, t=sorted(ts), o=geo8.path(big, 100, 0, 8), b=bb)), b=bb)
    GEO['nat'] = data8.put(g8, 'nat', dict(s=10, c={c: geo8.path(TOPO.polys(g, 0.12), 10, 0, 4) for c, (g, _) in TOPO.counties.items()}))
    GEO['towns'] = data8.put(g8, 'towns', dict(s=1, t={c: geo8.path(TOPO.polys(g, 0.6), 1, 1, 1.2) for c, (g, _, _) in TOPO.towns.items()}, l=lp))
    d = TOPO.raw; GEO['topo'] = data8.put(g8, 'topo', dict(transform=d['transform'], arcs=d['arcs'], towns=[[g['properties']['TOWNCODE'], g['type'][0], g['arcs']] for g in d['objects']['towns']['geometries']],
                                                           counties=[[g['properties']['COUNTYCODE'], g['type'][0], g['arcs']] for g in d['objects']['counties']['geometries']]))   # 街道底圖引擎用：國土測繪中心界線的拓撲格式，縣市與鄉鎮共用邊界
def ws_data():
    """地圖工作台需要的資料：縣市與行政區的名稱、件數、標記位置、範圍。件數和 data/index.json 同一批。"""
    c = {}
    for n in B.ORDER:
        code = CC[n]; g = TOPO.counties[code][0]
        x, y = PIN.get(n) or [round(v, 1) for v in geo8.label_point(TOPO.polys(g, 0))[:2]]
        assert _inside(x, y, TOPO.polys(g, 0)), f'{n} 的統計標記不在界線內'
        sd = SIDE[n]; e = dict(s=SLUG[n], n=n, h=SHORT(n), x=x, y=y, d=sd, k=CNT.get(code, [0, 0, 0]), b=GEO[n]['b'], f=GEO[n]['f'], t=[[t, B.TOWNS[t]['name']] + CNT.get(t, [0, 0, 0]) for t in sorted(B.CNAME[n]['towns'])])
        if sd in 'WE': e['q'] = coast(y, sd)
        elif sd == 'L': e['q'] = round(min(q[0] for p in TOPO.polys(g, 0) for r in p for q in r if abs(q[1] - y) < 16), 1)      # 離島：標籤放在島群左邊，不壓在島上
        e['l'] = [round(v, 1) for v in geo8.label_point(TOPO.polys(g, 0))]
        c[code] = e
    yrs = [y['year'] for y in V.V4['incident_by_year']]
    return dict(o=[CC[n] for n in B.ORDER], r=[[g, [CC[n] for n in ns]] for g, ns in V.REGIONS], c=c, nat=GEO['nat'], towns=GEO['towns'], topo=GEO['topo'], tot=[K['records'], K['residential'], K['registry_units']], ny=[T['districts_with_events'], T['districts']], yr=[min(yrs), max(yrs)], asof=AS_OF, tx=K['registry_transactions'])

NB = geo8.NAT; _a, _b = geo8.P(NB[0], NB[3]), geo8.P(NB[2], NB[1]); VB = (_a[0] - 20, _a[1] - 20, _b[0] - _a[0] + 40, _b[1] - _a[1] + 40); K0 = .46   # K0：桌面版約略的 px／unit，靜態版面用
def rad(n, mx, big=20.0): return max(2.6, big * math.sqrt(n / mx)) if n else 3.2
def nat_svg(fill=False):
    """全台地圖（沒有 JavaScript 也看得到）：行政區界、縣市統計圓、經緯線與比例。互動由 map8.js 接手，沿用同一組路徑。"""
    order = sorted(B.ORDER, key=lambda n: -CNT[CC[n]][0]); mx = CNT[CC[order[0]]][0]
    br = B.breaks([CNT[CC[n]][0] for n in B.ORDER]); zc = lambda n: f' class="z{B.cls_of(CNT[CC[n]][0], br)}"' if fill else ''
    paths = ''.join(f'<path data-c="{CC[n]}"{zc(n)} d="{geo8.path(TOPO.polys(TOPO.counties[CC[n]][0], 0.7), 1, 1, 2.2)}"/>' for n in B.ORDER)
    u = 1 / K0; gr = ''.join(f'M{geo8.P(lo, 27)[0]:.0f} 0V1700' for lo in range(118, 124)) + ''.join(f'M0 {geo8.P(118, la)[1]:.0f}H1600' for la in range(21, 27))
    mk = ''
    for n in order:
        d = WS['c'][CC[n]]; x, y, c = d['x'], d['y'], d['k'][0]; r = rad(c, mx) * u; t = f'{d["h"]} <tspan>{c:,}</tspan>'; ln, tx, ty, an, cl = '', x, y + 4.5 * u, 'start', ''
        if d['d'] == 'W': tx, an = d['q'] - 12 * u, 'end'; ln = f'M{tx + 3 * u:.0f} {y:.0f}H{x - r:.0f}'
        elif d['d'] == 'E': tx = d['q'] + 12 * u; ln = f'M{tx - 3 * u:.0f} {y:.0f}H{x + r:.0f}'
        elif d['d'] == 'N': ty, an = 418, 'middle'; ln = f'M{x:.0f} {ty + 5 * u:.0f}V{y - r:.0f}'
        elif d['d'] == 'L': tx, an = d['q'] - 5 * u, 'end'
        else: tx, cl = x + r + 5 * u, ' ld'
        if n in ('金門縣', '連江縣'): continue      # 不在這個範圍內，另外放小圖
        if fill: mk += f'<text class="tl z{B.cls_of(c, br)}" x="{d["l"][0]}" y="{d["l"][1]}" font-size="26">{d["h"]}</text>'; continue
        mk += f'<g class="mk{"" if c else " z"}" data-c="{CC[n]}">{f"""<path class="ln" d="{ln}"/>""" if ln else ""}<circle class="mb" cx="{x}" cy="{y}" r="{r:.1f}"/><text class="ml{cl}" x="{tx:.0f}" y="{ty:.0f}" text-anchor="{an}">{t}</text></g>'
    sea = ''.join(f'<text class="st" data-u="{p[0]:.0f},{p[1]:.0f},{rt}" x="{p[0]:.0f}" y="{p[1]:.0f}" transform="rotate({rt} {p[0]:.0f} {p[1]:.0f})" text-anchor="middle">{t}</text>' for t, p, rt in (('臺灣海峽', geo8.P(119.78, 24.42), -62), ('太平洋', geo8.P(121.98, 22.42), 0)))
    return (f'<svg class="m8{" fl" if fill else ""}" id="m8" viewBox="{VB[0]:.0f} {VB[1]:.0f} {VB[2]:.0f} {VB[3]:.0f}" role="img" aria-label="全台 22 縣市已收錄紀錄分布圖；{"顏色深淺" if fill else "圓圈大小"}是縣市收錄筆數，不是事故位置。相同數字見旁邊的縣市列表。">'
            f'<g class="gg"><path class="gr" d="{gr}"/><use class="co" href="#ct8"/><g class="ct" id="ct8">{paths}</g><g class="tg"></g><use class="cb" href="#ct8"/></g><g class="ov">{sea}{mk}</g></svg>')
def inset(n):
    code = CC[n]; ps = TOPO.polys(TOPO.counties[code][0], 0); b = GEO[n]['b']; ps = [p for p in ps if geo8.bbox([p])[0] >= b[0] - 1 and geo8.bbox([p])[2] <= b[2] + 1 and geo8.bbox([p])[1] >= b[1] - 1 and geo8.bbox([p])[3] <= b[3] + 1]
    w, h = b[2] - b[0], b[3] - b[1]; s = min(42 / w, 32 / h)
    d = geo8.path([[[((x - b[0]) * s + (44 - w * s) / 2, (y - b[1]) * s + (34 - h * s) / 2) for x, y in r] for r in p] for p in ps], 1, 1, .5)
    return f'<button type="button" data-c="{code}"><svg viewBox="0 0 44 34" aria-hidden="true"><path d="{d}"/></svg><span>{n[:2]}<b class="num" data-n="{code}">{CNT.get(code, [0])[0]}</b></span><small><i>另圖・</i>比例不同</small></button>'
def county_list(path, hg='h4'):
    mx = max(CNT[CC[n]][0] for n in B.ORDER)
    return ''.join(f'<{hg}>{g}</{hg}>' + ''.join(f'<a class="li8" href="{rel(path, "city/" + SLUG[n] + "/")}" data-c="{CC[n]}" style="--w:{CNT[CC[n]][0] / mx * 100:.1f}%"><span>{n}</span><b>{CNT[CC[n]][0]:,}</b><i></i></a>' for n in ns) for g, ns in V.REGIONS)
def recent(n):
    pool = [e for e in EVENTS.values() if e['source_type'] != 'registry' and e['location_precision'] in ('road', 'landmark') and e['verification_level'] in ('A', 'B')]
    pool.sort(key=lambda e: (e['last_verified_at'] or '', e['event_date'] or '', e['event_id']), reverse=True); return pool[:n]
LVS = {'A': 'A 級・官方紀錄', 'B': 'B 級・多方查證', 'C': 'C 級・單一來源'}
def workspace(path, full=False):
    yr = WS['yr']; rec = ''.join(f'<li><a href="{rel(path, "event/" + e["event_id"] + "/")}">{E(e["public_location_label"])}<small>{E(e["event_date"])}・{B.TYPE_L[e["event_type"]]}</small></a></li>' for e in recent(3))
    modes = [('all', '全部紀錄'), ('res', '住宅相關'), ('dis', '交易揭露')]
    seg = f'''<div class="sm8" id="wsMode" role="radiogroup" aria-label="紀錄類型">{''.join(f'<button type="button" role="radio" aria-checked="{"true" if i == 0 else "false"}" data-m="{k}"{"" if i == 0 else " tabindex=-1"}>{t}</button>' for i, (k, t) in enumerate(modes))}</div>
<label class="ws-ms"><span class="vh">紀錄類型</span><select id="wsModeS">{''.join(f'<option value="{k}">{t}</option>' for k, t in modes)}</select></label>'''
    if full:
        bases = ''.join(f'<label class="rd8"><input type="radio" name="base" value="{k}"{" checked" if k == "none" else ""}><span>{t}<small>{d}</small></span></label>' for k, t, d in BASES)
        headbar = f'''<h1 class="vh">全台房產歷史地圖</h1><div class="ws-h">{search_box(path, '找縣市、行政區或路名')}<div class="ws-t"><p class="ws-p" id="wsPath"><span>全台灣</span></p></div>{seg}
<button class="b8" id="fBtn" type="button" aria-expanded="false" aria-controls="fp">{ic('sliders-horizontal', 'ic sm')}<span>篩選</span><b class="nb8" id="fN" hidden></b></button><button class="b8" id="lBtn" type="button" aria-expanded="false" aria-controls="lp">{ic('layers', 'ic sm')}<span>圖層</span></button><button class="b8" id="shBtn" type="button" aria-label="分享：複製這個畫面的連結">{ic('share-2', 'ic sm')}<span>分享</span></button></div>'''
        tabs = f'''<div class="ws-tb" role="tablist" aria-label="面板內容"><button type="button" role="tab" id="wsT1" aria-controls="wsL" aria-selected="true">行政區</button><button type="button" role="tab" id="wsT3" aria-controls="wsL" aria-selected="false">紀錄</button><button type="button" role="tab" id="wsT2" aria-controls="wsR" aria-selected="false">摘要</button></div>'''
        extra = f'''<div class="pp8 fp8" id="fp" role="dialog" aria-label="篩選條件" hidden><div class="pp-h"><b>篩選</b><button class="ib8" type="button" data-x aria-label="關閉篩選">{ic('x')}</button></div><div class="pp-b">{filter_fields(yr)}</div><div class="pp-f"><button class="b8" type="button" id="fReset">清除</button><button class="b8 p" type="button" data-x id="fDone">看結果</button></div></div>
<div class="pp8 lp8" id="lp" role="dialog" aria-label="圖層" hidden><div class="pp-h"><b>圖層</b><button class="ib8" type="button" data-x aria-label="關閉圖層">{ic('x')}</button></div><div class="pp-b">
<fieldset><legend>底圖</legend>{bases}<label class="ff8" id="bmRow" hidden><span>街道圖磚來源</span><select id="bmSel"><option value="ofm">OpenFreeMap（OpenStreetMap 資料）</option><option value="nlsc">國土測繪中心 臺灣通用電子地圖</option></select></label><p class="ms8" id="bmMsg" role="status"></p></fieldset>
<fieldset><legend>分色單位</legend><div class="sm8 w"><button type="button" data-lvl="county" aria-pressed="true">縣市 22</button><button type="button" data-lvl="district" aria-pressed="false">鄉鎮市區 368</button></div></fieldset>
<fieldset><legend>疊加</legend><label class="rd8"><input type="checkbox" id="tOn"><span>年份時間軸<small>逐年看事故紀錄；交易揭露沒有事故年份，不列入</small></span></label><label class="rd8"><input type="checkbox" id="xOn"><span>2.5D 立體高度<small>高度是收錄筆數，不代表危險程度</small></span></label></fieldset>
<p class="ms8">沒有事件點位與熱力圖：公開資料只到路段，本站不用行政區中心或隨機位置代替事故地點。</p></div></div>
<div class="tm8" id="tm" hidden><button class="ib8" id="tPlay" type="button" aria-label="播放年度變化">{ic('play')}</button><input type="range" id="tR" min="{yr[0]}" max="{yr[1]}" step="1" value="{min(2024, yr[1])}" aria-label="事故年份"><output id="tL" class="num"></output></div>'''
        foot = ''
    else:
        headbar = f'''<div class="ws-h"><div class="ws-t"><h2>全台房產歷史地圖</h2><p class="ws-p" id="wsPath"><span>全台灣</span><span class="nt">・縣市收錄統計，不是事故位置</span></p></div>
{seg}
<a class="b8" id="wsFull" href="{rel(path, "map/")}" aria-label="完整地圖">{ic('expand', 'ic sm')}<span>完整地圖</span></a></div>'''
        tabs = '''<div class="ws-tb" role="tablist" aria-label="面板內容"><button type="button" role="tab" id="wsT1" aria-controls="wsL" aria-selected="true">縣市列表</button><button type="button" role="tab" id="wsT2" aria-controls="wsR" aria-selected="false">區域摘要</button></div>'''
        extra = ''; foot = f'''<div class="ws-f"><span>行政區界 © <a href="https://www.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>・統計：{B.BRAND}整理自消防署、實價登錄與新聞查證</span><span>資料版本 <code>{VERSION}</code></span></div>'''
    hl = 'h2' if full else 'h3'
    lsum = f'''<p class="rs-k">區域摘要<button type="button" id="wsHide" aria-label="收合區域摘要">{ic('panel-right-close', 'ic sm')}</button></p><p class="rs-n">全台灣</p><p class="rs-v">{fmt(K["records"])}<small>筆</small></p><p class="rs-u">事故與交易揭露合計，不是凶宅總數</p>
<dl class="rs-d"><div><dt>有紀錄的行政區</dt><dd>{T["districts_with_events"]}<small>／{T["districts"]} 區</small></dd></div><div><dt>事故年份</dt><dd>{yr[0]}–{yr[1]}</dd></div><div><dt>資料整理至</dt><dd>{AS_OF}</dd></div></dl>
<p class="rs-h">最近完成查證</p><ul class="rs-l">{rec}</ul>{f'<p class="rs-w">{LIMIT}</p>' if full else ''}<div class="rs-a"><a class="b8 w" href="{rel(path, "events/")}">瀏覽全部紀錄</a></div>'''
    return f'''<section class="ws{" full" if full else ""}" id="ws" data-ws="{"full" if full else "home"}" data-sum="1" aria-label="全台房產歷史地圖">
{headbar}
<div class="ws-b" id="wsB">
<div class="ws-s" id="wsS" data-tab="list"><button class="ws-pk" id="wsPk" type="button" aria-expanded="false" aria-controls="wsL wsR"><span class="a"><b>全台灣</b><em>{fmt(K["records"])}</em><small>筆</small>{ic('chevron-down')}</span><span class="d">22 縣市・{T["districts_with_events"]} 個行政區有紀錄</span></button>
{tabs}
<aside class="ws-l" id="wsL" aria-label="{"行政區與紀錄列表" if full else "縣市與行政區"}"><div class="ll-h"><div class="r"><{hl} id="llT">縣市索引</{hl}><small id="llN">22 縣市</small></div><label class="fi8">{ic('search')}<span class="vh">在列表中找縣市或行政區</span><input id="llQ" type="search" placeholder="找縣市或行政區" autocomplete="off"></label></div><div class="ll" id="ll" tabindex="-1">{county_list(path, "h3" if full else "h4")}</div></aside>
<aside class="ws-r" id="wsR" aria-label="區域摘要"><div class="in" id="rs" aria-live="polite">{lsum}</div></aside></div>
<div class="ws-m" id="wsM" tabindex="0" role="group" aria-label="互動地圖。方向鍵平移，加號與減號縮放，Esc 回上一層；也可以用縣市列表選擇。">{nat_svg(full)}
<div class="in8" id="wsIn" role="group" aria-label="離島">{inset('金門縣')}{inset('連江縣')}</div>
<div class="zc8" role="group" aria-label="地圖縮放"><button type="button" data-z="in" aria-label="放大">{ic('plus')}</button><button type="button" data-z="out" aria-label="縮小">{ic('minus')}</button><button type="button" data-z="home" aria-label="回到全台灣">{ic('home')}</button></div>
<button class="ib8 rt8" id="wsShow" type="button" aria-label="顯示區域摘要" aria-expanded="true" aria-controls="wsR">{ic('panel-right-open')}</button>
<div class="lg-8" id="wsLg"><span><b>{"顏色深淺＝縣市收錄筆數" if full else "圓圈大小＝縣市收錄筆數"}</b>統計標記，不是事故位置</span></div><div class="sc8" id="wsSc" aria-hidden="true"></div><div class="hn8" id="wsHn" aria-hidden="true"></div>{extra}</div>
</div>
{foot}<script type="application/json" id="wsData">{B.J(WS)}</script></section>'''

def search_box(path, ph='輸入縣市、行政區或路名'):
    return f'''<div class="se8" id="se8"><form action="{rel(path, 'events/')}" method="get" role="search">{ic('search')}<label class="vh" for="q8">搜尋縣市、行政區或路名</label><input id="q8" name="q" type="search" placeholder="{ph}" autocomplete="off" enterkeyhint="search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="sg8"><button class="b8 p" type="submit">查詢</button></form><div class="sg8" id="sg8" role="listbox" aria-label="搜尋建議" hidden></div></div>'''

# 司法研究的短標題：由本站依裁判爭點改寫成一句問句（研究初稿）；沒有列在這裡的裁判直接用爭點全文
ASK = {'jud-tpsv-115-taishang-65': '在屋內求死、送醫後才死亡，房屋算不算有瑕疵？', 'jud-tcdv-114-zhongsu-307': '廠房工安事故、傷者送醫後死亡，買方能不能求償？', 'jud-scdv-113-su-1340': '事件發生在門口梯間而不是屋內，買方能不能減價？',
       'jud-tphv-113-shangyi-628': '事件在 23 年前、賣方經法拍取得，買方能不能解約？', 'jud-tphv-109-shang-81': '承租人的配偶在租屋處輕生，房東能不能求償價值減損？', 'jud-pcdv-112-jianshang-378': '承租人在租屋處自殺，房東能不能向遺產求償？'}
def ask(c): return ASK.get(c['id']) or c['issue']

# ---------- 完整地圖 ----------
BASES = [('street', '街道', '道路、河川與地名，跟著網頁的深淺色'), ('dark', '深色街道', '固定深色底圖，適合研究與簡報'), ('none', '行政區分色', '只有行政區界，不載入街道圖磚')]
def filter_fields(yrs):
    opt = lambda xs: ''.join(f'<option value="{k}">{t}</option>' for k, t in xs); ys = range(yrs[1], yrs[0] - 1, -1); f = lambda k, t, o: f'<label class="ff8"><span>{t}</span><select data-f="{k}">{o}</select></label>'
    return (f('type', '事件類型', '<option value="">全部類型</option>' + opt(B.TYPE_L.items())) + '<div class="fr8">' + f('y0', '年份起', '<option value="">不限</option>' + ''.join(f'<option>{y}</option>' for y in ys)) + f('y1', '年份迄', '<option value="">不限</option>' + ''.join(f'<option>{y}</option>' for y in ys)) + '</div>'
            + f('src', '紀錄與來源', '<option value="">全部紀錄</option>' + opt([('incident', '事故紀錄（官方＋新聞）'), ('official', '消防署官方紀錄'), ('news', '新聞查證'), ('both', '官方與新聞都有'), ('registry', '交易揭露（實價登錄備註）')]))
            + f('lvl', '查證等級', '<option value="">全部等級</option>' + opt([('A', 'A 官方紀錄'), ('B', 'B 多方查證'), ('C', 'C 單一來源'), ('AB', 'A 與 B')]))
            + f('view', '住宅關聯性', '<option value="">全部</option>' + opt(B.VIEW_L.items())))
def build_map():
    path = 'map/'; yr = WS['yr']; ws = workspace(path, full=True)
    B.page(path, B.layout(path, '全台互動地圖｜凶宅與房產歷史事件分布', '全台互動地圖：依縣市與 368 鄉鎮市區顯示已收錄紀錄分布，可疊街道底圖、切換年份與 2.5D，依類型、來源、查證等級篩選，並分享查詢條件。', ws,
        scripts=['assets/search8.js', 'assets/map8.js', 'assets/ws8.js', 'assets/gis8.js'], main_cls='map8p', full=True, nofoot=True,
        extra_js=f'<script>RM.gl={data8.dumps(dict(js=rel(path, hashed("assets/gl8.js")), lib=rel(path, hashed("assets/vendor/maplibre-gl.js")), css=rel(path, hashed("assets/vendor/maplibre-gl.css"))))}</script>'))

# ---------- 歷史事件資料庫 ----------
def ar_data(): return f'<script type="application/json" id="arData">{B.J(dict(o=WS["o"], c={k: dict(s=v["s"], n=v["n"], t=[t[:2] for t in v["t"]]) for k, v in WS["c"].items()}))}</script>'
def ev_row(r, path):
    """事件列：中性位置＋資料類別、日期與精度、查證等級、住宅關聯性。摘要與來源展開後才讀。"""
    g = lambda c: R_(r, c); dp = g('date_precision'); note = {'month': '只知月份', 'year': '只知年份', 'notice_date': '公告日', 'transaction_date': '交易年月' if ROAD_ONLY else '交易日'}.get(dp, '')
    return f'''<article class="er8" data-id="{E(g("id"))}" data-s="{g("slug")}"><time>{E(g("date") or "日期不明")}{f"<small>{note}</small>" if note else ""}</time><div class="m"><h3><a href="{rel(path, "event/" + g("id") + "/")}">{E(g("label"))}</a></h3><p>{"交易揭露（實價登錄備註）" if g("source_type") == "registry" else B.TYPE_L[g("type")]}</p></div><p class="v">{B.VIEW_L[g("view")]}</p><p class="s"><span class="lv8 l{g("level")}">{g("level")}</span>{E({"official": "消防署官方紀錄", "news": f"新聞查證・{g('n_sources')} 個來源", "official+news": "官方＋新聞", "registry": "政府登錄資料"}[g("source_type")])}</p><button class="x" type="button" aria-expanded="false" aria-label="展開摘要與來源">{ic("chevron-down")}</button></article>'''
def build_events():
    path = 'events/'; first = sorted(ROWS, key=lambda r: {'residential': 0, 'unknown_use': 1}.get(R_(r, 'view'), 2))[:12]   # 和 events8.js 的預設排序相同：住宅相關優先，再依日期新到舊（索引本來就依日期排序）
    ff = filter_fields(WS['yr']); city = ''.join(f'<option value="{SLUG[n]}">{n}</option>' for n in B.ORDER)
    tabs = [('', '全部', T['events']), ('residential', '已確認住宅', T['view_residential']), ('unknown_use', '用途不明', T['view_unknown_use']), ('non_residential', '非住宅與戶外', T['view_non_residential'])]
    body = f'''<div class="w8 pg8"><div class="hd8"><div><h1>歷史事件</h1><p>{fmt(T["events"])} 筆有來源的紀錄：事故 {fmt(K["incidents"])} 件、交易揭露 {fmt(K["registry_units"])} 戶。收錄不等於凶宅認定，{LIMIT}</p></div>{search_box(path, '找縣市、行政區或路名')}</div>
<div class="ev8"><aside class="ef8" id="ef" aria-label="篩選條件"><button class="b8 w ef-t" type="button" id="efT" aria-expanded="false" aria-controls="efB">{ic('sliders-horizontal', 'ic sm')}篩選<b class="nb8" id="efN" hidden></b></button>
<div class="ef-b" id="efB"><div class="fr8"><label class="ff8"><span>縣市</span><select data-f="city"><option value="">全台灣</option>{city}</select></label><label class="ff8"><span>行政區</span><select data-f="district" disabled><option value="">全部</option></select></label></div>{ff}<div class="fr8"><button class="b8" type="button" id="efR">清除</button><button class="b8" type="button" id="efS">{ic('share-2', 'ic sm')}複製連結</button></div></div></aside>
<div class="el8"><h2 class="vh">查詢結果</h2><div class="vt8" id="vt" role="tablist" aria-label="住宅關聯性">{''.join(f'<button type="button" role="tab" data-v="{k}" aria-selected="{"true" if not k else "false"}">{t}<b class="num">{fmt(n)}</b></button>' for k, t, n in tabs)}</div>
<div class="es8"><p id="evN" role="status"><b class="num">{fmt(T["events"])}</b> 筆</p><label><span class="vh">排序</span><select id="evO"><option value="">住宅相關優先</option><option value="new">日期新到舊</option><option value="old">日期舊到新</option><option value="ver">最近查證</option></select></label></div><p class="cd8" id="evC" hidden></p>
<div id="evL">{''.join(ev_row(r, path) for r in first)}</div><nav class="pn8" id="evP" aria-label="分頁"></nav>
<noscript><p class="note">篩選與分頁需要 JavaScript。各縣市的紀錄也可以在<a href="{rel(path, 'city/')}">縣市資料頁</a>瀏覽。</p></noscript></div></div>{ar_data()}</div>'''
    B.page(path, B.layout(path, '歷史事件資料庫｜全台凶宅與房產事故查詢', f'依縣市、鄉鎮市區、路名、年份、事件類型、資料來源與查證等級查詢全台 {T["events"]:,} 筆房產歷史事故紀錄。', body, crumbs=[('events/', '歷史事件')], scripts=['assets/search8.js', 'assets/events8.js']))

# ---------- 事件證據卡 ----------
VMARK = {'confirmed': 'circle-check', 'partial': 'circle-help', 'unknown': 'circle-help', 'na': 'minus'}
DNOTE = {'month': '只知道月份', 'year': '只知道年份', 'notice_date': '公告日；事件日期沒有寫明', 'transaction_date': '交易日期；事故日期沒有記載'}
HELP = '<p class="hp8">如果你或身邊的人正在經歷困難，可以撥打衛福部安心專線 <b>1925</b>（24 小時免付費）、生命線 <b>1995</b> 或張老師 <b>1980</b>。</p>'
def build_event_pages():
    n_index = 0
    for eid, e in EVENTS.items():
        path = f'event/{eid}/'; c = B.CNAME[e['city_name']]; reg = e.get('registry') or []; ev = e['evidence']; is_reg = e['source_type'] == 'registry'
        kind = '交易揭露（實價登錄備註）' if is_reg else B.TYPE_L[e['event_type']]
        cav = e.get('caveat') or ''
        row = lambda a, b, n='': f'<div><dt>{a}</dt><dd>{b}{f"<small>{n}</small>" if n else ""}</dd></div>'
        deaths = f'{e["deaths"]} 人' if e.get('deaths') else '未確認'
        facts = (row('交易年月' if is_reg and ROAD_ONLY else '交易日期' if is_reg else '事件日期', E(e['event_date'] or '不明'), DNOTE.get(e['date_precision'], ''))
                 + row('公開位置', E(e['public_location_label']), f'精度：{B.PREC_L[e["location_precision"]]}' + ('（依政府登錄資料原文）' if e['location_precision'] == 'address' else '，不含門牌與樓層'))
                 + (row('社區名稱', E(e['community']['name']), '依據：' + E(e['community']['basis'])) if e.get('community') else '')
                 + row('住宅關聯性', B.VIEW_L[e['view']], B.VIEW_D[e['view']]) + row('死亡人數', deaths, '登錄備註沒有記載人數' if is_reg else '消防署紀錄' if 'official' in e['source_type'] else '依報導內容' if e.get('deaths') else '報導寫得不明確，不推測')
                 + row('查證等級', LVS[e['verification_level']], E(ev['independence']['note'])) + row('最後查證', E(e['last_verified_at']), '首次收錄 ' + E(e['created_at'])))
        srcs = ''.join(f'<li><a href="{E(x["url"])}" target="_blank" rel="noopener nofollow">{E(x["publisher"])}</a><span>{E(x["title"])}</span><small>{B.SRC_KIND_L.get(x["kind"], x["kind"])}{"・" + E(x["date"]) if x.get("date") else ""}</small></li>' for x in e['sources'])
        dims = ''.join(f'<tr><th scope="row">{n}</th><td class="k {ev[k]["value"]}">{ic(VMARK[ev[k]["value"]], "ic sm")}{B.VAL_L[ev[k]["value"]]}</td><td>{E(ev[k]["note"])}</td></tr>' for k, n in B.DIM_L)
        regh = ''
        if reg:
            WL = {'D': '記載曾發生', 'DC': '位置在公設或屋外', 'S': '用語疑似或不明確'}; full = not ROAD_ONLY
            regh = f'''<h2>實價登錄備註（{len(reg)} 筆交易）</h2><p class="mu8">備註是申報人填寫的內容，不是政府查證過的事實，也不是法律上的凶宅認定。{"門牌、樓層、金額與方式用語不顯示，以 ○ 代替。" if ROAD_ONLY else "自殺方式的用語不顯示。"}</p>
<div class="tb8"><table><thead><tr><th>{"交易年月" if ROAD_ONLY else "交易日期"}</th><th>類別</th><th>建物型態</th>{"<th>移轉層次</th><th>總價</th>" if full else ""}<th>備註</th></tr></thead><tbody>{''.join(f'''<tr><td class="num">{E(x["trade_date"])}</td><td class="nw">{ {"sale": "買賣", "rent": "租賃"}[x["kind"]]}</td><td>{E(x["building_type"] or "—")}</td>{f"<td>{E(x['floor'] or '—')}／{E(x['total_floors'] or '—')}</td><td class='num'>{fmt(x['price']) if x.get('price') else '—'}</td>" if full else ""}<td>{E(x["note"])}<small class="bl">{WL[x["wording"]]}・{E(x["season"])} 季檔</small></td></tr>''' for x in reg)}</tbody></table></div>'''
        corr = CORR.get(eid, []); corrh = ('<h2>更正紀錄</h2><ul class="cr8">' + ''.join(f'<li><time>{E(x["date"])}</time>{E(x["action"])}{f"<small>{E(x['reason'])}</small>" if x["reason"] else ""}</li>' for x in corr) + '</ul>') if corr else ''
        relh = ''
        if e.get('related_ids') and any(r in EVENTS for r in e['related_ids']):
            relh = '<h2>相關紀錄</h2><p class="mu8">只表示位置相同或相近，不代表是同一起事故。</p><ul class="cr8">' + ''.join(f'<li><time>{E(EVENTS[r]["event_date"] or "")}</time><a href="{rel(path, "event/" + r + "/")}">{E(EVENTS[r]["public_location_label"])}</a></li>' for r in e['related_ids'] if r in EVENTS) + '</ul>'
        merged = f'<p class="mu8">這筆由官方紀錄與新聞查證合併而成，只計算一次。</p>' if e.get('merged_from') else ''
        aq = 'district=' + e['district_code'] if e.get('district_code') else 'city=' + c['slug']; area = e['city_name'] + (e['district_name'] or '')
        body = f'''<article class="w8 ep8"><header><p class="k8">事件證據卡</p><h1>{E(e["public_location_label"])}</h1><p class="t8"><b>{kind}</b><span>{E(e["event_date"] or "日期不明")}</span><span>{LVS[e["verification_level"]]}</span></p></header>
<div class="eg8"><div class="mn8"><p class="ld8">{E(e["public_summary"])}</p>{HELP if e["event_type"] == "suicide" or is_reg else ""}
<dl class="fa8">{facts}</dl>
{f'<section class="lm8"><h2>資料限制</h2><p>{E(cav)}</p></section>' if cav else ""}
{regh}<h2>來源（{len(e["sources"])}）</h2><ol class="so8">{srcs}</ol>{merged}
<h2>哪些確認了，哪些還沒有</h2><div class="tb8"><table class="dm8"><tbody>{dims}</tbody></table></div>{relh}{corrh}</div>
<aside class="sd8"><div class="bx8"><h2>這筆紀錄不代表什麼</h2><p>收錄不等於這個地點是法律上的凶宅，也不指向特定一戶。能不能減價或解約，要看契約與法院判斷；可以參考<a href="{rel(path, "legal/")}">司法實證</a>。</p></div>
<nav class="ln8" aria-label="接下來"><a class="b8 p w" href="{rel(path, "events/")}?{aq}">{E(area)}的其他紀錄</a><a class="b8 w" href="{rel(path, "map/")}?{aq}">{ic("map", "ic sm")}在地圖上看這一區</a><a class="b8 w" href="{B.MAIN}feedback/?from=/risk-map/event/{E(eid)}/&amp;event={E(eid)}">{ic("message-square-warning", "ic sm")}回報錯誤或申請更正</a></nav>
<dl class="id8"><div><dt>紀錄編號</dt><dd><code>{E(eid)}</code></dd></div><div><dt>資料版本</dt><dd><code>{VERSION}</code><small>整理至 {AS_OF}</small></dd></div></dl></aside></div></article>'''
        index = ev['independence']['value'] == 'confirmed' and e['verification_level'] != 'C'; n_index += index
        B.page(path, B.layout(path, f'{e["public_location_label"]} {e["event_date"] or ""} {kind}｜事件證據卡', f'{e["public_summary"]} 來源 {len(e["sources"])} 個；{B.VIEW_L[e["view"]]}；未經法律認定。'[:150], body, crumbs=[('events/', '歷史事件'), (path, e['public_location_label'])], noindex=not index, active='events/'))
    return n_index
def build_tombstones():
    """已撤下、已併入別筆的紀錄留一頁說明（noindex）。直接刪掉網址的話，正式站的 Worker 讀不到檔案時會拿 30 天內的舊頁面出來，撤下的內容會繼續被看到。"""
    wd = json.loads((V.RM / 'data/withdrawn.json').read_text(encoding='utf-8')); n = 0
    gone = {k: ('withdrawn', v['withdrawn_at'], None) for k, v in wd.items()}
    for eid, e in EVENTS.items():
        for m in e.get('merged_from') or []:
            if m != eid: gone.setdefault(m, ('merged', '', eid))
    for old, (kind, day, to) in gone.items():
        if old in EVENTS: continue
        path = f'event/{old}/'; n += 1
        msg = f'<p>這筆官方紀錄和新聞查證是同一起事故，已經合併，只計算一次。</p><p><a class="b8 p" href="{rel(path, "event/" + to + "/")}">看合併後的紀錄</a></p>' if to else f'<p>這筆紀錄在 {E(day)} 撤下，內容不再公開，也不計入統計。撤下的原因記在<a href="{rel(path, "updates/")}">更新與更正紀錄</a>。</p><p><a class="b8" href="{rel(path, "events/")}">回歷史事件</a></p>'
        body = f'<section class="w8 pg8 tz8" data-tombstone="{kind}"><h1>{"這筆紀錄已經合併" if to else "這筆紀錄已經撤下"}</h1>{msg}</section>'
        B.page(path, B.layout(path, '紀錄已合併' if to else '紀錄已撤下', '這筆紀錄已合併或撤下。', body, crumbs=[('events/', '歷史事件'), (path, '已合併' if to else '已撤下')], noindex=True, active='events/'))
    return n

# ---------- 司法實證 ----------
# 法院見解的一句話整理：依 data/raw/judicial_cases.json 的 reasoning 改寫（該欄位逐件開啟司法院原文核對過）；沒有列在這裡的裁判顯示 reasoning 全文
HOLD = {'jud-tpsv-115-taishang-65': '求死行為與死亡結果緊密相連，雖然在醫院死亡，仍屬非自然死亡；客觀上影響交易價格就是瑕疵。', 'jud-tcdv-114-zhongsu-307': '依內政部 97 年函釋與契約文義，死亡結果要發生在建物內；無法證明死在廠區，由買方負擔舉證不足的結果。',
        'jud-scdv-113-su-1340': '梯間雖是共有部分，但緊鄰該戶大門、每天必經，影響可以和屋內相比，構成物之瑕疵。', 'jud-tphv-113-shangyi-628': '年代久遠、不是賣方持有期間發生，也無法確認確實在屋內致死，買方沒有盡到舉證責任。',
        'jud-tphv-109-shang-81': '房屋沒有實體損害，價值減損是純粹經濟上損失；也難以認定死者有加損害給房東的故意。', 'jud-pcdv-112-jianshang-378': '在他人房屋內自殺，對房屋會難以出租出售有所認識，具間接故意；由遺產負責，保證人不用負責。'}
SPLIT = [('死亡結果一定要發生在屋內嗎？', [('不一定', '屋內求死、醫院死亡，仍算瑕疵', 'jud-tpsv-115-taishang-65'), ('要', '無法證明死在建物內，買方敗訴', 'jud-tcdv-114-zhongsu-307')]),
         ('房東能向自殺房客的遺產求償嗎？', [('可以', '認定有間接故意，遺產要負責', 'jud-pcdv-112-jianshang-378'), ('不行', '純粹經濟損失，難認有故意', 'jud-tphv-109-shang-81')]),
         ('不在屋內、年代久遠也算嗎？', [('算', '緊鄰大門的梯間，影響可比屋內', 'jud-scdv-113-su-1340'), ('不算', '23 年前的事件，無法確認死在屋內', 'jud-tphv-113-shangyi-628')])]
def linkify(t):
    """純文字裡的網址改成連結文字，長網址不會撐破手機版面。"""
    return re.sub(r'https?://[\w./%~?&=;#+-]+', lambda m: f'<a href="{m[0]}" target="_blank" rel="noopener">裁判書原文</a>', E(t))
def court_short(c): return c['court'].replace('臺灣', '')
def build_legal():
    path = 'legal/'; cases = sorted(V.JUD['cases'], key=lambda c: c['date'], reverse=True); ids = {c['id']: c for c in cases}
    topics = collections.Counter(t for c in cases for t in c['topics']); years = sorted({c['date'][:4] for c in cases}, reverse=True); courts = sorted({c['court'] for c in cases}, key=lambda x: ('最高' not in x, '高等' not in x, x))
    fin = lambda c: '已確定' if c['finality'].startswith('已確定') else '是否確定：未知'
    sel = lambda k, t, xs: f'<label class="ff8"><span>{t}</span><select data-l="{k}"><option value="">全部</option>{"".join(f"<option>{E(x)}</option>" for x in xs)}</select></label>'
    split = ''.join(f'<div class="sp8"><h3>{q}</h3><div>' + ''.join(f'<a href="{rel(path, "legal/" + i + "/")}"><b>{a}</b><span>{d}</span><small>{E(court_short(ids[i]))} {E(ids[i]["case_no"])}</small></a>' for a, d, i in xs if i in ids) + '</div></div>' for q, xs in SPLIT if all(i in ids for _, _, i in xs))
    rows = ''.join(f'''<article class="lc8" data-t="{E("|".join(c["topics"]))}" data-y="{c["date"][:4]}" data-c="{E(c["court"])}" data-q="{E(c["court"] + c["case_no"] + c["issue"] + c["reasoning"] + "".join(c["topics"]) + "".join(c["laws"]))}"><p class="k8">{E(c["court"])}・{E(c["case_no"])}</p><h3><a href="{rel(path, "legal/" + c["id"] + "/")}">{E(ask(c))}</a></h3>
<dl><div><dt>法院見解</dt><dd>{E(HOLD.get(c["id"]) or c["reasoning"])}</dd></div><div><dt>結果</dt><dd>{E(c["result"])}</dd></div></dl><p class="mt8"><span>裁判日期 {E(c["date"])}</span><span>{E(c["level"])}</span><span>{fin(c)}</span><span>研究初稿，待律師審查</span></p><p class="ac8"><a class="b8" href="{rel(path, "legal/" + c["id"] + "/")}">看主張與認定</a><a class="b8" href="{E(c["source_url"])}" target="_blank" rel="noopener">{ic("external-link", "ic sm")}官方原文</a></p></article>''' for c in cases)
    trows = ''.join(f'<tr><th scope="row">{t}</th><td>{d}</td><td class="num">{topics.get(t, 0)}</td></tr>' for t, d in B.JUD_TOPICS)
    body = f'''<div class="w8 pg8"><div class="hd8"><div><h1>司法實證</h1><p>法院怎麼處理與房屋非自然死亡有關的買賣與租賃爭議。目前 {len(cases)} 件，每件都打開司法院裁判書原文核對。</p></div><p class="rv8"><span class="dr8">{V.REVIEW}</span>裁判不是事故，不和事故數相加；個案判斷也不能直接套用到其他房屋。</p></div>
<section class="p8"><h2>同一個問題，法院看法不一定相同</h2><div class="sg-8">{split}</div><p class="ft">各案的契約條款與事實不同，結論不能直接比較；完整的爭點、主張與理由在每件的研究頁。</p></section>
<section class="s8"><div class="lf8"><h2>裁判研究<small id="lgN" role="status">{len(cases)} 件</small></h2><label class="ff8 q"><span>關鍵字</span><input id="lgQ" type="search" placeholder="爭點、字號或法條" autocomplete="off"></label>{sel('t', '爭點', [t for t, _ in B.JUD_TOPICS if topics.get(t)])}{sel('c', '法院', courts)}{sel('y', '年份', years)}</div>
<div class="ll8" id="lgL">{rows}</div><p class="no8" id="lg0" hidden><b>沒有符合條件的裁判。</b>目前只收錄 {len(cases)} 件，沒有出現不代表法院沒有判過。</p></section>
<div class="s8"><details class="fd8"><summary>研究主題與件數<small>一件裁判可以對應多個主題</small>{ic('chevron-down')}</summary><div><div class="tb8"><table><thead><tr><th>主題</th><th>研究範圍</th><th>件數</th></tr></thead><tbody>{trows}</tbody></table></div></div></details>
<details class="fd8"><summary>收錄方法與限制<small>來源、欄位與還沒做到的事</small>{ic('chevron-down')}</summary><div class="px8"><ul><li>來源是司法院裁判書查詢系統的公開裁判，每件附原文連結；新聞只用來找案件，欄位以裁判書為準。</li><li>當事人主張、法院認定的事實、法律判斷與結果分開記錄。本站不還原裁判書遮蔽的姓名與地址，也不把裁判和事件資料比對。</li><li>只有裁判書寫明不得上訴，或是第三審判決，才標「已確定」；其餘標「未知」。</li><li>第一批是人工檢索的結果，不是全部裁判；司法院開放資料的批次介接尚未進行。</li><li>有三件新聞提到的判決（台中房客墜落、新竹租屋處、竹北套房）還找不到原文字號，沒有收錄。</li><li>正式的法律內容要由具資格的律師審查，目前還沒有安排，所以這一區不開放搜尋引擎收錄。</li></ul></div></details></div></div>'''
    B.page(path, B.layout(path, '司法實證研究｜凶宅買賣與租賃爭議裁判研究', f'台灣凶宅相關民事爭議的司法實證研究：{len(cases)} 件公開裁判的爭點、當事人主張、法院認定與判決結果，研究初稿。', body, crumbs=[(path, '司法實證')], scripts=['assets/legal8.js'], noindex=not V.LEGAL_REVIEWED))
    for i, c in enumerate(cases):
        p = f'legal/{c["id"]}/'; nx = cases[(i + 1) % len(cases)]
        news = ''.join(f'<li><a href="{E(n[2])}" rel="noopener nofollow" target="_blank">{E(n[0])}</a><span>{E(n[1])}</span><small>{E(n[3])}</small></li>' for n in c.get('news') or [])
        body = f'''<article class="w8 ep8 lg8p"><header><p class="k8">{E(c["court"])}・{E(c["case_no"])}</p><h1>{E(ask(c))}</h1><p class="t8"><span class="dr8">{V.REVIEW}</span></p></header>
<div class="eg8"><div class="mn8"><h2 class="f">爭點</h2><p class="ld8">{E(c["issue"])}</p>
<div class="vs8"><section><h2>當事人怎麼主張</h2><p class="mu8">兩造的說法，不是法院認定的事實</p><p>{E(c["claims"])}</p></section><section class="ct"><h2>法院認定的事實</h2><p class="mu8">法院採信、寫進判決的部分</p><p>{E(c["facts"])}</p></section></div>
<h2>法院的法律判斷</h2><p class="bd8">{E(c["reasoning"])}</p><h2>裁判結果</h2><p class="bd8 st">{E(c["result"])}</p>
<h2>適用法規</h2><ul class="tg8">{''.join(f'<li>{E(x)}</li>' for x in c['laws'])}</ul><section class="lm8"><h2>研究限制</h2><p>{linkify(c["limits"])}</p></section>{f"<h2>相關新聞</h2><ol class='so8'>{news}</ol>" if news else ""}</div>
<aside class="sd8"><nav class="ln8"><a class="b8 p w" href="{E(c["source_url"])}" target="_blank" rel="noopener">{ic("external-link", "ic sm")}司法院裁判書原文</a><a class="b8 w" href="{rel(p, path)}">全部裁判研究</a></nav>
<dl class="id8 w"><div><dt>法院</dt><dd>{E(c["court"])}</dd></div><div><dt>字號</dt><dd>{E(c["case_no"])}</dd></div><div><dt>裁判日期</dt><dd>{E(c["date"])}</dd></div><div><dt>審級</dt><dd>{E(c["case_type"])}・{E(c["level"])}</dd></div><div><dt>是否確定</dt><dd>{E(c["finality"])}</dd></div><div><dt>主題</dt><dd>{"、".join(E(t) for t in c["topics"])}</dd></div><div><dt>原文核對</dt><dd>{E(c["checked"])}</dd></div><div><dt>審核狀態</dt><dd>{V.REVIEW}</dd></div></dl>
<div class="bx8"><h2>怎麼使用這份整理</h2><p>摘要由本站改寫，不是法律意見。有實際爭議請諮詢律師。</p></div><a class="lk" href="{rel(p, "legal/" + nx["id"] + "/")}">下一件：{E(court_short(nx))} {E(nx["case_no"])}{ic("arrow-right", "ic sm")}</a></aside></div></article>'''
        ld = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': f'{c["court"]} {c["case_no"]} 裁判研究', 'datePublished': c['checked'], 'dateModified': c['checked'], 'author': {'@type': 'Organization', 'name': B.BRAND}, 'publisher': {'@type': 'Organization', 'name': B.BRAND}, 'citation': c['source_url'], 'mainEntityOfPage': B.BASE_URL + p}]
        B.page(p, B.layout(p, f'{c["court"]} {c["case_no"]}｜凶宅爭議裁判研究', c['issue'][:150], body, crumbs=[(path, '司法實證'), (p, c['case_no'])], jsonld=ld, active=path, noindex=not V.LEGAL_REVIEWED))

# ---------- 統計研究（沿用 V7 的四個頁籤、圖表定義與 CSV；改分母口徑、版面與 368 區表格） ----------
def body_of(path): return re.search(r'<main id="main"[^>]*>([\s\S]*)</main>', B.PAGES[path])[1]
def build_stats():
    path = 'statistics/'; h = body_of(path); i = h.index('<div class="tabs7"'); j = h.index('<section class="card sgroup" id="g-towns">'); k = h.index('</section>', j) + len('</section>')
    tabs = h[i:j] + '<!--towns-->' + h[k:h.rindex('</div></section>')]
    opt = lambda xs: ''.join(f'<option value="{a}">{b}</option>' for a, b in xs); sel = lambda n, t, o: f'<label class="ff8"><span>{t}</span><select id="sf-{n}">{o}</select></label>'
    top = sorted(B.AGG['by_town'], key=lambda t: (-t['total'], t['code']))[:20]
    towns = f'''<section class="card sgroup" id="g-towns"><div class="th8"><h3>368 鄉鎮市區<small id="townN">368 區</small></h3><label class="ff8"><span class="vh">找行政區</span><input id="townQ" type="search" placeholder="找縣市或行政區" autocomplete="off"></label><label class="ff8"><span class="vh">排序</span><select id="townO"><option value="">收錄多到少</option><option value="name">依縣市</option></select></label><button class="b8 dl" type="button" data-chart="towns" aria-label="下載 368 區統計 CSV">{ic('download', 'ic sm')}CSV</button></div>
<div class="tb8"><table id="townTbl"><thead><tr><th>縣市</th><th>鄉鎮市區</th><th class="n">收錄</th><th class="n">A 官方</th><th class="n">B 多方</th><th class="n">C 單一</th><th class="n">可定位到路段</th></tr></thead><tbody>{''.join(f'<tr><td>{E(t["city"])}</td><td><a href="{rel(path, "events/")}?district={t["code"]}">{E(t["name"])}</a></td><td class="n"><b>{fmt(t["total"])}</b></td><td class="n">{t["A"]}</td><td class="n">{t["B"]}</td><td class="n">{t["C"]}</td><td class="n">{t["road"]}</td></tr>' for t in top)}</tbody></table></div><nav class="pn8" id="townP" aria-label="分頁"></nav>
<p class="mu8">件數多半反映人口與建物多寡，不是危險排行。只寫到縣市的紀錄不計入行政區；各縣市的完整表格也在<a href="{rel(path, 'city/')}">縣市資料頁</a>。</p></section>'''
    tabs = re.sub(r'(<h3 id="h-[a-z]+" style="font-size:18px;margin:0">)\d+\. ', r'\1', tabs); tabs = tabs.replace('style="font-size:18px;margin:0"', '').replace('class="btn sm dl"', 'class="b8 dl"')
    tabs = re.sub(r'<div class="sgroup" id="g-([abcd])"><h2>.*?</h2><p>.*?</p>', lambda m: f'<div class="sgroup" id="g-{m[1]}"><h2 class="vh">{dict(a="全台分布", b="歷史趨勢", c="住宅與交易研究", d="資料品質")[m[1]]}</h2>', tabs, flags=re.S).replace('全部已公開事件</span>', '事故紀錄</span>')
    for a, b in (('>住宅關聯性</h3>', '>建物本身是不是住宅</h3>'), ('下載「住宅關聯性」的 CSV', '下載「建物本身是不是住宅」的 CSV'), ('定義：消防署開放資料沒有建物用途，多數標為「不明」；不能把全部火災視為住宅事故。', '定義：只看建物。住宅大樓的樓梯間、中庭或戶外，建物仍算住宅，所以比上一張圖的「已確認住宅」多。消防署火災資料多半沒有記載用途。'),
                 ('三類資料視圖', '住宅關聯性'), ('定義：已確認住宅相關、建物用途不明、非住宅／公共空間／戶外。', '定義：看事故發生在哪裡——已確認在住宅內、建物用途不明、非住宅或公共空間與戶外。和首頁、地圖的分類相同。'), ('全台已收錄事件數', '收錄數量'), ('22 縣市事件數分布', '22 縣市'), ('368 鄉鎮市區統計', '件數最多的 20 個行政區'), ('定義：只計入能對應到鄉鎮市區的事件（C 級與無法對應者不計）。顯示件數前 20 名，完整表格見下方。', '定義：只計入來源寫到行政區的紀錄。件數多半反映人口與建物多寡，不是危險排行；368 區的完整表格在下方。'),
                 ('年份與縣市交叉熱力圖', '年份 × 縣市'), ('歷年事件收錄趨勢', '歷年事故'), ('每月事件數（事件發生月份）', '近 60 個月事故'), ('紀錄類型與資料作業（V4）', '紀錄類型與資料作業'), ('V4 拆開的同門牌不同樓層', '拆開的同門牌不同樓層'), ('（待人工確認是否同一事故）', '（是否同一起事故還沒有確認）')): assert a in tabs, a; tabs = tabs.replace(a, b)
    if ROAD_ONLY: tabs = tabs.replace('實價登錄備註依政府公開的門牌或地號；其他來源最細到路段或地標。不提供座標。', '最細到路段或社區名稱，不提供門牌與座標。')
    body = f'''<div class="w8 pg8 st8"><div class="hd8"><div><h1>統計研究</h1><p>和首頁、地圖、縣市頁用同一批資料。這些是本站已收錄的數量，不是全台實際發生數，也不是事故發生率；不提供危險排行、社區安全分數或凶宅折價率。</p></div><p class="rv8">事故的單位是件、交易揭露是戶、裁判是件數。三種分母不同，圖表預設只看事故。</p></div>
<div class="sf8">{sel('kind', '紀錄類型', opt([('incident', '事故紀錄（件）'), ('registry', '交易揭露（戶）'), ('all', '兩者合計（筆）')]))}{sel('city', '縣市', '<option value="">全台灣</option>' + ''.join(f'<option>{n}</option>' for n in B.ORDER))}{sel('view', '住宅關聯性', '<option value="">全部</option>' + opt(B.VIEW_L.items()))}{sel('type', '事件類型', '<option value="">全部類型</option>' + opt(B.TYPE_L.items()))}<button class="b8" type="button" id="sf-reset">{ic('rotate-ccw', 'ic sm')}還原</button><p id="sf-status" role="status">目前圖表：<b>事故紀錄</b>，<b class="num">{fmt(K["incidents"])}</b> 件。</p></div>
{tabs.replace('<!--towns-->', towns)}{ar_data()}</div>'''
    ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{B.BRAND} 全台房產歷史事故聚合統計', 'description': '全台 22 縣市、368 鄉鎮市區已收錄房產歷史事故的聚合統計（不含個資）。', 'url': B.BASE_URL + path, 'creator': {'@type': 'Organization', 'name': B.BRAND}, 'dateModified': AS_OF, 'spatialCoverage': '台灣',
           'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': B.BASE_URL + 'data/aggregates.json'}], 'isBasedOn': ['https://data.gov.tw/dataset/13764']}]
    B.page(path, B.layout(path, '統計研究｜全台凶宅與房產事故統計', f'全台 {K["incidents"]:,} 件已收錄房產歷史事故與 {K["registry_units"]} 戶交易揭露的互動統計：22 縣市、368 鄉鎮市區、歷年趨勢、事件類型、來源、查證等級與涵蓋率。', body, crumbs=[(path, '統計研究')], jsonld=ld,
        extra_js=f'<script src="{B.vsrc(path, "assets/stats8.js")}" defer data-lib="{B.vsrc(path, "assets/vendor/echarts.min.js")}"></script>'))

# ---------- 縣市資料頁 ----------
def county_svg(path, n, ts):
    """縣市的行政區分色圖（靜態，可點）：國土測繪中心界線、件數標籤。只有行政區統計，沒有事件位置。"""
    code = CC[n]; b = GEO[n]['b']; w, h = b[2] - b[0], b[3] - b[1]; s = min(560 / w, 460 / h); W, H = w * s + 24, h * s + 24; f = lambda x, y: ((x - b[0]) * s + 12, (y - b[1]) * s + 12)
    br = B.breaks([CNT.get(t, [0])[0] for t in ts]); out = lab = ''; boxes = []
    for t in sorted(ts, key=lambda t: -geo8.label_point(TOPO.polys(TOPO.towns[t][0], 0))[2]):
        g = TOPO.towns[t][0]; ps = TOPO.polys(g, 0.25 / s); c = CNT.get(t, [0])[0]; z = B.cls_of(c, br); nm = B.TOWNS[t]['name']; x, y, r = geo8.label_point(TOPO.polys(g, 0)); x, y = f(x, y); r *= s
        out += f'<a href="{rel(path, "events/")}?district={t}"><path class="z{z}" d="{geo8.path([[[f(*q) for q in ring] for ring in p] for p in ps], 1, 1, 1)}"><title>{nm} {c} 筆</title></path></a>'
        tw = len(nm) * 12.5 / 2 + 2; two = r > 15; bx = (x - tw, y - (14 if two else 7), x + tw, y + (15 if two else 8))
        if r > 6.5 and bx[0] > 0 and bx[2] < W and not any(not (bx[2] < o[0] or bx[0] > o[2] or bx[3] < o[1] or bx[1] > o[3]) for o in boxes): boxes.append(bx); lab += f'<text class="tl z{z}" x="{x:.0f}" y="{y + (-1.5 if two else 4):.0f}">{nm}{f"""<tspan x="{x:.0f}" dy="13">{c}</tspan>""" if two else ""}</text>'
    lg = [('0', 0)]; lo = 1
    for i, q in enumerate(br + [None]):
        hi = q - 1 if q else None
        if hi is not None and hi < lo: continue
        lg.append((f'{lo}+' if hi is None else str(lo) if hi == lo else f'{lo}–{hi}', i + 1)); lo = q or lo
    return f'''<svg class="m8 cs8" viewBox="0 0 {W:.0f} {H:.0f}" role="group" aria-label="{n}各行政區收錄筆數分色圖"><g class="tn">{out}</g>{lab}</svg><p class="lg-8 st">顏色深淺＝行政區收錄筆數<span class="cl">{''.join(f'<span><i style="background:var(--z{z})"></i>{t}</span>' for t, z in lg)}</span></p>'''
def ycols(years, unit='件'):
    """年份直條圖：早期件數很少，2010 年以前合成一欄；不完整年度用淺色。"""
    early = sum(v for y, v in years if y < 2010); ys = [y for y, _ in years if y < 2010]
    cols = ([(f'{min(ys)}–2009 年（僅新聞）', '–09', early, 0)] if early else []) + [(f'{y} 年' + ('' if 2013 <= y <= 2024 else '（不完整年度）'), str(y)[2:], dict(years).get(y, 0), 2013 <= y <= 2024) for y in range(2010, WS['yr'][1] + 1)]
    mx = max([c[2] for c in cols] + [1])
    return f'<div class="yc8" role="img" aria-label="{"、".join(f"{t} {v} {unit}" for t, _, v, _ in cols if v)}">' + ''.join(f'<span{" class=e" if lb == "–09" else ""} title="{t} {v} {unit}"><b>{v or ""}</b><i{"" if ok else " class=pt"} style="--h:{v / mx:.3f}"></i><em>{lb}</em></span>' for t, lb, v, ok in cols) + '</div>'
def span(a, b): return '—' if not a else str(a) if a == b else f'{a}–{b}'
def build_cities():
    path = 'city/'; tt = lambda a, b: f'{a}<small>／{b}</small>'
    rows = ''.join(f'<tr><th scope="row"><a href="{rel(path, "city/" + SLUG[n] + "/")}">{n}</a></th><td class="n"><b>{fmt(CNT[CC[n]][0])}</b></td><td class="n">{fmt(CNT[CC[n]][0] - CNT[CC[n]][2])}</td><td class="n">{CNT[CC[n]][2]}</td><td class="n">{fmt(CNT[CC[n]][1])}</td><td class="n">{tt(sum(1 for t in B.CNAME[n]["towns"] if B.TBY[t]["total"]), len(B.CNAME[n]["towns"]))}</td><td class="n">{span(B.CBY[n]["earliest"], B.CBY[n]["latest"])}</td></tr>' for n in B.ORDER)
    body = f'''<div class="w8 pg8"><div class="hd8"><div><h1>22 縣市資料</h1><p>各縣市的收錄筆數、行政區分布與資料年份。行政區都有索引，不代表事件資料完整；件數多半反映人口與建物多寡。</p></div>{search_box(path, '找縣市、行政區或路名')}</div>
<div class="tb8"><table><thead><tr><th>縣市</th><th class="n">收錄（筆）</th><th class="n">事故（件）</th><th class="n">交易揭露（戶）</th><th class="n">其中住宅相關（筆）</th><th class="n">有紀錄的行政區</th><th class="n">事故年份</th></tr></thead><tbody>{rows}</tbody></table></div></div>'''
    B.page(path, B.layout(path, '全台 22 縣市凶宅與房產事故資料', '全台 22 縣市的凶宅與房產歷史事故收錄狀況：各縣市事件數、查證等級、鄉鎮市區分布與資料限制。', body, crumbs=[(path, '22 縣市資料')], scripts=['assets/search8.js']))
    for n in B.ORDER:
        c = B.CNAME[n]; s = B.CBY[n]; slug = c['slug']; p = f'city/{slug}/'; k = CNT[CC[n]]; inc = k[0] - k[2]; ts = c['towns']; we = sum(1 for t in ts if B.TBY[t]['total'])
        rs = [r for r in ROWS if R_(r, 'slug') == slug]; ri = [r for r in rs if R_(r, 'source_type') != 'registry']; yrs = collections.Counter(R_(r, 'year') for r in ri if R_(r, 'year')); ty = collections.Counter(R_(r, 'type') for r in ri); tx = sum(len(EVENTS[R_(r, 'id')].get('registry') or []) for r in rs)
        rng = span(min(yrs), max(yrs)) if yrs else '—'; lv = collections.Counter(R_(r, 'level') for r in ri); unk = k[0] - sum(CNT.get(t, [0])[0] for t in ts)
        intro = (f'{n}目前收錄 {fmt(inc)} 件事故（{rng} 年）與 {fmt(k[2])} 戶交易揭露，分布在 {we} 個行政區（全縣市 {len(ts)} 個）。' if k[0] else f'{n}目前沒有符合收錄條件的紀錄。') + f'事故中 {fmt(lv["A"])} 件有消防署官方紀錄、{fmt(lv["B"])} 件經兩家以上獨立媒體查證、{fmt(lv["C"])} 件只有單一新聞來源。'
        kp = [(f'events/?city={slug}&amp;src=incident', '事故紀錄', inc, '件', f'{rng} 年'), (f'events/?city={slug}&amp;src=registry', '交易揭露', k[2], '戶', f'{tx} 筆交易的實價登錄備註'), (f'events/?city={slug}&amp;view=residential', '住宅相關', k[1], '筆', '含交易揭露，與前兩項重疊'), (f'map/?city={slug}', '有紀錄的行政區', we, f'／{len(ts)} 區', '沒有紀錄不代表沒有發生')]
        mxt = max(ty.values()) if ty else 1
        types = ''.join(f'<a href="{rel(p, "events/")}?city={slug}&amp;type={t}"><span class="l"><span>{B.TYPE_L[t]}</span><b>{fmt(v)}<small>件</small></b></span><span class="t"><i style="--w:{v / mxt * 100:.1f}%"></i></span></a>' for t, v in ty.most_common())
        tbl = ''.join(f'<tr><th scope="row"><a href="{rel(p, "events/")}?district={t}">{E(B.TOWNS[t]["name"])}</a></th><td class="n"><b>{CNT.get(t, [0])[0]}</b></td><td class="n">{CNT.get(t, [0] * 3)[1]}</td><td class="n">{span(B.TBY[t]["earliest"], B.TBY[t]["latest"])}</td></tr>' for t in sorted(ts, key=lambda t: (-CNT.get(t, [0])[0], t)))
        latest = sorted(ri, key=lambda r: R_(r, 'date') or '', reverse=True)[:8]
        body = f'''<div class="w8 pg8"><div class="hd8"><div><h1>{n}的房產歷史紀錄</h1><p>{E(intro)}</p></div><div class="ac8 r"><a class="b8 p" href="{rel(p, "events/")}?city={slug}">查看全部 {fmt(k[0])} 筆</a><a class="b8" href="{rel(p, "map/")}?city={slug}">{ic("map", "ic sm")}在地圖上看</a></div></div>
<div class="kp8 f">{''.join(f'<a href="{rel(p, u)}"><span>{t}</span><b>{fmt(v)}<small>{x}</small></b><em>{d}</em></a>' for u, t, v, x, d in kp)}</div>
<div class="s8 g8 cg8"><section class="p8" aria-labelledby="h-m"><div class="ph"><h2 id="h-m">行政區分布</h2></div>{county_svg(p, n, ts)}<p class="ft">件數多半反映人口與建物多寡，不是危險程度。{f"另有 {unk} 筆的來源只寫到{n}，沒有寫行政區。" if unk else ""}</p></section>
<section class="p8" aria-labelledby="h-t"><div class="ph"><h2 id="h-t">{len(ts)} 個行政區</h2></div><div class="tb8 sc"><table><thead><tr><th>行政區</th><th class="n">收錄</th><th class="n">住宅相關</th><th class="n">事故年份</th></tr></thead><tbody>{tbl}</tbody></table></div></section></div>
<div class="s8 g8"><section class="p8" aria-labelledby="h-y"><div class="ph"><div><h2 id="h-y">歷年事故</h2><p>依發生年份，單位：件；淺色是不完整年度</p></div></div>{ycols(sorted(yrs.items())) if yrs else '<p class="ft">目前沒有事故紀錄。</p>'}</section>
<section class="p8" aria-labelledby="h-k"><div class="ph"><div><h2 id="h-k">事件類型</h2><p>{fmt(inc)} 件事故</p></div><a class="lk" href="{rel(p, "statistics/")}?city={n}">{n}的統計圖表{ic("arrow-right", "ic sm")}</a></div><div class="rb8">{types or '<p class="ft">目前沒有事故紀錄。</p>'}</div></section></div>
<section class="s8"><div class="ph8"><h2>最近的事故紀錄</h2><a class="lk" href="{rel(p, "events/")}?city={slug}&amp;src=incident&amp;sort=new">全部事故{ic("arrow-right", "ic sm")}</a></div><div class="ro8">{''.join(ev_row(r, p) for r in latest) or '<p class="no8">目前沒有收錄到事故紀錄，不代表沒有發生過。</p>'}</div></section>
<section class="s8 p8"><div class="ph"><h2>資料來源與限制</h2></div><div class="px8"><ul><li>2013–2024 年有消防署完整年度的致死火災資料，但多半沒有建物用途，不一定是住宅；2025 年起只有重大事件公告。</li><li>命案、一氧化碳中毒、墜落等事件由新聞逐案查證，1990 年起已搜尋過一輪，仍會有缺漏。</li><li>交易揭露來自實價登錄備註，是申報人填寫的內容，只有交易日期，不列入事故年份。</li><li>買屋、租屋前，請用<a href="{rel(p, "guide/")}">購屋查證指南</a>與<a href="{rel(p, "checklist/")}">免費查證清單</a>逐項確認；資料有誤可以<a href="{rel(p, "report/")}">申請更正</a>。</li></ul></div></section></div>'''
        ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'{n}房產歷史事故資料（{B.BRAND}）', 'description': intro, 'url': B.BASE_URL + p, 'creator': {'@type': 'Organization', 'name': B.BRAND}, 'license': 'https://data.gov.tw/license', 'spatialCoverage': n, 'temporalCoverage': f'{min(yrs)}/{max(yrs)}' if yrs else None, 'dateModified': AS_OF, 'isBasedOn': ['https://data.gov.tw/dataset/13764']}]
        B.page(p, B.layout(p, f'{n}凶宅查詢與房產事故資料', f'{n}凶宅與房產歷史事故查詢：{k[0]} 筆有來源的紀錄、{we} 個鄉鎮市區分布、歷年統計與資料限制。', body, crumbs=[(path, '22 縣市資料'), (p, n)], active='city/', noindex=k[0] < 5, jsonld=ld))

# ---------- 首頁 ----------
def build_home():
    path = ''; vi = [V.VIEW_INC.get(k, 0) for k in ('residential', 'unknown_use', 'non_residential')]
    assert sum(vi) == K['incidents'] and K['incidents'] + K['registry_units'] == K['records']
    top = f'''<div class="top8"><div class="w8"><div><p class="eb8">PROPERTY INTELLIGENCE / TAIWAN</p><h1>買房之前，先查歷史。</h1><p class="sb">{nb("從歷史事件、交易揭露到司法研究，讓購屋決策有證據可循。")}</p></div>
<div>{search_box(path)}<div class="qk8"><span class="q">快速探索</span>{''.join(f'<a href="{rel(path, "city/" + SLUG[n] + "/")}" data-go="{SLUG[n]}">{n}</a>' for n in ('新竹市', '新北市', '台中市', '高雄市'))}<p class="lim8">{nb(LIMIT)}</p></div></div></div></div>'''
    kp = [('events/?src=incident', '事故紀錄', K['incidents'], '件', '消防署與新聞查證；不等於凶宅認定'), ('disclosures/', '交易揭露', K['registry_units'], '戶', f'{fmt(K["registry_transactions"])} 筆交易的實價登錄備註'),
          ('events/?view=residential', '住宅相關', K['residential'], '筆', f'含交易揭露 {K["residential"] - vi[0]} 戶，與前兩項重疊'), ('legal/', '司法研究', K['judicial_cases'], '件裁判', '研究初稿，不與事故相加')]
    kpis = '<div class="kp8" role="group" aria-label="核心數據">' + ''.join(f'<a href="{rel(path, p)}"><span>{t}</span><b>{fmt(n)}<small>{u}</small></b><em>{d}</em></a>' for p, t, n, u, d in kp) + '</div>'
    lab = [('residential', '已確認住宅', ''), ('unknown_use', '建物用途不明', 'k2'), ('non_residential', '非住宅、公共空間與戶外', 'k3')]
    q = f'''<section class="p8" aria-labelledby="h-q"><div class="ph"><div><h2 id="h-q">資料如何分類</h2><p>{fmt(K["incidents"])} 件事故的住宅關聯性</p></div><a class="lk" href="{rel(path, 'statistics/')}">完整統計{ic('arrow-right', 'ic sm')}</a></div>
<div class="rb8">{''.join(f'<a href="{rel(path, "events/")}?src=incident&amp;view={k}"><span class="l"><span>{t}</span><b>{fmt(v)}<small>件</small></b></span><span class="t"><i class="{c}" style="--w:{v / max(vi) * 100:.1f}%"></i></span></a>' for (k, t, c), v in zip(lab, vi))}</div>
<p class="ft">消防署火災資料多半沒有記載建物用途，所以「用途不明」不一定是住宅。{fmt(K["registry_units"])} 戶交易揭露的單位不同，沒有放進這張圖。數量反映本站收錄狀況，不是事故發生率。</p></section>'''
    jc = sorted(V.JUD['cases'], key=lambda c: c['date'], reverse=True); pick = [c for i in ('jud-tpsv-115-taishang-65', 'jud-scdv-113-su-1340', 'jud-pcdv-112-jianshang-378') for c in jc if c['id'] == i] or jc[:3]
    j = f'''<section class="p8" aria-labelledby="h-j"><div class="ph"><div><h2 id="h-j">法院怎麼看凶宅爭議</h2><p><span class="dr8">研究初稿，尚未經法律專業人員審查</span></p></div><a class="lk" href="{rel(path, 'legal/')}">司法實證{ic('arrow-right', 'ic sm')}</a></div>
<ul class="jl8">{''.join(f'<li><a href="{rel(path, "legal/" + c["id"] + "/")}"><b>{E(ask(c))}</b><small>{E(c["court"])} {E(c["case_no"])}・{E(c["date"][:4])} 年・{E(c["level"].split("（")[0])}</small></a></li>' for c in pick)}</ul></section>'''
    steps = [('events/', '查路名與行政區', '年份選全部；同一條路可能有上百戶，不能推論某一戶。'), ('guide/', '要求建物現況確認書', '請賣方書面勾選是否曾發生非自然死亡。'), ('checklist/', '用查證清單逐項確認', '管委會、里長、實價登錄備註與契約條款。')]
    g = f'''<section class="p8" aria-labelledby="h-g"><div class="ph"><div><h2 id="h-g">買屋、租屋前怎麼查</h2><p>本站查詢只是第一步，書面文件才有法律效果</p></div><a class="lk" href="{rel(path, 'guide/')}">查證指南{ic('arrow-right', 'ic sm')}</a></div>
<ol class="gl-8">{''.join(f'<li><a href="{rel(path, p)}"><b>{t}</b><span>{d}</span></a></li>' for p, t, d in steps)}</ol><div class="ac8"><a class="b8" href="{rel(path, 'checklist/')}">{ic('clipboard-check', 'ic sm')}免費查證清單</a></div></section>'''
    v = f'''<section class="p8" aria-labelledby="h-v"><div class="ph"><div><h2 id="h-v">最近完成查證</h2><p>官方紀錄或兩家以上獨立媒體，可定位到路段</p></div><a class="lk" href="{rel(path, 'events/')}">歷史事件{ic('arrow-right', 'ic sm')}</a></div>
<ul class="vl8">{''.join(f'<li><a href="{rel(path, "event/" + e["event_id"] + "/")}"><time datetime="{E(e["event_date"])}">{E(e["event_date"])}</time><b>{E(e["public_location_label"])}</b><small>{B.TYPE_L[e["event_type"]]}</small></a></li>' for e in recent(9)[3:9])}</ul></section>'''
    ci = ''.join(f'<div><h3>{gname}</h3>' + ''.join(f'<a href="{rel(path, "city/" + SLUG[n] + "/")}">{n}<b>{fmt(CNT[CC[n]][0])}</b></a>' for n in ns) + '</div>' for gname, ns in V.REGIONS)
    tl = [(b['brand_name'], bh(b['canonical_url']), d) for b, d in ((V.BID.get('hsinchu'), '新竹房價、實價登錄、預售建案與重大建設。'), (V.BID.get('finance'), '房貸、利率與授信知識，附官方利率。'), (V.BID.get('passive-income'), '租金現金流與出租投資研究。')) if b and b['status'] == 'live'] + [('SIMON HC 品牌中心', bh(PARENT['hub_url']), '旗下所有品牌、創辦人與研究原則。')]
    if V.page_exists('/tools/'): tl.insert(1, ('買房試算工具', '/tools/', '負擔能力、買房總費用、房貸月付金與租買比較。'))
    fold = f'''<div class="s8"><details class="fd8"><summary>22 縣市資料頁<small>各縣市的行政區分布、年份與資料限制</small>{ic('chevron-down')}</summary><div><div class="ci8">{ci}</div></div></details>
<details class="fd8"><summary>SIMON HC 相關工具<small>查完歷史，再看行情與財務；查詢結果不受導流影響</small>{ic('chevron-down')}</summary><div><div class="tl8">{''.join(f'<a href="{E(u)}"><b>{E(n)}</b><span>{E(d)}</span></a>' for n, u, d in tl)}</div></div></details></div>'''
    body = f'{top}<div class="w8 wm">{workspace(path)}</div><div class="w8">{kpis}<p class="kpn">四個數字的單位不同、部分重疊，不能相加成總數。<a href="{rel(path, "methodology/")}">統計定義</a></p><div class="s8 g8">{q}{j}</div><div class="s8 g8">{g}{v}</div>{fold}</div>'
    ld = [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': B.BRAND, 'alternateName': B.BRAND_EN, 'url': B.BASE_URL, 'potentialAction': {'@type': 'SearchAction', 'target': B.BASE_URL + 'events/?q={q}', 'query-input': 'required name=q'}},
          {'@context': 'https://schema.org', '@type': 'Organization', 'name': B.BRAND, 'alternateName': B.BRAND_EN, 'url': B.BASE_URL, 'slogan': B.SLOGAN, 'description': B.MISSION, 'logo': B.BASE_URL + 'assets/favicon.svg', 'parentOrganization': {'@type': 'Organization', 'name': B.PARENT_BRAND, 'alternateName': PARENT['brand_name'], 'url': B.MAIN}}]
    B.page(path, B.layout(path, V.SEO_TITLE_V7, B.SEO_DESC, body, scripts=['assets/search8.js', 'assets/map8.js', 'assets/ws8.js'], jsonld=ld, main_cls='home8'))

# ---------- 更新與更正紀錄 ----------
UP_V8 = ('2026-12-31', 'V8.0 改版上線', '改成以地圖為入口，由預覽版切換為正式站，原有網址全部保留。') if LIVE8 else ('2026-12-30', 'V8.0 預覽版：以地圖為入口的新版面', '改成以地圖為入口，目前放在預覽站，正式站仍為 V7。')
UP_V8 = (*UP_V8[:2], UP_V8[2] + '首頁改為標題、搜尋與三欄地圖工作台（縣市與行政區列表、地圖、區域摘要），手機改為地圖加可拉起的底部面板；完整地圖可疊街道底圖、年份時間軸與 2.5D，沒有 WebGL 或圖磚載入不了時，行政區地圖、搜尋與紀錄照常使用。歷史事件改用精簡索引，先列位置、類型與查證等級，展開才讀摘要與來源；統計圖表預設只算事故（件），交易揭露（戶）分開看；司法研究可依爭點、法院與年份查詢，當事人主張與法院認定分區。實價登錄備註的紀錄改成只顯示到路段，不顯示門牌、樓層與金額；更正紀錄只寫改了哪些欄位，不再列出查證過程裡涉及當事人的內容；新聞來源的標題改用中性寫法（媒體：地點＋類型），原標題可以點原文看。收錄的資料筆數沒有變動。')
UP_OLD = [('2026-12-22', 'V7.0 改版上線', '由預覽版切換為正式站，原有網址全部保留。首頁改為搜尋與台灣地圖，統計中心分成四個頁籤。資料與統計口徑沒有變動。'), ('2026-12-21', 'V6.0 預覽版', '品牌名稱統一為凶宅研究所，網址不變；地圖新增街道、深色、年份時間軸與 2.5D，底圖載入不了時自動退回。資料與統計口徑沒有變動。'),
          ('2026-12-14', 'V4.0 預覽版', '事故紀錄、實價登錄揭露與司法研究分開統計；實價登錄改為同戶別分組；司法研究第一批上線。')]
def build_updates8():
    """每天新增多少、改了什麼、撤下什麼。每日更新只列標題與數字；查證過程的工作筆記不公開。"""
    path = 'updates/'; C_ = V.V4['corrections']; up = V.load_up(); ver = re.compile(r'^V\d|^正式上線'); daily = [(d, t, x if len(x) < 200 and not re.search('搜尋|查證|補齊', t) else '') for d, t, x in up if not ver.match(t)]; rel_ = [UP_V8] + UP_OLD + [(d, t, x) for d, t, x in up if ver.match(t)]
    day = {}
    for r in V.V4['runs']: k = day.setdefault(r['date'], dict(n=0, add=0, rev=None, ver='', bad=0)); k['n'] += 1; k['add'] += r['added'] or 0; k['bad'] += r['status'] != 'success'; k['ver'] = r.get('version') or k['ver']; k['rev'] = k['rev'] if r['reviewed'] is None else (k['rev'] or 0) + r['reviewed']
    month = AS_OF[:7]; wd = sum(1 for c in C_ if c['action'] == '撤下'); safe = ROAD_ONLY
    if safe:
        for c in C_: assert set(c) == {'date', 'event_id', 'label', 'action', 'reason'} and len(c['reason']) < 30, c      # 只接受公開版的更正紀錄（pipeline/log_public.py）
    kp = [('資料整理日期', AS_OF, '', '每天下午更新一次'), ('本月新增', fmt(V.V4['added_by_month'].get(month, 0)), '筆', '依作業紀錄'), ('更正與補充', fmt(len(C_) - wd), '次', '改日期、位置、類型或補來源'), ('撤下', fmt(wd), '筆', '不符合收錄條件或重複')]
    link = lambda c: f'<a href="{rel(path, "event/" + c["event_id"] + "/")}">{E(c["label"])}</a>' if c['event_id'] in EVENTS else E(c['label'])
    rows = ''.join(f'<tr><td class="num">{E(c["date"])}</td><td>{link(c)}</td><td>{E(c["action"])}{f"<small class=bl>{E(c['reason'])}</small>" if c["reason"] else ""}</td></tr>' for c in list(reversed(C_))[:100])
    csv = '\ufeff' + '\n'.join(','.join('"' + str(x).replace('"', '""') + '"' for x in r) for r in [('日期', '紀錄編號', '紀錄', '處理', '原因')] + [(c['date'], c['event_id'], c['label'], c['action'], c['reason']) for c in reversed(C_)])
    if safe: (OUT / 'data' / 'corrections.csv').write_text(csv, encoding='utf-8')
    dl = f'<a class="lk" href="{rel(path, "data/corrections.csv")}" download>{ic("download", "ic sm")}全部 {fmt(len(C_))} 筆 CSV</a>' if safe else ''
    li = lambda xs: ''.join(f'<li><time>{d}</time><div><b>{E(t)}</b>{f"<p>{x}</p>" if x else ""}</div></li>' for d, t, x in xs)
    body = f'''<div class="w8 pg8"><div class="hd8"><div><h1>更新與更正紀錄</h1><p>每天新增了多少、改了哪些、撤下了哪些，都記在這裡。每天都會搜尋，不代表每天都有新事件；搜尋過也不代表資料完整。</p></div><p class="rv8">更正紀錄只寫改了哪些欄位。查證過程裡涉及當事人的內容、還沒收錄的線索，都不公開。</p></div>
<div class="kp8 f">{''.join(f'<div class="c"><span>{t}</span><b>{v}{f"<small>{u}</small>" if u else ""}</b><em>{d}</em></div>' for t, v, u, d in kp)}</div>
<div class="s8 g8"><section class="p8" aria-labelledby="h-d"><div class="ph"><h2 id="h-d">每日資料更新</h2></div><ol class="ud8 sc" tabindex="0" aria-label="每日資料更新，可以捲動">{li(daily)}</ol></section>
<section class="p8" aria-labelledby="h-n"><div class="ph"><div><h2 id="h-n">作業數字</h2><p>「—」是當天沒有記錄，不推估</p></div></div><div class="tb8 sc"><table><thead><tr><th>日期</th><th class="n">作業次數</th><th class="n">開啟核對</th><th class="n">新增（筆）</th><th>當天最後的版本</th></tr></thead><tbody>{''.join(f'<tr><td class="num">{d}</td><td class="n">{k["n"]}</td><td class="n">{fmt(k["rev"])}</td><td class="n">{fmt(k["add"])}</td><td><code>{E(k["ver"] or "—")}</code>{"（有失敗）" if k["bad"] else ""}</td></tr>' for d, k in sorted(day.items(), reverse=True))}</tbody></table></div></section></div>
<section class="s8"><div class="ph8"><h2>更正與撤下</h2>{dl}</div><div class="tb8 sc"><table><thead><tr><th>日期</th><th>紀錄</th><th>處理</th></tr></thead><tbody>{rows}</tbody></table></div><p class="mu8 af">這裡列最近 100 筆。發現錯誤、有隱私疑慮或希望下架，請到<a href="{rel(path, "report/")}">資料更正及通報</a>；可能涉及隱私的會先下架再查證。</p></section>
<div class="s8 g8 st"><section class="p8" aria-labelledby="h-r"><div class="ph"><h2 id="h-r">網站版本</h2></div><ol class="ud8">{li(rel_)}</ol></section>
<section class="p8" aria-labelledby="h-f"><div class="ph"><h2 id="h-f">多久更新一次</h2></div><div class="tb8"><table><thead><tr><th>工作</th><th>頻率</th></tr></thead><tbody><tr><td>新聞搜尋與逐案查證</td><td>每天一次</td></tr><tr><td>消防署災情公告</td><td>每天檢查，審核後才公開</td></tr><tr><td>消防署火災開放資料</td><td>每週檢查有沒有新年度</td></tr><tr><td>實價登錄季檔</td><td>每季人工判讀（目前到 115S3）</td></tr></tbody></table></div><p class="ft">自動程式只負責找資料；每一筆都要有來源、通過隱私檢查才會公開。</p></section></div></div>'''
    B.page(path, B.layout(path, '更新與更正紀錄', f'{B.BRAND}每天新增、更正與撤下的紀錄，資料整理到 {AS_OF}。', body, crumbs=[(path, '更新與更正紀錄')]))

# ---------- 沿用頁面的文字修正 ----------
def sub(path, old, new, n=1):
    h = B.PAGES[path]; assert old in h, f'{path}: 找不到要替換的文字：{old[:44]}'; B.PAGES[path] = h.replace(old, new) if n == 0 else h.replace(old, new, n)
CHECK_VER = '2026-12-31'      # 查證清單的內容版本：改了清單文字才更新（用資料日期的話，PDF 每天都要重印一份）
def patch8():
    """V7 內容頁裡和 V8 口徑不同的句子。找不到原文就讓建置失敗，不會留下互相矛盾的說明。"""
    sub('methodology/', '<b class="num">0</b><span>司法資料（尚未收錄）</span>', f'<b class="num">{K["judicial_cases"]}</b><span>件司法裁判研究（初稿）</span>')
    sub('checklist/', f'版本 {AS_OF}', f'版本 {CHECK_VER}')
    jn = K['judicial_cases']; y0 = min(y['year'] for y in V.V4['incident_by_year'])
    sub('methodology/', '司法資料尚未蒐集、非火災命案僅逐案新聞查證。最近一次蒐集：' + B.COV['last_collected'], f'司法資料只有人工檢索的 {jn} 件裁判、火災以外的案件由新聞逐案查證。資料整理至：{AS_OF}')
    sub('methodology/', '<td>新竹市較完整，其他縣市逐步補充</td>', '<td>22 縣市從 1990 年起逐年搜尋過，仍會有缺漏</td>'); sub('methodology/', '<td>2010 起（逐案）</td>', f'<td>{y0} 起（逐案）</td>')
    sub('methodology/', '<td>不得繞過驗證機制</td><td>尚未啟用</td>', f'<td>不得繞過驗證機制</td><td>人工檢索 {jn} 件（研究初稿）</td>')
    h = B.PAGES['methodology/']; h, a = re.subn(r'<th class="n">司法</th>', '', h); h, b = re.subn(r'<td class="n">0</td><td>(\d{4}|—)／', r'<td>\1／', h); assert a == 22 and b == 368, (a, b); B.PAGES['methodology/'] = h   # 裁判不和行政區比對，拿掉永遠是 0 的欄位
    sub('disclosures/', '<h3 style="margin-top:0">申報人填寫的備註</h3>', '<h2 style="margin-top:0;font-size:18px">申報人填寫的備註</h2>'); sub('disclosures/', '<h3 style="margin-top:0">官方已確認的事實</h3>', '<h2 style="margin-top:0;font-size:18px">官方已確認的事實</h2>'); sub('disclosures/', '<h3 style="margin-top:0">法律上的凶宅認定</h3>', '<h2 style="margin-top:0;font-size:18px">法律上的凶宅認定</h2>')
    # 內部作業用語（版本代號、檔案路徑、審核筆記）改成讀者看得懂的說法
    sub('methodology/', '（決定記錄在 data/merge_decisions.json，可撤銷），每次合併寫入 merge log。只憑', '，決定都留有紀錄、可以撤銷。只憑'); sub('methodology/', '<b>實價登錄分組（V4）</b>', '<b>實價登錄分組</b>'); sub('methodology/', '<b>統計口徑（V4）</b>', '<b>統計口徑</b>')
    sub('methodology/', f'（V3 的 306 筆改為 {K["registry_units"]} 筆）。是否為同一事故一律標示「未經確認」；人工決定可撤銷。', f'，目前共 {K["registry_units"]} 戶。是否為同一事故一律標示「未經確認」。')
    sub('methodology/', '2026-12-11 起，業主將自殺相關案件明確納入本站的凶宅範疇，獨立歸類為「自殺相關」。', '2026-12-11 起納入收錄範圍，獨立歸類為「自殺相關」。')
    sub('research/', '官方紀錄觀察 2013–2024</h2>', '官方紀錄觀察 <span style="white-space:nowrap">2013–2024</span></h2>'); sub('research/', 'V4 研究專區（初版）', '專題研究（初版）'); sub('research/', '等新聞回溯擴大到 22 縣市後發表（進度見統計中心的蒐集矩陣）。', '準備中，進度見統計研究的「資料品質」。')
    sub('research/', '<ul style="padding-left:20px"><li><b>各縣市資料涵蓋研究</b>：等新聞回溯完成後發表。</li><li><b>不動產交易告知義務司法研究</b>：等司法資料介接後發表。</li></ul>', '')   # 舊清單，和上面重複、也已經有初版
    sub('disclosures/', '判讀狀態：Claude 逐筆判讀，待業主抽查；', '判讀狀態：由 AI 逐筆讀備註原文判讀，人工抽查還沒完成；'); sub('disclosures/', '<li>分組（V4）：', '<li>分組：')
    h = B.PAGES['disclosures/']; i = h.index('<h2 style="margin-top:32px">分組與人工審核紀錄</h2>'); j = h.index('<h2 style="margin-top:32px">全部揭露紀錄')
    ST = {'pending_review': '合成一筆紀錄；是否同一起事故還沒有確認', 'confirmed': '已確認是同一起事故', 'split_v4': '樓層不同，分開計算並互相標示'}; log = V.V4['registry_merge_log']
    grp = ''.join(f'<tr><td>{E(g["key"])}</td><td class="n">{len(g["serials"])}</td><td>{E("、".join(sorted({d[:7] for d in g["trade_dates"]})))}</td><td>{ST.get(g["status"], E(g["status"]))}</td></tr>' for g in log)
    h = h[:i] + f'''<details class="fd8" style="margin-top:32px"><summary>同一戶別的多筆交易怎麼計算<small>{len(log)} 組</small>{ic('chevron-down')}</summary><div><p>同縣市、同門牌、同移轉層次的交易合成一筆紀錄，樓層不同就分開。合成一筆不代表確認是同一起事故。</p><div class="tb8"><table><thead><tr><th>位置（路段）</th><th class="n">交易</th><th>交易年月</th><th>處理</th></tr></thead><tbody>{grp}</tbody></table></div></div></details>''' + h[j:]
    # 每一筆都一樣的欄位（事故日期未載明、沒有其他來源）改寫在說明，表格只留有差別的欄位；位置放第一欄，手機不用捲就看得到
    h, n = re.subn(r'<tr>(<td class="num[^"]*"[^>]*>[^<]*</td><td[^>]*>[^<]*</td>)<td[^>]*>[^<]*</td>(<td[^>]*><a [^>]*>[^<]*</a></td>)(<td[^>]*>[^<]*</td>)<td[^>]*>未載明</td><td[^>]*>無</td>(<td[^>]*>[^<]*</td>)</tr>', r'<tr>\2\1\3\4</tr>', h); assert n == K['registry_units'], n
    h, n = re.subn(r'<table class="tbl" style="min-width:900px"><thead>[\s\S]*?</thead>', f'<table class="tbl"><thead><tr><th>{"位置（路段）" if ROAD_ONLY else "位置（實價登錄門牌）"}</th><th>{"交易年月" if ROAD_ONLY else "交易日期"}</th><th>類型</th><th>揭露類型</th><th>相關交易</th></tr></thead>', h); assert n == 1, n
    B.PAGES['disclosures/'] = h
    if not ROAD_ONLY: return
    # 實價登錄備註只公開到路段：政策、方法、關於、交易揭露與知識文章的說法一起改
    sub('methodology/', '門牌或地號（只有實價登錄備註，照政府公開的原始資料）、路段、地標、鄉鎮市區、縣市。消防署資料與新聞查證事件不提供門牌、樓層、戶別；', '路段、社區或地標、鄉鎮市區、縣市。所有紀錄都不提供門牌、樓層、戶別，實價登錄備註的紀錄也一樣；')
    sub('policy/', '本站照政府公開的登錄原文呈現，但不顯示方式，也不另外標示死因。', '本站節錄備註內容，遮去門牌、樓層、金額與方式用語，也不另外標示死因。')
    sub('policy/', '實價登錄備註的紀錄：照內政部公開的門牌或地號顯示（2026-12-09 起）。這些門牌是政府依法公開的交易資料；如果原始登錄已更正或你認為備註有誤，可以要求複查。', '實價登錄備註的紀錄：只顯示到路段，不顯示門牌、樓層、戶別與總價（2026-12-31 起）。如果原始登錄已更正或你認為備註有誤，可以要求複查。')
    sub('about/', '門牌只有政府在實價登錄公開的才顯示，其他來源最細到路段。', '所有紀錄最細只到路段，不顯示門牌、樓層與戶別。')
    sub('disclosures/', '位置依政府公開的實價登錄門牌顯示（業主 2026-12-09 決定，2026-12-14 確認維持）。同一門牌可能有多戶，<b>不要推論同棟其他住戶</b>。', '位置只顯示到路段，交易日期只到月份。同一條路可能有上百戶，<b>不能推論是哪一戶</b>。')
    sub('guide/registry-remarks/', '依縣市、門牌查詢；', '依縣市與路段查詢；')

# ---------- 輸出 ----------
def prev_gen(folder, cur, name='gen.json'):
    """保留上一版的雜湊檔：剛部署的幾分鐘內，邊緣還會送出舊 HTML，舊 HTML 要用的檔案不能不見。回傳要多寫的舊檔內容。"""
    p = folder / name      # 沒有 gen.json 代表上一版是 V7：它的程式檔也留一版，剛換版時還開著舊頁面的人不會看到沒有樣式的畫面
    old = json.loads(p.read_text(encoding='utf-8')) if p.exists() else dict(cur=[f.relative_to(folder).as_posix() for f in folder.rglob('*') if f.is_file()], prev=[])
    keep = old['prev'] if sorted(old['cur']) == sorted(cur) else old['cur']
    return {f: (folder / f).read_bytes() for f in keep if f not in cur and (folder / f).exists()}
def build_data():
    d = OUT / 'data'; h = d / 'h'; tmp = {}
    objs = dict(core=data8.core(ROWS, COLS, EVENTS, [c['slug'] for c in B.COUNTIES]), search=data8.search(ROWS, COLS, B.COUNTIES, B.AREAS['towns'], B.CBY, B.TBY),
                statsx=data8.statsx(ROWS, COLS, B.AGG, B.SOURCES, V.V4['judicial_by_topic'], K['judicial_cases']))
    for k, o in objs.items(): b = data8.dumps(o).encode('utf-8'); tmp[f'{k}.{hashlib.sha256(b).hexdigest()[:10]}.json'] = b; DATA[k] = f'data/h/{k}.{hashlib.sha256(b).hexdigest()[:10]}.json'
    old = prev_gen(h, list(tmp)); shutil.rmtree(h, ignore_errors=True); h.mkdir(parents=True)
    for f, b in {**old, **tmp}.items(): (h / f).write_bytes(b)
    (h / 'gen.json').write_text(json.dumps(dict(cur=sorted(tmp), prev=sorted(old))), encoding='utf-8')

def write_all(only=None):
    build_geo(); WS.update(ws_data()); build_data()
    if only != 'home':
        # 沿用 V7 的內容頁（文字、表格、計算都不變），套 V8 版型；events、statistics 先照 V7 產生，讓 V7 的口徑修正照跑，再由 V8 覆寫
        B.build_cities(); B.build_events(); B.build_stats(); B.build_guide(); B.build_methodology(); B.build_misc(); B.build_policy(); B.build_404()
        rm0 = B.RM; B.RM = V.RM / 'audit' / 'v8'; B.build_research(); B.RM = rm0   # 資料品質報告讀 V8 的稽核結果（建置腳本會先產生）
        V.build_disclosures(); V.build_checklist(); V.build_articles(); V.build_about(); build_updates8(); V.patch_pages(); patch8(); build_stats(); build_cities()
    build_home(); build_map(); build_events(); build_event_pages(); build_tombstones(); build_legal()
    # 沿用 V7 產生器時會順便登記它的舊程式；沒有任何一頁用到的就不輸出
    used = {x for h in B.PAGES.values() for x in re.findall(r'assets/((?:vendor/)?[\w.-]+?\.[0-9a-f]{10}\.\w+)', h)}
    for f in [f for f in ASSETS if re.search(r'\.[0-9a-f]{10}\.\w+$', f) and f not in used]: del ASSETS[f]
    for f in ('MAPLIBRE-LICENSE.txt', 'ECHARTS-LICENSE.txt', 'LUCIDE-LICENSE.txt'):
        ASSETS['vendor/' + f] = {'M': _NM / 'maplibre-gl/LICENSE.txt', 'E': _NM / 'echarts/LICENSE', 'L': _NM / 'lucide-static/LICENSE'}[f[0]].read_bytes()
    ASSETS['favicon.svg'] = src('favicon.svg')                         # 結構化資料裡的品牌標誌用固定檔名
    pdf = 'simonhc-house-history-checklist.pdf'; ASSETS[pdf] = src(pdf)   # 建置腳本最後會依新版頁面重印
    a = OUT / 'assets'; old = prev_gen(a, list(ASSETS)); keep = {'data', 'geo', 'og.jpg'}      # 所有檔名都登記完才比對，內容沒變時才會留住真正的上一版
    for p in OUT.iterdir():
        if p.name in keep: continue
        shutil.rmtree(p) if p.is_dir() else p.unlink()
    for path, h in B.PAGES.items():
        f = OUT / path / 'index.html'; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(fit_tables(h), encoding='utf-8')
    for f, b in {**old, **ASSETS}.items(): (a / f).parent.mkdir(parents=True, exist_ok=True); (a / f).write_bytes(b)
    (a / 'gen.json').write_text(json.dumps(dict(cur=sorted(ASSETS), prev=sorted(old))), encoding='utf-8')
    (OUT / 'data' / 'search.json').write_text(B.J(B.build_search_index()), encoding='utf-8')   # 舊格式照常輸出
    idx = [p for p, h in B.PAGES.items() if 'name="robots" content="noindex' not in h[:1600] and p != '404/']
    if PRODUCTION:
        sm = ''.join(f'<url><loc>{B.BASE_URL}{p}</loc><lastmod>{B.TODAY}</lastmod></url>' for p in sorted(idx))
        (OUT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{sm}</urlset>', encoding='utf-8')
    print(f'V8 pages={len(B.PAGES)} indexable={len(idx)} out={OUT} production={PRODUCTION} registry={"road" if ROAD_ONLY else "address"} version={VERSION}')

if __name__ == '__main__':
    write_all('home' if '--home' in sys.argv else None)
