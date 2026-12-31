// Simon 老屋價值再造（simonhc.com/renovation/）：屋主諮詢、最小 CRM、案例管理
// 公開：GET /api/renovation/status、/content、/photo/<id>；POST /api/renovation/lead、/mine、/event
// 後台：/api/admin/renovation/*（沿用既有 Bearer 登入、角色與稽核紀錄）
// 開關：RENOVATION_LEADS="on" 才收件。沒開時一律回 503，前端據實顯示「沒有送出」。
// 不收：門牌、權狀、身分證字號、平面圖、任何試算金額。
import * as L from './lib.js';
import * as M from './email.js';
import { phoneOk, newId } from './renewal.js';
import { KINDS, ROOMS, WORKS, NOTE_TAGS, PARTNER_KINDS, SLOTS, photosOf, photoMap, addThumbs, hasPair, socialLink, touchSite, publicContent, publicPhoto, contentAdmin } from './renovation-content.js';

export const BRAND = 'renovation';
export const CONSENT_VERSION = 'renovation-2026-12-29';
export const STATUSES = ['新名單', '已聯絡', '已篩選', '場勘', '方案', '合作', '不適合', '結案'];
const CLOSED = ['不適合', '結案'];
/** 狀態第一次進入某階段時，記一次漏斗事件（只記日期與來源分類） */
const STAGE_EVENT = { 已篩選: 'lead_qualified', 場勘: 'site_visit', 方案: 'proposal', 合作: 'contract' };
export const EVENTS = ['view_project', 'assessment_start', 'assessment_complete', 'consult_click', 'cta_check', 'cta_cases', 'line_click', 'report_save', 'guide_pdf'];
export const DISTRICTS = ['新竹市東區', '新竹市北區', '新竹市香山區', '竹北市', '竹東鎮', '新埔鎮', '關西鎮', '湖口鄉', '新豐鄉', '芎林鄉', '橫山鄉', '北埔鄉', '寶山鄉', '峨眉鄉', '尖石鄉', '五峰鄉', '其他縣市（個案評估）'];
export const TYPES = ['公寓（無電梯）', '透天厝', '電梯大樓／華廈', '店面', '其他'];
export const CONDITIONS = ['空著沒用', '自己住', '出租中', '有漏水或壁癌', '還不清楚'];
export const INTENTS = { hold: '還沒決定，想先比較', rent: '想出租或提高租金', sell: '出售前評估要不要整修', live: '翻修自住', rebuild: '長期重建評估' };
export const BUDGETS = ['50 萬以下', '50–100 萬', '100–200 萬', '200–300 萬', '300 萬以上'];
const CHANNELS = ['facebook', 'instagram', 'line', 'google_organic', 'google_ads', 'short_video', 'simonhc', 'direct', 'other'];
const s = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const pick = (v, list) => (list.includes(v) ? v : '');
const on = (env) => String(env.RENOVATION_LEADS || '').toLowerCase() === 'on';
const enc = async (env, v) => (v ? L.encrypt(env, v) : null);
const dec = async (env, v) => (v ? L.decrypt(env, v).catch(() => null) : null);
const from = (env) => String(env.CRM_EMAIL_FROM || env.EMAIL_FROM || '').replace(/^.*</, 'Simon 老屋價值再造 <');
const key = async (env, id) => (await L.hmac(env.HASH_KEY, `renovation-key\u0001${id}`)).slice(0, 24);

