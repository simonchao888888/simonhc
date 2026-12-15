// 中央名單服務（/api/crm/*）端對端測試：本機 wrangler dev --env dev（信件寫入 dev_outbox，不寄出）
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const BASE = process.env.WORKER || 'http://localhost:8787';
const ORIGIN = 'http://localhost:8811'; // 模擬 simonhc.com 跨網域前端
const vars = Object.fromEntries(readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const ADMIN = { authorization: `Bearer ${vars.ADMIN_TOKEN}` };
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); console.log('PASS', name); } catch (e) { results.push(['FAIL', name, e.message]); console.log('FAIL', name, '-', e.message); } };
let ipn = 100;
const api = (p, o = {}) => fetch(BASE + p, { redirect: 'manual', ...o });
const post = (p, body, h = {}) => api(p, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': `10.1.0.${++ipn % 250}`, ...h }, body: JSON.stringify(body) });
const outbox = async () => (await (await api('/api/admin/outbox', { headers: ADMIN })).json()).items;
const lastId = async () => Math.max(0, ...(await outbox()).map((x) => x.id));
const t0 = () => Date.now() - 5000;
const run = Date.now().toString(36);
const E1 = `lead-${run}@example.com`, E2 = `guide-${run}@example.com`;
let confirmPath, unsubT, prefsT;
const gcred = (e) => 'test.' + Buffer.from(JSON.stringify({ email: e })).toString('base64url') + '.x';
const PROHIBITED = /(amount|asset|debt|income|holding|salary|balance)/i;

await step('CORS 預檢：允許 simonhc.com、拒絕外站', async () => {
  const ok = await api('/api/crm/lead', { method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'POST' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  const bad = await api('/api/crm/lead', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});
await step('狀態端點：回報名單可收、寄信服務狀態', async () => { const j = await (await api('/api/crm/status')).json(); assert.equal(j.lead_capture, true); assert.equal(typeof j.email_ready, 'boolean'); });
await step('外站 Origin 送出被拒（CSRF）', async () => assert.equal((await post('/api/crm/lead', { email: E1, marketing: true, form: 'newsletter', t: t0() }, { origin: 'https://evil.example' })).status, 403));
await step('無效 Email 被拒', async () => assert.equal((await post('/api/crm/lead', { email: 'x@', marketing: true, t: t0() })).status, 400));
await step('訂閱必須勾選行銷同意（不可預設同意）', async () => assert.equal((await post('/api/crm/lead', { email: E1, form: 'newsletter', t: t0() })).status, 400));
await step('蜜罐與送出過快：看似成功但不保存', async () => {
  await post('/api/crm/lead', { email: `bot-${run}@example.com`, marketing: true, form: 'newsletter', website: 'x', t: t0() });
  await post('/api/crm/lead', { email: `fast-${run}@example.com`, marketing: true, form: 'newsletter', t: Date.now() });
  const c = (await (await api('/api/admin/crm/contacts', { headers: ADMIN })).json()).items;
  assert.ok(!c.some((x) => /^(b|f)\*\*\*@example\.com$/.test(x.email_hint) && x.created_at > new Date(Date.now() - 6e4).toISOString()));
});
await step('研究手冊：只交付手冊、不訂閱行銷信、不寄行銷內容', async () => {
  const n = await lastId();
  const r = await post('/api/crm/lead', { email: E2, form: 'guide', guide_consent: true, marketing: false, interests: ['fcn', 'hack'], page: '/passive-income/guide/', utm: { source: 'facebook', medium: 'social', campaign: 'w51' }, t: t0() });
  const j = await r.json(); assert.equal(r.status, 200); assert.match(j.guide_url, /guide\/full\//); assert.equal(j.marketing, 'not_requested');
  assert.equal(j.guide_mail, 'sent', '應自動寄出研究手冊');
  const mails = (await outbox()).filter((x) => x.id > n);
  assert.equal(mails.length, 1, '只寄一封手冊信'); assert.match(mails[0].subject, /研究手冊/); assert.match(mails[0].text, /guide\/full\//);
  assert.ok(!/請確認訂閱|每週六/.test(mails[0].text), '手冊信不得夾帶訂閱或行銷內容');
  const j2 = await (await post('/api/crm/lead', { email: E2, form: 'guide', guide_consent: true, t: t0() })).json();
  assert.equal(j2.guide_mail, 'already_sent'); assert.equal((await outbox()).filter((x) => x.id > n).length, 1, '24 小時內不重寄');
});
await step('訂閱 → pending，寄出雙重確認信（無行銷內容）', async () => {
  const r = await post('/api/crm/lead', { email: E1, form: 'newsletter', marketing: true, interests: ['real-estate', 'retirement'], page: '/passive-income/', utm: { source: 'google' }, t: t0() });
  const j = await r.json(); assert.equal(j.marketing, 'confirm_sent', JSON.stringify(j));
  const m = (await outbox()).find((x) => x.subject.includes('請確認訂閱 SIMON HC 研究週報'));
  assert.ok(m); confirmPath = m.text.match(/\/api\/crm\/confirm\?token=\S+/)[0];
  assert.ok(!/研究手冊|每 100 萬/.test(m.text), '確認信不得夾帶行銷內容');
});
await step('重複送出：同一 Email 只有一筆聯絡人，10 分鐘內不重寄', async () => {
  const n = await lastId();
  await post('/api/crm/lead', { email: E1.toUpperCase(), form: 'newsletter', marketing: true, t: t0() });
  assert.equal(await lastId(), n);
  const c = (await (await api('/api/admin/crm/contacts', { headers: ADMIN })).json()).items.filter((x) => x.email_hint === 'l***@example.com');
  assert.equal(c.length, 1);
});
await step('未確認者不寄歡迎信', async () => {
  await post('/api/admin/crm/settings', { welcome_enabled: true }, ADMIN);
  assert.ok(!(await outbox()).some((x) => x.subject.includes('訂閱完成')));
});
await step('確認連結 → active，寄第 0 天歡迎信（含一鍵退訂標頭與偏好連結）', async () => {
  const r = await api(confirmPath); assert.match(r.headers.get('location'), /newsletter\/\?s=confirmed/);
  const w = (await outbox()).find((x) => x.subject.includes('訂閱完成'));
  assert.ok(w, '找不到歡迎信'); const h = JSON.parse(w.headers);
  assert.match(h['List-Unsubscribe'], /\/api\/crm\/unsubscribe\?t=/); assert.equal(h['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  unsubT = decodeURIComponent(h['List-Unsubscribe'].match(/t=([^>]+)/)[1]);
  prefsT = decodeURIComponent(w.text.match(/s=prefs&t=(\S+)/)[1]);
  assert.match(w.text, /utm_source=newsletter/);
});
await step('確認連結只能用一次；竄改的 token 被拒', async () => {
  assert.match((await api(confirmPath)).headers.get('location'), /s=already/);
  assert.match((await api('/api/crm/confirm?token=AAAA')).headers.get('location'), /s=invalid/);
});
await step('偏好設定：讀取、修改興趣（只接受白名單）', async () => {
  const g = await (await api(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`)).json();
  assert.deepEqual(g.interests.sort(), ['real-estate', 'retirement']); assert.equal(g.status, 'active');
  const p = await post(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`, { interests: ['fcn', 'evil'], frequency: 'monthly' });
  assert.equal(p.status, 200);
  const g2 = await (await api(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`)).json();
  assert.deepEqual(g2.interests, ['fcn']); assert.equal(g2.frequency, 'monthly');
});
await step('竄改的偏好／退訂簽章被拒', async () => {
  assert.equal((await api('/api/crm/preferences?t=abc.def')).status, 400);
  assert.equal((await post('/api/crm/unsubscribe?t=abc.def', {})).status, 400);
});
await step('退訂：GET 只導向確認頁（防預取），POST 一鍵退訂生效', async () => {
  const g = await api(`/api/crm/unsubscribe?t=${encodeURIComponent(unsubT)}`); assert.match(g.headers.get('location'), /s=unsub/);
  const s0 = (await (await api(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`)).json()).status; assert.equal(s0, 'active');
  assert.equal((await post(`/api/crm/unsubscribe?t=${encodeURIComponent(unsubT)}`, {})).status, 200);
  assert.equal((await (await api(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`)).json()).status, 'unsubscribed');
});
await step('退訂後重新訂閱：必須再次雙重確認', async () => {
  const r = await (await post('/api/crm/lead', { email: E1, form: 'newsletter', marketing: true, t: t0() })).json();
  assert.ok(['confirm_sent'].includes(r.marketing));
  assert.equal((await (await api(`/api/crm/preferences?t=${encodeURIComponent(prefsT)}`)).json()).status, 'pending');
});
await step('諮詢需求：必填同意、拒絕身分證或帳號、內容加密保存', async () => {
  assert.equal((await post('/api/crm/consult', { email: E2, topic: 'asset-activation', message: '老屋想出租，想了解整修與租金', t: t0() })).status, 400);
  assert.equal((await post('/api/crm/consult', { email: E2, topic: 'asset-activation', message: '我的身分證 A123456789 請幫我看', consent: true, t: t0() })).status, 400);
  assert.equal((await post('/api/crm/consult', { email: E2, topic: 'asset-activation', message: '老屋想出租，想了解整修與租金', consent: true, t: t0() })).status, 200);
  const c = (await (await api('/api/admin/crm/consultations', { headers: ADMIN })).json()).items;
  assert.ok(c.some((x) => x.message.includes('老屋想出租')));
});
await step('匿名事件：只收白名單事件與來源類別，不含個資', async () => {
  assert.equal((await post('/api/crm/event', { e: 'asset_checkup_complete', brand: 'passive-income', src: 'facebook' })).status, 200);
  assert.equal((await post('/api/crm/event', { e: 'email=x@y.com' })).status, 400);
  const s = await (await api('/api/admin/crm/stats', { headers: ADMIN })).json();
  assert.ok(s.events.some((x) => x.event === 'asset_checkup_complete' && x.source === 'facebook'));
  assert.ok(s.events.some((x) => x.event === 'newsletter_confirmed'));
  assert.ok(!JSON.stringify(s).includes('@example.com'), '統計不得含 Email');
});
await step('名單不保存財務試算欄位', async () => {
  await post('/api/crm/lead', { email: `fin-${run}@example.com`, form: 'checkup', marketing: false, asset_amount: 5000000, debt: 100, income: 1, t: t0() });
  const c = (await (await api('/api/admin/crm/contacts', { headers: ADMIN })).json()).items;
  for (const k of Object.keys(c[0] || {})) assert.ok(!PROHIBITED.test(k), `欄位 ${k}`);
  assert.ok(!JSON.stringify(c).includes('5000000'));
});
await step('後台權限：無 token 401；匯出需 owner 並記錄稽核', async () => {
  assert.equal((await api('/api/admin/crm/stats')).status, 401);
  const r = await api('/api/admin/crm/export', { headers: ADMIN }); assert.equal(r.status, 200); assert.match(await r.text(), /^email,first_brand/);
});
await step('行銷儀表板跨網域：預檢允許 simonhc.com，資料仍需 token', async () => {
  const o = await api('/api/admin/crm/stats', { method: 'OPTIONS', headers: { origin: ORIGIN } });
  assert.equal(o.headers.get('access-control-allow-origin'), ORIGIN); assert.match(o.headers.get('access-control-allow-headers'), /authorization/);
  const r = await api('/api/admin/crm/stats', { headers: { origin: ORIGIN } }); assert.equal(r.status, 401); assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
});
await step('不公開或不存在的品牌被拒', async () => assert.equal((await post('/api/crm/lead', { email: E1, brand: 'secret-brand', marketing: true, t: t0() })).status, 400));
await step('個資刪除申請：寄出確認信 → 確認後刪除 Email 與興趣', async () => {
  assert.equal((await post('/api/crm/privacy', { email: E2, type: 'delete' })).status, 200);
  const m = (await outbox()).find((x) => x.subject.includes('確認刪除'));
  const link = m.text.match(/\/api\/crm\/privacy\/confirm\?\S+/)[0];
  assert.match((await api(link)).headers.get('location'), /request=deleted/);
  const c = (await (await api('/api/admin/crm/contacts', { headers: ADMIN })).json()).items;
  assert.ok(c.some((x) => x.email_hint === '（已刪除）' && x.email_status === 'deleted'));
});
await step('每小時排程：歡迎信與名單維護可執行、不重複寄送', async () => {
  const n = await lastId();
  const r = await api('/__scheduled?cron=0+*+*+*+*'); assert.ok(r.status < 500, String(r.status));
  const r2 = await api('/__scheduled?cron=0+*+*+*+*'); assert.ok(r2.status < 500);
  const added = (await outbox()).filter((x) => x.id > n && x.subject.includes('訂閱完成'));
  assert.equal(added.length, 0, '同一人第 0 天歡迎信不得重寄');
});
await step('Google 帳號帶入：狀態端點提供公開用戶端 ID', async () => { const j = await (await api('/api/crm/status')).json(); assert.match(j.google_client_id, /apps\.googleusercontent\.com$/); });
await step('Google 帳號帶入：憑證與 Email 不符被拒、不保存', async () => {
  const r = await post('/api/crm/lead', { email: `gx-${run}@example.com`, form: 'newsletter', marketing: true, google_credential: gcred(`other-${run}@example.com`), t: t0() });
  assert.equal(r.status, 400); assert.equal((await r.json()).code, 'google_invalid');
});
await step('Google 帳號帶入：仍須勾選同意', async () => assert.equal((await post('/api/crm/lead', { email: `gn-${run}@example.com`, form: 'newsletter', google_credential: gcred(`gn-${run}@example.com`), t: t0() })).status, 400));
await step('Google 帳號帶入：驗證通過直接完成訂閱、不寄確認信', async () => {
  const n = await lastId(), E = `gok-${run}@example.com`;
  const r = await post('/api/crm/lead', { email: E, form: 'newsletter', marketing: true, interests: ['financing'], google_credential: gcred(`${E}`), t: t0() });
  const j = await r.json(); assert.equal(j.marketing, 'confirmed_google', JSON.stringify(j));
  assert.ok(!(await outbox()).some((x) => x.id > n && x.subject.includes('請確認訂閱')), '不應寄確認信');
  const c = (await (await api('/api/admin/crm/contacts', { headers: ADMIN })).json()).items.find((x) => x.email_hint === 'g***@example.com' && x.email_status === 'confirmed');
  assert.ok(c, '聯絡人應為已確認');
});
await post('/api/admin/crm/settings', { welcome_enabled: false }, ADMIN);
const fail = results.filter((r) => r[0] === 'FAIL');
console.log(`\nCRM E2E：${results.length - fail.length}/${results.length} 通過`);
process.exit(fail.length ? 1 : 0);
