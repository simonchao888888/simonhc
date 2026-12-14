"""圖片配對準確率報告：docs/IMAGE_MATCHING.md。檢查每則新聞第一順位圖片的國家、機構、年代是否相符。
用法：python3 -m pipeline.media.report [舊版 media_assignments.json 路徑（選填，用來比較改版前）]"""
from __future__ import annotations
import json, sys
from ..common import ROOT, load
from . import matcher


def audit(assign: dict, events: dict, lib: dict) -> tuple[list[dict], int]:
    rows, bad = [], 0
    for eid, v in assign.items():
        e = events.get(eid)
        if not e or not v.get("candidates"):
            continue
        a = lib.get(v["candidates"][0], {})
        f = matcher.facts(a) if a else {}
        issues = []
        if a.get("tier") != 5:
            if matcher.country_ok(e.get("country"), f.get("country")) is None:
                issues.append(f"國家不符（{f.get('country')}≠{e.get('country')}）")
            if f.get("institution") and f["institution"] != v.get("institution"):
                issues.append(f"機構不符（{f['institution']}）")
            if f.get("era") == "historic":
                issues.append("歷史照片")
        bad += bool(issues)
        rows.append({"title": e["title"][:48], "country": e.get("country"), "inst": v.get("institution"), "img": a.get("asset_id"),
                     "score": v.get("top_score"), "fallback": v.get("fallback"), "issues": issues})
    return rows, bad


def main(old_path: str | None = None) -> str:
    lib = {a["asset_id"]: a for a in load("media.json", {"assets": []})["assets"]}
    events = {e["id"]: e for e in load("events.json", {"items": []})["items"]}
    new = load("media_assignments.json", {}).get("events", {})
    rows, bad = audit(new, events, lib)
    n = len(rows)
    md = ["# 圖片配對準確率報告", "",
          "配對規則（V5.3）：主題 35％、國家 25％、機構 20％、事件與年代 10％、品牌視覺品質 10％；授權是前提不參與加權；國家或機構明顯不符直接排除；最高分低於 80 分改用品牌分類插圖；新聞不用 AI 生成圖片。", ""]
    if old_path:
        old = json.loads(open(old_path, encoding="utf-8").read()).get("events", {})
        orows, obad = audit(old, events, lib)
        md += [f"- 改版前：{len(orows)} 則新聞中，第一順位圖片國家／機構／年代不符 **{obad} 則**（{obad / max(len(orows), 1):.0%}）。"]
    fb = sum(1 for r in rows if r["fallback"])
    md += [f"- 改版後：{n} 則新聞中，第一順位圖片不符 **{bad} 則**（準確率 {(n - bad) / max(n, 1):.0%}）；其中 {fb} 則因沒有 80 分以上的照片改用品牌分類插圖。", "",
           "| 新聞 | 國家 | 機構 | 選用圖片 | 分數 | 檢查 |", "|---|---|---|---|---|---|"]
    for r in rows:
        md.append(f"| {r['title']} | {r['country'] or '—'} | {r['inst'] or '—'} | {r['img']} | {r['score'] if r['score'] is not None else '品牌插圖'} | {'、'.join(r['issues']) or '✓'} |")
    (ROOT / "docs/IMAGE_MATCHING.md").write_text("\n".join(md) + "\n", "utf-8")
    return "\n".join(md[:6])


if __name__ == "__main__":
    print(main(sys.argv[1] if len(sys.argv) > 1 else None))
