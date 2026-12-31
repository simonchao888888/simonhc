#!/usr/bin/env python3
"""把預覽版建置輸出成可獨立開啟的資料夾（相對路徑、不含後台、表單不連線）。
用法：RENO_STAGING=1 npx astro build --outDir <DIR> && python3 scripts/renovation/export_preview.py <DIR> <輸出資料夾>
建置時有設定 RENO_DRAFT（repo 外的私人草稿資料夾），這裡也要設定，才會帶到草稿照片。"""
import os, re, sys, shutil, pathlib, posixpath
D, O = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); shutil.rmtree(O, ignore_errors=True); O.mkdir(parents=True); need = set()
if os.environ.get('RENO_DRAFT'): shutil.copytree(pathlib.Path(os.environ['RENO_DRAFT']) / 'photos', D / 'renovation/photos', dirs_exist_ok=True)
file = lambda q: 'files/' + posixpath.basename(q)
def ref(u, here):
    q, h, a = u.partition('#')
    if q.startswith('/renovation/admin'): return u
    if q.startswith('/renovation/') and q.endswith('/'): t = q[len('/renovation/'):] + 'index.html'
    elif (D / q.lstrip('/')).is_file(): t = file(q); need.add((q, t))
    else: return 'https://simonhc.com' + u
    return posixpath.relpath(t, here or '.') + h + a
for f in sorted((D / 'renovation').rglob('index.html')):
    here = str(f.parent.relative_to(D / 'renovation')); here = '' if here == '.' else here
    if here.startswith('admin'): continue
    t = f.read_text(); assert 'data-api="http' not in t, '預覽版不可連線'
    t = re.sub(r'(href|src)="(/[^"/][^"]*|/)"', lambda m: f'{m[1]}="{ref(m[2], here)}"', t)
    t = re.sub(r'srcset="([^"]+)"', lambda m: 'srcset="' + ', '.join(' '.join([ref(x.split()[0], here)] + x.split()[1:]) for x in m[1].split(', ')) + '"', t)
    t = re.sub(r'url\((/_astro/[^)]+)\)', lambda m: f'url({ref(m[1], here)})', t)  # 樣式寫在頁面裡，字型網址也要改成相對路徑
    t = t.replace('</head>', '<meta name="rn-static" content="1"><style>#print{display:none!important}</style></head>')  # 預覽環境不支援列印
    t = t.replace(' data-base="/renovation/"', ' data-base="../" data-old="https://simonhc.com/old-house/"')
    if not here: t = t.replace('</title>', '</title><meta name="claude:search" content="Simon 老屋價值再造網站預覽：新竹老屋留、住、租、賣、建五種做法的比較，含前中後對照、案例頁、初步健檢試算、屋主指南與諮詢表單。紙白與墨綠的建築雜誌風格，類似老屋翻新顧問或室內設計公司的多頁網站。">', 1)
    p = O / here / 'index.html'; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(t)
done = set()
while need - done:
    q, t = (need - done).pop(); done.add((q, t)); s, d = D / q.lstrip('/'), O / t; d.parent.mkdir(exist_ok=True)
    if s.suffix in ('.css', '.js'):
        x = s.read_text(); x = re.sub(r'url\((/_astro/[^)]+)\)', lambda m: (need.add((m[1], 'files/' + posixpath.basename(m[1]))), f'url({posixpath.basename(m[1])})')[1], x)
        for m in re.findall(r'(?:from|import)\s*\(?\s*["\'`]\./([^"\'`]+)["\'`]', x): need.add(('/_astro/' + m, 'files/' + m))
        d.write_text(x)
    else: shutil.copy(s, d)
print(len(list(O.rglob('*.html'))), '頁', len(done), '個檔案')
# 預覽頁只能讀自己帶的檔案：圖片若還連到外站，高解析螢幕上會是空白，所以直接擋下來
bad = {(str(p.relative_to(O)), u) for p in O.rglob('*.html') for tag in re.findall(r'<(?:img|source)\b[^>]*>', p.read_text()) for u in re.findall(r'https?://[^\s"\',]+', tag)}
assert not bad, f'圖片連到外站：{sorted(bad)[:5]}'
# 程式裡也不可以寫死正式站的圖片路徑，不然按了才載入的照片會是空白
hard = [p.name for p in O.rglob('*.js') if '/renovation/photos/' in p.read_text()]
assert not hard, f'程式寫死圖片路徑：{hard}'
