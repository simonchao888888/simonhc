"""老屋價值再造瀏覽器實測。
準備：1) RENO_STAGING=1 RENO_API=http://localhost:8787 npx astro build --outDir <DIR>，在 <DIR> 開 python3 -m http.server 8811
      2) finance-lab/worker 執行 npx wrangler dev --env dev --local --port 8787（.dev.vars 用測試值）
執行：python3 tests/renovation_e2e.py <DIR> <axe.min.js 路徑>    （CHROME 可指定瀏覽器路徑）
測正式版：release 改 live 後同樣加 RENO_API 建置，執行時加 LIVE=1（檢查可被索引、沒有草稿字樣；還沒有案例時略過前後對照）"""
import sys, os, re, json, time, random, pathlib
from playwright.sync_api import sync_playwright
DIR = pathlib.Path(sys.argv[1]); AXE = pathlib.Path(sys.argv[2]).read_text(); B = 'http://localhost:8811/renovation/'
TOK = dict(l.split('=', 1) for l in (pathlib.Path(__file__).parent.parent / 'finance-lab/worker/.dev.vars').read_text().split())['ADMIN_TOKEN']
LIVE = os.environ.get('LIVE') == '1'; R = []
def ok(name, cond, info=''):
    R.append(bool(cond)); print('PASS' if cond else 'FAIL', name, '' if cond else info)
