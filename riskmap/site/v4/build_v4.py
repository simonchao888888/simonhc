#!/usr/bin/env python3
"""凶宅研究所（Property Incident Institute）V4 產生器，介面為 V6（品牌統一、首頁重構、GIS 地圖五種模式、地圖工作台與手機版）。
用法（在 riskmap/ 執行）：
  python3 -m pipeline.v4_build && python3 site/v4/build_v4.py        預覽版 → public/risk-map-preview/（全部 noindex、不寫 sitemap）
  python3 -m pipeline.v4_build ../public/risk-map/data && python3 site/v4/build_v4.py --production
                                                                    業主核准切換上線時才用：輸出到 public/risk-map/（見 docs/V4_RELEASE.md）
V4 沿用 V3 產生器 site/build_site.py 的函式（以模組匯入、覆寫部分函式），V3 產生器本身不改；正式站的每日排程照常使用 V3。"""
import sys, pathlib, json, re, shutil, datetime, collections, hashlib, ast, math
HERE = pathlib.Path(__file__).resolve().parent
SITE = HERE.parent; RM = SITE.parent; REPO = RM.parent
PRODUCTION = '--production' in sys.argv
OUTDIR = REPO / 'public' / ('risk-map' if PRODUCTION else 'risk-map-preview')
if '--out' in sys.argv: OUTDIR = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]).resolve()   # 測試用：正式模式先輸出到別的資料夾檢查
_argv = sys.argv; sys.argv = [sys.argv[0]]
sys.path.insert(0, str(SITE))
import build_site as B   # noqa: E402  （匯入時只定義函式並讀正式資料；不會自動建置）
sys.argv = _argv
E, ic, rel, fmt = B.E, B.ic, B.rel, B.fmt
T_V3 = B.T   # 歷史更新紀錄沿用 V3 的數字口徑

# ---------- 資料：改讀 V4 資料夾 ----------
if OUTDIR != B.SITE_ROOT:
    shutil.copytree(B.SITE_ROOT / 'geo', OUTDIR / 'geo', dirs_exist_ok=True)
    shutil.copy(B.SITE_ROOT / 'og.jpg', OUTDIR / 'og.jpg')
B.SITE_ROOT = OUTDIR; B.OUT = OUTDIR
B.BASE_URL = 'https://simonhc.com/risk-map/' if PRODUCTION else 'https://simonhc.com/risk-map-preview/'
B.AGG, B.AREAS, B.IDX, B.SOURCES, B.COV, B.MAN = (B.load(n) for n in ('aggregates.json', 'areas.json', 'index.json', 'sources.json', 'coverage.json', 'manifest.json'))
assert B.MAN.get('edition') == 'v4', '請先執行 python3 -m pipeline.v4_build 產生 V4 資料'
B.COLS = {c: i for i, c in enumerate(B.IDX['columns'])}; B.ROWS = B.IDX['rows']; B.T = B.AGG['totals']
B.COUNTIES = B.AREAS['counties']; B.TOWNS = {t['code']: t for t in B.AREAS['towns']}
B.CBY = {c['name']: c for c in B.AGG['by_city']}; B.TBY = {t['code']: t for t in B.AGG['by_town']}; B.CNAME = {c['name']: c for c in B.COUNTIES}
B.DATA_AS_OF = B.MAN['data_as_of']; B.VERSION = B.MAN['version']
B.GC, B.GT = B.geo('counties.json'), B.geo('towns.json')
V4 = B.load('v4.json'); JUD = B.load('judicial.json'); K = V4['kpi']
LEGAL = json.loads((RM / 'data/legal_sources.json').read_text(encoding='utf-8'))
PLAN = json.loads((RM / 'data/crawl_plan.json').read_text(encoding='utf-8'))
EVENTS = {}
for f in (OUTDIR / 'data' / 'events').glob('*.json'):
    for e in json.loads(f.read_text(encoding='utf-8')): EVENTS[e['event_id']] = e
CORR = collections.defaultdict(list)
for c in V4['corrections']: CORR[c['event_id']].append(c)
T, ROWS, COLS, VERSION, DATA_AS_OF = B.T, B.ROWS, B.COLS, B.VERSION, B.DATA_AS_OF
INC = [r for r in ROWS if r[COLS['source_type']] != 'registry']
VIEW_INC = collections.Counter(r[COLS['view']] for r in INC)
REVIEW = '研究初稿・尚未經法律專業人員審查'
LEGAL_REVIEWED = False   # 律師審查完成後改成 True：司法研究與知識文章才開放搜尋引擎索引

# ---------- 資產版本、圖示 ----------
_av0, _av = B.av, {}
def av(to):
    if to not in _av:
        p = HERE / to
        _av[to] = hashlib.sha1(p.read_bytes()).hexdigest()[:10] if p.exists() else _av0(to)
    return _av[to]
B.av = av
def _sym(n):
    svg = (RM / 'node_modules/lucide-static/icons' / f'{n}.svg').read_text(encoding='utf-8')
    return f'<symbol id="i-{n}" viewBox="0 0 24 24">{re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S)[1].strip()}</symbol>'
B.ICONS = B.ICONS.replace('</svg>', ''.join(_sym(n) for n in ('clipboard-check', 'printer', 'landmark', 'receipt', 'history', 'newspaper', 'users', 'route', 'file-check', 'panel-left-close', 'panel-left-open', 'arrow-up-right')) + '</svg>', 1) if B.ICONS.rstrip().endswith('</svg>') else B.ICONS

# ---------- SIMON HC 母品牌（src/data/brand-registry.json，唯一來源；不建立假連結） ----------
REG = json.loads((REPO / 'src/data/brand-registry.json').read_text(encoding='utf-8'))
PARENT, SOCIAL, DIVS = REG['parent'], REG['social'], REG['divisions']
BRANDS = sorted(REG['brands'], key=lambda b: b['display_order'])
LIVE = [b for b in BRANDS if b['status'] == 'live']
BID = {b['brand_id']: b for b in BRANDS}
def bh(u): return re.sub(r'^https://simonhc\.com', '', u) or '/'
SIGN_BY = B.POWERED            # 'by SIMON HC ASSET'
SIGN = f'{B.BRAND} {SIGN_BY}'
# 品牌標誌：房屋＋放大鏡（查房屋歷史）。深海軍藍底、青綠強調；不使用恐怖、鬼怪或紅黑意象
LOGO = ('<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#10283D"/>'
        '<path d="M6.5 15.5 16 8l9.5 7.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
        '<path d="M9.5 14v9.5h6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="20.5" cy="20" r="3.6" fill="none" stroke="#2DD4BF" stroke-width="2.2"/><path d="m23.2 22.7 2.8 2.8" stroke="#2DD4BF" stroke-width="2.2" stroke-linecap="round"/></svg>')

def brand_bar():
    cols = ''
    for d in DIVS:
        bs = [b for b in LIVE if b['category'] == d['id']]
        if not bs: continue
        cols += f'<div class="hc-col"><p class="hc-div">{E(d["name"])}<span>{E(d["zh"])}</span></p>' + ''.join(
            f'<a href="{bh(b["canonical_url"])}"{" aria-current=page" if b["brand_id"] == "risk-map" else ""} data-ev="brand_switch"><b>{E(b["brand_name"])}{"<em>" + E(b["age_notice"]) + "</em>" if b.get("age_notice") else ""}</b><span>{E(b["description"])}</span></a>' for b in bs) + '</div>'
    return f'''<div class="hcbar"><div class="hcbar-in">
<a class="hc-logo" href="{bh(PARENT["hub_url"])}" title="SIMON HC（Simon House & Capital）品牌中心"><svg class="hc-mk2" width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0B1F33"/><path d="M6 15 16 7l10 8" fill="none" stroke="#C9A96E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.5 24.5l4.5-4.5 3.5 3 5.5-6.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23" cy="16.5" r="1.6" fill="#C9A96E"/></svg><b>SIMON<span class="hc-hc">HC</span></b><span class="hc-zh">{E(PARENT.get("zh_name", ""))}</span><span class="hc-tag">{E(PARENT["tagline"])}</span></a>
<a class="hc-back" href="{bh(PARENT["hub_url"])}">← 回 SIMON HC 品牌中心</a>
<div class="hc-act"><details class="hc-mega"><summary>探索品牌{ic("chevron-down")}</summary><div class="hc-panel" role="group" aria-label="SIMON HC 旗下品牌">{cols}<div class="hc-col hc-more"><a class="hc-hub" href="{bh(PARENT["hub_url"])}">所有品牌與創辦人介紹 →</a></div></div></details>
<a class="hc-l" href="{bh(PARENT["founder_url"])}">關於 Simon</a><a class="hc-l hc-fb" href="{E(SOCIAL["facebook"])}" target="_blank" rel="me noopener">Facebook</a><a class="hc-l hc-hubl" href="{bh(PARENT["hub_url"])}">品牌中心</a></div>
</div></div>'''

NAV = [('', '首頁', 'home'), ('map/', '互動地圖', 'map'), ('statistics/', '統計中心', 'bar-chart-3'), ('city/', '縣市資料', 'building-2'), ('events/', '事件資料庫', 'database'),
       ('disclosures/', '交易揭露', 'receipt'), ('legal/', '司法研究', 'gavel'), ('guide/', '購屋查證', 'book-open')]
MORE = [('checklist/', '免費查證清單', 'clipboard-check'), ('research/', '研究報告', 'file-text'), ('methodology/', '資料來源及方法', 'shield-check'), ('updates/', '更新紀錄', 'refresh-cw'),
        ('report/', '資料更正及通報', 'message-square-warning'), ('policy/', '編輯與資料政策', 'shield-check'), ('about/', '關於品牌', 'info')]

def footer(path):
    rel_b = [b for b in LIVE if b['brand_id'] != 'risk-map']
    social = [('Facebook', SOCIAL.get('facebook')), ('YouTube', SOCIAL.get('youtube')), ('Instagram', SOCIAL.get('instagram')), ('LINE 官方帳號', SOCIAL.get('line'))]
    return f'''<footer class="ftr v4"><div class="wrap">
<div><p class="fb" style="margin:0">{LOGO}{B.BRAND}</p><p style="margin:8px 0">{B.BRAND_EN}<br><span class="sig">{SIGN_BY}</span>｜母品牌 <a href="{bh(PARENT["hub_url"])}">{E(B.PARENT_BRAND)}</a>・Simon HC Asset 資產研究體系</p>
<p style="margin:0 0 6px">{B.SLOGAN}品牌精神：{E(PARENT["spirit"])}</p><p style="margin:0;font-size:13px">{B.MISSION}</p></div>
<div><h2>查詢與研究</h2><ul>{''.join(f'<li><a href="{rel(path, p)}">{t}</a></li>' for p, t, _ in NAV[1:])}</ul></div>
<div><h2>方法與政策</h2><ul>{''.join(f'<li><a href="{rel(path, p)}">{t}</a></li>' for p, t, _ in MORE)}</ul></div>
<div><h2>SIMON HC 相關品牌</h2><ul>{''.join(f'<li><a href="{bh(b["canonical_url"])}">{E(b["brand_name"])}</a></li>' for b in rel_b)}<li><a href="{bh(PARENT["hub_url"])}">品牌中心</a></li></ul></div>
<div><h2>創辦人與聯絡</h2><ul><li><a href="{bh(PARENT["founder_url"])}">創辦人 Simon</a></li>{''.join(f'<li><a href="{E(u)}" target="_blank" rel="me noopener">{n}</a></li>' for n, u in social if u)}<li><a href="mailto:{E(SOCIAL["email"])}">Email 聯絡</a></li></ul></div>
<p class="fine">資料版本 {VERSION}，資料整理至 {DATA_AS_OF}{"" if PRODUCTION else "（V4 預覽版，正式站仍為 V3）"}。本站資料來自政府公開資料、新聞查證與司法院公開裁判，每筆皆附來源；不公開當事人身分。實價登錄備註的紀錄依政府公開的門牌顯示，其他來源最細到路段。查無紀錄不代表該房屋或區域從未發生事故；收錄紀錄也不等於法律上認定的凶宅。本站資訊僅供參考，不構成法律意見。消防署資料依「政府資料開放授權條款第 1 版」使用。</p>
</div></footer>'''

def layout_v4(path, title, desc, body, crumbs=None, scripts=(), noindex=False, jsonld=None, active=None, head_extra='', main_cls='', full=False, extra_js=''):
    canon = B.BASE_URL + path
    active = active if active is not None else path
    nav = ''.join(f'<a href="{rel(path, p)}"{" aria-current=page" if p == active else ""}>{t}</a>' for p, t, _ in NAV)
    drawer = ''.join(f'<a href="{rel(path, p)}">{ic(i)}{t}</a>' for p, t, i in NAV + MORE) + f'<a href="{bh(PARENT["hub_url"])}">{ic("layout-grid")}SIMON HC 品牌中心</a>'
    bnav = ''.join(f'<a href="{rel(path, p)}"{" aria-current=page" if p == active else ""}>{ic(i)}<span>{t}</span></a>' for p, t, i in B.BNAV)
    cr = ''; ld = list(jsonld or [])
    if crumbs:
        items = [('', '首頁')] + crumbs
        cr = '<nav class="crumbs wrap" aria-label="麵包屑"><ol>' + ''.join(
            f'<li>{"<a href=" + chr(34) + rel(path, p) + chr(34) + ">" + E(t) + "</a>" if i < len(items) - 1 else "<span aria-current=page>" + E(t) + "</span>"}</li>' for i, (p, t) in enumerate(items)) + '</ol></nav>'
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': t, 'item': B.BASE_URL + p} for i, (p, t) in enumerate(items)]})
    full_title = title if B.BRAND in title else f'{title}｜{B.BRAND}'
    sc = ''.join(f'<script src="{B.vsrc(path, s)}" defer></script>' for s in scripts)
    robots = '<meta name="robots" content="noindex,follow">' if (noindex or not PRODUCTION) else ''
    lds = ''.join(f'<script type="application/ld+json">{B.J(x)}</script>' for x in ld)
    return f'''<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{E(full_title)}</title><meta name="description" content="{E(desc)}">{robots}
<link rel="canonical" href="{canon}"><meta property="og:type" content="website"><meta property="og:site_name" content="{E(SIGN)}">
<meta property="og:title" content="{E(full_title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}">
<meta property="og:image" content="{B.BASE_URL}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#F4F7FA" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0B1524" media="(prefers-color-scheme: dark)">
<link rel="icon" href="{rel(path, 'assets/favicon.svg')}?v={av('assets/favicon.svg')}" type="image/svg+xml">
<script>try{{var t=localStorage.getItem('rm-theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}window.RM={{base:'{rel(path, '') if path else './'}',idx:'',v:'{VERSION}'}};</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Noto+Sans+TC:wght@400;500;700;900&display=swap" media="print" onload="this.media='all'">
<link rel="stylesheet" href="{rel(path, 'assets/app.css')}?v={av('assets/app.css')}"><link rel="stylesheet" href="{rel(path, 'assets/v4.css')}?v={av('assets/v4.css')}">{head_extra}{lds}
</head><body{' class="full"' if full else ''}>{B.ICONS}
<a class="skip" href="#main">跳到主要內容</a>
{brand_bar()}
<header class="hdr"><div class="wrap">
<a class="brand" href="{rel(path, '')}" aria-label="{B.BRAND} 首頁"><span class="logo6">{LOGO}</span><span><b>{B.BRAND}</b><small class="sig"><span class="en">{B.BRAND_EN} · </span><em>{SIGN_BY}</em></small></span></a>
<nav class="nav" aria-label="主要導覽">{nav}</nav>
<button class="iconbtn" id="themeBtn" type="button" aria-label="切換深色／淺色模式">{ic('moon')}</button>
<button class="iconbtn menu-btn" id="menuBtn" type="button" aria-label="開啟選單" aria-expanded="false" aria-controls="drawer">{ic('menu')}</button>
</div><nav class="drawer" id="drawer" aria-label="完整選單">{drawer}</nav></header>
{cr}<main id="main" class="{main_cls}">{body}</main>
{footer(path)}
<nav class="bnav" aria-label="快速導覽">{bnav}</nav>
<div class="tip" id="tip" role="tooltip"></div>
<script src="{rel(path, 'assets/app.js')}?v={av('assets/app.js')}" defer></script>{sc}{extra_js}
{'<script src="/visits.js" defer></script>' if PRODUCTION else ''}
</body></html>'''
B.layout = layout_v4

