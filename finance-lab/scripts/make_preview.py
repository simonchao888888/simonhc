#!/usr/bin/env python3
"""把 dist/ 轉成可在 Claude 預覽頁（子路徑、沒有後端 API）正常瀏覽的版本：
- 站內絕對路徑（/assets/…、/js/…、/learn/）改成相對路徑
- 加上一條「預覽版」說明列；訂閱、後台等需要 Worker 的功能在預覽中停用並說明
用法：python3 scripts/make_preview.py dist /tmp/preview"""
import os, re, shutil, sys

src, dst = sys.argv[1], sys.argv[2]
SKIP = ("pagefind/", "search/", "newsletter/data/", "newsletter/rss.xml", "robots.txt", "sitemap", "status.json", "js/admin.js")
shutil.rmtree(dst, ignore_errors=True)
BANNER = ('<div role="note" style="background:#B89B62;color:#10243A;font:600 14px/1.5 system-ui,sans-serif;padding:8px 16px;text-align:center">'
          '預覽版：內容、數據與試算工具都可操作；訂閱、退訂與管理後台需正式部署（finance.simonhc.com）後啟用。</div>')
for root, _, files in os.walk(src):
    for f in files:
        rel = os.path.relpath(os.path.join(root, f), src).replace(os.sep, "/")
        if any(rel.startswith(s) for s in SKIP):
            continue
        out = os.path.join(dst, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        if not rel.endswith(".html"):
            shutil.copy2(os.path.join(root, f), out)
            continue
        depth = rel.count("/")
        up = "../" * depth or "./"
        t = open(os.path.join(root, f), encoding="utf-8").read()
        # href="/x" src="/x" → 相對路徑；"/" 本身 → 首頁 index.html
        t = re.sub(r'(href|src)="/(?!/)([^"]*)"', lambda m: f'{m.group(1)}="{up}{m.group(2) or ""}"' if m.group(2) else f'{m.group(1)}="{up}index.html"', t)
        # 資料夾連結補上 index.html（子路徑下最穩定）
        t = re.sub(r'href="((?:\.\./|\./)[^"#?]*/)(#[^"]*)?"', lambda m: f'href="{m.group(1)}index.html{m.group(2) or ""}"', t)
        t = t.replace('href="./index.html"', 'href="./index.html"')
        t = re.sub(r'url=/([^"]*)"', lambda m: f'url={up}{m.group(1)}index.html"', t)
        bn = BANNER.replace("後啟用。</div>", f'後啟用。　<a href="{up}admin/index.html" style="color:#10243A">管理後台畫面</a>｜<a href="{up}newsletter/email-preview.html" style="color:#10243A">電子報信件範例</a></div>')
        t = re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + bn, t, count=1)
        # 訂閱表單：預覽中送出時直接說明，不呼叫 API
        t = t.replace("window.FIN_API = api;", "window.FIN_API = api; window.FIN_PREVIEW = true;")
        open(out, "w", encoding="utf-8").write(t)
# 電子報信件版型：另存成獨立頁，後台預覽改用 iframe src（預覽不支援 srcdoc 內含完整 HTML）
import glob, json
issues = sorted(glob.glob(os.path.join(src, "newsletter/data/*.json")))
if issues:
    i = json.load(open(issues[-1], encoding="utf-8"))
    fill = lambda h: h.replace("{{UNSUB_URL}}", "#").replace("{{PREFS_URL}}", "#").replace("{{OPERATOR}}", "（待設定）").replace("{{CONTACT}}", "simon.chao888@gmail.com")
    os.makedirs(os.path.join(dst, "newsletter"), exist_ok=True)
    open(os.path.join(dst, "newsletter/email-preview.html"), "w", encoding="utf-8").write(fill(i["html"]))
adm = os.path.join(dst, "admin/index.html")
if os.path.exists(adm):
    t = open(adm, encoding="utf-8").read()
    t = re.sub(r'<iframe title="電子報預覽" srcdoc="[^"]*"[^>]*></iframe>', '<p><a class="btn" href="../newsletter/email-preview.html">開啟第 1 期電子報信件版型</a>　<a class="btn ghost" href="../newsletter/2026-12-08/index.html">網頁版</a></p>', t)
    t = re.sub(r'<script type="application/json" id="issue">.*?</script>', '', t, flags=re.S)
    open(adm, "w", encoding="utf-8").write(t)
print("preview ready:", dst)
