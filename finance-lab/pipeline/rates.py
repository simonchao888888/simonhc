"""V8.0 利率資料：美國公債殖利率（財政部官方 CSV 為主、FRED 為備援）、利差、有效聯邦基金利率（紐約聯準銀行官方 API）、
美國勞動與物價月資料（BLS 官方 API）、全球八大央行政策利率。

原則（與 indicators.py 相同）：
- 數值只來自實際擷取；擷取失敗時保留上一筆已查證資料，並分別記錄「最後成功擷取時間」與「資料觀察日期」。
- 不同來源不平均；同一天期只採一個來源，來源欄位寫明實際使用哪一個。
- 使用名目固定期限殖利率（Daily Treasury Par Yield Curve Rates），不混入國庫券折價率或 TIPS 實質殖利率。
- 每日官方殖利率是收盤後公布的日資料，不是盤中即時行情。
"""
from __future__ import annotations
import csv, io, json
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from .common import FetchError, fetch, iso, load, log, now, save
from .health import record

NY = ZoneInfo("America/New_York")
TENORS = ["1M", "3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"]
YEARS_OF = {"1M": 1 / 12, "3M": 0.25, "6M": 0.5, "1Y": 1, "2Y": 2, "3Y": 3, "5Y": 5, "7Y": 7, "10Y": 10, "20Y": 20, "30Y": 30}
TREAS_COL = {"1M": "1 Mo", "3M": "3 Mo", "6M": "6 Mo", "1Y": "1 Yr", "2Y": "2 Yr", "3Y": "3 Yr", "5Y": "5 Yr", "7Y": "7 Yr", "10Y": "10 Yr", "20Y": "20 Yr", "30Y": "30 Yr"}
FRED_OF = {"1M": "DGS1MO", "3M": "DGS3MO", "6M": "DGS6MO", "1Y": "DGS1", "2Y": "DGS2", "3Y": "DGS3", "5Y": "DGS5", "7Y": "DGS7", "10Y": "DGS10", "20Y": "DGS20", "30Y": "DGS30"}
TREAS_URL = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/{y}/all"
             "?type=daily_treasury_yield_curve&field_tdr_date_value={y}&page&_format=csv")
TREAS_PAGE = "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics"
SPREADS = [("10Y", "2Y"), ("10Y", "3M"), ("30Y", "2Y"), ("30Y", "10Y"), ("20Y", "10Y")]
HISTORY_YEARS = 10


# ---------- 美國公債 ----------
def parse_treasury_csv(raw: bytes) -> dict[str, dict[str, float]]:
    """財政部 CSV → {YYYY-MM-DD: {tenor: value}}；欄位不符時丟 ValueError。"""
    txt = raw.decode("utf-8-sig", "replace")
    rows = list(csv.DictReader(io.StringIO(txt)))
    if not rows or "Date" not in rows[0] or "10 Yr" not in rows[0]:
        raise ValueError("財政部 CSV 欄位不符（找不到 Date / 10 Yr）")
    out = {}
    for r in rows:
        try:
            d = datetime.strptime(r["Date"].strip(), "%m/%d/%Y").date().isoformat()
        except ValueError:
            continue
        vals = {}
        for t, col in TREAS_COL.items():
            v = (r.get(col) or "").strip()
            if v and v.upper() != "N/A":
                f = float(v)
                if not -2 <= f <= 25:
                    raise ValueError(f"{d} {t} 數值 {f} 超出合理範圍")
                vals[t] = f
        if vals:
            out[d] = vals
    if not out:
        raise ValueError("財政部 CSV 沒有任何資料列")
    return out


H15_URL = "https://www.federalreserve.gov/releases/h15/"
H15_LABEL = {"1-month": "1M", "3-month": "3M", "6-month": "6M", "1-year": "1Y", "2-year": "2Y", "3-year": "3Y", "5-year": "5Y",
             "7-year": "7Y", "10-year": "10Y", "20-year": "20Y", "30-year": "30Y"}


