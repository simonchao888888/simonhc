// Simon 融資知識研究所 Worker：靜態網站 ＋ 訂閱／退訂／偏好／個資／回報 API ＋ 管理 API ＋ 寄送排程
import * as L from './lib.js';
import * as M from './email.js';
import { STATEMENTS, SCHEMA_VERSION } from './schema.js';
import { pipelinePlan, dispatchPipeline } from './scheduler.js';
import { renewalApi, renewalAdmin } from './renewal.js';
import { interiorApi } from './interior.js';
import { renovationApi, renovationAdmin, renovationPurge } from './renovation.js';
import { contentTick } from './renovation-content.js';
import { verifyGoogle, crmApi, crmAdmin, cors, welcomeTick, weeklyTick, handleCrmEvent, crmMaintenance } from './crm.js';

const CONSENT_VERSION = '2026-12-08';
const TOPICS = ['mortgage', 'credit', 'asset', 'business', 'basics', 'tech', 'risk', 'fed', 'cbc', 'fsc', 'data'];
const BATCH = 100, MAX_PER_RUN = 900;
const site = (env) => (env.SITE_URL || 'https://finance.simonhc.com').replace(/\/$/, '');

// ---------------- 靜態網站（讀 gh-pages-finance 分支）----------------
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2' };
const REDIRECTS = { '/instruments/': '/financing/', '/instruments/index.html': '/financing/', '/policy/': '/policy/fed/', '/policy/index.html': '/policy/fed/' };
async function serveStatic(req, env, ctx) {
  const url = new URL(req.url);
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', { status: 400 }); }
  if (path.includes('..')) return new Response('Bad request', { status: 400 });
  // 已合併的頁面一律 301 轉址（V11：既有網址不可失效）
  const moved = REDIRECTS[path] || REDIRECTS[path + '/'];
  if (moved) return Response.redirect(`${url.origin}${moved}${url.search}`, 301);
  if (path.endsWith('/')) path += 'index.html';
  else if (!/\.[a-z0-9_]+$/i.test(path)) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);
  const cache = caches.default;
  const key = new Request(`${url.origin}${path}`);
  let res = await cache.match(key);
  if (!res) {
    const origin = env.STATIC_ORIGIN || 'https://raw.githubusercontent.com/simonchao888888/simonhc/gh-pages-finance';
    const hashed = path.startsWith('/media/');                 // 圖庫檔名含內容雜湊，可長期快取
    let up = await fetch(`${origin}${encodeURI(path)}`, { cf: { cacheTtl: hashed ? 86400 : 300 } });
    let status = up.status;
    if (status === 404) { up = await fetch(`${origin}/404.html`); status = 404; }
    const ext = (path.split('.').pop() || 'html').toLowerCase();
    res = new Response(up.body, { status, headers: { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === 'html' || ext === 'json' ? 'public, max-age=300' : hashed && status === 200 ? 'public, max-age=31536000, immutable' : 'public, max-age=86400' } });
    if (status === 200) ctx.waitUntil(cache.put(key, res.clone()));
  }
  // 安全標頭每次回應都重新套用（快取取回的回應不一定保留全部標頭，例如 HSTS）
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(L.SEC_HEADERS)) out.headers.set(k, v);
  if (/^\/admin\//.test(path)) out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
}

// ---------------- 小工具 ----------------
async function setting(env, key) { return (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first())?.value; }
async function audit(env, req, actor, action, target = '', detail = '') {
  await env.DB.prepare('INSERT INTO audit_logs (actor, action, target, detail, ip_hash, at) VALUES (?,?,?,?,?,?)').bind(actor, action, target, String(detail).slice(0, 500), await L.ipHash(env, req), L.nowIso()).run();
}
async function alert(env, level, kind, message) {
  await env.DB.prepare('INSERT INTO system_alerts (level, kind, message, at) VALUES (?,?,?,?)').bind(level, kind, message.slice(0, 500), L.nowIso()).run();
  if (env.ADMIN_ALERT_EMAIL && level !== 'info' && M.providerName(env) !== 'none') {
    await M.sendOne(env, { to: env.ADMIN_ALERT_EMAIL, subject: `[金融研究所警示] ${kind}`, html: `<p>${message}</p>`, text: message }).catch(() => {});
  }
}
async function verifyTurnstile(env, token, req) {
  if (!env.TURNSTILE_SECRET) return true; // 未設定時改由蜜罐欄位＋限流防機器人
  const fd = new FormData(); fd.append('secret', env.TURNSTILE_SECRET); fd.append('response', token || ''); fd.append('remoteip', req.headers.get('cf-connecting-ip') || '');
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd });
  return !!(await r.json()).success;
}
const links = async (env, subId) => ({
  unsub: `${site(env)}/api/unsubscribe?t=${encodeURIComponent(await L.signSub(env, subId, 'unsub'))}`,
  unsubPage: `${site(env)}/newsletter/unsubscribe/?t=${encodeURIComponent(await L.signSub(env, subId, 'unsub'))}`,
  prefs: `${site(env)}/newsletter/preferences/?t=${encodeURIComponent(await L.signSub(env, subId, 'prefs'))}`,
});
async function issueToken(env, subId, purpose, hours = 48) {
  const raw = L.randomToken();
  await env.DB.prepare('INSERT INTO confirmation_tokens (token_hash, subscriber_id, purpose, expires_at, created_at) VALUES (?,?,?,?,?)')
    .bind(await L.sha256(raw), subId, purpose, new Date(Date.now() + hours * 3600e3).toISOString(), L.nowIso()).run();
  return raw;
}
async function useToken(env, raw, purpose) {
  if (!raw || raw.length > 100) return null;
  const h = await L.sha256(raw);
  const t = await env.DB.prepare('SELECT * FROM confirmation_tokens WHERE token_hash=? AND purpose=?').bind(h, purpose).first();
  if (!t) return { error: 'invalid' };
  if (t.used_at) return { error: 'used', sub: t.subscriber_id };
  if (t.expires_at < L.nowIso()) return { error: 'expired' };
  await env.DB.prepare('UPDATE confirmation_tokens SET used_at=? WHERE token_hash=?').bind(L.nowIso(), h).run();
  return { sub: t.subscriber_id };
}
async function unsubscribe(env, subId, method, campaignId = null) {
  const s = await env.DB.prepare('SELECT id, email_hash, status FROM subscribers WHERE id=?').bind(subId).first();
  if (!s) return false;
  const reason = method === 'complaint' ? 'complained' : method === 'bounce' ? 'bounced' : 'unsubscribed';
  const status = reason === 'unsubscribed' ? 'unsubscribed' : reason;
  await env.DB.batch([
    env.DB.prepare('UPDATE subscribers SET status=?, unsubscribed_at=?, updated_at=? WHERE id=?').bind(status, L.nowIso(), L.nowIso(), subId),
    env.DB.prepare('INSERT OR REPLACE INTO suppression_list (email_hash, reason, at) VALUES (?,?,?)').bind(s.email_hash, reason, L.nowIso()),
    env.DB.prepare('INSERT INTO unsubscribe_events (subscriber_id, method, campaign_id, at) VALUES (?,?,?,?)').bind(subId, method, campaignId, L.nowIso()),
    env.DB.prepare("INSERT INTO subscriber_consents (subscriber_id, action, consent_text_version, at) VALUES (?, 'unsubscribed', ?, ?)").bind(subId, CONSENT_VERSION, L.nowIso()),
  ]);
  return true;
}
export const unsubscribeSubscriber = unsubscribe;

