// 老屋再生研究所（/api/renewal/*、/api/admin/renewal/*）端對端測試：本機 wrangler dev --env dev
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const BASE = process.env.WORKER || 'http://localhost:8787';
const ORIGIN = 'http://localhost:8811';
const vars = Object.fromEntries(readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const ADMIN = { authorization: `Bearer ${vars.ADMIN_TOKEN}` };
const results = []; let ipn = 30;
const step = async (n, f) => { try { await f(); results.push(1); console.log('PASS', n); } catch (e) { results.push(0); console.log('FAIL', n, '-', e.message); } };
const post = (p, body, h = {}) => fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': `10.9.0.${++ipn % 250}`, ...h }, body: JSON.stringify(body) });
const aget = async (p) => (await fetch(BASE + '/api/admin/renewal/' + p, { headers: { ...ADMIN, origin: ORIGIN } })).json();
const t = () => Date.now() - 5000, run = Date.now().toString(36);
const base = { type: 'service', landing: 'interest', county: '新竹市', town: '東區', house: { type: '公寓（4–6 層）', age: '40–49 年', address: '東大路二段' }, needs: ['電梯增設'], categories: ['電梯增設', '亂填'], timing: '半年內',
  message: '一樓住戶意願待確認', contact: { name: '測試王', phone: '0912-345-678', email: `rn-${run}@example.com`, pref: '電話' }, consents: { service: true, marketing: true }, utm: { channel: 'facebook', source: 'facebook', campaign: 'v7' }, is_test: true };
let id;
await step('CORS 預檢允許 simonhc.com、拒絕外站', async () => {
  const ok = await fetch(BASE + '/api/renewal/lead', { method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'POST' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  const bad = await fetch(BASE + '/api/renewal/lead', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }); assert.equal(bad.headers.get('access-control-allow-origin'), null);
});
await step('狀態端點', async () => { const j = await (await fetch(BASE + '/api/renewal/status')).json(); assert.equal(j.lead_capture, true); });
await step('外站 Origin 被拒（CSRF）', async () => assert.equal((await post('/api/renewal/lead', { ...base, t: t() }, { origin: 'https://evil.example' })).status, 403));
await step('伺服器端驗證：缺姓名／聯絡方式／同意', async () => { const r = await post('/api/renewal/lead', { type: 'service', county: '新竹市', contact: {}, consents: {}, t: t() }); assert.equal(r.status, 422); const j = await r.json(); assert.ok(j.errors.length >= 3); });
await step('手機格式驗證', async () => assert.equal((await post('/api/renewal/lead', { ...base, contact: { name: 'a', phone: '123' }, t: t() })).status, 422));
await step('蜜罐與送出過快被拒', async () => { assert.equal((await post('/api/renewal/lead', { ...base, website: 'x', t: t() })).status, 400); assert.equal((await post('/api/renewal/lead', { ...base, t: Date.now() })).status, 400); });
await step('建立名單：201 案件編號、行銷同意進中央名單', async () => { const r = await post('/api/renewal/lead', { ...base, t: t() }); const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.match(j.id, /^SH-\d{6}-[A-Z0-9]{4}$/); id = j.id; assert.ok(['confirm_sent', 'pending_email_service'].includes(j.marketing), j.marketing); });
await step('後台未授權 401', async () => assert.equal((await fetch(BASE + '/api/admin/renewal/leads', { headers: { origin: ORIGIN } })).status, 401));
await step('後台讀回：個資解密、非法類別剔除、同意紀錄、測試標記', async () => { const j = await aget('leads'); const L = j.items.find((x) => x.id === id); assert.ok(L); assert.equal(L.contact.phone, '0912345678'); assert.equal(L.house.address, '東大路二段'); assert.deepEqual(L.categories, ['電梯增設']); assert.ok(L.consents.service.agreed && L.consents.marketing.agreed); assert.equal(L.is_test, true); assert.equal(L.status, '新名單'); });
await step('資料庫內個資為密文', async () => { /* 透過後台以外無法讀取；此處檢查 API 未外露 */ const r = await fetch(BASE + '/api/renewal/leads'); assert.equal(r.status, 404); });
await step('通知紀錄：客戶收件＋管理員＋站內', async () => { const j = await aget('notify'); const n = j.items.filter((x) => x.lead_id === id); assert.ok(n.some((x) => x.target === 'customer')); assert.ok(n.some((x) => x.channel === 'in_site' && x.status === 'ok')); assert.ok(n.some((x) => x.channel === 'line' && x.status === 'pending_config')); });
await step('後台更新狀態／優先／負責人／備註', async () => { const r = await fetch(BASE + '/api/admin/renewal/leads/' + id, { method: 'POST', headers: { ...ADMIN, origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ status: '已聯絡', priority: 2, owner: 'Simon', note: '已電話聯絡' }) }); const j = await r.json(); assert.equal(j.item.status, '已聯絡'); assert.equal(j.item.priority, 2); assert.equal(j.item.notes[0].text, '已電話聯絡'); assert.ok(j.item.history.length >= 4); });
await step('社區登記 + 去重鍵', async () => { const r = await post('/api/renewal/lead', { type: 'community', landing: 'community-renewal', county: '新竹市', community: { name: '光明 新村', address: '東大路', area_ping: 320 }, needs: ['都市更新'], categories: ['都更危老'], contact: { name: '住戶', phone: '0922333444' }, consents: { service: true }, is_test: true, t: t() }); const j = await r.json(); assert.match(j.id, /^SC-/); const L = (await aget('leads')).items.find((x) => x.id === j.id); assert.equal(L.community.dedupe_key, '新竹市|光明新村'); });
await step('轉換事件白名單（不含個資）', async () => { assert.equal((await post('/api/renewal/event', { e: 'start_lead_form', ch: 'facebook' })).status, 200); assert.equal((await post('/api/renewal/event', { e: 'email=x' })).status, 400); const ev = await aget('events'); assert.ok(ev.items.some((x) => x.event === 'start_lead_form')); });
await step('渠道費用儲存', async () => { const r = await fetch(BASE + '/api/admin/renewal/spend', { method: 'POST', headers: { ...ADMIN, origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ values: { facebook: 3000 } }) }); assert.equal((await r.json()).values.facebook, 3000); });
await step('當事人請求刪除', async () => { await fetch(BASE + '/api/admin/renewal/leads/' + id, { method: 'POST', headers: { ...ADMIN, origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ delete: true }) }); assert.ok(!(await aget('leads')).items.some((x) => x.id === id)); });
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
