"""排程入口：python3 -m pipeline.run <stage>
stage：indicators | events | health | newsletter | precheck | send | weekly | monthly | all
每個階段獨立：單一來源或階段失敗不會中斷其他階段（結束碼只在全部失敗時為 1）。"""
from __future__ import annotations
import json, os, re, sys, urllib.request
from datetime import date, timedelta
from .media import assign as media_assign
from . import events, health, indicators, newsletter
from .common import DATA, iso, load, log, now, save, sha


def precheck(day: date) -> dict:
    """07:15 寄送前檢查：版型、必要元素、來源連結。未通過就不寄。"""
    p = DATA / f"newsletters/{day.isoformat()}.json"
    if not p.exists():
        return {"ok": False, "errors": ["今日電子報尚未產生"]}
    i = json.loads(p.read_text("utf-8"))
    errs = []
    for need in ("{{UNSUB_URL}}", "{{PREFS_URL}}", "{{OPERATOR}}", "隱私權政策", "金融教育參考", "網頁版"):
        if need not in i["html"]:
            errs.append(f"HTML 缺少：{need}")
    if "{{UNSUB_URL}}" not in i["text"]:
        errs.append("純文字版缺少退訂連結")
    if len(i["html"]) > 100_000:
        errs.append("HTML 超過 100KB（Gmail 會截斷）")
    urls = set(re.findall(r'href="(https://[^"]+)"', i["html"]))
    for e in load("events.json", {"items": []})["items"]:
        if e["id"] in i["event_ids"] and e["tier"] != "green" and e.get("review_status") != "approved":
            errs.append(f"包含未通過驗證內容：{e['id']}")
    words = len(re.sub(r"<[^>]+>", "", i["html"]))
    if words > 6000:
        errs.append("內容過長，超過 5 分鐘閱讀量")
    i["precheck"] = {"at": iso(), "ok": not errs, "errors": errs, "links": len(urls)}
    p.write_text(json.dumps(i, ensure_ascii=False, indent=1) + "\n", "utf-8")
    log("precheck", "ok" if not errs else "fail", "; ".join(errs) or f"通過，{len(urls)} 個連結")
    return i["precheck"]


