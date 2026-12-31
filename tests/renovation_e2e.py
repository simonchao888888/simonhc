"""老屋價值再造瀏覽器實測。
準備：1) RENO_STAGING=1 RENO_API=http://localhost:8787 npx astro build --outDir <DIR>，在 <DIR> 開 python3 -m http.server 8811
      2) finance-lab/worker 執行 npx wrangler dev --env dev --local --port 8787（.dev.vars 用測試值）
執行：python3 tests/renovation_e2e.py <DIR> <axe.min.js 路徑>    （CHROME 可指定瀏覽器路徑）
測正式版：不加 RENO_STAGING、加 RENO_API 建置，執行時加 LIVE=1（檢查可被索引、沒有草稿字樣）
測有內容的版本：加 RENO_DRAFT=tests/fixtures/renovation-full 建置，再把 fixtures 的 photos 複製到 <DIR>/renovation/photos（會多測案例頁）
後台測試會在本機後端建立並刪除一件案例，照片用 public/renovation/3d 的示意圖"""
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
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('response', lambda r: r.status == 404 and '/api/stats' not in r.url and missing.append(r.url)); CASES = any(x.startswith('projects/') for x in PAGES)  # 造訪統計只有正式站的 Worker 才有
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
    # 首屏：前中後拼圖（還沒有主打案例時），或真實案例的前後對照
    pg.goto(B); css = lambda q, v: pg.locator(q).first.evaluate(f"e=>e.style.getPropertyValue('{v}')")
    if pg.locator('.tri').count():
        c = pg.locator('.tri input'); c.first.focus(); [pg.keyboard.press('ArrowLeft') for _ in range(6)]; ok('前中後拼圖可用鍵盤', c.first.input_value() == '25' and css('.tri', '--a') == '25%', css('.tri', '--a')); [pg.keyboard.press('ArrowRight') for _ in range(60)]; ok('兩條分界不會交叉', int(c.first.input_value()) == int(c.last.input_value()) - 8, c.first.input_value())
        ok('首圖標明 3D 示意、不是完工照', '3D 示意，不是完工照' in pg.inner_text('.hx'))
    if not CASES: ok('還沒有案例：不放案例區和案例入口', not pg.locator('a[href*="/renovation/projects/"], #cases, #says .say').count())
    else:
        pg.goto(B + 'projects/qa-1/'); c = pg.locator('.cmp input').first; c.focus(); [pg.keyboard.press('ArrowRight') for _ in range(10)]; ok('案例頁：前後對照可用鍵盤', c.input_value() == '60' and css('.cmp', '--p') == '60%'); ok('案例頁：前中後照片和重點數字', pg.locator('.k-during').count() >= 2 and '18,000 → 25,000 元' in pg.inner_text('.nums'))
        pg.goto(B + 'projects/'); cv = pg.locator('.cv').first; cv.scroll_into_view_if_needed(); look = lambda: (pg.wait_for_timeout(500), cv.evaluate("e => { const i = e.querySelector('.cv-a>img'); return [i.currentSrc, i.naturalWidth > 0, e.querySelector('.cv-p .k').textContent, e.querySelector('[aria-pressed=true]').firstChild.textContent] }"))[1]
        a = look(); cv.locator('button[data-k=during]').click(); d = look(); ok('案例卡切換到施工中，照片真的載入', d[0] != a[0] and d[1] and d[2] == d[3] == '施工中', d); seen = set()
        for _ in range(cv.evaluate("e => [...e.querySelectorAll('.cv-s button')].reduce((n, b) => n + JSON.parse(b.dataset.l).length, 0)")): cv.locator('.cv-n.nx').click(); d = look(); seen.add(d[0]) if d[1] and d[2] == d[3] else seen.add(None)
        ok('案例卡用箭頭可以看完每一張', None not in seen and len(seen) == cv.evaluate("e => new Set([...e.querySelectorAll('.cv-s button')].flatMap((b) => JSON.parse(b.dataset.l).map((x) => x[0]))).size"), seen)
        pg.goto(B); ok('屋主的話有出現', pg.locator('#says .say').count() == 2)
    # 首頁模組：圖都載得到、3D 圖都有標示、長度、底部按鈕列
    pg.goto(B); pg.evaluate("async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');for(let k=0;k<80&&[...document.images].some(i=>!i.naturalWidth);k++)await new Promise(r=>setTimeout(r,100))}"); ok('首頁沒有破圖', not pg.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)"))
    bad3 = pg.evaluate("[...document.querySelectorAll('img[src*=\"/renovation/3d/\"]')].filter(i=>!i.parentElement.querySelector('.sim')&&!/3D 示意/.test(i.closest('section').innerText)).map(i=>i.src)"); ok('每張 3D 圖旁邊都有標示', not bad3, bad3)
    n = pg.evaluate('document.documentElement.scrollHeight/innerHeight'); ok('手機首頁在 17 個螢幕以內（B6 規格要 12 個區塊）', n <= 17, n); ok('首屏按鈕還在時，底部按鈕列先收起', pg.locator('.dock.off').count() == 1); pg.mouse.wheel(0, 2500); pg.wait_for_selector('.dock:not(.off)'); ok('往下滑後，底部按鈕列出現', True)
    pg.goto(B + 'guide/'); pg.click('.seg button:has-text("廚房")'); ok('一個空間的前中後：切換空間', pg.is_visible('#rm-kitchen') and not pg.is_visible('#rm-bath') and pg.locator('#rm-kitchen .fr img').count() == 3); ok('公開行情都附出處', pg.locator('.price a[href^="https://"]').count() == 3)
    # 健檢
    pg.goto(B + 'assessment/#calc'); pg.wait_for_selector('#calc:visible'); ok('#calc 直接開數字試算', not pg.is_visible('#quick')); g = lambda i: pg.inner_text('#o-' + i); F = lambda k, v: pg.fill('#f-' + k, v)
    ok('示範數字', [g('base'), g('after'), g('gain'), g('payback'), g('saleGap'), g('spayback')] == ['178,200 元', '277,200 元', '99,000 元', '8.4 年', '120 萬元', '14.6 年'] and g('saleNet') == '108.3 萬元')
    F('rentNew', '0'); ok('零租金沒有回收期', g('payback') == '沒有正向增額'); F('rentNew', '-1'); ok('負值擋下、列印停用', g('gain') == '—' and pg.is_disabled('#print') and pg.inner_text('#e-rentNew')); F('rentNew', ''); ok('空白不當 0', g('after') == '—')
    pg.click('#reset'); F('vacNew', '3'); F('feeNew', '20'); ok('前後空置與費用分開', g('after') == '201,600 元' and g('base') == '178,200 元'); pg.click('#reset'); F('tax', '5'); ok('選填成本計入，未計清單更新', g('saleGap') == '115 萬元' and '稅費' not in g('skip'))
    F('rentDrop', '0'); ok('壓力參數可改，說明同步', '租金少 0%' in g('sd')); F('loan', '50'); ok('有貸款沒填利率會提示', '利率' in pg.inner_text('#e-loanRate') and g('gain') == '—'); pg.click('#reset'); pg.set_viewport_size({'width': 390, 'height': 844}); ok('手機即時結果列同步', '99,000 元' in pg.inner_text('.mini') and '8.4 年' in pg.inner_text('.mini'))
    reqs = []; EV = {'e', 'ch'}  # 成效事件只能有事件名稱和來源分類，不可帶任何回答或數字
    pg.on('request', lambda r: reqs.append(r.url) if '/api/renovation/event' not in r.url or set(json.loads(r.post_data or '{}')) - EV else None); F('value', '777'); pg.wait_for_timeout(1200); ok('試算不發出任何網路請求', not reqs, reqs)
    pdf = pg.pdf(format='A4'); (pathlib.Path('/tmp') / 'renovation-report.pdf').write_bytes(pdf); ok('試算可輸出 PDF', len(pdf) > 10000)
    # 首頁互動：空屋成本、五種做法、現況入口
    pg.goto(B); pg.set_viewport_size({'width': 1280, 'height': 860}); pg.locator('#v-total').scroll_into_view_if_needed(); pg.wait_for_timeout(500); v = lambda k, x: pg.fill('#v-' + k, x); ok('空屋成本示範數字', pg.inner_text('#v-total') == '216,000 元' and pg.inner_text('#v-paid') == '24,000 元'); v('rent', '20000'); v('months', '3'); ok('空屋成本重算', (pg.inner_text('#v-total'), pg.inner_text('#v-paid')) == ('60,000 元', '6,000 元')); v('months', '13'); ok('空屋成本超過 12 個月不計算', pg.inner_text('#v-total') == '—')
    pg.click('.strat button:has-text("賣")'); ok('五種做法一次只開一段', pg.locator('.stp:visible').count() == 1 and pg.is_visible('#st-sell') and pg.locator('.strat [aria-expanded=true]').count() == 1); ok('換做法，圖和說明一起換', 'iso-s' in pg.get_attribute('.wy-p img.on', 'src') and pg.inner_text('#wy-n') == '出售策略')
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
    # Google 登入：用假的 Google 程式，憑證由本機服務端核對（正式環境不接受這種測試憑證）
    import base64
    def goog(mail):
        gp = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); c = 'test.' + base64.urlsafe_b64encode(json.dumps({'email': mail, 'iat': int(time.time())}).encode()).decode().rstrip('=') + '.x'
        gp.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort()); gp.route('https://accounts.google.com/**', lambda r: r.fulfill(content_type='text/javascript', body="let f;window.google={accounts:{id:{initialize:o=>{f=o.callback},renderButton:e=>{const b=document.createElement('button');b.type='button';b.id='gfake';b.textContent='Google';b.onclick=()=>f({credential:'%s'});e.append(b)}}}}" % c))
        gp.goto(B + 'admin/'); gp.click('#gfake'); return gp
    gp = goog('boss@example.com'); gp.wait_for_selector('.newc'); gp.reload(); gp.wait_for_selector('.newc'); ok('用管理者的 Google 帳號可以登入，不用密碼', gp.is_visible('#app') and not gp.is_visible('#login')); gp.close()
    gp = goog('other@example.com'); gp.wait_for_selector('#gmsg:has-text("沒有後台權限")'); ok('別的 Google 帳號進不去', not gp.is_visible('#app')); gp.close()
    ok('載不到 Google 時有說明，仍可用密碼', '改用 Safari 或 Chrome' in ad.inner_text('#gmsg'))
    ad.fill('#tok', TOK); ad.click('#login button'); ad.wait_for_selector('.newc'); ad.click('[data-t=leads]'); row = ad.locator('details.arow', has_text=no); row.wait_for(); ok('後台看得到名單，惡意名稱只當文字', '<img' in row.inner_text() and ad.locator('.arow img').count() == 0)
    ad.set_default_timeout(15000)
    row.locator('summary').click(); row.locator('[name=status]').select_option('場勘'); row.locator('[name=next_action]').fill('約時間'); row.locator('button:has-text("儲存")').click(); ad.wait_for_selector('#amsg:has-text("已儲存")')
    pg.locator('details.mine summary').click(); pg.click('#mine [value=look]'); pg.wait_for_selector('#mout:has-text("場勘")'); ok('屋主查得到最新狀態', True)
    pg.click('#mine [value=delete]'); ok('刪除要再確認一次', '再按一次' in pg.inner_text('#mout')); pg.click('#mine [value=delete]'); pg.wait_for_selector('#mout:has-text("已刪除")'); ad.reload(); ad.wait_for_selector('.fil'); ok('刪除後後台也沒有', ad.locator('details.arow', has_text=no).count() == 0)
    # 後台案例：手機上從建立、上傳、遮蔽、填資料、預覽、公開，到下架、刪除
    P3 = pathlib.Path(__file__).parent.parent / 'public/renovation/3d'; pic = lambda k: str(P3 / f'kitchen-{k}-1280.webp'); vio2 = []; ad.set_viewport_size({'width': 390, 'height': 844}); toast = lambda s: ad.wait_for_selector(f'#amsg:has-text("{s}")')
    def check(name):
        ad.evaluate(AXE); vio2.extend((name, x) for x in ad.evaluate("axe.run(document.querySelector('dialog[open]')||document.querySelector('#adm'),{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.map(x=>x.id+': '+x.nodes.slice(0,2).map(n=>n.target).join(' / ')))"))
        if not ad.evaluate('document.documentElement.scrollWidth<=innerWidth'): vio2.append((name, '橫向溢出'))
        if re.search(r'\bfalse\b|\bnull\b|undefined|NaN', ad.inner_text('#adm')): vio2.append((name, '畫面出現程式的空值'))
        sm = ad.evaluate("[...document.querySelectorAll('#adm button,#adm .btn,#adm select')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<40).map(e=>e.textContent.slice(0,20))"); vio2.extend((name, '太小', x) for x in sm)
    ad.click('[data-t=cases]'); TT = f'自動測試案例 {int(time.time())}'; ad.fill('.newc input', TT); ad.click('.newc button'); ad.wait_for_selector('.pcs'); ad.click('.chipset button:has-text("廚房")')
    for k, f in (('before', 'a'), ('during', 'w'), ('after', 'd')): ad.set_input_files(f'.pc-{k} input[type=file]', pic(f)); ad.wait_for_selector(f'.pc-{k} .pbtn img')
    ok('手機可以上傳前、中、後照片', ad.locator('.pbtn img').count() == 3); check('案例編輯')
    ad.click('.pc-after .pbtn'); ad.fill('dialog input', '檯面連在一起'); check('照片視窗'); ad.click('dialog button:has-text("儲存")'); toast('已儲存'); ad.click('.pc-before .pbtn'); s0 = ad.locator('.pc-before .pbtn img').get_attribute('src'); ad.click('dialog button:has-text("遮住")'); cv = ad.locator('canvas.mk'); cv.wait_for(); bx = cv.bounding_box(); ad.mouse.move(bx['x'] + 40, bx['y'] + 40); ad.mouse.down(); ad.mouse.move(bx['x'] + 200, bx['y'] + 150, steps=6); ad.mouse.up(); ad.click('dialog.wide button:has-text("儲存")'); toast('已遮蔽'); ad.wait_for_function('s=>document.querySelector(".pc-before .pbtn img")?.src!==s', arg=s0); ok('遮蔽後換成新照片', True)
    ad.fill('[name=goal]', '自動測試'); [ad.select_option(f'[name={n}]', v) for n, v in (('category', '出租活化'), ('project_role', '自有投資'), ('district', '竹北市'), ('building_type', '公寓（無電梯）'))]; ad.click('.ck label:has-text("油漆")'); ad.fill('[name=rent_after]', '20000'); ad.wait_for_selector('.miss:has-text("租金或售價怎麼算的")', timeout=8000); ok('草稿會自動儲存，並列出還缺什麼', '確認照片可以使用' in ad.inner_text('.miss'))
    ad.click('.ebar button:has-text("公開到網站")'); toast('還缺'); ok('缺項案例不能公開', ad.locator('.t-draft').count() > 0); ad.fill('[name=result_date]', '2026-11'); ad.fill('[name=result_basis]', '租約'); [ad.check(f'[name={k}]') for k in ('same_property_confirmed', 'photo_rights', 'disclosure_consent', 'privacy_masked', 'numbers_verified')]; ad.fill('[name=evidence_ref_private]', '抽屜 9'); ad.click('.ebar button:has-text("儲存")'); toast('已儲存')
    ad.click('.ebar button:has-text("預覽")'); ad.wait_for_selector('dialog iframe'); fr = ad.frames[-1]; fr.wait_for_selector('h1'); ok('預覽和正式頁同一個版型', fr.inner_text('h1').replace('\xa0', ' ') == TT and fr.locator('.cmp').count() == 1 and '抽屜' not in fr.inner_text('body')); ad.click('dialog button:has-text("關閉")')
    ad.click('.ebar button:has-text("公開到網站")'); toast('已公開'); pub = ad.evaluate("fetch('http://localhost:8787/api/renovation/content').then(r=>r.json())"); mine = [x for x in pub['cases'] if x['title'] == TT]; ok('公開後網站讀得到，網址照行政區編號，不含佐證', len(mine) == 1 and mine[0]['slug'].startswith('zhubei-') and '抽屜' not in json.dumps(pub, ensure_ascii=False), [x['slug'] for x in mine])
    ad.fill('[name=goal]', '改一下'); ad.click('.ebar button:has-text("更新網站")'); toast('已儲存'); ad.click('button:has-text("下架")'); ad.click('button:has-text("再按一次就從網站移除")'); toast('已下架'); ad.click('button:has-text("刪除這個案例")'); ad.click('button:has-text("再按一次就連照片一起刪除")'); ad.wait_for_selector('.newc'); ok('可以下架、刪除', not ad.locator('.ccard', has_text=TT).count()); check('案例列表')
    # 匯入案例檔：只建草稿，公開前的確認不會被帶進來
    import base64; from PIL import Image; import io
    def jpg(f): q = io.BytesIO(); Image.open(pic(f)).convert('RGB').save(q, 'JPEG'); return base64.b64encode(q.getvalue()).decode()
    ad.click('[data-t=cases]'); ad.wait_for_selector('.newc'); T2 = TT + '匯入'; check('案例列表')
    ad.set_input_files('.newc input[type=file]', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"a":1}'}); toast('這不是案例檔')
    ad.set_input_files('.newc input[type=file]', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps({'type': 'reno-case', 'case': {'title': T2, 'goal': '匯入測試', 'works': ['油漆'], 'split_rooms': ['廚房'], 'photo_rights': True, 'status': 'published'}, 'photos': [{'kind': k, 'room': '廚房', 'alt': '說明' + k, 'data': jpg(f)} for k, f in (('before', 'a'), ('after', 'd'))]}).encode()})
    ad.wait_for_selector('.pcs'); ok('匯入案例檔：文字和照片都進草稿，不會自動勾確認或公開', ad.input_value('[name=goal]') == '匯入測試' and ad.locator('.pc-before .pbtn').count() == 1 and ad.locator('.pc-after .pbtn').count() == 1 and ad.is_checked('.ck label:has-text("油漆") input') and not ad.is_checked('[name=photo_rights]') and ad.locator('.ehead .t-draft').count() == 1 and T2 not in json.dumps(ad.evaluate("fetch('http://localhost:8787/api/renovation/content').then(r=>r.json())"), ensure_ascii=False))
    ad.click('button:has-text("刪除這個案例")'); ad.click('button:has-text("再按一次就連照片一起刪除")'); toast('已刪除')
    # 首頁版面、筆記、屋主的話、設定
    ad.click('[data-t=home]'); ad.wait_for_selector('.mods'); check('首頁版面'); ad.click('[aria-label="「專業服務與合作流程」往上移"]'); ad.click('.mod:has-text("試算與工具") .sw input'); ad.click('button:has-text("儲存順序")'); toast('已儲存'); H = ad.evaluate("fetch('http://localhost:8787/api/renovation/content').then(r=>r.json())")['settings']['home']; ids = [x['id'] for x in H]; ok('首頁模組可以排序和關閉', ids.index('flow') == ids.index('tools') - 1 and not next(x for x in H if x['id'] == 'tools')['on'], H); ad.click('button:has-text("恢復預設順序")'); ad.click('button:has-text("儲存順序")'); toast('已儲存')
    ad.set_input_files('.slot:has-text("屋主的擔心") input[type=file]', pic('a')); ad.wait_for_selector('.slot:has-text("屋主的擔心") .pbtn:not(.demo)'); S1 = ad.evaluate("fetch('http://localhost:8787/api/renovation/content').then(r=>r.json())")['slots']; ok('首頁的圖可以換成自己的照片', 'worry-1' in S1); ad.click('.slot:has-text("屋主的擔心") .pbtn'); ad.click('dialog button:has-text("刪除這張")'); ad.click('dialog button:has-text("再按一次就刪除")'); toast('已刪除')
    ad.click('[data-t=notes]'); ad.click('button:has-text("新增筆記")'); e = ad.locator('details.arow').first; e.locator('[name=date]').fill('2026-12-01'); e.locator('[name=tag]').select_option('施工'); e.locator('[name=title]').fill('自動測試筆記'); e.locator('[name=text]').fill('內容'); check('現場筆記'); e.locator('button[value=on]').click(); toast('已公開'); e = ad.locator('details.arow', has_text='自動測試筆記'); e.locator('button:has-text("刪除")').click(); e.locator('button:has-text("再按一次就刪除")').click(); toast('已刪除'); ok('現場筆記可以新增、公開、刪除', not ad.locator('details.arow', has_text='自動測試筆記').count())
    ad.click('[data-t=quotes]'); ad.click('button:has-text("新增見證")'); e = ad.locator('details.arow').first; e.locator('[name=text]').fill('屋主：謝謝\nSimon：不客氣'); e.locator('[name=by]').fill('自動測試'); e.locator('button[value=on]').click(); toast('還缺'); ok('屋主的話：沒有本人同意就不能公開', True); check('屋主的話'); e = ad.locator('details.arow').first; e.locator('button:has-text("刪除")').click(); e.locator('button:has-text("再按一次就刪除")').click(); toast('已刪除')
    ad.click('[data-t=settings]'); ad.wait_for_selector('[name=line_id]'); check('網站設定'); ad.fill('[name=line_id]', 'simon'); ad.click('button:has-text("儲存設定")'); toast('LINE ID 要以 @ 開頭'); ad.fill('[name=line_id]', ''); ad.click('button:has-text("儲存設定")'); toast('已儲存'); ok('網站設定會檢查 LINE ID 格式', True)
    [(ad.click(f'[data-t={t}]'), ad.wait_for_selector('#view table'), check(t)) for t in ('funnel', 'audit')]; ok('成效與紀錄可看', True); ok('後台各頁：無障礙 0 違規、不溢出、沒有程式空值、按鈕夠大', not vio2, '\n   '.join(map(str, vio2[:12])))
    ad.click('#logout'); ok('登出清掉資料', ad.evaluate("sessionStorage.length") == 0 and ad.locator('#view *').count() == 0)
    # 失敗情境
    pg.goto(B + 'contact/'); fill('斷線'); pg.route('**/api/renovation/lead', lambda r: r.abort()); pg.click('#lead [type=submit]'); pg.wait_for_selector('#msg:not([hidden])'); ok('斷線時說沒有送出，內容保留', '沒有送出' in pg.inner_text('#msg') and pg.input_value('#l-name') == '斷線' and not pg.is_visible('#done'))
    pg.unroute('**/api/renovation/lead'); pg.route('**/api/renovation/lead', lambda r: r.fulfill(status=503, json={'ok': False, 'code': 'closed', 'error': '諮詢表單尚未開放收件'}, headers={'access-control-allow-origin': '*'})); pg.click('#lead [type=submit]'); pg.wait_for_selector('#msg:has-text("尚未開放")'); ok('伺服器關閉收件時不顯示成功', not pg.is_visible('#done'))
    rm = b.new_context(reduced_motion='reduce').new_page(); rm.goto(B); ok('減少動態：關閉平滑捲動', rm.evaluate("getComputedStyle(document.documentElement).scrollBehavior") == 'auto')
    ok('全程沒有 JS 錯誤', not errs, errs); b.close()
print(f'{sum(R)}/{len(R)}'); sys.exit(0 if all(R) else 1)