# ---------- 共用小元件 ----------
def sec(inner, cls='blk', sid=''):
    return f'<section class="{cls}"{" id=" + chr(34) + sid + chr(34) if sid else ""}><div class="wrap">{inner}</div></section>'
def head(eyebrow, h2, more=None):
    m = f'<a class="more" href="{more[0]}">{more[1]} {ic("arrow-right", "ic sm")}</a>' if more else ''
    return f'<div class="sec-head"><div><p class="eyebrow">{eyebrow}</p><h2>{h2}</h2></div>{m}</div>'
def kind_of(e): return 'disclosure' if e.get('source_type') == 'registry' else 'incident'
KIND_L = {'official': '事故紀錄（消防署官方紀錄）', 'news': '事故紀錄（新聞查證）', 'official+news': '事故紀錄（官方＋新聞查證）', 'registry': '交易揭露（實價登錄備註）'}
TOPIC_ORDER = [t for t, _ in B.JUD_TOPICS]
HELP = '<div class="note" style="margin-top:12px">如果你或身邊的人正在經歷困難，可以撥打衛福部安心專線 <b>1925</b>（24 小時免付費）、生命線 <b>1995</b> 或張老師 <b>1980</b>。</div>'
def xbrand(path):
    items = [(BID['finance'], '房貸、利率與授信知識', '想了解房貸負擔'), (BID['hsinchu'], '新竹房價、預售與社區行情', '在新竹買房'), (BID['passive-income'], '租金現金流與投資試算', '評估出租或投資')]
    lis = ''.join(f'<li><a href="{bh(b["canonical_url"])}">{E(why)}：{E(b["brand_name"])}（{E(t)}）</a></li>' for b, t, why in items if b['status'] == 'live')
    return f'<aside class="xbrand noprint" aria-label="延伸工具"><p style="margin:0;font-weight:700">延伸工具（依你的需要選擇）</p><p class="mute" style="font-size:13px;margin:4px 0 0">以下是 SIMON HC 旗下的免費知識工具。本站的查詢結果不受任何商業推薦或合作關係影響。</p><ul>{lis}<li><span class="mute" style="font-size:14px;padding:4px 0;display:inline-block">老屋翻新與資產活化：母站建立後串接</span></li></ul></aside>'

# ---------- 縣市卡（住宅事件與交易揭露分開） ----------
def county_cards(path):
    res = collections.Counter(e['city_name'] for e in EVENTS.values() if e['source_type'] != 'registry' and e['view'] == 'residential')
    dis = collections.Counter(e['city_name'] for e in EVENTS.values() if e['source_type'] == 'registry')
    def card(n):
        c = B.CNAME[n]; feats = [f for f in B.GC['features'] if f['properties']['name'] == n]
        svg = B.outline_svg(feats, 84, 'fill:var(--c2);stroke:var(--teal);stroke-width:1.2')
        return f'<a class="ccard" href="{rel(path, "city/" + c["slug"] + "/")}">{svg}<span><b>{n}</b><small><em class="num">{B.CBY[n]["total"]:,}</em> 筆已收錄<span><i>住宅事件 <em class="num">{res.get(n, 0)}</em></i><i>交易揭露 <em class="num">{dis.get(n, 0)}</em></i><i>{sum(1 for t in c["towns"] if B.TBY[t]["total"])}/{len(c["towns"])} 區有紀錄</i></span></small></span></a>'
    return '<div class="ccards six">' + ''.join(card(n) for n in B.ORDER[:6]) + '</div><div class="ccards">' + ''.join(card(n) for n in B.ORDER[6:]) + '</div>'
B.county_cards = county_cards

# ---------- 首頁 ----------
def kpi_band():
    """真實資料 KPI：全部從資料檔計算；每個數字標示單位，事故、交易揭露、司法裁判分開計算。"""
    items = [
        (K['records'], '筆', '全部已收錄紀錄', f'事故紀錄 {fmt(K["incidents"])} 件＋實價登錄揭露 {fmt(K["registry_units"])} 戶', '可相加'),
        (VIEW_INC.get('residential', 0), '件', '已確認住宅事件', '事故紀錄中，來源明確記載發生在住宅內', '事故紀錄的子集合'),
        (K['registry_units'], '戶', '實價登錄揭露', f'{fmt(K["registry_transactions"])} 筆交易；申報人填寫，非政府認證', '單位：戶別'),
        (VIEW_INC.get('unknown_use', 0), '件', '建物用途不明', '來源沒有記載建物用途（多為消防署火災資料），不一定是住宅', '事故紀錄的子集合'),
        (K['judicial_cases'], '件', '司法研究裁判', '公開裁判書研究初稿；裁判不是事故，不與事故相加', '另計'),
        (DATA_AS_OF, '', '最近資料更新', f'資料版本 {VERSION}', ''),
    ]
    h = ''.join(f'<div class="k{"" if u else " date"}"><p class="kv"><b class="num">{fmt(v)}</b>{"<em>" + u + "</em>" if u else ""}</p><span>{t}</span><small>{s}</small>{"<i class=rel>" + r + "</i>" if r else ""}</div>' for v, u, t, s, r in items)
    note = '<div class="kpinote"><p>統計單位與重疊：「全部已收錄紀錄」＝事故紀錄＋實價登錄揭露（兩種單位不同，加總不等於事故數，更不等於凶宅數）；「已確認住宅事件」與「建物用途不明」都是事故紀錄的子集合，不能再相加；司法研究案件另計。這些都是本站「已收錄」的數量，不是全台實際發生數。</p></div>'
    return f'<section class="kpiband" aria-label="資料庫現況"><div class="wrap">{h}</div>{note}</section>'

def year_bars_v4(path=''):
    years = V4['incident_by_year']; unk = V4['disclosure_year_unknown'] + V4['incident_year_unknown']
    mx = max([y['count'] for y in years] + [unk, 1])
    rows = []
    for y in years:
        part = y['scope'] != 'official_complete'
        rows.append(f'<div class="bar"><span>{y["year"]}{"*" if part else ""}</span><i class="{"partial" if part else ""}" style="width:{y["count"] / mx * 100:.1f}%"></i><b>{y["count"]}</b></div>')
    rows.append(f'<div class="bar"><span>年份未知</span><i class="unk" style="width:{unk / mx * 100:.1f}%"></i><b>{unk}</b></div>')
    return ('<div class="bars">' + ''.join(rows) + '</div><p class="legend" style="margin-top:8px"><span><i style="background:var(--c4)"></i>消防署完整年度（2013–2024）</span>'
            '<span><i style="background:repeating-linear-gradient(135deg,var(--c3) 0 4px,var(--c1) 4px 8px)"></i>* 不完整年度</span><span><i style="background:repeating-linear-gradient(135deg,var(--warn) 0 4px,rgba(217,119,6,.35) 4px 8px)"></i>事故年份未知</span></p>'
            f'<p class="mute" style="font-size:13px;margin:6px 0 0">「事故年份未知」{unk} 筆是實價登錄揭露：只有交易日期，沒有事故發生日期，所以不放進任何事故年份（交易年份另見<a href="{rel(path, "disclosures/")}">交易揭露專區</a>）。各年份加總 {sum(y["count"] for y in years):,}＋年份未知 {unk}＝全部 {K["records"]:,} 筆。</p>')

def year_cols(path=''):
    """首頁用的事故年份直條圖：2009 年以前件數很少，合併成一欄；不完整年度用斜線；實價登錄沒有事故年份，另以文字說明。"""
    years = V4['incident_by_year']; unk = V4['disclosure_year_unknown'] + V4['incident_year_unknown']
    early = [y for y in years if y['year'] < 2010]
    cols = ([('≤09', f'{min(y["year"] for y in early)}–2009 年（僅新聞）', sum(y['count'] for y in early), False)] if early else []) + \
           [(str(y['year'])[2:], f'{y["year"]} 年' + ('' if y['scope'] == 'official_complete' else '（不完整年度）'), y['count'], y['scope'] == 'official_complete') for y in years if y['year'] >= 2010]
    mx = max(c for _, _, c, _ in cols)
    bars = ''.join(f'<span class="{"" if full else "pt"}" title="{t} {c} 筆"><b>{c}</b><i style="--h:{c / mx * 100:.1f}%"></i><em>{lb}</em></span>' for lb, t, c, full in cols)
    return (f'<div class="cols ycols" style="--n:{len(cols)}" role="img" aria-label="依事故發生年份：{"、".join(f"{t} {c} 筆" for _, t, c, _ in cols)}">{bars}</div>'
            '<p class="legend" style="margin-top:10px"><span><i style="background:var(--c4)"></i>消防署完整年度（2013–2024）</span><span><i style="background:repeating-linear-gradient(135deg,var(--c3) 0 4px,var(--c1) 4px 8px)"></i>不完整年度（僅新聞或只有重大公告）</span></p>'
            f'<p class="pn">「事故年份未知」{unk} 筆是實價登錄揭露：只有交易日期，沒有事故發生日期，所以不放進任何事故年份（交易年份另見<a href="{rel(path, "disclosures/")}">交易揭露專區</a>）。各年份加總 {sum(y["count"] for y in years):,}＋年份未知 {unk}＝全部 {K["records"]:,} 筆。</p>')

def recent_verified(n=7):
    pool = [e for e in EVENTS.values() if e['source_type'] != 'registry' and e['location_precision'] in ('road', 'landmark') and e['verification_level'] in ('A', 'B')]
    pool.sort(key=lambda e: (e['last_verified_at'] or '', e['event_date'] or ''), reverse=True)
    return pool[:n]

