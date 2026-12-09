"""政策事件：擷取官方新聞 → 去重 → 取原文 → AI 萃取（或規則萃取）→ 評分 → 查證分級。
輸出 src/data/events.json（已發布＝綠色、已審核通過的黃色）與 review_queue.json（黃色待審、紅色禁止）。"""
from __future__ import annotations
import json, os, re, urllib.request
from difflib import SequenceMatcher
from pathlib import Path
from . import ai, parsers
from .common import REG, ROOT, FetchError, fetch, iso, load, log, now, save, sha
from .health import record

WEIGHTS = {"financing": .35, "taiwan": .25, "credibility": .20, "education": .15, "timeliness": .05}
THRESHOLD = 80
ADVICE = re.compile(r"建議(買進|賣出|加碼|減碼|布局|進場)|目標價|必漲|穩賺|保證(獲利|報酬)|飆股|買點|賣點|推薦(個股|標的|基金)|strong buy|price target", re.I)
POLICY = re.compile(r"利率|重貼現|升息|降息|信用管制|選擇性信用|貸款成數|法規|辦法|修正|草案|預告|federal funds|target range|FOMC|monetary policy|rule|regulation|capital requirement", re.I)
FIN = re.compile(r"利率|房貸|貸款|授信|信用|融資|聯徵|放款|存款|資金|rate|loan|credit|mortgage|lending|liquidity|bank", re.I)
TW_RE = re.compile(r"[一-鿿]")
# 只收新聞稿連結（排除網站宣告、導覽等）
LIST_PATTERN = {"cbc_list_html": r"/tw/cp-302-\d+-", "fsc_list_html": r"mcustomize=news_view\.jsp.*dataserno="}


def collect() -> list[dict]:
    docs = []
    for s in REG["sources"]:
        if s["parser"] not in ("rss", "cbc_list_html", "fsc_list_html"):
            continue
        try:
            raw = fetch(s["endpoint"], accept="application/rss+xml, application/xml, text/html")
            items = parsers.rss(raw) if s["parser"] == "rss" else parsers.list_html(raw, s["endpoint"], must=LIST_PATTERN[s["parser"]])
            record(s["source_id"], True, items=len(items))
        except (FetchError, ValueError) as e:
            record(s["source_id"], False, str(e))
            log("collect", "error", f"{s['source_id']}: {e}")
            continue
        for it in items:
            docs.append({**it, "source_id": s["source_id"], "institution": s["institution"], "country": s["country"], "topic": s["topic"]})
    return docs


def dedupe(docs: list[dict], known: list[dict]) -> list[dict]:
    seen_urls = {e["url_key"] for e in known}
    seen_titles = [e["title"] for e in known[-400:]]
    out = []
    for d in sorted(docs, key=lambda x: x.get("published") or "", reverse=True):
        d["url_key"] = parsers.norm_url(d["url"])
        if d["url_key"] in seen_urls:
            continue
        if any(SequenceMatcher(None, d["title"], t).ratio() > 0.92 for t in seen_titles):
            continue
        seen_urls.add(d["url_key"]); seen_titles.append(d["title"])
        out.append(d)
    return out


def rule_scores(d: dict) -> dict:
    text = d["title"] + " " + d.get("summary", "")
    return {
        "financing": 90 if POLICY.search(text) and FIN.search(text) else 70 if FIN.search(text) else 30,
        "taiwan": 95 if d["country"] == "TW" else 70 if d["topic"] == "fed" else 40,
        "credibility": 100,  # 只收官方來源
        "education": 70 if FIN.search(text) else 40,
        "timeliness": 100 if (d.get("published") or "")[:10] >= now().date().isoformat() else 70,
    }


def total(scores: dict) -> float:
    return round(sum(scores.get(k, 0) * w for k, w in WEIGHTS.items()), 1)


