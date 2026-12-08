"""品牌預設分類封面：用程式繪製的八大主題插圖（深海軍藍底、香檳金線條，不含文字與真實人物）。
配對引擎找不到合適照片時的最後一層備援；同一主題永遠有圖，不會出現空白版位。"""
from __future__ import annotations
import hashlib, math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from . import images

W, H, S = 2400, 1600, 2          # 以 2 倍尺寸繪製再縮小，讓線條平滑
NAVY, NAVY2, BLUE, GOLD, MIST = (14, 34, 56), (27, 63, 102), (36, 87, 166), (184, 155, 98), (244, 246, 249)
ORDER = ["realestate", "bonds", "stocks", "banking", "insurance", "tech", "business", "policy"]
ALT = {
    "realestate": "品牌插圖：深藍底上以金色線條描繪的住宅大樓與屋頂輪廓",
    "bonds": "品牌插圖：金色邊框的債券憑證與票息聯，搭配一條殖利率曲線",
    "stocks": "品牌插圖：抽象的市場走勢線與成交量長條，不代表任何個股",
    "banking": "品牌插圖：古典銀行建築的山牆與廊柱線稿",
    "insurance": "品牌插圖：雨傘與盾牌造型，象徵家庭保障",
    "tech": "品牌插圖：晶片與電路走線的線稿",
    "business": "品牌插圖：工廠鋸齒屋頂與齒輪的線稿",
    "policy": "品牌插圖：地球經緯線與中央銀行廊柱，象徵全球貨幣政策",
}


