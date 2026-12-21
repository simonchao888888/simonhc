"""政策事件：擷取官方新聞 → 去重 → 取原文 → AI 萃取（或規則萃取）→ 評分 → 查證分級。
輸出 src/data/events.json（已發布＝綠色、已審核通過的黃色）與 review_queue.json（黃色待審、紅色禁止）。"""
from __future__ import annotations
import json, os, re, urllib.request
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path
from . import ai, parsers
from .common import REG, ROOT, FetchError, fetch, iso, load, log, now, save, sha, pct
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
        items, errs = None, []
        # 主要端點失敗時依序改用 fallbacks（例如金管會：官方 RSS 開放資料 → 新聞稿列表頁），並記錄實際使用哪一個
        for alt in [{"endpoint": s["endpoint"], "parser": s["parser"]}] + s.get("fallbacks", []):
            try:
                raw = fetch(alt["endpoint"], accept="application/rss+xml, application/xml, text/html")
                items = parsers.rss(raw) if alt["parser"] == "rss" else parsers.list_html(raw, alt["endpoint"], must=LIST_PATTERN[alt["parser"]])
                break
            except (FetchError, ValueError) as e:
                errs.append(str(e))
        if items is None:
            record(s["source_id"], False, " ｜ ".join(errs)[:500])
            log("collect", "error", f"{s['source_id']}: {errs}")
            continue
        record(s["source_id"], True, items=len(items))
        if errs:
            log("collect", "warn", f"{s['source_id']} 主要端點失敗，已改用備援：{errs[0][:160]}")
        for it in items:
            docs.append({**it, "source_id": s["source_id"], "institution": s["institution"], "country": s["country"], "topic": s["topic"]})
    return docs


def _day(s: str | None):
    try:
        return datetime.fromisoformat((s or "")[:10]).date()
    except ValueError:
        return None


def dedupe(docs: list[dict], known: list[dict]) -> list[dict]:
    """網址相同一定是重複；標題相似只在發布日相差 3 天內才視為同一則。
    （修正 2026-12：每次 FOMC 聲明標題都是「Federal Reserve issues FOMC statement」、央行每季決議新聞稿標題也相同，
    舊規則只比標題，導致 10/29 之後的 FOMC 升息聲明全部被當成重複而漏收。）"""
    seen_urls = {e["url_key"] for e in known}
    seen = [(e["title"], _day(e.get("published"))) for e in known[-400:]]
    out = []
    for d in sorted(docs, key=lambda x: x.get("published") or "", reverse=True):
        d["url_key"] = parsers.norm_url(d["url"])
        if d["url_key"] in seen_urls:
            continue
        dd = _day(d.get("published"))
        if any(SequenceMatcher(None, d["title"], t).ratio() > 0.92 and (dd is None or td is None or abs((dd - td).days) <= 3) for t, td in seen):
            continue
        seen_urls.add(d["url_key"]); seen.append((d["title"], dd))
        out.append(d)
    return out


# ───── 官方利率決議：規則擷取（不靠 AI），數字逐字取自官方原文 ─────
_FRAC = {"": 0.0, "1/4": 0.25, "1/2": 0.5, "3/4": 0.75, "1/8": 0.125, "3/8": 0.375, "5/8": 0.625, "7/8": 0.875}


def _num(txt: str) -> float:
    if txt.strip() in _FRAC:
        return _FRAC[txt.strip()]
    m = re.fullmatch(r"(\d+)(?:-(\d/\d))?", txt.strip())
    if m:
        return int(m.group(1)) + _FRAC.get(m.group(2) or "", 0.0)
    return float(txt)