def parse_h15(raw: bytes) -> dict[str, dict[str, float]]:
    """Fed H.15 每日發布頁 → {日期: {天期: 值}}；只取「Treasury constant maturities / Nominal」區段（不取抗通膨 TIPS 區段）。"""
    import html as _h, re as _re
    t = raw.decode("utf-8", "replace")
    rows = []
    for tr in _re.findall(r"(?is)<tr[^>]*>(.*?)</tr>", t):
        cells = [_h.unescape(_re.sub(r"(?s)<[^>]+>", " ", c)).split() for c in _re.findall(r"(?is)<t[hd][^>]*>(.*?)</t[hd]>", tr)]
        rows.append([" ".join(c) for c in cells])
    dates, out, in_nominal, seen = None, {}, False, set()
    MON = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}
    for r in rows:
        if dates is None and sum(bool(_re.match(r"^\d{4} [A-Z][a-z]{2} \d{1,2}$", c)) for c in r) >= 3:
            dates = [f"{c[:4]}-{MON[c[5:8]]:02d}-{int(c[9:]):02d}" for c in r if _re.match(r"^\d{4} [A-Z][a-z]{2} \d{1,2}$", c)]
            continue
        label = (r[0] if r else "").lower()
        if label.startswith("nominal"):
            in_nominal = True; continue
        if label.startswith("inflation"):
            in_nominal = False; continue
        key = H15_LABEL.get(label.split(" ")[0]) if label else None
        if in_nominal and dates and key and key not in seen:
            vals = r[1:1 + len(dates)]
            for d, v in zip(dates, vals):
                try:
                    out.setdefault(d, {})[key] = float(v)
                except ValueError:
                    pass  # ND（無資料）等
            seen.add(key)
    if not out:
        raise ValueError("H.15 頁面找不到 Treasury constant maturities Nominal 資料")
    return out


def _fred_series(sid: str, start: str) -> dict[str, float]:
    from . import parsers
    raw = fetch(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}&cosd={start}", accept="text/csv")
    return {d: v for d, v in parsers.fred_csv(raw)[sid] if v is not None}


def expected_last_obs(t: datetime) -> date:
    """依紐約時間推算「應已公布」的最近一個交易日（財政部約於美東 15:30–18:00 公布當日殖利率）。
    只排除週末；國定假日與提早休市由 holiday 判斷補充（資料晚到時顯示『等待官方發布／假日休市』而非故障）。"""
    ny = t.astimezone(NY)
    d = ny.date() if ny.hour >= 18 else ny.date() - timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


# 美國公債市場休市日（SIFMA 建議；只列已公布的日期，未列入的年份不猜）
BOND_HOLIDAYS = {"2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07",
                 "2026-10-12", "2026-11-11", "2026-11-26", "2026-12-25", "2027-01-01"}


def _business_days_between(a: date, b: date) -> int:
    n, d = 0, a
    while d < b:
        d += timedelta(days=1)
        if d.weekday() < 5 and d.isoformat() not in BOND_HOLIDAYS:
            n += 1
    return n


