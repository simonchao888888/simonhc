"""各來源的解析器。輸入原始位元組，輸出標準化資料；結構不符時丟出 ValueError（由呼叫端標記來源異常）。"""
from __future__ import annotations
import csv, html, io, json, re, urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from .common import TW

TRACKING = re.compile(r"^(utm_|fbclid|gclid|mc_)")


def norm_url(u: str) -> str:
    """URL 標準化：小寫主機、去除追蹤參數與片段、去除結尾斜線差異。"""
    p = urllib.parse.urlsplit(u.strip())
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True) if not TRACKING.match(k)]
    path = p.path.rstrip("/") or "/"
    return urllib.parse.urlunsplit((p.scheme.lower() or "https", (p.hostname or "").lower(), path, urllib.parse.urlencode(sorted(q)), ""))


def to_tw(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(TW)


def clean(s: str | None) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def rss(raw: bytes) -> list[dict]:
    """RSS 2.0 / Atom → [{title, url, published, summary}]"""
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as e:
        raise ValueError(f"不是有效的 XML：{e}") from e
    items = []
    ns = {"a": "http://www.w3.org/2005/Atom"}
    for it in root.iter("item"):
        d = it.findtext("pubDate") or it.findtext("{http://purl.org/dc/elements/1.1/}date")
        try:
            pub = to_tw(parsedate_to_datetime(d)) if d and not re.match(r"\d{4}[-/]", d) else to_tw(datetime.fromisoformat(d.replace("Z", "+00:00").replace("/", "-")))
        except Exception:
            m = re.match(r"(\d{4})[/-](\d{1,2})[/-](\d{1,2})", (d or "").strip())  # 金管會 RSS 等：2026/12/18 或 2026/12/18 10:00
            if not m:
                continue
            pub = to_tw(datetime(int(m[1]), int(m[2]), int(m[3]), 12, tzinfo=timezone(timedelta(hours=8))))
        items.append({"title": clean(it.findtext("title")), "url": (it.findtext("link") or "").strip(), "published": pub.isoformat(), "summary": clean(it.findtext("description"))[:600]})
    for e in root.findall("a:entry", ns):
        link = e.find("a:link", ns)
        d = e.findtext("a:updated", namespaces=ns) or e.findtext("a:published", namespaces=ns)
        try:
            pub = to_tw(datetime.fromisoformat(d.replace("Z", "+00:00")))
        except Exception:
            continue
        items.append({"title": clean(e.findtext("a:title", namespaces=ns)), "url": link.get("href") if link is not None else "", "published": pub.isoformat(), "summary": clean(e.findtext("a:summary", namespaces=ns))[:600]})
    if not items and root.tag not in ("rss", "{http://www.w3.org/2005/Atom}feed"):
        raise ValueError("找不到 RSS item")
    return [i for i in items if i["title"] and i["url"].startswith("http")]


def fred_csv(raw: bytes) -> dict[str, list[tuple[str, float | None]]]:
    """FRED fredgraph.csv → {series: [(date, value|None)]}；'.' 或空白視為缺值。"""
    text = raw.decode("utf-8-sig")
    rd = csv.reader(io.StringIO(text))
    head = next(rd, None)
    if not head or head[0].lower() not in ("observation_date", "date"):
        raise ValueError(f"FRED CSV 表頭不符：{head}")
    out: dict[str, list] = {h: [] for h in head[1:]}
    for row in rd:
        if not row or not re.match(r"\d{4}-\d{2}-\d{2}$", row[0]):
            continue
        for h, v in zip(head[1:], row[1:]):
            v = v.strip()
            out[h].append((row[0], float(v) if v not in ("", ".") else None))
    if not any(out.values()):
        raise ValueError("FRED CSV 沒有資料列")
    return out


def cbc_rates_html(raw: bytes) -> list[dict]:
    """央行貼放利率頁面表格 → [{date, rediscount, secured, short}]（新到舊）"""
    t = raw.decode("utf-8", "replace")
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", t, flags=re.S | re.I):
        cells = [clean(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, flags=re.S | re.I)]
        if len(cells) >= 4 and re.match(r"\d{4}/\d{1,2}/\d{1,2}$", cells[0]):
            y, m, d = map(int, cells[0].split("/"))
            try:
                rows.append({"date": f"{y:04d}-{m:02d}-{d:02d}", "rediscount": float(cells[1]), "secured": float(cells[2]), "short": float(cells[3])})
            except ValueError:
                continue
    if not rows:
        raise ValueError("央行貼放利率頁面找不到利率表格（版面可能改變）")
    rows.sort(key=lambda r: r["date"], reverse=True)
    for r in rows:  # 合理性檢查：政策利率不可能為負或超過 20%
        if not (0 <= r["rediscount"] <= 20):
            raise ValueError(f"重貼現率數值異常：{r}")
    return rows


def list_html(raw: bytes, base: str, must: str = "") -> list[dict]:
    """官方新聞列表頁（央行、金管會）→ [{title, url, published?}]。只取同網域連結，標題需含中文。"""
    t = raw.decode("utf-8", "replace")
    host = urllib.parse.urlparse(base).hostname
    out, seen = [], set()
    for href, inner in re.findall(r'<a[^>]+href="([^"#]+)"[^>]*>(.*?)</a>', t, flags=re.S | re.I):
        title = clean(inner)
        url = urllib.parse.urljoin(base, html.unescape(href))
        if urllib.parse.urlparse(url).hostname != host or len(title) < 8 or not re.search(r"[一-鿿]", title):
            continue
        if must and not re.search(must, url):
            continue
        # 列表常見日期格式：2026-12-08、2026/12/08、115-12-08
        ctx = t[t.find(href): t.find(href) + 600]
        m = re.search(r"(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})", ctx) or re.search(r"\b(1\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b", ctx)
        pub = None
        if m:
            y = int(m.group(1)); y = y + 1911 if y < 1000 else y
            pub = f"{y:04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}T00:00:00+08:00"
        key = norm_url(url)
        if key in seen:
            continue
        seen.add(key)
        out.append({"title": title, "url": url, "published": pub, "summary": ""})
    if not out:
        raise ValueError("列表頁找不到新聞連結（版面可能改變）")
    return out[:60]


def datagov_meta(raw: bytes) -> list[str]:
    """data.gov.tw API v2 資料集詮釋資料 → CSV 下載網址清單"""
    j = json.loads(raw)
    res = j.get("result", j)
    dist = res.get("distribution") or res.get("distributions") or []
    urls = [d.get("resourceDownloadUrl") or d.get("downloadURL") for d in dist]
    urls = [u for u in urls if u]
    if not urls:
        raise ValueError("data.gov.tw 詮釋資料沒有下載網址")
    return urls


def roc_month(s: str) -> str | None:
    """'11408'、'114/08'、'2025-08' → '2025-08'"""
    s = s.strip()
    y = mo = None
    m = re.match(r"^(\d{4})M(\d{2})$", s)          # 央行／主計 OpenData：2025M08
    if m:
        y, mo = int(m.group(1)), int(m.group(2))
    elif (m := re.match(r"^(\d{2,3})[/-]?(\d{2})$", s)) and 70 <= int(m.group(1)) < 200:
        y, mo = int(m.group(1)) + 1911, int(m.group(2))
    elif m := re.match(r"^(\d{4})[/-](\d{2})$", s):
        y, mo = int(m.group(1)), int(m.group(2))
    if y and 1 <= mo <= 12 and 1980 <= y <= 2100:
        return f"{y:04d}-{mo:02d}"
    return None


def consumer_loans_csv(raw: bytes) -> list[tuple[str, float]]:
    """消費者貸款及建築貸款餘額 CSV → [(YYYY-MM, 購置住宅貸款餘額 百萬元)]"""
    for enc in ("utf-8-sig", "big5", "cp950"):
        try:
            text = raw.decode(enc); break
        except UnicodeDecodeError:
            continue
    else:
        raise ValueError("無法辨識 CSV 編碼")
    rd = list(csv.reader(io.StringIO(text)))
    hi = next((i for i, r in enumerate(rd) if any("購置住宅" in c for c in r)), None)
    if hi is None:
        raise ValueError("CSV 找不到『購置住宅貸款』欄位")
    col = next(i for i, c in enumerate(rd[hi]) if "購置住宅" in c)
    out = []
    for r in rd[hi + 1:]:
        if len(r) <= col:
            continue
        ym = roc_month(r[0])
        try:
            v = float(r[col].replace(",", ""))
        except ValueError:
            continue
        if ym:
            out.append((ym, v))
    if not out:
        raise ValueError("CSV 沒有可用資料列")
    return sorted(out)


def roc_title_month(title: str) -> str | None:
    """'115年10月五大銀行新承做放款平均利率' → '2026-10'"""
    m = re.search(r"(\d{2,3})\s*年\s*(\d{1,2})\s*月", title)
    return f"{int(m.group(1)) + 1911:04d}-{int(m.group(2)):02d}" if m else None


def five_banks_mortgage_rate(text: str) -> float | None:
    """從央行新聞稿內文找購屋貸款利率，例如「購屋貸款利率為 2.198%」或「購屋貸款…年息 2.198%」。"""
    for pat in (r"購屋貸款[^。％%]{0,40}?(\d\.\d{2,3})\s*[%％]", r"購屋貸款利率[^0-9]{0,12}(\d\.\d{2,3})"):
        m = re.search(pat, text)
        if m:
            v = float(m.group(1))
            if 0.5 <= v <= 10:
                return v
    return None


def xlsx_rows(raw: bytes) -> list[list[str]]:
    """以標準函式庫讀取 .xlsx 第一個工作表（央行新聞稿附件）。"""
    import zipfile
    z = zipfile.ZipFile(io.BytesIO(raw))
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % ns["m"])))
    sheet = sorted(n for n in z.namelist() if n.startswith("xl/worksheets/sheet"))[0]
    rows = []
    for r in ET.fromstring(z.read(sheet)).iter("{%s}row" % ns["m"]):
        cells = {}
        for c in r.findall("m:c", ns):
            col = re.sub(r"\d", "", c.get("r", "A"))
            idx = sum((ord(ch) - 64) * 26 ** i for i, ch in enumerate(reversed(col))) - 1
            v = c.find("m:v", ns)
            val = "" if v is None else v.text or ""
            if c.get("t") == "s" and val:
                val = shared[int(val)]
            elif c.get("t") == "inlineStr":
                val = "".join(t.text or "" for t in c.iter("{%s}t" % ns["m"]))
            cells[idx] = val.strip()
        if cells:
            rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
    return rows


