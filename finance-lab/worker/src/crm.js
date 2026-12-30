// SIMON HC 中央名單服務（V12）：跨品牌名單、同意、訂閱、興趣分群、匿名轉換事件、諮詢需求、歡迎信。
// 路徑：/api/crm/*。前端在 simonhc.com（跨網域），由 ALLOWED_ORIGINS 控制 CORS 與 CSRF。
// 不收：資產金額、負債、持股、收入、身分證、銀行帳號；試算輸入值一律留在使用者瀏覽器。
import * as L from './lib.js';
import * as M from './email.js';
import * as T from './crm-mail.js';

export const CONSENT_VERSION = '2026-12-15';
export const LIST = 'pi-weekly';
export const INTERESTS = ['hsinchu', 'real-estate', 'financing', 'risk-map', 'activation', 'stocks-etf', 'bonds', 'fcn', 'retirement', 'equipment', 'digital', 'business-ai'];
export const FORMS = ['guide', 'checkup', 'newsletter', 'landlord', 'fire', 'consult', 'hub'];
export const EVENTS = ['research_view', 'calculator_start', 'calculator_complete', 'asset_checkup_start', 'asset_checkup_complete', 'guide_download', 'guide_view',
  'newsletter_submit', 'newsletter_confirmed', 'line_click', 'brand_switch', 'consultation_request', 'facebook_click', 'unsubscribe', 'landlord_checkup_complete', 'fire_complete', 'cta_click'];
const SOURCES = ['google', 'bing', 'facebook', 'instagram', 'youtube', 'line', 'threads', 'newsletter', 'direct', 'internal', 'other'];
const PI_PAGE = (env) => (env.CRM_SITE || 'https://simonhc.com/passive-income/').replace(/\/?$/, '/');
// SIMON HC 研究週報的確認、退訂、偏好頁（全品牌共用一個入口）
const HUB = (env) => (env.CRM_HUB || 'https://simonhc.com/newsletter/').replace(/\/?$/, '/');
const api = (env) => (env.SITE_URL || 'https://finance.simonhc.com').replace(/\/$/, '');
const fromAddr = (env) => env.CRM_EMAIL_FROM || T.FROM_DEFAULT;
const clean = (s, n = 80) => String(s || '').replace(/[^\w\-./:%~]/g, '').slice(0, n) || null;
const cleanPath = (p) => (typeof p === 'string' && /^\/[\w\-./%~]*$/.test(p) && p.length < 160 ? p : null);
const allowedOrigins = (env) => String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

