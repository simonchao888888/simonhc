"""新聞圖片配對引擎（AI 圖片分類及配對）。

依新聞的標題、摘要、主題（topic）、國家、發布機構與關鍵字，決定視覺主題（八大主題之一），再從圖庫挑出排序好的候選圖片。

主題判斷：規則評分為主（標題命中權重 2、摘要 1、發布機構預設主題 +1.5）；
  若已設定 AI_PROVIDER 且規則信心不足，可再請 AI 只做「主題分類」（輸入只有新聞標題與摘要，不含任何個資；輸出經 JSON 驗證）。
圖片優先順序（與網站 src/lib/media.ts 一致）：
  1. 具合法使用權的官方事件圖片（tier 1，且需與發布機構相符）
  2. 本站品牌圖庫（tier 2）
  3. 合法第三方授權圖庫（tier 3：Wikimedia Commons、Openverse、Pexels…）
  4. 已授權的 AI 生成主題圖（tier 4）——新聞一律不用，避免被誤認為真實事件照片
  5. 品牌預設分類封面（tier 5）
同一機構的圖片優先（Fed 新聞配聯準會、台灣央行新聞配央行）；其餘依國家、標籤命中與穩定雜湊排序，重跑結果不變。
"""
from __future__ import annotations
import hashlib, json, re
from pathlib import Path

THEMES = json.loads((Path(__file__).with_name("themes.json")).read_text("utf-8"))
ORDER = THEMES["order"]


def _h(s: str) -> int:
    return int(hashlib.sha256(s.encode("utf-8")).hexdigest()[:8], 16)


def institution_of(item: dict) -> dict:
    return THEMES["institutions"].get(item.get("institution") or "", {})


def classify(item: dict) -> dict:
    """回傳 {theme, institution, country, confidence, method, scores}。"""
    title = (item.get("title") or "").lower()
    ex = item.get("extract") or {}
    body = " ".join(str(ex.get(k) or "") for k in ("summary_zh", "financing_impact", "summary")).lower()
    body += " " + " ".join(item.get("keywords") or []).lower()
    inst = institution_of(item)
    scores = {}
    for t in ORDER:
        kws = [k.lower() for k in THEMES["themes"][t]["keywords"]]
        s = sum(2 for k in kws if k in title) + sum(1 for k in kws if k in body)
        if inst.get("theme") == t:
            s += 1.5
        scores[t] = s
    best = max(ORDER, key=lambda t: (scores[t], t == inst.get("theme"), -ORDER.index(t)))
    total = sum(scores.values())
    conf = round(scores[best] / total, 2) if total else 0.0
    if scores[best] == 0:
        best = inst.get("theme") or "policy"
    return {"theme": best, "institution": inst.get("id"), "country": item.get("country") or inst.get("country"),
            "confidence": conf, "method": "rules", "scores": {k: v for k, v in scores.items() if v}}


def ai_classify(item: dict) -> str | None:
    """規則信心不足時才用：只送標題與摘要，要求回傳八大主題之一。未設定 AI 或失敗時回傳 None。"""
    try:
        from .. import ai  # 共用 AI 轉接器（預算、快取、不可信資料包裝都在裡面）
    except Exception:
        return None
    if not ai.available():
        return None
    return ai.classify_theme(item.get("title") or "", (item.get("extract") or {}).get("summary_zh"),
                             {t: THEMES["themes"][t]["zh"] for t in ORDER})


# V5.3 加權配對：主題 35％、國家 25％、機構 20％、事件與年代 10％、品牌視覺品質 10％。
# 授權是前提（圖庫只收已確認授權的圖片），不參與加權；國家或機構明顯不符直接排除；最高分低於 80 改用品牌分類插圖。
WEIGHTS = {"topic": 35, "country": 25, "institution": 20, "era": 10, "quality": 10}
THRESHOLD = 80
EU = {"EU", "DE", "FR", "IT", "ES", "NL", "BE", "AT", "IE", "FI", "PT", "GR"}
# 圖庫中機器無法從欄位判斷的事實（人工檢視原圖後補記）
ASSET_FACTS = {
    "bd-gold-loan-coupons": {"country": "SU", "era": "historic"},   # 蘇聯時期盧布金債券
    "bk-hall-1929": {"era": "historic"},
    "bd-us-savings-e": {"era": "historic"},                          # 二戰戰爭債券海報
    "bz-pc-line-1983": {"era": "historic"},
    "po-fed-1937": {"era": "historic"},
    "bk-hall-sf-bw": {"era": "historic"},
}
_YEAR = re.compile(r"(?<!\d)(1[6-9]\d\d)(?!\d)")