def five_banks_series(rows: list[list[str]]) -> dict[str, float]:
    """五大銀行新承做放款表 → {YYYY-MM: 購屋貸款利率}。

    央行附表的月資料列：每年 1 月的期間欄寫成「年＋月」（如 1151、961），2–12 月只寫月份（2、3…），
    最後一欄是英文月份（Jan.2026、Feb.…）；年資料列（如 114、最後一欄 2025）略過。
    也相容「115/10」「11510」這類寫法。第 3 欄是購屋貸款利率。"""
    found, year = {}, None
    for r in rows:
        if len(r) < 3:
            continue
        a = str(r[0]).replace(" ", "")
        last = str(r[-1]).strip()
        ym = None
        m_jan = re.match(r"Jan\.?\s*(\d{4})", last)
        if m_jan and re.fullmatch(r"\d{3,4}", a):
            year = int(m_jan.group(1))
            ym = f"{year:04d}-01"
        elif re.fullmatch(r"\d{1,2}", a) and year and re.match(r"[A-Z][a-z]{2}", last) and 2 <= int(a) <= 12:
            ym = f"{year:04d}-{int(a):02d}"
        elif re.fullmatch(r"\d{2,3}/\d{1,2}", a) or re.fullmatch(r"\d{5}", a):
            ym = roc_month(a)
        if not ym:
            continue
        try:
            v = float(str(r[2]).replace(",", ""))
        except ValueError:
            continue
        if 0.5 <= v <= 10:
            found[ym] = round(v, 3)
    return found


