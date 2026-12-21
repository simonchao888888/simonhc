// 潛力基地條件引擎邊界測試（300 坪、30 年、5 樓、電梯三態、不限戶數、排序未知置底）
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, sortSites, validateSite, PING } from '../src/renewal.js';
const ok = { district: '東區', area_m2: 300 * PING, built_year: 1996, floors_max: 5, elevator: '無', building_type: '公寓', verification: '已核實' };
const Y = 2026;
test('剛好 300 坪、30 年、5 樓、無電梯 → 符合', () => { const e = evaluate(ok, Y); assert.equal(e.result, '符合研究條件'); assert.equal(e.ping, 300); });
test('299.9 坪 → 不符合', () => assert.equal(evaluate({ ...ok, area_m2: 299.9 * PING }, Y).checks.area, 'fail'));
test('29 年 → 不符合；30 年 → 符合', () => { assert.equal(evaluate({ ...ok, built_year: 1997 }, Y).checks.age, 'fail'); assert.equal(evaluate({ ...ok, built_year: 1996 }, Y).checks.age, 'pass'); });
test('6 樓 → 不符合；1 樓 → 符合', () => { assert.equal(evaluate({ ...ok, floors_max: 6 }, Y).result, '不符合'); assert.equal(evaluate({ ...ok, floors_max: 1 }, Y).checks.floors, 'pass'); });
test('電梯未知 → 不列合格（資料不足）；有電梯 → 不符合', () => { assert.equal(evaluate({ ...ok, elevator: '未知' }, Y).result, '資料不足'); assert.equal(evaluate({ ...ok, elevator: '有' }, Y).result, '不符合'); });
test('不限戶數：戶數不影響結果', () => { assert.equal(evaluate({ ...ok, units: 4 }, Y).result, '符合研究條件'); assert.equal(evaluate({ ...ok, units: 400 }, Y).result, '符合研究條件'); });
test('排除型態（電梯華廈、獨立透天、已拆除）→ 不符合', () => { for (const t of ['電梯華廈', '獨立透天', '已拆除', '大樓']) assert.equal(evaluate({ ...ok, building_type: t }, Y).result, '不符合'); });
test('未核實即使條件都符合也不評為符合', () => assert.equal(evaluate({ ...ok, verification: '待核研究樣本' }, Y).result, '資料不足'));
test('只有報載面積：面積條件待查，不用報載數字判定', () => { const e = evaluate({ ...ok, area_m2: null, reported_area_ping: 9545 }, Y); assert.equal(e.checks.area, 'unknown'); assert.equal(e.sort_ping, 9545); });
test('行政區限東區、北區、香山區', () => assert.equal(evaluate({ ...ok, district: '竹北市' }, Y).checks.district, 'fail'));
test('排序：面積降冪、未知置底', () => {
  const rows = [{ name: 'a', eval: { sort_ping: null } }, { name: 'b', eval: { sort_ping: 316 } }, { name: 'c', eval: { sort_ping: 9545 } }, { name: 'd', eval: { sort_ping: 1097 } }];
  assert.deepEqual(sortSites(rows).map((x) => x.name), ['c', 'd', 'b', 'a']);
});
test('標為已核實必須有來源、查證日、證據', () => { assert.ok(validateSite({ name: 'x', verification: '已核實' }).errors.length); assert.equal(validateSite({ name: 'x', verification: '已核實', source_url: 'https://example.gov.tw/a', verified_at: '2026-12-22', evidence: '使照' }).errors.length, 0); });
test('來源網址須 https、面積須正數', () => { assert.ok(validateSite({ name: 'x', source_url: 'http://a' }).errors.length); assert.ok(validateSite({ name: 'x', area_m2: -1 }).errors.length); });
