# 把標題字型拆成「首頁用到的字」與「其餘」兩個檔，首頁只下載小的那個。首頁標題文字有改就重跑：
#   public/ 開 8766 → NODE_PATH=$(npm root -g) python3 scripts/interior/font_split.py b69
import re, subprocess, sys, json, os
from fontTools.ttLib import TTFont
V = sys.argv[1]; R = 'public/interior/'; SRC = R + 'vendor/hc-serif-b60.woff2'
JS = r"""const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),S=new Set();for(const w of [375,1280]){const p=await b.newPage({viewport:{width:w,height:900}});await p.goto('http://localhost:8766/interior/index.html');await p.waitForFunction(()=>window.__app?.page==='home');await p.waitForTimeout(600);for(const c of await p.evaluate(()=>{const o=new Set(),t=document.createTreeWalker(document.getElementById('app'),4);while(t.nextNode()){const n=t.currentNode;if(/HCSerif/.test(getComputedStyle(n.parentElement).fontFamily))for(const c of n.data)o.add(c)}return[...o]}))S.add(c)}await b.close();console.log(JSON.stringify([...S]))})()"""
use = set(map(ord, json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True, env=os.environ).stdout)))
cm = set(TTFont(SRC).getBestCmap()); a = sorted(cm & (use | set(range(0x20, 0x7f)) | {0xa0, 0xb7, 0x2013, 0x2014, 0x3000, 0x3001, 0x3002})); b = sorted(cm - set(a))
def rng(L):
    o = []
    for c in L:
        if o and c == o[-1][1] + 1: o[-1][1] = c
        else: o.append([c, c])
    return ','.join(f'U+{x:X}' if x == y else f'U+{x:X}-{y:X}' for x, y in o)
for n, L in (('a', a), ('b', b)): subprocess.run(['pyftsubset', SRC, '--unicodes=' + rng(L), '--flavor=woff2', '--layout-features=*', f'--output-file={R}vendor/hc-serif-{V}{n}.woff2'], check=True)
F = f'{R}{V}/style.css'; s = open(F).read(); face = '\n'.join('@font-face{font-family:HCSerif;src:url(../vendor/hc-serif-%s%s.woff2) format("woff2");font-weight:600;font-display:swap;unicode-range:%s}' % (V, n, rng(L)) for n, L in (('a', a), ('b', b)))
s = re.sub(r'(@font-face\{font-family:HCSerif[^}]*\}\n?)+', lambda _: face + '\n', s, count=1); open(F, 'w').write(s)
print('首頁用字', len(a), '其餘', len(b), [os.path.getsize(f'{R}vendor/hc-serif-{V}{n}.woff2') for n in 'ab'], '字型沒有的字：', ''.join(sorted(chr(c) for c in use - cm if c > 0x20)))
