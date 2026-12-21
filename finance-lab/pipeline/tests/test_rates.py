import os, unittest
from datetime import datetime, timezone
from pipeline import rates
from pipeline.common import pct

CSV = b'Date,"1 Mo","1.5 Month","2 Mo","3 Mo","4 Mo","6 Mo","1 Yr","2 Yr","3 Yr","5 Yr","7 Yr","10 Yr","20 Yr","30 Yr"\n' \
      b'12/18/2026,4.31,4.35,4.44,4.42,4.52,4.61,4.74,4.81,4.82,4.82,4.88,4.98,5.41,5.37\n' \
      b'12/17/2026,4.31,4.34,4.44,4.40,4.52,4.60,4.73,4.81,4.81,4.82,4.89,4.99,5.41,5.38\n'


class RatesTest(unittest.TestCase):
    def test_treasury_csv(self):
        r = rates.parse_treasury_csv(CSV)
        self.assertEqual(r["2026-12-18"]["10Y"], 4.98)
        self.assertEqual(r["2026-12-18"]["1M"], 4.31)
        self.assertEqual(r["2026-12-17"]["30Y"], 5.38)
        self.assertNotIn("1.5 Month", r["2026-12-18"])  # 只取本站定義的 11 個天期

    def test_treasury_rejects_bad(self):
        with self.assertRaises(ValueError):
            rates.parse_treasury_csv(b"foo,bar\n1,2\n")
        with self.assertRaises(ValueError):
            rates.parse_treasury_csv(CSV.replace(b"4.98", b"498"))

    def test_spreads_same_day(self):
        tr = {"tenors": rates.TENORS, "rows": [["2026-12-18", 4.31, 4.42, 4.61, 4.74, 4.81, 4.82, 4.82, 4.88, 4.98, 5.41, 5.37]]}
        s = {x["id"]: x for x in rates.spreads(tr)}
        self.assertEqual(s["10Y-2Y"]["value"], 0.17)
        self.assertEqual(s["10Y-3M"]["value"], 0.56)
        self.assertEqual(s["20Y-10Y"]["value"], 0.43)
        self.assertFalse(s["10Y-2Y"]["inverted"])

    def test_expected_obs_skips_weekend(self):
        sat = datetime(2026, 12, 19, 8, tzinfo=timezone.utc)  # 美東週六清晨
        self.assertEqual(rates.expected_last_obs(sat).isoformat(), "2026-12-18")
        self.assertEqual(rates._business_days_between(__import__("datetime").date(2026, 12, 24), __import__("datetime").date(2026, 12, 28)), 1)  # 12/25 休市

    def test_pct_precise(self):
        self.assertEqual(pct(2.125), "2.125%")
        self.assertEqual(pct(4.375), "4.375%")
        self.assertEqual(pct(2.5), "2.50%")
        self.assertEqual(pct(4.0), "4.00%")


if __name__ == "__main__":
    unittest.main()


class H15Test(unittest.TestCase):
    def test_nominal_only(self):
        html = (b"<table><tr><th>x</th><th>2026<br>Dec<br>16</th><th>2026<br>Dec<br>17</th><th>2026<br>Dec<br>18</th></tr>"
                b"<tr><th>Nominal 9</th></tr><tr><th>2-year</th><td>4.71</td><td>4.81</td><td>4.81</td></tr>"
                b"<tr><th>Inflation indexed 10</th></tr><tr><th>2-year</th><td>1.1</td><td>1.2</td><td>1.3</td></tr></table>")
        r = rates.parse_h15(html)
        self.assertEqual(r["2026-12-17"]["2Y"], 4.81)
        self.assertEqual(len(r), 3)