# 22 縣市快速查詢的分區（國發會區域劃分；宜蘭列北部，澎湖、金門、連江列離島）
REGIONS = [('北部', ['台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '宜蘭縣']), ('中部', ['苗栗縣', '台中市', '彰化縣', '南投縣', '雲林縣']),
           ('南部', ['嘉義市', '嘉義縣', '台南市', '高雄市', '屏東縣']), ('東部', ['花蓮縣', '台東縣']), ('離島', ['澎湖縣', '金門縣', '連江縣'])]
assert sorted(n for _, ns in REGIONS for n in ns) == sorted(B.ORDER), '分區必須剛好涵蓋 22 縣市'
HOME_BOUNDS = [[119.3, 21.85], [122.05, 25.35]]   # 首頁地圖：台灣本島＋澎湖（金門、連江另以連結呈現）

def s6(sid, inner, tone=''):
    return f'<section class="s6{" " + tone if tone else ""}" id="{sid}"><div class="wrap">{inner}</div></section>'
def h6(eyebrow, title, desc=None, more=None):
    m = f'<a class="more" href="{more[0]}">{more[1]} {ic("arrow-right", "ic sm")}</a>' if more else ''
    return f'<div class="s6h"><div><p class="eyebrow">{eyebrow}</p><h2>{title}</h2>{"<p class=d>" + desc + "</p>" if desc else ""}</div>{m}</div>'
def trunc(s, n): return s if len(s) <= n else s[:n].rstrip('，、；。 ') + '…'
def page_exists(route):
    """母站頁面是否真的存在（src/pages 下的 Astro 頁）；不存在就不放連結。"""
    p = REPO / 'src/pages' / route.strip('/')
    return route == '/' or p.with_suffix('.astro').exists() or (p / 'index.astro').exists()

def tools_cards(path):
    """SimonHC Asset 相關知識工具：只放 brand-registry 中 status=live 的品牌，以及母站實際存在的工具頁。"""
    divname = {d['id']: d['name'] for d in DIVS}
    out = []
    def add(div, title, desc, href, go):
        out.append(f'<a href="{href}"><span class="dv">{E(div)}</span><h3>{E(title)}</h3><p>{E(desc)}</p><span class="go">{go} →</span></a>')
    hs = BID.get('hsinchu')
    if hs and hs['status'] == 'live':
        add(divname.get(hs['category'], ''), hs['brand_name'], '新竹房價、實價登錄、房市新聞與重大建設，免費公開。', bh(hs['canonical_url']), '看新竹房市')
        if page_exists('/presale/'): add(f'{hs["brand_name"]}・行情工具', '新竹預售屋建案與實價登錄', '預售建案一覽、銷售期間與實價登錄每坪單價。', '/presale/', '查預售實價登錄')
        if page_exists('/tools/'): add(f'{hs["brand_name"]}・試算工具', '免費買房試算工具', '收入負擔能力、買房總費用、房貸月付金、買房或租房比較。', '/tools/', '開始試算')
    for bid, desc, go in (('passive-income', '租金現金流、出租投資與被動收入研究，收入與風險一起看。', '看被動收入研究'), ('finance', '房貸、利率、信貸與質押等融資知識，附官方利率。', '看融資知識')):
        b = BID.get(bid)
        if b and b['status'] == 'live': add(divname.get(b['category'], ''), b['brand_name'], desc, bh(b['canonical_url']), go)
    add('SIMON HC', 'SIMON HC 品牌中心', f'{PARENT["brand_name"]} 旗下所有品牌、創辦人介紹與研究原則。', bh(PARENT['hub_url']), '前往品牌中心')
    return '<div class="tools6">' + ''.join(out) + '</div>'

def home_map(path):
    """首頁台灣地圖：靜態分色 SVG（首屏與無 JavaScript 時使用）＋資料（給 home-map.js 換成 MapLibre）。件數與分級都由資料檔計算。"""
    main_feats = [f for f in B.GC['features'] if f['properties']['name'] not in ('金門縣', '連江縣')]
    ccounts = {B.CNAME[c['name']]['code']: c['total'] for c in B.AGG['by_city']}
    svg, br = B.choropleth(main_feats, ccounts, 'code', lambda f: f['properties']['name'], href=lambda f: rel(path, 'map/') + '?city=' + B.CNAME[f['properties']['name']]['slug'], w=380)
    reg = collections.Counter(e['city_name'] for e in EVENTS.values() if e['source_type'] == 'registry')
    data = {'br': br, 'bounds': HOME_BOUNDS, 'c': {B.CNAME[n]['code']: [B.CBY[n]['total'], B.CBY[n]['total'] - reg.get(n, 0), reg.get(n, 0), B.CNAME[n]['slug'], n] for n in B.ORDER}}
    isl = '・'.join(f'<a href="{rel(path, "map/")}?city={B.CNAME[n]["slug"]}">{n} {B.CBY[n]["total"]:,} 筆</a>' for n in ('金門縣', '連江縣'))
    return f'''<div class="hmap6" id="homeMap">
 <div class="mt"><div><b>全台已收錄紀錄分布</b><small>縣市分色・依真實件數・<span class="nw">{DATA_AS_OF}</span></small></div><a href="{rel(path, 'map/')}">開啟完整地圖 {ic('arrow-right', 'ic sm')}</a></div>
 <div class="hmap-canvas" id="hmapCanvas"><div class="hmap-svg">{svg}</div><p class="hmap-badge"><span class="bl"><b class="num">{K["records"]:,}</b>筆已收錄紀錄</span><small>{T["districts_with_events"]}／{T["districts"]} 個鄉鎮市區有紀錄・滑鼠移到縣市看件數</small></p></div>
 <div class="mf">{B.legend_html(br)}<p>點選縣市可在完整地圖中查看。離島：{isl}。件數多半反映人口與建物密度，不代表危險程度；地圖不標示事故位置。</p><p id="hmapNote" aria-live="polite"></p></div>
 <script type="application/json" id="hmapData">{B.J(data)}</script>
</div>'''

def build_home():
    path = ''
    ev = lambda e: rel(path, 'event/' + e['event_id'] + '/')
    recent = recent_verified(); lead = recent[0]
    inc = [e for e in EVENTS.values() if e['source_type'] != 'registry']
    res_types = collections.Counter(e['event_type'] for e in inc if e['view'] == 'residential')
    rmx = max(res_types.values())
    vi = [VIEW_INC.get(k, 0) for k in ('residential', 'unknown_use', 'non_residential')]; vt = sum(vi) or 1
    res_city = collections.Counter(e['city_name'] for e in inc if e['view'] == 'residential')
    dis_city = collections.Counter(e['city_name'] for e in EVENTS.values() if e['source_type'] == 'registry')
    ty = V4['disclosure_by_trade_year']; tmx = max(ty.values())
    WD = V4['disclosure_by_wording']
    jc = sorted(JUD['cases'], key=lambda c: c['date'], reverse=True)
    jtop = collections.Counter(t for c in jc for t in c['topics']).most_common(4)
    top_c = sorted(B.AGG['by_city'], key=lambda c: -c['total'])[:10]; cmx = top_c[0]['total']
    bs = B.AGG['by_source']
    sig_case = lambda c: f'<li><a href="{rel(path, "legal/" + c["id"] + "/")}"><span class="jm">{E(c["court"])}・{E(c["date"])}・{E(c["level"])}</span><b>{E(c["case_no"])}</b><span class="ji">{E(trunc(c["issue"], 62))}</span></a></li>'
    quick = ''.join(f'<a href="{rel(path, "city/" + B.CNAME[n]["slug"] + "/")}">{n}</a>' for n in ('台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '新竹市', '新竹縣'))
    hero = f'''<section class="v6hero"><div class="wrap">
 <div class="hl">
  <p class="kicker"><i></i>{B.BRAND}<span>{B.BRAND_EN}</span></p>
  <h1><span>買房之前，</span><span>先查歷史。</span></h1>
  <p class="sub">整合全台房產歷史事件、交易揭露、司法實證與公開資料，讓每一次房產交易都有證據可循。</p>
  <div class="search6" id="heroSearch"><form action="{rel(path, 'events/')}" method="get" role="search">
   <label class="visually-hidden" for="hq">輸入縣市、行政區或道路名稱</label>{ic('search', 'ic si')}
   <input id="hq" name="q" type="search" placeholder="輸入縣市、行政區或道路名稱" autocomplete="off" aria-autocomplete="list" aria-controls="hsugg">
   <button type="submit">免費查詢房產歷史</button></form>
   <div class="sugg" id="hsugg" role="listbox" hidden></div></div>
  <div class="cta"><a class="btn sec lg" href="{rel(path, 'map/')}">{ic('map', 'ic sm')}探索全台地圖</a><span class="free">查詢免費・不需註冊・不需留下 Email</span></div>
  <div class="quick" aria-label="熱門縣市">熱門縣市{quick}</div>
  <p class="hstat"><span><i></i>資料整理至 {DATA_AS_OF}</span><span>資料版本 {VERSION}</span></p>
 </div>
 {home_map(path)}
</div></section>'''
    # 1. 住宅事件查詢
    s_inc = s6('s-incident', f'''<div class="split">
 <div class="txt"><p class="eyebrow">住宅事件查詢</p><h2>先查已確認發生在住宅內的事故</h2>
  <p>來源明確記載發生在住宅、租屋處或店面兼住家內的致死火災、一氧化碳中毒、瓦斯氣爆、刑事命案與自殺相關事件，共 <b class="num">{fmt(VIEW_INC.get("residential", 0))}</b> 件。查詢時預設排在最前面。</p>
  <p class="fine">另有 {fmt(VIEW_INC.get("unknown_use", 0))} 件事故的來源沒有記載建物用途（多為消防署 2013–2024 火災資料），不一定是住宅；{fmt(VIEW_INC.get("non_residential", 0))} 件發生在非住宅、公共空間或戶外。</p>
  <div class="acts"><a class="btn pri lg" href="{rel(path, 'events/')}?view=residential">{ic('search', 'ic sm')}查詢住宅事件</a><a class="btn sec lg" href="{rel(path, 'events/')}">全部事故紀錄</a></div></div>
 <div class="panel6"><h3>事故紀錄的住宅關聯性<small>單位：件</small></h3>
  <div class="comp"><div class="bar6" role="img" aria-label="已確認住宅 {vi[0]} 件、建物用途不明 {vi[1]} 件、非住宅 {vi[2]} 件"><span class="k1" style="width:{vi[0] / vt * 100:.1f}%"></span><span class="k2" style="width:{vi[1] / vt * 100:.1f}%"></span><span class="k3" style="width:{vi[2] / vt * 100:.1f}%"></span></div>
  <ul><li><i class="k1"></i>已確認住宅 <b>{fmt(vi[0])}</b></li><li><i class="k2"></i>建物用途不明 <b>{fmt(vi[1])}</b></li><li><i class="k3"></i>非住宅／公共空間／戶外 <b>{fmt(vi[2])}</b></li></ul></div>
  <h3>已確認住宅事件・依類型<small>點選可直接查詢</small></h3>
  <div class="hbars">{''.join(f'<a class="hbar" href="{rel(path, "events/")}?view=residential&amp;type={k}"><span>{B.TYPE_L[k]}</span><i style="--w:{v / rmx * 100:.1f}%"></i><b>{v}</b></a>' for k, v in res_types.most_common())}</div>
  <p class="pn">收錄數不是全台實際發生數，也不是凶宅數；件數多半反映人口與建物密度。</p></div>
</div>''')
    # 2. 實價登錄交易揭露
    s_dis = s6('s-disclosure', f'''<div class="split">
 <div class="txt"><p class="eyebrow">實價登錄交易揭露</p><h2>交易備註裡寫明的非自然死亡</h2>
  <p>內政部實價登錄公開資料（2012 年第 3 季起）中，備註欄揭露曾發生非自然死亡的交易，逐筆人工判讀後收錄；同一戶別多次交易只算一筆。</p>
  <div class="kpair"><div><b class="num">{fmt(K["registry_transactions"])}</b><span>筆交易</span></div><div><b class="num">{fmt(K["registry_units"])}</b><span>個戶別</span></div><div><b class="num">{fmt(WD.get("D", 0))}</b><span>筆記載標的本身曾發生</span></div></div>
  <div class="tri3"><div><b>申報人填寫的備註</b><span>本專區收錄的是這一層</span></div><div><b>不是官方確認的事實</b><span>主管機關沒有逐筆查證備註內容</span></div><div><b>不是法律上的凶宅認定</b><span>要看契約與法院判斷</span></div></div>
  <div class="acts"><a class="btn pri lg" href="{rel(path, 'disclosures/')}">{ic('receipt', 'ic sm')}進入交易揭露專區</a><a class="btn sec lg" href="{rel(path, 'events/')}?src=registry">查詢揭露紀錄</a></div></div>
 <div class="panel6"><h3>揭露交易的交易年份<small>單位：筆；不是事故年份</small></h3>
  <div class="cols" style="--n:{len(ty)}" role="img" aria-label="交易年份分布：{'、'.join(f'{y} 年 {v} 筆' for y, v in ty.items())}">{''.join(f'<span title="{y} 年 {v} 筆"><b>{v}</b><i style="--h:{v / tmx * 100:.1f}%"></i><em>{y[2:]}</em></span>' for y, v in ty.items())}</div>
  <p class="pn">事故日期多半沒有記載，所以全站年度統計把這些紀錄列為「事故年份未知」。2012 年只有第 3、4 季。</p></div>
</div>''', 'alt')
    # 3. 司法實證研究
    s_jud = s6('s-legal', f'''<div class="split">
 <div class="txt"><p class="eyebrow">司法實證研究</p><h2>法院怎麼看凶宅爭議</h2><p><span class="draft">{REVIEW}</span></p>
  <p>第一批 <b class="num">{len(jc)}</b> 件公開裁判，每件都打開司法院裁判書原文核對；當事人主張、法院認定事實、法律判斷與裁判結果分開記錄。</p>
  <p class="fine">裁判不是事故，同一事故可能有多件裁判，不計入地圖與事故統計；本站不還原裁判書遮蔽的姓名與地址。</p>
  <div class="tags6">{''.join(f'<span>{E(t)} {n}</span>' for t, n in jtop)}</div>
  <div class="acts"><a class="btn pri lg" href="{rel(path, 'legal/')}">{ic('gavel', 'ic sm')}全部 {len(jc)} 件裁判研究</a></div></div>
 <div><ul class="jlist">{''.join(sig_case(c) for c in jc[:4])}</ul></div>
</div>''')
    # 4. 全台歷年統計
    s_stat = s6('s-stats', h6('全台歷年統計', '年度與縣市分布', '事故依發生年份統計；實價登錄揭露只有交易日期，列為「事故年份未知」。統計中心另有 20 多張可交叉篩選的圖表。', (rel(path, 'statistics/'), '完整統計數據中心')) + f'''<div class="g2s">
 <div class="panel6"><h3>依事故發生年份<small>單位：筆</small></h3>{year_cols(path)}</div>
 <div class="panel6"><h3>已收錄紀錄最多的縣市<small>單位：筆</small></h3><div class="bars">{''.join(f'<div class="bar" style="grid-template-columns:5em minmax(0,1fr) 3.4em"><span><a href="{rel(path, "city/" + B.CNAME[c["name"]]["slug"] + "/")}">{c["name"]}</a></span><i style="width:{c["total"] / cmx * 100:.1f}%"></i><b>{c["total"]}</b></div>' for c in top_c)}</div>
 <p class="pn">含事故紀錄與交易揭露。本站不提供危險排行、社區安全分數或凶宅折價率。</p></div>
</div>''', 'alt')
    # 5. 22 縣市快速查詢
    def grp(g, names):
        tot = sum(B.CBY[n]['total'] for n in names)
        return f'<div class="rg"><h3>{g}<small>{len(names)} 縣市・{tot:,} 筆</small></h3><ul>' + ''.join(f'<li><a href="{rel(path, "city/" + B.CNAME[n]["slug"] + "/")}"><b>{n}</b><span class="num">{B.CBY[n]["total"]:,}</span><small>住宅事件 {res_city.get(n, 0)}・交易揭露 {dis_city.get(n, 0)}</small></a></li>' for n in names) + '</ul></div>'
    s_city = s6('s-cities', h6('22 縣市快速查詢', '依地區找縣市', '北部、中部、南部、東部與離島；每個縣市頁都有鄉鎮市區分布、歷年件數與資料限制。數字為已收錄紀錄（筆）。', (rel(path, 'city/'), '所有縣市頁')) + '<div class="regions">' + ''.join(grp(g, ns) for g, ns in REGIONS) + '</div>')
    # 6. 最新完成查證的紀錄
    s_recent = s6('s-recent', h6('最新完成查證的紀錄', '最近查證的事件', '依最後查證日期排序；只列出官方紀錄或兩家以上獨立來源（A、B 級）且可定位到路段的事故。', (rel(path, 'events/'), '事件資料庫')) + f'''<div class="feat"><div class="lead"><article class="ev"><div class="meta"><span class="badge lv{lead['verification_level']}">{B.LV_L[lead['verification_level']]}</span><span>{B.TYPE_L[lead['event_type']]}</span><span>{ic('calendar', 'ic sm')} {E(lead['event_date'] or '日期不明')}</span><span>查證 {E(lead['last_verified_at'])}</span></div><div class="loc">{E(lead['public_location_label'])}</div><p>{E(lead['public_summary'])}</p><div class="act"><a class="btn sm" href="{ev(lead)}">{ic('list', 'ic sm')}證據卡與來源（{len(lead['sources'])}）</a></div></article></div>
<div class="flist">{''.join(f'<a href="{ev(e)}"><time>{E(e["last_verified_at"])}</time><span><b>{E(e["public_location_label"])}</b><small>{B.TYPE_L[e["event_type"]]}・事件日期 {E(e["event_date"] or "不明")}・來源 {len(e["sources"])}</small></span></a>' for e in recent[1:])}</div></div>''', 'alt')
    # 7. 購屋及租屋查證指南
    s_guide = s6('s-guide', f'''<div class="split">
 <div class="txt"><p class="eyebrow">購屋及租屋查證指南</p><h2>買屋、租屋前的四個步驟</h2>
  <ol class="steps"><li>在本站用<b>路名</b>與<b>鄉鎮市區</b>查詢，年份選全部；查到紀錄不代表那一戶，查不到也不代表沒有發生。</li><li>請屋主在<b>建物現況確認書</b>書面勾選是否曾發生非自然死亡。</li><li>向管理員、管委會或里長詢問社區過去狀況。</li><li>比對實價登錄，同社區明顯偏低的成交要追問原因。</li></ol></div>
 <div><div class="gcard"><p class="eyebrow" style="margin:0 0 6px">免費資源</p><h3 style="margin:0 0 8px;font-size:20px">《SimonHC 買房前房屋歷史查證清單》</h3><p style="margin:0 0 16px">八個步驟：歷史事件查詢、建物現況確認書、住宅與公共區域、要問屋主與房仲的問題、實價登錄比對、瑕疵查證、文件保存與專業諮詢。可直接閱讀或下載 PDF，不需要留下 Email。</p>
  <div style="display:flex;flex-wrap:wrap;gap:8px"><a class="btn pri" href="{rel(path, 'checklist/')}">{ic('clipboard-check', 'ic sm')}免費閱讀清單</a><a class="btn" href="{rel(path, 'assets/simonhc-house-history-checklist.pdf')}" download>{ic('download', 'ic sm')}下載 PDF</a><a class="btn" href="{rel(path, 'guide/')}">{ic('book-open', 'ic sm')}完整查證指南</a></div></div>
  <ul class="alist">{''.join(f'<li><a href="{rel(path, "guide/" + s_ + "/")}"><span>{E(t)}</span>{ic("arrow-right", "ic sm")}</a></li>' for s_, t, _ in ARTICLES)}</ul></div>
</div>''', 'navy')
    # 8. 資料研究方法與來源
    s_method = s6('s-method', h6('資料研究方法與來源', '每一筆都有來源，也都有限制', '事故紀錄、實價登錄揭露、司法裁判是三種不同的資料，分開統計；每筆紀錄有七個證據維度，不是 AI 評分。', (rel(path, 'methodology/'), '資料來源及方法')) + f'''<div class="src6">
 <div><span class="badge lvA">官方</span><b class="num">{fmt(bs.get("official", 0) + bs.get("official+news", 0))}</b><h3>內政部消防署官方紀錄</h3><p>火災事件資料 2013–2024 完整年度與災情公告；其中 {fmt(bs.get("official+news", 0))} 筆另有新聞佐證、已合併。</p></div>
 <div><span class="badge lvB">新聞</span><b class="num">{fmt(bs.get("news", 0))}</b><h3>新聞逐案查證</h3><p>兩家以上獨立媒體為 B 級；只有單一來源為 C 級並註明，不開放搜尋引擎索引。</p></div>
 <div><span class="badge">實價登錄</span><b class="num">{fmt(bs.get("registry", 0))}</b><h3>實價登錄備註揭露（戶）</h3><p>內政部實價登錄公開資料，{fmt(K["registry_transactions"])} 筆交易；申報人填寫，非政府認證。</p></div>
 <div><span class="badge">司法</span><b class="num">{fmt(K["judicial_cases"])}</b><h3>司法院公開裁判（件）</h3><p>研究初稿、另計；未經審核的裁判不會加入地圖或事故統計。</p></div>
</div>
<p class="lv6"><span><span class="badge lvA">A</span>官方紀錄 {fmt(T["A"])} 筆</span><span><span class="badge lvB">B</span>多方查證 {fmt(T["B"])} 筆</span><span><span class="badge lvC">C</span>單一來源 {fmt(T["C"])} 筆</span><span>合計 {fmt(K["records"])} 筆＝官方 {fmt(bs.get("official", 0))}＋官方與新聞 {fmt(bs.get("official+news", 0))}＋新聞 {fmt(bs.get("news", 0))}＋實價登錄 {fmt(bs.get("registry", 0))}</span></p>
<div class="links6"><a class="btn sm" href="{rel(path, 'methodology/')}">{ic('shield-check', 'ic sm')}查證等級與統計口徑</a><a class="btn sm" href="{rel(path, 'research/')}">{ic('file-text', 'ic sm')}研究報告</a><a class="btn sm" href="{rel(path, 'updates/')}">{ic('refresh-cw', 'ic sm')}更新與更正紀錄</a><a class="btn sm" href="{rel(path, 'policy/')}">編輯與資料政策</a><a class="btn sm" href="{rel(path, 'report/')}">{ic('message-square-warning', 'ic sm')}回報錯誤或申請下架</a></div>''')
    # 9. SimonHC Asset 相關知識工具（只放母站實際存在的頁面）
    s_tools = s6('s-tools', h6('SimonHC Asset', '查完歷史，再看行情與財務', '以下是 SIMON HC 旗下實際上線的免費知識工具。本站的收錄與判斷不受任何導流或合作關係影響。', (bh(PARENT['hub_url']), '品牌中心')) + tools_cards(path), 'alt')
    # 10. 電子報（只有訂閱入口；不在本站收 Email、不預先勾選）
    s_news = s6('s-newsletter', f'''<div class="nl6"><div><p class="eyebrow">電子報</p><h2>訂閱 SIMON HC 研究週報</h2><p>每週整理凶宅資料更新、房地產與融資研究重點，每則附來源。訂閱在 SIMON HC 母站辦理：主題由你自己勾選、雙重確認、可隨時一鍵退訂。寄信服務正式開通前，送出的訂閱只會先保存，不會寄信。</p>
 <ul><li>查詢本站不需要訂閱</li><li>不預先勾選同意</li><li>不做恐懼式行銷</li></ul></div>
 <div class="acts"><a class="btn pri lg" href="/newsletter/?from=risk-map">{ic('mail', 'ic sm')}前往訂閱頁</a><a class="btn sec lg" href="{E(SOCIAL['facebook'])}" rel="noopener" target="_blank">{ic('external-link', 'ic sm')}追蹤 Facebook</a></div></div>''')
    body = hero + kpi_band() + s_inc + s_dis + s_jud + s_stat + s_city + s_recent + s_guide + s_method + s_tools + s_news
    ld = [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': B.BRAND, 'alternateName': B.BRAND_EN, 'url': B.BASE_URL,
           'potentialAction': {'@type': 'SearchAction', 'target': B.BASE_URL + 'events/?q={q}', 'query-input': 'required name=q'}},
          {'@context': 'https://schema.org', '@type': 'Organization', 'name': B.BRAND, 'alternateName': B.BRAND_EN, 'url': B.BASE_URL, 'slogan': B.SLOGAN, 'description': B.MISSION, 'logo': B.BASE_URL + 'assets/favicon.svg',
           'parentOrganization': {'@type': 'Organization', 'name': B.PARENT_BRAND, 'alternateName': PARENT['brand_name'], 'url': B.MAIN}}]
    lib, mcss = B.vsrc(path, 'assets/vendor/maplibre-gl.js'), B.vsrc(path, 'assets/vendor/maplibre-gl.css')
    B.page(path, B.layout(path, B.SEO_TITLE, B.SEO_DESC, body, scripts=['assets/home.js', 'assets/gis.js'], jsonld=ld,
           extra_js=f'<script src="{B.vsrc(path, "assets/home-map.js")}" defer data-lib="{lib}" data-css="{mcss}"></script>'))

# ---------- 事件證據卡 ----------
def fact_classes(e):
    ev = e['evidence']; cav = e.get('caveat') or ''
    confirmed = []
    if ev['fact']['value'] == 'confirmed': confirmed.append('死亡或揭露事實有來源記載')
    if e['location_precision'] in ('road', 'landmark', 'address'): confirmed.append('位置到' + B.PREC_L[e['location_precision']])
    if e['date_precision'] == 'day': confirmed.append('日期到日')
    prelim = [s.strip() for s in re.split(r'[。；]', cav) if re.search(r'初判|初步|待查|調查|尚未|待相驗|偵查|起訴|涉嫌', s)][:3]
    claims = []
    if e['source_type'] == 'registry': claims.append('備註由申報人填寫，主管機關沒有逐筆查證')
    if re.search(r'異議|主張|提告', cav): claims.append('家屬或當事人另有主張（見資料限制）')
    unknown = [n for k, n in B.DIM_L if ev[k]['value'] == 'unknown']
    cell = lambda t, xs: f'<div><b>{t}</b><span>{E("；".join(xs)) if xs else "—"}</span></div>'
    return '<div class="factcls">' + cell('已確認事實', confirmed) + cell('初步調查', prelim) + cell('當事人主張', claims) + cell('未知資訊', unknown) + '</div>'

def build_event_pages():
    n_index = 0
    for eid, e in EVENTS.items():
        path = f'event/{eid}/'; c = B.CNAME[e['city_name']]
        dn = {'day': '', 'month': '（只知道月份）', 'year': '（只知道年份）', 'notice_date': '（公告日，事件日期未載明）', 'transaction_date': '（交易日期；事故發生日期沒有記載）'}.get(e['date_precision'], '')
        reg = e.get('registry') or []
        dims = ''.join(f'<tr><th scope="row">{n}</th><td><span class="ev-val ev-{e["evidence"][k]["value"]}">{B.VAL_L[e["evidence"][k]["value"]]}</span></td><td>{E(e["evidence"][k]["note"])}</td></tr>' for k, n in B.DIM_L)
        srcs = ''.join(f'<li><span class="tag">{B.SRC_KIND_L.get(s_["kind"], s_["kind"])}</span> <a href="{E(s_["url"])}" target="_blank" rel="noopener nofollow">{E(s_["publisher"])}｜{E(s_["title"])}</a>{(" <small>" + E(s_["date"]) + "</small>") if s_.get("date") else ""}</li>' for s_ in e['sources'])
        merged = f'<p class="mute" style="font-size:13px">本筆由官方紀錄與新聞查證紀錄合併而成（原始識別碼：{E("、".join(e["merged_from"]))}），只計算一次。</p>' if e.get('merged_from') else ''
        cav = f'<div class="note"><b>資料限制：</b>{E(e["caveat"])}</div>' if e.get('caveat') else ''
        cm = e.get('community')
        community = f'<div><dt>社區名稱</dt><dd>{E(cm["name"])}<small>依據：{E(cm["basis"])}</small></dd></div>' if cm else ''
        indep = e['evidence']['independence']
        corr = CORR.get(eid, [])
        corr_h = ('<h2>更正紀錄</h2><ul>' + ''.join(f'<li><b>{E(x["date"])}</b>：{E(x["action"])}（{E(x["reason"])}）</li>' for x in corr) + '</ul>') if corr else '<p class="mute" style="font-size:14px">更正紀錄：本筆目前沒有公開更正。</p>'
        relh = ''
        if e.get('related_ids'):
            fl = lambda x: ('，移轉層次 ' + (x['registry'][0]['floor'] or '未載')) if x.get('registry') else ''
            relh = '<h2>相關紀錄</h2><ul>' + ''.join(f'<li><a href="{rel(path, "event/" + r + "/")}">{E(EVENTS[r]["public_location_label"])}</a>（{E(EVENTS[r]["event_date"] or "")}{E(fl(EVENTS[r]))}）</li>' for r in e['related_ids'] if r in EVENTS) + '</ul><p class="mute" style="font-size:13px">相關紀錄只表示位置相同或相近，不代表是同一事故。</p>'
        regtbl = ''
        if reg:
            KL = {'sale': '買賣', 'rent': '租賃'}; WL = {'D': '記載曾發生', 'DC': '記載發生在公設或屋外', 'S': '用語為疑似或不明確'}
            rows_ = ''.join(f'<tr><td class="num" style="white-space:nowrap">{E(x["trade_date"])}</td><td style="white-space:nowrap">{KL[x["kind"]]}</td><td>{E(x["building_type"] or x["target"] or "—")}</td><td>{E(x["floor"] or "—")}／{E(x["total_floors"] or "—")}</td><td class="num" style="white-space:nowrap">{("NT$ " + format(x["price"], ",")) if x.get("price") else "—"}</td><td>{E(x["note"])}<br><small style="color:var(--mute)">{WL[x["wording"]]}｜{E(x["season"])} 季檔｜編號 {E(x["serial"])}</small></td></tr>' for x in reg)
            regtbl = f'''<h2>實價登錄紀錄（{len(reg)} 筆交易）</h2>
<p class="mute" style="font-size:14px">下表照內政部公開的實價登錄資料列出。<b>備註由申報人填寫，是申報內容，不是官方已確認的事實，也不是法律上的凶宅認定。</b>自殺方式的用語不顯示。{"租賃案件的金額是月租金。" if any(x["kind"] == "rent" for x in reg) else ""}</p>
<div class="tbl-wrap"><table class="tbl" style="min-width:680px"><thead><tr><th>交易日期</th><th>類別</th><th>建物型態</th><th>移轉層次／總樓層</th><th>{"金額" if any(x["kind"] == "rent" for x in reg) else "成交總價"}</th><th>備註（節錄原文）</th></tr></thead><tbody>{rows_}</tbody></table></div>{HELP}'''
        elif e['event_type'] == 'suicide':
            regtbl = HELP
        area_q = ('district=' + e['district_code']) if e.get('district_code') else ('city=' + c['slug'])
        body = f'''<section class="blk" style="padding-top:24px"><div class="wrap" style="max-width:900px">
<p class="eyebrow">事件證據卡｜{KIND_L.get(e["source_type"], "")}</p><h1 style="font-size:clamp(24px,3.4vw,36px)">{E(e["public_location_label"])}</h1>
<p class="lede">{E(e["public_summary"])}</p>
<div class="card ecard"><dl class="efacts">
<div><dt>紀錄識別碼</dt><dd><code>{E(eid)}</code><small>網址固定，可引用</small></dd></div>
<div><dt>資料類型</dt><dd>{KIND_L.get(e["source_type"], e["source_type"])}<small>{B.TYPE_L[e["event_type"]]}</small></dd></div>
<div><dt>{"交易日期" if reg else "事件日期"}</dt><dd>{E(e["event_date"] or "不明")}{dn}</dd></div>
<div><dt>公開位置</dt><dd>{E(e["public_location_label"])}<small>精度：{B.PREC_L[e["location_precision"]]}{"（依政府登錄資料原文）" if reg else "（不含門牌、樓層）"}</small></dd></div>{community}
<div><dt>住宅關聯性</dt><dd><span class="tag v-{e["view"]}">{B.VIEW_L[e["view"]]}</span><small>{B.REL_L[e["residential_relevance"]]}；{B.VIEW_D[e["view"]]}</small></dd></div>
<div><dt>來源獨立性</dt><dd>{B.VAL_L[indep["value"]]}<small>{E(indep["note"])}</small></dd></div>
<div><dt>最後查證</dt><dd>{E(e["last_verified_at"])}<small>首次收錄 {E(e["created_at"])}</small></dd></div>
<div><dt>資料版本</dt><dd><code>{VERSION}</code><small>整理至 {DATA_AS_OF}</small></dd></div>
</dl></div>
<h2>事實、調查與主張分開看</h2>{fact_classes(e)}
{regtbl}<h2>證據狀態</h2>
<p class="mute" style="font-size:14px">每個項目依來源實際記載判定，不是 AI 評分。官方來源不代表每個欄位都已查證。</p>
<div class="tbl-wrap"><table class="tbl etbl"><thead><tr><th>項目</th><th>狀態</th><th>依據</th></tr></thead><tbody>{dims}</tbody></table></div>
<h2>原始來源（{len(e["sources"])}）</h2><ul class="esrc">{srcs}</ul>{merged}{cav}{relh}
{corr_h}
<div class="note"><b>法律認定：</b>未經法律認定。收錄紀錄不等於這個地點是法律上的凶宅；是否構成交易上應告知的情形，須依個案與契約判斷。可參考<a href="{rel(path, "legal/")}">司法研究</a>中法院的不同判斷。</div>
<div class="act" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><a class="btn" href="{rel(path, "events/")}?{area_q}">{ic("list", "ic sm")}同區其他紀錄</a><a class="btn" href="{rel(path, "map/")}?{area_q}">{ic("map", "ic sm")}地圖上看</a><a class="btn" href="{B.MAIN}feedback/?from=/risk-map/event/{E(eid)}/&amp;event={E(eid)}">{ic("message-square-warning", "ic sm")}回報錯誤或申請更正</a></div>
{xbrand(path)}
</div></section>'''
        index = e['evidence']['independence']['value'] == 'confirmed' and e['verification_level'] != 'C'
        n_index += index
        title = f'{e["public_location_label"]} {e["event_date"] or ""} {B.TYPE_L[e["event_type"]]}｜事件證據卡'
        B.page(path, B.layout(path, title, f'{e["public_summary"]} 來源 {len(e["sources"])} 個；{B.VIEW_L[e["view"]]}；未經法律認定。'[:150], body,
               crumbs=[('events/', '歷史事件資料庫'), (path, e['public_location_label'])], noindex=not index, active='events/'))
    return n_index

# ---------- 司法實證研究 ----------
def build_legal():
    cases = sorted(JUD['cases'], key=lambda c: c['date'], reverse=True)
    topics = collections.Counter(t for c in cases for t in c['topics'])
    trows = ''.join(f'<tr><th scope="row" style="white-space:nowrap">{t}</th><td>{d}</td><td class="n">{topics.get(t, 0)}</td></tr>' for t, d in B.JUD_TOPICS)
    clist = ''.join(f'''<article class="card jcase"><p class="eyebrow" style="margin:0">{E(c["court"])}・{E(c["date"])}・{E(c["level"])}</p><h3><a href="{rel("legal/", "legal/" + c["id"] + "/")}">{E(c["case_no"])}</a></h3>
<p>{E(c["issue"])}</p><p class="mute" style="font-size:14px"><b>結果：</b>{E(c["result"])}</p><p style="font-size:13px">{''.join(f'<span class="tag">{E(t)}</span> ' for t in c["topics"])}</p></article>''' for c in cases)
    leads = JUD.get('leads') if isinstance(JUD.get('leads'), list) else []
    c = f'''<p class="lede">整理法院如何處理與房屋非自然死亡有關的買賣、租賃爭議。第一批 {len(cases)} 件，每件都打開司法院公開的裁判書原文核對。</p>
<p><span class="draft">{REVIEW}</span></p>
<div class="note"><b>讀之前請注意：</b>裁判數不等於事故數，裁判也不等於事故事實；裁判書裡有些內容只是當事人主張，本站把主張、法院認定的事實、法律判斷與結果分開記錄；個案判斷不能直接套用到其他房屋。本站不還原裁判書遮蔽的姓名與地址，也不把裁判和本站的事件資料比對。</div>
<h2>法院見解並不一致</h2><ul class="prose">
<li><b>死亡結果要不要發生在屋內？</b>最高法院 115 年度台上字第 65 號認為在屋內有求死行為、送醫後才在醫院死亡，仍屬影響交易價格的瑕疵；臺中地院 114 年度重訴字第 307 號則依內政部 97 年函釋，認為死亡結果要發生在專有部分內，原告無法證明而敗訴（兩案事實不同）。</li>
<li><b>公共空間算不算？</b>新竹地院 113 年度訴字第 1340 號認為緊鄰該戶大門、日常必經的梯間，影響可比照專有部分，准予減價。</li>
<li><b>房東能不能向自殺者求償？</b>臺灣高等法院 109 年度上字第 81 號認為交易價值減損屬純粹經濟損失、死者難認有加害故意而駁回；新北地院 112 年度簡上字第 378 號則認定自殺者有間接故意，判遺產管理人賠償。實務仍有分歧。</li>
<li><b>年代久遠、前手不知情</b>：臺灣高等法院 113 年度上易字第 628 號認為事件發生在 23 年前、賣方經法拍取得且無法確認屋內致死，不構成瑕疵。</li></ul>
<h2>裁判研究（{len(cases)}）</h2><div class="grid g2">{clist}</div>
<h2 style="margin-top:32px">研究主題與件數</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>主題</th><th>研究範圍</th><th class="n">已收錄</th></tr></thead><tbody>{trows}</tbody></table></div>
<div class="grid g2" style="align-items:start;margin-top:24px"><div><h2>收錄方法</h2><ul style="padding-left:20px"><li>來源：司法院裁判書查詢系統的公開裁判（每件附原文連結）。</li><li>搜尋關鍵字：凶宅、非自然死亡、物之瑕疵、價值減損等；新聞只用來找到案件，研究欄位以裁判書原文為準。</li><li>每件記錄：法院、字號、日期、審級、爭點、當事人主張、法院認定事實、法律判斷、裁判結果、適用法規、是否確定。</li><li>是否確定：只有裁判書載明「不得上訴」或為第三審時寫「已確定」，其餘寫「未知」。</li></ul></div>
<div><h2>限制與待辦</h2><ul style="padding-left:20px"><li>第一批是人工檢索結果，不是全部裁判；司法院資料開放平台的批次資料尚未介接。</li><li>新聞報導的三件判決（台中房客墜落、新竹租屋處、竹北套房）還找不到原文字號，待人工檢索。</li><li>正式法律內容需由具資格的台灣法律專業人員審查；目前尚未安排審查。</li></ul>
<a class="btn" href="{rel("legal/", "guide/")}">購屋查證知識</a></div></div>'''
    B.simple('legal/', '司法實證研究｜凶宅買賣與租賃爭議裁判研究', f'台灣凶宅相關民事爭議的司法實證研究：{len(cases)} 件公開裁判的爭點、當事人主張、法院認定與判決結果，研究初稿。', '司法實證研究', '司法實證研究', c, '司法實證研究', noindex=not LEGAL_REVIEWED)
    for cs in cases:
        p = f'legal/{cs["id"]}/'
        news = ''.join(f'<li><a href="{E(n[2])}" rel="noopener nofollow" target="_blank">{E(n[0])}｜{E(n[1])}</a> <small>{E(n[3])}</small></li>' for n in cs.get('news') or [])
        dl = ''.join(f'<dt>{k}</dt><dd>{v}</dd>' for k, v in (
            ('法院', E(cs['court'])), ('裁判字號', E(cs['case_no'])), ('裁判日期', E(cs['date'])), ('案件類型、審級', f'{E(cs["case_type"])}・{E(cs["level"])}'), ('是否確定', E(cs['finality'])),
            ('研究主題', '、'.join(E(t) for t in cs['topics'])), ('案件爭點', E(cs['issue'])), ('當事人主張', E(cs['claims'])), ('法院認定事實', E(cs['facts'])),
            ('法院法律判斷', E(cs['reasoning'])), ('裁判結果', E(cs['result'])), ('適用法規', '、'.join(E(x) for x in cs['laws'])),
            ('原始官方來源', f'<a href="{E(cs["source_url"])}" rel="noopener" target="_blank">司法院裁判書原文（PDF）</a>'), ('研究限制', E(cs['limits'])), ('查證日期', E(cs['checked']))))
        body = f'''<section class="blk" style="padding-top:24px"><div class="wrap" style="max-width:900px"><p class="eyebrow">司法實證研究</p>
<h1 style="font-size:clamp(24px,3.4vw,36px)">{E(cs["court"])} {E(cs["case_no"])}</h1><p><span class="draft">{REVIEW}</span></p><p class="lede">{E(cs["issue"])}</p>
<dl class="jfields">{dl}</dl>{"<h2>相關新聞</h2><ul>" + news + "</ul>" if news else ""}
<div class="note" style="margin-top:16px"><b>注意：</b>摘要由本站改寫，不是法律意見；「當事人主張」不是法院認定的事實。本站不還原裁判書遮蔽的姓名、地址，也不把裁判與本站事件資料比對。如需個案判斷，請諮詢律師。</div>
<p style="margin-top:16px"><a class="btn" href="{rel(p, "legal/")}">回司法研究列表</a></p></div></section>'''
        ld = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': f'{cs["court"]} {cs["case_no"]} 裁判研究', 'datePublished': cs['checked'], 'dateModified': cs['checked'],
               'author': {'@type': 'Organization', 'name': B.BRAND}, 'publisher': {'@type': 'Organization', 'name': B.BRAND}, 'citation': cs['source_url'], 'mainEntityOfPage': B.BASE_URL + p}]
        B.page(p, B.layout(p, f'{cs["court"]} {cs["case_no"]}｜凶宅爭議裁判研究', f'{cs["issue"]}'[:150], body, crumbs=[('legal/', '司法實證研究'), (p, cs['case_no'])], jsonld=ld, active='legal/', noindex=not LEGAL_REVIEWED))

# ---------- 實價登錄交易揭露研究專區 ----------
def build_disclosures():
    path = 'disclosures/'
    dis = sorted([e for e in EVENTS.values() if e['source_type'] == 'registry'], key=lambda e: e['event_date'] or '', reverse=True)
    WL = {'D': '標的本身曾發生', 'DC': '公設或屋外', 'S': '疑似或不明確'}
    ty = V4['disclosure_by_trade_year']; mx = max(ty.values())
    bars = ''.join(f'<div class="bar"><span>{y}</span><i style="width:{v / mx * 100:.1f}%"></i><b>{v}</b></div>' for y, v in ty.items())
    city = ''.join(f'<tr><td>{E(k)}</td><td class="n">{v}</td></tr>' for k, v in V4['disclosure_by_city'].items())
    log = V4['registry_merge_log']
    ST = {'pending_review': '同一戶別多筆交易，待人工確認是否同一事故', 'confirmed': '已人工確認', 'split_v4': 'V4 改為分開（不同樓層）'}
    logrows = ''.join(f'<tr><td>{E(g["key"])}</td><td class="n">{len(g["serials"])}</td><td>{E("、".join(g["trade_dates"]))}</td><td>{ST.get(g["status"], g["status"])}</td><td>{E(g["note"])}</td></tr>' for g in log)
    def row(e):
        reg = e['registry']; kinds = '、'.join(sorted({ {'sale': '買賣', 'rent': '租賃'}[x['kind']] for x in reg}))
        w = '、'.join(sorted({WL[x['wording']] for x in reg}))
        relx = ('同戶別 ' + str(len(reg)) + ' 筆交易' if len(reg) > 1 else '') + ('；同門牌其他樓層 ' + str(len(e['related_ids'])) + ' 筆' if e.get('related_ids') else '')
        return f'<tr><td class="num" style="white-space:nowrap">{E(reg[0]["trade_date"])}{"–" + E(reg[-1]["trade_date"]) if len(reg) > 1 else ""}</td><td>{kinds}</td><td>{E(e["city_name"])}{E(e["district_name"] or "")}</td><td><a href="{rel(path, "event/" + e["event_id"] + "/")}">{E(e["public_location_label"])}</a></td><td>{w}</td><td>未載明</td><td>無</td><td>{relx or "—"}</td></tr>'
    c = f'''<p class="lede">實價登錄的「備註」欄有時會揭露房屋曾發生非自然死亡。本專區整理這些揭露，並清楚區分三件不同的事。</p>
<div class="grid g3" style="margin-bottom:16px">
 <div class="card"><h3 style="margin-top:0">申報人填寫的備註</h3><p class="mute" style="margin:0">交易當事人或地政士申報實價登錄時自行填寫。本專區收錄的就是這一層。</p></div>
 <div class="card"><h3 style="margin-top:0">官方已確認的事實</h3><p class="mute" style="margin:0">內政部公開資料，但<b>沒有逐筆查證備註內容</b>。備註不等於政府確認發生過事故。</p></div>
 <div class="card"><h3 style="margin-top:0">法律上的凶宅認定</h3><p class="mute" style="margin:0">要看契約與法院判斷（見<a href="{rel(path, "legal/")}">司法研究</a>）。本站不做法律認定。</p></div></div>
<div class="grid g4" style="margin-bottom:24px">{''.join(f'<div class="card kpi"><b class="num">{fmt(v)}</b><span>{t}</span></div>' for v, t in ((K["registry_transactions"], "筆交易揭露"), (K["registry_units"], "個戶別紀錄"), (V4["disclosure_by_wording"].get("D", 0), "筆記載標的本身曾發生"), (V4["disclosure_by_kind"].get("rent", 0), "筆為租賃案件")))}</div>
<h2>怎麼找出來的</h2><ul class="prose"><li>來源：內政部不動產成交案件實際資訊 OpenData 季檔（<a href="https://plvr.land.moi.gov.tw/DownloadOpenData" rel="noopener" target="_blank">plvr.land.moi.gov.tw</a>），101 年第 3 季至 115 年第 3 季，買賣 4,906,098 筆、租賃 834,039 筆。</li>
<li>關鍵字命中 927 筆後逐筆讀備註原文：收錄記載曾發生非自然死亡、凶宅或事故屋的 317 筆；排除 610 筆（「凶宅除外」瑕疵擔保條款、租約惜命條款、繼承、自然死亡、保證無凶宅等否定或定型化條款）。</li>
<li>判讀狀態：Claude 逐筆判讀，待業主抽查；備註中的自殺方式用語不顯示。</li>
<li>分組（V4）：同縣市、同門牌、<b>同移轉層次</b>才列為同一戶別；門牌相同但樓層不同的交易各自成一筆，互相標示為相關紀錄。是否為同一事故一律標示「未經確認」。</li></ul>
<h2>交易年份分布（{K["registry_transactions"]} 筆交易）</h2><div class="card"><div class="bars">{bars}</div><p class="mute" style="font-size:13px;margin:8px 0 0">這是<b>交易日期</b>，不是事故發生日期；事故日期多半沒有記載，所以在全站統計中列為「事故年份未知」。2012 年只有第 3、4 季。</p></div>
<div class="grid g2" style="margin-top:16px;align-items:start"><div class="card"><h3 style="margin-top:0">各縣市戶別數</h3><div class="tbl-wrap" style="max-height:420px"><table class="tbl"><thead><tr><th>縣市</th><th class="n">戶別</th></tr></thead><tbody>{city}</tbody></table></div></div>
<div class="card"><h3 style="margin-top:0">揭露類型（交易筆數）</h3><ul style="padding-left:20px">{''.join(f'<li>{WL[k]}：{v} 筆</li>' for k, v in V4["disclosure_by_wording"].items())}</ul><h3>交易類型</h3><ul style="padding-left:20px">{''.join(f'<li>{ {"sale": "買賣", "rent": "租賃"}[k]}：{v} 筆</li>' for k, v in V4["disclosure_by_kind"].items())}</ul></div></div>
<h2 style="margin-top:32px">分組與人工審核紀錄</h2><p class="mute" style="font-size:14px">V3 只比對門牌字串，把 317 筆交易合併成 306 筆；V4 改為同戶別分組，得到 {K["registry_units"]} 筆。以下是所有多筆交易的分組與狀態；人工決定記錄在 <code>riskmap/data/registry_merge_decisions.json</code>，刪除該筆決定即可撤銷。</p>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>門牌｜移轉層次</th><th class="n">交易</th><th>交易日期</th><th>狀態</th><th>說明</th></tr></thead><tbody>{logrows}</tbody></table></div>
<h2 style="margin-top:32px">全部揭露紀錄（{len(dis)}）</h2><p class="mute" style="font-size:14px">位置依政府公開的實價登錄門牌顯示（業主 2026-12-09 決定，2026-12-14 確認維持）。同一門牌可能有多戶，<b>不要推論同棟其他住戶</b>。</p>
<div class="tbl-wrap" style="max-height:640px"><table class="tbl" style="min-width:900px"><thead><tr><th>交易日期</th><th>類型</th><th>行政區</th><th>位置（實價登錄門牌）</th><th>揭露類型</th><th>事故日期</th><th>其他來源佐證</th><th>相關交易</th></tr></thead><tbody>{''.join(row(e) for e in dis)}</tbody></table></div>
{HELP}'''
    ld = [{'@context': 'https://schema.org', '@type': 'Dataset', 'name': f'實價登錄非自然死亡備註揭露（{B.BRAND}）', 'description': f'{K["registry_transactions"]} 筆實價登錄交易備註揭露非自然死亡的整理與統計（申報人填寫，非政府認證）。',
           'url': B.BASE_URL + path, 'creator': {'@type': 'Organization', 'name': B.BRAND}, 'isBasedOn': ['https://plvr.land.moi.gov.tw/DownloadOpenData'], 'dateModified': DATA_AS_OF}]
    B.simple(path, '實價登錄凶宅備註｜交易揭露研究專區', f'實價登錄備註揭露非自然死亡的 {K["registry_transactions"]} 筆交易：交易年份、縣市、揭露類型、分組與人工審核紀錄；區分申報備註、官方事實與法律認定。', '實價登錄交易揭露研究專區', '交易揭露', c, '交易揭露', jsonld=ld)

# ---------- 免費購屋查證清單 ----------
CHECK = [
 ('1. 歷史事故查詢', ['在本站用路名、鄉鎮市區查詢，年份選「全部」，截圖保存查詢日期。', '同一條路可能有上百戶；查到紀錄不代表那一戶，查不到也不代表沒有發生。', '用「路名＋火警／命案／一氧化碳」搜尋新聞，注意報導日期。']),
 ('2. 建物現況確認書', ['要求賣方在建物現況確認書<b>書面勾選</b>專有部分是否曾發生兇殺、自殺、一氧化碳中毒或其他非自然死亡。', '確認勾選的是「產權持有期間」還是「持有前（知道／不知道）」。', '透過仲介買賣時，請經紀人員用不動產說明書解說並交付。']),
 ('3. 住宅與公共區域', ['確認事件（若有）發生在專有部分、樓梯間、中庭、頂樓或戶外。', '法院對公共空間的評價不一致（見司法研究），請在契約中寫清楚雙方的理解。']),
 ('4. 要問屋主與房仲的問題', ['這間房子在您持有期間，或據您所知在之前，是否曾發生非自然死亡？', '社區或同棟是否曾發生重大事故？管委會是否有紀錄？', '這次出售的原因是什麼？價格低於行情的原因是什麼？', '以上回答能否寫進契約或現況確認書？']),
 ('5. 實價登錄比對', ['查同社區、同路段近幾年的成交價與備註欄。', '明顯低於行情、備註寫「特殊交易」「瑕疵」「急買急賣」的成交，要追問原因。']),
 ('6. 房屋瑕疵查證', ['檢查熱水器是否裝在加窗封閉的陽台（一氧化碳風險）、是否有住宅用火災警報器。', '漏水、壁癌、增建、違建等物理瑕疵另外列冊確認。']),
 ('7. 交易文件與來源保存', ['保存查詢截圖、新聞連結、現況確認書、不動產說明書、契約與往來訊息。', '記下每份資料的取得日期與提供者。']),
 ('8. 專業諮詢建議', ['對契約條款或爭議有疑問，請諮詢律師或地政士；本清單不是法律意見。', '需要估價或價差分析時，請找不動產估價師或熟悉當地市場的專業人士。']),
]
def build_checklist():
    path = 'checklist/'
    secs = ''.join(f'<div class="card cl-sec"><h2 style="font-size:20px;margin-top:0">{t}</h2><ul>{"".join(f"<li><span>{x}</span></li>" for x in xs)}</ul></div>' for t, xs in CHECK)
    c = f'''<p class="lede">買房、租屋前，用這份清單逐項確認房屋的歷史與現況。免費閱讀與下載，不需要留下 Email。</p>
<p class="noprint" style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn pri" href="{rel(path, "assets/simonhc-house-history-checklist.pdf")}" download>{ic("download", "ic sm")}下載 PDF</a><button class="btn" type="button" onclick="print()">{ic("printer", "ic sm")}列印</button><a class="btn" href="{rel(path, "events/")}">{ic("search", "ic sm")}開始查詢</a></p>
<div class="grid g2" style="align-items:start">{secs}</div>
<div class="note" style="margin-top:16px"><b>使用說明：</b>本清單由{B.BRAND}（{SIGN_BY}）整理，版本 {DATA_AS_OF}。是查證輔助工具，不是法律意見；相關法規與裁判見<a href="{rel(path, "guide/")}">購屋查證知識</a>與<a href="{rel(path, "legal/")}">司法研究</a>。</div>
<p class="mute noprint" style="font-size:14px">電子報尚未開放：寄信服務與寄件網域驗證還沒完成，目前不收 Email。新研究會先在 <a href="{E(SOCIAL["facebook"])}" rel="noopener" target="_blank">Simon 的 Facebook</a> 公告。</p>'''
    ld = [{'@context': 'https://schema.org', '@type': 'HowTo', 'name': 'SimonHC 買房前房屋歷史查證清單', 'step': [{'@type': 'HowToStep', 'name': t, 'text': re.sub('<[^>]+>', '', '；'.join(xs))} for t, xs in CHECK]}]
    B.simple(path, '《SimonHC 買房前房屋歷史查證清單》免費下載', '買房、租屋前的房屋歷史查證清單：歷史事故查詢、建物現況確認書、公共區域、要問屋主與房仲的問題、實價登錄比對、瑕疵查證、文件保存與專業諮詢。免費閱讀與下載 PDF。',
             '《SimonHC 買房前房屋歷史查證清單》', '免費資源', c, '免費查證清單', jsonld=ld)

# ---------- 購屋查證知識文章 ----------
def law(name):
    for s in LEGAL['sources']:
        if s['name'].startswith(name): return s
    return None
CASE = {c['id']: c for c in JUD['cases']}
def case_link(path, cid): c = CASE[cid]; return f'<a href="{rel(path, "legal/" + cid + "/")}">{E(c["court"])} {E(c["case_no"])}</a>'
ARTICLES = [
 ('registry-remarks', '實價登錄備註中的「非自然死亡」代表什麼？', '實價登錄備註揭露非自然死亡的意義與限制：誰填的、政府有沒有查證、能不能當成凶宅認定，以及怎麼查。'),
 ('stigma-vs-defect', '凶宅與房屋瑕疵有什麼不同？', '凶宅在法律上通常以「物之瑕疵」處理：法院怎麼判斷交易價值減損、減價與解約，以及判決之間的差異。'),
 ('agent-duty', '房仲是否有告知義務？', '不動產經紀業管理條例對不動產說明書、解說與瑕疵告知的規定，以及非自然死亡揭露項目的範圍。'),
 ('common-area', '同社區曾發生事故，會影響其他住宅嗎？', '專有部分與公共空間的差別：內政部函釋的範圍、法院對梯間與醫院死亡等情形的判斷。'),
]
def article_body(slug, path):
    nfa = law('內政部97年7月24日函'); brokers = law('不動產經紀業管理條例'); rent = law('住宅租賃契約書範本')
    src = lambda s, opened: f'<li>{E(s["name"])}（{E(s["item"][:60])}{"…" if len(s["item"]) > 60 else ""}）：<a href="{E(s["url"])}" rel="noopener" target="_blank">官方來源</a>；版本：{E(s["date"])}；{"已打開原文確認" if opened else "依已開啟的官方裁判書引述，原件待確認"}。</li>'
    if slug == 'registry-remarks':
        return (f'''<p class="lede">實價登錄的備註欄，是交易當事人或地政士申報時自行填寫的文字。少數交易會在這裡寫下「曾發生非自然死亡」「凶宅」「事故屋」。</p>
<h2>三個重點</h2><ol><li><b>這是申報內容，不是政府查證的事實。</b>內政部公開這些資料，但沒有逐筆查證備註內容。</li>
<li><b>多半沒有事故日期與原因。</b>本站因此把這類紀錄列為「事故年份未知」，交易日期另外統計，不拿成交年份冒充事故年份。</li>
<li><b>不等於法律上的凶宅認定。</b>是否構成瑕疵、能否減價或解約，要看契約與法院判斷（見<a href="{rel(path, "legal/")}">司法研究</a>）。</li></ol>
<h2>要排除的寫法</h2><p>關鍵字命中不代表就是揭露。像「如有凶宅賣方負責（凶宅除外）」的瑕疵擔保條款、租約的「惜命條款」、繼承或自然死亡的說明、「保證無凶宅」等，本站逐筆判讀後排除（927 筆命中中排除 610 筆）。</p>
<h2>怎麼查</h2><ul><li>在本站<a href="{rel(path, "disclosures/")}">交易揭露專區</a>依縣市、門牌查詢；或到內政部實價登錄網站查同社區的成交與備註。</li><li>同一門牌可能有多戶，<b>不要推論同棟其他住戶</b>。</li><li>看到相關備註時，請要求賣方在建物現況確認書書面說明。</li></ul>''',
                [('內政部不動產成交案件實際資訊資料供應系統（OpenData 季檔）', 'https://plvr.land.moi.gov.tw/DownloadOpenData', '101S3–115S3', True)])
    if slug == 'stigma-vs-defect':
        return (f'''<p class="lede">「凶宅」不是法律名詞。法院處理買賣爭議時，多半把它當成可能減少房屋交易價值的「物之瑕疵」來判斷。</p>
<h2>法院常見的判斷方式</h2><ul>
<li><b>不以物理損傷為限：</b>{case_link(path, "jud-tpsv-115-taishang-65")}指出，足以減損價值的特殊情狀也可以構成瑕疵；該案依鑑定的減損比率判賣方減價。</li>
<li><b>要證明事故存在：</b>{case_link(path, "jud-tcdv-114-zhongsu-307")}依內政部 97 年函釋，認為死亡結果要發生在專有部分內，買方無法證明而敗訴（標的是廠房、事故為工安意外）。</li>
<li><b>年代與前手：</b>{case_link(path, "jud-tphv-113-shangyi-628")}認為事件發生在 23 年前、賣方經法院拍賣取得且無法確認屋內致死，不構成瑕疵。</li></ul>
<h2>瑕疵成立時可以怎麼主張</h2><p>依民法物之瑕疵擔保的規定，買受人可以請求減少價金或解除契約（解除須瑕疵不是輕微）；實際能主張什麼、金額多少，要看契約約定、鑑定與法院判斷。判決中的減損比率是個案鑑定結果，<b>不能套用到其他房屋</b>。</p>
<h2>和一般物理瑕疵的差別</h2><ul><li>物理瑕疵（漏水、結構）通常可以檢查、修繕；非自然死亡的影響來自市場心理，只能透過揭露與價格反映。</li><li>因此書面揭露（建物現況確認書、不動產說明書）特別重要。</li></ul>''',
                [(nfa['name'], nfa['url'], nfa['date'], False)] if nfa else [])
    if slug == 'agent-duty':
        return (f'''<p class="lede">透過仲介買賣或租屋時，經紀人員有法定的說明義務。與非自然死亡有關的重點如下。</p>
<h2>法規怎麼規定</h2><ul>
<li><b>不動產說明書：</b>不動產經紀業管理條例規定，說明書應記載及不得記載事項由中央主管機關（內政部）訂定；經紀人員要以說明書向交易相對人解說，簽約時交付並視為契約的一部分（第 22–24 條）。</li>
<li><b>非自然死亡項目：</b>依法院引述的「不動產說明書應記載及不得記載事項」，成屋要說明專有部分在<b>產權持有期間</b>有無發生兇殺、自殺、一氧化碳中毒等非自然死亡（{case_link(path, "jud-tphv-113-shangyi-628")}）。持有期間以前的事件，揭露範圍有限。</li>
<li><b>受雙方委託時：</b>經紀業應告知依專業應查知的瑕疵（第 24 條之 2）；經紀人員因故意或過失造成交易當事人損害，經紀業要負連帶賠償責任（第 26 條）。</li>
<li><b>租屋：</b>內政部住宅租賃契約書範本的現況確認書，列有專有部分是否曾發生兇殺、自殺、一氧化碳中毒等非自然死亡的勾選項（分產權持有期間與持有前）。</li></ul>
<h2>實務建議</h2><ul><li>不要只聽口頭說明，請要求書面勾選並保存。</li><li>問清楚房仲「查了哪些資料」：本站、新聞、管委會或里長。</li><li>發現說明不實，保存文件並諮詢律師。</li></ul>''',
                [(brokers['name'], brokers['url'], brokers['date'], True)] + ([(rent['name'], rent['url'], rent['date'], True)] if rent else []))
    if slug == 'common-area':
        return (f'''<p class="lede">同一棟或同社區曾發生事故，最常見的問題是：其他住戶的房子算不算？答案取決於事故發生在哪裡，以及契約與法院的判斷。</p>
<h2>內政部函釋的範圍</h2><p>依法院引述的內政部 97 年函釋，一般所稱的凶宅，是指賣方產權持有期間，建物<b>專有部分</b>曾發生兇殺或自殺而死亡（不含自然死亡）；在專有部分有求死行為而致死也包括在內；在專有部分遭殺害但陳屍他處則不包括。兩份裁判對函釋字號的寫法不一致，原件尚待確認。</p>
<h2>法院的判斷不只看函釋</h2><ul>
<li>{case_link(path, "jud-scdv-113-su-1340")}：事故發生在緊鄰該戶大門、日常進出必經的共有梯間，法院認為影響可比照專有部分，准予減價。</li>
<li>{case_link(path, "jud-tpsv-115-taishang-65")}：屋內有求死行為、送醫後才在醫院死亡，仍認定為瑕疵。</li>
<li>{case_link(path, "jud-tcdv-114-zhongsu-307")}：依函釋要求死亡結果發生在專有部分內，原告無法證明而敗訴。</li></ul>
<h2>本站怎麼標示</h2><ul><li>事故發生在樓梯間、地下室、中庭、頂樓或戶外時，標示「公共空間」或「戶外」，不算住戶專有部分。</li><li>同一條路或同一社區有紀錄，<b>不代表整棟或其他住戶就是凶宅</b>。</li><li>實價登錄門牌相同但樓層不同的揭露，本站分開列示並註明是否為同一事故未經確認。</li></ul>''',
                [(nfa['name'], nfa['url'], nfa['date'], False)] if nfa else [])
def build_articles():
    for slug, title, desc in ARTICLES:
        path = f'guide/{slug}/'
        content, srcs = article_body(slug, path)
        sl = ''.join(f'<li>{E(n)}：<a href="{E(u)}" rel="noopener" target="_blank">原文</a>（版本或日期：{E(d)}；{"已打開官方原文確認" if o else "依已開啟的官方裁判書引述，原件待確認"}）</li>' for n, u, d, o in srcs)
        cases = sorted({m for m in re.findall(r'legal/(jud-[a-z0-9-]+)/', content)})
        cl = ''.join(f'<li>{E(CASE[c]["court"])} {E(CASE[c]["case_no"])}（{E(CASE[c]["date"])}）：<a href="{E(CASE[c]["source_url"])}" rel="noopener" target="_blank">裁判書原文</a></li>' for c in cases)
        body = f'''<section class="blk" style="padding-top:24px"><div class="wrap prose" style="max-width:820px"><p class="eyebrow">購屋查證知識</p><h1>{E(title)}</h1>
<p><span class="draft">{REVIEW}</span> <span class="mute" style="font-size:13px">最後複核：{DATA_AS_OF}</span></p>{content}
<h2>官方來源與法規版本</h2><ul>{sl}{cl}</ul>
<div class="note"><b>說明：</b>本文由{B.BRAND}依官方資料與公開裁判整理，不是法律意見；法規可能修正，個案請諮詢律師或地政士。</div>
<p><a class="btn" href="{rel(path, "checklist/")}">{ic("clipboard-check", "ic sm")}買房前查證清單</a> <a class="btn" href="{rel(path, "guide/")}">回購屋查證知識</a></p></div></section>'''
        ld = [{'@context': 'https://schema.org', '@type': 'Article', 'headline': title, 'datePublished': '2026-12-14', 'dateModified': DATA_AS_OF, 'author': {'@type': 'Organization', 'name': B.BRAND},
               'publisher': {'@type': 'Organization', 'name': B.BRAND}, 'mainEntityOfPage': B.BASE_URL + path}]
        B.page(path, B.layout(path, title, desc, body, crumbs=[('guide/', '購屋查證知識'), (path, title)], jsonld=ld, active='guide/', noindex=not LEGAL_REVIEWED))

# ---------- 關於、更新紀錄 ----------
def build_about():
    c = f'''<div class="grid g2" style="align-items:start"><div class="prose"><p class="lede">{SIGN}（{B.BRAND_EN}）把分散在政府公開資料、新聞與公開裁判中的房產歷史事件，整理成可以查詢、可以查證的資料庫。</p>
<h2>品牌名稱</h2><p>中文：<b>{B.BRAND}</b>；英文：<b>{B.BRAND_EN}</b>；署名：<b>{SIGN_BY}</b>。2026-12-21 起，本站過去使用的各個名稱統一為「{B.BRAND}」，網址不變。</p>
<h2>SIMON HC 母品牌</h2><p>母品牌 {E(B.PARENT_BRAND)}（{E(PARENT["brand_name"])}：{E(PARENT["tagline"])}）。品牌精神：<b>{E(PARENT["spirit"])}</b>本站屬於 Simon HC Asset 資產研究體系；三大事業領域是品牌架構，不代表另外成立的法律實體。</p>
<h2>品牌使命</h2><p><b>{B.SLOGAN}</b>{B.MISSION}</p>
<h2>研究方法與編輯原則</h2><ul><li>每一筆都附來源；查不到不代表沒有發生。</li><li>事故紀錄、實價登錄揭露、司法裁判分開統計，不互相冒充。</li><li>不公開當事人身分；門牌只有政府在實價登錄公開的才顯示，其他來源最細到路段。</li><li>自殺相關事件不描述方式，並附求助專線；原因未確認的死亡只寫「原因待查」。</li><li>不做恐懼行銷，不提供危險排行、社區安全分數或凶宅折價率。</li><li>查詢免費，不需要留下 Email。</li></ul>
<h2>研究獨立性與利益衝突</h2><p>創辦人在新竹從事中古屋買賣、整修與出租，與房產市場有直接利益關係。本站不評估個別待售物件，不因任何交易或商業合作新增、修改或隱藏資料。本站沒有取得政府、律師或學術機構的認證或背書；司法研究為研究初稿，尚未經法律專業人員審查。詳見<a href="{rel("about/", "policy/")}">編輯與資料政策</a>。</p>
<h2>更正與申訴</h2><p>發現錯誤、隱私疑慮或希望下架，請到<a href="{rel("about/", "report/")}">資料更正及通報</a>；可能涉及隱私的通報會先下架再查證，處理結果記錄在<a href="{rel("about/", "updates/")}">更新紀錄</a>。</p>
<h2>資料與元件授權</h2><p>事故資料：內政部消防署（政府資料開放授權條款第 1 版）與新聞查證；實價登錄：內政部（政府網站資料開放宣告）；裁判：司法院公開裁判書；行政區界：內政部國土測繪中心；街道底圖：OpenFreeMap（© OpenMapTiles、OpenStreetMap 貢獻者）。開源元件：MapLibre GL JS（BSD-3-Clause）、Apache ECharts（Apache-2.0）、Lucide 圖示（ISC）。</p></div>
<aside class="card" style="position:sticky;top:120px"><img src="/founder.jpg" width="160" height="192" alt="Simon 哥（Simon Chao）本人提供的形象照" loading="lazy" style="border-radius:12px;object-fit:cover;display:block;margin-bottom:12px">
<h3 style="margin:0 0 4px">創辦人 Simon</h3><p style="margin:0 0 8px">2010 年開始在新竹投資中古屋、2025 年起全職，累積真實交易 250 間以上。</p>
<p class="mute" style="font-size:13px;margin:0 0 12px">以上依 Simon 已公開的資歷；完整介紹見 SIMON HC 創辦人頁。</p>
<ul style="padding-left:20px;margin:0"><li><a href="{bh(PARENT["founder_url"])}">創辦人介紹</a></li><li><a href="{bh(PARENT["hub_url"])}">SIMON HC 品牌中心</a></li>{''.join(f'<li><a href="{E(u)}" rel="me noopener" target="_blank">{n}</a></li>' for n, u in (("Facebook", SOCIAL.get("facebook")), ("YouTube", SOCIAL.get("youtube"))) if u)}<li><a href="mailto:{E(SOCIAL["email"])}">{E(SOCIAL["email"])}</a></li></ul></aside></div>'''
    B.simple('about/', f'關於{B.BRAND}｜{SIGN_BY}', f'{SIGN}的成立目的、SIMON HC 母品牌、研究方法、編輯與獨立性聲明、創辦人與更正申訴管道。', '關於品牌', '關於品牌', c, '關於品牌')

def load_up():
    src = (SITE / 'build_site.py').read_text(encoding='utf-8'); tree = ast.parse(src)
    fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'build_misc')
    asg = next(n for n in fn.body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'up')
    return eval(compile(ast.Expression(asg.value), 'build_site.py', 'eval'), {'T': T_V3})