def _bg() -> Image.Image:
    w, h = W * S, H * S
    base = Image.new("RGB", (w, h), NAVY)
    vert = Image.linear_gradient("L").resize((w, h))                       # 上→下
    horiz = Image.linear_gradient("L").rotate(90).transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((w, h))  # 左→右
    grad = Image.blend(horiz, vert, 0.35)                                   # 平滑的對角漸層
    base = Image.composite(Image.new("RGB", (w, h), NAVY2), base, grad)
    glow = Image.new("L", (w, h), 0)
    ImageDraw.Draw(glow).ellipse([w * .55, -h * .3, w * 1.25, h * .7], fill=110)
    base = Image.composite(Image.new("RGB", (w, h), BLUE), base, glow.filter(ImageFilter.GaussianBlur(260)))
    d = ImageDraw.Draw(base, "RGBA")
    for x in range(0, w, 160 * S // 2):              # 細網格
        d.line([(x, 0), (x, h)], fill=(255, 255, 255, 10), width=S)
    for y in range(0, h, 160 * S // 2):
        d.line([(0, y), (w, y)], fill=(255, 255, 255, 10), width=S)
    d.line([(w * .08, h * .88), (w * .30, h * .88)], fill=GOLD + (255,), width=6 * S)   # 金色強調線
    return base


def _p(x, y):  # 百分比座標 → 像素
    return (x / 100 * W * S, y / 100 * H * S)


def _motif(theme: str, d: ImageDraw.ImageDraw):
    g, gs, ws = GOLD + (235,), GOLD + (120,), (255, 255, 255, 70)
    lw = 5 * S
    if theme == "realestate":
        for x0, x1, top in ((48, 58, 30), (60, 68, 18), (70, 81, 38), (83, 92, 26)):
            d.rectangle([_p(x0, top), _p(x1, 82)], outline=g, width=lw)
            for yy in range(top + 6, 80, 6):
                for xx in (x0 + 2.2, x0 + (x1 - x0) / 2 + .6):
                    d.rectangle([_p(xx, yy), _p(xx + 2, yy + 2.6)], fill=ws)
        d.line([_p(30, 82), _p(30, 58), _p(39, 47), _p(48, 58)], fill=gs, width=lw)
        d.line([_p(20, 82), _p(96, 82)], fill=g, width=lw)
    elif theme == "bonds":
        d.rounded_rectangle([_p(44, 22), _p(88, 76)], radius=18 * S, outline=g, width=lw)
        d.rounded_rectangle([_p(46.5, 26), _p(85.5, 72)], radius=12 * S, outline=gs, width=2 * S)
        cx, cy = _p(57, 49)
        r = 7.5 / 100 * H * S
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=g, width=lw)
        for i in range(24):
            a = i / 24 * math.tau
            d.line([(cx + math.cos(a) * r * .55, cy + math.sin(a) * r * .55), (cx + math.cos(a) * r * .9, cy + math.sin(a) * r * .9)], fill=gs, width=2 * S)
        for yy in (34, 42, 50, 58):
            d.line([_p(66, yy), _p(81, yy)], fill=ws, width=3 * S)
        for i in range(4):                                  # 票息聯
            d.rectangle([_p(90, 26 + i * 12), _p(97, 35 + i * 12)], outline=gs, width=3 * S)
        pts = [_p(8 + i * 3.2, 80 - 34 * (1 - math.exp(-i / 4))) for i in range(12)]
        d.line(pts, fill=g, width=lw, joint="curve")
    elif theme == "stocks":
        import random
        rnd = random.Random(7)
        v, pts = 60.0, []
        for i in range(40):
            v += rnd.uniform(-3.2, 3.6)
            pts.append(_p(40 + i * 1.4, max(20, min(70, v))))
        d.line(pts, fill=g, width=lw, joint="curve")
        for i in range(40):
            hgt = rnd.uniform(4, 13)
            d.rectangle([_p(40 + i * 1.4 - .4, 84 - hgt), _p(40 + i * 1.4 + .4, 84)], fill=ws)
        d.line([_p(38, 84), _p(97, 84)], fill=gs, width=3 * S)
    elif theme == "banking":
        d.polygon([_p(46, 32), _p(70, 18), _p(94, 32)], outline=g, width=lw)
        d.line([_p(46, 35), _p(94, 35)], fill=g, width=lw)
        for i in range(6):
            x = 50 + i * 8.2
            d.rectangle([_p(x - 1.6, 38), _p(x + 1.6, 76)], outline=gs, width=3 * S)
        d.line([_p(44, 79), _p(96, 79)], fill=g, width=lw)
        d.line([_p(42, 83), _p(98, 83)], fill=gs, width=3 * S)
    elif theme == "insurance":
        d.arc([_p(48, 22), _p(88, 78)], 180, 360, fill=g, width=lw)
        for x in (48, 58, 68, 78, 88):
            d.arc([_p(x - 5 if x > 48 else 48, 44), _p(x + 5 if x < 88 else 88, 56)], 180, 360, fill=gs, width=3 * S)
        d.line([_p(68, 22), _p(68, 74)], fill=g, width=lw)
        d.arc([_p(68, 70), _p(74, 80)], 0, 180, fill=g, width=lw)
        d.polygon([_p(20, 48), _p(31, 44), _p(42, 48), _p(42, 62), _p(31, 74), _p(20, 62)], outline=gs, width=4 * S)
    elif theme == "tech":
        d.rounded_rectangle([_p(56, 30), _p(80, 66)], radius=8 * S, outline=g, width=lw)
        d.rectangle([_p(61, 37), _p(75, 59)], outline=gs, width=3 * S)
        for i in range(7):
            for (x0, y0, x1, y1) in (((58 + i * 3.3), 24, (58 + i * 3.3), 30), ((58 + i * 3.3), 66, (58 + i * 3.3), 72)):
                d.line([_p(x0, y0), _p(x1, y1)], fill=g, width=3 * S)
        for yy in (36, 44, 52, 60):
            d.line([_p(30, yy), _p(44, yy), _p(48, yy - 4), _p(56, yy - 4)], fill=gs, width=3 * S)
            d.line([_p(80, yy - 2), _p(88, yy - 2), _p(92, yy + 2), _p(98, yy + 2)], fill=gs, width=3 * S)
            for cx in ((30, yy), (98, yy + 2)):
                x, y = _p(*cx)
                d.ellipse([x - 7 * S, y - 7 * S, x + 7 * S, y + 7 * S], outline=g, width=3 * S)
    elif theme == "business":
        pts = [_p(36, 80), _p(36, 52)]
        for i in range(5):
            pts += [_p(36 + i * 10, 42), _p(46 + i * 10, 52)]
        pts += [_p(86, 80)]
        d.line(pts, fill=g, width=lw)
        d.line([_p(30, 80), _p(94, 80)], fill=g, width=lw)
        d.rectangle([_p(74, 24), _p(78, 46)], outline=gs, width=3 * S)
        cx, cy = _p(26, 34)
        for i in range(10):
            a = i / 10 * math.tau
            d.line([(cx + math.cos(a) * 60 * S, cy + math.sin(a) * 60 * S), (cx + math.cos(a) * 86 * S, cy + math.sin(a) * 86 * S)], fill=g, width=10 * S)
        d.ellipse([cx - 62 * S, cy - 62 * S, cx + 62 * S, cy + 62 * S], outline=g, width=lw)
        d.ellipse([cx - 24 * S, cy - 24 * S, cx + 24 * S, cy + 24 * S], outline=gs, width=3 * S)
    elif theme == "policy":
        cx, cy = _p(70, 48)
        r = 30 / 100 * H * S
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=g, width=lw)
        for k in (.35, .7):
            d.ellipse([cx - r * k, cy - r, cx + r * k, cy + r], outline=gs, width=3 * S)
        for t in (-.55, 0, .55):
            yy = cy + t * r
            half = math.sqrt(max(r * r - (t * r) ** 2, 0))
            d.line([(cx - half, yy), (cx + half, yy)], fill=gs, width=3 * S)
        d.polygon([_p(12, 46), _p(24, 38), _p(36, 46)], outline=g, width=4 * S)
        for i in range(4):
            x = 15 + i * 6.5
            d.line([_p(x, 50), _p(x, 72)], fill=gs, width=4 * S)
        d.line([_p(10, 75), _p(38, 75)], fill=g, width=4 * S)


