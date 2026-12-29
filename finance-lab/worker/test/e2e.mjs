// Worker 端對端測試（本機 wrangler dev --env dev，信件寫入 dev_outbox 不寄出）
// 涵蓋：雙重確認、重複訂閱防護、蜜罐、偏好設定、寄送只給 active、冪等不重寄、一鍵退訂、抑制名單、Webhook 簽章、後台權限、CSRF、個資刪除
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const BASE = process.env.WORKER || 'http://localhost:8787';
const vars = Object.fromEntries(readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const ADMIN = { authorization: `Bearer ${vars.ADMIN_TOKEN}` };
const J = { 'content-type': 'application/json', origin: BASE };
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); console.log('PASS', name); } catch (e) { results.push(['FAIL', name, e.message]); console.log('FAIL', name, '-', e.message); } };
const api = (p, o = {}) => fetch(BASE + p, { redirect: 'manual', ...o });
let ipn = 0; // 每個請求不同的測試 IP，避免觸發限流（限流另有專門測試）
const post = (p, body, h = J) => api(p, { method: 'POST', headers: { 'cf-connecting-ip': `10.0.0.${++ipn % 250}`, ...h }, body: JSON.stringify(body) });
const outbox = async () => (await (await api('/api/admin/outbox', { headers: ADMIN })).json()).items;
const run = Date.now().toString(36);
const A = `alice-${run}@example.com`, B = `bob-${run}@example.com`;
let confirmLink, unsubLink, prefsToken;

