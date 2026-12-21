"""去重引擎評估：人工標註樣本 + 官方紀錄互相比對的困難負樣本。python3 -m unittest tests.test_dedupe
標註來源：
  * real：新聞查證事件 × 同縣市前後 10 天內的官方紀錄，共 10 組，逐組閱讀來源後標註（6 重複、3 不重複、1 無法判定不計分）。
  * hard_negative：兩筆「官方案件編號不同」的官方火災，同縣市且日期相差 ≤1 天——確定不是同一事件。
    把其中一筆改寫成新聞格式（死亡人數寫進摘要），模擬最容易誤合併的情況。分兩種：保留路名／拿掉路名。
結果寫到 audit/dedupe_eval.json。"""
import json, pathlib, unittest, datetime, itertools
from pipeline.common import DATA, load
from pipeline import administrative_areas as AA, fire_data_import as F, news_ingestion as N, event_deduplicator as DD, source_verifier as SV
ROOT = pathlib.Path(__file__).resolve().parent.parent
REAL = {('hc-2024-05-cdl-fire', 'nfa-D24E26W1'): 1, ('hc-2018-04-house-fire', 'nfa-D18D08H1'): 1, ('new-2013-05-tianfu-co', 'nfan-11841'): 1,
        ('n-2022-06-tire-shop-arson', 'nfa-D22F15W1'): 1, ('n-2014-12-guanghua2-fire', 'nfa-D14L19E1'): 1, ('n-2019-10-nanya-fire', 'nfa-D19J14W1'): 1,
        ('n-2018-04-rental-found', 'nfa-D18D08H1'): 0, ('tw-2024-06-wanhua-minhe', 'nfa-A24F16E1'): 0, ('tw-2023-11-neihu-huanshan', 'nfa-A23L01J1'): 0}
UNCERTAIN = {('n-2014-09-xida-fire', 'nfa-D14I04C2')}
def v2_rule(n, o):
    """V2 的規則（對照組）：同縣市、±1 天、類型相容、行政區相同或一方未知、路名相符或一方沒有。"""
    if n['date_precision'] != 'day' or o['date_precision'] != 'day': return False
    if abs((datetime.date.fromisoformat(n['event_date']) - datetime.date.fromisoformat(o['event_date'])).days) > 1: return False
    return DD._compatible(n, o) and (not n['district_code'] or not o['district_code'] or n['district_code'] == o['district_code']) and DD.road_match(n.get('road'), o.get('road')) is not False
def as_news(o, keep_road):
    return dict(o, event_id='SYN-' + o['event_id'], road=o['road'] if keep_road else None, district_code=o['district_code'] if keep_road else None,
                public_summary=f"火警造成 {o['deaths']} 人死亡。", sources=[], tags=o['tags'])
