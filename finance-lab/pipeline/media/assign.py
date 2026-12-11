"""把配對引擎套用到目前的新聞與電子報，輸出 src/data/media_assignments.json，並更新圖庫使用頻率（media_usage.json）。

- 結果是穩定的：同一則新聞、同一個圖庫，重跑得到同樣的排序；只有新聞或圖庫變動時檔案才會改變（避免無謂的 commit）。
- 後台的人工指定（media_overrides.json，由 Worker 後台匯出）優先於自動配對。
  python3 -m pipeline.media.assign
"""
from __future__ import annotations
import json, os, urllib.request
from ..common import load, save, iso, log
from . import matcher


def fetch_overrides() -> bool:
    """從 Worker 取回後台的人工換圖與重新分類，存成 media_overrides.json（網站建置時讀取）。未設定 Worker 時略過。"""
    base, tok = os.environ.get("FIN_WORKER_URL"), os.environ.get("FIN_ADMIN_TOKEN")
    if not (base and tok):
        return False
    try:
        req = urllib.request.Request(base.rstrip("/") + "/api/admin/media/overrides", headers={"authorization": f"Bearer {tok}"})
        with urllib.request.urlopen(req, timeout=20) as r:
            j = json.loads(r.read())
    except Exception as e:  # noqa: BLE001
        log("media", "error", f"無法取得後台圖片指定：{e}")
        return False
    data = {"targets": j.get("targets") or {}, "categories": j.get("categories") or {}}
    prev = load("media_overrides.json", {})
    if data != {k: prev.get(k) or {} for k in ("targets", "categories")}:
        save("media_overrides.json", {**data, "updated_at": iso()})
        log("media", "ok", f"套用後台圖片指定：版位 {len(data['targets'])} 筆、分類 {len(data['categories'])} 筆")
        return True
    return False


def library() -> list[dict]:
    lib = load("media.json", {"assets": []}).get("assets", [])
    cats = load("media_overrides.json", {}).get("categories", {})
    return [{**a, "category": cats.get(a["asset_id"], a["category"])} for a in lib]


def run() -> dict:
    fetch_overrides()
    lib = library()
    if not lib:
        log("media", "skip", "圖庫尚未建立（media.json 不存在），略過圖片配對")
        return {"events": 0}
    events = load("events.json", {"items": []}).get("items", [])
    prev = load("media_assignments.json", {})
    out = {}
    for e in events:
        m = matcher.match(e, lib, use_ai=True)
        out[e["id"]] = {**{k: m[k] for k in ("theme", "institution", "country", "confidence", "method", "candidates")},
                        "top_score": (m.get("scored") or [{}])[0].get("score"), "fallback": m.get("fallback")}
    changed = out != prev.get("events")
    data = {"updated_at": prev.get("updated_at") if not changed else iso(), "events": out}
    if changed or not prev:
        save("media_assignments.json", data)
        # 使用頻率：目前被排在第一順位的圖片才算「使用中」
        use = {}
        for v in out.values():
            if v["candidates"]:
                use[v["candidates"][0]] = use.get(v["candidates"][0], 0) + 1
        usage = load("media_usage.json", {})
        now = iso()
        for aid, n in use.items():
            rec = usage.get(aid, {})
            usage[aid] = {"usage_count": n, "last_used_at": now if rec.get("usage_count") != n else rec.get("last_used_at", now)}
        for aid in list(usage):
            if aid not in use:
                usage[aid] = {"usage_count": 0, "last_used_at": usage[aid].get("last_used_at")}
        save("media_usage.json", usage)
    themes = {}
    for v in out.values():
        themes[v["theme"]] = themes.get(v["theme"], 0) + 1
    log("media", "ok", f"新聞圖片配對 {len(out)} 則：" + "、".join(f"{k} {n}" for k, n in sorted(themes.items())))
    return {"events": len(out), "themes": themes, "changed": changed}


if __name__ == "__main__":
    print(run())