def five_banks_from_table(rows: list[list[str]], want: str | None = None) -> tuple[str, float] | None:
    """want＝新聞稿標題的月份：只接受該月份那一列，避免抓到表格中其他期間。"""
    found = five_banks_series(rows)
    if want:
        return (want, found[want]) if want in found else None
    return (max(found), found[max(found)]) if found else None


def dgbas_cpi_yoy(raw: bytes) -> list[tuple[str, float]]:
    """主計總處 CPI 開放資料 XML（pr0101a1m.xml）→ [(YYYY-MM, 總指數年增率%)]"""
    root = ET.fromstring(raw)
    out = []
    for o in root.iter("Obs"):
        if not (o.findtext("Item") or "").startswith("總指數") or "年增率" not in (o.findtext("TYPE") or ""):
            continue
        ym = roc_month(o.findtext("TIME_PERIOD") or "")
        v = (o.findtext("Item_VALUE") or "").strip()
        if ym and v:
            out.append((ym, float(v)))
    if not out:
        raise ValueError("主計總處 CPI XML 找不到總指數年增率")
    return sorted(out)


def cbc_monthly_csv(raw: bytes, column: str) -> list[tuple[str, float]]:
    """央行經研處 OpenData 月資料 CSV（第一欄 "2026M10"，缺值為 "-"）→ [(YYYY-MM, 值)]。
    column 為欄名（完全相符，或唯一包含該字串的欄）。找不到欄位就丟錯，不猜。"""
    for enc in ("utf-8-sig", "big5", "cp950"):
        try:
            text = raw.decode(enc); break
        except UnicodeDecodeError:
            continue
    else:
        raise ValueError("無法辨識 CSV 編碼")
    rd = list(csv.reader(io.StringIO(text)))
    if not rd:
        raise ValueError("CSV 是空的")
    head = [c.strip() for c in rd[0]]
    if column in head:
        col = head.index(column)
    else:
        hits = [i for i, c in enumerate(head) if column in c]
        if len(hits) != 1:
            raise ValueError(f"CSV 欄位『{column}』找到 {len(hits)} 個")
        col = hits[0]
    out = []
    for r in rd[1:]:
        if len(r) <= col:
            continue
        m = re.fullmatch(r"\s*(\d{4})M(\d{2})\s*", r[0])
        if not m:
            continue
        try:
            v = float(r[col].replace(",", ""))
        except ValueError:
            continue  # "-" 代表尚無資料
        out.append((f"{m.group(1)}-{m.group(2)}", v))
    if not out:
        raise ValueError("CSV 沒有可用資料列")
    return sorted(out)


def cbc_fx_day(raw: bytes) -> list[tuple[str, float]]:
    """央行 OpenData API 銀行間收盤匯率日資料 [{"日期":"20261208","NTD_USD":"32.979"}] → [(YYYY-MM-DD, 匯率)]"""
    import json as _json
    rows = _json.loads(raw.decode("utf-8-sig") or "[]")
    out = []
    for r in rows:
        d, v = str(r.get("日期", "")), str(r.get("NTD_USD", ""))
        if re.fullmatch(r"\d{8}", d):
            try:
                out.append((f"{d[:4]}-{d[4:6]}-{d[6:]}", float(v)))
            except ValueError:
                continue
    if not out:
        raise ValueError("匯率 API 回傳沒有資料")
    return sorted(out)
