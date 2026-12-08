"""Image Provider Adapter：統一不同圖片來源的搜尋與下載介面。

每個 provider 都回傳同一種候選格式（Candidate），並附上授權資訊；只接受允許商業網站使用且可改作的授權：
  CC0、Public Domain、CC BY、CC BY-SA（含各版本）、Pexels License、Unsplash License。
不接受：NC（非商業）、ND（禁止改作）、僅 GFDL、合理使用（fair use）、授權不明，以及標示肖像權或商標限制的檔案。

可用來源：
  commons    Wikimedia Commons API（免金鑰）
  openverse  Openverse API（免金鑰，彙整 Flickr 等 CC 授權圖片）
  pexels     Pexels API（需 PEXELS_API_KEY；未設定則略過）
  unsplash   Unsplash API（需 UNSPLASH_ACCESS_KEY；依其規範需熱連結原圖並觸發下載端點，故只列為候選來源，預設不自動下載）
  ai         已授權的 AI 圖片生成服務（需 IMAGE_AI_PROVIDER＋IMAGE_AI_API_KEY；生成圖一律標記 ai_generated，且不得用於冒充真實新聞事件、人物或官方照片）
缺少金鑰的 provider 會回報 available=False，不會讓整個流程失敗；本模組不會購買任何付費服務。
"""
from __future__ import annotations
import html, json, os, re, time, urllib.parse, urllib.request
from dataclasses import dataclass, field, asdict

UA = "SimonFinanceMediaBot/1.0 (+https://finance.simonhc.com/credits/)"

ALLOWED = {
    "cc0": "CC0 1.0", "pd": "Public Domain", "pdm": "Public Domain Mark",
    "cc-by-2.0": "CC BY 2.0", "cc-by-2.5": "CC BY 2.5", "cc-by-3.0": "CC BY 3.0", "cc-by-4.0": "CC BY 4.0",
    "cc-by-sa-2.0": "CC BY-SA 2.0", "cc-by-sa-2.5": "CC BY-SA 2.5", "cc-by-sa-3.0": "CC BY-SA 3.0", "cc-by-sa-4.0": "CC BY-SA 4.0",
    "pexels": "Pexels License", "unsplash": "Unsplash License",
}
LICENSE_URL = {
    "cc0": "https://creativecommons.org/publicdomain/zero/1.0/", "pdm": "https://creativecommons.org/publicdomain/mark/1.0/",
    "pexels": "https://www.pexels.com/license/", "unsplash": "https://unsplash.com/license",
}
for _k in list(ALLOWED):
    m = re.match(r"cc-(by(?:-sa)?)-(\d\.\d)$", _k)
    if m:
        LICENSE_URL[_k] = f"https://creativecommons.org/licenses/{m.group(1)}/{m.group(2)}/"


def normalize_license(raw: str) -> str | None:
    """把各來源的授權字串轉成內部代碼；不允許或看不懂的授權回傳 None。"""
    s = (raw or "").strip().lower().replace("_", "-").replace(" ", "-")
    if not s:
        return None
    if any(x in s for x in ("-nc", "nc-", "-nd", "nd-", "fair-use", "non-free", "copyrighted")):
        return None
    if s in ("cc0", "cc0-1.0", "cc-zero"):
        return "cc0"
    if s in ("pdm", "pd", "public-domain") or s.startswith("pd-") or s.startswith("public-domain"):
        return "pd"
    # 版本後的國別移植版（-tw、-de）或 -migrated（GFDL 轉 CC BY-SA 3.0）條件相同
    m = re.match(r"(?:cc-)?(by(?:-sa)?)-?(\d(?:\.\d)?)?(?:-(?:[a-z]{2}|migrated|migrated-with-disclaimers))*$", s)
    if m:
        ver = m.group(2) or "4.0"
        ver = ver if "." in ver else ver + ".0"
        code = f"cc-{m.group(1)}-{ver}"
        return code if code in ALLOWED else None
    return s if s in ("pexels", "unsplash") else None


def _get_json(url: str, headers: dict | None = None, timeout: int = 30) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json", **(headers or {})})
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and i < 3:
                time.sleep(3 * (i + 1)); continue
            raise
        except urllib.error.URLError:
            if i < 3:
                time.sleep(3 * (i + 1)); continue
            raise
    return {}


