// Simon HC 智慧空間設計（simonhc.com/interior/）諮詢表單與匿名事件
// 公開：POST /api/interior/lead、/mine（憑編號與查詢碼查看或刪除自己的需求）、/event、GET /status
// 名單存在既有的 renewal_leads（lead_type='interior'），後台共用 /api/admin/renewal/*。
// 不收：任何試算金額、平面圖檔。設計摘要只有使用者勾選同意才存。
import * as L from './lib.js';
import * as M from './email.js';
import { phoneOk, newId } from './renewal.js';

export const BRAND = 'interior';
export const CONSENT_VERSION = 'interior-2026-12-24';
export const NEEDS = { buy: '我要買房前評估', live: '我要翻修自住', earn: '我要整修出租或轉售' };
export const EVENTS = ['demo_open', 'plan_upload', 'layout_confirm', 'budget_view', 'pdf_download', 'consult_submit'];
const CHANNELS = ['facebook', 'instagram', 'line', 'google_organic', 'google_ads', 'short_video', 'simonhc', 'direct', 'other'];
const s = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const from = (env) => env.CRM_INTERIOR_FROM || String(env.CRM_EMAIL_FROM || env.EMAIL_FROM || '').replace(/^.*</, 'Simon HC 智慧空間設計 <');
const key = async (env, id) => (await L.hmac(env.HASH_KEY, `interior-key\u0001${id}`)).replace(/[^A-Za-z0-9]/g, '').slice(0, 24);

