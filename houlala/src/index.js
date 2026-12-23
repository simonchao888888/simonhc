// Houlala Worker：/api/* 會員、登入、付款；其他路徑交給靜態檔（public/）
import { creds, verify, checkoutParams, ENDPOINT } from './ecpay.js';
import { mailVerify, setSetting } from './mail.js';
import { handleAsr, handleQuota } from './asr.js';
import { handleAnalyze } from './analyze.js';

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
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, batch TEXT NOT NULL, days INTEGER NOT NULL, created_at INTEGER NOT NULL,
      expires_at INTEGER, used_by INTEGER, used_at INTEGER, revoked INTEGER NOT NULL DEFAULT 0, note TEXT)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS codes_batch ON codes(batch, created_at)`),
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
  // 開通碼末四碼（新碼只存雜湊，顯示用）；只新增欄位，不改既有資料
  const ccols = new Set((await env.DB.prepare('PRAGMA table_info(codes)').all()).results.map((c) => c.name));
  if (!ccols.has('hint')) await env.DB.prepare('ALTER TABLE codes ADD COLUMN hint TEXT').run();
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
const publicUser = (u, env) => u && { email: u.email, plan: u.pro_until > Date.now() || (env && isAdmin(env, u)) ? 'pro' : 'free', pro_until: u.pro_until > Date.now() ? u.pro_until : null, has_password: !!u.has_pw,
  status: u.status || 'approved', email_verified: !!u.email_verified, is_admin: env ? isAdmin(env, u) : false,
  active: u.pro_until > Date.now() || (env ? isAdmin(env, u) : false), expires: u.pro_until || null }; // 管理員一律可使用

// ---------- 會員審核 ----------
async function getSetting(env, k, def) { const r = await env.DB.prepare('SELECT v FROM settings WHERE k = ?1').bind(k).first(); return r ? r.v : def; }
// ---------- 開通碼：學員專屬，一碼開通一個帳號 ----------
const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const normCode = (c) => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^HL/, '');
const fmtCode = (raw) => `HL-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
function newCode() { const b = crypto.getRandomValues(new Uint8Array(8)); return fmtCode([...b].map((x) => ALPHA[x % ALPHA.length]).join('')); }
// 先「保留」開通碼（條件更新，同一組碼只有一個人能搶到），再綁定帳號
async function reserveCode(env, input) {
  const raw = normCode(input); if (raw.length !== 8) return { error: '開通碼格式不正確（例如 HL-AB12-CD34）' };
  const now = Date.now(), hashed = await codeHash(env, raw), legacy = fmtCode(raw);
  let code = null;
  for (const k of [hashed, legacy]) {
    const r = await env.DB.prepare('UPDATE codes SET used_by = 0, used_at = ?1 WHERE code = ?2 AND used_by IS NULL AND revoked = 0 AND (expires_at IS NULL OR expires_at > ?1)').bind(now, k).run();
    if (r.meta.changes) { code = k; break; }
  }
  if (code) return { code, days: (await env.DB.prepare('SELECT days FROM codes WHERE code = ?1').bind(code).first()).days };
  const c = await env.DB.prepare('SELECT used_by, revoked, expires_at FROM codes WHERE code IN (?1, ?2) ORDER BY code LIKE \'h1:%\' DESC LIMIT 1').bind(hashed, legacy).first();
  return { error: !c ? '找不到這組開通碼，請確認有沒有打錯' : c.revoked ? '這組開通碼已作廢' : c.used_by !== null ? '這組開通碼已經被使用過了' : '這組開通碼已超過使用期限' };
}
// 新產生的開通碼只存雜湊（h1:），舊的明碼開通碼照常可用、不改動既有資料
async function codeHash(env, raw) {
  const key = await crypto.subtle.importKey('raw', enc.encode('houlala-code:' + (env.CODE_PEPPER || 'v1')), { name: 'PBKDF2' }, false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(raw), iterations: 2000 }, key, 256);
  return 'h1:' + hex(bits);
}
const codeLabel = (c) => (c && c.startsWith('h1:') ? null : c);
const releaseCode = (env, code) => env.DB.prepare('UPDATE codes SET used_by = NULL, used_at = NULL WHERE code = ?1 AND used_by = 0').bind(code).run();
async function bindCode(env, code, userId, days) {
  await env.DB.prepare('UPDATE codes SET used_by = ?1 WHERE code = ?2').bind(userId, code).run();
  return grantPro(env, userId, days);
}
// 全開放模式：不用登入、不用開通碼就能使用全部功能（後台可切換；後台設定優先於 OPEN_ACCESS）
const openAccess = async (env) => (await getSetting(env, 'open_access', env.OPEN_ACCESS === '1' ? 'on' : 'off')) === 'on';
const approvalOn = async () => false; // 舊的逐一審核已改為開通碼
async function startVerify(env, ctx, userId, email) {
  const token = randomToken();
  await env.DB.prepare('UPDATE users SET verify_hash = ?1, verify_exp = ?2 WHERE id = ?3').bind(await sha256(token), Date.now() + 3 * DAY, userId).run();
  ctx.waitUntil(mailVerify(env, email, `${env.SITE_URL}/api/verify?t=${token}`));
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
    return json({ ok: true, price: +env.PRO_PRICE || 888, days: +env.PRO_DAYS || 365, payMode: c ? c.mode : 'unavailable', googleClientId: env.GOOGLE_CLIENT_ID || '', contact: env.CONTACT_EMAIL || '', operator: env.OPERATOR_NAME || '', openAccess: await openAccess(env) });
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
    return back('ok');
  }

  // 雲端字幕辨識（不需登入；額度限制在 asr.js）
  if (path === '/api/asr/quota' && method === 'GET') return handleQuota(env, clientIp(request), json);

  // 綠界背景通知（伺服器對伺服器）
  if (path === '/api/pay/notify' && method === 'POST') return payNotify(request, env, false);
  if (path === '/api/pay/return' && method === 'POST') return payNotify(request, env, true);

  const bearer = path.startsWith('/api/admin/') && (request.headers.get('authorization') || '').startsWith('Bearer ');
  if (method !== 'POST' && path !== '/api/orders' && !path.startsWith('/api/admin/')) return err('不支援的方法', 405);
  if (method === 'POST' && !bearer && !sameOrigin(request, env)) return err('來源不符', 403);

  if (path === '/api/asr') return handleAsr(request, env, clientIp(request), json, err);
  if (path === '/api/analyze') return handleAnalyze(request, env, clientIp(request), json, err);

  if (path === '/api/register') {
    if (await limited(ctx, request, 'reg', 10, 3600)) return err('嘗試太多次，請稍後再試', 429);
    const b = await body(request); const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
    if (!EMAIL_RE.test(email)) return err('Email 格式不正確');
    if (pw.length < 8 || pw.length > 200) return err('密碼至少 8 個字元');
    if (!b.agree) return err('請先同意服務條款與隱私權政策');
    const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
    if (exists) return err('這個 Email 已經註冊過，請直接登入；登入後可在會員中心輸入開通碼', 409);
    const { hash, salt } = await hashPw(pw);
    const isAdm = adminList(env).includes(email);
    if (!isAdm && await limited(ctx, request, 'code', 15, 3600)) return err('嘗試太多次，請稍後再試', 429);
    const rc = isAdm && !b.code ? null : await reserveCode(env, b.code);
    if (rc?.error) return err(rc.error);
    let id;
    try { id = (await env.DB.prepare("INSERT INTO users (email, pw_hash, pw_salt, created_at, status, email_verified) VALUES (?1, ?2, ?3, ?4, 'approved', 0)").bind(email, hash, salt, Date.now()).run()).meta.last_row_id; }
    catch (e) { if (rc) await releaseCode(env, rc.code); throw e; }
    const until = rc ? await bindCode(env, rc.code, id, rc.days) : 0;
    await startVerify(env, ctx, id, email);
    return json({ ok: true, user: publicUser({ email, pro_until: until, has_pw: 1, status: 'approved', email_verified: 0 }, env) }, 200, { 'set-cookie': await newSession(env, id) });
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
      const isAdm = adminList(env).includes(email);
      if (!isAdm && !b.code) return err('第一次使用請先切到「註冊」，輸入開通碼後再按 Google 繼續', 403);
      if (!isAdm && await limited(ctx, request, 'code', 15, 3600)) return err('嘗試太多次，請稍後再試', 429);
      const rc = isAdm && !b.code ? null : await reserveCode(env, b.code);
      if (rc?.error) return err(rc.error);
      let id;
      try { id = (await env.DB.prepare("INSERT INTO users (email, google_sub, created_at, status, email_verified) VALUES (?1, ?2, ?3, 'approved', 1)").bind(email, info.sub, Date.now()).run()).meta.last_row_id; }
      catch (e) { if (rc) await releaseCode(env, rc.code); throw e; }
      const until = rc ? await bindCode(env, rc.code, id, rc.days) : 0;
      u = { id, email, pro_until: until, status: 'approved', email_verified: 1, google_sub: info.sub };
    } else {
      if (u.status === 'disabled') return err('這個帳號已停用，如有疑問請來信聯絡', 403);
      // Google 已確認這個信箱屬於本人
      const firstVerify = !u.email_verified;
      await env.DB.prepare('UPDATE users SET google_sub = COALESCE(google_sub, ?1), email_verified = 1 WHERE id = ?2').bind(info.sub, u.id).run();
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

  if (path === '/api/redeem') {
    if (await limited(ctx, request, 'code', 15, 3600)) return err('嘗試太多次，請稍後再試', 429);
    const b = await body(request); const rc = await reserveCode(env, b.code);
    if (rc.error) return err(rc.error);
    const until = await bindCode(env, rc.code, u.id, rc.days);
    return json({ ok: true, days: rc.days, user: publicUser({ ...u, pro_until: until }, env) });
  }
  if (path === '/api/verify/resend') {
    if (u.email_verified) return json({ ok: true, already: true });
    if (await limited(ctx, request, 'vr', 5, 3600)) return err('寄太多次了，請稍後再試', 429);
    await startVerify(env, ctx, u.id, u.email);
    return json({ ok: true });
  }

  // 刪除帳號：刪掉帳號與登入狀態；付款紀錄依法保留（不含 Email）、開通碼保留使用紀錄供稽核
  if (path === '/api/account/delete') {
    const b = await body(request);
    if (String(b.confirm || '') !== '刪除帳號') return err('請輸入「刪除帳號」確認');
    const full = await env.DB.prepare('SELECT pw_hash, pw_salt FROM users WHERE id = ?1').bind(u.id).first();
    if (full?.pw_hash) { const { hash } = await hashPw(String(b.password || ''), full.pw_salt); if (!safeEq(hash, full.pw_hash)) return err('密碼不正確', 401); }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(u.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(u.id),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(env, '', 0) });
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
async function admin(request, env, ctx, path, url, me) {
  const auth = request.headers.get('authorization') || '';
  const byToken = !!env.ADMIN_TOKEN && safeEq(auth, `Bearer ${env.ADMIN_TOKEN}`);
  if (!byToken && !isAdmin(env, me)) return err(me ? '沒有管理權限' : '請先登入', me ? 403 : 401);
  const m = request.method, now = Date.now();
  if (path === '/api/admin/grant' && m === 'POST') {
    const b = await body(request); const email = String(b.email || '').trim().toLowerCase(), days = Math.round(+b.days || 0);
    if (!days || Math.abs(days) > 3650) return err('天數不正確');
    const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first(); if (!u) return err('找不到這個會員', 404);
    const until = days > 0 ? await grantPro(env, u.id, days) : (await env.DB.prepare('UPDATE users SET pro_until = 0 WHERE id = ?1').bind(u.id).run(), 0);
    return json({ ok: true, email, pro_until: until });
  }
  if (path === '/api/admin/stats' && m === 'GET') {
    const r = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE pro_until > ?1) AS pro, (SELECT COUNT(*) FROM codes WHERE used_by IS NULL AND revoked = 0) AS codes_unused, (SELECT COUNT(*) FROM orders WHERE status = 'paid' AND mode = 'prod') AS paid_orders, (SELECT COALESCE(SUM(amount),0) FROM orders WHERE status = 'paid' AND mode = 'prod') AS revenue").bind(now).first();
    return json({ ok: true, ...r });
  }
  // ---- 會員 ----
  if (path === '/api/admin/users' && m === 'GET') {
    const st = url.searchParams.get('status') || 'all', q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 100);
    const page = Math.max(1, Math.min(1000, +url.searchParams.get('page') || 1)), size = 50, soon = now + 30 * DAY;
    const COND = { active: `status != 'disabled' AND pro_until > ${now}`, expiring: `status != 'disabled' AND pro_until > ${now} AND pro_until <= ${soon}`,
      expired: `status != 'disabled' AND pro_until <= ${now}`, disabled: `status = 'disabled'` };
    const w = [], args = [];
    if (COND[st]) w.push(COND[st]);
    if (q) { args.push(`%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`); w.push(`email LIKE ?${args.length} ESCAPE '\\'`); }
    const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
    const total = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users ${where}`).bind(...args).first()).n;
    const { results } = await env.DB.prepare(`SELECT u.id, u.email, u.status, u.google_sub IS NOT NULL AS google, u.created_at, u.last_login, u.pro_until,
      (SELECT CASE WHEN code LIKE 'h1:%' THEN 'HL-••••-' || COALESCE(hint, '????') ELSE code END FROM codes WHERE used_by = u.id ORDER BY used_at DESC LIMIT 1) AS code, (SELECT batch FROM codes WHERE used_by = u.id ORDER BY used_at DESC LIMIT 1) AS batch
      FROM users u ${where.replace(/\b(status|pro_until|email)\b/g, 'u.$1')} ORDER BY ${st === 'expiring' ? 'u.pro_until ASC' : 'u.created_at DESC'} LIMIT ${size} OFFSET ${(page - 1) * size}`).bind(...args).all();
    const counts = {}; for (const [k, c] of Object.entries(COND)) counts[k] = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${c}`).first()).n;
    counts.all = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;
    return json({ ok: true, users: results.map((r) => ({ ...r, google: !!r.google, admin: adminList(env).includes(r.email) })), total, page, size, counts });
  }
  if (path === '/api/admin/members' && m === 'POST') {
    const b = await body(request);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 200);
    if (!ids.length) return err('請選擇會員');
    let changed = 0;
    for (const id of ids) {
      const r = await env.DB.prepare('SELECT id, email, status, pro_until FROM users WHERE id = ?1').bind(id).first(); if (!r) continue;
      if (b.action === 'extend') {
        const days = Math.round(+b.days || 0); if (!days || Math.abs(days) > 3650) return err('天數不正確');
        const until = days > 0 ? Math.max(now, r.pro_until || 0) + days * DAY : Math.max(0, (r.pro_until || 0) + days * DAY);
        await env.DB.prepare('UPDATE users SET pro_until = ?1 WHERE id = ?2').bind(until, id).run(); changed++;
      } else if (b.action === 'disable' || b.action === 'enable') {
        if (me && r.email === me.email) continue;
        await env.DB.prepare('UPDATE users SET status = ?1, reviewed_at = ?2 WHERE id = ?3').bind(b.action === 'disable' ? 'disabled' : 'approved', now, id).run();
        if (b.action === 'disable') await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(id).run();
        changed++;
      } else return err('不支援的動作');
    }
    return json({ ok: true, changed });
  }
  // ---- 開通碼 ----
  if (path === '/api/admin/codes' && m === 'POST') {
    const b = await body(request);
    const batch = String(b.batch || '').trim().slice(0, 60), count = Math.round(+b.count || 0), days = Math.round(+b.days || 365), valid = Math.round(+b.valid_days || 0);
    if (!batch) return err('請填批次名稱（例如：2027 年 1 月進階班）');
    if (count < 1 || count > 200) return err('一次可產生 1～200 組');
    if (days < 1 || days > 3650) return err('開通天數不正確');
    const out = [], exp = valid > 0 ? now + valid * DAY : null;
    while (out.length < count) {
      const c = newCode(), raw = normCode(c);
      const r = await env.DB.prepare('INSERT OR IGNORE INTO codes (code, batch, days, created_at, expires_at, note, hint) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)').bind(await codeHash(env, raw), batch, days, now, exp, String(b.note || '').slice(0, 100) || null, raw.slice(4)).run();
      if (r.meta.changes) out.push(c);
    }
    return json({ ok: true, codes: out, batch, days, expires_at: exp, note: '開通碼只會顯示這一次（資料庫只存雜湊），請立即複製保存。' });
  }
  if (path === '/api/admin/codes' && m === 'GET') {
    const st = url.searchParams.get('state') || 'all', batch = url.searchParams.get('batch') || '', q = normCode(url.searchParams.get('q'));
    const w = [], args = [];
    if (st === 'unused') w.push(`c.used_by IS NULL AND c.revoked = 0 AND (c.expires_at IS NULL OR c.expires_at > ${now})`);
    else if (st === 'used') w.push('c.used_by IS NOT NULL'); else if (st === 'revoked') w.push('c.revoked = 1');
    else if (st === 'expired') w.push(`c.used_by IS NULL AND c.revoked = 0 AND c.expires_at <= ${now}`);
    if (batch) { args.push(batch); w.push(`c.batch = ?${args.length}`); }
    if (q) { args.push(`%${q.slice(0, 8)}%`); w.push(`(REPLACE(c.code, '-', '') LIKE ?${args.length} OR u.email LIKE ?${args.length} OR (c.hint IS NOT NULL AND ?${args.length} LIKE '%' || c.hint || '%'))`); }
    const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
    const { results: rows0 } = await env.DB.prepare(`SELECT c.code, c.hint, c.batch, c.days, c.created_at, c.expires_at, c.used_at, c.revoked, c.used_by, u.email FROM codes c LEFT JOIN users u ON u.id = c.used_by ${where} ORDER BY c.created_at DESC, c.code LIMIT 500`).bind(...args).all();
    const batches = (await env.DB.prepare('SELECT batch, COUNT(*) AS n, SUM(used_by IS NOT NULL) AS used FROM codes GROUP BY batch ORDER BY MAX(created_at) DESC').all()).results;
    const results = rows0.map(({ hint, ...r }) => ({ ...r, key: r.code, code: codeLabel(r.code) || `HL-••••-${hint || '????'}`, hashed: !codeLabel(r.code) }));
    return json({ ok: true, codes: results, batches });
  }
  if (path === '/api/admin/codes/revoke' && m === 'POST') {
    const b = await body(request); const list = (Array.isArray(b.codes) ? b.codes : []).map((c) => fmtCode(normCode(c))).slice(0, 500);
    let changed = 0;
    // 後台列表用內部 key 作廢（新開通碼只存雜湊，畫面上只看得到末四碼）
    for (const k of (Array.isArray(b.keys) ? b.keys : []).slice(0, 500)) changed += (await env.DB.prepare('UPDATE codes SET revoked = 1 WHERE code = ?1 AND used_by IS NULL').bind(String(k).slice(0, 80)).run()).meta.changes;
    for (const c of list) changed += (await env.DB.prepare('UPDATE codes SET revoked = 1 WHERE code IN (?1, ?2) AND used_by IS NULL').bind(c, await codeHash(env, normCode(c))).run()).meta.changes;
    return json({ ok: true, changed });
  }
  if (path === '/api/admin/settings') {
    if (m === 'POST') { const b = await body(request); if (typeof b.open_access === 'boolean') await setSetting(env, 'open_access', b.open_access ? 'on' : 'off'); }
    return json({ ok: true, open_access: await openAccess(env), mail_ready: !!env.RESEND_API_KEY, mail_last_error: await getSetting(env, 'mail_last_error', null), admins: adminList(env), google_login: !!env.GOOGLE_CLIENT_ID });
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
