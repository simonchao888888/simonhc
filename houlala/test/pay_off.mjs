// 付費方案未開放（ECPAY_MODE=off）時的檢查：npx wrangler dev --env dev --local --port 8798 --var ECPAY_MODE:off
import { checkMac, STAGE } from '../src/ecpay.js';
const B = process.env.BASE || 'http://localhost:8798', H = { origin: B, 'content-type': 'application/json' };
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
ok((await (await fetch(B + '/api/config')).json()).payMode === 'unavailable', '設定回報付費未開放');
const email = `off${Date.now()}@example.com`;
const CODE = (await fetch(B + '/api/admin/codes', { method: 'POST', headers: { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' }, body: JSON.stringify({ batch: 'pay-off', count: 1 }) }).then((x) => x.json())).codes[0];
let r = await fetch(B + '/api/register', { method: 'POST', headers: H, body: JSON.stringify({ email, password: 'password123', agree: true, code: CODE }) });
const cookie = r.headers.get('set-cookie').split(';')[0]; ok(r.status === 200, '開通碼註冊正常');
r = await fetch(B + '/api/pay/checkout', { method: 'POST', headers: { ...H, cookie }, body: '{}' }); ok(r.status === 503, '不能建立訂單');
const n = { MerchantID: STAGE.MerchantID, MerchantTradeNo: 'HLx', RtnCode: '1', TradeAmt: '888' }; n.CheckMacValue = await checkMac(n, STAGE.HashKey, STAGE.HashIV);
r = await fetch(B + '/api/pay/notify', { method: 'POST', body: new URLSearchParams(n) }); ok(r.status === 400, '用公開測試金鑰簽的付款通知被拒');
const e1 = r; r = await (await fetch(B + '/api/me', { headers: { cookie } })).json(); ok(Math.abs(r.user.expires - Date.now() - 365 * 864e5) < 12e4, '天數沒有被付款通知改變');
