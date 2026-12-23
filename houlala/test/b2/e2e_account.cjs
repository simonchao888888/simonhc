// B2 會員中心：開通碼註冊 → 會員中心顯示期限與本機用量 → 刪除帳號（需 npm run dev，dev ADMIN_TOKEN）
const { chromium } = require('playwright');
const B = process.env.BASE || 'http://localhost:8799';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const g = await (await fetch(B + '/api/admin/codes', { method: 'POST', headers: { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' }, body: JSON.stringify({ batch: 'B2 UI', count: 1, days: 365 }) })).json();
  const b = await chromium.launch(); const errs = [];
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => errs.push(e.message));
    const email = `ui${w}${Date.now()}@example.com`;
    const code = w === 390 ? g.codes[0] : (await (await fetch(B + '/api/admin/codes', { method: 'POST', headers: { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' }, body: JSON.stringify({ batch: 'B2 UI', count: 1, days: 365 }) })).json()).codes[0];
    await p.goto(B + '/account/');
    const r = await p.evaluate(async ([email, code]) => { await HL.ready; return HL.api('/api/register', { email, password: 'password123', agree: true, code }); }, [email, code]);
    ok(r.user && r.user.active, `${w}px 用開通碼註冊`);
    await p.reload(); await p.waitForFunction(() => document.querySelector('#localUse') && !/計算中/.test(document.querySelector('#localUse').textContent));
    ok(/\d{4}/.test(await p.textContent('#stBox')), `${w}px 會員中心顯示到期日：${(await p.textContent('#stBox')).trim().slice(0, 40)}`);
    ok(/個專案/.test(await p.textContent('#localUse')), `${w}px 顯示本機用量：${await p.textContent('#localUse')}`);
    await p.screenshot({ path: `/home/user/simonhc/docs/houlala-b2/shots/after/account-${w}.png`, fullPage: true });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}px 沒有水平捲動`);
    await p.fill('#delConfirm', '刪除'); await p.click('#delForm button'); ok(/請輸入/.test(await p.textContent('#delMsg')), `${w}px 確認字錯誤會擋下`);
    await p.fill('#delPw', 'password123'); await p.fill('#delConfirm', '刪除帳號');
    p.on('dialog', (d) => d.accept());
    await Promise.all([p.waitForURL((u) => !u.pathname.includes('/account'), { timeout: 10000 }), p.click('#delForm button')]);
    const me = await (await p.request.get(B + '/api/me')).json(); ok(me.user === null, `${w}px 刪除帳號後已登出`);
    await p.close();
  }
  ok(!errs.length, '沒有頁面錯誤 ' + JSON.stringify(errs)); await b.close();
})();
