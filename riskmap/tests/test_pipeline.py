import unittest, json, sqlite3, pathlib, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT))
from pipeline import source_connector as SC, location_normalizer as LN, privacy_filter as PF, source_verifier as SV, run
# 建置測試寫到暫存資料夾。2026-12-22 到 12-30 這裡直接寫進 public/risk-map/data，把正式站剛建好的資料檔（V4 分組）換成舊分組，
# 頁面寫 5,268 筆、地圖與列表讀到 5,264 筆。測試不可以寫進 public/。
PUB = pathlib.Path(tempfile.mkdtemp(prefix='riskmap-test-')) / 'data'
class Notices(unittest.TestCase):
    def row(self, t, pd): return SC.notice_to_row(dict(id=1, title=t, published=pd))
    def test_month_day_and_count(self):
        r, rv = self.row('【住宅火災】【7日29日02:58桃園市龜山區萬壽路一段住宅火災，已撲滅，1人死亡】', '2025-07-29')
        self.assertEqual((r[1], r[2], r[3], r[4], r[6]), ('桃園市', '龜山區', '萬壽路一段', '0729', 1)); self.assertFalse(rv)
    def test_age_not_counted(self):
        r, _ = self.row('【住宅火災】【3日13:06高雄市楠梓區大學二十九路住宅火災，已撲滅，1女(80歲)明顯死亡】初(結)報', '2026-04-04'); self.assertEqual(r[6], 1)
    def test_rescued_not_counted(self):
        r, _ = self.row('【店面火災】【31日06:05臺中市太平區中興路店面火災，已撲滅，救出5人(2人急救無效宣告死亡，3人於加護病房治療中)】', '2025-08-01')
        self.assertEqual((r[1], r[4], r[6]), ('台中市', '0731', 2))
    def test_lane_removed(self):
        r, _ = self.row('【住宅火災】【2日02:38基隆市仁愛區成功一路118巷住宅火災，已撲滅，1男明顯死亡未送醫】', '2025-01-02'); self.assertEqual(r[3], '成功一路')
    def test_suicide_excluded(self):
        self.assertIsNone(self.row('【火災-疑似自殺】【3日20:02臺南市北門區某處1民眾疑似自殺死亡】', '2026-12-04'))
    def test_no_death_excluded(self):
        self.assertIsNone(self.row('【住宅火災】【3日14:23臺北市大同區重慶北路三段205巷住宅火災，已撲滅，無傷亡】', '2026-12-04'))
    def test_two_districts_flagged(self):
        _, rv = self.row('【住宅火災】【6日15:54臺北市信義區大安區基隆路三段住宅火災，已撲滅，1女明顯死亡未送醫】', '2026-08-06'); self.assertTrue(rv)
    def test_list_parser(self):
        html = '<tr>\n<td><a href="https://www.nfa.gov.tw/cht/index.php?code=list&flag=detail&ids=22&article_id=22431" title="x">【住宅火災】【3日12:35雲林縣虎尾鎮中興路住宅火災，已撲滅，救出3男送醫皆宣告死亡】更新結報</a></td>\n<td>救災救護指揮中心</td>\n<td class="center" nowrap>115-12-04</td>\n</tr>'
        n = SC.parse_notice_list(html); self.assertEqual(n[0]['id'], 22431); self.assertEqual(n[0]['published'], '2026-12-04')
        self.assertEqual(SC.notice_to_row(n[0])[0][6], 3)
    def test_save_notices(self):
        import tempfile, pathlib as P
        from pipeline import run as RUN
        row = '<tr>\n<td><a href="x?article_id={}">【住宅火災】【3日12:35雲林縣虎尾鎮中興路住宅火災】</a></td>\n<td>x</td>\n<td>115-12-04</td>\n</tr>'
        pages = {1: [3, 2], 2: [2, 1], 3: [1]}; old = SC.http_get
        SC.http_get = lambda u: ''.join(row.format(i) for i in pages.get(int(u.split('page=')[1]), [])).encode()
        try:
            out = P.Path(tempfile.mkdtemp()) / 'n.json'; self.assertEqual(RUN.save_notices(9, out), 3)
            self.assertEqual([n['id'] for n in RUN.load(out)], [1, 2, 3])
        finally: SC.http_get = old