def rate_decision(item: dict, text: str) -> dict | None:
    """FOMC 聲明或央行理監事會決議 → {bank, action, lo, hi / rate, change_bp, vote, effective, quote}；擷取不到就回 None（不猜）。"""
    t = text or ""
    if item.get("source_id", "").startswith("fed") and re.search(r"FOMC statement", item["title"], re.I):
        m = re.search(r"decided to (raise|lower|maintain)\s+the target range for the federal funds rate(?: by ([\d/\-]+) percentage point)?\s+(?:at|to)\s+([\d\-/]+) to ([\d\-/]+) percent", t)
        if not m:
            return None
        act = {"raise": "升息", "lower": "降息", "maintain": "維持不變"}[m.group(1)]
        by = m.group(2)
        vote = re.search(r"statement for release by a (\d+-\d+) vote", t)
        return {"bank": "Fed", "action": act, "lo": _num(m.group(3)), "hi": _num(m.group(4)), "change_bp": round(_num(by) * 100 * (1 if m.group(1) == "raise" else -1)) if by else 0,
                "vote": vote.group(1) if vote else None, "quote": m.group(0)[:220], "published": (item.get("published") or "")[:10]}
    if item.get("source_id", "").startswith("cbc") and "理監事" in item["title"]:
        m = re.search(r"重貼現率、擔保放款融通利率及短期融通利率[，,]?\s*分別(調升|調降|維持)(?:年息)?\s*([\d.]+)%、([\d.]+)%及([\d.]+)%", t)
        if not m:
            return None
        return {"bank": "CBC", "action": {"調升": "升息", "調降": "降息", "維持": "維持不變"}[m.group(1)], "rate": float(m.group(2)), "quote": m.group(0)[:220], "published": (item.get("published") or "")[:10]}
    return None


def decision_summary(f: dict) -> str:
    if f["bank"] == "Fed":
        chg = f"{'調升' if f['change_bp'] > 0 else '調降'} {abs(f['change_bp'])} 個基點（{abs(f['change_bp']) / 100:g} 個百分點）" if f["change_bp"] else "維持不變"
        vote = f"，投票 {f['vote']}" if f.get("vote") else ""
        rng = f"新區間為 {pct(f['lo'])}–{pct(f['hi'])}" if f["change_bp"] else f"維持在 {pct(f['lo'])}–{pct(f['hi'])}"
        return f"聯準會 FOMC 宣布聯邦資金利率目標區間{chg if f['change_bp'] else '不變'}，{rng}{vote}。"
    return f"中央銀行理監事會決議重貼現率{f['action'] if f['action'] != '升息' else '調升'}，現為年息 {f['rate']:g}%。"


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
            "published": d.get("published"), "collected_at": iso(), "extract": ex, "official_summary": (d.get("summary") or "")[:400] or None, "scores": scores, "score": total(scores),
            "method": "ai" if ex else "rule", "content_hash": sha(text)[:16] if text else None,
        }
        tier, checks = verify(item, text, known)
        dec_ = rate_decision(item, text)
        if dec_ and tier == "yellow":
            # 央行利率決議是官方事實公告：以規則擷取的決議數字（逐字取自原文）直接發布；AI 或人工的「解讀」仍走審核
            tier = "green"; checks.append(f"✓ 官方利率決議：規則擷取「{dec_['quote'][:80]}…」，數字逐字取自原文，直接發布")
            item["verification"]["rules"].append("✓ 央行利率決議屬官方事實公告，直接發布")
        if dec_:
            item.update(decision=dec_, decision_summary=decision_summary(dec_), importance="rate_decision")
            item["score"] = max(item["score"], 95)
            counts["rate_decisions"] = counts.get("rate_decisions", 0) + 1
        item.update(tier=tier, checks=checks, newsletter_candidate=item["score"] >= THRESHOLD and tier == "green")
        known.append(item)
        counts[tier] += 1
        if tier == "green":
            events.append(item)
        else:
            item["review_status"] = "pending" if tier == "yellow" else "blocked"
            queue.append(item)
    # 之前因「政策變更需人工審核」卡在佇列的官方利率決議：重新以規則擷取，成功就發布
    for q in [q for q in queue if q.get("tier") == "yellow" and q.get("review_status") == "pending"]:
        text = source_text(q["url"])
        d_ = rate_decision(q, text)
        if d_:
            q.update(tier="green", decision=d_, decision_summary=decision_summary(d_), importance="rate_decision", review_status="auto-official",
                     newsletter_candidate=True, score=max(q.get("score", 0), 95))
            q.setdefault("checks", []).append("✓ 官方利率決議：規則擷取，數字逐字取自原文")
            events.append(q); queue.remove(q); counts["green"] += 1
            counts["rate_decisions"] = counts.get("rate_decisions", 0) + 1
    for e in events:  # 摘要文字規則更新時，重算既有決議的摘要（數字不變）
        if e.get("decision"):
            e["decision_summary"] = decision_summary(e["decision"])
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