def build_updates():
    up = [('2026-12-21', 'V6.0 預覽版：品牌統一、首頁與地圖改版', f'品牌名稱統一為「{B.BRAND}」（{B.BRAND_EN}，{SIGN_BY}），網址不變；首頁改為搜尋＋台灣互動地圖首屏，KPI 標示統計單位；互動地圖新增五種模式（行政區分色、淺色街道、深色研究、年份時間軸、2.5D 立體行政區）、國土測繪中心通用電子地圖與底圖失敗自動退回；地圖工作台可收合，手機版改為頂部搜尋＋底部列表。資料與統計口徑沒有變動。'),
          ('2026-12-14', 'V4.0 預覽版', f'母品牌 SIMON HC 導覽整合；事故紀錄、實價登錄揭露與司法研究分開統計（新增「事故年份未知」）；實價登錄改為同戶別分組（306 → {K["registry_units"]} 筆，可回復）；司法研究第一批 {K["judicial_cases"]} 件；交易揭露研究專區、免費查證清單與知識文章；地圖加上 OpenFreeMap 街道底圖。正式站目前仍為 V3。')] + load_up()
    runs = ''.join(f'<tr><td class="num">{E(r["date"])}</td><td>{E(r["task"])}<br><small class="mute">{E(r["scope"])}</small></td><td class="n">{fmt(r["candidates"])}</td><td class="n">{fmt(r["reviewed"])}</td><td class="n">{fmt(r["added"])}</td><td class="n">{fmt(r["duplicates"])}</td><td class="n">{fmt(r["pending"])}</td><td>{E(r["cost"])}</td><td>{"成功" if r["status"] == "success" else E(r["status"])}{"<br><small>版本 " + E(r["version"]) + "</small>" if r.get("version") else ""}</td></tr>' for r in reversed(V4['runs']))
    corr = ''.join(f'<tr><td class="num">{E(x["date"])}</td><td>{E(x["label"])}</td><td>{E(x["action"])}</td><td>{E(x["reason"])}</td></tr>' for x in reversed(V4['corrections']))
    c = f'''<p class="lede">資料更新、更正與下架都記錄在這裡。<b>「來源已檢查」不等於「資料有新增」</b>：每日排程有執行，不代表每天都有新事件。</p>
<div class="grid g3" style="margin-bottom:24px"><div class="card kpi"><b class="num">{DATA_AS_OF}</b><span>資料整理日期</span></div><div class="card kpi"><b class="num">{VERSION}</b><span>資料版本</span></div><div class="card kpi"><b class="num">{V4["runs_success"]}/{V4["runs_total"]}</b><span>有紀錄的資料作業成功次數</span><small>只計入雲端有紀錄的作業（見下表）</small></div></div>
<h2>資料作業執行紀錄</h2><p class="mute" style="font-size:14px">「—」表示當次沒有記錄該數字，不推估。</p><div class="tbl-wrap"><table class="tbl" style="min-width:900px"><thead><tr><th>日期</th><th>作業</th><th class="n">候選</th><th class="n">已審核</th><th class="n">新增</th><th class="n">重複</th><th class="n">待查</th><th>用量</th><th>結果</th></tr></thead><tbody>{runs}</tbody></table></div>
<h2 style="margin-top:32px">版本紀錄</h2><ol style="list-style:none;padding:0;display:grid;gap:12px">{''.join(f'<li class="card"><p class="eyebrow" style="margin:0">{d}</p><h3 style="font-size:19px;margin:4px 0">{t}</h3><p style="margin:0">{x}</p></li>' for d, t, x in up)}</ol>
<h2 style="margin-top:32px">公開更正紀錄（{len(V4["corrections"])}）</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>日期</th><th>紀錄</th><th>處理</th><th>原因</th></tr></thead><tbody>{corr}</tbody></table></div>
<h2 style="margin-top:32px">自動更新排程</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>工作</th><th>頻率</th><th>狀態</th></tr></thead><tbody>
<tr><td>檢查消防署災情公告，新的致死事件放進審核佇列</td><td>每天 07:17（維護者的 Mac mini）</td><td>已啟用；第一次執行 2026-12-09。之後的執行紀錄存在維護者電腦，尚未回傳雲端</td></tr>
<tr><td>新聞增量搜尋與歷史回溯（依地區×年份切片）</td><td>每天一次（雲端排程）</td><td>已啟用；紀錄見上表</td></tr>
<tr><td>檢查消防署火災開放資料是否發布新年度</td><td>每週一</td><td>已啟用</td></tr>
<tr><td>實價登錄新季檔</td><td>每季</td><td>人工執行（下一季：115S4）</td></tr>
<tr><td>審核候選事件並發布</td><td>有候選時</td><td>人工進行；未審核事件不會自動公開</td></tr></tbody></table></div>
<p class="mute" style="font-size:13px">維護者電腦關機時，網站仍提供雲端最近一次成功發布的資料。</p>'''
    B.simple('updates/', '最新資料更新與更正紀錄', f'{B.BRAND}的資料作業執行紀錄、版本紀錄、公開更正與自動更新排程。', '資料更新與更正紀錄', '更新紀錄', c, '更新紀錄')

