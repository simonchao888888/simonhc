import json, os, unittest
from datetime import date
from pathlib import Path
os.environ["FIN_ENV"] = "test"
from pipeline import ai, events, parsers, newsletter, indicators  # noqa: E402
from pipeline.common import DATA, ALLOWED_HOSTS, FetchError, fetch, mask, save  # noqa: E402

F = Path(__file__).parent / "fixtures"


class Parsers(unittest.TestCase):
    def test_rss_and_timezone(self):
        items = parsers.rss((F / "fed.xml").read_bytes())
        self.assertEqual(len(items), 2)  # 空標題、壞日期被排除
        self.assertTrue(items[0]["published"].startswith("2026-12-10T03:00:00+08:00"))  # UTC→台北

    def test_rss_invalid(self):
        with self.assertRaises(ValueError):
            parsers.rss(b"<html>not rss")

    def test_url_normalize_removes_tracking(self):
        a = parsers.norm_url("https://WWW.Federalreserve.gov/x.htm?utm_source=a&b=1#top")
        self.assertEqual(a, "https://www.federalreserve.gov/x.htm?b=1")

    def test_fred_csv_missing_values(self):
        d = parsers.fred_csv((F / "fred_range.csv").read_bytes())
        self.assertEqual(d["DFEDTARU"][-1], ("2026-01-02", None))
        with self.assertRaises(ValueError):
            parsers.fred_csv(b"foo,bar\n1,2\n")

    def test_cbc_rates_sorted_newest_first(self):
        rows = parsers.cbc_rates_html((F / "cbc_rates.html").read_bytes())
        self.assertEqual(rows[0], {"date": "2024-03-22", "rediscount": 2.0, "secured": 2.375, "short": 4.25})
        with self.assertRaises(ValueError):
            parsers.cbc_rates_html("<html>改版</html>".encode())

    def test_consumer_loans_roc_month(self):
        rows = parsers.consumer_loans_csv((F / "loans.csv").read_bytes())
        self.assertEqual(rows[-1], ("2025-08", 9912345.0))

    def test_list_html(self):
        raw = '<a href="/tw/cp-302-1-a.html">中央銀行理監事聯席會議決議新聞稿</a> 2026-12-18 <a href="https://evil.example/x">外站連結標題很長很長</a>'.encode()
        out = parsers.list_html(raw, "https://www.cbc.gov.tw/tw/lp-302-1.html")
        self.assertEqual(len(out), 1); self.assertEqual(out[0]["published"][:10], "2026-12-18")


class TaiwanParsers(unittest.TestCase):
    def test_five_banks(self):
        t = "中央銀行公布115年10月五大銀行新承做放款加權平均利率：購屋貸款利率為2.198%，較上月上升0.012個百分點"
        self.assertEqual(parsers.five_banks_mortgage_rate(t), 2.198)
        self.assertEqual(parsers.roc_title_month("115年10月五大銀行新承做放款平均利率"), "2026-10")
        self.assertIsNone(parsers.five_banks_mortgage_rate("資本支出貸款利率 2.5%"))


class Transforms(unittest.TestCase):
    def test_yoy(self):
        self.assertEqual(indicators._yoy([("2025-01-01", 100.0), ("2026-01-01", 102.7)]), [("2026-01-01", 2.7)])

    def test_range_never_collapsed(self):
        ind = next(i for i in json.loads((Path(__file__).parents[1] / "sources.json").read_text())["indicators"] if i["id"] == "fed_target")
        self.assertEqual(ind["kind"], "range")


class Security(unittest.TestCase):
    def test_ssrf_blocks_unlisted_and_http(self):
        with self.assertRaises(FetchError):
            fetch("https://169.254.169.254/latest/meta-data")
        with self.assertRaises(FetchError):
            fetch("http://www.federalreserve.gov/feeds/press_all.xml")
        self.assertNotIn("localhost", ALLOWED_HOSTS)

    def test_mask(self):
        self.assertNotIn("a@b.com", mask("user a@b.com failed"))
        self.assertNotIn("abcdef123456", mask("sk-ant-abcdef123456xyz"))


