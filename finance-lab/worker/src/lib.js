// 共用：加密、雜湊、時間、回應、限流、驗證
export const nowIso = () => new Date().toISOString();
export const taipeiDate = (d = new Date()) => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
export const normEmail = (e) => String(e || '').trim().toLowerCase();
export const hintEmail = (e) => { const [u, d] = e.split('@'); return `${u.slice(0, 1)}***@${d}`; };

export async function sha256(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
export async function hmac(key, s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s)));
}
export async function hmacB64(keyBytes, s) {
  const k = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(s)));
}
export function randomToken(n = 32) { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }
export function uid() { return crypto.randomUUID(); }

// 固定時間比較，避免時間側通道
export function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}

async function aesKey(env) {
  if (!env.EMAIL_ENC_KEY) throw new Error('EMAIL_ENC_KEY 未設定');
  return crypto.subtle.importKey('raw', unb64(env.EMAIL_ENC_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function encrypt(env, plain) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(env), enc.encode(plain));
  return `${b64(iv)}.${b64(ct)}`;
}
export async function decrypt(env, blob) {
  const [iv, ct] = blob.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesKey(env), unb64(ct)));
}
export const emailHash = (env, email) => hmac(env.HASH_KEY, `email:${email}`);
export const ipHash = (env, req) => hmac(env.HASH_KEY, `ip:${req.headers.get('cf-connecting-ip') || ''}`).then((h) => h.slice(0, 16));
export const uaHash = (env, req) => hmac(env.HASH_KEY, `ua:${req.headers.get('user-agent') || ''}`).then((h) => h.slice(0, 16));

// 退訂／偏好設定用的簽章 token（不需查資料庫即可驗證，且不含 Email）
export async function signSub(env, subId, purpose) { return `${subId}.${(await hmac(env.HASH_KEY, `${purpose}:${subId}`)).slice(0, 32)}`; }
export async function verifySub(env, token, purpose) {
  const [id, sig] = String(token || '').split('.');
  if (!id || !sig) return null;
  return safeEqual(sig, (await hmac(env.HASH_KEY, `${purpose}:${id}`)).slice(0, 32)) ? id : null;
}

export const SEC_HEADERS = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
};
export function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC_HEADERS, ...extra } });
}
export const redirect = (url) => new Response(null, { status: 303, headers: { location: url, 'cache-control': 'no-store', ...SEC_HEADERS } });

// 以 Cache API 做 IP 雜湊計數限流（不寫資料庫）
export async function limited(req, key, max, ttl) {
  const cache = globalThis.caches?.default;
  if (!cache) return false;
  const k = new Request(`https://rl.invalid/${key}`);
  const prev = await cache.match(k);
  const n = prev ? Number(await prev.text()) + 1 : 1;
  await cache.put(k, new Response(String(n), { headers: { 'cache-control': `max-age=${ttl}` } }));
  return n > max;
}
// 只看目前累計次數有沒有到上限，不增加次數
export async function reached(key, max) {
  const r = await globalThis.caches?.default?.match(new Request(`https://rl.invalid/${key}`));
  return !!r && Number(await r.text()) >= max;
}

// CSRF：瀏覽器送來的變更請求必須來自本站（Origin 檢查）；伺服器對伺服器的呼叫用 Bearer token，不受影響
export function sameOrigin(req, env) {
  const o = req.headers.get('origin');
  if (!o) return true; // 非瀏覽器（或同源導覽表單）
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return o === new URL(req.url).origin || allowed.includes(o);
}

export async function readJson(req, max = 200_000) {
  const t = await req.text();
  if (t.length > max) throw new Error('payload too large');
  return t ? JSON.parse(t) : {};
}
