"""V4 資料口徑、實價登錄分組、司法研究，以及兩個網站資料夾（正式站、預覽站）的檢查。python3 -m pytest -q tests/test_v4.py
哪個資料夾是哪一版，看 site/PRODUCTION_EDITION 與 site/PREVIEW_EDITION；版型相關的檢查只對該版本的資料夾跑。"""
import hashlib, json, re, pathlib, collections, sys
import pytest
RM = pathlib.Path(__file__).resolve().parent.parent
REPO = RM.parent
sys.path.insert(0, str(RM))
from pipeline import registry_import as R, administrative_areas as AA  # noqa: E402
SITES = {'risk-map': (RM / 'site/PRODUCTION_EDITION').read_text().strip(), 'risk-map-preview': (RM / 'site/PREVIEW_EDITION').read_text().strip()}
def roots(edition): return [REPO / 'public' / r for r, e in SITES.items() if e == edition and (REPO / 'public' / r / 'data/v4.json').exists()]
METHOD = re.compile(r'燒炭|上吊|自縊|跳樓|跳下|仰藥|喝農藥|割腕')

def load(p): return json.loads(pathlib.Path(p).read_text(encoding='utf-8'))

@pytest.fixture(scope='module')
def lvr(): return load(RM / 'data/raw/lvr_disclosures.json')

def test_registry_v3_grouping_unchanged(lvr):
    """正式站（V3）的分組規則不變：同門牌字串合併。"""
    assert len(R.group_rows(lvr, False)) == len(R.to_events(lvr, AA.build()[1]))

def test_registry_by_unit_splits_floors(lvr):
    """V4：門牌相同但移轉層次不同的交易各自成一筆，互相標示相關；同戶別多筆交易仍為一筆。"""
    _, towns = AA.build()
    ev = R.to_events(lvr, towns, by_unit=True)
    assert sum(len(e['registry']) for e in ev) == len(lvr['rows'])
    assert len(ev) >= len(R.group_rows(lvr, False))
    for e in ev:
        floors = {re.sub(r'\s+', '', R.half(x['floor'] or '')) for x in e['registry']}
        assert len(floors) == 1, e['event_id']
        for r in e['related_ids']: assert r != e['event_id']
    ids = collections.Counter(e['event_id'] for e in ev); assert max(ids.values()) == 1

def test_registry_merge_log_and_decisions(lvr):
    log = R.merge_log(lvr, {'decisions': {}})
    assert all(g['status'] in ('pending_review', 'split_v4') for g in log)
    first = next(g for g in log if g['status'] == 'pending_review')
    _, towns = AA.build()
    n0 = len(R.to_events(lvr, towns, by_unit=True))
    n1 = len(R.to_events(lvr, towns, by_unit=True, decisions={'decisions': {first['serials'][1]: {'action': 'split'}}}))
    assert n1 == n0 + 1   # 人工決定 split 會多出一筆；刪掉決定即可回復

def test_judicial_cases_fields_and_privacy():
    d = load(RM / 'data/raw/judicial_cases.json')
    need = ('id', 'court', 'case_no', 'case_type', 'level', 'date', 'topics', 'issue', 'claims', 'facts', 'reasoning', 'result', 'laws', 'finality', 'source_url', 'checked', 'limits')
    topics = {'不動產非自然死亡爭議', '買賣告知義務', '租賃告知義務', '不動產瑕疵', '房屋價值減損', '契約解除', '損害賠償', '法拍公告特殊事項', '專有部分與公共空間'}
    assert len(d['cases']) >= 1
    for c in d['cases']:
        for k in need: assert c.get(k), (c['id'], k)
        assert c['source_url'].startswith('https://judgment.judicial.gov.tw/'), c['id']
        assert set(c['topics']) <= topics, c['id']
        assert re.match(r'\d{4}-\d\d-\d\d$', c['date'])
        text = ' '.join(c[k] for k in ('issue', 'claims', 'facts', 'reasoning', 'result', 'limits'))
        assert not METHOD.search(text), (c['id'], METHOD.search(text)[0])
        assert not re.search(r'[○ＯＸ]{1,3}[先小]|[路街]\d+號|\d+樓', text), c['id']   # 不寫姓名、門牌、樓層

@pytest.mark.parametrize('root', ['risk-map', 'risk-map-preview'])
def test_release_is_one_batch(root):
    """頁面、資料檔與 manifest 必須是同一批（2026-12-22 到 12-30 曾經不一致）。測試本身不可以寫進 public/。"""
    sys.path.insert(0, str(RM / 'site'))
    import release_check
    if not (REPO / 'public' / root / 'data/v4.json').exists(): pytest.skip(f'{root} 尚未建置')
    bad = release_check.check(REPO / 'public' / root)
    assert not bad, '\n'.join(bad)