def treasury() -> dict:
    prev = load("treasury.json", {})
    rows: dict[str, dict[str, float]] = {r[0]: dict(zip(TENORS, r[1:])) for r in prev.get("rows", [])}
    rows = {d: {k: v for k, v in r.items() if v is not None} for d, r in rows.items()}
    t = now()
    this_year = t.astimezone(NY).year
    have_years = {d[:4] for d in rows}
    # 增量：每次只重抓今年（1 月初多抓去年，處理跨年修訂）；歷史年份缺漏才補抓
    years = [y for y in range(this_year - HISTORY_YEARS, this_year + 1) if str(y) not in have_years or y >= this_year - (1 if t.month == 1 else 0)]
    source_used, errors, fetched = prev.get("source", "U.S. Treasury"), [], 0
    for y in years:
        try:
            got = parse_treasury_csv(fetch(TREAS_URL.format(y=y), accept="text/csv, */*", use_cache=False))
            for d, v in got.items():
                old = rows.get(d)
                if old and old != v:
                    prev.setdefault("revisions", []).append({"date": d, "old": old, "new": v, "detected_at": iso()})
                rows[d] = v
            fetched += 1
        except (FetchError, ValueError) as e:
            errors.append(f"{y}: {e}")
    if fetched:
        record("treasury_csv", True, items=len(rows))
        source_used = "U.S. Treasury Daily Treasury Par Yield Curve Rates"
    else:
        record("treasury_csv", False, " ｜ ".join(errors)[:500])
        # 第一備援：Fed H.15（同為財政部名目固定期限殖利率，最近 5 個交易日）；只補缺的日期與天期，不覆寫、不平均
        try:
            added = 0
            for d, v in parse_h15(fetch(H15_URL, accept="text/html", use_cache=False)).items():
                for tn, x in v.items():
                    if tn not in rows.get(d, {}):
                        rows.setdefault(d, {})[tn] = x; added += 1
            record("fed_h15", True, items=added)
            if added:
                source_used = "Federal Reserve H.15（財政部官方 CSV 暫時無法取得）"
        except (FetchError, ValueError) as e:
            record("fed_h15", False, str(e)); errors.append(f"H.15: {e}")
        # 第二備援：FRED（序列同為財政部名目固定期限殖利率）；只補官方 CSV 沒有的日期，不覆寫、不平均
        try:
            start = (t.date() - timedelta(days=40)).isoformat()
            added = 0
            for tn, sid in FRED_OF.items():
                for d, v in _fred_series(sid, start).items():
                    if tn not in rows.get(d, {}):
                        rows.setdefault(d, {})[tn] = v
                        added += 1
            record("fred_csv", True, items=added)
            if added:
                source_used = "FRED（U.S. Treasury 序列；財政部官方 CSV 暫時無法取得）"
        except (FetchError, ValueError, KeyError) as e:
            record("fred_csv", False, str(e))
            errors.append(f"FRED: {e}")
    if not rows:
        log("rates", "error", f"美國公債：沒有任何資料 {errors}")
        return {"ok": False, "errors": errors}
    cutoff = date(this_year - HISTORY_YEARS, 1, 1).isoformat()
    ds = sorted(d for d in rows if d >= cutoff)
    last = ds[-1]
    exp = expected_last_obs(t)
    lag = _business_days_between(date.fromisoformat(last), exp)
    if fetched == 0 and errors:
        status = "source_error" if lag > 0 else "ok"
    elif lag <= 0:
        status = "ok"
    elif lag == 1:
        status = "awaiting"  # 官方通常美東傍晚公布，台灣早上可能還沒出來
    else:
        status = "delayed"
    out = {
        "updated_at": iso(), "last_success_at": iso() if fetched else prev.get("last_success_at"),
        "source": source_used, "source_url": TREAS_PAGE, "definition": "名目固定期限殖利率（Par Yield Curve，CMT）；不含國庫券折價率與 TIPS 實質殖利率。每日收盤後公布，非盤中即時行情。",
        "tenors": TENORS, "years": [YEARS_OF[x] for x in TENORS],
        "last_date": last, "expected_date": exp.isoformat(), "status": status, "errors": errors[-5:],
        "rows": [[d] + [rows[d].get(x) for x in TENORS] for d in ds],
        "revisions": prev.get("revisions", [])[-50:],
    }
    save("treasury.json", out)
    log("rates", "ok" if fetched else "partial", f"美國公債 {len(ds)} 個交易日，最新 {last}（{status}）")
    return {"ok": True, "last": last, "status": status, "days": len(ds)}


def spreads(tr: dict) -> list[dict]:
    """利差只用同一天、同一來源、同一定義的兩個天期相減（單位：百分點）。"""
    idx = {t: i + 1 for i, t in enumerate(tr["tenors"])}
    res = []
    for a, b in SPREADS:
        pts = [(r[0], round(r[idx[a]] - r[idx[b]], 2)) for r in tr["rows"] if r[idx[a]] is not None and r[idx[b]] is not None]
        if pts:
            res.append({"id": f"{a}-{b}", "long": a, "short": b, "value": pts[-1][1], "date": pts[-1][0], "inverted": pts[-1][1] < 0})
    return res


# ---------- 有效聯邦基金利率（EFFR，紐約聯準銀行官方） ----------
def effr() -> dict | None:
    try:
        j = json.loads(fetch("https://markets.newyorkfed.org/api/rates/unsecured/effr/last/260.json", accept="application/json", use_cache=False))
        obs = sorted((r["effectiveDate"], float(r["percentRate"])) for r in j.get("refRates", []) if r.get("percentRate") is not None)
        if not obs:
            raise ValueError("EFFR 回應沒有資料")
        record("nyfed_api", True, items=len(obs))
        return {"value": obs[-1][1], "period": obs[-1][0], "history": [{"date": d, "v": v} for d, v in obs]}
    except (FetchError, ValueError, KeyError, json.JSONDecodeError) as e:
        record("nyfed_api", False, str(e))
        return None


# ---------- BLS（CPI、失業率、非農就業）：官方公開 API v1，不需金鑰；每天最多抓一次 ----------
BLS_SERIES = {"us_cpi": "CUSR0000SA0", "us_unrate": "LNS14000000", "us_payrolls": "CES0000000001"}


