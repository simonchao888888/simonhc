// Worker 路由單元測試（不需 wrangler）：正式環境缺金鑰或尚未設定寄信時，API 必須回 503／JSON，不可變成 500 HTML。
// 執行：node --test test/router.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

function fakeDB({ fail = false } = {}) {
  const stmt = { bind() { return stmt; }, first: async () => null, run: async () => ({}), all: async () => ({ results: [] }) };
  return { prepare() { if (fail) throw new Error('db down'); return stmt; }, batch: async () => [] };
}
const prodEnv = (extra = {}) => ({ ENVIRONMENT: 'production', EMAIL_PROVIDER: 'resend', SITE_URL: 'https://finance.simonhc.com', CONTACT_EMAIL: 'owner@example.com', DB: fakeDB(), ...extra });
const ctx = { waitUntil() {} };
const call = (env, path, init) => worker.fetch(new Request(`https://finance.simonhc.com${path}`, init), env, ctx);
const post = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('資料庫錯誤時 API 回 JSON 500，而不是 Cloudflare 的 HTML 錯誤頁', async () => {
  const r = await call(prodEnv({ DB: fakeDB({ fail: true }) }), '/api/health');
  assert.equal(r.status, 500);
  assert.match(r.headers.get('content-type'), /application\/json/);
  assert.equal((await r.json()).ok, false);
});

test('健康檢查回報各功能是否開放（只有布林值，不含金鑰）', async () => {
  const r = await call(prodEnv(), '/api/health');
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.deepEqual(j.features, { subscribe: false, report: false, scheduler: false, crm: false, crm_email: false });
  assert.ok(!JSON.stringify(j).includes('KEY'));
});

test('缺內部金鑰：訂閱回 503「即將開放」', async () => {
  const r = await call(prodEnv(), '/api/subscribe', post({ email: 'qa@example.com' }));
  assert.equal(r.status, 503);
  const j = await r.json();
  assert.equal(j.code, 'not_ready');
  assert.match(j.error, /即將開放/);
});

test('缺內部金鑰：錯誤回報給出聯絡信箱，後台說明缺什麼設定', async () => {
  const r1 = await call(prodEnv(), '/api/report', post({ message: 'x' }));
  assert.equal(r1.status, 503);
  assert.match((await r1.json()).error, /owner@example\.com/);
  const r2 = await call(prodEnv(), '/api/admin/stats', { headers: { authorization: 'Bearer x' } });
  assert.equal(r2.status, 503);
  assert.match((await r2.json()).error, /HASH_KEY/);
});

test('有金鑰但尚未設定寄信服務：訂閱仍回 503，不會建立訂閱或寄信', async () => {
  const keys = { HASH_KEY: 'test-hash-key', EMAIL_ENC_KEY: Buffer.alloc(32, 7).toString('base64') };
  const h = await (await call(prodEnv(keys), '/api/health')).json();
  assert.deepEqual(h.features, { subscribe: false, report: true, scheduler: false, crm: true, crm_email: false });
  const r = await call(prodEnv(keys), '/api/subscribe', post({ email: 'qa@example.com' }));
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /即將開放/);
});

test('正式環境的 log 模式不算已設定寄信（不得假裝寄出）', async () => {
  const keys = { HASH_KEY: 'k', EMAIL_ENC_KEY: Buffer.alloc(32, 1).toString('base64') };
  const h = await (await call(prodEnv({ ...keys, EMAIL_PROVIDER: 'log' }), '/api/health')).json();
  assert.equal(h.features.subscribe, false);
});

test('靜態檔讀取失敗時回 502 中文錯誤頁並帶安全標頭；網址編碼錯誤回 400', async () => {
  const r = await call(prodEnv(), '/learn/'); // Node 沒有 caches.default，模擬上游／快取故障
  assert.equal(r.status, 502);
  assert.match(await r.text(), /暫時無法載入/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.ok(r.headers.get('strict-transport-security'));
  const bad = await call(prodEnv(), '/%E0%A4%A');
  assert.equal(bad.status, 400);
});

test('未知 API 回 JSON 404', async () => {
  const r = await call(prodEnv({ HASH_KEY: 'k', EMAIL_ENC_KEY: Buffer.alloc(32).toString('base64') }), '/api/nope');
  assert.equal(r.status, 404);
  assert.equal((await r.json()).ok, false);
});