// ---------------- 公開 API ----------------
async function subscribe(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `sub:${ip}`, 5, 600)) return L.json({ ok: false, error: '嘗試次數過多，請 10 分鐘後再試。' }, 429);
  let b; try { b = await L.readJson(req, 5000); } catch { return L.json({ ok: false, error: '格式錯誤' }, 400); }
  if (b.website) return L.json({ ok: true, message: '確認信已寄出，請到信箱點擊確認連結。' }); // 蜜罐：機器人看起來成功，實際不處理
  const email = L.normEmail(b.email);
  if (!L.EMAIL_RE.test(email) || email.length > 254) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  if (!(await verifyTurnstile(env, b.turnstile, req))) return L.json({ ok: false, error: '機器人驗證未通過，請重新整理後再試。' }, 400);
  if (!M.configured(env)) return L.json({ ok: false, error: '電子報服務即將開放，目前尚未開始寄送確認信。', code: 'not_ready' }, 503);
  const source = String(b.source || 'unknown').replace(/[^\w-]/g, '').slice(0, 40);
  const eh = await L.emailHash(env, email);
  const generic = { ok: true, message: '確認信已寄出，請到信箱點擊確認連結（也請檢查垃圾郵件匣）。' };
  // 已在抑制名單（曾退訂／退信／投訴）：重新訂閱仍須雙重確認，但投訴者不再寄送
  const sup = await env.DB.prepare('SELECT reason FROM suppression_list WHERE email_hash=?').bind(eh).first();
  if (sup?.reason === 'complained') return L.json(generic);
  let s = await env.DB.prepare('SELECT * FROM subscribers WHERE email_hash=?').bind(eh).first();
  const now = L.nowIso();
  if (s?.status === 'active') return L.json(generic); // 重複訂閱防護：不透露是否已訂閱
  if (s && s.last_confirm_sent_at && Date.now() - Date.parse(s.last_confirm_sent_at) < 10 * 60e3) return L.json(generic); // 10 分鐘內不重寄
  if (s && s.confirm_sent_count >= 5 && Date.now() - Date.parse(s.last_confirm_sent_at) < 24 * 3600e3) return L.json(generic); // 每日重送上限
  if (!s) {
    s = { id: L.uid() };
    await env.DB.prepare('INSERT INTO subscribers (id, email_hash, email_enc, email_hint, status, source, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(s.id, eh, await L.encrypt(env, email), L.hintEmail(email), 'pending', source, now, now).run();
  } else {
    await env.DB.prepare("UPDATE subscribers SET status='pending', source=?, updated_at=? WHERE id=?").bind(source, now, s.id).run();
  }
  await env.DB.prepare("INSERT INTO subscriber_consents (subscriber_id, action, consent_text_version, source, ip_hash, ua_hash, at) VALUES (?, 'requested', ?, ?, ?, ?, ?)")
    .bind(s.id, CONSENT_VERSION, source, ip, await L.uaHash(env, req), now).run();
  const tok = await issueToken(env, s.id, 'confirm', 48);
  const r = await M.sendConfirmationEmail(env, email, `${site(env)}/api/confirm?token=${encodeURIComponent(tok)}`);
  await env.DB.prepare('UPDATE subscribers SET confirm_sent_count = CASE WHEN last_confirm_sent_at < ? THEN 1 ELSE confirm_sent_count + 1 END, last_confirm_sent_at=? WHERE id=?')
    .bind(new Date(Date.now() - 24 * 3600e3).toISOString(), now, s.id).run();
  if (!r.ok) { await alert(env, 'warn', 'confirm_email_failed', r.error || ''); return L.json({ ok: false, error: '確認信寄送失敗，請稍後再試。' }, 502); }
  return L.json(generic);
}

async function confirm(req, env) {
  const url = new URL(req.url);
  const t = await useToken(env, url.searchParams.get('token'), 'confirm');
  const page = (st) => L.redirect(`${site(env)}/newsletter/confirm/?status=${st}`);
  if (!t || t.error === 'invalid') return page('invalid');
  if (t.error === 'expired') return page('expired');
  const s = await env.DB.prepare('SELECT * FROM subscribers WHERE id=?').bind(t.sub).first();
  if (!s) return page('invalid');
  if (t.error === 'used' || s.status === 'active') return page('already');
  const now = L.nowIso();
  await env.DB.batch([
    env.DB.prepare("UPDATE subscribers SET status='active', confirmed_at=?, unsubscribed_at=NULL, updated_at=? WHERE id=?").bind(now, now, s.id),
    env.DB.prepare('DELETE FROM suppression_list WHERE email_hash=? AND reason=\'unsubscribed\'').bind(s.email_hash),
    env.DB.prepare("INSERT INTO subscriber_consents (subscriber_id, action, consent_text_version, ip_hash, ua_hash, at) VALUES (?, 'confirmed', ?, ?, ?, ?)").bind(s.id, CONSENT_VERSION, await L.ipHash(env, req), await L.uaHash(env, req), now),
    env.DB.prepare("INSERT OR IGNORE INTO subscriber_preferences (subscriber_id, topics, updated_at) VALUES (?, '[]', ?)").bind(s.id, now),
  ]);
  const l = await links(env, s.id);
  await M.sendWelcomeEmail(env, await L.decrypt(env, s.email_enc), l.prefs, l.unsubPage, l.unsub).catch(() => {});
  return page('ok');
}

async function oneClickUnsub(req, env) {
  // RFC 8058：郵件軟體以 POST 呼叫；GET（例如掃描器預取）不執行退訂，只導到確認頁
  const url = new URL(req.url);
  const id = await L.verifySub(env, url.searchParams.get('t'), 'unsub');
  if (req.method === 'GET') return L.redirect(`${site(env)}/newsletter/unsubscribe/?t=${encodeURIComponent(url.searchParams.get('t') || '')}`);
  if (!id) return L.json({ ok: false, error: '退訂連結無效' }, 400);
  await unsubscribe(env, id, url.searchParams.get('m') === 'page' ? 'link' : 'one_click', url.searchParams.get('c'));
  return L.json({ ok: true, message: '已取消訂閱，之後不會再寄送 Simon 金融早報給你。' });
}

async function unsubRequest(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `ur:${await L.ipHash(env, req)}`, 5, 3600)) return L.json({ ok: false, error: '嘗試次數過多' }, 429);
  const b = await L.readJson(req, 2000).catch(() => ({}));
  const email = L.normEmail(b.email);
  const generic = L.json({ ok: true, message: '若此 Email 有訂閱，我們已寄出退訂確認連結。' });
  if (!L.EMAIL_RE.test(email)) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  const s = await env.DB.prepare("SELECT id FROM subscribers WHERE email_hash=? AND status IN ('active','pending')").bind(await L.emailHash(env, email)).first();
  if (s) { const l = await links(env, s.id); await M.sendLinkEmail(env, email, '取消訂閱 Simon 金融早報', '請點下方連結完成取消訂閱：', l.unsubPage); }
  return generic; // 不透露是否存在
}

