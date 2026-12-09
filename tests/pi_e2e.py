"""被動收入研究所 V5 端對端測試（Playwright）。
用法：npm run build && (cd dist && python3 -m http.server 8811) & python3 tests/pi_e2e.py http://localhost:8811
"""
import sys, asyncio
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8811') + '/passive-income/'
results = []


def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))

        # 搜尋：股票質押 → 導向資產活化
        await pg.goto(BASE + 'library/?q=' + '股票質押', wait_until='networkidle')
        check('搜尋「股票質押」顯示融資提示', await pg.is_visible('#finbanner'))
        first = await pg.locator('#list .lcard h3').first.inner_text()
        check('搜尋「股票質押」第一筆為資產活化項目', '質押' in first, first)
        # 同義詞：股票收租 → 股票出借
        await pg.fill('#q', '股票收租'); await pg.wait_for_timeout(200)
        txt = await pg.locator('#list').inner_text()
        check('同義詞「股票收租」找到股票出借', '股票出借' in txt)
        # 篩選條件 ≥ 12、卡片／表格切換、分頁
        n_sel = await pg.locator('.fpanel select').count()
        check('左側篩選條件 ≥ 12', n_sel >= 12, str(n_sel))
        await pg.fill('#q', ''); await pg.wait_for_timeout(200)
        cards = await pg.locator('#list .lcard').count()
        check('卡片首屏 24 張（分頁）', cards == 24, str(cards))
        await pg.click('[data-more]'); await pg.wait_for_timeout(200)
        check('顯示更多 +48', await pg.locator('#list .lcard').count() == 72)
        await pg.click('[data-view=table]'); await pg.wait_for_timeout(200)
        check('切換表格檢視', await pg.locator('#list table').count() == 1)

        # 收藏
        await pg.goto(BASE + 'stock-lending/', wait_until='networkidle')
        await pg.click('[data-fav]')
        check('研究頁收藏', await pg.get_attribute('[data-fav]', 'aria-pressed') == 'true')
        await pg.goto(BASE + 'saved/', wait_until='networkidle')
        check('收藏頁列出收藏', '股票出借' in await pg.locator('#favs').inner_text())

        # 比較：最多 4 項、只看差異、圖表
        await pg.goto(BASE + 'compare/?ids=twd-deposit,high-dividend-etf,whole-unit-rental,stock-lending', wait_until='networkidle')
        cols = await pg.locator('#cmp thead th').count()
        check('比較 4 項並排', cols == 5, str(cols))
        rows_all = await pg.locator('#cmp tbody tr:visible').count()
        await pg.check('#onlydiff'); await pg.wait_for_timeout(150)
        rows_diff = await pg.locator('#cmp tbody tr:visible').count()
        check('只顯示差異會隱藏相同列', rows_diff <= rows_all, f'{rows_all}→{rows_diff}')
        check('比較圖表（收益率＋雷達）', await pg.locator('#ch-yield svg').count() == 1 and await pg.locator('#ch-radar svg').count() == 1)
        html = await pg.content()
        check('比較頁不出現「最佳投資」標示', '最佳投資' not in html.replace('不標示「最佳投資」', ''))
        # 第 5 項加入被拒
        await pg.goto(BASE + 'yacht-charter/', wait_until='networkidle')
        await pg.click('[data-cmp]'); await pg.wait_for_timeout(100)
        msg = await pg.locator('[data-cmpmsg]').inner_text()
        check('比較清單上限 4 項', '已滿' in msg, msg)

        # 試算器：滑桿即時更新
        await pg.goto(BASE + 'tools/', wait_until='networkidle')
        box = pg.locator('[data-calc5=selfservice]')
        before = await box.locator('[data-std]').inner_text()
        await box.locator('input[type=number]').nth(2).fill('900'); await box.locator('input[type=number]').nth(2).dispatch_event('input')
        await pg.wait_for_timeout(150)
        after = await box.locator('[data-std]').inner_text()
        check('試算器輸入即時更新', before != after)
        check('試算器分開顯示四種數字', all(k in after for k in ['營業收入', '營運淨現金流', '經濟淨收益', '本金返還']), after[:80])
        check('遊艇試算器存在', await pg.locator('[data-calc5=yacht]').count() == 1)

        # 資產地圖：規則引擎
        await pg.goto(BASE + 'asset-map/?a=stock', wait_until='networkidle')
        vis = await pg.locator('.mapres:visible h2').all_inner_texts()
        check('資產地圖 ?a=stock 只顯示股票', vis == ['股票：可以怎麼產生現金流'], str(vis))
        t = await pg.locator('.mapres:visible').inner_text()
        check('股票質押歸在融資、不是收入', '融資（借款，不是收入）' in t and '股票質押' in t)
        await pg.click('[data-a=house]')
        check('資產可複選', await pg.locator('.mapres:visible').count() == 2)

        # 表單：預覽環境沒有 API，必須顯示誠實錯誤訊息，不得假裝成功
        await pg.goto(BASE + 'cases/', wait_until='networkidle')
        await pg.click('#caseform button[type=submit]')
        check('表單必填檢查', '請填寫' in await pg.locator('#caseform .fmsg').inner_text())
        # 電子報誠實狀態
        await pg.goto(BASE + 'newsletter/', wait_until='networkidle')
        check('週報顯示尚未開始寄送', '尚未開始寄送' in await pg.content())

        check('全部頁面無 JS 錯誤', not errs, '; '.join(errs)[:200])

        # 手機：比較表可橫向捲動、首欄固定
        m = await b.new_context(viewport={'width': 390, 'height': 844})
        mp = await m.new_page()
        await mp.goto(BASE + 'compare/?ids=twd-deposit,high-dividend-etf,whole-unit-rental,stock-lending', wait_until='networkidle')
        sw = await mp.evaluate("document.querySelector('#cmp').scrollWidth > document.querySelector('#cmp').clientWidth")
        pos = await mp.evaluate("getComputedStyle(document.querySelector('#cmp tbody th')).position")
        check('手機比較表橫向捲動＋首欄 sticky', sw and pos == 'sticky', f'{sw} {pos}')
        ow = await mp.evaluate('document.documentElement.scrollWidth')
        check('手機頁面無水平溢出', ow <= 390, str(ow))
        await b.close()

    ok = sum(1 for r in results if r[1])
    for name, passed, d in results:
        print(('PASS ' if passed else 'FAIL ') + name + (f'  [{d}]' if d and not passed else ''))
    print(f'e2e: {ok}/{len(results)}')
    sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
