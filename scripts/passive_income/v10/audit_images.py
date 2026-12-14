"""圖片稽核：每個研究頁的封面檔案存在、尺寸、審核狀態；輸出聯絡表（contact sheet）HTML 供人工檢視。
用法：python3 audit_images.py → docs/passive-income/image_contact_sheet.html
"""
import json, html
from common import ROOT, DOCS, load
A = load('image_audit.json'); miss = []
cells = []
for a in A:
    p = ROOT / 'public' / a['current_image'].lstrip('/')
    ok = p.exists() or (ROOT / 'public' / a['current_image'].lstrip('/').replace('-640.webp', '.svg')).exists()
    if not ok: miss.append(a['slug'])
    cells.append(f"<figure><img src='../../public{html.escape(a['current_image'])}' loading='lazy' width='200'><figcaption>{html.escape(a['income_name'])}<br><small>{a['audit_status']}・{a['image_kind']}</small></figcaption></figure>")
(DOCS / 'image_contact_sheet.html').write_text("<!doctype html><meta charset=utf-8><title>圖片聯絡表</title><style>body{font:13px sans-serif;display:grid;grid-template-columns:repeat(auto-fill,210px);gap:10px}figure{margin:0}img{width:200px;height:133px;object-fit:cover;background:#eee}</style>" + ''.join(cells), encoding='utf-8')
import collections
print(dict(collections.Counter(a['audit_status'] for a in A)), '缺檔：', miss or '無')