export function validate(b) {
  const e = [], c = b.contact || {}, kind = pick(c.kind, ['phone', 'email', 'line']), raw = s(c.value, 254);
  const v = { name: s(b.name, 40), kind, value: '', district: pick(b.district, DISTRICTS), type: pick(b.building_type, TYPES), condition: pick(b.condition, CONDITIONS), intent: INTENTS[b.intent] ? b.intent : '', budget: pick(b.budget, BUDGETS), msg: s(b.message, 800) };
  if (!v.name) e.push(['name', '請填怎麼稱呼你']);
  if (!kind || !raw) e.push(['contact', '請填一種聯絡方式']);
  else if (kind === 'phone') { v.value = raw.replace(/[\s-]/g, ''); if (!phoneOk(v.value)) e.push(['contact', '手機是 09 開頭共 10 碼']); }
  else if (kind === 'email') { v.value = L.normEmail(raw); if (!L.EMAIL_RE.test(v.value)) e.push(['contact', 'Email 格式不正確']); }
  else { v.value = raw.slice(0, 60); if (!/^[\w.@-]{3,40}$/.test(v.value)) e.push(['contact', 'LINE ID 只有英文、數字和 . _ - @']); }
  if (!v.district) e.push(['district', '請選房子在哪一區']);
  if (!v.intent) e.push(['intent', '請選目前的想法']);
  if (/[A-Z][12]\d{8}/i.test(v.msg)) e.push(['message', '請不要填身分證字號']);
  if (b.consent !== true) e.push(['consent', '要勾選同意，我們才能聯絡你']);
  return { errors: e, v };
}
async function bump(env, event, source) {
  const day = L.taipeiDate(), src = CHANNELS.includes(source) ? source : 'other';
  await env.DB.prepare('INSERT INTO lead_events (k, day, brand_id, event, source, n) VALUES (?,?,?,?,?,1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(`${day}:${BRAND}:${event}:${src}`, day, BRAND, event, src).run();
}
async function mail(env, to, subject, text) {
  if (!to || !M.configured(env)) return 'pending_config';
  try { const r = await M.sendOne(env, { to, from: from(env), subject, text, html: `<pre style="font-family:inherit;white-space:pre-wrap">${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</pre>` }); return r?.ok ? 'ok' : 'failed'; } catch { return 'failed'; }
}

async function lead(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false, error: '來源不允許' }, 403);
  if (!on(env)) return L.json({ ok: false, code: 'closed', error: '諮詢表單尚未開放收件' }, 503);
  const ip = await L.ipHash(env, req);
  if (await L.limited(req, `rvl:${ip}`, 5, 600)) return L.json({ ok: false, error: '送出次數過多，請 10 分鐘後再試' }, 429);
  let b; try { b = await L.readJson(req, 8000); } catch { return L.json({ ok: false, error: '格式錯誤' }, 400); }
  const el = Date.now() - Number(b.t || 0);
  if (b.website || !(el > 2500 && el < 864e5)) return L.json({ ok: false, error: '請重新整理頁面後再試' }, 400);
  const { errors, v } = validate(b);
  if (errors.length) return L.json({ ok: false, errors, error: errors.map((q) => q[1]).join('、') }, 422);
  const now = L.nowIso(), u = b.utm || {}, origin = CHANNELS.includes(u.channel) ? u.channel : 'other', test = b.is_test === true;
  const id = newId('SR'), h = await L.hmac(env.HASH_KEY, ['renovation', v.kind, v.value, v.district, v.intent, v.msg].join('\u0001'));
  // 先搶去重鍵再寫名單：兩個同時送出的相同請求，只有一個能搶到
  const day = new Date(Date.now() - 864e5).toISOString();
  await env.DB.prepare('DELETE FROM renovation_dedupe WHERE hash=? AND (created_at < ? OR lead_id NOT IN (SELECT lead_id FROM renovation_leads) AND created_at < ?)').bind(h, day, new Date(Date.now() - 30e3).toISOString()).run();
  const got = await env.DB.prepare('INSERT OR IGNORE INTO renovation_dedupe (hash, lead_id, created_at) VALUES (?,?,?)').bind(h, id, now).run();
  if (!got.meta.changes) {
    const d = await env.DB.prepare('SELECT d.lead_id, l.lead_id saved FROM renovation_dedupe d LEFT JOIN renovation_leads l ON l.lead_id=d.lead_id WHERE d.hash=?').bind(h).first();
    if (d?.saved) return L.json({ ok: true, id: d.lead_id, key: await key(env, d.lead_id), duplicate: true });
    return L.json({ ok: false, error: '上一次送出還在處理，請等 30 秒再試' }, 409);
  }
  try {
    await env.DB.prepare(`INSERT INTO renovation_leads (lead_id, created_at, name_enc, contact_kind, contact_enc, district, building_type, condition, intent, budget, message_enc, history_json, origin, landing, utm_source, utm_medium, utm_campaign, consent_version, consent_at, is_test, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, now, await enc(env, v.name), v.kind, await enc(env, v.value), v.district, v.type, v.condition, v.intent, v.budget, await enc(env, v.msg), JSON.stringify([{ at: now, by: 'system', action: '建立名單' }]), origin, s(b.landing, 60).replace(/[?#].*$/, ''), s(u.source, 40), s(u.medium, 40), s(u.campaign, 60), CONSENT_VERSION, now, test ? 1 : 0, ip).run();
  } catch (e) { await env.DB.prepare('DELETE FROM renovation_dedupe WHERE hash=?').bind(h).run(); throw e; }
  if (!test) await bump(env, 'lead_submit_success', origin);
  // 通知信不含姓名與聯絡方式，要看請進後台
  const admin = await mail(env, env.ADMIN_ALERT_EMAIL, `${test ? '[測試] ' : ''}[老屋價值再造] 新名單 ${id}｜${v.district}｜${INTENTS[v.intent]}`, `編號：${id}\n地區：${v.district}\n想法：${INTENTS[v.intent]}\n\n聯絡方式請登入後台查看：https://simonhc.com/renovation/admin/#leads`);
  const customer = v.kind === 'email' ? await mail(env, v.value, `已收到你的老屋諮詢（編號 ${id}）`, `你好，\n\n已收到你的諮詢，編號：${id}\n想法：${INTENTS[v.intent]}\n\n要更正或刪除資料，請回信並附上編號。\n這封信只代表收到資料，不是估價，也不是委託契約。`) : 'not_applicable';
  await env.DB.prepare('UPDATE renovation_leads SET notify_status=? WHERE lead_id=?').bind(`admin:${admin}|customer:${customer}`, id).run();
  return L.json({ ok: true, id, key: await key(env, id), notified: admin === 'ok', mailed: customer === 'ok' });
}
const wipe = (env, id) => env.DB.batch([env.DB.prepare('DELETE FROM renovation_leads WHERE lead_id=?').bind(id), env.DB.prepare('DELETE FROM renovation_dedupe WHERE lead_id=?').bind(id)]);
/** 屋主自己查看或刪除：編號＋查詢碼。不回傳聯絡方式 */
async function mine(req, env, audit) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (await L.limited(req, `rvm:${await L.ipHash(env, req)}`, 20, 600)) return L.json({ ok: false, error: '查詢次數過多，請稍後再試' }, 429);
  const b = await L.readJson(req, 600).catch(() => ({})), id = s(b.id, 20).toUpperCase(), none = () => L.json({ ok: false, error: '找不到這筆資料，請核對編號與查詢碼' }, 404);
  if (!/^SR-\d{6}-[A-Z0-9]{4}$/.test(id) || !L.safeEqual(s(b.key, 40), await key(env, id))) return none();
  const r = await env.DB.prepare('SELECT lead_id, created_at, status, district, intent FROM renovation_leads WHERE lead_id=?').bind(id).first(); if (!r) return none();
  if (b.delete === true) { await wipe(env, id); await audit(env, req, 'visitor', 'renovation.self_delete', id); return L.json({ ok: true, deleted: true }); }
  return L.json({ ok: true, id, created: r.created_at, status: r.status, district: r.district, intent: INTENTS[r.intent] });
}
async function event(req, env) {
  if (!L.sameOrigin(req, env)) return L.json({ ok: false }, 403);
  if (!on(env) || /bot|crawl|spider|headless|lighthouse|preview/i.test(req.headers.get('user-agent') || '')) return L.json({ ok: true, saved: false });
  if (await L.limited(req, `rve:${await L.ipHash(env, req)}`, 60, 60)) return L.json({ ok: false }, 429);
  const b = await L.readJson(req, 300).catch(() => ({})); if (!EVENTS.includes(b.e)) return L.json({ ok: false }, 400);
  await bump(env, b.e, b.ch); return L.json({ ok: true, saved: true });
}

