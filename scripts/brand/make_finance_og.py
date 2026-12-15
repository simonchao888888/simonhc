"""品牌中心用的 Simon 融資知識研究所分享卡（1200×630）：與原卡相同版型，只換名稱與定位文字。"""
from PIL import Image, ImageDraw, ImageFont
W, H = 1200, 630
img = Image.new('RGB', (W, H))
top, bot = (16, 36, 58), (30, 66, 108)
d = ImageDraw.Draw(img)
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
F = lambda w, s, i: ImageFont.truetype(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{w}.ttc', s, index=i)
d.text((80, 168), '借錢之前，先看懂每一種資金來源。', font=F('Bold', 28, 0), fill=(184, 155, 98))
d.text((80, 232), 'Simon 融資知識研究所', font=F('Bold', 78, 0), fill=(255, 255, 255))
d.text((82, 340), 'Simon Financial Leverage Lab', font=F('Regular', 30, 0), fill=(201, 211, 224))
d.text((82, 420), '房貸・信貸・質押・融資租賃・當舖・標會・企業融資', font=F('Medium', 30, 0), fill=(255, 255, 255))
d.rectangle([0, H - 12, W, H], fill=(184, 155, 98))
img.save('/home/claude/simonhc/public/brands-assets/finance-og.png', optimize=True)
print('ok')
