// 老屋價值再造：收件開關與保存期（不需 wrangler）。執行：node --test test/renovation.unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renovationApi, renovationPurge, missing, cleanCase, validate, DISTRICTS, TYPES, CONDITIONS, BUDGETS, INTENTS, STATUSES } from '../src/renovation.js';
import { hasPair, socialLink, touchSite, contentTick } from '../src/renovation-content.js';
const req = (p, b) => new Request('https://finance.simonhc.com' + p, { method: 'POST', headers: { origin: 'https://simonhc.com' }, body: JSON.stringify(b) });
const env = { ALLOWED_ORIGINS: 'https://simonhc.com', HASH_KEY: 'x', DB: { prepare() { throw new Error('不應碰到資料庫'); } } };
test('開關沒開：不收件、不碰資料庫、回 503', async () => { for (const v of [undefined, 'off', '', 'true']) { const r = await renovationApi(req('/api/renovation/lead', {}), { ...env, RENOVATION_LEADS: v }, '/api/renovation/lead'); assert.equal(r.status, 503); assert.equal((await r.json()).code, 'closed'); } });
test('開關沒開：事件不寫入', async () => { const r = await renovationApi(req('/api/renovation/event', { e: 'consult_click' }), env, '/api/renovation/event'); assert.equal((await r.json()).saved, false); });
test('正式環境：收件有開就一定有保存期，而且和網站寫的一樣', () => { const t = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8').split('[env.dev]')[0], m = JSON.parse(readFileSync(new URL('../../../src/data/renovation/site.json', import.meta.url), 'utf8')).privacy.retention_months; if (/RENOVATION_LEADS = "on"/.test(t)) assert.match(t, new RegExp(`RENOVATION_RETENTION_MONTHS = "${m}"`)); });
test('保存期沒核定就不刪任何資料', async () => { assert.equal(await renovationPurge(env), 0); });
test('有核定才刪，且只刪已結案', async () => { const sql = []; const DB = { prepare: (q) => (sql.push(q), { bind: () => ({ run: async () => ({ meta: { changes: 2 } }) }) }) }; assert.equal(await renovationPurge({ RENOVATION_RETENTION_MONTHS: '24', DB }), 2); assert.match(sql[0], /closed_at IS NOT NULL/); });
test('有數字就一定要日期、算法、核對與佐證', () => { const has = (x, k) => missing(cleanCase(x)).some((q) => q.includes(k)); for (const k of ['什麼時候', '怎麼算', '核對過', '佐證']) assert.ok(has({ rent_after: 0 }, k), k); assert.ok(has({ cost_total: 80 }, '包含什麼') && has({ cost_total: 80 }, '佐證')); assert.ok(!has({}, '佐證')); });
test('前後照要在同一個空間', () => { const p = (kind, room) => ({ kind, room }); assert.ok(!hasPair([p('before', '客廳'), p('after', '廚房')])); assert.ok(hasPair([p('before', '客廳'), p('during', '客廳'), p('after', '客廳')])); });
test('影片與貼文連結只收社群和自家網站', () => { for (const u of ['https://www.youtube.com/watch?v=1', 'https://youtu.be/1', 'https://www.facebook.com/x', 'https://simonhc.com/']) assert.equal(socialLink(u), u); for (const u of ['javascript:alert(1)', 'http://youtube.com/', 'https://evil.com/?youtube.com/', 'https://facebook.com.evil.com/']) assert.equal(socialLink(u), ''); });
const memory = () => { const m = new Map(); return { m, prepare: (sql) => ({ bind: (...a) => ({ first: async () => (m.has(a[0]) ? { data_json: m.get(a[0]), updated_at: 'x' } : null), run: async () => { assert.match(sql, /INSERT INTO renovation_content/); m.set(a[0], a[1]); } }) }) }; };
test('公開內容有變：馬上通知一次；太密集就排隊，5 分鐘檢查時補送；失敗會重試到上限', async () => {
  const DB = memory(), E = { DB, GH_DISPATCH_TOKEN: 't' }, real = globalThis.fetch, now = Date.now; let hit = [], status = 204, clock = 1e12; Date.now = () => clock; globalThis.fetch = async (u, o) => { hit.push([u, o.body]); return { status, text: async () => 'no' }; };
  try {
    assert.equal(await touchSite(E), 'sent'); assert.match(hit[0][0], /deploy\.yml\/dispatches$/); assert.equal(hit[0][1], '{"ref":"main"}');
    clock += 30e3; assert.equal(await touchSite(E), 'queued'); assert.equal(hit.length, 1); await contentTick(E); assert.equal(hit.length, 1);
    clock += 200e3; assert.ok((await contentTick(E)).ok); assert.equal(hit.length, 2); assert.equal(await contentTick(E), null);
    clock += 200e3; status = 500; assert.equal(await touchSite(E), 'queued'); for (let i = 0; i < 40; i++) { clock += 300e3; await contentTick(E); } assert.equal(hit.length, 3 + 24);
    assert.ok(!JSON.stringify([...DB.m]).includes('"t"'));
  } finally { globalThis.fetch = real; Date.now = now; }
});
test('沒有設定權杖：不報錯，等網站下次更新', async () => { assert.equal(await touchSite({ DB: memory() }), 'off'); });
test('空白數字存成 null，不補 0', () => { const x = cleanCase({ rent_before: '', sale_price: 'abc', area_ping: '25.5' }); assert.equal(x.rent_before, null); assert.equal(x.sale_price, null); assert.equal(x.area_ping, 25.5); });
test('同意沒勾就不通過', () => { assert.ok(validate({ consent: 'true' }).errors.some((e) => e[0] === 'consent')); });
test('前台選項與後端一致', () => { const o = JSON.parse(readFileSync(new URL('../../../src/data/renovation/options.json', import.meta.url), 'utf8')); assert.deepEqual(o, { districts: DISTRICTS, types: TYPES, conditions: CONDITIONS, budgets: BUDGETS, intents: INTENTS, statuses: STATUSES }); });
