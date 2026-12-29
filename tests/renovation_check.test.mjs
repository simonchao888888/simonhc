// 老屋價值再造：快速健檢規則與空屋成本。執行：node --test tests/renovation_check.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTIONS, evaluate, valid, toLead, toLine, toText } from '../src/lib/reno-check.mjs';
import { vacancy } from '../src/lib/reno-calc.mjs';
const base = { use: 'empty', type: 'apt', issues: ['none'], plan: ['noplan'], owner: 'self', goal: 'hold' }, run = (x) => evaluate({ ...base, ...x }), O = JSON.parse(readFileSync(new URL('../src/data/renovation/options.json', import.meta.url), 'utf8'));
const sub = (L) => { const alone = L.alone, m = L.opts.map((o) => o[0]).filter((k) => !alone.includes(k)), out = alone.map((k) => [k]); for (let i = 1; i < 1 << m.length; i++) out.push(m.filter((_, j) => i >> j & 1)); return out; };
test('所有回答組合都有結果，且不含空白或承諾用語', () => {
  let n = 0; const one = (id) => QUESTIONS.find((q) => q.id === id).opts.map((o) => o[0]);
  for (const use of one('use')) for (const type of one('type')) for (const issues of sub(QUESTIONS[2])) for (const plan of sub(QUESTIONS[3])) for (const owner of one('owner')) for (const goal of one('goal')) {
    const a = { use, type, issues, plan, owner, goal }; assert.ok(valid(a)); const r = evaluate(a); n++;
    assert.ok(r.title && r.compare.length === 2 && r.avoid.length && r.links.length >= 1 && r.links.length <= 5); assert.equal(new Set(r.links.map((x) => x[0])).size, r.links.length);
    const l = toLead(a); assert.ok(l.message.length <= 800 && O.intents[l.intent] && O.types.includes(l.building_type) && (l.condition === '' || O.conditions.includes(l.condition)));
  }
  assert.equal(n, 4 * 5 * 33 * 8 * 4 * 5);
  const all = readFileSync(new URL('../src/lib/reno-check.mjs', import.meta.url), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); assert.ok(!/保證|一定賺|穩賺|最高報酬/.test(all));
});
test('結構或用電問題永遠排第一', () => { for (const k of ['crack', 'elec']) { const r = run({ issues: [k, 'leak'], owner: 'notyet' }); assert.equal(r.title, '先處理安全問題'); assert.equal(r.urgent.length, 1); assert.match(r.avoid[0], /先不要做天花板/); } });
test('老公寓加浴室、隔套房會提醒許可；大樓一律提醒', () => { for (const p of ['bath', 'rooms']) assert.ok(run({ plan: [p] }).first.some((x) => /集合住宅增設浴室/.test(x[1]))); assert.ok(run({ type: 'condo' }).first.some((x) => /六層以上/.test(x[1]))); assert.ok(!run({}).first.some((x) => /許可/.test(x[0]))); });
test('還沒繼承登記：先登記、不要簽約、給繼承指南', () => { const r = run({ owner: 'notyet' }); assert.match(r.first[0][0], /繼承登記/); assert.ok(r.avoid.some((x) => /不要簽/.test(x))); assert.ok(r.links.some((x) => x[0] === 'inherited-house')); });
test('自住和重建不導向回收試算', () => { for (const goal of ['live', 'rebuild']) assert.ok(!run({ goal }).links.some((x) => x[0] === 'calc')); assert.equal(run({ goal: 'rebuild' }).links[0][0], 'old-house'); });
test('不完整、不存在或互斥的回答不通過', () => { assert.ok(!valid({})); assert.ok(!valid({ ...base, use: 'x' })); assert.ok(!valid({ ...base, issues: [] })); assert.ok(!valid({ ...base, issues: ['none', 'leak'] })); });
test('帶去諮詢的內容沒有金額，沒有問題時留空', () => { assert.equal(toLead(base).message, ''); const m = toLead({ ...base, issues: ['leak'], plan: ['bath'], owner: 'shared' }).message; assert.equal(m, '健檢回答：屋況：漏水、壁癌；想做：增加浴室或廁所；產權：跟別人共有'); assert.match(toText(base), /不是結構鑑定/); });
test('帶到 LINE 的內容：六個回答加結果，沒有金額，最多題也很短', () => { const t = toLine({ ...base, issues: ['crack', 'elec', 'leak', 'pipe'], plan: ['bath', 'rooms', 'wall'], owner: 'notyet' }); assert.equal(t.split('\n').length, 8); assert.ok(t.length < 220, String(t.length)); assert.match(t, /結果：先處理安全問題$/); assert.ok(!/\d+ ?(元|萬)/.test(t)); });
test('空屋成本：機會成本與實付分開，支出只算空著的月份', () => { assert.deepEqual(vacancy({ rent: 18000, months: 12, cost: 24000 }), { lost: 216000, paid: 24000, total: 240000, monthly: 20000 }); const r = vacancy({ rent: 20000, months: 3, cost: 24000 }); assert.equal(r.lost, 60000); assert.equal(r.paid, 6000); assert.equal(vacancy({ rent: 1, months: 0, cost: 1 }).monthly, 0); });
test('空屋成本：空白、負數、超過 12 個月不計算', () => { for (const x of [{ rent: '' }, { rent: -1 }, { months: 13 }, { cost: 'a' }]) assert.equal(vacancy({ rent: 1, months: 1, cost: 1, ...x }), null); });
test('五種做法名稱、指南網址和健檢結果對得上', async () => { const { STRATEGY_NAMES: N } = await import('../src/scripts/reno/names.js'), lib = readFileSync(new URL('../src/lib/renovation.ts', import.meta.url), 'utf8'); for (const [k, [ch, name]] of Object.entries(N)) assert.ok(lib.includes(`id: '${k}', ch: '${ch}', name: '${name}'`)); for (const s of ['inherited-house', 'renovation-permit', 'repair-order', 'rental-ready']) assert.ok(lib.includes(`slug: '${s}'`)); });
