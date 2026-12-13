// V10 財務模型自動測試：node tests/calc10.test.mjs
// 每個 CALCS 都要：預設值可跑、std() 有 rev/op/econ、情境可算；新增模型以獨立手算驗證。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CALCS, calcScenarios } from '../src/lib/pi-calc.mjs';
import { modelOf, NOT_APPLICABLE } from '../src/lib/pi-models.mjs';
const defaults = (c) => Object.fromEntries(c.inputs.map(([k, , d]) => [k, d]));
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const ids = Object.keys(CALCS);
assert.ok(ids.length >= 25, `財務模型需 ≥25，目前 ${ids.length}`);
for (const k of ids) {
  const c = CALCS[k], p = defaults(c), rows = c.run(p), s = c.std(p, rows);
  assert.ok(c.title && c.desc && c.formula.length, `${k} 缺說明`);
  assert.ok(Array.isArray(rows) && rows.length >= 3, `${k} 結果太少`);
  for (const r of rows) assert.ok(r.v === null || Number.isFinite(r.v), `${k} ${r.k} 非數字`);
  for (const f of ['rev', 'op', 'econ']) assert.ok(k === 'withdraw' ? s[f] === null || Number.isFinite(s[f]) : Number.isFinite(s[f]), `${k} std.${f}`);
  calcScenarios(k, p);
  for (const [key, , , , , min, max] of c.inputs) { for (const v of [min, max]) { const q = { ...p, [key]: v }; c.run(q).forEach((r) => assert.ok(r.v === null || Number.isFinite(r.v), `${k} ${key}=${v}`)); } }
}
// 手算驗證
{ const r = CALCS.compound.run({ principal: 1e6, rate: 2, years: 10, marginal: 0, inflation: 0 }); near(r[0].v, 1e6 * 1.02 ** 10); }
{ const r = CALCS.ytm.run({ price: 100, coupon: 4, years: 5, freq: 2 }); near(r[0].v, 0.04, 1e-6); // 平價債券 YTM = 票面
  const d = CALCS.ytm.run({ price: 95, coupon: 4, years: 5, freq: 2 }); assert.ok(d[0].v > 0.04); }
{ // FCN：未跌破 KI → 拿回本金 + 6 個月票息
  const a = CALCS.fcn.run({ principal: 1e6, coupon: 12, months: 6, strike: 90, ki: 70, koMonth: 0, worst: 80, kiHit: 0 }); near(a[0].v, 60000); near(a[2].v, 1e6); near(a[4].v, 60000);
  // 跌破 KI、最差 60%、履約價 90% → 本金價值 1e6×60/90
  const b = CALCS.fcn.run({ principal: 1e6, coupon: 12, months: 6, strike: 90, ki: 70, koMonth: 0, worst: 60, kiHit: 1 }); near(b[2].v, 1e6 * 60 / 90); assert.ok(b[4].v < 0);
  // 第 2 個月敲出 → 只有 2 個月票息
  const c = CALCS.fcn.run({ principal: 1e6, coupon: 12, months: 6, strike: 90, ki: 70, koMonth: 2, worst: 50, kiHit: 1 }); near(c[0].v, 20000); near(c[2].v, 1e6);
  // 年化票息不等於實際報酬
  assert.notEqual(b[6].v, 0.12); }
{ const put = CALCS.option.run({ spot: 100, strike: 95, premium: 2, shares: 100, final: 85, mode: 1 }); near(put[2].v, (2 - 10) * 100); near(put[4].v, 93);
  const cc = CALCS.option.run({ spot: 100, strike: 105, premium: 2, shares: 100, final: 120, mode: 2 }); near(cc[2].v, (20 + 2 - 15) * 100); }
{ const r = CALCS.sublet.run({ masterRent: 40000, rooms: 5, roomRent: 12000, occupancy: 100, fitout: 600000, term: 5, monthlyCost: 6000, hours: 10 }); near(r[2].v, 60000 - 46000); near(r[3].v, 14000 * 12 - 120000); }
{ const r = CALCS.parking.run({ price: 2e6, rent: 3000, vacancy: 0, fee: 0, tax: 0, marginal: 0 }); near(r[4].v, 36000 / 2e6); }
{ const r = CALCS.gpu.run({ cost: 1e6, life: 3, residual: 0, rate: 100, util: 50, kw: 1, power: 0, share: 0, fixed: 0 }); near(r[1].v, 100 * 4380); near(r[5].v, 438000 - 1e6 / 3); }
{ const r = CALCS.solar.run({ kw: 10, costPerKw: 50000, yieldKwh: 1000, tariff: 5, opex: 0, degr: 0, years: 20 }); near(r[1].v, 50000); near(r[5].v, 10); }
{ const r = CALCS.saas.run({ price: 1000, newPerMonth: 10, churn: 10, cac: 0, cogs: 0, fixed: 0, months: 1 }); near(r[0].v, 10); near(r[6].v, 100); near(r[4].v, 10000); }
{ const r = CALCS.license.run({ sales: 1e6, royalty: 5, minimum: 80000, agent: 0, upkeep: 0 }); near(r[0].v, 80000); }
{ const r = CALCS.franchise.run({ stores: 10, storeRev: 1e6, royalty: 5, newStores: 0, fee: 0, hq: 300000 }); near(r[3].v, 200000); near(r[5].v, 6); }
// 每個收入模式都有模型或明確「不適用」理由
let E = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/entries.json', import.meta.url)));
E = Array.isArray(E) ? E : E.entries;
for (const e of E) { const m = modelOf(e); if (m.id) assert.ok(CALCS[m.id], `${e.id} → 不存在的模型 ${m.id}`); else assert.ok(m.reason && !m.reason.startsWith('此模式尚無'), `${e.id} 沒有模型也沒有理由`); }
for (const k of Object.keys(NOT_APPLICABLE)) assert.ok(E.some((e) => e.id === k), `不適用清單有不存在的 id ${k}`);
console.log(`calc10: ok（${ids.length} 個模型、${E.length} 個研究頁全部對應）`);
