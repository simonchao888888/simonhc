"""銀行 VIP 官方來源每日監測：每家銀行每天最多請求一次官方 VIP／財富管理頁，用內容雜湊判斷是否變動。

- 只記錄「有沒有變動」，不自動改寫權益內容；有變動時標示「待重新查證」，由人工（或日後設定的 AI 萃取）處理。
- 來源連線失敗時保留上一筆紀錄並標示來源異常；不繞過登入、付費牆或反爬蟲（403／429 直接記錄，不重試換手法）。
- 優惠有到期日（fields.*.expires 或 events）時，到期後自動標示已到期。
  python3 -m pipeline.banks
"""
from __future__ import annotations
import hashlib, json, re, time, urllib.parse
from .common import ROOT, FetchError, fetch, iso, load, log, now, save

SEED = ROOT / "src" / "data" / "banks.json"


def _norm(raw: bytes) -> str:
    t = raw.decode("utf-8", "replace")
    t = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", t)
    t = re.sub(r"(?s)<[^>]+>", " ", t)
    t = re.sub(r"\d{1,2}:\d{2}(:\d{2})?|csrf\w*|nonce\w*", " ", t)  # 去掉頁面上的時間戳等每次都變的雜訊
    return re.sub(r"\s+", " ", t).strip()


def run(limit: int | None = None) -> dict:
    banks = json.loads(SEED.read_text(encoding="utf-8"))["banks"]
    prev = load("bank_watch.json", {"banks": {}})["banks"]
    out, counts = {}, {"unchanged": 0, "changed": 0, "error": 0, "new": 0}
    today = now().date().isoformat()
    for b in banks[: limit or len(banks)]:
        url = b["vip"].get("source") or b["website"]
        p = prev.get(b["id"], {})
        if p.get("checked_at", "")[:10] == today and p.get("status") != "error":
            out[b["id"]] = p; continue  # 同一天不重複請求
        rec = {"url": url, "checked_at": iso(), "hash": p.get("hash"), "changed_at": p.get("changed_at"), "history": p.get("history", [])[-20:]}
        try:
            txt = _norm(fetch(url, accept="text/html, application/pdf, */*", timeout=25, retries=2, use_cache=False))
            h = hashlib.sha256(txt.encode()).hexdigest()[:20]
            if not p.get("hash"):
                rec.update(status="new", hash=h)
            elif h != p["hash"]:
                rec.update(status="changed", hash=h, changed_at=iso())
                rec["history"].append({"at": iso(), "old": p["hash"], "new": h})
            else:
                rec.update(status="unchanged")
            rec["error"] = None
        except (FetchError, ValueError) as e:
            rec.update(status="error", error=str(e)[:200], last_ok_status=p.get("status"))
        # 到期標示
        rec["expired"] = [e for e in b.get("events", []) if e.get("type") == "expiry" and e.get("date", "9999") < today]
        counts[rec["status"]] += 1
        out[b["id"]] = rec
        time.sleep(1.0)
    save("bank_watch.json", {"updated_at": iso(), "counts": counts, "banks": out})
    log("banks", "ok" if counts["error"] < len(out) else "error", f"銀行官方來源監測：{counts}")
    return counts


if __name__ == "__main__":
    print(run())
