#!/usr/bin/env python3
"""標題字型子集：掃描 /renovation/ 已建置頁面的標題用字，從 Noto Serif TC SemiBold（SIL OFL 1.1）取出需要的字。
用法：RENO_STAGING=1 npm run build && python3 scripts/renovation/font.py <NotoSerifTC-SemiBold.otf> [dist] [另一份 dist…]
字型下載：https://github.com/notofonts/noto-cjk/tree/main/Serif/SubsetOTF/TC 。改了標題要重跑；漏字時瀏覽器會用系統明體補。
serif-common.woff2 是同一套字型的 5,401 個常用字（Big5 第一級），只在建置時用來替後台打的標題補字，不會放上網站。"""
import re, sys, html, pathlib, subprocess
src, dists = sys.argv[1], sys.argv[2:] or ['dist']
t = ''.join(p.read_text('utf8') for d in dists for p in (pathlib.Path(d) / 'renovation').rglob('*.html'))
t = re.sub(r'<(script|style)[\s\S]*?</\1>', '', t)
parts = re.findall(r'<(h1|h2|h3|legend|blockquote|dt|dd|b|summary)\b[^>]*>([\s\S]*?)</\1>', t)
chars = set(html.unescape(re.sub(r'<[^>]+>', '', ''.join(x[1] for x in parts)))) | set('0123456789,.-—−%元萬年月沒有正向增額已收到你的諮詢 ')
subprocess.run(['pyftsubset', src, '--text=' + ''.join(sorted(chars)), '--flavor=woff2', '--layout-features=kern,palt,vert', '--output-file=src/assets/reno/serif.woff2'], check=True)
pathlib.Path('scripts/renovation/serif-chars.txt').write_text(''.join(sorted(chars)), 'utf8')  # sync_content.mjs 用來判斷 Simon 打的標題缺哪些字
print(len(chars), '字', pathlib.Path('src/assets/reno/serif.woff2').stat().st_size // 1024, 'KB')