# ---------- 既有頁面的 V4 修正（文字口徑統一） ----------
def must_sub(path, old, new, count=1):
    h = B.PAGES[path]
    assert old in h, f'{path}: 找不到要替換的文字：{old[:40]}'
    B.PAGES[path] = h.replace(old, new, count)
def patch_pages():
    # 資料來源頁：C 級公開範圍、去重規則、統計口徑
    must_sub('methodology/', '<td>只顯示到縣市</td></tr>', '<td>照報導標示到路段或社區，註明「單一新聞來源」；不開放搜尋引擎索引（2026-12-12 起）</td></tr>')
    old = re.search(r'<li><b>去重</b>：.*?</li>', B.PAGES['methodology/'])[0]
    must_sub('methodology/', old, f'''<li><b>去重（官方與新聞）</b>：先找候選（同縣市、兩邊日期都精確到日且相差 ≤1 天、類型相容），再比對證據；<b>只有兩邊都有路名且路名相符、候選唯一</b>才自動合併，其餘全部進人工審核（決定記錄在 data/merge_decisions.json，可撤銷），每次合併寫入 merge log。只憑「同行政區＋相近日期」不合併（目前合併 {K["merged_pairs"]} 組）。</li>
<li><b>實價登錄分組（V4）</b>：同縣市、同門牌、同移轉層次才列為同一戶別；門牌相同但樓層不同的交易各自成一筆並互相標示（V3 的 306 筆改為 {K["registry_units"]} 筆）。是否為同一事故一律標示「未經確認」；人工決定可撤銷。</li>
<li><b>統計口徑（V4）</b>：事故紀錄（官方、新聞）、實價登錄揭露、司法裁判是三種不同的資料，分開統計；實價登錄只有交易日期，列為「事故年份未知」，交易年份另外統計，不拿成交年份冒充事故年份。首頁、地圖、統計與縣市頁使用同一個資料版本（{VERSION}）。</li>''')
    must_sub('policy/', '<li>只有單一來源的事件只顯示到縣市，且不開放搜尋引擎收錄。</li>', '<li>只有單一新聞來源的事件照報導標示路段或社區，註明「單一新聞來源」，且不開放搜尋引擎收錄。</li>')
    must_sub('statistics/', 'C 單一來源（只顯示到縣市）。', 'C 單一來源（照報導標示路段並註明）。')
    must_sub('statistics/', '九個研究主題的已收錄裁判數。資料尚未收錄。', f'九個研究主題的已收錄裁判數（第一批 {K["judicial_cases"]} 件，研究初稿；一件可對應多個主題）。')
    must_sub('statistics/', '依事件的來源組合。司法資料尚未收錄。', '依紀錄的來源組合。司法裁判另計（見「司法研究主題分布」），不與事故紀錄相加。')
    # 統計中心：V4 分開統計區塊放在最前面
    runs_ok = f'{V4["runs_success"]}/{V4["runs_total"]}'
    v4blk = f'''<div class="sgroup" id="g-v4"><h2>紀錄類型與資料作業（V4）</h2><p>事故紀錄、交易揭露、司法裁判分開計算；這些數字都是「已收錄」，不是全台實際發生數。</p>
<div class="grid g2" style="gap:16px">
<section class="card"><h3 style="font-size:18px;margin:0">紀錄類型分開統計</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>類型</th><th class="n">筆數</th><th>單位與能否相加</th></tr></thead><tbody>
<tr><td>事故紀錄（官方＋新聞）</td><td class="n">{fmt(K["incidents"])}</td><td>一筆＝一個事故；官方與新聞重複已合併</td></tr>
<tr><td>實價登錄揭露</td><td class="n">{fmt(K["registry_units"])}</td><td>一筆＝一個戶別（{fmt(K["registry_transactions"])} 筆交易）；可與事故紀錄相加成「已收錄紀錄」，但不是事故數</td></tr>
<tr><th scope="row">已收錄紀錄合計</th><td class="n"><b>{fmt(K["records"])}</b></td><td>＝上兩列相加</td></tr>
<tr><td>司法研究裁判</td><td class="n">{fmt(K["judicial_cases"])}</td><td>另計；裁判不是事故</td></tr></tbody></table></div></section>
<section class="card"><h3 style="font-size:18px;margin:0">事故年份未知</h3><p style="margin:8px 0"><b class="num" style="font-size:28px">{fmt(V4["disclosure_year_unknown"] + V4["incident_year_unknown"])}</b> 筆沒有事故發生年份</p><p class="mute" style="font-size:14px;margin:0">全部是實價登錄揭露（只有交易日期）；事故紀錄中年份未知 {V4["incident_year_unknown"]} 筆。年度圖表的各年份加總 {sum(y["count"] for y in V4["incident_by_year"]):,}＋年份未知＝{K["records"]:,}。交易年份見<a href="{rel("statistics/", "disclosures/")}">交易揭露專區</a>。</p></section>
<section class="card"><h3 style="font-size:18px;margin:0">每月新增查證紀錄</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>月份</th><th class="n">新增（依作業紀錄）</th><th class="n">公開更正</th></tr></thead><tbody>{''.join(f'<tr><td>{m}</td><td class="n">{V4["added_by_month"].get(m, 0)}</td><td class="n">{V4["corrections_by_month"].get(m, 0)}</td></tr>' for m in sorted(set(V4["added_by_month"]) | set(V4["corrections_by_month"])))}</tbody></table></div><p class="mute" style="font-size:13px;margin:6px 0 0">依<a href="{rel("statistics/", "updates/")}">資料作業執行紀錄</a>加總；本站 2026 年 12 月才開始建置，沒有更早的月份。</p></section>
<section class="card"><h3 style="font-size:18px;margin:0">合併、分組與自動化</h3><ul style="padding-left:20px;margin:8px 0 0"><li>官方與新聞重複紀錄合併：{K["merged_pairs"]} 組（路名相符才自動合併）</li><li>實價登錄同戶別多筆交易：{K["registry_groups"]} 組（待人工確認是否同一事故）</li><li>V4 拆開的同門牌不同樓層：{K["registry_split"]} 組</li><li>公開更正：{len(V4["corrections"])} 筆</li><li>有紀錄的資料作業成功率：{runs_ok}（維護者電腦上的每日公告檢查紀錄尚未回傳，不計入）</li></ul></section>
</div></div>'''
    must_sub('statistics/', '<div class="sgroup" id="g-a">', v4blk + f'<script type="application/json" id="judCount">{K["judicial_cases"]}</script>' + '<div class="sgroup" id="g-a">')
    must_sub('statistics/', '<nav class="snav" aria-label="統計分類">', f'<nav class="snav" aria-label="統計分類"><a href="#g-v4">紀錄類型與作業</a><a href="#g-matrix">蒐集矩陣</a>')
    must_sub('statistics/', '<section class="card sgroup" id="g-towns">', matrix_html() + '<section class="card sgroup" id="g-towns">')
    # 縣市頁
    for n in B.ORDER:
        c = B.CNAME[n]; p = f'city/{c["slug"]}/'
        B.PAGES[p] = B.PAGES[p].replace('筆只有單一新聞來源（只顯示到縣市）', '筆只有單一新聞來源（照報導標示並註明）').replace('C 級事件只顯示到縣市。', 'C 級事件照報導標示；報導沒寫行政區的只計入縣市。')
        dn = sum(1 for e in EVENTS.values() if e['source_type'] == 'registry' and e['city_name'] == n)
        blk = f'''<section class="blk"><div class="wrap grid g2">
 <div class="card"><h2 style="font-size:20px">{n}的交易揭露</h2><p><b class="num" style="font-size:26px">{dn}</b> 個戶別在實價登錄備註揭露曾發生非自然死亡。這是申報人填寫的內容，不是政府認證，也不是事故年份統計。</p><a class="btn sm" href="{rel(p, "events/")}?city={c["slug"]}&amp;src=registry">查看{n}的交易揭露</a> <a class="btn sm" href="{rel(p, "disclosures/")}">交易揭露專區</a></div>
 <div class="card"><h2 style="font-size:20px">購屋查證知識</h2><ul style="padding-left:20px;margin:0 0 8px">{''.join(f'<li><a href="{rel(p, "guide/" + s + "/")}">{E(t)}</a></li>' for s, t, _ in ARTICLES)}</ul><a class="btn sm pri" href="{rel(p, "checklist/")}">{ic("clipboard-check", "ic sm")}免費查證清單</a></div>
</div></section>'''
        marker = '<section class="blk"><div class="wrap grid g2">\n <div class="card"><h2 style="font-size:20px">資料來源及限制</h2>'
        assert marker in B.PAGES[p], p
        B.PAGES[p] = B.PAGES[p].replace(marker, blk + marker, 1)
    # 統計中心的手機載入速度：首屏先畫出內容，ECharts（壓縮後約 340 KB）等畫面出來後才由 stats.js 下載（地圖頁由 build_map 直接輸出相同做法）
    for p, lib, js in (('statistics/', 'assets/vendor/echarts.min.js', 'assets/stats.js'),):
        lib, js = B.vsrc(p, lib), B.vsrc(p, js)
        must_sub(p, f'<script src="{lib}" defer></script>', '')
        must_sub(p, f'<script src="{js}" defer></script>', f'<script src="{js}" defer data-lib="{lib}"></script>')
    # 事件資料庫：延伸工具
    must_sub('events/', '<noscript>', xbrand('events/') + '<noscript>')
    # 指南：知識文章入口
    links = '、'.join(f'<a href="{rel("guide/", "guide/" + s + "/")}">{E(t)}</a>' for s, t, _ in ARTICLES)
    must_sub('guide/', '<h2>買屋前的查證步驟</h2>', f'<div class="note"><b>購屋查證知識：</b>{links}。<a href="{rel("guide/", "checklist/")}">下載免費查證清單</a>。</div><h2>買屋前的查證步驟</h2>')
    # 研究報告中心：V4 報告清單
    must_sub('research/', '<h2 style="margin-top:32px">準備中</h2>', f'''<h2 style="margin-top:32px">V4 研究專區（初版）</h2><div class="rlist"><a class="card" href="{rel("research/", "disclosures/")}"><p class="eyebrow" style="margin:0">初版・{DATA_AS_OF}</p><h2>台灣實價登錄非自然死亡備註研究</h2><p style="margin:0;color:var(--mute)">{K["registry_transactions"]} 筆交易的年度、縣市、揭露類型與分組審核。</p></a>
<a class="card" href="{rel("research/", "legal/")}"><p class="eyebrow" style="margin:0">初版・研究初稿</p><h2>不動產交易告知義務司法案例研究</h2><p style="margin:0;color:var(--mute)">{K["judicial_cases"]} 件公開裁判的爭點與法院判斷；待法律專業人員審查。</p></a></div>
<h2 style="margin-top:32px">準備中</h2><ul style="padding-left:20px"><li><b>台灣房產歷史事件資料年度觀察</b>：等 2026 年度資料完整後發表。</li><li><b>全台 22 縣市住宅事件資料涵蓋研究</b>：等新聞回溯擴大到 22 縣市後發表（進度見統計中心的蒐集矩陣）。</li></ul>''')

