# 產生 /old-house/<route>/index.html 靜態頁（搜尋引擎可索引；載入後由同一套程式接手互動）
import asyncio, re, html, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path('public/old-house')
SITE = json.loads(open('scripts/old_house/routes.json').read())
async def main():
    tpl = open('scripts/old_house/template.html').read()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':1280,'height':900})
        await pg.route('**/fonts.g*/**', lambda r: r.abort())
        await pg.route('**/api/renewal/lead', lambda r: r.fulfill(status=200, body='{}', content_type='application/json'))
        await pg.route('**/api/renewal/event', lambda r: r.fulfill(status=200, body='{}', content_type='application/json'))
        for r in SITE:
            await pg.goto(f'http://localhost:8811/old-house/#{r}'); await pg.wait_for_timeout(700)
            main = await pg.evaluate("(()=>{const c=document.getElementById('app').cloneNode(true);c.querySelectorAll('#homeMapBox,#bigMap').forEach(e=>e.innerHTML='<p class=\\'note\\' style=\\'padding:16px\\'>地圖載入中…</p>');return c.innerHTML})()")
            title = await pg.title()
            desc = await pg.evaluate("(document.querySelector('.phead p.sum')||document.querySelector('.hero p.lead')||{}).textContent||''")
            main = re.sub(r'href="#"', 'href="/old-house/"', main)
            main = re.sub(r'href="#([\w-]+)"', r'href="/old-house/\1/"', main)
            out = re.sub(r'<main id="app" tabindex="-1">.*?</main>', lambda _m: f'<main id="app" tabindex="-1" data-pre="{r or "home"}">{main}</main>', tpl, count=1, flags=re.S)
            assert '<h1' in out, r
            out = re.sub(r'<title>.*?</title>', lambda _m: f'<title>{html.escape(title)}</title>', out, count=1)
            url = f'https://simonhc.com/old-house/{r}/' if r else 'https://simonhc.com/old-house/'
            out = out.replace('<link rel="canonical" href="https://simonhc.com/old-house/">', f'<link rel="canonical" href="{url}">').replace('<meta property="og:url" content="https://simonhc.com/old-house/">', f'<meta property="og:url" content="{url}">')
            if desc.strip(): out = re.sub(r'<meta name="description" content="[^"]*">', lambda _m: f'<meta name="description" content="{html.escape(desc.strip()[:150])}">', out, count=1)
            # 導覽列與頁尾連結也改成實體網址
            out = re.sub(r'(<header class="site">.*?</header>|<footer class="site">.*?</footer>|<nav class="dock".*?</nav>)', lambda m: re.sub(r'href="#([\w-]+)"', r'href="/old-house/\1/"', m.group(0)).replace('href="#"', 'href="/old-house/"'), out, flags=re.S)
            if r: out = re.sub(r'<link rel="preload" as="image"[^>]*>\n?', '', out, count=1)  # 只有首頁預載主視覺
            if r == 'admin' or r.startswith('site-'):  # 後台與未核實研究樣本頁不索引
                out = out.replace('<meta name="viewport"', '<meta name="robots" content="noindex, nofollow">\n<meta name="viewport"')
            d = ROOT/r if r else ROOT; d.mkdir(parents=True, exist_ok=True)
            (d/'index.html').write_text(out)
        await b.close()
    print('prerendered', len(SITE))
asyncio.run(main())