async function preferences(req, env) {
  const url = new URL(req.url);
  const id = await L.verifySub(env, url.searchParams.get('t'), 'prefs');
  if (!id) return L.json({ ok: false, error: '連結無效' }, 400);
  const s = await env.DB.prepare('SELECT status, email_hint FROM subscribers WHERE id=?').bind(id).first();
  if (!s) return L.json({ ok: false, error: '找不到訂閱資料' }, 404);
  if (req.method === 'GET') {
    const p = await env.DB.prepare('SELECT topics, weekend FROM subscriber_preferences WHERE subscriber_id=?').bind(id).first();
    return L.json({ ok: true, email: s.email_hint, status: s.status, topics: JSON.parse(p?.topics || '[]'), weekend: !!(p?.weekend ?? 1), all: TOPICS });
  }
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  const b = await L.readJson(req, 2000).catch(() => ({}));
  const topics = (Array.isArray(b.topics) ? b.topics : []).filter((t) => TOPICS.includes(t));
  await env.DB.batch([
    env.DB.prepare('INSERT INTO subscriber_preferences (subscriber_id, topics, weekend, updated_at) VALUES (?,?,?,?) ON CONFLICT(subscriber_id) DO UPDATE SET topics=excluded.topics, weekend=excluded.weekend, updated_at=excluded.updated_at').bind(id, JSON.stringify(topics), b.weekend === false ? 0 : 1, L.nowIso()),
    env.DB.prepare("INSERT INTO subscriber_consents (subscriber_id, action, consent_text_version, at) VALUES (?, 'preferences', ?, ?)").bind(id, CONSENT_VERSION, L.nowIso()),
  ]);
  return L.json({ ok: true, message: '偏好設定已儲存。' });
}

async function privacyRequest(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `pr:${await L.ipHash(env, req)}`, 3, 3600)) return L.json({ ok: false, error: '嘗試次數過多' }, 429);
  const b = await L.readJson(req, 2000).catch(() => ({}));
  const email = L.normEmail(b.email), type = b.type === 'delete' ? 'privacy_delete' : 'privacy_access';
  if (!L.EMAIL_RE.test(email)) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  const s = await env.DB.prepare('SELECT id FROM subscribers WHERE email_hash=?').bind(await L.emailHash(env, email)).first();
  if (s) {
    const tok = await issueToken(env, s.id, type, 48);
    await M.sendLinkEmail(env, email, type === 'privacy_delete' ? '確認刪除你的訂閱個資' : '確認查詢你的訂閱個資', type === 'privacy_delete' ? '點擊下方連結後，我們會刪除你的 Email 與偏好設定（僅保留不可回推的雜湊作為抑制名單，避免再寄信給你）：' : '點擊下方連結後，我們會把你的訂閱紀錄寄到這個信箱：', `${site(env)}/api/privacy/confirm?token=${encodeURIComponent(tok)}&type=${type}`);
  }
  return L.json({ ok: true, message: '若此 Email 有訂閱紀錄，我們已寄出確認信。' });
}
async function privacyConfirm(req, env) {
  const url = new URL(req.url), type = url.searchParams.get('type') === 'privacy_delete' ? 'privacy_delete' : 'privacy_access';
  const t = await useToken(env, url.searchParams.get('token'), type);
  if (!t || t.error) return L.redirect(`${site(env)}/privacy/?request=invalid`);
  const s = await env.DB.prepare('SELECT * FROM subscribers WHERE id=?').bind(t.sub).first();
  if (!s) return L.redirect(`${site(env)}/privacy/?request=invalid`);
  const email = s.status === 'deleted' ? null : await L.decrypt(env, s.email_enc);
  if (type === 'privacy_access' && email) {
    const c = await env.DB.prepare('SELECT action, consent_text_version, source, at FROM subscriber_consents WHERE subscriber_id=? ORDER BY at').bind(s.id).all();
    const p = await env.DB.prepare('SELECT topics FROM subscriber_preferences WHERE subscriber_id=?').bind(s.id).first();
    const lines = [`Email：${email}`, `狀態：${s.status}`, `訂閱申請：${s.created_at}`, `確認時間：${s.confirmed_at || '—'}`, `偏好主題：${p?.topics || '[]'}`, '同意紀錄：', ...c.results.map((r) => `  ${r.at} ${r.action}（版本 ${r.consent_text_version}${r.source ? `，來源 ${r.source}` : ''}）`)];
    await M.sendOne(env, { to: email, subject: '你的 Simon 金融早報訂閱紀錄', html: `<pre style="font-family:inherit;white-space:pre-wrap">${lines.join('\n')}</pre>`, text: lines.join('\n') });
    return L.redirect(`${site(env)}/privacy/?request=access_sent`);
  }
  if (type === 'privacy_delete') {
    await unsubscribe(env, s.id, 'request');
    await env.DB.batch([
      env.DB.prepare("UPDATE subscribers SET status='deleted', email_enc='', email_hint='（已刪除）', updated_at=? WHERE id=?").bind(L.nowIso(), s.id),
      env.DB.prepare('DELETE FROM subscriber_preferences WHERE subscriber_id=?').bind(s.id),
      env.DB.prepare("INSERT OR REPLACE INTO suppression_list (email_hash, reason, at) VALUES (?, 'deleted', ?)").bind(s.email_hash, L.nowIso()),
      env.DB.prepare("INSERT INTO subscriber_consents (subscriber_id, action, consent_text_version, at) VALUES (?, 'privacy_delete', ?, ?)").bind(s.id, CONSENT_VERSION, L.nowIso()),
    ]);
    return L.redirect(`${site(env)}/privacy/?request=deleted`);
  }
  return L.redirect(`${site(env)}/privacy/?request=invalid`);
}

async function report(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `rp:${await L.ipHash(env, req)}`, 5, 3600)) return L.json({ ok: false, error: '回報次數過多，請稍後再試' }, 429);
  const b = await L.readJson(req, 6000).catch(() => ({}));
  if (b.website) return L.json({ ok: true });
  const cats = ['數字或資料錯誤', '來源連結失效', '法規已更新', '錯字或表達不清', '網站操作問題', '其他'];
  const msg = String(b.message || '').trim();
  if (!cats.includes(b.category) || msg.length < 5 || msg.length > 2000) return L.json({ ok: false, error: '請選擇類別並填寫 5–2000 字說明。' }, 400);
  const page = /^\/[\w\-./%]*$/.test(b.page || '') ? b.page : '';
  const contact = L.EMAIL_RE.test(L.normEmail(b.email)) ? await L.encrypt(env, L.normEmail(b.email)) : null;
  await env.DB.prepare('INSERT INTO content_reports (page, category, message, contact_enc, at) VALUES (?,?,?,?,?)').bind(page, b.category, msg, contact, L.nowIso()).run();
  return L.json({ ok: true, message: '已收到回報，謝謝你。查證後會更新頁面並在修訂紀錄註明。' });
}

