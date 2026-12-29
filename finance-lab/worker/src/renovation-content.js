// 老屋價值再造的可編輯內容：案例照片（改造前、施工中、完工後）、現場筆記、屋主的話、網站設定
// 公開：GET /api/renovation/content（網站建置時讀）、GET /api/renovation/photo/<id>（base64 JPEG，只給已公開的）
// 後台：/api/admin/renovation/photos、/content；公開內容有變時，自動觸發網站重新產生（deploy.yml）
import * as L from './lib.js';
import { dispatchWorkflow } from './scheduler.js';

export const KINDS = { before: '改造前', during: '施工中', after: '完工後' };
export const ROOMS = ['客廳', '廚房', '浴室', '臥室', '餐廳', '陽台', '玄關走道', '外觀', '頂樓', '水電管線', '其他'];
export const WORKS = ['拆除清運', '防水抓漏', '水電管線', '泥作', '隔間', '木作', '廚房', '浴室', '地板', '油漆', '門窗', '燈光', '冷氣', '系統櫃', '家具佈置', '外牆頂樓'];
export const NOTE_TAGS = ['出租', '出售', '買屋', '施工', '安全', '整棟樓', '其他'];
/** 首頁可以換成自己照片的位置；沒放就用網站的 3D 示意圖 */
export const SLOTS = ['worry-1', 'worry-2', 'worry-3', 'worry-4', 'vacancy', 'final'];
export const PARTNER_KINDS = ['建築師', '營造業', '室內裝修業', '水電', '不動產仲介', '租賃住宅服務業', '地政士', '其他'];
const LIMIT = { perCase: 60, total: 600, b64: 960_000, sm: 80_000 };
const s = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const pick = (v, list) => (list.includes(v) ? v : '');
const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
const link = (v) => { const u = s(v, 300); return /^https:\/\/((www|m|web)\.)?(facebook\.com|fb\.watch|instagram\.com|threads\.(net|com)|youtube\.com|youtu\.be|simonhc\.com|market\.simonhc\.com)\//.test(u) ? u : ''; };
export { link as socialLink };

// ---------- 照片 ----------
const META = 'id, owner, kind, room, alt, sort, w, h, bytes';
const pub = (r) => ({ id: r.id, kind: r.kind, room: r.room, alt: r.alt, w: r.w, h: r.h });
export async function photosOf(env, owner, thumbs = false) { return (await env.DB.prepare(`SELECT ${META}${thumbs ? ', sm' : ''} FROM renovation_photos WHERE owner=? ORDER BY sort, created_at`).bind(owner).all()).results; }
/** 一次讀出所有照片的資料（不含圖），依歸屬分組；避免每個案例各查一次，超過免費方案一次請求 50 次查詢的上限 */
export async function photoMap(env) { const m = new Map(); for (const r of (await env.DB.prepare(`SELECT ${META} FROM renovation_photos ORDER BY sort, created_at`).all()).results) m.set(r.owner, [...(m.get(r.owner) || []), r]); return m; }
/** 只替指定的照片補上縮圖 */
export async function addThumbs(env, list) { for (let i = 0; i < list.length; i += 90) { const part = list.slice(i, i + 90), got = new Map((await env.DB.prepare(`SELECT id, sm FROM renovation_photos WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part.map((p) => p.id)).all()).results.map((r) => [r.id, r.sm])); for (const p of part) p.sm = got.get(p.id); } }
/** 同一個空間同時有改造前和完工後，才能左右拉著比 */
export const hasPair = (photos) => photos.some((a) => a.kind === 'before' && photos.some((b) => b.kind === 'after' && b.room === a.room));
/** 內容是「大圖\n縮圖」兩段 base64 JPEG；不解碼，只檢查格式，避免用掉太多運算時間 */
async function image(req) {
  if (Number(req.headers.get('content-length') || 0) > LIMIT.b64 + LIMIT.sm + 10) return null;
  const t = await req.text(), i = t.indexOf('\n'), lg = t.slice(0, i), sm = t.slice(i + 1), ok = (x, n) => x.length > 200 && x.length <= n && x.startsWith('/9j/') && /^[A-Za-z0-9+/]+={0,2}$/.test(x);
  return i > 0 && ok(lg, LIMIT.b64) && ok(sm, LIMIT.sm) ? { lg, sm, bytes: Math.round((lg.length + sm.length) * 0.75) } : null;
}
const size = (q) => { const w = Number(q.get('w')), h = Number(q.get('h')); return Number.isInteger(w) && Number.isInteger(h) && w >= 200 && h >= 200 && w <= 2000 && h <= 2000 ? { w, h } : null; };

// ---------- 內容 ----------
const getKey = async (env, key) => { const r = await env.DB.prepare('SELECT data_json, updated_at FROM renovation_content WHERE key=?').bind(key).first(); return r ? { ...JSON.parse(r.data_json), updated_at: r.updated_at } : null; };
const putKey = (env, key, v, by) => env.DB.prepare('INSERT INTO renovation_content (key, data_json, updated_at, updated_by) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET data_json=excluded.data_json, updated_at=excluded.updated_at, updated_by=excluded.updated_by').bind(key, JSON.stringify(v), L.nowIso(), by).run();
async function list(env, type) { return (await env.DB.prepare('SELECT key, data_json, updated_at FROM renovation_content WHERE key LIKE ? ORDER BY key').bind(`${type}:%`).all()).results.map((r) => ({ id: r.key.slice(type.length + 1), ...JSON.parse(r.data_json), updated_at: r.updated_at })); }

const CLEAN = {
  note: (b) => ({ date: day(b.date), tag: pick(b.tag, NOTE_TAGS), title: s(b.title, 40), text: s(b.text, 300), take: s(b.take, 80), href: link(b.href), on: b.on === true }),
  quote: (b) => ({ text: s(b.text, 500), by: s(b.by, 30), date: /^\d{4}-\d{2}$/.test(b.date || '') ? b.date : '', case_slug: /^[a-z0-9-]{0,60}$/.test(b.case_slug || '') ? b.case_slug || '' : '', consent: b.consent === true, on: b.on === true }),
};
/** 公開前一定要有的內容 */
const NEED = {
  note: (x) => [!x.date && '日期', !x.tag && '分類', !x.title && '標題', !x.text && '內容'].filter(Boolean),
  quote: (x, photos) => [!x.text && !photos.length && '文字或截圖', !x.by && '稱呼', !x.consent && '本人同意公開'].filter(Boolean),
};
export function cleanSettings(b) {
  const e = [], v = b.service || {}, lid = s(b.line_id, 40).toLowerCase();
  if (lid && !/^@[a-z0-9._-]{3,30}$/.test(lid)) e.push('LINE ID 要以 @ 開頭，只有英文、數字和 . _ -');
  const plans = (Array.isArray(b.plans) ? b.plans : []).slice(0, 5).map((p) => ({ name: s(p?.name, 20), price: s(p?.price, 30), text: s(p?.text, 160) })).filter((p) => p.name || p.price || p.text);
  if (plans.some((p) => !p.name || !p.price)) e.push('每個服務方案都要有名稱和價格');
  const partners = (Array.isArray(b.partners) ? b.partners : []).slice(0, 12).map((p) => ({ name: s(p?.name, 40), kind: pick(p?.kind, PARTNER_KINDS), license: s(p?.license, 60), consent: p?.consent === true })).filter((p) => p.name || p.license);
  if (partners.some((p) => !p.name || !p.kind || !p.license)) e.push('每家合作業者都要有名稱、類別和登記證字號');
  // 首頁模組：依順序存 [{ id, on }]；名稱與預設順序由前台決定
  const seen = new Set(), home = (Array.isArray(b.home) ? b.home : []).slice(0, 20).filter((x) => /^[a-z]{2,12}$/.test(x?.id || '') && !seen.has(x.id) && seen.add(x.id)).map((x) => ({ id: x.id, on: x.on !== false }));
  const r = b.reviewer || {}, reviewer = { name: s(r.name, 30), title: s(r.title, 30), license: s(r.license, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : '', consent: r.consent === true };
  return { errors: e, v: { line_id: lid, service: { area: s(v.area, 120), fee: s(v.fee, 200), reply: s(v.reply, 40), partners: s(v.partners, 200) }, plans, partners, reviewer, home } };
}
/** 對外只給可以公開的：沒取得同意的業者、核對者不輸出 */
function publicSettings(x) {
  if (!x) return {};
  const r = x.reviewer || {}, o = { line_id: x.line_id || '', service: Object.fromEntries(Object.entries(x.service || {}).filter(([, v]) => v)), plans: x.plans || [], partners: (x.partners || []).filter((p) => p.consent).map(({ consent, ...p }) => p), home: x.home || [] };
  if (r.name && r.consent) o.reviewer = { name: r.name, title: r.title, license: r.license, date: r.date };
  return o;
}

// ---------- 公開內容有變：通知網站重新產生 ----------
const GAP = 150e3; // 一次部署約 2–3 分鐘；太密集的修改合併成下一次
export async function touchSite(env) {
  const now = Date.now(), st = (await getKey(env, 'site_state')) || {}, next = { sent: st.sent || 0, dirty: now, tries: 0, last: st.last || '' };
  if (now - next.sent > GAP) { const r = await dispatchWorkflow(env, 'deploy.yml', null, '網站更新'); next.last = r.message; if (r.ok) { next.sent = now; next.dirty = 0; } else if (r.skipped) next.off = true; }
  await putKey(env, 'site_state', next, 'system');
  return next.off ? 'off' : next.dirty ? 'queued' : 'sent';
}
/** 每 5 分鐘：還有沒送出的更新就補送；連續失敗 24 次（約 2 小時）就停，等下一次修改 */
export async function contentTick(env) {
  const st = await getKey(env, 'site_state'); if (!st?.dirty || st.tries >= 24 || Date.now() - (st.sent || 0) < GAP) return null;
  const t = Date.now(), r = await dispatchWorkflow(env, 'deploy.yml', null, '網站更新');
  await putKey(env, 'site_state', { ...st, updated_at: undefined, last: r.message, tries: r.ok ? 0 : st.tries + 1, ...(r.ok ? { sent: t, dirty: 0 } : {}) }, 'system');
  return r;
}

const slotsOf = async (env, f, thumbs) => Object.fromEntries((await env.DB.prepare(`SELECT ${META}${thumbs ? ', sm' : ''} FROM renovation_photos WHERE owner LIKE 'slot:%'`).all()).results.filter((r) => SLOTS.includes(r.owner.slice(5))).map((r) => [r.owner.slice(5), f(r)]));
/** 網站建置時讀的完整公開內容 */
export async function publicContent(env, publicCase) {
  const rows = (await env.DB.prepare("SELECT * FROM renovation_cases WHERE status='published' ORDER BY published_at DESC").all()).results, all = await photoMap(env), of = (k) => (all.get(k) || []).map(pub), cases = rows.map((r) => ({ ...publicCase(r), photos: of(r.id) }));
  const shown = async (type) => { const out = []; for (const x of (await list(env, type)).filter((q) => q.on)) { const p = of(`${type}:${x.id}`); if (!NEED[type](x, p).length) out.push({ ...x, on: undefined, consent: undefined, photo: p[0] }); } return out.sort((a, b) => (b.date || '').localeCompare(a.date || '')); };
  return { ok: true, cases, notes: await shown('note'), quotes: await shown('quote'), slots: await slotsOf(env, pub), settings: publicSettings(await getKey(env, 'settings')) };
}
export async function publicPhoto(env, id) {
  const r = await env.DB.prepare('SELECT owner, lg FROM renovation_photos WHERE id=?').bind(id).first(); if (!r) return null;
  const [type, key] = r.owner.includes(':') ? r.owner.split(':') : ['case', r.owner];
  if (type === 'case') return (await env.DB.prepare("SELECT 1 FROM renovation_cases WHERE id=? AND status='published'").bind(key).first()) ? r.lg : null;
  if (type === 'slot') return SLOTS.includes(key) ? r.lg : null;
  const x = await getKey(env, r.owner); return x?.on && !NEED[type](x, [1]).length ? r.lg : null;
}

/** 後台：照片、筆記、屋主的話、設定。ctx 由 renovation.js 傳入（權限、紀錄、案例狀態與缺件檢查） */
export async function contentAdmin(req, env, path, ctx) {
  const { can, no, log, user, caseRow, caseMissing } = ctx, bad = (error, st = 422) => L.json({ ok: false, error }, st), q = new URL(req.url).searchParams;
  // 修改公開中的內容要擁有者；回傳這個內容目前是不是公開
  const guard = async (owner) => {
    const [type, key] = owner.includes(':') ? owner.split(':') : ['case', owner];
    if (type === 'case') { const r = await caseRow(key); return r ? { type, row: r, live: r.status === 'published' } : null; }
    if (type === 'slot') return SLOTS.includes(key) ? { type, row: {}, live: true } : null; // 首頁圖片一放就公開
    const x = NEED[type] && (await getKey(env, owner)); return x ? { type, row: x, live: x.on === true } : null;
  };
  const done = async (g, body) => L.json({ ok: true, ...body, ...(g.live ? { site: await touchSite(env) } : {}) });

  if (path === 'photos' && req.method === 'GET') return L.json({ ok: true, items: await photosOf(env, s(q.get('owner'), 60), true) });
  if (path === 'photos' && req.method === 'POST') {
    if (!can('editor')) return no();
    const owner = s(q.get('owner'), 60), g = await guard(owner); if (!g) return bad('找不到要放照片的內容', 404); if (g.live && !can('owner')) return no();
    const kind = g.type === 'case' ? (KINDS[q.get('kind')] ? q.get('kind') : '') : g.type, room = g.type === 'case' ? s(q.get('room'), 12) : '', wh = size(q); if (!kind || (g.type === 'case' && !room)) return bad('請選空間，以及改造前、施工中或完工後');
    const im = wh && (await image(req)); if (!im) return bad('照片格式不正確，請重新選一次');
    const n = await env.DB.prepare('SELECT COUNT(*) total, SUM(owner=?) mine, MAX(sort) top FROM renovation_photos').bind(owner).first();
    if (n.total >= LIMIT.total) return bad(`照片總數已達 ${LIMIT.total} 張，請先刪掉用不到的`, 409); if (g.type === 'case' && (n.mine || 0) >= LIMIT.perCase) return bad(`每個案例最多 ${LIMIT.perCase} 張`, 409);
    const id = L.uid().replace(/-/g, '').slice(0, 16);
    const add = env.DB.prepare('INSERT INTO renovation_photos (id, owner, kind, room, alt, sort, w, h, bytes, lg, sm, created_at, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, owner, kind, room, s(q.get('alt'), 60), (n.top || 0) + 1, wh.w, wh.h, im.bytes, im.lg, im.sm, L.nowIso(), user.id);
    await env.DB.batch(g.type === 'case' ? [add] : [env.DB.prepare('DELETE FROM renovation_photos WHERE owner=?').bind(owner), add]); // 筆記、見證和首頁圖片只放一張，新的會換掉舊的
    await log('photos.add', owner, `${kind} ${room}`);
    return done(g, { photo: { id, owner, kind, room, alt: s(q.get('alt'), 60), sort: (n.top || 0) + 1, ...wh, bytes: im.bytes, sm: im.sm } });
  }
  const m = path.match(/^photos\/([a-f0-9]{16})(\/image)?$/);
  if (m) {
    const r = await env.DB.prepare(`SELECT ${META} FROM renovation_photos WHERE id=?`).bind(m[1]).first(); if (!r) return bad('找不到照片', 404);
    if (req.method === 'GET') { const x = await env.DB.prepare('SELECT lg FROM renovation_photos WHERE id=?').bind(r.id).first(); return new Response(x.lg, { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', ...L.SEC_HEADERS } }); }
    if (!can('editor')) return no(); const g = await guard(r.owner); if (!g) return bad('找不到照片所屬的內容', 404); if (g.live && !can('owner')) return no();
    if (m[2]) { // 遮蔽或裁切後換掉原圖
      const wh = size(q), im = wh && (await image(req)); if (!im) return bad('照片格式不正確');
      await env.DB.prepare('UPDATE renovation_photos SET lg=?, sm=?, w=?, h=?, bytes=? WHERE id=?').bind(im.lg, im.sm, wh.w, wh.h, im.bytes, r.id).run();
      // 換檔名，網站才不會沿用舊圖
      const id = L.uid().replace(/-/g, '').slice(0, 16); await env.DB.prepare('UPDATE renovation_photos SET id=? WHERE id=?').bind(id, r.id).run(); await log('photos.replace', r.owner, `${r.id} → ${id}`);
      return done(g, { photo: { ...r, ...wh, id, bytes: im.bytes, sm: im.sm } });
    }
    const b = await L.readJson(req, 2000).catch(() => ({})), rest = async () => (await photosOf(env, r.owner)).filter((x) => x.id !== r.id);
    if (b.delete === true) {
      if (g.live && (g.type === 'case' ? caseMissing(g.row, await rest()).length : NEED[g.type]?.(g.row, []).length)) return bad('公開中的內容不能刪掉這張，會少掉必要的照片。請先補上新的，或先下架', 409);
      await env.DB.prepare('DELETE FROM renovation_photos WHERE id=?').bind(r.id).run(); await log('photos.delete', r.owner, r.id); return done(g, { deleted: true });
    }
    const next = { ...r, alt: 'alt' in b ? s(b.alt, 60) : r.alt, kind: g.type === 'case' && KINDS[b.kind] ? b.kind : r.kind, room: g.type === 'case' && s(b.room, 12) ? s(b.room, 12) : r.room };
    if (g.live && g.type === 'case' && caseMissing(g.row, [...(await rest()), next]).length) return bad('公開中的案例至少要留一組同一個空間的前後照片', 409);
    if (b.move === -1 || b.move === 1) { // 和同一組的前一張或後一張交換順序
      const same = (await photosOf(env, r.owner)).filter((x) => x.kind === r.kind && x.room === r.room), o = same[same.findIndex((x) => x.id === r.id) + b.move];
      if (o) { next.sort = o.sort; await env.DB.prepare('UPDATE renovation_photos SET sort=? WHERE id=?').bind(r.sort, o.id).run(); }
    }
    await env.DB.prepare('UPDATE renovation_photos SET alt=?, kind=?, room=?, sort=? WHERE id=?').bind(next.alt, next.kind, next.room, next.sort, r.id).run(); await log('photos.update', r.owner, r.id);
    return done(g, { photo: next });
  }

  if (path === 'content' && req.method === 'GET') {
    const all = await photoMap(env), w = async (type) => (await list(env, type)).map((x) => { const p = all.get(`${type}:${x.id}`) || []; return { ...x, photo: p[0] || null, missing: NEED[type](x, p) }; });
    const u = await env.DB.prepare('SELECT COUNT(*) n, SUM(bytes) b FROM renovation_photos').first();
    const N = await w('note'), Q = await w('quote'); await addThumbs(env, [...N, ...Q].map((x) => x.photo).filter(Boolean));
    return L.json({ ok: true, notes: N.sort((a, b) => (b.date || '').localeCompare(a.date || '')), quotes: Q, slots: await slotsOf(env, (r) => r, true), settings: (await getKey(env, 'settings')) || {}, photos: { n: u.n, bytes: u.b || 0, max: LIMIT.total }, site: await getKey(env, 'site_state') });
  }
  if (path === 'settings' && req.method === 'POST') {
    if (!can('owner')) return no(); // 只送有改的欄位也可以，其他維持原樣
    const { errors, v } = cleanSettings({ ...((await getKey(env, 'settings')) || {}), ...(await L.readJson(req, 20000).catch(() => ({}))) }); if (errors.length) return bad(errors.join('；'));
    await putKey(env, 'settings', v, user.id); await log('settings.update'); return L.json({ ok: true, settings: v, site: await touchSite(env) });
  }
  const c = path.match(/^(note|quote)s(?:\/([a-f0-9]{12}))?$/);
  if (c && req.method === 'POST') {
    if (!can('editor')) return no();
    const type = c[1], id = c[2] || L.uid().replace(/-/g, '').slice(0, 12), key = `${type}:${id}`, old = c[2] ? await getKey(env, key) : null; if (c[2] && !old) return bad('找不到這一則', 404);
    if (old?.on && !can('owner')) return no();
    const b = await L.readJson(req, 6000).catch(() => ({}));
    if (b.delete === true) { if (!old) return bad('找不到這一則', 404); await env.DB.batch([env.DB.prepare('DELETE FROM renovation_content WHERE key=?').bind(key), env.DB.prepare('DELETE FROM renovation_photos WHERE owner=?').bind(key)]); await log(`${type}s.delete`, id); return done({ live: old.on }, { deleted: true }); }
    const v = CLEAN[type]({ ...(old || {}), ...b }), p = c[2] ? await photosOf(env, key, true) : [], miss = NEED[type](v, p); if (v.on && !can('owner')) return no(); if (v.on && miss.length) return bad(`還缺：${miss.join('、')}`);
    await putKey(env, key, v, user.id); await log(`${type}s.${old ? 'update' : 'create'}`, id, v.on ? '公開' : '草稿');
    return done({ live: v.on || old?.on }, { item: { id, ...v, photo: p[0] || null, missing: miss } });
  }
  return null;
}