def numbers_in(s: str) -> set[str]:
    return {n.replace(",", "") for n in re.findall(r"\d[\d,]*\.?\d*", s or "") if len(n.replace(",", "")) >= 2 or "." in n}


def verify(item: dict, source_text: str, existing: list[dict]) -> tuple[str, list[str]]:
    """回傳 (tier, 檢查紀錄)。tier：green／yellow／red。
    兩段分開記錄在 item["verification"]：rules＝格式與發布規則（來源、日期、重複、推薦字眼）；
    facts＝事實查證（AI 萃取的數字、摘要是否逐字對得上官方原文）。"""
    rules, facts, red = [], [], False
    src_nums = numbers_in(source_text) | numbers_in(item["title"])
    if not source_text:
        rules.append("✗ 原文無法讀取"); red = True
    else:
        rules.append("✓ 來源連結有效且可讀取")
    pub = item.get("published") or ""
    if not re.match(r"\d{4}-\d{2}-\d{2}", pub) or pub[:10] > now().date().isoformat():
        rules.append("✗ 發布日期無法確認"); red = True
    else:
        rules.append(f"✓ 發布日期 {pub[:10]}")
    ex = item.get("extract")
    if ex:
        if ex.get("effective_date") and not re.match(r"\d{4}-\d{2}-\d{2}", ex["effective_date"]):
            rules.append("✗ 生效日期格式錯誤"); red = True
        bad = 0
        for n in ex.get("key_numbers", []):
            v = str(n.get("value", "")).replace(",", "")
            if v and not any(x in src_nums for x in numbers_in(v)):
                facts.append(f"✗ 數字 {n.get('value')} 未出現在原文"); red = True; bad += 1
        if ex.get("key_numbers") and not bad:
            facts.append(f"✓ {len(ex['key_numbers'])} 個關鍵數字都能在原文找到")
        stray = set()
        for k in ("summary_zh", "background", "change_before_after", "financing_impact", "title_zh"):
            stray |= numbers_in(ex.get(k) or "") - src_nums - {str(now().year), str(now().year - 1)}
        if stray:
            facts.append(f"✗ 摘要或背景的數字與原文不一致：{', '.join(sorted(stray))[:80]}"); red = True
        else:
            facts.append("✓ 摘要、背景與影響說明中的數字都與原文一致")
        if ex.get("involves_investment_advice") or ADVICE.search(json.dumps(ex, ensure_ascii=False)):
            rules.append("✗ 涉及投資推薦"); red = True
    else:
        facts.append("— 未做 AI 萃取：只發布官方標題與原文連結，沒有需要查證的摘要")
        if ADVICE.search(item["title"]):
            rules.append("✗ 標題涉及投資推薦"); red = True
    if any(e["url_key"] == item["url_key"] for e in existing):
        rules.append("✗ 重複發布"); red = True
    item["verification"] = {"rules": rules, "facts": facts}
    checks = rules + facts
    if red:
        return "red", checks
    if (ex and ex.get("involves_policy_change")) or POLICY.search(item["title"]):
        checks.append("△ 涉及政策變更或法規，需人工審核")
        return "yellow", checks
    return "green", checks


def backfill(events: list[dict], slugs: list[str], n: int = 8) -> int:
    """處理佇列：已發布但還沒有 AI 萃取的近期公告，每次補做最多 n 則；
    補做結果必須重新通過事實查證，否則保留原狀（只顯示標題與原文連結）。"""
    if not ai.available():
        return 0
    done = 0
    for e in [x for x in events if not x.get("extract")][:n]:
        text = source_text(e["url"])
        ex = ai.extract({**e, "text": text}, slugs) if text else None
        if not ex:
            continue
        trial = {**e, "extract": ex}
        tier, checks = verify(trial, text, [])
        if tier == "red":
            log("events", "warn", f"AI 補萃取未通過事實查證，保留原狀：{e['url']}")
            continue
        e.update(extract=ex, method="ai", checks=checks, verification=trial["verification"])
        if tier == "yellow" and e.get("review_status") != "approved":
            e["needs_review_extract"] = True  # 已發布的公告不撤下，但 AI 解讀待人工確認前不顯示
        done += 1
    return done


