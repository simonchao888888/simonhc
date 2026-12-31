#!/usr/bin/env python3
"""標題字型子集：掃描 /renovation/ 已建置頁面的標題用字，從 Noto Serif TC SemiBold（SIL OFL 1.1）取出需要的字。
用法：RENO_STAGING=1 npm run build && python3 scripts/renovation/font.py <NotoSerifTC-SemiBold.otf> [dist] [另一份 dist…]
字型下載：https://github.com/notofonts/noto-cjk/tree/main/Serif/SubsetOTF/TC 。改了標題要重跑；漏字時瀏覽器會用系統明體補。
serif-common.woff2 是同一套字型的 5,401 個常用字（Big5 第一級），只在建置時用來替後台打的標題補字，不會放上網站。"""
import re, sys, html, pathlib, subprocess
src, dists = sys.argv[1], sys.argv[2:] or ['dist']
t = ''.join(p.read_text('utf8') for d in dists for p in (pathlib.Path(d) / 'renovation').rglob('*.html'))
t = re.sub(r'<(script|style)[\s\S]*?</\1>', '', t)
parts = re.findall(r'<(h1|h2|h3|legend|blockquote|dt|dd|b|strong|summary)\b[^>]*>([\s\S]*?)</\1>', t)
chars = set(html.unescape(re.sub(r'<[^>]+>', '', ''.join(x[1] for x in parts)))) | set('0123456789,.-—−%元萬年月沒有正向增額已收到你的諮詢 ')
# 拆成三份，靠 unicode-range 只載用得到的：a＝首屏（預先載入）、b＝首頁其他標題、c＝其他頁
home = lambda h: set(html.unescape(re.sub(r'<[^>]+>', '', ''.join(x[1] for x in re.findall(r'<(h1|h2|h3|legend|blockquote|dt|b|strong|p)\b[^>]*>([\s\S]*?)</\1>', '\n'.join(x for x in re.findall(r'<(?:h1|h2|h3|legend|blockquote|dt|b|strong|p[^>]*(?:big|now-l)[^>]*)\b[^>]*>[\s\S]*?</(?:h1|h2|h3|legend|blockquote|dt|b|strong|p)>(?:[^<]*</dt>)?', h)))))))
idx = re.sub(r'<(script|style)[\s\S]*?</\1>', '', (pathlib.Path(dists[0]) / 'renovation/index.html').read_text('utf8')); cut = idx.index('id="cases"') if 'id="cases"' in idx else len(idx)
a = (home(idx[:cut]) | set('老屋價值再造0123456789,.元')) & chars; b = (home(idx[cut:]) & chars) - a; c = chars - a - b; css = []
for n, S in (('a', a), ('b', b), ('c', c)):
    subprocess.run(['pyftsubset', src, '--text=' + ''.join(sorted(S)), '--flavor=woff2', '--layout-features=kern,palt', f'--output-file=src/assets/reno/serif-{n}.woff2'], check=True)
    css.append("@font-face{font-family:'RN Serif';src:url('../assets/reno/serif-%s.woff2') format('woff2');font-weight:600;font-display:swap;unicode-range:%s}" % (n, ','.join(f'U+{ord(x):X}' for x in sorted(S))))
    print(n, len(S), '字', pathlib.Path(f'src/assets/reno/serif-{n}.woff2').stat().st_size // 1024, 'KB')
pathlib.Path('src/styles/reno-font.css').write_text('/* scripts/renovation/font.py 產生，不要手改 */\n' + '\n'.join(css) + '\n', 'utf8')
pathlib.Path('scripts/renovation/serif-chars.txt').write_text(''.join(sorted(chars)), 'utf8')  # sync_content.mjs 用來判斷 Simon 打的標題缺哪些字