def build(public: Path, now: str, existing: dict) -> list[dict]:
    out = []
    for t in ORDER:
        img = _bg()
        _motif(t, ImageDraw.Draw(img, "RGBA"))
        img = img.resize((W, H), Image.Resampling.LANCZOS)
        h = hashlib.sha256(img.tobytes()).hexdigest()
        aid = f"brand-{t}"
        base = public / "media" / "brand" / f"{aid}-{h[:8]}"
        old = existing.get(aid)
        if not (old and old.get("content_hash") == h and all(base.with_name(n).exists() for n in old.get("files", {}))):
            d = images.derivatives(img, base, images.WIDTHS)
            files, made, jpeg = d["sizes"], d["widths"], d["jpeg"]
        else:
            files, made, jpeg = old["files"], old["widths"], old["jpeg_width"]
        out.append({
            "asset_id": aid, "category": t, "subcategory": "brand-cover", "tags": ["品牌封面", t], "institution": None, "country": None,
            "roles": ["default"], "title": f"品牌預設封面：{t}", "source_url": "https://finance.simonhc.com/credits/", "provider": "brand",
            "provider_name": "Simon 金融知識研究所", "license_type": "brand-original", "license_name": "本站自有品牌插圖", "license_url": "",
            "author": "Simon 金融知識研究所（程式繪製）", "attribution": "Simon 金融知識研究所 品牌插圖",
            "usage_rights": "本站自行以程式繪製的品牌插圖，可自由用於本站、電子報與社群。", "ai_generated": True, "tier": 5,
            "alt_text": ALT[t], "focal": [60, 50], "width": max(made), "height": round(max(made) / images.RATIO),
            "file_size": sum(files.values()), "files": files, "widths": made, "jpeg_width": jpeg,
            "storage_path": f"/media/brand/{aid}-{h[:8]}", "content_hash": h, "dhash": images.dhash(img), "original_size": [W, H],
            "created_at": (old or {}).get("created_at", now), "last_used_at": (old or {}).get("last_used_at"), "usage_count": (old or {}).get("usage_count", 0),
        })
    return out