// ---------- 案例 ----------
export const CATEGORIES = ['自住翻新', '出租活化', '出售策略', '重建評估'];
export const ROLES = ['自有投資', '客戶委託', '其他已核實'];
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const SLUG = { 新竹市東區: 'east', 新竹市北區: 'north', 新竹市香山區: 'xiangshan', 竹北市: 'zhubei', 竹東鎮: 'zhudong', 新埔鎮: 'xinpu', 關西鎮: 'guanxi', 湖口鄉: 'hukou', 新豐鄉: 'xinfeng', 芎林鄉: 'qionglin', 橫山鄉: 'hengshan', 北埔鄉: 'beipu', 寶山鄉: 'baoshan', 峨眉鄉: 'emei', 尖石鄉: 'jianshi', 五峰鄉: 'wufeng' };
const NUMS = ['age_at_renovation', 'area_ping', 'days', 'cost_total', 'rent_before', 'rent_after', 'sale_price'], TEXTS = ['problem', 'decision', 'work_scope', 'outcome', 'notes'], FLAGS = ['photo_rights', 'same_property_confirmed', 'disclosure_consent', 'privacy_masked', 'numbers_verified'];
export function cleanCase(b, old = {}) {
  const x = { ...old }, set = (k, f) => { if (k in b) x[k] = f(b[k]); };
  set('title', (v) => s(v, 40)); set('goal', (v) => s(v, 120)); set('category', (v) => pick(v, CATEGORIES)); set('project_role', (v) => pick(v, ROLES)); set('district', (v) => pick(v, DISTRICTS)); set('building_type', (v) => pick(v, TYPES));
  for (const k of NUMS) set(k, (v) => { const n = num(v); return n === null || n < 0 ? null : n; });
  for (const k of TEXTS) set(k, (v) => s(v, 1500));
  for (const k of ['renovated_from', 'renovated_to', 'result_date']) set(k, (v) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(v || '') ? v : ''));
  set('works', (v) => WORKS.filter((w) => Array.isArray(v) && v.includes(w)));
  set('cost_note', (v) => s(v, 200)); // 總額包含什麼、不包含什麼
  set('result_basis', (v) => s(v, 300)); // 數字的口徑與來源說明
  set('itemized_cost', (v) => (Array.isArray(v) ? v.slice(0, 30).map((q) => ({ item: s(q?.item, 40), amount: num(q?.amount) })).filter((q) => q.item && q.amount !== null && q.amount >= 0) : []));
  set('video_url', (v) => socialLink(v)); set('cover', (v) => (/^[a-f0-9]{16}$/.test(v || '') ? v : ''));
  set('split_rooms', (v) => (Array.isArray(v) ? v.slice(0, 20).map((q) => s(q, 12)).filter(Boolean) : [])); // 前後角度不同的空間：並排，不做拖曳對照
  for (const k of [...FLAGS, 'featured']) set(k, (v) => v === true);
  return x;
}
/** 發布前必須補齊的項目；任何數字都要核對過，並留下佐證位置 */
export function missing(x, priv = '', photos = []) {
  const m = [], need = (ok, t) => { if (!ok) m.push(t); }, has = (...k) => k.some((q) => x[q] !== null && x[q] !== undefined && x[q] !== '');
  need(x.title, '標題'); need(x.goal, '一句話重點'); need(x.category, '分類'); need(x.project_role, '自有投資或客戶委託'); need(x.district, '行政區'); need(x.building_type, '房屋類型'); need(x.works?.length || x.work_scope, '做了哪些工項');
  need(hasPair(photos), '同一個空間的改造前和完工後照片，至少各一張');
  need(x.photo_rights, '確認照片可以使用'); need(x.same_property_confirmed, '確認前後是同一間房子'); need(x.disclosure_consent, '確認屋主同意公開'); need(x.privacy_masked, '確認門牌、人臉和個資都遮住了');
  const cost = has('cost_total') || x.itemized_cost?.length, result = has('rent_before', 'rent_after', 'sale_price');
  if (has('cost_total')) need(x.cost_note, '投入金額包含什麼');
  if (result) { need(x.result_date, '租金或售價是什麼時候的'); need(x.result_basis, '租金或售價怎麼算的'); }
  if (cost || result) { need(x.numbers_verified, '確認數字核對過'); need(priv, '數字的佐證放在哪裡'); }
  return m;
}
const PUBLIC = ['title', 'goal', 'category', 'project_role', 'district', 'building_type', ...NUMS, ...TEXTS, 'works', 'cost_note', 'itemized_cost', 'renovated_from', 'renovated_to', 'result_date', 'result_basis', 'video_url', 'cover', 'split_rooms', 'featured'];
const publicCase = (r) => { const x = JSON.parse(r.data_json); return { slug: r.slug, published_at: (r.published_at || r.created_at).slice(0, 10), updated_at: (r.updated_at || r.created_at).slice(0, 10), ...Object.fromEntries(PUBLIC.map((k) => [k, x[k]]).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length))) }; };

