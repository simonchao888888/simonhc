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
ENC_VERSION = 1                    # 改了壓縮參數就加 1：檔名跟著變，瀏覽器的長效快取不會拿到舊檔
PLAN_VERSION = 2                   # 改了尺寸規劃（例如來源圖不夠大時補上原生寬度）就加 1：只重做受影響的圖


def sha256(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def dhash(img: Image.Image, size: int = 8) -> str:
    """差異雜湊：縮成 9×8 灰階，比較相鄰像素。兩張圖漢明距離 ≤ 6 視為近似重複。"""
    g = img.convert("L").resize((size + 1, size), Image.Resampling.LANCZOS)
    px = list(g.tobytes())
    bits = 0
    for r in range(size):
        for c in range(size):
            bits = (bits << 1) | (px[r * (size + 1) + c] > px[r * (size + 1) + c + 1])
    return f"{bits:016x}"


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count("1")


def crop_box(size: tuple[int, int], subject: tuple[float, float] = (50, 50), ratio: float = RATIO) -> tuple[int, int, int, int]:
    """以主體位置（原圖百分比）為中心、裁成指定比例的範圍；碰到邊界時往內收，不留白。"""
    w, h = size
    fx, fy = subject[0] / 100, subject[1] / 100
    if w / h > ratio:                       # 太寬：裁左右
        nw = round(h * ratio)
        x = min(max(round(fx * w - nw / 2), 0), w - nw)
        return (x, 0, x + nw, h)
    nh = round(w / ratio)                   # 太高：裁上下
    y = min(max(round(fy * h - nh / 2), 0), h - nh)
    return (0, y, w, y + nh)


def crop_ratio(img: Image.Image, focal: tuple[float, float] = (50, 50), ratio: float = RATIO) -> Image.Image:
    """依主體位置（百分比）裁成指定比例。"""
    return img.crop(crop_box(img.size, focal, ratio))


def focal_in_box(size: tuple[int, int], box: tuple[int, int, int, int], subject: tuple[float, float]) -> list[float]:
    """主體在原圖的位置換算成在裁切後母版中的位置（百分比）。

    網站用它當 CSS object-position、社群圖用它決定二次裁切：object-position X% 會把圖片 X% 處對齊版位 X% 處，
    所以填入主體在母版中的位置，主體就一定留在畫面內。"""
    w, h = size
    x0, y0, x1, y1 = box
    fx = (subject[0] / 100 * w - x0) / max(x1 - x0, 1) * 100
    fy = (subject[1] / 100 * h - y0) / max(y1 - y0, 1) * 100
    return [round(min(max(fx, 0.0), 100.0), 1), round(min(max(fy, 0.0), 100.0), 1)]


def open_image(b: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(b))
    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB",):
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img.convert("RGBA"), mask=img.convert("RGBA").split()[-1]) if img.mode in ("RGBA", "LA", "P") else bg.paste(img.convert("RGB"))
        img = bg
    return img


def budget(width: int) -> int:
    """各尺寸的檔案大小上限（bytes）：縮圖 150KB、中圖 250KB、大圖與主視覺 350KB。"""
    return 150_000 if width <= 480 else 250_000 if width <= 960 else 350_000


def budget_for(name: str) -> int:
    """依檔名（…-<寬度>.<副檔名>）取得大小上限。"""
    return budget(int(name.rsplit("-", 1)[1].split(".")[0]))


def _save(im: Image.Image, path: Path, fmt: str, quality: int, **kw) -> int:
    """依品質存檔；超過該尺寸的大小上限就逐步降低品質（細節很多的老文件掃描檔常見），最低不低於原品質 − 24。"""
    for q in (quality, quality - 8, quality - 16, quality - 24):
        im.save(path, fmt, quality=q, **kw)
        size = path.stat().st_size
        if size <= budget(im.width):
            break
    return size


def derivatives(img: Image.Image, out_base: Path, widths: list[int]) -> dict:
    """輸出 <base>-<w>.avif／.webp，以及電子報用 <base>-960.jpg；回傳實際寬度與各檔大小。

    大圖降品質後仍超過大小上限時（例如滿版細字的債券掃描檔），改把該尺寸縮小 15% 再試，最多三次，不低於 960px。"""
    out_base.parent.mkdir(parents=True, exist_ok=True)
    made, sizes = [], {}
    plan = [w for w in widths if w <= img.width]
    if not plan or (img.width > plan[-1] * 1.25 and img.width < widths[-1]):
        plan.append(img.width)              # 來源圖不夠做下一個尺寸時，補一個原生寬度（不放大）
    for w in plan:
        im = img if w >= img.width else img.resize((w, round(w / img.width * img.height)), Image.Resampling.LANCZOS)
        for attempt in range(4):
            if made and im.width <= made[-1]:
                break                       # 縮到比上一個尺寸還小就不另存
            got = {}
            for ext, q, kw in (("avif", AVIF_Q, {"speed": 6}), ("webp", WEBP_Q, {"method": 6})):
                fp = out_base.with_name(f"{out_base.name}-{im.width}.{ext}")
                got[fp.name] = _save(im, fp, ext.upper(), q, **kw)
            if all(v <= budget(im.width) for v in got.values()) or im.width <= 960 or attempt == 3:
                sizes.update(got)
                made.append(im.width)
                break
            for name in got:                # 還是太大：刪掉這組，縮小再試
                out_base.with_name(name).unlink(missing_ok=True)
            nw = max(960, round(im.width * 0.85))
            im = img.resize((nw, round(nw / img.width * img.height)), Image.Resampling.LANCZOS)
    jw = min(EMAIL_W, img.width)
    jim = img if jw >= img.width else img.resize((jw, round(jw / img.width * img.height)), Image.Resampling.LANCZOS)
    jp = out_base.with_name(f"{out_base.name}-{jim.width}.jpg")
    sizes[jp.name] = _save(jim, jp, "JPEG", JPEG_Q, optimize=True, progressive=True)
    return {"widths": made, "jpeg": jim.width, "sizes": sizes}