def matrix_html():
    regions = []
    for s in PLAN['slices']:
        if s['city'] not in regions: regions.append(s['city'])
    years = sorted({s['year'] for s in PLAN['slices']}, reverse=True)
    st = {(s['city'], s['year']): s['status'] for s in PLAN['slices']}
    show = [y for y in years if y >= 2017]
    older = [y for y in years if y < 2017]
    def cell(city, ys):
        vals = [st.get((city, y)) for y in ys]
        if not any(vals): return '<td>—</td>'
        d = sum(1 for v in vals if v == 'done')
        return f'<td class="{"d" if d == len([v for v in vals if v]) else "p"}">{d}/{len([v for v in vals if v])}</td>'
    hdr = ''.join(f'<th scope="col">{y}</th>' for y in show) + (f'<th scope="col">{min(older)}–{max(older)}</th>' if older else '')
    body = ''.join(f'<tr><th scope="row">{E(c)}</th>' + ''.join(cell(c, [y]) for y in show) + (cell(c, older) if older else '') + '</tr>' for c in regions)
    done = sum(1 for s in PLAN['slices'] if s['status'] == 'done')
    return f'''<section class="card sgroup" id="g-matrix"><h2 style="font-size:18px">新聞回溯蒐集矩陣（地區 × 年份）</h2><p class="mute" style="font-size:14px">每格是該地區該年份的新聞搜尋切片（已完成／應完成）。共 {len(PLAN["slices"])} 片，已完成 {done} 片；消防署 2013–2024 完整年度與實價登錄 2012 年起的資料另外涵蓋全台。</p>
<div class="tbl-wrap" style="max-height:560px"><table class="tbl matrix"><thead><tr><th scope="col">地區</th>{hdr}</tr></thead><tbody>{body}</tbody></table></div></section>'''

