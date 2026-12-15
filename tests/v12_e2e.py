"""V12 端對端瀏覽器測試：前端（dist 於 :8811）＋ 中央名單服務（wrangler dev 於 :8787，信件寫入 dev_outbox）。
用法：python3 tests/v12_e2e.py  → 結果寫入 docs/passive-income/v12/TEST_REPORT_E2E.json
"""
import asyncio, json, re, time, pathlib, urllib.request
from playwright.async_api import async_playwright
SITE, API = 'http://localhost:8811', 'http://localhost:8787'
ROOT = pathlib.Path(__file__).resolve().parents[1]
VARS = dict(l.split('=', 1) for l in (ROOT / 'finance-lab/worker/.dev.vars').read_text().strip().split('\n'))
ADMIN = {'authorization': 'Bearer ' + VARS['ADMIN_TOKEN']}
R = []
def rec(ok, name, note=''): R.append(dict(ok=bool(ok), name=name, note=note)); print('PASS' if ok else 'FAIL', name, note)
def get(path, headers=None):
    req = urllib.request.Request(API + path, headers=headers or {})
    with urllib.request.urlopen(req) as r: return json.loads(r.read())
def outbox(): return get('/api/admin/outbox', ADMIN)['items']
FIN_WORDS = re.compile(r'"(capx|cap|goal|asset_amount|assets|rent|fee|tax|debt|income|value|hours|risk)"\s*:')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w in (390, 768, 1440):
            ctx = await b.new_context(viewport={'width': w, 'height': 900}, user_agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            bodies = []
            pg.on('request', lambda r: bodies.append((r.url, r.post_data or '')) if r.method == 'POST' else None)
            for u in ['/passive-income/', '/passive-income/checkup/', '/passive-income/guide/', '/passive-income/landlord/', '/passive-income/newsletter/', '/passive-income/contact/', '/passive-income/privacy/', '/passive-income/whole-unit-rental/', '/passive-income/fixed-coupon-note/']:
                await pg.goto(SITE + u, wait_until='load'); await pg.wait_for_timeout(300)
                ov = await pg.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1')
                rec(not ov and not errs, f'{w}px {u} 無水平捲軸、無 JS 錯誤', ';'.join(errs)[:200]); errs.clear()
                if w in (390, 1440): await pg.screenshot(path=f'/home/claude/shots/v12-{u.strip("/").replace("/", "_") or "home"}-{w}.png')
            # 健檢：本機計算、不上傳金額
            ck0 = sum(x['n'] for x in get('/api/admin/crm/stats?since=2000-01-01', ADMIN)['events'] if x['event'] == 'asset_checkup_complete')
            await pg.goto(SITE + '/passive-income/checkup/', wait_until='load'); bodies.clear()
            await pg.fill('input[name=goal]', '30000'); await pg.fill('input[name=capx]', '200')
            await pg.check('input[name=assets][value=rental]', force=True); await pg.check('input[name=int][value=fcn]', force=True)
            await pg.click('#ck button[type=submit]'); await pg.wait_for_timeout(800)
            need = await pg.text_content('[data-o=need]'); ideas = await pg.locator('[data-o=ideas] li').count()
            rec(need.strip() == '18.0%' and ideas > 0, f'{w}px 健檢：所需收益率 18.0%（36 萬÷200 萬）、列出 {ideas} 個研究方向', need)
            leaked = [u for u, d in bodies if FIN_WORDS.search(d) or '30000' in d or '2000000' in d]
            rec(not leaked, f'{w}px 健檢：沒有任何請求帶出金額或試算輸入值', str(leaked)[:200])
            await pg.wait_for_timeout(600); ck1 = sum(x['n'] for x in get('/api/admin/crm/stats?since=2000-01-01', ADMIN)['events'] if x['event'] == 'asset_checkup_complete')
            rec(ck1 == ck0 + 1, f'{w}px 健檢完成事件已記錄（只含事件名稱與來源類別）', f'{ck0}→{ck1}')
            checked = await pg.locator('#ck-out .pi-lead input[name=interests][value=fcn]').is_checked()
            rec(checked, f'{w}px 健檢勾選的興趣帶入訂閱表單（不帶金額）')
            await pg.close()
        # 研究手冊：留 Email 取得完整版、PDF 可下載、行銷同意未預設勾選
        pg = await b.new_page(viewport={'width': 390, 'height': 900})
        await pg.goto(SITE + '/passive-income/guide/', wait_until='load')
        rec(not await pg.locator('#lead-guide input[name=marketing]').is_checked(), '手冊表單：行銷同意預設未勾選')
        run = str(int(time.time()))
        await pg.wait_for_timeout(2700)
        await pg.fill('#lead-guide input[name=email]', f'guide-{run}@example.com'); await pg.check('#lead-guide input[name=guide_consent]', force=True)
        n0 = max([x['id'] for x in outbox()] or [0])
        await pg.click('#lead-guide button[type=submit]'); await pg.wait_for_timeout(1500)
        msg = await pg.text_content('#lead-guide .msg'); href = await pg.get_attribute('#lead-guide .msg a', 'href')
        rec('研究手冊已寄到你的信箱' in msg and href and 'guide/full' in href, '手冊表單送出後顯示已寄出＋完整版連結', msg[:80])
        new = [x for x in outbox() if x['id'] > n0]
        rec(len(new) == 1 and '研究手冊' in new[0]['subject'], '只取手冊、未勾訂閱：只自動寄出手冊一封、不寄確認信', [x['subject'] for x in new])
        pdf = urllib.request.urlopen(SITE + '/pi-guide/simon-passive-income-guide.pdf'); data = pdf.read()
        rec(data[:4] == b'%PDF' and len(data) > 100_000, f'PDF 可下載（{len(data)//1024} KB）')
        # 訂閱 → 雙重確認 → 偏好 → 退訂 → 重新訂閱
        await pg.goto(SITE + '/passive-income/newsletter/', wait_until='load'); await pg.wait_for_timeout(2700)
        email = f'nl-{run}@example.com'
        await pg.fill('#lead-newsletter input[name=email]', email)
        await pg.click('#lead-newsletter button[type=submit]'); await pg.wait_for_timeout(600)
        rec('請勾選訂閱同意' in await pg.text_content('#lead-newsletter .msg'), '未勾同意不能訂閱')
        await pg.check('#lead-newsletter input[name=interests][value=retirement]', force=True); await pg.check('#lead-newsletter input[name=marketing]', force=True)
        await pg.click('#lead-newsletter button[type=submit]'); await pg.wait_for_timeout(1500)
        rec('確認信已寄出' in await pg.text_content('#lead-newsletter .msg'), '訂閱後顯示確認信已寄出')
        m = next((x for x in outbox() if '請確認訂閱 SIMON HC 研究週報' in x['subject'] and x['id'] > n0), None)
        rec(m is not None, '收到雙重確認信')
        link = re.search(r'https?://\S+/api/crm/confirm\?token=\S+', m['text']).group(0)
        await pg.goto(link, wait_until='load')
        rec('s=confirmed' in pg.url and '訂閱完成' in await pg.text_content('#nl-state'), '點確認連結 → 網站顯示訂閱完成', pg.url)
        c = [x for x in get('/api/admin/crm/contacts', ADMIN)['items'] if x['email_hint'] == 'n***@example.com' and x['sub_status'] == 'active']
        rec(c and 'retirement' in (c[0]['interests'] or ''), '中央名單：狀態 active、保存自選興趣')
        # 重複訂閱
        await pg.goto(SITE + '/passive-income/newsletter/', wait_until='load'); await pg.wait_for_timeout(2700)
        await pg.fill('#lead-newsletter input[name=email]', email.upper()); await pg.check('#lead-newsletter input[name=marketing]', force=True)
        await pg.click('#lead-newsletter button[type=submit]'); await pg.wait_for_timeout(1200)
        rec('已經在訂閱中' in await pg.text_content('#lead-newsletter .msg'), '重複訂閱：不重複建立、不重寄')
        # 偏好與退訂（用歡迎信不在：開關預設關；用簽章連結由後台產生不可行 → 用 API 端偏好連結測：從確認後的偏好不寄信，改呼叫退訂頁）
        # 開啟歡迎信開關並觸發排程，取得含退訂／偏好連結的第 0 天信
        req = urllib.request.Request(API + '/api/admin/crm/settings', data=b'{"welcome_enabled":true}', headers={**ADMIN, 'content-type': 'application/json'}, method='POST'); urllib.request.urlopen(req)
        urllib.request.urlopen(API + '/__scheduled?cron=0+*+*+*+*'); time.sleep(4)
        wm = next((x for x in outbox() if '訂閱完成' in x['subject'] and x['id'] > n0), None)
        rec(wm is not None and 'List-Unsubscribe' in wm['headers'], '第 0 天歡迎信：含一鍵退訂標頭')
        prefs = re.search(r'https?://\S+s=prefs&t=\S+', wm['text']).group(0); unsub = re.search(r'https?://\S+s=unsub&t=\S+', wm['text']).group(0)
        await pg.goto(prefs, wait_until='load'); await pg.wait_for_timeout(800)
        rec(await pg.locator('#pf input[value=retirement]').is_checked(), '偏好頁：顯示已選興趣')
        await pg.check('#pf input[value=fcn]', force=True); await pg.click('#pf button[type=submit]'); await pg.wait_for_timeout(800)
        rec('偏好已儲存' in await pg.text_content('#nl-act .nl-amsg'), '偏好頁（SIMON HC 研究週報共用頁）：修改興趣成功')
        await pg.goto(unsub, wait_until='load'); await pg.click('[data-do=unsub]'); await pg.wait_for_timeout(800)
        rec('已取消訂閱' in await pg.text_content('#nl-act .nl-amsg'), '退訂頁（共用頁）：一鍵退訂成功')
        c = [x for x in get('/api/admin/crm/contacts', ADMIN)['items'] if x['email_hint'] == 'n***@example.com']
        rec(c and c[0]['sub_status'] == 'unsubscribed', '中央名單：狀態 unsubscribed')
        await pg.goto(SITE + '/passive-income/newsletter/', wait_until='load'); await pg.wait_for_timeout(2700)
        await pg.fill('#lead-newsletter input[name=email]', email); await pg.check('#lead-newsletter input[name=marketing]', force=True)
        await pg.click('#lead-newsletter button[type=submit]'); await pg.wait_for_timeout(1200)
        rec('確認信已寄出' in await pg.text_content('#lead-newsletter .msg'), '退訂後重新訂閱：須再次確認')
        # SIMON HC 研究週報共用訂閱頁：凶宅網站導入（?from=risk-map）記錄來源品牌
        await pg.goto(SITE + '/newsletter/?from=risk-map', wait_until='load'); await pg.wait_for_timeout(2700)
        await pg.fill('#hc-hsinchu input[name=email]', f'rm-{run}@example.com'); await pg.check('#hc-hsinchu input[name=interests][value=risk-map]', force=True)
        await pg.check('#hc-hsinchu input[name=marketing]', force=True); await pg.click('#hc-hsinchu button[type=submit]'); await pg.wait_for_timeout(1500)
        rec('確認信已寄出' in await pg.text_content('#hc-hsinchu .hc-msg'), '共用訂閱頁：送出後寄確認信')
        c = [x for x in get('/api/admin/crm/contacts', ADMIN)['items'] if x['email_hint'] == 'r***@example.com']
        rec(c and c[0]['first_brand'] == 'risk-map' and 'risk-map' in (c[0]['interests'] or ''), '中央名單：來源品牌 risk-map、興趣 risk-map', str(c[:1]))
        # 新竹房產情報站首頁也有同一份訂閱表單
        await pg.goto(SITE + '/', wait_until='load')
        rec(await pg.locator('#hc-hsinchu input[name=interests][value=hsinchu]').is_checked() and not await pg.locator('#hc-hsinchu input[name=marketing]').is_checked(), '新竹房產情報站首頁：訂閱表單預選新竹房市、行銷同意未預先勾選')
        # 週報試閱頁與後台預覽（同一份範本）
        await pg.goto(SITE + '/newsletter/preview/', wait_until='load')
        body = await pg.text_content('body')
        rec(all(k in body for k in ['房地產：新竹房市與全台新聞', '融資知識：本週認識一種資金來源', '被動收入研究', '凶宅資料更新', '本週實用工具']), '週報試閱頁：五個區塊都有內容')
        pv = urllib.request.urlopen(urllib.request.Request(API + '/api/admin/crm/weekly/preview?i=risk-map', headers=ADMIN)).read().decode()
        rec(pv.index('凶宅資料更新') < pv.index('房地產：新竹房市'), '依興趣排序：勾凶宅的人，凶宅區塊排在第一段')
        # 週報寄送：確認 rm 訂閱者 → 產生「今天」這期 → 手動寄送 → 只寄給已確認者、依興趣排序、含退訂標頭；再寄一次不重寄
        rm_confirm = sorted([x for x in outbox() if '請確認訂閱 SIMON HC 研究週報' in x['subject'] and x['id'] > n0], key=lambda x: x['id'])[-1]
        urllib.request.urlopen(re.search(r'https?://\S+/api/crm/confirm\?token=\S+', rm_confirm['text']).group(0).replace('localhost:8787', 'localhost:8787'))
        import subprocess, shutil, datetime as _dt
        subprocess.run(['python3', str(ROOT / 'scripts/newsletter/build_issue.py'), (_dt.datetime.utcnow() + _dt.timedelta(hours=8)).date().isoformat()], check=True, capture_output=True)
        shutil.copy(ROOT / 'public/data/hc-weekly-latest.json', '/home/claude/build/dist/data/hc-weekly-latest.json')
        def adm(path, body): return json.loads(urllib.request.urlopen(urllib.request.Request(API + path, data=json.dumps(body).encode(), headers={**ADMIN, 'content-type': 'application/json'}, method='POST')).read())
        adm('/api/admin/crm/settings', {'weekly_auto': True})
        n1 = max(x['id'] for x in outbox()); r1 = adm('/api/admin/crm/weekly/send-now', {})
        sent = [x for x in outbox() if x['id'] > n1 and x['subject'].startswith('SIMON HC 研究週報｜')]
        rec(r1.get('ok') and len(sent) >= 1 and all('List-Unsubscribe' in x['headers'] for x in sent), f'週報手動寄送：寄給已確認訂閱者 {len(sent)} 封、含一鍵退訂', str(r1))
        rec(any(x['text'].index('凶宅資料更新') < x['text'].index('房地產：新竹房市') for x in sent), '週報內容依訂閱者興趣排序（凶宅優先）')
        r2 = adm('/api/admin/crm/weekly/send-now', {}); rec(r2.get('sent') == 0, '同一期重跑不重寄', str(r2))
        adm('/api/admin/crm/settings', {'weekly_auto': False})
        subprocess.run(['python3', str(ROOT / 'scripts/newsletter/build_issue.py')], check=True, capture_output=True)  # 還原成下一個週六
        shutil.copy(ROOT / 'public/data/hc-weekly-latest.json', '/home/claude/build/dist/data/hc-weekly-latest.json')
        # 諮詢
        await pg.goto(SITE + '/passive-income/contact/', wait_until='load'); await pg.wait_for_timeout(3200)
        await pg.fill('#cf input[name=email]', f'cs-{run}@example.com'); await pg.fill('#cf textarea', '新竹老公寓空著，想比較整修出租與出售')
        await pg.check('#cf input[name=consent]', force=True); await pg.click('#cf button[type=submit]'); await pg.wait_for_timeout(1200)
        rec('已收到你的需求' in await pg.text_content('#cf .msg'), '諮詢需求送出並保存')
        # 研究頁導流
        await pg.goto(SITE + '/passive-income/whole-unit-rental/', wait_until='load')
        rt = await pg.locator('.pi-routes a').all_text_contents()
        rec(any('新竹租金行情' in x for x in rt) and not any('勝算' in x for x in rt), '住宅出租研究頁導向新竹租金行情（不含勝算研究室）', str(rt))
        await pg.goto(SITE + '/passive-income/stock-lending/', wait_until='load')
        rt = await pg.locator('.pi-routes a').all_text_contents()
        rec(any('融資知識研究所' in x for x in rt), '股票出借研究頁導向融資知識研究所', str(rt))
        # 行銷儀表板（需登入）
        await pg.goto(SITE + '/passive-income/admin/marketing/', wait_until='load')
        await pg.fill('#lg input[name=tok]', VARS['ADMIN_TOKEN']); await pg.click('#lg button[type=submit]'); await pg.wait_for_timeout(1500)
        kpi = await pg.text_content('#kpi')
        rec('有效確認訂閱' in kpi and '尚未取得數據' in kpi and not await pg.locator('#dash').is_hidden(), '行銷儀表板：登入後顯示實際數據，未接入欄位標示尚未取得')
        robots = await pg.get_attribute('meta[name=robots]', 'content')
        rec(robots and 'noindex' in robots, '行銷儀表板 noindex')
        # 匿名事件：一般瀏覽器（非 headless UA）造訪研究頁，記錄 research_view 與來源類別
        before = sum(x['n'] for x in get('/api/admin/crm/stats?since=2000-01-01', ADMIN)['events'] if x['event'] == 'research_view' and x['source'] == 'facebook')
        ctx = await b.new_context(user_agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')
        p2 = await ctx.new_page(); await p2.goto(SITE + '/passive-income/stock-lending/?utm_source=facebook', wait_until='networkidle'); await p2.wait_for_timeout(800)
        after = sum(x['n'] for x in get('/api/admin/crm/stats?since=2000-01-01', ADMIN)['events'] if x['event'] == 'research_view' and x['source'] == 'facebook')
        rec(after == before + 1, '分析事件：研究頁瀏覽記錄為 research_view／facebook（不含個資）', f'{before}→{after}')
        await b.close()
    urllib.request.urlopen(urllib.request.Request(API + '/api/admin/crm/settings', data=b'{"welcome_enabled":false}', headers={**ADMIN, 'content-type': 'application/json'}, method='POST'))
    out = ROOT / 'docs/passive-income/v12'; out.mkdir(parents=True, exist_ok=True)
    json.dump(dict(run_at=time.strftime('%Y-%m-%d %H:%M'), passed=sum(r['ok'] for r in R), total=len(R), results=R), open(out / 'TEST_REPORT_E2E.json', 'w'), ensure_ascii=False, indent=1)
    print(f"V12 E2E：{sum(r['ok'] for r in R)}/{len(R)}")
asyncio.run(main())