def bls(prev_items: dict) -> dict:
    last = load("bls_cache.json", {})
    if last.get("at") and (now() - datetime.fromisoformat(last["at"])).total_seconds() < 12 * 3600:
        return last.get("series", {})
    y = now().year
    body = json.dumps({"seriesid": list(BLS_SERIES.values()), "startyear": str(y - 4), "endyear": str(y)}).encode()
    try:
        j = json.loads(fetch("https://api.bls.gov/publicAPI/v1/timeseries/data/", data=body, accept="application/json",
                             headers={"Content-Type": "application/json"}, use_cache=False))
        if j.get("status") != "REQUEST_SUCCEEDED":
            raise ValueError(f"BLS 回應 {j.get('status')}: {j.get('message')}")
        series = {}
        for s in j["Results"]["series"]:
            pts = []
            for o in s["data"]:
                if o["period"].startswith("M") and o["period"] != "M13" and o["value"] not in ("-", ""):
                    pts.append((f'{o["year"]}-{o["period"][1:]}-01', float(o["value"])))
            series[s["seriesID"]] = sorted(pts)
        record("bls_api", True, items=sum(len(v) for v in series.values()))
        save("bls_cache.json", {"at": iso(), "series": series})
        return series
    except (FetchError, ValueError, KeyError, json.JSONDecodeError) as e:
        record("bls_api", False, str(e))
        return last.get("series", {})


# ---------- 全球八大央行 ----------
def _changes(obs: list[tuple[str, float]]) -> list[dict]:
    out = []
    for d, v in obs:
        if not out or out[-1]["v"] != v:
            out.append({"date": d, "v": v})
    return out


def _ecb() -> list[tuple[str, float]]:
    raw = fetch("https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata&startPeriod=2016-01-01", accept="text/csv", use_cache=False)
    r = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    return [(x["TIME_PERIOD"], float(x["OBS_VALUE"])) for x in r if x.get("OBS_VALUE")]


def _boc() -> list[tuple[str, float]]:
    j = json.loads(fetch("https://www.bankofcanada.ca/valet/observations/V39079/json?start_date=2016-01-01", accept="application/json", use_cache=False))
    return [(o["d"], float(o["V39079"]["v"])) for o in j["observations"] if o.get("V39079", {}).get("v")]


def _rba() -> list[tuple[str, float]]:
    b = fetch("https://www.rba.gov.au/statistics/tables/csv/f1.1-data.csv", accept="text/csv, */*", use_cache=False)
    raw = b.decode("utf-16") if b[:2] in (b"\xff\xfe", b"\xfe\xff") else b.decode("cp1252", "replace").lstrip("\ufeff\xef\xbb\xbf")
    rows = list(csv.reader(io.StringIO(raw)))
    hdr = [c.strip() for c in next(r for r in rows if r and r[0].strip().lower() == "series id")]
    # 現金利率目標的序列代碼為 FIRMMCRT*（RBA 曾調整代碼字尾）；找不到就以標題列「Cash Rate Target」定位
    title = [c.strip().lower() for c in next((r for r in rows if r and r[0].strip().lower() == "title"), [])]
    col = next((i for i, c in enumerate(title) if c == "cash rate target"), None)
    if col is None:
        col = next(i for i, c in enumerate(hdr) if c.upper() in ("FIRMMCRTD", "FIRMMCRT"))
    out = []
    for r in rows:
        d = None
        for f in ("%d-%b-%Y", "%d/%m/%Y", "%Y-%m-%d", "%d-%b-%y", "%b-%Y"):
            try:
                d = datetime.strptime(r[0].strip(), f).date().isoformat()
                break
            except (ValueError, IndexError):
                continue
        if d and len(r) > col and r[col].strip():
            try:
                out.append((d, float(r[col])))
            except ValueError:
                continue
    out = [x for x in out if x[0] >= "2016-01-01"]
    # 防呆：RBA 現金利率目標以 5 個基點的倍數調整（多為 25bp）；出現非 5bp 倍數代表抓錯欄位（例如市場利率），整批拒用
    bad = [x for x in out if abs(round(x[1] * 100) % 5) != 0 or abs(x[1] * 100 - round(x[1] * 100)) > 1e-6]
    if bad:
        raise ValueError(f"RBA F1.1 欄 {col} 的數值不像現金利率目標（例：{bad[-1]}），拒用以免顯示錯誤數字")
    if not out:
        sample = next((r[:2] for r in rows[12:14]), [])
        raise ValueError(f"RBA F1.1 解析不到資料列（欄 {col}，樣本 {sample}）")
    return out


def _boe() -> list[tuple[str, float]]:
    url = ("https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2016&Dateto=now"
           "&SeriesCodes=IUDBEDR&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N")
    raw = fetch(url, accept="text/csv, */*", use_cache=False).decode("utf-8-sig", "replace")
    out = []
    for r in csv.reader(io.StringIO(raw)):
        try:
            out.append((datetime.strptime(r[0].strip(), "%d %b %Y").date().isoformat(), float(r[1])))
        except (ValueError, IndexError):
            continue
    if not out:
        raise ValueError("BoE IADB 回應沒有資料列")
    return sorted(out)