# ---------- 地圖頁靜態預覽圖（首屏先顯示；互動地圖畫好後淡出，沒有 JavaScript 時保留） ----------
TW_BOUNDS = (119.25, 21.8, 122.1, 25.4)   # 與 assets/map.js 的 BOUNDS.tw 相同；同為 Web Mercator，互動地圖 fitBounds（padding 20）後位置重疊
MAP_PH = {}
def _merc(lat): return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
def _simplify(pts, tol):
    """Douglas–Peucker（迭代版）；pts 是投影後的像素座標。"""
    if len(pts) < 4: return pts
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        far, idx = 0.0, None
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L if L else math.hypot(px - ax, py - ay)
            if d > far: far, idx = d, i
        if idx is not None and far > tol: keep.add(idx); stack += [(a, idx), (idx, b)]
    return [pts[i] for i in sorted(keep)]
def _n(v):
    s = f'{v:.1f}'; s = s[:-2] if s.endswith('.0') else s
    return '0' if s == '-0' else s
def _tokens():
    css = (SITE / 'assets' / 'app.css').read_text(encoding='utf-8')
    tok = lambda blk: dict(re.findall(r'--([\w-]+):\s*([^;]+);', blk))
    return tok(re.search(r':root\{(.*?)\}', css, re.S)[1]), tok(re.search(r'\[data-theme=dark\]\{(.*?)\}', css, re.S)[1])