class AISchema(unittest.TestCase):
    good = {"title_zh": "聯準會維持利率", "background": "", "related_tools": [], "event_name": "x", "institution": "Fed", "published_date": "2026-12-09", "effective_date": None, "source_url": "https://x",
            "key_numbers": [{"label": "上限", "value": "3.75", "unit": "%"}], "change_before_after": None, "summary_zh": "維持 3.50% 至 3.75%",
            "principle": "", "relevance_tw_worker": "", "relevance_tech": "", "financing_impact": "", "uncertainty": "", "terms": [], "related_articles": [],
            "chart_data": None, "scores": {"financing": 90, "taiwan": 70, "credibility": 100, "education": 80, "timeliness": 100},
            "involves_policy_change": True, "involves_investment_advice": False}

    def test_valid(self):
        self.assertEqual(ai.validate(self.good), [])

    def test_invalid(self):
        bad = dict(self.good); bad.pop("summary_zh"); bad["scores"] = {"financing": 120}
        errs = ai.validate(bad)
        self.assertTrue(any("summary_zh" in e for e in errs)); self.assertTrue(any("scores" in e for e in errs))

    def test_mock_provider_end_to_end(self):
        """以替身 Provider 驗證：輸出經 Schema 驗證、相關文章／工具只留站內存在的項目、記錄用量。"""
        os.environ["ANTHROPIC_API_KEY"] = "test-key-not-real"
        out = {**self.good, "related_articles": ["mortgage-basics", "not-exist"], "related_tools": ["mortgage", "fake-tool"]}
        orig = ai._call
        ai._call = lambda prompt, system=None: (json.dumps(out, ensure_ascii=False), 1000, 300)
        try:
            r = ai.extract({"url": "https://www.federalreserve.gov/x", "title": "FOMC", "institution": "Fed", "text": "target range 3.50 3.75"}, ["mortgage-basics"])
        finally:
            ai._call = orig; os.environ.pop("ANTHROPIC_API_KEY", None)
        self.assertEqual(r["related_articles"], ["mortgage-basics"]); self.assertEqual(r["related_tools"], ["mortgage"])
        self.assertIn("_meta", r)

    def test_no_key_returns_none(self):
        for k in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY"):
            os.environ.pop(k, None)
        self.assertIsNone(ai.extract({"url": "https://x", "title": "t", "institution": "i"}, []))


class FactCheck(unittest.TestCase):
    def item(self, **ex):
        it = {"title": "FOMC statement", "url_key": "k1", "published": "2026-12-01T00:00:00+08:00", "extract": None}
        if ex:
            it["extract"] = {**AISchema.good, **ex}
        return it

    def test_green_rule_only(self):
        it = self.item(); it["title"] = "Board announces approval of application"
        self.assertEqual(events.verify(it, "Board announces approval of application by X", [])[0], "green")

    def test_policy_change_goes_yellow(self):
        tier, _ = events.verify(self.item(summary_zh="維持 3.50 至 3.75"), "target range 3-1/2 3.50 3.75 percent", [])
        self.assertEqual(tier, "yellow")

    def test_number_mismatch_red(self):
        tier, checks = events.verify(self.item(summary_zh="利率調升至 4.25"), "target range 3.50 3.75", [])
        self.assertEqual(tier, "red"); self.assertTrue(any("不一致" in c for c in checks))

    def test_rules_and_facts_recorded_separately(self):
        it = self.item(summary_zh="維持 3.50 至 3.75")
        events.verify(it, "target range 3.50 3.75 percent", [])
        self.assertTrue(it["verification"]["rules"]); self.assertTrue(it["verification"]["facts"])
        self.assertTrue(all("原文" in c or "數字" in c for c in it["verification"]["facts"]))

    def test_background_number_mismatch_red(self):
        tier, _ = events.verify(self.item(background="去年升息 5 碼至 5.50"), "target range 3.50 3.75", [])
        self.assertEqual(tier, "red")

    def test_investment_advice_red(self):
        self.assertEqual(events.verify(self.item(summary_zh="建議買進銀行股"), "x", [])[0], "red")

    def test_unreadable_source_red(self):
        self.assertEqual(events.verify(self.item(), "", [])[0], "red")

    def test_duplicate_red(self):
        self.assertEqual(events.verify(self.item(), "FOMC statement", [{"url_key": "k1"}])[0], "red")

    def test_future_date_red(self):
        it = self.item(); it["published"] = "2999-01-01"
        self.assertEqual(events.verify(it, "FOMC statement", [])[0], "red")

    def test_dedupe_similar_title(self):
        docs = [{"title": "中央銀行理監事聯席會議決議", "url": "https://www.cbc.gov.tw/a", "published": "2026-12-18"},
                {"title": "中央銀行理監事聯席會議決議 ", "url": "https://www.cbc.gov.tw/b", "published": "2026-12-18"}]
        self.assertEqual(len(events.dedupe(docs, [])), 1)

    def test_score_weights_sum(self):
        self.assertAlmostEqual(sum(events.WEIGHTS.values()), 1.0)
        self.assertEqual(events.total({k: 100 for k in events.WEIGHTS}), 100)


