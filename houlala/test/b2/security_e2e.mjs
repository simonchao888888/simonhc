// B2 A09：開通碼雜湊存放、舊明碼相容、帳號刪除、越權存取（需先 npm run dev；本機 D1）
import { execSync } from 'node:child_process';
const B = process.env.BASE || 'http://localhost:8799', PERSIST = process.env.PERSIST || '';
const T = { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const jar = () => { let c = ''; return async (p, body, h = {}) => { const r = await fetch(B + p, { method: body === undefined ? 'GET' : 'POST', headers: { origin: B, 'content-type': 'application/json', cookie: c, ...h }, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (sc) c = sc.split(';')[0]; const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; }; };
const tok = (p, body) => fetch(B + p, { method: body ? 'POST' : 'GET', headers: T, body: body && JSON.stringify(body) }).then((r) => r.json());
const sql = (q) => execSync(`npx wrangler d1 execute houlala-dev --env dev --local ${PERSIST ? '--persist-to ' + PERSIST : ''} --json --command "${q}"`, { cwd: new URL('../..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
// 1) 新開通碼只存雜湊
const g = await tok('/api/admin/codes', { batch: 'B2 安全測試', count: 2, days: 30 });
ok(g.ok && g.codes.length === 2 && /只會顯示這一次/.test(g.note), '產生開通碼，回應提醒只顯示一次');
const rows = JSON.parse(sql("SELECT code, hint FROM codes WHERE batch = 'B2 安全測試'"))[0].results;
ok(rows.length === 2 && rows.every((r) => r.code.startsWith('h1:') && !rows.some((x) => g.codes.includes(x.code))), '資料庫裡只有雜湊（h1:），沒有明碼');
const list = await tok('/api/admin/codes?batch=' + encodeURIComponent('B2 安全測試'));
ok(list.codes.every((c) => /^HL-••••-[2-9A-Z]{4}$/.test(c.code) && c.hashed), '後台列表只顯示末四碼');
// 2) 用雜湊碼註冊、重複核銷被拒
const u = jar(), email = `sec${Date.now()}@example.com`;
let r = await u('/api/register', { email, password: 'password123', agree: true, code: g.codes[0] }); ok(r.s === 200 && r.j.user.active, '雜湊開通碼可以註冊開通');
r = await jar()('/api/register', { email: `sec2${Date.now()}@example.com`, password: 'password123', agree: true, code: g.codes[0] }); ok(r.s === 400 && /已經被使用/.test(r.j.error), '同一組碼不能重複核銷');
// 3) 舊的明碼開通碼仍可使用（不改既有資料）
const legacy = 'HL-LGCY-' + String(Date.now()).slice(-4).replace(/[01]/g, '7').padStart(4, '7').slice(0, 4).replace(/\d/g, (d) => 'ABCDEFGHJK'[d]);
sql(`INSERT INTO codes (code, batch, days, created_at) VALUES ('${legacy}', 'B2 舊碼', 30, ${Date.now()})`);
r = await jar()('/api/register', { email: `old${Date.now()}@example.com`, password: 'password123', agree: true, code: legacy }); ok(r.s === 200 && r.j.user.active, `舊的明碼開通碼仍可註冊（${legacy}）`);
// 4) 越權：一般會員不能讀後台、只看得到自己的訂單
r = await u('/api/admin/members'); ok(r.s === 403 || r.s === 401, '一般會員不能讀後台會員資料');
r = await jar()('/api/orders'); ok(r.s === 401, '未登入不能讀訂單');
// 5) 刪除帳號
r = await u('/api/account/delete', { confirm: '刪除' }); ok(r.s === 400, '沒輸入「刪除帳號」不會刪');
r = await u('/api/account/delete', { confirm: '刪除帳號', password: 'wrongpass1' }); ok(r.s === 401, '密碼錯誤不會刪');
r = await u('/api/account/delete', { confirm: '刪除帳號', password: 'password123' }); ok(r.s === 200, '刪除帳號成功');
r = await u('/api/me'); ok(r.j.user === null, '刪除後已登出');
r = await jar()('/api/login', { email, password: 'password123' }); ok(r.s === 401, '刪除後無法再登入');
const left = JSON.parse(sql(`SELECT COUNT(*) AS n FROM users WHERE email = '${email}'`))[0].results[0].n; ok(left === 0, '資料庫已沒有這個帳號');
// 6) 後台用內部 key 作廢雜湊開通碼
const l2 = await tok('/api/admin/codes?batch=' + encodeURIComponent('B2 安全測試') + '&state=unused');
const rv = await tok('/api/admin/codes/revoke', { keys: l2.codes.map((c) => c.key) }); ok(rv.changed === 1, '後台可以作廢未使用的雜湊開通碼');
const rr = await jar()('/api/register', { email: `rv${Date.now()}@example.com`, password: 'password123', agree: true, code: g.codes[1] }); ok(rr.s === 400 && /作廢/.test(rr.j.error), '作廢後的雜湊開通碼不能用');