@pytest.mark.parametrize('root', roots('v7') + roots('v8'), ids=lambda p: p.name)
def test_v4_numbers_consistent(root):
    v = load(root / 'data/v4.json'); k = v['kpi']; idx = load(root / 'data/index.json'); agg = load(root / 'data/aggregates.json')
    assert k['records'] == k['incidents'] + k['registry_units'] == len(idx['rows']) == agg['totals']['events']
    assert sum(y['count'] for y in v['incident_by_year']) + v['incident_year_unknown'] == k['incidents']
    assert v['disclosure_year_unknown'] == k['registry_units']
    assert sum(v['disclosure_by_trade_year'].values()) == k['registry_transactions']
    assert k['judicial_cases'] == len(load(root / 'data/judicial.json')['cases'])
    man = load(root / 'data/manifest.json'); assert man['edition'] == 'v4' and 'v4.json' in man['files']

def root_exists(u):
    """母站根目錄連結要對應到實際存在的 Astro 頁或 public 檔案（不建立假連結）。"""
    u = u.split('?')[0].split('#')[0]
    if u in ('/', ''): return (REPO / 'src/pages/index.astro').exists()
    if (REPO / 'public' / u.lstrip('/')).exists(): return True
    p = REPO / 'src/pages' / u.strip('/')
    return p.with_suffix('.astro').exists() or (p / 'index.astro').exists() or p.is_dir()

@pytest.mark.parametrize('root', roots('v7'), ids=lambda p: p.name)
class TestV7Site:
    def test_home_kpis_match_data(self, root):
        v = load(root / 'data/v4.json'); h = (root / 'index.html').read_text(encoding='utf-8')
        for n in (v['kpi']['records'], v['kpi']['registry_units'], v['kpi']['judicial_cases']):
            assert f'>{n:,}<' in h, n
        assert '年份未知' in h and '不能再相加' in h
        # V7 四項核心統計：全部收錄、已確認住宅相關、交易揭露、縣市索引（由資料計算，不寫死）
        k = re.findall(r'<a class="kc" href="[^"]+"><small>([^<]+)</small><span class="kv"><b class="num">([\d,]+)</b>', h)
        assert [t for t, _ in k] == ['全部收錄紀錄', '已確認住宅相關', '交易揭露紀錄', '縣市索引'], k
        assert [int(n.replace(',', '')) for _, n in k] == [v['kpi']['records'], v['kpi']['residential'], v['kpi']['registry_units'], 22], k
        # 首屏地圖：22 縣市都有統計標記與真實行政區界，並標示「非事故位置」
        assert h.count('<g class="mk" data-code=') == 22 and h.count('<path class="cty" data-code=') == 22 and '非事故位置' in h

    def test_map_and_stats_defer_heavy_libraries(self, root):
        """手機載入速度：地圖頁首屏是靜態分色預覽圖；MapLibre、ECharts 不放在 <script> 標籤，畫面出來後才由 map.js／stats.js 載入。"""
        for page, lib, js in (('map/', 'maplibre-gl.js', 'map.js'), ('statistics/', 'echarts.min.js', 'stats.js')):
            h = (root / page / 'index.html').read_text(encoding='utf-8')
            assert not re.search(r'<script src="[^"]*' + re.escape(lib), h), page
            m = re.search(r'<script src="[^"]*/' + re.escape(js) + r'\?v=\w+" defer data-lib="([^"]+)"', h); assert m, page
            assert (root / page / m[1].split('?')[0]).resolve().exists(), m[1]
        h = (root / 'map/index.html').read_text(encoding='utf-8')
        m = re.search(r'<img id="mph" class="mph" src="([^"]+)" width="\d+" height="\d+" alt="[^"]+" fetchpriority="high">', h); assert m
        svg = (root / 'map' / m[1].split('?')[0]).resolve()
        assert svg.exists() and svg.stat().st_size < 40000
        t = svg.read_text(encoding='utf-8'); assert t.count('<path ') >= 19 and 'prefers-color-scheme:dark' in t

    def test_branded_and_robots(self, root):
        pages = list(root.glob('**/index.html')); prod = root.name == 'risk-map'
        assert len(pages) > 1000
        for f in pages[:400] + [root / 'index.html', root / 'legal/index.html', root / 'disclosures/index.html']:
            h = f.read_text(encoding='utf-8')
            assert prod or 'name="robots" content="noindex' in h, f
            # V7：母品牌入口整合在頁首（by SIMON HC ASSET → 品牌中心），旗下品牌列在頁尾與選單
            assert 'class="byhc" href="/brands/"' in h and 'by SIMON HC ASSET' in h and 'class="fbrands"' in h, f
        assert (root / 'sitemap.xml').exists() == prod

    def test_links_resolve(self, root):
        """站內相對連結都要指到存在的檔案。"""
        bad = []
        for f in [root / x / 'index.html' for x in ('', 'about', 'legal', 'disclosures', 'checklist', 'updates', 'statistics', 'methodology', 'guide', 'city/taipei', 'map')] + list((root / 'guide').glob('*/index.html')) + list((root / 'legal').glob('*/index.html'))[:3]:
            for u in re.findall(r'href="([^"#]+)"', f.read_text(encoding='utf-8')):
                if u.startswith(('http', 'mailto:')): continue
                if u.startswith('/'):
                    if not root_exists(u): bad.append((f.relative_to(root).as_posix(), u))
                    continue
                t = (f.parent / u.split('?')[0]).resolve()
                if not (t.exists() or (t / 'index.html').exists()): bad.append((f.relative_to(root).as_posix(), u))
        assert not bad, bad[:10]

    def test_no_method_words_in_public_text(self, root):
        for f in [root / 'legal/index.html'] + list((root / 'legal').glob('*/index.html')) + list((root / 'guide').glob('*/index.html')) + [root / 'checklist/index.html', root / 'disclosures/index.html']:
            txt = re.sub(r'<[^>]+>', ' ', f.read_text(encoding='utf-8')); txt = re.sub(r'〔方式不顯示〕', '', txt)
            assert not METHOD.search(txt), (f, METHOD.search(txt)[0])