class Newsletter(unittest.TestCase):
    def setUp(self):
        save("events.json", {"items": [
            {"id": "g1", "title": "已查證綠色事件", "institution": "Fed", "country": "US", "published": "2026-12-08T03:00:00+08:00", "url": "https://www.federalreserve.gov/a", "tier": "green", "newsletter_candidate": True},
            {"id": "y1", "title": "未審核黃色事件", "institution": "央行", "country": "TW", "published": "2026-12-08T03:00:00+08:00", "url": "https://www.cbc.gov.tw/b", "tier": "yellow", "newsletter_candidate": False}]})
        save("indicators.json", {"items": [{"name": "美國聯邦基金目標利率區間", "unit": "%", "value": [3.5, 3.75], "period": "2026-12-01", "status": "ok"}]})
        save("calendar.json", {"items": [{"date": "2026-12-10", "title": "FOMC 會議"}]})
        save("notes.json", {"items": [{"title": "筆記", "body": "內容"}]})

    def test_excludes_unverified_and_has_required_parts(self):
        i = newsletter.build(date(2026, 12, 8))
        self.assertIn("已查證綠色事件", i["html"]); self.assertNotIn("未審核黃色事件", i["html"])
        for need in ("{{UNSUB_URL}}", "{{PREFS_URL}}", "隱私權政策", "網頁版", "3.50%–3.75%"):
            self.assertIn(need, i["html"])
        self.assertIn("{{UNSUB_URL}}", i["text"])

    def test_weekend_mode_and_no_fabrication(self):
        save("events.json", {"items": []})
        i = newsletter.build(date(2026, 12, 12))  # 週六、無新聞
        self.assertEqual(i["mode"], "knowledge_special")
        self.assertIn("沒有新的已查證", i["html"])

    def test_weekday_without_news_is_education_feature_with_quiz(self):
        save("events.json", {"items": []})
        save("quiz.json", {"items": [{"id": "q1", "article": "", "q": "測驗題目", "options": ["甲", "乙"], "answer": 1, "explain": "解說"}]})
        save("indicators.json", {"items": [{"id": "tw_rediscount", "name": "台灣央行重貼現率", "unit": "%", "freq": "event", "value": 2.0, "period": "2026-12-09", "status": "ok",
                                            "history": [{"date": "2024-03-22", "v": 2.0}]}]})
        save("instruments.json", {"items": [{"instrument_id": "pawn-gold", "name_zh_tw": "黃金典當", "name_en": "Gold Pawn", "summary": "以黃金質當。", "contract_type": "質當", "risk_dimensions": ["流當"], "is_funding_source": True},
                                             {"instrument_id": "fake-loan", "name_zh_tw": "假貸款", "name_en": "Loan Scams", "summary": "詐騙。", "contract_type": "詐騙", "risk_dimensions": ["財產損失"], "is_funding_source": False}]})
        i = newsletter.build(date(2026, 12, 9))  # 週三、沒有新聞
        self.assertEqual(i["mode"], "knowledge_feature")
        self.assertEqual(i["sections"][0]["title"], "每日融資知識")  # 教育專題放第一
        self.assertEqual([x["no"] for x in i["sections"]][:2], ["01", "02"])
        self.assertIn("今天沒有新的已查證重大官方公告", i["html"])
        self.assertIn("測驗題目", i["html"]); self.assertIn("答案：B", i["text"])
        self.assertIn("自 2024-03-22 起適用", i["html"])  # 政策利率不把擷取日當成新數據
        self.assertNotIn("2026-12-09 起適用", i["html"])
        titles = [x["title"] for x in i["sections"]]
        self.assertEqual(titles[1], "每日一種融資工具"); self.assertIn("金融槓桿風險提醒", titles)
        self.assertIn("黃金典當", i["html"]); self.assertNotIn("假貸款", i["html"])  # 高風險警示只在每月 1 日以防詐主題出現
        self.assertEqual([x["no"] for x in i["sections"]], [f"{k:02d}" for k in range(1, len(i["sections"]) + 1)])

    def test_precheck_blocks_missing_unsubscribe(self):
        from pipeline import run
        i = newsletter.build(date(2026, 12, 8))
        p = DATA / "newsletters/2026-12-08.json"
        j = json.loads(p.read_text()); j["html"] = j["html"].replace("{{UNSUB_URL}}", ""); p.write_text(json.dumps(j))
        self.assertFalse(run.precheck(date(2026, 12, 8))["ok"])



