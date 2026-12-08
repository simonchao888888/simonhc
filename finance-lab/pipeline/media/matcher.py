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
import hashlib, json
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


def rank_images(theme: str, cls: dict, library: list[dict], key: str, k: int = 6, for_news: bool = True, kw_text: str = "") -> list[str]:
    inst, country = cls.get("institution"), cls.get("country")
    usable = [a for a in library if not (for_news and (a.get("ai_generated") and a.get("provider") != "brand"))]
    official = [a for a in usable if a.get("tier") == 1 and inst and a.get("institution") == inst]
    same_inst = [a for a in usable if inst and a.get("institution") == inst and a.get("tier") in (2, 3) and a not in official]
    # 別的機構的照片不用（Fed 新聞不配台灣央行大樓；機構不明的新聞也不配任何機構建築）
    pool = [a for a in usable if a.get("category") == theme and a.get("tier") in (2, 3) and a not in same_inst and "hero-only" not in a.get("roles", [])
            and (not a.get("institution") or a.get("institution") == inst)]

    def score(a):
        tags = " ".join(a.get("tags") or []).lower()
        hit = sum(1 for t in tags.split() if t and t in kw_text)
        return (-hit, -(a.get("country") == country and country is not None), a.get("tier", 3), _h(key + a["asset_id"]))
    # 新聞主題就是機構本業（例如央行的利率決策）→ 機構建築優先；
    # 機構發布的是其他主題（例如央行的房貸統計、公債標售）→ 先用主題圖片，機構圖片排在後面備用，畫面更貼近內容也比較不重複
    inst_theme = next((v.get("theme") for v in THEMES["institutions"].values() if v.get("id") == inst), None)
    if inst and inst_theme and inst_theme != theme:
        ordered = official + sorted(pool, key=score) + sorted(same_inst, key=score)
    else:
        ordered = official + sorted(same_inst, key=score) + sorted(pool, key=score)
    default = [a for a in usable if a.get("tier") == 5 and a.get("category") == theme]
    out = []
    for a in ordered + default:
        if a["asset_id"] not in out:
            out.append(a["asset_id"])
    return out[:k]


def match(item: dict, library: list[dict], use_ai: bool = True) -> dict:
    cls = classify(item)
    if use_ai and cls["confidence"] < 0.4:
        t = ai_classify(item)
        if t:
            cls.update(theme=t, method="ai")
    kw = ((item.get("title") or "") + " " + ((item.get("extract") or {}).get("summary_zh") or "")).lower()
    cls["candidates"] = rank_images(cls["theme"], cls, library, f"event:{item.get('id')}", kw_text=kw)
    return cls