def get_bytes(url: str, timeout: int = 60, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and i < 3:
                time.sleep(4 * (i + 1)); continue
            raise
        except urllib.error.URLError:
            if i < 3:
                time.sleep(4 * (i + 1)); continue
            raise
    return b""


def strip_html(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


@dataclass
class Candidate:
    provider: str
    ref: str                 # 來源內的唯一識別（Commons 檔名、Openverse id…）
    title: str
    width: int
    height: int
    license: str             # 內部授權代碼（ALLOWED 的 key）
    author: str
    source_url: str          # 原始頁面（授權與署名資訊所在處）
    thumb_url: str
    full_url: str            # 下載用（可指定寬度的縮圖網址或原圖）
    quality: str = ""        # FP（精選）、QI（優質）、VI（有價值）
    description: str = ""
    restrictions: str = ""
    extra: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)

    @property
    def attribution(self) -> str:
        if self.license in ("cc0", "pd", "pdm", "pexels", "unsplash") and not self.author:
            return f"{ALLOWED[self.license]}（{self.provider}）"
        return f"{self.author or '作者不詳'}／{PROVIDER_NAME.get(self.provider, self.provider)}／{ALLOWED[self.license]}"


PROVIDER_NAME = {"commons": "Wikimedia Commons", "openverse": "Openverse", "pexels": "Pexels", "unsplash": "Unsplash", "ai": "AI 生成", "brand": "Simon 金融知識研究所"}


class Provider:
    name = "base"
    needs_key: str | None = None

    @property
    def available(self) -> bool:
        return not self.needs_key or bool(os.environ.get(self.needs_key))

    def search(self, query: str, limit: int = 30, **kw) -> list[Candidate]:
        raise NotImplementedError


class CommonsProvider(Provider):
    """Wikimedia Commons：用 CirrusSearch 搜尋檔案，並讀取 extmetadata 的授權與作者。
    縮圖只用 Wikimedia 建議的標準寬度（330、960、1920…），避免觸發即時產生縮圖的流量限制。"""
    name = "commons"
    API = "https://commons.wikimedia.org/w/api.php"
    QUALITY = {"Category:Featured pictures on Wikimedia Commons": "FP", "Category:Quality images": "QI", "Category:Valued images": "VI"}

    def _query(self, params: dict) -> dict:
        base = {"action": "query", "format": "json", "formatversion": "2"}
        return _get_json(self.API + "?" + urllib.parse.urlencode({**base, **params}))

    def _cands(self, pages: list, thumb_w: int) -> list[Candidate]:
        out = []
        for p in pages:
            ii = (p.get("imageinfo") or [{}])[0]
            meta = {k: (v or {}).get("value", "") for k, v in (ii.get("extmetadata") or {}).items()}
            lic = normalize_license(meta.get("License", "")) or normalize_license(meta.get("LicenseShortName", ""))
            if not lic or ii.get("mime") not in ("image/jpeg", "image/png", "image/webp", "image/tiff"):
                continue
            cats = {c.get("title") for c in p.get("categories", [])}
            q = ",".join(v for k, v in self.QUALITY.items() if k in cats)
            out.append(Candidate(
                provider="commons", ref=p["title"], title=p["title"].removeprefix("File:"),
                width=ii.get("width", 0), height=ii.get("height", 0), license=lic,
                author=strip_html(meta.get("Artist", ""))[:120], source_url=ii.get("descriptionurl", ""),
                thumb_url=ii.get("thumburl", ""), full_url=ii.get("url", ""), quality=q,
                description=strip_html(meta.get("ImageDescription", ""))[:300],
                restrictions=strip_html(meta.get("Restrictions", "")),
                extra={"credit": strip_html(meta.get("Credit", ""))[:200], "date": strip_html(meta.get("DateTimeOriginal", ""))[:40]},
            ))
        return out

    def search(self, query: str, limit: int = 30, min_width: int = 1800, thumb_w: int = 330, **kw) -> list[Candidate]:
        q = f"{query} filetype:bitmap filew:>{min_width}"
        data = self._query({
            "generator": "search", "gsrsearch": q, "gsrnamespace": "6", "gsrlimit": str(limit),
            "prop": "imageinfo|categories", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": str(thumb_w),
            "clcategories": "|".join(self.QUALITY), "cllimit": "max",
        })
        pages = sorted((data.get("query") or {}).get("pages", []), key=lambda p: p.get("index", 0))
        return self._cands(pages, thumb_w)

    def lookup(self, titles: list[str], width: int = 1920) -> list[Candidate]:
        out = []
        for i in range(0, len(titles), 40):
            data = self._query({
                "titles": "|".join(titles[i:i + 40]), "prop": "imageinfo|categories",
                "iiprop": "url|size|mime|extmetadata", "iiurlwidth": str(width),
                "clcategories": "|".join(self.QUALITY), "cllimit": "max",
            })
            out += self._cands((data.get("query") or {}).get("pages", []), width)
        return out


class OpenverseProvider(Provider):
    """Openverse：CC 授權圖片聚合（主要來自 Flickr）。匿名呼叫有每日次數限制，只用於少量查詢。"""
    name = "openverse"
    API = "https://api.openverse.org/v1/images/"

    def _cand(self, r: dict) -> Candidate | None:
        lic = normalize_license(f"{r.get('license', '')}-{r.get('license_version', '')}" if r.get("license") not in ("cc0", "pdm") else r.get("license"))
        if not lic:
            return None
        return Candidate(
            provider="openverse", ref=r["id"], title=r.get("title") or "", width=r.get("width") or 0, height=r.get("height") or 0,
            license=lic, author=(r.get("creator") or "")[:120], source_url=r.get("foreign_landing_url") or "",
            thumb_url=r.get("thumbnail") or "", full_url=r.get("url") or "",
            description=(r.get("title") or "")[:300], extra={"source": r.get("source"), "creator_url": r.get("creator_url")},
        )

    def search(self, query: str, limit: int = 20, **kw) -> list[Candidate]:
        params = {"q": query, "license": "by,by-sa,cc0,pdm", "size": "large", "page_size": str(limit), "mature": "false"}
        if kw.get("aspect_ratio"):
            params["aspect_ratio"] = kw["aspect_ratio"]
        data = _get_json(self.API + "?" + urllib.parse.urlencode(params))
        return [c for c in (self._cand(r) for r in data.get("results", [])) if c]

    def lookup(self, ids: list[str], **kw) -> list[Candidate]:
        out = []
        for i in ids:
            c = self._cand(_get_json(f"{self.API}{i}/"))
            if c:
                out.append(c)
            time.sleep(1)
        return out


class PexelsProvider(Provider):
    """Pexels API（免費但需申請 API 金鑰）。Pexels License 允許商用與修改，不要求署名但建議標示。"""
    name = "pexels"
    needs_key = "PEXELS_API_KEY"
    API = "https://api.pexels.com/v1/search"

    def search(self, query: str, limit: int = 20, **kw) -> list[Candidate]:
        if not self.available:
            return []
        data = _get_json(self.API + "?" + urllib.parse.urlencode({"query": query, "per_page": limit, "orientation": "landscape"}),
                         headers={"Authorization": os.environ["PEXELS_API_KEY"]})
        return [Candidate(provider="pexels", ref=str(p["id"]), title=p.get("alt") or "", width=p["width"], height=p["height"],
                          license="pexels", author=p.get("photographer", ""), source_url=p.get("url", ""),
                          thumb_url=p["src"]["medium"], full_url=p["src"]["original"], description=p.get("alt") or "")
                for p in data.get("photos", [])]


class UnsplashProvider(Provider):
    """Unsplash API（需 UNSPLASH_ACCESS_KEY）。API 規範要求熱連結 Unsplash 圖片網址並在使用時觸發下載端點，
    與本站「自行轉檔、自行託管」的做法不同，因此只提供搜尋候選，正式使用前需人工確認做法。"""
    name = "unsplash"
    needs_key = "UNSPLASH_ACCESS_KEY"

    def search(self, query: str, limit: int = 20, **kw) -> list[Candidate]:
        return []  # 刻意不自動使用，見上方說明


class AIImageProvider(Provider):
    """已授權的 AI 圖片生成服務（例如 OpenAI Images、Google Imagen）。需同時設定 IMAGE_AI_PROVIDER 與 IMAGE_AI_API_KEY。
    生成圖只用於主題情境插圖：一律標記 ai_generated=True、不含可辨識真實人物、不放文字，且不得用於新聞事件配圖。"""
    name = "ai"
    needs_key = "IMAGE_AI_API_KEY"

    @property
    def available(self) -> bool:
        return bool(os.environ.get("IMAGE_AI_API_KEY") and os.environ.get("IMAGE_AI_PROVIDER"))

    def generate(self, prompt: str, size: str = "1792x1024") -> bytes | None:
        if not self.available:
            return None
        raise NotImplementedError("尚未設定 AI 圖片服務；設定後在此實作對應服務的呼叫")


PROVIDERS = {p.name: p for p in (CommonsProvider(), OpenverseProvider(), PexelsProvider(), UnsplashProvider(), AIImageProvider())}


PROVIDER_NOTE = {
    "commons": "Wikimedia Commons：開放授權，免金鑰。只收 CC0、公有領域、CC BY、CC BY-SA，並排除有人格權或商標限制的檔案。",
    "openverse": "Openverse：開放授權圖片聚合（主要來自 Flickr、rawpixel、StockSnap），免金鑰，匿名呼叫有次數限制。",
    "pexels": "Pexels：免費授權，需要 PEXELS_API_KEY（GitHub Secrets）。",
    "unsplash": "Unsplash：API 條款要求即時引用其圖片網址，不適合下載到本站圖庫，因此只保留轉接器，不主動使用。",
    "ai": "AI 圖片服務：只用於抽象主題插圖，不用於新聞、不製作需要精確數值的圖表；需要 IMAGE_AI_PROVIDER 與 IMAGE_AI_API_KEY。",
}


def provider_status() -> dict:
    return {name: {"name": PROVIDER_NAME.get(name, name), "available": p.available, "needs_key": p.needs_key, "note": PROVIDER_NOTE.get(name, "")}
            for name, p in PROVIDERS.items()}