export function cors(req, env, res) {
  const o = req.headers.get('origin');
  if (o && allowedOrigins(env).includes(o)) {
    res.headers.set('access-control-allow-origin', o);
    res.headers.set('vary', 'origin');
    res.headers.set('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.headers.set('access-control-allow-headers', 'content-type, authorization');
    res.headers.set('access-control-max-age', '86400');
  }
  return res;
}
export function classifySource(utm, refHost) {
  const u = String(utm || '').toLowerCase();
  if (SOURCES.includes(u)) return u;
  if (/^(fb|meta)$/.test(u)) return 'facebook';
  if (u) return 'other';
  const h = String(refHost || '').toLowerCase();
  if (!h) return 'direct';
  if (/simonhc\.com$/.test(h)) return 'internal';
  if (/google\./.test(h)) return 'google';
  if (/bing\.com|duckduckgo|yahoo/.test(h)) return 'bing';
  if (/facebook\.com|fb\.me|fb\.com/.test(h)) return 'facebook';
  if (/instagram\.com/.test(h)) return 'instagram';
  if (/youtube\.com|youtu\.be/.test(h)) return 'youtube';
  if (/line\.me|lin\.ee/.test(h)) return 'line';
  if (/threads\.net/.test(h)) return 'threads';
  return 'other';
}
async function links(env, cid) {
  const unsub = await L.signSub(env, cid, 'crm-unsub'), prefs = await L.signSub(env, cid, 'crm-prefs');
  return {
    unsub: `${api(env)}/api/crm/unsubscribe?t=${encodeURIComponent(unsub)}`,
    unsubPage: `${HUB(env)}?s=unsub&t=${encodeURIComponent(unsub)}`,
    prefs: `${HUB(env)}?s=prefs&t=${encodeURIComponent(prefs)}`,
  };
}
async function logDelivery(env, { campaign = null, cid = null, kind, r }) {
  await env.DB.prepare('INSERT INTO email_delivery_logs (campaign_id, contact_id, kind, status, provider_message_id, error, at) VALUES (?,?,?,?,?,?,?)')
    .bind(campaign, cid, kind, r?.ok ? 'sent' : 'failed', r?.id || null, r?.ok ? null : String(r?.error || 'unknown').slice(0, 300), L.nowIso()).run();
}
async function audit(env, req, actor, action, target = '', detail = '') {
  await env.DB.prepare('INSERT INTO audit_logs (actor, action, target, detail, ip_hash, at) VALUES (?,?,?,?,?,?)').bind(actor, action, target, String(detail).slice(0, 500), req ? await L.ipHash(env, req) : null, L.nowIso()).run();
}
const emailReady = (env) => M.configured(env); // 正式環境沒有金鑰時 providerName 回 none → false；不假裝寄出

async function upsertContact(env, req, email, b, brand) {
  const eh = await L.emailHash(env, email), now = L.nowIso();
  let c = await env.DB.prepare('SELECT * FROM contacts WHERE email_hash=?').bind(eh).first();
  const name = String(b.name || '').trim().slice(0, 40);
  if (!c) {
    c = { contact_id: L.uid(), email_status: 'unverified', created: true };
    await env.DB.prepare(`INSERT INTO contacts (contact_id, email_hash, email_enc, email_hint, name_enc, first_brand, first_page, utm_source, utm_medium, utm_campaign, last_activity_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(c.contact_id, eh, await L.encrypt(env, email), L.hintEmail(email), name ? await L.encrypt(env, name) : null, brand, cleanPath(b.page),
      clean(b.utm?.source, 40), clean(b.utm?.medium, 40), clean(b.utm?.campaign, 60), now, now, now).run();
  } else {
    await env.DB.prepare('UPDATE contacts SET last_activity_at=?, updated_at=?, name_enc=COALESCE(?, name_enc) WHERE contact_id=?').bind(now, now, name ? await L.encrypt(env, name) : null, c.contact_id).run();
  }
  await env.DB.prepare('INSERT INTO lead_sources (contact_id, brand_id, page, form, utm_source, utm_medium, utm_campaign, referrer_host, at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(c.contact_id, brand, cleanPath(b.page), FORMS.includes(b.form) ? b.form : 'newsletter', clean(b.utm?.source, 40), clean(b.utm?.medium, 40), clean(b.utm?.campaign, 60), clean(b.ref, 80), now).run();
  const tags = (Array.isArray(b.interests) ? b.interests : []).filter((t) => INTERESTS.includes(t)).slice(0, INTERESTS.length);
  if (tags.length) await env.DB.batch(tags.map((t) => env.DB.prepare('INSERT OR IGNORE INTO interest_tags (contact_id, tag, source, at) VALUES (?,?,\'self\',?)').bind(c.contact_id, t, now)));
  return c;
}
const consent = async (env, req, cid, purpose, action, brand, page) => env.DB.prepare('INSERT INTO consents (contact_id, purpose, action, consent_version, brand_id, page, ip_hash, ua_hash, at) VALUES (?,?,?,?,?,?,?,?,?)')
  .bind(cid, purpose, action, CONSENT_VERSION, brand, cleanPath(page), req ? await L.ipHash(env, req) : null, req ? await L.uaHash(env, req) : null, L.nowIso()).run();
async function bumpEvent(env, brand, event, source) {
  const day = L.taipeiDate();
  await env.DB.prepare('INSERT INTO lead_events (k, day, brand_id, event, source, n) VALUES (?,?,?,?,?,1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(`${day}:${brand}:${event}:${source}`, day, brand, event, source).run();
}
async function brandOk(env, brand) {
  if (typeof brand !== 'string' || !/^[a-z-]{2,30}$/.test(brand)) return false;
  return !!(await env.DB.prepare('SELECT 1 FROM brand_registry WHERE brand_id=? AND public=1').bind(brand).first());
}
async function issue(env, cid, purpose, hours = 48) {
  const raw = L.randomToken();
  await env.DB.prepare('INSERT INTO crm_tokens (token_hash, contact_id, list_id, purpose, expires_at, created_at) VALUES (?,?,?,?,?,?)').bind(await L.sha256(raw), cid, LIST, purpose, new Date(Date.now() + hours * 3600e3).toISOString(), L.nowIso()).run();
  return raw;
}
async function sendConfirm(env, cid, email) {
  const tok = await issue(env, cid, 'confirm');
  const m = T.confirmMail(`${api(env)}/api/crm/confirm?token=${encodeURIComponent(tok)}`);
  const r = await M.sendOne(env, { ...m, to: email, from: fromAddr(env) });
  await logDelivery(env, { cid, kind: 'confirm', r });
  return r;
}

// 研究手冊寄送：同一個 Email 24 小時內只寄一次；寄信服務未開通時回 'unavailable'（頁面仍直接提供手冊連結）
async function sendGuide(env, cid, email) {
  if (!emailReady(env)) return 'unavailable';
  const recent = await env.DB.prepare("SELECT COUNT(*) n FROM email_delivery_logs WHERE contact_id=? AND kind='guide' AND at > ?").bind(cid, new Date(Date.now() - 864e5).toISOString()).first();
  if (recent.n > 0) return 'already_sent';
  const r = await M.sendOne(env, { ...T.guideMail(), to: email, from: fromAddr(env) });
  await logDelivery(env, { cid, kind: 'guide', r });
  return r.ok ? 'sent' : 'failed';
}

// Google 帳號一鍵帶入 Email：只用來證明「這個信箱是本人的」（等同完成雙重確認），只取 email，不存姓名、頭像或 Google ID。
export async function verifyGoogle(env, cred) {
  const cid = env.GOOGLE_CLIENT_ID;
  if (!cid || typeof cred !== 'string' || cred.length > 4000) return null;
  if (env.ENVIRONMENT === 'development' && cred.startsWith('test.')) { // 本機測試用（未簽章的假憑證），正式環境不接受
    try { const j = JSON.parse(atob(cred.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return { email: L.normEmail(j.email), iat: Number(j.iat) || 0 }; } catch { return null; }
  }
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred));
    if (!r.ok) return null;
    const j = await r.json();
    if (j.aud !== cid || !['accounts.google.com', 'https://accounts.google.com'].includes(j.iss) || String(j.email_verified) !== 'true' || Number(j.exp) * 1000 < Date.now()) return null;
    return { email: L.normEmail(j.email), iat: Number(j.iat) || 0 };
  } catch { return null; }
}

// ---------- 公開 API ----------
async function lead(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `crm:${ip}`, 8, 600)) return L.json({ ok: false, error: '送出次數過多，請 10 分鐘後再試。' }, 429);
  let b; try { b = await L.readJson(req, 8000); } catch { return L.json({ ok: false, error: '格式錯誤' }, 400); }
  const brand = String(b.brand || 'passive-income');
  const elapsed = Date.now() - Number(b.t || 0);
  if (b.website || !(elapsed > 2500 && elapsed < 864e5)) return L.json({ ok: true, marketing: 'not_requested', guide_url: b.form === 'guide' ? `${PI_PAGE(env)}guide/` : undefined }); // 蜜罐或送出太快：看起來成功但不保存
  const email = L.normEmail(b.email);
  if (!L.EMAIL_RE.test(email) || email.length > 254) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  if (!(await brandOk(env, brand))) return L.json({ ok: false, error: '品牌不存在' }, 400);
  let gv = false;
  if (b.google_credential) {
    const g = await verifyGoogle(env, b.google_credential);
    if (!g || g.email !== email) return L.json({ ok: false, code: 'google_invalid', error: 'Google 帳號驗證失敗，請重新按「使用 Google 帳號」或改用手動輸入 Email。' }, 400);
    gv = true;
  }
  const form = FORMS.includes(b.form) ? b.form : 'newsletter';
  const wantsMarketing = b.marketing === true;
  if (form === 'newsletter' && !wantsMarketing) return L.json({ ok: false, error: '請勾選同意收到研究週報，才能訂閱。' }, 400);
  if (form === 'guide' && b.guide_consent !== true) return L.json({ ok: false, error: '請勾選同意以 Email 寄送手冊與相關通知。' }, 400);
  const c = await upsertContact(env, req, email, b, brand);
  const out = { ok: true };
  if (form === 'guide') {
    await consent(env, req, c.contact_id, 'guide_delivery', 'granted', brand, b.page); out.guide_url = `${PI_PAGE(env)}guide/full/`;
    out.guide_mail = await sendGuide(env, c.contact_id, email);
  }
  if (!wantsMarketing) { out.marketing = 'not_requested'; return L.json(out); }
  const sub = await env.DB.prepare('SELECT status FROM subscriptions WHERE contact_id=? AND list_id=?').bind(c.contact_id, LIST).first();
  if (sub?.status === 'active') { out.marketing = 'already_active'; return L.json(out); }
  if (sub?.status === 'complained') { out.marketing = 'pending_confirm'; return L.json(out); } // 曾投訴者不再寄送，回應不透露
  const now = L.nowIso();
  await env.DB.prepare(`INSERT INTO subscriptions (contact_id, list_id, brand_id, status, requested_at, updated_at) VALUES (?,?,?, 'pending', ?, ?)
    ON CONFLICT(contact_id, list_id) DO UPDATE SET status='pending', updated_at=excluded.updated_at, requested_at=excluded.requested_at`).bind(c.contact_id, LIST, brand, now, now).run();
  await consent(env, req, c.contact_id, 'marketing_email', 'granted', brand, b.page);
  await bumpEvent(env, brand, 'newsletter_submit', classifySource(b.utm?.source, b.ref));
  if (gv) { // Google 已驗證信箱屬於本人：直接完成訂閱，不必再寄確認信
    await env.DB.batch([
      env.DB.prepare("UPDATE subscriptions SET status='active', confirmed_at=?, unsubscribed_at=NULL, welcome_step=-1, updated_at=? WHERE contact_id=? AND list_id=?").bind(now, now, c.contact_id, LIST),
      env.DB.prepare("UPDATE contacts SET email_status='confirmed', last_activity_at=?, updated_at=? WHERE contact_id=?").bind(now, now, c.contact_id),
    ]);
    await consent(env, req, c.contact_id, 'marketing_email', 'confirmed', brand, b.page);
    await bumpEvent(env, brand, 'newsletter_confirmed', 'google');
    await welcomeTick(env, { contact: c.contact_id }).catch(() => {});
    out.marketing = 'confirmed_google'; return L.json(out);
  }
  if (!emailReady(env)) { out.marketing = 'pending_email_service'; return L.json(out); }
  const recent = await env.DB.prepare("SELECT COUNT(*) n FROM email_delivery_logs WHERE contact_id=? AND kind='confirm' AND at > ?").bind(c.contact_id, new Date(Date.now() - 10 * 60e3).toISOString()).first();
  if (recent.n > 0) { out.marketing = 'confirm_sent'; return L.json(out); }   // 10 分鐘內不重寄
  const r = await sendConfirm(env, c.contact_id, email);
  out.marketing = r.ok ? 'confirm_sent' : 'confirm_failed';
  return L.json(out, r.ok ? 200 : 502);
}

// 其他品牌表單（如老屋再生研究所）共用：建立／更新聯絡人；勾選行銷同意時加入中央名單（待雙重確認）。回傳 { contact_id, marketing }
export async function subscribeFromForm(env, req, email, b, brand, wantsMarketing) {
  const c = await upsertContact(env, req, email, b, brand);
  if (!wantsMarketing) return { contact_id: c.contact_id, marketing: 'not_requested' };
  const sub = await env.DB.prepare('SELECT status FROM subscriptions WHERE contact_id=? AND list_id=?').bind(c.contact_id, LIST).first();
  if (sub?.status === 'active') return { contact_id: c.contact_id, marketing: 'already_active' };
  if (sub?.status === 'complained') return { contact_id: c.contact_id, marketing: 'pending_confirm' };
  const now = L.nowIso();
  await env.DB.prepare(`INSERT INTO subscriptions (contact_id, list_id, brand_id, status, requested_at, updated_at) VALUES (?,?,?, 'pending', ?, ?)
    ON CONFLICT(contact_id, list_id) DO UPDATE SET status='pending', updated_at=excluded.updated_at, requested_at=excluded.requested_at`).bind(c.contact_id, LIST, brand, now, now).run();
  await consent(env, req, c.contact_id, 'marketing_email', 'granted', brand, b.page);
  await bumpEvent(env, brand, 'newsletter_submit', classifySource(b.utm?.source, b.ref));
  if (!emailReady(env)) return { contact_id: c.contact_id, marketing: 'pending_email_service' };
  const recent = await env.DB.prepare("SELECT COUNT(*) n FROM email_delivery_logs WHERE contact_id=? AND kind='confirm' AND at > ?").bind(c.contact_id, new Date(Date.now() - 10 * 60e3).toISOString()).first();
  if (recent.n > 0) return { contact_id: c.contact_id, marketing: 'confirm_sent' };
  const r = await sendConfirm(env, c.contact_id, email);
  return { contact_id: c.contact_id, marketing: r.ok ? 'confirm_sent' : 'confirm_failed' };
}

async function confirm(req, env) {
  const url = new URL(req.url), page = (s) => L.redirect(`${HUB(env)}?s=${s}`);
  const raw = url.searchParams.get('token') || '';
  if (!raw || raw.length > 100) return page('invalid');
  const h = await L.sha256(raw);
  const t = await env.DB.prepare("SELECT * FROM crm_tokens WHERE token_hash=? AND purpose='confirm'").bind(h).first();
  if (!t) return page('invalid');
  if (t.used_at) return page('already');
  if (t.expires_at < L.nowIso()) return page('expired');
  const now = L.nowIso();
  await env.DB.batch([
    env.DB.prepare('UPDATE crm_tokens SET used_at=? WHERE token_hash=?').bind(now, h),
    env.DB.prepare("UPDATE subscriptions SET status='active', confirmed_at=?, unsubscribed_at=NULL, welcome_step=-1, updated_at=? WHERE contact_id=? AND list_id=?").bind(now, now, t.contact_id, LIST),
    env.DB.prepare("UPDATE contacts SET email_status='confirmed', last_activity_at=?, updated_at=? WHERE contact_id=?").bind(now, now, t.contact_id),
  ]);
  const sb = await env.DB.prepare('SELECT brand_id FROM subscriptions WHERE contact_id=? AND list_id=?').bind(t.contact_id, LIST).first();
  await consent(env, req, t.contact_id, 'marketing_email', 'confirmed', sb?.brand_id || 'passive-income', null);
  await bumpEvent(env, sb?.brand_id || 'passive-income', 'newsletter_confirmed', 'newsletter');
  await welcomeTick(env, { contact: t.contact_id }).catch(() => {}); // 第 0 天歡迎信（開關開啟時）
  return page('confirmed');
}

async function doUnsub(env, cid, method) {
  const now = L.nowIso();
  const r = await env.DB.prepare("UPDATE subscriptions SET status='unsubscribed', unsubscribed_at=?, updated_at=? WHERE contact_id=? AND list_id=? AND status IN ('active','pending')").bind(now, now, cid, LIST).run();
  await env.DB.prepare('INSERT INTO unsubscribe_records (contact_id, list_id, method, at) VALUES (?,?,?,?)').bind(cid, LIST, method, now).run();
  await env.DB.prepare("INSERT INTO consents (contact_id, purpose, action, consent_version, at) VALUES (?, 'marketing_email', 'withdrawn', ?, ?)").bind(cid, CONSENT_VERSION, now).run();
  await bumpEvent(env, 'passive-income', 'unsubscribe', 'newsletter');
  return r.meta?.changes > 0;
}
async function unsubscribe(req, env) {
  const url = new URL(req.url), t = url.searchParams.get('t');
  if (req.method === 'GET') return L.redirect(`${HUB(env)}?s=unsub&t=${encodeURIComponent(t || '')}`); // 掃描器預取不執行退訂
  const cid = await L.verifySub(env, t, 'crm-unsub');
  if (!cid) return L.json({ ok: false, error: '退訂連結無效' }, 400);
  await doUnsub(env, cid, url.searchParams.get('m') === 'page' ? 'link' : 'one_click');
  return L.json({ ok: true, message: '已取消訂閱，之後不會再寄送研究週報與歡迎信。' });
}
async function preferences(req, env) {
  const url = new URL(req.url);
  const cid = await L.verifySub(env, url.searchParams.get('t'), 'crm-prefs');
  if (!cid) return L.json({ ok: false, error: '連結無效' }, 400);
  const c = await env.DB.prepare('SELECT email_hint FROM contacts WHERE contact_id=?').bind(cid).first();
  if (!c) return L.json({ ok: false, error: '找不到資料' }, 404);
  if (req.method === 'GET') {
    const tags = (await env.DB.prepare('SELECT tag FROM interest_tags WHERE contact_id=?').bind(cid).all()).results.map((r) => r.tag);
    const s = await env.DB.prepare('SELECT status, frequency FROM subscriptions WHERE contact_id=? AND list_id=?').bind(cid, LIST).first();
    return L.json({ ok: true, email: c.email_hint, status: s?.status || 'none', frequency: s?.frequency || 'weekly', interests: tags, all: INTERESTS });
  }
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  const b = await L.readJson(req, 2000).catch(() => ({}));
  const tags = (Array.isArray(b.interests) ? b.interests : []).filter((t) => INTERESTS.includes(t));
  const now = L.nowIso();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM interest_tags WHERE contact_id=?').bind(cid),
    ...tags.map((t) => env.DB.prepare("INSERT INTO interest_tags (contact_id, tag, source, at) VALUES (?,?,'self',?)").bind(cid, t, now)),
    env.DB.prepare("UPDATE subscriptions SET frequency=?, updated_at=? WHERE contact_id=? AND list_id=?").bind(b.frequency === 'monthly' ? 'monthly' : 'weekly', now, cid, LIST),
  ]);
  if (b.unsubscribe === true) await doUnsub(env, cid, 'preferences');
  return L.json({ ok: true, message: b.unsubscribe === true ? '已取消訂閱。' : '偏好已儲存。' });
}
async function consult(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `crmc:${await L.ipHash(env, req)}`, 3, 3600)) return L.json({ ok: false, error: '送出次數過多，請稍後再試。' }, 429);
  const b = await L.readJson(req, 4000).catch(() => ({}));
  if (b.website || !(Date.now() - Number(b.t || 0) > 3000)) return L.json({ ok: true });
  const email = L.normEmail(b.email);
  const topics = ['asset-activation', 'real-estate', 'research-request', 'course', 'media', 'other'];
  const msg = String(b.message || '').trim();
  if (!L.EMAIL_RE.test(email)) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  if (!topics.includes(b.topic) || msg.length < 10 || msg.length > 1500) return L.json({ ok: false, error: '請選擇主題並填寫 10–1500 字說明。' }, 400);
  if (b.consent !== true) return L.json({ ok: false, error: '請勾選同意，我們才能回覆你。' }, 400);
  if (/\b[A-Z]\d{9}\b/.test(msg) || /\d{10,16}/.test(msg.replace(/[\s-]/g, ''))) return L.json({ ok: false, error: '請不要填寫身分證字號、帳號或卡號等資料。' }, 400);
  const brand = (await brandOk(env, b.brand)) ? b.brand : 'passive-income';
  const c = await upsertContact(env, req, email, { ...b, form: 'consult' }, brand);
  await consent(env, req, c.contact_id, 'consultation', 'granted', brand, b.page);
  await env.DB.prepare('INSERT INTO consultation_requests (id, contact_id, brand_id, topic, message, at) VALUES (?,?,?,?,?,?)').bind(L.uid(), c.contact_id, brand, b.topic, await L.encrypt(env, msg), L.nowIso()).run();
  await bumpEvent(env, brand, 'consultation_request', classifySource(b.utm?.source, b.ref));
  if (env.ADMIN_ALERT_EMAIL && emailReady(env)) await M.sendOne(env, { to: env.ADMIN_ALERT_EMAIL, from: fromAddr(env), subject: `[新諮詢需求] ${b.topic}`, html: `<p>收到一筆新的諮詢需求（${brand}），請登入後台查看。</p>`, text: `收到一筆新的諮詢需求（${brand}），請登入後台查看。` }).catch(() => {});
  return L.json({ ok: true, message: '已收到你的需求。我們會以 Email 回覆；本站不提供個別金融商品買賣建議。' });
}
async function event(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  const ua = req.headers.get('user-agent') || '';
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(ua)) return L.json({ ok: true });
  if (await L.limited(req, `crme:${await L.ipHash(env, req)}`, 60, 60)) return L.json({ ok: false }, 429);
  const b = await L.readJson(req, 600).catch(() => ({}));
  if (!EVENTS.includes(b.e)) return L.json({ ok: false }, 400);
  const brand = (await brandOk(env, b.brand)) ? b.brand : 'passive-income';
  await bumpEvent(env, brand, b.e, classifySource(b.src, b.ref)); // 只記：日期、品牌、事件名稱、來源類別
  return L.json({ ok: true });
}
async function privacy(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `crmp:${await L.ipHash(env, req)}`, 3, 3600)) return L.json({ ok: false, error: '嘗試次數過多' }, 429);
  const b = await L.readJson(req, 1000).catch(() => ({}));
  const email = L.normEmail(b.email), type = b.type === 'delete' ? 'privacy_delete' : 'privacy_access';
  if (!L.EMAIL_RE.test(email)) return L.json({ ok: false, error: '請輸入正確的 Email。' }, 400);
  if (!emailReady(env)) return L.json({ ok: false, code: 'email_not_ready', error: `寄信服務尚未開通，請直接來信 ${env.CONTACT_EMAIL || ''} 申請，我們會在核對身分後處理。` }, 503);
  const c = await env.DB.prepare('SELECT contact_id FROM contacts WHERE email_hash=?').bind(await L.emailHash(env, email)).first();
  if (c) {
    const tok = await issue(env, c.contact_id, type);
    const link = `${api(env)}/api/crm/privacy/confirm?type=${type}&token=${encodeURIComponent(tok)}`;
    const r = await M.sendOne(env, { to: email, from: fromAddr(env), subject: type === 'privacy_delete' ? '確認刪除你在 Simon HC 的個人資料' : '確認查詢你在 Simon HC 的個人資料', html: `<p>請點下方連結完成申請（48 小時內有效）：</p><p><a href="${link}">${link}</a></p><p>若非本人申請，請忽略。</p>`, text: `請開啟以下連結完成申請（48 小時內有效）：\n${link}\n若非本人申請，請忽略。` });
    await logDelivery(env, { cid: c.contact_id, kind: type, r });
  }
  return L.json({ ok: true, message: '若此 Email 有資料，我們已寄出確認信。' });
}
async function privacyConfirm(req, env) {
  const url = new URL(req.url), type = url.searchParams.get('type') === 'privacy_delete' ? 'privacy_delete' : 'privacy_access';
  const raw = url.searchParams.get('token') || '', h = await L.sha256(raw);
  const t = await env.DB.prepare('SELECT * FROM crm_tokens WHERE token_hash=? AND purpose=?').bind(h, type).first();
  const page = (s) => L.redirect(`${PI_PAGE(env)}privacy/?request=${s}`);
  if (!t || t.used_at || t.expires_at < L.nowIso()) return page('invalid');
  await env.DB.prepare('UPDATE crm_tokens SET used_at=? WHERE token_hash=?').bind(L.nowIso(), h).run();
  const c = await env.DB.prepare('SELECT * FROM contacts WHERE contact_id=?').bind(t.contact_id).first();
  if (!c || c.email_status === 'deleted') return page('invalid');
  const email = await L.decrypt(env, c.email_enc);
  if (type === 'privacy_access') {
    const tags = (await env.DB.prepare('SELECT tag FROM interest_tags WHERE contact_id=?').bind(c.contact_id).all()).results.map((r) => r.tag);
    const cs = (await env.DB.prepare('SELECT purpose, action, consent_version, brand_id, at FROM consents WHERE contact_id=? ORDER BY at').bind(c.contact_id).all()).results;
    const subs = (await env.DB.prepare('SELECT list_id, status, requested_at, confirmed_at, unsubscribed_at FROM subscriptions WHERE contact_id=?').bind(c.contact_id).all()).results;
    const lines = [`Email：${email}`, `建立時間：${c.created_at}`, `首次來源：${c.first_brand || '—'} ${c.first_page || ''}`, `興趣：${tags.join('、') || '—'}`, '訂閱：', ...subs.map((s) => `  ${s.list_id} ${s.status}（申請 ${s.requested_at}${s.confirmed_at ? `，確認 ${s.confirmed_at}` : ''}）`), '同意紀錄：', ...cs.map((r) => `  ${r.at} ${r.purpose} ${r.action}（版本 ${r.consent_version}）`)];
    await M.sendOne(env, { to: email, from: fromAddr(env), subject: '你在 Simon HC 的個人資料', html: `<pre style="font-family:inherit;white-space:pre-wrap">${lines.join('\n')}</pre>`, text: lines.join('\n') });
    return page('access_sent');
  }
  await doUnsub(env, c.contact_id, 'privacy_delete').catch(() => {});
  await env.DB.batch([
    env.DB.prepare("UPDATE contacts SET email_enc='', email_hint='（已刪除）', name_enc=NULL, line_contact_enc=NULL, email_status='deleted', updated_at=? WHERE contact_id=?").bind(L.nowIso(), c.contact_id),
    env.DB.prepare('DELETE FROM interest_tags WHERE contact_id=?').bind(c.contact_id),
    env.DB.prepare("UPDATE consultation_requests SET message=NULL, status='deleted' WHERE contact_id=?").bind(c.contact_id),
    env.DB.prepare("INSERT INTO consents (contact_id, purpose, action, consent_version, at) VALUES (?, 'privacy', 'deleted', ?, ?)").bind(c.contact_id, CONSENT_VERSION, L.nowIso()),
  ]);
  await audit(env, req, 'self', 'crm_privacy_delete', c.contact_id);
  return page('deleted');
}
// 週報寄送狀態的唯一來源：融資站 /newsletter/、存檔頁與 simonhc.com 週報頁都讀這裡（不含任何個資）
async function status(env) {
  const get = async (k) => (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first())?.value;
  const last = await env.DB.prepare("SELECT campaign_id, MAX(at) AS at, COUNT(*) AS n FROM email_delivery_logs WHERE kind='weekly' AND status='sent' GROUP BY campaign_id ORDER BY at DESC LIMIT 1").first().catch(() => null);
  const ready = emailReady(env), auto = (await get('crm_weekly_auto')) === 'true', paused = (await get('crm_weekly_paused')) === 'true';
  const weekly = !ready ? 'no_email_service' : !auto ? 'awaiting_approval' : paused ? 'paused' : 'scheduled';
  return L.json({ ok: true, lead_capture: true, email_ready: ready, provider: M.providerName(env), welcome_enabled: (await get('crm_welcome_enabled')) === 'true',
    weekly, weekly_schedule: '每週六 08:00（台灣時間）', last_weekly: last?.campaign_id ? { issue: last.campaign_id.replace('hc-weekly-', ''), at: last.at } : null,
    consent_version: CONSENT_VERSION, google_client_id: env.GOOGLE_CLIENT_ID || null });
}

// ---------- 歡迎信（每小時排程；開關 crm_welcome_enabled 預設關閉）----------
export async function welcomeTick(env, { contact = null, limit = 200 } = {}) {
  if ((await env.DB.prepare("SELECT value FROM settings WHERE key='crm_welcome_enabled'").first())?.value !== 'true') return { ok: false, skipped: '歡迎信開關未開啟' };
  if (!emailReady(env)) return { ok: false, skipped: '郵件服務尚未設定' };
  const rows = (await env.DB.prepare(`SELECT s.contact_id, s.welcome_step, s.confirmed_at, c.email_enc FROM subscriptions s JOIN contacts c ON c.contact_id=s.contact_id
    WHERE s.list_id=? AND s.status='active' AND c.email_status='confirmed' AND s.welcome_step < 6 ${contact ? 'AND s.contact_id=?' : ''} LIMIT ?`).bind(...(contact ? [LIST, contact, limit] : [LIST, limit])).all()).results;
  let sent = 0;
  for (const r of rows) {
    const next = r.welcome_step + 1, due = Date.parse(r.confirmed_at) + T.WELCOME_DAYS[next] * 864e5;
    if (Date.now() < due) continue;
    const tags = (await env.DB.prepare('SELECT tag FROM interest_tags WHERE contact_id=?').bind(r.contact_id).all()).results.map((x) => x.tag);
    const l = await links(env, r.contact_id);
    const m = T.wrapMarketing(env, l, '研究週報', T.welcomeMail(next, tags));
    // 先推進序號再寄，避免排程重疊造成重複寄送（寄送失敗會記錄，不會重寄同一封）
    const claim = await env.DB.prepare('UPDATE subscriptions SET welcome_step=?, updated_at=? WHERE contact_id=? AND list_id=? AND welcome_step=?').bind(next, L.nowIso(), r.contact_id, LIST, r.welcome_step).run();
    if (!claim.meta?.changes) continue;
    const res = await M.sendOne(env, { to: await L.decrypt(env, r.email_enc), from: fromAddr(env), subject: m.subject, html: m.html, text: m.text, headers: M.listHeaders(l.unsub, env.UNSUB_MAILTO) });
    await logDelivery(env, { campaign: m.campaign, cid: r.contact_id, kind: 'welcome', r: res });
    if (res.ok) sent++;
  }
  return { ok: true, sent };
}

// ---------- 每小時維護：補寄確認信、清除逾期未確認的申請 ----------
export async function crmMaintenance(env) {
  const out = { backfill: 0, expired: 0 };
  if (emailReady(env)) {
    // 寄信服務開通前送出的申請：開通後補寄確認信（每次最多 50 封）
    const rows = (await env.DB.prepare(`SELECT s.contact_id, c.email_enc FROM subscriptions s JOIN contacts c ON c.contact_id=s.contact_id
      WHERE s.list_id=? AND s.status='pending' AND c.email_status != 'deleted' AND NOT EXISTS (SELECT 1 FROM email_delivery_logs d WHERE d.contact_id=s.contact_id AND d.kind='confirm' AND d.at >= s.requested_at) LIMIT 50`).bind(LIST).all()).results;
    for (const r of rows) { const res = await sendConfirm(env, r.contact_id, await L.decrypt(env, r.email_enc)); if (res.ok) out.backfill++; }
  }
  // 寄出確認信 30 天仍未確認：刪除訂閱申請
  const cut = new Date(Date.now() - 30 * 864e5).toISOString();
  const d = await env.DB.prepare(`DELETE FROM subscriptions WHERE list_id=? AND status='pending' AND requested_at < ? AND EXISTS (SELECT 1 FROM email_delivery_logs d WHERE d.contact_id=subscriptions.contact_id AND d.kind='confirm' AND d.at < ?)`).bind(LIST, cut, cut).run();
  out.expired = d.meta?.changes || 0;
  return out;
}

// ---------- Webhook：退信與投訴同步到中央名單 ----------
export async function handleCrmEvent(env, e) {
  if (!e.messageId) return;
  const d = await env.DB.prepare('SELECT contact_id FROM email_delivery_logs WHERE provider_message_id=?').bind(e.messageId).first();
  if (!d?.contact_id) return;
  await env.DB.prepare('INSERT INTO email_delivery_logs (contact_id, kind, status, provider_message_id, at) VALUES (?,?,?,?,?)').bind(d.contact_id, 'event', e.type, e.messageId, L.nowIso()).run();
  if (e.type === 'complained' || (e.type === 'bounced' && e.hard)) {
    const st = e.type === 'complained' ? 'complained' : 'bounced';
    await env.DB.batch([
      env.DB.prepare('UPDATE subscriptions SET status=?, updated_at=? WHERE contact_id=?').bind(st, L.nowIso(), d.contact_id),
      env.DB.prepare('UPDATE contacts SET email_status=?, updated_at=? WHERE contact_id=?').bind(st, L.nowIso(), d.contact_id),
      env.DB.prepare('INSERT INTO unsubscribe_records (contact_id, list_id, method, at) VALUES (?,?,?,?)').bind(d.contact_id, LIST, st, L.nowIso()),
    ]);
  }
}

// ---------- 後台（沿用既有 Bearer 權限：owner／editor／viewer）----------
export async function crmAdmin(req, env, path, user) {
  const can = (r) => ({ owner: 3, editor: 2, viewer: 1 })[user.role] >= ({ owner: 3, editor: 2, viewer: 1 })[r];
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  if (path === 'stats') {
    const since = new URL(req.url).searchParams.get('since') || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const one = async (sql, ...a) => Object.values((await q(sql, ...a).first()) || { n: 0 })[0] || 0;
    const subs = (await q('SELECT status, COUNT(*) n FROM subscriptions WHERE list_id=? GROUP BY status', LIST).all()).results;
    const ev = (await q('SELECT day, event, source, SUM(n) n FROM lead_events WHERE day >= ? GROUP BY day, event, source ORDER BY day', since).all()).results;
    const srcs = (await q('SELECT COALESCE(utm_source, referrer_host, \'direct\') src, form, COUNT(*) n FROM lead_sources WHERE at >= ? GROUP BY src, form', since).all()).results;
    const tags = (await q("SELECT t.tag, COUNT(*) n FROM interest_tags t JOIN subscriptions s ON s.contact_id=t.contact_id AND s.status='active' GROUP BY t.tag").all()).results;
    const mail = (await q('SELECT kind, status, COUNT(*) n FROM email_delivery_logs WHERE at >= ? GROUP BY kind, status', since).all()).results;
    const unsub = (await q('SELECT method, COUNT(*) n FROM unsubscribe_records WHERE at >= ? GROUP BY method', since).all()).results;
    return L.json({ ok: true, since, contacts: await one('SELECT COUNT(*) n FROM contacts WHERE email_status != \'deleted\''), subscriptions: subs, events: ev, lead_sources: srcs, interests: tags, email: mail, unsubscribes: unsub,
      consultations: await one("SELECT COUNT(*) n FROM consultation_requests WHERE status != 'deleted'"), email_ready: emailReady(env) });
  }
  if (path === 'contacts') {
    const rows = (await q(`SELECT c.contact_id, c.email_hint, c.first_brand, c.first_page, c.utm_source, c.email_status, c.created_at, c.last_activity_at, s.status sub_status,
      (SELECT group_concat(tag) FROM interest_tags t WHERE t.contact_id=c.contact_id) interests FROM contacts c LEFT JOIN subscriptions s ON s.contact_id=c.contact_id AND s.list_id=? ORDER BY c.created_at DESC LIMIT 500`, LIST).all()).results;
    return L.json({ ok: true, items: rows }); // 只顯示遮罩後 Email
  }
  if (path === 'consultations') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const rows = (await q("SELECT r.id, r.brand_id, r.topic, r.message, r.status, r.at, c.email_hint FROM consultation_requests r LEFT JOIN contacts c ON c.contact_id=r.contact_id WHERE r.status != 'deleted' ORDER BY r.at DESC LIMIT 200").all()).results;
    for (const r of rows) r.message = r.message ? await L.decrypt(env, r.message).catch(() => '（無法解密）') : null;
    await audit(env, req, user.id, 'crm_view_consultations', '', String(rows.length));
    return L.json({ ok: true, items: rows });
  }
  if (path === 'export') {
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const rows = (await q("SELECT c.contact_id, c.email_enc, c.first_brand, c.created_at, s.status, s.confirmed_at FROM contacts c JOIN subscriptions s ON s.contact_id=c.contact_id AND s.list_id=? WHERE s.status='active'", LIST).all()).results;
    const lines = ['email,first_brand,created_at,confirmed_at'];
    for (const r of rows) lines.push([await L.decrypt(env, r.email_enc), r.first_brand, r.created_at, r.confirmed_at].join(','));
    await audit(env, req, user.id, 'crm_export', LIST, String(rows.length));
    return new Response(lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', ...L.SEC_HEADERS } });
  }
  if (path === 'settings' && req.method === 'POST') {
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req, 500).catch(() => ({}));
    const KEYS = { welcome_enabled: 'crm_welcome_enabled', weekly_auto: 'crm_weekly_auto', weekly_paused: 'crm_weekly_paused' };
    const keys = Object.keys(KEYS).filter((k) => typeof b[k] === 'boolean');
    if (!keys.length) return L.json({ ok: false, error: '請提供 welcome_enabled、weekly_auto 或 weekly_paused（true/false）' }, 400);
    for (const k of keys) {
      await q("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at", KEYS[k], String(b[k]), L.nowIso()).run();
      await audit(env, req, user.id, 'crm_settings', KEYS[k], String(b[k]));
    }
    return L.json({ ok: true });
  }
  if (path === 'test-welcome' && req.method === 'POST') {
    // 把 7 封歡迎信寄到 TEST_RECIPIENTS（主旨加 [測試]），用於上線前驗收；不寄給任何訂閱者
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    if (!emailReady(env)) return L.json({ ok: false, error: '郵件服務尚未設定' }, 503);
    const to = String(env.TEST_RECIPIENTS || '').split(',')[0].trim();
    if (!to) return L.json({ ok: false, error: '未設定 TEST_RECIPIENTS' }, 400);
    const l = { unsub: `${api(env)}/api/crm/unsubscribe?t=test`, unsubPage: `${HUB(env)}?s=unsub&t=test`, prefs: `${HUB(env)}?s=prefs&t=test` };
    const out = [];
    for (let i = 0; i < 7; i++) { const m = T.wrapMarketing(env, l, '研究週報', T.welcomeMail(i, [])); const r = await M.sendOne(env, { to, from: fromAddr(env), subject: `[測試] ${m.subject}`, html: m.html, text: m.text }); await logDelivery(env, { campaign: m.campaign, kind: 'test', r }); out.push(!!r.ok); }
    await audit(env, req, user.id, 'crm_test_welcome', to.replace(/^(.).*@/, '$1***@'));
    return L.json({ ok: out.every(Boolean), results: out });
  }
  if (path === 'weekly/preview') {
    const issue = await loadIssue(env); if (!issue) return L.json({ ok: false, error: '找不到本期週報資料' }, 404);
    const m = T.wrapMarketing(env, { prefs: '#', unsubPage: '#', unsub: '#' }, '本期', T.weeklyMail(issue, String(new URL(req.url).searchParams.get('i') || '').split(',').filter(Boolean)));
    return new Response(m.html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  if (path === 'weekly/send-now' && req.method === 'POST') {
    // 手動補寄本期（仍受開關、暫停、寄信服務、日期與「已寄過不重寄」限制）
    if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const r = await weeklyTick(env, { force: true });
    await audit(env, req, user.id, 'crm_weekly_send_now', '', JSON.stringify(r).slice(0, 200));
    return L.json(r);
  }
  if (path === 'weekly/send-test' && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    if (!emailReady(env)) return L.json({ ok: false, error: '郵件服務尚未設定' }, 503);
    const issue = await loadIssue(env); const to = String(env.TEST_RECIPIENTS || '').split(',')[0].trim();
    if (!issue || !to) return L.json({ ok: false, error: '缺本期資料或 TEST_RECIPIENTS' }, 400);
    const l = { unsub: `${api(env)}/api/crm/unsubscribe?t=test`, unsubPage: `${HUB(env)}?s=unsub&t=test`, prefs: `${HUB(env)}?s=prefs&t=test` };
    const m = T.wrapMarketing(env, l, '本期', T.weeklyMail(issue, []));
    const r = await M.sendOne(env, { to, from: fromAddr(env), subject: `[測試] ${m.subject}`, html: m.html, text: m.text });
    await logDelivery(env, { campaign: m.campaign, kind: 'test', r });
    return L.json({ ok: !!r.ok });
  }
  return L.json({ ok: false, error: 'not found' }, 404);
}

// ---------- SIMON HC 研究週報：載入本期、每週六 08:00（台灣）自動寄送 ----------
export async function loadIssue(env) {
  const url = env.CRM_ISSUE_URL || 'https://simonhc.com/data/hc-weekly-latest.json';
  try { const r = await fetch(url, { cf: { cacheTtl: 300 } }); return r.ok ? await r.json() : null; } catch { return null; }
}
export async function weeklyTick(env, { force = false } = {}) {
  const set = async (k) => (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first())?.value;
  if ((await set('crm_weekly_auto')) !== 'true') return { skipped: '週報自動寄送開關未開啟' };
  if ((await set('crm_weekly_paused')) === 'true') return { skipped: '本期已由 Simon 暫停' };
  if (!emailReady(env)) return { skipped: '郵件服務尚未設定' };
  const tw = new Date(Date.now() + 8 * 3600e3);
  // 週五 09 時：先把本期寄給 Simon 審閱（ADMIN_ALERT_EMAIL）；要暫停本期，在後台把 weekly_paused 設為 true
  if (!force && tw.getUTCDay() === 5 && tw.getUTCHours() === 9 && env.ADMIN_ALERT_EMAIL) {
    const issue = await loadIssue(env);
    if (!issue) return { skipped: '找不到本期資料' };
    const done = await env.DB.prepare("SELECT 1 FROM email_delivery_logs WHERE kind='review' AND campaign_id=?").bind(`hc-weekly-${issue.issue_date}`).first();
    if (done) return { skipped: '本期已寄審閱信' };
    const l = { unsub: '#', unsubPage: HUB(env), prefs: HUB(env) };
    const m = T.wrapMarketing(env, l, '本期審閱', T.weeklyMail(issue, []));
    const r = await M.sendOne(env, { to: env.ADMIN_ALERT_EMAIL, from: fromAddr(env), subject: `[請審閱・週六 08:00 寄出] ${m.subject}`, html: m.html, text: m.text });
    await logDelivery(env, { campaign: `hc-weekly-${issue.issue_date}`, kind: 'review', r });
    return { ok: true, review: !!r.ok };
  }
  if (!force && !(tw.getUTCDay() === 6 && tw.getUTCHours() === 8)) return { skipped: '不是週六 08 時' };
  const issue = await loadIssue(env);
  if (!issue || issue.issue_date !== tw.toISOString().slice(0, 10)) return { skipped: '本期資料不是今天的日期，不寄送' };
  const cid = `hc-weekly-${issue.issue_date}`;
  await env.DB.prepare('INSERT OR IGNORE INTO email_campaigns (id, list_id, kind, subject, created_at) VALUES (?,?,?,?,?)').bind(cid, LIST, 'weekly', issue.headline.slice(0, 120), L.nowIso()).run();
  // 只寄給「已確認、未退訂、Email 正常」且本期尚未寄過者；每次最多 300 封，下次排程接續
  const rows = (await env.DB.prepare(`SELECT s.contact_id, c.email_enc FROM subscriptions s JOIN contacts c ON c.contact_id=s.contact_id
    WHERE s.list_id=? AND s.status='active' AND c.email_status='confirmed'
    AND NOT EXISTS (SELECT 1 FROM email_delivery_logs d WHERE d.contact_id=s.contact_id AND d.campaign_id=? AND d.kind='weekly') LIMIT 300`).bind(LIST, cid).all()).results;
  let sent = 0;
  for (const r of rows) {
    const tags = (await env.DB.prepare('SELECT tag FROM interest_tags WHERE contact_id=?').bind(r.contact_id).all()).results.map((x) => x.tag);
    const l = await links(env, r.contact_id);
    const m = T.wrapMarketing(env, l, '本期', T.weeklyMail(issue, tags));
    const res = await M.sendOne(env, { to: await L.decrypt(env, r.email_enc), from: fromAddr(env), subject: m.subject, html: m.html, text: m.text, headers: M.listHeaders(l.unsub, env.UNSUB_MAILTO) });
    await logDelivery(env, { campaign: cid, cid: r.contact_id, kind: 'weekly', r: res });
    if (res.ok) sent++;
  }
  return { ok: true, sent, remaining: rows.length === 300 };
}

export async function crmApi(req, env, p) {
  if (p === '/api/crm/status') return status(env);
  if (p === '/api/crm/lead' && req.method === 'POST') return lead(req, env);
  if (p === '/api/crm/confirm' && req.method === 'GET') return confirm(req, env);
  if (p === '/api/crm/unsubscribe') return unsubscribe(req, env);
  if (p === '/api/crm/preferences') return preferences(req, env);
  if (p === '/api/crm/consult' && req.method === 'POST') return consult(req, env);
  if (p === '/api/crm/event' && req.method === 'POST') return event(req, env);
  if (p === '/api/crm/privacy' && req.method === 'POST') return privacy(req, env);
  if (p === '/api/crm/privacy/confirm' && req.method === 'GET') return privacyConfirm(req, env);
  return L.json({ ok: false, error: 'not found' }, 404);
}
