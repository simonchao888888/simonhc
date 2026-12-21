"""共用工具：路徑、時間、HTTP（逾時／重試／快取／SSRF 防護）、JSON 讀寫、日誌。只用標準函式庫。"""
from __future__ import annotations
import hashlib, ipaddress, json, os, socket, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

TW = timezone(timedelta(hours=8))
ROOT = Path(__file__).resolve().parent.parent           # finance-lab/
REG = json.loads((Path(__file__).parent / "sources.json").read_text("utf-8"))
ENV = os.environ.get("FIN_ENV", "production")          # production | test
# 測試資料與正式資料隔離：測試環境寫到 pipeline/.cache/test-data，不會動到網站資料
DATA = (ROOT / "pipeline" / ".cache" / "test-data") if ENV == "test" else (ROOT / "src" / "data")
CACHE = ROOT / "pipeline" / ".cache" / "http"
UA = "SimonFinanceLab/0.1 (+https://finance.simonhc.com/sources/; education; contact simon.chao888@gmail.com)"

# 只允許向 Source Registry 列出的主機發出請求（SSRF 防護）
ALLOWED_HOSTS = {urllib.parse.urlparse(s["endpoint"].replace("{series}", "x")).hostname for s in REG["sources"]} | {
    "api.anthropic.com", "api.openai.com", "generativelanguage.googleapis.com"}
# 銀行 VIP 研究名錄的官方網站（只用於每日變動監測，見 pipeline/banks.py）
try:
    _B = json.loads((ROOT / "src" / "data" / "banks.json").read_text(encoding="utf-8"))["banks"]
    ALLOWED_HOSTS |= {urllib.parse.urlparse(u).hostname for b in _B for u in (b.get("website"), (b.get("vip") or {}).get("source")) if u and u.startswith("https://")}
except (OSError, ValueError, KeyError):
    pass


def now() -> datetime:
    return datetime.now(TW)


def iso(dt: datetime | None = None) -> str:
    return (dt or now()).isoformat(timespec="seconds")


def sha(s: str | bytes) -> str:
    return hashlib.sha256(s.encode() if isinstance(s, str) else s).hexdigest()


def load(name: str, default):
    p = DATA / name
    try:
        return json.loads(p.read_text("utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def save(name: str, obj) -> None:
    p = DATA / name
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", "utf-8")
    tmp.replace(p)   # 原子寫入，避免中途失敗留下半個檔案


def log(job: str, status: str, msg: str = "", **extra) -> None:
    """自動化日誌（保留最近 500 筆）。不得寫入 Email、金鑰等敏感資料。"""
    rows = load("automation_log.json", [])
    rows.append({"at": iso(), "env": ENV, "job": job, "status": status, "msg": mask(msg)[:500], **extra})
    save("automation_log.json", rows[-500:])
    print(f"[{status}] {job}: {mask(msg)}", flush=True)


def mask(s: str) -> str:
    import re
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[email]", str(s))
    s = re.sub(r"(sk-[\w-]{6})[\w-]+", r"\1…", s)
    return re.sub(r"(?i)(api[_-]?key|token|secret)=[^&\s]+", r"\1=***", s)


class FetchError(Exception):
    pass


def _check_host(url: str) -> None:
    u = urllib.parse.urlparse(url)
    if u.scheme != "https":
        raise FetchError(f"只允許 https：{url}")
    if u.hostname not in ALLOWED_HOSTS:
        raise FetchError(f"主機不在 Source Registry 白名單：{u.hostname}")
    try:
        for info in socket.getaddrinfo(u.hostname, 443, proto=socket.IPPROTO_TCP):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise FetchError(f"拒絕連線到內部位址：{u.hostname}")
    except socket.gaierror:
        pass  # 名稱解析失敗交給 urlopen 回報


def fetch(url: str, *, timeout: int = 30, retries: int = 3, accept: str = "*/*", use_cache: bool = True, data: bytes | None = None, headers: dict | None = None) -> bytes:
    """GET/POST，含逾時、指數退避重試、ETag 快取。失敗丟出 FetchError。"""
    url = urllib.parse.quote(url, safe=":/?&=%#,;+@~!$'()*[]")  # 中文路徑（例如央行 OpenData）轉成百分比編碼
    _check_host(url)
    CACHE.mkdir(parents=True, exist_ok=True)
    key = CACHE / sha(url)[:32]
    h = {"User-Agent": UA, "Accept": accept, **(headers or {})}
    if use_cache and data is None and (key.with_suffix(".etag")).exists():
        h["If-None-Match"] = key.with_suffix(".etag").read_text().strip()
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=h, data=data, method="POST" if data else "GET")
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read(20_000_000)
                if use_cache and data is None:
                    key.with_suffix(".body").write_bytes(body)
                    if r.headers.get("ETag"):
                        key.with_suffix(".etag").write_text(r.headers["ETag"])
                return body
        except urllib.error.HTTPError as e:
            if e.code == 304 and key.with_suffix(".body").exists():
                return key.with_suffix(".body").read_bytes()
            last = f"HTTP {e.code}"
            if e.code in (400, 401, 403, 404, 410):
                break  # 不可重試的錯誤
        except Exception as e:  # noqa: BLE001
            last = f"{type(e).__name__}: {e}"
        time.sleep(min(30, 2 ** attempt))
    raise FetchError(f"{url} → {last}")


def pct(v: float) -> str:
    """百分比精確顯示：至少 2 位小數，有第 3 位時保留（2.125 → 2.125%，不四捨五入成 2.13%）。"""
    r = round(float(v), 3)
    return f"{r:.3f}%" if abs(round(r * 100) - r * 100) > 1e-6 else f"{r:.2f}%"