class Normalize(unittest.TestCase):
    def test_road(self):
        self.assertEqual(LN.road('美港村美港路1巷'), '美港村美港路'); self.assertEqual(LN.road('民生路50號2樓'), '民生路')
        self.assertEqual(LN.road('清白巷'), '清白巷'); self.assertEqual(LN.road('－'), '')
    def test_fire_csv(self):
        txt = '縣市,鄉_鎮_市_區,街_路段,火災案件編號,報案時間,到達時間,起火原因,死亡人數,受傷人數\n臺中市,西區,華美西街1段,E24A01A1,113-01-01 00:01,113-01-01 00:05,電氣因素,1,0\n高雄市,彌陀區,仁愛街,B24A06G1,113-01-06 06:44,x,自殺,1,0\n臺北市,萬華區,桂林路,A22A01A1,111-01-01 00:11,x,菸蒂,0,0\n'
        self.assertEqual(SC.parse_fire_csv(txt), [[2024, '台中市', '西區', '華美西街1段', '0101', '電氣因素', 1, 'E24A01A1'], [2024, '高雄市', '彌陀區', '仁愛街', '0106', '自殺', 1, 'B24A06G1']])
        # 自殺／自焚原因統一寫「自殺」，不留方式
        self.assertEqual(SC.parse_fire_csv(txt.replace(',自殺,', ',自殺-其他-燒炭,'))[1][5], '自殺')

    def test_suicide_type_and_no_method_in_public(self):
        import json, re
        from pipeline import event_classifier as EC
        self.assertEqual(EC.official_type('自殺'), 'suicide')
        self.assertEqual(EC.news_type({'type': '自殺', 'kind': '住宅'}), 'suicide')
        d = json.load(open(ROOT / '../public/risk-map/data/index.json'))
        C = {c: i for i, c in enumerate(d['columns'])}
        rows = [r for r in d['rows'] if r[C['type']] == 'suicide']
        self.assertGreater(len(rows), 300)
        for r in rows:
            for k in ('label', 'summary', 'caveat', 'cause'):
                self.assertIsNone(re.search(r'(?<!意外)(?<!不慎)(燒炭|上吊|自縊|跳樓|仰藥|喝農藥|割腕|自焚)', str(r[C[k]] or '')), r)
class Governance(unittest.TestCase):
    def test_privacy(self):
        e = dict(event_id='x', public_location_label='某市某路12號3樓', public_summary='', caveat='', verification_level='A', location_precision='road', publication_status='published')
        self.assertTrue(PF.check_event(e))
    def test_privacy_registry_only(self):
        base = dict(event_id='x', public_location_label='某市某路12號3樓', public_summary='', caveat='', verification_level='A', location_precision='address', publication_status='published')
        ok = dict(base, source_type='registry', sources=[dict(kind='official_registry')])
        self.assertFalse(PF.check_event(ok), '政府登錄資料可以照原文顯示門牌')
        self.assertTrue(PF.check_event(dict(base, source_type='registry', sources=[dict(kind='news')])), '來源不是政府登錄資料就不能用 registry')
        self.assertTrue(PF.check_event(dict(base, source_type='news', sources=[dict(kind='news')])), '新聞事件不得出現門牌')
        self.assertTrue(PF.check_event(dict(base, public_location_label='某市某路', community=dict(name='某社區5號'), source_type='news', sources=[])), '社區名稱欄不得夾帶門牌')
    def test_registry_import(self):
        from pipeline import registry_import as RI
        self.assertEqual(RI.half('臺北市１２號Ａ棟，三樓'), '台北市12號A棟，三樓')
        self.assertNotIn('燒炭', RI.public_note('曾發生燒炭自殺')); self.assertIn('意外墜樓', RI.public_note('凶宅：意外墜樓'))
        towns = {('桃園市', '蘆竹區'): dict(name='蘆竹區', code='x')}
        self.assertEqual(RI.district('桃園市', '蘆竹鄉', towns)['name'], '蘆竹區')
        rows = [dict(serial='S1', kind='sale', season='110S1', city='桃園市', dist='蘆竹鄉', target='房地', addr='六福路２１０號', trade_date='2021-01-05', floor='六層', floors='六層', btype='公寓(5樓含以下無電梯)', use='住家用', built=None, area_m2=None, price=100, note='凶宅', label='D'),
                dict(serial='S2', kind='sale', season='112S1', city='桃園市', dist='蘆竹鄉', target='房地', addr='六福路210號', trade_date='2023-01-05', floor='六層', floors='六層', btype='公寓(5樓含以下無電梯)', use='住家用', built=None, area_m2=None, price=90, note='疑似凶宅', label='S')]
        ev = RI.to_events(dict(rows=rows), towns)
        self.assertEqual(len(ev), 1, '同一門牌合併'); e = ev[0]
        self.assertEqual((e['public_location_label'], e['year'], e['date_precision'], e['event_date'], e['residential_relevance'], e['tags']), ('桃園市蘆竹區六福路210號', None, 'transaction_date', '2023-01-05', 'confirmed', []))
        self.assertEqual(len(e['registry']), 2); self.assertFalse(PF.check_event(e))
    def test_same_outlet_not_independent(self):
        s = [dict(publisher='聯合新聞網', kind='news'), dict(publisher='聯合報', kind='news')]; self.assertEqual(SV.independent_count(s), 1)
        s.append(dict(publisher='中央社（經中時轉載）', kind='news')); self.assertEqual(SV.independent_count(s), 2)