# ---------- V8 ----------
FLOOR = r'(?<![○\d至、])(?:地下)?(?:\d{1,2}|[一二三四五六七八九十]{1,3})樓(?!層|梯|板|高(?!處)|鐵皮|加蓋|是|為|以上|社區|大樓|公寓|透天)'
PRIVATE = {'門牌': re.compile(r'(?:路|街|大道|段|巷|弄)\s*\d[\d之\-]*\s*號(?!線|道|公路|出口|公車|高速|碼頭|橋|隧道)'), '巷弄': re.compile(r'\d+\s*[巷弄](?!口)'), '室號': re.compile(r'\d{3,4}\s*室(?!內)'),
           '方式': re.compile(METHOD.pattern + r'|服毒|吞藥'), '手機': re.compile(r'(?<!\d)(?<!字第)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)')}
def plain(h): return re.sub(r'<[^>]+>', ' ', re.sub(r'<script[^>]*src=[^>]*></script>|<style[\s\S]*?</style>', '', h))

@pytest.fixture(scope='module')
def pages8():
    return {r: {p.relative_to(r).as_posix(): p.read_text(encoding='utf-8') for p in r.glob('**/index.html')} for r in roots('v8')}

@pytest.mark.parametrize('root', roots('v8'), ids=lambda p: p.name)
class TestV8Site:
    def test_home_numbers_come_from_data(self, root, pages8):
        k = load(root / 'data/v4.json')['kpi']; h = pages8[root]['index.html']
        got = [int(x.replace(',', '')) for x in re.findall(r'<a href="[^"]+"><span>[^<]+</span><b>([\d,]+)<small>', h[h.index('<div class="kp8"'):])[:4]]
        assert got == [k['incidents'], k['registry_units'], k['residential'], k['judicial_cases']]
        assert '不能相加' in h and '不是事故位置' in h and '查無紀錄也不代表沒有事故' in h
        a = json.loads(re.search(r'<script type="application/json" id="wsData">(.*?)</script>', h, re.S)[1])
        assert len(a['c']) == 22 and sum(len(c['t']) for c in a['c'].values()) == 368 and [sum(c['k'][i] for c in a['c'].values()) for i in range(3)] == a['tot'] == [k['records'], k['residential'], k['registry_units']]

    def test_every_page_brand_version_robots(self, root, pages8):
        ver = load(root / 'data/manifest.json')['version']; prod = root.name == 'risk-map'; assert len(pages8[root]) > 5000
        for f, h in pages8[root].items():
            assert '<b>凶宅研究所</b><small>PROPERTY INCIDENT INSTITUTE</small>' in h and '<b>SIMON HC ASSET</b>' in h and f"v:'{ver}'" in h, f
            assert prod or 'name="robots" content="noindex' in h[:1200], f
            assert 'snapshot.json' not in h and 'demotiles' not in h, f
        assert (root / 'sitemap.xml').exists() == prod

    def test_links_and_files_resolve(self, root, pages8):
        """每一頁的站內連結、樣式、程式都存在；母站連結對應到真的頁面。"""
        bad, seen, rooted = [], {}, {}
        for f, h in pages8[root].items():
            d = (root / f).parent
            for u in set(re.findall(r'(?:href|src)="([^"#]+)"', h)):
                if u.startswith(('http', 'mailto:', 'data:')): continue
                u = u.split('?')[0]
                if u.startswith('/'):
                    if u not in rooted: rooted[u] = root_exists(u)
                    if not rooted[u]: bad.append((f, u))
                    continue
                t = (d / u).resolve(); ok = seen.get(t)
                if ok is None: ok = seen[t] = t.is_file() or (t / 'index.html').is_file()
                if not ok: bad.append((f, u))
        assert not bad, bad[:10]

    def test_assets_are_hashed_and_heavy_libs_deferred(self, root, pages8):
        for f in (root / 'assets').rglob('*'):
            m = re.search(r'\.([0-9a-f]{10})\.(?:js|css|svg)$', f.name)
            if m: assert hashlib.sha256(f.read_bytes()).hexdigest()[:10] == m[1], f
        h = pages8[root]['map/index.html']; assert not re.search(r'<(?:script|link)[^>]+(?:src|href)="[^"]*maplibre', h); gl = json.loads(re.search(r'RM\.gl=(\{.*?\})</script>', h)[1])
        assert all((root / 'map' / u).resolve().is_file() for u in gl.values())
        h = pages8[root]['statistics/index.html']; assert not re.search(r'<script src="[^"]*echarts', h); m = re.search(r'data-lib="([^"]+echarts[^"]+)"', h); assert (root / 'statistics' / m[1]).resolve().is_file()

    def test_privacy_every_public_file(self, root, pages8):
        """頁面、公開 JSON、CSV 都沒有門牌、巷弄、室號、方式、手機；事件文字與來源標題沒有樓層；實價登錄只到路段與月份。"""
        bad = []; texts = {f: plain(h) for f, h in pages8[root].items()}
        for f in list((root / 'data').rglob('*.json')) + list((root / 'data').rglob('*.csv')): texts[f.relative_to(root).as_posix()] = re.sub(r'https?://[^"\s,]+', '', f.read_text(encoding='utf-8'))
        for f, t in texts.items():
            t = t.replace('跳樓逃生', '')      # 火場逃生，不是自殺方式
            for k, p in PRIVATE.items():
                m = p.search(t)
                if m: bad.append((k, f, t[max(0, m.start() - 20):m.end() + 12]))
        assert not bad, bad[:8]
        ev = [e for p in (root / 'data/events').glob('*.json') for e in load(p)]
        for e in ev:
            for t in [e['public_summary'], e['public_location_label']] + [s['title'] for s in e['sources'] if '案件編號' not in s['title']]:
                t = re.sub(r'一樓|騎樓|頂樓|[\d一二三四五六七八九十]+層樓', '', t); m = re.search(FLOOR, t)
                assert not m, (e['event_id'], t[max(0, m.start() - 20):m.end() + 10])
            for x in e['sources']: assert x['kind'] != 'news' or x['title'].startswith('（'), (e['event_id'], x['title'])      # 新聞標題一律中性寫法，不照抄原標題
            assert not re.search(r'另搜|\.py|本站不寫', e['caveat'] or ''), (e['event_id'], e['caveat'])      # 資料限制只留讀者需要的，不放搜尋次數與程式檔名
            if e['source_type'] == 'registry':
                assert e['location_precision'] in ('road', 'district', 'city') and re.fullmatch(r'\d{4}-\d\d', e['event_date']), e['event_id']
                for r in e['registry']: assert not (r['floor'] or r['total_floors'] or r['price'] or r['serial'] or r['target']), e['event_id']

    def test_public_logs_have_no_working_notes(self, root):
        v = load(root / 'data/v4.json')
        for c in v['corrections']: assert set(c) == {'date', 'event_id', 'label', 'action', 'reason'} and len(c['action']) < 60 and len(c['reason']) < 30, c
        for r in v['runs']: assert not {'scope', 'cost', 'note'} & set(r) and '（' not in r['task'], r

    def test_withdrawn_and_merged_leave_a_note(self, root, pages8):
        """撤下或併入別筆的紀錄留一頁說明，不留原本的內容（直接刪掉的話，正式站會拿 30 天內的舊頁出來）。"""
        gone = load(RM / 'data/withdrawn.json'); ev = [e for p in (root / 'data/events').glob('*.json') for e in load(p)]; ids = {e['event_id'] for e in ev}
        merged = {m: e['event_id'] for e in ev for m in e.get('merged_from') or [] if m != e['event_id'] and m not in ids}
        for i in set(gone) - ids: h = pages8[root][f'event/{i}/index.html']; assert 'data-tombstone="withdrawn"' in h and 'noindex' in h and '<dl class="fa8">' not in h, i
        for i, to in merged.items(): h = pages8[root][f'event/{i}/index.html']; assert 'data-tombstone' in h and f'event/{to}/' in h, i
