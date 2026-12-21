"""核心經濟數據：擷取 → 轉換 → 保留修訂版本 → 輸出 src/data/indicators.json。
來源失效時保留上一次成功的資料，並以 stale 標記延遲狀態；絕不以模擬數據補位。"""
from __future__ import annotations
import re, urllib.parse
from datetime import date
from . import parsers
from .common import DATA, REG, ROOT, FetchError, fetch, iso, load, log, now, save
from .health import record

FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={series}&cosd={start}"
# 超過這個天數仍無新一期資料，就標示「資料延遲」（政策利率屬事件型：數值持續有效，以擷取時間判斷）
class NoUpdate(Exception):
    """官方來源連線正常，只是還沒有新一期資料（例如月資料新聞稿尚未發布）：沿用上一期，不算故障。"""


STALE_DAYS = {"daily": 10, "monthly": 100, "quarterly": 200}  # 個別指標可在 sources.json 以 stale_days 覆寫（例如逾放比官方本來就落後 2 個月）


def _yoy(obs: list[tuple[str, float]]) -> list[tuple[str, float]]:
    m = {d[:7]: v for d, v in obs}
    out = []
    for d, v in obs:
        y, mo = int(d[:4]), d[5:7]
        prev = m.get(f"{y - 1:04d}-{mo}")
        if prev:
            out.append((d, round((v / prev - 1) * 100, 2)))
    return out


def _diff(obs):
    return [(obs[i][0], round(obs[i][1] - obs[i - 1][1], 1)) for i in range(1, len(obs))]


def _monthly_last(obs):
    m = {}
    for d, v in obs:
        m[d[:7]] = (d, v)
    return [m[k] for k in sorted(m)]


def fetch_fred(series: list[str], start: str) -> dict:
    try:
        out = parsers.fred_csv(fetch(FRED.format(series=",".join(series), start=start), accept="text/csv"))
    except (FetchError, ValueError) as e:
        record("fred_csv", False, str(e))
        raise
    record("fred_csv", True)
    return out


CODES = {"cbc_fx_api": "央行 OpenData FTDOpenData_Day（備援 FRED DEXTAUS）", "cbc_press": "央行新聞稿附表：五大銀行新承做放款利率—購屋貸款",
         "cbc_rates_page": "央行貼放利率頁：重貼現率", "dgbas_opendata": "主計總處 CPI 開放資料（data.gov.tw 6019）：總指數年增率",
         "datagov_consumer_loans": "央行 EF99M01.csv：消費者貸款-購置住宅貸款-原始值"}


def code_of(ind: dict) -> str:
    if ind["source_id"] == "treasury_csv":
        return f'U.S. Treasury Par Yield Curve：{ind["tenor"]}（備援 FRED {", ".join(ind.get("fallback_series") or [])}）'
    if ind["source_id"] == "bls_api":
        return f'BLS {ind["bls"]}（備援 FRED {", ".join(ind.get("fallback_series") or [])}）'
    if ind["source_id"] == "nyfed_api":
        return "NY Fed EFFR（備援 FRED EFFR）"
    if ind["source_id"] == "fred_csv":
        return "FRED " + ", ".join(ind["series"])
    if ind.get("csv"):
        return f'央行 {ind["csv"].rsplit("/", 1)[-1]}：{ind["column"]}'
    return CODES.get(ind["source_id"], ind["source_id"])


def _apply_fomc(out: dict) -> None:
    """FRED 的目標區間序列通常晚 1–2 天更新。若本站已收錄更新的 FOMC 聲明（規則擷取、數字逐字取自原文），
    以聲明為準，並註明來源；生效日為聲明隔日（Fed 慣例：effective 次一日）。"""
    from datetime import date, timedelta
    evs = [e for e in load("events.json", {"items": []})["items"] if (e.get("decision") or {}).get("bank") == "Fed"]
    if not evs:
        return
    d = max(evs, key=lambda e: e["decision"]["published"])["decision"]
    try:
        eff = (date.fromisoformat(d["published"]) + timedelta(days=1)).isoformat()
    except ValueError:
        return
    hist = out.get("history") or []
    if hist and eff > hist[-1]["date"] and [d["lo"], d["hi"]] != out.get("value"):
        hist.append({"date": eff, "lo": d["lo"], "hi": d["hi"]})
        out.update(value=[d["lo"], d["hi"]], period=eff, history=hist[-24:],
                   note=f"依 {d['published']} FOMC 聲明更新（FRED 尚未更新此序列）：{d['quote'][:120]}")