class CbcOpenData(unittest.TestCase):
    def test_month_formats_and_five_banks_table(self):
        self.assertEqual(parsers.roc_month("2025M08"), "2025-08")
        rows = [["期間", "購屋貸款", ""], ["", "金額", "利率"], ["115/09", "50,000", "2.201"], ["115/10", "52,000", "2.212"], ["*註", "", ""]]
        self.assertEqual(parsers.five_banks_from_table(rows), ("2026-10", 2.212))
        self.assertEqual(parsers.five_banks_from_table(rows, want="2026-09"), ("2026-09", 2.201))
        self.assertIsNone(parsers.five_banks_from_table(rows, want="2026-11"))

    def test_five_banks_real_attachment_layout(self):
        # 央行 115/11/20 附表實際格式：1 月寫「1151」、2–12 月只寫月份、最後一欄英文月份；年資料列要略過
        rows = [["民國年/月", "購屋貸款", "", "Yearormonth"], ["114", "769449", "2.282944", "2025"],
                ["1151", "56766", "2.327", "Jan.2026"], ["2", "36764", "2.322000000000", "Feb."],
                ["10", "72789", "2.311999999999", "Oct."], ["較上月增減", "3006", "-3.0", "MonthonMonth"]]
        self.assertEqual(parsers.five_banks_from_table(rows, want="2026-10"), ("2026-10", 2.312))
        self.assertEqual(parsers.five_banks_series(rows), {"2026-01": 2.327, "2026-02": 2.322, "2026-10": 2.312})

    def test_cbc_opendata_csv(self):
        raw = '"期間","消費者貸款-小計-原始值","消費者貸款-小計-年增率","消費者貸款-購置住宅貸款-原始值"\n"1988M01","-","-","-"\n"2026M09","11,000,000","3.1","9,912,345"\n'.encode()
        self.assertEqual(parsers.consumer_loans_csv(raw)[-1], ("2026-09", 9912345.0))


class Dgbas(unittest.TestCase):
    def test_cpi_xml(self):
        raw = '<?xml version="1.0" encoding="utf-8"?><DataSet><Obs><Item>總指數(指數基期：民國110年=100)</Item><TIME_PERIOD>2026M10</TIME_PERIOD><FREQ>M</FREQ><TYPE>原始值</TYPE><Item_VALUE>110.2</Item_VALUE></Obs><Obs><Item>總指數(指數基期：民國110年=100)</Item><TIME_PERIOD>2026M10</TIME_PERIOD><FREQ>M</FREQ><TYPE>年增率(%)</TYPE><Item_VALUE>2.31</Item_VALUE></Obs><Obs><Item>食物類</Item><TIME_PERIOD>2026M10</TIME_PERIOD><TYPE>年增率(%)</TYPE><Item_VALUE>9.9</Item_VALUE></Obs></DataSet>'.encode()
        self.assertEqual(parsers.dgbas_cpi_yoy(raw), [("2026-10", 2.31)])

    def test_roc_month_rejects_bad(self):
        self.assertIsNone(parsers.roc_month("2026"))
        self.assertIsNone(parsers.roc_month("11513"))
        self.assertEqual(parsers.roc_month("115/10"), "2026-10")


class CbcFx(unittest.TestCase):
    def test_day_api(self):
        raw = '[{"日期":"20261207","NTD_USD":"32.955"},{"日期":"20261208","NTD_USD":"32.979"},{"日期":"bad","NTD_USD":"1"}]'.encode()
        self.assertEqual(parsers.cbc_fx_day(raw)[-1], ("2026-12-08", 32.979))
        with self.assertRaises(ValueError):
            parsers.cbc_fx_day(b"[]")