export function validate(b) {
  const e = [], c = b.contact || {}, kind = ['phone', 'email', 'line'].includes(c.kind) ? c.kind : '', raw = s(c.value, 120), v = { name: s(b.name, 40), phone: '', email: '', line: '', county: s(b.county, 10), need: NEEDS[b.need] ? b.need : '' };
  if (!v.name) e.push(['name', '請填稱呼']);
  if (!kind || !raw) e.push(['contact', '請填一種聯絡方式']);
  else if (kind === 'phone') { v.phone = raw.replace(/[\s-]/g, ''); if (!phoneOk(v.phone)) e.push(['contact', '手機是 09 開頭共 10 碼']); }
  else if (kind === 'email') { v.email = L.normEmail(raw); if (!L.EMAIL_RE.test(v.email)) e.push(['contact', 'Email 格式不正確']); }
  else { v.line = raw.slice(0, 60); if (!/^[\w.@-]{3,40}$/.test(v.line)) e.push(['contact', 'LINE ID 只有英文、數字和 . _ - @']); }
  if (!v.county) e.push(['county', '請選房屋所在縣市']);
  if (!v.need) e.push(['need', '請選想做什麼']);
  if (b.consent !== true) e.push(['consent', '請勾選同意，我們才能聯絡你']);
  v.msg = s(b.message, 800); if (/\b[A-Z][12]\d{8}\b/.test(v.msg)) e.push(['message', '請不要填身分證字號']);
  v.kind = kind; v.ping = s(String(b.ping ?? ''), 8); v.age = s(String(b.age ?? ''), 8); v.budget = s(b.budget, 20); v.timing = s(b.timing, 20);
  v.summary = b.consent_summary === true ? s(b.summary, 1500) : ''; // 沒勾選就算前端誤送也不存
  return { errors: e, v };
}
async function notify(env, id, v, test) {
  const now = L.nowIso(), log = (target, channel, status, detail = '') => env.DB.prepare('INSERT INTO renewal_notify (lead_id, at, target, channel, status, detail, is_test) VALUES (?,?,?,?,?,?,?)').bind(id, now, target, channel, status, String(detail).slice(0, 300), test ? 1 : 0).run();
  const ready = M.configured(env), send = async (target, to, subject, text) => { try { const r = await M.sendOne(env, { to, from: from(env), subject, text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</pre>` }); await log(target, 'email', r.ok ? 'ok' : 'failed', r.ok ? '' : r.error); return !!r.ok; } catch (e) { await log(target, 'email', 'failed', e.message); return false; } };
  let customer = false, admin = false;
  if (v.email && ready) customer = await send('customer', v.email, `已收到你的需求（編號 ${id}）`, `你好，\n\nSimon HC 智慧空間設計已收到你的需求，編號：${id}\n項目：${NEEDS[v.need]}\n\n如果想查看或刪除這筆資料，請回到送出後的畫面，或直接回信並附上編號。\n網站上的金額是概念試算，非報價。`);
  if (env.ADMIN_ALERT_EMAIL && ready) admin = await send('admin', env.ADMIN_ALERT_EMAIL, `${test ? '[測試] ' : ''}[室內設計新需求] ${id}｜${v.county}｜${NEEDS[v.need]}`, `收到一筆新的室內設計需求。\n編號：${id}\n縣市：${v.county}\n項目：${NEEDS[v.need]}\n\n聯絡方式請登入後台查看：https://simonhc.com/old-house/#admin`);
  else await log('admin', 'email', 'pending_config', 'ADMIN_ALERT_EMAIL 或寄信服務未設定');
  await log('admin', 'in_site', 'ok', '後台新名單提示');
  return { customer, admin };
}
async function bump(env, event, source) {
  const day = L.taipeiDate();
  await env.DB.prepare('INSERT INTO lead_events (k, day, brand_id, event, source, n) VALUES (?,?,?,?,?,1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(`${day}:${BRAND}:${event}:${source}`, day, BRAND, event, source).run();
}
async function lead(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `idl:${ip}`, 5, 600)) return L.json({ ok: false, error: '送出次數過多，請 10 分鐘後再試。' }, 429);
  let b; try { b = await L.readJson(req, 8000); } catch { return L.json({ ok: false, error: '格式錯誤' }, 400); }
  const el = Date.now() - Number(b.t || 0); if (b.website || !(el > 2500 && el < 864e5)) return L.json({ ok: false, error: '送出失敗，請重新整理後再試。' }, 400);
  const { errors, v } = validate(b); if (errors.length) return L.json({ ok: false, errors, error: errors.map((q) => q[1]).join('、') }, 422);
  const dh = await L.hmac(env.HASH_KEY, ['interior', v.phone, v.email, v.line, v.county, v.need, v.msg].join('\u0001')), dup = await env.DB.prepare('SELECT lead_id, created_at FROM renewal_dedupe WHERE hash=?').bind(dh).first();
  if (dup && Date.now() - Date.parse(dup.created_at) < 864e5 && await env.DB.prepare('SELECT 1 FROM renewal_leads WHERE id=?').bind(dup.lead_id).first()) return L.json({ ok: true, id: dup.lead_id, key: await key(env, dup.lead_id), duplicate: true });
  const id = newId('SD'), now = L.nowIso(), u = b.utm || {}, test = b.is_test === true, enc = (x) => (x ? L.encrypt(env, x) : null), ch = CHANNELS.includes(u.channel) ? u.channel : 'other';
  await env.DB.prepare(`INSERT INTO renewal_leads (id, created_at, lead_type, landing, channel, utm_source, utm_medium, utm_campaign, referrer, county, house_json, needs_json, categories_json, timing, budget, message_enc, name_enc, phone_enc, email_enc, line_enc, pref, consent_service_at, consent_version, history_json, is_test, ip_hash, status)
    VALUES (?,?,'interior',?,?,?,?,?,?,?,?,?,'[]',?,?,?,?,?,?,?,?,?,?,?,?,?,'新需求')`)
    .bind(id, now, s(b.landing, 40), ch, s(u.source, 40), s(u.medium, 40), s(u.campaign, 60), s(u.referrer, 80), v.county, JSON.stringify({ type: '', age: v.age, ping: v.ping }), JSON.stringify([NEEDS[v.need]]), v.timing, v.budget,
      await enc([v.msg, v.summary && `【使用者同意附上的設計摘要】\n${v.summary}`].filter(Boolean).join('\n\n')), await enc(v.name), await enc(v.phone), await enc(v.email), await enc(v.line), { phone: '電話', email: 'Email', line: 'LINE' }[v.kind], now, CONSENT_VERSION, JSON.stringify([{ at: now, by: 'system', action: '建立名單' }]), test ? 1 : 0, ip).run();
  await env.DB.prepare('INSERT INTO renewal_dedupe (hash, lead_id, created_at) VALUES (?,?,?) ON CONFLICT(hash) DO UPDATE SET lead_id=excluded.lead_id, created_at=excluded.created_at').bind(dh, id, now).run();
  if (!test) await bump(env, 'consult_submit', ch);
  const sent = await notify(env, id, v, test);
  return L.json({ ok: true, id, key: await key(env, id), notified: sent.admin, mailed: sent.customer });
}
/** 使用者自己查看或刪除：編號＋查詢碼。不回傳聯絡方式 */
async function mine(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `idm:${await L.ipHash(env, req)}`, 20, 600)) return L.json({ ok: false, error: '查詢次數過多，請稍後再試。' }, 429);
  const b = await L.readJson(req, 600).catch(() => ({})), id = s(b.id, 20), k = s(b.key, 40), none = () => L.json({ ok: false, error: '找不到這筆資料，請核對編號與查詢碼。' }, 404);
  if (!/^SD-\d{6}-[A-Z0-9]{4}$/.test(id) || !k || !L.safeEqual(k, await key(env, id))) return none();
  const r = await env.DB.prepare("SELECT * FROM renewal_leads WHERE id=? AND lead_type='interior'").bind(id).first(); if (!r) return none();
  if (b.delete === true) {
    await env.DB.batch([env.DB.prepare('DELETE FROM renewal_leads WHERE id=?').bind(id), env.DB.prepare('DELETE FROM renewal_notify WHERE lead_id=?').bind(id), env.DB.prepare('DELETE FROM renewal_dedupe WHERE lead_id=?').bind(id)]);
    return L.json({ ok: true, deleted: true });
  }
  return L.json({ ok: true, id, created: r.created_at, status: r.status, county: r.county, need: JSON.parse(r.needs_json || '[]')[0] || '' });
}
async function event(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(req.headers.get('user-agent') || '')) return L.json({ ok: true, saved: false });
  if (await L.limited(req, `ide:${await L.ipHash(env, req)}`, 60, 60)) return L.json({ ok: false }, 429);
  const b = await L.readJson(req, 300).catch(() => ({})); if (!EVENTS.includes(b.e) || b.e === 'consult_submit') return L.json({ ok: false }, 400); // 諮詢送出只由伺服器記
  await bump(env, b.e, CHANNELS.includes(b.ch) ? b.ch : 'other'); return L.json({ ok: true, saved: true });
}
export async function interiorApi(req, env, p) {
  if (p === '/api/interior/status') return L.json({ ok: true, lead_capture: true, email_ready: M.configured(env), alert_ready: !!env.ADMIN_ALERT_EMAIL && M.configured(env) });
  if (req.method === 'POST') { if (p === '/api/interior/lead') return lead(req, env); if (p === '/api/interior/mine') return mine(req, env); if (p === '/api/interior/event') return event(req, env); }
  return L.json({ ok: false, error: 'not found' }, 404);
}
