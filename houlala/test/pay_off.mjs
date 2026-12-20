// 付費方案未開放（ECPAY_MODE=off）時的檢查：npx wrangler dev --env dev --local --port 8798 --var ECPAY_MODE:off
import { checkMac, STAGE } from '../src/ecpay.js';
const B = process.env.BASE || 'http://localhost:8798', H = { origin: B, 'content-type': 'application/json' };
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
ok((await (await fetch(B + '/api/config')).json()).payMode === 'unavailable', '設定回報付費未開放');
const email = `off${Date.now()}@example.com`;
let r = await fetch(B + '/api/register', { method: 'POST', headers: H, body: JSON.stringify({ email, password: 'password123', agree: true }) });
const cookie = r.headers.get('set-cookie').split(';')[0]; ok(r.status === 200, '免費註冊正常');
r = await fetch(B + '/api/pay/checkout', { method: 'POST', headers: { ...H, cookie }, body: '{}' }); ok(r.status === 503, '不能建立訂單');
const n = { MerchantID: STAGE.MerchantID, MerchantTradeNo: 'HLx', RtnCode: '1', TradeAmt: '888' }; n.CheckMacValue = await checkMac(n, STAGE.HashKey, STAGE.HashIV);
r = await fetch(B + '/api/pay/notify', { method: 'POST', body: new URLSearchParams(n) }); ok(r.status === 400, '用公開測試金鑰簽的付款通知被拒');
r = await (await fetch(B + '/api/me', { headers: { cookie } })).json(); ok(r.user.plan === 'free', '仍是免費會員');