AUTO = {"ECB": ("ecb_data", _ecb), "BOC": ("boc_valet", _boc), "RBA": ("rba_csv", _rba), "BOE": ("boe_iadb", _boe)}


def central_banks(indicators: dict) -> dict:
    reg = json.loads((__import__("pathlib").Path(__file__).parent / "central_banks.json").read_text(encoding="utf-8"))
    prev = {b["id"]: b for b in load("central_banks.json", {"banks": []})["banks"]}
    banks = []
    for b in reg["banks"]:
        out = {k: v for k, v in b.items() if k not in ("manual",)}
        p = prev.get(b["id"], {})
        try:
            if b["id"] == "CBC":
                i = indicators.get("tw_rediscount") or {}
                hist = i.get("history") or []
                out.update(value=i.get("value"), effective=hist[-1]["date"] if hist else i.get("period"), history=hist, data_status="ok" if i.get("status") == "ok" else "stale",
                           extra={"擔保放款融通利率": (i.get("extra") or {}).get("secured"), "短期融通利率": (i.get("extra") or {}).get("short")})
            elif b["id"] == "FED":
                i = indicators.get("fed_target") or {}
                hist = [{"date": h["date"], "v": h["hi"], "lo": h["lo"]} for h in (i.get("history") or [])]
                out.update(value=i.get("value"), effective=hist[-1]["date"] if hist else i.get("period"), history=hist, data_status="ok" if i.get("value") else "error")
            elif b["id"] in AUTO:
                sid, fn = AUTO[b["id"]]
                try:
                    hist = _changes(fn())
                    record(sid, True, items=len(hist))
                    out.update(value=hist[-1]["v"], effective=hist[-1]["date"], history=hist[-30:], data_status="ok", fetched_at=iso())
                except (FetchError, ValueError, KeyError, StopIteration, json.JSONDecodeError) as e:
                    record(sid, False, str(e))
                    if p.get("value") is not None:
                        out.update({k: p[k] for k in ("value", "effective", "history", "fetched_at") if k in p}, data_status="source_error",
                                   note="最新一次擷取失敗，顯示上一次成功取得的官方資料。")
                    else:
                        out.update(value=None, data_status="error", note="官方資料尚未取得。")
            else:  # 人工查證（BOJ、PBOC：尚無穩定的機器可讀官方端點）；歷史可含未來生效的已公布決議
                m = b["manual"]
                today = now().date().isoformat()
                past = [h for h in m.get("history", []) if h["date"] <= today]
                fut = [h for h in m.get("history", []) if h["date"] > today]
                cur = past[-1] if past else {"date": m.get("effective"), "v": m["value"]}
                out.update(value=cur["v"], effective=cur["date"], history=past, data_status="manual",
                           verified_at=m["verified_at"], verified_how=m["verified_how"])
                if fut:
                    out["upcoming"] = [{"value": h["v"], "effective": h["date"], "announced": b.get("decided"), "verified_how": m["verified_how"]} for h in fut]
            # 已公布但尚未生效的決議：顯示「即將生效」，不提前覆蓋現行利率；生效日後若官方序列尚未更新，才以公告值暫代並註明
            for a in b.get("announced", []):
                today = now().date().isoformat()
                if a["effective"] > today:
                    out.setdefault("upcoming", []).append(a)
                elif out.get("effective") and out["effective"] < a["effective"] and out.get("value") != a["value"]:
                    hist = (out.get("history") or []) + [{"date": a["effective"], "v": a["value"]}]
                    out.update(value=a["value"], effective=a["effective"], history=hist, note="官方資料序列尚未更新，暫以已查證的官方決議新聞稿數值顯示。")
            h = out.get("history") or []
            if len(h) >= 2:
                out["previous"] = h[-2]["v"]
                cur = h[-1]["v"]
                out["change_bp"] = round((cur - h[-2]["v"]) * 100, 1)
        except Exception as e:  # noqa: BLE001
            out.update(data_status="error", note=str(e)[:200])
        banks.append(out)
    res = {"updated_at": iso(), "banks": banks}
    save("central_banks.json", res)
    return {"banks": len(banks), "auto_ok": sum(1 for b in banks if b.get("data_status") == "ok")}


def run() -> dict:
    res = {"treasury": treasury()}
    tr = load("treasury.json", {})
    if tr.get("rows"):
        res["spreads"] = len(spreads(tr))
    inds = {i["id"]: i for i in load("indicators.json", {"items": []})["items"] if i.get("id")}
    res["central_banks"] = central_banks(inds)
    return res