class Dedupe(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        _, towns = AA.build()
        cls.off = F.to_events(load(DATA / 'raw/nfa_official_rows.json'), towns)
        cls.news = N.to_events(load(DATA / 'raw/news_hsinchu.json'), towns) + N.to_events(load(DATA / 'raw/news_national.json'), towns)
        for e in cls.news: SV.verify(e)
        cls.O = {o['event_id']: o for o in cls.off}; cls.Nw = {n['event_id']: n for n in cls.news}
        cls.dec = load(DATA / 'merge_decisions.json')
    def _score(self, pred, labels):
        tp = sum(1 for k, y in labels.items() if y and pred[k]); fp = sum(1 for k, y in labels.items() if not y and pred[k])
        fn = sum(1 for k, y in labels.items() if y and not pred[k])
        return dict(n=len(labels), positives=sum(labels.values()), tp=tp, fp=fp, fn=fn,
                    precision=round(tp / (tp + fp), 3) if tp + fp else None, recall=round(tp / (tp + fn), 3) if tp + fn else None)
    def test_eval(self):
        day = [o for o in self.off if o['date_precision'] == 'day' and o['event_id'].startswith('nfa-')]
        by = {}
        for o in day: by.setdefault(o['city_name'], []).append(o)
        hard = []
        for L in by.values():
            L.sort(key=lambda o: o['event_date'])
            for a, b in itertools.combinations(L, 2):
                dd = (datetime.date.fromisoformat(b['event_date']) - datetime.date.fromisoformat(a['event_date'])).days
                if dd <= 1 and a['event_id'] != b['event_id']: hard.append((a, b))
        res = {}
        # 真實標註
        real_new = {}; real_old = {}
        merged = {(n['event_id'], o['event_id']) for n, o in DD.resolve(self.news, self.off, self.dec)[0]}
        auto_only = {(n['event_id'], o['event_id']) for n, o in DD.resolve(self.news, self.off, {})[0]}
        for k in REAL:
            real_new[k] = k in merged; real_old[k] = v2_rule(self.Nw[k[0]], self.O[k[1]])
        res['real_v3_with_review'] = self._score(real_new, REAL)
        res['real_v3_auto_only'] = self._score({k: k in auto_only for k in REAL}, REAL)
        res['real_v2_rule'] = self._score(real_old, REAL)
        res['uncertain_pair_v2_merged'] = [list(k) for k in UNCERTAIN if v2_rule(self.Nw[k[0]], self.O[k[1]])]
        res['uncertain_pair_v3_merged'] = [list(k) for k in UNCERTAIN if k in merged]
        # 困難負樣本
        for name, keep in (('hard_negative_with_road', True), ('hard_negative_without_road', False)):
            v2 = v3 = 0
            for a, b in hard:
                n = as_news(a, keep)
                v2 += v2_rule(n, b)
                v3 += any(f['verdict'] == 'auto_merge' for _, o, f in DD.candidates([n], [b]))
            res[name] = dict(pairs=len(hard), v2_false_merges=v2, v3_false_merges=v3)
        (ROOT / 'audit/dedupe_eval.json').write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
        self.assertEqual(res['real_v3_with_review']['fp'], 0)
        self.assertEqual(res['real_v3_with_review']['fn'], 0)
        self.assertEqual(res['real_v3_auto_only']['fp'], 0)
        self.assertEqual(res['uncertain_pair_v3_merged'], [])
        self.assertEqual(res['hard_negative_without_road']['v3_false_merges'], 0, '沒有路名證據不得自動合併')
    def test_reversible(self):
        """刪除人工核准的決定，該組合併就會撤銷（回到待審）。"""
        dec = {k: v for k, v in self.dec.items() if not k.startswith('n-2014-12-guanghua2-fire')}
        pairs, _, pending = DD.resolve(self.news, self.off, dec)
        self.assertNotIn('n-2014-12-guanghua2-fire', {n['event_id'] for n, _ in pairs})
        self.assertIn('n-2014-12-guanghua2-fire', {p['news_id'] for p in pending})
    def test_building_confirmed_override(self):
        """公告類型與兩家報導不一致時，只有人工核對後標記 building_confirmed 的 B 級新聞才會改建物用途。"""
        n, o = self.Nw['tw-2026-10-yuchi-wenwu-home-fire'], self.O['nfan-22122']
        self.assertEqual((o['building_use'], o['residential_relevance']), ('non_residential', 'not_residential'))
        m = DD.merge(n, o); self.assertEqual((m['building_use'], m['residential_relevance'], m['verification_level']), ('residential', 'confirmed', 'A'))
        self.assertEqual(m['last_verified_at'], max(n['last_verified_at'], o['last_verified_at'])); self.assertEqual(m['created_at'], o['created_at'])
        for changed in (dict(building_confirmed=False), dict(verification_level='C')):
            self.assertEqual(DD.merge(dict(n, **changed), o)['building_use'], 'non_residential')
    def test_road_supplemented_caveat(self):
        """官方紀錄沒有路段、由 B 級新聞補上時，不得留下「只能定位到行政區」的舊註記；C 級新聞不補路段，註記要保留。"""
        n, o = self.Nw['tw-2018-02-zhongshan-linsen-n-co'], self.O['nfan-3636']
        self.assertFalse(o['road']); self.assertIn('只能定位到行政區', o['caveat'])
        m = DD.merge(n, o); self.assertEqual(m['location_precision'], 'road'); self.assertNotIn('只能定位到行政區', m['caveat'])
        c = DD.merge(dict(n, verification_level='C'), o); self.assertNotEqual(c['location_precision'], 'road'); self.assertIn('只能定位到行政區', c['caveat'])
    def test_official_corrections(self):
        """官方紀錄的建物用途只依 official_corrections.json 更正；地點、死亡人數不變，日期只有設定寫了 event_date 才變，並附上佐證來源；編號不存在要報錯。"""
        _, towns = AA.build(); rows = load(DATA / 'raw/nfa_official_rows.json'); cor = load(DATA / 'official_corrections.json')
        base = {e['event_id']: e for e in F.to_events(rows, towns)}; fixed = {e['event_id']: e for e in F.apply_corrections(F.to_events(rows, towns), cor)}
        self.assertEqual(set(base), set(fixed)); self.assertEqual({k for k in base if base[k] != fixed[k]}, set(cor))
        for k in cor:
            for f in ('event_type', 'year', 'public_location_label', 'deaths', 'cause', 'verification_level', 'created_at'): self.assertEqual(base[k][f], fixed[k][f])
            self.assertEqual(fixed[k]['event_date'], cor[k].get('event_date') or base[k]['event_date'])
            self.assertGreater(len(fixed[k]['sources']), len(base[k]['sources'])); self.assertTrue(cor[k]['reason'])
        self.assertEqual(fixed['nfa-T17I21M1']['residential_relevance'], 'not_residential')
        self.assertRaises(KeyError, F.apply_corrections, F.to_events(rows[:1], towns), {'nfa-NOPE': cor['nfa-T17I21M1']})
    def test_official_date_conflict(self):
        """月日欄和案件編號所含日期互相矛盾：沒核對過的只標到月或年並加註；當時報導證實後才改成其中一個日期，填別的日期要報錯。"""
        _, towns = AA.build(); rows = load(DATA / 'raw/nfa_official_rows.json'); cor = load(DATA / 'official_corrections.json')
        self.assertEqual(str(F.case_date('I15A20C1')), '2015-01-20'); self.assertIsNone(F.case_date('22431')); self.assertIsNone(F.case_date(None))
        raw = {e['event_id']: e for e in F.to_events(rows, towns)}; e = raw['nfa-I15B09X2']   # 月日欄 5/20、案件編號 2/9
        self.assertEqual((e['event_date'], e['date_precision']), ('2015', 'year')); self.assertIn('確切日期待核對', e['caveat'])
        self.assertEqual((raw['nfa-I15A07A1']['event_date'], raw['nfa-I15A07A1']['date_precision']), ('2015-01', 'month'))   # 1/19、1/7 同月
        self.assertEqual((raw['nfa-G15J22U1']['event_date'], raw['nfa-G15J22U1']['date_precision']), ('2015-10-22', 'day'))   # 一致的不動
        f = {e['event_id']: e for e in F.apply_corrections(F.to_events(rows, towns), cor)}['nfa-I15A20C1']
        self.assertEqual((f['event_date'], f['date_precision'], f['deaths']), ('2015-01-20', 'day', 6)); self.assertTrue(f['public_summary'].startswith('2015-01-20，')); self.assertNotIn('待核對', f['caveat'])
        self.assertRaises(AssertionError, F.apply_corrections, F.to_events(rows, towns), {'nfa-I15A20C1': dict(cor['nfa-I15A20C1'], event_date='2015-01-21')})
        # 報導證實的也可能是月日欄那一天（溪湖 2014-11-18，案件編號卻是 11-29）
        self.assertEqual(F.official_dates(raw['nfa-M14K29I1']), {'2014-11-18', '2014-11-29'}); self.assertEqual(raw['nfa-M14K29I1']['date_precision'], 'month')
        g = {e['event_id']: e for e in F.apply_corrections(F.to_events(rows, towns), cor)}['nfa-M14K29I1']
        self.assertEqual((g['event_date'], g['date_precision']), ('2014-11-18', 'day')); self.assertTrue(g['public_summary'].startswith('2014-11-18，'))
        self.assertRaises(AssertionError, F.apply_corrections, F.to_events(rows, towns), {'nfa-M14K29I1': dict(cor['nfa-M14K29I1'], event_date='2014-11-19')})
    def test_merge_no_repeated_source(self):
        """官方紀錄已依 official_corrections 附過報導、又和新聞事件合併時，同一則報導只列一次，來源標示也不重複。"""
        _, towns = AA.build(); rows = load(DATA / 'raw/nfa_official_rows.json'); cor = load(DATA / 'official_corrections.json')
        o = {e['event_id']: e for e in F.apply_corrections(F.to_events(rows, towns), cor)}['nfa-M14K29I1']
        m = DD.merge(self.Nw['tw-2014-11-xihu-haifeng-fire'], o); urls = [s['url'] for s in m['sources']]
        self.assertEqual(len(urls), len(set(urls))); self.assertEqual(m['source_label'].count('新聞查證'), 1)
        self.assertEqual((m['event_date'], m['public_location_label'], m['deaths']), ('2014-11-18', '彰化縣溪湖鎮海豐路', 1))
    def test_deaths_parser(self):
        self.assertEqual(DD.deaths_in_text('凌晨火警延燒違建樓層，2名女童罹難，屋主受傷。'), 2)
        self.assertEqual(DD.deaths_in_text('家人口角後縱火，造成同住8人死亡。'), 8)
        self.assertIsNone(DD.deaths_in_text('凌晨透天厝火警，一名住戶傷重。'))
if __name__ == '__main__': unittest.main()