def map_placeholder():
    """縣市分色 SVG：計數用 index.json 全部紀錄（＝互動地圖沒有篩選時的預設），分級用 B.breaks／B.cls_of（與 map.js 相同的分位數），顏色取 app.css 的色票。"""
    code = {c['name']: c['code'] for c in B.COUNTIES}; cnt = collections.Counter(code[r[COLS['city']]] for r in ROWS if r[COLS['city']] in code)
    feats = B.GC['features']; br = B.breaks([cnt.get(f['properties']['code'], 0) for f in feats])
    x0, y0, x1, y1 = TW_BOUNDS; W = 600; xw, yn = math.radians(x0), _merc(y1)
    S = W / (math.radians(x1) - xw); H = round(S * (yn - _merc(y0)))
    paths = []
    for f in feats:
        d = ''
        for ring in B.rings(f['geometry']):
            pts = [((math.radians(x) - xw) * S, (yn - _merc(y)) * S) for x, y in ring]
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            if max(xs) < 0 or min(xs) > W or max(ys) < 0 or min(ys) > H: continue      # 金門、連江不在預設範圍內（與互動地圖初始畫面相同）
            if max(xs) - min(xs) < 1.2 and max(ys) - min(ys) < 1.2: continue            # 約 1 像素以下的小島
            q = []
            for x, y in _simplify(pts, 0.45):
                t = (round(x, 1), round(y, 1))
                if not q or t != q[-1]: q.append(t)
            if q and q[-1] == q[0]: q.pop()
            if len(q) < 3: continue
            d += f'M{_n(q[0][0])} {_n(q[0][1])}l' + ' '.join(f'{_n(b[0] - a[0])} {_n(b[1] - a[1])}' for a, b in zip(q, q[1:])) + 'z'
        if d: paths.append(f'<path class="c{B.cls_of(cnt.get(f["properties"]["code"], 0), br)}" d="{d}"/>')
    lt, dk = _tokens()
    sty = lambda t: f'path{{stroke:{t["ink"]}}}' + ''.join(f'.c{i}{{fill:{t["c" + str(i)]}}}' for i in range(6))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><style>path{{stroke-opacity:.35;stroke-width:.8;stroke-linejoin:round;vector-effect:non-scaling-stroke}}'
           f'{sty(lt)}@media (prefers-color-scheme:dark){{{sty(dk)}}}</style>{"".join(paths)}</svg>')
    return svg, W, H

# ---------- 互動地圖工作台（V6：五種模式、可收合面板、手機頂部搜尋＋Bottom Sheet） ----------
MAP_MODES = [('choropleth', '行政區分色', '預設・縣市 22／鄉鎮市區 368，依真實件數'), ('street', '淺色街道', '街道底圖＋半透明分色'),
             ('dark', '深色研究', '深色底圖，適合研究與簡報'), ('timeline', '年份時間軸', '依事故發生年份逐年更新'), ('extrude', '2.5D 立體行政區', '高度＝已收錄紀錄數，不代表危險程度')]
def build_map():
    path = 'map/'
    mcss = B.vsrc(path, 'assets/vendor/maplibre-gl.css')
    head = f'<link rel="preload" as="style" href="{mcss}" onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet" href="{mcss}"></noscript>'
    # 首屏先畫出靜態分色預覽圖，大型程式庫（MapLibre 壓縮後約 280 KB）等畫面出來後才下載
    svg, w, h = map_placeholder(); MAP_PH['svg'] = svg
    modes = ''.join(f'<label class="mchip" title="{E(d)}"><input type="radio" name="mode" value="{k}"{" checked" if k == "choropleth" else ""}><span>{t}</span></label>' for k, t, d in MAP_MODES)
    jump = lambda cls: (f'<div class="mjump {cls}" role="group" aria-label="快速移動"><button class="btn sm" data-jump="tw" type="button">{ic("locate-fixed", "ic sm")}回到全台</button>'
                        f'<button class="btn sm" data-jump="ph" type="button">澎湖</button><button class="btn sm" data-jump="km" type="button">金門</button><button class="btn sm" data-jump="lj" type="button">連江</button>'
                        f'<button class="btn sm" data-share type="button">{ic("share-2", "ic sm")}分享查詢</button></div>')
    filters = B.filters_html('m-').split('</div>', 1)[1]   # 關鍵字欄位改放在頂部搜尋列
    body = f'''<h1 class="visually-hidden">全台互動地圖</h1>
<div class="mapapp" id="mapApp" data-mode="choropleth">
 <div class="mtop" role="search">{ic('search', 'ic sm msi')}<label class="visually-hidden" for="m-q">搜尋縣市、行政區或道路名稱</label><input type="search" id="m-q" placeholder="輸入縣市、行政區或道路名稱" autocomplete="off">
  <button class="btn sm" type="button" id="m-ftoggle" aria-expanded="false" aria-controls="m-filters">{ic('sliders-horizontal', 'ic sm')}篩選<span id="m-fcount"></span></button></div>
 <aside class="mpanel" id="mpanel" aria-label="查詢結果列表">
  <div class="mhandle" id="mhandle" role="button" tabindex="0" aria-label="展開或收合結果列表"><span></span></div>
  <div id="m-filters" class="mfilters" hidden>{filters}
   <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="m-bbox"> 只列出目前地圖畫面內的紀錄</label>
   <div class="fa"><button class="btn sm" type="button" id="m-reset">清除條件</button><button class="btn sm pri" type="button" id="m-fdone">完成</button></div></div>
  <div class="mstat" id="mstat" aria-live="polite"><b class="num">{T["events"]:,}</b> 筆</div>
  <div class="mlist" id="mlist">{B.map_prerender()}</div>
 </aside>
 <div class="mapwrap"><div id="map" role="application" aria-label="可縮放的全台已收錄紀錄行政區分色地圖"></div><img id="mph" class="mph" src="{rel(path, "assets/map-ph.svg")}?v={hashlib.sha1(svg.encode()).hexdigest()[:10]}" width="{w}" height="{h}" alt="全台各縣市已收錄紀錄分色圖（靜態預覽；互動地圖載入後可縮放）" fetchpriority="high">
  <button class="mcollapse" id="m-collapse" type="button" aria-controls="mpanel" aria-expanded="true" aria-label="收合查詢面板">{ic('panel-left-close')}</button>
  <div class="mtools">
   <div class="mmodebar" role="radiogroup" aria-label="地圖模式">{modes}</div>
   <div class="mright">
    <details class="card mlayers" id="mlayers" open><summary>{ic('layers', 'ic sm')}圖層</summary>
     <div class="mlbody">
      <p class="mdesc" id="m-modedesc" aria-live="polite">{MAP_MODES[0][1]}：{MAP_MODES[0][2]}</p>
      <fieldset class="mlevel"><legend>行政區層級</legend><label><input type="radio" name="layer" value="county" checked> 縣市（22）</label><label><input type="radio" name="layer" value="district"> 鄉鎮市區（368）</label></fieldset>
      <label class="fld mbm" id="m-bmrow" hidden><span>街道底圖來源</span><select id="m-bm"><option value="ofm">OpenFreeMap 向量圖磚</option><option value="nlsc">國土測繪中心 臺灣通用電子地圖</option></select></label>
      {jump('mjump-in')}
      <details class="mnot"><summary>為什麼沒有熱力圖、衛星與地形？</summary><p>公開資料只到路段，沒有可公開的精確座標；本站不用行政區中心點或隨機偏移冒充事故位置，所以不做事件點位、群聚與熱力圖。衛星影像與地形圖磚的授權與費用尚未確認，暫不提供。</p></details>
     </div></details>
    {jump('mjump-out')}
   </div>
  </div>
  <details class="mlegend card" id="mlegendBox" open><summary>圖例</summary>
   <div class="mtime" id="mtime" hidden><button class="btn sm" id="m-play" type="button" aria-label="播放年度變化">▶</button><input type="range" id="m-year" min="1998" max="2026" step="1" aria-label="年份"><b id="m-yearlab" class="num"></b></div>
   <div id="mlegend"></div><p class="mnote" id="m-attr" aria-live="polite"></p></details>
  <div class="mdetail card" id="mdetail" hidden></div>
  <button class="mview" id="m-listtoggle" type="button" aria-controls="mpanel">{ic('list', 'ic sm')}<span>列表</span></button>
 </div>
</div>
<script>if(innerWidth<=1040)document.getElementById('mlayers').open=false;if(innerWidth<=760)document.getElementById('mlegendBox').open=false</script>'''
    lib = B.vsrc(path, 'assets/vendor/maplibre-gl.js')
    B.page(path, B.layout(path, '全台互動地圖｜凶宅與房產歷史事件分布', '全台互動地圖：依縣市與 368 鄉鎮市區顯示已收錄紀錄分布，提供行政區分色、淺色街道、深色研究、年份時間軸與 2.5D 立體行政區五種模式，可依年份、類型、來源與查證等級篩選並分享查詢條件。', body,
        crumbs=None, scripts=['assets/filters.js', 'assets/gis.js'], head_extra=head, main_cls='mapmain', full=True,
        extra_js=f'<script src="{B.vsrc(path, "assets/map.js")}" defer data-lib="{lib}"></script>'))

# ---------- 輸出 ----------
def write_all():
    build_home(); B.build_cities(); B.build_events(); build_event_pages(); build_map(); B.build_stats(); B.build_guide(); B.build_methodology(); B.build_misc(); B.build_policy(); B.build_404()
    rm0 = B.RM; B.RM = RM / 'audit' / 'v4'; B.build_research(); B.RM = rm0   # 資料品質報告讀 V4 稽核（python3 -m pipeline.v4_build 之後由 v4 建置腳本執行）
    build_legal(); build_disclosures(); build_checklist(); build_articles(); build_about(); build_updates(); patch_pages()
    keep = {'data', 'geo', 'og.jpg'}
    if OUTDIR.exists():
        for p in OUTDIR.iterdir():
            if p.name in keep: continue
            shutil.rmtree(p) if p.is_dir() else p.unlink()
    OUTDIR.mkdir(parents=True, exist_ok=True)
    for path, h in B.PAGES.items():
        f = OUTDIR / path / 'index.html'; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(h, encoding='utf-8')
    shutil.copytree(SITE / 'assets', OUTDIR / 'assets', dirs_exist_ok=True, ignore=shutil.ignore_patterns('icons.svg.txt'))
    shutil.copytree(HERE / 'assets', OUTDIR / 'assets', dirs_exist_ok=True)   # V4 資產覆寫同名檔（map.js、stats.js）並加上 v4.css
    (OUTDIR / 'assets' / 'map-ph.svg').write_text(MAP_PH['svg'], encoding='utf-8')   # 地圖頁靜態預覽圖（每次依資料重畫）
    vend = OUTDIR / 'assets' / 'vendor'; vend.mkdir(parents=True, exist_ok=True); nm = RM / 'node_modules'
    for a, b in (('maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.js'), ('maplibre-gl/dist/maplibre-gl.css', 'maplibre-gl.css'), ('echarts/dist/echarts.min.js', 'echarts.min.js'),
                 ('maplibre-gl/LICENSE.txt', 'MAPLIBRE-LICENSE.txt'), ('echarts/LICENSE', 'ECHARTS-LICENSE.txt'), ('lucide-static/LICENSE', 'LUCIDE-LICENSE.txt')):
        shutil.copy(nm / a, vend / b)
    (OUTDIR / 'data' / 'search.json').write_text(B.J(B.build_search_index()), encoding='utf-8')
    idx_pages = [p for p, h in B.PAGES.items() if 'noindex' not in h[:2600] and p != '404/']
    if PRODUCTION:
        sm = ''.join(f'<url><loc>{B.BASE_URL}{p}</loc><lastmod>{B.TODAY}</lastmod></url>' for p in sorted(idx_pages))
        (OUTDIR / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{sm}</urlset>', encoding='utf-8')
    print(f'V4 pages={len(B.PAGES)} indexable={len(idx_pages)} out={OUTDIR} production={PRODUCTION} version={VERSION}')

if __name__ == '__main__':
    write_all()