def send(day: date) -> dict:
    """07:30 請 Worker 寄送。名單只存在 Worker（D1），這裡不會接觸任何 Email。
    冪等鍵 issue-YYYY-MM-DD：同一期重送時 Worker 只補寄確認未成功的收件者。"""
    p = DATA / f"newsletters/{day.isoformat()}.json"
    i = json.loads(p.read_text("utf-8"))
    if i.get("late"):
        log("send", "skipped", "本期為寄送時間後補產生的網頁版，不寄送"); return {"sent": False}
    if not i.get("precheck", {}).get("ok"):
        log("send", "blocked", "寄送前檢查未通過，今日不寄送"); return {"sent": False}
    base, tok = os.environ.get("FIN_WORKER_URL"), os.environ.get("FIN_ADMIN_TOKEN")
    if not (base and tok):
        log("send", "skipped", "未設定 FIN_WORKER_URL／FIN_ADMIN_TOKEN（一次性設定中心）"); return {"sent": False}
    body = json.dumps({"idempotency_key": f"issue-{i['date']}", "date": i["date"], "number": i["number"], "subject": i["subject"], "html": i["html"], "text": i["text"], "web_url": i["web_url"]}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/api/admin/newsletter/send", data=body, method="POST",
                                 headers={"authorization": f"Bearer {tok}", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=170) as r:
            res = json.loads(r.read())
    except Exception as e:  # noqa: BLE001
        log("send", "error", f"Worker 寄送呼叫失敗：{e}（不會自動重送全部名單）"); return {"sent": False}
    log("send", "ok" if res.get("ok") else "error", json.dumps(res, ensure_ascii=False)[:400])
    return res


def report(kind: str, day: date) -> dict:
    """每週一：金融政策週報；每月 1 日：上月金融政策及融資環境回顧。只彙整已發布事件與實際數據。"""
    start = day - timedelta(days=7) if kind == "weekly" else (day.replace(day=1) - timedelta(days=1)).replace(day=1)
    end = day - timedelta(days=1)
    evs = [e for e in load("events.json", {"items": []})["items"] if start.isoformat() <= (e.get("published") or "")[:10] <= end.isoformat()]
    inds = [i for i in load("indicators.json", {"items": []})["items"] if i.get("value") is not None]
    r = {"kind": kind, "date": day.isoformat(), "period": [start.isoformat(), end.isoformat()], "built_at": iso(),
         "title": f"金融政策{'週報' if kind == 'weekly' else '月回顧'}｜{start.isoformat()} 至 {end.isoformat()}",
         "events": [{"id": e["id"], "title": e["title"], "institution": e["institution"], "date": (e.get("published") or "")[:10], "url": e["url"], "summary": (e.get("extract") or {}).get("summary_zh")} for e in evs],
         "indicators": [{"name": i["name"], "value": i["value"], "unit": i["unit"], "period": i["period"]} for i in inds]}
    save(f"reports/{kind}-{day.isoformat()}.json", r)
    log(kind, "ok", f"{len(evs)} 則事件")
    return r


def probe() -> dict:
    """端點探勘：下載候選官方開放資料的詮釋資料與前 15 行，寫入 probe.json，供人工確認格式後撰寫解析器。"""
    from . import parsers
    from .common import fetch
    out = {}
    for ds in ("9158", "6019", "6549"):
        try:
            urls = parsers.datagov_meta(fetch(f"https://data.gov.tw/api/v2/rest/dataset/{ds}", accept="application/json"))
            head = fetch(urls[0], accept="*/*")[:4000]
            for enc in ("utf-8-sig", "big5", "cp950"):
                try:
                    txt = head.decode(enc); break
                except UnicodeDecodeError:
                    txt = head.decode("utf-8", "replace")
            out[ds] = {"urls": urls[:5], "head": txt.splitlines()[:15]}
        except Exception as e:  # noqa: BLE001
            out[ds] = {"error": str(e)[:300]}
    save("probe.json", {"at": iso(), "datasets": out})
    return {k: ("ok" if "head" in v else v["error"][:80]) for k, v in out.items()}


def main(argv: list[str]) -> int:
    stage = argv[0] if argv else "all"
    day = date.fromisoformat(argv[1]) if len(argv) > 1 else now().date()
    results, fails = {}, 0
    plan = {"all": ["indicators", "events", "calendar", "media", "newsletter", "precheck", "probe"], "daily": ["indicators", "events", "calendar", "media", "newsletter", "precheck"],
            "events": ["events", "calendar", "media"]}.get(stage, [stage])
    for st in plan:
        try:
            results[st] = {"indicators": indicators.run, "events": events.run, "calendar": lambda: __import__("pipeline.calendar_watch", fromlist=["run"]).run(),
                           "newsletter": lambda: {k: v for k, v in newsletter.build(day).items() if k in ("number", "mode", "subject")},
                           "precheck": lambda: precheck(day), "send": lambda: send(day),
                           "weekly": lambda: report("weekly", day), "monthly": lambda: report("monthly", day),
                           "health": lambda: {"sources": len(health.summary())}, "probe": probe, "media": media_assign.run, "banks": lambda: __import__("pipeline.banks", fromlist=["run"]).run()}[st]()
        except Exception as e:  # noqa: BLE001
            fails += 1
            log(st, "error", f"{type(e).__name__}: {e}")
            results[st] = {"error": str(e)}
    # 事件驅動：15 分鐘排程發現新的官方利率決議時，不等下一次每日擷取，立即更新政策利率、殖利率與全球央行資料
    if (results.get("events") or {}).get("rate_decisions") and "indicators" not in plan:
        try:
            results["indicators_priority"] = indicators.run()
            log("indicators", "ok", "偵測到新的官方利率決議，已優先更新數據")
        except Exception as e:  # noqa: BLE001
            log("indicators", "error", f"優先更新失敗：{type(e).__name__}: {e}")
    # 自我修復：GitHub 排程常延遲或略過 06:30 的電子報工作（2026-12-10～12-14 連續 5 天沒有產生）。
    # 任何一次擷取工作（每 15 分鐘的 events 最可靠）發現「台北時間已過 05:00、今天的電子報還不存在」就補產生。
    # 07:20 以後補產生的只發布網頁版並標示，不會被當成已寄出（寄送仍只由 07:30 的寄送工作負責）。
    if stage in ("events", "indicators", "collect") and argv[1:] == []:
        t = now()
        if t.hour >= 5 and not (DATA / "newsletters" / f"{t.date().isoformat()}.json").exists():
            try:
                r = newsletter.build(t.date(), late=(t.hour, t.minute) >= (7, 20))
                results["newsletter_selfheal"] = {k: r.get(k) for k in ("number", "mode", "subject", "late")}
                results["precheck"] = precheck(t.date())
                log("newsletter", "warn", f"排程未產生今日電子報，由 {stage} 工作自動補產生第 {r.get('number')} 期")
            except Exception as e:  # noqa: BLE001
                log("newsletter", "error", f"自動補產生失敗：{type(e).__name__}: {e}")
    save("sources_health_view.json", {"updated_at": iso(), "items": health.summary()})
    jobs = load("automation_jobs.json", [])
    jobs.append({"at": iso(), "stage": stage, "day": day.isoformat(), "ok": fails == 0, "results": json.loads(json.dumps(results, default=str))})
    save("automation_jobs.json", jobs[-200:])
    print(json.dumps(results, ensure_ascii=False, default=str)[:3000])
    return 1 if fails and fails == len(plan) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
