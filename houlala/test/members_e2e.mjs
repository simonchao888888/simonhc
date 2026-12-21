// 會員審核流程（需先 npm run dev，dev 環境：ADMIN_EMAILS=admin@example.com、DEV_MAIL_LOG=1、ADMIN_TOKEN=dev-admin-token）
const B = process.env.BASE || 'http://localhost:8799', T = { authorization: 'Bearer dev-admin-token' };
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const jar = () => { let c = ''; return async (p, body, h = {}) => {
  const r = await fetch(B + p, { method: body === undefined ? 'GET' : 'POST', headers: { origin: B, 'content-type': 'application/json', cookie: c, ...h }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const sc = r.headers.get('set-cookie'); if (sc) c = sc.split(';')[0];
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, loc: r.headers.get('location') };
}; };
const lastMail = async () => (await (await fetch(B + '/api/admin/dev-mail', { headers: T })).json()).mail;
await fetch(B + '/api/admin/settings', { method: 'POST', headers: { ...T, 'content-type': 'application/json' }, body: JSON.stringify({ approval_required: true }) });

// 一般會員：註冊 → 待審核、寄確認信
const u = jar(), email = `m${Date.now()}@example.com`;
let r = await u('/api/register', { email, password: 'password123', agree: true });
ok(r.s === 200 && r.j.user.status === 'pending' && !r.j.user.email_verified, '新註冊為待審核、Email 未確認');
let m = await lastMail(); ok(m && m.to === email && /確認/.test(m.subject) && m.button?.url.includes('/api/verify?t='), '寄出確認信');
r = await u('/api/verify?t=bad'); ok(r.s === 303 && r.loc.includes('verify=invalid'), '錯誤連結被拒');
const vurl = new URL(m.button.url); r = await u(vurl.pathname + vurl.search); ok(r.s === 303 && r.loc.includes('verify=ok'), '點確認連結成功');
r = await u('/api/me'); ok(r.j.user.email_verified && r.j.user.status === 'pending' && !r.j.user.is_admin, 'Email 已確認、仍待審核、不是管理員');
m = await lastMail(); ok(m && m.to.includes('admin@example.com') && /待審核/.test(m.subject), '通知管理員有新會員待審核');
r = await u(vurl.pathname + vurl.search); ok(r.loc.includes('verify=invalid'), '確認連結只能用一次');

// 非管理員不能進後台
r = await u('/api/admin/users'); ok(r.s === 403, '一般會員不能讀後台');
r = await u('/api/admin/review', { ids: [1], action: 'approve' }); ok(r.s === 403, '一般會員不能審核');

// 管理員：密碼註冊但未確認信箱 → 不算管理員；確認後才是
const a = jar(), aemail = 'admin@example.com';
r = await a('/api/register', { email: aemail, password: 'adminpass123', agree: true });
if (r.s === 409) r = await a('/api/login', { email: aemail, password: 'adminpass123' });
ok(r.s === 200, '管理員帳號登入');
let me = (await a('/api/me')).j.user;
if (!me.email_verified) { ok(!me.is_admin, '管理員信箱未確認前沒有權限'); const am = await lastMail(); const au = new URL(am.button.url); await a(au.pathname + au.search); me = (await a('/api/me')).j.user; }
ok(me.is_admin && me.status === 'approved', '管理員確認信箱後取得權限、自動開通');

// 後台列表、篩選、外站來源
r = await a('/api/admin/users?status=pending&q=' + encodeURIComponent(email)); const row = r.j.users?.[0];
ok(r.s === 200 && row?.email === email && row.email_verified && r.j.counts.pending >= 1, '後台可依狀態與 Email 篩選');
r = await a('/api/admin/users?status=pending&via=google&q=' + encodeURIComponent(email)); ok(r.j.users.length === 0, '依註冊方式篩選');
r = await a('/api/admin/review', { ids: [row.id], action: 'approve' }, { origin: 'https://evil.example' }); ok(r.s === 403, '外站送出的審核被拒');

// 同意 → 寄開通信 → 會員變已開通
r = await a('/api/admin/review', { ids: [row.id], action: 'approve' }); ok(r.j.changed === 1 && r.j.mailed === 1, '同意會員');
m = await lastMail(); ok(m.to === email && /開通/.test(m.subject), '寄出開通通知信');
r = await u('/api/me'); ok(r.j.user.status === 'approved', '會員變成已開通');

// 停用 → 立即登出、無法登入；恢復後可登入
await a('/api/admin/review', { ids: [row.id], action: 'disable' });
r = await u('/api/me'); ok(r.j.user === null, '停用後立即登出');
r = await u('/api/login', { email, password: 'password123' }); ok(r.s === 403, '停用帳號無法登入');
r = await a('/api/admin/review', { ids: [me ? (await a('/api/admin/users?status=approved&q=admin%40example.com')).j.users[0].id : 0], action: 'disable' }); ok(r.j.changed === 0, '不能停用自己');
await a('/api/admin/review', { ids: [row.id], action: 'enable' });
r = await u('/api/login', { email, password: 'password123' }); ok(r.s === 200, '恢復後可登入');

// 拒絕（可選擇不寄信）
const u2 = jar(), e2 = `r${Date.now()}@example.com`; r = await u2('/api/register', { email: e2, password: 'password123', agree: true });
const id2 = (await a('/api/admin/users?status=pending&q=' + encodeURIComponent(e2))).j.users[0].id;
r = await a('/api/admin/review', { ids: [id2], action: 'reject', notify: false }); ok(r.j.changed === 1 && r.j.mailed === 0, '拒絕且不寄信');
r = await u2('/api/me'); ok(r.j.user.status === 'rejected', '會員狀態為未通過');

// 關閉審核 → 新會員自動開通
r = await a('/api/admin/settings', { approval_required: false }); ok(r.j.approval_required === false, '後台關閉審核');
const u3 = jar(); r = await u3('/api/register', { email: `n${Date.now()}@example.com`, password: 'password123', agree: true }); ok(r.j.user.status === 'approved', '關閉審核時新會員自動開通');
r = await a('/api/admin/settings', { approval_required: true }); ok(r.j.approval_required === true && r.j.mail_ready === false, '恢復審核；未設定寄信金鑰時顯示未啟用');
r = await (await fetch(B + '/api/admin/stats', { headers: T })).json(); ok(r.ok && 'pending' in r, '管理密碼仍可讀統計');
