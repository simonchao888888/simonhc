"""圖片探索：依 queries.json 搜尋各來源，產生每組一張「候選縮圖總表」與 candidates.json，供人工目視挑選。

只在功能分支的 GitHub Actions 執行（工作環境網路連不到圖片來源）。輸出在 finance-lab/media-review/（不會發布到網站）。
  python3 -m pipeline.media.discover [組名 ...]
"""
from __future__ import annotations
import io, json, sys, time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .providers import PROVIDERS, get_bytes, Candidate

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "media-review"
TILE_W, TILE_H, COLS = 320, 200, 6


def font(size: int):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def sheet(group: str, cands: list[dict]) -> Path:
    rows = (len(cands) + COLS - 1) // COLS or 1
    img = Image.new("RGB", (COLS * TILE_W, rows * (TILE_H + 22)), "white")
    d, f = ImageDraw.Draw(img), font(14)
    for i, c in enumerate(cands):
        x, y = (i % COLS) * TILE_W, (i // COLS) * (TILE_H + 22)
        t, err = None, None
        for url in (c["thumb_url"], c.get("full_url")):  # Openverse 縮圖常被限流：改抓原圖再縮小
            if not url:
                continue
            try:
                t = Image.open(io.BytesIO(get_bytes(url, timeout=40))).convert("RGB")
                break
            except Exception as e:
                err = e
        if t:
            t.thumbnail((TILE_W - 4, TILE_H - 4))
            img.paste(t, (x + (TILE_W - t.width) // 2, y + (TILE_H - t.height) // 2))
        else:  # 縮圖失敗也保留編號，方便對照
            d.text((x + 8, y + 80), f"thumb error {type(err).__name__}", fill="red", font=f)
        tag = f"#{i} {c['license']} {c['width']}x{c['height']} {c.get('quality', '')}"
        d.rectangle([x, y + TILE_H, x + TILE_W - 2, y + TILE_H + 20], fill="#10243A")
        d.text((x + 4, y + TILE_H + 3), tag[:44], fill="white", font=f)
        time.sleep(0.05)
    path = OUT / f"{group}.jpg"
    img.save(path, "JPEG", quality=72, optimize=True)
    return path


def run(groups: list[str] | None = None) -> None:
    doc = json.loads((Path(__file__).with_name("queries.json")).read_text("utf-8"))
    spec, refresh = doc["groups"], set(doc.get("refresh", []))
    OUT.mkdir(exist_ok=True)
    all_out = json.loads((OUT / "candidates.json").read_text("utf-8")) if (OUT / "candidates.json").exists() else {}
    for g, queries in spec.items():
        if groups and g not in groups:
            continue
        if not groups and g in all_out and g not in refresh:
            continue  # 已探索過的組別不重跑（要重跑就列進 queries.json 的 refresh）
        seen, cands = set(), []
        for prov, q in queries:
            p = PROVIDERS[prov]
            if not p.available:
                continue
            try:
                res: list[Candidate] = p.search(q, limit=24 if prov == "commons" else 12)
            except Exception as e:
                print(f"[{g}] {prov} 「{q}」失敗：{e}")
                continue
            for c in res:
                if c.ref in seen or "personality" in c.restrictions.lower() or "trademark" in c.restrictions.lower():
                    continue
                if c.width < 1600 or c.height < 900 or c.width / max(c.height, 1) < 1.2:
                    continue  # 只收橫式、足夠大的圖
                seen.add(c.ref)
                cands.append({**c.to_dict(), "query": q})
            time.sleep(0.5 if prov == "commons" else 4)
        cands.sort(key=lambda c: (c["quality"] == "", c["provider"] != "commons"))
        cands = cands[:54]
        all_out[g] = cands
        print(f"[{g}] 候選 {len(cands)} 張 → {sheet(g, cands).name}", flush=True)
        (OUT / "candidates.json").write_text(json.dumps(all_out, ensure_ascii=False, indent=1), "utf-8")  # 每組完成就存檔


if __name__ == "__main__":
    run(sys.argv[1:] or None)