def facts(a: dict) -> dict:
    f = {"country": a.get("country"), "institution": a.get("institution"), "era": "modern"}
    m = _YEAR.search(a.get("title") or "")
    if m and int(m.group(1)) < 1990 or "歷史" in (a.get("tags") or []):
        f["era"] = "historic"
    f.update(ASSET_FACTS.get(a["asset_id"], {}))
    return f


def country_ok(event_c: str | None, asset_c: str | None) -> float | None:
    """1＝同國、0.8＝圖片沒有特定國家（抽象或通用畫面）、None＝明顯不符（排除）"""
    if not asset_c:
        return 0.8
    if not event_c:
        return 0.6
    if asset_c == event_c or (event_c == "EU" and asset_c in EU):
        return 1.0
    return None


def score_image(a: dict, theme: str, cls: dict, kw_text: str = "") -> tuple[float, str]:
    """回傳 (0–100 分, 說明)。分數 < 0 代表排除。"""
    f = facts(a)
    inst = cls.get("institution")
    c = country_ok(cls.get("country"), f["country"])
    if c is None:
        return -1, f"國家不符（圖片 {f['country']}、新聞 {cls.get('country')}）"
    if f["institution"] and f["institution"] != inst:
        return -1, f"機構不符（圖片 {f['institution']}、新聞 {inst or '無'}）"
    tags = [t.lower() for t in (a.get("tags") or [])]
    hits = sum(1 for t in tags if t and t in kw_text)
    if a.get("category") == theme:
        topic = 0.7 + 0.15 * min(hits, 2)
    elif f["institution"] and f["institution"] == inst:
        topic = 0.8                      # 發布機構本身的建築：主題相關
    else:
        topic = 0.3 + 0.15 * min(hits, 2)
    instf = 1.0 if (inst and f["institution"] == inst) else (1.0 if not inst else 0.7)
    era = 0.0 if f["era"] == "historic" else 1.0
    w = a.get("width") or 0
    quality = 1.0 if a.get("tier") == 2 else 1.0 if w >= 2000 else 0.85 if w >= 1400 else 0.7
    sc = WEIGHTS["topic"] * topic + WEIGHTS["country"] * c + WEIGHTS["institution"] * instf + WEIGHTS["era"] * era + WEIGHTS["quality"] * quality
    return round(sc, 1), f"主題 {topic:.2f}／國家 {c:.2f}／機構 {instf:.2f}／年代 {era:.0f}／品質 {quality:.2f}"


def rank_images(theme: str, cls: dict, library: list[dict], key: str, k: int = 10, for_news: bool = True, kw_text: str = "") -> list[str]:
    usable = [a for a in library if a.get("tier") in (1, 2, 3) and "hero-only" not in a.get("roles", [])
              and not (for_news and a.get("ai_generated"))]   # 新聞不用 AI 生成圖，避免被誤認為新聞現場
    scored = []
    for a in usable:
        sc, why = score_image(a, theme, cls, kw_text)
        if sc >= THRESHOLD:
            scored.append((sc, a["asset_id"], why))
    scored.sort(key=lambda x: (-x[0], _h(key + x[1])))
    cls["scored"] = [{"asset_id": i, "score": sc, "why": why} for sc, i, why in scored[:k]]
    out = [i for _, i, _ in scored[:k]]
    if not out:  # 沒有任何圖片達 80 分：使用品牌分類插圖
        cls["fallback"] = "brand"
        out = [a["asset_id"] for a in library if a.get("tier") == 5 and a.get("category") == theme][:1]
    return out


def match(item: dict, library: list[dict], use_ai: bool = True) -> dict:
    cls = classify(item)
    if use_ai and cls["confidence"] < 0.4:
        t = ai_classify(item)
        if t:
            cls.update(theme=t, method="ai")
    kw = ((item.get("title") or "") + " " + ((item.get("extract") or {}).get("summary_zh") or "")).lower()
    cls["candidates"] = rank_images(cls["theme"], cls, library, f"event:{item.get('id')}", kw_text=kw)
    return cls
