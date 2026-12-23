// 開通碼與學員到期流程（需先 npm run dev；dev：ADMIN_EMAILS=admin@example.com、ADMIN_TOKEN=dev-admin-token）
const B = process.env.BASE || 'http://localhost:8799', T = { authorization: 'Bearer dev-admin-token', 'content-type': 'application/json' };
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const jar = () => { let c = ''; return async (p, body, h = {}) => {
  const r = await fetch(B + p, { method: body === undefined ? 'GET' : 'POST', headers: { origin: B, 'content-type': 'application/json', cookie: c, ...h }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const sc = r.headers.get('set-cookie'); if (sc) c = sc.split(';')[0];
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j };
}; };
const tok = (p, body) => fetch(B + p, { method: body ? 'POST' : 'GET', headers: T, body: body && JSON.stringify(body) }).then((r) => r.json());
const DAY = 864e5, near = (a, b) => Math.abs(a - b) < 120e3;

const g = await tok('/api/admin/codes', { batch: 'E2E 測試班', count: 4, days: 365, valid_days: 90 });
ok(g.ok && g.codes.length === 4 && g.codes.every((c) => /^HL-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(c)), '產生 4 組開通碼');
const [c1, c2, c3, c4] = g.codes;

// 沒有開通碼不能註冊
const u = jar(), email = `s${Date.now()}@example.com`;
let r = await u('/api/register', { email, password: 'password123', agree: true }); ok(r.s === 400, '沒有開通碼不能註冊');
r = await u('/api/register', { email, password: 'password123', agree: true, code: 'HL-AAAA-AAAA' }); ok(r.s === 400 && /找不到/.test(r.j.error), '錯誤開通碼被拒');
r = await u('/api/register', { email, password: 'password123', agree: true, code: c1.toLowerCase().replace(/-/g, ' ') });
ok(r.s === 200 && r.j.user.active && near(r.j.user.expires, Date.now() + 365 * DAY), '開通碼註冊成功（大小寫、空白都可以），開通 365 天');
r = await jar()('/api/register', { email: `x${Date.now()}@example.com`, password: 'password123', agree: true, code: c1 }); ok(r.s === 400 && /已經被使用/.test(r.j.error), '同一組碼不能用第二次');

// 同時搶同一組碼，只有一人成功
const rs = await Promise.all([0, 1, 2].map((i) => jar()('/api/register', { email: `race${i}${Date.now()}@example.com`, password: 'password123', agree: true, code: c2 })));
ok(rs.filter((x) => x.s === 200).length === 1, '同時使用同一組碼，只有一人成功');

// 作廢
r = await tok('/api/admin/codes/revoke', { codes: [c3, c1] }); ok(r.changed === 1, '作廢未使用的碼（已使用的不能作廢）');
r = await jar()('/api/register', { email: `y${Date.now()}@example.com`, password: 'password123', agree: true, code: c3 }); ok(/作廢/.test(r.j.error), '作廢的碼不能用');

// 續用：已登入的人輸入新碼，天數累加
const before = (await u('/api/me')).j.user.expires;
r = await u('/api/redeem', { code: c4 }); ok(r.s === 200 && near(r.j.user.expires, before + 365 * DAY), '輸入新開通碼，天數往後累加');

// 後台
const a = jar(); r = await a('/api/register', { email: 'admin@example.com', password: 'adminpass123', agree: true });
if (r.s === 409) r = await a('/api/login', { email: 'admin@example.com', password: 'adminpass123' });
ok(r.s === 200, '管理員不需開通碼即可註冊／登入');
r = await u('/api/admin/users'); ok(r.s === 403, '一般學員不能讀後台');
r = await tok('/api/admin/users?status=active&q=' + encodeURIComponent(email)); const row = r.users[0];
const masked = (c) => 'HL-••••-' + c.slice(-4); // 新開通碼只存雜湊，後台只顯示末四碼
ok(row && row.code === masked(c4) && row.batch === 'E2E 測試班' && r.counts.active >= 1, '後台列出使用中的學員與開通碼（末四碼）、批次');
r = await tok('/api/admin/codes?batch=' + encodeURIComponent('E2E 測試班'));
ok(r.codes.length === 4 && r.codes.find((c) => c.code === masked(c4)).email === email && r.batches.some((b) => b.batch === 'E2E 測試班'), '開通碼清單顯示誰用了哪組碼（末四碼）');
r = await tok('/api/admin/codes?state=unused&batch=' + encodeURIComponent('E2E 測試班')); ok(r.codes.length === 0, '依狀態篩選開通碼');

// 到期：減天數 → 已到期 → 鎖住；加天數 → 恢復
const left = Math.ceil(((await u('/api/me')).j.user.expires - Date.now()) / DAY);
await tok('/api/admin/members', { ids: [row.id], action: 'extend', days: -(left + 1) });
r = await u('/api/me'); ok(!r.j.user.active && r.j.user.plan === 'free', '期限一到，帳號變成已到期');
r = await tok('/api/admin/users?status=expired&q=' + encodeURIComponent(email)); ok(r.users.length === 1, '後台「已到期」篩選得到');
await tok('/api/admin/members', { ids: [row.id], action: 'extend', days: 20 });
r = await tok('/api/admin/users?status=expiring&q=' + encodeURIComponent(email)); ok(r.users.length === 1, '剩 20 天出現在「30 天內到期」');
r = await u('/api/me'); ok(r.j.user.active && near(r.j.user.expires, Date.now() + 20 * DAY), '加天數從今天起算（已到期的人）');

// 停用
await tok('/api/admin/members', { ids: [row.id], action: 'disable' });
r = await u('/api/me'); ok(r.j.user === null, '停用後立即登出');
r = await u('/api/login', { email, password: 'password123' }); ok(r.s === 403, '停用帳號無法登入');
await tok('/api/admin/members', { ids: [row.id], action: 'enable' });
r = await u('/api/login', { email, password: 'password123' }); ok(r.s === 200, '恢復後可登入');
r = await tok('/api/admin/codes', { batch: '', count: 1 }); ok(!r.ok, '沒有批次名稱不能產生');
