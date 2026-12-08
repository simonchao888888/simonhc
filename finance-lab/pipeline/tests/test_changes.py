"""pipeline.changes：只有時間戳／分數／執行紀錄變動時不算實質變動（避免每 15 分鐘 commit 一次）。"""
import json, os, subprocess, tempfile, unittest
from pathlib import Path

from pipeline import changes

EV = {"updated_at": "2026-12-08T13:40:23+08:00", "items": [
    {"id": "a", "title": "金管會新聞稿", "url": "https://www.fsc.gov.tw/a", "collected_at": "2026-12-08T13:12:00+08:00", "score": 82.2, "scores": {"freshness": 20}},
    {"id": "b", "title": "央行統計", "url": "https://www.cbc.gov.tw/b", "collected_at": "2026-12-08T13:12:00+08:00", "score": 63.8, "scores": {"freshness": 18}}]}


def dump(o):
    return json.dumps(o, ensure_ascii=False)


class MeaningfulTest(unittest.TestCase):
    def test_timestamps_scores_and_order_are_not_meaningful(self):
        new = json.loads(dump(EV))
        new["updated_at"] = "2026-12-08T13:55:01+08:00"
        for it in new["items"]:
            it["collected_at"] = "2026-12-08T13:55:00+08:00"; it["score"] -= 3; it["scores"]["freshness"] -= 3
        new["items"].reverse()   # 依分數重新排序
        self.assertFalse(changes.meaningful("src/data/events.json", dump(EV), dump(new)))

    def test_new_or_edited_event_is_meaningful(self):
        new = json.loads(dump(EV)); new["items"].append({"id": "c", "title": "Fed 利率決策", "url": "https://www.federalreserve.gov/c"})
        self.assertTrue(changes.meaningful("src/data/events.json", dump(EV), dump(new)))
        new2 = json.loads(dump(EV)); new2["items"][0]["title"] = "金管會新聞稿（更正）"
        self.assertTrue(changes.meaningful("src/data/events.json", dump(EV), dump(new2)))

    def test_logs_never_meaningful_but_new_files_are(self):
        self.assertFalse(changes.meaningful("src/data/automation_log.json", "[]", '[{"at":"x"}]'))
        self.assertFalse(changes.meaningful("src/data/automation_jobs.json", None, "[]"))
        self.assertTrue(changes.meaningful("src/data/newsletters/2026-12-09.json", None, "{}"))

    def test_source_health_only_status_matters(self):
        old = {"fed": {"health_status": "ok", "last_success_at": "t1", "retry_count": 0}}
        same = {"fed": {"health_status": "ok", "last_success_at": "t2", "retry_count": 1}}
        broke = {"fed": {"health_status": "error", "last_success_at": "t1", "retry_count": 3}}
        self.assertFalse(changes.meaningful("src/data/sources_health.json", dump(old), dump(same)))
        self.assertTrue(changes.meaningful("src/data/sources_health.json", dump(old), dump(broke)))

    def test_indicator_value_change_is_meaningful(self):
        old = {"updated_at": "t1", "items": [{"id": "us_cpi", "value": [3.1], "period": "2026-10", "fetched_at": "t1"}]}
        same = {"updated_at": "t2", "items": [{"id": "us_cpi", "value": [3.1], "period": "2026-10", "fetched_at": "t2"}]}
        moved = {"updated_at": "t2", "items": [{"id": "us_cpi", "value": [3.0], "period": "2026-11", "fetched_at": "t2"}]}
        self.assertFalse(changes.meaningful("src/data/indicators.json", dump(old), dump(same)))
        self.assertTrue(changes.meaningful("src/data/indicators.json", dump(old), dump(moved)))


class GitIntegrationTest(unittest.TestCase):
    """在暫存 git repo 中模擬：commit 一版 → 改時間戳 → git add → 判斷。"""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.cwd = os.getcwd()
        root = Path(self.tmp.name)
        (root / "finance-lab" / "src" / "data").mkdir(parents=True)
        self.data = root / "finance-lab" / "src" / "data"
        (self.data / "events.json").write_text(dump(EV), "utf-8")
        (self.data / "automation_jobs.json").write_text("[]", "utf-8")
        g = lambda *a: subprocess.run(["git", *a], cwd=root, check=True, capture_output=True)
        g("init", "-q"); g("config", "user.email", "t@example.com"); g("config", "user.name", "t")
        g("add", "-A"); g("commit", "-qm", "init")
        self.git = g
        os.chdir(root / "finance-lab")

    def tearDown(self):
        os.chdir(self.cwd)
        self.tmp.cleanup()

    def test_only_timestamps(self):
        ev = json.loads(dump(EV)); ev["updated_at"] = "later"; ev["items"][0]["score"] = 1
        (self.data / "events.json").write_text(dump(ev), "utf-8")
        (self.data / "automation_jobs.json").write_text('[{"at":"later"}]', "utf-8")
        self.git("add", "-A")
        ok, why = changes.has_meaningful_changes()
        self.assertFalse(ok, why)

    def test_new_event_and_new_file(self):
        ev = json.loads(dump(EV)); ev["items"].append({"id": "z", "title": "新公告", "url": "https://www.cbc.gov.tw/z"})
        (self.data / "events.json").write_text(dump(ev), "utf-8")
        (self.data / "reports").mkdir()
        (self.data / "reports" / "weekly-2026-12-14.json").write_text("{}", "utf-8")
        self.git("add", "-A")
        ok, why = changes.has_meaningful_changes()
        self.assertTrue(ok)
        self.assertIn("M src/data/events.json", why)
        self.assertIn("A src/data/reports/weekly-2026-12-14.json", why)


if __name__ == "__main__":
    unittest.main()
