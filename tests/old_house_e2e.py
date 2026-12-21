# 正式站模式端對端：simonhc 靜態頁（:8811）→ 中央名單服務（本機 :8787）→ 後台登入讀取與更新
import asyncio, json
from playwright.async_api import async_playwright
tok = [l.split('=',1)[1] for l in open('finance-lab/worker/.dev.vars').read().split('\n') if l.startswith('ADMIN_TOKEN=')][0]
R=[]
def ok(n,c,i=''): R.append(bool(c)); print('PASS' if c else 'FAIL', n, i)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*/**', lambda r: r.abort())
        reqs=[]; pg.on('request', lambda r: '8787' in r.url and reqs.append((r.url, r.post_data or '')))
        await pg.goto('http://localhost:8811/old-house/interest/?utm_source=facebook&utm_campaign=live&test=1'); await pg.wait_for_timeout(600)
        ok('靜態頁載入並進入 API 模式', await pg.evaluate('Store.mode')=='api')
        await pg.select_option('#w_county','新竹縣'); await pg.select_option('#w_town','竹北市'); await pg.select_option('#w_htype','透天'); await pg.select_option('#w_age','30–39 年'); await pg.fill('#w_address','光明六路')
        await pg.click('#wnext'); await pg.check('input[value="政府老宅延壽補助"]'); await pg.check('input[value="外牆修繕"]'); await pg.click('#wnext')
        await pg.fill('#w_name','整合測試'); await pg.fill('#w_phone','0911222333'); await pg.fill('#w_email','live-e2e@example.com'); await pg.check('#w_cs'); await pg.check('#w_cm')
        await pg.wait_for_timeout(3000); await pg.click('#wnext'); await pg.wait_for_timeout(1500)
        t=await pg.inner_text('#wiz'); ok('送出成功、伺服器案件編號', 'SH-' in t, t[:80].replace('\n',' '))
        ok('提示確認訂閱信', '確認連結' in t or '聯繫' in t)
        ev=[x for x in reqs if 'renewal/event' in x[0]]; ok('轉換事件送往中央服務（測試模式不送）', len(ev)==0)
        leadreq=[x for x in reqs if 'renewal/lead' in x[0]]; ok('表單送出到 /api/renewal/lead', len(leadreq)==1)
        # admin
        await pg.goto('http://localhost:8811/old-house/admin/'); await pg.wait_for_timeout(500)
        ok('後台需要登入', await pg.is_visible('#lg_pw'))
        await pg.fill('#lg_pw','wrong-password-1234567890'); await pg.click('#lgF button'); await pg.wait_for_timeout(800)
        ok('錯誤密碼被拒', '密碼錯誤' in await pg.inner_text('#adm'))
        await pg.fill('#lg_pw',tok); await pg.click('#lgF button'); await pg.wait_for_timeout(1000)
        await pg.check('#incTest'); await pg.wait_for_timeout(200)
        await pg.click('[data-tab=list]'); await pg.wait_for_timeout(200); t=await pg.inner_text('#atab')
        ok('後台列出名單（已解密）', '整合測試' in t and '新竹縣' in t)
        await pg.locator('.leadrow').first.click(); await pg.wait_for_timeout(200)
        d=await pg.inner_text('#drawer'); ok('明細含地址、同意紀錄', '光明六路' in d and '已同意' in d)
        await pg.select_option('#d_status','初步評估'); await pg.select_option('#d_pri','3'); await pg.fill('#d_note','安排看屋'); await pg.click('#d_save'); await pg.wait_for_timeout(800)
        await pg.click('#reload'); await pg.wait_for_timeout(800); await pg.click('[data-tab=list]'); await pg.check('#incTest') if not await pg.is_checked('#incTest') else None
        await pg.wait_for_timeout(300); t=await pg.inner_text('#atab'); ok('更新寫回資料庫', '初步評估' in t and '★★★' in t)
        await pg.click('[data-tab=notify]'); t=await pg.inner_text('#atab'); ok('通知紀錄來自伺服器', '後台新名單提示' in t)
        await pg.click('[data-tab=dash]'); await pg.wait_for_timeout(200); t=await pg.inner_text('#atab'); ok('儀表板', '名單總數' in t)
        await pg.click('#logout'); ok('登出', await pg.is_visible('#lg_pw'))
        ok('無 JS 錯誤', not errs, str(errs[:2]))
        await b.close()
    print(sum(R),'/',len(R))
asyncio.run(main())
