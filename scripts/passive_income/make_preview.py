# 產生可離線預覽的 /passive-income/ 靜態包（相對路徑），用於 Claude artifact 預覽。先 npm run build。
# 路徑：D=建置輸出 dist，O=輸出資料夾
import os,re,shutil,glob
D='/home/claude/build/dist'; O='/home/claude/preview'
shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
pages=[p for p in glob.glob(D+'/passive-income/**/index.html',recursive=True)]
assets=set()
def rel(depth,path): return '../'*depth+path
for p in pages:
    r=os.path.relpath(p,D)  # passive-income/x/index.html
    depth=r.count('/')
    h=open(p,encoding='utf-8').read()
    def fix(m):
        attr,url=m.group(1),m.group(2)
        if url.startswith('/passive-income/'):
            u=url[1:]; frag=''
            if '#' in u: u,frag=u.split('#',1); frag='#'+frag
            q=''
            if '?' in u: u,q=u.split('?',1); q='?'+q
            if u.endswith('/'): u+='index.html'
            return f'{attr}="{rel(depth,u)}{q}{frag}"'
        if re.match(r'/(_astro/|pi-art/|pi-img/|pi-favicon\.svg|pi-og\.jpg|pi-track\.js|favicon\.svg|site\.|visits\.)',url):
            assets.add(url.split('?')[0]); return f'{attr}="{rel(depth,url[1:])}"'
        if url.startswith('/') and not url.startswith('//'): return f'{attr}="https://simonhc.com{url}" target="_top"'
        return m.group(0)
    h=re.sub(r'(href|src)="(/[^"]*)"',fix,h)
    # srcset／imagesrcset／頁內 JSON 的圖片路徑
    h=re.sub(r'(?<=[" ,])/pi-img/', rel(depth,'pi-img/'), h)
    # 前端 JS 內的站內連結
    h=h.replace('href="/passive-income/','href="'+rel(depth,'passive-income/'))
    # 前端 JS 動態產生的 /passive-income/ 連結：點擊時改寫為相對路徑（只在預覽包使用）
    pre='../'*depth
    shim='<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href^=\'/passive-income/\']");if(!a)return;e.preventDefault();var u=a.getAttribute("href").slice(1),h="",q="";if(u.indexOf("#")>=0){h=u.slice(u.indexOf("#"));u=u.slice(0,u.indexOf("#"))}if(u.indexOf("?")>=0){q=u.slice(u.indexOf("?"));u=u.slice(0,u.indexOf("?"))}if(/\\/$/.test(u))u+="index.html";location.href="'+pre+'"+u+q+h},true)</script>'
    h=h.replace('</body>',shim+'</body>')
    os.makedirs(os.path.dirname(O+'/'+r),exist_ok=True); open(O+'/'+r,'w',encoding='utf-8').write(h)
shutil.copytree(D+'/pi-img', O+'/pi-img')
for a in assets:
    if a.startswith('/pi-img/'): continue
    os.makedirs(os.path.dirname(O+a),exist_ok=True); shutil.copy(D+a,O+a)
# JS 檔內的絕對路徑
for js in glob.glob(O+'/_astro/*.js'):
    s=open(js).read(); s2=s.replace('"/_astro/','"./').replace("'/_astro/","'./")
    # 前端產生的研究頁連結 /passive-income/x/ → 在頁面內相對路徑無法得知深度，改用 data-base
    open(js,'w').write(s2)
open(O+'/index.html','w').write('<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=passive-income/index.html"><a href="passive-income/index.html">Simon 被動收入研究所</a>')
print(len(pages),'pages',len(assets),'assets'); print(sorted(assets))
# 補上 JS 依賴的共用 chunk
import re as _re
seen=set()
def deps(f):
    for m in _re.findall(r'from"\./([^"]+)"|import\("\./([^"]+)"\)', open(f).read()):
        n=m[0] or m[1]
        if n in seen: continue
        seen.add(n); shutil.copy(D+'/_astro/'+n, O+'/_astro/'+n); deps(O+'/_astro/'+n)
for js in glob.glob(O+'/_astro/*.js'): deps(js)
print('chunks',seen)
# artifact 不允許 _ 開頭路徑：_astro → assets
import subprocess
os.rename(O+'/_astro', O+'/assets')
for p in glob.glob(O+'/passive-income/**/index.html', recursive=True):
    s=open(p,encoding='utf-8').read().replace('_astro/','assets/'); open(p,'w',encoding='utf-8').write(s)
print('preview ready:', O)