class PublishedData(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.report = run.build(PUB)
    def test_counts_reconcile(self):
        idx = json.loads((PUB / 'index.json').read_text())['rows']; agg = json.loads((PUB / 'aggregates.json').read_text())
        shards = sum(len(json.loads(p.read_text())) for p in (PUB / 'events').glob('*.json'))
        self.assertEqual(len(idx), agg['totals']['events']); self.assertEqual(shards, len(idx))
        self.assertEqual(sum(c['total'] for c in agg['by_city']), len(idx))
        self.assertEqual(len({r[0] for r in idx}), len(idx), '事件編號重複')
        self.assertEqual(len(self.report['merged_pairs']), agg['totals']['merged'])
    def test_address_only_from_registry(self):
        import re
        pat = re.compile(r'\d+\s*號|\d+\s*樓(?!梯)')
        for p in (PUB / 'events').glob('*.json'):
            for e in json.loads(p.read_text()):
                if e['source_type'] == 'registry':
                    self.assertEqual(e['location_precision'], 'address'); self.assertTrue(e['registry']); self.assertIsNone(e['year'])
                    self.assertTrue(all(s['kind'] == 'official_registry' for s in e['sources']))
                    for x in e['registry']: self.assertIsNone(re.search(r'(?<!意外)(?<!不慎)(燒炭|上吊|自縊|跳樓|墜樓|仰藥|喝農藥)', x['note']), x['note'])
                else:
                    self.assertNotEqual(e['location_precision'], 'address')
                    self.assertIsNone(pat.search(e['public_location_label'] + e['public_summary']), e['event_id'])
    def test_no_forbidden_and_no_review(self):
        for p in (PUB / 'events').glob('*.json'):
            for e in json.loads(p.read_text()):
                self.assertEqual(PF.check_event(e), [], e['event_id'])
                self.assertNotEqual(e['verification_level'], 'D')
    def test_368_index(self):
        a = json.loads((PUB / 'areas.json').read_text()); self.assertEqual((len(a['counties']), len(a['towns'])), (22, 368))
    def test_db_constraints(self):
        db = sqlite3.connect(':memory:'); db.executescript((ROOT / 'migrations/0001_riskmap_init.sql').read_text())
        a = json.loads((PUB / 'areas.json').read_text())
        for c in a['counties']: db.execute('insert into administrative_areas values (?,?,?,?,?,?)', (c['code'], 'city', c['name'], c['en'], None, c['slug']))
        for t in a['towns']: db.execute('insert into administrative_areas values (?,?,?,?,?,?)', (t['code'], 'district', t['name'], t['en'], t['city_code'], None))
        n = 0
        for p in (PUB / 'events').glob('*.json'):
            for e in json.loads(p.read_text()):
                db.execute('insert into events values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (e['event_id'], e['event_type'], e['event_date'], e['date_precision'], e['year'], e['city_code'], e['district_code'], e['public_location_label'], e['location_precision'], e['building_use'], e['space_type'], e['residential_relevance'], e['verification_level'], e['source_type'], e['cause'], e['deaths'], e['public_summary'], e['caveat'], e['legal_status'], e['publication_status'], e['created_at'], e['updated_at'], e['last_verified_at']))
                for s in e['sources']: db.execute('insert into event_sources (event_id,publisher,title,url,published_date,kind) values (?,?,?,?,?,?)', (e['event_id'], s['publisher'], s['title'], s['url'], s['date'], s['kind']))
                n += 1
        self.assertEqual(db.execute('select count(*) from events').fetchone()[0], n)
if __name__ == '__main__': unittest.main(verbosity=1)
