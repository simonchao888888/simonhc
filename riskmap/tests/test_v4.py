"""V4 資料口徑、實價登錄分組、司法研究與預覽版網站的檢查。python3 -m pytest -q tests/test_v4.py"""
import json, re, pathlib, collections, sys
import pytest
RM = pathlib.Path(__file__).resolve().parent.parent
REPO = RM.parent
sys.path.insert(0, str(RM))
from pipeline import registry_import as R, administrative_areas as AA  # noqa: E402
PREV = REPO / 'public' / 'risk-map-preview'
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

@pytest.mark.skipif(not (PREV / 'data/v4.json').exists(), reason='預覽版尚未建置（bash site/v4/build.sh）')
class TestPreview:
    def test_v4_numbers_consistent(self):
        v = load(PREV / 'data/v4.json'); k = v['kpi']; idx = load(PREV / 'data/index.json'); agg = load(PREV / 'data/aggregates.json')
        assert k['records'] == k['incidents'] + k['registry_units'] == len(idx['rows']) == agg['totals']['events']
        assert sum(y['count'] for y in v['incident_by_year']) + v['incident_year_unknown'] == k['incidents']
        assert v['disclosure_year_unknown'] == k['registry_units']
        assert sum(v['disclosure_by_trade_year'].values()) == k['registry_transactions']
        assert k['judicial_cases'] == len(load(PREV / 'data/judicial.json')['cases'])
        man = load(PREV / 'data/manifest.json'); assert man['edition'] == 'v4' and 'v4.json' in man['files']

    def test_home_kpis_match_data(self):
        v = load(PREV / 'data/v4.json'); h = (PREV / 'index.html').read_text(encoding='utf-8')
        for n in (v['kpi']['records'], v['kpi']['registry_units'], v['kpi']['judicial_cases']):
            assert f'>{n:,}<' in h, n
        assert '年份未知' in h and '不能再相加' in h
        # V7 四項核心統計：全部收錄、已確認住宅相關、交易揭露、縣市索引（由資料計算，不寫死）
        k = re.findall(r'<a class="kc" href="[^"]+"><small>([^<]+)</small><span class="kv"><b class="num">([\d,]+)</b>', h)
        assert [t for t, _ in k] == ['全部收錄紀錄', '已確認住宅相關', '交易揭露紀錄', '縣市索引'], k
        assert [int(n.replace(',', '')) for _, n in k] == [v['kpi']['records'], v['kpi']['residential'], v['kpi']['registry_units'], 22], k
        # 首屏地圖：22 縣市都有統計標記與真實行政區界，並標示「非事故位置」
        assert h.count('<g class="mk" data-code=') == 22 and h.count('<path class="cty" data-code=') == 22 and '非事故位置' in h

    def test_map_and_stats_defer_heavy_libraries(self):
        """手機載入速度：地圖頁首屏是靜態分色預覽圖；MapLibre、ECharts 不放在 <script> 標籤，畫面出來後才由 map.js／stats.js 載入。"""
        for page, lib, js in (('map/', 'maplibre-gl.js', 'map.js'), ('statistics/', 'echarts.min.js', 'stats.js')):
            h = (PREV / page / 'index.html').read_text(encoding='utf-8')
            assert not re.search(r'<script src="[^"]*' + re.escape(lib), h), page
            m = re.search(r'<script src="[^"]*/' + re.escape(js) + r'\?v=\w+" defer data-lib="([^"]+)"', h); assert m, page
            assert (PREV / page / m[1].split('?')[0]).resolve().exists(), m[1]
        h = (PREV / 'map/index.html').read_text(encoding='utf-8')
        m = re.search(r'<img id="mph" class="mph" src="([^"]+)" width="\d+" height="\d+" alt="[^"]+" fetchpriority="high">', h); assert m
        svg = (PREV / 'map' / m[1].split('?')[0]).resolve()
        assert svg.exists() and svg.stat().st_size < 40000
        t = svg.read_text(encoding='utf-8'); assert t.count('<path ') >= 19 and 'prefers-color-scheme:dark' in t

    def test_preview_is_noindex_and_branded(self):
        pages = list(PREV.glob('**/index.html'))
        assert len(pages) > 1000
        for f in pages[:400] + [PREV / 'index.html', PREV / 'legal/index.html', PREV / 'disclosures/index.html']:
            h = f.read_text(encoding='utf-8')
            assert 'name="robots" content="noindex' in h, f
            # V7：母品牌入口整合在頁首（by SIMON HC ASSET → 品牌中心），旗下品牌列在頁尾與選單
            assert 'class="byhc" href="/brands/"' in h and 'by SIMON HC ASSET' in h and 'class="fbrands"' in h, f
        assert not (PREV / 'sitemap.xml').exists()

    def test_links_resolve(self):
        """站內相對連結都要指到存在的檔案；母站根目錄連結要對應到實際存在的 Astro 頁或 public 檔案（不建立假連結）。"""
        reg = load(REPO / 'src/data/brand-registry.json')
        ok_root = {'/', '/visits.js', '/founder.jpg'} | {re.sub(r'^https://simonhc\.com', '', b['canonical_url']) for b in reg['brands'] if b['status'] == 'live'} | {'/brands/', '/brands/founder/'}
        def root_exists(u):
            u = u.split('?')[0].split('#')[0]
            if u in ('/', ''): return (REPO / 'src/pages/index.astro').exists()
            if (REPO / 'public' / u.lstrip('/')).exists(): return True
            p = REPO / 'src/pages' / u.strip('/')
            return p.with_suffix('.astro').exists() or (p / 'index.astro').exists() or p.is_dir()
        bad = []
        for f in [PREV / 'index.html', PREV / 'about/index.html', PREV / 'legal/index.html', PREV / 'disclosures/index.html', PREV / 'checklist/index.html', PREV / 'updates/index.html',
                  PREV / 'statistics/index.html', PREV / 'methodology/index.html', PREV / 'guide/index.html', PREV / 'city/taipei/index.html', PREV / 'map/index.html'] + list((PREV / 'guide').glob('*/index.html')) + list((PREV / 'legal').glob('*/index.html'))[:3]:
            h = f.read_text(encoding='utf-8')
            for u in re.findall(r'href="([^"#]+)"', h):
                if u.startswith(('http', 'mailto:')): continue
                if u.startswith('/'):
                    if not root_exists(u): bad.append((f.relative_to(PREV).as_posix(), u))
                    continue
                t = (f.parent / u.split('?')[0]).resolve()
                if not (t.exists() or (t / 'index.html').exists()): bad.append((f.relative_to(PREV).as_posix(), u))
        assert not bad, bad[:10]

    def test_no_method_words_in_public_text(self):
        for f in [PREV / 'legal/index.html'] + list((PREV / 'legal').glob('*/index.html')) + list((PREV / 'guide').glob('*/index.html')) + [PREV / 'checklist/index.html', PREV / 'disclosures/index.html']:
            txt = re.sub(r'<[^>]+>', ' ', f.read_text(encoding='utf-8'))
            txt = re.sub(r'〔方式不顯示〕', '', txt)
            assert not METHOD.search(txt), (f, METHOD.search(txt)[0])