async function webhook(req, env, provider) {
  const body = await req.text();
  const url = new URL(req.url);
  const ok = provider === 'resend' ? await M.verifyResendWebhook(env, req, body) : provider === 'brevo' ? M.verifyBrevoWebhook(env, url) : false;
  if (!ok) return L.json({ ok: false, error: 'signature' }, 401);
  let payload; try { payload = JSON.parse(body); } catch { return L.json({ ok: false }, 400); }
  const events = Array.isArray(payload) ? payload : [payload];
  for (const p of events) {
    const e = M.normalizeEvent(provider, p);
    if (!e) continue;
    const id = req.headers.get('svix-id') ? `${req.headers.get('svix-id')}` : `${provider}:${e.messageId}:${e.type}:${p.ts_event || p.date || ''}`;
    const safe = { ...p }; if (safe.data) safe.data = { ...safe.data, to: undefined }; delete safe.email;  // 不保存收件者 Email
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO email_webhook_events (id, provider, type, message_id, payload, received_at) VALUES (?,?,?,?,?,?)').bind(id, provider, e.type, e.messageId || null, JSON.stringify(safe).slice(0, 4000), L.nowIso()).run();
    if (!ins.meta.changes) continue; // 重放
    await handleEvent(env, e);
    await handleCrmEvent(env, e);
  }
  return L.json({ ok: true });
}
export async function handleEvent(env, e) {
  const d = e.messageId ? await env.DB.prepare('SELECT campaign_id, subscriber_id, status FROM newsletter_deliveries WHERE provider_message_id=?').bind(e.messageId).first() : null;
  if (d) {
    const rank = { queued: 0, sent: 1, failed: 1, delivered: 2, opened: 3, clicked: 4, bounced: 5, complained: 6 };
    if ((rank[e.type] ?? 0) > (rank[d.status] ?? 0)) await env.DB.prepare('UPDATE newsletter_deliveries SET status=?, updated_at=? WHERE provider_message_id=?').bind(e.type, L.nowIso(), e.messageId).run();
  }
  let subId = d?.subscriber_id;
  if (!subId && e.email) subId = (await env.DB.prepare('SELECT id FROM subscribers WHERE email_hash=?').bind(await L.emailHash(env, L.normEmail(e.email))).first())?.id;
  if (subId && e.type === 'complained') await unsubscribe(env, subId, 'complaint', d?.campaign_id);   // handleComplaintWebhook
  if (subId && e.type === 'bounced' && e.hard) await unsubscribe(env, subId, 'bounce', d?.campaign_id); // handleBounceWebhook
}

// ---------------- 寄送（冪等、只補寄未成功者）----------------
export async function sendNewsletter(env, issue, { test = false } = {}) {
  if (!test && (await setting(env, 'send_enabled')) !== 'true') return { ok: false, error: '寄送總開關關閉' };
  if (!M.configured(env)) return { ok: false, error: '郵件服務尚未設定' };
  const key = issue.idempotency_key;
  let c = await env.DB.prepare('SELECT * FROM newsletter_campaigns WHERE idempotency_key=?').bind(key).first();
  if (!c) {
    c = { id: L.uid() };
    await env.DB.prepare("INSERT INTO newsletter_campaigns (id, idempotency_key, issue_date, number, subject, html, text, web_url, status, created_at) VALUES (?,?,?,?,?,?,?,?,'queued',?)")
      .bind(c.id, key, issue.date, issue.number || null, issue.subject, issue.html, issue.text, issue.web_url || null, L.nowIso()).run();
    // 建立收件快照：只含已確認（active）且不在抑制名單者
    await env.DB.prepare(`INSERT OR IGNORE INTO newsletter_deliveries (campaign_id, subscriber_id, status, updated_at)
      SELECT ?, s.id, 'queued', ? FROM subscribers s WHERE s.status='active' AND s.email_hash NOT IN (SELECT email_hash FROM suppression_list)`).bind(c.id, L.nowIso()).run();
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM newsletter_deliveries WHERE campaign_id=?').bind(c.id).first();
    await env.DB.prepare("UPDATE newsletter_campaigns SET total=?, status='sending', started_at=? WHERE id=?").bind(n.n, L.nowIso(), c.id).run();
    c = await env.DB.prepare('SELECT * FROM newsletter_campaigns WHERE id=?').bind(c.id).first();
  }
  if (c.status === 'sent') return { ok: true, campaign: c.id, status: 'sent', note: '同一期已寄送完成，未重複寄送' };
  // 只取尚未成功的收件者；失敗者最多重試 3 次；寄送時再次排除剛退訂者
  const rows = await env.DB.prepare(`SELECT d.subscriber_id, s.email_enc FROM newsletter_deliveries d JOIN subscribers s ON s.id=d.subscriber_id
    WHERE d.campaign_id=? AND d.status IN ('queued','failed') AND d.attempts < 3 AND s.status='active' AND s.email_hash NOT IN (SELECT email_hash FROM suppression_list) LIMIT ?`).bind(c.id, MAX_PER_RUN).all();
  let sent = 0, failed = 0;
  for (let i = 0; i < rows.results.length; i += BATCH) {
    const chunk = rows.results.slice(i, i + BATCH);
    const msgs = [];
    for (const r of chunk) {
      const l = await links(env, r.subscriber_id);
      const fill = (s) => s.replaceAll('{{UNSUB_URL}}', l.unsubPage).replaceAll('{{PREFS_URL}}', l.prefs).replaceAll('{{OPERATOR}}', env.OPERATOR_NAME || '待設定').replaceAll('{{CONTACT}}', env.CONTACT_EMAIL || '');
      msgs.push({ to: await L.decrypt(env, r.email_enc), subject: c.subject, html: fill(c.html), text: fill(c.text), headers: { ...M.listHeaders(`${l.unsub}&c=${c.id}`, env.UNSUB_MAILTO), 'X-Entity-Ref-ID': `${c.id}-${r.subscriber_id}` } });
    }
    const res = await M.sendBatch(env, msgs);
    const stmts = chunk.map((r, k) => env.DB.prepare('UPDATE newsletter_deliveries SET status=?, provider_message_id=?, error=?, attempts=attempts+1, updated_at=? WHERE campaign_id=? AND subscriber_id=?')
      .bind(res[k]?.ok ? 'sent' : 'failed', res[k]?.id || null, res[k]?.ok ? null : String(res[k]?.error || 'unknown').slice(0, 300), L.nowIso(), c.id, r.subscriber_id));
    await env.DB.batch(stmts);
    res.forEach((x) => (x?.ok ? sent++ : failed++));
    if (res.every((x) => !x?.ok)) { await alert(env, 'error', 'email_provider_down', `寄送批次全部失敗：${res[0]?.error}`); break; } // 郵件服務失效：暫停並記錄
  }
  const agg = await env.DB.prepare("SELECT SUM(status NOT IN ('queued','failed')) ok, SUM(status='failed') bad, SUM(status IN ('queued') OR (status='failed' AND attempts<3)) pending FROM newsletter_deliveries WHERE campaign_id=?").bind(c.id).first();
  const status = agg.pending > 0 ? 'sending' : agg.bad > 0 ? 'partial' : 'sent';
  await env.DB.prepare('UPDATE newsletter_campaigns SET sent=?, failed=?, status=?, finished_at=? WHERE id=?').bind(agg.ok || 0, agg.bad || 0, status, status === 'sending' ? null : L.nowIso(), c.id).run();
  return { ok: true, campaign: c.id, status, sent_this_run: sent, failed_this_run: failed, total: c.total };
}

