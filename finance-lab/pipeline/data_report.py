"""產生數據查證報告 docs/DATA_VERIFICATION.md：逐項列出官方來源、序列代碼、單位、資料期間、公布時程、擷取時間、時效判斷與修訂紀錄。
用法：python3 -m pipeline.data_report"""
from __future__ import annotations
import json
from .common import ROOT, REG, load
from .indicators import STALE_DAYS, code_of, is_stale


def main() -> str:
    reg = {i["id"]: i for i in REG["indicators"]}
    d = load("indicators.json", {"items": []})
    rows = []
    for i in d["items"]:
        r = reg.get(i["id"], {})
        code = code_of(r) if r else ""
        lim = r.get("stale_days", STALE_DAYS.get(i.get("freq"), 90))
        if i.get("status") != "ok":
            st = {"pending": "端點驗證中（不顯示數值）", "stale": "擷取失敗，沿用上次資料並標示", "error": "尚未取得"}.get(i.get("status"), i.get("status"))
        elif i.get("freq") == "event":
            st = f"現行有效（自 {(i.get('history') or [{}])[-1].get('date', i.get('period'))} 起適用）"
        else:
            st = "資料延遲" if is_stale({**i, "stale_days": lim}) else f"正常（{lim} 天內有新一期）"
        val = i.get("value")
        val = f"{val[0]}–{val[1]}" if isinstance(val, list) else val
        rows.append(f"| {i['name']} | {r.get('origin', i.get('origin'))} | `{code}` | {i.get('unit')} | {val if val is not None else '—'} | {i.get('period') or '—'} | {r.get('release', '—')} | {(i.get('fetched_at') or '—')[:16]} | {st} | {len(i.get('revisions') or [])} |")
    md = ("# 金融數據查證報告\n\n"
          f"資料擷取時間：{(d.get('updated_at') or '—')[:16]}（台灣時間）。本報告由 `python3 -m pipeline.data_report` 依 src/data/indicators.json 與 pipeline/sources.json 自動產生。\n\n"
          "時效規則：日資料超過 10 天、月資料超過 100 天（台灣央行月資料 95 天、逾放比 135 天）、季資料超過 200 天沒有新一期，就標示「資料延遲」；政策利率屬事件型，以起適用日標示，不以擷取日冒充新數據。擷取失敗時沿用上次成功的資料並標示，不補造數據。\n\n"
          "| 指標 | 官方來源 | 序列代碼 | 單位 | 數值 | 資料期間 | 公布時程 | 本站擷取 | 時效判斷 | 修訂紀錄筆數 |\n|---|---|---|---|---|---|---|---|---|---|\n" + "\n".join(rows) + "\n")
    (ROOT / "docs/DATA_VERIFICATION.md").write_text(md, "utf-8")
    return md


if __name__ == "__main__":
    print(main())
