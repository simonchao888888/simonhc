"""建立 Media Asset Library：讀取 catalog.json（人工挑選結果）→ 查授權與作者 → 下載 → 裁切轉檔 → 去重 → 寫入 src/data/media.json。

- 授權不在允許清單、下載失敗、與既有圖片內容重複或近似重複的項目會被略過並記錄原因（不會讓整批失敗）。
- 已處理過且內容雜湊相同的圖片不重新轉檔（只更新中繼資料），重跑是冪等的。
- 品牌預設封面（brand.py 產生）一併收錄，作為配對引擎的最後一層備援。
  python3 -m pipeline.media.build
"""
from __future__ import annotations
import json, sys, time
from datetime import datetime, timezone, timedelta
from pathlib import Path

from .providers import PROVIDERS, ALLOWED, LICENSE_URL, PROVIDER_NAME, get_bytes, normalize_license
from . import images, brand

ROOT = Path(__file__).resolve().parents[2]
CATALOG = Path(__file__).with_name("catalog.json")
PUBLIC = ROOT / "public"
LIB = ROOT / "src" / "data" / "media.json"
STATUS = ROOT / "src" / "data" / "media_status.json"
TW = timezone(timedelta(hours=8))
CATEGORIES = ("hero", "realestate", "bonds", "stocks", "banking", "insurance", "tech", "business", "policy")
REQUIRED = ("asset_id", "category", "subcategory", "tags", "institution", "country", "source_url", "license_type", "attribution",
            "usage_rights", "ai_generated", "alt_text", "width", "height", "file_size", "storage_path", "content_hash",
            "created_at", "last_used_at", "usage_count")


def usage_rights(lic: str, provider: str) -> str:
    if lic in ("cc0", "pd", "pdm"):
        return "公有領域或放棄著作權：可商用、可修改，本站仍標示來源。"
    if lic.startswith("cc-by-sa"):
        return "可商用、可修改；須署名並以相同授權（CC BY-SA）分享改作（含加上文字的社群圖）。"
    if lic.startswith("cc-by"):
        return "可商用、可修改；須署名作者、來源與授權。"
    if lic == "pexels":
        return "Pexels 授權：可商用、可修改，不需署名（本站仍標示）；不得單獨轉售原圖或暗示代言。"
    if lic == "brand-original":
        return "本站自行製作的品牌插圖，可自由使用於本站與社群。"
    return "依來源授權條款"


def load_existing() -> dict:
    if LIB.exists():
        return {a["asset_id"]: a for a in json.loads(LIB.read_text("utf-8")).get("assets", [])}
    return {}