// ---------------- 管理 API ----------------
// 用 Google 帳號登入「老屋價值再造」後台：只認 ADMIN_GOOGLE_EMAILS 名單上的信箱，換一張 12 小時的登入證；只能用在 /api/admin/renovation/*，其他後台仍要密碼
const gAllowed = (env, email) => String(env.ADMIN_GOOGLE_EMAILS || '').split(',').map(L.normEmail).filter(Boolean).includes(email);
const gSign = (env, exp, email) => L.hmac(env.HASH_KEY, `reno-admin-google:${exp}:${email}`);
async function googleLogin(req, env, ip) {
  if (req.method !== 'POST' || !L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  let b; try { b = await req.json(); } catch { b = {}; }
  const g = await verifyGoogle(env, b?.credential), now = Date.now();
  if (!g || !g.email || Math.abs(now / 1000 - g.iat) > 600) { await L.limited(req, `admfail:${ip}`, 10, 900); return L.json({ ok: false, error: 'Google 登入沒有通過，請再按一次。' }, 403); }
  if (!gAllowed(env, g.email)) { await L.limited(req, `admfail:${ip}`, 10, 900); return L.json({ ok: false, error: `${L.hintEmail(g.email)} 沒有後台權限，請換成管理者的 Google 帳號。` }, 403); }
  const exp = now + 12 * 3600e3; await audit(env, req, 'google', 'renovation.login');
  return L.json({ ok: true, token: `g~${exp}~${g.email}~${await gSign(env, exp, g.email)}` });
}
async function adminAuth(req, env) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  if (env.ADMIN_TOKEN && L.safeEqual(tok, env.ADMIN_TOKEN)) return { id: 'owner', role: 'owner' };
  if (tok.startsWith('g~')) { const [, exp, email, sig] = tok.split('~'); return Number(exp) > Date.now() && gAllowed(env, email) && L.safeEqual(sig, await gSign(env, exp, email)) ? { id: 'google', role: 'owner', only: 'renovation/' } : null; }
  const u = await env.DB.prepare('SELECT id, role FROM admin_users WHERE token_hash=?').bind(await L.sha256(tok)).first();
  if (u) await env.DB.prepare('UPDATE admin_users SET last_login_at=? WHERE id=?').bind(L.nowIso(), u.id).run();
  return u || null;
}
async function admin(req, env, path) {
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `adm:${ip}`, 120, 60)) return L.json({ ok: false }, 429);
  // 同一來源密碼錯 10 次，15 分鐘內不再比對密碼（輸入正確的也一樣）
  if (await L.reached(`admfail:${ip}`, 10)) return L.json({ ok: false, error: '密碼錯誤次數過多，請 15 分鐘後再試。' }, 429);
  if (path === 'renovation/google') return googleLogin(req, env, ip);
  const user = await adminAuth(req, env);
  if (!user) { if (req.headers.get('authorization')) await L.limited(req, `admfail:${ip}`, 10, 900); return L.json({ ok: false, error: 'unauthorized' }, 401); }
  if (user.only && !path.startsWith(user.only)) return L.json({ ok: false, error: '這個登入只能用在老屋價值再造的後台' }, 403);
  const can = (r) => ({ owner: 3, editor: 2, viewer: 1 })[user.role] >= ({ owner: 3, editor: 2, viewer: 1 })[r];
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const day = new Date(Date.now() - 24 * 3600e3).toISOString();
  if (path.startsWith('crm/')) return crmAdmin(req, env, path.slice(4), user);
  if (path.startsWith('renewal/')) return renewalAdmin(req, env, path.slice(8), user, audit);
  if (path.startsWith('renovation/')) return renovationAdmin(req, env, path.slice(11), user, audit);
  if (path === 'stats') {
    const one = async (sql, ...a) => Object.values((await q(sql, ...a).first()) || { n: 0 })[0] || 0;
    const [active, pending, today, unsub, req30, conf30] = await Promise.all([
      one("SELECT COUNT(*) FROM subscribers WHERE status='active'"), one("SELECT COUNT(*) FROM subscribers WHERE status='pending'"),
      one('SELECT COUNT(*) FROM subscribers WHERE confirmed_at >= ?', day), one('SELECT COUNT(*) FROM unsubscribe_events WHERE at >= ?', day),
      one("SELECT COUNT(DISTINCT subscriber_id) FROM subscriber_consents WHERE action='requested' AND at >= ?", new Date(Date.now() - 30 * 864e5).toISOString()),
      one("SELECT COUNT(DISTINCT subscriber_id) FROM subscriber_consents WHERE action='confirmed' AND at >= ?", new Date(Date.now() - 30 * 864e5).toISOString()),
    ]);
    const sources = (await q("SELECT source, COUNT(*) n FROM subscribers WHERE status='active' GROUP BY source ORDER BY n DESC").all()).results;
    const camps = (await q('SELECT id, issue_date, number, subject, status, total, sent, failed, started_at, finished_at FROM newsletter_campaigns ORDER BY created_at DESC LIMIT 14').all()).results;
    const rates = await q(`SELECT COUNT(*) total, SUM(status IN ('delivered','opened','clicked')) delivered, SUM(status='bounced') bounced, SUM(status='complained') complained,
      SUM(status IN ('opened','clicked')) opened, SUM(status='clicked') clicked FROM newsletter_deliveries WHERE updated_at >= ?`).bind(new Date(Date.now() - 30 * 864e5).toISOString()).first();
    const unsub30 = await one('SELECT COUNT(*) FROM unsubscribe_events WHERE at >= ?', new Date(Date.now() - 30 * 864e5).toISOString());
    const alerts = (await q('SELECT level, kind, message, at FROM system_alerts WHERE resolved_at IS NULL ORDER BY at DESC LIMIT 20').all()).results;
    const reports = await one("SELECT COUNT(*) FROM content_reports WHERE status='new'");
    const settings = Object.fromEntries((await q('SELECT key, value FROM settings').all()).results.map((r) => [r.key, r.value]));
    return L.json({ ok: true, role: user.role, active, pending, today_confirmed: today, today_unsub: unsub, confirm_rate_30d: req30 ? conf30 / req30 : null, sources, campaigns: camps, rates_30d: rates, unsub_30d: unsub30, alerts, new_reports: reports, settings, provider: M.providerName(env) });
  }
  if (path === 'setup-status') {
    const has = (k) => !!env[k];
    return L.json({ ok: true, items: {
      SITE_URL: env.SITE_URL || null, ENVIRONMENT: env.ENVIRONMENT || 'development', EMAIL_PROVIDER: M.providerName(env), email_configured: M.configured(env) && M.providerName(env) !== 'log',
      EMAIL_FROM: env.EMAIL_FROM || null, RESEND_API_KEY: has('RESEND_API_KEY'), RESEND_WEBHOOK_SECRET: has('RESEND_WEBHOOK_SECRET'), BREVO_API_KEY: has('BREVO_API_KEY'),
      EMAIL_ENC_KEY: has('EMAIL_ENC_KEY'), HASH_KEY: has('HASH_KEY'), ADMIN_TOKEN: has('ADMIN_TOKEN'), TURNSTILE_SECRET: has('TURNSTILE_SECRET'),
      ADMIN_ALERT_EMAIL: has('ADMIN_ALERT_EMAIL'), GH_DISPATCH_TOKEN: has('GH_DISPATCH_TOKEN'), OPERATOR_NAME: env.OPERATOR_NAME || null, CONTACT_EMAIL: env.CONTACT_EMAIL || null,
      TEST_RECIPIENTS: (env.TEST_RECIPIENTS || '').split(',').filter(Boolean).length,
      send_enabled: (await setting(env, 'send_enabled')) === 'true', pipeline_paused: (await setting(env, 'pipeline_paused')) === 'true',
    } });
  }
  if (path === 'subscribers') {
    const url = new URL(req.url), status = url.searchParams.get('status'), qs = L.normEmail(url.searchParams.get('q'));
    let rows;
    if (qs && L.EMAIL_RE.test(qs)) rows = await q('SELECT id, email_hint, status, source, created_at, confirmed_at, unsubscribed_at FROM subscribers WHERE email_hash=?', await L.emailHash(env, qs)).all();
    else rows = await q(`SELECT id, email_hint, status, source, created_at, confirmed_at, unsubscribed_at FROM subscribers ${status ? 'WHERE status=?' : ''} ORDER BY created_at DESC LIMIT 200`, ...(status ? [status] : [])).all();
    await audit(env, req, user.id, 'subscribers.search', qs ? 'by_email' : status || 'all');
    return L.json({ ok: true, items: rows.results });
  }
  if (path === 'subscriber-status' && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req);
    if (b.status !== 'unsubscribed') return L.json({ ok: false, error: '後台只能將訂閱者改為取消訂閱；啟用須由本人完成雙重確認' }, 400);
    await unsubscribe(env, b.id, 'admin'); await audit(env, req, user.id, 'subscriber.unsubscribe', b.id);
    return L.json({ ok: true });
  }
  if (path === 'export') {
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const rows = (await q("SELECT s.id, s.email_enc, s.source, s.confirmed_at, (SELECT consent_text_version FROM subscriber_consents c WHERE c.subscriber_id=s.id AND action='confirmed' ORDER BY at DESC LIMIT 1) v FROM subscribers s WHERE s.status='active'").all()).results;
    const lines = ['email,source,confirmed_at,consent_version,purpose'];
    for (const r of rows) lines.push([await L.decrypt(env, r.email_enc), r.source, r.confirmed_at, r.v, 'Simon 金融早報（僅限此用途）'].map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(','));
    await audit(env, req, user.id, 'subscribers.export', `${rows.length} rows`);
    return new Response('﻿' + lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="subscribers-${L.taipeiDate()}.csv"`, 'cache-control': 'no-store', ...L.SEC_HEADERS } });
  }
  if (path === 'settings' && req.method === 'POST') {
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req);
    for (const k of ['send_enabled', 'pipeline_paused']) if (k in b) await q('INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at', k, String(!!b[k]), L.nowIso()).run();
    await audit(env, req, user.id, 'settings.update', JSON.stringify(b));
    return L.json({ ok: true });
  }
  if (path === 'review/decide' && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req);
    if (!/^[0-9a-f]{12}$/.test(b.id || '') || !['approved', 'rejected'].includes(b.decision)) return L.json({ ok: false, error: 'bad request' }, 400);
    await q('INSERT INTO review_queue (event_id, decision, note, decided_by, decided_at) VALUES (?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET decision=excluded.decision, note=excluded.note, decided_by=excluded.decided_by, decided_at=excluded.decided_at', b.id, b.decision, String(b.note || '').slice(0, 500), user.id, L.nowIso()).run();
    await audit(env, req, user.id, `review.${b.decision}`, b.id);
    return L.json({ ok: true });
  }
  if (path === 'media/overrides') {
    const rows = (await q('SELECT kind, key, value, updated_by, updated_at FROM media_overrides ORDER BY updated_at DESC').all()).results;
    const targets = {}, categories = {};
    for (const r of rows) (r.kind === 'target' ? targets : categories)[r.key] = r.value;
    return L.json({ ok: true, targets, categories, items: rows });
  }
  if (path === 'media/override' && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req);
    const THEMES = ['realestate', 'bonds', 'stocks', 'banking', 'insurance', 'tech', 'business', 'policy'];
    const assetRe = /^[a-z0-9][a-z0-9-]{2,79}$/;
    const okKey = b.kind === 'target' ? /^(event:[0-9a-f]{12}|article:[a-z0-9-]{1,80}|topic:[a-z]+)$/.test(b.key || '') && (!String(b.key).startsWith('topic:') || THEMES.includes(String(b.key).slice(6)))
      : b.kind === 'category' ? assetRe.test(b.key || '') : false;
    const val = String(b.value ?? '');
    const okVal = val === '' || (b.kind === 'target' ? assetRe.test(val) : THEMES.includes(val));
    if (!okKey || !okVal) return L.json({ ok: false, error: '格式不正確：版位例如 article:mortgage-basics、event:<12 碼 id>、topic:realestate；分類須為八大主題代碼' }, 400);
    if (val === '') await q('DELETE FROM media_overrides WHERE kind=? AND key=?', b.kind, b.key).run();
    else await q('INSERT INTO media_overrides (kind, key, value, updated_by, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(kind, key) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at', b.kind, b.key, val, user.id, L.nowIso()).run();
    await audit(env, req, user.id, `media.${b.kind}${val === '' ? '.clear' : ''}`, `${b.key}=${val}`);
    return L.json({ ok: true });
  }
  if (path === 'review/decisions') {
    const rows = (await q('SELECT event_id id, decision, note, decided_at at FROM review_queue').all()).results;
    return L.json({ ok: true, decisions: rows });
  }
  if (path === 'newsletter/send' && req.method === 'POST') {
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req, 400_000);
    if (!/^issue-\d{4}-\d{2}-\d{2}$/.test(b.idempotency_key || '') || !b.html?.includes('{{UNSUB_URL}}')) return L.json({ ok: false, error: '缺少冪等鍵或退訂連結' }, 400);
    const r = await sendNewsletter(env, b); await audit(env, req, user.id, 'newsletter.send', b.idempotency_key, JSON.stringify(r));
    return L.json(r, r.ok ? 200 : 409);
  }
  if (path === 'newsletter/test' && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req, 400_000);
    const allow = (env.TEST_RECIPIENTS || '').split(',').map(L.normEmail).filter(Boolean);
    const to = L.normEmail(b.to);
    if (!allow.includes(to)) return L.json({ ok: false, error: '測試信只能寄到 TEST_RECIPIENTS 授權的測試信箱' }, 403);
    const fill = (s) => String(s || '').replaceAll('{{UNSUB_URL}}', `${site(env)}/newsletter/unsubscribe/`).replaceAll('{{PREFS_URL}}', `${site(env)}/newsletter/preferences/`).replaceAll('{{OPERATOR}}', env.OPERATOR_NAME || '待設定').replaceAll('{{CONTACT}}', env.CONTACT_EMAIL || '');
    const r = await M.sendTestEmail(env, to, { subject: b.subject, html: fill(b.html), text: fill(b.text) });
    await audit(env, req, user.id, 'newsletter.test', L.hintEmail(to), r.ok ? 'ok' : r.error);
    return L.json(r);
  }
  if (path === 'logs') {
    const [a, al, r] = await Promise.all([
      q('SELECT actor, action, target, detail, at FROM audit_logs ORDER BY at DESC LIMIT 100').all(),
      q('SELECT id, level, kind, message, at, resolved_at FROM system_alerts ORDER BY at DESC LIMIT 50').all(),
      q('SELECT id, page, category, message, status, at FROM content_reports ORDER BY at DESC LIMIT 50').all(),
    ]);
    return L.json({ ok: true, audit: a.results, alerts: al.results, reports: r.results });
  }
  if (path === 'outbox') { // 只在非正式環境可用：E2E 測試讀取確認信連結
    if (env.ENVIRONMENT === 'production') return L.json({ ok: false }, 404);
    return L.json({ ok: true, items: (await q('SELECT id, to_hint, subject, text, headers, at FROM dev_outbox ORDER BY id DESC LIMIT 50').all()).results });
  }
  return L.json({ ok: false, error: 'not found' }, 404);
}

// ---------------- 排程（Cloudflare Cron Triggers，UTC）----------------
async function scheduled(event, env) {
  const cron = event.cron;
  if (cron === '*/5 * * * *') await contentTick(env).catch((e) => console.error('renovation content', e && e.message)); // 老屋價值再造：補送還沒觸發的網站更新
  if (cron === '30 23 * * *' || cron === '*/5 * * * *') {
    // 07:30 台北時間寄送；之後每 5 分鐘接續尚未寄完的批次
    const date = L.taipeiDate();
    const pending = await env.DB.prepare("SELECT idempotency_key FROM newsletter_campaigns WHERE status='sending' ORDER BY created_at DESC LIMIT 1").first();
    if (cron === '*/5 * * * *' && !pending) return;
    if (env.FIN_DAILY_RETIRED === 'true') return; // 2026-12-15 Simon 決定：金融內容併入 SIMON HC 研究週報，不再每日寄送
    if ((await setting(env, 'send_enabled')) !== 'true') return;
    let issue;
    if (pending) issue = { idempotency_key: pending.idempotency_key };
    else {
      const r = await fetch(`${site(env)}/newsletter/data/${date}.json`, { cf: { cacheTtl: 0 } });
      if (!r.ok) { await alert(env, 'error', 'issue_missing', `找不到 ${date} 的電子報（${r.status}），今日未寄送`); return; }
      const j = await r.json();
      if (j.late) return; // 寄送時間後才補產生的網頁版不寄送
      if (!j.precheck?.ok) { await alert(env, 'error', 'precheck_failed', `${date} 電子報寄送前檢查未通過：${(j.precheck?.errors || []).join('；')}`); return; }
      issue = { idempotency_key: `issue-${date}`, date, number: j.number, subject: j.subject, html: j.html, text: j.text, web_url: j.web_url };
    }
    if (pending) {
      const c = await env.DB.prepare('SELECT * FROM newsletter_campaigns WHERE idempotency_key=?').bind(issue.idempotency_key).first();
      Object.assign(issue, { date: c.issue_date, subject: c.subject, html: c.html, text: c.text });
    }
    const res = await sendNewsletter(env, issue);
    await env.DB.prepare('INSERT INTO automation_logs (job, status, message, at) VALUES (?,?,?,?)').bind('send', res.ok ? 'ok' : 'error', JSON.stringify(res).slice(0, 500), L.nowIso()).run();
  }
  if (cron === '0 * * * *') {
    // 準時排程：GitHub Actions 的 cron 常延遲或略過，改由 Cloudflare 每小時觸發資料管線（需 GH_DISPATCH_TOKEN）
    const plan = pipelinePlan(new Date(event.scheduledTime || Date.now()));
    for (const stage of plan) {
      const res = await dispatchPipeline(env, stage);
      await env.DB.prepare('INSERT INTO automation_logs (job, status, message, at) VALUES (?,?,?,?)').bind(`dispatch:${stage}`, res.ok ? 'ok' : (res.skipped ? 'skipped' : 'error'), res.message, L.nowIso()).run();
    }
    // 獨立雲端監控：管線超過 3 小時沒有更新（Mac mini 或 GitHub Actions 中斷）就通知管理者
    const r = await fetch(`${site(env)}/status.json`, { cf: { cacheTtl: 0 } }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    const age = j?.pipeline_updated_at ? (Date.now() - Date.parse(j.pipeline_updated_at)) / 3600e3 : Infinity;
    if (age > 3) {
      const recent = await env.DB.prepare("SELECT 1 FROM system_alerts WHERE kind='pipeline_stale' AND resolved_at IS NULL AND at >= ?").bind(new Date(Date.now() - 12 * 3600e3).toISOString()).first();
      if (!recent) await alert(env, 'error', 'pipeline_stale', `資料管線已 ${Number.isFinite(age) ? age.toFixed(1) : '?'} 小時沒有更新，請檢查 GitHub Actions 或 Mac mini。`);
    }
    // 中央名單：歡迎信（開關 crm_welcome_enabled 預設關閉）
    const w = await welcomeTick(env).catch((e) => ({ ok: false, error: e.message }));
    if (!w.skipped) await env.DB.prepare('INSERT INTO automation_logs (job, status, message, at) VALUES (?,?,?,?)').bind('crm_welcome', w.ok ? 'ok' : 'error', JSON.stringify(w).slice(0, 300), L.nowIso()).run();
    const wk = await weeklyTick(env).catch((e) => ({ error: e.message }));
    if (wk.ok || wk.error) await env.DB.prepare('INSERT INTO automation_logs (job, status, message, at) VALUES (?,?,?,?)').bind('crm_weekly', wk.error ? 'error' : 'ok', JSON.stringify(wk), L.nowIso()).run();
    const mt = await crmMaintenance(env).catch((e) => ({ error: e.message }));
    if (mt.backfill || mt.expired || mt.error) await env.DB.prepare('INSERT INTO automation_logs (job, status, message, at) VALUES (?,?,?,?)').bind('crm_maintenance', mt.error ? 'error' : 'ok', JSON.stringify(mt), L.nowIso()).run();
    await env.DB.prepare('DELETE FROM crm_tokens WHERE expires_at < ?').bind(new Date(Date.now() - 7 * 864e5).toISOString()).run();
    // 清理過期 token 與舊寄件匣
    await env.DB.prepare('DELETE FROM confirmation_tokens WHERE expires_at < ?').bind(new Date(Date.now() - 7 * 864e5).toISOString()).run();
    await renovationPurge(env).catch((e) => console.error('renovation purge', e && e.message));
  }
}

// 首次啟動自動建立資料表（CREATE TABLE IF NOT EXISTS，可重複執行）；每個執行個體只檢查一次
let schemaReady = null;
async function ensureSchema(env) {
  if (!env.DB) throw new Error('D1 未綁定');
  if (!schemaReady) schemaReady = (async () => {
    const v = await env.DB.prepare("SELECT value FROM settings WHERE key='schema_version'").first().catch(() => null);
    if (v?.value === SCHEMA_VERSION) return;
    await env.DB.batch(STATEMENTS.map((s) => env.DB.prepare(s)));
    await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES ('schema_version', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").bind(SCHEMA_VERSION).run();
  })().catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

// 需要內部金鑰的功能：HASH_KEY（雜湊與簽章）、EMAIL_ENC_KEY（Email 加密）。尚未設定時回 503，不讓請求變成 500。
const hasKeys = (env) => !!(env.HASH_KEY && env.EMAIL_ENC_KEY);
const features = (env) => ({ subscribe: hasKeys(env) && M.configured(env), report: hasKeys(env), scheduler: !!env.GH_DISPATCH_TOKEN, crm: hasKeys(env), crm_email: hasKeys(env) && M.configured(env) });
function notReady(env, p) {
  const contact = env.CONTACT_EMAIL || '';
  const error = p === '/api/subscribe' ? '電子報服務即將開放，目前尚未開始寄送確認信。'
    : p === '/api/report' ? `回報功能即將開放${contact ? `，目前請來信 ${contact}` : ''}。`
    : p.startsWith('/api/admin/') ? '後台尚未完成設定：Worker 缺少內部金鑰（HASH_KEY／EMAIL_ENC_KEY），請依 DEPLOYMENT.md 完成部署設定。'
    : '此功能即將開放。';
  return L.json({ ok: false, error, code: 'not_ready' }, 503);
}

async function api(req, env, p) {
  if (p.startsWith('/api/crm/')) return cors(req, env, await crmRoute(req, env, p));
  if (p.startsWith('/api/interior/')) { // 智慧空間設計（前端在 simonhc.com/interior/）
    if (req.method === 'OPTIONS') return cors(req, env, new Response(null, { status: 204 }));
    await ensureSchema(env);
    return cors(req, env, hasKeys(env) ? await interiorApi(req, env, p) : L.json({ ok: false, code: 'not_ready', error: '名單服務尚未完成設定，暫時無法送出。' }, 503));
  }
  if (p.startsWith('/api/renewal/')) { // 老屋再生研究所（前端在 simonhc.com/old-house/）
    if (req.method === 'OPTIONS') return cors(req, env, new Response(null, { status: 204 }));
    await ensureSchema(env);
    return cors(req, env, hasKeys(env) ? await renewalApi(req, env, p) : L.json({ ok: false, code: 'not_ready', error: '名單服務尚未完成設定，暫時無法送出。' }, 503));
  }
  if (p.startsWith('/api/renovation/')) { // 老屋價值再造（前端在 simonhc.com/renovation/）
    if (req.method === 'OPTIONS') return cors(req, env, new Response(null, { status: 204 }));
    await ensureSchema(env);
    return cors(req, env, hasKeys(env) ? await renovationApi(req, env, p, audit) : L.json({ ok: false, code: 'not_ready', error: '名單服務尚未完成設定，暫時無法送出。' }, 503));
  }
  if (p.startsWith('/api/admin/crm/') || p.startsWith('/api/admin/renewal/') || p.startsWith('/api/admin/renovation/')) { // 行銷儀表板在 simonhc.com：只開放 CORS，權限仍由 Bearer token 控制
    if (req.method === 'OPTIONS') return cors(req, env, new Response(null, { status: 204 }));
    await ensureSchema(env);
    return cors(req, env, hasKeys(env) ? await admin(req, env, p.slice('/api/admin/'.length)) : notReady(env, p));
  }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  await ensureSchema(env);
  if (p === '/api/health') return L.json({ ok: true, at: L.nowIso(), features: features(env) });
  // 排程診斷（公開、唯讀）：只回傳最近 12 筆觸發紀錄的狀態與 HTTP 碼，不含任何金鑰或個資
  if (p === '/api/scheduler-status') {
    const rows = await env.DB.prepare("SELECT job, status, substr(message,1,200) AS message, at FROM automation_logs WHERE job LIKE 'dispatch:%' ORDER BY id DESC LIMIT 12").all().catch(() => ({ results: [] }));
    return L.json({ ok: true, at: L.nowIso(), scheduler: !!env.GH_DISPATCH_TOKEN, recent: rows.results || [] });
  }
  if (!hasKeys(env)) return notReady(env, p);
  if (p === '/api/subscribe' && req.method === 'POST') return subscribe(req, env);
  if (p === '/api/confirm' && req.method === 'GET') return confirm(req, env);
  if (p === '/api/unsubscribe') return oneClickUnsub(req, env);
  if (p === '/api/unsubscribe-request' && req.method === 'POST') return unsubRequest(req, env);
  if (p === '/api/preferences') return preferences(req, env);
  if (p === '/api/privacy/request' && req.method === 'POST') return privacyRequest(req, env);
  if (p === '/api/privacy/confirm') return privacyConfirm(req, env);
  if (p === '/api/report' && req.method === 'POST') return report(req, env);
  const wh = p.match(/^\/api\/webhooks\/email\/(resend|brevo)$/);
  if (wh && req.method === 'POST') return webhook(req, env, wh[1]);
  const ad = p.match(/^\/api\/admin\/(.+)$/);
  if (ad) return admin(req, env, ad[1]);
  return L.json({ ok: false, error: 'not found' }, 404);
}

// 中央名單服務（跨網域，前端在 simonhc.com）：回應一律加 CORS 標頭
async function crmRoute(req, env, p) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  await ensureSchema(env);
  if (!hasKeys(env)) return L.json({ ok: false, code: 'not_ready', error: '名單服務尚未完成設定，暫時無法送出。' }, 503);
  return crmApi(req, env, p);
}

const STATIC_ERROR = '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>暫時無法載入｜Simon 融資知識研究所</title><body style="font-family:system-ui,sans-serif;max-width:36rem;margin:15vh auto;padding:0 1rem;line-height:1.7"><h1>網頁暫時無法載入</h1><p>請稍後重新整理。若持續發生，歡迎來信告訴我們。</p></body></html>';

export default {
  async fetch(req, env, ctx) {
    const p = new URL(req.url).pathname;
    if (!p.startsWith('/api/')) {
      try { return await serveStatic(req, env, ctx); }
      catch (e) {
        console.error('static error', e && e.message);
        return new Response(STATIC_ERROR, { status: 502, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...L.SEC_HEADERS } });
      }
    }
    try {
      return await api(req, env, p);
    } catch (e) {
      console.error('worker error', e && e.message); // 不記錄請求內容，避免個資進日誌
      const r = L.json({ ok: false, error: '系統暫時無法處理，請稍後再試。' }, 500);
      return p.startsWith('/api/crm/') ? cors(req, env, r) : r;
    }
  },
  scheduled(event, env, ctx) { ctx.waitUntil(ensureSchema(env).then(() => scheduled(event, env))); },
};