def build_one(ind: dict, prev: dict | None) -> dict:
    start = f"{date.today().year - 6}-01-01"
    out = {k: ind[k] for k in ("id", "name", "unit", "kind", "freq", "origin", "page", "explain", "group", "release") if k in ind}
    out["series_code"] = code_of(ind)
    if ind.get("pending"):
        out.update(status="pending", note="機器可讀的官方端點尚未完成驗證，暫不顯示數值（見 BLOCKERS.md）。")
        return out
    sid = ind["source_id"]
    if sid == "fred_csv" and ind["id"] == "fed_target":
        # 政策決議以 Federal Reserve 官方 FOMC 聲明為主來源；FRED 只提供歷史序列。FRED 失敗時沿用既有歷史並套用最新聲明。
        try:
            data = fetch_fred(ind["series"], start)
        except (FetchError, ValueError):
            if not (prev and prev.get("history")):
                raise
            out.update(value=prev["value"], period=prev["period"], history=prev["history"], origin="Federal Reserve FOMC 聲明（歷史序列：FRED，暫時無法連線）")
            _apply_fomc(out)
            data = None
        if data is None:
            pass
        else:
            lo = [(d, v) for d, v in data[ind["series"][0]] if v is not None]
            hi = dict((d, v) for d, v in data[ind["series"][1]] if v is not None)
            pts = [(d, v, hi.get(d)) for d, v in lo if hi.get(d) is not None]
            changes = [p for i, p in enumerate(pts) if i == 0 or (p[1], p[2]) != (pts[i - 1][1], pts[i - 1][2])]
            last = pts[-1]
            out.update(value=[last[1], last[2]], period=last[0], history=[{"date": d, "lo": a, "hi": b} for d, a, b in changes[-24:]])
            _apply_fomc(out)
    elif sid == "fred_csv":
        data = fetch_fred(ind["series"], start)
        if ind["kind"] == "range":
            lo = [(d, v) for d, v in data[ind["series"][0]] if v is not None]
            hi = dict((d, v) for d, v in data[ind["series"][1]] if v is not None)
            pts = [(d, v, hi.get(d)) for d, v in lo if hi.get(d) is not None]
            changes = [p for i, p in enumerate(pts) if i == 0 or (p[1], p[2]) != (pts[i - 1][1], pts[i - 1][2])]
            last = pts[-1]
            out.update(value=[last[1], last[2]], period=last[0], history=[{"date": d, "lo": a, "hi": b} for d, a, b in changes[-24:]])
            if ind["id"] == "fed_target":
                _apply_fomc(out)
        else:
            obs = [(d, v) for d, v in data[ind["series"][0]] if v is not None]
            if ind["freq"] == "daily":
                hist = _monthly_last(obs)
                last = obs[-1]
            else:
                hist = obs
            if ind["transform"] == "yoy":
                hist = _yoy(hist)
            elif ind["transform"] == "diff":
                hist = _diff(hist)
            last = hist[-1] if ind["freq"] != "daily" else last
            out.update(value=last[1], period=last[0], history=[{"date": d, "v": v} for d, v in hist[-36:]])
    elif sid == "treasury_csv":
        from .rates import TENORS
        tr = load("treasury.json", {})
        if not tr.get("rows"):
            raise ValueError("treasury.json 尚無資料")
        idx = {t: i + 1 for i, t in enumerate(TENORS)}
        if "-" in ind["tenor"]:
            a, b = ind["tenor"].split("-")
            obs = [(r[0], round(r[idx[a]] - r[idx[b]], 2)) for r in tr["rows"] if r[idx[a]] is not None and r[idx[b]] is not None]
        else:
            obs = [(r[0], r[idx[ind["tenor"]]]) for r in tr["rows"] if r[idx[ind["tenor"]]] is not None]
        if not obs:
            raise ValueError(f"treasury.json 沒有 {ind['tenor']} 資料")
        out.update(value=obs[-1][1], period=obs[-1][0], source_url=tr.get("source_url"), data_source=tr.get("source"),
                   history=[{"date": d, "v": v} for d, v in _monthly_last(obs)[-36:]])
        if tr.get("status") in ("delayed", "source_error"):
            out["note"] = f"財政部資料最新為 {tr['last_date']}（預期 {tr['expected_date']}）。"
    elif sid == "bls_api":
        from .rates import bls
        obs = (bls({}) or {}).get(ind["bls"]) or []
        if len(obs) < 13:
            obs = [(d, v) for d, v in fetch_fred(ind["fallback_series"], start)[ind["fallback_series"][0]] if v is not None]
            out["origin"] = ind["origin"].replace("BLS 官方 API；FRED 為備援", "經 FRED；BLS 官方 API 暫時無法取得")
        hist = _yoy(obs) if ind["transform"] == "yoy" else _diff(obs) if ind["transform"] == "diff" else obs
        out.update(value=hist[-1][1], period=hist[-1][0], history=[{"date": d, "v": v} for d, v in hist[-36:]])
    elif sid == "nyfed_api":
        from .rates import effr
        e = effr()
        if not e:
            obs = [(d, v) for d, v in fetch_fred(ind["fallback_series"], start)[ind["fallback_series"][0]] if v is not None]
            e = {"value": obs[-1][1], "period": obs[-1][0], "history": [{"date": d, "v": v} for d, v in obs]}
            out["origin"] = "FRED（紐約聯準銀行 EFFR；官方 API 暫時無法取得）"
        out.update(value=e["value"], period=e["period"], history=[{"date": d, "v": v} for d, v in _monthly_last([(h["date"], h["v"]) for h in e["history"]])[-36:]])
    elif sid == "cbc_rates_page":
        try:
            rows = parsers.cbc_rates_html(fetch("https://www.cbc.gov.tw/tw/lp-370-1.html", accept="text/html"))
            record("cbc_rates_page", True)
        except (FetchError, ValueError) as e:
            record("cbc_rates_page", False, str(e))
            raise
        out.update(value=rows[0]["rediscount"], period=rows[0]["date"],
                   extra={"secured": rows[0]["secured"], "short": rows[0]["short"]},
                   history=[{"date": r["date"], "v": r["rediscount"]} for r in reversed(rows[:16])])
    elif sid == "cbc_press" and ind["id"] == "tw_mortgage_rate":
        # 央行每月新聞稿「○○年○月五大銀行新承做放款平均利率」：從新聞列表找最新一則，讀原文取「購屋貸款」利率
        raw = fetch("https://www.cbc.gov.tw/tw/lp-302-1.html", accept="text/html")
        items = [i for i in parsers.list_html(raw, "https://www.cbc.gov.tw/tw/lp-302-1.html", must=r"/tw/cp-302-") if "五大銀行新承做放款" in i["title"]]
        if not items:
            if prev and prev.get("value") is not None:
                raise NoUpdate("新聞列表第一頁沒有新的『五大銀行新承做放款』新聞稿，沿用最近一期官方數值")
            raise ValueError("新聞列表第一頁沒有『五大銀行新承做放款』新聞稿")
        t = items[0]
        page = fetch(t["url"], accept="text/html").decode("utf-8", "replace")
        rate = parsers.five_banks_mortgage_rate(parsers.clean(page))
        ym = parsers.roc_title_month(t["title"])
        series = None
        if rate is None:  # 新聞稿內文只寫總平均，購屋貸款利率在附件表格
            for dl in dict.fromkeys(re.findall(r'href="([^"]*dl-\d+-[0-9a-f]+\.html)"', page)):  # 附件連結可能是相對路徑
                raw = fetch(urllib.parse.urljoin(t["url"], dl), accept="*/*")
                if raw[:2] == b"PK":
                    table = parsers.five_banks_series(parsers.xlsx_rows(raw))
                    if ym in table:
                        rate = table[ym]
                        series = table  # 附表含歷年各月，直接補齊歷史
                        break
        if rate is None or not ym:
            raise ValueError(f"無法從新聞稿解析購屋貸款利率：{t['url']}")
        hist = [h for h in (prev or {}).get("history", []) if h["date"] != ym] + [{"date": ym, "v": rate}]
        if series:
            hist = [{"date": d, "v": v} for d, v in sorted(series.items()) if d <= ym]
        out.update(value=rate, period=ym, source_url=t["url"], history=sorted(hist, key=lambda h: h["date"])[-36:])
    elif sid == "dgbas_opendata" and ind["id"] == "tw_cpi":
        urls = parsers.datagov_meta(fetch("https://data.gov.tw/api/v2/rest/dataset/6019", accept="application/json"))
        rows = parsers.dgbas_cpi_yoy(fetch(urls[0], accept="*/*"))
        out.update(value=rows[-1][1], period=rows[-1][0], history=[{"date": d, "v": v} for d, v in rows[-36:]])
    elif sid == "datagov_consumer_loans":
        urls = parsers.datagov_meta(fetch("https://data.gov.tw/api/v2/rest/dataset/6549", accept="application/json"))
        csv_url = next((u for u in urls if "csv" in u.lower()), urls[0])
        rows = parsers.consumer_loans_csv(fetch(csv_url, accept="*/*"))  # 央行伺服器對 Accept: text/csv 回 406
        out.update(value=round(rows[-1][1] / 100, 0), period=rows[-1][0], history=[{"date": d, "v": round(v / 100, 0)} for d, v in rows[-36:]])
    elif sid == "cbc_fx_api":
        # 台北外匯市場銀行間收盤匯率（央行 OpenData API）；取不到時改用 FRED 並標註來源
        try:
            obs = parsers.cbc_fx_day(fetch("https://cpx.cbc.gov.tw/api/OpenData/FTDOpenData_Day", accept="application/json"))
            out["source_url"] = "https://data.gov.tw/dataset/7232"
        except (FetchError, ValueError) as e:
            log("indicators", "warn", f"usd_twd 央行匯率 API 失敗，改用 FRED：{e}")
            obs = [(d, v) for d, v in fetch_fred(ind["fallback_series"], start)[ind["fallback_series"][0]] if v is not None]
            out.update(origin="Federal Reserve H.10（經 FRED；央行資料暫時無法取得）", source_url="https://fred.stlouisfed.org/series/DEXTAUS")
        hist = _monthly_last(obs)
        out.update(value=obs[-1][1], period=obs[-1][0], history=[{"date": d, "v": v} for d, v in hist[-36:]])
    elif sid == "cbc_opendata_csv":
        # 央行經研處 OpenData 月資料（https://www.cbc.gov.tw/public/data/OpenData/經研處/*.csv，政府資料開放授權）
        rows = parsers.cbc_monthly_csv(fetch(ind["csv"], accept="*/*"), ind["column"])
        k = ind.get("scale", 1)
        rows = [(d, round(v * k, 3)) for d, v in rows]
        out.update(value=rows[-1][1], period=rows[-1][0], source_url=ind["csv"], history=[{"date": d, "v": v} for d, v in rows[-36:]])
    else:
        raise ValueError(f"未支援的來源 {sid}")
    out["status"] = "ok"
    out["fetched_at"] = iso()
    # 修訂紀錄：同一期數值改變時保留舊值
    revs = (prev or {}).get("revisions", [])
    if prev and prev.get("period") == out.get("period") and prev.get("value") != out.get("value"):
        revs.append({"period": prev["period"], "old": prev["value"], "new": out["value"], "detected_at": iso()})
    out["revisions"] = revs[-20:]
    return out


