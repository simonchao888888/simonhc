"""行事曆待核對：新聞庫出現日程類官方公告（例如央行「理監事聯席會議預定日期」、Fed meeting calendar），
而行事曆還沒有引用該公告網址時，列入 calendar_review.json 讓人工核對日期後再加入 calendar.json。
不自動解析日期寫進行事曆，避免把新聞內容誤判成正式日程。"""
from __future__ import annotations

import re

from .common import iso, load, save

PAT = re.compile(r"(預定日期|會議日程|會議日期|meeting calendar|meeting schedule|monetary policy meetings in \d{4})", re.I)


def run() -> dict:
    cal = load("calendar.json", {"items": []})
    used = {i.get("url") for i in cal.get("items", [])}
    review = load("calendar_review.json", {"items": []})
    known = {r["url"]: r for r in review.get("items", [])}
    added = 0
    for e in load("events.json", {"items": []}).get("items", []):
        url, title = e.get("url"), e.get("title") or ""
        if not url or not PAT.search(title):
            continue
        if url in used:
            if url in known:
                known[url]["status"] = "done"
            continue
        if url not in known:
            known[url] = {"url": url, "title": title, "institution": e.get("institution"), "published": (e.get("published") or "")[:10], "found_at": iso(), "status": "pending"}
            added += 1
    items = sorted(known.values(), key=lambda r: r.get("published") or "", reverse=True)[:50]
    save("calendar_review.json", {**{k: v for k, v in review.items() if k != "items"}, "updated_at": iso(), "items": items})
    return {"pending": sum(1 for r in items if r["status"] == "pending"), "added": added}
