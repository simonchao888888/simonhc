// Houlala Worker：/api/* 會員、登入、付款；其他路徑交給靜態檔（public/）
import { creds, verify, checkoutParams, ENDPOINT } from './ecpay.js';
import { setSetting, mailVerify, mailAdminNew, mailApproved, mailRejected } from './mail.js';

const DAY = 86400e3;
const SESSION_DAYS = 30;
const enc = new TextEncoder();

const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400) => json({ ok: false, error: msg }, status);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randomToken = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// ---------- 資料表（第一次請求時建立）----------
let ready = false;
async function ensureTables(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, pw_hash TEXT, pw_salt TEXT, google_sub TEXT UNIQUE,
      created_at INTEGER NOT NULL, pro_until INTEGER NOT NULL DEFAULT 0, last_login INTEGER)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS orders (trade_no TEXT PRIMARY KEY, user_id INTEGER NOT NULL, amount INTEGER NOT NULL, mode TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL, paid_at INTEGER, pay_type TEXT, ecpay_trade_no TEXT, note TEXT)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)`),
  ]);
  // 會員審核欄位（舊會員預設為已通過）
  const cols = new Set((await env.DB.prepare('PRAGMA table_info(users)').all()).results.map((c) => c.name));
  const add = [];
  if (!cols.has('status')) add.push(`ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'`);
  if (!cols.has('email_verified')) add.push('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('verify_hash')) add.push('ALTER TABLE users ADD COLUMN verify_hash TEXT');
  if (!cols.has('verify_exp')) add.push('ALTER TABLE users ADD COLUMN verify_exp INTEGER');
  if (!cols.has('reviewed_at')) add.push('ALTER TABLE users ADD COLUMN reviewed_at INTEGER');
  if (add.length) {
    await env.DB.batch(add.map((q) => env.DB.prepare(q)));
    await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE google_sub IS NOT NULL').run();
  }
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS users_status ON users(status, created_at)').run();
  ready = true;
}

// ---------- 密碼（PBKDF2-SHA256，Workers 上限 10 萬次）----------
async function hashPw(pw, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: hex(bits), salt: hex(salt) };
}
function safeEq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// ---------- 限流（Cache API 計數，不寫資料庫）----------
// edit.houlala.win 由另一個帳號的轉接 Worker 轉進來，cf-connecting-ip 會是 Cloudflare 的 Worker 固定位址；
// 只有這個位址加上 cf-worker＝houlala.win（兩者都由 Cloudflare 寫入）時，才採用轉接程式帶來的訪客 IP，避免被假冒
const WORKER_IP = '2a06:98c0:3600::103';
const viaProxy = (request) => request.headers.get('cf-connecting-ip') === WORKER_IP && request.headers.get('cf-worker') === 'houlala.win';
function clientIp(request) {
  return (viaProxy(request) && request.headers.get('x-hl-client-ip')) || request.headers.get('cf-connecting-ip') || 'local';
}
async function limited(ctx, request, key, max, ttl) {
  const ip = clientIp(request);
  const k = new Request(`https://rl.houlala.internal/${key}/${await sha256(ip)}`);
  const prev = await caches.default.match(k);
  const n = prev ? +(await prev.text()) + 1 : 1;
  ctx.waitUntil(caches.default.put(k, new Response(String(n), { headers: { 'cache-control': `max-age=${ttl}` } })));
  return n > max;
}