export async function renovationApi(req, env, p, audit) {
  if (p === '/api/renovation/status') return L.json({ ok: true, lead_capture: on(env), email_ready: M.configured(env), alert_ready: !!env.ADMIN_ALERT_EMAIL && M.configured(env) });
  if (req.method === 'GET' && p === '/api/renovation/content') return L.json(await publicContent(env, publicCase));
  const ph = req.method === 'GET' && p.match(/^\/api\/renovation\/photo\/([a-f0-9]{16})$/);
  if (ph) { const b = await publicPhoto(env, ph[1]); return b ? new Response(b, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', ...L.SEC_HEADERS } }) : L.json({ ok: false, error: 'not found' }, 404); }
  if (req.method === 'POST') { if (p === '/api/renovation/lead') return lead(req, env); if (p === '/api/renovation/mine') return mine(req, env, audit); if (p === '/api/renovation/event') return event(req, env); }
  return L.json({ ok: false, error: 'not found' }, 404);
}

// ---------- 後台 ----------
async function row(env, r) {
  return { lead_id: r.lead_id, created_at: r.created_at, updated_at: r.updated_at, name: await dec(env, r.name_enc), contact: { kind: r.contact_kind, value: await dec(env, r.contact_enc) }, district: r.district, building_type: r.building_type, condition: r.condition, intent: INTENTS[r.intent], budget: r.budget, message: await dec(env, r.message_enc),
    status: r.status, assigned_to: r.assigned_to || '', next_action: (await dec(env, r.next_action_enc)) || '', notes: JSON.parse((await dec(env, r.notes_enc)) || '[]'), history: JSON.parse(r.history_json || '[]'), origin: r.origin, utm: { source: r.utm_source, medium: r.utm_medium, campaign: r.utm_campaign }, consent_version: r.consent_version, consent_at: r.consent_at, notify_status: r.notify_status, is_test: !!r.is_test };
}
const cell = (v) => { const t = String(v ?? '').replace(/"/g, '""'); return /^[=+\-@\t\r]/.test(t) ? `"'${t}"` : `"${t}"`; }; // 防 CSV 公式注入
export async function renovationAdmin(req, env, path, user, audit) {
  const rank = { owner: 3, editor: 2, viewer: 1 }, can = (r) => rank[user.role] >= rank[r], no = () => L.json({ ok: false, error: '這個帳號沒有權限' }, 403), log = (a, t = '', d = '') => audit(env, req, user.id, `renovation.${a}`, t, d);
  if (path === 'me') return L.json({ ok: true, role: user.role, statuses: STATUSES, categories: CATEGORIES, roles: ROLES, districts: DISTRICTS, types: TYPES, kinds: KINDS, rooms: ROOMS, works: WORKS, note_tags: NOTE_TAGS, partner_kinds: PARTNER_KINDS, slots: SLOTS, lead_capture: on(env) });
  if (path === 'leads' && req.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM renovation_leads ORDER BY created_at DESC LIMIT 1000').all()).results; await log('leads.list', '', String(rows.length));
    return L.json({ ok: true, items: await Promise.all(rows.map((r) => row(env, r))) });
  }
  const m = path.match(/^leads\/(SR-\d{6}-[A-Z0-9]{4})$/);
  if (m && req.method === 'POST') {
    if (!can('editor')) return no();
    const b = await L.readJson(req, 6000).catch(() => ({})), r = await env.DB.prepare('SELECT * FROM renovation_leads WHERE lead_id=?').bind(m[1]).first(); if (!r) return L.json({ ok: false, error: '找不到名單' }, 404);
    if (b.delete === true) { if (!can('owner')) return no(); await wipe(env, m[1]); await log('leads.delete', m[1]); return L.json({ ok: true, deleted: true }); }
    const now = L.nowIso(), hist = JSON.parse(r.history_json || '[]'), notes = JSON.parse((await dec(env, r.notes_enc)) || '[]'), st = pick(b.status, STATUSES) || r.status, as = typeof b.assigned_to === 'string' ? s(b.assigned_to, 30) : r.assigned_to || '';
    const seen = new Set(hist.map((q) => q.stage).filter(Boolean));
    if (st !== r.status) { hist.push({ at: now, by: user.id, action: `狀態：${r.status} → ${st}`, stage: st }); if (STAGE_EVENT[st] && !seen.has(st) && !r.is_test) await bump(env, STAGE_EVENT[st], r.origin); }
    if (as !== (r.assigned_to || '')) hist.push({ at: now, by: user.id, action: `負責人：${as || '未指派'}` });
    if (s(b.note, 2000)) notes.push({ at: now, by: user.id, text: s(b.note, 2000) });
    const next = typeof b.next_action === 'string' ? await enc(env, s(b.next_action, 300)) : r.next_action_enc, closed = CLOSED.includes(st) ? r.closed_at || now : null;
    await env.DB.prepare('UPDATE renovation_leads SET status=?, assigned_to=?, next_action_enc=?, notes_enc=?, history_json=?, updated_at=?, closed_at=? WHERE lead_id=?').bind(st, as, next, await enc(env, JSON.stringify(notes)), JSON.stringify(hist), now, closed, m[1]).run();
    await log('leads.update', m[1], st);
    return L.json({ ok: true, item: await row(env, await env.DB.prepare('SELECT * FROM renovation_leads WHERE lead_id=?').bind(m[1]).first()) });
  }
  if (path === 'export.csv') {
    if (!can('owner')) return no();
    const rows = await Promise.all((await env.DB.prepare('SELECT * FROM renovation_leads WHERE is_test=0 ORDER BY created_at DESC').all()).results.map((r) => row(env, r)));
    const out = [['編號', '建立時間', '稱呼', '聯絡方式', '內容', '地區', '類型', '屋況', '想法', '預算', '狀態', '負責人', '下一步', '來源', '活動', '同意版本', '同意時間'], ...rows.map((x) => [x.lead_id, x.created_at, x.name, x.contact.kind, x.contact.value, x.district, x.building_type, x.condition, x.intent, x.budget, x.status, x.assigned_to, x.next_action, x.origin, x.utm.campaign, x.consent_version, x.consent_at])];
    await log('leads.export', '', String(rows.length));
    return new Response('\ufeff' + out.map((q) => q.map(cell).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="renovation-leads-${L.taipeiDate()}.csv"`, 'cache-control': 'no-store' } });
  }
  if (path === 'funnel') {
    const since = L.taipeiDate(new Date(Date.now() - 90 * 864e5)), items = (await env.DB.prepare('SELECT event, source, SUM(n) n FROM lead_events WHERE brand_id=? AND day>=? GROUP BY event, source').bind(BRAND, since).all()).results;
    return L.json({ ok: true, since, items });
  }
  if (path === 'audit') { if (!can('owner')) return no(); return L.json({ ok: true, items: (await env.DB.prepare("SELECT actor, action, target, detail, at FROM audit_logs WHERE action LIKE 'renovation.%' ORDER BY id DESC LIMIT 200").all()).results }); }
  const privOf = async (r) => JSON.parse((await dec(env, r.private_enc)) || '{}'), out = async (r, given) => { const data = JSON.parse(r.data_json), priv = await privOf(r), photos = given || (await photosOf(env, r.id, true)); return { id: r.id, slug: r.slug, status: r.status, ...data, evidence_ref_private: priv.evidence || '', notes_private: priv.notes || '', photos, history: JSON.parse(r.history_json || '[]'), missing: missing(data, priv.evidence, photos), updated_at: r.updated_at || r.created_at }; };
  const more = await contentAdmin(req, env, path, { can, no, log, user, caseRow: async (id) => { const r = await env.DB.prepare('SELECT * FROM renovation_cases WHERE id=?').bind(id).first(); return r && { ...r, priv: await privOf(r) }; }, caseMissing: (r, photos) => missing(JSON.parse(r.data_json), r.priv.evidence, photos) });
  if (more) return more;
  if (path === 'cases' && req.method === 'GET') { // 列表：每件只帶一張縮圖（封面、完工後，或第一張），打開案例時才讀全部
    const rows = (await env.DB.prepare('SELECT * FROM renovation_cases ORDER BY created_at DESC').all()).results, all = await photoMap(env), pick1 = [];
    for (const r of rows) { const L2 = all.get(r.id) || [], cv = JSON.parse(r.data_json).cover, p = L2.find((q) => q.id === cv) || L2.find((q) => q.kind === 'after') || L2[0]; if (p) pick1.push(p); }
    await addThumbs(env, pick1); return L.json({ ok: true, items: await Promise.all(rows.map((r) => out(r, all.get(r.id) || []))) });
  }
  const c = path.match(/^cases(?:\/([a-f0-9-]{36}))?$/);
  if (c && req.method === 'POST') {
    if (!can('editor')) return no();
    const b = await L.readJson(req, 40000).catch(() => ({})), old = c[1] ? await env.DB.prepare('SELECT * FROM renovation_cases WHERE id=?').bind(c[1]).first() : null; if (c[1] && !old) return L.json({ ok: false, error: '找不到案例' }, 404);
    if (b.delete === true) { if (!old) return L.json({ ok: false, error: '找不到案例' }, 404); if (!can('owner')) return no(); if (old.status === 'published') return L.json({ ok: false, error: '請先下架，再刪除' }, 409); await env.DB.batch([env.DB.prepare('DELETE FROM renovation_cases WHERE id=?').bind(c[1]), env.DB.prepare('DELETE FROM renovation_photos WHERE owner=?').bind(c[1])]); await log('cases.delete', c[1]); return L.json({ ok: true, deleted: true }); }
    const data = cleanCase(b, old ? JSON.parse(old.data_json) : {}), taken = async (v) => (await env.DB.prepare('SELECT 1 FROM renovation_cases WHERE slug=? AND id<>?').bind(v, c[1] || '').first());
    let slug = old?.status === 'published' ? old.slug : s(b.slug, 60).toLowerCase() || (old && !/^case-[0-9]+$/.test(old.slug) ? old.slug : ''); // 沒填就用行政區自動編號；公開中的網址不改
    if (slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return L.json({ ok: false, error: '網址代稱只能用小寫英文、數字和 -' }, 422); if (slug && (await taken(slug))) return L.json({ ok: false, error: '這個網址代稱已經用過' }, 409);
    if (!slug) for (let n = 1; ; n++) { slug = `${SLUG[data.district] || 'case'}-${n}`; if (!(await taken(slug))) break; }
    const p0 = old ? await privOf(old) : {}, photos = old ? await photosOf(env, old.id) : [], priv = { evidence: 'evidence_ref_private' in b ? s(b.evidence_ref_private, 500) : p0.evidence || '', notes: 'notes_private' in b ? s(b.notes_private, 2000) : p0.notes || '' };
    const was = old?.status || 'draft', st = pick(b.status, ['draft', 'review', 'published']) || was, miss = missing(data, priv.evidence, photos);
    if (st === 'published' && !can('owner')) return no(); // 發布與修改已發布案例，都只有擁有者可以做
    if (was === 'published' && !can('owner')) return no();
    if (st === 'published' && miss.length) return L.json({ ok: false, error: `還缺：${miss.join('、')}`, missing: miss }, 422);
    const id = c[1] || L.uid(), now = L.nowIso(), hist = JSON.parse(old?.history_json || '[]'); hist.push({ at: now, by: user.id, action: old ? (st !== was ? `${was} → ${st}` : '修改') : '建立' });
    await env.DB.prepare(`INSERT INTO renovation_cases (id, slug, status, data_json, private_enc, history_json, created_at, updated_at, updated_by, published_at) VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, status=excluded.status, data_json=excluded.data_json, private_enc=excluded.private_enc, history_json=excluded.history_json, updated_at=excluded.updated_at, updated_by=excluded.updated_by, published_at=excluded.published_at`)
      .bind(id, slug, st, JSON.stringify(data), await enc(env, JSON.stringify(priv)), JSON.stringify(hist.slice(-100)), old?.created_at || now, now, user.id, st === 'published' ? old?.published_at || now : null).run();
    await log(old ? 'cases.update' : 'cases.create', id, st);
    const site = st === 'published' || was === 'published' ? await touchSite(env) : undefined; // 公開內容有變才更新網站
    return L.json({ ok: true, site, item: await out(await env.DB.prepare('SELECT * FROM renovation_cases WHERE id=?').bind(id).first()) });
  }
  return L.json({ ok: false, error: 'not found' }, 404);
}
/** 每小時清理：RENOVATION_RETENTION_MONTHS 由 Simon 核定後才設定；沒設定就不刪任何資料 */
export async function renovationPurge(env) {
  const n = Number(env.RENOVATION_RETENTION_MONTHS); if (!(n >= 1)) return 0;
  const d = new Date(); d.setUTCMonth(d.getUTCMonth() - n);
  const r = await env.DB.prepare('DELETE FROM renovation_leads WHERE closed_at IS NOT NULL AND closed_at < ?').bind(d.toISOString()).run();
  await env.DB.prepare('DELETE FROM renovation_dedupe WHERE created_at < ?').bind(new Date(Date.now() - 2 * 864e5).toISOString()).run();
  return r.meta.changes;
}
