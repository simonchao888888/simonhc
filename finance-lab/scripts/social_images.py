"""社群分享圖片：每篇文章產生 1200×630（Open Graph）、1080×1080（方形）、1080×1920（直式）三種尺寸，
另產生首頁、八大主題與每期電子報的 1200×630 分享圖。

- 統一品牌模板：深海軍藍、香檳金、Logo、標題、主題照片；中文標題以程式排版（含標點避頭尾），不用 AI 生成文字。
- 照片沿用網站圖庫（public/media），CC BY／CC BY-SA 照片會在圖上署名。
- 只輸出檔案到 public/social/，不會自動發布到任何社群帳號。
在網站建置前執行（Finance deploy）：python3 scripts/social_images.py
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pipeline.newsletter import articles  # noqa: E402

OUT = ROOT / "public" / "social"
NAVY, NAVY_DEEP, GOLD, WHITE, MIST = (16, 36, 58), (11, 27, 46), (184, 155, 98), (255, 255, 255), (201, 211, 224)
CAT = {"mortgage": "房屋融資", "credit": "個人信用及銀行授信", "asset": "資產融資", "business": "企業融資", "basics": "金融基礎知識", "tech": "科技業金融知識", "risk": "金融風險教育"}
NO_START = set("，。、；：？！」』）》〉,.;:?!)]%")
NO_END = set("「『（《〈([")


def find_font(weight: str) -> tuple[str, int]:
    cands = [f"/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc", f"/usr/share/fonts/noto-cjk/NotoSansCJK-{weight}.ttc"]
    for p in cands:
        if Path(p).exists():
            for i in range(10):
                try:
                    if ImageFont.truetype(p, 12, index=i).getname()[0] == "Noto Sans CJK TC":
                        return p, i
                except OSError:
                    break
    raise SystemExit("找不到 Noto Sans CJK TC 字型（請安裝 fonts-noto-cjk）")


BOLD, REG = find_font("Bold"), find_font("Regular")
F = lambda spec, size: ImageFont.truetype(spec[0], size, index=spec[1])


def tokens(text: str) -> list[str]:
    return re.findall(r"[A-Za-z0-9][A-Za-z0-9.,%+\-/]*|\s|.", text)


def wrap(text: str, font, width: int, max_lines: int) -> list[str]:
    lines, cur = [], ""
    for t in tokens(text):
        if font.getlength(cur + t) <= width or not cur:
            cur += t
            continue
        if t in NO_START:                      # 標點不放行首：留在本行（允許略超出）
            cur += t
            continue
        if cur and cur[-1] in NO_END:          # 開括號不放行尾：一起帶到下一行
            lines.append(cur[:-1].rstrip()); cur = cur[-1] + t.lstrip()
        else:
            lines.append(cur.rstrip()); cur = t.lstrip()
    if cur.strip():
        lines.append(cur.rstrip())
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines[-1] and font.getlength(lines[-1] + "…") > width:
            lines[-1] = lines[-1][:-1]
        lines[-1] += "…"
    return lines


def fit_title(text: str, width: int, sizes: list[int], max_lines: int):
    for s in sizes:
        f = F(BOLD, s)
        ls = wrap(text, f, width, 99)
        if len(ls) <= max_lines:
            return f, ls
    f = F(BOLD, sizes[-1])
    return f, wrap(text, f, width, max_lines)


def cover(img: Image.Image, w: int, h: int, focal=(50, 50)) -> Image.Image:
    r = max(w / img.width, h / img.height)
    im = img.resize((round(img.width * r), round(img.height * r)), Image.Resampling.LANCZOS)
    x = min(max(round(im.width * focal[0] / 100 - w / 2), 0), im.width - w)
    y = min(max(round(im.height * focal[1] / 100 - h / 2), 0), im.height - h)
    return im.crop((x, y, x + w, y + h))


def gradient(w: int, h: int, stops: list[tuple[float, int]], horizontal: bool) -> Image.Image:
    """回傳 L 模式透明度遮罩：stops 為 (位置 0–1, 不透明度 0–255)。"""
    n = w if horizontal else h
    vals = []
    for i in range(n):
        t = i / max(n - 1, 1)
        for (a, va), (b, vb) in zip(stops, stops[1:]):
            if a <= t <= b:
                vals.append(round(va + (vb - va) * ((t - a) / (b - a) if b > a else 0)))
                break
        else:
            vals.append(stops[-1][1])
    line = Image.new("L", (n, 1)); line.putdata(vals)
    return line.resize((w, h)) if horizontal else line.rotate(-90, expand=True).resize((w, h))


def logo(d: ImageDraw.ImageDraw, x: int, y: int, s: int):
    d.rounded_rectangle([x, y, x + s, y + s], radius=s * .2, fill=GOLD)
    k = s / 34
    d.line([(x + 9 * k, y + 23 * k), (x + 9 * k, y + 12 * k), (x + 17 * k, y + 8 * k), (x + 25 * k, y + 12 * k), (x + 25 * k, y + 23 * k)], fill=NAVY, width=max(2, round(2.2 * k)))
    for xx, top in ((13, 17), (17, 14), (21, 19)):
        d.line([(x + xx * k, y + 23 * k), (x + xx * k, y + top * k)], fill=NAVY, width=max(2, round(2.2 * k)))


def brand_line(d, x, y, size=28, color=WHITE):
    logo(d, x, y, round(size * 1.5))
    d.text((x + size * 1.5 + 14, y + size * .08), "Simon 金融知識研究所", font=F(BOLD, size), fill=color)


def photo(asset: dict | None) -> Image.Image | None:
    if not asset:
        return None
    base = ROOT / "public" / asset["storage_path"].lstrip("/")
    for w in sorted(asset["widths"], reverse=True):
        for ext in ("webp", "avif", "jpg"):
            p = base.with_name(f"{base.name}-{w}.{ext}")
            if p.exists():
                return Image.open(p).convert("RGB")
    p = base.with_name(f"{base.name}-{asset['jpeg_width']}.jpg")
    return Image.open(p).convert("RGB") if p.exists() else None


def credit(asset: dict | None) -> str:
    if not asset or asset.get("provider") == "brand":
        return ""
    return f"Photo: {asset.get('author') or asset.get('provider_name')} / {asset.get('license_name')}"[:90]


def og(title: str, kicker: str, asset: dict | None, out: Path, sub: str = ""):
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), NAVY_DEEP)
    ph = photo(asset)
    if ph:
        img.paste(cover(ph, W, H, tuple(asset.get("focal", (50, 50)))), (0, 0))
    shade = Image.new("RGB", (W, H), NAVY_DEEP)
    img = Image.composite(shade, img, gradient(W, H, [(0, 245), (.55, 215), (1, 90)], True))
    d = ImageDraw.Draw(img)
    brand_line(d, 64, 56, 26)
    d.line([(64, 170), (150, 170)], fill=GOLD, width=5)
    d.text((64, 186), kicker, font=F(BOLD, 28), fill=GOLD)
    f, ls = fit_title(title, 760, [58, 54, 50, 46, 42], 3)
    y = 236
    for l in ls:
        d.text((64, y), l, font=f, fill=WHITE)
        y += round(f.size * 1.32)
    if sub:
        for l in wrap(sub, F(REG, 26), 760, 2):
            d.text((64, y + 10), l, font=F(REG, 26), fill=MIST); y += 38
    d.text((64, H - 70), "finance.simonhc.com　免費金融教育・只用官方資料", font=F(REG, 24), fill=MIST)
    c = credit(asset)
    if c:
        d.text((W - 24, H - 22), c, font=F(REG, 15), fill=(200, 208, 220), anchor="rs")
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "JPEG", quality=84, optimize=True, progressive=True)


def square(title: str, kicker: str, asset: dict | None, out: Path):
    W = H = 1080
    img = Image.new("RGB", (W, H), NAVY)
    ph = photo(asset)
    if ph:
        img.paste(cover(ph, W, 560, tuple(asset.get("focal", (50, 50)))), (0, 0))
        img.paste(Image.new("RGB", (W, 560), NAVY_DEEP), (0, 0), gradient(W, 560, [(0, 205), (.24, 95), (.6, 60), (1, 235)], False))
    d = ImageDraw.Draw(img)
    brand_line(d, 60, 52, 30)
    d.rectangle([0, 560, W, H], fill=NAVY)
    d.line([(60, 620), (150, 620)], fill=GOLD, width=6)
    d.text((60, 640), kicker, font=F(BOLD, 34), fill=GOLD)
    f, ls = fit_title(title, W - 150, [60, 56, 52, 48], 4)
    y = 700
    for l in ls:
        d.text((60, y), l, font=f, fill=WHITE); y += round(f.size * 1.3)
    d.text((60, H - 64), "finance.simonhc.com", font=F(BOLD, 28), fill=GOLD)
    c = credit(asset)
    if c:
        d.text((W - 20, 548), c, font=F(REG, 16), fill=(220, 226, 234), anchor="rs")
    img.save(out, "JPEG", quality=84, optimize=True, progressive=True)


def story(title: str, kicker: str, points: list[str], asset: dict | None, out: Path):
    W, H = 1080, 1920
    img = Image.new("RGB", (W, H), NAVY)
    ph = photo(asset)
    if ph:
        img.paste(cover(ph, W, 820, tuple(asset.get("focal", (50, 50)))), (0, 0))
        img.paste(Image.new("RGB", (W, 820), NAVY), (0, 0), gradient(W, 820, [(0, 200), (.2, 90), (.65, 70), (1, 255)], False))
    d = ImageDraw.Draw(img)
    brand_line(d, 64, 72, 34)
    d.line([(64, 800), (170, 800)], fill=GOLD, width=7)
    d.text((64, 824), kicker, font=F(BOLD, 40), fill=GOLD)
    f, ls = fit_title(title, W - 128, [72, 66, 60, 56], 4)
    y = 896
    for l in ls:
        d.text((64, y), l, font=f, fill=WHITE); y += round(f.size * 1.3)
    y += 36
    d.text((64, y), "30 秒重點", font=F(BOLD, 36), fill=GOLD); y += 66
    fp = F(REG, 36)
    for p in points[:3]:
        pl = wrap(p, fp, W - 190, 3)
        d.ellipse([70, y + 16, 86, y + 32], fill=GOLD)
        for l in pl:
            d.text((110, y), l, font=fp, fill=(230, 236, 243)); y += 54
        y += 22
        if y > H - 260:
            break
    d.text((64, H - 170), "完整圖文與試算", font=F(REG, 34), fill=MIST)
    d.text((64, H - 118), "finance.simonhc.com", font=F(BOLD, 44), fill=GOLD)
    c = credit(asset)
    if c:
        d.text((W - 24, 806), c, font=F(REG, 18), fill=(220, 226, 234), anchor="rs")
    img.save(out, "JPEG", quality=82, optimize=True, progressive=True)


def main() -> int:
    lib = {a["asset_id"]: a for a in json.loads((ROOT / "src/data/media.json").read_text("utf-8")).get("assets", [])}
    themes = json.loads((ROOT / "pipeline/media/themes.json").read_text("utf-8"))
    by_theme = lambda t: next((a for a in sorted(lib.values(), key=lambda a: (a.get("tier", 3), "banner" not in a.get("roles", []), a["asset_id"])) if a["category"] == t), None)
    hero = next((a for a in lib.values() if "hero" in a.get("roles", [])), by_theme("policy"))
    n = 0
    og("金融知識，是你最重要的無形資產。", "SIMON FINANCIAL LITERACY LAB", hero, OUT / "og" / "home.jpg", "房地產、銀行授信、債券、資產融資到全球金融政策"); n += 1
    for t in themes["order"]:
        T = themes["themes"][t]
        og(f"{T['zh']}｜八大金融主題", T["en"].upper(), by_theme(t), OUT / "og" / f"topic-{t}.jpg", T["desc"][:40]); n += 1
    for a in articles():
        asset = lib.get(a.get("cover") or "") or by_theme(a.get("theme") or "banking")
        k = CAT.get(a["category"], "金融知識")
        og(a["title"], k, asset, OUT / "og" / f"{a['slug']}.jpg")
        square(a["title"], k, asset, (OUT / "square").joinpath(f"{a['slug']}.jpg") if (OUT / "square").mkdir(parents=True, exist_ok=True) is None else None)
        story(a["title"], k, a.get("summary") or [], asset, (OUT / "story").joinpath(f"{a['slug']}.jpg") if (OUT / "story").mkdir(parents=True, exist_ok=True) is None else None)
        n += 3
    for p in sorted((ROOT / "src/data/newsletters").glob("*.json")):
        i = json.loads(p.read_text("utf-8"))
        asset = lib.get((i.get("cover") or {}).get("asset_id") or "") or by_theme("policy")
        og(re.sub(r"^Simon 金融早報 第 \d+ 期[^：]*：", "", i["subject"]), f"SIMON 金融早報・第 {i['number']} 期・{i['date']}", asset, OUT / "og" / f"newsletter-{i['date']}.jpg"); n += 1
    print(f"社群圖片 {n} 張 → {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