await step('健康檢查', async () => assert.equal((await (await api('/api/health')).json()).ok, true));
await step('無效 Email 被拒絕', async () => assert.equal((await post('/api/subscribe', { email: 'not-an-email', source: 'test' })).status, 400));
await step('蜜罐欄位：回應成功但不建立訂閱、不寄信', async () => {
  const before = (await outbox()).length;
  const r = await post('/api/subscribe', { email: `bot-${run}@example.com`, website: 'http://spam', source: 'test' });
  assert.equal(r.status, 200); assert.equal((await outbox()).length, before);
});
await step('CSRF：外站 Origin 被拒絕', async () => assert.equal((await post('/api/subscribe', { email: A }, { 'content-type': 'application/json', origin: 'https://evil.example' })).status, 403));
await step('訂閱 → 建立 pending 並寄出確認信（不是正式電子報）', async () => {
  const r = await post('/api/subscribe', { email: A, source: 'home-hero' });
  assert.equal(r.status, 200, await r.clone().text());
  const m = (await outbox()).find((x) => x.subject.includes('確認訂閱') || x.subject.includes('請確認'));
  assert.ok(m, '找不到確認信');
  confirmLink = m.text.match(/https?:\/\/\S+\/api\/confirm\?token=\S+/)[0].replace(/^https?:\/\/[^/]+/, '');
  const subs = (await (await api('/api/admin/subscribers?status=pending', { headers: ADMIN })).json()).items;
  assert.ok(subs.some((s) => s.email_hint === `a***@example.com`));
});
await step('10 分鐘內重複訂閱不重寄確認信（重送限制）', async () => {
  const n = (await outbox()).length;
  await post('/api/subscribe', { email: A, source: 'home-hero' });
  assert.equal((await outbox()).length, n);
});
await step('未確認者不會收到電子報', async () => {
  await post('/api/admin/settings', { send_enabled: true }, { ...J, ...ADMIN });
  const r = await (await post('/api/admin/newsletter/send', issue('2000-01-01'), { ...J, ...ADMIN })).json();
  assert.equal(r.total, 0, JSON.stringify(r));
});
await step('無效／竄改的確認 token 被拒', async () => assert.match((await api('/api/confirm?token=AAAA')).headers.get('location'), /status=invalid/));
await step('點擊確認連結 → active，並寄歡迎信（含一鍵退訂標頭）', async () => {
  const r = await api(confirmLink);
  assert.match(r.headers.get('location'), /status=ok/);
  const w = (await outbox()).find((x) => x.subject.includes('歡迎'));
  assert.ok(w); const h = JSON.parse(w.headers);
  assert.match(h['List-Unsubscribe'], /\/api\/unsubscribe\?t=/); assert.equal(h['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  prefsToken = decodeURIComponent(w.text.match(/preferences\/\?t=(\S+)/)[1]);
  console.log('  prefs token sample:', prefsToken.slice(0, 12) + '…');
});
await step('確認連結只能用一次', async () => assert.match((await api(confirmLink)).headers.get('location'), /status=already/));
await step('偏好設定：讀取與儲存', async () => {
  const g = await (await api(`/api/preferences?t=${encodeURIComponent(prefsToken)}`)).json();
  assert.equal(g.status, 'active');
  const s = await (await api(`/api/preferences?t=${encodeURIComponent(prefsToken)}`, { method: 'POST', headers: J, body: JSON.stringify({ topics: ['mortgage', 'fed', 'evil'] }) })).json();
  assert.equal(s.ok, true);
  assert.deepEqual((await (await api(`/api/preferences?t=${encodeURIComponent(prefsToken)}`)).json()).topics, ['mortgage', 'fed']);
});
await step('寄送：只寄給 active，信件替換個人退訂連結', async () => {
  await post('/api/subscribe', { email: B, source: 'article-end' }); // B 維持 pending
  const r = await (await post('/api/admin/newsletter/send', issue('2026-12-08'), { ...J, ...ADMIN })).json();
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.total, 1); assert.equal(r.status, 'sent');
  const m = (await outbox()).find((x) => x.subject.startsWith('Simon 金融早報 第 9 期'));
  assert.ok(!m.text.includes('{{UNSUB_URL}}')); unsubLink = JSON.parse(m.headers)['List-Unsubscribe'].match(/<(https?:[^>]+)>/)[1].replace(/^https?:\/\/[^/]+/, '');
});
await step('冪等：同一期再次觸發不重複寄送', async () => {
  const n = (await outbox()).length;
  const r = await (await post('/api/admin/newsletter/send', issue('2026-12-08'), { ...J, ...ADMIN })).json();
  assert.equal(r.status, 'sent'); assert.equal((await outbox()).length, n);
});
await step('一鍵退訂：GET 不會退訂（防掃描器預取），POST 才退訂', async () => {
  const g = await api(unsubLink); assert.equal(g.status, 303);
  let s = (await (await api('/api/admin/subscribers?status=active', { headers: ADMIN })).json()).items; assert.equal(s.length, 1);
  const p = await api(unsubLink, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' });
  assert.equal((await p.json()).ok, true);
  s = (await (await api('/api/admin/subscribers?status=active', { headers: ADMIN })).json()).items; assert.equal(s.length, 0);
});
await step('退訂後：下一期不會寄給退訂者（抑制名單）', async () => {
  const r = await (await post('/api/admin/newsletter/send', issue('2026-12-09'), { ...J, ...ADMIN })).json();
  assert.equal(r.total, 0);
});
await step('竄改的退訂 token 被拒', async () => assert.equal((await api('/api/unsubscribe?t=abc.def', { method: 'POST' })).status, 400));
await step('寄送總開關關閉時不寄送', async () => {
  await post('/api/admin/settings', { send_enabled: false }, { ...J, ...ADMIN });
  const r = await post('/api/admin/newsletter/send', issue('2026-12-10'), { ...J, ...ADMIN });
  assert.equal(r.status, 409);
});
await step('後台：沒有 token 或錯誤 token 一律 401', async () => {
  assert.equal((await api('/api/admin/stats')).status, 401);
  assert.equal((await api('/api/admin/stats', { headers: { authorization: 'Bearer wrong' } })).status, 401);
  const s = await (await api('/api/admin/stats', { headers: ADMIN })).json(); assert.equal(s.ok, true);
});
await step('測試信只能寄到授權測試信箱', async () => {
  assert.equal((await post('/api/admin/newsletter/test', { to: 'someone@else.com', subject: 's', html: 'h', text: 't' }, { ...J, ...ADMIN })).status, 403);
  assert.equal((await (await post('/api/admin/newsletter/test', { to: 'qa@example.com', subject: 's', html: '{{UNSUB_URL}}', text: 't' }, { ...J, ...ADMIN })).json()).ok, true);
});
await step('Webhook：簽章錯誤 401；正確簽章的投訴事件會加入抑制名單且防重放', async () => {
  const body = JSON.stringify({ type: 'email.complained', data: { email_id: 'msg-x', to: [B] } });
  assert.equal((await api('/api/webhooks/email/resend', { method: 'POST', body, headers: { 'svix-id': 'm1', 'svix-timestamp': String(Math.floor(Date.now() / 1000)), 'svix-signature': 'v1,bad' } })).status, 401);
  const ts = String(Math.floor(Date.now() / 1000));
  const key = Buffer.from(vars.RESEND_WEBHOOK_SECRET.replace(/^whsec_/, ''), 'base64');
  const sig = createHmac('sha256', key).update(`m2.${ts}.${body}`).digest('base64');
  const h = { 'svix-id': 'm2', 'svix-timestamp': ts, 'svix-signature': `v1,${sig}` };
  assert.equal((await api('/api/webhooks/email/resend', { method: 'POST', body, headers: h })).status, 200);
  assert.equal((await api('/api/webhooks/email/resend', { method: 'POST', body, headers: h })).status, 200); // 重放不重複處理
  const s = (await (await api('/api/admin/subscribers?status=complained', { headers: ADMIN })).json()).items;
  assert.ok(s.some((x) => x.email_hint === 'b***@example.com'));
});
await step('投訴者再次訂閱不會收到確認信', async () => {
  const n = (await outbox()).length;
  await post('/api/subscribe', { email: B, source: 'x' }); assert.equal((await outbox()).length, n);
});
await step('Brevo webhook token 驗證', async () => {
  assert.equal((await api('/api/webhooks/email/brevo?token=bad', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await api(`/api/webhooks/email/brevo?token=${vars.BREVO_WEBHOOK_TOKEN}`, { method: 'POST', body: JSON.stringify({ event: 'delivered', 'message-id': 'z' }) })).status, 200);
});
await step('內容錯誤回報：驗證欄位並儲存', async () => {
  assert.equal((await post('/api/report', { category: '亂填', message: 'x' })).status, 400);
  assert.equal((await (await post('/api/report', { category: '數字或資料錯誤', message: '第三段的利率單位應該是年利率', page: '/articles/mortgage-basics/' })).json()).ok, true);
});
await step('個資刪除：寄出確認信 → 點擊後刪除 Email 並加入抑制名單', async () => {
  const C = `carol-${run}@example.com`;
  await post('/api/subscribe', { email: C, source: 'x' });
  await post('/api/privacy/request', { email: C, type: 'delete' });
  const m = (await outbox()).find((x) => x.subject.includes('刪除'));
  const link = m.text.match(/https?:\/\/\S+\/api\/privacy\/confirm\?\S+/)[0].replace(/^https?:\/\/[^/]+/, '');
  assert.match((await api(link)).headers.get('location'), /request=deleted/);
  const s = (await (await api('/api/admin/subscribers?status=deleted', { headers: ADMIN })).json()).items;
  assert.ok(s.some((x) => x.email_hint === '（已刪除）'));
});
await step('合法名單匯出：只含 active、需 owner 權限', async () => {
  const r = await api('/api/admin/export', { headers: ADMIN });
  assert.equal(r.status, 200); const t = await r.text(); assert.ok(t.includes('consent_version')); assert.ok(!t.includes(B));
});
await step('後台密碼錯 10 次後，同一來源 15 分鐘內正確密碼也不能登入，其他來源不受影響', async () => {
  const me = (ip, tok) => api('/api/admin/stats', { headers: { 'cf-connecting-ip': ip, ...(tok ? { authorization: tok } : {}) } }).then((r) => r.status);
  for (let i = 0; i < 12; i++) assert.equal(await me('10.9.9.7'), 401); // 沒帶密碼不算錯誤
  assert.equal(await me('10.9.9.7', ADMIN.authorization), 200);
  for (let i = 0; i < 10; i++) assert.equal(await me('10.9.9.8', 'Bearer wrong' + i), 401);
  assert.equal(await me('10.9.9.8', 'Bearer wrong'), 429); assert.equal(await me('10.9.9.8', ADMIN.authorization), 429);
  assert.equal(await me('10.9.9.6', ADMIN.authorization), 200);
});
await step('限流：同一 IP 10 分鐘內第 6 次訂閱被擋', async () => {
  const h = { ...J, 'cf-connecting-ip': '10.9.9.9' }; let last;
  for (let i = 0; i < 6; i++) last = await api('/api/subscribe', { method: 'POST', headers: h, body: JSON.stringify({ email: `rl${i}-${run}@example.com` }) });
  assert.equal(last.status, 429);
});
await step('稽核紀錄有寫入', async () => {
  const l = await (await api('/api/admin/logs', { headers: ADMIN })).json();
  assert.ok(l.audit.some((a) => a.action === 'newsletter.send')); assert.ok(l.audit.some((a) => a.action === 'subscribers.export'));
});

function issue(date) {
  return { idempotency_key: `issue-${date}`, date, number: 9, subject: `Simon 金融早報 第 9 期：測試 ${date}`, html: '<p>內容</p><a href="{{UNSUB_URL}}">退訂</a><a href="{{PREFS_URL}}">偏好</a>{{OPERATOR}}', text: '內容 {{UNSUB_URL}}', web_url: 'http://localhost/newsletter/' };
}
const fail = results.filter((r) => r[0] === 'FAIL');
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
