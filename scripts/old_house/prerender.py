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
        await pg.route('**/api/renewal/**', lambda r: r.fulfill(status=200, body='{}', content_type='application/json'))
        for r in SITE:
            await pg.goto(f'http://localhost:8811/old-house/#{r}'); await pg.wait_for_timeout(250)
            main = await pg.evaluate("document.getElementById('app').innerHTML")
            title = await pg.title()
            desc = await pg.evaluate("(document.querySelector('.phead p')||document.querySelector('.hero .sub')||{}).textContent||''")
            main = re.sub(r'href="#"', 'href="/old-house/"', main)
            main = re.sub(r'href="#([\w-]+)"', r'href="/old-house/\1/"', main)
            out = tpl.replace('<main id="app" tabindex="-1"><div class="wrap band"><p>載入中…</p></div></main>', f'<main id="app" tabindex="-1">{main}</main>')
            out = re.sub(r'<title>.*?</title>', f'<title>{html.escape(title)}</title>', out, 1)
            url = f'https://simonhc.com/old-house/{r}/' if r else 'https://simonhc.com/old-house/'
            out = out.replace('<link rel="canonical" href="https://simonhc.com/old-house/">', f'<link rel="canonical" href="{url}">').replace('<meta property="og:url" content="https://simonhc.com/old-house/">', f'<meta property="og:url" content="{url}">')
            if desc.strip(): out = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{html.escape(desc.strip()[:150])}">', out, 1)
            # 導覽列與頁尾連結也改成實體網址
            out = re.sub(r'(<header class="site">.*?</header>|<footer class="site">.*?</footer>|<nav class="dock".*?</nav>)', lambda m: re.sub(r'href="#([\w-]+)"', r'href="/old-house/\1/"', m.group(0)).replace('href="#"', 'href="/old-house/"'), out, flags=re.S)
            if r == 'admin': out = out.replace('<meta name="viewport"', '<meta name="robots" content="noindex, nofollow">\n<meta name="viewport"')
            d = ROOT/r if r else ROOT; d.mkdir(parents=True, exist_ok=True)
            (d/'index.html').write_text(out)
        await b.close()
    print('prerendered', len(SITE))
asyncio.run(main())
