// Simon HC 台灣老屋再生研究所（simonhc.com/old-house/）服務需求名單 API
// 公開：POST /api/renewal/lead、POST /api/renewal/event、GET /api/renewal/status
// 後台：/api/admin/renewal/*（沿用金融後台 Bearer 登入）
// 個資加密保存；行銷同意（有 Email 時）併入中央名單 pi-weekly，需雙重確認。
import * as L from './lib.js';
import * as M from './email.js';
import { subscribeFromForm } from './crm.js';

export const BRAND = 'old-house';
export const CONSENT_VERSION = 'old-house-v9-2026-12-22';
export const STATUSES = ['新需求', '待聯絡', '已聯絡', '評估', '報價', '合作', '暫停', '結案'];
const CATS = ['老宅延壽', '老屋翻新', '公共工程', '電梯增設', '都更危老', '資產活化', 'B2B合作'];
const TYPES = { service: 'SH', community: 'SC', partner: 'SP', subscription: 'SN' };
const CHANNELS = ['facebook', 'instagram', 'line', 'google_organic', 'google_ads', 'short_video', 'simonhc', 'direct', 'other'];
export const EVENTS = ['page_view', 'view_interest_page', 'start_assessment', 'complete_assessment', 'start_lead_form', 'submit_lead_success', 'subscribe_policy_updates', 'request_consultation', 'map_county_click', 'address_search'];
const s = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const arr = (v, n, m = 40) => (Array.isArray(v) ? v.slice(0, n).map((x) => s(x, m)).filter(Boolean) : []);
export const phoneOk = (p) => /^09\d{8}$/.test(p);
const fromAddr = (env) => env.CRM_EMAIL_FROM || env.EMAIL_FROM;

export function newId(prefix) {
  const ymd = new Date(Date.now() + 8 * 3600e3).toISOString().slice(2, 10).replace(/-/g, '');
  const r = crypto.getRandomValues(new Uint8Array(4));
  return `${prefix}-${ymd}-${[...r].map((x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('')}`;
}
const enc = async (env, v) => (v ? L.encrypt(env, v) : null);
const dec = async (env, v) => (v ? L.decrypt(env, v).catch(() => null) : null);

export function validate(b) {
  const e = [], type = TYPES[b.type] ? b.type : null;
  if (!type) e.push('type');
  const c = b.contact || {};
  const phone = s(c.phone, 20).replace(/[\s-]/g, ''), email = L.normEmail(c.email).slice(0, 254);
  if (phone && !phoneOk(phone)) e.push('手機格式應為 09 開頭共 10 碼');
  if (email && !L.EMAIL_RE.test(email)) e.push('Email 格式不正確');
  if (type === 'subscription') {
    if (!email) e.push('請輸入 Email'); if (b.consents?.marketing !== true) e.push('請勾選訂閱同意');
  } else if (type) {
    if (!s(c.name, 40)) e.push('請填寫姓名');
    if (!phone && !email) e.push('手機與 Email 請至少填寫一項');
    if (b.consents?.service !== true) e.push('請勾選必要的個資利用同意');
    if (!s(b.county, 10)) e.push('請選擇縣市');
  }
  const msg = s(b.message, 800);
  if (/\b[A-Z][12]\d{8}\b/.test(msg)) e.push('請不要填寫身分證字號');
  return { errors: e, type, phone, email, name: s(c.name, 40), msg };
}

