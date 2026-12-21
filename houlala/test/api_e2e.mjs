// 本機 e2e：需先跑 npm run dev（http://localhost:8799）
import { checkMac, STAGE } from '../src/ecpay.js';
const B = process.env.BASE || 'http://localhost:8799';
const O = { origin: B, 'content-type': 'application/json' };
let cookie = '';
const call = async (p, body, h = {}) => {
  const r = await fetch(B + p, { method: body === undefined ? 'GET' : 'POST', headers: { ...O, cookie, ...h }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), redirect: 'manual' });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { s: r.status, j, loc: r.headers.get('location') };
};
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const email = `t${Date.now()}@example.com`;
const CODE = (await fetch(B + '/api/admin/codes', { method: 'POST', headers: { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' }, body: JSON.stringify({ batch: 'api-e2e', count: 1 }) }).then((x) => x.json())).codes[0];
let r = await call('/api/register', { email, password: 'short', agree: true }); ok(r.s === 400, '密碼太短被拒');
r = await call('/api/register', { email, password: 'password123' }); ok(r.s === 400, '未同意條款被拒');
r = await call('/api/register', { email, password: 'password123', agree: true, code: CODE }, { origin: 'https://evil.example' }); ok(r.s === 403, '外站來源被拒');
r = await call('/api/register', { email, password: 'password123', agree: true, code: CODE }); ok(r.s === 200 && r.j.user.active, '用開通碼註冊成功');
r = await call('/api/register', { email, password: 'password123', agree: true, code: CODE }); ok(r.s === 409, '重複註冊被拒');
r = await call('/api/me'); ok(r.j.user?.email === email, '/api/me 已登入');
await call('/api/logout', {}); r = await call('/api/me'); ok(r.j.user === null, '登出');
r = await call('/api/login', { email, password: 'wrongpass1' }); ok(r.s === 401, '錯誤密碼被拒');
r = await call('/api/login', { email, password: 'password123' }); ok(r.s === 200, '登入成功'); const E0 = r.j.user.pro_until;
r = await call('/api/pay/checkout', {}); ok(r.s === 200 && r.j.action.includes('payment-stage') && r.j.params.TotalAmount === '888', '建立綠界測試訂單');
const p = r.j.params; ok(p.CheckMacValue === await checkMac(p, STAGE.HashKey, STAGE.HashIV), '結帳參數 CheckMacValue 正確');
// 模擬綠界背景通知
const notify = async (extra) => { const n = { MerchantID: STAGE.MerchantID, MerchantTradeNo: p.MerchantTradeNo, RtnCode: '1', RtnMsg: '交易成功', TradeNo: '2312120000001', TradeAmt: '888', PaymentDate: '2026/12/16 12:00:00', PaymentType: 'Credit_CreditCard', PaymentTypeChargeFee: '10', TradeDate: '2026/12/16 11:59:00', SimulatePaid: '0', CustomField1: p.CustomField1, CustomField2: '', CustomField3: '', CustomField4: '', StoreID: '', ...extra }; n.CheckMacValue = await checkMac(n, STAGE.HashKey, STAGE.HashIV); return fetch(B + '/api/pay/notify', { method: 'POST', body: new URLSearchParams(n) }).then(async (x) => [x.status, await x.text()]); };
let [st, tx] = await fetch(B + '/api/pay/notify', { method: 'POST', body: new URLSearchParams({ MerchantTradeNo: p.MerchantTradeNo, RtnCode: '1', TradeAmt: '888', CheckMacValue: 'BAD' }) }).then(async (x) => [x.status, await x.text()]);
ok(st === 400 && tx.startsWith('0|'), '假造通知（驗證碼錯）被拒');
[st, tx] = await notify({ TradeAmt: '5' }); r = await call('/api/me'); ok(r.j.user.pro_until === E0, '金額不符不加天數');
[st, tx] = await notify(); ok(tx === '1|OK', '正確通知回 1|OK');
r = await call('/api/me'); const until1 = r.j.user.pro_until; ok(Math.abs(until1 - E0 - 365 * 864e5) < 6e4, '續約付款後再延長一年');
await notify(); r = await call('/api/me'); ok(r.j.user.pro_until === until1, '重複通知不重複加天數');
r = await call('/api/orders'); ok(r.j.orders[0].status === 'paid', '訂單紀錄為已付款');
r = await call('/api/admin/grant', { email, days: 30 }); ok(r.s === 401 || r.s === 403, '沒有管理密碼不能開通');
r = await call('/api/admin/grant', { email, days: 30 }, { authorization: 'Bearer dev-admin-token' }); ok(r.s === 200 && r.j.pro_until > until1, '管理員手動加天數');
r = await call('/api/password', { old: 'password123', password: 'newpassword9' }); ok(r.s === 200, '變更密碼');
await call('/api/logout', {}); r = await call('/api/login', { email, password: 'newpassword9' }); ok(r.s === 200, '新密碼可登入');
