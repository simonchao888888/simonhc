"""被動收入研究所站內連結檢查：掃描 dist/passive-income 所有頁面的 href/src，確認站內目標存在。"""
import os, re, sys, glob
D = sys.argv[1] if len(sys.argv) > 1 else 'dist'
bad, n = [], 0
for p in glob.glob(f'{D}/passive-income/**/index.html', recursive=True):
    h = open(p, encoding='utf-8').read()
    for u in re.findall(r'(?:href|src)="(/[^"#?]*)', h):
        if u.startswith('//') or u.startswith('/api/'): continue
        n += 1
        f = D + u + ('index.html' if u.endswith('/') else '')
        if not (os.path.exists(f) or os.path.exists(D + u + '/index.html')):
            bad.append((p.replace(D, ''), u))
seen = sorted(set(u for _, u in bad))
print(f'links checked: {n}, broken targets: {len(seen)}')
for u in seen[:40]: print('  ', u, '←', next(p for p, x in bad if x == u))
sys.exit(1 if seen else 0)