class CbcMonthlyCsv(unittest.TestCase):
    def test_real_layout(self):
        raw = ('"月","股票市場股價指數(民國５５年=１００)(１９６６=１００）-億元","本國銀行逾放比率-億元","消費者物價指數年增率"\n'
               '"1991M01","-","-","-"\n"2026M09","46911","0.15","2.74"\n"2026M10","47715","-","2.33"\n').encode("utf-8")
        self.assertEqual(parsers.cbc_monthly_csv(raw, "本國銀行逾放比率"), [("2026-09", 0.15)])  # 2026M10 為 "-"：不得當作最新一期
        raw2 = '"月","隔夜-加權平均-原始值(%)","1週-加權平均-原始值(%)"\n"2026M09","0.817","1.34"\n"2026M10","0.811","1.23"\n'.encode("big5")
        self.assertEqual(parsers.cbc_monthly_csv(raw2, "隔夜-加權平均-原始值(%)")[-1], ("2026-10", 0.811))
        with self.assertRaises(ValueError):
            parsers.cbc_monthly_csv(raw2, "加權平均")  # 兩欄都符合：不猜




class Freshness(unittest.TestCase):
    def test_stale_by_frequency_and_override(self):
        from datetime import timedelta
        today = indicators.now().date()
        old = (today - timedelta(days=120)).strftime("%Y-%m")
        self.assertTrue(indicators.is_stale({"freq": "monthly", "period": old}))
        self.assertFalse(indicators.is_stale({"freq": "monthly", "period": old, "stale_days": 160}))
        self.assertTrue(indicators.is_stale({"freq": "daily", "period": (today - timedelta(days=11)).isoformat()}))
        self.assertFalse(indicators.is_stale({"freq": "event", "period": "2024-03-22"}))  # 政策利率持續有效，不以期間判斷


class RateDecisions(unittest.TestCase):
    FOMC = ("The Federal Open Market Committee approved the following statement for release by a 12-0 vote: ... The Committee decided to raise the target range "
            "for the federal funds rate by 1/4 percentage point to 4 to 4-1/4 percent, in support of the Federal Reserve's dual mandate.")

    def test_fomc_hike_parsed_verbatim(self):
        f = events.rate_decision({"source_id": "fed_monetary", "title": "Federal Reserve issues FOMC statement", "published": "2026-12-09"}, self.FOMC)
        self.assertEqual((f["action"], f["lo"], f["hi"], f["change_bp"], f["vote"]), ("升息", 4.0, 4.25, 25, "12-0"))
        self.assertIn("4.00%–4.25%", events.decision_summary(f)); self.assertIn("25 個基點", events.decision_summary(f))

    def test_fomc_hold_and_unparseable(self):
        f = events.rate_decision({"source_id": "fed_monetary", "title": "Federal Reserve issues FOMC statement"}, "the Committee decided to maintain the target range for the federal funds rate at 3-3/4 to 4 percent.")
        self.assertEqual((f["action"], f["lo"], f["hi"], f["change_bp"]), ("維持不變", 3.75, 4.0, 0))
        self.assertIsNone(events.rate_decision({"source_id": "fed_monetary", "title": "Federal Reserve issues FOMC statement"}, "no decision text"))  # 擷取不到不猜

    def test_cbc_hold(self):
        f = events.rate_decision({"source_id": "cbc_press", "title": "中央銀行理監事聯席會議決議新聞稿"}, "本行重貼現率、擔保放款融通利率及短期融通利率，分別維持年息2%、2.375%及4.25%。")
        self.assertEqual((f["action"], f["rate"]), ("維持不變", 2.0))

    def test_same_title_different_meeting_not_duplicate(self):
        known = [{"url_key": "fed/oct", "title": "Federal Reserve issues FOMC statement", "published": "2026-10-28T14:00"}]
        docs = [{"url": "https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm", "title": "Federal Reserve issues FOMC statement", "published": "2026-12-09T14:00"},
                {"url": "https://example.gov/x2", "title": "Federal Reserve issues FOMC statement", "published": "2026-10-29T09:00"}]
        out = events.dedupe(docs, known)
        self.assertEqual([d["published"][:10] for d in out], ["2026-12-09"])  # 12/9 不同會議要收；10/29 同一則轉載要擋


if __name__ == "__main__":
    unittest.main()