// ---------- Session ----------
const cookieName = (env) => (env.SITE_URL || '').startsWith('https://') ? '__Host-hl' : 'hl';
function getCookie(request, name) { const m = (request.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name.replace(/[-]/g, '\\-') + '=([^;]+)')); return m ? m[1] : null; }
function sessionCookie(env, token, maxAge) {
  const secure = (env.SITE_URL || '').startsWith('https://');
  return `${cookieName(env)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
async function newSession(env, userId) {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)').bind(await sha256(token), userId, Date.now() + SESSION_DAYS * DAY).run();
  await env.DB.prepare('UPDATE users SET last_login = ?1 WHERE id = ?2').bind(Date.now(), userId).run();
  return sessionCookie(env, token, SESSION_DAYS * 86400);
}
async function currentUser(env, request) {
  const token = getCookie(request, cookieName(env)); if (!token || token.length > 100) return null;
  const row = await env.DB.prepare("SELECT u.id, u.email, u.pro_until, u.created_at, u.status, u.email_verified, u.google_sub IS NOT NULL AS google, u.pw_hash IS NOT NULL AS has_pw, s.token_hash FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND u.status != 'disabled'")
    .bind(await sha256(token), Date.now()).first();
  return row || null;
}
// 管理員：Email 在 ADMIN_EMAILS 名單內，而且信箱已驗證（Google 登入或點過驗證信）
const adminList = (env) => String(env.ADMIN_EMAILS || '').toLowerCase().split(/[,\s]+/).filter(Boolean);
const isAdmin = (env, u) => !!(u && u.email_verified && adminList(env).includes(String(u.email).toLowerCase()));
const publicUser = (u, env) => u && { email: u.email, plan: u.pro_until > Date.now() ? 'pro' : 'free', pro_until: u.pro_until > Date.now() ? u.pro_until : null, has_password: !!u.has_pw,
  status: u.status || 'approved', email_verified: !!u.email_verified, is_admin: env ? isAdmin(env, u) : false };

// ---------- 會員審核 ----------
async function getSetting(env, k, def) { const r = await env.DB.prepare('SELECT v FROM settings WHERE k = ?1').bind(k).first(); return r ? r.v : def; }
const approvalOn = async (env) => (await getSetting(env, 'approval_required', env.APPROVAL_DEFAULT || 'on')) !== 'off';
async function startVerify(env, ctx, userId, email) {
  const token = randomToken();
  await env.DB.prepare('UPDATE users SET verify_hash = ?1, verify_exp = ?2 WHERE id = ?3').bind(await sha256(token), Date.now() + 3 * DAY, userId).run();
  ctx.waitUntil(mailVerify(env, email, `${env.SITE_URL}/api/verify?t=${token}`));
}
function notifyAdmins(env, ctx, who, on) {
  const to = adminList(env).filter((e) => e !== String(who.email).toLowerCase()); if (to.length) ctx.waitUntil(mailAdminNew(env, to, who, on));
}

// ---------- 會員資格 ----------
async function grantPro(env, userId, days) {
  const u = await env.DB.prepare('SELECT pro_until FROM users WHERE id = ?1').bind(userId).first(); if (!u) return null;
  const until = Math.max(Date.now(), u.pro_until || 0) + days * DAY;
  await env.DB.prepare('UPDATE users SET pro_until = ?1 WHERE id = ?2').bind(until, userId).run();
  return until;
}

// 同網域請求才接受（防 CSRF）；綠界回傳不走這裡
function sameOrigin(request, env) {
  const o = request.headers.get('origin'); if (!o) return false;
  const self = new URL(request.url).origin;
  return o === self || o === env.SITE_URL || o === (env.SITE_URL || '').replace('://', '://www.');
}
async function body(request) { try { return await request.json(); } catch (e) { return {}; } }
function siteOf(env, request) { return env.SITE_URL || new URL(request.url).origin; }

// ---------- 路由 ----------
async function api(request, env, ctx) {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (path === '/api/health') return json({ ok: true, proxied: viaProxy(request) });
  if (!env.DB) return err('資料庫尚未綁定', 503);
  await ensureTables(env);

  if (path === '/api/config' && method === 'GET') {
    const c = creds(env);
    return json({ ok: true, price: +env.PRO_PRICE || 888, days: +env.PRO_DAYS || 365, payMode: c ? c.mode : 'unavailable', googleClientId: env.GOOGLE_CLIENT_ID || '', contact: env.CONTACT_EMAIL || '', operator: env.OPERATOR_NAME || '' });
  }
  if (path === '/api/me' && method === 'GET') {
    const u = await currentUser(env, request);
    return json({ ok: true, user: publicUser(u, env) });
  }
  // 驗證信連結（GET，從信箱點開）
  if (path === '/api/verify' && method === 'GET') {
    const t = url.searchParams.get('t') || '';
    const back = (q) => Response.redirect(`${siteOf(env, request)}/account/?verify=${q}`, 303);
    if (!t || t.length > 100) return back('invalid');
    const v = await env.DB.prepare('SELECT id, email, status, email_verified FROM users WHERE verify_hash = ?1 AND verify_exp > ?2').bind(await sha256(t), Date.now()).first();
    if (!v) return back('invalid');
    await env.DB.prepare('UPDATE users SET email_verified = 1, verify_hash = NULL, verify_exp = NULL WHERE id = ?1').bind(v.id).run();
    if (!v.email_verified) notifyAdmins(env, ctx, { email: v.email, google: false }, v.status === 'pending');
    return back('ok');
  }

  // 綠界背景通知（伺服器對伺服器）
  if (path === '/api/pay/notify' && method === 'POST') return payNotify(request, env, false);
  if (path === '/api/pay/return' && method === 'POST') return payNotify(request, env, true);

  const bearer = path.startsWith('/api/admin/') && (request.headers.get('authorization') || '').startsWith('Bearer ');
  if (method !== 'POST' && path !== '/api/orders' && !path.startsWith('/api/admin/')) return err('不支援的方法', 405);
  if (method === 'POST' && !bearer && !sameOrigin(request, env)) return err('來源不符', 403);

  if (path === '/api/register') {
    if (await limited(ctx, request, 'reg', 10, 3600)) return err('嘗試太多次，請稍後再試', 429);
    const b = await body(request); const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
    if (!EMAIL_RE.test(email)) return err('Email 格式不正確');
    if (pw.length < 8 || pw.length > 200) return err('密碼至少 8 個字元');
    if (!b.agree) return err('請先同意服務條款與隱私權政策');
    const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
    if (exists) return err('這個 Email 已經註冊過，請直接登入', 409);
    const { hash, salt } = await hashPw(pw);
    const on = await approvalOn(env), status = on && !adminList(env).includes(email) ? 'pending' : 'approved';
    const r = await env.DB.prepare('INSERT INTO users (email, pw_hash, pw_salt, created_at, status, email_verified) VALUES (?1, ?2, ?3, ?4, ?5, 0)').bind(email, hash, salt, Date.now(), status).run();
    const id = r.meta.last_row_id;
    await startVerify(env, ctx, id, email); // 管理員要等信箱驗證後才通知（避免用別人的信箱亂註冊）
    return json({ ok: true, user: publicUser({ email, pro_until: 0, has_pw: 1, status, email_verified: 0 }, env), verify_sent: true }, 200, { 'set-cookie': await newSession(env, id) });
  }
  if (path === '/api/login') {
    if (await limited(ctx, request, 'login', 20, 900)) return err('嘗試太多次，請 15 分鐘後再試', 429);
    const b = await body(request); const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
    if (!u || !u.pw_hash) { await hashPw(pw || 'x'); return err('Email 或密碼不正確', 401); }
    const { hash } = await hashPw(pw, u.pw_salt);
    if (!safeEq(hash, u.pw_hash)) return err('Email 或密碼不正確', 401);
    if (u.status === 'disabled') return err('這個帳號已停用，如有疑問請來信聯絡', 403);
    return json({ ok: true, user: publicUser({ ...u, has_pw: 1, google: !!u.google_sub }, env) }, 200, { 'set-cookie': await newSession(env, u.id) });
  }
  if (path === '/api/google') {
    if (!env.GOOGLE_CLIENT_ID) return err('尚未啟用 Google 登入', 404);
    if (await limited(ctx, request, 'g', 30, 900)) return err('嘗試太多次，請稍後再試', 429);
    const b = await body(request); const cred = String(b.credential || ''); if (!cred || cred.length > 4000) return err('登入資料不完整');
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred));
    if (!r.ok) return err('Google 驗證失敗', 401);
    const info = await r.json();
    if (info.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(info.iss) || String(info.email_verified) !== 'true' || +info.exp * 1000 < Date.now()) return err('Google 驗證失敗', 401);
    const email = String(info.email).toLowerCase();
    let u = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?1 OR email = ?2 ORDER BY google_sub IS NULL LIMIT 1').bind(info.sub, email).first();
    if (!u) {
      const on = await approvalOn(env), status = on && !adminList(env).includes(email) ? 'pending' : 'approved';
      const ins = await env.DB.prepare('INSERT INTO users (email, google_sub, created_at, status, email_verified) VALUES (?1, ?2, ?3, ?4, 1)').bind(email, info.sub, Date.now(), status).run();
      u = { id: ins.meta.last_row_id, email, pro_until: 0, status, email_verified: 1, google_sub: info.sub };
      notifyAdmins(env, ctx, { email, google: true }, on);
    } else {
      if (u.status === 'disabled') return err('這個帳號已停用，如有疑問請來信聯絡', 403);
      // Google 已確認這個信箱屬於本人
      const firstVerify = !u.email_verified;
      await env.DB.prepare('UPDATE users SET google_sub = COALESCE(google_sub, ?1), email_verified = 1 WHERE id = ?2').bind(info.sub, u.id).run();
      if (firstVerify && u.status === 'pending') notifyAdmins(env, ctx, { email, google: true }, true);
      u = { ...u, email_verified: 1, google_sub: info.sub };
    }
    return json({ ok: true, user: publicUser({ ...u, has_pw: !!u.pw_hash }, env) }, 200, { 'set-cookie': await newSession(env, u.id) });
  }
  if (path === '/api/logout') {
    const token = getCookie(request, cookieName(env));
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(env, '', 0) });
  }

  // ---- 以下需要登入 ----
  const u = await currentUser(env, request);
  if (path.startsWith('/api/admin/')) return admin(request, env, ctx, path, url, u);
  if (!u) return err('請先登入', 401);

  if (path === '/api/verify/resend') {
    if (u.email_verified) return json({ ok: true, already: true });
    if (await limited(ctx, request, 'vr', 5, 3600)) return err('寄太多次了，請稍後再試', 429);
    await startVerify(env, ctx, u.id, u.email);
    return json({ ok: true });
  }

  if (path === '/api/password') {
    const b = await body(request); const pw = String(b.password || '');
    if (pw.length < 8 || pw.length > 200) return err('新密碼至少 8 個字元');
    const full = await env.DB.prepare('SELECT pw_hash, pw_salt FROM users WHERE id = ?1').bind(u.id).first();
    if (full.pw_hash) { const { hash } = await hashPw(String(b.old || ''), full.pw_salt); if (!safeEq(hash, full.pw_hash)) return err('目前的密碼不正確', 401); }
    const { hash, salt } = await hashPw(pw);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET pw_hash = ?1, pw_salt = ?2 WHERE id = ?3').bind(hash, salt, u.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND token_hash != ?2').bind(u.id, u.token_hash),
    ]);
    return json({ ok: true });
  }
  if (path === '/api/orders') {
    const { results } = await env.DB.prepare('SELECT trade_no, amount, mode, status, created_at, paid_at, pay_type FROM orders WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 20').bind(u.id).all();
    return json({ ok: true, orders: results });
  }
  if (path === '/api/pay/checkout') {
    const c = creds(env); if (!c) return err('付款系統尚未開通，請稍後再試', 503);
    if (await limited(ctx, request, 'pay', 10, 3600)) return err('建立訂單太多次，請稍後再試', 429);
    const amount = +env.PRO_PRICE || 888;
    const tradeNo = ('HL' + Date.now().toString(36) + randomToken(6).replace(/[^A-Za-z0-9]/g, '')).slice(0, 20);
    await env.DB.prepare('INSERT INTO orders (trade_no, user_id, amount, mode, created_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(tradeNo, u.id, amount, c.mode, Date.now()).run();
    const params = await checkoutParams({ c, tradeNo, amount, site: siteOf(env, request), userId: u.id, itemName: `Houlala 付費會員 ${+env.PRO_DAYS || 365} 天` });
    return json({ ok: true, action: ENDPOINT[c.mode], params, mode: c.mode });
  }
  return err('找不到這個 API', 404);
}

// 綠界付款結果：notify（背景）回 1|OK；return（瀏覽器跳回）導回會員頁
async function payNotify(request, env, browser) {
  const c = creds(env);
  const form = await request.formData().catch(() => null);
  const p = {}; if (form) for (const [k, v] of form.entries()) p[k] = String(v);
  const back = (q) => Response.redirect(`${siteOf(env, request)}/account/?${q}`, 303);
  if (!c || !(await verify(p, c))) return browser ? back('pay=error') : new Response('0|CheckMacValue Error', { status: 400 });
  const order = await env.DB.prepare('SELECT * FROM orders WHERE trade_no = ?1').bind(p.MerchantTradeNo || '').first();
  if (!order) return browser ? back('pay=error') : new Response('0|Order Not Found', { status: 404 });
  const paid = p.RtnCode === '1' && +p.TradeAmt === order.amount && !(c.mode === 'prod' && p.SimulatePaid === '1');
  if (paid && order.status !== 'paid') {
    // 以條件更新確保同一筆訂單只加一次天數
    const r = await env.DB.prepare("UPDATE orders SET status = 'paid', paid_at = ?1, pay_type = ?2, ecpay_trade_no = ?3 WHERE trade_no = ?4 AND status != 'paid'")
      .bind(Date.now(), (p.PaymentType || '').slice(0, 40), (p.TradeNo || '').slice(0, 40), order.trade_no).run();
    if (r.meta.changes) await grantPro(env, order.user_id, +env.PRO_DAYS || 365);
  } else if (!paid && order.status === 'pending' && p.RtnCode && p.RtnCode !== '1') {
    // ATM／超商代碼取號成功（RtnCode 2／10100073）時保持 pending，等實際付款通知
    const waiting = ['2', '10100073'].includes(p.RtnCode);
    if (!waiting) await env.DB.prepare("UPDATE orders SET status = 'failed', note = ?1 WHERE trade_no = ?2").bind((p.RtnMsg || '').slice(0, 100), order.trade_no).run();
  }
  if (browser) return back(paid ? 'pay=ok' : p.RtnCode === '2' || p.RtnCode === '10100073' ? 'pay=waiting' : 'pay=fail');
  return new Response('1|OK', { headers: { 'content-type': 'text/plain' } });
}

// 管理：手動開通（例如銀行轉帳）。Authorization: Bearer ADMIN_TOKEN
// 管理：管理員登入後台（ADMIN_EMAILS），或用 Authorization: Bearer ADMIN_TOKEN 呼叫
const STATUSES = ['pending', 'approved', 'rejected', 'disabled'];
async function admin(request, env, ctx, path, url, me) {
  const auth = request.headers.get('authorization') || '';
  const byToken = !!env.ADMIN_TOKEN && safeEq(auth, `Bearer ${env.ADMIN_TOKEN}`);
  if (!byToken && !isAdmin(env, me)) return err(me ? '沒有管理權限' : '請先登入', me ? 403 : 401);
  const m = request.method;
  if (path === '/api/admin/grant' && m === 'POST') {
    const b = await body(request); const email = String(b.email || '').trim().toLowerCase(), days = Math.round(+b.days || 0);
    if (!days || Math.abs(days) > 3650) return err('天數不正確');
    const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first(); if (!u) return err('找不到這個會員', 404);
    const until = days > 0 ? await grantPro(env, u.id, days) : (await env.DB.prepare('UPDATE users SET pro_until = 0 WHERE id = ?1').bind(u.id).run(), 0);
    return json({ ok: true, email, pro_until: until });
  }
  if (path === '/api/admin/stats' && m === 'GET') {
    const now = Date.now();
    const r = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE pro_until > ?1) AS pro, (SELECT COUNT(*) FROM users WHERE status = 'pending') AS pending, (SELECT COUNT(*) FROM orders WHERE status = 'paid' AND mode = 'prod') AS paid_orders, (SELECT COALESCE(SUM(amount),0) FROM orders WHERE status = 'paid' AND mode = 'prod') AS revenue").bind(now).first();
    return json({ ok: true, ...r });
  }
  if (path === '/api/admin/users' && m === 'GET') {
    const st = url.searchParams.get('status') || 'pending', q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 100);
    const ver = url.searchParams.get('verified'), via = url.searchParams.get('via');
    const page = Math.max(1, Math.min(1000, +url.searchParams.get('page') || 1)), size = 50;
    const w = [], args = [];
    if (STATUSES.includes(st)) { args.push(st); w.push(`status = ?${args.length}`); }
    if (q) { args.push(`%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`); w.push(`email LIKE ?${args.length} ESCAPE '\\'`); }
    if (ver === '1' || ver === '0') { args.push(+ver); w.push(`email_verified = ?${args.length}`); }
    if (via === 'google') w.push('google_sub IS NOT NULL'); else if (via === 'email') w.push('google_sub IS NULL');
    const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
    const total = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users ${where}`).bind(...args).first()).n;
    const { results } = await env.DB.prepare(`SELECT id, email, status, email_verified, google_sub IS NOT NULL AS google, pw_hash IS NOT NULL AS has_pw, created_at, last_login, reviewed_at, pro_until FROM users ${where} ORDER BY created_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`).bind(...args).all();
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])); let all = 0;
    for (const r of (await env.DB.prepare('SELECT status, COUNT(*) AS n FROM users GROUP BY status').all()).results) { counts[r.status] = r.n; all += r.n; }
    counts.all = all;
    return json({ ok: true, users: results.map((r) => ({ ...r, google: !!r.google, has_pw: !!r.has_pw, email_verified: !!r.email_verified, admin: adminList(env).includes(r.email) })), total, page, size, counts });
  }
  if (path === '/api/admin/review' && m === 'POST') {
    const b = await body(request);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 200);
    const act = String(b.action || ''), to = { approve: 'approved', reject: 'rejected', disable: 'disabled', enable: 'approved', pending: 'pending' }[act];
    if (!ids.length || !to) return err('請選擇會員與動作');
    const rows = (await env.DB.prepare(`SELECT id, email, status, email_verified FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results;
    let changed = 0, mailed = 0;
    for (const r of rows) {
      if (me && r.email === me.email && to !== 'approved') continue; // 不能停用或拒絕自己
      if (r.status === to) continue;
      await env.DB.prepare('UPDATE users SET status = ?1, reviewed_at = ?2 WHERE id = ?3').bind(to, Date.now(), r.id).run();
      if (to === 'disabled') await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(r.id).run();
      changed++;
      if (b.notify !== false && act === 'approve') { ctx.waitUntil(mailApproved(env, r.email)); mailed++; }
      if (b.notify === true && act === 'reject') { ctx.waitUntil(mailRejected(env, r.email)); mailed++; }
    }
    return json({ ok: true, changed, mailed });
  }
  if (path === '/api/admin/settings') {
    if (m === 'POST') {
      const b = await body(request);
      if (typeof b.approval_required === 'boolean') await setSetting(env, 'approval_required', b.approval_required ? 'on' : 'off');
    }
    return json({ ok: true, approval_required: await approvalOn(env), mail_ready: !!env.RESEND_API_KEY, mail_from: env.MAIL_FROM || 'noreply@houlala.win',
      mail_last_ok: await getSetting(env, 'mail_last_ok', null), mail_last_error: await getSetting(env, 'mail_last_error', null), admins: adminList(env), google_login: !!env.GOOGLE_CLIENT_ID });
  }
  if (path === '/api/admin/dev-mail' && m === 'GET' && env.DEV_MAIL_LOG === '1') return json({ ok: true, mail: JSON.parse(await getSetting(env, 'dev_last_mail', 'null')) });
  return err('找不到這個 API', 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname.startsWith('www.')) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, ctx); }
      catch (e) { console.error(e); return err('伺服器錯誤，請稍後再試', 500); }
    }
    return env.ASSETS.fetch(request);
  },
};
