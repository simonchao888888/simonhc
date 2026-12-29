// 老屋價值再造：收件開關與保存期（不需 wrangler）。執行：node --test test/renovation.unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renovationApi, renovationPurge, missing, cleanCase, validate, DISTRICTS, TYPES, CONDITIONS, BUDGETS, INTENTS, STATUSES } from '../src/renovation.js';
const req = (p, b) => new Request('https://finance.simonhc.com' + p, { method: 'POST', headers: { origin: 'https://simonhc.com' }, body: JSON.stringify(b) });
const env = { ALLOWED_ORIGINS: 'https://simonhc.com', HASH_KEY: 'x', DB: { prepare() { throw new Error('不應碰到資料庫'); } } };
test('開關沒開：不收件、不碰資料庫、回 503', async () => { for (const v of [undefined, 'off', '', 'true']) { const r = await renovationApi(req('/api/renovation/lead', {}), { ...env, RENOVATION_LEADS: v }, '/api/renovation/lead'); assert.equal(r.status, 503); assert.equal((await r.json()).code, 'closed'); } });
test('開關沒開：事件不寫入', async () => { const r = await renovationApi(req('/api/renovation/event', { e: 'consult_click' }), env, '/api/renovation/event'); assert.equal((await r.json()).saved, false); });
test('正式環境設定預設為關', () => { const t = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8').split('[env.dev]')[0]; assert.match(t, /RENOVATION_LEADS = "off"/); });
test('保存期沒核定就不刪任何資料', async () => { assert.equal(await renovationPurge(env), 0); });
test('有核定才刪，且只刪已結案', async () => { const sql = []; const DB = { prepare: (q) => (sql.push(q), { bind: () => ({ run: async () => ({ meta: { changes: 2 } }) }) }) }; assert.equal(await renovationPurge({ RENOVATION_RETENTION_MONTHS: '24', DB }), 2); assert.match(sql[0], /closed_at IS NOT NULL/); });
test('有數字就一定要日期、口徑、核對與佐證', () => { const m = missing(cleanCase({ rent_after: 0 })); for (const k of ['數字核對', '數字日期', '數字口徑', '佐證位置']) assert.ok(m.includes(k)); assert.ok(!missing(cleanCase({})).includes('數字核對')); });
test('空白數字存成 null，不補 0', () => { const x = cleanCase({ rent_before: '', sale_price: 'abc', area_ping: '25.5' }); assert.equal(x.rent_before, null); assert.equal(x.sale_price, null); assert.equal(x.area_ping, 25.5); });
test('同意沒勾就不通過', () => { assert.ok(validate({ consent: 'true' }).errors.some((e) => e[0] === 'consent')); });
test('前台選項與後端一致', () => { const o = JSON.parse(readFileSync(new URL('../../../src/data/renovation/options.json', import.meta.url), 'utf8')); assert.deepEqual(o, { districts: DISTRICTS, types: TYPES, conditions: CONDITIONS, budgets: BUDGETS, intents: INTENTS, statuses: STATUSES }); });