def is_stale(ind: dict) -> bool:
    if not ind.get("period") or ind["freq"] == "event":
        return False
    d = date.fromisoformat(ind["period"][:10] if len(ind["period"]) >= 10 else ind["period"] + "-01")
    return (now().date() - d).days > ind.get("stale_days", STALE_DAYS.get(ind["freq"], 90))


def run() -> dict:
    from . import rates
    try:
        rates.treasury()  # 先更新美債資料，供下方殖利率指標與利差使用
    except Exception as e:  # noqa: BLE001
        log("rates", "error", f"美國公債：{type(e).__name__}: {e}")
    prev = {i["id"]: i for i in load("indicators.json", {"items": []})["items"] if i.get("id")}
    items, ok, bad = [], 0, 0
    for ind in REG["indicators"]:
        try:
            x = build_one(ind, prev.get(ind["id"]))
            if x.get("status") == "ok":
                ok += 1
                x["stale"] = is_stale({**x, **({"stale_days": ind["stale_days"]} if "stale_days" in ind else {})})
                if ind["source_id"] not in ("treasury_csv", "bls_api", "nyfed_api", "fred_csv"):  # 這些來源由擷取函式自行記錄健康狀態（避免用快取成功覆蓋實際連線失敗）
                    record(ind["source_id"], True)
            items.append(x)
        except NoUpdate as e:
            p = prev[ind["id"]]
            x = {**p, "status": "ok", "checked_at": iso(), "note": str(e)}
            x["stale"] = is_stale({**x, **({"stale_days": ind["stale_days"]} if "stale_days" in ind else {})})
            record(ind["source_id"], True)
            ok += 1
            items.append(x)
        except Exception as e:  # noqa: BLE001 —— 單一指標失敗不影響其他指標
            bad += 1
            if ind["source_id"] not in ("treasury_csv", "bls_api", "nyfed_api", "fred_csv"):
                record(ind["source_id"], False, str(e))
            p = prev.get(ind["id"])
            if p and p.get("value") is not None:
                p = {**p, "status": "stale", "error_at": iso(), "note": "最新一次擷取失敗，顯示上一次成功取得的資料。"}
                items.append(p)
            else:
                items.append({**{k: ind[k] for k in ("id", "name", "unit", "kind", "freq", "origin", "page", "explain")}, "status": "error", "note": "尚未取得資料。"})
            log("indicators", "error", f"{ind['id']}: {e}")
    save("indicators.json", {"updated_at": iso(), "items": items})
    try:
        rates.central_banks({i["id"]: i for i in items if i.get("id")})
    except Exception as e:  # noqa: BLE001
        log("rates", "error", f"全球央行：{type(e).__name__}: {e}")
    log("indicators", "ok" if bad == 0 else "partial", f"成功 {ok}、失敗 {bad}")
    try:  # 每次擷取後重新產生數據查證報告
        from . import data_report
        if DATA.resolve() == (ROOT / "src/data").resolve():
            data_report.main()
    except Exception as e:  # noqa: BLE001
        log("indicators", "warn", f"數據查證報告產生失敗：{e}")
    return {"ok": ok, "bad": bad}
