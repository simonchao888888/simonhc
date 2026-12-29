// 老屋價值再造：初步健檢公式。執行：node --test tests/renovation_calc.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, parse, DEFAULTS, yuan, wan, years } from '../src/lib/reno-calc.mjs';
const run = (x = {}) => { const { errors, v } = parse({ ...DEFAULTS, ...x }); assert.deepEqual(errors, {}); return compute(v); };
test('示範數字與 B5 原型一致', () => { const r = run(); assert.equal(yuan(r.base), '178,200 元'); assert.equal(yuan(r.after), '277,200 元'); assert.equal(yuan(r.gain), '99,000 元'); assert.equal(years(r.payback), '8.4 年'); assert.equal(wan(r.saleGap), '120 萬元'); assert.equal(years(r.stress.payback), '14.0 年'); });
test('前後空置與費用率分開算', () => { const r = run({ vacOld: 6, feeOld: 0, vacNew: 0, feeNew: 50 }); assert.equal(r.base, 108000); assert.equal(r.after, 168000); });
test('沒有正增額就沒有回收期（含剛好為 0）', () => { assert.equal(run({ rentNew: 18000 }).payback, null); assert.equal(run({ rentNew: 0 }).payback, null); assert.equal(run({ vacOld: 12, vacNew: 12 }).payback, null); });
test('選填成本：填了會扣，沒填列為未計，不重複扣', () => { assert.equal(run().skipped.length, 3); const r = run({ extraSell: 10, tax: 5, finance: 3 }); assert.equal(r.skipped.length, 0); assert.equal(r.saleGap, 1020000); assert.equal(r.invest, 800000 + 30000 + 36000); assert.equal(run({ tax: 0 }).skipped.length, 2); });
test('損益兩平售價代回去，差額剛好是 0', () => { const r = run({ extraSell: 7, tax: 4, finance: 2 }); assert.ok(Math.abs(run({ extraSell: 7, tax: 4, finance: 2, sale: r.breakEvenSale / 10000 }).saleGap) < 1e-3); });
test('壓力參數可改；設為 0 時等於原情境', () => { const r = run({ rentDrop: 0, costUp: 0 }); assert.equal(r.stress.payback, r.payback); assert.equal(r.stress.saleGap, r.saleGap); });
test('空白、負數、文字、超過範圍都擋下，不當成 0', () => { for (const [k, x] of [['rentNew', ''], ['rentNew', '-1'], ['cost', 'abc'], ['vacNew', '13'], ['feeOld', '101'], ['value', '0'], ['value', null]]) assert.ok(parse({ ...DEFAULTS, [k]: x }).errors[k], `${k}=${x}`); assert.ok(!parse({ ...DEFAULTS, tax: '' }).errors.tax); });
test('負的出售差額照實顯示', () => { assert.equal(wan(run({ sale: 850 }).saleGap), '-30 萬元'); });