async function notify(env, lead, isTest) {
  const now = L.nowIso();
  const log = (target, channel, status, detail = '') => env.DB.prepare('INSERT INTO renewal_notify (lead_id, at, target, channel, status, detail, is_test) VALUES (?,?,?,?,?,?,?)').bind(lead.id, now, target, channel, status, String(detail).slice(0, 300), isTest ? 1 : 0).run();
  const ready = M.configured(env);
  const send = async (target, to, subject, text) => {
    try { const r = await M.sendOne(env, { to, from: fromAddr(env), subject, text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</pre>` }); await log(target, 'email', r?.ok ? 'ok' : 'failed', r?.ok ? '' : r?.error || 'unknown'); }
    catch (e) { await log(target, 'email', 'failed', e.message); }
  };
  if (lead.email && ready && lead.type !== 'subscription') await send('customer', lead.email, `已收到您的需求（案件編號 ${lead.id}）`,
    `您好，\n\nSimon HC 台灣老屋再生研究所已收到您的需求，案件編號：${lead.id}\n\n我們會依需求類型初步評估，並以您偏好的方式聯繫。\n提醒：本站不是政府官方申請平台，本登記不等於已向政府申請補助${lead.type === 'community' ? '，也不具都市更新同意書效力' : ''}。\n\n如需更正或刪除資料，請回覆本信並提供案件編號。\n\nSimon HC 台灣老屋再生研究所\nhttps://simonhc.com/old-house/`);
  else await log('customer', lead.email ? 'email' : 'phone', 'pending_config', lead.email ? '寄信服務未開通' : '未留 Email，由專人電話聯繫');
  if (env.ADMIN_ALERT_EMAIL && ready) await send('admin', env.ADMIN_ALERT_EMAIL, `${isTest ? '[測試] ' : ''}[老屋再生新名單] ${lead.id}｜${lead.county || ''}｜${lead.cats.join('、')}`,
    `收到一筆新的老屋再生需求。\n案件編號：${lead.id}\n類型：${lead.type}\n縣市：${lead.county || '—'}\n需求：${lead.cats.join('、') || '—'}\n\n請登入後台查看：https://simonhc.com/old-house/#admin`);
  else await log('admin', 'email', 'pending_config', 'ADMIN_ALERT_EMAIL 或寄信服務未設定');
  if (env.LINE_CHANNEL_TOKEN && env.LINE_ADMIN_TO) {
    try { const r = await fetch('https://api.line.me/v2/bot/message/push', { method: 'POST', headers: { authorization: `Bearer ${env.LINE_CHANNEL_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ to: env.LINE_ADMIN_TO, messages: [{ type: 'text', text: `老屋再生新名單 ${lead.id}｜${lead.county || ''}｜${lead.cats.join('、')}` }] }) }); await log('admin', 'line', r.ok ? 'ok' : 'failed', r.ok ? '' : `HTTP ${r.status}`); }
    catch (e) { await log('admin', 'line', 'failed', e.message); }
  } else await log('admin', 'line', 'pending_config', 'LINE Messaging API 憑證未設定');
  await log('admin', 'in_site', 'ok', '後台新名單提示');
}

async function bump(env, event, source) {
  const day = L.taipeiDate();
  await env.DB.prepare('INSERT INTO lead_events (k, day, brand_id, event, source, n) VALUES (?,?,?,?,?,1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(`${day}:${BRAND}:${event}:${source}`, day, BRAND, event, source).run();
}

async function lead(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `rnl:${ip}`, 5, 600)) return L.json({ ok: false, error: '送出次數過多，請 10 分鐘後再試。' }, 429);
  let b; try { b = await L.readJson(req, 12000); } catch { return L.json({ ok: false, error: '格式錯誤' }, 400); }
  const elapsed = Date.now() - Number(b.t || 0);
  if (b.website || !(elapsed > 2500 && elapsed < 864e5)) return L.json({ ok: false, error: '送出失敗，請重新整理後再試。' }, 400);
  const v = validate(b);
  if (v.errors.length) return L.json({ ok: false, errors: v.errors, error: v.errors.join('、') }, 422);
  // 重送去重：同類型、同聯絡方式、同縣市與需求，24 小時內只建立一筆，回傳原案件編號
  const dh = await L.hmac(env.HASH_KEY, ['renewal', v.type, v.phone, v.email, s(b.county, 10), arr(b.needs, 12).sort().join('|'), s(b.community?.name, 60)].join('\u0001'));
  const dup = await env.DB.prepare('SELECT lead_id, created_at FROM renewal_dedupe WHERE hash=?').bind(dh).first();
  if (dup && Date.now() - Date.parse(dup.created_at) < 864e5 && await env.DB.prepare('SELECT 1 FROM renewal_leads WHERE id=?').bind(dup.lead_id).first()) return L.json({ ok: true, id: dup.lead_id, duplicate: true, marketing: 'not_requested', email_ready: M.configured(env) });
  const id = newId(TYPES[v.type]), now = L.nowIso(), u = b.utm || {}, isTest = b.is_test === true;
  const h = b.house && typeof b.house === 'object' ? b.house : null, cm = b.community && typeof b.community === 'object' ? b.community : null, pt = b.partner && typeof b.partner === 'object' ? b.partner : null;
  const house = h ? { type: s(h.type, 20), age: s(h.age, 20), floor: s(h.floor, 20), elevator: s(h.elevator, 4), use: s(h.use, 10) } : null;
  const comm = cm ? { name: s(cm.name, 60), age: s(cm.age, 20), floors: s(String(cm.floors || ''), 4), units: s(String(cm.units || ''), 6), area_ping: s(String(cm.area_ping || ''), 8), committee: s(cm.committee, 4), discussed: s(cm.discussed, 6), developer: s(cm.developer, 4), address: s(cm.address, 120) } : null;
  const dedupe = comm ? (s(b.county, 10) + '|' + (comm.name || comm.address)).replace(/\s|台|臺/g, '').toLowerCase() : null;
  const cats = arr(b.categories, 7, 10).filter((x) => CATS.includes(x));
  const marketing = b.consents?.marketing === true && !!v.email;
  let contactId = null, mstatus = 'not_requested';
  if (v.email) { const r = await subscribeFromForm(env, req, v.email, { name: v.name, page: '/old-house/', form: v.type === 'subscription' ? 'newsletter' : 'consult', utm: { source: s(u.source, 40), medium: s(u.medium, 40), campaign: s(u.campaign, 60) }, ref: s(u.referrer, 80), interests: ['real-estate'] }, BRAND, marketing); contactId = r.contact_id; mstatus = r.marketing; }
  await env.DB.prepare(`INSERT INTO renewal_leads (id, created_at, lead_type, landing, channel, utm_source, utm_medium, utm_campaign, referrer, county, town, house_json, community_json, partner_json, dedupe_key, needs_json, categories_json, timing, budget, discussed,
    message_enc, address_enc, name_enc, phone_enc, email_enc, line_enc, pref, ptime, contact_id, consent_service_at, consent_marketing_at, consent_version, history_json, is_test, ip_hash, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'新需求')`)
    .bind(id, now, v.type, s(b.landing, 40), CHANNELS.includes(u.channel) ? u.channel : 'other', s(u.source, 40), s(u.medium, 40), s(u.campaign, 60), s(u.referrer, 80), s(b.county, 10), s(b.town, 10),
      house ? JSON.stringify(house) : null, comm ? JSON.stringify({ ...comm, address: undefined }) : null, pt ? JSON.stringify({ company: s(pt.company, 60), role: s(pt.role, 20) }) : null, dedupe,
      JSON.stringify(arr(b.needs, 12)), JSON.stringify(cats), s(b.timing, 20), s(b.budget, 20), s(b.discussed, 20),
      await enc(env, v.msg), await enc(env, s(h?.address, 120) || comm?.address || ''), await enc(env, v.name), await enc(env, v.phone), await enc(env, v.email), await enc(env, s(b.contact?.line, 60)), s(b.contact?.pref, 10), s(b.contact?.time, 10),
      contactId, b.consents?.service === true ? now : null, marketing ? now : null, CONSENT_VERSION, JSON.stringify([{ at: now, by: 'system', action: '建立名單' }]), isTest ? 1 : 0, ip).run();
  await env.DB.prepare('INSERT INTO renewal_dedupe (hash, lead_id, created_at) VALUES (?,?,?) ON CONFLICT(hash) DO UPDATE SET lead_id=excluded.lead_id, created_at=excluded.created_at').bind(dh, id, now).run();
  await bump(env, 'submit_lead_success', s(u.channel, 20) || 'direct');
  await notify(env, { id, type: v.type, email: v.email, county: s(b.county, 10), cats }, isTest);
  return L.json({ ok: true, id, marketing: mstatus, email_ready: M.configured(env) });
}

async function event(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(req.headers.get('user-agent') || '')) return L.json({ ok: true });
  if (await L.limited(req, `rne:${await L.ipHash(env, req)}`, 60, 60)) return L.json({ ok: false }, 429);
  const b = await L.readJson(req, 600).catch(() => ({}));
  if (!EVENTS.includes(b.e)) return L.json({ ok: false }, 400);
  await bump(env, b.e, CHANNELS.includes(b.ch) ? b.ch : 'other');
  return L.json({ ok: true });
}

export async function renewalApi(req, env, p) {
  if (p === '/api/renewal/status') return L.json({ ok: true, lead_capture: true, email_ready: M.configured(env), line_ready: !!(env.LINE_CHANNEL_TOKEN && env.LINE_ADMIN_TO) });
  if (p === '/api/renewal/lead' && req.method === 'POST') return lead(req, env);
  if (p === '/api/renewal/event' && req.method === 'POST') return event(req, env);
  if (p === '/api/renewal/sites' && req.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM renewal_sites WHERE public=1').all()).results.map(sitePublic);
    return L.json({ ok: true, criteria: CRITERIA, items: sortSites(rows) }, 200, { 'cache-control': 'public, max-age=300' });
  }
  return L.json({ ok: false, error: 'not found' }, 404);
}

// ---------- 潛力基地研究（新竹市東區、北區、香山區） ----------
export const PING = 3.305785;
export const CRITERIA = { districts: ['東區', '北區', '香山區'], min_ping: 300, min_age: 30, max_floors: 5, excluded_types: ['獨立透天', '電梯華廈', '大樓', '已拆除'] };
export const VERIFY = ['待查', '待核研究樣本', '查核中', '已核實', '排除'];
const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
// 每項條件回傳 pass／fail／unknown；全部 pass 且已核實才算「符合研究條件」，資料不足不打分；電梯未知不列合格。
export function evaluate(x, year = Number(new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 4))) {
  const m2 = num(x.area_m2), rep = num(x.reported_area_ping), ping = m2 !== null ? m2 / PING : null;
  const age = num(x.built_year) !== null ? year - Number(x.built_year) : null, fl = num(x.floors_max);
  const c = {
    district: x.district ? (CRITERIA.districts.includes(x.district) ? 'pass' : 'fail') : 'unknown',
    area: ping !== null ? (ping >= CRITERIA.min_ping ? 'pass' : 'fail') : 'unknown',
    age: age !== null ? (age >= CRITERIA.min_age ? 'pass' : 'fail') : 'unknown',
    floors: fl !== null ? (fl >= 1 && fl <= CRITERIA.max_floors ? 'pass' : 'fail') : 'unknown',
    elevator: x.elevator === '無' ? 'pass' : x.elevator === '有' ? 'fail' : 'unknown',
    type: x.building_type ? (CRITERIA.excluded_types.includes(x.building_type) ? 'fail' : 'pass') : 'unknown',
  };
  const vals = Object.values(c);
  const result = x.verification === '排除' || vals.includes('fail') ? '不符合' : vals.every((v) => v === 'pass') && x.verification === '已核實' ? '符合研究條件' : '資料不足';
  return { checks: c, result, ping: ping !== null ? Math.round(ping * 10) / 10 : null, reported_ping: rep, sort_ping: ping ?? rep, age };
}
export function sortSites(rows) {
  return rows.slice().sort((a, b) => (b.eval.sort_ping ?? -1) - (a.eval.sort_ping ?? -1) || String(a.name).localeCompare(String(b.name), 'zh-Hant'));
}
function sitePublic(r) {
  const verified = r.verification === '已核實' && /^https:\/\//.test(r.source_url || '') && r.verified_at && r.evidence;
  return { id: r.id, name: r.name, city: r.city, district: r.district, address: r.address, reported_area_ping: r.reported_area_ping, area_m2: r.area_m2, area_source: r.area_source,
    built_year: r.built_year, floors_max: r.floors_max, units: r.units, building_type: r.building_type, elevator: r.elevator, ur_status: r.ur_status,
    verification: verified ? '已核實' : r.verification === '已核實' ? '查核中' : r.verification, source_url: /^https:\/\//.test(r.source_url || '') ? r.source_url : null, verified_at: r.verified_at, notes: r.notes,
    updated_at: r.updated_at || r.created_at, eval: evaluate({ ...r, verification: verified ? '已核實' : r.verification }) };
}
export function validateSite(b, existing = {}) {
  const e = [], x = { ...existing };
  for (const k of ['name', 'district', 'address', 'area_source', 'building_type', 'ur_status', 'source_url', 'verified_at', 'evidence', 'notes']) if (k in b) x[k] = s(b[k], k === 'evidence' || k === 'notes' ? 1000 : 200) || null;
  for (const k of ['reported_area_ping', 'area_m2', 'built_year', 'floors_max', 'units']) if (k in b) x[k] = num(b[k]);
  if ('elevator' in b) x.elevator = ['有', '無', '未知'].includes(b.elevator) ? b.elevator : '未知';
  if ('verification' in b) x.verification = VERIFY.includes(b.verification) ? b.verification : '待查';
  if ('public' in b) x.public = b.public ? 1 : 0;
  if (!x.name) e.push('請填名稱');
  if (x.area_m2 !== null && x.area_m2 !== undefined && !(x.area_m2 > 0 && x.area_m2 < 1e6)) e.push('面積需為正數（平方公尺）');
  if (x.built_year !== null && x.built_year !== undefined && !(x.built_year > 1900 && x.built_year <= 2027)) e.push('建造年份不合理');
  if (x.floors_max !== null && x.floors_max !== undefined && !(x.floors_max >= 1 && x.floors_max <= 60)) e.push('樓層數不合理');
  if (x.source_url && !/^https:\/\//.test(x.source_url)) e.push('來源網址須為 https');
  if (x.verification === '已核實' && !(x.source_url && x.verified_at && x.evidence)) e.push('標為已核實前，需填來源網址、查證日與證據說明');
  return { errors: e, row: x };
}

// ---------- 後台 ----------
async function rowOut(env, r) {
  const notes = JSON.parse((await dec(env, r.notes_enc)) || '[]');
  return { id: r.id, created: r.created_at, updated: r.updated_at, type: r.lead_type, landing: r.landing, source: { channel: r.channel, utm_source: r.utm_source, utm_medium: r.utm_medium, utm_campaign: r.utm_campaign, referrer: r.referrer },
    county: r.county, town: r.town, house: r.house_json ? { ...JSON.parse(r.house_json), address: await dec(env, r.address_enc) } : null, community: r.community_json ? { ...JSON.parse(r.community_json), address: await dec(env, r.address_enc), dedupe_key: r.dedupe_key } : null,
    partner: r.partner_json ? JSON.parse(r.partner_json) : null, needs: JSON.parse(r.needs_json || '[]'), categories: JSON.parse(r.categories_json || '[]'), timing: r.timing, budget: r.budget, discussed: r.discussed, message: await dec(env, r.message_enc),
    contact: { name: await dec(env, r.name_enc), phone: await dec(env, r.phone_enc), email: await dec(env, r.email_enc), line: await dec(env, r.line_enc), pref: r.pref, time: r.ptime },
    consents: { service: { agreed: !!r.consent_service_at, at: r.consent_service_at, version: r.consent_version }, marketing: { agreed: !!r.consent_marketing_at, at: r.consent_marketing_at, version: r.consent_version } },
    status: r.status, priority: r.priority, owner: r.owner || '', history: JSON.parse(r.history_json || '[]'), notes, is_test: !!r.is_test };
}

export async function renewalAdmin(req, env, path, user, audit) {
  const can = (r) => ({ owner: 3, editor: 2, viewer: 1 })[user.role] >= ({ owner: 3, editor: 2, viewer: 1 })[r];
  if (path === 'leads' && req.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM renewal_leads ORDER BY created_at DESC LIMIT 1000').all()).results;
    await audit(env, req, user.id, 'renewal.list', '', String(rows.length));
    return L.json({ ok: true, items: await Promise.all(rows.map((r) => rowOut(env, r))) });
  }
  const m = path.match(/^leads\/([A-Z]{2}-\d{6}-[A-Z0-9]{4})$/);
  if (m && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req, 6000).catch(() => ({}));
    const r = await env.DB.prepare('SELECT * FROM renewal_leads WHERE id=?').bind(m[1]).first();
    if (!r) return L.json({ ok: false, error: 'not found' }, 404);
    if (b.delete === true) {
      if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403);
      await env.DB.batch([env.DB.prepare('DELETE FROM renewal_leads WHERE id=?').bind(m[1]), env.DB.prepare('DELETE FROM renewal_notify WHERE lead_id=?').bind(m[1])]);
      await audit(env, req, user.id, 'renewal.delete', m[1], '當事人請求刪除');
      return L.json({ ok: true });
    }
    const now = L.nowIso(), hist = JSON.parse(r.history_json || '[]'), notes = JSON.parse((await dec(env, r.notes_enc)) || '[]');
    const st = STATUSES.includes(b.status) ? b.status : r.status, ow = typeof b.owner === 'string' ? s(b.owner, 30) : r.owner || '', pr = Number.isInteger(b.priority) ? Math.max(0, Math.min(3, b.priority)) : r.priority;
    if (st !== r.status) hist.push({ at: now, by: user.id, action: `狀態：${r.status} → ${st}` });
    if (ow !== (r.owner || '')) hist.push({ at: now, by: user.id, action: `負責人：${ow || '（未指派）'}` });
    if (pr !== r.priority) hist.push({ at: now, by: user.id, action: `優先順序：${pr}` });
    if (s(b.note, 2000)) notes.push({ at: now, by: ow || user.id, text: s(b.note, 2000) });
    await env.DB.prepare('UPDATE renewal_leads SET status=?, owner=?, priority=?, history_json=?, notes_enc=?, updated_at=? WHERE id=?').bind(st, ow, pr, JSON.stringify(hist), await enc(env, JSON.stringify(notes)), now, m[1]).run();
    await audit(env, req, user.id, 'renewal.update', m[1], `${st}|${pr}`);
    return L.json({ ok: true, item: await rowOut(env, await env.DB.prepare('SELECT * FROM renewal_leads WHERE id=?').bind(m[1]).first()) });
  }
  if (path === 'sites' && req.method === 'GET') return L.json({ ok: true, criteria: CRITERIA, items: sortSites((await env.DB.prepare('SELECT * FROM renewal_sites').all()).results.map((r) => ({ ...sitePublic(r), public: r.public, evidence: r.evidence, origin: r.origin, updated_by: r.updated_by, raw_verification: r.verification }))) });
  const sm = path.match(/^sites(?:\/([a-z0-9-]{3,40}))?$/);
  if (sm && req.method === 'POST') {
    if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
    const b = await L.readJson(req, 8000).catch(() => ({}));
    const old = sm[1] ? await env.DB.prepare('SELECT * FROM renewal_sites WHERE id=?').bind(sm[1]).first() : null;
    if (sm[1] && !old) return L.json({ ok: false, error: 'not found' }, 404);
    if (b.delete === true) { if (!can('owner')) return L.json({ ok: false, error: 'forbidden' }, 403); await env.DB.prepare('DELETE FROM renewal_sites WHERE id=?').bind(sm[1]).run(); await audit(env, req, user.id, 'renewal.site.delete', sm[1], ''); return L.json({ ok: true }); }
    const { errors, row } = validateSite(b, old || { elevator: '未知', verification: '待查', public: 1 });
    if (errors.length) return L.json({ ok: false, errors, error: errors.join('、') }, 422);
    const id = sm[1] || 'hc-' + crypto.randomUUID().slice(0, 8), now = L.nowIso();
    await env.DB.prepare(`INSERT INTO renewal_sites (id, name, city, district, address, reported_area_ping, area_m2, area_source, built_year, floors_max, units, building_type, elevator, ur_status, verification, source_url, verified_at, evidence, notes, origin, public, created_at, updated_at, updated_by)
      VALUES (?,?,'新竹市',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, district=excluded.district, address=excluded.address, reported_area_ping=excluded.reported_area_ping, area_m2=excluded.area_m2, area_source=excluded.area_source,
      built_year=excluded.built_year, floors_max=excluded.floors_max, units=excluded.units, building_type=excluded.building_type, elevator=excluded.elevator, ur_status=excluded.ur_status, verification=excluded.verification, source_url=excluded.source_url, verified_at=excluded.verified_at, evidence=excluded.evidence, notes=excluded.notes, public=excluded.public, updated_at=excluded.updated_at, updated_by=excluded.updated_by`)
      .bind(id, row.name, row.district ?? null, row.address ?? null, row.reported_area_ping ?? null, row.area_m2 ?? null, row.area_source ?? null, row.built_year ?? null, row.floors_max ?? null, row.units ?? null, row.building_type ?? null, row.elevator, row.ur_status ?? null, row.verification, row.source_url ?? null, row.verified_at ?? null, row.evidence ?? null, row.notes ?? null, old?.origin || 'admin', row.public ?? 1, old?.created_at || now, now, user.id).run();
    await audit(env, req, user.id, sm[1] ? 'renewal.site.update' : 'renewal.site.create', id, row.verification);
    return L.json({ ok: true, item: sitePublic(await env.DB.prepare('SELECT * FROM renewal_sites WHERE id=?').bind(id).first()) });
  }
  if (path === 'export.csv') {
    if (!can('owner')) return L.json({ ok: false, error: '只有擁有者可以匯出名單' }, 403);
    const rows = await Promise.all((await env.DB.prepare('SELECT * FROM renewal_leads WHERE is_test=0 ORDER BY created_at DESC').all()).results.map((r) => rowOut(env, r)));
    const cell = (v) => { const t = String(v ?? ''); return /^[=+\-@]/.test(t) ? `"'${t.replace(/"/g, '""')}"` : `"${t.replace(/"/g, '""')}"`; }; // 防 CSV 公式注入
    const head = ['案件編號', '建立時間', '類型', '縣市', '行政區', '需求', '時間', '預算', '稱呼', '手機', 'Email', 'LINE', '偏好', '服務同意', '行銷同意', '同意版本', '來源', '活動', '狀態', '優先', '負責人'];
    const lines = rows.map((x) => [x.id, x.created, x.type, x.county, x.town, x.needs.join('、'), x.timing, x.budget, x.contact.name, x.contact.phone, x.contact.email, x.contact.line, x.contact.pref, x.consents.service.at, x.consents.marketing.at, x.consents.service.version, x.source.channel, x.source.utm_campaign, x.status, x.priority, x.owner].map(cell).join(','));
    await audit(env, req, user.id, 'renewal.export', '', String(rows.length));
    return new Response('\ufeff' + [head.map(cell).join(','), ...lines].join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="old-house-leads-${L.taipeiDate()}.csv"`, 'cache-control': 'no-store' } });
  }
  if (path === 'me') return L.json({ ok: true, role: user.role, can_export: can('owner'), can_edit: can('editor') });
  if (path === 'notify') return L.json({ ok: true, items: (await env.DB.prepare('SELECT * FROM renewal_notify ORDER BY id DESC LIMIT 500').all()).results });
  if (path === 'events') return L.json({ ok: true, items: (await env.DB.prepare("SELECT event, source, SUM(n) n FROM lead_events WHERE brand_id=? AND day >= ? GROUP BY event, source").bind(new URL(req.url).searchParams.get('brand') === 'interior' ? 'interior' : BRAND, L.taipeiDate(new Date(Date.now() - 90 * 864e5))).all()).results });
  if (path === 'spend') {
    const month = L.taipeiDate().slice(0, 7);
    if (req.method === 'POST') {
      if (!can('editor')) return L.json({ ok: false, error: 'forbidden' }, 403);
      const b = await L.readJson(req, 2000).catch(() => ({})), now = L.nowIso();
      const ops = CHANNELS.map((c) => { const v = Math.max(0, Math.round(Number(b.values?.[c]) || 0)); return v ? env.DB.prepare('INSERT INTO renewal_spend (month, channel, amount, updated_at) VALUES (?,?,?,?) ON CONFLICT(month, channel) DO UPDATE SET amount=excluded.amount, updated_at=excluded.updated_at').bind(month, c, v, now) : env.DB.prepare('DELETE FROM renewal_spend WHERE month=? AND channel=?').bind(month, c); });
      await env.DB.batch(ops);
    }
    const rows = (await env.DB.prepare('SELECT channel, amount FROM renewal_spend WHERE month=?').bind(month).all()).results;
    return L.json({ ok: true, month, values: Object.fromEntries(rows.map((r) => [r.channel, r.amount])) });
  }
  return L.json({ ok: false, error: 'not found' }, 404);
}