def source_text(url: str) -> str:
    try:
        raw = fetch(url, accept="text/html", retries=2)
    except FetchError:
        return ""
    if raw[:4] == b"%PDF":
        return ""  # PDF 原文改由人工審核；不在沒有可靠解析時自動摘要
    t = raw.decode("utf-8", "replace")
    t = re.sub(r"(?is)<(script|style|nav|header|footer)[^>]*>.*?</\1>", " ", t)
    return parsers.clean(t)[:30000]


def apply_decisions(queue: list[dict]) -> dict:
    """從 Worker 取回管理者在後台做的審核決定（approve／reject）。"""
    base, tok = os.environ.get("FIN_WORKER_URL"), os.environ.get("FIN_ADMIN_TOKEN")
    if not (base and tok):
        return {}
    try:
        req = urllib.request.Request(base.rstrip("/") + "/api/admin/review/decisions", headers={"authorization": f"Bearer {tok}"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return {d["id"]: d for d in json.loads(r.read())["decisions"]}
    except Exception as e:  # noqa: BLE001
        log("review", "error", f"無法取得審核決定：{e}")
        return {}


def run(max_new: int = 25) -> dict:
    events = load("events.json", {"items": []})["items"]
    queue = load("review_queue.json", {"items": []})["items"]
    known = events + queue
    slugs = [p.stem for p in (ROOT / "src/content/articles").glob("*.md")]
    new = dedupe(collect(), known)[:max_new]
    counts = {"green": 0, "yellow": 0, "red": 0, "ai": 0}
    for d in new:
        text = source_text(d["url"])
        doc = {**d, "text": text}
        ex = ai.extract(doc, slugs) if text else None
        if ex:
            counts["ai"] += 1
        scores = ex["scores"] if ex else rule_scores(d)
        item = {
            "id": sha(d["url_key"])[:12], "url": d["url"], "url_key": d["url_key"], "title": d["title"],
            "institution": d["institution"], "country": d["country"], "topic": d["topic"], "source_id": d["source_id"],
            "published": d.get("published"), "collected_at": iso(), "extract": ex, "scores": scores, "score": total(scores),
            "method": "ai" if ex else "rule", "content_hash": sha(text)[:16] if text else None,
        }
        tier, checks = verify(item, text, known)
        item.update(tier=tier, checks=checks, newsletter_candidate=item["score"] >= THRESHOLD and tier == "green")
        known.append(item)
        counts[tier] += 1
        if tier == "green":
            events.append(item)
        else:
            item["review_status"] = "pending" if tier == "yellow" else "blocked"
            queue.append(item)
    counts["backfill"] = backfill(events, slugs)
    # 套用人工審核決定：通過的黃色內容才移到已發布
    dec = apply_decisions(queue)
    for q in list(queue):
        d = dec.get(q["id"])
        if d and q["tier"] == "yellow":
            q["review_status"] = d["decision"]; q["reviewed_at"] = d.get("at"); q["reviewer"] = "admin"
            if d["decision"] == "approved":
                q["newsletter_candidate"] = q["score"] >= THRESHOLD
                events.append(q); queue.remove(q)
    events.sort(key=lambda e: e.get("published") or "", reverse=True)
    save("events.json", {"updated_at": iso(), "items": events[:600]})
    save("review_queue.json", {"updated_at": iso(), "items": queue[-400:]})
    log("events", "ok", f"新增 {len(new)} 則：綠 {counts['green']}、黃 {counts['yellow']}、紅 {counts['red']}；AI 萃取 {counts['ai']} 則（AI {'可用' if ai.available() else '未設定金鑰，改用規則萃取'}）")
    return counts
