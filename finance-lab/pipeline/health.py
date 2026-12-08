"""來源健康狀態：每次真實擷取後寫入 sources_health.json（不預填成功紀錄）。"""
from __future__ import annotations
from .common import REG, iso, load, mask, save


def record(source_id: str, ok: bool, error: str = "", items: int | None = None) -> None:
    h = load("sources_health.json", {})
    r = h.get(source_id, {"last_success_at": None, "last_error_at": None, "retry_count": 0, "health_status": "unknown"})
    if ok:
        r.update(last_success_at=iso(), retry_count=0, health_status="healthy", last_error=None)
        if items is not None:
            r["last_items"] = items
    else:
        r["retry_count"] = r.get("retry_count", 0) + 1
        r.update(last_error_at=iso(), last_error=mask(error)[:300],
                 health_status="down" if r["retry_count"] >= 3 else "degraded")
    h[source_id] = r
    save("sources_health.json", h)


def summary() -> list[dict]:
    h = load("sources_health.json", {})
    out = []
    for s in REG["sources"]:
        r = h.get(s["source_id"], {})
        out.append({**{k: s[k] for k in ("source_id", "institution", "country", "source_type", "endpoint", "priority", "parser", "parser_version", "update_frequency", "rate_limit", "authorization_requirements", "licensing_status", "verification")},
                    "last_success_at": r.get("last_success_at"), "last_error_at": r.get("last_error_at"),
                    "retry_count": r.get("retry_count", 0),
                    "health_status": r.get("health_status", "not_polled" if s["parser"] in ("none", "via_fred", "pending", "-") else "unknown")})
    return out