def run() -> dict:
    cat = json.loads(CATALOG.read_text("utf-8"))
    entries = cat.get("assets", [])
    existing = load_existing()
    now = datetime.now(TW).isoformat(timespec="seconds")
    report = {"ok": [], "skipped": []}

    # 1) 依來源批次查詢授權與下載網址
    meta = {}
    by_prov: dict[str, list] = {}
    for e in entries:
        by_prov.setdefault(e["provider"], []).append(e)
    for prov, es in by_prov.items():
        p = PROVIDERS.get(prov)
        if not p or not p.available or not hasattr(p, "lookup"):
            for e in es:
                report["skipped"].append((e["id"], f"來源 {prov} 無法使用"))
            continue
        for c in p.lookup([e["ref"] for e in es]):
            meta[(prov, c.ref)] = c
        if prov == "commons":
            # 寬幅照片裁成 3:2 後，1920px 縮圖不夠做出 1600（主視覺 1920）的大圖 → 改抓 3840px 標準縮圖
            def need(e):
                c = meta.get((prov, e["ref"]))
                if not c or not c.height:
                    return False
                top = images.HERO_WIDTHS[-1] if ("hero" in e.get("roles", []) or e["category"] == "hero") else images.WIDTHS[-1]
                return c.width > 1920 and c.width / c.height > images.RATIO and top * (c.width / c.height) / images.RATIO > 1920
            wide = [e["ref"] for e in es if need(e)]
            if wide:
                for c in p.lookup(wide, width=3840):
                    meta[(prov, c.ref)] = c

    assets, seen_hash, seen_dhash = [], {}, {}
    for e in entries:
        aid, catg = e["id"], e["category"]
        if catg not in CATEGORIES:
            report["skipped"].append((aid, f"分類 {catg} 不在八大主題內")); continue
        c = meta.get((e["provider"], e["ref"]))
        if not c:
            report["skipped"].append((aid, "查不到來源資料")); continue
        lic = c.license
        if lic not in ALLOWED:
            report["skipped"].append((aid, f"授權不允許：{lic}")); continue
        if "personality" in c.restrictions.lower() or "trademark" in c.restrictions.lower():
            report["skipped"].append((aid, f"有使用限制：{c.restrictions[:60]}")); continue
        try:
            raw = get_bytes((c.thumb_url if c.provider == "commons" else c.full_url) or c.full_url, timeout=90)  # Commons 取 1920px 標準縮圖
            time.sleep(0.4)
            img = images.open_image(raw)
        except Exception as ex:
            report["skipped"].append((aid, f"下載或解碼失敗：{type(ex).__name__}")); continue
        h, dh = images.sha256(raw), images.dhash(img)
        if h in seen_hash:
            report["skipped"].append((aid, f"與 {seen_hash[h]} 內容相同")); continue
        near = next((k for k, v in seen_dhash.items() if images.hamming(v, dh) <= 6), None)
        if near:
            report["skipped"].append((aid, f"與 {near} 近似重複")); continue
        seen_hash[h], seen_dhash[aid] = aid, dh
        # 主體位置（原圖百分比）→ 3:2 母版的裁切範圍 → 主體在母版中的位置（給 CSS object-position 與社群圖）
        subject = tuple(e.get("subject") or e.get("focal") or (50, 50))
        box = images.crop_box(img.size, subject)
        focal = images.focal_in_box(img.size, box, subject)
        # 檔名含「原圖內容＋裁切＋壓縮版本」的雜湊：換裁切或壓縮參數就換檔名，長效快取不會拿到舊圖
        variant = images.sha256(f"{h}:{box}:{images.ENC_VERSION}".encode())[:8]
        base = PUBLIC / "media" / catg / f"{aid}-{variant}"
        roles = e.get("roles", [])
        widths = images.HERO_WIDTHS if ("hero" in roles or catg == "hero") else images.WIDTHS
        old = existing.get(aid)
        plan = f"{box[2] - box[0]}x{box[3] - box[1]}:{','.join(map(str, widths))}:{images.PLAN_VERSION}"  # 母版大小與尺寸規劃
        if (old and old.get("storage_path") == f"/media/{catg}/{aid}-{variant}" and old.get("plan") == plan
                and all((PUBLIC / old["storage_path"].lstrip("/")).with_name(n).exists() for n in old.get("files", {}))
                and all(sz <= images.budget_for(n) for n, sz in old.get("files", {}).items())):
            files, made, jpeg = old["files"], old["widths"], old["jpeg_width"]
        else:
            d = images.derivatives(img.crop(box), base, widths)
            files, made, jpeg = d["sizes"], d["widths"], d["jpeg"]
        top = max(made)
        assets.append({
            "asset_id": aid, "category": catg, "subcategory": e.get("subcategory", ""), "tags": e.get("tags", []),
            "institution": e.get("institution"), "country": e.get("country"), "roles": roles,
            "title": c.title[:160], "source_url": c.source_url, "provider": c.provider, "provider_name": PROVIDER_NAME.get(c.provider, c.provider),
            "license_type": lic, "license_name": ALLOWED[lic], "license_url": LICENSE_URL.get(lic, ""), "author": c.author,
            "attribution": c.attribution, "usage_rights": usage_rights(lic, c.provider), "ai_generated": False, "tier": 3,
            "alt_text": e["alt"], "focal": focal, "subject": list(subject), "crop": [round(v / d * 100, 1) for v, d in zip(box, img.size * 2)], "width": top, "height": round(top / images.RATIO),
            "file_size": sum(files.values()), "files": files, "widths": made, "jpeg_width": jpeg,
            "storage_path": f"/media/{catg}/{aid}-{variant}", "plan": plan, "content_hash": h, "dhash": dh, "original_size": [c.width, c.height],
            "created_at": (old or {}).get("created_at", now), "last_used_at": (old or {}).get("last_used_at"), "usage_count": (old or {}).get("usage_count", 0),
        })
        report["ok"].append(aid)

    # 2) 品牌預設封面（最後一層備援）
    assets += brand.build(PUBLIC, now, existing)

    # 3) 清掉不再使用的舊檔（只留目前圖庫紀錄裡的檔案；換裁切、換尺寸後的舊檔一併移除）
    keep = {n for a in assets for n in a.get("files", {})}
    for f in (PUBLIC / "media").rglob("*.*"):
        if f.suffix in (".avif", ".webp", ".jpg") and f.name not in keep:
            f.unlink()

    for a in assets:
        missing = [k for k in REQUIRED if k not in a]
        assert not missing, (a["asset_id"], missing)
    LIB.write_text(json.dumps({"generated_at": now, "count": len(assets), "assets": assets}, ensure_ascii=False, indent=1), "utf-8")
    from .providers import provider_status
    STATUS.write_text(json.dumps({"updated_at": now, "providers": provider_status(), "skipped": report["skipped"]}, ensure_ascii=False, indent=1), "utf-8")
    print(f"圖庫：{len(report['ok'])} 張授權圖片＋{len(assets) - len(report['ok'])} 張品牌封面；略過 {len(report['skipped'])} 張")
    for aid, why in report["skipped"]:
        print(f"  略過 {aid}：{why}")
    return report


if __name__ == "__main__":
    r = run()
    sys.exit(0)