BAD = re.compile(r'\bnull\b|undefined|\bNaN\b|\[object|Infinity|Invalid Date')  # 程式的空值跑到畫面上
PAGES = sorted(str(p.parent.relative_to(DIR / 'renovation')).replace('.', '') for p in (DIR / 'renovation').rglob('index.html'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); ctx.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    pg = ctx.new_page(); errs = []; missing = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('response', lambda r: r.status == 404 and '/api/stats' not in r.url and missing.append(r.url))  # 造訪統計只有正式站的 Worker 才有
    over, small, axe, seo, junk = [], [], [], [], []
    for path in PAGES:
        u = B + (path + '/' if path else ''); pg.goto(u)
        for w in (320, 390, 430, 768, 1024, 1440, 1920):
            pg.set_viewport_size({'width': w, 'height': 900})
            if not pg.evaluate('document.documentElement.scrollWidth<=innerWidth'): over.append((path, w))
        for w in (390, 1440):
            pg.set_viewport_size({'width': w, 'height': 900}); pg.evaluate(AXE)
            v = pg.evaluate("axe.run({runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']}).then(r=>r.violations.map(x=>x.id+': '+x.nodes.slice(0,3).map(n=>n.target+' '+(n.any[0]?.message||'')).join(' / ')))")
            axe += [(path, w, x) for x in v]
        pg.set_viewport_size({'width': 390, 'height': 844})
        small += [(path, x) for x in pg.evaluate("[...document.querySelectorAll('main .btn,main button,.menu,.dock a,main input:not([type=checkbox]):not([type=radio]):not(.sr),main select')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).map(e=>e.outerHTML.slice(0,80))")]
        s = pg.evaluate("({t:document.title,d:document.querySelector('meta[name=description]').content,h:document.querySelectorAll('h1').length,r:document.querySelector('meta[name=robots]').content,ld:[...document.querySelectorAll('script[type*=ld]')].map(x=>x.textContent)})"); [json.loads(x) for x in s['ld']]
        seo.append(s); junk += [(path, x) for x in BAD.findall(pg.inner_text('body'))]
        if (s['h'] != 1 and path != 'admin') or ('noindex' in s['r']) != (not LIVE or path == 'admin'): ok('單一 H1、索引設定正確：' + path, False, s)
        if LIVE and path != 'admin' and (w := re.findall('待確認|待補|草稿|預覽版|版型示範|正式版', pg.inner_text('body'))): ok('正式版沒有草稿字樣：' + path, False, w)
    ok(f'{len(PAGES)} 頁 × 7 種寬度沒有橫向溢出', not over, over); ok('axe 無障礙檢查 0 違規（A／AA／最佳實務）', not axe, '\n   '.join(map(str, axe[:12]))); ok('手機按鈕與欄位高度 44px 以上', not small, small[:6])
    ok('每頁標題與描述不重複', len({s['t'] for s in seo}) == len({s['d'] for s in seo}) == len(PAGES)); ok('沒有 JS 錯誤、沒有 404 資源', not errs and not missing, (errs, missing[:5])); ok('各頁文字沒有 null、undefined、NaN', not junk, junk[:5])
    bad = set()
    for f in (DIR / 'renovation').rglob('index.html'):
        t = f.read_text()
        for h in re.findall(r'href="(/[^"]*)"', t):
            q, _, a = h.partition('#'); f2 = DIR / q.lstrip('/'); f2 = f2 / 'index.html' if q.endswith('/') else f2
            if not f2.exists() or (a and a not in ('empty', 'rented', 'living', 'inherited') and f'id="{a}"' not in f2.read_text()): bad.add(h)  # 四個現況入口由下方互動測試驗證
    ok('站內連結與錨點都存在', not bad, bad)
    emo = {(f.name, c) for f in [*(DIR / 'renovation').rglob('*.html'), *(DIR / '_astro').glob('RenoLayout*.css')] for c in re.findall('[↔↕↖-↙↩↪▪▫▶◀◻◼☀-☄☎☑☔☕✂✈✉✏✒✔✖✳✴❄❇❗❤➡⤴⤵⬅-⬇⭐〰™ℹ]', f.read_text())}; ok('沒有會在 iPhone 變成彩色表情符號的字元', not emo, emo)
    # 共用品牌列（SIMON HC）不可被本站樣式擠成兩行
    pg.goto(B); two = []
    for w in (360, 390, 402, 430):
        pg.set_viewport_size({'width': w, 'height': 844}); two += [(w, x) for x in pg.evaluate("[...document.querySelectorAll('.hcbar summary,.hcbar .hc-act>a')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height>50||getComputedStyle(e).textWrapMode!=='nowrap')).map(e=>e.textContent.trim())")]
    ok('頂部品牌列在手機上維持一行', not two, two); pg.set_viewport_size({'width': 390, 'height': 844})
    # 導覽與對照
    pg.goto(B); pg.click('.menu'); ok('手機選單可開', pg.is_visible('#nav')); pg.keyboard.press('Escape'); ok('Esc 關閉並回到按鈕', not pg.is_visible('#nav') and pg.evaluate("document.activeElement.className") == 'menu')
    if pg.locator('.cmp').count():
        c = pg.locator('.cmp input'); c.focus(); [pg.keyboard.press('ArrowRight') for _ in range(10)]; ok('前後對照可用鍵盤', c.input_value() == '60' and pg.locator('.cmp').evaluate("e=>e.style.getPropertyValue('--p')") == '60%')
    else: ok('正式版還沒有案例：不放示範圖、案例入口', LIVE and not pg.locator('a[href*="/renovation/projects/"]').count())
    # 健檢
    pg.goto(B + 'assessment/#calc'); pg.wait_for_selector('#calc:visible'); ok('#calc 直接開數字試算', not pg.is_visible('#quick')); g = lambda i: pg.inner_text('#o-' + i); F = lambda k, v: pg.fill('#f-' + k, v)
    ok('示範數字', [g('base'), g('after'), g('gain'), g('payback'), g('saleGap'), g('spayback')] == ['178,200 元', '277,200 元', '99,000 元', '8.4 年', '120 萬元', '14.0 年'])
    F('rentNew', '0'); ok('零租金沒有回收期', g('payback') == '沒有正向增額'); F('rentNew', '-1'); ok('負值擋下、列印停用', g('gain') == '—' and pg.is_disabled('#print') and pg.inner_text('#e-rentNew')); F('rentNew', ''); ok('空白不當 0', g('after') == '—')
    pg.click('#reset'); F('vacNew', '3'); F('feeNew', '20'); ok('前後空置與費用分開', g('after') == '201,600 元' and g('base') == '178,200 元'); pg.click('#reset'); F('tax', '5'); ok('選填成本計入，未計清單更新', g('saleGap') == '115 萬元' and '稅費' not in g('skip'))
    F('rentDrop', '0'); ok('壓力參數可改，標題同步', '租金少 0%' in g('sh')); pg.click('#reset'); pg.set_viewport_size({'width': 390, 'height': 844}); ok('手機即時結果列同步', '99,000 元' in pg.inner_text('.mini') and '8.4 年' in pg.inner_text('.mini'))
    reqs = []; pg.on('request', lambda r: reqs.append(r.url)); F('value', '777'); pg.wait_for_timeout(1200); ok('試算不發出任何網路請求', not reqs, reqs)
    pdf = pg.pdf(format='A4'); (pathlib.Path('/tmp') / 'renovation-report.pdf').write_bytes(pdf); ok('試算可輸出 PDF', len(pdf) > 10000)
    # 首頁互動：空屋成本、五種做法、現況入口
    pg.goto(B); pg.set_viewport_size({'width': 1280, 'height': 860}); v = lambda k, x: pg.fill('#v-' + k, x); ok('空屋成本示範數字', pg.inner_text('#v-total') == '240,000 元'); v('rent', '20000'); v('months', '3'); ok('空屋成本重算', (pg.inner_text('#v-total'), pg.inner_text('#v-paid')) == ('66,000 元', '6,000 元')); v('months', '13'); ok('空屋成本超過 12 個月不計算', pg.inner_text('#v-total') == '—')
    pg.click('.strat button:has-text("賣")'); ok('五種做法一次只開一段', pg.locator('.stp:visible').count() == 1 and pg.is_visible('#st-sell') and pg.locator('.strat [aria-expanded=true]').count() == 1)
    pg.click('.now a:has-text("剛繼承")'); pg.wait_for_selector('#q-t:has-text("哪一種房子")'); ok('首頁選現況，直接從第 2 題開始', '第 2 題' in pg.inner_text('#q-n'))
    # 快速健檢：先隨機作答 60 次，每一種結果都要能正常顯示
    random.seed(7); pg.goto(B + 'assessment/#empty'); pg.wait_for_selector('#q-o button'); junk = []; seen = set()
    for _ in range(60):
        while pg.is_visible('#qz'):
            o = pg.locator('#q-o button'); n = o.count(); mu = pg.is_visible('#q-next')
            for i in random.sample(range(n), random.randint(1, min(3, n)) if mu else 1): o.nth(i).click()
            if mu: pg.click('#q-next')
        t = pg.inner_text('#qr'); seen.add(t); junk += BAD.findall(t); pg.click('#qr button:has-text("重新回答")')
    ok('健檢隨機作答 60 次，結果都沒有 null、undefined、NaN', not junk and len(seen) > 40, (junk[:5], len(seen))); pg.goto(B); pg.click('.now a:has-text("剛繼承")'); pg.wait_for_selector('#q-t:has-text("哪一種房子")')
    k = lambda t: pg.click(f'#q-o button:has-text("{t}")'); pg.click('#q-back'); ok('可以回上一題，答案還在', pg.get_attribute('#q-o button:has-text("剛繼承")', 'aria-pressed') == 'true'); k('空著'); k('公寓'); ok('複選沒選不能下一題', pg.is_disabled('#q-next')); k('漏水'); k('沒有明顯問題'); ok('互斥選項會取代其他選項', pg.locator('#q-o [aria-pressed=true]').count() == 1); k('漏水'); k('裂縫')
    pg.hover('#q-o button:has-text("裂縫")'); pg.wait_for_timeout(300); c1 = pg.evaluate("getComputedStyle(document.querySelector('#q-o [aria-pressed=true]')).backgroundColor"); ok('已選選項在滑鼠停留時仍看得清楚', c1 == 'rgb(38, 61, 50)', c1)
    pg.click('#q-next'); k('增加浴室'); pg.click('#q-next'); k('還沒辦好'); reqs.clear(); k('想出租'); t = pg.inner_text('#qr'); ok('結果：安全優先、許可、繼承、先不要做', all(x in t for x in ('先處理安全問題', '先找技師看結構', '先確認裝修許可', '先辦好繼承登記', '先不要做天花板', '出租活化'))); ok('健檢不發出網路請求', not reqs, reqs); pg.evaluate(AXE); vio = pg.evaluate("axe.run({runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']}).then(r=>r.violations.map(x=>x.id+x.nodes[0].target))"); ok('結果頁無障礙 0 違規', not vio, vio)
    pg.click('#qr button:has-text("用數字比較")'); ok('結果可切到數字試算', pg.is_visible('#calc') and not pg.is_visible('#quick')); pg.click('[data-m=quick]'); pg.click('text=帶著回答去諮詢'); pg.wait_for_url('**/contact/'); ok('回答帶進諮詢表單，不含金額', pg.is_checked('[name=intent][value=rent]') and pg.input_value('#l-type') == '公寓（無電梯）' and pg.input_value('#l-cond') == '空著沒用' and '還沒辦好繼承登記' in pg.input_value('#l-msg') and '元' not in pg.input_value('#l-msg')); pg.click('#pre-x'); ok('可以清除帶入的內容', pg.input_value('#l-msg') == '' and not pg.is_checked('[name=intent][value=rent]') and not pg.is_visible('#pre')); pg.reload(); ok('重新整理不會再帶入', not pg.is_visible('#pre'))
    # 檢查表
    pg.goto(B + 'guide/checklist/'); pg.check('#ck-1'); pg.check('#ck-20'); ok('檢查表進度', pg.inner_text('#ck-n') == '2'); pg.reload(); ok('打勾記錄留在這台裝置', pg.is_checked('#ck-20') and pg.inner_text('#ck-n') == '2'); pdf = pg.pdf(format='A4'); (pathlib.Path('/tmp') / 'renovation-checklist.pdf').write_bytes(pdf); ok('檢查表列印成 1 頁', pdf.count(b'/Type /Page\n') + pdf.count(b'/Type /Page ') + pdf.count(b'/Type/Page/') <= 1 or pdf.count(b'/MediaBox') == 1, pdf.count(b'/MediaBox')); pg.click('#ck-reset'); ok('可以全部取消', pg.inner_text('#ck-n') == '0')
    # 諮詢：真的寫入名單服務
    pg.goto(B + 'contact/'); pg.wait_for_selector('#closed', state='hidden'); pg.click('#lead [type=submit]'); ok('空白送出逐欄提示並聚焦第一欄', pg.locator('#lead .er:not(:empty)').count() == 5 and pg.evaluate("document.activeElement.name") == 'intent')
    def fill(n):
        pg.check('[name=intent][value=rent]'); pg.fill('#l-name', n); pg.select_option('#l-district', '竹北市'); pg.select_option('#l-kind', 'line'); pg.fill('#l-value', 'qa_' + str(int(time.time()))); pg.check('[name=consent]')
    fill('<img src=x onerror=alert(1)>測試'); pg.wait_for_timeout(2600); pg.click('#lead [type=submit]'); pg.wait_for_selector('#done:not([hidden])'); no = pg.input_value('#m-id'); ok('送出成功並拿到編號', re.match(r'SR-\d{6}-', no), no)
    ad = ctx.new_page(); ad.on('pageerror', lambda e: errs.append(str(e))); ad.goto(B + 'admin/'); ad.fill('#tok', 'wrong'); ad.click('#login button'); ad.wait_for_selector('#lerr:not(:empty)'); ok('後台密碼錯誤進不去', not ad.is_visible('#app'))
    ad.fill('#tok', TOK); ad.click('#login button'); row = ad.locator('details.arow', has_text=no); row.wait_for(); ok('後台看得到名單，惡意名稱只當文字', '<img' in row.inner_text() and ad.locator('.arow img').count() == 0)
    row.locator('summary').click(); row.locator('[name=status]').select_option('場勘'); row.locator('[name=next_action]').fill('約時間'); row.locator('button:has-text("儲存")').click(); ad.wait_for_selector('#amsg:has-text("已儲存")')
    pg.locator('details.mine summary').click(); pg.click('#mine [value=look]'); pg.wait_for_selector('#mout:has-text("場勘")'); ok('屋主查得到最新狀態', True)
    pg.click('#mine [value=delete]'); ok('刪除要再確認一次', '再按一次' in pg.inner_text('#mout')); pg.click('#mine [value=delete]'); pg.wait_for_selector('#mout:has-text("已刪除")'); ad.reload(); ad.wait_for_selector('.fil'); ok('刪除後後台也沒有', ad.locator('details.arow', has_text=no).count() == 0)
    ad.click('[data-t=cases]'); ad.click('button:has-text("新增案例")'); f = ad.locator('details.arow').first; sl = 'qa-' + str(int(time.time())); f.locator('[name=title]').fill('後台測試'); f.locator('[name=slug]').fill(sl); f.locator('button:has-text("儲存")').click(); ad.wait_for_selector('#amsg:has-text("草稿")'); f = ad.locator('details.arow').first; f.locator('button:has-text("送審")').click(); ad.wait_for_selector('#amsg:has-text("待審")'); f = ad.locator('details.arow').first; f.locator('button:has-text("核准發布")').click(); ad.wait_for_selector('#amsg.warn'); ok('缺項案例無法發布，並列出缺什麼', '還缺' in ad.inner_text('#amsg'), ad.inner_text('#amsg'))
    f.locator('button:has-text("刪除案例")').click(); f.locator('button:has-text("確定刪除")').click(); ad.wait_for_selector('#amsg:has-text("已刪除")'); [(ad.click(f'[data-t={t}]'), ad.wait_for_selector('#view table')) for t in ('funnel', 'audit')]; ok('漏斗與稽核可看', True)
    ad.set_viewport_size({'width': 390, 'height': 844}); ok('後台手機不溢出', ad.evaluate('document.documentElement.scrollWidth<=innerWidth')); ad.click('#logout'); ok('登出清掉資料', ad.evaluate("sessionStorage.length") == 0 and ad.locator('#view *').count() == 0)
    # 失敗情境
    pg.goto(B + 'contact/'); fill('斷線'); pg.route('**/api/renovation/lead', lambda r: r.abort()); pg.click('#lead [type=submit]'); pg.wait_for_selector('#msg:not([hidden])'); ok('斷線時說沒有送出，內容保留', '沒有送出' in pg.inner_text('#msg') and pg.input_value('#l-name') == '斷線' and not pg.is_visible('#done'))
    pg.unroute('**/api/renovation/lead'); pg.route('**/api/renovation/lead', lambda r: r.fulfill(status=503, json={'ok': False, 'code': 'closed', 'error': '諮詢表單尚未開放收件'}, headers={'access-control-allow-origin': '*'})); pg.click('#lead [type=submit]'); pg.wait_for_selector('#msg:has-text("尚未開放")'); ok('伺服器關閉收件時不顯示成功', not pg.is_visible('#done'))
    rm = b.new_context(reduced_motion='reduce').new_page(); rm.goto(B); ok('減少動態：關閉平滑捲動', rm.evaluate("getComputedStyle(document.documentElement).scrollBehavior") == 'auto')
    ok('全程沒有 JS 錯誤', not errs, errs); b.close()
print(f'{sum(R)}/{len(R)}'); sys.exit(0 if all(R) else 1)
