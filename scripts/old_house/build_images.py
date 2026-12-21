"""台灣老屋再生研究所：合併圖片清冊 → public/old-house/js/images.js（前端唯一圖片來源）。
來源一：public/old-house/img/manifest.json（oh_images.py 下載的 Commons／Openverse 開放授權圖）
來源二：主站 src/data/images.json 已審核的新竹實景照片（複製檔案到 /old-house/img/，預覽環境也能讀到）
"""
import json, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/old-house/img'
man = json.loads((OUT / 'manifest.json').read_text())
main = json.loads((ROOT / 'src/data/images.json').read_text())
main = main if isinstance(main, list) else main.get('images', main)
main = {x['id']: x for x in (main.values() if isinstance(main, dict) else main) if isinstance(x, dict) and 'id' in x}
LOCAL = {  # 本站 key ← 主站圖片 id
    'advisory': ('apartment', '新竹市的中古公寓（情境照片）'),
    'urban': ('site', '新竹市的建築工地（情境照片）'),
    'radar': ('east-cityscape', '新竹市東區的低樓層住宅與天際線（情境照片）'),
}
img = {}
for k, v in man.items():
    img[k] = dict(file=f'img/{k}', widths=v['widths'], w=v['widths'][-1], h=round(v['widths'][-1] / v['ratio']), alt=v['alt'], pos=v.get('pos', '50% 50%'), color=v.get('color'),
                  author=v['author'], license=v['license'], license_url=v.get('license_url', ''), page=v['page'], title=v['title'], origin=v['source'])
for k, (mid, alt) in LOCAL.items():
    m = main[mid]
    for w in m['widths']:
        shutil.copyfile(ROOT / f'public/img/{mid}-{w}.webp', OUT / f'{k}-{w}.webp')
    img[k] = dict(file=f'img/{k}', widths=m['widths'], w=m['widths'][-1], h=round(m['widths'][-1] / m['ratio']), alt=alt, pos=m.get('pos', '50% 50%'), color=None,
                  author=m['author'], license=m['license'], license_url=m.get('licenseUrl', ''), page=m['source'], title=m['title'], origin='wikimedia（主站圖庫）')
# 主視覺加一個 800px 版本，讓手機（約 2 倍像素）不必下載 960px
from PIL import Image
h = img.get('hero')
if h and 800 not in h['widths']:
    src = Image.open(OUT / 'hero-1600.webp'); src.resize((800, round(src.height * 800 / src.width)), Image.LANCZOS).save(OUT / 'hero-800.webp', 'WEBP', quality=50, method=6)
    h['widths'] = sorted(h['widths'] + [800])
POS = {'hero': '0% 22%'}  # 主視覺原圖右下角有相機日期戳記，裁切時避開
for k, v in POS.items():
    if k in img: img[k]['pos'] = v
(ROOT / 'public/old-house/js/images.js').write_text('/* 自動產生：scripts/old_house/build_images.py。全部為開放授權情境照片，非 Simon HC 施工實績。 */\nwindow.IMG = ' + json.dumps(img, ensure_ascii=False, indent=1) + ';\n')
print(sorted(img))
