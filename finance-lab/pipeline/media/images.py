"""圖片處理：裁切、多尺寸、AVIF／WebP／JPEG 轉檔、內容雜湊與感知雜湊（去重）。只用 Pillow。"""
from __future__ import annotations
import hashlib, io
from pathlib import Path

from PIL import Image, ImageOps

RATIO = 3 / 2                      # 圖庫母版統一 3:2，各版位再用 CSS object-fit 依焦點裁切
WIDTHS = [480, 960, 1600]          # 一般圖片
HERO_WIDTHS = [480, 960, 1600, 1920]
EMAIL_W = 960                      # 電子報與社群分享用 JPEG
AVIF_Q, WEBP_Q, JPEG_Q = 50, 74, 80


def sha256(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def dhash(img: Image.Image, size: int = 8) -> str:
    """差異雜湊：縮成 9×8 灰階，比較相鄰像素。兩張圖漢明距離 ≤ 6 視為近似重複。"""
    g = img.convert("L").resize((size + 1, size), Image.Resampling.LANCZOS)
    px = list(g.getdata())
    bits = 0
    for r in range(size):
        for c in range(size):
            bits = (bits << 1) | (px[r * (size + 1) + c] > px[r * (size + 1) + c + 1])
    return f"{bits:016x}"


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


def crop_ratio(img: Image.Image, focal: tuple[float, float] = (50, 50), ratio: float = RATIO) -> Image.Image:
    """依焦點（百分比）裁成指定比例。"""
    w, h = img.size
    fx, fy = focal[0] / 100, focal[1] / 100
    if w / h > ratio:                       # 太寬：裁左右
        nw = round(h * ratio)
        x = min(max(round(fx * w - nw / 2), 0), w - nw)
        return img.crop((x, 0, x + nw, h))
    nh = round(w / ratio)                   # 太高：裁上下
    y = min(max(round(fy * h - nh / 2), 0), h - nh)
    return img.crop((0, y, w, y + nh))


def open_image(b: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(b))
    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB",):
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img.convert("RGBA"), mask=img.convert("RGBA").split()[-1]) if img.mode in ("RGBA", "LA", "P") else bg.paste(img.convert("RGB"))
        img = bg
    return img


def derivatives(img: Image.Image, out_base: Path, widths: list[int]) -> dict:
    """輸出 <base>-<w>.avif／.webp，以及電子報用 <base>-960.jpg；回傳實際寬度與各檔大小。"""
    out_base.parent.mkdir(parents=True, exist_ok=True)
    made, sizes = [], {}
    for w in widths:
        if w > img.width and made:
            continue                        # 不放大；至少保留一個尺寸
        im = img if w >= img.width else img.resize((w, round(w / img.width * img.height)), Image.Resampling.LANCZOS)
        for ext, kw in (("avif", {"quality": AVIF_Q, "speed": 6}), ("webp", {"quality": WEBP_Q, "method": 6})):
            p = out_base.with_name(f"{out_base.name}-{im.width}.{ext}")
            im.save(p, ext.upper(), **kw)
            sizes[p.name] = p.stat().st_size
        made.append(im.width)
    jw = min(EMAIL_W, img.width)
    jim = img if jw >= img.width else img.resize((jw, round(jw / img.width * img.height)), Image.Resampling.LANCZOS)
    jp = out_base.with_name(f"{out_base.name}-{jim.width}.jpg")
    jim.save(jp, "JPEG", quality=JPEG_Q, optimize=True, progressive=True)
    sizes[jp.name] = jp.stat().st_size
    return {"widths": made, "jpeg": jim.width, "sizes": sizes}
